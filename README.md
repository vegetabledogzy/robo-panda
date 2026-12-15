# Panda Dojo · 双臂具身操作平台

在浏览器里用鼠标左键控制两台 Franka Panda。出题人拖动物件布置场景，操作者只看画面完成任务，最后由出题人验收。操作者可以是人，也可以是具备截图和鼠标拖动能力的 Computer Use Agent。

**[在线任务大厅](https://vegetabledogzy.github.io/panda-dojo/platform.html)** · [下载完整 ZIP](https://github.com/vegetabledogzy/panda-dojo/archive/refs/heads/main.zip) · [四关操作与评分](docs/TASKS.md) · [连接原生 MuJoCo](docs/MUJOCO.md) · [让 Agent 接手](docs/COMPUTER_USE.md#prompt)

[![Panda Dojo 四关演示预览](media/preview.gif)](https://vegetabledogzy.github.io/panda-dojo/platform.html)

## 观看演示，选择任务

| 任务 | 演示视频 | 打开对应场景 |
| --- | --- | --- |
| 三色堆叠 | [10.6 秒 · MP4](https://vegetabledogzy.github.io/panda-dojo/media/stack.mp4) | [逐层堆叠](https://vegetabledogzy.github.io/panda-dojo/index.html?task=stack) |
| 交换方块 | [19.4 秒 · MP4](https://vegetabledogzy.github.io/panda-dojo/media/swap.mp4) | [空垫交换与按键确认](https://vegetabledogzy.github.io/panda-dojo/index.html?task=swap) |
| 遮挡记忆 | [25.3 秒 · MP4](https://vegetabledogzy.github.io/panda-dojo/media/cover.mp4) | [盖杯与揭杯](https://vegetabledogzy.github.io/panda-dojo/index.html?task=cover) |
| 试管入架 | [13.5 秒 · MP4](https://vegetabledogzy.github.io/panda-dojo/media/tubes.mp4) | [直立插孔](https://vegetabledogzy.github.io/panda-dojo/index.html?task=tubes) |

视频用标准布局与脚本控制器生成，包含位置先验。每段都按物理轨迹离线渲染并加速，视角、灯光和字幕与操作页略有不同。它们用来说明任务流程，不能用作纯视觉 Agent 的成绩。

## 开始操作

1. 在线打开 [任务大厅](https://vegetabledogzy.github.io/panda-dojo/platform.html)，或解压 ZIP 后用桌面版 Chrome 打开 **platform.html**。选任务、难度和布局，点「进入仿真」。也可直接打开 **index.html** 进入工作台。网页已内置 MuJoCo 3.3.8 WebAssembly、Three.js 和 Panda 模型，启动后可离线运行。无需安装 Python 或 Node.js。
2. 先选「标准」和「俯视」。用左键布置物件，或点「随机布置」。点「开始盲测」后，物件布局锁定，拖动改为控制夹爪。
3. 在主画面空白处按住左键拖动，平移当前夹爪。竖条控制升降，开合条向右夹紧、向左张开。用「侧视」看高度，用「指尖俯视」对中心。
4. 完成后张开两爪、抬高，左爪回绿色圆环，右爪回蓝色圆环。等物件停稳，点「结束并验收」再点「确认结束」。

任务大厅的「Agent 指令」会生成当前关卡的中文提示词。复制后把仿真窗口交给支持截图与拖动的 Agent。

GitHub 的文件预览不会运行仿真。若浏览器限制本地文件，可在解压目录执行下面的命令，再打开 [本机页面](http://127.0.0.1:8000/)。

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

## 四个任务

| 任务 | 目标 | 主要难点 |
| --- | --- | --- |
| 01 三色堆叠 · `stack` | 底块留在原位，按指定色序叠三层 | 高度与层间对齐 |
| 02 交换方块 · `swap` | 借一个空垫交换红蓝方块，每次搬完按一次黄钮 | 时序、按下与释放 |
| 03 遮挡记忆 · `cover` | 从左到右盖杯，再按红、绿、蓝揭杯 | 记忆位置、避免碰动色块 |
| 04 试管入架 · `tubes` | 抓住彩色管帽，三支直立插入不同孔位 | 小间隙对准、松开后稳定 |

三个难度分别是标准、物理扰动和未知手感。可以分享 [试管入架任务页](https://vegetabledogzy.github.io/panda-dojo/platform.html#tubes) 或直接打开 [随机遮挡记忆盲测](https://vegetabledogzy.github.io/panda-dojo/index.html?task=cover&level=3&shuffle=1&start=1)。

## 按用途选择入口

| 想做什么 | 从这里开始 |
| --- | --- |
| 用现有的桌面 Agent 玩一局 | 发给它 [中文提示词](docs/COMPUTER_USE.md#prompt)，只授权当前仿真窗口 |
| 把自己的视觉模型接到鼠标上 | [截图与鼠标接口](docs/COMPUTER_USE.md#bridge) · [接口源码](agent/bridge.mjs) |
| 用 Python 读取双臂、改控制器 | [原生 MuJoCo 教程](docs/MUJOCO.md) · [导出脚本](tools/native.py) |
| 改任务和评分 | [场景](src/scene.js) · [末端控制](src/motion.js) · [评分](src/judge.js) · [绘制](src/display.js) · [鼠标输入](src/input.js) |

## 维护与边界

- 要离线使用任务大厅，请保留 platform.html、media 文件夹和 index.html。只使用仿真时保留 `index.html` 即可。修改源码时保留完整仓库。使用 Node.js 22 以上版本运行 `npm run build`，从已有网页提取依赖并重新生成网页和四个 XML。依赖哈希见 [assets.lock.json](tools/assets.lock.json)。
- `npm test` 包含构建一致性、物理参考动作、输入事件和动作校验。参考动作可读取物体状态，只用于回归测试。请单独统计纯视觉 Agent 的表现。
- [models](models) 是标准布局的原生 MJCF。请先按教程导出网格，并使用模型内的 home 关键帧初始化。
- 本项目只控制本地仿真，未包含实机驱动、远程桌面连接或模型密钥。任务受 RoboDojo 启发，采用独立规则和评分。组件来源与许可见 [NOTICE.md](NOTICE.md)。
