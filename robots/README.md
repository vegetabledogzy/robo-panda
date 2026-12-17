# 换机械臂和手

[三指 Dex3-1](https://vegetabledogzy.github.io/robo-panda/workshop/service/desktop.html?lang=zh&hand=dex3) · [五指 Dex5-1](https://vegetabledogzy.github.io/robo-panda/workshop/service/desktop.html?lang=zh&hand=dex5)

## 第一次试

[直接试用灵巧手](https://vegetabledogzy.github.io/robo-panda/workshop/service/desktop.html?lang=zh) 或在项目根目录运行 `npm run build:desktop`，双击生成的 `.local/counter-serve/robo-panda-dev.html`。默认是 Panda、LEAP Hand 和一件 48 克的纸盒试件。用新版浏览器打开，支持离线运行。顶部可以切换机械臂或末端，切换后当前题回到相同的初始布局。单文件收录 46 道练习和 1 个单独的试件检查。试件成绩不计入标准题库。

1. 保持左臂选中。在「高度、腕部和夹爪」里把目标高度调到 **50 mm**，等手停稳。也可以从 160 mm 开始，用 40 mm 步长下降两次，再用 10 mm 步长下降三次。
2. 点「夹紧」。观察接触提示，等手指合拢。点「抬升」或把目标高度调到 **120 mm**，保持半秒。试件需要离桌至少 40 mm，手指两侧都要有受力接触。
3. 把高度调回 50 mm，再松开。想比较不同设备，换另一只手从头来一遍。
4. 「逐指与关节」可以单独控制指根、指尖，或在允许范围内每次调整 5°。显示顺序为仿真测量角度和目标角度。对捏、三指合和伸食指只改变手指目标，不移动手腕，也不自动选物、对准、吸附或完成任务。
5. 选「双臂」后，两个设备收到同步增量。分别调左、右臂可以做不同动作。一个鼠标就能操作。切到「全景」看设备和房间，切回「斜视」或「俯视」对准目标。

| 机械臂 | 末端 | 提升高度 | 水平偏移 |
| --- | --- | ---: | ---: |
| Panda | 平行夹爪 | 68.6 mm | 8.2 mm |
| Panda | Allegro V3 | 69.2 mm | 5.6 mm |
| Panda | LEAP | 66.4 mm | 3.6 mm |
| UR5e | 平行夹爪 | 68.6 mm | 8.2 mm |
| UR5e | Allegro V3 | 69.4 mm | 5.5 mm |
| UR5e | LEAP | 66.5 mm | 3.6 mm |
| Panda | Unitree Dex3-1 | 70.6 mm | 4.6 mm |
| Panda | Unitree Dex5-1 | 72.8 mm | 0.9 mm |
| UR5e | Unitree Dex3-1 | 70.6 mm | 4.6 mm |
| UR5e | Unitree Dex5-1 | 72.7 mm | 0.9 mm |

数据来自同一固定布局的单次仿真，闭合姿态曾用这个试件调过。水平偏移是相对于初始位置的平面位移，包含闭合时的推移。测量时刻是发出抬升指令后 1.2 秒。继续保持 1.3 秒，再松开检查能否脱离。回归脚本刻意在空中释放以验证物体自由下落，仅用于仿真。[原始结果](grasp-results.json)包含 2 ms 采样的铰链峰值速度和最大角度越界。单个样品不能用于比较硬件优劣。

## 本地或 Linux

在源码根目录启动本地服务。主集 28 题，另有 87 个归档布局，正式盲测另有独立入口。服务默认只监听本机。

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

- [试手和 46 道练习](http://127.0.0.1:8000/workshop/service/desktop.html?lang=zh)
- [完整练习库](http://127.0.0.1:8000/tasks.html?lang=zh)
- [用 UR5e 和 Allegro 打开同一组练习](http://127.0.0.1:8000/workshop/?lang=zh&ids=gpu-insert,cafe-pair,fold,wipe&robot=ur5e&hand=allegro)

已提交结果按题记录设备。换机型后复制的题组链接使用当前选择，混合设备比较请保留逐题 CSV。用于评测的页面锁定本次命令选择的设备。六个倒水任务的双臂都使用选定手型。水壶起初放在桌上，需要自行抓起。松手后水壶会掉落。固定工具题保留左侧平行夹爪，右臂可换手。刮板和胶枪固定在法兰上。折叠使用近似布料模型，预先夹好两个角。倾倒按角度与流量近似。全景远处的家具是布景，工作台上的试件和可动物体有物理碰撞。

## 模型和边界

| 文件或目录 | 用途 |
| --- | --- |
| [catalog.json](catalog.json) | 设备、安装位姿、左右手、关节、指腹和手势 |
| [source/sources.json](source/sources.json) | 上游仓库、文件路径和原始 Git blob ID |
| [urdf](urdf/) | 8 份手部 URDF，网格指向相邻的 source 目录。复制时一起保留 |
| [source](source/) | 上游 URDF、MuJoCo 模型、许可证和本地网格 |
| [limits.json](limits.json) | 左右手的 118 条关节映射、方向、来源范围、允许指令范围 |
| [device.mjs](device.mjs) | 独立设备加载、测量、驱动命令和差速底盘 |
| [check.mjs](check.mjs) | 同一场景对照、独立手指、接触、横移、保持和释放 |
| [regressions.json](regressions.json) | 早期原型偏移失败记录和现在的回归条件 |

手部 URDF 来自 [SimLab](https://github.com/simlabrobotics/allegro_hand_ros)、[DexSuite](https://github.com/dexsuite/dex-urdf) 和 [宇树](https://github.com/unitreerobotics/unitree_ros/tree/42af0795621533717003885bdcbe1c88266a1ce4/robots/dexterous_hand_description)。宇树的 MJCF 由项目按 URDF 生成，其余可选机器人使用 [MuJoCo Menagerie](https://github.com/google-deepmind/mujoco_menagerie) 的 MJCF 派生模型。原始 URDF 保留上游路径。可移植副本将引用改成本地路径。Allegro 使用 STL，LEAP 与 UR5e 的大 OBJ 视觉网格经过轻量化，保留小型指尖网格。详细许可见 [NOTICE.md](NOTICE.md)。练习场还使用现有的 Poly Haven 茶具、木碗和 Google Scanned Objects 扫描件。[YCB](https://www.ycbbenchmarks.com/object-models/) 是可进一步核对尺寸和授权的外部物件库，未打包。

**只验证了仿真。** 网页使用重力补偿和柔性笛卡尔位置伺服，保留关节行程与碰撞。独立加载 UR5e 时使用其原模型的关节执行器和力矩范围。网页控制不能代表实机的控制环、速度、制动距离、热限或负载能力。手部位置指令按步长限制变化，2.4 rad/s 是仿真目标的变化率。LEAP 的力矩限制采用该版本 URDF 标注的 0.95 N·m。Allegro 的 URDF 把速度与力矩写为 0，清单将其保留为未知。安装件和手势为项目假设，未测量实体法兰和配重。不同物体、姿态和组合可能滑落或不可达。

每套设备要做实机对应验证，需提供对应版本、安装变换、关节零位、实际限位、速度、驱动器额定值、负载、接触材料和实测轨迹。用独立数据逐项比较关节误差、末端偏差、接触力、滑移和失败案例。当前没有实机控制接口，也没有任何实机通过声明。

## 宇树灵巧手

| 设备 | 每只手的主动关节 | 可移植 URDF | 选中后下载的双手网格包 |
| --- | ---: | --- | ---: |
| Dex3-1 | 7 | [左](urdf/dex3_1_l.urdf) · [右](urdf/dex3_1_r.urdf) | 1.25 MB |
| Dex5-1 | 20 | [左](urdf/Dex5-URDF-L.urdf) · [右](urdf/Dex5-URDF-R.urdf) | 2.49 MB |

**在显卡架上试 Dex3-1**　打开[装显卡](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=zh&ids=gpu-insert&hand=dex3)，点「腕部」。从初始位置向右移动 10 mm，再把目标高度调到 146 mm。夹紧后分别把 thumb2 增加 10°，index1 和 middle1 各减 10°。每次点 5°，等手指停住再继续。观察指尖接触，试着抬高 60 mm。这里只验证提离支架，后面的对槽、插入和撤手仍要自己完成。直接下降 40 mm 可能压到卡边，松手、抬高再调整。碰撞已经造成的扣分不会撤销。

展开「逐指与关节」，先选指头，再调指根或指尖。每个关节也能单独点动。双臂的手势按左右手各自的角度标定。用 Linux 跑时传入 `--hand dex3` 或 `--hand dex5`。试手页点「提交」只记下当前结果，可以继续操作。正式题组提交会切到下一题。

[转换器](unitree.py) 按源文件逐侧读取轴、原点、质量、惯量和行程。仿真指令的变化率取 2.4 rad/s 和各轴速度上限的较小值。Dex5-1 右手四根非拇指共 16 个关节的上游 effort 为零，仿真暂用 **0.45 N·m**，在限位表中保留缺失标记。该值、伺服增益、指腹摩擦、安装转接件和手势均为模拟参数，不能用作硬件额定值。手部 STL 使用 Blender 减面。Dex5-1 左右拇指的 Link_13 外壳先以 0.25 mm 体素重建，去除重复面，再减面。网格碰撞采用凸包，保留 Dex3-1 拇指的盒状碰撞体，Dex5-1 掌心与五个内嵌指根轴承之间不计算自碰撞。

## Developer quick start

The listing is data-driven. Use Node 22+ for headless tests and Python 3.9+ for the pack builder. No browser or account is needed for these commands.

```sh
npm run build:robots
npm run test:robots
npm run test:workshop
node robots/probe.mjs robots/urdf/*.urdf
node robots/probe.mjs robots/source/universal_robots_ur5e/ur5e.xml
node robots/check.mjs --report
npm run bench:workshop -- --plan --robot ur5e --hand leap --ids wipe,fold,cafe-pair --workers 2
```

The last command prints a schedule. Running a GUI policy requires the browser and endpoint setup in the [practice guide](../workshop/README.md). The full task library loads optional device mesh packs on demand. The standalone page bundles all supported mesh packs for offline use.

### Adding a device

1. Inspect a trusted local URDF or MJCF using `node robots/probe.mjs path/to/model.xml`. The helper resolves simple relative mesh paths. For URDF inspection, it requests visual geometry and allows MuJoCo to balance invalid inertia tensors. Review those corrections before trusting dynamics. ROS package resolution, includes, complex texture paths and arbitrary transmissions need an adapter.
2. For an independent device, call `openDevice(mj,{xml,assets})` in a simulator with a mounted /working directory. Supply a map of relative filenames to byte arrays. Inspect `joints` and `motors`. Send bounded actuator inputs by name with `command`, then read position, velocity and effort using `step`. A URDF alone does not supply position motors. See [devices-test.mjs](devices-test.mjs).
3. For practice, add licensed MJCF files and meshes to `robots/source/<id>/`. Copy a compatible profile in `catalog.json`. An arm requires a serial chain with a limited hinge on each moving body, a flange site, a base quaternion, home pose and damping. A hand requires left and right MJCF, URDF, asset aliases, mount transforms, joint names, finger pad bodies and open/closed targets. The first digit opposes the others. LEAP's left thumb shows how to map a reversed axis. The compiler supports the nested defaults, contact exclusions and position actuators used by the included profiles. Tendon hands, coupled motors and different kinematic trees require explicit adapters.
4. Run the build and tests above. Verify frame alignment, clearance, idle stability, limits, two-sided contact, slip and release. Review the manifest, licensing and generated packs before publishing. Test the same task set for each combination and keep hardware in reports. Fixed-tool variants retain the left attachment. The blind protocol has no dependency on these packages.

[mobile.xml](mobile.xml) demonstrates a simulated differential-drive chassis with a free base, two driven wheels and low-friction support skids. Its declared track and wheel radius map linear and angular velocity to two bounded motor commands. The chassis is an independent test device with no tabletop scoring adapter or physical calibration.

