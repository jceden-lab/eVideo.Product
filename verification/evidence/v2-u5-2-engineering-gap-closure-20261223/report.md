# EVIDEO-V2-U5-2-ENGINEERING-GAP-CLOSURE 验收证据

日期：2026-12-23

最终状态：`EVIDEO_V2_U5_2_ENGINEERING_GAP_CLOSURE_COMPLETE_PENDING_OWNER_ACCEPTANCE`

性质：已批准、无正式部署依赖的工程缺口补齐与隔离验证。未正式部署，未生成正式凭据/证书，未构建或安装正式 V2 包，未连接真实用户/授权数据库，未触发真实模型调用，未 commit/push。

## 1. 基线与收尾

- 开工只读基线（`data/git-baseline.json`）：分支 `V1.0.0.0_dev`，HEAD `aeab5405adaf485846fe57a980b515734db00d8e`，上游 `origin/V1.0.0.0_dev`，ahead 9 / behind 0；67 个已跟踪修改、0 暂存、46 个未跟踪条目（实测 376 个未跟踪文件）、0 stash、1 worktree、无 merge/rebase/cherry-pick/index.lock、近 30 分钟无并发写入。
- U2/U3/U4/U5 报告与 U2–U4 证据目录均存在；现有 11 个 R3/U2/U3/U4 证据目录 `verify-manifest` 全部 `ok=true`、缺失/篡改/多余均为 0（`data/protected-evidence-verification.json`）。
- 收尾（`data/final-worktree.json`）：HEAD/分支未变，67 个已跟踪修改、0 暂存、59 个未跟踪条目、0 删除；未 commit、未 push。未跟踪条目增加 13 个来自本轮新文件/目录。
- 工具链（`data/toolchain.json`）：PATH Bun 1.3.13，不用于验证；锁定 Bun 1.4.4 位于 `D:\DevHome\.bun\versions\1.4.4\bun.exe`；Node v24.19.0；Electrobun 2.0.5；NSIS v3.13；csc、7-Zip、依赖与 `.hutch` 锁在位。隔离打包首轮曾因包脚本经 PATH 解析到 Bun 1.3.13 触发 Bun 崩溃，保留失败日志；后续显式将 PATH 首项固定为 Bun 1.4.4 后成功，最终 `build.json` 记录 Bun 1.4.4。

## 2. 工作包结果

### WP1 D-10 发布构建禁用环境变量覆盖

- `toonflow/packages/assets/licenseServiceConfig.ts`：严格字段集合（`schemaVersion`、`environment`、`serviceUrl`、`verifyIntervalSeconds`）、schemaVersion=1、环境仅 `production|isolated`、HTTPS、无凭据/查询串/片段、正式环境拒绝回环/IP 字面量/保留测试域名、禁止秘密字段、周期 30–3600 秒。
- `licenseConfig.ts`：新增编译期冻结策略。发布策略忽略运行时 `EV_LICENSE_SERVICE_URL` 与 `EV_LICENSE_VERIFY_INTERVAL_SECONDS`，只读包内配置；缺失、非法、环境不符或含秘密字段均 `baseUrl=null/source=unconfigured`，保持 U3 `RESTRICTED / SERVICE_NOT_CONFIGURED`。开发策略继续允许回环 HTTP 环境变量注入。
- 未改 U2 API、Token 生命周期或 U3 状态机。新增测试覆盖发布/开发策略区别、缺失/非法/环境错配/秘密字段与 `SERVICE_NOT_CONFIGURED` 识别。

### WP2 D-12 licenseService.json 注入与最终包断言

- 模板：`toonflow/apps/desktop/resources/licenseService.template.json`，`serviceUrl` 为空，无域名、凭据、Token；不能直接通过正式校验。
- 构建入口：发布 `build`/`package` 强制 `--license-environment <production|isolated>` 与 `--license-service-url <HTTPS URL>`；目标环境写入编译期 define；生成 `build/desktop/licenseService/licenseService.json`。`electrobun.config.ts` 仅发布构建把该文件白名单复制为 `resources/licenseService.json`。
- 构建后断言：读取 Electrobun 实际 `Resources/<hash>.tar.zst`，要求唯一正确成员 `eVideoV2/Resources/app/resources/licenseService.json`，内容与构建输入完全一致，无 License Server 服务端目录、无 `license.sqlite*`。首轮实现误按展开目录检查，隔离构建真实捕获并修正为读取压缩资源归档；失败日志保留。
- NSIS 后断言：从最终 `.exe` 经 7-Zip 提取内嵌 `installerPayload.tar`，再核对实际归档成员与内容；断言失败发生在产物重命名前，构建失败。
- 独立最终包复核（`data/package-verification.json`）：`configMembers` 唯一、`configMatchesBuildInput=true`、`licenseServerMemberCount=0`、`licenseSqliteMemberCount=0`、无秘密字段。

### WP3 D-16A trust proxy 不变与反代边界

- 未设置/未修改 Express `trust proxy`，保持默认 `false`；未改登录限流默认 120 次/600 秒；未读取 `X-Forwarded-For`/`X-Real-IP`。
- 新增模板 `toonflow/apps/licenseServer/deploy/nginxRateLimit.txt`：按真实 TCP 对端 `$binary_remote_addr` 覆盖 `location = /api/license/auth/login`，清空转发头，不使用 `$http_x_forwarded_for`/`real_ip_header`。
- 真实 Express 回环测试以 limit=2 连续请求并轮换 `X-Forwarded-For`：前两次进入处理器返回 400，第三次仍被同一桶拒绝为 429 `TOO_MANY_REQUESTS`。模板/行为测试不等同于真实反向代理部署验收。

### WP4 Windows 数据目录 ACL

- `toonflow/apps/licenseServer/src/lib/windowsAcl.ts`：启动/迁移前用 `icacls` 移除继承 ACE 与常见宽泛主体，仅授予当前服务进程账号、`NT AUTHORITY\SYSTEM`、`BUILTIN\Administrators` 完全控制；既有 SQLite/WAL/SHM 重置为受保护目录的继承 ACL；符号链接/非普通条目或 `icacls` 失败均拒绝启动。
- 服务无文件日志目录，日志只写 stdout/stderr；未改 SQLite 模型或 U2 API。
- 隔离实测（`data/acl-observed.json`）：临时目录受保护 DACL，目录与 `license.sqlite`/`-wal`/`-shm` 四个对象均只含允许的三个 SID、均为 Allow/FullControl；服务账号完成初始化、迁移、写入、读取与重开；普通账号 SID `S-1-5-21-3736223876-3929745796-2067958808-1005` 不在任何允许 ACE 中（`ordinaryAccountAllowed=false`）。
- 检查脚本：`verification/checkLicenseDataAcl.ts --dir <隔离目录>` 返回 `ok=true`。未对真实部署服务器执行 ACL 操作。

### WP5 D-16B 高版本数据库降级保护

- `assertLicenseDatabaseVersionSupported` 只读查询 `sqlite_master`/`licenseSchemaMigration` 最高版本；高于代码支持版本抛 `LicenseDatabaseVersionTooNewError`（`LICENSE_DATABASE_VERSION_TOO_NEW`）。
- `openLicenseDatabase` 对既有数据库先用只读连接预检，再在任何 `PRAGMA journal_mode`、chmod、建表或 migration 前检查；高版本 WAL 不会因自动 checkpoint 改变字节；`runLicenseMigrations` 同样先检查。启动与迁移 CLI 捕获错误、输出脱敏诊断并退出 1。
- 测试覆盖空库初始化、低版本（migration record 0）升级、当前版本重复启动幂等与业务数据保留、高版本 999 拒绝启动且主文件字节与全部表快照完全一致、拒绝后不产生 WAL/SHM、带未 checkpoint WAL 的高版本库拒绝且主库/WAL 字节不变、真实 CLI 退出 1。

### WP6 D-13 受限状态白名单定向验证

- 未修改 `serverLicenseReadOnlyRoutes`、U3 `licenseUnprotectedMutations`、状态机或 U4 内部执行边界。
- 真实 Local Server + 受限授权桩：本地作品 GET 仍 200；项目/素材写入、`/api/ai/generate`、`/api/ai/media/generate`、`/api/ffmpeg/execute`、渲染、Creative Plan、Agent、`/mcp`、`/a2a` 均 403 `LICENSE_RESTRICTED`，工作区文件哈希快照不变。
- `PUT /api/settings/save` 在受限状态仍 200 并持久化到隔离 `settings.json`；只读/非创作白名单不触发授权在线确认。
- U3 网关较宽松的媒体任务状态/预览条目仍由 U4 Local Server 独立分类为 protected 并拒绝；未扩大白名单。

## 3. 自动化与工具验证

`data/test-summary.json` 为锁定 Bun 1.4.4 的实际重跑汇总；全部命令退出码 0，Bun/Node 测试 246 pass / 0 fail。

| 组别 | 结果 |
| --- | --- |
| 新增 U5-2 测试 | 24 pass：构建配置 9、迁移 6、反代 3、ACL 3、D-13 白名单 3 |
| U2 | 23 pass；隔离子进程冒烟 17/17 步、`ok=true`、日志脱敏 |
| U3 | 28 + 2 + 8 = 38 pass |
| U4 | 7 + 7 + 5 + 3 + 1 + 5 = 28 pass |
| R2 controlled model safety | 11 pass |
| 其他 Bun 既有回归 | 109 pass（creativePlanV2 20、creativeRuns 21、editing 12、editingC3 4、klingVideo45 8、m0Migration 6、projectModel 7、r3aProductIdentity 15、r3MinimalIsolation 12、verificationTools 4） |
| Node 策略 | 13 pass |
| typecheck | desktop、licenseServer、server、web 全部 exit 0 |
| doctor | `bunMatchesLock=true`、`isolatedDataDirectory=true`、`productVerificationImports=[]` |

上述是自动化、隔离进程与构建资源验证；**不是**真实 Windows UI 人工验收或真实服务器部署验收。

## 4. 最终打包资源验证与隔离方式

- 隔离根：`out/u5-2MechanismBuild/run-20261223-093849`；暂存源码：其下 `workspace/toonflow`。新建空目录后复制源码、完整依赖与离线物料；未使用主工作区 `toonflow` 作为构建目录。
- 命令：在暂存工程运行 `bun apps/desktop/scripts/build.ts package --profile v2 --license-environment isolated --license-service-url https://license.u5-2.invalid`，环境 `DASH_RELEASE_OFFLINE=1`、`eVideoInstallerVariants=offline`、PATH 首项为 Bun 1.4.4。
- 结果：exit 0；构建日志 `logs/package-build.log`；前三次失败尝试日志保留用于诊断（Bun PATH 1.3.13、构建资源展开目录假设、未同步暂存 helper）。未访问公网下载，未安装，未把机制包移动到交付目录。
- 最终机制包：暂存工程 `build/desktop/products/v2/artifacts/eVideo-V2-Setup-2.0.0-Offline.exe`，445,594,713 字节，SHA-256 `9acc04358f2612d52ba485b270b1bbacf9b00d2edb67fe4e0d311ac53198a655`，NotSigned。该包仅用于机制验证，`isolated` 地址不可用于正式交付。
- 最终包内实际文件：`eVideoV2/Resources/app/resources/licenseService.json`，134 字节，内容 `{schemaVersion:1, environment:"isolated", serviceUrl:"https://license.u5-2.invalid", verifyIntervalSeconds:300}`，与生成输入一致。
- `build.json`：V2 / 2.0.0 / `local.evideo.desktop.v2` / stable / Bun 1.4.4 / 运行时 Bun 1.4.4 / Electrobun 2.0.5 / NSIS v3.13 / dirty=true（当前共享工作树既有未提交成果）。机制包不是正式发布物，dirty 状态不作为正式发布基线。
- 主工作区保护：R3 已接受 V1/V2 安装包哈希与历史完全一致；R3/U2/U3/U4 证据 manifest 全部校验通过；主工作区 `toonflow/build/desktop/products/v2/{artifacts,app}` 文件仍为 2026-12-21 时间、大小与 U5-0 记录一致（`data/protected-main-artifacts.json`）。

## 5. 修改文件与文档

- 修改文件清单见 `data/changed-files.json`；决策映射见 `data/decision-mapping.json`。
- 更新现有文档：`docs/eVideoV2ImplementationPlan.md`（第 11 部分）、`docs/eVideoV2ProductStrategyAndRoadmap.md`（第 31 章）、`docs/eVideoV2U5DeploymentReadinessReport.md`（第 15 章）、`toonflow/apps/licenseServer/readme.md`、`verification/README.md`。
- 未新建平行总体规划；未修改 V1 源码/发布物、R3 冻结实现、R3 安装包/证据、U2 Token 生命周期、U3 状态机、U4 白名单、R2 闸门、安装器或数据库模型。

## 6. 已知限制与未完成

- D-01 正式主机仍为 `need_resource`；D-02 正式域名、D-03 TLS/续期、D-04 运行守护、D-05 管理凭据、D-06 备份恢复、D-07 正式/测试隔离均未落实。
- 未部署、未做真实反向代理验证、未做生产 ACL/服务账号/日志/备份恢复、未生成正式管理员凭据或真实用户。
- 未构建/安装正式 V2 包，未做真实桌面 UI 人工验收、真实安装包端到端、服务重启/崩溃恢复、持久化 Windows VM 异机验收。
- D-11 `retain` 与 D-17 `combined` 仅记录口径；卸载器未改，R4/R5/R6 未实施/未验收。
- 机制包使用保留测试地址且 NotSigned，不能当作正式发布包；正式发布仍需 `production` HTTPS 地址、正式构建基线决定与全部部署资源。

## 7. 最终判断

- **U5-2 是否完成？** 工程工作完成，等待负责人验收；最终状态 `EVIDEO_V2_U5_2_ENGINEERING_GAP_CLOSURE_COMPLETE_PENDING_OWNER_ACCEPTANCE`。
- **是否可以进入 U5-3？** 工程前置条件已满足；仍须负责人确认 D-01 至 D-07 等正式部署资源与责任，不自动启动。
- **哪些事项仍阻止正式部署？** D-01 主机/运行环境资源，D-02 域名，D-03 TLS，D-04 守护，D-05 管理凭据，D-06 备份恢复，D-07 正式/测试隔离；以及正式包构建基线与正式验收尚未进行。
- **保护边界是否受影响？** 未影响 R1–R3 冻结成果、V1 代码/发布物、R3 安装包/证据、U2 API/Token 生命周期、U3 状态机、U4 白名单、R2 闸门；既有保护证据校验全部通过。

证据清单由 `evideoVerify seal` 生成为本目录 `evidence-manifest.json`，随后由 `verify-manifest` 只读复核。
