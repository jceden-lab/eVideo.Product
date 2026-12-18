# EVIDEO-V2-C3 剪辑体验与端到端验收证据（2026-12-17）

- 环境：Windows x64 **开发机**（非干净机/安装包验收）；锁定 `bun@1.4.4`（`toonflow/.hutch/toolchains/bun/1.4.4/windows-x64/bun.exe`）；Node 24.19.0 仅用于既有 Node 策略测试。
- 构建：当前工作区源码执行 `bun run build:desktop`；桌面构建标识 `70h0q2jiku1e`；`eVideo-Setup.tar.zst` SHA-256 `62691a8db3e02d27de988142c7b8d26eb62575e081a07b46a979e44190169e15`（82,332,622 字节）。证据副本见 `data/desktop-build-final.log`、`data/baseline.json`。
- 输入：全部为隔离目录新生成的合成素材（`testsrc`/`sine`）：A 640×360/30fps/4s 有音轨，B 360×640/25fps/3s 无音轨/SAR 2:1，C 1280×720/30fps/30s 有音轨；无真实模型调用、无外发网络、无正式用户项目。
- FFmpeg：`%LOCALAPPDATA%\local.evideo.desktop\stable\data\ffmpeg\win32-x64` 的固定 6.1.1 复制进隔离 `data/ffmpeg/win32-x64`（`mode=download`，`origin=download`），不使用系统 FFmpeg。
- 隔离根：`C:\Users\love_\eVideoAcceptance\c3-edit-20261217-final`（UI 全流程与异常）；`C:\Users\love_\eVideoAcceptance\c3-worker-crash-20261217-final`（Worker 线程崩溃注入）。回环合成 Chat：`127.0.0.1:18656`（仅 `probeEditMedia` / `submitEditPlan` 受治理工具，日志 `data/synthetic-agent-calls.ndjson`）。
- 脱敏：证据不包含密钥、Cookie、凭据、真实用户项目路径或未处理敏感画面；`data/baseline.json` 含当时 git 状态快照（仅文件名）。

## 1. 自动化验证与构建

| 验证 | 命令 | 结果 |
|---|---|---|
| C2 剪辑核心回归 | `bun test --tsconfig toonflow/apps/server/tsconfig.json verification/editing.test.ts`（bun 1.4.4） | 12 pass / 0 fail |
| **C3 新增剪辑体验/恢复测试** | 同上 `verification/editingC3.test.ts` | 4 pass / 0 fail |
| 工程模型回归 | `verification/projectModel.test.ts` | 7 pass / 0 fail |
| Creative Plan v2 回归 | `verification/creativePlanV2.test.ts` | 20 pass / 0 fail |
| Creative Plan v1 / 创作工具回归 | `creativeRuns.test.ts` + `klingVideo45.test.ts` + `verificationTools.test.ts` | 21+8+4 pass / 0 fail |
| Node 策略测试 | `node --test verification/creativePolicy.test.ts verification/localGatewayPolicy.test.ts` | 13 pass / 0 fail |
| Server / Web / Desktop typecheck | `bun run --cwd toonflow/apps/{server,web,desktop} typecheck` | 全部通过 |
| Server / Web build | `bun run --cwd toonflow/apps/{server,web} build` | 通过 |
| Desktop build | `bun run build:desktop`（bun 1.4.4） | 通过，见 `data/desktop-build-final.log` |

`verification/editingC3.test.ts` 覆盖：真实 FFmpeg 渲染期间 `progress.percent` 中间值可见；并发 4 次 `startEditRender` 只产生 1 个任务、重复启动返回同一任务；`.evideo-render` 旧暂存不被新任务覆盖；全局并发额度占满时 queued 任务不被状态查询误判为 interrupted 且取消后不会复活；项目导出 ZIP 排除 `.evideo-render` 并保留 `assets/editing/*.mp4`；隔离终止 ffmpeg 子进程后计划转 `failed`（`lastError=EDIT_RENDER_FAILED`）且显式重试成功。

完整输出见 `data/tests-bun.txt`、`data/tests-node.txt`、`data/typecheck-build-tests.txt`。

## 2. 真实桌面 UI 验收（构建 70h0q2jiku1e）

以下均由真实 Electrobun 桌面窗口执行点击/输入（Computer Use），截图位于 `screenshots/`：

| 场景 | 实际结果 | 截图 |
|---|---|---|
| 对话提出剪辑需求 → Agent 生成结构化 EditPlan | 合成 Chat 依次调用 `probeEditMedia` → `submitEditPlan`；卡片显示第 1 版、标题、请求、1280×720/30fps 输出、总时长 5.00 秒、3 个片段（素材文件名/相对路径/「原始素材」标签/裁剪区间/成片位置） | `01-plan-draft-v1.png` |
| 内联调整片段 | 点击「修改片段」：把片段 2 起始 300 ms 改为 200 ms、取消勾选片段 3「启用」→ 保存修改 → 卡片变为第 2 版，总时长 4.10 秒，片段 2 裁剪 200 ms→1.80 秒，片段 3「已停用（不参与成片）」 | `02-plan-edit-form.png`、`03-plan-rev2-after-edit.png` |
| 确认审批 | 点击「确认并批准」→ 状态「已批准」、已批准第 2 版、2 个输入快照、审批时工程 revision 6；按钮变为「开始渲染」 | `04-plan-approved.png` |
| 启动渲染、真实进度 | 点击「开始渲染」→ 渲染任务卡片显示「渲染中」、进度条与「正在本机 FFmpeg 渲染…（N%）」；完成后显示「已完成」 | `05-plan-rendering.png`、`05b-render-progress.png`（注：UI 1.5s 轮询对 4.1s 成片只截到 0%；中间百分比由 `editingC3.test.ts` 对 `progress.percent` 直接断言，渲染任务记录见 `data/main-renderjob-succeeded.json`） |
| 成片定位、Asset 登记 | 卡片显示「成片 · 派生剪辑结果」「已登记为项目素材」、`assets/editing/<planId>/<jobId>.mp4`、1280×720/30fps/4.10 秒/含 AAC/素材 ID/派生自两个输入素材；`project.json` 中 Asset `origin=derived`、`derivedFrom` 为 A/B、sha256 与文件逐字节一致；FFprobe 实测 H.264/yuv420p/1280×720/30fps/SAR 1:1 + AAC 48k stereo 4.100s | `06-plan-succeeded.png`、`data/main-success-summary.json` |
| 播放成片 | 在卡片内既有 `videoPlayer` 点击播放，显示测试画面，时间从 00:00→00:01 / 00:04，出现暂停按钮 | `07-final-playing.png` |
| 保存成片 | 点击「保存成片…」→ 原生另存对话框 → 保存到隔离 `exports/c3-final-output.mp4`；大小 157,106，SHA-256 `1a769c…e9e29` 与登记 Asset 一致 | 对话框为系统模态，未截图；见 `data/main-success-summary.json` |
| 导出项目 ZIP | 点击「导出项目 ZIP」→ 另存到 `exports/c3-project-export.zip`（1,818,960 字节）；13 个条目，含 `project.json`、`assets/editing/55b5e1ec-…/c2cccebc-….mp4` 与 3 个原始素材，`.evideo-render*` 条目数为 0；解出的 `project.json` 保留 1 个 plan、4 个 Asset | `data/project-roundtrip-from-export.json` |
| 页面刷新 F5 | F5 后重新打开 AI 对话：卡片恢复为「剪辑计划 · 第 2 版」「已完成」、成片路径与播放器仍在，无重复渲染 | `08-after-f5-refresh.png` |
| 关闭并重新打开桌面应用 | `stop-desktop` → `start-desktop` → 打开项目与 AI 对话：卡片恢复「已完成」及成片/播放器（会话与计划从磁盘恢复） | `09-after-app-restart.png` |

## 3. 异常与恢复（真实桌面 UI + 数据核对）

| 场景 | 实际结果 | 截图/数据 |
|---|---|---|
| 用户取消正在执行的任务 | 1080p/30fps 长片段开始渲染 → 点击「取消渲染」→ 卡片「已取消」终态、`EDIT_RENDER_CANCELLED：用户已取消渲染`、无重试按钮；renderJob `cancelled`，计划 `cancelled`，暂存文件已清理、无输出 Asset | `05-plan-rendering.png`、`10-plan-cancelled.png`、`data/final-plans-and-jobs.json` |
| 关闭应用导致 running 中断 + 重启恢复 | 60s/1080p 任务运行到 86.5% 时 `stop-desktop` → 重开：卡片显示「失败 / 已中断（需确认后重试）」与 `EDIT_RENDER_INTERRUPTED：上次渲染在应用退出时中断，需用户确认后重试`、「重试渲染」按钮；不自动重跑 | `11-plan-interrupted.png`、`data/interrupt-job-running.json` |
| 显式重试 | 点击「重试渲染」→ 新 `renderJobId`、新暂存路径、新最终路径；12s 内 `succeeded`，输出 1920×1080/30fps/60s，Asset 登记为 derived；旧中断任务仍 `interrupted` 且旧暂存保留 1,310,768 字节（新任务未覆盖） | `12-plan-retry-succeeded.png`、`data/interrupt-retry-summary.json` |
| 渲染失败状态 | 隔离杀死本次 `data/ffmpeg/win32-x64/ffmpeg.exe` 子进程 → 卡片「失败 / 渲染失败」、紧凑错误摘要 `EDIT_RENDER_FAILED：ffmpeg exited with code 255…` +「查看技术细节」+「重试渲染」；重试后成功 | `13-render-failed.png`、`data/final-plans-and-jobs.json` |
| Asset 登记失败只重做登记、不重新渲染 | 渲染中临时移走 `project.json` → finalize 失败后任务停在 `finalizing`（`PROJECT_NOT_INITIALIZED`），随后恢复文件；同一任务自动完成验收/发布/登记为 `succeeded`，该计划只有 1 个 renderJob、无重新渲染 | `data/final-plans-and-jobs.json`（「登记测试 · 长片段」jobs=1） |
| finalizing 阶段应用重启恢复 | 同上让 finalize 失败于 `finalizing` → 停应用 → 恢复 `project.json` → 重开应用，打开项目后 reconcile 自动完成登记（同一 job `27be3dad…`），卡片「已完成」并显示成片 | `15-restart-finalize-recovered.png`、`data/final-plans-and-jobs.json` |
| Worker 线程崩溃（隔离副本） | 在独立隔离根的仅验收副本里给 `Resources/app/bun/ffmpegWorker.js` 注入“收到 execute(run) 后 200ms 退出”：任务转 `interrupted`、`EDIT_RENDER_INTERRUPTED`（details `FFmpeg 工作线程已退出（1）`）、计划 `failed` 且 `lastError=EDIT_RENDER_INTERRUPTED`、暂存保留；移除注入后 REST 显式重试 → 新 job `succeeded` | `data/worker-crash-result.json`、`data/worker-crash-prep-summary.json` |
| 重复点击不产生重复任务 | UI 操作按钮 busy/loading 防重；自动化并发 4× `startEditRender` 只创建 1 个 job；排队与取消竞态有状态守卫 | `data/tests-bun.txt`（editingC3.test.ts） |

## 4. 本轮发现并最小修复的 C2 缺陷

1. **渲染失败后计划卡在 `rendering`**：`settlePlanFromJob` 把含 `details` 的渲染错误写入 `project.json.editPlans[].lastError`，而工程 schema 的 `editPlanErrorSchema` 仅允许 `code/message/at`，整条补丁被严格 schema 拒绝且被 `.catch(()=>{})` 吞掉 → 计划永久 `rendering`、重试报 `EDIT_PLAN_STATE_INVALID`。修复：写计划 `lastError` 时仅保留 `code/message/at`，错误细节保留在 renderJob。
2. **queued 任务被状态查询误判为 interrupted**：`reconcileRenderJobs` 只检查 `activeJobs`，不检查进程内排队队列；并发额度占满时轮询会把仍在排队的任务转中断。修复：`isTrackedInMemory` 同时检查 activeJobs 与 queue。
3. **排队竞态**：`runJob` 进入 `running` 未校验磁盘状态，已取消的 queued 任务可能被改回 running。修复：仅当 `current.status === "queued"` 时才转 running。
4. **并发重复启动**：同一计划并发 `render/start` 可能留下一个活动任务 + 一个孤立失败记录。修复：对同一计划 `startEditRender`/`retryRenderJob` 使用进程内串行锁，重复请求得到已有任务。
5. **暂存空目录残留**：`rm(dirname(staging))` 未带 `recursive`，Windows 上无法删空目录。修复：为系统生成且经 `assertInsideStaging` 校验的任务目录使用 `rm(..., { recursive: true, force: true })`。
6. **UI 动作错误被立即清除**：操作失败后 `run()` 的 `finally` 调用 `load()` 清空了错误提示。修复：重新加载与错误保留分离，动作错误在刷新后仍显示。
7. **UI 缺少最终产物体验**：原卡片只有素材短 ID；新增输入素材路径/来源标签/成片位置、内联片段编辑、进度百分比文案、失败摘要与折叠细节、成片播放器、保存成片/定位/导出 ZIP。

## 5. C3 修改与新增文件

- 修改：`toonflow/apps/server/src/utils/editing/renderJobs.ts`（上述 1–5 修复）
- 修改：`toonflow/apps/web/src/components/agent/editPlanCard.vue`（完整卡片体验，复用现有 `videoPlayer`、`workspaceFiles`、`saveFile`）
- 修改：`toonflow/apps/web/src/lib/editModel.ts`（`updateEditPlan` 类型与错误字段）
- 新增：`verification/editingC3.test.ts`（4 项 C3 自动化测试）
- 新增：`verification/evidence/editing-c3-20261217/harness/{c3SyntheticEditingServer.ts,c3PrepareRoot.ts}`（回环合成 Chat 与隔离夹具）
- 新增：`verification/evidence/editing-c3-20261217/{README.md,data/*,screenshots/*}`（本证据）
- 修改：`docs/eVideoV2EditingArchitecture.md`（第 16 节 C3 记录）

未修改数据库、第二套 Asset 系统、代理媒体系统、FFmpeg Worker 内部实现、通用 ffmpeg 工具策略；未新增变速/多轨/转场/字幕/水印/关键帧/混音。未新增无必要治理文档。

## 6. 已知限制与未完成事项

- 人工验收在 **开发机** 的真实桌面窗口上完成，未在新干净机/正式安装包上重复全流程；构建用 `eVideo-Setup.tar.zst` 隔离解包，不是 NSIS 安装验收。
- 创建 EditPlan 的入口仍为对话 Agent（或 REST）；卡片本身支持查看/内联编辑/审批/开始渲染/取消/重试/播放/保存/导出，但**不支持在无模型时从卡片“新建”一个空白计划**（原 C1 建议的可选项未实现）。
- `finalizing` 阶段在项目恢复可读后，reconcile 会立即自动完成登记，因此 UI 上「验收登记中 / 重试登记」按钮的**人工点击**未单独触发（C2 的 `finalizing` 显式重试登记与幂等由 `verification/editing.test.ts` 覆盖；C3 数据核对确认同一 job 未重新渲染）。
- UI 轮询间隔 1.5s，4.1s 主成片与快速渲染在界面上只截到 0% 进度帧；真实中间百分比由 `editingC3.test.ts` 断言及 `progress.percent` 持久化数据证明，长任务的 0→86.5% 可在 renderJob 记录中复核。
- Worker 崩溃为隔离副本中由验收脚本注入的真实线程退出（非产品代码），未在正式安装包上做同类注入。
- 取消为终态（按既有设计）；取消后继续需要重新提交剪辑需求，卡片不提供“复制为新草稿”。

## 7. 最终判定

`EVIDEO_V2_C3_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS`
