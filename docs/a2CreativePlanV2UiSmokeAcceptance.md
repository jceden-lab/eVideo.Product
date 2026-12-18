# eVideo V2.0 第二阶段 A2｜Creative Plan v2 隔离桌面 UI 冒烟验收

日期：2026-12-17（Asia/Shanghai）

## 1. 验收结论

```text
A2_UI_SMOKE_TEST_PASSED_WITH_LIMITATIONS
```

建议 A2 按 `A2_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS` 收口，进入 `V2.0 第二阶段 C：剪辑工程`。
本轮核心闭环（计划创建、展示、确认、执行、Mock 媒体生成、素材登记与引用、刷新恢复、Mock 失败展示）全部通过。
另发现 1 个**非阻断 P1 缺陷**（项目写入失败路径的步骤状态处理，见第 4 节），不阻断本轮核心闭环，建议单独授权修复。

## 2. 环境与基线

| 项目 | 实际值 |
| --- | --- |
| 仓库根目录 | `E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product` |
| 分支 / HEAD | `V1.0.0.0_dev` / `327705043a4769e7a8b1e65765b270045d75c582`（未提交、未 push） |
| 工作区 | 保持 A1/A2 既有未提交修改；三份受保护未跟踪文档未修改、未暂存 |
| 构建方式 | 以当前工作区源码重新执行 `bun run build:desktop`（Bun 1.4.4）；只更新 gitignore 的 `toonflow/build`，旧桌面归档已备份至验收目录外 |
| 构建归档 SHA-256 | `6a4fd41e4c52d876593f54253ccf36f9495ab4098ee7fd1c8bb136f5f8384e6f` |
| 构建标识 | `2qlp6w0whi33w` |
| 隔离运行根 | `C:\Users\love_\eVideoAcceptance\a2-ui-20261217`（成功闭环）；`C:\Users\love_\eVideoAcceptance\a2-ui-failure-20261217`（Mock 故障注入） |
| 隔离项目 | `a2-cloud-post`（projectId `31f13f80-4b56-4078-aedb-a273a621810a`）；`a2-failure-post`（projectId `6346a25c-a47c-4a07-ade9-2b052b32d79c`） |
| 运行工具 | 已核验 `bun@1.4.4`；真实 Electrobun 桌面窗口（`eVideo`，`bun.exe` 进程） |

本轮未修改产品源码、测试断言或正式数据。构建与验收产物均位于隔离目录；证据副本位于
`verification/evidence/a2-creative-plan-v2-ui-20261217/`。

## 3. Mock Adapter 生效证据与费用安全

产品内 `isolatedMediaCatalog` 只在同进程 `AsyncLocalStorage` 中生效，打包后的桌面应用没有
强制使用 Mock 的环境开关。本轮在**隔离解包副本**的桌面 bundle 中注入了验证用 Mock 媒体目录
（`harness/mockMediaBundlePatch.mjs`），不修改产品源码；Mock 只从本机隔离目录读取由验收方提供的
1 张 PNG 与 1 段 MP4，不访问任何网络或供应商。

- 合成 Chat：`127.0.0.1:18644` 回环 `a2SyntheticAgentServer.ts`，仅驱动受治理的
  `submitCreativePlanV2` / `executeCreativePlan` 工具；日志 `data/synthetic-agent-calls.ndjson`
  （8 条成功用例调用 + 4 条故障用例调用，全部为本地合成）。
- Mock 媒体日志：
  - 成功用例：`data/mock-media-calls-root1.ndjson`，4 组图片 + 4 组视频的
    `generate-start` / `generate-done`；提示词为《云朵邮局的夏日奇遇》对应镜头。
  - 故障用例：`data/mock-media-calls-root2-failure.ndjson`，共 7 次生成（image 4、video 3），
    第 2 张图片按配置抛出 `Mock 适配器故障注入：第 2 张图片生成失败（验收用例 E）`。
- `data/media-tasks-summary.json`：8 个成功任务全部 `providerId=loopback`、
  `modelId=mock-image|mock-video`、video 任务 `hasFirstFrame=true`；故障用例 7 个任务。
- 未发生真实图片/视频模型调用；未发生外部 Provider 请求；未产生费用。

## 4. 各用例实际结果

### 用例 A：计划创建与展示 — 通过

在隔离桌面窗口 `a2-cloud-post` 项目的 AI 对话中输入指定的《云朵邮局的夏日奇遇》需求。合成 Agent
调用 `submitCreativePlanV2`，UI 展示多镜头计划卡片（截图 `02-plan-card-top.png`、`03-plan-card-mid.png`、
`01-plan-created-bottom.png`）：

- 标题「云朵邮局的夏日奇遇 · 4 镜头短片」；标出「多镜头创作计划 · 第 1 版」、工程 `31f13f80`、
  「计划基于 revision 1」、来源 Run。
- 概览：故事、角色（林小满、云朵邮差）、场景（夏日小镇、云朵邮局）、镜头 4 个（顺序 1–4）、
  媒体生成 4 张图片、4 个视频（确认后才执行）。
- 21 个步骤（故事 1、角色 2、场景 2、镜头 4、图片 4、视频 4、素材登记 4）；每步展示 key、标题、
  说明、动作标签、依赖步骤（如 `依赖步骤 #1、#2、#3、#4、#5`）、媒体任务 ID 与模型（loopback /
  mock-image、mock-video）、状态「等待执行」。
- 页面初次加载时所有步骤均为 `pending`，无成功/失败；UI 与实际写入一致。

### 用例 B：计划审批 — 通过

- 在计划卡片点击「确认并执行」。等待请求返回后卡片状态变为「执行中」，显示「批准第 1 版」、
  「执行 Run 54bc80bf」，计划来源仍为同一计划 ID（未修改计划内容）。
- 审批前后计划标题/步骤未变化；确认请求只点击一次，未出现重复确认弹窗或报错。
- 审批与执行后 `data/plan-completed-7d46ec9c.json` 中 `approval.digest=d64147611c39…`、
  `executionRunIds` 含 1 个 RunId，`revision=44`、`status=completed`。

### 用例 C：计划执行 — 通过

- 确认后对话中实际出现 `executeCreativePlan 调用中…` → `executeCreativePlan 已完成`
  （`data/synthetic-agent-calls.ndjson` 09:02:38 调用 `executeCreativePlan planId=7d46ec9c-…`）。
- 执行中截图 `04-executing.png`：故事/角色/场景/镜头 1 已完成（显示「工程对象 xxxx」），
  镜头 1 图片已完成并显示 mock 图片，镜头 1 视频「正在执行」；后续步骤保持等待执行。
- 完成后截图 `05-completed.png`：步骤 21「已完成 · 工程素材 c79a3010」、`executeCreativePlan 已完成`；
  `06-completed-results.png`：镜头 4 图片预览（Mock PNG）、镜头 4 视频播放器（Mock MP4）、
  状态「已完成」。
- 后端核对：21 步全部 `succeeded`；`data/project-success.json`：revision 14，story 标题
  「云朵邮局的夏日奇遇」、2 角色、2 场景、4 镜头、4 素材；每个镜头 `outputAssetIds` 恰好 1 个，
  对应资产均为 `video` 且 sha256 为 64 位；场景引用与角色引用对应正确。
- `mediaTasks`：8 个任务文件（image 4 / video 4）全部 `succeeded`，均 `providerId=loopback`；
  video 任务首帧为对应图片。Mock 调用 8 组，每组仅 1 次提交，无重复执行。

### 用例 D：刷新恢复 — 通过

- 在成功计划完成后于桌面窗口按 F5 刷新页面（页面重新加载，右面板折叠），重新打开「AI 对话」。
- 计划卡片恢复为「多镜头创作计划 · 第 44 版」「已完成」，步骤均显示「已完成」及既有工程对象/素材 ID；
  `executeCreativePlan 已完成` 消息与计划内容仍在（截图 `07-after-refresh.png`）。
- 刷新前后 `mediaTasks` 仍为 8 个、mock 计数未增加、无新提交；`synthetic-agent-calls.ndjson`
  在刷新期间无新增调用。

### 用例 E：失败状态展示 — 通过（Mock 故障注入）

在第二个隔离项目 `a2-failure-post` 中，以 Mock 配置
`{"imageDelayMs":250,"videoDelayMs":350,"failImageCall":2,"failMessage":"Mock 适配器故障注入：第 2 张图片生成失败（验收用例 E）"}`
运行同一份 4 镜头计划：

- 步骤 11（镜头 02 图片）显示红色「失败」，红色失败原因「Mock 适配器故障注入：第 2 张图片生成失败（验收用例 E）」；
  步骤 12（镜头 02 视频）与步骤 13（镜头 02 成片素材）显示「已阻塞」「依赖步骤未成功，暂不能执行」
  （截图 `11-failure-detail.png`、`12-failure-reason-blocked.png`）。
- 独立分支继续完成：18 步成功（镜头 1/3/4 的图片、视频、登记步骤全部成功），计划状态 `failed`
  （`data/plan-failed-77cc31f1.json`；状态统计 succeeded 18 / failed 1 / blocked 2），
  `project.json` 有 3 个成功登记素材（截图 `10-failure-after-execution.png` 卡片页脚「部分步骤失败或被阻塞，请查看各步骤原因后处理」）。
- 刷新页面后，失败/阻塞状态与原因仍然保留（截图 `13-failure-after-refresh.png`）。
- 未产生额外真实调用，Mock 计数为 image 4 / video 3。

## 5. 缺陷与限制

### 阻断缺陷

未发现阻断 A2 核心闭环的缺陷。

### 非阻断缺陷（P1，建议单独授权修复）

**A2-UI-01：项目写入步骤失败时，步骤与计划会卡在 `running`，不会转为 `failed`/`blocked`。**

- 复现：对已完成一次计划的 `a2-cloud-post` 项目（已有 order 1–4 的镜头）在同一对话再次提交同一
  4 镜头计划并确认执行。`writeShot` 新建时因镜头顺序重复触发 `PROJECT_PATCH_INVALID`（其错误带
  `cause`）。实际：步骤 6/10/14/18 全部停在「正在执行」，计划保持「执行中」，卡片显示
  「正在按已批准的步骤执行 / 继续执行」，未显示任何失败原因；`executeCreativePlan` 立即返回
  「执行尚未结束」。证据：`data/plan-stuck-running-d6f37163.json`（status `running`；steps 6/10/14/18
  `running`；其余 `pending`；无 error）、截图 `09-defect-stuck-running-bottom.png` 与
  `09b-defect-stuck-running-steps.png`。
- 源码定位：`toonflow/apps/server/src/utils/creativeRuns.ts:1515` 与 `:1534` 用
  `error.cause !== undefined` 判断「结果持久化失败」，而 `utils/project/index.ts:521` 的
  `PROJECT_PATCH_INVALID` 也带 `cause`（zod 错误），导致执行器在 `finishStep` 前直接重抛；
  `executingSteps` 中该步骤键未清理，`getPlan` 刷新时又被跳过，步骤永久停留在 `running`。
- 影响：仅影响 v2 的工程写入失败（如 schema/引用校验失败、字段冲突）路径；成功路径与 Mock 媒体失败
  路径已正常展示。属于失败处理/恢复健壮性问题，建议修复后用相同用例复验。
- 另观察：`createPlanV2` 未在创建阶段校验新建镜头的 `order` 是否与已有工程冲突，导致计划可提交但
  执行时必然失败；可作为同一修复任务的补充校验。

### 未验证项目

- `unknown` / 超时 / 网络中断状态在真实桌面 UI 中的展示未验证（本轮无付费真实任务；该路径由既有
  A2 自动化 Mock 测试覆盖）。
- 桌面应用关闭重开后的恢复未重复验证（本轮完成页面 F5 刷新恢复；上一轮 WP05 已覆盖关闭重开）。
- 真实模型生成质量未验证（本轮禁止真实模型调用）。

### 验收方式限制

- 本轮 Mock Adapter 需在隔离验收副本中通过验证 harness 注入（产品无桌面 UI 级 Mock 开关）；
  注入与配置工具保留在 `verification/evidence/a2-creative-plan-v2-ui-20261217/harness/`，未改动产品源码。
- 真实桌面窗口为开发机本机窗口验收，非干净机/安装包验收。

## 6. 后续建议

1. 同意 A2 按 `A2_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS` 收口，进入 **V2.0 第二阶段 C：剪辑工程**。
2. 在合适窗口单独授权修复 `A2-UI-01`（失败步骤状态/清理逻辑与计划创建期镜头顺序校验），并补回归测试。
3. C 阶段先调查现有 FFmpeg、FFprobe、Worker 与媒体资产能力，基于现有架构设计轻量 EditPlan；
   本轮未提前实施 C，也未开展其他架构重构。

## 7. 证据位置

`verification/evidence/a2-creative-plan-v2-ui-20261217/`

- `screenshots/`：上述 `01`–`13` 截图（真实桌面窗口抓取，未做状态伪造）。
- `data/`：计划快照（成功/卡住/失败）、工程快照（成功/失败）、Mock 调用日志、合成 Agent 调用日志、
  媒体任务脱敏摘要、Git 与构建元数据。
- `harness/a2SyntheticAgentServer.ts`、`harness/mockMediaBundlePatch.mjs`：可复核的验收夹具与 Mock 注入脚本。
