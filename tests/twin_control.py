"""Exercise the entire drag protocol against recordings, with no live transports."""
import asyncio
from dataclasses import replace
import json
from pathlib import Path
import struct
import time
import unittest
from unittest.mock import AsyncMock, Mock, patch

DEFAULT_SESSION = "logs/lumi_v5_bowl_20261214_2046/live"

ROOT = Path("/mnt/data/rua")
ASSETS = Path(__file__).resolve().parents[1] / ".local/f100/source.urdf"


@unittest.skipUnless(ASSETS.is_file() and (ROOT / DEFAULT_SESSION).is_dir(), "requires local Lumi recording")
class Gestures(unittest.IsolatedAsyncioTestCase):
    @classmethod
    def setUpClass(cls):
        from twin.lumi_twin import Twin
        cls.twin = Twin(ROOT, backend="cpu")
        from twin import lumi_control
        from lumi.desk.control import Gate
        from lumi.desk.server import View
        cls.api, cls.Gate, cls.View = lumi_control, Gate, View
        cls.state, cls.pair = lumi_control.feeds.recorded(ROOT / DEFAULT_SESSION / "turn_0001")

    async def asyncSetUp(self):
        # Inline the worker in offline tests, with no executor or socket wakeups.
        async def inline(fn, *args, **kwargs):
            return fn(*args, **kwargs)
        self.enterContext(patch.object(asyncio, "to_thread", inline))
        self.ws = Mock(send_json=AsyncMock(), closed=False)
        self.client = self.api.DragClient(self.ws)
        control = Mock(gate=self.Gate(), planning_ms=1)
        control.apply.return_value = "mock complete"
        d = self.desk = self.api.DragDesk(robot=Mock(), control=control)
        d.clients.add(self.client)
        d.state = self.state
        d.status = dict(ready=True, calibrated=True)
        d.refresh = AsyncMock()
        await self.frame(1)

    async def frame(self, seq):
        d = self.desk
        d.updated = self.client.stamp = time.monotonic()
        d.views.append(self.View(seq, d.rev, d.updated, d.state))
        self.client.sent = seq
        await self.send("ack", seq=seq)

    async def send(self, kind, **kw):
        await self.client.receive(self.desk, dict(dict(type=kind, seq=self.client.ack, rev=0), **kw))

    async def prepare(self):
        await self.send("begin")
        await self.send("prepare", delta=[-3, 4, 0])
        self.desk.control.apply.assert_not_called()
        msg = self.ws.send_json.await_args.args[0]
        self.assertEqual(msg["type"], "prepared")
        self.assertAlmostEqual(msg["xyz"][0], self.state.pose[0] - 3)
        return msg["ticket"]

    async def test_pins_target_once(self):
        ticket = await self.prepare()
        d = self.desk
        d.state = replace(self.state, pose=self.state.pose+[.1, 0, 0, 0, 0, 0])
        await self.frame(2)
        await self.send("confirm", ticket=ticket)
        with self.assertRaises(ValueError):
            await self.send("confirm", ticket=ticket)
        await d.pending
        d.control.apply.assert_called_once()
        step, view, wrist, speed, pivot = d.control.apply.call_args.args
        self.assertEqual((step, wrist, speed, pivot), ({"x": -3, "y": 4}, 0, 20, "pad"))
        self.assertIs(view.state, self.state)
        self.assertEqual(d.rev, 1)

    async def test_reject_direct_writes_and_modified_confirm(self):
        for kind in ("step", "arm", "resume", "grip"):
            with self.assertRaises(ValueError):
                await self.send(kind, step={"x": 2})
        for invalid in ([0, 0, 0], [31, 0, 0], [True, 0, 0], [7, 9, 1], [22, 22, 0],
                        [3.2, 2, 0], None, {"grip": 1}):
            await self.send("begin")
            with self.assertRaises(ValueError):
                await self.send("prepare", delta=invalid)
        ticket = await self.prepare()
        with self.assertRaises(ValueError):
            await self.send("confirm", ticket=ticket, speed=50)
        with self.assertRaises(ValueError):
            await self.send("confirm", ticket=ticket)
        self.assertIsNone(self.desk.pending)

    async def test_changed_pose_camera_timeout_and_hidden(self):
        d = self.desk
        ticket = await self.prepare()
        d.state = replace(self.state, pose=self.state.pose+[0, 0, 1, 0, 0, 0])
        await self.frame(2)
        with self.assertRaises(self.api.rig.Halt):
            await self.send("confirm", ticket=ticket)
        ticket = await self.prepare()
        d.interrupt_view("camera")
        await self.frame(3)
        with self.assertRaises(ValueError):
            await self.send("confirm", ticket=ticket)
        ticket = await self.prepare()
        await self.send("visible", value=False)
        with self.assertRaises(ValueError):
            await self.send("confirm", ticket=ticket)
        self.assertIsNone(d.pending)

    async def test_cancel_stale_stop(self):
        for kind in ("cancel", "expired", "stale", "stop"):
            await self.frame(self.client.ack + 1)
            ticket = await self.prepare()
            if kind == "expired":
                self.client.pending = (ticket, 0, *self.client.pending[2:])
            elif kind == "stale":
                self.desk.control.gate.seen_at -= 2
            else:
                await self.send(kind)
            with self.assertRaises((ValueError, self.api.rig.Halt)):
                await self.send("confirm", ticket=ticket)
        self.assertIsNone(self.desk.pending)

    async def test_video_and_busy_freeze(self):
        d = self.desk
        d.frames.append((1, self.pair, True))
        ws = self.api.Video(d, self.twin)
        ws.send_str = AsyncMock()
        for busy in (False, True):
            info = json.dumps(dict(seq=1, rev=0, ready=not busy, busy=busy, stopped="",
                                   status=d.status, note="")).encode()
            await ws.send_bytes(struct.pack("<I", len(info))+info)
            out = json.loads(ws.send_str.await_args.args[0])
            self.assertEqual("frame" in out, not busy)
            self.assertEqual(set(out["images"] if busy else out["frame"]["views"]), {"head", "waist"})
        self.assertIsNone(d.pending)
