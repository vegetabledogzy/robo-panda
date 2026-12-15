# 任务来源、实际使用的资产与引用

[测评大厅](https://vegetabledogzy.github.io/robo-panda/bench.html) · [可搜索的任务目录](https://vegetabledogzy.github.io/robo-panda/tasks.html) · [引用本项目](../CITATION.cff)

robo-panda 2.2.1 采用自主编写的网页交互、任务几何、随机化与裁判。下表记录设计参考关系。Lite 和 Long 是本站的分组名。48 条指令按 [catalog.js](../src/catalog.js) 的 type 去重，并将四个 classic 场景分别计数，得到 28 种模板。模板数量也不代表独立的技能数量。

**上游基准样本使用量为 0。** 项目没有读入 RoboDojo、LIBERO 或 robosuite 的训练集、示范轨迹、图像数据、策略权重、官方测试划分、场景资产或裁判代码。每轮状态由本地程序生成。四段演示来自本站的参考控制器。报告不可作为这些上游基准的官方分数。

### Extra 01 · 独立扩展

本页 48 题的映射与统计仅覆盖标准集。独立的 [Extra 手工桌](../extra/README.md) 使用 3 个 Google Scanned Objects 扫描件，来自 Kubric 的分发包。4 条扩展指令和评测规则由本项目编写。模型来源、许可和具体改动见[素材说明](../extra/README.md#scans-and-credits)。

## 任务映射

### RoboDojo 主题组 · 10 条

[Chen et al., RoboDojo, 2026](https://arxiv.org/abs/2607.04434) · [公开仿真任务目录](https://robodojo-benchmark.com/doc/sim-tasks/)

| 本站 ID | 参考主题 | 本站实现与差异 |
| --- | --- | --- |
| stack | Stack Blocks | 三块按色序堆叠，底块固定在原位接受裁判检查 |
| swap | Swap Blocks | 空垫中转，每一步使用实体弹簧按钮确认 |
| cover | Cover Blocks | 先按空间顺序遮盖，再根据记忆揭杯 |
| tubes | Insert Tubes | 三支带帽刚性试管，使用组合几何模拟管架 |
| push-t | Push T | 只在桌面推移，匹配位置和朝向 |
| sweep | Sweep Blocks | 将三块推入单一区域，使用夹爪直接推动 |
| pack | Pack Objects Into Box | 两个基本形体，固定箱体 |
| press | Press By Number 的按键主题 | 改成颜色序列，考察完整按下与回弹 |
| sort | Classify Objects 的分类主题 | 两类颜色，各两件，两个固定托盘 |
| align | 排列与对齐技能 | 本地设计的三色对位题，没有一一对应的上游任务 |

### LIBERO 主题组 · 22 条

[Liu et al., LIBERO, 2023](https://arxiv.org/abs/2306.03310) · [核对过的任务表快照](https://github.com/Lifelong-Robot-Learning/LIBERO/blob/8f1084e3132a39270c3a13ebe37270a43ece2a01/libero/libero/benchmark/libero_suite_task_map.py)

| 本站 ID 或前缀 | 公开任务组 | 保留目标和改动 |
| --- | --- | --- |
| obj-soup / cheese / dressing / bbq / ketchup / tomato / butter / milk / pudding / juice（每项均带 obj- 前缀） | libero_object | 十种物品入篮。用品类色带和基本几何区分，加入两个干扰项，要求干扰项留在原位 |
| space-center、space-beside、space-between、space-cookie | libero_spatial | 从桌心、白盘边、盘与小盅之间、饼干盒旁辨认目标碗。每题使用两个黑碗和所需参照物 |
| bowl-plate、bowl-stove、plate-push、cheese-bowl | libero_goal | 以盘、灶和碗为目标，组合抓放和沿桌面推移。固定容器与简化灶具，无完整厨房 |
| pair-soup-tomato、pair-cheese-butter、pair-soup-cheese | libero_10 的客厅场景 2、2、1 | 指定两件入篮，保留第三件干扰项 |
| cups | libero_10 的客厅场景 5 | 白杯和黄杯各放一盘，简化杯体与花纹 |

不运行 BDDL、不加载原始初始状态文件，也不实现上游终身学习的训练次序。

### robosuite 主题组 · 4 条

[Zhu et al., robosuite, 2020](https://arxiv.org/abs/2009.12293) · [环境说明](https://robosuite.ai/docs/modules/environments.html)

| 本站 ID | 参考环境 | 本地差异 |
| --- | --- | --- |
| lift | Lift | 单块稳定夹持，要求保持时长 |
| stack-two | Stack | 抬起红块，绿块保留原位 |
| dual-lift | Two Arm Lift | 两端刚性把手的托盘，检查四指接触、水平程度和速度 |
| bins | Pick Place | 两种物品放到两个带色容器 |

### robo-panda 扩展组 · 12 条

gate、detour、turn、bridge、unlock、relay 是本项目新增的路径、旋转、双点支撑和事件序列测试。它们没有上游任务编号。[物理与判定细节](PHYSICS.md)

2.2.0 增加六条日常操作指令。物品和目标组合有变化，沿用六种既有布局、接触条件与评分模板，不计作新增物理模板。

| ID | 场景 | 复用的模板 |
| --- | --- | --- |
| breakfast | 牛奶和果汁装篮，留下布丁 | pair |
| condiments | 沙拉酱和番茄酱分格收纳 | bins |
| place-setting | 按左右位置摆放碗和杯子 | cups |
| tea-clear | 两只杯子直立收进托盘 | pack |
| shape-sort | 分开同色的方块与圆柱 | sort |
| shelf | 三件食品按色标对齐 | align |

## 随仓库分发的组件

| 内容 | 来源与核对方式 | 改动 |
| --- | --- | --- |
| Franka Panda | [MuJoCo Menagerie](https://github.com/google-deepmind/mujoco_menagerie/tree/main/franka_emika_panda)，67 个网格，Apache-2.0 | 原网格保持不变。[派生 MJCF](../src/panda.xml.in) 设置双臂、控制目标、碰撞和夹爪，动态生成桌面与物件 |
| 物理运行时 | [mujoco-js 0.0.7](https://www.npmjs.com/package/mujoco-js/v/0.0.7)，内嵌 MuJoCo 3.3.8，Apache-2.0 | 随独立 HTML 离线分发，由物理测试读取引擎版本 |
| 渲染 | [Three.js 0.151.3](https://www.npmjs.com/package/three/v/0.151.3)，MIT | 用于渲染视图、场景和材质 |
| 可选宿主 | [playwright-core](https://www.npmjs.com/package/playwright-core/v/1.58.2) | 仅在安装开发依赖后用于隔离 Chrome 和传递图像、鼠标动作 |

网格与运行时按 [SHA-256 清单](../tools/assets.lock.json) 校验。现有网格包没有记录可核实的上游提交号，复现时应使用仓库随附的文件及其哈希。第三方权利和修改说明见 [NOTICE.md](../NOTICE.md)。原创代码与文档使用 [Apache-2.0](../LICENSE)。

## 怎样引用

用 [CITATION.cff](../CITATION.cff) 或 [主页的 BibTeX](https://vegetabledogzy.github.io/robo-panda/bench.html#citation) 引用 robo-panda。在方法章节补上实际 Git 提交号和协议 panda-blind-2。讨论某个参考基准时请另引本页对应论文。
