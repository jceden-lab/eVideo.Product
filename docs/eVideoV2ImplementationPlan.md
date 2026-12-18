# eVideo V2.0 实施计划与整体整合评估

负责人范围决策（2026-12-18，`EVIDEO-V2-SCOPE-DECISION-01`）：`EVIDEO_V2_SCOPE_APPROVED_FOR_CONTROLLED_BETA`

- 负责人范围决策（2026-12-18）：负责人已正式审阅并批准 A-02 评估建议，V2.0 新范围基线为「eVideo V2.0 Windows x64 受控内测版」；正式决策 D01–D08 与发布门禁 R1–R6 见第四部分。该状态只表示范围已获批，不表示 V2.0 发布就绪或发布通过；R1–R6 均尚未完成，正式打包、干净机验收与进入后续实施须经负责人另行批准。
- M0 正式接受状态（2026-12-18）：`EVIDEO_V2_M0_ACCEPTED_WITH_KNOWN_LIMITATIONS`（负责人已接受 M0 及其已知限制；实现记录 `EVIDEO_V2_M0_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS` 保留）。
- A1/A2/C1/C2/C3/E2E 原有验收状态继续有效，不重新打开已验收的 C1/C2/C3 架构与实现；状态见 4.3。
- 发布前置风险检查（2026-12-18，`EVIDEO-V2-RELEASE-READINESS-PRECHECK-01`）：`EVIDEO_V2_RELEASE_READINESS_PRECHECK_COMPLETE`（只读调查完成：R1 数据边界未发现覆盖或自动迁移路径，但需最小 UI 提示/文案修正；R2 在全新空配置时 fail-closed，但没有实现默认合成/回环模型，且正常 UI 仍可配置并触发真实付费模型调用，存在发布前必须修复项；详见第五部分。该状态不表示 V2.0 发布就绪）。
- R2 受控模型安全定向修复（2026-12-18，`EVIDEO-V2-R2-CONTROLLED-MODEL-SAFETY`）：`EVIDEO_V2_R2_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS`（仅关闭 R2-FIX-01/02/03：受控内测默认本机合成模型、真实 Provider 服务端执行模式闸门、V1 配置运行时隔离；见第六部分与 `verification/evidence/v2-r2-controlled-model-safety-20261218/`。R1/R3/R4/R5/R6 仍未完成，本轮未打包、未安装、未执行干净机验收）。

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
