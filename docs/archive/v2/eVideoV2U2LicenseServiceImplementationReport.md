# EVIDEO-V2-U2-CENTRAL-LICENSE-SERVICE 实施报告

日期：2026-12-22

最终状态：`EVIDEO_V2_U2_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

性质：按负责人已批准的用户体系决策实施 eVideo V2.0 用户体系 U2「轻量中央授权服务」及其自动化验证。本轮只交付中央授权服务与验证，不实施 U3 Desktop 登录接入、不实施 U4 Local Server 全入口授权保护、不做正式公网部署。完成后停止，等待负责人审阅，不自动开始 U3。

---

## 1. 最终状态

`EVIDEO_V2_U2_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

- 已交付：账号、租户、授权（固定到期日）、设备、Refresh 会话、Access Token、管理员审计的数据模型；登录 / 验证 / 刷新 / 登出 / 设备列表 / 设备撤销 API；管理员创建账号、禁用/启用账号、禁用/启用租户、延期授权、设备查看与撤销；独立的服务进程入口、配置、SQLite 初始化与版本化迁移；服务端自动化测试（23 用例）与隔离启动冒烟（17 步）。
- 未交付（明确不在 U2）：Desktop 登录 UI 与授权状态接入、DPAPI 凭据保护、Local Server 全入口授权保护、Agent Tool/后台任务/FFmpeg/剪辑/插件入口保护、`pluginServer` 监听改造、正式公网部署与域名证书、复杂管理后台、自主注册/支付/SSO/RBAC、任何 R2 真实模型安全策略变更。
- 未执行：commit、push、打包、安装、公网部署、真实模型调用。

---

## 2. Git 基线与工作区变化

| 项目 | 开工时 | 收尾时 |
| --- | --- | --- |
| 分支 | `V1.0.0.0_dev` | `V1.0.0.0_dev` |
| HEAD | `aeab5405adaf485846fe57a980b515734db00d8e` | 未变 |
| 远端关系 | `origin/V1.0.0.0_dev`，ahead 9 / behind 0 | 未变（未 push） |
| 已暂存 | 0 | 0 |
| stash | 0 | 0 |
| 工作区（目录折叠） | 50 个已跟踪修改 + 19 个未跟踪条目（R1–R3 及前序成果） | 52 个已跟踪修改 + 23 个未跟踪条目 |
| 本轮新增修改的已跟踪文件 | — | `toonflow/bun.lock`（+20 行）、`verification/README.md`（+9 行） |
| 本轮新增文件 | — | `toonflow/apps/licenseServer/`（26 个待入库文件）、`verification/licenseService.test.ts`、`verification/licenseServiceSmoke.ts`、`verification/evidence/v2-u2-license-service-20261222/`、本报告 |

基线保护：

- 未执行 `git reset / clean / restore / checkout / rebase / merge / commit / push`。
- 前序 R1–R3 的 50 个已修改文件与 19 个未跟踪条目全部保持原样，未被清理、覆盖、回滚或暂存；`packages/multiTenant/*`、`apps/server`、`apps/desktop`、`apps/web`、`packages/modelCatalog` 均未修改。
- 只读调查未发现其他开发者或 Agent 正在修改 U2 关键文件；新增目录 `toonflow/apps/licenseServer/` 在开工前不存在。
- 未修改旧 Alpha 目录（根 `apps/`、`services/`、`scripts/`、`tests/`）与任何安装包/发布产物。

**共享文件偏离登记（`toonflow/bun.lock`）**：新增 `apps/licenseServer` 工作区成员必须让锁文件登记该成员，否则 `bun install --frozen-lockfile` 与包依赖解析不成立。

- 目的：让独立授权服务工作区包解析 Express/Zod/Drizzle 等已锁定依赖，并纳入根 `typecheck`（`--filter '@toonflow/*'`）。
- 路径：`toonflow/bun.lock`，仅 +20 行、0 删除（`apps/licenseServer` 工作区条目、`@toonflow/licenseServer` 解析项、`@types/bun` 嵌套解析项）。
- 版本：未引入新外部包；`express ^5.2.1`、`zod ^4.6.2`、`drizzle-orm ^0.45.4`、`@types/express ^5.0.6`、`typescript ^7.0.2` 均为锁内已有解析；`@types/bun` 解析为 1.4.4（与锁内其他工作区一致）。
- 复核：`git diff -- toonflow/bun.lock` 可逐行复核；由 bun 1.4.4 `bun install --prefer-offline --ignore-scripts` 生成，其余 1100 个安装未变化。
- 退路：删除 `toonflow/apps/licenseServer/` 后，将 `toonflow/bun.lock` 恢复为开工前版本（开工前 SHA-256 `8F770043420B3C8B206001540BE03067FDB4A64D49913A202785BF6BC7CED62E`；备份仅存于会话临时目录，未入仓库），回退由负责人决定。

---

## 3. U2 架构和服务进程落点

**落点**：`toonflow/apps/licenseServer/`，包名 `@toonflow/licenseServer`，与上游 `apps/updateServer` 同构的独立 workspace 应用。

理由：

- 落实 U1 结论（`docs/eVideoV2ImplementationPlan.md` 第 884 行）：不复用现有 `apps/server` 承载授权服务（会把 242 个本机信任路由暴露到公网），采用独立轻量中央授权服务；第 942–949 行要求独立进程、Express/Zod/Drizzle/SQLite、不改造 `packages/multiTenant/*`。
- 已核实 `electrobun.config.ts` 的 `build.copy` 是显式白名单，`apps/desktop/scripts/*`、`apps/server/scripts/*`、`installer.nsi` 均为硬编码路径，无 `apps/*` 目录扫描；新增 `apps/licenseServer` 不会被桌面构建、Electrobun 打包或 NSIS 安装包包含。
- 授权服务不导入 `apps/server`、`packages/multiTenant/*`、`packages/modelCatalog/*` 或 `verification/`；只依赖 `@toonflow/file`（目录/权限工具）、`express`、`zod`、`drizzle-orm` 与 Bun 内置 `bun:sqlite`、`Bun.password`、`node:crypto`。

进程结构：

```text
toonflow/apps/licenseServer/
  package.json / tsconfig.json / .gitignore / readme.md
  src/index.ts          独立启动入口：读环境变量 → 打开 SQLite 并迁移 → 监听 host:port → SIGINT/SIGTERM 优雅退出
  src/migrate.ts        数据库初始化/迁移 CLI（不需要管理凭据）
  src/app.ts            createLicenseApp({ config, database })：中间件、路由装配、404 与统一错误处理
  src/config.ts         环境变量 Schema（Zod）、账号/密码/设备输入 Schema、maxDevicesPerAccount=2
  src/db/               schema.ts（Drizzle 表）、migrate.ts（版本化迁移）、client.ts（WAL/外键/busy_timeout + 迁移）
  src/lib/              licenseError.ts、response.ts、tokens.ts、passwords.ts、validation.ts、requestAuth.ts、rateLimit.ts
  src/services/         authorization.ts（登录/验证/刷新/登出/授权状态）、deviceSlots.ts（设备槽位）、admin.ts、auditLog.ts、context.ts
  src/routes/           auth.ts、devices.ts、admin.ts
```

配置（全部来自环境变量，不硬编码、不入仓库）：

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `EV_LICENSE_HOST` | `127.0.0.1` | 默认只监听回环，开发与隔离测试不会意外暴露公网；正式部署时由运维显式改绑定并放在 HTTPS 反向代理后 |
| `EV_LICENSE_PORT` | `8092` | 监听端口 |
| `EV_LICENSE_DATA_DIR` | `<apps/licenseServer>/data` | SQLite 数据目录；生产必须指向仓库外运维目录；不得指向用户 `%LOCALAPPDATA%` 受保护目录 |
| `EV_LICENSE_ADMIN_TOKEN` | 无（必填，≥32 字符） | 管理员接口 Bearer 凭据；只从环境变量读取，不入仓库、不入库、不进日志 |
| `EV_LICENSE_ACCESS_TTL_SECONDS` | `900` | Access Token 有效期 |
| `EV_LICENSE_REFRESH_TTL_SECONDS` | `2592000` | Refresh Token 滑动有效期（30 天） |
| `EV_LICENSE_SESSION_MAX_SECONDS` | `7776000` | 会话绝对上限（90 天） |
| `EV_LICENSE_LOGIN_MAX_FAILURES` / `EV_LICENSE_LOGIN_LOCK_SECONDS` | `5` / `900` | 账号失败锁定 |
| `EV_LICENSE_LOGIN_RATE_LIMIT` / `EV_LICENSE_LOGIN_RATE_WINDOW_SECONDS` | `120` / `600` | 按来源 IP 的登录固定窗口限流（0 关闭） |

---

## 4. 数据模型和迁移说明

SQLite（`bun:sqlite` + `drizzle-orm/bun-sqlite`，WAL、`foreign_keys=ON`、`busy_timeout=5000`），数据库文件 `<dataDir>/license.sqlite`。表（Drizzle 定义 `src/db/schema.ts`，DDL `src/db/migrate.ts`）：

| 表 | 关键字段 | 约束与说明 |
| --- | --- | --- |
| `licenseTenant` | `id`、`name`、`status`(active/disabled)、`createdAt`、`updatedAt`、`disabledAt` | 租户禁用状态由服务端权威判断 |
| `licenseUser` | `id`、`tenantId`、`userName`、`userNameKey`(UNIQUE)、`passwordHash`、`status`、`failedAttempts`、`lockedUntil`、`createdAt`、`updatedAt`、`disabledAt`、`lastLoginAt` | **`tenantId` 单列外键**：一个用户只属于一个租户；一个租户可有多个用户；`userNameKey` 为 NFKC 小写查询键，账号名全局唯一（登录无需选择租户）；`passwordHash` 为 Argon2id PHC 串 |
| `licenseEntitlement` | `userId`(PK, FK)、`expiresAt`、`createdAt`、`updatedAt` | 每账号一条授权记录，固定到期日（毫秒时间戳），只能管理员手动延期 |
| `licenseDevice` | `id`、`userId`(FK)、`deviceKey`、`name`、`platform`、`slot`、`status`(active/revoked)、`activatedAt`、`lastSeenAt`、`revokedAt` | `UNIQUE(userId, deviceKey)`；**`UNIQUE(userId, slot)`（slot ∈ {1,2}，撤销后置 NULL）**；设备额度按 `userId`（账号）计，不按租户计 |
| `licenseSession` | `id`、`userId`、`deviceId`、`refreshTokenHash`(UNIQUE)、`previousRefreshTokenHash`、`refreshExpiresAt`、`expiresAt`、`createdAt`、`lastRefreshedAt`、`revokedAt`、`revokedReason` | 只存 Refresh Token 的 SHA-256 哈希；`previousRefreshTokenHash` 用于复用检测 |
| `licenseAccessToken` | `tokenHash`(PK)、`sessionId`(FK)、`userId`、`deviceId`、`expiresAt`、`createdAt`、`revokedAt` | 只存 Access Token 的 SHA-256 哈希；按会话/设备可整体撤销 |
| `licenseAuditLog` | `id`、`actorType`(admin/user/system)、`actorId`、`action`、`targetType`、`targetId`、`detail`(JSON 文本)、`createdAt` | 管理员与关键用户操作审计；`detail` 只含标识与状态，不含密码/令牌/哈希；无对外 HTTP 查询入口 |
| `licenseSchemaMigration` | `version`(PK)、`name`、`appliedAt` | 版本化迁移记录表 |

迁移机制：

- `licenseMigrations` 为有序迁移数组（当前 version 1 `initialLicenseSchema`：7 张业务表 + 索引）。
- `runLicenseMigrations(client)`：先确保 `licenseSchemaMigration` 存在 → 读取已应用版本 → 对未应用迁移在单个 IMMEDIATE 事务内执行 DDL 并写入版本行 → 返回本次新应用版本列表。可重复执行（第二次返回 `[]`，版本仍为 `[1]`）。
- 启动入口 `src/index.ts` 自动迁移；`bun run --cwd apps/licenseServer migrate` 可单独初始化/迁移（不需要管理凭据）。
- 数据文件权限尽力收紧为 0700 目录 / 0600 文件并拒绝符号链接目录；`toonflow/apps/licenseServer/.gitignore` 忽略 `node_modules/`、`build/`、`data/`、`.env*`，根 `.gitignore` 的 `*.sqlite*` 兜底。

---

## 5. API 契约与错误码

统一响应：成功 `{ code: 200, data, message }`；失败 `{ code: <HTTP 状态码>, errorCode: "<稳定错误码>", data, message }`。全部响应 `Cache-Control: no-store`、`X-Content-Type-Options: nosniff`，关闭 `x-powered-by`/`etag`，不开放 CORS，JSON 请求体上限 16kb，未知路由返回 404 `NOT_FOUND`。

### 5.1 客户端接口

| 方法与路径 | 鉴权 | 输入 Schema | 输出 `data` |
| --- | --- | --- | --- |
| `POST /api/license/auth/login` | 无 | `{ userName: string(trim/NFKC 1..64, 无空白控制字符), password: string(8..128), deviceKey: string(1..128 可见 ASCII), deviceName?: string(≤64), platform?: string(≤32) }` | `{ accessToken, accessTokenExpiresAt, refreshToken, refreshTokenExpiresAt, sessionExpiresAt, status }` |
| `GET /api/license/auth/verify` | `Authorization: Bearer <accessToken>` | — | `{ status, accessTokenExpiresAt }`（同时承担 Access Token 验证与当前授权状态查询） |
| `POST /api/license/auth/refresh` | body `refreshToken` | `{ refreshToken: string(1..256) }` | 同 login 的令牌与 `status`（轮换后的新 Refresh Token + 新 Access Token） |
| `POST /api/license/auth/logout` | body `refreshToken` | `{ refreshToken: string(1..256) }` | `{ loggedOut: boolean }`（幂等，不存在的令牌也返回 200） |
| `GET /api/license/devices` | Bearer Access Token | — | `{ devices: [{ id, deviceKey, name, platform, slot, status, activatedAt, lastSeenAt, revokedAt, current }], activeCount, maxDevices: 2 }` |
| `POST /api/license/devices/revoke` | Bearer Access Token | `{ deviceId: string(1..64) }` | `{ device }`；只能撤销本账号设备，否则 404 `DEVICE_NOT_FOUND` |
| `GET /api/license/health` | 无 | — | `{ status: "ok" }` |

`status` 结构：`{ authorized: true, user: { id, userName, status }, tenant: { id, name }, entitlement: { expiresAt }, device: { id, deviceKey, name, platform, slot, activatedAt }, session: { expiresAt } }`。

### 5.2 管理员接口（`/api/license/admin`，`Authorization: Bearer <EV_LICENSE_ADMIN_TOKEN>`，普通用户令牌一律 401）

| 方法与路径 | 输入 | 输出 `data` |
| --- | --- | --- |
| `POST /tenants` | `{ name: string(1..128) }` | `{ tenant }` |
| `POST /tenants/disable` / `POST /tenants/enable` | `{ tenantId }` | `{ tenant }`（幂等） |
| `POST /users` | `{ tenantId, userName, password, entitlementExpiresAt: 正整数毫秒时间戳(必须晚于当前) }` | `{ user, entitlement }`（单事务创建账号与固定到期日授权） |
| `POST /users/disable` / `POST /users/enable` | `{ userId }` | `{ user }`（幂等） |
| `POST /users/extend` | `{ userId, expiresAt }`（必须晚于当前到期时间且在未来） | `{ entitlement }` |
| `GET /users/devices?userId=` | query `{ userId }` | `{ devices, activeCount, maxDevices }` |
| `POST /devices/revoke` | `{ deviceId }` | `{ device }` |

### 5.3 错误码

| errorCode | HTTP | 含义 |
| --- | --- | --- |
| `INVALID_REQUEST` | 400 / 413 | 输入校验失败（`data` 为 `{ path, message }[]`）、非法 JSON、请求体过大 |
| `INVALID_CREDENTIALS` | 401 | 账号或密码错误（未知账号同码同文案） |
| `ACCOUNT_LOCKED` | 429 | 连续失败触发锁定（`data.retryAfterSeconds`） |
| `TOO_MANY_REQUESTS` | 429 | 来源 IP 登录限流（`data.retryAfterSeconds`） |
| `ACCESS_TOKEN_MISSING` / `ACCESS_TOKEN_INVALID` / `ACCESS_TOKEN_EXPIRED` | 401 | 缺少 / 无效或被撤销 / 过期 |
| `SESSION_REVOKED` / `SESSION_EXPIRED` | 401 | 会话被撤销（登出、复用检测、被同设备新登录替换）/ 会话绝对上限到期 |
| `REFRESH_TOKEN_INVALID` / `REFRESH_TOKEN_EXPIRED` / `REFRESH_TOKEN_REUSED` | 401 | 刷新令牌无效 / 过期 / 旧令牌复用（会话被整体撤销） |
| `USER_DISABLED` | 403 | 账号被禁用（下一次验证/刷新/登录即生效） |
| `TENANT_DISABLED` | 403 | 所属租户被禁用 |
| `ENTITLEMENT_EXPIRED` | 403 | 授权到期（或缺少授权记录） |
| `DEVICE_LIMIT_REACHED` | 403 | 该账号已激活两台设备，第三台/无空槽位的重新激活被拒 |
| `DEVICE_REVOKED` | 403 | 当前设备已被撤销 |
| `DEVICE_NOT_FOUND` | 404 | 设备不存在或不属于当前账号 |
| `ADMIN_UNAUTHORIZED` | 401 | 缺少/错误的管理凭据（含普通用户令牌） |
| `TENANT_NOT_FOUND` / `USER_NOT_FOUND` | 404 | 管理操作目标不存在 |
| `USER_NAME_TAKEN` | 409 | 账号名重复（大小写/全半角归一后） |
| `INVALID_EXTENSION` | 400 | 延期目标时间不在未来或不晚于当前到期时间 |
| `NOT_FOUND` | 404 | 未知路由 |
| `INTERNAL_ERROR` | 500 | 内部错误（响应只给固定文案，日志只记录截断后的消息，不含请求体/令牌/数据库参数） |

### 5.4 语义约定

- **设备激活语义**：登录即激活/占用设备槽位。`deviceKey` 相同视为同一台设备（重复登录不占新槽位，并替换该设备上的旧会话与旧 Access Token）；`deviceKey` 首次出现即新设备；已撤销的 `deviceKey` 重新登录即重新激活，同样受两台上限约束（无空槽位 → `DEVICE_LIMIT_REACHED`）。
- **撤销生效语义**：设备撤销只把设备置为 revoked 并释放槽位（`slot=NULL`），该设备上的会话/令牌不单独删除，但下一次验证/刷新因设备已撤销被拒（`DEVICE_REVOKED`）；重新激活时登录事务会撤销该设备全部旧会话与旧令牌。登出与刷新令牌复用会立即撤销会话及其 Access Token。用户禁用/租户禁用不主动撤销会话，但下一次验证/刷新/登录立即被拒（`USER_DISABLED`/`TENANT_DISABLED`），重新启用后同一会话可恢复。
- **授权到期语义**：`licenseEntitlement.expiresAt <= now` 即到期，下一次验证/刷新/登录被拒（`ENTITLEMENT_EXPIRED`）；管理员 `users/extend` 延期后立即恢复，无需重新登录。
- **不提供离线宽限期**：服务端不签发任何可离线校验的凭据，每次验证都回源查库做权威判断。

---

## 6. Token 设计与安全保护

| 项目 | 设计 | 依据 |
| --- | --- | --- |
| Token 形态 | opaque 随机值：`evat_` + 32 字节 CSPRNG（base64url，43 字符）为 Access Token；`evrt_` + 32 字节 CSPRNG 为 Refresh Token | 负责人决策采用 opaque Token；256 bit 随机不可猜测 |
| 存储 | 数据库只存 SHA-256 十六进制哈希（`licenseAccessToken.tokenHash`、`licenseSession.refreshTokenHash` / `previousRefreshTokenHash`），不存明文 | 决策要求 Refresh Token 服务端哈希存储；测试验证库文件字节中不含明文令牌/密码 |
| Access Token TTL | 15 分钟（900s，可配） | 短时效 + 每次验证回源查库；即便令牌泄露窗口也有限；刷新周期由客户端在到期前调用 `/auth/refresh` |
| Refresh Token TTL | 30 天滑动（每次刷新重置，且不超过会话上限） | 兼顾可用性与被盗风险；离线/长期不联网将自然过期 |
| 会话绝对上限 | 90 天（自登录起算） | 限制 Refresh Token 被长期滥用的上限，到期强制重新登录 |
| 轮换 | 每次 `/auth/refresh` 生成新的 Refresh Token 与 Access Token；旧刷新令牌写入 `previousRefreshTokenHash`；旧刷新令牌再次出现即判定复用 → 撤销整个会话并返回 `REFRESH_TOKEN_REUSED` | 防刷新令牌重放；U1 推荐“Refresh Token 轮换与撤销” |
| 会话撤销 | `/auth/logout`、同设备重新登录（`replacedByLogin`）、刷新令牌复用（`refreshTokenReuse`）撤销会话并吊销其 Access Token | 满足“登出或会话撤销” |
| 密码哈希 | Bun 内置 `Bun.password.hash(password, { algorithm: "argon2id" })`（Argon2id，PHC 格式自描述参数与盐）；密码长度 8–128 | 与仓库现有账号实现一致；决策要求“Argon2id 等可靠算法，结合现有技术栈选型”；不新增第三方依赖 |
| 登录防暴力破解 | ① 按账号失败计数：连续失败达 5 次锁定 15 分钟（可配），锁定期内即使密码正确也返回 429；成功后清零；② 按来源 IP 固定窗口限流（默认 120 次 / 10 分钟，可配，0 关闭）；③ 未知账号也执行一次 Argon2id 校验并返回与错误密码相同的错误码与文案 | “基本防暴力破解保护”；沿用仓库现有账号锁定口径并补 IP 限流 |
| 管理员鉴权 | 环境变量提供 ≥32 字符随机凭据，`Authorization: Bearer`；以 SHA-256 摘要做 `timingSafeEqual` 常量时间比较；普通用户 Access Token 无法通过 | “管理入口必须身份验证和权限保护；管理员接口不得由普通用户调用” |
| 错误响应 | 固定错误码与文案；不回显密码、令牌、哈希、堆栈、SQL 参数；内部错误日志只记录截断消息 | 不泄露敏感信息 |
| 日志 | 服务不记录请求体、请求头、令牌；启动日志只打印监听地址与数据目录；测试覆盖“日志不含密码/令牌/管理凭据” | 敏感凭据不进日志 |
| 配置 | 全部来自环境变量，不硬编码密钥；`EV_LICENSE_ADMIN_TOKEN` 缺失或过短时拒绝启动 | 配置与密钥不入仓库 |
| 网络 | 默认监听 `127.0.0.1`；不开放 CORS；不信任 `x-forwarded-for`（不设置 trust proxy） | “开发与隔离测试环境不得意外暴露公网” |

---

## 7. 设备槽位和并发控制实现

- 上限常量 `maxDevicesPerAccount = 2`（`src/config.ts`，产品决策，不随配置变化）；槽位按 `userId`（账号）计算，**不是**按 `tenantId`。
- `licenseDevice.slot ∈ {1, 2}`（CHECK），有效设备必有槽位；撤销时 `slot = NULL` 释放槽位；唯一索引 `licenseDeviceUserSlot (userId, slot)` 使同一账号不可能出现两个占用同一槽位的有效设备（SQLite 唯一索引允许多个 NULL）。
- `activateDeviceSlot()`（`src/services/deviceSlots.ts`）：在 `client.transaction(...).immediate()`（`BEGIN IMMEDIATE`）中完成“查同 deviceKey 记录 → 统计已占槽位 → 取最小空闲槽位 → 复用/插入/重新激活”；若逻辑竞态或并发写入导致唯一索引冲突，`isUniqueConstraintError` 统一映射为 403 `DEVICE_LIMIT_REACHED`。**数据库约束是最终兜底，不依赖客户端或仅应用层判断。**
- 事务内同时完成设备占位；登录随后在同一请求内创建会话与令牌并替换该设备旧会话（独立事务），任一步失败不会留下半激活状态（占位成功后建会话失败的最坏结果是设备被激活但未登录，可由用户重新登录或管理员撤销）。
- 并发验证：6 个并发登录请求竞争 1 个空槽位 → 恰好 1 个 200、5 个 403 `DEVICE_LIMIT_REACHED`，库中有效设备恰为 2 且槽位为 [1,2]；另有直接向库写入重复 `(userId, slot)` 被唯一索引拒绝的用例。
- 账号间独立：同一租户下两个账号各自成功激活两台，第三台均被拒（库中每账号有效设备各 2 台）。

---

## 8. 管理员基本管理能力

第一版只提供受保护的简单管理接口（无管理后台 UI、无多管理员账号、无 RBAC）：

- 租户：创建、禁用、启用。
- 账号：创建（同时签发固定到期日授权）、禁用、启用、手动延期授权。
- 设备：按账号查看设备列表（含已撤销与槽位）、撤销设备。
- 审计：以上管理操作与设备激活/重新激活/撤销、登录、登出、会话撤销写入 `licenseAuditLog`（`actorType`、`actorId`、`action`、`targetType`、`targetId`、`detail`、`createdAt`），不记录密码或令牌；审计表没有对外 HTTP 入口。

---

## 9. 自动化测试结果

命令：`bun test --tsconfig toonflow/apps/licenseServer/tsconfig.json verification/licenseService.test.ts`（Bun 1.4.4，逐文件独立进程）。**23 pass / 0 fail**，证据 `verification/evidence/v2-u2-license-service-20261222/logs/test-licenseService.txt`。

| 验收要求 | 用例 |
| --- | --- |
| Tenant/User 关系正确 | 一个用户只属于一个租户，一个租户可以有多个账号 |
| 多账号租户正常工作、账号设备额度互相独立 | 同一租户下不同账号的设备额度互不影响 |
| 数据库迁移可重复执行或具备明确版本控制 | 数据库迁移：版本受控且可重复执行 |
| 正常登录成功 | 认证：正常登录成功，数据库只保存令牌哈希 |
| 错误密码拒绝 | 认证：错误密码与不存在的账号统一拒绝 |
| 禁用用户拒绝 / 禁用租户拒绝 / 授权到期拒绝 | 授权状态：用户禁用 / 租户禁用 / 授权到期（管理员手动延期后恢复） |
| 无效或过期 Token 拒绝 | 令牌：无效、伪造和过期的 Access Token 被拒绝，刷新后恢复 |
| Refresh Token 轮换与撤销正确 | 令牌：Refresh Token 轮换，旧令牌重复使用会撤销整个会话；令牌：登出撤销会话 |
| 管理员接口拒绝普通用户访问 | 管理员接口：拒绝匿名与普通用户令牌 |
| 两台设备上限、第三台拒绝 | 设备：第一台、第二台激活成功，第三台被拒 |
| 并发最后槽位竞争 | 设备：并发请求竞争最后一个设备槽位时最多一个成功 |
| 数据库约束兜底 | 设备：数据库唯一索引 (userId, slot) 独立兜底 |
| 设备撤销、重新激活、多账号额度独立 | 设备：撤销后下一次验证拒绝；被撤销设备重新激活仍受两台上限约束；同一租户不同账号额度互不影响 |
| 管理员设备管理、审计 | 管理员：按账号查看设备并撤销；关键操作写入审计记录 |
| 测试数据与真实数据隔离、数据库文件不进入 Git | 隔离：测试数据只写入系统临时目录，数据库文件被 Git 忽略 |
| 敏感凭据不进入日志 | 安全：日志输出不包含密码、令牌或管理凭据 |
| 服务仅按预期网络接口监听 | 部署：默认只监听回环地址，响应不带框架指纹且禁用缓存 |
| 未授权请求不能读取管理数据 | 管理员接口：拒绝匿名与普通用户令牌（含 404 审计无入口） |
| 不影响现有 R2 安全闸门 | 边界：授权服务源码不引用模型网关、multiTenant 或现有 Server；另回归 `controlledModelSafety` 11 pass |
| 登录失败防暴力破解 | 认证：连续失败触发账号锁定，锁定期内正确密码也被拒绝 |
| 输入校验与错误响应 | 输入校验：非法请求体返回 400 INVALID_REQUEST，错误响应不泄露内部细节 |

既有验证区测试逐文件回归（本轮改动后）：`controlledModelSafety` 11、`verificationTools` 4、`creativePlanV2` 20、`creativeRuns` 21、`klingVideo45` 8、`m0Migration` 6、`projectModel` 7、`r3MinimalIsolation` 12、`r3aProductIdentity` 15、`editing` 12、`editingC3` 4（首次运行 1 项进度轮询时序抖动失败，日志保留，单独复跑 4/4 通过）、node 策略测试 13，全部通过。未修改或删除任何既有测试。

---

## 10. 隔离环境启动和 API 验证结果

**独立进程冒烟**（`bun verification/licenseServiceSmoke.ts`，证据 `logs/smoke.txt`、`data/smoke-result.json`）：

- 在系统临时目录创建隔离数据目录，以独立子进程运行 `toonflow/apps/licenseServer/src/index.ts`（默认回环监听 + 随机端口 + 随机 32 字节管理凭据），未使用仓库内数据目录或正式用户数据。
- 17 步全部符合预期（exit 0）：health → 管理员创建租户/账号 → 设备 1、2 登录成功（slot 1、2）→ 设备 3 被拒 `DEVICE_LIMIT_REACHED` → verify 成功 → 管理员禁用用户 → verify `USER_DISABLED` → 启用后恢复 → 设备列表 → 撤销设备 → refresh 轮换 → 新令牌 verify 成功 → logout → 旧令牌 verify `ACCESS_TOKEN_INVALID`。
- 启动日志显示 `http://127.0.0.1:<port>` 与隔离数据目录；日志与数据库文件中不含明文管理凭据、密码、Access/Refresh Token；进程结束后临时目录已删除，无残留进程。

**工程验证**：`typecheck` pass（tsc --noEmit 退出码 0）；`build` pass（`bun build` → `build/index.js` 1.38MB，已 gitignore）；`evideoVerify doctor` exit 0（`bunMatchesLock=true`、`productVerificationImports=[]`）。

**数据目录**：默认 `<apps/licenseServer>/data`（已忽略），生产由 `EV_LICENSE_DATA_DIR` 指向仓库外目录；未写入 `%LOCALAPPDATA%\eVideo*` 受保护目录或安装目录 `data/`。

---

## 11. 修改文件清单

新增（产品代码，22 个源文件 + 4 个工程文件）：

- `toonflow/apps/licenseServer/package.json`、`tsconfig.json`、`.gitignore`、`readme.md`
- `toonflow/apps/licenseServer/src/index.ts`、`migrate.ts`、`app.ts`、`config.ts`
- `toonflow/apps/licenseServer/src/db/{schema.ts, migrate.ts, client.ts}`
- `toonflow/apps/licenseServer/src/lib/{licenseError.ts, response.ts, tokens.ts, passwords.ts, validation.ts, requestAuth.ts, rateLimit.ts}`
- `toonflow/apps/licenseServer/src/services/{context.ts, auditLog.ts, deviceSlots.ts, authorization.ts, admin.ts}`
- `toonflow/apps/licenseServer/src/routes/{auth.ts, devices.ts, admin.ts}`

新增（验证与文档）：

- `verification/licenseService.test.ts`（23 用例）
- `verification/licenseServiceSmoke.ts`（隔离进程冒烟）
- `verification/evidence/v2-u2-license-service-20261222/`（report.md、logs/、data/、evidence-manifest.json）
- `docs/eVideoV2U2LicenseServiceImplementationReport.md`（本报告）

修改（已跟踪文件，共 2 个）：

- `toonflow/bun.lock`（+20 行，工作区成员登记，见第 2 节偏离登记）
- `verification/README.md`（+9 行，补充 U2 验证命令与 smoke 工具说明）

未修改：`toonflow/package.json`、`toonflow/electrobun.config.ts`、`apps/desktop/**`、`apps/server/**`、`apps/web/**`、`packages/multiTenant/**`、`packages/modelCatalog/**`、`docs/eVideoV2ImplementationPlan.md`、`docs/eVideoV2ProductStrategyAndRoadmap.md`、旧 Alpha 目录、任何安装包/发布产物。

---

## 12. 已知限制和未完成事项

已知限制（如实记录）：

1. 管理员第一版只有一个环境变量提供的管理凭据（无多管理员账号、无管理后台 UI、无审计查询接口），凭据轮换需要更新环境变量并重启。
2. 登录 IP 限流为单实例内存固定窗口，重启清零、多实例不共享；账号失败锁定在数据库中。
3. 单实例、SQLite（WAL）单写者；不支持多实例部署、主从或高可用（符合“第一版单实例、轻量部署”）。
4. 设备识别只依赖客户端提供的 `deviceKey`，不做硬件指纹；重装客户端若生成新的 `deviceKey` 会占用新槽位（可由管理员撤销旧设备）。本机管理员可修改客户端程序是现实限制，不声称绝对防破解。
5. 未做审计日志保留策略/归档；未做 Refresh Token 家族的完整链路追踪（仅保留上一次哈希用于复用检测）。
6. 仅保留 `previousRefreshTokenHash`：连续两轮以上之前的旧刷新令牌只得到 `REFRESH_TOKEN_INVALID` 而非复用判定。
7. Bun 1.4.4 + drizzle 在测试中 `close()` 后需 GC 才释放 SQLite 文件句柄（Windows）；仅影响测试清理，已在 `afterAll` 处理，不影响常驻服务进程。
8. 未做正式部署所需的 HTTPS 终止、反向代理、备份、监控、日志采集（属负责人待批的部署资源事项）。

未完成/未实施（属后续阶段或明确不做）：U3、U4、U5；Desktop 登录接入；DPAPI 凭据保护；Local Server 242 路由授权保护；正式公网部署；管理 Web 控制台；自主注册、支付、SSO、RBAC、云端项目存储。

---

## 13. 对 U3 的接口契约和接入建议

**服务地址**：由部署决定（开发/隔离默认 `http://127.0.0.1:8092`）；正式环境走 HTTPS 反向代理，仅暴露 `/api/license/*`。

**U3 需要调用的接口（按流程）**：

1. 登录：`POST /api/license/auth/login`，body `{ userName, password, deviceKey, deviceName?, platform? }`。`deviceKey` 由 Desktop 主进程首次运行生成并持久化（例如随机 UUID，建议与 DPAPI 保存的客户端凭据同一存储）；`deviceName` 可用计算机名，`platform` 用 `process.platform + arch`。成功返回 `accessToken`/`refreshToken` 与到期时间（均为毫秒时间戳）以及 `status`。
2. 定期验证：`GET /api/license/auth/verify`，`Authorization: Bearer <accessToken>`。建议在启动时、每次进入受保护操作前（或固定周期，例如 ≤5 分钟）调用；`200` 时用 `data.status` 更新客户端授权状态（`entitlement.expiresAt` 可展示到期日）。
3. 刷新：Access Token 到期前（`accessTokenExpiresAt` 前 1–2 分钟）或收到 `ACCESS_TOKEN_EXPIRED` 时，`POST /api/license/auth/refresh`，body `{ refreshToken }`。**必须用响应中的新 `refreshToken` 覆盖旧值**（旧值再用会触发会话撤销）。网络失败时可重试同一 refreshToken，但成功后旧值失效。
4. 登出：`POST /api/license/auth/logout`，body `{ refreshToken }`，成功后清空本地保存的令牌。
5. 设备管理 UI（可选）：`GET /api/license/devices`、`POST /api/license/devices/revoke`（需 Access Token）。

**受限状态判定建议**（U3 自行决定 UI 文案，接口语义如下）：

- `401`（`ACCESS_TOKEN_*`、`SESSION_*`、`REFRESH_TOKEN_*`）：令牌/会话失效 → 若持有 refreshToken 先尝试刷新一次；刷新失败进入“需重新登录/受限”。
- `403 USER_DISABLED` / `TENANT_DISABLED` / `ENTITLEMENT_EXPIRED`：授权被服务端拒绝 → 进入受限状态；不要自动循环重试（可提示管理员延期/启用）；恢复后可重新验证成功。
- `403 DEVICE_REVOKED`：当前设备被撤销 → 受限并提示重新登录（重新登录即重新激活，受两台上限约束）。
- `403 DEVICE_LIMIT_REACHED`（登录时）：提示该账号已激活两台设备，需在已激活设备上退出或联系管理员撤销。
- `429 ACCOUNT_LOCKED` / `TOO_MANY_REQUESTS`：显示 `data.retryAfterSeconds`，不要立即重试。
- 物理断网/连接失败：不能解释为“已批准离线使用”；U3 应按“验证失败即受限”处理（是否保留只读浏览本地作品由 U3/U5 按已确认决策实现）。
- `401 ADMIN_UNAUTHORIZED` 只应出现在误用管理接口时，U3 不应调用管理员接口。

**凭据保护建议**：`accessToken` 可只在内存；`refreshToken` 与 `deviceKey` 用 Windows DPAPI（`CryptProtectData`）或等效安全存储落盘；不得写日志、不得放 URL 查询串。客户端保存的 `userName` 仅为显示用途，不保存密码。

**不要做的事**：不要在客户端做设备数量判断或跳过验证；不要把登录成功当作 R2 模型调用放行条件（软件使用授权与 R2 真实模型付费授权完全独立）；不要依赖中央服务推送撤销（无推送，下一次验证即生效）。

---

## 14. 是否具备负责人验收条件

具备进入负责人验收的条件：

- U2 验收摘要逐条对应：隔离数据目录可启动（第 10 节）；账号/租户/授权/设备模型与登录、验证、刷新、登出 API 可用（第 4–5 节）；每账号两台设备在并发下严格成立、第三台被拒（第 7、9 节）；设备撤销与重新激活可用（第 9 节）；管理员可创建、禁用、延期账号并管理设备（第 8 节）；用户禁用、租户禁用、设备撤销、授权到期在下一次验证即生效（第 5.4、9 节）；服务端自动化测试通过（23 pass / 0 fail）；无真实用户数据、无公网暴露（默认回环、临时目录、合成数据）。
- 未触发任何停止条件：未改变负责人已确认的用户/租户产品规则；未增加离线宽限期；设备并发上限有数据库约束 + 单事务兜底并经并发用例验证；未大范围修改现有核心服务架构（仅新增独立应用 + bun.lock 工作区登记）；未修改 R2 真实模型调用安全策略；未发现并发修改冲突；未访问真实用户数据或正式授权服务；未影响既有 V1/V2 发布物或受保护数据。
- 等待负责人审阅后决定是否接受；**不自动开始 U3**。

最终状态：`EVIDEO_V2_U2_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`
