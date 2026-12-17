"""Optional LingBot-Depth v0.5 pair completion for the display mesh only."""
import base64
from pathlib import Path
import time

import cv2
import numpy as np
from scipy.spatial import cKDTree

NAMES = ("head", "waist", "d455")


class DepthModel:
    """Use an explicitly supplied local checkpoint. No Hub downloads at runtime."""
    def __init__(self, checkpoint, tokens=1200):
        import torch
        from mdm.model.v2 import MDMModel
        from mdm.model.dinov2_rgbd.layers.block import XFORMERS_AVAILABLE
        checkpoint = Path(checkpoint).resolve(strict=True)
        if not checkpoint.is_file() or not torch.cuda.is_available():
            raise ValueError("需要本地 LingBot-Depth v0.5 权重和 CUDA")
        self.torch = torch
        self.tokens = tokens
        # The upstream loader uses torch.load(..., weights_only=True).
        self.net = MDMModel.from_pretrained(checkpoint).eval().to("cuda")
        if not XFORMERS_AVAILABLE:
            # Inference has no dropout. Applying each block independently to
            # variable-length sequences preserves the official depth mask.
            self.net.enable_pytorch_native_sdpa()
            for block in self.net.encoder.backbone.blocks:
                forward = block.forward

                def separate(xs, run=forward):
                    return [run(x) for x in xs] if isinstance(xs, list) else run(xs)
                block.forward = separate

    def predict(self, rgb, depth_mm):
        torch = self.torch
        with torch.inference_mode():
            color = torch.as_tensor(rgb, device="cuda").permute(0, 3, 1, 2).float()/255
            depth = torch.as_tensor(depth_mm, device="cuda").float()*.001
            with torch.autocast("cuda", dtype=torch.float16):
                out = self.net(color, num_tokens=self.tokens, depth=depth)
            z = out["depth_reg"].float()*1000
            if "mask" in out:
                z = torch.where(out["mask"] > .5, z, 0.)
            return z.cpu().numpy()


def inputs(frame, images, params, pair):
    """Recover optical Z from the exact measured points used by the renderer."""
    n = int(params[0, -1])
    width = images.shape[1]//n
    color = np.zeros((2, n, width, 3), np.uint8)
    depth = np.zeros((2, n, width), np.float32)
    for j, idx in enumerate(pair):
        view = frame["views"][NAMES[idx]]
        h = view["height"]
        if (h, view["width"]) != (int(params[idx, -1]), width):
            raise ValueError("RGB-D 采样网格与标定不一致")
        bgr = cv2.imdecode(np.frombuffer(base64.b64decode(view["jpg"]), np.uint8), cv2.IMREAD_COLOR)
        # Pad at the bottom to keep the calibrated aspect of each view.
        color[j, :h] = cv2.resize(bgr, (width, h))[:, :, ::-1]
        xyz = images[idx]["xyz"]
        valid = np.flatnonzero(xyz[:, 0])
        z = (xyz[valid].astype(np.float32)*.1 - params[idx, :3]) @ params[idx, 9:12]
        depth[j].ravel()[valid] = z
    return color, depth


def anchored_prediction(z, pred):
    """Correct local systematic depth bias using only nearby inlier residuals."""
    valid = (pred > 80) & (pred < 2000) & np.isfinite(pred)
    delta = z - pred
    inlier = valid & (z > 0) & (np.abs(delta) < 22)
    def total(values):
        return cv2.boxFilter(values.astype(np.float32), -1, (13, 13),
                             normalize=False, borderType=cv2.BORDER_CONSTANT)
    count = total(inlier)
    offset = total(np.where(inlier, delta, 0))/np.maximum(count, 1)
    return np.where(valid & (count >= 5), pred+offset, 0)


def local_surface(z, ids, proposal):
    """Robust local slope and intercept around an independently supported proposal."""
    y, x = np.unravel_index(ids, z.shape)
    dy, dx = np.mgrid[-5:6, -5:6].reshape(2, -1).astype(np.float32)
    neighbors = np.pad(z, 5)[y[:, None]+(dy+5).astype(int), x[:, None]+(dx+5).astype(int)]
    dz = neighbors - proposal[:, None]
    weight = np.exp(-(dx*dx+dy*dy)/24) * ((neighbors > 0) & (abs(dz) <= 20))
    for step in range(2):
        total = weight.sum(1)
        w = weight / np.maximum(.001, total[:, None])
        def mean(v):
            return (w*v).sum(1)
        mx, my, mz = mean(dx), mean(dy), mean(dz)
        xx = mean(dx*dx)-mx*mx
        yy = mean(dy*dy)-my*my
        xy = mean(dx*dy)-mx*my
        xz = mean(dx*dz)-mx*mz
        yz = mean(dy*dz)-my*mz
        det = xx*yy-xy*xy
        ax = (yy*xz-xy*yz)/np.maximum(.01, det)
        ay = (xx*yz-xy*xz)/np.maximum(.01, det)
        bias = mz-ax*mx-ay*my
        residual = dz - (ax[:, None]*dx + ay[:, None]*dy + bias[:, None])
        if step == 0:
            weight *= np.maximum(0, 1-(residual/6)**2)**2
    # Do not extrapolate a sliver or span a depth discontinuity.
    ok = ((total >= 4) & (det > 1) & (mx*mx+my*my < 10) &
          (np.abs(bias) < 10) & (mean(residual**2) < 6.25))
    return proposal+bias, ok


def supported_points(z, pred, ray, center, other, table):
    """Require local depth and independent current 3-D support from the other camera."""
    corrected = anchored_prediction(z, pred)
    indices = np.flatnonzero((z == 0) & (corrected > 0))
    xyz = center+ray[indices]*corrected.ravel()[indices, None]
    if not len(xyz):
        return indices, xyz
    # No semantic, object, or placement priors. Do not invent a new work surface.
    valid = (xyz[:, 2] > table+3) & (xyz[:, 2] < 300)
    indices, xyz = indices[valid], xyz[valid]
    if not len(xyz):
        return indices, xyz
    support = other[other[:, 2] > table+2]
    if len(support) < 3:
        return indices[:0], xyz[:0]
    tree = cKDTree(support)
    distances, _ = tree.query(xyz, k=3, distance_upper_bound=12)
    candidates = indices[(distances[:, 0] < 10) & (distances[:, 2] < 12)]
    estimate, fit = local_surface(z, candidates, corrected.ravel()[candidates])
    indices = candidates[fit]
    xyz = center+ray[indices]*estimate[fit, None]
    distance, _ = tree.query(xyz, k=3, distance_upper_bound=10)
    keep = ((distance[:, 0] < 7) & (distance[:, 2] < 10) & (xyz[:, 2] > table+3)
            & (xyz[:, 2] < 300) & (xyz[:, 0] > 180) & (xyz[:, 0] < 850) & (np.abs(xyz[:, 1]) < 400))
    return indices[keep], xyz[keep]


class PairCompletion:
    def __init__(self, model, rays, params, pair=(0, 2)):
        self.model = model
        self.params = params
        self.pair = pair
        self.rays = rays

    def apply(self, frame, images, visual, table):
        start = time.perf_counter()
        color, z = inputs(frame, images, self.params, self.pair)
        t = time.perf_counter()
        pred = self.model.predict(color, z)
        infer_ms = (time.perf_counter()-t)*1000
        if pred.shape != z.shape:
            raise ValueError("深度模型输出维度不匹配")
        out = visual.copy()
        counts = {}
        for j, i in enumerate(self.pair):
            h = int(self.params[i, -1])
            other = images[self.pair[1-j]]["xyz"]
            other = other[other[:, 0] != 0].astype(np.float32)*.1
            pixels, points = supported_points(z[j, :h], pred[j, :h], self.rays[i],
                                              self.params[i, :3], other, table)
            # Keep all current samples. Only fill empty cells in the visual copy.
            keep = out[i]["xyz"][pixels, 0] == 0
            slots = pixels[keep]
            out[i]["xyz"][slots] = np.rint(points[keep]*10).astype(np.int16)
            out[i]["rgb"][slots] = color[j].reshape(-1, 3)[slots]
            counts[NAMES[i]] = len(slots)
        return out, dict(model="LingBot-Depth v0.5", tokens=self.model.tokens,
                         points=counts, inference_ms=round(infer_ms, 1),
                         ms=round((time.perf_counter()-start)*1000, 1))
