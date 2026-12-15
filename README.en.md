# robo-panda

[简体中文](README.md) · **English**

## Robotic Tasks for Computer Use Agents

robo-panda is a browser-based MuJoCo benchmark for robotic manipulation. Select a preview to see the browser controls, or watch a full practice run through scoring.

<table>
  <tr>
    <td align="center"><a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&amp;demo=breakfast#watch"><img src="media/agent/breakfast.gif" width="384" alt="Pack breakfast"><br><b>Pack breakfast</b></a> · <a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&amp;demo=breakfast&amp;cut=full#watch">Full run 1:24</a></td>
    <td align="center"><a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&amp;demo=bowl#watch"><img src="media/agent/bowl.gif" width="384" alt="Place the bowl"><br><b>Place the bowl</b></a> · <a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&amp;demo=bowl&amp;cut=full#watch">Full run 1:19</a></td>
  </tr>
  <tr>
    <td align="center"><a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&amp;demo=stack#watch"><img src="media/agent/stack.gif" width="384" alt="Stack blocks"><br><b>Stack blocks</b></a> · <a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&amp;demo=stack&amp;cut=full#watch">Full run 0:52</a></td>
    <td align="center"><a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&amp;demo=lift#watch"><img src="media/agent/lift.gif" width="384" alt="Lift a block"><br><b>Lift a block</b></a> · <a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&amp;demo=lift&amp;cut=full#watch">Full run 0:59</a></td>
  </tr>
</table>

These are practice recordings in simulation. For a blind test, start a fresh agent session with only the test link and prompt.

**[Single-task agent test →](https://vegetabledogzy.github.io/robo-panda/sim.html#lang=en&blind=1&n=1&by=agent)** · [Try it yourself](https://vegetabledogzy.github.io/robo-panda/sim.html#lang=en&blind=1&n=1&by=human) · [Open the lobby](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en) · [Browse all tasks](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en) · [Watch demos](https://vegetabledogzy.github.io/robo-panda/platform.html?lang=en#stack)

**Left-drag to move the robot’s end effector.** Drag in the scene to translate, use the vertical slider to lift or lower the hand, and use the horizontal slider to open or close the gripper. MuJoCo simulates contact, friction and gravity. Humans and agents share the same controls and scoring.

**[Drag practice](https://vegetabledogzy.github.io/robo-panda/sim.html?lang=en&practice=1&task=lift&start=1) · [XYZ jog practice](https://vegetabledogzy.github.io/robo-panda/sim.html?lang=en&practice=1&task=lift&start=1&panel=xyz) · [Single blind task with XYZ jog](https://vegetabledogzy.github.io/robo-panda/sim.html?lang=en&blind=1&n=1&by=agent&panel=xyz)**

Switch panels at the top left in practice without moving the arm. In XYZ jog, select an arm, choose 1, 5, 10 or 50 mm, then click an axis button. In Top view X+ points down, Y+ points right, and Z+ lifts the hand. The axes stay fixed to the table as the view changes. Both panels keep the yaw, pitch, roll and gripper sliders. XYZ jog also has Open and Close buttons.

Blind runs use the panel selected in the lobby for the whole run. Existing links default to Drag. Copy the matching agent prompt from the lobby. Report each panel separately. The exported `panel` field identifies the control method. Add `--xyz` to the optional agent bridge command for the jog panel.

| Lightweight | Screen-only control | Blind evaluation |
| --- | --- | --- |
| One portable HTML file, about 11 MB. Run it on a Mac without installing Python, MuJoCo or a backend. | An agent observes the scene, clicks, drags and waits. No joint coordinates or model keys needed. | 48 instructions across 28 templates. New layouts and physics variations per run. Local CSV and JSON reports. |

### Use Skydive on Mac

1. In the [lobby](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en), choose Computer Use Agent and copy the generic agent prompt.
2. Start the blind run. Keep the simulation visible. If you have [Skydive in ChatGPT for Mac](https://learn.chatgpt.com/docs/features/skydive), open it and paste the prompt. You can also use another screen-based agent that supports dragging.
3. Let the agent work through the tasks and stop at the report. Compare first-attempt pass rate, time and action count.

The agent uses the desktop interface. The website makes no calls to a Skydive API. For a blind evaluation, send only the test link and the matching prompt. The example below is for Drag.

> Stay in the current robo-panda simulator. Use only the visible scene and task goal. Left-drag to move the end effector, click or drag controls and wait for objects to settle. Do not access source code, the DOM, files, network or history. Do not pause, reset, reload or restart. Submit each task and stop at the final report.

### Run locally or publish a copy

Download the standalone file from the lobby and double-click it for a three-task run. To keep the lobby, practice catalog and videos, unzip the [full repository](https://github.com/vegetabledogzy/robo-panda/archive/refs/heads/main.zip) and open `bench.html`. Static hosting works with the files at the repository root. The entry page routes to the lobby. `sim.html` contains the physics engine, both arms, the meshes and the referee.

### Parallel evaluation

[Open two or four scenes](https://vegetabledogzy.github.io/robo-panda/parallel.html?lang=en) with drag or XYZ jog. This unranked preview requires HTTPS or localhost. The single-task file still works offline.

[Batch evaluation and verification](docs/PARALLEL.md#english) supports 1–16 Chrome environments. Each round covers all 48 tasks once. Use Node.js 22+ and desktop Chrome.

```sh
npm ci --ignore-scripts
npm run bench -- --smoke --workers 2
# Point this at your vision agent adapter
PANDA_AGENT=http://127.0.0.1:8000/act npm run bench -- --workers 2 --model my-agent --lang en
```

### Scores and scope

A score of 100 passes. A reset keeps time and actions, marks the first attempt zero and reports the retry separately. Pausing, restoring, resetting and ending early are recorded. A saved run stays in the same browser. Client-side reports are suitable for self-evaluation. For independent comparisons, use an isolated host and external logs.

The task groups include 10 inspired by [RoboDojo](https://robodojo-benchmark.com/doc/sim-tasks/), 22 by [LIBERO](https://github.com/Lifelong-Robot-Learning/LIBERO), four by [robosuite](https://robosuite.ai/docs/modules/environments.html) and twelve local tasks, including [six everyday variations](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en&set=everyday). The project uses independent geometry, randomization and scoring. No upstream training data, demonstrations or official evaluation splits are bundled. Scores apply only to robo-panda. Simplified collision shapes and compliant control have not been calibrated against a physical arm.

[Sources and citation](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en#sources) · [CITATION.cff](CITATION.cff) · [Apache-2.0](LICENSE) · [Third-party notices](NOTICE.md)

### Developer reference

The optional host accepts screenshot-driven mouse actions. With Node.js 22+ and Chrome installed, run `npm ci` followed by `node agent/bridge.mjs blind 3 --show --base64`. Read the image on stdout and write one JSON action per line to stdin. See [actions.mjs](agent/actions.mjs) for the schema. For native models, use `python3 tools/native.py --full --export-only` with Node.js 22+. The MJCF files and meshes appear in `.local/mjcf/`. The browser referee is separate.

The detailed [evaluation protocol](docs/BLIND.md), [native guide](docs/MUJOCO.md), [agent host guide](docs/COMPUTER_USE.md) and [physics notes](docs/PHYSICS.md) are in Chinese. The separate scripted examples on the demos page retain the earlier Panda Dojo name.
