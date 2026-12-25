# V2 U5-L3 T1c + T2 内测 HTTPS 部署证据（2026-12-24，负责人电脑/开发机）

任务：`EVIDEO-V2-U5-L3-T1-T2 · INTERNAL TEST HTTPS DEPLOYMENT`

最终状态：

```text
T1C_PASSED_T2_OWNER_PC_DEPLOYED_CROSS_PC_PENDING
```

本目录只保存脱敏证据：不含管理员令牌、口令、私钥内容或 PEM 证书正文。CA/叶证书只记录公开信息与指纹。

## 一、T1c：CurrentUser\Root + NODE_USE_SYSTEM_CA=1（通过）

| 步骤 | 结果 | 证据 |
| --- | --- | --- |
| 安装 T0 根 CA（仅公开证书 `ca.pem`）到 `CurrentUser\Root` | 成功；SHA-1 `63654FF4…0552` 与负责人确认框指纹一致；`HasPrivateKey=False`；仅出现在 `CurrentUser\Root`（62→含 1 项），Leaf 未装入任何 Root | `logs/01-trust-store-after-install.txt` |
| 用户环境变量 `NODE_USE_SYSTEM_CA=1` | 仅 `HKCU\Environment`；Machine 未设；未设 `NODE_EXTRA_CA_CERTS` / `NODE_TLS_REJECT_UNAUTHORIZED` / `SSL_CERT_FILE` | `logs/02-user-env-node-use-system-ca.txt` |
| 未设环境变量（仅装根证书）的全新 Bun 1.4.4 进程 | **失败**（`UNABLE_TO_VERIFY_LEAF_SIGNATURE`）；默认信任 118 条不含该 CA → 证明“仅装 Windows 根证书”不足，必须有 T1c | `logs/04-bun-probe-no-env.json` |
| 新进程带 `NODE_USE_SYSTEM_CA=1` | **成功**：默认信任 118→258（含该 CA），`https://127.0.0.1:8443/api/license/health` → 200 `{"status":"ok"}` | `logs/05-bun-probe-system-ca.json` |
| 负向：主机名不匹配（`localhost`） | 被拒 `ERR_TLS_CERT_ALTNAME_INVALID` | `logs/06-bun-probe-hostname-mismatch.json` |
| 负向：错误 CA 签发的叶证书 | 被拒 `UNABLE_TO_VERIFY_LEAF_SIGNATURE`（即使已启用系统信任） | `logs/10-wrong-ca-negative.jsonl`、`logs/09-…txt` |
| Desktop 真实授权请求代码（`licenseClient.ts` 的默认全局 `fetch`） | 带环境变量：`verify`→http 401 `ACCESS_TOKEN_INVALID`、`login`（合成不存在账号）→401 `INVALID_CREDENTIALS`、`listDevices`→401；不带环境变量：三次全是 `network`（TLS 握手被拒） | `logs/07-…json`、`logs/08-…json` |
| 正式启动链环境变量继承 | `startupLauncher.exe → launcher.exe → bun.exe main.js`：bun 子进程环境块实测含 `NODE_USE_SYSTEM_CA=1`、`EV_LICENSE_SERVICE_URL`、`TOONFLOW_STARTUP_PID=30416`；单测 `launcher.exe → bun.exe` 同样含该变量 | `logs/29-startup-launcher-chain-env/…`、`logs/13-launcher-env-with-user-env/…` |
| 真实 Desktop 启动（dev 构建 + T0 HTTPS 服务） | 窗口正常打开（标题 `eVideo V2`），内置服务 `127.0.0.1:50138`；日志状态迁移 `AUTHENTICATING/RESTORING → UNAUTHENTICATED/SESSION_INVALID`（该终态只能由 HTTP 层 401 业务错误产生，TLS 失败会进入 `RESTRICTED/NETWORK_UNAVAILABLE`）→ Desktop 全局 fetch 经正常证书校验访问 HTTPS 成功 | `logs/14-desktop-startup-observation.json`、`logs/15-desktop-launcher-console-excerpt.txt` |
| 是否需要 T1b | **不需要**（T1c 已通过；未实施 T1b，未改产品代码） | — |
| 其它 Provider / 应用启动 | 未调用任何真实模型；应用启动、窗口、内置服务与 WebView2 均正常；环境变量只扩展系统信任集合 | 上两行证据 |

说明：T1c 的 Desktop 启动观测显示，dev 构建读取到一份既有已存刷新凭据并尝试 `refreshSession()`，服务返回 401 导致 `dropSession("SESSION_INVALID")`（既有产品行为，非本轮代码改动）；未创建任何账号/设备/会话（数据库业务表全 0 行）。

## 二、T2：LAN HTTPS 部署（负责人电脑侧完成；跨电脑验证未完成）

| 项目 | 结果 |
| --- | --- |
| 实际 LAN IPv4 | `192.168.2.90/24`（`以太网`，DHCP，网关 `192.168.2.1`）；Profile=`Private` |
| 8443 | T1c 回环实例先按 `-Action Stop` 停止；T2 前无监听 |
| 现有 T0 CA | 复用；有效期 2026-12-24 06:29:36Z → 2027-01-23 06:29:36Z；私钥 `openssl pkey -check` 有效；本轮未新建 CA、未复制 CA 私钥、T0 目录 9 个文件哈希前后完全一致 |
| T0 回环节证书 | 复检 `-ExpectedLanIp 192.168.2.90` → `ok:false`（SAN 不含 LAN IP），对 T2 不可用，未复用 |
| 新叶证书 | `C:\ProgramData\eVideo\LicenseTlsInternalTestLan-20261224\lan-leaf.pem`（+ 新 `lan-leaf.key`，目录/文件 ACL 收紧）；由现有 T0 CA 签发；SAN `IP:192.168.2.90, IP:127.0.0.1`；EKU `serverAuth`；`CA:FALSE`；serial `5C5EFB…9E97`；SHA-1 `4B3BBD49…0093`；到期 2027-01-07；仓库自带 `Test-InternalTestCertificate.ps1` → `ok:true` |
| 服务启动 | Windows PowerShell 5.1 生命周期脚本 `-Action Start`：`https://192.168.2.90:8443`，`internal-test`，内置 HTTPS（最低 TLS 1.2），数据目录 `C:\ProgramData\eVideo\LicenseInternalTest`（既有独立库，无第二份库、无账号） |
| PID / 监听 | 新实例 **PID 46032**，仅监听 `192.168.2.90:8443`；Status `ok:true / listenerMatchesExpected:true / loopbackOnly:false`；Health（系统存储与 `-TrustedRootCertificatePath` 两种）`ok:true` |
| 负责人电脑经 LAN IP 完整证书校验 | `curl.exe`（Schannel 系统存储，无 `--cacert`）→ 200 `ssl_verify_result=0`；显式 `--cacert` T0 CA → 200；错误 CA → exit 60；Bun 无环境变量 → `UNABLE_TO_VERIFY_LEAF_SIGNATURE`；Bun 带 `NODE_USE_SYSTEM_CA=1` → 200；Bun 仅 `NODE_EXTRA_CA_CERTS=<错误 CA>` → 失败；`openssl s_client` → `Verify return code: 0 (ok)`（TLSv1.3），错误 CA → 21；Desktop 真实 `licenseClient` 经 LAN URL → http 401 业务错误 |
| 普通授权 API | `GET /api/license/health` 200；`GET /api/license/auth/verify`（无令牌）→ 401 `ACCESS_TOKEN_MISSING`；`login`（合成不存在账号）→ 401 `INVALID_CREDENTIALS`（无副作用） |
| 管理 API 非本机来源拒绝 | 负责人电脑上的同机来源（含经 LAN IP、含 WSL 实测）都被视为本机接口地址 → 无/错 Bearer → 401 `ADMIN_UNAUTHORIZED`，伪造 `X-Forwarded-For`/`Forwarded` 无效（仍 401）。**真实非本机来源的 404 现场负向无法在单机复现**（由 `verification/licenseBuiltInHttps.test.ts` 自动化用例覆盖；需第二台电脑真实验证） |
| 受保护 8092 | `http://192.168.2.90:8092` 连接失败；仍仅 `127.0.0.1:8092`，PID 9544 |
| 防火墙 | 三档全 OFF，未启用/未修改/未新增任何规则 |
| 数据库 | 只读检查：8 表，业务表 0 行，仅 `licenseSchemaMigration` 1 行；读取前后主库 SHA-256 不变（`logs/28-database-inspection.json`） |
| 轮末状态 | **LAN HTTPS 实例 PID 46032 保持运行**（等待第二台电脑）。管理员令牌仅在启动进程环境临时生成、未落盘；需管理 API 时请用负责人自己的令牌 `-Action Restart` |

## 三、第二台 Windows 测试电脑

**未提供/未记录**（仓库模板仍为占位符，历史交接无测试机信息；按范围控制未做任何网络探测）。
因此以下**均未执行**：测试机导入 CA 根证书到 `CurrentUser\Root`；设 `NODE_USE_SYSTEM_CA=1`；实际 LAN URL HTTPS；Desktop 实际请求；错误 CA 失败；管理 API 非本机来源 404 现场验证。
**T2 不宣布完整通过。** 等待负责人提供测试电脑。

## 四、受保护实例与工作区

- PID 9544：前后同一进程（启动 2026-12-23 15:34:14），命令行不变，仅 `127.0.0.1:8092`，`/api/license/health` 始终 200；未被停止、重启、修改或复用。
- Git：分支 `V1.0.0.0_dev`、HEAD `aeab5405…` 不变；无任何 Git 写操作；已跟踪文件 0 改动；本轮唯一新增为未跟踪目录 `verification/evidence/v2-u5-l3-t1c-t2-20261224/`。
- 持久状态变化：`CurrentUser\Root` 增加 T0 根 CA；`HKCU\Environment` 增加 `NODE_USE_SYSTEM_CA=1`；新增 `C:\ProgramData\eVideo\LicenseTlsInternalTestLan-20261224`；`LicenseInternalTest` 数据目录新增本轮运行日志与 `server.pid.json`；LAN HTTPS 实例 PID 46032 运行中。

## 五、文件索引

- `data/environment-before.json` / `data/environment-after.json`：前后基线（Git、9544、端口、六个证书存储、环境变量、T0 TLS 目录哈希、数据目录、网卡、Profile、防火墙）。
- `data/certificates-t2.json`：新 LAN 叶证书与 T0 CA 公开信息、链验证、CA 文件哈希前后一致证明。
- `data/summary.json`：机器可读结论；`data/redaction-scan.json`：脱敏扫描（0 发现）。
- `harness/`：本轮可复现脚本（环境快照、Bun 信任探针、Desktop 客户端探针、进程环境块读取、启动器继承探针、启动观测、LAN 证书签发、脱敏扫描）。
- `logs/01…29`：按执行顺序的脱敏输出（证书 PEM 正文、私钥、令牌值均未写入）。
- `evidence-manifest.json`：`seal` 生成，`verify-manifest` 校验。

```text
T1C_PASSED_T2_OWNER_PC_DEPLOYED_CROSS_PC_PENDING
```
