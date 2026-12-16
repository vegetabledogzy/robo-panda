"""Example adapter for a reach-only control panel backed by an actual Fetch task."""
import gymnasium as gym
import gymnasium_robotics
import numpy as np
from .api import Step


class Reach:
    arms = ["Fetch"]
    axes = ["X", "Y", "Z"]
    views = ["RGB"]

    def __init__(self, spec):
        gym.register_envs(gymnasium_robotics)
        self.env = gym.make(spec.task, render_mode="rgb_array")
        self.env.reset(seed=spec.seed)
        self.metadata = {"adapter":"reach-only"}

    def render(self, view):
        return self.env.render()

    def step(self, commands):
        # xyz only. This benchmark locks the gripper.
        action = np.array([*commands[0], 0.], dtype=np.float32)
        _, reward, ended, cutoff, info = self.env.step(action)
        return Step(float(reward), bool(info["is_success"]), bool(ended or cutoff))

    def close(self):
        self.env.close()
