# eVideo V2.0 · Windows 桌面版

> 本文件是人与 AI 进入本仓库的**统一入口**。先读这里，再读 [PROJECT_STATUS.md](PROJECT_STATUS.md) 与 [AGENTS.md](AGENTS.md)。

## 1. 项目简介

**eVideo** 是一款面向短剧／漫剧创作的**本地优先 AI 视频创作桌面应用**（Windows x64）。产品实现位于 `product/`（2026-12-25 由 `toonflow/` 更名而来，见[目录更名迁移记录](docs/release/eVideoProductDirectoryRenameRecord.md)），在 Toonflow-app 上游的桌面壳、项目、画布与节点能力之上，叠加了 eVideo 自己的产品身份、创作 Agent、创作计划、项目内容视图、剪辑渲染与账号授权体系。

| 维度 | 内容 |
| --- | --- |
| 产品定位 | Windows 桌面端本地创作工作台；项目、素材与模型凭据留在本机，只有账号授权需要联网校验 |
| 核心用户价值 | 用对话把"想做什么"变成可审阅的创作计划，再落到分镜、素材、剪辑与成片状态；创作数据不上云 |
| 当前主要能力（V2.0.0） | 对话式创作 Agent（真实 LLM，Provider 由用户自填）、Creative Plan v2 计划卡、项目内容视图与主画布／故事板／节点工作区、剪辑与渲染（EditPlan / renderJob / FFmpeg）、模型目录与 Provider 配置、账号登录＋设备槽位＋定期在线验证＋断网受限与恢复、首次进入引导与交互式新手导览 |
| 明确不做（本版） | 云生成、共享协作、自动更新、V1 原位升级、费用／额度统计、动态插件市场 |

## 2. 当前项目状态

| 项 | 值 |
| --- | --- |
| 当前产品版本 | **2.0.0**（`product/electrobun.config.ts` + 冻结的 Windows 发布身份） |
| 当前阶段 | 测试人员实际使用与问题收集（Bug 修复、稳定性、局部 UI/UX、版本维护） |
| Git 分支 / 基线标签 | `V1.0.0.0_dev` / 本地 annotated tag **`v2.0.0-test-baseline`**（源码提交 `192379d`，治理文档 `b7463d3`，工程配置 `5af0984`，回填提交为 HEAD；详见 [PROJECT_STATUS.md §1](PROJECT_STATUS.md)） |
| 当前交付安装包 | `out/finalTestBuild/run-20261225-105215/artifacts/v2/eVideo-V2-Setup-2.0.0-Offline.exe`（445,653,046 字节，未签名） |
| 当前交付包 SHA-256 | `cd95b8e3b14fa25031012ccd79f46bedad3a4e98e36101dbc85b9ebed8c4d4c8` |
| 当前交付报告 | [verification/evidence/v2-final-test-build-20261225/report.md](verification/evidence/v2-final-test-build-20261225/report.md) |
| 内测授权服务 | `https://192.168.2.90:8443`（`internal-test`，负责人本机部署，三个内测账号） |
| 已知限制 | 见 [PROJECT_STATUS.md §4](PROJECT_STATUS.md) 与交付报告 §10（最要紧：干净包内"新建项目→保存→重开"尚未用正式账号复验） |
| 后续工作重点 | 测试反馈分级修复 → 稳定性 → 已知限制收口 → V2.1 规划（见 [路线图索引](docs/roadmap/eVideoRoadmapIndex.md)） |

## 3. 技术架构（以当前源码为准）

| 层 | 实现 | 位置 |
| --- | --- | --- |
| 桌面端 | Electrobun 2.0.5 桌面壳 + Bun 1.4.4 主进程 + WebView2 渲染；NSIS 3.13 安装器；原生助手（启动器、文件对话框、运行时下载、模型目录 ACL、WebView2 检查、安装路径检查） | `product/apps/desktop`（`src/`、`native/`、`installer/`、`scripts/`） |
| Web 前端 | Vue 3 + Vite + Pinia + Element Plus / TDesign + Vue Flow + TipTap + Three.js + ECharts | `product/apps/web` |
| 本地服务 | Express on Bun，仅监听 `127.0.0.1`（桌面内 `59595`）；Agent 运行时、项目与素材、媒体任务、渲染、授权网关 | `product/apps/server` |
| 授权服务 | Express + drizzle-orm（SQLite）独立服务，`internal-test` 环境内置 HTTPS；桌面端凭据走 Windows DPAPI，五状态机 + 只读浏览兜底 | `product/apps/licenseServer`、`product/apps/desktop/src/license` |
| AI Provider 接入 | `modelCatalog`（目录模板、协议注册表、受控执行策略、能力声明）；真实协议适配器 `openai-completions` / `openai-responses` / `anthropic-messages`（chat、vision），媒体侧 `kling-video`（image、video）与 HappyWan 视频；`transcription` 仅能力 ID、无适配器 | `product/packages/modelCatalog`、`product/packages/providers`、`product/apps/server/src/utils/ai`、`.../utils/media` |
| 视频处理与渲染 | `@toonflow/ffmpeg` 固定编译器、EditPlan → renderJob 持久化与恢复、预览与导出 | `product/packages/ffmpeg`、`product/apps/server/src/utils/editing` |
| 项目与素材存储 | 项目目录内 `project.json` + 素材文件；模型目录与授权数据各自 SQLite；桌面数据根 `%LOCALAPPDATA%\eVideoV2` | `product/apps/server/src/utils/project`、`product/apps/desktop/src/productPaths.ts` |

工具链锁定：**Bun 1.4.4**（`product/package.json` 的 `packageManager`）、`product/bun.lock`、`product/electrobun.config.ts`。不要在仓库根目录运行旧 Alpha 的 `scripts/build.ps1`。

## 4. 目录导航

| 路径 | 用途 |
| --- | --- |
| `product/` | **产品实现入口**（2026-12-25 由 `toonflow/` 更名）：`apps/{desktop,web,server,licenseServer,mobile,updateServer}`、`packages/*`、`bun.lock`、`electrobun.config.ts` |
| `verification/` | 负责人显式调用的**独立验收区**：验证工具、测试、脱敏证据（见 [verification/README.md](verification/README.md)） |
| `verification/evidence/` | 历次验收证据，逐目录 `evidence-manifest.json` 封存（见 [证据索引](verification/evidence/README.md)） |
| `docs/` | 项目文档，按 product / architecture / development / user / release / roadmap / work-in-progress / archive 分区（见 [docs/README.md](docs/README.md)） |
| `out/` | 构建产物与交付安装包。**不入 Git**；当前交付包与历史构建说明见 [交付制品说明](docs/release/eVideoV2ReleaseReadinessInventory.md) 与 `docs/release/eVideoBaselineArtifactCleanupLog.md` |
| `AGENTS.md` | 本分支的授权边界与 AI 工作约束（必读） |
| `scripts/`、`apps/`、`services/`、`tests/`、`dist/`、`output/`、`artifacts/`、`.playwright-cli/` | **旧 Alpha 遗留**（V0.1.x 的 WinForms 壳与本地 Runtime），不属于 V2 构建，本版不修改 |

## 5. 关键文档索引

| 主题 | 文档 |
| --- | --- |
| 项目状态（先读） | [PROJECT_STATUS.md](PROJECT_STATUS.md) |
| 变更记录 | [CHANGELOG.md](CHANGELOG.md) |
| 目录更名迁移记录（`toonflow/` → `product/`） | [docs/release/eVideoProductDirectoryRenameRecord.md](docs/release/eVideoProductDirectoryRenameRecord.md) |
| 贡献与协作约定 | [CONTRIBUTING.md](CONTRIBUTING.md) |
| 文档总索引 | [docs/README.md](docs/README.md) |
| 产品战略、决策与路线图总纲 | [docs/product/eVideoV2ProductStrategyAndRoadmap.md](docs/product/eVideoV2ProductStrategyAndRoadmap.md) |
| 产品成熟度基线 | [docs/product/eVideoV2ProductMaturityBaseline.md](docs/product/eVideoV2ProductMaturityBaseline.md) |
| 现行架构与安全边界 | [docs/architecture/ARCHITECTURE_AND_SECURITY.md](docs/architecture/ARCHITECTURE_AND_SECURITY.md) |
| 剪辑架构（EditPlan / renderJob） | [docs/architecture/eVideoV2EditingArchitecture.md](docs/architecture/eVideoV2EditingArchitecture.md) |
| 上游基线与排除项 | [docs/architecture/TOONFLOW_WINDOWS_BASELINE.md](docs/architecture/TOONFLOW_WINDOWS_BASELINE.md) |
| 模型接入与配置规范 | [docs/architecture/modelProviderDesign.md](docs/architecture/modelProviderDesign.md)、[docs/architecture/eVideoV2RealModelCapabilityMatrix.md](docs/architecture/eVideoV2RealModelCapabilityMatrix.md) |
| 开发规范 / AI 协作规范 | [docs/development/eVideoAIEngineeringWorkflow.md](docs/development/eVideoAIEngineeringWorkflow.md)、[docs/development/agentDeliveryGuide.md](docs/development/agentDeliveryGuide.md) |
| 用户指南 | [docs/user/eVideoV2UserGuide.md](docs/user/eVideoV2UserGuide.md) |
| 路线图与未实施规划 | [docs/roadmap/eVideoRoadmapIndex.md](docs/roadmap/eVideoRoadmapIndex.md) |
| 正在进行 / 待验收 | [docs/work-in-progress/eVideoV2PostDeliveryWork.md](docs/work-in-progress/eVideoV2PostDeliveryWork.md) |
| 发布与交付 | [docs/release/eVideoV2ReleaseReadinessInventory.md](docs/release/eVideoV2ReleaseReadinessInventory.md)、[docs/release/windowsInstallerBeta.md](docs/release/windowsInstallerBeta.md) |
| 验收证据 | [verification/evidence/README.md](verification/evidence/README.md)、[本次交付报告](verification/evidence/v2-final-test-build-20261225/report.md) |
| 历史文档 | [docs/archive/](docs/archive/)（已完成、被替代或暂停；**不得当作当前有效决策**） |

## 6. AI / Codex 工作指引

1. **开始工作前先读** `README.md`（本文件）。
2. 再读 [PROJECT_STATUS.md](PROJECT_STATUS.md)，确认当前版本、交付包、已知限制与待决事项。
3. 根据任务进入相应文档：产品问题 → `docs/product/`；实现 → `docs/architecture/`；流程与规范 → `docs/development/`；未实施规划 → `docs/roadmap/`；进行中事项 → `docs/work-in-progress/`。
4. **开工前检查 Git 状态和并发修改者**：`git status --short`、`git log --oneline -5`、`git worktree list`；工作区可能有他人（或上一轮）未提交的改动，不得 reset / clean / restore / checkout / rebase / merge。
5. **不得把历史归档文档当成当前有效决策**。`docs/archive/` 下的结论只作溯源；当前依据是 `docs/product/`、`docs/architecture/`、`docs/release/` 与 `PROJECT_STATUS.md`。
6. **不得自行扩大任务范围**：不新增功能、不改版本号、不重建或替换当前安装包、不改正式授权服务与账号、不 push、不引入 A2 代码或动态插件、不调用真实模型做非授权验证。
7. **修改后更新相应文档和变更记录**：代码变更 → `CHANGELOG.md`；状态变更 → `PROJECT_STATUS.md`；新规划 → `docs/roadmap/`；进行中事项 → `docs/work-in-progress/`。
8. **保护用户数据、密钥、证书和正式授权服务**：不提交密码、API Key、Bearer、CA 私钥、授权数据库、用户项目数据与账号交付文档；验证只用隔离数据目录、回环服务与合成输入。

工作方法细则见 [docs/development/eVideoAIEngineeringWorkflow.md](docs/development/eVideoAIEngineeringWorkflow.md)。
