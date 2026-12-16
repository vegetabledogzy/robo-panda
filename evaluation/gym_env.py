"""Gymnasium bridge. Maps finite Box or Discrete actions onto the mouse panel."""
from importlib import import_module
import gymnasium as gym
import numpy as np
from .api import Step


class Gym:
    views = ["RGB"]

    def __init__(self, spec, suite, register=None):
        if spec.physics != "nominal":
            raise ValueError("--physics varied currently applies to Lift")
        name, options = spec.task, {}
        if suite == "fetch":
            if not name.startswith("Fetch"):
                raise ValueError("Use a Fetch task or choose --suite gym")
            gym.register_envs(import_module("gymnasium_robotics"))
        elif suite == "metaworld":
            import_module("metaworld")
            name = "Meta-World/MT1"
            options.update(env_name=spec.task, seed=spec.seed)
        elif register:
            gym.register_envs(import_module(register))
        self.fetch = suite == "fetch"
        self.arms = [spec.robot]
        self.env = gym.make(name, render_mode="rgb_array", **options)
        try:
            s = self.env.action_space
            self.discrete = isinstance(s, gym.spaces.Discrete)
            if self.discrete:
                self.axes = [str(i + s.start) for i in range(s.n)]
            elif isinstance(s, gym.spaces.Box) and np.isfinite(s.low).all() and np.isfinite(s.high).all():
                self.axes = ["A" + str(i) for i in range(s.low.size)]
                if suite in ("fetch", "metaworld") and len(self.axes) == 4:
                    self.axes = ["X", "Y", "Z", "Grip"]
                self.locked = self.fetch and name.startswith("FetchReach")
                if self.locked:
                    self.axes = self.axes[:3]
            else:
                raise ValueError("Use a custom adapter for this action space")
            self.env.reset(seed=spec.seed)
            self.metadata = dict(environment=name, gymnasium=gym.__version__,
                                 horizon=self.env.spec.max_episode_steps)
        except Exception:
            self.env.close()
            raise

    def render(self, view):
        return self.env.render()

    def step(self, commands):
        s = self.env.action_space
        cmd = np.array(commands[0])
        if self.discrete:
            action = int(cmd.argmax() + s.start)
        else:
            if self.locked:
                cmd = np.append(cmd, 0.)
            if "Grip" in self.axes and self.fetch:
                cmd[-1] *= -1  # Fetch opens on positive commands.
            action = (s.low + (cmd.reshape(s.shape) + 1.) * .5 * (s.high - s.low)).astype(s.dtype)
        _, reward, end, timeout, info = self.env.step(action)
        success = info.get("is_success", info.get("success"))
        if success is not None and float(success) not in (0., 1.):
            raise ValueError("Provide a custom bridge for nonbinary scores")
        return Step(float(reward), None if success is None else bool(success), bool(end or timeout))

    def close(self):
        self.env.close()
