# eVideo V2.0 第二阶段 C1：剪辑工程调查与最小架构设计

> **目录更名说明（2026-12-25）**：本文是更名前完成的历史记录，正文中的 `toonflow/...` 是当时的产品实现目录名。该目录已于 2026-12-25 更名为 `product/`（见[迁移记录](../release/eVideoProductDirectoryRenameRecord.md)）。按"历史记录不改写"原则保留原文，未逐条替换路径。

正式收口状态（2026-12-17）：`EVIDEO_V2_C3_ACCEPTED_WITH_KNOWN_LIMITATIONS`

剪辑能力验收状态：`EVIDEO_V2_EDITING_CAPABILITY_ACCEPTED_WITH_KNOWN_LIMITATIONS`

> 下列 C1 调查状态是本文最初的历史状态，保留不改；C2 实施记录见第 15 节，C3 实施与验收记录见第 16 节，负责人正式验收收口见第 17 节，M0 迁移恢复最小修复见第 19 节。
>
> 负责人范围决策（2026-12-18，`EVIDEO-V2-SCOPE-DECISION-01`）：V2.0 当前范围基线为 `EVIDEO_V2_SCOPE_APPROVED_FOR_CONTROLLED_BETA`（见 `docs/eVideoV2ImplementationPlan.md` 第四部分 D01–D08）。M0 正式接受状态为 `EVIDEO_V2_M0_ACCEPTED_WITH_KNOWN_LIMITATIONS`（第 19 节实现记录 `EVIDEO_V2_M0_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS` 与 19.6 已知限制保留）；B-lite、B-02、B-03 及 V2 原生工程与 V1 工作台的完整双向桥接不纳入 V2.0 必须交付范围。第 1–19 节的历史设计、建议、待决策记录与验收结论保留不改，本轮不重新验收 C1/C2/C3/M0。

状态：`EVIDEO_V2_C1_RESEARCH_COMPLETE_WITH_OPEN_DECISIONS`

日期：2026-12-17

范围：只读调查 `toonflow/` 当前工作树，为 C2 提供可直接实施的最小剪辑工程方案。本轮未修改产品源码、`project.json` schema、Creative Plan、Agent 工具或 FFmpeg Worker。

标记约定：`[源码确认]` 为当前源码可核实；`[实机确认]` 为本机只读检查或合成媒体验证；`[新设计]` 为本轮提出；`[C2 待验证]` 为实施时必须验证的假设。

## 1. 调查基线

| 项目 | 当前值 |
|---|---|
| 分支 / HEAD | `V1.0.0.0_dev` / `327705043a4769e7a8b1e65765b270045d75c582` |
| 与远端 | 领先 `origin/V1.0.0.0_dev` 5 个提交 |
| 工作区 | 已有 22 个已跟踪文件修改，以及 `project`、Creative Plan v2 UI、`verification/` 等未提交/未跟踪工作 |
| 媒体相关改动 | `toonflow/packages/ffmpeg`、`utils/ffmpeg`、`routes/ffmpeg`、`packages/tools/ffmpeg`、`packages/nodes/videoNode` 均无本地修改 |
| Bun | 当前 PATH 为 `1.3.13`；`toonflow/package.json` 与 `.hutch/dependencies.lock`、`runtimeInfo.json` 锁定 `1.4.4`，存在环境偏差 |
| FFmpeg | 安装版位于 `%LOCALAPPDATA%\local.evideo.desktop\stable\data\ffmpeg\win32-x64\`，`ffmpeg`/`ffprobe` 均为 `6.1.1-essentials_build-www.gyan.dev`；当前 shell PATH 无 `ffmpeg`，开发目录 `toonflow/data/ffmpeg` 无二进制 |
| 构建产物 | `toonflow/build/server/ffmpegWorker.js`、`toonflow/build/desktop/ffmpeg/ffmpegWorker.js` 存在，分别由 server/desktop 构建脚本生成 |

`[实机确认]` 对已安装 FFmpeg 执行 `-version` 与 `-encoders`：包含 `libx264`、`aac`、`libvpx-vp9`、`libmp3lame` 等；`h264_nvenc/amf/qsv` 也存在，但本方案不依赖硬件编码器。

`[实机确认]` 用系统临时目录中的合成媒体做了编译器原型验证：一个 640×360/30fps/带音频片段与一个 320×640/25fps/无音频片段，路径含中文和空格，分别按毫秒区间输入裁剪，经单次 `filter_complex` 归一化、补静音、`concat` 后输出 1280×720/30fps，FFprobe 得到 H.264 + AAC、时长 2.000s。未使用真实模型、未改产品文件。

## 2. 核心结论

1. **可复用**：`@toonflow/ffmpeg` 的 Worker 线程、工作区路径保护、取消/进度事件链路；已安装/固定版本的 FFmpeg 6.1.1；`project.json` 的 revision、`baseRevision`、项目锁、原子写入、Asset 登记与原始素材保护；Creative Plan 的“先审批、后执行、摘要绑定”模式及 Agent 工具治理框架。
2. **必须新增**：`EditPlan` 数据模型与校验、视频资产探测快照、固定 FFmpeg 编译器、独立 `renderJob` 持久化/队列/恢复、输出临时文件与 FFprobe 验收、原子 Asset 登记、剪辑专用 Agent 工具/策略及最小审批 UI。
3. **EditPlan 是否独立**：需要独立的 `EditPlan` 实体，但 V2.0 **不需要独立 Timeline 实体**；一个轻量的有序 `clips` 数组足够表达单视频轨。EditPlan 定义作为 `project.json` 的可选扩展持久化。
4. **renderJob 是否独立**：`renderJob` 是独立于 `mediaTasks` 的本地渲染任务域。它复用同一个 FFmpeg Worker，但使用自己的文件记录、队列、状态和恢复规则，不混入模型任务、计费或远端 checkpoint。
5. **无模型可用**：剪辑主链路只依赖项目 Asset、FFmpeg/FFprobe 和用户确认；不依赖任何模型供应商。缺少 FFmpeg 时允许创建/编辑/批准计划，但渲染前必须提示准备工具，不能假装成功。
6. **首版能力边界**：片段 trim、按序 concat、固定画幅 `contain` 适配、统一 fps/SAR/像素格式、保留/补齐基础音频、固定 MP4(H.264/AAC) 输出。不做变速、转场、多轨、字幕、关键帧、混音和 `-c copy`。

## 3. 现有 FFmpeg / FFprobe 基础设施

### 3.1 来源、版本与 Windows 部署

- `[源码确认]` `toonflow/packages/ffmpeg/src/catalog.ts` 固定 `win32-x64` FFmpeg/FFprobe 为 `6.1.1`，并固定 gzip 与解压后二进制 SHA-256。运行配置位于数据目录 `ffmpeg/<target>/`；server 的 `utils/ffmpeg/index.ts` 计算目录为 `join(dirname(conf.path), "ffmpeg", target)`。
- `[源码确认]` `getToolStatus` 按配置 `mode=auto|download|system` 选择：优先已下载且校验过的二进制，否则在非 `download` 模式下走 `Bun.which`。`installFfmpeg` 固定白名单源、大小上限、SHA-256、解压上限、先验证两个程序再整体替换。
- `[源码确认]` Windows 桌面安装包不是把 FFmpeg 内嵌进应用：`apps/desktop/native/runtimeDownloader.cs` 从校验清单下载/解压到安装目录 `data/ffmpeg/win32-x64`；离线包在安装阶段从随包 gzip 安装。安装后两个 `.exe` 位于该目录，与实机检查一致。
- `[源码确认]` `apps/server/src/utils/ffmpeg/index.ts::prepareWorkspaceFfmpeg` 强制 `ffmpeg` 和 `ffprobe` 同时可用，否则抛 `FFMPEG_REQUIRED` (424)，并通过 `onRequired` 通知前端。

### 3.2 调用封装、路径与进程安全

- `[源码确认]` `packages/ffmpeg/src/runtime.ts::createFfmpeg(directory)` 为文件型 fluent-ffmpeg 工厂：根目录 `realpath`；输入、输出、`cwd`、预设、截图目录均做工作区边界检查；拒绝协议/设备路径、Windows 非法文件名、符号链接与悬空链接。`fileArgument` 将相对路径解析为工作区内绝对路径。
- `[源码确认]` `@renmu/fluent-ffmpeg@2.3.3` 的 `processor.js` 使用 `child_process.spawn(command, args, options)`，参数为数组、不经过 shell；以 UTF-8 读取 stderr。因此传给 FFmpeg 的路径可以包含中文和空格，但路径边界仍由 `createFfmpeg` 控制。上述合成验证也覆盖了中文/空格路径。
- `[源码确认]` `packages/ffmpeg/src/remote.ts::executeRemoteFfmpeg` 只接受 `browserTypes.ts` 白名单中的 fluent 方法；支持 `complexFilter/filterGraph`、原始 `inputOptions/outputOptions`、`setStartTime/seekInput`、`duration`、`size`、`fps`、`concat` 和查询方法。服务端 `routes/ffmpeg/execute.ts` 直接接收并执行这套通用请求。
- `[源码确认]` 取消路径：HTTP 请求 AbortSignal → worker `cancel` 消息 → Worker 内 AbortController → `command.kill("SIGKILL")`，并等待 fluent 的结束事件后才 resolve；`createFfmpeg` 的生命周期与 Worker 线程绑定。
- `[源码确认]` 通用 `ffmpeg`/`ffprobe` 工具（`packages/tools/ffmpeg/src/index.ts`）把上述任意 fluent 配置暴露给 Agent，且不自动重命名输出、不限制执行时长、不清理部分输出。这适合通用画布工具，**不能作为 EditPlan 的受控编译/执行入口**。

### 3.3 已实现的媒体处理与缺口

| 能力 | 源码依据 | 结论 |
|---|---|---|
| 单视频 trim / 分离 / 抽音频 | `packages/nodes/videoNode/src/videoProcessing.ts::processVideo` | 有单输入 trim 实现，调用 `seekInput`、`duration`、`libx264`、AAC、奇数边补偶、`ffprobe` 结果校验；属于节点 UI 代码，不是服务端剪辑 API，不能直接复用为受控渲染服务 |
| 音频多段裁剪并 concat | `packages/nodes/audioNode/src/audioProcessing.ts::processAudio` | 使用 `atrim` + `concat=n:v=0:a=1`，可作为编译模板参考；仅音频 |
| 安全直启 FFmpeg 的范例 | `apps/server/src/utils/media/preview.ts::createPreview` | 直接 `Bun.spawn([ffmpeg,...])`，带协议/格式白名单、`-max_streams`、`-fs`、超时、队列上限 2、临时目录；其安全参数和并发思想可复用，但它不是 Worker 执行路径 |
| 多视频片段合并/排序/画幅适配 | 未发现 | 首版必须新增固定编译器 |
| 服务端渲染任务状态、临时文件、原子落盘、输出 Asset 登记 | 未发现 | 必须新增 `renderJob` 与提交逻辑 |

### 3.4 ffmpegWorker.js 的可复用能力与边界

`[源码确认]` `packages/ffmpeg/src/ffmpegWorker.ts` 与 `workerClient.ts`：

- server 每进程惰性创建一个 `worker_threads.Worker`，消息协议为 `{id,type}`：`execute` / `version` / `cancel`，回传 `event|done|error`；`pending` 以请求 ID 关联。
- Worker 内用 `Map<id, AbortController>` 支持多个并发请求；每个请求可独立取消。`executeRemoteFfmpeg` 将 `start/progress/stderr/codecData/filenames/end/error` 事件转发回主线程。
- `worker.unref()` 在无 pending 时允许进程退出；Worker 异常退出时，所有 pending Promise 被 reject，下一次请求自动重建 Worker。
- **没有**任务持久化、业务队列、并发上限、自动重试、超时默认值（仅 fluent 的 `options.timeout`，单位秒）或主线程进度落盘。调用超时/取消后的清理、结果校验与任务记录由上层负责。
- `ffmpegWorker.ts` 不需要改成剪辑专用 Worker；C2 可以将 EditPlan 编译成受控 `BrowserFfmpegRequest`，仍通过 `executeWorkspaceFfmpeg` 进入该 Worker。

## 4. Worker 与任务域边界

| 任务域 | 现有/新增 | 执行与持久化 | 是否复用 |
|---|---|---|---|
| AI 图片/视频/音频生成 | `utils/media/tasks.ts`（现有） | `mediaTasks/workspace<hash>/task<id>.json`，含模型请求、供应商 checkpoint、扣费、unknown/interrupted 恢复 | 保持独立；EditPlan 不读写 mediaTasks |
| 通用本地媒体工具 / 画布节点 | `routes/ffmpeg/execute.ts`、`@toonflow/tool-ffmpeg`（现有） | 单次 SSE 请求，无持久化；允许通用过滤器 | 保留原用途；剪辑会话不得将其作为执行入口 |
| 剪辑渲染 `renderJob` | 本轮新增 | `renderJobs/workspace<hash>/job<id>.json` + 服务端进程队列；复用 Worker 跑固定编译结果 | 复用 Worker，独立业务模型/状态/恢复 |

不复用 `mediaTasks` 的原因：`recordSchema` 强制绑定 `mediaType/request/provider`，且带 `chargeId/modelRouteCipher/owner` 与远端任务对账逻辑；本地 FFmpeg 没有远端任务 ID，不能把“重新渲染”伪装成“查询原供应商任务”。复用会把计费/unknown 语义带进无费用、可确定性重跑的本地任务。

`[新设计]` Worker 复用流程：

1. `editing/renderJobs` 从磁盘恢复/创建 `queued` 记录并进入项目级队列（建议每工作区并发 1、全局最多 2）。
2. 准备输入快照（Asset 哈希、FFprobe 信息），`compiler.ts` 生成固定 `BrowserFfmpegRequest`。
3. 调用 `executeWorkspaceFfmpeg(cwd, request, emit, signal)`；`progress` 事件只更新内存并节流写入 `renderJob`，不进 `project.json`。
4. 成功退出后由 `ffprobe` 验收暂存文件，SHA-256 记录，同卷原子重命名；再用一次 `patchProject` 原子登记输出 Asset 并把 EditPlan 置为 `succeeded`。
5. 取消走现有 AbortSignal 链路；Worker 意外退出由 pending reject 感知，任务转 `interrupted`，不自动重跑。

## 5. Asset 与 project.json 当前模型

`[源码确认]` 当前实现位于未提交工作树，路径为 `toonflow/apps/server/src/utils/project/{schema,index,protection}.ts`、`routes/project/*`、`apps/web/src/lib/projectModel.ts`。

- `projectFileSchema`（`schema.ts`）：`format="eVideoProject"`、`schemaVersion=1`、`id/revision/createdAt/updatedAt`，以及 `story/characters/scenes/shots/assets`；均为 `strictObject`。`parseProjectText` 对非 v1 直接拒绝，不自动迁移/初始化旧项目。
- `assetSchema` 只有：`id`、`kind(image|video|audio|text|file)`、`path`、可选 `mimeType`、可选 `sha256`、`origin(original|derived)`、可选 `derivedFrom`。**没有**宽高、时长、帧率、编码、音轨、缩略图或代理文件字段。
- `registerAsset` / `patchProject.adopt`：校验项目内普通文件路径、计算 SHA-256、按扩展名推断 `kind/mimeType`；`adopt` 可在同一增量中登记 Asset 并追加 `shot.outputAssetIds`。`saveProject` 禁止修改/移除已登记 Asset 的身份、路径和来源；新 Asset 校验文件存在性和给定哈希。
- `patchProject(directory, baseRevision, patch)` 当前支持 `story`、`characters`、`scenes`、`shots` 的 create/update（含 `expected` 字段比对）和 `adopt`；通过 `withProjectLock` 串行化，`lockWorkspaceFiles` 加锁，`writeAtomic` 写 `project.json`，每次有效变更 `revision++`。**尚不支持 `editPlans` 或通用字段增量**。
- `protection.ts::assertProjectPathMutable` 保护 `project.json` 和 `origin=original` 的素材不被工作区写/改名/删除；**`origin=derived` 文件没有相同的通用路径保护**，且 `asset.sha256` 是可选字段。因此渲染前必须自行校验输入文件存在且哈希/fingerprint 匹配，不能只依赖 `origin`。
- 工作区文件复制/移动/删除不会自动更新 `Asset.path`：原始素材的改名/删除被保护，但 `derived` 文件可被工作区路由移走/删除，已登记 Asset 记录本身不会同步变化；因此确认与渲染前要按当前项目记录校验文件存在性，不能假设路径与磁盘永久一致。
- ZIP：`routes/workspaces/files/export.ts` 递归打包整个项目目录（≤10000 项、≤1GB），`project.validateProjectArchive` 校验 `project.json` 与每个已登记 Asset 的文件存在及 SHA-256；导入/克隆（`routes/workspaces/clone.ts`）按相同规则校验并保留所有文件。新 `editPlans` 若进入 schema，其 Asset 引用也必须纳入 `validateProjectLinks`，输出 Asset 只要位于项目目录即随 ZIP 自动携带。
- 本地用户素材和模型生成素材最终都落在项目内并登记为 Asset；全局 `data/assets` 是另一个共享素材库，不是本方案的项目权威。当前没有“项目素材导入”专用前端流程；服务端 `POST /api/project/registerAsset` 与 `patchProject.adopt` 已具备登记能力。剪辑应直接按 `assetId` 引用现有 Asset，不建立第二套素材系统。
- 当前没有持久化代理文件、缩略图字段或媒体尺寸/时长字段；`utils/media/preview.ts::createPreview` 仅是按请求在系统临时目录生成兼容预览并清理，不是 Asset 代理。V2.0 剪辑不新建代理系统。

## 6. Agent 与 Creative Plan 可复用能力

- `[源码确认]` `utils/creativeRuns.ts` 把计划存到 `<dataDir>/creativeRuns/workspace<hash>/plan<id>.json`，与 `project.json` 分离。状态机为 `proposed → approved/rejected → running → completed/failed/cancelled`；`confirmPlan` 保存 `{revision,digest,decidedAt}`，`planDefinitionDigest` 对定义字段做 SHA-256；`beginStep` 校验摘要，变更后的旧审批失效。渲染状态刷新在 `refreshPlanV2Record` 中按已有任务核对，不重复提交。
- `[源码确认]` `agent/tools/creative.ts` 的 `submitCreativePlanV2` 只保存计划；`executeCreativePlan` 只能执行已批准计划；`utils/creativeRuns.ts::applyV2PatchWithRetry` 对 `PROJECT_REVISION_CONFLICT` 做有限次重读+增量重试，写前校验 `projectId`。
- `[源码确认]` `agent/tools/creativePolicy.ts::allowsAgentToolExecution` 在创作会话/已有计划时仅放行白名单工具；`agent/tools/index.ts::governAgentTools` 应用该策略。前端 `components/agent/creativePlanCard.vue` 通过 REST 读取、修改、确认计划，确认按钮调用 `/api/creative/plans/confirm`，Agent 自己不能确认。
- 可复用：审批摘要与 revision 校验模式、Agent 只提交计划/用户经 REST 确认的分工、工具白名单治理、卡片式 UI 交互。
- 不复用：`creativeRuns` 的外部计划存储（EditPlan 需要随项目 ZIP 和项目生命周期走）、Creative Plan 的生成步骤执行器（会调用模型/媒体任务），以及通用 `ffmpeg` 工具。
- `[新设计]` 剪辑 Agent 工具应只有 `probeEditMedia`/`submitEditPlan`/`startEditRender` 这类受控工具；`submitEditPlan` 只写结构化数据，`startEditRender` 只能传 `planId + planRevision`，不能传 FFmpeg 参数。**剪辑会话策略必须排除通用 `ffmpeg`/`ffprobe` 工具**（`ffprobe` 可由专用探测工具代替）；Agent 不得直接调用 `/api/ffmpeg/execute`、不得写 `project.json`、不得自行批准。无模型时，前端/API 仍可直接创建、修改、确认计划。

## 7. 当前能力缺口

| 缺口 | C2 最小处理 |
|---|---|
| 无 EditPlan 数据模型/审批摘要 | 新增 schema、规范化、状态机、摘要绑定 |
| Asset 无媒体元数据 | 不扩 Asset schema；新增受控 `ffprobe` 探测与确认时输入快照，渲染前复核 |
| 无固定 FFmpeg 命令编译器 | 新增只输出固定白名单操作的纯编译器 + golden 测试 |
| 无本地渲染任务持久化/队列/恢复 | 新增 `renderJobs` 文件记录和进程内队列；复用 Worker |
| 通用 FFmpeg API 可执行任意参数、允许覆盖 | 渲染器只接受编译器结果；剪辑会话屏蔽通用 `ffmpeg` 工具 |
| 输出无暂存、验收、原子登记 | `.evideo-render` 暂存 → ffprobe/SHA 验收 → 原子改名 → 单次 `patchProject` 登记 |
| 项目 schema 不保存剪辑，整项目保存有丢字段风险 | 扩展 `editPlans`，同步改 `contentOf`、`applyProjectPatch`、`validateProjectLinks`、ZIP 校验 |
| 无剪辑 REST/Agent/最小确认 UI | 新增 `routes/editing/*`、桌面网关白名单、编辑工具策略、最小 EditPlan 卡片 |
| 失败/中断/登记失败的明确语义 | 独立 `renderJob` 状态 + 只自动完成“验收与登记”，重跑一律等用户确认 |

## 8. EditPlan 最小数据模型

### 8.1 是否需要独立 Timeline

`[新设计]` V2.0 不需要独立 Timeline 实体。剪辑工程即项目内的一个 `EditPlan` 定义：输出设置 + 有序视频片段数组。片段在最终时间线中的位置由后端按 `order` 和 `enabled` 计算，避免存两份时间事实；未来有多轨/关键帧需求时再引入 Timeline，不在 C2 预留抽象。

### 8.2 建议 schema

`project.json` 增加可选 `editPlans`（最多 64 个）。`projectId` 不在计划内重复保存，由所属 `project.json.id` 确定；API DTO 和 `renderJob` 显式带 `projectId`。

```ts
type EditPlanStatus =
  | "draft" | "pendingApproval" | "approved" | "rendering"
  | "succeeded" | "failed" | "cancelled";

type EditOutput = {
  width: 1920 | 1280 | 1080 | 720; // 只允许固定画幅对，见下
  height: 1080 | 720 | 1920 | 1280;
  fps: 24 | 25 | 30 | 60;
  format: "mp4";
  videoCodec: "libx264";
  audioCodec: "aac";
  fit: "contain";
};

type EditClip = {
  clipId: string;           // UUID，计划内稳定标识
  assetId: string;          // 必须存在、kind=video、属于当前项目
  order: number;            // 1..N，唯一且连续；数组按 order 排序
  sourceStartMs: number;    // 整数毫秒，区间为 [sourceStartMs, sourceEndMs)
  sourceEndMs: number;      // 整数毫秒，sourceStartMs < sourceEndMs
  enabled: boolean;
};

type EditPlan = {
  id: string;
  revision: number;         // 定义变更递增；状态/进度变化不递增
  title: string;
  request?: string;         // 用户自然语言原文，仅审计/展示
  status: EditPlanStatus;
  output: EditOutput;
  clips: EditClip[];
  approval?: {
    revision: number;
    digest: string;         // 64 位小写 hex
    approvedAt: number;
    projectRevision: number;
    inputs: { assetId: string; sha256: string; durationMs: number }[];
  };
  activeRenderJobId?: string;
  outputAssetId?: string;
  lastError?: { code: string; message: string; at: number };
  createdAt: number;
  updatedAt: number;
};
```

固定画幅允许对建议为：`1920×1080`、`1280×720`、`1080×1920`、`720×1280`、`1080×1080`。所有区间/时长用整数毫秒（`[start,end)`，`durationMs = end - start`），只在编译器边界用固定小数秒转换；不把秒级浮点作为持久化事实。

**派生字段（不持久化，API 返回/审批时重算）**：`clip.durationMs`、`clip.timelineStartMs`（仅累计 `enabled` 片段）、`outputDurationMs`（所有 `enabled` 片段 `durationMs` 之和）。校验要求 `clips.length` 1..64、`clipId` 唯一、`order` 唯一连续、所有区间有效、`pendingApproval/approved/rendering/succeeded` 至少有一个 `enabled` 片段。`enabled=false` 的片段保留但不出现在渲染输入中。

### 8.3 状态流转

`draft → pendingApproval → approved → rendering → succeeded | failed`；`pendingApproval` 可改回 `draft`（或无审批的 `pendingApproval`），`pendingApproval` 可拒绝为 `cancelled`，`rendering` 可取消为 `cancelled`；`failed` 经用户显式重试可再次进入 `rendering`（新 `renderJobId`，不覆盖旧任务）；`succeeded`/`cancelled` 终态不可改定义。`approved` 起计划定义不可修改；需要改片段就新建计划或复制新草稿。

用户确认由 UI 调 REST 完成，不是 Agent 工具动作。确认时由后端重算定义摘要并保存 `approval`；批准后任何定义字段变更都会使摘要失效，不能启动渲染。摘要覆盖计划 id/revision、标题/输出、规范化后的片段（顺序、Asset 引用、**输入快照 sha256**、源区间）等；不覆盖 status/job/progress/error 等运行字段，避免状态推进使审批自失效。

### 8.4 写入 project.json 与并发

- `[新设计]` `editPlans` 作为 `projectContentFields` 的可选数组，保持 `schemaVersion=1`：新代码能读取旧项目，新项目无需迁移即可打开；无计划时字段可省略。若未来要求旧程序也能打开新项目，才单独设计版本迁移。
- C2 必须同步修改 `contentOf`、`nextRecord`、`applyProjectPatch`、`patchProjectSchema`、`validateProjectLinks` 和 `saveProject` 的资产/引用校验。当前 `contentOf()` 只解构五个旧字段；若不改，整项目保存会把 `editPlans` 静默丢掉。这是 C2 的首要兼容性检查点。
- `validateProjectLinks` 至少检查：plan ID/Clip ID 唯一；`assetId` 存在且 `kind="video"`；`outputAssetId` 存在；`succeeded` 必须有 `outputAssetId`；新输出 Asset 的 `derivedFrom` 来自输入 Asset。`projectFileSchema` 是同步纯校验，**无法在 schema 内跑 FFprobe**；源时长越界检查放在计划提交/确认/渲染前的异步领域校验中。
- 所有用户编辑走 `patchProject`（`baseRevision` 精确匹配；计划更新带 `expectedRevision`）。其他 Agent/UI 修改了项目时返回 `409 PROJECT_REVISION_CONFLICT`，重新读取后再编辑，绝不整份覆盖。
- 确认/渲染前重新解析当前项目：若引用的 Asset 已被移除、类型改变、文件哈希与确认快照不符，或源区间超出重新探测的时长，必须拒绝并给出具体原因。**只有无关的故事/角色等字段变化时，不因 revision 数值变化而强制重新审批**；确认时记录当前 `projectRevision`，渲染提交以计划定义摘要 + 输入快照为准。
- 渲染结束的提交若遇 `PROJECT_REVISION_CONFLICT`：只对“计划状态/输出 Asset 指针 + `adopt` 输出 Asset”这一个语义增量做有限次重读重试；重试时重新核验 `plan.id/plan.revision/approval.digest` 未变，绝不覆盖计划定义。计划已被取消或定义已变则停止登记并保留输出文件待人工处理。

## 9. renderJob 最小模型、持久化与恢复

### 9.1 存储边界

`[新设计]` `renderJob` 是操作任务状态，不是第二份工程权威：

- **project.json**：保存 EditPlan 定义、审批、`status`、`activeRenderJobId`、`outputAssetId`、`lastError` 与最终 Asset。
- **数据目录 renderJobs**：保存每个渲染任务的进度、staging/final 路径、日志尾、错误与恢复信息。路径仿照 `mediaTasks`：`<dirname(conf.path)>/renderJobs/workspace<sha256(规范cwd)>/job<jobId>.json`，使用 `writeAtomic`，目录 0700，绝不新建 SQLite。
- 进度只写 renderJob 记录并将写入节流到约每秒一次；不写 `project.json`，避免渲染期间不断递增项目 revision。只有状态迁移（开始/成功/失败/取消）才 `patchProject`。

```ts
type RenderJob = {
  version: 1;
  renderJobId: string;
  projectId: string;
  editPlanId: string;
  planRevision: number;
  planDigest: string;
  inputProjectRevision: number;
  status: "queued" | "running" | "finalizing" | "succeeded"
        | "failed" | "cancelled" | "interrupted";
  progress: { percent: number; timemarkMs?: number; updatedAt: number };
  output: {
    path: string;          // 最终项目相对路径，系统生成
    stagingPath: string;   // 项目内保留暂存目录，系统生成
    outputAssetId: string; // 开始渲染前预分配，登记幂等键
    sha256?: string; size?: number;
    durationMs?: number; width?: number; height?: number;
    fps?: number; hasAudio?: boolean;
  };
  error?: { code: string; message: string; details?: string; at: number };
  createdAt: number; updatedAt: number; startedAt?: number; finishedAt?: number;
};
```

### 9.2 输出暂存、命名与验收

- 最终路径由系统按 ID 生成：`assets/editing/<editPlanId>/<renderJobId>.mp4`，使用独占创建，不覆盖既有文件。输出 Asset 的 `id` 在任务创建时预分配为 `outputAssetId`，使重复登记幂等。
- FFmpeg 写入项目内保留目录 `.evideo-render/<renderJobId>/output.partial.mp4`（同一卷，便于原子改名；显式 `-f mp4`，不依赖扩展名）。`export.ts` 在 C2 必须跳过项目根 `.evideo-render/`，Asset 路径校验也必须禁止登记该目录下的文件；否则崩溃残留会被误导出或误登记。
- 只有 FFmpeg 正常退出且 `ffprobe` 验证通过（H.264/AAC、画幅、帧率、时长容差、存在视频流；记录实际 SHA-256/大小）后，才把 `.partial` 改名到最终路径。`.partial` 永远不是 Asset，也不暴露为成功结果。
- 时长验收建议容差为 `max(50ms, 2 帧)`（需 C2 用合成媒体矩阵校准）；输入裁剪允许容器时长与帧量化误差，规则写成明确常量并记录 `plannedDurationMs`/实际值，不能静默接受明显短/长文件。

### 9.3 重复提交、取消与恢复矩阵

| 场景 | 处理 |
|---|---|
| 双击/重复提交 | `start` 在工作区锁内检查 `editPlanId` 的活动任务和请求幂等键；同一 `planId+planRevision` 只有 1 个未终止任务，重复请求返回已有 `renderJob`，不新建/不覆盖输出 |
| 用户取消 queued/running | 取消 queued：直接 `cancelled`；取消 running：AbortSignal 触发 Worker 取消并等 FFmpeg 退出后再落盘 `cancelled`，仅清理本任务暂存文件；`finalizing/succeeded` 拒绝取消 |
| 页面刷新 | UI 按 `renderJobId`/`projectId` 调状态接口；进度来自持久化记录，不依赖内存 Map |
| 应用正常关闭/异常退出 | 重新打开项目或查询状态时惰性对账：内存中无活动任务，磁盘 `queued/running` 不自动重启 FFmpeg |
| 崩溃在最终改名后、状态写入前 | 若最终路径已存在且确为本任务系统生成路径，按 `finalizing` 重新 `ffprobe` + 登记，不重渲染 |
| 崩溃在 FFmpeg 写入中 | staging 残留不登记；任务转 `interrupted`，保留证据/不覆盖；用户显式重试时使用新 `renderJobId` 与新暂存路径 |
| Worker 意外退出 | pending 被 reject；任务转 `interrupted`，不自动重跑。若只是 Worker 线程退出，孤儿 ffmpeg 可能仍写旧 staging，因此不要立即复用/删除该暂存路径，重试使用新路径 |
| 渲染成功但 Asset 登记失败 | `finalizing`：输出已验证并原子改名，重试只做幂等 `patchProject`（adopt + 计划 succeeded），不重渲染；多次失败仍保留输出并显示可重试错误 |
| 项目 revision 变化 | 无关变更不阻断；提交时重读最新 revision 重试同一语义增量。若计划被取消、定义已变或 Asset 消失则停止登记并报错 |

`[新设计]` 恢复原则：**只自动完成不需要重新运行媒体处理的收尾**（`finalizing` 验收/登记、识别已改名的完整最终文件）；需要再次启动 FFmpeg 的 `queued/running` 一律转 `interrupted`，等待用户显式重试。这样不会因应用重启造成重复渲染、覆盖文件或后台突然占用 CPU。

## 10. 固定 FFmpeg 编译器

### 10.1 白名单与模板

C2 首版只允许：视频 Asset 输入、trim、按序 concat、画幅 `contain` 适配、固定 fps/SAR/像素格式、保留或补静音的基础音频、H.264/AAC MP4 输出。明确拒绝：任意 `filter/filter_complex` 字符串、任意输出参数、输入协议/URL、图片/音频/GIF/序列/播放列表输入、速度/变速、转场、字幕、水印、多轨、画中画、fade、混音、硬件编码器自动选择。

`[新设计]` 编译器只接受经过规范化的 `EditPlan + 探测结果 + 系统输出路径`，输出纯数据（固定 `BrowserFfmpegRequest` 或等价 argv），不接受 Agent 提交的 FFmpeg 字符串。每个输入一次 `-i`（同一 Asset 重复使用也各自作为输入，避免流分裂歧义），输入选项固定为 `-ss <start秒> -t <duration秒>`，并加 `-protocol_whitelist file`、固定格式白名单和 `-max_streams` 等安全选项（格式白名单需在固定 6.1.1 上做兼容测试）。

单个 `filter_complex` 模板（数值和固定枚举由编译器生成，路径只作为独立 argv 输入，不拼进滤镜字符串）：

```text
[i:v]setpts=PTS-STARTPTS,fps=<fps>,
     scale=<w>:<h>:force_original_aspect_ratio=decrease,
     pad=<w>:<h>:(ow-iw)/2:(oh-ih)/2:color=black,
     setsar=1,format=yuv420p[v<i>]
[i:a]asetpts=PTS-STARTPTS,atrim=duration=<秒>,
     aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[a<i>]
anullsrc=r=48000:cl=stereo,atrim=duration=<秒>,asetpts=PTS-STARTPTS[a<i>]  # 仅无音轨片段
[v0][a0]...[vN][aN]concat=n=<N>:v=1:a=1[vout][aout]
```

输出固定参数：`-map [vout] -map [aout] -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -r <fps> -c:a aac -b:a 192k -ar 48000 -ac 2 -movflags +faststart -map_metadata -1 -f mp4`。不写 `-c copy`，因为输入片段的编码、分辨率、fps、时间基和音轨可能不一致。上述模板已在合成素材上由已安装 6.1.1 验证了异分辨率、异 fps、有无音频混合场景；滤镜细节和容差仍需 C2 用真实边界样例回归。

### 10.2 编译流程与安全要求

1. `normalizeEditPlan`：schema 校验、order 连续化、去禁用片段、计算 `durationMs`/`timelineStartMs`；此时不做媒体探测。
2. `probeInputs`：通过受控 Worker 的 `ffprobe` 读取每个视频 Asset；拒绝无视频流、`attached_pic`、非有限/非正时长、源区间越界；计算/核对 SHA-256，形成 `approval.inputs` 快照。探测结果只缓存于内存（按 `assetId + sha256`），不写 Asset schema。
3. `compileEditPlan`：只用白名单枚举和校验后的整数生成固定滤镜字符串与输出参数；所有路径来自项目 Asset 或系统生成的 `.evideo-render` 路径。
4. 执行：复用 `executeWorkspaceFfmpeg(cwd, compiledRequest, emit, signal)`；`createFfmpeg` 做项目内路径校验，fluent-ffmpeg 以 argv 数组 `spawn`，不经过 shell；设置单任务整体超时（例如随输出时长计算上限，超时映射为 `failed/TIMEOUT`，不是 `interrupted`）。
5. 验收：仅退出码 0 后 `ffprobe` 暂存文件，核对视频/音频流、宽高、r_frame_rate、时长和文件大小；最后用独占原子改名发布并提交 Asset。

错误记录只保留有界 stderr 尾部与结构化错误码，不把 FFmpeg 命令、滤镜字符串或完整路径暴露给 Agent 自由生成；通用 `/api/ffmpeg/execute` 不参与此流程。

## 11. 预览、导出与恢复设计

- **计划预览（C3）**：在确认前用现有视频播放器按 `clips` 顺序播放源 Asset 的 `[sourceStartMs, sourceEndMs)` 区间（浏览器 `currentTime` 到 `sourceEndMs` 自动切下段），只展示剪辑意图，不产生渲染、不调用模型；无需新建代理/缩略图系统。最终预览播放已登记的输出 Asset。
- **导出**：成功输出已是项目内 Asset 的 MP4，直接复用现有文件保存/下载链路导出成片；不在导出时再次转码，也不把项目 ZIP 当作成片导出。
- **刷新/重开**：前端按 `renderJobId` 轮询（或复用现有轮询风格），展示 `queued/running/finalizing/succeeded/failed/cancelled/interrupted` 与 `error`；`interrupted` 明确显示“上次渲染中断，需确认后重试”，提供显式重试按钮（新任务、新输出名）；`finalizing` 显示“已完成，正在登记素材”并允许重试登记。
- **无模型场景**：前端可手动新增/调整片段、选固定画幅/fps、提交确认并渲染；不走 Agent、不调模型。无 FFmpeg 时计划仍可保存/确认，但点击渲染返回 `FFMPEG_REQUIRED` 并复用现有 `ffmpegRequired` 提示。
- **桌面网关**：新增 `routes/editing/*` 必须在 `apps/desktop/src/localGatewayPolicy.ts` 登记为 `network: "none"`、本地同源/路由鉴权；所有新增工具不加入通用 ffmpeg 工具的编辑会话白名单。

## 12. C2 / C3 实施范围与推荐顺序

### 12.1 范围

**C2（必须形成可用的最小闭环）**：

- `project.json` 的 `editPlans` schema、Patch、引用校验、ZIP/`contentOf` 兼容；
- EditPlan 创建/读取/修改/提交/确认，审批摘要与输入快照，Asset 引用和源时长校验；
- 固定 FFmpeg 编译器（trim + concat + contain + 固定 fps/音视频归一化）、输入/输出 FFprobe、暂存与原子发布；
- `renderJob` 文件持久化、进程内队列、取消、重复提交保护、启动惰性对账、`finalizing` 自动登记、显式中断重试；
- 最小 REST 路由、桌面网关白名单、Agent 受控工具与编辑会话策略；
- 最小 EditPlan 卡片（查看/修改/确认/开始渲染/状态），否则无法在真实产品内完成“批准后渲染”闭环；不包含复杂时间线。

**C3（体验与交付）**：

- 源区间顺序预览、渲染进度展示、失败/取消/中断/登记重试的完整 UI 状态；
- 最终视频预览、保存/导出成片、刷新和桌面重启后的恢复验证；
- 可选的低分辨率草稿预览；不要为此新增代理系统，除非验证证明浏览器源区间预览不够用。

### 12.2 最小修改文件范围（C2）

| 类型 | 路径 | 责任 |
|---|---|---|
| 修改 | `toonflow/apps/server/src/utils/project/schema.ts` | `editPlans` schema、跨实体引用校验 |
| 修改 | `toonflow/apps/server/src/utils/project/index.ts` | `contentOf`/Patch/atomic adopt 与计划状态提交、防止整项目保存丢编辑数据 |
| 修改 | `toonflow/apps/server/src/routes/workspaces/files/export.ts` | 跳过 `.evideo-render/`；确认 ZIP 输出 Asset 校验 |
| 修改 | `toonflow/apps/server/src/router.ts`、`utils.ts` | 注册新路由与模块 |
| 修改 | `toonflow/apps/server/src/agent/tools/index.ts`、`creativePolicy.ts`（或新增 editing policy） | 注册剪辑受控工具，编辑会话排除通用 FFmpeg 工具 |
| 修改 | `toonflow/apps/desktop/src/localGatewayPolicy.ts` | 登记 `/api/editing/*` 本地路由策略 |
| 修改 | `toonflow/apps/web/src/lib/projectModel.ts`（或新增 `editModel.ts`） | 前端类型与 REST 调用；不改变旧工程读取 |
| 新增 | `toonflow/apps/server/src/utils/editing/{schema,service,mediaProbe,compiler,renderJobs}.ts` | EditPlan 领域、探测、固定编译、任务执行/恢复 |
| 新增 | `toonflow/apps/server/src/routes/editing/*` | 计划的 list/get/save/submit/confirm 与 render start/status/cancel/retry |
| 新增 | `toonflow/apps/server/src/agent/tools/editing.ts` | 只提交结构化计划/启动已批准渲染的 Agent 工具 |
| 新增 | `toonflow/apps/web/src/components/agent/editPlanCard.vue` | 最小审阅/修改/确认/渲染状态卡片 |

不需要修改 `packages/ffmpeg/src/ffmpegWorker.ts`、`packages/ffmpeg/src/runtime.ts` 或 `utils/media/tasks.ts`；编译器复用现有 `executeWorkspaceFfmpeg` 即可。若实施时发现 Worker 事件不足以承载进度/取消，再单独评审对 `@toonflow/ffmpeg` 的最小扩展，不能顺手放开通用参数。

### 12.3 推荐实施顺序

1. 扩展 `project.json` 模型并补齐 `contentOf`/Patch/ZIP/旧项目回归；先证明不破坏 A1/A2 现有读写。
2. 实现纯 EditPlan 规范化、状态机、审批摘要、输入快照结构与测试（不改项目行为）。
3. 接入受控 ffprobe、编译器和 golden argv/滤镜测试；用合成素材验证 trim/concat/画幅/帧率/无音轨/中文路径/时长容差。
4. 实现 `renderJob` 文件记录、队列、Worker 执行、取消、重复提交与惰性恢复。
5. 实现输出验收、原子发布、Asset adopt + 计划状态的幂等提交；专门验证“成功但登记失败”和崩溃窗口。
6. 接通编辑 REST、桌面网关、Agent 工具/策略；验证 Agent 不能批准、不能传 FFmpeg 参数、不能直接写 project.json。
7. 完成最小 EditPlan 卡片闭环，再进入 C3 预览/导出/恢复体验和真实桌面验收。

## 13. 风险与待决策事项

### 13.1 风险

- `project.json` 是严格 schema v1；新增字段必须同步所有读写/保存/ZIP 路径，否则旧接口的整项目保存可能静默丢 `editPlans`。这是最高优先级的兼容风险。
- 同步 schema 校验不能执行 FFprobe；若只在 schema 校验时间范围，仍可能在渲染时遇到伪造/损坏/被替换的文件。必须保留确认/渲染前的异步哈希与时长复核。
- `origin=derived` 资产目前没有原素材同级的路径写保护；渲染器不能假设“已登记 Asset 文件永远不变”，必须按审批快照校验后再渲染。
- 通用 Agent `ffmpeg` 工具当前允许任意过滤器和工作区覆盖；若编辑会话策略漏掉它，受控编译器会被旁路。
- Worker 线程异常退出时，已启动的 ffmpeg 子进程是否立即结束取决于运行环境；因此恢复策略不得自动重跑/复用旧暂存路径，必须使用新任务路径并保留旧证据。
- 开发机当前 Bun 1.3.13 与锁定 1.4.4 不一致，可能造成构建/行为偏差；C2 构建和验收前必须使用锁定工具链，但不能在本轮安装或切换。
- 系统 PATH FFmpeg 的构建可能缺少 `libx264/aac`；若启用 system 模式，必须用固定的编码器能力探测失败而不是回退到未授权编码器。

### 13.2 需要负责人确认的事项

1. **“调整片段时长”的范围**：建议 V2.0 只解释为 trim（改变 `sourceStartMs/sourceEndMs`），不纳入播放速度变更（`setpts/atempo`）。若要变速，需要增加受控 `speed` 字段和编译规则，C2 范围会扩大。
2. **中断后的自动行为**：建议所有需重新运行 FFmpeg 的 `queued/running` 任务在重启后只转 `interrupted`，由用户显式重试；仅 `finalizing`（已完成文件验收/待登记）自动收尾。若希望“重启自动续跑”，需接受重复 CPU 消耗与孤儿进程风险，另行批准。
3. **Windows 内测版渲染所用 FFmpeg 来源**：建议 Windows 内测渲染只允许目录内已校验的固定 6.1.1 二进制；`system` 模式仅作为开发/显式兜底且先做能力探测。是否允许最终用户使用系统 FFmpeg 参与渲染，需要安全/支持口径确认。

## 14. 基线与保护确认

- 调查开始时：分支 `V1.0.0.0_dev`、HEAD `327705043a4769e7a8b1e65765b270045d75c582`，工作区已有上述未提交/未跟踪工作；未执行任何 `reset/clean/restore/checkout/rebase/merge/commit/push`。
- 本轮唯一仓库变更是新增本文件 `docs/eVideoV2EditingArchitecture.md`。未修改 `toonflow/` 产品源码、`project.json` schema、Creative Plan、Agent 工具、FFmpeg Worker 或任何已有未提交文件。
- 本文件只供负责人审阅与 C2 实施引用；不进入产品构建，不自动启动 C2。

## 15. C2 实施记录（2026-12-17）

最终状态：`EVIDEO_V2_C2_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS`

### 15.1 实施基线

- 分支 `V1.0.0.0_dev`，HEAD `3277050`（领先远端 5 个提交）。工作区原有 22 个已跟踪修改与 A2 / Creative Plan v2 / project 模型等未跟踪文件全部保留；本轮未执行 reset / clean / restore / checkout / commit / push / rebase / merge，未改动 Model Catalog、DPAPI、Windows ACL、卸载逻辑与 FFmpeg Worker 内部实现。
- 构建与验收使用锁定的 `bun@1.4.4`（`.hutch/toolchains/bun/1.4.4/windows-x64/bun.exe`）；系统 PATH 的 Bun 1.3.13 未用于构建。Node 24.19.0 仅用于既有 Node 策略测试。
- 本机安装版 FFmpeg/FFprobe 6.1.1 位于 `%LOCALAPPDATA%\local.evideo.desktop\stable\data\ffmpeg\win32-x64`；验收测试把同一二进制以数据目录布局隔离放置（`origin=download`）后验证。

### 15.2 修改与新增文件

- `apps/server/src/utils/project/{schema,index,protection}.ts`：`editPlans` schema、跨实体引用校验、`contentOf`/整项目保存保护、`editPlans` 受控补丁、`.evideo-render` 内部目录保护与素材路径拒绝。
- `apps/server/src/utils/editing/{schema,service,mediaProbe,compiler,renderJobs,ffmpegPolicy,index}.ts`：EditPlan 领域规则、服务、受控探测、固定编译器、renderJob 队列/持久化/恢复、FFmpeg 来源与能力策略。
- `apps/server/src/routes/editing/{plans/*,render/*}` 与重新生成的 `router.ts`；`utils.ts` 暴露 `editing`。
- `apps/server/src/agent/tools/editing.ts`、`tools/index.ts`、`tools/creativePolicy.ts`；`apps/desktop/src/localGatewayPolicy.ts`；`routes/workspaces/files/export.ts` 跳过 `.evideo-render/`。
- `apps/web/src/lib/editModel.ts`、`apps/web/src/components/agent/editPlanCard.vue`、`messageList.vue` 挂载；`apps/server/src/routes/project/*` 与 `utils/project/*` 内部未新增第二套工程文件。
- `verification/editing.test.ts`、策略测试增补与 `verification/evidence/editing-c2-20261217/` 脱敏证据。

### 15.3 EditPlan 数据模型

- `project.json` 保持 `schemaVersion = 1`，新增可选 `editPlans`（最多 64 个）；旧工程可直接读取，新工程无需迁移。`contentOf`/`nextRecord` 保留 `editPlans`；整项目保存省略 `editPlans` 时保留现有记录，传入且与当前不一致时返回 `409 EDIT_PLAN_PATCH_REQUIRED`，防止旧客户端静默丢失或绕过审批。
- 每个 EditPlan：`version=1`、`id`、`revision`（仅定义变更递增）、`title`、可选 `request`、`status`、固定白名单 `output`（画幅 1920×1080 / 1280×720 / 1080×1920 / 720×1280 / 1080×1080，fps 24/25/30/60，MP4 + libx264 + AAC + contain）、有序 `clips`（`clipId`/`assetId`/`order`/`sourceStartMs`/`sourceEndMs`/`enabled`，整数毫秒 `[start,end)`）、可选 `approval`、`inputProjectRevision`、`activeRenderJobId`、`outputAssetId`、`lastError`、`createdAt`/`updatedAt`。
- `approval`：`revision`、`digest`、`projectId`、`approvedAt`、`inputs` 快照（`assetId`/受控相对路径/大小/SHA-256/FFprobe 时长/宽高/是否有音轨）。时间线位置与总时长只由片段顺序与源区间派生，不持久化（API/卡片返回 `durationMs`、`timelineStartMs`、`totalDurationMs`）。
- `validateProjectLinks` 同步校验计划 ID/clipId 唯一、order 为 1..N、Asset 存在且为视频、启用的片段被输入快照覆盖、输出引用存在、`succeeded` 必有输出素材、审批版本对应计划 revision。

### 15.4 状态机与审批

- 状态：`draft → pendingApproval → approved → rendering → succeeded | failed | cancelled`；`failed` 可经显式重试回 `rendering`；`succeeded`/`cancelled` 终态不可改定义。`assertEditPlanTransition` 在 `patchProject` 写盘前强制：定义变更必须 `revision+1` 且仅在草稿/待审批阶段、审批立即失效；已批准后定义与摘要不可变；同一 revision 下定义字段不可变；输出素材引用不可覆盖。
- 批准时后端重新探测每个启用的输入素材（流式 SHA-256 + 宽高/时长/音轨），校验源区间不越界，计算覆盖 `plan.id/revision/title/request/output/clips + inputs 快照` 的 SHA-256 摘要并绑定 `projectId` 与 `inputProjectRevision`。
- 渲染前与显式重试前再次核对计划 revision、审批摘要、输入 Asset 仍在工程且类型/路径/大小/哈希一致；无关的工程字段变化不强制重新审批，但输入变化或删除分别返回 `EDIT_PLAN_INPUT_CHANGED` / `EDIT_MEDIA_NOT_FOUND`，不会用旧快照覆盖新数据。

### 15.5 固定 FFmpeg 编译器与安全约束

- `compiler.ts` 是纯函数：只接受 `EditPlan + 审批输入快照 + 系统生成的暂存相对路径`，输出完整 fluent 调用数组（golden tests 校验完整数组），不接受任何 Agent/用户提供的命令、滤镜、路径或编码参数。
- 输入路径仅来自审批快照（项目 Asset 相对路径，支持中文/空格/特殊字符）；输出路径必须是 `.evideo-render/<uuid>/output.partial.mp4`；滤镜模板由固定枚举与整数生成（`fps`、`scale+pad contain`、`setsar=1`、`yuv420p`、`atrim`、`aresample`、`aformat`、无音轨时 `anullsrc`、`concat=n:v=1:a=1`）；输出固定 `libx264`/`medium`/`crf 20`/`aac 192k`/`48kHz`/`stereo`/`+faststart`/`-map_metadata -1`，禁止 `-c copy`。不使用 shell 字符串，全部为参数数组。
- `ffmpegPolicy.ts`：正式运行只接受数据目录内经固定校验的 6.1.1（`origin=download` 且版本匹配）；不回退系统 FFmpeg；开发/验收只能显式 `EVIDEO_EDITING_DEV_SYSTEM_FFMPEG=1`；执行前用固定参数探测 `libx264`/`aac` 编码器与固定滤镜能力，缺失返回 `EDIT_FFMPEG_CAPABILITY_MISSING`。
- `mediaProbe.ts`：受控 Worker FFprobe（`-protocol_whitelist file`、`-v error`），校验视频流非 attached_pic、容器与视频编码白名单、有限正时长、宽高/帧率/音轨；探测缓存按 `assetId + sha256`，普通 UI 读取不触发哈希。

### 15.6 renderJob 持久化与恢复

- 独立于 mediaTasks：`<dataDir>/renderJobs/workspace<sha256(规范 cwd)>/job<id>.json`，`writeAtomic` 原子写入；字段含 renderJobId/projectId/editPlanId/planRevision/planDigest/inputProjectRevision/status/progress/plannedDurationMs/output（最终路径、暂存路径、预分配 outputAssetId、验收实测信息）/error/创建/开始/完成时间。
- 状态：`queued / running / interrupted / finalizing / succeeded / failed / cancelled`；进程内队列按工作区串行、全局最多 2 个并发；复用 `executeWorkspaceFfmpeg`（FFmpeg Worker），不修改 Worker 内部实现；取消走 `AbortSignal` → Worker cancel → `kill(SIGKILL)`，等待子进程结束再落盘 `cancelled`。
- 重复点击/重复提交：计划 `rendering` 时返回已有活动任务；已成功计划拒绝；启动时在项目锁外生成唯一 jobId/暂存路径，写入 queued 后以 `expectedRevision` 保护地把计划切到 `rendering`。
- 惰性对账 `reconcileRenderJobs`：内存中无活动任务的 `queued/running` 一律转 `interrupted`（计划 `failed` + `EDIT_RENDER_INTERRUPTED`），绝不自动重跑；`finalizing` 自动继续验收与登记（不重渲染）。Worker 线程异常退出（pending reject / 工作线程消息）同样映射为 `interrupted`，保留旧暂存证据不复用；重试始终生成新 renderJobId、新暂存路径与新最终路径，不覆盖旧文件。

### 15.7 输出验收、原子发布与 Asset 登记

- FFmpeg 正常结束后：`finalizing` → 固定 FFprobe 验收暂存文件（H.264、画幅、fps、AAC 音轨、时长容差 `max(50ms, 2 帧)`、大小/SHA-256）→ `link(staging, final)` 同卷独占发布（目标存在则拒绝覆盖，崩溃后同内容可恢复）→ 一次 `patchProject` 同时 `adopt` 输出 Asset（预分配 assetId，`origin=derived`，`derivedFrom` 为启用输入 Asset）与提交计划 `succeeded`/`outputAssetId`。
- 跨文件事务：文件发布失败/验收失败/输出损坏 → 不登记 Asset、计划失败；Asset 登记与工程提交是同一个 `project.json` 原子写，不存在“Asset 已登记但工程提交失败”的半状态；工程暂时不可读或 revision 冲突 → 任务保持 `finalizing` 并保留错误，显式重试只重做验收/登记，不重新渲染；重复 finalize/reconcile 幂等（同路径同哈希不重复登记）。计划定义变化或取消时停止登记并保留输出文件供人工处理。原始素材始终不修改。

### 15.8 REST、桌面网关、Agent 与 UI

- REST（均经 `resolveWorkspace` 与 `localGatewayPolicy` 精确方法白名单，`network: none`）：`POST /api/editing/plans/create`、`PUT /api/editing/plans/update`、`GET /api/editing/plans/get`、`GET /api/editing/plans/list`、`POST /api/editing/plans/approve`、`POST /api/editing/render/start`、`GET /api/editing/render/status`、`POST /api/editing/render/cancel`、`POST /api/editing/render/retry`。
- Agent 受控工具：`probeEditMedia`（只读探测）、`submitEditPlan`（只提交结构化草稿，无路径/命令字段）、`startEditRender`（仅 planId，后端校验已批准与摘要）、`getEditRenderStatus`（只读）。Agent 没有批准或自动重试工具；`creativePolicy` 在受治理会话（`creativeSession` 或已有计划）中明确屏蔽通用 `ffmpeg`/`ffprobe` 工具，防止绕过固定编译器，非创意且无计划的会话保持既有策略。
- 最小 UI：`editPlanCard.vue` 展示片段顺序、素材、裁剪区间、输出规格、总时长、审批状态、渲染进度/状态、失败原因与结果素材引用；提供确认批准、开始渲染、取消、显式重试按钮并在活动状态轮询；不实现专业时间线。

### 15.9 验证与真实渲染结果

- `apps/server` typecheck / build、`apps/web` typecheck、`apps/desktop` typecheck 全部通过；使用锁定 `bun@1.4.4`。
- `verification/editing.test.ts` 12 pass / 0 fail：编译器完整 argv golden、输出规格/路径/区间拒绝、领域状态机、FFprobe（中文/空格/特殊字符路径、损坏文件）、真实 FFmpeg 全链路（含 SAR 2:1、无音轨片段、异分辨率/帧率）、输入变化/删除拒绝、运行中取消、重启中断恢复与显式重试新路径、finalizing 重启/输出已存在/幂等登记/损坏输出/提交失败重试、project.json 持久化与 ZIP 往返、真实 HTTP 路由、FFmpeg 来源策略。
- 回归：`projectModel.test.ts` 7/7、`creativePlanV2.test.ts` 20/20、`creativeRuns.test.ts` + `klingVideo45.test.ts` + `verificationTools.test.ts` 33/33、Node 策略测试 12/12。
- 真实渲染（合成 640×360/30fps/2s 有音轨 + 320×640/25fps/1.5s 无音轨/SAR 2:1，裁剪后 2500ms → 1280×720/30fps）：H.264 + AAC、SAR 1:1、时长容差内、输出注册为 derived Asset、原素材哈希不变、暂存清理。证据见 `verification/evidence/editing-c2-20261217/`。

### 15.10 已知限制与风险

- 未执行真实 Windows 桌面 UI 端到端点击验收（仅完成最小卡片与双端类型检查）；按需在 C3 用隔离桌面沙箱补验。
- 审批依赖本机可用 FFprobe 生成输入快照；缺少 FFmpeg/FFprobe 时仍可创建/编辑草稿，但批准与渲染会返回 `FFMPEG_REQUIRED`（不会假装成功）。这与 C1 的“无 FFmpeg 可批准”建议存在取舍，选择保证审批快照真实可靠。
- Worker 线程异常退出路径通过“遗留 running 任务重启转 interrupted”等价场景验证，未注入真实 worker 崩溃；孤儿 FFmpeg 子进程语义上通过“保留旧暂存、不复用路径、不自动重跑”规避。
- 修复上下文：本次会话无原生 Subagents 工具，全部实施与验证由主 Agent 串行完成，未伪造并行结果。

### 15.11 C3 建议

- 源区间顺序预览与最终成片播放器、导出保存链路；渲染进度 UI 与失败/中断/登记重试的完整交互。
- 隔离桌面沙箱真实 UI 全流程验收（人工点击创建/审批/渲染/重试）与重启恢复观察。
- 评估是否需要取消后基于同一计划的快速重批，以及是否需要增加计划复制新草稿操作；当前取消为终态，修改需新建计划。

## 16. C3 实施与验收记录（2026-12-17）

最终状态：`EVIDEO_V2_C3_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS`

范围：在 C2 剪辑工程核心能力上完成 V2.0 首版剪辑体验（EditPlan 卡片的素材/顺序/区间展示、内联片段编辑、审批、渲染进度与状态、成片播放、保存/导出、取消/失败/中断/登记重试），并在隔离桌面应用上完成真实 UI 端到端验收；未新增剪辑能力（无变速、多轨、转场、字幕/水印、关键帧、混音、代理媒体），未引入新数据库/Asset 系统/剪辑引擎，未重写播放器。本轮为 C3 会话原生 Subagent 不可用时的主 Agent 串行实施，未伪造并行。

### 16.1 实际实施基线

- 分支 `V1.0.0.0_dev`，HEAD `327705043a4769e7a8b1e65765b270045d75c582`（未提交、未 push）。开工时先核对 `git status --porcelain=v1 -uall`：C2 的 22 个已跟踪修改、project/Creative Plan v2/editing 未跟踪文件、`verification/` 与既有文档全部保留；未执行 reset/clean/restore/checkout/commit/push/rebase/merge，未触碰正式用户数据和旧 Alpha 文件。
- 工具链：构建/测试使用锁定 `bun@1.4.4`（`toonflow/.hutch/toolchains/bun/1.4.4/windows-x64/bun.exe`）；Node 24.19.0 仅运行既有 Node 策略测试；系统 Bun 1.3.13 仅用于发现偏差后改用锁定版本，未用于构建。
- FFmpeg：本机安装的固定 `6.1.1-essentials_build-www.gyan.dev`（`%LOCALAPPDATA%\local.evideo.desktop\stable\data\ffmpeg\win32-x64`），验收时复制到每个隔离数据目录的 `ffmpeg/win32-x64` 并以 `settings.ffmpeg.mode="download"` 运行（`origin=download`）；不使用系统 FFmpeg。
- 构建：以当前源码执行 `bun run build:desktop`（锁定 bun，PATH 前置）；桌面构建标识 `70h0q2jiku1e`，`eVideo-Setup.tar.zst` SHA-256 `62691a8db3e02d27de988142c7b8d26eb62575e081a07b46a979e44190169e15`（82,332,622 字节）。基线明细见 `verification/evidence/editing-c3-20261217/data/baseline.json` 与 `desktop-build-final.log`。
- 验收均在隔离根 `C:\Users\love_\eVideoAcceptance\c3-edit-20261217-final`（UI 全流程/异常）与 `c3-worker-crash-20261217-final`（Worker 崩溃注入）内使用合成素材与回环合成 Chat（`127.0.0.1:18656`）；未读取正式用户项目、未调用真实模型、未外发网络。

### 16.2 C3-01 桌面 UI 完整剪辑闭环结果

在真实 Electrobun 桌面窗口（`evideoVerify prepare-desktop/start-desktop` 解包当前构建）中，由 Computer Use 执行真实点击/输入并截图：

1. **对话提出需求 → Agent 生成结构化 EditPlan**：合成 Chat 依次调用受治理的 `probeEditMedia` → `submitEditPlan`，对话出现「剪辑计划 · 第 1 版」卡片：标题、需求原文、输出 1280×720/30fps、总时长 5.00 秒、3 个片段（素材文件名、相对路径、「原始素材」标签、裁剪 `[start,end)`、成片位置）。`screenshots/01-plan-draft-v1.png`。
2. **调整片段（内联编辑）**：卡片提供「修改片段」：输出画幅/帧率、片段素材、起止毫秒、启用、上移/下移/删除、新增片段；实测把片段 2 起点 300→200 ms、取消片段 3 启用并保存 → 卡片为第 2 版，总时长 4.10 秒，片段 3「已停用（不参与成片）」。`02-plan-edit-form.png`、`03-plan-rev2-after-edit.png`。Agent 修订路径（`submitEditPlan` 携带 planId/expectedRevision）由既有自定义工具与 REST `PUT /api/editing/plans/update` 承担，未重复实现。
3. **确认审批**：点击「确认并批准」→「已批准」、已批准第 2 版、2 个输入快照、审批时工程 revision 6；按钮切为「开始渲染」。`04-plan-approved.png`。审批按钮使用当前 revision 的 `expectedRevision`，后端重新探测输入快照并绑定摘要；二次点击由 busy/后端状态校验兜底。
4. **启动渲染、真实进度**：点击「开始渲染」→ 渲染任务卡片显示任务短 ID、「渲染中」、进度条与「正在本机 FFmpeg 渲染…（N%）」；随后「已完成」。`05-plan-rendering.png`。由于 UI 轮询为 1.5 s 而主成片仅 4.1 s，界面截图只截到 0% 帧；中间百分比由 `verification/editingC3.test.ts` 对 `renderJob.progress.percent` 直接断言（`0 < percent < 100` 且最终 100），长时间任务落盘进度见 `data/interrupt-job-running.json`（86.53%）。
5. **失败/异常状态**：卡片按 `queued/running/finalizing/interrupted/failed/cancelled` 显示中文状态、说明文案、`error.code` + 单行摘要（≤220 字符）+ 可折叠「查看技术细节」（`details`/stderr 上限 4000 字符）；动作请求错误在刷新后保留、不再被 `load()` 清空。
6. **定位输出 Asset 与播放成片**：成功后卡片显示「成片 · 派生剪辑结果」「已登记为项目素材」、系统生成的 `assets/editing/<planId>/<jobId>.mp4`、规格、素材 ID、`派生自` 输入素材 ID；复用既有 `videoPlayer.vue` 播放（真实点击播放出现测试画面与 00:01/00:04 时间轴）→ `06-plan-succeeded.png`、`07-final-playing.png`。

**修复的阻断/缺陷**（均为 C2 既有代码最小修复，详见 16.4）：动作错误被刷新清空；失败渲染后计划卡在 `rendering`（`lastError.details` 被严格 schema 拒绝且 `.catch` 吞掉），导致无法显式重试；`queued` 被状态查询误判 `interrupted`；排队/取消竞态可把 cancelled 任务改回 running；并发重复启动会留下孤立失败任务；Windows 暂存空目录未清理。

### 16.3 C3-02 预览、保存与导出结果

- 成片播放：卡片用既有 `videoPlayer.vue` + `workspaceFiles.acquireUrl(path, "video/mp4")` 播放已登记派生 Asset；不重写播放器、不生成代理。F5 刷新和应用重开后播放器均可恢复（`08-after-f5-refresh.png`、`09-after-app-restart.png`）。
- 成片 Asset：`project.json` 中 `assets[]` 新增 `origin="derived"`、`derivedFrom=[A,B]`、`sha256`、`mimeType=video/mp4`；输出路径 `assets/editing/<planId>/<renderJobId>.mp4`；FFprobe 实测 H.264 yuv420p 1280×720 30fps SAR 1:1 + AAC 48000 Hz stereo，4.100 s/157,106 字节，文件 SHA-256 与 Asset 一致；输入素材字节未变。`data/main-success-summary.json`。
- 保存成片：点击卡片「保存成片…」→ 原生另存对话框 → 隔离 `exports/c3-final-output.mp4`，SHA-256 与已登记 Asset 完全一致（`1a769c…e9e29`）。「在文件夹中定位」复用 `/api/workspaces/files/reveal`。
- 项目导出：点击卡片「导出项目 ZIP」（复用 `workspaceFiles.exportZip`→`saveFile`）→ `exports/c3-project-export.zip`；13 个条目：`project.json`、`assets/editing/55b5e1ec-…/c2cccebc-….mp4`（1 个派生输出）、3 个原始素材、画布、会话；`.evideo-render*` 条目 0 个；解出 `project.json` 保留 1 个 plan/4 个 Asset（`data/project-roundtrip-from-export.json`）。导出路由在 `validateProjectArchive` 前跳过根 `.evideo-render/`，且 Asset 路径校验本就禁止登记该目录。
- 原始与派生区分：输入片段标注「原始素材」/「派生素材」，输出区块固定标注「成片 · 派生剪辑结果」并显示 `派生自` ID。

### 16.4 C3-03 任务恢复与异常体验

| 场景 | 最终验证结果 | 证据 |
|---|---|---|
| 取消正在执行的任务 | 1080p 长片段渲染中点击「取消渲染」→ job `cancelled`（`EDIT_RENDER_CANCELLED`）、计划 `cancelled`、暂存清理、无输出/Asset；UI 显示终态与原因 | `10-plan-cancelled.png`、`data/final-plans-and-jobs.json` |
| 渲染失败 | 隔离杀死本次 ffmpeg 子进程 → job `failed`（`EDIT_RENDER_FAILED`）、计划 `failed` 且 `lastError` 正确落盘（修复后）、UI 显示紧凑错误 + 折叠细节 + 重试按钮 | `13-render-failed.png`、`data/final-plans-and-jobs.json` |
| 页面刷新 | F5 后重新打开 AI 对话，卡片恢复第 2 版已完成/输出/播放器，无新任务 | `08-after-f5-refresh.png` |
| 关闭并重开应用 | `stop-desktop`→`start-desktop` 后打开项目与对话，卡片从磁盘恢复 | `09-after-app-restart.png` |
| queued/running → interrupted | 60s/1080p 任务 86.5% 时关闭应用（`stop-desktop`），重开后 reconcile 转 `interrupted`、计划 `failed`、`EDIT_RENDER_INTERRUPTED`，不自动重跑 | `11-plan-interrupted.png`、`data/interrupt-job-running.json` |
| 显式重试 | 点击「重试渲染」→ 新 renderJobId/新暂存/新最终路径 → `succeeded`，输出 1920×1080/30fps/60s 登记为 derived；旧 interrupted 任务与旧暂存（1,310,768 字节）保留且不被覆盖 | `12-plan-retry-succeeded.png`、`data/interrupt-retry-summary.json` |
| finalizing 阶段恢复 | finalize 失败（`PROJECT_NOT_INITIALIZED`）后任务保持 `finalizing`；恢复 `project.json` 后 reconcile 自动完成验收/发布/登记，不重新渲染（同一 job） | `15-restart-finalize-recovered.png`、`data/final-plans-and-jobs.json`（「重启登记 · 长片段」） |
| 登记失败只重做登记 | 「登记测试 · 长片段」同一 job 从 `finalizing`→`succeeded`，jobs=1；C2 `editing.test.ts` 另有显式 `finalizeRenderJob` 重试与幂等断言 | `data/final-plans-and-jobs.json` |
| 重复点击不产生重复任务 | UI busy/loading 防重；`editingC3.test.ts` 并发 4× start 只 1 job；排队/取消竞态守卫；失败重试只建新任务、不覆盖旧文件 | `data/tests-bun.txt` |
| Worker 崩溃（隔离） | 独立隔离根的验收副本给 `ffmpegWorker.js` 注入 execute(run) 后退出：job `interrupted`（`EDIT_RENDER_INTERRUPTED`，details `FFmpeg 工作线程已退出（1）`）、计划 `failed`、暂存保留；移除注入后 REST 显式重试新 job `succeeded` | `data/worker-crash-result.json` |

**C2 最小修复清单**（`apps/server/src/utils/editing/renderJobs.ts`）：
1. `settlePlanFromJob` 写 `project.json.lastError` 仅保留 `{code,message,at}`（`editPlanErrorSchema` 严格字段），完整 `details` 留 renderJob；修复“失败后计划卡 rendering”。
2. `reconcileRenderJobs` 增加 `isTrackedInMemory`（activeJobs + 进程内 queue），不再把仍有排队额度的 queued 任务误判 interrupted。
3. `runJob` 进入 running 前校验磁盘仍为 `queued`，防止取消后的 queued 任务复活。
4. `startEditRender`/`retryRenderJob` 对同一计划加进程内串行锁（`withStartLock`），并发重复 start 返回同一活动任务。
5. 暂存清理/发布后目录删除使用 `rm(..., {recursive:true, force:true})`（仍先经 `assertInsideStaging` 校验路径）。

UI 修复/增强（`apps/web/src/components/agent/editPlanCard.vue`、`lib/editModel.ts`）：素材路径/来源/成片位置展示、内联片段编辑（顺序、起止毫秒、启用、增删、画幅/fps）、`updateEditPlan` API、错误保留与紧凑错误摘要/折叠细节、进度百分比文案、状态说明、成片播放器/保存/定位/导出 ZIP。未新增后端表或接口（仅复用既有 `/api/editing/*`、`/api/project/get`、`/api/workspaces/files/*`）。

### 16.5 修改及新增文件

- 修改：`toonflow/apps/server/src/utils/editing/renderJobs.ts`（16.4 的 1–5）
- 修改：`toonflow/apps/web/src/components/agent/editPlanCard.vue`（C3 卡片体验）
- 修改：`toonflow/apps/web/src/lib/editModel.ts`（`updateEditPlan`、错误字段）
- 新增：`verification/editingC3.test.ts`（4 项 C3 测试）
- 新增：`verification/evidence/editing-c3-20261217/harness/{c3SyntheticEditingServer.ts,c3PrepareRoot.ts}` 与 `README.md`、`data/*`、`screenshots/*`（15 张）
- 修改：本文件第 16 节
- 未改：数据库、Asset 模型、通用 FFmpeg 工具策略、`packages/ffmpeg/src/ffmpegWorker.ts`、`utils/media/tasks.ts`；未改旧 Alpha 文件。

### 16.6 测试命令与结果

- `bun test --tsconfig toonflow/apps/server/tsconfig.json verification/editing.test.ts`（bun 1.4.4）→ **12 pass / 0 fail**
- `bun test --tsconfig toonflow/apps/server/tsconfig.json verification/editingC3.test.ts`（bun 1.4.4）→ **4 pass / 0 fail**
  - 真实进度与并发重复启动（1 job、`0<percent<100`、旧暂存不被覆盖、Asset sha/derived）
  - 排队不误判中断 + 取消 queued 不复活
  - 导出 ZIP 排除 `.evideo-render`、保留 `assets/editing/output.mp4`
  - 隔离终止 ffmpeg 子进程 → 计划 `failed` + `lastError` + 显式重试成功
- 回归（bun 1.4.4，逐文件）：`projectModel.test.ts` 7/7、`creativePlanV2.test.ts` 20/20、`creativeRuns.test.ts` 21/21、`klingVideo45.test.ts` 8/8、`verificationTools.test.ts` 4/4
- `node --test verification/creativePolicy.test.ts verification/localGatewayPolicy.test.ts`（Node 24.19.0）→ **13 pass / 0 fail**
- typecheck/build：`apps/server typecheck` 通过、`apps/server build` 通过、`apps/web typecheck` 通过、`apps/web build` 通过、`apps/desktop typecheck` 通过、`bun run build:desktop` 通过（构建 70h0q2jiku1e）。输出见 `verification/evidence/editing-c3-20261217/data/{tests-bun.txt,tests-node.txt,typecheck-build-tests.txt,desktop-build-final.log}`。

### 16.7 人工验收证据

`verification/evidence/editing-c3-20261217/`：

- `screenshots/01`–`15`：真实桌面窗口截图：计划草稿与素材/区间、内联编辑、修订后第 2 版、审批、渲染中、成片成功、播放、F5、应用重启、取消、中断、重试成功、渲染失败、finalizing 重启恢复。
- `data/`：`baseline.json`、`main-success-summary.json`（含 FFprobe 与 sha）、`main-renderjob-succeeded.json`、`project-after-main-success.json`、`project-final.json`、`final-plans-and-jobs.json`（6 个计划与 8 个 job 的最终状态；Worker 崩溃根另有 2 个 job 见 `worker-crash-result.json`）、`interrupt-job-running.json`、`interrupt-retry-summary.json`、`project-roundtrip-from-export.json`、`worker-crash-result.json`、`synthetic-agent-calls.ndjson`、构建/测试日志。
- `harness/`：`c3SyntheticEditingServer.ts`（回环合成 Chat，仅驱动 `probeEditMedia`/`submitEditPlan`，按对话关键词生成合成素材计划与修订）与 `c3PrepareRoot.ts`（在隔离根生成 A/B/C 合成素材并登记、布置受控 FFmpeg）。
- `evidence-manifest.json`：由 `evideoVerify seal` 生成（相对路径/大小/SHA-256）。

### 16.8 尚未完成的事项

- 未在新干净机/正式安装包（NSIS）上重跑人工验收（本轮为开发机 + 当前构建 tar.zst 隔离解包 + 真实桌面窗口）。
- 未实现“无模型从卡片新建空白 EditPlan”的入口；创建仍由对话 Agent（或 REST）发起，卡片负责查看/内联编辑/审批/渲染/播放/保存/导出/重试。
- `finalizing` 状态下 UI 的「重试登记」按钮未做人工点击取证：项目恢复可读后 reconcile 立即自动完成登记；显式登记重试与幂等由 C2 自动化测试覆盖，C3 数据确认同 job 不重渲染。
- 未实现源区间顺序预览（C1 的可选草稿预览）与取消后“复制为新草稿”；均不在 C3 必选范围，未新增代理系统。

### 16.9 已知限制

- 验收机为 Windows 11 开发机，非干净机；结论不外推到安装包/新机。
- UI 轮询 1.5 s，短成片的进度截图只出现 0% 帧；真实中间百分比以 renderJob 落盘与测试断言为准。
- 取消为终态；重试一律创建新 renderJobId/新暂存/新最终路径，不覆盖旧证据。
- 卡片 `details` 仅展示有界 stderr/细节（≤4000 字符）；原始完整 stderr 仍受 renderJob `details` 8000 字符上限约束。
- Worker 崩溃通过隔离验收副本的 worker 脚本注入（不改产品源码），非正式安装包内的崩溃注入。

### 16.10 V2.0 剪辑能力最终交付判断

`EVIDEO_V2_C3_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS`

依据：C3-01 真实桌面卡片闭环、C3-02 播放/Asset/保存/ZIP 导出、C3-03 取消/失败/刷新/重启/interrupted/显式重试/finalizing/幂等/旧暂存保护均已实测通过；发现并最小修复了 C2 的 5 项服务缺陷与 2 项 UI 阻断问题。限制集中在“开发机而非干净机”、“无模型新建入口未做/未点验”和可选预览未做，不影响 V2.0 首版剪辑能力交付；不自动扩大到专业剪辑能力。

> 2026-12-17 负责人正式收口后，C3 最终验收状态更新为 `EVIDEO_V2_C3_ACCEPTED_WITH_KNOWN_LIMITATIONS`，剪辑能力验收状态为 `EVIDEO_V2_EDITING_CAPABILITY_ACCEPTED_WITH_KNOWN_LIMITATIONS`（见第 17 节）。本节保留实施验收时的历史判断。

## 17. C3 正式验收收口（2026-12-17）

最终验收状态：`EVIDEO_V2_C3_ACCEPTED_WITH_KNOWN_LIMITATIONS`

剪辑能力状态：`EVIDEO_V2_EDITING_CAPABILITY_ACCEPTED_WITH_KNOWN_LIMITATIONS`

负责人已认可 C3 实施与验收结论。依据为本文件第 16 节、`verification/evidence/editing-c3-20261217/` 的脱敏证据，以及 `EVIDEO-V2-PHASE2-INTEGRATION-REVIEW` 对必要衔接接口的只读核对。本轮只更新验收状态与结论，不重新实施 C2/C3，不扩大产品代码修改范围。

保留的已知限制（均不阻塞 C3 验收）：

1. 尚未在干净机器和正式 NSIS 安装包上验收。
2. 尚未提供无模型创建空白 EditPlan 的入口。
3. finalizing 状态下的「重试登记」按钮尚未单独人工点击验证；同一任务的自动恢复与显式登记重试由 C3 桌面数据与 C2 自动化测试覆盖。
4. 源区间顺序预览和取消后复制草稿尚未实现；取消仍为终态。

验收范围保持 C1–C3 冻结边界：单视频轨、按序裁剪/拼接、固定画幅 `contain` 适配、固定 MP4（H.264/AAC）。不新增变速、转场、多轨、字幕、水印、关键帧、混音、代理媒体或独立时间线实体；不把上述已明确暂缓的专业剪辑能力重新纳入 V2.0。

---

## 18. 项目迁移与运行历史恢复定向调查（2026-12-17）

任务编号：`EVIDEO-V2-B02-B03-MIGRATION-REVIEW`

最终状态：`EVIDEO_V2_MIGRATION_REVIEW_COMPLETE`

性质：只读调查。未修改产品源码、`project.json` schema、Creative Plan/renderJob 状态机，未实现 ZIP 导入 UI，未开始 B-01，未运行构建、安装、真实模型、真实计费或 Git 提交/推送。结论追加在本文件（C1 存储边界、第 9 节 renderJob 设计、第 16–17 节 C3 收口的直接续篇），不另建审计文档；`docs/eVideoV2ImplementationPlan.md` 第 2.6 节 B-02/B-03 的定范围建议在本节给出技术依据，不在本轮改写其历史结论。

### 18.1 Git 与工作区基线

| 项目 | 2026-12-17 调查开始时实测值 |
| --- | --- |
| 分支 / HEAD | `V1.0.0.0_dev` / `327705043a4769e7a8b1e65765b270045d75c582`（`docs(evidence): record phase-1 acceptance reports and sanitized evidence`） |
| 与远端 | `origin/V1.0.0.0_dev...HEAD` 为 `0 behind / 5 ahead`；本轮未 fetch、未 push、未提交 |
| 工作区 | 25 个已跟踪修改；127 个未跟踪文件（21 个顶层未跟踪项，含 `toonflow/` 新目录与 `verification/evidence/`） |
| 并发/锁 | 无 `.git/index.lock`；未观察到调查期间其他进程改写相关文件；本判断仅来自本机状态，不是对其他并发操作者的绝对保证 |
| 相关既有工作 | `toonflow/apps/server/src/utils/project/*`、`utils/editing/*`、`agent/tools/editing.ts`、`routes/project/*`、`routes/editing/*`、`apps/web/src/components/agent/editPlanCard.vue`、`apps/web/src/lib/editModel.ts` 及 C2/C3/A2 证据均为未提交工作；`docs/eVideoV2ImplementationPlan.md` 已有未提交的第二阶段整合评估修改 |
| 证据基线 | `verification/evidence/phase2-e2e-20261217/`（`data/migration-observation.json`、README 第 7 节、截图 17–18）记录了迁移后的 404 与播放器缺失；本轮未改写、未重封存任何证据 |
| 本轮写入 | 仅本文件末尾追加本节；未运行构建/安装/测试，未写入 `dataDir`、工作区或 `verification/` |

保护确认：未执行 `git reset`、`clean`、`restore`、`checkout`、`rebase`、`merge`、`commit`、`push`；未删除、覆盖或暂存既有修改与证据。`toonflow/` 产品源码、`project.json`、Creative Plan/renderJob 与已有证据保持原样。

### 18.2 实际代码调用链

以下均为当前工作树 `[源码确认]`，不只看文档。

#### 18.2.1 数据目录、工程初始化与打开

- 桌面端 `apps/desktop/src/index.ts`：`dataDirectory = TOONFLOW_DATA_DIR ? resolve(override) : Windows/macOS 的 resolve(installDirectory, "data")（Linux 为 appData/toonflow/data）`，传入 `createApp`；`utils/conf/index.ts` 将 `TOONFLOW_DATA_DIR` 固定为真实路径并把 `conf.path` 放在该目录。项目工作区默认在 `<dataDir>/workspaces/...`，Creative Plan、renderJob、mediaTasks 都是 `dirname(conf.path)` 下的同级运行时目录。桌面对模型目录另有 `modelCatalogDataMigration`，**不存在项目/运行历史的通用数据目录迁移机制**。
- 新建：`apps/web/src/pages/home/index.vue::createProject` → `GET /api/workspaces/check` → `GET /api/workspaces/files/list` 判断空目录 → 空目录写 `画布1.json` → `POST /api/project/initialize` → `utils/project/index.ts::initializeProject`。后者生成随机 `project.id`、`revision=1`、`schemaVersion=1`，`writeAtomic(..., { exclusive: true })`，已有 `project.json` 时返回 `PROJECT_EXISTS`，不覆盖。
- 打开：`workspaceStore.openProject` → `checkProjectDirectory` → `GET /api/project/get` → `getProjectState` → `readProjectRecord` → `parseProjectText`（`utils/project/schema.ts`，Zod `strictObject`；格式 `eVideoProject`，仅接受 `schemaVersion=1`，未知版本 `PROJECT_VERSION_UNSUPPORTED`，不自动迁移）。
- `project.json` 的工程内容为 `story`、`characters`、`scenes`、`shots`、`assets`、可选 `editPlans`（上限 64）。`assetSchema` 为 `id/kind/path/mimeType?/sha256?/origin/derivedFrom?`；`editPlanSchema` 含定义、`status`、`approval`、`inputProjectRevision`、`activeRenderJobId`、`outputAssetId`、`lastError` 等。`resolveAssetFile` 与 `projectRelativePath` 拒绝绝对路径、`..`、控制字符、`project.json`、`.evideo-render/`、符号链接和越界路径；`protection.ts::assertProjectPathMutable` 保护 `project.json` 和 `origin=original` 素材，`patchProject` 用工作区锁、`baseRevision` 与原子写提交增量。**工程内容恢复的权威数据源完整，问题是运行历史不在这个文件里，且前端用错了成片路径来源。**

#### 18.2.2 项目 ZIP 导出

- 前端入口：`apps/web/src/pages/home/pages/projects/index.vue::exportProject` 与 `editPlanCard.vue::exportProjectZip` → `apps/web/src/lib/workspaceFiles.ts::exportZip` → `GET /api/workspaces/files/export`。
- `routes/workspaces/files/export.ts::collectFiles` 递归整个项目目录：跳过项目顶层 `.evideo-render/` 和私有模型目录；拒绝符号链接/特殊文件、含 `\` 或 `:` 的文件名、越界 realpath；限制 10000 个文件和目录、总大小 1 GB；随后调用 `u.project.validateProjectArchive(files)` 并在内存中用 `fflate.zip` 打包。
- `validateProjectArchive`（`utils/project/index.ts`）：要求根目录 `project.json` 精确命名（存在时）；UTF-8 解码并走 `parseProjectText`；对每个 `project.assets` 检查包内对应文件存在，若 `asset.sha256` 存在则校验 SHA-256；不校验包内额外文件，也不认识迁移快照。旧工程无 `editPlans` 合法（可选），`sha256` 也可选（兼容旧数据）。
- **ZIP 实际携带**：`project.json`、原始 Asset、`origin=derived` 的成片 Asset（包括 `assets/editing/<editPlanId>/<renderJobId>.mp4`）、`.agent/sessions/*.jsonl`、画布及其他项目目录内文件。**不携带**：`<dataDir>/creativeRuns/workspace<hash>/`、`<dataDir>/renderJobs/workspace<hash>/`、`<dataDir>/mediaTasks/workspace<hash>/`——它们不在项目目录内，导出循环看不到。`.evideo-render/` 内部暂存会被跳过；若成片已发布并登记为 Asset，则文件与 `project.json` 的 Asset 记录都在 ZIP 内。已有 E2E 证据证明 ZIP 往返后 `project.json`、4 个 Asset 与导出的成片 SHA-256 一致。

#### 18.2.3 当前 ZIP 导入能力

- `router.ts` / `routes/workspaces` 中**没有本地 ZIP 上传/导入路由**；`routes/workspaces/clone.ts` 是 `POST /api/workspaces/clone`（`url + name + directory`），走 `workspaceDownload.downloadPublicFile(..., httpsOnly)` 下载远程文件，强制要求包内存在合法 Toonflow 画布 JSON（`toonflowCanvas`），然后 `mkdtemp` + 顺序写文件。它不是本地文件导入、不适用于 eVideo 工程语义，也不应被改造成导入入口。
- 首页/项目页/卡片只有新建、打开已有文件夹、最近项目、导出 ZIP；没有 `<input type=file accept=".zip">` 对应的项目导入组件。`phase2-e2e-20261217` 的迁移验证是“手工解包复制到新隔离工作区”的测试夹具，明确不是产品功能。
- 可复用的底层只有 `validateProjectArchive`（工程 schema + Asset 存在/哈希）与 `utils/plugins/install.ts::skillZip`（有界 ZIP 解析）。`skillZip` 校验目录/中央目录一致、仅存储或 Deflate、拒绝加密/ZIP64/链接及特殊文件、拒绝不安全路径段（`..`、`.`、盘符/冒号、保留设备名、尾随点和空格）、大小写不敏感重名/文件目录冲突、声明大小与实际 CRC、解压总大小与单条 `maxOutputLength`；调用方仍须自行限制**输入压缩包字节数**（clone 用下载上限 512 MB），并限制入口数与解压后总大小。现有 `validateProjectArchive` 本身不负责目标目录冲突、导入原子性、快照或历史安全降级。

#### 18.2.4 Creative Plan v1/v2 的存储、查询与恢复

- 存储路径（`utils/creativeRuns.ts`）：`join(dirname(conf.path), "creativeRuns", \`workspace${workspaceKey(cwd)}\`, \`plan${planId.replaceAll("-", "")}.json\`)`；`workspaceKey(cwd) = sha256(identity(resolve(cwd)))`（Windows 路径小写）。**键是工作区绝对路径哈希，不是 `projectId`**；没有索引文件，`storedPlans` 只扫描当前目录下 `plan[0-9a-f]{32}.json` 并逐条解析。
- `planV2RecordSchema`（strict）：`version:2`、`id`、`sessionFile?`、`sourceRunId?`、`executionRunIds?`、`revision`、`title`、`goal`、`request`、`projectId`、`projectRevision`、`status`（`proposed/approved/rejected/running/completed/failed/cancelled`）、`steps`、`approval?`、`resolvedRefs?`、`createdAt/updatedAt`。每步含 `id/index/key/title/description/dependsOn/state/taskId?/runId?/artifacts/error?/result?` 以及动作定义字段（`story/character/scene/shot`、`request/originalPrompt/promptSkill`、`sourceStepId/shotId/assetId`、`mode/targetId` 等）。v1 记录没有 `projectId`、`resolvedRefs`，采用 `adoptedPath/adoptions`；v2 的采用通过 `adoptMedia` 步骤与 `project.json` Asset 完成。
- 查询：`GET /api/creative/plans/get` → `creative.getPlan(cwd, planId)` → `readPlan` 按**当前 cwd 的路径哈希**找文件；不存在直接 `404「创作计划不存在」`；`listPlans` 同样只列当前路径哈希目录。`getPlan` 对 `status=running` 或含 `state=unknown` 的记录会调用 `refreshPlanV2Record`：对 generate 步骤用 `mediaTasks.status(cwd, taskId, ...)` 查询（`mediaTasks` 也在 dataDir、按 cwd 哈希存储），查询不到会标 `interrupted` 并写回，**不会自动重新提交**。但 `beginStep` 要求 `status approved/running` 且 `approval.digest === planDefinitionDigest(plan)`，`executePlanStepV2` 对 generate 步骤会调用 `mediaTasks.start/wait`（真实模型/外部任务），`runPlanV2` 会执行所有依赖已满足的 pending 步骤；`confirmPlan` 只接受 `proposed`。**把一个 approved/running 记录恢复成可执行 plan 会重新打开“继续执行”按钮（`creativePlanCard.vue` 会 emit approved → 对话让 Agent 调 `executeCreativePlan`），这是迁移场景的模型重复调用风险，不是普通只读显示问题。**
- 迁移失败链：Chat 会话文件在 `<project>/.agent/sessions/*.jsonl`，其工具结果保存了 `submitCreativePlanV2` 的 `planId`，所以 ZIP 解包到新目录后同一对话仍能渲染出计划卡并挂载组件；卡片请求 `GET /api/creative/plans/get?directory=<新目录>&planId=<旧 ID>`；新目录路径哈希与原目录不同（即使路径相同，新 dataDir 下没有 `creativeRuns`），`readPlan` `ENOENT` → 404；`creativePlanCard.vue` 的 catch 直接 `error.value = cause.message`，显示 Axios 的 `Request failed with status code 404`。若没有 `.agent/sessions`，当前也没有项目级 Creative Plan 列表 UI，计划卡片根本不会出现；恢复历史时不能假定会话总在。

#### 18.2.5 EditPlan、renderJob 与恢复状态机

- `EditPlan` 在 `project.json` 内，`editPlans[].outputAssetId` 指向 `assets[]` 中 `origin=derived` 的成片 Asset，`assets[].path` 是项目相对路径，`sha256` 在登记时写入；`editPlan.approval.inputs` 是审批时输入快照。C2/C3 的状态机（`utils/editing/schema.ts::assertEditPlanTransition`）和 `patchProject` 不允许整项目保存覆盖编辑计划，也不允许覆盖已成功计划的 `outputAssetId`。
- `renderJob` 路径（`utils/editing/renderJobs.ts`）：`join(dirname(conf.path), "renderJobs", \`workspace${sha256(identity(resolve(directory)))}\`, \`job${renderJobId-no-hyphen}.json\`)`，`renderJobSchema` 含 `projectId/editPlanId/planRevision/planDigest/inputProjectRevision/status/plannedDurationMs/progress/output{path,stagingPath,outputAssetId,sha256,size,durationMs,width,height,fps,hasAudio}/error/createdAt/updatedAt/startedAt/finishedAt`。`startEditRender` 生成 `jobId`、`outputPath = renderFinalPath(plan.id, jobId)`（`assets/editing/<planId>/<jobId>.mp4`）、`stagingPath`，写 job 文件后 `markPlanRendering` 把 `project.json` 的 editPlan 置 `rendering` 并写 `activeRenderJobId`，再入内存队列；`finalizeRenderJob` 校验/发布后一次 `patchProject` 完成 `adopt`（id 为预分配 `outputAssetId`，`origin=derived`，`derivedFrom` 为启用片段 sourceAssetIds）与计划 `succeeded`。job 文件里的 `output` 最终路径与 Asset 的 `path` 是同一个项目相对路径。
- 查询：`GET /api/editing/plans/get` → `getEditPlanWithRenderState`：先 `reconcileRenderJobs`，读 `project.json` 的 plan；若 `plan.activeRenderJobId` 有值则 `readRenderJob`，否则 `listRenderJobs(directory, planId)`；都找不到时返回 `renderJob: null`。project.json 中的 `status: succeeded`、`outputAssetId`、`approval` 仍完整。
- **恢复对账的副作用（关键）**：`reconcileRenderJobs` 遍历 dataDir 当前路径哈希目录下的 job 文件：`queued/running` 且不在进程内活动表 → 改 `interrupted`，并 `settlePlanFromJob(..., "failed", ...)` 写 `project.json`；`finalizing` 且不在 in-flight 表 → `void finalizeRenderJob(...)`，会做文件探测/发布/`patchProject` 登记。**因此若把快照里的 `finalizing` 原样写入新 dataDir，打开工程或查状态就可能自动改 `project.json`/登记 Asset；把 `queued/running` 原样写入会被自动转 interrupted 并改计划状态。**这两种都不能作为“迁移只恢复历史”的被动行为。
- `retryRenderJob(directory, { jobId })` 必须先读到状态为 `failed/interrupted` 的 job 文件；`startEditRender` 对 `plan.status=failed` 返回 `EDIT_RENDER_RETRY_REQUIRED`。所以**没有 job 文件时，已失败/中断的 EditPlan 在现有 UI/API 没有重试入口**（卡片重试按钮也只在 `plan.renderJob` 存在且状态为 interrupted/failed/finalizing 时出现）；成功计划、取消计划不需要重试。
- `mediaTasks` 同样在 `<dataDir>/mediaTasks/workspace<hash>/`；已完成 Creative Plan 的 `artifacts` 存的是项目内文件路径，不依赖 task 文件；运行中/unknown 步骤才会查询 task 文件（新路径查询不到会转 `interrupted`，不会调用模型，但会写回 plan）。

#### 18.2.6 `videoPlayer.vue` 与 EditPlan 卡片

- `apps/web/src/components/videoPlayer.vue` 只接收 `src`，通过 `useMediaPreview(() => props.src, "video")` 准备兼容预览；它不解析项目路径、不查 Asset/renderJob。路径问题在卡片。
- `apps/web/src/components/agent/editPlanCard.vue`：
  - `const outputPath = computed(() => plan.value?.renderJob?.output.path)`（约 222 行）；
  - `const outputAsset = computed(() => plan.value?.outputAssetId ? projectAssets.value[plan.value.outputAssetId] : undefined)`（约 223 行）；
  - `watch([outputPath, () => plan.value?.renderJob?.status, () => props.directory], ...)` 仅在 `path && status === "succeeded"` 时 `useWorkspaceFiles(directory).acquireUrl(path, "video/mp4")`；`saveOutput()` 读取 `outputPath`，`revealOutput()` 用 `outputPath`；模板的「保存成片…」在 `!outputPath` 时 `saveOutput` 直接 `return`（按钮不 disabled，点击无反馈），「在文件夹中定位」`:disabled="!outputPath"`，「成片播放器」只在 `outputUrl` 有值时挂载。
  - 成功区顶端用 `v-if="plan.status === 'succeeded' || plan.renderJob?.status === 'succeeded'"`，所以迁移后卡片仍显示“成片 · 派生剪辑结果 / 已登记为项目素材 / 素材 id”，但 `outputPath` 为空、`outputUrl` 为空；`outputAsset` 只被用于显示 `derivedFrom`，没有参与路径/URL/保存/定位。
- 结论：**是，播放器/卡片错误地把 `renderJob.output.path` 当成成片地址的唯一来源，没有优先使用 `EditPlan.outputAssetId -> project.assets[].path` 的项目相对路径。** `videoPlayer` 本身没有错；`derived Asset` 的文件、路径、哈希与 `project.json` 引用都在。

### 18.3 三类恢复能力的现状

#### A. 工程内容恢复

| 内容 | 当前存放/引用 | 现有 ZIP 是否足以恢复 | 结论/缺口 |
| --- | --- | --- | --- |
| Story、Characters、Scenes、Shots | `project.json`（strict schema） | 是（ZIP 根 `project.json`，`validateProjectArchive` 解析） | 无 schema 缺口；旧工程无 `editPlans` 仍合法 |
| 原始 Asset | 项目目录 + `project.json.assets[]`（`origin=original`，path/sha256） | 是（文件 + 校验） | 原始素材被保护；导出/校验已覆盖 |
| 派生 Asset（含成片） | 项目目录 `assets/editing/<planId>/<jobId>.mp4` + `assets[]`（`origin=derived`，`derivedFrom`） | 是（文件、记录、哈希均在 ZIP） | 文件有效；迁移后 UI 不从它取路径（18.4） |
| EditPlan 定义、审批、`outputAssetId`、`activeRenderJobId`、`status`、`lastError` | `project.json.editPlans[]` | 是（定义与审批完整） | `rendering`/`activeRenderJobId` 是转瞬状态；若导出时正在渲染，导入后会成为悬空引用，需规范化或拒绝（18.5.2） |
| 成片文件本体 | 项目内派生 Asset MP4 | 是（已有 E2E SHA 一致证据） | 文件存在即可播放/另存/定位；路径应来自 Asset |
| `.agent/sessions` 对话/工具结果 | 项目目录 `.agent/sessions/*.jsonl` | 是（导出收集整个目录，除暂存） | 只保证卡片能在原对话中挂载；不是运行历史存储 |

**判断：当前 ZIP 足以恢复全部工程内容**（`project.json` + 原始/派生 Asset + 成片文件；EditPlan 定义/审批也在其中）；不够的是 **运行历史**（Creative Plan/renderJob）和**前端对成片路径的来源选择**。工程内容不依赖 dataDir，这是正确边界，不应把运行历史搬进 `project.json`。

#### B. 创作运行历史恢复

| 数据 | 现状 | 对项目使用者的长期价值 | 是否随 ZIP | 迁移后 |
| --- | --- | --- | --- | --- |
| Creative Plan v2 记录 | `<dataDir>/creativeRuns/workspace<sha256(abs cwd)>/plan<id>.json`；有 `projectId`、`projectRevision`、`resolvedRefs`、逐步 `result/artifacts`、审批 | 高：说明“哪些内容/素材由哪个计划生成、审批了什么、产物在哪、用了哪个模型/提示词规范”；是项目故事/角色/镜头/Asset 的来源账本 | 否 | 新路径/新 dataDir 无文件；旧会话卡片请求 404；`creative/plans/list` 也无 UI 使用 |
| Step 状态与执行结果 | 同上 `steps[].state/result/artifacts/error/taskId/runId` | 终态 `succeeded/failed/interrupted/blocked` 与 `result.entityId/assetId` 有价值；`pending/running` 是临时执行上下文，不应在迁移后继续执行 | 否 | 计划卡无法读取；`taskId` 指向旧 dataDir 的 `mediaTasks`（新路径不存在） |
| 审批信息 | `plan.approval {revision,digest,decidedAt}`；v2 digest 绑定定义（**注意 taskId 当前参与 digest**） | 高：可审计“用户批准的是哪一版计划”；区别于 EditPlan 的输入快照审批 | 否 | 历史快照可保留审计值，但不应让旧 digest 变成新执行授权 |
| `sessionFile`、`sourceRunId`、`executionRunIds`、`step.runId` | 本地会话文件名/Agent Run 标识 | 低/本地运行上下文，不可跨机复现；`sessionFile` 还绑定当前 `.agent/sessions` 文件名 | 否（Session JSONL 本身在 ZIP） | 不应作为跨机历史恢复，避免误把旧会话锁/旧 Run 当当前执行 |
| `step.taskId`、`mediaTasks` | `<dataDir>/mediaTasks/workspace<hash>/`，taskId 被 plan/step 引用 | 查询外部任务/续跑需要；跨数据目录无意义 | 否 | 不应查询旧 taskId 或自动恢复/重跑；终态 artifacts 的项目路径已足够 |
| Creative Plan v1 旧记录 | 同目录；无 `projectId`（有 `sessionFile/adoptedPath/adoptions`） | 旧版本历史；主要价值是迁移兼容 | 否 | 不能仅凭 `projectId` 关联；建议不纳入新快照或只按 v1 旧会话边界保留，不阻塞新版 |

**结论**：必须保留的是“终态计划的定义摘要、审批、步骤终态、实体/Asset 关联、产物路径与模型/提示词来源”；不应恢复的是“可继续执行的 active 状态、旧 taskId/runId/session 绑定、外部任务查询能力”。项目内容（Story/Characters/Scenes/Shots/Assets）已经由 plan 写入 `project.json`，即使不恢复历史也不丢内容；丢失的是来源说明与只读账本。

#### C. 渲染运行历史恢复

| 状态/数据 | 现存位置/引用 | 迁移后当前结果 | 恢复要求 |
| --- | --- | --- | --- |
| `succeeded` | `<dataDir>/renderJobs/workspace<hash>/job<id>.json`；`output.path/outputAssetId/sha256/size/durationMs/width/height/fps/hasAudio`；`project.json.editPlans[].outputAssetId` 与 `assets[]` | job 缺失；EditPlan 状态仍是 `succeeded`（project.json），派生 Asset/文件存在，但卡片 `outputPath` 为空，播放器未渲染、保存静默无效、定位禁用（`migration-observation.json`） | **播放/另存/定位不必依赖 job**：`outputAssetId -> assets[].path` 已足够；若要保留元数据/历史可恢复只读 succeeded 摘要，但必须先校验与 plan/outputAsset 一致，且不能作为唯一播放路径 |
| `failed` / `interrupted` | 同上，含 `error`、`progress`、`output.path`（可能无最终文件） | 卡片无 `renderJob` 时不会出现重试按钮；`startEditRender` 对 failed 计划拒绝，`retryRenderJob` 也找不到 job → 现有 UI/API 无法重试 | 若产品希望迁移后仍可重试，需恢复安全的终态失败摘要到目标 dataDir（不覆盖），或另加计划级重试入口（后者会动状态机/API，不建议本轮做）；重试必须由用户显式触发，且先通过 `verifyApprovedPlanInputs` 的哈希校验 |
| `cancelled` | 同上，含取消错误 | job 缺失不影响工程内容；无重试入口 | 可作为只读终态历史；不得自动重启 |
| `queued` / `running` | job 状态为活跃；plan 通常 `rendering`，`activeRenderJobId` 指向 job；可能存在 `.evideo-render/` 暂存 | 原 dataDir 中同数据目录重开时 `reconcileRenderJobs` 会转 `interrupted` 并改 plan；迁移后若原样恢复到新 dataDir，`reconcileRenderJobs` 会把无内存 active 的 queued/running 也转 interrupted，并 `settlePlanFromJob` 改 `project.json` | **不得自动恢复/继续/排队/重跑 FFmpeg**；导入时规范化为 `interrupted`（或直接丢弃），同时把 plan 的 `rendering` 规范化为可展示的失败/中断语义；不要带入内存队列。迁移不产生新的 FFmpeg 进程 |
| `finalizing` | job 已过 FFmpeg 但输出验收/登记未完成；plan 可能仍 `rendering` 或已 `succeeded`；输出可能已发布为未登记文件 | 若把 finalizing 写进新 dataDir，`reconcileRenderJobs` 会自动 `finalizeRenderJob`（探测/发布/`patchProject`/`adopt`）；可能重复登记或改工程，且非用户动作 | **不允许作为 finalizing 恢复**。若 project.json 的 plan 已 `succeeded` 且 `outputAssetId` 存在且与 job 输出 SHA 一致，可仅记为只读 succeeded 或忽略 job；否则规范化为 `interrupted`/只读失败并保留原始暂存/最终文件为孤儿文件（不自动采用、不自动重渲染）。不允许自动重跑 FFmpeg；显式重试必须新 `renderJobId`/新路径 |
| `progress`、日志尾 | job 记录；进度只写 job，不写 project.json | 可省略/只作展示；不是工程内容 | 迁移不应复制“正在运行”进度为当前活动任务；可保留终态快照的展示字段，不进入内存活动表 |
| 输出路径 vs Asset 路径 | `renderJob.output.path` 与 `Asset.path` 都是项目相对路径（finalize 同源） | 当前 UI 只看 job.path → 丢失；Asset.path 仍在 | 以 `outputAssetId -> Asset.path` 为主；`renderJob.output.path` 仅作旧包/元数据 fallback（两者不一致时以 Asset 为准并记录告警） |

**结论**：已成功完成的任务不需要为了播放、保存、定位而迁移完整 job；派生 Asset 已提供路径/哈希/血缘。需要迁移的只是可选的可读历史摘要；对 failed/interrupted 是为了保留显式重试入口，对 queued/running/finalizing 必须先安全降级，绝不自动执行或自动登记。

### 18.4 播放器无法恢复的根因（重点问题 1、2）

**问题 1：为什么 ZIP 解包后 EditPlan 和 Asset 存在，但播放器无法恢复成片？**

1. `project.json` 的 EditPlan 确实存在，`status:"succeeded"`、`outputAssetId` 指向派生 Asset；`assets[]` 记录 `id/kind:"video"/path:"assets/editing/<planId>/<jobId>.mp4"/sha256/origin:"derived"/derivedFrom`；文件随 ZIP 解包在新目录存在。因此工程内容与成片文件没有丢。
2. 但同一 EditPlan 的 `activeRenderJobId` 指向 `<dataDir>/renderJobs/workspace<旧路径哈希>/job<id>.json`；该目录不随 ZIP 携带，且新 dataDir 即使有旧目录名也因路径哈希变化/文件缺失找不到。
3. 卡片加载 `GET /api/editing/plans/get` → `getEditPlanWithRenderState` → `reconcileRenderJobs` 只扫描新 dataDir 当前路径哈希的 `renderJobs`（空）→ `readRenderJob`/`listRenderJobs` 返回空 → 响应 `plan.renderJob = null`。`getProjectState` 仍成功，`projectAssets` 缓存中 `outputAsset` 有值。
4. `editPlanCard.vue` 的 `outputPath = plan.renderJob?.output.path` → `undefined`；`outputUrl` 的 `watch` 要求 `path && renderJob.status === "succeeded"` → 永不调用 `acquireUrl`；`<videoPlayer>` 不挂载。保存按钮虽显示但 `saveOutput()` 因 `!outputPath` 直接返回；定位按钮禁用。用户看到“已完成/已登记为项目素材”但没有播放器和可用的保存/定位。
5. 因此根因是**前端路径来源错误**（把 dataDir 运行记录当唯一来源）+ **dataDir 运行历史不随工程包迁移**；不是 Asset 丢失、不是 `videoPlayer.vue` 播放失败、不是 `project.json` 损坏或 ZIP 缺成片文件。

**问题 2：播放器是否错误依赖 `renderJob.outputPath`，而没有优先使用 derived Asset 的项目相对路径？** **是。** 代码证据：`editPlanCard.vue` 第 222/223/233–246/460–479 行；修复时优先级应为 `plan.outputAssetId -> project.assets[id].path`（校验 kind=video 且 path 在项目内）→ 仅当无 Asset 时回退 `plan.renderJob.output.path`（旧数据兼容）；状态门槛也应基于 `plan.status === 'succeeded'`（以及已验证的 `outputAssetId`），而不是要求存在 renderJob。播放器组件本身不需要知道 renderJob。

### 18.5 Creative Plan 与 renderJob 的最小迁移数据集合

#### 18.5.1 快照载体与最小结构建议

建议的 B-lite（ZIP 附加可迁移历史快照，不改 `project.json` schema）：

- ZIP 顶层保留目录 `.evideo-migration/`（**只在 ZIP 内存包中生成，不写入项目目录；导出遍历应像 `.evideo-render` 一样跳过同名项目目录**），其中放 `snapshot.json`。导出完成后重新导出应生成新的 `snapshotId`，不复用旧快照。
- 结构（版本独立于 `project.json`，不新增数据库）：

```ts
// 建议的最小信封；record 直接由现有 zod schema 校验，不复制第二套持久化模型
type MigrationSnapshotV1 = {
  format: "eVideoMigrationSnapshot";
  schemaVersion: 1;
  snapshotId: string;            // 每次导出新 UUID
  exportedAt: number;
  appVersion?: string;
  project: { id: string; revision: number };
  creativePlans: Array<{
    sourceStatus: "completed" | "failed" | "cancelled" | "rejected";
    record: CreativePlanV2;      // 过滤/规范化后的 planV2RecordSchema 记录，保留原 id
  }>;
  renderJobs: Array<{
    sourceStatus: RenderJobStatus;
    record: RenderJobRecord;     // 规范化后的 renderJobSchema 记录；不会是 queued/running/finalizing
    importNote?: string;         // 例如 finalizing 的降级原因，不写进现有 schema 字段
  }>;
  skipped: Array<{ kind: "creativePlan" | "renderJob"; id: string; reason: string }>;
};
```

- 只包含 `project.id` 与快照 `projectId` 严格相等的 v2 Creative Plan；v1 无 `projectId`，不纳入强关联恢复（可注明遗留）。只包含属于该项目的 renderJob（`job.projectId === project.id` 且 `editPlanId` 存在于 `project.json`）。
- 快照写入前校验：`project.json` 解析成功、Asset 全部存在/哈希通过、快照 `projectId`/`projectRevision` 匹配（不要求 revision 完全相等作为唯一条件，但要校验 `projectId`，并对 revision 做信息展示/冲突告警）、所有 record 通过现有 schema、大小/条目限额。目标 dataDir 中不覆盖任何已有文件（见 18.8）。

#### 18.5.2 Creative Plan 的最小字段集合（问题 4、5）

| 类别 | 保留到历史快照 | 不恢复/不作为可执行状态 |
| --- | --- | --- |
| 计划头 | `id`（保留以便 `.agent/sessions` 中的卡片找到）、`revision`、`title`、`goal`、`request`、`status`（仅终态）、`projectId`、`projectRevision`、`createdAt`、`updatedAt` | `proposed/approved/running` 不清洗直接恢复；它们会打开批准/继续执行入口并可能导致模型重复调用 |
| 审批 | `approval {revision,digest,decidedAt}` 作为审计显示；`resolvedRefs` 的实体/Asset 引用；审批对应版本号 | 不把旧审批变成新环境的执行授权；不自动 `confirm`/`beginStep` |
| Step 定义与来源 | `id`、`index`、`key`、`title`、`description`、`action`、`dependsOn`；故事/角色/场景/镜头 step 的 `mode`、`targetId` 与定义字段；生成 step 的 `providerId/modelId`、`request`、`originalPrompt`、`promptSkill`；采用 step 的 `sourceStepId/shotId/assetId` | 不把 `taskId` 当可查询任务；不把外部任务/模型调用信息当执行入口 |
| Step 结果 | `state`（仅 `succeeded/failed/interrupted/blocked` 等终态；`unknown` 归一为 `interrupted`）、`result {entityId?, assetId?, projectRevision?}`、`artifacts[] {path, mediaType, mimeType?, sha256}`、简短 `error` | `pending/running/unknown` 状态、`runId`、执行 Run 列表、原始 `taskId` 查询能力、媒体任务进度 |
| 本地运行上下文 | 无 | `sessionFile`（旧会话文件名）、`sourceRunId`、`executionRunIds`、`step.runId`；这些不跨机可复现，且 `sessionFile` 会触发会话锁/旧会话语义 |
| 大字段 | 故事标题/简介等审阅摘要、生成提示词与 skill 溯源（用于理解与复现）；可限制截断/条目数 | 不把未完成的脚本草稿或临时上下文标为当前工程内容；不把它们写回 `project.json` |

**两处必须写进实现注意的现有代码细节**：

1. `planDefinitionDigest` 的 v2 分支只排除了 `state/runId/artifacts/error/result`，**`taskId` 仍参与摘要**（`utils/creativeRuns.ts` 约 563–592 行）。如果为了“去执行化”直接删掉 `taskId` 而保留原 `approval.digest`，恢复记录的 digest 将不再匹配。对只读显示（不调用 `beginStep`/`confirmPlan`）不报错，但这是数据一致性债务。最小处理是：**保留原 `taskId` 仅作历史字段、不查询不执行，或把快照定义为独立只读视图、绝不喂给 `creativeRuns` 状态机**。推荐后者更干净；若为少写 UI 直接回填 live 记录，必须禁止所有执行路径并明确 digest 语义。
2. `refreshPlanV2Record` 会对 `state=unknown` 或 `status=running` 查询 `mediaTasks` 并可能写回；导入快照前必须把非终态 Step 归一化，避免首次 GET 触发本机写操作。`getPlan` 对 `status=failed` 且无 `unknown` 不刷新，可作为只读终态。

#### 18.5.3 renderJob 的最小字段集合与状态矩阵（问题 3、7、8）

**已成功完成的 job 是否必须迁移？不必。** `project.json` 的 `EditPlan.outputAssetId` + `assets[].path/sha256/derivedFrom` 已覆盖播放、保存、定位和来源展示；renderJob 中的 `width/height/fps/durationMs/hasAudio/size` 是增强显示，`progress/error` 是运行历史。最小实现只修 UI 路径；若保留 job 快照，必须与 project.json 的 succeeded plan 和 outputAsset 交叉校验，不能反过来让 job 成为唯一权威。

| 导出时 job 状态 | 推荐快照/恢复动作 | 对 `project.json` 的处理 | 允许自动发生的事 |
| --- | --- | --- | --- |
| `succeeded` | 可选：保留为只读 `succeeded` 摘要（校验 `plan.status=succeeded`、`plan.outputAssetId` 存在、Asset path/sha 与 `job.output` 一致）；否则只保留 `skipped` | 不修改；若 `activeRenderJobId` 悬空，UI 以 Asset 恢复，不要求 job | 无；不得自动 `finalize/reconcile` 或重新 adopt |
| `failed` | 可作为只读终态 `failed` 保存（记录错误摘要、输出尝试路径）；只有在其 `plan.status=failed` 且 `approval` 仍有效时保留显式重试入口 | 不修改；`lastError` 可保留 | 无；重试必须用户显式点击并重新通过 `verifyApprovedPlanInputs` |
| `cancelled` | 可作为只读终态 `cancelled`；无重试入口 | 不修改 | 无；不自动重启 |
| `interrupted` | 可保留为只读 `interrupted`；显式重试只创建新 job/新路径 | 不修改（若 project plan 仍 `rendering`，按下一行规范化） | 无；不自动重试 |
| `queued` / `running` | **不要原样恢复**：保存快照时标记 `sourceStatus`，导入时将 record 归一为 `interrupted`（清理为迁移中断原因）或直接不恢复到 live `renderJobs`，只保留只读摘要；不进入内存队列/活动表 | 若导入项目的 plan 仍是 `rendering` 且有对应的未完成 job：用现有允许的 `rendering -> failed` 转换写入 `lastError`（如“上次渲染已中断，需确认后重试”），清/保留 `activeRenderJobId` 指向只读 interrupted 摘要；不能用新 schema/新状态 | **零 FFmpeg、零模型、零任务入队**；不自动跑 `runJob`/`reconcile` 的运行分支 |
| `finalizing` | **禁止以 finalizing 状态恢复**；若 project.json 已是 `succeeded` 且有匹配 outputAsset，可记录为只读 `succeeded` 或不恢复 job；否则归一为 `interrupted`/`failed` 只读摘要，保留原输出为未登记文件（不自动 adopt） | 若 plan 仍 `rendering`，按现有状态机规范化为 `failed`；若 plan 已 succeeded 不修改；不得自动 `finalizeRenderJob` | **零 FFmpeg、零自动验收/发布/登记**；显式重试必须使用新 `renderJobId`/新 staging/final 路径，旧路径保留不覆盖 |

补充：`reconcileRenderJobs` 的代码已证明会对 `finalizing` 异步调用 `finalizeRenderJob`、对无内存活跃的 `queued/running` 调 `settlePlanFromJob`；因此**任何把这些活跃状态直接写入目标 dataDir 的导入方案都不合格**。旧 ZIP 没有快照时，也应在导入预检中检查 `project.json.editPlans[].status === "rendering"` 的悬空计划，并按同样规则给出提示/规范化，不能留下永久轮询的“渲染中”卡片。

### 18.6 方案 A/B/C/D 对比与推荐

| 方案 | 工程内容 | Creative Plan 历史 | renderJob 历史 | 改动范围/复杂度 | 数据一致性/兼容性 |
| --- | --- | --- | --- | --- | --- |
| A：只恢复工程内容 | ZIP 的 project.json + Asset（现状已具备） | 不恢复；卡片 404（可加友好提示） | 不恢复；播放/保存/定位目前坏，但修 UI 用 Asset.path 后可用；failed/interrupted 无重试入口 | 最小：改 `editPlanCard` 路径来源；若加 404 提示改 `creativePlanCard` | 最安全；旧 ZIP 原样可用；不引入快照/导入逻辑；但不满足 Creative Plan/render history 迁移诉求 |
| B：ZIP 携带必要历史快照 + 导入验证/降级 | project.json + Asset 不变 | 终态 v2 快照；`projectId` 关联；只读历史；非终态不恢复 | 仅安全终态/规范化摘要；active/finalizing 不原样恢复；不自动重跑 | 中：快照信封、导出附加、预检/导入路由、状态归一化、测试；无 schema/DB 改动 | 需严格冲突/哈希/路径/覆盖规则；对旧 ZIP、旧 project.json 可向后兼容；可与 A 的 UI 修复独立交付 |
| C：项目内外分离存储 + 迁移映射 | project.json 仍权威；dataDir 保留原存储 | 导出附加快照；打开时按项目 ID + 迁移元数据恢复索引/关联 | 同 B-lite 或更复杂 | 高：额外映射索引/迁移元数据、项目 ID 冲突、来源/副本区分；等于 B 加一层映射 | 在没有新需求（如跨机、多副本同步、按项目 ID 聚合历史）时，新增映射没有收益且增加一致性风险；当前 `workspaceKey(path)` 已天然隔离路径副本，故**不推荐 C** |
| D：更简单方案 | 只做 A 的播放器修正 + 将 Creative Plan 404 变成明确“本机运行历史不在工程包”提示，不携带历史 | 不恢复，用户明确知道边界 | 不恢复；成功成片可播放/保存/定位；失败/中断只显示提示，不提供迁移后重试 | 很小：两个前端组件小改；不碰持久层 | 兼容性最好、零迁移面；代价是接受 B-02 已知限制。若负责人决定 V2.0 不承诺运行历史可携带，**D 是合理的最小收口** |

**推荐**：采用 **B-lite（ZIP 携带终端历史快照 + 校验/安全降级）+ A 的播放器路径修正**。理由：

1. 用户已经实测到“Creative Plan 卡片 404”和“成片播放器/保存/定位失效”，A 只解决后者；B-lite 用最小附加数据修补前者，不把历史塞进 `project.json`，不新建数据库，不改 Agent Core/状态机。
2. 播放/保存/定位的根本修复在 A 的 UI 路径优先级，B-lite 不能替代它；两者拆分后，即使负责人暂不批准 B-lite，先交付 A 也能关闭最严重的成片可用性问题（D 的降级提示可作为 A 的附带 UX）。
3. B-lite 仅对**终态/可安全降级**记录做只读恢复；不恢复 `approved/running/finalizing` 可执行状态，不自动调用模型/FFmpeg，不覆盖目标环境已有历史；比 C 少一套映射与冲突面，比“直接打包 dataDir 原始目录”更安全（直接打包会携带 sessionFile、Run ID、active 状态和 task 引用）。

**若负责人决定不把历史可携带性纳入 V2.0**：选择 D（A + 明确 404 边界提示），记录为已知限制；不要用 C 做“看起来完整”的中间态。

### 18.7 项目 ZIP 导入 UI 的最小实现建议（问题 12 与安全校验）

#### 18.7.1 现状与入口

产品当前**没有**本地 ZIP 导入 UI、没有本地导入 API；`POST /api/workspaces/clone` 是远程 URL + Toonflow 画布校验（`hasCanvas`），不能当作导入。手工解压后打开文件夹已验证可行，但不得描述成产品导入能力。最小入口建议放在 `apps/web/src/pages/home/pages/projects/index.vue` 的项目列表标题/顶部操作区（无项目时也保留入口），新增“导入项目 ZIP”按钮 + 原生文件选择（接受 `.zip`）；新建 `importProjectDialog.vue`（或等价小组件）承载预检/目标/结果。复用 `workspacePicker` 的目录选择器和 `workspaceStore.openProject` 的打开流程，不引入任务中心/新导航。

#### 18.7.2 最小用户流程（逐步可验收）

| 步骤 | 用户动作 | 产品服务/UI 行为 | 失败/边界 |
| --- | --- | --- | --- |
| 1. 选择 ZIP | 点击“导入项目 ZIP”，在系统文件选择器选一个 `.zip` | 前端校验扩展名/非空/大小上限；`<input type=file>` 只读文件，不自动解压 | 非 ZIP、空文件、超出大小直接拒绝；不允许传 URL（区别于 clone） |
| 2. 产品预检 | 自动（或点“预检”） | 上传到本地专用 preflight 路由（见 18.7.3），服务端用有界 ZIP 解析 + `validateProjectArchive` + 快照信封校验；**不写项目目录/dataDir**；返回 `projectId/revision/schemaVersion`、标题/目录名候选、故事/角色/场景/镜头/Asset 数量、EditPlan 数量、Creative Plan/renderJob 快照数量与警告、`preflightId`（短期临时上传句柄） | 非 eVideo 包（无 `project.json`，例如仅 Toonflow 画布）、schemaVersion 不支持、路径穿越/链接/重复/CRC/哈希失败、包损坏、超限：显示具体错误，不创建任何目录/历史；旧 ZIP 无快照：明确“仅工程内容，无运行历史快照”警告并允许继续（兼容） |
| 3. 显示项目名称和校验结果 | 查看预检结果 | 名称优先取 ZIP 文件名（去 `.zip`，UI 可编辑目标文件夹名；`project.json` 没有顶层显示名字段，不要伪造）；显示校验通过/警告/错误、Asset 哈希检查统计、快照是否有及跳过原因 | 不要把“无历史快照”误报为失败；也不要静默宣称历史已恢复 |
| 4. 用户选择导入目标位置 | 选父目录（复用 `workspacePicker.chooseDirectory()`，桌面为原生目录选择；或服务器工作区目录浏览），编辑新文件夹名 | 服务端 `resolveWorkspace` 校验目标在允许根内、父目录是普通真实目录、非私有模型目录；目标 `parent/name` 必须尚不存在或在冲突策略下得到唯一名；不跟随符号链接/联接点 | 目标已存在且非空：拒绝/让用户改名（不覆盖、不合并）；无写权限、路径非法、盘符/root/私有目录：明确拒绝；不展示为“覆盖” |
| 5. 检查路径和文件冲突 | 再次确认（或自动显示预检） | 校验目标目录存在性/空目录状态、ZIP 内路径冲突（大小写不敏感、文件/目录冲突、保留名、ADS `:`、尾随点/空格）、包内重名、目标已有 `project.json`/同名文件、目标数据目录已有同 ID 历史文件（内容相同可幂等 skip，不同则告警/拒绝） | 任何冲突不写文件；不覆盖已有工程/历史；不把旧项目“升级”或自动迁移 |
| 6. 完成导入 | 点击“导入” | 服务端复核预检令牌/文件哈希仍一致 → 在同父目录临时目录解压写入（`exclusive`、`resolveWorkspacePath` 每项校验、拒绝 `.evideo-render`/链接/特殊文件、写 `project.json` 最后）→ 完整校验 project.json/Asset/哈希 → 原子重命名到目标目录 → 按新目标路径哈希把**规范化后的只读历史**排他写入 dataDir（失败只报告历史未恢复，不覆盖已有；事务回滚/清理策略见 18.8） | CSV/JSON 不能代替 ZIP 上传；不写 `project.json` schema 新字段；不在导入时启动任何模型/FFmpeg/任务；部分失败保留可诊断结果并清理本次临时目录，不删除用户已有内容 |
| 7. 打开工程 | 导入成功后自动（或“打开项目”） | 把目标目录加入最近项目列表并走现有 `openProject`/`enterWorkspace`；不修改全局 recent 的既有语义 | 打开失败时工程目录仍在，不自动重试导入；错误可定位 |
| 8. 验证素材和历史 | 查看结果摘要/进入工程 | 显示：Asset 数/哈希、EditPlan 数、Creative Plan 只读历史数、renderJob 历史摘要数与跳过数；在对话里已验证卡片可读；播放器用 Asset 恢复；可让用户手动确认 | 不把 skipped 的 active 计划/任务显示为已恢复；不伪造成功 |

#### 18.7.3 服务端/桌面边界的技术约束

- 现有全局 `express.json({ limit: "100mb" })` 和 `express.raw` 仅 `/api/workspaces/files/write`、`/api/assets/save` 有 100 MB；项目 ZIP 导出上限是 1 GB。本地导入必须使用**专用上传路由**（`application/octet-stream`/multipart 或流式临时文件，单独限制并避免 JSON/base64 内存放大）；若继续用 `skillZip` 内存解析，应明确采用如 512 MB/10,000–20,000 条的上限并与导出端对齐，不能让导出端生成导入端必然拒绝的包（当前 export 1 GB/10,000 条，clone 512 MB/20,000 条）。建议优先流式暂存再校验；无法流式时至少显式限制输入压缩大小、解压总量、条目数并保留临时目录清理。
- 新增路由（可拆为 `POST /api/projects/import/preflight`、`POST /api/projects/import/commit`，或集中在 `workspaces/import`）必须像 `routes/workspaces` 一样做 `resolveWorkspace`、`x-toonflow-workspace`、同源/本地请求校验；**只允许本机桌面/本地工作区**，不开放给公共 Web/远程/多租户普通用户。桌面 `apps/desktop/src/localGatewayPolicy.ts` 必须为 preflight/commit 登记 `disposition:"pass"`、`authentication:"localGatewayOrigin"`、`network:"none"`（不是 `dedicatedPublicDownload`），并保持现有 clone 的远程策略不变。上传/导入不应向任何外部 URL 发请求。
- 复用/抽取 `skillZip` 时只能读（不执行包内插件、脚本、画布节点）；ZIP 内 `project.json`、`assets`、任意未知 JSON 均按数据处理，不运行模型/工具/插件。导入后的 `.agent/sessions` 只是会话数据；不要执行会话中的工具调用。
- 导入保存到工程目录的标识：不把 `snapshot.json` 提取进项目目录；目标规范路径作为 `workspaceKey` 计算基础（与 `creativeRuns`/`renderJobs` 现有寻址一致）。如果产品未来需要“按项目 ID 找历史”，那不是本轮 B-lite 的最低要求，且必须先设计副本冲突规则（见 18.8）。

### 18.8 安全、兼容性与数据一致性风险

| 风险 | 现状/事实 | 最小控制 |
| --- | --- | --- |
| 路径穿越/绝对路径/盘符/ADS/保留名/尾随点 | 现有 `projectRelativePath` 与 `skillZip` 的 `isSafeSegment` 已拒绝大部分；新导入仍必须逐条通过 `resolveWorkspacePath` 与真实路径校验，不能只 `join` | 先解析为有界 Map，再在临时目录内逐条安全落盘；拒绝含 `:`/`\`、`..`、`.`、末尾点空格、Windows 设备名；校验每条 realpath 在 staging 内；拒绝符号链接/联接点/特殊文件 |
| ZIP 炸弹/条目爆炸/内存放大 | `skillZip` 校验声明大小/解压总量/条目数/CRC/重叠条目，但整个包在内存；caller 未传入输入字节上限时会先读入内存 | 专用上传流式限长；同时限制压缩前 body、解压后总字节、条目数、单条上限、计划/步骤/Asset 数量；不在内存中无限 `Buffer.concat`；临时文件仅存本次预检目录并在结束清理 |
| 哈希不一致/缺哈希 | `validateProjectArchive` 仅对存在的 `project.sha256` 计算，旧工程可无 sha；包内 CRC 已由 ZIP 解析保证完整性但不等于项目哈希 | 对每个 Asset 有 sha 必校验，无不静默补写 `project.json`；结果中报告缺哈希警告；拒绝哈希不一致；快照记录中的 output sha 与 Asset/文件交叉校验；不信任快照里的 path/sha 作为权威 |
| 覆盖已有工程/文件 | 当前 `initializeProject`/写文件有 exclusive；但新导入若复用 `mkdtemp` 顺序写、再 rename 或允许选已有目录，可能覆盖/合并 | 目标目录必须不存在（推荐新文件夹名）；先在父目录下临时目录完整校验，再原子 rename 到全新目标；任何存在目标/文件冲突先拒绝；失败只删本次确认的临时目录，不删用户既有内容 |
| 覆盖目标 dataDir 已有运行历史 | `renderJobs`/`creativeRuns` 以目标路径哈希为键；同目标路径重导/恢复时可能同名 plan/job | 排他创建（`exclusive`）；同 ID+同内容幂等跳过；同 ID 不同内容拒绝/跳过并报告，绝不 rename/覆盖；导入前记录既有目标记录摘要用于校验不变；不清理旧 `.evideo-render`/旧 job |
| `finalizing`/`queued`/`running` 自动副作用 | `reconcileRenderJobs` 会改 project.json/自动 finalize；Creative Plan `getPlan` 对 running/unknown 会查 task/写回；card 的“继续执行”会触发 Agent → `runPlanV2` → 模型 | 导入前规范化/过滤非终态；不把 active 状态写入 live store；不把 approved/running Creative Plan 恢复为可操作；所有模型/FFmpeg 仅能由用户后续显式动作触发；测试断言导入过程零 FFmpeg/模型调用 |
| 项目 ID 冲突/副本混淆 | `project.id` 是 `initializeProject` 随机 UUID；复制项目/导入同一 ZIP 到不同目录会保留同一 `project.id`；历史存储键是路径哈希而非 projectId | 不把 projectId 当全局唯一索引；不修改 project.id；以目标目录 `workspaceKey` 隔离；快照/导入 receipt 携带 `snapshotId/importId/source`；同目标冲突按上一条；不合并不同目录的历史；UI 如需标注“导入副本”从 receipt 读，不写 schema |
| 同项目多次导出/复制/导入 | 每次导出无 `snapshotId` 目前；复制目录保留 project.id、路径哈希改变；导入同一 ZIP 多次会生成不同目标路径/不同哈希，若相同目标需冲突处理 | 每次导出生成新 `snapshotId/exportedAt`；每次导入生成 `importId`（存 dataDir 非 project.json，含来源 snapshotId/目标路径/时间/结果）；同 ZIP 多目标允许各自恢复，互不覆盖；同目标重入幂等/冲突；不按 projectId 去重历史 |
| 旧 ZIP / 旧 `project.json` 兼容 | `project.json` schemaVersion=1，`editPlans`/`sha256` 可选；旧 ZIP 没有 `.evideo-migration`；旧 ZIP 可能包含手工解压后的额外文件；`validateProjectArchive` 无快照也能通过 | 无快照 = 仅工程内容 + 警告；保持 `parseProjectText` strict 与 `schemaVersion` 拒绝语义；不向 `project.json` 加字段；不在项目目录生成快照文件；新快照只在 ZIP 内且旧应用看不到；不强行要求旧包有 `sha256`/`editPlans`；Toonflow 仅画布 ZIP 仍走原有 clone，不冒充 eVideo 导入 |
| 旧/新应用互操作 | 新 ZIP 若把快照写入项目目录，手工解压后被旧应用/后续导出当普通文件；新版本在旧数据上读取需不崩溃 | 快照只放 ZIP 顶层专用目录（导出遍历跳过），不在项目目录落盘；导入端只识别 `format/schemaVersion` 并拒绝未知版本（给清晰错误、不静默改写）；新快照记录不进入 `project.json` |
| 数据隐私/大小 | 快照中提示词、goal/request、错误信息可能含用户文本或本机路径；renderJob error/details 也可能含绝对路径 | 快照可配置只保留摘要/截断长 prompt（保留 `promptSkill` 溯源），错误只保留 code/message、脱敏本地路径/凭据；默认不把 provider 凭据/密钥带入快照（当前历史记录本身不含密钥，导入实现不得扩展）；设置总字节/条目上限 |
| UI 静默失败与错误口径 | 迁移后 `saveOutput()` 无 `outputPath` 直接 return；Creative Plan 404 用 Axios 通用消息；`finalizing`/`rendering` 悬空会无限轮询 | 路径为空时按钮禁用并显示明确“未找到成片 Asset/路径”错误；404 区分“计划不存在/本机历史未随包迁移”；导入后对规范化状态给出 banner；不要只依赖 `renderJob.status` 轮询（当 plan status rendering 但无 job 时停止轮询并提示） |

**问题 12 的专项回答**：路径穿越、ZIP 炸弹、哈希不一致和覆盖已有文件分别由“逐条安全路径校验 + `skillZip` 边界解析 + 临时目录/原子发布 + 排他写 + 目标路径哈希隔离 + 不信任快照/旧记录”共同处理；其中现有 `validateProjectArchive` 只覆盖工程 schema/Asset 存在/可选 hash，不能单独当作导入安全校验，必须在其外加上输入大小、条目/解压限制、目标冲突、快照 schema/`projectId` 校验、历史排他写入与无副作用测试。

#### 18.8.1 重点问题逐条速查

| # | 问题 | 直接答案 | 依据 |
| --- | --- | --- | --- |
| 1 | 为什么 ZIP 解包后 EditPlan 和 Asset 存在，但播放器无法恢复成片？ | EditPlan 来自 project.json、成片是已登记派生 Asset，都在；但 renderJob 在 dataDir、按路径哈希存放且不随 ZIP；新 dataDir 返回 `renderJob:null`；卡片只从 `renderJob.output.path` 取成片路径 → `outputPath` 为空，播放器不挂载、保存直接 return、定位禁用 | 18.2.5、18.2.6、18.4 |
| 2 | 播放器是否错误依赖 renderJob.outputPath？ | 是；应优先 `outputAssetId -> project.assets[].path`，renderJob 只作 fallback/元数据；`videoPlayer.vue` 本身只接收 src | 18.2.6、18.4 |
| 3 | 已完成 renderJob 是否真的需要迁移？ | 不需要为播放/保存/定位迁移；派生 Asset 的 path/sha/derivedFrom 已足够。若要保留宽度/帧率等显示信息，可附带经过一致性校验的只读 succeeded 摘要 | 18.3C、18.5.3 |
| 4 | Creative Plan 哪些信息有长期价值？ | 计划标题/目标/请求、终态结果、步骤摘要与动作、产物路径/哈希、实体与 Asset 关联、审批摘要、模型/Prompt Skill 溯源 | 18.3B、18.5.2 |
| 5 | 哪些字段可作为历史快照，哪些不应恢复？ | 可保留：终态 plan 的定义/步骤结果/artifacts/result/resolvedRefs/审批（并注意 taskId 参与 digest）。不应恢复为可执行：approved/running/proposed 状态、sessionFile、sourceRunId、executionRunIds、runId、旧 taskId 查询能力、pending/unknown 运行态 | 18.5.2 |
| 6 | 迁移后应保留计划卡片，还是只提供只读历史？ | 终态计划保留现有卡片作为只读历史（无编辑/批准/继续执行/采用；需匹配 projectId），非终态不恢复为可操作；没有会话时当前不新增列表 UI，不扩大为任务中心 | 18.2.4、18.5.2 |
| 7 | queued/running/interrupted 如何处理？ | queued/running 不原样恢复：归一化 interrupted 或不写入 live、绝不入队/不自动重跑；interrupted 可作只读终态，重试仅显式触发且新 job/新路径；Creative Plan 的 pending/running/unknown 同样只读降级 | 18.5.3、18.3C |
| 8 | finalizing 是否允许迁移恢复？是否会重复渲染/登记？ | 不允许作为 finalizing 恢复。`reconcileRenderJobs` 会对 finalizing 自动 `finalizeRenderJob`，可能改 project.json/登记 Asset，且与已 succeeded 的输出可能重复；不应自动重渲染或重新登记，显式重试必须新 job/新路径 | 18.2.5、18.5.3 |
| 9 | 项目 ID 冲突时如何避免运行历史覆盖？ | 以目标路径哈希隔离，不按 projectId 覆盖；导入前校验快照 projectId/planId/Asset 关系；逐文件 exclusive、同内容幂等、不同内容拒绝；不修改 project.id；importId 收据记录来源 | 18.8、18.9 |
| 10 | 多次导出/复制/导入如何区分来源和副本？ | 每次导出新 snapshotId，每次导入新 importId；副本身份 = 目标路径哈希 + importId；不按 projectId 合并；receipt 放 dataDir 不写 project.json；同目标冲突拒绝 | 18.8、18.9、18.10 测试 4 |
| 11 | 旧 ZIP、旧 project.json 是否仍兼容？ | 是：无快照旧 ZIP 仍按工程内容导入并提示历史不可恢复；schemaVersion=1 不升级，editPlans/sha256 可选；不向 project.json 加字段；仅 Toonflow 画布包沿用 clone，不冒充 eVideo 导入 | 18.2.2、18.8、18.9 |
| 12 | 导入如何防止路径穿越、ZIP 炸弹、哈希不一致和覆盖已有文件？ | 有界 ZIP 解析（输入字节/解压总量/条目/CRC/链接/路径段校验）+ validateProjectArchive（Asset 存在/可选 sha）+ 临时目录逐条 realpath + 原子 rename 新目录 + 排他写历史 + 目标冲突预检 + 不信任快照路径/哈希；validateProjectArchive 不能单独当导入安全校验 | 18.2.3、18.7、18.8 |

### 18.9 推荐方案、理由与实施边界（重点问题 9–11 汇总）

**推荐：B-lite（ZIP 终端历史快照 + 排他/安全降级导入）+ 先做 A 的播放器路径修复。** 不建议 C（B 的复杂实现），不建议只依赖 D（除非负责人明确把运行历史可携带性列为非 V2.0 承诺）。

**问题 9（项目 ID 冲突时如何避免覆盖）**：

1. 历史存储永远按**目标工作区的绝对路径哈希**隔离（当前 `workspaceKey` 语义），不按 `projectId` 覆盖；副本/导入到不同目录得到不同 hash。
2. 导入前校验快照 `project.id === 目标 project.json.id`、`renderJob.projectId === 该 id`、`editPlanId`/Asset id 存在且关系自洽；不满足的条目跳过并记入 `skipped`，不写入。
3. 写入任何 plan/job 文件前 `exclusive` 检查；同 ID 同内容跳过（幂等），同 ID 不同内容拒绝/跳过并保留目标原文件；任何情况下不 `rename`/覆盖已有历史。
4. 不把 `project.id` 改为新值（保持工程引用/会话 ID 一致）；用 `importId` 收据（dataDir，非 project.json）记录来源，避免把“同 ID 副本”误判成同一实例。

**问题 10（多次导出/复制/导入如何区分来源和副本）**：每次导出生成新 `snapshotId`/`exportedAt`（不改变 `project.id`）；每次导入生成 `importId` 并记录 `snapshotId`、目标目录哈希、时间、恢复/跳过结果。副本的区分键是“目标路径哈希 + importId”，不是 projectId；同一 ZIP 导到两个目录是两个副本，各自读取自己的 dataDir 子目录，绝不共享或相互覆盖；同一目标重复导入触发冲突/幂等规则。若要展示“导入自某包”，从 receipt 读，不写 `project.json` schema。

#### 是否需要修改 `project.json` schema（问题 10）

**不需要。** `schemaVersion=1` 已包含全部工程内容（故事、角色、场景、镜头、Asset、可选 EditPlan），且旧工程兼容要求 `editPlans`/`sha256` 可选、严格 schema 不可随意加字段。迁移快照是 ZIP 附属运行历史，不是工程内容；来源/副本/快照 ID 存 ZIP 信封与 dataDir receipt，不写入 `project.json`。保持 `project.json` 为工程内容唯一权威，也不扩大 schema 版本。

#### 是否需要修改 Creative Plan 或 renderJob 状态机（问题 11）

**不需要。** 现有 `EditPlan` 状态转换（`draft/pendingApproval/approved/rendering/succeeded/failed/cancelled`）与 renderJob 状态（`queued/running/interrupted/finalizing/succeeded/failed/cancelled`）已足以表达安全降级：导入只使用现有终态/`interrupted`，不新增 `migrated`/`restored` 状态；对 project.json 中 `rendering -> failed` 使用现有允许转换；不允许把 `finalizing` 或 active 状态注入目标。Creative Plan 终态（`completed/failed/cancelled/rejected`）直接只读展示；非终态不恢复为可执行。不要把 `sessionFile`、旧 taskId 当执行控制。若最终不采用 B-lite，也不应通过改状态机来规避 UI 路径问题。

### 18.10 建议实施范围、拆分顺序与测试要求

#### 拆分顺序（先可独立关闭当前阻断，再最小扩展；不新建任务中心/DB）

| 顺序 | 工作包 | 涉及点（最小） | 验收输出 | 说明 |
| --- | --- | --- | --- | --- |
| M0（P0，先做） | A 的成片路径修正 + 迁移缺历史提示 | `apps/web/src/components/agent/editPlanCard.vue`：`outputPath` 先取 `outputAssetId -> assets[].path`（校验 video/path），再 fallback renderJob；`outputUrl` 条件基于 `plan.status/asset` 和 renderJob fallback；保存/定位用同一解析值、无值禁用并报明确错误；`creativePlanCard.vue`：404 显示“本机运行历史不在工程包”边界；计划 status rendering 但无 job 停止无限轮询 | 现有 ZIP 解包后（无 dataDir 历史）成片可播放、另存、定位；Creative Plan 不误导；不读任何新快照 | 这不依赖 B-lite/导入 UI，先关闭用户已观察到的播放器问题；改动只在 Web 组件，不改状态机 |
| M1 | 快照模型与导出侧 | 新增 `utils/project/migrationSnapshot.ts`（或同层小工具）：`MigrationSnapshotV1` schema、从 dataDir 当前路径哈希读取/筛选终态记录、`projectId`/Asset/哈希交叉校验、大小上限、`snapshotId`；`routes/workspaces/files/export.ts` 在 `collectFiles` 后附加 `.evideo-migration/snapshot.json`（不写入项目目录，fallback 不改旧包）；导出新路由不需要额外 gateway 登记 | 导出 ZIP 含快照；旧 ZIP 无快照仍正常；快照不含 approved/running/finalizing live 状态/本地 sessionFile/runId；不改变 `project.json` | 先写纯函数测试再接入导出；不要直接复用 `listPlans` 的刷新副作用（读取原始 JSON 后按 schema 解析） |
| M2 | 本地导入预检/提交服务 | 新增 `routes/projects/import/preflight.ts`、`commit.ts`（或 `workspaces/import`）；复用/抽取 `skillZip` 有界解析 + `validateProjectArchive`；专用 raw/流上传上限；目标父目录/名称校验、冲突检查、临时目录、原子 rename、排他写历史收据；`router.ts` 注册；`localGatewayPolicy.ts` 路由登记 `network:none` | API 测试覆盖拒绝/预检/导入；预检阶段不写任何目录；无模型/FFmpeg；旧 ZIP 可导入；不覆盖目标 | 路由仅本机桌面/本地工作区；不暴露远程/公共 Web；输入上限与导出一致或同时收紧并记录 |
| M3 | 导入 UI | `projects/index.vue` 顶部“导入项目 ZIP”按钮 + `importProjectDialog.vue`；文件选择→预检摘要→目标目录/名称→冲突显示→导入→`openProject`；加载/禁用/错误/只读历史提示 | 真实桌面（合成 ZIP）走通最小流程；手工解压不再作为导入 | 复用 `workspacePicker`/`workspaceStore.openProject`；不新增导航/任务中心 |
| M4 | 历史恢复 + 端到端验证 | 导入时按 18.5.2/18.5.3 规范化/过滤/排他恢复只读历史；`getEditPlanWithRenderState` 仍以 Asset 为 succeeded 主路径；导入 receipt；增加 `verification/` 迁移回归（可用其隔离 dataDir + 合成媒体） | 规范化和安全降级矩阵全过；手动/自动验证无 FFmpeg/模型调用、无覆盖、旧兼容 | 不要顺手做 B-01 或正式 NSIS 验收；B-01 另行授权 |

#### 测试要求（必须在 `verification/` 隔离数据目录、合成输入、回环/模拟下进行）

1. **工程内容/播放路径回归**：导出/导入含成功 EditPlan 的工程（新目录、新 dataDir）→ `project.json`/Asset 哈希一致、成片文件在、`GET /api/editing/plans/get` 即使 `renderJob:null` 仍返回 `outputAssetId`；卡片用 Asset.path 产生可播放 URL、保存字节哈希一致、定位路径正确；断言 `runJob`/FFmpeg 未被调用。
2. **旧包兼容**：无 `.evideo-migration` 的旧 ZIP、无 `editPlans` 的旧 `project.json`、无 `sha256` 的旧 Asset（若 schema 允许）→ 按预期导入/警告，不误报失败；只含 Toonflow 画布无 `project.json` 的包拒绝为 eVideo 导入但不破坏既有 clone。
3. **快照正确性**：v2 终态 completed/failed/cancelled/rejected 计划保留定义、审批、结果和 `entityId/assetId`；v1 无 projectId 计划按约定跳过；跨 projectId 不恢复；未终态 proposed/approved/running 不进入可执行 history；renderJob 状态矩阵逐一断言（queued/running→interrupted 且不启动，finalizing→不得自动 finalize/adopt，succeeded/failed/cancelled 交叉校验）；导入后 `getPlan`/`reconcileRenderJobs` 不产生意外写回（除明确的 `rendering→failed` 规范化并记录 revision）。
4. **无副作用/幂等**：导入前后目标 dataDir 已有历史字节不变；同 ID 同内容幂等、不同内容拒绝；同 ZIP 导两次到不同目录 ID 相同但各自历史独立；目标目录已存在/非空拒绝；导入失败清理本次 temp，不删除既有；`mediaTasks.start`/`executeWorkspaceFfmpeg`/provider 调用计数为 0。
5. **安全矩阵**：`../`、绝对路径、`..` 段、反斜杠、盘符/ADS、保留设备名、尾随点/空格、符号链接 ZIP 条目、大小写重名、文件/目录冲突、加密 ZIP、ZIP64/分卷、CRC 错误、声明大小爆炸与实际膨胀、超条目/超总量、缺 `project.json`、`project.json` 超 16 MB、Asset 缺失、Asset 哈希不符、`projectId` 不匹配 → 均拒绝且不落盘/不写历史，错误信息不含本机敏感路径。
6. **桌面 UI**：真实桌面（或已有 Electrobun 隔离壳）执行选择 ZIP→预检摘要→选目标→冲突拒绝→成功导入→打开→素材/卡片/播放器；另测无快照旧 ZIP 的提示边界；F5/关闭重开同 dataDir 状态保持且不产生新任务。明确标注开发机、合成输入，不冒充干净机/NSIS 验收。
7. **兼容与回归**：原有 `projectModel.test.ts`、`editing.test.ts`、`creativePlanV2.test.ts`、`editingC3.test.ts` 保持通过；旧项目不被自动初始化/修改；`schemaVersion=1` 不升级；现有 A2/C2/C3 E2E 证据不覆盖、不重写。

现有验证基线只读核对结果：`verification/evidence/phase2-e2e-20261217/data/migration-observation.json` 记录的 `creativePlanCard: "Request failed with status code 404"`、`finalVideoPlayerPresent: false`、`conversationHistoryRestored: true`、原/新 dataDir `creativeRuns/renderJobs/mediaTasks` 存在与否已被代码链完整解释（不是测试夹具误判）。本轮不重跑或修改该证据。

### 18.11 必须由负责人决定的事项

1. **范围**：是否将 B-02（Creative Plan/renderJob 历史可携带）与 B-03（本地 ZIP 导入 UI）纳入 V2.0；还是先只批准 M0（A 的播放器路径修正 + 404 边界提示，D 的收口）并记录历史不可携带为已知限制。
2. **快照哪些终态可恢复**：Creative Plan 仅 `completed`，还是包含 `failed/cancelled/rejected`；失败计划是否只读，是否保留原 `approval.digest`/`taskId`（注意 taskId 参与 digest 的既有事实）；是否接受为只读历史新增 UI 标记（不新增状态）。
3. **renderJob 重试语义**：迁移后的 `failed/interrupted` 是否允许通过既有显式重试按钮触发新 FFmpeg（必须用户点击、新 job/新路径），还是全部只读不重试；`finalizing` 是否仅保留原始产物为孤儿文件/不自动 adopt。此项决定 M4 的矩阵实现。
4. **快照内容与隐私**：`goal/request/prompt/originalPrompt/error` 是完整保留还是摘要/截断；是否允许带入绝对路径/会话信息（推荐脱敏）；快照大小上限（建议与导出 1 GB/10,000 条对齐或明确收紧并同步导出端）。
5. **导入目标策略**：只允许“父目录 + 新建唯一文件夹”（推荐，最安全），还是支持选择已有空文件夹；禁止覆盖/合并是否为硬约束（本报告建议硬约束）。上传采用流式临时文件还是内存 ZIP（若内存需批准上限/性能预算）。
6. **旧包/旧应用边界**：是否要求旧 ZIP（无快照）导入后对 `rendering`/悬空 EditPlan 做明确规范化提示；是否保留 `.agent/sessions` 随 ZIP（现状如此，但含本地对话/路径）或另行脱敏/排除；这些不影响工程内容权威但影响兼容/隐私。
7. **后续门禁**：M3/M4 完成后是否另行授权干净 Windows x64/正式 NSIS 安装包与整体端到端复验；本轮不自动开始 B-01、不开始正式 NSIS 验收、不执行真实模型/计费/推送。

### 18.12 本轮结束确认

- 最终状态：`EVIDEO_V2_MIGRATION_REVIEW_COMPLETE`。
- 本轮仅追加本文件第 18 节；未修改 `toonflow/` 产品源码、`project.json` schema、Creative Plan/renderJob 状态机，未实现 ZIP 导入 UI，未开始 B-01，未覆盖或清理任何证据，未提交/推送。
- 现有用户观测（迁移后 Creative Plan 404、renderJob 缺失导致播放器/保存/定位不可用、无本地 ZIP 导入 UI）均已在源码调用链和 `phase2-e2e-20261217` 脱敏证据中得到解释；待负责人按 18.11 决策后再进入实施。

---

## 19. M0 项目迁移恢复最小修复（2026-12-18）

任务编号：`EVIDEO-V2-M0-MIGRATION-FIX`

最终状态：`EVIDEO_V2_M0_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS`

性质：按第 18 节调查结论实施经负责人批准的 M0 最小范围。未开始 B-lite、ZIP 导入 UI、B-01、A-02 发布范围整改或正式 NSIS 验收；未修改 `project.json` schema、EditPlan/renderJob 状态机、服务端路由或 Agent 工具。

### 19.1 Git 与实施前基线

| 项目 | 实际值 |
| --- | --- |
| 分支 / HEAD | `V1.0.0.0_dev` / `327705043a4769e7a8b1e65765b270045d75c582`；沿用任务开始时基线，未提交、未推送 |
| 与远端 | 领先 `origin/V1.0.0.0_dev` 5 个提交、落后 0；未执行 fetch |
| 实施前工作区 | 25 个已跟踪文件修改、21 个顶层未跟踪项（含既有 A1/A2/C2/C3 工作与证据）；均按既有工作保留 |
| 工具链 | `toonflow/package.json` 锁定 `bun@1.4.4`；使用 `toonflow/.hutch/toolchains/bun/1.4.4/windows-x64/bun.exe`；doctor `bunMatchesLock=true`、`productVerificationImports=[]` |
| 旧构建保护 | `62691a8db3e02d27de988142c7b8d26eb62575e081a07b46a979e44190169e15`（build `70h0q2jiku1e`）；构建前备份、取证后恢复原 `stable-win-x64` |
| 证据基线 | 未改写 `phase2-e2e-20261217`、C2/C3/A2 旧证据或旧归档；新增本轮独立证据目录 |

保护确认：未执行 `git reset`、`clean`、`restore`、`checkout`、`rebase`、`merge`、`commit`、`push`；未删除或覆盖既有源码、文档、构建或验收证据。

### 19.2 修改文件清单

| 路径 | 类型 | 目的 |
| --- | --- | --- |
| `toonflow/apps/web/src/lib/editOutput.ts` | 新增产品代码 | 统一成片路径解析、项目相对路径校验、SHA-256 校验与读取错误提示 |
| `toonflow/apps/web/src/lib/creativePlanError.ts` | 新增产品代码 | 仅将明确 HTTP 404 映射为历史不可用；保留 HTTP/网络错误细节 |
| `toonflow/apps/web/src/components/agent/editPlanCard.vue` | 修改（既有未跟踪工作） | 播放、另存、定位共用已校验输出；缺文件/哈希不符明确提示并禁用操作 |
| `toonflow/apps/web/src/components/agent/creativePlanCard.vue` | 修改（既有未提交修改） | 404 显示友好历史提示；500/断网仍显示真实错误；保留 v1/v2 渲染 |
| `verification/m0Migration.test.ts` | 新增独立验证 | M0-01/M0-02、路径安全、HTTP 读取与无自动渲染/模型回归 |
| `verification/evidence/m0-migration-fix-20261218/` | 新增脱敏证据 | 测试日志、构建/运行时状态、UI 观察、10 张截图与证据清单 |
| `docs/eVideoV2EditingArchitecture.md` | 追加本节 | 记录 M0 根因、修复、验证、迁移前后路径与已知限制 |
| `docs/eVideoV2ImplementationPlan.md` | 仅更新顶部当前状态 | 指向本节并保留既有历史评估 |

未修改 `videoPlayer.vue`：它只消费经过校验的播放地址，不解析 Asset 或路径。未修改 `utils/project/*`、`utils/editing/*`、`routes/editing/*`、`routes/creative/*` 或 `project.json`。

### 19.3 根因与修复

**根因**：成功 EditPlan 的权威成片引用在 `project.json`：`outputAssetId -> project.assets[].path/sha256`。迁移后 `project.json` 与派生成片文件仍完整，但 renderJob 存在当前 dataDir 的路径哈希目录、不随项目迁移；`editPlanCard.vue` 却只从 `plan.renderJob.output.path` 取地址，导致无 job 时无播放器、保存无反馈、定位禁用。`creativePlanCard.vue` 则把 Axios 的 404 技术文本直接展示，无法区分“旧环境历史记录不在”与真正请求故障。

**M0-01 修复**：

1. `resolveEditPlanOutput` 在 EditPlan succeeded（或历史兼容的 renderJob succeeded）时优先读取 `outputAssetId` 对应项目 Asset；要求它是 `origin=derived`、`kind=video`，并验证 `asset.path` 是项目内安全相对路径（拒绝绝对路径、`..`、反斜杠、盘符/ADS、保留设备名、尾随点/空格、`project.json` 与 `.evideo-render/`）。有 outputAssetId 但 Asset 不存在时直接报错，不回退到 job 路径。
2. 无 outputAssetId 时仅为旧记录保留 `renderJob.output.path` 兼容回退；该路径同样经过安全校验。renderJob 存在时，其状态、进度、错误和输出元数据继续按原样显示，不伪造 job。
3. 播放、保存、定位共用同一个 `outputPath`/已校验结果：通过既有 `/api/workspaces/files/read` 读取（服务端 `resolveWorkspacePath` 再做 realpath/边界校验），浏览器 Web Crypto 计算 SHA-256；仅当文件存在且与登记哈希一致后才创建 Blob 地址并挂载现有 `videoPlayer`。另存直接保存同一份已校验字节；定位仅在 ready 后传入同一路径。
4. 文件不存在时提示“成片文件不存在：…。不会自动重新渲染。”；哈希不一致时提示“成片文件完整性校验失败（SHA-256 不一致），已阻止播放、保存和定位。”，不创建播放地址，保存/定位禁用。若旧工程派生素材没有可选 `sha256` 字段，沿用 schema 兼容允许读取，不把缺失哈希误报为不一致。
5. 整个恢复过程只读；不启动 `startEditRender`、不执行 FFmpeg、不写 `project.json`、不创建媒体任务或模型调用。`EditPlan.status` 仍为 succeeded、`project.revision` 未变。

**M0-02 修复**：`classifyCreativePlanLoadError` 只把存在 HTTP 响应且状态为 404 的错误转为“该创作计划记录未随项目迁移到当前环境。项目中的创作内容和已生成素材不受影响。”，使用中性历史不可用区且不提供重建/重试按钮。HTTP 500/其他状态保留状态码与服务端消息；断网/连接失败保留网络错误说明；正常 200 仍进入既有 v1/v2 计划卡。卡片未增加创建或执行调用。

### 19.4 自动化与构建结果

- 锁定 Bun 1.4.4 逐文件回归：M0 `6`、projectModel `7`、creativePlanV2 `20`、editing `12`、editingC3 `4`、creativeRuns `21`、klingVideo45 `8`、verificationTools `4`，合计 **82 pass / 0 fail**。
- Node 24 策略测试：creativePolicy + localGatewayPolicy 合计 **13 pass / 0 fail**。
- `@toonflow/web` 与 `@toonflow/server` 的 `typecheck` 均通过；日志见 `verification/evidence/m0-migration-fix-20261218/logs/`。
- 桌面构建使用锁定的 Bun 1.4.4 成功；M0 归档 `82336354` 字节，SHA-256 `5977f0b502306c23e657672edb9ee682e2a4135e6f7132250e252c4b6a24200f`，build `3tz2oo14o4rna`。首次尝试因脚手架子进程调用全局 Bun 1.3.13 自崩溃；把锁定工具链置于 PATH 首位后成功，不是产品编译错误。

新增测试覆盖：

| 范围 | 覆盖项 |
| --- | --- |
| EditPlan 播放路径 | renderJob 存在且 succeeded（进度/尺寸/时长/大小仍保留）；同一计划复制到无 job 的迁移目录后 `renderJob=null` 仍解析 Asset；job 路径不同时 Asset 优先；无 outputAssetId 的旧记录兼容 fallback |
| 错误与安全 | outputAssetId 无对应 Asset；非派生/非视频 Asset；文件缺失；SHA-256 不一致且不产出 bytes；`..`/绝对路径/反斜杠/ADS/保留名/暂存路径；真实 HTTP 读取越界拒绝且不泄露外部文件 |
| Creative Plan | v1/v2 实际 200；随机 UUID 实际 404 仅转历史提示；损坏记录实际 500 保持错误；关闭回环服务后的真实连接失败保持网络错误；纯映射断言三类不混淆 |
| 回归 | 恢复读取前后 `project.json` 字节/revision 不变；无 renderJob/暂存/FFmpeg/mediaTasks 创建；既有审批、真实 FFmpeg 渲染、C3 恢复与 Creative Plan 测试全通过 |

### 19.5 隔离桌面迁移验收

环境为 **Windows x64 开发机、隔离解包归档、合成输入**，不是干净机或正式 NSIS 验收。新根 `C:\Users\love_\eVideoAcceptance\m0-migration-fix-20261218` 使用全新 dataDir；旧 `phase2-e2e-20261217` 导出 ZIP（SHA-256 `df7517bd…e28d`）仅手工解包到新空工作区，作为无本地导入 UI 时的迁移夹具。

| 检查 | 结果 |
| --- | --- |
| 迁移前后路径 | 原 dataDir：creativeRuns/renderJobs/mediaTasks 存在；新 dataDir 三者均不存在，且无 `ffmpeg/`；工作区无 `.evideo-render` |
| 项目权威内容 | `project.json` revision 17、EditPlan rev2 succeeded、outputAssetId `fe5cdb21…`；当前 `project.json` SHA-256 `10a12f1a…e73d` 与旧 ZIP 内逐字节一致，UI 操作后仍不变 |
| 成片路径与哈希 | `assets/editing/72571fb9-82b7-4a44-be7b-2a1328b3e447/b5b01832-9d46-4179-9c47-967a6c7cee74.mp4`，217,907 字节，文件/Asset/另存 MP4 三者 SHA-256 均为 `a9992470785c3b8ae4be08abee0fb567771c01b201ddd4bdf0bbed746101bce6` |
| 播放 | 迁移后卡片直接挂载播放器；截图显示 00:00/00:08，点击播放到 00:02/00:08（SHOT 01 - TOWN）与暂停按钮 |
| 另存 | 点击「保存成片…」经真实系统另存对话框写出 `exports/m0-restored-output.mp4`，217,907 字节，哈希与登记 Asset 完全一致 |
| 定位 | 点击「在文件夹中定位」打开新 Explorer 窗口，位于 `workspaces/m0-migrated-story/assets/editing/72571fb9-82b7-4a44-be7b-2a1328b3e447`，显示该唯一成片 MP4 |
| Creative Plan 404 | 旧会话卡片显示中性“历史创作计划暂不可用”及规定友好文案；不显示 `Request failed with status code 404`，无重建/执行入口，不创建 creativeRuns |
| F5 与桌面重启 | F5 后重新打开对话播放器恢复为 00:00/00:08；stop/start 新进程后打开工程与历史对话，播放器与历史提示均恢复；project.json/Asset 不变 |
| 负向 UI | 临时改坏成片后刷新：显示 SHA-256 不一致，无播放器，保存/定位按钮 disabled；临时移走文件后刷新：显示文件不存在且不自动重新渲染，无播放器，按钮 disabled；恢复原文件后刷新播放器重新可用 |
| 无副作用证明 | 恢复、播放、另存、定位、刷新与重启用时运行进程仅隔离 `bun.exe` 与 `launcher.exe`，未观察 FFmpeg 进程；新 dataDir 始终无 renderJobs/mediaTasks/ffmpeg，工作区无暂存；无 Provider/模型配置 |

证据：`verification/evidence/m0-migration-fix-20261218/README.md`、`data/ui-observations.json`、`data/runtime-state.json`、`logs/test-*.txt`、`screenshots/01–10`；目录以现有 `evideoVerify seal/verify-manifest` 封存。验收后桌面进程已停止，旧构建已恢复；隔离根保留供负责人复核。

### 19.6 已知限制与暂缓项

1. Creative Plan 记录和 renderJob 仍不随项目 ZIP 迁移；本轮只把 404 变为明确边界提示，未实现 B-lite 历史快照或状态机变更。原环境 dataDir 中仍存在的 Creative Plan 继续正常读取。
2. 迁移后没有 renderJob 时，卡片保留 `project.json` 的审批和成片信息，但不再显示原 job 的宽度/帧率/进度等运行元数据（原工程有 job 时保持原样）；不伪造任务、不自动重渲染。
3. 旧工程派生素材若本身缺少可选 `sha256`，保持 schema 兼容；存在哈希时不一致一律阻断。
4. 未新增本地 ZIP 导入 UI，本轮迁移仍由验证夹具手工解包；未开始 B-01、任务中心、A-02 范围整改或正式 NSIS 验收。
5. 验收为开发机、隔离归档与合成输入，不等同干净机/正式安装包、真实用户项目或真实模型质量验证。

### 19.7 本轮结束确认

- 最终状态：`EVIDEO_V2_M0_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS`。
- M0-01、M0-02、针对性测试与隔离桌面迁移验收均完成；等待负责人审阅。
- 未提交、未推送；未改写旧证据；未自动开始任何暂缓项。
