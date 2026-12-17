"""Offline comparison on calibrated recordings. Never opens a camera or controller."""
import argparse
import base64
from pathlib import Path
import time

import numpy as np

if __package__:
    from .lumi_twin import CAMERAS, DEFAULT_SESSION, Twin, dumps, session_paths
    from .lumi_depth import board_sample
else:
    from lumi_twin import CAMERAS, DEFAULT_SESSION, Twin, dumps, session_paths
    from lumi_depth import board_sample


def residuals(twin, name, z, view):
    """Check the same local planar triplets, selected only from unfiltered SDK samples."""
    projection = twin.rays[name]
    pixels, raw = projection.lift(z, False, correct=False)
    shape = (twin.height, twin.width)
    before, after = np.full(shape, np.nan), np.full(shape, np.nan)
    before.flat[pixels] = raw[:, 2]
    out = np.frombuffer(base64.b64decode(view["pixels"]), "<u4")
    xyz = np.frombuffer(base64.b64decode(view["xyz"]), "<i2").reshape(-1, 3)
    after.flat[out] = xyz[:, 2] * view["unitMm"]
    values = []
    for a, b in ((before, after), (before.T, after.T)):
        good = (abs(a+302) < 10) & np.isfinite(b)
        mask = good[:, 2:] & good[:, 1:-1] & good[:, :-2]
        values.append(np.column_stack([np.diff(h, n=2, axis=1)[mask] / 2 for h in (a, b)]))
    return np.vstack(values)


def held_out(twin, name):
    """Report old/new distances to the RGB plane at identical sampled pixels."""
    ray = twin.rays[name]
    rows = []
    for number in range(13, 17):
        z, mask, normal, center, _ = board_sample(twin, name, number)
        pixels, before = ray.lift(z, False, correct=False)
        pair, mode = twin.depth.prepare({name: (None, z)}, False)
        ids, after = ray.lift(pair[name][1], mode == "CPU")
        common, i, j = np.intersect1d(pixels, ids, assume_unique=True, return_indices=True)
        good = mask[common]
        old = before[i[good]].round()
        new = np.rint(after[j[good]]*10) / 10
        rows.append(np.column_stack([np.sum((p-center)*normal, axis=1) for p in (old, new)]))
    return np.vstack(rows)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--rua", type=Path, default=Path("/mnt/data/rua"))
    cli.add_argument("--recording", type=Path)
    cli.add_argument("--backend", choices=("cpu", "auto", "cuda"), default="auto")
    args = cli.parse_args()
    twin = Twin(args.rua, backend=args.backend)
    samples = [twin.load_pair(p) for p in session_paths(args.recording or args.rua / DEFAULT_SESSION)]
    times, added, errors, modes = [], [], [], set()
    for r in range(11):
        for s, pair, skew in samples:
            start = time.perf_counter()
            frame = twin.pose(s["joints"], s["axes"], s["pose"], s["grip"]["angle"])
            twin.surfaces(frame, pair, skew, s["pose"])
            dumps(frame).encode()
            ms = (time.perf_counter() - start) * 1000
            modes.add(frame["backend"])
            if r:
                times.append(ms)
            else:
                views = frame["views"]
                added.append(sum(v.get("detail", {}).get("points", 0) for v in views.values()))
                errors.extend(residuals(twin, n, pair[n][1], views[n]) for n in CAMERAS)
    print("backend", sorted(modes), "frames", len(times), "P50/P95 ms",
          np.percentile(times, [50, 95]).round(2), "mean extra points", np.mean(added))
    pairs = np.vstack(errors)
    if len(pairs):
        print("table triplets", len(pairs), "local Z residual RMS mm (raw, output)",
              np.sqrt(np.mean(pairs**2, axis=0)).round(3))
    if Path(twin.cal.get("source", "")).name == "lumi_handeye20_20261208_retake_01":
        print("head bias model [min, max, slope, offset]", twin.rays["head"].bias)
        for name in CAMERAS:
            errors = held_out(twin, name)
            print(name, "held-out board pixels", len(errors), "plane RMSE mm (old, new)",
                  np.sqrt(np.mean(errors**2, axis=0)).round(3))
    if args.backend == "cuda" and (modes != {"CUDA"} or not twin.depth.cuda):
        raise SystemExit("GPU failed during benchmark")


if __name__ == "__main__":
    main()
