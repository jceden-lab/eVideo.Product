# eVideo REAL-CHAT-ACCEPTANCE-01 准备报告

日期：2026-12-10（上海）

最终状态：

```text
READY_FOR_OWNER_REAL_CALL_APPROVAL
```

真实 Chat 请求尚未发出。本报告只完成只读准备和一次性调用闸门，不包含供应商调用、计费结果或真实流式响应。

## 1. 基线

| 项目 | 实际值 |
| --- | --- |
| 唯一工作区 | `E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product` |
| 分支 | `codex/eVideo-V0.1.0.0` |
| HEAD | `4d9c70ab7cc8e04402b9a9f6611a8a13bf2b95ca` |
| 工作区状态 | 23 个修改、14 个未跟踪，共 37 项；未执行 reset、clean、checkout 或 restore |
| 当前 Windows 用户 | `CCTVNULL\love_` |
| 用户 SID | `S-1-5-21-3736223876-3929745796-2067958808-1001` |
| 当前进程完整性 | High |
| 锁定 Bun | 1.4.3 |
| Bun SHA-256 | `095DB4ABAE203D42F29FDEC26DA4A882FCDE6333CDD84E40C0C7828C0CF543F6` |
| `toonflow/bun.lock` SHA-256 | `4D56442C26BF36B3AF64CB1A167AA3A5407D336C30E4CF82B7C732819DF3FBAB` |

## 2. 安装版一致性

| 项目 | 实际值 |
| --- | --- |
| 产品 | eVideo |
| 版本 | 0.1.2 |
| build | `3qa0bpxyyx3si` |
| channel | stable |
| 安装入口 | `%LOCALAPPDATA%\local.evideo.desktop\stable\app\Resources\app\startupLauncher.exe` |
| 服务 bundle SHA-256 | `772140AE9B4B730551884EF34C4D99EA2919C218AABCCF03D4B4F45E679FF4AE` |
| ACL helper SHA-256 | `7383595A45C488F5D434AFF60AD67C6C4BED71B0212E4D675F2639055DB58D1A` |

安装版 build 与 Acceptance-05 P0 修复后的最终制品一致。

## 3. 正式 Catalog 与 Resolver

通过正常 Desktop Host 路径读取正式 V2 Catalog，并调用生产 Resolver：

```json
{
  "catalog": {
    "state": "ready",
    "revision": 10,
    "defaultStatus": "valid",
    "modelCount": 2
  },
  "selected": {
    "providerLabel": "研发测试",
    "modelId": "gpt-6-luna",
    "remoteModelId": "gpt-6-luna",
    "protocol": "openai-completions",
    "credentialStatus": "stored",
    "contextWindow": 272000,
    "maxOutputTokens": 272000
  },
  "resolver": {
    "adapterId": "openaiCompletions",
    "timeoutMs": 60000,
    "disableAutoRetry": true,
    "apiKeyPresent": true,
    "headerNames": [],
    "baseUrlHost": "litellm-openclaw.edensoft.com.cn"
  }
}
```

Constraint：

- 未输出 API Key。
- 未输出 DPAPI 明文或密文。
- `apiKeyPresent` 只表示正常 Resolver 路径获得了内存凭据引用。
- 未通过独立接口读取、导出或持久化凭据存储内容。

正式数据只读检查：

| 项目 | 结果 |
| --- | --- |
| SQLite `quick_check` | `ok` |
| schemaVersion | 2 |
| revision | 10 |
| writeEpoch | 11 |
| 默认 Chat | `gpt-6-luna` |
| 备份/receipt | 未新增 |

Host 读取可能触发 SQLite 自己维护的 WAL checkpoint，但未执行配置写入、迁移、备份、ACL 修改或凭据修改。

## 4. 正式模型摘要

| 项目 | 实际值 |
| --- | --- |
| 默认 Chat Model ID | `gpt-6-luna` |
| remoteModelId | `gpt-6-luna` |
| Connection 名称 | 研发测试 |
| Connection ID | `eVideodf38bd6e84584377871d53adf177a12c` |
| Protocol | `openai-completions` |
| Adapter | `openaiCompletions` |
| Endpoint Host | `litellm-openclaw.edensoft.com.cn` |
| credentialStatus | `stored` |
| Connection timeout | 60 秒 |
| Connection retries | 0 |
| 自定义请求头 | 无 |
| contextWindow | 272000 |
| maxOutput | 272000 |

预计费用或额度：

```text
UNKNOWN
```

现有配置没有可核实的供应商单价、套餐余额或本轮人民币预算，不能虚构费用。

## 5. 安全边界确认

### 5.1 凭据边界

- Renderer 只能通过 Catalog 投影获得 `credentialStatus`，不能获得 `keys`、密文或明文。
- Bridge 的 `read` 返回 Catalog snapshot；`readSecret` 只在 Desktop Host 内使用。
- Chat Resolver 在 Desktop/Server 本机运行时内读取凭据，并把内存密钥交给 Adapter。
- Renderer 的 `/api/agent` 请求只包含 `providerId`、`modelId`、prompt、directory、session 等逻辑字段，不包含 API Key。
- Catalog 错误和 Chat Resolver 错误只返回固定状态，不回显密钥、Authorization 或密文。

### 5.2 Endpoint 与代理

- 真实 Chat 请求使用 `endpointFetch`。
- Adapter 为 `openaiCompletions`。
- Endpoint Host 为 `litellm-openclaw.edensoft.com.cn`。
- 系统代理当前启用，但应用网络配置未设置代理；`endpointFetch` 直连策略生效。
- 若应用代理配置生效，现有策略会在无法确认代理目标绑定时失败关闭。

### 5.3 单次发送与重试

| 属性 | 实际实现 |
| --- | --- |
| 自动重试 | 关闭 |
| SDK `maxRetries` | 0 |
| 自动切换模型 | 禁止 |
| 自动回退旧 Provider | 禁止 |
| 重定向 | `redirect: "error"` |
| 首条消息重复提交 | 既有一次性 pending 状态机 |
| UNKNOWN 后重发 | 禁止 |

实现依据：

- `chatV2.ts` 返回 `disableAutoRetry: true`。
- Agent Runtime 检测 `disableAutoRetry` 后关闭 Session 自动重试。
- 供应商 stream 显式设置 `maxRetries: 0`。
- `getConfiguredModel()` 在 Windows 内测路径直接走 `resolveLocalChatModel()`，不读取 `settings.customProviders`。
- `endpointFetch` 强制禁止重定向。

## 6. 一次性调用闸门

负责人授权前不得执行以下请求。

| 项目 | 闸门值 |
| --- | --- |
| 模型 | `gpt-6-luna` |
| Connection | 研发测试 |
| Protocol | `openai-completions` |
| Adapter | `openaiCompletions` |
| Endpoint Host | `litellm-openclaw.edensoft.com.cn` |
| 请求次数上限 | 1 |
| 自动重试 | 0 |
| 自动模型切换 | 禁止 |
| 最大等待时间 | 60 秒 |
| 最大输出 Token | 272000 |
| 附件 | 无 |
| 图片 | 无 |
| 项目素材 | 无 |
| Video 请求 | 禁止 |

固定用户测试文本：

```text
EV-CHAT-ACCEPTANCE-01: Reply with exactly OK. Do not call tools, read or write files, create Video tasks, or include other text.
```

该文本不含个人信息、项目内容、路径、密钥或业务素材。

受控执行将使用本轮新建的临时项目：

```text
%WORKSPACE%\output\realChatAcceptance01\<runId>
```

临时会话只写入该临时项目的 `.agent/sessions`，不触碰真实项目或真实会话。

## 7. 发送数据摘要

真实请求可能包含：

- 固定用户测试文本。
- 产品标准 Agent system prompt。
- 本机内置工具名称和 JSON Schema。
- 模型定义与输出参数。

真实请求不包含：

- API Key 以外的供应商鉴权值。API Key 由 Adapter 加入 Authorization，只存在于服务进程内存和供应商请求头。
- 真实项目内容。
- 真实会话历史。
- 用户选择的图片、视频、音频或文档。
- 文件系统绝对路径。
- 其他 Connection 的配置或凭据。

不会记录：

- API Key。
- Authorization Header。
- Cookie 或代理凭据。
- 完整敏感请求头。
- 供应商返回的敏感正文。
- DPAPI 数据。

## 8. 执行与停止规则

获得明确授权后：

1. 确认正式 Catalog revision 仍为 10、默认模型仍为 `gpt-6-luna`。
2. 创建本轮唯一临时项目和会话。
3. 发送 1 次请求，不产生并行调用。
4. 请求发出后禁止人工或 UI 再次点击发送。
5. 记录本地开始时间、完成时间和耗时。
6. 记录供应商 HTTP 状态；成功 SSE 的 HTTP 状态应为 200，失败时只记录不含敏感正文的状态或错误码。
7. 记录协议事件数量和最终 stopReason。
8. 读取同一 JSONL，核对 user/assistant 消息关联。
9. 重新打开临时项目，核对会话恢复。
10. 任一步出现超时、断流、响应无法判断或内容不确定，标记 `UNKNOWN` 并立即停止，不重发。

如果当前产品 API 未能直接暴露底层 HTTP 状态：

- 成功完成 SSE 的请求记录为 HTTP 200 的成功协议结果。
- 错误状态仅记录 SDK 安全暴露的 HTTP 状态或固定错误码。
- 无法确认 HTTP 结果时标记 `UNKNOWN`，不得推测成功。

## 9. 当前状态

| 检查项 | 状态 |
| --- | --- |
| 安装版与最终制品一致 | PASS |
| V2 Catalog 可用 | PASS |
| 默认模型为 `gpt-6-luna` | PASS |
| Connection 为研发测试 | PASS |
| Protocol / Adapter 可解析 | PASS |
| credentialStatus | `stored` |
| API Key 只在正常 Host/Resolver 路径使用 | PASS |
| Renderer 不接收 Key | PASS |
| `endpointFetch` 入口 | PASS |
| 自动重试 | 0 |
| 自动模型切换 | 禁止 |
| 请求次数闸门 | 1 |
| 最大等待时间 | 60 秒 |
| 最大输出 Token | 272000 |
| 预计费用 | UNKNOWN |
| 真实供应商请求 | 未发出 |
| 计费 | 0 元 |
| HTTP / 协议结果 | 未执行 |
| 流式响应 | 未执行 |
| JSONL 持久化 | 未执行真实消息 |
| 刷新恢复 | 未执行真实会话 |
| UNKNOWN | 未发生 |

既有 Synthetic 回归：

```text
52 pass
0 fail
256 expect() calls
```

覆盖 V2 Catalog、Host 不可用失败关闭、凭据缺失、默认失效、自动重试禁止、三种文本协议回环、停止、首条消息一次性认领和 JSONL 恢复。Synthetic 结果不等同于真实 Chat 成功。

## 10. 最终判断

本地 Host、Resolver、Adapter 选择和凭据引用已准备完成。请求参数、次数、超时、输出上限和停止条件已经明确，当前不存在需要自动重试或回退的配置。

真实调用仍被负责人授权闸门阻断。

最终状态：

```text
READY_FOR_OWNER_REAL_CALL_APPROVAL
```

等待负责人明确批准以下三项后，才可进入第三阶段：

1. 允许对 `研发测试 / gpt-6-luna` 发起 1 次真实 Chat 请求。
2. 接受最大等待时间 60 秒和最大输出 Token 272000。
3. 接受费用未知；真实请求发出后若结果为 UNKNOWN 或超时，不重发并停止。
