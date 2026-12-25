# docs 文档索引

> 本文件是 `docs/` 的入口。项目总入口仍是 [../README.md](../README.md)，状态看 [../PROJECT_STATUS.md](../PROJECT_STATUS.md)。

文档按**当前是否有效**分区。`docs/` 根目录不再放散文件。

```text
docs/
├── README.md            本索引
├── product/             当前有效的产品定位、需求、交互规则、产品决策
├── architecture/        当前有效的系统架构、技术选型、模块设计、接口规范
├── development/         开发规范、工程环境、测试说明、协作约定
├── user/                面向实际用户的使用指南
├── release/             版本记录、安装包构建、交付说明、已知限制
├── roadmap/             已确认但尚未实施的未来规划（含总路线图索引）
├── work-in-progress/    正在进行的工作、未完成任务、待验收事项
└── archive/             已完成、被替代、暂停或不再作为当前依据的历史文档
    ├── alpha/           V0.1.x 内测 Alpha 期（WinForms 壳 + 本地 Runtime）
    ├── v1/              V1.0.0 期（Toonflow 接入、模型目录、安装包）与治理审计
    └── v2/              V2.0 各阶段实施/验收报告（M1–M5、U2–U5、R3、RR14…）
```

## product/ — 产品定义与决策

| 文档 | 内容 |
| --- | --- |
| [eVideoV2ProductStrategyAndRoadmap.md](product/eVideoV2ProductStrategyAndRoadmap.md) | **产品战略总纲**：现状审计、Agent/UI/架构评估、竞品研究、Lauren Tan 工程方法研究（§8）、AI 辅助研发体系（§9）、V2.0 功能规划、目标架构、版本路线图（§18）、决策清单（§20）、各阶段状态回写（§26–§43） |
| [eVideoV2ProductMaturityBaseline.md](product/eVideoV2ProductMaturityBaseline.md) | 产品成熟度基线：六大创作领域实际状态、端到端链路判定、问题清单、M0–M3 回写 |
| [eVideoUIDesignGuidelines.md](product/eVideoUIDesignGuidelines.md) | UI 设计规范 |
| [productFlowAudit.md](product/productFlowAudit.md) | 现行业务流程与体验审查（从打开项目到交接重开、导航与配置范围、待完善清单） |
| [competitorWalkthrough.md](product/competitorWalkthrough.md) | 竞品走查（第一方观察，不构成能力承诺） |

## architecture/ — 架构与技术规范

| 文档 | 内容 |
| --- | --- |
| [ARCHITECTURE_AND_SECURITY.md](architecture/ARCHITECTURE_AND_SECURITY.md) | 架构与安全边界总览 |
| [eVideoV2EditingArchitecture.md](architecture/eVideoV2EditingArchitecture.md) | 剪辑架构：EditPlan、renderJob、FFmpeg 固定编译器、预览/导出/恢复、C2/C3 实施与 M0 迁移 |
| [TOONFLOW_WINDOWS_BASELINE.md](architecture/TOONFLOW_WINDOWS_BASELINE.md) | 上游 Toonflow 基线、源码版本、来源与排除项 |
| [TECHNICAL_CHOICE_A.md](architecture/TECHNICAL_CHOICE_A.md) | 技术选型记录 A |
| [modelProviderDesign.md](architecture/modelProviderDesign.md) | 模型 Provider 接入与配置规范 |
| [eVideoV2RealModelCapabilityMatrix.md](architecture/eVideoV2RealModelCapabilityMatrix.md) | 真实模型能力矩阵（协议适配器覆盖面、能力声明与实测边界） |

## development/ — 开发规范与工程环境

| 文档 | 内容 |
| --- | --- |
| [eVideoAIEngineeringWorkflow.md](development/eVideoAIEngineeringWorkflow.md) | **eVideo AI 协作规范**：Agent 角色、任务流程、并行规则、上下文管理、质量闭环、负责人决策权，以及 Lauren Tan 调研方法的本项目适用性评估表 |
| [agentDeliveryGuide.md](development/agentDeliveryGuide.md) | 开发工作单（Windows 内测 UI 任务的执行单） |

工程环境、构建与测试命令另见根目录 [CONTRIBUTING.md](../CONTRIBUTING.md) 与 [verification/README.md](../verification/README.md)。

## user/ — 用户指南

| 文档 | 内容 |
| --- | --- |
| [eVideoV2UserGuide.md](user/eVideoV2UserGuide.md) | 测试人员使用指南：安装与首次登录、账号与设备数量限制、Provider/API Key/模型配置、联网验证与断网受限、本地存储位置、卸载与数据保留、版本与哈希、反馈渠道 |

## release/ — 发布与交付

| 文档 | 内容 |
| --- | --- |
| [eVideoV2ReleaseReadinessInventory.md](release/eVideoV2ReleaseReadinessInventory.md) | **V2.0 受控内测发布准备总盘点**：`OD-01`–`OD-05` 决策、统一缺口清单、依赖关系、尚待负责人决策事项（§12.2） |
| [windowsInstallerBeta.md](release/windowsInstallerBeta.md) | Windows 在线/离线安装器、固定下载白名单与一键打包（源码实现说明） |
| [windowsEnvironment.md](release/windowsEnvironment.md) | 新机运行环境准备步骤 |
| [eVideoBaselineArtifactCleanupLog.md](release/eVideoBaselineArtifactCleanupLog.md) | 2026-12-25 基线治理的历史构建产物清理记录（路径、大小、判定依据） |
| [eVideoProductDirectoryRenameRecord.md](release/eVideoProductDirectoryRenameRecord.md) | 2026-12-25 产品工程目录更名 `toonflow/` → `product/` 的迁移记录（原目录与新目录、原因、修改范围、保留的兼容性标识、验证结果、未处理的历史引用） |

版本变更见 [../CHANGELOG.md](../CHANGELOG.md)；交付包与 SHA-256 见 [../PROJECT_STATUS.md](../PROJECT_STATUS.md)。

## roadmap/ — 已确认但尚未实施的规划

| 文档 | 内容 |
| --- | --- |
| [eVideoRoadmapIndex.md](roadmap/eVideoRoadmapIndex.md) | **统一路线图索引**：V2 产品成熟度 M0–M5、U1–U5、R/RR 系列、C1–C3、A1/A2、WP05–07、L 系列等计划的原始位置、目标、状态、未完成内容与依赖 |
| [eVideoV2ImplementationPlan.md](roadmap/eVideoV2ImplementationPlan.md) | V2.0 实施计划与整体整合评估（含各阶段实施记录与状态回写） |
| [futureFeatureBacklog.md](roadmap/futureFeatureBacklog.md) | 下一阶段功能清单与交互设计索引（15 张画板；仅设计稿，未排期） |
| [uiIterationPlan.md](roadmap/uiIterationPlan.md) | UI 迭代评估 |
| [modelCatalogA2ExecutionPlan.md](roadmap/modelCatalogA2ExecutionPlan.md) | 模型目录 A2 执行计划（本分支明确不引入 A2 代码） |

## work-in-progress/ — 进行中与待验收

| 文档 | 内容 |
| --- | --- |
| [eVideoV2PostDeliveryWork.md](work-in-progress/eVideoV2PostDeliveryWork.md) | 交付后当前进行中的事项、待验收项、待负责人决策项 |

## archive/ — 历史文档（**不得当作当前有效决策**）

归档保留原文、原始标题与日期，只做位置迁移。按时期分三个子目录：

- [archive/alpha/](archive/alpha/)（49 份）：V0.1.x Alpha 期的交付记录、走查、模型目录（A1）审计与验收、真实模型/真实对话验收、WP05–WP07 报告，以及 `cameraDeskDesign/`、`shotDeskDesign/`、`manualSamples/` 原型资料。
- [archive/v1/](archive/v1/)（12 份 + 子目录）：V1.0.0 构建、冻结审计、新机验收、视觉一致性、模型目录 ACL 修复等报告；`eVideoDocumentationGovernanceAudit.md`、`eVideoRepositoryArchitectureAudit.md` 两份治理审计；`design/`（模型目录设计稿）、`evidence/`（V1 期开发机证据）、`releases/`（v1.0.0 发行说明）。
- [archive/v2/](archive/v2/)（19 份）：V2.0 各阶段实施与验收报告 —— M1–M5、U2–U5（含 L1/L2）、A2 UI 冒烟、模型目录 ACL 默认根修复、R3 数据路径根因调查。

> **链接说明**：归档文档按原位置书写相对链接。本次目录治理只迁移位置、不改写历史正文，因此归档文档里指向旧 `docs/<文件名>.md` 的链接可能失效；请以本索引和 [eVideoRoadmapIndex.md](roadmap/eVideoRoadmapIndex.md) 的"原始文档位置"列为准。当前有效文档（product / architecture / development / user / release / roadmap / work-in-progress）之间的链接已按新路径书写。
>
> **目录更名说明（2026-12-25）**：产品工程目录 `toonflow/` 已更名为 `product/`。`docs/archive/` 与 `verification/evidence/` 里指向 `../toonflow/...` 的历史链接/路径保持原样、不再有效，请按新目录名理解；当前有效文档中的产品路径已同步为 `product/`。详见 [迁移记录](release/eVideoProductDirectoryRenameRecord.md)。

## 命名与写作约定

- 文件名用英文驼峰，正文用中文；新增文档必须在本索引登记。
- 每份文档开头写清：日期、性质（调查/实施/验收/决策）、边界（做了什么、没做什么）、最终状态串。
- 结论必须可追溯到代码、测试或证据目录；推测与建议不得写成已批准决策。
- 已完成/被替代的文档移入 `archive/` 而不是删除；原文不改写。
