"""Native robosuite simulation. No grasp assistance, pose writes or real hardware."""
import mujoco as mj
import numpy as np
import robosuite as rs
from .api import Step


class Robots:
    pulse = (3, 6)
    grip_steps = 15
    settle_steps = 12
    axes = ["X", "Y", "Z", "Rx", "Ry", "Rz", "Grip"]

    def __init__(self, spec):
        self.arms = spec.robot.split("+")
        self.env = env = rs.make(spec.task, robots=self.arms, has_renderer=False,
                                 has_offscreen_renderer=True, use_camera_obs=False,
                                 hard_reset=False, control_freq=20, seed=spec.seed,
                                 horizon=spec.steps)
        try:
            self.obs = env.reset()
            self.m, self.d = env.sim.model._model, env.sim.data._data
            self.frames = []
            for robot in env.robots:
                ctrl = robot.part_controllers["right"]
                if robot.action_dim != 7 or ctrl.name != "OSC_POSE":
                    raise ValueError("This control panel requires a 6D pose + one gripper per arm")
                self.frames.append(ctrl)
            self.metadata = dict(timestep=float(self.m.opt.timestep), control_hz=20,
                                 mujoco=mj.__version__, robosuite=rs.__version__)
            self.views = [self.m.cam(i).name for i in range(self.m.ncam)]
            self.views.sort(key=lambda s: (s != "agentview", s != "frontview", "eye" not in s))
            if "agentview" in self.views:
                # Look from +X toward the centre of the table. +Y is screen right.
                cam = self.m.cam("agentview")
                cam.pos[:] = [1.32, 0, 1.86]
                mat = np.array([[0., -.56, .82849261], [1., 0., 0.], [0., .82849261, .56]])
                mj.mju_mat2Quat(cam.quat, mat.ravel())
                cam.fovy[0] = 45
            self.lift = spec.task == "Lift"
            if self.lift:
                self.setup_lift(spec)
            elif spec.physics != "nominal":
                raise ValueError("--physics varied currently applies to Lift")
            mj.mj_forward(self.m, self.d)
        except Exception:
            env.close()
            raise

    def setup_lift(self, spec):
        m, env = self.m, self.env
        def ids(names):
            return {m.geom(name).id for name in names}
        self.cube = ids(env.cube.contact_geoms)
        pads = env.robots[0].gripper["right"].important_geoms
        self.pads = [ids(pads[side + "_fingerpad"]) for side in ("left", "right")]
        body = env.cube_body_id
        if spec.physics == "varied":
            rng = np.random.default_rng(spec.seed)
            scale, friction = rng.uniform(.8, 1.2, 2)
            m.body_mass[body] *= scale
            m.body_inertia[body] *= scale
            for idx in self.cube.union(*self.pads):
                m.geom_friction[idx, 0] *= friction
            mj.mj_setConst(m, mj.MjData(m))
        self.z0 = float(self.d.xpos[body, 2])
        self.since = None
        self.metadata.update(mass_kg=float(m.body_mass[body]),
                             friction=[float(m.geom_friction[k, 0]) for k in sorted(self.cube.union(*self.pads))],
                             max_lift_m=0., max_grip_s=0., max_bilateral_N=0., grasp=False)

    def contacts(self):
        d, m, out = self.d, self.m, self.metadata
        z = float(d.xpos[self.env.cube_body_id, 2]) - self.z0
        forces = [0., 0.]
        wrench = np.zeros(6)
        for i, c in enumerate(d.contact):
            pair = {c.geom1, c.geom2}
            if not (pair & self.cube):
                continue
            for side, pads in enumerate(self.pads):
                if pair & pads:
                    mj.mj_contactForce(m, d, i, wrench)
                    forces[side] += float(wrench[0])
        if min(forces) > .01 and z >= .05:
            if self.since is None:
                self.since = d.time
        else:
            self.since = None
        held = 0. if self.since is None else d.time - self.since
        out.update(max_lift_m=max(z, out["max_lift_m"]), max_grip_s=max(held, out["max_grip_s"]),
                   max_bilateral_N=max(min(forces), out["max_bilateral_N"]),
                   grasp=bool(held >= .5 - 1e-8))

    def render(self, view):
        return self.env.sim.render(width=864, height=576, camera_name=view)[::-1].copy()

    def step(self, commands):
        vectors = []
        for frame, cmd in zip(self.frames, commands):
            vector = np.array(cmd, dtype=float)
            if frame.input_ref_frame == "base":
                vector[:3] = frame.origin_ori.T @ vector[:3]
                vector[3:6] = frame.origin_ori.T @ vector[3:6]
            vectors.append(vector)
        self.obs, reward, done, _ = self.env.step(np.concatenate(vectors))
        if not np.isfinite(self.d.qpos).all():
            raise RuntimeError("Nonfinite joint position")
        if self.lift:
            self.contacts()
        return Step(float(reward), bool(self.env._check_success()), bool(done))

    def close(self):
        self.env.close()
