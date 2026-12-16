# robo-panda · 练习题组

[全部任务](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=zh)　[七题体验](https://vegetabledogzy.github.io/robo-panda/workshop/?lang=zh&v=practice-1&ids=pour,wipe,fold,drawer,ink,insert,seal)　[English](https://vegetabledogzy.github.io/robo-panda/tasks.html?lang=en)

## 两分钟上手

1. 在任务库里点一个动作或场景。比如选「柔性操作」可以看到六种衣物和布料，再选「工厂」就只剩无尘布。点「练习」单独做一道。
2. 想跑一组，用「开始」就能按顺序做完当前筛选。也可以跨场景勾选题目，按勾选顺序开始。「复制题组链接」只分享任务和顺序，不带成绩。刷新可继续当前标签页已提交的进度，正在操作的一题会重新开始。
3. 在画面中拖动机械臂。倒水时把橙圈拖到杯口中央，按住倾倒，留出松手后最后一段水流。擦拭要先压下，再来回拖动。折叠时两臂已经夹住近侧两角，先抬起，再向远端送。看完示范，点「自己试试」从初始状态开始。
4. 完成后点「提交本题」，自动进入下一题。可以随时「看结果」或「继续」。查看逐题表，点「复制汇报」或「下载 CSV」。结果留在浏览器中。

## 如何汇报

本页提供公开可练习的固定题组，版本为 `practice-1`。共 100 个任务 ID，按动作机制归为 36 种题型。

| 来源 | 数量 | 内容 |
| --- | ---: | --- |
| motion | 42 | 倾倒、擦拭、双臂对折、推抽屉、运笔、插装、沿槽点胶，每类 6 种条件 |
| core | 48 | 原标准题目的固定布局练习 |
| table | 6 | 有额外干扰物的餐桌版本，ID 带 table- 前缀 |
| desk | 4 | 手工桌的选取、排序、交换和收纳 |

建议写明题组链接、操作者或模型版本、语言、是否看过示范、重试次数、通过数与选题总数。成绩按提交时状态记录。只有 100 分通过，未提交和跳过保留在分母中。多动作任务会出现在多个动作分组里，总数只算一次。CSV 逐行记录任务 ID、来源、动作、场景、状态、得分、时间、重试次数与链接。示范不生成测评记录。练习支持反复尝试，不作为正式盲测成绩。正式报告请使用[原始盲测](../README.md)、[餐桌](../tabletop/)或[手工桌](../extra/README.md)各自的协议。

## 本地及 Linux

在项目根目录运行 `python3 -m http.server 8000 --bind 127.0.0.1`，用支持 WebGL 和 WebAssembly 的浏览器打开 [任务库](http://127.0.0.1:8000/tasks.html?lang=zh)。分享给其他人时使用上面的在线地址。在本地从题组链接复制问号后的参数即可复用顺序。

Node 22 及以上可从项目根目录运行 `node workshop/check.mjs` 做离线回归测试。它检查任务 ID、筛选、分母、CSV 和 42 条示范轨迹，不会调用模型或产出 Agent 成绩。已有并行盲测命令的题库范围保持不变。

## 物理和扩展

- MuJoCo 推进双臂关节、刚体碰撞、滑轨和工具接触。新题从已夹住工具或衣角的状态开始，主要考察持续控制。倾倒根据实际腕角、余量、液滴轨迹和杯口相交计量。布料用带固定远端和接触平面的粒子约束网格，近端跟随两个实际夹爪位置。污渍和轨迹按表面覆盖估算。这些是简化模型，不用于流体力学、布料参数或工业工艺标定。
- 装配间隙、容器尺寸、目标量、布料尺寸和污渍分布见 [tasks.mjs](tasks.mjs)。同类型新布局需设置唯一 ID、动作和场景。新机制在 [engine.mjs](engine.mjs) 增加物理与判分，在 [view.mjs](view.mjs) 和 [controls.mjs](controls.mjs) 接入视图和控件，并在 [demo.mjs](demo.mjs) 添加普通控制指令轨迹。变更评分或已发布的布局时更新 [library.mjs](library.mjs) 中的版本及回归用例。
- 复用原有任务时，[scene.html](scene.html) 只在当前练习窗口装载对应的布局和判分。原有单文件、盲测页面和历史记录不参与写入。杯、盘、碗的可视网格和纹理由 Poly Haven 的 [Tea Set 01](https://polyhaven.com/a/tea_set_01) 和 [Wooden Bowl 02](https://polyhaven.com/a/wooden_bowl_02) 适配，许可 CC0。渲染网格不改变原始碰撞形状。其余来源见 [NOTICE](../NOTICE.md)。

