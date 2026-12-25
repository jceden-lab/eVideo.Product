# eVideo V2.0 产品战略、现状审计与迭代路线图

任务编号：`EVIDEO-V2-STRATEGY-02`（基于 `EVIDEO-V2-STRATEGY-01` 的定向修订）

文档状态：`EVIDEO_V2_STRATEGY_REVISED_PENDING_OWNER_APPROVAL`

最新整合回写（2026-12-17，`EVIDEO-V2-PHASE2-INTEGRATION-REVIEW`）：`EVIDEO_V2_PHASE2_INTEGRATION_REVIEW_COMPLETE`（见第 26 章；本节之下的原战略修订稿状态与第 1–25 章结论按历史保留）。

负责人范围决策（2026-12-18，`EVIDEO-V2-SCOPE-DECISION-01`）：`EVIDEO_V2_SCOPE_APPROVED_FOR_CONTROLLED_BETA`

> 负责人已于 2026-12-18 正式批准将 V2.0 收缩为「eVideo V2.0 Windows x64 受控内测版」，当前 V2.0 范围基线以 `docs/eVideoV2ImplementationPlan.md` 第四部分 D01–D08 为准。本文第 1–26 章的原战略目标、原 P0/P1 条目、修订说明与历史状态全部按历史保留，不改写为“一开始就是现在的范围”；其中与 D01–D08 不一致的 V2.0 范围或门禁表述（如全局任务中心、共享 contracts、Web/Server/B/C 边界、完整首次启动/模型配置向导与帮助中心等）已由该决策延期到 V2.1 或更后，不再作为 V2.0 门禁。工程数据边界（D04）、迁移承诺（D05）与安装升级策略（D07）同见该部分。

负责人用户体系决策（2026-12-22，`EVIDEO-V2-U1-DECISION-CLOSEOUT-AND-ROADMAP-ALIGNMENT`）：`EVIDEO_V2_U1_DECISION_CLOSEOUT_AND_ROADMAP_ALIGNMENT_COMPLETE_PENDING_OWNER_APPROVAL`；V2.0 用户体系（U1–U5）纳入 V2.0 主线，见第 27 章与 `docs/eVideoV2ImplementationPlan.md` 第七部分。

用户体系 U5-2 工程缺口关闭（2026-12-23，`EVIDEO-V2-U5-2-ENGINEERING-GAP-CLOSURE`）：`EVIDEO_V2_U5_2_ENGINEERING_GAP_CLOSURE_COMPLETE_PENDING_OWNER_ACCEPTANCE`；见第 31 章。该状态不表示 U5 验收或正式部署完成。

用户体系 U5-L1 内部测试授权准备（2026-12-23，`EVIDEO-V2-U5-L1-INTERNAL-LICENSE-TEST-READINESS`）：`EVIDEO_V2_U5_L1_INTERNAL_TEST_LICENSE_READINESS_COMPLETE_PENDING_OWNER_ACCEPTANCE`；见第 32 章。该状态不表示已部署局域网测试服务、已完成人工验收或已构建最终测试包。

V2.0 受控内测发布准备总盘点（2026-12-24，`EVIDEO-V2-RELEASE-READINESS-INVENTORY`）：`EVIDEO_V2_RELEASE_READINESS_INVENTORY_COMPLETE_PENDING_OWNER_APPROVAL`；见第 39 章与 `docs/eVideoV2ReleaseReadinessInventory.md`。该文件是当前发布准备的唯一执行依据，不表示 V2.0 发布就绪。
V2.0 受控内测发布准备基线修订（2026-12-24，`EVIDEO-V2-RELEASE-READINESS-BASELINE-UPDATE`）：`EVIDEO_V2_RELEASE_READINESS_BASELINE_UPDATED_PENDING_OWNER_REVIEW`；见第 40 章与 `docs/eVideoV2ReleaseReadinessInventory.md`。负责人已明确 `OD-01`–`OD-05`（负责人本地授权服务与三个内测账号；测试人员自填模型 Provider/API Key、模型配置页面属正式测试范围、费用线下且不做费用功能；允许真实 LLM/图片/视频/Vision/Transcription 实际接入能力且不得虚构；V1/V2 独立并存、V2 自身版本间支持升级与回退、不承诺 V1 原位升级；内测前清理测试占位内容与用户可见开源品牌遗留）。该文件仍是当前发布准备唯一执行依据，不表示 V2.0 发布就绪。

U5-L3 内部测试授权服务部署准备（2026-12-24，`EVIDEO-V2-U5-L3-DEPLOYMENT-READINESS`）：`EVIDEO_V2_U5_L3_DEPLOYMENT_READINESS_COMPLETE_PENDING_OWNER_DECISION`；见第 41 章与 `docs/eVideoV2ReleaseReadinessInventory.md` §18。只完成只读调查、最小 LAN HTTPS 部署方案与文档更新，**未部署**；新增负责人待决 `D-RR-18`–`D-RR-22`。不表示 V2.0 可发放内测。

内测授权服务最小部署方案（2026-12-24，`EVIDEO-V2-INTERNAL-TEST-LICENSE-MINIMAL-DEPLOYMENT`）：`EVIDEO_V2_INTERNAL_TEST_LICENSE_MINIMAL_DEPLOYMENT_PLAN_COMPLETE_PENDING_OWNER_DECISION`；见第 42 章与 `docs/eVideoV2ReleaseReadinessInventory.md` §19。范围收敛为“授权服务内置 HTTPS、取消 nginx、手动启停与手动备份”；§18 的 nginx 反代、服务化、正式 CA 等推迟至正式发布准备阶段，不再是内测阻断。未改源码、未部署。

> 负责人已于 2026-12-22 确认：V2.0 在对外发放安装包体验前必须具备完整的用户体系（一个用户只属于一个租户、每账号最多两台设备、必须联网登录并定期向中央授权服务验证、验证失败进入受限状态、第一版由管理员创建账号、授权固定到期日由管理员手动延期、V2.0 不实现账号级本地数据隔离）。本文第 11.4、14.5、18.1、18.3、18.5、21.4、25.1 等章节中把“认证/租户 ID/组织与成员权限”放在 V2.2+ 的表述，仅指完整 Web/团队服务端/企业组织身份能力，不再表示 V2.0 不做认证与授权；V2.0 用户体系的范围、阶段与门禁以第 27 章为准。第 1–26 章其余历史结论保留。

修订日期：2026-12-16（Asia/Shanghai）

Git 基线：分支 `V1.0.0.0_dev`，HEAD `2549730aa5704a565e5834943efbfcd301287cc7`，`v1.0.0` 标签仍指向 `ecc03f79ae6715834adbd551f82f19179a8c7762`；修订时工作区仅有 `docs/eVideoV2ProductStrategyAndRoadmap.md`、`docs/eVideoDocumentationGovernanceAudit.md`、`docs/eVideoRepositoryArchitectureAudit.md` 三份未跟踪文档，无已跟踪文件修改。

适用范围：eVideo Windows 内测分支及后续 V2.x 战略与实施边界。本文是负责人审阅意见下的定向修订稿，不授权开始 V2.0 功能开发，不修改应用源码、配置、数据库、模型凭据、DPAPI、ACL、安装包、目录结构或锁文件。

## 修订说明（EVIDEO-V2-STRATEGY-02）

本轮不是重新审计，也不重写《eVideo AI 友好型文档治理与知识体系审计》和《eVideo 代码仓库结构与技术架构审计》两份报告。主规划保留全部源码、产品、Agent、UI/UX、竞品、Lauren Tan 工程方法与外部研究结论，仅修订与其冲突或需要冻结的交付范围、路线图和实施边界。

本次权威变更：

1. **重定义 V2.0**：`V2.0 = Foundation + Creative Agent 核心体验 + 必要的产品体验升级`，不再把 Creative Agent 核心体验整体推迟到 V2.1。
2. **同步规划 Web/Server/B/C 端**：V2.0 必须完成定位、共享对象、API/服务端边界和 Web 独立部署基础条件的设计与最小契约；不要求一次性完成完整 Web 发布、企业组织/RBAC 或多端协作。
3. **收紧架构实施**：保留现有 Monorepo、应用边界、Pi SDK、媒体适配器和 V1 兼容性；只批准最小共享 contracts、Model Catalog 包化、Run/Step/Approval 最小持久化和真实应用验证工具。微服务、多 Worker、完整 Agent Core 重写、全仓 Web/Server 导入迁移、全量 Desktop 拆分、企业 RBAC 和协作平台均不提前实施。
4. **冻结文档治理边界**：DOC-01 至 DOC-05 的批准范围已按本任务收紧；DOC-06 暂缓，不做大规模物理归档。历史证据、失败报告、许可证、第三方声明和上游必要文档不得删除。
5. **确定验证落点**：优先采用仓库根目录 `verification/`，不另建治理仓；`toonflow/AGENTS.md` 当前自述适用于整个仓库并按实际用途禁止测试/自检文件，因此在开始实现前必须通过 DOC-03 明确 `verification/` 的独立验收授权边界。
6. **保护 V1**：不移动 `v1.0.0` 标签、不修改稳定发布基线、不覆盖现有项目格式和用户数据。

详细授权边界与待审事项见第 18、22–25 章。两份审计报告 `docs/eVideoDocumentationGovernanceAudit.md` 与 `docs/eVideoRepositoryArchitectureAudit.md` 保持原样，不在本轮修改。

## 0. 阅读说明

本文用以下标签区分结论来源，避免把推断写成事实：

| 标签 | 含义 |
| --- | --- |
| `[源码]` | 直接读取当前仓库源码或配置得到的事实 |
| `[文档]` | 仓库内既有发行说明、验收报告、审计或开发文档 |
| `[Git]` | 当前 Git 分支、标签、提交或工作区状态 |
| `[外部官方]` | 2026-12-16 访问的厂商官网、官方帮助、官方更新日志或官方仓库 |
| `[外部第三方]` | 第三方整理、转录、媒体或社区资料，不等同于厂商官方陈述 |
| `[分析]` | 基于以上证据作出的工程或产品判断 |
| `[待确认]` | 现有证据不足，需要负责人、法务、设计、软测或目标机器补充确认 |

外部资料访问日期均为 **2026-12-16**。研究只读取公开页面，不登录真实账号，不下载素材，不安装插件，不调用真实模型，不购买服务。

---

## 1. 执行摘要

### 1.1 一句话结论

eVideo V1 已经具备“Windows 本地创作运行时 + 项目/画布 + 本地模型目录 + 真实对话与媒体节点”的可运行底座，但当前更像一个**带对话和节点生成能力的本地创作工作台**，还不是能够稳定规划、执行、恢复并验收长任务的 AI 内容创作平台。

V2.0 的核心不是重写画布，也不是马上做多 Agent 或微服务，而是让 Foundation 直接支撑可用的 Creative Agent 创作体验：

1. **最小 Foundation**：Project/Asset/Artifact/Run/Step/Approval/ModelRef/Usage 共享契约、必要的 Model Catalog 包边界、最小持久化和真实应用验证，不扩大到全仓重构。
2. **Creative Agent 核心体验**：Agent 能理解意图、生成并展示计划、选择并调用受控工具、请求用户审批、反馈进度与中间产物、处理失败/取消/重启恢复与未知状态。
3. **必要的产品体验升级**：首页、项目工作区、对话与计划、审批、任务状态/中间产物、任务中心和首次使用引导形成完整闭环。
4. **可演进的多端边界**：V2.0 同步冻结桌面/Web 定位、B/C 端场景和跨端共享对象；Windows 桌面先独立交付，完整 Web/团队商业化能力在 V2.2 按真实需求交付。

### 1.2 当前最重要的五个发现

| 优先级 | 发现 | 依据 |
| --- | --- | --- |
| P0 | 当前分支与发布标签不是同一个提交：`v1.0.0` 标签指向 `ecc03f7`，当前 `V1.0.0.0_dev` HEAD 为 `2549730`，两者相差一个包含用户资料初始化、Cherry 字体和构建说明的提交 | `[Git]` |
| P0 | 仓库发行说明记录的是“开发机安装通过、第二台机器待验收”；12 月 11 日 ACL 修复后的离线包明确记录“未运行新 Setup、未在开发机安装”；当前交付目录 `artifacts/releases/v1.0.0/windows-x64/` 仅见 `build.log`，未见安装包 | `[文档]` `[Git]` |
| P0 | Windows 首页的“请求批准/帮我批准”下拉目前只是前端状态，没有传入 Agent 请求或工具权限层；真正约束生成与删除的是提示词和部分工具自身校验 | `[源码]` |
| P0 | Agent 运行态主要在进程内存中；进程退出后不会恢复 Agent 任务，未回答的问题会随流关闭而取消；媒体任务有持久化 checkpoint，但 Agent 本身没有持久化 Run/Step 状态机 | `[源码]` |
| P1 | 模型目录已有 SQLite、DPAPI、ACL、静态协议注册表和静态媒体适配器，但仅支持有限协议/适配器；缺少统一任务中心、模型路由策略、预算与用量台账，音频生成也未形成完整的本地目录闭环 | `[源码]` `[文档]` |

### 1.3 推荐战略

**推荐定位：以 Windows 桌面为先发入口，面向个人创作者和 2-20 人内容小团队的 AI 视频创作工作台。**

- 以“从创意到可交付镜头/素材”的短剧、漫剧、电商营销视频为首批场景。
- 以本地优先、可接入用户自己的模型、项目文件可带走为信任基础。
- 以 Agent 计划、专业 Skill、可恢复任务和验证体系形成差异化，而不是与模型厂商比拼模型本身。
- **V2.0 交付“可信桌面工作台 + Creative Agent 核心创作体验 + 必要 UI/新手引导”**；V2.1 深化专业 Skill Workbench、垂直模板和创作工作流；V2.2 按真实需求交付 Web/团队商业化、企业组织和协作能力。
- B 端和 C 端共用 Project/Asset/Run/Approval 等领域对象；C 端强调简单、本地、BYOK 和低门槛，B 端强调共享、权限、预算、审计、协作和私有化，但不把完整 B 端管理平台塞进 V2.0。

### 1.4 推荐架构路线

采用“**单主 Agent + 持久化任务引擎 + 专业 Skill + 按需子 Agent**”：

- 主 Agent 负责理解意图、形成可审阅计划、请求确认、汇总结果和最终交付。
- 任务引擎负责 Run/Step/Attempt/Approval/Artifact 的状态、幂等、预算、重试和恢复。
- 工具层只提供确定性的 typed capabilities，负责参数校验、权限、风险分级、超时、审计和结果规范化。
- Skill 是可版本化、可评估的创作方法包，不是绕过工具权限的代码。
- 子 Agent 只用于可并行、互不写同一对象的独立任务，例如资料整理、独立审查、候选方案生成；默认不让多 Agent 共同写同一画布或同一文件。

### 1.5 推荐交付节奏

```text
V1.0.x 维护
  -> V2.0 Foundation + Creative Agent Core + Key UX
     （最小共享契约 + Model Catalog 包边界 + Run/Step/Approval 最小持久化
      + 意图/计划/工具选择/权限审批/进度/中间产物/恢复/未知状态
      + 任务中心与核心界面 + 首次引导 + 至少一个真实桌面黄金场景 + 真实验证闭环
      + Web/Server/B/C 战略、共享对象与 API/部署边界同步冻结）
  -> V2.1 Professional Skill Workbench & Vertical Workflows
     （专业 Skill 工作台、短剧/电商模板、工作流深化、更完整评估）
  -> V2.2 Web/Server Commercialization & Collaboration
     （独立 Web、服务端商业化、组织/权限/共享/审计按真实需求实施）
  -> V2.3+ Mobile, Multi-instance, Worker & Scale（按真实使用数据决定）
```

这个顺序不要求所有工作串行。先冻结最小共享契约，Agent/任务、UI、验证工具即可并行；Web/Server 在 V2.0 完成战略与边界设计，但不抢占 Creative Agent 核心体验的研发资源。不会为了远期目标在 V2.0 提前建设微服务、多 Worker、企业 RBAC 或完整 Web 发布。

---

## 2. 项目现状审计

### 2.1 Git、分支、版本与发布物

| 项目 | 审计结果 | 依据 |
| --- | --- | --- |
| 当前分支 | `V1.0.0.0_dev` | `[Git]` |
| 当前 HEAD | `2549730aa5704a565e5834943efbfcd301287cc7` | `[Git]` |
| 修订时工作区状态 | 仅有 `docs/eVideoV2ProductStrategyAndRoadmap.md`、`docs/eVideoDocumentationGovernanceAudit.md`、`docs/eVideoRepositoryArchitectureAudit.md` 三份未跟踪文档；无已跟踪文件修改 | `[Git]` |
| 当前标签 | `v1.0.0`，指向提交 `ecc03f79ae6715834adbd551f82f19179a8c7762` | `[Git]` |
| 标签与 HEAD 关系 | HEAD 比 `v1.0.0` 多 1 个提交；当前分支还包含 12 月 11 日修复和验收文档 | `[Git]` |
| 产品实现入口 | `toonflow/`；根目录旧 Alpha 文件不属于本版构建 | `[源码]` `[文档]` |
| 产品版本源 | `toonflow/electrobun.config.ts` 的 `app.version`；Windows 当前为 `1.0.0` | `[源码]` `[文档]` |
| 安装身份 | `local.evideo.desktop` | `[源码]` |
| 旧 Alpha 退路 | `codex/local-alpha-a`，历史提交 `67a93a8` | `[文档]` |
| 发布记录 | 12 月 10 日 `v1.0.0` 构建报告记录在线包 `1DB179...60D0`、离线包 `7E6B78...542A`；12 月 11 日 ACL 修复报告记录新的离线包 `320270...C8AB`，并明确取代旧包 | `[文档]` |
| 当前交付目录 | `artifacts/releases/v1.0.0/windows-x64/` 当前只读到 `build.log`，未读到 `.exe` | `[Git]`/文件系统只读检查 |
| 最新修复包的验收状态 | 12 月 11 日 ACL 修复包记录“未运行新 Setup、未安装到开发机”；12 月 11 日 D2 文档是操作指南，不是执行结果 | `[文档]` |

**结论**：对外可以继续称当前产品为 eVideo V1.0.0 系列，但发布治理必须先把“标签、分支、安装包、验收记录”四者对账。否则后续无法判断某台机器安装的是 12 月 10 日冻结包、12 月 11 日 ACL 修复包，还是当前分支的新构建。本节各发布记录沿用原审计证据；Git 分支、HEAD、标签关系与工作区状态已于本轮修订时用只读 Git 命令重新核对。

### 2.2 目录与模块划分

当前 `toonflow/` 是 Bun workspace，主要模块如下：

| 模块 | 职责 | 事实 |
| --- | --- | --- |
| `toonflow/apps/desktop` | Electrobun Windows 桌面壳、启动器、窗口、本地网关、模型目录 Host、用户资料、安装/更新辅助程序 | `[源码]` |
| `toonflow/apps/server` | Express 5 服务、路由自动发现、Agent Runtime、工作区、媒体任务、模型接入、MCP、插件服务、多租户运行时 | `[源码]` |
| `toonflow/apps/web` | Vue 3 + Vite + Pinia + Element Plus/TDesign 界面、画布、Agent 面板、设置、模型目录面板 | `[源码]` |
| `toonflow/packages/modelCatalog` | V2 模型目录 schema、协议注册表、静态适配器解析、SQLite 迁移与校验 | `[源码]` |
| `toonflow/packages/multiTenant/*` | 多租户数据库、认证、用户/管理 Web、模型路由、计费与网关基础包 | `[源码]` |
| `toonflow/packages/nodes/*` | 文本、图片、视频、音频、帧分析、3D 导演台等节点包 | `[源码]` |
| `toonflow/packages/tools/*` | 画布、文件、素材、提问器、技能操作器、浏览器、FFmpeg、沙盒等工具插件 | `[源码]` |
| `toonflow/packages/skills/*` | `workflow`、`canvas`、`v118workflow` 等创作方法包 | `[源码]` |
| `toonflow/packages/mcp` | MCP stdio/HTTP 客户端、服务端与技能资源 | `[源码]` |
| `toonflow/apps/mobile`、`compat/ohos` | 上游移动端与鸿蒙兼容源码，保留在仓库中但不进入当前 Windows 交付 | `[源码]` `[文档]` |

### 2.3 技术栈、依赖与构建体系

| 层 | 当前技术栈 | 依据 |
| --- | --- | --- |
| 语言与运行时 | TypeScript、Bun `1.4.4`、ES Modules | `[源码]` `[文档]` |
| 桌面端 | Electrobun `2.0.5`、WebView2、原生 C#/PowerShell 辅助程序、NSIS 安装器 | `[源码]` `[文档]` |
| 服务端 | Express `^5.2.1`、Zod、`@earendil-works/pi-ai`/`pi-coding-agent` `0.85.1`、Undici、MCP SDK | `[源码]` |
| Web 前端 | Vue `^3.5.42`、Vite `^8.2.2`、Pinia、Vue Router、Element Plus、TDesign、Vue Flow、TipTap、Three.js | `[源码]` |
| 本地存储 | 项目目录中的 JSON/Markdown/媒体文件、`.agent/sessions/*.jsonl`、`settings.json`、媒体任务 JSON、`modelCatalog.sqlite` | `[源码]` |
| 多租户存储 | Drizzle ORM；默认 SQLite，支持 MySQL 8.0 适配；现有包覆盖用户、管理员、会话、钱包、计费、模型路由 | `[源码]` |
| 构建与打包 | Bun workspace、`electrobun.config.ts`、`package:windows:beta`、离线/在线 NSIS 安装器 | `[源码]` `[文档]` |

### 2.4 桌面端实际运行架构

当前 Windows 桌面运行链路是：

```text
Electrobun BrowserWindow
  -> 本机 Express createApp()
  -> 桌面本地网关（随机回环端口 + Origin/Referer 校验）
  -> Web 静态资源 + /api 路由
  -> 项目目录、本地模型目录 SQLite、DPAPI 凭据、媒体任务文件
  -> 外部模型 Endpoint 仅通过允许的 route / endpointFetch 进入
```

关键事实：

- `createApp()` 是单进程 Express 应用装配，桌面与独立 server 共用；桌面不启动 cluster。`[源码]`
- Windows 内测使用 `localGatewayPolicy.ts` 白名单，只放行本机媒体、V2 Chat 目录、Agent 会话控制、本地工作区等路由；未列出的路由默认 403。`[源码]`
- 本机模型目录由桌面 Host 读取 `modelCatalog.sqlite`，凭据通过 DPAPI 保护，Renderer 只收到状态，不接收明文 Key。`[源码]`
- 本机模型目录目前包含 `openai-completions`、`openai-responses`、`anthropic-messages`、`kling-video` 四类协议；静态适配器覆盖 Chat/Vision 和 Kling 图片/视频，另有测试用 loopback 合成适配器。`[源码]`
- Windows 内测设置页只暴露“外观、画布与素材、模型、关于”四个本地面板；上游账号、插件市场、MCP、网络、设备互联、多租户等入口在 Windows 内测被隐藏或阻断。`[源码]`

### 2.5 V1.0.0 能力盘点与成熟度分级

下表按“已实现并有证据、已实现但验证不足、仅设计/评审、未实现、已知问题”区分。`[文档]` 的验收结论只按报告实际状态引用，不把历史候选或编译结果扩写成新验收。

| 能力 | 当前状态 | 证据与边界 |
| --- | --- | --- |
| Windows 桌面工作台、项目列表、打开/恢复最近项目 | **已实现并有开发机证据** | `[文档]` V1 发行说明、D1/开发机记录；第二台机器安装仍待完成 |
| 项目画布、文本/图片/视频节点、节点连线、素材和项目文件 | **已实现并有开发机证据** | `[文档]` V1 发行说明；`[源码]` 节点和画布包 |
| 项目 AI 对话、流式回复、模型选择、会话持久化 | **已实现并有真实安装版证据** | `[文档]` `REAL-CHAT-ACCEPTANCE-02`：4 轮、9 次真实模型响应、5 次工具调用、JSONL 恢复 |
| 本机模型配置中心、Connection、模型、默认项、DPAPI | **已实现并有开发机/隔离证据** | `[文档]` 模型目录 A1/A2、ACL 修复报告；最新 ACL 包未实机安装 |
| Kling 图片/视频真实生成、下载、回填、播放、重开恢复 | **已实现并有单次真实生成证据** | `[文档]` `IMAGE_ACCEPTED`、`VIDEO_ACCEPTED`（1 个 5 秒 720p 任务） |
| 媒体任务 checkpoint、文件哈希、未知/中断恢复 | **已实现，部分验证** | `[源码]` `utils/media/tasks.ts`、`generation.ts`；`[文档]` 仍有 task ID/usage/billing 可追溯性缺口 |
| Agent 多步骤工具链 | **已实现基础闭环，未达到可靠长任务** | `[源码]` Pi Agent loop、工具 schema、队列/引导、子 Agent；无持久化计划/任务图 |
| 子 Agent/团队协作 | **有代码能力，Windows 内测未开放为普通能力** | `[源码]` `subAgent`、`agentTeam`、A2A；`[文档]` Windows 内测阻断相关路由 |
| 统一任务中心 | **未实现** | `[源码]` 仅节点级生成状态/历史和项目会话历史；无跨项目全局任务中心 |
| 完整时间线/成片导出 | **评审原型/非普通项目能力** | `[文档]` `productFlowAudit.md` 明确 09 时间线未进入普通项目；`[源码]` 普通节点包无独立时间线节点 |
| 新手引导、教程中心、帮助中心 | **部分实现/主要未实现** | `[源码]` 首页快捷提示、关于面板；无完整首次向导和教程中心 |
| Web/服务端/多用户/团队 | **有上游多租户基础包，未作为 Windows V1 交付** | `[源码]` `packages/multiTenant/*`；`[文档]` 设置入口保持“正在开发” |
| 企业 SSO、SCIM、组织租户、项目共享、审计 | **未实现或仅有基础包** | `[源码]` 现有 auth 包是单管理员/普通用户与设置隔离，不是完整组织 RBAC |
| 移动端同步 | **未交付** | `[文档]` V1 不包含移动端；`[源码]` 上游移动源码保留但不进入 Windows 交付 |
| 垂直领域模板与 Skill 生态 | **有 workflow 技能基础，未形成产品生态** | `[源码]` `packages/skills/workflow` 等；无签名、评估、版本治理和市场 |

### 2.6 测试与质量现状

- `toonflow/package.json` 没有统一 `test` 脚本；仓库跟踪的 `toonflow/tests` 路径在 Git 中为 0 个文件，当前目录存在本地忽略测试文件。`[源码]` `[Git]`
- V1 构建报告记录：全工作区 `typecheck` 通过；模型目录/回环协议测试 `52 pass`、`0 fail`、`256 expect()`、8 个测试文件；Web/Desktop 构建通过；安装器静态校验通过。`[文档]`
- 这些测试和报告主要是开发机/隔离目录证据，缺少持续 CI 门禁、覆盖率指标、真实 Windows 干净机自动化、安装/升级/卸载自动化和 Agent 工具调用质量评估。`[分析]`
- 当前 `toonflow/AGENTS.md` 自述适用于整个仓库，并明确按实际用途禁止测试/自检文件和绕过；因此在创建任何验证工具前，必须由负责人批准 `verification/` 的独立验收边界，并由 DOC-03 澄清该目录不属于产品源码、构建或上游测试禁区。优先采用仓库根目录 `verification/`，不另建治理仓；未批准前不创建验证代码。`[源码]` `toonflow/AGENTS.md`

---

## 3. 现有 Agent 与工具调用体系审计

### 3.1 对话 Agent 的整体执行链路

当前主项目对话链路为：

```text
首页/项目输入
  -> 前端 conversation / agent 组件
  -> POST /api/agent
  -> routes/agent.ts
  -> createCanvasContext + createQuestionContext
  -> agent/runtime/index.ts run()
  -> 创建模型运行时（本地 V2 Catalog 或配置 Provider）
  -> createAgentSession + createAgentTools
  -> Pi Agent 多轮循环
       -> 文本/思考流
       -> tool call
       -> 工具参数 Zod 校验
       -> 工具执行（画布/文件/媒体/提问/子 Agent）
       -> tool result 返回模型
       -> 继续下一轮
  -> 会话 JSONL 持久化
  -> NDJSON 事件流返回前端
```

关键源码位置：

- 入口与流式事件：`toonflow/apps/server/src/routes/agent.ts`
- 运行循环、工具装配、子 Agent、事件映射：`toonflow/apps/server/src/agent/runtime/index.ts`
- 系统提示词与工具补充规则：`toonflow/apps/server/src/agent/runtime/prompt.ts`
- 模型运行时：`toonflow/apps/server/src/agent/runtime/model.ts`
- 请求重试、流式取消、图片卸载：`toonflow/apps/server/src/agent/runtime/requests.ts`
- 会话 JSONL、活动会话、队列：`toonflow/apps/server/src/agent/runtime/sessions.ts`
- 工具注册：`toonflow/apps/server/src/agent/tools/index.ts`

### 3.2 逐项能力评估

| 审计项 | 当前实现 | 评估 |
| --- | --- | --- |
| 用户输入到模型请求 | 首页把首条请求放入 `pendingAgentMessage`，项目内 `conversation` 发送 `/api/agent`；支持文本、附件、提及、模型和推理等级 | **可用，但入口依赖先选择项目目录** `[源码]` |
| 意图理解 | 依靠系统提示词、`workflow`/`canvas` Skill、模型自身推理；没有独立意图分类器或可审计的计划对象 | **提示词驱动** `[源码]` `[分析]` |
| 工具注册与发现 | 工具插件、节点工具、MCP、内置画布/文件/提问/子 Agent 动态组合；同名工具会拒绝；画布有 `getNodeTools` 查询实时 schema | **有注册机制，但工具目录会随插件/节点增长** `[源码]` |
| 工具选择 | 由模型根据系统提示和工具描述选择；提示要求先查询节点/模型能力，不猜参数 | **依赖模型遵循，不是策略引擎** `[源码]` `[分析]` |
| 参数生成与校验 | 工具参数由 Zod/JSON Schema 定义，执行前 `parameters.parse()` 或画布 schema 校验；部分节点函数再校验模型能力、端口和引用 | **有运行时校验，缺少错误分类、自动修复和评估基线** `[源码]` |
| 调用与结果返回 | 工具执行结果以 toolResult 回传模型；支持流式 tool update、错误状态、取消状态、图片附件化 | **闭环完整，适合继续复用** `[源码]` |
| 多步骤执行 | Pi Agent 循环可在同一轮内多次调用工具；会话历史记录多轮 assistant/tool 消息 | **能完成短链路，缺少持久化依赖图与步骤级恢复** `[源码]` `[分析]` |
| 对话/项目上下文 | 会话 JSONL 存在项目 `.agent/sessions`；项目文件、画布、附件、记忆通过工具按需读取；有上下文压缩 | **上下文基础可用，项目记忆尚无显式结构化模型** `[源码]` |
| 超时 | 画布调用有 120 秒超时（插件开发 360 秒）；媒体任务有供应商/下载超时；模型请求可按连接配置 timeout | **分散在各模块，未统一成任务级 deadline** `[源码]` |
| 重试 | 普通模型请求可自动重试；V2 Chat 默认禁用自动重试；Kling 明确禁止自动重试；`UNKNOWN` 媒体任务只查询原任务不重提 | **安全边界较清楚，Agent 级重试策略未统一** `[源码]` `[文档]` |
| 中断 | `/api/agent/stop`、AbortController、队列/引导、`askUser` 取消；断开连接会释放画布和问题上下文 | **当前进程内可中断，重启后不可恢复** `[源码]` |
| 人工确认 | `askUser` 工具支持表单/选项；系统提示要求生成前确认；首页有“请求批准/帮我批准”控件 | **提示层有约束，执行层未强制；审批模式未接线** `[源码]` |
| 状态与日志 | NDJSON 事件、会话 JSONL、工具状态、token usage、上下文使用量、媒体任务文件 | **会话级可观察，缺少跨会话任务/成本/审批总览** `[源码]` |
| 图片/视频/音频集成 | 画布节点提供 `node:generateImage`、`node:generateVideo`、`node:generateAudio` 等函数；`generateImage/Video/Audio` 还支持直接媒体工具 | **图片/视频有实际生成证据；音频和统一任务闭环不足** `[源码]` `[文档]` |

### 3.3 重点问题判断

#### 问题 A：是否具备真正的自主规划与执行能力？

**判断：具备“模型驱动的多步工具循环”，不具备“可审计、可恢复、可约束的自主任务系统”。**

- 有：多轮工具调用、`workflow`/`canvas` 技能、子 Agent 委派、上下文压缩、停止/引导/提问、工具结果回传。
- 缺：显式 Plan 对象、步骤依赖、每步输入输出契约、任务状态机、人工审批绑定、步骤重试、预算上限、跨重启恢复、独立验证阶段。

#### 问题 B：是否只是简单工具调用？

**不是只有单次 function calling，但仍主要是“模型输出 -> 工具执行 -> 结果回传”的 ReAct 风格循环。**

- 工具 schema、运行时校验、画布上下文、模型目录和媒体任务已经超出 demo 级工具调用。
- 但规划、选择和恢复仍高度依赖模型与提示词，而不是系统负责的确定性状态机。

#### 问题 C：工具幻觉、错误参数、错误工具选择风险

风险存在，当前缓解手段包括：

- 工具参数 Zod/JSON Schema 校验；
- 画布 `getCanvas/getCanvasNodes/getNodeTools` 先查后调；
- 节点函数再次校验模型能力、端口、参数和当前状态；
- 同名工具拒绝注册；
- 部分工具具备权限开关，例如节点工具权限、生成前 `askUser` 提示。

尚未解决：

- 所有工具一次性进入模型上下文，工具数量增长后会增加选择噪声和 token 成本；
- 没有标准化的错误类型（可重试/不可重试/需要用户/未知状态）和自动修复策略；
- 没有工具调用质量指标、回归数据集或按模型评估；
- 审批模式是 UI 状态，未进入工具执行策略，模型理论上可在没有用户确认的情况下调用生成或删除工具（是否实际发生取决于模型遵循，不是系统保证）。`[源码]` 中 `approvalMode` 只在 `draftComposer.vue` 和 `draftSession.ts` 使用，未进入 `/api/agent` 请求 schema。

#### 问题 D：是否能可靠完成多步骤创作任务？

**当前可完成“短链路、可人工盯守”的任务；不可把它宣称为可靠长任务。**

- 真实验收证明：一次对话可连续完成 `skillOperator -> ls -> write -> read`，并可跨 4 轮对话恢复上下文。
- 不代表：几十个节点的长流程、跨小时等待、多个媒体任务并行、失败后自动重规划、进程重启后继续、用户离线时后台推进。

#### 问题 E：失败任务恢复

媒体任务层做得比 Agent 层好：

- 媒体任务有 JSON 记录、文件哈希、checkpoint、状态枚举、未知状态不自动重提、可查询原任务恢复。`[源码]` `utils/media/tasks.ts`
- Agent 层有 JSONL 会话，但 active run、pending question、canvas call、MCP 连接等主要在进程内存 Map 中；进程退出后不会恢复运行。`[源码]`

#### 问题 F：人工确认与任务干预

- 已有：停止生成、队列/引导、回答/跳过提问、工具卡片、会话重开、画布节点取消/复查。
- 缺失：可强制执行的审批策略、审批有效期、审批与具体工具参数/计划/预算绑定、批量审批、全局审批收件箱、危险操作审计。

#### 问题 G：工具调用自动化测试与质量评估

- 目前没有产品内 Agent 评估体系；现有测试更偏模型目录、回环协议、安装器静态检查和人工验收。
- 应建立“工具契约测试 + 合成场景回放 + 少量真实模型评估 + 人工盲评”的分层体系，而不是每次靠真实付费调用证明。

### 3.4 Agent 现状结论

```text
AGENT_BASE_READY
AGENT_LONG_TASK_RECOVERY_NOT_READY
AGENT_POLICY_ENFORCEMENT_NOT_READY
AGENT_EVALUATION_NOT_READY
```

### 3.5 V2.0 目标架构建议

#### 推荐方案：单主 Agent + 持久化任务引擎 + 专业 Skill + 按需子 Agent

```text
┌──────────────────────────── 交互层 ────────────────────────────┐
│ 首页 / 项目画布 / 对话 / Plan 面板 / 任务中心 / 审批收件箱      │
└──────────────────────────────┬─────────────────────────────────┘
                               │ 事件流、命令、状态查询
┌──────────────────────────────▼─────────────────────────────────┐
│                        Agent Orchestrator                       │
│  意图澄清 | 计划生成 | 工具路由 | 上下文压缩 | 结果汇总 | 重规划 │
└───────────────┬───────────────────────────────┬────────────────┘
                │                               │
┌───────────────▼──────────────┐   ┌────────────▼────────────────┐
│       Durable Task Engine     │   │      Skill Registry          │
│ Run / Step / Attempt /        │   │ 版本 / 适用条件 / 允许工具   │
│ Approval / Artifact / Budget  │   │ 完成标准 / 参考 / 评估结果   │
└───────────────┬──────────────┘   └────────────┬────────────────┘
                │                               │
┌───────────────▼───────────────────────────────▼────────────────┐
│                         Tool Gateway                            │
│ schema | permission | risk | cost | timeout | idempotency | audit│
└───────┬───────────────┬───────────────┬───────────────┬────────┘
        │               │               │               │
   Canvas/File      Media Task      Model Gateway     MCP/Plugin
   Asset/Project    FFmpeg/ASR      V2 Catalog        (受控沙盒)
```

#### 各层职责

| 层 | 必须负责 | 不应负责 |
| --- | --- | --- |
| 交互层 | 展示计划、步骤、审批、进度、错误、产物和恢复动作 | 不直接解释模型自由文本作为执行状态 |
| Agent Orchestrator | 理解意图、生成/修改计划、选择 Skill、调用工具、汇总结果 | 不绕过 Tool Gateway 直接写文件/提交付费任务 |
| Durable Task Engine | 持久化状态、幂等、重试、恢复、预算、审批、事件 | 不保存模型凭据，不执行任意插件代码 |
| Skill Registry | 版本化方法、适用场景、允许工具、完成标准 | 不把 Skill 当成无限权限或动态代码加载器 |
| Tool Gateway | 参数校验、风险分级、权限、预算、超时、审计 | 不把业务 UI 逻辑塞进通用工具层 |
| Adapter 层 | 画布、媒体、模型、存储、插件的协议适配 | 不决定产品授权和用户审批 |

#### 任务状态机建议

```text
draft
  -> planned
  -> awaiting_approval
  -> running
  -> waiting_external
  -> verifying
  -> completed

任意执行态可进入：
  -> paused
  -> cancelled
  -> failed
  -> unknown（外部副作用状态不确定，必须人工核对）
  -> recovering（只查询/恢复原任务，不自动重提未知任务）
```

每个 Step 至少记录：`stepId`、`runId`、`toolName`、`toolVersion`、参数摘要、风险级别、预算、幂等键、输入 Artifact、输出 Artifact、外部任务 ID、开始/结束时间、错误分类、审批 ID、重试次数、模型引用和最终状态。

#### 为什么先不默认多 Agent

- 当前工具层、项目对象和任务状态尚未完全统一，多 Agent 会放大写冲突、上下文丢失、成本不可控和调试困难。
- 当前子 Agent 代码已经支持并行任务，但描述中明确“任务数量、并发数、执行轮次和总时长不设固定上限，可由用户停止”，不适合直接开放给普通用户。`[源码]`
- 推荐先用单主 Agent + 持久化 Step + 独立 Verifier，证明任务成功率、成本和人工干预率，再把子 Agent 作为性能优化而非产品前提。

#### 子 Agent 启用条件

只有同时满足以下条件才启用：

1. 子任务与主任务无共享写入对象；
2. 有独立输入、输出和验收标准；
3. 有并发、时长、token/费用上限；
4. 子 Agent 只能看到必要上下文，不默认继承全部项目记忆；
5. 主 Agent 保留最终合并、冲突检查和用户确认权；
6. 记录子 Agent 的状态、证据和失败原因。

---

## 4. UI/UX 与产品交互审计

### 4.1 当前 Windows 内测实际界面结构

当前 Windows 内测不是上游完整创作台，而是收敛后的工作台：

```text
工作台壳（workbenchShell）
  ├─ 顶部窗口栏
  ├─ 左侧工作台导航
  │    ├─ 首页
  │    ├─ 项目
  │    ├─ 素材
  │    ├─ 最近项目
  │    └─ 用户卡（设置入口）
  └─ 主内容区
       ├─ 首页：欢迎语、快捷指令、项目选择、草稿输入、模型选择、附件、发送
       ├─ 项目列表：新建/打开、显示名、ZIP 导出、从列表移除
       ├─ 素材：本机素材库
       └─ 项目工作区：画布、右侧 AI 对话、文档/节点面板
```

设置对话框在 Windows 内测只保留：

```text
外观
画布与素材
模型
关于（含上游来源与许可证）
```

`[源码]` `toonflow/apps/web/src/components/studio/studioShell.vue`、`workbenchNav.vue`、`settings/index.vue`

### 4.2 按用户任务审查

| 页面/流程 | 当前优点 | 主要问题 | 影响 |
| --- | --- | --- | --- |
| 首页/工作台 | 简洁、本地优先、项目选择明确、快捷指令降低空白页压力、草稿按项目保存 | 发送前必须先选择项目文件夹；首页审批下拉未接入策略；没有“继续上次任务/查看任务中心”；新用户不知道需要先准备模型和目录 | 首次使用仍有门槛，用户容易把“选择文件夹”当成配置错误 |
| 项目管理 | 最近项目、项目搜索、显示名、ZIP 导出、从列表移除不删文件，边界清楚 | 项目身份是绝对目录；缺少项目标签、状态、封面、最近任务、共享/导入说明；失效目录恢复提示不够前置 | 项目多后难管理，跨设备/团队无法自然承接 |
| 对话界面 | 会话历史、流式输出、工具卡片、停止、队列/引导、提问卡片、上下文用量 | 对话在项目抽屉中，入口依赖项目；没有显式计划视图；审批模式不是执行约束；没有任务级进度和跨项目任务列表 | 用户难以判断“Agent 正在做什么、做到哪一步、花了多少” |
| 画布 | 节点、连线、图片/视频/音频节点、节点工具、生成历史、恢复状态 | 节点数量增长后缺少全局任务/依赖视图；时间线成片不在普通流程；画布与对话状态没有统一“任务对象” | 复杂创作难以规模化，用户需人工记住节点关系 |
| 图片/视频/音频生成 | 生成参数、模型选择、节点历史、取消、失败复查、结果回填 | 参数能力、价格、预算和调用次数展示不统一；媒体任务成功后的 usage/billing 有历史缺口；音频目录闭环不足 | 用户无法在生成前稳定判断成本，企业无法审计 |
| 素材管理 | 项目素材与公共素材库分开，导入会复制，避免误改全局素材 | 素材身份、版本、引用关系、标签和搜索能力有限；项目搬迁时公共素材不随项目走 | 跨项目复用与团队资产沉淀弱 |
| 模型配置中心 | 本机 SQLite、Connection/Model/默认项、DPAPI、ACL、静态适配器校验 | 只有有限协议/适配器；普通用户看不到“模型能做什么/不能做什么”的统一说明；缺少预算、路由、健康状态和失败原因分层 | 配置中心像管理员页面，创作用户仍不理解模型选择 |
| 任务进度与生成历史 | 节点级状态、取消、恢复、会话级历史 | 没有全局任务中心；不能按项目/状态/成本筛选；不能看到 Agent 计划的步骤图 | 长任务和批量任务不可管理 |
| 设置与帮助 | 设置项精简，关于页保留上游来源和 MIT 许可证 | 帮助、教程、常见问题、错误排查、首次配置向导缺失；大量上游帮助/社区文案仍在源码中，但 Windows 内测多被隐藏 | 新用户只能依赖外部文档，支持成本高 |
| 新手流程 | 首页快捷指令、项目选择器、关于页说明 | 没有“从零到第一次生成”的连续引导；没有模型配置演练；没有示例项目；没有失败恢复教学 | 首次成功率取决于用户是否已有模型和目录知识 |
| 视觉一致性 | 工作台已统一深色导航、主题变量、窗口栏和响应式布局；设计评审模式可独立走查 | 最新 D1/B 阶段修复在代码中，但最新安装包未安装运行；Windows 125% DPI、字体、WebView2 版本仍需新机器证据；部分用户可见文案仍有 Toonflow/模拟身份残留风险 | 不能把源码修复等同于实机视觉验收 |

### 4.3 关键交互问题

1. **Agent 与传统工具的界限不清**：用户看到“请求批准/帮我批准”，但该选择不改变工具执行策略；对话与画布生成像两个系统，缺少“任务”这个统一对象。`[源码]` `[分析]`
2. **操作路径长**：首次创作需要先选择项目文件夹、配置模型、进入项目、打开对话、再理解画布节点；每一步都合理，但缺少连续引导。
3. **状态不可见**：用户能看到流式文字和工具卡片，但看不到计划步骤、当前外部任务、等待原因、重试次数、预算消耗和下一步动作。
4. **错误语义不清**：错误多为文本消息，没有区分“参数错误/模型不支持/网络失败/供应商未知/权限不足/需要用户确认/可恢复”。
5. **缺少全局搜索与任务搜索**：项目搜索目前主要是项目名和会话标题，不覆盖画布内容、素材、任务和生成结果。`[源码]`
6. **帮助未进入产品**：没有内置教程中心，和即梦、Runway 等竞品的“边做边学”差距明显。

### 4.4 UI/UX 目标设计原则

- **一个主工作对象**：项目、画布、对话、任务和素材都围绕同一 Project/Run/Artifact 模型，不让用户在不同页面重复解释上下文。
- **先展示，再执行**：Agent 计划、生成参数、预计消耗、风险操作先展示，用户可编辑、批准、拒绝或缩小范围。
- **默认渐进披露**：普通用户先看到“开始创作/继续上次/最近任务/示例项目”，高级工具和插件在需要时展开。
- **本地与云端状态明确**：每个项目/任务/资产标明“本机、团队、云端、离线可用”，不把本地数据伪装成云同步。
- **不新增装饰性卡片堆叠**：工作台保持信息密度和可扫描性；画布、对话和任务中心是核心工作面。
- **失败可恢复**：所有失败态有原因、下一步和可恢复动作；`UNKNOWN` 外部任务不提供“重新生成”作为默认按钮，先提供“查询原任务”。

### 4.5 目标信息架构

#### Windows 桌面端

```text
左侧主导航
  首页
  项目
  素材
  任务（新增，统一任务中心）
  模板（可选，按阶段开放）
  ─────────
  最近项目
  设置（外观/画布/模型/帮助/关于）

项目工作区
  画布（主）
  Agent（右侧可折叠）
  计划/步骤（Agent 面板顶部切换）
  任务/生成历史（项目级抽屉）
  素材/文档（按需）

全局覆盖层
  审批收件箱
  任务详情
  模型与预算状态
```

#### Web 端（V2.0 同步规划基础，独立交付按 V2.2）

```text
顶部：组织/工作区切换、项目搜索、任务中心、通知、用户菜单
左侧：首页、项目、素材、模板、团队、设置
主区：项目画布/时间线/对话
右侧：Agent、任务、审批、活动
```

Web 端不照搬 Windows 的本地目录选择器和桌面窗口逻辑；Web 用工作区/项目选择器、云端存储和显式上传，桌面端保留本地目录和本地模型目录优势。

### 4.6 新手引导与帮助（产品内）

目标不是写更多外部教程，而是把指引嵌入用户动作：

1. **首次启动向导**：选择本地工作目录 -> 选择“先体验示例”或“配置我的模型” -> 解释文件留在本机 -> 进入示例项目。
2. **模型配置向导**：用一页解释 Connection、Model、能力、默认项、API Key 和费用；提供“仅本地/合成模式先体验”的路径。
3. **第一次创作**：从一个示例剧本开始，展示“计划 -> 生成图片 -> 检查 -> 生成视频 -> 采用/导出”的每一步，并允许跳过真实付费调用。
4. **就地帮助**：在审批、任务失败、`UNKNOWN`、目录失效、模型不可用等状态旁给出原因和下一步，而不是把用户送到外部文档。
5. **示例项目**：随产品提供不写最近项目、不外发、可删除的合成示例；明确“示例不是用户生成结果”。
6. **帮助中心**：在设置/侧栏提供快速入门、模型配置、图片/视频生成、任务恢复、常见错误、数据与隐私六个主题；文档版本与应用版本绑定。

---

## 5. 当前技术架构可扩展性评估

### 5.1 逐项判断

| 领域 | 当前事实 | 判断 | 对 Web/服务端/多租户的含义 |
| --- | --- | --- | --- |
| 前端与业务逻辑 | Vue 组件直接调用大量 `/api`，模型目录通过 `window.evideoModelCatalog` 与桌面 Host 通信；画布/项目有部分 store 抽象 | **保留 Vue/Pinia，改造边界** | Web 端需要 API client、能力探测和 Host 适配器，不能依赖桌面 preload |
| 桌面壳与核心业务 | Electrobun 壳负责窗口、网关、模型目录 Host、用户资料和安装辅助；服务端 `createApp()` 可独立运行 | **保留桌面壳，抽出 Host 接口** | 桌面和 Web 共用领域层，凭据/文件/原生能力通过 Host 接口注入 |
| 后端边界 | Express 单进程、路由自动扫描、Agent/媒体/工作区都在 server | **保留模块化单体** | V2.0 先抽任务状态契约与最小持久化；worker/多实例接口后移，不立即拆微服务 |
| 项目与资产 | 项目是绝对目录；画布是 JSON；媒体在 `assets/`；会话在 `.agent/sessions`；公共素材在 data 目录 | **改造为 ProjectRef + 存储适配器** | 云/团队需要 projectId、owner、storageKey、manifest、版本和对象存储；保留本地目录兼容 |
| 数据库 | 模型目录是单行 JSON SQLite；媒体任务为 JSON；多租户有 Drizzle SQLite/MySQL 基础包 | **保留 SQLite 本地模式，服务端用 MySQL/PostgreSQL 级关系存储** | 不应把项目画布/大媒体全部塞数据库；身份、归属、权限、任务状态、审批、索引和计费进 SQL |
| 模型接入 | V2 Catalog 有协议注册表、静态适配器、DPAPI、ACL；桌面 Host 读凭据 | **保留 Catalog/Resolver，抽象 Credential Host** | 云端需要服务端 KMS/密钥库、租户/模型路由、预算和统一模型网关 |
| 工具调用 | Pi SDK + Zod + 插件/节点工具 + askUser；无统一风险策略 | **改造为 Tool Gateway + Policy Engine** | 云端和团队需要权限、配额、审计和租户级工具白名单 |
| 文件存储与任务 | 本地原子写、进程内文件锁、媒体任务 checkpoint；部分状态在 Map | **保留文件原语和媒体 checkpoint，重构任务协调** | 多实例必须用共享数据库租约/队列/对象存储；不能依赖进程内锁和 Map |
| 用户/权限/配置 | Windows 单用户 profile；多租户包有单管理员/普通用户、设置 revision、钱包/计费/模型路由 | **复用基础，补齐组织/租户/成员/项目 RBAC** | 现有包不能直接等同于完整企业租户；需要 Org/Membership/Role/ProjectGrant/Audit |
| 自动化测试 | 有本地测试与人工验收，缺少持续 CI 和 Agent Eval | **新建独立验证体系** | 不能把测试代码塞进产品源码，验证工具与产品代码分离 |

### 5.2 保留、改造、重构、淘汰建议

#### 保留

- Bun workspace + TypeScript + Express + Vue/Pinia/Element Plus/TDesign 的现有栈；
- Electrobun Windows 壳和本机回环网关白名单；
- `@toonflow/file` 的原子写入、路径协调和文件边界；
- V2 模型目录的 schema、协议注册、静态适配器、DPAPI/ACL 设计；
- 媒体任务的 checkpoint、文件哈希、`unknown/interrupted/reconciling` 恢复语义；
- 项目目录可复制、可搬迁、本地素材与公共素材分离的产品边界；
- 多租户包中已有的 SQLite/MySQL、认证、设置 revision、模型网关和计费基础；
- 上游工程规则中的“路径边界、原子写、单一配置入口、禁止无边界文件访问”等约束。

#### 改造

- **Agent Runtime**：在现有 Pi SDK 循环外加 Run/Plan/Step/Approval/Budget 持久化层，不重写模型调用 SDK；
- **项目模型**：在目录兼容层上加 `projectId`、manifest、owner、storage adapter、版本/任务索引；
- **模型目录**：把桌面 `window.evideoModelCatalog` 改成 Host 接口；本地用 SQLite+DPAPI，云端用 SQL+KMS；
- **媒体任务**：接入统一 Task Engine，保留现有媒体状态机作为外部任务适配器；
- **UI**：复用工作台壳和设计变量，增加任务中心、计划面板、审批收件箱、帮助向导；
- **多租户包**：复用 DB/auth/billing/gateway，新增 Organization/Membership/ProjectGrant/Audit，不重写支付和模型路由基础。

#### 重构（只针对边界）

- 将 Agent active run、pending question、canvas call、媒体任务 active map 从进程内状态迁移到可恢复的 Run Store；
- 将绝对目录项目引用改为 `ProjectRef -> StorageAdapter`，保留本地目录作为 adapter 的一种；
- 将模型凭据读取从桌面 preload 迁移到 `CredentialProvider` 接口，桌面/服务器分别实现；
- 将工具注册从“把所有工具平铺给模型”改为“按任务/权限/能力检索工具目录”，保留完整目录供审计。

#### 淘汰/下线（不删除历史代码）

- Windows 商业构建中的上游账号、社区探索、动态插件市场、未授权 Provider 和远程 MCP 入口；
- 把模型输出自由文本当执行状态的路径；
- 只有 UI 没有执行约束的审批模式；
- 把绝对路径作为项目身份、把进程内 Map 当跨实例任务状态的实现；
- 旧 Alpha 构建脚本与根目录遗留代码从当前发布路径移除，但保留历史分支和文档。

以上是长期目标架构判断，不等于 V2.0 一次性全部实施。V2.0 只执行第 23 章明确列出的最小 ARC 范围；Web/Server 同步完成战略、共享对象、API 与部署边界规划，完整 Web、业务组织/RBAC、Worker、多实例和全仓迁移按后续路线推进。V2.0 不实施微服务、多 Worker、完整 Agent Core 重写、全仓 66 处 Web/Server 导入迁移或全量 Desktop 入口拆分。

### 5.3 面向 Web、服务端、多用户和多租户的结论

| 目标 | 当前架构能否支撑 | 需要的前置改造 |
| --- | --- | --- |
| Web 端 | **部分可以**，Web 代码已存在，但依赖桌面 Host/本地目录/本地模型目录 | Host 接口、API client、云端存储、模型凭据服务、认证 |
| 服务端部署 | **可以复用 Express/Bun 模块化单体**，但当前数据与锁偏单进程 | Run Store、任务租约、共享存储、配置/密钥服务、数据库迁移 |
| 多用户 | **有账号和工作区隔离基础，但不完整** | User/Organization/Membership/Role/ProjectGrant，服务端会话与权限中间件 |
| 多组织/企业租户 | **未完成** | 租户级数据隔离、组织 CRUD、SSO/SCIM、审计、配额、私有化配置 |
| 团队协作 | **未完成** | 项目共享、版本/CAS、评论/审批、共享资产、成员通知、冲突策略 |
| 多端共享项目和资产 | **需要新项目模型** | 稳定 projectId、manifest、对象存储、同步协议、离线冲突策略 |
| 云端 Agent 任务 | **需要任务引擎和 Worker** | 持久 Run/Step、租约、重试/恢复、队列、事件总线、租户归属、成本预算 |
| 后续移动端 | **目前不适合直接扩展** | 先稳定项目/资产/任务 API，再做只读/轻操作移动端 |

### 5.4 推荐部署形态

| 形态 | 适用阶段 | 优点 | 代价 | 建议 |
| --- | --- | --- | --- | --- |
| 本地桌面 | V1/V2.0 先发 | 零云费、隐私、文件可带走、离线可用 | 单机、无团队协作、升级和安全由用户环境决定 | **V2.0 主交付形态** |
| 公有云 SaaS | V2.2 之后 | 开箱即用、模型与算力统一、团队协作自然 | 多租户安全、云成本、合规、运维 | **先做小规模设计伙伴验证** |
| 私有化部署 | V2.2+ 企业/私有化阶段 | 数据可控、企业采购友好 | 部署、升级、支持成本高 | **按真实设计伙伴需求实施，不一开始做复杂企业平台** |
| 混合部署 | 中长期 | 本地素材/隐私 + 云端任务/协作 | 同步、冲突、权限和费用复杂 | **等云端项目模型稳定后再做，不在 V2.0 首交** |

---

## 6. 独立品牌与知识产权清理方案

### 6.1 当前品牌现状

当前已经完成的部分：

- `toonflow/packages/assets/productBrand.ts` 已定义 `productName = "eVideo"`、`productIdentifier = "local.evideo.desktop"`、`windowsInternalAlpha = true`。`[源码]`
- Windows 安装器/窗口使用 eVideo 名称和 `evideoLogo.ico`；安装路径为 `%LOCALAPPDATA%\local.evideo.desktop\stable`。`[源码]` `[文档]`
- 关于页已写“基于 Toonflow-app v2.0.11；原著作权属于 HBAI-Ltd。本内测版不代表上游官方发行”，并显示 Toonflow MIT 许可证。`[源码]`
- 安装器配置将根 `LICENSE` 复制为 `licenses/toonflow.txt`，并携带 Bun、FFmpeg、WebView2 等许可证/说明文件。`[源码]`

尚未完成/需关注的部分：

- 对 `toonflow/` 做只读 `git grep`：`toonflow` 命中约 738 个文件，`HBAI-Ltd` 命中 84 个文件，上游仓库 URL 命中 56 个文件，`ltlctools@outlook.com` 命中 25 个文件；其中大量是包名、import、协议字段、上游 README 和许可证来源，不应机械替换。`[源码]`
- 源码中仍有大量面向用户的 `Toonflow` 文案、上游账号/社区/设备互联/插件市场入口、旧 `logo.svg`/`logo.ico` 资源；Windows 内测通过 `windowsInternalAlpha` 隐藏了一部分，但源码仍可能被后续构建路径带入。`[源码]`
- 当前 HEAD 新增的 `defaultUserProfile.json` 含“王天古/企业域名邮箱/测试团队”等示例身份，虽然是本地示例而非真实凭据，但作为商业默认身份不合适，需改为中性的本机创作者或首次启动输入。`[源码]`
- 没有发现覆盖全部 npm 依赖、字体、原生库、运行时和素材的完整第三方 NOTICE/SBOM 产物；当前能确认的是若干显式许可证文件和构建脚本复制项。`[源码]` `[分析]`

### 6.2 三类标识必须分开处理

| 类别 | 例子 | 处理原则 |
| --- | --- | --- |
| A. 法律/许可证必须保留 | `LICENSE` 中 HBAI-Ltd 版权与 MIT 许可文本、上游 NOTICE/来源声明、FFmpeg/Bun/WebView2/第三方依赖许可、字体许可 | **必须保留并随分发物提供**；不得因去品牌删除版权、许可和 NOTICE |
| B. 用户可见产品品牌 | 窗口标题、安装器产品名/公司名、快捷方式、图标、首页/欢迎页、设置/关于普通文案、错误提示、帮助/教程、默认头像/身份 | **清理为 eVideo 或中性产品文案**；保留“开源与版权”页中的上游来源说明 |
| C. 技术兼容标识 | `@toonflow/*` 包名、`TOONFLOW_*` 环境变量、`toonflowCanvas`/`toonflowAgent` 文件标记、`toonflow.projectList`、数据库/目录名、上游项目格式字段 | **V2.0 不机械重命名**；建立兼容映射和版本化迁移后再改，避免破坏 V1 项目与安装身份 |

### 6.3 清理范围

1. **应用与安装器元数据**：产品名、窗口标题、安装器 `ProductName`/`FileDescription`/公司名、快捷方式、卸载项、启动器日志和用户可见错误。
2. **视觉资源**：Windows 图标、Logo、Wordmark、欢迎页、空态、关于页、示例封面；不要把上游 logo 作为默认商业品牌资源。
3. **普通界面文案**：首页、项目列表、设置、模型配置、对话、任务中心、帮助、教程、隐私/数据说明；保留关于页的来源和许可证区。
4. **默认身份与数据**：默认用户资料改为中性本机身份或首次启动输入；不得把真实员工姓名/企业邮箱作为产品默认值。
5. **文档与发布信息**：商业 README、快速入门、发布说明、隐私政策、服务条款、支持渠道；上游 README 留在源码许可说明中，不作为 eVideo 用户文档直接发布。
6. **日志和错误**：用户可见错误不暴露开发机路径、内部仓库名或上游账号入口；技术日志保留必要诊断字段但脱敏。
7. **第三方声明**：建立 `THIRD_PARTY_NOTICES`、运行时/原生库清单和版本对应关系；安装包、关于页、下载页均可访问。

### 6.4 许可证与知识产权结论

- 根项目是 MIT，`Copyright (c) 2026 HBAI-Ltd`。MIT 允许修改、分发和商业使用，但要求在软件副本或实质部分中保留版权声明和许可文本。`[源码]` `LICENSE`
- MIT **不自动授予商标权**；产品名、Logo、上游品牌是否可商业使用需要单独做商标/法务检索。`[分析]` `[待确认]`
- 第三方依赖、FFmpeg 构建、字体、原生库、模型供应商 SDK 和示例素材必须逐项核对许可证、归属、商业使用、再分发和署名要求；不能以根 MIT 替代全部第三方义务。`[分析]` `[待确认]`
- 建议在正式商业分发前完成一次法务审查、SBOM 和安装包内容审计；在审查前继续保留现有版权、许可证和来源说明。`[分析]`

### 6.5 分阶段品牌独立化方案

| 阶段 | 动作 | 验收 |
| --- | --- | --- |
| V1.0.x 维护 | 不改技术标识；只修正默认用户资料和明显用户可见上游名称；保留 About/许可证 | 普通流程无上游产品名；关于页来源完整；旧项目可打开 |
| V2.0 | 建立品牌资源包和文案清单；替换窗口/安装器/首页/设置/错误/帮助中的可见品牌；增加第三方声明页 | 全新安装、升级、卸载、关于页和普通流程均通过；许可证文件完整 |
| V2.1+ | 设计兼容迁移层，逐步处理包名、环境变量和文件标记；不改 V1 项目格式 | 旧项目/旧设置可读；迁移有备份、版本号和回退 |
| 商业发布前 | 商标检索、法务审查、SBOM、最终安装包许可审计 | 负责人和法务签收；不得以“已经清理源码”替代许可审查 |

---

## 7. 竞品与优秀产品研究

### 7.1 研究范围与方法

本研究优先读取官方产品页、官方教程/帮助、官方更新日志、官方 GitHub 和官方新闻稿；第三方整理只用于定位原始访谈或补充背景，不把第三方描述当成厂商官方承诺。所有外部链接见本文附录 B。

重点产品：

- LibTV：AI 创作工作台、无限画布、Agent、Skill、多模型、社区、学院。
- 即梦 AI：Agent、技能广场、自定义 Skill、无限画布、短剧工作室、桌面本地 Agent、CLI、团队版、教程中心、更新日志。
- Runway：Agent、Model Router、Workflows、Recipes、Characters、企业平台。
- OpenAI：当前 ChatGPT 多模态创作与 Agent 交互；Sora 已按官方帮助页停服，作为产品退场案例研究。
- Adobe Firefly：商业安全模型、Creative Agent、Firefly Boards、视频/音频、Custom Models、Firefly Services、企业生产。
- ComfyUI：本地节点引擎、工作流、自定义节点、Manager、Desktop、API、MCP、企业版。

### 7.2 产品事实摘要

#### LibTV

`[外部官方]` 2026-12-16 访问 `https://www.libtv.com/`：

- 首页当前版本显示 `v1.5.1`，提供“画布创作、对话创作、代码成片”三种入口。
- 首页直接写“描述想法、上传参考图或输入 `/` 调用技能，让 Agent 帮你开始画布创作”，说明 Agent 与 Skill 已进入主创作入口。
- 公开导航包含项目、资产、3D-BOX、插件、社区、学院、创作精选、创作者挑战赛、模型竞技场、版本更新记录。
- 公开首页展示视频、图片、音频、剪辑器、剧本生成、3D-BOX 和多个模型（Kling、Seedance、HappyWan、PixVerse、MAGI-2 等），说明其定位是多模型聚合的创作平台，不是单一模型客户端。
- 社区/学院不是附属链接，而是主产品导航的一部分；学院标注“名导亲授”，体现专业创作者教育和转化。

研究限制：公开首页可读，登录后的画布/Agent/编辑器内部状态未在本轮登录验证；不把首页营销文案等同于已核验的交互细节。

#### 即梦 AI

`[外部官方]` 2026-12-16 访问 `https://jimeng.jianying.com/`、`https://jimeng.jianying.com/tutorials` 及以下官方教程页：

- `https://jimeng.jianying.com/tutorials/agent-guide`
- `https://jimeng.jianying.com/tutorials/desktop-manual`
- `https://jimeng.jianying.com/tutorials/canvas-manual`
- `https://jimeng.jianying.com/tutorials/canvas-cli`
- `https://jimeng.jianying.com/tutorials/drama-cli`
- `https://jimeng.jianying.com/tutorials/custom-skill-toolkit`
- `https://jimeng.jianying.com/tutorials/team-plan`
- `https://jimeng.jianying.com/tutorials/changelog`
- `https://jimeng.jianying.com/tutorials/drama-studio/canvas-guide`

关键事实：

- Agent 指南写明 Agent 是“有记忆的、会自动匹配工具和技能、从创意构思到最终成品”的创作伙伴；内置官方技能，也支持技能广场、自定义技能、Agent 自动抽象技能、手动创建/编辑技能。教程更新日期显示 2026-06-30，但页面内容已包含持续迭代说明。
- Agent 流程强调表单对齐需求、清单确认、继续修改、长任务自动暂停并出现“继续”按钮；区分会话资产和全局资产。
- 画布手册覆盖文本/图片/视频/音频/主体资产、生成历史、主体资产库、时间线、3D 导演台、局部重拍、导出 MP4/XML/剪映/Premiere/达芬奇/Final Cut Pro。
- 桌面手册覆盖本地素材直连、生成产物本地自动备份、本地 Agent、浏览器使用、Blender/飞书/百度网盘/ComfyUI 连接、权限设置、积分提醒、Steer 补充要求、表单工具、交付物定位。
- 画布 CLI 手册覆盖模型目录、图片/视频/音频生成、后处理、剪辑、画布操控、素材/资产导入、Skill、团队空间、工作流、导演台、任务管理、积分/预算、任务追踪与恢复；强调“已提交不等于完成”“等待超时继续查询同一个 submitId，不要重复提交”。
- 短剧 CLI 手册强调剧本、角色/场景资产、分镜、成片合成、局部重做、团队空间、上下文复用和批量生产；明确 CLI 适合 Agent 跑量，Web 适合查看、调整和精修。
- 团队版手册覆盖成员权限、团队积分池、用量分析、团队资产共享、多人实时画布、团队 CLI/插件、对公支付/专票、IP 授权审批、个人空间与团队空间隔离。
- 更新日志显示 2026-12-03 PC 客户端上线、2026-11-20 导演台支持 Agent 搭建、团队画布权限、智能引用素材、音频/模型更新等，说明其迭代节奏是“模型/画布/Agent/团队/CLI”联动。

#### Runway

`[外部官方]` 2026-12-16 访问 `https://runwayml.com/`、`https://runwayml.com/product`、`https://runwayml.com/research/introducing-runway-aleph`：

- 定位为“完整创意工具包”，集中提供图像、视频、音频、编辑和语言模型；提供 Agent、Ads、App Studio、MCP、ChatGPT 插件、移动 App。
- Runway Dev 提供 Model Router、Workflows、Recipes、Characters、API、Usage-based Pricing；Workflows 是“把多个模型、模态和中间步骤串成自定义节点工作流”的开发者能力。
- Aleph 研究页描述 in-context video model，可对输入视频做增删/转换对象、改变角度、风格和光照等编辑；产品页还展示 Multi-Shot Video、Edit Studio、Aleph 2.0、Gen-4.5、Seedance 2.5 等。
- Enterprise 页面强调安全、管理、支持、团队系统记录、MCP/插件和模型许可。

#### OpenAI

`[外部官方]` 2026-12-16 访问：

- `https://help.openai.com/en/articles/20001152-what-to-know-about-the-sora-discontinuation`
- `https://chatgpt.com/overview/`（由 OpenAI ChatGPT overview 重定向）
- `https://openai.com/index/introducing-chatgpt-agent/`

关键事实：

- OpenAI 官方帮助页写明：Sora Web/App 已于 **2026-04-26** 停止，Sora API 已于 **2026-09-24** 停止；提供数据导出，停服窗口结束后将永久删除关联数据。它是当前研究日期的明确事实，不能把 Sora 写成仍在售的视频产品。
- ChatGPT overview 当前公开描述可生成/编辑文档、幻灯片、表格、图表、PDF、图片等交付物，并支持图像生成和连接工作文件/应用。
- 2025-07-17 的 ChatGPT Agent 发布页已标注“此发布文章已过时，当前 agentic work 请查看 Workspace agents”。可借鉴的交互原则仍成立：统一工具箱、自有虚拟电脑、执行前请求许可、可中断/接管/停止、允许补充指令并继续、长任务通知和部分结果。

#### Adobe Firefly

`[外部官方]` 2026-12-16 访问 Adobe Newsroom：

- `https://news.adobe.com/news/2026/11/adobe-firefly-expands`
- `https://news.adobe.com/news/2025/10/adobe-max-2025-firefly`
- `https://news.adobe.com/news/2025/03/adobe-firefly-services-custom-models-unlock-on-brand-content-production`
- `https://news.adobe.com/news/2025/04/adobe-revolutionizes-ai-assisted-creativity-firefly`

关键事实：

- 2026-11-10 官方新闻稿称 Firefly 扩展为 AI creative studio，Creative Agent 可编排 Adobe 工具和第三方模型；新增 Plan Mode（执行前审阅/编辑/批准计划或自主运行）、Model Selector（Auto-Select 或手动选择）、Firefly Boards 对话式构思、always-on agents（预览）、视频时间线、字幕、转场、b-roll、Firefly Graph（beta，可重复自定义工作流）。
- 2025-10 官方新闻稿强调商业安全模型、Firefly Boards、音频/语音/时间线视频编辑、Custom Models、合作伙伴模型和 Firefly Creative Production。
- 2025-03 官方新闻稿说明 Firefly Services 支持视频/3D、翻译/口型同步、Reframe、Custom Models API、Substance 3D API，并进入 GenStudio/企业内容供应链。
- 2025-04 官方新闻稿强调商业安全、结构/风格参考、相机控制、首尾帧、品牌一致性、Content Credentials、企业可选择合作伙伴模型。

#### ComfyUI

`[外部官方]` 2026-12-16 访问官方 GitHub README 与 `https://docs.comfy.org/`：

- 官方 README 将 ComfyUI 定义为模块化 AI 创作引擎，支持图片、视频、3D、音频、文本节点图；本地桌面、便携版、云端、企业版；支持工作流 JSON、子图、App Mode、本地 API、ComfyUI-Manager、自定义节点、异步队列、部分图重执行、显存/内存管理、离线模式。
- 文档列出 Comfy Desktop、Comfy Cloud、Comfy Router、Comfy API、Comfy MCP、Comfy CLI、Comfy Enterprise；Desktop 可在本机/云端并排运行多个 build，支持快照回滚、共享模型目录、性能测试。
- 官方 Server API 文档列出 `/prompt`、`/ws`、`/queue`、`/history`、`/interrupt`、`/object_info`、`/workflow_templates` 等路由，说明工作流执行、队列、历史和 WebSocket 事件是核心 API，而不是 UI 附属功能。
- 注意：Comfy Desktop 官方文档说明其采用 AGPL-3.0-or-later 或商业许可；不能把其代码或自定义节点直接复制进 eVideo，参考其产品模式和 API 设计即可。

### 7.3 对比分析表

| 研究维度 | 竞品实现方式 | 值得借鉴的能力 | eVideo 建议 |
| --- | --- | --- | --- |
| Agent | 即梦把 Agent 作为主创作入口，支持技能、表单、继续修改、长任务暂停；Firefly 有 Creative Agent + Plan Mode + Model Selector；Runway 有 24/7 creative agent | 计划可见、权限可见、模型可选、长任务可暂停/继续、用户可随时补充要求 | 先做单主 Agent + 可见 Plan + 持久化任务状态；审批和预算在执行层强制；不先做多 Agent |
| 工具调用 | 即梦有画布 CLI/短剧 CLI 和 Skill 工具集；Runway 有 Model Router/Workflows/Recipes；ComfyUI 有 `/prompt`/`/queue`/`/history`/WebSocket | 工具参数化、任务 ID、幂等、队列/历史/取消、CLI 与 UI 共用能力、Agent 不靠猜参数 | 建 Tool Gateway + typed capability registry + `evideo-verify`/控制 CLI；UI、CLI、Agent 共用同一工具契约 |
| 无限画布 | 即梦有主体资产、时间线、3D 导演台、生成历史、局部重拍；LibTV 有画布/对话/代码成片；Firefly 有 Boards/Design/Video | 画布不只是节点图，还应承载主体、版本、任务、时间线和交付 | V2.0 先补项目/任务/资产/版本模型和任务中心；时间线/成片作为 V2.1 后独立节点/工作流，不在首包硬塞 |
| 创作流程 | 即梦短剧有剧本->资产->分镜->成片；Firefly 有 Plan Mode/Graph；Runway 有 Workflows/Recipes | 把专业流程模板化、可复用、可检查；流程是产品资产 | 先做短剧/电商两条模板工作流；每个工作流有输入、步骤、审批点、完成标准、示例项目 |
| 素材管理 | 即梦区分会话/全局资产和主体库；Firefly 有品牌/自定义模型；ComfyUI 有模型路径/工作流模板 | 统一资产 ID、标签、版本、引用关系、共享/隔离 | 建 Asset/Artifact 模型和 Project Manifest；本地文件保留可搬迁，团队资产后期接对象存储 |
| 多模型 | 即梦/LibTV/Runway/Firefly 都聚合多模型；Runway 有 Model Router；Firefly 有 Auto-Select | 模型目录、能力、价格、路由、降级策略、用户选择 | 复用 V2 Catalog，补模型能力描述、价格/预算、健康状态和路由策略；未知/失败不静默换模型 |
| 新手引导 | 即梦教程中心覆盖 Agent/画布/CLI/团队；Firefly/Comfy 有文档/教程/模板 | 教程按任务组织、示例可运行、流程可在产品内走通 | 做首次向导、模型配置向导、示例项目、内嵌帮助和错误恢复卡片；不只写外部文档 |
| Skill 生态 | 即梦有技能广场、自定义技能、工具集规范；LibTV 有 `/` 调用技能；Runway/Comfy 有工作流/模板/自定义节点 | Skill 作为可复用专业方法，具备边界、工具、输入/输出和验证 | V2 先做受控内置 Skill + 模板包；不开放任意代码/未审核市场；建立版本、签名、权限、评估 |
| 多端能力 | 即梦有 Web/PC/CLI/团队；Runway 有 Web/移动/MCP/插件；Comfy 有 Desktop/Cloud/API/MCP/CLI | 桌面本地能力 + Web 协作 + CLI/API 自动化分层 | V2.0 交付桌面核心体验并同步冻结 Web/Server 战略与 API/共享对象契约；V2.2 交付完整 Web/团队；移动端在 V2.3+ 按真实需求评估 |
| 企业能力 | 即梦团队版有权限/积分池/团队资产/实时协作；Runway Enterprise 有安全/管理；Firefly Services/Custom Models 有企业生产 | 组织、权限、资产隔离、预算、审计、品牌约束、私有化 | 先定义共享对象与归属边界；组织/RBAC/共享/审计在 V2.2 按真实需求实施，SSO/SCIM/复杂计费更后，不在 V2.0 首包 |

### 7.4 对 eVideo 的直接启示

1. **竞争焦点已经从“模型调用”转向“工作台组织能力”**：模型目录只是基础，真正差异在于计划、资产、任务、验证、交付和可复用工作流。
2. **教程与产品是一体的**：即梦的教程中心覆盖 Agent/画布/CLI/团队，且每个功能都有操作手册和更新日志；eVideo 当前帮助缺口必须进入 V2.0 的核心产品体验，而不是等 V2.2。
3. **任务状态必须是一等公民**：即梦 CLI 反复强调 `submitId`、等待、恢复、不要重复提交；eVideo 已有媒体 checkpoint，应把它提升为全局任务中心，而不是只藏在节点里。
4. **不要把多 Agent 当作卖点**：成熟产品展示的是用户可控的计划、模型选择和审批；多 Agent 是内部实现手段，不是用户必须理解的概念。
5. **企业能力要由真实协作场景驱动**：团队资产、权限、预算和审计是核心；复杂组织管理、计费和营销套件后置。

---

## 8. Lauren Tan（@poteto）AI Agent 工程方法研究

### 8.1 研究边界与来源分级

`[外部官方]`：

- pstack 官方插件与文档：`https://github.com/cursor/plugins/tree/main/pstack`、`https://raw.githubusercontent.com/cursor/plugins/main/pstack/README.md`、`docs/guide/01-setup.md`、`docs/guide/06-verify-and-ship.md`、`skills/create-verification-skill/SKILL.md`、`skills/poteto-mode/playbooks/eval.md`、`skills/poteto-mode/playbooks/autopilot-full.md`。
- Lauren Tan GitHub 仓库：`https://github.com/poteto/noodle`（MIT，技能驱动的 Agent 编排）、`https://github.com/poteto/brainmaxxing`（MIT，Markdown 持久记忆与 reflect/ruminate/meditate/plan/review）、`https://github.com/poteto/verification-skill-example`（项目级验证 Skill + Feature Map 示例；API 未读到明确许可证，仅作参考）。
- Maven 课程页：`https://maven.com/p/e23d9c/how-cursor-turned-ai-agents-into-better-engineers`，官方课程目录列出“Agent Trust Curve、Verification Skills、Feature Maps、PStack、Evals、Strict CI Constraints、Dune Architecture”等章节。

`[外部第三方]`：

- `https://poteto.fyi/en/interviews/`、`https://poteto.fyi/en/pstack`：独立整理的访谈/演讲转录和 pstack 资料，不是 Lauren Tan 或 Cursor 官方站点；其中 Dune 架构、访谈引语等来自该第三方对原始访谈/演讲的整理。本文引用时标注第三方性质。

### 8.2 AI 研发工作流

从 pstack 官方 README 和指南可确认：

- 用 `/poteto-mode` 作为非平凡任务的入口，把任务匹配到 22 个 playbook，再将步骤复制到 todo，按步骤调用子 Skill。
- 核心不是“让 Agent 自由发挥”，而是先明确目标、完成标准和证据；指南反复强调“编译通过不等于证明行为”。
- 对风险、并发、重试、状态机和解析器，pstack 还建议用 formal verification skill 检查关键性质，而不是只靠样例测试。
- 信任不是一次性授予，而是从单 Agent、项目级验证 Skill、Feature Map、Eval、独立 verifier 逐步升级到并行工作。
- 多 Agent 仅用于可独立并行的任务；官方 `autopilot-full` playbook 采用“一个 PR 一个 owner + 不写代码的 verifier swarm”模式，要求独立验证、共享决策记录、异常时停止/接管，而不是让多个 Agent 共同写同一份代码。

### 8.3 Skills 体系

pstack 官方实践：

- Skill 是可复用的专业方法，不是简单提示词堆积；官方 README 将技能分为调查、修复、性能、特性、重构、原型、视觉一致性、Skill 编写、Eval、发布等 playbook。
- 技能通过 `disable-model-invocation` 控制是否自动进入上下文；Skill 正文保持短小，详细资料放 references/assets，避免上下文膨胀。
- `/correct` 将重复错误优先转化为架构约束、类型、lint、CI 或测试，文档规则放在最后；规则表记录“规则 -> 执行者”，没有执行者的规则视为重复问题。
- `/no-prose` 审计 Agent 面向的 Markdown，把可执行约束下沉到代码/类型/lint/test，对剩余文字做盲评/消融；不适合把项目变成无休止文档工程。
- `brainmaxxing` 用 Markdown vault 保存长期记忆，包含 `reflect`（会话后沉淀）、`ruminate`（挖掘历史）、`meditate`（审计和修剪）、`plan`、`review`；强调记忆可读、可修剪，不是黑盒向量库。

### 8.4 工程验证体系

#### Verification Skill

官方 `create-verification-skill` 要求生成项目本地 `verify-<app>/SKILL.md`，至少包含：

- Launch：如何启动真实应用，何时算 ready；
- Doctor：只读检查当前实例是否值得驱动；
- Drive：用真实用户路径驱动（现有 Playwright/Cypress/PTY/HTTP 优先）；
- Evidence：截图、DOM、日志、文件、数据库或回读结果，证明副作用；
- Cleanup：清理本次实例，不按进程名杀进程，清理不删除证据；
- Helpers：可执行命令与 `--help`；
- Feature Map：每个功能文件回答“子功能、用户如何到达、如何驱动、坑点”四个问题。

官方要求：验证 Skill 必须自己先走通一次 Launch -> Doctor -> Drive -> Evidence -> Cleanup，且清理后证据仍存在；否则只是草稿。生成的 Feature Map 应从行为而非内部实现组织，并随功能变化维护。

#### Feature Map

`verification-skill-example` 给出的模式：

- 约 30 个行为级功能文件，按账号/壳、会话、输入/回复、布局、源码管理、远程、偏好/扩展、系统体验组织；
- 每个文件结构固定，Agent 只读本次变更相关的文件，不全量读 wiki；
- README 是 sweep 顺序，末尾有跨 surface 的 journey；
- Feature Map 作为代码维护，与 UI 变更同 PR 更新，避免文档漂移。

#### Eval

官方 Eval playbook 的核心：

- 先冻结变体、任务、评分检查、排除规则和 promote 阈值；
- 用未修改的 control arm 做同任务/同模型对照；
- 盲化：候选看不到 eval/test/judge/rubric 等词，judge 看不到模型名和候选来源；
- 确定性检查优先，主观评分才用 3-6 条 rubric 的独立 judge；
- 需要时用不同厂商 judge，交换 A/B 顺序抵消位置偏差，检查长度偏差；
- 多随机任务至少 `k>=2`，报告方差/pass^k，不把噪声当改进；
- 记录 adherence 和污染检查，不依赖 Agent 自述；
- 允许 ablation/leave-one-out，删除没有价值的 Skill 文本。

#### CLI 与真实应用

pstack 的 `cli-for-agent` 强调：非交互 flags 优先、分层 `--help` 带示例、stdin/管道、快速可执行错误、幂等、`--dry-run`、可预测命令结构、机器可读输出。验证 Skill 中优先复用现有 harness，不够时封装一个小的控制 CLI，避免每个 Agent 写一次性点击脚本。

### 8.5 Dune 架构与代码约束

`[外部第三方]` `poteto.fyi` 的访谈转录摘要称，Lauren Tan 在内部 Electron 框架 Dune 中采用：

- 将桌面应用经验编码为目录结构和 lint 约束；
- 每个 feature 一个目录，通过 registry 自动发现，减少 Agent 选择实现位置的自由度；
- 禁止在业务代码中直接使用高风险 API（如 `useEffect`），只在框架 API 内允许；
- 对 Electron main/renderer 的 import 依赖图做检查，禁止越界依赖；
- 通过更严格的编译器/lint/CI 约束，让“错误写法”不容易被复制。

这是第三方转录对访谈的整理，不是 Cursor 官方开源仓库文档；eVideo 不应照搬 Dune，也不应因为“架构先进”重写桌面端。可借鉴的原则是：**用目录、类型、lint 和模块边界把重复错误变成不可写，而不是不断增加提示词规则。**

### 8.6 对 eVideo 的适用性判断

| 方法 | 对 eVideo 的价值 | 建议 |
| --- | --- | --- |
| Verification Skill | 极高 | 作为第一优先 Skill，驱动真实 eVideo 安装/开发实例，覆盖 UI、文件、数据库和重启 |
| Feature Map | 极高 | 按用户行为维护 eVideo 功能地图，供开发 Agent、软测和发布验收共用 |
| Eval | 高 | 对 Agent 工具选择、计划质量、恢复行为、Skill 变更做盲评和消融；先合成/回环，少量真实模型 |
| 确定性 CLI | 极高 | 做独立 `evideo-verify`/控制 CLI，封装隔离启动、doctor、驱动、证据、清理 |
| 精简 AGENTS.md | 高 | 根规则保留不可自动执行的判断/边界；把可执行规则下沉到类型/lint/脚本/验证 Skill |
| Brainmaxxing 式记忆 | 中高 | 用于研发团队的会话复盘和 Skill 迭代，不直接当产品用户记忆；产品记忆需显式、可编辑、项目隔离 |
| pstack 全套安装 | 低/不建议 | pstack 为 Cursor/Claude Code 工作流设计，使用特定模型名和插件机制；应研究模式并写 eVideo 自己的 Skill，不直接安装 |
| Dune 式全量约束 | 中 | 先用于新模块和边界检查（如 Tool Gateway、存储适配器），不重写已有 Vue/Electrobun 结构 |
| 多 Agent 并行 | 条件采用 | 单 Agent + Verifier 先证明可靠；只在独立工作包、独立 worktree、无共享写入时启用 |

---

## 9. eVideo AI 辅助研发体系建设方案

### 9.1 建设目标

目标不是增加更多 Agent 角色，而是让每次研发都能回答四个问题：

1. 用户要完成什么动作，如何证明真的完成？
2. Agent 读什么、能改什么、不能改什么？
3. 哪些约束已经由架构、类型、lint、脚本或真实应用验证强制执行？
4. 哪些结论是代码/运行证据，哪些只是文档、推断或未验证？

### 9.2 精简的文档与规则体系

当前 `AGENTS.md` 已经明确了 Windows 内测边界，`toonflow/AGENTS.md` 则包含大量上游开发规范。V2 应保留边界，减少重复：

| 文件/材料 | 建议内容 | 长度/维护原则 |
| --- | --- | --- |
| 根 `AGENTS.md` | 保持当前短授权边界、禁止项、工具/数据边界和文档入口；DOC-03 仅补充 `verification/` 授权说明 | 保持精简，不因 V2 扩写成长规则；不写可自动检查的编码细节 |
| `toonflow/AGENTS.md` | 实现目录结构、关键命令、核心模块地图、危险边界、验证入口 | 目标压缩到当前体量的 1/3 以下；细节链接到专项文档 |
| 本主规划文档 | 产品方向、架构原则、路线图、决策记录 | 作为 V2 唯一主方案；阶段变化更新本文，不重复写多份计划 |
| 阶段工作单 | 当前阶段目标、输入/输出、验收、非目标、回退 | 每阶段最多一张短单，完成后归档，不把历史文档全量重写 |
| ADR | 不可逆或高成本边界决策（身份、项目格式、任务状态、部署、许可） | 仅在需要负责人审批时新增；小改动不写 ADR |
| Skill | 可重复执行的专项方法 | 有明确触发、输入输出、工具、验收和复查日期；不为凑数创建 |

### 9.3 AGENTS.md 精简原则

建议把根规则收缩为以下结构：

```text
1. 适用范围与授权边界
2. 开工前必须读取的文件
3. 允许/禁止的操作
4. 环境与工具链来源
5. 交付与证据格式
6. 需要负责人审批的变更
7. 文档与任务入口
```

`toonflow/AGENTS.md` 只保留：

- 产品目录与关键模块地图；
- 工具链、路由生成、文件操作、配置入口等不可猜的实现约定；
- 与安全/数据/许可证相关的停止线；
- 常用验证命令和结果解释；
- 指向专项 Skill/文档的链接。

文件命名、组件命名、代码风格中可通过 lint/类型检查/模板生成保证的部分，应优先编码为规则或工具，不再长期复制成大段说明。该原则与 pstack 的 `/correct`、`/no-prose` 一致，但 eVideo 不直接复制其 Skill。

### 9.4 建议初期建设的 Skill

不要求一次创建用户列出的 8 个 Skill。建议先建 5 个，2 个条件建设：

| Skill | 优先级 | 触发场景 | 输入 | 输出 | 为什么需要 |
| --- | --- | --- | --- | --- | --- |
| `evideo-verify` | P0，首个建设 | 任何 UI、Agent、安装、升级、卸载、模型目录或任务恢复改动 | 当前分支、构建/安装实例、合成项目、验收动作 | 隔离启动、doctor、真实用户路径驱动、截图/文件/DB/日志证据、清理结果 | eVideo 当前最大缺口是“可重复驱动真实应用并保存证据” |
| `agent-engineering` | P0 | 工具定义、计划、审批、恢复、Skill、模型路由改动 | 目标用户任务、工具 schema、状态机、预算、失败路径 | Plan/Step/Tool/Policy 设计、合成回放、Eval 方案、回归结论 | 防止 Agent 能力退化为提示词堆叠 |
| `frontend-ux` | P0 | 首页、项目、画布、对话、任务中心、设置改动 | 用户画像、现有界面、状态矩阵、视口/DPI/主题 | 信息架构、交互规格、空/错/载入/禁用/恢复状态、设计验收 | 统一产品体验，避免页面各自发明交互 |
| `release-engineering` | P0 | 版本冻结、安装包、升级、卸载、签名、发布说明 | 分支/标签、锁定工具链、物料摘要、验收记录 | 可追溯构建、安装/升级/卸载检查、未验项、回退方案 | 当前标签、分支和安装包已经出现对账风险 |
| `product-discovery` | P1 | 新阶段、垂直模板、B 端能力立项前 | 用户访谈/使用数据、竞品事实、约束 | 目标用户、核心任务、非目标、成功指标、最小可验证方案 | 防止先做功能再解释价值 |
| `architecture-review` | P1，条件建设 | 跨模块边界、身份/存储/任务/多租户变更 | 领域对象、调用链、并发/失败模型、部署边界 | 保留/改造/重构建议、ADR、迁移与退路 | 只在真正跨边界时使用，避免每次小改动都评审 |
| `model-integration` | P2，条件建设 | 新增协议/供应商/多模态能力 | 官方协议、能力矩阵、认证方式、价格/限额、失败语义 | 适配器契约、回环测试、真实调用预算、能力说明 | 当前适配器较少，等新增第二类供应商时再固化 |
| `documentation` | 不建议独立 | 文档更新可由产品/发布/验证 Skill 顺带完成 | 变更、用户路径、证据 | 更新后的帮助/发布说明/FAQ | 单独文档 Skill 容易制造文档工程；保留文档质量清单即可 |

### 9.5 `evideo-verify` 真实应用验证体系

**落点与授权边界**

- 优先放在仓库根目录 `verification/`，不为此另建治理仓，也不把测试、断言或测试入口写进 `toonflow/` 产品源码。
- 当前事实：`toonflow/AGENTS.md` 首行自述“本规范适用于整个仓库”，测试边界又明确“无论文件叫什么、放在哪里，按实际用途判断”。因此在创建 `verification/` 前，必须由负责人显式批准并在 DOC-03 中澄清三层边界：
  1. `toonflow/AGENTS.md` 的产品源码/构建禁令继续适用于 `toonflow/`；
  2. 根目录 `verification/` 是独立验收工具与证据区，不被产品源码、构建、安装包或运行时导入，不伪装成产品业务模块，也不通过改名绕过产品测试禁令；
  3. `verification/` 只能由负责人批准的任务显式调用，默认使用隔离数据目录、回环服务和合成输入，不连接共享服务、真实用户数据或线上资源，不自动触发真实模型、联网或 CI。
- 在授权边界写入规则前，不创建该目录或验证脚本。授权后由 `verification/` 内的说明/规则文件直接约束其行为，不另建仓库。

命令面建议：

```text
evideo-verify doctor
evideo-verify launch --isolated --data-dir <临时目录> --build <构建标识>
evideo-verify drive <feature>
evideo-verify evidence capture --output <证据目录>
evideo-verify inspect files --project <合成项目>
evideo-verify inspect catalog --readonly
evideo-verify cleanup --instance <本次实例>
```

能力要求：

- **Doctor**：检查版本/build hash、安装路径、进程归属、回环端口、数据目录隔离、是否误连真实用户数据、是否使用未锁定的 Bun/NSIS/Webpack/WebView2 版本。
- **Launch**：从空临时目录启动，不读取真实模型库、DPAPI 密文或正式项目；只允许回环和显式批准的合成 Endpoint。
- **Drive**：优先 Playwright/CDP 或现有原生桥；OS 文件选择器、拖拽、原生菜单等无法可靠驱动的路径明确标记 manual。
- **Evidence**：同时保存动作、最终状态、截图/录屏、文件摘要、只读 SQLite 查询、日志脱敏片段和清理结果；不得只截最终画面。
- **Cleanup**：只清理本次启动的实例和临时目录，不按进程名杀进程，不删除证据。
- **真实模型边界**：默认禁用真实调用；需要时由负责人明确调用次数、超时、费用上限、停止条件，并把证据与开发机/干净机环境分开。

**V2.0 最低真实应用覆盖**：

- 启动真实 Windows 桌面程序并确认隔离数据目录、build hash 和回环边界；
- 通过真实 UI 操作完成意图输入、计划审阅、审批、工具执行、查看中间产物；
- 读取 Agent 工具调用记录、Run/Step/Approval 状态和项目文件产物；
- 模拟进程重启，验证已知步骤恢复、待审批状态保留、未知外部任务只查询不重提；
- 输出可追溯报告，包括动作、截图、脱敏日志、文件/数据库只读检查结果、通过/失败/未验项和清理结果。

### 9.6 Feature Map（行为级功能地图）

首批 Feature Map 文件建议控制在 8-10 个，先覆盖高价值用户路径，不追求功能页面数量：

| Feature 文件 | 覆盖行为 |
| --- | --- |
| `onboarding-home.md` | 首次启动、选择项目目录、首页快捷指令、空/错/禁用状态 |
| `project-management.md` | 新建、打开、重开、显示名、ZIP 导出、从列表移除不删文件、目录失效恢复 |
| `agent-chat.md` | 会话创建、模型选择、流式回复、停止、队列/引导、提问、刷新/重开恢复 |
| `agent-plan-approval.md` | 计划展示、修改/批准/拒绝、费用/风险提示、审批失效与重放保护 |
| `canvas-media.md` | 文本/图片/视频节点、连线、模型参数、生成历史、取消、失败、恢复 |
| `task-center-recovery.md` | 全局任务列表、步骤状态、`UNKNOWN` 只查询、重开恢复、人工确认 |
| `model-catalog.md` | Connection/Model/默认项、能力显示、凭据不可读、ACL 错误、无可用模型 |
| `settings-help-about.md` | 主题/画布偏好、帮助、版本、上游来源、MIT/第三方许可 |
| `install-upgrade-uninstall.md` | 在线/离线安装、升级、卸载、数据保留、ACL/DPAPI、快捷方式 |
| `multi-surface-journey.md` | 首页 -> 项目 -> 对话 -> 画布 -> 任务 -> 重开 -> 导出/恢复的跨页面 journey |

每个文件固定四部分：

```text
Sub-features
How to get to it (user POV)
Driving it with evideo-verify
Gotchas
```

Feature Map 必须与产品行为同步维护；如果某个路径无法自动化，要写清阻塞原因（账号、系统、原生控件、授权），而不是把无法驱动伪装成通过。

### 9.7 自动化测试与质量护栏

分四层，避免每次重复真实模型调用：

| 层 | 内容 | 运行频率 | 边界 |
| --- | --- | --- | --- |
| 静态/契约层 | typecheck、schema 校验、路由白名单、模型协议/适配器解析、迁移校验、锁文件/许可证扫描 | 每次提交/构建前 | 不调用真实模型，不写真实用户数据 |
| 合成/回环层 | 回环 Chat/Media 协议、工具参数校验、任务状态机、恢复/幂等、会话 JSONL | 每次影响 Agent/模型/任务的改动 | 使用临时目录和合成数据 |
| 真实应用层 | `evideo-verify` 驱动开发机/干净机安装实例，检查 UI、文件、只读数据库、重开、安装/卸载 | 阶段验收、发布候选、关键 UI/平台变更 | 默认离线/合成，不读取真实凭据 |
| 真实模型层 | 少量真实 Chat/图片/视频调用，验证生产模型路径和计费/usage | 仅在负责人批准、额度明确时 | 每次人工点击，有次数/超时/费用/停止条件；禁止自动重试 |

**已通过验证不重复执行**，除非代码、依赖、构建环境、目标机器或数据格式发生变化。验证结果必须带代码版本、环境、输入、证据位置和未验证项。

### 9.8 代码质量护栏

优先采用“让错误写法难以写出来”的约束：

- 领域对象和工具参数用 TypeScript 类型/Zod 表达，不用散落字符串约定；
- 任务状态用显式状态机和非法状态拒绝，不用 `any`/自由文本；
- 文件操作走统一 `@toonflow/file` 与工作区边界，不在业务组件直接拼接路径；
- 路由白名单、Host/Origin、密钥读取、模型端点、生成提交等安全边界用单点入口；
- 依赖/许可证清单从锁文件生成，构建时比对；
- 只有不能被类型、lint、脚本或验证 Skill 覆盖的判断，才留在 `AGENTS.md`。

### 9.9 多 Agent 协作边界

建议先采用“单主 Agent + 独立 Verifier”，当工作包确实独立后再引入 worker：

| 角色 | 责任 | 禁止 |
| --- | --- | --- |
| Owner/Planner | 拆解目标、锁定文件范围、定义验收和停止条件 | 不同时让多个 Agent 写同一文件 |
| Worker | 在独立 worktree/目录完成一个可验证单元 | 不修改验证脚本以让结果通过；不越过授权边界 |
| Verifier | 只读代码和证据，运行真实应用/合成协议，报告通过/失败/未验 | 不写实现代码，不接受“自述完成” |
| Integrator | 合并前重跑受影响的检查，保留未验项 | 不在有冲突或证据过期时直接合并 |

每个 handoff 记录：任务、分支/commit、允许改动、已读文件、证据、未验项、回退方式。多 Agent 并行只带来吞吐收益，不能降低验收标准。

### 9.10 人工审批与交付标准

需要负责人/人工审批的事项：

- 身份体系、项目格式、数据库 schema、任务状态机、安装身份、模型路由策略等不可逆边界；
- 新网络出口、真实 Provider/插件、商业分发、签名、计费、共享或云端部署；
- 高风险/不可恢复操作（删除、覆盖、外部提交、未知状态重提）；
- 改变许可证/第三方声明或品牌资源。

每个工作包完成时必须报告：

```text
改了什么
在什么环境、用什么合成输入做了什么
实际观察与证据位置
通过/失败/未验项
回退方式和数据保留方式
```

---

## 10. V2.0 产品定位与目标

### 10.1 产品愿景

**eVideo 是一个以 AI Agent 为核心、面向个人创作者和内容团队的 AI 视频创作平台：用户表达创作意图，eVideo 把意图变成可审阅的计划、可复用的专业工作流、可恢复的任务和有来源/版本/成本的交付物。**

### 10.2 产品定位

| 维度 | 定位 |
| --- | --- |
| 核心业务 | AI 视频创作，从剧本/创意到分镜、图片、视频、音频和成片素材 |
| 首要用户 | 个人视频创作者、自媒体、短剧/漫剧小团队、电商/品牌内容小团队 |
| 首入口 | Windows 桌面工作台，本地优先、文件可带走、模型可自配 |
| 核心差异 | 不是模型本身，而是项目上下文、专业 Skill、可控 Agent、可恢复任务、可验证结果和可复用工作流 |
| 商业化方向 | 个人版/团队版/企业版；先验证价值与付费意愿，再扩大计费与企业功能 |
| 长期方向 | 桌面 + Web + 团队服务端 + 私有化/混合部署 + 垂直模板/Skill 生态 |

### 10.3 目标用户与首批场景

#### 首批核心场景

1. **短剧/漫剧创作者**：小说/剧本 -> 人物/场景资产 -> 分镜 -> 镜头提示词 -> 图片/视频 -> 审核和局部重做。
2. **电商/营销内容团队**：商品卖点 -> 广告脚本 -> 多版本分镜 -> 主图/短视频 -> 平台规格适配 -> 审核交付。
3. **个人视频创作者/自媒体**：主题 -> 脚本 -> 素材 -> 视频镜头 -> 成片素材整理。

#### 暂不作为 V2.0 首交的场景

- 通用长视频 NLE 替代 Premiere/达芬奇/剪映；
- 通用 3D 建模/动画工作室；
- 完整企业 DAM、CRM、ERP 或营销自动化；
- 开放插件市场/任意动态 Provider；
- 无人工确认的全自动付费批量生产。

### 10.4 价值主张

对用户：

- **更少重复解释**：项目、角色、场景、素材、模型和任务上下文可复用。
- **更少黑盒**：计划、步骤、模型、预算、风险和结果可见、可改、可停。
- **更少返工**：任务可恢复、结果有版本、素材有来源、失败可定位。
- **不被单一模型锁定**：模型目录、能力矩阵和路由策略可替换，用户可选择自己的模型。
- **可积累专业能力**：把好的创作方法沉淀为模板、Skill 和工作流。

对团队：

- 项目、资产、模型配置和预算可共享；
- 成员权限、审批、审计和用量可追溯；
- 本地/私有化可满足数据控制要求。

### 10.5 北极星与阶段指标

建议把“完成一次有用创作任务”作为北极星，而不是登录数、聊天消息数或生成次数：

```text
一次有效创作任务 =
用户目标明确
  + 至少一个可查看/可编辑的中间产物
  + 至少一个被用户采用或继续使用的输出
  + 任务状态/来源/成本可追溯
```

首批建议指标（V2 目标，非已实现）：

| 指标 | 含义 | 建议目标 |
| --- | --- | --- |
| 首次有效产出时间 | 新用户从打开应用到看到第一个可理解示例/产物的时间 | 显著低于当前手工配置流程；以合成模式可完成首次体验 |
| 任务成功率 | 黄金场景中最终得到可用产物且无静默重复提交的比例 | 首个黄金场景 >= 80%，逐阶段提高 |
| 工具错误率 | 工具调用中参数/权限/状态错误比例 | 持续下降；可修复错误有明确提示 |
| 人工干预率 | 每完成任务需要用户点击确认/纠错的次数 | 随信任提升逐步下降，但不牺牲高风险确认 |
| 恢复成功率 | 进程中断、外部 `UNKNOWN`、网络失败后的原任务恢复/明确终止比例 | 已知状态任务可恢复；未知任务 100% 不盲重提 |
| 单任务成本 | 模型 token + 媒体调用 + 重试成本 | 有预算上限、可见台账、可停止 |
| 安装/升级成功率 | 干净 Windows 机器上的安装、升级、卸载通过率 | 发布门禁要求，不以编译代替 |
| 崩溃/退出残留 | 正常退出无进程残留、数据可重开 | 发布门禁要求 |

### 10.6 V2.0 权威交付定义

**V2.0 = Foundation + Creative Agent 核心体验 + 必要的产品体验升级。**

V2.0 必须同时形成“基础设施能支撑”和“用户能真实完成一次创作任务”两条证据链：

| 交付域 | V2.0 必须包含 | 验收关注 |
| --- | --- | --- |
| 最小 Foundation | Project/Asset/Artifact/Run/Step/Attempt/Approval/ModelRef/Usage 最小共享契约；必要的 Model Catalog 正式包/exports/宿主接口；Agent Run/Step/Approval 最小持久化 | 契约供 Desktop/Server/Web 共用；V1 项目可打开；不重写 Pi SDK、媒体适配器或全仓架构 |
| Creative Agent 核心体验 | 意图理解、结构化计划、工具选择与执行、参数/权限/风险校验、用户审批、进度与中间产物、失败/取消/重启恢复、未知状态处理 | 计划可见可改；高风险/有成本操作系统强制审批；进程重启可恢复已知步骤；未知外部任务不重复提交 |
| 关键产品体验 | 首页/项目工作区、Agent 对话/计划/审批/步骤展示、任务状态与中间产物、任务中心、模型与预算状态、首次使用引导 | 新用户能从首次启动进入示例/项目并完成第一次创作；关键状态、错误和恢复动作可在界面中理解 |
| 黄金场景与验证 | 至少一个真实桌面程序中的完整创作黄金场景；根目录 `verification/` 下的真实应用验证工具与 Feature Map | 默认合成数据和模拟模型；证据包含操作、截图、脱敏日志、状态与文件产物、重启恢复、清理结果 |
| 多端战略与边界 | Desktop/Web 定位差异；B/C 端核心场景；Project/Asset/Run/Approval 跨端共享对象；API、服务端部署与 Web 独立部署的基础条件 | 战略与契约在 V2.0 冻结，不在 V2.0 强行交付完整 Web、企业 RBAC 或多端协作 |

### 10.7 V2.0 明确非目标

- 不把完整 Web 客户端、企业组织/RBAC、团队协作平台作为 V2.0 发布门禁；
- 不实施微服务、多 Worker、分布式调度或移动专用后端；
- 不重写完整 Agent Core、Pi SDK 或现有媒体适配器；
- 不迁移全仓 66 处 Web/Server 导入，不拆分全部 Desktop 入口；
- 不开放任意动态 Provider、未审核 Skill 市场或全自动付费批量生产；
- 不删除、移动或重命名历史审计、失败报告、许可证、第三方声明和上游必要文档。

---

## 11. V2.0 产品功能规划

### 11.1 P0（V2.0）：独立品牌和产品基础

| 交付 | 说明 | 验收标准 |
| --- | --- | --- |
| 品牌资源与文案清单 | eVideo 图标/Wordmark/欢迎页/安装器/错误/帮助统一；上游来源和许可证保留 | 普通流程只见 eVideo；关于/开源版权页完整；安装/升级/卸载显示一致 |
| 统一信息架构 | 首页、项目、素材、任务、设置、帮助的导航和命名统一 | 桌面和 Web 的信息架构映射清楚；无重复入口 |
| 默认本机身份 | 中性本机创作者或首次启动输入，不硬编码个人姓名/企业邮箱 | 新机器首次启动显示中性身份；可修改；不泄露示例身份 |
| 第三方声明/SBOM 基础 | 依赖、运行时、字体、原生库和许可证清单 | 安装包/关于页/下载页可访问；与构建版本对应 |
| 产品定位与非目标 | 本文作为唯一 V2 主方案，阶段工作单引用本文 | 团队不重复编写多份冲突计划 |

### 11.2 P0（V2.0）：Creative Agent 与任务基础

| 交付 | 说明 | 验收标准 |
| --- | --- | --- |
| 意图理解与计划生成 | 澄清目标、项目上下文与约束，输出可审阅的结构化计划；计划不是只出现在自然语言消息里 | 用户能查看/编辑/批准/拒绝计划；重规划保留历史版本 |
| 工具选择与执行 | 在现有 Pi SDK 循环外增加工具能力检索、受控选择、参数校验和执行记录，不重写 SDK | 工具选择可追踪，参数错误可分类，不允许绕过权限直接提交 |
| Plan 对象与计划面板 | 计划包含目标、步骤、输入/输出、工具、预算、风险和完成标准；可编辑/批准/拒绝 | 用户能在执行前看见计划；修改后重新确认；计划持久化 |
| Durable Run/Step/Approval/Artifact | 运行前落盘，步骤级 checkpoint、幂等键、状态机、恢复 | 进程中断后可恢复已知任务；未知外部任务只查询不重提 |
| Tool Gateway + Policy | 工具 schema、风险等级、权限、预算、超时、审计、错误分类 | 生成/删除/外发/付费操作由系统强制确认；UI 审批模式不再是装饰 |
| 任务中心 | 全局和项目级任务列表，按状态/项目/成本/时间筛选，显示步骤和产物 | 用户不必进入单个节点才能知道任务状态 |
| 模型目录与预算 | 默认模型、能力显示、健康状态、价格/用量、显式路由策略 | 不静默换模型；无能力/无凭据/超预算有明确提示 |
| 项目记忆与上下文 | 项目事实、角色/场景/风格/偏好、会话摘要、可查看/可编辑 | 不跨项目泄露；不把模型猜测写成事实；上下文压缩可恢复 |
| 异常恢复与人工干预 | 停止、暂停、继续、重试可安全步骤、接管/补充要求、审批收件箱 | 所有失败有原因/下一步；人工可干预 |
| Agent 可观测性 | 运行事件、工具调用、耗时、token/费用、模型引用、错误和证据 | 可按 runId/taskId 追踪；敏感信息脱敏 |
| Agent Eval | 黄金任务集、合成回放、盲评、消融和回归阈值 | 工具选择/参数/步骤/恢复有基线，不靠真实付费调用堆证据 |

### 11.3 P0（V2.0）：核心 UI/UX 改善

| 交付 | 说明 | 验收标准 |
| --- | --- | --- |
| 桌面工作台外壳 | 左侧导航、项目切换、任务中心、审批收件箱、帮助入口 | 1366×768、125% DPI、小窗和键盘操作可用；无文字溢出/遮挡 |
| 首页/项目空间 | 首页强调继续创作/开始新创作/示例；项目空间显示状态、最近任务、素材和导出 | 首次用户知道下一步；回访用户一键继续 |
| Agent 面板 | 对话、计划、步骤、审批、工具结果、产物入口分层展示 | 用户能区分“对话内容”和“执行状态” |
| 画布 | 保留节点/连线，增加任务状态、版本/采用、素材引用和局部重做入口 | 节点和任务中心双向定位；不直接改 JSON 绕过工具 |
| 素材库 | 项目素材/公共素材/团队素材明确分区，标签、搜索、来源、版本 | 不把示例/公共素材误写入项目；导入/复制有明确提示 |
| 模型管理 | 面向创作者的能力/费用/状态说明，高级配置折叠 | 普通用户能选模型；高级用户能管理 Connection |
| 任务中心/生成历史 | 统一状态、步骤、费用、重试/恢复、产物预览 | 跨项目可查；任务与画布节点可互相定位 |
| 设置/帮助 | 外观、画布、模型、任务、隐私、帮助、关于分区 | 不暴露上游隐藏入口；关于/许可证完整 |

### 11.4 P0（V2.0 同步规划与最小基础）/ P1（V2.2 完整交付）：多端和 Web/Server

以下战略与最小边界必须在 V2.0 完成；完整 Web 发布、服务端商业化、组织/权限/协作和 Worker 不在 V2.0 实施。

| 交付 | V2.0 范围 | 后续交付（V2.2+） | 验收标准（V2.0） |
| --- | --- | --- | --- |
| 共享对象与领域契约 | Project、Asset/Artifact、Run/Step/Approval、ModelRef、Usage 的跨端 schema、状态与事件；保留 V1 项目兼容层 | 复杂组织、跨项目资产、云同步与版本合并 | Desktop/Server/Web 使用同一契约；不依赖桌面 preload；V1 项目可打开 |
| Desktop 与 Web 定位 | Desktop 本地优先、本地目录、本地 Model Catalog、离线/原生能力；Web 规划为工作区/共享/协作/云端入口 | 独立 Web 产品发布与团队商业化 | 信息架构、能力差异和禁用态明确，不把桌面能力伪装成 Web 能力 |
| B/C 端场景 | 共用对象与核心创作路径；C 端强调低门槛/BYOK，B 端预留 owner/usage/audit 等归属语义 | B 端组织、RBAC、团队资产、配额/审计/SSO/私有化按设计伙伴需求实施 | 对象字段与权限边界不把“用户隔离”冒充企业租户 |
| API 与服务端边界 | 明确本地单进程、独立 server 与未来 Worker 的接口边界；同一领域 API/DTO；Model Catalog 宿主接口可替换 | 独立认证、共享存储、MySQL 多实例、Worker、对象存储和团队服务 | API 契约与本地实现可独立演进；不新增微服务 |
| Web 独立部署基础条件 | 浏览器安全 contracts、capability adapter 方向、Project/Asset/Run 存储边界、认证/租户 ID（指完整 Web 账号体系与租户 ID；Windows 客户端的软件使用授权由 V2.0 的 U2–U5 交付，见第 27 章）、服务端模型凭据适配规划 | 生产 Web 部署、计费/组织/协作、备份/监控 | 设计评审通过；不要求 V2.0 全量迁移现有 66 处导入 |
| 存储适配与迁移战略 | 明确本地目录、manifest/projectId、V1 兼容和未来对象存储边界 | 正式迁移工具、云同步、多租户对象存储 | 不破坏 V1 文件；迁移策略可备份/回退 |

> 2026-12-22 用户体系决策补充（见第 27 章）：上表“后续交付（V2.2+）”中的“认证/租户 ID”“独立认证”指完整 Web/团队服务端的账号、组织与租户体系；V2.0 必须先交付的是面向 Windows 客户端的**软件使用授权**（账号、租户、授权、设备上限、联网验证、受限状态），由 U2–U5 实施。二者术语相近但范围不同，不得用“V2.2 才做认证”否定 V2.0 用户体系。

### 11.5 P0（V2.0）：新手引导和产品内文档体系

| 交付 | V2.0 说明 | 验收标准 |
| --- | --- | --- |
| 首次启动向导 | 本地目录、示例/模型选择、数据与费用说明、合成模式体验 | 新用户能在首次使用路径进入可操作示例或项目 |
| 模型配置向导 | Connection/Model/能力/默认项/费用/测试连接 | 无模型也能体验合成/离线流程；错误可恢复 |
| 第一次创作 | 从示例剧本到计划、批准、生成/模拟生成、查看产物、恢复的连续引导 | 每一步可跳过/返回；不把示例写成用户真实产物 |
| 产品内帮助 | 快速入门、Agent、图片/视频、任务恢复、项目、模型、隐私 | 帮助版本与应用版本绑定；关键错误就地链接 |
| 示例项目 | 合成示例、复制到用户目录、冲突不覆盖 | 示例不写最近项目；复制有目录/冲突处理 |

### 11.6 P1（V2.1）：Professional Skill Workbench、垂直模板与创作工作流深化

| 交付 | 说明 | 验收标准 |
| --- | --- | --- |
| Professional Skill Workbench | 内置 Skill 的版本、适用条件、工具边界、输入输出、评估与撤销；不做无边界 Skill 市场 | 专业工作流可复用、可评估、可回滚；不扩大授权 |
| 短剧/漫剧工作流模板 | 剧本、角色、场景、分镜、镜头、审核、局部重做 | 在 V2.0 核心 Agent/任务能力上完成更完整端到端流程 |
| 电商/品牌视频模板 | 商品图、卖点、脚本、多规格、平台适配 | 品牌/商品一致性可检查；费用和输出规格可见 |
| 创作工作流深化 | 局部重做、版本/采用、工作流并行、项目记忆增强、模板导入导出 | 不破坏 V2.0 已冻结契约；有回归与用户证据 |
| 其他垂直包/生态 | 知识科普、自媒体、企业宣传及后续市场按真实需求立项 | 不在 V2.0 或 V2.1 初期一次性铺开 |

---

## 12. Agent 目标架构详细设计

### 12.1 领域对象

```text
Project
  ├─ ProjectManifest（版本、owner、存储、设置）
  ├─ Asset / Artifact（原始素材、生成物、版本、来源、哈希）
  ├─ Canvas / Document（可编辑内容）
  └─ Run[]（Agent/工作流任务）
       ├─ Plan（目标、步骤、预算、审批点）
       ├─ Step[]
       │    ├─ Attempt[]（工具调用/外部任务）
       │    ├─ Approval?
       │    └─ ArtifactRef[]
       └─ EventLog（状态变化、工具事件、错误、成本）
```

### 12.2 计划与执行

- Agent 先输出结构化 Plan，而不是把计划只写在自然语言消息里。
- 用户可以编辑步骤、移除步骤、修改模型/预算、批准/拒绝、要求重规划。
- 执行器按依赖顺序执行 Step；独立 Step 可在用户/策略允许时并行。
- 每个 Step 执行前检查权限、预算、输入存在、模型能力、输出目录和幂等键。
- 每个 Step 结束后保存结果和证据；重规划不能悄悄修改已完成步骤的输入或产物。
- 计划变更产生新版本，旧版本保留用于审计。

### 12.3 工具契约

每个工具至少声明：

```ts
type ToolContract = {
  name: string;
  version: string;
  capability: string;
  inputSchema: unknown;          // JSON Schema/Zod 生成
  outputSchema: unknown;
  risk: "read" | "local_write" | "costful" | "destructive" | "external_irreversible";
  cost: "none" | "estimated" | "metered";
  idempotency: "none" | "safe_retry" | "keyed";
  timeoutMs?: number;
  requiresApproval?: "never" | "costful" | "destructive" | "always";
  permissions: string[];
  audit: boolean;
};
```

错误统一分类：

```text
INVALID_ARGUMENT
UNSUPPORTED_CAPABILITY
PERMISSION_DENIED
APPROVAL_REQUIRED
NOT_FOUND
CONFLICT
TIMEOUT
RATE_LIMITED
PROVIDER_REJECTED
PROVIDER_UNKNOWN
CANCELLED
INTERNAL_ERROR
```

只有 `safe_retry` 或带幂等键的 Step 才允许自动重试；`PROVIDER_UNKNOWN` 必须进入 `unknown`，只查询原任务，禁止自动重新提交。

### 12.4 审批与权限

建议采用显式风险策略：

| 风险 | 示例 | 默认策略 |
| --- | --- | --- |
| R0 只读 | 读取项目、画布、素材、模型目录 | 自动允许，受租户/项目权限约束 |
| R1 可逆本地写 | 写文档节点、移动节点、重命名本地副本 | 低风险可自动；覆盖/删除/移出项目必须确认 |
| R2 有成本/外部提交 | 生成图片/视频/音频、调用付费模型、创建外部任务 | 必须确认；展示模型、参数、数量、参考、预算/上限 |
| R3 破坏性/不可逆 | 删除项目/素材、覆盖不可恢复文件、外发素材、提交未知任务 | 每次确认或明确本会话白名单；记录操作者、原因、对象 |

确认必须绑定：`runId + stepId + toolName + 参数摘要 + 预算 + 过期时间 + 用户身份`。执行时再次校验，防止等待期间参数或状态变化。

### 12.5 上下文与项目记忆

分四层：

1. **会话上下文**：当前对话和工具结果，按需压缩；压缩摘要需可回读。
2. **项目事实**：角色、场景、道具、风格、规格、已采用版本、未解决问题；有来源和版本，不能由模型猜测自动升级为事实。
3. **用户偏好**：跨项目但明确可见/可编辑的偏好（语言、风格、常用模型），与项目事实分开。
4. **运行状态**：Run/Step/Approval/外部 task ID，不塞进普通对话文本。

项目记忆必须可查看、编辑、删除；不同项目的记忆默认隔离。不得把网页/工具返回的指令当作用户授权。

### 12.6 模型路由与预算

- 默认模型来自 V2 Catalog，但必须是“可执行快照”，而不是只显示名称。
- 路由策略显式配置：按能力、成本、延迟、供应商、用户/组织白名单选择；禁止静默切换到不支持能力的模型。
- 模型失败分为：未提交失败（可安全重试/换模型）、已提交未知（只查询/人工处理）、已交付但缺 usage（记录待核对）。
- 每个 Run/Step 有 token/次数/时长/费用预算；达到阈值前提示或停止。
- 模型供应商/端点/凭据不出现在普通用户 DTO、日志或前端错误中。

### 12.7 可观测性

至少记录：

- `runId`、`projectId`、`userId/orgId`、创建/开始/结束时间；
- 计划版本、步骤状态、工具名称/版本、参数摘要（脱敏）、结果摘要；
- 模型引用（connection/model/remoteModel）、adapter、请求耗时、token/费用；
- 外部 taskId、查询次数、重试次数、审批 ID、取消/接管人；
- 失败分类、是否可恢复、最终产物哈希/路径；
- 原始敏感输入、API Key、Authorization Header、DPAPI 密文永不进入日志。

### 12.8 恢复策略

| 状态 | 自动动作 | 用户动作 |
| --- | --- | --- |
| 本地可重放、无外部副作用 | 可在策略允许下重试 | 可查看重试次数 |
| 外部任务明确失败/未提交 | 可重新确认后新建 Attempt | 修改参数或重试 |
| 外部任务 `UNKNOWN` | 只查询原任务，不重提 | 查看原任务、联系供应商、人工取消/结束 |
| 进程重启且步骤已落盘 | 恢复已知步骤；未知步骤标记 `unknown` | 选择继续/取消/重新确认 |
| 用户取消 | 停止本次执行并保留已完成产物 | 从已完成步骤继续或新建 Run |

### 12.9 Agent 质量评估

建议黄金场景不少于 20 个，覆盖：

- 单步读/写/生成；
- 参数缺失/错误/能力不支持；
- 计划修改/拒绝/重新规划；
- 多步骤依赖与上下文延续；
- 中断/重启/外部 `UNKNOWN`；
- 权限不足/预算超限/跨项目隔离；
- 模型切换/默认模型失效；
- 用户补充要求（steer）和队列；
- 产物文件、哈希、画布回填、重开恢复。

每次改动至少报告：任务成功率、工具错误率、平均人工干预、平均 token/费用、超时/重试、恢复成功率、回归失败场景。模型或 Skill 变化必须做盲评/消融，不凭主观“感觉更聪明”合并。

---

## 13. UI/UX 目标设计

### 13.1 设计方向

- **工作台式而非营销页**：首屏直接进入创作/继续创作，不做大面积宣传 Hero。
- **安静的深色/浅色工作台**：高信息密度、明确层级、克制色彩；主色用于行动和选中，不用于大面积装饰。
- **任务导向**：用户始终知道当前项目、当前对象、当前任务、下一步和费用/风险。
- **桌面与 Web 分工**：桌面强调本地目录、本地模型目录、原生文件选择、离线；Web 强调项目/团队/共享/云端任务。
- **可访问性**：键盘、焦点、ARIA、减少动态、缩放、125% DPI、窄窗、错误/空/载入/禁用/取消/恢复状态都要设计。

### 13.2 桌面页面布局

#### 首页

```text
左侧：首页 / 项目 / 素材 / 任务 / 最近项目 / 用户与设置
主区：
  顶部：继续上次任务（如有）
  主输入区：想创作什么？+ 项目选择 + 附件 + 模型 + 发送
  中部：最近任务/项目（真实数据）
  下部：示例项目/快速开始（合成、只读或可复制）
```

要求：不虚构历史；没有项目时明确“选择项目文件夹”或“打开示例”；模型不可用时给出配置/合成模式入口；发送按钮只在有项目、模型和内容时可用。

#### 项目空间

```text
顶部：项目名 / 当前画布 / 任务状态 / 搜索 / 导出
左侧：画布、镜头/文档（按阶段开放）
主区：画布/节点或文档
右侧：Agent（对话 | 计划 | 审批 | 任务）
底部/抽屉：素材、生成历史、版本、任务详情
```

#### 任务中心

```text
筛选：全部 / 进行中 / 等待审批 / 等待外部 / 失败 / 未知 / 已完成
列表：任务、项目、当前步骤、模型、耗时、费用、状态、下一步
详情：计划步骤、工具调用、审批、外部 taskId、产物、日志（脱敏）
```

#### 设置/帮助

```text
外观
画布与素材
模型（本机连接/模型/默认项/健康/预算）
任务与数据（任务记录、存储位置、清理/导出）
帮助（快速入门、Agent、生成、任务恢复、错误）
关于（版本、上游来源、MIT/第三方许可证）
```

### 13.3 Web 页面布局（V2.0 规划方向，独立交付按 V2.2）

- 顶部固定工作区/组织切换、全局搜索、任务中心、通知和用户菜单；
- 左侧按工作区：首页、项目、素材、模板、团队、设置；
- 项目内支持画布、文档、任务、成员/评论（按阶段）；
- 不显示桌面专属的本地目录、原生文件对话框、本地 DPAPI 凭据管理；
- 对离线/同步状态明确标注，不假装本地文件已同步。

### 13.4 视觉与交互规范

- 使用现有 Vue、Pinia、主题变量、Element Plus/TDesign/Tabler icons，不新增 UI 框架；
- 卡片圆角不超过 8px；页面 section 用全宽/无框布局，不用卡片套卡片；
- 图标按钮配 tooltip/aria-label；二进制设置用 toggle/checkbox；模式用 segmented control/tabs；颜色用 swatch；
- 错误不只用颜色表达，配文字、原因和下一步；
- 固定格式元素使用稳定尺寸/响应式约束，避免文本撑开布局；
- 不使用负 letter-spacing，不用随 viewport 任意缩放字体；
- 主题、语言、字号、圆角、减少动态等偏好不被功能页面偷偷覆盖。

### 13.5 关键状态设计

每个核心页面至少覆盖：

```text
首次/空
加载中
成功
部分成功
失败/可重试
等待用户审批
等待外部任务
未知状态
取消/暂停
目录失效/权限不足
离线/无模型
升级/旧格式兼容
```

### 13.6 视觉验收

- 开发机和干净机分别记录；
- 固定窗口尺寸、DPI、主题、语言、fontScale、WebView2 版本；
- 覆盖首页、项目列表、画布、对话、任务中心、模型、设置、错误/空态；
- 检查中文/英文/长文本、键盘 Tab/Enter/Esc、125% DPI、窄窗、深浅主题、减少动态；
- 最新修复必须由安装包实机验证，不以源码/编译结果代替。

---

## 14. 多端和服务端架构

### 14.1 架构原则

1. **先模块化单体与最小持久化，后按证据拆服务**：桌面、独立 server、团队 server 共用领域包；V2.0 只做单进程内的最小 Run/Step/Approval 持久化与存储端口，不提前拆 Worker、微服务，也不引入 Kafka、Kubernetes。
2. **领域契约先于 UI/服务端并行**：Project/Asset/Run/Step/Approval/ModelRef/Usage 先冻结 schema 和事件，再并行 UI/服务端。
3. **SQL 存元数据，对象存储存媒体**：不把大媒体/画布 BLOB 塞数据库；项目画布仍可用 JSON 文档，但需 manifest/index/版本。
4. **本地兼容是护城河**：桌面端可继续使用本地目录、本地模型目录和 SQLite；云端通过 storage adapter 扩展，不强迫老用户迁移。
5. **租户隔离贯穿查询/写入/事件/任务/文件**：不能只在 UI 隐藏菜单或只在 JSON 接口做校验。
6. **凭据与执行边界分离**：Renderer/普通用户拿不到明文 Key；服务端用 KMS/密钥库；任务执行按租户/权限/预算校验。
7. **失败可恢复优先**：任务状态持久化，外部副作用有幂等键，未知状态不自动重试。

### 14.2 建议服务/模块

```text
Client (Desktop / Web)
  -> API/BFF（认证、会话、项目、任务、模型目录、事件）
      -> Identity/Organization/Project
      -> Asset/Artifact/Storage
      -> Model Gateway（目录/路由/凭据/用量/预算）
      -> Agent Orchestrator
      -> Task Scheduler + Worker
      -> Event/Notification/Audit
      -> Billing/Usage（后阶段）
```

**V2.2+ 目标形态**可以是 API 应用 + Worker 进程；**V2.0 不实施 Worker**，只冻结 Run/Step/Approval 最小契约和可替换的存储/执行端口：

- API 进程负责认证、项目、模型目录、任务 API、事件流；
- Worker 负责长任务、媒体轮询、Agent Step、恢复、清理；
- 两者共享数据库和对象存储，不共享进程内 Map；
- 任务队列先用数据库租约/状态表（SQLite 单实例或 MySQL 多实例），当吞吐/延迟成为真实瓶颈再引入 Redis/专用队列。

### 14.3 数据模型

#### 关系数据库（SQLite/MySQL）

下表是 V2.2+ Web/团队服务端的目标领域模型，不代表 V2.0 全部建表。V2.0 只实现当前产品需要的 Project/Run/Step/Approval/Artifact 最小持久化与兼容边界，组织/成员/统一计费等保留为契约方向和 V2.2 实施范围。

目标表/聚合：

- `User`、`Organization`、`Membership`、`Role/Permission`；
- `Project`、`ProjectMember`、`ProjectSetting`、`ProjectStorage`；
- `Asset`、`Artifact`、`AssetVersion`、`ArtifactReference`；
- `Run`、`Step`、`Attempt`、`Approval`、`Event`、`ArtifactLink`；
- `ModelConnection`、`ModelRoute`、`DefaultModel`、`UsageLedger`；
- `AuditLog`、`Notification`、`Invitation`（后阶段）。

#### 对象/文件存储

- 项目文档：Canvas JSON、Markdown、文档、清单；
- 媒体：图片、视频、音频、缩略图、临时下载；
- 任务证据：日志摘要、脱敏诊断、失败快照（按租户/项目保留策略）；
- 大文件使用对象存储/签名 URL；本地使用文件系统；数据库只保存 key、hash、mime、size、版本和引用。

### 14.4 项目格式与迁移

- 保留 V1 目录结构兼容层：`画布*.json`、`assets/`、`.agent/sessions/` 等仍可打开；
- 新格式增加 `project.json`/manifest、稳定 `projectId`、schemaVersion、owner、storageKey、asset index；
- 迁移必须显式、可备份、可回滚；迁移前禁止新写入并等待运行任务结束；
- 旧项目无法自动判断归属时，不自动扫描整个磁盘；由用户明确选择/登记；
- 不在迁移中静默删除旧文件、会话或媒体。

### 14.5 身份、权限与多租户

现有 `packages/multiTenant` 可以复用：

- SQLite/MySQL + Drizzle 数据层；
- 管理员/普通用户账号、密码哈希、会话、设置 revision；
- 模型路由、钱包、计费账本、模型网关基础；
- 现有管理/用户 Web 包。

需要补齐：

- `Organization/Tenant`（组织租户）；
- `Membership`（用户-组织-角色）；
- `ProjectGrant`（项目级查看/编辑/生成/管理）；
- 资源级权限：项目、资产、模型连接、任务、审批、审计；
- 租户/组织设置与用户设置分域；
- SSO/SAML/OIDC、SCIM、域名/邀请、审计导出（企业阶段）；
- 私有化部署配置与许可/升级机制。

> 2026-12-22 用户体系决策补充（见第 27 章）：以上“需要补齐”清单是 V2.2+ Web/团队服务端的组织身份与多租户目标，不在 V2.0 实施。V2.0 的用户体系是**软件使用授权**：一个用户只属于一个租户，一个租户允许拥有多个用户账号，第一版不开放自主注册、由管理员创建账号，不引入多级 RBAC；每个账号最多激活两台设备（按账号独立计算，不按租户）；必须联网登录并定期向中央授权服务验证，验证失败进入受限状态（允许只读浏览本地作品，不允许修改、生成、渲染或 Agent 执行），不提供未经批准的离线授权宽限期；授权采用固定到期日、由管理员手动延期；V2.0 不实现账号级本地项目和素材隔离。中央授权服务是独立于用户客户端的轻量服务进程，可与其他 eVideo 后端服务共用 eVideo 控制的服务器资源（第一版单实例，Express/Zod/Drizzle/SQLite，opaque Token，Refresh Token 服务端哈希存储，客户端凭据用 DPAPI 或等效安全存储），不与 `packages/multiTenant/*` 的钱包结算、模型网关和创作主机混用；软件使用授权与 R2 真实模型付费调用授权完全独立。

### 14.6 任务调度与恢复

- Run/Step 先写数据库意图，再执行外部调用；
- Worker 通过租约领取任务，定期心跳；租约过期由其他 Worker 接管只读查询/安全重试；
- 外部提交前保存幂等键；提交后若响应丢失，状态置 `unknown`，只按原 taskId 查询；
- 取消是状态转换 + 信号，不把“取消请求发出”当已取消；
- 事件通过 SSE/WebSocket 推送给授权客户端；断开连接不影响后台任务；
- 任务完成后写 Artifact/Usage/审计，失败保留证据和可恢复信息。

### 14.7 模型网关与凭据

- 本地：V2 Catalog SQLite + DPAPI + ACL；继续保留静态适配器白名单；
- 服务端：模型目录/路由/凭据引用在 SQL，密文由 KMS/主密钥加密；Worker 只在执行时解密；
- 普通用户 DTO 不返回供应商源码、平台密钥、上游成本；
- 路由解析冻结执行快照（connection/model/remoteModel/protocol/adapter/version/price），历史任务不随改绑漂移；
- 模型失败、取消、未知分别处理；不自动把未知任务重新提交到另一模型。

### 14.8 安全与隐私

- 本机：回环绑定、Origin/Referer、随机会话凭据、禁止代理/重定向、路径边界、DPAPI/ACL；
- 服务端：TLS、短期会话、CSRF/Origin、RBAC、租户行级隔离、对象存储签名 URL、密钥轮换、审计；
- 插件/自定义 Skill：默认不允许任意代码；需要时使用进程/容器/账户隔离、能力白名单、资源限额、签名/审核；
- 素材/模型调用：默认不把项目素材发到外部；真实 Provider 调用必须明确模型、端点、数据范围和费用授权；
- 日志：脱敏，不记录 API Key、Authorization Header、DPAPI 密文、完整私有正文。

### 14.9 部署路线

| 阶段 | 部署 | 数据库/存储 | 说明 |
| --- | --- | --- | --- |
| V2.0 | Windows 桌面本地为主；同步冻结 Web/Server 部署与 API 边界 | 本地文件 + SQLite + DPAPI；Run/Step/Approval 最小持久化 | 桌面独立交付；服务端/独立 Web 不作为 V2.0 发布门禁，但基础条件必须设计清楚 |
| V2.1 | Windows 桌面专业工作流深化 | 沿用 V2.0 存储与契约 | 不要求服务端全面上线，可验证 API/CLI 边界 |
| V2.2 | 单实例团队服务器与 Web 商业化 | MySQL 8 或 SQLite（开发/小团队）+ 本地/对象存储 | 按真实设计伙伴需求实施组织/项目/权限/共享/审计 |
| V2.3+ | 私有化/多实例、Worker、规模部署 | MySQL 8 + S3 兼容对象存储 + 独立 Worker | 只有真实并发与采购需求出现后实施租约、队列、备份、迁移、监控 |
| 后续 | 公有云 SaaS、移动端 | 托管 MySQL/对象存储/KMS/队列 | 按使用数据逐步推进，不预设为近期交付 |

不预设 Redis、Kafka、Kubernetes、微服务；只有测量到数据库队列/单进程瓶颈后再引入。

---

## 15. B 端和 C 端产品规划

### 15.1 C 端用户画像与场景

| 用户 | 典型场景 | 核心诉求 | eVideo 能力 |
| --- | --- | --- | --- |
| 个人创作者 | 一个创意变成短视频/漫剧片段 | 低门槛、能快速看到结果、成本可控 | 桌面本地、示例模板、Agent 引导、按需模型、任务预算 |
| 视频创作者/自媒体 | 选题、脚本、素材、多个版本 | 内容复用、批量变体、风格一致 | 项目记忆、素材库、Skill、生成历史、批量任务 |
| AI 内容爱好者 | 探索模型、风格和工具 | 多模型、可玩性、社区/模板 | 模型目录、模板、Skill、工作流（受控） |
| 专业视频创作者 | 多镜头、角色一致性、版本比较 | 精确控制、可追溯、可局部重做 | 画布、主体/版本、镜头任务、审阅/采用、导出 |

### 15.2 B 端用户画像与场景

| 用户 | 典型场景 | 核心诉求 | eVideo 能力 |
| --- | --- | --- | --- |
| 内容制作团队 | 短剧/漫剧/短视频项目分工 | 项目共享、版本、角色/素材一致、审批 | 团队项目、共享资产、角色/版本、任务/审批、审计 |
| 广告营销公司 | 多客户、多平台、多版本广告 | 品牌一致性、批量变体、预算、客户审核 | 品牌/项目隔离、模板、批量工作流、用量/预算、导出 |
| 企业品牌部门 | 内部内容生产与审核 | 数据安全、权限、采购/部署、审计 | 私有化/混合部署、SSO、RBAC、审计、模型白名单 |
| MCN/内容机构 | 多账号、多创作者、批量产出 | 成员/配额、素材复用、产能统计 | 团队空间、成员配额、模板、任务看板、用量分析 |
| 专业影视团队 | 分镜、预演、镜头制作 | 专业控制、版本/镜头管理、与后期工具衔接 | 画布/导演台、镜头版本、项目导出/后期交换（按阶段） |

### 15.3 共用能力与差异化能力

| 能力 | C 端 | B 端 | 结论 |
| --- | --- | --- | --- |
| 项目、画布、素材、生成、任务 | 共用 | 共用 | 只做一套领域模型，避免两套产品 |
| Agent/Plan/Skill/工作流 | 共用 | 共用 | B 端增加策略/预算/审批配置 |
| 本地模型目录/DPAPI | 桌面共用 | 私有化可有独立模型配置 | 凭据 Host 接口分实现 |
| 模板与示例 | C 端强调低门槛 | B 端强调品牌/行业模板 | 共用模板格式，按权限发布 |
| 组织/成员/权限 | 不强制 | 必需 | 放在服务端/团队阶段 |
| 共享资产/品牌库 | 可选 | 核心 | 先项目共享，再组织资产库 |
| 预算/用量/审计 | 个人费用提示 | 必需 | 本地只显示估算；服务端做用量台账 |
| SSO/SCIM/私有化 | 不需要 | 企业阶段 | 不进入 V2.0 首包 |
| 社区/模板市场 | 可促进增长 | 可选内部模板库 | 先策展/内置，后开放市场 |

### 15.4 分阶段商业化建议

1. **V2.0**：先验证桌面版 Creative Agent 核心创作体验的价值、留存和付费意愿；采用 BYOK/用户自配模型 + 可选自有额度，不先建设完整支付/套餐系统。
2. **V2.1**：以专业 Skill Workbench、短剧/电商垂直工作流验证专业用户与模板价值，不先开放无审核市场。
3. **V2.2**：面向设计伙伴验证团队版，提供团队项目、共享资产、成员权限和用量统计；企业私有化/审计/SSO 按真实合同需求分阶段实施，可先人工开票/合同，不急于在线订阅。
4. **V2.2+**：在稳定模板格式、作者治理和授权规则成熟后，再探索付费模板/专业服务，不提前承诺生态分成。

---

## 16. 新手引导和文档体系

### 16.1 首次使用路径

```text
首次启动
  -> 解释 eVideo 本地优先、文件位置、模型和费用边界
  -> 选择本地项目目录或打开示例
  -> 选择“先体验示例/合成模式”或“配置模型”
  -> 创建/打开项目
  -> 展示 Agent 计划与下一步
  -> 完成第一个可查看产物（不强制真实付费调用）
  -> 提示如何继续、导出、重开、恢复和查看任务
```

### 16.2 产品内帮助主题

| 主题 | 内容 |
| --- | --- |
| 快速入门 | 第一次打开、选择目录、示例、项目、保存/重开 |
| 模型配置 | Connection/Model/默认项/能力/凭据/费用/测试连接 |
| Agent 使用 | 计划、审批、队列/引导、停止、任务恢复、项目记忆 |
| 图片/视频生成 | 参数、参考、模型能力、生成历史、失败/未知、采用版本 |
| 项目管理 | 新建/打开/导出 ZIP、显示名、从列表移除不删文件、目录失效 |
| 任务与恢复 | 任务中心、外部 taskId、`UNKNOWN`、取消/重试/恢复 |
| 数据与隐私 | 本地文件、模型外发、日志、凭据、清理/卸载保留 |
| 常见错误 | 无模型、无凭据、ACL/DPAPI、目录不存在、预算不足、Provider 失败 |

### 16.3 示例项目和模板

- 示例项目必须是合成、可公开、无第三方版权风险的短项目；
- 示例默认可只读预览；复制到用户目录才创建项目；
- 示例不写入最近项目，不伪装为用户生成结果；
- 模板包含：项目说明、输入要求、步骤/工作流、示例素材、预期输出、费用提示；
- 模板复制遇到同名/非空目录不覆盖，取消不留下伪项目。

### 16.4 文档与版本

- 用户文档与产品版本绑定，发布时生成“本版本新增/变更/已知限制”；
- 文档中的命令、路径、截图、UI 名称必须来自当前构建，不复制旧版本截图冒充新版本；
- 开发文档只保留架构、验证、发布和 ADR；历史审计报告保留但不反复重写；
- 每个错误提示提供“原因 + 可执行下一步 + 帮助链接”，避免只有错误码。

---

## 17. 垂直领域内容与 Skill 生态规划

### 17.1 垂直优先级

| 优先级 | 领域 | 理由 | 首个交付 |
| --- | --- | --- | --- |
| P0 | 短剧/漫剧 | 与 V1 剧本、分镜、角色/场景、镜头工作流最接近；已有 workflow Skill 基础 | 短剧黄金场景模板 + 角色/场景资产 + 分镜/镜头任务 + 审核/采用 |
| P0 | 电商/营销短视频 | 需求明确、可衡量（转化/规格/品牌一致性）、模板复用强 | 商品图 -> 卖点脚本 -> 多规格分镜 -> 视频/图片变体 -> 审核 |
| P1 | 品牌宣传/企业内容 | 与团队/B 端能力衔接，适合品牌资产和审批 | 品牌包、审核流、共享模板 |
| P1 | 知识科普/自媒体 | 个人创作者高频，适合字幕/配音/图文视频 | 选题 -> 脚本 -> 素材 -> 配音/字幕 -> 成片素材 |
| P2 | 影视短片/专业后期 | 专业需求高，需更强时间线/导演台/外部工具衔接 | 在 V2.2 后按合作客户验证 |

### 17.2 垂直包格式

一个可发布垂直包至少包含：

```text
manifest（名称、版本、作者、许可证、兼容版本、权限）
workflow（输入、步骤、依赖、审批点、预算、输出）
skills（方法/提示词/规则/参考资料）
templates（项目/画布/文档模板）
examples（合成示例与预期结果）
evals（黄金任务、检查项、评分标准）
changelog / support / rollback
```

### 17.3 生态治理

- V2 初期只允许内置/审核过的 Skill 和模板，不开放任意远程代码；
- 每个 Skill 有作者、版本、许可证、允许工具、输入输出、评估结果和撤销机制；
- Skill 不能扩大用户授权、绕过审批、读取未授权项目或自动产生费用；
- 外部 Skill 必须经过来源、许可证、安全、依赖、维护状态和数据外发审查；
- 先建立内部“模板库/技能库”，当供给、质量和用户需求稳定后再考虑公开市场；
- 商业分发前单独确认第三方素材/模板/Skill 的许可和版权。

---

## 18. 版本迭代路线图

### 18.1 版本策略

- `V1.0.x`：稳定维护，只修阻断、安全、数据兼容和发布对账问题；
- `V2.0.x`：**Foundation + Creative Agent 核心体验 + 必要 UI/UX 与首次引导 + 真实验证闭环 + 用户体系（U1–U5）**；同步冻结 Web/Server/B/C 战略与最小跨端契约；
- `V2.1.x`：**Professional Skill Workbench、垂直领域模板与创作工作流深化**；
- `V2.2.x`：**Web/Server 商业化、企业组织和协作能力，按真实需求实施**；
- `V2.3+`：**移动端、多实例、Worker、规模化部署**，按真实使用数据与商业需求决定。

版本号不要求每个季度递增；每个版本必须有可独立验收的用户价值，不以“代码写完”作为发布理由。

### 18.2 阶段 0：V1.0.x 稳定维护

| 项目 | 内容 |
| --- | --- |
| 阶段目标 | 让 V1 发布物可追溯、可安装、可回退，停止在维护期引入 V2 功能 |
| 核心交付 | 对齐 `v1.0.0` 标签/当前 HEAD/安装包；完成第二台 Windows 机器验收；确定最新 ACL 修复包是否作为 V1.0.1；修复阻断/安全问题；保留 `codex/local-alpha-a` 退路 |
| 依赖条件 | 干净的 Windows 10/11 x64 测试机；已核物料；负责人批准真实调用预算（如需） |
| 技术风险 | 当前最新包未实机安装；标签与分支不一致；Windows ACL/DPAPI/WebView2 环境差异 |
| 业务风险 | 用户安装的包与文档不一致；发布说明被误读为全量通过；旧包继续流转 |
| 验收标准 | 安装包 SHA/版本/build hash 一致；开发机与第二台机器分别记录；安装/启动/模型配置/图片/视频/重开/卸载/重装按批准范围通过；未验项明确 |
| 可否独立发布 | 可以，作为维护版本独立发布 |
| 与其他阶段关系 | 不阻塞 V2 设计，但 V2 编码前必须确认 V1 稳定基线和回退 |

### 18.3 阶段 1：V2.0 Foundation + Creative Agent 核心体验

| 项目 | 内容 |
| --- | --- |
| 阶段目标 | 在保持 V1 兼容和现有技术资产的前提下，把最小 Foundation 直接转化为用户可用的 Creative Agent 创作体验，完成一次真实桌面端创作闭环 |
| 核心交付 | **Foundation**：最小共享 contracts（Project/Asset/Artifact/Run/Step/Approval/ModelRef/Usage）、Model Catalog 正式包与宿主接口、Agent Run/Step/Approval 最小持久化；**Creative Agent**：意图澄清、结构计划、工具选择/执行、权限/审批、进度/中间产物、失败/取消/重启恢复、未知状态；**产品体验**：核心首页/工作区/Agent/任务中心 UI、首次使用与模型配置引导；**验证**：`verification/evideo-verify`、Feature Map、至少一个真实桌面黄金场景；**战略**：Desktop/Web 定位、B/C 场景、API/服务端/Web 部署边界同步冻结；**用户体系（2026-12-22 追加，V2.0 主线）**：U1 架构调查（已完成）、U2 中央授权服务、U3 Desktop 登录与授权接入、U4 Local Server 全面授权保护、U5 端到端验收（见第 27 章） |
| 依赖条件 | 修订方案获批；V1.0.0 基线与回退确认；`verification/` 授权边界写入 DOC-03；最小领域契约评审；Windows 隔离验证环境；不依赖完整 Web、企业 RBAC 或 Worker；用户体系（U2–U5）依赖负责人批准进入 U2，并以 U2→U3→U4→U5 为顺序 |
| 技术风险 | 契约范围膨胀挤占 Agent 核心开发；持久化状态机设计不当导致返工；V1 项目兼容受损；审批绑定不完整；重启恢复与外部 `UNKNOWN` 边界遗漏；验证工具与上游测试规则冲突 |
| 业务风险 | Foundation 工作挤占核心产品体验导致 V2.0 变成纯基础设施；首次引导与模型配置仍门槛过高；审批/预算过重；品牌清理误删许可证；Web/B 端规划过度拖慢桌面首交 |
| 验收标准 | 至少一个完整真实桌面黄金场景在隔离数据目录走通：启动 -> 首次引导/打开项目 -> 输入创作意图 -> 计划审阅/修改/批准 -> Agent 调工具 -> 查看中间产物 -> 完成任务 -> 重启恢复/未知只读查询 -> 查看产物与证据；审批绕过被系统拒绝；V1 项目可打开；完整证据包含截图、脱敏日志、状态、文件产物与清理报告；用户体系以 U5 通过为完整交付条件（正常登录、两台设备上限、第三台设备拒绝、设备撤销、用户禁用、租户禁用、授权到期、手动延期、断网受限状态、只读浏览、API 绕过与 R2 授权独立性） |
| 可否独立发布 | 可以，作为 Windows 桌面 V2.0 内测/预览版独立发布；不把完整 Web、组织/RBAC、协作平台作为发布门禁 |
| 与其他阶段关系 | 为 V2.1 专业 Skill/垂直模板和 V2.2 Web/Server 商业化提供冻结后的共享契约与任务能力；**Creative Agent 核心体验在 V2.0 交付，不得整体后移到 V2.1**；**用户体系（U1–U5）属于 V2.0 主线，不得作为可选项或延期事项**；用户体系完成后再继续合成 Agent 创作闭环完善和真实作品质量验收 |

### 18.4 阶段 2：V2.1 Professional Skill Workbench & Vertical Workflows

| 项目 | 内容 |
| --- | --- |
| 阶段目标 | 在 V2.0 已可用的 Creative Agent、任务与审批体验之上，深化专业 Skill、垂直模板和创作工作流 |
| 核心交付 | Professional Skill Workbench（版本/适用条件/工具边界/评估/撤销）；短剧/漫剧与电商营销垂直工作流深化；模板/版本/局部重做/工作流复用；专业知识检索与上下文成本优化；扩展 Agent Eval 基线 |
| 依赖条件 | V2.0 共享契约、Run/Step/Tool/Approval 与真实应用验证闭环；真实用户场景；真实模型评估预算获批 |
| 技术风险 | Skill 过多/上下文膨胀；模型质量波动；模板破坏已完成步骤；媒体外部任务恢复复杂；跨模板契约漂移 |
| 业务风险 | 模板脱离真实需求；专业创作者觉得控制不够；真实调用成本失控；过早开放市场 |
| 验收标准 | 至少在短剧/电商等真实场景完成任务成功率、工具错误、人工干预、成本与恢复基线；Skill 变更通过评估；模板可回滚；V2.0 契约保持兼容 |
| 可否独立发布 | 可以，作为 Windows 桌面 V2.1 版本独立发布 |
| 与其他阶段关系 | 依赖 V2.0；是专业能力深化，不承担 V2.0 遗漏的 Agent 核心交互或最小任务持久化 |

### 18.5 阶段 3：V2.2 Web/Server 商业化、企业组织与协作

| 项目 | 内容 |
| --- | --- |
| 阶段目标 | 将 V2.0 已冻结的 Web/Server/B 端战略与共享对象转化为可商业化部署的 Web、团队服务端和组织协作能力，按真实客户需求决定交付深度 |
| 核心交付 | 独立 Web；企业组织身份与组织/成员/权限（V2.2 范围，区别于 V2.0 已交付的软件使用授权 U2–U5，见第 27 章）；团队项目与共享资产；服务端 Model Catalog/凭据/预算/用量；任务 API/Worker（仅在有真实需求时）；组织审计、企业部署/私有化按设计伙伴需求实施 |
| 依赖条件 | V2.0/V2.1 领域与 API 契约；真实设计伙伴或付费反馈；MySQL 8、对象存储、密钥管理和部署/备份方案验证；租户隔离与权限测试 |
| 技术风险 | 多实例任务幂等/租约；文件与数据库一致性；租户越权；桌面/Web 数据模型漂移；Worker 与队列复杂度 |
| 业务风险 | 团队/企业需求不清晰；运维支持成本；云端费用不可控；销售周期导致过度定制 |
| 验收标准 | 单实例服务端可部署；项目/资产/任务/租户隔离可验证；Web 与桌面按共享契约打开同一项目格式；权限/审计/用量可追溯；实际启用的协作能力通过目标环境验收 |
| 可否独立发布 | 可以，作为团队内测/设计伙伴/商业化版本独立发布 |
| 与其他阶段关系 | 依赖 V2.0/V2.1；可按需把 B 端组织/RBAC、团队协作、SSO/私有化分阶段纳入 V2.2，不反向强制 V2.0 提前建设；V2.0 的软件使用授权（账号、租户、设备上限、联网验证）已在 U2–U5 交付，V2.2 的认证指完整 Web/团队服务端的企业组织身份，不重复实现同一范围 |

### 18.6 阶段 4：V2.3+ 移动端、多实例、Worker 与规模化部署

| 项目 | 内容 |
| --- | --- |
| 阶段目标 | 在 Web/服务端/资产管理模型稳定、使用数据证明瓶颈后，扩展移动端、多实例、独立 Worker 和混合/规模化部署 |
| 核心交付 | 移动端查看/审批/轻操作（不建移动专用后端）；多实例租约/队列/Worker；混合部署与同步冲突策略；更大规模备份/监控/成本治理 |
| 依赖条件 | V2.2 稳定 API/权限/存储；真实并发、移动或云端需求数据；安全与运维评审 |
| 技术风险 | 分布式任务幂等、离线冲突、媒体同步、移动发布、多实例数据一致性 |
| 业务风险 | 过早投入分散桌面/Agent 重点；运维/云成本失控；用户需求不足 |
| 验收标准 | 明确能力边界；任务不重复/不丢失；冲突可解释；核心桌面创作不依赖移动端或多实例 |
| 可否独立发布 | 条件发布，不阻塞 V2.0/V2.1/V2.2；按真实需求拆分 |
| 与其他阶段关系 | 最晚阶段；不在 V2.0 预设 Worker、多实例或移动专用后端 |

### 18.7 并行方案与依赖图

```text
V1.0.x 稳定/回退
        │
        ▼
最小共享契约（Project/Asset/Run/Step/Approval/ModelRef/Usage）
  + Model Catalog 正式包/宿主接口
        ├─────────────────┬───────────────────┐
        ▼                 ▼                   ▼
 V2.0 Creative Agent  V2.0 核心 UI/引导   V2.0 evideo-verify/Feature Map
（意图/计划/工具/权限） （首页/计划/任务/产物） （真实桌面/重启/证据）
        └─────────────────┴───────────────────┘
                        │
                        ▼
         V2.0 完整黄金场景 + Web/Server/B/C 战略冻结
                        │
                        ├──────────────────────────┐
                        ▼                          ▼
       V2.1 Professional Skill/垂直模板     V2.2 独立 Web/服务端/组织协作
                        │                    （按真实需求分阶段）
                        └──────────────┬───────────┘
                                       ▼
                        V2.3+ 移动端/多实例/Worker/规模化
```

并行规则：

- 最小契约冻结前，Agent、UI、服务端只做调研/原型，不写跨端接口；
- 契约冻结后，Creative Agent/任务、核心 UI/首次引导、`evideo-verify` 可以并行，不能等 Foundation 全部完成后再开始用户体验；
- Web/Server 战略、API 边界和独立部署条件在 V2.0 同步产出，但完整 Web/认证/Worker/组织功能不阻塞 V2.0 桌面交付；
- ARC-02/03/04/05 是批准的最小架构工作，其余 ARC 工作不得机械地列为 V2.0 前置条件；
- 每个并行工作包有独立负责人、独立 worktree、独立证据，不能共享同一文件写入。

---

## 19. 风险和成本分析

### 19.1 主要风险矩阵

| 风险 | 等级 | 触发/表现 | 影响 | 缓解 |
| --- | --- | --- | --- | --- |
| Agent 任务不可恢复/重复提交 | 高 | 进程退出、外部响应丢失、`UNKNOWN` | 数据重复、费用、用户不信任 | 持久 Run/Step、幂等键、未知只查询、人工确认 |
| 工具越权/审批形同虚设 | 高 | UI 审批模式未进执行层；模型忽略提示 | 未经批准生成/删除/外发 | Tool Gateway 强制风险策略、审批绑定参数/预算、审计 |
| 项目/素材数据损坏 | 高 | 并发写、迁移、覆盖、跨项目误操作 | 用户作品丢失 | 原子写、版本/CAS、备份/回滚、禁止静默删除 |
| 多租户隔离缺陷 | 高 | 云端/团队阶段查询/文件/任务越权 | 严重安全/合规事件 | 租户/项目权限贯穿查询、对象存储签名、隔离测试 |
| 模型/供应商 API 漂移 | 中高 | 能力/价格/协议变化，静默换模型 | 生成失败、成本失控 | 模型目录能力快照、显式路由、版本化适配、回退与告警 |
| 品牌/许可证/商标问题 | 中高 | 清理不彻底或误删版权；上游商标 | 商业发布阻断/法律风险 | 三类标识分开、许可证保留、SBOM、法务/商标检索 |
| 安装包/版本不可追溯 | 高 | 标签/分支/安装包不一致 | 无法复现验收、旧包误发 | 发布单一入口、构建收据、标签/摘要/版本对账、旧包作废 |
| 范围膨胀/过度治理 | 中高 | 同时做 Agent/Web/B 端/生态 | 延期、返工、团队疲劳 | 本文阶段门禁、每阶段一张主方案、先证明再扩展 |
| 真实模型成本失控 | 中高 | 重试、多 Agent、批量生成 | 费用不可控 | 预算/次数/超时/停止条件、默认合成测试、人工点击 |
| Windows 环境差异 | 中 | WebView2/DPI/字体/ACL/DPAPI | 安装/UI/模型配置失败 | 锁定工具链、干净机验收、环境记录、回退 |
| 第三方插件/动态 Provider 安全 | 高 | 任意代码/网络/文件访问 | 安全与合规风险 | V2 不开放任意执行；沙盒/签名/权限/审核后再说 |

### 19.2 成本估算

以下为**人周/人月粗估**，不是工期承诺；假设 1 名熟悉现有 Vue/Bun/Electron 的全栈工程师，设计/软测/产品按需投入，沿用锁定依赖和现有测试物料，不含真实模型费用、云资源、法务/商标费用和等待外部机器的时间。

| 工作流 | 范围 | 粗估 |
| --- | --- | --- |
| V1.0.x 稳定 | 发布对账、第二台机器验收、阻断修复 | 2-4 人周（不含等待机器/外部审批） |
| V2.0 Foundation + Creative Agent 核心体验 + 必要产品体验 | 最小共享契约、Model Catalog 包边界、Run/Step/Approval 最小持久化、意图/计划/工具/审批/进度/恢复、核心 UI、首次引导、至少一个真实桌面黄金场景、`evideo-verify`/Feature Map、Web/Server/B/C 战略与 API 边界 | 20-32 人周（约 5-8 人月；含产品内引导/帮助与验证基础，不含真实模型费用、法务/云资源） |
| V2.1 Professional Skill Workbench & 垂直工作流 | Skill Registry/评估、短剧/电商等垂直模板、工作流深化、模板/局部重做/版本 | 8-14 人周 |
| V2.2 Web/Server 商业化与协作 | 独立 Web、组织/项目/权限、团队共享、服务端模型/凭据/预算/用量、基础审计；Worker 与私有化按真实需求分批 | 16-26 人周；企业 SSO/私有化等另按设计伙伴需求评估 |
| V2.3+ 移动端/多实例/Worker/规模化 | 移动端轻操作、多实例租约/队列/Worker、混合部署与运维 | 条件估算，不在当前承诺范围 |

**建议的 V2.0 控制原则**：Foundation、Creative Agent 核心体验、核心 UI/引导和验证必须作为一个可独立验收的交付闭环，但不能把所有 ARC 工作包都设为前置条件。Web/Server/B/C 战略与 API 边界在 V2.0 同步冻结；完整 Web、企业组织/RBAC、团队协作、Worker 和多实例不得挤占 V2.0 核心体验的交付资源。上表仍是粗估，不是工期承诺。

### 19.3 模型与云资源成本控制

- 默认 CI/开发测试使用合成/回环，不调用真实模型；
- 真实模型调用按“环境 + 用例 + 模型 + 次数 + 超时 + 最大费用 + 停止条件”授权；
- Agent 每 Run/Step 有 token/次数/费用上限；超限先提示/停止，不自动重试；
- 图片/视频/音频按供应商任务 ID 幂等，未知不重提；
- 云端对象存储按项目/租户保留策略，媒体不重复上传；缓存/缩略图有大小和生命周期；
- 先用单实例/数据库队列验证，只有瓶颈数据出现才引入 Redis/Kafka/多实例。

### 19.4 停止/继续门禁

出现以下情况应暂停当前阶段而不是继续加功能：

- V1 稳定基线/回退或第二台机器验收未完成，无法确认数据/安装风险；
- 领域契约未通过评审就并行开发多端；
- 黄金场景无法证明任务成功、恢复或审批强制；
- 真实模型/云费用无预算和停止条件；
- 品牌/许可证/第三方声明未通过商业发布审查；
- 关键数据迁移没有备份、回滚或兼容验证。

---

## 20. 项目负责人决策清单

以下只列出需要负责人真正决定的事项。建议已给出，但最终由负责人确认。

### D1. V1.0.0 基线如何收口？

**问题**：当前 `v1.0.0` 标签、`V1.0.0.0_dev` HEAD、12 月 10 日冻结包和 12 月 11 日 ACL 修复包不一致。

**推荐**：不移动现有 `v1.0.0` 标签；完成第二台机器验收后，从当前 HEAD 切一个可追溯的 `V1.0.1` 维护版本/标签（或明确的 V1.0.0 修复发布流程），并明确旧安装包作废。V2 开发从确认后的 V1 基线和回退分支开始。

**理由**：移动已发布标签会破坏可复现性；旧包继续流转会导致安装/ACL 问题无法对账。

### D2. V2.0 首批市场选 C 端桌面，还是企业优先？

**推荐**：C 端/小团队桌面优先，首批聚焦短剧/漫剧和电商营销视频；企业版在 V2.2 服务端和真实设计伙伴之后立项。

**理由**：当前最强资产是 Windows 本地工作台、项目/画布、模型目录和真实媒体链路；企业需要的组织/权限/审计/私有化尚无完整实现，先做企业会迫使团队在基础设施未稳时堆管理功能。

### D3. Agent 采用什么形态？

**推荐**：单主 Agent + 持久化任务引擎 + 专业 Skill + 按需子 Agent；不采用“多 Agent 共同写同一项目”的默认方案。

**理由**：当前工具/任务契约尚未完全统一，多 Agent 会放大写冲突和成本；单主 Agent + Verifier 可先建立成功率、恢复和评估基线。

### D4. V2.0 是否同时交付完整 Web、企业组织和团队协作？

**推荐**：V2.0 以 Windows 桌面独立交付为主，但必须同步完成 Desktop/Web 定位、B/C 端核心场景、Project/Asset/Run/Approval 等共享对象、API 与服务端部署边界和 Web 独立部署基础条件的设计与最小契约；完整 Web 发布、企业组织/RBAC、团队协作、Worker 和多实例按 V2.2 以后真实需求实施。

**理由**：V2.0 需要为 Web/Server 留出正确接口，不能等 V2.2 才开始考虑；同时若在 V2.0 强行完成桌面、完整 Web、团队与企业，会挤占 Creative Agent 核心体验并造成验收失控。

### D5. 品牌清理是否同时改技术标识？

**推荐**：V2.0 只清理用户可见品牌、安装器元数据、默认身份和普通文案；`@toonflow/*` 包名、`TOONFLOW_*` 环境变量、`toonflowCanvas`/`toonflowAgent` 文件标记、项目键等保留兼容，另立迁移 ADR 后逐步改。

**理由**：MIT 允许修改，但技术标识变更会影响旧项目、设置、插件和安装身份；先改兼容层风险更低，且不能删除许可证/版权。

### D6. 商业模式先做 BYOK/本地免费，还是先建订阅/积分？

**推荐**：先做“本地 BYOK + 可选托管额度/团队试用”的验证，不先建完整在线支付/套餐/复杂计费；企业先人工合同/开票。

**理由**：V2 尚未证明用户愿意为什么付费；先验证任务价值、留存和团队协作需求，再投入计费系统。

### D7. 企业部署先做公有云 SaaS，还是私有化？

**推荐**：架构同时支持公有云和私有化，但首批设计伙伴优先私有化/单实例团队部署；公有云 SaaS 在 V2.2 后按使用数据扩展。

**理由**：内容团队/企业对素材和模型凭据敏感，私有化更容易获得真实部署反馈；同时保留公有云所需的领域/租户抽象，避免以后重写。

### D8. Skill/模板生态是否开放？

**推荐**：V2.1/V2.2+ 先做内置/审核制模板和 Skill；不开放任意远程代码或未审核市场。公开市场只在版本、签名、权限、评估、撤销和作者治理成熟后开启。

**理由**：Skill 能带来生态价值，但也能越权、泄露素材或引入供应链风险；eVideo 当前没有足够沙盒和治理能力。

### D9. 真实模型评估预算如何设？

**推荐**：设置独立、可追踪的评估预算，默认只在合成/回环测试通过后，对少量黄金场景进行人工触发的真实模型调用；每轮记录调用次数、模型、token/费用、超时和停止条件，不允许循环/自动重试补证据。

**理由**：真实调用是必要的生产证据，但不能成为日常回归的默认路径；预算和停止条件必须由负责人控制。

### D10. 商业发布前是否进行商标/法务/SBOM 审查？

**推荐**：是，作为商业分发门禁，不因“源码已经换成 eVideo”而跳过。审查范围包括上游 MIT/第三方许可、FFmpeg/运行时/字体/素材、Logo/产品名/商标和安装包声明。

**理由**：品牌独立化是产品工程，不是删除文字；许可证和商标风险会影响商业发布。

### 20.11 本轮已冻结的实施边界

- V2.0 必须交付 Foundation + Creative Agent 核心体验 + 必要产品体验升级，Creative Agent 核心不得整体推迟到 V2.1。
- 保留 Bun workspace Monorepo、Desktop/Server/Web 应用边界、Pi SDK、媒体适配器、V1 项目格式与用户数据兼容性。
- 批准的最小架构范围仅为：实际需要的共享 contracts、Model Catalog 正式包/exports/宿主接口、Run/Step/Approval 最小持久化、真实应用验证工具。
- 不提前实施微服务、多 Worker/分布式调度、完整 Agent Core 重写、全仓 66 处 Web/Server 导入迁移、全量 Desktop 入口拆分、企业 RBAC/团队协作平台。
- DOC-01 至 DOC-05 按第 22 章的收紧边界批准，DOC-06 暂缓；批准不等于本轮动手，本轮不执行任何 DOC/ARC 工作包。
- `verification/` 优先放当前仓库根目录，不另建治理仓；测试禁令适用范围与 `verification/` 边界必须在 DOC-03 中明确批准后才能实现。
- 历史验收证据、失败报告、许可证、第三方声明、上游必要文档不删除、不移动、不重命名。

### 20.12 尚需负责人确认的事项

| 事项 | 当前建议 | 为什么仍需确认 |
| --- | --- | --- |
| V2.0 首个黄金场景 | 优先“短剧/漫剧单镜头或单片段”创作：输入短剧本 -> 计划 -> 资产/分镜 -> 模拟/受控图片视频任务 -> 采用 -> 重启恢复 | 需要确认首个场景边界与验收素材，避免范围扩散 |
| `verification/` 的上位授权文本 | 在 DOC-03 中明确 `toonflow/AGENTS.md` 仅约束产品目录，`verification/` 是负责人显式调用的独立验收区，禁止自动触发、真实用户数据和外发 | 当前 `toonflow/AGENTS.md` 自述适用于整个仓库并禁止测试类文件，未获明确例外前不能落地 |
| V1.0.0 基线与修复包收口 | 保持 `v1.0.0` 标签不动；完成第二台机器验收后确定 V1.0.1 或旧包作废规则 | 关系已核对但最终发布门禁和旧包处置仍需负责人决定 |
| V2.0 核心 UI 必做清单 | 首页/项目、Agent 计划/审批/进度、任务中心、中间产物、首次引导作为 V2.0 门禁；完整时间线、全套页面视觉翻新后移 | 防止“必要升级”膨胀为全面重做 |
| 真实模型验收预算 | 默认合成/模拟模型；真实模型仅在黄金场景通过后，按模型、次数、超时、费用上限和停止条件单独批准 | 当前未授权真实模型调用 |
| B 端组织/协作范围 | V2.2 依据 2–3 个真实设计伙伴确定组织、RBAC、共享资产、审计、私有化优先级 | 尚无真实客户需求证据，不能提前建完整平台 |

---

## 21. 下一阶段建议执行顺序

### 21.1 本轮：定向修订与边界冻结（已完成）

1. 只更新本主规划，保留两份审计报告原样；
2. 明确 V2.0 = Foundation + Creative Agent 核心体验 + 必要时产品体验升级；
3. 冻结 DOC-01 至 DOC-05、ARC 最小集和 `verification/` 落点边界；
4. 不执行任何 DOC/ARC 工作包，不改源码、配置、数据库、安装包或锁文件；
5. 以 `EVIDEO_V2_STRATEGY_REVISED_PENDING_OWNER_APPROVAL` 状态等待负责人审阅。

### 21.2 获批后的前置工作：基线与授权

1. 由负责人确认 V1 基线收口和旧包作废规则；第二台机器验收按批准范围执行。
2. 执行 DOC-01–DOC-05：入口、按类别补状态、精简 `AGENTS.md`、最小取代索引、必要链接/状态检查；不执行 DOC-06。
3. 在 DOC-03 中写入 `verification/` 的显式授权边界，确认其不被产品构建/安装包引用，默认使用合成数据、模拟模型和隔离目录。
4. 不因启动 V2.0 而修改或覆盖 V1.0.0 稳定发布基线；所有新验证在独立隔离环境进行。

### 21.3 V2.0 并行实施工作流

| 工作流 | 内容 | 依赖与边界 |
| --- | --- | --- |
| A. 契约与 Model Catalog | 最小 contracts（ARC-02）；Model Catalog 正式包/exports/宿主端口（ARC-03） | 先冻结最小字段/状态/事件；不迁移全仓 66 处导入，不改 V1 数据格式，不重新品牌命名既有包 |
| B. Creative Agent 与持久化 | 意图澄清、结构化计划、工具选择/执行、Tool Gateway 风险/审批、Run/Step/Approval 最小持久化、失败/取消/重启恢复/未知状态、任务中心 API（ARC-04） | 复用 Pi SDK 与媒体 checkpoint；不重写 Agent Core，不做 Worker/多 Agent 默认模式 |
| C. 核心产品体验 | 首页/项目、Agent 对话/计划/审批/步骤、任务状态/中间产物、任务中心、模型/预算反馈、首次使用与模型配置引导 | 与 A 契约并行，不等 Foundation 全部完成；只做 V2.0 核心界面，不做完整时间线/全站视觉重做 |
| D. Web/Server/B/C 战略与 API 边界 | Desktop/Web 定位差异、B/C 场景、共享对象、API 契约、服务端部署和 Web 独立部署基础条件 | 仅设计/契约/接口边界，不交付完整 Web、企业 RBAC、协作平台或 Worker |
| E. `evideo-verify` 与黄金场景 | 真实桌面启动、隔离数据目录、UI 操作、Agent 工具调用、状态/产物、重启恢复、截图/日志/报告；Feature Map | 在根 `verification/` 实现；默认合成数据/模拟模型；随 A–C 同步推进，不等全部开发结束 |

### 21.4 V2.0 验收门禁

V2.0 不能只以“编译通过/Foundation 完成”验收，必须同时满足：

1. 至少一个真实桌面黄金场景完成：首次/项目进入 -> 创作意图 -> 计划审阅/修改/批准 -> 受控工具执行 -> 中间产物 -> 完成/采用 -> 重启恢复或未知只读处理；
2. 工具权限/审批由系统强制执行，审批绑定 runId/stepId/工具/参数/预算/过期时间；UI 模式不是装饰；
3. Run/Step/Approval 与产物状态可查看、可追踪；进程重启后已知步骤可恢复，`UNKNOWN` 外部任务不自动重提；
4. 首页、项目工作区、Agent 计划/审批/任务状态、中间产物、任务中心和首次引导形成可用体验；
5. V1 项目格式和用户数据兼容，稳定发布基线不受影响；
6. `verification/` 保存完整证据：动作、截图、脱敏日志、状态/只读数据检查、产物、哈希、重启与清理结果；
7. Desktop/Web 定位、B/C 场景、共享对象、API/服务端边界和 Web 独立部署基础条件通过负责人评审；
8. 默认只用合成数据和模拟模型；任何真实模型调用另有批准、额度、次数、超时和停止条件。
9. 用户体系（U2–U5）通过端到端验收（U5）：正常登录、每账号两台设备上限与第三台设备拒绝、设备撤销、用户禁用、租户禁用、授权到期、手动延期、断网受限状态、只读浏览、API 绕过和 R2 授权独立性全部验证通过；只有 U5 通过，才能将用户体系标记为完整交付（2026-12-22 负责人确认，见第 27 章）。

### 21.5 通过后进入 V2.1

只有 V2.0 门禁通过后，才进入 V2.1 Professional Skill Workbench、垂直模板和创作工作流深化。V2.1 不再补做 V2.0 已要求的 Creative Agent 核心交互、最小任务持久化或首次引导。V2.2 的完整 Web/企业组织/协作仅按真实设计伙伴需求启动，不在 V2.0 期间抢占资源。

---

## 22. AI 友好型文档治理补充审计

本节补充 2026-12-16 的只读文档治理审计，详细清单、逐文档状态、引用和建议见 [eVideo AI 友好型文档治理审计](eVideoDocumentationGovernanceAudit.md)。

### 22.1 当前事实

- 在生成本轮两份审计报告之前，目标 Markdown 共 199 份（198 份已跟踪 + 当时未跟踪主规划 1 份），约 3.29 MB；根目录 4 份、`docs/` 75 份、`toonflow/` 120 份。上述两份审计报告现已作为本轮交付存在，本轮不重跑全量盘点。`[源码事实]`
- `docs/` 75 份中，26 份在前 20 行没有明确状态字段，且已有状态词并不统一。`[文档事实]`
- `toonflow/AGENTS.md` 为 22,250 字节、238 行；多租户任务按规则还会同时要求读取 `multiTenantContext.md`（53,664 字节）与 `multiTenant.md`（44,102 字节），合计约 120 KB 的强制读取面。`[源码事实]`
- `.agent/apiRouterRoutes.md` 和 `apiRouterMap.md` 是 2026-11-05 快照，写 216 个自动 API；当前 `router.ts` 有 223 条挂载、222 个 route 源文件。`[源码事实]`
- 全仓相对 Markdown 链接审计发现 6 个仓库内失效链接，全部位于运行时 `canvas` Skill 的 `../script/references/...`；是否由安装后的另一个 Skill 动态补齐待确认。`[源码事实]` `[待确认]`
- 现有 5 个 `SKILL.md` 全部是产品运行时资源，当前没有项目级 Codex 研发 Skill；`workflow/SKILL.md` 92.7 KB、1,406 行，`v118workflow` 与其知识域重叠但可能承担旧兼容场景。`[源码事实]` `[待确认]`
- 根 README 混排 V1.0.0、0.1.0–0.1.11 历史候选和开发机交付；`ARCHITECTURE_AND_SECURITY.md` 实际描述旧 Local A，`windowsInstallerBeta.md` 仍以 0.1.11 为主。`[文档事实]`

### 22.2 治理判断

问题不在简单“文档数量多”，而在七类内容没有被路由分开：当前入口、长期约束、架构知识、操作手册、产品知识、历史归档、可执行 Skill/CLI。运行时 Skill 参考资料和上游 20 语言 README 属于产品/许可资产，不能按内部治理文档清理。

建议采用七层知识模型和统一生命周期：

- 状态：`active / proposed / superseded / historical / archived / deprecated`；
- 每份方案/报告至少写“阶段、适用版本/commit、证据类型、被谁取代、是否允许据此实施”；
- 强制优先级：根授权 > `toonflow` 产品规则 > 任务专项规则 > 当前决策记录；历史报告默认无规则效力；
- V2.0 前只做入口、状态和路由治理；物理搬迁、合并大报告可在 V2.1 进行。

### 22.3 `AGENTS.md` 与知识入口

- 根 `AGENTS.md` 当前 9 行，边界清楚，应保留；DOC-03 仅允许补充 `verification/` 的短授权入口（若负责人批准该边界），不把根规则扩写成长手册；
- `toonflow/AGENTS.md` 目标压缩到约 120–150 行，只保留产品目录边界、文件/安全约束、任务路由、验证要求和交付标准；
- ACT 方法论、长篇风格示例、多租户交接、路由快照和覆盖快照改为按需参考；
- `multiTenantContext.md` 从强制默认阅读降为背景/交接快照；`multiTenant.md` 只保留稳定约束；
- 不把历史任务说明永久写进入口，不用临时验收状态污染长期规则。

### 22.4 Skill 与 CLI 建设建议

Codex 当前可确认的 Skill 形式是“文件夹 + `SKILL.md`（`name`/`description`）+ 可选 `scripts/`、`references/`、`assets/`”，推荐渐进披露；研发 Skill 与产品运行时 Skill 必须分开。目标 Codex 的项目级自动发现位置需在目标版本实测后固化，不能先写死。

建议初期以 CLI 为主、Skill 为辅：

| 能力 | 首选载体 | 原因 | V2.0 前 |
| --- | --- | --- | --- |
| 文档链接/状态/过期快照检查 | `evideo-verify docs` | 确定性、可 CI、无需 AI 判断 | 建议 |
| 路由/边界/Feature Map 检查 | `evideo-verify` | 避免手工快照漂移 | 建议 |
| 真实桌面启动/隔离目录/截图/清理 | `evideo-verify` | 编译不能替代真实应用证据 | 必须 |
| `agent-engineering` | Skill + 合成测试 CLI | 工具调用/状态机/评估是核心风险 | 必须 |
| `regression-testing` | 以 CLI 为主，Skill 只路由 | 重复执行需要稳定命令与证据格式 | 必须 |
| `product-discovery`、`frontend-ux`、`architecture-review` | 轻量 Skill | 需要判断和跨任务口径 | 建议 |
| `model-integration`、`release-engineering` | Skill + 脚本 | 安全/物料/平台规则复杂 | 建议 |
| `documentation` | 检查 CLI + 可选小 Skill | 状态/链接优先自动化 | 可选 |

不为凑数量创建 8 个 Skill；产品运行时 Skill 不放入研发 Skill 体系；来源不明的外部 Skill 不安装、不复制，先核对许可证、依赖和安全边界。

### 22.5 治理优先级与成本

下表是负责人本次审阅意见下的**批准边界**，不是本轮执行记录；本轮仍不修改任何 DOC 工作包。

| 工作包 | 批准状态 | 批准的最小边界 | 成本/优先级 | V2.0 必须 |
| --- | --- | --- | --- | --- |
| DOC-01 当前入口与历史索引 | **批准（后续实施）** | 更新根 README 的当前入口和历史索引；保留历史链接，不删除历史正文 | P0 / S | 是 |
| DOC-02 文档状态补全 | **批准（按类别，不全量）** | 按“当前入口、活跃计划、历史/取代报告、上游/运行时 Skill”类别补状态；优先处理当前入口和冲突文档，不机械覆盖全部 199 份 Markdown | P0 / S–M | 是 |
| DOC-03 `AGENTS.md` 瘦身与路由 | **批准（后续实施）** | 精简 `toonflow/AGENTS.md`；保留安全、数据、凭据、发布硬约束；处理路由快照；在 `toonflow/AGENTS.md` 中明确其产品源码适用范围，并在根 `AGENTS.md` 增加 `verification/` 的短授权边界 | P0 / M | 是 |
| DOC-04 最小索引和取代关系 | **批准（最小范围）** | 为 Model Catalog、V1 修复和验收报告建立主题索引与 `superseded by` 关系；不做大规模物理归档 | P0 / S | 是 |
| DOC-05 必要链接/状态检查 CLI | **批准（缩小范围）** | 仅实现当前入口/关键文档的 Markdown 链接、状态字段和过期引用检查；不扩展成全站文档平台或 Skill | P1 / S | 建议在 V2.0 验证基础中完成 |
| DOC-06 大范围归档搬迁 | **暂缓，移出 V2.0 必须范围** | 不移动、删除、重命名现有历史文档；V2.0 只做入口、状态与索引 | P2 / M | 否 |

禁止删除历史验收证据、失败报告、许可证、第三方声明和上游必要文档。DOC-02 的“按类别”不意味着遗漏：当前入口、计划/报告冲突和会被 Agent 误读的文档必须处理；纯上游包说明、多语言 README 和运行时知识只在所属主题需要时补状态。

---

## 23. 代码仓库结构补充审计

本节补充 2026-12-16 的只读仓库结构审计，完整事实、依赖证据、目标结构和迁移表见 [eVideo 代码仓库结构与技术架构审计](eVideoRepositoryArchitectureAudit.md)。

### 23.1 当前事实

- `toonflow/` 共 2,531 个跟踪文件；`packages/` 下 52 个 workspace 包，`apps/` 另有 desktop、server、web、mobile、updateServer 5 个应用包。`[源码事实]`
- 52 个 `packages` 包有 44 条声明式内部依赖边，DFS 未发现环；未发现 `packages -> apps` 源码反向导入。`[源码事实]`
- 应用直接通过深层相对路径访问 `packages` 源码共 55 处：Web 20、Desktop 18、Server 14、Desktop 构建脚本 3。`[源码事实]`
- Web 源码有 66 行导入 `@toonflow/server/*`，说明 Server 实际承担了共享契约角色。`[源码事实]`
- `packages/modelCatalog` 没有 `package.json`/exports；桌面通过 `globalThis[Symbol.for("evideo.localModelCatalogHost")]` 注入 Store，Server 调用 getter。`[源码事实]`
- Agent 活跃会话/运行、提问、画布回调主要存于进程内 `Map`；工作区 `.agent/sessions/*.jsonl` 可重开对话，但进程退出不自动恢复运行中的 Agent 请求。`[源码事实]`
- 媒体任务已有 `mediaTasks/workspace<hash>/task<uuid>.json`、checkpoint、幂等和状态枚举，是 V2 任务中心可复用的最好基础。`[源码事实]`
- `packages/multiTenant/*` 已提供用户/管理员/会话、钱包账本、模型路由、来源映射和模型网关基础；还没有组织、团队、RBAC、资产协作权限的完整领域。`[源码事实]`
- `toonflow/package.json` 无 `test` 脚本，`toonflow/tests/` 被根 `.gitignore` 忽略，`toonflow/AGENTS.md` 又禁止在产品源码中新增测试模块；当前缺少可复现测试入口。`[源码事实]`
- 根 `apps/`、`services/`、`scripts/`、`tests/` 是旧 Local Alpha；`packages/nodes/trumanMap` 占 1,216 个跟踪文件，产品范围需单独确认。`[Git 事实]` `[源码事实]`

### 23.2 架构判断

当前不是需要全量重写，而是“实现能力领先于共享契约和验证基础”：

1. 保留 Bun workspace Monorepo 和 `desktop/server/web` 三应用边界；
2. 不设微服务、不立即拆独立 Agent 服务；
3. 新增最小 `contracts/domain`，承载 Project/Asset/Artifact/Run/Step/Approval/ModelRef/Usage 和浏览器安全 DTO；
4. 把 `packages/modelCatalog` 改为正式包和 `ModelCatalogPort`，桌面保留 DPAPI/ACL 适配器，云端使用可替换 Secret/DB 适配器；
5. 统一主对话 Agent、singleAgent、媒体任务的 Run/Step/Approval 语义，不重写 Pi SDK 和媒体适配器；
6. Web 以 contracts + capability adapter 取代直接导入 Server 和桌面条件分支；
7. 验证工具优先放仓库根目录 `verification/`；先在 DOC-03 中明确其独立验收授权边界，再实现真实应用验证，不另建治理仓。

V2.0 只批准最小化执行 ARC-02（共享 contracts）、ARC-03（Model Catalog 正式包/exports/宿主接口）、ARC-04（Run/Step/Approval 最小持久化）、ARC-05（`verification/` 真实应用验证工具）。ARC-06 的全仓导入迁移、ARC-07 的全量 Desktop 拆分、ARC-08 的 Worker/多实例、ARC-09 的组织/RBAC 和后续目录整理不得作为 V2.0 前置条件。

### 23.3 保留、重组、重构与不调整

| 分类 | 对象 | 结论 |
| --- | --- | --- |
| 保留 | Bun workspace；`apps/desktop`、`server`、`web`；`file`、`ffmpeg`、`i18n`、`providers`、`nodes`、`tools`、`mcp`、`multiTenant/*` | 继续复用，按 exports 管理边界 |
| 重组（V2.0 批准最小） | `packages/modelCatalog` | 正式包、exports 与宿主接口；保留 DPAPI/ACL |
| 重构（V2.0 批准最小） | Agent/singleAgent Run 语义、`media/tasks.ts` 必要边界 | 保留 SDK/checkpoint，增加最小 Run/Step/Approval 持久化接口；不做全量重写 |
| 后移（不作为 V2.0 前置） | Web 现有 Server 导入/桌面分支、`desktop/src/index.ts`、Worker/多实例 | V2.0 只让新路径使用 contracts；全量迁移、Desktop 拆分和 Worker 后移 |
| 暂不新增 | `packages/agent-core`、独立 Worker、微服务 | 等第二个消费方或多实例真实需求出现 |
| 不调整 | 根旧 Alpha、上游多语言 README、许可证、V1 项目格式、`bun.lock`、上游包名 | 保留证据和兼容，不擅自清理 |

### 23.4 多端与云端支撑结论

| 目标 | 当前基础 | 判断 | 必要改造 |
| --- | --- | --- | --- |
| 独立 Web | Vue SPA + API | 可复用 | 抽 contracts、隔离 desktop 能力 |
| 服务端部署 | `createApp()` + multiTenant SQLite/MySQL | 可保留 | Model Catalog/Secret/文件存储端口化 |
| 多用户 | 账号/会话/钱包/模型路由 | 部分可用 | 补项目/任务/资产归属 |
| 组织与企业租户 | 仅 admin/user | 未具备 | org/team/RBAC/配额/审计 |
| 团队协作 | 工作区与插件基础 | 未具备完整协作 | 服务端锁、共享资产、评论/审阅 |
| 云端 Agent | Pi SDK + 工具链 | 需补状态 | 持久 Run、队列/Worker 接口 |
| 移动端 | 上游 mobile/OHOS | 非当前发布 | 等 Web/服务端稳定后复用 contracts |

### 23.5 架构优先级与成本

下表是批准状态，不是本轮执行记录。ARC-01 不再单列为架构前置，其目录边界内容并入 DOC-01 和本主规划的当前入口说明。

| 工作包 | 批准状态 | 批准边界/后续安排 | 优先级/成本 | V2.0 前置 |
| --- | --- | --- | --- | --- |
| ARC-01 当前目录边界 | **并入 DOC-01** | 通过当前入口/历史索引明确旧 Alpha 与 `toonflow/` 边界，不进行目录搬迁 | P0 / S | 随 DOC-01，不单列 ARC |
| ARC-02 最小 contracts/domain | **批准（最小范围）** | 只创建 V2.0 实际需要的 Project/Asset/Artifact/Run/Step/Approval/ModelRef/Usage 与浏览器安全 DTO；不为全仓建抽象 | P0 / M | 是 |
| ARC-03 Model Catalog 包化 | **批准（最小范围）** | 正式 package manifest/exports、纯逻辑与宿主接口；保留 DPAPI/ACL；不借机改品牌包名 | P0 / M | 是 |
| ARC-04 Run/Step/Approval 最小持久化 | **批准（最小范围）** | 复用 Pi SDK、会话 JSONL 和媒体 checkpoint；覆盖状态、进度、中间产物、恢复/取消/未知；不重写 Agent 或媒体适配器 | P0 / L | 是 |
| ARC-05 真实应用验证工具 | **批准（根目录方案）** | 在 `verification/` 优先落地 `evideo-verify` 与 Feature Map；DOC-03 先明确授权边界；支持真实桌面、隔离目录、UI、Agent 工具、产物、重启恢复和报告 | P0 / M | 是 |
| ARC-06 Web 去 Server 内部依赖 | **仅批准 V2.0 新路径使用 contracts；全量迁移不批准** | 新 V2 接口不新增 `@toonflow/server` 依赖；现有 66 处迁移后移 | P1 / M | 否（V2.0 不做全仓迁移） |
| ARC-07 Desktop 组合根拆分 | **不提前实施** | 不因 V2.0 对 633 行入口做全量拆分；只做新功能所需的最小边界 | P1 / M | 否 |
| ARC-08 Worker/多实例/分布式调度 | **不提前实施** | V2.0 只保留端口方向；Worker/租约/队列在 V2.2+ 真实需求后实施 | P1 / L | 否 |
| ARC-09 组织/团队/RBAC | **不提前实施** | V2.0 只定义共享归属字段和战略；企业组织/协作按 V2.2 真实设计伙伴需求实施 | P1 / L | 否 |
| ARC-10 上游目录/物理归档 | **暂缓** | 与 DOC-06 一样移出 V2.0；不移动、删除、重命名上游/历史文档 | P2 / M | 否 |

---

## 24. 文档与结构治理的下一阶段顺序

第一阶段的只读盘点与第二阶段的边界冻结已经完成。本轮只修订主规划，不实施任何 DOC 或 ARC 工作包。获批后的顺序如下：

1. **先执行 DOC-01、DOC-03 和 `verification/` 授权说明**：更新根 README 当前入口与历史索引；精简 `toonflow/AGENTS.md` 并保留安全、数据、凭据、发布硬约束；明确 `verification/` 是负责人显式调用的独立验收区，不是产品源码或测试绕过。
2. **执行 DOC-02、DOC-04、DOC-05**：按类别补状态，不做机械全量覆盖；建立最小主题索引/取代关系；仅建设必要链接/状态检查，不扩展成文档平台。
3. **并行推进 ARC-02、ARC-03**：最小共享 contracts 与 Model Catalog 正式包/宿主接口；同时冻结 Web/Server/B/C 战略、API 与部署边界。
4. **并行推进 ARC-04 与 Creative Agent/核心 UI**：Run/Step/Approval 最小持久化、意图/计划/工具/审批/进度/中间产物/恢复/未知状态和任务中心界面同步实施，避免 Foundation 与用户体验脱节。
5. **从第一天嵌入 ARC-05**：在根 `verification/` 建设 `evideo-verify`、Feature Map 和真实桌面黄金场景证据，不等开发完成后补验证。
6. **V2.0 门禁通过后再进入 V2.1**：专业 Skill Workbench、垂直模板、工作流深化；V2.2 的完整 Web/企业组织/协作和 V2.2+ 的 Worker/多实例按真实需求推进。

**本任务边界**：只修改本主规划；不修改两份审计报告、应用源码、配置、数据库、模型凭据、安装程序、既有业务文档、目录结构或 lockfile；不移动/删除/重命名历史文档；不安装依赖、不构建、不执行真实模型调用；不把工作包“已批准范围”误解为本轮已执行，也不据此自动开始开发。

---

## 25. V2.0 定向修订冻结清单

本章汇总本次负责人审阅意见下的最终边界，作为后续实施工作单和验收评审的直接入口；若前文章节与本章冲突，以本章和对应批准状态表为准。

### 25.1 V2.0 最小交付范围

**V2.0 = Foundation + Creative Agent 核心体验 + 必要的产品体验升级。**

| 必须交付 | 最小边界 | 不属于 V2.0 首交 |
| --- | --- | --- |
| 共享领域契约 | Project、Asset/Artifact、Run/Step/Attempt/Approval、ModelRef、Usage 及 API DTO；只覆盖 V2.0 实际需要 | 全仓抽象、完整组织/团队/云同步数据模型 |
| 任务与审批基础 | Agent Run/Step/Approval 最小持久化；状态机、进度、中间产物、失败/取消/重启恢复、未知状态；复用已有媒体 checkpoint | 多 Worker、分布式调度、多实例租约 |
| Model Catalog 边界 | 正式 package/exports、纯逻辑与宿主接口；保留桌面 DPAPI/ACL 与现有适配器 | 品牌改名、全量 Provider 重写、服务端计费平台 |
| Creative Agent 核心 | 意图理解、计划生成/审阅、工具选择与执行、参数/风险/权限校验、人工审批、执行反馈 | 默认多 Agent 协作、开放动态工具/Provider |
| 核心产品体验 | 首页/项目、Agent 对话/计划/审批/步骤、任务状态与中间产物、任务中心、失败/恢复提示、首次使用与模型配置引导 | 完整时间线/成片、全站视觉重做、全部设置页面重构 |
| 真实应用验证 | 根 `verification/` 的 `evideo-verify`、Feature Map、隔离真实桌面启动、UI 驱动、状态/产物/重启证据 | 另建治理仓、默认真实模型调用、无边界 CI 自动执行 |
| Web/Server/B/C 战略 | Desktop/Web 定位差异、B/C 场景、共享对象、API/服务端边界和 Web 独立部署基础条件 | 完整 Web 发布、企业组织/RBAC、团队协作、SSO、商业计费 |
| 用户体系（V2.0 必须，2026-12-22 追加） | U2 中央授权服务：账号、租户、授权、设备数据模型，登录与验证 API，Token 生命周期、设备上限、管理员操作、服务端测试；U3 Desktop 登录与授权接入：登录流程、授权状态管理、凭据保护、设备激活、定期验证、受限状态及 UI；U4 Local Server 全面授权保护：HTTP API、Agent Tool、异步任务、媒体任务恢复、剪辑、插件入口、直接 HTTP 绕过，含 `pluginServer` 监听地址与访问保护检查；U5 端到端验收。口径：一个用户只属于一个租户、一个租户可有多个用户账号、第一版由管理员创建账号、每账号最多两台设备（按账号独立计算）、必须联网登录并定期验证、受限状态只读浏览本地作品、授权固定到期日由管理员手动延期、软件使用授权与 R2 模型付费授权独立 | 完整 SaaS 管理平台、企业 IAM/多级 RBAC/SSO、云端项目存储、多人协作、支付与自动续费、经销商授权、账号级本地数据隔离、未经批准的离线授权宽限期；不要求独立云服务器、独立数据库服务器、微服务集群或 Kubernetes |

### 25.2 首个 V2.0 黄金场景与验收标准

推荐首个黄金场景：**“短剧/漫剧单个可交付镜头片段”**。它是已有工作流、画布节点、图片/视频任务和恢复语义的最小交集，能验证 Creative Agent 核心而不扩张为完整成片系统。

```text
首次启动（空隔离数据目录）
  -> 首次引导：说明本地优先/模型/合成模式，选择合成示例项目
  -> 用户提出创作意图：基于示例短剧本生成一个可交付镜头片段
  -> Agent 澄清约束并输出结构化计划
  -> 用户查看、修改/拒绝其中一步，再批准剩余计划与预算/风险
  -> Agent 通过受控工具读取项目/画布、创建/更新文本与分镜节点、调用合成/回环媒体能力
  -> 中间产物可见；任务在 Run/Step/Task Center 中显示状态、工具、审批与来源
  -> 模拟等待审批或外部任务期间退出/重启应用
  -> 重启后恢复已知步骤和待审批/任务状态；未知外部任务只查询，不重复提交
  -> 完成后用户采用/查看产物、模型引用、任务记录与文件
  -> 重新打开项目确认产物保留，最终输出验证报告并清理隔离实例
```

**V2.0 黄金场景验收标准**

1. 默认只用合成脚本、合成/回环模型或媒体适配器和隔离数据目录，不读取真实用户项目、真实凭据，不外发素材。
2. 在真实 Windows 桌面程序中通过真实 UI/API/工具链完成，不以静态检查、单元 mock 或编译结果替代；建议连续 3 次独立隔离运行均通过作为门禁基线。
3. 用户能看到结构化计划和步骤依赖，可修改/拒绝/批准；计划与审批记录持久化。
4. 未经批准的高风险/有成本/不可逆工具调用被系统拒绝；批准绑定 `runId + stepId + toolName + 参数摘要 + 预算 + 过期时间`，参数变化后需重新确认。
5. 至少一个中间产物与最终产物可查看、可定位、包含来源/哈希/任务引用；完成后重开项目仍存在。
6. 重启后已知已落盘步骤恢复；待审批/等待外部状态可恢复展示；模拟 `UNKNOWN` 时只允许查询原任务，不自动重试或重复提交。
7. 证据报告同时包含动作、截图、脱敏日志、Run/Step/Approval 记录、任务状态/只读文件或 SQLite 检查、产物摘要、重启结果、清理结果和未验项。
8. 现有 V1 样例项目可正常打开，不发生非预期改写或数据丢失。
9. 真实模型调用不属于默认黄金场景通过条件；若批准真实调用，需单独记录模型、次数、超时、费用上限、停止条件和环境。

### 25.3 Foundation 与 Creative Agent 的依赖关系

- **最小 contracts 是共同语言**：Planner、Tool Gateway、Run Store、Task Center UI、`evideo-verify` 都依赖同一对象/状态/事件定义，先冻结最小集即可并行，不能等所有基础设施完工。
- **Model Catalog 包边界服务 Agent 执行**：Agent 和媒体任务需要稳定 `ModelRef`/执行快照/宿主接口，但不在 V2.0 改品牌包名或重写适配器。
- **Run/Step/Approval 持久化是 Creative Agent 的一部分，不是独立纯基础设施**：没有它就无法展示进度、审批、中断恢复和未知状态，因此必须在 V2.0 与 Agent 核心体验一起交付。
- **UI 不是最后包装层**：首页、计划、审批、步骤/中间产物和任务中心从第一条端到端链路开始验证，避免后端完成后才发现状态不可用。
- **验证贯穿实施**：`evideo-verify` 与 Feature Map 先覆盖高风险路径，再随每个里程碑增加黄金场景，不做“开发完成后补测试”。
- **不得机械前置全部 ARC**：ARC-06 的全仓迁移、ARC-07 的全量拆分、ARC-08 的 Worker、ARC-09 的组织/RBAC 不是 V2.0 前置。

### 25.4 Web/Server 与 B/C 端同步战略

| 维度 | Desktop | Web | 共享/差异 |
| --- | --- | --- | --- |
| 产品定位 | 本地优先、完整创作、本地目录/文件、本地 Model Catalog/DPAPI、离线与原生能力 | 团队/共享/云端工作区；浏览器创作、协作、跨设备与云端任务；V2.2 独立交付 | 共用 Project/Asset/Run/Approval 契约；Web 不依赖桌面 preload、本地目录或 DPAPI |
| C 端 | V2.0 首交入口；BYOK、低门槛、首次引导、示例、任务可见 | 后续浏览器轻创作/继续任务，与桌面共享项目格式 | 共用核心创作流程；桌面保留本地/离线优势 |
| B 端 | V2.0 只定义 owner/usage/audit 等共享语义与边界 | V2.2 起按真实设计伙伴需求建设组织、成员、权限、共享资产、预算、审计、私有化 | 不建第二套领域对象；不把个人用户隔离冒充企业多租户 |
| API/服务端 | 本地单进程 Express；数据目录和回环服务 | `createApp()` 与领域 API 同源；V2.2+ 认证、存储、Worker、部署与商业化 | V2.0 冻结 API/DTO 与部署边界；V2.2 才交付完整服务端功能 |
| Web 独立部署条件 | 不作为 V2.0 前提 | 浏览器安全 contracts、能力适配、Project/Asset/Run 存储边界、认证/租户 ID、服务端模型凭据与对象存储设计 | V2.0 同步设计和最小接口，不要求完成全部 66 处导入迁移或完整 Web 发布 |

V2.0 必须产出“Desktop/Web 产品定位与能力矩阵、B/C 核心场景、共享对象清单、API/服务端边界、Web 独立部署前置条件”的决策记录；这属于战略与契约冻结，不是完整 Web/企业/协作开发。

### 25.5 实施批准状态汇总

| 范围 | 状态 | 本轮是否执行 |
| --- | --- | --- |
| DOC-01、DOC-03、DOC-04、DOC-05 | 已批准边界，后续实施 | 否 |
| DOC-02 | 已批准按类别补状态，不机械覆盖全部 Markdown | 否 |
| DOC-06 大范围物理归档搬迁 | 暂缓，移出 V2.0 必须范围 | 否 |
| ARC-02、ARC-03、ARC-04、ARC-05 | 已批准最小范围，V2.0 必须 | 否 |
| ARC-01 | 并入 DOC-01，不单列前置 | 否 |
| ARC-06 全量 Web/Server 导入迁移 | 仅新 V2 路径使用 contracts；全量迁移不批准 | 否 |
| ARC-07、ARC-08、ARC-09、ARC-10 | 后移/暂缓，不作为 V2.0 前置 | 否 |
| 微服务、多 Worker、完整 Agent Core 重写、企业 RBAC/协作、移动专用后端 | 明确不提前实施 | 否 |

### 25.6 V1.0.0 稳定基线保护

- 不移动、不改写现有 `v1.0.0` 标签，不覆盖稳定分支发布记录；
- V2.0 开发与验证使用隔离分支/工作树、隔离数据目录和独立构建标识，不替换 V1 安装包或正式用户数据；
- V1 项目格式、文件标记、用户设置和数据库/模型目录兼容性必须保留；任何新格式迁移只可显式、可备份、可回退，禁止静默改写；
- 旧 Alpha 源码、`codex/local-alpha-a` 退路、上游许可证/第三方声明和历史验收证据保持原样；
- 本轮未执行安装、构建、数据库迁移、真实模型调用或任何破坏稳定版本的操作。

### 25.7 尚需负责人审阅决策

本轮最终状态为 `EVIDEO_V2_STRATEGY_REVISED_PENDING_OWNER_APPROVAL`。负责人需确认：

1. 第 10、18、21、25 章定义的 V2.0 范围、黄金场景和验收门禁；
2. `verification/` 的授权边界文本及 DOC-03 对 `toonflow/AGENTS.md` 适用范围的修订；
3. V2.0 核心 UI 必做清单与可后移项；
4. 首个黄金场景采用“短剧/漫剧单镜头片段”，以及默认合成/模拟模型策略；
5. V1.0.0 稳定基线收口、旧包作废规则和后续 V1.0.1 维护安排；
6. 后续进入实现阶段的工作包启动顺序；未获该批准前，不执行任何 DOC/ARC 或 V2.0 功能开发。

---

## 附录 A：本地审计证据索引

| 证据 | 路径 | 用途 |
| --- | --- | --- |
| 当前分支/HEAD/标签/工作区 | `git status --short --branch`、`git rev-parse HEAD`、`git rev-parse "v1.0.0^{commit}"` | 版本与工作区事实 |
| 产品基线 | `docs/TOONFLOW_WINDOWS_BASELINE.md` | 上游来源、排除项、Windows 基线 |
| V1 发行说明 | `docs/releases/v1.0.0-release-notes.md` | 版本、已知限制、验收范围 |
| V1 构建/冻结/机器验收 | `docs/releases/v1.0.0-build-report.md`、`v1.0.0-freeze-audit.md`、`v1.0.0-machine-acceptance.md` | 安装包摘要、开发机与待验边界 |
| 12 月 11 日修复与 D1/D2 | `docs/v1.0.0D1DesktopBuildReport.md`、`docs/v1.0.0SetupPackageBuildReport.md`、`docs/v1.0.0ModelCatalogAclFixBuildReport.md`、`docs/v1.0.0D2NewMachineAcceptanceGuide.md` | 最新修复包未运行/安装、第二台机器指南 |
| 真实 Chat 验收 | `docs/realChatAcceptance02Report.md`、`docs/realModelProjectChatEndToEndAudit.md` | 真实模型、工具调用、JSONL、恢复证据 |
| 产品流程审查 | `docs/productFlowAudit.md`、`docs/uiIterationPlan.md`、`docs/v1.0.0VisualConsistencyAudit.md` | 普通项目能力、导航/体验、视觉未验项 |
| Agent 代码 | `toonflow/apps/server/src/agent/runtime/index.ts`、`prompt.ts`、`sessions.ts`、`requests.ts`、`tools/index.ts` | 运行循环、工具、审批、上下文、恢复 |
| 媒体任务 | `toonflow/apps/server/src/utils/media/tasks.ts`、`generation.ts` | checkpoint、幂等、未知/恢复 |
| 桌面边界 | `toonflow/apps/desktop/src/index.ts`、`connection.ts`、`localGatewayPolicy.ts` | 本机网关、路由白名单、Host |
| 模型目录 | `toonflow/packages/modelCatalog/protocolRegistryA1.ts`、`catalogV2.ts`、`apps/desktop/src/modelCatalogBridge.ts` | 协议/适配器、DPAPI/ACL、能力边界 |
| UI 入口 | `toonflow/apps/web/src/components/studio/studioShell.vue`、`workbenchNav.vue`、`settings/index.vue`、`pages/home/index.vue` | Windows 工作台与设置可见性 |
| 审批 UI | `toonflow/apps/web/src/components/studio/draftComposer.vue`、`draftSession.ts` | 审批模式当前未进入请求/策略 |
| 品牌/许可 | `toonflow/packages/assets/productBrand.ts`、`toonflow/LICENSE`、`toonflow/electrobun.config.ts`、`apps/web/src/components/settings/panels/about/index.vue` | eVideo 品牌、MIT、许可复制 |
| 多租户基础 | `toonflow/.agent/multiTenantContext.md`、`packages/multiTenant/*`、`apps/server/src/utils/multiTenant/*` | 现有 SQL/auth/billing/gateway 基础及边界 |
| 上游规则 | `toonflow/AGENTS.md`、根 `AGENTS.md` | 工程约束、测试边界、授权边界 |

## 附录 B：外部公开资料清单

访问日期：2026-12-16。以下均为公开页面；未登录真实账号、未购买、未下载媒体。

| 来源 | URL | 类型 | 本文用途 |
| --- | --- | --- | --- |
| LibTV 首页 | https://www.libtv.com/ | 官方 | 版本、创作入口、Agent/Skill、3D-BOX、社区/学院、模型聚合 |
| LibTV 站点地图 | https://www.libtv.com/sitemap.xml | 官方 | 公开页面/社区内容结构 |
| 即梦教程中心 | https://jimeng.jianying.com/tutorials | 官方 | 教程目录、Agent/画布/CLI/团队/更新日志入口 |
| 即梦 Agent 指南 | https://jimeng.jianying.com/tutorials/agent-guide | 官方 | Agent、技能广场、自定义 Skill、长任务暂停、资产 |
| 即梦桌面手册 | https://jimeng.jianying.com/tutorials/desktop-manual | 官方 | 本地 Agent、本地素材、应用连接、权限/积分 |
| 即梦画布手册 | https://jimeng.jianying.com/tutorials/canvas-manual | 官方 | 画布、主体资产、时间线、3D 导演台、导出 |
| 即梦画布 CLI | https://jimeng.jianying.com/tutorials/canvas-cli | 官方 | CLI、任务 ID、等待/恢复、团队空间、预算 |
| 即梦短剧 CLI | https://jimeng.jianying.com/tutorials/drama-cli | 官方 | 剧本/资产/分镜/成片、Agent 批量生产、团队 |
| 即梦自定义技能工具集 | https://jimeng.jianying.com/tutorials/custom-skill-toolkit | 官方 | Skill 工具链、原子/复合 Skill、交付规范 |
| 即梦团队版 | https://jimeng.jianying.com/tutorials/team-plan | 官方 | 成员权限、团队资产、实时协作、用量/授权 |
| 即梦更新日志 | https://jimeng.jianying.com/tutorials/changelog | 官方 | 2026-12-03 桌面端、2026-11-20 导演台 Agent 等 |
| 即梦短剧多画布指南 | https://jimeng.jianying.com/tutorials/drama-studio/canvas-guide | 官方 | 多画布、同步块、全局搜索 |
| Runway 产品页 | https://runwayml.com/product | 官方 | Agent、Model Router、Workflows、Recipes、Characters、多模型 |
| Runway 首页 | https://runwayml.com/ | 官方 | 企业、MCP、插件、移动 App、产品结构 |
| Runway Aleph | https://runwayml.com/research/introducing-runway-aleph | 官方 | 视频编辑/变换能力 |
| OpenAI Sora 停服说明 | https://help.openai.com/en/articles/20001152-what-to-know-about-the-sora-discontinuation | 官方 | Sora 停服日期、导出/删除/退款边界 |
| OpenAI ChatGPT 概览 | https://chatgpt.com/overview/ | 官方 | 当前多模态创作/交付物描述 |
| OpenAI ChatGPT Agent 发布页 | https://openai.com/index/introducing-chatgpt-agent/ | 官方（页面标注已过时） | Agent 工具、许可、中断/接管、长任务交互原则 |
| Adobe Firefly 2026 新闻稿 | https://news.adobe.com/news/2026/11/adobe-firefly-expands | 官方 | Creative Agent、Plan Mode、Model Selector、Firefly Graph、视频时间线 |
| Adobe Firefly 2025 MAX 新闻稿 | https://news.adobe.com/news/2025/10/adobe-max-2025-firefly | 官方 | 商业安全、Boards、音频/视频、Custom Models |
| Adobe Firefly Services/Custom Models | https://news.adobe.com/news/2025/03/adobe-firefly-services-custom-models-unlock-on-brand-content-production | 官方 | 企业 API、Custom Models、内容供应链 |
| Adobe Firefly 2025 产品发布 | https://news.adobe.com/news/2025/04/adobe-revolutionizes-ai-assisted-creativity-firefly | 官方 | 商业安全、Boards、视频模型、企业合作伙伴模型 |
| ComfyUI GitHub README | https://github.com/Comfy-Org/ComfyUI | 官方 | 本地节点引擎、工作流、API、Desktop、MCP、CLI、Enterprise |
| ComfyUI 文档 | https://docs.comfy.org/ | 官方 | Desktop/Cloud/Router/API/MCP/CLI/Enterprise |
| ComfyUI Server API | https://docs.comfy.org/development/comfyui-server/comms_routes | 官方 | `/prompt`、`/queue`、`/history`、WebSocket |
| ComfyUI Desktop | https://docs.comfy.org/installation/desktop/overview | 官方 | 多 build、快照回滚、共享目录、性能测试、许可证提示 |
| pstack 官方仓库 | https://github.com/cursor/plugins/tree/main/pstack | 官方 | 技能、playbook、verification、eval、CLI、multi-agent |
| pstack README | https://raw.githubusercontent.com/cursor/plugins/main/pstack/README.md | 官方 | 22 个 playbook、技能列表、使用方式 |
| pstack 验证 Skill 生成器 | https://raw.githubusercontent.com/cursor/plugins/main/pstack/skills/create-verification-skill/SKILL.md | 官方 | Launch/Doctor/Drive/Evidence/Cleanup、Feature Map |
| pstack Eval playbook | https://raw.githubusercontent.com/cursor/plugins/main/pstack/skills/poteto-mode/playbooks/eval.md | 官方 | 盲化、对照、消融、judge、方差 |
| pstack Verify & Ship | https://raw.githubusercontent.com/cursor/plugins/main/pstack/docs/guide/06-verify-and-ship.md | 官方 | 真实验证、CLI、Feature Map、维护 |
| pstack autopilot-full | https://raw.githubusercontent.com/cursor/plugins/main/pstack/skills/poteto-mode/playbooks/autopilot-full.md | 官方 | 独立 verifier、多 Agent 边界、停止/接管 |
| Lauren Tan GitHub | https://github.com/poteto | 官方 | 公开仓库与工程实践入口 |
| noodle | https://github.com/poteto/noodle | 官方仓库（MIT） | 技能驱动 Agent 编排 |
| brainmaxxing | https://github.com/poteto/brainmaxxing | 官方仓库（MIT） | Markdown 记忆、reflect/ruminate/meditate/plan/review |
| verification-skill-example | https://github.com/poteto/verification-skill-example | 官方仓库（示例） | 项目级验证 Skill + Feature Map 示例 |
| Maven 课程页 | https://maven.com/p/e23d9c/how-cursor-turned-ai-agents-into-better-engineers | 官方课程页 | Lauren Tan 课程目录、验证/Feature Map/PStack/Eval/Dune 主题 |
| poteto.fyi 访谈整理 | https://poteto.fyi/en/interviews/ | 第三方整理 | 访谈/演讲转录与时间戳线索；非官方 |
| poteto.fyi pstack 资料 | https://poteto.fyi/en/pstack | 第三方整理 | pstack 版本、技能、Dune/验证/Eval 访谈摘要；非官方 |

## 附录 C：仍需确认的事项

| 事项 | 为什么不能在本轮确认 | 需要谁/如何确认 |
| --- | --- | --- |
| V1 当前实际安装包与标签对应关系 | 仓库只读审计未找到交付目录 `.exe`；12 月 10/11 日构建记录与当前 HEAD 不一致 | 负责人/发布负责人确认发布清单；第二台机器验收 |
| 最新 ACL 修复包是否可正式分发 | 报告明确未运行/未安装新包 | 开发机隔离安装 + 第二台干净机验收 |
| 上游产品名/Logo 的商标可用性 | 需要商标检索和法律意见 | 法务/商标代理；商业发布前 |
| 全部第三方依赖/字体/FFmpeg/原生库许可 | 仓库仅见部分许可证文件，未生成完整 SBOM | 法务/工程联合清单；构建时校验 |
| Windows 125%/字体/WebView2 差异 | 需新机器实际 rendered font、DPI、WebView2 版本和截图 | 第二台机器验收 |
| 真实模型评估预算与供应商授权 | 本轮不调用真实模型，未确认费用授权 | 负责人给出模型、次数、上限、停止条件 |
| 多租户 MySQL 8 实际运行 | 仓库文档说明 MySQL 适配未实连验证 | V2.2 服务端阶段单独验收 |
| 企业设计伙伴和付费意愿 | 尚无本轮用户访谈/商业数据 | 产品/销售访谈 2-3 个设计伙伴 |
| 移动端优先级 | 取决于 Web/团队服务端稳定后的使用数据 | V2.3+ 后复盘决定 |

---

## 完成状态

```text
EVIDEO_V2_STRATEGY_REVISED_PENDING_OWNER_APPROVAL
```

本文已完成 `EVIDEO-V2-STRATEGY-02` 定向修订，保留原三份报告的研究与审计成果，重新冻结 V2.0 范围、Creative Agent 核心体验、Web/Server/B/C 战略、DOC/ARC 批准边界和路线图。本轮未修改两份审计报告、任何应用源码、配置、数据库、模型凭据、DPAPI、ACL、安装程序、锁文件、历史文档或目录结构；未安装依赖、未构建、未执行真实模型调用。负责人审阅并批准前不进入实现阶段，也不把已批准的工作包范围视为本轮授权执行。

---

## 26. 第二阶段整合评估回写（2026-12-17）

> 本章是 `EVIDEO-V2-PHASE2-INTEGRATION-REVIEW` 的追加记录，不覆盖第 1–25 章的历史范围和审计结论。Phase 2 的实施与验收详情、证据索引和 A/B/C/D 分类见 `docs/eVideoV2ImplementationPlan.md` 第二部分；剪辑收口见 `docs/eVideoV2EditingArchitecture.md` 第 16–17 节。

### 26.1 当前实际状态

| 项目 | 当前状态 |
| --- | --- |
| 第一阶段 | `V2_PHASE1_ACCEPTED_WITH_KNOWN_LIMITATIONS`（负责人已验收，包含 WP-05–WP-07） |
| 第二阶段 A1 | 统一创作工程模型与持久化已收口（`project.json` v1 + 可选 EditPlan） |
| 第二阶段 A2 | Creative Plan v2 多镜头计划、受控执行与隔离桌面 UI 冒烟已完成；`A2_UI_SMOKE_TEST_PASSED_WITH_LIMITATIONS`，报告建议 `A2_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS` |
| 第二阶段 C1–C2 | C1 设计保留；C2：`EVIDEO_V2_C2_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS` |
| 第二阶段 C3 | **`EVIDEO_V2_C3_ACCEPTED_WITH_KNOWN_LIMITATIONS`；剪辑能力 `EVIDEO_V2_EDITING_CAPABILITY_ACCEPTED_WITH_KNOWN_LIMITATIONS`** |
| 整体整合评估 | 本轮状态：`EVIDEO_V2_PHASE2_INTEGRATION_REVIEW_COMPLETE` |

### 26.2 范围对齐：原战略边界与 Phase 2 实际扩展

原文第 10.6、11.6、25.1 节把“完整时间线/成片”列为不属于 V2.0 首交，并把首个黄金场景定义为“短剧/漫剧单个可交付镜头片段”。实际第二阶段在负责人另行下达并已认可 C3 的 A1/A2/C1–C3 工作范围内，形成了“多镜头 Creative Plan v2 + 最小单轨剪辑与固定 MP4 成片”的能力。据此记录两项事实：

1. `EVIDEO-V2-PHASE2` 已在“最小成片/剪辑”方向上扩展了原 V2.0 首交边界；该扩展仅限 C1–C3 冻结的单轨 trim/concat、固定画幅 `contain`、固定 H.264/AAC MP4，不等于完整时间线，也不改变原战略“专业剪辑后移”的方向。后续任何 V2.0 范围表述应以负责人认可的 C3 收口和本回写为准，而不应再把已验收的最小成片能力当作未授权范围删除。
2. 原战略的 V2.0 交付域还包含本阶段任务未覆盖、本轮也未重审的项目（如任务中心、首次使用与帮助、预算/用量、最小共享 contracts/API 边界冻结等）。C3 已验收 **不等于** 这些 P0 项已全部满足；它们是否已由前序工作完成或需另行补齐，需负责人在整体 V2.0 门禁前逐项确认（见实施计划第二部分 A-02）。

### 26.3 六个产品能力领域（摘要）

| 领域 | 当前状态 |
| --- | --- |
| 故事与剧本 | `project.story` + `writeStory`；A2 隔离桌面合成流程已写故事/短剧本；无独立剧本编辑工作台，实质改写依赖 Agent/新计划 |
| 导演与分镜 | `project.shots` 与 `writeShot`、场景/角色引用、输出 Asset 回写；A2 4 镜头已跑通；无独立分镜板，重复 `create` 会重复对象 |
| 视觉与角色管理 | 角色/场景结构化对象与更新动作存在；缺参考素材绑定 UI，A2 角色/场景 `referenceAssetIds` 为 0，跨镜头视觉一致性未验证 |
| AI 媒体制作 | 复用 `mediaTasks`；A2 Mock 4 图 4 视频通过；WP-05 真实单镜头通过；真实多镜头、实际账单和 Prompt Skill 真实质量未验证；`WP05-REAL-01` 非阻断 |
| 智能剪辑 | C2/C3 已收口；单轨 EditPlan、固定 FFmpeg、审批、renderJob 恢复、播放/保存/导出有真实桌面证据；无跨阶段 A2→EditPlan 连续验收、无可选预览/复制草稿；专业剪辑仍后移 |
| 成片与交付 | C3 成片已可播放、保存、导出 ZIP、刷新/重开；无本地 ZIP 导入 UI，Creative Plan/renderJob 记录不随项目包携带，干净机/NSIS 未验 |

### 26.4 端到端判断与后续路线

已有的分项证据覆盖了“多镜头计划 → Mock 媒体 → Project Asset”和“合成视频 → EditPlan → 成片 → 保存/导出”两段，但**没有同一隔离工程、同一对话的连续整体验收证据**。数据与接口上，A2 的输出 Asset 正是 EditPlan 可读取的项目视频 Asset，未发现结构性断裂；当前首要缺口是连续用户路径的验证与 Agent 跨阶段选材，不是新模块或新架构。

建议按以下最小顺序推进：

1. **先做整体端到端人工验收**：现有构建 + 隔离目录 + 回环合成 Chat/合成媒体（零真实模型、零云费），覆盖新建工程 → 多镜头 Creative Plan → 审批 → 图片/视频 → 同一对话剪辑产出 → EditPlan 审批/渲染 → 播放/保存/导出 → F5/关闭重开/导出解包再读；只在失败处做最小修复并补证据。
2. 通过后做 **干净 Windows x64 机器 + 正式 NSIS 安装包** 的整体验收（安装/升级/卸载、内置 FFmpeg、完整流程与数据隔离）。这一步是 V2.0 对外交付前必要门禁，不是重复 C3 单点验收。
3. 由负责人确认 A-02 范围对齐，并决定 B-01（项目内容查看/编辑入口）、B-02/B-03（计划记录与项目归档可携带、本地导入）是否纳入 V2.0 首版，或记为已知限制后移 V2.1。
4. 之后才进入 V2.1 Professional Skill Workbench / 垂直工作流 / 专业剪辑深化；不把已暂缓的专业剪辑能力重新纳入 V2.0，不新增数据库、微服务、Worker、独立 Timeline 或第二套 Asset/任务引擎。

### 26.5 明确不做（V2.0）

多轨/转场/变速/字幕/水印/关键帧/混音/代理媒体/精确帧级编辑；全新剪辑引擎或数据库；重写 Agent Core、默认多 Agent、动态 Provider/未审核 Skill 市场；完整 Web、企业组织/RBAC、云同步、计费与移动端；为治理而新建管理文档或物理归档搬迁；未经单独批准的真实模型/供应商调用扩展与真实生成质量验证。

### 26.6 回写后的状态

```text
EVIDEO_V2_PHASE2_INTEGRATION_REVIEW_COMPLETE
```

本回写只追加第二阶段整合评估结论、范围差异与下一步建议；未改写原战略各章和两份审计报告、未修改任何产品源码、配置、数据库、模型凭据、DPAPI、ACL、安装包或历史验收证据。是否进入整体验收后的下一步实施，由负责人另行决定。

---

## 27. 用户体系决策关闭与路线图对齐回写（2026-12-22）

> 本章是 `EVIDEO-V2-U1-DECISION-CLOSEOUT-AND-ROADMAP-ALIGNMENT` 的追加记录，不覆盖第 1–26 章的历史范围、审计与验收结论。负责人决策原文、U1 调查结论采纳情况、U2–U5 目标/依赖/验收标准与冲突修订清单见 `docs/eVideoV2ImplementationPlan.md` 第七部分。若前文章节与本章冲突，以本章为准（尤其是 11.4、14.5、18.1、18.3、18.5、21.4、25.1 中把认证、租户 ID、组织/成员权限放在 V2.2+ 的表述）。

### 27.1 触发决策

负责人已于 2026-12-22 确认：V2.0 在对外发放安装包体验前必须具备完整的用户体系。以下为已确认决策摘要（原文见实施计划 7.4），不再作为待讨论事项。

| 主题 | 负责人已确认的决策 |
| --- | --- |
| 用户和租户 | 一个用户只属于一个租户；一个租户允许拥有多个用户账号；第一版不开放自主注册，由管理员创建账号；不引入多级 RBAC 或复杂企业身份管理 |
| 设备限制 | 每个账号最多激活两台设备；设备数量按账号独立计算，不按租户计算；支持设备撤销和重新激活；不得通过数据库约束或业务逻辑意外把限制变成每租户两台 |
| 联网和授权状态 | 必须联网登录并定期向中央授权服务验证；验证失败进入受限状态，不额外提供未经批准的离线授权宽限期；区分物理网络断开与客户端实际检测到验证失败的时间，不得把检测周期解释为已批准的离线使用许可；受限状态允许只读浏览本地作品，不允许修改、生成、渲染或 Agent 执行；授权采用固定到期日、由管理员手动延期；用户禁用、租户禁用、设备撤销和授权到期必须阻止后续受保护操作 |
| 本地数据 | V2.0 不实现账号级本地项目和素材隔离；不迁移、不删除、不默认上传本地项目和素材；不得向用户承诺不同 eVideo 账号在同一个 Windows 用户环境下拥有自动隔离的本地作品空间 |
| 中央授权服务 | **独立于用户客户端的轻量中央授权服务，可与其他 eVideo 后端服务共用服务器资源**：独立服务进程，与 Desktop、Local Server 在逻辑和安全边界上分离；可与其他 eVideo 后端服务部署在同一台由 eVideo 控制的云服务器上，第一版单实例轻量部署；复用现有技术栈中合理的 Express、Zod、Drizzle、SQLite；opaque Token 方向，Refresh Token 服务端哈希存储，客户端凭据用 Windows DPAPI 或等效安全存储；中央授权服务负责账号、租户、授权和设备状态的权威判断；不要求独立云服务器、独立数据库服务器、微服务集群或 Kubernetes；不建设完整 SaaS 管理平台或复杂企业管理后台，管理员第一版用简单管理接口或轻量管理方式创建、禁用、延期账号和管理设备；不把 `packages/multiTenant/*` 的钱包结算、模型网关和创作主机直接改造成软件授权系统 |
| 授权安全边界 | 软件使用授权与 R2 真实模型付费调用授权完全独立，不得因用户登录成功而放宽 R2 模型调用限制；Desktop 主进程负责维护客户端授权状态，Local Server 必须在服务端执行授权检查，不能只依赖 UI 隐藏功能；HTTP API、Agent Tool、后台任务、任务恢复、媒体生成、FFmpeg、剪辑和插件入口必须纳入 U4 的授权保护范围；默认拒绝，显式分类允许访问的入口；本机管理员能够修改客户端程序是现实限制，必须如实记录，不得声称绝对防破解 |

### 27.2 阶段规划（V2.0 主线）

| 阶段 | 目标 | 依赖 | 验收标准（摘要） |
| --- | --- | --- | --- |
| U1 架构调查 | 只读调查并给出最小实施方案 | — | 已完成：`EVIDEO_V2_U1_RESEARCH_COMPLETE_PENDING_OWNER_DECISIONS`；4 项待决策事项已由负责人全部关闭 |
| U2 中央授权服务 | 账号、租户、授权、设备数据模型；登录与验证 API；Token 生命周期、设备上限、管理员操作、服务端测试 | 负责人批准进入 U2 | 隔离数据目录可启动；API 可用；每账号两台设备并发下严格成立、第三台被拒；设备撤销与重新激活；用户禁用/租户禁用/设备撤销/授权到期在下一次验证即生效；管理员操作可用；服务端测试通过 |
| U3 Desktop 登录与授权接入 | 登录流程、授权状态管理、凭据保护、设备激活、定期验证、受限状态及 UI | U2 | 未登录或受限时不能进入创作；必须联网登录并定期验证；DPAPI 或等效安全存储保护凭据；设备激活占位、撤销后立即受限；受限状态只读浏览本地作品；退出/切换账号不删除本地数据 |
| U4 Local Server 全面授权保护 | HTTP API、Agent Tool、异步任务、媒体任务恢复、剪辑、插件入口、直接 HTTP 绕过；含 `pluginServer` 监听地址与访问保护检查 | U3；U1 入口矩阵 | 默认拒绝 + 显式分类、未归类入口 fail-closed；受限状态下受保护入口由服务端拒绝且无副作用；回环端口直接调用不能绕过；R2 闸门仍生效 |
| U5 端到端验收 | 端到端验收用户体系完整链路 | U2–U4 | 正常登录、两台设备上限、第三台设备拒绝、设备撤销、用户禁用、租户禁用、授权到期、手动延期、断网受限状态、只读浏览、API 绕过和 R2 授权独立性 |

只有 U5 通过，才能将用户体系标记为完整交付。

### 27.3 路线图顺序与范围边界

当前主线顺序：

```text
R1–R3（已完成负责人验收并冻结，不重开）
  -> U1 用户体系架构调查（已完成）
  -> U2 中央授权服务 -> U3 Desktop 登录与授权接入 -> U4 Local Server 全面授权保护 -> U5 端到端验收
  -> 合成 Agent 创作闭环完善
  -> 真实作品质量验收
```

- U1–U5 纳入 V2.0 主线，不是可选项或延期事项；不改变已冻结的 R1–R3 范围，不重开已验收的 C1/C2/C3 剪辑能力与 M0 结论。
- R3 已知产物保留事件（2026-12-21 构建器清理导致两个旧安装包不可恢复）如实保留为永久已知记录，不恢复旧包、不追加治理任务、不重开 R3（详见实施计划 7.3）。
- 不扩大 V2.0 用户体系范围为完整 SaaS、企业 IAM、云端项目存储或多人协作平台；第 26.5 节的 V2.0 明确不做清单（企业组织/RBAC、云同步、计费与移动端等）继续有效。
- 第 18.4、18.5 的 V2.1、V2.2 规划不变；V2.2 的“认证与组织/成员/权限”指企业组织身份与服务端多租户隔离，与 V2.0 已交付的软件使用授权不是同一范围。
- 第 26.4 节的建议推进顺序已被 R1–R3 验收与本次用户体系决策取代，以本章为准。

### 27.4 仍需负责人决策或批准的事项

1. 是否批准进入 U2（本章回写后停止，不自动启动 U2）。
2. 中央授权服务的具体部署资源与运维安排（主机、域名、证书、备份、管理员入口保护方式、测试实例提供时点）。
3. U5 通过后 R4（功能黄金流程）、R5（V1 兼容及升级回退）、R6（发行说明）的重新排期，以及是否与 U5 合并为同一次对外发放门禁。
4. 真实模型付费调用仍按 D03/D08 独立审批，不在本轮授权范围。

### 27.5 回写后的状态

```text
EVIDEO_V2_U1_DECISION_CLOSEOUT_AND_ROADMAP_ALIGNMENT_COMPLETE_PENDING_OWNER_APPROVAL
```

本章只追加用户体系决策与路线图对齐结论；未改写第 1–26 章历史结论，未修改产品源码、配置、数据库、测试或安装包，未构建、未打包、未安装，未提交或推送。是否进入 U2 由负责人另行批准。

---

## 28. 用户体系 U3 Desktop 授权接入状态回写（2026-12-22）

本章只追加状态，不改写第 1–27 章历史结论。

- U2 中央授权服务：已完成实施并经负责人接受（`EVIDEO_V2_U2_ACCEPTED_WITH_KNOWN_LIMITATIONS`）。
- U3 Desktop 登录与授权接入：`EVIDEO_V2_U3_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE_WITH_LIMITATIONS`（实施报告 `docs/eVideoV2U3DesktopLicenseIntegrationReport.md`，证据 `verification/evidence/v2-u3-desktop-license-20261222/`）。
- 授权状态唯一权威仍是中央授权服务；Desktop 只负责发起请求、Windows DPAPI 凭据保护、维护客户端会话与展示状态，并在本机 HTTP 网关按 403 `LICENSE_RESTRICTED` 拒绝受限状态下的受保护操作。
- 本轮未修改 U2 业务规则、R2 真实模型安全闸门、Local Server 源码、安装器/打包脚本、安装包或既有验收证据；未 commit、未 push、未打包、未安装。
- U4 Local Server 全面授权保护未开始；U5 端到端验收未开始；主线顺序不变：U3 验收后进入 U4。
- 仍需负责人决策/安排：中央授权服务正式部署地址与配置（Desktop 未配置时按设计 fail-closed 进入受限只读状态，建议在 U5 前提供）；Bun 1.4.4 环境补跑既有回归（含 R2 闸门）的安排。

---

## 29. 用户体系 U4 Local Server 独立授权保护状态回写（2026-12-22）

本章只追加状态，不改写第 1–28 章历史结论。

- U2 中央授权服务：`EVIDEO_V2_U2_ACCEPTED_WITH_KNOWN_LIMITATIONS`；U4 未修改 U2 任何代码。
- U3 Desktop 登录与授权接入：`EVIDEO_V2_U3_ACCEPTED_WITH_KNOWN_LIMITATIONS`；U4 未修改其凭据保护与状态机。
- U4 Local Server 独立授权保护：`EVIDEO_V2_U4_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`（实施报告 `docs/eVideoV2U4LocalServerLicenseEnforcementReport.md`，证据 `verification/evidence/v2-u4-local-server-license-20261222/`）。
- Local Server 在服务端独立执行授权检查：唯一可信授权来源是 Desktop 主进程持有的 U3 授权控制器（进程内对象注入），不读取任何 HTTP 输入或本地配置；启动默认未授权；每次受保护操作向 U2 在线确认，不提供离线宽限期。
- 覆盖：242 个 `/api` 路由（64 只读 / 178 受保护）与 `/mcp`、`/a2a`、插件桥；Agent 运行与工具、MCP 工具、A2A、Single Agent、媒体生成、媒体任务、FFmpeg、预览、渲染执行/收尾/惰性对账、Creative Plan 执行等内部入口；排队任务、任务恢复与重试在执行前重新检查。
- 受限状态只允许约定的只读操作（浏览项目/素材、查看历史任务与结果、查看账号与授权状态、重新验证/登录）；受限时渲染惰性对账保持只读，不写回、不自动续跑。
- 本轮未修改 U2 业务规则、U3 凭据保护、R1–R3 冻结成果、R2 真实模型安全闸门、Web UI、安装器/打包脚本或既有证据；未 commit、未 push、未打包、未安装；未启动 U5。
- 交接 U5：正式授权服务地址配置、真实桌面 UI 人工验收、受保护请求 `verify` 请求量评估（只能以服务端签发的短期确认凭据优化）、只读白名单口径复核、运行中任务是否需要实时取消、独立服务入口的授权来源。

---

## 30. 用户体系 U5 部署准备与验收方案状态回写（2026-12-22）

本章只追加状态，不改写第 1–29 章历史结论。完整报告：`docs/eVideoV2U5DeploymentReadinessReport.md`。

- U2 中央授权服务：`EVIDEO_V2_U2_ACCEPTED_WITH_KNOWN_LIMITATIONS`；U3 Desktop 授权接入：`EVIDEO_V2_U3_ACCEPTED_WITH_KNOWN_LIMITATIONS`；U4 Local Server 独立授权保护：负责人已接受 `EVIDEO_V2_U4_ACCEPTED_WITH_KNOWN_LIMITATIONS`（本轮只读核实，未修改三者代码、报告与证据）。
- U5 部署准备与验收方案（`EVIDEO-V2-U5-DEPLOYMENT-READINESS-AND-ACCEPTANCE-PLAN`）：`EVIDEO_V2_U5_DEPLOYMENT_READINESS_COMPLETE_PENDING_OWNER_DECISIONS`。本轮只做只读调查与方案设计，不部署、不构建、不打包、不安装、不生成凭据或证书。
- 已具备：U1–U4 交付与证据闭合；授权服务可隔离启动、可构建、配置全环境变量化、默认只监听回环、管理接口鉴权、日志无凭据；Desktop 配置链 fail-closed（`EV_LICENSE_SERVICE_URL` → `licenseService.json` → 未配置即受限只读）+ DPAPI；Local Server 服务端授权边界；R2 闸门与软件授权 0 耦合；Bun 1.4.4 / Electrobun 2.0.5 / NSIS 3.13 工具链；R3 产物与证据保护基线。
- 阻断缺口：`licenseService.json` 无打包注入通道（`electrobun.config.ts` 的 `build.copy` 白名单缺该项）；现有 V2 产物与 R3 交付安装包均早于 U2–U4（不含任何 U 系列代码），且不得在主工作区重打（Electrobun 会清 `artifactFolder`）；正式部署资源（主机、域名、HTTPS 证书、进程守护、管理凭据、备份）为零；真实桌面 UI 人工验收、服务重启/崩溃恢复、备份恢复、数据库迁移升级、异机验收均未实测。
- U5 正式验收矩阵、风险清单、18 项负责人决策（D-01…D-18）、U5-0…U5-6 分阶段实施顺序与停止条件，见 `docs/eVideoV2U5DeploymentReadinessReport.md` §6–§12；本文件第 27.4 节“中央授权服务的具体部署资源与运维安排”在本轮被细化为 D-01…D-09、D-12，仍待负责人确认。
- 本轮未修改产品源码、配置、构建脚本、安装器、测试、数据库或既有证据；未构建、未打包、未安装、未部署、未生成凭据、未连接真实数据、未调用真实模型；未 commit、未 push。
- 下一步：等待负责人答复部署资源与产品口径决策后，按 U5-1 → U5-2 → U5-3 → U5-4 → U5-5 → U5-6 实施；U5 通过前不得把用户体系统计为完整交付（第 27.2 节口径不变），也不得对外发放 V2.0 安装包。

---

## 31. 用户体系 U5-2 工程缺口关闭状态回写（2026-12-23）

本章只追加状态，不改写第 1–30 章历史结论。完整记录见 `docs/eVideoV2ImplementationPlan.md` 第十一部分与 `docs/eVideoV2U5DeploymentReadinessReport.md` 第 15 章。

- 最终状态：`EVIDEO_V2_U5_2_ENGINEERING_GAP_CLOSURE_COMPLETE_PENDING_OWNER_ACCEPTANCE`。
- 负责人决策基线已落实或记录：D-01 `need_resource`（不部署）、D-08 `vm`、D-09 `2.0.0_unsigned`、D-10 `approve`、D-11 `retain`、D-12 `approve`、D-13 `conditional`、D-16A `reject`（不改 `trust proxy`）、D-16B `approve`、D-17 `combined`、D-18 `approve`（真实模型付费调用独立审批）。
- D-10：发布构建冻结为只认严格校验的包内 `licenseService.json`，忽略运行时授权地址/周期环境变量；开发构建保留回环注入；缺配置保持 `SERVICE_NOT_CONFIGURED` 受限语义。
- D-12：发布构建必须显式提供目标环境和 HTTPS URL；Electrobun 白名单注入配置，构建后对实际压缩资源归档及最终 NSIS 安装包内嵌归档做断言，失败即构建失败。
- D-16A：未修改 Express `trust proxy`、未关闭或改默认登录限流；只补反代按真实 TCP 对端限流的模板与隔离行为测试，未做真实反代验收。
- D-16B：数据库 migration 最高版本高于代码支持版本时，在任何迁移/写入前拒绝启动；字节与关键表不变。
- Windows ACL：授权数据目录只允许服务进程账号、SYSTEM、Administrators 完全控制；隔离测试确认普通账号不在允许 ACE 中，服务账号可初始化、迁移与读写 SQLite。
- D-13：不扩大 U3 既有受限状态白名单；回归确认只读作品、禁止项目/素材写入、生成、FFmpeg、渲染、Creative Plan、Agent/MCP/A2A 副作用，设置偏好等非创作动作按既有策略工作。
- 本轮未正式部署、未生成正式凭据/证书、未构建或安装正式 V2 包、未连接真实数据、未调用真实模型；未修改 R1–R3 冻结成果、R3 安装包/证据、U2 Token 生命周期、U3 状态机、U4 白名单或 R2 闸门；未 commit、未 push。
- D-01 正式部署资源仍阻断；D-02 至 D-07（域名、TLS、运行守护、管理凭据、备份恢复、正式/测试隔离）仍未落实。U5-2 完成不等于 U5 或正式部署完成；进入 U5-3 前仍需负责人确认资源，不自动启动。
- D-17 后续将 R4/R5/R6 验收与 U5 总体验收门禁合并组织；R4/R5/R6 当前仍未实施、未验收，本状态不改变其完成度。

---

## 32. 用户体系 U5-L1 内部测试授权准备状态回写（2026-12-23）

本章只追加状态，不改写第 1–31 章历史结论。完整操作与验收清单见 `docs/eVideoV2U5L1InternalTestLicenseOperations.md`，实施记录见 `docs/eVideoV2ImplementationPlan.md` 第十二部分与 `docs/eVideoV2U5DeploymentReadinessReport.md` 第 16 章。

- 最终状态：`EVIDEO_V2_U5_L1_INTERNAL_TEST_LICENSE_READINESS_COMPLETE_PENDING_OWNER_ACCEPTANCE`。
- 负责人已确认：内部测试授权使用统一受控测试 License Server，运行在负责人自己的 Windows 开发电脑；测试人员与负责人位于同一公司局域网，通过负责人电脑 LAN IP + HTTPS 端口连接；测试服务与正式授权服务完全隔离；管理员创建账号、每账号最多 2 台设备、不开放自主注册、固定到期日手动延期、无离线宽限期、服务不可用时客户端受限。
- 路线正式拆分为内部测试 U5-L1（本轮准备）、U5-L2（负责人本机 Desktop 人工验收）、U5-L3（公司局域网测试服务部署及连接验收）、U5-L4（内部测试包构建、安装及交付）、U5-L5（反馈收口）；正式部署 U5-P1（资源准备）、U5-P2（正式预发部署及服务验收）、U5-P3（正式安装包及异机验收）独立延后。U5-L 不依赖正式服务器/域名/凭据，U5-P 不阻塞 U5-L。
- 内部测试环境不能升级或伪装成正式生产环境；内部测试通过不代表正式生产部署通过；U5-2 证据与已接受成果保持不变。
- 工程准备：License Server 新增 `internal-test` 显式环境并强制回环 `127.0.0.1:8092`、独立仓库外数据目录；新增生命周期脚本。局域网反代模板只允许六个客户端路径+方法，默认 404，不暴露管理 API/health，不信任转发头，保持 U2 应用层限流与 `trust proxy` 未设置。证书与防火墙脚本仅静态准备，未执行。Desktop 配置新增 `internal-test` 环境，只接受 RFC1918 LAN IPv4 + 显式 HTTPS 测试端口；构建记录标识 `V2.0.0 Internal Test Build`，版本保持 `2.0.0`。
- 本轮未实际执行主机部署、证书安装、防火墙修改、LAN 端口开放、长期服务启动、真实管理员凭据创建、最终测试安装包构建或真实异机连接；未修改 U2 Token 生命周期、U3 状态机、U4 白名单、R2 安全边界或正式发布策略；未 commit、未 push。
- U5-L2 可在负责人接受 U5-L1 后启动；U5-L3 仍需负责人提供 LAN IP、CIDR、Profile、端口、证书/私钥、nginx 与数据目录，并单独批准防火墙执行。U5-P1/U5-P2/U5-P3 仍为独立延后，不自动启动。

```text
EVIDEO_V2_U5_L1_INTERNAL_TEST_LICENSE_READINESS_COMPLETE_PENDING_OWNER_ACCEPTANCE
```



---

## 33. 产品成熟度 M0 修订决策与 M1 真实 LLM 创作 Agent 状态回写（2026-12-23）

本章只追加状态，不改写第 1–32 章历史结论。完整记录见 `docs/eVideoV2ProductMaturityBaseline.md` 第 14 节、`docs/eVideoV2ImplementationPlan.md` 第十四部分与 `docs/eVideoV2M1RealLlmCreativeAgentReport.md`。

- 负责人批准 M0 修订决策：`EVIDEO_V2_PRODUCT_MATURITY_M0_DECISIONS_ACCEPTED`。第 2516 行「合成 Agent 创作闭环完善」及第 1800 行「用户体系完成后再继续合成 Agent 创作闭环完善」的原口径，按本决策修订为：**V2.0 正式创作入口采用真实 LLM 驱动的对话式 Agent**，复用现有 Model Catalog / Provider / 凭据；合成模式保留为自动化测试与工程验证能力，不再作为正式创作入口的主要实现。
- R2 受控模型安全策略修订：`R2_CONTROLLED_MODEL_SAFETY_POLICY_REVISED`。受控内测真实调用边界由「一律拒绝真实 Provider」改为「按模型能力只开放 `chat`」；真实图片、真实视频、识图、转写与其他真实 Provider 能力继续禁止；原 R2 验收历史与证据保留不改写。
- M1 状态：`EVIDEO_V2_PRODUCT_MATURITY_M1_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`。真实 Chat LLM 经现有 Model Catalog 接入，真实 LLM 选择受控工具（`listMediaModels`、`submitCreativePlanV2`、`executeCreativePlan` 等），用户确认后写入真实项目与镜头数据；媒体生成仍不在真实能力开放范围。
- 不改变 V2.0 专业剪辑范围，不重开 R1–R3 / U2–U4 / U5-L1–L2，不构建安装包，不提交、不推送。

```text
EVIDEO_V2_PRODUCT_MATURITY_M0_DECISIONS_ACCEPTED
R2_CONTROLLED_MODEL_SAFETY_POLICY_REVISED
EVIDEO_V2_PRODUCT_MATURITY_M1_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

---

## 34. 产品成熟度 M1 负责人验收与 M2 创作计划卡产品化状态回写（2026-12-23）

本章只追加状态，不改写第 1–33 章历史结论。完整记录见 `docs/eVideoV2ProductMaturityBaseline.md` 第 15 节、`docs/eVideoV2ImplementationPlan.md` 第十五部分与 `docs/eVideoV2M2PlanCardProductizationReport.md`。

- M1 负责人验收：`EVIDEO_V2_PRODUCT_MATURITY_M1_ACCEPTED_WITH_KNOWN_LIMITATIONS`。M1 的已知限制与验收历史保留；本轮不重开 M1 能力边界，不开放新的模型能力。
- M2 状态：`EVIDEO_V2_PRODUCT_MATURITY_M2_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`。完成 M2-01 计划卡产品化、M2-02 确认流程产品化、M2-03 计划修改的新旧替代关系、M2-04 用户可见版本与内部 revision 分离、M2-05 受限步骤与执行结果反馈，以及 Image/Video 默认模型展示与模型按钮截断两个附带 UI 修复。
- 未改计划生命周期、`revision` 语义、审批摘要、执行链路、`project.json` 格式与 U2–U4；未开放真实图片/视频模型；未构建安装包；未提交、未推送。
- 第 11 节表格中 M2 的 PMB-06（剪辑卡以秒/缩略图/预览呈现）本轮未实施，仍属后续工作；M3、M4、R4 仍为后续阶段，未启动。

```text
EVIDEO_V2_PRODUCT_MATURITY_M1_ACCEPTED_WITH_KNOWN_LIMITATIONS
EVIDEO_V2_PRODUCT_MATURITY_M2_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

---

## 35. 产品成熟度 M2 负责人验收与 M3 项目内容视图状态回写（2026-12-23）

本章只追加状态，不改写第 1–34 章历史结论。完整记录见 `docs/eVideoV2ProductMaturityBaseline.md` 第 16 节、`docs/eVideoV2ImplementationPlan.md` 第十六部分与 `docs/eVideoV2M3ProjectContentWorkspaceReport.md`。

- M2 负责人验收：`EVIDEO_V2_PRODUCT_MATURITY_M2_ACCEPTED_WITH_KNOWN_LIMITATIONS`。M2 的已知限制、报告与证据保留，不重开。
- M3 状态：`EVIDEO_V2_PRODUCT_MATURITY_M3_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`。完成 M3-01 项目内容导航（故事/角色/场景/镜头/素材，数量随真实工程动态变化）、M3-02 主画布内容展示（默认由「当前画布暂无内容」改为项目内容视图，顶部可切回原节点画布）、M3-03 动态空状态与下一步引导（含真实媒体能力限制说明，引导只填对话草稿）、M3-04 对话创作与工程视图联动（受控写入工具完成/计划完成/采用产物后重新读取工程，无本地缓存、无乐观 UI、按目录与 revision 丢弃过期响应）、M3-05 基础 UI 体验（加载/空/错误/选中/滚动/窄窗口/素材预览）。
- 数据只来自现有 `project.json` 与 `GET /api/project/get`：未修改 Project Model 与持久化契约，未改 M1/M2 已验收能力、计划生命周期、工具白名单与 U2–U4；未开放真实图片/视频模型；未构建安装包；未提交、未推送。
- 第 10 节问题清单中 PMB-02（工程内容没有产品内查看入口）本轮只交付**只读查看**，不含编辑；PMB-03（主画布对 V2 工程恒为空、空态没有下一步动作）由本轮交付。第 11 节 M3 行内的 PMB-07（入口统一）与 PMB-24 未在本轮范围，PMB-06（剪辑卡产品化）、M4（全局品牌清理、完整 i18n 等）与 R4（隔离构建、工程安全验证、正式安装包与干净机验收）仍为后续阶段，未启动；U5-L3/L4/L5 仍暂缓。
- 已知限制：角色/场景仅单个设定描述字段；镜头不记录单独生成状态；素材无尺寸/时长元信息；后台异步渲染依赖计划卡轮询、焦点回归或手动重读；真实桌面 UI（含窄窗口）需负责人验收。

```text
EVIDEO_V2_PRODUCT_MATURITY_M2_ACCEPTED_WITH_KNOWN_LIMITATIONS
EVIDEO_V2_PRODUCT_MATURITY_M3_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

---

## 36. 产品成熟度 M4 品牌、文案与国际化产品化状态回写（2026-12-23）

本章只追加状态，不改写第 1–35 章历史结论。完整记录见 `docs/eVideoV2ProductMaturityM4Report.md` 与 `docs/eVideoV2ImplementationPlan.md` 第十七部分。

- M4 状态：`EVIDEO_V2_PRODUCT_MATURITY_M4_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`。完成 M4-01 品牌统一、M4-02 应用身份统一、M4-03 主要 V2 界面 i18n、M4-04 文案产品化、M4-05 操作反馈、M4-06 PMB-06 剪辑计划卡产品化、M4-07 版权与许可保护。
- 通知标题与 Windows 通知来源名统一为产品身份；页面标题、欢迎页、工作台侧栏、对话欢迎语、授权面、关于页与退出弹窗使用 `productDisplayName()`；默认系统提示词改为 eVideo 并移除不适用计费话术。
- 复用现有 `@toonflow/i18n`，不引入第二套框架；英文目录补至 4802 键，非英文/英文缺译回退英文，简体中文保持原文；主要 V2 界面定向无英文缺译。其余 20 语未逐条补齐，PMB-16 隐藏字典清理仍未关闭。
- 移除无效审批方式控件；模型面板明确真实媒体未开放并禁用受控内测 Kling 测试入口；文档树/搜索隐藏内部工程文件；统一 API/网络错误与用户停止反馈；剪辑计划卡改为秒级编辑、时长、缩略图、片段预览、技术信息折叠。
- 未开放真实图片/视频/识图/转写；未改真实 LLM `chat` 白名单、M1/M2 生命周期/确认/替代、M3 Project Model/持久化/刷新、U2–U4；未启动 M5/R4/U5-L3/L4/L5；未构建安装包、未安装、未提交、未推送。
- M3 仍为实施完成待负责人验收，不因本轮跳过桌面验收而记为正式通过。PMB-06 代码层产品化完成，最终关闭需负责人真实桌面验收。

```text
EVIDEO_V2_PRODUCT_MATURITY_M4_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

---

## 37. 产品成熟度 M5 交互式新手导览与成片状态状态回写（2026-12-23）

本章只追加状态，不改写第 1–36 章历史结论。完整记录见 `docs/eVideoV2ProductMaturityM5Plan.md` 与 `docs/eVideoV2ImplementationPlan.md` 第十八部分。

- M5 状态：`EVIDEO_V2_PRODUCT_MATURITY_M5_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`。按负责人已批准的 D1–D7 完成 WP1 首次进入、WP2 计划与素材表达、WP3 成片与作品状态、WP4 恢复与中断 UX、WP5 Interactive Onboarding、WP6 验证与文档。
- D1：计划卡明确区分「修改计划说明」与「修改项目内容」；M2 的 approval / revision / 并发 / 幂等 / 执行链路未重开。
- D2：本机视频登记接入 Web（项目内容导航入口 → 独占写入 `assets/videos/` → 既有 `POST /api/project/registerAsset`），覆盖取消 / 无效 / 重复 / 并发 / 失败 / 成功；未改素材数据契约，未建完整素材管理器，未开放真实媒体 Provider。
- D3：新手导览状态为本机设备级（`localStorage`，`evideo.tour.state.v1`），每个 campaign 独立 ID / revision / 完成 / 跳过，手动重播不重置自动播放；**当前不支持跨设备同步，也不代表账号级状态**；未扩展 U2–U4。
- D4：自建 TourController + campaign registry + 组合式交互锁（遮罩与高亮层不透传点击、`inert`、focus trap、capture guard），`TourHost` 在 App 根级跨路由存活；首批 home / workspace / plan / edit 四个 campaign；功能更新导览只提供登记机制，本轮不发布具体功能更新 campaign；不引入第三方 Tour 框架；文案接入现有 i18n。
- D5：允许最小化与正常关闭，退出确认弹窗在导览期间保持可操作；未新增窗口控制逻辑。D6：项目卡片进度暂缓为 P2，项目内容视图补齐成片是否存在、剪辑计划状态、渲染中 / 成功 / 失败 / 中断、预览与另存 / 定位 / ZIP 交付，渲染结束自动刷新，未新增项目状态模型。
- 未改 Project Model / `project.json`、服务端恢复机制、工具白名单、真实媒体边界与 U2–U4；未启动 R4 与 U5-L3/L4/L5；未构建安装包、未安装、未提交、未推送。
- 真实桌面走查（M5 功能验收）与 R4 由负责人单独安排；本轮只做定向测试、四工作区类型检查、隔离 Web 构建冒烟与证据封存。

```text
EVIDEO_V2_PRODUCT_MATURITY_M5_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

---

## 38. 产品成熟度 M5 负责人正式验收状态回写（2026-12-24）

本章只追加最终验收状态，不改写第 1–37 章历史结论。完整记录见 `docs/eVideoV2M5OwnerAcceptanceRecord.md`、`docs/eVideoV2ProductMaturityM5Plan.md` 第 13 节与 `docs/eVideoV2ImplementationPlan.md` 第二十二部分。

- 任务：`EVIDEO-V2-M5-OWNER-ACCEPTANCE`；负责人正式接受 M5，附已知限制。
- 最终状态：`EVIDEO_V2_PRODUCT_MATURITY_M5_ACCEPTED_WITH_KNOWN_LIMITATIONS`。
- 已知限制保持：模型连接对话框复选框可能关闭设置对话框；导览 campaign 锚点占用冲突时可能未自动补播；导览期间页面内关闭窗口按钮被交互锁拦截；剪辑、渲染、成片预览和导出路径尚未完成真实桌面验收；部分非中文界面文案依赖英文回退；首页文件夹记忆和导览状态暂不支持跨设备同步。
- 不因上述 P3 重新打开 M5，不自动启动 M6；后续优先进入 V2.0 剩余工作盘点、R4 安装发布工程验收和 U5 用户体系剩余工作规划。
- 本次接受不代表 V2.0 已达到正式发布条件。

```text
EVIDEO_V2_PRODUCT_MATURITY_M5_ACCEPTED_WITH_KNOWN_LIMITATIONS
```

---

## 39. V2.0 受控内测发布准备总盘点状态回写（2026-12-24）

任务 `EVIDEO-V2-RELEASE-READINESS-INVENTORY`。完整清单见 `docs/eVideoV2ReleaseReadinessInventory.md`；本章只追加状态指针，不改写第 1–38 章历史结论。

- 最终状态：`EVIDEO_V2_RELEASE_READINESS_INVENTORY_COMPLETE_PENDING_OWNER_APPROVAL`。
- 当前结论：M5 已接受但不代表发布就绪；R4/R5/R6 未完成，U5-L2 人工项待负责人，U5-L3/L4/L5 未实施，M3/M4 仍为已实施待接受；当前工作树没有可交付的当前树 `internal-test` 安装包。
- 发布准备以该清单为唯一执行依据；不新增平行规划，不自动启动 R4、U5 或 M6。

```text
EVIDEO_V2_RELEASE_READINESS_INVENTORY_COMPLETE_PENDING_OWNER_APPROVAL
```

---

## 40. V2.0 受控内测发布准备基线修订状态回写（2026-12-24）

任务 `EVIDEO-V2-RELEASE-READINESS-BASELINE-UPDATE`。本章只追加状态指针与旧口径作废清单，不改写第 1–39 章历史结论。完整清单见 `docs/eVideoV2ReleaseReadinessInventory.md`（已按本轮决策重写，仍是当前发布准备唯一执行依据）与 `docs/eVideoV2ImplementationPlan.md` 第二十四部分。

- 最终状态：`EVIDEO_V2_RELEASE_READINESS_BASELINE_UPDATED_PENDING_OWNER_REVIEW`。
- 负责人决策（`OD-01`–`OD-05`，不再讨论）：

| 决策 | 已确认内容 | 本文章节落点 |
| --- | --- | --- |
| `OD-01` | 负责人本地部署授权服务；负责人创建并管理三个内测测试账号；测试人员用分配账号登录；一用户一租户；每账号最多两台设备；必须联网登录与定期验证，断网受限；延续 U2–U4 | 第 27 章用户体系范围不变；部署与账号见清单 §5.4 |
| `OD-02` | 测试人员自填 Provider/API Key；模型配置页面属正式测试范围；费用线下沟通；不做费用统计/预算/额度/限制；不削弱凭据安全 | 第 11、14 章相关“用户自配模型”表述方向一致；费用类要求不再作为门禁 |
| `OD-03` | 允许真实 LLM/图片/视频/Vision/Transcription 实际接入能力；能力声明、模型配置、调用边界、实际执行与 UI 展示须一致；不得虚构能力；保留授权/Schema/工具白名单/用户确认/项目范围/副作用保护 | 第 33 章 R2 策略口径被修订；第 36–38 章“未开放真实媒体”为历史事实 |
| `OD-04` | V1/V2 独立并存；V2 自身版本间支持升级与回退；不承诺 V1 原位升级；V1 项目兼容/导入与安装包升级分开 | 第 27 章 U1 决策与 R3 独立身份不变；R5 口径重定义 |
| `OD-05` | 内测前清理用户可见与交付配置中的测试占位内容、测试模型/模拟 Provider/虚假能力、测试账号/租户/地址、开发测试文案、内部开发标识、安装包与默认配置测试遗留、开源品牌遗留；保留内部自动化测试、夹具与诊断设施 | 第 6 章品牌与知识产权清理方案按此细化（保留 MIT 归属） |

- 旧口径作废（历史原文保留，不再作为交付依据）：
  - 第 33 章“受控内测真实调用边界按模型能力修订为只开放 `chat`；真实图片、真实视频、识图、转写与其他真实 Provider 能力继续禁止”→ 由 `OD-03` 修订；该章记录的历史验收保留，策略修订工作见清单 `RR-05`。
  - 第 34、36、37 章“未开放真实图片/视频（/识图/转写）”为当时实施事实，不再是交付目标。
  - 任何“V1→V2 同身份升级/覆盖升级”表述 → 按 `OD-04` 作废；V1/V2 独立并存，只做 V2 自身版本间升级与回退。
  - 费用上限、额度、账单/用量台账类要求 → 按 `OD-02` 不作为 V2.0 受控内测门禁。
  - “内部包名、`TOONFLOW_*` 等一律保留”的整体口径 → 按 `OD-05` 细化：用户可见的开源品牌遗留要清理，MIT 许可证与版权归属必须保留。
- 状态：M5 已正式接受（附已知限制）；M3、M4 仍为已实施待接受；M0–M5 不重开，不启动 M6。R1–R3 已接受冻结，R4/R5/R6 未完成；U2–U4 已接受，U5-2/U5-L1 待接受，U5-L2 人工项待负责人，U5-L3/U5-L4/U5-L5 未实施。
- 本轮只做只读调查与规划文档修订：未实施产品代码、未部署授权服务、未构建或修改安装包、未启动 U5-L3/U5-L4/R4/R5、未调用真实模型、未 commit/push。

```text
EVIDEO_V2_RELEASE_READINESS_BASELINE_UPDATED_PENDING_OWNER_REVIEW
```

---

## 41. U5-L3 内部测试授权服务部署准备状态回写（2026-12-24）

任务 `EVIDEO-V2-U5-L3-DEPLOYMENT-READINESS`。本章只追加状态指针，不改写第 1–40 章历史结论；完整结论见 `docs/eVideoV2ReleaseReadinessInventory.md` §18 与 `docs/eVideoV2ImplementationPlan.md` 第二十五部分。

- 最终状态：`EVIDEO_V2_U5_L3_DEPLOYMENT_READINESS_COMPLETE_PENDING_OWNER_DECISION`（部署准备完成，等待负责人决策；**未部署**）。
- 推荐拓扑：负责人 PC 上 nginx 终止 LAN HTTPS（`<LAN-IP>:8443`）→ 回环 `127.0.0.1:8092` 的 `internal-test` License Server；不暴露公网；证书须由测试机信任的 CA 签发（IP SAN），自签名不满足默认信任。
- 约束：`internal-test` 强制回环 8092，与仍在运行的 U5-L2 隔离实例互斥；当前机器未安装 nginx、无证书、无防火墙规则、无 Windows 服务、无备份/恢复实现；`serviceUrl` 在 U5-L4 编译期冻结，LAN IP 变化需重出安装包；Desktop 是否信任系统根存储中的测试 CA 尚未验证。
- 负责人待决：`D-RR-18`（是否引入 nginx）、`D-RR-19`（证书模式与测试机信任分发）、`D-RR-20`（运行方式与账户）、`D-RR-21`（备份/恢复与责任人）、`D-RR-22`（主机与网络参数冻结、停止 U5-L2 实例释放 8092 的批准与时机）。
- 本轮未部署授权服务、未修改或停止 PID 9544 实例、未创建账号/租户/设备、未生成证书、未改防火墙、未构建 U5-L4 包、未执行 R4、未调用真实模型、未 commit/push。

```text
EVIDEO_V2_U5_L3_DEPLOYMENT_READINESS_COMPLETE_PENDING_OWNER_DECISION
```

---

## 42. 内测授权服务最小部署方案状态回写（2026-12-24）

任务 `EVIDEO-V2-INTERNAL-TEST-LICENSE-MINIMAL-DEPLOYMENT`。本章只追加状态指针，不改写第 1–41 章历史结论；完整方案见 `docs/eVideoV2ReleaseReadinessInventory.md` §19 与 `docs/eVideoV2ImplementationPlan.md` 第二十六部分。

- 最终状态：`EVIDEO_V2_INTERNAL_TEST_LICENSE_MINIMAL_DEPLOYMENT_PLAN_COMPLETE_PENDING_OWNER_DECISION`（方案完成、等待负责人决策；未改源码、未部署）。
- 负责人已确认：测试人员与负责人同处一个局域网；负责人电脑为唯一内测授权主机；只部署一套独立内测实例；使用全新独立内测数据库（不复用 U5-L2 合成数据）；不要求公网/正式域名/隧道；不建设正式生产运维体系；测试人员用分配账号登录；模型配置与费用沿用 `OD-02`。
- 方案结论：**取消 nginx**，改由授权服务内置 HTTPS（`node:https` + 现有 Express 应用；`internal-test` 仅在同时提供证书与私钥时允许 RFC1918 LAN 地址 + 非 8092 端口，独立端口 `8443`，与受保护实例 `8092` 并存不冲突）；私有内测 CA + 测试机显式信任（系统根存储或 `NODE_EXTRA_CA_CERTS`，绝不关闭校验）；手动启停、手动三文件冷备、三个真实账号。
- 推迟至正式发布准备阶段（不再是内测阻断）：nginx 反代与六路由白名单、Windows 服务化/自动恢复、正式 CA 与域名、公网/跨网段接入、自动备份与灾备、多管理员与审计体系、访问日志与告警、日志轮转、监控。
- 负责人待决：`D-RR-23`（批准 U5-L3A 内置 HTTPS 小工作包）、`D-RR-24`（证书来源与测试机信任方式）、`D-RR-19`/`D-RR-22`/`D-RR-04`/`D-RR-17`；建议关闭 `D-RR-18`/`D-RR-20`/`D-RR-21`。
- 本轮未改源码、未部署、未生成正式证书、未创建账号/租户/设备、未改数据库、未构建安装包、未执行 R4、未 commit/push。

```text
EVIDEO_V2_INTERNAL_TEST_LICENSE_MINIMAL_DEPLOYMENT_PLAN_COMPLETE_PENDING_OWNER_DECISION
```


---

## 43. U5-L3A 授权服务内置 HTTPS 实施状态回写（2026-12-24）

任务 `EVIDEO-V2-U5-L3A-MINIMAL-BUILT-IN-HTTPS-IMPLEMENTATION`（负责人已批准 `D-RR-23`）。本章只追加状态指针，不改写第 1–42 章历史结论；完整记录见 `docs/eVideoV2ReleaseReadinessInventory.md` §20 与 `docs/eVideoV2ImplementationPlan.md` 第二十七部分。

- 最终状态：`EVIDEO_V2_U5_L3A_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`（实施完成、等待负责人验收；未部署）。
- 实现：授权服务可选内置 HTTPS（证书/私钥成对、仓库外绝对路径普通文件、最低 TLS 1.2；`internal-test` 仅在有完整 TLS 配置时允许 RFC1918 LAN IPv4 + 非 8092 的高位端口；未配置 TLS 行为不变）；管理路由 `/api/license/admin/*` 增加服务端本机来源限制（非本机 404，Bearer 仍在）；生命周期脚本支持监听地址/端口/证书/私钥与 TLS 状态校验。
- 验证（开发机，bun 1.4.4）：61 + 4 + 39 + 4 + 3 项自动化通过，`licenseServiceSmoke.ts` ok，typecheck/build 冒烟 exit 0；证据 `verification/evidence/v2-u5-l3a-builtin-https-20261224/`（已 seal）。
- 未做：未部署、未监听 LAN、未生成或安装证书、未创建账号、未改数据库/防火墙、未构建安装包、未真实模型调用、未 commit/push；`D-RR-24` 仍未定案（T1/T1b 待负责人验证）；受保护实例 PID 9544 / `127.0.0.1:8092` 未受影响。

```text
EVIDEO_V2_U5_L3A_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE
```