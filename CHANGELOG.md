# CHANGELOG

本文件记录**产品**的版本变更，以及影响交付基线的仓库治理变更。格式参照 Keep a Changelog；日期为 Asia/Shanghai。
产品版本由 `product/electrobun.config.ts` 与冻结的 Windows 发布身份单点驱动，本轮未修改版本号。

---

## 修复 — 2026-12-25（`EVIDEO-V2-LICENSE-TLS-TRUST`，测试反馈 FB-01：登录提示「无法连接授权服务」）

**现象**：测试人员用 `evideo-harbor` 登录 2026-12-25 10:53 构建的 V2.0.0 测试包，界面提示「无法连接授权服务，请检查网络后重试。」。

**根因**：授权服务健康（`https://192.168.2.90:8443/api/license/health` 200）、证书有效（叶证书至 2027-01-07）；授权库只读复核显示该账号 `failedAttempts=0`、`lastLoginAt=0`、无 `auth.login` 审计——**请求从未到达服务端应用层**。桌面运行时（Bun 1.4.4）默认只信任内置 Mozilla 根（118 条）、不读 Windows 根证书存储；内测私有 CA 只有在**进程启动时**带 `NODE_USE_SYSTEM_CA=1` 才被合并（用户级环境变量改完还需注销重登，进程内运行时设置无效）。测试机漏掉或未生效这一步时 TLS 握手失败（`UNABLE_TO_VERIFY_LEAF_SIGNATURE`），旧客户端把它归为 `network` 并显示误导性的「请检查网络」。

**修复**（`product/apps/desktop/src/license/`，不改授权服务、证书、账号、槽位与版本号）：

- 新增 `licenseSystemTrust.ts`：进程内用 `node:tls.getCACertificates("default" | "system")` 把「运行时内置根 + Windows 根证书存储（CurrentUser\Root / LocalMachine\Root）」并入授权请求的 `tls.ca`（`licenseClient.ts`）——不再依赖 `NODE_USE_SYSTEM_CA`，也不用注销重登。只追加受信任根，证书链、有效期与 IP SAN 校验仍强制；不读取、不打包任何证书文件。
- `licenseClient.ts`：TLS 证书校验失败单独归类为 `error.kind="certificate"`（带脱敏 `tlsCode`），不再与「网络不可达」混在一起。
- `licenseProtocol.ts` / `licenseController.ts`：新增受限原因 `CERTIFICATE_UNTRUSTED`（「无法验证授权服务证书，请确认已在本机安装授权服务根证书后重试。」）；登录失败也写一条脱敏日志 `授权登录失败：kind/status/errorCode/tlsCode`。
- 回归：新增 `verification/desktopLicenseTlsTrust.test.ts`（3 pass，回环 HTTPS + 一次性测试 CA）；`desktopLicense.test.ts` 28 pass、`desktopLicenseAcceptance.test.ts` 11 pass、`desktopLicenseGateway.test.ts` 2 pass、授权服务 7 个测试文件 61 pass、`serverLicenseIntegration.test.ts` 1 pass；Desktop / Web typecheck exit 0。证据 `verification/evidence/v2-license-tls-trust-20261225/`。

**未做 / 待负责人决定**：未重建、未替换当前交付安装包（SHA-256 `cd95b8e3…4d4c8` 未变）——已发出的 10:53 包仍要求测试机按用户指南 §1 导入根证书并设置 `NODE_USE_SYSTEM_CA=1` 后注销重登；本修复需负责人批准隔离重建后才会到达测试人员。测试机不可达，「未生效环境变量/未导入根证书」为结合服务端零登录尝试与本机复现的高置信推断。

---

## 仓库治理 — 2026-12-25（`EVIDEO-V2-PRODUCT-DIRECTORY-IDENTITY`，非产品变更）

- **目录更名**：产品工程目录 `toonflow/` → `product/`（2,670 个受跟踪文件全部识别为重命名，逐一内容哈希相同）。根 `.gitignore`（`/product/out/`、`/product/tests/`、`/product/.playwright-cli/`、`/product/apps/server/src/utils/media/**` 例外）与 `.gitattributes`（`/product/** -text`）同步改名。
- **引用更新**：`verification/` 44 个测试/工具与 2 份说明、根 `README.md` / `AGENTS.md` / `CONTRIBUTING.md` / `PROJECT_STATUS.md`、当前有效的 `docs/`、`product/AGENTS.md`、授权服务运维脚本与注释中的目录路径。
- **保留不改**：`@toonflow/*` 包名与 `bun.lock`、`TOONFLOW_*` 环境变量、`x-toonflow-*` 请求头、`toonflowCanvas` 等画布/会话格式字段、浏览器存储键、`toonflow://` 协议、`toonflow-mcp`、上游 MIT 版权与许可声明；用户数据格式、安装身份（`local.evideo.desktop.v2`）、授权协议均未变。
- **未改写历史**：`docs/archive/**`、`verification/evidence/**` 原样保留；6 份含历史记录的当前文档只加"目录更名说明"横幅，不批量替换正文路径。
- **限制**：两个运行中的内测授权服务实例仍以旧路径为工作目录（未停止），磁盘残留空目录 `toonflow\apps\licenseServer`；需负责人用新路径重启后清理。详见 [迁移记录](docs/release/eVideoProductDirectoryRenameRecord.md)。
- 未修改产品行为、版本号、交付安装包与正式授权服务；不影响当前交付包。

---

## [2.0.0] — 2026-12-25 · V2.0.0 内部测试交付版本

**交付物**

| 项 | 值 |
| --- | --- |
| 安装包 | `out/finalTestBuild/run-20261225-105215/artifacts/v2/eVideo-V2-Setup-2.0.0-Offline.exe` |
| 大小 | 445,653,046 字节 |
| SHA-256 | `cd95b8e3b14fa25031012ccd79f46bedad3a4e98e36101dbc85b9ebed8c4d4c8` |
| 版本 | 2.0.0（FileVersion 2.0.0.0）｜未签名（NotSigned）｜`licenseEnvironment=internal-test` |
| 交付报告 | `verification/evidence/v2-final-test-build-20261225/report.md` |

**修复（R4-05 断网恢复）**

- `apps/desktop/src/license/licenseClient.ts`：授权请求加 `Promise.race` 硬截止（即使底层 `fetch` 不结算也能释放串行队列），请求头加 `connection: close` 避免复用切换前的 keep-alive 连接，迟到结果丢弃。
- `apps/desktop/src/license/licenseController.ts`：定期验证定时器移除 `unref()`；`verifyNow()` 单飞合并；失败日志只输出脱敏字段。
- `apps/web/src/stores/license.ts`：监听 WebView `online`，仅在 `RESTRICTED / NETWORK_UNAVAILABLE` 时发起真实验证（不直接放行）；增加 `licenseVerifyPending` 防重复点击。
- 回归测试：`verification/desktopLicenseAcceptance.test.ts` 新增 3 个用例（共 11 pass）；`desktopLicense.test.ts` 28 pass、`desktopLicenseGateway.test.ts` 2 pass；Desktop / Web typecheck 通过。

**验证（R4-07 项目创建补验）**

- 隔离开发构建 + 合成账号：真实 Desktop GUI 新建项目、保存、正常退出、重启重开通过。

**用户可见文案收口（不改功能逻辑）**

- 移除用户界面中的"内测版 / 内测开放 / 内测期间"口径（关于页、模型设置页、首页、欢迎页、计划卡、错误提示、安装器、本地服务提示），保留 Toonflow 版权与许可证声明。
- 默认资料 `packages/assets/defaultUserProfile.json` 去掉真实测试身份，改为"本地用户 / local-user@evideo.local / eVideo / 本地创作者"。
- i18n 字典 `zhCn.json` / `en.json` / `messageSources.json` 仅做 11 组键的外科式改名（键数不变）；3 处断言旧文案的验证同步更新。
- 同步更新 `docs/user/eVideoV2UserGuide.md` §8 安装包信息（大小、SHA-256）与 §10 反馈渠道说明。

**已知限制（发布时状态）**

见 [PROJECT_STATUS.md §3](PROJECT_STATUS.md)。要点：干净包内"新建项目→保存→重开"未用正式账号复验；验证环境为开发机上的 Windows Sandbox；包未签名；反馈渠道待负责人补全；非中/英语言字典旧键残留；`transcription` 无真实适配器。

**未包含（明确不做）**

- 未改授权服务、数据库结构、账号、设备槽位、TLS 与状态放行条件。
- 未重建/替换 R4 包（`out/u5l4FinalBuild/...`，SHA-256 `fff93b7c…d35b6`）。
- 未 commit / 未 push / 未发放（交付时点状态）。

---

## [2.0.0] 建设期里程碑（2026-12-17 → 2026-12-24）

按证据目录日期归纳，详细内容见 `docs/roadmap/eVideoRoadmapIndex.md` 与 `docs/archive/v2/`。

| 日期 | 里程碑 |
| --- | --- |
| 2026-12-17 | Phase 1 / Phase 2 验收；C2 / C3 剪辑（EditPlan、renderJob、FFmpeg）实施与验收；A2 创作计划 v2 UI 冒烟；WP05 / WP06 / WP07 |
| 2026-12-18 | R2 受控模型安全定向修复；M0 项目迁移恢复；R3A 产品身份 |
| 2026-12-21 | R3 数据路径修复（隔离构建 + Windows Sandbox 验收） |
| 2026-12-22 | U2 中央授权服务；U3 Desktop 登录与授权接入；U4 Local Server 授权保护 |
| 2026-12-23 | U5-L1 / U5-L2；产品成熟度 M1–M5；模型目录 ACL 默认根修复 |
| 2026-12-24 | RR-14 真实能力收口与 HappyWan；RR14-B 模型配置 UI；RR-30/32/33 发布前产品收口；R4 干净 Windows 验收；U5-L3 / L3A 内置 HTTPS |
| 2026-12-25 | R4-05 断网恢复修复、R4-07 补验；最终测试安装包 2.0.0 构建与沙箱验证 |

---

## 仓库基线治理 — 2026-12-25（`EVIDEO-V2-PROJECT-BASELINE`，非产品变更）

- **Git 固化**：把 V2.0.0 交付源码、测试、文档与验收证据提交入库（本轮 4 个提交：`192379d` 源码基线、`b7463d3` 文档体系、`5af0984` 工程配置、HEAD 哈希回填），建立本地 annotated tag `v2.0.0-test-baseline`。此前这些成果长期停留在未提交工作区。
- **目录治理**：`docs/` 按 product / architecture / development / user / release / roadmap / work-in-progress / archive 分区；新增根 `README.md`、`PROJECT_STATUS.md`、`CHANGELOG.md`、`CONTRIBUTING.md`、`docs/README.md`、`docs/roadmap/eVideoRoadmapIndex.md`、`docs/work-in-progress/eVideoV2PostDeliveryWork.md`、`docs/development/eVideoAIEngineeringWorkflow.md`、`verification/evidence/README.md`。
- **历史产物清理**：删除 `out/` 下可重新生成的隔离构建工作区副本、工具缓存与旧 Alpha 运行目录（清单见 `docs/release/eVideoBaselineArtifactCleanupLog.md`）；保留当前交付包、上一版 R4 包、全部验收证据与历史安装包。
- **工程配置**：补充 `.gitignore` 的基线保留策略注释与 `.playwright-cli/` 规则；未改动任何构建脚本与产品配置。
- 未修改产品行为、版本号、安装包与正式授权服务。

---

## 后续

Bug 修复、稳定性与 UI/UX 优化按版本在此文件顶部追加；每个条目必须写明证据目录与是否影响当前交付包。
