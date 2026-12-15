# 让 Computer Use Agent 看画面操作双臂

[返回首页](../README.md) · [四关任务卡](TASKS.md) · [MuJoCo 原生版](MUJOCO.md)

## 在 macOS 上使用 Skydive

打开[网页大厅](https://vegetabledogzy.github.io/robo-panda/bench.html?lang=zh#mac)并复制通用指令。在浏览器开始盲测，切到已开通 Skydive 的 Mac 版 ChatGPT，按[官方说明](https://learn.chatgpt.com/docs/features/skydive)打开 Skydive 并粘贴指令。通过屏幕和鼠标交互，网页不接收密钥。请仅授权当前仿真任务。也可以使用下文的独立截图与鼠标桥接器。两种方式分开使用。

## 默认盲测

[盲测大厅](https://vegetabledogzy.github.io/robo-panda/bench.html) · [评测协议](BLIND.md)

正式测评只给新会话看当前网页画面和通用指令。以下练习策略和示例坐标请与参赛 Agent 隔离。开发者可用 `node agent/bridge.mjs blind 3 --show --base64` 启动三题，第二个参数选 1、3、4、6、12、48，兼容旧题量 36 和 42。看到最终报告后发送 done，宿主保存内置 JSON 到 `.local/reports/` 再退出。下文的四个旧任务参数会打开练习模式。

## 用现成的桌面 Agent 练习

1. 出题人先打开 [任务大厅](https://vegetabledogzy.github.io/robo-panda/platform.html#stack)，选关后点「Agent 指令」复制提示词，再点「进入仿真」。也可以用 Chrome 打开解压目录里的 sim.html。建议让仿真占满独立窗口，浏览器缩放设为 100%。
2. 选任务、难度和布局。先拿「三色堆叠」熟悉操作，再尝试「试管入架」。按「开始练习」，看到「盲测中」后交接。
3. 在支持 Computer Use 的工具里，授权它观察这个窗口、点击和按住左键拖动。只有截图或只能点击的工具无法连续控制夹爪。若它在隔离电脑中运行，需在那台电脑里打开同一份网页。另一台电脑的 localhost 无法访问你的本机页面。
4. 复制下面的指令。观察 Agent 是否会在每次动作后重新看图。完成时收回控制，自己点「结束并验收」→「确认结束」。

<a id="prompt"></a>
## 可直接复制的提示词

```text
请用 Computer Use 操作当前 robo-panda 仿真窗口，完成右侧显示的本轮任务。
信息只来自截图和本轮任务说明。只使用鼠标左键单击、按住拖动、松开和等待。
不要看 DOM、开发者工具、源码、文件、网络、仿真状态、历史记录或物体坐标。
不要切到其他窗口、重新布置、复位、刷新或自行验收。看不到仿真时停下告诉我。

先读任务，识别当前手臂、物件、目标和两个归位圆环。
选择靠近物件的手臂。夹爪抬高时在主画面空白处短拖一次，观察实际位移。
主画面拖动控制相对平移。竖条上拖抬高、下拖降低。开合条右拖夹紧、左拖松开。
用俯视粗定位，指尖小窗十字精确对准，用侧视确认高度。必要时开微调。
每次只做一个动作，松开鼠标，等机械臂跟上，再看新截图。
夹紧后小幅试提，确认物件跟随再搬。放稳再松开，垂直抬起后再横移。
如发生滑落，先找物件的实际位置再重新抓取。同一步连续三次失败就停下说明情况。
结束前完全张开双爪，抬到竖条上方三分之一，左爪回绿色圆环，右爪回蓝色圆环。
等场景停稳后报告可见结果和不确定之处，留给我验收。
```

按关卡追加一句即可。

| 关卡 | 可追加给 Agent 的约束 |
| --- | --- |
| 三色堆叠 | 先读底到顶的顺序，底块不能挪动，每放一层重新确认下一层降落高度。 |
| 交换方块 | 先借空位，三次都要提起超过 3 厘米，放稳后空爪按放黄钮一次，自己记住确认次数。 |
| 遮挡记忆 | 在俯视下记住左中右颜色，夹杯顶方柄，从左到右盖完，再按红绿蓝揭杯，杯口向下放远。 |
| 试管入架 | 夹彩色管帽，提过孔口，对正后竖直下降，卡住就上提再对准，一孔一支，松手后检查直立。 |

<a id="bridge"></a>
## 给开发者的截图与鼠标接口

已有桌面 Agent 可跳过本节。接入自有视觉模型时，宿主程序可以用 [bridge.mjs](../agent/bridge.mjs) 单独启动临时 Chrome。它只打开仓库内 sim.html，不附加到已有浏览器，不传递 DOM、关节、位姿或分数。视觉模型和推理服务由你选择，仓库没有绑定服务或内置密钥。

准备 Node.js 22+ 和桌面 Chrome，在仓库根目录运行以下命令。

```sh
npm ci
node agent/bridge.mjs tubes 1 --show
```

第一个参数选 stack、swap、cover、tubes，第二个参数选 1、2、3。可加 `--shuffle` 随机布置。启动后直接进入盲测。默认隐藏窗口，用 `--show` 方便人接手。请按操作系统配置好中文字体。

程序先输出第一帧的 JSON。按返回的 `path` 读取截图。默认写入 `.local/frame-<进程号>.png`，同一进程逐帧覆盖。多环境评测请用[并行宿主](PARALLEL.md)。有模型接入时可加 `--base64`，直接从输出 JSON 的 png 字段读取 Base64 编码的 PNG。坐标为 **1440 × 900** 画面内整数像素，左上为原点，向右、向下为正。若模型缩放过图片，要按比例映射回原图。

每读一行输出，再向标准输入写一行 JSON 并刷新。以下是独立的格式示例，坐标仅用于说明。请根据最新截图选择落点。

```jsonl
{"type":"wait","ms":800}
{"type":"drag","x":420,"y":380,"toX":455,"toY":390}
{"type":"click","x":520,"y":320}
{"type":"done"}
```

- click 和 drag 只用左键。drag 会分段移动并松开，之后等待 450 毫秒再截图。长距离移动后可能还需要 wait。
- wait 为 100 到 5000 毫秒。非法输入返回 error，保留上一帧。练习最多 500 行，盲测总上限为题量乘以 500 行。超限会结束会话。
- done 或关闭标准输入会关闭临时浏览器。**需要人工验收时，先暂停向进程发送动作，保持窗口开启，等人确认并保存成绩再发送 done。** 临时会话不会保留历史。

### Python 接入示例

在仓库根目录保存以下代码。示例使用标准库，先读首帧，回车可请求等待。把循环中的 input 换成你自己的视觉模型调用，让它收到截图和任务说明，输出一条允许的 JSON 动作。模型只能得到图像和提示词，宿主保管子进程与文件权限。

```python
import base64, json, subprocess
from pathlib import Path

cmd = ["node", "agent/bridge.mjs", "tubes", "1", "--show", "--base64"]
with subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                      text=True, encoding="utf-8", bufsize=1) as p:
    def exchange(action=None):
        if action is not None:
            print(json.dumps(action), file=p.stdin, flush=True)
        line = p.stdout.readline()
        if not line:
            raise RuntimeError("Chrome session closed")
        return json.loads(line)

    reply = exchange()
    try:
        while not reply.get("done"):
            if "png" in reply:
                image = base64.b64decode(reply["png"])
                Path(".local").mkdir(exist_ok=True)
                Path(".local/observation.png").write_bytes(image)
            else:
                print(reply.get("error"))
                if "limit" in reply.get("error", ""):
                    break
            raw = input('动作 JSON，回车等待，人工验收后输入 {"type":"done"} > ')
            action = json.loads(raw) if raw else {"type": "wait", "ms": 800}
            reply = exchange(action)
    finally:
        p.stdin.close()
```

严格盲测时由独立宿主运行接口，将模型工具权限限制为截图和动作。只靠提示词无法防止一个有终端和浏览器调试权限的 Agent 查看内部状态。若需限制 Agent 自行点验收，布置者应在宿主侧拦截该操作，当前接口仅限制动作类型和范围。

### 排查和记录

- 用 `npm run test:browser` 可单独检查 Chrome、截图和鼠标链路。若运行环境禁止启动 Chrome 子进程，可以改用本页第一节的普通桌面窗口。
- 页面不动时，先确认显示「盲测中」、左键从画布内部起拖、上一次动作已经松开，检查微调开关。看不清时换视角并等画面稳定。
- 将首次通过率与同场重试分开记录。参考动作读取场景数据，只用于物理回归，不纳入视觉成绩。
- 本项目范围仅为仿真。请勿把这里的拖动坐标或截图接口直接映射到实体设备。实机需要独立的设备驱动、现场授权与安全验证。

可参考 [OpenAI Computer use 工具指南](https://developers.openai.com/api/docs/guides/tools-computer-use) 设计模型与宿主间的截图反馈循环。
