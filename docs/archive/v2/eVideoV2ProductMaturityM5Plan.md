# eVideo V2.0 产品成熟度 M5 实施计划与实施记录

任务编号：`EVIDEO-V2-PRODUCT-MATURITY-M5-IMPLEMENTATION`

日期：2026-12-23（Asia/Shanghai）　分支：`V1.0.0.0_dev`　基线 HEAD：`aeab5405adaf485846fe57a980b515734db00d8e`

最终状态：`EVIDEO_V2_PRODUCT_MATURITY_M5_ACCEPTED_WITH_KNOWN_LIMITATIONS`

> **2026-12-24 负责人正式验收（`EVIDEO-V2-M5-OWNER-ACCEPTANCE`）**：负责人正式接受 M5，附已知限制，最终状态更新为 `EVIDEO_V2_PRODUCT_MATURITY_M5_ACCEPTED_WITH_KNOWN_LIMITATIONS`。完整决策见 `docs/eVideoV2M5OwnerAcceptanceRecord.md` 与本文件第 13 节；第 1–12 节及下方旧注保持为历史记录。

本文件是本轮**唯一**新增的 M5 文档：记录负责人已批准的 M5 决策、工作包与文件所有权、实施状态与已知限制。M5 基线调查沿用 `docs/eVideoV2ProductMaturityBaseline.md`（第 1–16 节）与 `docs/eVideoV2ProductMaturityM4Report.md`，本轮不重复新建基线调查报告，也不改写任何已验收阶段的结论。

> 2026-12-23 第二轮（`EVIDEO-V2-M5-TOUR-RESUME-AND-DESKTOP-ACCEPTANCE-PREP`）：按负责人最新决策完成 D3 异常中断恢复的最小收尾、确认 D2 同名文件策略并准备真实桌面走查清单，记录在**第 10 节**；第 1–9 节保持原样（历史记录），被第 10 节修订的地方在正文中标注。另新增独立走查清单 `docs/eVideoV2M5DesktopAcceptanceChecklist.md`（清单不是报告，不重复本文件的实施记录）。

> 2026-12-23 第三轮（`EVIDEO-V2-M5-ACCEPTANCE-DEFECT-CLOSURE`）：按 `EVIDEO-V2-M5-REAL-DESKTOP-ACCEPTANCE` 的缺陷清单做最小修复（D-01/D-02 两条 P1，D-03/D-04/D-07 三条 P2，D-05 只调查、D-06 记录为 P3 限制），记录在**第 11 节**；缺陷修复报告见 `docs/eVideoV2M5AcceptanceDefectClosureReport.md`。第 1–10 节保持原样（历史记录）。**M5 仍未正式接受**：最终状态仍为 `EVIDEO_V2_PRODUCT_MATURITY_M5_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`，缺陷修复轮状态为 `EVIDEO_V2_PRODUCT_MATURITY_M5_DEFECT_CLOSURE_COMPLETE_PENDING_REAL_DESKTOP_RETEST`。

---

## 1. 范围与边界

本轮是 V2.0 产品成熟度路线的连续实施，只补齐「首次进入 → 自然语言创作 → 项目内容查看 → 素材管理 → 剪辑 → 成片交付」之间影响普通用户完成作品的体验断点。

本轮**未做**（按任务要求）：真实图片 / 视频 / 识图 / 转写 Provider 开放；完整素材管理器；专业多轨剪辑器；复杂转场 / 关键帧 / 变速 / 专业音频；Agent 或 Project Model 重构；服务端恢复机制重做；U2–U4 授权服务扩展；跨设备导览状态同步；R4 安装发布验收；U5-L3/L4/L5；与 M5 无关的代码清理与治理。

未修改 Project Model 与 `project.json` 契约，未修改计划生命周期 / 确认 / 替代 / 幂等 / 审批摘要，未修改 `stopAgent` / `cancel` / 渲染安全边界，未修改工具白名单与真实模型能力边界，未新增任何第三方依赖。

---

## 2. 开工前基线记录（保护边界）

开工前重新核实（不假设工作区与历史基线一致）：

| 项 | 实际值 |
| --- | --- |
| 当前分支 | `V1.0.0.0_dev` |
| HEAD commit | `aeab5405adaf485846fe57a980b515734db00d8e` |
| 上游分支 | `origin/V1.0.0.0_dev`（本地领先 9 个提交，未 fetch） |
| 工作区条目 | 691 项：**107 项已修改未暂存** + **584 项未跟踪**（`--untracked-files=all`） |
| staged / stash | staged 0；stash 0；单 worktree |
| 并发修改 | 未发现其他 Codex Agent 或开发者正在修改仓库：最近 90 分钟窗口内 `toonflow/apps`、`toonflow/packages`、`docs`、`verification` 的最新写入为 19:28:34（M4 报告），开工时（20:06）无新增写入；进程清单中无新的编辑会话 |
| M5 基线调查 | `docs/eVideoV2ProductMaturityBaseline.md`（第 1–16 节，含 M1–M3 状态回写） |
| 引用的既有实施报告 | `docs/eVideoV2M1RealLlmCreativeAgentReport.md`、`docs/eVideoV2M2PlanCardProductizationReport.md`、`docs/eVideoV2M3ProjectContentWorkspaceReport.md`、`docs/eVideoV2ProductMaturityM4Report.md` |
| 既有证据 | `verification/evidence/` 30 个目录（至 M4），全部原样保留；本轮新增第 31 个 `v2-m5-product-maturity-20261223` |
| 工具链 | 锁定 `D:\DevHome\.bun\versions\1.4.4\bun.exe`（bun 1.4.4）；Node v24.19.0（本轮未用于新增验证） |

保护执行结果：

- 未执行 `git reset` / `clean` / `restore` / `checkout` / `stash` / `rebase` / `merge` / `commit` / `push`。
- 开工前保存 `git status --porcelain=v1 --untracked-files=all` 快照，收尾逐项比对：只出现本轮新增 / 修改的路径（清单见第 5 节），未删除、清理、回滚或覆盖任何既有未提交工作。
- 未改动正式安装包（`out/**`）与既有证据目录；Web 构建冒烟输出到系统临时目录，`toonflow/build/web`、`toonflow/build/desktop` 时间戳保持 17:19 未变。
- 未启动正式桌面、未安装、未联网、未调用真实模型、未读取正式用户项目。

---

## 3. 负责人已批准的 M5 决策（记录）

| 决策 | 内容 | 本轮落实 |
| --- | --- | --- |
| D1 计划修改语义 | 保留 M2 已接受的计划生命周期与替代关系；只调整用户可见文案与认知表达：明确区分「计划内容调整」与「实际项目内容修改」；不重开 approval / revision / 并发 / 幂等 / 执行链路 | WP2：`creativePlanCard.vue` 新增编辑态与只读态说明、「保存计划说明」按钮、保存提示明确“项目内容未被修改”；M2 的确认 / 拒绝 / 替代 / 执行链路未改 |
| D2 本机视频素材登记 | 把现有本机用户视频登记 API 接入 Web 界面；复用现有安全 API、项目范围与素材校验；说明登记后如何被项目使用；登记结果在项目素材视图呈现；处理取消 / 无效文件 / 重复 / 失败 / 成功；不建完整素材管理器、不开放真实媒体 Provider、不改素材数据契约 | WP2：`localVideoRegisterDialog.vue` + `lib/localVideoRegistration.ts`；写入走既有 `PUT /api/workspaces/files/write`（独占），登记走既有 `POST /api/project/registerAsset` |
| D3 新手导览状态 | 本机设备级持久化；每个 campaign 独立 ID / revision / 完成状态 / 跳过状态；手动重播不重置自动播放记录；不扩展 U2–U4；文档记录不支持跨设备同步；不得描述为账号级同步 | WP5：`lib/tour/state.ts`（`localStorage` 键 `evideo.tour.state.v1`）+ 本文件第 6 节限制说明 |
| D4 Interactive Onboarding | 产品级交互式新手引导：首批 home / workspace / plan / edit；TourHost 在 App 根级跨路由存活；campaign 独立 ID / revision / 步骤 / 状态；只有首次引导或明确配置的重大功能更新才自动触发；普通 bugfix / 版本升级不触发；跳过当前不影响未来；支持上一步 / 下一步 / 跳过 / 完成 / 主动重播；支持导航、面板展开、滚动与定位；窗口缩放 / 目标不可见 / 不存在 / 导航失败有安全恢复；文案接入现有 i18n；交互锁不得只依赖 inert | WP5：`lib/tour/*`（types / state / campaigns / controller / lock / index）+ `components/tour/TourHost.vue` + `App.vue` 根级挂载 + `guideBook.vue` 重播入口 |
| D5 窗口行为 | 允许最小化与正常关闭；导览期间禁止业务操作；关闭沿用现有退出确认，不新增与生命周期冲突的窗口控制 | WP5：退出确认弹窗标记 `data-tour-keep`，导览期间仍可操作；未新增任何窗口控制逻辑 |
| D6 项目卡片进度 | 项目卡片进度暂缓为 P2；M5 优先补齐项目内容视图中的成片是否存在、剪辑计划状态、渲染中 / 成功 / 失败 / 中断状态、成片预览与交付入口；不为项目卡片进度引入新项目状态模型 | WP3：`projectOutputPanel.vue` + `lib/projectEditOutputs.ts` + `lib/useProjectEditOutputs.ts`（只读现有剪辑计划与渲染状态） |
| D7 验收与构建 | 真实桌面走查；R4 独立安排，不与安装包 / 干净机 / 发布验收混为一谈 | 本轮只做定向测试、类型检查、隔离构建冒烟与证据；真实桌面走查待负责人安排 |

---

## 4. 工作包、文件所有权与实施顺序

实施顺序（依赖优先）：WP1 → WP2（D1/D2）→ WP3（依赖 WP2 的内容视图）→ WP4 → WP5 引擎 → WP5 campaign 页面接入 → WP6 验证与文档。

文件所有权（同一文件只由一个工作包修改）：

| 工作包 | 主要文件（本轮新建或修改） |
| --- | --- |
| WP1 首次进入与空工程启动 | `components/studio/homeComposer.vue`、`components/studio/draftComposer.vue`、`lib/homeDirectoryPreference.ts`（新）、`pages/home/index.vue` |
| WP2 计划与素材表达（D1/D2） | `components/agent/creativePlanCard.vue`、`lib/projectModel.ts`、`lib/localVideoRegistration.ts`（新）、`pages/workspace/panels/content/localVideoRegisterDialog.vue`（新） |
| WP3 成片与作品状态 | `lib/projectEditOutputs.ts`（新）、`lib/useProjectEditOutputs.ts`（新）、`lib/editModel.ts`、`pages/workspace/panels/content/projectOutputPanel.vue`（新）、`pages/workspace/panels/content/projectContentWorkspace.vue` |
| WP4 恢复与中断 UX | `components/agent/conversation.vue`、`components/agent/index.vue`、`components/studio/projectChat.vue`、`pages/workspace/index.vue` |
| WP5 Interactive Onboarding | `lib/tour/types.ts`、`lib/tour/state.ts`、`lib/tour/campaigns.ts`、`lib/tour/controller.ts`、`lib/tour/lock.ts`、`lib/tour/index.ts`（均新建）、`components/tour/TourHost.vue`（新）、`App.vue`、`components/desktopQuit.vue`、`components/studio/guideBook.vue`、`components/agent/creativePlanCard.vue` / `editPlanCard.vue`（仅 `data-tour` 锚点与挂载通知）、`pages/workspace/index.vue`（仅导览面板准备监听） |
| WP6 验证与文档 | `verification/m5ProductMaturity.test.ts`（新）、`verification/README.md`、`docs/eVideoV2ProductMaturityM5Plan.md`（本文件，新）、`docs/eVideoV2ImplementationPlan.md`、`docs/eVideoV2ProductStrategyAndRoadmap.md`、`verification/evidence/v2-m5-product-maturity-20261223/**` |
| i18n（跨工作包） | `toonflow/packages/i18n/src/locales/zhCn.json`、`en.json`、`messageSources.json`（由 `extract` 重新生成 + 手工补英文） |

> 说明：本轮没有把任务拆成多个并行子 Agent。原因是 30 余个目标文件全部落在同一个 `apps/web` 前端包内、共享 `App.vue` / `pages/workspace/index.vue` / `creativePlanCard.vue` / i18n 字典这几个交叉点，并行写同一文件的风险高于收益；实际按上面的依赖顺序单线实施，并在每步后用 `vue-tsc` 与定向测试校验。

---

## 5. 实施状态

### WP1 首次进入与空工程启动（完成）

实际实现：

1. **首页预检**：`homeComposer.vue` 增加状态区。没有选择项目文件夹时说明“AI 创作的内容会保存到你选择的项目文件夹里”并给出「选择项目文件夹」按钮；已选文件夹但没有可用对话模型时，用 `chatCatalog.state === "empty"` 判定并给出「前往模型设置」（打开既有 `modelCatalog` 面板）。
2. **`homeDirectory` 持久化与恢复**：新增 `lib/homeDirectoryPreference.ts`（本机 `localStorage` 键 `evideo.home.directory.v1`，拒绝控制字符与超长值）。首页挂载时恢复上次选择，并**先调用既有 `/api/workspaces/check` 校验**；目录已不可用时清除记录并回到初始提示。选择变化时写入；用户被清空时移除。
3. **提交前反馈**：没有项目文件夹时除了提示还会把焦点移到项目选择按钮。
4. **非空目录**：新建项目遇到非空文件夹不再只给一句警告，而是说明原因并提供唯一可继续的动作（「打开这个文件夹」/「重新选择文件夹」）；确认后按打开已有项目继续。
5. **空工程创建反馈**：空文件夹创建成功后给出「已创建新项目：{名称}」成功反馈。

未改：项目存储与数据契约、`/api/workspaces/check`、`/api/project/initialize`、`workspacePicker`。

### WP2 计划与素材表达（D1 / D2，完成）

实际实现：

1. **D1 计划修改语义**（`creativePlanCard.vue`）：
   - 编辑态顶部新增说明：这里只调整计划的标题、目标和步骤说明；保存后计划说明更新并需要重新确认；不会修改故事正文、角色设定、场景或镜头内容；要改这些内容请在对话里重新提交一份新计划。
   - 只读态新增提示：「修改计划」只调整计划本身的标题、目标和步骤说明……要改这些内容，请在对话中重新提交一份新计划；「修改计划」按钮加 tooltip。
   - 按钮文案 `保存修改` → `保存计划说明`；保存成功提示改为“计划说明已更新……项目里的故事、角色、场景和镜头内容没有被修改”。
   - 未触碰 `savePlanEdits` 语义、确认 / 拒绝 / 采用、`supersedes` / `supersededBy`、`contentVersion` 与内部 `revision`。
2. **D2 本机视频登记**：
   - 项目内容导航的「素材」分组下新增「登记本机视频」入口（`projectContentWorkspace.vue`）。
   - `localVideoRegisterDialog.vue`：选择本机视频文件（`video/*` 与常见扩展名，≤ 100 MB、非空、文件名合法）→ 以**独占写入**放进项目内 `assets/videos/<名字>`（重名自动 `-2`、`-3`）→ 调用既有 `POST /api/project/registerAsset`（只提交 `directory` / `baseRevision` / `path`）。也支持登记项目里已有但尚未登记的候选视频（列表只读，跳过 `.agent` 与 `.evideo-render`）。
   - 反馈：取消（不写入任何文件）、无效文件（空文件 / 超限 / 非视频 / 文件名非法，逐条原因）、重复登记（409「已登记」→“这个视频已经登记为项目素材了，无需重复登记”）、并发（409 revision →“请重新读取后再登记”）、文件缺失（404）、其它 4xx/5xx 原文或兜底、成功（提示并重新读取工程、自动选中新素材）。
   - 写入成功但登记失败时如实说明“已复制到项目（路径），但还没有登记为素材：原因”，不自动删除用户文件。
   - 用户能理解登记后的用途：对话框首段说明“登记后它会出现在左侧「素材」里，可以在剪辑计划中选作片段素材；不会上传到任何地方，也不会修改视频内容”。

未改：`registerAsset` 服务端契约与校验（仍由服务端决定 `kind` / `mimeType` / `sha256` / `origin` / revision），未新增字段，未开放任何真实媒体 Provider。

### WP3 成片与作品状态（D6，完成）

实际实现：

1. `lib/projectEditOutputs.ts`：把既有剪辑计划整理成用户可见阶段（无计划 / 草稿 / 等待确认 / 已批准 / 渲染中 / 成功 / 失败 / 中断 / 已取消），渲染中显示进度百分比，失败与中断给用户语言原因（`EDIT_RENDER_INTERRUPTED` 有专门说明），并给出「成片是否存在」（必须 `status === succeeded` 且有 `outputAssetId`）。
2. `lib/useProjectEditOutputs.ts`：只读 `GET /api/editing/plans/list`（服务端已 `reconcileRenderJobs`），仅对渲染中的计划补读 `plans/get` 取进度；渲染中每 2 秒轮询，**渲染结束后派发 `toonflow:project-updated`** 让项目内容视图自动重读工程（成片素材此时才出现在 `assets` 里）；刷新 / 重启 / 重新进入都从服务端重读，不缓存、不做乐观更新、不自动批准 / 重试 / 修改计划。
3. `projectOutputPanel.vue`：项目内容「工程概览」中的成片区。展示当前阶段与说明、渲染进度、成片预览（复用 `projectAssetPreview`，按登记 SHA-256 校验）、「另存成片…」「在文件夹中定位」「导出项目 ZIP」；成片素材在工程里找不到时如实说明“不会自动重新生成”；其它历史剪辑计划列出阶段。

未改：EditPlan schema、审批摘要、`renderJob` 状态机、FFmpeg Worker、`reconcileRenderJobs`（服务端仍是唯一恢复来源）；未新增项目状态模型，未改项目卡片（D6 暂缓为 P2）。

### WP4 恢复与中断 UX（完成）

实际实现：

1. **刷新 / 重启后的明确提示**（`conversation.vue`）：会话快照 `running === true` 时提示“上一次回复仍在进行中，界面刷新后无法显示实时进度”，并提供「重新读取对话」（`GET /api/agent/get`，重新载入消息、`running`、`runId`、统计与上下文）；最后一条助手消息仍处于 `streaming` 时提示“上一次回复没有正常结束（应用刷新或重启导致中断）”，并说明可以重新发送。复用服务端既有的 `running` 与中断语义，不在前端重做对账。
2. **离开工作区前的确认**（`pages/workspace/index.vue` + `agent/index.vue` / `conversation.vue` / `projectChat.vue` 暴露 `isGenerating()`）：`checkLeave` 在保存前先判断是否有生成在进行；有则弹出「停止生成并离开？」（留在工作区 / 停止生成并离开）。选择留在工作区时完全不改变生成状态；选择离开后沿用既有 `stopProject` → `stopAgent` 语义。
3. `isGenerating()` 只读，不改变任何取消、停止或幂等语义。

未做（按要求）：不重复实现服务端 Creative Plan / renderJob 重启对账；不改变 `stopAgent` / 取消语义。

### WP5 Interactive Onboarding（D3 / D4 / D5，完成）

实际实现（引擎）：

1. `lib/tour/types.ts`：campaign / step / 结束原因 / 目标可用性类型。
2. `lib/tour/state.ts`：设备级持久化。键 `evideo.tour.state.v1`；每个 campaign 独立保存 `revision`、`completedRevision`、`skippedRevision`、`autoShownRevision`、时间戳与 `manualReplays`；`shouldAutoStart` 只看该 campaign 自己的 revision 与状态；`recordManualReplay` 不改写完成 / 跳过 / 自动播放记录；坏数据或版本不符退回空状态。
3. `lib/tour/campaigns.ts`：四个 campaign（`home` / `workspace` / `plan` / `edit`，各 `revision: 1`，kind `firstRun`，各 4–5 步，文案用 `msg\`\`` 交给现有 i18n）。另有独立的功能更新导览登记表 `featureCampaigns`（本轮为空，`registerFeatureCampaign` 只接受 `featureUpdate`、校验 ID / revision / 步骤与重复 ID）。
4. `lib/tour/controller.ts`：与 Vue / DOM 无关的状态机；`start` / `next` / `previous` / `skip` / `finish` / `targetLost` / `dispose`；进入步骤前先 `prepare`（导航 / 展开面板），再 `locate`（ready / missing / hidden）；不可用步骤自动跳过，全部不可用则安全结束且不记录完成或跳过。
5. `lib/tour/lock.ts`：交互锁四层组合——遮罩与高亮层接收指针事件（不透传业务点击）、导览宿主之外的整棵 DOM 置 `inert` + `aria-hidden`、focus trap（Tab / Shift+Tab 在气泡内循环，外部 `focusin` 拉回）、window 捕获阶段的 capture guard（指针 / 滚轮 / 触摸 / 拖放 / 键盘 / 输入 / 提交等 28 类事件）。`release()` 移除全部监听、恢复 `inert` / `aria-hidden` 原值并恢复原焦点（不可用时回退）。`data-tour-keep` 区域（退出确认弹窗）在导览期间保持可用。
6. `components/tour/TourHost.vue`：挂在 `App.vue` 根级（跨路由存活）；只有活动时才渲染遮罩 / 高亮 / 气泡与交互锁。负责：按 `data-tour` 锚点定位、必要时 `scrollIntoView({block:"center"})`、`ResizeObserver` + `resize` + 捕获期 `scroll` 重新定位、气泡按 placement 夹取在视口内、`targetLost()` 安全恢复、`role="dialog"` + `aria-modal="true"` + 焦点落在气泡、Esc 跳过、自动开始判定（`shouldAutoStart` + 必须打开项目 + **首步主锚点必须存在**）、`evideo:tour-anchor` 事件触发重试、手动重播入口。
7. `lib/tour/index.ts`：对页面暴露 `startTour` / `registerTourStarter` / `tourReplayMenu` / `tourActive` / `tourPrepareEvent` / `tourAnchorEvent`。

实际实现（页面接入）：

| campaign | 锚点（`data-tour`） | 接入文件 |
| --- | --- | --- |
| home | `home-composer`、`home-project-picker`、`home-model`、`home-open-canvas` | `homeComposer.vue`、`draftComposer.vue` |
| workspace | `content-nav`、`content-detail`、`main-view-switch`、`drawer-tabs`、`workspace-return` | `projectContentWorkspace.vue`、`pages/workspace/index.vue` |
| plan | `creative-plan-card`、`plan-steps`、`plan-actions`、`plan-edit`（回退锚点 `drawer-tabs`） | `creativePlanCard.vue` |
| edit | `edit-plan-card`、`edit-clips`、`edit-actions`、`edit-output`（回退锚点 `drawer-tabs`） | `editPlanCard.vue` |

导航与面板展开：`TourHost` 先按步骤 `route` 切路由，再派发 `evideo:tour-prepare`（`panel: chat | content`），`pages/workspace/index.vue` 收到后展开 AI 创作抽屉或切回项目内容视图；随后等待锚点可见（最多 2.5 秒）。计划卡 / 剪辑卡挂载时派发 `evideo:tour-anchor` 触发自动开始判定。

重播入口：工作台帮助面板（`guideBook.vue`）新增「新手导览」区，列出四个 campaign 的重播按钮；`tourActive` 期间禁用。

### WP6 验证与文档（完成）

见第 6 节。新增 `verification/m5ProductMaturity.test.ts`（11 项）；更新 `verification/README.md`、本文件、`docs/eVideoV2ImplementationPlan.md`（顶部状态行 + 第十八部分）、`docs/eVideoV2ProductStrategyAndRoadmap.md`（第 37 章）；新增证据目录 `verification/evidence/v2-m5-product-maturity-20261223/` 并 `seal` / `verify-manifest`。

### 本轮修改文件清单

新增（16 个源码 / 验证文件 + 1 个证据基线文件）：

`toonflow/apps/web/src/lib/tour/types.ts`、`state.ts`、`campaigns.ts`、`controller.ts`、`lock.ts`、`index.ts`；`toonflow/apps/web/src/components/tour/TourHost.vue`；`toonflow/apps/web/src/lib/localVideoRegistration.ts`、`projectEditOutputs.ts`、`useProjectEditOutputs.ts`、`homeDirectoryPreference.ts`；`toonflow/apps/web/src/pages/workspace/panels/content/localVideoRegisterDialog.vue`、`projectOutputPanel.vue`；`verification/m5ProductMaturity.test.ts`；`verification/evidence/v2-m5-product-maturity-20261223/**`；`docs/eVideoV2ProductMaturityM5Plan.md`（本文件）。

修改（既有未提交文件）：

`toonflow/apps/web/src/App.vue`、`components/desktopQuit.vue`、`components/agent/conversation.vue`、`components/agent/index.vue`、`components/agent/creativePlanCard.vue`、`components/agent/editPlanCard.vue`、`components/studio/homeComposer.vue`、`components/studio/draftComposer.vue`、`components/studio/guideBook.vue`、`components/studio/projectChat.vue`、`pages/home/index.vue`、`pages/workspace/index.vue`、`pages/workspace/panels/content/projectContentWorkspace.vue`、`lib/editModel.ts`、`lib/projectModel.ts`；`toonflow/packages/i18n/src/locales/zhCn.json`、`en.json`、`messageSources.json`；`verification/README.md`、`docs/eVideoV2ImplementationPlan.md`、`docs/eVideoV2ProductStrategyAndRoadmap.md`。

未改：`toonflow/apps/server/**`、`toonflow/apps/desktop/**`、`toonflow/packages/**`（i18n 字典除外）、`toonflow/bun.lock`、`toonflow/apps/web/package.json`、Project Model schema、EditPlan schema、任何 U2–U4 授权代码。

---

## 6. 验证结果与证据

工具：Bun 1.4.4；逐文件独立进程；未联网、未调用真实模型、未启动正式桌面。

| 验证 | 结果 |
| --- | --- |
| `verification/m5ProductMaturity.test.ts`（新增） | 11 pass：D3 状态隔离 / 手动重播 / 跳过 / 版本升级不触发；D4 控制器导航与目标缺失恢复；D4 功能更新登记机制；D4 交互锁与宿主源码约束；D1 计划卡语义文案；D2 前端规则 + 服务端登记 API 端到端；D6/WP3 阶段映射与自动刷新；WP4 恢复提示与离开确认；WP1 首次进入；i18n 覆盖与回退 |
| `verification/m4BrandCopyI18n.test.ts` | 4 pass |
| `verification/m2PlanCardProductization.test.ts` | 5 pass |
| `verification/m3ProjectContentWorkspace.test.ts` | 9 pass |
| `verification/m1RealChatAgent.test.ts` | 6 pass |
| `verification/projectModel.test.ts` | 7 pass |
| `verification/m0Migration.test.ts` | 6 pass |
| `verification/editing.test.ts` / `editingC3.test.ts` | 12 / 4 pass |
| `verification/creativePlanV2.test.ts` / `creativeRuns.test.ts` | 20 / 21 pass |
| `bun run --cwd toonflow/packages/i18n typecheck` | exit 0 |
| `bun run --cwd toonflow/apps/web typecheck` | exit 0 |
| `bun run --cwd toonflow/apps/server typecheck` | exit 0 |
| `bun run --cwd toonflow/apps/desktop typecheck` | exit 0 |
| Web 生产构建冒烟（隔离临时输出） | exit 0；1151 个文件、36,368,885 bytes；9.49 s；仅有既有大 chunk 提示 |
| i18n 抽取 | `bun run --cwd toonflow/packages/i18n extract` → 5854 条消息；`en.json` 4802 → 4918 键；M5 新增界面定向 0 缺译 |

证据目录：`verification/evidence/v2-m5-product-maturity-20261223/`（`data/` 基线、工具链、测试汇总；`logs/` 逐项原始输出；`evidence-manifest.json` 已 `seal` 并 `verify-manifest` 通过）。

---

## 7. 已知限制（Known Limitations）

1. **导览状态是本机设备级，不是账号级**：只存在当前 Windows 用户配置的 `localStorage`（`evideo.tour.state.v1`），不写项目、不写服务端、不上传。**当前不支持跨设备同步**；换机、清空浏览器数据或重装后需要重新看导览。不得把该状态描述为账号级同步（D3）。
2. ~~**自动播放每个 campaign 每个 revision 只触发一次**：中途退出（未完成也未跳过）不会在下次启动重复自动弹出，可从「帮助 → 新手导览」手动重播。这是为避免反复打扰的取舍。~~ **已在第 10 节按负责人新决策修订**：异常中断改为「下次合适时机恢复未完成的那一步」；完成、跳过仍不再自动播放。
3. **plan / edit campaign 依赖真实计划卡**：没有创作计划或剪辑计划时，这两个 campaign 的自动播放不会触发（首步主锚点不存在），手动重播会用 AI 创作面板作为回退锚点并显示同一步骤说明。计划卡在对话历史里滚动到视口外时，导览只对可见锚点生效。
4. **导览不覆盖 V1 画布节点编辑**：本轮锚点只覆盖 M3–M5 的内测工作台主路径（首页、项目内容、AI 创作、计划卡、剪辑卡）。
5. **交互锁的边界**：`inert` + focus trap + capture guard 针对页面内输入；操作系统级窗口操作（最小化、关闭、Alt+F4）不受影响，正常关闭仍走既有退出确认弹窗（`data-tour-keep` 保证其可操作）。导览期间不会拦截系统级快捷键。
6. **D6 项目卡片进度仍为 P2**：首页/项目列表的卡片不显示成片或渲染进度；本轮只在项目内容视图补齐成片状态（未新增项目状态模型）。
7. **成片状态依赖服务端对账**：`plans/list` 每次都会触发 `reconcileRenderJobs`；渲染进度只在项目内容视图可见时每 2 秒轮询，视图不可见时依赖窗口焦点回归或手动刷新。
8. **本机视频登记的范围**：只登记单个视频文件（≤ 100 MB），不做批量、不做素材管理（改名 / 删除 / 标签 / 元数据）；不读取视频尺寸与时长（素材数据契约未改）；同名文件以 `-2`、`-3` 区分，不覆盖已有文件。（第二轮补充：目标名避让范围与并发撞名处理见第 10.3 节。）
9. **离开确认只覆盖「正在生成」**：没有生成时不弹确认（仍保留既有保存失败确认）；`toReview`（进入评审）路径不弹停止确认。
10. **i18n**：M5 新增文案已补齐英文，其他语言沿用既有“回退英文”策略，未逐条翻译；隐藏 / 不可达面板中的 Toonflow 字典（PMB-16）仍未清理（M4 已知限制延续）。
11. **未做真实桌面走查**：导览遮罩 / 高亮 / 气泡定位、窄窗口、缩放恢复、面板展开、计划卡与剪辑卡步骤、成片面板预览与交付按钮、本机视频登记对话框均只做了类型检查、定向测试与 Web 构建冒烟，**必须由负责人在真实 Windows 桌面验收**；本轮证据不能替代安装或桌面验收。（第二轮已准备可直接执行的走查清单：`docs/eVideoV2M5DesktopAcceptanceChecklist.md`，仍待负责人执行。）
12. **未构建安装包、未安装、未做干净机验收**：R4 独立安排（D7）；本轮未启动 U5-L3/L4/L5。

---

## 8. 需要负责人决策 / 确认的事项

1. 是否接受 D1 的最终文案口径：计划卡「修改计划」= 只改计划说明，内容修改一律回到对话重新提交新计划。
2. 是否接受 D2 的登记路径：本机视频先独占写入项目内 `assets/videos/`，再由既有 `registerAsset` 登记；以及 100 MB 单文件上限与同名自动后缀策略。
3. ~~是否接受 D3 的取舍：每个 campaign 每个 revision 只自动弹出一次，中途退出不重复自动弹出（可手动重播）。~~ 负责人已给出新的 D3 语义（未开始自动启动 / 异常中断恢复 / 完成与跳过不再自动播放 / 手动重播不改变自动播放状态），已在第 10.2 节落实。
4. 是否接受 plan / edit campaign 的“首步主锚点不存在就不自动播放、手动重播回退到 AI 创作面板”的行为。
5. 真实桌面走查（M5 功能验收）与 R4 的排期。走查清单已准备：`docs/eVideoV2M5DesktopAcceptanceChecklist.md`（待负责人安排）。

---

## 9. 结束确认

- 未执行 `git reset` / `clean` / `restore` / `checkout` / `stash` / `rebase` / `merge` / `commit` / `push`；未清理工作区。
- 既有未提交工作（U2–U5-L2、M1–M4、基线文档与证据）原样保留；本轮新增 / 修改路径见第 5 节。
- 既有 M1–M4 能力未受影响：M1/M2/M3/M4 定向回归、项目模型、M0、编辑与创作计划回归全部通过。

```text
EVIDEO_V2_PRODUCT_MATURITY_M5_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

---

## 10. 收尾（第二轮）：D3 异常中断恢复、D2 同名文件冲突策略与真实桌面验收准备

任务编号：`EVIDEO-V2-M5-TOUR-RESUME-AND-DESKTOP-ACCEPTANCE-PREP`　日期：2026-12-23（Asia/Shanghai）

最终状态（不变）：`EVIDEO_V2_PRODUCT_MATURITY_M5_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

本轮只做负责人最新决策要求的最小收尾：**不重做已完成的 M5 工作包（WP1–WP6）**，不改 campaign ID / revision / 步骤文案、不改设备级持久化键 `evideo.tour.state.v1`、不引入账号级同步、不扩展 U2–U4、不构建安装包、不启动 R4、未 commit / push。

### 10.1 开工前基线（第二轮）

| 项 | 实际值 |
| --- | --- |
| 分支 / HEAD / 上游 | `V1.0.0.0_dev` / `aeab5405adaf485846fe57a980b515734db00d8e` / `origin/V1.0.0.0_dev`（ahead 9，未 fetch） |
| 工作区条目 | 731 项：109 已修改未暂存 + 622 未跟踪（`--untracked-files=all`）；staged 0、stash 0、单 worktree |
| 最近写入 | 20:23:26（本文件，M5 第一轮）；30 分钟窗口内无其他写入者、无并发会话 |
| 工具链 | 锁定 `D:\DevHome\.bun\versions\1.4.4\bun.exe`（Bun 1.4.4，SHA-256 `CB1D8E65…93C244`）；Node v24.19.0（未用于验证） |
| 保护 | 未执行 `git reset` / `clean` / `restore` / `checkout` / `stash` / `rebase` / `merge` / `commit` / `push`；未触碰 `out/**`、正式安装包与既有证据目录 |

收尾比对：只新增 13 个文件（清单见 `verification/evidence/v2-m5-tour-resume-20261223/data/git-baseline-after.json`）并修改 10 个已存在的未提交 / 未跟踪文件（见 10.4）；无删除、无回滚。

### 10.2 D3 最终语义（负责人决策的落实）

负责人确定的状态语义与本轮落实：

| 状态 | 行为 | 本轮落实 |
| --- | --- | --- |
| 未开始 | 在合适的首次进入时机自动启动 | `shouldAutoStart` 在从未自动开始过时为真；`decideAutoStart` 在路由匹配且首步主锚点可见时才启动（`reason: "first-run"`） |
| 进行中但异常中断 | 下次合适时机恢复未完成导览 | 自动导览每进入一步写入 `progress`（revision + stepId + stepIndex + updatedAt）；`pendingProgress` + `decideAutoStart` 在路由与目标就绪时返回 `{ resume }`，控制器直接从该步骤进入 |
| 已完成 | 不再自动播放 | `recordCompleted` 写 `completedRevision` 并**清除 progress**；`shouldAutoStart` 为假 |
| 已跳过 | 不再自动播放 | `recordSkipped` 写 `skippedRevision` 并**清除 progress**；`shouldAutoStart` 为假 |
| 手动重播 | 不改变自动播放状态 | 手动重播只 `manualReplays + 1`，**不写 progress**（宿主 `saveProgress` 在 `controller.isManual` 时直接返回）；不重置 `autoShownRevision` / `completedRevision` / `skippedRevision` |

**判定顺序（`TourHost.maybeAutoStart` → `lib/tour/resume.ts` 的 `decideAutoStart`）**：

1. 本会话内该 campaign 已经异常结束过（`blocked`）→ 暂缓（不自动再弹；手动重播仍可用）。
2. `shouldAutoStart` 为假 → 暂缓：已完成、已跳过，或“同一 revision 已自动开始过但没有可恢复进度”（第一轮旧版本留下的状态）。
3. 需要项目的 campaign 尚未打开项目 → 暂缓。
4. 有同一 revision 的中断进度 → 按步骤 id 定位（id 已不存在时按记录下标），**当前路由匹配该步骤且该步骤此刻有可见目标** → 从该步骤恢复（`reason: "resume"`）。
5. 原步骤此刻无法恢复（目标不存在 / 不可见 / 路由不匹配）→ 只有该 campaign 的**起始步骤**此刻可用（路由匹配 + 首步主锚点可见）时才安全回退到起始步骤（`reason: "fallback"`）；否则暂缓，绝不带着失效目标启动。
6. 没有中断进度（未开始）→ 起始步骤可用时自动开始。

**“合适的时机”的触发点**：`TourHost` 挂载（`nextTick` + 300 ms 重试 ×6）、`evideo:tour-anchor`（计划卡 / 剪辑卡挂载）、路由 `path` 变化、`workspaceStore.project.directory` 变化。每次判定都重新读取路由与目标可见性；没有 `setInterval` 轮询，也不在每次渲染时判定。因此刷新不会“无条件弹出”：已完成 / 已跳过 / 旧状态 / 条件不满足都不会弹。

**异常中断 vs 正常跳过**：窗口意外关闭、应用异常退出、页面销毁都不会产生 `completed` / `skipped` 记录，只留下 `progress`；只有用户点「跳过本次导览」或按 Esc 才 `recordSkipped`。正常关闭窗口仍走既有退出确认弹窗（`data-tour-keep`）；关窗时导览仍是“进行中”，下次启动按恢复处理。

**安全保证（针对“恢复不得造成”的 6 项）**：

- 重复启动多个 `TourController`：宿主只有一个实例；`controller.start` 在 `active || busy` 时直接返回 false；`maybeAutoStart` 在 `isActive` 时直接返回。
- 重复绑定全局事件：`resize` / 捕获期 `scroll` / 锁的 28 类 capture guard 只在活动期间绑定，结束、异常、卸载时全部移除；新建锁之前先 `lock?.release()`。
- 遮罩残留：遮罩与高亮层只在 `active` 时渲染（`v-if`）；`active=false` 时 `spotlight=null`。
- `inert` 残留：`lock.release()` 幂等，按记录恢复 `inert` / `aria-hidden` 原值。
- 焦点无法恢复：`release()` 把焦点还给进入前的元素（不可用时回退）。
- 业务交互永久锁定：异常结束一律走 `active=false` → 释放锁；恢复入口只接受“目标可见”的步骤。

**改动落点**：

| 文件 | 改动 |
| --- | --- |
| `lib/tour/types.ts` | 新增 `TourResumePoint` |
| `lib/tour/state.ts` | 新增 `TourProgress`、`progress` 字段与容错解析、`recordProgress`、`pendingProgress`；`shouldAutoStart` 增加“有中断进度即恢复”；`recordCompleted` / `recordSkipped` 清除进度；`update` 支持删除字段。键名、版本号、campaign 隔离方式不变 |
| `lib/tour/resume.ts`（新） | 纯函数：`routeReady`、`resumeStepIndex`、`decideAutoStart`（不依赖 Vue / DOM，可直接验证） |
| `lib/tour/controller.ts` | `start` 支持 `resume`：先 `enter(resumeIndex)` 只接受该步骤自身 ready，失败才 `run(0, 1)` 回退起始步骤；`active \|\| busy` 时拒绝重复开始 |
| `components/tour/TourHost.vue` | 进入步骤时记录进度（仅自动导览）；异常结束记入 `sessionStopped`；自动开始 / 恢复统一走 `decideAutoStart`；路由与项目变化触发有限次重试；新建锁前释放旧锁；卸载时清理定时器 |

未改：`lib/tour/campaigns.ts`（campaign ID、revision、步骤、文案不变）、`lib/tour/lock.ts`、`guideBook.vue`、i18n 字典、`App.vue`。

### 10.3 D2 同名文件冲突策略（核实结论 + 最小修复）

核实方式：读 `localVideoRegisterDialog.vue` / `localVideoRegistration.ts` / `workspaceFiles.ts` / `routes/workspaces/files/write.ts` / `utils/workspace/files.ts` / `packages/file` 的 `writeAtomic` + `renameExclusive` / `utils/project/index.ts` 的 `registerAsset`，并新增端到端用例（真实临时工程 + 真实文件）。

| 要求 | 核实结果 | 结论 |
| --- | --- | --- |
| 不覆盖既有文件 | 写入走 `PUT /api/workspaces/files/write?exclusive=true` → `writeAtomic(..., { exclusive: true })`：Windows 用 `MoveFileExW`（不带覆盖标志）、其它平台 `renameat2(RENAME_NOREPLACE)`，目标已存在时 409 + `EEXIST`；已登记原始素材另有 `PROJECT_ORIGINAL_ASSET_PROTECTED`（非独占写入也拒绝） | 满足（未改） |
| 冲突时生成不重复的目标文件名 | **修复前**只避让“已登记素材路径”：磁盘上已有但未登记的同名文件、以及并发撞名，都会直接 `EEXIST` 失败（不覆盖，但用户拿到的是“名称已被占用”）。**修复后**：对话框把扫描到的项目内已有文件路径一并纳入避让；独占写入仍撞名（并发）时换下一个不重复名字重试，最多 3 次 | 修复后满足 |
| 保留正确扩展名 | `videoAssetTargetPath` 保留原扩展名（统一小写）：`旅行.mp4` → `旅行-2.mp4`；`旅行.MP4` 与 `旅行.mp4` 视为同名；同名不同扩展名（`旅行.mp4` / `旅行.mov`）各自独立 | 满足（未改） |
| 失败时不会留下不完整素材登记 | `registerAsset` 在 `withProjectLock` 内校验 `baseRevision`、去重、算 `sha256`，最后整份 `project.json` 原子写入；任何失败都不写工程文件（用例验证 revision 与素材数量不变）。复制成功但登记失败时文件保留在磁盘（界面如实提示“已复制到项目（路径），但还没有登记为素材：原因”），不会被当成素材，也不自动删除用户文件 | 满足（未改） |
| 并发登记不会造成文件覆盖或错误关联 | 同一 `baseRevision` 的两个登记只有一个成功，另一个 `PROJECT_REVISION_CONFLICT`；同一路径重复登记 `PROJECT_ASSET_PATH_EXISTS`；并发独占写同名目标只有一个成功，另一个 `EEXIST`；登记后的 `sha256` 与磁盘内容一致 | 满足（未改） |

最小修复（只在前端两处，未改服务端、未改 100 MB 上限、未新增素材管理功能、未改素材数据契约）：

- `lib/localVideoRegistration.ts`：新增 `isExclusiveWriteConflict(cause)`，只把 `409 + code EEXIST` 识别为“目标名被占用”。
- `pages/workspace/panels/content/localVideoRegisterDialog.vue`：`scan()` 记录项目内已有文件路径 `existingPaths`；`registerPicked()` 用 `takenPaths()`（已登记素材 + 已有文件）计算目标名；独占写入遇 `EEXIST` 时把该名字加入已占用并重算下一个不重复名字重试（上限 3 次），始终 `exclusive = true`。

### 10.4 本轮修改文件

新增（2 个源码 / 文档 + 1 个证据目录）：

`toonflow/apps/web/src/lib/tour/resume.ts`；`docs/eVideoV2M5DesktopAcceptanceChecklist.md`；`verification/evidence/v2-m5-tour-resume-20261223/**`（README、4 个 data、5 个 logs、已 seal 的 `evidence-manifest.json`）。

修改（既有未提交 / 未跟踪文件）：

`toonflow/apps/web/src/lib/tour/state.ts`、`types.ts`、`controller.ts`；`toonflow/apps/web/src/components/tour/TourHost.vue`；`toonflow/apps/web/src/lib/localVideoRegistration.ts`；`toonflow/apps/web/src/pages/workspace/panels/content/localVideoRegisterDialog.vue`；`verification/m5ProductMaturity.test.ts`（新增 4 项用例，共 15 项）；`verification/README.md`（M5 收尾小节）；`docs/eVideoV2ProductMaturityM5Plan.md`（本文件）；`docs/eVideoV2ImplementationPlan.md`（顶部状态 + 第十九部分）。

未改：`toonflow/apps/server/**`、`toonflow/apps/desktop/**`、`toonflow/packages/**`（含 i18n 字典）、`toonflow/apps/web/src/lib/tour/campaigns.ts`、`lock.ts`、`bun.lock`、Project Model / EditPlan / renderJob 契约、任何 U2–U4 授权代码。

### 10.5 定向验证（Bun 1.4.4，逐文件独立进程，未联网、未启动桌面）

| 验证 | 结果 |
| --- | --- |
| `verification/m5ProductMaturity.test.ts` | **15 pass / 0 fail**：原 11 项全部保持通过；新增 4 项见下 |
| `verification/m4BrandCopyI18n.test.ts` | 4 pass / 0 fail |
| `verification/m3ProjectContentWorkspace.test.ts` | 9 pass / 0 fail |
| `bun run --cwd toonflow/apps/web typecheck` | exit 0 |
| Web 生产构建冒烟（隔离临时输出） | exit 0；1151 个文件、36,372,468 bytes |

新增 4 项用例覆盖本轮要求的全部条目：

1. **D3 状态机**：未开始自动启动；路由未就绪 / 主锚点未渲染暂缓；自动开始后写入进度；中断后 `shouldAutoStart` 为真并从记录的步骤恢复；恢复时路由未就绪暂缓；恢复时目标不存在 → 回退起始步骤；目标与起始步骤都不可用 → 暂缓；已完成 / 已跳过清进度且不再自动播放；手动重播不写进度、不改任何自动播放记录；旧版本状态不重复弹出；坏进度数据被忽略；设备级持久化往返；revision 升级后旧进度不再用于恢复。
2. **控制器恢复**：从上次步骤进入（不从头开始）；运行中再次 `start` 被拒绝；恢复后可继续到「完成」并回到空闲；原步骤 `missing` / `hidden` 时回退到起始步骤；步骤 id 不存在时按记录下标定位；全部不可用时不启动也不记录完成 / 跳过。
3. **宿主约束**：进度只在自动导览时写入（`controller.isManual` 直接返回）；完成 / 跳过清进度、异常结束只进 `sessionStopped`；自动开始 / 恢复统一走 `decideAutoStart` 并传入路由与可见性；路由 / 项目 / 锚点触发 + 有限次重试；无 `setInterval`；只有一个 `TourController`；新建锁前先释放；卸载时移除监听与定时器；控制器自身拒绝重复开始。
4. **D2 同名冲突**：`-2` / `-3` 递增、大小写不敏感、同名不同扩展名各自独立、`EEXIST` 识别；对话框避让已有文件并在撞名时换名重试（始终独占写入）；真实工程端到端：磁盘已有同名文件时独占写入被拒且字节不变、已登记原始素材不可覆盖、`-2` 与 `.mov` 独立登记、并发独占写只有一个成功、并发登记只有一个成功且另一为 `PROJECT_REVISION_CONFLICT`、登记后 `sha256` 与磁盘一致、失败（文件不存在 / 重复 / revision 冲突）后 revision 与素材数量不变、复制成功但登记失败的文件保留且不被当作素材。

证据：`verification/evidence/v2-m5-tour-resume-20261223/`（`data/` 基线 / 工具链 / 测试汇总；`logs/` 逐项原始输出；`evidence-manifest.json` 已 `seal`（10 个文件）并 `verify-manifest` 通过 `ok=true`）。

### 10.6 真实桌面验收准备状态

- 走查清单：`docs/eVideoV2M5DesktopAcceptanceChecklist.md`（10 个区块共 67 条用例 + 导览恢复「不得发生」清单 + 结果汇总表与缺陷记录表）。
- 覆盖：首次启动与空工程创建；无模型配置和无文件夹状态；非空目录进入；本机视频登记（含同名冲突、不同扩展名、并发、失败清理、原始素材不被覆盖）；计划卡说明与重新提交计划；成片显示、预览和导出；渲染中状态及完成后自动刷新；Agent 中断、刷新和离开工作区；home / workspace / plan / edit 四个导览；导览锁定、跳过、完成、异常恢复和手动重播。
- **状态：已准备，尚未执行。** 本轮未启动正式桌面、未构建安装包、未做干净机验收（R4 未启动）；M5 不得据此标记为正式接受。

### 10.7 已知限制（第二轮补充）

1. 恢复只在“当前路由匹配 + 目标此刻可见”时发生；条件不满足就暂缓，不会为了恢复而主动导航或强行打开面板（`plan` / `edit` 步骤仍沿用既有“AI 创作面板”后备锚点语义）。
2. 同一会话内若导览因目标丢失而异常结束（`unavailable`），本会话不再自动恢复该 campaign（避免反复弹出或循环）；未完成进度保留，下次启动再尝试恢复，也可从「帮助 → 新手导览」手动重播。
3. 恢复落点若因界面变化失效，会安全回退到该 campaign 的起始步骤（而不是跳到它后面的步骤），因此用户可能需要重看前面的步骤。
4. 手动重播本身不写进度、不改自动播放记录；但用户在手动重播里主动点「完成」或「跳过」仍按既有语义记录为完成 / 跳过（这是用户的明确表态）。
5. 其余限制沿用第 7 节（设备级、不支持跨设备同步；不覆盖 V1 画布节点编辑；D6 项目卡片进度仍为 P2 等）。
6. 以上全部为类型检查、定向测试与构建冒烟结论；**导览恢复的真实窗口行为（结束进程 / 正常关窗 / 页面刷新 / 窄窗口 / 面板展开）仍需负责人按清单在真实桌面确认**。

### 10.8 结束确认

- 未重新实施任何已完成的 M5 工作包；未改 campaign ID / revision、设备级持久化设计、U2–U4、Project Model / EditPlan / renderJob 契约。
- 未执行 `git reset` / `clean` / `restore` / `checkout` / `stash` / `rebase` / `merge` / `commit` / `push`；未构建安装包；未启动 R4；未联网、未调用真实模型。
- 既有未提交 / 未跟踪工作原样保留；本轮只新增 13 个文件并修改 10.4 所列 10 个文件。
- 最终状态不变：

```text
EVIDEO_V2_PRODUCT_MATURITY_M5_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

---

## 11. 验收缺陷修复（`EVIDEO-V2-M5-ACCEPTANCE-DEFECT-CLOSURE`）

日期：2026-12-23（Asia/Shanghai）　分支：`V1.0.0.0_dev`　HEAD：`aeab5405adaf485846fe57a980b515734db00d8e`

本轮状态：`EVIDEO_V2_PRODUCT_MATURITY_M5_DEFECT_CLOSURE_COMPLETE_PENDING_REAL_DESKTOP_RETEST`
（M5 本身仍未正式接受：`EVIDEO_V2_PRODUCT_MATURITY_M5_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`）

完整报告见 `docs/eVideoV2M5AcceptanceDefectClosureReport.md`；证据见 `verification/evidence/v2-m5-defect-closure-20261223/`。

### 11.1 处理结果

| 缺陷 | 级别 | 处理 |
| --- | --- | --- |
| D-01 全新工程本机视频登记失败 | P1 | 服务端写入边界初始化缺失目标目录（仅独占写入；逐级创建 + 符号链接/文件阻断 + realpath 复核）；真实桌面 + 自动化测试通过 |
| D-02 导览与首页文件夹记忆跨进程丢失 | P1 | 改存既有设备级 `settings.json → settings.stores`（键名、版本、语义不变；旧 localStorage 只做同 origin 兼容读取）；真实桌面跨进程重启通过 |
| D-03 同时缺文件夹和模型只显示一个原因 | P2 | 两条原因与各自入口独立显示；真实桌面通过 |
| D-04 旧计划卡未及时刷新 | P2 | 新计划卡读到 `supersedes` 后广播，旧计划卡重新读取自己记录并退出编辑态；不改 M2 生命周期 |
| D-05 停止生成后仍在途写入 | P2 | 只调查未改代码：`/api/agent/stop` 与中止 SSE 两条路径都能真正取消，会话只留 `stopReason: aborted` 空记录 |
| D-06 导览中页面内关闭按钮被锁拦截 | P3 | 不处理，沿用既有已知限制 |
| D-07 首页需求未进入工作区会话 | P2 | 待送达需求存在时暂缓自动导览（`pendingDelivery`），面板被收起不再把需求降级为失败；不改导览交互锁与退出行为 |

### 11.2 改动落点

- 服务端：`utils/workspace/files.ts`（`resolveWorkspaceFile(..., allowMissingParents)`、新增 `ensureWorkspaceDirectory`）、`routes/workspaces/files/write.ts`（仅 `exclusive=true` 时初始化父目录）。
- Web：`lib/devicePreferenceStorage.ts`（新）、`stores/settings.ts`（`devicePreferenceStorage`）、`bootstrap/creation.ts`（注册设备级存储）、`lib/tour/state.ts`、`lib/homeDirectoryPreference.ts`、`lib/tour/resume.ts`（`pendingDelivery`）、`components/tour/TourHost.vue`、`components/studio/homeComposer.vue`、`components/agent/creativePlanCard.vue`、`lib/creativePlanSync.ts`（新）、`components/agent/conversation.vue`。
- i18n：`zhCn.json` / `en.json` / `messageSources.json`（重新抽取 5856 条；新增 2 条服务端错误文案并补英文）。
- 验证：`verification/m5DefectClosure.test.ts`（新，8 项）。

未改：`apps/desktop/**`、Project Model / EditPlan / renderJob、Creative Plan 生命周期与确认链路、`stopAgent` / 取消语义、U2–U4 授权代码、`bun.lock`、正式安装包与既有证据目录。

### 11.3 验证摘要

- `verification/m5DefectClosure.test.ts` 8 pass；`m5ProductMaturity` 15 pass、`m2PlanCardProductization` 5 pass、`m4BrandCopyI18n` 4 pass、`m3ProjectContentWorkspace` 9 pass、`m1RealChatAgent` 6 pass、`projectModel` 7 pass、`m0Migration` 6 pass、`editing` 12 pass、`editingC3` 4 pass（批量运行时 1 项既有时间敏感用例偶发失败，单独重跑通过）、`creativePlanV2` 20 pass、`creativeRuns` 21 pass。
- server / web / desktop / i18n typecheck 全部 exit 0；Web 构建冒烟（隔离临时输出）exit 0（1152 文件 / 36,375,426 bytes）。
- 真实桌面（开发机、隔离环境、回环授权）：D-01 全新空工程登记与同名递增、D-02 完成/跳过/中断恢复/文件夹记忆/手动重播、D-03 双原因 均通过；D-04/D-05/D-07 桌面复测留待第二轮（需配置合成对话模型）。

### 11.4 已知限制与未关闭项

1. 设备级状态随既有设置自动保存落盘（本地回环 HTTP），极短时间内强杀可能丢最后一次写入。
2. 公开网页端（`publicWeb`）不启用设备级存储，保持原 localStorage 行为。
3. 需求送达后 workspace 导览仍会按既有规则自动开始（可能收起刚打开的 AI 创作面板）——M5 既有导览行为，本轮不重做。
4. D-04/D-05/D-07 的真实桌面复测、D-02「恢复目标不可见回退」的真实桌面构造、第一轮 NOT TESTED 项，均列入第二轮验收。

```text
EVIDEO_V2_PRODUCT_MATURITY_M5_DEFECT_CLOSURE_COMPLETE_PENDING_REAL_DESKTOP_RETEST
```

---

## 12. 第二轮真实桌面验收（定向复测，`EVIDEO-V2-M5-REAL-DESKTOP-RETEST`）

日期：2026-12-23（Asia/Shanghai）　分支 `V1.0.0.0_dev`　HEAD `aeab5405adaf485846fe57a980b515734db00d8e`

本轮状态：`EVIDEO_V2_PRODUCT_MATURITY_M5_REAL_DESKTOP_RETEST_COMPLETE_PENDING_OWNER_ACCEPTANCE`（是否接受 M5 由负责人决定）
完整报告：`docs/eVideoV2M5RealDesktopRetestReport.md`；证据：`verification/evidence/v2-m5-real-desktop-retest-20261223/`。

- 全新隔离环境（新数据目录 + 合成对话夹具 + 既有回环授权）复测：**1.4 / 1.5 / 2.4 / 4.2 / 5.5 / 8.6 / 10.5 / 10.6 全部 PASS**；
  1.1/1.2、2.1/2.2、4.3/4.4、8.4、9.2、9.3 也通过。
- **D-07 追加修复**：复测发现待发送 watcher 仍要求画布上下文（「项目内容」视图下恒为 undefined）→ 首页需求卡在 queued。
  去掉该门槛（`components/agent/conversation.vue`，与手动发送一致），重建（23:38:14）后 1.4 通过；`m5DefectClosure` 补两条断言。
- **D-05 复核**：在回复到达前确认「停止生成并离开」→ 会话只写 `stopReason: aborted` 空记录，迟到响应未落盘。
- **新发现（未修，P3）**：① 模型连接对话框里勾选「发现模型」的复选框会关掉整个设置对话框；② 某 campaign 的锚点在其判定时
  正被另一个导览占用时，前一个导览结束后不会补播该 campaign（手动重播仍可用）。
- 未重跑：10.7 / 10.1–10.4 / 9.5 / 9.7 / 4.5–4.11 / 10.8–10.14（缺陷修复轮已验证，但非同一构建）；6.x / 7.x / 9.4 仍缺剪辑与渲染夹具。

```text
EVIDEO_V2_PRODUCT_MATURITY_M5_REAL_DESKTOP_RETEST_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

---

## 13. 负责人正式验收（`EVIDEO-V2-M5-OWNER-ACCEPTANCE`，2026-12-24）

负责人正式验收决策：**正式接受 M5，附已知限制。**

最终状态：

```text
EVIDEO_V2_PRODUCT_MATURITY_M5_ACCEPTED_WITH_KNOWN_LIMITATIONS
```

完整验收记录见 `docs/eVideoV2M5OwnerAcceptanceRecord.md`。本节只追加最终验收状态，不改写第 1–12 节的历史实施、缺陷修复与复测结论。

### 13.1 接受依据

1. M5 主体实施和最小缺陷收尾已经完成。
2. 第一轮真实桌面验收发现的两项 P1 已修复。
3. D-03、D-04、D-07 已修复并通过真实桌面复测。
4. D-05 经复核确认产品停止语义成立，不需要追加产品修复。
5. 10.7 已通过真实 Windows 桌面跨进程异常中断恢复测试。
6. 前三轮验收证据均已封存，manifest 校验通过。
7. 未发现尚未解决的 P0/P1。

### 13.2 接受范围

接受 M5 已交付的：首次进入与空工程启动体验；首页需求进入工作区创作会话；本机视频登记；计划卡产品化及计划替代状态同步；成片与作品状态展示的已实施部分；Agent 中断与离开体验；Interactive Onboarding 引擎、campaign 和交互锁；导览状态的设备级持久化及异常中断恢复。

### 13.3 已知限制

1. 模型连接对话框复选框可能导致设置对话框关闭。
2. 导览 campaign 锚点占用冲突时可能未自动补播。
3. 导览期间页面内关闭窗口按钮被交互锁拦截。
4. 剪辑、渲染、成片预览和导出路径尚未完成真实桌面验收。
5. 部分非中文界面文案依赖英文回退。
6. 首页文件夹记忆和导览状态暂不支持跨设备同步。

### 13.4 后续安排与边界

- 不因上述 P3 问题重新打开 M5；不自动启动 M6。
- 将未验证的剪辑、渲染和成片交付闭环纳入 V2.0 发布准备阶段的独立验收。
- 后续优先进入 V2.0 剩余工作盘点、R4 安装发布工程验收和 U5 用户体系剩余工作规划。
- 本次接受不代表 V2.0 已达到正式发布条件。
- 本轮验收归档不改产品代码、不改已封存证据；未执行任何 Git 写操作。

```text
EVIDEO_V2_PRODUCT_MATURITY_M5_ACCEPTED_WITH_KNOWN_LIMITATIONS
```
