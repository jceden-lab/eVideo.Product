# eVideo REAL-CHAT-ACCEPTANCE-01-R1 参数收敛与授权准备报告

日期：2026-12-10（上海）

最终状态：

```text
BLOCKED_BEFORE_REAL_CALL
```

本轮未发出真实供应商请求，未产生费用，未创建临时项目或真实会话。阻断原因是现有生产 Agent Runtime 无法在不修改代码的情况下同时满足：

- 请求级 `maxOutputTokens=64`。
- 从真实 HTTP Response 安全取得供应商状态码。
- 关闭工具定义和工具调用能力。

## 1. 工作区

| 项目 | 实际值 |
| --- | --- |
| 唯一工作区 | `E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product` |
| 分支 | `codex/eVideo-V0.1.0.0` |
| HEAD | `4d9c70ab7cc8e04402b9a9f6611a8a13bf2b95ca` |
| 工作区状态 | 23 个修改、15 个未跟踪，共 38 项 |
| 相对原准备报告的差异 | 原报告文件本身成为新增未跟踪文件；未发现其他异常的源码状态变化 |
| 锁定 Bun | 1.4.3 |
| Bun SHA-256 | `095DB4ABAE203D42F29FDEC26DA4A882FCDE6333CDD84E40C0C7828C0CF543F6` |
| `toonflow/bun.lock` SHA-256 | `4D56442C26BF36B3AF64CB1A167AA3A5407D336C30E4CF82B7C732819DF3FBAB` |

未执行 reset、clean、checkout、restore，未修改 `bun.lock`。

## 2. 安装版一致性

| 项目 | 实际值 |
| --- | --- |
| 版本 | 0.1.2 |
| build | `3qa0bpxyyx3si` |
| channel | stable |
| 服务 bundle SHA-256 | `772140AE9B4B730551884EF34C4D99EA2919C218AABCCF03D4B4F45E679FF4AE` |

安装版仍与 Acceptance-05 P0 修复后的最终制品一致。

## 3. 正式 Catalog 复核

通过正常 Desktop Host 读取正式 V2 Catalog：

```json
{
  "state": "ready",
  "revision": 10,
  "defaultStatus": "valid",
  "connection": "研发测试",
  "modelId": "gpt-6-luna",
  "protocol": "openai-completions",
  "credentialStatus": "stored",
  "catalogMaxOutputTokens": 272000,
  "adapterId": "openaiCompletions",
  "executionKind": "real"
}
```

其余固定数据：

| 项目 | 实际值 |
| --- | --- |
| Connection ID | `eVideodf38bd6e84584377871d53adf177a12c` |
| remoteModelId | `gpt-6-luna` |
| Endpoint Host | `litellm-openclaw.edensoft.com.cn` |
| Connection timeout | 60 秒 |
| Connection retries | 0 |
| Renderer 凭据 | 不可见 |
| 旧 Provider 回退 | 禁止 |

未输出 API Key、DPAPI 内容或敏感请求头。

## 4. R1-01：最大输出 Token 收敛

### 4.1 要求值

| 项目 | 值 |
| --- | ---: |
| 正式 Catalog 原始 maxOutputTokens | 272000 |
| 本次要求的请求级覆盖值 | 64 |
| 当前生产 Runtime 可确认的最终 Adapter 值 | 272000 |
| 状态 | `BLOCKED` |

### 4.2 实际调用链

```text
POST /api/agent
  -> AgentOptions
  -> createAgentModel()
  -> ModelRuntime model.maxTokens = catalog maxOutputTokens
  -> Agent streamFunction
  -> openai-completions adapter
```

当前 `POST /api/agent` 输入 schema 不包含：

```text
maxOutputTokens
maxTokens
samplingParams
```

`AgentOptions`、`run()`、`createAgentModel()` 也没有请求级输出上限参数。

`createAgentModel()` 固定执行：

```ts
contextWindow: model.contextWindow,
maxTokens: model.maxOutputTokens
```

当前 Catalog 的 `maxOutputTokens=272000`，因此 Runtime model 的 `maxTokens` 为 272000。

SDK 的 simple options 在未传入请求级 `maxTokens` 时使用：

```text
options.maxTokens ?? model.maxTokens
```

OpenAI Completions Adapter 只在 `options.maxTokens` 存在时写入：

```text
max_tokens 或 max_completion_tokens
```

现有生产入口没有把 64 写入 `options.maxTokens`。

### 4.3 结论

本次真实请求无法确认最终 Adapter 使用 64 Token。按负责人固定边界，不允许退回 272000，也不允许静默忽略上限。

最小修复建议：

- 由独立变更单为 Agent 验收入口增加受控的请求级 `maxOutputTokens`。
- 仅允许显式、正安全整数并在合理上限内。
- `run()` 将覆盖值传入实际 stream 的 `options.maxTokens`。
- 在 `onPayload` 观察阶段确认最终 payload 的 `max_tokens` 或 `max_completion_tokens` 等于 64。
- 不修改 Catalog、Connection 或正常 Chat 默认行为。

本轮未实施该修复。

## 5. R1-02：HTTP 状态与 SSE 协议结果

### 5.1 SDK 能力

已安装的 `pi-ai 0.85.1` 在 OpenAI Completions Adapter 中提供：

```text
options.onResponse({ status, headers }, model)
```

该回调在真实 HTTP Response 建立后、SSE body 解析前调用，可以取得：

```text
httpStatus
```

### 5.2 当前产品路径

`apps/server/src/agent/runtime/requests.ts` 没有向 SDK 配置 `onResponse`，Agent 流事件和 AgentEvent 也不包含供应商 HTTP 状态。

因此当前产品路径只能观察：

- SSE 协议是否开始。
- 文本、思考、工具和 usage 事件数量。
- 最终 `stopReason`。
- 本地耗时。

不能从现有产品事件中直接、可靠地取得真实 HTTP 状态。

### 5.3 不允许的替代方式

以下方式不符合本轮要求：

- 根据 SSE 正常结束推断 HTTP 200。
- 直接调用供应商 `/models` 或 Chat Endpoint 补充状态。
- 绕过 Agent Runtime 自建第二套 Chat 客户端。
- 记录完整响应正文、Authorization、Cookie 或敏感头。

### 5.4 状态

| 字段 | 当前能力 |
| --- | --- |
| `httpStatus` | `UNKNOWN` |
| `streamProtocolResult` | 可由 Agent 事件推导 |
| `finishReason` | 可由 AssistantMessage stopReason 取得 |
| `requestOutcome` | 可记录 |
| `durationMs` | 可由本地计时取得 |

最小修复建议：

- 将 SDK `onResponse` 接到 Agent Runtime 内部的安全观察器。
- 只透传 `httpStatus`，不透传响应正文或敏感头。
- AgentEvent 增加固定字段的响应状态事件。
- 对异常消息做固定错误码归一化，不原样写入 SDK 异常。

本轮未实施该修复。

## 6. R1-03：输入与工具暴露范围

### 6.1 可确认的最小用户输入

固定用户文本保持不变：

```text
EV-CHAT-ACCEPTANCE-01: Reply with exactly OK. Do not call tools, read or write files, create Video tasks, or include other text.
```

后续若授权执行，应使用独立临时项目，且：

- 无附件。
- 无图片。
- 无项目素材。
- 无 Canvas。
- 无 mentions。
- 无历史消息。
- 无真实会话文件。

### 6.2 仍会发送的标准内容

当前 Agent Runtime 始终构建：

- 默认 Agent system prompt。
- 工具名称、描述、JSON Schema 和工具补充规则。
- 当前日期、时区和平台。
- 已启用技能目录。

当前设置中：

- 自定义 system prompt：未配置。
- 全局 `AGENTS.md`：不存在。
- 全局记忆文档：不存在。
- 临时项目 `AGENTS.md`：后续空临时项目不会存在。

因此不包含正式项目正文或真实会话历史，但仍包含产品默认指令和工具 schema。

### 6.3 工具暴露

`POST /api/agent` 没有 `noTools`、`tools: []` 或等价请求参数。

生产 `run()` 固定调用：

```text
createAgentTools()
```

并至少加入：

| 工具 | 来源 |
| --- | --- |
| `searchPluginMarket` | 固定 plugin market tools |
| `installMarketPlugin` | 固定 plugin market tools |
| `listAgents` | 固定 Agent team tools |
| `sendAgentMessage` | 固定 Agent team tools |
| `subAgent` | 固定子 Agent 工具 |
| `memory` | 默认 memory 设置开启时加入 |

还可能加入：

- 已启用节点 Server 工具。
- 已启用本地 Tool。
- MCP 工具。

固定提示词要求不调用工具，但不构成运行时拒绝。当前 Runtime 没有从请求级彻底移除工具定义。

### 6.4 状态

| 要求 | 状态 |
| --- | --- |
| 不附带工具定义 | BLOCKED |
| 不发送工具 JSON Schema | BLOCKED |
| 不允许模型调用工具 | BLOCKED |
| 不附带真实项目素材 | PASS |
| 不附带真实历史 | PASS |
| 保留正式 Resolver/Adapter | PASS |

最小修复建议：

- 仅对显式验收请求提供 `noTools` 模式。
- 使用现有 SDK 的 `noTools: "all"` 或空 allowlist。
- 不改变正常用户 Chat 的默认工具行为。
- 保持同一 Resolver、Adapter 和 endpointFetch。

本轮未实施该修复。

## 7. Endpoint、重试与回退

| 检查 | 结果 |
| --- | --- |
| 真实请求使用 `endpointFetch` | PASS，代码路径确认 |
| 自动重试 | PASS，关闭 |
| SDK `maxRetries` | PASS，由 `disableAutoRetry` 设为 0 |
| 自动切换模型 | PASS，禁止 |
| 旧 Provider 回退 | PASS，禁止 |
| 重定向 | PASS，禁止 |
| 首条消息重复提交 | PASS，现有一次性 pending 状态机 |
| UNKNOWN 后禁止重发 | PASS，执行规则固定 |
| Video | PASS，不调用 |
| 长时间自动轮询 | PASS，不适用 |

Endpoint 行为通过，但不足以消除 Token、HTTP 状态和工具暴露三个阻断。

## 8. 正式数据保护

| 项目 | 结果 |
| --- | --- |
| SQLite `quick_check` | `ok` |
| schemaVersion | 2 |
| revision | 10 |
| writeEpoch | 11 |
| 默认 Chat | `gpt-6-luna` |
| 正式模型配置修改 | 无 |
| Connection 修改 | 无 |
| API Key / DPAPI 修改 | 无 |
| 正式项目或真实会话修改 | 无 |
| 临时项目目录 | 未创建 |
| 真实消息 JSONL | 未创建 |

正常 Host 读取可能触发 SQLite 自身 WAL checkpoint，但不改变逻辑 revision、配置或凭据。

## 9. 费用与调用状态

| 项目 | 状态 |
| --- | --- |
| estimatedCost | `UNKNOWN` |
| 真实 Chat 请求次数 | 0 |
| 真实 Video 请求次数 | 0 |
| 计费 | 0 元 |
| UNKNOWN 请求 | 未发生 |
| 重试 | 0 |
| 自动切换 | 0 |

供应商单价、套餐余额和人民币预算仍无法核实，不得声称零成本。

## 10. 最终授权摘要

以下仅为负责人审阅用摘要，当前不可执行：

| 项目 | 固定值 |
| --- | --- |
| 模型 | `gpt-6-luna` |
| Connection | 研发测试 |
| Protocol | `openai-completions` |
| Adapter | `openaiCompletions` |
| Endpoint Host | `litellm-openclaw.edensoft.com.cn` |
| 请求次数 | 最多 1 次 |
| 自动重试 | 0 |
| 模型切换 | 禁止 |
| 旧 Provider 回退 | 禁止 |
| 请求超时 | 60 秒 |
| 本次要求 maxOutputTokens | 64 |
| 当前生产 Runtime 可确认值 | 272000 |
| 附件、图片、项目素材 | 无 |
| Video | 禁止 |
| estimatedCost | `UNKNOWN` |
| UNKNOWN 后重发 | 禁止 |

真实请求次数仍为 0，费用为 0。

最终状态：

```text
BLOCKED_BEFORE_REAL_CALL
```

必须先在独立授权范围内完成最小 Runtime 修改并重新验证以下三项，才能重新申请真实调用：

1. 请求级 `maxOutputTokens=64` 可确认进入实际 Adapter payload。
2. 真实 HTTP `httpStatus` 可由 SDK `onResponse` 安全取得，且与 SSE 协议结果分开记录。
3. 显式验收请求可关闭全部工具定义与工具调用，同时继续使用正式 Resolver、Adapter 和 `endpointFetch`。

当前停止，不等待或暗示真实调用授权。
