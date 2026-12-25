# EVIDEO-V2-LICENSE-TLS-TRUST · 测试反馈「无法连接授权服务」排查与修复

执行日期：2026-12-25（+08:00）｜执行环境：**开发机**（负责人 PC，非独立干净物理机）

```text
EVIDEO_V2_LICENSE_TLS_TRUST_FIXED_PENDING_PACKAGE_REBUILD
```

> 结论先行：测试人员反馈的「无法连接授权服务，请检查网络后重试。」不是网络故障，也不是授权服务故障——授权服务健康、证书有效、授权库显示该账号**从未有过登录尝试**。根因是桌面运行时（Bun 1.4.4）默认只信任内置 Mozilla 根、不读 Windows 根证书存储；内测私有 CA 只有在**进程启动时**带 `NODE_USE_SYSTEM_CA=1` 才被合并（用户级环境变量改完还要注销重登）。测试机漏掉或未生效这一步时 TLS 握手失败，被客户端归为 `network` 并显示误导性的「请检查网络」。本轮在客户端进程内直接读取 Windows 根证书存储并入 `tls.ca`（不关闭任何校验、不打包证书），并把证书校验失败单独归类为 `CERTIFICATE_UNTRUSTED` 给出可执行提示。**当前交付包（2026-12-25 10:53 构建）尚未包含本修复，需负责人批准隔离重建后才会到达测试人员。**

## 1. 反馈现象

- 来源：测试人员（截图），登录对话框账号 `evideo-harbor`，点「登录」后界面显示红色提示「无法连接授权服务，请检查网络后重试。」；密码框已清空（提交后清空，与代码一致）。
- 该文案对应 `LicenseReason.NETWORK_UNAVAILABLE`（`product/apps/desktop/src/license/licenseProtocol.ts`），由 `licenseController.handleLoginFailure()` 在 `error.kind` 为 `network` 或 `timeout` 时产生。
- 测试机不在本机可达范围，无法直接取回其 `app.log`；以下结论来自服务端与宿主的只读取证 + 本机复现。

## 2. 现场事实（只读，见 `data/diagnosis.json`）

| 项 | 观察 |
| --- | --- |
| 授权服务 | PID 46032 监听 `192.168.2.90:8443`（内置 HTTPS，internal-test），`GET /api/license/health` → 200 `{"code":200,"data":{"status":"ok"}}` |
| 服务端证书 | 叶证书 `CN=eVideo U5-L3 T2 Internal Test LAN Leaf`，SAN=`IP 192.168.2.90, IP 127.0.0.1`，有效期至 2027-01-07；签发 CA `CN=eVideo U5-L3 T0 Temporary Root CA`（SHA-1 `63654FF4…0552`）有效期至 2027-01-23 |
| 授权库（readonly 打开 `C:\ProgramData\eVideo\LicenseInternalTest\license.sqlite`） | `evideo-harbor`：`failedAttempts=0`、`lockedUntil=0`、`lastLoginAt=0`；审计仅 6 条（1 tenant.create、3 user.create、1 auth.login、1 device.activate），其中 auth.login 属 2026-12-25 00:10 的 `evideo-aurora`（R4 干净机验收），**没有任何 harbor 的登录尝试** |
| 设备/会话 | 仅 1 台设备（`eVideo V2 adee8ce1-…`，slot 1，aurora 的 R4 验收设备），1 个会话；槽位与到期日未变化 |
| 运行时信任集（Bun 1.4.4） | `getCACertificates("default")`=118 条（内置 Mozilla 根，**不含**内测 CA）；`getCACertificates("system")`=140 条（Windows 根存储，**含**内测 CA） |
| 负责人 PC 信任状态 | `CurrentUser\Root` 已导入内测 CA；用户环境变量 `NODE_USE_SYSTEM_CA=1`（仅负责人 PC，不能代表测试机） |

**判读**：请求根本没有到达服务端应用层（否则未知用户会走 `INVALID_CREDENTIALS`、已有用户会累加 `failedAttempts`/写 `auth.login` 审计），因此是客户端在 TLS 握手阶段失败，而不是账号、限流、锁定、到期或网络不可达。

## 3. 根因

1. `product/apps/desktop/src/license/licenseClient.ts` 用全局 `fetch` 访问 `https://<LAN-IP>:8443`，**没有**任何 TLS 信任配置；运行时 Bun 1.4.4 默认只信内置 118 条根。
2. 内测授权服务是私有 CA 签发的叶证书。测试机按用户指南把 `ca.pem` 导入「当前用户 → 受信任的根证书颁发机构」后，运行时仍**不会**读 Windows 根存储——只有进程启动时带 `NODE_USE_SYSTEM_CA=1`（或 `--use-system-ca`）才会合并；而用户级环境变量改动必须**注销并重新登录 Windows**（或重启 Explorer）才对后续进程生效。
3. 运行时在进程启动时缓存默认信任集：`process.env.NODE_USE_SYSTEM_CA='1'` 在进程内运行时设置**无效**（本轮实测：仍 `UNABLE_TO_VERIFY_LEAF_SIGNATURE`）。
4. 旧客户端把 TLS 失败与「网络不可达」一起归为 `error.kind="network"` → `NETWORK_UNAVAILABLE` →「无法连接授权服务，请检查网络后重试。」，提示方向错误，测试人员无从自查。
5. 登录失败当时**没有日志**（只有会话验证失败才写 `授权验证失败：…`），现场难以区分 TLS 与网络。

## 4. 本机复现（见 `data/tls-trust-probe.json`）

子进程不设 `NODE_USE_SYSTEM_CA`（与测试机缺省状态一致），向当前内测授权服务发一次 `verify`（只带一个格式合法但服务端不存在的访问令牌，服务端只做哈希查找并返回 401，不写库）：

| 路径 | 结果 |
| --- | --- |
| 修复前等价（请求不附加 `tls.ca`，等同旧客户端行为） | `{"ok":false,"error":{"kind":"certificate","tlsCode":"UNABLE_TO_VERIFY_LEAF_SIGNATURE"}}`（旧客户端会显示「无法连接授权服务…」） |
| 修复后（默认信任集 = 内置根 + Windows 根存储，197 条） | `{"ok":false,"error":{"kind":"http","status":401,"errorCode":"ACCESS_TOKEN_INVALID"}}` → **握手成功、到达服务端** |

另用 `bun build --target=bun` 打包同一模块后重复该探针，结果一致（打包路径保留 `import * as nodeTls from "tls"` 且可运行）。

## 5. 修复内容

| 文件 | 改动 |
| --- | --- |
| `product/apps/desktop/src/license/licenseSystemTrust.ts`（新增） | `loadLicenseTrustedCaCertificates()`：进程内用 `node:tls.getCACertificates("default" | "system")` 合并「运行时内置根 + Windows 根证书存储（CurrentUser\Root 与 LocalMachine\Root）」，去重后返回 PEM 列表；运行时没有该能力或读取失败返回 `null`（退回原行为，不降级校验） |
| `product/apps/desktop/src/license/licenseClient.ts` | 新增 `trustedCaCertificates` 选项（缺省用上面的合并列表）；请求 init 带 `tls: { ca }`。新增 `LicenseApiError.kind="certificate"` + 脱敏 `tlsCode`（`UNABLE_TO_VERIFY_LEAF_SIGNATURE`、`CERT_HAS_EXPIRED`、`ERR_TLS_CERT_ALTNAME_INVALID` 等 10 个码），不再归为 `network` |
| `product/apps/desktop/src/license/licenseProtocol.ts` | 新增受限原因 `CERTIFICATE_UNTRUSTED`：「无法验证授权服务证书，请确认已在本机安装授权服务根证书后重试。」 |
| `product/apps/desktop/src/license/licenseController.ts` | 登录/会话验证遇到 `certificate` → `CERTIFICATE_UNTRUSTED`（登录：`UNAUTHENTICATED`；验证：`RESTRICTED`，仍可恢复）；新增登录失败脱敏日志 `授权登录失败：kind/status/errorCode/tlsCode`；会话失败日志同样附 `tlsCode` |
| `verification/desktopLicenseTlsTrust.test.ts`（新增） | 3 个用例：默认信任集并入系统根并随请求携带 `tls.ca`；真实回环 HTTPS + 一次性测试 CA：显式根可完成登录、未受信任归类 `certificate` 且界面提示根证书；已登录后验证遇到证书失败 → `RESTRICTED/CERTIFICATE_UNTRUSTED` 且服务端恢复后重新验证可恢复 |

安全边界：只**追加**受信任根，证书链、有效期、IP SAN 主机名校验仍由运行时强制；不读取/不打包任何证书或私钥；不写环境变量、不改系统信任存储、不改授权服务、证书、账号、槽位、到期日；不改 `licenseService.json` 的 `serviceUrl`。

## 6. 回归测试（Bun 1.4.4，`test-results/`）

| 命令 | 结果 |
| --- | --- |
| `bun test --tsconfig product/apps/licenseServer/tsconfig.json verification/desktopLicenseTlsTrust.test.ts` | **3 pass / 0 fail**（新增） |
| `… verification/desktopLicense.test.ts` | 28 pass / 0 fail |
| `… verification/desktopLicenseAcceptance.test.ts` | 11 pass / 0 fail |
| `bun test --tsconfig product/apps/server/tsconfig.json verification/desktopLicenseGateway.test.ts` | 2 pass / 0 fail |
| 授权服务 7 个测试文件（licenseService / licenseBuiltInHttps / licenseInternalTestReadiness / licenseBuildConfig / licenseReverseProxyBoundary / licenseMigrationSafety / licenseWindowsAcl） | 61 pass / 0 fail |
| `… verification/serverLicenseIntegration.test.ts` | 1 pass / 0 fail |
| 相关授权回归（`product/apps/server/tsconfig.json`，未改这些模块，仅回归确认）：licenseRestrictedWhitelist 3 / rr33CredentialSecurityRegression 4 / serverLicensePolicy 7 / serverLicenseHttpBypass 7 / serverLicenseInternalBypass 5 / serverLicenseGatewayHandoff 3 / serverLicensePluginServerGateway 5 | 34 pass / 0 fail |
| `bun run --cwd apps/desktop typecheck` / `bun run --cwd apps/web typecheck` | exit 0 / exit 0 |

## 7. 未做 / 限制（必须报告）

1. **未重建、未替换当前交付安装包**：`out/finalTestBuild/run-20261225-105215/artifacts/v2/eVideo-V2-Setup-2.0.0-Offline.exe`（SHA-256 `cd95b8e3…4d4c8`）原样未动；修复要到达测试人员必须由负责人批准按 `docs/release/windowsInstallerBeta.md` 隔离重建。**已发出的 10:53 包仍需要测试机按用户指南 §1 导入根证书 + 设置 `NODE_USE_SYSTEM_CA=1` + 注销重登**。
2. 测试机不可达：无法直接读取其 `app.log`/证书存储；「测试机未生效 `NODE_USE_SYSTEM_CA` 或未导入根证书」是结合服务端零登录尝试与本机复现得到的**高置信推断**，不是从测试机取回的原始证据。
3. 未在真实 Windows Sandbox/干净机重跑「安装→登录」全链路（需要重建安装包，属负责人决策）。
4. 未改 i18n 字典（新增的 `CERTIFICATE_UNTRUSTED` 文案与既有 `licenseProtocol` 文案同路径，不经字典翻译；非中/英文界面沿用既有行为）。
5. 未改 `NODE_USE_SYSTEM_CA` 相关文档结论（用户指南 §1 已加注「之后的构建不再需要该环境变量」），`D-RR-24` 的信任方式由「环境变量 + 用户根存储」收敛为「应用进程内读系统根存储」，需负责人知悉确认。
6. 运行时自身缓存系统证书列表：测试机**导入根证书后需重启应用**才读到新信任集。

## 8. 证据清单

- `report.md`（本文件）、`evidence-manifest.json`
- `data/diagnosis.json`：服务端健康、证书、运行时信任集、授权库只读摘要
- `data/tls-trust-probe.json`：修复前/后探针结果（子进程无 `NODE_USE_SYSTEM_CA`）
- `harness/diagnosisProbe.ts`、`harness/tlsTrustProbe.ts`：只读探针脚本
- `test-results/`：新增测试、既有授权回归、typecheck 输出
