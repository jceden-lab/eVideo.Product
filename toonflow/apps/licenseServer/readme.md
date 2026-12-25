# eVideo 中央授权服务（licenseServer）

独立的轻量授权服务进程，负责 eVideo V2.0 用户体系的账号、租户、授权与设备状态权威判断。它不属于 Desktop，也不属于 Local Server，不被 `electrobun.config.ts`、`apps/desktop/scripts/*`、`apps/server` 或任何安装包脚本引用；`toonflow/` 的其他代码不导入本目录。

技术栈沿用仓库现有选择：Bun + TypeScript ESM + Express 5 + Zod 4 + Drizzle ORM（`drizzle-orm/bun-sqlite`）+ `bun:sqlite`；密码哈希使用 Bun 内置 Argon2id（`Bun.password`）。

## 目录结构

```text
apps/licenseServer/
  src/
    index.ts            独立服务启动入口（监听 + 优雅退出）
    migrate.ts          数据库初始化/迁移入口
    app.ts              createLicenseApp({ config, database }) 装配
    config.ts           环境变量解析与校验、账号/密码/设备输入 Schema
    db/schema.ts        Drizzle 表定义
    db/migrate.ts       版本化迁移（licenseSchemaMigration 表）
    db/client.ts        打开 SQLite（WAL、外键、busy_timeout）并执行迁移
    lib/                错误类型、响应封装、令牌、密码、校验、Bearer 读取、登录限流
    services/           授权状态、登录/刷新/登出、设备槽位、管理员操作、审计
    routes/             auth / devices / admin 路由
```

## 配置（全部来自环境变量，不落仓库）

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `EV_LICENSE_ENVIRONMENT` | `production` | `production` 或 `internal-test`。`internal-test` 强制回环 `127.0.0.1:8092` 与独立数据目录约束 |
| `EV_LICENSE_HOST` | `127.0.0.1` | 监听地址。默认只监听回环，开发与隔离测试不会意外暴露公网 |
| `EV_LICENSE_PORT` | `8092` | 监听端口 |
| `EV_LICENSE_DATA_DIR` | `<apps/licenseServer>/data` | SQLite 数据目录。生产必须指向仓库外的运维目录；不得指向用户 `%LOCALAPPDATA%` 受保护目录 |
| `EV_LICENSE_ADMIN_TOKEN` | 无（必填） | 管理员接口 Bearer 凭据，至少 32 个字符；只从环境变量读取，不写入仓库、数据库或日志 |
| `EV_LICENSE_TLS_CERT_FILE` | 无 | 可选：内置 HTTPS 证书（PEM）绝对路径。必须与 `EV_LICENSE_TLS_KEY_FILE` 同时提供；须为仓库外普通文件，拒绝目录/符号链接/目录联接/超限；错误信息不回显路径 |
| `EV_LICENSE_TLS_KEY_FILE` | 无 | 可选：内置 HTTPS 私钥（PEM）绝对路径。要求同上，且不得与证书同一文件 |
| `EV_LICENSE_ACCESS_TTL_SECONDS` | `900` | Access Token 有效期（15 分钟） |
| `EV_LICENSE_REFRESH_TTL_SECONDS` | `2592000` | Refresh Token 滑动有效期（30 天，每次刷新重新计时，不超过会话上限） |
| `EV_LICENSE_SESSION_MAX_SECONDS` | `7776000` | 会话绝对上限（90 天，从登录起算，到期必须重新登录） |
| `EV_LICENSE_LOGIN_MAX_FAILURES` | `5` | 同一账号连续登录失败上限 |
| `EV_LICENSE_LOGIN_LOCK_SECONDS` | `900` | 达到上限后账号锁定时长（15 分钟） |
| `EV_LICENSE_LOGIN_RATE_LIMIT` | `120` | 同一来源 IP 在窗口内的登录请求上限（0 关闭） |
| `EV_LICENSE_LOGIN_RATE_WINDOW_SECONDS` | `600` | 登录限流窗口 |

## 运行

```powershell
# 使用锁定版本 bun 1.4.4
bun run --cwd apps/licenseServer migrate   # 只做数据库初始化/迁移（不需要管理凭据）
$env:EV_LICENSE_DATA_DIR = "C:\<仓库外的隔离目录>"
$env:EV_LICENSE_ADMIN_TOKEN = "<至少 32 字符的随机凭据>"
bun run --cwd apps/licenseServer start
bun run --cwd apps/licenseServer typecheck
bun run --cwd apps/licenseServer build     # 输出 build/index.js（已 gitignore）
```

数据目录里是 `license.sqlite`（WAL 模式，另有 `-wal` / `-shm` 运行期文件），已被 `toonflow/apps/licenseServer/.gitignore` 与根 `.gitignore` 的 `*.sqlite*` 规则忽略。

### Windows ACL 与高版本保护

- 启动、迁移及测试打开数据库前会调用 `icacls` 收紧数据目录：只允许当前服务进程账号、`SYSTEM`、`Administrators` 完全控制；移除继承 ACE 与常见宽泛主体，并让既有 SQLite/WAL/SHM 继承受保护 DACL。失败即拒绝启动。部署时应使用专用服务账号运行本进程，管理员仅用于运维恢复。
- 服务当前没有文件日志目录，日志只写 stdout/stderr；若未来增加文件日志，须按同一服务账号边界单独收紧。
- 检查命令（仅对隔离/部署数据目录显式执行）：

```powershell
bun verification/checkLicenseDataAcl.ts --dir "<EV_LICENSE_DATA_DIR>"
```

- `licenseSchemaMigration` 的最高版本高于当前代码支持版本时，服务在任何迁移/写入前以 `LICENSE_DATABASE_VERSION_TOO_NEW` 拒绝启动，不自动降级。升级前仍应备份；该保护不替代备份策略。

### 内部测试实例（U5-L1）

- 显式设置 `EV_LICENSE_ENVIRONMENT=internal-test` 时，服务只允许监听 `127.0.0.1:8092`，并要求 `EV_LICENSE_DATA_DIR` 为仓库外、eVideo 用户数据目录外的绝对路径；不满足即拒绝启动。
- 生命周期脚本：`deploy/internal-test/Manage-InternalTestLicenseServer.ps1`（Start/Stop/Restart/Status/Health），使用锁定 Bun 版本并校验实际版本；管理员凭据从隐藏输入或当前进程环境读取，不写入脚本、PID 文件或日志。
- 证书检查：`deploy/internal-test/Test-InternalTestCertificate.ps1`、`Test-InternalTestTlsEndpoint.ps1`；本轮只提供脚本，不生成证书或私钥。
- Windows 防火墙：`deploy/internal-test/Add/Get/Remove-InternalTestFirewallRule.ps1`；只允许指定 RFC1918 窄网段访问指定 LAN HTTPS 端口，不开放 8092，不修改其他规则。
- 负责人必须提供的参数模板：`deploy/internal-test/owner-inputs.template.json`。完整操作与验收清单见 `docs/eVideoV2U5L1InternalTestLicenseOperations.md`。

### 内置 HTTPS（U5-L3A / D-RR-23，可选）

- 未配置 `EV_LICENSE_TLS_CERT_FILE` / `EV_LICENSE_TLS_KEY_FILE` 时行为与改造前完全一致（`node:http` 监听）。
- 两个变量**同时提供**时启用内置 HTTPS：`node:https.createServer({ cert, key, minVersion: "TLSv1.2" }, app)`，复用同一 Express 应用（路由、Bearer 认证、登录限流、设备激活、错误处理不变）；`trust proxy` 保持未设置，`request.ip` 仍是真实 TCP 对端。
- `internal-test` 启用 TLS 后只允许监听 `127.0.0.1` 或 **RFC1918 私网 IPv4 字面量**，端口 `1024–65535` 且**不得为 8092**；仍拒绝 `0.0.0.0`、`::`、公网地址、链路本地/CGNAT 地址与域名。**未配置 TLS 时不允许任何明文 LAN 监听。**
- 启动日志只显示协议与「内置 HTTPS 已启用（最低 TLS 1.2）」，**不输出**证书/私钥路径或内容；证书/私钥读取失败即 fail-closed。
- 管理路由 `/api/license/admin/*` 仅允许**负责人本机**访问：服务端按真实 TCP 对端（`request.socket.remoteAddress`，含 IPv4 / IPv6 / IPv4-mapped IPv6 规范化）判定，回环地址或本机接口/监听地址放行，其余来源一律 `404 NOT_FOUND`（不信任 `X-Forwarded-For` / `Forwarded`）；通过来源校验后仍要求管理员 `Authorization: Bearer`。
- 生命周期脚本 `deploy/internal-test/Manage-InternalTestLicenseServer.ps1` 支持 `-ListenAddress`、`-ListenPort`、`-CertificatePath`、`-PrivateKeyPath`（四者同时提供才进入 TLS 模式；`-TrustedRootCertificatePath` 仅用于 HTTPS 健康探针校验）；`Status`/`Health` 输出 `mode`、`tls`、`listenAddress`、`listenPort` 与 `listenerMatchesExpected`。
- 内测证书来源与测试机信任方式（`D-RR-24`）尚未定案：本仓库不生成证书或 CA、不安装根证书、不改客户端 TLS 校验；验证步骤见 `docs/eVideoV2ReleaseReadinessInventory.md` §19.5 / §20.9。
### 反向代理边界（D-16A / U5-L1）

Express 未设置 `trust proxy`，登录限流继续使用真实 TCP 对端，不信任客户端 `X-Forwarded-For` / `X-Real-IP`；默认仍为 120 次/600 秒。正式部署若在反向代理后，必须由反代按真实 TCP 连接来源覆盖 `/api/license/auth/login`。未经单独批准和有效性证明，不得把 `EV_LICENSE_LOGIN_RATE_LIMIT` 设为 0。

U5-L1 内部测试模板 `deploy/nginxRateLimit.txt` 已收紧为严格白名单：只监听指定 LAN IP 的 HTTPS 端口，只代理 `/api/license/auth/{login,verify,refresh,logout}` 与 `/api/license/devices[/revoke]` 六个客户端路径+方法，默认 404；不代理管理 API 或 health，不配置 `real_ip_header`，清空转发头，并按 `$binary_remote_addr` 限流。该模板**未在真实 nginx 环境验证**，不得作为部署完成证据。

## API 契约（摘要）

统一响应体：成功 `{ code: 200, data, message }`；失败 `{ code: <HTTP 状态码>, errorCode: "<稳定错误码>", data, message }`。全部响应带 `Cache-Control: no-store`，关闭 `x-powered-by` 与 `etag`，不开放 CORS。

客户端接口（`/api/license/auth`、`/api/license/devices`）：

| 方法与路径 | 鉴权 | 说明 |
| --- | --- | --- |
| `POST /api/license/auth/login` | 无 | 账号密码 + `deviceKey` 登录；登录即占用设备槽位，返回 Access/Refresh Token 与授权状态 |
| `GET /api/license/auth/verify` | `Authorization: Bearer <accessToken>` | 验证 Access Token 并返回当前授权状态（用户/租户/授权/设备/会话） |
| `POST /api/license/auth/refresh` | body `refreshToken` | 轮换 Refresh Token 并签发新的 Access Token |
| `POST /api/license/auth/logout` | body `refreshToken` | 撤销会话及其 Access Token（幂等） |
| `GET /api/license/devices` | Access Token | 列出当前账号的设备（含已撤销）与 `activeCount` / `maxDevices` |
| `POST /api/license/devices/revoke` | Access Token | 撤销本人账号下的设备（body `deviceId`） |
| `GET /api/license/health` | 无 | 健康检查 |

管理员接口（`/api/license/admin`，`Authorization: Bearer <EV_LICENSE_ADMIN_TOKEN>`，普通用户令牌一律 401 `ADMIN_UNAUTHORIZED`）：

| 方法与路径 | 说明 |
| --- | --- |
| `POST /api/license/admin/tenants` | 创建租户 `{ name }` |
| `POST /api/license/admin/tenants/disable` / `enable` | 禁用/启用租户 `{ tenantId }` |
| `POST /api/license/admin/users` | 创建账号 `{ tenantId, userName, password, entitlementExpiresAt }`（同时创建固定到期日授权） |
| `POST /api/license/admin/users/disable` / `enable` | 禁用/启用账号 `{ userId }` |
| `POST /api/license/admin/users/extend` | 手动延期授权 `{ userId, expiresAt }`（只能晚于当前到期时间） |
| `GET /api/license/admin/users/devices?userId=` | 查看账号设备 |
| `POST /api/license/admin/devices/revoke` | 撤销设备 `{ deviceId }` |

错误码：`INVALID_REQUEST`、`INVALID_CREDENTIALS`、`ACCOUNT_LOCKED`、`TOO_MANY_REQUESTS`、`ACCESS_TOKEN_MISSING`、`ACCESS_TOKEN_INVALID`、`ACCESS_TOKEN_EXPIRED`、`SESSION_REVOKED`、`SESSION_EXPIRED`、`REFRESH_TOKEN_INVALID`、`REFRESH_TOKEN_EXPIRED`、`REFRESH_TOKEN_REUSED`、`USER_DISABLED`、`TENANT_DISABLED`、`ENTITLEMENT_EXPIRED`、`DEVICE_LIMIT_REACHED`、`DEVICE_REVOKED`、`DEVICE_NOT_FOUND`、`ADMIN_UNAUTHORIZED`、`TENANT_NOT_FOUND`、`USER_NOT_FOUND`、`USER_NAME_TAKEN`、`INVALID_EXTENSION`、`NOT_FOUND`、`INTERNAL_ERROR`。

## 关键语义

- 一个用户只属于一个租户（`licenseUser.tenantId` 单列外键，无关联表）；一个租户可有多个账号；不开放自主注册，账号由管理员创建；账号名全局唯一（NFKC + 小写查询键）。
- 设备上限按账号计算（产品决策固定 2 台，不随配置变化）：`licenseDevice.slot ∈ {1, 2}`，唯一索引 `(userId, slot)` 兜底，占位在单个 IMMEDIATE 事务内完成；设备撤销时 `slot` 置空释放槽位，重新激活仍受两台上限约束。
- 登录即激活设备：`deviceKey` 相同视为同一台设备，重复登录不占新槽位，并替换该设备上的旧会话；被撤销设备重新登录即重新激活。
- 授权到期是固定时间戳（`licenseEntitlement.expiresAt`），只能由管理员手动延期。
- 用户禁用、租户禁用、设备撤销、授权到期都在“下一次验证/刷新/登录”时立即生效（服务端权威判断），不主动推送、不设离线宽限期。
- Refresh Token 服务端只存 SHA-256 哈希；每次刷新轮换，旧刷新令牌再次出现即判定复用并撤销整个会话。Access Token 同样只存哈希。
- 登录失败按账号计数锁定，并叠加按来源 IP 的固定窗口限流；未知账号也执行一次 Argon2id 校验，避免通过耗时枚举账号。
- 管理员关键操作（创建租户/账号、禁用/启用、延期、撤销设备）写入 `licenseAuditLog`，只记标识与状态，不记密码或令牌。

## 验证

自动化测试位于根目录 `verification/licenseService.test.ts`（不在产品目录内新增测试），运行方式：

U5-L3A 内置 HTTPS 与生命周期扩展另有：`verification/licenseBuiltInHttps.test.ts`、`verification/licenseLifecycleTls.test.ts`（均使用系统临时目录、一次性测试证书与回环端口）。

```powershell
bun test --tsconfig toonflow/apps/licenseServer/tsconfig.json verification/licenseService.test.ts
bun verification/licenseServiceSmoke.ts
```

第一条运行 23 项自动化用例（数据模型、认证、设备并发、令牌、隔离与安全）；第二条在系统临时目录以独立子进程启动真实服务并做回环 API 冒烟验证。
