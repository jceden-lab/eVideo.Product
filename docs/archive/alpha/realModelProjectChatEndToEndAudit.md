# eVideo 真实模型业务验收：项目对话全链路审计

任务编号：`REAL-MODEL-ACCEPTANCE-03`

审计日期：2026-12-10（上海）

最终状态：`PROJECT_CHAT_END_TO_END_AUDIT_COMPLETED`

## 1. 审计基线

### 1.1 工作区

- 唯一审计路径：`E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product`
- 当前分支：`codex/eVideo-V0.1.0.0`
- HEAD：`4d9c70ab7cc8e04402b9a9f6611a8a13bf2b95ca`
- HEAD 提交：`docs: 补齐模型配置与人工验证记录`
- 审计开始时工作区已有未跟踪内容：
  - `docs/realModelChatSelectorAudit.md`
  - `toonflow/tests/`

本轮没有覆盖上述已有内容，没有修改应用源码、测试代码、SQLite、DPAPI 凭据、模型配置或安全配置。唯一新增文件是本报告。

### 1.2 读取与执行边界

- 没有读取真实 `modelCatalog.sqlite`、`settings.json`、DPAPI 密文或 API Key。
- 没有调用任何真实模型供应商 API。
- 没有发送真实 Chat 请求，没有创建真实生成任务。
- 没有启动或安装应用，没有修改本地数据库。
- 本机 Bun 为 `1.3.13`，但 `toonflow/package.json` 声明 `packageManager: bun@1.4.3`；为避免用非锁定工具产生不可比结果，本轮未执行测试或构建。
- 结论以当前源码、Git 历史和用户提供的两张实际界面截图为证据。截图显示：
  - 首页发送控件禁用，模型文案为“暂无可用模型”。
  - 项目画布右侧 AI 对话面板为空，模型文案同样为“暂无可用模型”。
  - 这与源码中的静态禁用实现一致。

### 1.3 优先结论

当前 Windows 内测版本没有形成用户要求的单条业务链：

```text
首页提交创作想法
  -> 创建或关联项目
  -> 创建或关联项目会话
  -> 保存首条用户消息
  -> 导航到项目画布
  -> 自动打开 AI 对话
  -> 加载同一会话
```

实际实现是：

```text
首页选择已有项目目录
  -> 可点击“打开项目画布”
  -> 打开项目画布
  -> AI 对话默认关闭
  -> 项目对话只提供历史读取
  -> 没有新建、发送、生成或首条消息传递
```

这不能认定为“原有对话链路正常”，也不能认定为“真实模型只差放开网关”。

问题分类：

| 分类 | 判断 | 说明 |
| --- | --- | --- |
| A. 原有功能正常，无需修改 | 不成立 | 首页请求传递、项目对话发送、自动打开均未接通 |
| B. 原有功能存在回归 | 部分成立 | Windows 工作台改造引入静态草稿组件，未沿用仓库已有的 `pendingAgentMessage` 和 Agent 会话组件 |
| C. 已有接口存在，但缺少接线 | 主要成立 | Agent 会话、持久化、流式生成、停止、模型配置中心和 V2 Chat 解析能力均已有代码，但当前 Windows 对话 UI 没有调用 |
| D. 真实模型运行态能力缺失 | 成立 | V2 Chat 模型不能进入当前 Chat 列表，V2 Resolver 未接入 Agent Runtime |
| E. 安全边界阻止真实执行 | 成立且存在边界不一致 | 网关阻断部分接口，但 `/api/agent` 本身未被拦截；不能把当前状态简单描述为“所有文本请求已被阻断” |

## 2. 当前实际产品业务流程

### 2.1 当前 Windows 首页

Windows 内测首页挂载的是 `homeComposer.vue`：

- `toonflow/apps/web/src/pages/home/index.vue:14`
- `toonflow/apps/web/src/pages/home/index.vue:268-270`
- `toonflow/apps/web/src/components/studio/homeComposer.vue:5-15`

首页只有两类实际动作：

1. 通过 `workspacePicker` 选择项目目录。
2. 点击“打开项目画布”，触发 `openProject(directory)`。

`homeComposer.vue` 的输入区来自 `draftComposer.vue`，但发送按钮固定禁用：

```vue
<button type="button" class="model" disabled>暂无可用模型</button>
<button type="button" class="send" disabled><icon-send-2 /></button>
```

证据：

- `toonflow/apps/web/src/components/studio/draftComposer.vue:21-22`
- 组件没有 `send`、`submit`、`createProject` 事件。
- `defineExpose({ focus, append })` 只暴露聚焦和追加文本。
  证据：`toonflow/apps/web/src/components/studio/draftComposer.vue:58-63`

因此首页当前不能通过输入创作想法提交请求。

### 2.2 历史代码里的请求桥接痕迹

仓库中存在 `pendingAgentMessage` 类型和消费代码：

- `toonflow/apps/web/src/stores/workspace.ts:27`
- `toonflow/apps/web/src/components/agent/conversation.vue:120-124`
- `toonflow/apps/web/src/components/agent/conversation.vue:703-710`

`pendingAgentMessage` 的结构包含：

```ts
{
  directory: string;
  prompt: string;
  attachments?: AgentAttachment[];
  model: string;
  reasoningEffort: string;
}
```

但当前源码中没有任何业务代码给它赋值。唯一写入是 `openProject()` 把它清空：

```ts
async function openProject(...) {
  project.value = await addProject(...);
  pendingAgentMessage.value = null;
}
```

证据：`toonflow/apps/web/src/stores/workspace.ts:60-63`。

历史提交 `d6b9dc2^` 的首页曾有 `createProject(request?: NonNullable<typeof workspaceStore.pendingAgentMessage>)`，并在 `openProject()` 后把请求写入 pending：

- 历史文件 `toonflow/apps/web/src/pages/home/index.vue:171-190`

当前 `d6b9dc2` 后的活动首页改为 `homeComposer -> openHomeProject -> createProject(intent, directory)`，没有请求参数：

- `toonflow/apps/web/src/pages/home/index.vue:268-300`

结论：

- 这不是一个已完成的首页请求链。
- 这是一段“有消费端、没有生产端”的未接线状态。
- 当前 Windows 实现没有复用历史请求桥接。

### 2.3 项目创建或关联

当前 `openHomeProject(directory)` 调用：

```ts
async function openHomeProject(directory: string) {
  if (directory) await createProject('openOrCreate', directory);
}
```

证据：`toonflow/apps/web/src/pages/home/index.vue:268-270`。

`createProject()` 的实际行为：

1. `checkProjectDirectory()` 校验目录。
2. `useWorkspaceFiles(checked).list()` 读取目录。
3. 空目录时写入 `画布1.json`。
4. `workspaceStore.openProject()` 写入 Pinia 项目列表。
5. `enterWorkspace()` 进入 `/workspace`。

证据：

- `toonflow/apps/web/src/pages/home/index.vue:272-289`
- `toonflow/apps/web/src/stores/workspace.ts:48-62`

项目记录不是独立数据库实体。当前“项目”主要是：

- 本地文件系统目录；
- Pinia `projectList`；
- `toonflow.projectList` 持久化键。

证据：`toonflow/apps/web/src/stores/workspace.ts:78-82`。

### 2.4 导航到项目画布

`enterWorkspace('homeComposer')` 只做两件事：

- 设置 `entryOrigin = 'homeComposer'`；
- 路由到 `/workspace`，或如果已在工作区则调用 `showCanvas()`。

证据：`toonflow/apps/web/src/pages/home/index.vue:210-217`。

参数传递只包括：

- `entryOrigin`，用于项目页返回按钮文案；
- Pinia 中持久化的当前 `project`。

没有传递：

- 首条消息；
- 会话 ID；
- 模型引用；
- 是否自动打开对话；
- 目标会话文件。

### 2.5 项目画布初始化与对话面板

项目画布右侧面板初始状态：

```ts
const drawerPage = ref<DrawerPage>();
```

证据：`toonflow/apps/web/src/pages/workspace/index.vue:248`。

初始化没有自动打开 `chat`：

- `switchPanel()` 只有用户在点击抽屉、对话按钮或显式辅助页参数时写入 `drawerPage`。
- 证据：`toonflow/apps/web/src/pages/workspace/index.vue:486-507`

`toggleDrawer()` 默认打开上一次记忆的页面，默认值是 `document`：

```ts
const page = lastDrawerPageByDirectory.get(projectDirectory.value) ?? 'document';
```

证据：`toonflow/apps/web/src/pages/workspace/index.vue:287-290`。

`lastDrawerPageByDirectory` 是模块内的内存 `Map`：

- `toonflow/apps/web/src/pages/workspace/index.vue:165-167`

它不是持久状态，刷新或重启后不会恢复。

结论：当前首页进入项目后不会自动打开 AI 对话。

### 2.6 首页 10 步业务检查

| 检查项 | 当前结果 | 证据 |
| --- | --- | --- |
| 1. 首页提交事件 | 不存在 | `draftComposer.vue:21-22,58-63` |
| 2. 创建或选择项目 | 只能选择已有目录，空目录可初始化项目 | `homeComposer.vue:43-47`、`pages/home/index.vue:272-289` |
| 3. 首页消息传到项目 | 不传递 | `pages/home/index.vue:210-217,268-300` |
| 4. 创建项目会话 | 不创建 | `projectChat.vue` 没有 create 调用 |
| 5. 保存首条消息 | 不保存 | 当前没有发送请求，服务端不会进入 Agent Runtime |
| 6. 导航参数 | 只有 `entryOrigin` 和 Pinia 当前项目 | `pages/home/index.vue:210-217` |
| 7. 项目画布初始化 | 初始化画布，不初始化对话 | `workspace/index.vue:248,287-290` |
| 8. 自动打开对话 | 不自动 | `workspace/index.vue:248,287-300` |
| 9. 项目与会话关联 | 代码约定是项目目录下 `.agent/sessions/*.jsonl`，但首页不会产生会话 | `agent/runtime/sessions.ts:430-449` |
| 10. 首条消息丢失或重复 | 当前是必丢失；没有重复风险，因为没有发送 | 静态发送按钮与无调用链 |

### 2.7 首条消息未来接线时必须处理的丢失风险

现有 `conversation.vue` 的 pending 消费逻辑是：

```ts
workspaceStore.pendingAgentMessage = null;
void submitMessage();
```

证据：`toonflow/apps/web/src/components/agent/conversation.vue:702-710`。

风险：

- 如果模型列表尚未就绪，`submitMessage()` 会因为 `selectedModelChoice` 为空提前返回，但 pending 已经被清空，首条消息会丢失。
- 当前 `workspaceStore.openProject()` 会清空 pending；如果将来先设置 pending 再调用 `openProject()`，首条消息会被清掉。
- 首页提交必须具备一次性的 request ID 或提交状态，不能用“写入全局 ref 后等待 watcher”作为唯一持久点。

当前没有实际重复发送风险，因为根本没有发送入口；但恢复链路时必须同时处理“只消费一次”和“失败后保留草稿”两个条件。

## 3. 项目对话与会话持久化

### 3.1 已有正确的持久化基础

仓库现有 Agent 会话使用 JSONL，不另建数据库：

- 会话目录：`<项目目录>/.agent/sessions`
- 会话文件：`*.jsonl`
- 会话创建：`createAgentConversation()`
- 首次会话头写入：`writeWorkspaceFile(..., { exclusive: true })`
- 列表：`listAgentSessions()`
- 读取：`getAgentSession()`

证据：

- `toonflow/apps/server/src/agent/runtime/sessions.ts:401-415`
- `toonflow/apps/server/src/agent/runtime/sessions.ts:430-449`
- `toonflow/apps/server/src/agent/runtime/sessions.ts:445-620`

`createAgentConversation()` 会立即写入会话头和空会话入口，因此空会话也能被历史列表发现：

证据：`toonflow/apps/server/src/agent/runtime/sessions.ts:412-414`。

Agent Run 会：

- 通过 `SessionManager.create()` 创建新会话或 `SessionManager.open()` 打开旧会话；
- 将用户消息和模型变更追加到同一历史；
- 将生成的 assistant 消息写入同一 `SessionManager`；
- 把用户消息、流式文本、工具事件、统计信息和完成状态发出。

证据：

- `toonflow/apps/server/src/agent/runtime/index.ts:141-172`
- `toonflow/apps/server/src/agent/runtime/index.ts:210-245`
- `toonflow/apps/server/src/agent/runtime/index.ts:329-347`
- `toonflow/apps/server/src/agent/runtime/index.ts:347-458`

会话关联项目的唯一键是 `directory`：

- `resolveWorkspaceFile(req, directory, ".agent/sessions/<sessionFile>")`
- `listAgentSessions(cwd, ".agent/sessions")`

因此项目与会话的关联不是数据库外键，而是“项目工作目录下的会话文件”。

### 3.2 已有完整的上游对话 UI，但当前 Windows 没使用

非 Windows / 上游路径使用 `agent/index.vue` + `conversation.vue`：

- 会话列表和历史切换：`agent/index.vue:227-278`
- 新建会话：`agent/index.vue:186-217`
- 读取会话：`agent/index.vue:219-225`
- 发送用户消息：`conversation.vue:473-700`
- 模型选择器：`conversation/messageInput.vue:41`
- 停止生成：`conversation.vue:401-417`
- 重新打开历史：`agent/index.vue:346-363`

Windows 内测项目右侧对话使用的是另一份只读包装：

- `toonflow/apps/web/src/components/studio/projectChat.vue`
- `toonflow/apps/web/src/pages/workspace/index.vue:51-52`

它只调用：

- `GET /api/agent/list`
- `GET /api/agent/get`

证据：`toonflow/apps/web/src/components/studio/projectChat.vue:33-49`。

它没有：

- `POST /api/agent`
- `POST /api/agent/create`
- `POST /api/agent/stop`
- 发送按钮事件
- 模型选择器
- 运行状态
- 自动加载最近会话

### 3.3 当前项目对话逐项检查

| 能力 | 当前实现 | 结论 |
| --- | --- | --- |
| 会话列表 | 打开历史下拉时调用 `/api/agent/list` | 部分实现 |
| 新建会话 | 无；上游 `/api/agent/create` 被桌面网关拦截 | 缺失 |
| 切换会话 | 只能从历史下拉选择并读取 | 部分实现 |
| 历史消息读取 | `/api/agent/get` 后渲染 | 已实现 |
| 用户消息保存 | 无发送链，故不保存 | 缺失 |
| AI 回复保存 | 无发送链，故不保存 | 缺失 |
| 项目关联 | 用当前项目 `directory` 查询 `.agent/sessions` | 基础存在 |
| 当前会话状态 | 无 `sessionFile`、`selectedFile` 持久化，只有局部变量 | 缺失 |
| 重新进入项目 | 不自动读取最近会话；默认显示“暂无消息” | 缺失 |
| 页面刷新 | `projectChat` 重新挂载，`messages=[]`，抽屉状态重置 | 缺失 |
| 多次发送顺序 | 无发送入口 | 不可用 |
| 消息失败和重试 | 无当前项目对话入口；上游 `conversation.vue` 有 | 当前缺失 |
| 正在生成状态 | 当前无；上游有 `busy`、`remoteRunning`、`queue` | 当前缺失 |
| 取消生成 | 当前无；上游有 `/api/agent/stop` 和 `AbortController` | 当前缺失 |

### 3.4 首条消息与后续消息是否同会话

当前答案：

- 首页首条消息不会保存。
- 项目内后续消息也不会通过当前项目对话面板发送。
- 因此不存在一条实际发生的“首页首条 + 项目后续”会话。

如果恢复现有 Agent 链路，正确的复用方式是：

```text
首页请求
  -> 设置 pendingAgentMessage（项目 open 后）
  -> 项目画布自动打开既有 agent/index.vue
  -> conversation.vue 在没有 sessionFile 时
  -> POST /api/agent
  -> agent/runtime.run() 创建 SessionManager
  -> 服务端返回 session 事件和 JSONL 文件名
  -> 后续消息携带同一 sessionFile
  -> 同一 JSONL 继续追加
```

不要新建第二套消息表、第二套项目会话目录或一套仅在 `projectChat.vue` 中维护的内存历史。

### 3.5 现有项目的真实持久化证据链

服务端会话写入链：

```text
POST /api/agent
  -> routes/agent.ts
  -> u.agent.run()
  -> SessionManager.create/open
  -> history.appendModelChange/appendSessionInfo
  -> session.prompt
  -> SessionManager message entries
  -> .agent/sessions/*.jsonl
```

读取链：

```text
GET /api/agent/list
  -> listAgentSessions()
  -> SessionManager.listAll()

GET /api/agent/get
  -> getAgentSession()
  -> parseSessionEntries()
  -> SessionManager.inMemory()
  -> messages/status/model
```

证据：`toonflow/apps/server/src/routes/agent.ts:35-89`、`toonflow/apps/server/src/agent/runtime/sessions.ts:430-620`。

## 4. V2 模型配置中心到项目 Chat

### 4.1 配置中心实际读取 V2 SQLite

Windows 内测设置页只显示本机模型面板：

- `toonflow/apps/web/src/components/settings/index.vue:113-123`

读取保存链：

```text
catalogPanel.vue
  -> catalogPreview.ts
  -> window.evideoModelCatalog.request("read" | "save")
  -> desktop/modelCatalogBridge.ts
  -> openModelCatalog()
  -> readCatalogV2()/updateCatalogV2()
  -> <data>/localModelCatalog/modelCatalog.sqlite
```

证据：

- `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue:436-468`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue:570-590`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPreview.ts:62-84`
- `toonflow/apps/desktop/src/modelCatalogBridge.ts:68-95,96-148`
- `toonflow/apps/desktop/src/modelCatalogStore.ts:55-148`
- `toonflow/packages/modelCatalog/catalog.ts:1`

### 4.2 V2 SQLite 结构

V2 表结构是单行 JSON 快照：

```sql
CREATE TABLE catalog (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  revision INTEGER NOT NULL CHECK(revision >= 0),
  schemaVersion INTEGER NOT NULL CHECK(schemaVersion >= 2),
  writeEpoch INTEGER NOT NULL CHECK(writeEpoch >= 1),
  config TEXT NOT NULL,
  keys TEXT NOT NULL
)
```

证据：`toonflow/packages/modelCatalog/migrationA1.ts:326-336`。

`config` 保存：

- `connections`
- `models`
- `defaults`

`keys` 保存 DPAPI 密文索引，不保存明文：

- `toonflow/apps/desktop/src/modelCatalogStore.ts:155-177,180-191`
- `toonflow/packages/modelCatalog/migrationA1.ts:400-408`

### 4.3 Chat 资格和 Adapter

V2 三类文本协议均声明 Chat：

| 协议 | Endpoint 路由 | Chat Adapter | 执行类型 |
| --- | --- | --- | --- |
| `openai-completions` | `/chat/completions` | `openaiCompletions` | `real` |
| `openai-responses` | `/responses` | `openaiResponses` | `real` |
| `anthropic-messages` | `/messages` | `anthropicMessages` | `real` |

证据：

- `toonflow/packages/modelCatalog/protocolRegistryA1.ts:74-107`
- `toonflow/packages/modelCatalog/protocolRegistryA1.ts:121-169`

Kling 协议只声明：

- `image`
- `video`

证据：`toonflow/packages/modelCatalog/protocolRegistryA1.ts:108-118`。

因此：

- Kling Image/Video 能力不能推断为 Kling Chat。
- 当前静态 Registry 没有 Kling Chat Adapter。
- Kling Connection 下的模型不能通过 V2 能力校验进入 Chat 列表。

`createExecutionSnapshot()` 能够解析合法 Chat：

- 校验 Connection 已启用、未归档；
- 校验 Model 已启用、未归档；
- 校验 capability 已声明；
- 解析唯一 Adapter；
- 返回 `connectionId`、`modelId`、`remoteModelId`、`protocolId`、`capabilityId`、`adapterId`。

证据：`toonflow/packages/modelCatalog/catalogV2.ts:601-633`。

这只是“目录层可以生成执行快照”，不是“Chat 运行态已调用它”。

### 4.4 当前 Windows Chat 列表为什么为空

当前实际链路：

```text
modelPopover / conversation
  -> modelChoices
  -> refreshModelChoices
  -> readNodeModels("language")
  -> GET /api/ai/models
  -> listAiModels()
  -> getConfiguredProviders()
  -> settings.customProviders
```

证据：

- `toonflow/apps/web/src/stores/settings.ts:221-237`
- `toonflow/packages/nodeScaffold/src/modelCatalog.ts:47-60`
- `toonflow/apps/server/src/routes/ai/models.ts:5-6`
- `toonflow/apps/server/src/utils/ai/index.ts:43-58`
- `toonflow/apps/server/src/utils/ai/provider.ts:67-70`

这条链没有读取 V2 SQLite。

Windows `localAlpha` 网关又把文本模型列表固定为空：

```ts
gateway.get("/api/ai/models", (_req, res) => {
  res.json({ code: 200, data: [] });
});
```

证据：`toonflow/apps/desktop/src/connection.ts:113-118`。

即使把这个 stub 去掉，`listAiModels()` 仍只读取旧 `settings.customProviders`，不会读取 V2。

当前可见的 `draftComposer.vue` 更早于上述链路：它根本没有调用 `modelChoices`，按钮文案是静态文本。

### 4.5 默认 Chat 模型

配置中心可以保存 Chat 默认项：

- `catalogPanel.vue:313-323`
- `catalogPanel.vue:570-586`

保存的默认项是 V2：

```json
{
  "connectionId": "...",
  "modelId": "..."
}
```

但代码检索未发现普通 Chat 运行态消费 `catalog.defaults.chat`：

- Agent Runtime 没有读取 V2 defaults；
- `modelChoices` 没有读取 V2 defaults；
- `modelPopover.vue` 在没有选中值时自动选择列表第一项：
  - 证据：`toonflow/apps/web/src/components/modelPopover.vue:90-92`

结论：

- 默认模型只是配置数据和配置界面状态。
- 当前项目 Chat 不会消费默认 Chat 模型。
- 以后接入时不能静默退回“第一个模型”，应保留配置中心“默认失效需明确重选”的语义。

### 4.6 多 Connection、状态刷新和凭据

| 检查项 | 当前实现 | 结论 |
| --- | --- | --- |
| 多 Connection 共存 | V2 以 `connectionId` 区分，SQLite 支持 | 已有 |
| 模型状态过滤 | `isDefaultReferenceEligible()` 检查启用、归档、能力、Adapter | 已有 |
| Chat 能力过滤 | `createExecutionSnapshot(..., capabilityId: "chat")` 可判断 | 有底层能力 |
| V2 Chat 列表投影 | 没有 | 缺失 |
| 默认 Chat 消费 | 没有 | 缺失 |
| 手动选择持久化 | 当前项目 Chat 没有选择器 | 缺失 |
| 配置保存后 Chat 列表失效 | 没有 V2 到 Chat 的缓存失效事件 | 缺失 |
| DPAPI 读取 | Host 有 `readSecret(connectionId)` | 已有底层能力 |
| DPAPI 进入 Chat | 没有 V2 Chat Resolver | 缺失 |
| ModelReference 完整传递 | 当前旧选择器只传 `[providerId, modelId]` 字符串 | 与 V2 不兼容 |

`getNodeModelKey()` 的旧选择格式是：

```ts
JSON.stringify([providerId, modelId])
```

证据：`toonflow/packages/nodeScaffold/src/nodeAi.ts:30-33`。

V2 的引用格式是：

```ts
{ connectionId, modelId }
```

证据：`toonflow/packages/modelCatalog/catalogV2.ts:84-87`。

后续接入不能把 V2 的本地 `modelId` 当成旧链路的远端模型 ID；请求层必须继续使用 `remoteModelId`。

### 4.7 Desktop Bridge 时序和密钥边界

`registerModelCatalog()` 注册时不会立即调用 `localStore()`；只有收到 `read`、`save`、`discover` 或 `test` 才打开 SQLite 并设置 Host：

- `toonflow/apps/desktop/src/modelCatalogBridge.ts:73-95`

因此：

- 如果用户没有先打开模型配置中心，进程内 `getLocalModelCatalogHost()` 可能尚未初始化。
- 媒体运行态已经使用 Host；Chat 运行态没有使用 Host。
- 接入 Chat 时应优先在桌面启动阶段按明确边界初始化只读目录，或在第一个 Chat 读取入口初始化并返回明确“目录不可用”错误，不能把“Host 不存在”伪装成空模型列表。

API Key 边界：

- 页面输入新 Key 时，Renderer 暂时接触用户刚输入的明文，这是输入控件本身。
- 保存时 Bridge 把密文写入 SQLite；读取快照只返回 `credentialStatus`，不回显 Key。
- `readSecret()` 只在 Desktop Host 进程内解密。

证据：

- `toonflow/apps/web/src/components/settings/panels/modelCatalog/providerDrawer.vue:43-55`
- `toonflow/apps/desktop/src/modelCatalogStore.ts:135-147,180-191`
- `toonflow/apps/desktop/src/modelCredential.ts:4-37`
- `toonflow/apps/desktop/src/modelCatalogBridge.ts:92,107-128`

当前 Chat 运行态没有调用 `readSecret()`。

## 5. 真实模型执行链

### 5.1 旧文本 Agent 链路

上游已有链路：

```text
agent/index.vue
  -> conversation.vue
  -> modelPopover.vue
  -> POST /api/agent
  -> agent/runtime.run()
  -> createAgentModel()
  -> getAgentModelConfiguration()
  -> getConfiguredModel()
  -> getConfiguredProviders()
  -> settings.customProviders
  -> pi-coding-agent ModelRuntime
  -> pi-ai adapter
```

证据：

- `toonflow/apps/web/src/components/agent/conversation.vue:473-700`
- `toonflow/apps/server/src/routes/agent.ts:35-89`
- `toonflow/apps/server/src/agent/runtime/model.ts:26-63`
- `toonflow/apps/server/src/utils/ai/index.ts:20-39`
- `toonflow/apps/server/src/utils/ai/provider.ts:67-70`

这条链路包含：

- 流式响应；
- 上下文消息；
- 工具调用；
- `/api/agent/queue` 排队和 steer；
- `/api/agent/stop` 取消；
- 会话 JSONL 持久化；
- 失败错误展示和历史重试入口。

但它的模型来源是旧 `settings.customProviders`，不是 V2 SQLite。

### 5.2 V2 Chat 链路

V2 已有静态目录和快照解析：

```text
CatalogSnapshotV2
  -> createExecutionSnapshot(catalog, {
       connectionId,
       modelId,
       capabilityId: "chat"
     })
  -> ExecutionSnapshotV2
```

证据：`toonflow/packages/modelCatalog/catalogV2.ts:601-633`。

但当前没有：

```text
V2 Snapshot
  -> Chat list projection
  -> /api/ai/models
  -> modelChoices
  -> POST /api/agent
  -> V2 Connection/Model Resolver
  -> Host.readSecret()
  -> protocol adapter
```

这意味着 V2 能解析模型身份，但当前项目 Chat 不消费该解析结果。

### 5.3 协议能力

| 协议 | 旧 Agent Runtime | V2 目录快照 | 当前 Windows 项目 Chat |
| --- | --- | --- | --- |
| OpenAI Chat Completions | 有适配器 | 可解析 Chat | 未接通 |
| OpenAI Responses | 有适配器 | 可解析 Chat | 未接通 |
| Anthropic Messages | 有适配器 | 可解析 Chat | 未接通 |
| Kling | 媒体路径存在 | 只支持 Image/Video，不声明 Chat | 不属于 Chat |

证据：

- `toonflow/apps/server/src/utils/ai/index.ts:1-4,81-85`
- `toonflow/apps/server/src/agent/runtime/model.ts:30-57`
- `toonflow/packages/modelCatalog/protocolRegistryA1.ts:74-169`

### 5.4 请求参数与 Endpoint

V2 Endpoint 规范化：

- 禁止用户名密码、query、hash；
- HTTP 只允许回环主机；
- HTTPS 不按主机名白名单限制；
- OpenAI Chat Completions 追加 `/v1/chat/completions`；
- OpenAI Responses 追加 `/v1/responses`；
- Anthropic Messages 追加 `/v1/messages`。

证据：`toonflow/packages/modelCatalog/protocolRegistryA1.ts:313-342`。

旧 Chat 链路使用 `getProviderBaseUrl()`：

- OpenAI 协议默认补 `/v1`；
- Anthropic 去除旧配置末尾 `/v1`；
- 再由 pi-ai SDK 按协议追加路径。

证据：`toonflow/apps/server/src/utils/ai/provider.ts:19-25`。

当前问题是 V2 的 Endpoint 和 timeout 不会进入旧 Agent Runtime，因为 V2 Chat Resolver 不存在。

### 5.5 HTTP、流式、中断和持久化

旧 Agent Runtime 代码确实包含：

- `AbortController` 和 run signal；
- `streamFunction` 包装；
- 流式 text/thinking/tool 事件；
- 关闭 UI 请求时 abort 服务端运行；
- `/api/agent/stop`；
- assistant/用户消息写入 SessionManager；
- 统计和 context usage。

证据：

- `toonflow/apps/server/src/agent/runtime/requests.ts:82-409`
- `toonflow/apps/server/src/routes/agent.ts:40-89`
- `toonflow/apps/server/src/routes/agent/stop.ts:7-16`
- `toonflow/apps/server/src/agent/runtime/index.ts:347-538`

但这些能力当前没有从 Windows 项目对话面板进入。

### 5.6 A-G 能力判定

这里的判定以“当前 Windows 内测用户从项目对话面板实际可达”为准，不以孤立代码存在为准。

| 阶段 | 判定 | 理由 |
| --- | --- | --- |
| A. 仅能显示模型 | 当前可见对话不能显示模型 | `draftComposer` 是静态“暂无可用模型” |
| B. 能完成模型解析 | 不完整 | V2 Snapshot 可解析 Chat，但项目 Chat 和 `/api/agent` 不调用它；旧 Resolver 只能解析 `customProviders` |
| C. 能构造正确请求 | 不完整 | 旧 Provider 路径有三种协议 Adapter；V2 模型没有进入请求构造 |
| D. 能发送真实请求 | 当前正常 UI 不能 | `/api/ai/models` 为空、发送禁用、项目对话无发送；旧 `/api/agent` 存在潜在的旧 Provider 路径 |
| E. 能接收完整回复 | 当前正常 UI 不能 | 流式实现存在，但当前项目对话不可达 |
| F. 能保存到原项目会话 | 当前正常 UI 不能 | 服务端 JSONL 实现存在；当前项目对话没有发送请求 |
| G. 重开项目恢复对话 | 仅手动部分实现 | 可打开历史下拉后 `GET /api/agent/get`；不会自动恢复当前会话 |

不能把配置中心的模型显示、V2 内存快照、Mock Gateway 或旧 Provider 的流式代码算作 A-G 全链路完成。

## 6. 当前已经实现的能力

### 6.1 已有且可复用

- 项目目录校验和项目列表持久化。
- 空目录写 `画布1.json` 的初始化。
- 项目画布与右侧抽屉容器。
- `.agent/sessions/*.jsonl` 会话存储。
- 会话列表、读取、重命名和删除。
- Agent run 的流式生成、排队、steer、停止和工具事件。
- OpenAI Completions、Responses、Anthropic Messages 的旧 Provider Adapter。
- V2 SQLite Connection/Model/Defaults 数据模型。
- V2 Chat capability 和 Adapter 静态判断。
- V2 DPAPI 密钥索引和 Host `readSecret()`。
- V2 模型配置中心 UI。
- 桌面 Bridge 的 Origin、token、Host 回环校验。

### 6.2 当前 Windows 用户实际可用

- 选择文件夹并打开已有项目。
- 空文件夹初始化画布。
- 画布编辑。
- 打开项目右侧“AI 对话”抽屉。
- 从历史下拉读取已经存在的 `.agent/sessions` 会话。

### 6.3 当前 Windows 用户不可用

- 首页输入想法并发送。
- 自动创建首条项目会话。
- 首页消息进入项目。
- 首页进入项目后自动打开对话。
- 项目内新建会话。
- 项目内发送新消息。
- 项目内模型选择。
- 项目内显示生成中、停止或重试。
- 刷新后恢复当前会话。
- V2 Chat 模型的真实请求。

## 7. 当前缺失能力与 Bug

### P0

1. **首页发送入口是静态禁用**

   证据：`toonflow/apps/web/src/components/studio/draftComposer.vue:21-22`。

2. **首页提交没有 request 事件**

   `homeComposer.vue` 只声明 `openProject`，没有 `submit` 或 `create` 请求事件：

   证据：`toonflow/apps/web/src/components/studio/homeComposer.vue:29-31`。

3. **项目对话面板没有发送、创建或停止调用**

   证据：`toonflow/apps/web/src/components/studio/projectChat.vue:33-51`。

4. **当前 Windows 项目入口不会自动打开 Chat**

   证据：`toonflow/apps/web/src/pages/workspace/index.vue:248,287-300`。

5. **V2 Chat 没有进入 Chat 模型列表**

   `/api/ai/models` 为空，`listAiModels()` 只读旧 `customProviders`：

   证据：`toonflow/apps/desktop/src/connection.ts:118`、
   `toonflow/apps/server/src/utils/ai/index.ts:43-58`。

### P1

6. **`pendingAgentMessage` 没有生产端**

   证据：`toonflow/apps/web/src/stores/workspace.ts:27,60-63`。

7. **`projectChat` 不自动恢复最近会话**

   只有打开历史下拉才调用 `readHistory()`；`visible` watcher 只聚焦输入框：

   证据：`toonflow/apps/web/src/components/studio/projectChat.vue:4,51`。

8. **项目 Chat 不是“当前会话”模型**

   `selectedFile` 是局部变量：

   证据：`toonflow/apps/web/src/components/studio/projectChat.vue:32`。

   刷新后会丢失。

9. **默认 Chat 模型没有运行态消费者**

   证据：`catalogPanel.vue:313-323` 中存在默认项读取；
   Agent Runtime、`modelChoices`、`modelPopover` 没有读取 `catalog.defaults.chat`。

10. **旧模型 Key 格式与 V2 ModelReference 不兼容**

    旧格式为 `[providerId, modelId]`，V2 为 `{connectionId, modelId}`。

    证据：`toonflow/packages/nodeScaffold/src/nodeAi.ts:30-33`、
    `toonflow/packages/modelCatalog/catalogV2.ts:84-87`。

11. **V2 Bridge Host 是延迟初始化**

    证据：`toonflow/apps/desktop/src/modelCatalogBridge.ts:76-95`。

    Chat 若直接依赖 `getLocalModelCatalogHost()`，应用启动后不先打开配置中心可能读不到目录。

12. **V2 保存没有向 Chat 目录发出失效事件**

    通用模型缓存依赖 `toonflow:provider-config-changed`：

    证据：`toonflow/packages/nodeScaffold/src/modelCatalog.ts:20-28`。

    V2 `catalogPreview.saveCatalog()` 和 Bridge 保存后没有对应的 Chat 目录失效信号。

### P2

13. **`modelPopover` 空选择时自动选第一个模型**

    证据：`toonflow/apps/web/src/components/modelPopover.vue:90-92`。

    这与配置中心“默认失效时不自动替换”的语义冲突。接线时必须显式消费 V2 默认项，并在默认失效时提示重选。

14. **模型目录的明文输入边界需要明确**

    新 API Key 在 Renderer 的密码输入框中短暂存在，然后通过 Bridge 传到 Host。

    证据：`toonflow/apps/web/src/components/settings/panels/modelCatalog/providerDrawer.vue:51-55`。

    这不是现有快照泄露，但真实模型执行前必须明确“Renderer 只接触用户新输入，不接触已保存密文”。

## 8. 安全边界及真实调用风险

### 8.1 localAlpha 网关的实际边界

当前 `localAlpha` 只显式开放媒体模型和媒体任务接口：

- `gateway.get("/api/ai/media/models")`
- `gateway.post("/api/ai/media/generate")`
- `gateway.post("/api/ai/media/tasks/status")`
- `gateway.post("/api/ai/media/tasks/cancel")`

证据：`toonflow/apps/desktop/src/connection.ts:113-118`。

网关阻断：

- `/api/ai`
- `/api/channel`
- `/api/providers`
- `/api/agent/create`
- `/api/agent/answer`
- `/api/singleAgent/run`
- `/api/nodes/install`
- 动态插件安装
- `/api/browser`
- `/a2a`
- `/mcp`

证据：`toonflow/apps/desktop/src/connection.ts:119-125`。

### 8.2 重要反例：`/api/agent` 本身没有被拦截

阻断列表没有 `/api/agent`。

因此当前边界应表述为：

- `/api/agent/create` 被阻断；
- `/api/agent/answer` 被阻断；
- `/api/agent/list` 和 `/api/agent/get` 可用；
- `POST /api/agent` 没有被这条网关规则阻断。

`POST /api/agent` 会调用：

- `getAgentModelConfiguration()`
- `getConfiguredModel()`
- `getConfiguredProviders()`
- 旧 `settings.customProviders`

如果本机旧配置中已有可用的 Provider，理论上可以进入旧真实 Provider Adapter。当前 UI 没有模型选择器，但这不应被表述为“安全边界已完全阻止文本执行”。

结论：

- 当前问题是“可见 UI 不可达 + V2 模型不可达”，不是“所有真实文本执行入口都被网关阻止”。
- 在本轮未获授权的前提下，不能为了修复首页或选择器顺带放开 `/api/agent`。

### 8.3 Endpoint/SSRF

V2 Endpoint 规则：

- HTTP 只允许 `127.0.0.1`、`localhost`、`::1`；
- HTTPS 允许任意主机名；
- 禁止 URL 中的用户名密码、query 和 hash；
- Kling 固定为 `https://api-beijing.klingai.com`。

证据：`toonflow/packages/modelCatalog/protocolRegistryA1.ts:313-342`。

这意味着：

- 还没有“允许的供应商域名白名单”；
- 还没有对 DNS 解析结果、私网 IP、重定向后地址的显式阻断；
- 真实 Chat 开放前必须增加 Endpoint 安全策略，不能只依赖前端地址校验。

模型发现/测试的旧 `fetchProviderModels()` 使用 30 秒超时和 `redirect: "error"`，但这不等于 Agent Chat 请求也采用同样策略：

- `toonflow/apps/server/src/utils/ai/models.ts:25-28`

### 8.4 DPAPI

`modelCredential.ts` 使用 `CryptProtectData/CryptUnprotectData`，flags 为 `UI_FORBIDDEN`，不是 `LOCAL_MACHINE`：

- `toonflow/apps/desktop/src/modelCredential.ts:7-25`

因此只能由当前 Windows 用户解密，符合当前本机单用户边界。

Host 的 `readSecret()` 返回明文到进程内存：

- `toonflow/apps/desktop/src/modelCatalogStore.ts:180-191`

当前只有媒体路径实际消费它；Chat 没有调用。

### 8.5 渲染器、日志和密钥

- 已保存 API Key 不会出现在 V2 Snapshot 中。
- `providerDrawer.vue` 只在新密钥输入时临时使用 `secret`。
- `modelCatalogBridge.ts` 不把 `readSecret()` 的结果返回给 Renderer。
- 当前相关 Chat/媒体路径未发现把 API Key 写入 `console.log` 的实现。
- 仍应在真实执行前禁止记录完整请求体、Authorization 头和 DPAPI 明文。

### 8.6 自动重试和重复计费

Chat 旧 Agent 路径：

- 只有 `configured.route` 存在时才 `session.setAutoRetryEnabled(false)`。
- 直连旧 Provider 路径没有统一禁用自动重试。
- `streamAi()` 的非 Agent 入口对旧直连路径使用 `maxRetries: 3`。

证据：

- `toonflow/apps/server/src/agent/runtime/requests.ts:22-25`
- `toonflow/apps/server/src/utils/ai/index.ts:218-220`

媒体 Kling 路径不同：

- Kling Connection 禁止自动重试；
- 结果未知通过任务查询核对，不使用提交重试替代。

证据：

- `toonflow/packages/modelCatalog/catalogV2.ts:234-238`
- `toonflow/apps/server/src/utils/media/localProviders.ts` 相关任务状态路径
- `toonflow/apps/server/src/utils/media/tasks.ts`

真实 Chat 开放前要求：

- 对“请求未提交”“已提交但无响应”“已接收部分流”“连接中断”分别定义状态；
- 未知结果不得自动重发；
- 重试由用户明确触发，并复用同一消息和可追踪请求 ID；
- 记录不包含密钥和完整业务内容的请求指纹。

## 9. 问题分类与最小实施判断

### 9.1 不建议重做

不要新建：

- 第二套项目目录；
- 第二套 Agent 会话文件；
- 第二套消息表；
- 第二套模型目录；
- 一套只服务 Windows 的“简易对话状态”。

现有正确基础是：

- `agent/index.vue` 管理会话列表、新建、切换、停止；
- `conversation.vue` 管理发送、流式、错误和重试；
- `agent/runtime/sessions.ts` 管理 JSONL；
- `catalogV2.ts` 管理模型身份和 Adapter；
- `modelCatalogStore.ts` 管理 SQLite 和 DPAPI。

### 9.2 最小必要修改范围

以下是建议范围，不是本轮修改内容。

| 顺序 | 文件 | 目的 | 是否必需 |
| --- | --- | --- | --- |
| 1 | `toonflow/apps/web/src/components/studio/draftComposer.vue` | 移除静态禁用，接入模型选择和发送事件 | 必需 |
| 2 | `toonflow/apps/web/src/components/studio/homeComposer.vue` | 首页提交请求，而不是只打开目录 | 必需 |
| 3 | `toonflow/apps/web/src/pages/home/index.vue` | 接收请求，项目打开后设置 pending，再进入工作区 | 必需 |
| 4 | `toonflow/apps/web/src/pages/workspace/index.vue` | Home 来源进入后自动打开 Chat，传入目标会话或首消息 | 必需 |
| 5 | `toonflow/apps/web/src/components/studio/projectChat.vue` | 直接复用既有 Agent 会话 UI，或包装 `agent/index.vue`；不要继续维持只读历史壳 | 必需 |
| 6 | `toonflow/apps/web/src/stores/workspace.ts` | 明确 pending 清空和写入时序；校验目录；避免首条消息丢失 | 必需 |
| 7 | `toonflow/apps/server/src/utils/ai/index.ts` | 增加 V2 Chat 列表投影和统一 Resolver 分支 | 必需 |
| 8 | `toonflow/apps/server/src/agent/runtime/model.ts` | 统一消费 Chat Resolver，不再直接假设 `customProviders` | 必需 |
| 9 | `toonflow/apps/desktop/src/modelCatalogBridge.ts` | Chat 可读 Host 的启动时序、保存后失效通知、密钥边界 | 必需 |
| 10 | `toonflow/apps/web/src/stores/settings.ts` | 让 `modelChoices` 接收 V2 Chat 投影并保留 ModelReference | 必需 |
| 11 | `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue` | 保存后触发 Chat 目录失效，不复制密钥 | 条件必需 |
| 12 | `toonflow/packages/modelCatalog/chat.ts` | 若需要统一 Chat projection，可新增纯投影函数，避免在 UI 重复过滤 | 可选 |
| 13 | `toonflow/apps/desktop/src/connection.ts` | 只有在获批真实执行后，调整文本接口网关；不能随 UI 修复一起放开 | 条件授权 |

### 9.3 最小设计约束

- 首页和项目面板必须共享同一个 `sessionFile` 和 `.agent/sessions`。
- 模型选择必须传递完整 V2 `{connectionId, modelId}`。
- Resolver 必须使用 V2 `remoteModelId` 构造上游 `model` 字段。
- DPAPI 明文只在 Desktop Host 内存中使用。
- 默认模型读取 V2 `catalog.defaults.chat`，失效时提示重选。
- 失败时保留首页草稿和首条消息，只有服务端明确 accepted 后才标记已消费。
- 不自动重试未知计费结果。
- 不以 `暂无可用模型` 静态文案代替错误、加载中、未配置和读取失败四种状态。

## 10. 推荐实施顺序

1. **冻结基线**

   - 确认 Windows 内测仍是开发机或干净机。
   - 锁定 Bun `1.4.3`、原 `bun.lock`、原工作区。
   - 明确本轮只接合成/回环执行，不调用真实供应商。

2. **先恢复首页到项目**

   - 首页增加提交事件。
   - 项目目录选择后创建/关联项目。
   - 首条请求在 `openProject()` 成功后写入一次性 pending。
   - 路由进入 `/workspace` 后自动打开既有 Agent 对话。

3. **把项目 Chat 接回既有 Agent UI**

   - 用 `agent/index.vue` 的会话能力替换当前只读 `projectChat` 行为，或保留外壳但复用 `conversation.vue`。
   - 完成会话列表、新建、切换、自动恢复、停止和重试。

4. **接入 V2 Chat 只读投影**

   - 从 Snapshot 只投影已启用、未归档、声明 Chat、Adapter 可解析的模型。
   - 保留 `connectionId`、`modelId`、`remoteModelId`。
   - 区分“无模型”“读取失败”“凭据不可用”“配置未初始化”。

5. **接入 Chat Resolver**

   - `listAiModels` 支持 V2 Chat。
   - `getConfiguredModel` 支持 V2 ModelReference。
   - `readSecret` 只在 Host 内执行。
   - 校验 timeout、Endpoint、协议和 Adapter。

6. **做回环 Synthetic 验证**

   - 三种协议分别验证构造、流式、完成、取消和持久化。
   - 不使用真实 Endpoint、真实 Key 或真实计费。

7. **单独评审真实供应商边界**

   - 明确域名、协议、认证头、重试和日志策略。
   - 通过后再做最小真实请求验收。

8. **最后做安装机和干净机验收**

   - 编译结果不能代替安装、项目目录检查、会话恢复和合成执行证据。

## 11. 自动化验证方案

本轮不新增测试代码。以下建议供软测或后续获批实现使用。

### 11.1 首页到项目

- 首页输入非空 prompt，点击发送，只产生一个项目创建或关联请求。
- 空目录自动写入 `画布1.json`。
- 已存在目录不重复创建画布。
- 项目打开后 URL 进入 `/workspace`。
- 右侧抽屉自动切到 `chat`。
- 首条消息只被消费一次。

### 11.2 项目会话

- 新建会话后 `.agent/sessions/*.jsonl` 出现头和空历史。
- 用户消息保存后 JSONL 新增 user entry。
- 流完成后 assistant entry 写入同一文件。
- 连续发送两条消息，JSONL 顺序正确。
- 切换会话后读取对应 sessionFile。
- 重新进入项目能恢复最近会话。
- 刷新页面能从同一 sessionFile 恢复。
- 失败时保留用户消息和错误状态。
- 取消运行会保存中断状态，不会生成第二条 assistant 回复。

### 11.3 V2 Chat 投影

- 启用 OpenAI-compatible Connection + Chat 模型，进入 Chat 列表。
- 同模型同时声明 Chat/Vision，只在 Chat 列表出现一次。
- Image-only、Video-only、Transcription-only 不进入 Chat 列表。
- Kling 模型不进入 Chat 列表。
- 停用或归档 Connection 后不可选。
- 停用或归档 Model 后不可选。
- 缺凭据时显示“凭据缺失”，不能静默变成空列表。
- 多 Connection 同名模型可按 `connectionId + modelId` 唯一识别。

### 11.4 默认模型和持久化

- `catalog.defaults.chat` 存在时，新会话默认选中该模型。
- 默认模型失效时提示重选，不自动选第一项。
- 用户手动选择优先于默认模型。
- 刷新或重启后用户选择仍可恢复，或在会话历史中恢复。
- 配置中心保存后 Chat 列表缓存失效。

### 11.5 回环 Synthetic 执行

只使用本机回环服务、合成凭据和合成输入：

- OpenAI Chat Completions：验证 `/chat/completions` 请求体、流式 text、结束和取消。
- OpenAI Responses：验证 `/responses` 请求体、流式事件和完成。
- Anthropic Messages：验证 `/messages`、`anthropic-version`、流式 text 和完成。
- 401/403：显示认证错误，不重试。
- 429：显示限流错误，不自动重复计费。
- 500：显示供应商错误。
- 超时：按配置 timeout 终止。
- 用户取消：请求 abort，会话记录保留中断状态。
- 未知结果：不得自动重发。

### 11.6 安全验证

- Renderer 读取快照时不含任何 API Key 明文。
- Bridge token 错误、Origin 错误、Host 错误均拒绝。
- `readSecret` 不可被 Renderer 直接调用。
- Endpoint 只能是允许的协议地址。
- 私网、环回、重定向、DNS 变化和 URL 用户信息边界有明确策略。
- `/api/agent`、`/api/agent/create`、`/api/agent/answer` 和 `/api/ai` 的实际允许清单与批准文档一致。
- 请求日志不含 Authorization、API Key、DPAPI 密文、完整用户业务正文。

### 11.7 真实验收

真实 Provider 验收必须独立于上述合成测试，至少包含：

- 一次明确的真实请求；
- 真实响应内容；
- JSONL 中的用户和 assistant 消息；
- 重新打开项目后的恢复；
- 失败和取消证据；
- 脱敏的费用和请求追踪记录。

不能用合成结果替代。

## 12. 真实 Provider 调用授权点

本轮没有真实供应商调用。开放前必须获得负责人逐项批准：

1. 批准的供应商、协议、模型和 Endpoint。
2. 允许的网络边界和域名，明确是否允许 HTTPS 私网/DNS 解析结果。
3. 使用的 Windows 账户、DPAPI 密文来源和密钥替换方式。
4. 是否允许发送项目文本、附件、画布上下文和工具结果。
5. 费用上限、请求次数、超时、取消和未知结果处理规则。
6. 请求日志、错误日志和脱敏范围。
7. 是否允许自动重试；默认应为禁止。
8. 真实请求的验收机是开发机还是干净机。
9. 请求结束后是否保留或清理合成项目、会话文件和运行证据。
10. 是否允许向真实供应商发送首条消息，以及是否要求在发送前人工确认模型、Endpoint 和内容范围。

安全最低条件：

- 不把已保存的 API Key 返回 Renderer；
- 不记录明文 Key；
- 不默认访问共享服务或主机模式；
- 不自动重试可能已经提交的请求；
- 不在未获授权时调整 `connection.ts` 的文本网关策略；
- 不把 V2 Snapshot 的可解析误写成真实请求成功。

## 13. 结论

### 13.1 当前产品状态

当前已经具备：

- 项目目录和画布；
- V2 模型配置中心；
- V2 Chat 静态协议注册；
- DPAPI 保存；
- 上游 Agent 会话运行时；
- JSONL 会话持久化。

当前没有形成：

```text
首页提交
  -> 项目会话
  -> 自动打开项目 Chat
  -> 同会话发送
  -> 真实模型回复
  -> JSONL 持久化
  -> 重开恢复
```

### 13.2 最小判断

- 首页到项目画布的文件作业链路可保留。
- 项目会话和消息 JSONL 持久化可直接复用。
- 模型配置中心和 V2 Adapter 注册可保留。
- 当前项目对话 UI 和首页提交入口必须补齐接线。
- V2 Chat Resolver 必须新增，但不能另造模型目录或消息系统。
- 真实 Provider 调用仍处于 NO-GO，需单独授权。

最终状态：

```text
PROJECT_CHAT_END_TO_END_AUDIT_COMPLETED
```
