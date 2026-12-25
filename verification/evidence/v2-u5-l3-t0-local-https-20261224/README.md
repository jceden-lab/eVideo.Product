# V2 U5-L3-T0 本机回环 HTTPS 部署预检证据（2026-12-24，开发机）

任务：`EVIDEO-V2-U5-L3-T0-LOCAL-HTTPS-DEPLOYMENT-PREFLIGHT`

最终状态：

```text
EVIDEO_V2_U5_L3_T0_LOCAL_HTTPS_PREFLIGHT_COMPLETE_PENDING_OWNER_DECISION
```

本目录只保存**脱敏**验证证据：基线快照、证书公开信息（不含私钥）、生命周期输出、TLS/管理 API 探针结果、数据库与 ACL 检查、可复现的验证脚本。
不含管理员令牌、口令、私钥内容或 PEM 证书正文；临时 TLS 目录的绝对路径在证据中以 `<TLS_DIR>` 代替。

## 结论

T0 **通过**：U5-L3A 的内置 HTTPS 授权服务能在负责人本机以 `internal-test` + `127.0.0.1:8443` + TLS（最低 1.2）独立启动、通过完整证书校验提供 HTTPS health、并能被生命周期脚本安全停止；受保护实例 PID 9544 / `127.0.0.1:8092` 全程未受影响。

一个中等严重度的宿主兼容问题被发现并记录（见 `logs/04`）：生命周期脚本在 PowerShell 7.5+ 下 `Stop`/`Status` 无法识别运行实例；按权威操作文档改用 Windows PowerShell 5.1 后行为正确。**未修改任何产品代码**。

## 内容

| 文件 | 说明 |
| --- | --- |
| `data/environment-before.json` / `data/environment-after.json` | 执行前后环境基线：Git、工作区计数、受保护实例、端口、目录、工具链 |
| `data/certificates.json` | 临时 CA / 叶证书 / 对照 CA 的 subject、序列号、有效期、SAN、密钥用途、SHA-1/SHA-256 指纹、链验证、ACL（无任何私钥内容） |
| `data/pid-file-record.json` | 新实例的 `server.pid.json` 记录（schemaVersion 2，mode=https，tls=true；无凭据、无证书路径） |
| `data/lifecycle-summary.json` | 生命周期与探针的机器可读汇总、布尔检查项 |
| `data/redaction-scan.json` | 证据目录与仓库工作树的私钥/令牌/证书路径扫描结果 |
| `data/summary.json` | 结论摘要、发现项、已知限制、未做事项、下一步 |
| `logs/02-trust-store-check-before.txt` / `logs/23-trust-store-check-after.txt` | 执行前后 Windows 证书存储核对：CA 与叶证书均未进入任何存储（Root/CA/My，CurrentUser 与 LocalMachine） |
| `logs/03-certificate-preflight.txt` | 仓库自带 `Test-InternalTestCertificate.ps1`（-ExpectedLanIp 127.0.0.1 -TrustedRootPath CA）→ `ok: true` |
| `logs/04-powershell7-host-incompatibility.txt` | PowerShell 7.5+ 宿主下 `Stop`/`Status` 失效的观察、根因与最小修复建议（未实施） |
| `logs/05-lifecycle-start.json` | `-Action Start`（exit 0，PID 18244，https，127.0.0.1:8443） |
| `logs/06-server-stdout.log` / `logs/07-server-stderr.log` | 新实例启动日志（只含协议/环境/数据目录，不含证书路径与令牌） |
| `logs/08-lifecycle-status.json` | `-Action Status`（ok=true，running=true，mode=https，tls=true，loopbackOnly=true，listenerMatchesExpected=true） |
| `logs/09-lifecycle-health-with-ca.json` | `-Action Health -TrustedRootCertificatePath <CA>` → ok=true（完整证书校验） |
| `logs/10-lifecycle-health-system-store.json` | 不带受信任根（系统存储）→ exit 1 / ok=false（CA 未安装，校验未被跳过） |
| `logs/11-lifecycle-health-wrong-ca.json` | 错误 CA → exit 1 / ok=false |
| `logs/12-tls-and-api-probe.json` | Bun 探针：TLS1.1 被拒、TLS1.2/1.3 通过、明文 HTTP 失败、错误 CA/系统存储失败、SAN 校验、管理 API 访问控制 |
| `logs/13-curl-probes.txt` | 系统 `curl.exe`（Schannel，无 `--insecure`）7 个用例：正确 CA 200 / ssl_verify_result=0、系统存储 60、错误 CA 60、localhost 主机名不匹配 60、TLS1.2 200、TLS1.1 失败、明文 HTTP 52 |
| `logs/14-openssl-probes.txt` | `openssl s_client` 6 个用例：TLS1.2/1.3 `Verification: OK`、TLS1.1 被服务端 `alert protocol version (70)` 拒绝、错误 CA、主机名不匹配、仅系统存储 |
| `logs/15-lifecycle-stop.json` | `-Action Stop`（stopped=true，stalePidFileRemoved=false） |
| `logs/16-lifecycle-status-after-stop.json` / `logs/17-lifecycle-health-after-stop.json` | Stop 后 Status/Health 均 exit 1（running=false，健康探针失败，PID 文件已移除） |
| `logs/18-database-inspection.json` | 新建空库只读检查：8 张表，业务表 0 行，仅 `licenseSchemaMigration` 1 行；读取前后 SHA-256 不变 |
| `logs/19-data-acl-check.json` | `verification/checkLicenseDataAcl.ts --dir <数据目录>` → `ok: true`，仅服务账号/SYSTEM/Administrators |
| `logs/20-icacls-data-directory.txt` | 数据目录与文件的 `icacls` 明细（受保护 DACL，无宽泛主体） |
| `logs/21-builtin-https-suite.txt` | 复跑 `verification/licenseBuiltInHttps.test.ts`：9 pass / 0 fail（含“LAN 来源访问管理路由一律 404”用例） |
| `logs/22-lifecycle-tls-suite.txt` | 复跑 `verification/licenseLifecycleTls.test.ts`：4 pass / 0 fail（含伪造 PID 文件不终止 9544） |
| `harness/*.ps1`, `harness/*.ts` | 本轮可复现的验证脚本（基线快照、证书准备、生命周期与探针、数据库检查、脱敏扫描） |
| `evidence-manifest.json` | seal 生成的清单（`ok: true` 由 `verify-manifest` 验证） |

## 关键结果

- **受保护实例**：PID 9544（bun.exe，启动于 2026-12-23 15:34:14 +08:00，命令行与监听 `127.0.0.1:8092` 不变），执行前后 `/api/license/health` 均 200 `{"status":"ok"}`；未被停止、重启、修改或复用。
- **证书**：临时 CA（`CN=eVideo U5-L3 T0 Temporary Root CA`，SHA-1 `63:65:4F:F4:72:44:75:C9:1A:78:3B:2D:64:F1:10:CB:42:09:05:52`）签发的叶证书（`CN=eVideo U5-L3 T0 Loopback Leaf`，SAN `IP Address:127.0.0.1`，EKU serverAuth，CA:FALSE），叶证书私钥匹配、链验证通过；CA/叶证书均未进入任何 Windows 信任存储。
- **数据目录**：`C:\ProgramData\eVideo\LicenseInternalTest` 开工前不存在，由 `Start` 创建并迁移出全新空库（无历史数据、无账号/租户/设备），ACL 仅服务账号 + SYSTEM + Administrators。
- **生命周期**：Start → Status(ok) → Health(ok，完整校验) → 探针 → Stop(stopped=true) → Status/Health 均失败；8443 释放，PID 文件移除，新进程退出。
- **TLS**：TLS 1.2 / 1.3 握手成功且 `authorized=true`；TLS 1.1 被服务端 `alert protocol version` 拒绝；明文 HTTP 打 TLS 端口失败；错误 CA、仅系统存储、主机名 `localhost` 全部被拒；未使用 `curl -k` 或任何跳过校验手段。
- **管理 API**：回环来源无/错 Bearer → 401；伪造 `X-Forwarded-For`/`Forwarded` 仍 401；有效 Bearer 的只读探针通过来源与令牌校验后进入业务查询（userId 不存在 → 404，无副作用）。非本机来源一律 404 的现场负向测试在仅监听回环的实例上不可行，由 `logs/21` 的自动化用例覆盖。

## 边界

- 仅开发机本机回环预检（`127.0.0.1:8443`）；**未监听任何 LAN 地址**、**未修改防火墙**、**未安装根证书**、**未创建内测账号/租户/设备**、**未构建安装包**、**未调用真实模型**、**未执行任何 Git 写操作**。
- 未进入 T1（Windows 系统根证书信任 / Bun Desktop 信任）、T1b（`NODE_EXTRA_CA_CERTS`）、T2（另一台 Windows 的 LAN HTTPS 验证）。
- 临时 TLS 目录（仓库外、ACL 收紧）与本次数据目录在预检后保留，去留由负责人决定；首次误用 pwsh 7 宿主留下的空目录已改名隔离，未删除、未复用。

```text
EVIDEO_V2_U5_L3_T0_LOCAL_HTTPS_PREFLIGHT_COMPLETE_PENDING_OWNER_DECISION
```
