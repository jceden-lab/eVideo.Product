# eVideo V2.0 产品成熟度基线

> **目录更名说明（2026-12-25）**：本文是更名前完成的调查记录，正文中的 `toonflow/...` 是当时的产品实现目录名。该目录已于 2026-12-25 更名为 `product/`（见[迁移记录](../release/eVideoProductDirectoryRenameRecord.md)）。按"历史记录不改写"原则保留原文，未逐条替换路径。

任务编号：`EVIDEO-V2-PRODUCT-MATURITY-BASELINE-01`
调查日期：2026-12-23（Asia/Shanghai）
最终状态：`EVIDEO_V2_PRODUCT_MATURITY_BASELINE_COMPLETE_PENDING_OWNER_ACCEPTANCE`

性质：只读调查与规划回写。本轮未修改产品源码、未重构、未引入依赖、未构建、未安装、未启动桌面窗口、未调用任何模型、未提交、未推送。仅新增本文件，并在 `docs/eVideoV2ImplementationPlan.md` 顶部状态行与第十三部分做最小回写。

本文件只承载「成熟度结论 + 问题清单 + 下一阶段最小实施顺序」。总体战略仍以 `docs/eVideoV2ProductStrategyAndRoadmap.md` 和实施计划 D01–D08 为准；不新建平行的总体规划或路线图，不重开已验收阶段。

---

## 0. 证据口径（先读，后文所有结论都受此约束）

| 证据 | 覆盖 | 能证明 | 不能证明 |
| --- | --- | --- | --- |
| 当前工作树源码（含未提交修改） | 产品、验证、文档 | 「代码现在是什么」：入口、条件、文案、schema、测试范围 | 运行结果、真实观感、干净机表现 |
| 真实桌面截图：`verification/evidence/phase2-e2e-20261217/screenshots/`（18 张）、`a2-creative-plan-v2-ui-20261217/screenshots/`（13 张）、`editing-c3-20261217/screenshots/`（15 张） | 2026-12-17 开发机、真实 Electrobun 窗口、回环合成 Agent 夹具、合成媒体 | 界面结构、信息层级、操作路径、成功/失败/恢复状态的真实呈现 | 当前构建（截图为 V1 身份构建，标题栏显示 `eVideo v1.0.0`）、干净机、真实模型、安装包 |
| 已接受报告（A1/A2/C1/C2/C3/E2E/M0/R1–R3/U2–U5-L2） | 见实施计划第一至十二部分 | 已验收能力与已知限制 | 未被报告覆盖的新问题 |
| 历史会话（`~/.codex/sessions`） | 12/17–12/23 的 eVideo 任务 | R1 文案修订、内部标识清理、A2-UI-01 修复、E2E 走查中的原始观察 | 11/24、12/01、12/09 三次 UI 评估会话（本机不可得，见第 9 节） |

三条使用约束：

1. **12/18 的 R1 文案修订不在 12/17 截图里**。例如画布空态提示（`canvasEmpty.vue`）是 R1 之后才有的；凡「界面文案」结论一律以当前源码为准，截图只用于结构、层级、交互。
2. **本轮没有启动桌面、没有重跑测试**。原因是负责人正在做 U5-L2 人工验收（授权服务在跑、两个设备槽位要留给人），且本轮禁止构建；启动开发构建会重写 `toonflow/build/desktop/**` 共享开发产物，并可能占用设备槽位。测试数量为静态统计（按 `test(` 计数），不是本轮运行结果。
3. **不能凭模块、接口或测试存在就判定可用**。本文件把「代码存在」「可被用户触达」「有验收证据」三件事分开写；被开关关掉、被闸门拦住、只能由验证夹具驱动的能力，一律记为「不可用」。

---

## 1. 基线与保护确认

### 1.1 Git 与工作区

| 项 | 实际值 |
| --- | --- |
| 分支 / HEAD | `V1.0.0.0_dev` / `aeab5405adaf485846fe57a980b515734db00d8e` |
| 相对远端 | 领先 `origin/V1.0.0.0_dev` 9 个提交（未 fetch） |
| 工作区 | 132 条：67 个已跟踪文件修改 + 65 个未跟踪条目；暂存 0；stash 0；单 worktree |
| 修改分布 | `toonflow/apps` 55、`toonflow/packages` 2、`toonflow/bun.lock` 1、`toonflow/electrobun.config.ts` 1、`docs` 2、`verification` 6 |
| 未跟踪分布 | `toonflow/apps` 73 条（U2/U3/U5-L1 新源码与 licenseServer）、`toonflow/packages` 5、`verification` 证据目录 15 个及 U2–U5 测试文件 |
| 历史提交（本轮基线） | `aeab540` 文档 → `829a11f` R2 → `bca819f` 验证补齐 → `9179dce` A1/A2/C2/C3 → `3277050` 第一阶段验收 |

以上修改是 R1–R3、U2–U5-L2 各轮的未提交成果，本轮**原样保留**；调查期间（15:51–16:05）`git status` 计数保持 132 不变。

### 1.2 并发活动（重要）

调查期间观察到负责人**正在进行 U5-L2 本机 Desktop 人工验收**，不是代码并发修改：

- 授权服务 `bun ... apps/licenseServer/src/index.ts` PID 9544 自 15:34 运行，仅监听 `127.0.0.1:8092`（U5-L1 的 `internal-test` 环境），隔离数据目录在仓库外 `C:\Users\love_\eVideoAcceptance\u5l2-license-internal-test-20261223`。
- 桌面窗口：Typora 打开 `docs/eVideoV2U5L2LocalDesktopAcceptanceReport.md`；Notepad++ 打开隔离目录的 `owner-handoff.json`；资源管理器停在隔离目录。没有 eVideo 桌面进程。
- `docs/eVideoV2U5L2LocalDesktopAcceptanceReport.md`（15:28 写成）状态为 `EVIDEO_V2_U5_L2_LOCAL_DESKTOP_ACCEPTANCE_COMPLETE_PENDING_OWNER_ACCEPTANCE`，WP2/WP4/WP5 待负责人人工确认；实施计划与路线图尚未回写 U5-L2。

因此本轮**没有**启动桌面、登录、停/起授权服务或改动隔离目录；CUA 只做了窗口清单读取。也没有发现其他会话在修改 `toonflow/` 源码。

### 1.3 当前实施计划与已验收边界

- 当前计划：`docs/eVideoV2ImplementationPlan.md` 第七部分 7.5 固定主线 = R1–R3（已验收冻结）→ U1（完成）→ U2 → U3 → U4 → U5 → **合成 Agent 创作闭环完善** → 真实作品质量验收。
- 已接受且**不重开**：A1、A2、C1（设计输入）、C2、C3、第二阶段 E2E、M0、R1、R2、R3；U1–U4 及 U5-2、U5-L1 已交付待验收。
- 仍未完成：R4（干净机黄金流程 ×3）、R5（V1 兼容与升级回退）、R6（发行说明）；U5-L2 人工项待负责人；U5-L3/L4/L5 按本轮任务要求**暂缓**。
- 本轮不把上述已接受阶段重新列为待实施任务。

### 1.4 现有制品与证据

| 制品 | 位置 | 时间 | 说明 |
| --- | --- | --- | --- |
| V2 安装包（R3 冻结） | `out/r3DataPathFixArtifacts/20261221-154000/v2/eVideo-V2-Setup-2.0.0-Offline.exe`（≈445 MB） | 12-21 | R3 验收用；早于 U2–U4 授权接入与 12/23 修复 |
| 主工作区 V2 构建 | `toonflow/build/desktop/products/v2/**`（stable 12-21，dev `eVideoV2-dev` 12-23） | 12-21 / 12-23 | dev 产物来自 U5-L2 启动修复验证；均**不代表当前工作树** |
| 证据目录 | `verification/evidence/` 共 26 个 | 至 12-23 | A2/C2/C3/E2E/M0/R2/R3×5/R3A/U2/U3×2/U4×2/U5-2/U5-L1/U5-L2×2/WP05–07 |
| 自动化测试（静态计数） | `verification/*.test.ts`、`toonflow/tests/**` | — | V2 相关：projectModel 7、creativePlanV2 20、creativeRuns 21、editing 12、editingC3 4、m0Migration 6、controlledModelSafety 11、klingVideo45 8、desktopLicense 28、licenseService 23、r3aProductIdentity 15；`toonflow/tests` 52 项；**无任何 Vue 组件/界面自动化测试** |

### 1.5 工具与边界

- Git 2.34.1；Node v24.19.0；PowerShell 7.7.0；锁定 Bun `D:\DevHome\.bun\versions\1.4.4\bun.exe` = 1.4.4，而 PATH 上的 `bun` 为 1.3.13（沿用 U5-L2 报告 B1 的已知差异，本轮未改 PATH）。
- 未联网、未调用模型、未外发素材；未读取正式用户项目；未改安装包、锁文件、依赖。

---

## 2. 当前产品成熟度结论

**一句话：工程底座与安全/授权基线已经像一个正式产品，创作体验还停在「技术预览」。**

| 维度 | 判断 | 依据 |
| --- | --- | --- |
| 工程与数据 | 成熟 | `project.json` schema + 原子写 + revision 冲突 + 保护规则；EditPlan/renderJob 状态机；`verification/` 254 项 + `toonflow/tests/` 52 项（静态计数，本轮未运行）；R1–R3、U2–U4 有验收证据 |
| 安全与授权 | 成熟（偏严） | R2 受控闸门在请求发出前拒绝真实 Provider；U3/U4 默认拒绝 + 显式白名单；U5-L1 反代/证书/防火墙脚本 |
| 核心创作闭环 | **未成立** | 受控内测默认对话模型是固定文本，不会调用 `submitCreativePlanV2` 等工具；A2/C3/E2E 的闭环全部由 `verification/` 夹具驱动，而该夹具在 R2 之后被受控闸门拒绝（实施计划 6.8 第 2 条） |
| 界面产品化 | 早期原型 | 主工作区最大面积是恒为空的画布；V2 工程内容没有产品内视图；计划卡/剪辑卡把 UUID、Run id、毫秒、素材路径直接给用户看 |
| 文案与品牌 | 大体 eVideo，局部残留 | 可见流程基本 eVideo；桌面通知标题仍是 `Toonflow`；V2 新界面 0 处接入 i18n，却保留 22 种语言切换；i18n 字典仍有 94 条 Toonflow 文案在包内 |
| 版权与许可 | 合规底线在 | MIT 归属、启动动画许可、FFmpeg 许可/README 均保留；第三方声明分散，需要集中展示（非阻断） |

对「能否形成从自然语言创意到最终视频交付的完整流程」的明确回答：**当前构建不能。** 不是缺数据模型，而是缺一个能被普通用户触发的入口（见 PMB-01），其次是缺工程内容的可视图（PMB-02、PMB-03）。六大领域里「AI 媒体」「智能剪辑」「成片交付」的执行与审批环节是真实成立的，但只有先有 Creative Plan / EditPlan 才能到达。

---

## 3. 六大创作领域实际状态

状态标签：`[可用]` 真实用户可走通（有证据）；`[仅夹具]` 只有 verification 夹具能驱动；`[仅数据]` 只有 schema/接口；`[隐藏]` 代码在但被开关关闭；`[缺失]` 无实现。

| 领域 | 结论 | 已有自动化测试 | 核心阻断 |
| --- | --- | --- | --- |
| 1 故事剧本 | `[仅数据]`（+ 计划卡概要） | creativePlanV2 20（含 writeStory）、projectModel 7 | PMB-01；无独立查看/编辑（PMB-02） |
| 2 导演分镜 | `[仅数据]`；V1 故事板 `[隐藏]` | 同上（writeShot、order 冲突、引用校验） | PMB-01；PMB-02；PMB-03 |
| 3 视觉角色 | `[仅数据]`；参考图绑定 `[缺失]` | 同上（writeCharacter/writeScene、引用一致性） | PMB-01；一致性未验证（C-05） |
| 4 AI 媒体 | `[可用]`（合成图片/视频，需先有计划） | controlledModelSafety 11、klingVideo45 8、creativeRuns 21、creativePlanV2 20 | PMB-01（无法进入计划）；WP05-REAL-01（非阻断） |
| 5 智能剪辑 | `[可用]`（需先有 EditPlan） | editing 12、editingC3 4 | PMB-01；编辑器粗糙（PMB-06） |
| 6 成片交付 | `[可用]`（播放/另存/定位/导出 ZIP） | editing、editingC3、m0Migration 6 | PMB-01；无 ZIP 导入（D05 已延期，不计问题） |

### 3.1 故事剧本

- **已实现**：`project.story{title,synopsis,script}`（`apps/server/src/utils/project/schema.ts`）；Creative Plan v2 的 `writeStory` 步骤（创建/更新、冲突保护）；计划卡概览显示故事标题/简介/剧本摘要（`creativePlanCard.vue:176`）。
- **用户实际操作**：只能在 AI 创作里提出需求 → 计划卡 → 确认 → 写入；**没有任何界面能读回或改写 `project.story`**。全仓检索 `project.story` 只命中计划卡概览代码，没有故事页/编辑器。
- **测试**：`verification/creativePlanV2.test.ts`（20 项，含写入、失败、并发）、`projectModel.test.ts`（7 项）。无 UI 测试。
- **未完成**：剧本工作台/富文本编辑、分集与场景拆分、模型不可用时的手工修订、长剧本完整阅读。
- **阻断**：PMB-01（当前构建拿不到计划）。
- **UI/UX**：概要在 380px 侧栏的滚动列表里；长剧本只显示摘要。
- **依赖**：对话模型/Agent 工具；分镜（镜头顺序与描述）。

### 3.2 导演分镜

- **已实现**：`shots{id,order,sceneId,characterIds,description,outputAssetIds}`；`writeShot` 创建/更新与 `order` 唯一性（重复时 409 `SHOT_ORDER_CONFLICT`，`creativeRuns.ts`）；`adoptMedia` 把生成结果写入 `outputAssetIds`。
- **用户实际操作**：只能经计划卡；V1 的「故事板 · 分镜索引」（`projectShots.vue`，含镜头正文、主体关联、版本、机位）被 `studioExtrasEnabled=false`（`studioFeatures.ts:1`）关闭，入口不渲染（`workspace/index.vue:56,143`）。
- **测试**：`creativePlanV2`（order 冲突、依赖、部分失败、A2-UI-01 回归）、`projectModel`（引用/顺序校验）。
- **未完成**：可视化分镜板、拖拽排序、镜头级状态/采用历史、局部重做、镜头与角色/场景的可视化关联。
- **阻断**：PMB-01；PMB-02；PMB-03。
- **UI/UX**：见第 5 节（空画布 + 侧栏滚动）。
- **依赖**：角色/场景（引用）、AI 媒体（产物）、剪辑（选材）。

### 3.3 视觉角色

- **已实现**：`characters`/`scenes`（name、description、referenceAssetIds）与 `writeCharacter`/`writeScene`；计划内按 key 解析引用。
- **用户实际操作**：仅计划卡中的步骤文本。`referenceAssetIds` 无绑定界面，A2 快照中为 0；生成步骤不携带角色参考图。
- **测试**：`creativePlanV2`（引用一致性、更新）、`projectModel`（引用存在性校验）。
- **未完成**：参考图绑定、角色/场景一致性约束、角色库（V1 `projectSubjects.vue` 同样被开关关闭）。
- **阻断**：PMB-01；一致性属已接受限制 C-05（真实质量验收阶段处理）。
- **UI/UX**：无任何可见对象。
- **依赖**：AI 媒体（参考图能力）、分镜。

### 3.4 AI 媒体

- **已实现**：复用 `mediaTasks`；`generateImage`/`generateVideo`（可用前序图片步骤作首帧）；审批摘要绑定参数；失败/未知/中断只查原任务不重提；Prompt Skill 规范匹配与追溯（WP-06 已验收）；本机合成适配器（真实 PNG；有内置 FFmpeg 时 1–8 s 320×180 mpeg4 MP4）。
- **用户实际操作**：在计划里确认后由 Agent 步骤执行；结果是项目 `assets[]` 与计划卡内预览。真实 Provider 在受控内测被 R2 闸门以 403 `MODEL_EXECUTION_BLOCKED_CONTROLLED_BETA` 拒绝（设计如此）。
- **测试**：`controlledModelSafety` 11（含请求计数 0）、`klingVideo45` 8、`creativeRuns` 21、`creativePlanV2` 20；WP-05 真实 Kling 单镜头已验收。
- **未完成**：真实模型多镜头、项目级任务中心（D06 延期）、费用/用量台账（D06/D08）、真实 `unknown` 桌面实测。
- **阻断**：PMB-01；`WP05-REAL-01`（checkpoint.providerData，非阻断）。
- **UI/UX**：步骤标签为英文 code（`adopt4`、`img2` 等，`creativePlanCard.vue:375-379` 映射表只覆盖部分）；失败原因可能直接显示适配器 id（见 PMB-17）。
- **依赖**：模型目录（合成默认）、计划、项目资产。

### 3.5 智能剪辑

- **已实现**：EditPlan v1 随 `project.json` 持久化；单轨 clips（`sourceStartMs/sourceEndMs/order/enabled`）、固定输出白名单（5 种画幅 × 4 种帧率，libx264+aac，`contain`）；审批摘要绑定输入快照；独立 renderJob（排队/恢复/取消/重试）；固定 FFmpeg 编译。
- **用户实际操作**：由 Agent 调用 `submitEditPlan` 生成；卡片内「修改片段」为表单：`开始 ms` / `结束 ms` 数字输入、素材 UUID 下拉、上移/下移/删除/启用（`editPlanCard.vue:43-52`）。**无手动新建空白 EditPlan**（C3 已知限制）。
- **测试**：`editing.test.ts` 12、`editingC3.test.ts` 4（时序敏感，见 PMB-22）。
- **未完成**：源区间预览、缩略图、时间线、字幕/多轨/转场/变速（D02 延期）、取消后复制草稿。
- **阻断**：PMB-01；PMB-06。
- **依赖**：项目视频资产、内置 FFmpeg。

### 3.6 成片交付

- **已实现**：成片登记为 `origin=derived` 项目资产并写回 EditPlan；卡片内 Artplayer 播放（`videoPlayer.vue`，5.4.0）；保存成片（原生另存）、在文件夹中定位、导出项目 ZIP；F5/应用重启恢复；M0 迁移后成片恢复。
- **用户实际操作**：与 3.5 相同入口。卡片显示 `assets/editing/<uuid>.mp4`、`派生自 <hash>`（`editPlanCard.vue:117,128`）。
- **测试**：`editing`、`editingC3`、`m0Migration` 6。
- **未完成**：本地 ZIP 导入 UI（D05 明确不纳入）、平台预设、批量交付、成片命名/封面。
- **阻断**：PMB-01。
- **依赖**：剪辑渲染。

---

## 4. 端到端链路逐环节判定

前提：开发机、隔离目录、合成输入。`[夹具]` = 只有 `verification/syntheticAgentServer.ts` / `desktopSandbox.ts` 驱动的合成 Agent 能走通。

| # | 环节 | 当前构建（受控内测默认） | 证据 |
| --- | --- | --- | --- |
| 1 | 欢迎页 → 首页 → 选择空目录新建项目 | `[可用]` 写 `画布1.json`（空）+ `project.json` | `pages/home/index.vue` createProject |
| 2 | 首页输入创意并发送 | `[可用]` 进入工作区并自动打开 AI 创作 | `homeComposer.vue`、`shouldOpenProjectChat` |
| 3 | 模型回应并提交 Creative Plan v2 | **`[不可用]`**：默认「本机合成对话」固定回复，不调用工具 | `syntheticLoopback.ts:38`；实施计划 6.8(2) |
| 4 | 计划卡查看/修改/确认 | `[夹具]` 卡片功能本身成立（A2/C3 截图） | `creativePlanCard.vue`、A2 截图 01–13 |
| 5 | 审批后执行 21 步（写故事/角色/场景/镜头/图片/视频/登记） | `[夹具]` | `creativeRuns.ts`、`creativePlanV2.test.ts` |
| 6 | 生成图片/视频并登记为项目素材 | `[夹具]`（合成媒体可用） | A2 截图 05/06、WP-05 真实单镜头 |
| 7 | 同一对话要求剪辑这些镜头 | `[夹具]` | E2E 会话 01a283d2、`phase2-e2e` 截图 06–09 |
| 8 | 审批剪辑、渲染成片 | `[夹具]` | `editingC3`、截图 10–12 |
| 9 | 播放/另存/定位/导出 ZIP | `[夹具]` | 截图 12、C3 证据 |
| 10 | F5 / 重启 / 导出回读 | `[夹具]` | 截图 15–18 |
| 11 | 导出 ZIP 再导入 | `[缺失]`（D05 已延期） | — |
| 12 | 全程不需要夹具或手工改文件 | **否** | 第 3 行 |

结论：**链路 1、2 真实可用；3–10 只在夹具成立；11 明确延期。** 这与实施计划 6.8「R4 需先解决合成 Agent 能力」一致，本轮把它从「限制」升级为下一阶段第一个要关闭的问题（PMB-01）。

---

## 5. UI/UX 主要问题

以下均以真实桌面截图 + 当前源码交叉确认。截图时间为 12-17，R1 之后个别文案已改（已在各条注明）。

### 5.1 信息架构：最大的区域是空的

- 工作区为「左导航 + 中间画布 + 右侧 文档/AI 创作 抽屉」。画布对 V2 工程**恒为空白点阵**：AI 写的是 `project.json`，画布读的是 `画布1.json`，两者不相通（D04 边界）。
- R1 之后画布空态有一句说明（`canvasEmpty.vue`：「当前画布暂无内容。通过 AI 创作生成的内容保存在当前项目中，不会自动添加到画布。」），但**没有下一步动作**（无「查看 4 个镜头」「继续 AI 创作」按钮），且 Windows 分支把「图片生成/视频生成」快捷入口也去掉了。
- 用户完成一次 21 步计划后，屏幕左侧仍是一块空白；4 个镜头、4 个素材只在右侧窄栏的计划卡里。**产品没有「我的作品/项目内容」这一层。**

### 5.2 三种创作入口不一致

| 入口 | 组件 | 文案/能力 |
| --- | --- | --- |
| 首页「AI 创作」 | `homeComposer.vue` → `draftComposer.vue` | 占位符「描述你想创作的内容…」；有审批方式下拉、附件、模型选择；无 @ 提及、无语音 |
| 项目内「AI 创作」抽屉 | `projectChat.vue` → `agent` → `messageInput.vue` | 占位符「输入消息，长按语音输入，@ 提及节点输出或全局素材…」（仍是 V1 节点/全局素材语义）；有 @ 提及、语音；无审批方式 |
| 画布浮动对话 | `floatingAgent.vue`（Windows 分支复用 `projectChat`） | 与项目内一致 |

两套输入组件、两套文案、两套能力；同一动作（确认计划）在首页产生的消息与项目内不同。且首页的「审批方式：请求批准/帮我批准」是**无效控件**：`draftSession.approvalMode` 只有 `draftComposer.vue` 读写，`submit()` 不携带它，全仓无第二处消费者（见 PMB-11）。

### 5.3 对话与计划卡：把内部编排暴露给用户

- 点「确认并执行」后，前端把一整段内部指令当作**用户消息**发进对话：`已确认创作计划 <uuid>。如果该计划是多镜头计划（Creative Plan v2），请调用 executeCreativePlan … 旧版单镜头计划请按顺序调用 executeCreativeStep …`（`conversation.vue:495`）。截图 05 可见。它同时进入会话历史，每次确认都会新增一条。
- 步骤行展示：`执行 Run 54bc80bf`、`依赖步骤 #20、#18`、`工程对象 c79a3010`、`工程素材 836ffed7`（`creativePlanCard.vue:21,49-52`）；动作标签如 `adopt4`、`img2`、`shot2`；计划正文含「（Mock 适配器）」类夹具文字。
- 成片卡：标题「成片 · 派生剪辑结果」、路径 `assets/editing/72571f09-….mp4`、「派生自 2efdf969、618c4ba3、be30757c」、「审批时工程 revision 14」（`editPlanCard.vue:117,128`）。
- 结论：能看懂"在做一件事"的人会觉得像日志；第一次用的人读不出"现在该我做什么"。

### 5.4 剪辑编辑：工程表单而非创作工具

截图 `phase2-e2e/07-editplan-edit-form.png`：每个片段是「开始 ms / 结束 ms」数字框 + 被截断的 UUID 下拉 + 上移/下移/删除/启用；无缩略图、无时长合计（只在标题里）、无片段预览、无拖拽。A2/C3 验收靠脚本按坐标点选完成，不等于普通用户能完成。

### 5.5 空态/加载/失败/成功状态盘点

| 状态 | 现状 | 评价 |
| --- | --- | --- |
| 加载 | 计划卡「正在整理创作计划…」、剪辑卡「正在读取剪辑计划…」、模型「正在读取本机模型配置…」 | 有，可用 |
| 空态 | 画布空态（仅说明）；「尚未添加模型连接」；无项目时空态在首页被 homeComposer 取代 | 缺「下一步」 |
| 失败 | 步骤失败写 `failed` + 原因；可「继续执行 / 刷新状态 / 重新读取」；剪辑失败可重试 | 机制在；文案偏工程（PMB-17） |
| 成功 | 计划 `completed`、成片卡「已登记为项目素材」、可播放 | 可读性受 PMB-05 影响 |
| 恢复 | F5/重启后计划卡与成片恢复；记录缺失时「历史创作计划暂不可用」 | 已有正确提示 |
| 授权 | 登录对话框、受限提示条、重试验证、退出/撤销确认文案完整 | 本轮看到的最完整的一套 V2 文案 |

### 5.6 基础界面（设置/账号/授权）

- 设置仅 5 项：外观、账号与授权、画布与素材、模型、关于——收敛得对。
- 「模型」面板是完整的供应商级配置台：新增连接/编辑/归档/测试连接/任务测试/模型目录/统计/筛选（`catalogPanel.vue`）。在受控内测里这些真实连接一律被 R2 拒绝，界面没有任何提示（PMB-12）。

---

## 6. 产品文案与品牌

### 6.1 可达的用户可见残留（A 类）

| 位置 | 文案 | 是否可达 |
| --- | --- | --- |
| `components/agent/conversation.vue:604,699` | 桌面通知标题 `Toonflow`（正文已是中文「工具正在等待你的确认」「Agent 已完成回复」） | **可达**：AI 创作等待确认或回复完成时弹 Windows 通知 |
| `packages/i18n/src/locales/zhCn.json` 等 22 个语言文件 | 94 个 key 含 Toonflow / toonflow.net / `GitHub 仓库：HBAI-Ltd/Toonflow-app` / `© {0} Toonflow · 保留所有权利。` | 当前分支导航已收敛，**正常路径不可达**；但随 `build/web` 打包发布，若恢复账户/插件市场/MCP/设备互联面板会直接露出 |
| `pages/hello/index.vue:28` 等 | 「登录 Toonflow 即可免配置快速开始…」 | 不可达（`!windowsInternalAlpha` 分支） |

### 6.2 内部术语（B 类，不要求改）

`@toonflow/*` 工作区包名、`toonflow/` 源码根、`toonflowCanvas` 画布 JSON 字段、`toonflow.projectList` 等本地存储键、`x-toonflow-*` 请求头、`TOONFLOW_*` 环境变量、`toonflowHostReady` 全局、`toonflow://restart`（仅非 Windows）、`@toonflow/startup` 的 `startup.json` 元数据 `nm: "Toonflow startup"`（Windows 用 `cloudStartup.json`，其 `nm` 为 `eVideo`）。这些不影响普通用户，也不应为本轮品牌统一去动。

### 6.3 术语与口径不一致（需统一，非阻断）

| 现象 | 证据 |
| --- | --- |
| 「工程素材」与「项目素材」混用 | `creativePlanCard.vue:64`「登记为工程素材」；`editPlanCard.vue`「已登记为项目素材」 |
| 「AI 创作」与「AI 对话」 | R1 已把可见处统一为「AI 创作」；`floatingAgent.vue` 已改 aria；`agent/index.vue` 内部保留 `agentPanel` id |
| 「成片 · 派生剪辑结果」 | `editPlanCard.vue:117`，工程口吻 |
| 产品名三种写法 | 窗口/安装包/快捷方式 `eVideo V2`；侧栏 `eVideo v{{version}}`（v2.0.0）；欢迎页「欢迎使用 eVideo」「欢迎来到 eVideo」；关于页「Windows 内测版 · v2.0.0」 |

### 6.4 多语言

- 设置「外观」提供语言选择（22 种，`languageSelect.vue`，`ui.vue:24-27`）。
- 但 V2 新增/改写的全部界面文件 0 处 `translate()`：`creativePlanCard.vue`（71 行中文）、`editPlanCard.vue`（86）、`licenseLoginDialog/Notice`、`license/index.vue`（41）、`homeComposer.vue`、`draftComposer.vue`、`hello/index.vue`、`about/index.vue`、`catalogPanel.vue`（96）。`main.ts` 还有若干硬编码中文错误串。
- 结果：切换到英文后出现「一半英文界面 + 一半中文 V2 界面」。要么接入现有 `@toonflow/i18n`，要么内测期不提供语言切换（需负责人选）。

---

## 7. 开源项目遗留与版权（按 A/B/C/D 分类）

| 类别 | 内容 | 处理建议 |
| --- | --- | --- |
| A 用户可见品牌残留 | 通知标题 `Toonflow`（可达）；i18n 字典 94 条（包内、正常路径不可达）；未达分支的登录文案 | 通知标题必须改；字典在 R6 前统一清理或随未用面板一并处理；不要批量替换全仓 |
| B 仅内部技术命名 | 工作区包名、目录名、环境变量、请求头、存储键、内部组件/变量名 | 保留，不列入实施 |
| C 有兼容风险的公开标识 | `project.json` 的 `format: "eVideoProject"`（已是 eVideo）；安装身份 `local.evideo.desktop` / `local.evideo.desktop.v2`；数据目录 `eVideo` / `eVideoV2`；`toonflowCanvas`、`toonflow.projectList` 等本地键；`x-toonflow-workspace` 网关头 | 不动；任何迁名单开变更单（见 uiIterationPlan 第 5 节） |
| D 必须保留的第三方版权 | 根 `LICENSE`（MIT，Copyright (c) 2026 HBAI-Ltd）；关于页「开源与版权：基于 Toonflow-app v2.0.11；原著作权属于 HBAI-Ltd。本内测版不代表上游官方发行。」+ MIT 全文 + 启动动画组件声明；`packages/startup/assets/license.txt`；`installer/licenses/ffmpegLicense.txt`、`ffmpegReadme.txt`（安装为 `win32-x64.LICENSE/README`）；bun、WebView2 SDK 许可 | **不得删除**。建议只在「关于」增加第三方声明汇总入口，不改变现有归属文字 |

补充事实：

- `apps/desktop/installer/installer.nsi` 没有许可页（无 `MUI_PAGE_LICENSE`）；前置依赖许可（bun、WebView2 SDK、FFmpeg）被复制到 `$INSTDIR\data\ffmpeg\win32-x64`，位置略怪但文件齐全（PMB-20）。
- 关于页只列 Toonflow MIT 与启动动画声明，未列 Bun / WebView2 / FFmpeg。
- 应用图标、启动画面（`cloudStartup.json` 的 `nm: eVideo`）、窗口标题（`eVideo V2`）、安装包名（`eVideo-V2-Setup-2.0.0-Offline.exe`）、快捷方式（`eVideo V2`）、进程（`startupLauncher.exe`）均为 eVideo 口径，未发现 Toonflow 品牌图。

---

## 8. 成熟组件与替代机会

原则：优先现有依赖；不为 V2.0 最小闭环引入 NLE/时间线库；只列有明确收益的替换。

| # | 领域 | 现状 | 问题 | 建议 | 许可/维护 | 兼容 | 成本 | 收益 | 结论 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 视频预览 | Artplayer 5.4.0（`videoPlayer.vue`，键盘/画中画/倍速/记忆进度） | 无 | 保留 | MIT，活跃 | 已集成 | 0 | — | **不替换** |
| 2 | 剪辑片段条 | 自研表单（ms 数字 + 上移/下移） | 见 PMB-06 | 用现有 Artplayer 做片段预览 + 自研 60–120 行片段条（秒为单位、时长、缩略图）；缩略图用内置 FFmpeg 抽帧，不引新依赖；确需拖拽再加 SortableJS | SortableJS MIT / 活跃 | Vue 3 无冲突 | 1.5–3 人日 | 关闭 P1 体验问题 | **采纳（自研为主）** |
| 3 | 组件体系 | Element Plus + TDesign Vue Next + `@tdesign-vue-next/chat` + `@form-create/element-ui`；`cherry-markdown` 仅被 `cherryIconFont.ts` 用来补 TDesign chat 的图标字体 | 4 套栈、两套主题变量、运行时字体补丁 | 新界面只用 Element Plus；中期把聊天消息列表迁出 TDesign chat，再移除 TDesign/cherry 传递依赖 | 均为 MIT | 同一 Vue 3 | 2–4 人日 | 视觉一致、少一套 i18n 与字体补丁、减包 | **暂缓到 V2.x，需负责人决策** |
| 4 | Markdown 渲染 | `marked` + `vue-stream-markdown` + `shiki` + `cherry-markdown`（传递） | 多栈并存 | 聊天流式保留 `vue-stream-markdown`，文档用 Tiptap；不再新增 | MIT | 已集成 | 0 | 低 | **不处理** |
| 5 | 列表虚拟化 | `@tanstack/vue-virtual` 已用于消息/素材 | 无 | 保留 | MIT | 已集成 | 0 | — | **不替换** |
| 6 | 画布/节点 | `@vue-flow/core` 1.48.2（含本地 patch）+ `@dagrejs/dagre` | 无 | 保留；V2 内测不把创作内容塞进画布节点 | MIT | 已集成 | 0 | — | **不替换** |
| 7 | 文件树/文档 | 自研 `fileTree.vue`（52 KB）+ `dockview-vue` 5.2.0 | 体积大但可用 | 保留 | MIT | 已集成 | 0 | — | **不替换** |
| 8 | 任务进度 | 前端轮询（计划 1.5 s、渲染 1.5 s） | 短片上只见 0%→100%（C-04） | 完成后立即刷新 + 至少显示阶段文案；不必引库 | — | — | 0.5 人日 | 感知改善 | **采纳（小改）** |
| 9 | 多语言 | 现有 `@toonflow/i18n` + 20 字典 | V2 界面未接入 | 接 `translate()`，不引入 vue-i18n | 自有 | 已集成 | 见 PMB-10 | 一致 | **采纳** |
| 10 | 时间线（未来） | 无 | D02 延期 | V2.0 不做；若 V2.1 做音频，可评估 `wavesurfer.js`（BSD-3） | — | — | — | — | **暂缓** |

---

## 9. 历史 Computer Use / 走查建议归并

可访问来源：`docs/uiIterationPlan.md`（11-26）、`docs/productFlowAudit.md`（11-30）、`docs/workbenchClickAudit.md`（11-30）、`docs/productManualValidationIssueLog.md`（12-09）、`docs/futureFeatureBacklog.md`（11-26，15 张设计板）、实施计划第二/三部分；Codex 会话 01a282c9（12-17 能力盘点）、01a283d2（12-17 E2E）、01a2834a（12-17 A2-UI-01）、01a2881d（12-18 R1）、01a28833 / 01a2883f（12-18 文案与内部标识清理）。

**缺失材料**：会话索引里存在但本机 `~/.codex/sessions` 与 `archived_sessions` 中均找不到 rollout 文件的三次早期评估——`01a20b8c`（11-24「评估 eVideo 运行与界面预览」）、`01a230a7`（12-01「评估 Toonflow UI 细节调整」）、`01a25939`（12-09「eVideo 模型配置中心 UI 视觉还原与人工验收准备」）。如需归并其细节，请负责人导出会话或提供摘要；不阻塞本轮其他结论。

### 9.1 已实施（本轮核对到代码/截图）

| 来源 | 建议 | 现状 |
| --- | --- | --- |
| uiIterationPlan | 首次进入免登录、对话首页、可折叠最近项目、默认画布 | 已实施（`hello` 本地欢迎、`homeComposer`、`workbenchNav`） |
| uiIterationPlan | 普通流程旧名零露出；许可另列 | R1 + UI-INTERNAL-LABELS 两轮已清理；残留见 PMB-09/16 |
| workbenchClickAudit | 项目卡常显菜单、文档编辑器随前端构建、不引导插件市场、外部修改不覆盖 | 已实施（R1 之前的 V1 修复） |
| productFlowAudit | 说明"操作作用于谁"、读取不显示虚假草稿提示 | 已实施 |
| futureFeatureBacklog 02/04/05/06/07/08 | 从模板建项目；剧本与故事板；镜头画布；主体与素材；版本对照；机位白模 | **代码已实现但被 `studioExtrasEnabled=false` 隐藏**（见 9.2 / PMB-19） |
| 01a2883f | 案例预览/导航去 V1/V2、模型面板去"模拟"、floatingAgent aria 统一 | 已实施（本轮抽查 `storyPreview.vue`、`studioNav.vue`、`catalogPanel.vue` 无残留） |
| 01a2834a | A2-UI-01 步骤卡卡在 running | 已修复并回归 |
| E2E 01a283d2 | B-01/B-02/B-03 记录为架构边界，未擅自修 | 保持；B-02/B-03 已由 D05 延期，B-01 见 PMB-02 |

### 9.2 尚未实施且值得实施

1. **空态给下一步**（productFlowAudit「先做：从零开始的可发现性」、uiIterationPlan「先选任务再进工具」）→ PMB-03、PMB-24。
2. **失败后的恢复用词统一**（productFlowAudit「随后：失败后的恢复」）→ 计划卡/剪辑卡已有重试与刷新，但错误文案仍是工程口吻（PMB-17）。
3. **B-01 工程内容总览/基本编辑**（E2E、A2 多轮记录）→ PMB-02。
4. **模型配置向导/首次启动向导**：D06 已延期，不重开；受控内测只需一行「当前仅本机合成模型可用」提示（PMB-12）。
5. **隐藏工作页的处置**：故事板/主体/版本/机位/剧集交接已实现且有 V1 走查证据，但 Windows 分支不可达；要么作为 V2.1 素材保留并明确标注，要么在 V2.0 内测中真正接入其中一个（需负责人决定，PMB-19）。

### 9.3 需要进一步验证

- 隐藏的 5 页镜头工作台在 V2 `project.json` 语义下是否仍正确（它们读的是 V1 画布节点文本与 `eVideoStudio/index.json`，与 V2 工程是两套数据）——若要接入，必须先做数据归属判断，不能直接打开开关。
- `createTemplateCopy` 模板复制（写 V1 画布节点 + 初始化 `project.json`）在 Windows 分支从未走过，启用前需单独验收。
- 历史 UI 走查全部是 1366×768/125% 等开发机窗口；V2 计划卡在 380 px 侧栏的窄窗/高 DPI/读屏表现没有专门证据。

### 9.4 已过时或不再适用

- uiIterationPlan 中的「首屏视觉区 50%–60% 主推《纸船》」「两个实画面入口」：首轮验收已改为「对话首页 + 最近项目 + 默认画布」，不再适用。
- futureFeatureBacklog 11–15（多模态生成、批量任务、账号、团队云资产、媒体工具箱）：受控内测明确不做（D03/D06）。
- workbenchClickAudit 中「模型与供应商目录是否先做 A 阶段」：已由 Model Catalog A1/A2 与 R2 关闭。
- productManualValidationIssueLog 的 2 个 P1：已修复复验。

---

## 10. 问题清单（P0–P3）

优先级口径：P0 安全/数据损坏/核心功能阻断；P1 主要创作流程或正式产品基本体验；P2 明显 UI/UX、品牌、文案、技术质量；P3 低收益或非必要优化。

### 10.1 汇总

| 编号 | 优先级 | 问题 | 需负责人决策 |
| --- | --- | --- | --- |
| PMB-01 | P0 | 受控内测默认对话模型不能发起 Creative Plan，真实用户无法进入任何创作领域 | **是** |
| PMB-02 | P1 | 工程内容（故事/角色/场景/镜头/素材）没有产品内查看或编辑入口（B-01） | **是** |
| PMB-03 | P1 | 工作区主画布对 V2 工程恒为空，空态没有下一步动作 | **是**（画布去留口径） |
| PMB-04 | P1 | 计划确认的内部编排指令被当作「用户消息」写入对话与历史 | 否 |
| PMB-05 | P1 | 计划步骤/成片卡暴露 Run id、对象/素材 hash、依赖编号、英文动作码、素材路径 | 否 |
| PMB-06 | P1 | 剪辑卡片是工程表单：毫秒输入、UUID 下拉、无缩略图/时长/预览 | 否 |
| PMB-07 | P1 | 三种创作入口两套输入组件、两套文案、能力不对等；@ 提及仍是 V1 语义 | 否 |
| PMB-08 | P1 | 现有 V2 构建/安装包不代表当前工作树，R4 前必须重出构建与证据 | **是**（授权构建） |
| PMB-09 | P2 | 桌面通知标题仍为 `Toonflow` | 否 |
| PMB-10 | P2 | V2 新界面 0 处接入 i18n，却保留 22 种语言切换 | **是**（多语言承诺） |
| PMB-11 | P2 | 首页「审批方式」是无效控件 | 否 |
| PMB-12 | P2 | 受控内测下「模型」设置仍开放真实 Provider 配置与 Kling 测试，无提示 | 否 |
| PMB-13 | P2 | 术语不统一（工程素材/项目素材、派生剪辑结果、AI 创作/AI 对话） | 否 |
| PMB-14 | P2 | 产品名口径不一致（eVideo V2 / eVideo v2.0.0 / 欢迎使用 eVideo） | **是**（品牌口径） |
| PMB-15 | P2 | 文档面板展示 `project.json` 等内部文件，编辑时给技术错误 | 否 |
| PMB-16 | P2 | 发布包 i18n 字典仍有 94 条 Toonflow 文案 | 否 |
| PMB-17 | P2 | 进度与失败文案偏工程（短成片只见 0%→100%；失败显示适配器/错误码） | 否 |
| PMB-18 | P3 | 组件栈重复（Element Plus + TDesign + form-create + cherry 字体补丁 + 多套 Markdown） | **是** |
| PMB-19 | P3 | `studioExtrasEnabled=false` 隐藏 34 个文件/≈157 KB 已实现工作台与模板台，但仍静态导入 | **是** |
| PMB-20 | P3 | 第三方声明分散，安装器无许可页，关于页未列 Bun/WebView2/FFmpeg | 否 |
| PMB-21 | P3 | 内部命名（`@toonflow/*`、`toonflowCanvas`、`x-toonflow-*` 等） | 否（建议保留） |
| PMB-22 | P3 | `editingC3.test.ts` 时序敏感，偶发采样不到中间进度 | 否 |
| PMB-23 | P3 | 验证工具 `inspect-plan` 对 v2 `adoptMedia` 步骤误报 | 否 |
| PMB-24 | P3 | 首页快捷指令只填文字，首次使用者不知道下一步会得到什么 | 否 |

### 10.2 逐项说明

#### PMB-01（P0）受控内测默认模型无法发起创作计划

- **描述**：受控内测默认对话连接「eVideo 本机合成模型 / 本机合成对话」返回固定文本 `这是 eVideo 本机合成模型的模拟回复，未连接任何外部模型服务。`，不会发出 `submitCreativePlanV2` / `executeCreativePlan` / `submitEditPlan` 等工具调用；其他真实 Provider 在请求发出前被 R2 闸门拒绝。
- **证据**：`toonflow/apps/desktop/src/syntheticLoopback.ts:10,18,38`；`apps/desktop/src/index.ts:91`（Windows x64 受控构建固定 `controlledBeta`）；实施计划 6.8(2) 原文；A2/C3/E2E 证据全部使用 `verification/syntheticAgentServer.ts` / `desktopSandbox.ts`；截图中的模型选择器为验收夹具模型。
- **用户影响**：普通测试者只能建项目、发消息、收到一句固定回复；故事、分镜、角色、媒体、剪辑、成片六个领域全部不可达。
- **依赖**：无前置；是 PMB-02～PMB-07 生效的前提。
- **建议**：批准「合成 Agent 最小能力扩展」——只在 `eVideoSyntheticLoopback` + 回环端点 + `controlledBeta` 下，让合成 Chat 依据用户消息返回脚本化的工具调用序列（先 `submitCreativePlanV2`，确认后 `executeCreativePlan`；剪辑请求 `submitEditPlan`），仍不连接任何真实服务、不产生费用。实现位置限 `apps/desktop/src/syntheticLoopback.ts` 与必要的受控测试；不得放宽 R2 闸门、不得允许用户自建回环连接。备选：提供「一键示例创作」入口（只读演示），但不关闭本条。
- **负责人决策**：是。这是 V2.0 主线上「合成 Agent 创作闭环完善」的第一步。

#### PMB-02（P1）工程内容没有产品内查看/编辑入口

- **描述**：`story`、`characters`、`scenes`、`shots`、`assets` 只写在 `project.json` 与计划卡摘要里；没有项目内容页，也没有只读列表。
- **证据**：全仓 `apps/web/src` 检索 `project.story` / `story.script` / `outputAssetIds` 只命中 `creativePlanCard.vue`；实施计划 2.4 第 8 行与 E2E 结论均记为 B-01。
- **用户影响**：写完的故事/镜头无法读回、无法手改；模型不可用时不能修正；重开项目后只能翻聊天记录找。
- **依赖**：PMB-01（先有内容）；与 PMB-03 同一处布局。
- **建议**：做最小「项目内容」视图（可放右侧新页签或项目页）：故事（标题/简介/剧本，只读+基本编辑）、镜头列表（顺序、描述、所属场景、角色、产物）、角色/场景列表、素材列表；复用 `/api/project/get`、`/api/project/save` 与现有 schema，不做新编辑器框架、不做专业分镜板。
- **负责人决策**：是（B-01 此前未明确纳入 V2.0；建议纳入最小只读+基本编辑）。

#### PMB-03（P1）主画布恒为空且无下一步动作

- **描述**：V2 内容不落画布（D04）；画布空态只有一句说明，没有可点的下一步；Windows 分支还去掉了画布上的生成快捷入口。
- **证据**：截图 `phase2-e2e/03c`、`05`、`12`（大块空白点阵）；`canvasEmpty.vue`（`v-else` 分支只有说明）；`pages/workspace/index.vue` 中画布与 `project.json` 无数据关联。
- **用户影响**：最大面积传达「这里什么都没有」；用户不知道成果在哪。
- **依赖**：PMB-02。
- **建议**：最小方案——空态加两个动作（「查看项目内容（4 个镜头）」「继续 AI 创作」），并显示项目统计（镜头数/素材数/成片数）；是否把画布在 V2 内测默认收起，需负责人定。
- **负责人决策**：是（是否默认隐藏/收起画布；不影响 V1 画布数据）。

#### PMB-04（P1）内部编排指令进入用户对话

- **描述**：点「确认并执行」后把 `已确认创作计划 <uuid>…executeCreativePlan…` 作为用户消息发送并持久化到会话。
- **证据**：`components/agent/conversation.vue:495`；截图 `a2/05-completed.png`、`phase2-e2e/03c`。
- **用户影响**：像系统提示泄漏；每条确认都多一条"用户说的话"；导出/回看时语义错误。
- **依赖**：无（可独立改）。
- **建议**：改为内部触发（不写入用户可见消息，或折叠为一行「已确认，开始执行」系统提示）；`executeCreativePlan` 工具调用照旧。同步检查 `planApproved` 事件的持久化路径。
- **负责人决策**：否。

#### PMB-05（P1）计划/成片卡暴露内部标识

- **描述**：`执行 Run 54bc80bf`、`依赖步骤 #20、#18`、`工程对象 c79a3010`、`工程素材 836ffed7`、`adopt4`/`img2`/`shot2` 标签、`assets/editing/72571f09-….mp4`、`派生自 2efdf969…`、`审批时工程 revision 14`。
- **证据**：`creativePlanCard.vue:21,49-52,375-379`；`editPlanCard.vue:117,128`；截图 `a2/11-failure-detail.png`、`phase2-e2e/12-final-video-playing.png`。
- **用户影响**：不可读、不专业、易被误认为错误；降低对产物的信任。
- **依赖**：无。
- **建议**：默认只显示用户语言（「生成镜头 02 的图片」「登记为镜头 02 素材」「由 3 个镜头合成 · 8.0 秒」）；ID/哈希/revision 收进已有的「查看技术细节」折叠；动作标签补全中文映射。
- **负责人决策**：否。

#### PMB-06（P1）剪辑编辑是工程表单

- **描述**：片段编辑为 `开始 ms` / `结束 ms` 数字框、UUID 下拉、上移/下移/删除/启用；无缩略图、时长、预览、拖拽。
- **证据**：`editPlanCard.vue:43-52`；截图 `phase2-e2e/07-editplan-edit-form.png`。
- **用户影响**：普通用户无法完成"裁剪/调序"；只能照抄毫秒数。
- **依赖**：PMB-01。
- **建议**：见第 8 节 #2——秒为单位 + 时长显示 + 缩略图 + 点击预览（Artplayer），保留上移/下移；不引入时间线库。
- **负责人决策**：否。

#### PMB-07（P1）三种入口不一致

- **描述**：首页 `draftComposer` 与项目内 `messageInput` 两套组件/文案/能力；项目内占位符仍是「@ 提及节点输出或全局素材」。
- **证据**：`homeComposer.vue`、`draftComposer.vue:4`、`messageInput.vue:109`；截图输入框占位符。
- **用户影响**：同一产品两种说法；@ 提及对 V2 用户没有可用对象。
- **依赖**：PMB-02（若提供项目内容视图，@ 提及可改为镜头/角色/素材）。
- **建议**：统一为一套输入组件与文案；@ 提及在 V2 语境改为「镜头 / 角色 / 素材」，或在 V2 分支隐藏 @ 入口。
- **负责人决策**：否。

#### PMB-08（P1）构建制品不代表当前工作树

- **描述**：R3 冻结的 V2 安装包（12-21）早于 U2–U4 授权接入与 12-23 的 dev 启动修复；dev 产物（12-23）是开发构建且指向回环授权服务；没有任何制品对应当前 132 条未提交修改。
- **证据**：`out/r3DataPathFixArtifacts/20261221-154000/v2`、`toonflow/build/desktop/products/v2/**` 时间戳；git HEAD/工作区。
- **用户影响**：现在拿不到一个「包含当前全部能力」的可交付包；R4 无法在旧包上做。
- **依赖**：PMB-01～PMB-06 完成后再构建，避免重复。
- **建议**：核心闭环 + 界面修正完成后，授权一次 V2 构建（dev 或 internal-test 配置），随后进入 R4。
- **负责人决策**：是（构建授权与时点）。

#### PMB-09（P2）通知标题 Toonflow

- **描述**：桌面通知标题仍使用上游名。
- **证据**：`conversation.vue:604,699` `showNotification({ title: "Toonflow", … })`。
- **用户影响**：可达的品牌残留（Windows 通知中心/横幅）。
- **建议**：标题改用产品名（与 `productIdentity.productName` 一致），正文保留中文。
- **依赖**：无。
- **决策**：否。

#### PMB-10（P2）V2 界面未接入 i18n

- **描述**：V2 新增/改写的界面未接入 i18n，与语言切换并存。
- **证据**：第 6.4 节清单（`translate(` 计数为 0，中文行数 7–96）；`general/panels/ui.vue:24-27` 提供语言选择。
- **用户影响**：切换英文后中英混杂；对外内测显得未完成。
- **建议**：二选一——接入现有 `@toonflow/i18n`（工作量集中在 9 个文件）；或内测期在 Windows 分支隐藏语言切换并在 R6 说明「当前仅中文」。
- **依赖**：PMB-14（口径）；PMB-02（新视图文案）。
- **决策**：是。

#### PMB-11（P2）无效的审批方式控件

- **描述**：首页「审批方式」下拉不产生任何效果。
- **证据**：`draftSession.ts:3`；`draftComposer.vue:14-17,50-52`；`submit()` 只发 prompt/attachments/model/reasoningEffort；全仓无其他消费者。
- **用户影响**：用户以为改了审批策略，实际没有任何作用。
- **建议**：接入实际审批策略，或本期内移除该下拉（保留「完全访问权限·未开放」说明也可一并去掉）。
- **依赖**：无。
- **决策**：否。

#### PMB-12（P2）模型设置无受控内测提示

- **描述**：模型设置未反映受控内测的执行约束。
- **证据**：`catalogPanel.vue`（新增连接/编辑/归档/测试连接/任务测试均启用，无 `controlledBeta` 文案）；R2 闸门在请求前拒绝。
- **用户影响**：用户配置 OpenAI/Kling 后只会收到 403；浪费时间并怀疑产品坏了。
- **建议**：受控内测在面板顶部加一行说明；「新增连接/测试连接/任务测试」置灰或折叠；保留「本机合成模型」可见。
- **依赖**：R2 闸门（不改）。
- **决策**：否。

#### PMB-13（P2）术语不统一

- **描述**：同一对象/动作有多种叫法。
- **证据**：第 6.3 节。
- **用户影响**：同一对象多种叫法，用户不确定「素材/素材库/项目素材」是否同一处；文案显得不专业。
- **建议**：一次文案清单统一（工程素材→项目素材；派生剪辑结果→成片；AI 对话→AI 创作）。
- **依赖**：PMB-14。
- **决策**：否。

#### PMB-14（P2）产品名口径

- **描述**：产品名存在多种写法。
- **证据**：第 6.3 节；`packages/assets/productProfile.ts`（`eVideo V2`）、`hello/index.vue`（欢迎来到 eVideo）、`homeComposer.vue`（欢迎使用 eVideo）、`workbenchNav.vue`（eVideo v{{version}}）。
- **用户影响**：同一应用在不同位置显示三种名字，用户不确定自己用的是哪个版本；内测反馈也难以归因。
- **建议**：对外口径二选一并写进 R6：A）产品名 `eVideo`，版本 2.0.0，安装包/窗口可保留 `eVideo V2` 以示与 V1 共存；B）产品名统一 `eVideo V2`，欢迎页同步。安装身份与数据目录不动。
- **依赖**：无。
- **决策**：是。

#### PMB-15（P2）文档面板暴露内部文件

- **描述**：文档面板暴露内部文件，编辑时给技术报错。
- **证据**：`routes/workspaces/files/list.ts` 不过滤；`utils/project/protection.ts:42` 抛 `project.json 只能通过统一创作工程接口修改`（409 `PROJECT_FILE_PROTECTED`）。
- **用户影响**：普通用户会看到 `project.json`、`.evideo-render`、`assets/editing` 等内部结构；尝试编辑得到技术报错。
- **建议**：文档树隐藏 `project.json` 与 `.evideo-render`（或把 `project.json` 显示为只读「工程数据」）；错误文案改为人话（「工程数据请在项目内容中修改」）。
- **依赖**：无。
- **决策**：否。

#### PMB-16（P2）i18n 字典残留 94 条 Toonflow 文案

- **描述**：i18n 字典保留上游品牌文案并随包发布。
- **证据**：`packages/i18n/src/locales/zhCn.json` 4043 键中 94 键含 Toonflow（`© {0} Toonflow · 保留所有权利。`、`你好，我是 Toonflow 助手`、`退出 Toonflow`、`toonflow.net`、`GitHub 仓库：HBAI-Ltd/Toonflow-app` 等）；`build/web/assets/*.js` 多处命中。
- **用户影响**：当前导航不可达，但随包发布；一旦恢复账户/插件市场/MCP/设备互联即露出。
- **建议**：不批量替换全仓；对当前可达面板引用的键做定向清理，其余在 R6 前随未用面板一并处理；保留版权归属（关于页、LICENSE）。
- **依赖**：PMB-10。
- **决策**：否。

#### PMB-17（P2）进度与失败文案偏工程

- **描述**：进度与失败反馈偏工程口吻。
- **证据**：C-04（1.5 s 轮询在 4.1 s 成片上只采到 0% 帧）；`a2/11-failure-detail.png` 步骤行「失败 · loopback / mock-image」「依赖步骤 #10」；受控拒绝文案「受控内测仅允许本机合成/回环模型，已拒绝真实模型调用。」（`controlledExecution.ts:62`）。
- **用户影响**：短成片看不到中间进度，以为卡住；失败原因看不懂，不知道能不能重试。
- **建议**：渲染/计划卡片增加阶段文案（「正在渲染 2/3 段」），完成即刷新；失败原因映射为用户语言并保留原始码在技术细节。
- **依赖**：PMB-05。
- **决策**：否。

#### PMB-18（P3）组件栈重复

- **描述**：UI 组件与 Markdown 渲染栈重复。
- **证据**：`apps/web/package.json`；`cherryIconFont.ts`（仅因 TDesign chat 需要 cherry 图标字体）；`messageList.vue:98-109`、`toolMessage.vue:32` 为 TDesign chat 唯一使用处；Markdown 四栈。
- **用户影响**：间接影响：聊天区与其他界面两套样式，包体偏大；不影响功能。
- **建议**：冻结新增 TDesign 使用；V2.x 评估移除。不阻塞 V2.0。
- **依赖**：无（V2.x 评估）。
- **决策**：是（是否排期）。

#### PMB-19（P3）隐藏工作台与模板台

- **描述**：已实现的工作台与模板台被开关隐藏，成为死代码。
- **证据**：`studioFeatures.ts:1` `studioExtrasEnabled=false`；`workspace/index.vue:56,143`；`home/index.vue` 中 `creativeDesk` 仅在非 Windows 分支渲染；`components/studio` 52 个文件 225 KB，其中约 34 个文件 157 KB 属被隐藏部分（`projectShots/projectSubjects/projectCamera/projectVersions/projectHandoff/review*/templateShelf/templateFork/createTemplateCopy/creativeDesk` 等），仍被静态 import 进包。
- **用户影响**：维护者容易把「代码在」误当「功能可用」；包体与心智负担。
- **建议**：V2.0 内不做接入（它们读 V1 画布节点与 `eVideoStudio/index.json`，与 V2 工程是两套数据）；在计划中标注为「V1 资产，Windows 分支不可达」，V2.1 再决定复用或归档。
- **依赖**：负责人决策（保留/归档/接入）。
- **决策**：是（保留/归档/接入）。

#### PMB-20（P3）第三方声明分散

- **描述**：第三方许可声明分散。
- **证据**：`about/index.vue` 仅列 Toonflow MIT + 启动动画；`installer.nsi:245-250,301` 把 bun/WebView2/FFmpeg 许可放进 `$INSTDIR\data\ffmpeg\win32-x64`；无许可页。
- **用户影响**：用户与审计方难以在应用内找到完整第三方声明；许可文件与 FFmpeg 数据混放。
- **建议**：关于页加「第三方声明」汇总（或链接到安装目录 licenses）；安装器许可文件目录规范化。不删除任何现有版权文字。
- **依赖**：无。
- **决策**：否。

#### PMB-21（P3）内部命名

- **描述**：内部技术命名保留。
- **用户影响**：无（普通用户不可见）。
- **证据**：`packages/*/package.json` 的 `@toonflow/*`；`toonflowCanvas` / `toonflow.projectList` 等本地键；`apps/desktop/src/index.ts` 的 `x-toonflow-*` 头、`TOONFLOW_DATA_DIR` 等环境变量。
- **建议**：保留（B/C 类）。仅在 R6 发行说明中说明"内部标识与开源来源"。
- **依赖**：无。
- **决策**：否。

#### PMB-22（P3）`editingC3` 时序敏感

- **描述**：`editingC3` 测试对时序敏感。
- **证据**：实施计划 6.6 说明同一代码连续运行曾 2 次未采到中间进度；E2E 会话也记录首轮全 0、重跑通过。
- **用户影响**：无（仅测试稳定性）；可能让回归结果看起来不稳定。
- **建议**：不改断言强度；把采样改为等待事件或放宽为「至少一次非零」；低优先。
- **依赖**：无。
- **决策**：否。

#### PMB-23（P3）验证工具 `inspect-plan` 误报

- **描述**：验证工具 `inspect-plan` 对 v2 步骤误报。
- **证据**：E2E 会话第 10 节。
- **用户影响**：无（仅验证工具）；会让验收日志出现假失败。
- **建议**：`verification/evideoVerify.ts` 按 v2 步骤形状判断；不影响产品。
- **依赖**：无。
- **决策**：否。

#### PMB-24（P3）快捷指令无预期说明

- **描述**：首页快捷指令只填文字，没有预期说明。
- **证据**：`homeComposer.vue` 三个按钮仅 `append(text)`。
- **用户影响**：首次使用者点了快捷指令只看到一句被填进输入框的文字，不知道发送后会发生什么。
- **建议**：配合 PMB-01/02/03 给出「会发生什么」的一句话；或直接给一个可点击的示例。
- **依赖**：PMB-01/02/03。
- **决策**：否。

---

## 11. 下一阶段最小实施顺序

衔接方式：直接落实实施计划 7.5 主线中 U5 之后的「合成 Agent 创作闭环完善」，不新增平行规划；UI/品牌问题跟随对应功能同步做；品牌/文案集中一批；组件替换只在有明确收益时做；不重开 A1/A2/C1–C3/M0/R1–R3；U5-L3/L4/L5 暂缓，待核心产品完善后统一安排。

| 顺序 | 工作包 | 覆盖问题 | 产出（可验收） | 前置 |
| --- | --- | --- | --- | --- |
| M0 | 负责人决策 | PMB-01、02、03、08、10、14 | 6 项口径确认（第 12 节） | 无 |
| M1 | **合成 Agent 创作闭环**（P0） | PMB-01 | 受控内测默认构建中，普通测试者用自然语言即可走通「计划 → 确认 → 执行 → 素材 → 剪辑 → 成片 → 导出」，不依赖 `verification/` 夹具；R2 闸门不变；新增/更新的自动化测试通过 | M0 |
| M2 | **计划卡与剪辑卡产品化**（与 M1 同一批交付） | PMB-04、05、06、17 | 对话里不再出现内部编排指令；步骤/成片只显示用户语言（ID 收进技术细节）；剪辑编辑以秒、缩略图、时长、预览呈现 | M1 |
| M3 | **项目内容最小视图 + 画布空态** | PMB-02、03、07、24 | 能在产品内读回故事/镜头/角色/场景/素材并做基本编辑；空画布给出下一步；输入入口统一 | M0、M1 |
| M4 | **品牌/文案/i18n 集中批** | PMB-09、10、11、12、13、14、15、16 | 通知标题、产品名口径、术语表、语言策略、无效控件、模型面板提示、文档树隐藏内部文件、i18n 残留清理一次做完 | M0；与 M3 并行 |
| M5 | 构建与 R4 | PMB-08 | 授权构建一次；干净 Windows x64 上 3 次黄金流程（合成 Agent）与工程隔离/素材完整性；证据封存 | M1–M4 |
| M6 | R5 / R6 | — | V1 兼容、升级回退、卸载保留、重装恢复；发行说明披露（D04/D05/默认合成/最小单轨） | M5 |
| M7 | U5-L3 / L4 / L5（暂缓） | — | 按负责人统一安排恢复 | M5 之后 |
| 不进本轮 | PMB-18/19/20/21/22/23 | — | 组件收敛、隐藏工作台处置、第三方声明集中、内部命名、测试稳定性、验证工具 | 视 M5 后资源 |

最小可用判断（M1–M5 完成即可对内测）：**一个没看过文档的测试者，在受控内测安装包上，不需要任何夹具、不需要看 `project.json`、不需要读 UUID，就能从一句话走到一条能播放、能另存、能导出的成片。**

不做清单（沿用 D02–D06，不重开）：专业时间线/多轨/字幕/转场；ZIP 导入 UI；运行历史随 ZIP 迁移；任务中心/审批收件箱/完整向导/帮助中心/Agent Eval/Feature Map/共享 contracts；真实付费模型；U5-L3/L4/L5（暂缓）。

---

## 12. 需要负责人决策的事项

1. **PMB-01 的关闭方式**：是否批准「受控内测合成 Agent 最小能力扩展」（仅内置回环连接、仅受控模式、脚本化工具调用，仍零真实调用）？备选：只做只读示例演示（不关闭 P0）。
2. **B-01（PMB-02）是否纳入 V2.0**：建议纳入「只读 + 基本字段编辑」的最小视图；不做专业分镜板。
3. **画布口径（PMB-03）**：V2 内测是否默认收起/隐藏空画布，把右侧抽屉或新页签作为主内容区？（不改 V1 画布数据与格式。）
4. **品牌口径（PMB-14）**：产品名统一为 `eVideo`（版本 2.0.0）还是 `eVideo V2`；安装包/快捷方式是否保持 `eVideo V2`。
5. **多语言口径（PMB-10）**：V2 内测接入 i18n，还是先隐藏语言切换并在 R6 说明「当前仅中文」。
6. **构建授权（PMB-08）**：M1–M4 完成后是否授权一次 V2 构建用于 R4；是否重建 12-21 的安装包（旧包保留不动）。
7. **U5 后续**：U5-L2 人工验收结论；确认 U5-L3/L4/L5 暂缓至 M5 之后；R4/R5/R6 与 U5 的合并门禁方式。
8. **PMB-18/19 的排期**：是否在 V2.x 评估移除 TDesign/cherry 依赖；隐藏的 5 页镜头工作台与模板台是保留、归档还是 V2.1 接入。
9. **历史材料补充**：请提供 `01a20b8c`（11-24）、`01a230a7`（12-01）、`01a25939`（12-09）三次 UI 评估的会话导出或摘要，以便把其建议补进第 9 节；不阻塞 M0–M4。

---

## 13. 完成状态与边界

- 本轮只新增本文件并在实施计划追加第十三部分与顶部状态行；未改产品源码、未构建、未安装、未运行测试、未启动桌面、未提交、未推送。
- 未清理、覆盖、回滚、暂存任何既有工作；U5-L2 的授权服务与隔离目录保持原样；未把已验收阶段重新列为待实施任务。
- 本文件中的严重程度与实施顺序是建议，需负责人确认后另行开实施任务；不自动启动 M1。

```text
EVIDEO_V2_PRODUCT_MATURITY_BASELINE_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

---

## 14. M0 决策接受与 R2 策略修订（2026-12-23）

状态：`EVIDEO_V2_PRODUCT_MATURITY_M0_DECISIONS_ACCEPTED`

负责人已批准 M0 修订决策：**复用现有 Model Catalog / Provider，接入真实基础 LLM，建设真实 LLM 驱动的创作 Agent**。本节记录正式决策与随之而来的 R2 策略修订；第 1–13 节为 2026-12-23 只读调查原文，保留不改写（其中「合成 Agent 最小能力扩展」的原 M1 建议已被本决策替代，见 14.5）。

### 14.1 负责人已确认的产品决策

1. eVideo 的主要创作入口采用**真实 LLM 驱动的对话式 Agent**。
2. 基础 LLM 必须**优先复用现有 Model Catalog、Provider、凭据和模型配置体系**；不单独建设第二套模型管理和 API Key 管理系统。
3. 真实 LLM 可用于：基础对话、自然语言意图理解、Creative Plan 生成、Agent 推理、受控工具选择与调用。
4. 真实图片 Provider 继续禁止；真实视频 Provider 继续禁止；其他未明确批准的真实 Provider 能力默认禁止。
5. 合成模式保留，主要用于自动化测试和工程验证，**不作为正式创作入口的主要实现**。
6. U2–U4 用户授权与安全边界继续有效；不因本任务扩大 V2.0 专业剪辑范围。
7. 本任务不开放真实图片和视频模型调用。

### 14.2 Chat LLM 与媒体 Provider 的能力隔离

- 隔离点在实际 Provider 调用边界（`packages/modelCatalog/controlledExecution.ts` 的 `assertModelExecutionAllowed`），按**模型能力**（`capabilityId`）判定，不按 Provider 名称、端点、工具参数或前端按钮。
- 受控内测（`controlledBeta`）的真实调用白名单只有 `chat`；`image`、`video`、`vision`、`transcription` 与无能力的调用一律在请求发出前拒绝。
- 合成（`executionKind === "synthetic"`）继续放行，仅用于本机合成图片/视频与本机合成连接。
- 模型输出不能成为权限依据：工具白名单、参数 Schema、用户确认、项目范围、业务状态与幂等继续由 eVideo 侧执行（`agent/tools/creativePolicy.ts`、`creativeRuns.ts`、`governAgentTools`）。

### 14.3 M1 交付范围（本决策后的正式范围）

| 项 | 内容 |
| --- | --- |
| M1 主题 | 真实 LLM 驱动的创作 Agent（真实对话 + Creative Plan + 受控工具调用 + 用户确认 + 项目持久化） |
| 真实开放 | 经 Model Catalog 配置的真实 Chat 模型：多轮对话、意图理解、Creative Plan 规划、Agent 推理、受控工具选择与调用 |
| 继续禁止 | 真实图片 Provider、真实视频 Provider、Agent 间接媒体调用、Provider 别名/任务恢复/内部调用绕过 |
| 合成模式 | 保留为独立测试能力：本机合成图片/视频仍是默认媒体执行能力；内置「本机合成对话」只作工程测试，不再作为对话默认模型 |
| 默认模型 | 对话默认不再指向合成模型；用户没有配置可用对话模型时提示去「设置 → 模型」配置，不自动切换到未授权模型 |
| 界面 | 只做完成闭环必要的界面：真实 AI 对话与当前模型标识、模型失败原因、媒体能力受限提示、受限任务不伪装成功 |
| 不在本轮 | M2–M4 其他 UI 改造；真实媒体生成；R4/R5/R6 构建与干净机验收；U5-L3/L4/L5 |

### 14.4 R2 策略修订记录

`R2_CONTROLLED_MODEL_SAFETY_POLICY_REVISED`

- **原 R2 历史验收结果（保留，不改写）**：2026-12-18 `EVIDEO-V2-R2-CONTROLLED-MODEL-SAFETY` 的验收结论是 `EVIDEO_V2_R2_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS`，其内容为：受控内测默认只允许本机合成适配器与内置回环合成连接执行，真实 Provider 在请求发出前被拒绝（R2-FIX-01 默认本机合成模型、R2-FIX-02 服务端执行模式闸门、R2-FIX-03 V1 配置隔离）。该历史事实与证据（`verification/evidence/v2-r2-controlled-model-safety-20261218/`）继续有效，**不得把原 R2 描述为从未允许真实 Provider 调用**。
- **本次负责人批准的策略变更**：M0 修订决策（14.1–14.3）将受控内测的真实调用边界由「一律拒绝真实 Provider」改为「按模型能力只开放 `chat`」。这是策略变更，不是对原 R2 结论的更正。
- **本次实际实施内容**：`controlledExecution.ts` 增加 `capabilityId` 维度；`chatV2.ts` 传入 `chat`；`localProviders.ts`、`generation.ts` 传入媒体能力；受控内测对话默认不再指向合成模型（旧默认会被清除）；新增只读工具 `listMediaModels` 供真实 LLM 查询当前可执行媒体模型；对话目录投影 `executionKind`，界面标注「真实 AI / 本机合成」并在无对话模型时提示配置。
- **尚未实施的能力**：真实图片/视频/识图/转写调用；真实媒体 Provider 连接测试；真实 Provider 的工具级媒体旁路（保持拒绝）；R4 构建与干净机验收；M2–M4 界面改造。
- **回归口径**：`verification/controlledModelSafety.test.ts` 按修订后的策略重写并通过（13 pass，Bun 1.4.4）；新增 `verification/m1RealChatAgent.test.ts`（5 pass）与 `verification/m1RealChatAcceptance.ts`（负责人已配置真实模型验收）。

### 14.5 被替代的原 M1 方案

第 11 节表格中「M1 合成 Agent 创作闭环：受控内测默认构建中让合成 Chat 依据用户消息返回脚本化工具调用」的方案被本决策替代：正式创作入口改由真实 LLM 驱动，合成模式退回自动化测试与工程验证用途（见 14.1 第 5 条）。第 11 节原文保留为决策前的建议记录。

```text
EVIDEO_V2_PRODUCT_MATURITY_M0_DECISIONS_ACCEPTED
R2_CONTROLLED_MODEL_SAFETY_POLICY_REVISED
```

---

## 15. M1 负责人验收与 M2 计划卡产品化（2026-12-23）

本节只追加状态，不改写第 1–14 节历史结论。完整记录见 `docs/eVideoV2M1RealLlmCreativeAgentReport.md`、`docs/eVideoV2M2PlanCardProductizationReport.md`、`docs/eVideoV2ImplementationPlan.md` 第十四/十五部分与 `docs/eVideoV2ProductStrategyAndRoadmap.md` 第 33/34 章。

### 15.1 M1 已由负责人正式接受

- 负责人真实桌面验收结论：`EVIDEO_V2_PRODUCT_MATURITY_M1_ACCEPTED_WITH_KNOWN_LIMITATIONS`。
- M1 的已知限制保持原样（真实图片/视频 Provider 仍禁止、真实 LLM 是否把媒体步骤放进计划取决于模型判断、未做构建与干净机验收）。M1 报告与证据 `verification/evidence/v2-m1-real-llm-creative-agent-20261223/` 保留，不覆盖、不改写。
- 本轮 M2 不重开 M1 能力边界，未开放任何新的模型能力。

### 15.2 M2 状态

`EVIDEO_V2_PRODUCT_MATURITY_M2_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

本轮完成（对应任务卡 M2-01～M2-05 与两个附带 UI 问题）：

1. **M2-01 计划卡产品化**：默认视图只显示用户语言（计划名称、目标、故事/角色/场景/镜头、状态、需确认内容、已完成内容、未完成/受限原因、下一步操作）；计划编号、Run、步骤 key/ID、依赖、任务 ID、对象/素材 ID、`providerId/modelId`、哈希、路径全部收进「技术信息（排查用）」折叠。
2. **M2-02 确认流程产品化**：确认/继续执行触发的内部指令改以 `origin: "planConfirmation"` 记录，界面只显示一行系统提示「已确认创作计划」，不再作为普通用户消息展示；指令原文仍进入模型上下文，确认与执行链路未改；未确认计划仍不能执行；失败不显示成功。
3. **M2-03 计划修改体验**：确认现有架构不支持安全原位修改（`savePlanEdits` 仅改文案、批准后不可改），沿用「重新提交新计划」；新增 `supersedes` / `supersededBy` 记录新旧替代关系，卡片与工具结果如实表达「旧计划已被替代并取消」，并修正提示准则禁止助手声称旧计划仍然保留；已执行完成的计划不会被改写。
4. **M2-04 计划版本表达**：新增用户可见 `contentVersion`（只在用户修改计划内容时 +1），与内部并发控制 `revision` 分离；`revision` 未被篡改，并发、幂等、审批摘要与执行绑定不变。
5. **M2-05 执行结果与媒体能力反馈**：步骤区分「尚未执行 / 正在执行 / 已完成 / 失败 / 受限未执行（`blockedByPolicy`）」；计划含外部模型媒体步骤时提前说明会被限制；策略拦截仍在请求前发生，不产生媒体任务记录、不伪装成功。
6. **附带 UI**：Image/Video 默认模型展示的根因是 Web 渲染进程未同步桌面宿主的受控内测判定（`buildScope=production` 下合成适配器被过滤），已做最小展示修复；模型按钮增加完整名称 Tooltip、最小宽度与窄窗口适配。

### 15.3 尚未解决 / 后续

- 不阻断：对话式修改仍走重新提交；历史会话里旧的内部确认消息不回溯改写；剪辑计划卡（PMB-06）与其余工程化文案未处理；界面呈现未做真实桌面走查（需负责人验收）。
- 需负责人决策：是否接受「重新提交 + 明确新旧关系」作为 M2-03 最终方案；M3/M4 范围与 R4 构建时点。
- M3（项目内容视图、画布空态）、M4（品牌/文案/i18n）、剪辑卡产品化、R4 构建与干净机验收仍为后续阶段，未启动；U5-L3/L4/L5 仍暂缓。
- 本轮未构建安装包、未改 U2–U4、未开放真实媒体模型、未提交、未推送。

```text
EVIDEO_V2_PRODUCT_MATURITY_M1_ACCEPTED_WITH_KNOWN_LIMITATIONS
EVIDEO_V2_PRODUCT_MATURITY_M2_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

---

## 16. M2 负责人验收与 M3 项目内容视图（2026-12-23）

本节只追加状态，不改写第 1–15 节历史结论。完整记录见 `docs/eVideoV2M2PlanCardProductizationReport.md`、`docs/eVideoV2M3ProjectContentWorkspaceReport.md`、`docs/eVideoV2ImplementationPlan.md` 第十五/十六部分与 `docs/eVideoV2ProductStrategyAndRoadmap.md` 第 34/35 章。

### 16.1 M2 已由负责人正式接受

- 负责人验收结论：`EVIDEO_V2_PRODUCT_MATURITY_M2_ACCEPTED_WITH_KNOWN_LIMITATIONS`。M2 报告与证据 `verification/evidence/v2-m2-plan-card-productization-20261223/` 保留，不覆盖、不改写。
- M2 已知限制保持原样（对话式修改走「重新提交新计划」、历史会话内部确认消息不回溯改写、剪辑计划卡与其余工程化文案未处理、真实图片/视频仍禁止）。本轮 M3 不重开 M2 结论。

### 16.2 M3 状态

`EVIDEO_V2_PRODUCT_MATURITY_M3_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

本轮目标：让用户在工作台中直接看到、浏览和理解 AI 创作产生的作品内容。完成内容：

1. **M3-01 项目内容导航**：内测工作台主区域左侧「项目内容」导航，按真实 `project.json` 动态展示故事/角色/场景/镜头/素材及数量；空分类有合理空状态；点击选中并查看详情；加载/错误有明确反馈；不显示 UUID、内部路径、Run ID、Hash。
2. **M3-02 主画布内容展示**：主区域默认从「当前画布暂无内容」改为项目内容视图（顶部「项目内容 / 画布」可切换，原节点画布保留）；故事（标题/简介/正文/创作信息）、角色（名称/设定/视觉素材/出场镜头）、场景（名称/环境描述/视觉素材/相关镜头）、镜头（编号/描述/关联场景/关联角色/图片与视频素材/素材状态）、素材（真实文件预览/类型/来源/关联关系）；未选择时显示工程概览。
3. **M3-03 动态空状态与下一步引导**：按真实状态给出唯一最相关的下一步（从对话开始创作故事 → 设计角色 → 设计场景 → 规划分镜 → 为镜头规划视觉素材 → 准备视频素材 → 剪辑与导出 → 已完成不再推荐）；涉及真实图片/视频的步骤如实说明「当前内测版本尚未开放真实图片和视频生成」；引导只把建议写入对话草稿，不自动发送、不绕过确认。
4. **M3-04 对话创作与工程视图联动**：受控写入工具完成 / 本轮结束 / 计划完成或采用产物后派发 `toonflow:project-updated`，项目内容视图重新读取 `GET /api/project/get`；响应按目录 + 请求序号 + 工程 id + revision 校验丢弃过期结果；无本地工程缓存、无乐观 UI；切换项目按 `directory` 重建；刷新/重启后从真实工程恢复。
5. **M3-05 基础 UI 体验**：沿用现有设计 token 与 Element Plus 组件，无新依赖；加载/空/错误/选中/滚动/窄窗口（容器查询折叠导航）/素材预览/视觉层级均已处理。

### 16.3 边界

- 未修改 Project Model 与 `project.json` 持久化契约（未新增字段、未迁移、视图全程只读）；未修改 M1/M2 已验收能力、U2–U4、工具白名单与执行链路；未开放真实图片/视频 Provider。
- 本轮只改 `toonflow/apps/web` 展示层与 `verification/`、`docs/`；未改 `apps/server`、`packages`、`apps/desktop`。
- 未构建正式安装包、未安装、未做干净机验收；未 commit/push。

### 16.4 尚未解决 / 后续

- 不阻断：角色/场景只有单个 `description` 字段（外观/性格/背景合写其中）；镜头不记录单独生成状态，界面只反映已登记的产物素材；素材无尺寸/时长元信息；后台异步渲染只在计划卡轮询、焦点回归或手动重读时反映；真实桌面 UI（含窄窗口 M3-T12）需负责人验收。
- 需负责人决策：是否接受上述表达与「引导只填草稿」的交互口径；M4 / R4 的启动时点。
- M4（全局品牌清理、完整 i18n、剪辑计划卡产品化等）、R4（隔离构建、工程安全验证、正式安装包与干净机验收）保持后续状态，未启动；U5-L3/L4/L5 仍暂缓。

```text
EVIDEO_V2_PRODUCT_MATURITY_M2_ACCEPTED_WITH_KNOWN_LIMITATIONS
EVIDEO_V2_PRODUCT_MATURITY_M3_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE
```
