"""Loopback-only RGB-D viewer. Hardware is opt-in with --realsense or explicit Lumi live modes."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import math
import os
from pathlib import Path
import sys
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
    def log_request(self, code="-", size="-"):
        # Polling at camera rates should not flood the local terminal.
        if code == 200 and getattr(self, "path", None) in ("/twin/lumi.json", "/twin/scene.json"):
            return
        super().log_request(code, size)

    def do_GET(self):
        path = urlsplit(self.path).path
        lumi = getattr(self.server, "lumi", None)
        if path != "/twin/frame.json" and not (lumi and path in ("/twin/", "/twin/lumi.json", "/twin/scene.json")):
            return super().do_GET()
        if self.headers.get("Host") not in (f"127.0.0.1:{self.server.server_port}",
                                            f"localhost:{self.server.server_port}"):
            return self.send_error(403)
        try:
            if path == "/twin/":
                data = lumi
            elif path == "/twin/lumi.json":
                after = self.headers.get("X-Lumi-After")
                if after and self.server.live:
                    data = self.server.live.frame(float(after))
                    if data is None:
                        self.send_response(204)
                        self.end_headers()
                        return
                else:
                    data = self.server.live.frame() if self.server.live else None
            elif path == "/twin/scene.json":
                if not self.server.live:
                    return self.send_error(503)
                data = scene_json({"scene": self.server.live.scene()}, time.monotonic())
            else:
                data = self.server.frame()
        except (OSError, ValueError):
            return self.send_error(503)
        if not data:
            return self.send_error(503)
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8" if path == "/twin/" else "application/json")
        self.send_header("X-Frame-Options", "DENY")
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


def scene_json(frame, now):
    scene = frame.get("scene")
    if not scene or not 0 <= now-scene["sample"] <= .35:
        return None
    return json.dumps(dict(scene, age_ms=round(1000*(now-scene["sample"]), 1)),
                      allow_nan=False, ensure_ascii=False).encode()


def lumi_page(args):
    # This workstation has OpenCV in /usr/bin/python3 and a separate Orbbec worker.
    sys.dont_write_bytecode = True
    if args.lumi_control:
        venv = args.rua.resolve() / ".venv-pear"
        python = venv / "bin/python"
        if Path(sys.prefix).resolve() != venv.resolve() and python.exists():
            os.execv(python, [str(python), "-E", "-B", *sys.argv])
    try:
        import cv2
        import numpy
    except ImportError:
        system = Path("/usr/bin/python3")
        if not args.lumi_control and system.exists() and Path(sys.executable).resolve() != system.resolve():
            os.execv(system, [str(system), "-E", "-B", *sys.argv])
        raise
    if __package__:
        from .lumi_twin import DEFAULT_SESSION, Live, Twin
    else:
        from lumi_twin import DEFAULT_SESSION, Live, Twin
    twin = Twin(args.rua, args.urdf, args.lumi_backend)
    if args.lumi_control:
        if __package__:
            from . import lumi_control
        else:
            import lumi_control
        return lumi_control.run(twin, args)
    if args.lumi_live:
        external = None
        fusion = None
        if args.d455:
            if __package__:
                from .lumi_d455 import D455
            else:
                from lumi_d455 import D455
            external = D455(args.d455, twin.cal, twin.rig.CELL["table_floor_mm"],
                            preview_only=args.d455_preview_only, native=args.d455_native, near=args.d455_near)
            twin.corners["d455"] = external.corners
        if args.fusion:
            if __package__:
                from .lumi_fusion import Reconstruction
            else:
                from lumi_fusion import Reconstruction
            pair = (0, 1) if args.lingbot_pair == "head-waist" or args.d455_preview_only or args.d455_native else (0, 2)
            fusion = Reconstruction(twin, external, args.segment, args.lingbot_depth, pair,
                                    hq=args.lumi_hq, complete_external=args.lingbot_all)
        return twin.page(fusion=args.fusion), Live(twin, cameras=not args.no_cameras,
                      opening=args.grip_estimate, d455=external, fusion=fusion)
    return twin.page(args.recording or twin.root / DEFAULT_SESSION), None


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--port", type=int, default=8765)
    group = cli.add_mutually_exclusive_group()
    group.add_argument("--frame", type=Path, help="Latest RGB-D JSON frame, replaced atomically by the producer")
    group.add_argument("--realsense", type=Path, help="JSON calibration containing worldFromCamera")
    group.add_argument("--lumi-demo", action="store_true", help="Bundled synthetic dual RGB-D demo, no hardware")
    group.add_argument("--lumi", action="store_true", help="Replay a JAKA Lumi RGB-D recording")
    group.add_argument("--lumi-live", action="store_true", help="Read-only JAKA Lumi SDK and Orbbec viewer")
    group.add_argument("--lumi-export", type=Path, help="Write standalone recording HTML without a server")
    group.add_argument("--lumi-control", action="store_true",
                       help="Supervised physical XYZ jog with release and confirmation")
    cli.add_argument("--open-browser", action="store_true", help="Open the single-use local control page")
    cli.add_argument("--visual-grip", choices=["open", "closed"], help="Verified initial empty F100 position")
    cli.add_argument("--lumi-backend", choices=["auto", "cpu", "cuda"], default="auto",
                     help="Lumi depth filter, auto uses CUDA when available")
    cli.add_argument("--rua", type=Path, default=Path("/mnt/data/rua"), help="Local Lumi project")
    cli.add_argument("--urdf", type=Path, help="Local JAKA-Lumi-sensors-v3.urdf")
    cli.add_argument("--recording", type=Path, help="Lumi turn directory or directory of turn_*")
    cli.add_argument("--no-cameras", action="store_true", help="With --lumi-live, read joints and external axes only")
    cli.add_argument("--d455", type=Path, help="Add a calibrated D455 to the read-only Lumi RGB-D mirror")
    cli.add_argument("--d455-preview-only", action="store_true",
                     help="Show external RGB only. Exclude external points from fusion and scene tracking")
    cli.add_argument("--fusion", action="store_true", help="CUDA surface fusion and read-only tabletop tracking")
    cli.add_argument("--lumi-hq", action="store_true",
                     help="Native head and waist RGB-D display with a preview or calibrated external camera")
    cli.add_argument("--d455-near", action="store_true",
                     help="Capture D455 depth at 848x480 and align to the calibrated 1280x720 color stream")
    cli.add_argument("--d455-native", action="store_true",
                     help="Use the calibrated D455 at 1280x720 for --lumi-hq")
    cli.add_argument("--segment", type=Path, help="Optional local YOLO26n-seg ONNX for --fusion")
    cli.add_argument("--lingbot-depth", type=Path, help="Optional local LingBot-Depth v0.5 model.pt for display only")
    cli.add_argument("--lingbot-all", action="store_true",
                     help="Run visual depth completion on all synchronized native views")
    cli.add_argument("--lingbot-pair", choices=["head-waist", "head-d455"],
                     help="RGB-D pair for visual hole filling (default head-d455)")
    cli.add_argument("--grip-estimate", type=float, help="Fixed display-only F100 opening estimate, 0 to 100")
    args = cli.parse_args()
    if args.lingbot_all and (not args.lingbot_depth or not args.d455_native or args.lingbot_pair):
        cli.error("--lingbot-all requires --lingbot-depth and --d455-native and excludes --lingbot-pair")
    if args.d455_near and not args.d455:
        cli.error("--d455-near requires --d455 PATH")
    if args.d455_native and (not args.lumi_hq or args.d455_preview_only or args.lingbot_pair == "head-d455"):
        cli.error("--d455-native requires --lumi-hq and excludes preview-only and head-d455 completion")
    if args.lumi_hq and not (args.fusion and (args.d455_preview_only or args.d455_native)):
        cli.error("--lumi-hq requires --fusion and one of --d455-preview-only or --d455-native")
    if args.d455_preview_only and (not args.d455 or args.lingbot_pair == "head-d455"):
        cli.error("--d455-preview-only requires --d455 and excludes head-d455 completion")
    if (args.lingbot_pair and not args.lingbot_depth) or (args.lingbot_depth and not args.fusion):
        cli.error("--lingbot-pair requires --lingbot-depth PATH, which requires --fusion")
    if (args.fusion and not args.d455) or (args.segment and not args.fusion):
        cli.error("--segment requires --fusion, which requires --lumi-live --d455 PATH")
    if args.d455 and (not args.lumi_live or args.no_cameras):
        cli.error("--d455 requires --lumi-live with both Orbbec cameras")
    if args.grip_estimate is not None and (not args.lumi_live or not 0 <= args.grip_estimate <= 100):
        cli.error("--grip-estimate requires --lumi-live and a value from 0 to 100")
    if args.no_cameras and not args.lumi_live:
        cli.error("--no-cameras requires --lumi-live")
    if args.recording and not (args.lumi or args.lumi_export):
        cli.error("--recording requires --lumi or --lumi-export")
    if args.open_browser and not args.lumi_control:
        cli.error("--open-browser requires --lumi-control")
    if bool(args.visual_grip) != args.lumi_control:
        cli.error("--lumi-control requires --visual-grip open or closed after verifying the empty F100")
    if args.lumi_control:
        if not 1024 <= args.port <= 65535:
            cli.error("Select a port from 1024 to 65535")
        return lumi_page(args)
    lumi, live = None, None
    if args.lumi_demo:
        lumi = (ROOT / "twin/demo/index.html").read_bytes()
    elif args.lumi or args.lumi_live or args.lumi_export:
        lumi, live = lumi_page(args)
    if args.lumi_export:
        args.lumi_export.parent.mkdir(parents=True, exist_ok=True)
        args.lumi_export.write_bytes(lumi)
        print(args.lumi_export.resolve())
        return
    http = ThreadingHTTPServer(("127.0.0.1", args.port), partial(Handler, directory=ROOT))
    http.lumi, http.live = lumi, live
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
    if live:
        live.start()
    print(f"http://127.0.0.1:{http.server_port}/twin/", flush=True)
    try:
        http.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        http.server_close()
        if live:
            live.close()


if __name__ == "__main__":
    main()
