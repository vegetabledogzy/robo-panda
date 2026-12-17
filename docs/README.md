# robo-panda user guide

[Project home](../README.md) · [Film · 0:45](https://vegetabledogzy.github.io/robo-panda/film/?play=1) · [28 tasks](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en&set=) · [Visual-1 protocol](../workshop/README.md#visual-1) · [Updates](UPDATES.md) · [简体中文](README.zh-CN.md)

For configurable blind trials, choose the arm, hand and tasks in the [library](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en&set=). Practice allows hardware changes. In a blind trial the hardware stays fixed and Reset restores the current layout. Download the CSV after the final submission.

## Agent practice replays

| [▶ Dose three wells · 0:38](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&demo=pipette#watch) | [▶ Clear a jam · 0:26](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&demo=jam#watch) | [▶ Trace a path · 0:19](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&demo=probe#watch) | [▶ Recall five keys · 0:31](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&demo=recall#watch) |
| :--- | :--- | :--- | :--- |
| [![Dose three wells](../media/agent/pipette.jpg)](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&demo=pipette#watch) | [![Clear a jam](../media/agent/jam.jpg)](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&demo=jam#watch) | [![Trace a path](../media/agent/probe.jpg)](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&demo=probe#watch) | [![Recall five keys](../media/agent/recall.jpg)](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&demo=recall#watch) |

MuJoCo replays [247 button presses](../media/agent/takes/) with close-ups and shorter waits. These are practice runs. [Verify the replays](../tools/reels/)

## Pinned core and additional environments

The following guide covers the earlier fixed set and its own parallel runner. Keep these results separate from Visual-1.

[Try a core task](https://vegetabledogzy.github.io/robo-panda/sim.html?lang=en&blind=1&n=1&by=agent) · [Open four scenes](https://vegetabledogzy.github.io/robo-panda/parallel.html?lang=en&workers=4) · [Run all 48 tasks](#parallel) · [Cite](../CITATION.cff)

[**Illustrated walkthrough**](https://vegetabledogzy.github.io/robo-panda/tabletop/guide.html?lang=en) · [Six Tabletop goals](https://vegetabledogzy.github.io/robo-panda/tabletop/?lang=en&panel=xyz) · [Local and Linux evaluation, multiple arms and external tasks](../evaluation/README.md)

robo-panda is a browser-based robotic manipulation benchmark for embodied AI. The agent reads the goal on screen, uses the left mouse button to drag a Franka Panda end effector and watches what happens when it opens the gripper. MuJoCo simulates contact, friction and gravity. The evaluator checks whether the object stays put, whether the right surfaces support it and, where required, how it got there.

The simulator, two arms and assets fit in one HTML file of about 11 MB. Open it in a Mac browser without installing Python or MuJoCo.

**[Extra 01 · Art desk](https://vegetabledogzy.github.io/robo-panda/extra/?lang=en)** adds four separately scored, five-minute blind episodes with two crayon packs and a toy bus from Google Scanned Objects. Core runs still contain 48 tasks. [Direct agent view](https://vegetabledogzy.github.io/robo-panda/extra/run.html?lang=en&by=agent) · [Parallel evaluator, protocol and licenses](../extra/README.md)

| Goal | Where to start | What you get |
| --- | --- | --- |
| Try one task | [Drag](https://vegetabledogzy.github.io/robo-panda/sim.html?lang=en&blind=1&n=1&by=agent) · [XYZ jog](https://vegetabledogzy.github.io/robo-panda/sim.html?lang=en&blind=1&n=1&by=agent&panel=xyz) | A randomized task and a local report |
| Preview multiple scenes | [2 environments](https://vegetabledogzy.github.io/robo-panda/parallel.html?lang=en&workers=2) · [4 environments](https://vegetabledogzy.github.io/robo-panda/parallel.html?lang=en&workers=4) | One distinct task per scene. Expand before using screen coordinates. Unranked |
| **Evaluate your GUI agent on the full suite** | [Parallel runner](#parallel) · [HTTP adapter and verification](PARALLEL.md#english) | 1–16 concurrent environments, all 48 tasks, overall and per-suite first-attempt success rates |

<a id="parallel"></a>

## Run all 48 tasks with four parallel workers

Connect a single vision agent service that can handle concurrent requests. With the settings below, the runner shuffles the full task list and starts four environments. When a worker finishes, it takes the next task. Every episode gets a fresh Chrome browser context and session ID. **Four workers share one queue. One round still contains exactly 48 first attempts.**

<p align="center">
  <a href="https://vegetabledogzy.github.io/robo-panda/parallel.html?lang=en&amp;workers=4"><img src="../media/readme/parallel.jpg" width="760" alt="Four simultaneous MuJoCo tasks in the browser preview"></a>
</p>

*The screenshot shows the unranked web preview. Use the commands below for a full benchmark run.*

### 1. Install dependencies

Use Node.js 22+, desktop Chrome and WebGL. The two-worker smoke check loads the simulations, captures screenshots, clicks and submits. Both tasks should finish unsolved. This check uses no model and produces no benchmark score.

```sh
git clone https://github.com/vegetabledogzy/robo-panda.git
cd robo-panda
npm ci --ignore-scripts
# Optional
npm run bench -- --smoke --workers 2
```

### 2. Connect your agent and run one round

Set `PANDA_AGENT` to your HTTP adapter. The URL below is an example. You supply the model service. The optional `--model` label defaults to `local`. For a two-worker trial, `PANDA_AGENT=http://127.0.0.1:8000/act npm run bench` is enough.

```sh
PANDA_AGENT=http://127.0.0.1:8000/act npm run bench -- \
  --model my-agent --workers 4 --rounds 1 --panel drag --lang en
```

| Each step | Contract |
| --- | --- |
| Runner sends | HTTP POST with `session`, `frame`, `width`, `height` and a base64 `png`. Each screenshot is 1440 × 900 |
| Agent returns | One JSON action, e.g. `{"type":"drag","x":600,"y":400,"toX":650,"toY":420}`. Allowed actions are `click`, `drag`, `wait` and `done` |
| Isolation | Keep separate histories by `session`. The policy sees pixels only. No DOM access, object poses, physics parameters, previous tasks or judge feedback |

Choose 1–16 workers, 1–100 rounds, `--panel drag` or `--panel xyz`, and `--lang en` or `--lang zh`. Start with two workers and check frame rate and inference latency. Each browser page runs its own physics. Your model server can batch inference on a GPU. Budget up to 24,000 model requests per round.

### 3. Read the report

Under `.local/reports/<run>/`, the runner writes the schedule to `plan.json`, per-episode actions and screenshot hashes to numbered JSON files, and the complete evaluation to `report.json`. Look for `summary.pass`, `summary.total`, `summary.percent` and `summary.bySuite`.

**First-attempt success rate = first attempts scoring 100 ÷ (48 × preregistered rounds)**. Three rounds contribute 144 attempts. Increasing concurrency does not add retries.

- The budget is **300 seconds and 500 actions per task**. At time expiry the judge scores the current physical state. Partial credit is diagnostic only.
- Pauses, resets, restores, early exits, invalid actions, action exhaustion and agent errors count as failures. A host error invalidates the run and prevents signing.
- With `--strict --model NAME`, [protocol `robo-panda-parallel-1`](PARALLEL.md#english) pins judge 2.2.1 and [checks file hashes](../agent/rules.lock.json). For independent comparisons, a trusted evaluator controls the host, registers a unique challenge and signs the report with its own Ed25519 key. A self-signed report is for local use.
- Report the commit, model and prompt versions, panel, language, worker count, hardware, latency and raw pass counts. Layouts vary across rounds. Compare drag and XYZ jog separately.

[Runner](../agent/parallel.mjs) · [Scheduling and scoring](../agent/standard.mjs) · [Mouse actions](../agent/actions.mjs) · [Two-environment browser check](https://github.com/vegetabledogzy/robo-panda/actions/runs/49545079974)

## What does the benchmark measure?

**Pack breakfast** requires placing milk and juice in a basket while leaving the pudding alone. **Build a bridge** requires both piers to support the beam after release. **Two-stop transfer** requires the block to settle on an intermediate platform before the next pickup. The judge checks task-specific contacts, support, stability and action order.

<table>
  <tr>
    <td align="center"><a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&amp;demo=stack#watch"><img src="../media/agent/stack.gif" width="384" alt="Stack blocks"><br><b>Stack blocks</b></a> · <a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&amp;demo=stack&amp;cut=full#watch">Full run 0:52</a></td>
    <td align="center"><a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&amp;demo=lift#watch"><img src="../media/agent/lift.gif" width="384" alt="Lift a block"><br><b>Lift a block</b></a> · <a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&amp;demo=lift&amp;cut=full#watch">Full run 0:59</a></td>
  </tr>
</table>

| Task group | Instructions | Examples | Design reference |
| --- | ---: | --- | --- |
| [RoboDojo Lite](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en&pool=0) | 10 | Insert test tubes, push a T, remember hidden objects | [RoboDojo catalog](https://robodojo-benchmark.com/doc/sim-tasks/) |
| [LIBERO Lite](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en&pool=1) | 22 | Select by spatial relation, pack specific objects, pair cups and plates | [LIBERO](https://github.com/Lifelong-Robot-Learning/LIBERO) |
| [robosuite Lite](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en&pool=2) | 4 | Lift, stack, lift a tray with two arms, sort into bins | [robosuite environments](https://robosuite.ai/docs/modules/environments.html) |
| [robo-panda originals](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en&pool=3) | 12 | Build a bridge, detour around an obstacle, two-stop transfer, [six everyday tasks](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en&set=everyday) | [Local task definitions](../src/catalog.js) |

Public task descriptions inspired 36 instructions. We implemented the scenes, randomization and scoring independently and wrote 12 original instructions. Several instructions share a template. The suite uses no upstream training examples, demonstrations, model weights or official test splits. Scores apply only to robo-panda. [Per-task mapping, papers and assets](SOURCES.md)

<p align="center">
  <a href="https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en&amp;set=everyday"><img src="../media/readme/everyday.svg" width="100%" alt="Six everyday tasks, from packing breakfast to stocking shelves"></a>
</p>

<a id="desktop"></a>

## Use a desktop agent on Mac

<table>
  <tr>
    <td width="50%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/sim.html?lang=en&amp;practice=1&amp;task=breakfast&amp;start=1"><img src="../media/readme/drag.jpg" width="440" alt="Drag the gripper · Pack breakfast"><br><b>Drag the gripper · Pack breakfast</b></a></td>
    <td width="50%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/sim.html?lang=en&amp;practice=1&amp;task=tubes&amp;start=1&amp;panel=xyz"><img src="../media/readme/xyz.jpg" width="440" alt="XYZ jog · Load the test tube rack"><br><b>XYZ jog · Load the test tube rack</b></a></td>
  </tr>
</table>

1. Open the [lobby](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en#start-panel), choose a panel, task count and time limit, then copy the matching instructions. You can also run [48 tasks sequentially](https://vegetabledogzy.github.io/robo-panda/sim.html?lang=en&blind=1&n=48&by=agent).
2. Give a fresh desktop agent session access to the simulator window. Agents must support screenshots and left-button drags. If you have [Skydive](https://learn.chatgpt.com/docs/features/skydive) on Mac, you can use it through the desktop UI. The website makes no calls to a Skydive API.
3. Submit each task and export CSV or JSON at the end. Single-window runs support local saves under the [web protocol](BLIND.md). Use the parallel runner above for controlled comparisons.

In **Drag**, left-drag to move the end effector, use the vertical slider for height and the horizontal slider for grip. In **XYZ jog**, select an arm and a step size in millimeters, then click an axis. Both panels use wrist sliders. Practice supports switching panels. The blind run fixes one panel for the entire session.

[Drag practice](https://vegetabledogzy.github.io/robo-panda/sim.html?lang=en&practice=1&task=lift&start=1) · [XYZ practice](https://vegetabledogzy.github.io/robo-panda/sim.html?lang=en&practice=1&task=lift&start=1&panel=xyz) · [Control guide](COMPUTER_USE.md#prompt) · [Full recording](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&demo=breakfast&cut=full#watch)

### Practice with everyday objects

Practice grasping printed cartons, glazed tableware and screw-cap bottles. Choose a scene below and select **Side** for the view shown.

<table>
  <tr>
    <td width="50%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/practice/?lang=en&amp;task=breakfast"><img src="../media/readme/breakfast.jpg" width="440" alt="Pack breakfast"><br><b>Pack breakfast</b></a></td>
    <td width="50%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/practice/?lang=en&amp;task=place-setting"><img src="../media/readme/place-setting.jpg" width="440" alt="Set the table"><br><b>Set the table</b></a></td>
  </tr>
</table>

[Sort sauces](https://vegetabledogzy.github.io/robo-panda/practice/?lang=en&task=condiments) · [Stock the shelf](https://vegetabledogzy.github.io/robo-panda/practice/?lang=en&task=shelf) · [Load the rack](https://vegetabledogzy.github.io/robo-panda/practice/?lang=en&task=tubes&panel=xyz)

Open this practice page over HTTPS or localhost. The visible tabletop is about 6% wider. Arm reach, collision shapes, friction and masses stay fixed to the original simulation. Printed labels, cap grooves and liquid levels are visual details. These assets have no real-world calibration. Practice history is separate. Blind and parallel evaluation retain the pinned visuals.

### More practice scenes

<table>
  <tr>
    <td width="25%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/sim.html?lang=en&amp;practice=1&amp;task=tubes&amp;start=1"><img src="../media/tubes.jpg" width="220" alt="Insert tubes"><br><b>Insert tubes</b></a></td>
    <td width="25%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/sim.html?lang=en&amp;practice=1&amp;task=stack&amp;start=1"><img src="../media/stack.jpg" width="220" alt="Stack in order"><br><b>Stack in order</b></a></td>
    <td width="25%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/sim.html?lang=en&amp;practice=1&amp;task=swap&amp;start=1"><img src="../media/swap.jpg" width="220" alt="Swap blocks"><br><b>Swap blocks</b></a></td>
    <td width="25%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/sim.html?lang=en&amp;practice=1&amp;task=cover&amp;start=1"><img src="../media/cover.jpg" width="220" alt="Recall colors"><br><b>Recall colors</b></a></td>
  </tr>
</table>

<details>
<summary>Local hosting, native MuJoCo, development and earlier demos</summary>

- For **offline use**, download `robo-panda.html` from the lobby and double-click it. The same file is named `sim.html` in this repository. It includes MuJoCo 3.3.8 WebAssembly, Three.js and Panda models derived from [MuJoCo Menagerie](https://github.com/google-deepmind/mujoco_menagerie/tree/main/franka_emika_panda).
- To **host locally**, clone the repository or extract the [ZIP](https://github.com/vegetabledogzy/robo-panda/archive/refs/heads/main.zip). Run `python3 -m http.server 8001 --bind 127.0.0.1` in its root and open the [local lobby](http://localhost:8001/bench.html?lang=en). Parallel preview requires HTTPS or localhost.
- [Single-agent bridge](COMPUTER_USE.md#bridge) · [Native MuJoCo and MJCF export](MUJOCO.md) · [Scenes](../src/scene.js) · [Motion](../src/motion.js) · [Physics checks](PHYSICS.md). Run `python3 tools/native.py --full --export-only` to export all 48 models. The compliant controller and simplified contact geometry have not been calibrated on hardware.
- To **rebuild** with Node.js 22+, run `npm run build` to rebuild the simulator. The regression checks in `npm test` and `npm run test:extended` can use privileged state. They do not measure agent performance. Ordinary runs accept rebuilt files. Signing, verification and `--strict` require the pinned release.
- [Stack](https://vegetabledogzy.github.io/robo-panda/media/stack.mp4) · [Swap](https://vegetabledogzy.github.io/robo-panda/media/swap.mp4) · [Occlusion](https://vegetabledogzy.github.io/robo-panda/media/cover.mp4) · [Insertion](https://vegetabledogzy.github.io/robo-panda/media/tubes.mp4) · [Practice hub](https://vegetabledogzy.github.io/robo-panda/platform.html?lang=en#stack) · [Task guide](TASKS.md). These earlier videos use offline rendering and scripted controllers with known layouts.

</details>

## Citation and license

[Cite this project](../CITATION.cff) · [Copy BibTeX](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en#citation) · [Third-party notices](../NOTICE.md)

```bibtex
@software{robo_panda_2026,
  author  = {{robo-panda contributors}},
  title   = {{robo-panda}: Browser-based {MuJoCo} manipulation for blind visual evaluation},
  version = {2.2.1},
  year    = {2026},
  url     = {https://github.com/vegetabledogzy/robo-panda}
}
```

Original code and documentation are available under [Apache-2.0](../LICENSE). Follow the attribution, license and change-notice requirements when redistributing. Third-party assets and dependencies retain their own licenses.
