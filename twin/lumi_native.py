"""Native multi-camera RGB-D display path. Never returns data to the measured scene."""
import ctypes as ct
import time

import cv2
import numpy as np

NAMES = ("head", "waist")
H, W = 800, 1280


def native_rays(twin):
    grid = np.indices((H, W), dtype=np.float32)[::-1].transpose(1, 2, 0)
    pixels = np.ascontiguousarray(grid.reshape(-1, 1, 2))
    rays = np.empty((2, H, W, 3), np.float32)
    for i, name in enumerate(NAMES):
        k, d = twin.vision.camera_intrinsics(name)
        xy = cv2.undistortPoints(pixels, k, d).reshape(H, W, 2)
        r = np.array(twin.cal['cameras'][name]['T_sdkBase_rgbOptical_m'], np.float32)[:3, :3]
        rays[i] = cv2.transform(xy, r)
    return rays


def pack(pair):
    names = NAMES + (("d455",) if "d455" in pair else ())
    rgb = np.empty((len(names), H, W, 3), np.uint8)
    depth = np.empty((len(names), H, W), np.float32)
    for i, name in enumerate(names):
        bgr, z = pair[name][:2]
        h = 720 if name == "d455" else H
        if (bgr.shape != (h, W, 3) or z.shape != (h, W) or
                bgr.dtype != np.uint8 or z.dtype != np.float32):
            raise ValueError("原生 RGB-D 网格变化")
        cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB, dst=rgb[i, :h])
        np.multiply(z, 1000, out=depth[i, :h])
        # Pad below the aligned D455 grid without rescaling the optical rays.
        rgb[i, h:] = 0
        depth[i, h:] = 0
    return rgb, depth


class ArmAppearance:
    """Fit a display-only finger pose to current raw depth, independently of the SDK."""

    def __init__(self, twin):
        if __package__:
            from .lumi_model import stl_vertices, visual_vertices
        else:
            from lumi_model import stl_vertices, visual_vertices
        model = twin.model
        self.gripper = model.gripper
        self.fixed, self.moving = {}, {}
        for link in model.root.findall("link"):
            name = link.get("name")
            if name.startswith("link_a"):
                xyz = visual_vertices(model.path, link.find("visual")) * 1000
                self.fixed[name] = xyz.min(0), xyz.max(0)
        tips = []
        for name, part in self.gripper.parts.items():
            xyz = stl_vertices(*part) * 1000
            moving = name.startswith(("gripper_left", "gripper_right"))
            bounds = self.moving if moving else self.fixed
            bounds[name] = xyz.min(0), xyz.max(0)
            if moving and name.endswith("1"):
                centers = xyz.reshape(-1, 3, 3).mean(1)
                tips.append((name, centers[np.linspace(0, len(centers)-1, 96, dtype=int)]))
        self.intrinsics = [twin.vision.camera_intrinsics(n) for n in NAMES]
        self.openings = np.arange(10, 101, 5)
        points = []
        for value in self.openings:
            links = {"link_at": np.eye(4)}
            self.gripper.attach(links, value)
            for name, xyz in tips:
                m = links[name]
                points.append(xyz @ m[:3, :3].T + 1000*m[:3, 3])
        self.tips = np.concatenate(points)
        self.last = None

    def estimate(self, frame, depth, params, reset):
        flange = np.reshape(frame["links"]["link_at"], (4, 4))
        m = np.linalg.solve(np.reshape(frame["sdk"], (4, 4)), flange)
        tips = self.tips @ m[:3, :3].T + m[:3, 3]*1000
        scores = []
        for i, (k, dist) in enumerate(self.intrinsics):
            xyz = (tips - params[i, :3]) @ params[i, 3:12].reshape(3, 3).T
            x, y = cv2.projectPoints(xyz, np.zeros(3), np.zeros(3), k, dist)[0].reshape(-1,2).T
            valid = (xyz[:, 2]>80) & (x>=0) & (x<W-1) & (y>=0) & (y<H-1)
            matched = np.zeros(len(tips), bool)
            z = depth[i, np.rint(y[valid]).astype(int), np.rint(x[valid]).astype(int)]
            matched[valid] = np.abs(z-xyz[valid, 2]) < 15
            # Require both fingers and a distinct peak in one camera. A
            # view along the opening axis cannot determine the gap.
            scores.append(matched.reshape(len(self.openings), 2, -1).mean(2).min(1))
        score = np.max(scores, axis=0)
        best = int(np.argmax(score))
        if score[best] < .35 or score[best]-np.median(score)<.12:
            self.last = None
            return None
        if not reset and self.last is not None and score[self.last] >= score[best]-.05:
            best = self.last
        self.last = best
        estimate = int(self.openings[best])
        links = {"link_at": flange}
        self.gripper.attach(links, estimate)
        return dict(estimate=estimate, links={n: links[n].ravel().tolist() for n in self.moving})

    def fit(self, frame, depth, params, reset):
        preview = None
        if frame.get("opening") is None:
            preview = self.estimate(frame, depth, params, reset)
            if not preview:
                return arm_boxes(self.fixed, frame), None
            frame = dict(frame, links={**frame["links"], **preview["links"]})
        return arm_boxes({**self.fixed, **self.moving}, frame), preview


def arm_boxes(bounds, frame):
    # Map SDK points in millimetres to each normalized, oriented box.
    boxes = []
    sdk = np.reshape(frame["sdk"], (4, 4))
    for name, (low, high) in bounds.items():
        link = np.reshape(frame["links"][name], (4, 4))
        m = np.linalg.solve(link, sdk)[:3]
        m[:, 3] = m[:, 3]*1000 - (high+low)*.5
        boxes.append(m/((high-low)*.5+6)[:, None])
    if len(boxes) > 16:
        raise ValueError("机械臂零件数量超限")
    return np.ascontiguousarray(boxes, np.float32)


class Native:
    def __init__(self, twin, params, lib):
        self.arm = ArmAppearance(twin)
        self.params = params.copy()
        self.params[:2, -1] = H
        self.params[2, -1] = 0
        self.external_rays = None
        self.complete_external = False
        lib.nativeExternal.argtypes = [ct.c_void_p]
        lib.nativeExternal.restype = ct.c_int
        self.bias = np.array(twin.rays["head"].bias or (0, 0, 0, 0), np.float32)
        self.lib = lib
        self.model = None
        lib.nativeInit.argtypes = [ct.c_void_p]
        lib.nativeInit.restype = ct.c_int
        lib.nativeFuse.argtypes = ([ct.c_void_p]*7 + [ct.c_int, ct.c_int, ct.c_float, ct.c_int] +
                                   [ct.c_void_p]*4)
        lib.nativeFuse.restype = ct.c_int
        rays = native_rays(twin)
        rc = lib.nativeInit(rays.ctypes.data)
        if rc:
            raise RuntimeError(f"CUDA rays error {rc}")

    def prepare(self, pair):
        rgb, depth = pack(pair)
        prediction, ms, tokens = None, None, None
        if self.model:
            tokens = self.model.tokens
            start = time.perf_counter()
            n = len(rgb) if self.complete_external else 2
            prediction = np.ascontiguousarray(self.model.predict(rgb[:n], depth[:n]), np.float32)
            if prediction.shape != depth[:n].shape:
                raise ValueError("深度模型输出大小不符")
            ms = round((time.perf_counter()-start)*1000, 1)
        return rgb, depth, prediction, ms, tokens, pair.get("d455")

    def render(self, frame, data, table, reset, outputs):
        rgb, depth, prediction, ms, tokens, external = data
        self.params[2, -1] = 0
        if external is not None:
            _, _, rays, profile = external
            if (rays.shape != (720*W, 3) or rays.dtype != np.float32 or not rays.flags.c_contiguous):
                raise ValueError("D455 原生射线格式错误")
            if self.external_rays is not rays:
                rc = self.lib.nativeExternal(rays.ctypes.data)
                if rc:
                    raise RuntimeError(f"CUDA D455 error {rc}")
                self.external_rays = rays
            self.params[2, 12:14] = profile["K"][0][0], profile["K"][1][1]
            self.params[2, -1] = 720
        added = np.zeros(3, np.int32)
        predicted = 0 if prediction is None else len(prediction)
        boxes, preview = self.arm.fit(frame, depth, self.params, reset)
        rc = self.lib.nativeFuse(rgb.ctypes.data, depth.ctypes.data,
                                 None if prediction is None else prediction.ctypes.data,
                                 self.bias.ctypes.data, added.ctypes.data, self.params.ctypes.data,
                                 boxes.ctypes.data, len(boxes), predicted, table, reset, *outputs)
        info = None
        if prediction is not None:
            info = dict(model="LingBot-Depth v0.5", points=dict(zip(NAMES+("d455",), map(int, added[:predicted]))),
                        ms=ms, tokens=tokens, displayOnly=True)
        return rc, info, preview
