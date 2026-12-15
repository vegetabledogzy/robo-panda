# robo-panda

**简体中文** · [English](README.en.md)

## Robotic Tasks for Computer Use Agents

robo-panda 是基于 MuJoCo 的网页机械臂操作评测平台。点击动图查看操作片段，或选择「全程」查看完整练习和验收结果。

<table>
  <tr>
    <td align="center"><a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh&amp;demo=breakfast#watch"><img src="media/agent/breakfast.gif" width="384" alt="双臂备早餐"><br><b>双臂备早餐</b></a> · <a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh&amp;demo=breakfast&amp;cut=full#watch">全程 1:24</a></td>
    <td align="center"><a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh&amp;demo=bowl#watch"><img src="media/agent/bowl.gif" width="384" alt="黑碗上盘"><br><b>黑碗上盘</b></a> · <a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh&amp;demo=bowl&amp;cut=full#watch">全程 1:19</a></td>
  </tr>
  <tr>
    <td align="center"><a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh&amp;demo=stack#watch"><img src="media/agent/stack.gif" width="384" alt="双块堆叠"><br><b>双块堆叠</b></a> · <a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh&amp;demo=stack&amp;cut=full#watch">全程 0:52</a></td>
    <td align="center"><a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh&amp;demo=lift#watch"><img src="media/agent/lift.gif" width="384" alt="单块提起"><br><b>单块提起</b></a> · <a href="https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh&amp;demo=lift&amp;cut=full#watch">全程 0:59</a></td>
  </tr>
</table>

以上是 MuJoCo 仿真练习录像。正式盲测请另开新会话，只给 Agent 测试链接和通用指令。

**[Agent 单题盲测 →](https://vegetabledogzy.github.io/robo-panda/sim.html#lang=zh&blind=1&n=1&by=agent)**　·　[自己试一题](https://vegetabledogzy.github.io/robo-panda/sim.html#lang=zh&blind=1&n=1&by=human)　·　[盲测大厅](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh)　·　[练习与演示](https://vegetabledogzy.github.io/robo-panda/platform.html?lang=zh#stack)

在 robo-panda 里，Agent 可以**按住鼠标左键，直接拖动机械臂末端**。在画面中拖动控制平移，用竖条升降，用横条开合夹爪。夹住、抬起、搬运、松手，全程由 MuJoCo 模拟接触与摩擦。人和 Agent 用同一套控件，按同一套规则计分。

**[拖动练习](https://vegetabledogzy.github.io/robo-panda/sim.html?lang=zh&practice=1&task=lift&start=1) · [XYZ 点动练习](https://vegetabledogzy.github.io/robo-panda/sim.html?lang=zh&practice=1&task=lift&start=1&panel=xyz) · [XYZ 单题盲测](https://vegetabledogzy.github.io/robo-panda/sim.html?lang=zh&blind=1&n=1&by=agent&panel=xyz)**

练习中可以在左上角切换面板，手臂保持当前目标。点动时先选手臂，再选 1、5、10 或 50 mm，每点一次只沿一个工作台坐标轴移动。俯视时 X+ 向下，Y+ 向右，Z+ 抬起。两套面板的偏航、俯仰、滚转都用原来的滑条。点动面板还可以直接点击张开和夹紧。

盲测在大厅选定移动方式，整组固定。原链接默认使用拖动。大厅会根据所选面板生成 Agent 指令。两种面板的成绩请分开报告，详见[盲测协议](docs/BLIND.md)。

| 轻量运行 | 纯视觉操作 | 盲测 |
| --- | --- | --- |
| 约 11 MB 单文件，Mac 浏览器打开就能用，无需安装 Python、MuJoCo 或配置服务器 | 传入截图，返回点击、拖动与等待。可用支持鼠标拖动的 Computer Use Agent | 48 条指令、28 种模板。每题重新抽样，交卷后在本机导出成绩 |

### 在 Mac 上交给 Skydive

1. 打开[大厅](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh)，选择 Computer Use Agent，点击「复制盲测指令」。
2. 开始盲测，让仿真窗口保持在前台。在已开通 [Skydive](https://learn.chatgpt.com/docs/features/skydive) 的 Mac 版 ChatGPT 中粘贴指令。也可以交给其他支持看屏和左键拖动的 Agent。
3. 让它看图操作，逐题提交。最后比较首试通过率、用时和动作数。

这是通过桌面画面和鼠标进行的交互。网页不调用 Skydive API，也不收取模型密钥。需要本地运行时，可在大厅下载单文件，双击打开即可。要离线保留完整大厅和视频，请解压 [ZIP](https://github.com/vegetabledogzy/robo-panda/archive/refs/heads/main.zip) 并打开 `bench.html`。

下方指令适用于默认拖动面板。使用 XYZ 点动时，请复制大厅中对应的指令。

> 仅操作当前 robo-panda 仿真窗口。只看画面和任务目标，用鼠标左键拖动机械臂末端，点击或拖动控件，等待物件稳定。禁止访问源码、DOM、网络、终端、调试工具和历史记录，不暂停、不复位、不刷新、不重开。完成后提交本题，直到看到最终报告。

### 并行盲测

[网页并行体验](https://vegetabledogzy.github.io/robo-panda/parallel.html?lang=zh)可同时打开 2 或 4 个不同任务。每路独立操作，支持拖动和 XYZ 点动。使用 HTTPS 或 localhost 打开并行页，普通单题仍可离线双击。

[批量评测与成绩验证](docs/PARALLEL.md)支持 1–16 路 Chrome。每轮 48 题各一次，按计划题数算首试成功率。需要 Node.js 22+ 和桌面 Chrome。

```sh
npm ci --ignore-scripts
npm run bench -- --smoke --workers 2
# 将地址替换为自己的视觉 Agent 适配器
PANDA_AGENT=http://127.0.0.1:8000/act npm run bench -- --workers 2 --model my-agent
```

### 评测与复现

[跨套件 4 题](https://vegetabledogzy.github.io/robo-panda/sim.html#lang=zh&blind=1&n=4) · [完整 48 题](https://vegetabledogzy.github.io/robo-panda/sim.html#lang=zh&blind=1&n=48) · [协议与统计口径](docs/BLIND.md)

**[任务库](https://vegetabledogzy.github.io/robo-panda/tasks.html)** · [数据与来源](docs/SOURCES.md) · [物理检查](docs/PHYSICS.md) · [导出 48 份 MJCF](docs/MUJOCO.md) · [引用本仓库](CITATION.cff) · [复制 BibTeX](https://vegetabledogzy.github.io/robo-panda/bench.html#citation)

- 通过盲测链接直接进入。抽题时才生成新场景，操作中只展示当前目标与控件，整组结束后导出 CSV 或 JSON。
- 出题人可分享配置链接。同一链接每次重新抽样。正式评估请使用新的视觉会话，避免给操作者看练习资料。
- 仅需离线盲测时，可下载 ZIP 后打开 **bench.html**。单独保留 **sim.html** 可直接开一组三题。

- 顶栏支持暂停、复位本题、保存退出与提前交卷。复位保留总用时和动作，首试记 0 分，重试另列。保存后从同一浏览器的大厅继续。对比实验请记录中断与复位情况。

## 任务与数据来源

| 任务组 | 指令数 | 来源 |
| --- | ---: | --- |
| RoboDojo Lite | 10 | [公开任务目录](https://robodojo-benchmark.com/doc/sim-tasks/) · [论文](https://arxiv.org/abs/2607.04434) |
| LIBERO Lite | 22 | [公开目标与分组](https://github.com/Lifelong-Robot-Learning/LIBERO/blob/master/libero/libero/benchmark/libero_suite_task_map.py) · [论文](https://arxiv.org/abs/2306.03310) |
| robosuite Lite | 4 | [环境定义](https://robosuite.ai/docs/modules/environments.html) · [论文](https://arxiv.org/abs/2009.12293) |
| robo-panda 原创 | 12 | [窄门推送、绕障推送、横竖转位、双墩架桥、按键后上台、两站接力](https://vegetabledogzy.github.io/robo-panda/tasks.html?pool=3) · [六项日常操作](https://vegetabledogzy.github.io/robo-panda/tasks.html?set=everyday) |

公开任务描述用于设计参考。项目独立实现布局和判分，未使用上述基准的训练样本、轨迹、权重或官方测试集。实际分发的第三方资产包括 [Menagerie Panda](https://github.com/google-deepmind/mujoco_menagerie/tree/main/franka_emika_panda) 派生模型与 67 个网格、MuJoCo 3.3.8 WebAssembly 和 Three.js 0.151.3。分数仅适用于本站协议 panda-blind-2。请勿与官方分数或旧版协议直接合并。

<details>
<summary>展开练习区与视频演示（含先验，请在测评结束后查看）</summary>


**[四关演示区](https://vegetabledogzy.github.io/robo-panda/platform.html#stack)** · [下载完整 ZIP](https://github.com/vegetabledogzy/robo-panda/archive/refs/heads/main.zip) · [四关操作与评分](docs/TASKS.md) · [连接原生 MuJoCo](docs/MUJOCO.md) · [让 Agent 接手](docs/COMPUTER_USE.md#prompt)

[![robo-panda 四关演示预览](media/preview.gif)](https://vegetabledogzy.github.io/robo-panda/platform.html#stack)

## 视频与练习

| 任务 | 演示视频 | 打开对应场景 |
| --- | --- | --- |
| 三色堆叠 | [10.6 秒 · MP4](https://vegetabledogzy.github.io/robo-panda/media/stack.mp4) | [逐层堆叠](https://vegetabledogzy.github.io/robo-panda/sim.html?task=stack) |
| 交换方块 | [19.4 秒 · MP4](https://vegetabledogzy.github.io/robo-panda/media/swap.mp4) | [空垫交换与按键确认](https://vegetabledogzy.github.io/robo-panda/sim.html?task=swap) |
| 遮挡记忆 | [25.3 秒 · MP4](https://vegetabledogzy.github.io/robo-panda/media/cover.mp4) | [盖杯与揭杯](https://vegetabledogzy.github.io/robo-panda/sim.html?task=cover) |
| 试管入架 | [13.5 秒 · MP4](https://vegetabledogzy.github.io/robo-panda/media/tubes.mp4) | [直立插孔](https://vegetabledogzy.github.io/robo-panda/sim.html?task=tubes) |

此折叠区的四段视频沿用原项目 Panda Dojo 的素材，使用标准布局与脚本控制器生成，包含位置先验。每段都按物理轨迹离线渲染并加速，视角、灯光和字幕与操作页略有不同。它们用来说明任务流程，不能用作纯视觉 Agent 的成绩。

## 练习模式

1. 在线打开 [任务大厅](https://vegetabledogzy.github.io/robo-panda/platform.html#stack)，或解压后在浏览器打开 **bench.html**，点击「非盲测练习区」。选任务、难度和布局，点「进入仿真」。也可用 **sim.html?practice=1** 打开练习工作台，在顶部切换 48 项任务。网页已内置 MuJoCo 3.3.8 WebAssembly、Three.js 和 Panda 模型，启动后可离线运行。无需安装 Python 或 Node.js。
2. 先选「标准」和「俯视」。用左键布置物件，或点「随机布置」。点「开始练习」后，物件布局锁定，使用左上角所选的面板控制夹爪。
3. 在默认拖动面板中，在主画面空白处按住左键拖动，平移当前夹爪。竖条控制升降，开合条向右夹紧、向左张开。用「侧视」看高度，用「指尖俯视」对中心。
4. 完成后张开两爪、抬高，左爪回绿色圆环，右爪回蓝色圆环。等物件停稳，点「结束并验收」再点「确认结束」。

任务大厅的「Agent 指令」会生成当前关卡的中文提示词。复制后把仿真窗口交给支持截图与拖动的 Agent。

GitHub 的文件预览不会运行仿真。若浏览器限制本地文件，可在解压目录执行下面的命令，再打开 [本机页面](http://127.0.0.1:8000/)。

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

## 四个原有演示任务

| 任务 | 目标 | 主要难点 |
| --- | --- | --- |
| 01 三色堆叠 · `stack` | 底块留在原位，按指定色序叠三层 | 高度与层间对齐 |
| 02 交换方块 · `swap` | 借一个空垫交换红蓝方块，每次搬完按一次黄钮 | 时序、按下与释放 |
| 03 遮挡记忆 · `cover` | 从左到右盖杯，再按红、绿、蓝揭杯 | 记忆位置、避免碰动色块 |
| 04 试管入架 · `tubes` | 抓住彩色管帽，三支直立插入不同孔位 | 小间隙对准、松开后稳定 |

三个难度分别是标准、物理扰动和未知手感。可以分享 [试管入架任务页](https://vegetabledogzy.github.io/robo-panda/platform.html#tubes) 或直接打开 [随机遮挡记忆练习](https://vegetabledogzy.github.io/robo-panda/sim.html?task=cover&level=3&shuffle=1&start=1)。

</details>

## 按用途选择入口

| 想做什么 | 从这里开始 |
| --- | --- |
| 用现有的桌面 Agent 玩一局 | 使用 [无解题提示的盲测说明](docs/BLIND.md)，只授权当前仿真窗口 |
| 把自己的视觉模型接到鼠标上 | [截图与鼠标接口](docs/COMPUTER_USE.md#bridge) · [接口源码](agent/bridge.mjs) |
| 用 Python 读取双臂、改控制器 | [原生 MuJoCo 教程](docs/MUJOCO.md) · [导出脚本](tools/native.py) |
| 改任务和评分 | [场景](src/scene.js) · [末端控制](src/motion.js) · [评分](src/judge.js) · [绘制](src/display.js) · [鼠标输入](src/input.js) |

## 维护与边界

- 要离线使用全部页面，请保留 index.html、bench.html、tasks.html、src 文件夹、platform.html、media 文件夹和 sim.html。只使用仿真时保留 `sim.html` 即可。修改源码时保留完整仓库。使用 Node.js 22 以上版本运行 `npm run build`，从已有网页提取依赖并重新生成网页和四个 XML。依赖哈希见 [assets.lock.json](tools/assets.lock.json)。
- `npm test` 包含构建一致性、物理参考动作、输入事件和动作校验。另运行 `npm run test:extended` 验证其余 44 项的标准轨迹和必要条件反例。参考动作可读取物体状态，只用于回归测试。请单独统计纯视觉 Agent 的表现。
- [models](models) 保存最初四个标准布局的原生 MJCF。使用 `python3 tools/native.py --full --export-only` 可生成全部 48 个。请先按教程导出网格，并使用模型内的 home 关键帧初始化。
- 本项目只控制本地仿真，未包含实机驱动、远程桌面连接或模型密钥。接触与摩擦由 MuJoCo 求解，夹爪柔性伺服和简化碰撞体有模型误差，尚未做真机标定。盲测为本地自评，无法阻止具备客户端权限的人改分。

## 引用与许可

请在 GitHub 使用 [CITATION.cff](CITATION.cff)，或[点击复制 BibTeX](https://vegetabledogzy.github.io/robo-panda/bench.html#citation)。报告评测结果时请同时给出提交号、协议、题量、限时和中断数。参考上游工作时请另外引用相应论文。

```bibtex
@software{robo_panda_2026,
  author  = {{robo-panda contributors}},
  title   = {{robo-panda}: Browser-based {MuJoCo} manipulation for blind visual evaluation},
  version = {2.2.1},
  year    = {2026},
  url     = {https://github.com/vegetabledogzy/robo-panda}
}
```

原创代码与文档采用 [Apache-2.0](LICENSE)。研究和商业使用均可按许可进行。再分发时请保留适用的署名、许可和修改声明。模型及第三方组件保留各自许可，详见 [NOTICE.md](NOTICE.md)。
