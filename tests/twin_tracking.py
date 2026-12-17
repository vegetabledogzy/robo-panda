"""Class-independent motion, occlusion and freshness checks without robot access."""
import base64
import json
import unittest

import cv2
import numpy as np

from twin.lumi_fusion import History
from twin.lumi_tracking import Tracker, regions
from twin.serve import scene_json


def blob(x, color, z=-180., reliable=True):
    c = np.array([x, 0, z])
    return dict(center=c, size=np.array([40, 40, 40]), color=np.array(color), points=300,
                low=c-20, high=c+20, views=['one','two'] if reliable else ['one'], near_tool=False)


def blank():
    return np.zeros((3, 267*427), dtype=[('xyz','3<i2'), ('rgb','3u1'), ('pad','u1')])


class Observation(unittest.TestCase):
    def test_crossing(self):
        red, green = [200,10,10], [10,200,10]
        t = Tracker()
        for i in range(12):
            group = [blob(320+i*15, red), blob(490-i*15, green)]
            report, missing = t.step(group[::-1] if i%2 else group, 1+i*.1)
            ids = [r['id'] for r in report]
            self.assertEqual(ids[::-1] if i%2 else ids, [1,2])
            self.assertFalse(missing)
            if i:
                self.assertTrue(all(r['state']=='moving' for r in report))

    def test_overlap_and_freshness(self):
        tracks = Tracker()
        a = blob(400, [150]*3)
        for i in range(3):
            report, _ = tracks.step([a], 1+i*.1)
        self.assertEqual(report[0]['state'], 'stationary')
        self.assertEqual(tracks.step([], 1.3), ([], [1]))
        report, _ = tracks.step([a], 1.4)
        self.assertNotEqual(report[0]['state'], 'stationary')
        self.assertEqual(report[0]['id'], 1)
        report, _ = tracks.step([a], 2.4)
        self.assertNotEqual(report[0]['id'], 1)
        report, _ = tracks.step([a, blob(402,[150]*3)], 2.5)
        self.assertIn('uncertain', [r['state'] for r in report])
        report, _ = tracks.step([blob(405,[150]*3,reliable=False)], 2.6)
        self.assertEqual(report[0]['state'], 'uncertain')
        frame = dict(scene=dict(sample=1,read_only=True))
        self.assertTrue(json.loads(scene_json(frame,1.2))['read_only'])
        self.assertIsNone(scene_json(frame,1.4))
        self.assertIsNone(scene_json(frame,.8))
        self.assertIsNone(scene_json({},1.))

    def test_unclassified_stacked_objects(self):
        im = blank()
        cloud = np.mgrid[350:400:4,10:70:4].reshape(2,-1).T
        n = len(cloud)
        for j, z in enumerate((-110,-245)):
            im['xyz'][:2, j*n:(j+1)*n] = np.column_stack((cloud,np.full(n,z)))*10
        obs = regions(im,-300)
        self.assertEqual(len(obs),2)
        self.assertTrue(all(len(v['views'])==2 for v in obs))
        self.assertGreater(abs(obs[0]['center'][2]-obs[1]['center'][2]),100)

    def test_temporal_fill_only_on_unchanged_images(self):
        def frame(t, color):
            jpg = base64.b64encode(cv2.imencode('.jpg', np.full((80,128),color,np.uint8))[1]).decode()
            return dict(views={n:dict(height=h,jpg=jpg) for n,h in
                               [('head',267),('waist',267),('d455',240)]},sample=t)
        h = History()
        images = blank()
        images['xyz'][:,:] = [4000,0,-2000]
        k = 40*427+80
        h.merge(images, frame(1,0), True)
        images[0,k] = 0
        out,n = h.merge(images, frame(1.1,0), False)
        self.assertEqual(n,1)
        self.assertEqual(out[0,k]['xyz'][0],4000)
        self.assertFalse(images[0,k]['xyz'].any())
        self.assertEqual(h.merge(images, frame(1.2,100), False)[1], 0)
        images[0,k]['xyz'] = [4000,0,-2000]
        h.merge(images, frame(2,0), True)
        images[0,k] = 0
        self.assertEqual(h.merge(images, frame(2.5,0), False)[1], 0)
        self.assertEqual(h.merge(blank(), frame(2.6,0), False)[1], 0)
