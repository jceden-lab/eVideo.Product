# eVideo Windows 内测：对话框模型选择器数据链路审计

任务编号：`REAL-MODEL-ACCEPTANCE-01`

最终状态：`CHAT_MODEL_SELECTOR_AUDIT_COMPLETED`

审计日期：2026-12-10（上海）

## 1. 审计边界与基线

### 1.1 工作区基线

- 项目根目录：`E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product`
- 分支：`codex/eVideo-V0.1.0.0`
- HEAD：`4d9c70ab7cc8e04402b9a9f6611a8a13bf2b95ca`
- HEAD 提交：`4d9c70a docs: 补齐模型配置与人工验证记录`
- 工作区状态：仅存在未跟踪目录 `toonflow/tests/`

本轮没有切换项目路径、没有覆盖用户修改、没有修改应用源码、测试代码、SQLite、DPAPI 凭据、模型配置、安装程序或系统 ACL。唯一新增文件是本报告。

### 1.2 读取边界

本轮只读取源码、既有文档和未跟踪的合成测试文件。没有打开或读取真实 `modelCatalog.sqlite`、`settings.json`、DPAPI 密文或真实 API Key；没有调用任何真实模型供应商 API；没有创建真实生成任务。

`AGENTS.md` 当前明确要求本分支不启用真实模型。本次审计只回答“当前链路为什么没有接通”和“需要哪些最小集成”，不把报告当作启用真实模型的授权。

### 1.3 验证记录

现有合成测试执行结果：

```text
bun test tests/modelCatalogA1/modelCatalogA1.test.ts tests/modelCatalogV2/modelCatalogV2.test.ts
29 pass
0 fail
151 expect() calls
```

执行环境：

- Bun：`1.3.13`
- `toonflow/package.json` 声明：`bun@1.4.3`
- 测试文件当前位于未跟踪目录 `toonflow/tests/`，本轮未修改。

另执行了一个完全内存的合成目录探针，没有打开 SQLite 或网络。合成目录包含一个启用中的 OpenAI-compatible Chat 模型，结果为：

```json
{
  "eligible": true,
  "execution": {
    "connectionId": "syntheticConn",
    "modelId": "syntheticChat",
    "remoteModelId": "remote-chat-1",
    "protocolId": "openai-completions",
    "capabilityId": "chat",
    "adapterId": "openaiCompletions",
    "executionKind": "real"
  },
  "chatCandidates": 1,
  "mediaProjectionCount": 0
}
```

这说明 V2 目录本身能够判断 Chat 资格并解析 Chat Adapter，但现有运行态投影没有把 Chat 模型送入文本模型列表或文本执行链。

## 2. 结论摘要

### 2.1 直接现象

对话框中的 `暂无可用模型` 不是模型过滤后的空列表，也不是读取失败后的空态文案。它是 `draftComposer.vue` 模板中的静态文本：

- `toonflow/apps/web/src/components/studio/draftComposer.vue:21-22`
- 模型按钮固定 `disabled`
- 发送按钮固定 `disabled`
- 组件没有模型列表 prop、模型选择状态、加载状态、刷新调用或提交事件

因此，当前 Windows 内测对话入口即使配置了合法 Chat 模型，也不会进入选择器。

### 2.2 运行态原因

即使把 `draftComposer` 接到现有 `modelChoices`，仍然无法解决问题，原因还有两层：

1. Windows 内测桌面网关把 `GET /api/ai/models` 固定返回为空数组，并阻断 `/api/ai` 文本执行接口。见 `toonflow/apps/desktop/src/connection.ts:113-121`。
2. 当前 Chat 运行态仍读取旧 `settings.customProviders`，没有读取本机 SQLite V2 目录。见 `toonflow/apps/server/src/utils/ai/provider.ts:67-70`、`toonflow/apps/server/src/utils/ai/index.ts:20-30,43-60`。

模型配置中心能够显示模型，是因为它直接通过桌面 Bridge 读取 V2 快照；模型选择器所走的 `/api/ai/models` 和 Chat 执行所走的 `/api/ai`、Agent Runtime 并没有走同一条 V2 链路。

### 2.3 默认模型原因

模型配置中心已经能保存 `catalog.defaults.chat`，但当前服务端和对话运行态没有消费该默认项。仓库中读取 `catalog.defaults` 的位置集中在模型目录 UI 和目录操作代码，未发现文本节点、Agent Runtime 或对话框读取 Chat 默认模型的实现。

### 2.4 分类判断

| 分类 | 判断 | 说明 |
| --- | --- | --- |
| A. 已有功能遗漏或 Bug | 部分成立 | 当前可见对话入口的模型选择和发送控件是静态占位实现 |
| B. 已有接口没有正确接通 | 主要成立 | V2 目录、Bridge 和 Chat Adapter 都存在，但 V2 Chat 模型没有投影到 `/api/ai/models` 和 Chat Runtime |
| C. 模型能力、状态或资格过滤错误 | 不成立 | 当前没有真正执行 V2 Chat 资格过滤；合成探针显示合法 Chat 模型可以解析为 `openaiCompletions`。桌面网关的空数组是固定拦截，不是能力过滤 |
| D. 默认模型运行态消费缺失 | 成立 | `catalog.defaults.chat` 有保存和 UI，没有对话默认读取 |
| E. 需要新增模型目录与对话框集成能力 | 有限成立 | 需要补齐最小运行态集成和对话框接线，但不应新建第二套模型目录体系；应复用 V2 目录、Adapter Registry 和现有 `modelPopover`/Agent 通道 |

结论：当前问题的主因是 **B + D**，可见 UI 还有 **A**；不是 **C**。如果产品决定开放真实 Chat 执行，则需要一个有限范围的 **E** 集成工作包，但前提是另行取得真实模型执行授权。

## 3. 对话框模型选择器现状

### 3.1 当前可见对话入口

Windows 内测的工作区对话使用 `projectChat.vue`：

- `toonflow/apps/web/src/components/studio/projectChat.vue:13`
- `toonflow/apps/web/src/components/studio/homeComposer.vue:5-15`
- `toonflow/apps/web/src/pages/workspace/index.vue:51`
- `toonflow/apps/web/src/pages/workspace/components/floatingAgent.vue:30`

`projectChat.vue` 当前只实现：

- 读取历史列表：`/api/agent/list`
- 读取单个历史会话：`/api/agent/get`
- 关闭对话
- 挂载 `draftComposer`

它没有发送处理、模型选择处理或 `/api/agent` 提交处理。`projectChat.vue:33-50` 只有历史和会话读取逻辑，没有 `send`、`submit` 或模型状态。

### 3.2 静态模型控件

`draftComposer.vue` 当前模板：

```vue
<button type="button" class="model" disabled aria-label="选择模型：暂无可用模型">
  暂无可用模型
  <icon-chevron-down :size="12" />
</button>
<button type="button" class="send" disabled aria-label="发送（暂无可用模型）">
  <icon-send-2 :size="16" />
</button>
```

证据：`toonflow/apps/web/src/components/studio/draftComposer.vue:21-22`。

该组件：

- 没有 `modelChoices`、`selectedModel`、`loading` 或 `error` 状态
- 没有调用 `readNodeModels` 或 `refreshModelChoices`
- 没有模型选择下拉框
- 没有发送事件
- 空态不是条件分支，而是静态显示

### 3.3 已存在但未用于当前对话的模型选择器

仓库已有 `modelPopover.vue`，它具备模型列表、供应商分组、推理等级和空态逻辑：

- `toonflow/apps/web/src/components/modelPopover.vue:25`
- `toonflow/apps/web/src/components/modelPopover.vue:75`
- `toonflow/apps/web/src/components/modelPopover.vue:90-97`

它目前用于：

- `toonflow/apps/web/src/components/agent/conversation.vue:42`
- `toonflow/apps/web/src/components/agent/conversation/messageInput.vue:41`
- `toonflow/apps/web/src/components/singleAgentDialog.vue:36`

这些组件不是当前 Windows 内测 `projectChat` 的实际入口。特别是 `singleAgentDialog` 的 `/api/singleAgent/run` 在当前本地内测网关中被阻断。

### 3.4 选择器逐项回答

| 检查项 | 当前实现 | 结论 |
| --- | --- | --- |
| 组件位置 | `draftComposer.vue` 静态按钮；`modelPopover.vue` 是另一套已存在但未挂载的组件 | 当前对话没有真实选择器 |
| 数据来源 | 当前对话没有数据来源；现有 `modelPopover` 来自 `modelChoices` | 数据源未接入当前对话 |
| 加载时机 | 当前对话不加载；现有设置 Store 在 `loadSettings` 时调用 `refreshModelChoices` | 当前对话没有加载生命周期 |
| 刷新机制 | 当前对话没有刷新；`readNodeModels` 有 30 秒缓存、focus/visibility 检查和订阅通知 | 当前对话没有刷新入口 |
| 默认模型读取 | 当前对话不读取；`modelPopover` 在空选择时选第一个列表项 | 没有读取 `catalog.defaults.chat` |
| 选择状态管理 | 当前对话没有状态；现有 `conversation` 使用 JSON `[providerId, modelId]` | 当前对话没有选择状态 |
| 空态判断 | 当前对话无判断，始终显示静态文本；现有 `modelPopover` 才判断 `!modelChoices.length` | `暂无可用模型` 不是数据空态 |
| 选择后传递 | 当前对话没有传递；现有 `conversation` 在提交时发送 `providerId/modelId` | 当前对话没有业务传递链 |

## 4. 模型配置中心到 SQLite V2

### 4.1 配置入口

Windows 内测设置页只挂载本机 `modelCatalog` 面板，不挂载旧 `languageModel` 和 `mediaModel` 面板：

- `toonflow/apps/web/src/components/settings/index.vue:113-124`

这解释了为什么用户看到的“模型配置中心”实际对应 V2 模型目录，而不是旧的文本模型设置页。

### 4.2 UI 读取和保存

`catalogPanel.vue` 通过 `readCatalog` 读取快照，通过 `saveCatalog` 保存变更：

- `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue:441`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue:463`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPreview.ts:62-69`

在 Windows 桌面中，`catalogPreview.ts` 检测到 `window.evideoModelCatalog` 后走 Bridge；没有 Bridge 时只是浏览器预览数据。

### 4.3 Desktop Bridge 和 SQLite

调用链：

```text
catalogPanel.vue
  -> catalogPreview.ts readCatalog/saveCatalog
  -> window.evideoModelCatalog.request("read"/"save")
  -> modelCatalogBridge.ts
  -> openModelCatalog(...)
  -> localModelCatalog/modelCatalog.sqlite
```

关键位置：

- `toonflow/apps/desktop/src/modelCatalogBridge.ts:76-92`
- `toonflow/apps/desktop/src/modelCatalogBridge.ts:107-108`
- `toonflow/apps/desktop/src/modelCatalogStore.ts`
- `toonflow/packages/modelCatalog/catalog.ts`

桌面 Bridge 在 `localStore()` 第一次被调用时创建 `openModelCatalog`，并把 `read`、`readSecret` 挂到进程内 Host：

```ts
setLocalModelCatalogHost({ read: store.read, readSecret: store.readSecret });
```

位置：`toonflow/apps/desktop/src/modelCatalogBridge.ts:92`。

### 4.4 Bridge 挂载时机风险

`registerModelCatalog` 注册时不会立即调用 `localStore()`；只有 Bridge 收到 `read`、`save`、`discover` 或 `test` 请求时才创建 Host。见 `modelCatalogBridge.ts:76-92,107-109`。

这意味着应用启动后，如果用户不先打开模型配置中心，服务端进程可能暂时没有 `LocalModelCatalogHost`。媒体运行态当前也受这个时序影响；Chat 运行态则根本没有读取该 Host。

### 4.5 V2 数据模型

V2 目录的关键身份字段是：

- `Connection.id`
- `Model.id`：本地稳定模型 ID，用于目录引用
- `Model.remoteModelId`：真正发给上游的远端模型 ID
- `ModelReference = { connectionId, modelId }`

证据：`toonflow/packages/modelCatalog/catalogV2.ts` 中的 `Connection`、`Model`、`ModelReference` 定义。

这与旧文本链路的字段并不相同。旧链路使用：

- `providerId`
- `provider.models[].id`
- 请求参数中的 `providerId` 和 `modelId`

如果未来把 V2 模型直接塞进旧 `modelChoices`，不能把 V2 的 `Model.id` 误当成旧链路的远端模型 ID；必须保留 `connectionId + Model.id` 的选择身份，并在实际请求时使用 `remoteModelId`。

## 5. 运行态实际链路

### 5.1 现有文本模型列表

现有 `modelChoices` 的数据链：

```text
stores/settings.ts modelChoices
  -> refreshModelChoices
  -> readNodeModels("language")
  -> GET /api/ai/models
  -> server listAiModels
  -> getConfiguredProviders
  -> settings.customProviders
```

关键证据：

- `toonflow/apps/web/src/stores/settings.ts:223`
- `toonflow/apps/web/src/stores/settings.ts:229-237`
- `toonflow/apps/web/src/stores/settings.ts:273-286`
- `toonflow/packages/nodeScaffold/src/modelCatalog.ts:47-55`
- `toonflow/apps/server/src/utils/ai/index.ts:43-60`
- `toonflow/apps/server/src/utils/ai/provider.ts:67-70`

`readNodeModels` 的缓存和刷新规则：

- 缓存有效期 30 秒：`modelCatalog.ts:7`
- 读取时按需刷新：`modelCatalog.ts:47-55`
- focus、visibilitychange、provider-config-changed 触发失效或刷新
- `modelPopover` 打开时调用 `refreshModelChoices()`，但没有强制 `fresh=true`

### 5.2 Windows 内测网关的硬拦截

当前桌面本地内测网关明确只开放媒体模型接口：

```ts
gateway.get("/api/ai/media/models", (req, res, next) => app(req, res, next));
gateway.post(["/api/ai/media/generate", "/api/ai/media/tasks/status", "/api/ai/media/tasks/cancel"], ...);
gateway.get("/api/ai/models", (_req, res) => { res.json({ code: 200, data: [] }); });
gateway.use(["/api/ai", "/api/channel", "/api/providers", "/api/agent/create", "/api/agent/answer", "/api/singleAgent/run", ...], (_req, res) => {
  res.status(403).json({ code: 403, message: translateMessage("eVideo 内测版只提供本地创作，未开放此功能") });
});
```

位置：`toonflow/apps/desktop/src/connection.ts:113-121`。

这不是资格过滤，而是当前构建的明确边界。它导致：

- `/api/ai/models` 永远返回 `[]`
- `/api/ai/generate` 不可用
- `/api/agent/create` 和 `/api/agent/answer` 不可用
- `/api/singleAgent/run` 不可用

因此，即使模型配置中心里有一个完全合法的 Chat 模型，现有 `modelChoices` 也拿不到它。

### 5.3 现有 Chat 执行仍读旧 Provider

现有 Agent 模型的入口：

```text
createAgentModel(providerId, modelId)
  -> getAgentModelConfiguration
  -> getConfiguredModel
  -> getConfiguredProviders
  -> settings.customProviders
```

证据：

- `toonflow/apps/server/src/agent/runtime/model.ts:8-10`
- `toonflow/apps/server/src/agent/runtime/model.ts:26-27`
- `toonflow/apps/server/src/utils/ai/index.ts:20-30`
- `toonflow/apps/server/src/utils/ai/provider.ts:67-70`

`getConfiguredModel` 查找的是旧 `provider.models.find(item => item.id === modelId)`，不是 V2 的 `connectionId/modelId`，也没有读取 V2 的 `remoteModelId` 或 DPAPI 密钥。

### 5.4 V2 媒体链路已经接通，Chat 链路没有

媒体侧已有明确投影：

- `toonflow/apps/server/src/utils/media/generation.ts:88-91`
- `toonflow/apps/server/src/utils/media/localProviders.ts:117-120`
- `toonflow/packages/modelCatalog/media.ts:193-213`

`projectLocalMediaV2` 只接受 `image` 和 `video` capability：

```ts
if (capability.id !== "image" && capability.id !== "video") return [];
```

位置：`toonflow/packages/modelCatalog/media.ts:203`。

因此：

- 媒体运行态可以从 V2 Host 读取快照并投影 Kling/图片/视频模型
- Chat 没有对应的 `projectLocalChatV2` 或等价函数
- 在 `apps/server/src/utils/ai`、`apps/server/src/agent`、`apps/server/src/routes/ai`、`apps/server/src/routes/agent` 中检索 `getLocalModelCatalogHost`、`readSecret`、`createExecutionSnapshot` 没有命中 Chat 侧消费点

## 6. Chat 资格判断

### 6.1 V2 的核心资格函数

V2 的 `isDefaultReferenceEligible` 检查：

- Connection 存在
- Connection 已启用
- Connection 未归档
- Model 存在
- Model 已启用
- Model 未归档
- Model 声明目标 capability
- 当前 buildScope 能解析出唯一 Adapter

位置：`toonflow/packages/modelCatalog/catalogV2.ts:635-650`。

`createExecutionSnapshot` 还会返回：

- `connectionId`
- `modelId`
- `remoteModelId`
- `displayName`
- `protocolId`
- `capabilityId`
- `profile`
- `adapterId`
- `executionKind`

位置：`toonflow/packages/modelCatalog/catalogV2.ts:601-633`。

### 6.2 Chat 条件和 Adapter

Chat 协议与 Adapter：

- `openai-completions` 支持 `chat`，Adapter 为 `openaiCompletions`
- `openai-responses` 支持 `chat`，Adapter 为 `openaiResponses`
- `anthropic-messages` 支持 `chat`，Adapter 为 `anthropicMessages`

证据：`toonflow/packages/modelCatalog/protocolRegistryA1.ts:75-166`。

Kling 协议：

- `kling-video` descriptor 只声明 `image` 和 `video`
- Kling Adapter 只注册图片和视频能力
- 因此 Kling Connection 下的模型不能声明 Chat
- 但这不是“Kling 供应商一律排除”，而是“该 Connection 的协议不支持 Chat”

证据：`toonflow/packages/modelCatalog/protocolRegistryA1.ts:108-193`。

### 6.3 选择器应采用的过滤条件

如果后续接入 Chat 选择器，建议按以下条件判断，而不是按供应商名称判断：

| 条件 | 是否应过滤 | 依据 |
| --- | --- | --- |
| Connection 已启用 | 是 | V2 `isDefaultReferenceEligible` |
| Connection 未归档 | 是 | V2 `isDefaultReferenceEligible` |
| Model 已启用 | 是 | V2 `isDefaultReferenceEligible` |
| Model 未归档 | 是 | V2 `isDefaultReferenceEligible` |
| 声明 `chat` capability | 是 | V2 capability 检查 |
| Protocol 支持 Chat | 是 | `protocolDescriptors` |
| Adapter 可唯一解析 | 是 | `resolveAdapter` |
| 需要 Profile 时必须匹配 | 是 | `resolveAdapter` |
| Endpoint 有效 | 配置保存时必须通过 | `assertConnection` / canonical endpoint |
| 凭据符合运行要求 | 运行前必须确认 | 当前 UI 只看 `credentialStatus === "stored"`；核心 eligibility 尚未包含凭据检查 |
| 标记为可执行 | 是 | `createExecutionSnapshot` 和 Adapter 注册 |
| 供应商名称不是 Kling | 否 | 没有供应商级 Chat 排除规则 |

特别说明：

- Image-only 或 Video-only 模型不能进入 Chat 选择器，因为它们没有 `chat` capability。
- 一个模型可以同时声明 Chat 和 Vision，但 Chat 选择器只要求 `chat`。
- Kling 连接下的视频模型不能因为“供应商是 Kling”被整体误判为 Chat；它们本来就只声明媒体能力。
- 凭据检查当前是 UI 层条件，不是 `defaultCandidates` 的核心资格条件。后续如果新增 Chat 投影，必须把 `credentialRequired` 和 `credentialStatus` 纳入列表与运行前解析，不能只依赖 `defaultCandidates`。

## 7. 默认模型

### 7.1 配置中心已经实现

模型配置中心的默认模型页读取 `catalog.defaults[role.id]`，显示五类默认项，并允许保存：

- `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue:168-202`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue:314-322`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue:577-586`

默认候选使用 `defaultCandidates`，并且 UI 额外过滤了需要凭据但状态不是 `stored` 的模型：

- `catalogPanel.vue:319-322`

### 7.2 默认模型保存语义

默认引用以 V2 `ModelReference` 保存：

```json
{
  "connectionId": "eVideo...",
  "modelId": "local-stable-id"
}
```

`applyCatalogChange` 的 `kind: "default"` 会校验模型是否对目标 capability 可执行：

- `toonflow/packages/modelCatalog/catalogOperations.ts`

如果 Connection 或 Model 被停用、归档或不再能解析 Adapter，目录操作会清除受影响的默认项，并要求显式确认；不会自动换成另一个模型。

### 7.3 默认模型没有运行态消费者

当前检索结果：

- `apps/server`、`apps/web` 的普通运行态代码没有读取 `catalog.defaults`
- `apps/server/src/agent` 没有读取 Chat 默认模型
- 对话 `conversation.vue` 初始模型来自 pending message、已有会话或 `initialModel`
- 没有已有会话时，`modelPopover` 会选择列表第一项，而不是 V2 默认项

证据：

- `toonflow/apps/web/src/components/agent/conversation.vue:121-124`
- `toonflow/apps/web/src/components/modelPopover.vue:90-91`
- `toonflow/apps/server/src/agent/runtime/sessions.ts:592-612`

因此，默认模型当前是“配置数据和 UI 状态”，不是“对话运行态默认值”。如果只复用现有 `modelPopover` 而不改默认读取逻辑，它会静默选择第一个模型，违背配置中心“未配置的类型不会自动替换”的语义。

### 7.4 失效回退

配置中心的行为是明确的：

- 默认项失效时清除默认项
- 不自动替换为另一个模型
- 用户需要重新选择

当前运行态没有实现这套语义，因为它没有读取默认项。后续接入时应保留“失效后明确提示并让用户重选”，不要静默选择第一个可用模型。

## 8. 真实模型执行链

### 8.1 旧文本执行链

旧链路：

```text
conversation.vue / singleAgentDialog.vue
  -> modelChoices
  -> selectedModel JSON [providerId, modelId]
  -> POST /api/agent 或 /api/singleAgent/run
  -> getConfiguredModel(providerId, modelId)
  -> getConfiguredProviders()
  -> settings.customProviders
  -> pi-ai / ModelRuntime
```

关键位置：

- `toonflow/apps/web/src/components/agent/conversation.vue:233-240`
- `toonflow/apps/web/src/components/agent/conversation.vue:529-537`
- `toonflow/apps/web/src/components/singleAgentDialog.vue:221-232`
- `toonflow/apps/server/src/routes/ai/generate.ts:65`
- `toonflow/apps/server/src/agent/runtime/model.ts:8-10`

这条链路在非内测环境理论上可以执行真实文本模型，但在当前 `localAlpha` 网关中：

- `/api/ai` 被阻断
- `/api/agent/create` 被阻断
- `/api/agent/answer` 被阻断
- `/api/singleAgent/run` 被阻断

### 8.2 V2 Chat 执行链

V2 已有执行快照和静态 Adapter：

```text
CatalogSnapshotV2
  -> createExecutionSnapshot(catalog, { connectionId, modelId, capabilityId: "chat" })
  -> protocolId / adapterId / executionKind
```

但它没有接入：

- `listAiModels`
- `getConfiguredModel`
- `getAgentModelConfiguration`
- `createAgentModel`
- `modelChoices`
- `draftComposer` / `projectChat`

### 8.3 DPAPI 凭据

V2 Host 暴露 `readSecret(connectionId)`：

- `toonflow/packages/modelCatalog/host.ts`
- `toonflow/apps/desktop/src/modelCatalogStore.ts`

但文本运行态没有调用它。旧文本链路从 `settings.customProviders[].apiKey` 取密钥，V2 的 `credentialStatus` 只投影为 `stored` 或 `unavailable`，不会把密钥返回给 Renderer。

结论：

- 如果后续接入 V2 Chat 执行，必须在 Host 侧读取并只在内存中短暂使用 DPAPI 解密的密钥
- 不能把密钥复制到 `settings.customProviders`
- 不能把明文密钥写回 Renderer、日志、项目或测试 fixture

### 8.4 Synthetic、Builtin、Real 的区分

当前 V2 媒体侧：

- `executionKind: "real"`：真实静态 Adapter，例如 Kling
- `executionKind: "synthetic"`：测试用回环 Adapter，例如 loopback image/video
- `source: "builtin"`：Kling 内置模型发现结果

当前 Chat 侧：

- 三个 Chat Adapter 都是 `real`
- 没有 Chat synthetic Adapter
- 因此不能把 Chat 模型误标为合成执行

当前 Windows 内测模型配置中心允许用户配置 Chat/Vision，但网关禁止真实文本执行。这是“配置面可编辑、执行面未开放”的状态，不是“模型已进入真实执行链”。

## 9. 为什么实际配置的模型没有进入选择器

按调用顺序，问题有四层：

### 第一层：选择器没有读取数据

`draftComposer.vue:21-22` 是静态占位按钮，不读取任何模型列表。因此即使后端返回模型，当前可见对话也不会显示。

### 第二层：网关固定返回空列表

即使改成读取 `modelChoices`，Windows 内测网关仍固定返回：

```json
{ "code": 200, "data": [] }
```

见 `toonflow/apps/desktop/src/connection.ts:118`。

### 第三层：V2 Chat 没有投影到文本列表

即使去掉网关的空响应，`listAiModels` 仍只读取 `settings.customProviders`。模型配置中心保存的是 V2 SQLite 目录，二者没有同步或投影。

### 第四层：Chat 运行态没有 V2 Resolver

即使列表出现模型，`getConfiguredModel` 仍只按旧 Provider 查找。V2 的 `connectionId`、`Model.id`、`remoteModelId` 和 DPAPI 凭据没有进入文本请求执行入口。

因此当前现象不是“模型目录中有 Chat 模型但被错误过滤”，而是“配置目录、模型列表、默认模型和 Chat 执行链没有接成同一条链”。

## 10. 当前实现与缺失实现对照

| 层级 | 当前实现 | 缺失或错误 | 证据 |
| --- | --- | --- | --- |
| 模型配置中心 UI | 可新增、编辑、启停、归档、设置默认 | 没有发布运行态目录事件 | `catalogPanel.vue:441-463` |
| V2 SQLite | 已保存 Connection、Model、defaults、DPAPI 索引 | 没有 Chat 运行态投影 | `modelCatalogStore.ts`、`catalogV2.ts` |
| Desktop Bridge | 可读快照和密钥 | Host 延迟挂载；没有 Chat 缓存失效通知 | `modelCatalogBridge.ts:76-92` |
| 文本模型列表 | 旧 `settings.customProviders` | 不读取 V2 | `utils/ai/provider.ts:67-70`、`utils/ai/index.ts:43-60` |
| 文本 Resolver | 旧 Provider/Model 查找 | 不解析 V2 Connection、remoteModelId、Adapter | `utils/ai/index.ts:20-30` |
| Agent Runtime | `getConfiguredModel` + `ModelRuntime` | 不读取 V2 DPAPI 凭据 | `agent/runtime/model.ts:8-10` |
| 默认模型 | V2 UI 和保存已实现 | 运行态没有消费者 | `catalogPanel.vue:314-322` |
| 对话框选择器 | 静态 `暂无可用模型` | 没有列表、加载、选择、刷新 | `draftComposer.vue:21-22` |
| 对话提交 | `projectChat` 只读历史 | 没有发送和模型传递 | `projectChat.vue:33-50` |
| 桌面网关 | 只开放媒体接口 | `/api/ai/models` 固定空，文本接口 403 | `connection.ts:113-121` |

## 11. 是否需要新开发

### 11.1 不需要新做一套模型目录

现有 V2 目录已经具备：

- Connection / Model / defaults 数据模型
- Chat capability 和静态 Adapter Registry
- 默认资格判断
- Execution Snapshot
- DPAPI 凭据索引和 Host 读取接口
- 媒体侧可复用的投影模式

因此不应新建第二套模型管理体系，也不应把 V2 数据复制回 `settings.customProviders`。

### 11.2 需要新增的是运行态集成切片

如果负责人批准开放真实 Chat 执行，最小技术切片应包括：

1. 从 V2 Snapshot 投影 Chat 模型列表，并保留 `connectionId`、本地 `modelId`、`remoteModelId`。
2. 把 V2 投影接入 `/api/ai/models` 或一个专用的只读 Chat 目录接口。
3. 在 Chat Resolver 中解析 V2 Connection、Adapter 和 DPAPI 凭据。
4. 把默认 `catalog.defaults.chat` 作为无会话、无用户选择时的默认解析结果。
5. 把当前 `projectChat` 接入真实选择器和提交业务。
6. 给模型目录保存增加文本模型缓存失效和重新读取机制。
7. 在单独授权下调整桌面网关的文本接口边界。

其中第 7 项涉及当前分支的真实模型执行边界，不能在本审计中实施，也不能以修 UI 为理由顺带放开。

## 12. 最小修改文件清单

以下是建议范围，不是本轮已修改内容。

### 必需范围

| 文件 | 作用 |
| --- | --- |
| `toonflow/packages/modelCatalog/chat.ts`（新文件，若需要投影函数） | 复用 `createExecutionSnapshot`，只投影 `capabilityId === "chat"` 的启用模型 |
| `toonflow/apps/server/src/utils/ai/index.ts` | `listAiModels` 和 `getConfiguredModel` 增加 V2 Host 分支 |
| `toonflow/apps/server/src/agent/runtime/model.ts` | Agent 创建时使用统一 Chat Resolver，而不是只走旧 Provider |
| `toonflow/apps/desktop/src/modelCatalogBridge.ts` | 启动时挂载 Host，保存后通知文本目录失效；保持密钥只在 Host 侧读取 |
| `toonflow/apps/web/src/stores/settings.ts` | `modelChoices` 接收 V2 Chat 投影；提供默认模型和失效刷新 |
| `toonflow/apps/web/src/components/studio/draftComposer.vue` | 用现有 `modelPopover` 或等价控件替换静态按钮，增加选择状态和发送事件 |
| `toonflow/apps/web/src/components/studio/projectChat.vue` | 接入发送处理，把选中模型的 `connectionId/modelId` 交给对话业务 |

### 条件范围

| 文件 | 条件 |
| --- | --- |
| `toonflow/apps/desktop/src/connection.ts` | 只有负责人另行批准真实 Chat 执行后，才调整 `/api/ai/models` 和文本接口的本地网关策略 |

如果本轮只要求“让配置模型可见但不可执行”，则可以不改 `connection.ts`，但必须把 Chat 模型标成“仅配置/当前未开放”，不能显示为可发送的真实模型。该方案不能完成真实模型业务验收。

## 13. 自动化测试建议

本轮不新增测试代码。建议由软测或后续授权实现使用隔离合成数据补充以下测试。

### 13.1 V2 Chat 投影

- 一个启用 OpenAI-compatible Connection + 一个 `chat` 模型，应出现在 Chat 投影中
- 同一模型声明 `chat` 和 `vision`，应只作为 Chat 候选项一次
- Image-only 模型不应出现在 Chat 投影中
- Video-only 模型不应出现在 Chat 投影中
- Kling Connection 下的视频模型不应出现在 Chat 投影中
- Kling Connection 下人为声明 `chat` 时，应被协议能力校验拒绝
- 停用 Connection 应排除
- 归档 Connection 应排除
- 停用 Model 应排除
- 归档 Model 应排除
- 无法解析 Adapter 的模型应排除
- 缺凭据的模型应在列表和提交前给出明确状态

### 13.2 默认模型

- `catalog.defaults.chat` 存在且可执行时，无会话对话应默认选中该模型
- 默认模型被停用或归档后，应提示并让用户重选
- 默认模型失效时不得静默选第一个模型
- 用户手动选择的模型应优先于默认模型
- 新建会话不应把旧会话的模型错误继承

### 13.3 Bridge 和缓存

- 应用启动后不打开模型配置中心，Chat 目录仍可读取
- 保存 V2 模型后，文本目录缓存应立即失效
- 30 秒 TTL 到期后可重新读取
- focus/visibilitychange 能触发重读
- Bridge 错误不会把空数组伪装成“没有模型”，应区分读取失败
- Renderer 不会收到明文 API Key

### 13.4 执行解析

- 选择 `connectionId + Model.id` 后，Resolver 使用 `remoteModelId` 发请求
- V2 DPAPI `readSecret` 只在 Host 侧读取
- Adapter 解析为 `openaiCompletions`、`openaiResponses` 或 `anthropicMessages`
- 凭据不可打开时返回明确错误，不发起请求
- Synthetic 和 Real 来源不混淆
- 任何测试都只使用合成 Endpoint、合成密钥或回环服务

### 13.5 网关边界

- 当前内测网关测试：`/api/ai/models` 为空，文本接口 403
- 获批后测试：仅允许批准的本地 V2 Chat 目录和回环/合成执行路径
- 未获批准时不得添加真实供应商网络测试

## 14. 真实 API 调用边界

本轮没有调用任何真实供应商 API，没有产生费用，没有读取真实密钥。

当前代码边界如下：

- 媒体侧：本机模型目录可以开放 Kling 静态媒体接口，但真实调用仍需单独授权。
- 文本侧：Windows 内测 `localAlpha` 明确阻断 `/api/ai` 和 `/api/singleAgent/run`。
- Chat 模型：当前只处于配置面，未进入真实运行态。

后续任何真实 Chat 执行验收必须单独满足：

1. 负责人明确批准真实模型执行。
2. 使用隔离 Windows 开发机或干净机。
3. 只使用批准的本机配置和合成输入。
4. 明确记录 Endpoint、回环/出网边界和费用边界。
5. 不记录 API Key、DPAPI 密文或真实会话内容。
6. 不以编译通过、选择器可点击或模型列表非空代替真实请求证据。

## 15. 最终结论

当前 `暂无可用模型` 的根因不是 Chat 能力过滤错误，也不是 Kling 供应商被整体排除。根因按优先级是：

1. 当前对话的模型按钮和发送按钮是静态占位实现。
2. Windows 内测网关固定返回空文本模型列表，并阻断文本执行接口。
3. 本机 SQLite V2 目录没有投影到 Chat 模型列表和 Chat Resolver。
4. `catalog.defaults.chat` 只有配置面和持久化，没有对话运行态消费。

因此，当前状态应判定为：

```text
CHAT_MODEL_SELECTOR_AUDIT_COMPLETED
```

本轮只读审计结束，不实施修复，等待负责人审阅。
