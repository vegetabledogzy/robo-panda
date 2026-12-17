"""Explicit local, supervised drag sessions using the installed rua desk motion path."""
import argparse
import asyncio
from contextlib import ExitStack
from dataclasses import replace
import hmac
import json
import secrets
import signal
import tempfile
import time

from aiohttp import WSMsgType, web
import cv2
import numpy as np

# Twin has already resolved and verified the local rua package.
from lumi import guard, hardware, rig
from lumi.desk import feeds
from lumi.desk.control import Control, action_for
from lumi.desk.server import Client, Desk

if __package__:
    from .lumi_twin import CAMERAS, dumps, encoded
else:
    from lumi_twin import CAMERAS, dumps, encoded


def translation(delta):
    if (type(delta) is not list or len(delta) != 3 or any(type(v) is not int for v in delta)
            or not 0 < sum(v*v for v in delta) <= 30**2):
        raise ValueError("单次拖动为 1 至 30 mm 的整数位移")
    x, y, z = delta
    if z and (x or y):
        raise ValueError("请分开平移和升降")
    return {"z": z} if z else {"x": x, "y": y}


class DragDesk(Desk):
    def interrupt_view(self, message):
        super().interrupt_view(message)
        for client in self.clients:
            client.clear()

    async def execute(self, client, msg, view):
        # Keep the approved absolute target even for tiny in-tolerance encoder changes.
        await super().execute(client, msg, replace(view, state=msg["anchor"]))


class DragClient(Client):
    def __init__(self, ws):
        super().__init__(ws)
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
            await super().receive(desk, msg)
        elif kind == "cancel":
            self.clear()
        elif kind == "begin":
            self.clear()
            self.anchor = self.current(desk, msg)
        elif kind == "prepare" and self.anchor is not None:
            state = self.current(desk, msg)
            self.anchor.compare(state, fresh=False)
            step = translation(msg.get("delta"))
            plan = rig.plan(state, action_for(step))
            # Conservative fixed-cell checks. The desk repeats planning, full SDK
            # inverse kinematics and start verification after explicit confirmation.
            guard.check_cell(plan)
            ticket = secrets.token_urlsafe(24)
            self.pending = (ticket, time.monotonic()+8, desk.rev, state, step)
            self.anchor = None
            await self.ws.send_json(dict(type="prepared", ticket=ticket, delta=msg["delta"],
                                         xyz=plan.waypoints[-1, :3].tolist(), rev=desk.rev))
        elif kind == "confirm" and self.pending:
            ticket, expires, rev, state, step = self.pending
            self.clear()
            if (set(msg) != {"type", "ticket", "seq", "rev"} or msg["ticket"] != ticket
                    or rev != desk.rev or time.monotonic() >= expires):
                raise ValueError("确认已失效，请重新拖动")
            state.compare(self.current(desk, msg), fresh=False)
            desk.submit(self, dict(step=step, speed=20, wrist_deg=0, pivot="pad",
                                   seq=msg["seq"], rev=rev, anchor=state))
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
    twin.surfaces(frame, images, pair.skew_ms / 1000, state.pose, live=True)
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
        if pair and meta["ready"]:
            out["frame"] = await asyncio.to_thread(reconstruct, self.twin, desk.state, pair)
            if not all(v["points"] for v in out["frame"]["views"].values()):
                out.update(ready=False, reason="双路工作区深度不足")
                desk.interrupt_view(out["reason"])
        elif pair:
            # No stale joints passed off as moving feedback. Keep both cameras live.
            out["images"] = {n: encoded(pair.images[n]) for n in CAMERAS}
        if desk.rev != meta["rev"] or desk.control.gate.reason:
            out.update(ready=False, stopped=desk.control.gate.reason, busy=desk.busy)
        await self.send_str(dumps(out))


def application(desk, twin, port):
    host = f"127.0.0.1:{port}"
    page = twin.page(control=True)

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
                try:
                    await client.receive(desk, message.json())
                except (ValueError, rig.Halt, rig.Replan) as exc:
                    client.clear()
                    await ws.send_json(dict(error=str(exc)[:180]))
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


async def serve(desk, twin, port):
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
        print("真机点动 · 仅限现场监护，本次专用地址请勿分享",
              f"http://127.0.0.1:{port}/twin/#{desk.token}", flush=True)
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


def run(twin, args):
    try:
        with ExitStack() as stack:
            robot = stack.enter_context(hardware.connect(argparse.Namespace(
                command="run", execute=True, serial=None, feedback_file=None, visual_grip=args.visual_grip)))
            tmp = stack.enter_context(tempfile.TemporaryDirectory(dir="/dev/shm", prefix="lumi-"))
            robot.camera = feeds.Camera(robot.camera, tmp)
            root = twin.root / "logs" / time.strftime("lumi_twin_%Y%m%d_%H%M%S")
            desk = DragDesk(robot, control=Control(robot, root), token=secrets.token_urlsafe(32))
            asyncio.run(serve(desk, twin, args.port))
    except BlockingIOError:
        raise SystemExit("其他 Lumi 会话正在使用设备")
    except (rig.Halt, OSError) as exc:
        raise SystemExit(str(exc))
