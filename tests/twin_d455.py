"""Exercise the third view with synthetic frames only, without any device or network."""
from contextlib import redirect_stderr
import io
import json
from pathlib import Path
import struct
import tempfile
import time
import unittest
from unittest.mock import patch

import numpy as np

from twin.lumi_d455 import D455, nearest, validate_profile, table_support
from twin.lumi_model import encoded
from twin.serve import main


class ExternalView(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name)/'fixture.json'
        self.active = dict(width=1280, height=720, model="Inverse Brown Conrady",
                           depth_scale_m=.001, coeffs=[0]*5, K=[[640, 0, 640], [0, 640, 360], [0, 0, 1]])
        t = np.diag([1., -1., -1., 1.])
        t[:3, 3] = [.4, 0, .2]
        self.reference = dict(axes=[0]*4, cameras=dict(head=dict(T_sdkBase_rgbOptical_m=np.eye(4).tolist())))
        self.report = dict(profile=dict(self.active, serial='123'), execution_ready=False,
                           reference_axes=[0]*4, station_axes=[0]*4, reference='head',
                           held_out_by_pose=[dict(rmse_mm=.5)]*2, reference_transform=np.eye(4).tolist(),
                           T_sdkBase_rgbOptical_m=t.tolist())

    def camera(self):
        self.path.write_text(json.dumps(self.report))
        return D455(self.path, self.reference, -300)

    def test_extrinsics_and_intrinsics(self):
        cam = self.camera()
        self.assertEqual(len(cam.corners), 5)
        validate_profile(self.active, cam.profile)
        k = np.asarray(self.active['K'], float)
        k[0, 0] = k[1, 1] = 640.5
        validate_profile(dict(self.active, K=k.tolist()), cam.profile)
        for key, value in [('width', 640), ('coeffs', [1]*5), ('depth_scale_m', .002),
                           ('K', [[640, 0, 630], [0, 640, 360], [0, 0, 1]]),
                           ('K', [[644, 0, 640], [0, 644, 360], [0, 0, 1]])]:
            with self.assertRaises(ValueError):
                validate_profile(dict(self.active, **{key: value}), cam.profile)
        self.report['T_sdkBase_rgbOptical_m'][0][0] = -1
        with self.assertRaises(ValueError):
            self.camera()

    def test_time_window(self):
        observations = [(1.012,), (1.024,), (1.060,)]
        self.assertEqual(nearest(observations, 1, .04, 1.1), ((1.024,), 40.))
        self.assertIsNone(nearest(observations, 1, .07, 1.1))
        self.assertIsNone(nearest(observations, 1, .04, 1.3))
        self.assertIsNone(nearest(observations, .94, .020, 1.1))
        self.assertIsNone(nearest(observations, 1, .04, 1.03))
        self.assertIsNone(nearest([], 1, .01, 1.1))

    def test_external_plane(self):
        xy = np.mgrid[300:650:12,-190:200:12].reshape(2,-1).T
        q = np.column_stack((xy,np.full(len(xy),-300)))
        self.assertTrue(table_support(q,-302))
        self.assertFalse(table_support(q,None))
        self.assertFalse(table_support(q,-230))
        self.assertFalse(table_support(q[:30],-300))

    def test_stream_and_fusion(self):
        cam = self.camera()
        # One valid pixel, one hole and one false return below the table.
        rays = np.zeros((240, 427, 3), np.float32)
        rays[:, :, 2] = 1
        image = np.zeros((720, 1280, 3), np.uint8)
        z = np.zeros((720, 1280), np.uint16)
        z[717, 633], z[717, 639] = 500, 620
        payload = ((json.dumps(self.active)+'\n').encode()+rays.tobytes()+
                   struct.pack('d', time.monotonic())+image.tobytes()+z.tobytes())
        with self.assertRaises(EOFError):
            cam.read(io.BytesIO(payload))
        stamp, view, xyz, _ = cam.history[-1]
        self.assertEqual((view['width'], view['height'], view['points']), (427, 240, 1))
        np.testing.assert_allclose(xyz, [[400, 0, -300]], atol=.001)
        head = dict(xyz=encoded(np.array([4020, 0, -3000], '<i2')), unitMm=.1)
        def frame():
            return dict(views=dict(head=head, waist={}), axes=[0]*4, overlap=dict(count=12))
        f = frame()
        cam.attach(f, stamp-.012, .010)
        self.assertNotIn('d455',f['views'])
        preview = frame()
        cam.preview_only = True
        with patch('twin.lumi_d455.table_support', return_value=True):
            cam.attach(preview, stamp-.012, .010)
        self.assertEqual(preview["externalPreview"], view["jpg"])
        self.assertEqual(list(preview["views"]), ["head", "waist"])
        self.assertNotIn("d455Overlap", preview)
        self.assertNotIn("threeSkew", preview)
        cam.preview_only = False
        with patch('twin.lumi_d455.table_support', return_value=True):
            cam.attach(f, stamp-.012, .010)
        self.assertEqual(f['overlap'], dict(count=12))
        self.assertEqual(f['d455Overlap']['count'], 1)
        self.assertAlmostEqual(f['d455Overlap']['medianGap'], 2, places=3)
        self.assertEqual(f['threeSkew'], 12.)
        self.assertAlmostEqual(f["imageSample"], stamp-.012)
        for axes, age in [([1]*4, .012), ([0]*4, .10)]:
            f = dict(frame(), axes=axes)
            cam.attach(f, stamp-age, .01)
            self.assertEqual(set(f['views']), {'head', 'waist'})
            self.assertNotIn('d455Overlap', f)

    def test_read_only_cli(self):
        for options in (['--lingbot-depth', 'x'], ['--lingbot-pair', 'head-waist'],
                        ['--d455-preview-only'], ['--lumi-live','--fusion','--d455','x',
                         '--d455-preview-only','--lingbot-depth','y','--lingbot-pair','head-d455']):
            with patch('sys.argv', ['serve.py', *options]), redirect_stderr(io.StringIO()):
                with self.assertRaises(SystemExit) as exc:
                    main()
                self.assertEqual(exc.exception.code, 2)
        for options in (['--lumi-live', '--no-cameras'], ['--lumi-control', '--visual-grip', 'open'],
                        ['--lumi-demo'], []):
            with patch('sys.argv', ['serve.py', '--d455', 'x', *options]), redirect_stderr(io.StringIO()):
                with self.assertRaises(SystemExit) as exc:
                    main()
                self.assertEqual(exc.exception.code, 2)
