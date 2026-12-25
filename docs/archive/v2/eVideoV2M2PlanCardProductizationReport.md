# eVideo V2.0 产品成熟度 M2：创作计划卡产品化实施报告

状态：`EVIDEO_V2_PRODUCT_MATURITY_M2_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

日期：2026-12-23　分支：`V1.0.0.0_dev`　基线 HEAD：`aeab5405adaf485846fe57a980b515734db00d8e`

配套文档：`docs/eVideoV2ProductMaturityBaseline.md` 第 15 节、`docs/eVideoV2ImplementationPlan.md` 第十五部分、`docs/eVideoV2ProductStrategyAndRoadmap.md` 第 34 章；证据 `verification/evidence/v2-m2-plan-card-productization-20261223/`。

前置状态：负责人已正式接受 M1（`EVIDEO_V2_PRODUCT_MATURITY_M1_ACCEPTED_WITH_KNOWN_LIMITATIONS`）。M1 验收历史（`docs/eVideoV2M1RealLlmCreativeAgentReport.md` 与 `verification/evidence/v2-m1-real-llm-creative-agent-20261223/`）保留不改写。

---

## 1. Git 基线

- 开工前重新核实：分支 `V1.0.0.0_dev`，HEAD `aeab5405adaf485846fe57a980b515734db00d8e`；`git status --porcelain` 152 项既有未提交/未跟踪修改（U2–U5-L2、M1、基线文档与证据），全部保留。
- 未发现其他 Codex 会话或开发者并发修改：开工时最近一次源码写入为 2026-12-22 14:49（U4 相关），文档写入 17:18；本轮开工 17:49，期间仅本会话进程活动。
- 工具链：锁定 `D:\DevHome\.bun\versions\1.4.4\bun.exe`（`bun 1.4.4`，SHA-256 `CB1D8E6564E655E49D30CEAD359750A1CBBD12F42651CAA4B62244D7BD93C244`，与 `toonflow/package.json` 的 `packageManager: bun@1.4.4` 一致）；Node `v24.19.0` 仅用于既有 Node 策略测试。
- 本轮未执行 `git reset` / `clean` / `restore` / `checkout` / `stash` / `rebase` / `merge` / `commit` / `push`；未构建安装包、未安装、未启动正式桌面、未改受保护产物或受保护数据目录。

### 1.1 本轮新增与修改文件

新增：

| 文件 | 说明 |
| --- | --- |
| `verification/m2PlanCardProductization.test.ts` | M2 新增验证（5 用例） |
| `verification/evidence/v2-m2-plan-card-productization-20261223/` | 本轮脱敏证据（日志、结果汇总、工具链与 Git 基线、manifest） |
| `docs/eVideoV2M2PlanCardProductizationReport.md` | 本报告 |

修改（产品）：

| 文件 | 改动摘要 |
| --- | --- |
| `toonflow/packages/modelCatalog/controlledExecution.ts` | 导出策略拦截文案常量与 `isModelExecutionBlockedMessage`（只做展示归类，不参与放行判断） |
| `toonflow/apps/server/src/utils/creativeRuns.ts` | 计划记录新增可选 `contentVersion` / `supersedes` / `supersededBy`；`savePlanEdits` 递增 `contentVersion`；提交新计划时记录替代关系；视图增加上述字段与派生 `blockedByPolicy` |
| `toonflow/apps/server/src/types/creative.ts` | `CreativePlanView` 增加 `contentVersion`、`supersedes`、`supersededBy`、步骤 `blockedByPolicy` |
| `toonflow/apps/server/src/agent/tools/creative.ts` | 计划工具结果带 `supersededPlanIds` / `supersedeNotice`；`submitCreativePlan` / `submitCreativePlanV2` 增加「如实告知旧计划已被替代」的提示准则 |
| `toonflow/apps/server/src/agent/runtime/types.ts` | 新增 `AgentUserMessageOrigin = "planConfirmation"`；`userMessage` 事件带 `origin` |
| `toonflow/apps/server/src/agent/runtime/sessions.ts` | 用户消息元数据 schema 增加可选 `origin`；会话回读带 `origin`；内部指令不参与会话命名 |
| `toonflow/apps/server/src/agent/runtime/index.ts` | `run()` 接受 `origin` 并随 `toonflowUserMessage` 记录落盘；`userMessage` 事件回传 `origin` |
| `toonflow/apps/server/src/routes/agent.ts` | `/api/agent` 输入增加可选 `origin: "planConfirmation"` |
| `toonflow/apps/web/src/components/agent/types.ts`、`replyStream.ts` | `AgentMessage.origin` 透传 |
| `toonflow/apps/web/src/components/agent/conversation.vue` | 计划确认/继续执行改以 `planConfirmation` 来源发送内部指令；开始失败时给出明确提示 |
| `toonflow/apps/web/src/components/agent/conversation/messageList.vue` | `planConfirmation` 消息只显示一行系统提示「已确认创作计划」，不显示指令原文，不提供编辑/删除/分支动作 |
| `toonflow/apps/web/src/components/agent/creativePlanCard.vue` | 计划卡产品化（用户语言、版本、替代关系、受限说明、状态反馈、技术信息折叠） |
| `toonflow/apps/web/src/components/modelPopover.vue` | 模型按钮完整名称 Tooltip、最小宽度与窄窗口适配 |
| `toonflow/apps/web/src/main.ts` | 桌面渲染进程同步宿主的受控内测执行判定（仅用于默认模型候选展示） |

修改（验证/文档）：`verification/m1RealChatAgent.test.ts`（新增 1 个用例）、`verification/README.md`、`docs/eVideoV2ProductMaturityBaseline.md`（第 15 节）、`docs/eVideoV2ImplementationPlan.md`（顶部状态行 + 第十五部分）、`docs/eVideoV2ProductStrategyAndRoadmap.md`（第 34 章）。

---

## 2. 只读调查结论（实施前）

1. **计划记录与版本**：每个计划是 `creativeRuns/workspace<hash>/plan<id>.json` 的独立记录，没有版本链。`revision` 是内部乐观并发号：保存修改、确认/拒绝、步骤开始/完成、状态刷新都会 +1，所以「第 N 版」直接取 `revision` 会显示从未修改过的计划「第 2 版」。
2. **原位修改**：`savePlanEdits` 只允许 `proposed` 计划，且只能改标题、目标和步骤标题/说明，不能改步骤参数；批准后不可改（`beginStep` 校验 `approval.digest`）。对话式修改目前只能重新提交新计划。
3. **重新提交时旧计划状态**：`createPlan` / `createPlanV2` 会把同一会话（`sessionFile`）里 `proposed` 或 `approved` 的旧计划置为 `cancelled`；`running` 直接 409；`completed` / `failed` 不受影响。旧计划因此不能继续执行，但记录之间没有任何关联字段，界面与工具结果都无法说明「谁替代了谁」。
4. **计划卡「修改计划」按钮**：调用同一个 `savePlanEdits`（仅标题/目标/步骤文案），与对话式修改不共用同一数据契约。
5. **确认与执行绑定**：`confirmPlan` 用 `revision` 做乐观并发并写入 `approval = { revision, digest(计划定义) }`；`beginStep` 校验 digest，批准后篡改即失效。确认、执行都绑定到具体计划记录。
6. **内部指令**：`conversation.vue` 的 `executeApprovedPlan` 把「已确认创作计划 `<uuid>`。如果该计划是多镜头计划……」作为普通用户消息发给 `/api/agent`，持久化进会话 JSONL，界面与会话历史都当作「用户说的话」显示。
7. **Image/Video 默认模型显示**：`catalogPanel.vue` 用 `defaultCandidates(catalog, role, catalog.buildScope)` 计算候选。桌面桥返回的 `buildScope` 是 `production`，而本机合成适配器（`loopbackImage` / `loopbackVideo`）只注册在 `development` / `test`，仅在 `isControlledBetaExecution()` 为真时放行。桌面宿主进程确实调用了 `setModelExecutionMode("controlledBeta")`，但 Web 渲染进程是独立模块实例（默认 `standard`），候选因此为空，已配置的合成默认值不在候选中 → 界面显示「当前未配置默认模型」。属展示判定问题，不涉及真实调用策略。
8. **模型按钮**：`.modelName` 只有省略号，没有最小宽度与完整名称提示，窄宽度时只剩部分名称。

---

## 3. 实施内容

### M2-01 计划卡产品化

- 默认视图只保留用户语言：计划名称、创作目标、故事/角色/场景/镜头概览、步骤标题与中文动作标签、步骤状态、产物预览、失败/受限原因与下一步操作。
- 内部标识（计划编号、`revision`、`contentVersion` 对照、工程 ID 与工程 revision、来源/执行 Run、步骤 key 与 ID、依赖、媒体任务 ID、工程对象/素材 ID、`providerId / modelId`、提示词规范哈希、产物路径与 SHA-256、写入路径）全部移入卡片底部折叠的「技术信息（排查用）」，数据、日志与追踪能力不变。
- 产物图注改为「生成的图片 / 生成的视频 / 生成的文件」；`adoptMedia` 说明改为「把生成结果登记为项目素材，并关联到对应镜头」（不再出现 `outputAssetIds`）。

### M2-02 确认流程产品化

- 计划卡「确认并执行 / 继续执行未完成的步骤」触发的内部指令改以 `origin: "planConfirmation"` 发送；服务端把它记在 `toonflowUserMessage` 元数据里，`userMessage` 事件与 `/api/agent/get` 会话回读都带 `origin`。
- 界面把这类消息渲染为一行系统提示「已确认创作计划」，不显示指令原文，不提供编辑/删除/复制/分支动作；会话命名也忽略它。
- 指令原文仍照常进入模型上下文（模型据此调用 `executeCreativePlan`），执行链路未改。
- 确认失败（例如当前没有可用对话模型）时给出明确提示，计划保持「已确认」并可通过卡片上的「继续执行未完成的步骤」重试；未确认的计划仍被服务端 `beginStep` / `runPlanV2` 拒绝（403），不会因界面改动被自动执行。
- 卡片状态文案区分：等待你确认 / 已确认 / 正在执行 / 已完成 / 未完成 / 已拒绝 / 已取消；执行失败时卡片显示「未完成」，不显示成功。

### M2-03 计划修改体验

- 结论：现有架构不支持安全的原位修改（`savePlanEdits` 只能改文案，批准后不可改），本轮**不**改变生命周期、版本链或持久化语义；采用「重新生成计划 + 明确展示新旧关系」的最小方案。
- `createPlan` / `createPlanV2` 取消旧计划时写入 `supersededBy`，新计划写入 `supersedes`（均为可选字段，旧记录缺省照常读取）。
- 计划卡：旧计划显示「此计划已被后来提交的新计划替代并取消，不会再执行。请查看并确认最新的计划。」；新计划显示「此计划替代了之前提交的 N 个计划（旧计划已取消，不会再执行）。请确认这份最新计划。」
- 工具结果新增 `supersededPlanIds` 与 `supersedeNotice`，并在 `submitCreativePlan` / `submitCreativePlanV2` 的提示准则中要求模型如实说明「旧计划已被新计划替代、需要重新确认」，不得声称旧计划仍然保留或仍然有效。
- 已执行完成（`completed`）的计划不会因为之后提交新计划被取消或改写；重新提交也不会自动执行，必须重新确认。

### M2-04 计划版本表达

- 新增用户可见的 `contentVersion`（第 N 版）：初始 1，只在用户通过「修改计划」保存内容修改时 +1；确认、拒绝、执行推进、状态刷新都只增加内部 `revision`，不影响用户版本。
- 卡片顶部显示「第 N 版」（`contentVersion`）；内部 `revision` 只在技术信息折叠中出现，未被篡改。
- 并发控制、幂等、审批摘要与执行绑定继续使用原有 `revision` 与 `approval.digest`。

### M2-05 执行结果与媒体能力反馈

- `planView` 新增派生字段 `blockedByPolicy`：步骤状态为 `failed` 且错误文案是受控内测的策略拦截（`isModelExecutionBlockedMessage`）时为真。界面把这类步骤显示为「受限未执行」并展示原因，不再与普通失败混为一谈；计划级提示改为「有步骤需要使用当前内测版本尚未开放的真实图片或视频模型，执行时已被策略阻止，没有生成任何素材。」
- 计划包含外部模型媒体步骤时，卡片顶部提前说明这些步骤会被限制且不会生成素材；步骤未执行时只显示「尚未执行」，不会把「计划中包含图片生成」描述成「图片已生成」。
- 未开放任何新的模型能力；策略拦截仍发生在请求之前，不产生媒体任务记录（新增用例断言任务目录为空）。

### 附带 UI 问题 1：Image/Video 默认模型展示

- 根因见第 2 节第 7 条（渲染进程未同步宿主的受控内测判定）。
- 最小修复：`apps/web/src/main.ts` 在检测到桌面模型目录桥（`window.evideoModelCatalog`）时调用 `setModelExecutionMode("controlledBeta")`，与桌面宿主一致。该判定在渲染进程只影响适配器解析（默认模型候选、变更影响预览），**不改变服务端执行闸门、默认模型持久化语义或 Provider 安全边界**；真实图片/视频请求仍在服务端被拒绝。
- 修复后「设置 → 模型 → 默认模型」能列出本机合成默认值（标注「本机」）并与实际配置一致。

### 附带 UI 问题 2：模型按钮名称截断

- 模型按钮增加完整名称 Tooltip（`title`，含「真实 AI / 本机合成」）；`.modelName` 增加 `min-width: 64px`、按钮 `overflow: hidden`，窄视口（≤640px）放宽最小宽度，不改变输入区布局结构、未引入新依赖。

---

## 4. 关键技术变更

| 问题 | 结论 |
| --- | --- |
| 是否修改计划数据契约 | 计划 JSON 记录**新增可选字段** `contentVersion`、`supersedes`、`supersededBy`（向后兼容，旧记录缺省按第 1 版 / 无关联读取，不改写旧记录）；`CreativePlanView` 增加对应视图字段与派生 `blockedByPolicy`（不落盘）；`approval`、步骤记录与摘要计算未改 |
| 是否修改计划生命周期 | 否。仍为 `proposed → approved/rejected → running → completed/failed`，新计划取消同会话旧 `proposed/approved` 的行为不变，只记录关联 |
| 是否修改 revision 机制 | 否。`revision` 语义与递增时机不变；新增的用户可见 `contentVersion` 与之分离 |
| 是否修改执行链路 | 否。仍由 Agent 在用户确认后调用 `executeCreativePlan`；确认指令的传输、执行、幂等与审批摘要校验未改，只新增消息来源标记 |
| 是否影响 M1 已验收能力 | 否。真实 Chat LLM、受控工具、Creative Plan、确认执行与项目持久化行为不变；M1 回归（`m1RealChatAgent` 原 5 用例、`creativePlanV2`、`creativeRuns`、`controlledModelSafety`）全部通过 |
| 是否影响现有项目数据兼容性 | 否。既有计划记录、会话 JSONL、`project.json` 均可原样读取；缺少新字段按缺省处理；旧会话中已存在的内部确认消息不做回溯改写 |
| 是否修改 U2–U4 授权体系 | 否 |
| 是否开放真实图片/视频模型 | 否（策略白名单仍只有 `chat`） |

---

## 5. 验证结果

证据：`verification/evidence/v2-m2-plan-card-productization-20261223/`（`evidence-manifest.json` 已封存）。Bun 1.4.4，逐文件独立进程。

| 验证 | 结果 |
| --- | --- |
| `verification/m2PlanCardProductization.test.ts`（新增） | 5 pass：内容版本只随修改递增、确认/拒绝/执行只推进内部 revision；新旧计划替代关系与已确认旧计划被取消；已执行计划不被改写；真实媒体步骤被策略阻止并标记 `blockedByPolicy`、无媒体任务记录；Image/Video 默认候选判定 |
| `verification/m1RealChatAgent.test.ts`（新增 1 用例） | 6 pass：M1 闭环回归 + 「计划确认内部指令带 `planConfirmation` 来源、普通消息不带、会话回读一致、内部指令不参与会话命名、非法来源被参数校验拒绝」 |
| `verification/creativePlanV2.test.ts` | 20 pass |
| `verification/creativeRuns.test.ts` | 21 pass |
| `verification/controlledModelSafety.test.ts` | 13 pass（真实图片/视频/连接测试/任务测试/UNKNOWN 恢复仍被拒绝） |
| `verification/projectModel.test.ts` | 7 pass |
| `verification/m0Migration.test.ts` | 6 pass |
| `node --test verification/creativePolicy.test.ts` | 6 pass |
| `bun run typecheck`（server / web / desktop） | 全部 exit 0 |

对应任务书 12 项最小验证的覆盖情况：

| # | 项目 | 状态 |
| --- | --- | --- |
| 1 | 计划提交 | 自动化覆盖（M1 闭环 + Creative Plan v2） |
| 2 | 计划卡展示 | 数据契约已覆盖；界面呈现需负责人桌面验收 |
| 3 | 计划修改或重新提交 | 自动化覆盖（`savePlanEdits`、替代关系） |
| 4 | 旧计划状态与助手反馈一致 | 数据与工具结果已覆盖；助手措辞与卡片文案需负责人桌面验收 |
| 5 | 用户确认 | 自动化覆盖 |
| 6 | 执行成功 | 自动化覆盖 |
| 7 | 执行失败 | 自动化覆盖（部分失败、受限步骤） |
| 8 | 真实媒体 Provider 仍被阻止 | 自动化覆盖（13 + 闭环用例 + 新增受限用例） |
| 9 | 内部确认指令不再作为普通用户消息出现 | 服务端来源标记与回读已覆盖；渲染效果需负责人桌面验收 |
| 10 | 普通用户界面不再暴露内部标识 | 代码层面完成；需负责人桌面验收 |
| 11 | Image/Video 默认值展示符合实际配置 | 判定逻辑已覆盖；界面显示需负责人桌面验收 |
| 12 | 模型按钮窄窗口展示 | 需负责人桌面验收 |

未覆盖：真实桌面 UI 走查、正式安装包构建/安装/干净机验收（M5/R4）、真实模型调用、完整 U2–U4 验收矩阵（按要求只做定向回归）。

---

## 6. 已知限制

**不阻断验收**

- 对话式修改仍是「重新提交新计划」，不支持原位修改既有计划的步骤参数（批准后不可改是既有契约）；新旧关系由 `supersedes` / `supersededBy` 与卡片文案表达。
- 真实图片/视频 Provider 仍未开放；包含真实媒体步骤的计划会在执行时被标记「受限未执行」。
- M1 及更早会话历史里已经落盘的内部确认消息没有来源标记，仍按普通用户消息显示（不回溯改写历史记录）。
- 剪辑计划卡（`editPlanCard.vue`，PMB-06 剪辑卡工程化）不在本任务卡 M2 范围内，未处理；计划卡之外的工程化文案与品牌/i18n 属 M4。
- 渲染进程的受控内测判定同步只在存在桌面模型目录桥时生效（Windows 内测桌面）；浏览器预览仍使用 `test` 构建范围。
- 界面呈现（计划卡布局、系统提示、默认模型下拉、窄窗口按钮）只做了类型检查与代码层面核对，未做真实桌面走查。

**需要负责人决策**

- 是否接受「重新生成计划 + 明确新旧关系」作为 M2-03 的最终方案（本轮未引入原位修改、计划版本链或新的 revision 语义）。
- 是否需要在后续为历史会话里的旧内部确认消息做显示层兼容（本轮不改历史）。
- M3/M4 范围与顺序（项目内容视图、画布空态、剪辑卡产品化、品牌/i18n）与 R4 构建授权时点。

**后续阶段（未做）**：M3 项目内容视图与画布空态；M4 品牌/文案/i18n 与模型面板提示；剪辑卡产品化（PMB-06）；R4 构建与干净机验收；U5-L3/L4/L5。

---

## 7. 明确声明

- 未开放真实图片或视频模型调用（受控内测真实能力白名单仍只有 `chat`）。
- 未修改 U2–U4 授权体系与白名单。
- 未执行正式安装包构建、安装或干净机验收。
- 未修改、覆盖或清理其他开发者/会话的既有工作；未执行 `git reset` / `clean` / `restore` / `checkout` / `stash` / `rebase` / `merge`。
- 未执行 `git commit`、未 `git push`、未 `git add`。
- 未新增依赖、未新增第二套模型/凭据管理、未改 Agent 执行架构。

```text
EVIDEO_V2_PRODUCT_MATURITY_M2_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE
```
