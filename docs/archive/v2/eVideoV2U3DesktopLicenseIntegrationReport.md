# EVIDEO-V2-U3-DESKTOP-LICENSE-INTEGRATION 实施报告

日期：2026-12-22

最终状态：`EVIDEO_V2_U3_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE_WITH_LIMITATIONS`

> **验收收口（2026-12-22，第二轮）**：`EVIDEO_V2_U3_ACCEPTED_WITH_KNOWN_LIMITATIONS`。本轮发现并最小修复了一处断网授权偏差（受保护操作在无法确认授权状态时仍被放行），并用锁文件要求的 Bun 1.4.4 补跑了首轮因运行时版本受阻的回归。详见 §15。§1–§14 为第一轮实施记录，原文保留不改写。

性质：按负责人已批准的用户体系决策与 U2 已接受成果（`EVIDEO_V2_U2_ACCEPTED_WITH_KNOWN_LIMITATIONS`），在 `toonflow/` 内实施 V2.0 用户体系第三阶段 U3「Windows Desktop 客户端授权接入」。本轮只交付 Desktop 授权客户端、Windows 凭据保护、登录与账号状态 UI、授权状态机与受保护操作拦截、自动化测试与隔离集成验证；不实施 U4 Local Server 全面授权保护、不实施 U5 部署与端到端验收、不修改 U2 业务规则。

---

## 1. 最终状态

`EVIDEO_V2_U3_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE_WITH_LIMITATIONS`

已交付：

1. Desktop 授权客户端（Electrobun 主进程内）：`toonflow/apps/desktop/src/license/` 9 个模块，真实调用 U2 `login / verify / refresh / logout / devices / devices/revoke`。
2. Windows 凭据保护：Refresh Token 与 deviceKey 使用当前 Windows 用户上下文的 DPAPI（`CryptProtectData`）落盘；Access Token 仅内存；密码不持久化；DPAPI 不可用或凭据损坏时安全失败，不降级为明文。
3. 登录与账号状态 UI：登录对话框、受限状态提示条、设置面板「账号与授权」、工作台用户卡片账号行。
4. 授权状态机（`UNAUTHENTICATED / AUTHENTICATING / AUTHORIZED / RESTRICTED / LOGGING_OUT`）与受保护操作拦截（Desktop 本机 HTTP 网关）。
5. 自动化测试：`verification/desktopLicense.test.ts`（28 用例）与 `verification/desktopLicenseGateway.test.ts`（2 用例），其中包含使用隔离 U2 服务实例 + 临时 SQLite + 真实 DPAPI + 真实回环 HTTP 的集成用例。
6. 脱敏证据：`verification/evidence/v2-u3-desktop-license-20261222/`（含 `evidence-manifest.json`）。

限制（如实记录，详见第 11 节）：

- 本机 Bun 为 1.3.13（锁要求 1.4.4），导致**任何导入完整 Local Server（`createApp`）的既有回归在 `bun test` 下因 `undici@8.9.0` 初始化失败而无法执行**，包括 R2 真实模型安全闸门回归与 Local Server 路由用例（未修改的既有测试同样失败，非本轮引入）。需在 Bun 1.4.4 环境补跑。
- 未在真实 Electrobun 桌面窗口中对新 UI 做人工点击验收（本轮只有类型检查、Web 构建与自动化验证）。
- 未硬编码正式授权服务地址；未配置时 Desktop 按设计进入受限状态（只读）。正式地址需由部署配置（U5 事项）提供。
- 未执行 Desktop 完整 Electrobun 打包（会覆盖 R3 既有构建产物），改为隔离目录主进程打包冒烟 + 类型检查 + Web 构建。

---

## 2. Git 基线和收尾状态

| 项目 | 开工时（只读基线） | 收尾时 |
| --- | --- | --- |
| 分支 | `V1.0.0.0_dev` | `V1.0.0.0_dev` |
| HEAD | `aeab5405adaf485846fe57a980b515734db00d8e` | 未变 |
| 远端关系 | `origin/V1.0.0.0_dev`，ahead 9 / behind 0 | 未变（未 push） |
| 已暂存 | 0 | 0 |
| stash | 0 | 0 |
| 工作区条目 | 52 个已跟踪修改 + 24 个未跟踪条目（R1–R3 与 U2 既有成果） | 55 个已跟踪修改 + 32 个未跟踪条目（含本轮新增文件与证据目录） |

基线保护：

- 未执行 `git reset / clean / restore / checkout / rebase / merge / stash / commit / push`；只使用只读 Git 命令。
- 前序 R1–R3 与 U2 的全部既有修改与未跟踪条目保持原样，未清理、覆盖或回滚。
- 本轮未修改 `toonflow/apps/licenseServer/**`、`toonflow/apps/server/**`、`toonflow/packages/modelCatalog/**`、`toonflow/packages/multiTenant/**`、`toonflow/electrobun.config.ts`、安装器与打包脚本、旧 Alpha 目录（根 `apps/`、`services/`、`scripts/`、`tests/`）以及任何安装包/验收证据。
- 未新增或修改依赖、未改 `toonflow/bun.lock`、未改 `toonflow/package.json`。
- 构建与打包验证全部输出到系统临时目录，未覆盖 `toonflow/build/desktop/**`（R3 构建产物）与 `toonflow/build/web`。

---

## 3. 修改文件清单

修改（已跟踪，7 个）：

- `toonflow/apps/desktop/src/index.ts`：创建授权控制器与授权桥、注入 preload、转发 host 消息、把授权门交给本机网关、退出时清理内存令牌。
- `toonflow/apps/desktop/src/connection.ts`：`createDesktopConnection` 增加可选 `licenseGate`，在 Windows 内测网关（`localAlpha`）的路径分流中间件里先做授权判断（覆盖 `app` 与 `pass` 两类入口）。
- `toonflow/apps/web/src/App.vue`：挂载授权提示条与登录对话框（仅当 preload 注入了授权桥且为桌面端）。
- `toonflow/apps/web/src/main.ts`：启动时初始化授权状态订阅。
- `toonflow/apps/web/src/components/settings/index.vue`：Windows 内测设置面板新增「账号与授权」。
- `toonflow/apps/web/src/components/studio/workbenchUserCard.vue`：用户卡片显示授权账号与状态，并新增「账号与授权」入口。
- `verification/README.md`：补充 U3 验证命令与说明。

新增（产品代码，14 个）：

- `toonflow/apps/desktop/src/license/licenseProtocol.ts`（契约类型、状态与原因码、用户可读文案、令牌/设备键格式）
- `toonflow/apps/desktop/src/license/licenseClient.ts`（U2 HTTP 客户端适配 + 响应结构校验 + 错误归一化）
- `toonflow/apps/desktop/src/license/licenseConfig.ts`（授权服务地址与验证周期配置解析）
- `toonflow/apps/desktop/src/license/licenseCredentialStore.ts`（DPAPI 保护器 + 凭据文件存储）
- `toonflow/apps/desktop/src/license/licenseState.ts`（状态机迁移表 + 受保护访问判定）
- `toonflow/apps/desktop/src/license/licenseOperationPolicy.ts`（受保护操作边界分类）
- `toonflow/apps/desktop/src/license/licenseGate.ts`（授权门接口、拒绝响应与中间件）
- `toonflow/apps/desktop/src/license/licenseController.ts`（授权控制器：登录/验证/刷新/登出/设备/定时器/授权门）
- `toonflow/apps/desktop/src/license/licenseBridge.ts`（preload 注入 + host 消息处理 + 状态推送）
- `toonflow/apps/web/src/lib/license.ts`、`toonflow/apps/web/src/stores/license.ts`
- `toonflow/apps/web/src/components/license/licenseLoginDialog.vue`、`licenseNotice.vue`
- `toonflow/apps/web/src/components/settings/panels/license/index.vue`

新增（验证与文档）：

- `verification/desktopLicense.test.ts`、`verification/desktopLicenseGateway.test.ts`
- `verification/evidence/v2-u3-desktop-license-20261222/`
- `docs/eVideoV2U3DesktopLicenseIntegrationReport.md`（本报告）

文档更新：`docs/eVideoV2ImplementationPlan.md`、`docs/eVideoV2ProductStrategyAndRoadmap.md` 追加 U3 状态回写（只追加，不改写历史结论）。

---

## 4. 实际架构与模块边界

### 4.1 运行位置与启用条件

授权客户端运行在 **Electrobun 主进程（Bun）**，因为：

- 只有主进程能安全持有 Access Token 内存状态并用 DPAPI 落盘 Refresh Token；
- 本机 HTTP 网关（`apps/desktop/src/connection.ts`）与 Local Server 都在同一进程内，主进程的授权门可直接参与请求拦截，页面无法绕过。

启用条件（`apps/desktop/src/index.ts`）：`process.platform === "win32" && process.arch === "x64" && windowsInternalAlpha && windowsPaths`。其他形态（macOS/Linux/非内测）不创建授权控制器、不注入授权桥，Web UI 因 `window.evideoLicense` 不存在而不显示任何授权界面。

凭据目录：`<windowsPaths.protectedUserDataRoot>/license/licenseCredentials.json`，即 V2 受保护根 `%LOCALAPPDATA%\eVideoV2\data\license\`（沿用 R3 冻结的 `productPaths`，未新造路径规则）。

### 4.2 调用链

```text
Web UI（Vue）
  └─ window.evideoLicense.request(action, payload)      ← preload 注入（仅顶层同源、非 remote/host）
       └─ host-message { type: 'evideoLicense', token }  ← 32 字节随机 token，仅主进程持有
            └─ licenseBridge.handle()
                 └─ licenseController（状态机 + 定时验证 + 刷新 + 凭据）
                      ├─ licenseClient → U2 中央授权服务（HTTPS/回环 HTTP）
                      └─ licenseCredentialStore → DPAPI 凭据文件
状态推送：licenseController.onChange → licenseBridge.publish → CustomEvent 'evideo:licenseState'

受保护操作拦截：
WebView 请求 → connection.ts 的 localAlpha 网关
  ├─ 同源/Origin 校验（既有）
  ├─ localAlphaRouteDisposition（既有白名单）
  ├─ licenseGateRejection(gate, method, path)  ← U3 新增：受保护操作且未授权 → 403 LICENSE_RESTRICTED
  └─ app / pass
```

### 4.3 模块职责

| 模块 | 职责 | 明确不做 |
| --- | --- | --- |
| `licenseClient` | 发起 U2 请求、校验响应结构、归一化错误（network/timeout/http/malformed） | 不判断账号/设备/授权是否有效；不重试业务拒绝 |
| `licenseCredentialStore` | DPAPI 加解密、原子写、损坏检测、清理与重置 | 不存 Access Token 或密码；不触碰项目/素材 |
| `licenseState` | 五状态迁移表、受保护访问判定（含验证新鲜度） | 不做网络请求 |
| `licenseController` | 会话生命周期、定时验证、主动刷新、账号切换、授权门、状态快照 | 不创建账号/租户、不延期、不修改服务端设备状态 |
| `licenseOperationPolicy` | 受保护操作分类（method + path） | 不覆盖 Local Server 全入口矩阵（U4） |
| `licenseGate` | 授权门接口与 403 拒绝响应（中间件与网关分流共用） | 不读页面传入的任何状态 |
| `licenseBridge` | preload 注入、请求转发、状态推送、参数校验 | 不把 Token 暴露给页面 |
| `licenseConfig` | 服务地址与验证周期解析（env → 打包配置 → 未配置） | 不硬编码任何地址；不在 UI 展示地址 |

### 4.4 配置机制（授权服务地址与验证周期）

`resolveLicenseServiceConfig`：

1. 环境变量 `EV_LICENSE_SERVICE_URL`（显式开发/隔离测试/验收覆盖；只接受 `https://` 或回环地址上的 `http://`，拒绝带凭据、查询串、片段的地址）；
2. 打包配置 `Resources/app/resources/licenseService.json`（或 `Resources/licenseService.json`）中的 `{ "serviceUrl": "...", "verifyIntervalSeconds": 300 }`；
3. 都没有 → `baseUrl = null`，Desktop 进入 `RESTRICTED / SERVICE_NOT_CONFIGURED`（fail-closed，只读）。

验证周期：`EV_LICENSE_VERIFY_INTERVAL_SECONDS`（或打包配置 `verifyIntervalSeconds`），默认 **300 秒**，夹在 30–3600 秒之间；刷新提前量 60 秒；单次请求超时 15 秒。

未新增任何硬编码默认地址；`http://127.0.0.1:8092` 等测试地址只由测试显式传入。授权服务地址不在任何用户界面显示。

---

## 5. U2 API 契约适配情况

以 `toonflow/apps/licenseServer/src/{routes/auth.ts,routes/devices.ts,services/authorization.ts,lib/response.ts,lib/licenseError.ts}` 实际代码为准逐项核对，与 `docs/eVideoV2U2LicenseServiceImplementationReport.md` §5 一致，**未发现阻断性缺陷，未修改 U2 任何代码**。

| U2 接口 | 客户端方法 | 实际请求 | 实际响应 `data` | 客户端处理 |
| --- | --- | --- | --- | --- |
| `POST /api/license/auth/login` | `login` | `{ userName, password, deviceKey, deviceName?, platform? }` | `{ accessToken, accessTokenExpiresAt, refreshToken, refreshTokenExpiresAt, sessionExpiresAt, status }` | 校验令牌格式与到期时间；`status` 校验后取账号/到期/槽位 |
| `GET /api/license/auth/verify` | `verify` | `Authorization: Bearer <accessToken>` | `{ status, accessTokenExpiresAt }` | 401 时尝试一次刷新，最终状态由刷新结果决定 |
| `POST /api/license/auth/refresh` | `refresh` | `{ refreshToken }` | 同 login（轮换后的新 Refresh Token + 新 Access Token + status） | 先用响应新 Refresh Token 覆盖 DPAPI 存储，再进入 AUTHORIZED |
| `POST /api/license/auth/logout` | `logout` | `{ refreshToken }` | `{ loggedOut: boolean }`（幂等） | 尽力调用，失败不影响本地清理 |
| `GET /api/license/devices` | `listDevices` | Bearer | `{ devices: [{ id, deviceKey, name, platform, slot, status, activatedAt, lastSeenAt, revokedAt, current }], activeCount, maxDevices }` | 只在设置面板展示，不在客户端做数量判断 |
| `POST /api/license/devices/revoke` | `revokeDevice` | Bearer + `{ deviceId }` | `{ device }` | 只允许撤销非本机设备；404 `DEVICE_NOT_FOUND` 提示"设备不存在或不属于当前账号" |

错误响应统一为 `{ code: <HTTP 状态码>, errorCode, data, message }`，客户端只使用 `errorCode`、`status` 与 `data.retryAfterSeconds`，不解析、不回显服务端 `message`（避免把内部信息带入 UI）：

- `401`（`ACCESS_TOKEN_*` / `SESSION_*` / `REFRESH_TOKEN_*`）→ 先刷新一次；刷新仍被拒 → 清理本机凭据、`UNAUTHENTICATED / SESSION_INVALID`（提示重新登录）。
- `403 USER_DISABLED / TENANT_DISABLED / DEVICE_REVOKED / ENTITLEMENT_EXPIRED` → 立即 `RESTRICTED`，保留 Refresh Token，按验证周期重试（管理员恢复后下一次验证即可恢复授权）。
- `403 DEVICE_LIMIT_REACHED`（登录）→ `UNAUTHENTICATED` + 文案提示两台设备上限。
- `429 ACCOUNT_LOCKED / TOO_MANY_REQUESTS` → `UNAUTHENTICATED` + `retryAfterSeconds` 文案，不立即重试。
- 物理断网/超时 → `RESTRICTED / NETWORK_UNAVAILABLE`；`5xx` → `RESTRICTED / SERVICE_UNAVAILABLE`；非 JSON 或结构不符 → `RESTRICTED / UNEXPECTED_RESPONSE`。

契约差异记录：无。仅记录两处口径确认：

1. `status.device.slot` 类型为 `number | null`（撤销后为 `null`），客户端按可空处理；
2. `verify` 与 `refresh` 都返回 `status`，客户端优先使用 `refresh` 返回的 `status`，避免多一次请求。

---

## 6. DPAPI / 安全存储实现方式

实现：`apps/desktop/src/license/licenseCredentialStore.ts`。

| 数据 | 存储 | 说明 |
| --- | --- | --- |
| Refresh Token | DPAPI 密文（`CryptProtectData`，当前 Windows 用户上下文，`CRYPTPROTECT_UI_FORBIDDEN`，不含 `LOCAL_MACHINE`） | 每次刷新轮换后立即覆盖写入 |
| deviceKey | DPAPI 密文（同一文件） | 首次创建时 `randomUUID()`；普通退出登录不改变 |
| Access Token | 仅主进程内存变量 | 不写文件、不进日志、不进快照 |
| 用户密码 | 不持久化 | 登录请求后立即丢弃，UI 在提交/关闭时清空输入框 |
| 账号显示名与归一化键 | 明文元数据（仅显示与账号绑定用，非敏感） | 与密文同文件，`accountKey` 用于账号切换判断 |

技术细节：

- DPAPI 通过 `bun:ffi` 动态加载系统 `crypt32.dll` / `kernel32.dll`，沿用本仓库 `modelCredential.ts` 已验证的调用方式；`LocalFree` 以 `u64` 传参以兼容当前 Bun 版本。
- 文件 `%LOCALAPPDATA%\eVideoV2\data\license\licenseCredentials.json`，目录 `0700`、文件 `0600`，写入使用「临时文件 `wx` → `fsync` → 原子重命名」；拒绝符号链接目录/文件；文件大小上限 64 KiB。
- 首次创建：文件不存在时生成 deviceKey 并以 DPAPI 密文落盘（`createdDeviceKey=true`）。
- 读取失败分类：
  - 文件不存在 → 创建；
  - JSON 损坏 / `schemaVersion` 不符 / deviceKey 密文无法解密或格式非法 → `CREDENTIAL_STORE_CORRUPT` → 控制器进入 `RESTRICTED`，**不自动重新生成 deviceKey**（避免静默占用新的设备槽位），UI 提供显式「重置本机授权凭据」；
  - 仅 Refresh Token 密文/格式损坏 → 丢弃刷新令牌、保留 deviceKey → `UNAUTHENTICATED / CREDENTIAL_STORE_CORRUPT`（提示重新登录）。
- DPAPI 不可用（非 Windows、FFI 加载失败、`protect` 抛错）→ 存储报告 `unavailable`，控制器 `RESTRICTED / CREDENTIAL_PROTECTION_UNAVAILABLE`，**拒绝登录**，不写任何明文。
- 刷新轮换后若无法把新 Refresh Token 持久化 → 立即丢弃内存令牌并清除存储、进入 `RESTRICTED / CREDENTIAL_PROTECTION_UNAVAILABLE`（不继续使用无法安全保存的会话）。
- 清理：退出登录/账号切换只清除 Refresh Token（与账号绑定信息），保留 deviceKey；`reset()` 只删除授权凭据文件本身，不触碰用户项目、素材、模型配置或其他创作数据（测试用例以独立项目目录校验文件仍在）。

---

## 7. 授权状态机与权限边界

### 7.1 状态与迁移（`licenseState.ts`）

| 状态 | 语义 | 允许迁移到 |
| --- | --- | --- |
| `UNAUTHENTICATED` | 未登录（无有效会话） | `AUTHENTICATING`、`RESTRICTED` |
| `AUTHENTICATING` | 正在登录 / 正在恢复会话 | `AUTHORIZED`、`RESTRICTED`、`UNAUTHENTICATED` |
| `AUTHORIZED` | 最近一次服务端验证成功且未过期 | `RESTRICTED`、`AUTHENTICATING`、`LOGGING_OUT`、`UNAUTHENTICATED`（仅显式重置凭据） |
| `RESTRICTED` | 验证失败、授权失效、服务端拒绝或无法完成联网验证 | `AUTHENTICATING`、`AUTHORIZED`、`UNAUTHENTICATED`、`LOGGING_OUT` |
| `LOGGING_OUT` | 正在退出登录 | `UNAUTHENTICATED` |

未列出的迁移被拒绝并记录原因码（fail-closed）。

核心规则落实：

1. **必须联网登录**：只有 `login`/`refresh` 成功（服务端返回 `authorized: true`）才进入 `AUTHORIZED`。
2. **必须联网验证**：定时器每 `验证周期/2` 触发一次验证/刷新；授权门另外要求 `now - verifiedAt <= verifyIntervalMs`，否则拒绝受保护操作并立即触发一次重新验证（默认周期 300 秒，无离线宽限期）。
3. **网络异常即受限**：`network`/`timeout` → `RESTRICTED`；不会因为本地仍有 Refresh Token 或历史成功记录而继续授权；恢复必须重新成功完成服务端验证。
4. **服务端拒绝立即生效**：下一次 `verify`/`refresh`/`login` 收到 `USER_DISABLED`、`TENANT_DISABLED`、`DEVICE_REVOKED`、`ENTITLEMENT_EXPIRED` 或会话/令牌失效，立即转入 `RESTRICTED`（或清理凭据回到 `UNAUTHENTICATED`）。
5. **受限状态权限**：见 7.2。
6. **账号切换**：切换到不同账号时先调用 U2 `logout` 注销上一会话、清除其本机 Refresh Token，再登录新账号；新账号令牌覆盖旧值，旧令牌服务端已撤销（集成测试验证）。

### 7.2 受保护操作边界（`licenseOperationPolicy.ts`）

分类规则（Desktop 本机网关，Windows 内测 `localAlpha` 分支）：

- `GET / HEAD / OPTIONS` → 只读浏览，受限状态允许；
- 其余方法默认 **受保护**（fail-closed，含路径归一化失败、编码/分号/穿越等可疑路径）；
- 仅显式列出的非创作类本机操作保持可用（`licenseUnprotectedMutations`）：
  `POST /api/desktop/{ready,devtools,clipboard/read,clipboard/write,notification,openUrl,saveFile,selectDirectory,selectSaveFile}`、
  `POST /api/connection/disconnect`、`PUT /api/settings/save`、`PUT /api/settings/personalization/save`、
  `POST /api/workspaces/selectDirectory`、`POST /api/workspaces/files/reveal`、`POST /api/ai/media/tasks/status`、`POST /api/media/preview`。

受保护类别（受限/未登录状态一律 403 `LICENSE_RESTRICTED`，且不调用下游处理、无副作用）：

- 项目修改：`POST /api/project/initialize`、`POST /api/project/registerAsset`、`PUT /api/project/save`；
- 工作区写入：`PUT /api/workspaces/files/write`、`mkdir`、`rename`、`copy`、`importImage`、`DELETE remove`、`POST /api/workspaces/clone`；
- 素材写入：`PUT /api/assets/save`、`mkdir`、`rename`、`DELETE remove`；
- 生成任务：`POST /api/ai/media/generate`、`POST /api/ai/media/tasks/cancel`；
- FFmpeg 执行：`POST /api/ffmpeg/execute`、`POST /api/ffmpeg/cancel`；
- 剪辑与渲染：`POST /api/editing/plans/create`、`PUT /api/editing/plans/update`、`POST /api/editing/plans/approve`、`POST /api/editing/render/start|retry|cancel`；
- Creative Plan 写入：`PUT /api/creative/plans/save`、`POST /api/creative/plans/adopt|confirm`；
- Agent 创作：`POST /api/agent`、`/api/agent/create|answer|branch|canvasResult|stop|queue/steer`、`PATCH /api/agent/rename`、`DELETE /api/agent/message|queue`；
- 工具/节点/扩展配置写入：`PUT /api/{tools,nodes,ext}/{save,setEnabled}`。

拦截点：`connection.ts` 的 Windows 内测网关中间件（位于既有 `localAlphaRouteDisposition` 之后、`app`/`pass` 分流之前），因此 `disposition: "app"` 的 `POST /api/ai/media/generate`、`POST /api/agent/create|answer`、`POST /api/ai/media/tasks/cancel` 同样被拦截。页面/本地缓存无法伪造状态（判定只读主进程内存快照）。回环直连无 Origin/Referer 的请求仍由既有网关同源校验拒绝（U4 继续核验）。

### 7.3 UI 行为

- **登录对话框**（`licenseLoginDialog.vue`）：未登录或登录失效时自动出现（用户可关闭，仅浏览）；账号 + 密码（`autocomplete` 标准属性），提交后密码输入框清空；显示失败原因（凭据错误、锁定含等待时间、设备上限、账号/组织禁用、授权到期、网络不可用、服务不可用等）。
- **受限提示条**（`licenseNotice.vue`）：`RESTRICTED` 时固定显示原因与恢复方式（重试验证 / 重新登录）；`UNAUTHENTICATED` 时提示登录后创作。
- **设置面板「账号与授权」**（`panels/license/index.vue`）：当前账号、授权状态、授权到期时间、会话有效期、本机设备槽位、最近验证时间、重新验证 / 退出登录 / 重新登录 / 重置本机授权凭据（仅凭据损坏时出现）、本账号已激活设备列表与撤销（非本机）。
- **工作台用户卡片**（`workbenchUserCard.vue`）：显示授权账号与状态（已授权/受限/未登录），并提供「账号与授权」入口。
- 文案约束：不出现 V1/V2、Dev/Test、Mock、`project.json` 等内部概念；不展示服务端堆栈、数据库错误、Token、授权服务地址；退出登录不影响本地项目和素材的说明写入面板。

---

## 8. 测试命令和结果

环境：开发机 Windows x64，Node v24.19.0，**本机 Bun 1.3.13**（锁要求 `bun@1.4.4`）。

| 命令 | 结果 |
| --- | --- |
| `bun test --tsconfig toonflow/apps/licenseServer/tsconfig.json verification/desktopLicense.test.ts` | **28 pass / 0 fail** |
| `bun test --tsconfig toonflow/apps/server/tsconfig.json verification/desktopLicenseGateway.test.ts` | **2 pass / 0 fail** |
| `bun test --tsconfig toonflow/apps/licenseServer/tsconfig.json verification/licenseService.test.ts`（U2 回归） | 23 pass / 0 fail |
| `bun verification/licenseServiceSmoke.ts`（U2 冒烟） | exit 0（17 步） |
| `bun run --cwd toonflow/apps/desktop typecheck` | exit 0 |
| `bun run --cwd toonflow/apps/server typecheck` | exit 0 |
| `bun run --cwd toonflow/apps/web typecheck` | exit 0 |
| `Bun.build(toonflow/apps/desktop/src/bootstrap.ts)` → 系统临时目录（桌面主进程打包冒烟） | success，1 output，31.6 MB |
| `bun run --cwd toonflow/apps/web build --outDir <TEMP>` | exit 0（未覆盖 `toonflow/build/web`） |
| `node --test verification/creativePolicy.test.ts verification/localGatewayPolicy.test.ts` | 13 pass / 0 fail |
| `bun verification/evideoVerify.ts doctor --data-dir <TEMP>` | exit 1：`bunMatchesLock=false`（环境偏差）；`productVerificationImports=[]` |
| R2 真实模型安全闸门：`bun test --tsconfig toonflow/apps/server/tsconfig.json verification/controlledModelSafety.test.ts` | **环境阻塞**：`bun test` 下 `undici@8.9.0` 初始化失败（0 pass / 1 error）；未修改任何 R2 闸门代码 |
| 既有验证区逐文件回归 | 每个文件均有 1 项（或整文件）因同一 undici 环境问题失败；其余用例通过（`data/regression-summary.json`） |

环境偏差说明：`undici@8.9.0` 在 Bun 1.3.13 下加载即抛 `webidl.util.markAsUncloneable is not a function`，**未修改的既有测试**（`verification/editing.test.ts` 的“真实 HTTP 路由”、`verification/controlledModelSafety.test.ts`）同样失败，证明与 U3 改动无关；U2 报告记录同一批用例在 Bun 1.4.4 下全部通过。为不掩盖问题，本轮未改测试、未降级闸门，只如实记录并在 U4/验收前补跑。

---

## 9. 隔离集成测试过程和结果

`verification/desktopLicense.test.ts` 的「真实集成」分组：

1. 在系统临时目录创建独立数据目录，以 `createLicenseApp` + `openLicenseDatabase` 启动 U2 服务（回环随机端口、随机 32 字节管理凭据、临时 SQLite），未使用仓库内数据目录或正式授权库。
2. 通过管理员接口创建合成租户与账号（口令为合成值，不入证据）。
3. 用 Desktop 实际 `licenseController`（真实 HTTP 客户端 + 真实 DPAPI 存储 + 临时凭据目录）登录 → `AUTHORIZED`；管理员查询设备：`activeCount=1`、`slot=1`。
4. 设备槽位：新凭据目录视为新设备 → 第二台成功占 `slot 2`；第三台 → `UNAUTHENTICATED / DEVICE_LIMIT_REACHED`。
5. 客户端重启：新建控制器指向同一凭据目录 → 自动 `AUTHENTICATING → AUTHORIZED`，设备列表仍为 1 台且 `deviceId` 不变（未占新槽位）。
6. 账号禁用 → 下一次 `verifyNow` 为 `RESTRICTED / USER_DISABLED` 且授权门拒绝受保护操作；重新启用后恢复 `AUTHORIZED`。租户禁用 → `TENANT_DISABLED`，启用后恢复。设备撤销 → `DEVICE_REVOKED`。授权到期 → `ENTITLEMENT_EXPIRED`，管理员延期后恢复。
7. 退出登录：调用 U2 `logout`，本地凭据清除、deviceKey 保留；服务端旧 Refresh Token 再刷新返回 `SESSION_REVOKED`；临时项目目录的 `project.json` 与 `assets/clip.txt` 字节不变。
8. 账号切换：登录 A 后登录 B → 先注销 A 的会话；本地只保存 B 的 Refresh Token；A 的旧 Refresh Token 刷新返回 401。
9. 断网：注入可切换的 fetch（断网时抛 `TypeError`）→ `RESTRICTED / NETWORK_UNAVAILABLE`、授权门拒绝、本地仍存 Refresh Token 但不据此授权；恢复网络后必须重新验证成功才回到 `AUTHORIZED`。

`verification/desktopLicenseGateway.test.ts`：真实 Express 网关 + 真实 `licenseGateMiddleware` / `licenseGateRejection` + 真实策略；另复刻 `connection.ts` 内测网关的「路径分流 → 授权判断 → app/pass」顺序（`localAlphaRouteDisposition`），验证 `app` 与 `pass` 两类入口都被授权判断覆盖、`forbidden` 路径保持原有 403 文案。因本机 Bun 1.3.13 无法在 `bun test` 中加载完整 Local Server（见第 8 节），该文件使用同名最小 Express 路由复刻受保护/只读/本机入口；完整 Local Server 路由回归需在 Bun 1.4.4 环境补跑。

---

## 10. 停止条件检查

1. U2 实际 API 能满足产品授权规则？**能**，未发现阻断性缺陷，未修改 U2。
2. 当前 Desktop 架构能可靠阻止受保护操作？**能（本机 HTTP 网关层）**：授权判定在主进程内存，网关在 `app`/`pass` 分流前拦截；页面与本地文件无法改写状态。完整 Local Server 侧边界仍属 U4。
3. 能安全实现 Windows 凭据保护？**能**：真实 DPAPI（当前用户上下文），不可用时 fail-closed，无明文降级。
4. 是否需要改变已确认的账号/设备/离线授权规则？**否**：无离线宽限期，设备上限与撤销语义完全沿用 U2。
5. 是否影响 V1 用户数据、R1–R3 冻结成果或正式发布物？**否**：未修改数据路径规则、产品身份、模型目录 ACL、安装包或既有证据。
6. 是否必须修改 U2 核心授权逻辑？**否**。

未触发任何停止条件。

---

## 11. 已知限制

1. **回归环境受限**：本机 Bun 1.3.13 ≠ 锁 1.4.4，`bun test` 无法加载完整 Local Server（`undici@8.9.0` 初始化失败），R2 闸门回归与 Local Server 路由用例本轮未能在该运行时通过（未修改既有测试与闸门）；需在 Bun 1.4.4 环境补跑第 8 节列出的命令。
2. **未做真实桌面 UI 人工验收**：登录对话框、受限提示条、账号与授权面板、用户卡片账号行只经过类型检查、Web 生产构建与自动化验证，尚未在真实 Electrobun 窗口点击验收（U5 范围）。
3. **未配置授权服务地址即受限**：本轮不硬编码正式地址；未提供 `EV_LICENSE_SERVICE_URL` 或打包 `licenseService.json` 时 Desktop 进入 `RESTRICTED / SERVICE_NOT_CONFIGURED`（只读）。这是有意的 fail-closed 行为，正式地址属 U5 部署配置事项（负责人决策 27.4 第 2 项）。
4. **未执行完整 Electrobun/NSIS 打包**：为避免覆盖 R3 既有构建产物，本轮只做隔离目录主进程打包冒烟与 Web 构建。
5. **本机管理员可改客户端程序**是现实限制（与 U2 报告一致），不声称绝对防破解。
6. **刷新令牌轮换的响应丢失场景**：若服务端已完成轮换但响应丢失，客户端重试旧 Refresh Token 会触发 U2 复用检测并撤销会话，下一次验证进入 `UNAUTHENTICATED / SESSION_INVALID` 需重新登录（U2 语义，客户端如实处理，不重试旧令牌）。
7. **受保护操作边界只覆盖 Desktop 本机网关的 Windows 内测分支**（`localAlpha`）；非内测/非 Windows 形态不启用授权；`GET` 副作用入口、后台任务恢复、Agent Tool、插件入口与 `pluginServer` 监听属 U4。
8. **DPAPI 为当前用户范围**：同一 Windows 用户下的其他进程理论上可调用 DPAPI 解密（系统语义）；不同 Windows 用户或不同机器无法解密。
9. 登录界面沿用中文固定文案（未接入 i18n 词典），与内测版工作台其余中文文案一致。

---

## 12. 未完成事项

- U4 Local Server 全面授权保护（HTTP 全入口矩阵、Agent Tool、后台任务、媒体任务恢复、剪辑、插件入口、直接 HTTP 绕过、`pluginServer` 监听地址与访问保护）。
- U5 正式部署配置（授权服务地址/证书/备份/管理员入口保护）与端到端验收（含真实桌面 UI 验收、Bun 1.4.4 回归补跑）。
- 管理员 UI、自主注册、账号级本地数据隔离（明确不在 U3/U4 范围）。

---

## 13. 对 U4 的交接事项

1. **授权状态来源**：`licenseController.snapshot()` / `authorizeProtectedOperation()` 是唯一权威客户端状态（主进程内存）。U4 应继续在 **Local Server 服务端**执行检查，而不是只依赖 Desktop 网关；可复用 `licenseGateRejection(gate, method, path)` 与 `licenseOperationClass`（当前实现位于 `apps/desktop/src/license/`，如需在 `apps/server` 内使用，建议把纯策略函数移动到共享位置并保留现有导出，避免两处规则漂移）。
2. **入口矩阵**：`apps/desktop/src/localGatewayPolicy.ts` 是 Windows 内测网关的 `METHOD /api/path` 白名单（U1 入口矩阵的落地）；U4 应以「默认拒绝 + 显式分类」覆盖：当前 `GET` 只读放行的副作用入口、`POST /api/ai/media/tasks/status`、`POST /api/media/preview`、`POST /api/workspaces/files/reveal`、`POST /api/desktop/*` 的本机操作、`/mcp`、`/a2a`、`/api/pluginServer/*`、`/api/connection/*`、后台任务恢复（`creativeRuns`、`renderJobs`、媒体任务）与 Agent Tool 执行路径。
3. **当前边界缺口（U4 必须覆盖）**：`POST /api/ai/media/tasks/status` 与 `POST /api/media/preview` 在受限状态下仍放行（视为只读/预览）；`GET` 类入口未区分副作用；本地任务恢复/后台执行未做授权检查；`licenseGate` 仅在 `localAlpha` 网关挂载（非 `localAlpha` 形态无保护）。
4. **失败语义**：受限响应约定为 HTTP 403 + `{ code: 403, errorCode: "LICENSE_RESTRICTED", state, reason, message }`；U4 的服务端拒绝建议沿用同一 `errorCode` 以便 UI 统一提示。
5. **验证新鲜度**：授权门除状态外还要求 `now - verifiedAt <= verifyIntervalMs`（默认 300s），U4 的服务端检查应读取同一 `snapshot`/`authorizeProtectedOperation()`，不要自行实现第二套时间窗口。
6. **不要改变**：U2 的设备上限、会话/令牌语义、`USER_DISABLED/TENANT_DISABLED/DEVICE_REVOKED/ENTITLEMENT_EXPIRED` 判定；R2 真实模型安全闸门与软件授权相互独立（登录成功不得放宽 R2）。
7. **测试**：`verification/desktopLicense.test.ts` 与 `desktopLicenseGateway.test.ts` 可作为 U4 的夹具参考（隔离 U2 服务、合成账号、临时 DPAPI 目录、可切换断网 fetch）；在 Bun 1.4.4 环境需补跑 `controlledModelSafety` 与 `editing`/`projectModel`/`r3*` 等既有回归。

---

## 14. 是否具备负责人验收条件

具备提交负责人审阅的条件（状态带限制）：

- 已实现 U3-01 ~ U3-05 全部要求项，并有对应自动化测试与隔离真实集成验证；未发现需要改变已确认安全边界或产品规则的情况。
- 限制已如实记录（第 11 节），其中第 1 条（Bun 版本导致既有回归无法在本机执行）与第 2 条（真实桌面 UI 人工验收）需在验收时确认处理方式（补跑环境 / 纳入 U5）。
- 本轮完成后停止，**不自动启动 U4**。

最终状态：`EVIDEO_V2_U3_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE_WITH_LIMITATIONS`

---

## 15. U3 验收收口（2026-12-22，第二轮）

最终状态：`EVIDEO_V2_U3_ACCEPTED_WITH_KNOWN_LIMITATIONS`

本轮只做两项定向验收验证：**(A)** 断网/无法确认授权状态期间的授权行为；**(B)** 用锁文件要求的 Bun 1.4.4 补跑首轮受阻回归。本轮不是重新实施 U3，未实施 U4/U5，未重建安装包。

证据：`verification/evidence/v2-u3-desktop-license-acceptance-20261222/`（追加目录；第一轮证据目录 `v2-u3-desktop-license-20261222/` 未改动，`evideoVerify verify-manifest` → `ok=true`，26 个文件一致、无缺失、无多余）。

### 15.1 本轮 Git 基线（开工时只读采集）

| 项目 | 值 |
| --- | --- |
| 分支 | `V1.0.0.0_dev` |
| HEAD | `aeab5405adaf485846fe57a980b515734db00d8e` |
| 远端关系 | `origin/V1.0.0.0_dev`，ahead 9 / behind 0 |
| 已暂存 / stash | 0 / 0 |
| 工作区 | 55 个已跟踪修改 + 33 个未跟踪条目（与 §2 收尾状态逐项一致） |
| 其它开发者 | 无并行修改迹象：工作区条目与第一轮收尾快照完全一致，本轮新增仅本报告、新证据目录与 `verification/desktopLicenseAcceptance.test.ts` |

本轮只执行只读 Git 命令（`status` / `log` / `rev-parse` / `rev-list` / `diff`），未 commit / push / reset / clean / restore / checkout / rebase / merge / stash。

### 15.2 Bun 版本与来源

| 项目 | 值 |
| --- | --- |
| 锁要求 | `bun@1.4.4`（`toonflow/package.json` → `packageManager`） |
| 本轮运行时 | `D:\DevHome\.bun\versions\1.4.4\bun.exe` → `1.4.4`，SHA-256 `CB1D8E6564E655E49D30CEAD359750A1CBBD12F42651CAA4B62244D7BD93C244` |
| 来源 | 本机已安装的官方版本目录（`bun` 自身 `versions/` 缓存），另有同哈希副本 `C:\Users\love_\.bun\versions\1.4.4\bun.exe`；**未下载、未安装、未升级** |
| PATH 默认 | 仍为 `1.3.13`（`D:\DevHome\.bun\bin\bun.exe`）；本轮只以绝对路径调用 1.4.4，未改 PATH |
| 锁文件/依赖 | 未修改 `toonflow/bun.lock`、`toonflow/package.json` 或任何依赖 |
| doctor | `evideoVerify doctor` → exit 0，`bunMatchesLock=true`，`productVerificationImports=[]`（`logs/round2-03-doctor.json`） |

### 15.3 断网验证：场景与结果

以实际代码为准阅读了 `licenseState` / `licenseGate` / `licenseController` / `licenseClient` / `licenseOperationPolicy` / `licenseBridge` / `licenseConfig`、`connection.ts`、`localGatewayPolicy.ts`、`index.ts` 与 U3 测试。完整矩阵见证据 `data/scenario-matrix.json`（每场景含授权状态、`verifiedAt`、授权门判断、网关 HTTP 响应、是否真正执行、网络恢复后的状态变化，修复前/后对照）。

| 场景 | 修复前（U3 实施版） | 修复后 |
| --- | --- | --- |
| A 登录并成功验证 → 断网 → 300 秒周期到达前 | `AUTHORIZED`，门放行，**200 且受保护操作执行**（偏差） | 在线确认失败 → `RESTRICTED / NETWORK_UNAVAILABLE`，**403 `LICENSE_RESTRICTED`**，下游未执行、项目文件字节不变；`verifiedAt` 不被拒绝路径刷新；只读 GET 200 |
| B 中央授权服务不可达（连接被拒） | 200，执行（偏差） | 403 / `RESTRICTED` / `NETWORK_UNAVAILABLE`，无副作用；只读 200 |
| B2 中央授权服务返回 503 | 200，执行（偏差） | 403 / `RESTRICTED` / `SERVICE_UNAVAILABLE`，无副作用；只读 200 |
| C 定期验证发生网络超时（周期 2s、超时 400ms，真实定时器触发） | `RESTRICTED / NETWORK_UNAVAILABLE`，403（符合规则） | 同左；只读 200 |
| D1 Refresh Token 刷新时网络失败 | 200，执行（偏差） | 403 / `NETWORK_UNAVAILABLE`；本地仍保存 Refresh Token 但不据此授权 |
| D2 Refresh Token 被服务端拒绝（会话已撤销） | 200，执行（偏差） | 403，`UNAUTHENTICATED / SESSION_INVALID`，本机凭据清除，需重新登录；只读 200 |
| E 网络恢复但尚未重新成功验证 | 受限并拒绝 | 仍 `RESTRICTED / NETWORK_UNAVAILABLE`，403（受限状态不发起确认、不自动放行）；只读 200 |
| F 网络恢复并重新验证成功 | 恢复 | `AUTHORIZED`（`verifiedAt` 刷新），200 且受保护操作执行 |
| G 授权门确认行为（桩客户端计数） | 受保护操作 0 次在线确认 | 3 次只读 GET → verify 调用 0 次；2 次受保护操作 → 2 次 verify；3 个并发受保护操作合并为 1 次确认且全部 200 |

**发现的偏差（已修复）**：U3 实施版的授权门只比较 `verifiedAt` 与 300 秒验证周期，`licenseController` 没有任何网络可用性/可达性检测（断网只有在**下一次**验证请求失败时才被发现，定时器间隔为周期/2 = 150 秒）。于是“验证成功后断网（或服务不可达 / 5xx / 刷新失败）→ 周期到达前”的窗口内，受保护操作仍返回 200 并真实执行，等价于把 300 秒验证周期当成 300 秒离线许可，违反“必须联网验证 / 网络断开或无法确认授权状态时进入受限状态 / 不提供离线宽限期”。修复前实测 6 个验收用例失败（`logs/round2-02-baseline-before-product-fix.txt`）。

### 15.4 授权门实际行为（修复后）

判定链（Windows 内测 `localAlpha` 网关，`app` 与 `pass` 两类入口都经过）：

```text
请求 → licenseOperationClass(method, path)
        ├─ read（GET/HEAD/OPTIONS 与显式列出的非创作本机操作）→ 直接放行，不发起网络请求
        └─ protected → gate.confirmProtectedOperation()
                        ├─ 非 AUTHORIZED → 按当前快照拒绝（不发起确认）
                        └─ AUTHORIZED → verifyNow()（verify，必要时先 refresh）→ 以结果快照判定
             拒绝 → 403 { code:403, errorCode:"LICENSE_RESTRICTED", state, reason, message }（下游不执行）
```

- **验证周期**（默认 300 秒）：仅表示定时主动请求服务端的频率（定时器间隔为周期/2）。
- **授权新鲜度**：`verifiedAt` 只由成功的 `login/refresh/verify` 刷新，拒绝路径不刷新；新鲜度检查仍保留为附加上界。
- **网络可用性**：受保护操作放行前必须向中央授权服务在线确认；无法确认即受限。三者不再互相替代，**未引入任何离线宽限期**。
- 确认失败沿用既有失败语义：网络/超时 → `RESTRICTED / NETWORK_UNAVAILABLE`；5xx → `SERVICE_UNAVAILABLE`；结构异常 → `UNEXPECTED_RESPONSE`；会话/令牌失效 → 清理凭据 `UNAUTHENTICATED / SESSION_INVALID`；账号/租户/设备/授权类拒绝沿用原映射。
- 恢复路径不变：定时器重试、UI「重新验证」、重新登录；网络恢复本身不会自动放行。
- 未改 U2 契约（仍只用既有 `login/verify/refresh/logout/devices/revoke`），未改拒绝响应体格式。

### 15.5 补跑回归：命令与结果（全部在 Bun 1.4.4 下）

| 项目 | 命令 | 结果 |
| --- | --- | --- |
| U3 验收场景（新增） | `bun test --tsconfig toonflow/apps/licenseServer/tsconfig.json verification/desktopLicenseAcceptance.test.ts` | **8 pass / 0 fail** |
| U3 `desktopLicense.test.ts` | `bun test --tsconfig toonflow/apps/licenseServer/tsconfig.json verification/desktopLicense.test.ts` | 28 pass / 0 fail |
| U3 `desktopLicenseGateway.test.ts` | `bun test --tsconfig toonflow/apps/server/tsconfig.json verification/desktopLicenseGateway.test.ts` | 2 pass / 0 fail |
| **R2 `controlledModelSafety.test.ts`** | `bun test --tsconfig toonflow/apps/server/tsconfig.json verification/controlledModelSafety.test.ts` | **11 pass / 0 fail**（首轮 1.3.13 为 undici 初始化失败） |
| Local Server 路由回归 | `bun test --tsconfig toonflow/apps/server/tsconfig.json verification/{editing,editingC3,projectModel,creativePlanV2,creativeRuns,klingVideo45,m0Migration,r3MinimalIsolation,r3aProductIdentity,verificationTools}.test.ts`（逐文件执行） | 12 / 4 / 7 / 20 / 21 / 8 / 6 / 12 / 15 / 4，全部 0 fail |
| U2 `licenseService.test.ts` | `bun test --tsconfig toonflow/apps/licenseServer/tsconfig.json verification/licenseService.test.ts` | 23 pass / 0 fail |
| U2 smoke | `bun verification/licenseServiceSmoke.ts` | exit 0（17 步） |
| Node 策略测试 | `node --test verification/creativePolicy.test.ts verification/localGatewayPolicy.test.ts` | 13 pass / 0 fail |
| typecheck | `bun run --cwd toonflow/apps/{desktop,server,web} typecheck` | 均 exit 0 |
| 桌面主进程隔离打包冒烟 | `Bun.build(toonflow/apps/desktop/src/bootstrap.ts)` → 系统临时目录 | success（2 outputs） |
| Bun 1.3.13 交叉复核 | 同 U3 三个测试文件 | 28 / 2 / 8 全部 pass |

首轮失败日志保留未覆盖（`v2-u3-desktop-license-20261222/logs/test-controlledModelSafety.txt`、`data/regression-summary.json`）；本轮补跑结果单独记录在新证据目录 `logs/round2-03-*.txt`。R2 安全闸门语义未改动（`toonflow/packages/modelCatalog/**` 无本轮改动，`controlledModelSafety` 11/11 通过）。

### 15.6 修复记录（最小必要范围）

| 文件 | 修改 | 原因 |
| --- | --- | --- |
| `toonflow/apps/desktop/src/license/licenseGate.ts` | `LicenseGate` 增加 `confirmProtectedOperation(): Promise<LicenseGateDecision>`；`licenseGateRejection` 改为异步并在放行受保护操作前调用在线确认；`licenseGateMiddleware` 等待结果后再 `next()`/写响应，异常交 `next(error)` | 授权门必须完成在线确认才能放行；只读入口在确认之前直接放行 |
| `toonflow/apps/desktop/src/license/licenseController.ts` | 新增 `confirmProtectedOperation()`：`AUTHORIZED` 时调用一次 `verifyNow()`（必要时先刷新）并以后续快照判定；非 `AUTHORIZED` 直接按当前快照拒绝；并发确认合并为一次；确认过程抛错按 `UNEXPECTED_RESPONSE` 受限（fail-closed） | 用既有 `verify/refresh` 通道确认授权状态，不新增服务端接口、不改 U2 契约、不加离线宽限期 |
| `toonflow/apps/desktop/src/connection.ts` | Windows 内测网关中间件改为等待 `licenseGateRejection` 结果后再决定 `app`/`pass` 分流 | 保证 `app` 与 `pass` 两类受保护入口都在在线确认后放行 |
| `verification/desktopLicenseAcceptance.test.ts`（新增） | 8 个验收用例（A/B/B2/C/D1/D2/E-F/G），真实 U2 服务 + 真实 Express 网关 + 真实 DPAPI + 可切换断网/挂起 fetch | 断网与不可达场景的自动化证据，不依赖真实账号或正式授权服务 |
| `verification/desktopLicense.test.ts`、`verification/desktopLicenseGateway.test.ts` | 适配授权门变为异步（等待结果；桩 gate 增加 `confirmProtectedOperation`；复刻网关中间件改为等待） | 接口变更所需的最小测试适配；未放宽任何断言 |
| `verification/README.md` | 补充验收测试命令与说明 | 验证入口文档 |

未修改：`licenseState.ts`、`licenseClient.ts`、`licenseCredentialStore.ts`、`licenseOperationPolicy.ts`、`licenseBridge.ts`、`licenseConfig.ts`；`toonflow/apps/licenseServer/**`（U2 业务规则）、`toonflow/apps/server/**`、`toonflow/packages/modelCatalog/**`（R2 闸门）、`toonflow/packages/multiTenant/**`、安装器与打包脚本、旧 Alpha 目录、既有证据与构建产物。

### 15.7 已知限制

1. §11 第 1 条（Bun 1.3.13 导致 R2 与 Local Server 路由回归无法执行）**本轮已解除**：Bun 1.4.4 下全部通过；首轮失败日志保留。
2. **新增开销**：每个受保护请求多一次到中央授权服务的 `GET /api/license/auth/verify`（必要时含一次刷新）往返；并发请求合并为一次确认。服务端响应慢时，受保护操作最多等待一个请求超时（15 秒）后按失败处理。只读请求不受影响。
3. 在线确认依赖中央授权服务可达：服务不可用即受限（设计如此，不提供离线宽限期）。高频受保护操作会放大对授权服务的请求量；若 U4/U5 需要降低请求量，只能引入**服务端签发的短期确认凭据**，不得以本地时间窗口替代（否则重新变成离线宽限期）。
4. 真实 Electrobun 桌面窗口中的人工 UI 验收（登录对话框、受限提示条、账号与授权面板）仍属 U5，本轮未做。
5. §11 第 3–9 条限制保持不变（未配置授权服务即受限、未执行完整 Electrobun/NSIS 打包、本机管理员可改客户端、刷新令牌轮换响应丢失语义、边界只覆盖 `localAlpha` 网关、DPAPI 为当前用户范围、中文固定文案）。
6. U4 范围（Local Server 全入口矩阵、GET 副作用入口、后台任务恢复、Agent Tool、插件入口）不在本轮，未验证。

### 15.8 最终验收建议

完成定义逐条核对：

- 网络断开或无法确认授权时受保护操作确实被拒绝 —— **满足**（A/B/B2/C/D1/D2，403 `LICENSE_RESTRICTED`，下游未执行）。
- 受限状态下只读浏览仍可用 —— **满足**（各场景 GET 200；只读入口不触发在线确认）。
- 网络恢复后必须重新成功验证才能恢复授权 —— **满足**（E 仍受限；F 验证成功后才恢复）。
- Bun 1.4.4 下受阻回归完成 —— **满足**（R2 11/11、Local Server 路由 11 个文件、U2 23/23 + smoke、typecheck 全部通过）。
- R2 安全闸门没有被削弱 —— **满足**（未改 `packages/modelCatalog/**`；`controlledModelSafety` 11/11）。
- U2 和既有冻结成果没有被破坏 —— **满足**（U2 源码未改、23/23 + smoke；R3 相关回归 12/15 通过；原 U3 证据 `verify-manifest` ok）。
- 证据和报告完整 —— **满足**（本轮追加证据目录 + 本 §15）。

建议：**`EVIDEO_V2_U3_ACCEPTED_WITH_KNOWN_LIMITATIONS`**。

最终状态：`EVIDEO_V2_U3_ACCEPTED_WITH_KNOWN_LIMITATIONS`

本轮完成后停止，**不自动启动 U4**。
