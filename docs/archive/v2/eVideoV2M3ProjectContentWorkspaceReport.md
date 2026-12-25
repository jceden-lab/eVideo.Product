# eVideo V2.0 产品成熟度 M3：项目内容视图与主画布产品化实施报告

状态：`EVIDEO_V2_PRODUCT_MATURITY_M3_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

日期：2026-12-23　分支：`V1.0.0.0_dev`　基线 HEAD：`aeab5405adaf485846fe57a980b515734db00d8e`

配套文档：`docs/eVideoV2ProductMaturityBaseline.md` 第 16 节、`docs/eVideoV2ImplementationPlan.md` 第十六部分、`docs/eVideoV2ProductStrategyAndRoadmap.md` 第 35 章；证据 `verification/evidence/v2-m3-project-content-workspace-20261223/`。

前置状态：负责人已正式接受 M0、M1（`EVIDEO_V2_PRODUCT_MATURITY_M1_ACCEPTED_WITH_KNOWN_LIMITATIONS`）与 M2（`EVIDEO_V2_PRODUCT_MATURITY_M2_ACCEPTED_WITH_KNOWN_LIMITATIONS`）。M1、M2 的报告、验收历史与证据目录保留不改写。

---

## 1. 最终状态

`EVIDEO_V2_PRODUCT_MATURITY_M3_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

本轮目标：让用户在 eVideo 工作台中直接看到、浏览和理解自己通过 AI 创作产生的作品内容（故事、角色、场景、镜头、素材），而不是只能通过对话和计划卡了解创作进度。本轮未构建正式安装包，未执行 Git commit / push。

---

## 2. Git 基线

| 项目 | 记录 |
| --- | --- |
| 分支 | `V1.0.0.0_dev`（`origin/V1.0.0.0_dev` 之上 9 个本地提交） |
| HEAD | `aeab5405adaf485846fe57a980b515734db00d8e`（与任务记录一致） |
| 开工前工作区 | 650 项：87 个已修改的受跟踪文件 + 563 个未跟踪文件（U2–U5-L2、M1、M2、基线文档与证据），全部属既有工作，完整保留 |
| 结束时工作区 | 670 项：89 个已修改 + 581 个未跟踪（差额全部为本轮新增/修改） |
| 并发修改 | 会话期间未发现其他 Codex 会话或开发者写入：工作区差异与开工基线逐项比对，新增差异只包含本轮文件（见证据 `data/git-baseline.json`）。开工时可见若干历史 bun/node 进程，但未产生任何源码改动 |
| Git 写操作 | 未执行 `reset` / `clean` / `restore` / `checkout` / `stash` / `rebase` / `merge` / `commit` / `push` |

### 2.1 本轮新增文件

| 文件 | 说明 |
| --- | --- |
| `toonflow/apps/web/src/lib/projectContentModel.ts` | 项目内容只读视图模型（纯函数，无 Vue/axios 依赖）：解析工程数据、导航分类与计数、关联关系、概览、下一步引导、联动事件判定 |
| `toonflow/apps/web/src/lib/projectContentState.ts` | 项目内容数据来源 composable：读取 `/api/project/get`、刷新触发、过期响应丢弃、错误反馈 |
| `toonflow/apps/web/src/pages/workspace/panels/content/projectContentWorkspace.vue` | 主画布内容视图：左侧项目内容导航 + 右侧详情/概览/空状态/错误状态 |
| `toonflow/apps/web/src/pages/workspace/panels/content/contentAssetRefs.vue` | 角色/场景/镜头的关联素材卡片（图片给出真实缩略预览） |
| `toonflow/apps/web/src/pages/workspace/panels/content/projectAssetPreview.vue` | 素材预览（图片/视频/音频），含文件缺失与 SHA-256 不一致的明确反馈 |
| `verification/m3ProjectContentWorkspace.test.ts` | M3 新增验证（9 用例，含真实创作闭环端到端） |
| `verification/evidence/v2-m3-project-content-workspace-20261223/` | 本轮脱敏证据（已 `seal`） |
| `docs/eVideoV2M3ProjectContentWorkspaceReport.md` | 本报告 |

### 2.2 本轮修改的既有文件（全部为增量改动，既有内容保留）

| 文件 | 改动摘要 | 是否原本已有未提交改动 |
| --- | --- | --- |
| `toonflow/apps/web/src/pages/workspace/index.vue` | 内测工作台主区域默认显示项目内容视图；新增「项目内容 / 画布」切换；画布隐藏判定扩展；引导按钮把建议写入 AI 创作草稿 | 是（M1/M2 已改） |
| `toonflow/apps/web/src/components/agent/conversation.vue` | 受控写入工具完成 / 本轮结束时派发 `toonflow:project-updated`；`defineExpose` 增加 `fillPrompt`（只填草稿） | 是 |
| `toonflow/apps/web/src/components/agent/creativePlanCard.vue` | 计划状态到 `completed` / `failed`、采用产物成功后同样派发工程更新事件 | 是 |
| `toonflow/apps/web/src/components/agent/index.vue` | 暴露 `fillPrompt`：等待对话历史就绪后写入当前可见对话的输入框草稿 | 否（开工时干净） |
| `toonflow/apps/web/src/components/studio/projectChat.vue` | 透传 `fillPrompt` 给内部 agent 组件 | 否（开工时干净） |
| `verification/README.md` | 追加 M3 验证说明 | 是 |
| `docs/eVideoV2ProductMaturityBaseline.md` | 追加第 16 节 | 是 |
| `docs/eVideoV2ImplementationPlan.md` | 顶部状态行 + 第十六部分 | 是 |
| `docs/eVideoV2ProductStrategyAndRoadmap.md` | 追加第 35 章 | 是 |

未改动：`toonflow/apps/server/**`、`toonflow/packages/**`、`toonflow/apps/desktop/**`、Project Model 与持久化契约、U2–U4 授权代码、任何构建/安装产物。

---

## 3. 调查结论（只读，三个并行只读子 Agent + 主 Agent 复核）

1. **可直接复用**
   - Project Model：`toonflow/apps/server/src/utils/project/schema.ts`（`story{title,synopsis,script}`、`characters{id,name,description,referenceAssetIds}`、`scenes{id,name,description,referenceAssetIds}`、`shots{id,order,sceneId,characterIds,description,outputAssetIds}`、`assets{id,kind,path,mimeType?,sha256?,origin,derivedFrom?}`、`editPlans?`）。
   - 读取入口：`GET /api/project/get`（`Cache-Control: no-store`，返回 `{initialized, project}`）；前端 `lib/projectModel.ts` 的 `getProjectState()`；素材读取 `GET /api/workspaces/files/read`（`lib/workspaceFiles.ts`）。
   - 工作台布局：`pages/workspace/index.vue`（内测 embedded 模式：header + 主区域 + 右侧抽屉「文档 / AI 创作」），以及 `canvasPanel` 的 `backgroundPanel` 隐藏模式（原有镜头工作台就是这么让出主区域的）。
   - 复用组件：`components/videoPlayer.vue`、`lib/editOutput.ts` 的 `isSafeProjectRelativePath` / `sha256Hex`、`element-plus` 与既有设计 token（`assets/main.scss` 的 `--workbench*`）。
   - 事件：`POST /api/agent` 的 NDJSON 流已有 `tool`（含 `name`/`status`/`result`）与 `done`/`error` 事件；`conversation.vue` 已有「工具完成后派发 window 自定义事件」的先例（`toonflow:plugin-installed`）。
   - 对话入口：`workspaceStore.pendingAgentMessage`、`messageInput.fillPrompt()`（只填草稿不发送）。
2. **必须新增**：项目内容只读视图模型、项目内容数据来源 composable、项目内容导航 + 详情视图、素材预览、M3 验证。
3. **必须修改**：`workspace/index.vue`（主区域视图切换与引导接线）、`conversation.vue`（工程更新事件 + 草稿填充）、`creativePlanCard.vue`（计划状态/采用产物后的事件）、`agent/index.vue` 与 `projectChat.vue`（把 `fillPrompt` 透传到当前可见对话）。
4. **数据更新方式**：不引入新的事件总线或状态框架。刷新触发 = 挂载读取一次 + 受控写入工具完成/本轮结束的 window 自定义事件 + 窗口重新获得焦点（≥5 秒）+ 用户手动「重新读取」；每次刷新都重新 `GET /api/project/get`，无本地持久化缓存，无乐观更新。
5. **是否修改 Project Model / 持久化契约**：**否**。现有字段已足够支撑导航与详情：故事/角色/场景/镜头/素材及其引用字段（`referenceAssetIds`、`characterIds`、`sceneId`、`outputAssetIds`、`derivedFrom`）全部来自现有 `project.json`。未新增字段、未迁移数据、未写回工程。
6. **主要风险与对策**
   - *缓存一致性*：没有跨项目的全局缓存；响应按「请求序号 + 目录 + 工程 id + revision 单调」校验，过期响应整包丢弃（`shouldAcceptProjectContentResponse` / `isStaleProjectContent`）。
   - *乐观 UI*：工程数据从不乐观更新；计划提交未确认、执行失败都不会让视图提前显示内容。
   - *虚假产物*：素材预览读取真实文件，缺失（404）或与登记 SHA-256 不一致时只显示原因；`text/file` 类型不提供预览；悬空引用不出现在任何关联里。
   - *能力误导*：涉及真实图片/视频的下一步引导明确写出「当前内测版本尚未开放真实图片和视频生成」，引导文案不要求 AI 生成媒体。
   - *引导绕过确认*：引导按钮只把建议文本写入对话输入框草稿，不自动发送、不自动确认计划。
7. **实施顺序**：纯视图模型 → 数据来源 composable → 素材预览与关联卡片 → 主内容视图 → 工作台接线 → 对话联动 → 类型检查/构建冒烟 → 验证与证据 → 文档。

---

## 4. M3 产品交付

### M3-01 项目内容导航

- 位置：内测工作台主区域左侧的「项目内容」导航（`projectContentWorkspace.vue` 的 `.contentNav`），默认视图即为项目内容。
- 分类与数量完全由当前 `project.json` 决定：故事（0/1）、角色、场景、镜头、素材；分类保留空分类并显示空状态文案（「还没有角色」等）。
- 每项显示用户可读标题与一行摘要：故事标题/简介摘要；角色名/设定摘要；场景名/环境描述摘要；镜头「镜头 01」编号/描述摘要；素材文件名/类型。
- 点击任一项即选中并在右侧详情展示；选中项用 `aria-current="page"` + 高亮背景表达。内容被删除或切换工程后选中项自动失效并回到工程概览。
- 空状态：没有 `project.json` 时给出「这个项目还没有工程数据」与显式「建立工程数据」按钮（调用既有 `POST /api/project/initialize`，独占创建、不覆盖）；有工程但某分类为空时显示该分类空文案。
- 错误反馈：读取失败显示明确原因与「重新读取」；刷新失败时保留已显示内容并在顶部给出错误条与重试。
- 不显示 UUID、内部路径、Run ID、Hash：导航与详情只渲染标题、摘要、类型与中文标签；测试断言渲染文本不含任何 id / sha / 路径。

### M3-02 主画布内容展示

- 内测工作台主区域默认从「当前画布暂无内容」改为项目内容视图；顶部新增「项目内容 / 画布」切换（`el-segmented`，复用既有 `.panelSwitcher` 样式），原节点画布仍可一键切回，原有画布功能与空提示保持不变。
- **故事**：标题、简介、正文、创作信息（角色/场景/镜头/素材数量与最近更新时间）。
- **角色**：名称、角色设定（外观/性格/背景都写在现有 `description` 字段里）、视觉素材（`referenceAssetIds`，图片给真实缩略预览）、出场镜头（由 `shot.characterIds` 派生，可点击跳转）。
- **场景**：名称、环境描述、视觉素材、相关镜头（由 `shot.sceneId` 派生）。
- **镜头**：镜头编号（`order`）、描述、关联场景、关联角色、图片与视频素材（`outputAssetIds`）、素材状态（「已关联 N 个产物素材 / 尚未关联产物素材」并注明本版本不记录单独的镜头生成状态）。
- **素材**：真实文件预览（图片/视频/音频；视频复用既有 `videoPlayer`）、类型、来源（原始/衍生）、文件名、关联关系（角色参考素材 / 场景参考素材 / 镜头产物素材 / 衍生自）。
- **未选择内容**：工程概览（故事状态、角色/场景/镜头/素材数量、最近更新）+ 下一步引导。
- 布局复用现有工作台：主区域绝对定位、宽度随右侧抽屉收缩（`--agentWidth`）；详情区独立滚动；容器查询在窄宽度下把导航折叠成横向一行。

### M3-03 动态空状态与下一步引导

`resolveNextStep(project)` 按真实数据依次判断，只给出**一个**最相关的下一步，已完成的内容不再重复推荐：

| 当前工程状态 | 引导 | 是否带能力限制说明 |
| --- | --- | --- |
| 尚无故事 | 从对话开始创作故事 | — |
| 已有故事、没有角色 | 继续设计故事角色 | — |
| 已有角色、没有场景 | 继续设计故事场景 | — |
| 已有场景、没有镜头 | 开始规划分镜 | — |
| 已有镜头、没有镜头关联素材 | 为镜头规划视觉素材（只建议完善镜头描述） | 是 |
| 已有图片素材、没有视频素材 | 准备视频素材以继续剪辑（只建议核对镜头与素材） | 是 |
| 已有视频素材、没有成片 | 继续完成剪辑与导出（建议创建剪辑计划） | — |
| 已有成片 | 项目内容已基本完整（不再推荐任何操作，不给按钮） | — |

- 引导按钮把建议文本写入「AI 创作」输入框草稿（`projectChat → agent → conversation → messageInput.fillPrompt`），**不自动发送**；界面同时说明「点击后只会把建议写入输入框，你可以修改后再发送；执行前仍需你确认创作计划」。
- 涉及真实图片/视频的步骤固定显示 `mediaCapabilityNote`：「当前内测版本尚未开放真实图片和视频生成，AI 不会生成新的图片或视频素材。」引导文案本身不含「生成图片/视频」的要求。
- 对话仍是主要创作入口：引导只是把上下文带入输入框，不新建第二套对话体系。

### M3-04 对话创作与工程视图联动

- **刷新触发**：`conversation.vue` 的 `applyEvent` 在事件进入归并前调用 `isProjectContentChangedEvent(event)`：`tool` 事件且工具属于受控写入工具（`executeCreativeStep`、`executeCreativePlan`、`submitEditPlan`、`startEditRender`、`getEditRenderStatus`）且状态不是 `running`，或事件为 `done` / `error`（含 `subAgentEvent` 内层事件）时，派发 `window` 自定义事件 `toonflow:project-updated`（`detail.directory`）。`creativePlanCard.vue` 在计划状态变为 `completed`/`failed` 与「采用产物」成功后同样派发。只派发事件，不改事件归并、工具执行、确认或持久化语义。
- **数据来源**：唯一来源是 `GET /api/project/get`；不引入工程数据的前端缓存，不做乐观更新。受控工具写入 → `patchProject` → `project.json` 落盘 → 事件 → 重新读取。
- **项目切换隔离**：工作区组件与项目内容视图都以 `workspaceStore.project.directory` 为 `key`，切换即重建；响应额外按「目录 + 请求序号 + 工程 id + revision」校验，旧项目或过期的响应整包丢弃；选中项随实例重建回到工程概览。
- **刷新/重启恢复**：视图不存任何工程状态，页面刷新或应用重启后重新读取 `project.json` 即恢复；窗口重新获得焦点且距上次读取 ≥5 秒时静默重读（覆盖后台渲染完成等非对话写入）。
- **不重复**：每次刷新整体替换快照，不按增量追加，不存在重复条目；测试断言修改镜头后各分类计数不变。

### M3-05 基础 UI 体验

- 延续现有设计语言：沿用 `--workbench*` / `--el-*` 变量、`--ui-radius`、既有字体与 Element Plus 组件，未引入新依赖或组件库。
- 信息层级：eyebrow（分类）→ 标题 → 元信息（最近更新/素材状态）→ 字段小节 → 内容；正文保留换行并自动换行。
- 选中状态、加载状态（「正在读取工程内容…」）、空状态、错误状态、滚动（导航与详情各自滚动）、窄窗口（容器查询 <700px 时导航变横向条、字段单列）、素材预览（含失败原因）均已实现。
- 当前正在查看哪个工程：顶部 `projectHeader` 显示项目名，工程概览标题也显示项目名；当前查看哪类内容：导航分组与详情 eyebrow。
- 顶部/底部为悬浮的视图切换与工具栏预留了内边距，内容滚动不会压在悬浮按钮下。
- 不展示开发内部标识；不增加无实际价值的交互（导航、详情、切换视图、引导按钮、重新读取、建立工程数据）。

---

## 5. 数据联动小结

| 场景 | 机制 |
| --- | --- |
| Agent 执行后如何刷新 | 受控写入工具 `tool` 事件（非 running）或 `done`/`error` → `toonflow:project-updated` → 重新 `GET /api/project/get`（同一时刻只允许一个请求，期间的新事件合并为一次尾随刷新） |
| 对话修改后如何同步 | 同上：修改经新的 Creative Plan → 用户确认 → `executeCreativePlan` / `executeCreativeStep` → 工程落盘 → 事件 → 视图整包替换为最新快照；无需重新打开工程 |
| 项目切换如何隔离 | 组件按 `directory` 重建 + 响应校验（目录 / 请求序号 / 工程 id / revision），旧项目响应丢弃 |
| 刷新和重启如何恢复 | 无持久化缓存，挂载即读取真实 `project.json`；焦点回归与手动「重新读取」兜底 |
| 是否存在缓存一致性限制 | 前端不做工程缓存，因此不存在脏缓存；仍有两处已知边界：① 后台异步渲染（`startEditRender` 之后由服务端完成）只在计划卡轮询、焦点回归或手动重读时反映；② 素材预览按「目录 + 路径 + SHA-256」重新读取，若文件被原地替换且 `project.json` 未更新，会因 SHA-256 不一致而拒绝预览而不是显示旧图 |

---

## 6. 验证结果

证据：`verification/evidence/v2-m3-project-content-workspace-20261223/`（`evidence-manifest.json` 已封存）。Bun 1.4.4，逐文件独立进程；端到端用例使用确定性回环对话服务与本机合成图片模型，不连外网、不调用真实模型。

| 验证 | 结果 |
| --- | --- |
| `verification/m3ProjectContentWorkspace.test.ts`（新增，9 用例） | 9 pass / 0 fail |
| `verification/m2PlanCardProductization.test.ts`（回归） | 5 pass / 0 fail |
| `verification/projectModel.test.ts`（回归，Project Model 未变） | 7 pass / 0 fail |
| `verification/m1RealChatAgent.test.ts`（回归） | 6 pass / 0 fail |
| `bun run --filter '@toonflow/web' typecheck` | exit 0 |
| `apps/web` 生产构建冒烟（`vite build --outDir <TEMP>`，隔离输出目录） | exit 0 |

### 6.1 任务验证场景对照

| 编号 | 场景 | 覆盖方式 | 结果 |
| --- | --- | --- | --- |
| M3-T01 | 空工程正确展示空状态 | 单元：`parseProjectContentState` + `buildContentNavigation` + `resolveNextStep`（空工程 → 5 个空分类 + 「从对话开始创作故事」）；端到端：新建工程首次读取为空 | pass |
| M3-T02 | 创建故事后导航和画布更新 | 端到端：回环对话 → `submitCreativePlanV2` → 确认 → `executeCreativePlan` → `GET /api/project/get` → 导航「故事 1」 | pass |
| M3-T03 | 创建角色后能够浏览角色详情 | 端到端：角色 1（阿纸）；单元：角色导航项标题/摘要 | pass |
| M3-T04 | 创建场景后能够浏览场景详情 | 端到端：场景 1（石阶渡口） | pass |
| M3-T05 | 创建多个镜头后能够逐个查看 | 端到端：两个镜头，按 `order` 排序为「镜头 01 / 镜头 02」 | pass |
| M3-T06 | 镜头详情正确展示关联关系 | 单元 + 端到端：镜头的关联场景、关联角色、产物素材均由引用字段派生；`buildContentRelations` 断言 | pass |
| M3-T07 | 对话修改镜头后视图同步更新 | 端到端：第二次计划（`writeShot` update）→ 确认 → 执行 → 重新读取后镜头描述与导航摘要同步更新，计数不变；单元：`isProjectContentChangedEvent` 断言真实 `executeCreativePlan` 工具事件会触发刷新 | pass |
| M3-T08 | 项目切换不会串用其他项目数据 | 单元：`shouldAcceptProjectContentResponse` / `isStaleProjectContent`；端到端：两个工程各自内容，互不包含对方标题 | pass |
| M3-T09 | 页面刷新后恢复持久化内容 | 端到端：重复读取与重启（新应用实例）后与磁盘 `project.json` 一致 | pass |
| M3-T10 | 不存在的媒体不显示虚假产物 | 单元：`previewModeForAsset`、悬空引用不进入任何关联；端到端：第二个镜头无产物素材、删除素材文件后接口 404 且记录仍在 | pass |
| M3-T11 | 异常或加载失败有明确反馈 | 单元：非法数据结构抛可读错误；端到端：损坏的 `project.json` → 422「工程文件不是有效的 JSON，原文件未修改」 | pass |
| M3-T12 | 窄窗口下布局可用 | **未自动化**：已实现容器查询折叠（<700px 导航横向、字段单列），需负责人在真实桌面验收 | 待人工 |
| M3-T13 | 普通用户界面没有明显内部标识泄漏 | 单元：导航渲染文本不含 id / sha / 路径 / 工程 id | pass |

### 6.2 真实创作闭环是否通过

通过（确定性回环对话服务 + 本机合成图片模型，无外网、无真实媒体 Provider）：

1. 空工程读取 → 空状态 + 「从对话开始创作故事」；
2. 真实对话模型调用 `submitCreativePlanV2` 提交计划；**未确认前工程仍为空，视图不提前显示内容**；
3. 用户确认 → Agent 调用 `executeCreativePlan` → `project.json` 写入故事、1 个角色、1 个场景、2 个镜头，并登记 1 个真实 PNG 素材（文件头与 SHA-256 均校验）；
4. 工程内容视图读到真实数据：导航计数 `[故事 1, 角色 1, 场景 1, 镜头 2, 素材 1]`，镜头 01 关联场景「石阶渡口」、角色「阿纸」与 1 个图片素材，镜头 02 无素材；
5. 真实对话模型再次提交修改计划（`writeShot` update）→ 确认 → 执行 → 视图读到新描述，计数不变、无重复条目；
6. 重新读取与应用重启后内容一致。

---

## 7. 已知限制

### 7.1 不阻断验收

1. **角色/场景的字段结构**：Project Model 只有单个 `description` 字段，外观、性格、背景都写在其中；界面以「角色设定」/「环境描述」一整段展示，未拆分为独立字段（不新增持久化字段）。
2. **镜头级生成状态**：`project.json` 不记录镜头级状态；界面只显示「已关联 N 个产物素材 / 尚未关联产物素材」，并注明本版本不记录单独生成状态。
3. **素材元信息**：素材只有 `kind`、`path`、可选 `mimeType`/`sha256`、`origin`、`derivedFrom`；不显示尺寸、时长、大小。
4. **后台异步渲染**：`startEditRender` 之后的成片由服务端异步完成，工程视图依赖计划卡轮询、窗口焦点回归或手动「重新读取」反映，没有新增轮询。
5. **真实桌面 UI 走查未做**：M3-T12 窄窗口布局、选中态、滚动、素材预览（尤其视频播放器与音频控件）、视觉层级需负责人在真实桌面验收。
6. **「建立工程数据」按钮**：仅在 `project.json` 尚不存在时显示，调用既有 `POST /api/project/initialize`（独占创建）。对较早创建、没有 `project.json` 的项目，这是用户显式点击的初始化入口。
7. **既有行为**：多个验证文件在同一 bun 进程连续执行会互相影响 `TOONFLOW_DATA_DIR`（既有约定：逐文件独立进程）。

### 7.2 需要负责人决策

1. 是否接受「角色/场景仅一段设定描述」「镜头不显示单独生成状态」作为 M3 的最终表达（如需要拆分字段，将触及 Project Model 与持久化契约，属于新范围）。
2. 是否接受「引导只填对话草稿」作为下一步引导的交互口径。
3. 下一步时点：M4（品牌清理 / i18n）、剪辑计划卡产品化、R4 构建与干净机验收。

### 7.3 后续 M4 / R4（本轮未启动）

- M4：全局品牌清理、完整 i18n 接入、其余工程化文案（含剪辑计划卡 PMB-06）仍为后续范围。
- R4：隔离构建、工程安全验证、正式安装包与干净机验收仍为后续范围。
- U5-L3 / L4 / L5 继续暂缓。

---

## 8. 安全与工程边界声明

| 项目 | 结论 |
| --- | --- |
| 是否修改项目数据持久化契约 | **否**。`project.json` 格式、`schemaVersion`、字段集合、revision 语义均未改动；未新增字段、未迁移、未写回工程（项目内容视图全程只读） |
| 是否修改 M1/M2 已验收能力 | **否**。工具白名单、Schema、授权与确认机制、计划生命周期、`revision`/`contentVersion` 语义、执行链路均未改；只在既有工具完成事件与计划状态上追加了「派发一个 window 事件」与「填草稿」两处展示层联动 |
| 是否开放真实图片/视频 Provider | **否**。策略白名单仍只有 `chat`；`modelCatalog/controlledExecution.ts` 未改；引导文案明确说明媒体能力受限 |
| 是否修改 U2–U4 | **否**。授权架构、联网验证策略、设备上限、受限状态、Local Server 授权保护均未触碰 |
| 是否执行正式安装包构建 | **否**。只做了 `apps/web` 生产构建冒烟，且输出到隔离临时目录；`toonflow/build/**` 下既有构建与验收产物未被写入或清理 |
| 是否影响其他开发者既有工作 | **否**。开工前 650 项未提交/未跟踪改动全部保留；本轮对 5 个受跟踪文件的改动均为增量：删除行只有本轮自己新增后又调整的行，以及 2 处原有单行被等价展开（`conversation.vue` 的 `defineExpose` 列表、`creativePlanCard.vue` 的计划状态 `watch`），原有内容全部保留 |
| 是否执行 Git commit/push | **否**（也未执行 reset / clean / restore / checkout / stash / rebase / merge） |
| 是否调用真实模型或外发素材 | **否**。验证只用回环 HTTP 合成对话服务与本机合成图片适配器；未联网 |
| 是否改动 `verification/` 之外的产品外目录 | 仅新增 `verification/m3ProjectContentWorkspace.test.ts`、证据目录，并追加 `verification/README.md` 说明 |

### 8.1 明确未执行的事项

- 未构建正式安装包、未安装、未做干净机验收（R4 / M5）。
- 未做真实桌面 UI 走查（需负责人）。
- 未执行 M1/M2 全套回归矩阵与 U2–U4 完整验收矩阵（按要求只做定向回归）。
- 未改动 `@toonflow/server` / `@toonflow/desktop`，未重跑其类型检查。
- 未调用真实 LLM 或任何真实媒体 Provider。

```text
EVIDEO_V2_PRODUCT_MATURITY_M3_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE
```
