"""Endpoint-first planning using the installed rua miniCobo geometry and SDK."""
from dataclasses import dataclass, replace
import math
import time

import numpy as np

from lumi import guard, hardware, minicobo as mc, rig
from lumi.desk import motion, wrist
from lumi.desk.control import Control


@dataclass(frozen=True)
class Route:
    plan: rig.Plan
    joints: np.ndarray
    kind: str


def checked(robot, plan):
    samples = guard.check_cell(plan)
    result = robot.ik(plan, samples)
    return hardware.check_ik(dict(ret=0, solutions=result), plan.start.joints, len(samples))


def forward(local, q, reference):
    """Inverse of the nominal LocalIK alignment, only used to suggest via points."""
    a, b, c, d, e, f = q
    radial = -mc.UPPER*math.sin(b) - mc.FORE*math.sin(b+c)
    height = mc.UPPER*math.cos(b) + mc.FORE*math.cos(b+c)
    shoulder = mc.MOUNT @ mc._rz(a)
    wrist_xyz = mc.SHOULDER + shoulder @ np.array([radial, -mc.SIDE, height]) - local.bias
    arm = shoulder @ mc.SECOND @ mc._rz(b+c-math.pi/2) @ mc.FOURTH
    basis = arm @ mc._rz(d) @ rig.rotation([0, 0, 0, 0, -e, 0]) @ mc._rz(f) @ local.tool.T
    xyz = wrist_xyz + mc.WRIST*basis[:, 2]
    r = math.atan2(basis[2, 1], basis[2, 2])
    p = math.atan2(-basis[2, 0], math.hypot(basis[0, 0], basis[1, 0]))
    y = math.atan2(basis[1, 0], basis[0, 0])
    options = np.array([[r, p, y], [r+math.pi, math.pi-p, y+math.pi]])
    errors = (options-reference+math.pi) % (2*math.pi)-math.pi
    return np.r_[xyz, reference+errors[np.argmin(np.linalg.norm(errors, axis=1))]]


def joint_curve(state, end, local):
    """Seed an alternate route in joint space. Keep the exact Cartesian endpoint."""
    final = local.inverse(end[:3], rig.rotation(end), state.joints, rig.JOINTS)
    if final is None:
        return None
    for n in (2, 4, 8, 16):
        via = [state.pose]
        for q in np.linspace(state.joints, final, n+1)[1:-1]:
            via.append(forward(local, q, via[-1][3:]))
        via.append(end)
        diff = np.diff(via, axis=0)
        lengths = np.linalg.norm(diff[:, :3], axis=1)
        if (lengths.max() <= 43 and lengths.sum() <= 375 and
                np.max(abs(diff[:, 3:])) <= .12):
            return rig.Plan(state, np.array(via[1:]), None)
    return None


def local_path(local, path):
    q = path.start.joints
    for pose in guard.check_cell(path)[1:]:
        nxt = local.inverse(pose[:3], rig.rotation(pose), q, rig.JOINTS)
        if nxt is None or np.max(abs(nxt-q)) > .45:
            return False
        q = nxt
    return True


def _recoverable(exc):
    return exc.code in wrist.IK_FAILURES and (exc.details or {}).get('sample_index') != 0


def plan_endpoint(robot, goal, direct, first, allow_tilt, watch):
    """Try the requested orientation, then alternative routes to the pad target.

    For a long drag the landing pose of the first leg stays fixed. The remaining
    motion will be replanned from feedback and independently confirmed.
    """
    state = goal.start
    local = wrist.solver(state)
    end = goal.endpoint
    watch()
    try:
        robot.ik_target(goal)
        return direct, checked(robot, direct), None, '直达', goal
    except rig.Replan as error:
        if not _recoverable(error):
            raise
        failure = error

    # A trace seeded from preceding joints may reach the exact pose even
    # when a single SDK query from the current joints failed.
    watch()
    prefix = None
    start = state
    if first is not None:
        try:
            first_q = checked(robot, first)
        except rig.Replan as error:
            if not _recoverable(error):
                raise
            first = joint_curve(state, first.waypoints[-1], local)
            if first is None:
                raise failure
            first_q = checked(robot, first)
            prefix = Route(first, first_q, '关节绕行')
        start = replace(state, pose=first.waypoints[-1], joints=first_q[-1])

    def append_tail(tail):
        if first is None:
            return tail
        return rig.Plan(state, np.vstack([first.waypoints, tail.waypoints]), None)

    curve = joint_curve(start, end, local)
    if curve is not None:
        candidate = append_tail(curve)
        try:
            if local_path(local, candidate):
                q = checked(robot, candidate)
                route = prefix if first is not None else Route(candidate, q, '关节绕行')
                return candidate, q, route, '关节绕行', goal
        except rig.Replan as error:
            if error.code in wrist.IK_FAILURES and not _recoverable(error):
                raise

    # Only translations may offer a different wrist angle. Keep the requested
    # finger-pad centre and show the adjustment before any confirmation.
    if not allow_tilt or np.any(goal.turn) or goal.command is not None or state.grip.status in (0, 3):
        raise failure
    attempts = 0
    for turn in wrist._ranked_turns(goal, local, wrist.LIMITS_DEG[-1], False, watch):
        watch()
        adjusted = replace(goal, turn=turn)
        try:
            tail = replace(adjusted, start=start, shift=goal.pad-start.pad)
            candidate = append_tail(rig.interpolate(tail))
            if not local_path(local, candidate):
                continue
        except rig.Replan:
            continue
        attempts += 1
        try:
            q = checked(robot, candidate)
        except rig.Replan as error:
            if not _recoverable(error):
                raise
            if attempts >= 3:
                break
            continue
        route = prefix if first is not None else Route(candidate, q, '腕部微调')
        return candidate, q, route, '腕部微调', adjusted
    failure.details = dict(failure.details or {}, wrist_limit_deg=wrist.LIMITS_DEG[-1])
    raise failure


class RoutedControl(Control):
    """Use rua's guarded jog writer for a server-held, explicitly approved route."""
    def apply(self, step, frame, wrist_deg=0, speed=20, pivot="pad", *, yaw_only=False):
        route = getattr(frame, "route", None)
        if route is None:
            return super().apply(step, frame, wrist_deg, speed, pivot, yaw_only=yaw_only)
        self.gate.check()
        path = route.plan
        if (path.start is not frame.state or path.command is not None or speed != 20
                or wrist_deg or yaw_only or not self.robot.visual_grip):
            raise rig.Halt("预览路径不匹配，请重新选择")
        start = time.monotonic()
        directory = self.root / f"step_{frame.seq:06d}"
        directory.mkdir()
        rig.write(directory/"command.json", dict(step=step, route=route.kind, pivot=pivot,
                  start_pose=frame.state.pose, waypoints=path.waypoints, speed_mm_s=speed))
        joints = checked(self.robot, path)
        if joints.shape != route.joints.shape or np.max(abs(joints-route.joints)) > .001:
            raise rig.Halt("逆解与确认时不一致，请重新预览")
        self.planning_ms = round((time.monotonic()-start)*1000)
        rig.write(directory/"ik.json", dict(samples=len(joints), joints_rad=joints))
        self.gate.check()

        def record(event, **values):
            rig.write(directory/f"{event}_{values['index']}.json", values)

        after = motion.move(self.robot, path, record, speed)
        rig.write(directory/"done.json", dict(pose=after.pose, joints=after.joints))
        return f"{route.kind}已回读 · 法兰误差 {np.linalg.norm(after.pose[:3]-path.waypoints[-1,:3]):.1f} mm"
