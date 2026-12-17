<p align="center">
  <a href="https://vegetabledogzy.github.io/robo-panda/?lang=en"><img src="media/readme/title.svg" width="276" alt="robo-panda"></a>
</p>

<p align="center"><strong>Can a computer-use agent control a pair of robot arms with a mouse?</strong><br>
107 manipulation tasks in the browser, with contact and motion simulated in MuJoCo.</p>

<p align="center">
  <a href="https://vegetabledogzy.github.io/robo-panda/film/?play=1"><b>▶ Film · 0:45</b></a> &nbsp; · &nbsp;
  <a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en">Blind test</a> &nbsp; · &nbsp;
  <a href="https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en&amp;set=">Task library</a> &nbsp; · &nbsp;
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

## What's new

- **Dec 17, 2026** &nbsp; [Drag across four matched views](https://vegetabledogzy.github.io/robo-panda/compare/?lang=en) to inspect new reflections, shadow edges and glass materials. Blind trials keep their original lighting.
- **Dec 2026** &nbsp; [Reset](https://github.com/vegetabledogzy/robo-panda/commit/83ff40a7eb04eabf7d952d78ac777815e9393430) restores the current layout and keeps the selected hand. Reports track resets separately.
- **Dec 2026** &nbsp; [Six pouring tasks](https://vegetabledogzy.github.io/robo-panda/workshop/service/desktop.html?lang=en&mode=pour&blind=0) now start with the vessel on the table. Grasp it, pour by eye and stop near the requested level.

## Try the same task with a different hand

Start with a [Panda and parallel gripper](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=pour&robot=panda&hand=parallel). Pick up the pitcher by its handle. Switch to the side camera, tilt the wrist, then watch the water settle. Repeat with [three fingers](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=pour&robot=panda&hand=dex3). Where do you need to grip to keep the pitcher from slipping?

In practice, use **Arm** and **Hand** in the top bar to switch between Panda and UR5e, or between parallel jaws, Allegro V3, LEAP Hand, Dex3-1 and Dex5-1. Switching restarts the current task. For blind runs, select the hardware before launch. [Models and limitations](robots/README.md) · [Grasp measurements](robots/grasp-results.json)

| [Pack breakfast](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&demo=breakfast&cut=full#watch) | [Place a bowl](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&demo=bowl&cut=full#watch) |
| :--- | :--- |
| [![Breakfast packing in the browser](media/agent/breakfast.jpg)](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&demo=breakfast&cut=full#watch) | [![A black bowl over a plate in the browser](media/agent/bowl.jpg)](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&demo=bowl&cut=full#watch) |
| [▶ Full practice run · 1:24](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&demo=breakfast&cut=full#watch) | [▶ Full practice run · 1:19](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&demo=bowl&cut=full#watch) |

These recordings show the browser interface through submission. Watch [stacking · 0:52](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&demo=stack&cut=full#watch) or [lifting · 0:59](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=en&demo=lift&cut=full#watch) for shorter runs.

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
