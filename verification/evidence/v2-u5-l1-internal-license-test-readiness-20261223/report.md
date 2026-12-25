# EVIDEO-V2-U5-L1-INTERNAL-LICENSE-TEST-READINESS 证据报告

任务编号：`EVIDEO-V2-U5-L1-INTERNAL-LICENSE-TEST-READINESS`

最终状态：`EVIDEO_V2_U5_L1_INTERNAL_TEST_LICENSE_READINESS_COMPLETE_PENDING_OWNER_ACCEPTANCE`

性质：U5-L1 工程准备、模板、脚本与静态/自动化验证证据。**未实际执行**负责人主机部署、证书安装、防火墙修改、LAN 端口开放、长期测试服务启动、真实管理员凭据创建或最终测试安装包构建。

## 1. Git 基线与工具链

- 开始前只读采集：分支 `V1.0.0.0_dev`，HEAD `aeab5405adaf485846fe57a980b515734db00d8e`，upstream `origin/V1.0.0.0_dev`（ahead 9）；0 暂存、0 stash、无 merge/rebase/cherry-pick。
- 工作区开始前已有 U2–U5 未提交/未跟踪成果；本轮只增量修改 U5-L1 相关文件，未 reset/clean/restore/checkout、未覆盖其他开发者工作、未 commit/push。
- 验证运行时：锁定 Bun `1.4.4`（`D:\DevHome\.bun\versions\1.4.4\bun.exe`）；默认 PATH 的 Bun 为 `1.3.13`，未用于本仓库验证。Node v24.19.0、Git 2.34.1、OpenSSL、7-Zip、NSIS 存在；nginx/Caddy 不在当前开发机可用工具链中。
- 机器可读记录：`data/git-baseline.json`、`data/final-worktree.json`、`data/toolchain.json`。

## 2. 本轮实现摘要

### WP1 路线与文档

- 更新 `docs/eVideoV2ImplementationPlan.md`（第十二部分）、`docs/eVideoV2ProductStrategyAndRoadmap.md`（第 32 章）、`docs/eVideoV2U5DeploymentReadinessReport.md`（第 16 章）。
- 新增一份 `docs/eVideoV2U5L1InternalTestLicenseOperations.md`（操作与验收清单），不建立平行总体规划。
- 路线：U5-L1 准备 → U5-L2 负责人本机 Desktop 人工验收 → U5-L3 公司局域网测试部署 → U5-L4 内部测试包 → U5-L5 反馈收口；U5-P1/P2/P3 正式部署路线独立延后，不阻塞 U5-L。内部测试不能升级或伪装成正式生产环境。

### WP2 独立测试 License Server

- `licenseServer/src/config.ts` 新增可选 `EV_LICENSE_ENVIRONMENT=internal-test`：强制 `127.0.0.1:8092`，要求 `EV_LICENSE_DATA_DIR` 为仓库外、eVideo 用户数据目录外的绝对路径；默认/生产行为不变，管理员凭据仍必填。
- `src/index.ts`、`src/migrate.ts` 使用显式数据目录解析；日志不输出凭据。
- 新增生命周期脚本 `Manage-InternalTestLicenseServer.ps1`（Start/Stop/Restart/Status/Health）：核对锁定 Bun 版本、隐藏输入管理员凭据、启动前 migration、检查 8092 未被占用、PID 身份/启动时间校验、回环健康与监听地址检查；PID/日志不含凭据；不自动删除数据。

### WP3 局域网 HTTPS 反代

- `toonflow/apps/licenseServer/deploy/nginxRateLimit.txt` 已收紧为严格模板：只监听 `<OWNER_LAN_IP>:<HTTPS_PORT> ssl`；仅代理六个客户端路径+方法：
  - `POST /api/license/auth/login`
  - `GET /api/license/auth/verify`
  - `POST /api/license/auth/refresh`
  - `POST /api/license/auth/logout`
  - `GET /api/license/devices`
  - `POST /api/license/devices/revoke`
- 默认 `location /` 返回 404；不代理管理 API 或 health；按 `$binary_remote_addr` 做登录/API 限流及并发限制；不配置 `real_ip_header`，清空转发头；Express `trust proxy` 保持未设置，U2 应用层登录限流未关闭。
- 模板未在真实 nginx/主机验证，不得作为部署完成证据。

### WP4 证书

- 优先公司内部 CA，备用独立测试 CA；新增 `Test-InternalTestCertificate.ps1`（SAN、有效期、EKU、私钥 ACL、证书/私钥匹配、链信任）与 `Test-InternalTestTlsEndpoint.ps1`（系统默认 TLS 校验）。
- 未生成证书/私钥、未安装根证书、未修改客户端 TLS 校验策略；脚本不含跳过校验逻辑。

### WP5 Windows 防火墙

- 新增 `Add/Get/Remove-InternalTestFirewallRule.ps1` 与 `InternalTestFirewallCommon.ps1`。
- 固定名称/组；只允许指定 RFC1918 LAN IP + 指定 HTTPS 端口 + RFC1918 `/24`–`/32` 网段 + 仅 Domain/Private；拒绝 8092、Public/Any、宽网段；禁止边缘遍历；同名规则不覆盖；检查只读；撤销前全属性匹配并按唯一 `Name` 删除；支持 `-WhatIf`/高影响确认。
- 本轮未在真实主机执行任何防火墙命令。

### WP6 内部测试配置与构建准备

- `licenseServiceConfig.ts` 新增 `internal-test`：只接受 HTTPS、RFC1918 LAN IPv4 字面量、显式 1024–65535 端口（不得 8092）、根路径、无凭据/查询串/片段；拒绝回环、公网、测试域名。
- 新增无地址模板 `licenseService.internal-test.template.json`；发布策略仍只认包内配置并忽略运行时授权地址覆盖。
- `internal-test` 构建记录标识 `distributionLabel: "V2.0.0 Internal Test Build"` 与 `licenseEnvironment: "internal-test"`；正式/隔离环境不加该标识。版本保持 `2.0.0`，未修改正式发布策略，未构建最终测试包。

### WP7 验收清单

- 操作文档第 9 节包含授权业务 16 项、客户端 13 项、局域网 10 项、安装包 8 项，全部为 `[ ] 未执行`，不得预先勾选。

## 3. 自动化与静态验证

`data/test-summary.json` 为锁定 Bun 1.4.4 的实际采集汇总；所有命令退出码 0。

| 验证组 | 结果 |
| --- | --- |
| U5-L1 `licenseInternalTestReadiness` | 8 pass / 0 fail |
| U5-L1/U5-2 `licenseReverseProxyBoundary` | 3 pass / 0 fail |
| U5-2 `licenseBuildConfig` 回归 | 9 pass / 0 fail |
| U2 `licenseService` 回归 | 23 pass / 0 fail |
| U2 `licenseMigrationSafety` 回归 | 6 pass / 0 fail |
| U2 `licenseWindowsAcl` 回归 | 3 pass / 0 fail |
| U3 `desktopLicense` 回归 | 28 pass / 0 fail |
| U4 `serverLicensePolicy` 回归 | 7 pass / 0 fail |
| U2 隔离子进程冒烟 | 17/17 步，`ok=true`，日志脱敏 |
| PowerShell 语法解析 | 7 个部署脚本全部通过 |
| typecheck | licenseServer、desktop、server、web 全部 exit 0 |
| doctor | `bunMatchesLock=true`、`isolatedDataDirectory=true`、`productVerificationImports=0` |

覆盖重点：internal-test 回环/端口/独立数据目录约束；Desktop LAN IPv4/显式端口校验；发布策略忽略运行时覆盖；六条反代路由与 U2 实际路由/方法对应；管理 API/health 不暴露；防火墙/证书/生命周期脚本静态边界；模板无秘密；文档路线收口。

## 4. 既有证据与受保护产物

- `data/protected-evidence-verification.json`：12 个既有 R3/U2/U3/U4/U5-2 证据目录 manifest 全部 `ok=true`，无缺失、篡改或额外文件。
- `data/protected-installers.json`：R3 已接受安装包 SHA-256 复核与历史一致：
  - V1：`73ad915a94e7579bde574c3e26a2118085a927573b9a15b899c02e9f4f2cabbf`
  - V2：`613917bd3ff4a7c3d76f30c4a89a250b3223bc0bb9236d0d8049e944ae1642f3`
- `data/protected-main-artifacts.json`：主工作区既有 V2 构建产物大小/时间与 U5-2 记录一致，未运行 Electrobun 完整构建。
- U5-2 证据目录保持原样；本轮仅将未在真实反代验证的宽泛模板收紧为 U5-L1 严格白名单，并在文档中明确取代关系。

## 5. 未执行的真实操作

`data/not-executed.json` 逐项记录。重点：

- 未在负责人真实开发电脑创建长期测试数据目录/SQLite、未生成真实管理员凭据、未启动长期 internal-test 服务。
- 未安装 nginx、未生成/加载真实反代配置、未执行 `nginx -t`、未绑定真实 LAN IP:8443。
- 未申请/生成/安装证书或私钥、未安装根证书、未验证真实 TLS 握手。
- 未修改 Windows 防火墙、未开放 LAN 端口。
- 未构建/安装/分发最终测试包，未执行 U5-L2/U5-L3/U5-L4/U5-L5，未连接真实测试人员电脑。
- 未触发真实模型调用，未连接正式用户数据，未 commit/push。

## 6. 最终判断

1. 本地测试 License Server 工程准备完成；真实服务/数据/凭据未创建。
2. 局域网 HTTPS 代理模板具备实施条件；真实 nginx/证书/LAN 验证未执行。
3. 管理 API 仅本机：License Server 回环监听 + U2 管理员鉴权 + 反代无管理路径、默认 404；静态验证通过，真实 LAN 验证属 U5-L3。
4. 防火墙脚本具备安全执行/撤销设计；未在真实主机执行。
5. 测试包配置机制准备完成；未生成最终测试包。
6. 未影响 U2–U4 或 R2 安全边界；U2 仅新增可选 internal-test 约束，默认行为不变。
7. 负责人后续参数见 `docs/eVideoV2U5L1InternalTestLicenseOperations.md` 第 3 节。
8. 可在负责人验收 U5-L1 后进入 U5-L2；本轮不自动启动。
9. U5-L3 仍需负责人提供 LAN/CIDR/Profile/端口/证书/nginx/数据目录并单独批准防火墙执行；本轮不自动启动。
10. U5-P1/U5-P2/U5-P3 正式部署资源、预发部署与正式安装包异机验收独立延后。

```text
EVIDEO_V2_U5_L1_INTERNAL_TEST_LICENSE_READINESS_COMPLETE_PENDING_OWNER_ACCEPTANCE
```
