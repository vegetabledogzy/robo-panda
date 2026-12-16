"""Linux integration checks. Scripted physics tests never supply an evaluated policy."""
import numpy as np

from .api import Episode
from .robots import Robots
from .gym_env import Gym


def check_arms():
    for robot in ["Panda","Sawyer","IIWA","UR5e","Panda+Sawyer"]:
        task = "TwoArmLift" if "+" in robot else "Lift"
        r = Robots(Episode(task, robot, 7, 180))
        try:
            print(robot, r.views, r.arms, r.metadata)
            first = r.render(r.views[0])
            assert first.std() > 8
            assert len(r.arms) == (2 if "+" in robot else 1)
            for i in range(len(r.arms)):
                before = r.d.qpos.copy()
                cmd = np.zeros((len(r.arms), 7))
                cmd[i, 2] = .25
                for _ in range(5):
                    assert not r.step(cmd).success
                assert np.linalg.norm(before - r.d.qpos) > .001
            assert not np.array_equal(first, r.render(r.views[0]))
        finally:
            r.close()


def check_grip(mode):
    r = Robots(Episode("Lift","Panda",7,160,mode))
    try:
        # A privileged test fixture used only here. No direct pose changes.
        target = r.d.xpos[r.env.cube_body_id].copy()
        target[2] = .821
        for k in range(135):
            pos = r.obs["robot0_eef_pos"]
            dz = .115 if k < 35 else .002 if k < 85 else .16
            delta = target + [0, 0, dz] - pos
            action = np.r_[np.clip(9*delta,-.6,.6),[0.,0.,0.],-1 if k < 65 else 1]
            result = r.step([action])
            if k < 85:
                assert not r.metadata["grasp"]
        print("Grasp", mode, r.metadata)
        assert result.success and r.metadata["grasp"]
        for _ in range(35):
            r.step([[0, 0, 0, 0, 0, 0, -1]])
        assert not r.metadata["grasp"]
    finally:
        r.close()


def check_gym():
    for name, task, robot in [("metaworld","reach-v3","Sawyer"), ("fetch","FetchReach-v4","Fetch"),
                              ("gym","Pendulum-v1","Pendulum")]:
        r = Gym(Episode(task, robot, 7, 20), name)
        try:
            if name != "gym":
                assert r.render("RGB").std() > 4
            result = r.step([[0]*len(r.axes)])
            print(name, result)
            assert (result.success is None) == (name == "gym")
        finally:
            r.close()


if __name__ == "__main__":
    check_arms()
    check_grip("nominal")
    check_grip("varied")
    check_gym()
