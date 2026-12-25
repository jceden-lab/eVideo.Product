# EVIDEO-V2-U5-L3-T2 · 隔离 Windows 客户端（Windows Sandbox）跨机等效验收

执行日期：2026-12-24（+08:00）｜执行者：Codex｜性质：隔离 Windows 客户端等效验证
**最终状态：`EVIDEO_V2_U5_L3_T2_ISOLATED_WINDOWS_CLIENT_ACCEPTANCE_COMPLETE_WITH_LIMITATIONS`**

> 说明：本轮在负责人同一台 Windows 电脑上，用**全新一次性的 Windows Sandbox 虚拟机**作为“第二台 Windows 电脑”的等效测试端。
> 这是隔离 Windows 客户端等效验证，**不是**真实第二台物理电脑验收。产品源码、授权服务（PID 46032）、回环服务（PID 9544）、数据库、防火墙、主机证书信任、主机环境变量、DNS/路由、既有 VM 均未被修改。

---

## 1. 实际采用的环境与第一阶段能力探测（只读）

| 探测项 | 实测 | 结论 |
| --- | --- | --- |
| Windows Sandbox 功能 | `Containers-DisposableClientVM = Enabled`；`C:\Windows\System32\WindowsSandbox.exe`、`WindowsSandboxClient.exe` 均存在 | **可用，优先采用**（功能在 2026-12-21 R3 轮已由负责人批准启用；本轮未改功能、未重启） |
| Hyper-V | `Get-VM` 仅一个既有 VM `eVideoA2Offline-20261208`（State=Off，属 A2 工作产物） | 可用；**未启动、未改动** |
| 主机虚拟化条件 | Windows 11 专业版 10.0.26300，已提权会话；`vmcompute` 服务在跑 | 满足 |
| 网络边界 | 8443 仅 `192.168.2.90`（PID 46032 bun）监听；8092 仅 `127.0.0.1`（PID 9544 bun）监听；三档防火墙均 Off | 与服务未变状态一致 |
| 隔离环境访问主机 LAN 地址 | Sandbox 内 `Test-NetConnection 192.168.2.90:8443` = True、ICMP = True；`[Net.Dns]::GetHostAddresses('192.168.2.90')` = 192.168.2.90 | 可达 |

- 本轮**未**安装/启用任何 Windows 功能、未重启、未改 BIOS、未改防火墙/路由/DNS/静态 IP。
- 宿主机未被触碰：无本地账号/服务/信任库写入（对比见 `data/host-baseline-compare.json`）。

## 2. 第二阶段 · 在隔离环境内建立独立客户端

### 2.1 Sandbox 配置（`sandbox/eVideo-T2-IsolatedClient.wsb`，实际启动）

- `Networking=Enable`（**仅**为让访客访问 `192.168.2.90:8443`；其副作用见 §4）。
- `VGpu/AudioInput/VideoInput/ClipboardRedirection=Disable`，`MemoryInMB=8192`。
- 映射：只读输入 `harness→C:\EVInput\scripts`、`certs→C:\EVInput\certs`、`tool→C:\EVInput\tool`（bun.exe）、`desktop→C:\EVInput\desktop`（真实 `licenseClient.ts`+`licenseProtocol.ts` 副本）、`desktopapp→C:\EVInput\desktopapp`（现有 V2 dev 桌面构建副本）；读写 `out→C:\EVOutput`、`control→C:\EVControl`。
- **未**映射宿主 `%LOCALAPPDATA%`、用户配置、宿主 eVideo 安装/数据目录、证书存储；**未**传 CA 私钥或任何 `.key` 文件（仅 `ca.pem` 与对照 `untrusted-ca.pem` 两个**公钥证书**）。
- `<LogonCommand>` 启动访客内常驻作业代理 `agent-loop.ps1`，宿主逐阶段投递作业、取回证据（同 R3 轮模式）。

### 2.2 访客身份与运行时（`sandbox/out/00-sandbox-environment.json`）

| 项 | 值 |
| --- | --- |
| 计算机名 / 用户 | `ADEE8CE1-758C-4` / `adee8ce1-758c-4\wdagutilityaccount`（管理员） |
| 操作系统 | Microsoft Windows 11 企业版 10.0.26100（Build 26100，64 位；Microsoft Corporation “Virtual Machine”） |
| 内存 / 逻辑处理器 | 8,588,824,576 B / 12 |
| 网卡 | “以太网” Microsoft Hyper-V Network Adapter，`172.23.44.148/20`，网关 `172.23.32.1`，DNS `172.23.32.1`，Profile=`Public` |
| 独立身份证明 | 宿主专属路径在访客内全部不存在：`E:\Project_ED`=False、`C:\Users\love_`=False、`C:\ProgramData\eVideo`=False、`E:` 盘不存在 |
| 运行时 | 官方 Bun **1.4.4**（revision `38afee6c…`，sha256 `cb1d8e65…c244`，与宿主 T1c 记录一致），访客内 `C:\EVTool\bun.exe`；PowerShell 5.1.26100.9818 |
| 创建/销毁 | 实例①（`172.23.44.207`）因安装步骤阻塞被丢弃，产物归档于 `sandbox/attempt1-blocked-install-prompt/`；实例②（`172.23.44.148`）承载全部证据，结束时由宿主关闭 Sandbox 客户端进程，`vmwp`=0、`WindowsSandbox*`=0 |

### 2.3 根证书：只装到访客 `CurrentUser\Root`，仅公钥（`sandbox/out/01-ca-inspection-and-install.json`）

| 项 | 值 |
| --- | --- |
| Subject / Issuer | `CN=eVideo U5-L3 T0 Temporary Root CA` |
| SHA-256 指纹 | `4BD9C2A52CB8C6401E95DA59F39CB3E3388F89FE823E1944AB9775BA23B7D2C4` |
| SHA-1 指纹 | `63654FF4724475C91A783B2D64F110CB42090552` |
| 文件 sha256 / 字节 | `f87b8962…2b91` / 1224（与 T1c 记录一致） |
| 有效期 | 2026-12-24T06:29:36Z → 2027-01-23T06:29:36Z；CA:TRUE pathlen:0；KeyUsage=CertSign/CRLSign |
| 是否含私钥 | `HasPrivateKey=False`；访客内不存在 `ca.key`（`caKeyFileMapped=False`） |
| 指纹一致性 | 访客内对映射副本重新计算 → sha256/sha1 均与负责人电脑上的 CA **一致**；`sha256Match=true, sha1Match=true` |
| 安装位置 | 访客 `CurrentUser\Root`（`certutil.exe -user -addstore Root <ca.pem>`） |
| 安装前后 | `CurrentUser\Root` 15 → **16**（新增 1 项且含该指纹）；同一次枚举中 `LocalMachine\Root` 15→15 未变、`CurrentUser\My`=0 未变 |
| 叶证书未当根安装 | LAN 叶 `4B3BBD49…0093`、T0 回环叶 `E4261477…B826` 在安装前后于全部 6 个存储中 `containsThumbprint=false` |
| 对照 CA 未安装 | `untrusted-ca.pem`（`0D5039FA…4269`）仅作负向输入，任何存储均未安装 |

安装方法说明：第一次以作业代理**进程内** `.NET X509Store.Add` 安装时出现交互式证书确认框并阻塞（该次 Sandbox 实例已丢弃、记录归档）；改为 `certutil.exe -user -addstore Root` 在访客内成功，随后用 TLS 探针（下节 T2-03）证明信任实际生效。

### 2.4 用户变量（仅访客）

- `[Environment]::SetEnvironmentVariable('NODE_USE_SYSTEM_CA','1','User')` → `HKCU\Environment` 读回 `'1'`，新起子进程实测 `NODE_USE_SYSTEM_CA=1`。
- Machine 作用域 `HKLM\…\Environment` 无该值；`NODE_EXTRA_CA_CERTS` / `NODE_TLS_REJECT_UNAUTHORIZED` / `SSL_CERT_FILE` / `EV_LICENSE_SERVICE_URL` 均未设置。
- 宿主同名变量未被触碰（host baseline 前后一致）。`sandbox/out/02-user-env-and-connectivity.json`

## 3. 第三阶段 · 最小跨机验收结果

所有探针都以**全新的子进程环境块**（进程环境 + Machine/User 注册表）在访客内运行，等价于“新登录的客户端”。

| 编号 | 验收项 | 预期 | 实测 | 判定 |
| --- | --- | --- | --- | --- |
| T2-01 | 隔离客户端访问 HTTPS Health | HTTP 200 | Bun 1.4.4(系统 CA) **200** `{"code":200,"data":{"status":"ok"}}`；curl.exe(Schannel 系统存储) **200** `ssl_verify_result=0`；.NET HttpWebRequest **200** | **通过** |
| T2-02 | 使用系统根证书信任访问 | 成功 | 仅装 `CurrentUser\Root` 后，Schannel 不带 `--cacert` 成功（见注）；.NET 系统存储成功；Bun 系统作用域含该 CA | **通过**（注：离线时 Schannel 吊销检查报 `CRYPT_E_NO_REVOCATION_CHECK` exit 35，加 `--ssl-no-revoke` 后 200；见 §6） |
| T2-03 | Bun 1.4.4 + `NODE_USE_SYSTEM_CA=1` | 成功 | fetch **200**；默认信任集 118 → **145** 且包含该 CA（system 作用域 27 项含该 CA） | **通过** |
| T2-04 | Bun 未启用系统 CA 时访问 | TLS 验证失败 | `TypeError UNABLE_TO_VERIFY_LEAF_SIGNATURE`（unable to verify the first certificate），默认信任集 118（不含该 CA） | **通过** |
| T2-05 | 错误 CA 访问 | TLS 验证失败 | Bun 仅信任对照 CA（`NODE_EXTRA_CA_CERTS=untrusted-ca.pem`、无系统 CA）→ `UNABLE_TO_VERIFY_LEAF_SIGNATURE`；curl `--cacert untrusted-ca.pem` → exit 60 | **通过** |
| T2-06 | 主机名或 SAN 不匹配 | TLS 验证失败 | Bun 1.4.4(系统 CA) 对真实服务以 **SAN 之外**的名字握手 → `ERR_TLS_CERT_ALTNAME_INVALID`；curl `--resolve evideo-u5l3t2-probe.invalid:8443:192.168.2.90` → `SEC_E_WRONG_PRINCIPAL` exit 60；访客内回环中继下 curl 同样 exit 60 | **通过** |
| T2-07 | 普通授权 API 无凭据访问 | 业务 401 | `GET /api/license/auth/verify`（无 Authorization）→ **401** `ACCESS_TOKEN_MISSING` | **通过** |
| T2-08 | 不存在的合成账号登录 | 业务 401，不创建账号 | `POST /api/license/auth/login`（合成 `ev-t2-probe-nonexistent-20261224`）→ **401** `INVALID_CREDENTIALS`；授权库行数前后不变（业务表全 0、`licenseSchemaMigration` 1） | **通过** |
| T2-09 | 隔离客户端访问管理 API | HTTP 404 | **未达到**：访客的管理 API 请求全部得到 **401 `ADMIN_UNAUTHORIZED`**（30/30），因为 Sandbox 的 NAT 把访客源地址改写成了主机自己的 LAN 地址 `192.168.2.90`，管理接口的“仅本机”守卫判为本机 → 走到 Bearer 校验；**非本机来源的 404 分支未被触发** | **未证明**（环境限制，见 §4） |
| T2-10 | 真实 Desktop 授权客户端请求 | 能完成 TLS 握手并收到业务 HTTP 响应 | 真实未改动的 Desktop 授权客户端模块 `licenseClient.ts` 在访客内 Bun 1.4.4 + 系统 CA 下：`verify` → http **401** `ACCESS_TOKEN_INVALID`；`login`（合成）→ http **401** `INVALID_CREDENTIALS`；`listDevices` → http **401** `ACCESS_TOKEN_INVALID`；不设 `NODE_USE_SYSTEM_CA` 时三次均 `network`（TLS 被拒）。完整 Desktop 进程亦在访客内启动（见 §5），但**完整 Desktop GUI 验证未完成** | **通过（真实 Desktop 授权客户端模块）；完整 Desktop 应用未完成** |

证据：`sandbox/out/03-trust-probes.json`、`04-san-mismatch-followup.json`、`05-business-api-probes.json`、`06-admin-repeat-peer-sampling.json`、`07-desktop-license-client-probe.json`、`08-desktop-app-launch.json`。

## 4. T2-09 专项 · 服务端实际观察到的 socket remoteAddress

任务要求“必须证明请求确实来自隔离客户端、检查服务端实际观察到的 socket remoteAddress、不得伪造跨机结论”。本轮明确**没有**得到非本机来源的 404，根因是 Sandbox 的网络隔离方式：

> 说明：授权服务进程（PID 46032）自身不写逐请求日志（其 stdout 仅含启动行），本轮也不能重启或改动它，因此“服务端实际观察到的远端地址”取宿主 TCP 表中服务监听 8443 的对端地址——在无反向代理的直连下，该值就是 `request.socket.remoteAddress` 的来源。

- 访客在 24 秒内重复发出 30 次管理 API 请求（`GET /api/license/admin/users/devices?userId=…`，并故意伪造 `X-Forwarded-For`/`X-Real-IP`/`Forwarded`），**30/30 返回 401 `ADMIN_UNAUTHORIZED`**（`sandbox/out/05`、`06`）。
- 同一时间窗内，宿主对授权服务 8443 的 TCP 表采样（`data/host-observed-tcp-peers-8443.json`，40 s / 100 ms 间隔，64 次迭代）只观察到：
  - `192.168.2.90:8443 ← 0.0.0.0:0` `Listen` `pid 46032`
  - `192.168.2.90:8443 ← 192.168.2.90:57170` `Established` `pid 46032`
- 访客自己的地址是 `172.23.44.148`，但 Hyper-V Default Switch / WinNAT 在出访客时把源地址改写为主机 LAN 地址 `192.168.2.90`。服务端 `request.socket.remoteAddress` 即该 TCP 对端地址 → 等于 `configuredHost` 且属本机接口集合 → `isLocalAdminClientAddress()` 返回 true → 返回 401 而不是非本机的 404。
- 对照：同一时刻**宿主本机**发同样请求也是 401 `ADMIN_UNAUTHORIZED`（`data/host-local-control-requests.txt`）；宿主本机未知路由为 404 `NOT_FOUND`（76 B），本可作为 404 形态基线，但**本轮没有**任何证据表明访客拿到了该 404。
- 因此：**T2-09 的“非本机来源 → 404”没有被本轮证明**。该分支目前只由仓库自动化用例（`verification/licenseBuiltInHttps.test.ts`）覆盖，仍需真实第二台电脑现场验证。

## 5. T2-10 专项 · 真实 Desktop 授权客户端与完整 Desktop 应用

1. **真实 `licenseClient.ts`（未改动，sha256 记录于 `07-desktop-license-client-probe.json`）**：在访客内以 Bun 1.4.4 + 持久化用户变量运行，走其默认全局 `fetch`，完成真实 TLS 握手并收到业务层 HTTP 401 响应（见上表）。关闭 `NODE_USE_SYSTEM_CA` 后三次全部 `network`，说明请求确实依赖系统根信任。
2. **完整 Desktop 开发构建（`toonflow/build/desktop/products/v2/app/dev-win-x64/eVideoV2-dev`，未改动）**：复制到访客 `C:\EVApp` 后启动成功——`launcher.exe`(pid 6940) → `bun.exe … Resources\main.js`(pid 6860)，内置服务 `127.0.0.1:49890` 与 `127.0.0.1:50000`，窗口标题 `eVideo`，创建了 `%LOCALAPPDATA%\eVideoV2\data`；`app.log` 记录桌面进程启动与内置服务。但：
   - Sandbox 镜像**没有 WebView2 运行时**：`ERROR: WebView2 runtime is not available. Please install Microsoft Edge WebView2 Runtime`、`ERROR: Cannot evaluate JavaScript on a webview that failed creation` → UI 无法创建；
   - 全新访客用户配置里没有已存会话，运行中的 Desktop 进程**没有**向授权服务发任何请求（`tcpToServiceByTree = 0`）。
   - 结论：**完整 Desktop GUI 路径的跨机验证未完成**；本轮 T2-10 的证据来自真实 Desktop 授权客户端模块在访客内的真实请求，未伪报为完整 Desktop 通过。

## 6. 已知限制与失败方法记录

1. **Windows Sandbox ≠ 第二台物理机**；不可据此宣布真实跨机验收通过。
2. **T2-09 未证明**（§4）。
3. **完整 Desktop 应用未跑通**：Sandbox 镜像缺 WebView2 运行时；且新访客无已存会话 → 应用不发授权请求。
4. **Schannel 离线吊销检查**：访客内 `curl.exe`（Schannel）直连报 `CRYPT_E_NO_REVOCATION_CHECK`（exit 35），因为私有测试 CA 无 CRL/OCSP 且访客离线；系统存储信任的验证改用 `--ssl-no-revoke`。Bun 1.4.4 与 .NET Framework 4.x 不受影响。宿主上同一现象在 `data/host-baseline-*.json` 的 `hostHealthViaLan.plain` 亦有记录。
5. **访客 hosts 文件方法失败**：在访客内追加 `192.168.2.90 evideo-u5l3t2-probe.invalid` 后 `getaddrinfo`/`ping`/Bun 仍 `ENOTFOUND`（该 Sandbox 构建下未生效），随后已还原该行。T2-06 改用 `curl --resolve` 与**访客内**回环中继（`netsh interface portproxy 127.0.0.2:18443 → 192.168.2.90:8443`，仅存在于一次性访客内，用后已删除）完成，均为真实 TLS 握手到真实服务的名字不匹配失败。
6. **首次安装方法阻塞**：进程内 `.NET X509Store.Add` 触发交互式确认框阻塞，实例①作废并按序归档；实例②用 `certutil -user -addstore Root` 成功。
7. 未创建任何账号/租户/设备/会话；仅合成标识；未联网（除 Windows Sandbox 自身基础设施外无出网调用）；未调用任何真实模型。

## 7. 第四阶段 · 主机保护、清理与工作区

- `data/host-baseline-before.json` / `host-baseline-after.json` / `host-baseline-compare.json`：PID 46032 与 PID 9544 **同一进程、同一启动时间、同一命令行**、监听不变、健康 200；宿主证书存储（`CurrentUser\Root` 62 项含 T0 CA、`LocalMachine\Root` 55 项）、宿主环境变量、防火墙三档状态、IP/DNS、hosts 文件 sha256、T0 CA 文件清单、授权数据目录文件清单与日志清单**全部逐项一致**；Hyper-V 仅原有 Off 的 A2 VM；Git 分支/HEAD 不变。
- 授权库：仅以副本只读统计，行数前后一致（业务表 0 行），见 `data/db-inspection-before.json` / `-after.json`（未直接哈希在用的 `license.sqlite`，`host-baseline-*.json` 中记录 `hashNote=file-in-use`）。
- Sandbox 清理：向访客写入停止标志后由宿主结束 `WindowsSandbox`/`WindowsSandboxClient` 进程；复核 `vmwp`=0、`WindowsSandbox*`=0；一次性 VM 磁盘随实例丢弃。宿主机未新增任何持久化设置（Sandbox 自身缓存目录为系统行为）。
- 临时暂存目录 `%TEMP%\evideo-t2-isolated-20261224`（作废实例①）与 `%TEMP%\evideo-t2-iso2-20261224`（本轮输入/输出/授权库副本）仍留在系统临时目录：本轮执行策略拒绝 `Remove-Item`，未自动删除。其中仅含公开证书副本、`bun.exe` 副本、现有 dev 构建副本和授权库空库副本（业务表 0 行，非私钥、非正式数据），建议负责人自行删除这两个目录。
- **Git**：分支 `V1.0.0.0_dev`、HEAD `aeab5405adaf485846fe57a980b515734db00d8e`，本轮无任何 Git 写操作；本轮唯一新增为未跟踪目录 `verification/evidence/v2-u5-l3-t2-isolated-windows-client-20261224/`。
- **未触碰**：PID 46032 未 Stop/Restart/修改/替换；PID 9544 及其 8092 回环未操作；CA 私钥未读取/复制/导出（私有 key 文件仅记录元数据，内容从未读取）；未改防火墙/DNS/IP/路由/主机证书信任/环境变量；未覆盖任何既有证据目录。

## 8. 文件索引

- `report.md`（本文件）；`evidence-manifest.json`（`seal` 生成，`verify-manifest` 校验）。
- `data/summary.json`（机器可读结论）、`data/certificates-ca.json`（CA/叶/对照 CA 公开元数据与指纹）、`data/redaction-scan.json`（脱敏扫描 0 命中）、`data/host-baseline-before.json`/`-after.json`/`-compare.json`、`data/db-inspection-before.json`/`-after.json`、`data/host-observed-tcp-peers-8443.json`（服务端对端观测）、`data/host-local-control-requests.txt`。
- `harness/`：宿主脚本 `captureHostBaseline.ps1`、`runJob.ps1`、`sampleServicePeers.ps1`、`redactionScan.ps1`、`inspectLicenseDbCopy.ts`；访客脚本 `agent-loop.ps1`、`lib.ps1`、`bunTrustProbe.ts`、`businessApiProbe.ts`、`adminRepeatProbe.ts`、`desktopLicenseClientProbe.ts`；作业 `harness/jobs/job00…job08*.ps1`。
- `sandbox/eVideo-T2-IsolatedClient.wsb`；`sandbox/out/`（访客写回的 00–08 JSON、`agent-status.txt`、`progress.log`、`job.out`）；`sandbox/attempt1-blocked-install-prompt/`（作废实例①的现场）。

## 9. 最终状态

```text
EVIDEO_V2_U5_L3_T2_ISOLATED_WINDOWS_CLIENT_ACCEPTANCE_COMPLETE_WITH_LIMITATIONS
```

（真实第二台物理电脑的验收仍未完成；T2-09 的非本机 404 分支仍需在真实第二台电脑上现场验证。本轮到此停止，未启动 U5-L4，未构建正式安装包，未创建内测账号。）
