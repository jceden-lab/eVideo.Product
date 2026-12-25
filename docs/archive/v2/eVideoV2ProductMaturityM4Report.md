# eVideo V2.0 产品成熟度 M4：品牌、文案与国际化产品化实施报告

状态：`EVIDEO_V2_PRODUCT_MATURITY_M4_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

日期：2026-12-23　分支：`V1.0.0.0_dev`　基线 HEAD：`aeab5405adaf485846fe57a980b515734db00d8e`

配套文档：`docs/eVideoV2ProductMaturityBaseline.md`、`docs/eVideoV2ImplementationPlan.md` 第十七部分、`docs/eVideoV2ProductStrategyAndRoadmap.md` 第 36 章、`verification/README.md`。M1–M3 的报告、验收历史与证据目录保留不改写。

---

## 1. 最终状态

`EVIDEO_V2_PRODUCT_MATURITY_M4_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

本轮落实 M4-01 至 M4-07：统一用户可见产品身份与通知标题；补齐主要 V2 界面的英文翻译并建立英文回退；清理普通用户会遇到的开发/工程文案；改善模型、Agent、授权、项目内容与剪辑操作反馈；重做剪辑计划卡的秒级编辑、缩略图、片段预览和技术信息折叠；保留全部第三方版权与许可。

未开放真实图片、视频、识图或转写能力；未修改真实 LLM `chat` 能力白名单；未改变 M1/M2 已接受的生命周期、确认、替代、执行与审批机制；未修改 M3 Project Model、持久化契约和刷新机制；未改变 U2–U4 授权边界；未启动 U5-L3/L4/L5、R4 或 M5；未构建正式安装包、未安装、未提交、未推送。

---

## 2. Git 基线与工作区保护结果

| 项目 | 记录 |
| --- | --- |
| 分支 / HEAD | `V1.0.0.0_dev` / `aeab5405adaf485846fe57a980b515734db00d8e`（`origin/V1.0.0.0_dev` 之上 9 个本地提交） |
| 开工前工作区 | 670 项：89 个已修改 + 581 个未跟踪（U2–U5-L2、M1–M3、基线文档与证据），全部保留 |
| 结束时工作区 | 691 项：107 个已修改 + 584 个未跟踪；新增状态项均为本轮文件，未删除、清理、回滚或重置既有工作 |
| 并发保护 | 开工前保存 `git status --porcelain=v1 --untracked-files=all` 快照；结束时逐项比对，未出现本会话之外的新增/改名路径。开工时可见历史 bun/node 进程，未发现其写入本轮文件；同一受跟踪文件的并发内容变化无法仅凭 status 完全排除，已按本报告修改清单定向复核 |
| Git 写操作 | 未执行 `reset` / `clean` / `restore` / `checkout` / `stash` / `rebase` / `merge` / `commit` / `push` |
| 工具链 | 锁定 `D:\DevHome\.bun\versions\1.4.4\bun.exe`（`bun 1.4.4`，SHA-256 `CB1D8E6564E655E49D30CEAD359750A1CBBD12F42651CAA4B62244D7BD93C244`），与 `toonflow/package.json` 的 `packageManager` 一致；Node `v24.19.0` 仅用于既有 Node 策略测试 |
| 构建隔离 | 未运行正式安装包构建；Web 构建冒烟输出到系统临时目录 `C:\Users\love_\AppData\Local\Temp\evideo-m4-web-build-final3-20261223-192820`；`toonflow/build/web` 与 `toonflow/build/desktop` 最后写入时间仍为 17:19，未被本轮写入 |

---

## 3. 三个 Agent 的只读调查结论

### Agent A：品牌与应用身份

- Windows 受控内测可达的通知标题仍为 `Toonflow`（`conversation.vue`、`singleAgentDialog.vue`）；`windowsNotification.ts` 的 AppUserModelId `DisplayName` 硬编码为 `eVideo`，与 V2 产品名不一致。
- 产品名存在 `eVideo V2`（安装/窗口/快捷方式）与 `eVideo`（工作台侧栏、欢迎页、关于、授权文案等）多种写法；`productProfile.ts` 的 V2 `productName: "eVideo V2"` 是既有冻结值，不能为文案统一而破坏发布身份。
- 默认系统提示词仍以「Toonflow 的 AI 创作搭档」自称，并包含受控内测不存在的预扣费/退款/任务记录说明；M1 后真实对话模型会使用该默认提示词，属于间接但真实的用户可见残留。
- 必须保留：`@toonflow/*` 包名、`TOONFLOW_*` 环境变量、`x-toonflow-*` 请求头、`toonflowCanvas` / `toonflow.projectList` 等本地键、`local.evideo.desktop.v2` 安装身份、`project.json` 格式；以及 MIT、FFmpeg、Bun、WebView2、启动动画组件等第三方版权/许可。

### Agent B：i18n 与 UI 文案

- 现有框架是 `@toonflow/i18n`：中文原文即消息键，Vue 编译前由 Vite 插件转换已知展示位置，`extract` 只更新 `zhCn.json` 与 `messageSources.json`；脚本动态返回、普通对象/数组、部分 `computed` 块体不会自动转换。
- Baseline 的「V2 新界面 0 处接入 i18n」描述已过时：框架存在自动转换，但主要 V2 界面的英文缺译、脚本动态文案与语言切换后的响应式问题仍明显。
- 主要缺口集中在：创意/剪辑计划卡、项目内容视图、工作台首页与侧栏、授权提示、模型设置、默认模型状态、错误兜底；另有大量非 Windows/隐藏面板及跨进程桌面授权消息。
- 结论：优先复用现有 i18n，不引入第二套框架；优先补齐英文并让其他语言回退英文；不机械扩 22 语。

### Agent C：交互反馈与剪辑计划卡

- PMB-06 当前只解决了一部分：只读态已有文件名、时长、总时长；编辑态仍是「开始 ms / 结束 ms」工程表单，无缩略图、无片段预览、无编辑态时长；成片区仍暴露路径、短 ID、`派生自`、`审批时工程 revision` 和错误码前缀。
- Creative Plan 的保存/确认/采用动作直接取 `cause.message`，HTTP 4xx/5xx 可能显示 `Request failed with status code 409` 等裸 Axios 英文；EditPlan 对网络/超时也可能显示裸英文。
- 用户主动停止生成被送入错误通道，界面用红色错误样式显示；应与真正失败区分。
- `draftComposer.vue` 的「请求批准 / 帮我批准」仍是无消费者控件（PMB-11）；模型设置已有顶部提示，但 Kling 任务测试按钮仍看似可提交（PMB-12 的剩余交互问题）。
- 真实媒体 403、未知任务只查询不重提、批准后不可修改、审批摘要绑定等属于必要安全/数据边界，不应为 UI 反馈放宽。

主 Agent 汇总后采用最小实施方案：只改展示与交互层；不改数据模型、状态机、执行链路、安全边界；以现有 i18n 和现有 Element Plus 组件为主。

---

## 4. 品牌残留处理清单

| 位置 | 处理 | 结果 |
| --- | --- | --- |
| `components/agent/conversation.vue`、`components/singleAgentDialog.vue` | 通知标题改为 `productDisplayName()`；正文改为「AI 创作正在等待你的确认」「AI 创作已完成回复」 | PMB-09 可达通知标题已清理 |
| `apps/desktop/src/windowsNotification.ts`、`apps/desktop/src/index.ts` | AppUserModelId 的 `DisplayName` 改用传入的 `displayName`（V2 为 `eVideo V2`） | 通知来源名与产品身份一致 |
| `apps/web/src/main.ts`、`lib/productIdentity.ts` | 新增 `productDisplayName()`；`document.title` 使用构建注入的产品身份 | 页面标题不再与窗口/安装器口径分离 |
| `homeComposer.vue`、`pages/hello/index.vue`、`settings/panels/about/index.vue` | 欢迎语与关于页版本行使用 `productName`；品牌 wordmark 保留 eVideo | 对外显示统一为 `eVideo V2`，品牌字标仍为 `eVideo` |
| `workbenchNav.vue`、`messageList.vue`、`workbenchUserCard.vue`、`desktopQuit.vue` | 侧栏常显产品名、对话欢迎语、账号卡标题、退出弹窗标题使用产品显示名 | 减少 `eVideo V2` / `eVideo` 混用 |
| `licenseNotice.vue`、`licenseLoginDialog.vue`、`settings/panels/license/index.vue` | 登录/未登录/受限文案使用产品显示名 | 授权面品牌一致 |
| `apps/server/src/agent/runtime/prompt.ts` | 默认系统提示改为「eVideo 的 AI 创作搭档」；移除 Toonflow 身份、预扣费/退款/投诉/任务记录话术；补充「未开放能力不得声称已完成」边界 | 间接用户可见残留清理，且不改变工具白名单 |
| `apps/desktop/src/index.ts` | `displayName` 初始回退由 `Toonflow` 改为 `eVideo` | 身份校验失败前的兜底不再露出旧品牌 |
| `packages/i18n/src/locales/*.json` | 保留版权归属与许可键；未做全量 `Toonflow → eVideo` 机械替换 | 103 个含 Toonflow 的中文键仍在隐藏/不可达面板字典中，其中 2 个版权键明确保留；见第 11 节 |

未改动：`@toonflow/*` 包名、`TOONFLOW_*`、`x-toonflow-*`、`toonflowCanvas`、`toonflow.projectList`、`local.evideo.desktop*`、`project.json` / `eVideoProject` 格式、第三方开源项目名称与版权文字。`productProfile.ts` 的 V2 `productName: "eVideo V2"` 保持冻结值；品牌字标仍为 `eVideo`。

---

## 5. i18n 覆盖范围及未覆盖项

### 5.1 实施

- 继续使用 `@toonflow/i18n` 与 `@toonflow/i18n/vue`，不引入 vue-i18n 或第二套字典。
- `packages/i18n/src/index.ts` 增加数组位置参数支持；非 `zh-CN` / `en` 的缺译键回退 `en`，简体中文保持原文，英文自身缺译时保留源键便于抽取检查。
- `en.json` 从 4043 增至 4802 键；`zhCn.json` 为 5744 键（由 `extract` 重新生成）；`messageSources.json` 同步更新。
- 主要 V2 界面、计划卡、项目内容视图、授权、工作台、模型设置与模型编辑/连接抽屉均补英文；动态映射、状态函数、错误兜底显式调用 `translate()`。

### 5.2 已覆盖

- 工作台：首页、侧栏、工作台用户卡、帮助向导、项目内容/画布切换、AI 创作入口、空画布说明。
- 项目内容视图：导航、概览、故事/角色/场景/镜头/素材详情、下一步引导（含 7 条建议草稿）、加载/空/错误/预览失败反馈。
- 对话：欢迎语、消息状态、通知、停止生成、计划确认系统提示、错误兜底。
- 计划卡：创意计划状态/步骤/受限说明/技术信息；剪辑计划状态/秒编辑/缩略图/预览/成片生成/错误/技术信息。
- 授权：受限提示、登录弹窗、账号与授权设置、设备列表、错误兜底。
- 模型：模型选择器、模型连接/目录/默认模型主面板、模型编辑抽屉、连接编辑抽屉、模型配置限制提示。
- 设置：外观、关于、语言/主题/字号/圆角/背景等主要文案。

### 5.3 未覆盖 / 已知限制

- 其余 20 份语言文件未逐条补齐 V2 新键；它们命中英文时显示英文，英文也缺的键仍回退中文源。未宣称 22 语全量完成。
- 全量 `en` 仍缺 1067 个中文源键；这些主要分布在隐藏/非 Windows 面板、`storyPreview`、Kling 任务测试面板、服务端/桌面端原始消息与旧 Alpha 页面。
- 103 个含 `Toonflow` 的中文键仍在隐藏/不可达面板字典中（其中 2 个版权键必须保留）；PMB-16 未关闭，见第 11 节。
- `klingTestPanel.vue` 的细粒度测试状态/费用提示未全量翻译；受控内测下已禁用 Kling 任务测试入口，作为低频/受限能力记录。
- 服务端/桌面端跨进程原始 `message`（如部分授权 reason、模型错误）不会随 Web 语言切换重新翻译；Web 侧已尽量按 reason/错误分类映射，未知详情保留原始原因。
- 真实桌面语言切换、窄窗口布局、缩略图/预览呈现未做人工桌面走查；需负责人在 M5/R4 前确认。

---

## 6. 主要文案和交互反馈改善

| 领域 | 改善 |
| --- | --- |
| API / 网络错误 | 新增 `lib/userFacingError.ts`：优先显示服务端已翻译 message；超时→「请求超时，请重试。」；断网→「无法连接本机服务，请检查本机服务后重试。」；HTTP 错误→「操作失败（HTTP N）。请稍后重试。」；不再把裸 Axios 英文直接当主反馈 |
| Creative Plan 动作 | 保存/确认/采用改用统一错误提取，不再丢失服务端 409 等中文原因；计划卡状态、替代关系、受限未执行、技术信息保持 M2 口径 |
| 剪辑计划动作 | 批准/生成/取消/重试/保存/定位/导出失败均有用户语言兜底；错误码与原始详情放入技术信息折叠，不再在主文案前拼错误码 |
| 用户停止 | `AgentMessage.stopped` 区分主动停止；停止生成显示中性「已停止生成」，不再使用红色错误样式 |
| 通知 | 标题统一为产品显示名；正文使用「AI 创作」而非内部 Agent 称呼 |
| 无效审批控件（PMB-11） | 移除 `draftComposer.vue` 的「请求批准 / 帮我批准」无效下拉及 `draftSession.ts` 的未消费状态，保留模型选择、附件、发送与真实确认机制 |
| 模型能力限制（PMB-12） | 模型面板提示明确「仅真实对话开放；真实图片/视频未开放；本机合成仅工程测试」；受控内测下禁用 Kling 连接测试与任务测试入口并说明原因；不改变服务端策略 |
| 文档内部文件（PMB-15） | 文档树与文件搜索隐藏 `project.json`、`.evideo-render`；直接编辑受保护工程文件的错误改为「工程数据请在『项目内容』中修改，不能直接编辑项目文件。」；服务端文件列表契约未改 |
| 项目内容 | 加载/空/错误/素材预览失败/下一步引导均使用可翻译文案；下一步建议草稿随 UI 语言生成；继续如实说明真实媒体未开放 |
| 模型设置 | 连接/模型/默认模型标签、状态、能力描述、凭据状态、配置预览/检查结果等接入翻译；本机合成/真实 AI 标识保持一致 |
| 授权 | 受限状态明确说明「可浏览本地作品，暂不能修改项目、生成、渲染或使用 AI 创作」；登录/失效/凭据异常/设备操作反馈接入翻译；不改变授权状态机 |

没有为了文案简化而删除必要错误原因；原始错误码、HTTP 状态、路径、ID、hash 等保留在技术详情或原始详情中。真实图片/视频生成、真实媒体任务测试仍被策略阻止，文案明确表达未开放。

---

## 7. PMB-06 剪辑计划卡处理结论

**调查结论**：Baseline 的 PMB-06 在 M2 后只得到部分改善（只读态文件名/时长/总时长），核心编辑体验未解决；本轮重新检查后确认仍成立。

**本轮处理（仅 Web 展示与交互层）**：

- 编辑态改为「开始（秒）/结束（秒）」，步进 0.1 秒、精度 3 位小数，保存时 `Math.round(seconds * 1000)` 转回既有整数毫秒请求；未改 `updateEditPlan` 数据契约。
- 实时显示每段时长、是否参与成片；只读态显示裁剪区间、时长、成片位置与停用状态。
- 每个片段增加本地视频缩略图（`<video>` 读取本地项目文件并 seek 到片段起点）与「预览片段」内联播放器；预览从 `sourceStartMs` 开始、到 `sourceEndMs` 停止，不访问网络、不调用模型。
- 主界面不再显示片段路径、短 ID、内部 revision、`派生自` ID、输出路径、审批时工程 revision；这些移入「技术信息（排查用）」折叠。
- 成片状态改为「成片已生成 / 成片暂不可用 / 已保存为项目素材」，失败主文案按错误码映射为人话，原始错误码/详情留在技术信息。
- 保留「修改片段 → 确认并批准 → 开始生成成片 → 取消/重试/刷新」的确认与显式重试机制；不自动确认、不自动重跑；不改变 EditPlan schema、审批摘要、revision、渲染安全边界。

**结论**：PMB-06 已按最小范围产品化，代码与定向自动化检查完成；**最终关闭需负责人在真实桌面环境验收**（缩略图/预览/秒级编辑/技术信息折叠的视觉与交互）。

---

## 8. 版权与许可保护结果

- `toonflow/LICENSE`（MIT，`Copyright (c) 2026 HBAI-Ltd`）保持完整。
- `about/index.vue` 保留「基于 Toonflow-app v2.0.11；原著作权属于 HBAI-Ltd。本内测版不代表上游官方发行。」、`Toonflow MIT 许可证`、`启动动画组件声明` 及完整许可证正文。
- `packages/startup/assets/license.txt`、`apps/desktop/installer/licenses/ffmpegLicense.txt`、`ffmpegReadme.txt`、Bun / WebView2 SDK 许可文件未删除、未替换。
- 英文翻译中保留 `Toonflow-app v2.0.11`、`HBAI-Ltd` 与 `Toonflow MIT License` 归属文字；未因品牌统一删除或改写第三方版权。
- 内部包名、数据标识、协议标识与兼容字段未机械替换。

---

## 9. 实际修改文件

**i18n / 文案资源**

- `toonflow/packages/i18n/src/index.ts`
- `toonflow/packages/i18n/src/vue.ts`
- `toonflow/packages/i18n/src/locales/en.json`
- `toonflow/packages/i18n/src/locales/zhCn.json`
- `toonflow/packages/i18n/src/messageSources.json`
- `toonflow/packages/i18n/readme.md`

**Web 身份、工作台与授权**

- `toonflow/apps/web/src/lib/productIdentity.ts`
- `toonflow/apps/web/src/main.ts`
- `toonflow/apps/web/src/components/agent/conversation.vue`
- `toonflow/apps/web/src/components/agent/conversation/messageList.vue`
- `toonflow/apps/web/src/components/singleAgentDialog.vue`
- `toonflow/apps/web/src/components/desktopQuit.vue`
- `toonflow/apps/web/src/components/studio/homeComposer.vue`
- `toonflow/apps/web/src/components/studio/draftComposer.vue`
- `toonflow/apps/web/src/components/studio/draftSession.ts`
- `toonflow/apps/web/src/components/studio/workbenchNav.vue`
- `toonflow/apps/web/src/components/studio/workbenchUserCard.vue`
- `toonflow/apps/web/src/components/studio/guideBook.vue`
- `toonflow/apps/web/src/pages/hello/index.vue`
- `toonflow/apps/web/src/pages/workspace/index.vue`
- `toonflow/apps/web/src/components/license/licenseNotice.vue`
- `toonflow/apps/web/src/components/license/licenseLoginDialog.vue`
- `toonflow/apps/web/src/components/settings/panels/license/index.vue`
- `toonflow/apps/web/src/stores/license.ts`

**计划卡、项目内容与反馈**

- `toonflow/apps/web/src/components/agent/creativePlanCard.vue`
- `toonflow/apps/web/src/components/agent/editPlanCard.vue`
- `toonflow/apps/web/src/components/agent/index.vue`
- `toonflow/apps/web/src/components/agent/types.ts`
- `toonflow/apps/web/src/components/modelPopover.vue`
- `toonflow/apps/web/src/lib/creativePlanError.ts`
- `toonflow/apps/web/src/lib/userFacingError.ts`（新增）
- `toonflow/apps/web/src/lib/projectContentModel.ts`
- `toonflow/apps/web/src/lib/projectContentState.ts`
- `toonflow/apps/web/src/pages/workspace/panels/content/projectContentWorkspace.vue`
- `toonflow/apps/web/src/pages/workspace/panels/content/projectAssetPreview.vue`
- `toonflow/apps/web/src/pages/workspace/panels/document/components/fileTree.vue`
- `toonflow/apps/web/src/stores/settings.ts`
- `toonflow/apps/web/src/components/settings/index.vue`
- `toonflow/apps/web/src/components/settings/panels/general/ui.vue`
- `toonflow/apps/web/src/components/settings/panels/about/index.vue`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/modelEditorDrawer.vue`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/providerDrawer.vue`

**Server / Desktop**

- `toonflow/apps/server/src/agent/runtime/prompt.ts`
- `toonflow/apps/server/src/utils/project/protection.ts`
- `toonflow/apps/desktop/src/windowsNotification.ts`
- `toonflow/apps/desktop/src/index.ts`

**验证与文档**

- `verification/m4BrandCopyI18n.test.ts`（新增）
- `verification/README.md`
- `docs/eVideoV2ProductMaturityM4Report.md`（本报告，新增）
- `docs/eVideoV2ImplementationPlan.md`
- `docs/eVideoV2ProductStrategyAndRoadmap.md`

---

## 10. 测试与构建结果

工具：Bun 1.4.4；每个测试文件独立进程；未联网、未调用真实模型、未启动正式桌面。

| 验证 | 结果 |
| --- | --- |
| `verification/m4BrandCopyI18n.test.ts`（新增） | 4 pass：品牌/通知/默认提示词；主要 V2 文件英文无缺译 + 非英文回退英文 + 简体中文保持；剪辑计划卡秒编辑/缩略图/预览/技术折叠；版权与许可保留 |
| `verification/m1RealChatAgent.test.ts` | 6 pass（定向回归） |
| `verification/m2PlanCardProductization.test.ts` | 5 pass（定向回归） |
| `verification/m3ProjectContentWorkspace.test.ts` | 9 pass（定向回归；M3 仍待负责人真实桌面验收，不记为正式通过） |
| `verification/m0Migration.test.ts` | 6 pass（Creative Plan/成片读取错误分类回归） |
| `verification/projectModel.test.ts` | 7 pass（工程保护消息调整后回归） |
| `bun run --cwd toonflow/packages/i18n typecheck` | exit 0 |
| `bun run --cwd toonflow/apps/web typecheck` | exit 0 |
| `bun run --cwd toonflow/apps/server typecheck` | exit 0 |
| `bun run --cwd toonflow/apps/desktop typecheck` | exit 0 |
| Web 生产构建冒烟（隔离临时输出） | exit 0；`evideo-m4-web-build-final3-20261223-192820`；1151 个文件、36,305,292 bytes；9.47 s；仅有既有大 chunk / Vite 配置提示 |
| 品牌残留定向检查 | 当前可达 Windows 内测代码无 `title: "Toonflow"`、`<strong>eVideo</strong>` 旧侧栏等命中；103 个 Toonflow 中文键仍在隐藏/不可达面板字典，2 个版权键保留 |
| i18n 运行时抽查 | `en`：`正在读取剪辑计划…` → `Loading edit plan…`；数组参数 `第 {0} 段尚未选择素材` → `Clip 2 has no asset selected`；`ja` 缺译回退英文；`zh-CN` 保持中文 |

未执行：正式安装包构建、安装/升级/卸载、干净机 R4、真实桌面 UI 走查、真实 LLM 或真实媒体 Provider 调用、U2–U4 完整验收矩阵、U5-L3/L4/L5。

---

## 11. 已知限制

1. **PMB-16 未关闭**：`zhCn.json` 仍有 103 个含 `Toonflow` 的键，`en.json` 仍有 96 个；它们属于隐藏/不可达面板与版权归属。2 个版权键（基于 Toonflow-app 的归属、Toonflow MIT 许可证）必须保留。未做全量替换，以免误伤版权、内部标识与历史面板。
2. **全量英文仍非 100%**：`en.json` 4802/5744 中文键；剩余 1067 个主要在隐藏/非 Windows 面板、`storyPreview`、Kling 任务测试面板、服务端/桌面端原始消息与旧 Alpha 页面。主要 V2 工作流与设置主面板已覆盖。
3. **其他语言不是独立全量翻译**：其余 20 份字典仍为 4043 键；新 V2 文案主要依赖英文回退。繁体中文也未单独补齐新译文。
4. **跨进程原始消息**：桌面授权 reason、部分服务端/桌面错误仍可能以原始中文显示；Web 侧已尽量按 reason/状态映射，未知详情保留真实原因。
5. **Kling 任务测试面板**：受控内测下入口已禁用，面板内细粒度费用/状态文案未全量翻译；这是受限能力，不影响主模型配置与真实对话。
6. **真实桌面未验收**：通知标题/DisplayName、`document.title`、欢迎页/关于页产品名、英文/日文/阿拉伯文切换、剪辑计划卡缩略图/片段预览/秒级编辑/技术信息折叠、窄窗口布局均需负责人在真实 Windows 桌面走查。本轮只做类型检查、定向测试与 Web 构建冒烟，不能替代安装或桌面验收。
7. **M3 状态**：M3 实施完成但负责人跳过真实桌面验收；本报告不将其记录为正式验收通过。
8. **产品名口径**：OS/安装/窗口保持冻结值 `eVideo V2`；界面文本使用 `productDisplayName()`，品牌字标保持 `eVideo`。如负责人要求所有文本严格只显示 `eVideo`，需单独评估 `productProfile` / 发布身份变更，不在本轮范围。
9. **隐藏/旧 Alpha 文案**：非 Windows 分支、账户/插件市场/MCP/设备互联等隐藏面板仍有旧 Toonflow 文案；当前 Windows 内测可达路径已清理。

---

## 12. 对 M5 / R4 后续工作的建议

1. **先做 M4 负责人审阅与真实桌面走查**：重点看通知标题/来源名、窗口与页面标题、欢迎/关于/授权文案、中英/中日/阿拉伯语切换后的主要界面、剪辑计划卡秒编辑/缩略图/片段预览/技术信息折叠、模型设置限制提示。
2. **再做 M5 授权构建与 R4**：M4 接受后，按既有 M5/R4 授权只构建一次；干净 Windows x64 上验证合成 Agent 黄金流程、工程隔离、素材完整性、通知与语言切换；不自动启动 R4。
3. **R6 前决定 PMB-16 清理策略**：可在 R6 前定向清理隐藏面板字典中的 Toonflow 文案，但必须排除版权/归属键并保留 `@toonflow/*` 等内部标识；不要做全仓机械替换。
4. **保持真实媒体边界**：R4 只验证当前受控能力（真实 Chat + 本机合成/既有安全边界）；不要因 UI 文案或测试面板调整开放真实图片/视频。
5. **U5-L3/L4/L5 与 R5/R6**：继续暂缓，等待负责人单独排期；不自动启动。

```text
EVIDEO_V2_PRODUCT_MATURITY_M4_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE
```
