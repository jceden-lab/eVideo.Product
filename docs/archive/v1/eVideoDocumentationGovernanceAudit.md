# eVideo AI 友好型文档治理与知识体系审计

文档状态：`EVIDEO_V2_DOCUMENTATION_GOVERNANCE_AUDIT_READY_FOR_OWNER_REVIEW`

任务编号：`EVIDEO-V2-STRATEGY-01`  
审计日期：2026-12-16  
审计对象：`eVideo.Product` 当前仓库及 `toonflow/` 产品实现入口  
Git 基线：分支 `V1.0.0.0_dev`，HEAD `2549730aa5704a565e5834943efbfcd301287cc7`  
执行边界：只读盘点与治理方案；未修改任何既有 Markdown、源码、配置、数据库或目录结构，未安装依赖、未运行构建或测试、未调用真实模型。

证据标记约定：

- `[源码事实]`：直接来自当前工作树源码、配置或清单。
- `[Git 事实]`：来自 Git 索引、提交历史或工作区状态。
- `[文档事实]`：来自仓库内现有文档的正文或状态字段。
- `[外部研究]`：来自公开官网、官方仓库或公开资料；访问日期见第 8 节。
- `[分析判断]`：基于前述证据的综合判断，不代表已批准结论。
- `[待确认]`：当前无法仅靠只读审计确定，需要负责人或专项验证。

---

## 1. 执行摘要

当前文档体系的问题不是单纯的“Markdown 数量多”，而是**不同性质的内容共享同一套默认加载路径，且当前状态、实施约束和历史证据没有稳定边界**。

截至本报告审计时：

- 目标 Markdown 共 **199 份**：已跟踪 198 份，加上上一轮新增且尚未提交的 V2 主规划 1 份；合计 **3,288,033 字节**（约 3.14 MiB）。`[Git 事实]`
- 分布为根目录 4 份、`docs/` 75 份（含本轮主规划）、`toonflow/` 120 份。`[Git 事实]`
- `toonflow/docs/readme/` 的 20 份多语言 README 属于上游发布文档，约 0.7 MB；上游组件说明、许可证和运行时 Skill 参考资料也不能按“内部治理噪音”统一删除。`[源码事实]`
- `docs/` 75 份文档中，有 **26 份在前 20 行没有明确状态字段**；已有状态字段的文档也使用多种命名，无法机器判断“当前有效 / 已被取代 / 仅历史证据”。`[文档事实]`
- 根 `AGENTS.md` 只有 9 行、1,228 字节，边界清楚，适合作为入口；但 `toonflow/AGENTS.md` 已有 22,250 字节、238 行，而且多租户任务还会被要求同时读取 `multiTenantContext.md`（53,664 字节）和 `multiTenant.md`（44,102 字节），仅这三份必读材料就达到 **120,016 字节**。`[源码事实]`
- `.agent` 中的路由快照写于 2026-11-05，声称 216 个自动注册 API；当前 `router.ts` 实际有 **223 条自动挂载**，`routes/` 下有 **222 个 TypeScript 路由文件**。快照已经落后于源码。`[源码事实]`
- 全仓 Markdown 相对链接检查发现 **6 个失效链接**，全部位于产品运行时 `canvas` Skill（`toonflow/packages/skills/canvas/SKILL.md` 与 `references/videoProduction.md`），指向仓库中不存在的 `../script/references/...`。`[源码事实]` `[待确认：是否由安装后的另一个 Skill 动态补齐]`
- 仓库当前没有项目级 Codex 研发 Skill 目录，也没有 `SKILL.md` 用于研发流程；找到的 5 个 `SKILL.md` 全部是产品运行时资源。`[源码事实]`
- 最大的单个运行时 Skill 是 `workflow/SKILL.md`，92,757 字节、1,406 行；它与 `v118workflow` 在剧本、资产、分镜、视频等知识域存在明显重叠，但两者可能服务不同兼容场景，不能仅凭文件名删除或合并。`[源码事实]` `[待确认]`
- 根 `README.md` 同时承担当前入口、V1.0.0 发布入口、0.1.0–0.1.11 历史候选记录、普通项目开发机交付记录和旧 Alpha 退路说明。它对人类读者有用，但对每次任务都加载全部上下文的 Agent 来说，会把历史状态误当成当前状态。`[文档事实]` `[分析判断]`
- `docs/ARCHITECTURE_AND_SECURITY.md` 描述的是旧 `Local A`（WinForms + Desktop Bridge + 独立 Node Runtime），与当前 `toonflow/` 的 Electrobun + Express + Vue/Vite + V2 Model Catalog 架构不同，却仍使用“当前架构”式标题。`[文档事实]` `[源码事实]`

**总体判断**：eVideo 不需要推倒重写文档，也不需要马上建立庞大的文档门户。V2.0 前只需完成四项低成本治理：

1. 把“当前事实、长期规则、操作手册、历史证据、运行时 Skill”分开路由；
2. 精简 `AGENTS.md` 和 `.agent` 强制加载面；
3. 给现有计划、报告和设计稿补统一状态与取代关系，先建立索引再考虑移动；
4. 把链接、路径、状态、路由数量等确定性检查交给 CLI，而不是继续写更多提示词文档。

---

## 2. 审计范围与方法

### 2.1 扫描范围

本次盘点覆盖：

- 仓库根目录全部 `.md` 文件；
- `docs/` 及其子目录；
- `toonflow/README.md`、`toonflow/AGENTS.md`、`toonflow/CONTRIBUTING.md`、`toonflow/CODE_OF_CONDUCT.md`；
- `toonflow/.agent/` 隐藏规则与快照；
- `toonflow/docs/`、`toonflow/apps/*/readme.md`、`toonflow/packages/**/readme.md`；
- `toonflow/packages/**/SKILL.md` 及其 `references/`、`knowledge/`、`members/`；
- 组件说明、许可证说明和第三方声明中实际存在的 Markdown 文件。

未把 `node_modules/`、`.git/`、`build/`、`dist/`、`out/`、`output/`、本地用户数据和媒体资产纳入文档清单。`toonflow/tests/` 被根 `.gitignore` 忽略，仅用于核对测试资产现状，不当作已提交的项目文档。

### 2.2 统计口径

- 最近修改时间：已跟踪文件使用 Git 最近一次提交日期；未跟踪的 V2 主规划使用文件系统日期 2026-12-16。
- “引用”列：统计其他目标 Markdown 中出现的相对链接、完整路径或唯一文件名提及；`README.md`、`SKILL.md` 一类通用文件名只按完整路径或显式链接统计，因此它不是严格的依赖图，也不能用 0 断言“无人阅读”。
- “强制”列：`研发` 表示当前 `AGENTS.md` 或直接路由要求 AI/开发者遵守；`运行时` 表示产品 Agent 运行时可能加载；`—` 表示普通参考，不是默认强制规则。
- 标题取文件首个一级标题；少数没有一级标题的组件文件以路径主题作为标题。
- 本报告没有把文档数量单独作为质量结论，而是同时检查职责、加载成本、状态、冲突、失效链接和与当前源码的一致性。

### 2.3 当前文档统计

| 范围 | 数量 | 字节数 | 主要性质 |
| --- | ---: | ---: | --- |
| 根目录 | 4 | 18,675 | 入口、研发授权边界、旧 Alpha A 报告 |
| `docs/`（含本轮主规划） | 75 | 1,500,284 | 产品规划、架构、计划、验收、发布与历史记录 |
| `toonflow/` | 120 | 1,769,074 | 上游工程文档、包说明、运行时 Skill 与产品验收附记 |
| 合计 | 199 | 3,288,033 | 其中已跟踪 198 份，未跟踪 1 份 |

按责任类型粗分：

- 当前入口/强制规则：根 `AGENTS.md`、`toonflow/AGENTS.md`、`toonflow/.agent/multiTenant*.md`。
- 当前产品与发布入口：根 `README.md`、`docs/releases/v1.0.0-*`、`docs/TOONFLOW_WINDOWS_BASELINE.md`、`docs/uiIterationPlan.md`。
- 计划/设计/提案：V2 主规划、`futureFeatureBacklog.md`、`uiIterationPlan.md`、模型目录各类计划。
- 实施与验收证据：`modelCatalog*`、`real*Acceptance*`、`v1.0.0*`、`windows*`。
- 上游技术说明与许可证：`toonflow/README.md`、`toonflow/docs/readme/*`、各包 `readme.md`、`thirdParty.md`、`bunLicense.md`、`LICENSE`。
- 产品运行时 Skill：5 个 `SKILL.md` 及 69 份配套参考/知识/成员 Markdown。

---

## 3. 文档体系的主要问题

### 3.1 P0：当前入口与历史状态混杂

**证据**

- 根 `README.md` 顶部指向 V1.0.0，但仍连续列出 0.1.11、0.1.6、0.1.5、0.1.3、0.1.2、0.1.1、0.1.0 候选，以及普通项目 03/06/07/08 的开发机交付。`[文档事实]`
- `docs/windowsInstallerBeta.md` 仍以 0.1.11 为示例，且明确是“之后的 Windows 内测交付方式”；它与 V1.0.0 的 `releases/`、`v1.0.0D1*`、`v1.0.0Setup*` 文档并存。`[文档事实]`
- `docs/ARCHITECTURE_AND_SECURITY.md` 描述旧 Local A，而当前产品入口 `toonflow/` 使用 Electrobun、Express、Vue/Vite 和本机回环网关。`[文档事实]` `[源码事实]`

**风险**

- Agent 或新成员会把旧候选状态当成当前发布状态；
- 规格冲突时无法判断哪份文档拥有最终解释权；
- 每次询问“当前架构/安装包/验收状态”都要跨多份长报告交叉核对。

**优先级与处理**

- 优先级：P0；**必须在 V2.0 前完成**。
- 不删除历史内容。先给根 README 建立“当前版本 / 当前入口 / 当前限制 / 历史索引”四段结构，并把旧候选链接迁入统一历史索引。
- 在 `ARCHITECTURE_AND_SECURITY.md`、`windowsInstallerBeta.md`、`TOONFLOW_WINDOWS_BASELINE.md` 顶部补充状态和适用 commit；历史文档不能继续以无条件“当前”口径出现。

### 3.2 P0：强制规则入口过长，且把交接快照当成永久规则

**证据**

- `toonflow/AGENTS.md` 22,250 字节，包含代码风格、插件边界、文件入口、Server 规范、输出要求、ACT 模式和测试禁区。`[源码事实]`
- `toonflow/AGENTS.md` 要求任何多租户任务先读 `multiTenantContext.md`（53,664 字节）再遵守 `multiTenant.md`（44,102 字节）。`[源码事实]`
- `multiTenantContext.md` 自述是“需求共识与交接说明”，包含“尚未定案的实现细节”和“接手方式”；这些内容不应成为所有后续任务的永久强制规则。`[文档事实]`
- 多租户覆盖清单与 Router 快照均以 2026-11-05 为口径；当前路由数量和代码已经变化。`[文档事实]` `[源码事实]`

**风险**

- 简单多租户修复也会先加载超过 120 KB 的背景材料，挤占上下文；
- 交接时的临时判断会被后续任务误当长期规范；
- 手工维护的路由图、覆盖表持续漂移，形成“文档看起来权威但实际过期”的风险。

**优先级与处理**

- 优先级：P0；**必须在 V2.0 前完成入口瘦身**。
- `toonflow/AGENTS.md` 只保留适用于整个 `toonflow/` 的短规则、风险分级和按任务路由；长流程移入可选择的参考文档。
- `multiTenant.md` 保留稳定约束；`multiTenantContext.md` 降级为“交接/背景快照”；`multiTenantCoverage.md`、`apiRouterMap.md`、`apiRouterRoutes.md` 改为自动生成或明确标注生成时间、源命令和过期判定。
- 强制规则采用“根授权 > 产品目录规则 > 任务专项规则 > 当前决策记录”的优先级；历史文档没有规则效力，除非被当前规则显式引用。

### 3.3 P0/P1：计划、报告、设计与实现状态缺少统一生命周期

**证据**

- `modelCatalog*` 相关文档有 16 份，涵盖重构方案、架构审计、能力缺口、A1/A2、实施审阅、本地重构、基础完成、安全验证、ACL P0、安装指南和已取消的卸载 Helper 方案。`[Git 事实]`
- 这些文档分别出现 `PLAN_READY_FOR_OWNER_REVIEW`、`PENDING_OWNER_APPROVAL`、`IMPLEMENTATION_COMPLETE_PENDING_OWNER_REVIEW`、`FAILED_WITH_BLOCKERS`、`NOT_VERIFIED`、`SUPERSEDED_BY_UNINSTALL_RETENTION_DECISION` 等状态。`[文档事实]`
- `realModelAcceptance05*` 三份报告存在 `SECURITY_GATES_PENDING`、`P0_REMEDIATION_COMPLETE_SYNTHETIC_VERIFIED`、`SECURITY_REMEDIATION_REQUIRED` 等不同结论，但没有统一“哪份取代哪份”的字段。`[文档事实]`
- `docs/` 75 份文档中，26 份在前 20 行没有状态字段；有状态字段的文档也没有统一枚举。`[文档事实]`
- V1.0.0 修复链同时存在 `ConsistencyRemediationPlan`、`AStageSupplementalAcceptance`、`ABRegressionFixReport`、D1、D2、Setup 构建、ACL 修复构建和 readiness audit；部分文档顶部状态仍停留在“等待负责人审阅”，而构建链已继续产生新包。`[文档事实]`

**风险**

- 不同 Agent 会分别依据不同报告得出相反结论；
- 已完成任务被反复描述为待实施；
- 旧计划中的路径、包号、Hash 和用户身份假设被写入新实现；
- 为避免误读，后续任务被迫加载更多文档，进一步恶化上下文成本。

**优先级与处理**

- 优先级：P0（状态与取代关系）、P1（物理归档和移动）；**状态标注必须在 V2.0 前完成，物理大搬迁不必在 V2.0 前完成**。
- 统一最小状态字段：`状态 / 阶段 / 适用 commit 或版本 / 证据类型 / 被谁取代 / 是否允许据此实施`。
- 每类主题只保留一份“当前有效入口”；计划转历史后不复制正文，只增加索引条目和 `Superseded by` 链接。

### 3.4 P1：模型目录、真实模型验收与 V1 修复报告重复度高

**证据**

- Model Catalog 文档合计约 400 KB 以上，重复描述协议、适配器、DPAPI、ACL、SQLite v2、Kling、A1/A2、HUD/UI 和验收步骤。`[文档事实]`
- `modelCatalogRefactorPlan.md` 70,771 字节，`modelCatalogArchitectureAudit.md` 55,265 字节，`modelCatalogCapabilityGapAudit.md` 58,641 字节；`modelCatalogWindowsAclRemediationPlan.md` 58,229 字节。`[文档事实]`
- `modelCatalogWindowsAclUninstallerHelperPlan.md` 已在标题和状态中声明取消，但正文仍有 968 行。`[文档事实]`

**判断**

这些文档不是垃圾；它们记录了真实安全约束、验证失败和决策变化。问题在于它们全部放在平铺的 `docs/` 下，没有“当前基线 / 历史决策 / 验证证据”的区分，默认搜索会把旧计划和新基线一起返回。

**建议**

- 保留一份当前 Model Catalog 架构说明（来源可合并 `ArchitectureAudit` + `CapabilityGapAudit` 的有效部分）；
- 保留一份 V1 当前验证/发布证据索引；
- 其余文档补 `历史` 或 `已被取代` 状态后进入历史索引；
- 已取消的 Helper 方案保留正文，但永不作为实施入口。

### 3.5 P1：运行时 Skill 与研发知识混在同一仓库语义中

**证据**

- 仓库中找到的 5 个 `SKILL.md` 全部属于产品运行时：`workflow`、`v118workflow`、`canvas`、MCP `toonflow`、`storyboardTeam`。`[源码事实]`
- `workflow/SKILL.md` 92,757 字节、1,406 行，内部又分成通用工作流和长篇 Seedance 执行规则。`[源码事实]`
- `canvas/SKILL.md` 与 `references/videoProduction.md` 的 6 个相对链接指向不存在的 `../script/references/...`。`[源码事实]`
- `storyboardTeam` 目前在桌面打包配置中未打入 `agents/`，`apps/server/scripts/build.ts` 也暂时注释了 teams 构建；其 Skill 仍是上游保留资源，但不属于当前 Windows 发布面。`[源码事实]`
- 仓库没有 `.codex/skills` 或研发专用 Skill；现有 Skill 不应被 Agent 当作“eVideo 项目开发规范”。`[源码事实]`

**建议**

- 明确两类目录，不再混称“Skill”：
  1. **产品运行时 Skill**：`toonflow/packages/skills/`、MCP Skill、团队 Skill，随产品构建/用户安装，不是研发规则；
  2. **研发辅助 Skill**：放在独立治理位置，经 Codex 发现机制和版本确认后再启用。
- 运行时 `canvas` 的断链需在发布前由负责人确认是“安装后解析到另一个 `script` Skill”还是实际缺陷；若后者，会影响 Agent 读取制作规范，属于 P0 运行时缺陷。
- `workflow` 与 `v118workflow` 先做版本支持矩阵和引用图，再决定合并/拆 references；不要先删知识。

### 3.6 P1：调试和交接流程被写成长期文档，链接和维护成本高

**证据**

- `docs/productManualValidationGuide.md` 1,279 行，含大量针对特定历史阶段的状态和阻断项；根 README 没有当前入口指向它的简洁索引。`[文档事实]`
- `docs/modelCatalogWindowsAclP0AcceptancePreparationReport.md` 673 行、`docs/v1.0.0VisualConsistencyAudit.md` 1,025 行，均是阶段性证据，但文件名和结构不容易让 Agent 自动判断时效。`[文档事实]`
- `toonflow/AGENTS.md` 同时承担风格规范、架构、测试政策、ACT 方法论和语言要求；真正需要每次加载的只有短规则，方法论和大段解释可以按需读取。`[分析判断]`

**建议**

- 长报告只在阶段验收和追溯时读取；入口文档只链接结论和“当前有效”文件；
- 临时任务说明写成报告时必须在首行标注“本报告不是长期规则”；
- 每新增一份阶段文档，必须同时判断它取代哪份、是否更新入口，否则不允许在入口中出现。

### 3.7 P1：文档引用和自动化校验缺失

**证据**

- `docs/` 到其他 Markdown 的相对链接未发现失效，但仓库整体存在 6 个运行时 Skill 断链。`[源码事实]`
- 没有统一 `docs` 索引或自动生成的文档清单；现有 199 份文档靠文件名、根 README 和人工记忆发现。`[源码事实]`
- 运行时技能中有 `available_skills` 和跨目录引用，说明存在动态定位，但仓库内静态引用仍需要可验证的兜底。`[源码事实]` `[待确认]`

**建议**

- 将以下检查做成确定性命令，而不是提示词规则：
  - Markdown 相对链接存在性；
  - 必需状态字段是否缺失；
  - 同一主题是否出现多个“当前”入口；
  - `AGENTS.md` 字节数/行数阈值；
  - `.agent` 路由快照数量与源码路由数量比对；
  - 被取代文档是否仍被当前入口引用；
  - 产品运行时 Skill 的 `references` 路径是否可解析。

---

## 4. 新知识体系与目录治理方案

### 4.1 七层知识模型

建议把文档语义固定为七层，而不是按文件数量或创建时间管理：

| 层级 | 解决的问题 | 现有资产 | 目标入口 | 默认加载 |
| --- | --- | --- | --- | --- |
| 1. 项目入口与导航 | 新人/Agent 从哪里开始 | 根 `README.md`、V2 主规划 | 根 `README.md` + 未来 `docs/README.md` | 是，短 |
| 2. 长期工程约束 | 必须遵守的规则 | 根 `AGENTS.md`、`toonflow/AGENTS.md` | 精简 `AGENTS.md` | 是，强约束 |
| 3. 架构与模块知识 | 当前边界、依赖、数据流 | `ARCHITECTURE_AND_SECURITY`、模型目录审计、仓库审计 | 当前架构说明 + Feature Map | 按任务 |
| 4. 操作与测试手册 | 如何构建、安装、验证、排障 | `agentDeliveryGuide`、D2、环境/验收指南 | 操作手册索引 | 按任务 |
| 5. 产品知识 | 定位、流程、UI、B 端/C 端、竞品 | V2 主规划、产品审计、未来功能 | 产品规划与决策记录 | 按任务 |
| 6. 历史记录与版本归档 | 追溯旧方案、失败和证据 | `modelCatalog*`、`v1.0.0*`、`windows*` | 历史索引 + 只追加证据 | 仅追溯 |
| 7. 可执行 Skill 与自动化 | 重复操作、验证、报告 | 研发 Skills、`evideo-verify`、生成器 | 明确命令 + 按需 Skill | 不发生隐式文档加载 |

### 4.2 推荐的最小目录演进（不在本轮执行）

不要求立即移动现有文件。建议在第三阶段按以下顺序演进：

```text
README.md                         # 当前入口、版本、限制、导航
AGENTS.md                         # 短授权与优先级，保持精简
docs/
  README.md                       # 新增：按七层分类的总索引
  current/                        # 新增：当前有效架构/操作/产品入口（可选）
  guides/                         # 可选：稳定操作手册
  releases/                       # 保留：V1、V2 发布证据
  archive/                        # 可选：历史索引与不可再执行计划
toonflow/
  AGENTS.md                       # 上游规则 + 短任务路由
  docs/                           # 上游开发/包说明
  packages/skills/                # 产品运行时 Skill
```

迁移约束：

- 先增加状态和索引，再移动文件；
- 移动时保留旧路径的可发现入口或映射表，不让历史报告的相对链接直接断裂；
- `toonflow/` 是上游实现目录，不能被编辑器治理脚本无条件重排；
- 运行时 Skill 的 references 路径在打包后也要验证，不能只验证源码目录。

### 4.3 文档生命周期与状态规范

建议统一使用以下状态词，并允许文档标题下有一行机器可读字段：

```yaml
状态: active | proposed | superseded | historical | archived | deprecated
阶段: V1.0.0 | V2.0 | ...
适用版本: 1.0.0 或 commit
证据类型: 源码事实 | 开发机验证 | 干净机验证 | 合成测试 | 人工验收 | 设计提案
被取代: 无 或 链接
实施效力: 可据以实施 | 仅参考 | 禁止据此实施
```

状态使用原则：

- `active`：当前入口或当前有效基线；
- `proposed`：等待批准，不代表已实现；
- `superseded`：已被另一份文档取代，必须写取代者；
- `historical`：保留证据，但不能作为当前实施依据；
- `archived`：已移出默认导航，只供追溯；
- `deprecated`：明确不希望继续使用，需说明替代物。

### 4.4 `AGENTS.md` 精简方案

当前优点：根 `AGENTS.md` 短且边界明确，应该保留。`toonflow/AGENTS.md` 的问题不是规则本身错误，而是所有规则都在一个默认加载面里。

建议将 `toonflow/AGENTS.md` 目标压缩为约 120–150 行以内，保留：

1. 上游基线、包名、锁和项目格式不可随意变更；
2. 安全边界：隔离配置、回环服务、合成输入、禁止外发和真实模型默认禁用；
3. 文件操作统一入口、工作区边界、错误处理和验证原则；
4. 任务路由：UI、Agent、模型、多租户、发布、测试分别链接到对应参考文档；
5. 输出和交付要求：只报告实际验证，禁止把编译当安装或生成证据。

移到按需文档的内容：

- ACT 全部方法论；
- 长篇代码风格示例；
- 多租户架构背景、交接共识、覆盖快照；
- 路由清单、迁移历史、具体组件清单；
- 只适用发布/打包的详细命令和物料校验。

建议每个任务只允许两条路由：

1. 当前 `AGENTS.md` 的短规则；
2. 与任务直接相关的一份专项参考；

历史报告、旧计划和上游多语言 README 不应进入默认阅读路径。

### 4.5 Codex 当前 Skill 组织方式的核实结果

本次优先读取了本机已安装的官方 `openai-docs` 和 `skill-creator` 技能说明，并尝试从 OpenAI 官方文档获取当前手册；官方手册抓取在本环境返回 HTTP 403/连接失败，因此不能把未抓取到的项目级自动发现路径当成已证实能力。`[外部研究]` `[待确认]`

可确认的 Skill 规格：

- 一个 Skill 是一个文件夹，至少包含 `SKILL.md`；
- `SKILL.md` 的 frontmatter 至少包含 `name` 和 `description`；
- 可选资源使用 `scripts/`、`references/`、`assets/`、`agents/openai.yaml`；
- 推荐渐进披露：核心路由和硬约束放 `SKILL.md`，长操作步骤或知识放 `references/`，需要时再读取；
- 确定性、重复性的工作应优先提供脚本/CLI，而不是写成一大段提示词；
- 可通过策略控制是否允许隐式调用，但具体项目级目录发现规则需要在目标 Codex 版本中实测后再固化。`[外部研究]` `[源码事实：本机规范]`

当前仓库实际情况：

- 没有项目级 Codex 研发 Skill 目录；
- 5 个 `SKILL.md` 是产品运行时资源；
- 不应把 `toonflow/packages/skills/` 当作 Codex 研发 Skill 自动加载；
- 研发 Skill 应放在治理仓或经目标版本确认的项目级位置，且每个 Skill 只对应一条稳定、重复的工作流。

---

## 5. Lauren Tan 工程方法在 eVideo 的适配

### 5.1 借鉴矩阵

| 方法 | 核心思想 | 对 eVideo 的价值 | 适配方式 | 不适合/风险 |
| --- | --- | --- | --- | --- |
| Feature Map | 用可操作的功能地图约束 Agent，明确入口、状态、证据 | 高 | 做成 `evideo-verify` 的 JSON/命令清单，覆盖项目、Agent、模型目录、安装、恢复 | 再做一份手写大表会变成新文档债 |
| Verification Skill / CLI | 真实应用可启动、可驱动、可取证、可清理 | 高 | 独立 `evideo-verify`，默认合成输入、隔离目录、超时和退出清理 | 不能把 `bun run typecheck` 冒充端到端验证 |
| Skills | 只在真实重复工作中提炼专业工作流 | 中高 | 先建 4–5 个候选，按失败记录和复用次数决定是否保留 | 不照搬 pstack 全量 Skill；产品运行时 Skill 与研发 Skill 分开 |
| Eval | 用任务集和对照指标评价 Agent | 高 | 合成任务集 + 受控真实模型额度 + 工具选择/参数/完成率/恢复率指标 | 不能无限制调用真实模型；不能用单一 judge 替代人工/回归证据 |
| 多 Agent | 将独立验证和实现分离以避免自证 | 中 | V2 先单主 Agent + 独立 verifier 任务，必要时显式启用子 Agent | 当前不做默认多 Agent 编排，避免状态和成本失控 |
| CLI 确定性封装 | 把文件检查、启动、截图、打包、哈希校验做成命令 | 很高 | 文档检查、路由快照、边界检查、安装包核验全部 CLI 化 | CLI 不得隐式写用户数据或联网 |

### 5.2 推荐的研发体系边界

1. **主 Agent 负责产品决策和执行**：在当前阶段保持单主 Agent；子 Agent 只用于独立审查、验证或明确的并行只读任务。
2. **一个真相源**：每个工作包只有一份主实施方案；实施后把结论摘要写回主方案或决策记录，不重复新建同主题计划。
3. **真实应用验证优先**：对 UI、安装、项目恢复和 Agent 工具链，使用真实桌面进程与隔离数据目录验证；编译/类型检查只作为前置门槛。
4. **错误驱动建 Skill**：只有出现重复失败或重复手工流程时才建立 Skill；Skill 必须有触发条件、非目标、输出物和退役条件。
5. **默认不联网、不调用真实模型**：评估任务先跑合成协议/工具模拟，真实模型需单独额度、次数、超时和停止条件。

### 5.3 Skill 候选与取舍

基于当前仓库与 V2 规划，建议**先建设而不是立即创建文件**：

| 候选 | 是否建议初期建设 | 原因 | 首选载体 |
| --- | --- | --- | --- |
| `product-discovery` | 建议 | 需要把模糊需求收敛成用户动作和验收口径 | 轻量 Skill + 访谈/需求模板 |
| `architecture-review` | 建议 | 多端/Agent/模型边界容易返工 | Skill + 边界检查 CLI |
| `frontend-ux` | 建议 | UI 任务多、现实截图/多视口检查重复 | Skill + 真实应用驱动 |
| `agent-engineering` | 必须 | Agent 工具调用、状态机、评估是核心风险 | Skill + 工具契约测试 CLI |
| `model-integration` | 建议（受控） | 模型目录/协议/密钥边界复杂 | Skill + 合成协议验证脚本 |
| `regression-testing` | 必须 | 需要真实进程、安装包、恢复路径证据 | `evideo-verify` CLI 为主，Skill 只做路由 |
| `release-engineering` | 建议 | Windows/NSIS/WebView2/签名/哈希流程长 | CLI + 发布核对清单 |
| `documentation` | 建议（低优先） | 文档问题应由状态/链接检查先行 | 检查 CLI + 小型“文档同步”Skill |

不建议为了“凑八个 Skill”立即建立全部目录。若某个流程能用 30 行确定性脚本完成，优先脚本；若只有一次性任务，不建立 Skill。

---

## 6. 分阶段治理与实施成本

### 6.1 第一阶段：只读盘点（本轮已完成）

- 产出：本报告、仓库结构审计报告、V2 主规划补充章节。
- 成本：已完成，无源码或文档迁移。
- 结论：当前文档体系的主要风险是入口膨胀、状态冲突和运行时/研发知识混用，不是文件总数本身。

### 6.2 第二阶段：治理方案（本轮完成，等待批准）

- 产出：七层知识模型、状态枚举、`AGENTS.md` 精简边界、Skill/CLI 分工、归档和引用规则。
- 需负责人批准：是否允许第三阶段改动入口文档和 `AGENTS.md`。
- 成本估算：入口/状态整理约 0.5–1 人日；AGENTS 精简约 0.5 人日；Model Catalog 报告索引/取代关系约 0.5–1 人日；链接/状态 CLI 约 1–2 人日。

### 6.3 第三阶段：批准后实施（尚未执行）

建议按以下小工作包推进，避免做一场“大清理”：

| 工作包 | 内容 | 前置依赖 | 验收标准 | V2.0 前必须 |
| --- | --- | --- | --- | --- |
| DOC-01 当前入口 | 重写根 README 导航，增加历史索引；不删历史正文 | 负责人批准 | 新成员 5 分钟内找到当前版本、当前限制、构建与验证入口 | 是 |
| DOC-02 状态补全 | 为 26 份无状态文档和冲突文档补统一状态行 | DOC-01 | 所有 `docs/` 文档可被 CLI 判定状态 | 是 |
| DOC-03 AGENTS 瘦身 | 精简 `toonflow/AGENTS.md`，拆出按需规则；处理 `.agent` 快照 | DOC-02 | 默认加载 ≤ 150 行；多租户任务不再强制加载 53 KB 交接稿 | 是 |
| DOC-04 模型目录归档索引 | Model Catalog 保留当前架构/证据入口，旧计划标 `superseded` | DOC-02 | 旧计划顶部有取代者/历史标识，不进入默认加载 | 是（状态）；物理迁移否 |
| DOC-05 引用/状态 CLI | 检查链接、状态、过期快照、技能引用 | 无（可并行） | 一条命令输出可复现报告；不触网、不改源码 | 建议是 |
| DOC-06 大搬迁 | `current/`、`archive/` 迁移旧报告并保留链接映射 | DOC-01–05 | 无失效链接；构建与验证不受影响 | 否，可 V2.1 |

### 6.4 不应在近期做的事

- 不删除上游多语言 README、许可证、第三方声明和产品运行时 Skill 的参考资料；
- 不把所有历史报告合并成一份“超级文档”；
- 不为每个目录创建一个 `README.md` 或 `INDEX.md`；
- 不把所有文档转成数据库或外部知识平台；
- 不在 V2.0 前迁移整个 `toonflow` 文档树；
- 不把项目级研发 Skill 的未核实发现路径写死进仓库。

---

## 7. 结论与建议

1. **治理优先级不是“删文档”，而是“降低默认加载量和消除状态歧义”。**
2. **根 `AGENTS.md` 可保留；`toonflow/AGENTS.md` 必须瘦身并把长背景降为按需材料。**
3. **Model Catalog、V1 修复、真实模型验收文档应保留证据价值，但退出默认实施入口。**
4. **运行时 Skill 是产品资产，必须和研发 Skill 分开；断链先确认运行时解析机制，再按产品缺陷处理。**
5. **eVideo 应先建设 `evideo-verify` 和 Feature Map，再决定是否创建研发 Skill；CLI 是确定性和可复现性的基础。**
6. **V2.0 前必须完成的是入口、状态、AGENTS 路由和关键断链确认；物理归档和大规模搬迁可以后移。**

---

## 8. 来源与可追溯信息

访问/核对日期：2026-12-16。未登录私有账号、未购买服务、未下载受许可限制的素材。

| 来源 | 类型 | 本报告用途 | 说明 |
| --- | --- | --- | --- |
| https://developers.openai.com/codex/concepts/customization | 官方文档入口 | Codex 定制面、AGENTS 与 Skill 概念的核对目标 | 本机官方手册抓取返回 HTTP 403/连接失败，未把未抓取内容当作已证实事实 |
| `C:\Users\love_\.codex\skills\.system\skill-creator\SKILL.md` | 本机官方 Skill 规范 | Skill 目录、frontmatter、progressive disclosure、scripts/references 边界 | 本轮完整读取，仅用于规范核对 |
| `C:\Users\love_\.codex\skills\.system\openai-docs\references\codex-self-knowledge.md` | 本机官方参考 | AGENTS、Skill、Plugin、Hook 等定制面的选择原则 | 本轮完整读取 |
| https://github.com/cursor/plugins/tree/main/pstack | 官方公开仓库 | Feature Map、Verification、Eval、CLI、Skill 方法来源 | 已在 V2 主规划外部资料清单记录；只借鉴方法，不直接引入或复制 Skill |
| https://github.com/poteto/verification-skill-example | 公开示例仓库 | 项目级验证 Skill 与 Feature Map 示例 | 仅作方法参考，未在当前仓库执行或安装 |
| https://poteto.fyi/en/interviews/ | 第三方访谈整理 | Lauren Tan 公开访谈时间线 | 非官方；具体结论以主规划引用的官方仓库/课程页交叉核对 |
| https://maven.com/p/e23d9c/how-cursor-turned-ai-agents-into-better-engineers | 课程公开页 | 验证、Feature Map、PStack、Eval 主题 | 未购买课程；只使用公开可见信息 |

---

## 附录：全量 Markdown 清单（199 份）

> 说明：
> - 日期为 Git 最近提交日期；未跟踪的 V2 主规划使用 2026-12-16。
> - “引用”是跨文档链接、完整路径或唯一文件名提及的近似计数，不是语义依赖或运行依赖。
> - “强制”中的 `研发` 只表示当前规则入口可能要求阅读；`运行时` 表示产品 Agent 可能按工作流加载。
> - “建议”是治理提案，**本轮不执行**。

### A. 根目录与 `docs/`（79 份）

| 路径 | 标题 | 用途/类型 | 修改 | 有效性 | 引用 | 强制 | 重复/冲突 | 建议 |
| --- | --- | --- | --- | --- | ---: | --- | --- | --- |
| `A_WORK_PACKAGE_ACCEPTANCE_REPORT.md` | Local Alpha A 工作包验收报告 | 旧 Alpha 验收报告 | 2026-11-24 | 历史 | 3 | — | 旧 Alpha 口径 | 归档，不作为当前架构依据 |
| `A_WORK_PACKAGE_IMPLEMENTATION_REPORT.md` | Local Alpha A 工作包实施报告 | 旧 Alpha 实施报告 | 2026-11-24 | 历史 | 1 | — | 旧 Alpha 口径 | 归档 |
| `AGENTS.md` | eVideo.Product · Windows 内测分支 | 根授权边界 | 2026-12-03 | 有效 | 16 | 研发 | 与根 README 多处边界说明重复 | 保留；作为唯一根授权入口 |
| `README.md` | eVideo · Windows 内测版 | 根入口 | 2026-12-10 | 需更新 | 40 | — | 混入 0.1.0–0.1.11 历史；与 V1 文档重复 | 重构为当前入口 + 历史索引 |
| `docs/A_BASELINE_RISKS.md` | A 工作包｜基线固化前风险与提交范围 | 旧 Alpha 风险记录 | 2026-11-24 | 历史 | 0 | — | 旧 Alpha 口径 | 归档 |
| `docs/agentDeliveryGuide.md` | eVideo Windows 内测：Agent 开发工作单 | 日常交付工作单 | 2026-12-10 | 有效 | 7 | — | 短且与根 AGENTS 有少量重复 | 保留并作为操作入口 |
| `docs/ARCHITECTURE_AND_SECURITY.md` | Local A：模块、协议、配置与信任边界 | 旧 Alpha 架构/安全说明 | 2026-11-24 | 历史 | 3 | — | 与当前 Electrobun 架构冲突 | 顶部标注历史并归档索引 |
| `docs/cameraDeskDelivery.md` | 普通项目 08「机位与白模」开发机交付 | 产品交付记录 | 2026-12-03 | 有效 | 6 | — | 开发机证据，非干净机 | 保留；补状态字段 |
| `docs/cameraDeskDesign/README.md` | 08 机位与白模 · 正式 UI 签版稿 A | 视觉设计签版 | 2026-12-03 | 有效 | 3 | — | 设计阶段与交付记录重叠 | 保留为设计证据 |
| `docs/cloudBrandAlpha.md` | eVideo 0.1.1 · 掠云 Windows x64 内测 | 0.1.1 历史候选 | 2026-11-25 | 历史 | 6 | — | 旧候选状态 | 归入历史索引 |
| `docs/competitorWalkthrough.md` | eVideo 竞品走查与候选功能清单 | 竞品/设计调研 | 2026-12-03 | 历史参考 | 6 | — | 与 V2 竞品章节重叠 | 保留为背景，V2 结论以主规划为准 |
| `docs/episodeHandoff.md` | 03 剧集交接 · 开发机走查 | 产品交付记录 | 2026-12-03 | 有效 | 4 | — | 开发机证据 | 保留 |
| `docs/EVIDEO_WINDOWS_ALPHA.md` | eVideo 0.1.0 Windows x64 内测包 | 0.1.0 历史候选 | 2026-11-25 | 历史 | 2 | — | 旧候选状态 | 归档 |
| `docs/eVideoV2ProductStrategyAndRoadmap.md` | eVideo V2.0 产品战略、现状审计与迭代路线图 | V2 主规划/提案 | 2026-12-16 | 提案 | 0 | — | 本轮新增，尚未提交 | 保留为本轮主交付；等待负责人审阅 |
| `docs/futureFeatureBacklog.md` | eVideo 下一阶段功能清单与交互设计索引 | 产品 backlog/提案 | 2026-12-03 | 提案 | 4 | — | 与 UI 迭代评估、竞品走查有重叠 | 保留；归入 V2 产品索引 |
| `docs/klingVideoOmniImplementation.md` | Kling Video Omni 4.0 与模型配置中心实施记录 | 实施/变更记录 | 2026-12-10 | 有效 | 5 | — | 与 Model Catalog 文档群重叠 | 保留为变更记录；补统一状态 |
| `docs/localManualTestProfileImplementationReport.md` | eVideo 本地验收用户资料实施报告 | 测试实现记录 | 2026-12-10 | 历史证据 | 2 | — | 测试资料不是产品默认身份 | 归档到测试证据 |
| `docs/manualSamples/README.md` | eVideo 人工验收样例｜项目与画布为主 | 合成样例说明 | 2026-12-03 | 有效 | 2 | — | 合成样例不得替代真实生成证据 | 保留；作为验证输入说明 |
| `docs/modelCatalogA1AcceptanceReport.md` | eVideo 模型配置中心重构 A1 验收报告 | 阶段验收报告 | 2026-12-10 | 历史证据 | 2 | — | A1 已结束，后续 A2/V2 文档取代 | 归档；保留为验证证据 |
| `docs/modelCatalogA2ExecutionPlan.md` | eVideo 模型配置中心重构 A2 执行计划 | 未批准执行计划 | 2026-12-10 | 待确认 | 1 | — | 状态为待批准，当前实施链已继续 | 标为未批准历史计划，不默认加载 |
| `docs/modelCatalogArchitectureAudit.md` | eVideo 模型配置中心架构审计与统一化改造评估 | 架构审计 | 2026-12-10 | 历史 | 2 | — | 与 CapabilityGap/Refactor 重复 | 合并有效结论后归档 |
| `docs/modelCatalogCapabilityGapAudit.md` | 模型配置中心现有能力盘点与功能缺口审计 | 能力审计 | 2026-12-10 | 历史 | 3 | — | 与架构审计重复 | 保留结论，归档全文 |
| `docs/modelCatalogDesktopAcceptanceGuide.md` | 模型配置中心正式桌面人工验收指南 | 验收指南 | 2026-12-10 | 取代 | 3 | — | 被 V1 构建/新机指南取代 | 顶部标注取代关系并归档 |
| `docs/modelCatalogFoundationCompletionReport.md` | 模型配置中心基础能力完善及 Kling 适配实施报告 | 完成报告 | 2026-12-10 | 历史证据 | 4 | — | 状态多次变化，后续 ACL 修复 | 归档；保留验证事实 |
| `docs/modelCatalogImplementationReview.md` | 模型配置中心阶段一实施审阅记录 | 计划审阅 | 2026-12-10 | 历史 | 3 | — | 阶段一已过时 | 归档 |
| `docs/modelCatalogLocalRefactorReport.md` | 模型配置中心本地重构阶段报告 | 阶段报告 | 2026-12-10 | 历史证据 | 1 | — | 与完成报告重复 | 归档 |
| `docs/modelCatalogRefactorPlan.md` | 模型配置中心重构工程实施方案 | 长实施方案 | 2026-12-10 | 取代 | 3 | — | 与后续 A1/A2/审计重复 | 标 `superseded`，不默认加载 |
| `docs/modelCatalogSecurityValidationPlan.md` | 模型配置中心 DPAPI 与 Windows ACL 轻量验证计划 | 安全验证计划 | 2026-12-10 | 历史 | 4 | — | 已被验证报告和安全修复取代 | 归档 |
| `docs/modelCatalogSecurityValidationReport.md` | 模型配置中心 DPAPI + Windows ACL 轻量验证报告 | 安全验证报告 | 2026-12-10 | 历史 | 4 | — | 失败/阻断结论已被后续修复推进 | 归档；保留失败证据 |
| `docs/modelCatalogWindowsAclP0AcceptancePreparationReport.md` | Windows ACL P0 验收准备报告 | 验收准备 | 2026-12-10 | 历史 | 2 | — | 后续 P0 收尾/构建已产生 | 归档 |
| `docs/modelCatalogWindowsAclP0ClosurePlan.md` | Windows ACL P0 收尾最小修正与验收执行计划 | 安全修复计划 | 2026-12-10 | 历史 | 1 | — | 已被后续构建/验收推进 | 归档并补取代关系 |
| `docs/modelCatalogWindowsAclRemediationPlan.md` | Windows 数据目录与 ACL 最小安全修复实施方案 | 安全实施方案 | 2026-12-10 | 历史 | 3 | — | 与 P0 收尾计划重复 | 归档 |
| `docs/modelCatalogWindowsAclUninstallerHelperPlan.md` | 模型配置中心独立卸载 Helper 最小实施计划（已取消） | 已取消计划 | 2026-12-10 | 取代 | 1 | — | 标题与状态已明确取消 | 保留但标禁止据此实施 |
| `docs/modelProviderDesign.md` | 模型与供应商设置：Windows 内测设计评审 | 旧设计评审 | 2026-12-10 | 历史 | 4 | — | 已被 Model Catalog V2/Kling 记录更新 | 合并有效边界后归档 |
| `docs/productFlowAudit.md` | eVideo Windows 内测 · 业务流程与体验审查 | 产品流程审计 | 2026-12-03 | 有效 | 5 | — | 与 UI 迭代评估部分重叠 | 保留；作为 V2 UI 基线输入 |
| `docs/productManualValidationGuide.md` | eVideo 正式产品人工验证手册 | 人工验证手册 | 2026-12-10 | 历史/需核对 | 0 | — | 含大量旧阻断状态，已被 V1 指南部分取代 | 提取仍有效步骤后归档 |
| `docs/productManualValidationIssueLog.md` | eVideo 正式产品人工验证问题日志 | 问题日志 | 2026-12-10 | 历史/需核对 | 2 | — | 状态与最终修复链不一致 | 先提取未关闭问题再归档 |
| `docs/realChatAcceptance01R1Report.md` | REAL-CHAT-ACCEPTANCE-01-R1 参数收敛与授权准备报告 | 真实链路验收准备 | 2026-12-10 | 历史 | 1 | — | 与 01 原报告重叠 | 归档 |
| `docs/realChatAcceptance01Report.md` | REAL-CHAT-ACCEPTANCE-01 准备报告 | 验收准备 | 2026-12-10 | 历史 | 1 | — | 与 R1/02 重叠 | 归档 |
| `docs/realChatAcceptance02Report.md` | REAL-CHAT-ACCEPTANCE-02 完整生产 Chat 真实业务链路验收报告 | 真实链路验收 | 2026-12-10 | 历史证据 | 4 | — | 证据有效，非当前规则 | 保留在验收证据索引 |
| `docs/realComicAcceptance01Manual.md` | REAL-COMIC-ACCEPTANCE-01 人工验收操作指南 | 人工指南 | 2026-12-10 | 待确认 | 1 | — | 尚未形成逐项签收闭环 | 保留；补“未完成项”摘要 |
| `docs/realModelAcceptance05ImplementationAndLiveTestReport.md` | 真实模型验收 05 实施与受控调用报告 | 实施/调用报告 | 2026-12-10 | 历史 | 0 | — | 状态为安全门禁待定 | 归档；与 05 其他报告统一索引 |
| `docs/realModelAcceptance05P0RemediationReport.md` | Acceptance-05 P0 修复与正式用户复验报告 | P0 修复报告 | 2026-12-10 | 历史 | 0 | — | 合成验证与真实调用边界需区分 | 归档；补证据类型 |
| `docs/realModelAcceptance05SecurityGateSupplementReport.md` | Acceptance-05 安全门禁补充报告 | 安全门禁报告 | 2026-12-10 | 待确认 | 0 | — | 与前两份 05 报告状态冲突 | 统一当前结论后归档 |
| `docs/realModelChatSelectorAudit.md` | 对话框模型选择器数据链路审计 | 审计报告 | 2026-12-10 | 历史证据 | 2 | — | 已被 V2 模型目录/Agent 规划覆盖 | 归档 |
| `docs/realModelProjectChatEndToEndAudit.md` | 项目对话全链路审计 | 审计报告 | 2026-12-10 | 历史证据 | 2 | — | 与实现报告重叠 | 保留为 Agent 证据 |
| `docs/realModelProjectChatImplementationReport.md` | 项目对话全链路与 V2 Chat 运行态实施报告 | 实施报告 | 2026-12-10 | 历史 | 0 | — | 仅代表当时准备状态 | 归档 |
| `docs/releases/v1.0.0-build-report.md` | eVideo V1.0.0 Windows x64 构建报告 | 发布构建记录 | 2026-12-10 | 有效 | 3 | — | 多个后续构建报告并存 | 保留在 releases 索引 |
| `docs/releases/v1.0.0-freeze-audit.md` | eVideo V1.0.0 版本冻结审计 | 发布冻结审计 | 2026-12-10 | 有效 | 3 | — | 历史验收缺口已明确 | 保留 |
| `docs/releases/v1.0.0-machine-acceptance.md` | eVideo V1.0.0 第二台 Windows 机器验收单 | 机器验收 | 2026-12-10 | 有效 | 3 | — | 与后续 D2 指南范围相接 | 保留 |
| `docs/releases/v1.0.0-release-notes.md` | eVideo V1.0.0 发行说明 | 发布说明 | 2026-12-10 | 有效 | 3 | — | 发布状态需与最新包核对 | 保留；同步最终门禁状态 |
| `docs/reviewFlowExpansion.md` | 开发机评审版 C · 从四页样板推广 | UI 开发机评审记录 | 2026-12-03 | 历史 | 4 | — | 已被后续交付覆盖 | 归档 |
| `docs/reviewFlowSample.md` | 评审模式 · 四页样板 A | UI 样例记录 | 2026-12-03 | 历史 | 2 | — | 开发机时间点明确 | 归档 |
| `docs/shotDeskDelivery.md` | 普通项目镜头工作台 · 2026-11-30 开发机交付 | 产品交付记录 | 2026-12-03 | 有效 | 8 | — | 开发机，不是安装包验收 | 保留 |
| `docs/shotDeskDesign/README.md` | 镜头工作台 · 视觉签版稿 A | 视觉设计签版 | 2026-12-03 | 有效 | 3 | — | 设计与交付记录相邻 | 保留 |
| `docs/shotOwnership.md` | 06 主体引用、07 版本归属 · 开发机交付 | 产品交付记录 | 2026-12-03 | 有效 | 4 | — | 开发机证据 | 保留 |
| `docs/studioCandidate.md` | eVideo 0.1.2 · Windows x64 内测候选 | 历史候选 | 2026-12-03 | 历史 | 6 | — | 旧版本 | 归档 |
| `docs/TECHNICAL_CHOICE_A.md` | A 阶段技术选择（可逆细化） | 旧 Alpha 技术决策 | 2026-11-24 | 历史 | 1 | — | 与当前架构无关 | 归档 |
| `docs/TOONFLOW_WINDOWS_BASELINE.md` | Windows 内测基线来源 | 上游来源/基线 | 2026-11-25 | 有效 | 5 | — | 记录历史基线，非最新工具链全集 | 保留并标“来源基线” |
| `docs/uiIterationPlan.md` | eVideo Windows 内测：UI 与功能迭代评估 | UI 迭代评估 | 2026-12-03 | 有效 | 9 | — | 与产品流程/backlog 有交叉 | 保留为 UI 任务入口 |
| `docs/v1.0.0ABRegressionFixReport.md` | V1.0.0 A/B 改造回归问题定位与修复报告 | 修复报告 | 2026-12-16 | 历史证据 | 3 | — | 阶段已完成，非当前规则 | 归入 V1 发布证据 |
| `docs/v1.0.0AStageSupplementalAcceptance.md` | V1.0.0 A 阶段补充验收与异常产物盘点 | 补充验收 | 2026-12-16 | 历史 | 4 | — | 对应历史 HEAD，当前基线不同 | 归档并标适用 commit |
| `docs/v1.0.0BStageCherryFontImplementation.md` | V1.0.0 B 阶段 Cherry Markdown 字体资源修复报告 | 阶段实现报告 | 2026-12-16 | 历史 | 3 | — | 状态为待负责人验收 | 归档 |
| `docs/v1.0.0ConsistencyRemediationPlan.md` | V1.0.0 一致性问题统一修复计划 | 修复计划 | 2026-12-16 | 取代/需核对 | 3 | — | 与 V1 最终构建链状态冲突；含旧默认用户假设 | 标历史；禁止据此直接实施 |
| `docs/v1.0.0D1DesktopBuildReport.md` | V1.0.0 D1 桌面验证构建与归档验证报告 | 构建证据 | 2026-12-16 | 历史证据 | 4 | — | 明确未运行/安装 | 保留为构建证据 |
| `docs/v1.0.0D2NewMachineAcceptanceGuide.md` | V1.0.0 D2 新电脑首次运行验收指南 | 新机验收指南 | 2026-12-16 | 有效/待执行 | 3 | — | 是执行指南，不是验收结果 | 保留至 D2 记录完成 |
| `docs/v1.0.0ModelCatalogAclFixBuildReport.md` | V1.0.0 Model Catalog ACL 修复与离线包重建报告 | 构建证据 | 2026-12-16 | 有效 | 3 | — | 明确未运行/安装新包 | 保留为当前包证据，待机器验证 |
| `docs/v1.0.0SetupPackageBuildReport.md` | V1.0.0 NSIS 离线内测安装包构建报告 | 构建证据 | 2026-12-16 | 取代 | 1 | — | 旧包已被后续修复包取代 | 标明被取代 |
| `docs/v1.0.0SetupPackageReadinessAudit.md` | V1.0.0 正式 Windows 安装包交付准备审查 | readiness 审计 | 2026-12-16 | 历史 | 1 | — | 记录旧包缺口 | 保留在发布证据 |
| `docs/v1.0.0VisualConsistencyAudit.md` | V1.0.0 开发环境与正式安装包视觉一致性专项审计 | 视觉审计 | 2026-12-16 | 历史证据 | 5 | — | 多项未确认/已确认混排 | 保留；提取未关闭项 |
| `docs/windowsBuildRecoveryAndKlingPreflight.md` | Windows x64 构建恢复与 Kling 首次真实测试前置检查 | 构建/预检记录 | 2026-12-10 | 历史 | 4 | — | 阶段记录 | 归档 |
| `docs/windowsCandidate013.md` | eVideo 0.1.3 · Windows x64 候选核验（暂缓交付） | 历史候选 | 2026-12-03 | 历史 | 6 | — | 旧版本 | 归档 |
| `docs/windowsCandidateInstall.md` | eVideo 0.1.3 · Windows x64 安装测试单（待授权测试机） | 历史安装单 | 2026-12-03 | 历史 | 2 | — | 旧版本 | 归档 |
| `docs/windowsEnvironment.md` | eVideo Windows x64：新机环境包与修复顺序 | 环境操作指南 | 2026-12-07 | 有效 | 6 | — | 环境材料与安装器边界需保持 | 保留为操作参考 |
| `docs/windowsEnvironmentAudit.md` | 新机环境排查记录 · 0.1.4 Windows x64（暂缓试装） | 历史排查记录 | 2026-12-03 | 历史 | 4 | — | 旧版本 | 归档 |
| `docs/windowsInstallerBeta.md` | eVideo Windows 内测：在线/离线双包与一键打包 | 内测安装器说明 | 2026-12-10 | 取代/需更新 | 4 | — | 以 0.1.11 为主，早于 V1.0.0 | 标历史或改写为当前打包入口 |
| `docs/windowsManual015.md` | eVideo 0.1.5 · Windows x64 人工验收操作手册 | 历史人工手册 | 2026-12-03 | 历史 | 2 | — | 旧候选 | 归档 |
| `docs/windowsManual016.md` | eVideo 0.1.6 Windows x64 人工验证候选 | 历史人工手册 | 2026-12-03 | 历史 | 2 | — | 旧候选 | 归档 |
| `docs/workbenchClickAudit.md` | Windows 内测：基础点击走查与待评估清单 | 走查记录 | 2026-12-03 | 历史 | 2 | — | 已被后续 UI 交付覆盖 | 归档 |

### B. `toonflow/` 根文档、规则、应用与产品附记（42 份）

| 路径 | 标题 | 用途/类型 | 修改 | 有效性 | 引用 | 强制 | 重复/冲突 | 建议 |
| --- | --- | --- | --- | --- | ---: | --- | --- | --- |
| `toonflow/.agent/apiRouterMap.md` | 当前 API Router 图谱 | 路由架构快照 | 2026-11-25 | 需更新 | 1 | — | 写 216 API，当前 223 挂载 | 改为生成快照并标明源命令 |
| `toonflow/.agent/apiRouterRoutes.md` | 当前 API 路由清单 | 路由清单快照 | 2026-11-25 | 需更新 | 2 | — | 源码快照 2026-11-05，已落后 | 自动生成；过期时禁止人工引用 |
| `toonflow/.agent/multiTenant.md` | 多租户开发规范 | 长期工程约束 | 2026-11-25 | 需精简 | 2 | 研发 | 44 KB，长规则与背景混排 | 保留稳定约束，拆出实现细节 |
| `toonflow/.agent/multiTenantContext.md` | 多租户需求共识与交接说明 | 交接/背景快照 | 2026-11-25 | 需降级 | 3 | 研发 | 53 KB 交接稿被 AGENTS 强制加载 | 改为按需参考，不再强制默认阅读 |
| `toonflow/.agent/multiTenantCoverage.md` | 多租户功能接入清单 | 覆盖审计快照 | 2026-11-25 | 需更新 | 1 | — | 2026-11-05 口径，容易过期 | 生成或定期复核，不作为强制规则 |
| `toonflow/AGENTS.md` | 开发规范说明 | 上游工程规则入口 | 2026-11-25 | 需精简 | 14 | 研发 | 22 KB；规则、方法论、长示例混合 | 保留短约束和任务路由，长内容按需 |
| `toonflow/apps/mobile/readme.md` | Toonflow Android | 上游移动端说明 | 2026-11-25 | 上游/非发布 | 0 | — | 不属于 Windows 发布面 | 保留，不作为当前项目背景 |
| `toonflow/apps/mobile/thirdParty.md` | Android 验证包第三方说明 | 上游许可证说明 | 2026-11-25 | 上游/法务 | 1 | — | 许可证义务必须保留 | 保留 |
| `toonflow/apps/updateServer/readme.md` | 更新服务器 | 上游更新服务说明 | 2026-11-25 | 上游/非发布 | 0 | — | 当前内测禁用自动更新 | 保留，不进入默认加载 |
| `toonflow/apps/web/src/components/updateBox.md` | （无一级标题）更新组件说明 | 上游组件说明 | 2026-11-25 | 上游/待核对 | 0 | — | 是否仍与当前组件一致未确认 | 随源码复核，不先删 |
| `toonflow/CODE_OF_CONDUCT.md` | Code of Conduct · 行为准则 | 上游社区规则 | 2026-11-25 | 上游 | 1 | — | 保留来源义务 | 保留 |
| `toonflow/compat/ohos/bunLicense.md` | （无一级标题）Bun 许可证 | 第三方许可证 | 2026-11-25 | 上游/法务 | 0 | — | 打包脚本会复制到安装包 | 必须保留 |
| `toonflow/compat/ohos/readme.md` | Toonflow OHOS | 上游兼容平台说明 | 2026-11-25 | 上游/非发布 | 0 | — | 不属于 Windows 发布面 | 保留 |
| `toonflow/CONTRIBUTING.md` | Contributing · 贡献指南 | 上游贡献指南 | 2026-12-10 | 上游 | 3 | — | 与 eVideo Windows 分支规则有差异 | 保留；eVideo 例外以根 AGENTS 为准 |
| `toonflow/docs/development.md` | 开发与扩展指南 | 上游开发手册 | 2026-12-10 | 上游/有效 | 3 | — | 32 KB，按任务读取 | 保留；作为插件/节点开发参考 |
| `toonflow/docs/imageAcceptance01ReadinessReport.md` | eVideo 图片生成与画布交互验收准备报告 | 产品验收准备 | 2026-12-10 | 历史证据 | 0 | — | 阶段性准备，不代表最终验收 | 归档到验收证据 |
| `toonflow/docs/imageVideoCanvasCapabilityAudit.md` | eVideo 图片、视频与画布能力审查及验收评估 | 产品能力审计 | 2026-12-10 | 历史证据 | 1 | — | 与 V2 主线审计有重叠 | 保留为 V1/V2 过渡证据 |
| `toonflow/docs/readme.md` | Toonflow 文档目录 | 上游文档导航 | 2026-11-25 | 上游 | 0 | — | 只覆盖上游，不含 eVideo 文档治理 | 保留；不替代 eVideo 总索引 |
| `toonflow/docs/readme/readmeAr.md` | Build bundled nodes...（阿拉伯语） | 上游多语言 README | 2026-11-25 | 上游 | 21 | — | 多语言/发布材料，不应清理 | 保留；不进入研发默认加载 |
| `toonflow/docs/readme/readmeBn.md` | Build bundled nodes...（孟加拉语） | 上游多语言 README | 2026-11-25 | 上游 | 21 | — | 多语言/发布材料 | 保留 |
| `toonflow/docs/readme/readmeEn.md` | Build bundled nodes...（英语） | 上游英文 README | 2026-11-25 | 上游 | 21 | — | 与 `toonflow/README.md` 内容同源 | 保留 |
| `toonflow/docs/readme/readmeFa.md` | Build bundled nodes...（波斯语） | 上游多语言 README | 2026-11-25 | 上游 | 21 | — | 多语言/发布材料 | 保留 |
| `toonflow/docs/readme/readmeFil.md` | Build bundled nodes...（菲律宾语） | 上游多语言 README | 2026-11-25 | 上游 | 21 | — | 多语言/发布材料 | 保留 |
| `toonflow/docs/readme/readmeHi.md` | Build bundled nodes...（印地语） | 上游多语言 README | 2026-11-25 | 上游 | 21 | — | 多语言/发布材料 | 保留 |
| `toonflow/docs/readme/readmeId.md` | Build bundled nodes...（印尼语） | 上游多语言 README | 2026-11-25 | 上游 | 21 | — | 多语言/发布材料 | 保留 |
| `toonflow/docs/readme/readmeJa.md` | 組み込みノード、ツール、Web、Server をビルド | 上游多语言 README | 2026-11-25 | 上游 | 21 | — | 多语言/发布材料 | 保留 |
| `toonflow/docs/readme/readmeKo.md` | Build bundled nodes...（韩语） | 上游多语言 README | 2026-11-25 | 上游 | 21 | — | 多语言/发布材料 | 保留 |
| `toonflow/docs/readme/readmeMr.md` | Build bundled nodes...（马拉地语） | 上游多语言 README | 2026-11-25 | 上游 | 21 | — | 多语言/发布材料 | 保留 |
| `toonflow/docs/readme/readmeMs.md` | Build bundled nodes...（马来语） | 上游多语言 README | 2026-11-25 | 上游 | 21 | — | 多语言/发布材料 | 保留 |
| `toonflow/docs/readme/readmePa.md` | Build bundled nodes...（旁遮普语） | 上游多语言 README | 2026-11-25 | 上游 | 21 | — | 多语言/发布材料 | 保留 |
| `toonflow/docs/readme/readmeRu.md` | Сборка встроенных узлов... | 上游多语言 README | 2026-11-25 | 上游 | 21 | — | 多语言/发布材料 | 保留 |
| `toonflow/docs/readme/readmeTa.md` | Build bundled nodes...（泰米尔语） | 上游多语言 README | 2026-11-25 | 上游 | 21 | — | 多语言/发布材料 | 保留 |
| `toonflow/docs/readme/readmeTe.md` | Build bundled nodes...（泰卢固语） | 上游多语言 README | 2026-11-25 | 上游 | 21 | — | 多语言/发布材料 | 保留 |
| `toonflow/docs/readme/readmeTh.md` | บิลด์โหนด เครื่องมือ Web และ Server... | 上游多语言 README | 2026-11-25 | 上游 | 21 | — | 多语言/发布材料 | 保留 |
| `toonflow/docs/readme/readmeTr.md` | Build bundled nodes...（土耳其语） | 上游多语言 README | 2026-11-25 | 上游 | 21 | — | 多语言/发布材料 | 保留 |
| `toonflow/docs/readme/readmeUr.md` | Build bundled nodes...（乌尔都语） | 上游多语言 README | 2026-11-25 | 上游 | 21 | — | 多语言/发布材料 | 保留 |
| `toonflow/docs/readme/readmeVi.md` | Build các nút, công cụ, Web và Server... | 上游多语言 README | 2026-11-25 | 上游 | 21 | — | 多语言/发布材料 | 保留 |
| `toonflow/docs/readme/readmeZhTw.md` | 建置內建節點、工具、Web 與 Server | 上游繁体中文 README | 2026-11-25 | 上游 | 21 | — | 多语言/发布材料 | 保留 |
| `toonflow/docs/realMediaAcceptance01Report.md` | REAL-MEDIA-ACCEPTANCE-01 图片与视频受控验收报告 | 产品验收证据 | 2026-12-10 | 历史证据 | 3 | — | 与后续真实模型验收重叠 | 保留在验收索引 |
| `toonflow/docs/realVideoAcceptance01Report.md` | REAL-VIDEO-ACCEPTANCE-01 真实视频验收报告 | 产品验收证据 | 2026-12-10 | 历史证据 | 4 | — | 只代表当时任务/供应商路径 | 保留 |
| `toonflow/docs/windowsV100ManualValidation.md` | Windows V1.0.0 打包与人工验证交接单 | Windows 发布交接 | 2026-12-10 | 取代 | 1 | — | 与 `docs/releases`、D2 重叠 | 标为历史交接，指向当前发布入口 |
| `toonflow/README.md` | 构建内置节点、工具、Web 与 Server | 上游主 README | 2026-11-25 | 上游 | 0 | — | 不是 eVideo 当前产品入口 | 保留；根 README 负责 eVideo 导航 |

### C. `toonflow/packages/` 组件与知识参考（不含运行时 `SKILL.md`，42 份）

| 路径 | 标题 | 用途/类型 | 修改 | 有效性 | 引用 | 强制 | 重复/冲突 | 建议 |
| --- | --- | --- | --- | --- | ---: | --- | --- | --- |
| `toonflow/packages/asr/readme.md` | @toonflow/asr | ASR 包说明 | 2026-11-25 | 上游/有效 | 0 | — | 与代码同放在包内 | 保留，随包维护 |
| `toonflow/packages/ext/canvasNode/readme.md` | 画布节点文档 | 扩展说明 | 2026-11-25 | 上游/有效 | 0 | — | 文档很短 | 保留 |
| `toonflow/packages/ext/image/readme.md` | 图片预览 | 扩展说明 | 2026-11-25 | 上游/有效 | 0 | — | 文档很短 | 保留 |
| `toonflow/packages/ext/md/readme.md` | Markdown 文档扩展 | 扩展说明 | 2026-11-25 | 上游/有效 | 0 | — | 与编辑器实现同包 | 保留 |
| `toonflow/packages/ext/media/readme.md` | 音视频预览 | 扩展说明 | 2026-11-25 | 上游/有效 | 0 | — | 文档很短 | 保留 |
| `toonflow/packages/ext/txt/readme.md` | 文本编辑器 | 扩展说明 | 2026-11-25 | 上游/有效 | 0 | — | 文档很短 | 保留 |
| `toonflow/packages/extScaffold/readme.md` | 文档扩展脚手架 | 扩展开发手册 | 2026-11-25 | 上游/有效 | 0 | — | 12.6 KB，按需读取 | 保留；作为脚手架入口 |
| `toonflow/packages/file/readme.md` | 文件基础能力 | 统一文件入口说明 | 2026-11-25 | 上游/有效 | 0 | — | 与 AGENTS 文件规则互为补充 | 保留；AGENTS 保留硬约束 |
| `toonflow/packages/i18n/readme.md` | Toonflow 多语言 | i18n 包说明 | 2026-11-25 | 上游/有效 | 0 | — | 与回归记录相邻 | 保留 |
| `toonflow/packages/i18n/regression.md` | 多语言回归记录 | 回归证据 | 2026-11-25 | 上游/历史证据 | 2 | — | 记录特定回归轮次 | 保留为包内证据 |
| `toonflow/packages/mcp/README.md` | @toonflow/mcp | MCP 包说明 | 2026-11-25 | 上游/有效 | 0 | — | 与 MCP Skill 概念不同 | 保留；说明 MCP 协议边界 |
| `toonflow/packages/nodes/audioGenerationNode/readme.md` | 音频生成节点 | 节点说明 | 2026-11-25 | 上游/有效 | 0 | — | 包内文档 | 保留 |
| `toonflow/packages/nodes/audioNode/readme.md` | 音频节点 | 节点说明 | 2026-11-25 | 上游/有效 | 0 | — | 包内文档 | 保留 |
| `toonflow/packages/nodes/director3dNode/readme.md` | 3D 导演台 | 节点说明 | 2026-11-25 | 上游/有效 | 0 | — | 包内文档 | 保留 |
| `toonflow/packages/nodes/frameAnalysisNode/readme.md` | 逐帧拉片 | 节点说明 | 2026-11-25 | 上游/有效 | 0 | — | 包内文档 | 保留 |
| `toonflow/packages/nodes/imageGenerationNode/readme.md` | 图片生成节点 | 节点说明 | 2026-11-25 | 上游/有效 | 0 | — | 包内文档 | 保留 |
| `toonflow/packages/nodes/imageNode/readme.md` | 图片节点 | 节点说明 | 2026-11-25 | 上游/有效 | 0 | — | 包内文档 | 保留 |
| `toonflow/packages/nodes/textNode/readme.md` | 文本节点 | 节点说明 | 2026-11-25 | 上游/有效 | 0 | — | 包内文档 | 保留 |
| `toonflow/packages/nodes/trumanMap/readme.md` | 白模预演 TrumanMap | 节点说明 | 2026-11-25 | 上游/有效 | 0 | — | 1216 个跟踪文件对应的大模块 | 保留；V2 控制其默认构建范围 |
| `toonflow/packages/nodes/videoGenerationNode/readme.md` | 视频生成节点 | 节点说明 | 2026-11-25 | 上游/有效 | 0 | — | 包内文档 | 保留 |
| `toonflow/packages/nodes/videoNode/readme.md` | 视频节点 | 节点说明 | 2026-11-25 | 上游/有效 | 0 | — | 包内文档 | 保留 |
| `toonflow/packages/nodeScaffold/readme.md` | 节点脚手架 | 长节点开发手册 | 2026-11-25 | 上游/有效 | 0 | — | 48.8 KB，偏大 | 保留；按章节/任务加载，必要时拆 references |
| `toonflow/packages/pluginServer/readme.md` | 插件服务 | 插件服务说明 | 2026-11-25 | 上游/有效 | 0 | — | 包内技术文档 | 保留 |
| `toonflow/packages/startup/assets/build.md` | ThorVG Windows x64 运行库 | 构建技术备注 | 2026-11-25 | 上游/有效 | 0 | — | 面向启动材料 | 保留 |
| `toonflow/packages/teams/storyboardTeam/knowledge/continuity.md` | 连续性核对 | 团队运行时知识 | 2026-11-25 | 上游/待确认 | 2 | — | 当前桌面打包暂不包含团队 | 保留；标未发布范围 |
| `toonflow/packages/teams/storyboardTeam/members/director.md` | 导演 | 团队角色定义 | 2026-11-25 | 上游/待确认 | 1 | — | 当前桌面打包暂不包含团队 | 保留 |
| `toonflow/packages/teams/storyboardTeam/members/reviewer.md` | 分镜审阅 | 团队角色定义 | 2026-11-25 | 上游/待确认 | 0 | — | 当前桌面打包暂不包含团队 | 保留 |
| `toonflow/packages/teams/storyboardTeam/members/writer.md` | 分镜编写 | 团队角色定义 | 2026-11-25 | 上游/待确认 | 1 | — | 当前桌面打包暂不包含团队 | 保留 |
| `toonflow/packages/teams/storyboardTeam/readme.md` | 分镜创作团队 | 团队说明 | 2026-11-25 | 上游/待确认 | 0 | — | 当前桌面打包暂不包含团队 | 保留；注明打包状态 |
| `toonflow/packages/teamScaffold/readme.md` | Team Scaffold | 团队脚手架说明 | 2026-11-25 | 上游/有效 | 0 | — | 当前团队暂不发布 | 保留 |
| `toonflow/packages/tools/askUser/readme.md` | 提问器 | 工具说明 | 2026-11-25 | 上游/有效 | 0 | — | 与运行工具实现同包 | 保留 |
| `toonflow/packages/tools/assetOperator/readme.md` | 全局资产管理 | 工具说明 | 2026-11-25 | 上游/有效 | 0 | — | 与运行工具实现同包 | 保留 |
| `toonflow/packages/tools/browser/readme.md` | 浏览器 | 工具说明 | 2026-11-25 | 上游/有效 | 0 | — | 与运行工具实现同包 | 保留 |
| `toonflow/packages/tools/canvas/readme.md` | 画布操作 | 工具说明 | 2026-11-25 | 上游/有效 | 0 | — | 与画布 Skill 有交叉 | 保留；以工具 schema 为准 |
| `toonflow/packages/tools/ffmpeg/readme.md` | FFmpeg 媒体处理 | 工具说明 | 2026-11-25 | 上游/有效 | 0 | — | 与 ffmpeg 包/运行时交叉 | 保留 |
| `toonflow/packages/tools/pluginDeveloper/readme.md` | 插件开发工具 | 工具说明 | 2026-11-25 | 上游/有效 | 0 | — | 与插件开发指南交叉 | 保留 |
| `toonflow/packages/tools/skillOperator/readme.md` | Skill 操作器 | 工具说明 | 2026-11-25 | 上游/有效 | 0 | — | 与运行时 Skills 相邻 | 保留 |
| `toonflow/packages/tools/trumanMap/readme.md` | 白模预演 TrumanMap | 工具说明 | 2026-11-25 | 上游/有效 | 0 | — | 节点工具说明 | 保留 |
| `toonflow/packages/tools/webFetch/readme.md` | 读取网页 | 工具说明 | 2026-11-25 | 上游/有效 | 0 | — | 与联网边界有关，默认非启用 | 保留 |
| `toonflow/packages/tools/webSearch/readme.md` | 联网搜索 | 工具说明 | 2026-11-25 | 上游/有效 | 0 | — | 与联网边界有关，默认非启用 | 保留 |
| `toonflow/packages/tools/workspace/readme.md` | 工作区文件 | 工具说明 | 2026-11-25 | 上游/有效 | 0 | — | 与文件统一入口相关 | 保留 |
| `toonflow/packages/toolScaffold/readme.md` | 工具插件 | 工具开发手册 | 2026-11-25 | 上游/有效 | 0 | — | 14.6 KB，按需读取 | 保留 |

### D. 产品运行时 Skill 与参考知识（36 份）

| 路径 | 标题 | 用途/类型 | 修改 | 有效性 | 引用 | 强制 | 重复/冲突 | 建议 |
| --- | --- | --- | --- | --- | ---: | --- | --- | --- |
| `toonflow/packages/mcp/skills/toonflow/SKILL.md` | Toonflow | MCP 运行时 Skill | 2026-11-25 | 有效 | 0 | 运行时 | 对外 MCP 能力说明 | 保留；使用产品级 Skill 校验 |
| `toonflow/packages/skills/canvas/SKILL.md` | 画布操作手册 | 运行时 Skill | 2026-11-25 | 有效/需修复 | 0 | 运行时 | 2 处外部相对链接在仓库中缺失 | 确认安装后解析；否则作为缺陷修复 |
| `toonflow/packages/skills/canvas/references/videoProduction.md` | 视频制作的画布转换 | 运行时参考 | 2026-11-25 | 有效/需修复 | 3 | 运行时 | 4 处 `script/references` 链接在仓库中缺失 | 与 canvas Skill 一并验证打包后路径 |
| `toonflow/packages/skills/v118workflow/SKILL.md` | v1.1.8 分集制作流程 | 兼容工作流 Skill | 2026-11-25 | 有效/待确认 | 0 | 运行时 | 与 workflow 共享大量创作知识，支持范围未文档化 | 明确旧版兼容矩阵，再决定保留/降级 |
| `toonflow/packages/skills/v118workflow/references/adaptationStrategy.md` | 改编策略 | 运行时知识 | 2026-11-25 | 有效/待确认 | 2 | 运行时 | 与 workflow 的 screenAdaptation 主题重叠 | 保留；列重叠清单后再合并 |
| `toonflow/packages/skills/v118workflow/references/baseAssets.md` | 基础资产清单 | 运行时知识 | 2026-11-25 | 有效/待确认 | 3 | 运行时 | 与 workflow assets 重叠 | 保留 |
| `toonflow/packages/skills/v118workflow/references/canvasOperations.md` | 画布执行 | 运行时操作 | 2026-11-25 | 有效/待确认 | 18 | 运行时 | 被多个知识文件引用；与 canvas 工具说明有交叉 | 保留；检查与当前工具 schema 一致 |
| `toonflow/packages/skills/v118workflow/references/deriveAssets.md` | 衍生资产分析 | 运行时知识 | 2026-11-25 | 有效/待确认 | 2 | 运行时 | 与 workflow 资产管理主题重叠 | 保留 |
| `toonflow/packages/skills/v118workflow/references/directorPlan.md` | 单集导演规划 | 运行时流程 | 2026-11-25 | 有效/待确认 | 1 | 运行时 | 与 workflow 方法层重叠 | 保留；由兼容矩阵决定时效 |
| `toonflow/packages/skills/v118workflow/references/episodeScript.md` | 逐集剧本 | 运行时流程 | 2026-11-25 | 有效/待确认 | 2 | 运行时 | 与 workflow 剧本方法重叠 | 保留 |
| `toonflow/packages/skills/v118workflow/references/generateAssets.md` | 资产提示词与图片生成 | 运行时流程 | 2026-11-25 | 有效/待确认 | 3 | 运行时 | 与 workflow 生成规则重叠 | 保留 |
| `toonflow/packages/skills/v118workflow/references/knowledge/assetDesign.md` | 资产设计、变体与提示词方法 | 运行时知识 | 2026-11-25 | 有效/待确认 | 7 | 运行时 | 21.9 KB，与 workflow 知识域重叠 | 先建复用关系，不直接合并 |
| `toonflow/packages/skills/v118workflow/references/knowledge/imagePromptCraft.md` | 分镜图提示词与首帧知识 | 运行时知识 | 2026-11-25 | 有效/待确认 | 4 | 运行时 | 与视频/画布规范交叉引用 | 保留 |
| `toonflow/packages/skills/v118workflow/references/knowledge/narrativeGenres.md` | 十二类叙事与视听方法 | 运行时知识 | 2026-11-25 | 有效/待确认 | 10 | 运行时 | 29.2 KB，被多处引用 | 保留；按需加载 |
| `toonflow/packages/skills/v118workflow/references/knowledge/scriptCraft.md` | 编剧与改编方法 | 运行时知识 | 2026-11-25 | 有效/待确认 | 6 | 运行时 | 与 workflow 剧本方法重叠 | 保留 |
| `toonflow/packages/skills/v118workflow/references/knowledge/shotCraft.md` | 镜头设计、表演与审阅知识 | 运行时知识 | 2026-11-25 | 有效/待确认 | 8 | 运行时 | 与 workflow 镜头方法重叠 | 保留 |
| `toonflow/packages/skills/v118workflow/references/knowledge/videoPromptCraft.md` | 视频模式、模型模板与声音知识 | 运行时知识 | 2026-11-25 | 有效/待确认 | 5 | 运行时 | 与 workflow Seedance 规则相关 | 保留；检查模型路由时效 |
| `toonflow/packages/skills/v118workflow/references/knowledge/visualStyles.md` | 十一种画风与视觉规则 | 运行时知识 | 2026-11-25 | 有效/待确认 | 15 | 运行时 | 25.4 KB，被多处引用 | 保留 |
| `toonflow/packages/skills/v118workflow/references/projectSetup.md` | 项目初始化与归档 | 运行时流程 | 2026-11-25 | 有效/待确认 | 1 | 运行时 | 与项目格式文档相关 | 保留；与 V2 项目契约核对 |
| `toonflow/packages/skills/v118workflow/references/sourceEvents.md` | 原文与章节事件 | 运行时流程 | 2026-11-25 | 有效/待确认 | 2 | 运行时 | 项目数据格式说明 | 保留 |
| `toonflow/packages/skills/v118workflow/references/sourceMap.md` | 旧版来源与当前迁移 | 运行时迁移说明 | 2026-11-25 | 有效/待确认 | 8 | 运行时 | 明确旧版来源迁移，需核对当前项目格式 | 保留并周期校验 |
| `toonflow/packages/skills/v118workflow/references/storyboardImages.md` | 分镜图片生成与验收 | 运行时流程 | 2026-11-25 | 有效/待确认 | 2 | 运行时 | 与 workflow assets/控制关卡重叠 | 保留 |
| `toonflow/packages/skills/v118workflow/references/storyboardPanel.md` | 将分镜表落实为画布节点 | 运行时流程 | 2026-11-25 | 有效/待确认 | 1 | 运行时 | 与 canvasOperations 有关 | 保留 |
| `toonflow/packages/skills/v118workflow/references/storyboardTable.md` | 单集分镜表与审阅 | 运行时流程 | 2026-11-25 | 有效/待确认 | 2 | 运行时 | 与镜头知识交叉引用 | 保留 |
| `toonflow/packages/skills/v118workflow/references/storySkeleton.md` | 故事骨架与分集大纲 | 运行时流程 | 2026-11-25 | 有效/待确认 | 2 | 运行时 | 与 workflow 故事开发重叠 | 保留 |
| `toonflow/packages/skills/v118workflow/references/videoProduction.md` | 视频准备、生成与验收 | 运行时流程 | 2026-11-25 | 有效/待确认 | 3 | 运行时 | 与 canvas/videoProduction 及 workflow 重叠 | 保留 |
| `toonflow/packages/skills/workflow/SKILL.md` | Toonflow 画布制作工作流 | 主运行时 Skill | 2026-11-25 | 有效/需拆分 | 0 | 运行时 | 92.7 KB、1406 行，内嵌长篇 Seedance 规则 | 保留运行能力；V2 评估路由化拆分 |
| `toonflow/packages/skills/workflow/references/assets.md` | 角色、场景与道具资产 | 运行时参考 | 2026-11-25 | 有效 | 3 | 运行时 | 与 v118 资产管理重叠 | 保留；记录共享知识 |
| `toonflow/packages/skills/workflow/references/canvasExecution.md` | 画布执行 | 运行时参考 | 2026-11-25 | 有效 | 4 | 运行时 | 与 canvas 工具/Skill 有职责交叉 | 保留；明确“策略层/工具层”边界 |
| `toonflow/packages/skills/workflow/references/methods/colorAndLight.md` | 用色彩与光线组织观看 | 运行时方法 | 2026-11-25 | 有效 | 3 | 运行时 | 与 v118 visualStyles 重叠 | 保留 |
| `toonflow/packages/skills/workflow/references/methods/screenAdaptation.md` | 剧本改编：让故事在画面与声音中发生 | 运行时方法 | 2026-11-25 | 有效 | 3 | 运行时 | 与 v118 adaptationStrategy 重叠 | 保留 |
| `toonflow/packages/skills/workflow/references/methods/storyDevelopment.md` | 故事开发：把创意变成有因果的行动 | 运行时方法 | 2026-11-25 | 有效 | 3 | 运行时 | 与 v118 storySkeleton 重叠 | 保留 |
| `toonflow/packages/skills/workflow/references/methods/visualDesign.md` | 从剧情事实推导视觉设计 | 运行时方法 | 2026-11-25 | 有效 | 3 | 运行时 | 与 v118 assetDesign 重叠 | 保留 |
| `toonflow/packages/skills/workflow/references/sourceAndScript.md` | 输入与剧本 | 运行时参考 | 2026-11-25 | 有效 | 4 | 运行时 | 与 v118 剧本流程重叠 | 保留 |
| `toonflow/packages/skills/workflow/references/stateAndDelivery.md` | 状态、修订与交付 | 运行时参考 | 2026-11-25 | 有效 | 4 | 运行时 | 与确认关口/恢复相关 | 保留；V2 对齐任务状态机 |
| `toonflow/packages/teams/storyboardTeam/skills/storyboard/SKILL.md` | （无一级标题）分镜 Skill | 团队运行时 Skill | 2026-11-25 | 上游/暂不打包 | 0 | 运行时 | 当前 Windows 桌面打包不启用 teams | 保留；标注未发布范围 |




