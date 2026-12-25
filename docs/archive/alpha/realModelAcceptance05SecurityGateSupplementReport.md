# eVideo Acceptance-05 正式用户与正式数据安全门禁补充报告

日期：2026-12-10（上海）

最终状态：

```text
SECURITY_REMEDIATION_REQUIRED
```

本报告按负责人对 Acceptance-05 的调整执行：使用当前正式 Windows 用户、现有正式模型目录、正式 SQLite 和当前已安装 Desktop，不创建普通用户 A/B，不迁移或重建正式模型数据库。

本轮没有发送真实供应商请求，没有创建真实媒体任务，没有读取或输出 API Key、DPAPI 明文或密文，没有修改正式模型配置、Connection、ModelReference、默认模型、API Key、数据库 ACL、WAL/SHM 或备份。

## 1. 最终判断

已通过：

- 当前正式用户下的模型目录、主库、WAL、SHM 和备份目录 ACL 结构检查。
- 当前正式用户的 CurrentUser DPAPI 合成加密、解密、损坏密文拒绝和正式凭据索引可打开检查。
- 正式 SQLite 只读完整性检查。
- 已安装 eVideo Desktop 正常启动。
- Endpoint Host 策略对公网、私网、回环、元数据地址、混合 DNS、重定向和配置代理的合成隔离检查。
- 现有 52 项本地/Synthetic 自动化测试及 Server、Web、Desktop 类型检查。

未通过或未完成：

- 当前已安装 `eVideo 0.1.2` 未加载正式 V2 Chat Catalog。首页显示“暂无可用模型”，发送按钮禁用。
- 因此正式模型配置未在 Desktop 完整显示，默认 Chat 状态未通过 UI 验证，Synthetic Chat、首条消息、流式、停止和刷新恢复未完成。
- 当前源码的 Windows 本地网关仍允许 A2A、动态 Agent、插件服务、设备共享等若干非批准路径通过，其中 `/api/agents/connect` 可直接使用未统一的通用 `fetch`。
- 项目包下载和聊天图片 URL 导入使用独立公网下载策略，没有经过统一 Endpoint Host 策略。
- 当前进程是 High Integrity 管理员令牌。不能把本轮桌面和文件访问结果表述为独立普通标准用户实机验证。
- 真实模型调用未获得负责人授权，实际请求数和费用均为 0。

## 2. 固定环境基线

| 项目 | 实际值 |
| --- | --- |
| 唯一工作区 | `E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product` |
| 分支 | `codex/eVideo-V0.1.0.0` |
| HEAD | `4d9c70ab7cc8e04402b9a9f6611a8a13bf2b95ca` |
| 工作区状态 | 23 个已修改、11 个未跟踪，共 34 项；未执行 reset、clean、checkout 或 restore |
| Windows 用户 | `CCTVNULL\love_` |
| Windows 用户 SID | `S-1-5-21-3736223876-3929745796-2067958808-1001` |
| 当前进程完整性 | High |
| 当前令牌 | 包含 `BUILTIN\Administrators`，管理员令牌可用 |
| 操作系统 | Windows 11 x64，内核 10.0.26200 |
| 锁定 Bun | 1.4.3 |
| Bun SHA-256 | `095DB4ABAE203D42F29FDEC26DA4A882FCDE6333CDD84E40C0C7828C0CF543F6` |
| `toonflow/bun.lock` SHA-256 | `4D56442C26BF36B3AF64CB1A167AA3A5407D336C30E4CF82B7C732819DF3FBAB` |

当前正式模型目录：

```text
C:\Users\love_\AppData\Local\eVideo\data\localModelCatalog
```

当前正式 SQLite：

```text
C:\Users\love_\AppData\Local\eVideo\data\localModelCatalog\modelCatalog.sqlite
```

当前已安装 Desktop：

| 项目 | 实际值 |
| --- | --- |
| 产品 | eVideo |
| 版本 | 0.1.2 |
| build | `e46oprgy98gu` |
| channel | stable |
| 安装目录 | `C:\Users\love_\AppData\Local\local.evideo.desktop\stable` |
| 启动入口 | `app\Resources\app\startupLauncher.exe` |
| 桌面运行时 | Bun 1.4.4 |
| 打包服务入口 | `app\Resources\app\bun\index.js` |
| 打包服务 SHA-256 | `CB1CAFB6AF97EB28B1061932047479A93A0547387762098AF3C20F14832E4A28` |
| `version.json` SHA-256 | `B2F4A54A6AFF49FEF5C60140EBF6DEE0E2A29E15E49134C02F298293AE7FA50B` |
| `build.json` SHA-256 | `C38C7A274F28A215CF82B75215FD95B7D91395D892C0B754EF136D3F5C28FDA2` |

本轮从当前 Codex High Integrity 进程启动已安装 Desktop。该启动结果证明 Desktop 在管理员令牌下可以启动，不证明普通标准用户令牌下的安装、启动和文件权限。

## 3. 正式数据状态

开始及结束检查期间均未删除、迁移、重建或 checkpoint 正式数据库。

| 对象 | 状态 |
| --- | --- |
| 主库 | 4096 bytes |
| WAL | 61832 bytes |
| SHM | 32768 bytes |
| `backups` | 空目录 |
| receipt | 不存在 |
| schemaVersion | 2 |
| revision | 10 |
| writeEpoch | 11 |
| SQLite `quick_check` | `ok` |

文件摘要：

| 文件 | SHA-256 |
| --- | --- |
| `modelCatalog.sqlite` | `97E8D54F8A7255106F66CF1B213C4A4D7B558D21310B1C2BFEDC3D0D526DDDDA` |
| `modelCatalog.sqlite-wal` | `4D7D7742A8CF988473D8DF6731B454BDDA56C66FFC20FA0A9513665976E86040` |
| `modelCatalog.sqlite-shm` | `F4DE1AF6FA5E6E3579FA04A22AC641ECE69DBAF15E5788E54D1FE16FF9D52968` |

Desktop 启动后，主库、WAL 和 SHM 的摘要与启动前一致。没有创建新备份，因此不存在覆盖既有备份的风险。

安装目录下另有旧的 `stable\data\localModelCatalog\modelCatalog.sqlite`。正式目录状态为有效 v2，因此当前正式路径优先，本轮未迁移或切换该旧目录。

## 4. 正式用户 ACL 验证

### 4.1 对象范围

已检查：

- `C:\Users\love_\AppData\Local\eVideo`
- `C:\Users\love_\AppData\Local\eVideo\data`
- `...\data\localModelCatalog`
- `...\localModelCatalog\backups`
- `modelCatalog.sqlite`
- `modelCatalog.sqlite-wal`
- `modelCatalog.sqlite-shm`

上述对象均非 reparse point，父目录路径中未发现重解析点。

### 4.2 Owner、DACL 与 canonical ACE

所有目录和文件的 Owner 均为当前正式用户 SID：

```text
S-1-5-21-3736223876-3929745796-2067958808-1001
```

所有 DACL 均为受保护 DACL。ACE 仅包含：

| 主体 | SID | 权限 | 继承 |
| --- | --- | --- | --- |
| 当前正式用户 | `S-1-5-21-3736223876-3929745796-2067958808-1001` | FullControl | 目录为 ContainerInherit + ObjectInherit；文件为显式 |
| `NT AUTHORITY\SYSTEM` | `S-1-5-18` | FullControl | 同上 |
| `BUILTIN\Administrators` | `S-1-5-32-544` | FullControl | 同上 |

未发现 `Everyone`、`Authenticated Users`、`BUILTIN\Users` 或其他宽泛主体 ACE，也未发现继承 ACE 或 Deny ACE。

### 4.3 Windows 原生有效权限计算

使用 `GetEffectiveRightsFromAclW` 对现有 DACL 做主体级计算，不执行写入或删除：

| 对象类别 | Everyone | Authenticated Users | BUILTIN\Users | 当前用户 | SYSTEM | Administrators |
| --- | --- | --- | --- | --- | --- | --- |
| 模型目录 | `0x00000000` | `0x00000000` | `0x00000000` | `0x001F01FF` | `0x001F01FF` | `0x001F01FF` |
| 备份目录 | `0x00000000` | `0x00000000` | `0x00000000` | `0x001F01FF` | `0x001F01FF` | `0x001F01FF` |
| 主库 | `0x00000000` | `0x00000000` | `0x00000000` | `0x001F01FF` | `0x001F01FF` | `0x001F01FF` |
| WAL | `0x00000000` | `0x00000000` | `0x00000000` | `0x001F01FF` | `0x001F01FF` | `0x001F01FF` |
| SHM | `0x00000000` | `0x00000000` | `0x00000000` | `0x001F01FF` | `0x001F01FF` | `0x001F01FF` |

生产 ACL helper 对目录、备份目录、主库、WAL 和 SHM 执行 `verify`，返回：

```json
{
  "ok": true,
  "errorCode": null,
  "reparsePoint": false
}
```

上述结果是原生 ACL 主体计算和当前 High Integrity 管理员令牌下的 AccessCheck 证据，不是另一个普通账户的实机拒绝访问证明。报告不把管理员成功等同于标准用户访问证明。

### 4.4 SQLite 打开前后检查

代码审计确认：

- `openModelCatalog()` 在创建 SQLite 连接前调用 `prepareModelCatalogDirectory()`。
- 目录准备检查 Owner、受保护 DACL、专用性、父目录、reparse point 和现有运行文件。
- SQLite 建立 WAL 后，对主库、WAL、SHM 重新应用并验证 canonical 文件 ACL。
- 每次 `readSnapshot()` 前和每次 `save()` 后再次验证运行文件。
- 失败时关闭 SQLite 和 DPAPI 句柄，不继续返回 snapshot。

该属性本轮仅完成代码审计和当前正式对象上的只读验证，未在正式数据库上注入 ACL 异常。破坏性 DACL 注入应继续只在临时副本或临时目录执行。

## 5. 正式用户 DPAPI 验证

使用生产实现 `openModelCredentialProtection()`，调用 Windows `CryptProtectData` 和 `CryptUnprotectData`，范围是 CurrentUser，不包含 `CRYPTPROTECT_LOCAL_MACHINE`。

### 5.1 正式凭据状态

只输出状态，不输出密文、明文或长度：

| Connection ID | credentialStatus |
| --- | --- |
| `eVideo955f9c6917ca4ca38b84466b4180a028` | `stored` |
| `eVideodf38bd6e84584377871d53adf177a12c` | `stored` |

### 5.2 合成 DPAPI 验证

使用运行时随机合成 sentinel：

```json
{
  "protect": true,
  "roundTrip": true,
  "canOpen": true,
  "malformedRejected": true
}
```

未记录 sentinel、密文或解密结果。未重新保存、覆盖、替换或删除真实 API Key。

### 5.3 未完成项

当前已安装 Desktop 未加载可用模型，因此没有通过正常模型执行路径完成“正式凭据被 Agent Runtime 读取并用于内部请求构造”的验证。该步骤必须在安装制品修复后重跑，且仍不得发送真实供应商请求。

## 6. Desktop Synthetic 验收

### 6.1 实际执行

启动固定环境中的已安装 Desktop：

```text
C:\Users\love_\AppData\Local\local.evideo.desktop\stable\app\Resources\app\startupLauncher.exe
```

实际观察到：

- 主窗口正常出现并进入 `#/home`。
- 页面标识为 eVideo `v0.1.2`，build `e46oprgy98gu`。
- 最近项目列表可见。
- 首页模型选择器显示“暂无可用模型”。
- 发送按钮显示“发送（暂无可用模型）”且为 disabled。
- 未创建测试项目，未提交消息，未打开真实项目或真实会话。
- 窗口通过正常退出确认框关闭。

### 6.2 检查矩阵

| 检查项 | 状态 | 说明 |
| --- | --- | --- |
| Desktop 正常启动 | `PASS` | High Integrity 当前管理员令牌下启动成功 |
| V2 Catalog 正常加载 | `FAIL` | 正式库有效且凭据为 stored，但 UI 返回“暂无可用模型” |
| 现有模型配置完整显示 | `FAIL` | 无法进入可用模型列表 |
| 默认 Chat 模型状态 | `FAIL` | 未显示 `gpt-6-luna` 或任何 Chat 模型 |
| Synthetic 模型请求 | `NOT_VERIFIED` | 发送按钮 disabled |
| 首页到项目 Chat | `NOT_VERIFIED` | 模型前置条件失败 |
| 首条消息只提交一次 | `NOT_VERIFIED` | 自动测试通过，但本轮 Desktop 未执行 |
| 流式响应 | `NOT_VERIFIED` | 未执行 |
| 停止生成 | `NOT_VERIFIED` | 未执行 |
| 刷新和重开会话恢复 | `NOT_VERIFIED` | 未执行 |

### 6.3 结论

当前安装制品与当前源码能力不一致。正式 SQLite 中已有 Chat 默认模型和 stored 凭据，但安装版首页没有通过 V2 Host 读取该目录。该问题阻止正式用户环境下的 Synthetic Desktop 验收，也阻止“当前正式用户可通过正常 Host 路径使用该模型”的确认。

本轮未产生需要清理的测试项目或测试会话。

## 7. Endpoint 与网络出口审计

### 7.1 统一 Host 策略覆盖

| 出口 | 实现 | 结论 |
| --- | --- | --- |
| Agent Runtime Chat | `agent/runtime/requests.ts` 使用 `endpointFetch` | `PASS_CODE_AND_SYNTHETIC` |
| V2 Chat Adapter / Resolver | `chatV2.ts` 解析本地引用，SDK 请求经 `endpointFetch` | `PASS_CODE_AND_SYNTHETIC` |
| 模型发现 | `ai/models.ts` 使用 `endpointFetch`，禁止重定向 | `PASS_CODE_AUDIT` |
| 通用文本模型入口 | `/api/ai/generate` 被本地网关阻断 | `PASS_FAIL_CLOSED_IN_SOURCE` |
| Image/Video Provider | 本地目录存在时只允许已注册静态 Kling 适配器，不回退旧动态 Provider | `PASS_CODE_AUDIT` |
| Kling 创建 | `requestKling()` 使用 `endpointFetch` 和 `redirect: "error"` | `PASS_CODE_AUDIT` |
| Kling 状态查询 | `queryTask()` 复用 `requestKling()` | `PASS_CODE_AUDIT` |
| Kling 取消 | 取消通过 AbortSignal 终止本地获取，不发送独立远端请求 | `PASS_CODE_AUDIT` |
| Kling 结果下载 | 限定 Kling 域名、解析全部公网地址、固定 IP + TLS 原域名、拒绝重定向 | `PASS_DEDICATED_PATH` |
| 配置代理 | 代理会再次解析目标时返回 `ENDPOINT_PROXY_UNCONFIRMED` | `PASS_SYNTHETIC` |

Endpoint 地址分类合成结果：

```text
127.0.0.1                  loopback
10.20.30.40                blocked
169.254.169.254            blocked
8.8.8.8                    public
::1                        loopback
fc00::1                    blocked
fe80::1                    blocked
2606:4700:4700::1111       public
::ffff:127.0.0.1           loopback
mixedDnsRejected            true
```

传输层隔离结果：

```json
{
  "loopback": true,
  "redirectRejected": true,
  "redirectNotFollowed": true,
  "privateRejected": true,
  "proxyFailsClosed": true
}
```

### 7.2 未经过统一 Host 策略的可达路径

当前源码的 `localAlphaRouteDisposition()` 是有限禁列表，未命中的路径默认 `pass`。实际审计得到：

| 请求 | 策略结果 | 风险 |
| --- | --- | --- |
| `POST /api/agents/connect` | `pass` | A2A 连接使用通用 `fetch`，可访问任意 HTTP/HTTPS card URL |
| `POST /api/agents/install` | `pass` | 动态 Agent 安装面未在网关失败关闭 |
| `GET /api/agents/a2a/get` | `pass` | A2A 配置读取未在网关失败关闭 |
| `POST /api/plugins/develop` | `pass` | 动态插件开发面未在网关失败关闭 |
| `POST /api/pluginServer/connect` | `pass` | 插件服务连接面未在网关失败关闭 |
| `POST /api/mobileLink/pair` | `pass` | 设备共享入口未在网关失败关闭 |
| `GET /api/desktop/update` | `pass` | Windows 更新实现返回“不提供自动更新”，当前无外网更新动作，但网关未显式关闭 |
| `POST /api/workspaces/clone` | `pass` | 可访问用户给定公网 HTTPS 项目包地址，使用独立下载策略 |
| `POST /api/workspaces/files/importImage` | `pass` | 可访问用户给定公网 HTTP/HTTPS 图片地址，使用独立下载策略 |

`/api/agents/connect` 直接使用：

```ts
fetch(input, { ...init, signal })
```

不经过 `endpointFetch`、DNS 全记录校验、固定连接地址或统一代理失败关闭。它同时违反“不引入 A2A”和“可配置 Endpoint 必须经过统一 Host 策略”两项要求。

`workspace/download.ts` 自身会拒绝私网、回环和特殊地址，并在连接时固定已校验 IP，安全检查较强；但它不是统一 Endpoint Host 策略，重定向策略和实现入口也不同，不能表述为“所有出口均已统一策略”。

### 7.3 系统代理与环境代理

当前 Windows 用户系统代理处于启用状态：

```text
httpProxy  = http://127.0.0.1:10809/
httpsProxy = http://127.0.0.1:10809/
```

当前 Desktop `settings.json` 中没有 `settings.network`，进程环境中的 `HTTP_PROXY`、`HTTPS_PROXY`、`ALL_PROXY` 和 `NO_PROXY` 为空。因此：

- 当前应用网络配置选择直连。
- 如果把应用网络模式切换为 system 或 custom，本轮合成测试确认代理路径会失败关闭。
- 未自动把操作系统代理状态等同于应用代理配置。

该差异需要负责人决定是否要求“系统代理启用但应用未配置代理时也失败关闭”。本轮未因此发起任何真实供应商请求。

## 8. 正式模型配置脱敏摘要

不包含 API Key、DPAPI 明文、密文、请求头值或请求体。

| Connection | Model | Model ID | remoteModelId | Protocol | Adapter | Endpoint Host | Capability | timeout | credentialStatus |
| --- | --- | --- | --- | --- | --- | --- | --- | ---: | --- |
| 研发测试 | 模拟 Chat Completions | `demo-openai-completions` | `demo-openai-completions` | `openai-completions` | `openaiCompletions` | `litellm-openclaw.edensoft.com.cn` | chat, vision | 60s | stored |
| 研发测试 | gpt-6-luna | `gpt-6-luna` | `gpt-6-luna` | `openai-completions` | `openaiCompletions` | `litellm-openclaw.edensoft.com.cn` | chat, vision | 60s | stored |
| Synthetic Kling | Kling Video Omni 4.0 | `kling-video-omni-4.0` | `kling-video-omni-4.0` | `kling-video` | `klingVideoOmni` | `api-beijing.klingai.com` | video | 60s | stored |
| Synthetic Kling | Kling Image 4.0 | `kling-image-4.0` | `kling-4.0` | `kling-video` | `klingImage4` | `api-beijing.klingai.com` | image | 60s | stored |

当前默认：

| Capability | Model ID |
| --- | --- |
| chat | `gpt-6-luna` |
| vision | `gpt-6-luna` |
| image | `kling-image-4.0` |
| video | `kling-video-omni-4.0` |

两个 Connection 的 `retries` 均为 0。当前配置名中的 `Synthetic` 只表示验收用途名称，不代表已执行真实 Kling 请求。

## 9. 验证记录

### 9.1 类型检查

全部使用锁定 Bun 1.4.3：

| 包 | 命令 | 结果 |
| --- | --- | --- |
| Server | `bun run typecheck` | PASS |
| Web | `bun run typecheck` | PASS |
| Desktop | `bun run typecheck` | PASS |

### 9.2 既有自动化测试

```text
52 pass
0 fail
256 expect() calls
```

测试覆盖 V2 Catalog、DPAPI 索引与迁移边界、Chat Resolver、三种文本协议的本地回环流、首条消息一次性认领、JSONL 会话持久化、停止和恢复。测试全部只使用回环或临时目录。

现有 `gatewayPolicy.test.ts` 没有覆盖 `POST /api/agents/connect`、`POST /api/pluginServer/connect`、`POST /api/mobileLink/pair` 和项目下载路径，因此 52 项通过不能抵消第 7.2 节的网关缺口。

## 10. 发现的问题与修复判断

### P0-1：安装制品未加载正式 V2 Chat Catalog

现象：

- 正式 SQLite schema v2、revision 10，Chat 默认模型为 `gpt-6-luna`。
- 两个 Connection 的 DPAPI 状态均为 stored。
- 已安装 eVideo 0.1.2 首页仍显示“暂无可用模型”，发送 disabled。

影响：

- 正式用户不能通过当前安装版使用现有模型配置。
- 无法完成 Desktop Synthetic、正常 Host 路径凭据读取和模型请求构造验收。

是否需要修复：需要。

建议：

1. 确认当前源码修改是否进入新的安装制品。
2. 生成新的受控安装包并记录摘要。
3. 在当前正式用户环境重新安装或升级到该制品。
4. 重新执行本报告第 6 节，仍不得发送真实供应商请求。

### P0-2：本地网关未对 A2A、动态 Agent 和插件面失败关闭

现象：

- `localAlphaRouteDisposition()` 对这些路径返回 `pass`。
- `/api/agents/connect` 的 Provider 实现直接调用通用 `fetch`。

影响：

- 绕过统一 Endpoint Host 策略。
- 违反不引入 A2A、不下载执行动态 Agent/插件的固定边界。

是否需要修复：需要。

建议：

1. 在 Desktop 本地网关中阻断 `/api/agents`、`/api/plugins`、`/api/pluginServer` 和 `/api/mobileLink` 全部未批准路径。
2. 对 `/api/desktop/update` 明确返回内测版禁用，或以网关阻断，形成双层失败关闭。
3. 只保留当前已批准的本机 Agent、模型目录和静态 Kling 媒体路由。
4. 修复后重新审计完整 router 表，确认默认路径不再把网络能力视为普通应用路径。

### P1-1：上传/下载使用独立策略，未统一 Endpoint Host 策略

涉及：

- `/api/workspaces/clone`
- `/api/workspaces/files/importImage`
- `workspace/download.ts`

是否需要修复：需要负责人决定统一方式或批准该独立策略。当前不能声称“所有可配置 Endpoint 均经过统一 Host 策略”。

### P1-2：系统代理存在，但应用未配置代理时仍走直连

当前系统代理为 `127.0.0.1:10809`，应用网络设置为空。应用配置代理后的失败关闭已验证，但未把系统代理存在等同于应用代理。

是否需要修复：由负责人决定。若验收要求系统代理启用时也必须失败关闭，应在网络初始化中检测该状态并拒绝外网模型请求。

### P1-3：Kling 产品轮询不满足真实验收额度

产品 `pollTask()` 每 3 秒查询，最长 45 分钟，不是最多 3 次。真实 Video 验收必须使用独立受控通道，且仍需单独授权。

## 11. 真实模型调用授权

真实模型调用授权状态：

```text
NOT_AUTHORIZED
```

| 项目 | 上限 | 实际 |
| --- | ---: | ---: |
| 真实 Chat 模型 | 1 | 0 |
| Chat 计费请求 | 1 | 0 |
| 真实 Video 模型 | 1 | 0 |
| Video 创建任务 | 1 | 0 |
| Video 状态查询 | 3 | 0 |
| 实际费用 | 未授权预算 | 0 元 |

未访问真实供应商域名，未发送真实供应商请求，未创建真实任务，未自动重试，未切换模型。

## 12. 未验证安全属性

- 独立普通标准用户账户下的实际 Desktop 启动和模型目录访问。
- 其他真实普通用户对正式目录、主库、WAL、SHM 的无写权限实机拒绝证明。
- 正式 DPAPI 凭据在 Agent Runtime 正常业务路径中的实际读取。
- 当前安装在普通用户、干净机、安装/升级/卸载和 Defender/SmartScreen 下的行为。
- 修复后的本地网关全量 allowlist 行为。
- 系统代理启用但应用未配置代理时的外网请求失败关闭策略。
- 真实供应商鉴权、协议响应、用量、费用和错误处理。

## 13. 结论

正式用户下的 ACL 结构、DACL 保护、对象 Owner、WAL/SHM ACL、DPAPI 合成加密和正式凭据索引状态均符合本轮可验证要求。正式 SQLite 完整且未在检查期间发生内容变化。

但当前安装制品不能加载正式 V2 Chat Catalog，且当前源码本地网关仍存在未统一 Host 策略的可达网络/动态面。因此本轮不能进入真实模型调用准备，也不能判定安全门禁通过。

最终状态：

```text
SECURITY_REMEDIATION_REQUIRED
```

本轮到此停止，等待负责人审阅和后续修复授权。
