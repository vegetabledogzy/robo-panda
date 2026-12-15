# 从网页到原生 MuJoCo

[返回首页](../README.md) · [任务规则](TASKS.md) · [Computer Use](COMPUTER_USE.md)

## 先选入口

| 目标 | 入口 | 可用功能 |
| --- | --- | --- |
| 用人或 Agent 拖动双臂 | 桌面浏览器打开 `sim.html` | 浏览器内 MuJoCo 3.3.8、实时渲染、布局、盲测、计分 |
| 用 Python 编写控制器 | 导出 XML 和网格后用 MuJoCo 加载 | 读取关节、接触、末端位姿，写入控制信号 |
| 在原生窗口看模型运动 | 运行下面的 viewer 命令 | 标准布局和左臂往复演示 |

网页已经内置物理引擎。原生版使用同一组 Panda 网格和任务定义，单独创建仿真实例。网页里的临时布局和动作不会同步到 Python。原生 XML 不包含网页的交互控件或裁判。

## 导出全量 48 题

在完整仓库根目录使用 Node.js 22+ 和 Python 3。第一条只导出文件，后两条需要安装 Python 版 MuJoCo 和 NumPy。命令各自可单独运行。

```sh
python3 tools/native.py --full --export-only
python3 tools/native.py --full
mjpython tools/native.py --full bridge --viewer
```

带 `--full` 时通过 [models.mjs](../tools/models.mjs) 从网页同源定义生成 48 份标准 MJCF 和 home 关键帧到 `.local/mjcf/`，提取 67 个已校验的网格。第三条在 macOS 打开双墩架桥，Linux 或 Windows 可用 python 代替 mjpython。用[任务库](https://vegetabledogzy.github.io/robo-panda/tasks.html)里的 ID 替换 bridge 来切换场景。控制脚本只检查左末端运动，原生 XML 没有网页随机抽样或裁判。请在网页完成盲测。

下方默认命令保留四个预生成模型的简便用法，无需 Node.js。

## 1　取得文件

下载并解压 [ZIP](https://github.com/vegetabledogzy/robo-panda/archive/refs/heads/main.zip)，在有 sim.html 的目录打开终端。如果使用 Git，执行以下命令。

```sh
git clone https://github.com/vegetabledogzy/robo-panda.git
cd robo-panda
```

## 2　只需要模型文件时

```sh
python3 tools/native.py --export-only
```

此步只用 Python 标准库。脚本从网页提取并校验 67 个网格，把它们写入 `.local/mjcf/assets/`，并将四个 XML 放到 `.local/mjcf/`。例如，要在已有的 MuJoCo 工程里导入试管场景，请加载 **.local/mjcf/tubes.xml**。移动模型时一起复制同级 assets 目录。直接打开 [tools/models](../tools/models) 中的 XML 会缺少网格。

## 3　用 Python 运行

以下为 macOS 和 Linux 命令，建议使用 Python 3.10 或 3.11。

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install mujoco==3.5.0
python tools/native.py
```

Windows PowerShell 可用 `py -3.11 -m venv .venv`，之后将上面的 `python` 换成 `.\.venv\Scripts\python.exe`，无需激活环境。

不加参数会先导出，再按 stack、swap、cover、tubes 顺序加载四关。在空中让左夹爪抬升约 40 毫米再返回，检查末端跟踪和模型数值。每关输出一条 PASS 表示自检通过。这个检查只覆盖加载与末端运动。

在 Mac 上打开原生窗口使用随 MuJoCo 安装的 mjpython。关闭窗口即可结束。

```sh
mjpython tools/native.py tubes --viewer
```

Linux 和 Windows 图形桌面使用 `python tools/native.py tubes --viewer`。把 tubes 换成 stack、swap 或 cover 即可切换。窗口中左臂周期性抬升，网页左键操作请回到 sim.html。

## 4　在自己的控制器里移动夹爪

完成导出后，从仓库根目录执行以下 Python 示例。先加载 **home** 关键帧，这一步会初始化关节、道具和运动捕捉目标。直接用模型的零姿态会得到不同的起点。

```python
import mujoco as mj

m = mj.MjModel.from_xml_path(".local/mjcf/stack.xml")
d = mj.MjData(m)
mj.mj_resetDataKeyframe(m, d, m.key("home").id)
mj.mj_forward(m, d)

target = int(m.body("LDRAG").mocapid[0])
grip = m.actuator("LGRIP").id
z0 = float(d.mocap_pos[target, 2])
print("before", d.site("LTCP").xpos.copy())
for i in range(500):
    d.mocap_pos[target, 2] = z0 + 0.04 * min((i + 1) / 250, 1)
    d.ctrl[grip] = 0.0
    mj.mj_step(m, d)
print("after", d.site("LTCP").xpos.copy())
```

| 含义 | 左臂 | 右臂 |
| --- | --- | --- |
| 移动目标，写入 d.mocap_pos、d.mocap_quat | LDRAG | RDRAG |
| 实际夹持中心，读取 d.site(...).xpos | LTCP | RTCP |
| 夹爪执行器，0 张开、1 夹紧 | LGRIP | RGRIP |

长度以米为单位，仿真步长为 0.002 秒，四元数顺序为 w、x、y、z。运动目标通过柔性约束带动机械臂，目标点与实际指尖可能有跟踪误差。手腕摆正时目标比夹持中心高 0.103 米。若要改变姿态并保持指尖中心不变，请参考 [motion.js 中的 mocap 函数](../src/motion.js)。按名称取目标，避免误改带额外目标的按钮或试管架。

## 常见问题

| 现象 | 处理 |
| --- | --- |
| 页面停在加载界面 | 先确认已完整解压，使用支持 WebGL 2 和 DecompressionStream 的桌面 Chrome。仍受限制时用首页的本机 HTTP 命令 |
| 找不到 obj 或 stl | 执行导出命令，检查载入路径是否以 .local/mjcf 开头 |
| Mac 提示需要 mjpython | 激活上面的虚拟环境，用 mjpython 运行带 --viewer 的命令 |
| Python 看不到浏览器分数 | 评分逻辑在 [judge.js](../src/judge.js)，需要正式验收时使用网页 |
| 编辑源文件后页面没变 | 保留已签入的 sim.html，在 Node.js 22+ 下运行 npm run build，再刷新页面。请勿直接改生成的 XML |

参考 [MuJoCo Python 绑定与 viewer](https://mujoco.readthedocs.io/en/stable/python.html) · [Menagerie Panda 原始模型](https://github.com/google-deepmind/mujoco_menagerie/tree/main/franka_emika_panda)
