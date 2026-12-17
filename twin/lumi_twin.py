"""Shared dual RGB-D reconstruction, recording playback and read-only hardware mirror."""
from contextlib import closing
import fcntl
import gzip
import importlib
import json
from pathlib import Path
import struct
import sys
import tempfile
import threading
import time
from types import SimpleNamespace
import urllib.request

import cv2
import numpy as np

if __package__:
    from .lumi_depth import DepthBudget, head_bias, correct_depth
    from .lumi_model import Model, encoded, pose_frame
else:
    from lumi_depth import DepthBudget, head_bias, correct_depth
    from lumi_model import Model, encoded, pose_frame

HERE = Path(__file__).resolve().parent
DEFAULT_SESSION = "logs/lumi_v5_bowl_20261214_2046/live"
CAMERAS = ("head", "waist")
STRIDE = 3


def three_module():
    """Reuse the repository's MIT-licensed Three.js without loading MuJoCo or a CDN."""
    with gzip.open(HERE.parent / "workshop/start-v1.gz") as src:
        size, = struct.unpack("<I", src.read(4))
        for name, length in json.loads(src.read(size)):
            data = src.read(length)
            if name == "three":
                license_text = (HERE.parent / "licenses/three-MIT.txt").read_bytes()
                return encoded(gzip.compress(b"/*\n" + license_text + b"*/\n" + data, mtime=0))
    raise ValueError("Missing Three.js in workshop pack")


def dumps(value):
    return json.dumps(value, separators=(",", ":"), allow_nan=False).replace("<", r"\u003c")


def session_paths(path):
    if (path / "geometry.json").is_file():
        return [path]
    frames = sorted(p.parent for p in path.glob("turn_*/geometry.json"))
    if not frames:
        raise ValueError(f"No geometry.json or turn_*/geometry.json under {path}")
    return frames


def read_feedback(raw):
    """Actual feedback remains useful during motion. Never substitute target joints."""
    if (any(raw.get(k + "_ret") != 0 for k in ("login", "status", "actual_joint"))
            or not raw["status"]["socket_connected"]):
        raise ValueError("控制器未连接或关节读取失败")
    pose = None
    if (all(raw.get(k + "_ret") == 0 for k in
            ("actual_tcp", "tool_id", "tool_data", "user_frame_id", "user_frame_data"))
            and raw["tool_id"] == 0 and raw["user_frame_id"] == 1
            and all(np.array_equal(raw[k], np.zeros(6)) for k in
                    ("tool_offset_native_mm_rpy_rad", "user_frame_native_mm_rpy_rad"))):
        pose = raw["actual_tcp_pose_mm_rpy_rad"]
    return raw["actual_joints_rad"], pose


def axis_values(rows):
    ordered = sorted(rows, key=lambda row: row["id"])
    if [r["id"] for r in ordered] != list(range(4)) or any(
            r["error"] or r["ecode"] for r in ordered):
        raise ValueError("外轴状态异常")
    return np.array([r["pos"] for r in ordered], dtype=float)


def overlap(clouds, size=10):
    """Average the two view centroids in shared 10 mm cells, in the SDK base."""
    def reduce_view(points):
        # The fixed work volume occupies less than 256 cells on each axis.
        x, y, z = np.floor((points + size/2) / size).astype(np.int64).T
        keys, indices, counts = np.unique((x*256 + y)*256 + z, return_inverse=True,
                                          return_counts=True)
        centers = np.column_stack([np.bincount(indices.ravel(), weights=v) for v in points.T])
        return keys, centers / counts[:, None]

    (head, a), (waist, b) = map(reduce_view, clouds)
    _, i, j = np.intersect1d(head, waist, assume_unique=True, return_indices=True)
    gap = np.linalg.norm(a[i]-b[j], axis=1)
    good = gap <= 8
    fused = ((a[i] + b[j]) / 2000)[good].astype("<f4")
    return dict(xyz=encoded(fused), count=len(fused),
                medianGap=float(np.median(gap[good])) if len(fused) else None)


class Projection:
    """Cull rays before lifting depth. Refine only observed centers inside the workcell."""

    def __init__(self, unit, center, x, y, *, rows=800, floor_mm=-600):
        self.height, self.width = x.shape
        self.bias = None
        self.unit = unit.astype(np.float32)
        self.center = (1000 * center).astype(np.float32)
        # Slab test against the SDK work volume in mm, including the table side.
        with np.errstate(divide="ignore"):
            a = ([180, -400, floor_mm] - self.center) / self.unit
            b = ([850, 700, 300] - self.center) / self.unit
        self.near = np.maximum(80, np.minimum(a, b).max(axis=1)).astype(np.float32)
        self.far = np.minimum(2000, np.maximum(a, b).min(axis=1)).astype(np.float32)
        self.index = (y * 1280 + x).ravel()
        self.inside = ((x >= 2) & (x < 1278) & (y >= 2) & (y < rows-2)).ravel()

    def lift(self, z, refine=True, *, correct=True):
        raw = z[::STRIDE, ::STRIDE].ravel().astype(np.float32, copy=False) * 1000
        pixels = np.flatnonzero((raw > self.near) & (raw < self.far))
        depth = raw[pixels]
        if refine:
            # Opposite samples cancel first-order surface slope. Require both to
            # agree, so an occluder or hole on one side never pulls an edge.
            index = self.index[pixels]
            index[~self.inside[pixels]] = 0
            source = z.ravel()
            total, weight = depth.copy(), np.ones_like(depth)
            for offset in (2, 2560, 1281, 1279):
                lo = source[index - offset] * 1000
                hi = source[index + offset] * 1000
                keep = ((index != 0) & (abs(lo-depth) < 10) & (abs(hi-depth) < 10)
                        & (abs(lo+hi-2*depth) < 12) & (lo > 80) & (hi > 80)
                        & (lo < 2000) & (hi < 2000))
                total += np.where(keep, lo + hi, 0)
                weight += 2 * keep
            depth = total / weight
        if correct and self.bias is not None:
            depth = correct_depth(depth, self.bias)
        if refine or (correct and self.bias is not None):
            ok = (depth > self.near[pixels]) & (depth < self.far[pixels])
            if not ok.all():
                pixels, depth = pixels[ok], depth[ok]
        return pixels, self.center + self.unit[pixels] * depth[:, None]


def projection(k, coeff, transform):
    """Precompute camera rays and the corners of the displayed frustum in metres."""
    y, x = np.mgrid[:800:STRIDE, :1280:STRIDE]
    uv = np.column_stack((x.ravel(), y.ravel())).astype(float)
    xy = cv2.undistortPoints(uv[:, None], k, coeff).reshape(-1, 2)
    unit = np.c_[xy, np.ones(len(xy))] @ transform[:3, :3].T
    center = transform[:3, 3]
    w = x.shape[1]
    corners = [center.tolist(), *(center + .22 * unit[[0, w-1, -1, -w]]).tolist()]
    return Projection(unit, center, x, y), corners


def thumbnail(bgr):
    thumb = cv2.resize(bgr, (512, round(512*bgr.shape[0]/bgr.shape[1])), interpolation=cv2.INTER_LINEAR)
    ok, jpg = cv2.imencode(".jpg", thumb, [cv2.IMWRITE_JPEG_QUALITY, 88])
    if not ok:
        raise ValueError("JPEG encoding failed")
    return encoded(jpg)


def reconstruct_view(ray, bgr, z, mode):
    """Pack measured samples for the same viewer in synthetic and hardware modes."""
    pixels, points = ray.lift(z, mode == "CPU")
    visible = points[:, 1] < 400
    cloud = points[visible]
    pixels = pixels[visible]
    # Retain 0.1 mm coordinates without increasing the frame size.
    xyz = np.rint(cloud * 10).astype("<i2")
    rgb = bgr.reshape(-1, 3)[ray.index[pixels], ::-1]
    view = dict(width=ray.width, height=ray.height, unitMm=.1, xyz=encoded(xyz),
                pixels=encoded(pixels.astype("<u4")), rgb=encoded(rgb), jpg=thumbnail(bgr),
                points=len(pixels))
    return view, cloud, points[~visible].astype(float)


def viewer_html(data):
    template = (HERE / "lumi.html.in").read_text()
    return (template.replace("/* STYLE */", (HERE / "lumi.css").read_text())
            .replace("/* VIEWER */", (HERE / "lumi.mjs").read_text())
            .replace("/* DATA */", dumps(data))).encode()


class Twin:
    def __init__(self, rua, urdf=None, backend="auto"):
        self.depth = DepthBudget(backend)
        self.root = Path(rua).resolve()
        sys.path.insert(0, str(self.root))
        self.rig = importlib.import_module("lumi.rig")
        if self.rig.ROOT.resolve() != self.root:
            raise ValueError("Unexpected Lumi package location")
        self.vision = importlib.import_module("lumi.vision")
        self.cal = self.rig.CAL
        self.model = Model(urdf)
        self.control_mesh = None
        self.rays, self.corners = {}, {}
        for name in CAMERAS:
            transform = np.asarray(self.cal["cameras"][name]["T_sdkBase_rgbOptical_m"])
            self.rays[name], self.corners[name] = projection(
                *self.vision.camera_intrinsics(name), transform)

        try:
            self.rays["head"].bias = head_bias(self)
        except (KeyError, OSError, ValueError, cv2.error) as exc:
            print("跳过头部深度修正 ·", exc, file=sys.stderr)

    def pose(self, q, axes, pose, opening=None):
        return pose_frame(self.model, q, axes, pose, opening, self.cal["gripper"]["pads_mm"])

    def calibrated(self, axes):
        # Same bounds as rua/lumi/rig.py, including the measured waist offset.
        return bool(np.all(np.abs(np.asarray(axes) - self.cal["axes"]) <= [.05, .07, .05, .05]))

    def detail(self, name, bgr, z, pad):
        """Native pixels near the estimated grasp center. Never mix them into the safety path."""
        t = np.asarray(self.cal["cameras"][name]["T_sdkBase_rgbOptical_m"])
        local = (pad - t[:3, 3]*1000) @ t[:3, :3]
        if not 80 < local[2] < 2000:
            return
        k, coeff = self.vision.camera_intrinsics(name)
        uv = cv2.projectPoints(local, np.zeros(3), np.zeros(3), k, coeff)[0].ravel()
        if not (0 <= uv[0] < 1280 and 0 <= uv[1] < 800):
            return
        x, y = np.rint(uv).astype(int)
        i, j = max(0, y-40), max(0, x-40)
        d = correct_depth(z[i:y+40, j:x+40] * 1000, self.rays[name].bias)
        v, u = np.nonzero((abs(d-local[2]) < 80) & (d > 80) & (d < 2000))
        # Skip pixels already sent in the wide view.
        keep = ((v+i) % STRIDE != 0) | ((u+j) % STRIDE != 0)
        v, u = v[keep], u[keep]
        if not len(v):
            return
        xy = cv2.undistortPoints(np.column_stack((u+j, v+i)).astype(np.float32), k, coeff)
        xyz = np.column_stack((xy.reshape(-1, 2), np.ones(len(v)))) * d[v, u, None]
        cloud = xyz @ t[:3, :3].T + t[:3, 3]*1000
        a, b, c = cloud.T
        good = ((a > 180) & (a < 850) & (abs(b) < 400) & (c > -600) & (c < 300)
                & (np.sum((cloud-pad)**2, axis=1) <= 80**2))
        if good.any():
            return dict(xyz=encoded(np.rint(cloud[good]*10).astype("<i2")),
                        rgb=encoded(bgr[v[good]+i, u[good]+j, ::-1]), points=int(good.sum()))

    def surfaces(self, frame, pair, skew, pose=None, *, live=False):
        start = time.perf_counter()
        if not self.calibrated(frame["axes"]):
            raise ValueError("外轴偏离手眼标定姿态，已停用点云")
        if not 0 <= skew <= .060:
            raise ValueError("头腰两路图像时间差超过 60 ms")
        views, clouds, sides = {}, [], []
        for name in CAMERAS:
            bgr, z = pair[name]
            if (z.shape != (800, 1280) or bgr.shape != (800, 1280, 3)
                    or bgr.dtype != np.uint8):
                raise ValueError(f"Invalid registered RGB-D data for {name}")
        pair, mode = self.depth.prepare(pair, live)
        pad = None
        if mode != "fast" and pose is not None and frame.get("pads"):
            pad = np.asarray(pose[:3]) + self.rig.rotation(pose) @ np.mean(frame["pads"], axis=0)
        for name in CAMERAS:
            bgr, z = pair[name]
            view, cloud, side = reconstruct_view(self.rays[name], bgr, z, mode)
            views[name] = view
            clouds.append(cloud)
            sides.append(side)
            if pad is not None:
                patch = self.detail(name, bgr, z, pad)
                if patch:
                    views[name]["detail"] = patch
        frame.update(views=views, skew=round(skew*1000, 1), overlap=overlap(clouds))
        try:
            if pose is not None:
                state = SimpleNamespace(pose=np.asarray(pose))
                scene = self.vision.geometry(clouds, state, sides)
                frame["boxes"] = np.asarray(scene.boxes).tolist()
                heights = scene.heights
            else:
                heights = self.vision.table(clouds, sides)
            frame["table"] = np.mean(heights).item()
        except self.rig.Halt:
            frame["notice"] = "未能确认桌面高度，保留原始点云"

        frame["backend"] = mode
        frame["headCorrected"] = self.rays["head"].bias is not None
        frame["buildMs"] = round(1000 * (time.perf_counter()-start), 1)
        if live:
            self.depth.finish(mode, frame["buildMs"])

    def load_pair(self, path):
        read = self.rig.read
        s = read(path / "geometry.json")["state"]
        pair, stamps = {}, []
        for name in CAMERAS:
            folder = path / "snapshot" / name
            meta = read(folder / "metadata.json")
            cal = self.cal["cameras"][name]
            if (meta["serial_number"] != cal["serial_number"] or meta["label"] != name
                    or meta["sdk_active_camera_parameters"] != cal["active_camera_parameters"]
                    or not meta["aligned_shapes_match"]
                    or not 0 <= meta["color_depth_timestamp_difference_ms"] <= 40):
                raise ValueError(f"Uncalibrated or unpaired RGB-D archive: {folder}")
            stamps.append(meta["received_monotonic_s"])
            pair[name] = tuple(np.load(folder / file, allow_pickle=False)
                               for file in ("bgr.npy", "depth_m.npy"))
        return s, pair, abs(stamps[1]-stamps[0])

    def recorded(self, path):
        s, pair, skew = self.load_pair(path)
        frame = self.pose(s["joints"], s["axes"], s["pose"], s["grip"]["angle"])
        self.surfaces(frame, pair, skew, s["pose"])
        frame["label"] = path.name
        return frame

    def page(self, recording=None, *, control=False, fusion=False):
        data = dict(three=three_module(), meshes=self.model.meshes(), corners=self.corners,
                    live=recording is None, control=control, frames=[])
        if control:
            k, _ = self.vision.camera_intrinsics("head")
            transform = self.cal["cameras"]["head"]["T_sdkBase_rgbOptical_m"]
            data["headCamera"] = dict(width=1280, height=800, k=k.tolist(),
                                      transform=np.asarray(transform).ravel().tolist())
        if fusion and recording is None:
            data["fusion"] = True
        if recording is not None:
            data["session"] = recording.parent.name + "/" + recording.name
            data["frames"] = [self.recorded(p) for p in session_paths(recording)]
        return viewer_html(data)


class Live:
    """No browser commands. Only the read-role bridge, GET status and camera preview."""
    def __init__(self, twin, cameras=True, opening=None, d455=None, fusion=None):
        self.opening = opening
        self.d455 = d455
        self.fusion = fusion
        self.twin = twin
        self.cameras = cameras
        self.done = threading.Event()
        self.latest = None
        self.pair = None
        self.camera_status = "等待双相机" if cameras else "仅关节模式"
        self.reason = "等待 SDK 反馈"
        self.worker = threading.Thread(target=self.run, daemon=True)
        self.ready = threading.Condition()
        self.pending = self.raw = None
        self.hq = getattr(fusion, "hq", False)
        self.preparer = threading.Thread(target=self.prepare_loop, daemon=True) if self.hq else None
        self.invalid_before = 0.
        self.renderer = threading.Thread(target=self.render_loop, daemon=True) if fusion else None

    def start(self):
        if self.preparer:
            self.preparer.start()
        if self.renderer:
            self.renderer.start()
        if self.d455:
            self.d455.start()
        self.worker.start()

    def close(self):
        self.done.set()
        with self.ready:
            self.ready.notify_all()
        self.worker.join(timeout=8)
        if self.d455:
            self.d455.close()
        if self.preparer:
            self.preparer.join(timeout=8)
        if self.renderer:
            self.renderer.join(timeout=8)

    def invalidate(self, reason):
        with self.ready:
            self.reason = reason
            self.latest = self.pending = self.raw = None
            self.invalid_before = time.monotonic()
            self.ready.notify_all()

    def publish(self, frame):
        result = (frame["sample"], dumps(frame).encode(), frame.get("scene"))
        with self.ready:
            if result[0] >= self.invalid_before and not self.done.is_set():
                self.latest = result
                self.ready.notify_all()

    def prepare_loop(self):
        # Model inference overlaps mesh building and transport. Drop pending
        # frames as a unit, never combine an old prediction with new color.
        while not self.done.is_set():
            with self.ready:
                self.ready.wait_for(lambda: self.raw is not None or self.done.is_set())
                if self.done.is_set():
                    return
                (frame, pair), self.raw = self.raw, None
            try:
                prepared = self.fusion.prepare(pair)
            except Exception as exc:
                self.invalidate(str(exc)[:140])
                continue
            with self.ready:
                if frame["sample"] >= self.invalid_before:
                    self.pending = frame, prepared
                    self.ready.notify_all()

    def render_loop(self):
        # Only keep the newest complete input while the GPU is busy.
        try:
            while not self.done.is_set():
                with self.ready:
                    self.ready.wait_for(lambda: self.pending is not None or self.done.is_set())
                    if self.done.is_set():
                        return
                    (frame, prepared), self.pending = self.pending, None
                try:
                    self.fusion.attach(frame, prepared)
                    self.publish(frame)
                except (OSError, ValueError) as exc:
                    self.invalidate(str(exc)[:140])
        finally:
            self.fusion.close()

    def scene(self):
        latest = self.latest
        return latest[2] if latest else None

    def frame(self, after=None):
        if after is not None:
            with self.ready:
                self.ready.wait_for(lambda: not self.latest or self.latest[0] != after or
                                    self.done.is_set(), timeout=.25)
        latest = self.latest
        if latest and time.monotonic() - latest[0] <= 1:
            return None if after == latest[0] else latest[1]
        return dumps(dict(unavailable=self.reason if not latest else "反馈已过期")).encode()

    def camera_loop(self, transport):
        try:
            with tempfile.TemporaryDirectory(prefix="lumi-") as tmp, closing(transport.camera()) as camera:
                while not self.done.is_set():
                    result = camera.ask(dumps(dict(preview=tmp)), timeout=3)
                    if result.get("warning"):
                        self.camera_status = result["warning"]
                        self.pair = None
                        continue
                    images = {}
                    for name in CAMERAS:
                        bgr = cv2.imread(str(Path(tmp, name + ".jpg")))
                        raw = np.load(Path(tmp, name + ".npy"), allow_pickle=False)
                        scale = float(result["scale"][name])
                        if bgr is None or not 0 < scale < 100:
                            raise ValueError("无效的 RGB-D 帧")
                        images[name] = bgr, raw.astype(np.float32) * (scale / 1000)
                    self.pair = (result["oldest"], result["skew"], images)
                    self.done.wait(.008 if self.hq else .045)
        except Exception as exc:
            self.pair = None
            self.camera_status = "双相机离线 · " + str(exc)[:120]

    def sample(self, reader, http):
        now = time.monotonic()
        raw = reader.ask("READ", timeout=2)
        q, pose = read_feedback(raw)
        ip = self.twin.rig.CELL["robot_ip"]
        with http.open(f"http://{ip}:5000/api/extaxis/status", timeout=1) as res:
            rows = json.load(res)
        ext = axis_values(rows)
        frame = self.twin.pose(q, ext, pose, self.opening)
        frame["status"] = raw["status"]
        pair = self.pair
        external = None
        if not pair:
            frame["notice"] = self.camera_status
        elif not 0 <= time.monotonic() - pair[0] <= .25 or abs(now - pair[0]) > .15:
            frame["notice"] = "图像与反馈时间不匹配"
        elif any(not abs(r["vel"]) <= .05 for r in rows):
            frame["notice"] = "外轴运动中，已停用点云"
        else:
            try:
                self.twin.surfaces(frame, pair[2], pair[1], pose, live=True)
                frame["lag"] = round(abs(now - pair[0])*1000)
                if self.d455:
                    frame["imageSample"] = pair[0]
                    external = self.d455.attach(frame, pair[0], pair[1])
            except ValueError as exc:
                frame["notice"] = str(exc)
        frame["sample"] = now
        if self.renderer:
            with self.ready:
                if self.hq:
                    raw_pair = pair[2] if frame.get("views") else None
                    if external is not None:
                        raw_pair = dict(raw_pair, d455=external)
                    self.raw = frame, raw_pair
                else:
                    self.pending = frame, None
                self.ready.notify_all()
        else:
            self.publish(frame)

    def run(self):
        transport = importlib.import_module("lumi.transport")
        http = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        try:
            with (self.twin.root / ".cache/pear_jaka_control.lock").open("a") as lock:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
                with closing(transport.sdk("read")) as reader:
                    camera = threading.Thread(target=self.camera_loop, args=(transport,), daemon=True)
                    if self.cameras:
                        camera.start()
                    try:
                        while not self.done.is_set():
                            try:
                                self.sample(reader, http)
                            except (OSError, ValueError) as exc:
                                self.invalidate(str(exc)[:140])
                            self.done.wait(.025 if self.hq else .04)
                    finally:
                        self.done.set()
                        with self.ready:
                            self.ready.notify_all()
                        if self.cameras:
                            camera.join(timeout=4)
        except Exception as exc:
            self.invalidate("只读会话中断 · " + str(exc)[:140])
            print(self.reason, file=sys.stderr, flush=True)
