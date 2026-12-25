# eVideo V2.0 WP-06 模型专属 Prompt Skill 实施与验证报告

日期：2026-12-17（Asia/Shanghai）

## A. 最终状态

`WP06_MODEL_PROMPT_SKILL_READY_FOR_OWNER_ACCEPTANCE`

负责人验收：2026-12-17 验收通过（WP-06）。

WP-06 的机制目标已完成：复用现有 Skill 目录和 Creative Agent 链路，支持模型专属提示词规范按模型与生成类型匹配、读取、写入最终生成请求并保留原始提示词与规范版本哈希。

**真实生成效果未验证**：本轮没有授权真实模型调用，不声称任何生成质量提升。桌面流程只验证到计划批准与重开，媒体请求使用隔离媒体适配器验证。

## B. 实施基线

- 分支：`V1.0.0.0_dev`；HEAD：`2549730aa5704a565e5834943efbfcd301287cc7`。
- 既有未提交修改和未跟踪文档全部保留，未提交 commit。
- Bun：官方 `1.4.4`（`<LOCAL_PATH>`）。
- 正式 Model Catalog SQLite / WAL 的 SHA-256 与运行前一致，未读取或修改正式凭据。

## C. 实际修改

| 文件 | 修改 |
| --- | --- |
| `toonflow/apps/server/src/utils/creativePromptSkills.ts`（新增） | 从现有 `SKILL.md` frontmatter 读取 `metadata.models`、`metadata.modes`、`metadata.version`、`metadata.vendor`；按模型/生成类型匹配；读取时计算完整 `SKILL.md` 的 SHA-256；按名称解析并校验适用性。未新增数据库、缓存或 Skill Engine。 |
| `toonflow/apps/server/src/utils/creativeRuns.ts` | 为 `generateImage` / `generateVideo` 步骤增加可选的输入字段 `originalPrompt`（优化前提示词/用户要求）与 `promptSkill`（规范名称）。`createPlan` 解析并验证规范适用于步骤模型与 `image`/`video` 类型，要求同时保留 `originalPrompt`，将解析后的 `{ name, scope, vendor?, version?, sha256 }` 作为快照保存。审批摘要覆盖这两个字段；旧计划与未使用规范的步骤保持兼容。`planView` 返回 `originalPromptPreview`、`originalPromptLength` 与 `promptSkill`。最终生成提示词继续保存在 `request.prompt`。 |
| `toonflow/apps/server/src/agent/tools/creative.ts` | 在现有 Creative 工具集内新增只读 `listModelPromptSkills`，按 `modelId` 与可选 `capability` 返回匹配的规范元数据；补充 `submitCreativePlan` 的提示词规范使用规则；工具结果包含 `promptSkill`。未新增工具注册机制。 |
| `toonflow/apps/server/src/agent/tools/creativePolicy.ts` | 将 `listModelPromptSkills` 列入只读允许集合；写入、生成、Skill 修改等治理边界不变。 |
| `toonflow/apps/web/src/components/agent/creativePlanCard.vue` | 在现有“模型与提示词”折叠区显示规范名称、版本与哈希前缀；展开后显示原始提示词和“最终提示词（按规范优化后）”。未改页面布局、配色或组件体系。 |
| `verification/creativeRuns.test.ts`、`verification/creativePolicy.test.ts` | 增加模型规范匹配、追溯、审批绑定、兼容及最终请求交付测试。 |

新增测试与验收证据见 `verification/evidence/wp06-prompt-skill-20261217/`。

## D. 复用情况

- 复用现有 Skill 扫描（`loadAgentSkills`）、SKILL.md frontmatter 解析、`skillOperator(action=read)` 和技能菜单；规范就是普通 Skill，无需额外导入器。
- 复用 Model Catalog 的稳定模型 ID（`kling-image-4.0`、`kling-video-4.5-preview`）。
- 复用现有计划记录、审批摘要、`executeCreativeStep` 到 `mediaTasks.start` 的最终请求路径；未修改媒体任务引擎。
- 未新增依赖、包、数据库表、Skill Engine、Skill 市场或动态 Adapter。

## E. 自动化与构建

| 项目 | 结果 |
| --- | --- |
| Bun 测试（4 文件） | **29 pass / 0 fail** |
| Node 工具治理测试 | **3 pass / 0 fail** |
| Server / Web / Desktop 类型检查 | 全部 exit 0 |
| `bun run build:desktop` | exit 0；`eVideo-Setup.tar.zst` 82,304,685 字节，SHA-256 `9cda547fe32622419993e39a8fe335f6e3f99e5f645628d8acc042731455bdd7`，构建标识 `gel7ounvjala` |

新增自动化覆盖：模型/类型匹配及排除未声明模型；最终提示词、原始提示词与规范哈希落盘；不匹配/缺原始提示词拒绝；篡改 `originalPrompt` 或 `promptSkill.sha256` 使审批摘要失效；未使用规范不伪造字段；规范文件变更不改变已提交快照；**隔离媒体适配器收到的最终请求提示词确为规范优化后的 `request.prompt`**。

## F. 真实桌面验证（合成输入）

隔离目录：`<LOCAL_PATH>`；合成 Chat：回环 `127.0.0.1:18447`，模型 `wp06-synthetic-chat`；工作区技能：`kling-image-guide`（1.0.0，image）、`kling-video-guide`（2.0.0，video）、`generic-notes`（无 `metadata.models`）。

实际 CUA 流程：

1. 发送自然语言单镜头需求。
2. 合成 Agent 调用 `listModelPromptSkills(kling-image-4.0,image)` → 只返回 `kling-image-guide`；调用 `listModelPromptSkills(kling-video-4.5-preview,video)` → 只返回 `kling-video-guide`。
3. Agent 用 `skillOperator(action=read)` 读取两个规范正文，依据正文规则生成最终提示词，提交两步计划（含 `originalPrompt`、`promptSkill`）。
4. 计划卡显示两个规范名/版本/哈希前缀；展开可见原始提示词与最终提示词。
5. 在计划卡修改标题并保存为第 2 版；两个步骤的规范追溯字段保留。
6. 点击“确认并执行”，计划变为已批准，审批绑定第 2 版；合成 Agent 未调用媒体生成。
7. 通过退出确认关闭整个应用，确认进程退出后以同一数据目录重启并重新打开项目；计划仍为 `approved`，两个规范追溯和聊天记录完整。重启后新增合成 Agent 请求为 0。

结果：计划 ID `edbbfdd4-b417-422b-a70e-a99279959425`，最终 `revision=3`，`status=approved`，`approvalRevision=2`，摘要 `6785f8ca0f41721530762d2dd6a4e7d860c21b8290dd66d8b6a2138ee949b23a`。实际调用 7 次均为回环合成 Chat；**真实模型调用 0 次**。

证据：`verification/evidence/wp06-prompt-skill-20261217/`（截图 `02`–`05`、`07`、`08`，计划快照 `06`、`08`，脱敏请求日志 `harness/synthetic-agent-requests.ndjson`，构建日志与审计 `09-acceptance-audit.json`）。

## G. 体验观察（非阻断）

- 计划卡能直接看到规范名/版本，展开后原始与最终提示词对照清楚，用户可判断优化结果；不需要额外页面。
- 规范标签和哈希同处折叠标题，较长时折行两行；信息可读但偏技术化，后续可考虑把完整哈希只留在展开内容里（本轮未改，避免扩大 UI 范围）。
- 在卡内修改标题保存后，规范追溯与最终提示词保持不变，无重复确认或额外等待；关闭重开后没有重复模型请求。

## H. 未完成与风险

1. **真实生成效果**：未授权真实图片/视频调用；未验证规范对真实生成质量的实际改善。需要负责人另行批准模型、次数、预算与停止条件后再做。
2. 桌面端验证停在“已批准计划”；最终模型请求交付由隔离媒体适配器自动化测试证明。无真实媒体产物、无费用产生。
3. 本轮没有新增官方 Kling 提示词指南内容；已提供导入/读取/匹配机制，具体官方 Skill 内容及其质量需另行评估。
4. `WP05-REAL-01`（Kling `checkpoint.providerData` 持久化遗留问题）未处理，与本工作包无依赖。
5. 合成用户消息因自动化键入残留 `hello` 字样，仅影响该条合成输入文本；计划中的原始提示词、最终提示词与规范哈希不受影响。

## I. 结论

满足已批准实施计划第 6 项的机制验收范围：使用合成 Skill 验证现有导入、读取、按模型使用与 Prompt 追溯，且最终请求内容确由规范优化后的提示词产生。建议状态为 `WP06_MODEL_PROMPT_SKILL_READY_FOR_OWNER_ACCEPTANCE`；负责人验收后可进入 WP-07，真实模型质量验证仍需单独授权。
