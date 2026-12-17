# robo-panda · Workshop

[项目主页](https://vegetabledogzy.github.io/robo-panda/?lang=zh)　[工业三题](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=zh&ids=vise-clamp,valve-turn,spring-test)　[11 个实际操作](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=zh&set=field)　[精选 28 题](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=zh&set=)

<a id="challenges"></a>
## 八项新挑战 · Practice 5.5

[精选 28 题](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=zh)保留 20 项旧任务，另加[八项新挑战](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=zh&pool=challenge)。[归档 87 题](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=zh&set=archive)保留原链接和计分规则。重置保留布局。表中高度指左臂工具尖端距台面的距离。

| 任务 | 关键判据 |
| --- | --- |
| [微量分液](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=zh&ids=pipette) | S 吸取高度 31–49 mm，孔口排液高度 46–64 mm，距孔心 ≤11 mm。A1、B2、A3 分别为 10、20、30 μL，余孔空。枪头容量 30 μL，结束时排空。 |
| [传送带分拣](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=zh&ids=sorter) | 5 件随机排列。橙色件中心距白线 ≤23 mm 时点按，灰色件不按。按键高度 28–40 mm，每次抬过 65 mm。 |
| [电路板排障](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=zh&ids=diagnosis) | 探针在每个测点中心 10 mm 内、高 28–36 mm 停留 0.3 秒，记录瞬时读数，隔离唯一低于 1 V 的通道。 |
| [辅助递送](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=zh&ids=handover) | 35 mm 处吸取。接收盘中心 57 mm 内、高度低于 80 mm 时需处于 READY 且速度 ≤40 mm/s。放下时速度 ≤5 mm/s。 |
| [盲按记忆盘](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=zh&ids=recall) | 隐藏随机数字后按 1–5，每次抬过 65 mm。误触空键或顺序错误均失败。 |
| [精密槽道巡检](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=zh&ids=probe) | 在 S 落针，逐段通过 4 段槽道。水平偏差 ≤3 mm，垂直高度 35 ± 2.5 mm，抵达 E 后撤针。 |
| [联锁清障](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=zh&ids=jam) | 触碰 STOP，待转速归零。将卡件移至 OUT，抬过 85 mm 后触碰 RUN 并撤离。 |
| [三层换垛](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=zh&ids=hanoi) | 借 B 将 A 移到 C，7 次内完成。盘厚 20 mm，座高 15 mm。禁止大压小。 |

磁吸任务要求磁头距中心 ≤8 mm，贴近物面后吸取，抬过 100 mm 才能平移。除记忆盘和分拣外，结束时工具需高于 85 mm。误操作会锁定失败，重置后可重试。练习显示部分进度，只有 100 分算通过。

**Simulation scope.** MuJoCo advances the arms. The new fixtures use geometric tests on the measured tip at 2 ms intervals. The left tool uses a fixed mount. Magnetic payloads follow the tip kinematically. Dye volume, voltage, belt motion and receiver signals are simulated state. These exercises evaluate perception, decisions and tool positioning. They do not validate real liquid handling, electrical work, industrial safety or human contact. See [judge](instruments.mjs), [rendering](fixtures.mjs) and [controller tests](check-challenges.mjs).

练习组 `field` 选了十一种操作。前三题分别测夹紧、转阀和弹簧回弹。倒水看体积和洒出量，擦拭看接触覆盖，折布看释放后的对齐程度。样品抽屉要控制关合速度，定位键和显卡要对准插槽，密封胶要连续，偏载托盘要保持平衡。点击动作或场景可以在完整题库里找题。

<a id="industrial"></a>
## 工业三题 · Industrial workstations

[选题与分享](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=zh&set=industrial) · [Run in English](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=en&ids=vise-clamp,valve-turn,spring-test)

可以在任务库先选机械臂和手型，再开始盲测或练习。俯视看对齐，侧视看高度。每点一步等机械臂停住，受阻时先退回。出现「已达到目标」再提交。换设备后需要重新找接触位置。

| 任务 | 可以从这里开始 | 如何判定 |
| --- | --- | --- |
| [台钳](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=zh&ids=vise-clamp) | 合爪，下降 40 mm，向右分步推上端球头。夹紧后向左撤开，再抬起。 | 丝杆转过 31°，工件不歪，松手后两侧各保持至少 5 N 达 0.5 秒。单侧峰值超过 160 N 需重置。 |
| [手阀](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=zh&ids=valve-turn) | 向右 40 mm，下降 40 mm，夹住横柄。展开腕部，偏航分两次转到 45°、90°。松爪再抬起。 | 两指接触下累计有效转角超过约 62°，夹力不超过 85 N。放手后阀角稳定在 82–90° 至少 0.5 秒。 |
| [弹簧](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=zh&ids=spring-test) | 合爪，向右 40 mm，下降 40 mm。接触后减小步长，观察压力。保压完成后抬起。 | 在 11–19 mm 行程内稳定保持 14–22 N 达 0.4 秒。抬起后回到零位 0.5 mm 以内并稳定 0.5 秒。峰值超过 30 N 或压过 25 mm 需重置。 |

Start with the left Panda and parallel jaws. Use the top camera to center and the side camera to check height. Push the vise knob with closed fingers and withdraw. Grip both sides of the valve handle and advance Yaw in two steps, then open and lift. Press the plunger in 2 mm increments, watch the hold timer and lift to verify rebound. Submit only after the fixture has settled.

用 `--set industrial` 可单独汇报这三题。CSV 和 JSON 记录 `peakForceN`（台钳取较大单侧夹力、阀门取手指法向力之和、弹簧取向下法向分量）、`fault` 以及各题的 `clampN`、`travelMm`、`valveDeg`、`strokeMm`、`holdMs`。行程和保压时间对弹簧取最大值。定位键六个布局另增加了四角间隙和槽底承力判定，比较历史结果时请保留版本号。

The 2 ms MuJoCo model uses an ideal 8 mm/rev lead constraint with friction, a passive limited hinge and a damped 1200 N/m spring. Contact loads are simulation estimates. Collision envelopes, inertia and losses are approximations. These parameters and task limits have not been calibrated against hardware. The [models](industry.mjs), [rendering](machinery.mjs) and [asset sources](textures/README.md) are separate. No commands are sent to a robot.

## 切换设备

在练习页顶部选择机械臂和末端。换设备会把本题恢复到初始布局，已提交题目仍保留使用的设备名称。需要先熟悉手指时，可以打开[试件练习](https://vegetabledogzy.github.io/robo-panda/workshop/service/desktop.html?lang=zh)。[模型、限位、测评和扩展说明](../robots/README.md)。

## 两分钟上手

选左臂、右臂或双臂。画面内拖动可以平移，点 X、Y、Z 可以按步长移动。40 mm 适合长距离移动，2 mm 和 0.5 mm 也会降低拖动灵敏度。双臂模式保持左右目标的相对距离，遇到阻挡时实际位置可能有偏差。展开「高度、腕部和夹爪」可以转腕。超过评分阈值后仍能松开、夹紧或回撤。到达行程边界会提示反向移动。点胶等固定工具连接在法兰上，松开手指不会卸下工具。

1. 在任务库里点一个动作或场景。比如选「柔性操作」可以看到六种衣物和布料，再选「工厂」就只剩无尘布。点「练习」单独做一道。
2. 先选机械臂和手型，再点「练习」或「盲测」。可以按当前筛选启动一组，也可以跨场景按顺序勾选。点「复制给 Agent」分享目标题组、顺序和设备选择。盲测中设备保持不变。
3. 在画面中拖动机械臂。倒水时先抓起桌上的水壶，移到杯子旁，用滚转控制倾斜。观察水面，接近目标就往回转。擦拭时先降低高度到擦垫接触桌面，再来回拖动。折叠时两臂已经夹住近侧两角，先抬起，再向远端送。看完示范，点「自己试试」从初始状态开始。
4. 盲测和练习都可以点右上角的「重置」恢复当前题的初始布局。设备和已提交成绩保持不变，重置次数单独记录。完成后点「提交本题」，自动进入下一题。练习中可随时「看结果」或「继续」。盲测在最后一题提交后显示结果。查看逐题表，点「复制汇报」或「下载 CSV」。结果留在浏览器中。

## 受阻后怎么继续

[装入显卡](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=zh&ids=gpu-insert) 和 [取出显卡](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=zh&ids=gpu-remove) 都可以切到侧视。观察两指的黑色垫片，让它们对准显卡顶部的夹块。夹稳再提起，确认已入槽再松开。

**试手**　[三指 Dex3-1](https://vegetabledogzy.github.io/robo-panda/workshop/service/desktop.html?lang=zh&hand=dex3) · [五指 Dex5-1](https://vegetabledogzy.github.io/robo-panda/workshop/service/desktop.html?lang=zh&hand=dex5)。选择机械臂和末端后，先用同一个 48 克试件试抓。可逐指操作，详见[模型、限位和仿真记录](../robots/README.md)。

**精细对位**　在画面左上点「腕部」。小窗跟随实际手腕，双臂模式同时显示两边。正看可以对齐指尖，夹住后点「斜看」能看到夹爪下方。点 ↗ 放大，点 ↙ 返回。小窗内拖动沿桌面移动，转腕后拖动方向会跟着画面变化。选择双臂时拖动仍控制双臂。十字只表示指尖中心，不吸附目标。

[下载四件 STEP 模型](fabrication/robo-panda-card-cad.zip) · [生成和渲染脚本](fabrication/) · [材质和模型来源](textures/README.md)

The **Wrist** button opens a live inset for the selected arm. Both arms get an inset in paired mode. Use **Tilt** to look past the fingers and **↗** to enlarge the feed. Dragging moves the selected arm or pair in the table plane. The crosshair marks the tool axis. These are virtual orthographic cameras derived from measured MuJoCo tool poses.

网页练习和 Linux 测评直接使用已打包的模型，不需要安装 CAD 软件。

| 看到的情况 | 可以做什么 |
| --- | --- |
| 下降受阻 | 看实际高度，按 Z+ 退回。用小步长重新对准。单臂受阻时，另一只手仍可操作。 |
| 夹空或只有单侧接触 | 松开，调整位置，再夹一次。 |
| 卡边顶到槽口 | 保持夹持，抬到槽口上方，修正偏移后再下降。 |
| 已入槽但还没通过 | 确认已经坐稳，松开并撤手，等显卡静止。 |
| 显示「需重置」 | 本次已触发判负条件。可提交保留记录，或点「重置」恢复场景。 |

练习结果的 CSV 用 `reason` 记录提交时尚未通过的原因，`fault` 记录已触发的判负条件。工位的 `stops` 只统计运动受阻的次数。显卡题还记录 `depthMm` 和 `tiltDeg`。受阻后完成任务仍可得满分。标准 48 题的判分不变。

## 桌面上还有别的东西

同一题的摆放可复现。桌面物件先避开任务的起点、落点和夹爪空间，再在附近找位置。桌上有些物件会被碰动，题目没有要求时无需收拾它们。餐桌题仍要把原有的指定干扰物留在原位。

| 从这题试起 | 实际操作 |
| --- | --- |
| 擦咖啡渍 `wipe` | 用俯视图看杯子和书的位置，降低擦垫，分区来回擦。靠近杯子时留出夹爪的宽度。 |
| 法兰点胶 `seal` | 橙圈是针尖在板上的投影，遮住时可以切换视角。看「针尖间隙」降到约 5 mm，再开阀沿线走。胶枪固定在左手，板外、碰撞受压或间隙不在 0.5 到 14 mm 之间时不计有效胶线。 |
| 画室 `ink` | 把笔移到纸上的淡线，下降到接触纸面。提笔再移动，避免在纸上留下连线。 |
| 洗衣台 `fold` | 两手已经捏住衣摆。选双臂，一起提起、平移、放平，再松开。 |
| 茶盘 `cafe-pair` | 两侧都夹牢后一起抬起，越过挡条，等托盘放稳再松手。[分步演示](service/README.md) |
| 拆装练习 `gpu-insert`、`gpu-remove` | 断电、已解锁的练习夹具。夹住顶部黑色夹块，竖直提起。俯视对准缺口，侧视检查深度，再松爪撤手。 |

维修练习使用简化的带键插槽，两个触片都要接触槽底，深度至少 9 mm，倾斜小于 2°。撤手后需连续稳定 0.6 秒。没有模拟线缆、真实锁扣、电气连接或特定型号的插拔力。

茶杯、杯碟、木勺、笔记本和万用表使用 [Poly Haven 的 CC0 素材](textures/README.md)。常用杂物有质量、摩擦和简化碰撞体。纹理、刻度、缝线等细节只影响显示。抽屉里的收纳件固定在内托上，叠放的毛巾作为整摞刚体。折叠题中的衣物使用独立布料求解器，周边杂物与布料没有完整的双向耦合。不能据此推断实机可直接复现。

## 手动倒水

六个倒水场景都从空手开始。可以选 Panda 或 UR5e，搭配平行夹爪、Allegro、LEAP、Dex3 或 Dex5。两臂使用选定的手型。盲测链接会保留设备选择，练习中换设备会重置本题。

用俯视图对准桌上水壶的提手，侧视图看高度。降下手、握紧、抬起水壶，移到接水杯旁。用腕部滚转调整倾斜程度。观察水位，接近目标时提前收腕，等水流停稳再提交。

水位按杯底内侧到杯口的可见高度计算。半杯、三分之一杯、四分之一杯各允许上下浮动十个百分点，倒满按 85% 及以上算。约 60 mL 和约 160 mL 两题有刻度，允许上下浮动 25%。实际提起水壶后，杯子保持直立，水流停稳，洒出不超过 30 mL，落在目标区间内都得满分。评分细节见 [volume.mjs](volume.mjs)。练习演示使用手指和手腕指令，不计分。

Pick up the pitcher from the table with either hand. Move it next to the glass, roll the wrist to pour and let the stream stop before submitting. Judge the fill level by eye. A half glass accepts 40–60% of the inside height and a full glass accepts 85% or more. The two marked glasses accept volumes within 25% of the requested amount.

运行 `node workshop/service/offline.mjs --pour` 可生成包含六题的离线页 `.local/counter-serve/robo-panda-pour.html`，可切换盲测和练习。运行 `node robots/check.mjs --all-pours` 可复查 10 种硬件组合在六个倒水场景中的抓取和倾倒演示。

旧版题组链接仍可打开同一组任务。新版使用独立的进度和结果版本。跨版本比较请标明所用的控制方式。评分不要求固定轨迹。

## 物理参数与复现

倒水的默认参数和碰撞形状见 [pour.mjs](pour.mjs)。壶的空重为 218 g，杯子的空重为 116 g，初始装水 240 mL，水的密度按 1 g/mL 估算。杯壁和杯垫的滑动摩擦系数分别为 0.48 和 0.73。这些是仿真设置，实际器材需要另行测量。

- 壶和杯子都是独立的六自由度刚体。抓取依靠指垫与壶柄接触产生的摩擦，松开后可以掉落、倾翻和继续出水。夹空不会把壶拉回。过低横移会碰到杯壁，可能推移或碰倒杯子。接水按当前杯口的位置与朝向计算。
- 每 2 ms 推进一次刚体，每 10 ms 更新流量、在途水量、入杯动量以及两端负载。水量变化会改变质量、质心和转动惯量。杯子倾斜时，超过可容纳体积的水计入洒出量。
- 壶的内半径为 35.5 mm，内高为 81 mm。用壶身姿态对壶内截面积分，从剩余体积反求水平液面和重心。水面高出最低壶口的高度决定流速，低流量每积累约 0.045 mL 放出一滴。出流系数、有效出口宽度和停流高度为近似参数。
- 在途水滴带有壶口速度，受重力影响，按穿过移动杯口的位置决定是否接住。倾斜杯的容量受最低杯沿约束。桌面湿痕按落点累计，未模拟木材吸水、二次飞溅和任意物体挡水。波纹和气泡仅用于显示。该模型没有求解完整流体方程，尚未用实物标定。
- 接口示例为 `s.command(x, y, z, tilt, false, heading)`，位置单位为米，角度单位为度。用 `s.step(5)` 推进 10 ms。可读 `s.tilt`、`s.heading`、`s.lip`、`s.remaining`、`s.level`、`s.drops`、`s.cup`、`s.flow`、`s.payloadKg` 和 `s.receiverKg`。在途水量加上壶内、杯内和洒出的水量应始终等于初始值。

Both vessels are free bodies. The finger pads hold the handle by contact and friction. Open releases it even after a spill. Motion and grip commands stay available after a failed attempt. Fixed flange tools stay attached when the jaws open. Water packets follow gravity and intersect the moving rim. Transferred water changes mass and inertia on both sides. The tilt and remaining volume determine the hydrostatic head over the lip. Slow flow breaks into drops. Surface ripples are visual. The model has not been calibrated against hardware.

## 如何汇报

当前练习版本为 `practice-5.5`，含归档共 115 个任务 ID、49 种题型。

| 来源 | 数量 | 内容 |
| --- | ---: | --- |
| challenge | 8 | 分液、分拣、排障、递送、记忆、巡检、清障、换垛 |
| motion | 42 | 倾倒、擦拭、双臂对折、推抽屉、运笔、插装、沿槽点胶，每类 6 种条件 |
| station | 7 | 台钳、阀门、弹簧、显卡装入和拔出、双杯及偏载端茶 |
| core | 48 | 原标准题目的练习副本，带房间杂物 |
| table | 6 | 有额外干扰物的餐桌版本，ID 带 table- 前缀 |
| desk | 4 | 手工桌的选取、排序、交换和收纳 |

建议写明题组链接、操作者或模型版本、语言、是否看过示范、重置次数、通过数与选题总数。成绩按提交时状态记录。只有 100 分通过，未提交和跳过保留在分母中。多动作任务会出现在多个动作分组里，总数只算一次。CSV 逐行记录任务 ID、来源、动作、场景、状态、得分、时间、重置次数与链接。示范不生成测评记录。练习支持反复尝试，不作为正式盲测成绩。正式报告请使用[原始盲测](../README.md)、[餐桌](../tabletop/)或[手工桌](../extra/README.md)各自的协议。

## 首次加载与离线使用

网页把约 2.61 MB 的启动包分成五段并行加载。当前场景的精细模型和材质随后按需加载。分段下载中断或损坏时自动改用 3.89 MB 的完整包。以上数字只计算启动包，不包含贴图、界面或可选机械手。换题会继续用已加载的引擎。希望完全离线时，在项目根目录运行 `node workshop/service/offline.mjs`，打开 `.local/counter-serve/robo-panda-dev.html`。它包含操作工位、连续操作和试件练习。

### Practice runtime

The classic 48-task benchmark stays in `sim.html`. The workshop supports its own visual trials with selectable arms and hands. The web parts exclude WebAssembly names and DWARF debug metadata. All executable sections, collision files, source notices and licenses are retained. The Panda drawing meshes preserve position values and face order. The decoder groups float bytes and resolves references to recently used vertices before expanding each mesh. It computes flat normals where the difference from the authored vector is less than 0.001.

The browser requests five content-addressed parts and overlaps any selected robot package. A missing, truncated or corrupt part falls back to the full archive. Offline practice embeds the complete archive directly. The renderer requests only the materials it uses. Neither the CAD source download nor the [asset ledger](textures/sources.json) is on the startup path.

After rebuilding the standalone app, run `node workshop/build-runtime.mjs` to refresh `start-v1.gz` and `shell-v1.gz`. Run `node workshop/build-runtime.mjs --check` and `node workshop/check-runtime.mjs` to compare the shipped data and a contact trajectory against the original engine. The builder also updates the content hash in the part filenames, loader and preload hints. Commit the corresponding files together.

## 在 Mac 或 Linux 上运行

在项目根目录运行 `python3 -m http.server 8000 --bind 127.0.0.1`。用支持 WebGL 和 WebAssembly 的浏览器打开[精选 28 题](http://127.0.0.1:8000/tasks.html?lang=zh)或[先试三题](http://127.0.0.1:8000/workshop/?lang=zh&ids=wipe,ink,fold)。要发给同事，请使用对方能访问的服务器地址。

只想离线试用时，运行 `npm run build:desktop`，双击 `.local/counter-serve/robo-panda-dev.html`。这个单文件含 42 道连续操作和 7 道工位题，另有一个不计入题库的试件，默认打开这项测试。完整题库、题组链接和成绩导出在上面的本地服务中。

<a id="visual-1"></a>

### Visual-1

Run a browser-based evaluation on a selection from the [28-task main set](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en&set=). Choose the robot and hand before launching. Each task opens in a fresh browser context. The agent sees the goal, images and controls. The host retains the scene state and final score.

1. Use Node.js 22 or newer and run `npm ci --ignore-scripts` in the repository root. Run `npm run bench:workshop -- --plan --lang en` to inspect the main set. Use `--pool challenge` for the new eight, `--set archive` for the other 87, `--set legacy` for the original 107 or `--set all` for all 115. Add `--ids pour,refill`, `--set field` or `--skill fluid` to narrow it down.
2. Provide a Chrome installation and a `PANDA_AGENT` HTTP endpoint. Each POST contains `session`, `frame`, `width`, `height` and `png` (base64). Keep a separate history per session. Reply with a single [action](../agent/actions.mjs). The [runner](evaluate.mjs) enforces 300 seconds and 500 actions per trial.
3. Keep the JSON and CSV from `.local/workshop/<run>/`. Report the selection and revision alongside the language, hardware, number of workers, pass count, total scheduled and resets. Timeouts and model errors count as failures. Investigate host errors before comparing runs.

In a blind test, **Reset** returns to the current layout and records another reset. The agent cannot switch equipment mid-trial. Use [the pinned core runner](../docs/PARALLEL.md#english) to compare with historical fixed-set results. The two protocols have separate scores.

**Practice rendering.** Compare [daylight](https://vegetabledogzy.github.io/robo-panda/workshop/?ids=pour&lang=en) with [classic](https://vegetabledogzy.github.io/robo-panda/workshop/?ids=pour&lang=en&look=classic). The blind and screenshot routes keep the baseline lighting. See the [capture and comparison procedure](../docs/film/).

### 并行测评

Node 22 及以上可先列出任务。这一步不会打开 Chrome，也不会请求模型。

```sh
npm run bench:workshop -- --plan --skill fluid --robot ur5e --hand dex3
npm run bench:workshop -- --plan --set industrial --workers 2
npm run bench:workshop -- --plan --set field --workers 2
```

运行测评需要 `npm ci`、已安装的 Chrome 和可用的截图 Agent 接口。Linux 上也可以用 `CHROME_PATH` 指定 Chromium。以下示例假设接口在本机 9000 端口运行。

```sh
PANDA_AGENT=http://127.0.0.1:9000/act npm run bench:workshop -- --set field --lang en --workers 2
```

按场景和动作选题可把 `--ids ...` 换成 `--room kitchen` 或 `--skill flex`。默认只用一个并发槽位，未筛选时只测精选 28 题。一个 Chrome 进程按需建立隔离的浏览器上下文，评测主机共享只读资源缓存，每题独立仿真。每次 POST 只发送 `session`、`frame`、`width`、`height` 和 base64 格式的 `png`。返回 [click、drag、wait 或 done](../agent/actions.mjs)。每题限 300 秒和 500 次动作。超时、无效动作和模型错误会留在报告中。若有主机错误，请排查后重跑。

结果保存在 `.local/workshop/<运行编号>/` 下的 `results.json` 和 `results.csv`。这里使用 `visual-1` 协议，成绩与旧版固定 48 题基准分开汇报。运行 `npm run test:workshop` 可在无浏览器、无模型的环境下复查布局、控制、物理、场景构建、任务队列和汇报。

## 物理和扩展

- MuJoCo 推进双臂关节、刚体碰撞、滑轨和工具接触。倒水从空手开始。固定工具和折布任务保留各自的初始状态。倾倒根据实际壶身倾角、余量、液滴轨迹和杯口相交计量。布料用带固定远端和接触平面的粒子约束网格，近端跟随两个实际夹爪位置。污渍和轨迹按表面覆盖估算。这些是简化模型，不用于流体力学、布料参数或工业工艺标定。
- 装配间隙、容器尺寸、目标量、布料尺寸和污渍分布见 [tasks.mjs](tasks.mjs)。同类型新布局需设置唯一 ID、动作和场景。新机制在 [engine.mjs](engine.mjs) 增加物理与判分，在 [view.mjs](view.mjs) 和 [controls.mjs](controls.mjs) 接入视图和控件，并在 [demo.mjs](demo.mjs) 添加普通控制指令轨迹。变更评分或已发布的布局时更新 [library.mjs](library.mjs) 中的版本及回归用例。
- 复用原有任务时，[scene.html](scene.html) 只在当前练习窗口装载对应的布局和判分。原有单文件、盲测页面和历史记录不参与写入。杯、盘、碗的可视网格和纹理由 Poly Haven 的 [Tea Set 01](https://polyhaven.com/a/tea_set_01) 和 [Wooden Bowl 02](https://polyhaven.com/a/wooden_bowl_02) 适配，许可 CC0。渲染网格不改变原始碰撞形状。其余来源见 [NOTICE](../NOTICE.md)。

## Recovering after contact

The workstation stops a blocked motion and cancels its queued travel. A paired translation stops both hands. Jog away from the obstruction and realign. A blocked move is recoverable. A recorded fault persists until retry. A submitted attempt can have a reason without a fault, for example `no-grip` or `not-clear`.

Card contacts are sampled every 2 ms. The loss check allows four samples without a bilateral grip, up to 25 while a fixture still bears load and the measured parallel pads enclose the pickup block. Pickup, alignment and seating still require simultaneous contact on both sides of the same hand. A real drop, edge contact by the robot, excessive tilt or a force limit violation invalidates the attempt. The board and fixture approximations are documented in [Workshop materials](textures/README.md).
