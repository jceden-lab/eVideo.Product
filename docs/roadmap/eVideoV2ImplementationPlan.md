# eVideo V2.0 实施计划与整体整合评估

> **目录更名说明（2026-12-25）**：本文各阶段的实施记录写在更名之前，正文中的 `toonflow/...` 是当时的产品实现目录名。该目录已于 2026-12-25 更名为 `product/`（见[迁移记录](../release/eVideoProductDirectoryRenameRecord.md)）。按"历史记录不改写"原则保留原文，未逐条替换路径。

负责人范围决策（2026-12-18，`EVIDEO-V2-SCOPE-DECISION-01`）：`EVIDEO_V2_SCOPE_APPROVED_FOR_CONTROLLED_BETA`

- 负责人范围决策（2026-12-18）：负责人已正式审阅并批准 A-02 评估建议，V2.0 新范围基线为「eVideo V2.0 Windows x64 受控内测版」；正式决策 D01–D08 与发布门禁 R1–R6 见第四部分。该状态只表示范围已获批，不表示 V2.0 发布就绪或发布通过；R1–R6 均尚未完成，正式打包、干净机验收与进入后续实施须经负责人另行批准。
- M0 正式接受状态（2026-12-18）：`EVIDEO_V2_M0_ACCEPTED_WITH_KNOWN_LIMITATIONS`（负责人已接受 M0 及其已知限制；实现记录 `EVIDEO_V2_M0_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS` 保留）。
- A1/A2/C1/C2/C3/E2E 原有验收状态继续有效，不重新打开已验收的 C1/C2/C3 架构与实现；状态见 4.3。
- 发布前置风险检查（2026-12-18，`EVIDEO-V2-RELEASE-READINESS-PRECHECK-01`）：`EVIDEO_V2_RELEASE_READINESS_PRECHECK_COMPLETE`（只读调查完成：R1 数据边界未发现覆盖或自动迁移路径，但需最小 UI 提示/文案修正；R2 在全新空配置时 fail-closed，但没有实现默认合成/回环模型，且正常 UI 仍可配置并触发真实付费模型调用，存在发布前必须修复项；详见第五部分。该状态不表示 V2.0 发布就绪）。
- R2 受控模型安全定向修复（2026-12-18，`EVIDEO-V2-R2-CONTROLLED-MODEL-SAFETY`）：`EVIDEO_V2_R2_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS`（仅关闭 R2-FIX-01/02/03：受控内测默认本机合成模型、真实 Provider 服务端执行模式闸门、V1 配置运行时隔离；见第六部分与 `verification/evidence/v2-r2-controlled-model-safety-20261218/`。R1/R3/R4/R5/R6 仍未完成，本轮未打包、未安装、未执行干净机验收）。
- R1/R2/R3 负责人验收与冻结（截至 2026-12-22，见第七部分 7.3）：R1（最小 UI 边界修正，`EVIDEO_V2_R1_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS`）、R2（受控模型安全，`EVIDEO_V2_R2_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS`）、R3（独立版本与安装身份、V1/V2 数据路径隔离、Windows Sandbox 安装验收，`EVIDEO_V2_R3_DATA_PATH_FIX_COMPLETE_WITH_ARTIFACT_PRESERVATION_INCIDENT_PENDING_OWNER_REVIEW`）均已完成负责人验收并冻结，不重开；R3 保留“构建器清理导致旧安装包不可恢复”的已知产物保留事件记录，不恢复旧包、不追加治理任务。R4–R6 无新增验收记录，仍按未完成处理。
- V2.0 用户体系阶段（2026-12-22，`EVIDEO-V2-U1-DECISION-CLOSEOUT-AND-ROADMAP-ALIGNMENT`）：负责人已确认 V2.0 在对外发放安装包体验前必须具备完整用户体系，U1–U5 纳入 V2.0 主线（不是可选项或延期事项），U1 只读调查的 4 项待决策事项已全部关闭；详见第七部分，路线图同步修订见 `docs/eVideoV2ProductStrategyAndRoadmap.md` 第 27 章。本轮最终状态：`EVIDEO_V2_U1_DECISION_CLOSEOUT_AND_ROADMAP_ALIGNMENT_COMPLETE_PENDING_OWNER_APPROVAL`（等待负责人审阅，不自动启动 U2）。
- V2.0 用户体系 U5 部署准备（2026-12-22，`EVIDEO-V2-U5-DEPLOYMENT-READINESS-AND-ACCEPTANCE-PLAN`）：只读调查 + 验收方案设计完成，未部署、未构建、未生成凭据。最终状态：`EVIDEO_V2_U5_DEPLOYMENT_READINESS_COMPLETE_PENDING_OWNER_DECISIONS`；详见第十部分与 `docs/eVideoV2U5DeploymentReadinessReport.md`（等待负责人答复部署资源与产品口径决策后再进入 U5 实际实施）。
- V2.0 用户体系 U5-2 工程缺口关闭（2026-12-23，`EVIDEO-V2-U5-2-ENGINEERING-GAP-CLOSURE`）：按负责人已确认决策完成 D-10、D-12、D-16B 工程实现，完成 D-16A 边界验证与 D-13 定向回归；未部署、未生成正式凭据、未构建或安装正式安装包。最终状态：`EVIDEO_V2_U5_2_ENGINEERING_GAP_CLOSURE_COMPLETE_PENDING_OWNER_ACCEPTANCE`；详见第十一部分。
- V2.0 用户体系 U5-L1 内部测试授权准备（2026-12-23，`EVIDEO-V2-U5-L1-INTERNAL-LICENSE-TEST-READINESS`）：完成隔离测试 License Server 配置/生命周期脚本、局域网 HTTPS 严格反代模板、证书与防火墙检查脚本、`internal-test` 包配置机制与 U5-L/U5-P 路线收口；未执行真实主机部署、证书安装、防火墙修改、LAN 开放、真实凭据创建或最终测试包构建。最终状态：`EVIDEO_V2_U5_L1_INTERNAL_TEST_LICENSE_READINESS_COMPLETE_PENDING_OWNER_ACCEPTANCE`；详见第十二部分。
- V2.0 产品成熟度基线（2026-12-23，`EVIDEO-V2-PRODUCT-MATURITY-BASELINE-01`）：只读调查完成，未改产品源码、未构建、未安装、未启动桌面、未提交。结论：工程/安全/授权基线成熟，但受控内测默认合成对话模型不会发起 Creative Plan，真实用户无法进入创作闭环（PMB-01，P0）；工程内容无产品内视图、主画布恒为空、计划/剪辑卡暴露内部标识为 P1。问题清单（PMB-01–24）、成熟组件评估、历史走查归并与下一阶段最小顺序 M0–M7 见 `docs/eVideoV2ProductMaturityBaseline.md` 与第十三部分。最终状态：`EVIDEO_V2_PRODUCT_MATURITY_BASELINE_COMPLETE_PENDING_OWNER_ACCEPTANCE`；不重开已验收阶段，U5-L3/L4/L5 暂缓。
- M0 修订决策与 M1 真实 LLM 创作 Agent（2026-12-23，`EVIDEO-V2-PRODUCT-MATURITY-M1-REAL-LLM-CREATIVE-AGENT`）：负责人批准 M0 修订决策（`EVIDEO_V2_PRODUCT_MATURITY_M0_DECISIONS_ACCEPTED`），受控内测真实调用边界按模型能力修订为只开放 `chat`（`R2_CONTROLLED_MODEL_SAFETY_POLICY_REVISED`，原 R2 验收历史保留）。M1 交付真实 Chat LLM 接入、受控工具调用与 Creative Plan → 用户确认 → 项目持久化闭环；真实图片/视频 Provider 继续禁止。最终状态：`EVIDEO_V2_PRODUCT_MATURITY_M1_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`；详见第十四部分与 `docs/eVideoV2M1RealLlmCreativeAgentReport.md`。
- 模型配置目录 ACL 默认根修复（2026-12-23，P0-10 口径修订）：已登录用户必现的「模型配置目录安全检查失败」根因是 U3 授权凭据目录 `%LOCALAPPDATA%\eVideoV2\data\license\` 不在 ACL 助手的兄弟条目白名单里；按负责人同意修订 P0-10 口径（父目录只校验自身安全属性，不再按名字枚举兄弟条目；模型目录自身专用性不变），并补充错误码诊断与回归用例。最终状态：`EVIDEO_V2_MODEL_CATALOG_ACL_DEFAULT_ROOT_FIX_COMPLETE_PENDING_OWNER_ACCEPTANCE`；详见 `docs/modelCatalogAclDefaultRootFixReport.md`。
- M1 负责人验收与 M2 创作计划卡产品化（2026-12-23，`EVIDEO-V2-PRODUCT-MATURITY-M2-PLAN-CARD-PRODUCTIZATION`）：负责人已正式接受 M1（`EVIDEO_V2_PRODUCT_MATURITY_M1_ACCEPTED_WITH_KNOWN_LIMITATIONS`，验收历史保留）。M2 在 M1 基础上完成计划卡产品化、确认流程产品化、计划修改的新旧关系表达、用户可见版本与内部 revision 分离、受限步骤与执行结果反馈，并最小修复 Image/Video 默认模型展示与模型按钮截断；未改计划生命周期、revision 语义、执行链路、U2–U4 或真实媒体能力边界。最终状态：`EVIDEO_V2_PRODUCT_MATURITY_M2_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`；详见第十五部分与 `docs/eVideoV2M2PlanCardProductizationReport.md`。
- M2 负责人验收与 M3 项目内容视图与主画布产品化（2026-12-23，`EVIDEO-V2-PRODUCT-MATURITY-M3-PROJECT-CONTENT-WORKSPACE`）：负责人已正式接受 M2（`EVIDEO_V2_PRODUCT_MATURITY_M2_ACCEPTED_WITH_KNOWN_LIMITATIONS`，M2 报告与证据保留）。M3 在内测工作台主区域新增只读的项目内容视图（内容导航、故事/角色/场景/镜头/素材详情、动态下一步引导、真实素材预览），数据只来自现有 `project.json` 与 `GET /api/project/get`，由受控写入工具完成事件触发重新读取；未改 Project Model、持久化契约、M1/M2 能力、U2–U4 与真实媒体边界，未开放真实图片/视频 Provider。最终状态：`EVIDEO_V2_PRODUCT_MATURITY_M3_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`；详见第十六部分与 `docs/eVideoV2M3ProjectContentWorkspaceReport.md`。
- M4 品牌、文案与国际化产品化（2026-12-23，`EVIDEO-V2-PRODUCT-MATURITY-M4-BRAND-COPY-I18N`）：统一用户可见产品身份与通知标题，复用现有 i18n 补齐主要 V2 界面英文并建立英文回退，清理无效审批控件与工程化文案，改善模型/Agent/授权/项目内容/剪辑反馈，并重做剪辑计划卡（秒级编辑、缩略图、片段预览、技术信息折叠）。未改 Project Model、计划生命周期/确认/替代、工具白名单、真实媒体边界与 U2–U4；未构建安装包、未安装。最终状态：`EVIDEO_V2_PRODUCT_MATURITY_M4_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`；详见第十七部分与 `docs/eVideoV2ProductMaturityM4Report.md`。
- M5 产品成熟度实施（2026-12-23，`EVIDEO-V2-PRODUCT-MATURITY-M5-IMPLEMENTATION`）：按负责人已批准的 D1–D7 完成 WP1 首次进入（首页预检、homeDirectory 本机记忆、非空目录与新建反馈）、WP2 计划修改语义与 D2 本机视频登记、WP3 项目内容视图的成片与渲染状态（渲染结束自动刷新、预览/另存/定位/ZIP）、WP4 刷新/重启后的中断提示与离开工作区前确认、WP5 自建 TourController + campaign registry + 设备级持久化 + 组合式交互锁（遮罩/inert/focus trap/capture guard）与 home/workspace/plan/edit 四个 campaign。未改 Project Model、计划生命周期/确认/替代/幂等、服务端恢复机制、工具白名单、真实媒体边界与 U2–U4；未构建安装包、未安装。最终状态：`EVIDEO_V2_PRODUCT_MATURITY_M5_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`；详见第十八部分与 `docs/eVideoV2ProductMaturityM5Plan.md`。
- M5 收尾（2026-12-23，`EVIDEO-V2-M5-TOUR-RESUME-AND-DESKTOP-ACCEPTANCE-PREP`）：按负责人最新决策只做最小收尾——D3 导览异常中断后「下次合适时机恢复未完成的那一步」（完成 / 跳过不再自动播放、手动重播不改变自动播放状态、条件不满足就暂缓、原步骤不可用则安全回退起始步骤）；确认 D2 本机视频同名文件策略并做最小安全修复（避让磁盘上已有的同名文件、独占写入撞名时换名重试，仍不覆盖、仍 100 MB 上限）；准备真实桌面走查清单。未重做已完成的 M5 工作包，未改 campaign ID / revision、设备级持久化设计、U2–U4、Project Model / EditPlan / renderJob；未构建安装包、未启动 R4、未提交。最终状态不变：`EVIDEO_V2_PRODUCT_MATURITY_M5_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`；详见第十九部分、`docs/eVideoV2ProductMaturityM5Plan.md` 第 10 节与 `docs/eVideoV2M5DesktopAcceptanceChecklist.md`。
- M5 负责人正式验收（2026-12-24，`EVIDEO-V2-M5-OWNER-ACCEPTANCE`）：负责人正式接受 M5，附已知限制。最终状态：`EVIDEO_V2_PRODUCT_MATURITY_M5_ACCEPTED_WITH_KNOWN_LIMITATIONS`。M5 历史实施、缺陷修复与复测状态保留不改写；验收记录见 `docs/eVideoV2M5OwnerAcceptanceRecord.md` 与第二十二部分。不自动启动 M6；本次接受不代表 V2.0 已达到正式发布条件。
- V2.0 受控内测发布准备总盘点（2026-12-24，`EVIDEO-V2-RELEASE-READINESS-INVENTORY`）：`EVIDEO_V2_RELEASE_READINESS_INVENTORY_COMPLETE_PENDING_OWNER_APPROVAL`。完整清单见 `docs/eVideoV2ReleaseReadinessInventory.md`（当前发布准备唯一执行依据）；本文件保留战略、决策和历史验收记录，不建立平行规划。该状态不表示 V2.0 发布就绪；R4/R5/R6 未完成，U5-L2 人工项待负责人，U5-L3/L4/L5 未实施，M3/M4 仍为已实施待接受。
- V2.0 受控内测发布准备基线修订（2026-12-24，`EVIDEO-V2-RELEASE-READINESS-BASELINE-UPDATE`）：`EVIDEO_V2_RELEASE_READINESS_BASELINE_UPDATED_PENDING_OWNER_REVIEW`。负责人已明确 `OD-01`–`OD-05`：负责人本地部署授权服务并创建管理三个内测测试账号（一用户一租户、每账号两台设备、必须联网登录与定期验证、断网受限，延续 U2–U4）；测试人员自填模型 Provider/API Key，模型配置页面属正式测试范围，费用线下沟通且不做费用统计/预算/额度功能；允许真实 LLM/图片/视频/Vision/Transcription 中实际接入且链路可靠的能力，不得虚构能力，保留授权/Schema/工具白名单/用户确认/项目范围/副作用保护；V1/V2 独立并存、V2 自身版本间支持升级与回退、不承诺 V1 原位升级；内测前清理用户可见与交付配置中的测试占位内容及开源品牌遗留。`docs/eVideoV2ReleaseReadinessInventory.md` 已按新基线重写并仍是唯一执行依据；本文件第 1–23 部分历史结论不改写，旧建议作废清单见第二十四部分。R4/R5/R6 未完成，U5-L3/L4/L5 未实施，M3/M4 仍为已实施待接受；本轮未实施产品代码、未部署授权服务、未构建或修改安装包。

- V2.0 U5-L3 内部测试授权服务部署准备（2026-12-24，`EVIDEO-V2-U5-L3-DEPLOYMENT-READINESS`）：只读调查 + 最小 LAN HTTPS 部署方案 + 现有文档更新，**未部署**。`EVIDEO_V2_U5_L3_DEPLOYMENT_READINESS_COMPLETE_PENDING_OWNER_DECISION`；详见 `docs/eVideoV2ReleaseReadinessInventory.md` §18 与第二十五部分。

- 内测授权服务最小部署方案（2026-12-24，`EVIDEO-V2-INTERNAL-TEST-LICENSE-MINIMAL-DEPLOYMENT`）：按负责人确认的“同局域网 / 负责人单机 / 单一内测实例 / 独立新库 / 无公网无域名无隧道 / 不建正式运维体系”，收敛为**授权服务内置 HTTPS（取消 nginx）**；`EVIDEO_V2_INTERNAL_TEST_LICENSE_MINIMAL_DEPLOYMENT_PLAN_COMPLETE_PENDING_OWNER_DECISION`。未改源码、未部署；详见 `docs/eVideoV2ReleaseReadinessInventory.md` §19 与第二十六部分。

以下为此前状态记录（保留原文，不改写历史）：

当前状态（2026-12-17，`EVIDEO-V2-PHASE2-INTEGRATION-REVIEW`）：`EVIDEO_V2_PHASE2_INTEGRATION_REVIEW_COMPLETE`

- A-02 发布范围与门禁对齐评估（2026-12-18，`EVIDEO-V2-A02-RELEASE-SCOPE-ALIGNMENT`）：`EVIDEO_V2_A02_RELEASE_SCOPE_REVIEW_COMPLETE`（只读评估完成，待负责人决策；详见第三部分，不构成 V2.0 发布批准或新发布基线）。
- 第一阶段历史状态：`V2_PHASE1_ACCEPTED_WITH_KNOWN_LIMITATIONS`（保留在第一部分）。
- 第二阶段 C3 正式验收状态：`EVIDEO_V2_C3_ACCEPTED_WITH_KNOWN_LIMITATIONS`；剪辑能力：`EVIDEO_V2_EDITING_CAPABILITY_ACCEPTED_WITH_KNOWN_LIMITATIONS`。
- 迁移恢复最小修复状态（2026-12-18，`EVIDEO-V2-M0-MIGRATION-FIX`）：`EVIDEO_V2_M0_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS`；成片恢复路径、Asset 哈希校验与 Creative Plan 404 边界已关闭，B-lite/ZIP 导入 UI/B-01 等仍按原边界暂缓。详见 `docs/eVideoV2EditingArchitecture.md` 第 19 节。
- 本文件原为第一阶段实施计划；第二阶段整合评估不另建管理文档，追加为第二部分。第一部分的历史记录与结论不改写。

## 第一部分：V2.0 第一阶段实施计划（历史记录）

状态：`V2_PHASE1_ACCEPTED_WITH_KNOWN_LIMITATIONS`

## 负责人验收决策（2026-12-17）

负责人已正式批准：WP-06 验收通过、WP-07 验收通过；WP-01 至 WP-05 接受此前已确认的验收结论；V2.0 第一阶段整体验收通过，最终状态为 `V2_PHASE1_ACCEPTED_WITH_KNOWN_LIMITATIONS`。

第一阶段到此结束；不自动启动第二阶段，后续方向由负责人另行决定。

保留的已知限制：

- `WP05-REAL-01`：Kling `checkpoint.providerData` 持久化问题（非阻断）。
- Kling 视频实际账单尚未核实。
- Prompt Skill 真实生成质量尚未验证。

本计划落实短剧/漫剧单镜头片段的桌面创作闭环。详细产品范围见本机工作区参考 `docs/eVideoV2ProductStrategyAndRoadmap.md`（该文档暂不纳入本次 Git 基线，保留在本机工作区），本文件只约束第一阶段实施顺序和验收。

## 完成定义

用户在现有桌面对话中提出单镜头需求，查看、修改并确认结构化计划；确认后 Agent 通过受治理的步骤生成图片和视频，展示真实状态与中间产物。用户可在项目中预览、采用并继续编辑，重开项目后结果仍可使用。失败、重启和外部状态未知必须如实显示，不能重复提交外部任务。

当前实施先打通计划与安全执行，再完成媒体和模型专属 Prompt 验证。现有 Agent、会话、工具注册、画布节点、媒体任务和 Model Catalog 优先复用；只有真实消费方需要时才增加共享类型或持久化记录。

## 实施与验收

1. 固定隔离分支并保留现有未提交文件；明确 `verification/` 授权。持续保护 V1 项目格式、模型库、DPAPI、ACL、卸载行为和发布物。
2. 按[UI 设计规范](eVideoUIDesignGuidelines.md)约束新增体验，不进行整站改版。
3. 完成“自然语言 → 结构化计划 → 修改 → 确认 → 保存”。计划确认前不写入项目或提交生成。
4. 按实际消费方提取最小共享类型。批准后的计划参数不可静默替换；生产文件写入、模型生成和其他外部副作用继续校验范围，并保留可恢复记录。
5. 图片、视频步骤引用现有媒体任务及其 checkpoint。重启或状态未知时只核对原任务，不能重新提交；具体存储和并发实现服从现有代码。
6. 用合成 Skill 验证现有导入、读取、按模型使用与 Prompt 追溯。真实生成质量另行授权和报告，不因机制通过宣称质量提升。
7. 真实模型默认零调用。另行批准后设置次数、总费用、同步等待上限、异步完成期限和停止条件；禁止自动重试。

## 验证边界

- 至少一次真实 Windows 桌面完整流程通过；未知任务、重启、批准失效、重复提交和写入记录失败分别使用隔离场景验证，发现不稳定时再增加重复次数。
- 验证入口位于 `verification/`，由负责人显式调用，不被产品或安装包引用。证据包含真实 UI 动作、状态、产物路径与摘要、脱敏截图或日志及清理结果。
- 不重写 Agent Core，不拆服务或增加 Worker，不建第二套 Model Catalog、工具注册、任务引擎、Skill Engine 或动态 Adapter 平台；不提前建设 Web、企业权限和移动端能力。

---

## 第二部分：V2.0 第二阶段整体整合评估（2026-12-17）

最终状态：`EVIDEO_V2_PHASE2_INTEGRATION_REVIEW_COMPLETE`

性质：只读调查与规划回写；未修改产品源码、`project.json` schema、Creative Plan 架构、Agent 工具权限、FFmpeg Worker、模型调用或安装/构建制品，未读取或使用正式用户项目。

### 2.1 评估基线与保护确认

| 项目 | 实际值 |
| --- | --- |
| 分支 / HEAD | `V1.0.0.0_dev` / `327705043a4769e7a8b1e65765b270045d75c582` |
| 与远端 | 领先 `origin/V1.0.0.0_dev` 5 个提交；本轮未 push、未提交 |
| 评估开始时工作区 | 24 个已跟踪文件修改（22 个 `toonflow/` 产品/策略/测试文件 + 2 个 `verification/` 策略测试）；78 个未跟踪文件，包含 A1/A2/C2/C3 实现与脱敏证据 |
| 相关本地状态 | 无 `.git/index.lock`；未发现其他开发者正在修改相关文件的证据。此判断基于本机 Git 与文件状态，不是对其他并发操作者的绝对保证 |
| 工具与文档基线 | 已核对 `docs/eVideoV2ProductStrategyAndRoadmap.md`、`docs/eVideoV2ImplementationPlan.md`、`docs/eVideoV2EditingArchitecture.md`、`docs/a2CreativePlanV2UiSmokeAcceptance.md`、`docs/wp05RealMediaAcceptanceReport.md`、`docs/wp06ModelPromptSkillReport.md`、`docs/wp07ReusableVerificationReport.md` 及 `verification/evidence/` 下 C2/C3/A2 证据 |
| 本轮写入范围 | 仅 `docs/eVideoV2EditingArchitecture.md`、`docs/eVideoV2ImplementationPlan.md`、`docs/eVideoV2ProductStrategyAndRoadmap.md` 三份规划/架构文档；未运行构建、安装、真实模型调用或产品代码修改 |

保护确认：开工前已记录上述未提交工作；未执行 `git reset/clean/restore/checkout/rebase/merge/commit/push`，未删除、覆盖或暂存任何既有文件。`toonflow/` 产品源码、测试断言、证据原件保持原样。

### 2.2 第二阶段实施与收口总览

| 工作 | 实际状态（按既有负责人收口与报告） | 主要依据 | 本轮只读核对要点 |
| --- | --- | --- | --- |
| A1 统一创作工程模型与持久化 | 已正式收口，不重审 | `toonflow/apps/server/src/utils/project/{schema,index,protection}.ts`；`verification/projectModel.test.ts` 7 项；C1 第 4–5 节 | `project.json` 保持 `schemaVersion=1`；story/characters/scenes/shots/assets 与可选 editPlans 统一持久化；revision 冲突、原子写、原始素材保护、ZIP 校验与旧工程兼容均有代码与测试 |
| A2 Creative Plan v2 与桌面 UI 验收 | 已完成；UI 冒烟结论 `A2_UI_SMOKE_TEST_PASSED_WITH_LIMITATIONS`，报告建议按 `A2_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS` 收口 | `docs/a2CreativePlanV2UiSmokeAcceptance.md`；`verification/evidence/a2-creative-plan-v2-ui-20261217/`；`verification/creativePlanV2.test.ts` 20 项 | 回环合成 Chat 驱动 21 步计划：1 故事、2 角色、2 场景、4 镜头、4 图片、4 视频、4 素材登记；Mock 的 4 图 4 视频任务全部落项目 Asset，另做故障分支与 F5 恢复。报告中的 P1（`A2-UI-01`）修复迹象已在当前源码/回归测试中可见（`isStepResultPersistenceError` 精确判定、镜头 order 冲突校验）；本轮不重开 A2 审计 |
| C1 剪辑工程调查与设计 | `EVIDEO_V2_C1_RESEARCH_COMPLETE_WITH_OPEN_DECISIONS`（历史设计输入） | `docs/eVideoV2EditingArchitecture.md` 第 1–14 节 | 固定单轨 EditPlan、固定编译器、独立 renderJob、审批摘要与 Asset 原子登记的设计边界仍与 C2/C3 一致 |
| C2 剪辑工程核心 | `EVIDEO_V2_C2_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS` | 同文件第 15 节；`verification/editing.test.ts` 12 项；`verification/evidence/editing-c2-20261217/` | EditPlan 随 `project.json` 持久化；固定 FFmpeg 编译；恢复、取消、幂等登记与 ZIP 往返已验证；无第二套 Asset/任务引擎 |
| C3 剪辑体验与真实桌面端到端验收 | **本轮正式收口为 `EVIDEO_V2_C3_ACCEPTED_WITH_KNOWN_LIMITATIONS`；剪辑能力 `EVIDEO_V2_EDITING_CAPABILITY_ACCEPTED_WITH_KNOWN_LIMITATIONS`** | 同文件第 16–17 节；`verification/editingC3.test.ts` 4 项；`verification/evidence/editing-c3-20261217/`（15 张截图与脱敏数据） | 真实 Electrobun 桌面窗口、隔离目录、合成 A/B/C 视频、回环合成 Chat；完成计划编辑→审批→真实 FFmpeg 渲染→播放→保存成片→ZIP 导出→F5/应用重启→取消/失败/中断/重试/finalizing 恢复。开发机证据，不等同干净机/NSIS 验收 |
| 阶段前序验证 | WP-05/06/07 已由负责人验收，第一阶段整体 `V2_PHASE1_ACCEPTED_WITH_KNOWN_LIMITATIONS` | `docs/wp05RealMediaAcceptanceReport.md`、`docs/wp06ModelPromptSkillReport.md`、`docs/wp07ReusableVerificationReport.md` | 不重审；只复用其真实单镜头、Prompt Skill 机制与验证工具结论 |

### 2.3 六个产品能力领域完成情况

> 状态口径：能力具备不等于已有完整用户界面，更不等于已通过干净机/正式安装包验收。“已验收”仅指既有报告与证据明确覆盖的部分。

| 能力领域 | 已具备的能力 | 已有实际验收证据 | 尚未实现或尚未形成完整用户流程 | 已知限制及影响 |
| --- | --- | --- | --- | --- |
| 1. 故事与剧本 | `project.story`（title/synopsis/script）；Creative Plan v2 `writeStory` 步骤可在批准后写入，支持既有值与冲突保护；计划卡显示故事概览 | A2 隔离桌面 UI：回环合成 Chat 生成并执行 `writeStory`；`project-success.json` 有故事标题、简介与短剧本（49 字符）；`creativePlanV2.test.ts` 覆盖写入、失败与并发保护 | 没有专门的剧本工作台/富文本编辑器；计划卡只展示概要/预览；用户实质改写依赖再次由 Agent 生成修订计划或 REST，而非直接编辑 | 真实模型（非回环）的剧本生成质量未验证；剧本很长时卡片预览有限。不阻断“对话生成故事”闭环 |
| 2. 导演与分镜 | `project.shots`：顺序 order、sceneId、characterIds、description、outputAssetIds；`writeShot`/依赖引用；`adoptMedia` 将生成资产回写镜头；计划卡显示镜头数、顺序、描述预览与输出素材 | A2 隔离桌面 UI：4 镜头 21 步计划全部成功；镜头与场景/角色引用由 `resolvedRefs` 记录；测试覆盖 order 冲突、依赖与部分失败分支 | 没有独立分镜板（可视化镜头列表、拖拽排序、直接改描述/关联）；镜头只能随新计划 `update` 修改；缺少镜头级状态/采用历史视图 | A2 成功快照被后续复用同一项目的复跑覆盖（见 2.7），不改变第一步计划已完成的事实；重复 `create` 可产生重复对象，语义编辑须用 `update + targetId`。无多版本/局部重做 UI |
| 3. 视觉与角色管理 | `characters`/`scenes` 实体（name、description、referenceAssetIds）及 `writeCharacter`/`writeScene` 创建/更新；计划内可按 key 解析场景/角色引用 | A2 隔离桌面 UI：创建 2 角色、2 场景并在镜头中引用；A2 失败分支项目保留 2 角色/2 场景/4 镜头；自动化测试覆盖更新与引用一致性 | 没有角色/场景的素材参考绑定界面；A2 快照中角色/场景的 `referenceAssetIds` 均为 0；生成步骤没有自动带入角色参考图或一致性约束 | 多镜头只能靠文本描述维持角色/场景一致性，真实视觉一致性未验证；属于“结构化对象已具备，视觉管理流程未成形”，当前不阻断 Mock 黄金场景 |
| 4. AI 媒体制作 | 复用既有 `mediaTasks`：`generateImage`、`generateVideo`（可引用上一图片步骤作首帧/尾帧）；固定模型/参数审批摘要；失败/未知/中断沿用原任务查询，不盲重提；Prompt Skill 规范匹配与追溯 | A2：Mock 适配器真实桌面闭环 4 图 + 4 视频、8 任务全部 `succeeded`；WP-05：真实 Kling 图片 1 次 + 视频 1 次单镜头闭环（负责人已验收）；WP-06：规范匹配/追溯机制验收 | 没有多镜头 Native 真实模型运行证据；没有统一的项目级任务中心或费用/用量台账界面；实时外部状态未在真实桌面展开 | `WP05-REAL-01`（Kling checkpoint.providerData 停在 submitting）仍是非阻断 P1；Kling 视频实际账单和 Prompt Skill 真实生成质量未核实；真实 unknown 路径仅自动化覆盖 |
| 5. 智能剪辑 | EditPlan 在 `project.json` 中；固定白名单输出、单轨 clip 裁剪/排序/启用；审批摘要绑定输入哈希；固定 FFmpeg 编译器；独立 renderJob 持久化、恢复、显式重试；最小桌面卡内联编辑与审批 | C2 12 项自动化 + C3 4 项自动化；C3 真实桌面窗口用 3 条合成视频完成多片段审批→真实 FFmpeg 渲染→H.264/AAC 成片→Asset 登记→保存/播放/导出/恢复 | 尚未进行“A2 生成的多镜头视频直接作为 EditPlan 输入”的跨阶段同工程/同对话验收；无源区间顺序预览；无取消后复制草稿；无手动新建空白 EditPlan（已列为 C3 已知限制） | 仅单视频轨、trim/concat/contain、固定 MP4；无变速、转场、多轨、字幕、混音、关键帧、代理媒体；取消是终态。这些均在 V2.0 接受范围内 |
| 6. 成片与交付 | 成片自动登记为 `origin=derived` 的项目 Asset 并写回 EditPlan；卡片内既有 `videoPlayer` 播放；原生另存 MP4；在文件夹定位；项目 ZIP 导出 | C3 真实桌面：1280×720/30fps、H.264/AAC、4.100 s 成片播放、保存文件 SHA-256 与 Asset 一致；导出 ZIP 排除 `.evideo-render`、保留产物；F5/应用重启恢复 | 无产品内本地 ZIP“导入”入口（现有 clone 依赖 URL 且要求有效画布；手工解包后 `project.json` 可读由测试证明）；Creative Plan 记录与 renderJob 位于应用数据目录、不随项目 ZIP 携带（见 B-02）；无平台预设/批量交付 | 交付在前述隔离环境已可用；干净机/正式 NSIS 安装包、安装/升级/卸载与内置 FFmpeg 集成未验收；项目导出是“成片可带走”，不等于完整运行历史可迁移 |

### 2.4 端到端创作工作流逐环节评估

标签：`[实测]` 有真实桌面/自动化证据；`[接口]` 只有源码与自动化接口支持；`[缺口]` 流程尚未完整连接或未验收；`[缺失]` 产品入口不存在。所有 `[实测]` 均为开发机、合成输入、默认零真实模型调用，除非明确注明 WP-05。

| # | 用户路径环节 | 结论 | 证据与说明 |
| --- | --- | --- | --- |
| 1 | 对话提出故事创作需求 | `[实测]`（回环合成 Chat） | A2 真实桌面窗口输入《云朵邮局的夏日奇遇》；A2 回环 `a2SyntheticAgentServer.ts` 驱动受治理工具。真实模型意图理解未验证，V2.0 门禁默认模拟模型允许使用合成 Chat |
| 2 | 系统形成故事或剧本 | `[实测]`（合成） | A2 合成计划 `writeStory` 写入 `project.story`（标题/简介/剧本）；`creativePlanV2.test.ts` 覆盖写入与失败路径 |
| 3 | 建立角色、场景和分镜信息 | `[实测]`（合成） | A2 第一步计划成功 2 角色、2 场景、4 镜头；`resolvedRefs` 与镜头引用存在；见 2.7 对成功快照被复跑覆盖的证据说明 |
| 4 | 生成多镜头 Creative Plan | `[实测]`（合成） | A2 计划卡显示“多镜头创作计划 · 第 1 版”、21 步及依赖；卡片可改标题/目标/步骤文本，批准只由用户点击触发 |
| 5 | 用户审批后执行创作计划 | `[实测]`（合成） | A2 点击“确认并执行”，计划进入 approved/running/completed；审批摘要与执行 Run 记录持久化；未批准不执行有测试 |
| 6 | 生成图片和视频素材 | `[实测]`（A2 Mock；WP-05 真实单镜头） | A2 4 张图 + 4 个视频循环 Mock 任务成功，界面展示图片与视频播放；WP-05 真实单镜头图片/视频各 1 次成功。真实模型多镜头未执行，真实 unknown 未实测 |
| 7 | 生成结果进入统一 Project Asset 管理 | `[实测]`（A2 Mock） | `adoptMedia` 登记 Asset 并写 `shot.outputAssetIds`；A2 第一步计划 4 个 Asset（kind=video）对应 4 镜头；C3 成片 Asset 为 `origin=derived` 并可被 EditPlan 引用。原始与派生来源可追踪；模型视频不记录为首帧图片的 `derivedFrom`，来源在计划和任务记录中 |
| 8 | 用户能够持续修改创作内容 | `[接口]/[缺口]` | EditPlan 草稿可在卡片内改片段/顺序/裁剪/输出；Creative Plan 卡只改标题/目标/步骤文本，不能直接改角色/场景/镜头/提示词负载；已完成计划只能再提新计划，用 `writeCharacter/Scene/Shot` 的 `update + targetId` 改工程对象（schema/测试支持，无真实桌面 UI 修订角色/场景/镜头证据）。没有独立工程内容编辑器，无模型时不能改故事/角色/镜头 |
| 9 | 多个镜头能够进入 EditPlan | `[接口]/[缺口]` | 数据层已连通：A2 输出是同一工程 `assets[]` 中 `kind=video` 的资产；EditPlan 引用任意已登记视频 Asset，无需新转换。C3 的输入是独立的 A/B/C 合成素材，不是 A2 的 4 个镜头；尚未有同一工程/同一对话的跨阶段 UI 验收。Agent 可 `read project.json` 并用 `probeEditMedia`/`submitEditPlan`，但无专门的结构化工程摘要工具，真实模型或合成连续脚本未验证该交接 |
| 10 | 用户审批剪辑方案并生成成片 | `[实测]`（C3 开发机） | C3 真实窗口：修改片段→批准第 2 版→开始渲染→FFmpeg 真实进度→成功；固定编译器与审批摘要由 C2/C3 测试证明 |
| 11 | 成片能够预览、保存和导出 | `[实测]`（C3 开发机） | C3 卡片内播放、原生另存 MP4、文件夹定位、项目 ZIP 导出；成片文件哈希与写回 Asset/输出一致 |
| 12 | 工程刷新、关闭重开、导入导出后保持一致 | `[实测]/[缺口]` | F5 与应用重启恢复在 C3 实测；项目导出 `project.json` + Asset（含 EditPlan 与输出）往返在 C2/C3 测试与 C3 已导出数据中一致；WP-05 已做关闭重开。**未实现产品内本地 ZIP 导入**（现有 clone 需 URL；测试以手工解包模拟导入）；Creative Plan 记录在 `dataDir/creativeRuns`、renderJob 在 `dataDir/renderJobs`，不随项目目录/ZIP 携带，克隆/迁移后会话中的计划卡无法从新数据目录加载；项目格式本身可读，但完整运行历史不可带走 |

衔接结论：

- **Creative Plan ↔ `project.json`**：已实测连通。计划本身外置在 `dataDir/creativeRuns/workspace<hash>/`；执行步骤通过受控 `patchProject` 把 story/characters/scenes/shots 与 Asset 写入工程；计划记录绑定 `projectId/projectRevision`，冲突保护有效。外部存储是 ZIP/克隆可携带性的缺口来源。
- **生成素材 ↔ Project Asset**：已实测连通（A2 Mock 4 视频与 4 镜头资产、WP-05 真实单产物采用；C3 渲染结果 `derived` 登记）。不存在第二套项目素材系统。
- **多镜头结果 ↔ EditPlan 输入**：类型与 API 已对齐、无结构性阻断；缺的是同一工程内的连续验收证据与 Agent 选材流程验证，而非新的数据模型。
- **Agent 对话 ↔ 已有工程状态**：对话历史随项目 `.agent/sessions` 保存，C3 重启后计划卡恢复；Creative Plan 记录不随项目归档，跨目录迁移时卡片无法加载。Agent 读取工程需通用 `read project.json` 和编辑器工具，未提供集中式工程状态工具或专用总览 UI。
- **项目生命周期与一致性**：单机刷新/关闭重开/项目保存/Asset 保护/导出读回一致；本地 ZIP 导入、计划/任务记录跨数据目录可迁移性尚未形成完整产品流程。
- **UI 切换与手工操作文件**：正常路径可在项目内 AI 对话卡片完成，无需手工改 JSON；但故事/角色/场景/镜头等实质内容修订依赖 Agent，项目级结构化查看/编辑视图缺失；项目导出使用另存对话框属于正常产品操作，ZIP 重新打开需要手工解压（无导入入口）。

### 2.5 第二阶段已完成工作

1. 统一 `project.json` 创作工程模型与持久化：故事、角色、场景、镜头、统一 Asset、可选 EditPlan；revision/原子写/受控补丁/原始素材保护/旧项目兼容。
2. Creative Plan v2：多镜头结构化计划、依赖 DAG、审批摘要、稳定 ID、工程对象写入、图片/视频生成、资产采用、失败隔离/阻塞、中断恢复、UI 计划卡、Mock 桌面验收。
3. 剪辑最小架构与核心：单轨 EditPlan、固定 FFmpeg 编译器、输入快照与摘要、独立 renderJob 持久化/队列/恢复/重试、输出 FFprobe 验收、原子发布与 Asset 登记。
4. 剪辑体验与桌面端到端验收：卡片查看/内联编辑/审批/渲染/进度/取消/失败与重试/播放/保存/导出/F5/重启恢复；并修复 C3 暴露的 5 项 C2 服务缺陷与 2 项 UI 阻断问题。
5. 可复用验证能力与真实单镜头/提示词机制（前序 WP-05–07，已验收）为第二阶段提供既有媒体任务、模型目录、隔离桌面和证据封存支撑；本轮未重做。

### 2.6 剩余问题分类

#### A. V2.0 交付阻断项（须关闭后才能宣称整体交付）

| 编号 | 问题 | 影响与依据 | 最小关闭方式 |
| --- | --- | --- | --- |
| A-01 | **跨阶段整体闭环尚无一次连续证据** | 不是已确认的代码缺陷，但目前最多只有 A2 的 Mock 多镜头闭环与 C3 的独立剪辑闭环；没有“同一隔离工程、同一桌面进程/会话、同一批生成视频 → EditPlan → 成片 → 保存/导出 → 重开”的真实 UI 证据。A2 的 4 个视频能否被 Agent 稳定选入 EditPlan，只在源码接口上成立 | 以现有构建做一次整体端到端人工验收；若发现入口或选材断点，只做最小粘合修复，不增架构层 |
| A-02 | **原战略 V2.0 全量门禁与第二阶段范围尚未对齐** | 战略文档 10.6/25.1 的 V2.0 交付域还包含任务中心、首次使用/帮助、预算/用量、最小共享 contracts/API 边界等；第二阶段工作单未覆盖且本轮未复审，不能因 C3 收口自动视为完成。战略中“完整时间线/成片不属于 V2.0 首交”的旧边界与第二阶段实际交付的最小成片能力也存在范围差异 | 负责人确认第二阶段是 V2.0 的子集验收还是全部 V2.0 门禁；将已批准的范围变更回写（本文件与战略第 26 章仅记录差异，不改写原历史边界），对未覆盖 P0 项逐项判定已满足/需补/后移 |

#### B. V2.0 建议完成项（有限实施，不影响 C3 已收口结论）

| 编号 | 建议 | 当前事实与影响 | 最小方式 |
| --- | --- | --- | --- |
| B-01 | 项目结构化内容的最小查看/编辑入口 | story/characters/scenes/shots 只有数据与计划卡摘要，无项目级内容视图；局部修改依赖 Agent（或 REST），模型不可用时无法直接修正。是“持续修改创作内容”的主要体验缺口 | 复用 `/api/project/get`、`/api/project/save` 和现有工程 schema，补最小只读总览/基本字段编辑；不建新编辑器框架、不做专业时间线；是否必须在 V2.0 由负责人确认 |
| B-02 | Creative Plan 记录与项目归档/克隆的可携带性 | Creative Plan 在 `dataDir/creativeRuns/workspace<hash>/`，renderJob 在 `dataDir/renderJobs/...`，不在项目目录；项目 ZIP 包含 `project.json`、Asset 与 `.agent/sessions` 但不含计划/任务记录。克隆或迁移到新数据目录后，旧会话中的计划卡会找不到计划；`project.json` 本体仍自洽 | 优先在导出/克隆时随包携带计划记录，或把计划摘要随工程持久化；至少让卡片在记录缺失时明确提示“为本机运行历史，不在工程包中”。不建数据库，不改 V1 兼容格式；若负责人认为可接受，记入已知限制即可 |
| B-03 | 本地项目 ZIP 导入或明确项目迁移说明 | `workspaceFiles.exportZip` 有，测试证明手工解包后 `getProjectState` 与 `project.json` 一致；产品内无本地导入按钮（`clone` 需 URL 且要求画布）。用户无法在 UI 内从导出的 ZIP 直接恢复工程 | 若“项目文件可带走”是 V2.0 对外承诺，补最小本地 ZIP 导入（复用 `validateProjectArchive`）；否则在帮助/验收中明确“导出 ZIP 解压后选择目录打开”的手工路径 |
| B-04 | A2 证据快照文字口径修正（非产品代码） | `a2CreativePlanV2UiSmokeAcceptance.md` 写成功快照为 revision 14、2 角色、2 场景、4 素材；实际 `project-success.json`（manifest 对应）为 revision 18、4 角色、4 场景、4 镜头、4 素材，明显是修复后复跑同一项目产生的重复对象。产品第一步计划的 `plan-completed-7d46ec9c.json` 与报告相符；不影响 A2 已收口，但证据说明不精确 | 后续只补一段“快照为复跑后状态、首轮证据以 plan-completed 为准”的说明或恢复对应的首轮快照；不重开 A2 验收、不改产品代码 |

#### C. 已知限制（当前可接受，不阻塞整体交付/验收）

- C-01 C3 四条已接受限制：开发机而非干净机/正式 NSIS；无模型新建空白 EditPlan 入口缺失；`finalizing` 重试登记按钮未单独人工点击；源区间顺序预览与取消后复制草稿未实现。
- C-02 `WP05-REAL-01`：Kling 任务 `checkpoint.providerData` 成功路径仍可能停在 `submitting`，缺 `providerTaskId/billing`；顶层 state、产物、采用和重开不受影响（非阻断 P1，需另行授权修复）。
- C-03 真实模型边界：Kling 视频实际账单未从账户核实；Prompt Skill 的真实生成质量未验证；真实 `unknown` 外部任务未在真实桌面实测；多镜头真实模型生成未执行（A2 为 Mock）；真实模型意图理解与工具选择质量（非回环）未证明。
- C-04 剪辑能力有意冻结：单视频轨、按序 trim/concat、`contain` 固定画幅、固定 H.264/AAC MP4；无变速、转场、多轨、字幕/水印、关键帧、混音、代理媒体、独立 Timeline；取消为终态；重试总用新 job/新路径。UI 1.5 s 轮询在 4.1 s 成片上只截到 0% 帧，中间百分比由 renderJob 落盘与测试证明；Worker 崩溃为验收副本注入。
- C-05 视觉一致性：角色/场景 `referenceAssetIds` 当前为 0，多镜头生成依赖文本提示词，未证明角色/场景跨镜头一致；属于当前 V2.0 黄金场景尚未要求真实质量的边界。
- C-06 模型产物溯源细化：A2 视频由 Mock 适配器从首帧图片生成，但 Asset `derivedFrom` 只用于 AI 剪辑派生输出；从首帧图片到视频的来源关系仍保留在计划/任务记录，而不是 Asset 血缘字段。当前不阻断。
- C-07 现有 C2/C3 证据是开发机上以合成输入/回环合成 Chat 完成；不等同干净机、正式安装包、真实用户项目或质量验收。

#### D. V2.1 或以后规划（明确不纳入 V2.0 收口）

- 专业剪辑：多轨时间线、转场、变速、字幕/水印、关键帧、混音、调色、代理媒体、精确播放头/帧级编辑、批量平台预设。
- 深度创作工作流：专业分镜/视觉资产管理、角色/场景一致性工作台、局部重做/版本/采用历史、统一任务中心高级视图、模板化短剧/漫剧及电商工作流（V2.1 Professional Skill Workbench 与垂直模板，见战略 11.6）。
- Web/Server/商业化：独立 Web、企业 RBAC/多租户/协作、云同步、服务端凭据与预算、计费、对象存储与 Worker（V2.2+）。
- 多 Agent 默认协作、开放动态 Provider/未审核 Skill 市场、外部计费批量生产与移动端（战略 10.7/18.6）。

### 2.7 只读核对中发现的证据口径问题（非产品缺陷）

- `docs/a2CreativePlanV2UiSmokeAcceptance.md` 第 4 节称成功工程 “revision 14、2 角色、2 场景、4 镜头、4 素材”；但同目录 `verification/evidence/a2-creative-plan-v2-ui-20261217/data/project-success.json`（manifest SHA-256 `203a406f…bff`）实为 **revision 18、4 角色、4 场景、4 镜头、4 素材**。`plan-stuck-running-d6f37163.json` 明确是复跑同一项目时的 P1 复现，说明成功快照是在修复后再次成功执行同一计划产生的重复对象；`data/project-failure.json` 仍为 2 角色/2 场景/4 镜头/3 素材。首轮 21 步成功记录 `plan-completed-7d46ec9c.json` 与报告一致。结论：这是证据快照覆盖/文字口径问题，不是 A2 核心闭环失效，也不改变负责人已认可的 A2 结论。本轮不修改 A2 报告或证据，仅记录，后续按 B-04 做文字勘误。
- 其余 C3 证据文件的数量、哈希与 README/第 16 节一致（如 `editing-c3-20261217/evidence-manifest.json` 与 15 张截图、`main-success-summary.json` 的 SHA-256 与 ffprobe 元数据），本轮未重新封存或修改。

### 2.8 下一阶段建议与明确回答

**推荐顺序（最小且合理）：整体端到端人工验收（A-01）→ 仅修复验收暴露的断点 → 干净环境/正式 NSIS 安装包验收 → 负责人决定 V2.0 整体收口；之后才进入 V2.1。** 在此之前不建议开工 B-01/B-02 的界面或持久层改造，避免在未验证真实断点前扩大改动；它们可由负责人在整体验收后按证据决定。

1. **第二阶段距离整体交付还有多远？** 能力实现已基本齐全，未确认新的硬代码阻断；距离阶段整体交付主要是“跨阶段一次连续验收”和“干净机/NSIS 验收”两道门，而不是再拆多个功能工作包。如果把“V2.0 整体交付”按原战略 10.6/25.1 全量门禁理解，还需负责人确认第二阶段范围之外 P0 项的完成状态（A-02）。
2. **当前最大的实际缺口是什么？** 不是缺少某个算法或页面，而是 **A2 的多镜头视频输出到 C3 的 EditPlan/成片之间，没有同一工程、同一对话的一次连续真实 UI 证据**；同时 Agent 只能通用读取 `project.json` 来挑视频素材，跨阶段选材的可靠性未证明（A-01）。其次是项目全量工程内容的直接查看/编辑与项目归档可携带性（B-01/B-02）。
3. **下一项最值得实施的工作是什么？** 立即开展一次**整体端到端人工验收**（以现有构建、隔离目录、合成回环 Chat/合成媒体，默认零真实模型调用）：从新建工程 → 对话生成多镜头 Creative Plan → 审批执行 → Mock 图片/视频 → 同一对话要求剪辑这些成片镜头 → EditPlan 审批/渲染 → 播放/保存/导出 → F5/关闭重开/导出解包重开，逐项留证。只有它失败后再做针对该断点的最小修复；不要先做新模块。
4. **是否已经具备开展整体端到端人工验收的条件？** **是。** C3 已正式收口，A1/A2/C2/C3 的接口、统一 Asset、审批、渲染和恢复均已有基础；在开发机隔离环境、合成输入和回环合成模型的 V2.0 默认边界内，可直接进入整体验收。当前没有确认的接口缺失会阻止开始验收；但只有验收完成后才能宣称整条链路成立。
5. **是否有必要进行一次干净环境/正式安装包验收？** **有必要，且应在开发机整体端到端验收通过后尽快进行。** 它不必重复 C3 的每个单点用例，但应在干净 Windows x64 机器上用正式 NSIS 安装包走一遍完整创作/剪辑/恢复/导出流程，并核验安装/升级/卸载、内置 FFmpeg 与数据目录隔离。C3 的四条已知限制中“干净机/NSIS 未验”不阻塞能力收口，但属于 V2.0 对外交付前的必要门禁。
6. **哪些事情明确不应该在 V2.0 继续做？** 专业剪辑能力（多轨、转场、变速、字幕/水印、关键帧、混音、代理媒体、精确时间线）；新数据库/微服务/Worker/第二套 Asset 或任务系统；重写 Agent Core 或默认多 Agent；动态 Provider 市场/未审核 Skill；Web/企业 RBAC/云同步/商业化计费/移动端；为治理而新增管理文档或目录搬迁；在没有单独批准前继续真实供应商调用或扩展真实模型质量验证。也不应把本阶段 `B-01`–`B-03` 的体验/可携带性建议直接包装成交付阻断而提前扩围。

### 2.9 本轮结论的适用边界

- 本结论只覆盖 V2.0 第二阶段的整合状态与下一步顺序，不是重新审计 A1/A2/C2/C3，也不替代负责人对 A-02 范围对齐、B-01/B-02 是否纳入 V2.0、真实模型预算和干净机/NSIS 验收的决策。
- 所有证据来自开发机、隔离目录、合成输入、回环/模拟模型；未使用正式用户项目、未调用真实模型或供应商 API、未外发素材。
- 本轮没有实施产品代码变更；如后续发现确定的产品缺陷，仅记录证据、影响与建议，不在本轮修复。

---

## 第三部分：A-02 发布范围与门禁对齐评估（2026-12-18）

任务编号：`EVIDEO-V2-A02-RELEASE-SCOPE-ALIGNMENT`

评估状态：`EVIDEO_V2_A02_RELEASE_SCOPE_REVIEW_COMPLETE`

性质与边界：本轮只做只读调查、分析和建议；未修改产品源码、`project.json`、Agent 工具、模型调用或安装制品；未执行真实模型调用、NSIS 打包或干净机验收。以下分类均为**待负责人确认的建议**，不修改原战略目标，不构成 V2.0 发布批准或新发布基线。

### 3.1 Git、工作区与工具链基线

核对时间：2026-12-18 09:43–09:47（Asia/Shanghai）。

| 项目 | 实际值 |
| --- | --- |
| 分支 / HEAD | `V1.0.0.0_dev` / `327705043a4769e7a8b1e65765b270045d75c582` |
| 与远端 | 基于本地引用的 `origin/V1.0.0.0_dev`：领先 5、落后 0；本轮未 `fetch`，未核实远端最新状态 |
| `v1.0.0` 标签 | `ecc03f79ae6715834adbd551f82f19179a8c7762`，未移动；当前分支与标签不同 |
| 暂存区 | 为空 |
| 已跟踪修改 | 25 个文件，含 `docs/eVideoV2ImplementationPlan.md` 及 A1/A2/C2/C3/M0 相关产品与测试修改 |
| 未跟踪 | 25 个顶层条目；`git status --porcelain=v1 -uall` 展开为 156 个文件，含 V2 文档、`project`/`editing`/Creative Plan v2、M0 与脱敏证据 |
| M0 是否未提交 | 是。M0 的 `editOutput.ts`、`creativePlanError.ts`、`editPlanCard.vue`、`creativePlanCard.vue`、`verification/m0Migration.test.ts`、证据目录及文档更新均仍在未提交/未跟踪状态；最新写入为 09:33:35 |
| 并发修改核对 | 未发现独立并发写入证据：无 `.git/index.lock`，09:33:35–09:47 相关文件 mtime 未变化，运行中的 Codex/Node 进程为当前工具宿主；该判断不绝对排除其他主机或离屏操作者 |
| 工具链 | 全局 PATH 的 Bun 为 `1.3.13`；`toonflow/package.json` 锁定 `bun@1.4.4`，仓内 `.hutch/toolchains/bun/1.4.4/windows-x64/bun.exe` 实测 `1.4.4`；Node `v24.19.0`。本轮未运行安装、构建或测试；任何正式构建必须显式前置锁定 Bun，不能使用 PATH 默认版本 |
| 本轮写入 | 仅本文件顶部一行评估记录与第三部分；未改战略文档、剪辑架构文档、产品源码、证据或既有历史结论 |

### 3.2 原始 V2.0 战略目标

以 `docs/eVideoV2ProductStrategyAndRoadmap.md` 第 10、11、12、14、18、21、25 章为准，不以其顶部摘要代替历史条款：

1. **定位**：Windows 桌面优先、本地优先、文件可带走、模型可自配的 AI 视频创作工作台；服务个人创作者与 2–20 人内容小团队，差异化是项目上下文、受治理 Agent、可恢复任务和可验证产物，不是与模型厂商比拼模型。
2. **交付定义**：`V2.0 = Foundation + Creative Agent 核心体验 + 必要的产品体验升级`。原战略不把完整 Web、企业 RBAC/协作或专业 NLE 放进首交，但把 Creative Agent 核心体验、必要 UI/引导和真实桌面验证列为必须。
3. **原 P0 范围**：最小共享 contracts 与 Model Catalog 正式包/宿主接口；Agent Run/Step/Approval 最小持久化；意图、结构化计划、工具选择/执行、风险与权限、审批、进度和中间产物、失败/取消/重启恢复、`UNKNOWN` 不重提；任务中心、模型/预算状态、项目记忆、可观测性、Agent Eval；首页/项目/Agent/画布/素材/模型/任务/设置/帮助；首次启动与模型配置向导、首次创作、产品内帮助和示例项目；Desktop/Web/B/C 与 API 部署边界同步冻结。
4. **原 P1/V2.1**：Professional Skill Workbench、短剧/漫剧与电商垂直模板、局部重做/版本/采用、工作流深化和正式 Agent 评估；不是 V2.0 的补漏阶段。
5. **时间线**：V1.0.x 稳定维护 → V2.0 → V2.1 → V2.2 Web/服务端商业化 → V2.3+；没有硬性日期，但 V2.0 可作为 Windows 桌面内测/预览版独立发布，V2.1 不得补做 V2.0 已承诺的 Agent 核心体验。
6. **黄金场景完成定义**：空隔离数据目录启动 → 首次/项目进入 → 创作意图 → 结构化计划审阅/修改/批准 → 受控工具执行 → 中间产物 → 完成/采用 → 重启恢复或 `UNKNOWN` 只读处理 → 重开与证据；现有 V1 样例项目可正常打开且不被非预期改写。
7. **安全与费用**：本地回环、Origin、路径边界、DPAPI/ACL；默认不把素材发到外部；真实 Provider 调用必须明确模型、端点、数据范围和费用授权；每个 Run/Step 有 token/次数/费用上限，超限提示/停止，不静默换模型、不自动重提 `UNKNOWN`；日志不含密钥、授权头和完整私有正文。
8. **发布质量**：编译或合成测试不等于安装或真实集成；正式 Windows x64 安装包必须验证干净机器安装、启动、升级、卸载和数据保留；V1 格式、标签和用户数据不得被覆盖或静默迁移。

### 3.3 实际交付能力矩阵

判定口径：`① 已实现且有有效验收证据`；`② 已实现但仅有局部验证`；`③ 已实现但真实场景尚未验证`；`④ 尚未实现`；`⑤ 已明确决定延期或缩小范围`。一行有多项时分别标注不同侧面；合成/回环证据只在其声明边界内成立。

| # | 评估项 | 当前实际与证据 | 五类判定 |
| --- | --- | --- | --- |
| 1 | 故事、剧本、角色、场景、分镜创作 | `project.story/characters/scenes/shots` 与 Creative Plan v2 的 `writeStory/Character/Scene/Shot` 已存在；A2 与 Phase2 E2E 用回环合成 Chat 跑通 3–4 镜头；无独立剧本/分镜编辑 UI，真实模型质量与视觉一致性未验；生成内容未进入旧故事板/画布（见 3.5） | ①（合成链路）；③（真实模型质量）；④（独立编辑 UI 与旧工作台统一接入） |
| 2 | Creative Plan v2 与 Agent 执行 | A2 21 步、Phase2 E2E 17 步均完成计划→审批→依赖执行→素材采用；有失败隔离、阻塞、恢复测试；真实 LLM 意图理解与工具选择未验；无通用 Agent 引擎 | ①（回环合成范围）；③（真实 LLM）；④（通用 Run/Attempt 模型） |
| 3 | 图片与视频模型接入 | WP-05 真实验收通过 Kling Image 4.0 1 次 + Kling Video 4.5 Preview 1 次（首帧引用、预览、采用、重开）；V1 已有真实 Chat/图片/视频记录；A2/E2E 为 Mock；真实多镜头与多 Provider 质量未验 | ①（已批准的 Kling 单镜头）；③（真实多镜头/质量/覆盖度） |
| 4 | 模型配置与真实调用保护 | 本地 Model Catalog、DPAPI/ACL、静态协议白名单、Connection/Model/执行快照已有既往证据；Creative Plan 由用户确认后执行并显示模型、提示词与媒体数量；但没有应用级 Run/Step 预算、累计用量、硬停，也未实现统一 Tool Gateway 和每步过期时间 | ①（既有模型配置/凭据保护）；②（计划级审批与模型选择）；④（应用级费用上限与用量台账） |
| 5 | 工程模型与 `project.json` | `schemaVersion=1`；story/characters/scenes/shots/assets 与可选 editPlans；revision CAS、原子写、原始素材保护、Asset 哈希、ZIP 校验/migration 边界已有测试；A1 已收口；旧项目无 `project.json` 时只读兼容仅代码测试；与 V1 画布/`eVideoStudio/index.json` 的关系见 3.5 | ①（数据持久化/合成链路）；②（真实 V1 工程在 V2 UI 中打开/交互）；④（单一工程事实源接入） |
| 6 | 多镜头素材管理 | 统一 `project.assets`、`adoptMedia`、`outputAssetIds`、`origin=original/derived`、`derivedFrom`；A2/E2E 多镜头写入与采用通过 | ①（数据链路）；③（真实视觉一致性）；④（角色/场景参考绑定和可视化管理 UI） |
| 7 | EditPlan、FFmpeg 渲染与成片交付 | C2 12 项、C3 4 项、Phase2 E2E、M0 迁移修复；单轨 trim/concat/contain、固定 H.264/AAC MP4、审批摘要、真实渲染、播放、另存、定位、ZIP 导出、取消/失败/强退/重试恢复均已有证据 | ①（C1–C3 冻结范围）；⑤（专业剪辑已延期）；②（无模型空白 EditPlan、源区间预览等既有边界） |
| 8 | 工程导入、导出与迁移 | ZIP 导出、工程内容/Asset/EditPlan/成片的手工迁移与读回已验证；M0 后迁移可播放、校验哈希、Creative Plan 显示中性历史不可用；产品内无本地 ZIP 导入；Creative Plan 记录与 renderJob 不随项目包迁移 | ①（工程内容与成片迁移）；④（ZIP 导入 UI/完整运行史）；⑤（B-lite/B-02） |
| 9 | Agent Run/Step/Approval | 计划级 `approval.digest`、步骤状态、`executionRunIds`、失败/阻塞/中断状态及 EditPlan 输入快照存在；没有独立 Run/Attempt/Approval 实体，没有全局审批收件箱，也没有原战略要求的 `runId+stepId+tool+params+budget+expiry` 逐项绑定 | ①（计划级最小实现）；②（恢复与审批自动化覆盖）；④（统一 Run/Attempt/Approval 与逐项绑定） |
| 10 | 任务状态、恢复与历史 | 媒体任务 checkpoint、Creative Plan 步骤恢复、renderJob 队列/中断/显式重试/finalizing 恢复均有测试；C3 与 E2E 实测桌面重启；真实外部 `UNKNOWN` 仅自动化/Mock 覆盖，未在真实桌面实测；无全局任务中心/跨项目历史 | ①（本机步骤/媒体/渲染恢复）；③（真实外部 UNKNOWN）；④（全局任务中心/可携带历史） |
| 11 | 预算、用量与费用保护 | 模型目录和媒体任务有局部 usage/billing 字段；WP-05 仅在 ¥10 书面测试边界内使用真实模型，视频实际账单未核对，且 `WP05-REAL-01` 使成功任务的 providerData 停在 `submitting`；没有 Run/Step 预算、累计台账、超限硬停 | ②（局部元数据）；③（真实账单）；④（应用级预算/用量/硬停） |
| 12 | 首次使用引导、帮助和示例 | Windows 首次页只有 eVideo 欢迎与“开始使用”；`guideBook` 是静态创作提示；首页已有新建/最近项目/模板复制；没有首次启动向导、模型配置向导、首次创作连续引导、示例项目闭环或版本绑定帮助中心 | ②（基础欢迎/静态帮助/模板）；④（完整首用与示例闭环） |
| 13 | 共享 contracts 与 API 边界 | `packages/modelCatalog` 是可被多 app 相对引用的共享目录，但不是带 `package.json`/exports 的正式包；`project` schema 位于 server；无统一 `Project/Asset/Run/Step/Approval/ModelRef/Usage` DTO 包；Web/Server/B/C 战略只有文档，无负责人评审记录 | ②（Model Catalog 目录内共享）；④（统一 contracts/API DTO 与跨端评审）；⑤（可作为 V2.2 前置延期） |
| 14 | V1 项目兼容 | `v1.0.0` 标签未动；`projectModel.test.ts` 覆盖旧项目无 `project.json` 时只读、不自动写入；但未在正式 V2 构建/干净机中实际打开真实 V1.0.0 样例项目；V1 故事板仍读画布节点和 `eVideoStudio/index.json`，不读 `project.json` | ②（代码级只读兼容测试）；④（V1 真实项目 V2 UI 实测与双轨统一） |
| 15 | 正式发布与安装质量 | V1 已有 NSIS 构建产物与静态/合成检查，但安装验收 `NOT VERIFIED`，第二台机器 `PENDING_SECOND_MACHINE_ACCEPTANCE`；V2 当前只有桌面 `tar.zst` 构建，无正式 V2 NSIS、无干净机验收；应用标识仍为 `local.evideo.desktop`，默认版本仍为 `1.0.0` | ②（V1 构建/静态检查）；④（V2 正式 NSIS、干净机、升级/卸载和 V1→V2 回退） |
| 16 | 安全边界（本轮抽取） | 本地回环网关精确方法白名单、`network:none` 约束、工作区路径/哈希校验、DPAPI/ACL 及脱敏证据已有既往验收；不把合成边界外推为真实外部安全验收 | ①（已测本机边界）；③（真实供应商/多端边界未验） |
| 17 | 验证工具与 Agent Eval | `verification/evideoVerify.ts`、`desktopSandbox.ts`、证据封存/清单校验已复用；M0 前回归 82 pass（Bun 1.4.4）+ 13 pass（Node 策略）；未发现独立 Feature Map 文件或原战略要求的 Agent Eval 基线/阈值体系 | ②（现有验证工具与定向回归）；④（Feature Map/Agent Eval 体系） |

### 3.4 原始 P0/P1 门禁重新分类

分类为建议；括号内“若…则…”表示该决定依赖负责人对发布模式的批准，不能自动视为通过。

| # | 原始门禁 | 建议分类 | 依据与最小处置 |
| --- | --- | --- | --- |
| 1 | 原 V2.0 全量定义（10.6/25.1） | `P0_SCOPE_ADJUSTMENT_REQUIRED` | 当前 Phase2 是纵向切片，既增加了最小成片，也未覆盖任务中心、共享 contracts、预算、完整引导等；负责人必须确认“V2.0 受控内测”的缩小定义，否则不能称 V2.0 完整通过 |
| 2 | 原非目标“完整时间线/成片不属于 V2.0” | `P0_SCOPE_ADJUSTMENT_REQUIRED` | 实际 C2/C3 已验收最小单轨成片；建议承认其为 V2.0 子集，不重开 C3，也不扩成专业 NLE，但需正式回写范围差异 |
| 3 | 至少一个真实桌面连续黄金场景（A-01） | `ACCEPTED` | `phase2-e2e-20261217` 已在同一工程/同一对话完成 Mock 多镜头→EditPlan→成片→导出→重启；开发机合成边界，不等于干净机验收 |
| 4 | 计划可审阅/修改/批准、受控执行、进度/中间产物 | `ACCEPTED` | A2/C3/E2E 有桌面证据；Creative Plan 与 EditPlan 均有审批摘要和后端状态校验 |
| 5 | 强制 Tool Gateway 与 `runId+stepId+tool+params+budget+expiry` 审批绑定 | `P0_SCOPE_ADJUSTMENT_REQUIRED` | 当前是“计划级摘要 + 后端复核”，无过期时间、无预算、无每步独立审批/收件箱；建议 V2.0 接受计划级并在付费前升级，或明确延后 |
| 6 | 通用持久化的 Run/Step/Attempt/Approval/Artifact | `P0_SCOPE_ADJUSTMENT_REQUIRED` | 文件型 `creativeRuns`/`renderJobs` 保存计划和步骤状态，但无独立 Run/Attempt/Approval 实体；需接受“项目内最小计划状态机”口径，不能声称已实现通用任务平台 |
| 7 | 重启/取消/中断恢复，`UNKNOWN` 不自动重提 | `ACCEPTED`（合成/自动化）；真实外部 `UNKNOWN` 见下 | Creative Plan 与 renderJob 已有桌面/自动恢复证据；真实外部 `UNKNOWN` 仅 Mock/自动化覆盖 |
| 8 | 真实外部 `UNKNOWN` 真实桌面实测 | `P1_KNOWN_LIMITATION` | 当前无真实超时/未知实例；默认内测若只用合成模型可带限制，真实付费内测前必须补验 |
| 9 | 全局/项目任务中心、审批收件箱、跨项目任务历史 | `V2.1_DEFERRED` | 当前计划卡、EditPlan 卡、节点任务状态已覆盖单项闭环；完整中心属于体验增强，不是首版安全/交付阻断 |
| 10 | Agent Eval 黄金集、指标阈值、Feature Map | `V2.1_DEFERRED` | 现有 82+13 项定向验证和证据可支持首版；原 20 个黄金任务和独立 Feature Map 没有当前交付必要性 |
| 11 | 项目记忆与结构化内容直接编辑 | `P1_KNOWN_LIMITATION` | `project.json` 内容存在，但无 B-01 的项目总览/直接编辑；内部测试可经计划/Agent 或 REST，外部普通用户应补 |
| 12 | 本地 Model Catalog、DPAPI/ACL、Kling 单镜头真实调用 | `ACCEPTED` | 前期模型目录/凭据证据与 WP-05 单镜头真实验收可用；不把单镜头通过外推到多镜头真实质量 |
| 13 | Model Catalog 正式包/exports/宿主接口 | `V2.1_DEFERRED` | 当前 `packages/modelCatalog` 以相对路径共享，Windows 单端尚无消费障碍；抽成正式包在 Web/服务端立项时再做，避免为门禁制造抽象 |
| 14 | 每 Run/Step 预算、累计用量台账、超限硬停（应用内） | 默认合成内测：`P0_SCOPE_ADJUSTMENT_REQUIRED`；若开放付费模型内测：`P0_RELEASE_BLOCKER` | 当前计划卡显示模型/数量但不显示费用上限，后端无预算锁与累计台账；不能把这条降为普通已知限制。默认合成内测必须书面排除付费，付费内测必须先实现并复验 |
| 15 | `WP05-REAL-01` 账单/providerData 持久化与视频实际账单 | 非付费内测：`P1_KNOWN_LIMITATION`；付费内测：`P0_RELEASE_BLOCKER` | 成功任务仍可能 `providerData.phase=submitting`，无 `providerTaskId/billing`；视频扣费未经账户核对。付费版必须先关闭并核对实际账单 |
| 16 | 真实 LLM 规划、多镜头真实生成、Prompt Skill 真实质量 | `P1_KNOWN_LIMITATION` | 全部真实质量未验证；默认合成/独立授权测试边界，不能宣称真实模型效果通过 |
| 17 | 首次启动向导、模型配置向导、首次创作、产品内帮助、示例项目 | `P1_KNOWN_LIMITATION`（内部指定测试者）；公开自助内测则 `P0_SCOPE_ADJUSTMENT_REQUIRED` | 当前只有欢迎页、静态指南和模板复制；内部测试配合发布说明/操作指引可接受；面向外部新用户前必须补 |
| 18 | `project.json` 与 V1 故事板/画布/`eVideoStudio` 的统一 | `P0_SCOPE_ADJUSTMENT_REQUIRED` | 新发现：Creative Plan 只写 `project.json`，V1 故事板读画布节点和 `eVideoStudio/index.json`，两者无映射；不解决将背离“项目上下文可复用”。负责人须选最小桥接或把 V2.0 明确限定为 AI 卡片预览 |
| 19 | V1 项目格式、真实 V1 项目打开、V1→V2 同身份升级与回退 | `P0_RELEASE_BLOCKER` | 只有代码级无 `project.json` 只读测试；没有 V2 UI 实际打开 V1.0.0 样例、升级保留与回退证据；V2 仍沿用 `local.evideo.desktop`/stable 安装位置且默认版本 1.0.0，风险不能靠推断关闭 |
| 20 | 工程内容、Asset、成片在迁移后的恢复（M0） | `ACCEPTED` | M0 已验证成片按 Asset 路径/SHA-256 恢复、缺失/篡改阻断、Creative Plan 404 中性提示且无自动重渲染 |
| 21 | Creative Plan/renderJob 随包携带、本地 ZIP 导入 UI、“文件可带走”的完整承诺 | `P0_SCOPE_ADJUSTMENT_REQUIRED` | M0 已消除无法理解的 404/播放失效，但运行历史仍不迁移、无 ZIP 导入；负责人必须把承诺缩小为“工程内容/素材/成片可带走”，或另批 B-lite/B-02/B-03 |
| 22 | 正式 Windows x64 安装包与干净机安装/启动/升级/卸载/数据保留验收 | `P0_RELEASE_BLOCKER` | V2 无正式 NSIS；V1 安装器 `installVerified=false` 且第二台机仍未验；卸载保留模型目录只有静态检查；干净机完整黄金场景、V1 升级/回退和进程清理未执行 |
| 23 | V1 `v1.0.0` 标签与稳定基线保护 | `ACCEPTED` | 标签仍指向 `ecc03f7`，分支未重置、未覆盖历史；V1 自身第二台机验收仍单列，不被 V2 验收替代 |
| 24 | 本机安全边界（回环、路径、哈希、DPAPI/ACL、脱敏日志） | `ACCEPTED`（已测边界） | 既往验收与定向测试覆盖本机边界；不推出真实外部 Provider 或未来多端安全已验 |
| 25 | Desktop/Web/B/C 战略、API/服务端/Web 独立部署基础条件负责人评审 | `V2.1_DEFERRED` | 与 Windows 受控内测无直接交付关系；作为 V2.2 前置保留，不建议在 V2.0 为它扩围 |

### 3.5 必须阻止发布的风险及理由

#### 硬阻断（关闭前不得发布可安装的 V2.0 内测版）

1. **正式 V2 安装、升级、卸载与干净机全链路缺失**。当前 V2 只有开发机构建归档 `tar.zst`，无正式 NSIS；V1 安装器记录为 `installVerified=false`，第二台 Windows 机器仍 `PENDING_SECOND_MACHINE_ACCEPTANCE`；卸载“保留数据/模型配置”只有静态证据。V2 又沿用 `local.evideo.desktop`、`stable` 和默认版本 `1.0.0`，若直接打包会在同一安装目录覆盖 V1。必须构建独立 V2 版本号/构建标识的正式安装包，并在干净 Windows x64 虚拟机验证安装、启动、内置 Bun/FFmpeg/WebView2、3 次独立合成黄金流程、V1 样例、V1→V2 升级、回退 V1、默认卸载保留数据、删除数据选项边界和无残留进程。
2. **`project.json` 与 V1 工作台是两个未打通的工程世界**。代码核对显示：Creative Plan/EditPlan/Agent 读写 `project.json`；V1 故事板读取画布文本节点，主体/版本/集读取 `eVideoStudio/index.json`。没有代码把 `writeStory/Character/Scene/Shot` 的结果投影到画布/故事板，也没有 V1 页面读取 `project.json`。因此用户在 AI 对话中生成的故事/角色/镜头不会出现在现有故事板；在 V1 故事板中的修改也不会更新 `project.json`。这违反“项目上下文可复用”和“一个统一工程”的产品承诺，并带来双源漂移。发布前负责人必须二选一：批准最小桥接（只做当前需要的显示/写入契约，不建新架构），或明确把 V2.0 限定为“AI 对话卡片路径的内部预览”并向测试者披露 V1 页面不反映这些对象。未决定前不能宣称统一工作台。
3. **真实付费模型内测的费用保护不足**。当前可证明的只是 WP-05 单镜头测试边界：1 图 + 1 视频、¥10 上限、人工审批、无自动重试。应用内没有 Run/Step 预算、累计用量台账、超限硬停或计划卡费用上限；`WP05-REAL-01` 还使成功任务缺少 `providerTaskId/billing` 持久化；视频实际账单未从账户确认；真实 `UNKNOWN` 未实测。若 V2.0 只是不附平台密钥的内部预览，也必须明确“真实模型调用属单独授权的实验，不是默认内测能力”；若面向测试者开放自配模型付费调用，则按 `P0_RELEASE_BLOCKER` 处理，先关闭上述缺口再发布。

#### 范围/承诺待负责人决定（未确认前不得称为“已对齐”）

4. **“项目文件可带走”的承诺大于当前可迁移范围**。M0 后工程内容、Asset、EditPlan 输出成片可迁移并正确播放；但 Creative Plan 记录和 renderJob 仍是本机 `dataDir` 运行历史，不随 ZIP 走，产品内也没有本地 ZIP 导入 UI。建议把承诺明确为“工程内容、素材和成片可带走；本机运行历史不随包迁移”，并写入手册/发行说明；若坚持完整历史可带走，则必须先批准 B-lite/B-02/B-03，不能只作为一句口径带过。
5. **范围基线尚未批准**。当前实际范围比原战略多了已验收的最小成片，少了任务中心、共享 contracts、预算/用量、完整首次引导、Agent Eval 等原 P0。未取得负责人对“收缩/扩展后的 V2.0”批准前，不能把 Phase 2 的验收等同于原 V2.0 全量门禁通过；也不要为了凑齐旧条目机械扩大范围。
6. **共享 contracts/全局任务中心在当前阶段确有过度设计风险**。对于单机 Windows、单主 Agent、单用户流程，当前 `project.json` + 现有计划/渲染卡 + 本地工具已足以证明核心价值；在第一个 Web/服务端消费者出现前抽 `packages/contracts`、全量 DTO/状态/事件和全局任务中心，是把基础设施目标置于用户价值之前。建议明确后移到 V2.1/V2.2，并以最小范围记录延迟；不要新增平行规划体系或新数据库。

### 3.6 建议延期到 V2.1（或更后）的范围

- 全局/跨项目任务中心、审批收件箱、跨项目历史与成本筛选；保留 V2.0 的计划卡/渲染卡/节点状态即可。
- 项目结构化内容总览与直接编辑（B-01）、角色/场景参考绑定与视觉一致性工作台、版本/局部重做。
- Creative Plan/renderJob 运行历史随项目携带（B-lite/B-02）、本地 ZIP 导入 UI（B-03）；V2.0 先以明确说明 + 手工解压路径承载。
- 完整首次启动/模型配置向导、产品内版本化帮助中心与示例项目闭环；V2.0 用发行说明和测试者操作指引支撑内部内测。
- Agent Eval 黄金集、指标阈值与 Feature Map；保留当前 `verification/` 工具和定向证据即可。
- 正式统一 contracts/Model Catalog package 与 Web/Server/B/C 战略评审：建议归入 V2.2 Web/服务端前置，不在 V2.1 机械前置。
- Professional Skill Workbench、短剧/漫剧/电商模板、多轨/转场/变速/字幕/关键帧/混音/代理媒体等既定 V2.1 专业能力。
- 多镜头真实模型质量、Prompt Skill 真实质量、真实外部 `UNKNOWN` 桌面实测；仅在单独授权后开展，不算 V2.0 默认通过条件。

### 3.7 建议的最小 V2.0 发布方案

#### 建议定位

**V2.0 Windows x64 受控内测版（AI 多镜头创作 + 最小单轨成片闭环预览）**：面向内部指定测试者少量分发，不宣传为完整平台、通用剪辑器、公开自助版或商业版。它承接已收口的 A1/A2/C1–C3/E2E/M0；不重新打开这些验收，也不追加新架构。

#### 必须完成的最小功能与质量门禁

1. **负责人先确认范围基线**：确认本方案定位、实际范围新增最小成片、原战略若干 P0 延期项，以及下述数据/迁移承诺调整；未确认前不写“V2.0 全量通过”。
2. **一条可连续复现的合成黄金路径**：新建工程 → 回环合成 Chat 生成 Creative Plan v2 → 用户修改/批准 → Mock 图片/视频 → 统一 Asset/镜头采用 → 同一对话从已生成镜头提交 EditPlan → UI 修改/批准 → 本地 FFmpeg → 播放/另存/导出 ZIP → F5/关闭重开/重启恢复；在干净机隔离数据目录至少连续 3 次独立运行通过，并验证无重复提交、无自动重渲染、无遗留进程。
3. **工程数据一致性决定**：若面向普通内测测试者，至少完成 `project.json` 与现有故事板/画布的最小读取/写入接入，或明确 V2.0 仅预览 AI 卡片路径并在启动/说明中标注；不得让两个工程事实源无提示并存。新增只做最小桥接，不建新编辑器框架/数据库/第二套 Asset。
4. **V1 与迁移安全**：用脱敏的 V1.0.0 样例项目在 V2 构建中实际打开，确认画布、`eVideoStudio`、会话未被非预期改写；验证 M0 的迁移行为、缺失/哈希不符阻断与 Creative Plan 中性历史提示；在发行说明中明确“运行历史不随包迁移、需手工解压/选择目录、无本地 ZIP 导入 UI”。若负责人不接受此承诺，则先批 B-lite/B-02/B-03 再发布。
5. **正式 Windows x64 安装包与干净机验收**：
   - 固定 Bun `1.4.4`、NSIS 3.13，使用独立 V2 版本号与构建标识（不得继续以 `1.0.0` 冒充 V1），优先离线完整安装包，保留安装包/载荷哈希和构建收据；
   - 干净 Windows 10/11 x64 虚拟机、不含 Bun/Node/Git/开发依赖、全新用户目录、无开发机模型库/项目和凭据；保留快照；
   - 验证 Setup 启动、开始菜单启动、版本/构建标识与安装包一致、内置 FFmpeg/WebView2/运行时可用；
   - 在同一身份 `local.evideo.desktop` 下验证 V1→V2 覆盖升级保留项目/画布/设置/模型配置，并验证故障时重装 V1.0.0 的回退路径；不向当前开发机的已安装 V1 试装；
   - 默认卸载确认 `data` 保留、模型配置中心数据始终保留；勾选删除数据时确认只按安装器文案处理且不清除模型配置；验证无残留进程；全部结果留截图、脱敏日志、状态、哈希和清理记录。
6. **费用与安全边界**：V2.0 默认合成内测不附带平台付费凭据；真实模型使用只按 3.7 下一节单独授权，不算默认功能，不把单次 WP-05 证据写成多镜头真实能力。确认本地回环网关、路径/哈希校验、DPAPI/ACL 在最终安装包中仍有效，完整流程无意外外发、日志无密钥/正文。
7. **发行材料与证据封存**：一页准确的发行说明/已知限制/操作指引、V1/V2 关系、数据保留策略、构建与验收摘要；证据目录用既有 `evideoVerify seal`/`verify-manifest` 封存；负责人明确签收后方可发布。

#### 可以接受的已知限制（必须披露）

- 仅单视频轨、按顺序 trim/concat、固定画幅 `contain`、固定 H.264/AAC MP4；不是专业剪辑器。
- 没有全局任务中心、完整运行历史可携带性、本地 ZIP 导入 UI；没有独立故事/角色/分镜编辑 UI 和完整首次使用向导。
- 默认验收使用合成媒体和回环 Chat；真实 LLM 规划、多镜头真实质量、Prompt Skill 真实效果和真实 `UNKNOWN` 桌面体验未证明。
- `WP05-REAL-01`、视频实际账单与真实多镜头未验；若本版不开放真实付费模型，必须写明其不属于 V2.0 内测承诺。
- 不包含 Web/服务端、企业 RBAC/协作、云同步、商业化计费、移动端或专业后期能力。

#### 真实模型测试的最低费用保护要求

- 默认 V2.0 验收与内测只用合成/回环，不调用真实模型、不产生供应商费用；真实模型只能作为另批任务，不能默认继承内测发布授权。
- 若只做一次受控真实模型测试，至少需要：书面明确测试人/环境/供应商/模型/用例、图片/视频各自最多次数、时长/超时、最大费用、停止条件和账户；使用测试账户并设账户级硬上限；人工逐步确认；不得批量或并发；任何 `UNKNOWN` 只查询不重提；结束后核对真实账单并留存脱敏摘要。
- 若要让内测用户自行配置模型并真实计费，V2.0 必须先具备：没有平台付费额度/密钥、仅 BYOK；计划卡显示模型、数量、估算费用/上限；后端按计划/运行强制次数与费用上限，超限拒绝且可停止；持久化 usage/billing 台账并修复 `WP05-REAL-01`；真实外部 `UNKNOWN` 不自动重提的桌面复验。未满足前，主动开放付费模型应判为 `P0_RELEASE_BLOCKER`，不得降级成普通已知限制。

### 3.8 仍需负责人决策的问题

1. 是否批准把本次 V2.0 收缩为 **Windows x64 受控内测版（AI 多镜头 + 最小单轨成片）**，接受其不是原战略全量 P0 平台？建议：是。
2. 是否接受 C2/C3 已验收的最小单轨成片纳入 V2.0，并明确不扩展为专业剪辑？建议：是。
3. V2.0 首次内测是否默认只做合成/回环；真实模型/付费调用是否另行批准？建议：默认合成；真实调用另批。
4. 是否批准最小桥接，让 `project.json` 生成内容在现有故事板/画布可见/可继续编辑；还是明确只发布 AI 卡片路径的内部预览并披露限制？建议：面向更广测试者前完成最小桥接。
5. 是否接受“工程内容/素材/成片可迁移，运行历史不随包迁移，ZIP 由用户手工解压打开”的承诺调整？建议：接受并写明；否则另批 B-lite/B-02/B-03。
6. 是否同意将全局任务中心、共享 contracts/Model Catalog package、Agent Eval/Feature Map、完整首次引导后移到 V2.1/V2.2，而不是 V2.0 门禁？建议：同意。
7. 是否接受同身份 `local.evideo.desktop` 的 V1→V2 覆盖升级路径，并要求干净机验证升级与回退；还是另立独立 beta 通道？建议：先按同身份验证升级/回退，避免为渠道另做架构改动。
8. V1.0.0 第二台机验收尚未完成：是否作为独立 V1 发布事项继续跟踪，不把 V2 验收写成 V1 通过？建议：是。
9. 若未来要开放真实模型内测，是否同意先完成费用上限/usage 台账/`WP05-REAL-01` 后再单独审批预算与次数？建议：是。

### 3.9 推荐的下一步实施顺序

1. 负责人先审阅本第三部分并回答 3.8；批准后只在本文追加决策记录，不新建平行规划体系，也不改写战略历史。
2. 按负责人选择确定工程数据边界：若要求统一工作台，另立最小桥接任务并限定范围；若只做内部预览，则在说明与测试手册中明确 V1 故事板/画布不反映 `project.json` 对象。
3. 若决定开放任何真实付费内测，先修复 `WP05-REAL-01` 并补最小预算/用量硬保护；若维持默认合成，则在发布说明中明确真实模型不属于本版内测能力。
4. 另批正式打包：锁定 Bun 1.4.4、确定独立 V2 版本/构建标识、在隔离工作区生成 Windows x64 NSIS 离线包并记录哈希。
5. 在干净 Windows x64 虚拟机执行 3.7 的安装/升级/卸载/V1 样例/3 次黄金流程/回退验收；仅在失败处做最小修复并复验。
6. 证据封存、负责人签收后发布 V2.0 受控内测版；之后才进入 V2.1 范围规划（任务中心、项目编辑、可携带历史、专业工作流等）。

### 3.10 结论与适用边界

当前实际交付是一个已有真实价值证据的 **AI 多镜头创作 + 最小成片闭环纵向切片**，不是原战略定义的完整 V2.0，也不具备直接面向普通内测用户发布的条件。它可以成为合格的 V2.0 受控内测版，前提是负责人明确批准缩小后的范围，并优先关闭：正式安装/干净机与 V1 升级安全、`project.json` 与 V1 工作台双轨、真实付费模型费用保护（若启用）、运行历史可携带性承诺四项；其余过时或超前的 P0 不机械扩围。

本轮未运行构建、测试、安装、真实模型调用或打包；未修改产品源码；所有“未验证/未运行/未知”均不作为通过证据。负责人审阅并明确批准下一步前，不自动进入实施。

---

## 第四部分：负责人范围决策记录（2026-12-18）

任务编号：`EVIDEO-V2-SCOPE-DECISION-01`

### 4.1 决策基本信息

| 项目 | 内容 |
| --- | --- |
| 任务编号 | `EVIDEO-V2-SCOPE-DECISION-01` |
| 决策日期 | 2026-12-18（Asia/Shanghai） |
| 决策来源 | `EVIDEO_V2_A02_RELEASE_SCOPE_REVIEW_COMPLETE`（见第三部分；负责人已正式审阅并批准其评估建议） |
| 正式范围状态 | `EVIDEO_V2_SCOPE_APPROVED_FOR_CONTROLLED_BETA` |
| 基线仓库状态 | 分支 `V1.0.0.0_dev`，HEAD `327705043a4769e7a8b1e65765b270045d75c582`；基于本地引用的 `origin/V1.0.0.0_dev` 领先 5、落后 0（未 fetch）；未暂存、未提交、未推送 |

性质与边界：本部分只把负责人已批准的决策固化到规划文档，并记录尚待完成的发布准备门禁。它不是 V2.0 发布批准或发布通过，不表示 R1–R6 已完成；本轮未实施产品功能，未修改任何产品源码、`project.json` schema 或 Creative Plan/EditPlan/renderJob 状态机，未实施数据桥接或费用系统，未开放或执行真实模型调用，未执行正式 NSIS 打包或干净机验收，未提交或推送 Git，未自动进入后续实施阶段。

范围调整声明：`EVIDEO_V2_SCOPE_APPROVED_FOR_CONTROLLED_BETA` 是负责人于 2026-12-18 对原战略 V2.0 范围的正式收缩与调整。原战略目标、原 P0/P1 条目与既有历史结论保留在第一至第三部分及 `docs/eVideoV2ProductStrategyAndRoadmap.md`，不删除、不改写为“原战略一开始就是现在的范围”；凡与本部分 D01–D08 不一致的旧 V2.0 范围或门禁表述，以本部分为当前范围基线。D01–D08 是对第三部分 3.8 待决策问题的正式答复；第三部分原文作为评估历史记录保留。

### 4.2 负责人正式决策（D01–D08）

以下决策已经负责人明确批准，不再作为待讨论建议。

#### D01：V2.0 产品范围

批准将 V2.0 收缩定义为：`eVideo V2.0 Windows x64 受控内测版`。

- 产品定位：AI 多镜头创作 + 最小单轨成片闭环。
- 面向少量指定测试者；不宣传为完整视频创作平台、公开自助产品或专业剪辑器。

#### D02：剪辑能力

批准将 C2/C3 已完成的最小单轨成片能力纳入 V2.0，包括：

- 多镜头合并。
- 基础 Trim。
- 结构化 EditPlan。
- 用户审批。
- FFmpeg 渲染。
- 成片播放、另存和工程导出。

专业多轨剪辑、复杂转场、关键帧、变速等延期到 V2.1 或以后。不得重新打开已验收的 C1/C2/C3 架构和实现。

#### D03：模型调用

第一轮受控内测默认仅允许合成/回环模式：

- 不附带平台付费凭据。
- 不默认开放真实付费模型调用。
- 不允许普通测试者通过 UI、Agent 工具或其他正常入口意外触发未授权的真实付费调用。
- 真实模型测试必须由负责人另行审批；审批前明确模型、调用次数、执行人、超时、最大费用、账户硬上限和停止条件。
- 不得自动重复提交存在 `UNKNOWN` 状态的真实外部任务。
- 费用硬保护、账单追溯和 `WP05-REAL-01` 修复完成前，不开放不受控的付费模型内测。

注意：本轮只记录范围和发布门禁，不实施费用系统。

#### D04：工程数据边界

批准 V2.0 暂不实现 V2 原生工程与 V1 工作台的完整双向数据桥接，并明确以下边界：

1. V2 原生工程以 `project.json` 为权威数据源。
2. V1 故事板、画布文本节点和 `eVideoStudio/index.json` 暂不与 V2 原生工程双向同步。
3. 在 V2 中创建或修改的故事、角色、场景和镜头，不承诺自动反映到 V1 故事板。
4. 在 V1 故事板中修改的内容，不承诺自动更新 V2 的 `project.json`。
5. 不得静默覆盖、自动迁移或丢弃另一套数据。
6. 不得在 UI 或发行说明中宣称两套工作台已经实现统一工程事实源。

如果现有 UI 容易造成用户误解，后续发布准备阶段必须评估最小必要的入口限制、提示或说明。本轮不实施数据桥接，也不自动修改产品 UI。

#### D05：工程迁移承诺

批准 V2.0 采用以下迁移承诺：

- 工程结构化内容、原始素材、派生素材和最终成片可以随工程导出。
- Creative Plan、renderJob 等运行历史不承诺随 ZIP 迁移。
- V2.0 暂不提供本地 ZIP 导入 UI。
- M0 已实现的迁移后成片恢复、SHA-256 完整性校验和 Creative Plan 历史不可用提示必须保留。
- 不得将“工程内容和成片可带走”扩大宣传为“所有运行历史完整迁移”。

B-lite、B-02、B-03 不纳入 V2.0 必须交付范围。

#### D06：明确延期项目

以下项目延期到 V2.1 或更后版本：

- 全局任务中心。
- 全局审批收件箱。
- 完整首次启动和模型配置向导。
- 完整帮助中心和示例项目闭环。
- Agent Eval。
- Feature Map。
- 正式共享 contracts package。
- 面向 Web、Server、B/C 的完整边界抽象。

延期不代表永久取消，后续根据实际产品需求重新规划。不得为了满足原战略中的旧 P0 条目而机械扩大 V2.0。

#### D07：安装和升级策略

批准采用两阶段策略。

第一阶段：隔离 V2 验收。

- 使用独立 V2 构建身份和版本标识。
- 使用隔离安装环境及 dataDir。
- 不得覆盖现有 V1 正式安装和用户数据。
- 正式 NSIS 和干净 Windows x64 验收之前，不能宣布 V2.0 发布就绪。

第二阶段：独立升级兼容验收。

- 验证 V1→V2 同身份升级。
- 验证 V2→V1 回退。
- 验证升级后 V1 用户数据安全。
- 验证卸载保留用户数据及模型配置。
- 验证重新安装后恢复工程。
- 验证无残留进程和异常文件。

必须区分：安装程序回退成功、用户数据回退成功、旧版本能够正确读取数据；不能以其中一项代替另外两项。

V1 第二台机器验收继续独立跟踪，不得由 V2 验收代替。

#### D08：真实模型费用门禁

再次明确：费用硬保护、账单追溯和 `WP05-REAL-01` 修复完成之前，不开放不受控的真实付费模型内测。

真实模型测试属于独立审批事项，不自动包含在 V2.0 第一轮受控内测中。

### 4.3 原有验收状态保留

以下为既有记录，本轮不重新验收、不改写其历史结论；所有证据仍限定在各自声明的开发机、隔离目录、合成输入和回环模型边界内，不替代正式 NSIS/干净 Windows x64 验收。

| 工作 | 保留的验收/实施状态 |
| --- | --- |
| A1 统一创作工程模型与持久化 | 已正式收口（原 `EVIDEO-V2-PHASE2` 记录），本轮不重审 |
| A2 Creative Plan v2 与桌面 UI 验收 | `A2_UI_SMOKE_TEST_PASSED_WITH_LIMITATIONS`；报告建议状态 `A2_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS` |
| C1 剪辑工程调查与设计 | `EVIDEO_V2_C1_RESEARCH_COMPLETE_WITH_OPEN_DECISIONS`（历史设计输入） |
| C2 剪辑工程核心 | `EVIDEO_V2_C2_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS` |
| C3 剪辑体验与真实桌面端到端验收 | `EVIDEO_V2_C3_ACCEPTED_WITH_KNOWN_LIMITATIONS`；剪辑能力 `EVIDEO_V2_EDITING_CAPABILITY_ACCEPTED_WITH_KNOWN_LIMITATIONS` |
| 第二阶段端到端人工验收（E2E） | `EVIDEO_V2_PHASE2_E2E_ACCEPTED_WITH_LIMITATIONS` |
| M0 项目迁移恢复最小修复 | 正式接受状态（2026-12-18）：`EVIDEO_V2_M0_ACCEPTED_WITH_KNOWN_LIMITATIONS`；实现记录 `EVIDEO_V2_M0_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS` 与已知限制保留，见 `docs/eVideoV2EditingArchitecture.md` 第 19 节 |
| 第一阶段（WP-01–WP-07，历史） | `V2_PHASE1_ACCEPTED_WITH_KNOWN_LIMITATIONS`（保留在第一部分） |

### 4.4 V2.0 必须完成的发布门禁（R1–R6）

以下事项为尚待完成的发布准备工作；截至 2026-12-18 均未完成，本轮未执行任何一项，也不因 A-02 评估完成或范围获批而视为通过。

> 2026-12-22 状态更新（不重开已冻结结论，见第七部分 7.3）：R1、R2、R3 已完成负责人验收并冻结；R4、R5、R6 无新增验收记录，仍按未完成处理。V2.0 另新增用户体系阶段 U1–U5（负责人 2026-12-22 确认，见第七部分），属于对外发放安装包体验前的 V2.0 主线，不是可选项或延期事项；R4–R6 与用户体系阶段的先后顺序见 7.5 与 7.6。

#### R1：产品功能和工程数据

- V2 原生工程与 V1 故事板的边界明确（D04）。
- 必要的 UI 入口提示或限制完成评估。
- V1 项目真实样例打开验证。
- 验证 V1 文件不被静默改写。
- 已完成的 A1/A2/C1/C2/C3/E2E/M0 验收结果继续有效。

#### R2：默认模型安全

- 第一轮受控内测默认使用合成/回环。
- 核实真实付费模型调用是否存在可绕过 UI 的正常入口。
- 未授权时必须阻止真实付费调用。
- 不允许 `UNKNOWN` 任务自动重复提交。
- 不得在发行包中暴露平台付费凭据。

#### R3：构建和安装

- 正式构建固定使用 Bun 1.4.4。
- 明确 V2 独立版本号、buildHash 和安装身份。
- 正式 NSIS 安装包。
- 干净 Windows x64 环境安装验收。
- 内置 FFmpeg、WebView2 和必要运行依赖验证。

#### R4：功能黄金流程

在干净 Windows x64 环境中至少三次独立完成：

新建工程 → 合成 Chat → Creative Plan v2 → 审批 → 图片/视频 Mock 生成 → Asset 登记 → EditPlan → 审批 → FFmpeg 渲染 → 播放 → 另存 → 工程导出 → F5/关闭重启/恢复。

同时验证工程隔离和素材完整性。

#### R5：V1 兼容及升级回退

- V1 真实样例打开。
- V1 文件和用户数据不被静默改写。
- V1→V2 升级。
- V2→V1 回退。
- 数据恢复和卸载保留。
- 无残留进程和异常文件。

#### R6：发行说明

必须清楚披露：

- V2 原生工程与 V1 故事板尚未双向同步。
- Creative Plan/renderJob 运行历史不随 ZIP 迁移。
- 暂无本地 ZIP 导入 UI。
- 第一轮内测默认仅合成/回环。
- V2.0 剪辑能力属于最小单轨成片，不是专业剪辑器。

### 4.5 V2.1 或更后明确延期的范围

明确不纳入 V2.0 必须交付范围、延期到 V2.1 或更后：

- 专业剪辑：多轨剪辑、复杂转场、关键帧、变速等（D02）。
- V2 原生工程与 V1 工作台的完整双向数据桥接（D04）。
- Creative Plan/renderJob 运行历史随 ZIP 迁移、本地 ZIP 导入 UI：B-lite、B-02、B-03（D05）。
- 全局任务中心、全局审批收件箱、完整首次启动和模型配置向导、完整帮助中心和示例项目闭环、Agent Eval、Feature Map、正式共享 contracts package、面向 Web/Server/B/C 的完整边界抽象（D06）。
- 真实付费模型内测与真实模型测试：不自动包含在 V2.0 第一轮受控内测中，须按 D03/D08 另行审批，并先完成费用硬保护、账单追溯和 `WP05-REAL-01` 修复。

延期不代表永久取消，后续根据实际产品需求重新规划。

### 4.6 尚未完成的发布准备工作

- R1–R6 全部尚未完成：工程数据边界与 UI 入口评估、V1 真实样例打开与不被静默改写验证、默认模型安全核实、独立 V2 版本号/buildHash/安装身份、正式 NSIS 与干净 Windows x64 安装验收、三次独立黄金流程、V1 兼容及升级回退、发行说明披露。
- V2 原生工程与 V1 工作台的最小必要入口限制、提示或说明尚未评估与实施（D04）。
- 真实付费模型调用是否存在可绕过 UI 的正常入口尚未核实；费用硬保护、账单追溯和 `WP05-REAL-01` 修复尚未完成（D03/D08）。
- V2 独立版本号、buildHash 和安装身份尚未确定；正式 NSIS 安装包和干净 Windows x64 验收尚未执行（D07、R3、R4）。
- V1 真实样例打开、V1→V2 升级、V2→V1 回退、卸载保留数据与重装恢复尚未验证（R5）。
- 发行说明和已知限制披露材料尚未编写（R6）。
- V1 第二台机器验收仍独立待完成，不由 V2 验收替代（D07）。
- 最终证据尚未封存，负责人尚未签收；在 R1–R6 完成、正式 NSIS 与干净 Windows x64 验收通过并经负责人另行批准前，不得宣布 V2.0 发布就绪。

### 4.7 后续阶段的建议顺序

1. 正式固化负责人范围决策（本轮完成）。
2. 检查 V2 原生工程与 V1 工作台的 UI 边界，决定是否需要最小提示或入口限制。
3. 核实合成/回环默认安全边界。
4. 独立规划 V2 版本标识和 NSIS 构建隔离。
5. 经负责人另行批准后，启动正式打包与干净机验收。
6. 完成 V1 升级、回退及数据保留验证。
7. 封存最终证据，由负责人决定是否发布 V2.0 受控内测版。

以上第 2–7 步均为后续建议，本轮不启动；第 4 步的规划与第 5 步的正式打包须经负责人另行批准。

### 4.8 本轮边界与结束确认

- 本轮仅修改规划文档：`docs/eVideoV2ImplementationPlan.md` 顶部状态记录与第四部分；`docs/eVideoV2ProductStrategyAndRoadmap.md`、`docs/eVideoV2EditingArchitecture.md` 仅在存在明确范围矛盾或状态差异处加入最小交叉引用/状态同步，其历史章节不改写。
- 未修改任何产品源码、`project.json` schema、Creative Plan/EditPlan/renderJob 状态机；未实施数据桥接、费用系统或产品 UI 修改；未开放或执行真实模型调用；未执行正式 NSIS 打包或干净机验收；未提交或推送 Git；未自动进入后续实施阶段。
- 本轮不产生任何新的验收通过结论；A-02 评估完成与范围获批均不等于 V2.0 发布通过。
- 最终状态：`EVIDEO_V2_SCOPE_DECISION_RECORDED`。

## 第五部分：V2.0 发布前置风险检查：工程边界与模型安全

任务编号：`EVIDEO-V2-RELEASE-READINESS-PRECHECK-01`

调查日期：2026-12-18。性质：只读源码、测试与既有证据调查；本轮只追加本部分和顶部状态行，未修改产品源码、配置、锁文件、Model Catalog 或数据，未调用真实模型、未打包、未运行 NSIS、未执行干净机验收、未提交或推送 Git。

最终状态：`EVIDEO_V2_RELEASE_READINESS_PRECHECK_COMPLETE`

### 5.1 Git 与工作区基线

| 项目 | 实际值 |
| --- | --- |
| 分支 / HEAD | `V1.0.0.0_dev` / `327705043a4769e7a8b1e65765b270045d75c582` |
| 与远端 | 基于现有本地引用 `origin/V1.0.0.0_dev`：HEAD 领先 5、落后 0；本轮未 `fetch`，不判断远端最新状态 |
| 暂存区 | 空（无 staged 变更） |
| 已跟踪修改 | 25 个文件；含 `docs/eVideoV2ImplementationPlan.md`、`toonflow/apps/desktop/src/localGatewayPolicy.ts`、`toonflow/apps/server/src/agent/tools/*`、`toonflow/apps/server/src/routes/project/*`、`toonflow/apps/web/src/pages/home/index.vue` 等既有工作 |
| 未跟踪 | 156 个文件（25 个顶层条目，展开到文件）；含 V2 文档、`project`/`editing`/Creative Plan v2 源码、测试和脱敏证据 |
| 保护状态 | 无 `.git/index.lock`，无 stash，暂存区为空；本轮开始时脏文件最新写入为 2026-12-18 10:00:40；本轮调查期间未观察到新的并发写入。所有既有修改保留，未执行 reset/clean/restore/checkout/rebase/merge/commit/push |
| 范围/M0 文档 | `docs/eVideoV2ImplementationPlan.md`（含 D01–D08 与 R1–R6）、`docs/eVideoV2ProductStrategyAndRoadmap.md`、`docs/eVideoV2EditingArchitecture.md` 均在工作区；M0 接受状态 `EVIDEO_V2_M0_ACCEPTED_WITH_KNOWN_LIMITATIONS`、范围状态 `EVIDEO_V2_SCOPE_APPROVED_FOR_CONTROLLED_BETA` 仍见规划文档 |
| 工具链 | PATH 默认 `bun --version` = `1.3.13`；`toonflow/package.json` 的 `packageManager` 锁 `bun@1.4.4`；仓内 `.hutch/toolchains/bun/1.4.4/windows-x64/bun.exe` 实测 `1.4.4`；Node `v24.19.0`。本轮未构建；后续正式构建必须显式使用锁定 Bun 1.4.4，不能使用 PATH 默认版本 |

### 5.2 R1：V2 原生工程与 V1 工作台数据边界

#### 5.2.1 结论摘要

- **当前数据隔离符合 D04 的 1–5 条**：V2 创作计划、Agent 与 EditPlan 只以 `project.json` 为权威数据源；V1 故事板/画布与 `eVideoStudio/index.json` 使用另一组文件；未发现自动双向写入、静默合并、自动迁移或互相覆盖的源码路径。
- **但 R1 的 UI 边界评估未通过（`FIX_REQUIRED`，体验/文案问题，不是数据丢失漏洞）**：V2 新项目仍会创建空 `画布1.json`，V1 画布与 V2「AI 对话/Creative Plan」在同一项目窗口同时可见；界面指南和欢迎文案把“在画布编辑分镜”当作内测创作路径，却没有说明画布、故事板与 `project.json` 暂不同步。用户很容易把两条路径误认为同一套数据。
- **V1 故事板/`eVideoStudio` 页面当前在 Windows 内测 UI 中实际不可见**：`toonflow/apps/web/src/components/studio/studioFeatures.ts` 将 `studioExtrasEnabled` 固定为 `false`，`workspace/index.vue` 的「故事板 · 分镜索引」按钮和 `projectShots.vue` 只在 `studioExtrasEnabled` 为真时挂载。V1 画布本身仍可见、可编辑；V1 故事板/主体/版本/交接页面不挂载。
- **真实 V1 样例在 V2 构建中的打开与文件未改写验证仍是证据缺口**（`BLOCKED` 到该验证完成前，不等于代码层失败）：现有证据只有代码/HTTP 级旧项目兼容测试；本轮未运行桌面应用，也不得用源码测试替代干净机或真实样例验收。

#### 5.2.2 逐项核对

| 问题 | 调查结果 | 关键文件/调用路径 |
| --- | --- | --- |
| 1. V2 新建/打开入口 | 新建：首页/项目列表选择目录 → `createProject`；目录为空时先写空 `画布1.json`，再 `initializeProject` 写 `project.json`。打开：最近项目/项目列表走 `workspaceStore.openProject`，只 `checkProjectDirectory` + `getProjectState`，再进入嵌入工作区。没有独立的“V2 原生工程编辑器”页面；V2 内容经 AI 对话中的 Creative Plan/EditPlan 卡片与文档面板呈现 | `toonflow/apps/web/src/pages/home/index.vue:230-315`（打开/新建）、`:291-298`（仅空目录初始化）；`toonflow/apps/web/src/stores/workspace.ts:73-77`；`toonflow/apps/web/src/lib/projectModel.ts`；`toonflow/apps/server/src/utils/project/index.ts:80-122` |
| 2. V2 Creative Plan / Agent / EditPlan 数据源 | `createPlanV2` 先 `getProjectState`，未初始化则 409 `PROJECT_NOT_INITIALIZED`；计划记录本身在本机 `dataDir/creativeRuns`，工程对象写入经 `patchProject` 落 `project.json`。EditPlan 的服务层 `loadProject` 只读 `project.json`，`editPlans` 存在 `project.json`；renderJob 在本机 `dataDir/renderJobs`。Agent 通过通用 `read project.json` 与受治理创作/剪辑工具访问工程 | `toonflow/apps/server/src/utils/creativeRuns.ts:1114-1120, 1401-1431, 1588-1618`；`toonflow/apps/server/src/utils/editing/service.ts:41-50`；`toonflow/apps/server/src/agent/tools/creative.ts:216-255`；`toonflow/apps/server/src/agent/tools/creativePolicy.ts` |
| 3. V1 故事板/画布/`eVideoStudio` 数据源 | 画布面板读取工作区内 `toonflowCanvas: true` 的 JSON（新项目固定有 `画布1.json`）；故事板 `projectShots.vue` 通过 `list/read/write` 回调读写画布节点正文，并读 `eVideoStudio/index.json`；主体、版本、交接记录在 `eVideoStudio/index.json`，机位在 `eVideoStudio/cameraDesk.json`。这些代码不读 `project.json`，也不写 `project.json` | `toonflow/apps/web/src/pages/workspace/panels/canvas/canvasFiles.ts:18-86`；`toonflow/apps/web/src/components/studio/projectStudio.ts:14-16, 79-120`；`toonflow/apps/web/src/components/studio/projectShots.vue:39-60`；`toonflow/apps/web/src/components/studio/cameraNotebook.ts:11` |
| 4. 两个入口是否同时呈现 | **V1 故事板按钮/页面在当前本地内测 UI 不显示**（`studioExtrasEnabled=false`）；**V1 画布与 V2 AI 对话在同一 `/workspace` 页面同时存在**（左侧画布常驻，右侧抽屉有「文档 / AI 对话」）。项目文档树可看到并打开 `project.json`、`画布1.json` 等原始文件；V2 计划结果只在 AI 对话卡片中体现，不进入画布 | `studioFeatures.ts:1`；`workspace/index.vue:51-56,143,232-239`；`toonflow/apps/web/src/components/settings` 仅本地面板；`home/index.vue:43-46` |
| 5. 容易误认为双向同步的 UI/文案 | 未发现明确写着“已统一/已双向同步”的字样；但存在容易误解的组合：内测欢迎语称“在画布中编辑分镜并导入首帧…内测版不提供云模型”，指南首条称“在画布…写分镜/主体/动作/景别”，第 3 条又指向当前隐藏的「故事板」；首页快捷指令“拆分镜/写镜头描述”则提交给 V2 Agent。新 V2 项目自动带一个空 V1 画布，V2 计划完成后画布仍为空且没有任何“这两处不同步”的提示 | `toonflow/apps/web/src/components/agent/conversation/messageList.vue:14`；`toonflow/apps/web/src/components/studio/guideBook.vue:33-35`；`toonflow/apps/web/src/components/studio/homeComposer.vue:44-48`；`home/index.vue:291-298` |
| 6. V2 内容是否会被 V1 旧逻辑静默覆盖 | **未发现覆盖路径**。V1 画布/`eVideoStudio` 只写自己的文件；`project.json` 受 `assertProjectPathMutable` 保护，通用文件写入/删除/改名返回 409 `PROJECT_FILE_PROTECTED`，原始 Asset 也有保护；画布扫描跳过非画布 JSON；V2 计划/EditPlan 不写 `画布1.json` 或 `eVideoStudio`。风险是**同名的“分镜”概念分别编辑两套数据后产生分歧**，不是同一文件的互相覆盖。前端故事板页面当前未挂载，故不会因打开 V2 项目触发 V1 故事板写入 | `toonflow/apps/server/src/utils/project/protection.ts:12-70`；`toonflow/apps/server/src/routes/workspaces/files/{write,remove,rename}.ts`；`toonflow/apps/web/src/pages/workspace/panels/canvas/canvasFiles.ts:48-74`；`toonflow/apps/server/src/utils/creativeRuns.ts:1210-1380`（仅 project patch/media） |
| 7. V1 用户打开旧项目是否自动初始化/迁移/写入 `project.json` | **不会自动写入**。打开旧项目只 `GET /api/project/get` 读取，返回 `initialized:false` 也继续打开；`initializeProject` 只在新建且目录为空时由 `createProject` 调用。旧项目内 V2 计划 `createPlanV2`/`patchProject` 返回 `PROJECT_NOT_INITIALIZED`，不创建 `project.json`。注意：`POST /api/project/initialize` 是显式接口，若用户或脚本直接调用可初始化非空目录；它不是 UI 打开路径的自动动作 | `home/index.vue:230-315`；`workspace.ts:73-77`；`projectModel.ts`；`toonflow/apps/server/src/utils/project/index.ts:85-122`；`creativeRuns.ts:1116-1119`；测试 `verification/projectModel.test.ts:45-74`、`verification/creativePlanV2.test.ts:798-819` |
| 8. 导入导出/ZIP 往返 | 导出递归打包整个项目目录（跳过 `.evideo-render` 和私有模型目录），不写项目文件；若存在 `project.json`，`validateProjectArchive` 校验其 schema、Asset 存在与哈希；旧 V1 项目无 `project.json` 时返回 `null` 仍可导出，V1 文件原样在包内。现有 `workspaces/clone` 按 URL 下载 ZIP，校验后原样写出全部文件（要求有有效画布，不改写/不合并两套数据）；产品内无本地 ZIP 导入 UI。ZIP 往返保留 `project.json` 与 `画布1.json`/`eVideoStudio` 两组文件，不做同步 | `toonflow/apps/server/src/routes/workspaces/files/export.ts:14-90`；`toonflow/apps/server/src/utils/project/index.ts:325-348`；`toonflow/apps/server/src/routes/workspaces/clone.ts:25-98`；测试 `verification/projectModel.test.ts:287-440` |

#### 5.2.3 R1 判定与最小建议

判定：**数据边界 `PASS`；UI 易误解/提示缺失 `FIX_REQUIRED`；真实 V1 样例桌面打开证据 `BLOCKED`（待验证，不是已证实缺陷）**。当前实现没有违反“不得静默覆盖/迁移/丢弃”，但 D04 要求的“如果现有 UI 容易造成用户误解，发布准备阶段必须评估最小必要入口限制、提示或说明”尚未落实到界面；因此 R1 整体不能判定完成。

- **最小修改范围**（不改数据层、不做双向桥接）：
  1. 在 V2 本地内测项目窗口（AI 对话入口旁/首次进入工作区提示）增加一段不可忽略但对工作流无阻塞的说明：`project.json` 中的故事、角色、场景、镜头与 V1 画布、故事板、`eVideoStudio/index.json` 暂不同步；在 AI 创作计划中的改动不会出现在画布/故事板，反之亦然。
  2. 修正 `guideBook.vue` 与 `messageList.vue` 的内测文案：不要把当前隐藏的「故事板」作为可操作入口；不要把“在画布中编辑分镜”描述为 V2 多镜头计划的同一份内容；移除“内测版不提供云模型”或改成与实际模型配置能力一致的准确描述（模型安全问题见 R2）。
  3. 评估新 V2 项目是否必须写空 `画布1.json`；若保留（画布节点/图片流程需要），在 UI 上明确它是独立的 V1 画布，而不是 `project.json` 的视图。无需隐藏画布、无需改 `eVideoStudio` 格式。
  4. 保持 `studioExtrasEnabled=false` 的发布配置，避免把未激活的 V1 故事板入口随 V2 暴露；若将来开启，先补边界提示与验证。
- **建议验收**：使用脱敏 V1.0.0 样例（含画布文本节点与 `eVideoStudio/index.json`）在隔离 V2 构建/新 dataDir 中打开，记录三组文件哈希与目录清单；依次验证打开、切换文档/画布、进入 AI 对话、尝试提交 V2 创作计划（应得到 `PROJECT_NOT_INITIALIZED` 且不新增 `project.json`）、F5/重启后文件哈希不变；再在新建 V2 项目执行一次合成 Creative Plan/EditPlan，确认 `画布1.json`/`eVideoStudio` 未被写入且 UI 提示可见。导出 ZIP 解包后对比两组文件仍完整。该验收是 R1/R5 的正式证据，不能用自动化源码测试代替。

### 5.3 R2：默认合成/回环安全边界

#### 5.3.1 默认模型配置

| 检查点 | 调查结果 | 关键文件 |
| --- | --- | --- |
| 全新安装 Model Catalog | 本地模型库为空：`initializeCatalogV2` 建表 `INSERT OR IGNORE ... VALUES(1, 0, 2, 1, '{"connections":[],"models":[],"defaults":{}}', '{}')`。桌面宿主以 `buildScope: "production"` 打开该库。没有默认连接、默认模型或默认凭据 | `toonflow/packages/modelCatalog/migrationA1.ts:327-357`；`toonflow/apps/desktop/src/modelCatalogBridge.ts:76-88`；`toonflow/apps/desktop/src/modelCatalogStore.ts:112-137` |
| 默认 Provider/模型选择 | `projectChatV2` 在空库返回 `state:"empty", models:[], defaultChat:null, defaultStatus:"none"`；设置 store 显示“暂无可用模型”；`modelPopover` 只在 `isDefault && credentialStatus==="stored"` 时自动选中，**不会选第一个模型**；`reconcileDefaults`/默认变更只会清除失效默认，不会自动替换 | `toonflow/packages/modelCatalog/chat.ts:72-117`；`toonflow/apps/web/src/stores/settings.ts:245-253, 259-297`；`toonflow/apps/web/src/components/modelPopover.vue:82-90`；`toonflow/packages/modelCatalog/catalog.ts`（旧目录辅助）及 `toonflow/apps/server/src/utils/ai/chatV2.ts:52-114` |
| 默认真实供应商凭据 | 未发现平台付费凭据、内置 API Key 或默认真实 Provider 的初始化路径；空库无 keys。非 Kling 协议的“发现/测试连接”走宿主自带 `inspectLoopbackModels` 合成回环，不会连接用户填写的公网端点；Kling 的“测试连接”只做 GET `/tasks` 探针（不创建生成任务） | `modelCatalogBridge.ts:120-145`；`toonflow/apps/desktop/src/modelCatalogLoopback.ts:48-115` |
| 是否继承 V1 用户真实模型配置 | **默认数据目录下可能继承**。桌面 Windows 的模型库根为 `localAppDataRoot/eVideo/data`，旧目录为 `<安装目录>/data/localModelCatalog`；当正式库缺失而旧库有数据时，`prepareModelCatalogDirectory` 会迁移 v1→v2 并保留真实连接、密钥、已迁移的合法默认（production 内真实适配器可用）。新旧应用产品标识同为 `local.evideo.desktop`，默认安装路径/数据根相同，且没有“受控内测禁止真实连接”的过滤。使用 `TOONFLOW_DATA_DIR`（隔离验收）时 `legacyCatalogDirectory` 设为 undefined，不迁移旧库；但这只保护第一阶段的隔离验收，普通 V1 用户直接运行未隔离的 V2 升级路径仍会带入 | `toonflow/apps/desktop/src/index.ts:88-105`；`toonflow/apps/desktop/src/modelCatalogDataMigration.ts:516-558`；`toonflow/packages/modelCatalog/migrationA1.ts:438-470`；`toonflow/packages/assets/productBrand.ts:1-3`；`toonflow/apps/desktop/src/modelCatalogStore.ts:128-132` |
| 自动切换真实模型逻辑 | 未发现自动把空/失效默认改成一个真实模型的逻辑（失效默认会被清除，不是替换）；`conversation.vue` 会从当前会话的 `providerId/modelId` 或按目录记忆的 `lastChatModel` 恢复选择，但该模型必须仍出现在本地目录且凭据可解密，否则选择为空、发送被拦截。若 V1 迁移带入的默认真实模型仍有效，`modelPopover` 会按其默认选中，这是“默认模型”被选中而非自动换模型 | `toonflow/apps/web/src/components/agent/conversation.vue:121-127`；`modelPopover.vue:82-90`；`toonflow/tests/realModelAcceptance04/chatV2.test.ts:100-122, 159-177` |
| 默认是否有合成/回环可执行模型 | **没有**。`protocolRegistryA1.ts` 中 `loopbackImage`/`loopbackVideo` 的注册 `buildScopes` 只有 `["development","test"]`；桌面生产宿主传 `buildScope:"production"`。`localModels()` 又只投影 `new Set(["real"])` 的 Kling 适配器。因此全新生产安装是“无任何媒体模型”，不是 D03 要求的“默认合成/回环”。现有 A2/E2E 回环证据是通过 `verification/desktopSandbox.ts` 在隔离库手工插入 `http://127.0.0.1:<port>/v1` 的 OpenAI 协议连接（真实适配器 + 回环端点）得到的，不是产品全新安装自带能力 | `toonflow/packages/modelCatalog/protocolRegistryA1.ts:198-251`；`toonflow/apps/server/src/utils/media/localProviders.ts:117-146, 845-879`；`verification/desktopSandbox.ts:66-130`；`toonflow/tests/modelCatalogV2/modelCatalogV2.test.ts:200-213` |

#### 5.3.2 UI 与 Agent 入口逐条检查

| 入口/路径 | 普通测试者是否能触发真实请求 | 证据/说明 |
| --- | --- | --- |
| 模型选择 UI | 空库时否（显示暂无可用模型）；**一旦用设置添加真实连接/密钥/模型并设为默认，可选中并成为正常模型** | `modelPopover.vue:21-55, 82-90`；`settings.ts`；`catalogPanel.vue` |
| 设置 → 模型 → 新增连接 | **能**。`localPanels` 始终包含「模型」；`catalogPanel` 的「新增连接」按钮无 beta 限制；`providerDrawer` 可选 OpenAI/Anthropic/Kling 四类协议并保存真实端点与 DPAPI 保护的 API Key；`modelEditorDrawer` 可填任意远端 Model ID。仅 UI 在“发现/测试”非 Kling 时走合成回环，不会阻止真实端点随后被聊天/媒体调用 | `toonflow/apps/web/src/components/settings/index.vue:113-119`；`catalogPanel.vue:24-32, 66-76, 82-90, 165-210, 228-229`；`providerDrawer.vue:14-16, 260-320`；`modelEditorDrawer.vue:50, 159, 413-436`；`toonflow/apps/server/src/utils/ai/chatV2.ts:68-114` |
| Chat 正常对话入口 | **配置真实聊天连接后能**。`conversation.vue` 以用户选择的/默认的 `providerId/modelId` POST `/api/agent`；服务端 `getConfiguredModel` 在 Windows 内测始终走 `resolveLocalChatModel`，只校验模型存在与凭据，不校验“是否合成”；随后 `ModelRuntime` 用真实端点、API Key/自定义头发起请求。本地网关对 `POST /api/agent` 授予 `network:"endpointHost"`。全新空库无模型时发送被“请先选择模型”拦截 | `conversation.vue:123-127, 239-262`；`toonflow/apps/server/src/routes/agent.ts:17, 60`；`toonflow/apps/server/src/agent/runtime/model.ts:11-52`；`toonflow/apps/server/src/utils/ai/index.ts:24-27, 52, 196-230`；`toonflow/apps/desktop/src/localGatewayPolicy.ts:43-48` |
| Creative Plan 执行入口 | **配置真实 Kling 后能，经用户点击批准触发**。`submitCreativePlanV2`/`executeCreativePlan`/`executeCreativeStep` 被允许；步骤 `request.providerId/modelId` 无执行类型白名单；`executePlanStepV2` 对 generateImage/generateVideo 直接 `mediaTasks.start`，之后 `configuredProvider` → `resolveLocalMediaProvider` → Kling 适配器 POST `api-beijing.klingai.com` 形成真实付费任务。未批准计划会被 `beginStep`/`runPlanV2` 拒绝，所以不是“未批准自动扣费”，但批准本身不等于负责人对真实模型的单独审批 | `toonflow/apps/server/src/agent/tools/creative.ts:216-255`；`creativeRuns.ts:1486-1554, 1588-1618`；`toonflow/apps/server/src/utils/media/generation.ts:314-334, 438-456`；`localProviders.ts:126-150, 711-766, 830-843` |
| 图片生成工具 | **主 Agent 直接调用被策略拦截**（`generateImage` 不在 `isCreativeToolAllowed` 允许集，`governAgentTools` 由 runtime 以 `creativeSession=true` 包装）；**但** Creative Plan 的已批准 `generateImage` 步骤可直接启动真实 Kling 图像任务；设置内 Kling「任务测试」也能直接提交真实生成；HTTP `POST /api/ai/media/generate` 被本地网关允许（`network:"endpointHost"`），`nodeScaffold` 的节点生成也调用此接口。未发现专门拦截真实 Kling 的服务端条件 | `toonflow/apps/server/src/agent/runtime/index.ts:179, 212`；`creativePolicy.ts:20-46`；`toonflow/apps/server/src/utils/media/generation.ts:321-323`；`localProviders.ts:830-843`；`klingTestPanel.vue:98, 358-370, 398`；`localGatewayPolicy.ts:25-30`；`toonflow/packages/nodeScaffold/src/nodeAi.ts:409` |
| 视频生成工具 | 同图片：主 Agent 不能直接调用；已批准计划步骤可，Kling「任务测试」可提交真实生成（要求勾选计费确认并二次确认框），并显示“真实请求只在确认后提交”。这能减少误触，但它是普通测试者触达真实付费生成的正常 UI 路径，不是负责人授权的技术闸门 | `klingTestPanel.vue:5-6, 86-100, 229, 358-370`；`localProviders.ts:711-801`；`generation.ts:438-456` |
| Agent 可调用工具 | 主 runtime 对所有工具统一 `creativeSession=true` 治理：`write/edit/generateImage/generateVideo/ffmpeg/ffprobe/skillOperator(update)/memory(save)/installMarketPlugin/webFetch` 等被拒；仅只读、计划提交/执行、受治理剪辑工具放行。审批由后端 `beginStep`/`runPlanV2` 校验。**此限制不等于合成模式闸门**：`submitCreativePlanV2` 可写入真实 Kling 模型引用，`executeCreativePlan`/`executeCreativeStep` 可在批准后调用。A2A/MCP 工具注册路径未经过 `governAgentTools`，但本地内测 UI 未暴露（A2A 默认未启用、MCP 设置面板不在 localPanels），不作为本轮正常测试者路径 | `toonflow/apps/server/src/agent/tools/index.ts:181-237`；`creativePolicy.ts`；`toonflow/apps/server/src/agent/a2a/index.ts:18-55`；`toonflow/apps/server/src/utils/mcp/tools.ts:179-205`；测试 `verification/creativePolicy.test.ts`、`verification/creativeRuns.test.ts:583-605` |
| 重试/恢复逻辑 | **聊天**：内测本地目录 `resolveLocalChatModel` 返回 `disableAutoRetry:true`，`streamAi` 以 `maxRetries:0` 发送；测试对 500 响应断言请求次数=1、终态 error。**Kling**：`retries` 固定 0，提交网络失败/5xx 归为 `MEDIA_TASK_UNKNOWN` 并保存 checkpoint，`resumeTask` 只 GET 查询原任务；不重复 POST。**计划**：unknown/interrupted 只查询原任务；已中断无凭据步骤转 interrupted 并阻塞依赖；重启无任务运行步骤转 interrupted。未发现自动重提真实外部任务的路径 | `toonflow/apps/server/src/utils/ai/chatV2.ts:104-112`；`toonflow/apps/server/src/utils/ai/index.ts:196-230`；`toonflow/apps/server/src/agent/runtime/requests.ts:25-26, 251`；`toonflow/tests/realModelAcceptance04/syntheticProtocols.test.ts:165-193`；`localProviders.ts:179-233, 711-822`；`creativeRuns.ts:687-747, 1588-1618`；`verification/klingVideo45.test.ts:299-413`；`verification/creativeRuns.test.ts:80-123`；`verification/creativePlanV2.test.ts:519-587` |
| 其他可触发供应商请求的路径 | 设置内 Kling「任务测试」与连接测试（真实 GET `/tasks`）；`POST /api/ai/media/generate`（本地网关允许 `endpointHost`，无任务直接同步调用 `generateMedia`）；画布节点媒体生成（`nodeScaffold` 同接口）；Creative Plan/EditPlan 批准后的真实 Kling 步骤；V1 迁移带入真实默认模型后首条聊天。未发现环境变量或默认配置自动开启真实模型；`getConfiguredModel`/`listAiModels` 在 Windows 内测始终以本地 Model Catalog 替换旧设置/旧供应商，不回退旧 `settings.customProviders` | `localGatewayPolicy.ts:13-48`；`routes/ai/media/generate.ts:19-61`；`toonflow/apps/server/src/utils/ai/index.ts:24-52`；`toonflow/apps/desktop/src/modelCatalogBridge.ts:120-145`；`toonflow/tests/realModelAcceptance04/chatV2.test.ts:159-177` |

#### 5.3.3 服务端与工具层保护判定

| 保护要求 | 结果 | 说明 |
| --- | --- | --- |
| Provider 调用前是否校验合成/回环模式 | **否（`FIX_REQUIRED`）**。聊天仅校验“本地目录中存在 + 凭据可解密 + 构建作用域可解析适配器”；production 作用域正好只允许真实适配器（OpenAI/Anthropic/Kling），没有任何 `executionKind==="synthetic"` 或“负责人已授权真实模型”的运行闸门。媒体侧有 `requireGenerationMode` 但只区分多租户路由/本地，不区分真实/合成 | `resolveLocalChatModel` (`chatV2.ts:68-114`)、`getConfiguredModel` (`ai/index.ts:24-27`)、`configuredProvider` (`generation.ts:314-334`)、`resolveLocalMediaProvider` (`localProviders.ts:830-843`)、`requireGenerationMode` (`generation.ts:72-78`) |
| Agent 工具是否能绕过 UI 限制 | 主 Agent 直接副作用工具被 `creativePolicy` 拦截，未发现直接 `generateImage/generateVideo` 绕过；但计划的 `executeCreativePlan/Step` 被允许且可携带真实 Kling 步骤；同时设置 Kling 测试与 HTTP 媒体路由不经 Agent 权限模型。**结论：不是隐藏工具越权，而是缺少最低层执行类型闸门，使批准后的计划/设置测试成为正常真实付费路径**（`FIX_REQUIRED`） | `runtime/index.ts:212`；`creativePolicy.ts`；`creativeRuns.ts:1486-1554`；`routes/ai/media/generate.ts` |
| 模型配置是否可直接指定真实 Provider | **是**。UI 允许新增 OpenAI/Anthropic/Kling 连接与任意 Model ID；catalog `validateCatalogV2` 在 production 接受所有 `real` 适配器；没有设置层面的“beta 仅模拟”限制 | `providerDrawer.vue`、`modelEditorDrawer.vue`、`protocolRegistryA1.ts:122-197`、`modelCatalogBridge.ts:78-84` |
| Mock/Loopback 模式是否有可靠服务端约束 | **没有可用的“只允许合成”模式**。synthetic loopback 适配器只在 development/test 构建作用域注册；production 中不可执行（对安全是防止误用，但对 D03 的“默认合成/回环”是反向缺失）。回环端点可通过真实 `openai-completions` 连接访问，但那不是执行类型约束；同样的配置把端点换成公网地址即可外发。 | `protocolRegistryA1.ts:198-251`；`modelCatalogV2.test.ts:200-213`；`desktopSandbox.ts:66-130`；`protocolRegistryA1.ts:314-344`（非 Kling 只限制 http 为本地地址，不限制 https 公网） |
| 环境变量、默认配置或配置回退导致真实调用 | 未发现环境变量开关注入真实模型；Windows 内测 `getConfiguredModel`/`listAiModels` 以本地库取代旧供应商，不在空库回退。**但** V1→V2 本地模型目录迁移可把旧真实连接、密钥、默认带入默认数据目录（见 5.3.1），属于配置继承路径，应在受控内测关闭真实模型可执行性时一并处理 | `toonflow/apps/server/src/utils/ai/index.ts:24-52`；`modelCatalogDataMigration.ts:516-558`；`productBrand.ts` |
| `UNKNOWN` 是否可能自动重复提交 | **未发现会重复 POST 的路径**。Kling 提交不确定→unknown 并保留 checkpoint；`mediaTasks.status(..., resume=true)` 只在 `resumable` 时 launch，Kling `resumeTask` 只 GET `/tasks`，不重新 POST；计划刷新对 unknown 传 `resume=true` 也只查询原任务；`runPlanV2` 只选取 `pending` 步骤；聊天 `disableAutoRetry`。**限制**：真实外部 Kling `UNKNOWN` 桌面流程尚未实测，仅有 mock/自动化证据（既有 `WP05-REAL-01`、真实账单仍未关闭）。 | `localProviders.ts:179-233, 711-822`；`tasks.ts:266-276, 437-438, 570-591`；`creativeRuns.ts:687-747, 1588-1606`；`verification/klingVideo45.test.ts:299-413`；`verification/creativePlanV2.test.ts:519-557` |

#### 5.3.4 测试覆盖与已有证据

既有证据（2026-12-18 09:32 捕获于 `verification/evidence/m0-migration-fix-20261218/data/test-summary.json`，使用锁定 Bun 1.4.4；本轮为只读核对，未重跑）：

| 验证主题 | 覆盖情况 | 测试/证据 |
| --- | --- | --- |
| 默认空目录/目录状态 | 有：空库 `hasData:false`；旧库只在不覆盖正式库且正式缺失时迁移；正式库无效不回退旧库；验证空库默认值（`initializeCatalogV2` 空配置）；`projectChatV2` 不自动选第一个/无效默认 | `toonflow/tests/modelCatalogV2/modelCatalogV2.test.ts:314-381`；`toonflow/tests/realModelAcceptance04/chatV2.test.ts:100-122, 159-177`；`toonflow/tests/modelCatalogA1/modelCatalogA1.test.ts:380-427` |
| 默认合成/回环仅在非生产作用域 | 有：synthetic image/video 只投影于 test；production 投影为 `[]`；loopback 仅 development/test；这是当前“生产无合成模型”的代码级证据 | `modelCatalogV2.test.ts:200-213`；`modelCatalogA1.test.ts:380-427` |
| 真实 Provider 调用拦截 | **无对应闸门测试（因为当前代码没有拦截闸门）**。现有 `syntheticProtocols`/`chatV2` 测试证明本地回环协议可工作、缺少凭据显式失败、网络错误只请求 1 次；`chatV2.test` 还证明真实协议端点可由本地目录解析。没有测试断言“真实公网/真实 Kling 在受控内测被拒绝” | `toonflow/tests/realModelAcceptance04/chatV2.test.ts:125-177`；`syntheticProtocols.test.ts:137-194`；无阻止真实 Provider 的自动化测试 |
| Agent 工具绕过 | 有：`creativePolicy` 6 项（新创作会话拒绝 `write/edit/generateImage/generateVideo/...`；有治理计划也不放行无关工具；只读/计划/受治理剪辑工具放行；通用 ffmpeg 被阻）；`creativeRuns` 包装入口实际调用拒绝；runtime 始终 `creativeSession=true`。**未覆盖**：批准计划步骤引用真实 Kling 的拒绝测试（当前不拒绝） | `verification/creativePolicy.test.ts`（6 项）；`verification/creativeRuns.test.ts:583-605`；`verification/evidence/m0-migration-fix-20261218/logs/test-node-policy.txt`（13 pass，含 `creativePolicy` + `localGatewayPolicy` 7 项）；`runtime/index.ts:212` |
| 重试 | 有：聊天 500 只请求 1 次并终态 error；Kling `retries=0`；`klingVideo45` 两项 unknown/响应丢失均 `posts===1`；计划中断/失败不自动重复执行 | `syntheticProtocols.test.ts:165-194`；`klingVideo45.test.ts:299-413`；`creativeRuns.test.ts:80-123`；`creativePlanV2.test.ts:424-587` |
| `UNKNOWN` 状态处理 | 有（代码/合成）：Kling 查询失败与响应丢失 unknown，重启按 `task_ids`/`external_task_ids` 只 GET；`mediaTasks` 不自动重发；Creative Plan v1/v2 unknown 保持且不调用生成；`M0-02` 历史 404 中性提示。**真实外部 Kling UNKNOWN 桌面实测仍缺**；`WP05-REAL-01` 仍未修复 | `verification/klingVideo45.test.ts:299-413`；`verification/creativeRuns.test.ts:92-123`；`verification/creativePlanV2.test.ts:519-587`；`verification/m0Migration.test.ts:417-...`；`docs/eVideoV2ImplementationPlan.md:31, 274, 281` |
| 既有全套回归记录 | 82 Bun pass / 0 fail（`m0Migration` 6、`projectModel` 7、`creativePlanV2` 20、`editing` 12、`editingC3` 4、`creativeRuns` 21、`klingVideo45` 8、`verificationTools` 4）；13 Node pass / 0 fail；web/server typecheck pass。均为开发机隔离/合成/回环证据，不是干净机或正式 NSIS 验收 | `verification/evidence/m0-migration-fix-20261218/data/test-summary.json` 及 `logs/test-*.txt` |

R2 判定：**`FIX_REQUIRED`**。全新无配置安装是 **fail-closed** 的（没有默认模型、没有默认凭据、没有自动回退），这一安全性结论成立；但它不是“默认合成/回环可用”，而且普通测试者可通过正常设置 UI 配置真实聊天/媒体模型并触发真实付费请求（包括设置内 Kling 任务测试与 Creative Plan 批准后的 Kling 步骤），V1 真实模型配置又可在默认数据路径迁移继承。当前实现不满足 D03/D08；不是凭 UI 隐藏按钮即可判安全——实测结论恰恰是服务端没有合成/真实模式校验。

### 5.4 必须修复的风险、可接受限制与最小修改

#### 5.4.1 必须修复（发布前 / 受控内测前阻断项）

| 编号 | 风险 | 分类 | 最小范围 |
| --- | --- | --- | --- |
| R2-FIX-01 | 没有服务端/桌面宿主的“受控内测仅合成/回环”执行闸门；真实 OpenAI/Anthropic 聊天和真实 Kling 任务可在正常配置 UI 后被调用（`generate`、`klingTestPanel`、计划执行、HTTP 路由） | **真实安全/费用边界缺口（不是已证实提权漏洞）** | 在最低层统一校验点（聊天模型解析/请求发送前、`configuredProvider`/`resolveLocalMediaProvider`、`mediaTasks.start`、`/api/ai/media/generate`）强制 `controlledBeta` 只允许合成/回环执行类型；真实 Provider 即使已保存配置也拒绝并给出明确提示；隐藏/禁用 Kling「任务测试」与真实协议新增入口仅是补充 UI，不能替代服务端闸门。不要新建费用系统或数据库，沿用现有 Model Catalog/任务引擎 |
| R2-FIX-02 | production 作用域下 loopback 适配器全部不可执行，全新安装没有任何合成 Chat/图片/视频模型，与 D03“默认仅合成/回环”及 R4 合成黄金流程不一致 | **范围/功能阻断（非漏洞）** | 在已批准的第一轮内测构建中提供一套无需用户输入 API Key、只连本机回环的合成/模拟模型（可使用现有 loopback 适配器/本地回环夹具；需负责人选最小构建方案，不要为此打开真实 Provider 或新建动态 Provider 平台）。保证全新隔离安装即可跑通合成 Chat → Creative Plan → Mock 图片/视频 → EditPlan → 渲染 |
| R2-FIX-03 | V1 真实模型配置可随旧本地模型目录迁移（连接、密钥、default）进入默认安装的 V2，打开旧项目/会话后可能直接恢复真实模型并产生付费调用 | **配置继承风险（D03/D08）** | 第一轮内测使用独立数据目录或明确禁用 legacy 模型目录迁移；或在受控模式中保留 V1 配置数据但把所有真实连接标为不可执行/不可选（不清空、不丢密钥）。需加“V1 配置存在但被阻止调用”的自动化用例 |
| R1-FIX-01 | 内测 UI 同时呈现 V1 画布与 V2 AI 对话，却无“数据不同步”提示；指南/欢迎语把画布分镜描述成统一创作路径，且指向当前隐藏的「故事板」 | **体验与文案问题（D04 第 6 条/最小提示要求）** | 仅改文案和加最小提示（见 5.2.3）；不改数据层、不做桥接、不自动迁移；保留 V1 画布可用但明确独立；不宣传统一工作台 |

#### 5.4.2 可接受的当前范围内限制（不单独构成新阻断，但必须披露）

- 第一轮不承诺真实模型质量；当前真实模型测试只能按负责人单独审批，`WP05-REAL-01`、真实账单、费用硬保护仍未关闭（D03/D08 前置）。
- 真实外部 Kling `UNKNOWN` 的桌面实测尚未完成；现有 unknown 不重提结论来自代码与 mock Kling/自动化测试，不能冒充实机真实供应商验收。
- V1 真实样例在当前 V2 内测构建中的打开、画布内容保留和哈希比对尚未实测（R1/R5 正式证据仍待做）；代码级旧项目只读兼容不能替代。
- 没有本地 ZIP 导入 UI、Creative Plan/renderJob 运行历史不随 ZIP 迁移（D05）；本轮未改变，不在 R1/R2 中扩围。
- `docs/eVideoV2ImplementationPlan.md` 现有 A1/A2/C1–C3/E2E/M0 结论只在各自声明的开发机隔离/合成证据范围内成立，本轮不重新验收。

### 5.5 对后续 NSIS 打包的阻断判断与推荐顺序

1. **不是“编译/打包工具链”阻断**：R1 的数据边界与 R2 的默认空库 fail-closed 均不会阻止生成 NSIS 安装器；但 **R2-FIX-01/02/03 与 R1-FIX-01 是发布/受控内测分发阻断项**。若完成 NSIS 打包但不修 R2，安装包一旦交给测试者即可在设置中配置真实付费模型/使用真实 Kling 任务测试，违反 D03/D08；若用当前 production 作用域直接验收全新安装，R4 的“合成 Chat → Creative Plan → Mock 图片/视频”也没有可执行模型。因此**不得以当前状态判定 V2.0 发布就绪或开始干净机 R4/R5 最终验收**。
2. 后续正式构建仍需先满足 R3：显式锁定 Bun 1.4.4（PATH 1.3.13 不能用于正式包）、独立 V2 版本/buildHash/安装身份与数据隔离；R1/R2 修复不替代这些门禁。
3. 推荐顺序：
   1. 负责人确认并实施 **R2-FIX-01/02/03**（最低层受控模式闸门 + 不需 key 的本机合成默认模型 + 阻断 V1 真实配置继承/执行）；补真实 Provider 拦截、Agent/路由绕过、迁移继承、unknown 不重提的自动化测试（全部本机/合成，不调用真实模型）。
   2. 实施 **R1-FIX-01** 最小 UI 提示/文案修正；在隔离 V2 构建中用脱敏 V1 样例做一次只读打开与哈希比对（R1/R5 证据），再验证 V2 新项目合成计划不写 V1 文件。
   3. R3 隔离身份/版本/NSIS 构建与 R4 干净机合成黄金流程；之后才是 R5 升级回退与 R6 发行说明披露。
   4. 真实付费模型内测在任何情况下继续冻结，直至费用硬保护、账单追溯与 `WP05-REAL-01` 修复并按 D03/D08 另行审批。

### 5.6 本轮写入与结束

- 本轮仅追加本部分与顶部状态行到 `docs/eVideoV2ImplementationPlan.md`；未修改产品源码、配置、锁文件、Model Catalog、项目数据、测试或证据。
- 未执行真实模型/供应商调用、未产生费用；未打包、未运行 NSIS、未执行干净机验收；未提交或推送 Git。
- 本轮没有重跑测试或重新验收；5.3.4 的既有测试证据来自 M0 证据目录，不能替代 R1/R2 修复后的自动化验证与正式安装/干净机验收。
- 最终状态：`EVIDEO_V2_RELEASE_READINESS_PRECHECK_COMPLETE`。

## 第六部分：R2 受控模型安全定向修复（2026-12-18）

任务编号：`EVIDEO-V2-R2-CONTROLLED-MODEL-SAFETY`

最终状态：`EVIDEO_V2_R2_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS`

### 6.1 基线、工具与边界

- 分支 / HEAD：`V1.0.0.0_dev` / `327705043a4769e7a8b1e65765b270045d75c582`，相对 `origin/V1.0.0.0_dev` 为 ahead 5 / behind 0。
- 开工前：25 个已跟踪修改、0 个暂存、156 个顶层未跟踪条目；结束时：31 个已跟踪修改、0 个暂存、186 个未跟踪条目。既有未提交修改全部保留；未执行 reset/clean/restore/checkout/rebase/merge/commit/push。
- 开工前 3 小时内相关目录无其他写入，未发现并行修改者。
- 工具：锁定 Bun 1.4.4（`toonflow/.hutch/toolchains/bun/1.4.4/windows-x64/bun.exe`，未使用 PATH 1.3.13），Node `v24.19.0`；`doctor` 记录 `bunMatchesLock=true`、`productVerificationImports=[]`。
- 仅为开发机隔离目录、回环服务和合成输入上的自动化证据；未调用真实模型、未产生费用、未打包 NSIS、未安装或执行干净机验收。

### 6.2 修改文件与目的

| 文件 | 性质 | 目的 |
| --- | --- | --- |
| `toonflow/packages/modelCatalog/controlledExecution.ts` | 新增 | 集中式受控内测执行模式（默认 `standard`，仅桌面受控宿主显式设 `controlledBeta`）；稳定错误码 `MODEL_EXECUTION_BLOCKED_CONTROLLED_BETA`；内置合成连接 ID 与回环端点判定 |
| `toonflow/packages/modelCatalog/protocolRegistryA1.ts` | 修改 | `resolveAdapter` 仅在受控内测模式下允许 `executionKind==="synthetic"` 适配器进入 production；标准 production 保护不变 |
| `toonflow/apps/desktop/src/syntheticLoopback.ts` | 新增 | 桌面进程内 `127.0.0.1` 随机端口合成 Chat 服务；在本地 Model Catalog 幂等写入内置合成连接、3 个模型与默认模型 |
| `toonflow/apps/desktop/src/index.ts` | 修改 | Windows x64 受控桌面构建启动即设置 `controlledBeta`（本机/远程/宿主模式统一生效） |
| `toonflow/apps/desktop/src/modelCatalogBridge.ts` | 修改 | 打开本地目录前设置 `controlledBeta`；启动/停止合成回环服务；目录打开后写入内置合成模型；对设置测试回传受控拒绝码 |
| `toonflow/apps/server/src/utils/media/syntheticMedia.ts` | 新增 | 本机合成图片（真实 PNG）与视频（有本机 FFmpeg 时生成可解码 mpeg4 MP4；无 FFmpeg 时回退最小 ftyp 占位）适配器 |
| `toonflow/apps/server/src/utils/ai/chatV2.ts` | 修改 | Chat 最终闸门：`resolveLocalChatModel` 在返回可执行配置前校验执行模式 |
| `toonflow/apps/server/src/utils/media/localProviders.ts` | 修改 | 解析/列举 synthetic 媒体适配器；在 `resolveLocalMediaProvider`、`assertLocalMediaExecutionAllowed`、`testLocalMediaProvider` 校验执行模式 |
| `toonflow/apps/server/src/utils/media/generation.ts` | 修改 | `configuredProvider` 区分 synthetic 适配器；受控内测拒绝多租户/模型路由密文分支 |
| `toonflow/apps/server/src/utils/media/tasks.ts` | 修改 | `start` 与 `launch` 在落盘/状态变化前校验执行模式（覆盖计划步骤、设置任务测试、显式恢复） |
| `toonflow/apps/server/src/utils/creativeRuns.ts` | 修改 | v2 计划媒体步骤被受控拒绝时记为 `failed` 并保存可读拒绝原因（原错误码仍抛出） |
| `toonflow/apps/server/src/agent/tools/creative.ts` | 修改 | v1 Agent 计划步骤执行同样保留 `failed` 状态与受控拒绝消息 |
| `verification/controlledModelSafety.test.ts` | 新增 | 11 项 R2 自动化验证（覆盖本任务第三部分 1–12 项） |
| `docs/eVideoV2ImplementationPlan.md` | 修改 | 记录 R2 修复状态、实现位置与证据（本节及顶部状态行） |

未修改 V1 迁移/数据库 schema、Project schema、EditPlan/renderJob、费用系统、UI 布局、上游包名/锁文件；未新增依赖。

### 6.3 真实 Provider 服务端拦截（R2-02）

统一判断：`controlledExecution.ts` 的 `assertModelExecutionAllowed`。仅在宿主显式进入 `controlledBeta` 时生效；允许 `executionKind==="synthetic"`，以及内置合成连接 `eVideoSyntheticLoopback`（`openai-completions` 且端点为回环）。其余（含用户手动添加的 OpenAI/Anthropic/Kling、填写 API Key、设为默认、V1 迁移带入）一律在请求发出前以 HTTP 403 + `MODEL_EXECUTION_BLOCKED_CONTROLLED_BETA` 拒绝。非受控开发/测试环境不设置该模式，保持既有行为。

| 调用路径 | 最终检查位置 |
| --- | --- |
| Chat（`/api/agent`、`/api/ai/generate`、Agent Runtime 建模型） | `resolveLocalChatModel`（`chatV2.ts`）在 `createExecutionSnapshot` 后校验；`getConfiguredModel` 的所有调用方共用 |
| Creative Plan 审批后步骤（v1/v2） | `executePlanStepV2`/`runPlanV2`/Agent `executeCreativeStep` → `mediaTasks.start`/`launch` → `assertLocalMediaExecutionAllowed`；真正调用前 `resolveLocalMediaProvider` 再校验 |
| 图片/视频生成（HTTP、Canvas 节点、Agent 媒体工具、Creative Plan） | `mediaTasks.start`（有任务）与 `configuredProvider` → `resolveLocalMediaProvider`（无任务/恢复/价格） |
| 模型设置中的 Kling 连接测试 | `testLocalMediaProvider` 入口校验（先于任何 `requestKling`） |
| 模型设置中的 Kling 任务测试 | 与普通媒体任务相同：`/api/ai/media/generate`（带 `taskId`）→ `mediaTasks.start` → 闸门 |
| 显式重试与任务恢复 | `mediaTasks.launch`（含 `status(resume=true)`）先校验；`generateMedia` 恢复分支经 `configuredProvider` 再校验；拒绝时保留 UNKNOWN 状态 |
| Agent 可触达工具 | Chat 模型经 `getConfiguredModel`；`context.media.generateImage/Video` 经 `generateMedia`；计划工具经 `mediaTasks`；多租户/模型路由密文分支在 `configuredProvider` 直接拒绝 |

### 6.4 默认本机合成/回环能力（R2-01）

- 桌面受控宿主（`registerModelCatalog`，仅 Windows x64 本地目录路径）启动 `http://127.0.0.1:<随机端口>` 合成 Chat 服务，并在本地 Model Catalog 幂等写入连接 `eVideoSyntheticLoopback`（`openai-completions`，无需用户输入 Key，内置占位密钥仅用于通过既有凭据状态投影，不会外发）与模型 `eVideoSyntheticChat`、`eVideoSyntheticImage`（`loopbackImage`）、`eVideoSyntheticVideo`（`loopbackVideo`），默认 `chat/image/video` 指向三者。
- 每次启动刷新内置连接端口；旧连接/旧密钥索引/默认以外的用户数据保留。
- 图片：服务端用 `node:zlib` 生成真实 PNG（按比例，最大边 256）；视频：优先用现有 `@/utils/ffmpeg` 找到的 FFmpeg 生成 1–8 秒 320×180 `mpeg4` MP4（`frag_keyframe+empty_moov`），本机无 FFmpeg 时回退最小 `ftyp` 占位（明确不可解码/不可作为成片）；Chat：固定中文合成文本 SSE/非流式响应，不访问任何外部服务。
- 未开放任意 URL Provider：受控内测只允许内置连接 ID + 回环端点或 `synthetic` 适配器；用户自建回环连接也被拒绝。

### 6.5 V1 配置隔离（R2-03）

- 不改变 V1→V2 迁移、不删除 V1 数据库/备份、不清理或覆盖真实凭据与旧连接；V1 自身数据目录与项目不受影响。
- V2 受控内测在迁移结果上补充内置合成模型并默认指向它们；迁移带入的真实连接仍保留在 V2 目录中，但其 `executionKind==="real"` 或连接 ID 非内置，在 R2-02 闸门被拒绝。
- 自动化用例：`createLegacyCatalogV1` → `migrateCatalogV1ToV2(buildScope:"production")` → 确认旧连接/凭据/默认仍可读 → 写入内置合成默认 → 显式调用旧真实 Chat 被拒绝且请求计数为 0，合成默认仍可用。

### 6.6 自动化结果（2026-12-18，锁定 Bun 1.4.4）

新增 `verification/controlledModelSafety.test.ts`：**11 pass / 0 fail**，覆盖全新隔离环境合成 Chat/图片/视频、用户真实 Provider 拒绝、Creative Plan 真实步骤拒绝、真实图片/视频拒绝、设置连接测试与任务测试拒绝、Agent 入口拒绝、V1 迁移配置拒绝、请求计数为 0、UNKNOWN 不重提、非受控开发回归。

- 既有 `verification/` Bun 套件：82 pass / 0 fail（m0Migration 6、projectModel 7、creativePlanV2 20、editing 12、editingC3 4、creativeRuns 21、klingVideo45 8、verificationTools 4）。
- `toonflow/tests/` 既有套件：52 pass / 0 fail（modelCatalogA1 19、modelCatalogV2 10、agentRuntimeSynthetic 2、chatV2 6、gatewayPolicy 3、pendingChat 5、sessionPersistence 2、syntheticProtocols 5）。
- Node 24 策略测试：13 pass / 0 fail（`creativePolicy`、`localGatewayPolicy`）。
- 类型检查：`apps/server`、`apps/web`、`apps/desktop` 均通过；`apps/server` 构建通过。
- 说明：`editingC3` 的“running 期间进度可见”断言对时序敏感，本轮同代码连续运行中曾 2 次未观察到中间进度（0,0,…）、第 3 次通过；本轮未修改 editing 路径，失败与通过日志均保留在证据目录，属于既有测试稳定性问题，不通过弱化断言规避。

### 6.7 外部请求未发出与 UNKNOWN 回归证据

- 证据目录：`verification/evidence/v2-r2-controlled-model-safety-20261218/`（`logs/test-*.txt`、`logs/typecheck-*.txt`、`logs/build-server.txt`、`data/test-summary.json`、`data/git-state.json`、`data/doctor.json`）。
- 请求计数：测试为真实 Provider 场景启动 `127.0.0.1` 计数 HTTP 端点并断言 `requests()===0`：用户 OpenAI 兼容 Chat（含默认切换）、Kling 图片、Kling 视频、设置内 Kling 连接测试、设置内任务测试、Creative Plan 真实步骤、Agent 媒体工具、V1 迁移真实 Chat；均先得到 `MODEL_EXECUTION_BLOCKED_CONTROLLED_BETA`，计数为 0（对应 `controlledModelSafety.test.ts` 断言）。
- UNKNOWN：新增用例将 `mediaTasks` 记录置为 `state:"unknown"` 并带原外部任务 ID，受控内测下调用 `status(resume=true)` 被闸门拒绝、计数 0、任务状态保持 `unknown` 且外部 ID 不变；既有 `klingVideo45`（8 项，含 unknown 只 GET、不重复 POST）、`creativeRuns`、`creativePlanV2` UNKNOWN 回归全部通过。未改变非受控模式下真实 Provider 的恢复语义。

### 6.8 限制与后续

1. **未进行桌面重新构建/安装验收**：现有 `toonflow/build/desktop/app/stable-win-x64/eVideo-Setup.tar.zst` 仍是本轮之前的归档（`doctor` 记录 buildHash `70h0q2jiku1e`），不含本次 R2 改动；本轮未打包 NSIS、未执行干净机验收。
2. **合成 Chat 能力有限**：内置合成 Chat 是固定文本的流式回环响应，不会主动发出 `submitCreativePlan(V2)`/`executeCreativeStep` 等工具调用；`verification/desktopSandbox.ts` 自建的含工具调用回环 Chat 连接在受控内测中会被 R2 闸门拒绝。因此 R4“合成 Chat → Creative Plan v2 → 审批”闭环仍需另行批准的最小合成 Agent 行为扩展或验收夹具方案；不影响 R2 安全边界，但影响 R4 完整黄金流程。
3. **合成视频在无 FFmpeg 时仅为占位容器**：R3 要求内置 FFmpeg 后才会产出可解码、可进入 EditPlan/FFmpeg 渲染的本机合成视频；无 FFmpeg 的隔离环境只能验证元数据/文件形态。
4. **真实外部 Kling UNKNOWN 桌面流程仍未实测**（既有 WP05-REAL-01 限制，本轮不扩围）；真实模型调用继续冻结。
5. R1（最小 UI 文案/提示）、R3（独立版本/NSIS/干净机）、R4（干净机黄金流程）、R5（V1 升级回退）、R6（发行说明）均未开始，不因本轮完成而改变状态；R1 与本轮改动无冲突，**具备进入 R1 最小修复的条件**。R4 需要先解决上面第 2 条的合成 Agent 能力问题。真实付费模型与 R4/R5 最终验收继续需负责人另行批准。

### 6.9 结束确认

- 未自动启动 R1、R3、NSIS、打包或安装验收；未提交、推送、合并或改写历史。
- 最终状态：`EVIDEO_V2_R2_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS`。

---

## 第七部分：V2.0 用户体系决策关闭与路线图对齐（2026-12-22）

任务编号：`EVIDEO-V2-U1-DECISION-CLOSEOUT-AND-ROADMAP-ALIGNMENT`

最终状态：`EVIDEO_V2_U1_DECISION_CLOSEOUT_AND_ROADMAP_ALIGNMENT_COMPLETE_PENDING_OWNER_APPROVAL`

性质：规划文档修订，不是代码实施。本轮只修改 `docs/eVideoV2ImplementationPlan.md`（顶部状态记录、4.4 状态注记、本部分）与 `docs/eVideoV2ProductStrategyAndRoadmap.md`（顶部状态记录、11.4、14.5、18.1、18.3、18.5、21.4、25.1 与第 27 章）；未修改产品源码、配置、数据库 Schema、测试或安装包；未执行构建、测试、打包、安装或清理；未 commit、未 push；未重开 R1–R3；未启动 U2。

### 7.1 决策来源与 Git 基线

| 项目 | 内容 |
| --- | --- |
| 决策来源 | 负责人 2026-12-22 已确认的用户体系产品决策（见 7.4）；U1 只读调查报告 `EVIDEO_V2_U1_RESEARCH_COMPLETE_PENDING_OWNER_DECISIONS`（`EVIDEO-V2-U1-ARCHITECTURE-RESEARCH`，调查结果在会话中报告，未写入仓库） |
| 分支 / HEAD | `V1.0.0.0_dev` / `aeab5405adaf485846fe57a980b515734db00d8e`；相对 `origin/V1.0.0.0_dev` ahead 9 / behind 0 |
| 工作区（开工与收尾一致） | 67 项：48 个已跟踪文件修改（0 staged）、19 个未跟踪条目；无 stash、无进行中 merge/rebase；均为 R1–R3 及前序阶段未提交成果，本轮未覆盖、未回滚、未清理 |
| 本轮写入 | 仅上述两份现有规划文档；未新建平行总体规划文档 |

### 7.2 U1 调查结论采纳情况

U1 只读调查的结论与推荐已作为本轮修订依据（细节见调查报告 §3–§14）：

- 现有 Desktop 与 Local Server 同进程（`createApp()` + `127.0.0.1` 随机端口网关），本地模式没有任何用户身份；`packages/multiTenant/*` 是“主机多租户 + 模型网关 + 钱包”，不是软件授权系统。
- 复用现有 Server 承载中央授权服务会要求把本机信任路由（`/api/desktop/*`、`/api/workspaces/*` 等 242 个路由模块）暴露公网，因此不采用；采用独立轻量中央授权服务。
- 设备上限以数据库唯一约束 + 单事务原子占位保证；Refresh Token 服务端哈希存储与轮换；客户端凭据用 DPAPI 或等效安全存储。
- Local Server 必须在服务端执行授权检查，默认拒绝 + 显式分类；回环网关“Origin/Referer 缺失即放行”是必须在 U4 修复的现有缺陷；`pluginServer` 能力网关监听 `0.0.0.0`，需在 U4 检查监听地址与访问保护。
- 本机管理员能够修改客户端程序是现实限制，必须如实记录，不声称绝对防破解。

### 7.3 R1、R2、R3 当前状态（不重开）

| 门禁 | 当前状态 | 说明 |
| --- | --- | --- |
| R1 产品功能和工程数据 | 已完成负责人验收并冻结 | 实现记录 `EVIDEO_V2_R1_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS`（最小 UI 数据边界文案修正，7 个 `apps/web` Vue 文件） |
| R2 默认模型安全 | 已完成负责人验收并冻结 | 实现记录 `EVIDEO_V2_R2_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS`（受控内测默认本机合成/回环、真实 Provider 服务端拦截、V1 配置隔离） |
| R3 构建和安装 | 已由负责人接受并冻结，保留已知产物保留事件 | 实现记录 `EVIDEO_V2_R3_DATA_PATH_FIX_COMPLETE_WITH_ARTIFACT_PRESERVATION_INCIDENT_PENDING_OWNER_REVIEW`；证据 `verification/evidence/v2-r3a-product-identity-20261218/`、`v2-r3-minimal-isolation-20261221/`、`v2-r3-windows-installation-20261221/`、`v2-r3-windows-sandbox-acceptance-20261221/`、`v2-r3-windows-sandbox-run-20261221/`、`v2-r3-data-path-fix-20261221/` |

R3 已知产物保留事件（如实保留，不再调查、不修复、不追加治理任务）：

- 2026-12-21 运行 `bun run --cwd apps/desktop build` 时 Electrobun 清理了原 `artifacts` 目录，导致构建前已存在的两个最终安装包（V1 `eVideo-Setup-1.0.0-Offline.exe`、V2 `eVideo-V2-Setup-2.0.0-Offline.exe`）被删除，工作区与临时目录未找到同字节副本，无法恢复。
- 事件已在 `verification/evidence/v2-r3-data-path-fix-20261221/report.md` 第 7 节记录；负责人已接受 R3 结论，事件作为永久已知记录保留。
- 不恢复旧包、不重打包旧身份、不把该事件转为新的治理工作包；后续正式构建沿用 R3 修复轮已采用的隔离暂存工程打包方式，不覆盖已有安装包或验收证据。

R4、R5、R6：本轮无新增验收记录，仍按未完成处理；按 7.5 的顺序，在用户体系阶段（U1–U5）之后继续。

### 7.4 负责人已确认的用户体系决策

以下决策已由负责人确认，不再作为待讨论事项。

#### 7.4.1 用户和租户

- 一个用户只属于一个租户。
- 一个租户允许拥有多个用户账号。
- 第一版不开放自主注册，由管理员创建账号。
- 不引入多级 RBAC 或复杂企业身份管理。

#### 7.4.2 设备限制

- 每个账号最多激活两台设备。
- 设备数量按账号独立计算，不按租户计算。
- 支持设备撤销和重新激活。
- 不得通过数据库约束或业务逻辑意外把限制变成每租户两台。

#### 7.4.3 联网和授权状态

- 必须联网登录；必须定期向中央授权服务验证。
- 验证失败后进入受限状态，不额外提供未经批准的离线授权宽限期。
- 区分物理网络断开与客户端实际检测到验证失败的时间；不得把检测周期解释为已批准的离线使用许可。
- 受限状态允许只读浏览本地作品，但不允许修改、生成、渲染或 Agent 执行。
- 授权采用固定到期日，由管理员手动延期。
- 用户禁用、租户禁用、设备撤销和授权到期必须阻止后续受保护操作。

#### 7.4.4 本地数据

- V2.0 不实现账号级本地项目和素材隔离。
- 不迁移、不删除、不默认上传本地项目和素材。
- 不得向用户承诺不同 eVideo 账号在同一个 Windows 用户环境下拥有自动隔离的本地作品空间。

#### 7.4.5 中央授权服务部署与技术边界

负责人确认口径：**独立于用户客户端的轻量中央授权服务，可与其他 eVideo 后端服务共用服务器资源。**

- 授权服务与用户电脑上的 Desktop、Local Server 在逻辑和安全边界上分离，作为独立服务进程运行。
- 可以与其他 eVideo 后端服务部署在同一台由 eVideo 控制的云服务器上；第一版单实例轻量部署。
- 采用现有技术栈中合理可复用的 Express、Zod、Drizzle、SQLite。
- Token 采用 U1 调查建议的 opaque Token 方向；Refresh Token 服务端哈希存储，客户端凭据使用 Windows DPAPI 或等效安全存储保护。
- 中央授权服务负责账号、租户、授权和设备状态的权威判断。
- 不要求独立云服务器、独立数据库服务器、微服务集群或 Kubernetes。
- 不建设完整 SaaS 管理平台，不建设复杂企业管理后台；管理员第一版通过简单管理接口或轻量管理方式创建、禁用、延期账号和管理设备。
- 不把现有 `packages/multiTenant/*` 的钱包结算、模型网关和创作主机直接改造成软件授权系统；允许复用技术经验，但需保持职责边界。

#### 7.4.6 授权安全边界

- 软件使用授权与 R2 真实模型付费调用授权完全独立；不得因用户登录成功而放宽 R2 模型调用限制。
- Desktop 主进程负责维护客户端授权状态；Local Server 必须在服务端执行授权检查，不能只依赖 UI 隐藏功能。
- HTTP API、Agent Tool、后台任务、任务恢复、媒体生成、FFmpeg、剪辑和插件入口必须纳入 U4 的授权保护范围。
- 默认拒绝，显式分类允许访问的入口。
- 本机管理员能够修改客户端程序的现实限制必须如实记录，不得声称绝对防破解。

#### 7.4.7 U1 待决策事项的关闭

| U1 §12 待决策事项 | 负责人结论 |
| --- | --- |
| 受限状态是否允许只读查看本地已有作品 | 允许只读浏览本地作品；不允许修改、生成、渲染或 Agent 执行 |
| 授权有效期口径 | 固定到期日，由管理员手动延期 |
| 同机切换账号时本地项目/素材是否按账号隔离 | V2.0 不实现账号级本地项目和素材隔离；不迁移、不删除、不默认上传 |
| 中央授权服务的部署归属 | 独立轻量中央授权服务，可与其他 eVideo 后端服务共用 eVideo 控制的服务器资源；第一版单实例 |

### 7.5 U2–U5 阶段规划（V2.0 主线，不是可选项）

主线顺序固定为：R1–R3（已完成负责人验收并冻结）→ U1 用户体系架构调查（已完成）→ U2 → U3 → U4 → U5 → 合成 Agent 创作闭环完善 → 真实作品质量验收。只有 U5 通过，才能将用户体系标记为完整交付。

| 阶段 | 目标 | 主要依赖 | 验收标准（摘要） |
| --- | --- | --- | --- |
| U2 中央授权服务 | 交付账号、租户、授权、设备数据模型，登录与验证 API，Token 生命周期、设备上限、管理员操作和服务端测试 | 无（可在现有产品代码之外独立推进）；负责人批准进入 U2 | 隔离数据目录可启动；账号、租户、授权、设备模型与登录、验证、刷新、登出 API 可用；每账号两台设备在并发下严格成立、第三台被拒；设备撤销与重新激活可用；管理员可创建、禁用、延期账号并管理设备；用户禁用、租户禁用、设备撤销、授权到期在下一次验证即生效；服务端自动化测试通过；无真实用户数据、无公网暴露 |
| U3 Desktop 登录与授权接入 | 交付登录流程、授权状态管理、凭据保护、设备激活、定期验证、受限状态及相应 UI | U2 API 契约；R3 冻结的数据路径与产品身份边界 | 未登录或受限时不能进入创作；必须联网登录并定期验证；DPAPI 或等效安全存储保护客户端凭据；设备激活占位，撤销后立即受限；受限状态只读浏览本地作品，不可修改、生成、渲染或 Agent 执行；退出登录与切换账号不删除本地数据；重启后重新验证；不以“隐藏工作区”作为完成标准 |
| U4 Local Server 全面授权保护 | 覆盖 HTTP API、Agent Tool、异步任务、媒体任务恢复、剪辑、插件入口及直接 HTTP 绕过场景；包括检查 `pluginServer` 的监听地址和访问保护 | U3 授权状态；U1 入口矩阵 | 默认拒绝 + 显式分类，未归类入口 fail-closed；受限状态下所有受保护入口被服务端拒绝且无副作用；回环端口直接调用（无 Origin/Referer）不能绕过；任务恢复、Agent Tool、后台任务、媒体生成、FFmpeg、剪辑、插件入口均受保护；R2 闸门仍然生效 |
| U5 端到端验收 | 端到端验收用户体系完整链路 | U2–U4 | 覆盖正常登录、两台设备上限、第三台设备拒绝、设备撤销、用户禁用、租户禁用、授权到期、手动延期、断网受限状态、只读浏览、API 绕过和 R2 授权独立性；真实桌面/安装包验收并封存脱敏证据；未验项明确 |

说明：

- U2–U5 不改变已冻结的 R1–R3 范围，不重开已验收的 C1/C2/C3 剪辑能力与 M0 结论。
- 不扩大 V2.0 用户体系范围为完整 SaaS、企业 IAM、云端项目存储或多人协作平台；不建设多级 RBAC、SSO、支付与自动续费、经销商授权、云项目存储或多人协作。
- 用户体系完成后再继续合成 Agent 创作闭环完善和真实作品质量验收；R4–R6 在本轮无新增验收记录。
- 工作量与风险沿用 U1 报告 §13 的判断（U2 中、U3 中偏大、U4 大、U5 中；U4 为最大不确定项），不做无依据的人天估算。

### 7.6 与原规划的冲突及修订

| # | 原规划表述 | 冲突 | 本轮修订位置 |
| --- | --- | --- | --- |
| 1 | 路线图 11.4 把“认证/租户 ID”列为 Web 独立部署基础条件、后续交付（V2.2+） | 与 V2.0 必须交付用户体系冲突 | 路线图 11.4 表内措辞与表后注记：V2.0 交付的是软件使用授权（U2–U5）；完整 Web 账号体系与租户 ID 仍属 V2.2 |
| 2 | 路线图 14.5 把 Organization/Tenant、Membership、资源级权限全部列为“需要补齐”的后阶段能力 | 同上 | 路线图 14.5 增加 2026-12-22 边界说明：V2.0 只做轻量账号、租户、授权、设备；组织、成员、RBAC、SSO 仍属 V2.2+ |
| 3 | 路线图 18.1 版本策略、18.3 阶段 1 未包含用户体系 | 用户体系不在 V2.0 主线 | 路线图 18.1 的 `V2.0.x` 定义与 18.3 阶段 1 的核心交付、依赖条件、验收标准、与其他阶段关系补充用户体系（U1–U5） |
| 4 | 路线图 18.5 的 V2.2 核心交付含“认证与组织/成员/权限” | 易被读成 V2.0 不做认证 | 路线图 18.5 明确为企业组织身份与服务端多租户隔离，与 V2.0 软件使用授权区分 |
| 5 | 路线图 21.4 的 V2.0 验收门禁未包含用户体系 | 门禁遗漏 | 路线图 21.4 新增第 9 条：U5 通过才算用户体系完整交付 |
| 6 | 路线图 25.1 的 V2.0 最小交付范围表无用户体系 | 范围表遗漏 | 路线图 25.1 增加“用户体系（V2.0 必须）”一行 |
| 7 | 路线图 26.4 的建议顺序（整体 E2E → NSIS → A-02 → V2.1） | 已被 R1–R3 验收与用户体系决策取代 | 以路线图第 27 章顺序为准；第 26 章历史记录保留 |
| 8 | 本文件 4.4 把 R1–R6 统一写为“均尚未完成” | R1–R3 已验收冻结 | 保留 4.4 原文为 2026-12-18 记录，其后加 2026-12-22 状态注记（见 4.4 引用块） |

### 7.7 仍需负责人决策或批准的事项

1. 是否批准进入 U2（本轮修订完成后停止，不自动启动 U2）。
2. 中央授权服务的具体部署资源与运维安排：主机、域名、证书、备份、管理员入口的保护方式与测试实例的提供时点（决策口径已定：可与其他 eVideo 后端服务共用 eVideo 控制的服务器资源，第一版单实例轻量部署）。
3. U5 通过后 R4（功能黄金流程）、R5（V1 兼容及升级回退）、R6（发行说明）的重新排期，以及是否与 U5 合并为同一次对外发放门禁。
4. 真实模型付费调用继续按 D03/D08 独立审批；本轮不授权任何真实计费调用。

不属于负责人决策的工程细节（由 U2–U4 实施时按 U1 推荐执行，如有偏离再登记）：Token TTL 与刷新周期、密码哈希与失败锁定参数、审计字段、表名与字段命名、管理接口形态。

### 7.8 本轮边界与结束确认

- 仅修改两份现有规划文档；未新建平行总体规划文档。
- 未修改产品源码、配置、数据库 Schema、测试或安装包；未执行构建、测试、打包、清理或安装；未 commit、未 push；未覆盖或回滚其他开发者工作。
- 未重开 R1、R2、R3；未恢复旧安装包；未追加治理任务。
- 最终状态：`EVIDEO_V2_U1_DECISION_CLOSEOUT_AND_ROADMAP_ALIGNMENT_COMPLETE_PENDING_OWNER_APPROVAL`
- 本轮完成后停止，等待负责人审阅和批准，不自动启动 U2。

---

## 8. 用户体系 U3 Desktop 授权接入状态回写（2026-12-22）

本章只追加 U3 交付状态，不改写第 1–7 部分的历史结论。

| 阶段 | 状态 |
| --- | --- |
| U2 中央授权服务 | 已完成实施并经负责人接受（`EVIDEO_V2_U2_ACCEPTED_WITH_KNOWN_LIMITATIONS`）；U3 未修改 U2 任何代码 |
| U3 Desktop 登录与授权接入 | `EVIDEO_V2_U3_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE_WITH_LIMITATIONS` |
| U4 Local Server 全面授权保护 | 未开始 |
| U5 端到端验收 | 未开始 |

U3 交付摘要（详见 `docs/eVideoV2U3DesktopLicenseIntegrationReport.md` 与 `verification/evidence/v2-u3-desktop-license-20261222/`）：

- Desktop 授权客户端（Electrobun 主进程，`apps/desktop/src/license/`）：适配 U2 `login / verify / refresh / logout / devices / devices/revoke`；Access Token 仅进程内存；Refresh Token 与 deviceKey 使用当前 Windows 用户 DPAPI；密码不持久化；DPAPI 不可用或凭据损坏时 fail-closed，不降级明文。
- 授权状态机五状态（`UNAUTHENTICATED / AUTHENTICATING / AUTHORIZED / RESTRICTED / LOGGING_OUT`）；默认 300 秒验证周期（`EV_LICENSE_VERIFY_INTERVAL_SECONDS` 可配，30–3600 秒），无离线宽限期；验证超过周期或任何服务端拒绝立即受限。
- 受保护操作拦截点在 Desktop 本机 HTTP 网关（Windows 内测 `localAlpha` 分支，`connection.ts`）：受限/未登录时拒绝项目修改、工作区与素材写入、生成、FFmpeg、剪辑/渲染、Creative Plan 写入与 Agent 操作，返回 403 `LICENSE_RESTRICTED`；只读 GET 与非创作本机操作放行。
- 登录对话框、受限提示条、设置面板「账号与授权」、工作台用户卡片账号行。
- 授权服务地址配置：`EV_LICENSE_SERVICE_URL` → 打包 `licenseService.json` → 未配置即受限（不硬编码任何地址）。
- 自动化测试：`verification/desktopLicense.test.ts` 28 pass、`verification/desktopLicenseGateway.test.ts` 2 pass，含隔离 U2 服务 + 真实 DPAPI + 回环 HTTP 的真实集成用例。
- 限制：本机 Bun 1.3.13 与锁 1.4.4 不一致，导入完整 Local Server 的既有回归（含 R2 闸门）在 `bun test` 下被 undici 初始化错误阻塞，需在 Bun 1.4.4 环境补跑；真实桌面 UI 人工验收与正式授权服务地址配置留待 U5。
- 本轮停止，不自动启动 U4。

## 9. 用户体系 U4 Local Server 独立授权保护状态回写（2026-12-22）

本章只追加 U4 交付状态，不改写第 1–8 部分的历史结论。

| 阶段 | 状态 |
| --- | --- |
| U2 中央授权服务 | 已完成实施并经负责人接受（`EVIDEO_V2_U2_ACCEPTED_WITH_KNOWN_LIMITATIONS`）；U4 未修改 U2 任何代码 |
| U3 Desktop 登录与授权接入 | 已验收（`EVIDEO_V2_U3_ACCEPTED_WITH_KNOWN_LIMITATIONS`）；U4 未修改 U3 凭据保护与状态机 |
| U4 Local Server 独立授权保护 | `EVIDEO_V2_U4_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE` |
| U5 端到端验收 | 未开始 |

U4 交付摘要（详见 `docs/eVideoV2U4LocalServerLicenseEnforcementReport.md` 与 `verification/evidence/v2-u4-local-server-license-20261222/`）：

- 信任边界：U2 仍是唯一权威；Local Server 只接受 Desktop 主进程注入的**进程内**可信授权来源（U3 授权控制器），不读取任何 HTTP 输入、Cookie、查询参数或本地配置；没有来源时默认 `enforce` 且全部受保护操作拒绝（Local Server 启动默认未授权）。
- 统一授权策略模块 `toonflow/apps/server/src/utils/license/`：入口分类（默认拒绝 + 显式只读白名单，按实际副作用而非 HTTP 方法）+ 进程内授权边界（每次受保护操作在线确认，不缓存、不设本地时间窗口）。
- HTTP 覆盖：242 个 `/api` 路由中 64 个只读、178 个受保护；`/mcp`、`/a2a`、`/api/pluginServer/*` 与未知/歧义路径一律受保护；U4 收紧 `POST /api/ai/media/tasks/status`、`POST /api/media/preview`、`GET /api/workspaces/files/export`。
- 内部调用覆盖：Agent 运行与工具治理、MCP 工具、A2A、Single Agent、媒体生成、媒体任务启动/恢复、FFmpeg、媒体预览、渲染执行/收尾/惰性对账、Creative Plan 执行。
- 任务恢复：排队任务开始前、任务恢复前、收尾续跑前、惰性对账写回前均重新检查；受限时对账只读。已启动的任务不强制中途取消（已知限制）。
- 测试：U4 新增 23 个用例（策略 7 / HTTP 绕过 7 / 内部绕过 5 / 网关衔接 3 / 隔离真实集成 1）；回归全部通过（U2 23 + smoke、U3 28+8+2、R2 11、Local Server 路由 11 个文件、三端 typecheck、隔离 Server 构建）。
- 已知限制：已启动工作不中途取消；每次受保护操作一次在线确认；`settings/save` 等 U3 口径放行项保留；独立服务入口 `apps/server/src/index.ts` 无授权来源故只读；`pluginServer` 回环网关未单独加检查。
- 本轮停止，不自动启动 U5。

## 10. 用户体系 U5 部署准备与验收方案状态回写（2026-12-22）

任务编号：`EVIDEO-V2-U5-DEPLOYMENT-READINESS-AND-ACCEPTANCE-PLAN`

本章只追加 U5 准备状态，不改写第 1–9 部分的历史结论。完整报告：`docs/eVideoV2U5DeploymentReadinessReport.md`（12 个必备章节：Git 基线、U1–U4 基线核实、中央授权服务部署现状、Desktop 正式配置现状、Windows 安装包构建与保护、U5 验收矩阵、已具备/未具备条件、风险与阻断、负责人决策清单、分阶段实施顺序、禁止事项与停止条件）。

| 阶段 | 状态 |
| --- | --- |
| U2 中央授权服务 | 已接受（`EVIDEO_V2_U2_ACCEPTED_WITH_KNOWN_LIMITATIONS`）；本轮只读核实，未修改 |
| U3 Desktop 登录与授权接入 | 已接受（`EVIDEO_V2_U3_ACCEPTED_WITH_KNOWN_LIMITATIONS`）；本轮只读核实，未修改 |
| U4 Local Server 独立授权保护 | 负责人已接受（`EVIDEO_V2_U4_ACCEPTED_WITH_KNOWN_LIMITATIONS`）；本轮只读核实，未修改 U4 报告与证据 |
| U5 部署准备与验收方案 | `EVIDEO_V2_U5_DEPLOYMENT_READINESS_COMPLETE_PENDING_OWNER_DECISIONS`（本轮） |
| U5 实际实施（部署、打包、验收） | 未开始，等待负责人决策 |

本轮 Git 基线（2026-12-22 15:31 只读采集）：分支 `V1.0.0.0_dev`、HEAD `aeab5405adaf485846fe57a980b515734db00d8e`、67 个已跟踪修改 + 46 个未跟踪条目、0 暂存、0 stash、无进行中 merge/rebase、无异开发者并发修改；Bun 锁 1.4.4 位于 `D:\DevHome\.bun\versions\1.4.4\bun.exe`（PATH 上的 1.3.13 不满足 doctor 要求）。

核心结论（详见报告 §0、§7–§9）：

- 已具备：U1–U4 交付与证据闭合；授权服务可隔离启动、可构建（`build/index.js` 与源码同步）、配置全部环境变量化、默认回环、管理接口鉴权、日志无凭据；数据模型覆盖已确认产品规则；Desktop 配置链 fail-closed + DPAPI；Local Server 服务端授权边界已交付；R2 闸门与软件授权 0 耦合；工具链（Bun 1.4.4 / Electrobun 2.0.5 / NSIS 3.13 / csc / hutch）就位；R3 保护基线清楚。
- 阻断缺口：① `licenseService.json` 没有打包注入通道（`electrobun.config.ts` 的 `build.copy` 白名单无该项）→ 正式包必然 `RESTRICTED / SERVICE_NOT_CONFIGURED`；② 现有 `build/desktop/products/v2/**` 与 R3 交付安装包全部早于 U2–U4（已解归档实测不含任何 U 系列代码），且不得在主工作区重打（Electrobun 会清 `artifactFolder`）；③ 正式部署资源（主机/域名/证书/守护/凭据/备份）为零；④ 真实桌面 UI、服务重启恢复、备份恢复、迁移升级、异机验收均未实测。
- 需负责人决策 18 项（D-01…D-18），其中必须先答复：部署主机、正式域名、HTTPS 证书与续期、运行环境与进程守护、管理凭据责任、备份频率与恢复责任、正式/测试隔离方式、异机验收设备、正式版本号与发布目录、以及是否批准为 U5 修改 `electrobun.config.ts` 注入 `licenseService.json`（D-12）。

推荐顺序：U5-0（本轮，已完成）→ U5-1 负责人决策与资源到位 → U5-2 预部署工程补齐（构建配置 + 打包断言 + 运维脚本）→ U5-3 预发部署与 A 组部署验收 → U5-4 新 V2 安装包（隔离暂存工程）→ U5-5 干净机/沙箱 B 组 + C/D/E 组 → U5-6 异机 F 组与收口。

本轮边界：只新增 `docs/eVideoV2U5DeploymentReadinessReport.md` 并追加本文件第 10 章与路线图第 30 章；未修改产品源码、配置、安装器、构建脚本、测试、数据库或既有证据；未构建、未打包、未安装、未部署、未生成凭据或证书、未连接真实用户数据、未调用真实模型；未 commit、未 push。

最终状态：`EVIDEO_V2_U5_DEPLOYMENT_READINESS_COMPLETE_PENDING_OWNER_DECISIONS`。等待负责人审阅并确认后再进入 U5 实际实施，不自动启动。

---

## 11. 用户体系 U5-2 工程缺口关闭（2026-12-23）

任务编号：`EVIDEO-V2-U5-2-ENGINEERING-GAP-CLOSURE`

最终状态：`EVIDEO_V2_U5_2_ENGINEERING_GAP_CLOSURE_COMPLETE_PENDING_OWNER_ACCEPTANCE`

性质：仅落实负责人已确认且不依赖正式部署资源的工程工作。未执行正式部署，未生成正式凭据/证书，未构建或安装正式 V2 安装包，未连接真实授权数据库或用户数据，未调用真实模型。

### 11.1 负责人决策与本轮范围

| 决策 | 已确认结果 | 本轮落实 |
| --- | --- | --- |
| D-01 | `need_resource` | 记录为正式部署阻断；不自行选择服务器，不部署 |
| D-08 | `vm` | 记录后续异机验收采用持久化 Windows x64 VM；本轮未申请或启动 VM |
| D-09 | `2.0.0_unsigned` | 正式目标保持 2.0.0、内部受控验收包暂不签名；本轮隔离机制验证包为 NotSigned，不是交付包 |
| D-10 | `approve` | 发布构建忽略运行时授权环境变量，只认严格校验的包内配置；开发构建保留环境变量注入 |
| D-11 | `retain` | 记录卸载/删除安装目录数据时保留 `%LOCALAPPDATA%\eVideoV2` 授权凭据；本轮不修改卸载器，未把该口径写成新安装验收 |
| D-12 | `approve` | 实现模板、显式目标环境 HTTPS 参数、`build.copy` 注入与构建资源/最终 NSIS 包双层断言 |
| D-13 | `conditional` | 只回归既有白名单，不扩大 API/原生操作/状态机；确认受限状态无创作副作用 |
| D-16A | `reject` | 不修改 Express `trust proxy`，不信任转发头；补充反代限流模板与行为测试，未声称真实反代验收 |
| D-16B | `approve` | 高版本数据库在迁移/PRAGMA/建表前 fail-closed，不降级、不改数据 |
| D-17 | `combined` | 记录后续 R4/R5/R6 与 U5 总体验收门禁合并组织；R4/R5/R6 仍未实施、未验收 |
| D-18 | `approve` | 真实模型付费调用仍独立审批；本轮仅运行 R2 受控安全回归，无真实调用 |

### 11.2 实施结果

- WP1（D-10）：`licenseConfig` 新增编译期冻结的开发/发布策略；发布策略忽略 `EV_LICENSE_SERVICE_URL`、`EV_LICENSE_VERIFY_INTERVAL_SECONDS`，只接受包内 `licenseService.json`。缺失、非法、环境不符或含秘密字段均进入 `RESTRICTED / SERVICE_NOT_CONFIGURED`；开发策略继续允许回环地址注入。未改 U2 API 或 U3 状态机。
- WP2（D-12）：新增严格配置契约与无地址模板；`build.ts` 对 `build`/`package` 强制要求 `--license-environment <production|isolated>` 与 `--license-service-url <HTTPS URL>`，生成到 `build/desktop/licenseService/licenseService.json` 并由 Electrobun 白名单复制到 `resources/licenseService.json`。构建后读取实际 `Resources/<hash>.tar.zst` 断言；NSIS 后从最终 `.exe` 提取内嵌 `installerPayload.tar`，验证唯一正确成员、目标环境 URL、严格字段、无秘密、无 License Server 代码或 SQLite 文件；断言失败使构建失败。正式环境拒绝 HTTP、回环、IP 字面量及保留测试域名；隔离环境仅允许无秘密的非正式 HTTPS 测试地址。
- WP3（D-16A）：未改 `app.set("trust proxy", ...)`（保持未设置）、未改登录限流默认值（120 次/600 秒）、未新增对 `X-Forwarded-For` 的信任。新增 `toonflow/apps/licenseServer/deploy/nginxRateLimit.txt`，按真实 TCP 对端 `$binary_remote_addr` 对 `/api/license/auth/login` 限流并清空转发头。该模板和回环行为测试均未在真实反向代理环境验证。
- WP4：`openLicenseDatabase` 在打开 SQLite 前调用 `icacls` 收紧数据目录：当前服务进程账号、SYSTEM、Administrators 完全控制；移除继承 ACE 与常见宽泛主体，并重置既有数据库/WAL/SHM 为受保护目录的继承 ACL。失败即拒绝启动。License Server 无文件日志目录，日志仍只写 stdout；未改 SQLite 模型或 U2 API。
- WP5（D-16B）：`assertLicenseDatabaseVersionSupported` 在任何 journal mode、建表或 migration 写入前只读检查 `licenseSchemaMigration` 最高版本；既有数据库先以只读连接预检，避免高版本 WAL 自动 checkpoint 改变字节；高于当前支持版本抛 `LICENSE_DATABASE_VERSION_TOO_NEW`，启动与迁移 CLI 输出脱敏诊断并退出 1。空库、低版本升级、当前版本与幂等性保持正常。
- WP6（D-13）：未扩大任何白名单。只读分类与真实 Local Server 回归确认：受限时可查看本地作品；项目/素材写入、媒体生成、FFmpeg、渲染、Creative Plan、Agent/MCP/A2A 均 403 `LICENSE_RESTRICTED` 且无文件副作用；设置偏好保存仍可用。U3 网关较宽松的条目仍由 U4 Local Server 独立拒绝。

### 11.3 测试、隔离打包与证据

- 新增验证 24 项：`licenseBuildConfig` 9、`licenseMigrationSafety` 6、`licenseReverseProxyBoundary` 3、`licenseWindowsAcl` 3、`licenseRestrictedWhitelist` 3。
- 既有回归：U2 23 项 + 17 步隔离冒烟；U3 38 项；U4 28 项；R2 11 项；其他 Bun 验证 109 项；Node 策略 13 项。全部通过。三端 typecheck 与既有构建回归另见证据；不把编译或自动化结果当作真实 UI/部署验收。
- WP2 完整打包仅在新建隔离暂存工程 `out/u5-2MechanismBuild/run-20261223-093849/workspace/toonflow` 执行，未在 `toonflow` 主工作区运行 Electrobun。使用 Bun 1.4.4、Electrobun 2.0.5、NSIS v3.13、离线物料与无秘密 `isolated` 地址 `https://license.u5-2.invalid`；最终非交付机制包位于该暂存工程的 `build/desktop/products/v2/artifacts/eVideo-V2-Setup-2.0.0-Offline.exe`，445,594,713 字节，SHA-256 `9acc04358f2612d52ba485b270b1bbacf9b00d2edb67fe4e0d311ac53198a655`，NotSigned，未安装、未作为正式包交付。
- 最终安装包断言实际命中 `eVideoV2/Resources/app/resources/licenseService.json`（134 字节），环境 `isolated`，URL 与构建输入一致；归档中无 `licenseServer` 服务端目录或 `license.sqlite*`。
- R3 两个已接受安装包哈希复核与历史一致（V1 `73ad915a…cabbf`，V2 `613917bd…42f3`）；既有 U2–U5 证据目录不改写。
- 本轮证据目录：`verification/evidence/v2-u5-2-engineering-gap-closure-20261223/`；manifest、seal、verify-manifest 结果以该目录内记录为准。

### 11.4 已知限制与未完成事项

- D-01 正式部署主机仍为 `need_resource`；D-02 正式域名、D-03 TLS 证书/续期、D-04 运行环境/守护、D-05 管理凭据、D-06 备份恢复、D-07 正式/测试隔离均未落实。D-01 的阻断不因本轮工程完成而解除。
- 未部署 License Server、未验证真实反向代理/证书/服务账号、未生成正式管理员凭据、未做正式备份恢复或生产 ACL 操作。
- 未构建/安装正式 V2 包，未做真实桌面 UI 人工验收、真实安装包端到端验收、服务重启/崩溃恢复或持久化 Windows VM 异机验收。
- WP2 机制包仅证明构建注入与最终包断言；其中 `isolated` 测试地址不可用于正式交付。正式发布必须另传经确认的 `production` HTTPS 地址并重新构建。
- U5-2 完成不等于 U5 完成或正式部署完成；后续 U5-3 仍需负责人先确认 D-01 至 D-07 等部署资源与责任。
- R4/R5/R6 未实施、未验收；D-17 只记录后续与 U5 合并门禁的组织方式，不伪造完成状态。

### 11.5 结束判断

- U5-2 工程缺口关闭完成，等待负责人审阅验收。
- 满足进入 U5-3 的工程前置条件，但不满足开始正式部署的资源条件；不得自动启动 U5-3。
- 未修改 R1–R3 冻结实现、V1 代码/正式发布物、R3 已接受安装包/证据、U2 Token 生命周期、U3 状态机、U4 白名单或 R2 闸门。

```text
EVIDEO_V2_U5_2_ENGINEERING_GAP_CLOSURE_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

---

## 12. 用户体系 U5-L1 内部测试授权准备（2026-12-23）

任务编号：`EVIDEO-V2-U5-L1-INTERNAL-LICENSE-TEST-READINESS`

最终状态：`EVIDEO_V2_U5_L1_INTERNAL_TEST_LICENSE_READINESS_COMPLETE_PENDING_OWNER_ACCEPTANCE`

性质：在 U5-2 工程补齐基础上，为负责人本机人工验收（U5-L2）、公司局域网测试部署（U5-L3）、内部测试包（U5-L4）与反馈收口（U5-L5）建立可执行工程条件。本轮**未实际执行**主机部署、证书安装、防火墙修改、LAN 端口开放、长期测试服务启动、真实凭据创建或最终测试安装包构建。

### 12.1 负责人已确认的内部测试决策

- 内部测试授权采用统一受控测试 License Server，运行在负责人自己的 Windows 开发电脑。
- 测试人员与负责人位于同一公司局域网，通过负责人电脑的局域网 IP + HTTPS 端口访问测试授权服务。
- 测试服务与正式授权服务完全隔离；测试账号由管理员创建；每账号最多 2 台设备；不开放自主注册。
- 授权固定到期日，由管理员手动延期；不提供离线宽限期；断网或授权服务不可用时客户端进入受限状态。
- 本轮不等于已经成功在负责人电脑上部署局域网测试服务。

### 12.2 U5-L 与 U5-P 路线

| 路线 | 定义 | 当前状态 |
| --- | --- | --- |
| U5-L1 | 本地授权服务闭环准备及验收 | 本轮工程准备完成，等待负责人验收 |
| U5-L2 | 负责人本机 Desktop 人工验收 | 未执行；需负责人接受 U5-L1 并提供本机测试目录/运行时管理员凭据 |
| U5-L3 | 公司局域网测试服务部署及连接验收 | 未执行；需负责人确认 LAN IP、CIDR、Profile、端口、证书、nginx 与防火墙执行批准 |
| U5-L4 | 内部测试包构建、安装及交付 | 未执行；依赖 U5-L2/U5-L3 通过及最终确认的 LAN HTTPS 地址 |
| U5-L5 | 内部测试反馈收口 | 未开始 |
| U5-P1 | 正式部署资源准备 | 独立延后；不阻塞 U5-L |
| U5-P2 | 正式预发部署及服务验收 | 独立延后；不阻塞 U5-L |
| U5-P3 | 正式安装包及异机验收 | 独立延后；不阻塞 U5-L |

边界：U5-L 不依赖正式服务器、正式域名或正式凭据；U5-P 不阻塞 U5-L。内部测试环境不能升级或伪装成正式生产环境，内部测试通过不代表正式生产部署通过。U5-2 证据与已接受成果保持不变。

### 12.3 本轮工程落实

- **WP1 路线与文档**：在现有实施计划、产品战略路线图和 U5 部署准备报告中收口 U5-L1–L5 与 U5-P1–P3；新增一份 `docs/eVideoV2U5L1InternalTestLicenseOperations.md` 操作与验收清单，不建立平行总体规划。
- **WP2 隔离测试 License Server**：`licenseServer` 新增可选 `EV_LICENSE_ENVIRONMENT=internal-test`；该环境强制 `EV_LICENSE_HOST=127.0.0.1`、`EV_LICENSE_PORT=8092`，强制显式 `EV_LICENSE_DATA_DIR` 为仓库外且不在 eVideo 用户数据目录内的绝对路径。默认/生产配置行为保持不变。新增生命周期脚本 `Manage-InternalTestLicenseServer.ps1`（Start/Stop/Restart/Status/Health），核对锁定 Bun 版本、隐藏输入管理员凭据、PID 身份校验、回环健康与监听检查；不保存凭据、不自动删除数据。
- **WP3 局域网 HTTPS 反代**：更新 `toonflow/apps/licenseServer/deploy/nginxRateLimit.txt` 为 U5-L1 严格模板：只监听 `<OWNER_LAN_IP>:<HTTPS_PORT> ssl`，仅代理六个客户端路径+方法，默认 `location /` 返回 404；不暴露 `/api/license/admin` 与 health；按 `$binary_remote_addr` 限流，不信任转发头；保持 Express `trust proxy` 未设置和 U2 应用层登录限流。
- **WP4 证书方案**：优先公司内部 CA，备用独立测试 CA；新增 `Test-InternalTestCertificate.ps1` 与 `Test-InternalTestTlsEndpoint.ps1`，检查 SAN、有效期、EKU、私钥 ACL、证书/私钥匹配与链信任，并使用系统默认 TLS 校验。本轮未生成证书或私钥，未修改客户端 TLS 策略。
- **WP5 Windows 防火墙**：新增 `Add/Get/Remove-InternalTestFirewallRule.ps1` 与共享校验，只允许指定 RFC1918 窄网段访问指定 LAN IP 的 HTTPS 端口，拒绝 8092、Public/Any、宽网段；固定规则名/组，存在同名规则不覆盖，撤销前验证全部属性并按唯一 `Name` 删除，支持 `-WhatIf`。本轮未执行任何防火墙修改。
- **WP6 内部测试配置与构建准备**：Desktop 配置契约新增 `internal-test` 环境，只接受 RFC1918 LAN IPv4 字面量 + 显式 1024–65535 HTTPS 端口（不得 8092）+ 根路径，拒绝回环/公网/域名；发布策略继续忽略运行时授权地址环境变量；新增无地址模板；`internal-test` 构建记录标识 `V2.0.0 Internal Test Build` 与 `licenseEnvironment=internal-test`。版本保持 `2.0.0`，未构建最终测试安装包。
- **WP7 验收用例**：操作文档第 9 节列出授权业务、客户端、局域网、安装包四组可执行清单，全部标记为“未执行”，不得预先勾选。

### 12.4 验证与证据

- 新增 `verification/licenseInternalTestReadiness.test.ts`：覆盖隔离配置、数据目录/回环约束、Desktop `internal-test` 校验、发布策略/构建标识、反代路径方法白名单与实际 U2 路由对应、PowerShell 语法解析、防火墙/证书脚本静态安全边界、模板无秘密与文档收口。
- 更新 `verification/licenseReverseProxyBoundary.test.ts` 的模板断言为 U5-L1 严格白名单；保留真实 Express `trust proxy` 与登录限流行为测试。
- 回归 U2/U3/U5-2 相关验证与 typecheck；既有 U2–U5 证据目录只读校验，不改写。
- 本轮证据目录：`verification/evidence/v2-u5-l1-internal-license-test-readiness-20261223/`；manifest/seal/verify-manifest 结果以该目录记录为准。

### 12.5 仍待负责人提供/确认

- 负责人电脑最终 LAN IPv4、允许测试网段 CIDR、Windows 网络 Profile、LAN HTTPS 端口（建议 8443）。
- 公司内部 CA 是否可用；证书链、私钥、根证书路径与受控分发方式。
- nginx 安装来源/可执行文件路径（当前开发机未发现 nginx）。
- 仓库外测试数据目录、运行时管理员凭据（不得写入文件/脚本/证据）。
- 后续 U5-L3 防火墙真实执行批准、U5-L2 人工验收安排与 U5-L4 最终 `serviceUrl` 确认。

### 12.6 门禁判断

- 本地测试 License Server 工程准备完成；局域网 HTTPS 代理模板与检查脚本具备实施条件，但未在真实 nginx/主机验证；管理 API 仅回环的设计边界已由模板和静态验证固定；防火墙脚本具备安全执行/撤销设计但未执行；测试包配置机制准备完成但未构建最终包。
- 未影响 U2 API/Token 生命周期、U3 状态机、U4 白名单、Express `trust proxy`、应用层登录限流、R2 安全边界或正式发布策略。
- 可在负责人验收 U5-L1 后进入 U5-L2；U5-L3 仍需负责人确认实际 LAN/证书/nginx/防火墙参数，不自动启动。

```text
EVIDEO_V2_U5_L1_INTERNAL_TEST_LICENSE_READINESS_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

---

## 13. 产品成熟度基线状态回写（2026-12-23）

任务编号：`EVIDEO-V2-PRODUCT-MATURITY-BASELINE-01`

最终状态：`EVIDEO_V2_PRODUCT_MATURITY_BASELINE_COMPLETE_PENDING_OWNER_ACCEPTANCE`

性质：只读调查与规划回写。未修改产品源码、未重构、未引入依赖、未构建、未安装、未启动桌面、未运行测试、未提交、未推送。问题清单、逐项证据与组件评估见专项文档 `docs/eVideoV2ProductMaturityBaseline.md`；本节只记录结论、状态与顺序，不重复其内容。

### 13.1 基线与保护

- 分支 `V1.0.0.0_dev`，HEAD `aeab5405adaf485846fe57a980b515734db00d8e`，领先远端 9；工作区 132 条（67 已跟踪修改 + 65 未跟踪条目），暂存 0、stash 0。
- 调查期间负责人在做 U5-L2 人工验收：隔离授权服务（`127.0.0.1:8092`，`internal-test`）运行中，Typora/Notepad++/资源管理器打开 U5-L2 报告与交接文件；无 eVideo 桌面进程。本轮未触碰该环境，也未发现其他会话修改 `toonflow/` 源码。
- 已接受且不重开：A1/A2/C1/C2/C3/E2E/M0/R1/R2/R3；U1–U4、U5-2、U5-L1 已交付待验收；U5-L2 人工项待负责人。R4/R5/R6 仍按未完成处理。U5-L3/L4/L5 按本轮要求暂缓。

### 13.2 结论摘要

1. **核心创作闭环当前不成立（PMB-01，P0）**：受控内测默认「本机合成对话」只返回固定文本，不发出 `submitCreativePlanV2` 等工具调用；A2/C3/E2E 的闭环证据全部由 `verification/` 合成 Agent 夹具驱动，而该夹具在 R2 之后被受控闸门拒绝（见 6.8 第 2 条）。六大领域只有「AI 媒体 / 智能剪辑 / 成片交付」的执行与审批成立，且都要先有 Creative Plan。
2. **界面仍是原型**：V2 工程内容（故事/角色/场景/镜头/素材）没有产品内视图（PMB-02）；主画布对 V2 工程恒为空且无下一步（PMB-03）；计划确认把内部编排指令写成一条用户消息（PMB-04）；步骤/成片卡暴露 Run id、对象/素材 hash、素材路径（PMB-05）；剪辑编辑是毫秒 + UUID 表单（PMB-06）。
3. **品牌与文案**：可达流程基本 eVideo；桌面通知标题仍为 `Toonflow`（PMB-09）；V2 新界面 0 处接入 i18n 而设置仍提供 22 种语言（PMB-10）；i18n 字典 94 条 Toonflow 文案在包内但当前不可达（PMB-16）；MIT 归属、启动动画与 FFmpeg 许可保留完好（不删除）。
4. **制品与当前工作树不一致（PMB-08）**：R3 冻结的 V2 安装包为 12-21，早于 U2–U4 授权接入与 12/23 修复；R4 前必须重出一次构建。
5. **成熟组件**：Artplayer、Vue Flow、TanStack Virtual、dockview、zod 等现有依赖够用；值得做的只有「剪辑片段条自研最小可视化 + 缩略图（FFmpeg 抽帧）」与「V2 界面接入现有 i18n」；TDesign/cherry 依赖收敛排到 V2.x。

### 13.3 下一阶段最小顺序（衔接 7.5 主线 U5 之后的「合成 Agent 创作闭环完善」）

| 顺序 | 工作包 | 覆盖 | 前置 |
| --- | --- | --- | --- |
| M0 | 负责人决策（6 项口径 + 构建授权 + 历史材料） | PMB-01/02/03/08/10/14 | — |
| M1 | 合成 Agent 创作闭环（P0）：受控合成对话脚本化工具调用，R2 闸门不变 | PMB-01 | M0 |
| M2 | 计划卡与剪辑卡产品化（与 M1 同批交付） | PMB-04/05/06/17 | M1 |
| M3 | 项目内容最小视图 + 画布空态 + 入口统一 | PMB-02/03/07/24 | M0、M1 |
| M4 | 品牌/文案/i18n 集中批 | PMB-09/10/11/12/13/14/15/16 | M0；与 M3 并行 |
| M5 | 授权构建一次 → R4（干净机 3 次黄金流程） | PMB-08 | M1–M4 |
| M6 | R5 / R6 | — | M5 |
| M7 | U5-L3/L4/L5（暂缓） | — | M5 之后统一安排 |
| 不进本轮 | PMB-18/19/20/21/22/23（组件收敛、隐藏工作台处置、第三方声明集中、内部命名、测试稳定性、验证工具） | — | 视 M5 后资源 |

不新增平行规划；不重开 A1/A2/C1–C3/M0/R1–R3；不做 D02–D06 已延期项。

### 13.4 本轮写入与结束确认

- 新增 `docs/eVideoV2ProductMaturityBaseline.md`；修改本文件顶部状态行（新增 1 条）与本第十三部分。未改其他文件。
- 未修改产品源码、`project.json` schema、Creative Plan/EditPlan/renderJob、模型闸门、授权实现、安装包或依赖；未提交、未推送；未清理或回滚任何既有工作。
- 不自动启动 M1；等待负责人审阅与第 12 节决策。

```text
EVIDEO_V2_PRODUCT_MATURITY_BASELINE_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

---

## 14. 产品成熟度 M1：真实 LLM 创作 Agent（2026-12-23）

状态：`EVIDEO_V2_PRODUCT_MATURITY_M1_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

### 14.1 决策来源与 Git 基线

- 负责人批准 M0 修订决策：`EVIDEO_V2_PRODUCT_MATURITY_M0_DECISIONS_ACCEPTED`；R2 策略修订：`R2_CONTROLLED_MODEL_SAFETY_POLICY_REVISED`（原文见 `docs/eVideoV2ProductMaturityBaseline.md` 第 14 节）。
- 开工基线：分支 `V1.0.0.0_dev`，HEAD `aeab5405adaf485846fe57a980b515734db00d8e`；工作区此前已有 133 项未提交/未跟踪修改（含 U2–U5-L2 与基线文档），全部保留原样，未 reset / clean / restore / checkout / stash，未提交、未推送。
- 未发现其他 Codex 会话正在修改相关源码（最近源码改动 15:24，开工 16:24）。工具链：锁定 `D:\DevHome\.bun\versions\1.4.4\bun.exe`（SHA-256 `CB1D8E65…C244`，与 `packageManager` 一致）；PATH 上的 Bun 1.3.13 未用于本轮。

### 14.2 实施内容（最小必要改动）

| 文件 | 改动 |
| --- | --- |
| `toonflow/packages/modelCatalog/controlledExecution.ts` | 执行闸门增加 `capabilityId` 维度：受控内测真实调用白名单只有 `chat`；合成仍放行；图片/视频/识图/转写与无能力调用一律在请求前拒绝；错误文案改为用户可读的「尚未开放…」 |
| `toonflow/apps/server/src/utils/ai/chatV2.ts` | 对话模型解析传入 `capabilityId: chat`（复用现有 Model Catalog / Provider / 凭据链路，未新增第二套模型管理） |
| `toonflow/apps/server/src/utils/media/localProviders.ts`、`utils/media/generation.ts` | 媒体调用传入实际能力（image/video/transcription），受控内测仍被拒绝 |
| `toonflow/apps/desktop/src/syntheticLoopback.ts` | 本机合成连接与模型保留；图片/视频仍为默认；**对话默认不再指向合成模型**，旧版遗留的合成对话默认会被清除，用户真实对话默认值保留 |
| `toonflow/packages/modelCatalog/chat.ts` | 对话目录投影 `executionKind`（内置合成连接标记为 synthetic） |
| `toonflow/apps/web/src/stores/settings.ts`、`components/modelPopover.vue` | 对话候选只列真实模型；按钮与弹层显示「真实 AI / 本机合成」标识与当前模型；无可用对话模型时提示到「设置 → 模型」配置并给出入口 |
| `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue` | 模型设置页提示：仅开放真实对话模型，图片/视频真实调用未开放且会被阻止 |
| `toonflow/apps/server/src/agent/tools/creative.ts`、`creativePolicy.ts` | 新增只读工具 `listMediaModels`（复用 `context.media.listModels()`），供真实 LLM 查询当前可执行媒体模型，不调用模型、不产生费用 |

未新增依赖、未新增第二套 Model Catalog/API Key 管理、未改 U2–U4 授权架构、未改 Creative Plan/EditPlan schema、未改 V1 画布数据、未构建正式安装包。

### 14.3 验证（Bun 1.4.4，逐文件独立进程）

| 验证 | 结果 |
| --- | --- |
| `verification/m1RealChatAgent.test.ts`（新增） | 5 pass：确定性回环对话服务下，真实 Chat 经 Model Catalog → `listMediaModels` → `submitCreativePlanV2` → 计划确认 → `executeCreativePlan` → `project.json` 故事/镜头/素材；工具参数 Schema 校验拒绝且无副作用；模型 500 错误有原因且无副作用；只放行 chat、媒体与 Agent 间接媒体仍被拒绝；未授权 `/api/agent` 403 且不调用模型 |
| `verification/controlledModelSafety.test.ts`（按修订策略重写） | 13 pass：合成对话不再为默认、旧合成默认被清除、真实对话可用且解析不发请求、真实媒体/连接测试/任务测试/UNKNOWN 恢复仍被拒绝、V1 迁移对话可用且凭据保留 |
| `verification/creativePlanV2.test.ts` / `creativeRuns.test.ts` / `projectModel.test.ts` | 20 / 21 / 7 pass（定向回归，逐文件独立进程） |
| `node --test verification/creativePolicy.test.ts` | 6 pass（新增 `listMediaModels` 只读白名单） |
| `bun run typecheck`（server / web / desktop） | 全部通过 |
| `verification/m1RealChatAcceptance.ts`（负责人已配置真实模型） | PASSED：真实模型（负责人 V1 已配置凭据，只读复用、未落盘）完成多轮对话、Creative Plan v2、确认、执行、项目持久化；媒体阶段真实 LLM 只能查到并选用本机合成图片/视频模型，产出真实文件；错误凭据返回失败原因 |

证据：`verification/evidence/v2-m1-real-llm-creative-agent-20261223/`。

### 14.4 已知限制

- 真实图片/视频 Provider 仍未开放（按决策继续禁止），媒体步骤只能使用本机合成图片/视频模型；真实模型计划的媒体步骤会被阻止并返回受限原因，不伪装成功。
- 真实 LLM 可能不把媒体步骤放进计划（依赖模型判断与提示词）；本机合成的视频在没有 FFmpeg 时是占位 MP4。
- PMB-04/05/06/17（计划卡内部标识、内部编排指令等）属 M2，未在本轮处理：计划卡仍会显示 `providerId / modelId`、Run/对象短 ID 等。
- 未做真实桌面 UI 走查与干净机验收（属 M5/R4 与负责人人工验收）；本轮只做源码类型检查、自动化验证与隔离 Local Server 的真实模型验收。
- 未构建安装包、未安装、未改受保护产物；`git status` 仍为未提交状态。

### 14.5 结束确认

- 新增：`docs/eVideoV2M1RealLlmCreativeAgentReport.md`、`verification/m1RealChatAgent.test.ts`、`verification/m1RealChatAcceptance.ts`、`verification/evidence/v2-m1-real-llm-creative-agent-20261223/`；修改：上表产品文件、`verification/controlledModelSafety.test.ts`、`verification/creativePolicy.test.ts`、`docs/eVideoV2ProductMaturityBaseline.md`（第 14 节）、本文件（顶部状态行与本部分）、`docs/eVideoV2ProductStrategyAndRoadmap.md`（第 33 节）。
- 未提交、未推送；未清理、覆盖或回滚任何既有未提交工作。

```text
EVIDEO_V2_PRODUCT_MATURITY_M1_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

---

## 15. 产品成熟度 M2：创作计划卡产品化（2026-12-23）

状态：`EVIDEO_V2_PRODUCT_MATURITY_M2_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

前置：负责人已正式接受 M1（`EVIDEO_V2_PRODUCT_MATURITY_M1_ACCEPTED_WITH_KNOWN_LIMITATIONS`），M1 报告与证据保留不改写。

### 15.1 Git 基线

- 分支 `V1.0.0.0_dev`，HEAD `aeab5405adaf485846fe57a980b515734db00d8e`；开工前工作区已有 152 项既有未提交/未跟踪修改（U2–U5-L2、M1、基线文档与证据），全部保留；未发现其他会话并发修改。
- 工具链：锁定 `D:\DevHome\.bun\versions\1.4.4\bun.exe`（`bun 1.4.4`，SHA-256 `CB1D8E65…C244`）；Node `v24.19.0` 仅用于既有 Node 策略测试。
- 未执行 `git reset` / `clean` / `restore` / `checkout` / `stash` / `rebase` / `merge` / `commit` / `push`；未构建安装包、未安装、未启动正式桌面。

### 15.2 实施内容（最小必要改动）

| 文件 | 改动 |
| --- | --- |
| `toonflow/packages/modelCatalog/controlledExecution.ts` | 导出策略拦截文案常量与 `isModelExecutionBlockedMessage`（只做展示归类，不参与放行判断；白名单不变） |
| `toonflow/apps/server/src/utils/creativeRuns.ts` | 计划记录新增可选 `contentVersion` / `supersedes` / `supersededBy`；`savePlanEdits` 递增 `contentVersion`；提交新计划取消旧计划时记录替代关系；`planView` 输出新字段与派生 `blockedByPolicy` |
| `toonflow/apps/server/src/types/creative.ts` | `CreativePlanView` 增加 `contentVersion`、`supersedes`、`supersededBy`、步骤 `blockedByPolicy` |
| `toonflow/apps/server/src/agent/tools/creative.ts` | 计划工具结果带 `supersededPlanIds` / `supersedeNotice`；提交计划的提示准则要求如实说明旧计划已被替代 |
| `toonflow/apps/server/src/agent/runtime/{types,sessions,index}.ts`、`routes/agent.ts` | 用户消息来源 `origin: "planConfirmation"`：`/api/agent` 可选参数 → `toonflowUserMessage` 元数据 → `userMessage` 事件与 `/api/agent/get` 回读；内部指令不参与会话命名 |
| `toonflow/apps/web/src/components/agent/{conversation.vue,conversation/messageList.vue,replyStream.ts,types.ts}` | 确认/继续执行以 `planConfirmation` 发送；界面把这类消息显示为一行系统提示「已确认创作计划」，不显示指令原文与消息动作；开始失败时给出提示 |
| `toonflow/apps/web/src/components/agent/creativePlanCard.vue` | 计划卡产品化：用户语言默认视图、用户可见版本、新旧替代关系、受限说明与状态反馈、技术信息折叠（保留全部 ID/哈希/路径用于排查） |
| `toonflow/apps/web/src/components/modelPopover.vue` | 模型按钮完整名称 Tooltip、最小宽度、窄窗口适配 |
| `toonflow/apps/web/src/main.ts` | 桌面渲染进程同步宿主的受控内测判定（仅用于「设置 → 默认模型」候选展示，不改服务端闸门） |

未改计划生命周期、`revision` 语义、`approval` 摘要、执行链路、`project.json` 格式、会话 JSONL 结构（仅新增可选元数据字段）与 U2–U4。

### 15.3 验证（Bun 1.4.4，逐文件独立进程）

| 验证 | 结果 |
| --- | --- |
| `verification/m2PlanCardProductization.test.ts`（新增） | 5 pass：内容版本只随用户修改递增（确认/拒绝/执行只推进内部 revision）；同一对话新旧计划替代关系（含已确认旧计划被取消）；已执行计划不被改写；真实媒体步骤被策略阻止并标记 `blockedByPolicy` 且无媒体任务记录；Image/Video 默认候选判定（标准模式为空、受控内测同步后包含本机合成默认值） |
| `verification/m1RealChatAgent.test.ts`（新增 1 用例） | 6 pass：M1 闭环回归 + 计划确认内部指令带 `planConfirmation` 来源（事件与会话回读一致、普通消息不带、不参与会话命名、非法来源被拒绝） |
| `verification/creativePlanV2.test.ts` / `creativeRuns.test.ts` / `controlledModelSafety.test.ts` / `projectModel.test.ts` / `m0Migration.test.ts` | 20 / 21 / 13 / 7 / 6 pass |
| `node --test verification/creativePolicy.test.ts` | 6 pass |
| `bun run typecheck`（server / web / desktop） | 全部 exit 0 |

证据：`verification/evidence/v2-m2-plan-card-productization-20261223/`（已 `seal`）。

### 15.4 已知限制与后续

- 对话式修改仍走「重新提交新计划 + 明确新旧替代关系」（现有架构不支持安全原位修改，未改生命周期）；已执行完成的计划不会被改写。
- 真实图片/视频 Provider 仍未开放；受限步骤显示「受限未执行」并给出原因，不产生媒体任务记录。
- 历史会话里旧的内部确认消息不回溯改写；剪辑计划卡（PMB-06）与其余工程化文案不在本任务卡 M2 范围。
- 界面呈现（计划卡布局、系统提示、默认模型下拉、窄窗口按钮）需负责人真实桌面验收；未做构建/安装/干净机验收。
- M3（项目内容视图、画布空态）、M4（品牌/文案/i18n）、剪辑卡产品化、R4 仍为后续阶段，未启动；U5-L3/L4/L5 仍暂缓。

### 15.5 结束确认

- 新增：`docs/eVideoV2M2PlanCardProductizationReport.md`、`verification/m2PlanCardProductization.test.ts`、`verification/evidence/v2-m2-plan-card-productization-20261223/`；修改：15.2 表内产品文件、`verification/m1RealChatAgent.test.ts`、`verification/README.md`、`docs/eVideoV2ProductMaturityBaseline.md`（第 15 节）、本文件（顶部状态行与本部分）、`docs/eVideoV2ProductStrategyAndRoadmap.md`（第 34 章）。
- 未提交、未推送；未清理、覆盖或回滚任何既有未提交工作。

```text
EVIDEO_V2_PRODUCT_MATURITY_M2_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

---

## 16. 产品成熟度 M3：项目内容视图与主画布产品化（2026-12-23）

状态：`EVIDEO_V2_PRODUCT_MATURITY_M3_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

前置：负责人已正式接受 M1（`EVIDEO_V2_PRODUCT_MATURITY_M1_ACCEPTED_WITH_KNOWN_LIMITATIONS`）与 M2（`EVIDEO_V2_PRODUCT_MATURITY_M2_ACCEPTED_WITH_KNOWN_LIMITATIONS`）；M1/M2 报告与证据保留不改写。

### 16.1 Git 基线

- 分支 `V1.0.0.0_dev`，HEAD `aeab5405adaf485846fe57a980b515734db00d8e`；开工前工作区 650 项既有未提交/未跟踪修改（87 已修改 + 563 未跟踪：U2–U5-L2、M1、M2、基线文档与证据），全部保留；会话期间未发现其他会话并发写入。
- 工具链：锁定 `D:\DevHome\.bun\versions\1.4.4\bun.exe`（`bun 1.4.4`，SHA-256 `CB1D8E65…C244`），与 `toonflow/package.json` 的 `packageManager` 一致。
- 未执行 `git reset` / `clean` / `restore` / `checkout` / `stash` / `rebase` / `merge` / `commit` / `push`；未构建安装包、未安装、未启动正式桌面。

### 16.2 实施内容（最小必要改动）

| 文件 | 改动 |
| --- | --- |
| `toonflow/apps/web/src/lib/projectContentModel.ts`（新增） | 项目内容只读视图模型：`parseProjectContentState`、`buildContentNavigation`、`buildContentRelations`、`summarizeProjectContent`、`resolveNextStep`、`previewModeForAsset`、`shouldAcceptProjectContentResponse` / `isStaleProjectContent`、`isProjectContentChangedEvent` |
| `toonflow/apps/web/src/lib/projectContentState.ts`（新增） | `useProjectContent(directory)`：读取 `/api/project/get`、事件/焦点/手动刷新、单飞 + 尾随刷新、过期响应丢弃、错误反馈、显式初始化 |
| `toonflow/apps/web/src/pages/workspace/panels/content/projectContentWorkspace.vue`（新增） | 主画布内容视图：内容导航 + 工程概览/详情/空状态/错误状态/下一步引导 |
| `toonflow/apps/web/src/pages/workspace/panels/content/contentAssetRefs.vue`、`projectAssetPreview.vue`（新增） | 关联素材卡片与真实文件预览（图片/视频/音频；缺失与 SHA-256 不一致只显示原因） |
| `toonflow/apps/web/src/pages/workspace/index.vue` | 内测工作台主区域默认显示项目内容视图；顶部「项目内容 / 画布」切换；`canvasHidden` 扩展；引导 → 打开 AI 创作并写入草稿 |
| `toonflow/apps/web/src/components/agent/conversation.vue` | `applyEvent` 前按 `isProjectContentChangedEvent` 派发 `toonflow:project-updated`；`defineExpose` 增加 `fillPrompt` |
| `toonflow/apps/web/src/components/agent/creativePlanCard.vue` | 计划状态到 `completed`/`failed`、采用产物成功后派发工程更新事件 |
| `toonflow/apps/web/src/components/agent/index.vue`、`toonflow/apps/web/src/components/studio/projectChat.vue` | 暴露并透传 `fillPrompt`：等待对话历史就绪后写入当前可见对话的输入框草稿 |

未改 `apps/server`、`packages`、`apps/desktop`；未改 Project Model、`project.json` 格式、计划生命周期、工具白名单与 U2–U4。

### 16.3 验证（Bun 1.4.4，逐文件独立进程）

| 验证 | 结果 |
| --- | --- |
| `verification/m3ProjectContentWorkspace.test.ts`（新增） | 9 pass：空工程空状态（M3-T01）；导航分类/计数/顺序与无内部标识（M3-T02~T05/T13）；镜头关联与缺失引用（M3-T06/T10）；下一步引导推进与媒体限制说明（M3-03）；过期响应/项目切换/选中项失效（M3-T08）；联动触发条件（M3-T07）；真实创作闭环 + 对话修改（M3-T02~T07）；项目切换与重启恢复（M3-T08/T09）；异常与缺失反馈（M3-T11/T10） |
| `verification/m2PlanCardProductization.test.ts` / `projectModel.test.ts` / `m1RealChatAgent.test.ts` | 5 / 7 / 6 pass（定向回归） |
| `bun run --filter '@toonflow/web' typecheck` | exit 0 |
| `apps/web` 生产构建冒烟（隔离临时输出目录） | exit 0 |

证据：`verification/evidence/v2-m3-project-content-workspace-20261223/`（已 `seal`）。M3-T12（窄窗口布局）与真实桌面 UI 走查未自动化，需负责人验收。

### 16.4 已知限制与后续

- 角色/场景只有单个 `description` 字段（外观/性格/背景合写其中）；镜头不记录单独生成状态，界面只反映已登记的产物素材；素材无尺寸/时长元信息。
- 后台异步渲染（`startEditRender` 之后）只在计划卡轮询、窗口焦点回归或手动「重新读取」时反映；未新增轮询。
- 真实桌面 UI（含窄窗口）需负责人验收；未做构建/安装/干净机验收。
- M4（全局品牌清理、完整 i18n、剪辑计划卡等）、R4（隔离构建、工程安全验证、正式安装包与干净机验收）仍为后续阶段，未启动；U5-L3/L4/L5 仍暂缓。

### 16.5 结束确认

- 新增：`docs/eVideoV2M3ProjectContentWorkspaceReport.md`、`verification/m3ProjectContentWorkspace.test.ts`、`verification/evidence/v2-m3-project-content-workspace-20261223/`、`toonflow/apps/web/src/lib/projectContent*.ts`、`toonflow/apps/web/src/pages/workspace/panels/content/*`；修改：16.2 表内既有产品文件、`verification/README.md`、`docs/eVideoV2ProductMaturityBaseline.md`（第 16 节）、本文件（顶部状态行与本部分）、`docs/eVideoV2ProductStrategyAndRoadmap.md`（第 35 章）。
- 未提交、未推送；未清理、覆盖或回滚任何既有未提交工作。

```text
EVIDEO_V2_PRODUCT_MATURITY_M3_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

---

## 17. 产品成熟度 M4：品牌、文案与国际化产品化（2026-12-23）

状态：`EVIDEO_V2_PRODUCT_MATURITY_M4_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

完整记录见 `docs/eVideoV2ProductMaturityM4Report.md`。本轮仅改展示、文案、i18n 与交互反馈层：通知标题/产品显示名统一为 `productDisplayName()`（V2 为 `eVideo V2`，品牌字标仍为 `eVideo`）；默认系统提示词移除 Toonflow 身份与不适用计费话术；现有 `@toonflow/i18n` 增加英文回退与数组参数，补齐主要 V2 界面英文；移除无效审批方式控件；明确模型能力限制并禁用受控内测下的 Kling 测试入口；文档树隐藏 `project.json` / `.evideo-render`；新增统一 API/网络错误展示；Agent 主动停止改为中性状态；剪辑计划卡（PMB-06）改为秒级编辑、片段时长、缩略图、片段预览，并将路径/ID/revision/错误码收进技术信息折叠。

未改 Project Model、`project.json`、计划生命周期/确认/替代/审批摘要、工具白名单、真实媒体边界、U2–U4；未开放真实图片/视频/识图/转写；未启动 M5/R4/U5-L3/L4/L5；未构建安装包、未安装、未提交、未推送。

验证：`verification/m4BrandCopyI18n.test.ts` 4 pass；M1/M2/M3/M0/项目模型定向回归 6/5/9/6/7 pass；i18n/web/server/desktop typecheck 全部 exit 0；Web 构建冒烟输出隔离临时目录并 exit 0；可达 Windows 内测代码未发现旧品牌残留。PMB-16（隐藏/不可达面板字典中的 Toonflow 文案）与真实桌面走查仍为已知限制/待验收项，详见报告第 11–12 节。

```text
EVIDEO_V2_PRODUCT_MATURITY_M4_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

---

## 18. 产品成熟度 M5：首次进入、计划与素材表达、成片状态、恢复 UX 与交互式新手导览（2026-12-23）

状态：`EVIDEO_V2_PRODUCT_MATURITY_M5_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

完整记录见 `docs/eVideoV2ProductMaturityM5Plan.md`（本轮唯一新增的 M5 文档，含 D1–D7 决策、工作包与文件所有权、实施状态与已知限制）。

本轮按负责人已批准的 D1–D7 实施：

- **WP1 首次进入**：首页状态区（未选项目文件夹 / 无可用对话模型 → 明确原因 + 唯一下一步）；`homeDirectory` 本机记忆（恢复前用 `/api/workspaces/check` 校验，失效即清除）；非空目录改为可继续的确认（打开该文件夹 / 重新选择）；空工程创建成功反馈。
- **WP2 计划与素材**：D1 计划卡文案区分「计划说明调整」与「项目内容修改」（「保存计划说明」、编辑态与只读态说明、保存提示明确项目内容未改）；D2 本机视频登记（项目内容导航「登记本机视频」→ 独占写入 `assets/videos/` → 既有 `POST /api/project/registerAsset`，覆盖取消 / 无效 / 重复 / 并发 / 失败 / 成功，登记后自动重读并选中）。
- **WP3 成片与作品状态**：项目内容概览新增成片区（成片是否存在、剪辑计划状态、渲染中进度、成功 / 失败 / 中断原因、成片预览、另存 / 定位 / 导出 ZIP）；渲染中每 2 秒轮询，渲染结束派发 `toonflow:project-updated` 自动刷新项目内容；刷新 / 重启 / 重新进入从服务端恢复。未新增项目状态模型，项目卡片进度按 D6 暂缓。
- **WP4 恢复与中断 UX**：会话 `running` / 未结束回复的明确提示与「重新读取对话」；离开工作区前在有生成时弹「停止生成并离开？」；沿用既有 `stopProject` / `stopAgent` 语义，不重做服务端恢复。
- **WP5 Interactive Onboarding**：自建 `TourController` + campaign registry + 设备级持久化（`evideo.tour.state.v1`，每 campaign 独立 ID / revision / 完成 / 跳过，手动重播不重置自动播放）+ 组合式交互锁（遮罩与高亮层不透传点击、`inert`、focus trap、capture guard，结束时全部清除并恢复焦点）；`TourHost` 在 `App.vue` 根级跨路由存活；首批 `home` / `workspace` / `plan` / `edit` 四个 campaign；功能更新导览只提供登记机制，本轮不发布；不引入第三方 Tour 框架；文案全部接入现有 i18n（英文补齐，其他语言回退英文）。
- **D5 窗口行为**：允许最小化与正常关闭；退出确认弹窗在导览期间保持可操作（`data-tour-keep`）；未新增窗口控制逻辑。

未改 Project Model / `project.json`、计划生命周期与确认 / 替代 / 幂等 / 审批摘要、EditPlan 与渲染状态机、服务端恢复机制、工具白名单与真实媒体边界、U2–U4 授权；未开放真实图片 / 视频 / 识图 / 转写；未启动 R4 与 U5-L3/L4/L5；未构建安装包、未安装、未提交、未推送。

验证：`verification/m5ProductMaturity.test.ts` 11 pass；M4/M2/M3/M1/M0/项目模型回归 4/5/9/6/6/7 pass；`editing` / `editingC3` / `creativePlanV2` / `creativeRuns` 12/4/20/21 pass；i18n / web / server / desktop typecheck 全部 exit 0；Web 构建冒烟输出隔离临时目录并 exit 0；i18n 抽取 5854 条、`en.json` 4918 键、M5 新增界面 0 缺译。证据：`verification/evidence/v2-m5-product-maturity-20261223/`（已 `seal` 并 `verify-manifest`）。

```text
EVIDEO_V2_PRODUCT_MATURITY_M5_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

---

## 19. 产品成熟度 M5 收尾：导览异常中断恢复、同名文件冲突策略与桌面验收准备（2026-12-23）

任务编号：`EVIDEO-V2-M5-TOUR-RESUME-AND-DESKTOP-ACCEPTANCE-PREP`　状态：`EVIDEO_V2_PRODUCT_MATURITY_M5_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

完整记录见 `docs/eVideoV2ProductMaturityM5Plan.md` 第 10 节；真实桌面走查清单见 `docs/eVideoV2M5DesktopAcceptanceChecklist.md`（已准备、**尚未执行**）。本轮不重做已完成的 M5 工作包。

- **D3 导览异常中断恢复（最终语义）**：未开始 → 首次进入的合适时机自动启动；进行中但异常中断（关窗 / 崩溃 / 页面销毁）→ 只留下 `progress`，下次路由与目标就绪时从上次那一步恢复；已完成 / 已跳过 → 不再自动播放并清除进度；手动重播 → 只加 `manualReplays`，不写进度、不改自动播放记录。恢复前重新检查当前路由与目标可见性；原步骤不可恢复时安全回退到 campaign 起始步骤；条件不满足则暂缓；本会话异常结束过的 campaign 不再自动恢复（避免循环）。未改 campaign ID / revision、设备级持久化键 `evideo.tour.state.v1`，未引入账号级同步，未扩展 U2–U4。
- **D3 改动**：`lib/tour/state.ts`（`TourProgress` / `recordProgress` / `pendingProgress`、完成与跳过清进度）、`lib/tour/resume.ts`（新，纯函数 `decideAutoStart` / `resumeStepIndex` / `routeReady`）、`lib/tour/controller.ts`（`start` 支持 `resume`、拒绝重复开始）、`components/tour/TourHost.vue`（仅自动导览写进度、异常结束入 `sessionStopped`、路由 / 项目 / 锚点触发有限次重试、新建锁前释放旧锁）。
- **D2 同名文件策略（核实 + 最小修复）**：不覆盖既有文件（独占写入 `MoveFileExW` / `renameat2(RENAME_NOREPLACE)`，已登记原始素材另有保护）；扩展名保留；失败不留不完整素材登记；并发登记不会覆盖或错挂。修复前只避让“已登记素材路径”，磁盘上已有但未登记的同名文件会直接 `EEXIST` 失败；修复后对话框把项目内已有文件一并纳入避让，独占写入撞名时换下一个不重复名字重试（上限 3 次）。保留 100 MB 单文件上限，未新增素材管理功能，未改服务端与素材数据契约。
- **验证**：`verification/m5ProductMaturity.test.ts` 15 pass（原 11 + 新 4）；`m4BrandCopyI18n` 4 pass、`m3ProjectContentWorkspace` 9 pass；`bun run --cwd toonflow/apps/web typecheck` exit 0；Web 构建冒烟（隔离临时目录）exit 0、1151 个文件 / 36,372,468 bytes。未改 i18n 文案，未重新抽取。
- **证据**：`verification/evidence/v2-m5-tour-resume-20261223/`（已 `seal` 并 `verify-manifest` `ok=true`）。
- **未做**：真实桌面走查（清单已备，待负责人执行）、正式安装包构建与干净机验收（R4 独立安排）、U5-L3/L4/L5、真实模型 / 媒体 Provider；未 `commit` / `push`。

```text
EVIDEO_V2_PRODUCT_MATURITY_M5_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

---

## 20. 产品成熟度 M5 验收缺陷修复（D-01～D-07，2026-12-23）

任务 `EVIDEO-V2-M5-ACCEPTANCE-DEFECT-CLOSURE`。按 `EVIDEO-V2-M5-REAL-DESKTOP-ACCEPTANCE` 的缺陷清单做最小修复，不扩大 M5 范围、不启动第二轮验收、不构建正式安装包、未 commit / push。完整报告见 `docs/eVideoV2M5AcceptanceDefectClosureReport.md`；实施记录见 `docs/eVideoV2ProductMaturityM5Plan.md` 第 11 节。

- **D-01（P1）全新工程本机视频登记失败**：根因是 `PUT /api/workspaces/files/write` 解析路径时对不存在的 `assets/videos` 做 `realpath` 抛 ENOENT。修复：`resolveWorkspaceFile` 支持 `allowMissingParents`，新增 `ensureWorkspaceDirectory`（逐级创建、拒绝符号链接/文件、realpath 复核），只在 `exclusive=true` 的独占写入时初始化缺失父目录；独占写入、同名递增、大小写不敏感同名、sha256、100 MB 上限、并发保护均未改。
- **D-02（P1）导览与首页文件夹记忆跨进程丢失**：根因是页面来源 `http://127.0.0.1:<随机端口>` 每次启动不同，`localStorage` 按 origin 隔离。修复：改存既有设备级 `settings.json → settings.stores`（`lib/devicePreferenceStorage.ts` 新模块 + `stores/settings.ts` 的 `devicePreferenceStorage` + `bootstrap/creation.ts` 注册）；键名 `evideo.tour.state.v1` / `evideo.home.directory.v1`、版本与语义不变；旧 localStorage 只做同 origin 兼容读取（设备级优先、不覆盖、不删除）；`publicWeb` 不启用设备级存储。campaign ID / revision / 完成 / 跳过 / 手动重播 / 异常恢复语义与导览交互锁均未改。
- **D-03（P2）** 首页 `homeComposer.vue` 的两条缺失原因改为各自独立 `v-if`，同时缺文件夹与模型时两条原因与入口同时可见。
- **D-04（P2）** 新增 `lib/creativePlanSync.ts`：新计划卡读到 `supersedes` 后广播被替代计划编号，旧计划卡重新读取自己记录并退出编辑态；不改 M2 计划生命周期与确认链路。
- **D-05（P2）** 只调查未改代码：真实 Local Server + 慢回复合成模型的探针显示 `/api/agent/stop` 与中止 SSE 两条路径都能真正取消（流 0.65 秒结束），会话只写入 `stopReason: aborted`、内容为空的助手记录；夹具 `Bun.sleep` 不可取消但响应会被丢弃。第二轮复测 8.6 请记录确认点击时刻。
- **D-07（P2）** `decideAutoStart` 增加 `pendingDelivery`（首页需求 `queued` / `submitting` 时暂缓自动导览），`TourHost` 监听待发送状态重新判定；`conversation.vue` 面板被收起不再把待发送需求标成失败。未新增旁路。
- **D-06（P3）** 不处理，记录为已知限制。
- **验证**：`verification/m5DefectClosure.test.ts` 8 pass；M1–M5 回归（m5ProductMaturity 15、m2 5、m4 4、m3 9、m1 6、projectModel 7、m0 6、editing 12、editingC3 4、creativePlanV2 20、creativeRuns 21）全部通过；server / web / desktop / i18n typecheck exit 0；Web 构建冒烟（隔离临时输出）exit 0（1152 文件 / 36,375,426 bytes）。真实桌面（开发机、隔离环境、回环授权）已验证 D-01、D-02（完成 / 跳过 / 中断恢复 / 文件夹记忆 / 手动重播）、D-03。
- **证据**：`verification/evidence/v2-m5-defect-closure-20261223/`（已 `seal` 并 `verify-manifest`）。

```text
EVIDEO_V2_PRODUCT_MATURITY_M5_DEFECT_CLOSURE_COMPLETE_PENDING_REAL_DESKTOP_RETEST
```

---

## 21. 产品成熟度 M5 第二轮真实桌面验收（定向复测，2026-12-23）

任务 `EVIDEO-V2-M5-REAL-DESKTOP-RETEST`。报告见 `docs/eVideoV2M5RealDesktopRetestReport.md`；实施记录见 `docs/eVideoV2ProductMaturityM5Plan.md` 第 12 节。

- 全新隔离环境复测：1.4（首页需求进入工作区会话）、1.5（文件夹记忆）、2.4（双原因）、4.2/4.3/4.4（全新工程登记与同名策略）、5.5（旧计划卡立即已取消）、8.6（停止生成真正取消）、10.5/10.6（完成后/跳过后重启不重播）、9.2/9.3（workspace/plan 导览自动出现）均通过。
- D-07 追加修复：`components/agent/conversation.vue` 的待发送判定去掉 `!!createCanvasContext?.()`（默认「项目内容」视图下画布未激活，该值恒为 undefined，首页需求永远卡在 queued）；重建后 1.4 通过，`verification/m5DefectClosure.test.ts` 补两条断言（8 pass）。
- D-05 复核：确认早于回复到达时停止 → 会话只写 `stopReason: aborted` 空记录。
- 新发现（未修，P3）：模型连接对话框勾选「发现模型」复选框会关闭设置对话框；某 campaign 被另一个导览占用判定时机时不会在前一个导览结束后补播。
- 证据：`verification/evidence/v2-m5-real-desktop-retest-20261223/`（已 `seal` / `verify-manifest`）。

```text
EVIDEO_V2_PRODUCT_MATURITY_M5_REAL_DESKTOP_RETEST_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

---

## 22. 产品成熟度 M5 负责人正式验收（2026-12-24）

任务 `EVIDEO-V2-M5-OWNER-ACCEPTANCE`。完整验收记录见 `docs/eVideoV2M5OwnerAcceptanceRecord.md`，实施记录见 `docs/eVideoV2ProductMaturityM5Plan.md` 第 13 节。

负责人正式验收决策：**正式接受 M5，附已知限制。**

- 接受依据：M5 主体实施和最小缺陷收尾完成；两项 P1 已修复；D-03/D-04/D-07 已修复并真实桌面复测通过；D-05 经复核确认停止语义成立；10.7 已通过真实桌面跨进程异常中断恢复；前三轮验收证据封存且 manifest 校验通过；未发现未解决的 P0/P1。
- 接受范围：首次进入与空工程启动体验；首页需求进入工作区创作会话；本机视频登记；计划卡产品化及计划替代状态同步；成片与作品状态展示的已实施部分；Agent 中断与离开体验；Interactive Onboarding 引擎、campaign 和交互锁；导览状态设备级持久化及异常中断恢复。
- 已知限制：模型连接对话框复选框可能关闭设置对话框；导览 campaign 锚点占用冲突时可能未自动补播；导览期间页面内关闭窗口按钮被交互锁拦截；剪辑、渲染、成片预览和导出路径尚未完成真实桌面验收；部分非中文界面文案依赖英文回退；首页文件夹记忆和导览状态暂不支持跨设备同步。
- 后续：不因上述 P3 重新打开 M5，不自动启动 M6；将未验证的剪辑、渲染和成片交付闭环纳入 V2.0 发布准备阶段独立验收；后续优先进入 V2.0 剩余工作盘点、R4 安装发布工程验收和 U5 用户体系剩余工作规划。
- 本次接受不代表 V2.0 已达到正式发布条件；本轮只做验收归档，未改产品代码或已封存证据，未 commit / push。

```text
EVIDEO_V2_PRODUCT_MATURITY_M5_ACCEPTED_WITH_KNOWN_LIMITATIONS
```

---

## 23. V2.0 受控内测发布准备总盘点（2026-12-24）

任务 `EVIDEO-V2-RELEASE-READINESS-INVENTORY`。完整清单见 `docs/eVideoV2ReleaseReadinessInventory.md`；该文件是当前 V2.0 受控内测发布准备的唯一执行依据，本文件保留战略、决策与历史验收记录，不改写第 1–22 部分。

- M5 已正式接受，但不代表 V2.0 发布就绪；R4/R5/R6 未完成，U5-L2 人工项待负责人，U5-L3/L4/L5 未实施，M3/M4 仍为已实施待接受。
- 当前工作树没有可交付的当前树 `internal-test` 安装包；R3 的 12-21 旧包和 U5-2 `isolated` 机制包均不能替代 U5-L4 最终内测包。
- 本轮只做只读调查与规划整合，未修改产品代码、测试、证据、制品或本机运行态，未构建/安装/部署/调用真实模型，未 commit/push；不自动启动 R4、U5 或 M6。

```text
EVIDEO_V2_RELEASE_READINESS_INVENTORY_COMPLETE_PENDING_OWNER_APPROVAL
```

---

## 24. V2.0 受控内测发布准备基线修订（2026-12-24）

任务 `EVIDEO-V2-RELEASE-READINESS-BASELINE-UPDATE`。本部分只追加负责人决策落点、旧建议作废清单与状态指针，不改写第 1–23 部分的历史记录与验收结论。完整清单见 `docs/eVideoV2ReleaseReadinessInventory.md`（已按本轮决策重写，仍是 V2.0 受控内测发布准备的唯一执行依据）。

### 24.1 负责人已确认决策（`OD-01`–`OD-05`，不再讨论）

| 决策 | 已确认内容 | 清单落点 |
| --- | --- | --- |
| `OD-01` 内测账号与授权服务 | 使用负责人本地部署的授权服务；负责人创建并管理**三个**内测测试账号；测试人员用分配的账号登录 V2.0 内测安装包；一个用户只属于一个租户；每账号最多激活两台设备；必须联网登录和定期验证，断网进入受限状态；延续 U2–U4 用户体系与授权安全设计 | 清单 §5.4、`RR-02`、`RR-31` |
| `OD-02` 模型配置与费用 | 测试人员自行填写和配置模型 Provider、API Key；模型配置页面及相关功能（Provider 添加/编辑/删除、连接测试、模型发现、手动配置、凭据保存与恢复）属本轮正式测试范围；费用由负责人与测试人员线下沟通；不要求费用统计、预算管理、调用额度或费用限制；不得因此削弱现有凭据安全保护 | 清单 §3 第 11 行、§6、`RR-32`、`RR-33`、`RR-35` |
| `OD-03` 真实模型与媒体能力 | 本轮内测允许真实 LLM、图片、视频、Vision、Transcription 等实际支持的能力；不再沿用“仅开放 Chat、禁止真实媒体”；须检查 Provider 能力声明、模型配置、调用边界、实际执行与 UI 展示是否一致；只开放实际接入并具备可靠调用链路的能力，不得虚构；保留授权、Schema、工具白名单、用户确认、项目范围和副作用保护 | 清单 §3 第 12–14 行、`RR-05`、`RR-32`、`D-RR-14` |
| `OD-04` 安装、升级和回退 | V1 与 V2 独立安装并存、不互相覆盖；V2 自身版本之间支持升级；V2 自身版本之间支持回退；不承诺 V1 原位升级为 V2；V1 项目兼容/导入与安装包升级是不同问题 | 清单 §4.1、`RR-04`、`D-RR-15` |
| `OD-05` 测试占位内容清理 | 内测发布前清理用户可见和实际交付配置中的 Mock/Demo/Test/Placeholder 描述、测试模型/模拟 Provider/虚假模型能力/占位配置、测试账号/租户/地址遗留、UI/帮助/错误提示/设置页开发测试文案、API 与用户可见界面内部开发标识、安装包及默认配置测试遗留、用户可见的开源项目品牌遗留；内部自动化测试、测试夹具和开发诊断设施可以保留 | 清单 §6、`RR-30` |

### 24.2 旧建议作废清单（历史原文保留，不再作为交付依据）

| 本文件位置 | 旧表述要点 | 处置 |
| --- | --- | --- |
| 3.7 节“若要让内测用户自行配置模型并真实计费…”一段 | 要求先具备费用上限、用量台账、`WP05-REAL-01` 修复才能开放模型 | 作废：`OD-02` 定费用线下沟通、不做费用功能 |
| 4.2 节 D08（真实模型费用门禁）及 4.5/4.6 节、第 5 部分（5.4/5.5）相关引用 | 费用硬保护、账单追溯未完成前不开放不受控付费模型内测 | 作废：不再作为 V2.0 内测门禁（清单 `RR-35` 明确不做） |
| 4.2 节 D07、4.4 节 R5（“验证 V1→V2 同身份升级”）、3.4 节第 19 条、3.8 节第 7 条 | 以同身份 `local.evideo.desktop` 做 V1→V2 覆盖升级 | 作废：`OD-04` + R3 独立身份；R5 改为 V2→V2 升级/回退 |
| 4.4 节 R4 定义（“合成 Chat → … 图片/视频 Mock 生成”） | R4 以合成 Chat 与 Mock 媒体为主路径 | 作废：`OD-03` 下真实模型/真实媒体为主路径，合成仅作内部工程测试 |
| 第 6 部分 R2-FIX-01/02/03 与 6.8 节“合成 Chat 能力有限” | 默认本机合成模型作为受控内测默认能力；真实媒体一律拒绝 | 历史保留；策略边界由 `OD-03` 修订（`RR-05`）；合成连接/模型不得作为交付默认配置（`RR-30`） |
| 14.2/14.4（M1）、17（M4）、13.3（M5 旧表） | “只开放 `chat`；真实图片/视频/识图/转写禁止”“授权构建一次 → R4”等 | 历史验收事实保留，不再是交付目标；13.3 旧表以 M5 验收为准 |
| 12.2 节 U5-L 路线中 U5-L3 定义 | “公司局域网测试服务部署”由工程执行 | 修订：`OD-01` 由负责人本机部署；LAN 访问、HTTPS、证书与反代仍需准备并验收（清单 `RR-02`） |
| 12.2 节 U5-L2“未执行” | 未回写 | 以 `docs/eVideoV2U5L2LocalDesktopAcceptanceReport.md` 为准；WP2/WP4/WP5 人工项仍待负责人 |

### 24.3 状态指针

- M5 已正式接受（`EVIDEO_V2_PRODUCT_MATURITY_M5_ACCEPTED_WITH_KNOWN_LIMITATIONS`）；M3、M4 仍为已实施待接受；M0–M5 不重开，不启动 M6。
- R1–R3 已接受冻结；R4、R5、R6 未完成；U2–U4 已接受；U5-2、U5-L1 待接受；U5-L2 人工项待负责人；U5-L3、U5-L4、U5-L5 未实施。
- 本轮只做只读调查与规划文档修订：未实施产品代码、未部署授权服务、未构建或修改安装包、未启动 U5-L3/U5-L4/R4/R5、未调用真实模型、未 commit/push。

```text
EVIDEO_V2_RELEASE_READINESS_BASELINE_UPDATED_PENDING_OWNER_REVIEW
```

---

## 25. U5-L3 内部测试授权服务部署准备（2026-12-24）

任务 `EVIDEO-V2-U5-L3-DEPLOYMENT-READINESS`。本部分只追加状态指针，不改写第 1–24 部分；**完整结论见 `docs/eVideoV2ReleaseReadinessInventory.md` §18**（该文件仍是 V2.0 受控内测发布准备的唯一执行依据），本节不复述其内容。

- 最终状态：`EVIDEO_V2_U5_L3_DEPLOYMENT_READINESS_COMPLETE_PENDING_OWNER_DECISION`。只表示部署准备完成、等待负责人决策，**不表示已部署**，不表示 V2.0 可发放内测。
- 推荐拓扑：负责人 PC 上的 nginx 做 LAN HTTPS 终止（`<LAN-IP>:8443`，仅六个客户端路径+方法，按真实 TCP 对端限流，不代理 admin/health）→ 回环 `127.0.0.1:8092` 的 `internal-test` License Server（现有实现，独立数据目录、独立管理员凭据）；不暴露公网。
- 关键约束（清单 §18 实测）：`internal-test` 强制 `127.0.0.1:8092`，与仍在运行的 U5-L2 隔离实例（PID 9544）**互斥**；当前开发机未安装 nginx、无证书、无防火墙规则、无 Windows 服务；`serviceUrl` 在 U5-L4 编译期冻结（`https://<LAN-IP>:8443`，RFC1918 字面量 + 显式端口），LAN IP 变化需重出安装包。
- 最大未验证项：Desktop（Bun 1.4.4 `fetch`）是否信任 Windows 根存储中的测试 CA；无备份/恢复实现（建议停服三文件冷备）；无访问日志、无自动重启。
- 新增负责人待决：`D-RR-18`（是否引入 nginx 做 TLS 终止）、`D-RR-19`（证书模式与测试机信任分发）、`D-RR-20`（运行方式与运行账户）、`D-RR-21`（备份/恢复策略与责任人）、`D-RR-22`（主机与网络参数冻结、停止 U5-L2 实例释放 8092 的批准与时机）；`D-RR-04`/`D-RR-17` 仍待负责人。
- 本轮只做只读调查、方案设计与文档更新：未部署授权服务、未停止或修改 PID 9544 实例、未创建账号/租户/设备、未生成证书、未安装 nginx、未改防火墙、未构建 U5-L4 包、未执行 R4、未调用真实模型、未 commit/push；等待负责人决策，不自动进入实际部署。

```text
EVIDEO_V2_U5_L3_DEPLOYMENT_READINESS_COMPLETE_PENDING_OWNER_DECISION
```

---

## 26. 内测授权服务最小部署方案（2026-12-24 范围收敛）

任务 `EVIDEO-V2-INTERNAL-TEST-LICENSE-MINIMAL-DEPLOYMENT`。本部分只追加状态指针，不改写第 1–25 部分；**完整方案见 `docs/eVideoV2ReleaseReadinessInventory.md` §19**（§18 的 nginx 反代、服务化、正式 CA 等已按负责人决策推迟至正式发布准备阶段，不再作为内测阻断；§18 的只读调查事实与技术风险保留）。

- 最终状态：`EVIDEO_V2_INTERNAL_TEST_LICENSE_MINIMAL_DEPLOYMENT_PLAN_COMPLETE_PENDING_OWNER_DECISION`（只表示方案完成、等待决策；未部署、未改源码）。
- 结论：**可取消 nginx**。推荐方案 A —— 在 `apps/licenseServer` 内提供可选 HTTPS 监听（`node:https` + 现有 Express 应用；`internal-test` 仅在同时提供证书与私钥时允许 RFC1918 LAN 地址 + 非 8092 端口），端口 `8443` 与受保护实例 `8092` 互不冲突；应用层限流仍按真实对端；管理路由加“仅回环或本机监听地址”限制。改动约 170–260 行（含测试），属新工作包 `D-RR-23`。
- 实测（本轮回环探针，bun 1.4.4）：`node:https` + Express 5.2.1 可用；不受信证书即失败；`NODE_EXTRA_CA_CERTS` 生效；IP SAN 强制；明文打 TLS 端口失败；打包 `bin/bun.exe` 与 1.4.4 字节相同。**未验证**：Bun 是否读取 Windows 系统根存储（给出 T0/T1/T1b/T2 验证步骤）。
- 内测形态：手动启停、手动三文件冷备、三个真实账号、全新独立数据目录；不要求 Windows 服务化、自动恢复、正式 CA/域名、公网、多管理员、自动灾备。
- 负责人待决：`D-RR-23`（批准 U5-L3A）、`D-RR-24`（证书来源与测试机信任方式）、`D-RR-19`（有效期/续期责任）、`D-RR-22`（LAN IP 稳定性/网段/Profile）、`D-RR-04`（防火墙批准与参数）、`D-RR-17`（三个账号）；建议关闭 `D-RR-18`/`D-RR-20`/`D-RR-21`。
- 本轮只做技术可行性分析与文档修订：未改源码、未部署、未生成正式证书、未创建账号、未改数据库、未构建安装包、未执行 R4、未 commit/push；不自动进入实施或部署。

```text
EVIDEO_V2_INTERNAL_TEST_LICENSE_MINIMAL_DEPLOYMENT_PLAN_COMPLETE_PENDING_OWNER_DECISION
```


---

## 27. U5-L3A 授权服务内置 HTTPS 实施（2026-12-24）

任务 `EVIDEO-V2-U5-L3A-MINIMAL-BUILT-IN-HTTPS-IMPLEMENTATION`（负责人已批准 `D-RR-23`）。本部分只追加状态指针，不改写第 1–26 部分；**完整实施记录见 `docs/eVideoV2ReleaseReadinessInventory.md` §20**（该文件仍是 V2.0 受控内测发布准备的唯一执行依据）。

- 最终状态：`EVIDEO_V2_U5_L3A_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`（只表示实施完成、等待负责人验收；**未部署**）。
- 已落地：`apps/licenseServer` 可选内置 HTTPS（`EV_LICENSE_TLS_CERT_FILE` / `EV_LICENSE_TLS_KEY_FILE` 成对、仓库外绝对路径普通文件；`internal-test` 仅在有完整 TLS 配置时允许 `127.0.0.1` 或 RFC1918 IPv4 + `1024–65535` 非 `8092`；最低 TLS 1.2；未配置 TLS 行为不变）；`/api/license/admin/*` 仅负责人本机可达（非本机 404，仍保留 Bearer）；生命周期脚本新增监听地址/端口/证书/私钥/TLS 状态校验；新增 `verification/licenseBuiltInHttps.test.ts`（9 项）与 `verification/licenseLifecycleTls.test.ts`（4 项）。
- 验证（开发机，bun 1.4.4）：授权服务 7 个测试文件 61 pass、生命周期 4 pass、Desktop 授权回归 39 pass、凭据安全回归 4 pass、受限白名单 3 pass、`licenseServiceSmoke.ts` ok、typecheck 与临时目录 build 冒烟 exit 0；证据 `verification/evidence/v2-u5-l3a-builtin-https-20261224/`（已 seal）。
- 仍未做：未部署、未监听 LAN、未生成/安装正式证书、未创建账号、未改数据库/防火墙、未构建 internal-test 包、未开始 `RR-31` / U5-L4、未调用真实模型、未 commit/push；`D-RR-24`（证书来源与测试机信任 T1/T1b）仍未定案；受保护实例 PID 9544 / `127.0.0.1:8092` 未受影响。

```text
EVIDEO_V2_U5_L3A_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE
```
