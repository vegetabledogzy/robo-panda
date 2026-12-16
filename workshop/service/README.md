# Café counter · 双臂出餐台

Open the [practice trial](./index.html?lang=en) from the repository's local HTTP server. For a portable copy run `node workshop/service/offline.mjs` at the repository root and open `.local/counter-serve/robo-panda-dev.html` in a WebGL 2 browser. This practice environment is separate from the 48 blind tasks and the published practice scores.

## 第一次操作

选择「端两杯茶」，保留双臂模式和 40 毫米步长。每次点动后，等机械臂停稳再继续。

1. 点两次“下降”，再点“夹紧”。两侧指尖需要同时夹住把手。
2. 点两次“抬升”。看到托盘离开台面，再点六次「X+ 向前」。
3. 到绿垫中央后，点两次“下降”。等托盘放稳后松开。
4. 点两次“抬升”撤手。静止 0.6 秒后自动显示完成。

在「端一盘偏重的茶」中，杯子靠近右手，初始夹爪偏离把手。单独切换左、右臂调整间距，切回“双臂”时两边保留各自位置。可拖动画面或用方向键点动。0.5 毫米和 2 毫米档也会降低画面拖动灵敏度。步长描述指令的增量，机械臂实际到达的位置会受接触影响。

## How to reproduce

- For the guided run use both hands and 40 mm steps. Lower twice, close, lift twice, move six steps toward the mat, lower twice, release when supported and lift twice. Check the displayed contact and support cues before each transition.
- The challenge starts off-centre. Use the individual controls to line up the hands, then move together. Each arm retains its own setpoint. The gripper slider controls commanded closure.
- Run `node workshop/service/check.mjs` with Node 22 or later. The tests exercise both loads, one-handed lifting, sliding into the barrier, release in midair, a discontinuous settling interval and false placements. Some edge cases use synthetic referee inputs to isolate one condition at a time.
- Run `python3 -m http.server 8000 --bind 127.0.0.1` from the repository root for the development page at [localhost](http://127.0.0.1:8000/workshop/service/).

## What the trial measures

The tray and each empty cup are separate free bodies in MuJoCo. Arm commands are relative translations in metres or a gripper closure fraction. The controls share no object attachment, target snapping or action macro. Both hands receive equal translation increments in linked mode. The simulator uses a fixed 2 ms step. A tracking error above 9 mm cancels pending translations.

The referee checks contact forces on the appropriate pair of handles, lift before crossing, clearance, mat support while still held, withdrawal and continuous rest. It rejects a cup touched by a robot, a cup displaced over 14 mm in tray coordinates, tipping over 15°, loads lost in transit and hard impacts. Final centring tolerance is 16 mm for the guided trial and 11 mm for the challenge. A single frame at the target cannot pass.

The coefficients, force thresholds, geometry and controller settings are simulation choices. The robot follows a compliant Cartesian target. Its joint drives, gripper friction, cup geometry and the 16 N rail impact threshold have not been calibrated on hardware. Before a real transfer study, measure mass and centre of mass, loaded grip slip, placement error and contact force using the same physical apparatus and compare repeated trials. This prototype neither models liquid slosh nor drives equipment.

