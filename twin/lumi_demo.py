"""Generate synthetic RGB-D pairs or rebuild the offline viewer from their saved pixels."""
import argparse
import json
from pathlib import Path

import cv2
import numpy as np

if __package__:
    from .lumi_twin import CAMERAS, overlap, projection, reconstruct_view, three_module, viewer_html
else:
    from lumi_twin import CAMERAS, overlap, projection, reconstruct_view, three_module, viewer_html

DEMO = Path(__file__).resolve().parent / "demo"


def camera(spec):
    """Right-handed optical frame. Coordinate input is mm, extrinsic translation is m."""
    eye = np.array(spec["eye"], dtype=float)
    forward = spec["look"] - eye
    forward /= np.linalg.norm(forward)
    right = np.cross(forward, [0, 0, 1])
    right /= np.linalg.norm(right)
    matrix = np.eye(4)
    matrix[:3, :3] = np.column_stack((right, np.cross(forward, right), forward))
    matrix[:3, 3] = eye / 1000
    return np.array(spec["K"], dtype=float), matrix


def capture(scene, step, name):
    """Ray intersections, nearest surface wins. No reconstruction code sees the solids."""
    k, extrinsic = camera(scene["cameras"][name])
    width, height = scene["image_size"]
    eye = extrinsic[:3, 3] * 1000
    cx, cy, floor = scene["table"]["center"]
    sx, sy = np.array(scene["table"]["size"]) / 2
    v, u = np.indices((height, width), dtype=np.float32)
    optical = np.stack(((u-k[0, 2])/k[0, 0], (v-k[1, 2])/k[1, 1], np.ones_like(u)), axis=2)
    rays = optical.reshape(-1, 3).astype(np.float32) @ extrinsic[:3, :3].astype(np.float32).T
    z = np.full(len(rays), np.inf, np.float32)
    color = np.full((len(z), 3), [25, 42, 58], np.float32)
    light = np.array([.35, -.45, .82], dtype=np.float32)

    def paint(t, valid, rgb, shade):
        use = valid & (t > 0) & (t < z)
        z[use] = t[use]
        color[use] = np.asarray(rgb) * shade[use, None]

    with np.errstate(divide="ignore", invalid="ignore"):
        t = (floor - eye[2]) / rays[:, 2]
        x, y = (eye[:2] + t[:, None]*rays[:, :2]).T
        valid = (abs(x-cx) < sx) & (abs(y-cy) < sy)
        # Millimetre registration marks on a matte work mat.
        edge = np.minimum(sx-abs(x-cx), sy-abs(y-cy))
        shade = .98 + .18*(edge < 8) + .12*((abs((x+25) % 50-25) < 1.5) |
                                           (abs((y+25) % 50-25) < 1.5))
        for obj in [*scene["boxes"], scene["cylinder"], {"center": step["sphere_xy"]}]:
            px, py = obj["center"]
            shade *= 1 - .56*np.exp(-((x-px+12)**2 + (y-py-10)**2)/5200)
        paint(t, valid, [91, 119, 141], shade)

        for obj in scene["boxes"]:
            size = np.array(obj["size"])
            center = np.r_[obj["center"], floor+size[2]/2]
            a, b = ((center-eye + sign*size/2)/rays for sign in (-1, 1))
            entry = np.minimum(a, b)
            t = entry.max(axis=1)
            side = entry.argmax(axis=1)
            paint(t, t <= np.maximum(a, b).min(axis=1), obj["rgb"],
                  .64 + .46*np.maximum(0, -np.sign(rays[np.arange(len(t)), side])*light[side]))

        for obj, base, dims in ((scene["cylinder"], scene["cylinder"]["center"], 2),
                                (scene["sphere"], step["sphere_xy"], 3)):
            radius = obj["radius"]
            center = np.r_[base, floor+radius][:dims]
            d, offset = rays[:, :dims], eye[:dims] - center
            a = np.sum(d*d, axis=1)
            b = np.sum(d*offset, axis=1)
            disc = b*b-a*(offset@offset-radius**2)
            t = (-b-np.sqrt(np.maximum(0, disc)))/a
            normal = (offset + t[:, None]*d) / radius
            valid = disc >= 0
            shade = .57 + .52*np.maximum(0, np.sum(normal*light[:dims], axis=1))
            if dims == 2:
                h = eye[2] + t*rays[:, 2] - floor
                valid &= (h >= 0) & (h <= obj["height"])
                shade *= np.where((h > obj["height"]-14) & (h < obj["height"]-7), .67, 1)
                top = (floor+obj["height"]-eye[2])/rays[:, 2]
                r2 = np.sum((offset+top[:, None]*d)**2, axis=1)
                paint(top, r2 < radius**2, obj["rgb"], np.where(r2 > (radius-6)**2, 1.22, 1.04))
            paint(t, valid, obj["rgb"], shade)

    # Quantized optical Z with a sparse deterministic perturbation and invalid returns.
    depth = np.where(np.isfinite(z), np.rint(z), 0).astype(np.uint16)
    rng = np.random.default_rng(100*int(step["id"]) + CAMERAS.index(name))
    noise = rng.integers(0, 256, len(depth))
    depth[(depth > 0) & (noise == 1)] += 2
    depth[(depth > 0) & (noise == 2)] -= 2
    depth[noise == 0] = 0
    bgr = np.clip(color[:, ::-1], 0, 255).astype(np.uint8).reshape(height, width, 3)
    return bgr, depth.reshape(height, width)


def sample_paths(folder, step, name):
    stem = f'{step["id"]}-{name}'
    return folder / (stem+"-rgb.jpg"), folder / (stem+"-depth.png")


def generate(scene, folder):
    for step in scene["frames"]:
        for name in CAMERAS:
            rgb, depth = capture(scene, step, name)
            image, z = sample_paths(folder, step, name)
            if not (cv2.imwrite(str(image), rgb, [cv2.IMWRITE_JPEG_QUALITY, 94])
                    and cv2.imwrite(str(z), depth, [cv2.IMWRITE_PNG_COMPRESSION, 9])):
                raise OSError("Could not save synthetic captures")


def reconstruct(scene, folder=DEMO):
    """Use only intrinsics, extrinsics and the saved RGB-D images to infer the surfaces."""
    rays, corners, frames = {}, {}, []
    for name in CAMERAS:
        k, matrix = camera(scene["cameras"][name])
        rays[name], corners[name] = projection(k, None, matrix)
    for step in scene["frames"]:
        clouds, views = [], {}
        for name in CAMERAS:
            image, path = sample_paths(folder, step, name)
            bgr = cv2.imread(str(image))
            z = cv2.imread(str(path), cv2.IMREAD_UNCHANGED)
            if (bgr is None or bgr.shape != (800, 1280, 3) or z is None
                    or z.shape != bgr.shape[:2] or z.dtype != np.uint16):
                raise ValueError(f"Expected registered RGB and 16-bit depth at {image}, {path}")
            views[name], cloud, _ = reconstruct_view(rays[name], bgr, z.astype(np.float32)*.001, "CPU")
            clouds.append(cloud)
        # The tabletop forms the largest horizontal slice in this synthetic scene.
        heights = np.concatenate([cloud[:, 2] for cloud in clouds])
        peak = np.bincount(np.rint(heights+600).astype(int)).argmax() - 600
        table = float(np.median(heights[abs(heights-peak) < 3]))
        # A separate illustrative tool is only used to try the drag UI.
        sdk, flange = np.eye(4), np.diag([1., -1., -1., 1.])
        sdk[2, 3] = .34
        xyz = [500., 0., -45.]
        flange[:3, 3] = np.asarray(xyz)/1000
        frame = dict(views=views, overlap=overlap(clouds), table=table, skew=0, sdk=sdk.ravel().tolist(),
                     links={"link_at": (sdk @ flange).ravel().tolist()}, xyz=xyz, joints=[],
                     label=step["id"], sphere=step["sphere_xy"])
        frames.append(frame)
    return dict(corners=corners, frames=frames, meshes={}, demo=True, live=False, control=False,
                tableTruth=scene["table"]["center"][2])


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--generate", action="store_true", help="Also regenerate the bundled raw RGB-D captures")
    cli.add_argument("--output", type=Path, default=DEMO/"index.html")
    args = cli.parse_args()
    scene = json.loads((DEMO/"scene.json").read_text())
    if args.generate:
        generate(scene, DEMO)
    data = reconstruct(scene)
    for f in data["frames"]:
        print(f'{f["label"]}   table {f["table"]:.2f} mm   shared {f["overlap"]["count"]} voxels')
    data["three"] = three_module()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    page = viewer_html(data).replace(b"<head>", b"""<head>
<meta http-equiv="Content-Security-Policy" content="connect-src 'none'; object-src 'none'; base-uri 'none'">""")
    args.output.write_bytes(page)


if __name__ == "__main__":
    main()
