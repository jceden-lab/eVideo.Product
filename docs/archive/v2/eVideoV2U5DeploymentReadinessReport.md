# EVIDEO-V2-U5-DEPLOYMENT-READINESS-AND-ACCEPTANCE-PLAN 部署准备与验收方案报告

日期：2026-12-22

最终状态：`EVIDEO_V2_U5_DEPLOYMENT_READINESS_COMPLETE_PENDING_OWNER_DECISIONS`

U5-L1 内部测试授权准备回写（2026-12-23）：`EVIDEO_V2_U5_L1_INTERNAL_TEST_LICENSE_READINESS_COMPLETE_PENDING_OWNER_ACCEPTANCE`；见 §16。该状态不表示已部署局域网测试服务、已完成人工验收或已构建最终测试包。

性质：只读调查 + 验收方案设计。本轮**只写文档**（本报告 + `docs/eVideoV2ImplementationPlan.md` 第 10 章 + `docs/eVideoV2ProductStrategyAndRoadmap.md` 第 30 章），未修改产品源码、配置、安装器、构建脚本、测试或既有证据；未构建、未打包、未安装、未部署、未生成任何凭据或证书、未 commit、未 push、未连接任何真实用户数据或真实模型。

---

## 0. 结论摘要（先读）

**一句话**：U2–U4 的技术基线完整且可复核，U5 可以进入实施；但**现在还不能直接开始真实验收**——缺 1 类构建配置改动、1 个含 U2–U4 的新安装包、1 套正式部署资源，以及 §10 中的负责人决策。

已完成（本轮只读核实）：

- Git 基线重新采集：分支 `V1.0.0.0_dev`、HEAD `aeab5405adaf485846fe57a980b515734db00d8e`；67 个已跟踪修改、46 个未跟踪条目、0 暂存、0 stash、无进行中 merge/rebase、无 `.git/index.lock`、无异开发者并发修改。
- U1–U4 报告、代码、测试与证据全部在位：U2 服务 26 个源文件 + 23 项自动化 + 17 步隔离冒烟；U3 Desktop 授权客户端 9 个模块 + 38 项自动化（含 8 项断网验收）；U4 服务端授权边界 + 23 项自动化（含 242 路由矩阵）；U4 收口安全审查证据齐备。
- R2 真实模型闸门与软件授权相互独立（`toonflow/packages/modelCatalog/**` 中 **0 处**引用 license）。

**阻断性缺口（必须先解决才能做 U5 验收）**：

1. **`licenseService.json` 没有打包注入通道**。`toonflow/electrobun.config.ts` 的 `build.copy` 是显式白名单，里面没有该项，全仓也没有任何脚本把正式授权地址放进安装包 → 现在打出的正式包必然 `RESTRICTED / SERVICE_NOT_CONFIGURED`（只读）。需要一次经批准的最小构建配置改动（§4.3）。
2. **现有全部构建产物都早于 U2–U4**。`toonflow/build/desktop/products/v2/**`（2026-12-21 15:35）与 R3 交付的两个安装包（`out/r3DataPathFixArtifacts/20261221-154000/`）内**不含任何 U2–U4 代码**（已解归档实测：搜不到 `licenseService.json`、`EV_LICENSE_SERVICE_URL`、`LICENSE_RESTRICTED`）。U5 必须重打 V2 安装包，且**只能在隔离暂存工程里打**（在主工作区打会重演 R3 的产物清理事故，§5.7）。
3. **正式部署资源为零**：主机、域名、HTTPS 证书、进程守护、管理凭据、备份策略全部需要负责人提供或确认（§10 D-01…D-09）。
4. **真机/真实安装包的人工与端到端验收一项都没做过**：真实桌面 UI 点击、服务重启/崩溃恢复、备份恢复、数据库升级迁移、异机验收、并装态下的授权行为，全部处于“未验”（§6 的“U5 待补”列）。

推荐路径：§11 的 U5-0（本轮）→ U5-1（负责人决策）→ U5-2（构建配置与运维脚本，可离线做）→ U5-3（预发部署 A 组）→ U5-4（新包）→ U5-5（干净机/沙箱 B + C + D + E）→ U5-6（异机 F）。

---

## 1. 本轮 Git 基线（2026-12-22 15:31 采集，只读）

| 项目 | 本轮实际采集值 |
| --- | --- |
| 仓库根 | `E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product` |
| 分支 / 上游 | `V1.0.0.0_dev` / `origin/V1.0.0.0_dev`，ahead 9 / behind 0 |
| HEAD | `aeab5405adaf485846fe57a980b515734db00d8e`（2026-12-18 15:41:45 +0800，zhangjc，`docs(v2): 补充 V2 规划、编辑架构、路线图、审计与验收记录`） |
| 已暂存 | 0 |
| 已跟踪修改（未暂存） | 67（`git diff --stat`：67 files changed, 1197 insertions(+), 298 deletions(-)） |
| 未跟踪条目 | 46（含 U2/U3/U4 报告、licenseServer 目录、U2–U4 证据目录、4 份未入库文档） |
| 删除项 | 0 |
| `git status --porcelain` 行数 | 113 |
| stash | 0 条 |
| worktree | 1（只有主工作树） |
| 进行中 merge/rebase/cherry-pick | 无（无 `MERGE_HEAD` / `rebase-merge` / `rebase-apply` / `CHERRY_PICK_HEAD`） |
| 锁 | 无 `.git/index.lock` |
| 远端关系 | 未 push；本轮未执行任何写 Git 操作 |

**并发修改检查（结论：无其他开发者并发修改）**

- 全仓库（排除 `.git`、`node_modules`）最近修改：`docs/eVideoV2U4LocalServerLicenseEnforcementReport.md` 15:13:22、U4 证据 15:13:10 / 15:13:07、`verification/serverLicensePluginServerGateway.test.ts` 15:13:04 —— 距采集约 18 分钟，与上一轮 U4 收尾时间一致，之后无写入。
- 进程枚举：没有针对本仓库的 `git` / `bun` / 构建 / 打包进程；仅存在与本仓库无关的 MCP 与编辑器 node 进程。
- 本轮自身写入只有 3 份文档（本报告 + 两份现有规划文档追加章节），未触碰任何产品文件与证据。

**工具链实际状态**

| 项目 | 实测 | 说明 |
| --- | --- | --- |
| Bun（锁版本） | `D:\DevHome\.bun\versions\1.4.4\bun.exe` → 1.4.4 **可用** | `toonflow/package.json` 的 `packageManager` 是 `bun@1.4.4`；`verification/evideoVerify.ts` doctor 要求版本一致 |
| Bun（PATH） | 1.3.13 | **不能**用于 `bun test` / doctor / 构建（U3 首轮已记录过该阻塞） |
| Node | v24.19.0 | 仅策略测试与工具用 |
| Electrobun | 2.0.5（`apps/desktop/node_modules/electrobun`） | 与 R3 构建记录一致 |
| NSIS | `C:\Program Files (x86)\NSIS\makensis.exe` → v3.13 | — |
| csc | `%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe` 存在 | 生成 5 个 helper |
| 依赖 | `toonflow/node_modules`、`toonflow/apps/licenseServer/node_modules` 均已安装；`toonflow/.hutch/dependencies.lock` 与 `~/.hutch` 存在 | 本轮未安装、未更新任何依赖 |

**U4 报告与证据目录实际状态**

- 报告：`docs/eVideoV2U4LocalServerLicenseEnforcementReport.md`（未跟踪，51,453 字节，12-22 15:13:22）。正文记录 `EVIDEO_V2_U4_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`；§13 收口审查记录 `EVIDEO_V2_U4_ACCEPTANCE_VERIFICATION_COMPLETE`，建议 `EVIDEO_V2_U4_ACCEPTED_WITH_KNOWN_LIMITATIONS`。
- 证据：`verification/evidence/v2-u4-local-server-license-20261222/`（33 文件）、`verification/evidence/v2-u4-plugin-server-gateway-20261222/`（16 文件），均带 `evidence-manifest.json`。
- 负责人已接受 U4：`EVIDEO_V2_U4_ACCEPTED_WITH_KNOWN_LIMITATIONS`（本轮任务书口径）。本轮**不改写 U4 报告**，只在第 2 节与本报告记录该状态。

**本轮未做的事**：未运行测试套件（只读调查；如需复跑，命令见 `verification/README.md` 与 U4 证据 `data/verification-summary.json`）；未构建/打包/安装；未生成凭据或证书；未写 `%TEMP%` 以外任何位置的文件（仅两段一次性 Bun 脚本用于解归档只读扫描，已结束）。

---

## 2. U1–U4 基线核实结果

### 2.1 阶段—报告—证据—代码落点对照

| 阶段 | 状态 | 报告 | 证据目录 | 主要代码落点 |
| --- | --- | --- | --- | --- |
| U1 | `EVIDEO_V2_U1_DECISION_CLOSEOUT_AND_ROADMAP_ALIGNMENT_COMPLETE_PENDING_OWNER_APPROVAL` | `docs/eVideoV2ImplementationPlan.md` 第七部分；路线图第 27 章 | 无（文档轮） | 无代码 |
| U2 | `EVIDEO_V2_U2_ACCEPTED_WITH_KNOWN_LIMITATIONS` | `docs/eVideoV2U2LicenseServiceImplementationReport.md` | `v2-u2-license-service-20261222/`（24 文件） | `toonflow/apps/licenseServer/**`（26 个源文件 + build）、`verification/licenseService.test.ts`、`verification/licenseServiceSmoke.ts`、`toonflow/bun.lock`（+20 行工作区登记） |
| U3 | `EVIDEO_V2_U3_ACCEPTED_WITH_KNOWN_LIMITATIONS` | `docs/eVideoV2U3DesktopLicenseIntegrationReport.md` | `v2-u3-desktop-license-20261222/`（27）、`v2-u3-desktop-license-acceptance-20261222/`（33） | `apps/desktop/src/license/**`（9 文件）、`apps/desktop/src/index.ts`、`connection.ts`；`apps/web/src/stores/license.ts`、`lib/license.ts`、`components/license/*`、`components/settings/panels/license/index.vue` |
| U4 | `EVIDEO_V2_U4_ACCEPTED_WITH_KNOWN_LIMITATIONS`（负责人已接受） | `docs/eVideoV2U4LocalServerLicenseEnforcementReport.md` | `v2-u4-local-server-license-20261222/`（33）、`v2-u4-plugin-server-gateway-20261222/`（16） | `apps/server/src/utils/license/{policy,enforcement,index}.ts` + 15 个修改文件（含 12 处内部执行边界） |

### 2.2 任务书要求核实的 8 项能力是否形成 U5 验收闭环

| # | 能力 | 现状 | 代码/测试依据 | U5 验收落点 |
| --- | --- | --- | --- | --- |
| 1 | 登录、退出、刷新、验证 | 已实施 | `licenseServer/src/routes/auth.ts`（login/refresh/logout/verify）；`services/authorization.ts`；`desktop/src/license/licenseClient.ts`；`licenseService.test.ts`（23 pass）、`desktopLicense.test.ts`（28 pass） | C3、C11 + A7（重启后仍可用） |
| 2 | 一个用户只属于一个租户 | 已实施 | `db/migrate.ts` v1：`licenseUser.tenantId` 单列外键、无关联表；`userNameKey` 全局唯一；用例「数据模型：一个用户只属于一个租户，一个租户可以有多个账号」 | C1、C2（管理员建租户/建账号时核对） |
| 3 | 一个账号最多激活两台设备 | 已实施（数据库兜底） | `services/deviceSlots.ts`：`licenseDevice.slot ∈ {1,2}` + 唯一索引 `(userId, slot)` + IMMEDIATE 事务；用例「第一台、第二台成功，第三台被拒」「并发竞争最后一个槽位最多一个成功」「唯一索引独立兜底」；`desktopLicense.test.ts` 真实集成「第三台被拒」 | C4、C5、F2 |
| 4 | 用户禁用、租户禁用、设备撤销、授权到期 | 已实施（下一次验证生效，无推送） | `services/authorization.ts` `resolveAuthorizationState`；用例三项；`desktopLicense.test.ts`「账号禁用、租户禁用、设备撤销与授权到期在下一次验证时进入受限状态」 | C6、C7、C8、C9、C10 |
| 5 | 断网/无法确认授权 → 受限；只读可浏览；禁止修改/生成/渲染/Agent | 已实施，两层拦截 | Desktop 网关：`licenseGate.ts` + `licenseOperationPolicy.ts`；Local Server：`apps/server/src/utils/license/{policy,enforcement}.ts`（242 路由：64 只读 / 178 受保护）；`desktopLicenseAcceptance.test.ts`（8）、`desktopLicenseGateway.test.ts`（2）、`serverLicense*`（5 文件 23 项） | C12、C13、C14、D5、D6（真实 UI 人工） |
| 6 | 账号切换不删除、不迁移本地项目与素材 | 已实施 | `licenseController.ts` 的 `login/logout`：只清内存会话与 `store.clearRefresh()`，不触碰项目；用例「退出登录只清理 Refresh Token，deviceKey 与本地项目文件不受影响」「真实集成：退出登录后本地项目与素材仍然存在」 | D1–D4 |
| 7 | 软件使用授权与真实模型付费调用授权完全独立 | 已实施且可证 | `toonflow/packages/modelCatalog/**` 中 license 引用 **0 处**（本轮 grep 核对）；R2 闸门在 `controlledExecution.ts`；`controlledModelSafety` 11/11（U4 证据 `logs/24-r2-controlledModelSafety.txt`） | E1–E5 |
| 8 | 管理员能力（建租户、建账号+固定到期日、禁用/启用、延期、查看/撤销设备、审计） | 已实施 | `routes/admin.ts` 9 个端点；`services/admin.ts`；`services/auditLog.ts`；用例「管理员接口：拒绝匿名与普通用户令牌」「管理员：按账号查看设备并撤销；关键操作写入审计记录」 | C1、C2、C6、C10 |

补充核对（任务书第三节之外的边界事实）：

- 管理接口鉴权：`routes/admin.ts` 顶层 `router.use` 先做 Bearer 校验；普通用户 token 与匿名一律 401 `ADMIN_UNAUTHORIZED`。
- 令牌存储：`licenseAccessToken` / `licenseSession.refreshTokenHash` 只存 SHA-256 哈希；客户端 Access Token 只在内存，Refresh Token 与 deviceKey 走 DPAPI（`licenseCredentialStore.ts`）。
- 受限响应体统一：HTTP 403 + `{ code:403, errorCode:"LICENSE_RESTRICTED", state, reason, message }`（U3 定义，U4 沿用）。

### 2.3 继承的已知限制（U5 不得当成缺陷重开，也不能当成已验收）

| 来源 | 限制 | 对 U5 的影响 |
| --- | --- | --- |
| U4 §10.1 | 已启动的 FFmpeg 子进程、已提交的媒体任务、已开始的模型回合**不会中途取消**，只在后续步骤/收尾处拒绝 | 验收判据写“后续操作被拒”，不写“立即中止” |
| U3 §15.7 / U4 §10.2 | 每次受保护操作都向 U2 在线确认一次（经 Desktop 网关只确认一次；内部边界各自确认） | A11 量化请求量；优化只能靠服务端签发短期确认凭据（要改 U2 契约，另立项） |
| U4 §10.4 | `PUT /api/settings/save`、`PUT /api/settings/personalization/save`、`POST /api/desktop/*` 若干原生动作在受限时仍放行 | 需负责人口径复核（§10 D-13） |
| U4 §10.3 | `GET /api/editing/render/status`、`GET /api/editing/plans/{get,list}` 受限时仍 200 但只读（对账不写回） | D6 的判据：返回 200 但无写入 |
| U4 §10.5 | 独立服务入口 `apps/server/src/index.ts` 无可信授权来源 → 只读 | 确认 U5 只以安装包（Desktop 主进程启动）为交付路径 |
| U4 §10.6 / §13 | `pluginServer` 网关绑定 `0.0.0.0`（F-1），本身未单独加授权检查 | 登记为暴露面观察项（§9 M-07），不阻塞 U5 |
| U2 §12.3/12.4 | 单实例、SQLite(WAL) 单写者；设备识别仅靠客户端 deviceKey，无硬件指纹；重装/换 Windows 用户会占新槽位 | 写成部署要求（§3.12）与验收注意（C5、F3） |
| U2 §12.2 | 登录 IP 限流是单实例内存固定窗口，重启清零 | §3.6 反代后行为必须处理（§9 H-01） |
| U3 §15.7(6) | Refresh Token 轮换响应丢失 → 复用检测撤销会话，需重新登录 | C11 的失败支路说明 |
| U2/U3 共同 | 本机管理员可改客户端程序（不声称绝对防破解） | 正式口径必须如实写进发布说明 |
| U3 §11.2 / U4 §10.9 | **真实桌面 UI 人工验收未做**（登录对话框、受限提示条、账号与授权面板、用户卡片账号行） | U5-5 必做 |
| U2 §12.8 / U3 §11.3 | 正式部署所需 HTTPS、反代、备份、监控、日志采集**未做** | 本报告 §3、§10、§11 的主体 |

### 2.4 R2 与 R3 基线（只看不改）

- **R2**：`EVIDEO_V2_R2_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS`，已验收冻结。受控内测默认本机合成/回环；真实 Provider 由 `controlledExecution.ts` 的 `assertModelExecutionAllowed` 在请求发出前 403 `MODEL_EXECUTION_BLOCKED_CONTROLLED_BETA`；`controlledModelSafety` 11/11。U5 只做回归（E 组），不改闸门。
- **R3**：已验收冻结（数据路径修复 + 独立产品身份 + Windows Sandbox A/B/C/D/E 全 PASS，见 `verification/evidence/v2-r3-data-path-fix-20261221/data/build-and-test-summary.json`）。交付安装包现状（本轮只读复核哈希与报告一致）：

| Profile | 路径 | 字节 | SHA-256 |
| --- | --- | --- | --- |
| v1 | `out/r3DataPathFixArtifacts/20261221-154000/v1/eVideo-Setup-1.0.0-Offline.exe` | 445,588,629 | `73ad915a94e7579bde574c3e26a2118085a927573b9a15b899c02e9f4f2cabbf` |
| v2 | `out/r3DataPathFixArtifacts/20261221-154000/v2/eVideo-V2-Setup-2.0.0-Offline.exe` | 445,582,616 | `613917bd3ff4a7c3d76f30c4a89a250b3223bc0bb9236d0d8049e944ae1642f3` |

- `toonflow/build/desktop/products/v2/artifacts/` 现在只有归档（`stable-win-x64-eVideoV2.tar.zst` 82,343,321 B、`stable-win-x64-update.json`、`win-x64-eVideoV2-Setup.zip`）与 `build/desktop/products/v2/app/stable-win-x64/eVideo V2-Setup.exe`（1,307,648 B，Electrobun 启动壳，**不是** NSIS 安装包）。最终 `eVideo-V2-Setup-2.0.0-Offline.exe` 已被 R3 事故删除且不恢复（既定结论，不重开）。

---

## 3. 中央授权服务正式部署现状

调查对象：`toonflow/apps/licenseServer/`（`@toonflow/licenseServer`，26 个源文件，1 个已构建 bundle）。

### 3.1 启动方式、生产入口、构建产物

| 用途 | 命令 | 说明 |
| --- | --- | --- |
| 开发 | `bun run --cwd apps/licenseServer dev` | `bun --watch src/index.ts` |
| 生产（源码） | `bun run --cwd apps/licenseServer start` | `bun src/index.ts` |
| 迁移 | `bun run --cwd apps/licenseServer migrate` | `bun src/migrate.ts`；**不读管理凭据**，只读 `EV_LICENSE_DATA_DIR` |
| 构建 | `bun run --cwd apps/licenseServer build` | `bun build src/index.ts --target=bun --minify --outdir build` → `build/index.js`（已 gitignore） |
| 运行 bundle | `bun build/index.js` | 由 Bun 运行时执行（依赖 `bun:sqlite`、`Bun.password`） |
| 类型检查 | `bun run --cwd apps/licenseServer typecheck` | — |

- 现存产物：`build/index.js` **1,377,344 字节**，2026-12-22 12:03:30，晚于最后修改的 `src/services/admin.ts`（12:03:25）→ 产物与源码同步。
- bundle 已核对：不含 `E:\Project_ED`、`D:\DevHome`、`apps\licenseServer`、`licenseServer\src` 等开发机绝对路径；不依赖外部 `node_modules`（内容为 `// @bun` 单文件）。
- 启动链：`index.ts` → 解析 `EV_LICENSE_DATA_DIR` → `loadConfig(process.env, dataDir)`（zod 校验，含交叉校验，非法即抛错退出）→ `openLicenseDatabase`（建目录 → 开 `license.sqlite` → WAL / `foreign_keys=ON` / `busy_timeout=5000` → 自动跑迁移）→ `createLicenseApp({config, database})` → `app.listen(port, host)`，成功后才打印两行启动日志。
- 依赖面：`@toonflow/file`、`express ^5.2.1`、`zod ^4.6.2`、`drizzle-orm ^0.45.4`、`bun:sqlite`、`Bun.password`（argon2id）、`node:crypto`。**不引用** `apps/server`、`packages/multiTenant/*`、`packages/modelCatalog/*`（有自动化用例断言该边界）。

### 3.2 环境变量与配置项清单（`src/config.ts` 为准）

| 变量 | 默认 | 校验 | 正式部署要求（工程建议） |
| --- | --- | --- | --- |
| `EV_LICENSE_HOST` | `127.0.0.1` | 非空字符串 | **保持 127.0.0.1**，只由同机反向代理对外；禁止设 `0.0.0.0` 明文直挂公网 |
| `EV_LICENSE_PORT` | `8092` | 1–65535 | 与反代上游一致；如改动需同步运维文档 |
| `EV_LICENSE_DATA_DIR` | `<apps/licenseServer>/data`（仓库内） | 必须是普通目录（拒绝符号链接） | **必须显式指定**仓库外的运维目录；ACL 只允许服务账号与管理员 |
| `EV_LICENSE_ADMIN_TOKEN` | 无（必填） | 32–512 字符 | 见 §3.3；不得进仓库/安装包/CI 明文日志 |
| `EV_LICENSE_ACCESS_TTL_SECONDS` | 900 | 1–3600，≤ session max | 保持默认 |
| `EV_LICENSE_REFRESH_TTL_SECONDS` | 2592000（30 天） | 1–7776000，≤ session max | 保持默认 |
| `EV_LICENSE_SESSION_MAX_SECONDS` | 7776000（90 天） | 1–31536000 | 保持默认 |
| `EV_LICENSE_LOGIN_MAX_FAILURES` | 5 | 1–100 | 保持默认（账号级锁定在 DB，跨重启保留） |
| `EV_LICENSE_LOGIN_LOCK_SECONDS` | 900 | 1–86400 | 保持默认 |
| `EV_LICENSE_LOGIN_RATE_LIMIT` | 120 | 0–100000（0=关闭） | **反代后必须评估**，见 §3.6 H-01 |
| `EV_LICENSE_LOGIN_RATE_WINDOW_SECONDS` | 600 | 1–86400 | 同上 |

当前仓库内**没有** `apps/licenseServer/data`、没有 `.env`（已核对），也没有任何可用的真实凭据。

### 3.3 `EV_LICENSE_ADMIN_TOKEN` 的生产配置要求

- 读取方式：只从环境变量；不进数据库、不落盘、不打印。比较用 `hashToken` + `timingSafeEqual`（`lib/tokens.ts` `sameAdminToken`）。
- 拒绝语义：缺失/错误/普通用户 token → `401 ADMIN_UNAUTHORIZED`（`lib/requestAuth.ts`）。`/api/license/admin/**` 在路由最前统一鉴权。
- 仓库现状：`EV_LICENSE_ADMIN_TOKEN` 只出现在 `src/config.ts`、`readme.md`、`verification/*.ts`（测试里用 `randomBytes(32).toString("hex")` **运行时生成**）。**没有默认值、没有示例真实值**。
- 生产要求（待负责人指定责任人与保管方式，§10 D-05）：
  1. 由负责人指定的人用密码学随机源生成（建议 ≥48 字节随机、base64url 或 hex），不要用可猜口令。
  2. 只保存在服务器侧的密钥存储（Windows 凭据管理器/受保护配置文件/运维密码库），不进仓库、不写文档、不发聊天记录。
  3. 注入方式为进程环境（服务配置），不写命令行参数（会进进程列表）。
  4. 轮换 = 改环境变量 + 重启；无轮换接口、无多管理员、无审计查询接口（`adminActorId` 固定为 `env-admin`）。
  5. 泄露应急：换 token + 重启；检查 `licenseAuditLog` 是否有异常 `tenant.create` / `user.create` / `device.revoke`。
- 缺口（登记，不阻塞）：管理接口没有独立速率限制（登录接口有）；因 token 是强随机且服务只经反代暴露，判为可接受（§9 M-03）。

### 3.4 数据库路径、SQLite WAL、迁移、数据持久化

- 文件：`<EV_LICENSE_DATA_DIR>/license.sqlite` + 运行期 `-wal` / `-shm`。仓库 `*.sqlite*` 与 `apps/licenseServer/.gitignore` 双向忽略。
- 打开参数：`journal_mode=WAL`、`foreign_keys=ON`、`busy_timeout=5000`。
- **Windows 权限注意**：`db/client.ts` 的 `chmodSync(file, 0o600)` 来自 `node:fs`，在 Windows 只影响只读属性，**不设置 ACL**（代码注释已如实说明）。实际保护完全取决于 `EV_LICENSE_DATA_DIR` 的父目录 ACL。→ 生产必须用 `icacls` 把数据目录限定给专用服务账号 + Administrators + SYSTEM，**不要**放到默认 Users 可读的 `C:\ProgramData` 根。
- 表（迁移 v1，共 7 表 + 索引）：`licenseTenant`、`licenseUser`、`licenseEntitlement`、`licenseDevice`（唯一索引 `(userId, deviceKey)` 与 `(userId, slot)`）、`licenseSession`、`licenseAccessToken`、`licenseAuditLog`，外加迁移版本表 `licenseSchemaMigration(version PK, name, appliedAt)`。
- 迁移机制：`licenseMigrations` 数组（当前仅 version 1 `initialLicenseSchema`）；每条迁移在 `client.transaction(...).immediate()` 内执行并写版本行；已应用版本跳过；`start` 与 `migrate` 都会执行（启动即自动迁移）。
- 持久化边界（关键结论）：**没有任何授权状态的权威副本放内存**（内存里只有登录 IP 限流桶）。用户、租户、授权到期、设备槽位与状态、会话、Access Token（哈希）、审计全部在 SQLite。→ 服务重启后旧 `accessToken` 仍可 verify、旧 `refreshToken` 仍可 refresh、被撤销设备仍被拒、锁定计数保留；限流计数清零。**这是从代码得出，必须由 U5 实测确认（A7、A8）。**
- 缺口（U5 前需以 SOP 或批准后的小改动处理）：
  1. **旧代码打开新库不会拒绝**：`applied` 中的更高版本会被静默忽略而不报错 → 降级运行风险。SOP：升级前必做备份并宣布不支持回退到旧构建；可选代码护栏见 §10 D-16。
  2. **无迁移前自动备份**、无 dry-run、无降级脚本。
  3. 事务能回滚“迁移失败”，但不能回滚“迁移已成功但语义有误”。

### 3.5 监听地址、端口与公网暴露面

- 默认 `127.0.0.1:8092` → **仅适合本地开发、隔离测试与同机反代上游**；不能直接对外。
- `EV_LICENSE_HOST` 可被改成任意值（含 `0.0.0.0`），而应用自身**没有 TLS、没有 HSTS、没有访问日志** → 直接对外等同明文口令传输。**生产禁止。**
- 应用已做的收敛：`x-powered-by` 关闭、`etag` 关闭、`Cache-Control: no-store`、`X-Content-Type-Options: nosniff`、不开放 CORS、JSON body 上限 16kb、路由大小写敏感、未知路径 404 `NOT_FOUND`。
- 暴露面应限制为 `/api/license/*`（服务本身也没有其它路径）。

### 3.6 HTTPS 与反向代理

- 现状：**只提供明文 HTTP，无任何证书/HTTPS 配置项**。正式部署**必须由反向代理终止 TLS**（443 → 127.0.0.1:8092），应用不感知 TLS。
- 已在代码里核实的三处反代相关事实：
  1. **`request.ip` 在反代后恒为反代地址**（`app` 没有设置 `trust proxy`，Express 默认 `false`）→ `createLoginRateLimiter` 的键变成同一个桶 → 全部登录共享 120 次/600 秒，正常多用户会互相撞 429，攻击者也能把所有人拖进 429。上线前**必须**二选一：(a) 生产设 `EV_LICENSE_LOGIN_RATE_LIMIT=0` 并改用反代限流（**不改代码，推荐先做**）；(b) 批准在 U2 增加 `trust proxy` 且只信任回环代理（属改已验收代码，§10 D-16）。
  2. 服务端不发 HSTS；如需由反代下发。
  3. 反代访问日志**不得**记录 `Authorization` 头与请求体（登录体含密码、refresh 体含 refreshToken）。
- 反代建议：只转发 `/api/license/*`；设置 body/header 上限与上游超时（Desktop 单次请求超时 15 秒）；证书到期告警（责任人待定，§10 D-03）。

### 3.7 健康检查

- 已有 `GET /api/license/health`：无鉴权，返回 `{ code:200, data:{ status:"ok" }, message:"成功" }`；**只要进程在监听就 200**。
- 它**不触碰数据库**（不验证磁盘、不验证迁移、不验证写入）→ 不代表授权功能可用。
- 建议：反代探活用它；发布前另做一次“合成账号登录 → verify → logout”的端到端探针（可复用 `verification/licenseServiceSmoke.ts` 的子进程 + 回环 + 临时数据目录模式，生产探针只能用专用测试账号，且不得在生产库留垃圾数据）。没有 `/readyz`、没有版本端点、没有指标（登记为可观测性缺口 §9 M-02）。

### 3.8 进程退出、异常重启、数据库恢复

- 优雅关闭：`SIGINT` / `SIGTERM` → 打印一行 → `server.close(cb)`（等现存连接结束）→ `database.client.close()` → `process.exit(0)`。
- 未实现：关闭超时（长连接会拖住退出）、`SIGBREAK`（Windows Ctrl+Break）、`uncaughtException` / `unhandledRejection` 全局处理、HTTP server 错误监听。
- 崩溃/断电：SQLite WAL 在下次打开时自动恢复（标准行为）+ `busy_timeout=5000`。**未做任何实测** → A8 必做。
- 无进程守护 → Windows 上需要服务封装（Windows 服务/NSSM/计划任务 + 失败重启策略），由负责人定（§10 D-04）。
- 单实例硬约束：SQLite 单写者 + 内存限流 + 单管理 token → **只允许 1 个实例**；WAL 不能放网络共享盘；服务器时钟决定 `entitlement.expiresAt` 判定，必须 NTP 同步。

### 3.9 日志中是否可能泄露密码、Token 或管理凭据

全服务只有 4 处输出（已 grep 全量源文件）：

| 位置 | 内容 | 敏感度 |
| --- | --- | --- |
| `src/index.ts:13` | `eVideo 中央授权服务已启动：http://<host>:<port>` | 无 |
| `src/index.ts:14` | `数据目录：<EV_LICENSE_DATA_DIR>` | 路径（不要放含敏感用户名的路径） |
| `src/index.ts:18` | `收到 <SIGINT/SIGTERM>，正在关闭中央授权服务` | 无 |
| `src/app.ts:50` | `授权服务内部错误：` + `message.slice(0,200)` | 仅错误摘要；zod 校验消息只含字段名与规则，不回显输入值 |

- **没有请求日志中间件** → 不会记录请求体、`Authorization`、token、密码。
- 已有自动化断言：「安全：日志输出不包含密码、令牌或管理凭据」（`licenseService.test.ts`）。
- 结论：当前实现不会泄露。注意点：(1) 错误 message 来自驱动/库，上线后若出现异常，先确认 message 不含数据再外传；(2) 审计表只记标识与状态（`auditLog.ts` 注释约束），但只能直接查 SQLite（无查询接口）。

### 3.10 备份与恢复（当前：无任何内置方案）

可执行方案（U5 实施时落到运维目录，**不改产品源码**）：

| 方案 | 做法 | 适用 |
| --- | --- | --- |
| A（推荐，在线） | Bun/`sqlite3` 执行一致性快照：`VACUUM INTO '<backup-file>'`（或 `.backup`） | 不停机，WAL 下最安全 |
| B（停机） | 停服后**同时**复制 `license.sqlite` + `license.sqlite-wal` + `license.sqlite-shm` | 只拷主库会丢 WAL 里的近期写入，禁止 |

恢复步骤：停服 → 先备份当前库（保险）→ 放入选中的备份并去掉 `-wal`/`-shm` → 启动（自动迁移）→ `GET /api/license/health` → 用测试账号 verify → 对比用户/设备/会话条数与备份时点。

需负责人定：频率、保留周期、执行与验证责任（§10 D-06）。工程建议起步值：每日 1 次一致性快照 + 每周 1 次全量、保留 30 天、异盘存放、**每季度 1 次恢复演练**。

不可恢复项（如实记录）：内存限流桶丢失无影响；会话/设备撤销/延期没有历史版本，恢复点之后的操作只能重做。

### 3.11 服务升级时数据库迁移的安全性

- 现况：版本化 + 事务化 + 启动自动迁移；当前只有 v1，**没有跨版本升级实跑经验**。
- 建议 SOP：停机窗口 → 强制备份 → 替换 `build/index.js`（或源码）→ 启动 → health → 用测试账号 verify（应看到旧用户/设备/会话仍有效）→ 观察日志 → 失败按 §3.10 恢复。
- 可选加固（需批准，属改 U2）：启动时校验 `max(appliedLicenseMigrationVersions) <= max(licenseMigrations.version)`，否则拒绝启动（防降级）。

### 3.12 单实例部署的限制和运行要求（汇总）

1. 单进程、单写者：不支持多实例、主从、负载均衡。
2. 数据目录必须是本地磁盘（WAL 不支持网络共享/同步盘）。
3. 运行时必须是 Bun（建议锁 1.4.4）。
4. 端口只能有一个反代上游。
5. 必须自备：进程守护与失败重启、日志轮转、时钟同步、磁盘与证书到期告警。
6. 服务器时间即授权权威 → 时钟偏移会提前或延后所有人的到期判定。

---

## 4. Desktop 正式授权配置现状

### 4.1 配置链现状（以 `apps/desktop/src/license/licenseConfig.ts` 与 `src/index.ts:147-152` 为准）

- 解析顺序 `resolveLicenseServiceConfig({ env, configFilePaths })`：
  1. 环境变量 `EV_LICENSE_SERVICE_URL`（trim 后非空才参与）；
  2. 打包配置 `licenseService.json` 的 `serviceUrl`；
  3. 都没有 → `baseUrl = null`、`source = "unconfigured"`。
- 打包配置候选路径（按序）：`<Resources>/app/resources/licenseService.json`、`<Resources>/licenseService.json`。
- 读取规则：逐个 `lstatSync`；必须是**普通文件、非符号链接、1–8192 字节**；JSON 解析失败 → 当作 {}；只读 `serviceUrl`（string）与 `verifyIntervalSeconds`（number）两个字段。
- URL 归一化 `normalizeLicenseServiceUrl`：≤512 字符；只接受 `https://` 或回环（`127.0.0.1` / `localhost` / `::1`）上的 `http://`；**拒绝**带用户名密码、查询串、片段的地址；去尾部斜杠；不合规返回 null（等同未配置）。
- 周期与超时：`verifyIntervalSeconds` 夹在 30–3600，默认 **300**；`EV_LICENSE_VERIFY_INTERVAL_SECONDS` 同值覆盖；`refreshAheadMs = 60_000`、`requestTimeoutMs = 15_000` 不可配。
- 启用条件：只有 Windows x64 内测形态（`useLocalLicense = isWindows && x64 && windowsInternalAlpha && windowsPaths`）才注入授权客户端；其它形态无授权桥。
- 地址**不显示在任何用户界面**（U3 已确认）。

### 4.2 开发、测试、正式环境如何区分

| 环境 | 授权来源 | 结果 |
| --- | --- | --- |
| 开发 / 隔离验收 | `EV_LICENSE_SERVICE_URL=http://127.0.0.1:<port>`（回环 http 允许） | `source="environment"` |
| 正式（安装包） | 包内 `Resources/app/resources/licenseService.json` | `source="packaged"` |
| 未配置 / 配置非法 | — | `RESTRICTED / SERVICE_NOT_CONFIGURED`（fail-closed，只读） |

### 4.3 正式授权地址如何进入最终安装包 —— **当前没有通道（阻断项）**

- `toonflow/electrobun.config.ts` 的 `build.copy` 是**显式白名单**（ffmpeg worker、sandbox、node_modules、photon、5 个原生 exe、startup worker、`build/web`→`views/mainview`、`LICENSE`、`defaultUserProfile.json`→`resources/defaultUserProfile.json`、`build/mcp`、`build/tools`、`build/nodes`、`build/ext`、`packages/skills`、startup 资源）。**没有 `licenseService.json` 项**，也没有任何脚本会写入安装目录。
- 全仓 grep 结果：`licenseService.json` 只出现在 `apps/desktop/src/index.ts:150-151`（读取候选）与 `licenseConfig.ts` 注释中。
- 已解归档实测当前 V2 归档（`toonflow/build/desktop/products/v2/artifacts/stable-win-x64-eVideoV2.tar.zst`，1,056 个成员）：只有 `Resources/app/startup/license.txt` 与 `Resources/app/licenses/toonflow.txt`，**没有** `licenseService.json`，也没有任何 U2–U4 代码字符串。
- **可落地的注入点（最小改动，需批准）**：在 `build.copy` 增加一项，把“发布时生成的”配置映射到 `resources/licenseService.json`。对照 `"packages/assets/defaultUserProfile.json": "resources/defaultUserProfile.json"` 的实测落点 `Resources/app/resources/defaultUserProfile.json`，这正是 `licenseConfig` 的**第一个候选路径**。

| 选项 | 做法 | 评价 |
| --- | --- | --- |
| A（推荐） | 仓库只放**模板**（例如 `packages/assets/licenseService.template.json`，内容 `{ "serviceUrl": "", "verifyIntervalSeconds": 300 }`）；打包前由仓库外脚本/CI 依据负责人给的正式地址生成 `toonflow/build/desktop/licenseService.json`，`build.copy` 指向它 | 仓库内永不出现正式地址；可复现、可审计 |
| B | 不改 `build.copy`，安装后由运维手工投放 `Resources/app/resources/licenseService.json` | 不可复现、升级会覆盖丢失、无法审计 → 不推荐（仅作为应急） |

> 本节属于**构建配置改动**，本轮未改；需负责人按 §10 D-12 批准后由 U5 实施。

### 4.4 未配置授权服务地址时是否 fail-closed

- 是。`restore()` 第一行：`if (!config.baseUrl || !client) { transition("RESTRICTED","SERVICE_NOT_CONFIGURED"); return; }`。
- 配置非法（公网明文 http / 带凭据 / 带查询串）→ 归一化为 null → 同样 unconfigured。
- 配置文件损坏、过大、符号链接 → 视同未配置。
- DPAPI 不可用 → `CREDENTIAL_PROTECTION_UNAVAILABLE`，**不降级明文**；凭据文件损坏 → `CREDENTIAL_STORE_CORRUPT`（已验）。
- 已被自动化覆盖：「授权服务配置：未配置时不硬编码任何默认地址」「控制器：未登录时受保护操作被拒绝」「DPAPI 不可用：安全失败并拒绝登录」。

### 4.5 开发默认值被错误带入正式安装包的风险

- **代码层**：无硬编码地址。已 grep：`8092` 只出现在 `licenseServer/src/config.ts`、`licenseServer/readme.md`、`verification/licenseService.test.ts:677`；`apps/desktop`、`apps/web`、`apps/server` 源码 **0 处**。
- **构建层**：`verifyBuiltWindowsIdentity` 只校验身份字段（identifier/productName/channel/version），**不校验配置内容**。当前因为没有注入点，不存在“把测试地址打进包”的现成路径；但**一旦按 §4.3 加入注入点，必须同时加一条打包后断言**：包内 `licenseService.json` 必须存在、`serviceUrl` 必须是 `https://` 且不是回环、不得含凭据/查询串；否则构建失败。
- **周期项**：`verifyIntervalSeconds` 若被设成 3600，会把“用户禁用/设备撤销”的**周期验证**延迟到 1 小时（受保护操作每次仍会在线确认，所以实际拦截不受影响，但周期语义被改）。正式包建议固定 300。

### 4.6 安装包中是否可能包含管理凭据、测试账号或服务端秘密

- 静态核对：`EV_LICENSE_ADMIN_TOKEN` 在 `apps/desktop`、`apps/web`、`apps/server` 源码 **0 处**；`evat_` / `evrt_` 形式的真实令牌全仓 0 处（正则搜索）；测试凭据均为运行期 `randomBytes`；归档成员里无 licenseServer 文件。
- 结论：当前不会。U5 打包后仍需做一次归档字符串扫描（见 §5.9 清单）。

### 4.7 用户能否通过普通 UI 或请求参数修改可信授权来源

| 途径 | 能否改 | 依据 |
| --- | --- | --- |
| 普通 UI | 否 | 授权地址不在任何界面/接口暴露；前端只通过 `licenseBridge` 读快照、触发登录/验证 |
| 请求参数 / Cookie / 本地配置 | 否 | `licenseAuthority` 是 `createApp` 的**进程内对象注入**，不读任何 HTTP 输入（U4 已验） |
| **进程环境变量** | **能**（风险） | `resolveLicenseServiceConfig` 读 `process.env.EV_LICENSE_SERVICE_URL` 且**优先于**打包配置；正式包同样生效 |
| 安装目录里的 `licenseService.json` | 能（文件在用户可写目录） | 属同一类本机篡改 |

- 结论：环境变量把“改客户端二进制”的门槛降到了“设一个环境变量”，用户可把地址指向自己的假服务。其性质与已登记的“本机管理员可改客户端程序”同级，但更易做 → 是否在**发布构建**中关闭环境变量覆盖，需负责人决策（§10 D-10）。
- 缓解事实：服务端始终是唯一权威；客户端本地状态只是缓存；异常登录可由管理员在服务端撤销设备/禁用账号（但假服务场景下服务端看不到请求）。

### 4.8 建议的最小改动（待批准，本轮未做）

| 编号 | 内容 | 是否必须 |
| --- | --- | --- |
| U5-2a | `build.copy` 增加 `licenseService.json` 注入项 + 仓库内模板文件 | **必须**（否则正式包只能只读） |
| U5-2b | 打包后断言：包内配置存在、https、非回环、无凭据/查询串；归档不含 licenseServer 与凭据 | **必须** |
| U5-2c | 发布构建是否关闭 `EV_LICENSE_SERVICE_URL` 覆盖（可复用现有 `__EVIDEO_DESKTOP_BUILD_MODE__` 注入模式） | 待决策 D-10 |
| U5-2d | 正式地址的保管与变更流程（谁改、怎么改、改了要不要重新发版） | 待决策 D-02/D-05 |

---

## 5. Windows 安装包构建与保护分析

### 5.1 当前 V2 安装包构建命令与身份

- 命令：`bun run --cwd apps/desktop package --profile v2`。
  - `apps/desktop` 的 `package` 脚本 = `bun scripts/build.ts package`；`build.ts` 把第一个参数当 mode，其后为身份参数。
  - 构建开始即写一份**独占**身份快照到 `build/desktop/releaseIdentity/<profile>-<version>-<时间>-<随机>/releaseIdentity.json`，之后所有步骤只读该快照（不覆盖已有快照）。
- V2 身份（`packages/assets/productProfile.ts`，冻结值，不接受 `appVersion` 覆盖）：`profileId=v2`、`productName=eVideo V2`、`installIdentifier=local.evideo.desktop.v2`、`version=2.0.0`（固定）、`installerPrefix=eVideo-V2-Setup`、`artifactSlug=eVideoV2`、`channel=stable`、`userDataDirectoryName=eVideoV2`、`runtimeCacheNamespace=local.evideo.desktop.v2`、`installManifestFileName=eVideoV2.ini`、`supportsAutoUpdate=false`。
- 输出目录（V2 额外带 `products/v2/` 前缀）：

| 目录 | 内容 |
| --- | --- |
| `build/desktop/products/v2/app/stable-win-x64/eVideoV2/` | app 目录（`Resources/app/**`、`Resources/main.js`、`version.json` 等） |
| `build/desktop/products/v2/artifacts/` | `stable-win-x64-eVideoV2.tar.zst`、`stable-win-x64-update.json`、`win-x64-eVideoV2-Setup.zip`、NSIS 安装包、`stable-win-x64-build.json` |
| `build/desktop/products/v2/protocol/` | 5 个 csc 生成的 helper exe + `assemblyInfo.cs` |
| `build/desktop/nsis/` | NSIS 物料（webview2、prerequisites、webViewSdk、payload 暂存） |

- 打包脚本内置的强校验（`packageWindows.ts`）：需先有 update.json 且 version/identifier/channel 一致；`assemblyInfo` 版本一致；归档内恰好一份 `bun.exe`（NSIS 安装包**排除** bun.exe，运行时由 `runtimeDownloader.exe` 安装）；5 个 helper 的 FileVersion/ProductVersion 必须等于清单版本；若设了 `windowsSigningThumbprint` 还要验签且要求时间戳；`EVIDEO_ENABLE_MANUAL_TEST_PROFILE=1` 时直接拒绝打包。

### 5.2 完整构建是否包含 Desktop、Local Server、Web 和 licenseServer

| 组件 | 进包 | 依据 |
| --- | --- | --- |
| Desktop 主进程 | 是 | bun 打包 `apps/desktop/src/bootstrap.ts`，define 注入 `__EVIDEO_RELEASE_IDENTITY__` 与 `__EVIDEO_DESKTOP_BUILD_MODE__` |
| Local Server | 是（同进程） | Desktop 动态 `import("@toonflow/server/app")`，被一并打进主进程 bundle |
| Web 前端 | 是 | `build/web` → `views/mainview` |
| tools / nodes / ext / mcp / skills / ffmpeg worker / sandbox / photon | 是 | `build.copy` 白名单 |
| **licenseServer** | **否** | 四重依据：`build.copy` 白名单无它；打包脚本路径硬编码、无 `apps/*` 扫描；`toonflow` 内无代码 import `@toonflow/licenseServer`；已解归档成员确认 |

### 5.3 `licenseService.json` 的正式配置注入位置

见 §4.3：`build.copy` 新增 → 落到 `Resources/app/resources/licenseService.json`，与 `licenseConfig` 第一候选路径一致；**现状缺失**。

### 5.4 安装、升级、卸载行为（以 `installer.nsi` 实际代码为准）

| 动作 | 实际行为 |
| --- | --- |
| 权限/范围 | `RequestExecutionLevel user` + `SetShellVarContext current`（仅当前用户） |
| 安装目录 | 固定 `$LOCALAPPDATA\<appIdentifier>\<appChannel>`（V2：`%LOCALAPPDATA%\local.evideo.desktop.v2\stable`）；`/D` 指向别处直接中止 |
| 目录归属校验 | 若已有 `app\*` 但 `eVideoV2.ini` 的 identifier 不匹配 → 中止 |
| 安装前 | `checkInstallPath.exe`、查磁盘、查 WebView2、`ensureAppStopped`（有运行实例先停） |
| 升级（同身份二次安装） | 先 `RMDir /r` 旧的 `app\Resources\app\{nodes,tools,skills,providers}`，再覆盖解压；重写 INI、快捷方式、HKCU 卸载键；**保留** `<INSTDIR>\data` 与 `%LOCALAPPDATA%\eVideoV2` |
| 卸载（不勾“同时删除用户数据”，默认） | 删 `$INSTDIR\app`、`self-extraction`、`runtime\sevenZip`、`uninstall.exe`/`.electrobun-*`/兼容 bat、快捷方式、卸载键与 INI；**保留** `<INSTDIR>\data`、`WebView2`、`%LOCALAPPDATA%\eVideoV2` |
| 卸载（勾选） | 额外删 `<INSTDIR>\data` 与 `<INSTDIR>\WebView2`；**仍然保留** `%LOCALAPPDATA%\eVideoV2`（受保护根：user-profile、localModelCatalog、以及 U3 新增的 `data\license\licenseCredentials.json`） |
| 清理失败 | 保留卸载入口供重试，不静默成功 |

**由此得到的 U5 必验行为**：卸载并重装后 DPAPI 凭据文件仍在（`%LOCALAPPDATA%\eVideoV2\data\license\licenseCredentials.json`），重装后首次启动会用旧 refreshToken 自动恢复登录且不新占设备槽位。这是否是期望的产品口径 → §10 D-11。

### 5.5 V1/V2 并装与数据目录隔离（R3 已冻结，不重开）

| 类别 | V1 | V2 |
| --- | --- | --- |
| 安装目录 | `%LOCALAPPDATA%\local.evideo.desktop\stable` | `%LOCALAPPDATA%\local.evideo.desktop.v2\stable` |
| HKCU 卸载键 | `…\Uninstall\local.evideo.desktop.stable` | `…\Uninstall\local.evideo.desktop.v2.stable` |
| 受保护根 | `%LOCALAPPDATA%\eVideo\data` | `%LOCALAPPDATA%\eVideoV2\data` |
| Server 数据 | `<V1 安装>\stable\data` | `<V2 安装>\stable\data` |
| Runtime 缓存 | `%LOCALAPPDATA%\local.evideo.desktop\runtime` | `%LOCALAPPDATA%\local.evideo.desktop.v2\runtime` |
| **授权凭据（U3 新增）** | 无 | `%LOCALAPPDATA%\eVideoV2\data\license\licenseCredentials.json`（DPAPI 密文 + accountKey/userName 明文元数据） |

### 5.6 签名、版本号和哈希登记机制

- 现有机制：`packageWindows.ts` 在 finally 前写 `stable-win-x64-build.json`（`builtAt`、`profileId`、`productName`、`installIdentifier`、`channel`、`version`、`identityHash`、`git.commit/dirty/dirtyCount`、`tools.bun/bunRuntime/electrobun/nsis`、`artifacts[{file, bytes, sha256}]`）。
- R3 的做法可沿用：每个产出放独立目录（`out/r3DataPathFixArtifacts/20261221-154000/<profile>/`），随包放 `stable-win-x64-build.json`；证据目录另有 `evidence-manifest.json`。
- 签名：`signWindows` 仅在设置 `windowsSigningThumbprint` 时执行；R3 的两个包是 **NotSigned**。正式发布是否签名 → §10 D-09。
- 版本号：V2 固定 2.0.0（改需动 `productProfile`，属已冻结身份，要负责人批）。
- U5 建议登记内容：新包目录 + `stable-win-x64-build.json` + `SHA256SUMS.txt` + 证据 manifest + 与旧包哈希的对照表（证明没覆盖）。

### 5.7 构建目录的自动清理行为（保护知识，最关键）

- **Electrobun 构建会清 `artifactFolder`**。R3 事故即因此发生：`bun run --cwd apps/desktop build` 清掉 `build/desktop/artifacts`，导致当时已存在的两个最终安装包（V1 `eVideo-Setup-1.0.0-Offline.exe` 445,587,379 B / SHA-256 `6e14…44da`；V2 `eVideo-V2-Setup-2.0.0-Offline.exe` 445,595,278 B / SHA-256 `1a35…4c56`）被删除、无法恢复。
- `build.ts` 还有多处 `rmSync`：`build/desktop/pluginSdk`、`build/desktop/photon`、`build/tools|nodes|ext`（按组逐包重写）；`packageWindows.ts` 的 `finally` 只删自己 `mkdtemp` 出来的 payload 目录（有 `realpath` 父目录校验）。
- 因此：**不得在 `toonflow` 主工作区内执行 `build` / `package`**。R3 已给出可复用做法：把工程复制到 `out/<new-run>/workspace/toonflow`，在副本里构建，再把产物搬到 `out/<new-run>/artifacts/<profile>/`。现存 `out/r3DataPathFixBuild/run-20261221-154000/workspace/toonflow`（2,845 文件，12-21）只能作参照，**源码已变，不能直接复用**。
- 观察项（本轮未动、不建议 U5 顺手清理）：`toonflow/build/desktop/nsis/payloadrjvNsV/` 残留 8 个文件共 479,832,609 B（含 83,867,681 B 的 `eVideo-Setup-1.0.0-Offline.exe`，2026-12-11，是更早的 V1 构建残留，**不是** R3 被删的包）；`build/desktop/nsis/prerequisites`、`webview2`、`webViewSdk1.0.4191.47` 仍在。

### 5.8 保护 R3 已交付安装包与验收证据的硬规则

1. 不得写入、覆盖、移动、删除 `out/r3DataPathFixArtifacts/**`（两个最终安装包 + 两个 build.json）。
2. 不得修改 `toonflow/build/desktop/artifacts/**` 与 `toonflow/build/desktop/products/v2/**`（虽含旧产物，但属 R3 证据链）。
3. 任何构建前必须给出 4 项证明：实际输出目录是什么；该目录为空或属专用隔离暂存目录；不会清理/覆盖已有安装包与证据；能证明才做，不能证明就停。
4. 本轮**未执行任何构建/打包/安装**（`toonflow/build` 最新修改时间仍是 12-21）。

### 5.9 包内“不含 licenseServer / 不含凭据”的证明方法（U5 必须执行）

对最终归档（或安装目录）做成员与字符串扫描，逐项断言：

- 成员名不含 `licenseServer`；不含任何 `*.sqlite*`；不含 `app.tar` / `installerPayload.tar` 残留。
- 全文字符串不含 `EV_LICENSE_ADMIN_TOKEN`、`EV_LICENSE_DATA_DIR`、`evat_`（43 位）、`evrt_`（43 位）、`license.sqlite`。
- `Resources/app/resources/licenseService.json` **存在**，内容为合法 JSON，`serviceUrl` 以 `https://` 开头且不是回环/内网明文，无用户名密码、无查询串、无片段。
- `Resources/app/resources/licenseService.json` 之外不再出现第二份授权配置；不存在 `127.0.0.1:8092` 等测试地址（这些只允许出现在 `verification/` 与 `licenseServer` 自身）。

---

## 6. U5 验收矩阵

判定口径统一为：**可观察、可复现、可封存证据**；每条都要写“执行环境（开发机 / 干净机 / 沙箱 / 预发服务器）+ 命令或点击路径 + 期望响应/文件状态 + 证据落点”。凡是本轮已由自动化覆盖的，U5 仍需在**真实安装包**上复验一次关键路径（自动化不等于安装包验收）。

### A. 部署验收（预发/正式服务器；需 D-01…D-07）

| 编号 | 验收项 | 通过标准 | 现有覆盖 | U5 待补 |
| --- | --- | --- | --- | --- |
| A1 | 环境准备 | 专用服务账号；数据目录仅服务账号 + Administrators + SYSTEM 可读写（`icacls` 结果留存）；只监听 `127.0.0.1:8092`（`netstat` 留存）；系统时钟已同步 | — | 全 |
| A2 | HTTPS | 外网用 `https://<域名>/api/license/health` 返回 200 且证书链有效；http(80) 重定向或关闭；非 `/api/license/*` 路径不转发 | — | 全 |
| A3 | 管理凭据 | 正确 token 建租户 200；匿名 401、普通用户 token 401 `ADMIN_UNAUTHORIZED`；凭据不出现在任何日志/文件/进程命令行 | U2 用例「管理员接口…」 | 真实服务器 + 日志核查 |
| A4 | 数据库持久化 | 数据目录出现 `license.sqlite`(+`-wal`/`-shm`)；建租户/账号/设备后重启仍在 | U2 用例「数据库迁移：版本受控且可重复执行」 | 真实服务器 |
| A5 | 备份与恢复 | 按 §3.10 方案 A 做快照 → 模拟误删 → 恢复 → 用户/设备/会话条数与关键行一致 | — | 全（含一次恢复演练记录） |
| A6 | 服务健康检查 | `/api/license/health` 200；记录“健康接口正常但数据库不可用”时的实际行为 | U2 用例「部署：默认只监听回环地址…」 | 真实服务器 + 端到端探针 |
| A7 | 服务重启恢复 | 重启后：旧 accessToken verify 仍 200；旧 refreshToken refresh 仍 200；被撤销设备仍 403 `DEVICE_REVOKED`；账号锁定计数保留；IP 限流计数清零 | 代码推断（§3.4），无现成用例 | **必测** |
| A8 | 异常退出恢复 | 强杀进程（不发 SIGTERM）→ 重启 → health 200、verify 正常、DB 完整 | — | **必测** |
| A9 | 数据库迁移 | `migrate` 幂等；重复启动不重复执行；记录“库版本高于代码”的实际行为（不崩也不报错） | U2「数据库迁移：版本受控且可重复执行」 | 真实服务器 |
| A10 | 单实例与并发 | 记录“两个实例指同一数据目录”的实际结果（不作为生产形态）；单实例下并发登录 20 次无 5xx | U2 并发设备槽位用例 | 真实服务器 |
| A11 | 请求量观测 | 记录“1 次登录 + 10 次受保护操作”的 verify 次数与耗时，判断是否需短期确认凭据 | — | **必测**（U4 交接 3） |
| A12 | 日志检查 | 服务日志无密码/token/管理凭据；反代访问日志无 `Authorization` 与请求体；异常日志只含 message 摘要 | U2 用例「安全：日志输出不包含密码、令牌或管理凭据」 | 真实日志核查 |

### B. 安装验收（干净 Windows x64 或 Windows Sandbox；需 D-08/D-09）

| 编号 | 验收项 | 通过标准 | 现有覆盖 | U5 待补 |
| --- | --- | --- | --- | --- |
| B1 | 全新安装 V2（Windows x64） | 装到 `%LOCALAPPDATA%\local.evideo.desktop.v2\stable`；快捷方式、卸载键、`eVideoV2.ini` identifier 正确；能启动 | R3 已在 Windows Sandbox 做过（旧包） | 用**新包**重做 |
| B2 | 已有版本升级 | 同身份二次安装：覆盖 `app`、保留 `<INSTDIR>\data`、保留 `%LOCALAPPDATA%\eVideoV2` | R3 E2 重装用例（旧包） | 新包 + 含授权凭据场景 |
| B3 | 正常卸载（不勾删除数据） | `app`、卸载键、快捷方式消失；`<INSTDIR>\data` 与 `%LOCALAPPDATA%\eVideoV2` 保留 | R3 E1（旧包） | 新包 + 确认授权凭据保留行为 |
| B4 | 卸载（勾删除数据） | `<INSTDIR>\data` 消失；`%LOCALAPPDATA%\eVideoV2`（含 `data\license\licenseCredentials.json`）仍保留 | 未做（勾选分支） | **必测** |
| B5 | V1/V2 并装 | 两套安装目录/卸载键/数据根互不覆盖；可同时启动 | R3 A/B/C 全 PASS（旧包） | 复验 1 条即可 |
| B6 | 正式授权服务地址配置 | 包内 `Resources/app/resources/licenseService.json` 存在且为正式 https；启动后状态不是 `SERVICE_NOT_CONFIGURED`；打开 app 不会显示地址 | — | **必测** |
| B7 | 安装包 SHA-256 记录 | 新包与 `stable-win-x64-build.json`、`SHA256SUMS.txt`、证据 manifest 一致；与 R3 旧包哈希不同且旧包仍在 | R3 有先例 | 新包登记 |
| B8 | 包安全扫描 | §5.9 全部断言通过 | — | **必测** |
| B9 | 签名状态 | 若 D-09 决定签名：`Get-AuthenticodeSignature` Valid 且带时间戳；否则如实记录 NotSigned 与 SmartScreen 表现 | R3 记录 NotSigned | 依决策 |

### C. 用户授权验收（至少覆盖任务书 14 项；真实安装包 + 真实/预发服务）

| 编号 | 验收项 | 通过标准（客户端表现 + 服务端响应） | 现有覆盖 | U5 待补 |
| --- | --- | --- | --- | --- |
| C1 | 管理员创建租户 | 200 返回 `tenant.id`；审计出现 `tenant.create` | U2 用例 | 真实服务 |
| C2 | 管理员创建用户并设置固定到期日 | 200 返回 `user.id` 与 `entitlement.expiresAt`（未来毫秒）；审计 `user.create` | U2 用例 | 真实服务 |
| C3 | 用户正常登录 | login 200；客户端进入 `AUTHORIZED`；UI 显示账号与到期日；`licenseCredentials.json` 只含 DPAPI 密文，无明文 token/密码 | U2/U3 用例 + 真实集成 | 真实 UI 人工点击 |
| C4 | 同一账号第二台设备登录 | 成功；服务端设备列表 `activeCount=2`，slot 1/2 | U2 用例 + `desktopLicense.test.ts` 真实集成 | 两台真机/Sandbox |
| C5 | 第三台设备登录被拒绝 | 403 `DEVICE_LIMIT_REACHED`；UI 文案“该账号已激活两台设备…” | 同上 | 第三台设备实测 |
| C6 | 设备撤销后再次验证被拒绝 | 管理员撤销 slot1 → 该设备下一次受保护操作 403 `LICENSE_RESTRICTED` + `DEVICE_REVOKED`；只读仍可 | U2 用例 + U3 真实集成 | 真实 UI |
| C7 | 用户禁用后再次验证被拒绝 | `users/disable` → 403 `USER_DISABLED` | U2 用例 + U3 真实集成 | 真实 UI |
| C8 | 租户禁用后再次验证被拒绝 | `tenants/disable` → 403 `TENANT_DISABLED` | 同上 | 真实 UI |
| C9 | 授权到期后再次验证被拒绝 | 403 `ENTITLEMENT_EXPIRED`（用短 `entitlementExpiresAt` 构造，**不改服务器时钟**） | U2 用例「授权到期…管理员手动延期后恢复」 | 真实服务 |
| C10 | 管理员延期后恢复正常授权 | `users/extend` → 下一次验证或重新登录回到 `AUTHORIZED` | 同上 | 真实 UI |
| C11 | 正常退出和重新登录 | logout 后 `UNAUTHENTICATED / SIGNED_OUT`，refresh 失效（服务端会话撤销）；重新登录成功且不新增设备槽位 | U2 用例「令牌：登出撤销会话…」+ U3 用例 | 真实 UI |
| C12 | 断网后进入受限状态 | 断网/断路由后受保护操作 403 `NETWORK_UNAVAILABLE`；只读 200 | `desktopLicenseAcceptance.test.ts`（8） | 真实安装版 |
| C13 | 网络恢复但未成功验证前仍受限 | 恢复网络但尚未 verify 成功时仍 403；verify 成功后才恢复 | 同上（验收 E/F） | 真实安装版 |
| C14 | 授权服务不可用时不允许受保护操作 | 停服务 → 403（`SERVICE_UNAVAILABLE` / `NETWORK_UNAVAILABLE`）；只读仍可 | 同上（验收 B/B2） | 真实安装版 |

> 规则重申：所有远程失效行为都在**客户端下一次授权验证**时生效，**不要求主动推送或即时踢下线**；已启动的运行中任务不中途取消（U4 §10.1）。

### D. 本地数据保护验收（真实安装版）

| 编号 | 验收项 | 通过标准 | 现有覆盖 | U5 待补 |
| --- | --- | --- | --- | --- |
| D1 | 登录前已有本地项目 | 用合成项目（先登录建好再退出，或直接在受限态放入）确认存在；记 SHA-256 | 部分（U3 真实集成用临时项目） | 真实安装版 |
| D2 | 登录后本地项目仍存在 | 登录前后项目目录哈希一致 | 同上 | 真实安装版 |
| D3 | 账号退出后本地项目和素材仍存在 | 退出登录后哈希一致；`licenseCredentials.json` 只剩 deviceKey 密文 | `desktopLicense.test.ts`「退出登录只清理 Refresh Token…」 | 真实安装版 |
| D4 | 切换账号不删除、不迁移本地项目 | A→B 登录后项目哈希一致、路径不变；B 不复用 A 的令牌/会话 | `desktopLicense.test.ts`「账号切换不复用上一个账号的令牌」 | 真实安装版 |
| D5 | 受限状态可以只读浏览作品 | 项目列表/打开项目/素材预览 200 | U4 矩阵 64 个只读路由 + U3 网关 | 真实 UI |
| D6 | 受限状态不能修改项目、写入素材、生成媒体、渲染或执行 Agent | 各挑 1 条代表入口：403 `LICENSE_RESTRICTED`，且**无副作用**（文件哈希不变、无新任务行、无新输出文件） | U3 网关 2 项 + U4 HTTP/内部绕过 12 项 | 真实 UI |

### E. R2 安全回归（不可因授权恢复而放宽）

| 编号 | 验收项 | 通过标准 | 现有覆盖 | U5 待补 |
| --- | --- | --- | --- | --- |
| E1 | 不允许未授权真实模型调用 | `controlledModelSafety` 11/11（Bun 1.4.4）在 U5 代码上重跑全绿；真实 Provider 请求计数 0 | R2 证据 | 重跑并封存 |
| E2 | 不允许通过用户自建 Provider 绕过 | 同上（含设置内连接测试/任务测试拒绝） | 同上 | 重跑 |
| E3 | 不允许通过 Agent、Creative Plan、媒体任务恢复等内部路径绕过 | `controlledModelSafety` + U4 `serverLicenseInternalBypass`（5）全绿 | R2 + U4 | 重跑 |
| E4 | 不能把软件授权 Token 当成模型供应商凭据 | 用 `evat_…` 作为模型凭据调用必须失败且不被接受；模型配置与归档中无 license token；登录成功不改变 R2 判定 | 代码层无耦合（0 处引用） | 加 1 条显式用例或手工证据 |
| E5 | 授权状态变化不改变 R2 结论 | `AUTHORIZED → RESTRICTED → AUTHORIZED` 往返后 R2 拒绝行为一致（同一真实 Provider 场景三次都被拒、计数 0） | — | 新设计 1 条 |

### F. 异机验收（第二台 Windows x64；需 D-08）

| 编号 | 验收项 | 通过标准 |
| --- | --- | --- |
| F1 | 异机真实安装 | 同 B1；仅用专门测试账号与合成项目 |
| F2 | 设备识别与设备额度 | 设备列表 2 台（slot 1/2）、当前设备标记正确；第三台登录 403 `DEVICE_LIMIT_REACHED` |
| F3 | DPAPI 凭据保护 | 凭据文件为密文；把该文件拷到另一台机器/另一 Windows 用户下解密失败 → `CREDENTIAL_STORE_CORRUPT`（需重新登录），不降级明文 |
| F4 | 重启后恢复 | 关闭应用/重启系统后自动恢复登录（刷新令牌有效），不新增设备槽位 |
| F5 | 断网受限与重新联网验证 | 同 C12 → C13 |
| F6 | 本地数据行为 | 同 D1–D6 的最小集 |

---

## 7. 已具备条件

1. **U1–U4 决策与交付基线闭合**：4 个阶段的状态、报告、证据目录（5 个，全部带 manifest）与代码落点均可复核（§2.1）。
2. **授权服务可隔离启动、可构建**：`build/index.js` 与源码同步、无开发机绝对路径；`loadConfig` 启动即校验；迁移版本化 + 事务化；`migrate` 不需要管理凭据。
3. **配置全部环境变量化、默认回环、管理接口鉴权、日志无凭据**（§3.2–§3.9）。
4. **数据模型完整覆盖已确认产品规则**：单租户、每账号 2 台设备（DB 兜底）、固定到期日、下次验证生效、Refresh 轮换与哈希存储、审计。
5. **Desktop 配置链 fail-closed**，DPAPI 凭据保护已验；状态机五态；登录对话框、受限提示条、账号与授权面板已实现（仅未人工点击）。
6. **Local Server 服务端授权边界已交付**（242 路由：64 只读 / 178 受保护；内部执行边界 12 处；任务恢复四处检查）。
7. **R2 闸门与软件授权解耦**（`packages/modelCatalog/**` 0 处 license 引用；`controlledModelSafety` 11/11）。
8. **工具链就位**：Bun 1.4.4（版本目录）、Electrobun 2.0.5、NSIS 3.13、csc、`~/.hutch`、`node_modules` 已安装。
9. **可复用的方法与夹具**：R3 隔离暂存构建法（`out/r3DataPathFixBuild/...`）、Windows Sandbox 验收工装（`v2-r3-data-path-fix-20261221/sandbox/jobs/*.ps1`）、`verification/licenseServiceSmoke.ts`（真实子进程隔离冒烟）、`serverLicenseTestKit.ts`（进程内授权桩）、`desktopLicense.test.ts` 的真实 U2 + DPAPI + 回环集成夹具。
10. **保护基线清楚**：R3 两个最终安装包与全部证据在盘、哈希与报告一致（§2.4）。

---

## 8. 未具备条件

| # | 缺口 | 类型 | 需要谁 |
| --- | --- | --- | --- |
| 1 | 正式运行环境（主机、OS、账号、目录、ACL、端口、时钟） | 资源 | 负责人（D-01、D-04） |
| 2 | 正式域名、HTTPS 证书与续期 | 资源 | 负责人（D-02、D-03） |
| 3 | 管理凭据（未生成；本轮禁止生成） | 资源 | 负责人（D-05） |
| 4 | 备份/恢复方案与实际演练 | 方案 + 执行 | 负责人定频率（D-06），U5 执行 |
| 5 | **`licenseService.json` 打包注入通道** | 构建配置改动 | 负责人批准（D-12），U5 实施 |
| 6 | 含 U2–U4 的新 V2 安装包 | 产物 | U5-4（必须先建隔离暂存工程） |
| 7 | 真实桌面 UI 人工验收（登录框/受限条/授权面板/用户卡片） | 验收 | U5-5 |
| 8 | 服务重启恢复、崩溃恢复、备份恢复、迁移升级实测 | 验收 | U5-3 |
| 9 | 异机验收设备 | 资源 | 负责人（D-08） |
| 10 | 正式发布目录与版本号确认 | 决策 | 负责人（D-09） |
| 11 | 是否签名 | 决策 | 负责人（D-09） |
| 12 | 受保护请求 verify 量评估 | 验收 | U5-3 A11 |
| 13 | 卸载保留授权凭据、settings 白名单等产品口径复核 | 决策 | 负责人（D-11、D-13） |
| 14 | 独立服务入口 `apps/server/src/index.ts` 的授权来源、`pluginServer` 0.0.0.0 的处置 | 已知限制 | 非 U5 阻断（§2.3） |

---

## 9. 风险和阻断项

### 阻断级（不解决就不能进入下一步）

| 编号 | 风险/阻断 | 说明 | 解除条件 |
| --- | --- | --- | --- |
| B-01 | 没有正式授权服务地址与 HTTPS 入口 | C 组验收全部依赖 | D-01…D-03 |
| B-02 | 没有 `licenseService.json` 注入通道 | 正式包只能 `SERVICE_NOT_CONFIGURED` 只读 | D-12 批准 + U5-2a/2b 完成 |
| B-03 | 没有含 U2–U4 的新安装包；且在 `toonflow` 主工作区构建会清产物 | R3 事故已发生一次 | 新建隔离暂存工程 + 定输出目录（D-09） |
| B-04 | 管理凭据未生成，且本轮禁止生成 | — | D-05 指定责任人 |
| B-05 | 异机验收设备未指定 | F 组无法完成 | D-08 |

### 高风险

| 编号 | 风险 | 影响 | 缓解（建议） |
| --- | --- | --- | --- |
| H-01 | 反代后 `request.ip` 恒为代理地址 → 登录 IP 限流变成全局单桶（120 次/600 秒） | 多用户互相挤 429，或被故意打满 | 生产先设 `EV_LICENSE_LOGIN_RATE_LIMIT=0` 改用反代限流；或在 D-16 批准加 `trust proxy` |
| H-02 | `EV_LICENSE_SERVICE_URL` 环境变量在正式包同样生效且优先 | 用户可指向假服务 | D-10 决定是否在发布构建关闭覆盖 |
| H-03 | Windows 上 `chmod` 不设 ACL → 数据目录若用默认 ACL，本机任何用户可读 `license.sqlite`（密码哈希、token 哈希、设备、审计） | 本地信息泄露、离线枚举 | 运维用 `icacls` 收紧目录；写进部署清单 |
| H-04 | 卸载/重装保留 DPAPI 凭据与 refresh token → 自动恢复登录、不新占槽位 | 设备转手后仍能自动登录直到会话过期/被撤销 | D-11 明确产品口径；验收里显式检查 |
| H-05 | 无备份 | 库损坏 = 全租户账号/授权/设备历史丢失 | D-06 + §3.10 方案 A + 季度恢复演练 |
| H-06 | 旧代码打开新库不报错（降级运行无护栏） | 回退后静默错行为 | 升级前强制备份 + 宣布不支持回退；可选 D-16 代码护栏 |
| H-07 | 安装包未签名（NotSigned） | SmartScreen 拦截、正式发布合规 | D-09 |
| H-08 | U2–U4 全部代码仍**未提交**（工作区 dirty=true），正式构建的 `build.json` 会记录 dirty | 可复现性与审计断点；同一 commit 无法重建同字节包 | 本轮不提交；是否在 U5 前提交由负责人决定（不属本轮授权） |

### 中风险

| 编号 | 风险 | 缓解 |
| --- | --- | --- |
| M-01 | 每次受保护操作一次 verify，请求量随使用线性放大 | A11 量化；优化只能用服务端签发短期确认凭据（改 U2 契约，另立项） |
| M-02 | 无访问日志、无指标、无告警；审计只能直接查 SQLite | 反代补访问日志（脱敏）；U5 记录“审计查询靠只读 SQLite” |
| M-03 | 管理接口无限流；单管理员 token 无轮换接口 | 强随机 token + 仅反代暴露；登记为已知限制 |
| M-04 | 授权到期依赖服务器时钟 | NTP 同步 + A1 记录时钟状态 |
| M-05 | 已启动任务不中途取消 | 验收判据写“后续被拒”；如需实时取消另立项 |
| M-06 | 设备识别靠 deviceKey；重装/换 Windows 用户占新槽位 | 用户可在 UI 自助撤销本人设备；写进用户说明 |
| M-07 | `pluginServer` 网关绑定 `0.0.0.0`（U4 F-1） | 登记暴露面；反代/防火墙不得放行该端口；非 U5 阻断 |
| M-08 | `toonflow/build/desktop/nsis/payloadrjvNsV` 残留约 479 MB 旧构建 | 记录为观察项，不顺手删 |

### 低风险

L-01 日志无结构化/无级别；L-02 `/api/license/health` 不检测数据库；L-03 无版本端点；L-04 `verifyIntervalSeconds` 可被调到 3600。

---

## 10. 需要负责人决策的事项

下列是**必须由负责人确认**的外部条件与产品口径；能从仓库确认的技术事项已在本报告写明，不再回问。

| 编号 | 事项 | 为什么必须您定 | 工程建议默认（如您无异议可直接采纳） |
| --- | --- | --- | --- |
| D-01 | 正式部署使用哪台云服务器/现有服务器（OS、规格、是否与其它 eVideo 后端共用） | 真实资源与费用 | 与其它 eVideo 后端共用一台 eVideo 控制的机器；单实例 |
| D-02 | 正式域名（授权服务用什么域名/子路径） | 对外身份 | 专用子域，仅暴露 `/api/license/*` |
| D-03 | HTTPS 证书及续期责任（谁签发、谁续期、到期告警给谁） | 责任归属 | 反代终止 TLS；自动续期 + 到期前 30 天告警 |
| D-04 | 授权服务运行环境与进程守护方式（Windows 服务 / NSSM / 计划任务 / 容器；失败重启） | 运维形态 | Windows 服务（或 NSSM）封装 `bun build/index.js`，失败自动重启 |
| D-05 | 管理凭据的生成、保存、交接责任（谁生成、存哪、怎么交接、多久轮换） | 数据安全责任 | 您指定 1 人用随机源生成 ≥48 字节；存服务器密钥存储；交接走密码库；建议 90 天轮换 |
| D-06 | 数据库备份频率、保留周期与恢复责任 | 数据安全责任 | 每日一致性快照 + 每周全量；保留 30 天；异盘；季度恢复演练；执行人同 D-05 |
| D-07 | 正式与测试环境的隔离方式（是否独立实例/数据目录/域名；测试账号只在测试实例） | 环境边界 | 独立实例 + 独立数据目录 + 独立域名；正式库只放正式账号 |
| D-08 | 异机验收使用的 Windows 设备（第二台物理机/虚拟机/Windows Sandbox 的提供与授权） | 资源与授权 | 全新一次性 Windows Sandbox 或干净 VM（可快照回滚） |
| D-09 | 正式版本号与安装包发布目录（是否仍 2.0.0；发布目录命名；是否签名） | 发布范围 | 版本 2.0.0 不变；新目录 `out/u5Artifacts/<时间戳>/{v1?,v2}/`，不动 R3 目录；第一轮内测可继续 NotSigned（须在发行说明注明） |
| D-10 | 是否在发布构建中禁用 `EV_LICENSE_SERVICE_URL` 环境变量覆盖 | 反绕过口径 | 建议禁用（正式包只认包内 `licenseService.json`）；开发/验收构建保留 |
| D-11 | 卸载后是否保留授权凭据（DPAPI 文件 + refresh token → 自动恢复登录） | 产品口径 | 与 R3“模型配置与凭据始终保留”保持一致：保留；但需在卸载界面文案与发行说明写明 |
| D-12 | 是否批准为 U5 修改**构建配置**：`electrobun.config.ts` 的 `build.copy` 增加 `licenseService.json`（+ 仓库内模板文件）与打包后断言 | 属改产品构建文件 | 批准（否则正式包无法读取授权地址） |
| D-13 | 只读/放行白名单复核：`PUT /api/settings/save`、`PUT /api/settings/personalization/save`、`POST /api/desktop/*` 原生动作是否维持 U3 口径 | 产品口径 | 维持（不写项目/素材、不触发生成/渲染） |
| D-14 | 是否要“服务端签发短期确认凭据”来降 verify 请求量 | 要改 U2 契约 | 不建议现在做；U5 先做 A11 量测再定 |
| D-15 | 是否需要“授权失效立即中止运行中的渲染/生成” | 要立新项 | 不建议在 U5 做；已登记为 U4 已知限制 |
| D-16 | 是否批准 U2 两处小加固（`trust proxy` 只信回环；库版本高于代码则拒绝启动） | 属改已验收 U2 代码 | 建议先不批：H-01 用 `RATE_LIMIT=0` 绕过，H-06 用 SOP 绕过；确有需要再批 |
| D-17 | U5 通过后 R4（功能黄金流程）/R5（V1 兼容及升级回退）/R6（发行说明）是否与 U5 合并为同一发放门禁 | 沿用 7.7 第 3 条，仍未决 | 保持独立；U5 只认用户体系 |
| D-18 | 真实模型付费调用仍按 D03/D08 独立审批 | 重申 | 不在 U5 范围，U5 只用合成/回环 |

---

## 11. 推荐的 U5 分阶段实施顺序

```text
U5-0 部署准备与验收方案（本轮，已完成）
  -> U5-1 负责人决策与资源到位（等待）
  -> U5-2 预部署工程补齐（构建配置 + 打包断言 + 运维脚本）
  -> U5-3 授权服务预发部署与部署验收（A 组）
  -> U5-4 新 V2 安装包构建（隔离暂存工程）
  -> U5-5 干净机/沙箱安装验收（B 组）+ 端到端授权与数据验收（C/D/E 组）
  -> U5-6 异机验收（F 组）+ U5 验收报告与脱敏证据
```

| 阶段 | 目标 | 主要动作 | 门禁（必须全绿才进下一阶段） |
| --- | --- | --- | --- |
| **U5-0**（本轮） | 调查、风险、决策清单、验收方案 | 只读调查 + 本报告 + 两份规划文档追加 | 本报告交付；状态 `EVIDEO_V2_U5_DEPLOYMENT_READINESS_COMPLETE_PENDING_OWNER_DECISIONS` |
| **U5-1** | 决策与资源到位 | 负责人答复 §10 D-01…D-09、D-12 | 有服务器/域名/证书/守护/凭据责任人/备份策略/异机设备/发布目录；D-12 有明确批复 |
| **U5-2** | 预部署工程补齐（**可离线做，无公网依赖**） | ① `build.copy` 注入项 + 模板文件；② 打包后断言；③ 运维脚本（启动/守护模板、备份、恢复、健康探针）放**仓库外运维目录**；④ 按 D-10/D-11 落代码或落文档；⑤ 准备隔离暂存工程骨架 | 三端 typecheck；U2（23）+ U3（38）+ U4（23）+ R2（11）+ 既有回归（Bun 1.4.4）全绿；新增断言有单测 |
| **U5-3** | 预发部署 + A 组验收 | 按 §3 配置：`EV_LICENSE_DATA_DIR` 仓库外、仅 `127.0.0.1`、反代 TLS、`RATE_LIMIT=0` 改反代限流、icacls、服务守护；执行 A1–A12（含重启、强杀、备份恢复、迁移） | A1–A12 全通过并封存证据；A11 给出 verify 量结论 |
| **U5-4** | 新 V2 安装包 | 复制 `toonflow` 到 `out/<new-run>/workspace/toonflow`（Bun 1.4.4）→ 生成正式 `licenseService.json`（地址来自 D-02）→ `bun run --cwd apps/desktop package --profile v2` → 产物搬到 `out/<new-run>/artifacts/v2/` → 写 build.json/SHA256SUMS/证据 manifest → 执行 §5.9 扫描 | 有 4 项构建前证明；包哈希登记；§5.9 断言全过；R3 目录与旧产物哈希未变；**未签名的记录**与 D-09 一致 |
| **U5-5** | 干净机/沙箱 B 组 + 本机 C/D/E 组 | B1–B9（含 B4 勾选卸载、B6 正式地址、B8 扫描）；真实 UI 人工点击（登录框、受限条、账号与授权面板、设备列表、退出）；C1–C14；D1–D6；E1–E5（Bun 1.4.4 重跑 R2） | B/C/D/E 全通过或有负责人书面豁免；每条有环境标注与证据落点 |
| **U5-6** | 异机 F 组 + 收口 | 第二台 Windows x64：F1–F6（专用测试账号、合成项目）；汇总 U5 验收报告 + 脱敏证据 + 更新两份规划文档 | F 全通过 → 建议状态 `EVIDEO_V2_U5_ACCEPTED_WITH_KNOWN_LIMITATIONS`（或按实际） |

说明：

- **顺序约束**：U5-3 必须在 U5-1 之后（没有服务器就做不了）。U5-2 可提前并行（不需要公网）。U5-4 需要 D-02 的正式地址，所以依赖 U5-1。U5-5 需要 U5-4 的新包。U5-6 需要 D-08 的设备。
- **V1 是否同步重打**：V1 不包含 U 系列代码，理论不必；由负责人在 D-09 决定，若重打同样只能在隔离暂存工程。
- 工作量沿用“不给人天估算”的仓库口径；U5 的主要不确定性在**外部资源到位时点**，不在编码。

---

## 12. 明确的禁止事项和停止条件

### 禁止（本轮 + 后续 U5 全程）

1. `git reset` / `git clean` / `git restore`；未经授权的 `checkout` / `rebase` / `merge` / `stash`；任何 `commit` / `push`。
2. 覆盖、移动或删除 R3 已交付安装包（`out/r3DataPathFixArtifacts/**`）与任何既有证据目录；删除 `toonflow/build/desktop/**` 下既有产物。
3. **在 `toonflow` 主工作区执行 `build` / `package`**（Electrobun 会清 `artifactFolder`，R3 已出过事故）；本轮禁止任何 Electrobun/NSIS 构建。
4. 把授权服务明文 HTTP 暴露公网（`EV_LICENSE_HOST=0.0.0.0` 对外）；把 `license.sqlite` 放到公网或网络共享盘。
5. 把管理凭据写入源码、仓库、数据库、安装包、客户端或聊天记录；本轮不生成正式凭据或证书。
6. 修改 U2 / U3 / U4 / R1 / R2 / R3 已验收实现（除负责人按 D-12 / D-16 明确批准的最小改动）。
7. 连接真实用户数据；调用真实模型或真实计费；上传任何素材。
8. 覆盖其他开发者正在修改的文件；清理不是本轮造出来的构建残留（如 `payloadrjvNsV`）。
9. 在未获授权的机器上安装测试包（R3 已记录该环境限制）。
10. 自动启动公网部署、自动签发证书、自动开始 U5-3 之后的步骤（每一步都要负责人放行）。

### 停止条件（遇以下任一 → 立即停止并回报，不改口径硬凑通过）

1. 发现 U1–U4 基线缺失或被改（报告/证据缺文件、证据 manifest 校验不过、U2 服务启动失败、既有测试不再全绿）→ 使用 `EVIDEO_V2_U5_DEPLOYMENT_READINESS_BLOCKED` 或对应 BLOCKED 状态。
2. 没有正式地址 / 证书 / 服务器 → 不进入 U5-3 及之后。
3. 无法证明输出目录为空且属隔离暂存 → 不构建。
4. 发现其他开发者正在修改相关文件 → 记录并避开。
5. 任何步骤需要真实用户数据、真实模型费用或公网明文 HTTP。
6. 构建或安装会覆盖 R3 包或既有证据。
7. 需要改已验收实现但未获批准。
8. 服务在预发出现数据损坏、迁移异常或日志泄露敏感信息。

---

## 13. 本轮只读核对记录

已执行（全部只读）：

- Git：`rev-parse --show-toplevel`、`rev-parse --abbrev-ref HEAD`、`log -1`、`status --porcelain`（计数与分列）、`diff --stat`、`diff --cached`、`stash list`、`worktree list`、`branch -vv --all`、`remote -v`、`check-ignore`（build/sqlite 规则）。
- 文件系统：docs 目录清单与时间、`verification/evidence` 各目录文件数与 manifest 存在性、`toonflow/apps/licenseServer` 全量文件清单、`apps/desktop/src/license` 清单、`toonflow/build/desktop/**` 目录与产物清单、`out/r3DataPathFixArtifacts` 哈希、`build/desktop/nsis/payloadrjvNsV` 残留清单、最新修改文件（并发检查）。
- 源码阅读：`licenseServer/src/{index,config,app,migrate}.ts`、`db/{client,migrate}.ts`、`lib/{tokens,rateLimit,passwords,response,requestAuth}.ts`、`routes/{auth,admin,devices}.ts`、`services/{authorization,admin,auditLog}.ts`、`readme.md`；`desktop/src/license/{licenseConfig,licenseState,licenseGate,licenseOperationPolicy,licenseCredentialStore,licenseProtocol,licenseController}.ts`、`desktop/src/index.ts` 相关段、`desktop/src/productPaths.ts`、`desktop/scripts/{build,packageWindows,releaseIdentity}.ts`、`desktop/installer/installer.nsi`、`electrobun.config.ts`、`packages/assets/productProfile.ts`。
- 台账核对：`docs/eVideoV2U2LicenseServiceImplementationReport.md`、`…U3…Report.md`、`…U4…Report.md`、`docs/eVideoV2ImplementationPlan.md`（第七～九部分）、`docs/eVideoV2ProductStrategyAndRoadmap.md`（第 27–29 章）、R3 两份证据 `report.md` 与 `data/build-and-test-summary.json`、U4 `data/verification-summary.json`、`logs/50-doctor.json`。
- grep：`EV_LICENSE*`、`licenseService.json`、`licenseService`、`8092`、`EV_LICENSE_ADMIN_TOKEN`、`evat_`/`evrt_` 正则、`license` 在 `packages/modelCatalog` 的出现次数（0）。
- 归档只读扫描：`stable-win-x64-eVideoV2.tar.zst`（1,056 个成员）成员名与关键字扫描（`licenseService.json` / `EV_LICENSE_SERVICE_URL` / `LICENSE_RESTRICTED` / `resolveLicenseServiceConfig` 均 false）。
- 工具链：`bun --version`（1.3.13，PATH）、`D:\DevHome\.bun\versions\1.4.4\bun.exe --version`（1.4.4）、`node -v`、`makensis /VERSION`、csc 存在性、electrobun 版本、`node_modules` 存在性。
- 临时文件：仅在 `%TEMP%` 写入 2 段一次性 Bun 脚本用于上述归档扫描（`u5-list-tar.ts`、`u5-list-tar2.ts`、`u5-scan-tar.ts`），未写入仓库。

未执行：未运行任何测试套件；未构建、未打包、未安装、未卸载；未启动授权服务；未访问任何网络；未生成凭据或证书；未改动任何产品/配置/测试/证据文件。

---

## 14. 本轮写入清单与最终状态

本轮写入（仅文档）：

1. 新增 `docs/eVideoV2U5DeploymentReadinessReport.md`（本文件）。
2. 追加 `docs/eVideoV2ImplementationPlan.md` 第 10 章（U5 部署准备状态回写）与顶部状态列表 1 条。
3. 追加 `docs/eVideoV2ProductStrategyAndRoadmap.md` 第 30 章（U5 部署准备状态回写）与顶部 1 段。

未修改：任何产品源码、配置、构建脚本、安装器、数据库、测试、既有证据、安装包；未新建平行总体规划文档。

收尾状态（写完这 3 份文档后复核）：`git status --porcelain` 114 行 = 67 个已跟踪修改（其中 2 个是本轮追加的两份规划文档，原本已在修改集合内）+ 47 个未跟踪条目（较开工时 46 个 +1，即本报告）；HEAD 仍为 `aeab5405adaf485846fe57a980b515734db00d8e`；暂存 0、stash 0；两份规划文档的净变化为纯增（`eVideoV2ImplementationPlan.md` +235 行；`eVideoV2ProductStrategyAndRoadmap.md` 仅追加第 30 章与顶部 1 段）。

最终状态：

```text
EVIDEO_V2_U5_DEPLOYMENT_READINESS_COMPLETE_PENDING_OWNER_DECISIONS
```

下一步由负责人审阅本报告并答复 §10 的决策事项（至少 D-01…D-09、D-12），确认后再进入 U5-1 / U5-2。本轮不自动启动正式部署、不生成凭据、不构建安装包、不执行公网部署、不连接真实数据、不 commit/push。

---

## 15. U5-2 工程缺口关闭回写（2026-12-23）

任务：`EVIDEO-V2-U5-2-ENGINEERING-GAP-CLOSURE`

最终状态：`EVIDEO_V2_U5_2_ENGINEERING_GAP_CLOSURE_COMPLETE_PENDING_OWNER_ACCEPTANCE`

本节只追加 U5-2 实施结果，不改写 §1–§14 的历史调查结论。

### 15.1 决策落实

| 决策 | 本轮结果 |
| --- | --- |
| D-01 `need_resource` | 正式主机仍未落实；不部署、不自行选择服务器 |
| D-08 `vm` | 记录后续采用持久化 Windows x64 VM；本轮未启动 VM、未做异机验收 |
| D-09 `2.0.0_unsigned` | 正式目标仍为 2.0.0、暂不签名；隔离机制包 NotSigned 且非交付物 |
| D-10 `approve` | 发布策略只认包内配置并忽略运行时授权地址环境变量；开发策略保留注入 |
| D-11 `retain` | 记录卸载保留 `%LOCALAPPDATA%\eVideoV2` 授权凭据；本轮未改卸载器或重做卸载验收 |
| D-12 `approve` | 已实现配置生成、Electrobun 注入、严格校验与最终 NSIS 包断言 |
| D-13 `conditional` | 只回归既有受限白名单，无扩大、无状态机/分类变更 |
| D-16A `reject` | 未改 `trust proxy`；只补反代限流模板与不信任转发头的测试 |
| D-16B `approve` | 数据库高版本在迁移/写入前拒绝启动 |
| D-17 `combined` | 仅记录 R4/R5/R6 后续与 U5 合并门禁；三者仍未实施、未验收 |
| D-18 `approve` | 真实模型付费调用仍独立审批；本轮无真实调用 |

### 15.2 已关闭工程缺口

1. **配置策略（WP1）**：`toonflow/packages/assets/licenseServiceConfig.ts` 提供严格字段集合、schemaVersion、目标环境、HTTPS/非保留域名与秘密字段校验；Desktop 发布策略由编译期冻结，运行时 `EV_LICENSE_SERVICE_URL` / `EV_LICENSE_VERIFY_INTERVAL_SECONDS` 不能覆盖；未配置/非法保持 `SERVICE_NOT_CONFIGURED` 受限状态。开发策略继续允许回环注入。
2. **构建注入（WP2）**：模板 `apps/desktop/resources/licenseService.template.json` 不含地址/秘密；`build.ts` 对发布构建强制要求 `--license-environment` 与 `--license-service-url`（如 `bun apps/desktop/scripts/build.ts package --profile v2 --license-environment production --license-service-url https://<经确认的正式地址>`，且只能在隔离暂存工程执行）；`electrobun.config.ts` 只向发布构建白名单注入 `resources/licenseService.json`。构建后读取实际 `Resources/<hash>.tar.zst`，NSIS 后从最终安装包提取内嵌 `installerPayload.tar`，断言唯一正确成员、URL/环境一致、无秘密、无 License Server 代码或 SQLite。
3. **反代边界（WP3）**：`trust proxy` 保持未设置，登录限流仍用 Express 的 socket 对端且默认 120 次/600 秒；客户端改 `X-Forwarded-For` 不能重置桶。`apps/licenseServer/deploy/nginxRateLimit.txt` 按 `$binary_remote_addr` 覆盖 `/api/license/auth/login`；未在真实反向代理验证。
4. **Windows ACL（WP4）**：数据目录由 `icacls` 收紧为服务进程账号、SYSTEM、Administrators 完全控制；移除继承与常见宽泛主体，既有 SQLite/WAL/SHM 重置为受保护继承。ACL 失败拒绝启动。无文件日志目录；验证脚本 `verification/checkLicenseDataAcl.ts`。
5. **高版本迁移保护（WP5）**：既有库先用只读连接预检，在任何 `PRAGMA journal_mode`、建表或 migration 前读取 `licenseSchemaMigration` 最高版本；高于代码支持版本抛 `LICENSE_DATABASE_VERSION_TOO_NEW`，不降级、不改主库/WAL 字节或关键表；启动/迁移 CLI 退出 1 并输出脱敏诊断。
6. **D-13 白名单回归（WP6）**：未改 U3/U4 白名单。受限时本地作品只读可用；项目/素材写入、媒体生成、FFmpeg、渲染、Creative Plan、Agent/MCP/A2A 全部 403 且无副作用；设置偏好保存可用。U3 较宽松条目仍被 U4 Local Server 独立拒绝。

### 15.3 验证与隔离打包

- 新增 24 项自动化验证全部通过：构建配置 9、迁移保护 6、反代边界 3、Windows ACL 3、受限白名单 3。
- 既有回归全部通过：U2 23 + 17 步冒烟、U3 38、U4 28、R2 11、其他 Bun 验证 109、Node 策略 13。
- 隔离打包仅在 `out/u5-2MechanismBuild/run-20261223-093849/workspace/toonflow` 新暂存工程执行，使用 Bun 1.4.4 / Electrobun 2.0.5 / NSIS v3.13、离线缓存和 `isolated` 测试地址 `https://license.u5-2.invalid`。未在主工作区运行 Electrobun，未移动/覆盖 R3 安装包。
- 最终 NSIS 机制包：该暂存工程 `build/desktop/products/v2/artifacts/eVideo-V2-Setup-2.0.0-Offline.exe`，445,594,713 字节，SHA-256 `9acc04358f2612d52ba485b270b1bbacf9b00d2edb67fe4e0d311ac53198a655`，NotSigned，未安装、不可作为正式交付包。
- 最终包断言实际通过：`eVideoV2/Resources/app/resources/licenseService.json`，134 字节，`environment=isolated`，URL 与输入一致；无服务端目录或 SQLite 文件。
- R3 V1/V2 已接受安装包哈希复核仍为 `73ad915a94e7579bde574c3e26a2118085a927573b9a15b899c02e9f4f2cabbf` / `613917bd3ff4a7c3d76f30c4a89a250b3223bc0bb9236d0d8049e944ae1642f3`。
- 证据目录：`verification/evidence/v2-u5-2-engineering-gap-closure-20261223/`；manifest/seal/verify-manifest 结果见该目录。

### 15.4 仍然阻断正式部署

- D-01 主机/OS/服务账号/目录/端口等资源仍为 `need_resource`；D-02 正式域名、D-03 TLS 与续期、D-04 进程守护、D-05 管理凭据、D-06 备份恢复、D-07 正式/测试隔离均未落实。
- 未执行正式服务器 ACL/反代验证、未部署、未生成正式凭据、未做真实 UI/安装包/持久化 VM 异机验收。
- 本轮机制包使用 `isolated` 地址，正式发布必须另行提供经确认的 `production` HTTPS 地址并重建。

### 15.5 门禁判断

- U5-2 工程工作完成，等待负责人验收；**不等于 U5 验收完成或正式部署完成**。
- 已满足进入 U5-3 的工程前置条件；U5-3 仍需负责人确认 D-01 至 D-07 等资源，不自动启动。
- 未影响 R1–R3 冻结实现、V1 代码/发布物、R3 安装包/证据、U2 Token 生命周期、U3 状态机、U4 白名单、R2 闸门；R4/R5/R6 仍未完成。

```text
EVIDEO_V2_U5_2_ENGINEERING_GAP_CLOSURE_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

---

## 16. U5-L1 内部测试授权准备回写（2026-12-23）

任务：`EVIDEO-V2-U5-L1-INTERNAL-LICENSE-TEST-READINESS`

最终状态：`EVIDEO_V2_U5_L1_INTERNAL_TEST_LICENSE_READINESS_COMPLETE_PENDING_OWNER_ACCEPTANCE`

本节只追加 U5-L1 实施结果，不改写 §1–§15 历史调查结论。操作与验收清单见 `docs/eVideoV2U5L1InternalTestLicenseOperations.md`。

### 16.1 本轮基线与范围

- 开始前重新采集：分支 `V1.0.0.0_dev`、HEAD `aeab5405adaf485846fe57a980b515734db00d8e`、upstream `origin/V1.0.0.0_dev`（ahead 9）；无暂存、无 stash、无 merge/rebase/cherry-pick 状态；工作区已有 U2–U5 未提交/未跟踪成果，本轮仅增量修改相关文件，不覆盖其他开发者成果。
- 工具链：锁定 Bun 1.4.4（`D:\DevHome\.bun\versions\1.4.4\bun.exe`）；默认 PATH 的 Bun 为 1.3.13，不能作为本仓库验证运行时。Node v24.19.0、Git 2.34.1、OpenSSL、7-Zip、NSIS 存在；nginx/Caddy 不在当前开发机 PATH 或常见路径中。
- 本轮未实际执行主机部署、证书安装、防火墙修改、LAN 端口开放、长期测试服务启动、真实管理员凭据创建、最终测试安装包构建或真实异机连接；未触发真实模型调用，未连接正式用户数据，未 commit/push。

### 16.2 U5-L 与 U5-P 路线收口

| 路线 | 定义 | 当前状态 |
| --- | --- | --- |
| U5-L1 | 本地授权服务闭环准备及验收 | 本轮工程准备完成，等待负责人验收 |
| U5-L2 | 负责人本机 Desktop 人工验收 | 未执行；需负责人接受 U5-L1 并提供本机测试数据目录/运行时管理员凭据 |
| U5-L3 | 公司局域网测试服务部署及连接验收 | 未执行；需负责人确认 LAN IP、CIDR、Profile、端口、证书、nginx 与防火墙执行批准 |
| U5-L4 | 内部测试包构建、安装及交付 | 未执行；依赖 U5-L2/U5-L3 通过及最终确认的 LAN HTTPS 地址 |
| U5-L5 | 内部测试反馈收口 | 未开始 |
| U5-P1 | 正式部署资源准备 | 独立延后；不阻塞 U5-L |
| U5-P2 | 正式预发部署及服务验收 | 独立延后；不阻塞 U5-L |
| U5-P3 | 正式安装包及异机验收 | 独立延后；不阻塞 U5-L |

负责人已确认：内部测试 License Server 运行在负责人自己的 Windows 开发电脑；测试人员与负责人位于同一公司局域网，通过负责人电脑 LAN IP + HTTPS 端口连接；测试服务与正式授权服务完全隔离；测试账号由管理员创建；每账号最多 2 台设备；不开放自主注册；固定到期日由管理员手动延期；不提供离线宽限期；断网或服务不可用时客户端受限。U5-L 不依赖正式服务器/域名/凭据，U5-P 不阻塞 U5-L；内部测试环境不能升级或伪装成正式生产环境，内部测试通过不代表正式生产部署通过。U5-2 证据与已接受成果保持不变。

### 16.3 本轮工程落实

1. **WP1 路线与文档**：更新 `docs/eVideoV2ImplementationPlan.md` 第十二部分、`docs/eVideoV2ProductStrategyAndRoadmap.md` 第 32 章、本报告第 16 章；新增一份 `docs/eVideoV2U5L1InternalTestLicenseOperations.md`（部署操作 + 可执行验收清单），未建立平行总体规划。
2. **WP2 独立测试 License Server**：
   - `toonflow/apps/licenseServer/src/config.ts` 新增可选 `EV_LICENSE_ENVIRONMENT`（`production|internal-test`，默认 `production`）。`internal-test` 强制 `EV_LICENSE_HOST=127.0.0.1`、`EV_LICENSE_PORT=8092`；`EV_LICENSE_DATA_DIR` 必填、绝对路径、仓库外、且不在 `%LOCALAPPDATA%\eVideoV2` 或 `%LOCALAPPDATA%\eVideo` 内；管理员凭据仍必填且至少 32 字符。默认/生产行为不变。
   - `src/index.ts` 与 `src/migrate.ts` 使用显式数据目录解析；启动日志只打印环境/地址/数据目录，不打印凭据。
   - 新增 `toonflow/apps/licenseServer/deploy/internal-test/Manage-InternalTestLicenseServer.ps1`：Start/Stop/Restart/Status/Health；核对锁定 Bun 版本、隐藏输入管理员凭据（或读取当前进程环境）、启动前 migration、验证 8092 未被占用、PID 身份与启动时间校验、回环健康与仅 `127.0.0.1` 监听检查；PID/日志不保存管理员凭据；不自动删除测试数据。
3. **WP3 局域网 HTTPS 反代**：将 `toonflow/apps/licenseServer/deploy/nginxRateLimit.txt` 更新为 U5-L1 严格模板。只监听 `<OWNER_LAN_IP>:<HTTPS_PORT> ssl`；仅代理 `/api/license/auth/login`(POST)、`/api/license/auth/verify`(GET)、`/api/license/auth/refresh`(POST)、`/api/license/auth/logout`(POST)、`/api/license/devices`(GET)、`/api/license/devices/revoke`(POST)；默认 `location /` 返回 404；不代理 `/api/license/admin` 与 `/api/license/health`；按 `$binary_remote_addr` 限流并限制并发；不配置 `real_ip_header`，清空 `X-Forwarded-For`/`X-Real-IP`/`Forwarded`；Express `trust proxy` 保持未设置，U2 应用层登录限流保持默认 120 次/600 秒。
   - 说明：U5-2 原模板宽泛代理 `/api/license/`，不满足 U5-L1 管理 API 不暴露要求；本轮以严格模板取代，U5-2 证据目录保持原样作为历史记录，不声称原模板已做真实反代验收。
4. **WP4 HTTPS 证书**：优先公司内部 CA（SAN 含 LAN IP、公司受控信任、私钥仅在负责人主机）；备用独立测试 CA（根证书安全分发并显式信任、客户端不跳过校验）。新增 `Test-InternalTestCertificate.ps1`（SAN、有效期、EKU、私钥 ACL、证书/私钥匹配、链信任）与 `Test-InternalTestTlsEndpoint.ps1`（系统默认 TLS 校验）。本轮未生成证书/私钥、未修改客户端 TLS 策略、未安装根证书。
5. **WP5 Windows 防火墙**：新增 `Add/Get/Remove-InternalTestFirewallRule.ps1` 与 `InternalTestFirewallCommon.ps1`。固定规则名 `eVideo V2 Internal Test License HTTPS` / 组 `eVideo V2 Internal Test`；只允许指定 RFC1918 LAN IP + 指定 HTTPS 端口 + RFC1918 `/24`–`/32` 测试网段 + 仅 Domain/Private Profile；拒绝 8092、Public/Any、宽网段；禁止边缘遍历；已存在同名规则不覆盖；检查脚本只读；撤销前验证全部属性并按唯一 `Name` 删除，不删除其他规则；支持 `-WhatIf`/高影响确认。本轮未在真实主机执行。
6. **WP6 内部测试配置与构建准备**：`licenseServiceConfig.ts` 新增 `internal-test` 环境；只接受 RFC1918 LAN IPv4 字面量、显式 1024–65535 端口（不得 8092）、根路径、HTTPS、无凭据/查询串/片段；拒绝 `localhost`/回环/公网/测试域名。新增 `licenseService.internal-test.template.json`（空地址、无秘密）。发布策略仍只认包内配置并忽略运行时 `EV_LICENSE_SERVICE_URL` 等环境变量。`licenseServiceDistributionLabel` 为 `internal-test` 生成 `V2.0.0 Internal Test Build`，`packageWindows.ts` 仅在该环境把 `distributionLabel` 与 `licenseEnvironment=internal-test` 写入构建记录；正式/隔离环境不加该标识。版本保持 `2.0.0`，未修改正式发布策略，未构建最终测试包。
7. **WP7 验收清单**：操作文档第 9 节覆盖授权业务 16 项、客户端 13 项、局域网 10 项、安装包 8 项，全部标记“未执行”，不得预勾选。

### 16.4 验证与证据

- 新增 `verification/licenseInternalTestReadiness.test.ts`；更新 `verification/licenseReverseProxyBoundary.test.ts` 模板断言。自动化覆盖：internal-test 配置/数据目录约束、Desktop 校验与发布策略、构建标识、反代六路由与 U2 实际路由对应、管理 API/health 不暴露、PowerShell 语法解析、防火墙/证书脚本静态安全边界、模板无秘密与文档收口。
- 回归 U2 License Server、U3 Desktop 配置、U5-2 构建配置/反代/ACL/迁移安全等验证，并运行 typecheck。详细结果以 `verification/evidence/v2-u5-l1-internal-license-test-readiness-20261223/data/test-summary.json` 与 `logs/` 为准。
- 既有 U2–U5-2 证据目录通过只读 manifest 校验；R3 受保护安装包 SHA-256 与历史一致（如实际存在则复核记录，未修改）。
- 本轮证据目录：`verification/evidence/v2-u5-l1-internal-license-test-readiness-20261223/`，生成 `evidence-manifest.json`（seal）并执行 `verify-manifest`。

### 16.5 未执行的真实部署操作

- 未在负责人真实开发电脑创建长期测试数据目录或 SQLite；未生成/保存真实管理员凭据；未启动长期 internal-test 服务。
- 未在真实主机安装 nginx、生成/替换反代配置或执行 `nginx -t`；未在真实 LAN 地址监听 8443。
- 未向公司 CA 申请证书、未生成独立测试 CA、未安装证书或根证书、未验证真实 TLS 握手。
- 未执行 Windows 防火墙创建/修改/删除，未开放 LAN 端口。
- 未构建/安装/分发最终测试包，未执行 U5-L2/U5-L3/U5-L4/U5-L5，未连接真实测试人员电脑。
- 未修改正式生产部署资源、正式域名、正式凭据或正式发布策略；未 commit/push。

### 16.6 负责人后续必须提供的实际参数

1. 负责人电脑最终 LAN IPv4、允许访问的测试网段 CIDR（RFC1918 `/24`–`/32`）、Windows 网络 Profile（仅 Domain/Private）、LAN HTTPS 端口（建议 8443，不得 8092）。
2. 证书模式：公司内部 CA 是否可用；证书链、私钥、根证书（独立测试 CA 时）路径与受控分发方式。
3. nginx 安装来源/可执行文件路径与配置目录（当前未安装）。
4. 仓库外测试数据目录绝对路径；运行时管理员凭据（至少 32 字符，仅安全输入）。
5. U5-L3 防火墙真实执行批准；U5-L2 人工验收安排；U5-L4 最终确认的 `https://<LAN-IP>:<HTTPS端口>` 与构建批准。

### 16.7 内部测试与正式生产隔离方式

- 环境标识：`EV_LICENSE_ENVIRONMENT=internal-test`（License Server）与包内 `environment=internal-test`（Desktop）。
- 数据隔离：独立测试数据目录/SQLite、独立测试管理员凭据；不复用生产数据库、正式管理员凭据、用户项目数据或 eVideo 用户数据目录。
- 网络隔离：License Server 只监听 `127.0.0.1:8092`；测试反代只绑定负责人 LAN IP 的 HTTPS 端口；只代理六个客户端 API；管理 API 只在回环；防火墙只允许指定测试网段到指定 HTTPS 端口。
- 包隔离：`internal-test` 配置/构建标识与正式 `production`、机制验证 `isolated` 分离；发布策略忽略运行时授权地址覆盖；安装包不含 License Server 源码、SQLite、私钥或管理员凭据。
- 流程隔离：内部测试路线 U5-L 与正式部署路线 U5-P 分离；内部测试环境不得升级/伪装为正式生产环境；U5-L 通过不代表 U5-P 通过。

### 16.8 最终十问

1. **本地测试 License Server 工程准备是否完成？** 是。已实现 `internal-test` 显式配置、回环/端口/独立数据目录强制约束、生命周期脚本、健康/监听检查与静态/自动化验证；未创建真实长期测试数据或凭据。
2. **局域网 HTTPS 代理方案是否具备实施条件？** 模板与静态边界已具备实施条件：指定 LAN IP 绑定、六路由方法白名单、默认 404、真实 TCP 对端限流、转发头清理。当前开发机未安装 nginx，且未在真实主机/证书/网络下验证；需负责人确认 nginx 与 LAN/证书参数后进入 U5-L3。
3. **管理 API 是否能够确保只在本机访问？** 设计上可以：License Server 只监听 `127.0.0.1:8092`；U2 管理路由仍要求管理员 Bearer；U5-L1 反代模板无 `/api/license/admin` location，默认 404。静态测试已覆盖；真实 LAN 验证仍属 U5-L3 未执行项。
4. **Windows 防火墙脚本是否具备安全执行和撤销能力？** 脚本具备：固定名称/组、窄 CIDR/私网/Profile 校验、不开放 8092、不覆盖同名规则、只读检查、撤销前全属性匹配、按唯一 Name 删除、不触碰其他规则、支持 `-WhatIf`。本轮仅语法与静态检查，未在真实主机执行。
5. **测试人员安装包配置机制是否准备完成？** 是。`internal-test` 环境严格校验 RFC1918 LAN IP + 显式 HTTPS 端口，拒绝回环/公网/域名/8092/路径/秘密；发布策略忽略运行时覆盖；构建记录标识 `V2.0.0 Internal Test Build`；版本保持 2.0.0。未生成最终测试安装包。
6. **是否影响 U2–U4 或 R2 安全边界？** 否。未改 U2 API/Token 生命周期、U3 状态机、U4 白名单、Express `trust proxy`、应用层登录限流、R2 闸门或正式发布策略；U2 仅新增可选环境约束，默认行为保持不变。
7. **还需要负责人提供哪些实际参数？** 见 16.6：LAN IP、测试 CIDR、Profile、HTTPS 端口、证书模式/路径/分发、nginx 路径、仓库外数据目录、运行时管理员凭据、防火墙执行批准、U5-L2 安排与最终包 URL。
8. **是否可以进入 U5-L2 本机人工验收？** 工程前置条件已具备；需负责人先验收 U5-L1 并提供本机测试数据目录与运行时管理员凭据后进入，本轮不自动启动 U5-L2。
9. **是否可以进入 U5-L3 真实局域网部署？** 尚未具备真实执行条件；需负责人确认 LAN/CIDR/Profile/端口、证书/私钥、nginx 安装、数据目录与防火墙批准，并在 U5-L2 后按批准步骤执行。本轮不自动启动 U5-L3。
10. **哪些事项仍属正式生产部署 P 路线？** U5-P1 正式部署资源（服务器、域名、正式 TLS、运行守护、正式凭据、备份恢复等）、U5-P2 正式预发部署及服务验收、U5-P3 正式安装包及异机验收；均独立延后，不阻塞 U5-L，也不因本轮完成而推进。

```text
EVIDEO_V2_U5_L1_INTERNAL_TEST_LICENSE_READINESS_COMPLETE_PENDING_OWNER_ACCEPTANCE
```
