"""Start one local web console. Optionally drive Chrome with a screenshot-only agent."""
import argparse
import importlib
import json
import os
from pathlib import Path
import subprocess
import time
from uuid import uuid4

from .api import Episode
from .session import Session, Server, Handler


def parse():
    p = argparse.ArgumentParser(prog="python -m evaluation", description=__doc__)
    p.add_argument("--suite", default="robosuite", help="robosuite, fetch, metaworld, gym or module:factory")
    p.add_argument("--task")
    p.add_argument("--robot", help="Panda, Sawyer, IIWA, UR5e or Panda+Sawyer")
    p.add_argument("--register", help="Gymnasium registration module")
    p.add_argument("--goal", help="instruction shown in the browser")
    p.add_argument("--lang", choices=["en","zh"], default="en")
    p.add_argument("--physics", choices=["nominal","varied"], default="nominal")
    p.add_argument("--metric", choices=["any","final","grasp","return"], default="final")
    p.add_argument("--seed", type=int, default=7)
    p.add_argument("--steps", type=int, default=500)
    p.add_argument("--episodes", type=int, default=1)
    p.add_argument("--port", type=int)
    p.add_argument("--model", default="local")
    mode = p.add_mutually_exclusive_group()
    mode.add_argument("--agent", action="store_true", help="run Chrome using PANDA_AGENT")
    mode.add_argument("--smoke", action="store_true", help="exercise the GUI without a policy")
    a = p.parse_args()
    if a.steps < 1 or a.episodes < 1:
        p.error("Use a positive step and episode count")
    if a.agent and not os.getenv("PANDA_AGENT"):
        p.error("Set PANDA_AGENT to your HTTP endpoint")
    task, robot = {"robosuite":("Lift","Panda"), "fetch":("FetchReach-v4","Fetch"),
                   "metaworld":("reach-v3","Sawyer")}.get(a.suite,(None,"Controller"))
    a.task = a.task or task
    if not a.task:
        p.error("Pass --task")
    if a.suite in ("metaworld","fetch") and a.robot and a.robot != robot:
        p.error("This task has a fixed robot: " + robot)
    a.robot = a.robot or ("Panda+Sawyer" if a.suite == "robosuite" and a.task=="TwoArmLift" else robot)
    if (a.metric=="grasp" or a.physics=="varied") and (a.suite,a.task)!=("robosuite","Lift"):
        p.error("Grasp and varied physics apply to robosuite Lift")
    goals = {
        "Lift": ("夹起红色方块。", "Lift the red cube."),
        "TwoArmLift": ("两臂分别抓紧两侧把手，平稳抬起容器。", "Grasp both handles and lift the pot level."),
        "PickPlaceMilk": ("将牛奶盒放进对应的格子。", "Place the milk carton in its matching bin."),
        "FetchReach-v4": ("将夹爪移到红色目标点。", "Move the gripper to the red target."),
        "FetchPickAndPlace-v4": ("将方块搬到红色目标点。", "Move the cube to the red target."),
        "reach-v3": ("把手移到目标位置。", "Reach the goal with the hand.")}
    description = goals.get(a.task)
    if not a.goal and not description:
        p.error("Give the agent a visible instruction with --goal")
    if a.metric == "grasp":
        description = ("双指夹住方块并抬高至少 5 厘米，保持 0.5 秒后提交。",
                       "Pinch the cube with both pads, lift at least 5 cm and hold for 0.5 s at submission.")
    a.goal = a.goal or description[a.lang=="en"]
    if a.metric == "any":
        a.goal += " 达成一次即可。" if a.lang=="zh" else " Achieve this at least once."
    elif a.metric == "final":
        a.goal += " 提交时保持目标状态。" if a.lang=="zh" else " Hold the goal state at submission."
    return a


def create(a, spec):
    if a.suite == "robosuite":
        from .robots import Robots
        return Robots(spec)
    if a.suite in ("fetch","metaworld","gym"):
        from .gym_env import Gym
        return Gym(spec, a.suite, a.register)
    module, name = a.suite.split(":")
    return getattr(importlib.import_module(module), name)(spec)


def run(a, spec, directory):
    env = create(a, spec)
    proc = None
    session = Session(env, spec, a.metric, a.goal, a.lang)
    try:
        automated = a.agent or a.smoke
        port = a.port if a.port is not None else (0 if automated else 8765)
        with Server(("127.0.0.1", port), Handler) as host:
            host.session = session
            url = f"http://127.0.0.1:{host.server_port}/"
            print("Open", url, "·", spec.task, spec.robot, "· seed", spec.seed, flush=True)
            if automated:
                command = ["node","evaluation/drive.mjs","--native",url,
                           "--trace",str(directory/f"{spec.seed}.json")]
                proc = subprocess.Popen(command + (["--smoke"] if a.smoke else []))
            start = time.monotonic()
            while not session.done and not host.error and (proc is None or proc.poll() is None):
                host.handle_request()
            if host.error:
                raise host.error
            code = proc.wait(timeout=30) if proc else 0
            if code not in (0,2) or (code==0 and not session.done):
                raise RuntimeError("Browser driver failed")
            return dict(seed=spec.seed,status="agent-error" if code else "graded", steps=session.steps,
                        seconds=round(time.monotonic()-start,3), success=False if code else session.success,
                        reward=session.reward, metadata=env.metadata, events=session.events)
    finally:
        if proc and proc.poll() is None:
            proc.terminate()
            proc.wait(timeout=10)
        env.close()


def main():
    a = parse()
    folder = Path(".local/evaluation") / uuid4().hex
    folder.mkdir(parents=True)
    out = folder/"report.json"
    print(out, flush=True)
    rows = []
    report = dict(protocol="robo-panda-native-gui-1", config=vars(a), episodes=rows, valid=False)
    def save():
        tmp = out.with_suffix(".tmp")
        tmp.write_text(json.dumps(report,ensure_ascii=False,indent=2,allow_nan=False)+"\n",encoding="utf8")
        tmp.replace(out)
    save()
    for seed in range(a.seed,a.seed+a.episodes):
        try:
            row = run(a, Episode(a.task,a.robot,seed,a.steps,a.physics), folder)
        except (Exception, KeyboardInterrupt):
            rows.append(dict(seed=seed,status="host-error"))
            save()
            raise
        rows.append(row)
        save()
        print(row["status"], "success",row["success"], "return",row["reward"], flush=True)
    report.update(valid=not a.smoke, scheduled=a.episodes)
    if a.metric!="return" and all(row["success"] is not None for row in rows):
        report["success_rate"] = sum(row["success"] for row in rows)/a.episodes
    save()
    print(out)


if __name__=="__main__":
    main()
