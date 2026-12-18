# EVIDEO-V2-PHASE2-E2E-ACCEPTANCE · 端到端人工验收证据

日期：2026-12-17（Asia/Shanghai）

## 1. 最终判定

```text
EVIDEO_V2_PHASE2_E2E_ACCEPTED_WITH_LIMITATIONS
```

核心闭环在**同一桌面应用、同一创作工程、同一连续对话**中成立：新建工程 → Creative Plan v2 → 用户确认 → 3 组 Mock 图片/视频与 Asset 登记 → 同一对话要求剪辑 → Agent 自行读取 `project.json` 发现并探测 3 个镜头视频 → EditPlan → UI 修改片段 → 审批 → 本地 FFmpeg 8 秒成片 → 播放/另存/导出 ZIP → F5/关闭重开恢复。

无阻断缺陷，本轮未改产品源码。限制、边界和负责人待决事项见第 7–9 节；**不得据此宣布原战略完整 V2.0 门禁全部通过**。

## 2. 基线与环境

| 项目 | 实际值 |
| --- | --- |
| 仓库 / 分支 / HEAD | `E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product` / `V1.0.0.0_dev` / `327705043a4769e7a8b1e65765b270045d75c582`；上游 `origin/V1.0.0.0_dev`，领先 5、落后 0 |
| 工作区保护 | 开工时 25 个已跟踪修改 + 78 个未跟踪文件（Git 状态折叠目录）；包含既有 A1/A2/C2/C3 未提交工作及验收开始前 19:39–19:40 更新的三份 V2 文档。未 reset/clean/restore/checkout/rebase/merge/commit/push；本轮只新增本证据目录 |
| 工具链 | 全局 `bun 1.3.13`，验收锁定 `toonflow/.hutch/toolchains/bun/1.4.4/windows-x64/bun.exe`（`doctor` 校验 1.4.4 与 `packageManager` 一致）；Node `v24.19.0` |
| 构建 | 当前源码归档 `toonflow/build/desktop/app/stable-win-x64/eVideo-Setup.tar.zst`，82,332,622 字节，SHA-256 `62691a8db3e02d27de988142c7b8d26eb62575e081a07b46a979e44190169e15`，构建标识 `70h0q2jiku1e`；最新产品源码修改 18:27，早于 18:30 归档，本轮未重建 |
| 验收机 | Windows x64 **开发机**，非干净机、非正式 NSIS 安装包验收 |
| 隔离根 | 主流程 `C:\Users\love_\eVideoAcceptance\phase2-e2e-20261217-main`；迁移验证 `C:\Users\love_\eVideoAcceptance\phase2-e2e-20261217-migrated` |
| 项目 | 主工程 `phase2-story`，projectId `eb68002d-2f7d-48d0-b7bb-299219561ed7`；通过真实首页「新建项目」选择隔离空目录后初始化 `project.json`（revision 1） |
| FFmpeg | 从 `%LOCALAPPDATA%\local.evideo.desktop\stable\data\ffmpeg\win32-x64` 复制固定 **6.1.1** 到隔离 `data/ffmpeg/win32-x64`，设置 `ffmpeg.mode=download`；FFmpeg/FFprobe 哈希见 `data/fixture-prep-summary.json`，不走系统 FFmpeg |
| 回环 Chat | `127.0.0.1:18668`，OpenAI-compatible 合成 Chat `wp07-synthetic-chat`，仅驱动受治理工具；日志 `logs/synthetic-agent-calls.ndjson` |
| Mock 媒体 | 仅在隔离解包副本注入 `__evMockMediaCatalog`，返回验收方生成的 3 张 PNG 与 3 段 H.264/AAC MP4；provider=`loopback`，model=`mock-image|mock-video`；无真实供应商/模型调用、无费用、无外发 |
| 合成输入 | 故事《风车镇的星灯》及全部提示词/素材均为本次生成的合成数据；未打开正式用户项目、未读取正式用户数据、未保存密钥 |

安全边界：未新增云服务、数据库、第二套 Asset/任务系统，未下载执行动态 Provider/插件，未启用共享或上游更新，未修改正式数据。验收完成后主/迁移桌面进程均已停止，合成 Chat 服务已停止；隔离根保留供复核。

## 3. 证据类型说明

- **真实桌面 UI**：Electrobun 桌面窗口内的点击、输入、滚动、F5、关闭/重启、界面状态与截图；自动化只通过 `cua_repl` 驱动。
- **测试夹具（非产品功能）**：隔离解包副本的 Mock 媒体注入、合成 Chat 服务、测试目录复制、FFmpeg 复制、证据目录生成。
- **系统另存为**：由产品「保存成片…」「导出项目 ZIP」按钮打开真实 `saveFileDialog.exe` 系统对话框；因 CUA 窗口清单未暴露该独立 helper 窗口，使用 `harness/driveNativeSaveDialog.ps1` 仅在该真实对话框内粘贴隔离绝对路径并回车，随后由产品保存文件。不是直接写内部分支或伪造导出。
- **自动化/文件检查**：`bun test`、Node 策略测试、FFprobe、FFmpeg `volumedetect`、SHA-256、ZIP 解包比对、JSON 断言。
- **Mock Agent/模型结果**：Chat 为回环合成器，图片/视频模型为验收 Mock；不能表述为真实模型生成或真实 LLM 推理质量。

## 4. E2E-01 至 E2E-07 逐项结果

| 用例 | 结果 | 真实桌面 UI 动作与观察 | 数据/文件核对 | 备注 |
| --- | --- | --- | --- | --- |
| E2E-01 新建工程和故事创作 | **PASS_WITH_LIMITATION** | 首页点击「新建项目」→ 原生目录选择 `workspaces\phase2-story` → 进入工程 → 打开 AI 对话 → 输入故事创作需求；合成 Agent 先 `read project.json`，再提交 Creative Plan v2；卡片显示故事《风车镇的星灯》、角色 2、场景 2、镜头 3（顺序 1/2/3）、待用户确认。 | 初始 `project.json` revision 1；计划创建时仍为 revision 1（未执行）；执行后 story 标题正确、characters=2、scenes=2、shots=3 且 order 唯一、场景/角色/镜头引用可解、`outputAssetIds` 各 1 个。 | 无独立 Story/Characters/Scenes/Shots 实体浏览/编辑页；数据经 Creative Plan 卡片与 `project.json` 快照核对，详见 `data/project-after-generation.json`。 |
| E2E-02 多镜头 Creative Plan | **PASS** | 计划卡片显示「多镜头创作计划 · 第 1 版」「等待确认」、17 步、依赖、来源 Run、工程 revision、3 图/3 视频、各步骤模型/任务 ID；未确认前无执行按钮/无媒体任务；点击「确认并执行」后自动追加确认消息，Agent 调 `executeCreativePlan`，卡片到「已完成」。 | 确认前 `data/creative-plan-proposed.json` status=`proposed`、17 步均 `pending`、无 approval、无媒体任务文件；执行后 `data/creative-plan-final.json` version=2 revision=36 status=`completed`、17 步全 `succeeded`、27 条依赖边；3 个视频步骤 `firstFrameFromStepId` 分别指向同镜头图片步骤；6 个媒体任务全部唯一且成功。 | 未发现重复提交；同一镜头图片→视频首帧关系在计划记录与 3 个 video task 的 `firstFrame` 中均成立。 |
| E2E-03 多镜头媒体生成 | **PASS** | 多镜头执行时卡片显示每步完成、任务 ID、图片预览与视频路径；最终 3 张图片 + 3 段视频。 | 6 个 `mediaTasks`：3 image + 3 video 全 `succeeded`，provider=`loopback`，model=`mock-image/mock-video`，video 均有首帧；Mock 日志恰为 3 组 image + 3 组 video 的 start/done（无重复）；3 个镜头视频登记为 `assets/generated/*.mp4`、`origin=original`，SHA-256 分别等于合成 fixture `video-01/02/03.mp4`：`1463c00b…a610`、`3fd27369…f7aa`、`d90ad5a3…2843`。3 张 PNG 是未登记 Asset 的中间媒体产物。 | `data/project-after-generation.json`、`data/mock-media-calls.ndjson`、`data/acceptance-state-summary.json`。 |
| E2E-04 从创作自然进入剪辑 | **PASS（回环合成 Agent）** | **没有新建项目、没有切换工程、没有切换对话、没有给出 Asset ID/路径**；在同一对话输入「把前面 3 个镜头已经生成并登记的镜头视频按镜头顺序合成最终成片」。合成 Agent 依次：`read project.json` → 从 `shots[].order` + `outputAssetIds` + `kind/origin` 选 3 个原始视频 Asset → `probeEditMedia` ×3 → `submitEditPlan`；卡片显示 3 个片段、正确路径/原始素材标签/裁剪区间/总时长 9.00 秒。 | `logs/synthetic-agent-calls.ndjson` 的 `project-discovery` 事件记录：用户消息 `userUuidCount=0`，自动发现 3 个 ordered shot videos；随后 3 次 `probeEditMedia` 和 1 次 `submitEditPlan`；`data/agent-contract-observed.json` 记录真实系统提示与工具列表包含 `read`、`probeEditMedia`、`submitEditPlan` 及素材约束；EditPlan Asset 顺序与 shot 1/2/3 对应。 | 真实 LLM 的意图理解/选材鲁棒性未验证；本轮证明产品治理链路与工具契约支持自然进入剪辑，且无需用户提供 ID/路径。详见第 5 节。 |
| E2E-05 剪辑审批和成片生成 | **PASS** | 卡片 draft 第 1 版 → 点击「修改片段」→ 在 UI 将片段 2 起点 `0→500 ms`、片段 3 终点 `3000→2500 ms` → 保存，卡片变「第 2 版」总时长 8.00 秒 → 点击「确认并批准」显示已批准第 2 版、3 个输入快照、审批时工程 revision 14 → 点击「开始渲染」，卡片显示「渲染中」、0% 进度条、本机 FFmpeg；完成后显示「成片 · 派生剪辑结果 / 已登记为项目素材」、路径、1280×720 30fps 8.00 秒、含 AAC、素材 `fe5cdb21`、派生自三个输入。 | EditPlan id `72571fb9-82b7-4a44-be7b-2a1328b3e447` rev2 status=`succeeded`，审批摘要绑定 rev2、工程 id、3 输入快照；renderJob `b5b01832-9d46-4179-9c47-967a6c7cee74` succeeded，输出 Asset `fe5cdb21-7254-42c8-b34f-b0e249dfabf3` `origin=derived`、`derivedFrom` 为三个原始视频；原始文件哈希未变；`.evideo-render` 空。 | FFprobe 实测 H.264/yuv420p 1280×720 30fps 8.000s + AAC LC 48k stereo；`volumedetect mean=-24.1 dB max=-15.9 dB` 非静音；输出 217,907 字节，SHA-256 `a9992470785c3b8ae4be08abee0fb567771c01b201ddd4bdf0bbed746101bce6`。 |
| E2E-06 成片预览和交付 | **PASS** | 卡片播放器点击播放：截图显示 00:02/00:08（SHOT 01）、拖动/定位到 4 秒为 SHOT 02 – WORKSHOP、5–6 秒为 SHOT 03 – STARLIGHT，直到 00:08/00:08；点击「保存成片…」原生另存到隔离 `exports/phase2-final-output.mp4`；点击「导出项目 ZIP」另存到 `exports/phase2-project-export.zip`。 | 导出 MP4 217,907 字节，SHA-256 与登记派生 Asset 完全相同；ZIP 417,536 字节，16 个条目，含 `project.json`、3 个原始镜头视频、3 张中间 PNG、1 个派生 MP4、画布与 `.agent/sessions` 合成对话；`.evideo-render*` 条目=0；ZIP 中 `project.json` 与工作区逐字节一致；4 个 Asset 文件存在且 SHA-256 全部匹配，派生 Asset 来自 3 个输入；ZIP 内派生成片条目哈希也等于 `a999…bce6`。 | `data/export-verification.json`、`data/zip-verification.json`、`data/ffprobe-output.json`、`data/audio-volumedetect.txt`、`screenshots/11–14`。 |
| E2E-07 工程恢复和连续性 | **PASS_WITH_LIMITATION** | F5 刷新后重新呈现同一工程与 AI 对话：Creative Plan 卡片仍为「第 36 版 / 已完成 / 批准第 1 版 / 执行 Run 92812705」，EditPlan 第 2 版仍「已完成/已批准/已登记派生素材」，播放器仍显示成片。关闭桌面应用（`stop-desktop`）再启动并打开同一工程、同一对话后，两类卡片和成片播放器均恢复。 | 同数据目录、同工程路径时 Creative Plan 记录（dataDir `creativeRuns`）、renderJob（dataDir `renderJobs`）、mediaTasks 均在，恢复正常；`project.json` 的 3 shots、2 chars、2 scenes、4 assets、1 EditPlan 一致。 | **迁移边界**：按导出 ZIP 内容手工复制到新隔离根/新数据目录（测试夹具，不是产品导入）后打开，同一对话仍可从 `.agent/sessions` 恢复，EditPlan 仍显示已完成且派生 Asset 文件存在，但 Creative Plan 卡片显示 `Request failed with status code 404`；因新 dataDir 无 renderJob，成片播放器未渲染且保存/定位路径不可用。产品无本地 ZIP 导入 UI。见第 7 节与 `data/migration-observation.json`。 |

## 5. 关键结论（回答核心问题）

1. **是否真正完成同一工程、同一对话的连续创作？** 是。本验收从真实首页新建同一工程开始，整个主流程未创建第二工程、未换对话，Creative Plan 与 EditPlan 连续出现在同一会话，使用同一 projectId 与同一组 Asset。
2. **Agent 是否成功选择 A2 生成的素材？** 在回环合成 Agent 中成功。Agent 通过普通 `read` 读当前 `project.json`，从 `shots[].order`、`outputAssetIds` 与 `kind=video/origin=original` 自动得到按镜头排序的 3 个 Asset；再逐个 `probeEditMedia` 取得时长/画幅/音轨/哈希。**用户消息中 UUID 数量为 0，未提供 Asset ID、文件路径，也未手动搬运素材。**
3. **是否成功使用这些素材生成 EditPlan？** 是。`submitEditPlan` 的 3 个 clips 的 assetId 与 shot 1/2/3 的 `outputAssetIds` 一一对应，输出 1280×720/30fps/MP4/H.264/AAC/contain；UI 成功在片段级修改裁剪并生成 rev2；审批摘要与渲染输入的 3 个快照一致。
4. **真实模型意图理解**：未验证（本轮使用回环合成 Chat，符合零费用边界）；不能将本轮结果表述为真实 LLM 在复杂上下文下稳定选材的证明。

## 6. 实际核验的产物与哈希

- 主要 ID：Creative Plan `d80c16f0-4dee-4bc5-b819-cef5d8da71d6`；EditPlan `72571fb9-82b7-4a44-be7b-2a1328b3e447`；renderJob `b5b01832-9d46-4179-9c47-967a6c7cee74`；派生成片 Asset `fe5cdb21-7254-42c8-b34f-b0e249dfabf3`。
- 成片路径：工作区 `assets/editing/72571fb9-82b7-4a44-be7b-2a1328b3e447/b5b01832-9d46-4179-9c47-967a6c7cee74.mp4`。
- FFprobe：容器 `mov,mp4,m4a,3gp,3g2,mj2`；视频 H.264/yuv420p 1280×720 30/1 fps 8.000s；音频 AAC LC 48 kHz stereo 8.000s。
- 派生 Asset / 工作区成片 / 另存 MP4 / ZIP 内派生成片 SHA-256 四者均为 `a9992470785c3b8ae4be08abee0fb567771c01b201ddd4bdf0bbed746101bce6`。
- ZIP：417,536 字节，16 条目，`project.json` 与工作区最终快照逐字节一致；`stagingEntryCount=0`；`data/zip-verification.json` 的 4 个 Asset 检查全部 `match=true`。
- 16 项只读状态断言（`data/state-assertions.json`）全部通过：计划/镜头/Asset/EditPlan/裁剪/渲染规格/媒体任务/ZIP 哈希等。

## 7. 问题与处理

### 阻断缺陷

未发现。未修改任何产品源码或已有验收资产。

### 已知限制与产品边界（本轮未扩围修复）

1. **Creative Plan 与 renderJob 不是项目可携带内容**：Creative Plan 在 `dataDir/creativeRuns/workspace<hash>/`，renderJob 在 `dataDir/renderJobs/workspace<hash>/`，都不在 `project.json`/ZIP。迁移到新数据目录后：Creative Plan 卡片显示 404；EditPlan（在 project.json）状态仍能恢复，但因 renderJob 缺失，播放器的 `output.path` 不存在，另存/定位按钮不可用；派生 Asset 与成片文件本身仍有效。关闭重开同数据目录正常。属于 B-02 的已知架构限制，修复会涉及持久化范围/迁移方案，需负责人另行批准。
2. **无本地 ZIP 导入 UI**：首页/项目页只有新建、打开最近项目、导出 ZIP 等入口；`workspaces/clone` 需要 URL 且校验画布，不是本地 ZIP 导入。本轮迁移验证使用「手工解包复制到新隔离工作区」的测试夹具，明确不冒充产品导入功能。属于 B-03/交付边界。
3. **无独立工程实体浏览/编辑 UI**：Story/Characters/Scenes/Shots 当前可在 Creative Plan 步骤与 `project.json` 中核对，但没有单独的项目总览/编辑面板；本轮 E2E-01/07 的实体核对结合了 UI 卡片与 `project.json` 快照。属于 B-01 体验建议，不阻断本闭环。
4. **验收环境边界**：开发机、隔离解包 tar.zst，非干净 Windows 机器、非正式 NSIS 安装；未重复安装/升级/卸载与内置 FFmpeg 集成验收。真实模型调用、真实多镜头质量与账单未验证；Mock Chat 的意图理解不等于真实 LLM。
5. **现有 `evideoVerify inspect-plan` 的工具限制**：该检查器按 v1 计划步骤形状假设「非 localWrite 均有 taskId」，会把 v2 的 `adoptMedia` 判为缺任务 ID（日志 `logs/inspect-plan-v2-tool-limitation.txt`，`ok:false`）。这不代表产品失败；本轮以 `data/state-assertions.json`、FFprobe、Mock 任务与哈希检查交叉核对，且 `seal/verify-manifest` 机制正常使用。
6. **时序波动（非阻断）**：`verification/editingC3.test.ts` 首轮单独运行时中间进度断言采样到全 0（3 pass/1 fail），立即单独重跑 4 pass/0 fail；UI 主流程也观察到运行中 0% 后成功终态。不把它描述成稳定复现的产品缺陷，但应作为既有自动化测试的时序敏感性记录。
7. **验证夹具修正**：首次隔离试跑因本次写入的 Mock 夹具文件未补零（`image-1.png` vs `image-01.png`）导致媒体找不到；该问题仅在验证 harness，修正后从全新隔离根重新完成全部主流程。旧试跑证据已移出正式证据目录，不混入结论。

### 工具与命令摘要

- `evideoVerify doctor`：`bunMatchesLock=true`、`productVerificationImports=[]`、归档摘要匹配。
- 独立回归：Bun 测试 7+20+12+4+21+8+4 = **76 pass / 0 fail**（C3 首次时序波动后重跑）；Node 策略测试 **13 pass / 0 fail**；合计 89 pass。`data/test-summary.json`、`logs/test-*.txt`。
- 正式证据封存：`bun verification/evideoVerify.ts seal --dir verification/evidence/phase2-e2e-20261217`，随后 `verify-manifest` 结果 `ok=true`（见 `evidence-manifest.json`）。

## 8. A-02 原战略 V2.0 P0 门禁核对（本轮不宣布全量通过）

依据 `docs/eVideoV2ProductStrategyAndRoadmap.md` 第 10.6、11.x、21.4、25.1 节；对未在第二阶段工作单内的项目不做实现。

| 原战略 P0 要求 | 当前核实结果 | 分类/依据 |
| --- | --- | --- |
| 最小共享 contracts：Project/Asset/Artifact/Run/Step/Approval/ModelRef/Usage 跨端 schema 与 API DTO；Model Catalog 正式 package/exports；Agent Run/Step/Approval 最小持久化 | 有 `packages/modelCatalog`、`project.json` 与 A2/C2 的局部计划/任务持久化；无统一 `packages/contracts` 或领域 Run/Step/Approval/Usage 契约；Creative Plan/renderJob 按 dataDir hash 存，非可携带项目内容 | **部分实现 / 尚未统一**；不能由本阶段闭环替代 |
| Creative Agent 核心：结构化计划、可查看/编辑/批准/拒绝、强制 Tool Gateway 风险/预算/审批绑定、进度/中间产物/取消/重启/UNKNOWN 不重提 | 本阶段范围内的 Creative Plan v2、EditPlan 已有结构化计划、UI 审批、步骤状态、恢复与 UNKNOWN 处理；审批摘要绑定版本/工程/输入而非统一 `runId+stepId+tool+参数+预算+过期时间`；无统一 Tool Gateway/全局审批收件箱 | **阶段子集满足 / 统一 P0 未完成**；不得宣称整项已满足 |
| 任务中心：全局/项目级任务列表、状态/项目/成本/时间筛选、步骤与产物 | 当前导航与 UI 只有首页/项目/素材、Creative Plan/EditPlan 局部卡片；无跨项目任务中心 | **尚未实现**（非被新方案替代） |
| 模型目录与预算/用量：默认模型、能力/健康、价格/用量、显式路由、预算提示 | 有隔离 Model Catalog 与价格字段；无项目/任务级预算/用量台账与执行前成本门槛 | **部分/尚未实现**；本轮零真实计费不提供预算验收 |
| 关键产品体验：首页/项目工作区、Agent 对话/计划/审批/步骤、任务状态与中间产物、任务中心、首次启动向导、模型配置向导、产品内帮助、示例项目 | 首页/项目/对话/计划/审批/步骤与中间产物已有；无任务中心、无完整首次启动/模型配置向导/帮助中心/示例项目闭环（只有欢迎与快捷指令） | **部分满足；任务中心/首次引导等尚未实现** |
| 项目可携带与交付：V1 格式兼容、导出 ZIP、迁移/导入说明 | `project.json`、Asset、`.agent/sessions` 导出并校验通过；Creative Plan/renderJob 不随 ZIP；无本地 ZIP 导入 UI；手工解包复制后 Creative Plan 404、renderJob 不可用 | **部分满足；B-02/B-03 待负责人定范围** |
| 黄金场景与真实验证：至少一个真实桌面完整黄金场景、根 `verification/` 工具与 Feature Map、合成数据默认 | 本轮完成一个开发机隔离的连续 Mock 黄金流程，`verification/evideoVerify` 与脱敏证据已用；未发现独立 Feature Map 文件；干净机/NSIS 未验 | **本轮范围内满足；Feature Map/干净机门禁未完成** |
| Desktop/Web 定位、B/C 场景、API/服务端与 Web 独立部署基础条件通过负责人评审 | 战略文档中有描述、实施计划记录为待负责人确认；本轮未做新的架构评审；无共享 contracts 实现 | **仅文档描述/待负责人评审** |
| 原战略“完整时间线/成片不属于 V2.0 首交”与第二阶段已交付最小单轨成片的范围差异 | 负责人此前已认可 C3 最小成片；本轮回写已记录差异，但第二阶段究竟是 V2.0 的子集验收还是全量 V2.0 门禁仍未由负责人最终确认 | **范围待决（A-02）** |

### 需要负责人确认的范围问题

1. 阶段边界：本报告仅支持 `EVIDEO_V2_PHASE2_E2E_ACCEPTED_WITH_LIMITATIONS`；是否把原战略的任务中心、首次使用/帮助、预算/用量、共享 contracts/API 边界列为本阶段发布门禁，还是明确列为后续工作？
2. B-01（项目实体总览/编辑）、B-02（Creative Plan/renderJob 随项目归档/迁移）、B-03（本地 ZIP 导入 UI）是否纳入 V2.0 或留待 V2.1/后续？
3. 是否接受 `renderJob` 不随项目包携带导致的迁移后“播放器/另存不可用”为 V2.0 已知限制，还是单独授权最小修复？
4. 是否现在进入**干净 Windows x64 机器 + 正式 NSIS 安装包**的整体验收（安装/升级/卸载、内置 FFmpeg、相同黄金场景与重启）？
5. 真实模型调用/评估预算、次数/超时/停止条件，以及真实多镜头质量是否另行批准验证？

## 9. 下一步建议

- **可以进入正式 Windows NSIS 安装包/干净机验收**（作为下一道独立门禁），但不自动开始；需负责人明确授权。
- **不要**仅凭本报告宣称完整 V2.0 门禁通过；先答复第 8 节范围问题。
- 若负责人要求解决迁移体验，优先以最小方式明确提示“本机运行历史不在工程包中”，并评估 `renderJob` 可携带性；不要在未批准前扩建数据库/资产/任务系统。
- 复核本证据后，由负责人决定阶段最终状态；本报告建议状态为 `EVIDEO_V2_PHASE2_E2E_ACCEPTED_WITH_LIMITATIONS`。

## 10. 证据文件索引

- `screenshots/02–14`：Creative Plan 创建/概览/确认、执行完成、EditPlan draft/修改表单/rev2/已批准/渲染/成片/播放/第二三镜头。
- `screenshots/15–16`：F5、重启后 Creative Plan 与 EditPlan 恢复。
- `screenshots/17–18`：迁移到新数据目录后 EditPlan 仍在（无播放器）与 Creative Plan 404。
- `data/baseline.json`、`run-metadata.json`、`fixture-prep-summary.json`：基线、环境、合成 Fixture 哈希。
- `data/agent-contract-observed.json`、`logs/synthetic-agent-calls.ndjson`、`data/mock-media-calls.ndjson`：受治理工具契约、自动发现/按序选材证据、Mock 调用。
- `data/creative-plan-proposed.json`、`creative-plan-final.json`、`project-after-generation.json`、`project-after-render.json`、`project-final.json`：计划/工程快照。
- `data/acceptance-state-summary.json`、`state-assertions.json`、`test-summary.json`：状态与自动核对摘要。
- `data/renderjob-succeeded.json`、`ffprobe-output.json`、`audio-volumedetect.txt`、`export-verification.json`、`zip-verification.json`、`project-roundtrip-from-export.json`：成片、音频、导出与 ZIP 校验。
- `data/migration-observation.json`、`logs/import-entry-search.txt`：迁移边界与无本地 ZIP 导入 UI 的核对。
- `harness/`：本次验证夹具与只读核对脚本（不属产品源码；未被产品引用）。
- `logs/`：命令输出、测试日志、准备/启动/停止证据、`inspect-plan` v2 工具限制说明。
