# eVideo V2.0 真实模型与媒体能力调查报告（D-RR-14 调查依据）

任务：`EVIDEO-V2-RR14-REAL-CAPABILITY-MATRIX`（V2.0 Release Readiness 阶段 0.1，只读调查）

最终状态：

```text
EVIDEO_V2_RR14_CAPABILITY_RESEARCH_COMPLETE_PENDING_OWNER_DECISION
```

日期：2026-12-24（Asia/Shanghai）　分支：`V1.0.0.0_dev`　基线 HEAD：`aeab5405adaf485846fe57a980b515734db00d8e`

性质：**只调查，不实施**。未修改产品源码、Provider 配置、默认模型、能力白名单或执行策略；未解除任何真实媒体调用限制；未调用任何真实模型或媒体 API；未部署或修改服务；未构建安装包；未改写任何历史验收证据；未执行任何 Git 写操作。本报告为负责人确认 `D-RR-14`（真实能力开放清单）提供事实依据，**不代替负责人决策，也不提前关闭 `D-RR-14`**。

关联文档：`docs/eVideoV2ReleaseReadinessInventory.md`（唯一执行依据，本报告只在该文件追加指针与摘要）、`docs/eVideoV2M1RealLlmCreativeAgentReport.md`（真实 Chat 接入实施记录）、`docs/eVideoV2ProductMaturityBaseline.md` 第 14 节（R2 策略修订）。

---

## 0. 结论摘要（先读）

1. **当前代码里只有一条能力通道真正“按能力放行”过真实服务：LLM Chat。** `packages/modelCatalog/controlledExecution.ts:22` 的 `controlledBetaRealCapabilities = ["chat"]` 是全局能力闸门；`chat` 已在 2026-12-23 于**开发机**用真实模型完成闭环（M1 验收，见 8.3）。其余能力的真实链路在受控内测构建下**在请求发出前被 403 阻止**。
2. **真实媒体适配器只有 Kling 一条协议。** `kling-video` 协议（固定 Endpoint `https://api-beijing.klingai.com`）下注册了 `klingImage`（4 个图片 Profile）与 `klingVideo`（6 个视频 Profile）真实适配器；2026-12-17 曾在开发机用真实账号跑通 **Kling Image 4.0 + Kling 4.5 Preview Video** 各一次（WP05 验收，2 次真实调用），但那是 R2 收紧策略**之前**的代码，且当前被策略阻止。**不得据此说“Kling 全部模型都已接入”。**
3. **`klingVideoOmni` 适配器注册了但没有可执行目录定义。** `klingCatalogModels` 中不存在 `profileId: "klingVideoOmni"` 的条目，执行时 `klingDefinition()` 直接报“该 Kling 模型尚未适配”；而 `profileForCapability("kling-video","video")` 与 V1→V2 迁移（`migrationA1.ts:174`）都会把视频模型落到这个 Profile。
4. **非 Kling 协议的 image/video 只有合成回环。** OpenAI/Anthropic 协议声明了 `image`/`video` 能力，但 `profileForCapability`（`catalogOperations.ts:478`）把它们映射到 `loopbackImage`/`loopbackVideo` → `loopback.image`/`loopback.video`（`executionKind: "synthetic"`，纯本机生成 PNG/占位 MP4）。**不得向测试人员宣传为真实图片/视频能力。**
5. **Vision 没有独立适配器，也没有独立门控——它事实上已经随 Chat 可用。** `resolveLocalChatModel` 一律用 `capabilityId: "chat"` 过闸（`chatV2.ts:96`），`streamAi`/`createAgentModel` 对所有对话模型固定注册 `input: ["text","image"]`，Agent 运行时会把图片附件/引用转成各协议的图片内容块（`agent/runtime/index.ts:280-345`）。模型目录里声明的 `vision` 能力**不参与任何放行或拦截**，`defaults.vision` 也没有消费方。
6. **Transcription 只有能力 ID，没有任何实现。** `capabilityIds` 含 `transcription`，UI 的“默认模型”页与能力筛选里有 Transcription 角色，但 4 个协议的能力声明都不含它（用户无法为任何模型勾选），适配器注册表为空，也没有调用入口。属于“注册了能力 ID、没有真实实现”，**不具备开放条件**。
7. **模型配置的“测试连接 / 发现模型”不是真实网络操作。** 桌面宿主 `modelCatalogBridge.ts:131-157`：非 Kling 协议一律走 `inspectLoopbackModels`（本机临时回环服务，返回 `demo-<api>` 合成模型、固定样例文本），界面如实标注“配置检查通过，未连接真实服务”；Kling 的“发现模型”返回内置静态目录（10 个 ready 模型，不联网），Kling 的“测试连接”调用 `testLocalMediaProvider`（真实 `GET /tasks` 探测）但在受控内测下被同一闸门 403 拦截，界面按钮也被禁用。**仓库里存在真实模型发现实现 `fetchProviderModels`（`utils/ai/models.ts`，`/api/providers/models`），但只挂在内部测试构建不可达的旧“文本模型”面板上。**
8. **受控内测当前把 Kling 的真实执行、真实连接测试、任务测试、Agent 媒体步骤全部拦住**（4 个拦截点：`localProviders.ts:841`、`localProviders.ts:871`、`localProviders.ts:918`、`generation.ts:320`），并在界面多处显示“当前内测版本尚未开放真实图片和视频生成”。这是 `RR-05` 要修订的对象。
9. **解除白名单不会削弱与能力开放无关的安全控制**：授权（U4 `requireServerProtectedOperation`）、Schema、工具白名单（`creativePolicy.ts`）、用户确认（计划批准）、项目范围（`resolveWorkspacePath`）、副作用保护（恢复只查询不重提、失败回滚、单连接单任务互斥、Kling 禁自动重试）、出网策略（`endpointFetch` 公网地址校验 + DNS 固定 + 禁重定向）、凭据保护（DPAPI + ACL + 配置内禁止凭据字段）都在闸门之外独立生效。**但闸门是“按能力”放行的：把 `image`/`video` 加入白名单会同时放开多租户 `modelGateway` 分支的同一断言（`generation.ts:320`）与连接测试断言（`localProviders.ts:918`），修订时必须逐点评估。**
10. **已知未修复缺陷**：`WP05-REAL-01`（Kling 任务 `checkpoint.providerData` 成功后仍停留在 `submitting`，`providerTaskId` 与 `billing` 未持久化）。当前代码 `localProviders.ts:702-829` 仍原地修改同一 checkpoint 对象，`tasks.ts:171-175` 的 `prepareBlobs` 仍按对象身份命中缓存，缺陷仍在。
11. **建议首轮内测开放范围（待负责人签字）**：Chat（三协议，真实）→ Vision（随 Chat，真实，需先做能力一致性处理）→ Kling Image / Kling Video（仅 `kling-video` 协议，且只放行已实测的 Profile 或明确标注未实测）。**不开放**：Transcription（无实现）、非 Kling 协议的 image/video（仅合成）、音频生成（无实现）。

---

## 1. 调查基线

### 1.1 Git 与工作区（2026-12-24 10:00–10:05 实测，本轮重新核对）

| 项目 | 实测结果 |
| --- | --- |
| 当前分支 | `V1.0.0.0_dev`（与 `origin/V1.0.0.0_dev` 比较：ahead 9） |
| HEAD | `aeab5405adaf485846fe57a980b515734db00d8e`（zhangjc，2026-12-18 15:41 +0800，“docs(v2): 补充 V2 规划、编辑架构、路线图、审计与验收记录”） |
| 领先上游的 9 个提交 | `4e4ef3a`、`c51cf13`、`70fb636`（Kling Video 4.5 Preview）、`74d44b1`、`3277050`、`9179dce`、`bca819f`、`829a11f`（R2 受控内测默认本机合成 + 真实 Provider 服务端拦截）、`aeab540` |
| 暂存区 | 空（`git diff --cached --stat` 无输出，`staged=0`） |
| tracked 修改 | 112 项（`git diff --stat`：112 files changed, 18062 insertions(+), 6956 deletions(-)） |
| untracked | 108 项（含 `docs/eVideoV2ReleaseReadinessInventory.md` 及 M1–M5/U2–U5 报告与 `verification/evidence/*` 证据目录） |
| `git status --porcelain` 合计 | 220 行 |
| stash | 无（`git stash list` 为空） |
| worktree | 仅主工作树一个：`E:/Project_ED/AI.Private/eVideo.Workspace/projects/eVideo.Product  aeab540 [V1.0.0.0_dev]` |
| 进行中的 merge / rebase / cherry-pick | 无（`.git/rebase-merge`、`rebase-apply`、`MERGE_HEAD`、`CHERRY_PICK_HEAD` 均不存在；`.git` 下无 `*.lock`） |

结论：此前基线仍成立，但**工作树本身承载着大量既有未提交修改**；本轮未做任何 Git 写操作（无 reset/clean/restore/checkout/stash/commit/push），既有修改全部原样保留。

### 1.2 并发写入与受保护运行服务

- 最近 90 分钟内无源码写入；最后一次写入是 09:42–09:43 的规划文档（上一轮 `EVIDEO-V2-RELEASE-READINESS-BASELINE-UPDATE`）。本轮开工 10:00，**未发现其他 Codex 会话或开发者正在修改文件**。
- 受保护运行服务：`bun.exe` PID 9544 运行 `toonflow/apps/licenseServer/src/index.ts`，监听 `127.0.0.1:8092`（U5-L2 授权服务）。**未停止、未重启、未修改、未探测其内部状态。**
- 其他监听端口（`127.0.0.1:5173` 属其他项目的 vite、`8765` 属外部 python 控制台、`9882/9883` 属企业微信）均与本仓无关，未触碰。
- 本轮未启动任何桌面应用、未构建、未安装、未写入正式 AppData 或模型目录数据库。

### 1.3 调查方法与证据边界

- 以 `git grep` + 逐文件阅读沿**真实调用链**追踪（路由 → 业务层 → 适配器 → 出网 → 响应/落盘），不按文件名或类型声明下结论。
- 本轮实测（只读、只用系统临时目录与回环服务，未出网、未调用真实模型）：用锁定版本 `D:\DevHome\.bun\versions\1.4.4\bun.exe`（bun 1.4.4，与 `toonflow/package.json` 的 `packageManager` 一致）运行
  - `verification/controlledModelSafety.test.ts` → **13 pass / 0 fail**（14.94s）
  - `verification/klingVideo45.test.ts` → **8 pass / 0 fail**（3.18s）
  - 运行后 `git status --porcelain` 仍为 220 行，未在仓库内产生任何新文件。
- 历史证据只**引用**、不改写：WP05 真实媒体验收（2026-12-17）、M1 真实 LLM 验收（2026-12-23）。两者都是**开发机**证据，不是干净机证据，也不代表最终内测安装包已验收。
- 未调用任何真实模型 API、未消耗任何费用、未使用任何真实 API Key（仓库内无凭据；本轮未读取正式模型目录数据库）。

### 1.4 状态取值与验证级别

状态只使用任务规定的 6 个值：`REAL_IMPLEMENTED`、`REAL_IMPLEMENTED_NOT_E2E_VERIFIED`、`PARTIALLY_IMPLEMENTED`、`MOCK_OR_SYNTHETIC_ONLY`、`NOT_IMPLEMENTED`、`BLOCKED`。

- `REAL_IMPLEMENTED`：真实适配器存在、链路完整，且有**真实服务**端到端证据（本报告仅用于 Chat，且明确是开发机证据，不是干净机/最终包验收）。
- `REAL_IMPLEMENTED_NOT_E2E_VERIFIED`：真实适配器与链路存在，但**没有真实服务端到端证据**（含“只验过部分 Profile”“只有协议层回环测试”）。**该状态不等于已验收通过。**
- `BLOCKED`：底层实现可能真实存在，但**当前受控内测构建下在请求发出前被策略阻止**（本报告用于 Kling Image / Video）。
- `MOCK_OR_SYNTHETIC_ONLY`：只有合成/回环实现。
- `NOT_IMPLEMENTED`：只有能力 ID 或枚举，没有实现。

---

## 2. 真实能力矩阵

### 2.0 总表

| # | 能力 | 当前状态 | 真实 Adapter | 执行通道 | 建议纳入首轮内测 |
| --- | --- | --- | --- | --- | --- |
| 1 | LLM Chat（对话） | `REAL_IMPLEMENTED` | `openaiCompletions` / `openaiResponses` / `anthropicMessages`（三协议，`executionKind: real`） | `/api/agent`、`/api/ai/generate`、Agent 运行时 | **建议：是**（三协议；仅 `openai-completions` 有开发机真实模型证据） |
| 2 | Vision（识图） | `REAL_IMPLEMENTED_NOT_E2E_VERIFIED` | 与 Chat 同一通道（无独立适配器、无独立门控） | Agent 对话图片附件/引用 → 协议图片内容块 | **建议：是，附条件**（先做能力声明一致性处理；无真实视觉模型实测证据） |
| 3 | Image（生图，Kling） | `BLOCKED` | `klingImage`（`executionKind: real`，4 个 Profile） | `/api/ai/media/generate` → `mediaTasks` → `localProviders` | **建议：是（完成最小工程后）** |
| 4 | Video（生视频，Kling） | `BLOCKED` | `klingVideo`（`executionKind: real`，6 个 Profile）；`klingVideoOmni`（已注册，无可执行目录定义） | 同上 | **建议：是（完成最小工程后）** |
| 5 | Image/Video（OpenAI/Anthropic 协议） | `MOCK_OR_SYNTHETIC_ONLY` | `loopbackImage` / `loopbackVideo`（`executionKind: synthetic`） | 同上（合成） | **建议：否**（不得作为真实能力开放） |
| 6 | Transcription（转写） | `NOT_IMPLEMENTED` | 无 | 无 | **建议：否**（且 UI 不应声明） |
| 7 | Audio 生成（补充核查） | `NOT_IMPLEMENTED` | 无（本机目录路径直接拒绝） | `/api/ai/media/generate` `mediaType: audio` → 拒绝 | **建议：否** |

### 2.1 LLM Chat（对话）

1. **当前状态**：`REAL_IMPLEMENTED`（开发机真实模型闭环通过；干净机与最终内测包未验；三协议中仅 `openai-completions` 有真实端点证据）。
2. **对应 Provider**：用户在“设置 → 模型”自建的连接（`connections`），协议为 `openai-completions` / `openai-responses` / `anthropic-messages`。无内置真实 Provider、无硬编码端点。
3. **模型/识别方式**：`models` 中声明了 `chat` 能力的条目；`projectChatV2`（`packages/modelCatalog/chat.ts:64`）只投影含 `chat` 且能解析到三协议真实适配器的模型；`remoteModelId` 为发给上游的真实模型 ID，本地 `id` 为稳定引用。
4. **实际 Adapter**：`aiApis[protocol]` = `@earendil-works/pi-ai` 的 `openAICompletionsApi` / `openAIResponsesApi` / `anthropicMessagesApi`（`apps/server/src/utils/ai/index.ts:90-94`）；`implementationKey` 为 `piAi.openaiCompletions` 等元数据，**没有独立的 eVideo 适配器文件**。
5. **调用链**：见 3.1（UI → `/api/agent` → `getAgentModelConfiguration` → `resolveLocalChatModel` → `createAgentModel` → `ModelRuntime` → `endpointFetch`）。
6. **Mock/Synthetic/Loopback 替代路径**：有。内置回环合成连接 `eVideoSyntheticLoopback`（`openai-completions`，`127.0.0.1:<随机端口>`）提供 `eVideoSyntheticChat`，回复固定文本（`desktop/src/syntheticLoopback.ts:38`）。`projectChatV2` 把它投影为 `executionKind: "synthetic"`；**创作入口的模型选择器会过滤掉 synthetic 模型**（`web/src/stores/settings.ts:296`），但仍留在模型目录里（可见于“默认模型”候选，带“· 本机”标记）。
7. **能力拦截或错误声明**：受控内测下 `chat` 是唯一被放行的真实能力（`controlledExecution.ts:22`），不构成拦截。合成对话被清除默认（`syntheticLoopback.ts:148-152`），不再作为正式入口默认。
8. **凭据**：连接级 API Key，DPAPI（`CryptProtectData`，`UI_FORBIDDEN`）加密后存 SQLite `keys` 列；`resolveLocalChatModel` 在进程内解密（`host.readSecret`），仅传给 SDK；缺失/无法解密分别返回 `CHAT_CREDENTIAL_MISSING` / `CHAT_CREDENTIAL_UNAVAILABLE`；目录快照只暴露 `credentialStatus`（`stored`/`unavailable`）。
9. **自动化测试覆盖**：`verification/m1RealChatAgent.test.ts`（6 例，确定性回环服务）、`verification/controlledModelSafety.test.ts`（第 5、6、12、13 例）、`toonflow/tests/realModelAcceptance04/chatV2.test.ts`（6 例）、`syntheticProtocols.test.ts`（5 例，三协议回环流式）。本轮实测 13/13、8/8 通过（见 1.3）。
10. **尚缺少的实施工作**：`openai-responses` / `anthropic-messages` 的真实端点实测；干净机与最终内测包的真实模型验收；真实模型的推理等级/上下文上限为硬编码默认值（`chat.ts:83` 回退 262144/32768，目录不持久化时可能不准）。
11. **建议纳入首轮内测**：**是**（已具备真实实现，是 `OD-03` 下的核心能力）。

### 2.2 Vision（识图）

1. **当前状态**：`REAL_IMPLEMENTED_NOT_E2E_VERIFIED`。
2. **对应 Provider**：与 Chat 相同的三个真实协议连接；模型是否真能识图取决于用户配置的上游模型，产品不做校验。
3. **模型/识别方式**：模型目录里可勾选 `vision` 能力（三协议都声明支持），但**执行侧不读取该声明**：`resolveLocalChatModel` 用 `capabilityId: "chat"` 过闸；`streamAi`（`utils/ai/index.ts:206`）与 `createAgentModel`（`agent/runtime/model.ts:42`）对每个对话模型都固定 `input: ["text","image"]`。
4. **实际 Adapter**：无独立 Vision 适配器；复用 Chat 的 pi-ai 三协议适配器，把图片转成协议图片内容块（`referenceContent`，`utils/ai/index.ts:129-150`：`image_url` / `input_image` / Anthropic `image` base64）。
5. **调用链**：见 3.2。入口是 Agent 对话的图片附件（`messageInput.vue:88` accept `image/*`）与 `@` 引用（`IMAGE`/`MASK` 提及）→ `agent/runtime/index.ts:280-345` 的 `onPayload` → `readAiReferences` → `referenceContent`。
6. **Mock/Synthetic/Loopback 替代路径**：有。`inspectLoopbackModels` 的“测试连接”对图片不做任何真实识别；内置合成对话只回固定文本（不解析图片）。没有“合成识图”的专门实现，也没有伪造的识图结果。
7. **能力拦截或错误声明**：**没有拦截**（`vision` 在 `controlledBetaRealCapabilities` 之外，但真实链路根本不传 `vision`）。**错误声明风险**：模型目录的 `vision` 勾选与“默认模型 → Vision”下拉都不影响行为——用户以为“不勾 vision 就不会发图”或“配了 Vision 默认模型才生效”都是错的。`controlledModelSafety.test.ts:324-333` 的“Vision 被拒绝”只是直接调用 `assertModelExecutionAllowed({capabilityId:"vision"})` 的单元断言，**不反映真实链路**。
8. **凭据**：同 Chat（连接级 DPAPI 密钥）。
9. **自动化测试覆盖**：只有“图片内容块构造”的协议层间接覆盖（`syntheticProtocols.test.ts`、`m1RealChatAgent.test.ts` 走文本）；**没有任何真实视觉模型、也没有附件→payload 的专项用例**。
10. **尚缺少的实施工作**：把 `vision` 声明与行为对齐（要么按声明门控/提示，要么明确“是否识图由模型自身决定”并在 UI 说明）；决定 `defaults.vision` 是消费还是移除；补一条带图片附件的回环/真实用例；真实视觉模型（开发机）实测。
11. **建议纳入首轮内测**：**建议是，但需附条件**：先做第 10 项的能力一致性处理，并在模型配置指南写明“识图能力取决于所选模型”；没有真实视觉模型实测前不得在界面宣称“已支持 Vision”。

### 2.3 Image（生图，Kling）

1. **当前状态**：`BLOCKED`（底层真实适配器已实现，2026-12-17 开发机真实调用通过 1 次；当前受控内测下在发请求前 403）。
2. **对应 Provider**：仅 `kling-video` 协议（Endpoint 固定 `https://api-beijing.klingai.com`，`protocolRegistryA1.ts:96-118`、`providerDrawer.vue:23-36` 不可覆盖）。无其他真实图片 Provider。
3. **模型/识别方式**：内置 Kling 目录 4 个图片模型（`klingCatalog.ts`）：`klingImage4`（`kling-image-4.0` / 远端 `kling-4.0`，Path `/image-generation/kling-4.0`）、`klingImage3`（`kling-v3`，`/image-generation/kling-3.0`）、`klingImage3Omni`（`kling-v3-omni`，`/image-generation/kling-3.0-omni`）、`klingImageO1`（`kling-image-o1`，`/image-generation/kling-image-o1`）。模型必须带 `profile` 才能解析适配器（`resolveAdapter` 的 `profileRequired`）。
4. **实际 Adapter**：`klingImage` → `localProviders.createAdapter().generateImage`（`apps/server/src/utils/media/localProviders.ts:777`）。**只有 `klingImage4` 有真实服务证据。**
5. **调用链**：见 3.3。
6. **Mock/Synthetic/Loopback 替代路径**：有两条。(a) 非 Kling 协议勾选 `image` → `loopbackImage` 合成（`syntheticMedia.ts` 生成纯色渐变 PNG）；(b) 内置 `eVideoSyntheticLoopback/eVideoSyntheticImage` 合成图片模型，并被 `seedSyntheticLoopbackCatalog` 设为**图片默认模型**（`syntheticLoopback.ts:129-144`）。
7. **能力拦截或错误声明**：拦截点 `localProviders.ts:841`（`resolveLocalMediaProvider` 内 `assertModelExecutionAllowed`）、`localProviders.ts:871`（`assertLocalMediaExecutionAllowed`，任务入口）、`generation.ts:320`（多租户网关分支）；文案 `modelExecutionBlockedMediaMessage`（`controlledExecution.ts:14`）。UI 额外把 Kling 的“测试连接”“任务测试”按钮禁用（`catalogPanel.vue:70,74`）。**能力声明问题**：非 Kling 协议的 `image` 能力仍可在模型编辑器勾选，但落成合成适配器（见 2.5）。
8. **凭据**：`host.readSecret(connection.id)` 取 DPAPI 明文 → `Authorization: Bearer <key>` 仅用于 `requestKling`；报错信息经 `redactKlingSecret` 抹掉密钥与 `Bearer`；`retries` 强制为 0（`catalog.ts:139`、`catalogV2.ts:237`）。
9. **自动化测试覆盖**：`controlledModelSafety.test.ts` 第 8、9 例验证“真实图片请求与连接测试被拒且不发请求”；`klingVideo45.test.ts` 覆盖视频 4.5 请求构造/校验/恢复/下载（图片仅经 `buildImageContents/Settings` 的间接覆盖）；`modelCatalogA1.test.ts` 第 12 例“按 protocol+capability+profile 解析 Kling”。**无 `klingImage` 的请求构造与轮询单测**。
10. **尚缺少的实施工作**：`RR-05` 策略放行；`testLocalMediaProvider` 断言放行（当前以 `capabilityId:"video"` 断言，见 2.4）；其余 3 个图片 Profile 的真实实测或明确标注；`WP05-REAL-01` 修复；`kling-video` 固定域名/路径与结果域名白名单的真实回归。
11. **建议纳入首轮内测**：**建议是（完成最小工程后）**，但首轮只应承诺已实测的 Profile，或对全部 Profile 标注“未实测”。

### 2.4 Video（生视频，Kling）

1. **当前状态**：`BLOCKED`（底层真实适配器已实现；2026-12-17 开发机 `klingVideo45Preview` 真实调用通过 1 次；当前被 403）。
2. **对应 Provider**：同 2.3，仅 `kling-video` 协议。
3. **模型/识别方式**：内置 Kling 目录 6 个视频模型：`klingVideo45Preview`（`kling-video-4.5-preview` / 远端 `kling-4.5-preview`，text `/text-to-video/kling-4.5-preview`、image `/image-to-video/kling-4.5-preview`）、`klingVideo4`（`kling-4.0`）、`klingVideo4Flash`（`kling-4.0-flash`）、`klingVideo3`（`kling-v3`）、`klingVideo3Omni`（`kling-v3-omni`，`/omni-video/kling-3.0-omni`）、`klingVideoO1`（`kling-video-o1`，`/omni-video/kling-o1`）。另有 `klingVideoOmni` Profile 被注册但**无目录定义**（见 6.3）。
4. **实际 Adapter**：`klingVideo` → `createAdapter().generateVideo`（`localProviders.ts:798`），内部 `buildVideoRequest` 按远端模型与素材自动选 `text`/`image`/`omni` 入口；`klingVideoOmni` → 同一工厂，但 `klingDefinition()` 找不到目录条目，执行即失败。
5. **调用链**：见 3.4。
6. **Mock/Synthetic/Loopback 替代路径**：同 2.3；`eVideoSyntheticLoopback/eVideoSyntheticVideo` 被设为**视频默认模型**；合成视频优先用本机 FFmpeg 生成 320×180 纯色短片，无 FFmpeg 时回退 24 字节占位 MP4（`syntheticMedia.ts:8-30`）。
7. **能力拦截或错误声明**：同 2.3 的 4 个拦截点；`testLocalMediaProvider`（`localProviders.ts:917-922`）用 `{executionKind:"real", capabilityId:"video"}` 断言——**即使将来只放行 `image`，Kling 连接测试仍会被拒**。错误声明：`klingVideoOmni` 已注册适配器但不可执行。
8. **凭据**：同 2.3。另有 `activeKlingTasks` 单连接单任务互斥（`localProviders.ts:719-723`）、`mediaTasks` 同 Provider 未结束任务互斥（`tasks.ts:523-527`）。
9. **自动化测试覆盖**：`klingVideo45.test.ts` 8 例（Profile 投影、Text/Image 请求结构、参数拒绝、首帧校验、unknown 恢复只查询不重提、提交响应丢失保留 `external_task_id`、结果下载域名/公网校验）；`controlledModelSafety.test.ts` 第 7、8、11、12 例（计划步骤被拒、恢复不重提、V1 迁移不绕过）。
10. **尚缺少的实施工作**：同 2.3；另需 `klingVideoOmni` 二选一（补目录定义或移除注册）；`klingVideo4/4Flash/3/3Omni/O1` 的真实实测。
11. **建议纳入首轮内测**：**建议是（完成最小工程后）**，同上“只承诺已实测 Profile”。

### 2.5 Image / Video（OpenAI / Anthropic 协议）——合成回环

1. **当前状态**：`MOCK_OR_SYNTHETIC_ONLY`。
2. **对应 Provider**：`openai-completions`、`openai-responses`、`anthropic-messages` 三类连接。
3. **模型/识别方式**：模型编辑器对这三类协议提供 `image`/`video` 勾选（`allowedCapabilities` 取协议声明的能力，`protocolRegistryA1.ts:85,96,107` 都含 `image`/`video`）；勾选后 `profileForCapability`（`catalogOperations.ts:478`）强制赋 `loopbackImage` / `loopbackVideo`。
4. **实际 Adapter**：`loopbackImage` / `loopbackVideo`（`implementationKey: loopback.image / loopback.video`，`executionKind: "synthetic"`，`buildScopes: ["development","test"]`；受控内测下由 `protocolRegistryA1.ts:307` 的 synthetic 例外在 `production` 作用域放行）。实现是 `createSyntheticMediaAdapter`（`apps/server/src/utils/media/syntheticMedia.ts:73`）：PNG 为纯色渐变，视频为纯色短片/占位 MP4。
5. **调用链**：同 3.3，只是 `execution.adapterId` 命中 `syntheticMediaAdapters` 后走 `createSyntheticMediaAdapter`（`localProviders.ts:847-853`），`kling: false`。
6. **Mock/Synthetic/Loopback 替代路径**：**本身就是替代路径**（无任何真实图片/视频协议实现，如 OpenAI Images API 未接入）。
7. **能力拦截或错误声明**：受控内测下 `executionKind: "synthetic"` 一律放行（`controlledExecution.ts:67`），因此**合成图片/视频在受控内测中是可执行的**，并被设为默认。**错误声明**：模型目录列表的“能力”列只显示“生图/生视频”徽标，不区分真实/合成（`catalogPanel.vue:140-141`）；`/api/ai/media/models` 返回的 `MediaModel` **不含 `executionKind`/`adapterId`**（`localProviders.ts:880-882` 只回 `mediaModel`），Agent 的 `listMediaModels` 因此也无法区分真实与合成——只能靠 `providerId === eVideoSyntheticLoopback` 或名字判断。
8. **凭据**：合成连接持有一个占位“密钥” `evideo-local-synthetic`（`syntheticLoopback.ts:13`），仅用于满足凭据状态投影，不外发。
9. **自动化测试覆盖**：`controlledModelSafety.test.ts` 第 3、4 例（默认可执行图片/视频合成）；`modelCatalogA1.test.ts` 第 13 例（loopback 只在非 production 注册并标注 synthetic）；`modelCatalogV2.test.ts` 第 2 例。
10. **尚缺少的实施工作**：若不打算支持非 Kling 的真实图片/视频，应在模型编辑器禁用这三类协议的 `image`/`video` 勾选，或在能力徽标与 `listMediaModels` 中明确标注“本机合成”；否则用户会误以为给 OpenAI 连接加“生图”就是真实生图（`OD-03` 的“不得虚构能力”）。
11. **建议纳入首轮内测**：**否**（不得作为真实能力开放；合成仅作为内部工程测试能力保留，符合 `RR-30` 的清理口径）。

### 2.6 Transcription（转写）

1. **当前状态**：`NOT_IMPLEMENTED`。
2. **对应 Provider**：无。任何协议都不声明 `transcription`（`protocolRegistryA1.ts:85,96,107,118`），`validateCatalogV2`（`catalogV2.ts:480-482`）会以“Model capability is not supported by the Connection protocol”拒绝声明它。
3. **模型/识别方式**：无。只有能力 ID：`capabilityIds`（`protocolRegistryA1.ts:9`）、`capabilitySettingsVersions.transcription`（`catalogV2.ts:34`）、旧目录模板 `catalog.ts:5`、任务模型快照枚举 `tasks.ts:45`、UI 文案（`catalogPanel.vue:285,364`、`modelEditorDrawer.vue:321,330`）。
4. **实际 Adapter**：**无**。`adapterRegistrations`（`protocolRegistryA1.ts:123-253`）没有任何 `transcription` 条目；`resolveAdapter` 对任意协议返回 `unsupportedCapability`。
5. **调用链**：**不存在**。`generation.ts:320` 仅把 `mediaType === "audio"` 映射成 `capabilityId: "transcription"` 用于断言（多租户网关分支），`mediaType: "audio"` 在本机目录路径下被直接拒绝（`generation.ts:327` → “本机内测只允许执行已注册的静态媒体适配器”）。
6. **Mock/Synthetic/Loopback 替代路径**：无（也没有合成转写）。
7. **能力拦截或错误声明**：**存在“错误的能力声明”**——UI 的“默认模型”页固定渲染 Transcription 角色（`catalogPanel.vue:285` 的 `rolePresentation` + `capabilityOptions`），候选项永远为空（“没有可执行的匹配模型”）；能力筛选器也提供“转写”。这属于把未实现能力展示为可用能力。
8. **凭据**：无。
9. **自动化测试覆盖**：仅 `controlledModelSafety.test.ts:327` 的单元断言（`assertModelExecutionAllowed({capabilityId:"transcription"})` 抛错），**没有任何转写链路测试**。
10. **尚缺少的实施工作**：二选一——(a) 补齐真实转写适配器（新协议/新适配器，超出本轮授权，需另行批准）；(b) 从 UI 能力列表、默认模型角色、`capabilityIds`/`capabilitySettingsVersions`/`catalog.ts` 等声明面移除或明确标注“未支持”。**不得通过改文案宣布开放。**
11. **建议纳入首轮内测**：**否**（不具备开放条件）。

### 2.7 Audio 生成（补充核查，不属于五种能力枚举）

1. **当前状态**：`NOT_IMPLEMENTED`。
2. **对应 Provider**：无（本机目录路径）。
3. **模型/识别方式**：`/api/ai/media/generate` 接受 `mediaType: "audio"`（`routes/ai/media/generate.ts:11`），但目录中没有 audio 能力/模型。
4. **实际 Adapter**：无；`resolveLocalMediaProvider` 对 audio 直接 `return undefined`（`localProviders.ts:838`）。
5. **调用链**：路由 → `mediaTasks.start` / `generateMedia` → `configuredProvider` → 无本地适配器 → `getLocalModelCatalogHost()` 存在 → `invalid("本机内测只允许执行已注册的静态媒体适配器")`（`generation.ts:327`）。
6. **Mock/Synthetic/Loopback 替代路径**：无。
7. **能力拦截或错误声明**：无拦截（本来就没有实现）；`generation.ts:320` 的 `transcription` 断言对 audio 才会触发。
8. **凭据**：无。
9. **自动化测试覆盖**：无。
10. **尚缺少的实施工作**：无（不在本轮范围）。
11. **建议纳入首轮内测**：**否**。

### 2.8 模型配置操作（`OD-02` 明确属于本轮正式测试范围）

| 操作 | 当前状态 | 真实实现 | 说明 |
| --- | --- | --- | --- |
| 添加/编辑 Provider 连接 | `REAL_IMPLEMENTED` | `catalogOperations.saveConnection` + `modelCatalogStore.save` + DPAPI | 4 种协议；Kling Endpoint 固定不可改；协议不可变；改端点会清空旧密钥 |
| 配置 API Key（保存/替换/清除） | `REAL_IMPLEMENTED` | `credentialAction: preserve/replace/clear`；`protect()` → SQLite `keys` | 密钥从不进入目录 JSON、快照、日志或错误信息 |
| 重启后恢复配置 | `REAL_IMPLEMENTED` | SQLite（WAL）+ ACL 校验 + `canOpen` 检测 `credentialStatus` | 迁移 v1→v2 先备份；`credentialStatus: unavailable` 时对话模型不可选 |
| 手动添加模型、配置能力 | `REAL_IMPLEMENTED` | `validateModelEditorInputs` / `normalizeModels` / `validateCatalogV2` | 但 `image`/`video` 能力在非 Kling 协议下强制落 `loopback*`（见 2.5）；Kling 连接只能从内置目录选（能力勾选框禁用） |
| 测试连接（OpenAI/Anthropic 协议） | `MOCK_OR_SYNTHETIC_ONLY` | `desktop/src/modelCatalogLoopback.ts:48` 临时回环服务 | **不访问真实服务**；界面如实显示“配置检查通过，未连接真实服务”/“未验证” |
| 测试连接（Kling） | `BLOCKED` | `testLocalMediaProvider` 真实 `GET /tasks?external_task_ids=evideo-connection-probe` | 受控内测下被 `localProviders.ts:918` 的 `assertModelExecutionAllowed({capabilityId:"video"})` 403；UI 按钮禁用 |
| 发现模型（OpenAI/Anthropic 协议） | `MOCK_OR_SYNTHETIC_ONLY` | `inspectLoopbackModels("discover")` 返回 `demo-<api>` | 真实发现实现 `fetchProviderModels`（`utils/ai/models.ts`）只挂在旧“文本模型”面板（内部测试构建不可达） |
| 发现模型（Kling） | `REAL_IMPLEMENTED` | `modelCatalogBridge.ts:137-144` 返回 `klingReadyCatalogModels()`（内置静态目录，不联网） | 10 个 ready 模型（4 图 + 6 视频） |
| 设为默认模型 | `REAL_IMPLEMENTED` | `catalogOperations.setDefaultModel` + `isDefaultReferenceEligible` | 只有 `defaults.chat` 被消费（`chat.ts:106`）；`vision/image/video/transcription` 默认值仅存储与展示 |

---

## 3. 每种能力的调用链路

### 3.1 LLM Chat

```text
[UI] 设置 → 模型（settings/index.vue:119 localPanels.modelCatalog）
  → catalogPanel.vue → providerDrawer.vue（保存连接 / API Key）
  → window.evideoModelCatalog.request("save", …)（modelCatalogBridge.ts:59-80 预加载脚本，token 校验）
  → modelCatalogBridge.ts:83 setModelExecutionMode("controlledBeta") → openModelCatalog(..., { buildScope: "production" })
  → modelCatalogStore.save → applyCatalogChange(saveConnection) → credentialProtection.protect(secret) → SQLite

[对话] studio draftComposer / projectChat
  → POST /api/agent（routes/agent.ts:62 getAgentModelConfiguration 预校验）
  → agent/runtime/index.ts:138 createAgentModel(providerId, modelId)
  → agent/runtime/model.ts:8 getAgentModelConfiguration → utils/ai/index.ts:26 getConfiguredModel
      └─ getLocalModelCatalogHost() 存在 → chatV2.ts:66 resolveLocalChatModel
           ├─ projectChatV2(snapshot) → 模型必须含 chat 且 adapterId ∈ {openaiCompletions, openaiResponses, anthropicMessages}
           ├─ 凭据检查（missing / unavailable → 409）
           ├─ createExecutionSnapshot(capabilityId: "chat", buildScope: "production") → adapterId + executionKind
           ├─ chatV2.ts:96 assertModelExecutionAllowed({executionKind, capabilityId:"chat", …})  ← 受控内测唯一放行的真实能力
           └─ host.readSecret(providerId)（DPAPI 解密，仅内存）→ provider{apiUrl, apiKey, headers, protocol}
  → ModelRuntime.create → registerProvider({api, baseUrl, headers 转义, models:[{input:["text","image"]}]})
  → setRuntimeApiKey(providerId, apiKey) 或 registerNativeProvider（无密钥仅自定义头时）
  → 请求：agent/runtime/requests.ts:113 modelFetch = endpointFetch（"modelReference" in configured）
  → pi-ai streamSimple（aiApis[protocol]）→ endpointFetch → undici
       └─ endpointPolicy.ts：协议/凭据/端口检查 + DNS 解析分类（公网或回环，禁止私网/混合）+ IP 固定 + redirect:"error"
  → 响应：SSE 文本/推理增量；usage；错误映射；中止/超时（connection.config.timeout）
```

### 3.2 Vision

```text
[UI] agent/conversation/messageInput.vue:42,88（accept image/*,video/*,文档）
    或 @ 引用（mention dataType IMAGE / MASK）
  → POST /api/agent（同 3.1 的模型解析与放行：capabilityId 始终是 "chat"）
  → agent/runtime/index.ts:280-345 session.agent.onPayload
       ├─ 收集历史里的 toonflowAttachments / toonflowUserMessage 的图片、视频与 IMAGE/MASK 提及
       ├─ readAgentImage / readAiReferences(cwd, [media], signal, provider) → base64 data URL
       └─ referenceContent(protocol, …) 按协议生成内容块：
            openai-completions → { type:"image_url", image_url:{ url } }
            openai-responses  → { type:"input_image", image_url, detail:"auto" }
            anthropic-messages → { type:"image", source:{ type:"base64", media_type, data } }
  → 同一 streamSimple → endpointFetch → 真实 Provider
  （不读取模型的 vision 能力声明；也不存在 vision 专属路由/适配器/设置）
```

### 3.3 Image（Kling）

```text
[入口 A 受控测试面板] settings/panels/modelCatalog/klingTestPanel.vue:398 POST /api/ai/media/generate
    （受控内测下“任务测试”按钮被禁用：catalogPanel.vue:74）
[入口 B Agent 计划] agent/tools/creative.ts:201 mediaTasks.start(cwd, taskId, "image", step.request, {}, actor)
    （计划须先经用户确认；工具白名单 creativePolicy.ts）
[入口 C 画布节点] packages/nodeScaffold/src/nodeAi.ts:409（旧画布面板，受节点工具权限约束）

→ routes/ai/media/generate.ts:23 u.mediaTasks.start（有 taskId 时）或 :44 u.mediaGeneration.generateMedia
→ generation.ts:369 generateMedia
     ├─ :378 requireServerProtectedOperation("media.generate")     ← U4 授权边界（独立于能力闸门）
     ├─ requireGenerationMode(task)（多租户路由约束）
     └─ executeMedia → configuredProvider（generation.ts:316）
          └─ resolveLocalMediaProvider（localProviders.ts:835）
               ├─ localProvider(request, "image")：createExecutionSnapshot(capabilityId "image", production)
               │     → resolveAdapter → adapterId "klingImage"，executionKind "real"
               ├─ :841 assertModelExecutionAllowed({real, capabilityId:"image", …})   ← 当前在此 403（受控内测）
               ├─ host.readSecret(connection.id)（DPAPI）→ apiKey
               └─ createAdapter(...)（localProviders.ts:702）
                    ├─ klingDefinition(execution)：profile → klingCatalogModelByProfile（status 必须 ready）
                    ├─ generateImage（:777）：buildImageContents（prompt + refer_image）+ buildImageSettings（result_type/n/series_amount/resolution/aspect_ratio）+ options{external_task_id, watermark_info}
                    └─ submitTask（:716）
                         ├─ activeKlingTasks 互斥（同连接仅一个在途任务）
                         ├─ saveCheckpoint(phase "submitting", externalTaskId = taskId)
                         ├─ POST {endpoint}/image-generation/kling-4.0  （Authorization: Bearer，redirect:"error"，AbortSignal.timeout(timeout)）
                         ├─ 响应 code !== 0 或非 2xx → MEDIA_TASK_FAILED / MEDIA_TASK_UNKNOWN（5xx/网络/超时，保留 external_task_id，不自动重提）
                         └─ pollTask（:623）：每 3s GET /tasks?external_task_ids=… 或 task_ids=…，上限 45 分钟
                              submitted/processing → 继续；failed → MEDIA_TASK_FAILED；succeeded → outputAssets
→ outputAssets：过滤 outputs[type==image]，assertKlingResultUrl（https、无凭据、端口 443、域名 klingai.com/kechuangai.com）
→ generation.ts assetBytes → downloadKlingAsset：assertPublicKlingTarget（DNS 解析须全为公网）、固定 IP + servername 直连、拒绝 3xx、100 MB 上限
→ 落盘：resolveWorkspacePath(directory, outputDirectory) + lockWorkspaceFiles → assets/generated/image<taskid><index>.png
     （checkpoint.files 记录 path/mimeType/sha256，恢复时校验哈希）
→ mediaTasks.execute 持久化状态与结果；creative step 记录 artifacts；adoptMedia 写入 project.json 的 outputAssetIds
```

### 3.4 Video（Kling）

与 3.3 相同，差异点：

- `generateVideo`（`localProviders.ts:798`）：先 `promptWithinLimit`（按英文/非英文字符数加权，逐模型上限），再 `buildVideoRequest`。
- 入口选择（`localProviders.ts:525-548`）：`remoteModelId === "kling-video-omni-4.0"` → `omni`；无伴生素材 → `text`；只有首/尾帧 → `image`；有参考图/参考视频/待编辑视频 → `omni`；没有对应入口时退回 `omni`。
- `klingVideo45Preview` 走独立分支 `buildVideo45Request`（`localProviders.ts:482`）：只支持 `director` 提示词模式、`prompt_mode:"director"`、仅 text/image 两个入口、不接受参考图/视频/音频/多镜头/动态范围、首帧可 base64（≤30 MB、JPEG/PNG、≥300px、宽高比 2:5–5:2）。
- `buildSettings`：resolution/duration/aspect_ratio/audio/dynamic_range/multi_shot 逐项按 Profile 约束校验；`image` 模式删除 `aspect_ratio`。
- 结果：`outputAssets` 过滤 `outputs[type==video]`，落盘 `assets/generated/video<taskid><index>.mp4`。
- Agent 计划里 `generateVideo` 可带 `firstFrameFromStep`/`lastFrameFromStep`，由 `creative.ts:205-211` 解析为前序图片步骤的 artifact。

### 3.5 受控内测下的阻断点（当前实际行为）

| 序 | 位置 | 断言 | 影响 |
| --- | --- | --- | --- |
| 1 | `apps/server/src/utils/media/localProviders.ts:841` | `resolveLocalMediaProvider` → `assertModelExecutionAllowed(execution)` | 真实 Kling 图片/视频生成被 403（`MODEL_EXECUTION_BLOCKED_CONTROLLED_BETA`），合成仍放行 |
| 2 | `localProviders.ts:871` | `assertLocalMediaExecutionAllowed`（任务开始/恢复前，`tasks.ts:467`、`tasks.ts:518` 调用） | 任务入口与恢复同样被拒，不会提交也不会轮询 |
| 3 | `localProviders.ts:918` | `testLocalMediaProvider` → `assertModelExecutionAllowed({executionKind:"real", capabilityId:"video"})` | Kling 真实连接测试被拒（即使只放行 image 也仍被拒） |
| 4 | `apps/server/src/utils/media/generation.ts:320` | 多租户 `modelGateway` 分支 → `assertModelExecutionAllowed({real, capabilityId: mediaType==="audio" ? "transcription" : mediaType})` | 多租户模型路由在受控内测被拒（代码注释：“受控内测只开放真实对话模型”） |
| 5 | `packages/modelCatalog/protocolRegistryA1.ts:307` | `resolveAdapter` 在 `controlledBeta` 下额外放行 `executionKind === "synthetic"` 的注册（即使 `buildScope: "production"`） | 合成图片/视频在桌面内测构建中可解析、可执行、被设为默认 |

说明：`createExecutionSnapshot` 只做解析，不做执行断言；因此“模型能被设为默认”与“执行被阻止”可以同时成立（Kling 现在正是如此）。

### 3.6 模型配置链路（发现 / 测试 / 保存 / 重启恢复）

```text
providerDrawer.vue:324 inspect("test"|"discover")
  → catalogPreview.ts:128 inspectCatalog → window.evideoModelCatalog.request(action, {connection, secret})
  → modelCatalogBridge.ts:131
       ├─ protocolId === "kling-video"
       │     discover → klingReadyCatalogModels() 静态目录（不联网）
       │     test     → testLocalMediaProvider(...) 真实 GET /tasks 探测 → 受控内测被 403（见 3.5 第 3 点）
       └─ 其他协议 → inspectLoopbackModels(action, protocolId) 本机 127.0.0.1 临时服务
             discover → 返回 demo-<api>（能力 chat+vision+image(loopback)+video(loopback)）
             test     → 校验本机流式回包等于固定样例 "eVideo 本机模拟连接正常。"
  → 结果在界面标注 source：synthetic → “配置检查通过，未连接真实服务”；real → “可用”

保存：catalogPanel.change → saveCatalog(change) → bridge "save" → modelCatalogStore.save
  → applyCatalogChange → validateCatalogV2（含 buildScope 下的默认项可执行性校验）→ SQLite 原子写入（revision 冲突检测）
重启：openModelCatalog → 目录安全校验（ACL helper）→ schema 检查/迁移（v1→v2 先备份）→ readCatalogV2
  → readSnapshot 对每个连接做 canOpen(cipher) → credentialStatus stored / unavailable
```

---

## 4. Provider 与模型支持范围

### 4.1 协议 × 能力 × 适配器（`protocolRegistryA1.ts:76-262`）

| 协议 | 声明的能力 | 真实适配器（`executionKind: real`） | 合成适配器（`executionKind: synthetic`） | 凭据 | 测试策略 | 端点约束 |
| --- | --- | --- | --- | --- | --- | --- |
| `openai-completions` | chat, vision, image, video | `openaiCompletions`（chat、vision） | `loopbackImage`、`loopbackVideo` | 必需 | `syntheticLoopback` | https 任意；http 仅 127.0.0.1/localhost/::1；自动补 `/v1/chat/completions` |
| `openai-responses` | chat, vision, image, video | `openaiResponses`（chat、vision） | 同上 | 必需 | `syntheticLoopback` | 同上，`/v1/responses` |
| `anthropic-messages` | chat, vision, image, video | `anthropicMessages`（chat、vision） | 同上 | 必需 | `syntheticLoopback` | 同上，`/v1/messages` |
| `kling-video` | image, video | `klingImage`、`klingVideo`、`klingVideoOmni` | 无 | 必需 | `credentialCheck` | 仅 `https://api-beijing.klingai.com`（根路径，路径固定为协议 route） |

要点：

- 协议声明的 `capabilities` 里有 `image`/`video`，**不等于**有真实图片/视频实现——OpenAI/Anthropic 的 image/video 只有 loopback 合成。
- `vision` 有适配器注册但没有独立执行路径（见 2.2）。
- `transcription` 不在任何协议的 `capabilities` 里。

### 4.2 Kling 内置模型目录（`packages/modelCatalog/klingCatalog.ts`，全部 `status: "ready"`）

| Profile | 本地模型 ID | 远端 Model ID | 能力 | 任务入口（Path） | 真实服务实测 |
| --- | --- | --- | --- | --- | --- |
| `klingImage4` | `kling-image-4.0` | `kling-4.0` | image | `/image-generation/kling-4.0` | **已实测（2026-12-17，开发机）** |
| `klingImage3` | `kling-image-3.0` | `kling-v3` | image | `/image-generation/kling-3.0` | 未实测 |
| `klingImage3Omni` | `kling-image-3.0-omni` | `kling-v3-omni` | image | `/image-generation/kling-3.0-omni` | 未实测 |
| `klingImageO1` | `kling-image-o1` | `kling-image-o1` | image | `/image-generation/kling-image-o1` | 未实测 |
| `klingVideo45Preview` | `kling-video-4.5-preview` | `kling-4.5-preview` | video | `/text-to-video/kling-4.5-preview`、`/image-to-video/kling-4.5-preview` | **已实测（2026-12-17，开发机）** |
| `klingVideo4` | `kling-video-4.0` | `kling-4.0` | video | `/text-to-video/kling-4.0`、`/image-to-video/kling-4.0`、`/omni-video/kling-4.0` | 未实测 |
| `klingVideo4Flash` | `kling-video-4.0-flash` | `kling-4.0-flash` | video | `/text-to-video/…`、`/image-to-video/…`、`/omni-video/kling-4.0-flash` | 未实测 |
| `klingVideo3` | `kling-video-3.0` | `kling-v3` | video | `/text-to-video/kling-3.0`、`/image-to-video/kling-3.0` | 未实测 |
| `klingVideo3Omni` | `kling-video-3.0-omni` | `kling-v3-omni` | video | `/omni-video/kling-3.0-omni` | 未实测 |
| `klingVideoO1` | `kling-video-o1` | `kling-video-o1` | video | `/omni-video/kling-o1` | 未实测 |
| `klingVideoOmni` | ——（无目录条目） | —— | video | —— | **不可执行**：`klingDefinition()` 抛“该 Kling 模型尚未适配” |

### 4.3 合成（loopback）媒体 Profile（`packages/modelCatalog/media.ts:32-33`）

| Profile | 类型 | 模式 | 尺寸/比例 | 说明 |
| --- | --- | --- | --- | --- |
| `loopbackImage` | image | text / singleImage / multiReference | 1K、2K；1:1、16:9、9:16 | 输出纯色渐变 PNG（`syntheticPng`） |
| `loopbackVideo` | video | text / singleImage / endFrameOptional / startEndRequired / 混合引用 | 4–6s、720p/1080p（1080p 仅 4s）；`motion` 参数 | 优先本机 FFmpeg 纯色短片，否则 24 字节占位 MP4 |

### 4.4 明确不支持（不得宣传）

- 任何协议的 Transcription / 语音转写；
- OpenAI/Anthropic 协议的真实图片、真实视频（无 Images API、无 Sora/Veo 等适配器）；
- 音频（TTS/音乐）生成；
- 除 Kling 官方北京域名外的任何媒体 Provider（`canonicalEffectiveEndpoint` 硬编码）。

---

## 5. Mock / Synthetic / Loopback 遗留清单（只记录，不清理）

| 位置 | 内容 | 用户可见性 | 影响/备注 |
| --- | --- | --- | --- |
| `packages/modelCatalog/catalog.ts:64-70` | `simulatedModels()`：`demo-<api>`（名称“模拟 Chat Completions / Responses / Messages”，能力 chat+vision）、`demo-image`“模拟图片”、`demo-video`“模拟视频”（loopback 适配器） | 经“发现模型”进入草稿列表（非 Kling 协议） | `RR-30` 清理对象；当前发现模型仍返回它 |
| `packages/modelCatalog/catalog.ts:72-78` | `modelOptions()` 的媒体过滤只认 `loopback-*` 与 `kling-video-omni` | 间接 | v1 遗留路径（V2 目录不用它） |
| `apps/desktop/src/modelCatalogLoopback.ts:48-97` | `inspectLoopbackModels`：本机临时服务 + 固定样例 `eVideo 本机模拟连接正常。` + `demo-${api}` | 是（“测试连接”“发现模型”结果） | 界面已标注“未连接真实服务”，但功能名仍叫“测试连接” |
| `apps/desktop/src/syntheticLoopback.ts:10,40,101-155` | 内置连接 `eVideoSyntheticLoopback`（名“eVideo 本机合成模型”）、`eVideoSyntheticChat/Image/Video`、占位密钥 `evideo-local-synthetic`、`seedSyntheticLoopbackCatalog` 设为 image/video 默认 | 是（模型目录、默认模型页带“· 本机”） | 合成对话默认会被清除；合成图片/视频默认**保留** |
| `apps/desktop/src/modelCatalogBridge.ts:83-98` | 每次打开模型目录都 `setModelExecutionMode("controlledBeta")` + `seedSyntheticLoopbackCatalog` | 间接 | 受控内测宿主默认行为 |
| `apps/server/src/utils/media/syntheticMedia.ts:8-98` | 纯色 PNG / FFmpeg 纯色短片 / 24 字节占位 MP4 | 是（生成结果） | 合成产物与真实产物同目录、同命名规则 |
| `apps/web/src/components/settings/panels/modelCatalog/catalogPreview.ts:140` | 无桌面桥时的浏览器预览 `demo-${protocolId}`、“配置预览 · …” | 仅浏览器预览 | 桌面内测不触发 |
| `apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue:24` | 横幅“当前内测仅开放真实对话模型；真实图片和视频生成尚未开放…” | 是（模型设置页顶部） | `RR-05` 文案修订对象；**无条件渲染**，不随策略变化 |
| `catalogPanel.vue:70,74` | Kling“测试连接”“任务测试”按钮在 `controlledBeta` 下禁用，title“当前内测版本尚未开放真实视频生成” | 是 | `RR-05` |
| `apps/web/src/components/agent/creativePlanCard.vue:25,248,416` | “本计划有 N 个图片/视频步骤使用外部模型。当前内测版本尚未开放…”；“本机合成模型（不联网）”/“外部模型服务” | 是 | `RR-05` |
| `apps/web/src/components/modelPopover.vue:101,108` | 徽标“真实 AI”/“本机合成”；提示“当前使用本机合成模型…” | 是 | 保留（区分真实/合成） |
| `apps/web/src/stores/settings.ts:296` | 创作入口模型选择器过滤 `executionKind === "synthetic"` | 间接 | 合成对话不可选，但仍在目录与默认模型候选中 |
| `packages/i18n/src/locales/zhCn.json:566-567,2569-2574,…` | “测试模型”“测试模型 {0}”“模拟平台”“模拟用户”“模拟角色”“模拟会话过期”等键 | 部分是（旧面板） | `RR-30` 清理对象 |
| `apps/web/src/components/settings/panels/mediaModel/*`、`languageModel/*` | 旧媒体/文本模型面板（含“测试模型”“模拟平台”） | 内部测试构建不可达（`settings/index.vue:113-119` 只列 5 个本地面板） | 仍会被打包 |
| `packages/modelCatalog/catalogV2.ts:30-35`、`protocolRegistryA1.ts:9` | `transcription` 能力 ID、`capabilitySettingsVersions.transcription = 1` | 间接（“默认模型 → Transcription”角色） | 声明面遗留，见 2.6 |
| `packages/modelCatalog/klingCatalog.ts:19,61` + `protocolRegistryA1.ts:173-180` | `klingVideoOmni` Profile 与适配器注册 | 间接（V1 迁移模型会落入） | 无目录定义，执行失败 |
| `verification/evidence/wp05-real-media-acceptance-20261217/**` | 真实媒体验收证据（含合成 Chat 夹具 `syntheticMediaAgentServer.ts`） | 否（证据区） | 保留，不改写 |

---

## 6. 能力拦截及错误声明清单

### 6.1 受控内测策略（全局闸门）

`packages/modelCatalog/controlledExecution.ts`：

- `:22` `controlledBetaRealCapabilities = ["chat"]` —— 唯一按能力放行的真实能力白名单。
- `:59-72` `isControlledBetaModelExecutionAllowed`：非受控模式一律放行；`executionKind === "synthetic"` 一律放行；`capabilityId` 在白名单内放行；内置回环连接 `eVideoSyntheticLoopback`（`openai-completions` + 回环端点）放行；其余拒绝。
- `:74-87` `assertModelExecutionAllowed`：拒绝时抛 `{ code: "MODEL_EXECUTION_BLOCKED_CONTROLLED_BETA", status: 403 }`，文案区分媒体（`:14`）与其他能力（`:15`）。
- 模式设置点：`apps/desktop/src/index.ts:91`（Windows x64 且 `windowsInternalAlpha` 时启动即 `controlledBeta`）、`apps/desktop/src/modelCatalogBridge.ts:83`、`apps/web/src/main.ts:25`（渲染进程同步，仅用于展示）。

### 6.2 拦截点与受影响入口

见 3.5 表（5 处）。受影响用户路径：

1. 模型设置 → Kling 连接 → “测试连接”（按钮禁用 + 接口 403）。
2. 模型设置 → Kling 连接 → “任务测试”（按钮禁用 + 接口 403）。
3. Agent 对话 → 真实 LLM 生成含 Kling 图片/视频步骤的 Creative Plan → 用户确认 → `executeCreativeStep/executeCreativePlan` → 步骤 `state: "failed"` + `blockedByPolicy: true`（`creativeRuns.ts:419,532`、`creative.ts:226-240`），卡片显示“未执行：当前内测版本尚未开放…”。
4. `/api/ai/media/generate` 直接调用（含任务模式 `mediaTasks.start`）→ 403。
5. 多租户 `modelGateway` 媒体/路由分支 → 403。

### 6.3 错误或过度声明（能力声明与实现不一致）

| 编号 | 声明面 | 实际情况 | 后果 |
| --- | --- | --- | --- |
| M-01 | UI “默认模型 → Transcription”角色 + 能力筛选“转写”（`catalogPanel.vue:285,364`） | 无实现、无适配器、任何协议都不能声明 | 把未实现能力展示为可用能力 |
| M-02 | `capabilityIds` / `capabilitySettingsVersions` / `catalog.ts` 含 `transcription` | 同上 | 声明面污染，易被误读为“已支持但被策略拦截” |
| M-03 | OpenAI/Anthropic 协议声明 `image`/`video` 能力 | 只能落 `loopback*` 合成 | 用户以为接入了真实生图/生视频 |
| M-04 | `klingVideoOmni` 适配器注册（`protocolRegistryA1.ts:173-180`）+ `profileForCapability("kling-video","video")` 默认返回它 + V1 迁移映射到它 | `klingCatalogModels` 无该 Profile → 执行报“该 Kling 模型尚未适配” | 适配器“存在”但永远不可执行 |
| M-05 | `vision` 能力声明与“默认模型 → Vision” | 执行侧不读取；图片无条件按 `input:["text","image"]` 发送 | 声明无约束力；“Vision 被策略拒绝”的测试是假象 |
| M-06 | `defaults.vision/image/video/transcription` | 只有 `defaults.chat` 被消费 | 默认模型设置对媒体/识图无实际作用 |
| M-07 | `/api/ai/media/models` 返回的 `MediaModel` 无 `executionKind`/`adapterId`（`localProviders.ts:880-882`） | 真实 Kling 与合成模型混在同一个列表 | Agent `listMediaModels` 与调用方无法区分真实/合成 |
| M-08 | 模型目录“能力”列徽标只显示“生图/生视频”（`catalogPanel.vue:140-141`） | 不区分真实/合成 | 同上 |
| M-09 | 模型设置页横幅无条件显示“仅开放真实对话模型…”（`catalogPanel.vue:24`） | 未按策略模式渲染 | `RR-05` 修订策略后若忘改文案即变成错误声明 |
| M-10 | `controlledModelSafety.test.ts:324-333` 断言 `vision`/`transcription` 被拒 | 真实链路里 `vision` 走 chat 通道不会被拒 | 测试给出的安全结论与真实行为不一致 |

---

## 7. 凭据与安全边界

### 7.1 凭据存储与使用

| 项目 | 实现 | 证据 |
| --- | --- | --- |
| 加密 | Windows DPAPI `CryptProtectData`，flags = `1`（`UI_FORBIDDEN`，非 `LOCAL_MACHINE`）；解密 `CryptUnprotectData` 后清零临时缓冲 | `apps/desktop/src/modelCredential.ts:5-33` |
| 存储位置 | 模型目录 SQLite（`modelCatalog.sqlite`）的 `keys` 列，值为 base64 密文；目录文件与 WAL/SHM 经 ACL helper 收紧（仅当前用户） | `modelCatalogStore.ts:145-200`、`modelCatalogAcl.ts` |
| 进入目录 JSON 的凭据 | 禁止：`assertNoCredentialMaterial`（键名含 api_key/auth/token/secret/… 即拒绝）、`assertConnectionConfig`（自定义头不得含凭据、不得 `Authorization`/`Cookie`、不得 `Host`/`Content-Length` 等） | `catalogV2.ts:211-260`、`catalog.ts:139-146` |
| 对外快照 | `readSnapshot` 只返回 `credentialStatus`（`stored` / `unavailable`），**不返回密文或明文**；`credentialRefs` 仅键名 | `modelCatalogStore.ts:159-168` |
| 解密读取 | 仅 `host.readSecret(connectionId)` 在进程内使用（对话解析、Kling 适配器、连接测试） | `chatV2.ts:86`、`localProviders.ts:857`、`modelCatalogBridge.ts:143` |
| 变更语义 | `preserve` / `replace` / `clear`；端点语义变更时自动清空旧密钥（防止把密钥发到新主机） | `catalogOperations.ts:303-313`、`catalog.ts:150-152` |
| 错误与日志 | 桥接层不回声任意异常消息（只回稳定中文文案或错误码）；Kling 报错经 `redactKlingSecret` 抹掉密钥与 `Bearer` | `modelCatalogBridge.ts:161-174`、`localProviders.ts:80-83` |
| 未授权/缺失 | 对话：`CHAT_CREDENTIAL_MISSING` / `CHAT_CREDENTIAL_UNAVAILABLE`（409）；Kling：`invalid("请先在模型设置中保存 Kling API Key")` | `chatV2.ts:78-89`、`localProviders.ts:858` |
| 合成连接 | 使用占位密钥 `evideo-local-synthetic`（仅满足状态投影，不外发） | `syntheticLoopback.ts:13` |

### 7.2 出网边界

- **所有模型与媒体请求**走 `endpointFetch`（`apps/server/src/utils/network/transport.ts:239`）：`undici` + `endpointPolicy`：协议只允许 http/https、URL 不得含凭据、DNS 解析必须全部为公网（回环主机必须全部回环，禁止混合）、连接固定到已校验的 IP（`servername` 保留 SNI）、`redirect: "error"`、显式代理下 `ENDPOINT_PROXY_UNCONFIRMED` 直接失败。
- **Kling**：Endpoint 只能 `https://api-beijing.klingai.com` 根路径（`protocolRegistryA1.ts:330-333`、`catalog.ts:45-47`、`localProviders.ts:924`）；请求 `redirect: "error"`；结果下载走 `downloadKlingAsset`：域名白名单（`klingai.com` / `kechuangai.com`）、DNS 全公网、直连固定 IP、拒绝 3xx、`Content-Length` 与流式累计 100 MB 上限、`Accept` 受限。
- **上传边界**：参考媒体经 `readReference` 读工作区内文件（≤100 MB，MIME 需匹配）；Kling 参考视频只接受公开 HTTPS URL（`assertReferenceUrl` 拒绝 localhost/私网/`.local`/`.internal`），本地视频需先转为公开地址；参考图片支持 base64 data URL（JPG/PNG，≤30 MB）。
- **无自动重试**：Kling 连接 `retries` 必须为 0（`catalogV2.ts:237`、`catalog.ts:139`）；`disableAutoRetry: true`（`chatV2.ts:146`）。
- **任务幂等/副作用**：`external_task_id = 本地 taskId`；超时/网络/5xx/无法解析 → `MEDIA_TASK_UNKNOWN`，保留 `external_task_id`，**恢复只查询不重提**（`localProviders.ts:786-796`、`tasks.ts`）；下载地址过期只重查一次原任务（`generation.ts:493-506`）；无 `taskId` 时失败回滚本次写入文件（`generation.ts:517-520`）。

### 7.3 与“开放媒体能力”无关、必须保留的安全控制

| 控制 | 位置 | 说明 |
| --- | --- | --- |
| U4 授权 | `requireServerProtectedOperation("media.generate")`（`generation.ts:378`）、`"mediaTask.start"/"mediaTask.resume"`（`tasks.ts:465`） | 未授权不解析供应商、不读素材、不发请求 |
| Schema 校验 | `routes/ai/media/generate.ts:13`、`utils/media/schemas.ts`、`tasks.ts:45-69`（`modelSnapshotSchema`）、`creativeRuns.ts` 的 Plan v2 Schema | 模型快照/请求结构强校验 |
| 工具白名单 | `agent/tools/creativePolicy.ts`（受治理会话只读 + 计划/编辑工具，禁 `ffmpeg`/`ffprobe`） | 不随能力开放放宽 |
| 用户确认 | Creative Plan 必须 `approved` 才可执行（`creative.ts` 的 `submitCreativePlanV2` 只提交；`executeCreativePlan` 检查状态） | 保留 |
| 项目范围 | `resolveWorkspacePath`、`lockWorkspaceFiles`、`writeWorkspaceFile` | 产物只能写工作区内 `assets/generated` |
| 单任务互斥 | `activeKlingTasks`、`mediaTasks` 同 Provider 未结束任务互斥 | 保留 |
| 并发/取消 | `AbortSignal` 贯穿；取消即中止轮询 | 保留 |

### 7.4 若把 `image`/`video` 加入白名单，会一并放开的断言

1. `localProviders.ts:841` → Kling 真实生成（**目标**）。
2. `localProviders.ts:871`（经 `tasks.ts:467,518`）→ 任务提交/恢复（**目标**）。
3. `localProviders.ts:918` → `testLocalMediaProvider`（**需要 `video` 放行才会通过；只放 `image` 仍被拒**）。
4. `generation.ts:320` → 多租户 `modelGateway` 分支（**非目标**：受控内测未启用多租户；如不希望一并放开，应改为按“是否本机目录宿主”而非能力判断，或在修订中显式保留拒绝）。
5. `protocolRegistryA1.ts:307` 的 synthetic 例外与白名单无关（合成一直放行）。

---

## 8. 自动化测试覆盖

### 8.1 本轮实测（bun 1.4.4，临时目录 + 回环，未出网）

| 文件 | 用例 | 结果 | 覆盖 |
| --- | --- | --- | --- |
| `verification/controlledModelSafety.test.ts` | 13 | **13 pass / 0 fail** | 受控内测默认目录（合成保留、对话默认清除）、按能力放行（chat 通过；image/video/vision/transcription 直接断言拒绝）、真实 Provider 对话解析、计划步骤被拒、媒体请求被拒、连接测试/任务测试不触发真实 Provider、Agent 入口不能绕过、V1 迁移不绕过且凭据保留、UNKNOWN 恢复不重提、非受控环境行为不变 |
| `verification/klingVideo45.test.ts` | 8 | **8 pass / 0 fail** | Kling 4.5 Profile 投影与参数边界、Text/Image 请求结构、非法参数拒绝、首帧校验、unknown 恢复只查询、提交响应丢失保留 `external_task_id`、结果下载域名/公网校验 |

### 8.2 既有测试资产（未在本轮重复运行）

| 文件 | 用例 | 覆盖 | 备注 |
| --- | --- | --- | --- |
| `verification/m1RealChatAgent.test.ts` | 6 | 真实对话模型经 Model Catalog 多轮工具调用/确认/持久化（确定性回环服务）、Schema 拒绝、错误处理、“受控内测只放行真实对话能力” | 断言仍是旧策略（媒体被拒） |
| `verification/creativeRuns.test.ts`、`creativePolicy.test.ts` | —— | 计划执行、工具治理 | 含 `blockedByPolicy` 归类 |
| `verification/creativePolicy.test.ts` | —— | Node 策略测试 | |
| `toonflow/tests/modelCatalogA1/modelCatalogA1.test.ts` | 19 | v1→v2 迁移、凭据不落配置、Profile 解析、loopback 仅非 production、端点归一化、默认项清理、能力版本只读 | |
| `toonflow/tests/modelCatalogV2/modelCatalogV2.test.ts` | 10 | v2 存储/迁移/单一权威目录/合成 Provider 验证 | |
| `toonflow/tests/realModelAcceptance04/chatV2.test.ts` | 6 | Chat 投影、凭据状态、远端 ID 与协议端点、fail-closed | |
| `toonflow/tests/realModelAcceptance04/syntheticProtocols.test.ts` | 5 | 三协议回环流式、不重试、取消传播 | 仅回环 |
| `toonflow/tests/realModelAcceptance04/{agentRuntimeSynthetic,pendingChat,sessionPersistence,gatewayPolicy}.test.ts` | —— | Agent 运行时/网关策略 | 合成 |

### 8.3 真实服务证据（历史，开发机，不改写）

| 证据 | 日期 | 环境 | 结果 | 边界 |
| --- | --- | --- | --- | --- |
| `verification/evidence/wp05-real-media-acceptance-20261217/attempt-02/` | 2026-12-17 | 开发机，HEAD `2549730`（R2 之前），真实 Kling 账号，隔离数据目录，合成 Chat 夹具驱动 Agent | `WP05_REAL_MEDIA_ACCEPTANCE_PASSED`：真实调用 2 次（Kling Image 4.0 一张、Kling 4.5 Preview 3 秒 1080p 一段）；图像实际费用 ¥0.40（负责人确认）；产物、哈希、重启恢复、无重复提交均通过 | **仅 `klingImage4` 与 `klingVideo45Preview`**；视频实际扣费未核对；缺陷 `WP05-REAL-01` 未修；当前代码已被 R2 策略阻止，需重新走查 |
| `verification/evidence/v2-m1-real-llm-creative-agent-20261223/` | 2026-12-23 | 开发机，真实对话模型 `gpt-6-luna`（`openai-completions` 协议，经网关），回环合成媒体 | `PASSED`：真实模型多轮回复、生成 Creative Plan v2、确认、执行写入项目；含媒体的计划只能选到合成模型（`eVideoSyntheticImage/Video`），合成步骤产出文件 | **仅开发机、仅 `openai-completions`**；未验 `openai-responses`/`anthropic-messages` 真实端点；未验 Vision；未验真实媒体；未验干净机与内测包 |

### 8.4 测试缺口

1. 没有真实视觉模型的端到端用例；没有“图片附件 → 请求体”的专项断言。
2. 没有 `klingImage` 请求构造/轮询/结果解析的单测（只有视频 4.5）。
3. 没有 `klingVideo4/4Flash/3/3Omni/O1` 与 `klingImage3/3Omni/O1` 的请求构造单测。
4. 没有 `klingVideoOmni` 执行失败的断言（应为“尚未适配”，不是“未开放”）。
5. 没有 `transcription` 在 UI/声明面的负向断言（目前只断言闸门）。
6. 没有“白名单扩展后”的回归测试（`RR-05` 必须补：chat 仍放行、image/video 按新清单放行、非清单能力仍拒绝、合成仍放行、授权/白名单/确认仍生效）。
7. 没有 Kling 连接测试（`testLocalMediaProvider`）在放行后的成功路径测试（当前只有“被拒”的断言）。

---

## 9. V2.0 内测建议开放范围（供负责人签字）

### 9.1 建议清单（推荐方案）

| 能力 | 建议 | 前提条件 | 备注 |
| --- | --- | --- | --- |
| Chat（`openai-completions`、`openai-responses`、`anthropic-messages`） | **开放** | 已完成；建议在干净机/内测包补一次真实模型验收 | 三协议均为真实实现；仅 `openai-completions` 有开发机证据 |
| Vision（随 Chat） | **开放，附条件** | 完成“能力一致性”处理（M-05/M-06/M-10）并在模型配置指南写明“识图取决于所选模型” | 实际上已随 Chat 可用；不要在未实测前宣称“已支持 Vision” |
| Image（Kling，`kling-video` 协议） | **开放** | `RR-05` 修订；`testLocalMediaProvider` 放行；`WP05-REAL-01` 修复；开发机真实回归至少 `klingImage4`；对其余 Profile 标注“未实测”或暂不开放 | 仅 `klingImage4` 有真实证据 |
| Video（Kling，`kling-video` 协议） | **开放** | 同上；真实回归至少 `klingVideo45Preview` | 仅 `klingVideo45Preview` 有真实证据；`klingVideoOmni` 先处理（M-04） |
| Transcription | **不开放** | —— | 无实现；且必须从 UI/声明面移除或标注“未支持” |
| 非 Kling 协议的 image/video | **不开放（真实）** | —— | 只能作为内部合成测试能力；需在 UI/API 明确标注，或禁止勾选 |
| 音频生成 | **不开放** | —— | 无实现 |

### 9.2 不建议在首轮做的事

- 不新增任何 Provider 适配器（OpenAI Images、Sora、Veo、ElevenLabs 等）——超出 `OD-03` 的“实际接入”范围，需另行批准。
- 不做费用统计/预算/额度（`OD-02` 已明确不做）。
- 不把合成图片/视频包装成“真实能力”；不改 UI 文案来“宣布开放”。

---

## 10. 尚需实施的工程任务及依赖（最小集，均需负责人另行批准后实施）

| 编号 | 任务 | 主要落点 | 依赖 | 说明 |
| --- | --- | --- | --- | --- |
| T1（`RR-05`） | 受控内测真实能力白名单按 `D-RR-14` 清单放行；同步拦截文案、计划卡归类、断言与测试 | `controlledExecution.ts:22,14,15`；`catalogPanel.vue:24,70,74`；`creativePlanCard.vue:25,248`；`generation.ts:320`；`localProviders.ts:841,871,918`；`controlledModelSafety.test.ts`；`m1RealChatAgent.test.ts` | 负责人 `D-RR-14` 签字 | 放行 `chat`(+`vision` 如确认)、`image`、`video` 时**逐点评估** 7.4 的 4 个断言；保留 7.3 全部控制；不得改合成/回环语义 |
| T2 | Kling 真实连接测试可用 | `localProviders.ts:917-922`（断言能力改为连接测试专用或随白名单）；`catalogPanel.vue:70` 按钮禁用条件 | T1 | 当前断言用 `capabilityId:"video"`，只放行 image 仍被拒 |
| T3 | 修复 `WP05-REAL-01`：Kling checkpoint 持久化 | `localProviders.ts:702-829`（原地修改 checkpoint）、`tasks.ts:171-175`（按对象身份缓存） | 无 | 结构化克隆或在每次 `saveCheckpoint` 前失效缓存；补单测 |
| T4 | Transcription 二选一：移除声明面或补实现 | `catalogPanel.vue:285,364`；`modelEditorDrawer.vue:321,330`；`protocolRegistryA1.ts:9`；`catalogV2.ts:34`；`catalog.ts:5`；`tasks.ts:45` | 负责人确认“不补齐则移除” | 不得只改文案 |
| T5 | 非 Kling 协议 image/video 能力声明治理 | `catalogOperations.ts:478`（`profileForCapability`）；`modelEditorDrawer.vue`（勾选禁用或标注）；`protocolRegistryA1.ts:85,96,107` 的 `capabilities` | T1 | 目标：用户不会误以为给 OpenAI 连接勾“生图”就是真实生图 |
| T6 | Vision 能力一致性 | `chatV2.ts:96`（是否按 vision 门控）；`model.ts:46` / `ai/index.ts:210`（`input` 固定 `["text","image"]`）；`catalogPanel.vue` 的 Vision 默认项；`controlledModelSafety.test.ts:324-333` | T1 | 至少要把“声明不生效”说清楚；建议加带图片附件的回环用例 |
| T7 | `klingVideoOmni` 处理 | `klingCatalog.ts`（补条目）或 `protocolRegistryA1.ts:173-180` + `migrationA1.ts:174`（移除/迁移到 `klingVideo4`） | 负责人确认 | 现状：注册了但执行报“尚未适配” |
| T8 | 真实模型发现 / 真实连接测试（OpenAI/Anthropic 协议） | `modelCatalogBridge.ts:131-157`；`utils/ai/models.ts`（已有 `fetchProviderModels`）；`modelCatalogLoopback.ts` | T1；需出网到用户自填端点 | `OD-02` 把“连接测试/发现模型”列为正式测试范围，当前只有合成模拟；若不做，须在指南与 UI 如实说明 |
| T9 | 媒体模型目录区分真实/合成 | `localProviders.ts:880-882`（`listLocalMediaModels` 只回 `mediaModel`）；`media.ts` 的 `MediaModel` 类型；`catalogPanel.vue` 能力徽标 | T1 | 建议 `MediaModel` 增加 `executionKind`，避免 Agent 误选合成模型 |
| T10 | 干净机真实能力验收（`RR-32`） | `verification/` 新增只读验收步骤；`R4` | T1–T3；干净机资源 `D-RR-08`；费用线下（`OD-02`） | 必须覆盖：真实 Chat、Vision、Kling Image、Kling Video、失败路径、凭据不落盘、无重复提交 |

依赖关系：`D-RR-14` 签字 → T1 →（T2、T4、T5、T6、T7 可与 T3 并行）→ T10；T8、T9 可选但影响 `OD-02` 的“连接测试/发现模型”验收结论。

---

## 11. 风险与负责人决策建议

### 11.1 风险

| 编号 | 风险 | 影响 | 缓解 |
| --- | --- | --- | --- |
| R1 | 把“有适配器注册”当成“已接入” | 向测试人员承诺了未实测的 Profile（8 个未实测），失败率高、体验差 | 首轮只承诺已实测的 2 个 Profile，其余标注“未实测”或暂缓 |
| R2 | 真实媒体调用产生费用与外发数据 | 提示词、参考图/首帧会发送到 Kling 北京域名；产生真实扣费 | `OD-02` 线下沟通；首轮建议只开放单张/短片，测试人员自控 |
| R3 | 能力白名单按“能力”放行，会顺带放开多租户网关断言与连接测试断言 | 非预期路径被打开 | 7.4 的逐点评估；必要时把“连接测试”和“多租户”改为显式判断而非能力判断 |
| R4 | `WP05-REAL-01` 未修 | `providerTaskId`/`billing` 不落盘 → UNKNOWN 任务只能靠 `external_task_id` 查询；账单无法核对 | T3；不影响生成与恢复主路径（已实测） |
| R5 | Vision 已随 Chat 可用但未实测、未声明一致 | 用户在模型不支持识图时收到上游报错；或误以为“未开放” | T6；指南写明；必要时用“模型是否支持图片输入”自述 |
| R6 | 合成图片/视频与真实产物混在同一目录、同一列表 | 用户/Agent 把合成当真实 | T9；UI 标注；`RR-30` 清理默认合成 |
| R7 | 真实模型发现/连接测试仍是模拟 | `OD-02` 要求的功能实际不可用，可能被当成缺陷 | T8 或如实降级并在指南说明 |
| R8 | `klingVideoOmni` 迁移模型不可执行 | V1 迁移用户选中后报“尚未适配” | T7 |

### 11.2 给负责人的决策建议（`D-RR-14`）

1. **签字确认开放清单**（建议）：Chat（三协议）+ Vision（随 Chat，附条件）+ Kling Image + Kling Video（仅 `kling-video` 协议）。**不开放** Transcription、非 Kling 协议的 image/video、音频生成。
2. **确认“首轮只承诺已实测 Profile”**：Kling Image 4.0、Kling 4.5 Preview Video 已开发机实测；其余 8 个 Profile 可保留在目录但需标注“未实测”，或首轮隐藏。
3. **确认 `RR-05` 修订口径**：白名单从 `["chat"]` 扩为 `["chat","image","video"]`（`vision` 是否写入白名单由负责人定，写入也不改变行为）；同时修订 3 处用户可见文案与 `controlledModelSafety`/`m1RealChatAgent` 的旧断言；7.3 的安全控制一律保留；7.4 第 4 点（多租户网关断言）需明确“是否一并放开”。
4. **确认 Transcription 的处理**：不补齐则从 UI 与声明面移除（T4）。
5. **确认是否把 T8（真实模型发现/连接测试）纳入首轮**：`OD-02` 把这两项列为正式测试范围，但当前是模拟实现；若不纳入，必须在模型配置指南与验收口径中写明“连接测试仅校验配置格式，未验证真实服务”。
6. **确认干净机验收资源与费用**（`D-RR-08`、`OD-02`）：真实能力开放后，`R4`/`RR-32` 验收需要真实账号与少量费用。

本报告到此结束。`D-RR-14` 仍为**待负责人确认**，本报告不关闭该决策。

---

## 12. 本轮修改文件清单与边界

| 文件 | 变更 | 说明 |
| --- | --- | --- |
| `docs/eVideoV2RealModelCapabilityMatrix.md` | **新增** | 本报告 |
| `docs/eVideoV2ReleaseReadinessInventory.md` | 追加 | 仅在 `D-RR-14` 行加报告指针，并在文末追加“第 14 节：D-RR-14 调查报告指针与摘要”；不改写既有章节，不关闭 `D-RR-14` |

未修改：任何产品源码（`toonflow/**`）、测试（`verification/**`）、配置、锁文件、`project.json`、证据目录、`out/`/`dist/`/`artifacts/` 制品；未修改 `docs/eVideoV2ImplementationPlan.md`、`docs/eVideoV2ProductStrategyAndRoadmap.md` 或其他规划文档。

Git 保护结果：未执行 `git add/commit/push/reset/clean/restore/checkout/stash/merge/rebase`；开工前后 `git status --porcelain` 均为 220 行（112 tracked modified + 108 untracked），HEAD 仍为 `aeab5405adaf485846fe57a980b515734db00d8e`，暂存区仍为空，stash 仍为空，worktree 仍只有一个；受保护服务 PID 9544（License Server，127.0.0.1:8092）未停止、未重启、未修改。

```text
EVIDEO_V2_RR14_CAPABILITY_RESEARCH_COMPLETE_PENDING_OWNER_DECISION
```

---

## 13. RR14 实施回写（2026-12-24，`EVIDEO-V2-RR14-REAL-CAPABILITY-CLOSURE`）

性质：**工程实施 + 自动化验证**。本节只追加实施结果，不改写第 0–12 节的历史调查结论与状态。最终状态：

```text
EVIDEO_V2_RR14_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

边界：未调用任何真实模型/媒体 API，未使用真实凭据，未产生费用；未构建/安装正式安装包；未做真实桌面 UI 走查；未执行任何 Git 写操作；授权服务实例（PID 9544 / 127.0.0.1:8092）未触碰。全部验证只使用系统临时目录、回环服务与合成输入。

### 13.1 实施范围（负责人已确认的 6 项决策 → 落点）

| 决策 | 实施落点 |
| --- | --- |
| 1. 真实 LLM Chat 开放，各协议分别验证 | 三协议真实适配器保持；新增真实连接测试与真实模型发现（`GET /models`，不发送对话请求） |
| 2. Vision 完成声明修正与真实调用验证后开放 | 声明与执行门控一致性修复：仅当模型在目录中显式声明 `vision` 并解析到真实协议适配器时才注册图片输入并放行图片内容；未声明时 Agent 运行时明确拒绝。**真实视觉模型调用验证未执行，不标记为已开放/已验收** |
| 3. Kling Image 403 → 修复连接测试后开放 | 403 根因是受控内测能力白名单（`MODEL_EXECUTION_BLOCKED_CONTROLLED_BETA`），不是上游凭据/权限；白名单放行 `image`/`video`，连接测试断言不再阻断（仍受官方固定域名与凭据约束） |
| 4. Kling Video 修复适配器与状态/持久化缺陷 | 修复 `WP05-REAL-01`（checkpoint 快照持久化）；清理 `klingVideoOmni` 适配器注册与目录映射；恢复仍只查询不重提 |
| 5. 新增 HappyWan / HappyWan Prime | 新增 `happywan-video` 协议（OpenAI Videos：`POST /v1/videos`、`GET /v1/videos/{id}`、`/content`）、`happywanVideo` 真实适配器、两个内置 Profile 与媒体投影；无 remix 调用面 |
| 6. 非 Kling 图片/视频的 Mock/Synthetic/Loopback 不得作为真实能力开放 | 协议新增 `selectableCapabilities`：OpenAI/Anthropic 协议的用户可选能力只剩 `chat`/`vision`；目录能力徽标区分“真实 / 本机合成（仅测试）”；`MediaModel` 增加 `executionKind` |
| 7. Transcription 与 Audio 不开放 | UI 能力筛选/默认模型角色/可选能力不再出现 Transcription；`transcription` 仍不在受控内测白名单，仍被 403 拒绝 |
| 8. 不支持能力隐藏或明确标记 | 同上；`klingVideoOmni` 从注册表移除，旧 v2 目录中的该 Profile 读取时归一到 `klingVideo4` |
| 9. 保留授权/凭据/Schema/工具白名单/确认/项目范围/副作用保护 | 未删除任何既有控制；多租户 `modelGateway` 分支在受控内测改为**显式拒绝**（不再随能力白名单放开） |

### 13.2 能力状态（实施后，证据等级：自动化/回环，无真实调用）

| 能力 | 实施前 | 实施后（代码与自动化） | 真实调用证据 | 结论 |
| --- | --- | --- | --- | --- |
| LLM Chat（三协议） | `REAL_IMPLEMENTED` | 真实连接测试/模型发现补齐 | 仅 `openai-completions` 有 2026-12-23 开发机历史证据 | 开放；`openai-responses` / `anthropic-messages` 仍待分别真实验证 |
| Vision | `REAL_IMPLEMENTED_NOT_E2E_VERIFIED`（声明不参与门控） | 声明一致性修复（`supportsVision`） | 无 | 代码就绪；**真实调用验证待负责人授权，未标记为已开放** |
| Image（Kling） | `BLOCKED` | 策略放行 + 连接测试放行 | `klingImage4` 2026-12-17 开发机历史 1 次 | 开放；其余 3 个图片 Profile 未实测 |
| Video（Kling） | `BLOCKED` + `WP05-REAL-01` | 策略放行 + 持久化修复 + `klingVideoOmni` 清理 | `klingVideo45Preview` 2026-12-17 开发机历史 1 次 | 开放；其余 5 个视频 Profile 未实测 |
| HappyWan / HappyWan Prime | 未接入 | `REAL_IMPLEMENTED_NOT_E2E_VERIFIED`（协议/适配器/目录/任务链路/安全下载） | 无 | 代码就绪；**真实调用待负责人授权** |
| 非 Kling/HappyWan 协议 image/video | `MOCK_OR_SYNTHETIC_ONLY` | 仍为合成，仅内部工程测试；UI 不可选、徽标标注 | — | 不作为真实能力开放 |
| Transcription | `NOT_IMPLEMENTED` | UI 入口移除；白名单外 | — | 不开放 |
| Audio 生成 | `NOT_IMPLEMENTED` | 不变 | — | 不开放 |

> 本轮**没有任何能力被标记为 `REAL_E2E_VERIFIED`**；上述“开放”指代码与策略层面已按负责人清单放行，真实能力验收仍以负责人授权的真实调用 + 干净机证据为准。

### 13.3 关键实现说明

1. **能力策略**：`packages/modelCatalog/controlledExecution.ts` 的受控内测真实能力白名单扩为 `["chat","vision","image","video"]`；`transcription` 与未知能力仍 403。拦截文案改为“当前内测版本尚未开放此真实媒体/模型能力…”。
2. **Vision 独立于 Chat**：`chat.ts` 为每个对话模型投影 `supportsVision`（需显式声明 `vision` 能力并解析到真实适配器）；`chatV2.resolveLocalChatModel` 返回该标记并对 vision 执行快照单独过闸；`streamAi` / `createAgentModel` 按标记注册 `input: ["text"]` 或 `["text","image"]`；Agent 运行时在模型未声明识图时**明确拒绝**图片附件而不是静默丢弃或误发。
3. **Kling Image 403 调查结论**：403 来自受控内测能力白名单断言（`resolveLocalMediaProvider` / `assertLocalMediaExecutionAllowed` / `testLocalMediaProvider`），与凭据、模型权限、请求参数或协议无关；白名单放行后断言不再触发，端点仍强制 `https://api-beijing.klingai.com`、凭据仍来自 DPAPI。**上游账号/模型权限层面的 403 只能由负责人授权的真实调用确认，本轮未验证**。
4. **WP05-REAL-01 修复**：`localProviders.saveCheckpoint` 与 HappyWan 适配器每次保存都传 JSON 深拷贝，`tasks.ts` 的 `prepareBlobs` 不再在无大素材时按对象身份复用首次快照。回归用例断言任务落盘后 `providerTaskId`、`remoteStatus`、`usage`、`billing` 与最终 `phase` 均写入任务记录。
5. **klingVideoOmni 清理**：从 `AdapterId` / `ProfileId` / `supportedProfileVersions` / `adapterRegistrations` / `protocolDescriptors` / `media.ts` 移除；`profileForCapability("kling-video","video")` 改回真实可执行的 `klingVideo45Preview`；V1 迁移的 `kling-video-omni` 适配器映射到 `klingVideo4`（远端 ID 保留，仍走 omni 入口）；旧 v2 目录读取时由 `repairLegacyCatalogProfiles` 归一，避免升级后目录不可读。
6. **HappyWan 接入**：新协议 `happywan-video`（family `HappyWan`，route `/videos`，`retries` 必须为 0，无自动重试）；Endpoint 由用户在连接中填写，代码中**没有**示例地址/示例 Key/测试地址默认值；API Key 走既有 DPAPI 凭据与 `readSecret`，不进目录 JSON、日志或诊断；结果只允许阿里云 OSS 许可域名 + 公网 DNS 校验 + 固定 IP + 禁止重定向 + 100 MB 上限；任务失败/取消/查询失败/超时/恢复语义与 Kling 对齐（恢复只按已保存任务 ID 查询，未拿到任务 ID 时拒绝重提）。
7. **模型配置页**：新增真实连接测试（`GET /models`）与真实模型发现（OpenAI/Anthropic 三协议，桌面桥接层）；不再把回环模拟结果包装为真实连接成功；Kling/HappyWan 连接测试走真实探测（不创建生成任务）；能力徽标与默认模型候选区分真实/合成；Transcription 能力入口移除。

### 13.4 验证证据（开发机、隔离目录 + 回环）

`verification/evidence/v2-rr14-real-capability-closure-20261224/`（已 `seal` / `verify-manifest`）：

- `controlledModelSafety` 13/0、`klingVideo45` 8/0、`happywanVideo` **11/0（新增）**、`rr14RealCapabilityClosure` **8/0（新增）**、`m1RealChatAgent` 6/0、`m2PlanCardProductization` 5/0、`modelCatalogA1` 19/0、`modelCatalogV2` 10/0、`realModelAcceptance04/chatV2` 6/0、Node 策略测试 13/0。
- `server` / `web` / `desktop` typecheck exit 0；隔离临时目录 Web 构建冒烟 exit 0（1152 文件 / 36,380,822 bytes）。
- 未构建正式安装包、未安装、未做真实桌面 UI 走查。

### 13.5 尚未解决 / 已知限制

1. **无任何真实调用证据**：Chat 三协议、Vision、Kling Image/Video、HappyWan/Prime 的真实调用都未执行（需负责人授权与测试凭据）；本轮不得据此宣称真实能力已验收。
2. `openai-responses` / `anthropic-messages` 真实端点、真实视觉模型、`klingImage3/3Omni/O1` 与 `klingVideo4/4Flash/3/3Omni/O1` 未实测。
3. HappyWan 连接测试依赖网关 `GET /v1/models`；若网关不提供该接口，连接测试返回明确的 404 失败（不创建任务、不产生费用）。HappyWan 结果域名只允许阿里云 OSS（`*.oss-accelerate.aliyuncs.com` / `*.oss-cn-*.aliyuncs.com`），若网关返回其他 CDN 域名会被拒绝下载。
4. HappyWan 时长上限（1–15 秒）与提示词上限（8000 字符）是产品侧保守边界，附件未给出完整范围。
5. `seedSyntheticLoopbackCatalog` 仍会把本机合成图片/视频写入默认模型（RR-30 占位清理范围，本轮未清理，仅在 UI 标注“本机合成（仅测试）”）。
6. 多租户 `modelGateway` 媒体分支在受控内测被显式拒绝（受控内测未启用多租户）；正式多租户部署需另行评估。
7. 模型配置页的真实连接测试/发现只到桌面桥接层与自动化用例，真实桌面 UI 走查未执行。

### 13.6 负责人仍需提供的输入

- 真实调用授权与测试凭据（分别覆盖：三协议 Chat、Vision、Kling Image、Kling Video、HappyWan、HappyWan Prime）与费用确认；
- 干净 Windows x64 资源（`D-RR-08`）用于真实能力与 R4 验收；
- RR-30 占位清理授权（合成默认值、合成连接、旧面板与文案）；
- `D-RR-07` 版本策略、`D-RR-16` 品牌边界等其他既有待决项不变。

### 13.7 对 RR14 / V2.0 Release Readiness 的影响

- `RR-05`（真实模型能力边界与执行策略修订）主体工程已实施，真实能力开放清单按负责人确认落地；真实能力验收（R4 / `RR-32`）仍需授权后的真实调用与干净机证据。
- V2.0 受控内测发布仍**不具备**交付条件：最终安装包（U5-L4）、授权服务部署（U5-L3）、R4 干净机黄金流程、RR-30 占位清理、R5/R6 与运营材料未完成；本轮未改变这些状态。

---

## 14. RR14-A 工程审查与 RR14-B UI 收口回写（2026-12-24，`EVIDEO-V2-RR14-B`）

性质：**只读工程审查 + 模型配置页面 UI 修复 + 开发机真实桌面走查**。本节只追加审查结论与实施后状态，不改写第 0–13 节的历史调查与实施记录。**本轮没有任何能力被标记为 `REAL_E2E_VERIFIED`。**

```text
工程验收建议（Codex 提供，不代替负责人正式验收）：
EVIDEO_V2_RR14_IMPLEMENTATION_ACCEPTED_WITH_KNOWN_LIMITATIONS

真实能力验收：
EVIDEO_V2_RR14_REAL_CAPABILITY_ACCEPTANCE_PENDING
```

### 14.1 审查方法

只读逐条核对第 13 节宣称的 9 项落点：`controlledExecution.ts`（白名单）、`chat.ts` / `chatV2.ts` / `ai/index.ts` / `agent/runtime/{index,model}.ts`（Vision 一致性）、`localProviders.ts` / `happywanProvider.ts` / `tasks.ts` / `generation.ts`（媒体执行、checkpoint、恢复、下载）、`protocolRegistryA1.ts` / `happywanCatalog.ts` / `catalogV2.ts` / `catalogOperations.ts` / `media.ts` / `migrationA1.ts`（目录与适配器）、`modelCatalogBridge.ts` / `modelCatalogInspect.ts`（连接测试与发现）、`catalogPanel.vue` / `providerDrawer.vue` / `modelEditorDrawer.vue` / `catalogPreview.ts`（模型配置 UI）。辅以目标自动化（103 项全通过，见第 14.5 节）与开发机真实桌面走查（模型配置页，见 `docs/eVideoV2ReleaseReadinessInventory.md` 第 16 节）。

### 14.2 审查结论（8 项重点）

| # | 审查点 | 结论 | 依据 |
| --- | --- | --- | --- |
| 1 | 真实能力白名单调整后的所有执行入口与安全校验 | **通过**。`controlledBetaRealCapabilities = ["chat","vision","image","video"]`；断言点收敛为 `chatV2.resolveLocalChatModel`（chat 与 vision 分别过闸）、`localProviders.resolveLocalMediaProvider`、`assertLocalMediaExecutionAllowed`（任务提交/恢复前）、`testLocalMediaProvider`（连接测试）；`transcription` 与未知能力仍在请求发出前 403。 | 代码阅读 + `controlledModelSafety` 13/0、`rr14RealCapabilityClosure` 8/0 |
| 2 | 多租户执行路径是否继续显式拒绝 | **通过**。`generation.ts` 的 `configuredProvider` 在 `isControlledBetaExecution()` 时直接抛 `MODEL_EXECUTION_BLOCKED_CONTROLLED_BETA`（403），不随能力白名单放开 `modelGateway` 分支。 | 代码阅读 + `controlledModelSafety` |
| 3 | Vision 能力声明与 Agent 图片输入校验是否一致 | **通过**。`chat.ts` 仅在模型显式声明 `vision` 且解析到真实协议适配器时置 `supportsVision`；`streamAi` / `createAgentModel` 按该标记注册 `input: ["text","image"]` 或 `["text"]`；Agent 运行时对未声明识图的模型收到图片附件时明确报错而不是静默丢弃。 | 代码阅读 + `rr14RealCapabilityClosure`、`m1RealChatAgent` 6/0 |
| 4 | Kling Video 任务状态、checkpoint、恢复与防重复提交 | **通过**。`saveCheckpoint` 每次传 JSON 深拷贝（修复 `WP05-REAL-01` 的对象身份缓存），`providerTaskId`/`remoteStatus`/`usage`/`billing`/终态 `phase` 落盘；恢复只按已保存任务 ID 查询，未拿到任务 ID 时拒绝重提；`klingVideoOmni` 已从适配器/Profile/协议描述符/媒体投影移除，旧目录由 `repairLegacyCatalogProfiles` 归一到 `klingVideo4`。 | 代码阅读 + `klingVideo45` 8/0、`rr14RealCapabilityClosure` |
| 5 | HappyWan 是否真正复用目录、凭据、异步任务生命周期与安全下载 | **通过**。协议 `happywan-video` 走既有 `connections/models` 目录、DPAPI `readSecret`、`tasks.ts` 异步任务（互斥、checkpoint、恢复、超时、失败态）、`generation.ts` 严格下载（域名白名单 + 公网 DNS + 固定 IP + 禁重定向 + 100 MB 上限）；无 remix 调用面；无示例地址/示例 Key。 | 代码阅读 + `happywanVideo` 11/0 |
| 6 | HappyWan 发现/连接测试失败是否被准确表达 | **通过**。连接测试只做 `GET /v1/models`（不创建生成任务）；404 明确表述为“网关未提供模型列表接口（HTTP 404），无法完成无副作用连接测试”，**未**解释成视频生成不可用；401/403/429/5xx/DNS/TLS/超时各有独立文案。 | 代码阅读 + `happywanVideo` + 真实桌面走查（见 inventory 第 16 节） |
| 7 | 不支持能力是否仍有用户可见入口或误导描述 | **通过（附已知限制）**。Transcription 从能力筛选/默认模型角色/可选能力移除；非 Kling/HappyWan 协议的 `image`/`video` 不再可选，目录里仍存在的合成能力标注“本机合成（仅测试）”；默认模型候选同样标注。已知限制见 14.4。 | 代码阅读 + `rr14RealCapabilityClosure` + 桌面走查 |
| 8 | 凭据是否仍无明文日志、诊断输出与前端配置快照 | **通过**。目录快照只暴露 `credentialStatus`；`catalogV2` 禁止凭据字段进入 `config`/headers；连接测试错误对 API Key 做 redact；`modelCatalogBridge` 只记录稳定错误码。开发机隔离目录的 sqlite 实测无明文密钥（DPAPI blob）。 | `rr14RealCapabilityClosure`、`happywanVideo`、`data/credential-regression.json` |

**非阻断问题（仅登记，本轮不改）**

1. `apps/server/src/utils/media/generation.ts` 仍保留已不再使用的 `assertModelExecutionAllowed` 导入（闸门已移到 `resolveLocalMediaProvider` 等调用点）。
2. `tasks.ts` 的 `modelSnapshotSchema.profile.id` 仍接受历史值 `klingVideoOmni`，仅用于已落盘任务的向后兼容读取，不构成执行入口。
3. `ai/index.ts` 的旧供应商路径（非本地模型目录）保留 `supportsVision: true`，与本轮受控内测入口无关。
4. HappyWan 没有 Kling 的“任务测试”面板入口；HappyWan 连接测试依赖网关提供 `GET /v1/models`。

### 14.3 能力状态（RR14-B 后，与第 13.2 节一致，无新增真实证据）

| 能力 | 工程状态 | 真实调用证据 | 结论 |
| --- | --- | --- | --- |
| LLM Chat（三协议） | 已实施；真实连接测试与模型发现可用 | 仅 `openai-completions` 有 2026-12-23 开发机历史证据 | 代码开放；`openai-responses` / `anthropic-messages` 真实端点仍待验证 |
| Vision | 声明与门控一致 | 无 | 代码就绪；**未标记为已开放/已验收** |
| Image（Kling） | 已实施 | `klingImage4` 2026-12-17 开发机历史 1 次 | 其余 3 个图片 Profile 未实测 |
| Video（Kling） | 已实施 + `WP05-REAL-01` 修复 | `klingVideo45Preview` 历史 1 次 | 其余 5 个视频 Profile 未实测 |
| HappyWan / HappyWan Prime | `REAL_IMPLEMENTED_NOT_E2E_VERIFIED` | 无 | 代码就绪；真实调用待负责人授权 |
| 非 Kling/HappyWan 协议 image/video | 仅内部合成，UI 不可选并标注 | — | 不作为真实能力开放 |
| Transcription / Audio | 不开放（无入口、白名单外） | — | — |

### 14.4 HappyWan / HappyWan Prime 能力边界与未验证事项

**已实现（代码 + 自动化）**

- 协议与入口：`happywan-video`（family `HappyWan`，route `/videos`）；两个内置 Profile：`happywan`（HappyWan Video）、`happywan-prime`（HappyWan Prime Video）；能力均为 `video`，`executionKind: real`。
- 上游契约（OpenAI Videos）：`POST {base}/v1/videos` 创建、`GET {base}/v1/videos/{id}` 查询、`GET {base}/v1/videos/{id}/content` 取地址；**不支持 remix**；素材必须是公网可访问 HTTPS 地址。
- Endpoint 由用户在连接中自行填写（`http://` 仅允许回环地址）；代码中没有任何示例地址、示例 Key 或测试地址。
- 凭据：连接级 API Key，经既有 DPAPI 存储与 `readSecret` 读取；不进目录 JSON、日志或诊断。
- 任务生命周期：复用 `tasks.ts`（单连接单任务互斥、checkpoint 持久化、`UNKNOWN` 不自动重提、恢复只按已保存任务 ID 查询、取消/失败终态）；`retries` 固定为 0，不自动重试。
- 下载：只允许阿里云 OSS 许可域名（`*.oss-accelerate.aliyuncs.com` / `*.oss-cn-*.aliyuncs.com`），校验公网解析、固定 IP、禁止重定向、100 MB 上限。
- 产品侧保守边界：时长 1–15 秒（编辑/延长可传 `-1` 跟随输入）、分辨率 480P/720P/1080P、比例 16:9/9:16/1:1/4:3/3:4（编辑/延长可 `adaptive`）、提示词 ≤ 8000 字符、参考素材上限 10 图 / 5 视频 / 5 音频。
- 连接测试：`GET {base}/v1/models`，不创建生成任务；发现模型读取内置目录（不联网）。

**未验证（必须由负责人授权后确认）**

1. 任何一次真实 HappyWan / HappyWan Prime 调用（创建、轮询、下载、成片）。
2. 网关是否真的提供 `GET /v1/models`；若不提供，连接测试按设计返回 404 明确失败。
3. 远端模型 ID `happywan` / `happywan-prime` 是否与网关实际标识一致。
4. 返回字段（`status` 枚举、`progress`、`usage`、`error` 结构、`url`/`video_url`）与代码解析的对应关系。
5. 真实结果地址是否落在许可 OSS 域名内（若网关改用其他 CDN 会被拒绝下载）。
6. 真实时长/分辨率/比例/参考素材约束是否与上游一致（当前为产品侧保守值）。
7. 计费与用量字段口径（`OD-02`：不做费用统计，但任务记录会展示上游返回的 usage/billing）。

### 14.5 RR14-B 验证（开发机、隔离目录 + 回环）

- 目标自动化（Bun 1.4.4，逐文件独立进程）：`controlledModelSafety` 13/0、`klingVideo45` 8/0、`happywanVideo` 11/0、`rr14RealCapabilityClosure` 8/0、`m1RealChatAgent` 6/0、`m2PlanCardProductization` 5/0、`m4BrandCopyI18n` 4/0、`modelCatalogA1` 19/0、`modelCatalogV2` 10/0、`realModelAcceptance04/chatV2` 6/0、Node 策略测试 13/0。
- `server` / `desktop` / `web` typecheck exit 0；隔离临时目录 Web 构建冒烟 exit 0（1152 文件 / 36,380,801 bytes）。
- 真实桌面走查（开发机，dev 构建，隔离数据根，回环受控响应）：模型配置主页面、Provider 新增/编辑抽屉、模型编辑抽屉、连接测试成功/失败、模型发现、HappyWan 配置与能力展示、API Key 保留/替换/清除，1280x960 与 1000x760 两种窗口尺寸；证据见 `verification/evidence/v2-rr14b-model-config-ui-20261224/`。
- **未执行**：任何真实模型调用、干净机安装、正式安装包构建。

### 14.6 本轮未改变的状态

- `REAL_E2E_VERIFIED`：仍为空。
- `EVIDEO_V2_RR14_REAL_CAPABILITY_ACCEPTANCE_PENDING` 保持有效；真实能力验收（R4 / `RR-32`）仍待负责人授权、测试凭据与干净 Windows x64 资源。
- RR-30 占位清理、RR-33 凭据回归的发布结论、U5-L3/L4、R5/R6 均未因本轮关闭。

---

## 15. RR-30/32/33 发布前产品收口回写（2026-12-24，`EVIDEO-V2-RR30-32-33`）

性质：**只追加工程收口与验证结论**。本节不改写第 0–14 节的历史调查、能力状态与 RR14-B 验收记录；完整过程、文件清单与证据见 `docs/eVideoV2ReleaseReadinessInventory.md` 第 17 节。

```text
建议状态：EVIDEO_V2_PRE_RELEASE_PRODUCT_CLOSURE_COMPLETE_PENDING_OWNER_ACCEPTANCE
真实能力验收：EVIDEO_V2_RR14_REAL_CAPABILITY_ACCEPTANCE_PENDING
REAL_E2E_VERIFIED：空
```

### 15.1 能力状态（未改变）

| 能力 | 本轮后状态 | 真实调用证据 | 用户可见声明 |
| --- | --- | --- | --- |
| LLM Chat（三协议） | 代码开放；真实连接测试/发现可用 | 仅 `openai-completions` 有 2026-12-23 历史证据 | 保持；`openai-responses` / `anthropic-messages` 仍待真实端点验证 |
| Vision | `REAL_IMPLEMENTED_NOT_E2E_VERIFIED` | 无 | 需模型显式启用“识图”；未标记已开放/已验收 |
| Kling Image | 代码开放 | `klingImage4` 2026-12-17 历史 1 次 | 其余 Profile 未实测 |
| Kling Video | 代码开放 + `WP05-REAL-01` 修复 | `klingVideo45Preview` 历史 1 次 | 其余 Profile 未实测 |
| HappyWan / HappyWan Prime | `REAL_IMPLEMENTED_NOT_E2E_VERIFIED` | 无 | 两个内置视频模型与参数边界不变；连接测试 404 语义不变 |
| 非 Kling/HappyWan 协议 image/video | 仅内部合成 | — | UI 不可选；默认目录不再自动种入合成模型 |
| Transcription / Audio | 不开放（无入口、白名单外） | — | 不变 |

### 15.2 本轮工程变化

1. **默认模型目录清理**：正式桌面宿主不再无条件启动合成回环或调用 `seedSyntheticLoopbackCatalog`；只有显式 `EVIDEO_ENABLE_SYNTHETIC_TEST_MODELS=1` 的测试构建启用。隔离 V2 dev 宿主首次打开为 0 连接 / 0 模型 / 0 默认项 / 0 凭据状态，无 `eVideoSynthetic*`。
2. **移除假预览能力**：模型配置页非桌面回退不再返回 `demo-*` 模型或 `source: "synthetic"` 成功；改为明确提示仅 Windows 桌面内测版可执行真实连接测试/发现。
3. **声明一致性**：三种对话协议 `testStrategy` 改为 `credentialCheck`，与真实 `GET /models` 连接测试/模型发现一致；能力白名单、`selectableCapabilities`、Transcription 排除与 HappyWan/Prime 目录不变。
4. **品牌边界**：安装器诊断日志/临时目录去除旧开源品牌；关于页归属、MIT LICENSE、第三方许可与内部技术标识保持不变。
5. **测试夹具保留**：`simulatedModels` / `inspectLoopbackModels` / `seedSyntheticLoopbackCatalog` 仅供 verification 与显式测试构建；未破坏现有自动化。隐藏开发面板/设计评审组件不可达，按开发诊断保留。

### 15.3 验证摘要（开发机、隔离目录 + 回环）

- 本轮自动化 **154 pass / 0 fail**（新增 RR-30/32 6 项、RR-33 4 项；既有定向回归 131 项；Node 策略 13 项）。
- `server` / `desktop` / `web` typecheck exit 0；隔离临时目录 Web 构建冒烟 exit 0（1152 文件 / 36,381,291 bytes）。
- 隔离 V2 dev 桌面构建完成，宿主默认目录为空且无合成种子；仓库 `toonflow/data` 未变。
- RR-33：真实 Windows DPAPI + 生产 ACL + SQLite + 重启 + 跨 Provider + HappyWan + 错误/日志/ZIP 脱敏 + 项目数据不变，12 个回归子项全部通过。
- 证据：`verification/evidence/v2-rr30-32-33-pre-release-closure-20261224/`（36 个文件，manifest `ok=true`）。

### 15.4 未改变的限制

- 本轮**没有真实模型/媒体调用**，没有任何能力被标记为 `REAL_E2E_VERIFIED`；真实能力验收仍待负责人授权、测试凭据、费用确认与干净 Windows x64 资源。
- 未构建正式安装包、未做干净机安装、未重跑 RR14-B 39 张截图、未执行数据库迁移；历史测试数据中的合成项不自动清理但继续标注，新安装默认目录为空。
- RR-30/32/33 的工程收口不启动 U5-L3、U5-L4、R4、R5、R6，也不代表 V2.0 可发放内测。
