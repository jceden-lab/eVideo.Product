# eVideo 项目对话全链路与 V2 Chat 运行态实施报告

任务编号：`REAL-MODEL-ACCEPTANCE-04`

实施日期：2026-12-10（上海）

最终状态：`READY_FOR_MANUAL_REAL_MODEL_ACCEPTANCE`

## 1. 实施基线

- 工作区：`E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product`
- 分支：`codex/eVideo-V0.1.0.0`
- 开始与完成时 HEAD：`4d9c70ab7cc8e04402b9a9f6611a8a13bf2b95ca`
- 审计依据：`docs/realModelProjectChatEndToEndAudit.md`
- 锁定 Bun：`1.4.3`
- Lockfile：`toonflow/bun.lock`，未修改
- 未切换分支、工作区或项目路径

原有未跟踪内容保持不变：

- `docs/realModelChatSelectorAudit.md`
- `docs/realModelProjectChatEndToEndAudit.md`
- `toonflow/tests/` 下原有测试文件

本轮只新增 `toonflow/tests/realModelAcceptance04/` 下的新测试文件，没有修改原有未跟踪测试文件。

## 2. 完成结论

本轮已恢复并接通以下单一业务链：

```text
首页选择/新建项目
  -> 首页提交创作想法
  -> 打开项目目录并保持画布初始化
  -> 导航到项目画布
  -> 自动打开项目 AI 对话
  -> 消费一次首条 pending 请求
  -> V2 Chat Catalog 模型选择
  -> V2 Chat Resolver
  -> 现有 Agent Runtime
  -> OpenAI Compatible / Responses / Anthropic Adapter
  -> 流式回复
  -> 写入既有 .agent/sessions/*.jsonl
  -> 后续消息继续同一会话
  -> 刷新/重新进入项目恢复当前会话
```

没有创建第二套 Agent、会话、消息或模型目录。

## 3. 首页到项目对话

### 3.1 首页提交

`draftComposer.vue` 已从静态禁用占位改为真实提交组件：

- 使用现有 `modelPopover.vue`
- 保留附件、审批方式和快捷指令
- 有文字或附件且模型可用时才允许发送
- 提交事件携带 prompt、附件、完整模型选择值和推理档位

关键文件：

- `toonflow/apps/web/src/components/studio/draftComposer.vue`
  - `submit()`
- `toonflow/apps/web/src/components/studio/homeComposer.vue`
  - `submit()`

`homeComposer.vue` 只在目录已选择时发出：

```text
create(directory, request)
```

### 3.2 一次性 pending 状态机

`workspaceStore.pendingAgentMessage` 已改为带 `requestId` 的状态机：

```text
queued -> submitting -> accepted(null)
                     -> failed
```

关键实现：

- `setPendingAgentMessage()`
- `beginPendingAgentMessage()`
- `failPendingAgentMessage()`
- `acceptPendingAgentMessage()`

证据：`toonflow/apps/web/src/stores/workspace.ts`。

规则：

- 项目打开成功后才设置 pending，避免 `openProject()` 清空新请求。
- pending 只能从 `queued` 认领一次。
- 只有 Agent Runtime 发出 `userMessage` 事件、服务端已明确接受首条消息后，才调用 `acceptPendingAgentMessage()`。
- 模型加载、项目切换、网络失败或请求失败时保留原 prompt。
- 失败状态重新挂载时只恢复草稿，不自动重复提交。

### 3.3 项目打开和导航

首页继续复用原有项目目录和画布初始化：

- `checkProjectDirectory()`
- `useWorkspaceFiles().list()`
- 空目录写入 `画布1.json`
- `workspaceStore.openProject()`
- `/workspace` 路由

新增行为：

- `openHomeProject()` 接收首页请求。
- `createProject()` 在项目打开成功后设置 pending。
- `entryOrigin = homeComposer` 保留。

### 3.4 自动打开项目 Chat

`workspace/index.vue` 现在监听：

- 当前项目目录；
- pending requestId。

当 pending 与当前项目目录一致时，自动执行：

```text
switchPanel("canvas", "chat")
```

判断逻辑提取为 `shouldOpenProjectChat()`，并已由测试覆盖。

## 4. 项目对话 UI

Windows 当前只读的 `projectChat.vue` 已改为复用现有 `agent/index.vue`：

- 新建会话
- 历史会话列表
- 切换历史
- 自动恢复最近/当前会话
- 模型选择
- 发送
- 流式消息
- 生成中状态
- 停止生成
- 错误展示
- 用户明确重试

没有重写现有 Agent UI。

### 4.1 当前会话恢复

`workspaceStore` 新增：

- `lastChatSessionByDirectory`
- `lastChatModelByDirectory`

两者按项目目录保存，并通过现有 Pinia settings storage 持久化。

`agent/index.vue` 加载历史时：

1. 优先选择该项目记住的 sessionFile；
2. 文件不存在时回退到最近会话；
3. 新建或切换到会话后更新记录。

## 5. V2 Chat 模型目录

### 5.1 正式来源

Windows Chat 模型列表现在只来自 Desktop Host 的 V2 Catalog Snapshot。

关键实现：

- `toonflow/packages/modelCatalog/chat.ts`
  - `projectChatV2()`
- `toonflow/apps/server/src/utils/ai/chatV2.ts`
  - `getLocalChatCatalog()`
  - `resolveLocalChatModel()`
- `toonflow/apps/server/src/routes/ai/models.ts`
- `toonflow/apps/web/src/stores/settings.ts`
  - `refreshModelChoices()`
  - `chatCatalogLabel`

过滤条件：

- Connection 启用且未归档；
- Model 启用且未归档；
- 声明 `chat` capability；
- 协议为 OpenAI Completions、OpenAI Responses 或 Anthropic Messages；
- Adapter 唯一解析成功。

Kling 只支持 Image/Video，不进入 Chat 列表。

### 5.2 ModelReference

列表保留：

```ts
{
  connectionId,
  modelId,
  remoteModelId,
  protocol,
  reference: { connectionId, modelId }
}
```

现有 UI 继续使用 `[providerId, modelId]` 作为选择 key，其中 `providerId`
就是 V2 `connectionId`，不会与旧 Provider 目录混淆。

### 5.3 默认模型

- `catalog.defaults.chat` 映射为 `isDefault`。
- Windows 模型选择器只在默认项可用时自动选中默认项。
- 默认项失效时显示“默认模型已失效”，不会自动选第一个模型。
- 无默认项时要求用户显式选择。
- 用户当前选择按项目持久化。

### 5.4 状态区分

现在可区分：

- 正在读取
- 模型配置未初始化
- 无可用模型
- 凭据全部缺失
- 默认模型失效
- 读取失败

凭据不可用的选项保留展示但禁用，不会静默伪装为空列表。

### 5.5 缓存刷新

V2 Catalog 保存成功后，`catalogPreview.saveCatalog()` 发出：

```text
toonflow:provider-config-changed
```

现有模型缓存监听随后重新读取 Chat Catalog。

Desktop Bridge 在注册时预挂载只读 Model Catalog Host，避免必须先打开模型配置中心。

## 6. V2 Chat Resolver

Windows Agent Runtime 的模型解析已改为 fail-closed：

```text
getConfiguredModel()
  -> 若 Windows 或本机 Host 存在
  -> resolveLocalChatModel()
  -> 不再回退 settings.customProviders
```

Resolver 完成：

- Connection/Model 资格校验；
- `createExecutionSnapshot()`；
- Chat Adapter 校验；
- 完整 ModelReference；
- Endpoint/Base URL；
- `remoteModelId`；
- timeout；
- DPAPI API Key 读取；
- Organization / Anthropic version / beta / 自定义头；
- 禁止自动重试；
- 禁止重定向；
- 不向 Renderer 返回密钥。

若 Host 不存在，返回：

```text
CHAT_CATALOG_NOT_INITIALIZED
```

不会使用旧 Provider。

## 7. Agent Runtime 与 JSONL

继续复用：

- `apps/server/src/agent/runtime/`
- `apps/server/src/agent/runtime/sessions.ts`
- 现有 `/api/agent` API
- `.agent/sessions/*.jsonl`

新增 `toonflowChatModelReference` JSONL 自定义元数据：

```json
{
  "connectionId": "eVideo...",
  "modelId": "local-stable-id",
  "remoteModelId": "provider-model-id",
  "protocolId": "openai-completions",
  "contextWindow": 8192,
  "maxOutputTokens": 2048
}
```

作用：

- 恢复项目会话时返回本地 V2 ModelReference；
- 不把本地稳定 ID 与远端模型 ID 混淆；
- 不依赖旧 Provider 表恢复 session 模型。

## 8. 网关与真实执行边界

Windows `localAlpha` 网关改为显式路径策略：

- `GET /api/ai/models`：允许，但 Windows 路由只返回 V2 Chat 投影；
- `POST /api/agent`：继续保留现有 Agent 流式入口；
- `POST /api/agent/create`：允许，仅创建本机会话；
- `POST /api/agent/answer`：允许，仅处理本地 Agent 问题；
- 现有媒体任务路径继续允许；
- `/api/ai/generate` 和其他通用 `/api/ai` 文本入口继续阻断；
- Provider 安装、节点安装、Browser、A2A、MCP 动态面继续阻断。

关键文件：

- `toonflow/apps/desktop/src/localGatewayPolicy.ts`
- `toonflow/apps/desktop/src/connection.ts`

安全结果：

- Windows Chat 只能通过 V2 Resolver；
- 旧 `settings.customProviders` 不会成为 Windows Chat 回退；
- Renderer 不接收已保存 API Key；
- 已提交或结果未知的请求禁用自动重试；
- V2 Chat 请求禁止 HTTP 重定向；
- 取消信号沿用现有 `AbortController`；
- 请求超时读取 Connection timeout。

未在本轮执行真实供应商网络请求。

## 9. 自动化验证

### 9.1 新增测试

| 文件 | 覆盖 |
| --- | --- |
| `chatV2.test.ts` | V2 Chat 过滤、多 Connection、同名模型、默认项、凭据、remoteModelId、旧 Provider fail-closed |
| `pendingChat.test.ts` | 一次性 pending、失败保留、项目会话/模型记忆、自动打开判断、会话恢复选择 |
| `gatewayPolicy.test.ts` | Windows Chat/Agent 允许路径与旧文本、安装、Browser、A2A、MCP 阻断 |
| `syntheticProtocols.test.ts` | OpenAI Completions、Responses、Anthropic Messages 请求路径、鉴权、流式、失败不重试、取消 |
| `sessionPersistence.test.ts` | 新会话立即落盘、两轮消息同一 JSONL、V2 ModelReference 恢复 |
| `agentRuntimeSynthetic.test.ts` | Agent Runtime 两轮同会话流式、V2 Resolver、JSONL、继续会话、取消中断 |

新测试结果：

```text
23 pass
0 fail
105 expect() calls
```

### 9.2 既有模型目录回归

同时执行既有：

- `modelCatalogA1.test.ts`
- `modelCatalogV2.test.ts`

结果：

```text
29 pass
0 fail
151 expect() calls
```

合计：

```text
52 pass
0 fail
256 expect() calls
```

### 9.3 真实浏览器 Synthetic 烟测

使用 Playwright、隔离浏览器状态和本地 API Mock，实际走首页 UI：

1. 首页显示 V2 Synthetic Chat 模型；
2. 选择 `C:\SyntheticProject`；
3. 输入并发送首条消息；
4. 导航到 `#/workspace`；
5. 右侧 AI 对话自动打开；
6. 首条消息只产生一次 `POST /api/agent`；
7. 显示用户消息；
8. 显示流式 Synthetic 回复；
9. 输入框清空；
10. 刷新页面；
11. 重新打开项目 AI 对话；
12. 同一会话的用户和回复均恢复。

浏览器观察结果：

```json
{
  "url": "http://localhost:5174/#/workspace",
  "agentPosts": 1,
  "chatPressed": "true",
  "replyCount": 1,
  "draftText": "﻿\n",
  "model": "Synthetic Agent / Synthetic Agent Chat"
}
```

`draftText` 只有不可见 BOM/换行，不包含用户输入。

证据：

- `output/playwright/realModelProjectChatSmoke.png`
- 本地临时浏览器与 Vite 服务已关闭
- 没有访问真实供应商 Endpoint

## 10. 类型检查与构建

全部使用 Bun `1.4.3`：

- Server `bun run typecheck`：通过
- Web `bun run typecheck`：通过
- Desktop `bun run typecheck`：通过
- Server `bun run build`：通过
- Web `bun run build`：通过
- Desktop `bun run build`：通过

Desktop 最终产物：

```text
toonflow/build/desktop/app/stable-win-x64
```

构建告警：

- Windows 产物未签名；
- 既有 Vite config native loader 告警；
- 大面积前端 chunk 体积告警；
- TrumanMap/GLTF 相关既有浏览器外置告警。

构建通过不等于安装、Defender 或干净机验收通过。

工具链说明：

- 第一次 Desktop build 的子进程错误使用了 PATH 中的 Bun 1.3.13 并崩溃；
- 将锁定 Bun 1.4.3 目录置于 PATH 首位后重新构建成功；
- 本文报告仅采用最终 1.4.3 结果。

## 11. 实际修改文件

### Desktop / Server

- `toonflow/apps/desktop/src/connection.ts`
- `toonflow/apps/desktop/src/localGatewayPolicy.ts`（新）
- `toonflow/apps/desktop/src/modelCatalogBridge.ts`
- `toonflow/apps/server/src/agent/runtime/index.ts`
- `toonflow/apps/server/src/agent/runtime/requests.ts`
- `toonflow/apps/server/src/agent/runtime/sessions.ts`
- `toonflow/apps/server/src/routes/ai/models.ts`
- `toonflow/apps/server/src/utils/ai/chatV2.ts`（新）
- `toonflow/apps/server/src/utils/ai/index.ts`
- `toonflow/packages/modelCatalog/chat.ts`（新）

### Web

- `toonflow/apps/web/src/components/agent/conversation.vue`
- `toonflow/apps/web/src/components/agent/index.vue`
- `toonflow/apps/web/src/components/agent/sessionSelection.ts`（新）
- `toonflow/apps/web/src/components/modelPopover.vue`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPreview.ts`
- `toonflow/apps/web/src/components/studio/draftComposer.vue`
- `toonflow/apps/web/src/components/studio/homeComposer.vue`
- `toonflow/apps/web/src/components/studio/projectChat.vue`
- `toonflow/apps/web/src/components/studio/projectChatEntry.ts`（新）
- `toonflow/apps/web/src/pages/home/index.vue`
- `toonflow/apps/web/src/pages/workspace/index.vue`
- `toonflow/apps/web/src/stores/settings.ts`
- `toonflow/apps/web/src/stores/workspace.ts`

### Tests / Report

- `toonflow/tests/realModelAcceptance04/*.test.ts`
- `docs/realModelProjectChatImplementationReport.md`

## 12. 已知问题与未完成事项

1. 本轮没有调用任何真实供应商 API。
2. Desktop 产物未签名，不能据此证明 Defender、SmartScreen 或干净机安装通过。
3. 浏览器烟测使用隔离 API Mock，不是原生 WebView2 安装包烟测。
4. V2 Endpoint 仍允许任意 HTTPS 主机；本轮只增加禁止重定向和 timeout，没有新增域名白名单。
5. 真实请求计费、供应商错误码、DPAPI 在干净 Windows 用户下的凭据可用性仍需人工真实验收。
6. 构建仍保留既有 Vite、chunk size 和 GLTF 浏览器外置告警。

## 13. 最终判断

代码实现和 Synthetic 验证已达到：

```text
READY_FOR_MANUAL_REAL_MODEL_ACCEPTANCE
```

这表示：

- 首页到项目同一会话的链路已接通；
- V2 Chat 模型可以作为唯一 Windows Chat 模型来源；
- Agent Runtime 能使用 V2 `remoteModelId` 和 Host 凭据；
- 三种文本协议已通过本地回环流式验证；
- 消息写入既有 JSONL；
- 刷新和重新进入项目可恢复会话；
- 旧 Provider 不会成为 Windows Chat 的静默回退。

这不表示真实模型验收已通过。首次真实供应商请求仍需负责人单独授权，并遵守费用、Endpoint、数据范围、日志和未知结果不重试的边界。
