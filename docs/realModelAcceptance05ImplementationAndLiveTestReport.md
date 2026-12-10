# eVideo 真实模型验收 05 实施与受控调用报告

任务日期：2026-12-10（上海）

最终状态：`SECURITY_GATES_PENDING`

## 1. 基线与环境

| 项目 | 实际值 |
| --- | --- |
| 唯一工作区 | `E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product` |
| 分支 | `codex/eVideo-V0.1.0.0` |
| HEAD | `4d9c70ab7cc8e04402b9a9f6611a8a13bf2b95ca` |
| 项目实现入口 | `toonflow/` |
| 锁文件 | `toonflow/bun.lock` |
| 锁文件 SHA-256 | `4D56442C26BF36B3AF64CB1A167AA3A5407D336C30E4CF82B7C732819DF3FBAB` |
| 锁定 Bun | `1.4.3` |
| Bun 来源 | `C:\Users\love_\AppData\Local\Temp\evideo-bun-1.4.3\bun-windows-x64\bun.exe` |
| Bun SHA-256 | `095DB4ABAE203D42F29FDEC26DA4A882FCDE6333CDD84E40C0C7828C0CF543F6` |
| 当前进程账户 | `CCTVNULL\love_` |
| 当前完整性级别 | High |
| Administrators | 已启用 |

执行前已重新核实分支、HEAD、工作区修改、Bun 版本和 lockfile。未切换工作区或分支，未 reset、clean 或覆盖已有修改，未修改 lockfile。

当前进程是高完整性管理员令牌，不能作为普通非管理员用户 A 或 B 的有效验收证据。

本轮约束执行结果：

- 未调用真实 Chat 供应商。
- 未调用真实 Video 供应商。
- 未创建真实供应商任务。
- 未读取、输出、复制或记录真实 API Key。
- 未读取真实 DPAPI 明文。
- 未修改真实模型配置、数据库或凭据。
- 未解除任何 NO-GO 安全限制。

本轮仅使用本机回环服务、临时目录、虚构地址和合成数据。

## 2. 完成结论

本轮完成两类源码能力：

1. 补强 Windows 模型目录 Store 在打开、写入和读取时的 WAL、SHM ACL 复核。
2. 新增统一 Endpoint Host 安全策略，并接入 V2 Chat、模型发现和 Kling Host 请求。

前序 `REAL-MODEL-ACCEPTANCE-04` 已完成的首页到项目 Chat、V2 Resolver、Agent Runtime、三种文本协议、JSONL 持久化和会话恢复继续复用，没有新建第二套 Agent、项目、会话、消息或模型目录。

当前不能进入真实调用，原因如下：

- 普通非管理员用户 A 的 ACL、DPAPI、Desktop 生命周期尚未实机验证。
- 普通用户 B 的对象级拒绝访问尚未实机验证。
- 本轮未获负责人指定的唯一真实 Chat 模型。
- 本轮未获负责人指定的唯一真实 Video 模型。
- 本轮未获明确人民币费用上限。
- 真实供应商首次调用仍需单独授权。

因此最终状态为：

```text
SECURITY_GATES_PENDING
```

## 3. Windows ACL 安全闭环

### 3.1 现有与补强实现

ACL 生产实现位于：

- `toonflow/apps/desktop/native/modelCatalogAcl.cs`
- `toonflow/apps/desktop/src/modelCatalogAcl.ts`
- `toonflow/apps/desktop/src/modelCatalogDataMigration.ts`
- `toonflow/apps/desktop/src/modelCatalogStore.ts`

Windows helper 实际执行以下边界：

- 叶目录使用受保护 DACL。
- 目录允许主体仅为当前用户、`SYSTEM`、`Administrators`。
- 目录 ACE 同时设置 `ContainerInherit` 和 `ObjectInherit`。
- 拒绝 reparse point。
- 默认父目录和自定义父目录分别检查专用性与危险继承权限。
- 对目录、文件执行 Owner、DACL 和实际 AccessCheck。
- 迁移 staging、正式数据库、迁移备份和 receipt 均重新应用并验证 ACL。

`prepareModelCatalogDirectory()` 在 `openModelCatalog()` 打开 SQLite 前执行：

```text
openModelCatalog()
  -> prepareModelCatalogDirectory()
    -> withMigrationMutex()
    -> ensurePrivateModelCatalogRoot()
    -> inspectCatalogDatabaseState()
    -> legacy/formal fail-closed selection
    -> verifyRunningFiles()
  -> new Database()
```

因此父目录、reparse point、Owner 或目录专用性不合格时，不会先打开 SQLite。

### 3.2 本轮 Store 补强

`toonflow/apps/desktop/src/modelCatalogStore.ts` 新增统一 `secureRuntimeFiles()`：

- 覆盖 `modelCatalog.sqlite`。
- 覆盖 `modelCatalog.sqlite-wal`。
- 覆盖 `modelCatalog.sqlite-shm`。
- 通过 `secure-files` 重新应用 canonical 文件 ACL。
- helper 立即执行 owner、DACL 和 AccessCheck 验证。

调用点包括：

1. SQLite 打开并建立 WAL 后。
2. 初次 schema 初始化或 v1 迁移结束后。
3. 每次 `readSnapshot()` 前。
4. 每次 `save()` 完成后。

新建 WAL 和 SHM 先继承受保护目录 ACL，随后再由 helper 显式收敛和验证。任一 helper 失败都会关闭 SQLite 和凭据保护，不继续读取或返回 snapshot。

迁移备份仍由以下路径控制：

```text
createBackupPath()
  -> backupCatalogDatabase()
  -> securePrivateModelCatalogFiles()
  -> verifyPrivateModelCatalogPaths()
```

### 3.3 本轮隔离验证

验证使用临时 `LocalAppData`、合成模型配置和合成密文，没有接触真实用户模型目录。

结果：

| 检查 | 结果 |
| --- | --- |
| 默认目录、主库、真实出现的 WAL/SHM 可通过生产 helper 验证 | PASS |
| 运行中给 WAL 增加 `Authenticated Users: Modify` 后，保存前/读取前复核重新收敛 ACL | PASS |
| 宽泛自定义父目录返回 `CATALOG_CUSTOM_PARENT_UNSAFE` | PASS |
| 失败关闭时未创建 `modelCatalog.sqlite` | PASS |
| 合成 v1 迁移备份创建并可通过生产 helper 验证 | PASS |
| SQLite 迁移后 revision 正常推进 | PASS |

这些结果是当前 High Integrity 管理员令牌下的合成证据，不能替代普通用户 A/B。

### 3.4 ACL 门禁状态

| 门禁 | 状态 |
| --- | --- |
| ACL helper 与 Store 代码路径 | PASS，管理员合成 |
| 普通用户 A 首次创建、WAL/SHM、DPAPI、重启 | NOT_VERIFIED |
| 普通用户 B 列表、读取、写入、创建、删除句柄、helper 验证 | NOT_VERIFIED |
| 普通用户 Desktop UI 生命周期 | NOT_VERIFIED |

ACL 整体门禁仍为：

```text
PENDING_ORDINARY_USER_A_AND_B
```

## 4. Endpoint / SSRF 安全闭环

### 4.1 新增统一策略

新增：

- `toonflow/apps/server/src/utils/network/endpointPolicy.ts`
- `toonflow/apps/server/src/utils/network/transport.ts` 中的受控连接器与 `endpointFetch`

地址分类覆盖：

- IPv4 `0.0.0.0/8`。
- IPv4 私网 `10/8`、`172.16/12`、`192.168/16`。
- IPv4 CGNAT `100.64/10`。
- IPv4 loopback `127/8`。
- IPv4 link-local 与云元数据 `169.254/16`。
- IPv4 documentation、benchmark、multicast、reserved 和 broadcast 网段。
- IPv6 unspecified、loopback、ULA、link-local、multicast、documentation、6to4、Teredo/IETF special、discard-only 等特殊范围。
- IPv4-mapped IPv6。
- IPv6 zone identifier。

策略结果只有：

- `public`
- `loopback`
- `blocked`
- `invalid`

普通公网域名只能解析到公网地址。`localhost`、`.localhost`、`127/8` 和 `::1` 只有明确处于 loopback 模式时允许。V2 Catalog 还继续限制 HTTP Endpoint 只能使用 loopback；HTTPS 可配置公网主机。

### 4.2 DNS 多记录与 rebinding

`resolveEndpoint()` 使用 `dns.lookup(..., { all: true, verbatim: true })` 获取全部地址：

- 没有地址：`ENDPOINT_DNS_EMPTY`。
- 任一地址不合格：整体失败。
- 公网域名只要混入私网、链路本地、metadata 或特殊地址：整体失败。
- `localhost` 解析结果必须是 loopback，不能混入非 loopback 地址。

实际连接使用 Undici 自定义 connector：

```text
endpointConnector()
  -> secure lookup
  -> validate every DNS answer
  -> return approved IP set
  -> net/tls connects only to returned addresses
```

这不是先独立解析、再让底层重新解析的两步校验。socket 只使用已校验并返回的地址，避免 DNS rebinding 在“校验后、连接前”替换目标。对于同时返回 `::1` 和 `127.0.0.1` 的 `localhost`，Host 允许多地址连接尝试，但每个候选地址都必须是 loopback。TLS `servername` 仍保留原域名，TLS 证书校验没有被关闭。

### 4.3 重定向、代理、超时和取消

模型、模型发现和 Kling Host 请求通过 `endpointFetch`：

- 强制将 `redirect` 覆盖为 `error`。
- 不允许 URL 携带 username 或 password。
- 仅允许 HTTP/HTTPS。
- 继承调用方 `AbortSignal`。
- Agent Runtime 继续使用 Connection timeout 与整轮取消信号。
- 已提交结果的 UNKNOWN 不自动重发。

代理行为：

- 直连使用受控 DNS connector。
- 如果当前网络配置会将该模型目标交给代理，而代理侧会再次解析目标，Host 无法证明 CONNECT 的最终目标仍等于本地已校验地址。
- 此类模型请求直接返回 `ENDPOINT_PROXY_UNCONFIRMED`。
- 这是失败关闭，不是静默绕过代理直连。

因此当前真实模型运行若必须依赖应用内代理，需要负责人先批准“受控代理目标绑定”方案；未批准时真实调用保持 NO-GO。

### 4.4 接入点

`endpointFetch` 已接入：

- `toonflow/apps/server/src/agent/runtime/requests.ts`
- `toonflow/apps/server/src/utils/ai/index.ts`
- `toonflow/apps/server/src/utils/ai/models.ts`
- `toonflow/apps/server/src/utils/media/localProviders.ts`

覆盖：

- Agent V2 Chat 请求。
- 非 Agent 的文本模型流式入口。
- 模型列表获取。
- Kling 真实媒体任务、状态查询和取消入口。

Kling 生成结果下载仍走既有专用白名单和固定 IP TLS 请求路径，不复用通用 Endpoint 校验。

### 4.5 本轮隔离验证

仅访问本机回环服务和无解析虚构域名。

| 检查 | 结果 |
| --- | --- |
| IPv4/IPv6 loopback、private、metadata、CGNAT、ULA、link-local、multicast、mapped 地址分类 | PASS |
| 公网与 loopback DNS 混合结果整体拒绝 | PASS |
| 回环 IPv4 字面量、`localhost` IPv4/IPv6 双答案、HTTP POST 与 JSON 响应正常 | PASS |
| 直连私网 IPv4 字面量在发送前返回 `ENDPOINT_PRIVATE_ADDRESS` | PASS |
| 3xx 重定向未访问 Location 目标 | PASS |
| 配置代理后模型目标返回 `ENDPOINT_PROXY_UNCONFIRMED`，未发出外网请求 | PASS |

没有连接真实供应商域名。

## 5. Chat 全链路

### 5.1 首页到项目画布

实际调用链：

```text
draftComposer.submit()
  -> homeComposer.submit()
  -> homeComposer emit create(directory, request)
  -> home/index.openHomeProject()
  -> home/index.createProject("openOrCreate", ...)
  -> checkProjectDirectory()
  -> useWorkspaceFiles().list()
  -> 空目录写入 画布1.json
  -> workspaceStore.openProject()
  -> workspaceStore.setPendingAgentMessage()
  -> enterWorkspace("homeComposer")
  -> /workspace
  -> workspace/index watch
  -> shouldOpenProjectChat()
  -> switchPanel("canvas", "chat")
```

关键源码：

- `toonflow/apps/web/src/components/studio/draftComposer.vue`
  - `submit()`
- `toonflow/apps/web/src/components/studio/homeComposer.vue`
  - `submit()`
- `toonflow/apps/web/src/pages/home/index.vue`
  - `openHomeProject()`
  - `createProject()`
- `toonflow/apps/web/src/stores/workspace.ts`
  - `setPendingAgentMessage()`
  - `beginPendingAgentMessage()`
  - `failPendingAgentMessage()`
  - `acceptPendingAgentMessage()`
- `toonflow/apps/web/src/pages/workspace/index.vue`
  - pending/directory watch
  - `switchPanel("canvas", "chat")`

### 5.2 首条消息一次性消费

Pending 状态机：

```text
queued
  -> submitting
  -> accepted，随 userMessage 服务端确认后清空
  -> failed，保留 prompt/attachments，等待用户手动重试
```

`conversation.vue`：

- `beginPendingAgentMessage()` 只接受匹配 `requestId` 且状态为 `queued` 的一次认领。
- 载入 prompt 或附件失败时转 `failed`。
- 只有流内收到服务端 `userMessage` 事件后才调用 `acceptPendingRequest()`。
- 失败不会自动重新提交，只把草稿恢复到项目对话。

关键源码：

- `toonflow/apps/web/src/components/agent/conversation.vue`
  - `acceptPendingRequest()`
  - `failPendingRequest()`
  - pending watch
  - `case "userMessage"` 后的 `accepted = true`

### 5.3 项目会话与 JSONL

继续复用：

- `toonflow/apps/server/src/agent/runtime/index.ts`
- `toonflow/apps/server/src/agent/runtime/sessions.ts`
- `/api/agent`
- `/api/agent/create`
- `/api/agent/answer`
- `.agent/sessions/*.jsonl`

关键行为：

- `createAgentConversation()` 先写会话头，使空会话也出现在历史列表。
- `listAgentSessions()` 只列当前项目 `.agent/sessions` 文件。
- `getAgentSession()` 从原 JSONL 恢复历史。
- 后续消息继续使用同一 `sessionFile`。
- 用户消息、AI 回复和状态写入同一 JSONL。
- 停止生成复用现有 Agent abort/stop 控制，不删除已接收内容。
- 失败后由用户明确发起重试；V2 Chat 禁止 SDK 自动重试。

项目 UI 继续复用 `components/agent/index.vue` 和 `components/agent/conversation.vue`。`projectChat.vue` 只是右侧抽屉承载层，没有第二套会话系统。

### 5.4 V2 Catalog 到 Resolver

正式链路：

```text
SQLite V2 Catalog
  -> Desktop Model Catalog Host
  -> projectChatV2()
  -> ChatCatalogResponseV2
  -> resolveLocalChatModel()
  -> Agent Runtime model
  -> protocol Adapter
```

Chat 投影过滤：

- Connection 启用且未归档。
- Model 启用且未归档。
- Model 声明 `chat` capability。
- 协议为 `openai-completions`、`openai-responses` 或 `anthropic-messages`。
- `createExecutionSnapshot()` 能唯一解析到 Chat Adapter。
- 凭据状态为 `stored` 时才可选择。

Kling 即使声明 Image/Video，也不会进入 Chat 列表。

默认模型：

- 读取 `catalog.defaults.chat`。
- 默认项不可执行时 `defaultStatus = "invalid"`。
- 不自动选择列表第一项。

Resolver 输出：

- 本地 `connectionId + modelId`。
- 供应商请求使用 `remoteModelId`。
- 协议 Adapter。
- Endpoint。
- timeout。
- Connection headers。
- Anthropic version/beta。
- DPAPI 解密后的 API Key。
- `disableAutoRetry: true`。
- 完整 `modelReference`。

Resolve 失败返回明确错误码，不静默回退旧 `settings.customProviders`。

### 5.5 真实执行等级

| 等级 | 当前状态 |
| --- | --- |
| A. 仅显示模型 | Synthetic 已验证 |
| B. 解析模型 | Synthetic 已验证 |
| C. 构造协议请求 | Synthetic 已验证三种文本协议 |
| D. 发送真实请求 | 未执行，NO-GO |
| E. 接收真实回复 | 未执行 |
| F. 保存真实回复到项目 JSONL | Synthetic 已验证；真实未执行 |
| G. 重开项目恢复真实对话 | 逻辑链已实现；真实未执行 |

不得将 Synthetic 成功解释为真实供应商调用成功。

## 6. 安全边界检查

### 6.1 Windows 网关

`toonflow/apps/desktop/src/localGatewayPolicy.ts` 继续采用显式路径：

允许：

- `GET /api/ai/models`
- `POST /api/agent`
- `POST /api/agent/create`
- `POST /api/agent/answer`
- 已批准的本机媒体模型、生成、状态和取消路由

阻断：

- `/api/ai/generate`
- `/api/providers`
- `/api/channel`
- Provider/Node/Tool/Skill/Ext 安装
- Browser、MCP、A2A
- `/api/settings/network/test`

Windows Chat 正式入口只读取 V2 Host 或返回 `CHAT_CATALOG_NOT_INITIALIZED`，不会回退旧 customProviders。

### 6.2 凭据

- Renderer 只获得 `credentialStatus`。
- Model Catalog Bridge 不返回 `keys`、密文或解密结果。
- API Key 由 Desktop Host 读取并交给本机 Server Runtime。
- `endpointFetch` 不记录 URL 查询参数、Authorization 或请求体。
- Endpoint 错误只返回固定错误码，不返回解析出的 IP 地址。
- 本轮没有读取真实密钥。

### 6.3 重复计费

已确认：

- V2 Chat `disableAutoRetry = true`。
- `streamAi` 对 V2 Chat 设置 `maxRetries: 0`。
- Agent Runtime 禁用 SDK 自动重试。
- `endpointFetch` 强制禁止重定向。
- UNKNOWN/超时不会自动重发。

尚存边界：

- Kling 产品运行态 `pollTask()` 会按正常任务状态每 3 秒查询，最长 45 分钟。
- 这是正常任务轮询，不适用于本任务“状态查询最多 3 次”的真实验收额度。
- 本轮没有真实 Video 请求，因此没有触发。
- 负责人批准真实 Video 验收时，必须使用独立受控 Host 脚本或临时验收限额，不得直接用产品自动轮询完成验收。

## 7. 自动化与隔离验证结果

### 7.1 既有自动化回归

命令：

```powershell
cd E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product\toonflow
& C:\Users\love_\AppData\Local\Temp\evideo-bun-1.4.3\bun-windows-x64\bun.exe test `
  tests/modelCatalogA1/modelCatalogA1.test.ts `
  tests/modelCatalogV2/modelCatalogV2.test.ts `
  tests/realModelAcceptance04
```

结果：

```text
52 pass
0 fail
256 expect() calls
```

覆盖：

- 首页 pending 一次性消费。
- 自动打开项目 Chat 判断。
- 项目会话与模型记忆。
- V2 Chat 过滤、多 Connection、同名模型、默认模型失效。
- OpenAI Completions、OpenAI Responses、Anthropic Messages 回环请求和流式解析。
- 失败不自动重试。
- 用户取消。
- 两轮消息写入同一 JSONL。
- 刷新或重入恢复。
- 网关路径策略。
- v1 到 v2 迁移与备份。

### 7.2 本轮 ACL 隔离验证

执行结果：

```json
{
  "defaultRuntime": {
    "passed": true,
    "walExisted": true,
    "shmExisted": true,
    "repairHelperStatus": true
  },
  "unsafeParent": {
    "passed": true,
    "code": "CATALOG_CUSTOM_PARENT_UNSAFE",
    "databaseCreated": false
  }
}
```

备份验证：

```json
{
  "backupCreated": true,
  "verified": true,
  "revision": 5
}
```

### 7.3 本轮 Endpoint 隔离验证

执行结果：

```json
{
  "classification": {
    "127.0.0.1": true,
    "10.20.30.40": true,
    "169.254.169.254": true,
    "100.64.0.1": true,
    "192.168.1.1": true,
    "198.18.0.1": true,
    "8.8.8.8": true,
    "::1": true,
    "fe80::1": true,
    "fc00::1": true,
    "ff02::1": true,
    "::ffff:127.0.0.1": true,
    "::ffff:10.0.0.1": true,
    "2606:4700:4700::1111": true
  },
  "mixedDns": true,
  "redirectRejected": true,
  "loopbackAllowed": true,
  "privateLiteralRejected": true,
  "proxyFailsClosed": true
}
```

### 7.4 类型检查

全部使用锁定 Bun `1.4.3`：

| 包 | 命令 | 结果 |
| --- | --- | --- |
| Server | `bun run typecheck` | PASS |
| Web | `bun run typecheck` | PASS |
| Desktop | `bun run typecheck` | PASS |

### 7.5 构建

| 包 | 命令 | 结果 |
| --- | --- | --- |
| Server | `bun run build` | PASS |
| Web | `bun run build` | PASS |
| Desktop | `bun run build` | PASS |

Desktop 产物：

```text
toonflow/build/desktop/app/stable-win-x64
```

构建告警：

- Windows 产物未签名。
- 既有 Vite native config loader 告警。
- 既有浏览器外置 `node:fs`、`node:path` 告警。
- 既有大 chunk 告警。

构建成功不等于安装包、Defender、SmartScreen、干净机或普通用户运行验收通过。

### 7.6 前序 UI Synthetic 证据

当前轮没有修改首页到项目 Chat 的 UI 业务源码。前序 Acceptance-04 的隔离 Playwright 烟测仍作为 UI 证据：

- 首页 Synthetic 模型。
- 选择 `C:\SyntheticProject`。
- 提交首条消息。
- 自动进入 `#/workspace`。
- 自动打开右侧 Chat。
- 首条消息只产生一次 `POST /api/agent`。
- 显示流式回复。
- 刷新后恢复同一会话。

截图：

```text
output/playwright/realModelProjectChatSmoke.png
```

截图 SHA-256：

```text
B2582021642FECCAE3ACDABD839A6AA8E68A56A79FADD4F78C795EE26C0EB60A
```

该证据是本地 API Mock，不是真实供应商调用。

## 8. 实际 Provider 请求与费用

### 8.1 调用计数

| 项目 | 上限 | 实际 |
| --- | ---: | ---: |
| 真实 Chat 模型 | 1 | 0 |
| Chat 计费请求 | 1 | 0 |
| 真实 Video 模型 | 1 | 0 |
| Video 创建任务 | 1 | 0 |
| Video 状态查询 | 3 | 0 |
| 创建类请求总计 | 2 | 0 |

### 8.2 费用

| 项目 | 金额 |
| --- | ---: |
| 预计费用 | 无法估算 |
| 实际费用 | 0 元 |

本轮没有负责人指定的真实模型和费用上限，因此没有进入真实调用准备的价格计算阶段。

### 8.3 请求结果

- 未发送真实 Chat 请求。
- 未发送真实 Video 创建请求。
- 未查询任何真实供应商任务。
- 无供应商响应。
- 无供应商任务 ID。
- 无 UNKNOWN 真实请求。

## 9. 发现的问题与剩余风险

### P0

1. 普通非管理员用户 A 的 ACL、DPAPI、WAL/SHM、重启和 Desktop 生命周期未验证。
2. 普通用户 B 对 A 模型目录的对象级拒绝访问未验证。

这两项直接阻止真实模型运行和真实调用授权。

### P1

3. 应用内代理模式与“DNS 校验后连接目标必须固定”存在结构性冲突。本轮对 V2/Kling Endpoint 采用失败关闭；若产品必须支持代理，需要单独实现并验证 CONNECT 目标绑定。
4. 真实模型尚未指定，无法完成 Connection、Protocol、Adapter、Endpoint、remoteModelId、参数和 timeout 的逐项确认。
5. 供应商当前价格未提供，无法完成任务级费用上限和累计预算。
6. Kling 产品自动轮询不满足本轮真实验收“最多 3 次状态查询”的额度口径，真实 Video 验收必须使用独立受控通道。

### 未验证项

7. 真实 DPAPI 凭据读取和普通用户解密。
8. 真实 Desktop 安装、启动、升级和卸载。
9. 真实模型列表在用户现有 V2 Catalog 中的显示状态。
10. 真实 OpenAI Compatible、Responses、Anthropic 供应商鉴权、错误码、流式内容和计费。
11. 真实 API Key 不进入日志、截图、崩溃报告和临时文件的动态检查。

## 10. 本轮实际修改文件

本轮新增或修改：

- `toonflow/apps/desktop/src/modelCatalogStore.ts`
- `toonflow/apps/server/src/utils/network/endpointPolicy.ts`（新）
- `toonflow/apps/server/src/utils/network/transport.ts`
- `toonflow/apps/server/src/utils/network/index.ts`
- `toonflow/apps/server/src/agent/runtime/requests.ts`
- `toonflow/apps/server/src/utils/ai/index.ts`
- `toonflow/apps/server/src/utils/ai/models.ts`
- `toonflow/apps/server/src/utils/media/localProviders.ts`
- `docs/realModelAcceptance05ImplementationAndLiveTestReport.md`（新）

复用且未重写的 Acceptance-04 核心文件：

- `toonflow/apps/web/src/pages/home/index.vue`
- `toonflow/apps/web/src/pages/workspace/index.vue`
- `toonflow/apps/web/src/stores/workspace.ts`
- `toonflow/apps/web/src/components/agent/index.vue`
- `toonflow/apps/web/src/components/agent/conversation.vue`
- `toonflow/apps/web/src/components/studio/projectChat.vue`
- `toonflow/apps/server/src/utils/ai/chatV2.ts`
- `toonflow/packages/modelCatalog/chat.ts`
- `toonflow/apps/server/src/agent/runtime/index.ts`
- `toonflow/apps/server/src/agent/runtime/sessions.ts`
- `toonflow/apps/desktop/src/modelCatalogBridge.ts`
- `toonflow/apps/desktop/src/localGatewayPolicy.ts`

未创建第二套项目、会话、消息、Agent 或模型目录。

## 11. 推荐实施顺序

1. 由负责人指定普通非管理员 A 和另一普通用户 B，完成 ACL、DPAPI、WAL/SHM、重启和拒绝访问验收。
2. 在普通用户 A 下启动未签名隔离构建，完成首页到项目 Chat 的 Synthetic Desktop 烟测。
3. 负责人确认应用内代理是否必须支持；若必须，先完成代理目标绑定设计、实现和验证。
4. 负责人指定唯一真实 Chat 模型、Connection、Protocol 和费用上限。
5. 通过脱敏只读方式确认 `remoteModelId`、Endpoint、参数结构和 timeout，不读取或输出 API Key。
6. 通过独立 Host 验收命令执行最多 1 次真实 Chat 请求。
7. 保存脱敏请求摘要、响应摘要、耗时、错误码、用量和费用。
8. Chat 失败时停止，不转向 Video，不自动重试。
9. Chat 成功且负责人再次确认后，才决定是否执行最多 1 次 Video 创建和最多 3 次原任务 ID 查询。

## 12. 自动化验证方案

后续由软测或独立验收入口执行，不把真实调用加入普通单元测试、集成测试或 Playwright 循环。

建议覆盖：

1. 普通用户 A 首次创建和 canonical DACL。
2. 普通用户 B 对目录、主库、WAL、SHM、备份和 receipt 的拒绝访问。
3. Store 打开前故意制造宽泛父目录、reparse point、空 DACL、非可信 Owner。
4. 运行中篡改 WAL/SHM ACL 后的复核与失败关闭。
5. DNS 公私混合、metadata、IPv6 特殊地址和 rebinding。
6. 重定向、代理、超时和取消。
7. 首页首条消息一次性消费和失败草稿恢复。
8. V2 Catalog 多 Connection、同名模型、默认失效、凭据缺失和解密失败。
9. 三种文本协议回环流式。
10. 同一 JSONL 的用户和 AI 消息顺序。
11. 停止、网络中断、UNKNOWN 不重发。
12. Windows 网关旧 Provider、通用 `/api/ai`、安装面和动态面阻断。
13. Renderer/Bridge 不返回 API Key、密文、`keys`、绝对路径或原始异常。

真实调用只能使用单次、显式、人工启动的 Host 验收命令，不能放入自动化循环。

## 13. 真实调用授权点

进入真实供应商调用前，负责人必须逐项批准：

1. 普通用户 A 身份及其测试配置目录。
2. 普通用户 B 身份及拒绝访问测试范围。
3. 是否允许应用内代理；如允许，批准目标绑定方案。
4. 唯一真实 Chat Connection 和 ModelReference。
5. 唯一真实 Chat 计费请求。
6. Chat 请求预计费用和本轮总费用上限。
7. Chat 请求可发送的数据范围。
8. 脱敏证据保存位置。
9. 是否进入唯一真实 Video 模型、1 次创建和最多 3 次原任务 ID 查询。
10. Video 预计费用和累计预算。
11. UNKNOWN、超时和失败后的停止与人工复核人。

未获得上述授权时，不得发送真实供应商请求。

## 14. 最终判断

源码实施和 Synthetic 验证完成，但安全门禁与负责人输入尚未齐备。

最终状态：

```text
SECURITY_GATES_PENDING
```

当前明确结论：

- `READY_FOR_MANUAL_REAL_MODEL_ACCEPTANCE`：否。
- 达到 `IMPLEMENTATION_COMPLETE_SYNTHETIC_VERIFIED` 的源码与 Synthetic 条件。
- 未达到 `LIVE_TEST_READY_PENDING_OWNER_APPROVAL`，因为普通用户 A/B 门禁仍未通过，且真实模型和费用上限未指定。
- 未进入真实调用。
- 真实调用次数为 0。
- 实际费用为 0 元。

停止并等待负责人审阅。
