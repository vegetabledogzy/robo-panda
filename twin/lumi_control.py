"""Explicit local, supervised drag sessions using the installed rua desk motion path."""
import argparse
import asyncio
from contextlib import ExitStack
from dataclasses import replace
import hmac
import json
import math
import secrets
import signal
import sys
import tempfile
import time

from aiohttp import WSMsgType, web
import cv2
import numpy as np

# Twin has already resolved and verified the local rua package.
from lumi import guard, hardware, rig
from lumi.desk import feeds, wrist
from lumi.desk.control import Control, TRANSLATION_MM, action_for
from lumi.desk.server import Client, Desk

if __package__:
    from .lumi_twin import CAMERAS, dumps, encoded
    from .lumi_route import plan_endpoint, RoutedControl
else:
    from lumi_twin import CAMERAS, dumps, encoded
    from lumi_route import plan_endpoint, RoutedControl


def translation(delta):
    if (type(delta) is not list or len(delta) != 3 or any(type(v) is not int for v in delta)
            or not any(delta)):
        raise ValueError("请选择非零的整数毫米位移")
    x, y, z = delta
    if z and (x or y):
        raise ValueError("请分开平移和升降")
    return {"z": z} if z else {"x": x, "y": y}


def plan_drag(state, delta):
    """Check the entire proposed line. Only its first leg can be authorized."""
    translation(delta)
    low = np.ceil(rig.MIN-state.pose[:3]).astype(int)
    high = np.floor(rig.MAX-state.pose[:3]).astype(int)
    for axis, value, lo, hi in zip("XYZ", delta, low, high):
        if not int(lo) <= value <= int(hi):
            raise ValueError(f"{axis} 目标超出工作区，当前允许位移 {lo:+d} 到 {hi:+d} mm")
    limit = TRANSLATION_MM[-1]
    length = math.hypot(*delta)
    # Allow for rounding two adjacent endpoints to the millimetre grid.
    count = 1 if length <= limit else math.ceil(length/(limit-math.sqrt(2)))
    prior = np.zeros(3, dtype=int)
    cursor = state
    first = None
    waypoints = []
    for i in range(1, count+1):
        end = np.rint(np.asarray(delta)*i/count).astype(int)
        leg = (end-prior).tolist()
        step = translation(leg)
        plan = rig.plan(cursor, action_for(step))
        try:
            guard.check_cell(plan)
        except rig.Replan as exc:
            details = exc.details or {}
            if "table_gap_mm" in details:
                raise ValueError(f"路径离桌面过近，预计最小间隙 {details['table_gap_mm']:.1f} mm，"
                                 f"至少需要 {details['margin_mm']:.1f} mm") from exc
            if "keepout_index" in details:
                raise ValueError(f"路径过于靠近固定禁入区 {details['keepout_index']}") from exc
            raise
        waypoints.append(plan.waypoints)
        if first is None:
            first = step, leg, plan.waypoints[-1, :3].tolist()
        # Geometric checks only. Never submit an extrapolated start to the SDK.
        cursor = replace(cursor, pose=plan.waypoints[-1])
        prior = end
    return (*first, count, rig.Plan(state, np.vstack(waypoints), None))


def prepare_grip(robot, state, msg, model, preview):
    """A single F100 endpoint. The client cannot supply an arm step or a packet."""
    if (set(msg) != {"type", "seq", "rev", "request", "grip"}
            or msg["grip"] not in ("open", "close") or type(msg["request"]) is not int):
        raise ValueError("请单独选择张开或闭合夹爪")
    step = {"grip": 1 if msg["grip"] == "open" else -1}
    plan = rig.plan(state, action_for(step))
    if len(plan.waypoints) or plan.command not in (0, 100) or not robot.visual_grip:
        raise ValueError("夹爪模式或目标错误")
    guard.check_cell(plan)
    if not preview:
        hardware.check_raw(robot.reader.ask("TIO"))
    links, _ = model.forward(state.joints, state.axes)
    model.gripper.attach(links, plan.command)
    fingers = {name: mat.ravel().tolist() for name, mat in links.items()
               if name.startswith(("gripper_left", "gripper_right"))}
    if not fingers:
        raise ValueError("缺少 F100 夹指模型")
    return step, "pad", dict(grip=msg["grip"], opening=plan.command, fingers=fingers), None


def solve_motion(robot, state, msg, model=None, watch=lambda: None):
    """Check the entire request with measured joints. No dispatch or partial path."""
    started = time.monotonic()
    pivot = "pad"
    first = None
    allow_tilt = False
    if "turn" in msg:
        turn = msg["turn"]
        if ("delta" in msg or type(turn) is not dict or set(turn) != {"axis", "deg", "pivot"}
                or turn["axis"] not in ("roll", "pitch", "yaw") or turn["pivot"] not in ("pad", "wrist")
                or type(turn["deg"]) not in (float, int)
                or not 0 < abs(turn["deg"]) <= wrist.ROTATION_DEG[-1]):
            raise ValueError("每次只旋转一根轴，角度须在 ±20° 以内")
        step, pivot = {turn["axis"]: turn["deg"]}, turn["pivot"]
        goal = wrist.centered(rig.target(state, action_for(step)), pivot)
        path = rig.interpolate(goal)
        guard.check_cell(path)
        waypoint = path.waypoints[-1, :3].tolist()
        leg, count = None, 1
        fields = dict(turn=turn)
    else:
        step, leg, waypoint, count, path = plan_drag(state, msg.get("delta"))
        fields = dict(delta=msg["delta"])
        goal = rig.Target(state, np.array(msg["delta"], float), np.zeros(3), None)
        allow_tilt = msg.get("allowTilt") is True
        if count > 1:
            first = rig.plan(state, action_for(step))
    requested_xyz = goal.endpoint[:3].tolist()
    try:
        path, q, route, kind, resolved = plan_endpoint(robot, goal, path, first, allow_tilt, watch)
    except rig.Replan as exc:
        if exc.code not in wrist.IK_FAILURES:
            raise
        reason = wrist.explain(exc, step, pivot, None)
        raise ValueError(f"逆解未通过 · {reason}。请调整目标或旋转中心") from exc
    samples = path.samples()
    offset = rig.offset(state.grip.angle)
    fields["padPath"] = (samples[:, :3]+rig.rotations(samples[:, 3:])@offset).round(3).tolist()
    fields["method"] = kind
    fields["requestedXYZ"] = requested_xyz
    if kind == "腕部微调":
        fields["adjustment"] = np.degrees(resolved.turn).round(2).tolist()
    fields.update(xyz=path.waypoints[-1, :3].tolist(), leg=leg, waypoint=waypoint,
                  segments=count, ik=dict(samples=len(samples), joints=np.degrees(q[-1]).round(2).tolist(),
                                           ms=round((time.monotonic()-started)*1000, 1)))
    if model is not None:
        links, _ = model.forward(q[-1], state.axes)
        model.gripper.attach(links, state.grip.angle)
        fields["solvedLinks"] = {name: mat.ravel().tolist() for name, mat in links.items()
                                 if name.startswith(("link_a", "gripper_"))}
    return step, pivot, fields, route


class DragDesk(Desk):
    monitor = None
    monitor_stamp = 0.

    async def refresh(self):
        await super().refresh()
        # A disabled drive cannot create a ready View or a confirmation
        # ticket. Read its pose separately for rehearsal in the same page.
        if (not self.control or self.busy or not self.status.get("power")
                or self.status.get("enabled") is not False or self.control.gate.reason):
            self.monitor = None
            return
        # Keep the last fresh preview visible during the non-armed SDK read.
        # It has its own timestamp and is never copied into desk.state/views.
        started = time.monotonic()
        try:
            status, state = await asyncio.to_thread(
                feeds.inspect, self.robot, False, self.robot.device.sample().angle)
        except Exception:
            self.monitor = None
            return
        self.monitor = state if status.get("calibrated") and not status.get("enabled") else None
        self.monitor_stamp = started

    def interrupt_view(self, message):
        super().interrupt_view(message)
        for client in self.clients:
            client.clear()

    async def execute(self, client, msg, view):
        # Keep the approved absolute target even for tiny in-tolerance encoder changes.
        pinned = replace(view, state=msg["anchor"])
        pinned.route = msg["route"]
        await super().execute(client, msg, pinned)


class DragClient(Client):
    def __init__(self, ws):
        super().__init__(ws)
        self.displayed_mode = None
        self.logged_at = 0.
        self.clear()

    def clear(self):
        self.anchor = self.pending = None

    def current(self, desk, msg):
        if (not self.visible or desk.busy or desk.shutdown.is_set() or desk.problem
                or desk.camera_error or not desk.status.get("calibrated")
                or not desk.status.get("ready") or desk.state is None
                or not 0 <= time.monotonic() - desk.updated <= 1.5):
            raise ValueError("需要稳定的实机反馈和已标定的双路图像")
        desk.control.gate.check()
        seq = msg.get("seq")
        if (type(seq) is not int or seq != self.ack or seq not in self.shown
                or type(msg.get("rev")) is not int or msg["rev"] != desk.rev):
            raise ValueError("画面未确认或已更新")
        view = next((v for v in reversed(desk.views) if v.seq == seq), None)
        if (not view or view.rev != desk.rev or not view.state
                or not 0 <= time.monotonic()-view.stamp < 1.5):
            raise ValueError("画面过期，请重新拖动")
        view.state.compare(desk.state, fresh=False)
        return view.state

    def rehearsal(self, desk, msg):
        # Read-only inverse kinematics is useful even before drive enable.
        # A rehearsal never creates an execution ticket or a desk View.
        if (desk.monitor is None or desk.status.get("enabled") is not False
                or desk.busy or desk.shutdown.is_set() or desk.camera_error or not self.visible
                or type(msg.get("seq")) is not int or msg["seq"] != self.ack
                or self.ack not in self.shown or msg.get("rev") != desk.rev
                or not 0 <= time.monotonic()-desk.monitor_stamp < 1.5):
            raise ValueError("预览已失效，请等待最新画面")
        desk.control.gate.check()
        return desk.monitor

    async def receive(self, desk, msg):
        try:
            await self.handle(desk, msg)
        except Exception:
            self.clear()
            raise

    async def handle(self, desk, msg):
        if not isinstance(msg, dict):
            raise ValueError("无效请求")
        kind = msg.get("type")
        if kind in ("ack", "visible", "stop", "quit"):
            if kind != "ack":
                self.clear()
            previous = self.ack
            await super().receive(desk, msg)
            if kind == "ack" and self.ack > previous:
                mode = getattr(self.ws, "frame_mode", None)
                if mode and (mode != self.displayed_mode or time.monotonic()-self.logged_at >= 10):
                    self.displayed_mode = mode
                    self.logged_at = time.monotonic()
                    desk.control.log("drag_feedback", mode=mode, seq=self.ack, rev=desk.rev,
                                     d455_bytes=getattr(self.ws, "side_bytes", 0))
        elif kind == "cancel":
            self.clear()
        elif kind == "begin":
            self.clear()
            self.anchor = self.current(desk, msg)
        elif kind == "rehearse" or (kind == "prepare" and self.anchor is not None):
            preview = kind == "rehearse"
            current = self.rehearsal if preview else self.current
            anchor = self.anchor
            self.clear()
            async with desk.sdk:
                state = current(desk, msg)
                if not preview:
                    anchor.compare(state, fresh=False)
                if "grip" in msg:
                    step, pivot, fields, route = await asyncio.to_thread(
                        prepare_grip, desk.robot, state, msg, desk.model, preview)
                else:
                    robot = desk.robot
                    if preview and isinstance(robot, hardware.Live):
                        robot = hardware.Live(robot.reader, None, None, state.grip.angle)
                    step, pivot, fields, route = await asyncio.to_thread(
                        solve_motion, robot, state, msg, getattr(desk, "model", None), desk.control.gate.check)
                state.compare(current(desk, msg), fresh=False)
            ticket = None
            if not preview:
                ticket = secrets.token_urlsafe(24)
                self.pending = (ticket, time.monotonic()+8, desk.rev, state, step, pivot, route)
            await self.ws.send_json(dict(type="prepared", ticket=ticket,
                                         request=msg.get("request"), rev=desk.rev, **fields))
        elif kind == "confirm" and self.pending:
            ticket, expires, rev, state, step, pivot, route = self.pending
            self.clear()
            if (set(msg) != {"type", "ticket", "seq", "rev"} or msg["ticket"] != ticket
                    or rev != desk.rev or time.monotonic() >= expires):
                raise ValueError("确认已失效，请重新拖动")
            state.compare(self.current(desk, msg), fresh=False)
            desk.submit(self, dict(step=step, speed=20, wrist_deg=0, pivot=pivot,
                                   seq=msg["seq"], rev=rev, anchor=state, route=route))
        else:
            # In particular never forward the desk's direct step/arm/grip operations.
            raise ValueError("请从最新画面重新拖动")


def reconstruct(twin, state, pair):
    images = {}
    for name in CAMERAS:
        bgr = cv2.imdecode(np.frombuffer(pair.images[name], np.uint8), cv2.IMREAD_COLOR)
        scale = float(pair.scale[name])
        if bgr is None or not 0 < scale < 100:
            raise ValueError("无效的相机数据")
        images[name] = bgr, pair.depths[name].astype(np.float32) * (scale/1000)
    frame = twin.pose(state.joints, state.axes, state.pose, state.grip.angle)
    frame["wristCenter"] = list(wrist.WRIST_CENTER)
    twin.surfaces(frame, images, pair.skew_ms / 1000, state.pose, live=True)
    if twin.control_mesh is not None:
        # Appearance only. Never use a display mesh or its temporal fill for
        # IK, measured feedback, workspace bounds or motion confirmation.
        frame["sample"] = pair.stamp
        try:
            engine = twin.control_mesh
            frame["fusion"] = engine.render(frame, engine.native.prepare(images))
        except Exception as exc:
            twin.control_mesh = None
            frame["fusionNotice"] = "融合不可用，显示实测三维表面"
            print(frame["fusionNotice"], exc, file=sys.stderr, flush=True)
    # Preserve the original JPEG for inspection and enlargement in the browser.
    for name in CAMERAS:
        frame["views"][name]["jpg"] = encoded(pair.images[name])
    return frame


class Video(web.WebSocketResponse):
    """Adapt desk video before its per-frame display acknowledgement."""
    def __init__(self, desk, twin):
        super().__init__(max_msg_size=2048, compress=False, timeout=1)
        self.desk, self.twin = desk, twin

    async def send_bytes(self, packet):
        size = int.from_bytes(packet[:4], "little")
        meta = json.loads(packet[4:4+size])
        desk = self.desk
        pair = next((p for seq, p, _ in reversed(desk.frames) if seq == meta["seq"]), None)
        out = {k: meta[k] for k in ("seq", "rev", "busy", "ready", "stopped")}
        out.update(type="frame", reason=meta["note"] or meta["status"].get("reason", ""))
        # Desk appends the independent D455 JPEG after both synchronized images.
        # Keep it outside the measured views and the motion readiness checks.
        lengths = meta.get("lengths", [])
        self.side_bytes = 0
        if (len(lengths) == len(CAMERAS)+1 and lengths[-1] > 0
                and sum(lengths) == len(packet)-4-size):
            self.side_bytes = lengths[-1]
            out["side"] = encoded(packet[-self.side_bytes:])
        else:
            out["sideNote"] = meta.get("sideNote") or "外部画面暂停"
        monitor = (not meta["ready"] and not meta["busy"] and not meta["stopped"]
                   and desk.monitor is not None and 0 <= time.monotonic()-desk.monitor_stamp < 1.5)
        if pair and (meta["ready"] or monitor):
            state = desk.monitor if monitor else desk.state
            out["frame"] = await asyncio.to_thread(reconstruct, self.twin, state, pair)
            if monitor:
                out.update(monitor=True, reason="驱动未使能 · 可试拖，使能后需重新选择目标")
            if not all(v["points"] for v in out["frame"]["views"].values()):
                out.update(ready=False, monitor=False, reason="双路工作区深度不足")
                desk.interrupt_view(out["reason"])
        elif pair:
            # No stale joints passed off as moving feedback. Keep both cameras live.
            out["images"] = {n: encoded(pair.images[n]) for n in CAMERAS}
        if desk.rev != meta["rev"] or desk.control.gate.reason:
            out.update(ready=False, monitor=False, stopped=desk.control.gate.reason, busy=desk.busy)
        self.frame_mode = "ready" if out["ready"] else "preview" if out.get("monitor") else "blocked"
        await self.send_str(dumps(out))


def application(desk, twin, port):
    host = f"127.0.0.1:{port}"
    desk.model = twin.model
    page = twin.page(control=True, fusion=twin.control_mesh is not None)

    @web.middleware
    async def local(request, handler):
        if request.host != host:
            raise web.HTTPForbidden()
        return await handler(request)

    async def index(request):
        return web.Response(body=page, content_type="text/html", charset="utf-8", headers={
            "X-Frame-Options": "DENY", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer",
            "Content-Security-Policy": (
                f"default-src 'none'; connect-src ws://{host}; img-src data:; script-src 'unsafe-inline' blob:; "
                "style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
            )})

    async def socket(request):
        if request.headers.get("Origin") != "http://" + host:
            raise web.HTTPForbidden()
        ws = Video(desk, twin)
        await ws.prepare(request)
        client = DragClient(ws)
        try:
            hello = await ws.receive_json(timeout=4)
            if (not isinstance(hello, dict) or hello.get("type") != "hello" or desk.clients
                    or not desk.token or not hmac.compare_digest(
                        str(hello.get("token", "")).encode(), desk.token.encode())):
                await ws.send_json(dict(error="需要终端提供的本轮专用地址"))
                return ws
            desk.token = None
            desk.clients.add(client)
            async for message in ws:
                if message.type != WSMsgType.TEXT:
                    break
                msg = None
                try:
                    msg = message.json()
                    await client.receive(desk, msg)
                except (ValueError, rig.Halt, rig.Replan) as exc:
                    client.clear()
                    request_id = msg.get("request") if type(msg) is dict else None
                    await ws.send_json(dict(error=str(exc)[:180], request=request_id))
        except (ConnectionError, ValueError, TypeError, TimeoutError):
            pass
        finally:
            if client in desk.clients:
                desk.stop("操作页面已断开")
                desk.clients.remove(client)
                desk.shutdown.set()
            await ws.close()
        return ws

    app = web.Application(middlewares=[local])
    app.router.add_get("/twin/", index)
    app.router.add_get("/video", socket)
    return app


async def serve(desk, twin, port, *, open_browser=False):
    def shutdown():
        desk.stop("操作台退出")
        desk.shutdown.set()

    for sig in (signal.SIGINT, signal.SIGTERM):
        asyncio.get_running_loop().add_signal_handler(sig, shutdown)
    runner = web.AppRunner(application(desk, twin, port), access_log=None, shutdown_timeout=2)
    await runner.setup()
    tasks = []
    try:
        await desk.refresh()
        await web.TCPSite(runner, "127.0.0.1", port).start()
        url = f"http://127.0.0.1:{port}/twin/#{desk.token}"
        print("机械臂点动 · 仅限现场监护，本次专用地址请勿分享", url, flush=True)
        if open_browser:
            import webbrowser
            asyncio.create_task(asyncio.to_thread(webbrowser.open_new_tab, url))
        tasks = [asyncio.create_task(fn()) for fn in (desk.video, desk.poll, desk.shutdown.wait)]
        done, _ = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
        for task in done:
            task.result()
    finally:
        shutdown()
        if desk.pending:
            await desk.pending
        for client in tuple(desk.clients):
            await client.ws.close()
        await asyncio.gather(*tasks, return_exceptions=True)
        await runner.cleanup()


def control_mesh(twin, stack):
    if twin.depth.cuda is None:
        return
    try:
        if __package__:
            from .lumi_fusion import Fusion
        else:
            from lumi_fusion import Fusion
        engine = Fusion(twin, None, None, native=True)
        stack.callback(engine.close)
        twin.control_mesh = engine
    except Exception as exc:
        print("双视角 CUDA 网格不可用，保留实测表面", exc, file=sys.stderr, flush=True)


def run(twin, args):
    try:
        with ExitStack() as stack:
            control_mesh(twin, stack)
            robot = stack.enter_context(hardware.connect(argparse.Namespace(
                command="run", execute=True, serial=None, feedback_file=None, visual_grip=args.visual_grip)))
            tmp = stack.enter_context(tempfile.TemporaryDirectory(dir="/dev/shm", prefix="lumi-"))
            robot.camera = feeds.Camera(robot.camera, tmp)
            root = twin.root / "logs" / time.strftime("lumi_twin_%Y%m%d_%H%M%S")
            side = feeds.SideCamera()
            side.thread.start()
            stack.callback(side.close)
            desk = DragDesk(robot, side=side, control=RoutedControl(robot, root), token=secrets.token_urlsafe(32))
            asyncio.run(serve(desk, twin, args.port, open_browser=args.open_browser))
    except BlockingIOError:
        raise SystemExit("其他 Lumi 会话正在使用设备")
    except (rig.Halt, OSError) as exc:
        raise SystemExit(str(exc))
