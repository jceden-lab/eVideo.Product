# EVIDEO-V2-U3 验收收口（第二轮）验证证据

日期：2026-12-22

最终状态：`EVIDEO_V2_U3_ACCEPTED_WITH_KNOWN_LIMITATIONS`

范围：对已实施的 U3 Desktop License Integration 做两项定向验收验证——(A) 断网/无法确认授权状态期间的授权行为；(B) 用锁文件要求的 Bun 1.4.4 补跑 U3 实施时受阻的回归。本轮不是重新实施 U3，未实施 U4/U5，未重建安装包。

环境：开发机（Windows x64，Node v24.19.0）。本轮全部 Bun 命令使用本机已安装的官方 `bun@1.4.4`（`D:\DevHome\.bun\versions\1.4.4\bun.exe`，SHA-256 `CB1D8E65…93C244`；`C:\Users\love_\.bun\versions\1.4.4\bun.exe` 为同一哈希副本）。PATH 上默认的 `bun` 仍为 1.3.13：未修改 PATH、未改 `toonflow/bun.lock` 或 `packageManager`、未升级任何依赖。`verification/evideoVerify.ts doctor` 在 1.4.4 下 `bunMatchesLock=true`、exit 0（`logs/round2-03-doctor.json`）。

隔离边界：系统临时目录 + 回环 HTTP（`127.0.0.1`，隔离 U2 授权服务实例或最小合成 HTTP 服务）+ 合成租户/账号/项目数据 + 当前 Windows 用户真实 DPAPI。未访问公网、未读取正式授权数据库或正式用户数据、未调用真实模型、未打包或安装。

---

## 1. 结论摘要

1. **发现一处产品规则偏差（已按最小必要范围修复）**：U3 实施版授权门只比较 `verifiedAt` 与 300 秒验证周期，**没有任何网络可用性/可达性确认**。因此在“登录并成功验证 → 断网（或中央授权服务不可达/返回 5xx/刷新失败）→ 验证周期尚未到达”的窗口内，受保护操作（项目保存、生成等）仍返回 200 并真实执行。该行为等价于把 300 秒验证周期当成 300 秒离线许可，违反“必须联网验证 / 网络断开或无法确认授权状态时进入受限状态 / 不提供离线宽限期”。
2. **最小修复**：受保护操作在放行前必须先向中央授权服务**在线确认一次**（`confirmProtectedOperation`）；确认失败即按既有失败语义进入 `RESTRICTED`（或清理凭据回到 `UNAUTHENTICATED`）并返回 403 `LICENSE_RESTRICTED`。只读入口（GET/HEAD/OPTIONS 与显式列出的本机操作）不触发确认、保持可用。未引入任何离线宽限期，未改 U2 契约，未改 R2 安全闸门。
3. **修复后**：断网、服务不可达（连接被拒）、5xx、刷新失败（网络/服务端拒绝）四类情形下受保护操作均被拒绝且无副作用；只读浏览仍可用；网络恢复但未重新验证时仍受限；重新验证成功后才恢复授权。
4. **Bun 1.4.4 回归全部通过**：R2 `controlledModelSafety` 11/11、U3 授权测试 28+2+8、Local Server 路由类既有回归 11 个文件全部通过、U2 `licenseService` 23/23 与 smoke exit 0、desktop/server/web typecheck exit 0。首轮因 Bun 1.3.13 的 `undici@8.9.0` 初始化失败而受阻的项目，在 1.4.4 下不再出现。

---

## 2. 基线（开工时只读采集）

`data/git-baseline.json`：分支 `V1.0.0.0_dev`，HEAD `aeab5405adaf485846fe57a980b515734db00d8e`，相对 `origin/V1.0.0.0_dev` ahead 9 / behind 0，暂存 0、stash 0，工作区 55 个已跟踪修改 + 33 个未跟踪条目——与 U3 报告 §2 收尾状态逐项一致。全程只执行只读 Git 命令，未 commit / push / reset / clean / restore / checkout / rebase / merge / stash。

原 U3 证据目录未被改动：`evideoVerify verify-manifest --dir verification/evidence/v2-u3-desktop-license-20261222` → `ok=true`，26 个文件全部一致、无缺失、无多余。

---

## 3. 验证 A：断网/无法确认授权状态期间的授权行为

实现阅读范围（以实际代码为准）：`apps/desktop/src/license/{licenseState,licenseGate,licenseController,licenseClient,licenseOperationPolicy,licenseBridge,licenseConfig,licenseProtocol}.ts`、`apps/desktop/src/connection.ts`、`apps/desktop/src/localGatewayPolicy.ts`、`apps/desktop/src/index.ts`、`verification/desktopLicense*.test.ts` 与 U3 报告。

### 3.1 修复前的实际行为（偏差）

- `licenseState.evaluateProtectedAccess` 只做 `state === "AUTHORIZED" && now - verifiedAt <= verifyIntervalMs`；
- `licenseGate.licenseGateRejection` 只调用上述同步快照判定；
- `licenseController` 没有任何网络状态检测：网络断开只有在**下一次**验证请求失败时才被发现（定时器间隔为验证周期/2 = 150 秒）；
- 因此在断网后、下一次验证请求发生前（最长约 150 秒，授权门自身的新鲜度上限为 300 秒），受保护操作仍被放行。

实测（`logs/round2-02-baseline-before-product-fix.txt`，Bun 1.4.4，修复前）：断网/服务不可达/503/刷新失败四种情形下 `PUT /api/project/save`、`POST /api/ai/media/generate` 均返回 **200**，下游处理被真实调用（副作用计数 +1、项目文件被改写）。**判定：产品规则偏差。**

### 3.2 场景矩阵

详见 `data/scenario-matrix.json`（每个场景记录：授权状态、verifiedAt、授权门判断、网关 HTTP 响应、受保护操作是否真正执行、网络恢复后的状态变化；含修复前/修复后对照）。

| 场景 | 修复前 | 修复后 |
| --- | --- | --- |
| A 断网、周期未到 | 200，受保护操作执行（偏差） | 403 `LICENSE_RESTRICTED` / `RESTRICTED` / `NETWORK_UNAVAILABLE`，无副作用；只读 200 |
| B 服务不可达（连接被拒） | 200，执行（偏差） | 403 / `NETWORK_UNAVAILABLE`，无副作用；只读 200 |
| B2 服务返回 503 | 200，执行（偏差） | 403 / `SERVICE_UNAVAILABLE`，无副作用；只读 200 |
| C 定期验证超时 | 受限并拒绝（符合规则） | 同左（`RESTRICTED / NETWORK_UNAVAILABLE`） |
| D1 刷新时网络失败 | 200，执行（偏差） | 403 / `NETWORK_UNAVAILABLE`；本地保留 Refresh Token 但不据此授权 |
| D2 刷新被服务端拒绝 | 200，执行（偏差） | 403，`UNAUTHENTICATED / SESSION_INVALID`，本机凭据清除 |
| E 网络恢复但未重新验证 | 受限并拒绝 | 仍 `RESTRICTED / NETWORK_UNAVAILABLE`，403；只读 200 |
| F 网络恢复并重新验证成功 | 恢复 | `AUTHORIZED`，200 且副作用发生 |

### 3.3 三类概念的实际落实（修复后）

- **验证周期**（默认 300 秒，`EV_LICENSE_VERIFY_INTERVAL_SECONDS` / 打包配置可调，夹在 30–3600 秒）：只是定时主动请求服务端的频率，定时器间隔为周期/2。
- **授权新鲜度**：`verifiedAt` 仅由成功的 `login/refresh/verify` 刷新；拒绝路径不刷新（测试断言）。
- **网络可用性**：受保护操作放行前必须向中央授权服务在线确认；无法确认即受限。三者不再互相替代。

### 3.4 最小修复（3 个产品文件）

| 文件 | 修改 | 原因 |
| --- | --- | --- |
| `toonflow/apps/desktop/src/license/licenseGate.ts` | `LicenseGate` 增加 `confirmProtectedOperation(): Promise<LicenseGateDecision>`；`licenseGateRejection` 改为异步并调用在线确认；`licenseGateMiddleware` 改为等待结果后再 `next()`/写响应，异常交 `next(error)` | 授权门必须在放行受保护操作前完成在线确认；只读入口在确认之前直接放行，不触发网络请求 |
| `toonflow/apps/desktop/src/license/licenseController.ts` | 新增 `confirmProtectedOperation()`：`AUTHORIZED` 时调用一次 `verifyNow()`（必要时先刷新令牌）并以后续快照判定；非 `AUTHORIZED` 直接按当前快照拒绝；并发确认合并为一次；确认抛错按 `UNEXPECTED_RESPONSE` 受限（fail-closed） | 用既有 `verify/refresh` 通道确认授权状态，不新增服务端接口、不改 U2 契约、不加离线宽限期 |
| `toonflow/apps/desktop/src/connection.ts` | Windows 内测（`localAlpha`）网关中间件改为等待 `licenseGateRejection` 结果后再决定 `app`/`pass` 分流 | 让 `app` 与 `pass` 两类受保护入口都在在线确认之后才放行 |

未修改：`licenseState.ts`、`licenseClient.ts`、`licenseCredentialStore.ts`、`licenseOperationPolicy.ts`、`licenseBridge.ts`、`licenseConfig.ts`、任何 U2（`apps/licenseServer/**`）与 Local Server（`apps/server/**`）源码、`packages/modelCatalog/**`（R2 闸门）、安装器与打包脚本、旧 Alpha 目录。

行为代价（如实记录）：每个受保护请求多一次到中央授权服务的 `GET /api/license/auth/verify`（必要时含一次刷新）往返，并发请求合并；服务端响应慢时受保护操作最多等待一个请求超时（15 秒）后按失败处理。只读请求不受影响。

### 3.5 自动化测试

新增 `verification/desktopLicenseAcceptance.test.ts`（8 用例，真实 U2 服务 + 真实 Express 网关 + 真实 DPAPI + 可切换断网/挂起 fetch，不使用真实账号或正式授权服务）：

- A 断网周期内拒绝；B 服务不可达拒绝；B2 503 拒绝；C 定期验证超时；D1 刷新网络失败；D2 刷新被拒；E/F 恢复必须重新验证；G 只读不触发确认、受保护每次确认、并发合并。

同步更新既有 U3 测试以适配授权门变为异步：`verification/desktopLicense.test.ts`（网关中间件用例改为等待结果）、`verification/desktopLicenseGateway.test.ts`（桩 gate 增加 `confirmProtectedOperation`，复刻网关中间件改为等待）。未放宽任何断言。

首次失败日志保留：`logs/round2-01-first-run-before-fix.txt`（1 pass / 7 fail；其中 E/F 用例因断言字段写错而失败，属测试缺陷，已在测试中修正并说明）、`logs/round2-02-baseline-before-product-fix.txt`（修正测试后、修复产品前：2 pass / 6 fail，即偏差本身）。

---

## 4. 验证 B：Bun 1.4.4 回归

全部命令使用 `D:\DevHome\.bun\versions\1.4.4\bun.exe`（版本 1.4.4，与 `toonflow/package.json` 的 `packageManager: bun@1.4.4` 一致）。

| 项目 | 结果 | 日志 |
| --- | --- | --- |
| U3 验收场景（新增） | 8 pass / 0 fail | `logs/round2-03-after-fix-desktopLicenseAcceptance.txt` |
| U3 `desktopLicense.test.ts` | 28 pass / 0 fail | `logs/round2-03-after-fix-desktopLicense.txt` |
| U3 `desktopLicenseGateway.test.ts` | 2 pass / 0 fail | `logs/round2-03-after-fix-desktopLicenseGateway.txt` |
| **R2 `controlledModelSafety.test.ts`** | **11 pass / 0 fail**（首轮 1.3.13 下为 undici 初始化失败） | `logs/round2-03-r2-controlledModelSafety.txt` |
| `editing.test.ts`（含真实 HTTP 路由） | 12 pass / 0 fail | `logs/round2-03-editing.txt` |
| `editingC3.test.ts` | 4 pass / 0 fail | `logs/round2-03-editingC3.txt` |
| `projectModel.test.ts` | 7 pass / 0 fail | `logs/round2-03-projectModel.txt` |
| `creativePlanV2.test.ts` | 20 pass / 0 fail | `logs/round2-03-creativePlanV2.txt` |
| `creativeRuns.test.ts` | 21 pass / 0 fail | `logs/round2-03-creativeRuns.txt` |
| `klingVideo45.test.ts` | 8 pass / 0 fail | `logs/round2-03-klingVideo45.txt` |
| `m0Migration.test.ts` | 6 pass / 0 fail | `logs/round2-03-m0Migration.txt` |
| `r3MinimalIsolation.test.ts` | 12 pass / 0 fail | `logs/round2-03-r3MinimalIsolation.txt` |
| `r3aProductIdentity.test.ts` | 15 pass / 0 fail | `logs/round2-03-r3aProductIdentity.txt` |
| `verificationTools.test.ts` | 4 pass / 0 fail | `logs/round2-03-verificationTools.txt` |
| U2 `licenseService.test.ts` | 23 pass / 0 fail | `logs/round2-03-licenseService.txt` |
| U2 `licenseServiceSmoke.ts` | exit 0（17 步） | `logs/round2-03-smoke-licenseService.txt` |
| Node 策略测试 | 13 pass / 0 fail | `logs/round2-03-node-policy.txt` |
| typecheck desktop / server / web | 均 exit 0 | `logs/round2-03-typecheck-*.txt` |
| 桌面主进程隔离打包冒烟（`Bun.build` → 系统临时目录） | success，2 outputs | `logs/round2-03-desktop-bundle-smoke.txt` |
| `evideoVerify doctor` | exit 0，`bunMatchesLock=true`，`productVerificationImports=[]` | `logs/round2-03-doctor.json` |
| Bun 1.3.13 交叉复核（U3 三个测试文件） | 28 / 2 / 8 全部 pass | `logs/round2-03-bun1313-*.txt` |

首轮失败日志（Bun 1.3.13）保持原样，未覆盖：`verification/evidence/v2-u3-desktop-license-20261222/logs/test-controlledModelSafety.txt` 与 `data/regression-summary.json`。本轮补跑结果单独记录在本目录。

---

## 5. 证据清单

| 路径 | 内容 |
| --- | --- |
| `data/git-baseline.json` | 本轮开工基线（分支/HEAD/ahead/工作区计数） |
| `data/scenario-matrix.json` | 场景 A–F 的授权状态、verifiedAt、门判断、HTTP 响应、是否执行、恢复行为（修复前/后） |
| `data/verification-summary.json` | Bun 来源与全部命令、结果、日志映射 |
| `logs/round2-01-first-run-before-fix.txt` | 首次失败日志（含测试侧断言缺陷） |
| `logs/round2-02-baseline-before-product-fix.txt` | 修复产品前的偏差证据（6 fail） |
| `logs/round2-03-*.txt` / `round2-03-doctor.json` | 修复后 U3 测试、R2 闸门、Local Server 回归、U2 测试与冒烟、typecheck、打包冒烟、doctor |
| `logs/round2-03-bun1313-*.txt` | Bun 1.3.13 交叉复核 |
| `report.md` | 本文件 |

---

## 6. 边界与脱敏

- 日志只含测试名称、计数、类型检查与构建输出；不含密码、Access/Refresh Token、DPAPI 密文或用户数据（测试账号/口令/令牌均为合成值，未打印）。
- 未执行 commit、push、reset、clean、restore、checkout、rebase、merge、stash；未打包、未安装、未公网部署。
- 未修改 `toonflow/bun.lock`、`toonflow/package.json`、依赖版本或 PATH；1.4.4 只通过绝对路径调用本机已安装版本。
- 桌面打包冒烟输出到系统临时目录，未覆盖 `toonflow/build/**` 既有 R3 构建产物。

## 7. 未验项

1. 真实 Electrobun 桌面窗口的人工 UI 验收（登录对话框、受限提示条、账号与授权面板）仍属 U5，本轮未做。
2. U4 范围（Local Server 全入口矩阵、GET 副作用入口、后台任务恢复、Agent Tool、插件入口）不在本轮，未验证。
3. 在线确认对受保护操作的额外往返开销只做了功能验证，未做性能测量。
