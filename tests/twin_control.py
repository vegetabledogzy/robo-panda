"""Exercise the entire drag protocol against recordings, with no live transports."""
import asyncio
import base64
from dataclasses import replace
import json
from pathlib import Path
import struct
import tempfile
import time
import unittest

import numpy as np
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
        d.robot.ik.side_effect = lambda path, samples: np.tile(path.start.joints, (len(samples), 1))
        d.model = self.twin.model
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

    async def test_unrestricted_preview_only_first_leg_gets_a_ticket(self):
        for delta in ([30, 38, 0], [0, 0, 65], [0, 0, 165], [0, 410, 0]):
            await self.send("begin")
            await self.send("prepare", delta=delta, request=9)
            m = self.ws.send_json.await_args.args[0]
            self.assertEqual(m["request"], 9)
            self.assertEqual(m["delta"], delta)
            self.assertLessEqual(sum(x*x for x in m["leg"]), 150**2)
            self.assertAlmostEqual(m["xyz"][1], self.state.pose[1]+delta[1])
            self.assertAlmostEqual(m["xyz"][2], self.state.pose[2]+delta[2])
            self.assertEqual(m["segments"]>1, sum(x*x for x in delta)>150**2)
        self.desk.control.apply.assert_not_called()
        await self.send("confirm", ticket=m["ticket"])
        await self.desk.pending
        self.desk.control.apply.assert_called_once()
        self.assertEqual(self.desk.control.apply.call_args.args[0], {"x": 0, "y": m["leg"][1]})
        with self.assertRaises(ValueError):
            await self.send("confirm", ticket=m["ticket"])

    async def test_entire_line_checked_and_disabled_drive_rehearsal(self):
        d = self.desk
        await self.send("begin")
        with patch.object(self.api.guard, "check_cell", side_effect=[None, self.api.rig.Replan("blocked")]):
            with self.assertRaises(self.api.rig.Replan):
                await self.send("prepare", delta=[0, 250, 0])
        self.assertIsNone(self.client.pending)
        d.status.update(ready=False, enabled=False)
        d.state, d.monitor = None, self.state
        d.monitor_stamp = time.monotonic()
        d.frames.append((1, self.pair, True))
        ws = self.api.Video(d, self.twin)
        ws.send_str = AsyncMock()
        info = json.dumps(dict(seq=1, rev=0, ready=False, busy=False, stopped="", status=d.status, note="")).encode()
        await ws.send_bytes(struct.pack("<I", len(info))+info)
        preview = json.loads(ws.send_str.await_args.args[0])
        self.assertTrue(preview["monitor"])
        self.assertIn("frame", preview)
        self.assertFalse(preview["ready"])
        with self.assertRaises(ValueError):
            await self.send("begin")
        self.assertIsNone(d.pending)

    async def test_rotation_checked_before_confirm_and_pivot_pinned(self):
        d = self.desk
        for axis in ("roll", "pitch", "yaw"):
            for pivot in ("pad", "wrist"):
                await self.send("begin")
                turn = dict(axis=axis, deg=-2.5, pivot=pivot)
                await self.send("prepare", turn=turn, request=42)
                reply = self.ws.send_json.await_args.args[0]
                self.assertEqual(reply["turn"], turn)
                plan, samples = d.robot.ik.call_args.args
                self.assertEqual(len(samples), reply["ik"]["samples"])
                self.assertIn("gripper_base", reply["solvedLinks"])
                offset = (self.api.rig.offset(self.state.grip.angle) if pivot == "pad"
                          else np.array(self.api.wrist.WRIST_CENTER))
                centers = [pose[:3]+self.api.rig.rotation(pose)@offset for pose in
                           np.vstack([self.state.pose, plan.waypoints])]
                np.testing.assert_allclose(centers[-1], centers[0], atol=1e-6)
        d.control.apply.assert_not_called()
        await self.send("confirm", ticket=reply["ticket"])
        await d.pending
        step, view, wrist, speed, pivot = d.control.apply.call_args.args
        self.assertEqual((step, wrist, speed, pivot), ({"yaw": -2.5}, 0, 20, "wrist"))

    async def test_ik_failure_partial_solution_and_limits_cannot_issue_ticket(self):
        d = self.desk
        for failure in (self.api.rig.Replan("no solution", code="out_of_reach"),
                        lambda plan, s: np.tile(self.state.joints, (len(s)-1, 1)),
                        lambda plan, s: np.full((len(s), 6), np.nan),
                        lambda plan, s: np.full((len(s), 6), 7.),
                        lambda plan, s: np.tile(self.state.joints+.55, (len(s), 1))):
            d.robot.ik.side_effect = failure
            await self.send("begin")
            with self.assertRaises((ValueError, self.api.rig.Halt)):
                await self.send("prepare", delta=[0, 240, 0])
            self.assertIsNone(self.client.pending)
            with self.assertRaises(ValueError):
                await self.send("confirm", ticket="x")
        d.control.apply.assert_not_called()

    def fake_writer(self):
        # The installed dispatch code is connected to an in-memory worker.
        root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        d, robot = self.desk, self.desk.robot
        worker = robot.actor
        worker.busy = False
        worker.receive.return_value = {"ret": 0}
        robot.visual_grip = True
        robot.verify_start.return_value = self.state
        robot.position.side_effect = lambda target, watch: (target, self.state.joints)
        robot.device.sample.return_value = self.state.grip
        robot.axes.return_value = self.state.axes
        d.control = self.api.RoutedControl(robot, root/"session")
        return worker

    async def test_curve_preserves_endpoint_and_only_sends_the_approved_route(self):
        worker = self.fake_writer()
        d, robot = self.desk, self.desk.robot
        await self.frame(2)
        def trace(path, samples):
            if robot.ik.call_count == 1:
                raise self.api.rig.Replan("midpoint", code="out_of_reach", details={"sample_index": 8})
            return np.tile(path.start.joints, (len(samples), 1))
        robot.ik.side_effect = trace
        await self.send("begin")
        await self.send("prepare", delta=[-40, 50, 0])
        reply = self.ws.send_json.await_args.args[0]
        self.assertEqual(reply["method"], "关节绕行")
        direct, curve = [call.args[0] for call in robot.ik.call_args_list]
        np.testing.assert_allclose(direct.waypoints[-1], curve.waypoints[-1], atol=1e-7)
        self.assertGreater(np.max(abs(direct.waypoints[:-1]-curve.waypoints[:-1])), 1)
        worker.send.assert_not_called()
        await self.send("confirm", ticket=reply["ticket"])
        await d.pending
        self.assertTrue(self.ws.send_json.await_args.args[0]["completed"])
        self.assertIs(robot.ik.call_args.args[0], curve)
        self.assertTrue(worker.send.call_args.args[0].startswith("JOG_NEXT "))
        robot.device.command.assert_not_called()

    async def test_adjustment_keeps_pad_and_rejects_a_changed_solution(self):
        worker = self.fake_writer()
        d, robot = self.desk, self.desk.robot
        await self.frame(2)
        robot.ik_target.side_effect = self.api.rig.Replan("too far", code="out_of_reach")
        await self.send("begin")
        with self.assertRaises(ValueError):
            await self.send("prepare", delta=[90, 0, 0], allowTilt=False)
        await self.send("begin")
        await self.send("prepare", delta=[90, 0, 0], allowTilt=True)
        reply = self.ws.send_json.await_args.args[0]
        self.assertEqual(reply["method"], "腕部微调")
        self.assertLessEqual(np.linalg.norm(reply["adjustment"]), 15.01)
        np.testing.assert_allclose(reply["padPath"][-1], self.state.pad+[90, 0, 0], atol=.001)
        robot.ik.side_effect = lambda path, samples: np.tile(self.state.joints+.01, (len(samples), 1))
        await self.send("confirm", ticket=reply["ticket"])
        await d.pending
        self.assertFalse(self.ws.send_json.await_args.args[0]["completed"])
        worker.send.assert_not_called()

    async def test_real_desk_rechecks_rotation_before_writing_to_fake_transport(self):
        worker = self.fake_writer()
        d, robot = self.desk, self.desk.robot
        await self.frame(2)
        await self.send("begin")
        await self.send("prepare", turn=dict(axis="yaw", deg=3, pivot="pad"))
        ticket = self.ws.send_json.await_args.args[0]["ticket"]
        worker.send.assert_not_called()
        self.assertEqual(robot.ik.call_count, 1)
        await self.send("confirm", ticket=ticket)
        await d.pending
        self.assertTrue(self.ws.send_json.await_args.args[0]["completed"])
        self.assertEqual(robot.ik.call_count, 2)
        np.testing.assert_allclose(robot.ik.call_args_list[0].args[1], robot.ik.call_args_list[1].args[1])
        self.assertEqual([call.args[0].split()[0] for call in worker.send.call_args_list],
                         ["JOG_PLAN", "JOG_NEXT"])
        robot.device.command.assert_not_called()
        # Even a valid ticket is insufficient if the second IK check fails.
        await self.frame(3)
        await self.send("begin", rev=1)
        await self.send("prepare", rev=1, turn=dict(axis="yaw", deg=-3, pivot="pad"))
        ticket = self.ws.send_json.await_args.args[0]["ticket"]
        worker.send.reset_mock()
        robot.ik.side_effect = self.api.rig.Replan("unreachable", code="out_of_reach")
        await self.send("confirm", rev=1, ticket=ticket)
        await d.pending
        self.assertFalse(self.ws.send_json.await_args.args[0]["completed"])
        worker.send.assert_not_called()

    async def test_invalid_turn_is_not_a_step(self):
        turn = dict(axis="pitch", deg=3, pivot="pad")
        for fields in (dict(turn=turn, delta=[0, 1, 0]), dict(turn=dict(turn, deg=True)),
                       dict(turn=dict(turn, deg=float("nan"))), dict(turn=dict(turn, deg=20.5)),
                       dict(turn=dict(turn, axis="grip")), dict(turn=dict(turn, pivot="tool"))):
            await self.send("begin")
            with self.assertRaises(ValueError):
                await self.send("prepare", **fields)
        self.desk.robot.ik.assert_not_called()

    async def test_disabled_drive_can_solve_but_not_confirm(self):
        d = self.desk
        d.status.update(ready=False, enabled=False)
        d.state, d.monitor = None, self.state
        d.monitor_stamp = time.monotonic()
        await self.send("rehearse", turn=dict(axis="yaw", deg=2, pivot="pad"), request=12)
        reply = self.ws.send_json.await_args.args[0]
        self.assertIsNone(reply["ticket"])
        self.assertGreater(reply["ik"]["samples"], 1)
        self.assertIsNone(self.client.pending)
        with self.assertRaises(ValueError):
            await self.send("confirm", ticket=None)
        d.control.apply.assert_not_called()

    async def test_f100_preview_is_separate_and_cannot_be_replayed_or_combined(self):
        d = self.desk
        d.robot.visual_grip = True
        for extra in (dict(grip=True), dict(grip=0), dict(grip="open", delta=[0, 0, 1]),
                      dict(grip="close", turn={}), dict(grip="open", speed=50)):
            await self.send("begin")
            with self.assertRaises(ValueError):
                await self.send("prepare", request=3, **extra)
            self.assertIsNone(self.client.pending)
        d.status.update(ready=False, enabled=False)
        d.state, d.monitor = None, self.state
        d.monitor_stamp = time.monotonic()
        await self.send("rehearse", request=5, grip="close")
        reply = self.ws.send_json.await_args.args[0]
        self.assertEqual(reply["opening"], 0)
        self.assertIsNone(reply["ticket"])
        self.assertIsNone(self.client.pending)
        d.robot.reader.ask.assert_not_called()
        d.control.apply.assert_not_called()

    async def test_f100_guarded_writer_sends_only_gripper_after_confirmation(self):
        from lumi import gripper
        d = self.desk
        worker = Mock(busy=False)
        worker.receive.return_value = dict(ret=0)
        raw = dict(mode_ret=0, mode=1, comm_ret=0, baudrate=115200, databit=8,
                   stopbit=1, parity=78, pin_ret=[0, 0], pin_modes=[0, 255],
                   power_ret=0, power=1, voltage_code=0)
        reader = Mock()
        reader.ask.return_value = raw
        device = gripper.VisualTio(worker, "open")
        robot = d.robot = self.api.hardware.Live(reader, None, device, None, actor=worker, abort=Mock())
        robot.position = Mock(return_value=(self.state.pose, self.state.joints))
        robot.axes = Mock(return_value=self.state.axes)
        robot.ik = Mock(side_effect=AssertionError("no arm motion"))
        root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        d.control = self.api.RoutedControl(robot, root/"session")
        await self.frame(2)
        await self.send("begin")
        await self.send("prepare", request=1, grip="close")
        old = self.ws.send_json.await_args.args[0]
        await self.send("cancel")
        with self.assertRaises(ValueError):
            await self.send("confirm", ticket=old["ticket"])
        for rev, (name, endpoint) in enumerate((("close", 0), ("open", 100))):
            worker.send.reset_mock()
            d.state = replace(self.state, grip=device.sample())
            await self.frame(3+rev)
            await self.send("begin", rev=rev)
            await self.send("prepare", request=2+rev, grip=name, rev=rev)
            reply = self.ws.send_json.await_args.args[0]
            self.assertEqual(reply["opening"], endpoint)
            self.assertTrue(reply["fingers"])
            self.assertTrue(all(k.startswith(("gripper_left", "gripper_right")) for k in reply["fingers"]))
            worker.send.assert_not_called()
            with patch.object(gripper.time, "sleep"):
                await self.send("confirm", ticket=reply["ticket"], rev=rev)
                await d.pending
            self.assertTrue(self.ws.send_json.await_args.args[0]["completed"])
            expected = [gripper.frame(6, 32, 20), gripper.frame(6, 11, endpoint)]
            self.assertEqual([c.args[0] for c in worker.send.call_args_list],
                             ["GRIP " + " ".join(map(str, packet)) for packet in expected])
            self.assertIsNone(device.sample().status)
            with self.assertRaises(ValueError):
                await self.send("confirm", ticket=reply["ticket"], rev=rev)
        robot.ik.assert_not_called()
        raw["power"] = 0
        await self.frame(5)
        await self.send("begin", rev=2)
        with self.assertRaises(self.api.rig.Halt):
            await self.send("prepare", request=4, grip="close", rev=2)
        self.assertIsNone(self.client.pending)

    async def test_reject_direct_writes_and_modified_confirm(self):
        for kind in ("step", "arm", "resume", "grip"):
            with self.assertRaises(ValueError):
                await self.send(kind, step={"x": 2})
        for invalid in ([0, 0, 0], [10**100, 0, 0], [True, 0, 0], [7, 9, 1], [0, 0, 4000],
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

    async def test_full_size_jpegs_and_independent_side_stream(self):
        d = self.desk
        d.frames.append((1, self.pair, True))
        ws = self.api.Video(d, self.twin)
        ws.send_str = AsyncMock()
        for busy in (False, True):
            for side in (b"external jpeg", b""):
                parts = [self.pair.images[name] for name in self.api.CAMERAS]+[side]
                meta = dict(seq=1, rev=0, ready=not busy, busy=busy, stopped="", note="",
                            status=d.status, lengths=list(map(len, parts)), sideNote="offline")
                info = json.dumps(meta).encode()
                await ws.send_bytes(struct.pack("<I", len(info))+info+b"".join(parts))
                out = json.loads(ws.send_str.await_args.args[0])
                self.assertEqual(out["ready"], not busy)
                self.assertEqual(base64.b64decode(out.get("side", "")), side)
                if not side:
                    self.assertEqual(out["sideNote"], "offline")
                images = out["images"] if busy else {n: v["jpg"] for n, v in out["frame"]["views"].items()}
                self.assertEqual(set(images), {"head", "waist"})
                for name, jpeg in images.items():
                    self.assertEqual(base64.b64decode(jpeg), self.pair.images[name])
        d.control.apply.assert_not_called()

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
