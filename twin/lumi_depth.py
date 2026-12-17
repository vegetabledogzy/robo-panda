"""Optional CUDA preprocessing for the calibrated Orbbec pair. No GPU dependencies on CPU."""
import ctypes
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import threading
import time

import numpy as np


def load_cuda():
    nvcc = shutil.which("nvcc") or "/usr/local/cuda/bin/nvcc"
    with tempfile.TemporaryDirectory(prefix="lumi-depth-") as tmp:
        so = Path(tmp) / "depth.so"
        compiler = ["-ccbin", "g++-11"] if shutil.which("g++-11") else []
        subprocess.run([nvcc, *compiler, "-O3", "-arch=native", "--shared", "-Xcompiler", "-fPIC",
                        str(Path(__file__).with_suffix(".cu")), "-o", str(so)],
                       check=True, timeout=45)
        function = ctypes.CDLL(str(so)).filter_depth
    depth = np.ctypeslib.ndpointer(dtype=np.float32, shape=(800, 1280), flags="C_CONTIGUOUS")
    function.argtypes = (depth, depth)
    function.restype = ctypes.c_int
    lock = threading.Lock()

    def run(z):
        output = np.empty((800, 1280), np.float32)
        with lock:
            rc = function(np.ascontiguousarray(z, dtype=np.float32), output)
        if rc:
            raise RuntimeError(f"CUDA error {rc}")
        return output

    # Allocate, warm up, and check the driver before opening any live session.
    sample = np.ones((800, 1280), np.float32)
    sample[400, 640] = 0
    if not np.array_equal(run(sample), sample):
        raise RuntimeError("CUDA 深度自检失败")
    return run


class DepthBudget:
    """Avoid building a backlog when the machine is busy. Never reuse an old depth map."""

    def __init__(self, backend):
        self.cuda = None
        self.cooldown = 0
        if backend == "cuda" or (backend == "auto" and Path("/dev/nvidiactl").exists()):
            try:
                self.cuda = load_cuda()
            except (OSError, RuntimeError, subprocess.SubprocessError) as exc:
                if backend == "cuda":
                    raise SystemExit(f"CUDA 不可用 · {exc}") from exc
                print("CUDA 不可用，使用 CPU ·", exc, file=sys.stderr)

    def prepare(self, pair, live):
        if live and time.monotonic() < self.cooldown:
            return pair, "fast"
        if self.cuda:
            try:
                return {n: (rgb, self.cuda(z)) for n, (rgb, z) in pair.items()}, "CUDA"
            except RuntimeError as exc:
                print("CUDA 深度处理失败，切回 CPU ·", exc, file=sys.stderr)
                self.cuda = None
        return pair, "CPU"

    def finish(self, mode, ms):
        if mode != "fast" and ms > 33:
            self.cooldown = time.monotonic() + 1


def board_sample(twin, name, number):
    """RGB PnP reference plane, evaluated only inside the observed inner corners."""
    import cv2
    root = Path(twin.cal["source"]) / f"sample_{number:04d}" / name
    report = twin.rig.read(root / "checkerboard_analysis.json")
    meta = twin.rig.read(root / "metadata.json")
    cal = twin.cal["cameras"][name]
    if (report["serial_number"] != cal["serial_number"] or meta["serial_number"] != cal["serial_number"]
            or meta["sdk_active_camera_parameters"] != cal["active_camera_parameters"]
            or not meta["aligned_shapes_match"] or not 0 <= meta["color_depth_timestamp_difference_ms"] <= 40
            or report["camera"] != name or report["square_mm_user_provided"] != 20
            or report["inner_corner_grid"] != [11, 8]):
        raise ValueError("Unmatched checkerboard capture")
    board = (np.asarray(cal["T_sdkBase_rgbOptical_m"]) @
             np.asarray(report["T_rgbOptical_centeredBoard_m"]))
    corners = np.load(root / "checker_corners.npy", allow_pickle=False).reshape(88, 2)
    mask = np.zeros((800, 1280), np.uint8)
    cv2.fillConvexPoly(mask, cv2.convexHull(corners.astype(np.float32)).astype(np.int32), 1)
    z = np.load(root / "depth_m.npy", allow_pickle=False)
    if z.shape != mask.shape:
        raise ValueError("Unmatched depth map")
    return z, mask.ravel()[twin.rays[name].index].astype(bool), board[:3, 2], board[:3, 3]*1000, report


def head_bias(twin):
    """Per-recording medians on the training split only. Never alter the SDK calibration."""
    if Path(twin.cal.get("source", "")).name != "lumi_handeye20_20261208_retake_01":
        return None
    ray = twin.rays["head"]
    ranges, offsets = [], []
    for number in range(1, 13):
        z, mask, normal, center, report = board_sample(twin, "head", number)
        if report["reprojection_fit_rmse_px"] > .7:
            continue
        depth = z.ravel()[ray.index] * 1000
        idx = np.flatnonzero(mask & (depth > ray.near) & (depth < ray.far))
        # Intersection of each unit-depth ray with the reference plane.
        dot = np.sum(ray.unit[idx] * normal, axis=1)
        if len(idx) < 500 or np.any(abs(dot) < .1):
            return None
        measured = depth[idx]
        ranges.append(measured)
        offsets.append((np.median(measured), np.median((center-ray.center) @ normal / dot - measured)))
    if len(offsets) < 10 or not np.isfinite(offsets).all():
        return None
    x, y = np.array(offsets).T
    if np.ptp(x) < 100 or not np.all((y > 1) & (y < 4)):
        return None
    low, high = np.percentile(np.concatenate(ranges), [1, 99])
    slope, intercept = np.polyfit(x, y, 1)
    return tuple(map(float, (low, high, slope, intercept)))


def correct_depth(depth, bias):
    if bias is None:
        return depth
    low, high, slope, intercept = bias
    # Blend back to raw depth within the outer 20 mm of the measured range.
    weight = np.clip(np.minimum(depth-low, high-depth) / 20, 0, 1)
    return depth + weight * np.clip(depth*slope + intercept, 0, 4)
