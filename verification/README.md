# eVideo 独立验证

此目录只由负责人显式调用，不被产品源码、构建或安装包引用。验证默认使用隔离的临时数据目录、回环服务和合成输入，不连接真实用户项目、模型配置或凭据。

## 环境检查

使用已核验的官方 `bun@1.4.4` 运行；doctor 会校验运行时版本与 `product/package.json` 的 `packageManager` 一致，并报告当前桌面构建摘要（不通过时退出码为 1）。

```powershell
bun verification/evideoVerify.ts doctor --data-dir "$env:TEMP\evideo-verify-check"
```

如需保护核对，可加 `--formal-data "C:\Users\<user>\AppData\Local\eVideo\data"` 只读记录正式 Model Catalog SQLite/WAL 的摘要；不会读取内容。

## 计划、产物与证据只读检查

```powershell
bun verification/evideoVerify.ts inspect-plan --data-dir "<隔离数据目录>" --workspace "<项目目录>" --plan-id <计划ID> --tasks
bun verification/evideoVerify.ts inspect-files --workspace "<项目目录>" --path "assets/generated/image.png"
bun verification/evideoVerify.ts seal --dir "verification/evidence/<本轮证据>"
bun verification/evideoVerify.ts verify-manifest --dir "verification/evidence/<本轮证据>"
```

- `inspect-plan` 核对步骤产物、`adoptions`（含旧 `adoptedPath`）存在性与 SHA-256；加 `--tasks` 还核对媒体任务状态、请求提示词、产物引用与 checkpoint 文件哈希。`hasProviderTaskId` 仅作诊断字段，不因已知 `WP05-REAL-01` 判失败。
- `seal` 为显式证据目录生成排序的 `evidence-manifest.json`（相对路径、字节数、SHA-256）；`verify-manifest` 只读检测缺失、篡改或多余文件。只允许 `verification/evidence/` 下的目录或系统 TEMP 内 `evideo-verify-*` 临时目录。
- 清理只接受系统临时目录内、名称以 `evideo-verify-` 开头的非符号链接目录。实际 UI 验收必须操作真实应用，并另行保存脱敏截图、动作和未验项；工具不把静态检查或编译结果当作 UI 验收。

## 可复用桌面隔离沙箱

在新建的验收根目录（不要位于正式 AppData 或仓库内）解包当前构建、创建隔离环境、可选注入回环合成 Chat 模型并写入设置/资料模板：

```powershell
bun verification/evideoVerify.ts prepare-desktop `
  --root "C:\Users\<user>\eVideoAcceptance\<新目录>" `
  --archive "product\build\desktop\app\stable-win-x64\eVideo-Setup.tar.zst" `
  --project-name "smoke-project" --synthetic-chat-port 18448
bun verification/evideoVerify.ts start-desktop --root "C:\Users\<user>\eVideoAcceptance\<新目录>"
bun verification/evideoVerify.ts stop-desktop --root "C:\Users\<user>\eVideoAcceptance\<新目录>"
```

`prepare-desktop` 拒绝覆盖已有目录；`start-desktop` 从 `logs/launch-env.json` 应用隔离的 `TOONFLOW_DATA_DIR`/`APPDATA`/`LOCALAPPDATA`/`TEMP`/WebView2 目录；`stop-desktop` 只终止可执行文件位于该根目录下的进程。Computer Use 截图可直接保存到证据目录，随后用 `seal` 封存并在报告中记录动作、未验项与脱敏检查。

## 测试

Node 策略测试（Node 24）：

```powershell
node --test verification/creativePolicy.test.ts verification/localGatewayPolicy.test.ts
```

Bun 1.4.4 测试（需使用官方 `bun@1.4.4`）：

```powershell
bun test --tsconfig product/apps/server/tsconfig.json verification/creativeRuns.test.ts verification/klingVideo45.test.ts verification/verificationTools.test.ts
```

中央授权服务（U2）验证：使用授权服务自己的 tsconfig 解析其 `@/` 别名，只写系统临时目录、只走回环 HTTP：

```powershell
bun test --tsconfig product/apps/licenseServer/tsconfig.json verification/licenseService.test.ts
bun verification/licenseServiceSmoke.ts
```

`verification/licenseServiceSmoke.ts` 在系统临时目录以独立子进程启动 `product/apps/licenseServer/src/index.ts`，用合成租户/账号/设备走一遍登录、两台设备上限、第三台拒绝、用户禁用、设备撤销、刷新、登出，并检查启动日志不含明文凭据；结束后停止进程并删除本次临时目录。

Desktop 授权接入（U3）验证：使用系统临时目录、隔离 U2 服务（回环 HTTP）与当前 Windows 用户真实 DPAPI，不读取正式授权数据库或真实账号：

```powershell
bun test --tsconfig product/apps/licenseServer/tsconfig.json verification/desktopLicense.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/desktopLicenseGateway.test.ts
```

`desktopLicense.test.ts` 覆盖 U2 契约适配、授权服务地址配置、DPAPI 凭据（创建/稳定/损坏/清理/不可用安全失败）、五状态状态机、受保护操作边界，以及真实 U2 服务的隔离集成（设备槽位、重启恢复、账号/租户禁用、设备撤销、授权到期、退出登录、账号切换、断网受限与恢复）。`desktopLicenseGateway.test.ts` 用真实 Express 网关与 `licenseGateMiddleware` 验证受限状态下受保护入口被拒且无副作用、只读浏览与本机握手仍可用。两者都需要 Windows x64（DPAPI）。

U3 验收收口（断网与“无法确认授权状态”场景 A–F）：

```powershell
bun test --tsconfig product/apps/licenseServer/tsconfig.json verification/desktopLicenseAcceptance.test.ts
```

`desktopLicenseAcceptance.test.ts` 用隔离 U2 服务、真实 Express 网关、真实 DPAPI 与可切换断网/挂起 fetch 验证：断网、中央授权服务不可达（连接被拒 / 503）、定期验证超时、Refresh Token 刷新失败时受保护操作被拒绝且无副作用；只读浏览仍可用；网络恢复但未重新验证时仍受限，重新验证成功后才恢复授权；只读入口不触发在线确认，受保护入口每次放行前都在线确认（并发确认合并）。

U3 修订（2026-12-25，测试反馈 FB-01 授权 HTTPS 证书信任）：授权请求默认把「运行时内置根 + Windows 根证书存储」并入 `tls.ca`，TLS 校验失败归类为 `certificate` → `CERTIFICATE_UNTRUSTED`：

```powershell
bun test --tsconfig product/apps/licenseServer/tsconfig.json verification/desktopLicenseTlsTrust.test.ts
```

`desktopLicenseTlsTrust.test.ts` 只用系统临时目录、一次性自建测试 CA（SAN 仅 127.0.0.1，不安装进任何信任存储）与回环 HTTPS 授权服务：验证默认信任集包含 Windows 根存储并随请求携带 `tls.ca`；显式受信任根可完成真实登录；未受信任时归类 `certificate` 且界面提示根证书；已登录后验证遇到证书失败进入可恢复的 `RESTRICTED/CERTIFICATE_UNTRUSTED`。证据 `verification/evidence/v2-license-tls-trust-20261225/`。

`verification/syntheticAgentServer.ts` 是回环合成 Chat 夹具（`EV_SYNTHETIC_PORT`、`EV_SYNTHETIC_LOG`），用于真实桌面验收。

## Local Server 独立授权保护（U4）验证

U4 之后，Local Server 默认处于「授权边界已启用」状态：未注册可信授权来源时受保护操作一律拒绝。因此导入完整 Local Server 的既有路由回归需要显式注入已授权的桩来源（`verification/serverLicenseTestKit.ts` 的 `authorizedLicenseAuthority()`，已在 `editing` / `editingC3` / `m0Migration` / `projectModel` / `r3aProductIdentity` 中注入，并在 `afterAll` 复位）。

```powershell
bun test --tsconfig product/apps/server/tsconfig.json verification/serverLicensePolicy.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/serverLicenseHttpBypass.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/serverLicenseInternalBypass.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/serverLicenseGatewayHandoff.test.ts
bun test --tsconfig product/apps/licenseServer/tsconfig.json verification/serverLicenseIntegration.test.ts
```

- `serverLicensePolicy.test.ts`：入口分类策略（默认拒绝、只读白名单、GET/POST 反直觉分类、路径歧义 fail-closed、`/mcp` 与 `/a2a`）与「路由表 ↔ 白名单」一致性。
- `serverLicenseHttpBypass.test.ts`：直接请求 Local Server（不经过 Desktop）时 56 个受保护入口全部 403 `LICENSE_RESTRICTED` 且无副作用；只读入口 200 且不触发在线确认；请求头/Cookie/请求体伪造无效；授权后成功、失效后立即拒绝；授权来源异常与重启后拒绝。
- `serverLicenseInternalBypass.test.ts`：不经过 HTTP，直接调用 Agent / 工具 / 媒体生成 / FFmpeg / 渲染 / Creative Plan / 任务恢复等内部入口，未授权一律拒绝且无副作用。
- `serverLicenseGatewayHandoff.test.ts`：Desktop 网关与 Local Server 边界衔接（同一次请求只在线确认一次；网关分类较宽松时 Local Server 仍独立确认）。
- `serverLicenseIntegration.test.ts`：独立 U2 实例 + 临时 SQLite + 真实 DPAPI + 真实 Local Server 的隔离真实集成（登录成功 → 受保护操作成功 → 账号禁用 → 拒绝 → 断网拒绝 → 重新验证恢复 → 退出登录拒绝 → 本地项目与素材不变）。

## U4 收口：pluginServer 回环网关安全审查

```powershell
bun test --tsconfig product/apps/server/tsconfig.json verification/serverLicensePluginServerGateway.test.ts
```

- `serverLicensePluginServerGateway.test.ts`：只读调查 + 隔离验证「未授权调用者能否通过 `pluginServer` 网关绕过 U4」。用真实 `createApp` 与真实 `utils/pluginServer` 代码，按真实协议驱动合成插件服务（SSE 收 `request`、`POST /api/pluginServer/message` 回 `response`）。覆盖：未授权时 `/api/pluginServer/{connect,events,message}` 全部 403 且不打开网关；网关只暴露已注册服务的已注册路由（无凭据/错凭据/未注册路径 404）；未授权经网关触发项目写入、媒体生成与任务恢复、Agent 与 Agent 工具、FFmpeg、渲染、Creative Plan 全部 403 且无副作用；已授权链路正常、授权失效后立即拒绝；源码结构守卫（网关只 import 协议与系统模块，控制面无业务模块引用）。网关的 `Bun.serve` 在验证进程内被内存桩替换，**不会**真的在 `0.0.0.0` 上开放端口；可设置 `EV_PLUGIN_GATEWAY_REPORT=<文件>` 让测试写出机器可读明细（凭据与主机地址已脱敏）。

## U5-2 工程缺口关闭验证

```powershell
bun test --tsconfig product/apps/licenseServer/tsconfig.json verification/licenseBuildConfig.test.ts
bun test --tsconfig product/apps/licenseServer/tsconfig.json verification/licenseMigrationSafety.test.ts
bun test --tsconfig product/apps/licenseServer/tsconfig.json verification/licenseReverseProxyBoundary.test.ts
bun test --tsconfig product/apps/licenseServer/tsconfig.json verification/licenseWindowsAcl.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/licenseRestrictedWhitelist.test.ts
bun verification/checkLicenseDataAcl.ts --dir "<隔离授权数据目录>"
```

- `licenseBuildConfig.test.ts`：D-10 发布/开发策略、`SERVICE_NOT_CONFIGURED`、D-12 模板、严格校验、构建参数、Electrobun 白名单与实际构建资源归档断言。
- `licenseMigrationSafety.test.ts`：D-16B 空库、低版本升级、当前版本、高版本拒绝且字节/关键表不变、真实 CLI 诊断。
- `licenseReverseProxyBoundary.test.ts`：D-16A 默认 `trust proxy` 关闭、不同 `X-Forwarded-For` 不能绕过登录限流、反代模板静态边界；未在真实反代验证。
- `licenseWindowsAcl.test.ts`：系统临时目录内的 DACL 实测（服务账号、SYSTEM、Administrators），服务账号读写、既有宽泛 ACE 收紧、检查脚本。
- `licenseRestrictedWhitelist.test.ts`：D-13 既有白名单只读回归；真实 Local Server 下受保护入口 403 且无副作用，设置偏好保存可用。
- `checkLicenseDataAcl.ts`：显式检查给定隔离/部署数据目录的 DACL，输出 JSON；不自动运行、不被产品源码引用。

## U5-L1 内部测试授权准备验证

```powershell
bun test --tsconfig product/apps/licenseServer/tsconfig.json verification/licenseInternalTestReadiness.test.ts
bun test --tsconfig product/apps/licenseServer/tsconfig.json verification/licenseReverseProxyBoundary.test.ts
bun test --tsconfig product/apps/licenseServer/tsconfig.json verification/licenseBuildConfig.test.ts
```

- `licenseInternalTestReadiness.test.ts`：`EV_LICENSE_ENVIRONMENT=internal-test` 的 `127.0.0.1:8092`/独立数据目录约束、Desktop `internal-test` 配置只接受 RFC1918 LAN IPv4 + 显式 HTTPS 测试端口、发布策略忽略运行时覆盖、`V2.0.0 Internal Test Build` 构建标识、反代六条客户端路由与 U2 实际路由对应、管理 API/health 不经代理、PowerShell 脚本语法与防火墙/证书/生命周期静态安全边界、负责人输入模板无秘密、文档路线收口。只使用临时目录、合成私网 IPv4 和静态模板，不启动长期服务、不修改防火墙、不生成证书、不构建安装包。
- `licenseReverseProxyBoundary.test.ts`：保持 Express `trust proxy` 未设置、轮换 `X-Forwarded-For` 不能绕过登录限流，并验证 U5-L1 反代模板只按真实 TCP 对端限流、精确白名单、默认 404。
- `licenseBuildConfig.test.ts`：既有 `production|isolated` 构建配置回归；U5-L1 新增的 `internal-test` 校验与发布策略见新测试。
- 这些验证不等于真实 nginx、真实证书、真实 LAN、真实防火墙或真实 UI/安装包验收。

## U5-L3A 授权服务内置 HTTPS 验证（D-RR-23）

```powershell
bun test --tsconfig product/apps/licenseServer/tsconfig.json verification/licenseBuiltInHttps.test.ts
bun test --tsconfig product/apps/licenseServer/tsconfig.json verification/licenseLifecycleTls.test.ts
bun test --tsconfig product/apps/licenseServer/tsconfig.json verification/licenseService.test.ts verification/licenseReverseProxyBoundary.test.ts verification/licenseInternalTestReadiness.test.ts verification/licenseBuildConfig.test.ts verification/licenseMigrationSafety.test.ts verification/licenseWindowsAcl.test.ts
bun verification/licenseServiceSmoke.ts
```

- `licenseBuiltInHttps.test.ts`（新增，9 项）：`EV_LICENSE_TLS_CERT_FILE` / `EV_LICENSE_TLS_KEY_FILE` 成对要求、绝对路径与仓库外检查、目录/符号链接/缺失/空/超限/同文件/UNC 拒绝、`internal-test` TLS 监听矩阵（仅 `127.0.0.1` 或 RFC1918 IPv4 + 1024–65535 非 8092）、未配置 TLS 时 LAN 监听仍拒绝、真实 HTTPS 握手成功、明文 HTTP 打 TLS 端口失败、TLS 1.1 被拒（最低 1.2）、不受信任证书被客户端拒绝、`request.ip` 为真实 TCP 对端且伪造转发头不能绕过登录限流、TLS 下管理员/登录/设备激活/验证流程、管理路由仅本机可达（LAN 来源一律 404，本机仍需 Bearer）、源码守卫。
- `licenseLifecycleTls.test.ts`（新增，4 项）：生命周期脚本 PowerShell 语法解析与静态边界（参数、TLS 环境变量、只按 PID 身份终止、不跳过证书校验）、TLS 模式 Start/Status/Health/Stop 实测（回环随机端口 + 一次性测试证书）、参数缺失/不匹配/不安全路径明确失败、伪造指向 PID 9544 的 PID 文件不会终止受保护实例（前后快照比对）。
- `licenseTlsTestKit.ts`：只在系统临时目录生成一次性测试 CA 与服务器证书（SAN 仅 `127.0.0.1`）并分配回环端口；不写仓库、不安装信任、不用于部署。
- 这些验证**只监听 `127.0.0.1`**：不部署授权服务、不监听 LAN、不生成正式证书、不安装根证书、不创建真实账号、不改防火墙；证书信任（`D-RR-24` 的 T1/T1b）仍需负责人在真实主机执行。
- 证据：`verification/evidence/v2-u5-l3a-builtin-https-20261224/`（已 `seal` / `verify-manifest`）。
## 产品成熟度 M1：真实 LLM 创作 Agent 验证

```powershell
bun test --tsconfig product/apps/server/tsconfig.json verification/controlledModelSafety.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/m1RealChatAgent.test.ts
bun verification/m1RealChatAcceptance.ts --report "<输出摘要 JSON 路径>"
```

- `controlledModelSafety.test.ts`：按 `R2_CONTROLLED_MODEL_SAFETY_POLICY_REVISED` 重写——受控内测只放行真实 `chat`，真实图片/视频/识图/转写、连接测试、任务测试、UNKNOWN 恢复仍被拒绝；合成对话不再是对话默认模型（旧默认会被清除）；真实对话模型可解析且解析不发请求；V1 迁移的对话模型可用、凭据保留。
- `m1RealChatAgent.test.ts`：确定性回环对话服务（不连外网）下走完 真实 Chat → `listMediaModels` → `submitCreativePlanV2` → 确认 → `executeCreativePlan` → `project.json` 故事/镜头/素材；覆盖工具参数 Schema 校验、重复执行保护、模型错误无副作用、媒体与 Agent 间接媒体被拒绝、未授权 403 不调用模型。
- `m1RealChatAcceptance.ts`：负责人显式调用。只读复用负责人本机 V1 已配置的对话模型与 DPAPI 凭据（复制到临时目录读取、进程内解密、不打印不落盘），在系统临时目录启动隔离 Local Server，验证真实 LLM 多轮对话 → Creative Plan → 确认 → 受控工具执行 → 项目持久化、媒体阶段只能选用本机合成模型、错误凭据返回原因。证据见 `verification/evidence/v2-m1-real-llm-creative-agent-20261223/`。

## 模型配置目录 ACL 默认根修复回归（2026-12-23）

```powershell
bun test verification/modelCatalogAclDefaultRoot.test.ts
```

- `modelCatalogAclDefaultRoot.test.ts`：用已构建的 `modelCatalogAcl.exe`（或 `EV_MODEL_CATALOG_ACL_HELPER` 指向的 helper）在系统临时目录验证：含 `data\license\licenseCredentials.json` 的真实登录后布局 `ensure` 通过；未知兄弟条目（目录/文件）不阻塞；`localModelCatalog` 内未知文件仍被拒绝（`CATALOG_DIRECTORY_NOT_DEDICATED`）；兄弟路径为 junction 时仍被拒绝。与 `r3MinimalIsolation.test.ts` 的 ACL 用例互补。

## 产品成熟度 M2：创作计划卡产品化验证

```powershell
bun test --tsconfig product/apps/server/tsconfig.json verification/m2PlanCardProductization.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/m1RealChatAgent.test.ts
```

- `m2PlanCardProductization.test.ts`：用户可见 `contentVersion` 只随修改计划递增（确认/拒绝/执行只推进内部 `revision`）；同一对话重新提交计划时旧计划被取消并记录 `supersedes`/`supersededBy`；已执行完成的计划不被改写；受控内测真实图片步骤被策略阻止后视图标记 `blockedByPolicy` 且不产生媒体任务记录；`defaultCandidates` 在 `buildScope=production` 下只有同步受控内测判定后才包含本机合成默认值（展示修复的判定逻辑）。
- `m1RealChatAgent.test.ts`（新增 1 用例）：计划确认触发的内部指令以 `origin: "planConfirmation"` 记录，`userMessage` 事件与 `/api/agent/get` 回读一致，普通消息不带来源，内部指令不参与会话命名，非法来源被参数校验拒绝。
- 证据见 `verification/evidence/v2-m2-plan-card-productization-20261223/`。界面呈现（计划卡文案与布局、系统提示、默认模型下拉、模型按钮窄窗口）仍需负责人在真实桌面环境验收，不由这些自动化结果替代。

## 产品成熟度 M3：项目内容视图与主画布产品化验证

```powershell
bun test --tsconfig product/apps/server/tsconfig.json verification/m3ProjectContentWorkspace.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/m2PlanCardProductization.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/projectModel.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/m1RealChatAgent.test.ts
```

- `m3ProjectContentWorkspace.test.ts`：项目内容只读视图模型（`product/apps/web/src/lib/projectContentModel.ts`，纯函数）+ 真实工程数据端到端。覆盖：空工程空状态与「从对话开始创作故事」引导（M3-T01）；导航分类/计数/镜头编号顺序与渲染文本不含 id、哈希、路径（M3-T02~T05/T13）；镜头关联场景/角色/素材与缺失引用不显示（M3-T06/T10）；下一步引导随工程状态推进、不重复推荐、涉及真实媒体时如实说明限制（M3-03）；过期响应/项目切换/选中项失效（M3-T08）；联动事件判定（M3-T07）；确定性回环对话服务 + 本机合成图片模型的真实创作闭环与对话修改镜头（M3-T02~T07）；两个工程互不串用与重启恢复（M3-T08/T09）；损坏工程文件与缺失素材文件的明确反馈（M3-T11/T10）。
- 证据见 `verification/evidence/v2-m3-project-content-workspace-20261223/`。M3-T12（窄窗口布局）与其余真实桌面 UI 呈现仍需负责人在真实桌面环境验收，不由这些自动化结果替代。

## 产品成熟度 M4：品牌、文案与国际化产品化验证

```powershell
bun test --tsconfig product/apps/server/tsconfig.json verification/m4BrandCopyI18n.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/m1RealChatAgent.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/m2PlanCardProductization.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/m3ProjectContentWorkspace.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/m0Migration.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/projectModel.test.ts
```

- `m4BrandCopyI18n.test.ts`（新增）：用户可见通知/产品身份与默认系统提示词；主要 V2 文件英文无缺译、非英文缺译回退英文、简体中文保持原文；剪辑计划卡秒级编辑/缩略图/片段预览/技术信息折叠；版权与许可保留。
- 本轮同时完成 `i18n` / `web` / `server` / `desktop` typecheck 与隔离临时目录 Web 构建冒烟；未构建正式安装包、未安装、未做真实桌面验收。M4 已知限制与真实桌面验收项见 `docs/eVideoV2ProductMaturityM4Report.md`。

## 产品成熟度 M5：交互式新手导览、本机视频登记与成片状态验证

```powershell
bun test --tsconfig product/apps/server/tsconfig.json verification/m5ProductMaturity.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/m4BrandCopyI18n.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/m3ProjectContentWorkspace.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/m2PlanCardProductization.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/m1RealChatAgent.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/projectModel.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/editing.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/editingC3.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/creativePlanV2.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/creativeRuns.test.ts
```

- `m5ProductMaturity.test.ts`（新增）：D1 计划卡语义文案；D2 本机视频登记前端规则 + 既有 `POST /api/project/registerAsset` 端到端（登记 / 重复 / 过期 revision / 缺失 / 禁止路径）；D3 导览状态按 campaign 隔离（手动重播不重置自动播放、跳过不影响未来、版本升级不触发）；D4 控制器导航与目标缺失安全恢复、功能更新导览登记机制、交互锁与宿主源码约束（遮罩与高亮层不透传点击、inert、focus trap、capture guard、结束清除、无第三方 Tour 框架）；D6/WP3 成片阶段映射与渲染结束自动刷新；WP4 恢复提示与离开确认；WP1 首次进入与 `homeDirectory` 本机记忆；新增文案的 i18n 覆盖与回退。
- 本轮同时完成 `i18n` / `web` / `server` / `desktop` typecheck、隔离临时目录 Web 构建冒烟与 `i18n extract`（5854 条消息、`en.json` 4918 键）；未构建正式安装包、未安装、未做真实桌面走查。M5 已知限制与真实桌面验收项见 `docs/eVideoV2ProductMaturityM5Plan.md` 第 7 节。

### M5 收尾（`EVIDEO-V2-M5-TOUR-RESUME-AND-DESKTOP-ACCEPTANCE-PREP`）

`m5ProductMaturity.test.ts` 由 11 项增至 15 项，新增 4 项（同一命令运行，无需新增测试文件）：

- D3 异常中断恢复状态机：未开始自动启动；路由未就绪 / 主锚点未渲染暂缓；自动开始后写进度；中断后从记录的步骤恢复；恢复时目标不存在 → 安全回退起始步骤；目标与起始步骤都不可用 → 暂缓；完成 / 跳过清进度且不再自动播放；手动重播不写进度、不改自动播放记录；旧版本状态不重复弹出；持久化往返；revision 升级后旧进度失效。
- D3 控制器恢复：从上次步骤进入、运行中拒绝重复开始、恢复后可正常完成、原步骤 `missing` / `hidden` 回退起始步骤、步骤 id 不存在时按记录下标定位、全部不可用时不启动也不记录完成或跳过。
- D3 宿主约束（源码断言）：只有自动导览写进度（`controller.isManual` 直接返回）、异常结束只进 `sessionStopped`、自动开始 / 恢复统一走 `decideAutoStart`、路由 / 项目 / 锚点触发 + 有限次重试、无 `setInterval`、单个 `TourController`、新建锁前先释放旧锁、卸载时移除监听与定时器。
- D2 同名文件冲突：目标名 `-2` / `-3` 递增、大小写不敏感、同名不同扩展名各自独立、`EEXIST` 识别；对话框避让项目内已有文件并在独占写入撞名时换名重试；真实临时工程端到端（不覆盖既有文件、原始素材受保护、并发独占写与并发登记只有一个成功、失败后 revision 与素材数量不变、复制成功但登记失败的文件不被当作素材）。

本轮定向验证：`m5ProductMaturity` 15 pass、`m4BrandCopyI18n` 4 pass、`m3ProjectContentWorkspace` 9 pass、`web` typecheck exit 0、隔离临时目录 Web 构建冒烟 exit 0（1151 个文件 / 36,372,468 bytes）。证据见 `verification/evidence/v2-m5-tour-resume-20261223/`（已 `seal` / `verify-manifest`）。真实桌面走查清单见 `docs/eVideoV2M5DesktopAcceptanceChecklist.md`（已准备、尚未执行）。

### M5 验收缺陷修复（`EVIDEO-V2-M5-ACCEPTANCE-DEFECT-CLOSURE`）

```powershell
bun test verification/m5DefectClosure.test.ts
bun test verification/m5ProductMaturity.test.ts
bun test verification/m2PlanCardProductization.test.ts
bun test verification/m4BrandCopyI18n.test.ts
bun test verification/m3ProjectContentWorkspace.test.ts
bun test verification/m1RealChatAgent.test.ts
bun test verification/projectModel.test.ts
bun test verification/m0Migration.test.ts
bun test verification/editing.test.ts
bun test verification/editingC3.test.ts
bun test verification/creativePlanV2.test.ts
bun test verification/creativeRuns.test.ts
```

- `m5DefectClosure.test.ts`（新增，8 项）：D-01 全新工程写入边界（服务端初始化 `assets/videos`、独占写入、哈希与磁盘一致、已登记原始素材受保护、未登记同名文件 `EEXIST`、同名不同扩展名、Windows 大小写不敏感）；D-01 并发与失败边界（并发独占写只有一个成功、并发建目录都成功、目标被文件占用 `EPATHBLOCKED`、越界 400、非独占保存不建目录、过期 revision 与并发登记不改工程）；D-02 设备级持久化往返（完成 / 跳过 / 中断恢复 / 手动重播 / 旧 localStorage 兼容迁移 / 设备级优先）；D-02 持久化位置与 `settings.stores` 桶适配器往返（原样字符串、不删除其它界面状态）；D-03 双原因；D-04 计划替代广播与卡片重读；D-07 待送达需求暂缓导览 + 面板收起不降级为失败；D-05 停止语义（真实 Local Server + 慢回复合成模型：`/api/agent/stop` 与中止 SSE 两条路径都只留 `stopReason: aborted` 空记录）。
- 本轮同时完成 `server` / `web` / `desktop` / `i18n` typecheck 与隔离临时目录 Web 构建冒烟（exit 0，1152 文件 / 36,375,426 bytes）；未构建正式安装包、未 commit / push。
- 真实桌面（开发机、隔离环境、回环授权）已验证 D-01、D-02 与 D-03；证据见 `verification/evidence/v2-m5-defect-closure-20261223/`（已 `seal` / `verify-manifest`）；报告见 `docs/eVideoV2M5AcceptanceDefectClosureReport.md`。

## V2.0 RR14 真实能力收口 + HappyWan 接入（EVIDEO-V2-RR14）

```powershell
bun test --tsconfig product/apps/server/tsconfig.json verification/controlledModelSafety.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/klingVideo45.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/happywanVideo.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/rr14RealCapabilityClosure.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/m1RealChatAgent.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/m2PlanCardProductization.test.ts
```

- `happywanVideo.test.ts`（新增，11 项）：HappyWan / HappyWan Prime 目录与参数边界；文生视频、图生视频（首帧/首尾帧）、多参考图、视频编辑/延长（`reference_video` + `seconds: -1` + `adaptive`）的请求映射；提交前参数校验（本地文件、混用素材、越界时长/分辨率/比例、adaptive 误用）；失败/取消状态映射；完成但无 `url` 时走 `/v1/videos/{id}/content`；查询失败进入 unknown 后**恢复只查询不重提**；创建响应丢失无任务 ID 时拒绝重提；结果下载只允许阿里云 OSS 许可域名并校验公网解析；连接测试 `GET /v1/models` 不创建任务且错误信息不回显 API Key。全部使用回环服务与合成数据。
- `rr14RealCapabilityClosure.test.ts`（新增，8 项）：受控内测真实能力白名单（chat/vision/image/video，transcription 不在内）；Vision 声明与执行门控一致（未声明 `vision` 时不注册图片输入、运行时拒绝图片内容）；`klingVideoOmni` 适配器注册清理与旧 v2 目录修复；`WP05-REAL-01` checkpoint 持久化（`providerTaskId`/`remoteStatus`/`usage`/`billing` 落盘）；真实连接测试与真实模型发现（`GET /models`）；用户可选能力只含有真实适配器的能力；HappyWan 在受控内测放行；默认模型候选。
- 以上验证只证明代码实现与自动化行为，**不包含任何真实模型调用证据**；真实模型验收须负责人授权后另行执行。

## V2.0 RR-30/32/33 发布前产品收口（EVIDEO-V2-RR30-32-33）

```powershell
bun test --tsconfig product/apps/server/tsconfig.json verification/rr30PreReleaseProductClosure.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/rr33CredentialSecurityRegression.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/controlledModelSafety.test.ts
bun test --tsconfig product/apps/server/tsconfig.json verification/rr14RealCapabilityClosure.test.ts
```

- `rr30PreReleaseProductClosure.test.ts`（新增，6 项）：正式桌面路径默认不启动/不种入合成回环（显式 `EVIDEO_ENABLE_SYNTHETIC_TEST_MODELS=1` 才启用）；`simulatedModels`/`inspectLoopbackModels` 仅测试夹具调用；verification 显式种子化仍可运行；无假预览发现/`demo-*`/测试域名占位；能力入口与真实能力矩阵一致；品牌清理与 MIT/归属保护同时成立。
- `rr33CredentialSecurityRegression.test.ts`（新增，4 项 / 12 个回归子项）：隔离生产 store + 真实 Windows DPAPI + 生产 ACL；新增/保留/替换/清除/重启一致；Chat 与 HappyWan 不串用；清除后状态与 UI 测试缓存同步；快照/SQLite/错误/日志/ZIP 不泄露合成 Key 或 Bearer；项目数据 SHA-256 不变；模型目录路径导出被拒绝。不记录任何密钥值，不读取真实凭据。
- 本轮同时完成既有定向回归、Server/Desktop/Web typecheck、隔离临时目录 Web 构建冒烟与隔离 V2 dev 桌面宿主默认目录检查（0 连接/0 模型/0 默认项/0 凭据状态，无合成种子）。合计 154 pass / 0 fail；未调用真实模型、未构建正式安装包、未做干净机安装。
- 证据：`verification/evidence/v2-rr30-32-33-pre-release-closure-20261224/`（已 `seal` / `verify-manifest`，36 个文件）；报告：`docs/eVideoV2ReleaseReadinessInventory.md` 第 17 节、`docs/eVideoV2RealModelCapabilityMatrix.md` 第 15 节。
