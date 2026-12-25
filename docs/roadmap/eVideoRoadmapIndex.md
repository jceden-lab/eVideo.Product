# eVideo 路线图与历史计划统一索引

更新：2026-12-25（`EVIDEO-V2-PROJECT-BASELINE`）｜核对基准：当前工作树源码 + `verification/evidence/` + `docs/release/eVideoV2ReleaseReadinessInventory.md`

> 用途：**一个地方看清"哪些计划做过、做到哪、哪些还没做"**，避免把已完成的重新列为待办，也避免因为文档旧就丢掉仍有效的规划。
> 规则：本索引只做**索引与状态登记**，不改写原计划的目标；状态以原文与证据为准，有冲突时以证据目录和 `PROJECT_STATUS.md` 为准。

状态：`已完成`（实施＋验收）｜`已接受`（负责人书面接受）｜`已实施待接受`｜`部分实施`｜`未实施`｜`阻塞`｜`已取代`。

---

## 1. 主线阶段计划

| 计划 | 原始文档位置 | 目标 | 状态 | 已实施 | 已验收 | 未完成内容 | 依赖 | 后续建议 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Phase 1 · V2.0 第一阶段实施计划 | `docs/roadmap/eVideoV2ImplementationPlan.md` 第一部分；`docs/archive/` 无独立报告 | V2.0 基础契约、Creative Plan、编辑能力起步 | `已完成` | 是 | 是（2026-12-17） | — | — | 保留为历史记录，不再重开 |
| Phase 2 · V2.0 第二阶段整体整合评估 | 同上 第二部分 | 整合评估与范围收敛 | `已完成` | 是（评估） | 是（2026-12-17） | — | — | — |
| 范围决策 D01–D08 | 同上 第四部分（2026-12-18 `EVIDEO-V2-SCOPE-DECISION-01`） | 把 V2.0 收缩为 Windows x64 受控内测版 | `已完成` | — | 负责人已批准 | — | — | 当前 V2.0 范围基线 |
| 用户体系 U1–U5 | 同上 第七部分；`docs/product/eVideoV2ProductStrategyAndRoadmap.md` §27–§32 | 账号、授权、设备上限、联网验证、断网受限 | `已完成`（U5-L1/L2 待接受） | 是 | U2–U4 是；U5-L1/U5-2 待接受（`D-RR-05`） | 见 §3 的 U 系列明细 | 授权服务部署参数（`D-RR-04`） | 补 U5-L1/U5-2 接受记录 |
| 产品成熟度 M0–M5 | `docs/product/eVideoV2ProductMaturityBaseline.md`；`docs/archive/v2/` | 从"能跑"到"可交付"的六阶段成熟度 | `部分实施` | M1–M5 已实施 | M1、M2、M5 已验收；M3、M4 待接受（`D-RR-06`） | M3/M4 签收 | 负责人补签或书面豁免 | 见 §2 |
| 发布准备总盘点（RR 系列） | `docs/release/eVideoV2ReleaseReadinessInventory.md` | V2.0 受控内测的**唯一执行依据** | `部分实施` | 是（盘点与多轮关闭） | — | 见 §4 未关闭项 | 负责人决策 `D-RR-*` | 每轮更新该文件的 §0 与 §8 |

## 2. 产品成熟度 M 系列

| 计划 | 原始文档位置 | 目标 | 状态 | 未完成内容 | 后续建议 |
| --- | --- | --- | --- | --- | --- |
| M0 项目迁移恢复 | `docs/architecture/eVideoV2EditingArchitecture.md` §19；证据 `verification/evidence/m0-migration-fix-20261218` | 运行历史恢复的最小修复 | `已完成` | — | — |
| M1 真实 LLM 创作 Agent | `docs/archive/v2/eVideoV2M1RealLlmCreativeAgentReport.md` | 用真实 LLM 驱动创作计划 | `已完成`（负责人验收 2026-12-23） | — | — |
| M2 创作计划卡产品化 | `docs/archive/v2/eVideoV2M2PlanCardProductizationReport.md` | 计划卡成为主交互 | `已完成`（负责人验收 2026-12-23） | — | — |
| M3 项目内容视图与主画布 | `docs/archive/v2/eVideoV2M3ProjectContentWorkspaceReport.md` | 内容视图/主画布产品化 | `已实施待接受` | 负责人未做 M3 真实桌面验收 | `D-RR-06` 补签或豁免 |
| M4 品牌、文案与国际化 | `docs/archive/v2/eVideoV2ProductMaturityM4Report.md` | 品牌与文案产品化 | `已实施待接受` | 同上；PMB-16 隐藏字典清理口径 | `D-RR-06`、`D-RR-16` |
| M5 首次进入、成片状态、恢复 UX、交互式导览 | `docs/archive/v2/eVideoV2ProductMaturityM5Plan.md`、`eVideoV2M5OwnerAcceptanceRecord.md`、`eVideoV2M5DesktopAcceptanceChecklist.md`、`eVideoV2M5RealDesktopRetestReport.md`、`eVideoV2M5AcceptanceDefectClosureReport.md`、`eVideoV2M5Retest10_7Supplement.md` | 新手导览与成片状态闭环 | `已接受`（带已知限制，2026-12-24） | 已知限制见验收记录 | 不重开 M5 |

## 3. 用户体系 U 系列

| 计划 | 原始文档位置 | 目标 | 状态 | 未完成内容 | 后续建议 |
| --- | --- | --- | --- | --- | --- |
| U1 架构调查与决策关闭 | `docs/product/eVideoV2ProductStrategyAndRoadmap.md` §27 | 定用户体系范围 | `已完成` | — | — |
| U2 中央授权服务 | `docs/archive/v2/eVideoV2U2LicenseServiceImplementationReport.md` | 独立授权服务（租户/账号/设备/到期） | `已完成` | — | — |
| U3 Desktop 登录与授权接入 | `docs/archive/v2/eVideoV2U3DesktopLicenseIntegrationReport.md` | 桌面端登录、DPAPI 凭据、状态机 | `已完成` | — | — |
| U4 Local Server 授权保护 | `docs/archive/v2/eVideoV2U4LocalServerLicenseEnforcementReport.md` | 受保护入口默认拒绝 | `已完成` | `pluginServer` 网关 `0.0.0.0` 观察项（`D-RR-12`，暂缓） | 在安全/发行说明披露 |
| U5 部署准备 | `docs/archive/v2/eVideoV2U5DeploymentReadinessReport.md` | 端到端验收与部署 | `部分实施` | 见下 | — |
| U5-L1 内部测试授权运营 | `docs/archive/v2/eVideoV2U5L1InternalTestLicenseOperations.md` | 内测账号与运营流程 | `已实施待接受` | 接受记录 | `D-RR-05` |
| U5-L2 本地桌面验收 | `docs/archive/v2/eVideoV2U5L2LocalDesktopAcceptanceReport.md` | 本机隔离实例验收 | `已实施待接受` | WP2/WP4/WP5 人工项 | `D-RR-05` |
| U5-L3 部署准备 / L3A 内置 HTTPS | `docs/release/eVideoV2ReleaseReadinessInventory.md` §18–§22；证据 `v2-u5-l3-*` | 局域网 HTTPS 授权服务 | `已完成`（L3A 实施） | 实际部署参数与执行批准（`D-RR-04`/`D-RR-24`） | 负责人提供参数 |
| U5-L4 最终安装包 | 交付报告 `verification/evidence/v2-final-test-build-20261225/report.md` | 产出 `internal-test` 最终包 | `已完成`（带限制） | 第 6 项（新建/保存/重开）未在干净包内复验 | 见 `docs/work-in-progress/eVideoV2PostDeliveryWork.md` |
| U5-L5 发放后运营 | `docs/release/eVideoV2ReleaseReadinessInventory.md`（`D-RR-10`） | 反馈与诊断机制 | `未实施` | 反馈渠道、运营责任人（`D-RR-09`） | 发放前就绪 |

## 4. 工程与发布 R / RR 系列

| 计划 | 原始文档位置 | 目标 | 状态 | 未完成内容 | 后续建议 |
| --- | --- | --- | --- | --- | --- |
| R2 受控模型安全定向修复 | `docs/roadmap/eVideoV2ImplementationPlan.md` 第六部分；证据 `v2-r2-controlled-model-safety-20261218` | 服务端拦截、默认合成模型收口 | `已完成` | 已被 `OD-03` 修订口径（真实能力开放） | — |
| R3 构建与安装 | `docs/release/eVideoV2ReleaseReadinessInventory.md` §4；证据 `v2-r3-*` | 独立 V2 身份、NSIS 包、干净安装 | `已接受`（冻结） | 旧包早于 U2–U4/M1–M5，不能当当前交付物 | — |
| R3A 产品身份 | 证据 `v2-r3a-product-identity-20261218` | 独立产品名/安装标识/数据根 | `已完成` | — | — |
| R4 功能黄金流程（干净 Windows x64） | `docs/release/eVideoV2ReleaseReadinessInventory.md` §4.1；证据 `v2-r4-clean-windows-20261224`、`v2-r4-fix-20261225` | 干净机端到端黄金流程 | `部分实施` | **R4 整体未通过**；R4-05/R4-07 已修复；干净包内"新建/保存/重开"未复验 | 负责人决定是否用正式账号复验 |
| R5 V2 自身升级与回退 | 同上 §4.1 | V2→V2 升级/回退 | `阻塞` | 受 `productProfile.ts` 版本固定断言阻塞（`D-RR-07`） | 先定 2.0.x 版本策略 |
| R6 发行说明 | 同上 §4.1 | 面向测试人员的发行说明 | `未实施` | 全部未写（真实能力清单、授权限制、升级回退、签名状态等） | 发放前必须补 |
| RR-01 最终交付包 | 同上 §8 | 产出并核对最终包 | `已完成`（2026-12-25） | — | — |
| RR-05 真实能力边界与执行策略 | 同上 §8.1；`docs/architecture/eVideoV2RealModelCapabilityMatrix.md` | 开放实际接入能力、不虚构 | `部分实施` | 最终开放清单签字（`D-RR-14`）；`transcription` 无适配器 | 负责人签字确认清单 |
| RR-10 发行说明（同 R6） | 同上 | — | `未实施` | — | — |
| RR-14 / RR14-B | 证据 `v2-rr14-*`、`v2-rr14b-model-config-ui-20261224` | 真实能力收口 + HappyWan；模型配置 UI | `已完成` | — | — |
| RR-30 / 32 / 33 | 证据 `v2-rr30-32-33-pre-release-closure-20261224` | 发布前产品收口（文案、凭据安全回归） | `已完成` | — | — |
| RR-31 三个内测账号 | `docs/release/eVideoV2ReleaseReadinessInventory.md` §23 | 内测账号交付准备 | `已完成`（准备） | 口令交接方式（`D-RR-17`） | 负责人线下交接 |
| 其余 RR-* 缺口编号 | 同上 §8 统一缺口清单 | 见原文 | 以原文为准 | 未逐条重新核对 | 下次盘点时更新 |

> 未在本索引逐条展开的 `RR-*` 编号以 `docs/release/eVideoV2ReleaseReadinessInventory.md` §8 原文为准；本轮**没有**取消任何一条。

## 5. 其他系列（A / C / WP / L）

| 计划 | 原始文档位置 | 目标 | 状态 | 未完成内容 |
| --- | --- | --- | --- | --- |
| A1 模型目录基础 | `docs/archive/alpha/modelCatalogA1AcceptanceReport.md`、`modelCatalogFoundationCompletionReport.md` | 模型目录与协议注册表 | `已完成`（Alpha 期） | — |
| A2 模型目录执行计划 | `docs/roadmap/modelCatalogA2ExecutionPlan.md` | A2 后续扩展 | `未实施`（本分支明确不引入 A2 代码） | 全部；需负责人另行批准 |
| C1 剪辑工程调查与架构设计 | `docs/architecture/eVideoV2EditingArchitecture.md` | EditPlan / renderJob 设计 | `已完成` | — |
| C2 剪辑实施 | 同上 §15；证据 `editing-c2-20261217` | 最小剪辑链路 | `已完成` | — |
| C3 剪辑验收 | 同上 §16–§17；证据 `editing-c3-20261217` | 预览/导出/恢复 | `已完成` | — |
| WP05 真实媒体验收 | `docs/archive/alpha/wp05RealMediaAcceptanceReport.md` | 真实图片/视频链路 | `已完成`（Alpha 期，开发机） | — |
| WP06 模型提示词 Skill | `docs/archive/alpha/wp06ModelPromptSkillReport.md` | 提示词技能 | `已完成`（Alpha 期） | — |
| WP07 可复用验证工具 | `docs/archive/alpha/wp07ReusableVerificationReport.md` | 可复用验证工具 | `已完成`（Alpha 期） | 该目录 manifest 有 1 个 `extra` 文件（历史异常，见盘点原文） |
| L 系列（U5-L1/L2/L3/L3A） | 见 §3 | 授权服务部署准备 | 见 §3 | — |
| 旧 Alpha 工作包 A_WORK_PACKAGE_* | 根目录 `A_WORK_PACKAGE_IMPLEMENTATION_REPORT.md`、`A_WORK_PACKAGE_ACCEPTANCE_REPORT.md` | V0.1 Alpha 期工作包 | `已完成`（Alpha 期，属旧 Alpha 范围） | 不属于 V2 构建，不修改 |

## 6. 后续版本规划（已批准方向，未实施）

来源：`docs/product/eVideoV2ProductStrategyAndRoadmap.md` §18（版本迭代路线图）。

| 版本 | 主题 | 状态 | 依赖 |
| --- | --- | --- | --- |
| V2.0.x | 内测维护：Bug 修复、稳定性、局部 UI/UX | `进行中`（当前阶段） | 测试反馈 |
| V2.1 | Professional Skill Workbench、垂直领域模板与创作工作流深化 | `已规划未实施` | V2.0 内测反馈、`D-RR-07` 版本策略 |
| V2.2 | Web/Server 商业化、企业组织与协作能力 | `已规划未实施` | 真实需求与商业决策 |
| V2.3+ | 移动端、多实例、Worker、规模化部署 | `已规划未实施` | 真实使用数据 |

其他未排期的设计清单：

| 清单 | 位置 | 状态 |
| --- | --- | --- |
| 下一阶段功能设计 01–15（模板、分镜、版本对照、机位、剪辑预演、创作助手、多模态、批量、账号、团队、工具箱） | `docs/roadmap/futureFeatureBacklog.md` | 设计稿存在；01/02/04/05 为 P1 建议，11–15 明确不排期；**未批准实施** |
| UI 迭代评估 | `docs/roadmap/uiIterationPlan.md` | 评估稿；按需读取，未批准实施 |
| 模型目录 A2 执行计划 | `docs/roadmap/modelCatalogA2ExecutionPlan.md` | 未实施；本分支不引入 A2 代码 |

## 7. 未完成事项去向（历史计划里仍有效、不能丢的）

| 事项 | 来源 | 去向 |
| --- | --- | --- |
| 干净包内新建/保存/重开复验 | 交付报告 §10.1 | `docs/work-in-progress/eVideoV2PostDeliveryWork.md` |
| 反馈渠道与运营责任人 | 交付报告 §7、`D-RR-09` | 同上 + `PROJECT_STATUS.md` §6 |
| R6 发行说明 | 发布准备 §4.1 | 同上 |
| R5 V2→V2 升级/回退与版本号策略 | `D-RR-07` | `PROJECT_STATUS.md` §6（待负责人决策） |
| 真实能力开放清单签字 | `D-RR-14` | 同上 |
| V1 项目兼容/导入 | `D-RR-15` | 同上 |
| M3/M4 签收、U5-L1/U5-2 接受 | `D-RR-06`、`D-RR-05` | 同上 |
| `pluginServer` 网关观察项 | `D-RR-12` | 同上（暂缓） |
| 卸载/发行说明中的授权凭据保留告知 | `D-RR-13` | 同上 |
| Verification Skill / Feature Map / Eval | `docs/development/eVideoAIEngineeringWorkflow.md` §2 第 13–15 行 | 待负责人决定是否立项 |

## 8. 维护规则

1. 本索引只增不删；被取代的计划标注 `已取代` 并写明取代者。
2. 计划状态变化时同步 `PROJECT_STATUS.md` 与 `CHANGELOG.md`。
3. 原始文档位置列写**当前路径**；文档归档后请同步更新本表。
4. 不得因为计划文档较旧就删除仍有效的内容；不得把"负责人已接受"读成"全部相关功能已实现"。