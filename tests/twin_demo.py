"""Repeat the portable reconstruction using just the bundled image pairs."""
import base64
import json
import unittest

import numpy as np

from twin.lumi_demo import DEMO, camera, reconstruct


class Demo(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.scene = json.loads((DEMO / "scene.json").read_text())
        cls.data = reconstruct(cls.scene)

    def test_optical_frames(self):
        for spec in self.scene["cameras"].values():
            _, transform = camera(spec)
            r = transform[:3, :3]
            self.assertAlmostEqual(np.linalg.det(r), 1)
            forward = np.array(spec["look"]) - spec["eye"]
            np.testing.assert_allclose(r[:, 2], forward / np.linalg.norm(forward))
            np.testing.assert_allclose(transform[:3, 3]*1000, spec["eye"])

    def test_reconstruction_and_motion(self):
        self.assertFalse(self.data["control"] or self.data["live"])
        self.assertEqual(len(self.data["frames"]), 3)
        centers = []
        for frame in self.data["frames"]:
            self.assertAlmostEqual(frame["table"], -300, delta=.2)
            self.assertGreater(frame["overlap"]["count"], 1500)
            self.assertLess(frame["overlap"]["medianGap"], 2)
            self.assertEqual(set(frame["views"]), {"head", "waist"})
            red = []
            for view in frame["views"].values():
                self.assertGreater(view["points"], 19000)
                xyz = np.frombuffer(base64.b64decode(view["xyz"]), "<i2").reshape(-1, 3)*view["unitMm"]
                rgb = np.frombuffer(base64.b64decode(view["rgb"]), np.uint8).reshape(-1, 3)
                r, g, b = rgb.astype(float).T
                red.append(xyz[(r > 1.7*g) & (r > 1.7*b) & (r > 110)])
            points = np.vstack(red)
            self.assertGreater(len(points), 700)
            # Fit the ball independently of its labelled position and radius.
            values = np.sum(points**2, axis=1)
            fit = np.linalg.lstsq(np.c_[2*points, np.ones(len(points))], values, rcond=None)[0]
            centers.append(fit[:2])
            np.testing.assert_allclose(fit[:2], frame["sphere"], atol=2)
        self.assertGreater(np.linalg.norm(centers[0]-centers[-1]), 140)

    def test_geometry_independent_of_object_labels(self):
        altered = dict(self.scene, boxes=[], cylinder={}, sphere={}, table={"center": [0, 0, 0]})
        altered["frames"] = [dict(self.scene["frames"][0], sphere_xy=[0, 0])]
        frame = reconstruct(altered)["frames"][0]
        for key in ("views", "table", "overlap"):
            self.assertEqual(frame[key], self.data["frames"][0][key])


if __name__ == "__main__":
    unittest.main()
