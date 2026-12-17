"""Optional D455 layer for the read-only Lumi mirror. Never used by control."""
import base64
from collections import deque
import json
from pathlib import Path
import re
import struct
import subprocess
import sys
import tempfile
import threading
import time

import numpy as np

if __package__:
    from .lumi_twin import Projection, STRIDE, overlap, reconstruct_view, thumbnail
else:
    from lumi_twin import Projection, STRIDE, overlap, reconstruct_view, thumbnail


def validate_profile(active, profile):
    # Serial is checked by the reader before streaming. Only the focal lengths
    # varied between the calibration captures. Rays come from the active SDK.
    fixed = {k: v for k, v in profile.items() if k not in ("serial", "K")}
    if {k: v for k, v in active.items() if k != "K"} != fixed:
        raise ValueError("D455 图像规格、深度比例或畸变参数已变化")
    expected, actual = (np.asarray(p["K"], float) for p in (profile, active))
    mask = np.ones((3, 3), bool)
    mask[0, 0] = mask[1, 1] = False
    if (expected.shape != (3, 3) or actual.shape != (3, 3)
            or not np.array_equal(expected[mask], actual[mask])
            or not np.all(expected[~mask] > 0)):
        raise ValueError("D455 内参不匹配")
    ratio = actual[~mask]/expected[~mask]
    if not (np.max(abs(ratio-1)) <= .002 and np.ptp(ratio) < 1e-5):
        raise ValueError("D455 焦距变化过大，请重新检查标定")


def nearest(samples, oldest, skew, now):
    """Choose an observation whose receive time fits both Orbbec streams."""
    if not samples or not 0 <= skew <= .060 or not 0 <= now-oldest <= .250 or oldest+skew > now:
        return None
    newest = oldest + skew
    sample = min(samples, key=lambda s: abs(s[0] - (oldest + skew/2)))
    span = max(newest, sample[0]) - min(oldest, sample[0])
    if not (0 <= now-sample[0] <= .250 and 0 <= span <= .060):
        return None
    return sample, round(span*1000, 1)


def table_support(cloud, table):
    """Reject gross vertical displacement or obscured support. Cannot detect XY drift."""
    if table is None or not np.isfinite(table):
        return False
    band = cloud[np.abs(cloud[:, 2]-table) <= 12]
    return len(band) >= 100 and np.min(np.ptp(band[:, :2], axis=0)) >= 180


def block(stream, n):
    data = stream.read(n)
    if len(data) != n:
        raise EOFError("D455 数据流已关闭")
    return data


class D455:
    def __init__(self, path, cal, table_floor_mm, *, preview_only=False, native=False, near=False):
        self.near = near
        self.native = native
        self.preview_only = preview_only
        report = json.loads(Path(path).read_text())
        self.report = report
        self.active = None
        # Use the same lower limit as the rua tabletop validation interval.
        # Discard subsurface stereo mismatches, never project them onto the desk.
        self.floor_mm = float(table_floor_mm) - 25
        if not -600 <= self.floor_mm < 300:
            raise ValueError("无效的工作台高度")
        self.profile = p = report["profile"]
        self.transform = t = np.asarray(report["T_sdkBase_rgbOptical_m"], float)
        self.axes = np.asarray(report["station_axes"], float)
        if (report.get("execution_ready") is not False or report.get("reference") != "head"
                or len(report.get("held_out_by_pose", [])) < 2
                or report["reference_axes"] != cal["axes"]
                or report["reference_transform"] != cal["cameras"]["head"]["T_sdkBase_rgbOptical_m"]
                or self.axes.shape != (4,) or not np.isfinite(self.axes).all()
                or t.shape != (4, 4) or not np.isfinite(t).all()
                or not np.array_equal(t[3], [0, 0, 0, 1])
                or not np.allclose(t[:3, :3].T @ t[:3, :3], np.eye(3), atol=1e-6)
                or not np.isclose(np.linalg.det(t[:3, :3]), 1)
                or not re.fullmatch(r'[0-9]+', p["serial"])
                or (p["width"], p["height"]) != (1280, 720)
                or p["model"] != "Inverse Brown Conrady"):
            raise ValueError("请检查 D455 外参、验证记录和头部参考标定")
        # Pinhole outline for the UI only. Reconstruction uses the SDK LUT below.
        corners = np.array([[0, 0, 1], [1279, 0, 1], [1279, 719, 1], [0, 719, 1]])
        rays = corners @ np.linalg.inv(p["K"]).T @ t[:3, :3].T
        self.corners = [t[:3, 3].tolist(), *(t[:3, 3]+.22*rays).tolist()]
        self.history = deque(maxlen=10)
        self.reason = "D455 启动中"
        self.done = threading.Event()
        self.worker = threading.Thread(target=self.run, daemon=True)
        self.proc = None

    def start(self):
        self.worker.start()

    def close(self):
        self.done.set()
        proc = self.proc
        if proc is not None:
            proc.terminate()
        self.worker.join(timeout=4)

    def run(self):
        try:
            with tempfile.TemporaryDirectory(prefix="lumi-d455-") as tmp:
                binary = Path(tmp)/"reader"
                subprocess.run(["g++", "-std=c++17", "-O2", str(Path(__file__).with_suffix(".cpp")),
                                "-o", str(binary), "-L/usr/local/lib", "-lrealsense2"], check=True, timeout=30)
                for attempt in range(3):
                    if self.done.is_set():
                        return
                    try:
                        cmd = [binary, "--near"] if self.near else [binary]
                        with subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE) as proc:
                            self.proc = proc
                            try:
                                proc.stdin.write(f"{self.profile['serial']} {1 if self.native else STRIDE}\n".encode())
                                proc.stdin.close()
                                self.read(proc.stdout)
                                return
                            finally:
                                proc.terminate()
                                self.proc = None
                    except (EOFError, BrokenPipeError, json.JSONDecodeError):
                        # An early USB stream failure can occur as a preview
                        # releases its handles. Never retry a calibration mismatch.
                        if self.active or attempt == 2:
                            raise
                        self.done.wait(1.5)
        except Exception as exc:
            self.history.clear()
            self.reason = "D455 离线，请检查设备和标定"
            if not self.done.is_set():
                print(self.reason, exc, file=sys.stderr, flush=True)

    def read(self, stream):
        profile = json.loads(stream.readline(2048))
        try:
            validate_profile(profile, self.profile)
        except ValueError:
            print("D455 当前内参", profile.get("K"), file=sys.stderr, flush=True)
            raise
        y, x = np.mgrid[:720:STRIDE, :1280:STRIDE]
        size = 1280*720 if self.native else x.size
        lut = np.frombuffer(block(stream, size*12), np.float32).reshape(-1, 3)
        if not np.isfinite(lut).all() or not np.all(lut[:, 2] == 1):
            raise ValueError("无效的 D455 像素射线")
        if self.native:
            # SDK inverse Brown-Conrady rays from the active stream, not an
            # approximation based on the pinhole intrinsics in the report.
            rotation = self.transform[:3, :3].astype(np.float32)
            full_rays = np.ascontiguousarray(lut @ rotation.T)
            lut = lut.reshape(720,1280,3)[::STRIDE,::STRIDE].reshape(-1,3)
        ray = Projection(lut @ self.transform[:3, :3].T, self.transform[:3, 3], x, y,
                         rows=720, floor_mm=self.floor_mm)
        self.unit = ray.unit
        self.active = profile
        while not self.done.is_set():
            stamp, = struct.unpack("d", block(stream, 8))
            bgr = np.frombuffer(block(stream, 1280*720*3), np.uint8).reshape(720, 1280, 3)
            raw = np.frombuffer(block(stream, 1280*720*2), np.uint16).reshape(720, 1280)
            start = time.monotonic()
            if not 0 <= start-stamp <= .25:
                continue
            if self.preview_only:
                self.history.append((stamp, {"jpg": thumbnail(bgr)}, None, time.monotonic()-start))
                self.reason = "D455 未同步"
                continue
            depth = raw.astype(np.float32)*profile["depth_scale_m"]
            view, cloud, _ = reconstruct_view(ray, bgr, depth, "CPU")
            view["depthSize"] = [848, 480] if self.near else [1280, 720]
            self.reason = "D455 未同步" if len(cloud) else "D455 无工作区深度"
            if len(cloud):
                item = (stamp, view, cloud, time.monotonic()-start)
                if self.native:
                    item += ((bgr, depth, full_rays, profile),)
                self.history.append(item)

    def attach(self, frame, oldest, skew):
        # A single external layer can disappear without affecting the original
        # images, telemetry, estimated obstacles or control geometry.
        if not frame.get("views"):
            return
        if not np.all(abs(np.asarray(frame["axes"])-self.axes) <= [.05, .07, .05, .05]):
            frame["externalNotice"] = "外轴偏离 D455 标定位姿"
            return
        match = nearest(tuple(self.history), oldest, skew, time.monotonic())
        if not match:
            frame["externalNotice"] = self.reason
            return
        item, span = match
        stamp, view, cloud, cost = item[:4]
        if self.preview_only:
            frame["externalPreview"] = view["jpg"]
            frame["externalNotice"] = "D455 仅预览 · 机位待复核"
            return
        if not table_support(cloud, frame.get('table')):
            frame["externalNotice"] = "D455 桌面不一致或被遮挡，请检查机位"
            return
        start = time.monotonic()
        head = frame["views"]["head"]
        points = np.frombuffer(base64.b64decode(head["xyz"]), "<i2").reshape(-1, 3)
        joint = overlap([points.astype(np.float32)*head.get("unitMm", 1), cloud])
        frame["views"]["d455"] = view
        frame["imageSample"] = min(oldest, stamp)
        frame["d455Overlap"] = joint
        frame["threeSkew"] = span
        frame["externalMs"] = round((cost+time.monotonic()-start)*1000, 1)
        return item[4] if self.native else None
