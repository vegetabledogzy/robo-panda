"""Synthetic completion, asynchronous publishing and timestamp checks. No GPU or SDK."""
import base64
import time
from types import SimpleNamespace
import unittest
import cv2
import numpy as np

from twin.lumi_lingbot import PairCompletion, local_surface, supported_points
from twin.lumi_tracking import Tracker, inspect_frame
from twin.lumi_twin import Live
from twin.serve import scene_json


class Completion(unittest.TestCase):
    def test_tilted_plane_and_discontinuities(self):
        y, x = np.mgrid[:23,:23]
        depth = (600+.5*x-.8*y).astype(np.float32)
        depth[9:14,9:14] = 0
        idx = np.array([11*23+11])
        p, ok = local_surface(depth,idx,np.array([600.],np.float32))
        self.assertTrue(ok[0])
        self.assertAlmostEqual(p[0], 596.7, places=3)
        self.assertFalse(local_surface(depth,idx,np.array([700.]))[1][0])
        self.assertFalse(local_surface(np.zeros_like(depth),idx,np.array([600.]))[1][0])

    def test_measured_points_and_history_are_immutable(self):
        h, w = 21, 21
        y, x = np.mgrid[:h,:w].reshape(2,-1)
        pts = np.column_stack([np.full(x.size,500.),x-10,y-10])
        rays = [pts/500]*3
        a = np.zeros((3,h*w),dtype=[('xyz','3<i2'),('rgb','3u1')])
        a['xyz'][:2] = pts*10
        hole = 10*w+10
        a[0,hole] = 0
        params = np.zeros((3,25))
        params[:,9] = 1
        params[:,-1] = h
        jpg = base64.b64encode(cv2.imencode('.jpg',np.zeros((h,w,3),np.uint8))[1]).decode()
        f = dict(views={name:dict(jpg=jpg,height=h,width=w) for name in ('head','waist')})
        z = np.full((2,h,w),500,np.float32)
        model = SimpleNamespace(predict=lambda rgb,depth:z,tokens=1200)
        proc = PairCompletion(model,rays,params,(0,1))
        visual = a.copy()
        out, info = proc.apply(f,a,visual,-100)
        self.assertEqual(info['points'],{'head':1,'waist':0})
        self.assertTrue((out['xyz'][0,hole]==[5000,0,0]).all())
        self.assertFalse(a['xyz'][0,hole].any())
        np.testing.assert_array_equal(a,visual)
        np.testing.assert_array_equal(out[1:],a[1:])
        visual[0,hole]['xyz'] = [4900,0,0]
        self.assertEqual(proc.apply(f,a,visual,-100)[1]['points']['head'],0)
        # No companion evidence, or only non-finite model predictions.
        for other,pred in [(pts+100,z[0]),(pts,z[0]*np.nan)]:
            src=z[0].copy()
            src[10,10]=0
            ids,_=supported_points(src,pred,rays[0],params[0,:3],other,-100)
            self.assertEqual(len(ids),0)

    def test_scene_time_and_failed_feedback(self):
        now = time.monotonic()
        img = np.zeros((3,4),dtype=[('xyz','3<i2'),('rgb','3u1')])
        f = dict(views={'head':{},'waist':{}},skew=9,sample=now,imageSample=now-.38)
        f['scene'] = inspect_frame(f,img,-100,Tracker())
        self.assertEqual(f['scene']['sources'],['head','waist'])
        self.assertIsNone(scene_json(f,now))
        live=Live(None)
        live.publish(f)
        self.assertIsNotNone(live.scene())
        live.invalidate("offline")
        live.publish(f)
        self.assertIsNone(live.scene())
        self.assertIsNone(live.latest)
