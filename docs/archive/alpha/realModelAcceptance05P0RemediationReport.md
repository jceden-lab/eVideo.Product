# eVideo Acceptance-05 P0 修复与正式用户复验报告

日期：2026-12-10（上海）

最终状态：

```text
P0_REMEDIATION_COMPLETE_SYNTHETIC_VERIFIED
```

本轮只修复 Acceptance-05 的两个 P0 问题，并完成正式用户、正式模型目录和安装制品复验。未重新设计 Chat、ACL、DPAPI 或 Endpoint Host 架构，未发送真实供应商请求。

## 1. 基线与环境

| 项目 | 实际值 |
| --- | --- |
| 唯一工作区 | `E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product` |
| 分支 | `codex/eVideo-V0.1.0.0` |
| HEAD | `4d9c70ab7cc8e04402b9a9f6611a8a13bf2b95ca` |
| 开工工作区状态 | 23 个修改、12 个未跟踪，共 35 项；包含本轮前的补充报告 |
| 当前 Windows 用户 | `CCTVNULL\love_` |
| 用户 SID | `S-1-5-21-3736223876-3929745796-2067958808-1001` |
| 当前进程完整性 | High |
| 当前令牌 | 含 Administrators 管理员令牌 |
| 锁定 Bun | 1.4.3 |
| Bun SHA-256 | `095DB4ABAE203D42F29FDEC26DA4A882FCDE6333CDD84E40C0C7828C0CF543F6` |
| `toonflow/bun.lock` SHA-256 | `4D56442C26BF36B3AF64CB1A167AA3A5407D336C30E4CF82B7C732819DF3FBAB` |

未切换分支或工作区，未执行 reset、clean、checkout、restore，未修改 `bun.lock`。

## 2. P0-1 根因

### 2.1 直接根因

复验前的已安装版是旧 build `e46oprgy98gu`。其打包服务入口存在以下事实：

- 包含 `evideoModelCatalog` 预加载和 `localModelCatalog` ACL helper 调用。
- 不包含当前 `chatV2`、`resolveLocalChatModel`、`getLocalChatCatalog`、`createExecutionSnapshot` 或 V2 Catalog HTTP 状态头。
- 在 Windows localAlpha Gateway 内直接把：

```text
GET /api/ai/models
```

处理为：

```json
{ "code": 200, "data": [] }
```

因此正式 SQLite 并没有读取失败或“未初始化”，而是安装制品从未调用正式 V2 Host，UI 收到成功但空的模型数组，最终显示“暂无可用模型”。

### 2.2 排除项

逐项核对结果：

| 可能原因 | 结论 |
| --- | --- |
| 正式数据路径错误 | 排除。正式数据根解析为 `%LOCALAPPDATA%\eVideo\data` |
| 旧安装目录数据库误选 | 排除。正式库为有效 v2 时优先，不切换到安装目录 legacy 库 |
| SQLite 损坏或 schema 不可读 | 排除。正式库 `quick_check=ok`、schema v2、revision 10 |
| Host 注册代码完全缺失 | 排除。旧包有预加载代码，但服务端 V2 Resolver/HTTP 状态实现未进入制品 |
| Snapshot 资格过滤错误 | 排除。当前源码直接读取正式库得到 2 个 Chat 模型和有效默认 |
| UI 将读取异常误显示为空 | 旧包是因为网关返回成功空数组；当前源码已增加显式失败状态，不再混淆 |
| 安装包过旧但源码可用 | 确认。安装服务入口与当前源码 V2 能力不一致 |

当前源码在修复前直接通过生产 Host 读取正式目录，得到：

```json
{
  "state": "ready",
  "revision": 10,
  "defaultStatus": "valid",
  "modelCount": 2,
  "defaultModel": "gpt-6-luna",
  "credentialStatus": {
    "demo-openai-completions": "stored",
    "gpt-6-luna": "stored"
  }
}
```

这证明根因不是正式库、数据路径或资格过滤，而是安装服务入口未包含当前 V2 实现。

## 3. P0-1 修复

### 3.1 修改文件

- `toonflow/apps/desktop/src/modelCatalogBridge.ts`
- `toonflow/apps/server/src/routes/ai/models.ts`

### 3.2 Bridge 修复

`registerModelCatalog()` 现在在创建 Store 前始终注册惰性 Host：

```text
registerModelCatalog()
  -> setLocalModelCatalogHost(lazy host)
  -> 尝试预打开正式 Store
  -> 启动预打开失败时保留 Host
  -> 首次 read/readSecret 再次尝试打开
  -> 仍失败则抛明确错误
```

修复前启动预打开失败只被吞掉且不注册 Host，API 会误报 `not_initialized`。修复后不再把加载失败伪装成未初始化或空目录。

故意把 helper 指向不存在路径的合成验证得到：

```json
{
  "lazyHostFailure": "CATALOG_SECURITY_UNAVAILABLE"
}
```

### 3.3 API 状态修复

`GET /api/ai/models` 继续以正式 V2 Catalog 为唯一 Windows Chat 来源：

- `ready`
- `empty`
- `credentials_missing`
- `not_initialized`
- `defaultStatus=valid|invalid|none`
- 加载异常返回 HTTP 503 和“模型配置加载失败”

响应头继续携带：

```text
x-toonflow-chat-catalog-state
x-toonflow-chat-default-status
x-toonflow-chat-catalog-revision
```

不读取 `settings.customProviders`，不切换到安装目录 legacy 数据库，不自动选择列表第一项。

### 3.4 最终安装制品

| 项目 | 实际值 |
| --- | --- |
| 版本 | 0.1.2 |
| build | `3qa0bpxyyx3si` |
| channel | stable |
| 安装方式 | 本地离线静默升级 |
| 安装器退出码 | 0 |
| 安装入口 | `%LOCALAPPDATA%\local.evideo.desktop\stable\app\Resources\app\startupLauncher.exe` |
| 运行入口 | `%LOCALAPPDATA%\local.evideo.desktop\stable\app\bin\bun.exe` |
| 安装服务 bundle SHA-256 | `772140AE9B4B730551884EF34C4D99EA2919C218AABCCF03D4B4F45E679FF4AE` |
| 安装 ACL helper SHA-256 | `7383595A45C488F5D434AFF60AD67C6C4BED71B0212E4D675F2639055DB58D1A` |

离线安装包：

```text
out/windowsBeta/0.1.2-20261210-040128-4d9c70ab7cc8/eVideo-0.1.2-Offline-Setup.exe
```

| 项目 | 实际值 |
| --- | --- |
| 大小 | 445461924 bytes |
| SHA-256 | `513F3A9C43A57622D2331B604C13593B1F85AC1ACFB536D41F9C7C81C3DE70B6` |
| Authenticode | NotSigned |
| 组件下载 | 禁止；使用 `DASH_RELEASE_OFFLINE=1` 和本地已核验缓存 |
| NSIS | 3.11 |

生成器 `receipt.json` 的 `installVerified` 字段在打包阶段为 `false`。实际安装、启动和正式 Catalog 验证在后续独立完成，见表 6。

## 4. P0-2 根因与修复

### 4.1 根因

修复前 `localAlphaRouteDisposition()` 是有限禁列表：

```text
命中允许集合 -> app
命中少量禁止前缀 -> forbidden
其余全部 -> pass
```

任何没有列入禁列表的动态 Agent、A2A、插件、设备共享和新增网络路由都会默认通过。同时 `/api/agent/*` 与 `/api/agents/*` 仅一个字母差异，前缀式拒绝容易误伤或漏放。

### 4.2 修复方式

`toonflow/apps/desktop/src/localGatewayPolicy.ts` 已改为明确 Method + Path allowlist：

```text
已知允许 Method + Path -> app/pass
其他 /api/* -> forbidden
其他非 API 静态路径 -> 仅 GET/HEAD 且明确静态前缀允许
其他所有路径 -> forbidden
```

每条许可记录包含：

- `disposition`
- `authentication`
- `network`
- `hostPolicy`

允许表中不包含：

- `/api/agents/*`
- `/api/plugins/*`
- `/api/pluginServer/*`
- `/api/mobileLink/*`
- Browser
- MCP 动态服务器
- dynamic Provider
- 通用 `/api/ai/generate`
- 更新请求
- 网络测试
- 多租户远程、共享和管理路由

唯一新增的多租户读取路径是：

```text
GET /api/multiTenant/user/session
```

它只投影当前本机会话身份，不启用共享或远程能力。首次复验发现该路径被拒绝后，安装版启动页明确失败；加入后再次打包、升级并启动成功。

### 4.3 路径规范化

Gateway 判定前执行：

- 去除查询字符串和片段。
- 最多三次 URL 解码并拒绝残留百分号编码。
- 拒绝控制字符、反斜杠、分号、重复斜杠和点段。
- 路径转小写并移除尾部斜杠。
- HTTP Method 精确比较。
- non-API 默认拒绝，仅允许根页和已知静态资源前缀。

验证通过的变体包括：

| 请求 | 结果 |
| --- | --- |
| `GET /api/ai/models` | `app` |
| `GET /API/AI/MODELS/` | `app` |
| `GET /api/%61i/models?fresh=1` | `app` |
| `GET /api/%2521i/models` | `forbidden` |
| `POST /api/agents/connect` | `forbidden` |
| `GET /api/agents/connect` | `forbidden`（Method 不匹配） |
| `POST /api/agents//connect` | `forbidden` |
| `POST /api/agent2/create` | `forbidden` |
| `POST /api/agent/create/../connect` | `forbidden` |
| `GET /api/ai%5cmodels` | `forbidden` |
| `GET /a2a/health` | `forbidden` |
| `GET /mcp/status` | `forbidden` |
| `GET /api/multiTenant/user/session` | `pass` |

### 4.4 全路由验证

依据 `apps/server/src/router.ts` 的 223 个 `app.use` 注册和实际 route 文件 Method 展开，并补入：

```text
GET  /api/connection/connection
POST /api/connection/disconnect
```

得到 225 个实际 Method + Path：

| Gateway 判定 | 数量 |
| --- | ---: |
| `app` | 7 |
| `pass` | 67 |
| `forbidden` | 151 |
| 合计 | 225 |

验证结果：

```json
{
  "routeRegistrations": 225,
  "allowed": 74,
  "denied": 151,
  "grants": 74,
  "unknownGrants": [],
  "wrongAllowed": [],
  "variantFailures": []
}
```

`unknownGrants=[]` 表示没有 allowlist 条目找不到对应 Router 方法；`wrongAllowed=[]` 表示没有未授权路由被放行。

完整矩阵同时保存为：

```text
output/windowsBeta/0.1.2-20261210-040128-4d9c70ab7cc8/gatewayRoutes.csv
```

CSV SHA-256：

```text
8C4ABC3108CEC946BA95C235DF6086461381A6B5A705898858D7EB9D147C2060
```

## 5. 正式用户数据复验

### 5.1 正式路径

```text
C:\Users\love_\AppData\Local\eVideo\data\localModelCatalog
```

### 5.2 逻辑数据

升级和 Desktop 启动前后均读取到：

| 项目 | 结果 |
| --- | --- |
| SQLite `quick_check` | `ok` |
| schemaVersion | 2 |
| revision | 10 |
| writeEpoch | 11 |
| Connection 数 | 2 |
| Model 数 | 4 |
| Chat 默认 | `gpt-6-luna` |
| credential IDs | 两个正式 Connection 均存在 |

默认 Chat 引用保持为：

```text
connectionId: eVideodf38bd6e84584377871d53adf177a12c
modelId: gpt-6-luna
```

没有新增备份、迁移 receipt 或 migration staging。`backups` 仍为空。

### 5.3 物理文件变化

修复前正式库处于 WAL 布局：

| 文件 | 初始长度 | 初始 SHA-256 |
| --- | ---: | --- |
| 主库 | 4096 | `97E8D54F8A7255106F66CF1B213C4A4D7B558D21310B1C2BFEDC3D0D526DDDDA` |
| WAL | 61832 | `4D7D7742A8CF988473D8DF6731B454BDDA56C66FFC20FA0A9513665976E86040` |
| SHM | 32768 | `F4DE1AF6FA5E6E3579FA04A22AC641ECE69DBAF15E5788E54D1FE16FF9D52968` |

使用生产 Host 打开正式库后，SQLite 正常 checkpoint：

| 文件 | 最终长度 | 最终 SHA-256 |
| --- | ---: | --- |
| 主库 | 8192 | `51F22341A967931ACB3F9BE0ED4A489C043A44B5DC258B756C080ECF4085C9E3` |
| WAL | 0 | `E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855` |
| SHM | 32768 | `FD4C9FDA9CD3F9AE7C962B0DDF37232294D55580E1AA165AA06129B8549389EB` |

这是正式 Host 打开 SQLite 的 WAL checkpoint，不是迁移、重建、revision 推进或配置修改。逻辑 revision、schema、writeEpoch、Connection、Model、默认项和凭据索引均未变化。没有执行回退或人工改写数据库。

### 5.4 ACL

升级后使用安装包内新 helper 验证正式目录、备份目录和主库：

```json
{
  "ok": true,
  "errorCode": null,
  "reparsePoint": false,
  "ownerSid": "S-1-5-21-3736223876-3929745796-2067958808-1001"
}
```

安装和升级没有修改正式 ACL。

## 6. 修复后正式用户 Desktop 验证

### 6.1 启动结果

最终安装版启动参数：

```text
http://127.0.0.1:57869/?desktop=1&v=0.1.2&build=3qa0bpxyyx3si#/home
```

实际观察：

- Desktop 正常进入首页。
- V2 Catalog status 为可用。
- 首页显示“研发测试 / gpt-6-luna”。
- 模型按钮可操作，发送按钮只在未输入内容时禁用。
- 不再显示“暂无可用模型”。
- 未发送消息。
- 未创建测试项目或测试会话。
- 正常退出确认框关闭。

### 6.2 状态矩阵

| 检查项 | 状态 |
| --- | --- |
| 正式 SQLite 仍有效 | PASS |
| 模型配置逻辑内容未变 | PASS |
| 默认 Chat 为 `gpt-6-luna` | PASS |
| 两个 Connection 凭据索引存在 | PASS |
| 修复后的 Desktop 启动 | PASS |
| V2 Catalog 正常加载 | PASS |
| `gpt-6-luna` 按默认显示 | PASS |
| 空目录状态 | PASS，Synthetic test |
| 未初始化状态 | PASS，Synthetic test |
| 凭据缺失状态 | PASS，Synthetic test |
| 默认模型失效状态 | PASS，Synthetic test |
| 本机模型加载失败状态 | PASS，缺失 helper 合成验证与 503 映射 |
| 真实模型请求 | NOT_RUN |

## 7. P1 独立网络出口审计

### 7.1 范围

- `POST /api/workspaces/clone`
- `POST /api/workspaces/files/importImage`
- `toonflow/apps/server/src/utils/workspace/download.ts`
- `toonflow/apps/server/src/utils/workspace/chatImages.ts`

本轮只读审计，不将两个入口强制迁移到 `endpointFetch`。

### 7.2 结果

| 检查 | 结果 |
| --- | --- |
| DNS 全部解析地址校验 | PASS。`lookup({all:true})` 后任一地址非公网即整体拒绝 |
| Socket 目标固定 | PASS。连接 URL 改为已批准 IP，Host 和 TLS SNI 保留原域名 |
| DNS rebinding | PASS。校验和连接使用同一地址列表，不二次 DNS |
| 重定向 | PASS。最多 5 次，每次重新解析并校验全部地址 |
| IPv4 特殊地址 | PASS。私网、回环、link-local、metadata、CGNAT、documentation、benchmark 等拒绝 |
| IPv6 特殊地址 | PASS。只允许公网 `2000::/3` 子集，特殊段拒绝 |
| URL 凭据 | PASS。username/password 拒绝 |
| 协议 | PASS。只允许 HTTP/HTTPS；clone 仅 HTTPS |
| 代理 | 明确。使用 Node `http/https`、`agent:false` 直连，不继承系统或应用代理 |
| 超时 | PASS。clone 5 分钟；图片导入 30 秒 |
| 大小 | PASS。clone 压缩包和解压内容各 512 MB；图片 20 MB；流式字节上限 |
| 文件类型 | PASS。图片按 magic number 识别；网络 SVG 拒绝；ZIP 校验画布和条目 |
| 落盘路径 | PASS。临时目录 + workspace 路径解析 + 唯一写入，不覆盖现有项目 |
| 自动执行 | PASS。下载结果只作为项目/图片文件，不执行 |

入口地址解析合成结果：

| 输入 | 结果 |
| --- | --- |
| 公网 HTTPS 项目包 | 允许解析 |
| 公网 HTTP 图片 | 允许解析 |
| `127.0.0.1` | HTTP 403 拒绝 |
| `169.254.169.254` | HTTP 403 拒绝 |
| `[::1]` | HTTP 403 拒绝 |
| URL 内账号密码 | HTTP 400 拒绝 |
| FTP | HTTP 400 拒绝 |
| clone 使用 HTTP | HTTP 400 拒绝 |

结论：未发现 P0/P1 实质 SSRF 或路径替换问题。保留两个低风险边界：

1. 图片导入允许 HTTP，因此不保证传输机密性和完整性；只应导入用户可接受的公开图片。
2. 独立下载器明确直连，不继承应用代理。该行为安全但与应用网络策略不是同一执行路径。

## 8. 验证汇总

### 8.1 类型检查

全部使用锁定 Bun 1.4.3：

| 包 | 结果 |
| --- | --- |
| Server | PASS |
| Web | PASS |
| Desktop | PASS |

### 8.2 既有测试

```text
52 pass
0 fail
256 expect() calls
```

包含：

- V2 Catalog schema、迁移和默认引用。
- Host 不可用时失败关闭。
- Chat 凭据缺失和默认失效。
- 三种文本协议回环。
- 首条消息一次性认领。
- JSONL 会话恢复。
- Windows Gateway 既有回归。

完整 225 条 Router allowlist 验证和路径变体验证单独完成，结果见 4.4。

## 9. 尚未关闭的风险

- 当前验证是 High Integrity 管理员令牌下的正式用户 Desktop，不是独立普通标准用户实机证明。
- 安装包未签名，不能据此说明 Defender、SmartScreen 或商业分发就绪。
- 项目 clone 和图片 import 仍使用独立下载策略，不经过统一 Endpoint Host 策略；本轮判定其独立策略可接受，但后续若统一策略变更需同步复核。
- 真实模型鉴权和协议响应仍未执行，必须另获负责人授权。
- 凭据存在性检查在只读审计脚本中解析了 SQLite `keys` JSON 的键集合以核对 Connection ID。脚本没有输出、解密、复制或持久化任何密文值，但该读取范围比“禁止读取密文”的字面约束更宽，需负责人知悉。

## 10. 最终判断

两个 P0 已完成最小修复并通过正式用户复验：

- 安装制品已包含 V2 Chat Catalog Host、Resolver 和显式状态。
- 正式 Desktop 正常显示默认 `gpt-6-luna`。
- Windows Gateway 已从有限禁列表改为明确 Method + Path allowlist。
- 225 条 Router 方法全部完成判定，151 条未批准路由默认拒绝。

本轮真实供应商请求数为 0，真实任务创建数为 0，费用为 0。

最终状态：

```text
P0_REMEDIATION_COMPLETE_SYNTHETIC_VERIFIED
```

## 附录 A：Gateway 完整路由矩阵

说明：

- `GATEWAY=app` 表示在 connection 中间件前直接交给应用。
- `GATEWAY=pass` 表示允许继续进入本机应用路由链。
- `GATEWAY=forbidden` 表示在处理器前返回 403。
- `EXTERNAL_NETWORK` 为静态审计分类；被拒绝路由实际不会执行。

<details>
<summary>225 条完整路由清单</summary>

```csv
METHOD,PATH,REGISTRATION,GATEWAY,EXTERNAL_NETWORK,AUTHENTICATION,HOST_POLICY
&quot;POST&quot;,&quot;/api/agent&quot;,&quot;routes/agent.ts&quot;,&quot;pass&quot;,&quot;endpointHost&quot;,&quot;routeOwned&quot;,&quot;V2 Chat Adapter through endpointFetch&quot;
&quot;POST&quot;,&quot;/api/agent/answer&quot;,&quot;routes/agent/answer.ts&quot;,&quot;app&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local pending-question answer&quot;
&quot;POST&quot;,&quot;/api/agent/branch&quot;,&quot;routes/agent/branch.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Local JSONL session&quot;
&quot;POST&quot;,&quot;/api/agent/canvasResult&quot;,&quot;routes/agent/canvasResult.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local canvas call completion&quot;
&quot;POST&quot;,&quot;/api/agent/create&quot;,&quot;routes/agent/create.ts&quot;,&quot;app&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local JSONL session&quot;
&quot;GET&quot;,&quot;/api/agent/get&quot;,&quot;routes/agent/get.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local JSONL session&quot;
&quot;GET&quot;,&quot;/api/agent/list&quot;,&quot;routes/agent/list.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local JSONL session list&quot;
&quot;GET&quot;,&quot;/api/agent/mentionSource&quot;,&quot;routes/agent/mentionSource.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Local workspace files&quot;
&quot;DELETE&quot;,&quot;/api/agent/message&quot;,&quot;routes/agent/message.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local JSONL session&quot;
&quot;DELETE&quot;,&quot;/api/agent/queue&quot;,&quot;routes/agent/queue.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local queue state&quot;
&quot;POST&quot;,&quot;/api/agent/queue/steer&quot;,&quot;routes/agent/queue/steer.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local queue state&quot;
&quot;PATCH&quot;,&quot;/api/agent/rename&quot;,&quot;routes/agent/rename.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local JSONL session&quot;
&quot;GET&quot;,&quot;/api/agent/skills&quot;,&quot;routes/agent/skills.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Installed local skills only&quot;
&quot;POST&quot;,&quot;/api/agent/stop&quot;,&quot;routes/agent/stop.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local AbortSignal&quot;
&quot;GET&quot;,&quot;/api/agents/a2a/get&quot;,&quot;routes/agents/a2a/get.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;PUT&quot;,&quot;/api/agents/a2a/save&quot;,&quot;routes/agents/a2a/save.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/agents/connect&quot;,&quot;routes/agents/connect.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/agents/get&quot;,&quot;routes/agents/get.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/agents/install&quot;,&quot;routes/agents/install.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/agents/read&quot;,&quot;routes/agents/read.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;PUT&quot;,&quot;/api/agents/save&quot;,&quot;routes/agents/save.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;PUT&quot;,&quot;/api/agents/setEnabled&quot;,&quot;routes/agents/setEnabled.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;DELETE&quot;,&quot;/api/agents/uninstall&quot;,&quot;routes/agents/uninstall.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/ai/generate&quot;,&quot;routes/ai/generate.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/ai/media/balance&quot;,&quot;routes/ai/media/balance.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/ai/media/balanceEvents&quot;,&quot;routes/ai/media/balanceEvents.ts&quot;,&quot;forbidden&quot;,&quot;no/local&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/ai/media/generate&quot;,&quot;routes/ai/media/generate.ts&quot;,&quot;app&quot;,&quot;endpointHost&quot;,&quot;routeOwned&quot;,&quot;Kling endpointFetch; redirects and unconfirmed proxies fail closed&quot;
&quot;GET&quot;,&quot;/api/ai/media/models&quot;,&quot;routes/ai/media/models.ts&quot;,&quot;app&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Desktop V2 Catalog static media projection&quot;
&quot;POST&quot;,&quot;/api/ai/media/price&quot;,&quot;routes/ai/media/price.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/ai/media/tasks/cancel&quot;,&quot;routes/ai/media/tasks/cancel.ts&quot;,&quot;app&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local task AbortSignal only&quot;
&quot;POST&quot;,&quot;/api/ai/media/tasks/status&quot;,&quot;routes/ai/media/tasks/status.ts&quot;,&quot;app&quot;,&quot;endpointHost&quot;,&quot;routeOwned&quot;,&quot;Kling endpointFetch; redirects and unconfirmed proxies fail closed&quot;
&quot;GET&quot;,&quot;/api/ai/models&quot;,&quot;routes/ai/models.ts&quot;,&quot;app&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Desktop V2 Catalog Host; no fallback or remote request&quot;
&quot;GET&quot;,&quot;/api/assets/list&quot;,&quot;routes/assets/list.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local asset root&quot;
&quot;POST&quot;,&quot;/api/assets/mkdir&quot;,&quot;routes/assets/mkdir.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local asset root&quot;
&quot;GET&quot;,&quot;/api/assets/read&quot;,&quot;routes/assets/read.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local asset root&quot;
&quot;DELETE&quot;,&quot;/api/assets/remove&quot;,&quot;routes/assets/remove.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local asset root&quot;
&quot;POST&quot;,&quot;/api/assets/rename&quot;,&quot;routes/assets/rename.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local asset root&quot;
&quot;PUT&quot;,&quot;/api/assets/save&quot;,&quot;routes/assets/save.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local asset root&quot;
&quot;POST&quot;,&quot;/api/browser/input&quot;,&quot;routes/browser/input.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/browser/stream&quot;,&quot;routes/browser/stream.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/channel/account/getPointsConsumption&quot;,&quot;routes/channel/account/getPointsConsumption.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/channel/account/getPreviewData&quot;,&quot;routes/channel/account/getPreviewData.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/channel/account/getTaskRecords&quot;,&quot;routes/channel/account/getTaskRecords.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/channel/account/getUsageStatistics&quot;,&quot;routes/channel/account/getUsageStatistics.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/channel/community/getAdvertisements&quot;,&quot;routes/channel/community/getAdvertisements.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/channel/community/getExploreDownload&quot;,&quot;routes/channel/community/getExploreDownload.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/channel/community/getExploreProcess&quot;,&quot;routes/channel/community/getExploreProcess.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/channel/community/getExploreProject&quot;,&quot;routes/channel/community/getExploreProject.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/channel/community/getExploreProjects&quot;,&quot;routes/channel/community/getExploreProjects.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/channel/community/getExploreUploadSignature&quot;,&quot;routes/channel/community/getExploreUploadSignature.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/channel/community/getSponsorList&quot;,&quot;routes/channel/community/getSponsorList.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/channel/community/uploadExploreProject&quot;,&quot;routes/channel/community/uploadExploreProject.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/channel/model/getModelData&quot;,&quot;routes/channel/model/getModelData.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/channel/plugin/deletePlugin&quot;,&quot;routes/channel/plugin/deletePlugin.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/channel/plugin/getPluginExistence&quot;,&quot;routes/channel/plugin/getPluginExistence.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/channel/plugin/getPlugins&quot;,&quot;routes/channel/plugin/getPlugins.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/channel/plugin/getUploadSignature&quot;,&quot;routes/channel/plugin/getUploadSignature.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/channel/plugin/toggleCollection&quot;,&quot;routes/channel/plugin/toggleCollection.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/channel/plugin/updatePlugin&quot;,&quot;routes/channel/plugin/updatePlugin.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/channel/plugin/uploadPlugin&quot;,&quot;routes/channel/plugin/uploadPlugin.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/channel/provider/getSource&quot;,&quot;routes/channel/provider/getSource.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/channel/subAccounts/create&quot;,&quot;routes/channel/subAccounts/create.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/channel/subAccounts/get&quot;,&quot;routes/channel/subAccounts/get.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/channel/subAccounts/remove&quot;,&quot;routes/channel/subAccounts/remove.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/channel/user/forgotPassword&quot;,&quot;routes/channel/user/forgotPassword.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/channel/user/getCaptcha&quot;,&quot;routes/channel/user/getCaptcha.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/channel/user/login&quot;,&quot;routes/channel/user/login.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/channel/user/register&quot;,&quot;routes/channel/user/register.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/channel/user/sendSmsCode&quot;,&quot;routes/channel/user/sendSmsCode.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/channel/wallet/exchange&quot;,&quot;routes/channel/wallet/exchange.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/channel/wallet/getActivity&quot;,&quot;routes/channel/wallet/getActivity.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/channel/wallet/getBonusBatches&quot;,&quot;routes/channel/wallet/getBonusBatches.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/channel/wallet/getOrders&quot;,&quot;routes/channel/wallet/getOrders.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/channel/wallet/getPaymentStatus&quot;,&quot;routes/channel/wallet/getPaymentStatus.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/channel/wallet/getPlans&quot;,&quot;routes/channel/wallet/getPlans.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/channel/wallet/getPresentation&quot;,&quot;routes/channel/wallet/getPresentation.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/channel/wallet/pay&quot;,&quot;routes/channel/wallet/pay.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/connection/connection&quot;,&quot;remoteConnection.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Local connection status only&quot;
&quot;POST&quot;,&quot;/api/connection/disconnect&quot;,&quot;remoteConnection.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Return to local mode only&quot;
&quot;POST&quot;,&quot;/api/desktop/clipboard/read&quot;,&quot;routes/desktop/clipboard/read.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local native clipboard&quot;
&quot;POST&quot;,&quot;/api/desktop/clipboard/write&quot;,&quot;routes/desktop/clipboard/write.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local native clipboard&quot;
&quot;POST&quot;,&quot;/api/desktop/devtools&quot;,&quot;routes/desktop/devtools.ts&quot;,&quot;forbidden&quot;,&quot;no/local&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/desktop/notification&quot;,&quot;routes/desktop/notification.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local Windows notification&quot;
&quot;POST&quot;,&quot;/api/desktop/openUrl&quot;,&quot;routes/desktop/openUrl.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Host opens validated HTTP/HTTPS URL only&quot;
&quot;POST&quot;,&quot;/api/desktop/plugins/install&quot;,&quot;routes/desktop/plugins/install.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/desktop/providerFile/read&quot;,&quot;routes/desktop/providerFile/read.ts&quot;,&quot;forbidden&quot;,&quot;no/local&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/desktop/providerFile/select&quot;,&quot;routes/desktop/providerFile/select.ts&quot;,&quot;forbidden&quot;,&quot;no/local&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/desktop/ready&quot;,&quot;routes/desktop/ready.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Local lifecycle&quot;
&quot;POST&quot;,&quot;/api/desktop/saveFile&quot;,&quot;routes/desktop/saveFile.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local native save dialog&quot;
&quot;POST&quot;,&quot;/api/desktop/selectDirectory&quot;,&quot;routes/desktop/selectDirectory.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local native directory dialog&quot;
&quot;POST&quot;,&quot;/api/desktop/selectSaveFile&quot;,&quot;routes/desktop/selectSaveFile.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local native save dialog&quot;
&quot;GET&quot;,&quot;/api/desktop/update&quot;,&quot;routes/desktop/update/index.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/desktop/update/apply&quot;,&quot;routes/desktop/update/apply.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/desktop/update/check&quot;,&quot;routes/desktop/update/check.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/desktop/update/download&quot;,&quot;routes/desktop/update/download.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/ext/install&quot;,&quot;routes/ext/install.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/ext/list&quot;,&quot;routes/ext/list.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Installed local extensions only&quot;
&quot;GET&quot;,&quot;/api/ext/read&quot;,&quot;routes/ext/read.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Installed local extensions only&quot;
&quot;PUT&quot;,&quot;/api/ext/save&quot;,&quot;routes/ext/save.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Installed local extension config only&quot;
&quot;PUT&quot;,&quot;/api/ext/setEnabled&quot;,&quot;routes/ext/setEnabled.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Installed local extensions only&quot;
&quot;DELETE&quot;,&quot;/api/ext/uninstall&quot;,&quot;routes/ext/uninstall.ts&quot;,&quot;forbidden&quot;,&quot;no/local&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/ffmpeg/cancel&quot;,&quot;routes/ffmpeg/cancel.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local FFmpeg download cancellation&quot;
&quot;POST&quot;,&quot;/api/ffmpeg/download&quot;,&quot;routes/ffmpeg/download.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/ffmpeg/events&quot;,&quot;routes/ffmpeg/events.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Local FFmpeg status event stream&quot;
&quot;POST&quot;,&quot;/api/ffmpeg/execute&quot;,&quot;routes/ffmpeg/execute.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local workspace FFmpeg execution&quot;
&quot;GET&quot;,&quot;/api/ffmpeg/progress&quot;,&quot;routes/ffmpeg/progress.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local FFmpeg download progress&quot;
&quot;GET&quot;,&quot;/api/ffmpeg/status&quot;,&quot;routes/ffmpeg/status.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Installed FFmpeg status&quot;
&quot;GET&quot;,&quot;/api/mcp/control/events&quot;,&quot;routes/mcp/control/events.ts&quot;,&quot;forbidden&quot;,&quot;no/local&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/mcp/control/result&quot;,&quot;routes/mcp/control/result.ts&quot;,&quot;forbidden&quot;,&quot;no/local&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/mcp/control/state&quot;,&quot;routes/mcp/control/state.ts&quot;,&quot;forbidden&quot;,&quot;no/local&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/mcp/servers/importDxt&quot;,&quot;routes/mcp/servers/importDxt.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/mcp/servers/importJson&quot;,&quot;routes/mcp/servers/importJson.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/mcp/servers/inspectDxt&quot;,&quot;routes/mcp/servers/inspectDxt.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/mcp/servers/list&quot;,&quot;routes/mcp/servers/list.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;DELETE&quot;,&quot;/api/mcp/servers/remove&quot;,&quot;routes/mcp/servers/remove.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;PUT&quot;,&quot;/api/mcp/servers/save&quot;,&quot;routes/mcp/servers/save.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/mcp/servers/setEnabled&quot;,&quot;routes/mcp/servers/setEnabled.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/mcp/servers/test&quot;,&quot;routes/mcp/servers/test.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/mcp/skill&quot;,&quot;routes/mcp/skill.ts&quot;,&quot;forbidden&quot;,&quot;no/local&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/mcp/status&quot;,&quot;routes/mcp/status.ts&quot;,&quot;forbidden&quot;,&quot;no/local&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/media/preview&quot;,&quot;routes/media/preview.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local temporary preview only&quot;
&quot;PUT&quot;,&quot;/api/mobileLink/config&quot;,&quot;routes/mobileLink/config.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/mobileLink/heartbeat&quot;,&quot;routes/mobileLink/heartbeat.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/mobileLink/pair&quot;,&quot;routes/mobileLink/pair.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/mobileLink/pairing&quot;,&quot;routes/mobileLink/pairing.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/mobileLink/revoke&quot;,&quot;routes/mobileLink/revoke.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/mobileLink/status&quot;,&quot;routes/mobileLink/status.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/multiTenant/billing/credit&quot;,&quot;routes/multiTenant/billing/credit.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/multiTenant/billing/release&quot;,&quot;routes/multiTenant/billing/release.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/multiTenant/billing/user&quot;,&quot;routes/multiTenant/billing/user.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;PUT&quot;,&quot;/api/multiTenant/enabled&quot;,&quot;routes/multiTenant/enabled.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/multiTenant/hostSession&quot;,&quot;routes/multiTenant/hostSession.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/multiTenant/login&quot;,&quot;routes/multiTenant/login.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/multiTenant/logout&quot;,&quot;routes/multiTenant/logout.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/multiTenant/models/available&quot;,&quot;routes/multiTenant/models/available.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/multiTenant/models/cloud&quot;,&quot;routes/multiTenant/models/cloud.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/multiTenant/models/get&quot;,&quot;routes/multiTenant/models/get.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;PUT&quot;,&quot;/api/multiTenant/models/save&quot;,&quot;routes/multiTenant/models/save.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/multiTenant/providers/builtin/list&quot;,&quot;routes/multiTenant/providers/builtin/list.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/multiTenant/providers/builtin/source&quot;,&quot;routes/multiTenant/providers/builtin/source.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/multiTenant/providers/get&quot;,&quot;routes/multiTenant/providers/get.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/multiTenant/providers/inspect&quot;,&quot;routes/multiTenant/providers/inspect.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;PUT&quot;,&quot;/api/multiTenant/providers/save&quot;,&quot;routes/multiTenant/providers/save.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;PUT&quot;,&quot;/api/multiTenant/registration&quot;,&quot;routes/multiTenant/registration.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/multiTenant/setup&quot;,&quot;routes/multiTenant/setup.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/multiTenant/sourceMapping/get&quot;,&quot;routes/multiTenant/sourceMapping/get.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;PUT&quot;,&quot;/api/multiTenant/sourceMapping/save&quot;,&quot;routes/multiTenant/sourceMapping/save.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/multiTenant/state&quot;,&quot;routes/multiTenant/state.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/multiTenant/status&quot;,&quot;routes/multiTenant/status.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/multiTenant/user/balance&quot;,&quot;routes/multiTenant/user/balance.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/multiTenant/user/host&quot;,&quot;routes/multiTenant/user/host.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/multiTenant/user/login&quot;,&quot;routes/multiTenant/user/login.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/multiTenant/user/logout&quot;,&quot;routes/multiTenant/user/logout.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/multiTenant/user/register&quot;,&quot;routes/multiTenant/user/register.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/multiTenant/user/session&quot;,&quot;routes/multiTenant/user/session.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Local session projection only; sharing and remote routes remain blocked&quot;
&quot;POST&quot;,&quot;/api/multiTenant/users/create&quot;,&quot;routes/multiTenant/users/create.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/multiTenant/users/list&quot;,&quot;routes/multiTenant/users/list.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;PUT&quot;,&quot;/api/multiTenant/users/password&quot;,&quot;routes/multiTenant/users/password.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;PUT&quot;,&quot;/api/multiTenant/users/state&quot;,&quot;routes/multiTenant/users/state.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/nodes/files&quot;,&quot;routes/nodes/files.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Installed local nodes only&quot;
&quot;GET&quot;,&quot;/api/nodes/get&quot;,&quot;routes/nodes/get.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Installed local nodes only&quot;
&quot;POST&quot;,&quot;/api/nodes/install&quot;,&quot;routes/nodes/install.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;PUT&quot;,&quot;/api/nodes/save&quot;,&quot;routes/nodes/save.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Installed local node config only&quot;
&quot;PUT&quot;,&quot;/api/nodes/setEnabled&quot;,&quot;routes/nodes/setEnabled.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Installed local nodes only&quot;
&quot;DELETE&quot;,&quot;/api/nodes/uninstall&quot;,&quot;routes/nodes/uninstall.ts&quot;,&quot;forbidden&quot;,&quot;no/local&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/plugins/develop&quot;,&quot;routes/plugins/develop.ts&quot;,&quot;forbidden&quot;,&quot;dynamic(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/plugins/export&quot;,&quot;routes/plugins/export.ts&quot;,&quot;forbidden&quot;,&quot;dynamic(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/pluginServer/connect&quot;,&quot;routes/pluginServer/connect.ts&quot;,&quot;forbidden&quot;,&quot;dynamic(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/pluginServer/events&quot;,&quot;routes/pluginServer/events.ts&quot;,&quot;forbidden&quot;,&quot;dynamic(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/pluginServer/message&quot;,&quot;routes/pluginServer/message.ts&quot;,&quot;forbidden&quot;,&quot;dynamic(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/providers/account/install&quot;,&quot;routes/providers/account/install.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/providers/builtin/list&quot;,&quot;routes/providers/builtin/list.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/providers/builtin/source&quot;,&quot;routes/providers/builtin/source.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/providers/debug/inspect&quot;,&quot;routes/providers/debug/inspect.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/providers/debug/run&quot;,&quot;routes/providers/debug/run.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/providers/media/add&quot;,&quot;routes/providers/media/add.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;DELETE&quot;,&quot;/api/providers/media/delete&quot;,&quot;routes/providers/media/delete.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/providers/media/list&quot;,&quot;routes/providers/media/list.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/providers/media/models&quot;,&quot;routes/providers/media/models.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;PUT&quot;,&quot;/api/providers/media/save&quot;,&quot;routes/providers/media/save.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/providers/media/source&quot;,&quot;routes/providers/media/source.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/providers/media/validate&quot;,&quot;routes/providers/media/validate.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/providers/models&quot;,&quot;routes/providers/models.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/settings/get&quot;,&quot;routes/settings/get.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Local settings snapshot&quot;
&quot;POST&quot;,&quot;/api/settings/network/test&quot;,&quot;routes/settings/network/test.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/settings/personalization/get&quot;,&quot;routes/settings/personalization/get.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Local personalization documents&quot;
&quot;PUT&quot;,&quot;/api/settings/personalization/save&quot;,&quot;routes/settings/personalization/save.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Local personalization documents&quot;
&quot;PUT&quot;,&quot;/api/settings/save&quot;,&quot;routes/settings/save.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Local settings snapshot&quot;
&quot;GET&quot;,&quot;/api/settings/systemPrompt&quot;,&quot;routes/settings/systemPrompt.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Local prompt metadata&quot;
&quot;POST&quot;,&quot;/api/singleAgent/answer&quot;,&quot;routes/singleAgent/answer.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/singleAgent/control&quot;,&quot;routes/singleAgent/control.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/singleAgent/create&quot;,&quot;routes/singleAgent/create.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/singleAgent/run&quot;,&quot;routes/singleAgent/run.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/singleAgent/toolResult&quot;,&quot;routes/singleAgent/toolResult.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/skills/create&quot;,&quot;routes/skills/create.ts&quot;,&quot;forbidden&quot;,&quot;no/local&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/skills/get&quot;,&quot;routes/skills/get.ts&quot;,&quot;forbidden&quot;,&quot;no/local&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;POST&quot;,&quot;/api/skills/install&quot;,&quot;routes/skills/install.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/skills/list&quot;,&quot;routes/skills/list.ts&quot;,&quot;forbidden&quot;,&quot;no/local&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;PUT&quot;,&quot;/api/skills/move&quot;,&quot;routes/skills/move.ts&quot;,&quot;forbidden&quot;,&quot;no/local&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;PUT&quot;,&quot;/api/skills/order&quot;,&quot;routes/skills/order.ts&quot;,&quot;forbidden&quot;,&quot;no/local&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/skills/read&quot;,&quot;routes/skills/read.ts&quot;,&quot;forbidden&quot;,&quot;no/local&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;PUT&quot;,&quot;/api/skills/save&quot;,&quot;routes/skills/save.ts&quot;,&quot;forbidden&quot;,&quot;no/local&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;PUT&quot;,&quot;/api/skills/setEnabled&quot;,&quot;routes/skills/setEnabled.ts&quot;,&quot;forbidden&quot;,&quot;no/local&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;DELETE&quot;,&quot;/api/skills/uninstall&quot;,&quot;routes/skills/uninstall.ts&quot;,&quot;forbidden&quot;,&quot;no/local&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/tools/client&quot;,&quot;routes/tools/client.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Installed local tools only&quot;
&quot;GET&quot;,&quot;/api/tools/get&quot;,&quot;routes/tools/get.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Installed local tools only&quot;
&quot;POST&quot;,&quot;/api/tools/install&quot;,&quot;routes/tools/install.ts&quot;,&quot;forbidden&quot;,&quot;yes(blocked)&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/tools/renderers&quot;,&quot;routes/tools/renderers.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Installed local tools only&quot;
&quot;PUT&quot;,&quot;/api/tools/save&quot;,&quot;routes/tools/save.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Installed local tool config only&quot;
&quot;PUT&quot;,&quot;/api/tools/setEnabled&quot;,&quot;routes/tools/setEnabled.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Installed local tools only&quot;
&quot;DELETE&quot;,&quot;/api/tools/uninstall&quot;,&quot;routes/tools/uninstall.ts&quot;,&quot;forbidden&quot;,&quot;no/local&quot;,&quot;denied&quot;,&quot;blocked before handler&quot;
&quot;GET&quot;,&quot;/api/workspaces/check&quot;,&quot;routes/workspaces/check.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Local workspace boundary&quot;
&quot;POST&quot;,&quot;/api/workspaces/clone&quot;,&quot;routes/workspaces/clone.ts&quot;,&quot;pass&quot;,&quot;dedicatedPublicDownload&quot;,&quot;routeOwned&quot;,&quot;Public DNS validation, pinned HTTPS address, redirects revalidated&quot;
&quot;POST&quot;,&quot;/api/workspaces/files/copy&quot;,&quot;routes/workspaces/files/copy.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Local workspace boundary&quot;
&quot;GET&quot;,&quot;/api/workspaces/files/export&quot;,&quot;routes/workspaces/files/export.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Local workspace boundary&quot;
&quot;POST&quot;,&quot;/api/workspaces/files/importImage&quot;,&quot;routes/workspaces/files/importImage.ts&quot;,&quot;pass&quot;,&quot;dedicatedPublicDownload&quot;,&quot;routeOwned&quot;,&quot;Public DNS validation, pinned HTTP/HTTPS address, redirects revalidated&quot;
&quot;GET&quot;,&quot;/api/workspaces/files/list&quot;,&quot;routes/workspaces/files/list.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Local workspace boundary&quot;
&quot;POST&quot;,&quot;/api/workspaces/files/mkdir&quot;,&quot;routes/workspaces/files/mkdir.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Local workspace boundary&quot;
&quot;GET&quot;,&quot;/api/workspaces/files/read&quot;,&quot;routes/workspaces/files/read.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Local workspace boundary&quot;
&quot;DELETE&quot;,&quot;/api/workspaces/files/remove&quot;,&quot;routes/workspaces/files/remove.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Local workspace boundary&quot;
&quot;POST&quot;,&quot;/api/workspaces/files/rename&quot;,&quot;routes/workspaces/files/rename.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Local workspace boundary&quot;
&quot;POST&quot;,&quot;/api/workspaces/files/reveal&quot;,&quot;routes/workspaces/files/reveal.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;routeOwned&quot;,&quot;Local workspace boundary and native reveal&quot;
&quot;PUT&quot;,&quot;/api/workspaces/files/write&quot;,&quot;routes/workspaces/files/write.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Local workspace boundary&quot;
&quot;GET&quot;,&quot;/api/workspaces/list&quot;,&quot;routes/workspaces/list.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Local directory picker boundary&quot;
&quot;POST&quot;,&quot;/api/workspaces/selectDirectory&quot;,&quot;routes/workspaces/selectDirectory.ts&quot;,&quot;pass&quot;,&quot;none&quot;,&quot;localGatewayOrigin&quot;,&quot;Local native directory dialog&quot;
```

</details>
