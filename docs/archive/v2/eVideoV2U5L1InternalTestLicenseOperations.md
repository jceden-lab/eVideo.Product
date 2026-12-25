# eVideo V2 U5-L1 内部测试授权部署操作与验收清单

任务编号：`EVIDEO-V2-U5-L1-INTERNAL-LICENSE-TEST-READINESS`

最终状态：`EVIDEO_V2_U5_L1_INTERNAL_TEST_LICENSE_READINESS_COMPLETE_PENDING_OWNER_ACCEPTANCE`

性质：本文件是 `docs/eVideoV2ImplementationPlan.md`、`docs/eVideoV2ProductStrategyAndRoadmap.md` 与 `docs/eVideoV2U5DeploymentReadinessReport.md` 的内部测试授权操作补充，不建立平行总体规划，也不扩大任何批准范围。

> 本轮只完成工程准备、模板、脚本与静态/自动化验证。**未实际执行**主机部署、证书安装、防火墙修改、局域网监听、真实异机连接或最终测试安装包构建。以下命令均为后续 U5-L2/U5-L3/U5-L4 经负责人确认后的操作说明，不得视为已经执行或已经通过。

## 1. 路线与边界

| 路线 | 内容 | 当前状态 |
| --- | --- | --- |
| U5-L1 | 本地授权服务闭环准备及验收 | 本轮工程准备完成，等待负责人验收 |
| U5-L2 | 负责人本机 Desktop 人工验收 | 未执行；需负责人接受 U5-L1 并提供本机测试数据目录/管理员凭据 |
| U5-L3 | 公司局域网测试服务部署及连接验收 | 未执行；需负责人确认 LAN IP、CIDR、网络配置文件、端口、证书、nginx 与防火墙执行批准 |
| U5-L4 | 内部测试包构建、安装及交付 | 未执行；依赖 U5-L2/U5-L3 通过及最终确认的 LAN HTTPS 地址 |
| U5-L5 | 内部测试反馈收口 | 未开始 |
| U5-P1 | 正式部署资源准备 | 独立延后；不阻塞 U5-L |
| U5-P2 | 正式预发部署及服务验收 | 独立延后；不阻塞 U5-L |
| U5-P3 | 正式安装包及异机验收 | 独立延后；不阻塞 U5-L |

固定边界：

- U5-L 不依赖正式服务器、正式域名或正式凭据；U5-P 不阻塞 U5-L。
- 内部测试环境不能升级或伪装成正式生产环境；内部测试通过不代表正式生产部署通过。
- License Server 默认且本轮只允许内部测试实例监听 `127.0.0.1:8092`，不得改为 `0.0.0.0`。
- 管理 API 只在本机回环可用；局域网反向代理不得暴露 `/api/license/admin`。
- 不开放自主注册；每账号最多 2 台设备；固定到期日由管理员手动延期；不提供离线宽限期；服务不可用时客户端 fail-closed 进入受限状态。
- 不改变 U2 Token 生命周期、U3 授权状态机、U4 受限白名单、Express `trust proxy`、应用层登录限流或正式发布策略。

## 2. 目标架构与信任边界

```text
Tester Desktop
     |
     | HTTPS（系统默认证书校验，禁止跳过）
     v
Owner PC LAN IP : 8443（仅绑定该 LAN IP）
     |
     v
nginx 反向代理（精确路径+方法白名单、按真实 TCP 对端限流）
     |
     | HTTP loopback only
     v
127.0.0.1:8092
     |
     v
internal-test License Server（独立 SQLite / 独立管理员凭据）
```

信任边界：

1. `EV_LICENSE_ENVIRONMENT=internal-test` 时，License Server 源码强制 `EV_LICENSE_HOST=127.0.0.1`、`EV_LICENSE_PORT=8092`，并要求 `EV_LICENSE_DATA_DIR` 为仓库外、eVideo 用户数据目录外的绝对路径。
2. 反代只接受下列六个客户端路径与方法；其他路径（包括管理 API、health）默认返回 404：

| 方法 | 路径 | 客户端用途 |
| --- | --- | --- |
| `POST` | `/api/license/auth/login` | 登录并占用设备槽位 |
| `GET` | `/api/license/auth/verify` | 在线验证 Access Token |
| `POST` | `/api/license/auth/refresh` | 轮换 Refresh Token |
| `POST` | `/api/license/auth/logout` | 退出并撤销会话 |
| `GET` | `/api/license/devices` | 查看本人设备 |
| `POST` | `/api/license/devices/revoke` | 撤销本人设备 |

3. Desktop 客户端不调用 `/api/license/health`，因此该接口不经反代暴露；运维只在负责人本机回环检查。
4. 反代不配置 `real_ip_header`，不读取 `$http_x_forwarded_for`，清空 `X-Forwarded-For`、`X-Real-IP`、`Forwarded` 等转发头；应用层 Express `trust proxy` 保持未设置，登录限流仍按真实 socket 对端。
5. 反代层使用 `$binary_remote_addr` 对登录与客户端 API 限流，并限制单源并发连接；不关闭 U2 应用层登录限流。

## 3. 负责人必须提供的参数

模板：`toonflow/apps/licenseServer/deploy/internal-test/owner-inputs.template.json`。模板中的占位符不得直接作为最终构建输入。

| 参数 | 要求 | 当前状态 |
| --- | --- | --- |
| 负责人电脑 LAN IP | RFC1918 私网 IPv4，例如由负责人确认的实际地址；不得用 `localhost`/回环/公网 IP | 待提供 |
| 允许访问的测试网段 CIDR | RFC1918、`/24`–`/32`；不得 `0.0.0.0/0` 或 `Any` | 待提供 |
| Windows 网络配置文件 | 仅 `Domain` 和/或 `Private`；不得 `Public`/`Any` | 待提供 |
| LAN HTTPS 端口 | 建议 `8443`；显式端口、1024–65535，且不得为 `8092` | 待确认 |
| 证书模式 | 优先公司内部 CA；备用独立测试 CA | 待确认公司是否有内部 CA |
| 证书链/私钥路径 | 负责人测试主机绝对路径；私钥不得进仓库/安装包 | 待提供 |
| 测试 CA 根证书分发方式 | 仅独立测试 CA 备用方案需要；由负责人安全分发并显式信任 | 待提供 |
| nginx 可执行文件与配置目录 | 当前开发机未发现 nginx；需负责人确认安装来源与路径 | 待提供/安装 |
| 内部测试数据目录 | 仓库外、`%LOCALAPPDATA%\eVideoV2` 与 `%LOCALAPPDATA%\eVideo` 外的绝对路径 | 待提供 |
| 测试管理员凭据 | 至少 32 字符；仅在真实启动时通过隐藏输入或进程环境安全提供，不写入脚本/文件/日志/证据 | 待提供 |
| 防火墙执行批准 | U5-L3 时由负责人确认上述 IP/CIDR/Profile/端口后单独批准 | 未批准 |
| 最终测试包 `serviceUrl` | 仅 U5-L3 通过后使用负责人确认的 `https://<LAN-IP>:<HTTPS端口>` | 待确认 |

## 4. WP2 独立测试 License Server

### 4.1 显式配置

| 变量 | internal-test 要求 |
| --- | --- |
| `EV_LICENSE_ENVIRONMENT` | `internal-test` |
| `EV_LICENSE_HOST` | 仅 `127.0.0.1` |
| `EV_LICENSE_PORT` | 仅 `8092` |
| `EV_LICENSE_DATA_DIR` | 必填；绝对路径；仓库外；不得位于 eVideo 用户数据目录 |
| `EV_LICENSE_ADMIN_TOKEN` | 必填；32–512 字符；仅运行时安全输入 |
| 其余 TTL/限流变量 | 保持 U2 既有默认值；不得关闭登录限流 |

生命周期脚本：`toonflow/apps/licenseServer/deploy/internal-test/Manage-InternalTestLicenseServer.ps1`。

使用锁定版本 Bun（`toonflow/package.json` 的 `packageManager` 为 `bun@1.4.4`；脚本会核对实际 `--version`，不一致拒绝启动）。以下为后续经负责人确认后的命令模板，**本轮未执行**：

```powershell
$bun = "D:\DevHome\.bun\versions\1.4.4\bun.exe"  # 示例：按实际已核验路径替换
$data = "C:\<负责人确认的仓库外目录>\eVideoLicenseInternalTest"

# 启动前会先执行 migration；管理员凭据从当前进程环境或隐藏提示读取，不接受明文命令行参数。
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "toonflow\apps\licenseServer\deploy\internal-test\Manage-InternalTestLicenseServer.ps1" `
  -Action Start -BunPath $bun -DataDirectory $data

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "toonflow\apps\licenseServer\deploy\internal-test\Manage-InternalTestLicenseServer.ps1" `
  -Action Status -DataDirectory $data

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "toonflow\apps\licenseServer\deploy\internal-test\Manage-InternalTestLicenseServer.ps1" `
  -Action Health -DataDirectory $data

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "toonflow\apps\licenseServer\deploy\internal-test\Manage-InternalTestLicenseServer.ps1" `
  -Action Restart -BunPath $bun -DataDirectory $data

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "toonflow\apps\licenseServer\deploy\internal-test\Manage-InternalTestLicenseServer.ps1" `
  -Action Stop -DataDirectory $data
```

说明：

- 脚本在 `Start`/`Restart` 前验证 8092 未被其他服务占用；不停止或覆盖其他 eVideo 实例。
- `Status` 同时检查进程身份、回环健康响应与 8092 监听地址；发现非 `127.0.0.1` 监听会失败。
- PID 文件只保存进程/路径/日志元数据，不保存管理员凭据；日志位于测试数据目录的 `logs/`，不记录密码、Token 或管理凭据。
- 测试数据库 `license.sqlite*` 可重建；本轮未创建长期测试数据。重建前必须停止测试实例，并由负责人只删除已确认的测试数据目录；不得删除正式数据库或用户项目数据。

### 4.2 管理 API 仅本机

License Server 管理路由仍为 `/api/license/admin/*`，仍要求 `Authorization: Bearer <EV_LICENSE_ADMIN_TOKEN>`。局域网反代模板没有该路径的任何 `location`，由默认 `location / { return 404; }` 拒绝。管理操作只在负责人本机回环执行；本轮未调用任何管理 API 创建真实租户/账号。

## 5. WP3 局域网 HTTPS 反向代理

模板：`toonflow/apps/licenseServer/deploy/nginxRateLimit.txt`。

模板要求：

- `listen <OWNER_LAN_IP>:<HTTPS_PORT> ssl;`，只绑定指定 LAN IP，不使用 `0.0.0.0`、`[::]` 或 `*`。
- 只允许第 2 节的六个 `location = ...` 精确路径；每个 location 通过 `limit_except` 限定方法。
- 每个允许 location 都 `proxy_pass http://127.0.0.1:8092;`；不存在宽泛的 `/api/license/` 代理。
- 默认 `location /` 返回 404；不代理管理 API，也不代理 health。
- 不配置 `real_ip_header`，不读取客户端转发头；按 `$binary_remote_addr` 做登录与 API 限流及并发限制。
- 模板当前为占位符文件，**未在真实 nginx 上加载验证**；`nginx` 当前不在开发机工具链中，需要 U5-L3 前由负责人确认安装来源。

后续 U5-L3 操作顺序（本轮未执行）：

1. 负责人确认 LAN IP、测试 CIDR、Profile、HTTPS 端口、证书与私钥路径。
2. 由负责人/受控运维将占位符替换为实际值，生成仓库外配置。
3. 使用已核验 nginx 执行配置检查（例如 `nginx -t`），确认只监听指定 LAN IP 与 HTTPS 端口。
4. 只启动该测试反代；不启动正式服务，不改其他 eVideo 服务监听。

## 6. WP4 HTTPS 证书

优先方案：公司内部 CA 签发测试服务证书，SAN 包含负责人 LAN IP，测试人员电脑通过公司受控方式信任对应 CA，私钥只保留在负责人测试主机。

备用方案：独立测试 CA；根证书由负责人安全分发并仅在测试电脑显式安装/信任；证书 SAN 包含 LAN IP；客户端保持正常 TLS 校验。

本轮不生成证书、不创建 CA、不保存长期私钥，也不修改客户端 TLS 校验策略。检查脚本：

- `Test-InternalTestCertificate.ps1`：检查证书/私钥为普通文件、有效期、SAN 含指定 LAN IP、EKU（如存在必须含 serverAuth）、私钥 ACL 不含 Everyone/Users/Authenticated Users 等宽泛主体、证书与私钥匹配、证书链在系统信任库或指定根证书下可验证。
- `Test-InternalTestTlsEndpoint.ps1`：使用系统默认 TLS 校验连接 `https://<LAN-IP>:<端口>`；不设置跳过校验回调，错误证书必须失败。

后续命令模板（本轮未执行）：

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "toonflow\apps\licenseServer\deploy\internal-test\Test-InternalTestCertificate.ps1" `
  -CertificatePath "C:\<受控证书路径>\server-chain.pem" `
  -PrivateKeyPath "C:\<受控私钥路径>\server-key.pem" `
  -ExpectedLanIp "<负责人确认的LAN-IP>" `
  -TrustedRootPath "C:\<独立测试CA根证书路径>\test-root.pem" # 公司 CA 已受系统信任时可省略

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "toonflow\apps\licenseServer\deploy\internal-test\Test-InternalTestTlsEndpoint.ps1" `
  -LanIp "<负责人确认的LAN-IP>" -Port 8443
```

不得使用 `-SkipCertificateCheck`、`ServerCertificateValidationCallback`、`rejectUnauthorized=false` 或等效弱化方案；不得把未经信任的自签名证书当作 TLS 验收通过。

证书检查脚本在 PowerShell 7/.NET 上可直接使用自定义根证书信任；在 Windows PowerShell 5.1 下，指定 `-TrustedRootPath` 时会回退到只读 `openssl verify`（需要本机有 `openssl.exe`）。公司 CA 已进入系统信任库时可省略 `-TrustedRootPath`。

## 7. WP5 Windows 防火墙

脚本目录：`toonflow/apps/licenseServer/deploy/internal-test/`。

- `Add-InternalTestFirewallRule.ps1`：仅创建固定名称 `eVideo V2 Internal Test License HTTPS` / 组 `eVideo V2 Internal Test` 的入站 TCP 允许规则；绑定指定 LAN IP、指定 HTTPS 端口、指定 RFC1918 `/24`–`/32` 测试网段、仅 Domain/Private Profile、禁止边缘遍历；已存在同名规则时拒绝覆盖。
- `Get-InternalTestFirewallRule.ps1`：按精确名称检查现有规则及属性；不修改任何规则。
- `Remove-InternalTestFirewallRule.ps1`：仅在精确名称唯一且全部属性与负责人参数完全匹配时，按规则唯一 `Name` 删除；不按显示名通配删除，不触碰其他规则。

脚本支持 `-WhatIf`/确认提示；实际创建/删除还要求提升权限。**本轮未在负责人真实开发电脑执行任何防火墙命令。** 后续 U5-L3 命令模板：

```powershell
# 仅预览，不修改防火墙
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "toonflow\apps\licenseServer\deploy\internal-test\Add-InternalTestFirewallRule.ps1" `
  -LanIp "<LAN-IP>" -AllowedCidr "<测试网段/24或更窄>" -Port 8443 -Profile "Private" -WhatIf

# 负责人确认并批准后再执行
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "toonflow\apps\licenseServer\deploy\internal-test\Add-InternalTestFirewallRule.ps1" `
  -LanIp "<LAN-IP>" -AllowedCidr "<测试网段/24或更窄>" -Port 8443 -Profile "Private"

# 检查
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "toonflow\apps\licenseServer\deploy\internal-test\Get-InternalTestFirewallRule.ps1" `
  -LanIp "<LAN-IP>" -AllowedCidr "<测试网段/24或更窄>" -Port 8443 -Profile "Private"

# 安全撤销本轮创建的规则
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "toonflow\apps\licenseServer\deploy\internal-test\Remove-InternalTestFirewallRule.ps1" `
  -LanIp "<LAN-IP>" -AllowedCidr "<测试网段/24或更窄>" -Port 8443 -Profile "Private"
```

## 8. WP6 内部测试包配置与构建准备

模板：`toonflow/apps/desktop/resources/licenseService.internal-test.template.json`（无地址、无秘密）。

`licenseService.json` 示例（实际 IP/端口只能在 U5-L3 通过后由负责人确认）：

```json
{
  "schemaVersion": 1,
  "environment": "internal-test",
  "serviceUrl": "https://<负责人确认的LAN-IP>:8443",
  "verifyIntervalSeconds": 300
}
```

已实现的校验：

- `environment` 必须显式为 `internal-test`；`production` 与 `isolated` 既有语义保留。
- `serviceUrl` 只接受 HTTPS、RFC1918 私网 IPv4 字面量、显式 1024–65535 端口（不得 8092）、根路径、无凭据/查询串/片段；拒绝 `localhost`、回环、公网 IP、测试保留域名和未确认域名。
- 发布策略仍只认包内 `licenseService.json`，运行时 `EV_LICENSE_SERVICE_URL` / `EV_LICENSE_VERIFY_INTERVAL_SECONDS` 不能覆盖。
- `internal-test` 构建记录会写入 `distributionLabel: "V2.0.0 Internal Test Build"` 与 `licenseEnvironment: "internal-test"`；正式/隔离环境不增加该标识。
- 版本保持 `2.0.0`（`2.0.0_unsigned` 口径不变）；不改正式发布策略；不把 License Server 源码、SQLite、私钥或管理员凭据放入安装包。

后续 U5-L4 构建命令模板（**本轮未执行，且只能在隔离暂存工程中执行**）：

```powershell
bun apps/desktop/scripts/build.ts package --profile v2 `
  --license-environment internal-test `
  --license-service-url "https://<负责人确认的LAN-IP>:8443"
```

## 9. WP7 可执行验收清单

以下全部为未执行项；不得在真实执行并留存脱敏证据前勾选或写成通过。

### A. 授权业务

- [ ] 未执行：管理员创建租户；预期创建成功并写入审计。
- [ ] 未执行：管理员创建用户并设置固定到期日；预期用户可登录且无自主注册入口。
- [ ] 未执行：登录成功；预期返回 Access/Refresh Token 与授权状态。
- [ ] 未执行：同账号两台设备激活；预期两台均成功且 `activeCount=2`。
- [ ] 未执行：第三台设备登录；预期 `DEVICE_LIMIT_REACHED`。
- [ ] 未执行：设备撤销；预期该设备后续验证/刷新失败，槽位释放。
- [ ] 未执行：用户禁用；预期下一次验证/刷新立即受限。
- [ ] 未执行：租户禁用；预期该租户账号下一次验证/刷新立即受限。
- [ ] 未执行：授权到期；预期到期后立即拒绝，无离线宽限。
- [ ] 未执行：管理员手动延期；预期到期日更新且仅允许晚于当前到期时间。
- [ ] 未执行：退出登录；预期 Refresh 会话撤销，重复退出幂等。
- [ ] 未执行：Refresh Token 轮换；预期旧 Refresh Token 复用触发会话撤销。
- [ ] 未执行：服务重启；预期 SQLite 数据与会话状态按设计恢复，健康检查通过。
- [ ] 未执行：服务停止；预期客户端受保护操作 fail-closed。
- [ ] 未执行：断网；预期客户端进入受限状态，无离线宽限。
- [ ] 未执行：网络恢复；预期重新在线验证成功后才恢复授权。

### B. 客户端

- [ ] 未执行：首次启动；预期产品身份与包内 `internal-test` 配置有效。
- [ ] 未执行：登录界面与登录流程；预期使用管理员创建的测试账号，无注册入口。
- [ ] 未执行：DPAPI 凭据保护；预期 Refresh Token 仅以 DPAPI 保护形式落盘，Access Token 仅在内存。
- [ ] 未执行：授权状态显示；预期状态与 U3 状态机一致。
- [ ] 未执行：服务不可用/受限状态；预期明确提示受限，不崩溃。
- [ ] 未执行：只读项目浏览；预期本地作品仍可查看。
- [ ] 未执行：项目写入拒绝；预期 403 且无文件副作用。
- [ ] 未执行：素材写入拒绝；预期 403 且无文件副作用。
- [ ] 未执行：生成拒绝；预期 403 且无模型/媒体副作用。
- [ ] 未执行：Agent 拒绝；预期 Agent 与工具调用被拒绝且无副作用。
- [ ] 未执行：FFmpeg/渲染拒绝；预期 403 且无任务/产物副作用。
- [ ] 未执行：授权恢复；预期重新验证成功后受保护操作恢复。
- [ ] 未执行：V2 与 V1 并装；预期数据目录、凭据与实例互不干扰。

### C. 局域网

- [ ] 未执行：负责人本机连接 `https://<LAN-IP>:8443`；预期系统信任证书且客户端 API 正常。
- [ ] 未执行：测试人员电脑连接；预期同一公司局域网内通过确认的 LAN IP+端口可用。
- [ ] 未执行：HTTPS 证书有效；预期 SAN 含 LAN IP、链可信、未过期。
- [ ] 未执行：错误/不受信证书被拒绝；预期默认 TLS 校验失败，客户端无跳过选项。
- [ ] 未执行：未授权网段被拒绝；预期防火墙只允许指定测试 CIDR。
- [ ] 未执行：`8092` 不可从 LAN 访问；预期仅 `127.0.0.1` 监听。
- [ ] 未执行：管理 API 不可从 LAN 访问；预期 `/api/license/admin/*` 经反代返回 404。
- [ ] 未执行：客户端六条 API 正常工作；预期方法/路径与白名单一致。
- [ ] 未执行：代理登录限流；预期按真实 TCP 来源 429，轮换转发头不能重置桶。
- [ ] 未执行：代理与服务日志不泄露秘密；预期无密码、Token、管理员凭据、私钥。

### D. 安装包

- [ ] 未执行：干净安装；预期 `2.0.0_unsigned` 测试包在干净 Windows x64 可安装。
- [ ] 未执行：升级；预期既有测试安装可升级且数据边界符合已批准口径。
- [ ] 未执行：普通卸载；预期只移除安装目录与受控项。
- [ ] 未执行：勾选删除安装目录数据；预期 `%LOCALAPPDATA%\eVideoV2` 按已批准 D-11 口径保留。
- [ ] 未执行：V1/V2 并装；预期互不覆盖。
- [ ] 未执行：SHA256；预期交付记录与实际包一致。
- [ ] 未执行：包内配置；预期唯一 `licenseService.json` 为 `internal-test` 且 URL 与最终确认一致。
- [ ] 未执行：包内秘密扫描；预期无管理员凭据、无 License Server 代码、无 SQLite、无私钥。

## 10. 后续门禁

- U5-L2：负责人接受 U5-L1 后，提供本机测试数据目录与运行时管理员凭据，按本文件启动回环测试实例，再进行 Desktop 人工验收；本轮不自动启动 U5-L2。
- U5-L3：需负责人提供第 3 节参数、确认 nginx 安装、证书与私钥路径，并单独批准防火墙修改；本轮不自动启动 U5-L3。
- U5-L4：依赖 U5-L2/U5-L3 通过；最终 `serviceUrl` 只能使用负责人确认的 LAN IP 与 HTTPS 端口；本轮不生成最终测试安装包。
- U5-P1/U5-P2/U5-P3：正式部署资源、正式预发与正式安装包异机验收独立延后，不因 U5-L 进展自动启动。

```text
EVIDEO_V2_U5_L1_INTERNAL_TEST_LICENSE_READINESS_COMPLETE_PENDING_OWNER_ACCEPTANCE
```
