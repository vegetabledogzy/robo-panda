# 给 GUI Agent 的机械臂测评入门

[English](README.md) · [网页图解](https://vegetabledogzy.github.io/robo-panda/tabletop/guide.html?lang=zh) · [回到项目](../README.md)

**[先练一次抓取](https://vegetabledogzy.github.io/robo-panda/tabletop/learn.html?lang=zh)**。跟着高亮按钮夹起红色积木，练习不限时、不计分。第一次加载约 11 MB，无需账号或安装。熟悉后进入[日常桌面 6 题](https://vegetabledogzy.github.io/robo-panda/tabletop/?lang=zh&panel=xyz)，每题 5 分钟。正式测评请用新会话，只发下方盲测链接和指令。

[![双臂、任务目标、指尖小窗和 XYZ 面板的真实操作截图](../tabletop/breakfast-zh.jpg)](https://vegetabledogzy.github.io/robo-panda/tabletop/?lang=zh&panel=xyz)

## 第一次怎么夹

1. 看右上角的任务目标，选靠近目标的左臂或右臂。切到「俯视」，先确认要搬哪件和要放到哪里。物体可能被机械臂挡住。
2. 保持夹爪张开。先用 50 或 10 毫米步长靠近，再用 5 或 1 毫米对准。俯视下 X+ 向下，Y+ 向右，Z+ 抬高。对照指尖小窗，把目标放在两指之间。
3. 切到「侧视」，用 Z− 降到物体两侧，点「夹紧」。先抬一点，确认物体也跟着抬起。如果只有手在动，先松开，再调整高度和方向。
4. 抬过盘沿再平移。降低、张开、抬手，等物体放稳后提交。新桌面的周边食品也会被碰倒。若用[拖动面板](https://vegetabledogzy.github.io/robo-panda/tabletop/?lang=zh&panel=drag)，拖主画面平移、拖竖条升降、向右拖开合条夹紧。

## 按用途选入口

| 要做什么 | 直接打开 | 自动测评命令 |
| --- | --- | --- |
| 已发布的标准 48 题 | [单题盲测](https://vegetabledogzy.github.io/robo-panda/sim.html?lang=zh&blind=1&n=1&by=agent) | `npm run bench` |
| 扫描素材手工桌，4 题 | [手工桌](https://vegetabledogzy.github.io/robo-panda/extra/run.html?lang=zh&by=agent) | `npm run bench:extra` |
| 日常桌面，6 题 | [直接交给 Agent](https://vegetabledogzy.github.io/robo-panda/tabletop/?lang=zh&panel=xyz&by=agent) | `npm run bench:tabletop -- --lang zh --panel xyz` |
| 换机械臂或接外部任务 | [本地安装](#native)后打开终端打印的网址 | `python -m evaluation --agent --lang zh` |

网页里 `by=agent` 只是标记操作者。使用能自己操作浏览器的 Agent 时，新开会话，只给盲测链接和下面这句话。不要把教程、示范、源码或任务清单送进去。

> 根据屏幕里的目标完成操作。只看截图，用鼠标左键点击、拖动或等待。完成后提交。不要读取代码、网络、DOM、浏览器存储或仿真状态。

## 在 Mac 或 Linux 上批量评测

准备 Git、Node.js 22 以上和桌面版 Google Chrome。Linux 可以无桌面运行，Chrome 会在后台画出整个网页。精简系统跑中文场次时先装中文字体，Ubuntu 下用 `sudo apt-get install -y fonts-noto-cjk`。

```sh
git clone https://github.com/vegetabledogzy/robo-panda.git
cd robo-panda
npm ci --ignore-scripts
npm run bench:tabletop -- --smoke --lang zh --panel xyz
```

看到六条 `graded false` 和 0% 就说明试跑正常。程序只点动一下就交卷，故意不解题。标准 48 题也可以用 `npm run bench -- --smoke --workers 2` 试跑。只想本地手动使用原网页，可以在仓库根目录执行 `python3 -m http.server 8080 --bind 127.0.0.1`，打开 [本地桌面](http://127.0.0.1:8080/tabletop/?lang=zh&panel=xyz)。

### 接自己的模型

在另一个终端进入仓库，执行 `python3 -m evaluation.mouse_demo` 就有一个最小测试接口。它只做拖动、等待、提交。换模型时，替换[示例里的动作选择](mouse_demo.py)或把地址改成自己的 HTTP 服务。回到第一个终端，任选一条评测命令。

```sh
export PANDA_AGENT=http://127.0.0.1:8787/act
npm run bench:tabletop -- --model my-agent --rounds 1 --lang zh --panel xyz
npm run bench:extra -- --lang zh --workers 2
npm run bench -- --model my-agent --workers 4 --rounds 1 --lang zh
```

每个 HTTP POST 只有 `session`、从零开始的 `frame`、`width`、`height` 和 `png`。图片是 1440 × 900 **整页截图**的 Base64，不带前缀。按 session 隔离记忆。以左上角为坐标原点，每次仅返回一个 JSON 对象，以下四行是四种独立的回复。

```jsonl
{"type":"click","x":1040,"y":450}
{"type":"drag","x":500,"y":420,"toX":560,"toY":470}
{"type":"wait","ms":500}
{"type":"done"}
```

坐标为画面内的整数，等待 100 至 5000 毫秒。按自己的截图决定位置。程序不会把对象坐标、任务编号、接触力、分数或可调用的运动接口发给 Agent。请在独立的客户端运行模型，避免它同时拥有评测主机的文件和浏览器权限。

<a id="native"></a>

## 换机械臂，仍在网页上操作

原生仿真使用本机 Python，操作者看浏览器。手动使用不需要 Node。推荐 Python 3.11。在仓库根目录执行以下命令，Mac 跳过标注为 Linux 的两行。

```sh
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install -r evaluation/requirements.txt
# 仅无桌面的 Ubuntu / Debian
sudo apt-get update && sudo apt-get install -y libosmesa6 libgl1 libglib2.0-0 fonts-noto-cjk
export MUJOCO_GL=osmesa
python -m evaluation --lang zh
```

启动后打开 [本机操作台](http://127.0.0.1:8765/)。若在远端 Linux 上运行，从自己电脑执行 `ssh -L 8765:127.0.0.1:8765 user@server`，把 user 和 server 换成登录信息，再打开同一个网址。默认只监听本机。提交后这局结束，运行下一条命令即可换场景。

![混合双臂的真实浏览器截图](../tabletop/arms.jpg)

下列命令各自启动一局。主视角下 X+ 朝近处，Y+ 向右，Z+ 抬起。旋转用 Rx、Ry、Rz。点上方相机按钮切换视图，方向保持不变。双臂分别保留开合状态。两边都夹稳后选「同步」，再点 Z+ 一起抬起。逐步仿真在两次输入间暂停，点「等待物体停稳」才推进空闲物理步。HTTP 的 wait 只等待真实时间。

```sh
python -m evaluation --robot UR5e --lang zh
python -m evaluation --robot IIWA --lang zh
python -m evaluation --robot Sawyer --lang zh
python -m evaluation --task TwoArmLift --robot Panda+Sawyer --lang zh
python -m evaluation --suite fetch --lang zh
python -m evaluation --suite metaworld --lang zh
```

自动化时沿用上面的 Node、Chrome 和 `PANDA_AGENT`。试跑不需要启动模型。新开 Linux 终端后记得重新激活虚拟环境和设置 `MUJOCO_GL=osmesa`。

```sh
python -m evaluation --task TwoArmLift --smoke
python -m evaluation --agent --robot Panda --metric grasp --physics varied --episodes 3 --seed 7 --lang zh
```

## 怎么读结果

- 标准、手工桌、日常桌面、原生操作台依次写入 `.local/reports/`、`.local/extra-reports/`、`.local/tabletop/`、`.local/evaluation/`。打开终端打印的 `report.json`。四组分别报告，不能合并为原版 48 题成绩。
- 日常桌面每轮六个独立浏览器会话，每题 300 秒、最多 500 次鼠标指令。100 分算通过。保护物的位移超过 20 毫米或向上方向余弦低于 0.95 会失败。中断或模型错误仍计入计划题数。手动网页可导出 CSV 或 JSON。
- 原生操作台默认 `--metric final` 按提交或环境终止时的成功标志计分。`any` 看是否曾成功，`return` 看累计奖励。没有成功标志的任务只报告奖励。`--steps` 是控制步上限，一次点击可能推进多步，环境自己的时限优先。自动化另限 300 秒、500 次操作。只有完整有效场次可比较，`--smoke` 和主机报错的结果无效。
- `grasp` 仅用于 robosuite Lift。在 20 Hz 控制采样点，两侧指垫法向力都超过 0.01 N，方块相对初始位置升高至少 5 厘米，连续保持 0.5 仿真秒且提交时仍满足。MuJoCo 以 2 毫秒积分。可选 `varied` 对质量和惯量同比缩放，对物体及指垫的滑动摩擦另行缩放，两组因子均从 0.8 到 1.2 取样。报告记录种子、参数、最高抬升和最长持握。没有焊接吸附，没有连接真机，未做实物标定。

## 增加一个 benchmark

1. 已注册的 Gymnasium 任务可以直接使用。例如 `python -m evaluation --suite gym --task Pendulum-v1 --metric return --goal '保持摆杆直立'`。需要导入注册包时加 `--register 包名`。默认面板支持有限区间 Box 和 Discrete，需支持 RGB 渲染。
2. 其他仿真器参考 [可运行的 Fetch 插件](example.py) 和 [接口](api.py)。实现接收 Episode 的工厂、相机画面、控制映射、单步判分和清理。用 `python -m evaluation --suite evaluation.example:Reach --task FetchReach-v4 --lang zh` 试跑。自定义任务用 `--goal` 写清屏幕目标。只加载可信的本地模块。
3. 接 LIBERO、ManiSkill、Isaac Lab 或专有套件时，需要各自的环境、素材、动作转换和官方成功条件。可以在独立进程跑上游环境，让工厂返回连接它的对象。不要把状态向量拼进截图。标明套件版本、机器人、任务、外观、控制预算和计分方式，未经官方协议验证的 GUI 结果单列。

场景设计参考 [RoboDojo 论文图 3 和第 4 节](https://arxiv.org/html/2607.04434v1)，采用日用品、不同桌面、杂物和观察视角。桌面图案和包装由本项目绘制。原生相机使用 [robosuite](https://robosuite.ai/)、[Gymnasium Robotics](https://robotics.farama.org/) 和 [Meta-World](https://metaworld.farama.org/) 自带场景。没有复制 RoboDojo 资源或复现其官方排名。
