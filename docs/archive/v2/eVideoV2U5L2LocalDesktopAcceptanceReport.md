# eVideo V2 U5-L2 本机 Desktop 授权人工验收报告

任务编号：`EVIDEO-V2-U5-L2-LOCAL-DESKTOP-ACCEPTANCE`

最终状态：`EVIDEO_V2_U5_L2_LOCAL_DESKTOP_ACCEPTANCE_COMPLETE_PENDING_OWNER_ACCEPTANCE`

性质：本轮完成 U5-L2 的**工程准备与可自动化验证**（隔离 internal-test 授权服务真实启动、测试租户/账号、WP3 设备与授权管理、Desktop 授权模块回环前置验证），并给出负责人真实 Desktop 人工验收（WP2/WP4/WP5）的操作单。**负责人尚未在真实 Electrobun 窗口完成登录、重启恢复、服务停止/恢复与受限操作**，因此 WP2/WP4/WP5 的 UI 结论标记为 `PENDING_OWNER_MANUAL_ACCEPTANCE`，本轮不宣称整个 U5-L2 已通过。

---

## 1. 结论摘要

1. **License Server 可在本机正常启动**：用 U5-L1 生命周期脚本在 `127.0.0.1:8092` 启动 `EV_LICENSE_ENVIRONMENT=internal-test` 实例（仓库外独立数据目录、独立 SQLite），`Status`/`Health` 通过，监听地址只有 `127.0.0.1`，数据目录 DACL 检查 `ok=true`。
2. **发现并最小修复 1 处阻断缺陷**：U5-L1 的 `Manage-InternalTestLicenseServer.ps1` 在 Windows PowerShell 5.1 下 `Get-Content` 按 ANSI 读取无 BOM 的 `toonflow/package.json`，中文描述导致 `ConvertFrom-Json` 失败 → `Start`/`Restart` 直接报 “Cannot read the pinned bun version”。已加 `-Encoding UTF8`（1 行）修复，U5-L1 静态就绪回归仍 8/8 通过（§8）。
3. **WP3 全部通过**（真实回环 HTTP + 真实 SQLite，非桩）：两台设备上限、第三台 `DEVICE_LIMIT_REACHED`、设备撤销后验证/刷新 `DEVICE_REVOKED` 且释放槽位、用户禁用 `USER_DISABLED`、租户禁用 `TENANT_DISABLED`、授权到期 `ENTITLEMENT_EXPIRED`、管理员延期后重新授权，另有“延期必须晚于当前到期时间”的负向校验。
4. **WP2/WP4 的自动化前置验证通过**（真实 Desktop 授权模块 `licenseController`/`licenseCredentialStore`/`licenseGate` + 当前用户真实 DPAPI + 真实 8092 服务）：登录 → `AUTHORIZED`；Refresh Token/deviceKey 仅以 DPAPI 保护落盘；独立子进程（等价“退出并重新启动 Desktop”）只凭 DPAPI 凭据恢复 `AUTHORIZED`；服务停止后受保护操作在线确认失败进入 `RESTRICTED/NETWORK_UNAVAILABLE`；服务重启后 `verifyNow` 恢复 `AUTHORIZED`，受保护入口再次放行。
5. **WP5 的代表性入口分类在受限态成立**：`GET /api/project/get`、`GET /api/assets/list`、`GET /api/agent/list` 放行；`POST /api/project/save`、`POST /api/assets/save`、`POST /api/ai/media/generate`、`POST /api/agent/create`、`POST /api/ffmpeg/execute`、`POST /api/editing/render/start` 全部 `403 LICENSE_RESTRICTED`。真实 HTTP 路由级“无副作用”证据引用既有 U4 自动化证据，本轮未重复执行。
6. **仍未完成（人工）**：真实 Desktop 窗口的登录与身份展示、退出重启后的授权恢复、真实 UI 下的服务停止/恢复与受限态只读/创作拒绝观察 —— 见 §11 操作单与 §10 待确认事项。
7. **负责人首次启动 Desktop 失败已跟进修复**（§8.2，证据 `verification/evidence/v2-u5-l2-desktop-dev-launch-fix-20261223/`）：B1 内层构建用了 PATH 上的 Bun 1.3.13 而崩溃（会话 PATH 前置锁定 1.4.4 即可，不改仓库）；B2 V2 开发构建的 `version.json.name` 保留空格导致产品身份校验 fail-closed（dev 模式比较忽略空白，正式/打包路径未放宽）。修复后开发窗口已成功启动并显示登录对话框，等待负责人登录。

---

## 2. Git 基线、工作区保护与工具链

- 分支 `V1.0.0.0_dev`，HEAD `aeab5405adaf485846fe57a980b515734db00d8e`，upstream `origin/V1.0.0.0_dev`（ahead 9）；暂存 0、stash 0、无 merge/rebase/cherry-pick；单 worktree。
- 开工前工作区与 U5-L1 收尾快照**逐项一致**（`git status --porcelain=v2` 129 条条目，无新增/删除/差异）→ **无其他开发者并行修改迹象**。
- 本轮只做增量：新增 1 份报告、2 个证据目录（`…acceptance-20261223`、跟进 `…dev-launch-fix-20261223`），并修改 3 个源码/测试文件（§8.1 的 U5-L1 脚本 1 行、§8.2 的 2 个身份校验文件 + 1 个回归测试断言；均为已存在的未跟踪/已修改文件，不改变已跟踪修改计数）。全程未执行 `git clean/reset/restore/checkout/rebase/merge/commit/push/stash`；未改动 `toonflow/bun.lock`、`packageManager`、依赖或持久 PATH。
- 工具链：锁定 `bun@1.4.4`（`D:\DevHome\.bun\versions\1.4.4\bun.exe`，与 `toonflow/package.json` 的 `packageManager` 一致；PATH 上的 `bun` 仍为 1.3.13，未用于本轮）；Node v24.19.0；Git 2.34.1；Windows NT 10.0.26300（x64）；PowerShell 7.7.0 + Windows PowerShell 5.1。
- 受保护产物（`data/protected-*.json`）：
  - 13 个既有证据目录（R3 ×5、R3A、U2、U3 ×2、U4 ×2、U5-2、U5-L1）`verify-manifest` 全部 `ok=true`，无缺失/篡改/多余文件。
  - R3 安装包 SHA-256 与历史一致：V1 `73ad915a…cabbf`、V2 `613917bd…642f3`。
  - 主工作区 V2 构建制品（`toonflow/build/desktop/products/v2/**` 6 项）大小/时间与 U5-L1 记录一致，未重建、未覆盖。
- 机器可读记录：`data/git-baseline.json`、`data/toolchain.json`、`data/protected-evidence-verification.json`、`data/protected-installers.json`、`data/protected-main-artifacts.json`、`data/final-worktree.json`。

---

## 3. WP1 隔离本机测试环境

| 项 | 值 |
| --- | --- |
| 授权服务 | `EV_LICENSE_ENVIRONMENT=internal-test`，`http://127.0.0.1:8092`（仅回环；`Status` 报告 `loopbackOnly=true`，`Get-NetTCPConnection` 仅 `127.0.0.1`） |
| 数据目录（仓库外） | `C:\Users\love_\eVideoAcceptance\u5l2-license-internal-test-20261223` |
| 数据库 | 该目录下独立 `license.sqlite`（WAL），未触碰任何现有用户数据目录或 `toonflow/data` |
| DACL | 服务启动时收紧；`verification/checkLicenseDataAcl.ts` → `ok=true`（当前用户 SID + SYSTEM + Administrators） |
| 管理员凭据 | 仅在本轮进程内存中随机生成、经进程环境变量传给生命周期脚本；未写入仓库/证据/日志；脚本输出与日志无凭据 |
| 启动方式 | U5-L1 `Manage-InternalTestLicenseServer.ps1 -Action Start -BunPath <1.4.4> -DataDirectory <上表目录>` |
| 测试租户 | `U5-L2 本机人工验收租户 20261223`（active） |
| 测试账号 | `u5l2-owner-20261223`，固定到期日 **2027-01-31 23:59:59 +08:00**（`1801411199000`），当前 0 台占用设备（两个槽位留给人工验收） |
| 自动化专用账号 | `u5l2-expiry-auto-20261223`（到期场景，创建后 40 s 到期，延期回同一固定到期日） |
| 负责人交接 | 合成账号口令只写在隔离目录的 `owner-handoff.json`（同目录受 DACL 保护），**不在仓库、本报告或任何日志中** |
| 当前状态 | 授权服务**仍在运行**（`Status ok=true`）；停止方式见 §11 |

日志与证据：`logs/01-server-start.txt`、`02-server-status.txt`、`03-server-health.txt`、`04-license-data-acl.txt`、`data/listener-8092.json`、`data/summary.json`。

---

## 4. WP2 Desktop 登录验收

**真实 UI 状态：`PENDING_OWNER_MANUAL_ACCEPTANCE`（负责人尚未在真实 Electrobun 窗口操作）。**

本轮提供的自动化前置验证（真实产品模块 + 真实 DPAPI + 真实 8092 服务，位于系统临时目录的隔离凭据目录，用后删除）：

| 步骤 | 结果 |
| --- | --- |
| `wp2-desktop-start` 客户端启动并生成 DPAPI `deviceKey` | PASS |
| `wp2-desktop-login` 登录成功，`AUTHORIZED/NONE`，账号=`u5l2-owner-20261223`、`deviceSlot=1`、到期日=固定到期日、`credentialProtection=dpapi`、`serviceConfigured=true` | PASS |
| `wp2-dpapi-credential-file` 凭据文件 894 B、`schemaVersion=1`，`deviceKey.protected` 与 `refresh.protected` 均为 DPAPI 保护值；不含明文口令、无 Access Token 字段 | PASS |
| `wp2-desktop-restart-restore` 独立子进程（新进程 = 重启 Desktop）仅凭 DPAPI 凭据恢复：`AUTHENTICATING/RESTORING → AUTHORIZED/NONE`，同一账号、`deviceSlot=1`（137 ms） | PASS |
| `wp2-credential-directory-cleanup` 临时凭据目录已删除 | PASS |

说明：自动化只证明 **授权客户端模块与 DPAPI 的真实行为**；登录对话框、授权身份展示、受限提示条、账号/授权面板的**视觉与交互**必须由负责人按 §11 在真实 Desktop 中确认，本轮不代替人工验收结论。

---

## 5. WP3 设备额度与基本授权管理（真实回环 HTTP）

全部针对隔离 8092 实例、真实 SQLite；合成设备键与合成口令。日志 `logs/05-live-acceptance.txt`，机器可读 `data/live-acceptance-results.json`。

| 用例 | 期望 | 实测 |
| --- | --- | --- |
| 设备 1 登录 | 200，`authorized=true`，slot 1 | PASS |
| 设备 2 登录 | 200，slot 2 | PASS |
| 设备列表 | `activeCount=2`、`maxDevices=2`、2 台设备 | PASS |
| 第三台设备登录 | 403 `DEVICE_LIMIT_REACHED` | PASS |
| 撤销前验证（设备 1） | 200 `authorized=true` | PASS |
| 管理员撤销设备 1 | 200，`device.status=revoked` | PASS |
| 设备撤销后下一次验证 | 403 `DEVICE_REVOKED` | PASS |
| 设备撤销后刷新令牌 | 403 `DEVICE_REVOKED` | PASS |
| 槽位释放后第三台设备登录 | 200，slot 1 | PASS |
| 用户禁用后验证 / 登录 | 403 `USER_DISABLED`（两者） | PASS |
| 用户重新启用 | 200 `authorized=true` | PASS |
| 租户禁用后验证 / 登录 | 403 `TENANT_DISABLED`（两者） | PASS |
| 租户重新启用 | 200 `authorized=true` | PASS |
| 授权到期（创建后 40 s） | 到期后验证 403 `ENTITLEMENT_EXPIRED`，刷新 403 `ENTITLEMENT_EXPIRED` | PASS |
| 管理员延期 | 200，新到期日=固定到期日；重新登录 200 且验证 200 | PASS |
| 延期负向校验 | 早于当前到期时间 → 400 `INVALID_EXTENSION` | PASS |
| 收尾释放设备槽位 | 账号 `activeCount=0`（交接前/交接后各一次） | PASS |

合计 **34/34 PASS**（含 WP1/WP2/WP4/WP5 的自动化步骤）。

---

## 6. WP4 服务停止与恢复

**真实 UI 状态：`PENDING_OWNER_MANUAL_ACCEPTANCE`。** 自动化前置（真实 8092 服务 + 真实 Desktop 授权模块）：

| 步骤 | 实测 | 耗时 |
| --- | --- | --- |
| `wp4-server-stop` 生命周期脚本 `Stop` | 成功（`stopped=true`） | 1014 ms |
| `wp4-restricted-on-service-down` 受保护操作在线确认 | `allowed=false`，`RESTRICTED / NETWORK_UNAVAILABLE` | 停止完成后 **1 ms** 检出（连接被拒立即失败） |
| `wp4-server-restart` 生命周期脚本 `Start` | 成功且健康（新 PID） | 1371 ms |
| `wp4-recover-after-service-restart` `verifyNow` | `AUTHORIZED / NONE`，受保护操作再次放行 | 重启后 **9 ms** 恢复（首试即成功） |

状态迁移（`onLog`，脱敏）：`UNAUTHENTICATED/NOT_AUTHENTICATED → AUTHENTICATING/AUTHENTICATING → AUTHORIZED/NONE → RESTRICTED/NETWORK_UNAVAILABLE → AUTHORIZED/NONE`。

产品语义提醒（负责人观察时对照）：验证周期默认 300 s，定时器间隔为周期/2（150 s）；**任一受保护操作都会先在线确认**，因此“停服后下一次受保护操作”会立即进入受限，无需等到定时器。真实 Desktop 的受限提示与恢复由负责人记录实际耗时（§11）。

---

## 7. WP5 受限状态代表性操作

**真实 UI 状态：`PENDING_OWNER_MANUAL_ACCEPTANCE`。** 本轮在受限状态下用 Desktop 网关授权门 `licenseGateRejection` 复核代表性入口分类（`data/live-acceptance-results.json` 的 `gateMatrix.restricted`）：

| 入口 | 分类 | 受限态结果 |
| --- | --- | --- |
| `GET /api/project/get`、`GET /api/assets/list`、`GET /api/agent/list` | 只读浏览 | 放行 |
| `POST /api/project/save`（项目写入） | 受保护 | 403 `LICENSE_RESTRICTED`（`RESTRICTED/NETWORK_UNAVAILABLE`） |
| `POST /api/assets/save`（素材写入） | 受保护 | 403 `LICENSE_RESTRICTED` |
| `POST /api/ai/media/generate`（媒体生成） | 受保护 | 403 `LICENSE_RESTRICTED` |
| `POST /api/agent/create`（Agent 创作） | 受保护 | 403 `LICENSE_RESTRICTED` |
| `POST /api/ffmpeg/execute`（FFmpeg） | 受保护 | 403 `LICENSE_RESTRICTED` |
| `POST /api/editing/render/start`（剪辑渲染） | 受保护 | 403 `LICENSE_RESTRICTED` |
| 授权恢复后同一组入口 | — | 全部放行（`wp5-authorized-protected-allowed` PASS） |

“拒绝且无文件/媒体/任务副作用”的路由级与内部入口级证据引用既有自动化（本轮未重复执行）：

- `verification/serverLicenseHttpBypass.test.ts`（56 个受保护入口 403 且无副作用）、`serverLicenseInternalBypass.test.ts`（Agent/工具/媒体生成/FFmpeg/渲染/Creative Plan 内部入口）、`licenseRestrictedWhitelist.test.ts`（D-13 只读白名单回归）—— 证据见 `verification/evidence/v2-u4-local-server-license-20261222/`、`v2-u5-2-engineering-gap-closure-20261223/`。
- Desktop 网关层：`verification/desktopLicenseGateway.test.ts`、`verification/desktopLicenseAcceptance.test.ts`（场景 A–G）—— 证据见 `v2-u3-desktop-license-acceptance-20261222/`。

---

## 8. 产品侧修改（阻断修复）

### 8.1 U5-L1 生命周期脚本在 Windows PowerShell 5.1 下无法启动（1 行）

| 项 | 内容 |
| --- | --- |
| 问题 | `toonflow/apps/licenseServer/deploy/internal-test/Manage-InternalTestLicenseServer.ps1` 在 Windows PowerShell 5.1 下 `Start`/`Restart` 无法启动：`Get-Content -Raw package.json \| ConvertFrom-Json` 按 ANSI 解码无 BOM 的 UTF-8 文件，`toonflow/package.json` 的中文描述被读成乱码 → 解析失败 → `Resolve-VerifiedBun` 抛错 |
| 影响范围 | 仅 U5-L1 生命周期脚本在 Windows PowerShell 5.1（U5-L1 操作文档给出的 `powershell.exe` 调用方式）下的 Bun 版本核对；PowerShell 7 原本正常；不改服务行为、端口、凭据、数据目录约束 |
| 最小修复 | 该行加 `-Encoding UTF8`（并补 3 行 ASCII 注释说明；脚本保持 ASCII-only，避免 5.1 再按 ANSI 解码注释） |
| 验证 | ① 5.1 与 7 语法解析 0 错误；② 修复后 `Start/Status/Health/Stop/Restart` 全部成功（§6）；③ U5-L1 静态就绪回归 `licenseInternalTestReadiness.test.ts` 仍 **8 pass / 0 fail**（`logs/07-u5l1-readiness-regression.txt`、`data/regression-summary.json`） |

另记录一条**未修改**的脚本行为（不影响本轮结论，交 U5-L5/后续）：`Start`/`Restart` 派生的常驻服务进程会继承调用方 stdout 管道，因此**用管道/子表达式捕获其输出会挂起**（直接调用则正常）。本轮夹具用 `harness/u5l2ManageAction.ps1`（`Start-Process` 重定向到文件）规避；操作单已注明“Start/Restart 请直接调用、不要 `| Out-String` 或 `$(...)` 捕获”。

### 8.2 负责人首次启动 Desktop（开发构建 V2）失败 —— 两处阻断，已修复

负责人按 §11 执行 `bun apps/desktop/scripts/build.ts dev --profile v2` 失败；本轮复现、定位并修复。证据：`verification/evidence/v2-u5-l2-desktop-dev-launch-fix-20261223/`。

| 编号 | 现象 | 根因 | 最小修复 | 验证 |
| --- | --- | --- | --- | --- |
| B1 | `error: script "dev:plugins" exited with code 3`；`@toonflow/tool-plugin-developer build` 报 `panic: Expected pretty file path to have only forward slashes …` → `Bun has crashed` | `build.ts dev` 内层 workspace 构建脚本调用 **PATH 上的** `bun`（本机为 1.3.13 `D:\DevHome\.bun\bin\bun.exe`），不是锁定的 `bun@1.4.4`；Bun 1.3.13 打包该插件时崩溃 | **不改仓库**：仅在会话进程环境把 `D:\DevHome\.bun\versions\1.4.4` 前置到 `PATH`（不改持久 PATH、不改 `bun.lock`/`packageManager`） | 前置后 `bun 1.4.4 run dev:plugins` 退出码 0，`pluginDeveloper.tool.js` 构建成功 |
| B2 | 开发窗口启动即退出（code 1）：`产品身份校验失败：Resources/version.json 与冻结身份不一致：name（期望 eVideoV2-dev，实际 eVideo V2-dev）` | electrobun 2.0.5 的 dev 构建把**保留空格的显示名**写进 `version.json.name`（`eVideo V2-dev`），产物目录仍是去空格的 `eVideoV2-dev`；Desktop 运行期与构建后校验都假设 dev name 去空格（V1 `productName` 无空格所以 V1 dev 正常，V2 不成立） | **仅 dev 模式**比较 `name` 时忽略空白：`toonflow/apps/desktop/src/productIdentity.ts`（`verifyPackagedProductIdentity`）与 `toonflow/apps/desktop/scripts/releaseIdentity.ts`（`verifyBuiltWindowsIdentity` 的 dev 分支）；package/build 路径保持严格 | ① `verification/r3aProductIdentity.test.ts` **15 pass / 0 fail**（新增 V2 dev 带空格名称通过、异名仍拒绝的断言）；② 对真实 dev 产物直接执行 `verifyBuiltWindowsIdentity(v2, projectDir, "dev")` → `ok=true` |

修复后重新启动成功：`eVideo V2` 窗口出现，登录对话框“登录 eVideo 账号 / 请使用管理员分配的账号登录。”可见；`%LOCALAPPDATA%\eVideoV2\data\license\licenseCredentials.json` 已由产品自身生成（442 B，DPAPI `deviceKey`，`refresh=null` 即尚未登录）；V1 用户数据目录未被触碰；授权服务仍为 `127.0.0.1:8092`（`internal-test`）。**此后的人工验收步骤（WP2/WP4/WP5）仍由负责人操作，状态不变：`PENDING_OWNER_MANUAL_ACCEPTANCE`。**

说明：关闭 Desktop 窗口后 `build.ts` 还会执行 `verifyBuiltWindowsIdentity(…)` 的 dev 分支；本轮用同一函数对真实 dev 产物做了等价校验并通过（未通过关闭负责人窗口触发）。B2 不放宽正式/打包路径的身份校验，也不改动 U2–U4 授权架构。

---

## 9. 自动化验证与证据

证据目录：`verification/evidence/v2-u5-l2-local-desktop-acceptance-20261223/`

| 路径 | 内容 |
| --- | --- |
| `harness/runU5L2LocalAcceptance.ps1` | 采集脚本：只读基线 → 保护核对 → 生命周期 Start/Status/Health → 回环夹具 → 收尾状态 |
| `harness/u5l2LiveAcceptance.ts` | 回环夹具：WP1 建租户/账号、WP3 全量用例、WP2/WP4 自动化前置、WP5 入口分类（34 步） |
| `harness/u5l2RestoreChild.ts` | 独立子进程“重启 Desktop”后的 DPAPI 凭据恢复检查 |
| `harness/u5l2ManageAction.ps1` | 生命周期脚本薄包装（避免 stdout 管道继承挂起；仅透传进程环境凭据） |
| `data/live-acceptance-results.json` | 34 步逐步结果、状态迁移、耗时、入口分类矩阵、凭据文件检查（无令牌/口令/密文） |
| `data/summary.json` | 启动记录、收尾 `Status`、退出码、`allPassed=true` |
| `data/git-baseline.json`、`toolchain.json`、`listener-8092.json`、`protected-*.json`、`regression-summary.json`、`final-worktree.json` | 基线、工具链、监听、受保护产物、U5-L1 回归、收尾工作区 |
| `logs/01…07-*.txt` | 生命周期输出、DACL 检查、34 步夹具输出、U5-L1 回归输出 |
| `evidence-manifest.json` | 封存清单（`evideoVerify seal`） |

运行方式（已执行一次，退出码 0）：

```powershell
pwsh -NoProfile -ExecutionPolicy Bypass -File "verification\evidence\v2-u5-l2-local-desktop-acceptance-20261223\harness\runU5L2LocalAcceptance.ps1"
```

结果：`U5L2_LOCAL_ACCEPTANCE_COMPLETE=True`；夹具 34/34 PASS；`summary.json` 的 `allPassed=true`、`serverStartExitCode=0`、`liveAcceptanceExitCode=0`。

证据封存：

- `bun verification/evideoVerify.ts seal --dir verification/evidence/v2-u5-l2-local-desktop-acceptance-20261223` → 生成 `evidence-manifest.json`，**25 个文件**（相对路径 + 字节数 + SHA-256）。
- `bun verification/evideoVerify.ts verify-manifest --dir verification/evidence/v2-u5-l2-local-desktop-acceptance-20261223` → `ok=true`、`checked=25`、`missing=[]`、`mismatched=[]`、`extra=[]`（退出码 0）。
- `evidence-manifest.json` SHA-256：`6de8858b1c18403aba9975ee97733b2b22909647ec70aa7e5948668ff83df41b`。

---

## 10. 未完成项、已知限制、负责人待确认

**未完成（必须由负责人完成，`PENDING_OWNER_MANUAL_ACCEPTANCE`）**

1. WP2：真实 Desktop 中登录、确认账号与授权信息展示、退出并重启后凭据保存与授权恢复。
2. WP4：真实 Desktop 中停服 → 受限、恢复服务 → 重新验证恢复授权，并记录状态变化与实际耗时。
3. WP5：真实 Desktop 中受限态的只读浏览与创作类操作拒绝（项目/素材写入、媒体生成、Agent、FFmpeg/渲染）。

**已知限制**

1. 本轮 Desktop 人工验收只能走**开发构建**（`build.ts dev --profile v2` + `EV_LICENSE_SERVICE_URL=http://127.0.0.1:8092`）；`internal-test` 打包配置只接受 RFC1918 LAN HTTPS 地址，最终测试包属 U5-L4，本轮未构建任何安装包。**启动前必须在同一会话把 `D:\DevHome\.bun\versions\1.4.4` 前置到 `PATH`**（§8.2 B1），否则内层 workspace 构建会用到 PATH 上的 Bun 1.3.13 并崩溃。
2. 开发构建会重写 `toonflow/build/desktop/**` 下的共享开发产物（`protocol/*.exe`、`web`、`photon`、`node_modules` 等）；**不会**触碰 `out/r3DataPathFixArtifacts/**` 与 `toonflow/build/desktop/products/v2/app|artifacts/**` 受保护制品（本轮已复核）。是否执行该 dev 构建由负责人决定。
3. 真实 Desktop（V2 profile）会把 DPAPI 凭据写到 `%LOCALAPPDATA%\eVideoV2\data\license\licenseCredentials.json`。该目录此前不存在，已由 §8.2 的首次开发启动新建（442 B，仅 DPAPI `deviceKey`，`refresh=null`）；V1 的 `%LOCALAPPDATA%\eVideo\data` 未被触碰。本轮自动化验证使用系统临时目录的隔离凭据目录（用后删除）。
4. 本轮自动化在“授权客户端模块 + 授权门”层验证，不等于真实窗口 UI；WP5 的路由级“无副作用”结论引用 U4/U3 既有证据。
5. 生命周期脚本的两条已知行为（PS 5.1 编码已修复；stdout 管道继承未改）见 §8。
6. 隔离测试库中保留了本轮合成租户、两个合成账号与已撤销/有效的合成设备记录；测试库可重建（停服后由负责人仅删除已确认的隔离数据目录）。
7. 未测试：`Restart` 动作（本轮用 Stop+Start 覆盖同等路径）、Refresh Token 轮换/复用撤销、账号锁定与登录限流（U2 既有覆盖，不属本轮最小范围）。

**负责人待确认**

1. 是否接受本轮工程准备，并按 §11 完成真实 Desktop 人工验收；如全部核心项通过，建议最终状态 `EVIDEO_V2_U5_L2_ACCEPTED_WITH_KNOWN_LIMITATIONS`。
2. 是否同意在验收后停止并保留/删除隔离目录 `C:\Users\love_\eVideoAcceptance\u5l2-license-internal-test-20261223`。
3. 是否接受 §8 的阻断修复（U5-L1 脚本 1 行；V2 dev 身份校验的 dev 空白归一 + 回归断言）进入后续基线（未提交、未推送）。
4. 是否推进 U5-L3（仍需 LAN IP/CIDR/Profile/端口/证书/nginx 与防火墙执行批准）。

---

## 11. 负责人人工验收操作单（WP2 / WP4 / WP5）

前提：隔离授权服务当前**正在运行**（`127.0.0.1:8092`）。所有命令在仓库根目录执行；`Start`/`Restart` 请**直接调用**（不要用管道或 `$(...)` 捕获输出）。

```powershell
$data = "C:\Users\love_\eVideoAcceptance\u5l2-license-internal-test-20261223"
$bun  = "D:\DevHome\.bun\versions\1.4.4\bun.exe"
$manage = "toonflow\apps\licenseServer\deploy\internal-test\Manage-InternalTestLicenseServer.ps1"

# 0) 查看状态（只读）
powershell.exe -NoProfile -ExecutionPolicy Bypass -File $manage -Action Status -DataDirectory $data

# 1) 取合成测试账号（文件在隔离目录内，不在仓库/报告/日志中）
Get-Content -Raw "$data\owner-handoff.json"
```

**启动 Desktop（开发构建，V2 profile，指向回环授权服务）**

```powershell
# 必须：让内层 workspace 构建脚本里的 bun 也解析到锁定的 1.4.4（否则用 PATH 上的 1.3.13 会 panic，见 §8.2 B1）
$env:PATH = "D:\DevHome\.bun\versions\1.4.4;" + $env:PATH
$env:EV_LICENSE_SERVICE_URL = "http://127.0.0.1:8092"
Push-Location toonflow
& $bun apps/desktop/scripts/build.ts dev --profile v2
Pop-Location
```

> 注意：`--profile v2` 必须显式给出（无参数默认 V1，会写到 V1 的 `%LOCALAPPDATA%\eVideo\data`）。该命令是开发构建+启动窗口（约 2–4 分钟），不是安装包构建；窗口关闭后构建脚本还会做一次 dev 身份校验再退出。`PATH` 前置只影响当前会话，不改系统/用户 PATH。

**WP2（登录与重启恢复）**

1. 登录对话框输入 `owner-handoff.json` 中的账号与口令 → 确认登录成功，界面显示账号、到期日（2027-01-31）与授权状态（已授权）。
2. 退出 Desktop，再次启动 → 确认无需重新输入口令即恢复为已授权（凭据来自 DPAPI）。

**WP4（服务停止与恢复）**

```powershell
# 停服（直接调用）
powershell.exe -NoProfile -ExecutionPolicy Bypass -File $manage -Action Stop -DataDirectory $data
# 起服（会隐藏提示输入管理员凭据：任意 32-512 字符即可，数据库不与该值绑定）
powershell.exe -NoProfile -ExecutionPolicy Bypass -File $manage -Action Start -BunPath $bun -DataDirectory $data
```

3. Desktop 已授权时停服 → 在 Desktop 中触发任一受保护操作（如保存项目）观察是否立即进入受限；或等待定时验证（周期 300 s，定时器 150 s）。记录停服到受限提示的时间。
4. 起服后确认客户端重新验证并恢复授权（记录耗时）。

**WP5（受限状态基本操作）** —— 在受限状态下依次观察：已有本地项目仍可只读浏览；保存项目、素材写入、媒体生成、Agent 创作、FFmpeg/渲染类操作被拒绝并给出受限提示，且不产生文件/任务副作用。

验收完成后可停服：`powershell.exe -NoProfile -ExecutionPolicy Bypass -File $manage -Action Stop -DataDirectory $data`。

```text
EVIDEO_V2_U5_L2_LOCAL_DESKTOP_ACCEPTANCE_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

---

## 12. 附录：负责人首次启动失败的跟进证据（2026-12-23）

证据目录：`verification/evidence/v2-u5-l2-desktop-dev-launch-fix-20261223/`（不修改 §9 已封存的 25 文件目录）。

| 文件 | 内容 |
| --- | --- |
| `logs/01-owner-dev-launch-failure-excerpt.txt` | 负责人首次启动输出的脱敏摘录（`dev:plugins` 退出码 3、Bun 1.3.13 panic、Bun 1.4.4 外壳） |
| `logs/02-r3a-product-identity-tests.txt` | 修复后 `r3aProductIdentity.test.ts`：15 pass / 0 fail |
| `logs/03-dev-output-identity-check.txt` | 对真实 dev 产物执行 `verifyBuiltWindowsIdentity(v2, projectDir, "dev")` → `{"ok":true,"profileId":"v2","artifactSlug":"eVideoV2"}` |
| `logs/04-desktop-dev-launch-after-fix-excerpt.txt` | 修复后启动日志关键行（electrobun build complete、launcher、WebView2、导航开始） |
| `data/summary.json`、`data/changes.json`、`data/desktop-launch-state.json`、`data/final-worktree.json` | 阻断项与修复、改动清单、启动后状态（窗口/凭据/服务）、收尾工作区（67 已跟踪修改 + 65 未跟踪条目，HEAD 不变） |

封存：`seal` → 8 个文件；`verify-manifest` → `ok=true`、`checked=8`、无缺失/篡改/多余；`evidence-manifest.json` SHA-256 `fc199c313c5e2cc6eb815b073820c4fe6ab778e1fa05eb54c21e2b14c66c8e60`。§9 的首个证据目录复核仍为 `ok=true`（25 文件）。
