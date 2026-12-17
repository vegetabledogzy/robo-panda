"""GPU surface reconstruction for display only, using calibrated RGB-D views."""
import base64
import ctypes as ct
from concurrent.futures import ThreadPoolExecutor
import sys
from pathlib import Path
import shutil
import subprocess
import tempfile
import time

import cv2
import numpy as np

if __package__:
    from .lumi_model import encoded
else:
    from lumi_model import encoded


def build(native=False):
    with tempfile.TemporaryDirectory(prefix="lumi-volume-") as tmp:
        so = Path(tmp)/"fusion.so"
        nvcc = shutil.which("nvcc") or "/usr/local/cuda/bin/nvcc"
        cc = ["-ccbin", "g++-11"] if shutil.which("g++-11") else []
        flags = ["-DLUMI_NATIVE"] if native else []
        subprocess.run([nvcc, *cc, *flags, "-O3", "-arch=native", "--shared", "-Xcompiler", "-fPIC",
                        str(Path(__file__).with_suffix(".cu")), "-o", str(so)], check=True, timeout=45)
        return ct.CDLL(str(so))


def calibration(twin, report, active):
    params = []
    delta = np.zeros(3)
    visual = (report or {}).get("visual_waist")
    if visual:
        if visual['reference_waist'] != twin.cal['cameras']['waist']['T_sdkBase_rgbOptical_m']:
            raise ValueError("腰部参考标定变化")
        delta = np.asarray(visual['translation_mm'], float)
        if delta.shape != (3,) or not np.linalg.norm(delta) < 10:
            raise ValueError("腰部显示修正超限")
    for name in ('head', 'waist', 'd455'):
        if name == 'd455':
            if report is None and active is None:
                # The native kernel disables cameras with height zero. An
                # independent RGB monitor supplies no rays or calibration.
                params.append(np.zeros_like(params[0]))
                continue
            t = np.array(report['T_sdkBase_rgbOptical_m'])
            k, d, rows = np.asarray(active['K']), active['coeffs'], 240
        else:
            t = np.array(twin.cal['cameras'][name]['T_sdkBase_rgbOptical_m'])
            k, d = twin.vision.camera_intrinsics(name)
            rows = 267
        center = t[:3, 3]*1000
        if name == 'waist':
            center += delta
        params.append(np.r_[center, t[:3, :3].T.ravel(), k[0, 0], k[1, 1], k[0, 2], k[1, 2],
                            np.pad(np.ravel(d), (0, 8-np.size(d))), rows])
    return np.array(params, np.float32), np.rint(delta*10).astype(np.int16)


def texture(raw, xyz, table):
    # Normalized pull-push interpolation only affects the appearance of the
    # estimated tabletop. It never produces measured 3-D samples.
    # Fill gaps at low frequency while keeping all observed texels at full resolution.
    full = raw if raw.shape[1] > 448 else None
    if full is not None:
        raw = cv2.resize(raw, (224, 267), interpolation=cv2.INTER_AREA)
    rgb = raw[:, :, :3].astype(np.float32)
    weight = raw[:, :, 3:4].astype(np.float32)/255
    layers = [np.concatenate((rgb*weight, weight), axis=2)]
    for _ in range(6):
        layers.append(cv2.pyrDown(layers[-1]))
    fill = np.full((*layers[-1].shape[:2], 3), (47, 53, 55), np.float32)
    for image in reversed(layers):
        if image.shape[:2] != fill.shape[:2]:
            fill = cv2.resize(fill, image.shape[1::-1])
        w = image[:, :, 3:4]
        # Use nearby colors to repair small depth dropouts, fade at the boundary.
        image[:, :, :3] /= np.maximum(w, .004)
        alpha = np.minimum(w*8, 1)
        fill += alpha*(image[:, :, :3]-fill)
    if full is not None:
        fill = cv2.resize(cv2.convertScaleAbs(fill), full.shape[1::-1])
        cv2.copyTo(cv2.cvtColor(full, cv2.COLOR_RGBA2RGB), full[:, :, 3], fill)
    # Contact shading based only on reconstructed surfaces close to the desk.
    near = xyz[xyz[:, 2] < table+55] if full is None else xyz[(xyz[:, 2] > table+9) & (xyz[:, 2] < table+60)]
    if len(near):
        shadow = np.zeros((267, 224), np.uint8)
        i, j = np.rint((near[:, :2]-[180, -400])/3).astype(int).T
        shadow[j.clip(0, 266), i.clip(0, 223)] = 255
        shade = cv2.GaussianBlur(cv2.dilate(shadow, np.ones((3, 3), np.uint8)), (17, 17), 4)
        if full is None:
            fill *= (1-.34/255*cv2.resize(shade, (448, 534)))[:, :, None]
        else:
            shade = cv2.resize(cv2.convertScaleAbs(shade, alpha=-.14, beta=255), full.shape[1::-1])
            cv2.multiply(fill, cv2.cvtColor(shade, cv2.COLOR_GRAY2RGB), dst=fill, scale=1/255)
    ok, jpg = cv2.imencode('.jpg', cv2.cvtColor(cv2.convertScaleAbs(fill), cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 94])
    if not ok:
        raise ValueError("桌面纹理编码失败")
    return encoded(jpg)


class History:
    """Transient visual fill with immediate RGB and depth change invalidation."""
    def __init__(self):
        self.cache = self.seen = self.gray = None

    def merge(self, images, frame, reset):
        stamp = frame.get('imageSample', frame['sample'])
        now = np.zeros((3, 267, 427), np.uint8)
        for i, name in enumerate(('head', 'waist', 'd455')):
            if name not in frame['views']:
                continue
            v = frame['views'][name]
            img = cv2.imdecode(np.frombuffer(base64.b64decode(v['jpg']), np.uint8), 0)
            now[i, :v['height']] = cv2.resize(img, (427, v['height']))
        measured = images['xyz'][:, :, 0] != 0
        if reset or self.cache is None:
            self.cache = images.copy()
            self.seen = np.full(measured.shape, stamp)
            self.gray = now
            return images, 0
        filled = images.copy()
        added = 0
        for i in range(3):
            prev = self.cache[i]['xyz']
            valid = measured[i]
            existing = prev[:, 0] != 0
            gap = (valid & existing &
                   np.any(np.abs(images[i]['xyz']-prev)>100, axis=1)).reshape(267, 427)
            difference = cv2.absdiff(now[i], self.gray[i])
            # If the scene or the local depth neighborhood changed, the
            # previous geometry cannot explain a currently missing pixel.
            motion = (gap | (difference > 14)).astype(np.uint8)
            moving = cv2.dilate(motion, np.ones((11, 11), np.uint8)).ravel()
            support = cv2.boxFilter(valid.reshape(267,427).astype(np.uint8), cv2.CV_16U,
                                    (7, 7), normalize=False).ravel()
            reuse = (~valid & existing & (moving==0) & (support>=12) &
                     (stamp-self.seen[i] <= .38))
            # Ignore isolated old regions with no depth support in the current frame.
            filled[i][reuse] = self.cache[i][reuse]
            self.seen[i][valid] = stamp
            added += int(reuse.sum())
        self.cache = filled
        self.gray = now
        return filled, added


class Fusion:
    def __init__(self, twin, report, active, lib=None, *, native=False):
        if (report is None or active is None) and not (native and report is active is None):
            raise ValueError("缺少融合相机参数")
        self.params, self.delta = calibration(twin, report, active)
        self.lib = lib or build(native)
        self.native = None
        if native:
            if __package__:
                from .lumi_native import Native
            else:
                from lumi_native import Native
            self.native = Native(twin, self.params, self.lib)
        else:
            self.lib.fuse.argtypes = [ct.c_void_p, ct.c_void_p, ct.c_float, ct.c_int] + [ct.c_void_p]*4
            self.lib.fuse.restype = ct.c_int
        self.lib.polish.argtypes = [ct.c_void_p]*3
        self.lib.polish.restype = None
        self.lib.release.restype = None
        self.images = np.zeros((3, 427*267), dtype=[("xyz", "3<i2"), ("rgb", "3u1"), ("pad", "u1")])
        capacity = 3*800*1280 if native else 160000
        self.vertices = np.empty(capacity, dtype=[("xyz", "3<f4"), ("rgb", "4u1")])
        self.triangles = np.empty((2*capacity, 3), np.uint32)
        self.tex = np.empty((1068, 896, 4) if native else (534, 448, 4), np.uint8)
        self.counts = np.empty(6, np.int32)
        self.sample = self.height = None
        self.history = History()
        self.objects = self.tracker = self.pool = None
        self.completion = None
        self.sources = ("head", "waist") if native else ("head", "waist", "d455")

    def enable_tracking(self, model=None):
        if __package__:
            from .lumi_objects import Segment, annotate
            from .lumi_tracking import Tracker, inspect_frame
        else:
            from lumi_objects import Segment, annotate
            from lumi_tracking import Tracker, inspect_frame
        self.tracker = Tracker()
        self.inspect = inspect_frame
        if model:
            try:
                self.objects = Segment(model)
                self.annotate = annotate
                if self.objects.backend != 'CUDA':
                    raise RuntimeError('需要 ONNX Runtime CUDA 后端')
                self.pool = ThreadPoolExecutor(max_workers=1)
            except Exception as exc:
                self.objects = None
                print("分割未启动，保留几何跟踪", exc, file=sys.stderr)

    def close(self):
        if self.pool:
            self.pool.shutdown()
        self.lib.release()

    def render(self, f, native_data=None):
        start = time.perf_counter()
        table, stamp = f.get("table"), f.get("imageSample", f["sample"])
        if (table is None or not -330 < table < 250 or
                not all(f.get("views", {}).get(n) for n in self.sources)):
            self.sample = None
            if self.tracker:
                self.tracker.tracks.clear()
            return
        reset = self.sample is None or not 0 < stamp-self.sample < .3 or abs(table-self.height) > 5
        self.height = table if reset else .9*self.height+.1*table
        self.sample = stamp
        self.images.view(np.uint8).fill(0)
        sources = self.sources
        if self.native and "d455" in f["views"] and native_data[-1] is not None:
            sources = (*sources, "d455")
        for i, name in enumerate(sources):
            view = f["views"][name]
            if (view["width"], view["height"], view["unitMm"]) != (427, int(self.params[i, -1]), .1):
                raise ValueError("相机采样网格变化")
            pixels = np.frombuffer(base64.b64decode(view["pixels"]), "<u4")
            xyz = np.frombuffer(base64.b64decode(view["xyz"]), "<i2").reshape(-1, 3)
            rgb = np.frombuffer(base64.b64decode(view["rgb"]), "u1").reshape(-1, 3)
            self.images[i]["xyz"][pixels] = xyz+self.delta if i == 1 else xyz
            self.images[i]["rgb"][pixels] = rgb

        future = self.pool.submit(self.objects.observe, f) if self.objects else None
        outputs = [a.ctypes.data for a in (self.vertices, self.triangles, self.tex, self.counts)]
        if self.native:
            borrowed = 0
            rc, completion, preview = self.native.render(f, native_data, self.height, reset, outputs)
        else:
            visual, borrowed = self.history.merge(self.images, f, reset)
            completion = None
            if self.completion:
                try:
                    visual, completion = self.completion.apply(f, self.images, visual, self.height)
                except Exception as exc:
                    self.completion = None
                    print("深度补全中断，继续实测融合", exc, file=sys.stderr, flush=True)
            rc = self.lib.fuse(self.params.ctypes.data, visual.ctypes.data, self.height, reset, *outputs)
        if rc:
            if future:
                future.result()
            raise RuntimeError(f"CUDA fusion error {rc}")
        self.lib.polish(outputs[0], outputs[1], outputs[3])
        _, n, m = map(int, self.counts[:3])
        xyz = self.vertices['xyz'][:n]
        cells = self.triangles[:m]
        if self.tracker:
            scene = self.inspect(f, self.images, self.height, self.tracker)
            semantics = None
            if future:
                try:
                    masks, semantics = future.result()
                    self.annotate(scene, masks, self.images)
                except Exception as exc:
                    print('分割中断，保留几何跟踪', exc, file=sys.stderr)
                    self.objects = None
            scene['semantics'] = semantics
            f['scene'] = scene
        bits = 16 if n < 65536 else 32
        model = dict(sources=sources, historyPoints=borrowed, table=round(self.height, 2), vertices=n, triangles=m, bits=bits,
                     xyz=encoded(np.rint(xyz*10).astype('<i2')),
                     rgb=encoded(self.vertices['rgb'][:n, :3].copy()),
                     index=encoded(cells.astype('<u2' if bits == 16 else '<u4', copy=False)),
                     texture=texture(self.tex, xyz, self.height))
        model["ms"] = round((time.perf_counter()-start)*1000, 1)
        if self.native:
            model["native"] = dict(width=1280, height=800, pixels=2*1280*800,
                                   common=self.counts[3:5].tolist())
            if "d455" in sources:
                model["native"].update(externalTriangles=int(self.counts[5]), externalHeight=720,
                                       pixels=(2*800+720)*1280)
            if preview:
                model["jawPreview"] = preview
        if completion:
            model["completion"] = completion
        return model


class Reconstruction:
    """Optional renderer. Its failures must leave all three raw views usable."""
    def __init__(self, twin, camera, model=None, depth_model=None, pair=(0, 2), *, hq=False, complete_external=False):
        self.camera = camera
        self.twin = twin
        self.model = model
        self.depth_model = depth_model
        self.pair = pair
        self.engine = None
        self.failed = False
        cv2.setNumThreads(3)

        self.hq = hq
        if hq:
            # Compile and load before acquiring a camera or controller lock.
            self.engine = Fusion(twin, camera.report, camera.profile, native=True)
            self.engine.enable_tracking(model)
            if depth_model:
                try:
                    if __package__:
                        from .lumi_lingbot import DepthModel
                    else:
                        from lumi_lingbot import DepthModel
                    self.engine.native.complete_external = complete_external
                    self.engine.native.model = DepthModel(depth_model, tokens=1024 if complete_external else 1280)
                except Exception as exc:
                    print("原生深度补全未启动，保留实测表面", exc, file=sys.stderr, flush=True)

    def prepare(self, pair):
        if pair is None or self.failed:
            return None
        native = self.engine.native
        try:
            return native.prepare(pair)
        except Exception as exc:
            if not native.model:
                raise
            print("原生深度补全中断，保留实测表面", exc, file=sys.stderr, flush=True)
            native.model = None
            return native.prepare(pair)

    def attach(self, frame, native_data=None):
        if self.failed:
            frame["fusionNotice"] = "融合不可用，显示相机原始表面"
            return
        if not self.hq and not self.camera.active and not self.camera.preview_only:
            return
        try:
            if not self.engine:
                self.engine = Fusion(self.twin, self.camera.report, self.camera.active or self.camera.profile)
                if self.camera.preview_only:
                    self.engine.sources = ("head", "waist")
                self.engine.enable_tracking(self.model)
                if self.depth_model:
                    try:
                        if __package__:
                            from .lumi_lingbot import DepthModel, PairCompletion
                        else:
                            from lumi_lingbot import DepthModel, PairCompletion
                        rays = (self.twin.rays["head"].unit, self.twin.rays["waist"].unit,
                                getattr(self.camera, "unit", None))
                        self.engine.completion = PairCompletion(DepthModel(self.depth_model),
                                                                rays, self.engine.params, self.pair)
                    except Exception as exc:
                        print("深度补全未启动，继续实测融合", exc, file=sys.stderr, flush=True)
            frame["fusion"] = self.engine.render(frame, native_data)
            if self.depth_model and not (frame.get("fusion") or {}).get("completion"):
                frame["completionNotice"] = "深度补全不可用，继续实测融合"
        except Exception as exc:
            self.failed = True
            frame["fusionNotice"] = "融合中断，保留原始相机图层"
            print(frame["fusionNotice"], exc, file=sys.stderr, flush=True)

    def close(self):
        if self.engine:
            self.engine.close()
