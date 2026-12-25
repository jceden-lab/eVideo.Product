# eVideo REAL-CHAT-ACCEPTANCE-02 完整生产 Chat 真实业务链路验收报告

日期：2026-12-10（上海）

最终状态：

```text
REAL_CHAT_ACCEPTED
```

Chat 真实调用、流式响应、生产工具链、同一会话多轮上下文、JSONL 持久化、刷新恢复、关闭并重开项目后的恢复，以及重开后的继续对话均已实际通过。

本轮同时发现一个非阻断的 P2 产品问题：重开没有 `assets` 目录的新项目时，后端会记录一次 `ENOENT` 和一次 404，但界面随后正常恢复，未影响 Chat 链路。该问题单独列在异常章节。

## 1. 工作区与执行基线

| 项目 | 实际值 |
| --- | --- |
| 唯一工作区 | `E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product` |
| 产品实现入口 | `toonflow/` |
| 当前分支 | `codex/eVideo-V0.1.0.0` |
| HEAD | `4d9c70ab7cc8e04402b9a9f6611a8a13bf2b95ca` |
| 当前用户 | `CCTVNULL\love_` |
| 主机 | `CCTVNULL` |
| 操作系统 | Windows 10.0.26200.0，x64 |
| 验收环境 | 开发机，当前正式 Windows 用户，不是干净机 |
| `toonflow/bun.lock` SHA-256 | `4D56442C26BF36B3AF64CB1A167AA3A5407D336C30E4CF82B7C732819DF3FBAB` |

开始前工作区状态：

| 项目 | 数量 |
| --- | ---: |
| 已跟踪修改 | 23 |
| 未跟踪文件或目录 | 16 |
| 合计 | 39 |

未执行 `reset`、`clean`、`checkout` 或 `restore`，未切换分支或 HEAD，未覆盖既有未提交文件，未修改 `bun.lock`。

## 2. Bun 与运行来源

本轮同时记录了验收命令使用的锁定 Bun、当前 PATH Bun 和正式安装版内置 Bun，避免混淆。

| 用途 | 版本 | 路径 | SHA-256 |
| --- | --- | --- | --- |
| 锁定验收 Bun，只读数据库和静态核算使用 | `1.4.3` | `C:\Users\love_\AppData\Local\Temp\evideo-bun-1.4.3\bun-windows-x64\bun.exe` | `095DB4ABAE203D42F29FDEC26DA4A882FCDE6333CDD84E40C0C7828C0CF543F6` |
| 正式安装版 Desktop 实际内置 Bun | `1.4.4` | `%LOCALAPPDATA%\local.evideo.desktop\stable\app\bin\bun.exe` | `CB1D8E6564E655E49D30CEAD359750A1CBBD12F42651CAA4B62244D7BD93C244` |
| 当前 PATH Bun | `1.3.13` | `D:\DevHome\.bun\bin\bun.exe` | `8DC0CD4351F596DF6BB71C03575168078BB0F9872EF4D5FF1B8579DD9507CF70` |

本轮没有因 PATH Bun 与锁定 Bun 版本不同而安装、升级或替换任何依赖。正式交互使用安装版自身内置的 Bun `1.4.4`。

## 3. 正式安装版一致性

实际启动地址中的版本和构建号：

```text
http://127.0.0.1:57073/?desktop=1&v=0.1.2&build=3qa0bpxyyx3si#/home
```

| 项目 | 实际值 |
| --- | --- |
| 产品 | eVideo |
| 版本 | `0.1.2` |
| build | `3qa0bpxyyx3si` |
| channel | `stable` |
| 安装目录 | `%LOCALAPPDATA%\local.evideo.desktop\stable` |
| 启动器 | `%LOCALAPPDATA%\local.evideo.desktop\stable\app\Resources\app\startupLauncher.exe` |
| 服务 bundle SHA-256 | `772140AE9B4B730551884EF34C4D99EA2919C218AABCCF03D4B4F45E679FF4AE` |
| ACL helper SHA-256 | `7383595A45C488F5D434AFF60AD67C6C4BED71B0212E4D675F2639055DB58D1A` |

服务 bundle 和 ACL helper 均与 Acceptance-05 P0 修复后的最终制品一致。未重新构建、覆盖安装或修改安装目录。

## 4. 正式 Catalog、Connection 与 Resolver

通过正式 Desktop UI 和正常 Host 路径读取正式 V2 Catalog，未读取、导出或输出 API Key、DPAPI 密文或明文。

Catalog 逻辑状态：

| 项目 | 实际值 |
| --- | --- |
| state | `ready`，模型列表和默认模型均正常可用 |
| revision | `10` |
| schemaVersion | `2` |
| writeEpoch | `11` |
| config SHA-256 | `A2A7AF588322C97BB55470DBB9BBDDADB666CA2927434ADA2A6761FA23C3E72C` |
| 模型总数 | 4 |
| 已启用模型 | 4 |
| Connection 总数 | 2 |
| 默认 Chat | `gpt-6-luna` |

默认 Chat 配置：

| 项目 | 实际值 |
| --- | --- |
| Connection | 研发测试 |
| Connection ID | `eVideodf38bd6e84584377871d53adf177a12c` |
| Protocol | `openai-completions` |
| Adapter | `openaiCompletions` |
| Endpoint | `https://litellm-openclaw.edensoft.com.cn/v1` |
| Endpoint Host | `litellm-openclaw.edensoft.com.cn` |
| remoteModelId | `gpt-6-luna` |
| contextWindow | 272000 |
| maxOutputTokens | 272000 |
| Connection timeout | 60 秒 |
| Connection retries | 0 |
| 自定义请求头 | 无 |
| 凭据状态 | `stored`，UI 显示“保留已保护的密钥” |

安全与执行边界：

- `openai-completions` 在正式协议注册表中唯一解析到 `openaiCompletions`。
- 正式 Windows 内测路径调用 `resolveLocalChatModel()`，没有回退旧 `settings.customProviders`。
- 真实 Chat 使用生产 `endpointFetch`。
- V2 Chat 设置 `disableAutoRetry = true`，SDK `maxRetries = 0`。
- Renderer 的 Catalog `read` 只获得快照和 `credentialStatus`；`readSecret` 只在 Desktop Host 内注册。
- API Key 由正常 Host/Resolver 路径交给本机 Server Runtime，未进入 Renderer、报告或日志。
- 未自动切换模型或 Provider。

## 5. 隔离验收项目

本轮新建了唯一临时项目：

```text
E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product\output\realChatAcceptance02\rca02-20261210-135057\project
```

创建时为真实空目录，通过首页“选择项目文件夹”正常选择，随后由产品正常流程创建：

- `画布1.json`
- `.agent/sessions/`
- 后续由真实工具调用创建 `acceptanceOutline.md`

未使用附件、图片、真实项目素材、客户资料、个人信息或商业机密。

## 6. 场景 A：真实 Chat 基础调用

第一条真实用户消息：

```text
帮我构思一个 60 秒的 AI 漫剧短片，主题是一个普通人在未来城市意外发现一封来自过去的信。请给出故事梗概、主要人物、分镜方向和视觉风格。
```

实际流程：

1. 首页选择隔离空目录。
2. 使用正式默认模型 `研发测试 / gpt-6-luna` 发送第一条消息。
3. 产品自动创建 `画布1.json`，进入项目工作区并打开右侧 AI 对话。
4. 观察到真实流式输出。
5. 模型先自然调用 `skillOperator`，再根据工具结果继续生成。
6. 最终 Assistant 消息完整结束，`stopReason = stop`。

第一轮最终内容生成了短片名《给未来的你》、主角林岚、60 秒分镜方向和视觉风格。

第一轮调用统计：

| 项目 | 实际值 |
| --- | ---: |
| 逻辑用户轮次 | 1 |
| 实际模型响应 | 2 |
| 工具调用 | 1 |
| 非缓存输入 Token | 17422 |
| 输出 Token | 1471 |
| 缓存读取 Token | 16986 |
| 缓存写入 Token | 0 |
| totalTokens | 35879 |

## 7. 场景 B：真实生产工具链

模型根据正常业务请求自然调用工具，没有伪造工具调用，没有关闭工具定义，没有修改正常工具注册行为。

本轮共发生 5 次工具调用：

| 顺序 | 工具 | 参数摘要 | 执行状态 | 结果返回模型 |
| ---: | --- | --- | --- | --- |
| 1 | `skillOperator` | `action=list` | 成功 | 是 |
| 2 | `skillOperator` | 读取全局 `workflow` 技能 | 成功 | 是 |
| 3 | `ls` | `path="."` | 成功 | 是 |
| 4 | `write` | 写入 `acceptanceOutline.md` | 成功 | 是 |
| 5 | `read` | 回读 `acceptanceOutline.md` | 成功 | 是 |

核对结果：

| 检查 | 结果 |
| --- | --- |
| 工具定义实际传入 | PASS，模型能够产生真实工具调用 |
| 模型发起工具调用 | PASS，5 次 |
| 工具实际执行 | PASS，5 次 |
| 工具返回结果 | PASS，5 次 |
| 模型根据工具结果继续生成 | PASS |
| 重复执行 | 未发现。`skillOperator` 两次调用分别为 `list` 和 `read workflow`，不是重复调用 |
| 工具错误 | 0 |
| 权限、路径或序列化错误 | 0 |
| SubAgent | 0，本轮未触发 |
| Memory | 0，本轮未触发 |
| Video 工具 | 0 |

第二轮用户要求把一页式执行清单写入当前项目并回读。模型实际执行：

```text
skillOperator -> ls -> write -> read -> final assistant response
```

`write` 返回：

```text
Successfully wrote to acceptanceOutline.md
```

`read` 返回文件正文，最终模型回复确认写入并回读成功。

工具创建的文件：

| 项目 | 实际值 |
| --- | --- |
| 路径 | `acceptanceOutline.md` |
| 长度 | 2877 字节 |
| SHA-256 | `B2BFECFE2512C73D72901BAD1D232CA58001682FDA981562A8D8870305CF6D96` |
| 标题 | 《给未来的你》｜60 秒 AI 漫剧执行清单 |
| 主角 | 林岚 |

## 8. 场景 C：同一会话连续对话

同一会话共发送 4 条真实用户消息，全部写入同一个 JSONL。

用户轮次与 usage：

| 轮次 | 用户消息 ID | 实际模型响应 | 工具调用 | 非缓存输入 | 输出 | 缓存读取 | 缓存写入 | totalTokens |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | `79e0afe7` | 2 | 1 | 17422 | 1471 | 16986 | 0 | 35879 |
| 2 | `243ac968` | 5 | 4 | 32125 | 1269 | 179474 | 0 | 212868 |
| 3 | `a747ea6c` | 1 | 0 | 87 | 21 | 49526 | 0 | 49634 |
| 4 | `10cda7f9` | 1 | 0 | 43 | 30 | 49610 | 0 | 49683 |

上下文核验：

| 核验项 | 实际结果 |
| --- | --- |
| 第一轮后的第二轮理解前文 | PASS，保留《给未来的你》和林岚 |
| 刷新后的第三轮理解前文 | PASS，正确回答短片名和主角名 |
| 关闭并重开项目后的第四轮理解前文 | PASS，正确回答“是，仍为 60 秒” |
| 多轮消息串会话 | 未发现，只有 1 个会话文件 |
| 流式响应和结束状态 | PASS |

第三轮最终回答：

```text
短片名：《给未来的你》
主角名：林岚
```

第四轮最终回答：

```text
是，仍为 60 秒。
```

## 9. 场景 D：消息持久化与恢复

正式会话文件：

```text
.agent/sessions/2026-12-10T05-52-15-726Z_01a25e82-6d6e-7366-b712-72c6475dd149.jsonl
```

| 项目 | 实际值 |
| --- | --- |
| Session ID | `01a25e82-6d6e-7366-b712-72c6475dd149` |
| Session 开始时间 | `2026-12-10T05:52:15.726Z` |
| JSONL 行数 | 34 |
| 用户消息数 | 4 |
| Assistant 消息数 | 9 |
| 工具调用消息 | 5 |
| ToolResult 消息 | 5 |
| 工具错误 | 0 |
| 自动重试标记 | 0 |
| Assistant error 状态 | 0 |
| 最后消息时间 | `2026-12-10T05:57:03.706Z` |
| JSONL 长度 | 224288 字节 |
| JSONL SHA-256 | `78360722DDF8EBDEF9137F2F9447BCE069C6B2C6FFB1B0846AC0D634C9B2C692` |

用户消息、Assistant 消息、工具调用和 ToolResult 均写入同一 JSONL，消息 ID、`parentId` 和 Session ID 关联正确。

恢复结果：

| 操作 | 结果 |
| --- | --- |
| 刷新页面 | PASS，右侧对话关闭后重新打开可恢复全部消息和工具记录 |
| 刷新后继续对话 | PASS，第三轮正确回答历史中的短片名和主角名 |
| 关闭项目并返回项目列表 | PASS，临时项目仍在列表 |
| 重新打开临时项目 | PASS，同一会话和全部消息恢复 |
| 重开后继续对话 | PASS，第四轮正确回答片长仍为 60 秒 |

画布文件：

| 项目 | 实际值 |
| --- | --- |
| 路径 | `画布1.json` |
| 长度 | 118 字节 |
| SHA-256 | `57E7C03E649B3905979973E7518E459F5636A7646DEC8103A81BF380EE41A3B3` |

## 10. 请求与模型 usage 汇总

真实供应商 Chat 调用情况：

| 项目 | 实际值 |
| --- | ---: |
| 逻辑用户轮次 | 4 |
| 实际模型响应或供应商 Chat 调用 | 9 |
| 工具调用 | 5 |
| 工具结果 | 5 |
| 自动重试 | 0 |
| 自动模型切换 | 0 |
| 旧 Provider 回退 | 0 |
| UNKNOWN 后重发 | 0 |
| Video API 调用 | 0 |

Token usage 汇总：

| 项目 | 实际值 |
| --- | ---: |
| 非缓存输入 Token | 49677 |
| 缓存读取 Token | 295596 |
| 输入 Token 合计，含缓存读取 | 345273 |
| 输出 Token | 2791 |
| 缓存写入 Token | 0 |
| totalTokens，按 Runtime 字段求和 | 348064 |

供应商返回的 usage 已通过生产 `billingUsage` 路径读取并写入 JSONL。

## 11. HTTP 状态观测能力与限制

当前正式 Runtime 没有把 SDK `onResponse` 或原始 HTTP status 暴露到 Agent 事件、JSONL 或 UI。

因此：

| 项目 | 结果 |
| --- | --- |
| 原始 HTTP status | `UNKNOWN` |
| 是否另发请求补测状态 | 否 |
| 是否根据成功流猜测 HTTP 200 | 否，报告不把推测写成事实 |
| 流式协议结果 | PASS，真实流式内容和正常结束已观察 |
| 供应商 usage | 已取得 |
| 请求失败或错误响应 | 未发现 |

按验收单允许项，本轮未为了 HTTP 状态观测修改生产 Runtime。若后续需要逐请求记录 HTTP status，建议另开最小改动单，只透传 status，不记录 Headers、Authorization、Cookie 或敏感正文。

## 12. 费用信息

供应商单价、套餐余额、实际结算金额和人民币费用均未由产品或供应商响应提供。

| 项目 | 结果 |
| --- | --- |
| 模型 usage | 已取得 |
| 供应商计费信息 | `UNKNOWN` |
| 实际人民币费用 | `UNKNOWN` |
| 是否把 UNKNOWN 写成零费用 | 否 |

JSONL 中 Runtime 的 `cost` 字段为内部占位值 0，不代表供应商实际计费，不能作为零费用证据。

## 13. 异常与问题

### P2：新项目缺少 `assets` 目录时产生 ENOENT 和 404

关闭并重开临时项目期间，安装版日志记录：

```text
[2026-12-10T05:55:36.325Z] [error] Error: ENOENT: no such file or directory, scandir '...\project\assets'
[2026-12-10T05:55:36.373Z] [error] Error: 工作目录不存在，请重新选择文件夹
```

实际核对：

- 临时项目根目录存在。
- 缺失的是新项目尚未创建的 `assets` 目录。
- 该错误没有阻止项目重开、会话恢复或后续真实 Chat。
- 重开后第四轮真实模型调用成功。

判断：非 Chat 阻断问题，但属于产品缺陷。新项目没有 `assets` 目录时应按空素材目录处理，不应记录“工作目录不存在”的误导性 404。建议单独立项修复，不在本轮 Chat 验收中扩大修改。

### HTTP 状态不可见

见第 11 节。属于已知观测限制，不阻断本轮真实 Chat 验收。

### 未发现的其他问题

- 未发现凭据解析失败。
- 未发现 Endpoint Host 失败。
- 未发现模型不存在。
- 未发现 Adapter 参数映射错误。
- 未发现流式响应无法完成。
- 未发现工具执行错误。
- 未发现 JSONL 写入失败。
- 未发现会话恢复失败。
- 未发现异常自动重试或重复提交。
- 未发现正式模型配置被修改。

## 14. 正式数据保护

正式模型数据库逻辑数据在测试前后一致：

| 项目 | 测试前 | 测试后 |
| --- | ---: | ---: |
| revision | 10 | 10 |
| schemaVersion | 2 | 2 |
| writeEpoch | 11 | 11 |
| config SHA-256 | `A2A7AF588322C97BB55470DBB9BBDDADB666CA2927434ADA2A6761FA23C3E72C` | `A2A7AF588322C97BB55470DBB9BBDDADB666CA2927434ADA2A6761FA23C3E72C` |
| 默认 Chat | `gpt-6-luna` | `gpt-6-luna` |
| Connection 数 | 2 | 2 |
| 模型数 | 4 | 4 |

未修改：

- 正式模型配置。
- Connection。
- API Key 或 DPAPI 凭据。
- 正式项目。
- 既有真实会话。
- `bun.lock`。

本轮只新增隔离项目目录和本报告。

## 15. Video 边界

| 项目 | 实际调用次数 |
| --- | ---: |
| Kling Video Omni 4.0 | 0 |
| 其他 Video 模型 | 0 |
| Video 创建任务接口 | 0 |
| Video 状态查询接口 | 0 |

即使第一轮内容包含 60 秒短片建议，也未创建任何 Video 任务。

## 16. 验收清单

| 验收项 | 结果 |
| --- | --- |
| 正式安装版与 Acceptance-05 最终制品一致 | PASS |
| 正式 Catalog 可用 | PASS |
| 默认模型为 `gpt-6-luna` | PASS |
| Connection 为研发测试 | PASS |
| Resolver 解析模型、Adapter 和凭据引用 | PASS，真实调用成功 |
| API Key 只通过正常 Host/Resolver 使用 | PASS |
| Renderer 不获得 API Key | PASS，静态路径确认 |
| 实际供应商请求使用 `endpointFetch` | PASS，生产路径确认 |
| 自动模型切换和旧 Provider 回退禁止 | PASS |
| 正常 Chat 和工具链未被验收专用限制修改 | PASS |
| 正式模型数据库逻辑数据未变化 | PASS |
| 首页到项目 Chat 正常 | PASS |
| 真实流式 Chat | PASS |
| 真实生产工具链 | PASS |
| 同一会话多轮上下文 | PASS |
| JSONL 持久化 | PASS |
| 刷新恢复 | PASS |
| 关闭并重开项目恢复 | PASS |
| 重开后继续对话 | PASS |
| HTTP status | `UNKNOWN`，已按允许项记录 |
| 费用 | `UNKNOWN` |
| Video 调用 | 0 |

## 17. 最终判断

正式安装版通过完整生产 Chat 真实业务链路验收：

- 使用正式 V2 Model Catalog。
- 使用正式默认模型 `研发测试 / gpt-6-luna`。
- 使用正式生产 Agent Runtime、工具链和 Resolver。
- 未设置人为 Token、调用次数或人民币费用上限。
- 真实调用 9 次模型响应。
- 真实工具调用 5 次，全部成功。
- 4 轮真实用户消息全部持久化并在刷新、关闭项目、重开项目和继续对话后恢复。
- Video 调用次数为 0。

最终状态：

```text
REAL_CHAT_ACCEPTED
```

非阻断遗留：

1. HTTP status 当前为 `UNKNOWN`，符合本轮允许项，但建议后续单独补充安全状态观测。
2. 新项目缺少 `assets` 目录时重开会产生误导性 ENOENT/404 日志，建议按 P2 单独修复。

停止验收，等待负责人审阅。
