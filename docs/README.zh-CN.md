# robo-panda 中文指南

[观看短片 · 45 秒](https://vegetabledogzy.github.io/robo-panda/film/?play=1&lang=zh) · [精选 28 题](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=zh&set=) · [在线盲测](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh) · [近期更新](UPDATES.md) · [English](../README.md)

[![机械臂抓起水壶倒水，点击观看短片](../film/pour.jpg)](https://vegetabledogzy.github.io/robo-panda/film/?play=1&lang=zh)

*封面取自倒水演示第 7.59 秒，用 Blender 离线渲染。[实时操作](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=zh&ids=pour) · [拖动对比四组实时渲染截图](https://vegetabledogzy.github.io/robo-panda/compare/?lang=zh) · [渲染方法](film/)*

短片保留录制时的旧界面。新版倒水从桌面抓壶开始，按目标范围判分。

| [微量分液](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=zh&ids=pipette) | [装入显卡](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=zh&ids=gpu-insert) | [传送带分拣](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=zh&ids=sorter) |
| :--- | :--- | :--- |
| [![微量分液](../media/tasks/pipette.webp)](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=zh&ids=pipette) | [![装入显卡](../media/tasks/gpu-insert.webp)](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=zh&ids=gpu-insert) | [![传送带分拣](../media/tasks/sorter.webp)](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=zh&ids=sorter) |

[精选 28 题](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=zh) · 图片为动作示意，点击进入实时练习。

[八项新挑战](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=zh&pool=challenge) · [归档 87 题](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=zh&set=archive) · [操作与计分](../workshop/README.md#challenges)

## 先试一次倒水

在[练习页](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=zh&ids=pour)顶部选择机械臂和手型，抓起桌上的水壶，靠近目标杯，再转动手腕。切到侧视，观察水位并提前收腕。要求半杯时，水面约在可用高度的四成到六成之间就可以。要求倒满时可以留少量空间。还要等水流停止，并控制洒出的水量。[查看计分依据](../workshop/volume.mjs)

练习中可以换手，切换后从本题初始布局重来。盲测在选题时确定设备，整组保持不变。右上角的「重置」保留设备和已经提交的成绩，报告会记录重置次数。

[可选设备的全题库测评](../workshop/README.md#visual-1)支持按任务、场景或技能选题。点「复制给 Agent」后，在新会话里粘贴任务说明和链接。最后一题交卷后导出 CSV。下文介绍历史固定题组及扩展环境，请把它们的成绩分开汇报。

## Agent 练习实录

| [▶ 微量分液 · 0:38](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh&demo=pipette#watch) | [▶ 停机清障 · 0:26](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh&demo=jam#watch) | [▶ 沿线巡检 · 0:19](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh&demo=probe#watch) | [▶ 记忆按键 · 0:31](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh&demo=recall#watch) |
| :--- | :--- | :--- | :--- |
| [![微量分液](../media/agent/pipette.jpg)](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh&demo=pipette#watch) | [![停机清障](../media/agent/jam.jpg)](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh&demo=jam#watch) | [![沿线巡检](../media/agent/probe.jpg)](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh&demo=probe#watch) | [![记忆按键](../media/agent/recall.jpg)](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh&demo=recall#watch) |

四次练习共 [247 次点击](../media/agent/takes/)。MuJoCo 按原顺序回放，加上特写和实时读数，剪短了等待。成绩仅供练习参考。[复现方法](../tools/reels/)

## 固定题组与扩展环境

[并行跑完整 48 题](#parallel) · [四路体验](https://vegetabledogzy.github.io/robo-panda/parallel.html?lang=zh&workers=4) · [引用](../CITATION.cff)

[**网页图解**](https://vegetabledogzy.github.io/robo-panda/tabletop/guide.html?lang=zh) · [日常桌面 6 题](https://vegetabledogzy.github.io/robo-panda/tabletop/?lang=zh&panel=xyz) · [本地和 Linux 测评、换机械臂、接入外部任务](../evaluation/README.zh-CN.md)

固定 48 题使用 Franka Panda。Agent 只看截图，用鼠标左键拖动末端，MuJoCo 根据接触和运动状态判定任务结果。

仿真引擎和双臂模型都在一个约 11 MB 的 HTML 文件里。在 Mac 上打开浏览器就能试，不用安装 Python 或 MuJoCo。

**[Extra 01 · 手工桌](https://vegetabledogzy.github.io/robo-panda/extra/?lang=zh)** 单独提供四题，使用 Google Scanned Objects 的两盒蜡笔和一辆玩具校车，考察近似包装辨识、顺序、换位和多物体收纳。每题 300 秒，首试单独计分，原 48 题保持不变。[直达盲测](https://vegetabledogzy.github.io/robo-panda/extra/run.html?lang=zh&by=agent) · [并行运行、判定与模型许可](../extra/README.md)

| 你想做什么 | 从哪里开始 | 会得到什么 |
| --- | --- | --- |
| 先试一题 | [拖动末端](https://vegetabledogzy.github.io/robo-panda/sim.html?lang=zh&blind=1&n=1&by=agent) · [XYZ 点动](https://vegetabledogzy.github.io/robo-panda/sim.html?lang=zh&blind=1&n=1&by=agent&panel=xyz) | 随机任务、交卷判定和本地报告 |
| 同屏看多个场景 | [开 2 路](https://vegetabledogzy.github.io/robo-panda/parallel.html?lang=zh&workers=2) · [开 4 路](https://vegetabledogzy.github.io/robo-panda/parallel.html?lang=zh&workers=4) | 每路一道不同的题，放大后操作。仅供体验 |
| **用自己的 GUI Agent 测完整套基准** | [并行评测](#parallel) · [HTTP 接口与验签](PARALLEL.md) | 1–16 路自动调度，完整覆盖 48 题，汇总首试成功率和各组成绩 |

<a id="parallel"></a>

## 用 4 路浏览器并行评测全部 48 题

接入一个能处理并发请求的视觉 Agent 服务后，评测程序先打乱 48 题，再同时启动 4 个独立环境。哪一路先交卷，哪一路就领取下一题。每题使用全新的浏览器上下文和会话 ID。**4 路共享同一份任务清单，一轮共 48 次首试。**

<p align="center">
  <a href="https://vegetabledogzy.github.io/robo-panda/parallel.html?lang=zh&amp;workers=4"><img src="../media/readme/parallel.jpg" width="760" alt="四个独立的 MuJoCo 仿真窗口"></a>
</p>

*网页并行体验，每路一道独立的题。正式跑完整套基准请使用下方命令。*

### 1. 安装依赖

准备 Node.js 22+、桌面 Chrome 和 WebGL。下面的双路自检不调用模型，验证加载、截图、鼠标点击和交卷。两题都未完成是预期结果。

```sh
git clone https://github.com/vegetabledogzy/robo-panda.git
cd robo-panda
npm ci --ignore-scripts
# 可选，检查双路运行
npm run bench -- --smoke --workers 2
```

### 2. 接入 Agent，运行一轮

将 `PANDA_AGENT` 指向自己的 HTTP 适配器。请替换下面的示例地址。默认只需 `PANDA_AGENT=http://127.0.0.1:8000/act npm run bench` 即可跑两路。`--model` 是报告标签，默认值为 `local`。

```sh
PANDA_AGENT=http://127.0.0.1:8000/act npm run bench -- \
  --model my-agent --workers 4 --rounds 1 --panel drag --lang zh
```

| 每一步 | 接口约定 |
| --- | --- |
| 评测程序发送 | HTTP POST，包含 `session`、`frame`、`width`、`height` 和 Base64 编码的 `png`。截图为 1440 × 900 |
| Agent 返回 | 一次只返回一个 JSON 动作，如 `{"type":"drag","x":600,"y":400,"toX":650,"toY":420}`。可选 `click`、`drag`、`wait`、`done` |
| 隔离要求 | 按 `session` 区分上下文。模型只看截图，不能访问 DOM、物体坐标、仿真参数、历史题目或裁判 |

`--workers` 可设为 1–16，`--rounds` 可设为 1–100。用 `--panel xyz` 切换点动，或用 `--lang en` 切换英文。建议从 2 路起测，观察帧率和推理延迟。仿真在各浏览器页面运行，模型服务可另行使用 GPU 批量推理。每轮最多发出 24,000 次模型请求。

### 3. 读取成绩

结果保存在 `.local/reports/<run>/`。`plan.json` 记录预排任务，逐题 JSON 记录动作和截图摘要，`report.json` 包含整轮结果。查看 `summary.pass`、`summary.total`、`summary.percent` 和 `summary.bySuite`。

**首试成功率 = 首次尝试得到 100 分的题数 ÷（48 × 预先约定的轮数）**。例如，跑 3 轮就要计入 144 次首试。增加并发数只改变调度，不能增加重试机会。

- 每题限时 **300 秒**，最多 **500 次操作**。到时按当时的物理状态自动交卷。部分分只用于诊断。
- 暂停、复位、读档、提前退出、非法动作、耗尽动作次数和 Agent 请求错误均按失败计入。宿主出错时整组无效，不能签名。
- 需要固定版本对比时，加上 `--strict --model 模型名`。[固定协议 `robo-panda-parallel-1`](PARALLEL.md) 使用 [2.2.1 裁判](PHYSICS.md) 和[文件哈希校验](../agent/rules.lock.json)。公开比较时，由独立评测方控制机器、登记场次、保管 Ed25519 私钥并签发报告。自行签名仅供自测。
- 报告中请注明提交号、模型和提示版本、面板、语言、并发数、硬件、时延及通过数和总题数。不同轮次重新生成布局，拖动和点动分开比较。

[评测程序](../agent/parallel.mjs) · [任务调度与统计](../agent/standard.mjs) · [允许的鼠标动作](../agent/actions.mjs) · [双路浏览器交互验证](https://github.com/vegetabledogzy/robo-panda/actions/runs/49545079974)

## 这套基准具体测什么

同样是把物体放到指定位置，**早餐备餐**要求把牛奶、果汁放进篮子并留下布丁，**双墩架桥**要求松手后两座桥墩都承重，**两站接力**还要确认中途确实松开、放稳并重新夹取。裁判会检查接触、支撑、稳定性和任务要求的动作顺序。

<table>
  <tr>
    <td align="center"><a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh&amp;demo=stack#watch"><img src="../media/agent/stack.gif" width="384" alt="双块堆叠"><br><b>双块堆叠</b></a> · <a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh&amp;demo=stack&amp;cut=full#watch">全程 0:52</a></td>
    <td align="center"><a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh&amp;demo=lift#watch"><img src="../media/agent/lift.gif" width="384" alt="单块提起"><br><b>单块提起</b></a> · <a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh&amp;demo=lift&amp;cut=full#watch">全程 0:59</a></td>
  </tr>
</table>

| 任务组 | 指令数 | 代表任务 | 设计来源 |
| --- | ---: | --- | --- |
| [RoboDojo Lite](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=zh&pool=0) | 10 | 试管入架、推 T 对位、遮挡记忆 | [RoboDojo 任务目录](https://robodojo-benchmark.com/doc/sim-tasks/) |
| [LIBERO Lite](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=zh&pool=1) | 22 | 按空间关系取碗、指定物品入篮、双杯配盘 | [LIBERO 目标与分组](https://github.com/Lifelong-Robot-Learning/LIBERO) |
| [robosuite Lite](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=zh&pool=2) | 4 | 单块提起、双块堆叠、双臂端盘、双格分拣 | [robosuite 环境](https://robosuite.ai/docs/modules/environments.html) |
| [robo-panda 原创](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=zh&pool=3) | 12 | 双墩架桥、绕障推送、两站接力、[六项日常操作](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=zh&set=everyday) | [本站任务定义](../src/catalog.js) |

前 36 条指令参考公开任务描述。我们独立设计了场景、随机化和评分规则，另编写了 12 条原创指令。部分指令共享操作模板。项目未使用上游训练集、演示轨迹、模型权重或官方测试划分，成绩仅适用于 robo-panda。[逐题来源、论文与资产清单](SOURCES.md)

<p align="center">
  <a href="https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=zh&amp;set=everyday"><img src="../media/readme/everyday.svg" width="100%" alt="六个日常任务"></a>
</p>

<a id="desktop"></a>

## 在 Mac 上交给桌面 Agent

<table>
  <tr>
    <td width="50%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/sim.html?lang=zh&amp;practice=1&amp;task=breakfast&amp;start=1"><img src="../media/readme/drag.jpg" width="440" alt="拖动末端 · 早餐备餐"><br><b>拖动末端 · 早餐备餐</b></a></td>
    <td width="50%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/sim.html?lang=zh&amp;practice=1&amp;task=tubes&amp;start=1&amp;panel=xyz"><img src="../media/readme/xyz.jpg" width="440" alt="XYZ 点动 · 试管入架"><br><b>XYZ 点动 · 试管入架</b></a></td>
  </tr>
</table>

1. 打开[盲测大厅](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh#start-panel)，选好面板、题量和时限，复制对应的盲测指令。也可直接进入[单窗口 48 题](https://vegetabledogzy.github.io/robo-panda/sim.html?lang=zh&blind=1&n=48&by=agent)。
2. 在新会话里让支持截图和左键拖动的 Agent 操作当前仿真窗口。已开通 [Skydive](https://learn.chatgpt.com/docs/features/skydive) 的用户可通过 Mac 桌面交互使用。网页不调用 Skydive API。
3. Agent 逐题提交，结束后导出本地 CSV 或 JSON。单窗口自测允许保存退出，遵循[网页盲测协议](BLIND.md)。做全套对比实验时使用上方并行评测程序。

使用**拖动模式**时，按住左键拖动末端，竖条控制升降，横条控制夹爪。使用 **XYZ 点动模式**时，选择手臂和毫米步长，再点对应轴向。两种模式都用滑条转腕。练习时可切换面板，盲测时整组固定。

[拖动练习](https://vegetabledogzy.github.io/robo-panda/sim.html?lang=zh&practice=1&task=lift&start=1) · [XYZ 练习](https://vegetabledogzy.github.io/robo-panda/sim.html?lang=zh&practice=1&task=lift&start=1&panel=xyz) · [操作与提示词](COMPUTER_USE.md#prompt) · [完整录像](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh&demo=breakfast&cut=full#watch)

### 日用品材质练习

在相同的三个视角下，练习抓取带印刷包装的食品、带釉的餐具和旋盖调料瓶。点击下图进入对应任务，选「侧视」可看到图中的角度。

<table>
  <tr>
    <td width="50%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/practice/?lang=zh&amp;task=breakfast"><img src="../media/readme/breakfast.jpg" width="440" alt="早餐备餐"><br><b>早餐备餐</b></a></td>
    <td width="50%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/practice/?lang=zh&amp;task=place-setting"><img src="../media/readme/place-setting.jpg" width="440" alt="摆好餐具"><br><b>摆好餐具</b></a></td>
  </tr>
</table>

[调料归位](https://vegetabledogzy.github.io/robo-panda/practice/?lang=zh&task=condiments) · [罐头陈列](https://vegetabledogzy.github.io/robo-panda/practice/?lang=zh&task=shelf) · [试管入架](https://vegetabledogzy.github.io/robo-panda/practice/?lang=zh&task=tubes&panel=xyz)

本练习页面复用原版仿真，通过 HTTPS 或 localhost 加载。木纹桌面外沿扩大约 6%，可达范围、碰撞体、摩擦和质量沿用原值。印刷、瓶盖纹路和液面是渲染细节，未用真机数据标定。练习记录单独保存。正式盲测和并行评测仍使用锁定的原版画面。

### 更多练习场景

<table>
  <tr>
    <td width="25%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/sim.html?lang=zh&amp;practice=1&amp;task=tubes&amp;start=1"><img src="../media/tubes.jpg" width="220" alt="试管入架"><br><b>试管入架</b></a></td>
    <td width="25%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/sim.html?lang=zh&amp;practice=1&amp;task=stack&amp;start=1"><img src="../media/stack.jpg" width="220" alt="三色堆叠"><br><b>三色堆叠</b></a></td>
    <td width="25%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/sim.html?lang=zh&amp;practice=1&amp;task=swap&amp;start=1"><img src="../media/swap.jpg" width="220" alt="交换方块"><br><b>交换方块</b></a></td>
    <td width="25%" align="center"><a href="https://vegetabledogzy.github.io/robo-panda/sim.html?lang=zh&amp;practice=1&amp;task=cover&amp;start=1"><img src="../media/cover.jpg" width="220" alt="遮挡记忆"><br><b>遮挡记忆</b></a></td>
  </tr>
</table>

<details>
<summary>本地部署、原生 MuJoCo、开发与演示</summary>

- **单文件运行**　在大厅点击离线下载，双击 `robo-panda.html` 即可运行。仓库中的同一文件叫 `sim.html`。它内置 MuJoCo 3.3.8 WebAssembly、Three.js 和基于 [MuJoCo Menagerie](https://github.com/google-deepmind/mujoco_menagerie/tree/main/franka_emika_panda) 的 Panda 模型。
- **本地网站**　[下载完整仓库](https://github.com/vegetabledogzy/robo-panda/archive/refs/heads/main.zip) 并解压，或使用上面的克隆目录。在根目录执行 `python3 -m http.server 8001 --bind 127.0.0.1`，访问 [localhost 大厅](http://localhost:8001/bench.html?lang=zh)。并行体验需要 HTTPS 或 localhost。
- **模型与控制**　[单路截图与鼠标接口](COMPUTER_USE.md#bridge) · [导出 48 个原生 MJCF](MUJOCO.md) · [场景](../src/scene.js) · [控制](../src/motion.js) · [物理判据](PHYSICS.md)。简化碰撞体与柔性伺服尚未经过真机标定。
- **开发**　用 Node.js 22+ 执行 `npm run build` 重建仿真文件。`npm test` 与 `npm run test:extended` 用于回归检查。参考控制器可读取内部状态，不能作为视觉 Agent 的成绩。普通试跑可使用重新构建的仿真。仅在启用 `--strict`、指定挑战编号、签名或验签时校验固定版本。
- **早期脚本演示**　[三色堆叠](https://vegetabledogzy.github.io/robo-panda/media/stack.mp4) · [交换方块](https://vegetabledogzy.github.io/robo-panda/media/swap.mp4) · [遮挡记忆](https://vegetabledogzy.github.io/robo-panda/media/cover.mp4) · [试管入架](https://vegetabledogzy.github.io/robo-panda/media/tubes.mp4) · [四关练习区](https://vegetabledogzy.github.io/robo-panda/platform.html?lang=zh#stack) · [任务说明](TASKS.md)。这些离线渲染视频使用已知布局，供理解任务流程。

</details>

## 引用与许可

[引用本项目](../CITATION.cff) · [复制 BibTeX](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh#citation) · [第三方许可](../NOTICE.md)

```bibtex
@software{robo_panda_2026,
  author  = {{robo-panda contributors}},
  title   = {{robo-panda}: Browser-based {MuJoCo} manipulation for blind visual evaluation},
  version = {2.2.1},
  year    = {2026},
  url     = {https://github.com/vegetabledogzy/robo-panda}
}
```

原创代码与文档采用 [Apache-2.0](../LICENSE)。研究和商业使用均可按许可进行。再分发时请保留适用的署名、许可和修改声明。模型及第三方组件保留各自许可，详见 [NOTICE.md](../NOTICE.md)。
