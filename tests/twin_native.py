"""Native appearance is opt-in and does not alter measured frames or feedback."""
import io
import json
import threading
import time
import unittest
from contextlib import redirect_stderr
from types import SimpleNamespace
from unittest.mock import patch

import numpy as np

from twin.lumi_native import ArmAppearance, Native, arm_boxes, pack
from twin.lumi_twin import Live
from twin.serve import main


class NativeTests(unittest.TestCase):
    def test_native_grid_and_units(self):
        bgr = np.zeros((800, 1280, 3), np.uint8)
        depth = np.zeros((800, 1280), np.float32)
        bgr[71, 64] = [11, 22, 33]
        depth[71, 64] = .375
        pair = {"head": (bgr, depth), "waist": (bgr, depth)}
        color, mm = pack(pair)
        self.assertEqual(mm.shape, (2, 800, 1280))
        self.assertEqual(color[0, 71, 64].tolist(), [33, 22, 11])
        self.assertEqual(mm[1, 71, 64], 375)
        self.assertEqual(mm[1, 71, 63], 0)
        self.assertEqual(depth[71, 64], .375)
        self.assertTrue(color.flags.c_contiguous and mm.flags.c_contiguous)
        pair["waist"] = bgr, depth[::3, ::3]
        with self.assertRaises(ValueError):
            pack(pair)

    def test_third_view_padding_and_fallback(self):
        bgr = np.zeros((800, 1280, 3), np.uint8)
        z = np.zeros((800, 1280), np.float32)
        bgr[719, 1] = [11, 22, 33]
        z[719, 1] = .5
        pair = dict(head=(bgr, z), waist=(bgr, z), d455=(bgr[:720], z[:720], None, {}))
        native = Native.__new__(Native)
        native.complete_external = True
        native.model = SimpleNamespace(tokens=1024, predict=lambda rgb, depth: depth.copy())
        rgb, depth, pred, *rest = native.prepare(pair)
        self.assertEqual(pred.shape, (3, 800, 1280))
        self.assertEqual(rgb[2, 719, 1].tolist(), [33, 22, 11])
        self.assertEqual(depth[2, 719, 1], 500)
        self.assertFalse(rgb[2, 720:].any() or depth[2, 720:].any())
        native.complete_external = False
        self.assertEqual(native.prepare(pair)[2].shape[0], 2)
        del pair['d455']
        native.complete_external = True
        data = native.prepare(pair)
        self.assertEqual(data[2].shape[0], 2)
        self.assertIsNone(data[-1])

    def test_extra_options_require_read_only_fusion(self):
        for args in (["--d455-near"], ["--d455-native"], ["--lingbot-all"], ["--open-browser"],
                     ["--lumi-live", "--d455", "x", "--fusion", "--lumi-hq", "--d455-native",
                      "--d455-preview-only"],
                     ["--lumi-live", "--d455", "x", "--fusion", "--lumi-hq", "--d455-native",
                      "--lingbot-all", "--lingbot-depth", "x", "--lingbot-pair", "head-waist"]):
            with patch("sys.argv", ["serve.py", *args]), redirect_stderr(io.StringIO()):
                with self.assertRaises(SystemExit) as exc:
                    main()
                self.assertEqual(exc.exception.code, 2)

    def test_link_boxes_and_estimate_isolation(self):
        eye = np.eye(4)
        link = eye.copy()
        link[0, 3] = .4
        f = dict(sdk=eye.ravel().tolist(), opening=None,
                 links={"tip": eye.ravel().tolist(), "base": link.ravel().tolist()})
        before = json.dumps(f)
        bound = -np.ones(3)*4, np.ones(3)*4
        fixed = {"base": bound}
        base = arm_boxes(fixed, f)
        np.testing.assert_allclose(base[0] @ [400, 0, 0, 1], 0, atol=1e-5)
        self.assertTrue(abs((base[0] @ [420, 0, 0, 1])[0])>1)
        arm = ArmAppearance.__new__(ArmAppearance)
        arm.fixed, arm.moving = fixed, {"tip": bound}
        arm.estimate = lambda *_: None
        boxes, preview = arm.fit(f, None, None, False)
        self.assertIsNone(preview)
        self.assertEqual(len(boxes), 1)
        arm.estimate = lambda *_: dict(estimate=65, links={"tip": link.ravel().tolist()})
        boxes, preview = arm.fit(f, None, None, False)
        np.testing.assert_equal(boxes[0], boxes[1])
        self.assertEqual(preview["estimate"], 65)
        self.assertEqual(json.dumps(f), before)

    def test_drop_pending_frames_as_whole_pairs(self):
        started, release, published = threading.Event(), threading.Event(), threading.Event()
        processed = []

        def prepare(pair):
            processed.append(pair)
            if pair == 1:
                started.set()
                release.wait(2)
            return pair

        def attach(frame, value):
            frame["visual"] = value
            if value == 3:
                published.set()

        fusion = SimpleNamespace(hq=True, prepare=prepare, attach=attach, close=lambda: None)
        live = Live(None, fusion=fusion)
        live.preparer.start()
        live.renderer.start()
        try:
            with live.ready:
                live.raw = dict(sample=time.monotonic(), serial=1), 1
                live.ready.notify_all()
            self.assertTrue(started.wait(1))
            live.invalidate("drop")
            with live.ready:
                for i in (2, 3):
                    live.raw = dict(sample=time.monotonic(), serial=i), i
                live.ready.notify_all()
            release.set()
            self.assertTrue(published.wait(1))
            with live.ready:
                self.assertTrue(live.ready.wait_for(lambda: live.latest is not None, 1))
            self.assertEqual(processed, [1, 3])
            result = json.loads(live.frame())
            self.assertEqual(result["visual"], result["serial"])
            self.assertEqual(result["serial"], 3)
        finally:
            release.set()
            live.done.set()
            with live.ready:
                live.ready.notify_all()
            live.preparer.join(1)
            live.renderer.join(1)

    def test_requires_read_only_native_pair(self):
        for args in ([], ["--lumi-control", "--visual-grip", "open"],
                     ["--lumi-live", "--d455", "x", "--fusion"]):
            with patch("sys.argv", ["serve.py", "--lumi-hq", *args]), redirect_stderr(io.StringIO()):
                with self.assertRaises(SystemExit) as exc:
                    main()
                self.assertEqual(exc.exception.code, 2)
