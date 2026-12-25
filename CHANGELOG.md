# CHANGELOG

本文件记录**产品**的版本变更，以及影响交付基线的仓库治理变更。格式参照 Keep a Changelog；日期为 Asia/Shanghai。
产品版本由 `toonflow/electrobun.config.ts` 与冻结的 Windows 发布身份单点驱动，本轮未修改版本号。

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