# 并行盲测 · robo-panda-parallel-1

[在线体验](https://vegetabledogzy.github.io/robo-panda/parallel.html?lang=zh) · [English](#english) · [冻结的评测代码](https://github.com/vegetabledogzy/robo-panda/tree/b6c007bbac2bbc34a546bc38b43e6f8267d1e1d0) · [物理判据](PHYSICS.md)

网页可同时操作 2 或 4 路场景，每路抽一道不同的题，仅供体验。需 HTTPS 或 localhost。浏览器在本机运行 MuJoCo WASM，每加一路都要占用额外 CPU、显存和内存。建议从 2 路开始。

**用屏幕坐标操作时，请先点该路的「放大」，操作或提交后点「返回多路」。** 桌面浏览器窗口建议至少 780 × 682 像素。缩略图经过缩放，部分自动化工具会读到缩放前的按钮坐标。

批量测评使用一个 Chrome 进程，每题新建独立浏览器上下文。模型服务可以自行用 GPU 批推理，物理仿真仍由各浏览器页面计算。

## 跑一轮

在仓库根目录使用 Node.js 22+、桌面 Chrome 和 WebGL。可选做两路自检，无需模型或密钥。每路取两帧、点击一次并交卷，预期两路均未完成任务。自检不计分。

```sh
npm ci --ignore-scripts
# 可选
npm run bench -- --smoke --workers 2
```

接入自己的视觉 Agent 适配器后执行以下命令。地址仅为示例。支持 1–16 路、1–100 轮、`drag` 或 `xyz`、`zh` 或 `en`。一轮最多请求模型 24,000 次。先确认服务吞吐与费用。

```sh
PANDA_AGENT=http://127.0.0.1:8000/act npm run bench -- \
  --workers 2 --rounds 1 --model my-agent --panel drag --lang zh
```

宿主向该地址并发 POST JSON。每个 `session` 独立保留视觉历史，`frame` 从 0 开始。只给模型屏幕和通用操作说明。禁止提供题号、计划、状态、源码、DOM、文件系统、终端、评分反馈或跨题记忆。

```json
{"session":"<uuid>","frame":0,"width":1440,"height":900,"png":"<base64 PNG>"}
```

HTTP 200 每次只返回一个 JSON 对象。坐标为截图左上角起算的整数像素。拖动至少 2 像素，等待 100–5000 毫秒。`done` 由宿主点击提交。

```jsonl
{"type":"click","x":734,"y":375}
{"type":"drag","x":600,"y":400,"toX":650,"toY":420}
{"type":"wait","ms":500}
{"type":"done"}
```

## 固定计分

- 每轮将 48 条指令随机排列，每题独立生成盲测布局。每个任务权重相同。不同轮次不保证布局相同。
- 独立计时 300 秒，最多 500 次操作。到时按原网页裁判的当前物理状态自动收卷。仅首试 100 分成功。部分分只供诊断。
- 成功率 = 首试满分数 ÷（48 × 预登记轮数）。保留所有轮次，另列四个任务组。暂停、复位、恢复、提前退出、非法动作、耗尽动作数和模型请求失败均记失败。不得重抽或选最好的一轮。
- 宿主错误保留在分母，整组无效且不签名。进程中途终止不会产出完整报告。记录故障场次，按预先约定的规则重测整组。缺题、重复题及汇总不符无法通过验证。
- `.local/reports/<run>/` 包含事先安排的 `plan.json`、逐题结果和 `report.json`。动作日志记录截图 SHA-256，不保存截图原图。记录模型和提示版本、语言、面板、Chrome、硬件、并发数、时延及每组分子分母。低帧率可能影响物理进度，比较时应保持条件一致。

## 可信发布与验签

沿用 MuJoCo 3.3.8 与 2.2.1 裁判。默认试跑允许使用重新构建的文件，报告标明 `strict: false` 和 `revision: null`。需要固定版本时，运行参数中加 `--strict --model 模型名`。指定挑战编号、签名或验签时自动启用严格模式。严格模式在启动前核对整份 `sim.html`、调度、鼠标输入、计分代码和依赖锁。固定的 `agent/rules.lock.json` SHA-256 为 `c9a5a1dad52d41478e36593822a6dec30a4be6e45b40a5cec4c851d8663c8b2a`。旧报告请使用[原版验签工具](https://github.com/vegetabledogzy/robo-panda/tree/1af53734cea930e7cc6f658015fdccdb8ad1863e)和对应版本的摘要。验证者从上方固定提交取得代码并独立确认该摘要。

独立评测方在隔离机器上生成一次 Ed25519 密钥，提前发布公钥和场次配置，预登记唯一编号。每个编号只接受一次完整运行。保管私钥、计划和场次日志，拒绝模型或参赛者访问。以下命令示例使用新建的私有目录，后续场次沿用密钥，替换编号。

```sh
umask 077
mkdir "$HOME/robo-panda-keys" && \
  openssl genpkey -algorithm ED25519 -out "$HOME/robo-panda-keys/host.pem"
openssl pkey -in "$HOME/robo-panda-keys/host.pem" -pubout -out trusted.pem
PANDA_SIGN_KEY="$HOME/robo-panda-keys/host.pem" \
PANDA_AGENT=http://127.0.0.1:8000/act npm run bench -- \
  --model my-agent --workers 2 --rounds 1 --challenge event-001
```

评测方发布原始 `report.json` 和同目录的 `report.json.sig`。验证者使用从评测方独立获取的公钥、预登记编号和可信版本执行下列命令，并核对场次配置。

```sh
node agent/parallel.mjs --verify report.json --public trusted.pem --challenge event-001
```

签名确认报告字节由持钥者签发。它无法证明不受信机器未作弊，也无法自动发现未登记的重跑、冒用模型名称或泄漏的私钥。项目未托管统一排行榜或官方签名服务。网页导出和参赛者自行签名只适合自测。

## English

[Web preview](https://vegetabledogzy.github.io/robo-panda/parallel.html?lang=en) runs two or four distinct local simulations over HTTPS or localhost. It is unranked. For coordinate input use a desktop window of at least 780 × 682 pixels. Click **Expand** before acting or submitting, then **Back to grid** to change scenes. Some tools report unscaled coordinates for thumbnails.

For controlled runs, install Node.js 22+, Chrome with WebGL and the locked dependencies. Optionally use the smoke command above to exercise two independent pages without a model. The browser runs MuJoCo WASM. GPU inference can be batched separately by your adapter.

Set `PANDA_AGENT` to your HTTP adapter and use the batch command above with `--lang en`. Use 1–16 workers, 1–100 rounds and either drag or XYZ. Each fresh context sends only a UUID, zero-based frame number, dimensions and a base64 PNG. Isolate histories by session. Respond with one click, drag, wait or done object as shown above. No privileged tools or state. A full round can use up to 24,000 requests.

Success is the number of first attempts scoring 100 divided by all 48 tasks times all preregistered rounds. Each round shuffles the full suite with fresh layouts. Time expiry grades the current state at 300 seconds. Interruptions, resets, invalid actions, agent errors and exhaustion of the 500-action budget count as failures. Host errors invalidate the run and prevent signing. No selective retries. Compare under matched hardware, concurrency, language, panel and model settings.

Local trials accept rebuilt files and record `strict: false` and `revision: null`. For fixed-version comparisons, pass `--strict --model NAME`. Challenges, signing and verification automatically enable strict mode. To verify a historical report, use its original evaluator revision.

Use the [pinned evaluator](https://github.com/vegetabledogzy/robo-panda/tree/b6c007bbac2bbc34a546bc38b43e6f8267d1e1d0) and lock digest above. An independent operator must control the host, register a unique challenge, publish the public key in advance and protect the signing key. Use the signing and verification commands above with the original report, detached signature and independently trusted key. Check configuration and challenge reuse separately. A signature authenticates the issuer and bytes only. Self-signed runs and local previews carry no official ranking.

## 参考设计 · References

[OSWorld](https://github.com/xlang-ai/OSWorld#evaluation) 的多环境运行、[WebArena](https://arxiv.org/abs/2307.13854) 的功能结果验证、[AndroidWorld](https://arxiv.org/abs/2405.14573) 的状态判定。这里的任务、时限和统计规则由 robo-panda 定义，成绩不能与上游榜单直接比较。
