# eVideo AI 协作规范（AI Engineering Workflow）

版本：1.0｜日期：2026-12-25｜来源：`EVIDEO-V2-PROJECT-BASELINE`（本轮基线治理）
性质：**eVideo 自己制定的规则**（不是对他人观点的转述）。原始调研的观点与出处见 §1、§2。

> 目标不是引入一套新管理体系，而是解决四件已经发生过的事：**上下文丢失、重复调查、任务边界不清、验收不完整**。
> 本规范不新建 Agent 调度平台、不重构 Codex 配置、不自动化项目管理、不引入数据库或服务、不要求所有任务都用多 Agent、不增加审批环节。

---

## 1. 原始调研资料（先找回来，再评估）

本轮在仓库内**找到了**原始调研资料，无需负责人补充。共两处，互相引用、结论一致：

| # | 原始文档位置 | 调研主题 | 时间 | 结论状态 |
| --- | --- | --- | --- | --- |
| L-1 | `docs/product/eVideoV2ProductStrategyAndRoadmap.md` **§8「Lauren Tan（@poteto）AI Agent 工程方法研究」**（§8.1 来源分级 → §8.6 适用性判断），相关章节还有 §9「eVideo AI 辅助研发体系建设方案」 | pstack 工作流、Skills 体系、Verification Skill、Feature Map、Eval、确定性 CLI、Dune 架构约束、多 Agent 并行 | 战略文档修订 2026-12-16；§8 随文档持续保留 | 结论表为**建议**，未整体批准为 V2.0 交付范围 |
| L-2 | `docs/archive/v1/eVideoDocumentationGovernanceAudit.md` **§5「Lauren Tan 工程方法在 eVideo 的适配」**（5.1 借鉴矩阵、5.2 研发体系边界、5.3 Skill 候选与取舍） | 同上 + 文档治理角度的适配方式 | 2026-12-16 | 同上 |

**资料来源分级（照抄原文口径，不得混用）**

- `[外部官方]`：`cursor/plugins` 的 pstack 官方插件与文档（README、guide、create-verification-skill、poteto-mode playbooks）；`github.com/poteto/noodle`（MIT，技能驱动编排）、`github.com/poteto/brainmaxxing`（MIT，Markdown 持久记忆 reflect/ruminate/meditate/plan/review）、`github.com/poteto/verification-skill-example`（API 未读到明确许可证，仅作参考）；Maven 课程页（Agent Trust Curve、Verification Skills、Feature Maps、PStack、Evals、Strict CI Constraints、Dune Architecture）。
- `[外部第三方]`：`poteto.fyi` 的访谈/演讲转录与 pstack 资料 —— **不是 Lauren Tan 或 Cursor 官方站点**；Dune 架构、访谈引语来自该第三方的整理。引用时必须标注第三方性质。

**当时的结论（原文 §8.6 摘要）**：Verification Skill、Feature Map、确定性 CLI 价值"极高"，建议作为第一优先；Eval、精简 AGENTS.md "高"；Brainmaxxing 式记忆 "中高"；Dune 式全量约束 "中"（只用于新模块与边界检查，不重写 Vue/Electrobun 结构）；pstack 全套安装"低/不建议"（研究模式，写 eVideo 自己的 Skill）；多 Agent 并行"条件采用"。

**是否已经在 eVideo 实践**（2026-12-25 核对）

| 方法 | 现状 | 证据 |
| --- | --- | --- |
| 确定性验证 CLI | **已落地** | `verification/evideoVerify.ts`（doctor / inspect-plan / inspect-files / seal / verify-manifest / prepare-desktop / start-desktop / stop-desktop），用法见 `verification/README.md` |
| 证据封存与校验 | **已落地** | 每个 `verification/evidence/<dir>/evidence-manifest.json` + `verify-manifest` 复核 |
| Verification Skill（Launch→Doctor→Drive→Evidence→Cleanup） | **部分落地** | 上述 CLI 已覆盖 launch/doctor/evidence/cleanup；仍缺正式的 `SKILL.md` 与"功能地图"文件 |
| Feature Map | **未落地** | 仓库内没有行为级功能地图文件（只有零散的 `*feature*` 证据文件） |
| Eval（盲评、消融、对照） | **未落地** | 目前是定向回归测试，没有 eval 任务集与阈值 |
| Skills 体系（研发 Skill 库） | **未落地** | 未建立 Skill 文件；`toonflow/` 的产品 Skill 是另一回事 |
| 多 Agent 并行 | **未制度化** | 本轮基线治理用过只读并行调查（见 §5），但没有写入规则 |
| Brainmaxxing 式长期记忆 | **未落地**（以文档回写替代） | 结论沉淀在 `PROJECT_STATUS.md` / `CHANGELOG.md` / `docs/` |
| Dune 式目录/lint 约束 | **未系统实施** | 仅有个别源码结构守卫测试（如 pluginServer 网关只 import 协议与系统模块） |

---

## 2. 适用性评估

标记含义：`ADOPT_NOW` 现在就用｜`ADAPT` 调整后用｜`LATER` 以后再说｜`NOT_APPLICABLE` 不适合｜`NEEDS_OWNER_DECISION` 需负责人定。

| # | 方向 | 判定 | 理由 | 适用边界 |
| --- | --- | --- | --- | --- |
| 1 | AI Agent 分工和协作 | `ADAPT` | 当前是单人负责人 + 单主 Agent，多 Agent 只在"可独立并行且无共享写入"时才有收益 | 只读调查可并行；实现类工作默认单主 Agent；不建常驻 Agent 池 |
| 2 | 主 Agent 与 Subagent 的职责边界 | `ADOPT_NOW` | 基线治理本身就需要并行只读调查（源码/文档/计划/产物），边界清楚就不会互相覆盖 | 子 Agent 只读、只报告、不改文件；主 Agent 汇总并统一实施 |
| 3 | 任务拆解与并行执行 | `ADOPT_NOW` | 大任务（如本轮治理）拆成 6–8 个可独立核对的子项，能显著降低遗漏 | 拆分粒度到"一个可验证产出"；不允许子任务扩大授权 |
| 4 | 项目上下文管理 | `ADOPT_NOW` | 本项目已多次出现"上一轮结论只在聊天里"的丢失 | 入口固定为 `README.md` → `PROJECT_STATUS.md` → 任务相关文档；重要结论必须回写文件 |
| 5 | 长期记忆与知识沉淀 | `ADAPT` | brainmaxxing 式的 vault 对单人项目偏重；用现有 `docs/` + `PROJECT_STATUS.md` 就能满足 | 不引入向量库/外部服务；记忆 = 版本化的 Markdown 文档，可读可修剪 |
| 6 | 需求管理和任务优先级 | `ADAPT` | 方向性决策已由负责人关闭（`OD-01`–`OD-05`），剩的是资源/参数/签署类 | 需求只记录在 `docs/product/` 与 `docs/roadmap/`；不在仓库外另开系统 |
| 7 | 代码审查与质量控制 | `ADOPT_NOW` | 交付物影响授权与数据安全，重要修改必须有人（或独立 Review Agent）复核 | 改动授权、构建、数据路径、i18n 字典的提交必须 review；纯文档改动可简化 |
| 8 | 测试和验收机制 | `ADOPT_NOW` | 本项目验收口径已经成熟（真实应用、隔离目录、证据 manifest、开发机/干净机标注） | 不用编译/类型检查冒充验收；证据只增不改 |
| 9 | 阶段性版本管理 | `ADOPT_NOW` | 已建立 `v2.0.0-test-baseline` 标签与交付包 SHA-256 对应关系 | 版本号只在负责人批准时改；标签只打本地 |
| 10 | AI 自动化工作流 | `LATER` | 目前没有 CI/自动化入口，仓库也明确不自动跑验收 | 先把规则写成文档与脚本；自动化等有稳定重复流程后再做 |
| 11 | 人类负责人决策机制 | `ADOPT_NOW` | 授权、账号、版本、发放、删除等本来就必须负责人定 | 见 §8 的决策清单，AI 不得代签 |
| 12 | 复杂项目的持续维护 | `ADAPT` | 项目已进入长期维护期，需要"状态文件 + 变更记录 + 归档"三件套 | 不为了目录好看重写权威文档；不删除仍有价值的规划 |
| 13 | Verification Skill（真实应用验证技能） | `ADAPT` | 已有 `evideoVerify` CLI 与证据封存，但缺正式 Skill 文本与功能地图 | 下一步补 `SKILL.md` 与行为级 Feature Map；`NEEDS_OWNER_DECISION` 是否本轮就建 |
| 14 | Feature Map | `LATER` | 价值高，但需要按用户行为组织并随 UI 变更维护，属独立工作包 | 不在本轮基线治理中新增；`NEEDS_OWNER_DECISION` 何时启动 |
| 15 | Eval（盲评/消融） | `LATER` | 需要任务集、对照与额度，且涉及真实模型调用授权 | 默认只用合成/回环；真实模型需单独批准 |
| 16 | pstack 全套安装 / Dune 式全量重构 | `NOT_APPLICABLE` | 工作流与工具链不匹配；重写桌面端会破坏当前交付基线 | 只借原则，不搬实现 |
| 17 | 轻量任务记录模板（§9） | `ADOPT_NOW` | 成本低，直接解决"任务边界与验收标准不清" | 只对重要任务用；简单 Bug 用 CHANGELOG 一行即可 |

---

## 3. Agent 角色（不要求每个任务都用全部角色）

| 角色 | 职责 | 禁止 |
| --- | --- | --- |
| **主 Agent** | 理解需求、调查现状、拆解任务、实施或分派、整合冲突、写测试与文档、给出最终结论与证据 | 不得自行扩大授权范围；不得代替负责人做决策；不得把未验证的推断写成结论 |
| **Research Agent**（只读） | 盘点、检索、对照源码与文档，输出事实与出处（文件:行） | 不改文件、不执行清理、不运行会改状态的命令 |
| **Implementation Agent** | 在明确文件所有权内实施修改 | 不越界改他人文件；不顺手重构无关代码 |
| **Review Agent** | 审查 diff：正确性、安全边界、是否漏改测试/文档、是否引入密钥或制品 | 不直接提交；只出结论与问题清单 |
| **QA Agent** | 跑测试、跑真实应用验收、封存证据、写验收结论 | 不用编译结果代替验收；不读正式账号/数据 |

## 4. 任务执行流程

统一采用：

```
需求理解 → 现状调查 → 方案确认 → 任务拆分 → 实施 → Review → 测试 → 验收 → 文档回写
```

- **需求理解**：复述目标与不做什么；引用 `PROJECT_STATUS.md` 当前状态。
- **现状调查**：先读后写；能用只读子 Agent 并行盘点。
- **方案确认**：涉及范围、版本、授权、删除、发版时必须负责人确认。
- **任务拆分**：每项有明确产出与验收标准（见 §9 模板）。
- **实施**：小步提交，提交信息写清目的。
- **Review**：重要修改必须 review。
- **测试**：`toonflow` 类型检查 + `verification/` 相关用例（命令见 `CONTRIBUTING.md`）。
- **验收**：真实应用/真实证据；注明开发机还是干净机；`verify-manifest` 复核。
- **文档回写**：`CHANGELOG.md`、`PROJECT_STATUS.md`、相关 `docs/`，必要时 `docs/roadmap/` 与 `docs/work-in-progress/`。

## 5. 并行协作规则

1. **只读调查可以并行**（盘点、检索、对照），本轮基线治理即用此模式。
2. **修改任务必须明确文件所有权和边界**：一个文件同一时间只允许一个写入者。
3. **避免多个 Agent 同时修改相同文件**；需要并行时按目录/模块切分，或串行化。
4. **主 Agent 负责整合、冲突处理和最终结果**；子 Agent 的结论必须能被主 Agent 复核。
5. **不允许子 Agent 擅自扩大工作范围**：只读就是只读；不得顺手清理、顺手提交。
6. 子 Agent 输出必须带出处（文件路径/命令/证据目录），不得只给结论。

## 6. 上下文管理

- 每项重要任务有明确的**任务背景与目标**（写在任务记录或报告开头）。
- 记录**已确认决策**与**未决事项**（`PROJECT_STATUS.md` §6）。
- 记录**实施进度、修改文件、测试结果**（报告正文 + 证据目录）。
- **新会话通过入口文档快速恢复上下文**：`README.md` → `PROJECT_STATUS.md` → `docs/README.md` → 任务相关文档。
- **不依赖单个聊天会话保存项目唯一知识**：任何只存在于对话里的结论视为未记录。
- 历史结论要能区分"当前有效"与"已归档"（`docs/archive/` 不得当作当前决策）。

## 7. 质量闭环

- 任务有**明确验收标准**（可判断通过/未通过）。
- Bug 有**复现条件、根因、修复、回归测试**（例：R4-05 断网恢复，见 `CHANGELOG.md`）。
- 重要修改必须**代码审查**。
- 交付报告区分**已完成 / 未完成 / 已知限制**，状态串保守（`..._WITH_LIMITATIONS` 而不是乐观措辞）。
- 重要结论必须能**追溯到代码、测试或证据**（文件:行 / 测试名 / 证据目录）。
- 证据目录封存后**只增不改**；修正用新目录并说明取代关系。

## 8. 人类负责人决策权（AI 不得代签）

以下事项必须由负责人决定，AI 只能准备材料与建议：

1. 产品方向和需求范围。
2. 重大架构变更。
3. 破坏性数据迁移。
4. 版本发布与发放（含是否使用正式账号复验、是否接受 NotSigned）。
5. 安全边界和授权规则（含授权服务、账号、设备槽位、到期日）。
6. 取消已批准的规划。
7. 大规模目录或数据删除。
8. 任何 push、商业分发、真实计费、真实模型调用额度。

## 9. 轻量级任务记录模板

用于**重要任务**（跨多文件、跨多轮、或影响交付基线）。简单 Bug 不建模板，写 `CHANGELOG.md` 一行即可。

```md
### Task <ID>｜<一句话目标>
- 任务目标：
- 来源及关联规划：（docs/roadmap 条目 / 决策编号 / 负责人指示）
- 当前状态：（未开始 / 进行中 / 待验收 / 已完成 / 阻塞）
- 负责人：（谁决策）
- Agent 分工：（主 / Research / Implementation / Review / QA，各自做了什么）
- 影响范围：（文件、模块、版本、交付包）
- 验收标准：（可判断通过/未通过）
- 实施结果：
- 测试证据：（命令 + 结果 + 证据目录）
- 后续事项：
```

存放位置：进行中 → `docs/work-in-progress/eVideoV2PostDeliveryWork.md`；完成后 → 对应 `docs/archive/<alpha|v1|v2>/` 报告 + `CHANGELOG.md`。

## 10. 方法与实际采用情况对应表

| 方法 | 原始来源 | 评估结果 | eVideo 落地位置 | 当前状态 |
| --- | --- | --- | --- | --- |
| 主 Agent + 只读子 Agent 并行调查 | 本轮实践（L-1 §8.6 "多 Agent 条件采用"） | `ADOPT_NOW` | 本文件 §3、§5 | 已落地（本轮基线治理实际使用） |
| 任务拆分与验收标准 | eVideo 自定 | `ADOPT_NOW` | 本文件 §4、§9 | 已落地（文档） |
| 上下文入口文档 | eVideo 自定 | `ADOPT_NOW` | `README.md`、`PROJECT_STATUS.md`、`docs/README.md` | 已落地 |
| 质量闭环（复现/根因/回归/证据） | eVideo 既有验收口径 + L-1 §8.4 | `ADOPT_NOW` | 本文件 §7、`verification/README.md` | 已落地 |
| 负责人决策权清单 | eVideo 自定 + `D-RR-*` / `OD-*` 决策编号 | `ADOPT_NOW` | 本文件 §8、`docs/release/eVideoV2ReleaseReadinessInventory.md` §12 | 已落地 |
| 阶段性版本基线与 tag | eVideo 自定 | `ADOPT_NOW` | `v2.0.0-test-baseline`、`CHANGELOG.md` | 已落地 |
| 确定性验证 CLI | L-1 §8.4（pstack `cli-for-agent`） | `ADAPT` | `verification/evideoVerify.ts` | 已落地 |
| 证据封存 manifest | L-1 §8.4（Evidence/Cleanup） | `ADAPT` | `verification/evidence/*/evidence-manifest.json` | 已落地 |
| Verification Skill 文本（`SKILL.md`） | L-1 §8.4 `create-verification-skill` | `ADAPT` | 拟放 `verification/`（待负责人批准） | **未落地** |
| Feature Map（行为级功能地图） | L-1 §8.4 | `LATER` | 拟放 `verification/` | **未落地** |
| Eval（盲评/消融/对照） | L-1 §8.4 | `LATER` | 拟放 `verification/` | **未落地** |
| 研发 Skill 库 | L-1 §8.3 | `LATER` | — | **未落地** |
| Brainmaxxing 式长期记忆 | L-1 §8.3 | `ADAPT`（以版本化文档替代） | `docs/` + `PROJECT_STATUS.md` | 部分（无独立 vault） |
| Dune 式目录/lint 强约束 | L-1 §8.5（第三方转录） | `LATER` | `toonflow/` 源码结构守卫测试 | 部分 |
| pstack 全套安装 | L-1 §8.2 | `NOT_APPLICABLE` | — | 不采用 |
| 多 Agent 编排平台 | L-1 §8.6 | `NOT_APPLICABLE`（当前阶段） | — | 不采用 |

> 表中"未落地"项均属**建议**，不等于已批准工作；启动前需负责人决策（见 §2 第 13–15 行）。

## 11. 本轮不做什么（实施边界）

- 不开发新的 Agent 调度平台，不重构 Codex 配置，不自动化所有项目管理流程。
- 不引入额外数据库或服务，不建外部项目管理系统。
- 不要求所有开发任务使用多 Agent，不因引入管理方法增加审批环节。
- 不修改产品功能、版本号、安装包与授权服务。