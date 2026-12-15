# Extra 01 · Art desk

[Start now](https://vegetabledogzy.github.io/robo-panda/extra/run.html?lang=en) · [Choose controls](https://vegetabledogzy.github.io/robo-panda/extra/?lang=en) · [Agent view](https://vegetabledogzy.github.io/robo-panda/extra/run.html?lang=en&by=agent) · [中文入口](https://vegetabledogzy.github.io/robo-panda/extra/?lang=zh) · [Core 48](../README.md)

**Pilot protocol `robo-panda-extra-1`, judge `extra-1.0`.** Four original manipulation goals share a desk and three scanned objects. Report Extra separately. Its layouts, on-screen goals and scores never enter the core 48-task denominator.

![The art desk in the browser simulator](desk.jpg)

## Evaluate a GUI agent

Give a fresh agent the direct view, screenshots and mouse controls only. Keep the catalog, examples, source, storage, report and physics state out of its context. The agent may drag, adjust the wrist and gripper, change between the three existing views and submit. Use the XYZ panel in a separate run. The agent link labels the operator and does not connect a model by itself.

| Episode | What changes | Required outcome |
| --- | --- | --- |
| Pick the edition | Package identity, position and target side | Lift the requested box and leave the other box and bus in place. |
| Pack in order | First package and assignment of left and right trays | Settle each box in its assigned tray before lifting the next. Leave the bus in place. |
| Exchange boxes | Which package starts on each side | Swap the boxes between the outside trays. Keep the bus in place. Either sequence is valid. |
| Clear the desk | Package order and target sides | Park the bus in the middle, then file both boxes in the requested order. |

One browser run draws each goal once, in random order. Each gets 300 active seconds. Submit early or let the timer grade the final state. First-attempt success is binary. Reset zeros that first attempt and logs any retry separately. Pause, restore and early termination are recorded. Only compare complete, uninterrupted runs with the same language, controls, budget and evaluator version. A browser export is self-reported and unsigned. Never pool it with signed core results. Report passes and attempts per goal over multiple fresh runs. Keep an interrupted or failed session in the audit trail.

### Parallel computer use evaluation

Use the same [screenshot and mouse agent API](../agent/actions.mjs) as the standard runner. From the repository root, with Node 22+, desktop Chrome and the project dependencies installed, run

```sh
PANDA_AGENT=http://127.0.0.1:8787/act npm run bench:extra
```

Replace the example URL with your agent endpoint. For Chinese runs on minimal Linux images, install a CJK font such as `fonts-noto-cjk` before starting Chrome. Each round schedules four independent, randomly shuffled browser contexts, one per goal. Workers share the queue. Your endpoint receives a session ID, frame index, viewport dimensions and a base64 PNG. Return a single validated click, drag, wait or done action. No ground truth or task ID goes to the endpoint. Use 1–16 workers and 1–100 rounds, with a fixed ceiling of 500 actions and 300 seconds per episode.

The default is one round with two workers, English instructions and drag controls. Local runs accept rebuilt files and record `strict: false` and `revision: null`. Add `-- --strict --model my-agent --workers 4 --rounds 5` to the command above to compare five rounds on the [pinned revision](revision.sha256). You can also test the setup without a model using `npm run bench:extra -- --smoke`. Actual runs write a private plan, traces, file revision and per-goal counts under `.local/extra-reports/`. Interrupted episodes, invalid actions, exhausted budgets and agent errors count as failures. A host error invalidates the run. Report the revision, rounds, model, language, panel, concurrency and denominators. This pilot uses fresh layouts. Its local reports are unsigned. Run from a trusted checkout and do not accept participant-edited results.

### What the judge checks

- The original two-arm MuJoCo engine runs at a 2 ms timestep. The referee samples every 10 steps. It requires both fingers of one gripper, no table or prop contact during pickup and a height gain over 4 mm. Dragging a box on the desk alone cannot pass.
- The object must be upright (vertical cosine above 0.99), supported by upward loaded contact with its assigned tray, with bottom height within 2 mm of the 6 mm floor. The projected box must fit inside the 122 × 108 mm opening, allowing 0.8 mm for numerical contact tolerance.
- Release and settle for 0.5 simulated seconds. Linear speed must stay below 11 mm/s and angular speed below 0.17 rad/s. All three items must be stable and clear of the robot at submission. In ordered tasks a premature pickup fails even if the final arrangement is correct.
- A protected item moving more than 8 mm or rotating more than 15° at any sample fails the attempt, even if subsequently restored. Physics errors fail closed.
- Geometry is scanned. Dynamics use box proxies and estimated masses of 110, 108 and 52 g respectively, varied by the simulator's density factor. The toy is one rigid prop with fixed wheels. Trays are fixed. Friction, drag gain, layout and camera vary. No measured real-world transfer or model success rate is claimed.

For local use, serve the repository root on localhost and open `/extra/`. The browser loads `sim.html` and the scans in parallel. The single-file core download still works independently. Extra loads three compressed models (516,592 bytes) only in the extension. No external asset server or API key is needed at runtime.

## Scans and credits

Google LLC, 2020. [Google Scanned Objects](https://research.google/blog/scanned-objects-by-google-research-a-dataset-of-3d-scanned-common-household-items/), Downs et al., ICRA 2022, [paper](https://arxiv.org/abs/2204.11918). Original materials carry [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [Kubric distribution](https://storage.googleapis.com/kubric-public/assets/GSO/GSO.json) labels each of these three packages **CC BY-SA 4.0**. Our adapted meshes, their textures and the desk preview are distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Keep attribution, this license and change notices with adaptations. Third-party marks belong to their respective owners. No endorsement is implied.

| Local asset | Kubric source archive | Triangles |
| --- | --- | ---: |
| [classic.glb.gz](models/classic.glb.gz) | [Crayola_Crayons_24_count](https://storage.googleapis.com/kubric-public/assets/GSO/Crayola_Crayons_24_count.tar.gz) | 7,562 |
| [wash.glb.gz](models/wash.glb.gz) | [Crayola_Crayons_Washable_24_crayons](https://storage.googleapis.com/kubric-public/assets/GSO/Crayola_Crayons_Washable_24_crayons.tar.gz) | 7,522 |
| [bus.glb.gz](models/bus.glb.gz) | [SCHOOL_BUS](https://storage.googleapis.com/kubric-public/assets/GSO/SCHOOL_BUS.tar.gz) | 9,300 |

We centered the OBJ meshes in metres, rounded coordinates to 0.01 mm, kept the original faces, converted texture coordinates, compressed the images to JPEG up to 768 px and packaged them as gzipped GLB. Source URLs and archive SHA-256 values are embedded in each GLB. Original project code is [Apache-2.0](../LICENSE). See [other components](../NOTICE.md).

## 中文说明

手工桌是单独计分的扩展盲测。四题共享三件扫描模型，分别考察辨认相近包装、按序收纳、交换托盘和连续整理。每题限时 300 秒，只计首试。复位后首试记零，重试单列。暂停、读档、提前交卷都会留下记录。请将完整连续场次与中断场次分开统计。精简版 Linux 环境运行中文场次前，请先安装中文字体（例如 `fonts-noto-cjk`）。[直接开始](https://vegetabledogzy.github.io/robo-panda/extra/run.html?lang=zh)即可进入第一题。并行试跑只需设置 `PANDA_AGENT` 后执行 `npm run bench:extra`。需要对比固定版本时，加上 `-- --strict --model 模型名`。报告未签名，请使用可信主机运行。

允许模型读取屏幕并操作鼠标。请让它直接进入盲测页，不提供任务表、坐标、演示或物理状态。抓起时须脱离支撑面并升高超过 4 毫米，放下后须完全进入指定托盘，保持直立，松手并停稳 0.5 仿真秒。受保护物品移动超过 8 毫米或偏转超过 15 度即失败。碰撞体按外形尺寸简化，质量与摩擦为仿真参数。该场景用于验证视觉与操作能力，尚未做真机迁移验证。
