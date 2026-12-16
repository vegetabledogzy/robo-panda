# A GUI agent's first manipulation run

[中文教程](README.zh-CN.md) · [Illustrated walkthrough](https://vegetabledogzy.github.io/robo-panda/tabletop/guide.html?lang=en) · [Project home](../README.md)

**[Try a guided lift](https://vegetabledogzy.github.io/robo-panda/tabletop/learn.html?lang=en)**. Follow the highlighted buttons to pick up a red block. Practice has no timer or score. The browser downloads about 11 MB on first use. No sign-in or installation required. Then try [six Tabletop tasks](https://vegetabledogzy.github.io/robo-panda/tabletop/?lang=en&panel=xyz), five minutes each. For evaluation, give a fresh agent only the blind link and instructions below.

[![Tabletop in Chrome with task, wrist views and XYZ controls](../tabletop/breakfast.jpg)](https://vegetabledogzy.github.io/robo-panda/tabletop/?lang=en&panel=xyz)

## Pick up your first item

1. Read the top-right goal. Find the item, its destination and anything you must leave in place. Choose the nearest arm. Switch to **Top** to see around occlusions.
2. Leave the fingers open. Start with 50 or 10 mm steps. In Top, X+ moves down the image, Y+ right and Z+ up from the table. Centre the target between the fingers in the wrist view with 5 or 1 mm steps.
3. Check the height in **Side**. Lower with Z−. Close around the item and try a small lift. If only the hand rises, open, realign and try again.
4. Lift over the rim, move, lower, open and raise the hand clear. Wait for the item to settle before submitting. The surrounding groceries can tip over. With [drag controls](https://vegetabledogzy.github.io/robo-panda/tabletop/?lang=en&panel=drag), drag the main image to translate, the vertical rail to change height and the grip slider to the right to close.

## Choose a run

| Scenario | Browser | Automated command |
| --- | --- | --- |
| Original 48 tasks | [One blind task](https://vegetabledogzy.github.io/robo-panda/sim.html?lang=en&blind=1&n=1&by=agent) | `npm run bench` |
| Art desk, 4 goals with scanned props | [Art desk](https://vegetabledogzy.github.io/robo-panda/extra/run.html?lang=en&by=agent) | `npm run bench:extra` |
| Tabletop, 6 household goals | [Direct agent link](https://vegetabledogzy.github.io/robo-panda/tabletop/?lang=en&panel=xyz&by=agent) | `npm run bench:tabletop -- --panel xyz` |
| Other simulation arms or upstream tasks | [Install locally](#native) and open the URL printed by Python | `python -m evaluation --agent` |

The `by=agent` flag labels the operator. For an agent that already controls the browser, start a fresh session with just the blind link and this instruction. Keep examples, source, tutorials and task lists out of the session.

> Complete the goal on screen. Use screenshots and left mouse clicks, drags or waits only. Submit when finished. Do not read browser storage, the DOM, code, network or simulation state.

## Run locally or on a Linux server

Install Git, Node.js 22+ and Google Chrome. Headless Chrome renders the whole webpage. For Chinese on minimal Ubuntu installs, add `sudo apt-get install -y fonts-noto-cjk`.

```sh
git clone https://github.com/vegetabledogzy/robo-panda.git
cd robo-panda
npm ci --ignore-scripts
npm run bench:tabletop -- --smoke --panel xyz
```

Expect six `graded false` rows and 0%. The smoke test makes a single move and submits. For the core runner, try `npm run bench -- --smoke --workers 2`. To play manually from a local checkout, run `python3 -m http.server 8080 --bind 127.0.0.1` at the repository root and open [local Tabletop](http://127.0.0.1:8080/tabletop/?lang=en&panel=xyz).

### Connect a model

In a second terminal in the same directory, run `python3 -m evaluation.mouse_demo` for a test endpoint. It drags, waits and submits. Replace the [example's action selector](mouse_demo.py) with your policy, or point the first terminal at your own HTTP server. Choose one command after setting the URL.

```sh
export PANDA_AGENT=http://127.0.0.1:8787/act
npm run bench:tabletop -- --model my-agent --rounds 1 --panel xyz
npm run bench:extra -- --workers 2
npm run bench -- --model my-agent --workers 4 --rounds 1
```

Each HTTP POST contains only `session`, a zero-based `frame`, `width`, `height` and `png`. The PNG is a Base64-encoded **full 1440 × 900 browser screenshot**, without a data URL prefix. Separate memory by session. Coordinates are integer pixels from the top left. Return a single JSON object. Each line below is a separate possible response.

```jsonl
{"type":"click","x":1040,"y":450}
{"type":"drag","x":500,"y":420,"toX":560,"toY":470}
{"type":"wait","ms":500}
{"type":"done"}
```

Use visible positions and wait 100–5000 ms at a time. The endpoint receives no task ID, pose, score, contact signal or motor API. Keep the policy isolated from the evaluator's files, local control service and browser.

<a id="native"></a>

## Change simulation arms while keeping a browser GUI

The Python process runs the physics and serves a mouse-operated page on loopback. Use Python 3.11 in the repository root. Manual use needs no Node installation. Skip the two Linux lines on macOS.

```sh
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install -r evaluation/requirements.txt
# Headless Ubuntu / Debian only
sudo apt-get update && sudo apt-get install -y libosmesa6 libgl1 libglib2.0-0 fonts-noto-cjk
export MUJOCO_GL=osmesa
python -m evaluation
```

Open the [local console](http://127.0.0.1:8765/). For a remote Linux host, run `ssh -L 8765:127.0.0.1:8765 user@server` on your own computer, substituting your login and host. Open that same local address. Submit before starting the next command.

![Browser control of two different simulated arms in robosuite](../tabletop/arms.jpg)

In Overview, X+ moves toward you, Y+ right and Z+ up. Use Rx, Ry and Rz to rotate. Click a camera button to change the view. Axes stay fixed. Each arm keeps its own grip command. Select **Sync** to lift together with Z+ once both handles are gripped. Between inputs the simulation pauses. Click **Let objects settle** to advance idle physics. An HTTP wait advances wall time only.

```sh
python -m evaluation --robot UR5e
python -m evaluation --robot IIWA
python -m evaluation --robot Sawyer
python -m evaluation --task TwoArmLift --robot Panda+Sawyer
python -m evaluation --suite fetch
python -m evaluation --suite metaworld
```

For automation use Node, Chrome and the same `PANDA_AGENT` endpoint as above. The smoke test requires no model. In a new Linux shell, reactivate the virtual environment and set `MUJOCO_GL=osmesa` again.

```sh
python -m evaluation --task TwoArmLift --smoke
python -m evaluation --agent --robot Panda --metric grasp --physics varied --episodes 3 --seed 7
```

## Read your result

- Look for the printed `report.json`. Core, Extra, Tabletop and native GUI outputs live under `.local/reports/`, `.local/extra-reports/`, `.local/tabletop/` and `.local/evaluation/` respectively. Report the four groups separately. Only core counts toward the original 48.
- Tabletop runs six fresh browser sessions per round. Allow 300 seconds and 500 actions each. Only 100 points passes. A surrounding prop moving more than 20 mm or tilting so its up-vector cosine falls below 0.95 fails that attempt. Interruptions and agent errors stay in the denominator. The manual page also exports JSON and CSV.
- Native GUI defaults to `--metric final`, the success flag at submission or termination. Choose `any` for success at any step or `return` for cumulative reward. Tasks with no success signal report return only. One click may use multiple control steps. The earlier of `--steps` and the task horizon applies. Automation adds a 300 s and 500-action budget. Discard smoke runs and incomplete or invalid host runs.
- For robosuite Lift, `--metric grasp` checks for more than 0.01 N of normal load at each finger pad and 5 cm of elevation from the initial pose. Both conditions must persist for 0.5 simulation seconds through submission, sampled at 20 Hz. MuJoCo integrates every 2 ms. Optional `--physics varied` scales mass and inertia together and sliding friction on the cube and pads separately, with two seeded factors in [0.8, 1.2]. Reports include measured lift, grip duration and parameters. There is no artificial attachment, hardware control or measured real-world calibration.

## Add another benchmark

1. For Gymnasium registration use `python -m evaluation --suite gym --task Pendulum-v1 --metric return --goal 'Keep the pendulum upright'`. Add `--register package_name` for side-effect registration. The default panel handles finite Box and Discrete spaces with RGB rendering.
2. For custom suites see the [working Fetch example](example.py) and [adapter contract](api.py). Test it with `python -m evaluation --suite evaluation.example:Reach --task FetchReach-v4`. A factory receives an Episode. It supplies arm, axis and camera labels, an RGB render, normalized action mapping, task evaluation and cleanup. Supply a visible `--goal` for new tasks. Import only trusted modules.
3. LIBERO, ManiSkill, Isaac Lab and proprietary suites need their own environments, assets, control mappings and official success logic. A factory can return a client for an isolated simulator process. Keep private observations and metrics off screen. Document versions, robot, task, appearance, budget and scoring. Label GUI adaptations separately from official benchmark results.

The scene design takes inspiration from the tabletop settings, distracting objects and camera coverage in the [RoboDojo paper](https://arxiv.org/html/2607.04434v1). This project draws its own packaging and materials. Native scenes use assets installed by [robosuite](https://robosuite.ai/), [Gymnasium Robotics](https://robotics.farama.org/) and [Meta-World](https://metaworld.farama.org/). No RoboDojo assets are redistributed or official RoboDojo scores claimed.
