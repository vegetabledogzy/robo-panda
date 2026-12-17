"""Offline contract checks. No sockets, controller logins, or device opens."""
import io
import json
from pathlib import Path
import time
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

from twin.serve import Handler

ROOT = Path("/mnt/data/rua")
ASSETS = Path(__file__).resolve().parents[1] / ".local/f100/source.urdf"
SESSION = ROOT / "logs/lumi_v5_bowl_20261214_2046/live"


def request(path, server, host="127.0.0.1:8765", method="GET"):
    raw = f"{method} {path} HTTP/1.0\r\nHost: {host}\r\n\r\n".encode()
    output = io.BytesIO()
    sock = SimpleNamespace(makefile=lambda *args: io.BytesIO(raw), sendall=output.write)
    with patch.object(Handler, "log_message"):
        Handler(sock, ("127.0.0.1", 0), server)
    return output.getvalue().split(b"\r\n\r\n", 1)


class Routes(unittest.TestCase):
    def test_loopback_only(self):
        server = SimpleNamespace(server_port=8765, lumi=b"Lumi", live=Mock(), frame=lambda: b"rgbd")
        server.live.frame.return_value = b"state"
        self.assertEqual(request("/twin/", server)[1], b"Lumi")
        self.assertEqual(request("/twin/frame.json", server)[1], b"rgbd")
        for path in ("/twin/", "/twin/lumi.json"):
            self.assertIn(b"403", request(path, server, host="other.test")[0])
        self.assertIn(b"501", request("/twin/lumi.json", server, method="POST")[0])
        server.live.frame.assert_not_called()
        head, body = request("/twin/lumi.json", server)
        self.assertEqual(body, b"state")
        self.assertIn(b"Cache-Control: no-store", head)
        server.live = None
        self.assertIn(b"503", request("/twin/lumi.json", server)[0])


@unittest.skipUnless(ASSETS.is_file() and SESSION.is_dir(), "requires local Lumi assets and recordings")
class LumiRecordings(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        from twin.lumi_twin import Twin
        cls.twin = Twin(ROOT)

    def test_model_and_feedback(self):
        t = self.twin
        meshes = t.model.meshes()
        self.assertEqual(len(meshes), 34)
        self.assertIn("gripper_connection", meshes)
        poses = []
        for path in sorted(SESSION.glob("turn_*/geometry.json")):
            state = t.rig.read(path)["state"]
            poses.append((state["joints"], state["axes"], state["pose"]))
        # These additional arm readings cover more configurations than the bowl sequence.
        for path in sorted(Path(t.cal["source"]).glob("sample_*/robot_before.json")):
            state = t.rig.read(path)
            poses.append((state["joints_rad"], t.cal["axes"], state["tcp_pose_mm_rpy_rad"]))
        self.assertGreaterEqual(len(poses), 20)
        for q, ext, pose in poses:
            f = t.pose(q, ext, pose)
            self.assertEqual(set(meshes), set(f["links"]))
            self.assertLess(f["error"], 3)
            self.assertNotIn("pads", f)
        with self.assertRaises(ValueError):
            t.pose([0]*5 + [float("nan")], ext, pose)

    def test_projection(self):
        from twin.lumi_twin import session_paths
        t = self.twin
        paths = session_paths(SESSION)
        self.assertEqual(len(paths), 10)
        for path in paths:
            frame = t.recorded(path)
            self.assertLess(abs(frame["table"] + 302), 6)
            self.assertIn("pads", frame)
            self.assertGreater(frame["overlap"]["count"], 50)
            self.assertLessEqual(frame["skew"], 60)
            for view in frame["views"].values():
                self.assertGreater(view["points"], 500)
        with self.assertRaisesRegex(ValueError, "60 ms"):
            t.surfaces(frame, {}, .061)
        frame["axes"][3] += 5
        with self.assertRaisesRegex(ValueError, "标定"):
            t.surfaces(frame, {}, .005)

    def test_equal_camera_weight_and_outliers(self):
        import numpy as np
        from twin.lumi_twin import overlap
        import base64
        head = np.array([[300, 0, 1]]*5 + [[396, -4, 0]])
        waist = np.array([[304, 0, 1], [404, 4, 0]])
        result = overlap([head, waist])
        self.assertEqual(result["count"], 1)
        self.assertEqual(result["medianGap"], 4)
        point = np.frombuffer(base64.b64decode(result["xyz"]), dtype="<f4")
        np.testing.assert_allclose(point, [.302, 0, .001])
        self.assertEqual(overlap([head, waist[:0]])["count"], 0)

    def test_f100_mimic_and_mount(self):
        import numpy as np
        s = self.twin.rig.read(SESSION / "turn_0001/geometry.json")["state"]
        def parts(estimate):
            return self.twin.pose(s["joints"], s["axes"], s["pose"], estimate)["links"]
        def span(links):
            a, b = (np.array(links["gripper_" + side + "1"]).reshape(4, 4)
                    for side in ("left", "right"))
            return np.linalg.norm(a[:3, 3] - b[:3, 3])
        closed, opened = parts(10), parts(100)
        for name in ("gripper_connection", "gripper_base", "link_at"):
            self.assertEqual(closed[name], opened[name])
        self.assertGreater(span(opened) - span(closed), .07)
        self.assertEqual(parts(0), closed)

    def test_read_only_sample(self):
        from twin.lumi_twin import Live, read_feedback
        raw = self.twin.rig.read(ROOT / "logs/lumi_v6_bowl_20261214_2133/after_off.json")["robot"]
        raw["joints_rad"] = [0]*6
        self.assertEqual(read_feedback(raw)[0], raw["actual_joints_rad"])
        self.assertIsNone(read_feedback(dict(raw, tool_id=1))[1])
        with self.assertRaises(ValueError):
            read_feedback(dict(raw, actual_joint_ret=2))
        reader, http = Mock(), Mock()
        reader.ask.return_value = raw
        axes = [dict(id=i, pos=p, error=False, ecode=0, vel=0)
                for i, p in enumerate(self.twin.cal["axes"])]
        http.open.return_value = io.BytesIO(json.dumps(axes[::-1]).encode())
        live = Live(self.twin, cameras=False)
        live.sample(reader, http)
        reader.ask.assert_called_once_with("READ", timeout=2)
        http.open.assert_called_once_with(
            f"http://{self.twin.rig.CELL['robot_ip']}:5000/api/extaxis/status", timeout=1)
        f = json.loads(live.frame())
        self.assertEqual(f["axes"], self.twin.cal["axes"])
        self.assertNotIn("views", f)
        self.assertNotIn("pads", f)
        self.assertIsNone(f["opening"])
        live.latest = (time.monotonic()-2, b"{}")
        self.assertIn("unavailable", json.loads(live.frame()))

    def test_detail_precision_and_budget(self):
        from twin.lumi_depth import DepthBudget
        from twin.lumi_twin import CAMERAS
        import numpy as np
        import base64
        t = self.twin
        f = t.recorded(SESSION / "turn_0001")
        self.assertIn(f["backend"], ("CUDA", "CPU"))
        self.assertTrue(any(v.get("detail") for v in f["views"].values()))
        for v in f["views"].values():
            self.assertEqual(v["unitMm"], .1)
            xyz = np.frombuffer(base64.b64decode(v["xyz"]), "<i2").reshape(-1, 3)
            self.assertEqual(len(xyz), v["points"])
            self.assertTrue((abs(xyz[:, 1]) <= 4000).all())
        budget = DepthBudget("cpu")
        pair = dict.fromkeys(CAMERAS)
        budget.finish("CPU", 40)
        self.assertEqual(budget.prepare(pair, True)[1], "fast")
        self.assertEqual(budget.prepare(pair, False)[1], "CPU")
        budget.cooldown = 0
        self.assertEqual(budget.prepare(pair, True)[1], "CPU")

    def test_symmetric_filter_leaves_holes_and_depth_edges(self):
        import numpy as np
        ray = self.twin.rays["waist"]
        z = np.zeros((800, 1280), np.float32)
        i = np.flatnonzero((ray.near < 585) & (ray.far > 615) & ray.inside)[0]
        y, x = divmod(ray.index[i], 1280)
        z[y, x] = .6
        z[y, x-2], z[y, x+2] = .602, .8
        pixels, raw = ray.lift(z, False)
        filtered, points = ray.lift(z)
        np.testing.assert_array_equal(pixels, filtered)
        np.testing.assert_allclose(raw, points)
        z[y, x+2] = .602
        np.testing.assert_allclose(ray.lift(z)[1][0], ray.center+ray.unit[i]*601.333333, atol=.0001)
        z[y, x] = np.nan
        self.assertFalse(ray.lift(z)[0].size)

    def test_held_out_reference_planes(self):
        from twin.lumi_bench import held_out
        from twin.lumi_depth import correct_depth
        import numpy as np
        twin = self.twin
        self.assertIsNone(twin.rays["waist"].bias)
        outside = np.array([0., 400., 750., 1400.])
        np.testing.assert_array_equal(correct_depth(outside, twin.rays["head"].bias), outside)
        for name in ("head", "waist"):
            distances = held_out(twin, name)
            self.assertGreater(len(distances), 10000)
            self.assertLess(len(distances), 25000)
            old, new = np.sqrt(np.mean(distances**2, axis=0))
            self.assertLess(new, old)
            self.assertLess(new, .75)

    def test_cuda_pixel_code_in_host_build(self):
        import ctypes
        import shutil
        import subprocess
        import tempfile
        import numpy as np
        if not shutil.which("g++"):
            self.skipTest("no g++")
        src = Path(__file__).resolve().parents[1] / "twin/lumi_depth.cu"
        with tempfile.TemporaryDirectory() as folder:
            lib = Path(folder) / "depth.so"
            subprocess.run(["g++", "-x", "c++", "-O3", "-shared", "-fPIC", str(src),
                            "-o", str(lib)], check=True)
            func = ctypes.CDLL(str(lib)).filter_depth
            z = np.full((800, 1280), .6, np.float32)
            z[:, 640:] = .9
            z[100, 101] = 0
            z[200, 200] = .605
            result = np.empty_like(z)
            self.assertEqual(func(ctypes.c_void_p(z.ctypes.data), ctypes.c_void_p(result.ctypes.data)), 0)
            np.testing.assert_allclose(result[:, 635:645], z[:, 635:645], atol=1e-6)
            self.assertEqual(result[100, 101], 0)
            self.assertAlmostEqual(result[200, 200], .6002, places=5)
            if self.twin.depth.cuda:
                np.testing.assert_allclose(self.twin.depth.cuda(z), result, atol=1e-6)
