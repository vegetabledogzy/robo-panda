"""Loopback-only RGB-D viewer. The camera starts only with --realsense."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import math
from pathlib import Path
import threading
import time
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]


def world_from_camera(config):
    """Use a measured transform or a coarse tabletop frame from three landmarks."""
    if "worldFromCamera" in config:
        return config["worldFromCamera"]
    origin, x_mark, y_mark = (config[k] for k in ("origin", "positiveX", "positiveY"))
    for p in (origin, x_mark, y_mark):
        if len(p) != 3 or not all(map(math.isfinite, p)):
            raise ValueError("Expected XYZ landmarks in camera coordinates, in metres")

    def unit(v):
        length = math.hypot(*v)
        if length < .05:
            raise ValueError("Landmarks are too close")
        return [x / length for x in v]

    def dot(a, b):
        return sum(i*j for i, j in zip(a, b))

    def cross(a, b):
        return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]

    x, y = [unit([a-b for a,b in zip(mark, origin)]) for mark in (x_mark, y_mark)]
    if abs(dot(x, y)) > .1:
        raise ValueError("Tabletop axes must be perpendicular")
    z = unit(cross(x, y))
    if dot(z, origin) >= 0:
        raise ValueError("Expected a camera above the table. Check the X and Y directions")
    return [v for axis in (x, cross(z, x), z) for v in (*axis, -dot(axis, origin))]


def capture(calibration):
    import numpy as np
    import pyrealsense2 as rs

    transform = world_from_camera(json.loads(calibration.read_text()))
    pipeline = rs.pipeline()
    config = rs.config()
    config.enable_stream(rs.stream.depth, 640, 480, rs.format.z16, 30)
    config.enable_stream(rs.stream.color, 640, 480, rs.format.rgb8, 30)
    profile = pipeline.start(config)
    try:
        scale = profile.get_device().first_depth_sensor().get_depth_scale()
        align = rs.align(rs.stream.color)
        while True:
            frames = align.process(pipeline.wait_for_frames(1500))
            depth, rgb = frames.get_depth_frame(), frames.get_color_frame()
            if not depth or not rgb:
                continue
            intr = rgb.profile.as_video_stream_profile().get_intrinsics()
            # Subsample at original pixels 0, 3, 6, ... and scale intrinsics accordingly.
            step = 3
            d = np.asanyarray(depth.get_data())[::step, ::step]
            color = np.asanyarray(rgb.get_data())[::step, ::step]
            yield dict(width=d.shape[1], height=d.shape[0], fx=intr.fx/step, fy=intr.fy/step,
                       cx=intr.ppx/step, cy=intr.ppy/step, scale=scale, timeMs=depth.get_timestamp(),
                       worldFromCamera=transform, depth=d.ravel().tolist(), rgb=color.ravel().tolist())
    finally:
        pipeline.stop()


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        path = urlsplit(self.path).path
        if path != "/twin/frame.json":
            return super().do_GET()
        if self.headers.get("Host") not in (f"127.0.0.1:{self.server.server_port}",
                                            f"localhost:{self.server.server_port}"):
            return self.send_error(403)
        try:
            data = self.server.frame()
        except (OSError, ValueError):
            return self.send_error(503)
        if not data:
            return self.send_error(503)
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def send_head(self):
        path = Path(self.translate_path(self.path)).resolve()
        if not path.is_relative_to(ROOT) or any(p.startswith(".") for p in path.relative_to(ROOT).parts):
            return self.send_error(404)
        return super().send_head()

    def list_directory(self, path):
        self.send_error(404)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--port", type=int, default=8765)
    group = cli.add_mutually_exclusive_group()
    group.add_argument("--frame", type=Path, help="Latest RGB-D JSON frame, replaced atomically by the producer")
    group.add_argument("--realsense", type=Path, help="JSON calibration containing worldFromCamera")
    args = cli.parse_args()
    http = ThreadingHTTPServer(("127.0.0.1", args.port), partial(Handler, directory=ROOT))
    latest = None

    def read_camera():
        nonlocal latest
        try:
            for frame in capture(args.realsense):
                latest = time.monotonic(), json.dumps(frame, separators=(",", ":"), allow_nan=False).encode()
        finally:
            latest = None

    def read_frame():
        if args.frame:
            if time.time()-args.frame.stat().st_mtime > 1:
                return None
            return args.frame.read_bytes()
        snapshot = latest
        if snapshot and time.monotonic()-snapshot[0] < 1:
            return snapshot[1]

    http.frame = read_frame
    if args.realsense:
        threading.Thread(target=read_camera, daemon=True).start()
    print(f"http://127.0.0.1:{http.server_port}/twin/", flush=True)
    try:
        http.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        http.server_close()


if __name__ == "__main__":
    main()
