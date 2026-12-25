# verification/evidence 证据索引

本目录保存 eVideo 各轮验收的**脱敏证据**。规则见 [../README.md](../README.md) 与 [../AGENTS.md](../AGENTS.md)：
证据目录**只增不改**；每个带 `evidence-manifest.json` 的目录可用 `bun verification/evideoVerify.ts verify-manifest --dir <目录>` 复核缺失/篡改/多余文件。

- 目录总数：47｜带 `evidence-manifest.json`：42｜无 manifest 的历史目录：5（`creative-agent-acceptance-20261216`、`v2-r2-controlled-model-safety-20261218`、`wp05-kling45-20261217`、`wp05-real-media-acceptance-20261217`、`wp06-prompt-skill-20261217`）。
- 2026-12-25 复核：既有 41 个带 manifest 的目录逐个 `verify-manifest`，40 个 `ok=true`；唯一例外是历史目录 `wp07-verifiable-tools-20261217`（manifest 报 `extra: ["01-prepared-desktop-home.png"]`，2026-12-24 盘点已记录，属历史异常）。
- 2026-12-25 新增 `v2-license-tls-trust-20261225`（测试反馈 FB-01：授权 HTTPS 证书信任修复），`verify-manifest` → `ok=true`（13/13）。
- 证据以文本/JSON/脚本入库；截图（`*.png`/`*.jpg`）与 `*.log` 按 `.gitignore` 不入 Git，但仍在本地磁盘并计入 manifest 摘要。
- 当前交付报告：[v2-final-test-build-20261225/report.md](v2-final-test-build-20261225/report.md)。

| 证据目录 | 主题 | 文件数 | manifest |
| --- | --- | --- | --- |
| `a2-creative-plan-v2-ui-20261217` | A2 创作计划 v2 界面冒烟验收 | 32 | 有 |
| `creative-agent-acceptance-20261216` | 创作 Agent 验收（V2 早期） | 18 | 无 |
| `editing-c2-20261217` | C2 剪辑最小链路实施 | 3 | 有 |
| `editing-c3-20261217` | C3 剪辑实施与验收（预览/导出/恢复） | 37 | 有 |
| `m0-migration-fix-20261218` | M0 项目迁移恢复最小修复 | 36 | 有 |
| `phase2-e2e-20261217` | Phase 2 端到端验收 | 70 | 有 |
| `v2-final-test-build-20261225` | **V2.0.0 最终测试安装包交付**（当前交付报告） | 149 | 有 |
| `v2-license-tls-trust-20261225` | 测试反馈 FB-01：授权 HTTPS 证书信任修复（系统根证书存储并入 `tls.ca` + `CERTIFICATE_UNTRUSTED`） | 14 | 有 |
| `v2-m1-real-llm-creative-agent-20261223` | M1 真实 LLM 创作 Agent | 15 | 有 |
| `v2-m2-plan-card-productization-20261223` | M2 创作计划卡产品化 | 16 | 有 |
| `v2-m3-project-content-workspace-20261223` | M3 项目内容视图与主画布 | 11 | 有 |
| `v2-m5-defect-closure-20261223` | M5 验收缺陷修复 D-01～D-07 | 38 | 有 |
| `v2-m5-final-retest-10-7-20261224` | M5 第二轮定向复测（10-7） | 42 | 有 |
| `v2-m5-product-maturity-20261223` | M5 产品成熟度（首次进入/成片状态/恢复 UX） | 23 | 有 |
| `v2-m5-real-desktop-acceptance-20261223` | M5 真实桌面验收 | 57 | 有 |
| `v2-m5-real-desktop-retest-20261223` | M5 真实桌面复测 | 20 | 有 |
| `v2-m5-tour-resume-20261223` | M5 导览异常中断恢复 | 11 | 有 |
| `v2-modelcatalog-acl-default-root-fix-20261223` | 模型目录 ACL 默认根修复 | 9 | 有 |
| `v2-r2-controlled-model-safety-20261218` | R2 受控模型安全定向修复 | 29 | 无 |
| `v2-r3-data-path-fix-20261221` | R3 数据路径修复验收 | 48 | 有 |
| `v2-r3-minimal-isolation-20261221` | R3 最小隔离验证 | 29 | 有 |
| `v2-r3-windows-installation-20261221` | R3 Windows 安装验收（环境阻断） | 10 | 有 |
| `v2-r3-windows-sandbox-acceptance-20261221` | R3 Windows Sandbox 环境预检与阻断 | 14 | 有 |
| `v2-r3-windows-sandbox-run-20261221` | R3 Windows Sandbox 真实验收 | 63 | 有 |
| `v2-r3a-product-identity-20261218` | R3A 产品身份（名称/标识/数据根） | 14 | 有 |
| `v2-r4-clean-windows-20261224` | R4 干净 Windows（Sandbox）真实安装验收 | 161 | 有 |
| `v2-r4-fix-20261225` | R4-05 断网恢复修复 + R4-07 项目创建补验 | 41 | 有 |
| `v2-rr14-real-capability-closure-20261224` | RR-14 真实能力收口 + HappyWan 接入 | 19 | 有 |
| `v2-rr14b-model-config-ui-20261224` | RR14-B 模型配置页面 UI 收口 | 72 | 有 |
| `v2-rr30-32-33-pre-release-closure-20261224` | RR-30/32/33 发布前产品收口 | 37 | 有 |
| `v2-u2-license-service-20261222` | U2 中央授权服务验证 | 24 | 有 |
| `v2-u3-desktop-license-20261222` | U3 Desktop 登录与授权接入验证 | 27 | 有 |
| `v2-u3-desktop-license-acceptance-20261222` | U3 验收收口（第二轮） | 33 | 有 |
| `v2-u4-local-server-license-20261222` | U4 Local Server 独立授权保护 | 33 | 有 |
| `v2-u4-plugin-server-gateway-20261222` | U4 收口 · pluginServer 回环网关安全审查 | 16 | 有 |
| `v2-u5-2-engineering-gap-closure-20261223` | U5-2 工程缺口关闭 | 54 | 有 |
| `v2-u5-l1-internal-license-test-readiness-20261223` | U5-L1 内部测试授权准备 | 28 | 有 |
| `v2-u5-l2-desktop-dev-launch-fix-20261223` | U5-L2 桌面开发启动修复 | 9 | 有 |
| `v2-u5-l2-local-desktop-acceptance-20261223` | U5-L2 本地桌面验收 | 26 | 有 |
| `v2-u5-l3-t0-local-https-20261224` | U5-L3 T0 本机回环 HTTPS 部署预检 | 37 | 有 |
| `v2-u5-l3-t1c-t2-20261224` | U5-L3 T1c/T2 准备与验证 | 51 | 有 |
| `v2-u5-l3-t2-isolated-windows-client-20261224` | U5-L3 T2 隔离 Windows 客户端跨机等效验收 | 49 | 有 |
| `v2-u5-l3a-builtin-https-20261224` | U5-L3A 授权服务内置 HTTPS 实施 | 13 | 有 |
| `wp05-kling45-20261217` | WP05 Kling 4.5 真实媒体验收 | 9 | 无 |
| `wp05-real-media-acceptance-20261217` | WP05 真实媒体验收 | 20 | 无 |
| `wp06-prompt-skill-20261217` | WP06 模型提示词 Skill | 14 | 无 |
| `wp07-verifiable-tools-20261217` | WP07 可复用验证工具 | 10 | 有 |

## 新增证据的步骤

1. 新建 `verification/evidence/<日期-主题>/`，写 `report.md`（日期、环境=开发机/干净机、边界、结论、已知限制、最终状态串）。
2. 放 `data/`、`screenshots/`、`test-results/`、`harness/` 等，脱敏后再入库。
3. `bun verification/evideoVerify.ts seal --dir "verification/evidence/<目录>"` 生成 manifest；再 `verify-manifest` 自检。
4. 在本索引表里加一行（按目录名排序）。
