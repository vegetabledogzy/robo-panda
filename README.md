<p align="center">
  <a href="https://vegetabledogzy.github.io/robo-panda/?lang=en"><img src="media/readme/title.svg" width="276" alt="robo-panda"></a>
</p>

<p align="center"><strong>Can a computer-use agent control a pair of robot arms with a mouse?</strong><br>
28 manipulation tasks in the browser, from dispensing microliters to diagnosing a faulty circuit.</p>

<p align="center">
  <a href="https://vegetabledogzy.github.io/robo-panda/film/?play=1"><b>▶ Film · 0:45</b></a> &nbsp; · &nbsp;
  <a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en">Blind test</a> &nbsp; · &nbsp;
  <a href="https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en&amp;set=">Task library</a> &nbsp; · &nbsp;
  <a href="#agent-practice-replays">Replays</a> &nbsp; · &nbsp;
  <a href="#parallel">Evaluation</a> &nbsp; · &nbsp;
  <a href="docs/UPDATES.md">Updates</a> &nbsp; · &nbsp;
  <a href="docs/README.zh-CN.md">中文</a>
</p>

<a href="https://vegetabledogzy.github.io/robo-panda/film/?play=1"><img src="film/pour.jpg" width="100%" alt="Play the 45-second robo-panda film. A Panda arm tilts a pitcher, pouring a thin stream into a glass on an oak worktop."></a>

<p align="center">
  <a href="https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&amp;ids=pour"><strong>Try this pour</strong></a> &nbsp; · &nbsp;
  <a href="https://vegetabledogzy.github.io/robo-panda/compare/?lang=en">Compare the browser renders</a> &nbsp; · &nbsp;
  <a href="docs/film/">Rebuild the cover</a><br>
  <sub>Cover · The pouring demo at 7.59 s, rendered offline in Blender Cycles.</sub>
</p>

| [Dose a well plate](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=pipette) | [Install a graphics card](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=gpu-insert) | [Sort moving parcels](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=sorter) |
| :--- | :--- | :--- |
| [![Dose a well plate](media/tasks/pipette.webp)](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=pipette) | [![Install a graphics card](media/tasks/gpu-insert.webp)](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=gpu-insert) | [![Sort moving parcels](media/tasks/sorter.webp)](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=sorter) |

<p align="center"><a href="https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en">Explore the 28 tasks →</a><br><sub>Action illustrations. Select an image to practice in the simulator.</sub></p>

## What's new

- **Dec 17, 2026** &nbsp; [Eight new challenges](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en&pool=challenge) join 20 returning tasks. [Archived tasks](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en&set=archive) remain playable. [Simulation and scoring](workshop/README.md#challenges)
- **Dec 17, 2026** &nbsp; [Explore the illustrated library](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en). Worktops now show their base texture from the first frame. [Rendering notes](docs/UPDATES.md)
- **Dec 2026** &nbsp; [Reset](https://github.com/vegetabledogzy/robo-panda/commit/83ff40a7eb04eabf7d952d78ac777815e9393430) keeps the layout and hand. Reports track retries separately.
- **Dec 2026** &nbsp; [Six pouring tasks](https://vegetabledogzy.github.io/robo-panda/workshop/service/desktop.html?lang=en&mode=pour&blind=0) start with the pitcher on the table. Grasp it and pour by eye.

## Try a different hand

Pour with [parallel jaws](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=pour&robot=panda&hand=parallel), then [three fingers](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=pour&robot=panda&hand=dex3). Switch **Arm** or **Hand** in the practice toolbar to restart with different hardware. For blind tests, choose both before launch.

[Available models](robots/README.md) · [Grasp measurements](robots/grasp-results.json)

## Agent practice replays

| [▶ Dose three wells · 0:38](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&demo=pipette#watch) | [▶ Clear a jam · 0:26](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&demo=jam#watch) | [▶ Trace a path · 0:19](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&demo=probe#watch) | [▶ Recall five keys · 0:31](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&demo=recall#watch) |
| :--- | :--- | :--- | :--- |
| [![Dose three wells](media/agent/pipette.jpg)](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&demo=pipette#watch) | [![Clear a jam](media/agent/jam.jpg)](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&demo=jam#watch) | [![Trace a path](media/agent/probe.jpg)](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&demo=probe#watch) | [![Recall five keys](media/agent/recall.jpg)](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&demo=recall#watch) |

MuJoCo replays all [247 button presses](media/agent/takes/) from four browser practice runs. Close-ups show tool contact and live readings. The edits shorten idle time. [Verify the runs](tools/reels/)

## What counts as success?

The agent sees a task description and the controls on screen. The simulator checks what happens after the action. A gripper can reach the right pixels and still lose the object when the wrist turns.

| Try a scene | What the evaluator checks |
| --- | --- |
| [Pour water](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=pour) | The vessel was lifted, the fill level falls within a band, spillage stays limited and the stream stops. |
| [Carry an uneven tray](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=cafe-offset) | Both hands grasp the handles and carry the loaded tray over the rail to its destination. |
| [Clamp a workpiece](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=vise-clamp) | After the arm withdraws, each jaw must hold at least 5 N for half a second. |
| [Install a graphics card](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=gpu-insert) | The card seats in the keyed slot and stays there after release. |

[![Two-fan training card with pickup block and matching slot](media/readme/assembly.webp)](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=gpu-insert)

<sub>Assembly fixture · Cycles render from project CAD and Poly Haven assets. <a href="workshop/fabrication/">Build the parts</a> · <a href="workshop/fabrication/robo-panda-card-cad.zip">STEP files</a> · <a href="workshop/textures/">Asset credits</a></sub>

<a id="parallel"></a>

## Evaluate an agent

**In a browser**, [choose tasks](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en&set=) or [draw a random set](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en#start-panel). Use **Copy for Agent** in a fresh session. The agent judges the scene by eye. Download the CSV after the last submission.

**From a terminal**, use Node.js 22 or newer. Preview the six pouring trials without a model or browser.

```sh
git clone https://github.com/vegetabledogzy/robo-panda.git
cd robo-panda
npm ci --ignore-scripts
npm run bench:workshop -- --plan --skill fluid --robot ur5e --hand dex3 --lang en
```

With Chrome installed and a [screenshot endpoint](workshop/README.md#visual-1) running, remove `--plan` to evaluate the same selection.

```sh
PANDA_AGENT=http://127.0.0.1:9000/act npm run bench:workshop -- \
  --skill fluid --robot ur5e --hand dex3 --lang en --workers 2
```

Each task gets a fresh browser context. The endpoint receives a PNG, frame dimensions and session identifiers. It returns one mouse action, wait or submission per frame. Find the JSON and CSV reports in `.local/workshop/<run>/`. Report the protocol, revision, task IDs, language, arm, hand, resets and number passed out of all scheduled trials.

<details>
<summary><strong>Other protocols, local deployments and earlier results</strong></summary>

Keep results from these protocols separate from the configurable `visual-1` runs above.

- **Pinned core.** The [fixed 48-task protocol](docs/PARALLEL.md#english) uses paired Panda arms. [Preview four scenes](https://vegetabledogzy.github.io/robo-panda/parallel.html?lang=en&workers=4) or run `npm run bench -- --smoke --workers 2` locally. See the [English guide](docs/README.md#parallel) for strict mode, signing and verification.
- **Tabletop.** [Six household tasks](https://vegetabledogzy.github.io/robo-panda/tabletop/?lang=en&panel=xyz) · [Local and Linux setup](evaluation/README.md) · [External task adapter](evaluation/example.py)
- **Art desk.** [Four tasks with scanned objects](https://vegetabledogzy.github.io/robo-panda/extra/?lang=en) · [Independent scoring and data licenses](extra/README.md)
- **Workshop.** [Industrial fixtures](workshop/README.md#industrial) · [Eleven practical tasks](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en&set=field) · [Offline practice](workshop/README.md) · [Try a hand](https://vegetabledogzy.github.io/robo-panda/workshop/service/desktop.html?lang=en)

</details>

<a id="citation"></a>

## Cite and reproduce

[Citation](CITATION.cff) · [BibTeX](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en#citation) · [Physics](docs/PHYSICS.md) · [MuJoCo build](docs/MUJOCO.md) · [Task origins](docs/SOURCES.md) · [Release notes](docs/UPDATES.md)

The simulations approximate contact, fluid transfer and cloth behavior. Hardware calibration and real-world transfer remain open questions. The [code license](LICENSE), [third-party notices](NOTICE.md) and [robot licenses](robots/NOTICE.md) cover different parts of the project.
