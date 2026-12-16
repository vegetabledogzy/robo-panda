"""A local simulation adapter. Only the rendered GUI crosses the agent boundary."""
from dataclasses import dataclass
from typing import Protocol, Optional


@dataclass(frozen=True)
class Episode:
    task: str
    robot: str
    seed: int
    steps: int
    physics: str = "nominal"


@dataclass(frozen=True)
class Step:
    reward: float
    success: Optional[bool]  # None for return-only environments
    done: bool = False


class Environment(Protocol):
    views: list  # names of available cameras
    arms: list  # names shown above the controls
    axes: list  # ordered visible axis names, shared by the arms
    metadata: dict  # private, for reproducibility

    def render(self, view: str): ...  # H x W x 3 uint8 RGB
    def step(self, commands: list) -> Step: ...  # one vector per arm, normalized to [-1, 1]
    def close(self): ...
