# eVideo V2.0 产品成熟度 M1：真实 LLM 创作 Agent 实施报告

状态：`EVIDEO_V2_PRODUCT_MATURITY_M1_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

日期：2026-12-23　分支：`V1.0.0.0_dev`　基线 HEAD：`aeab5405adaf485846fe57a980b515734db00d8e`

配套文档：`docs/eVideoV2ProductMaturityBaseline.md` 第 14 节（M0 决策与 R2 策略修订）、`docs/eVideoV2ImplementationPlan.md` 第十四部分、`docs/eVideoV2ProductStrategyAndRoadmap.md` 第 33 节。

---

## 1. Git 基线及保护结果

- 开工前重新核实：分支 `V1.0.0.0_dev`，HEAD `aeab5405adaf485846fe57a980b515734db00d8e`；`git status` 共 133 项既有未提交/未跟踪修改（U2–U5-L2 实现、文档与证据）。
- 既有修改全部保留：未执行 `git reset` / `git clean` / `git restore` / `git checkout` / `stash` / rebase / merge / commit / push；未覆盖或清理其他会话的修改；未把正式安装包或验收证据目录当作构建输出。
- 未发现其他 Codex / 开发者会话正在修改相关源码（最近一次源码写入 15:24，本轮开工 16:24；仅本会话进程活动）。
- 工具链：锁定 `D:\DevHome\.bun\versions\1.4.4\bun.exe`（`bun 1.4.4`，SHA-256 `CB1D8E65…C244`，与 `toonflow/package.json` 的 `packageManager: bun@1.4.4` 一致）；PATH 上的 Bun 1.3.13 未用于本轮。Node `v24.19.0` 仅用于既有 Node 策略测试。
- 未构建安装包、未安装、未启动正式桌面、未改受保护产物或受保护数据目录。

## 2. M0 决策文档更新

- `docs/eVideoV2ProductMaturityBaseline.md` 新增第 14 节「M0 决策接受与 R2 策略修订」（`EVIDEO_V2_PRODUCT_MATURITY_M0_DECISIONS_ACCEPTED`）：真实 LLM 为正式创作入口核心能力、Model Catalog / Provider 复用原则、Chat 与媒体能力隔离、合成模式定位、M1 交付范围、原 M1 合成 Agent 方案被替代；并声明原 R2 验收历史保留。
- `docs/eVideoV2ImplementationPlan.md`：顶部状态行新增 1 条，追加第十四部分（M1 实施记录）。
- `docs/eVideoV2ProductStrategyAndRoadmap.md`：追加第 33 章（仅状态回写，不改写历史章节）。
- 未新建平行规划文档；本报告为交付报告。

## 3. 现有 Model Catalog / Provider 复用情况

只读调查结论（4.1）：

1. **现有系统已经能调用真实 Chat LLM**：`utils/ai/chatV2.ts` 的 `resolveLocalChatModel` 已从 Model Catalog 解析连接、模型、协议、凭据（DPAPI）与执行快照；`agent/runtime/model.ts` 用 `pi-coding-agent` 的 `ModelRuntime` 注册 Provider，`requests.ts` 负责超时、重试、流式与中断。
2. **阻止真实 Chat LLM 的位置**：`packages/modelCatalog/controlledExecution.ts` 的 `assertModelExecutionAllowed`（受控内测只允许合成适配器与内置回环合成连接），由 `resolveLocalChatModel` 在请求前调用；媒体侧由 `localProviders.ts` / `generation.ts` 调用同一闸门。
3. **可以只开放 Chat**：能力标识 `capabilityId` 已存在（`chat` / `vision` / `image` / `video` / `transcription`），`createExecutionSnapshot` 已产出执行快照。只需给闸门增加能力维度。
4. **模型配置能区分 Chat 与媒体**：连接协议 + 模型能力声明（`chat`、`image`、`video` 等）由 `catalogV2` / `protocolRegistryA1` 校验；图片/视频还要求 profile（`klingImage4`、`loopbackImage` 等）。
5. **绕过路径**：同一真实连接的 `image`/`video` 能力、`testLocalMediaProvider`（连接测试）、媒体任务恢复（UNKNOWN 只查询）、多租户网关分支、Agent 工具 `media.generateImage/generateVideo` 均经过同一闸门；本轮在每处都显式传入能力，保持拒绝。
6. **可直接复用**：Model Catalog（catalogV2 / catalogOperations / chat 投影）、DPAPI 凭据、`resolveLocalChatModel`、Agent runtime 与工具治理（`governAgentTools`）、Creative Plan v2（`creativeRuns.ts`）、媒体任务（`media/tasks.ts`）、授权边界（`requireServerProtectedOperation`）。

实施未新增依赖、未新建 Model Catalog / API Key 体系、未硬编码 API Key、模型地址或 Provider。

## 4. R2 策略修订内容

`R2_CONTROLLED_MODEL_SAFETY_POLICY_REVISED`（详见基线第 14.4 节）：

- **原 R2 历史验收结果（保留）**：2026-12-18 `EVIDEO_V2_R2_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS` —— 当时受控内测默认只允许本机合成/回环模型，真实 Provider 在请求前被拒绝；历史与证据继续有效，不改写。
- **本次批准的策略变更**：受控内测真实调用边界改为「按模型能力只开放 `chat`」。
- **本次实际实施**：闸门增加 `capabilityId`；对话传 `chat`；媒体传实际能力（image/video/transcription）；对话默认不再指向合成模型并清除旧默认；`listMediaModels` 只读工具；对话目录 `executionKind` 投影与界面标识。
- **尚未实施**：真实图片/视频/识图/转写调用；真实媒体连接测试；R4 构建与干净机验收；M2–M4 界面。

## 5. 真实 Chat LLM 接入实现

- 选择：通过现有 Model Catalog 的对话模型目录（`/api/ai/models` → `projectChatV2`），用户在「设置 → 模型」配置真实连接（协议、端点、API Key）并选择模型；对话候选只列真实模型，`executionKind` 标注「真实 AI / 本机合成」。
- 调用链：`/api/agent` → `getAgentModelConfiguration` → `resolveLocalChatModel`（能力 `chat` 放行）→ `createAgentModel` → `ModelRuntime` → `endpointFetch`（公共 HTTPS 端点策略、禁重定向）。
- 凭据：沿用 DPAPI 保护的 Model Catalog 凭据，仅进程内解密使用，不写入代码、报告、日志或证据。
- 多轮对话：复用 Agent 会话（JSONL）与上下文压缩、排队/引导。
- 流式与中断：复用现有 SSE 事件流与停止（AbortSignal）。
- 超时与失败：`timeoutMs`（连接配置 timeout）、`disableAutoRetry`、错误事件带可读原因；真实验收中观察到 120 秒超时会把该轮标记为 interrupted 且不产生副作用。
- 未配置可用对话模型：界面提示「尚未配置对话模型」并给出「前往模型设置」入口；不自动切换到合成或其他未授权模型（合成对话不再是默认）。
- 合成模式：内置本机合成连接继续提供图片/视频合成；本机合成对话只保留为工程测试能力。

## 6. Agent 工具调用实现

- 复用现有工具注册（`createAgentTools`）与治理（`governAgentTools`、`allowsAgentToolExecution`）：只读查询可自主执行；Creative Plan 只提交不执行；有副作用步骤只能在计划批准后按步骤执行；受保护操作仍经 U4 授权检查。
- 新增只读工具 `listMediaModels`（复用 `context.media.listModels()`），让真实 LLM 获取当前可执行媒体模型的 `providerId` / `modelId`，避免编造模型标识；已加入创作会话只读白名单。
- 模型输出不能成为权限依据：工具白名单、Zod 参数 Schema、项目范围、业务状态、幂等与并发保护全部在 eVideo 侧执行（如 Schema 不合法时工具返回错误、不产生计划或项目副作用）。
- 真实验收中模型自主完成了：`listMediaModels` → `listModelPromptSkills` → `submitCreativePlanV2`；用户确认后 `executeCreativePlan`；单镜头计划下按提示逐个 `executeCreativeStep`。

## 7. Creative Plan 和项目闭环

真实 LLM 验收（`verification/m1RealChatAcceptance.ts`，负责人已配置的真实 Chat 模型）：

1. 自然语言输入 → 真实 LLM 理解 → 调用 `submitCreativePlanV2` 生成 Creative Plan v2（writeStory / writeCharacter / writeScene / writeShot ×2），Schema 校验通过；
2. 多轮上下文：同一会话追加修改要求，会话记录增长且上下文连续；
3. 用户通过 `/api/creative/plans/confirm` 确认；
4. Agent 调用 `executeCreativePlan`，全部步骤 succeeded；
5. `project.json` 持久化：故事「雨夜纸船」、2 个镜头；
6. 含媒体步骤的第二阶段：真实 LLM 只能查到并选用本机合成图片/视频模型（`eVideoSyntheticLoopback/eVideoSyntheticImage`、`…/eVideoSyntheticVideo`），计划含 generateImage → adoptMedia → generateVideo → adoptMedia，确认后执行成功并产出真实文件（PNG 2203 字节；无 FFmpeg 时视频为占位 MP4 24 字节），素材登记进项目；
7. 模型错误处理：错误凭据返回 401 失败原因，不产生项目副作用。

确定性回环测试（`verification/m1RealChatAgent.test.ts`）额外覆盖：工具结果回传、重复 `executeCreativePlan` 不重复写入（revision 与素材数量不变）、未授权 403 不调用模型。

## 8. 媒体 Provider 安全验证

- 单元/集成（`controlledModelSafety.test.ts` 13 pass、`m1RealChatAgent.test.ts`）：真实图片/视频（Kling 连接）在 `generateMedia`、`mediaTasks.start`、Agent 工具 `media.generateImage`、连接测试 `testLocalMediaProvider`、任务测试、UNKNOWN 任务恢复、多租户路由分支全部在请求前被拒绝（`MODEL_EXECUTION_BLOCKED_CONTROLLED_BETA`，403），请求计数为 0；Creative Plan 批准后的真实媒体步骤被标记 `failed` 并带「尚未开放真实图片和视频生成」原因，不伪装成功。
- 同一真实连接的 `chat` 能力可用（解析成功且解析阶段不发请求）。
- 真实 LLM 只能发现本机合成媒体模型（`listMediaModels` 只返回合成图片/视频）；受控内测仍可执行合成图片/视频。

## 9. U2–U4 相关授权验证

- 未改 U2–U4 实现与白名单；`/api/agent` 仍经 `requireServerProtectedOperation("agent.run")`。
- 新增用例：未授权（RESTRICTED）时 `POST /api/agent` 返回 403 `LICENSE_RESTRICTED`，模型请求计数 0，`project.json` 不变。
- 本轮未重复完整 U2–U4 测试矩阵（按要求只做定向回归）。

## 10. 自动化测试结果（Bun 1.4.4，逐文件独立进程）

| 文件 | 结果 |
| --- | --- |
| `verification/m1RealChatAgent.test.ts`（新增） | 5 pass / 0 fail |
| `verification/controlledModelSafety.test.ts`（按修订策略重写） | 13 pass / 0 fail |
| `verification/creativePlanV2.test.ts` | 20 pass / 0 fail |
| `verification/creativeRuns.test.ts` | 21 pass / 0 fail |
| `verification/projectModel.test.ts` | 7 pass / 0 fail |
| `node --test verification/creativePolicy.test.ts` | 6 pass / 0 fail |
| `bun run typecheck`（server / web / desktop） | 全部通过 |

说明：多个文件在同一进程连续运行时 `TOONFLOW_DATA_DIR` 会互相影响（既有行为），因此按仓库约定逐文件独立进程执行。

## 11. 实际真实模型测试结果

- 模型来源：负责人本机 V1 模型配置中已保存的对话连接与 DPAPI 凭据（只读复制到临时目录读取，进程内解密，未打印、未落盘、未写入证据；报告只记录模型 ID `gpt-6-luna` 与协议 `openai-completions`）。
- 结果：`RESULT: PASSED`，13 项检查全部 PASS（见 `verification/evidence/v2-m1-real-llm-creative-agent-20261223/m1-real-chat-acceptance.json`）。
- 观察：真实模型曾一次因 120 秒超时把该轮标记为 interrupted（未产生副作用），追问后正常完成；这验证了超时/中断处理路径。

## 12. 已知限制

- 真实图片/视频 Provider 未开放（按决策继续禁止）；媒体步骤只能使用本机合成模型，真实模型计划中的真实媒体步骤会被阻止并返回受限原因。
- 真实 LLM 是否把媒体步骤放进计划取决于模型判断；本机合成视频在无 FFmpeg 时为占位 MP4。
- PMB-04/05/06/17（计划卡内部标识、内部编排指令、剪辑卡工程化、工程文案）属 M2，本轮未处理：计划卡仍显示 `providerId / modelId`、Run/对象短 ID 等内部标识。
- 未做真实桌面 UI 走查、干净机安装验收与正式构建（M5/R4 与负责人人工验收）。
- 未提交、未推送；工作区仍有大量既有未提交修改。

## 13. 负责人需要人工验收的事项

1. 在真实桌面环境用已配置的真实对话模型走一遍：首页/项目内输入自然语言 → 查看并修改 Creative Plan → 确认并执行 → 在工作区查看故事/镜头（必要时含合成媒体）。
2. 确认「设置 → 模型」中对话模型配置体验与「真实 AI / 本机合成」标识、无对话模型时的配置提示、模型失败原因文案、媒体受限提示符合预期。
3. 确认 R2 策略修订（只开放 `chat`）与「合成模式仅作测试能力」的口径可接受。
4. 决定是否授权 M2–M4 与 R4 构建。

## 14. 未提交、未推送的 Git 状态

- 本轮新增：`docs/eVideoV2M1RealLlmCreativeAgentReport.md`、`verification/m1RealChatAgent.test.ts`、`verification/m1RealChatAcceptance.ts`、`verification/evidence/v2-m1-real-llm-creative-agent-20261223/`。
- 本轮修改：`toonflow/packages/modelCatalog/controlledExecution.ts`、`toonflow/packages/modelCatalog/chat.ts`、`toonflow/apps/server/src/utils/ai/chatV2.ts`、`toonflow/apps/server/src/utils/media/localProviders.ts`、`toonflow/apps/server/src/utils/media/generation.ts`、`toonflow/apps/server/src/agent/tools/creative.ts`、`toonflow/apps/server/src/agent/tools/creativePolicy.ts`、`toonflow/apps/desktop/src/syntheticLoopback.ts`、`toonflow/apps/web/src/stores/settings.ts`、`toonflow/apps/web/src/components/modelPopover.vue`、`toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue`、`verification/controlledModelSafety.test.ts`、`verification/creativePolicy.test.ts`、`docs/eVideoV2ProductMaturityBaseline.md`、`docs/eVideoV2ImplementationPlan.md`、`docs/eVideoV2ProductStrategyAndRoadmap.md`。
- 未 `git add`、未 commit、未 push；未清理或回滚任何既有未提交修改。

```text
EVIDEO_V2_PRODUCT_MATURITY_M1_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE
```
