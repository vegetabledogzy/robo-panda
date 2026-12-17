<h1 align="center"><a href="https://vegetabledogzy.github.io/robo-panda/?lang=en"><img src="media/readme/title.svg" alt="robo-panda"></a></h1>

<h3 align="center">A Robotic Manipulation Benchmark for GUI Agents in MuJoCo</h3>

<p align="center">
  <a href="https://vegetabledogzy.github.io/robo-panda/?lang=en"><img src="media/readme/homepage.svg" alt="Project Homepage"></a>
  <a href="https://vegetabledogzy.github.io/robo-panda/sim.html?lang=en&amp;blind=1&amp;n=1&amp;by=agent"><img src="media/readme/blind.svg" alt="Blind test 48 tasks"></a>
  <a href="https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en&amp;set="><img src="media/readme/catalog.svg" alt="Practice 107 layouts"></a>
  <a href="docs/MUJOCO.md"><img src="media/readme/engine.svg" alt="Physics MuJoCo"></a>
  <a href="LICENSE"><img src="media/readme/license.svg" alt="Code Apache 2.0"></a>
</p>

<p align="center">
  <a href="https://vegetabledogzy.github.io/robo-panda/sim.html?lang=en&amp;blind=1&amp;n=1&amp;by=agent"><b>Try a blind task</b></a> &nbsp;·&nbsp;
  <a href="https://vegetabledogzy.github.io/robo-panda/workshop/service/desktop.html?lang=en">Robot hands</a> &nbsp;·&nbsp;
  <a href="#parallel">Evaluation</a> &nbsp;·&nbsp;
  <a href="evaluation/README.md">Local setup</a> &nbsp;·&nbsp;
  <a href="docs/README.md">English</a> &nbsp;·&nbsp;
  <a href="docs/README.zh-CN.md">简体中文</a> &nbsp;·&nbsp;
  <a href="#citation">Citation</a>
</p>

---

In **robo-panda**, an agent sees the same screen as a human operator. It moves the arms, turns the wrists and closes the fingers with mouse actions. MuJoCo tracks what the objects actually do, including whether a bowl stays on its plate after the hand lets go.

<table>
  <tr>
    <td width="50%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&amp;demo=breakfast#watch"><img src="media/agent/breakfast.gif" width="440" alt="Pack breakfast"><br><b>Pack breakfast</b></a> · <a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&amp;demo=breakfast&amp;cut=full#watch">Full run 1:24</a></td>
    <td width="50%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&amp;demo=bowl#watch"><img src="media/agent/bowl.gif" width="440" alt="Place the bowl"><br><b>Place the bowl</b></a> · <a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&amp;demo=bowl&amp;cut=full#watch">Full run 1:19</a></td>
  </tr>
  <tr>
    <td width="50%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&amp;demo=stack#watch"><img src="media/agent/stack.gif" width="440" alt="Stack blocks"><br><b>Stack blocks</b></a> · <a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&amp;demo=stack&amp;cut=full#watch">Full run 0:52</a></td>
    <td width="50%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&amp;demo=lift#watch"><img src="media/agent/lift.gif" width="440" alt="Lift a block"><br><b>Lift a block</b></a> · <a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&amp;demo=lift&amp;cut=full#watch">Full run 0:59</a></td>
  </tr>
</table>

*Browser practice recordings. Select a clip or watch the full run through scoring. Use a fresh agent session for blind evaluation.*

## RGB-D digital twin (dev)

[**Download the interactive dual-view demo**](https://github.com/vegetabledogzy/robo-panda/raw/refs/heads/dev/digital-twin/twin/demo/index.html) · [Synthetic RGB-D pairs and camera parameters](twin/demo/) · [方案与复现步骤](twin/README.md)

Open the downloaded HTML in a recent Chrome or Edge browser, or run `python3 twin/serve.py --lumi-demo` and visit the [local viewer](http://127.0.0.1:8765/twin/). Toggle a camera to see what it adds behind the cylinder, pick a 3D point, play the three frames, or drag the schematic gripper. The demo runs offline without hardware, Python packages, or a robot control connection.

[![Two synthetic RGB-D views reconstructed into a colored tabletop point cloud and surface](twin/demo/preview.png)](twin/README.md)

The original single-camera workbench is still available with `python3 twin/serve.py`. It supports live depth, object tracking and simulated MuJoCo grasp trials. [Local JAKA Lumi integration](twin/README.md#jaka-lumi-本地接入) uses separate, opt-in modes and requires local drivers and calibration.

## Practice across robots

[**Open the hand test ↗**](https://vegetabledogzy.github.io/robo-panda/workshop/service/desktop.html?lang=en) · [**Try the industrial workstations ↗**](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=vise-clamp,valve-turn,spring-test) · [11 practical tasks](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en&set=field) · [Browse 107 layouts](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en&set=) · [Robot models and limits](robots/README.md#developer-quick-start) · [Practice guide](workshop/README.md)

Choose a Panda or UR5e and fit a parallel gripper, Allegro Hand V3, LEAP Hand, [Unitree Dex3-1](https://vegetabledogzy.github.io/robo-panda/workshop/service/desktop.html?lang=en&hand=dex3) or [Unitree Dex5-1](https://vegetabledogzy.github.io/robo-panda/workshop/service/desktop.html?lang=en&hand=dex5). Switching hardware resets the same scene. On the [48 g sample](https://vegetabledogzy.github.io/robo-panda/workshop/service/desktop.html?lang=en), lower the left hand to 50 mm, close it, then raise it to 120 mm. Compare contact and slip with a different hand.

<p align="center">
  <a href="https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&amp;ids=gpu-insert"><img src="media/readme/assembly.webp" width="780" alt="A two-fan training card, pickup saddle and keyed motherboard slot"></a><br>
  <a href="https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&amp;ids=gpu-insert"><b>Install a graphics card</b></a> · <a href="workshop/fabrication/">Build the CAD assets</a> · <a href="workshop/fabrication/robo-panda-card-cad.zip">Download STEP</a> · <a href="workshop/textures/">Asset credits</a><br>
  <sub>Project-modeled card, connector, base and tray. Motherboard and worktop from Poly Haven (CC0). Blender Cycles render.</sub>
</p>

| Practice set | What the operator controls |
| --- | --- |
| [Serve tea and carry an uneven tray](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=cafe-pair,cafe-offset) | Grip both handles, lift over the rail and set the tray down. |
| [Remove and install a graphics card](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=gpu-remove,gpu-insert) | Open **Wrist** to align the grip. Use **Tilt** to see the edge while seating the card. |
| [Pour, wipe and fold](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=pour,wipe,fold) | Control wrist tilt, maintain contact with the surface or move the two cloth corners together. |

The [industrial subset](workshop/README.md#industrial) measures retained clamp force, valve rotation and the load and return of a spring plunger. Each fixture is driven by physical contact in MuJoCo using the same arm controls.

The **48 blind tasks** use a fixed pair of Panda arms. The **107 practice layouts** include practice versions of those tasks. Report practice scores separately with the task IDs and hardware configuration. Fixed-tool exercises keep the tool on the left arm. The [grasp measurements](robots/grasp-results.json) come from simulation only.

## Tabletop and multi-arm evaluation

[**Guided practice**](https://vegetabledogzy.github.io/robo-panda/tabletop/learn.html?lang=en)　·　[**Six household tasks**](https://vegetabledogzy.github.io/robo-panda/tabletop/?lang=en&panel=xyz)　·　[**Local and Linux tutorial**](evaluation/README.md)　·　[**中文图解**](https://vegetabledogzy.github.io/robo-panda/tabletop/guide.html?lang=zh)　·　[**中文安装教程**](evaluation/README.zh-CN.md)

| [Tabletop in Chrome](https://vegetabledogzy.github.io/robo-panda/tabletop/?lang=en&panel=xyz) | [Local MuJoCo console](evaluation/README.md#native) |
| --- | --- |
| [![Tabletop with printed packages and wrist views](tabletop/breakfast.jpg)](https://vegetabledogzy.github.io/robo-panda/tabletop/?lang=en&panel=xyz) | [![Panda and Sawyer lifting task](tabletop/arms.jpg)](evaluation/README.md#native) |
| Try different surfaces, lighting and movable groceries. | Switch between Panda, Sawyer, UR5e, IIWA or a mixed pair. |

Both use full-page screenshots and mouse actions. Run `npm run bench:tabletop -- --smoke` after the Node setup below. See the [adapter example](evaluation/example.py) for external simulation tasks. Report these runs separately from the standard 48.

<a id="parallel"></a>

## Run all 48 tasks in parallel

**One agent endpoint, 1–16 workers, one shared queue.** Each worker starts a fresh browser context, sends screenshots to the agent and takes the next task when it finishes. Four workers still produce exactly 48 first attempts per round.

<p align="center">
  <a href="https://vegetabledogzy.github.io/robo-panda/parallel.html?lang=en&amp;workers=4"><img src="media/readme/parallel.jpg" width="760" alt="Four simultaneous MuJoCo tasks in the browser preview"></a>
</p>

<p align="center">
  <a href="https://vegetabledogzy.github.io/robo-panda/parallel.html?lang=en&amp;workers=2">Preview 2 scenes</a>　·　
  <a href="https://vegetabledogzy.github.io/robo-panda/parallel.html?lang=en&amp;workers=4">Preview 4 scenes</a>　·　
  <a href="docs/PARALLEL.md#english">Full evaluation protocol</a>
</p>

The web preview is unranked. Use the runner below for a full evaluation. **Success rate** is the number of first attempts scoring 100 divided by all scheduled attempts. Failures and interruptions stay in the denominator.

<details>
<summary><b>Quick start</b> · Connect a GUI agent and run the full benchmark</summary>

Install Node.js 22+ and desktop Chrome with WebGL. The optional smoke test starts two environments without calling a model.

```sh
git clone https://github.com/vegetabledogzy/robo-panda.git
cd robo-panda
npm ci --ignore-scripts
# Optional
npm run bench -- --smoke --workers 2
```

Set `PANDA_AGENT` to your own [HTTP adapter](docs/PARALLEL.md#english). The example below runs one complete round with four workers.

```sh
PANDA_AGENT=http://127.0.0.1:8000/act npm run bench -- \
  --model my-agent --workers 4 --rounds 1 --panel drag --lang en
```

The runner sends 1440 × 900 PNGs. Keep separate histories per `session` and return one `click`, `drag`, `wait` or `done` per request. A round can generate up to 24,000 requests. Find the report under `.local/reports/<run>/report.json`.

[Setup guide](docs/README.md#parallel) · [Runner](agent/parallel.mjs) · [Action format](agent/actions.mjs)

</details>

<details>
<summary><b>Scoring and reproducibility</b> · First attempts, physical checks and signed reports</summary>

Each task has a 300-second clock and a 500-action budget. At time expiry the judge evaluates the current state. Only a first-attempt score of 100 passes. A host error invalidates a run. Report every preregistered round and compare the two panels separately.

The judge checks contacts, support, stability and required action order. To build a bridge, for example, the released beam must rest on **both** piers. For a two-stop transfer, the block must settle at the first stop before the agent picks it up again.

Local runs accept rebuilt files. For comparisons, add `--strict --model NAME` to use the [pinned evaluator](docs/PARALLEL.md#english). Signing and verification automatically enable strict mode. Independent operators can sign reports with Ed25519. Verification requires a trusted public key and a preregistered challenge. Practice videos and self-signed reports are for demonstration or self-evaluation.

[Physics checks](docs/PHYSICS.md) · [Scoring code](agent/standard.mjs) · [File hashes](agent/rules.lock.json) · [Browser check](https://github.com/vegetabledogzy/robo-panda/actions/workflows/benchmark.yml)

</details>

## Two ways to control the arms

<table>
  <tr>
    <td width="50%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/sim.html?lang=en&amp;practice=1&amp;task=breakfast&amp;start=1"><img src="media/readme/drag.jpg" width="440" alt="Drag the gripper · Pack breakfast"><br><b>Drag the gripper · Pack breakfast</b></a></td>
    <td width="50%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/sim.html?lang=en&amp;practice=1&amp;task=tubes&amp;start=1&amp;panel=xyz"><img src="media/readme/xyz.jpg" width="440" alt="XYZ jog · Load the test tube rack"><br><b>XYZ jog · Load the test tube rack</b></a></td>
  </tr>
</table>

**Drag** to move the end effector freely or **jog** along X, Y and Z in millimeter steps. Both panels include wrist cameras, rotation sliders and gripper controls. Select either screenshot to open that practice scene.

[Run on Mac](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en#start-panel) · [Use a desktop agent](docs/README.md#desktop) · [Export native MuJoCo models](docs/MUJOCO.md)

### Practice with everyday objects

Practice grasping printed cartons, glazed tableware and screw-cap bottles. Choose a scene below and select **Side** for the view shown.

<table>
  <tr>
    <td width="50%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/practice/?lang=en&amp;task=breakfast"><img src="media/readme/breakfast.jpg" width="440" alt="Pack breakfast"><br><b>Pack breakfast</b></a></td>
    <td width="50%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/practice/?lang=en&amp;task=place-setting"><img src="media/readme/place-setting.jpg" width="440" alt="Set the table"><br><b>Set the table</b></a></td>
  </tr>
</table>

[Sort sauces](https://vegetabledogzy.github.io/robo-panda/practice/?lang=en&task=condiments) · [Stock the shelf](https://vegetabledogzy.github.io/robo-panda/practice/?lang=en&task=shelf) · [Load the rack](https://vegetabledogzy.github.io/robo-panda/practice/?lang=en&task=tubes&panel=xyz)

The materials change the practice view only. Blind and parallel evaluation use the original simulator.

## Inside the task suite

<table>
  <tr>
    <td width="25%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/sim.html?lang=en&amp;practice=1&amp;task=tubes&amp;start=1"><img src="media/tubes.jpg" width="220" alt="Insert tubes"><br><b>Insert tubes</b></a></td>
    <td width="25%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/sim.html?lang=en&amp;practice=1&amp;task=stack&amp;start=1"><img src="media/stack.jpg" width="220" alt="Stack in order"><br><b>Stack in order</b></a></td>
    <td width="25%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/sim.html?lang=en&amp;practice=1&amp;task=swap&amp;start=1"><img src="media/swap.jpg" width="220" alt="Swap blocks"><br><b>Swap blocks</b></a></td>
    <td width="25%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/sim.html?lang=en&amp;practice=1&amp;task=cover&amp;start=1"><img src="media/cover.jpg" width="220" alt="Recall colors"><br><b>Recall colors</b></a></td>
  </tr>
</table>

<p align="center">
  <a href="https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en&amp;set=everyday"><img src="media/readme/everyday.svg" width="100%" alt="Six everyday tasks, from packing breakfast to stocking shelves"></a>
</p>

**48 instructions across 28 templates.** Public descriptions from [RoboDojo](https://robodojo-benchmark.com/doc/sim-tasks/), [LIBERO](https://github.com/Lifelong-Robot-Learning/LIBERO) and [robosuite](https://robosuite.ai/docs/modules/environments.html) inspired 36 instructions. We added [12 original tasks](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en&pool=3) and implemented the scenes, randomization and scoring independently. No upstream datasets, trajectories or official test splits are included.

[Browse all tasks](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en&set=) · [Task mapping and assets](docs/SOURCES.md) · [Practice videos](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en#watch)

## Extra 01 · Art desk

[![Three scanned desk objects in the MuJoCo browser simulator](extra/desk.jpg)](https://vegetabledogzy.github.io/robo-panda/extra/?lang=en)

Can a GUI agent distinguish two nearly identical crayon boxes and put both away without disturbing a toy bus? This pilot adds **four independently scored tasks** using three textured [Google Scanned Objects](https://research.google/blog/scanned-objects-by-google-research-a-dataset-of-3d-scanned-common-household-items/). Run them in a browser or use the separate parallel evaluator. Core scores still cover exactly 48 tasks.

[Open Extra](https://vegetabledogzy.github.io/robo-panda/extra/?lang=en) · [Direct agent view](https://vegetabledogzy.github.io/robo-panda/extra/run.html?lang=en&by=agent) · [Scoring, parallel runs and credits](extra/README.md)

<a id="citation"></a>

## Run locally and cite

A **single HTML file** (about 11 MB) contains MuJoCo WebAssembly, Three.js and the arm models. Download it from the [lobby](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en) and open it in a desktop browser, including on Mac. The parallel preview requires HTTPS or localhost.

[English guide](docs/README.md) · [简体中文](docs/README.zh-CN.md) · [Cite robo-panda](CITATION.cff) · [Copy BibTeX](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en#citation) · [Apache-2.0](LICENSE) · [Third-party notices](NOTICE.md) · [Robot licenses](robots/NOTICE.md)
