# eVideo V2.0 受控内测发布准备总盘点

> **目录更名说明（2026-12-25）**：本文的盘点与回写记录发生在更名前，正文中的 `toonflow/...` 是当时的产品实现目录名。该目录已于 2026-12-25 更名为 `product/`（见[迁移记录](eVideoProductDirectoryRenameRecord.md)）。按"历史记录不改写"原则保留原文，未逐条替换路径。

任务编号：`EVIDEO-V2-RELEASE-READINESS-BASELINE-UPDATE`（负责人决策基线修订；修订自 `EVIDEO-V2-RELEASE-READINESS-INVENTORY`）

日期：2026-12-24（Asia/Shanghai）

最终状态：

```text
EVIDEO_V2_RELEASE_READINESS_BASELINE_UPDATED_PENDING_OWNER_REVIEW
```

性质：本轮只做只读调查与现有规划文档修订，不实施产品代码，不部署授权服务，不构建或修改安装包，不启动 U5-L3、U5-L4、R4、R5 或任何后续工程工作包，不调用真实模型，不 commit、不 push。本文件仍是 V2.0 受控内测发布准备的**唯一执行依据**；`docs/eVideoV2ImplementationPlan.md` 与 `docs/eVideoV2ProductStrategyAndRoadmap.md` 继续保留战略、决策和历史验收记录，只追加本轮指针与“旧建议作废清单”，不建立第二套平行规划。

---

## 修订记录（2026-12-24，本轮）

上一版（`EVIDEO-V2-RELEASE-READINESS-INVENTORY`，09:13–09:20 实测）在多处把“尚待负责人决策”的事项写成了开放选项。负责人本轮已明确以下五项决策（下称 `OD-01`–`OD-05`），本文件按新基线重写；与决策冲突的旧建议一律作废，不得恢复。

| 决策 | 已确认内容（不再讨论） | 本版落点 |
| --- | --- | --- |
| `OD-01` 内测账号与授权服务 | 使用负责人本地部署的授权服务；负责人创建并管理**三个**内测测试账号；测试人员用分配的账号登录 V2.0 内测安装包；一个用户只属于一个租户；每账号最多激活两台设备；必须联网登录和定期验证，断网进入受限状态；延续 U2–U4 用户体系与授权安全设计 | 第 5、8、9、10、12 节 |
| `OD-02` 模型配置与费用 | 测试人员**自行填写和配置**模型 Provider、API Key 等信息；模型配置页面及相关功能**属于本轮正式测试范围**（Provider 添加/编辑/删除、连接测试、模型发现、手动配置、凭据保存与恢复）；模型调用费用由负责人与测试人员线下沟通；**不要求**费用统计、预算管理、调用额度或费用限制；不得因此削弱现有凭据安全保护 | 第 3、6、7、8、11 节 |
| `OD-03` 真实模型与媒体能力 | 本轮内测**允许**真实 LLM、图片、视频、Vision、Transcription 等实际支持的能力；不再沿用“仅开放 Chat、禁止真实媒体”的限制策略；须检查 Provider 能力声明、模型配置、调用边界、实际执行与 UI 展示是否一致；**只开放实际接入并具备可靠调用链路的能力，不得虚构模型能力**；保留授权、Schema、工具白名单、用户确认、项目范围和副作用保护 | 第 3、4、6、8、11 节 |
| `OD-04` 安装、升级和回退 | V1 与 V2 独立安装并存、不互相覆盖；**V2 自身版本之间支持升级**；**V2 自身版本之间支持回退**；**不承诺** V1 原位升级为 V2；V1 项目兼容/导入与安装包升级是不同问题，不得混淆 | 第 2.3、4、8、9、12 节 |
| `OD-05` 测试占位内容清理 | 内测发布前清理用户可见和实际交付配置中的 Mock/Demo/Test/Placeholder 描述、测试模型/模拟 Provider/虚假能力/占位配置、测试账号/租户/地址遗留、UI/帮助/错误提示/设置页开发测试文案、API 与用户可见界面内部开发标识、安装包及默认配置中的测试遗留；内部自动化测试、测试夹具和开发诊断设施**可以保留**，不得为表面清理破坏工程测试能力 | 第 3、6、8 节 |

上一版清单中被本轮决策取代、已作废的旧建议（保留记录，不得恢复）：

1. 上一版 `D-RR-03` 的“BYOK 或受控测试凭据、费用上限、停止条件”默认方案 → 由 `OD-02` 取代：测试人员自填 Provider/API Key，费用线下沟通，不做费用上限/账单/额度功能。
2. 上一版 `D-RR-11` 的“保持 V2.0 受控内测全部禁止真实媒体”默认方案 → 由 `OD-03` 取代。
3. 上一版 `D-RR-02` 的“R5 语义待负责人定义（并装打开 V1 项目 vs 同身份覆盖升级）” → 由 `OD-04` 关闭：不做 V1 原位升级，只做 V2 自身版本升级/回退；V1 项目兼容/导入单列为独立问题（见 `D-RR-15`）。
4. 上一版 `D-RR-01` 的“R4 用真实 Chat 还是合成夹具” → 由 `OD-03` 关闭：R4 主路径使用测试人员配置的真实模型；合成模型只保留为内部工程测试能力，不作为交付默认配置（见 `RR-30`）。
5. 上一版 `RR-05`（外部内测用户真实 Chat 模型接入、费用与数据边界未确认）→ **关闭**，由 `OD-02` 决策替代；编号 `RR-05` 复用为“真实模型能力边界与执行策略修订”（见 8.1）。
6. 上一版“内部包名、`TOONFLOW_*`、`x-toonflow-*` 等有意保留，不应机械替换”的整体口径 → 由 `OD-05` 细化：**用户可见**的开源项目品牌遗留要清理；MIT 许可证/版权归属与纯技术标识的边界见 `D-RR-16`。

---

## 0. 结论摘要（先读）

1. **M5 已正式接受，但 V2.0 仍不具备受控内测交付条件。** M5 状态为 `EVIDEO_V2_PRODUCT_MATURITY_M5_ACCEPTED_WITH_KNOWN_LIMITATIONS`；该接受明确不表示正式发布条件成立（`docs/eVideoV2M5OwnerAcceptanceRecord.md` 第 1、5 节）。
2. **负责人已关闭范围性问题（`OD-01`–`OD-05`）。** 剩余未决事项只剩资源、参数、验收签署类（第 12 节），不再有“做不做、开放不开放”的方向性争议。
3. **当前工作树没有可交付的安装包。** R3 接受的 V2 包生成于 2026-12-21，早于 U2–U4 授权接入和 M1–M5；U5-2 的 `isolated` 机制包使用不可交付的测试地址，未安装、不可交付。必须按 U5-L4 重出 `internal-test` 包，其 `serviceUrl` 依赖 `OD-01` 的负责人本地授权服务最终地址。
4. **R4 尚未执行，且验收范围已扩大。** 除原“干净 Windows x64 至少三次独立功能黄金流程”外，还必须覆盖 `OD-02` 的模型配置页面全操作（Provider 添加/编辑/删除、连接测试、模型发现、手动配置、凭据保存与恢复）和 `OD-03` 的真实 LLM/图片/视频/Vision/Transcription 实际能力闭环与能力声明一致性。
5. **`OD-03` 与现行代码直接冲突，是本轮新增的最大 P0 工程缺口（`RR-05`）。** `toonflow/packages/modelCatalog/controlledExecution.ts` 的 `controlledBetaRealCapabilities` 只有 `["chat"]`，真实 `image`/`video`/`vision`/`transcription` 在请求发出前被 403 阻止，用户可见文案写“当前内测版本尚未开放真实图片和视频生成”；`generation.ts:320` 也按该策略断言。必须修订策略、文案与相关断言，并保持授权、Schema、工具白名单、用户确认、项目范围和副作用保护不变。
6. **不得虚构模型能力：当前真实适配器覆盖面有限（只读核对）。** `packages/modelCatalog/protocolRegistryA1.ts` 声明 `capabilityIds = chat/vision/image/video/transcription`，但适配器注册表中：`chat`、`vision` 有 `openai-completions`/`openai-responses`/`anthropic-messages` 三个真实协议适配器；`image`、`video` 的真实适配器只有 `kling-video` 协议（`klingImage`/`klingVideo`/`klingVideoOmni`），其余协议只有 `loopbackImage`/`loopbackVideo` 合成适配器；**`transcription` 只有能力 ID，没有任何适配器注册**。最终开放清单须按“有真实适配器且链路可验证”核实（`RR-05`、`RR-32`、`D-RR-14`）。
7. **`OD-05` 的清理对象在当前交付配置中确实存在（只读核对）。** 模型目录模板 `packages/modelCatalog/catalog.ts:66-69` 含 `demo-<api>`（名称“模拟 …”，能力 chat+vision）以及 `demo-image`“模拟图片”、`demo-video`“模拟视频”（loopback 适配器）；桌面端 `apps/desktop/src/syntheticLoopback.ts:101` 的 `seedSyntheticLoopbackCatalog` 会向模型目录写入 `eVideoSyntheticLoopback` 连接与 `eVideoSyntheticChat/Image/Video` 模型并设为默认；中文语言包含“测试模型”“测试模型 {0}”“模拟平台”“模拟会话过期”“模拟用户”“本机模拟连接失败。”等用户可见键。
8. **`OD-04` 与现行版本身份断言冲突。** `packages/assets/productProfile.ts` 的 `assertValidReleaseValues` 要求 V2 `version === "2.0.0"`，无法产出第二个 V2 版本；要验收 V2→V2 升级与回退，必须先修订版本策略（如 2.0.x 递增）且保持安装标识 `local.evideo.desktop.v2`、数据根 `%LOCALAPPDATA%\eVideoV2` 不变。
9. **M3、M4 不是已接受状态。** M3、M4 均为“已实施待负责人接受”；M4 报告明确记录负责人跳过 M3 真实桌面验收。M5 的接受范围只覆盖其已交付部分，不自动补签 M3/M4。
10. **当前阻断交付的是“最终制品 + 授权部署 + 真实模型/媒体闭环 + 占位清理 + 内测运营准备”。** 不重开 M0–M5，不启动 M6，不因已知限制自动产生新开发任务。

---

## 1. 当前整体状态

### 1.1 Git 与工作区基线（2026-12-24 09:35–09:40 实测，本轮重新核对）

| 项目 | 实测值 |
| --- | --- |
| 仓库 | `E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product` |
| 分支 | `V1.0.0.0_dev` |
| HEAD | `aeab5405adaf485846fe57a980b515734db00d8e`（2026-12-18 15:41:45 +0800，`docs(v2): 补充 V2 规划、编辑架构、路线图、审计与验收记录`；与上一版基线一致） |
| 上游 | `origin/V1.0.0.0_dev`；本地 remote-tracking 关系 ahead 9 / behind 0（未执行 fetch） |
| 工作区 | **112 个已跟踪文件修改（全部未暂存）+ 749 个未跟踪文件**；`git status --porcelain=v1 -uall` 共 861 行；`git diff --shortstat` = 112 files changed, 17991 insertions(+), 6956 deletions(-) |
| staged / stash / worktree | staged 0；stash 0；单 worktree（仅主工作树，无附加工作树） |
| 进行中的 Git 状态 | 无 merge / rebase / cherry-pick / revert / bisect；`git ls-files -u` 0 条冲突；无 `.git/index.lock` |
| 并发修改观察 | 本轮开始前最后一次仓库写入为 09:20:19（本盘点文件上一版）；未发现 09:21 之后的新写入，未观察到其他开发者或 Codex 会话在本轮窗口内写入；本轮仅修改 3 份规划文档（第 13 节），未触碰其余 108 个已改跟踪文件与 749 个未跟踪文件。该结论只覆盖本轮窗口，不代替负责人对未提交工作归属的确认。 |
| 既有本机运行态 | 一个 U5-L2 隔离 `internal-test` License Server 进程仍在运行：PID 9544，`D:\DevHome\.bun\versions\1.4.4\bun.exe` 运行 `toonflow\apps\licenseServer\src\index.ts`，仅监听 `127.0.0.1:8092`，启动于 2026-12-23 15:34:14。本轮未停止、未重启、未修改其数据目录。**该实例是 U5-L2 的隔离回环实例，不是 `OD-01` 的内测授权服务部署。** |
| 其他进程 | 未发现 electron、eVideo 桌面进程或构建进程；系统中其他 node / python / node_repl 进程与本仓库无关；未发现其他授权服务监听端口 |
| 工具链 | 仓库锁 `bun@1.4.4`；PATH 上的 Bun 1.3.13 不得用于本仓库验证/构建；Node v24.19.0 仅用于既有 Node 策略测试 |

**重要口径**：HEAD 未变不等于工作树等于 HEAD。当前大量 R1–R3、U2–U5、M1–M5 成果仍是未提交/未跟踪状态；本盘点按“当前工作树源码（含未提交修改）”判断代码现状，不把任何未提交成果当成已进入干净发布基线。本轮相对上一版基线多出的 1 个未跟踪文件未发现对应写入事件（无 09:21 之后的文件 mtime），按计数差异登记，不作为并发修改证据。

### 1.2 证据完整性只读核对

- 本轮**未重跑** manifest 校验，也未写入 `verification/`；沿用上一版 09:13–09:18 的只读结果：`verification/evidence/` 36 个目录，31 个带 `evidence-manifest.json`，其中 30 个 `ok=true`；唯一异常是 pre-V2 历史目录 `wp07-verifiable-tools-20261217`（`extra: ["01-prepared-desktop-home.png"]`）；5 个历史目录无 manifest。
- 本轮未新增、未覆盖、未重封任何证据目录或 `out/` 制品。

### 1.3 当前整体判断

**状态：V2.0 受控内测发布准备未完成；负责人决策已落定，等待按新基线重新排程与授权实施。**

产品能力已形成“真实 Chat LLM → Creative Plan → 用户确认 → 项目/镜头/素材 → EditPlan → FFmpeg 成片 → 预览/另存/定位/ZIP → 重启恢复”的纵向切片，但**最终交付形态**仍未成立：

- 没有包含当前全部代码的最终安装包；
- 没有在干净 Windows x64 上完成 R4 三次黄金流程；
- 没有完成 `OD-01` 的授权服务部署（U5-L3）与 U5-L4 最终内测包；
- 没有按 `OD-03` 打开真实媒体能力，受控内测策略仍只放行 `chat`；
- 没有按 `OD-05` 清理测试占位模型、合成回环种子、用户可见“模拟/测试”文案与开源品牌遗留；
- 没有完成 R5 的 V2→V2 升级/回退验收和 R6 的发行说明；
- 没有面向内测用户的三个账号交付、模型配置、反馈、诊断、备份和更新/回滚运营材料。

---

## 2. M0–M5 阶段状态

### 2.1 产品成熟度 M0–M5

| 阶段 | 范围摘要 | 正式状态 | 依据与说明 |
| --- | --- | --- | --- |
| M0 | 负责人决策：真实 LLM 为正式创作入口、Chat 与媒体能力隔离、R2 策略修订、M1 范围等 | `EVIDEO_V2_PRODUCT_MATURITY_M0_DECISIONS_ACCEPTED`（决策已接受，不是产品构建验收） | `docs/eVideoV2ProductMaturityBaseline.md` 第 14 节；`docs/eVideoV2ImplementationPlan.md` 第 14 部分。原 R2 历史验收保留。 |
| M1 | 真实 Chat LLM 接入、受控工具调用、Creative Plan → 确认 → 项目持久化 | **已完成且已接受**：`EVIDEO_V2_PRODUCT_MATURITY_M1_ACCEPTED_WITH_KNOWN_LIMITATIONS` | `docs/eVideoV2M1RealLlmCreativeAgentReport.md`；`verification/evidence/v2-m1-real-llm-creative-agent-20261223/`。验收时点的“真实图片/视频仍禁止”是当时策略状态，已被 `OD-03` 修订，历史状态不改写。 |
| M2 | 计划卡产品化、确认流程、计划替代关系、用户可见版本与内部 revision 分离、受限步骤反馈 | **已完成且已接受**：`EVIDEO_V2_PRODUCT_MATURITY_M2_ACCEPTED_WITH_KNOWN_LIMITATIONS` | `docs/eVideoV2M2PlanCardProductizationReport.md`；`verification/evidence/v2-m2-plan-card-productization-20261223/`。 |
| M3 | 只读项目内容视图、主画布内容展示、动态空态与下一步、对话/工程联动、基础 UI 体验 | **已实施待接受**：`EVIDEO_V2_PRODUCT_MATURITY_M3_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`；**未正式接受** | `docs/eVideoV2M3ProjectContentWorkspaceReport.md`；M4 报告第 11 节第 7 条明确“负责人跳过真实桌面验收”；M5 只接受其已交付部分，不等于补签 M3。 |
| M4 | 品牌/文案/i18n、通知标题、错误反馈、模型限制提示、剪辑计划卡产品化、版权许可保护 | **已实施待接受**：`EVIDEO_V2_PRODUCT_MATURITY_M4_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`；**未正式接受** | `docs/eVideoV2ProductMaturityM4Report.md`；`verification/evidence/` 无 M4 独立验收目录。M4 的剪辑计划卡/品牌/i18n 仍需负责人验收或书面豁免；M4 的模型限制提示文案将随 `OD-03` 修订（第 6 节）。 |
| M5 | 首次进入、计划与素材表达、本机视频登记、成片与渲染状态、恢复/中断 UX、Interactive Onboarding | **已完成且已接受，附已知限制**：`EVIDEO_V2_PRODUCT_MATURITY_M5_ACCEPTED_WITH_KNOWN_LIMITATIONS` | `docs/eVideoV2M5OwnerAcceptanceRecord.md`；`docs/eVideoV2ProductMaturityM5Plan.md` 第 13 节；六个 M5 证据目录 manifest 校验通过。已知限制见第 3、6、8 节。 |

### 2.2 既有产品/发布阶段状态（不重开）

- A1、A2、C1（设计输入）、C2、C3、第二阶段 E2E、M0 迁移恢复、R1、R2、R3 已接受并冻结，不重开。R2 的**历史验收**保留，但其“只开放 chat、禁止真实媒体”的策略边界已被 `OD-03` 修订，修订本身作为新工作项 `RR-05`，不重开 R2 历史结论。
- C2/C3 剪辑能力为 `EVIDEO_V2_EDITING_CAPABILITY_ACCEPTED_WITH_KNOWN_LIMITATIONS`；其证据是开发机、隔离目录、合成输入/回环合成 Chat，不等同干净机/正式 NSIS 验收。
- R4、R5、R6 无新增验收记录，仍未完成；按 U5-2 决策记录 D-17，后续 R4/R5/R6 与 U5 总体验收合并组织，但不改变其未完成状态。R5 的口径已由 `OD-04` 确定（见 4.1）。
- 用户体系：U1 决策关闭完成（等待负责人审阅）；U2、U3、U4 已接受并冻结；U5-2、U5-L1 已交付待接受；U5-L2 工程准备完成但人工项待负责人；U5-L3（负责人本地授权服务部署）/L4/L5 未实施；U5-P1/P2/P3 独立延后。

### 2.3 规划记录中的过时、重复或相互矛盾处（本轮重新核对）

以下为已有文档的历史记录/口径问题；本轮不改写历史验收结论，只登记收口方式。第 5–8 项已被负责人决策关闭或改写。

1. **实施计划顶部第 5 行仍保留 2026-12-18 的“R1–R6 均尚未完成”**；后续第 10 行和 7.3 已记录 R1–R3 接受冻结。当前以“R1–R3 已接受、R4–R6 未完成”为准，顶部历史句只作历史记录。
2. **实施计划 13.3 的 M5 表仍写“授权构建一次 → R4（干净机 3 次黄金流程）”**，并写 M6=R5/R6、M7=U5-L3/L4/L5。该表是产品成熟度基线阶段的旧建议，已被实际 M1–M5 实施范围和 M5 验收取代，不是当前工作包定义。
3. **M3、M4 未正式接受，但 M5 已接受。** M5 的接受范围包含基于 M3/M4 已交付能力的部分；这不等于负责人已补签 M3/M4。仍需负责人明确接受、吸收或书面豁免（`D-RR-06`）。
4. **R4 名称漂移**：原 4.4 将 R4 定义为“功能黄金流程”；后续若干 M3/M4/M5 报告和摘要把“隔离构建、工程安全验证、正式安装包与干净机验收”也称作 R4。实际应拆开：**R3=构建与安装工程；R4=干净机功能黄金流程**。本盘点采用原 4.4 定义。
5. **R4 的“合成 Chat”与 M0 决策冲突 → 已由 `OD-03` 关闭**：R4 主路径使用测试人员配置的真实模型（LLM 及实际接入的图片/视频/Vision/Transcription）；合成模型只保留为内部工程测试能力，不得出现在交付默认配置中。
6. **R5 的“同身份 V1→V2 升级”与 R3 独立身份冲突 → 已由 `OD-04` 关闭**：V1/V2 独立安装并存、不互相覆盖；V2 自身版本之间支持升级与回退；不承诺 V1 原位升级；V1 项目兼容/导入单列为 `D-RR-15`。R3 的独立身份 `local.evideo.desktop.v2` 不变。
7. **U5-L2 报告未回写主计划/路线图**：`docs/eVideoV2U5L2LocalDesktopAcceptanceReport.md` 已记录工程准备与自动化结果，但实施计划 12.2 仍写 U5-L2“未执行”，路线图只到 U5-L1。当前状态以 U5-L2 报告为准，且人工项仍待负责人。
8. **U4 报告正文仍写待验收，U5 报告记录负责人已接受**：`docs/eVideoV2U4LocalServerLicenseEnforcementReport.md` 第 1 节保留历史状态；`docs/eVideoV2U5DeploymentReadinessReport.md` 第 2 节记录 `EVIDEO_V2_U4_ACCEPTED_WITH_KNOWN_LIMITATIONS`。不重开 U4，后续状态汇总引用后者。
9. **R3 报告最终状态仍为“待负责人审阅”，后续计划记录已接受并冻结**：历史报告不改写与后续接受记录并存，不构成回退。
10. **R2 修订策略与 `OD-03` 冲突（本轮新增）**：`controlledExecution.ts` 只放行 `chat`，提示“当前内测版本尚未开放真实图片和视频生成”；`docs/eVideoV2M1RealLlmCreativeAgentReport.md`、M4 报告、路线图第 33/36 章等均以“真实媒体禁止”为结论。这些是当时策略的真实记录，保留不改写，但不再是交付目标；修订工作记为 `RR-05`，修订后须同步策略、文案、断言与验收用例。
11. **M4 的“内部标识有意保留”与 `OD-05` 的清理要求存在口径差（本轮新增）**：需区分（a）用户可见的开源项目品牌/开发测试残留 → 清理；（b）MIT 许可证、版权归属、第三方许可声明 → 必须保留；（c）纯技术标识（内部包名、协议头、环境变量、`local.evideo.desktop.v2` 等）→ 默认保留，除非出现在用户可见界面。边界见 `D-RR-16`。
12. **V2 版本固定为 `2.0.0` 与 `OD-04` 的 V2→V2 升级/回退冲突（本轮新增）**：`productProfile.ts` 的 `assertValidReleaseValues` 拒绝 `2.0.0` 以外的 V2 版本；不修订就无法产出第二个 V2 版本做升级/回退验收。修订需保持 `installIdentifier`、安装包前缀、数据根与版本 major 不变（`D-RR-07`）。
13. **上一版清单自身的旧建议作废**：`D-RR-01/02/03/11` 与 `RR-05` 旧文已由 `OD-01`–`OD-05` 取代（见修订记录）。

---

## 3. 产品核心能力矩阵

状态口径：**已完成且已接受 / 已实施待接受 / 已实施待验证 / 未实施 / 已知限制 / 可延后**。代码与测试存在不等于最终安装包已验收。

| # | 能力 | 代码、测试与证据依据 | 当前状态 | 已知限制 / 缺口 | 发布准备标记 |
| --- | --- | --- | --- | --- | --- |
| 1 | 真实 LLM 对话与 Creative Plan | `toonflow/apps/server/src/utils/ai/chatV2.ts`；`utils/creativeRuns.ts`；`agent/tools/creative.ts`；`packages/modelCatalog/controlledExecution.ts`；`verification/m1RealChatAgent.test.ts`（6 pass）；`verification/m1RealChatAcceptance.ts`；M1 报告 | **已完成且已接受（M1，附限制）**。真实 Chat 为正式入口；Creative Plan v2 可提交、确认、执行并写入 `project.json`。 | 验收时点仅开放真实 `chat`；`OD-03` 后范围扩大到真实媒体，但策略代码尚未修订；用户需自行配置可用真实 Chat 模型；模型是否把媒体步骤放进计划取决于模型与提示词；M1 验收不等同当前安装包/干净机验收。 | 不重开 M1；当前包内验收归入 R4（`RR-03`）；策略修订 `RR-05`。 |
| 2 | Agent 工具调用与安全控制 | `agent/tools/creativePolicy.ts`（只读白名单、禁用通用 `ffmpeg`/`ffprobe`、受治理会话）；`agent/tools/index.ts`；`governAgentTools`/`allowsAgentToolExecution`；`controlledExecution.ts`；R2 证据 `v2-r2-controlled-model-safety-20261218/` | **已完成且已接受（M1/R2，附限制）**。模型不能作为权限依据；Creative Plan 只提交，不自动执行；批准后按步骤执行；U4 授权检查独立。 | 受控内测策略当前仍阻止全部真实媒体；`OD-03` 要求开放实际接入能力，**但保留授权、Schema、工具白名单、用户确认、项目范围和副作用保护**；本机管理员可改客户端（不声称绝对防破解）；`pluginServer` 绑定 `0.0.0.0` 观察项未改变；授权失效不会立即取消已启动任务。 | 不重开；安全边界在 U5-L3/L4/R4 只做回归；`RR-05` 不得削弱任何保护。 |
| 3 | 计划卡与项目内容视图 | `components/agent/creativePlanCard.vue`；`pages/workspace/panels/content/projectContentWorkspace.vue`；`lib/projectContentState.ts`；M2 测试 5 pass；M3 测试 9 pass；M5 测试 15 pass；M3/M4/M5 报告 | 计划卡 **已完成且已接受（M2）**；项目内容视图 **已实施待接受（M3）**；成片状态展示 **已接受（M5 已实施部分）**。 | 项目内容视图只读，不含基本编辑；角色/场景只有单个 `description` 字段；镜头不记录单独生成状态；素材无尺寸/时长元信息；成片状态轮询只在内容视图可见时每 2 秒一次；后台刷新依赖焦点回归/手动刷新；M4 剪辑计划卡最终关闭仍待真实桌面验收；真实媒体步骤的结果展示需按 `OD-03` 复核。 | M3/M4 负责人接受或吸收（P1）；不重新实施。 |
| 4 | 故事、角色、场景、镜头 | `toonflow/apps/server/src/utils/project/schema.ts`；`utils/project/index.ts`；M1 Creative Plan 写入工具；M3 内容视图；`verification/m1RealChatAgent.test.ts`、`m3ProjectContentWorkspace.test.ts`、`projectModel.test.ts` | 写入路径 **已完成且已接受（M1）**；查看路径 **已实施待接受（M3）**。故事/角色/场景/镜头已进入统一 `project.json`。 | 项目内容视图不提供编辑；V2 工程与 V1 故事板/画布仍是两套数据，无双向同步（D04 明确延期）；角色/场景设定字段少；镜头无独立生成状态；V1 项目在 V2 中打开属 `D-RR-15`，与安装包升级无关。 | 功能不重做；R5 只验证 V2 自身升级/回退不改写用户数据。 |
| 5 | 本机素材登记 | `lib/localVideoRegistration.ts`；`pages/workspace/panels/content/localVideoRegisterDialog.vue`；`PUT /api/workspaces/files/write` 独占写入；`POST /api/project/registerAsset`；M5 报告与测试 15 pass | **已完成且已接受（M5）**。单个本机视频 ≤100 MB，独占写入、避让同名、不覆盖、失败清理、并发/重复/无效反馈。 | 不是完整素材管理器：无批量、改名、删除、标签、尺寸/时长元数据；不替代模型生成素材（`OD-03` 的真实媒体产物走各自链路）。 | 不重开；已知限制。 |
| 6 | 剪辑计划与 EditPlan | `lib/editModel.ts`；`components/agent/editPlanCard.vue`；`utils/editing/compiler.ts`、`renderJobs.ts`；`verification/editing.test.ts`（12 pass）、`editingC3.test.ts`（4 pass）；C2/C3 证据 | 核心剪辑工程 **已完成且已接受（C2/C3，附限制）**；M4 剪辑计划卡产品化 **已实施待接受**；M5 成片状态已实施部分被接受。 | 单视频轨、按序 trim/concat、固定 `contain` 画幅、固定 H.264/AAC MP4；无变速、转场、多轨、字幕/水印、关键帧、混音、代理媒体、独立 Timeline；取消为终态；重试使用新 job/新路径；M4/M5 剪辑路径未完成真实桌面验收。 | 核心不重开；M4 验收与 M5 当前构建桌面复验（P1）；R4 必测。 |
| 7 | FFmpeg 渲染 | `utils/editing/renderJobs.ts`；`utils/ffmpeg/index.ts`；`utils/editing/ffmpegPolicy.ts`；C2/C3 测试；`verification/evidence/editing-c2-20261217/`、`editing-c3-20261217/` | 核心 **已完成且已接受（C2/C3，开发机）**；M5 自动刷新/成片状态 **已实施部分被接受**；当前安装包未验收。 | 只验证开发机隔离目录/合成输入；当前包未验证；M5 自动刷新和成片面板未完成真实桌面验收；授权失效不中途终止已启动 FFmpeg；没有专业剪辑能力；`OD-03` 后真实模型生成的素材需经剪辑/渲染闭环验证。 | 不重开；当前构建桌面复验与 R4（P1/P0）。 |
| 8 | 成片预览、另存、定位和 ZIP 导出 | `pages/workspace/panels/content/projectOutputPanel.vue`；`lib/projectEditOutputs.ts`；`components/agent/editPlanCard.vue`；`utils/project` 导出；C3 证据 `editing-c3-20261217/`（15 张截图） | 核心 **已完成且已接受（C3，开发机）**；M5 集成面板 **已实施部分被接受**。 | 无本地 ZIP 导入 UI；Creative Plan/renderJob 运行历史不随 ZIP 携带；无平台预设/批量交付；M5 成片面板、另存/定位/ZIP 路径未完成真实桌面验收；当前包未验。 | 不重开；M5 桌面复验与 R4（P1/P0）。 |
| 9 | 项目刷新、重启和中断恢复 | `utils/editing/renderJobs.ts`（`reconcileRenderJobs`、`finalizing`、`retryRenderJob`）；`utils/project/processLock.ts`；M0 迁移修复；M5 WP4；M5 10.7 真实桌面跨进程恢复证据 | M0/C2/C3 **已完成且已接受**；M5 中断提示/离开确认/10.7 恢复 **已完成且已接受（M5）**。 | `UNKNOWN` 不自动重复提交；中断任务不自动重跑；M5 10.7 只覆盖导览状态恢复，不等于剪辑/渲染中断路径在当前构建已验；授权失效不取消已启动任务；后台渲染状态依赖轮询/焦点/手动刷新。 | 核心不重开；M5 剪辑/渲染恢复归入当前构建复验（P1）和 R4。 |
| 10 | Interactive Onboarding | `components/tour/TourHost.vue`；`lib/tour/{types,state,campaigns,controller,lock,index}.ts`；`components/studio/guideBook.vue`；M5 测试 15 pass；M5 证据 | **已完成且已接受（M5，附限制）**。home/workspace/plan/edit 四个 campaign；设备级持久化；异常中断恢复；组合式交互锁。 | campaign 锚点占用冲突可能不补播；导览期间页面内关闭按钮被交互锁拦截；首页文件夹记忆和导览状态不跨设备同步；plan/edit 依赖真实计划卡；不覆盖 V1 画布节点；无具体功能更新 campaign；导览文案不得含测试/占位描述（`OD-05`）。 | 不重开；已知限制可 P2/P3 迭代。 |
| 11 | **模型配置中心**（Provider 添加/编辑/删除、连接测试、模型发现、手动配置、凭据保存与恢复） | `packages/modelCatalog/{catalog,catalogV2,catalogOperations,protocolRegistryA1,controlledExecution}.ts`；`apps/desktop/src/{modelCatalogStore,modelCatalogBridge,modelCatalogDataMigration,modelCatalogAcl}.ts`；`apps/web/src/components/settings/panels/modelCatalog/{catalogPanel.vue,providerDrawer.vue,modelEditorDrawer.vue,catalogPreview.ts}`；`verification/` 模型目录相关测试与 ACL 证据 | **已实现、已接受（A1/A2 与后续），本轮按 `OD-02` 纳入正式测试范围**；当前安装包/干净机上的完整操作验收**未做**。 | 目录模板内置 `demo-*`/“模拟 …” 占位模型与 loopback 适配器（`catalog.ts:66-69`）；桌面端 `syntheticLoopback.ts:101` 自动种入 `eVideoSyntheticLoopback` 连接与合成模型并设为默认——与 `OD-05` 冲突；模型发现/连接测试对内测用户的可用性未在真实包上验收；凭据删除、恢复、跨设备行为需回归（`RR-33`）。 | **正式验收范围（P0 `RR-32`）**；占位清理 `RR-30`；安全回归 `RR-33`。 |
| 12 | **真实图片 / 视频生成** | `protocolRegistryA1.ts` 适配器注册：`klingImage`/`klingVideo`/`klingVideoOmni`（`kling-video` 协议，真实）；其余协议仅 `loopbackImage`/`loopbackVideo`（合成）；`apps/server/src/utils/media/generation.ts:320`；`packages/modelCatalog/catalog.ts:61-69` | **代码具备适配器与能力声明，但受控内测执行策略阻止（`controlledBetaRealCapabilities` 仅 `chat`）**；按 `OD-03` 须开放实际接入能力。 | 真实适配器只有 `kling-video` 协议；非 Kling 协议的图片/视频只有合成回环适配器，**不得**向用户宣称为真实能力；真实调用涉及外部计费与数据外发，由负责人与测试人员线下安排（`OD-02`）；工具白名单/用户确认/项目范围/副作用保护不变。 | **P0 `RR-05`（策略修订）+ `RR-32`（验收）**；能力声明一致性见 `D-RR-14`。 |
| 13 | **Vision（识图）** | `protocolRegistryA1.ts`：`openaiCompletions`/`openaiResponses`/`anthropicMessages` 均注册 `capabilityId: "vision"` 适配器；`controlledExecution.ts` 受控内测白名单不含 `vision` | **适配器已注册，受控内测策略阻止**；按 `OD-03` 属可开放候选（须实测链路可靠）。 | 实际识图输入路径、模型能力声明与 UI 展示一致性未验收；`vision` 在 `demo-*` 占位模型能力中被声明，清理后不得以占位模型冒充。 | **P0 `RR-05` + `RR-32`**。 |
| 14 | **Transcription（转写）** | `protocolRegistryA1.ts` 仅声明 `capabilityIds` 含 `transcription`，**无任何适配器注册**；`apps/server/src/utils/media/tasks.ts:45` 接受 `transcription` 能力枚举；`generation.ts:320` 对 `audio` 映射到 `transcription` | **无真实调用链路**（只读核对结论）；按 `OD-03`“不得虚构模型能力”，当前**不具备开放条件**。 | 需要二选一并在 UI/文档/能力声明中如实体现：补齐真实转写适配器与链路，或明确标注不支持且不在界面声明该能力；不得以合成/占位实现冒充。 | **P0 `RR-05` 的核实项；`D-RR-14`**。 |
| 15 | **交付配置与文案的测试占位内容** | `catalog.ts:66-69`（`demo-*`、`模拟 …`、`demo-image`、`demo-video`）；`apps/desktop/src/syntheticLoopback.ts`（`seedSyntheticLoopbackCatalog`）；`packages/i18n/src/locales/zhCn.json`（“测试模型”“测试模型 {0}”“模拟平台”“模拟会话过期”“模拟用户”“本机模拟连接失败。”等）；`controlledExecution.ts` 的“尚未开放真实图片和视频生成”提示；`licenseService.internal-test.template.json`（`serviceUrl: ""` 占位、`environment: internal-test`） | **未清理（`OD-05` 新工作项）**。 | 需清理用户可见与交付配置的测试/占位内容、测试账号/租户/地址遗留、API 与 UI 内部开发标识、安装包与默认配置测试遗留、开源项目品牌遗留；**保留**内部自动化测试、测试夹具、开发诊断设施、MIT 许可与版权归属。 | **P0 `RR-30`**。 |

**重点登记（M5 特别事项）**：M5 的接受范围是“成片与作品状态展示的已实施部分”，不是“剪辑、渲染、成片预览和导出闭环已完成真实桌面验收”。M5 第二轮复测报告第 1 节明确 `6.x / 7.x / 9.4 剪辑与成片 = NOT TESTED`；第 6 节明确缺可用剪辑/渲染夹具。该闭环必须在发布准备阶段独立复验（`RR-06`），并作为 R4 的前置证据。`OD-03` 后该闭环还需覆盖真实模型生成的素材。

**重点登记（`OD-02`/`OD-03` 带来的验收范围变化）**：上一版把“模型配置指南”只当作文档缺口、把“真实媒体”列为明确不做。本轮起，模型配置页面（第 11 行）与真实 LLM/图片/视频/Vision/Transcription（第 12–14 行）都是**正式测试与验收对象**；验收必须同时核对“Provider 能力声明 → 模型配置 → 调用边界 → 实际执行 → UI 展示”五处一致，任何一处把占位/合成能力说成真实能力都算缺陷。

---

## 4. R4 与安装/发布工程缺口

### 4.1 口径（按 `OD-03`、`OD-04` 修订）

- **R3（构建和安装）**：正式构建、独立 V2 版本/构建身份、NSIS 安装包、干净 Windows x64 安装、内置 FFmpeg/WebView2/运行依赖验证。R3 已接受并冻结，不变。
- **R4（功能黄金流程）**：干净 Windows x64 环境至少三次独立完成“安装 → 用分配的内测账号登录 → 配置真实模型 Provider（添加/连接测试/模型发现/手动配置/保存凭据）→ 新建工程 → 真实 LLM Chat → Creative Plan v2 → 审批 → 真实图片/视频（实际接入的能力）→ Asset 登记 → EditPlan → 审批 → FFmpeg 渲染 → 播放 → 另存 → 工程导出 → F5/关闭重启/恢复 → 退出登录/断网受限/恢复”，并验证工程隔离、素材完整性、能力声明与 UI 展示一致。R4 尚未执行。**合成模型不再作为 R4 主路径**（`OD-03`）。
- **R5（V2 自身升级与回退）**：按 `OD-04` 重新定义——**V2 自身版本之间支持升级，V2 自身版本之间支持回退**；V1 与 V2 独立安装并存、互不覆盖；**不承诺 V1 原位升级为 V2**；V1 项目兼容/导入是独立问题（`D-RR-15`），不得与安装包升级混淆。R5 尚未执行，且受 `productProfile.ts` 版本固定断言阻塞（第 2.3 节第 12 项）。
- **R6（发行说明）**：仍未完成；内容需按新决策扩围（真实模型/媒体能力与限制、三账号与授权/断网受限、V2→V2 升级与回退、占位清理说明、签名状态）。

因此，本节同时列出“R3 留下的当前树构建/安装缺口”和“R4/R5/R6 尚未执行的发布门禁”，不把 R3 的工作误称为 R4。

### 4.2 已做、未做与历史证据

| 项目 | 已做/历史证据 | 当前缺口 | 状态 / 优先级 |
| --- | --- | --- | --- |
| 独立 V2 产品身份与版本 | R3A 与 R3 数据路径修复：`eVideo V2`、`2.0.0`、安装标识 `local.evideo.desktop.v2`、`%LOCALAPPDATA%\eVideoV2\data`、V1/V2 数据根独立；`packages/assets/productProfile.ts` | 当前工作树未重出正式包；需确认新包版本/构建身份/哈希与 R3 冻结值一致且不覆盖 R3 旧包；**V2 版本被 `assertValidReleaseValues` 固定为 `2.0.0`，需按 `OD-04` 支持 2.0.x 递增** | 身份/路径已完成且已接受；版本策略待修订（P0 `RR-04`） |
| 构建工具链 | Bun 1.4.4、Electrobun 2.0.5、NSIS 3.13；`apps/desktop/scripts/build.ts`、`packageWindows.ts`；U5-2 机制构建证据 | 无当前树最终构建收据/哈希；不得在主工作区直接运行 Electrobun（R3 曾清理旧安装包，已接受为永久事故记录） | 工具链已具备；当前构建未实施（P0） |
| 正式 NSIS 安装包 | R3 V2 `out/r3DataPathFixArtifacts/20261221-154000/v2/eVideo-V2-Setup-2.0.0-Offline.exe`，445,582,616 字节，SHA-256 `613917bd…1642f3`；V1 包 445,588,629 字节 | 该 V2 包生成于 12-21，**早于 U2–U4 授权接入与 M1–M5**，不含当前能力；U5-2 机制包 445,594,713 字节、`isolated` 地址、NotSigned、未安装、不可交付 | 旧包历史有效；当前树交付包未实施（P0 `RR-01`） |
| 首次安装、安装路径与权限 | R3 Windows Sandbox A/B/E 通过（旧包）：V2 安装到 `%LOCALAPPDATA%\local.evideo.desktop.v2\stable`，`RequestExecutionLevel user`，独立卸载键/快捷方式/清单；`installer.nsi:50-52,198-214` | 新包未在干净环境首次安装；未验证当前包权限/路径/快捷方式/卸载键/身份一致性 | 旧包已验；新包待验（P0） |
| V1/V2 并存 | R3 Sandbox A/B/E 通过（旧包）：V1/V2 独立安装目录、卸载键、数据根；可同时启动、分别关闭重启；互不覆盖 | 新包未复验；V1/V2 并装下 U3/U4 授权、DPAPI 凭据与当前功能未验证 | 旧包已验；新包待验（P0 `RR-04`） |
| 升级/覆盖安装 | R3 E2 重装 V2（旧包）成功并保留用户数据；同 V2 身份重装保留 `<INSTDIR>\data` 与 `%LOCALAPPDATA%\eVideoV2` | **V2→V2 版本升级未验证**（且被 2.0.0 固定断言阻塞）；**V2→V2 回退未验证**；V1→V2 原位升级**不是目标**（`OD-04`） | 旧包部分已验；V2→V2 未实施（P0 `RR-04`） |
| 卸载与用户数据保留 | R3 E1/E2/E3（旧包）正常卸载保留 `<INSTDIR>\data` 与 `%LOCALAPPDATA%\eVideoV2`，重装恢复；`installer.nsi:443-448` 始终保留受保护根；D-11 已决定保留授权凭据 | 新包普通卸载/重装未验证；勾选“同时删除用户数据”分支 B4 未做；卸载界面只写“模型配置中心的本地配置和凭据数据始终保留”，未明确授权凭据也保留 | 旧包部分已验；新包待验（P1 `RR-18`） |
| 干净环境安装 | R3 在全新 Windows Sandbox 内真实安装、启动、身份核验、数据落点、项目互斥、双向卸载通过（旧包）；R3 前两次环境阻断记录保留 | 当前工作树没有干净机/沙箱安装证据；R4/R5 所需的干净 Windows x64 资源需负责人提供/确认（`D-RR-08`） | 旧包已验；当前树未实施（P0） |
| 依赖与运行环境 | R3 旧包离线安装包含 Bun/FFmpeg/FFprobe/WebView2 物料；`packageWindows.ts` 校验版本/哈希/签名；安装器检查 x64/磁盘/路径/运行进程 | 新包未验证内置 Bun/FFmpeg/WebView2 在当前树可用；U5-L4 需验证 `internal-test` 配置注入后包仍可启动、授权可用；`OD-02`/`OD-03` 后测试机需能访问测试人员自选的模型服务（外网边界由负责人与测试人员线下约定） | 旧包已验；新包待验（P0） |
| 签名、版本身份、产品名、包/应用一致性 | 产品名 `eVideo V2`、版本 `2.0.0`、安装标识 `local.evideo.desktop.v2`；`packageWindows.ts` 校验归档 manifest/Assembly 版本/最终包配置；`productIdentity.ts` 启动时校验 `Resources/version.json`；R3 包 NotSigned | 签名决策未定（D-09）；当前包未生成；需核对最终 `.exe` PE 版本、安装清单、包内 `version.json`、`licenseService.json`、哈希/收据；`supportsAutoUpdate:false`，Windows 内测版不提供自动更新（`desktop/src/index.ts`） | 身份规则已实现；签名/版本策略待决策（`D-RR-07`） |
| 正式交付物完整性 | R3 旧包/哈希/证据存在；U5-2 机制包断言通过但仅机制验证 | 当前无最终 `internal-test` 包、无当前包 SHA256SUMS/receipt/manifest、无发行说明、无最终 U5 验收记录；R3 旧包不能被当作当前交付物 | 未实施（P0 `RR-01`） |
| R4 功能黄金流程 | 无 R4 专属实现、报告或证据目录；C2/C3/E2E 的开发机证据不能替代 R4 | 干净 Windows x64 至少 3 次独立完整流程未执行；必须包含 `OD-02` 模型配置页面操作、`OD-03` 真实模型/媒体闭环、M5 剪辑/渲染/成片路径、授权登录/断网受限 | 未实施（P0 `RR-03`） |
| R5 V2 自身升级与回退 | 只有 `projectModel.test.ts` 的旧项目无 `project.json` 只读兼容等代码级测试；R3 旧包 V1/V2 并装与同身份重装证据 | 需第二个 V2 版本（2.0.x）与回退路径；V2→V2 升级保留数据/凭据/项目、V2→V2 回退后旧版本仍可启动、卸载保留、重装恢复、无残留进程均未验证 | 未实施（P0 `RR-04`）；口径已定 |
| R6 发行说明 | 无当前 V2 内测发行说明 | 必须披露：V1/V2 独立并存且数据不同步、不做 V1 原位升级、V2→V2 升级/回退方式、运行历史不随 ZIP、无 ZIP 导入 UI、真实模型/媒体开放清单与限制、模型配置与凭据保留口径、三账号与授权/断网/两台上限、最小单轨剪辑限制、占位清理说明、签名状态 | 未实施（P1 `RR-10`） |

### 4.3 当前制品盘点（只读，本轮未新增任何制品）

| 制品 | 路径 | 大小 / 时间 | 判定 |
| --- | --- | --- | --- |
| R3 V2 安装包 | `out/r3DataPathFixArtifacts/20261221-154000/v2/eVideo-V2-Setup-2.0.0-Offline.exe` | 445,582,616 字节；2026-12-21 15:49:24 | 历史 R3 验收包，**不代表当前工作树**；不得作为最终内测包 |
| R3 V1 安装包 | `out/r3DataPathFixArtifacts/20261221-154000/v1/eVideo-Setup-1.0.0-Offline.exe` | 445,588,629 字节；2026-12-21 15:44:50 | V1 对照/历史包；不得被覆盖 |
| U5-2 机制包 | `out/u5-2MechanismBuild/run-20261223-093849/workspace/toonflow/build/desktop/products/v2/artifacts/eVideo-V2-Setup-2.0.0-Offline.exe` | 445,594,713 字节；2026-12-23 09:49:13 | `isolated` 测试地址、NotSigned、未安装、明确不可作为正式交付包 |
| 当前树最终包 | 无 | — | 必须经负责人批准后按 U5-L4 在隔离暂存工程构建；`serviceUrl` 取 `OD-01` 负责人本地授权服务最终地址 |

---

## 5. U5 用户体系剩余工作

### 5.1 U5 路线与当前状态

| 阶段 | 原始定义 | 当前实际状态（按 `OD-01` 修订后） | 依据 |
| --- | --- | --- | --- |
| U1 | 架构调查、4 项待决策事项关闭、路线图对齐 | 决策关闭与路线图对齐完成，等待负责人审阅；无代码 | 实施计划第七部分；路线图第 27 章 |
| U2 | 中央授权服务：账号/租户/授权/设备、登录/验证/刷新/登出/设备 API、管理员操作、Token 生命周期、SQLite 迁移、安全存储、审计 | **已完成且已接受**：`EVIDEO_V2_U2_ACCEPTED_WITH_KNOWN_LIMITATIONS` | `docs/eVideoV2U2LicenseServiceImplementationReport.md`；U5 报告 §2.1 |
| U3 | Desktop 登录、授权状态机、DPAPI 凭据、设备激活/撤销、定期验证、受限状态 UI | **已完成且已接受**：`EVIDEO_V2_U3_ACCEPTED_WITH_KNOWN_LIMITATIONS` | `docs/eVideoV2U3DesktopLicenseIntegrationReport.md` 第 15 节；U5 报告 §2.1 |
| U4 | Local Server 独立授权保护：HTTP 路由、内部边界、Agent/MCP/A2A/后台任务/媒体/FFmpeg/渲染/插件入口 | **已完成且已接受**：`EVIDEO_V2_U4_ACCEPTED_WITH_KNOWN_LIMITATIONS`（接受记录在 U5 报告 §2；U4 报告正文保留历史待验收状态） | `docs/eVideoV2U4LocalServerLicenseEnforcementReport.md` 第 13 节；U5 报告 §2.1 |
| U5-2 | 工程缺口关闭：发布配置策略、构建注入/断言、反代限流、Windows ACL、高版本数据库 fail-closed、D-13 白名单回归 | **已实施待接受**：`EVIDEO_V2_U5_2_ENGINEERING_GAP_CLOSURE_COMPLETE_PENDING_OWNER_ACCEPTANCE` | 实施计划第十一部分；`v2-u5-2-engineering-gap-closure-20261223/` |
| U5-L1 | 内部测试授权准备：独立 `internal-test` License Server、生命周期脚本、严格 HTTPS 反代模板、证书/防火墙脚本、包配置机制 | **已实施待接受**：`EVIDEO_V2_U5_L1_INTERNAL_TEST_LICENSE_READINESS_COMPLETE_PENDING_OWNER_ACCEPTANCE` | 实施计划第十二部分；`docs/eVideoV2U5L1InternalTestLicenseOperations.md`；证据目录 |
| U5-L2 | 负责人本机 Desktop 授权人工验收 | **已实施待验证**：报告状态 `EVIDEO_V2_U5_L2_LOCAL_DESKTOP_ACCEPTANCE_COMPLETE_PENDING_OWNER_ACCEPTANCE`；自动化 WP1/WP3 与 WP2/WP4/WP5 前置验证通过；**WP2/WP4/WP5 真实 Desktop 人工项仍为 `PENDING_OWNER_MANUAL_ACCEPTANCE`** | `docs/eVideoV2U5L2LocalDesktopAcceptanceReport.md` §1、§10；`v2-u5-l2-local-desktop-acceptance-20261223/` |
| U5-L3 | **负责人本地授权服务的部署、LAN 访问、HTTPS 与证书准备及连接验收**（`OD-01` 修订：服务由负责人本机部署，不再是“公司局域网测试服务由工程部署”） | **未实施**。仍需负责人提供/确认：本机 LAN IP 与测试人员所在网段（CIDR）、Windows 网络 Profile、HTTPS 端口、证书/私钥/CA 及测试机信任方式、仓库外数据目录、管理员凭据，并单独批准防火墙规则执行。**（2026-12-24 更新：部署准备已完成、仍**未部署**；结论、参数与待决事项见本文件 §18）**；**（2026-12-24 范围收敛：方案改为“授权服务内置 HTTPS、取消 nginx”，§18 的 nginx/服务化/正式 CA 等推迟至正式发布准备阶段，当前执行依据见 §19）；**（2026-12-24 并行准备：T0-F1 生命周期脚本 PowerShell 7.5+ 兼容已修复；T1/T2 前置调查完成（§22）；仍未部署、未进入 T1/T2）** | 实施计划 12.2/12.5、第二十六部分；`docs/eVideoV2U5L1InternalTestLicenseOperations.md` §3、§5–7；U5 报告 §16.5–16.6；本文件 5.4、§18、**§19**、**§22** |
| U5-L4 | 内部测试包构建、安装及交付 | **未实施**。依赖 U5-L2 人工项、U5-L3 的**最终 HTTPS `serviceUrl`** 与三个内测账号就绪；需在隔离暂存工程构建 `internal-test` 包，验证安装/升级/卸载/V1-V2 并装/哈希/包内配置断言/秘密扫描，并确认包内默认配置与文案已按 `OD-05` 清理 | 实施计划 12.2；U5-L1 操作文档 §8–9；U5 报告 §11；本文件 `RR-01`、`RR-30` |
| U5-L5 | 内部测试反馈收口 | **未开始**。依赖 U5-L4 发放；需要反馈渠道、问题分级/责任人、修复/复测/收口记录 | 实施计划 12.2；路线图第 32 章；本文件 `RR-14` |
| U5-P1/P2/P3 | 正式部署资源准备、正式预发部署及服务验收、正式安装包及异机验收 | **独立延后**，不阻塞 U5-L；内部测试环境不得升级/伪装成正式生产环境 | 实施计划 12.2；U5 报告 §16.2 |

### 5.2 任务要求核实的用户体系能力

| 能力 | 当前实现与依据 | 状态判定 | 仍需完成/已知限制 |
| --- | --- | --- | --- |
| 用户与租户关系 | U2 数据模型：一个用户只属于一个租户、一个租户可有多个账号；`licenseUser.tenantId` 单列、`userNameKey` 全局唯一；管理员创建租户/账号；U2 测试 | **已实施且已接受（U2）**，与 `OD-01` 一致 | 无自主注册、无多级 RBAC/SSO；无管理后台 UI；管理员第一版只有环境变量管理凭据；审计无查询接口；三个内测账号的租户归属待负责人确认（`D-RR-17`） |
| 每账号两台设备 | U2 `maxDevicesPerAccount=2`、`licenseDevice.slot ∈ {1,2}`、`UNIQUE(userId, slot)`、`BEGIN IMMEDIATE` 事务；并发用例与真实集成 | **已实施且已接受（U2）**，与 `OD-01` 一致 | 只靠客户端 `deviceKey`，无硬件指纹；重装/换 Windows 用户可能生成新 `deviceKey` 并占用新槽位；管理员撤销旧设备可释放槽位；三个账号 × 2 台 = 6 个设备槽位需在交付记录中登记归属 |
| 登录与定期验证 | U2 `login/verify/refresh/logout`；U3 `licenseController` 状态机、定时验证、受保护操作前在线确认；U2/U3 测试 | **已实施且已接受（U2/U3）**，与 `OD-01` 一致 | 必须联网；无离线宽限期；每个受保护请求多一次 `verify` 往返（并发合并）；服务慢时最多等请求超时后按失败处理；Access Token 仅内存，Refresh Token/deviceKey 走当前用户 DPAPI |
| 用户禁用 | U2 `users/disable`；U3/U4 下一次 verify/refresh 返回 `USER_DISABLED`；U2/U3/U4 测试 | **已实施且已接受（U2/U3/U4）** | 无主动推送；下一次验证生效；已启动任务不中途取消；重新启用后同一会话可恢复 |
| 租户禁用 | U2 `tenants/disable`；下一次 verify/refresh 返回 `TENANT_DISABLED`；U2/U3 测试 | **已实施且已接受（U2/U3/U4）** | 同上；无租户级 RBAC |
| 设备撤销 | U2 `devices/revoke`（本人非本机）与管理员 `admin/devices/revoke`；撤销释放槽位，下一次 verify/refresh `DEVICE_REVOKED`；U2/U3 测试 | **已实施且已接受（U2/U3）** | 无硬件指纹；重新登录即重新激活并受两台上限；客户端 UI 只能撤销非本机设备 |
| 授权过期 | U2 固定到期日 `entitlementExpiresAt`；到期后 `ENTITLEMENT_EXPIRED`；管理员 `users/extend` 仅允许晚于当前到期；U2/U3 测试 | **已实施且已接受（U2/U3）** | 管理员手动延期；无自动续费；服务器时钟不得随意改动；到期后无离线宽限；三个账号的到期日需负责人指定（`D-RR-17`） |
| 断网/服务不可用受限 | U3 `RESTRICTED/NETWORK_UNAVAILABLE`、`SERVICE_UNAVAILABLE`；U4 默认拒绝 + 显式白名单；只读作品可浏览，修改/生成/渲染/Agent 403；U3/U4 测试 | **已实施且已接受（U3/U4）**，与 `OD-01` 一致 | 只读入口不触发在线确认；设置偏好/部分桌面原生动作仍放行（D-13 口径）；已启动 FFmpeg/媒体任务/模型回合不中途取消；独立 `server/src/index.ts` 无授信来源时只读；**`OD-03` 开放真实媒体后，媒体生成/渲染入口必须继续受 U4 保护并做回归** |
| 设备更换与重新激活 | U2 语义：旧 `deviceKey` 撤销释放槽位；新设备登录占槽；旧 `deviceKey` 重新登录可重新激活但受两台上限；管理员/本人可撤销；U2 测试 | **已实施且已接受（U2）** | 没有“设备转移向导”或自助换机流程；无硬件指纹；重装可能占新槽；设备转手后保留的 DPAPI 凭据可能自动恢复登录直到会话过期/撤销（D-11 保留口径，需在发行说明/卸载界面说明） |
| 管理员操作 | U2 9 个管理端点：建租户、禁用/启用租户、建账号+固定到期、禁用/启用账号、延期、按账号查设备、撤销设备；审计记录；管理员 Bearer | **已实施且已接受（U2）** | 无管理 Web UI、无审计查询接口、无多管理员账号；凭据轮换需改环境变量并重启；U5-L1 操作文档未提供可直接执行的建租户/账号命令示例或脚本；**负责人创建并管理三个内测账号仍需可复用的操作步骤与交付记录（`RR-31`）** |
| 客户端与中央授权服务一致性 | U2 是唯一权威；U3 客户端状态机；U4 Local Server 独立复核；Desktop 网关与 Local Server 两层拦截；U2/U3/U4 测试 | **已实施且已接受（U2/U3/U4）** | 真实 Desktop UI 的登录/重启恢复/停服受限/受限只读与拒绝仍待 U5-L2 人工验收；真实安装包上的授权闭环归 U5-L4/R4；每请求在线确认成本、设置白名单、`pluginServer` 0.0.0.0 观察项、无硬件指纹等已知限制保留 |

### 5.3 U5 真实缺口归类

**已完成/已验收**：U2、U3、U4（接受记录见 U5 报告 §2）、U5-2/U5-L1 的工程实现与自动化证据、U5-L2 的 WP1/WP3 与自动化前置。

**未验收/未完成**：

- U5-L2 的 WP2/WP4/WP5 真实 Desktop 人工验收；
- U5-L3 负责人本地授权服务的 LAN 访问、HTTPS/证书、nginx 反代、防火墙、仓库外数据目录部署与连接验收；
- 三个内测测试账号的创建、交付与设备槽位登记（`OD-01`、`RR-31`）；
- U5-L4 最终 `internal-test` 安装包构建、安装、交付；
- U5-L5 内测反馈收口；
- 管理端账号/租户/设备开通的运营脚本/操作手册；
- License Server 数据备份/恢复、正式/测试隔离的运行演练；
- 真实安装包/异机上的授权闭环与 R2 安全回归（含 `OD-03` 开放真实媒体后的授权回归）。

**明确不扩大**：不新增自主注册、RBAC/SSO、支付、云端项目存储、账号级本地数据隔离，不改 U2–U4 契约，不把 U5-P 正式生产部署混入 U5-L 内测路线。

### 5.4 `OD-01` 内测账号与授权服务交付安排

| 项 | 已确认安排 | 交付落点 | 责任/依赖 |
| --- | --- | --- | --- |
| 授权服务 | 使用**负责人本地部署**的授权服务；不得改用云端/第三方授权 | U5-L3：负责人本机部署（LAN 可达 + HTTPS + 证书 + 反代 + 防火墙 + 仓库外数据目录） | 负责人执行与批准；工程提供 U5-L1 模板/脚本与验收步骤；参数见 `D-RR-04` |
| 账号数量与归属 | 负责人创建并管理**三个**内测测试账号；一个用户只属于一个租户 | `RR-31`：三个账号的租户结构、固定到期日、设备槽位（每账号 2 台）与交接方式写入交付记录 | 负责人执行；工程提供操作步骤、校验方式与交付记录模板；不在仓库/证据写口令或 Token |
| 登录方式 | 测试人员用分配的账号登录 V2.0 内测安装包 | U5-L4 包内 `licenseService.json` 指向 U5-L3 最终 `serviceUrl`；R4 首次启动即登录 | `RR-01`、`RR-03` |
| 设备上限 | 每账号最多激活两台设备 | 沿用 U2 既有实现；交付记录登记 3 账号 × 2 槽位 | 不重开 U2 |
| 联网与受限 | 必须联网登录和定期验证；断网进入受限状态 | 沿用 U3/U4；R4 必须实测断网受限与恢复 | 不重开 U3/U4 |
| 安全设计 | 延续 U2–U4 用户体系与授权安全设计 | 不改契约；`OD-02`/`OD-03` 的新增能力不得绕过授权 | `RR-05`、`RR-33` |

---

## 6. 产品质量清理事项（按 `OD-05` 重写）

只记录已有报告或本轮只读核对支持的实际问题，不进行无边界全仓库重审。清理对象是**用户可见界面与消息、实际交付配置、安装包与默认配置、API 与用户可见界面的内部开发标识**；内部自动化测试、测试夹具、开发诊断设施、MIT 许可与版权归属不在清理范围。

| 领域 | 已有证据（本轮只读核对） | 当前判断 | 优先级/状态 |
| --- | --- | --- | --- |
| 模型目录占位模型 | `toonflow/packages/modelCatalog/catalog.ts:66-69`：`demo-${api}`（名称“模拟 …”，能力 chat+vision）、`demo-image`“模拟图片”、`demo-video`“模拟视频”，适配器为 `loopback-image`/`loopback-video`；同文件 61/65 行为 Kling 真实模型 | **用户可见的测试模型/虚假能力声明**：模型发现或默认目录会展示“模拟 …”模型并宣称 chat/vision/image/video 能力 | **P0（`RR-30`）**：交付默认目录不得含 `demo-*`/“模拟”模型；内部测试夹具如需要，留在测试专用路径或显式开关后 |
| 桌面合成回环连接自动种子 | `toonflow/apps/desktop/src/syntheticLoopback.ts:101` `seedSyntheticLoopbackCatalog`；`packages/modelCatalog/controlledExecution.ts` 的 `eVideoSyntheticLoopback`/`eVideoSyntheticChat`/`eVideoSyntheticImage`/`eVideoSyntheticVideo` | 桌面端会自动向模型目录写入合成连接与合成模型并可能设为默认；R2 时期这是受控内测默认能力，`OD-03` 后**不得作为交付默认配置**，也不得让用户误认为是真实模型 | **P0（`RR-30`）**：交付包默认目录不得自动种入合成连接/模型；保留为内部工程测试能力（测试入口/测试构建），不得删除测试能力本身 |
| 受控内测策略提示文案 | `controlledExecution.ts`：`modelExecutionBlockedMediaMessage`“当前内测版本尚未开放真实图片和视频生成，已阻止本次调用，未向任何模型服务发送请求。”、`modelExecutionBlockedCapabilityMessage`；`isModelExecutionBlockedMessage` 被计划视图用于展示归类；M4 模型面板“仅真实对话开放；真实图片/视频未开放；本机合成仅工程测试”、禁用 Kling 测试入口 | 与 `OD-03` 直接冲突；修订策略时文案、展示归类、断言必须同步，不得留下“未开放真实媒体”的旧提示 | **P0（`RR-05`）**：策略修订时一并改文案与断言 |
| 用户可见“模拟/测试”文案（i18n） | `packages/i18n/src/locales/zhCn.json`：“测试模型”“测试模型 {0}”“模拟平台”“模拟会话过期”“模拟用户”“本机模拟连接失败。”“本机模拟发现失败。”“模拟目录中的模型不可用或类型不匹配，未调用旧供应商。”“模拟授权完成”“模拟退出”“不支持的模拟平台”等；`en.json` 同键 | 部分键属于隐藏/测试面板或开发诊断，部分可能出现在模型配置/授权面板；需逐键判定“用户可达 → 清理/改写；仅测试夹具 → 保留但不得进入交付界面” | **P0（`RR-30`）**；判定清单随清理证据归档 |
| 测试账号、测试租户、测试地址遗留交付配置 | `toonflow/apps/desktop/resources/licenseService.internal-test.template.json`：`environment: "internal-test"`、`serviceUrl: ""`、`verifyIntervalSeconds: 300`；`licenseService.template.json` 为 `production`；U5-L2 人工验收使用合成测试账号；U5-2 机制包为 `isolated` 地址 | 交付包必须且只能包含**一个**最终 `serviceUrl`（U5-L3 负责人本地服务地址）与正确环境值；不得出现回环地址、示例地址、占位空值、测试账号/租户口令或默认凭据；包断言需新增“无占位/无测试地址/无测试凭据”检查 | **P0（`RR-30`、`RR-01`）** |
| API 与用户可见界面的内部开发标识 | M2/M3/M4 已把计划卡/成片卡内部 ID、路径、revision、错误码收进技术信息折叠；M4 隐藏字典树/搜索中的 `project.json`/`.evideo-render`；M4 报告 §6 | 主要 V2 路径已产品化；仍有隐藏/旧面板的旧文案与内部标识；`TOONFLOW_*` 环境变量、`x-toonflow-*` 请求头、`local.evideo.desktop.v2` 等属技术标识，默认保留（`D-RR-16`） | **P0 用户可见部分（`RR-30`）**；**P3 隐藏面板（`RR-28`）** |
| 开源项目品牌遗留 | M4 报告 §8：`toonflow/LICENSE`（MIT，HBAI-Ltd）保留；关于页保留 Toonflow-app 归属、Toonflow MIT 许可证、启动动画声明；FFmpeg/Bun/WebView2 许可保留；M4 时点 103 个含 `Toonflow` 的中文键在隐藏/不可达面板（2 个版权键保留） | **必须区分**：用户可见界面里暗示“产品就是 Toonflow”的命名/帮助/菜单/设置文案 → 按 `OD-05` 清理；许可证、版权归属、第三方许可声明、启动动画声明 → **不得删除**（MIT 义务）；内部包名与协议头 → 保留 | **P0 用户可见部分（`RR-30`）**；归属边界 `D-RR-16`；不得为品牌统一删除归属或许可证 |
| 安装包与默认配置的测试遗留 | 安装器文案、默认模型目录（见上）、默认引导/示例内容（如“案例演示”“效果演示”类键）、默认 `licenseService.json` | 需在 U5-L4 新包上逐项核对：安装器界面文案、默认配置、默认目录、引导内容、示例/模板数据中不得有 Mock/Demo/Test/Placeholder、测试模型、测试地址、测试账号 | **P0（`RR-30`、`RR-01`）**，随 U5-L4 包验收 |
| 设置页面、帮助与错误提示 | M4 统一 `lib/userFacingError.ts`；U3/U5-L2 账号与授权面板；无完整帮助中心（D06 已延期） | 需核对授权登录/受限/断网、模型配置失败（401/超时/证书）、渲染失败等提示中不含开发测试措辞与内部错误码直出 | **P0 用户可见部分（`RR-30`）**；**P1（`RR-32`、`RR-13`）** |
| 产品版本信息 | `productProfile.ts` V2 固定 `2.0.0`；`version.json`/`metadata.json`/安装器版本校验；R3 旧包 ProductVersion 2.0.0；当前工作树未重出包 | 版本身份规则清晰；当前制品与源码不一致是发布阻断（PMB-08），不是文案问题；`OD-04` 要求版本策略可支持 2.0.x | **P0（当前包缺失）**；**P0 版本策略修订（`RR-04`）** |
| **必须保留（不得为清理而破坏）** | `verification/**` 自动化测试与夹具（含 `desktopSandbox.ts`、合成回环测试夹具）、`apps/desktop/src/syntheticLoopback.ts` 的测试能力、安装日志 `%TEMP%\eVideoInstall.log`、`doctor` 类诊断、License Server 审计日志、MIT/第三方许可与归属声明 | `OD-05` 明确保留内部自动化测试、测试夹具和开发诊断设施 | **约束项**：清理不得删除或停用上述能力；不得用删测试的方式“通过”清理检查 |

---

## 7. 受控内测交付准备事项

区分“产品功能缺失”和“文档/运营准备缺失”；以下不自动转化为开发工作包，除已标注的产品清理/策略项。

| # | 事项 | 当前状态与证据 | 缺口类型 | 优先级 |
| --- | --- | --- | --- | --- |
| 1 | **三个内测测试账号交付**（租户结构、建账号、固定到期日、口令安全交接、设备槽位登记） | U2 管理 API 已有；U5-L1 文档只说明管理 API 仅本机、未给可直接执行的创建命令/脚本；无管理 UI；U5-L2 仅用合成测试账号 | 运营缺失 + 需负责人执行（`OD-01`） | **P0（`RR-31`）** |
| 2 | 授权服务交付与运维（负责人本机） | U5-L1 模板/脚本；U5-L3 未部署；当前仅 U5-L2 回环 8092 实例 | 部署执行 + 运维 | **P0（`RR-02`）** |
| 3 | **模型配置指南**（Provider 添加/编辑/删除、连接测试、模型发现、手动配置、凭据保存与恢复、删除后清理） | 产品有“设置 → 模型”与 M4 限制提示；无面向测试者的 V2 内测配置指南 | 文档缺失；模型配置页面本身属正式测试范围（`OD-02`） | **P1（`RR-12`）** |
| 4 | **支持的真实模型能力清单** | `OD-03` 要求只开放实际接入且链路可靠的能力；当前真实适配器覆盖 chat/vision（三协议）与 image/video（仅 kling-video 协议），transcription 无适配器 | 工程核实（`RR-05`/`RR-32`）+ 文档 | **P1（`RR-12`、`D-RR-14`）** |
| 5 | 能力声明与 UI 一致性说明（“什么能成功、什么会失败”） | 目录模板含 `demo-*` 占位能力声明，需清理后重新核对 | 文档 + 清理后复核 | **P1（`RR-12`、`RR-30`）** |
| 6 | 首次启动和操作指南 | M5 Interactive Onboarding（home/workspace/plan/edit）已接受；无书面“登录 → 配置模型 → 选择文件夹 → 对话 → 计划确认 → 素材 → 剪辑/渲染 → 成片导出”的内测操作手册 | 文档缺失（产品内导览已具备） | P1（`RR-13`） |
| 7 | 常见问题和故障排查 | 无 V2 内测 FAQ；需覆盖登录失败、证书不受信、断网受限与恢复、设备上限、模型 401/超时/限流、渲染失败、安装失败 | 文档缺失 | P1（`RR-13`） |
| 8 | 用户反馈及问题收集机制 | 无 eVideo V2 内测专属反馈渠道/工单模板/分级责任人；Windows 内测版设置仅本地面板，旧 Toonflow 帮助菜单不在内测可达路径 | 运营机制缺失（可能需最小产品入口） | P1（`RR-14`）；U5-L5 使用同一机制 |
| 9 | 日志和诊断信息收集机制 | 安装失败有 `%TEMP%\eVideoInstall.log`；License Server 日志在测试数据目录 `logs/`/stdout；无用户可执行的“导出诊断包”/脱敏清单/提交路径 | 产品功能缺失 + 文档缺失 | P1（`RR-15`） |
| 10 | 数据备份与恢复说明（项目/素材/模型配置） | 项目可导出 ZIP；无内置备份/恢复 UI 或分步手册；模型配置/DPAPI 凭据保留口径需说明 | 文档缺失 + 可选产品功能 | P1（说明）/P2（产品功能）（`RR-16`） |
| 11 | License Server 数据备份与恢复 | U2 SQLite WAL 单实例；U5-2 仅实现 ACL/迁移保护；无自动备份、恢复演练或内测运维脚本；服务在负责人本机 | 运维能力缺失 | P1（U5-L3 前）（`RR-16`） |
| 12 | 内测版本更新和回滚策略 | `supportsAutoUpdate:false`；Windows `checkForUpdate()` 返回“eVideo 内测版不提供自动更新”；`OD-04` 要求 V2→V2 升级与回退 | 产品策略已定（手动更新/回退）+ 运营文档与 R5 验证缺失 | P1（`RR-17`） |
| 13 | 干净机/安装前检查说明 | R3 有 Windows Sandbox 验收工装与报告；无面向测试者的机器要求、安装包哈希核对、安装/卸载/数据保留说明 | 文档缺失 | P1（`RR-13`） |
| 14 | 环境与依赖说明 | 安装器检查 x64/磁盘/运行进程；离线包内置 Bun/FFmpeg/WebView2 物料；无统一内测环境要求页（Windows x64、WebView2、磁盘、联网、访问授权服务与测试人员自选模型服务、证书信任） | 文档缺失 | P1/P2（`RR-13`） |
| 15 | 费用与数据边界说明 | `OD-02`：费用由负责人与测试人员线下沟通；测试人员自备 API Key；不提供费用统计/预算/额度功能 | 文档缺失（一句口径即可） | P1（`RR-12`） |

---

## 8. 统一缺口清单（P0/P1/P2/P3，按 `OD-01`–`OD-05` 重排）

优先级：**P0=受控内测交付阻断；P1=内测前必须完成；P2=可在内测过程中迭代；P3=后续优化/明确延期。**

编号规则：`RR-01`–`RR-29` 沿用上一版编号（内容按新决策修订，已关闭者标注）；`RR-30` 起为本轮新增。上一版 `RR-11` 已升级并入 `RR-31`（P0）；上一版 `RR-05` 旧文关闭，编号复用。

### 8.1 P0（受控内测交付阻断）

| 编号 | 缺口 | 状态 | 依据 | 建议动作 / 门禁 |
| --- | --- | --- | --- | --- |
| RR-01 | 当前工作树没有可交付的 `internal-test` 安装包（U5-L4） | **未实施** | R3 V2 包 12-21 早于 U2–U4/M1–M5；U5-2 机制包为 `isolated`、NotSigned、未安装、不可交付；当前 `out/` 无当前树最终包 | 先完成 U5-L2 人工项、U5-L3 最终 `serviceUrl`、`RR-30` 清理与 `RR-04` 版本策略；在隔离暂存工程按 U5-L4 构建；执行包内 `licenseService.json`（最终地址、非占位）、秘密扫描、哈希/收据断言；不覆盖 R3 旧包 |
| RR-02 | U5-L3 负责人本地授权服务未部署：LAN 访问、HTTPS、证书与反代未就绪，连接验收未做 | **未实施（`OD-01` 已定由负责人本地部署）**；**2026-12-24：部署准备完成（只读调查 + 方案 + 文档），未部署，待负责人决策（§18）**；**2026-12-24 范围收敛：最小方案改为“授权服务内置 HTTPS、取消 nginx、手动启停与手动备份”（§19）；nginx 反代/服务化/正式 CA 等推迟至正式发布准备阶段，不再是内测阻断**；**2026-12-24 U5-L3A 实施完成（§20）：D-RR-23 已批准，内置 HTTPS、管理路由本机限制、生命周期脚本扩展与自动化测试已落地；仍未部署、未生成证书、未做 LAN 验收**；**2026-12-24 T0 本机回环 HTTPS 预检通过（§21）：临时 CA/叶证书、全新空库、`127.0.0.1:8443` HTTPS 生命周期与完整证书校验验证完成；仍未 LAN 部署、未装根证书、未建账号、未构建安装包**；**2026-12-24 并行准备（§22）：T0-F1 已修复（生命周期脚本 pwsh 7.5+ 兼容）；T1/T2 前置调查完成（只读）；仍未装根证书、未 LAN 监听、未改防火墙、未进入 T1/T2** | U5-L1 仅模板/脚本/静态验证；U5 报告 §16.5 明确未执行主机、nginx、证书、防火墙、LAN；当前仅本机回环 8092 的 U5-L2 实例；§18 补充：证书未签发、Desktop 对测试 CA 的信任未验证；§19 实测：Bun 1.4.4 + Express 5 可原生提供 HTTPS，`NODE_EXTRA_CA_CERTS` 生效，独立端口 8443 使 8092 冲突消失 | 负责人确认 §19 方案与剩余参数（`D-RR-23`/`D-RR-24`/`D-RR-04`），批准后按 §19.13 的 U5-L3A 小工作包实施“授权服务内置 HTTPS”，再执行部署与 LAN 验收；最小拓扑与步骤见 §19.7、§19.11；T0 通过后建议进入 T1（§21.8） |
| RR-03 | R4 干净 Windows x64 三次独立功能黄金流程未执行（范围已按 `OD-02`/`OD-03` 扩大） | **未实施** | 实施计划 4.4 R4 定义；无 R4 报告/证据；M5 已知限制明确剪辑/渲染/成片桌面验收未完成 | 在最终内测包（或同哈希候选包）上完成 3 次独立完整流程：安装 → 三账号之一登录 → 真实 Provider 配置 → 真实 LLM Chat → Creative Plan → 审批 → 真实图片/视频（实际接入能力）→ 素材 → EditPlan → 渲染 → 预览/另存/定位/ZIP → 重启/恢复 → 断网受限与恢复；覆盖工程隔离、素材完整性、取消/失败/重试、无残留进程 |
| RR-04 | R5 V2 自身升级与回退未实施，且被版本固定断言阻塞 | **未实施（口径已由 `OD-04` 确定）** | `productProfile.ts` `assertValidReleaseValues` 要求 V2 `version === "2.0.0"`；无第二个 V2 版本；V2→V2 升级/回退无证据 | 先修订 V2 版本策略（如 2.0.x 递增，保持 `installIdentifier`/数据根/包前缀不变，`D-RR-07`）；构建基线版与升级版两包，验收：V2→V2 升级保留数据/凭据/项目、V2→V2 回退后旧版本可启动且数据可读、V1/V2 并装互不覆盖、卸载保留、重装恢复、无残留进程；**不验收 V1→V2 原位升级** |
| RR-05 | 受控内测真实模型能力边界与执行策略仍停留在“只开放 chat”，与 `OD-03` 冲突；`transcription` 无真实适配器 | **未实施（本轮新增/复用编号）** | `controlledExecution.ts` `controlledBetaRealCapabilities = ["chat"]`；阻止文案“尚未开放真实图片和视频生成”；`generation.ts:320` 断言；`protocolRegistryA1.ts` 适配器注册表（vision 有真实适配器；image/video 仅 kling-video 协议真实；transcription 无适配器）；`catalog.ts` 占位模型声明了 chat/vision/image/video | 修订受控内测执行策略为“按实际接入能力放行”，同步文案、计划视图归类、自动化断言与既有 R2/M1 测试；逐能力核实真实链路（chat/vision/kling image/video 实测；transcription 补齐或明确不支持）；**保留**授权（U4）、Schema 校验、工具白名单、用户确认、项目范围与副作用保护；不得虚构能力；结论交负责人确认开放清单（`D-RR-14`） |
| RR-30 | 测试占位内容与开源项目品牌遗留清理（`OD-05`） | **未实施（本轮新增）** | 第 6 节只读核对：`catalog.ts:66-69` 的 `demo-*`/“模拟 …”/`demo-image`/`demo-video`；`syntheticLoopback.ts:101` 自动种入 `eVideoSyntheticLoopback` 与合成模型；`zhCn.json` 的“测试模型”“模拟平台”“模拟用户”等用户可见键；`licenseService.internal-test.template.json` 占位 `serviceUrl`；隐藏面板 Toonflow 中文键 | 按第 6 节逐项清理并留证据：默认模型目录无占位模型、交付默认配置无合成回环连接、用户可见界面/帮助/错误提示/设置无开发测试文案、API 与 UI 无内部开发标识、安装包与默认配置无测试遗留、用户可见开源品牌遗留清理；**保留**内部测试/夹具/诊断、MIT 许可与版权归属（`D-RR-16`）；清理后重新跑模型目录/授权/i18n 相关测试 |
| RR-31 | 三个内测测试账号与租户未创建、未交付，运营步骤与交付记录缺失 | **未实施（本轮新增，由上一版 `RR-11` 升级）** | `OD-01`：负责人创建并管理三个内测测试账号；U2 管理 API 已有；U5-L1 文档无创建命令示例/脚本；无管理 UI；U5-L2 仅用合成测试账号 | 工程提供可复用的受控管理员操作步骤（建租户/建账号/固定到期日/设备查询与撤销/延期/禁用）与交付记录模板；负责人执行创建三个账号并登记租户归属、到期日、每账号 2 个设备槽位（`D-RR-17`）；口令只通过安全渠道交接，不入仓库/证据/安装包。**（2026-12-24 `EVIDEO-V2-RR31`：只读核查结论与最小实施方案见 §23；账号仍未创建，待负责人决策）** |
| RR-32 | 模型配置页面与真实媒体能力的完整验收未做（`OD-02`/`OD-03` 正式测试范围） | **未实施（本轮新增）** | 第 3 节第 11–14 行；无当前安装包/干净机上的模型配置操作证据；无真实媒体端到端证据；M1 仅验收 chat | 在最终内测包/干净机上逐项验收：Provider 添加、编辑、删除、连接测试、模型发现、手动配置、凭据保存与恢复；真实 LLM/图片/视频/Vision 实际调用与产物进入项目/剪辑/渲染；`transcription` 按核实结论验证或确认不支持；核对“能力声明 → 模型配置 → 调用边界 → 实际执行 → UI 展示”一致；授权失效/断网时这些入口仍被 U4 拦截 |

### 8.2 P1（内测前必须完成）

| 编号 | 缺口 | 状态 | 依据 | 建议动作 / 门禁 |
| --- | --- | --- | --- | --- |
| RR-06 | M5 剪辑、渲染、成片预览和导出的当前构建真实桌面验收未完成 | **已实施待验证** | M5 验收记录已知限制 4；M5 复测报告 6.x/7.x/9.4 `NOT TESTED`；M4 剪辑卡未验收 | 作为 R4 前置独立复验：EditPlan 修改/批准/渲染/取消/失败/中断/重试、成片预览/另存/定位/ZIP、F5/重启；`OD-03` 后需用真实模型生成的素材复验；不以开发机 C3 证据替代当前构建 |
| RR-07 | M3 项目内容视图未正式接受 | **已实施待接受** | M3 报告状态 `PENDING_OWNER_ACCEPTANCE`；M4 报告第 11 节第 7 条；M5 未补签 M3 | 负责人真实桌面走查并接受，或书面确认由 M5 接受范围吸收；不重做已实现能力 |
| RR-08 | M4 品牌/文案/i18n/剪辑卡未正式接受 | **已实施待接受** | M4 报告状态 `PENDING_OWNER_ACCEPTANCE`；无 M4 验收证据目录 | 负责人真实桌面走查（通知、标题、语言切换、剪辑卡秒编辑/缩略图/预览、模型限制提示）并接受或书面豁免；模型限制提示将随 `RR-05` 改文案，验收以修订后为准 |
| RR-09 | U5-L1/U5-2 接受记录、U5-L2 真实 Desktop 人工验收未完成 | **已实施待接受 / 已实施待验证** | U5-2、U5-L1 状态均为 `PENDING_OWNER_ACCEPTANCE`；U5-L2 WP2/WP4/WP5 `PENDING_OWNER_MANUAL_ACCEPTANCE` | 负责人完成 U5-L1/U5-2 接受；按 U5-L2 报告 §11 完成登录/重启恢复/停服受限/受限只读与拒绝；回写主计划/路线图 |
| RR-10 | R6 发行说明和已知限制披露未编写 | **未实施** | 实施计划 4.4 R6；当前无 V2 内测发行说明 | 在最终包前完成并扩围：V1/V2 独立并存且数据不同步、不做 V1 原位升级、V2→V2 升级与回退方式、运行历史不随 ZIP、无 ZIP 导入、真实模型/媒体开放清单与限制、模型配置与凭据保留、三账号与两台上限、授权/断网受限、最小单轨剪辑、占位清理说明、签名状态、卸载数据保留口径 |
| RR-12 | 模型配置指南、支持的真实能力说明、费用/数据边界说明缺失（原“媒体 Provider 限制说明”作废） | **未实施** | `OD-02`/`OD-03`；M1/M4 旧口径已过时；无面向内测用户的文档 | 输出一页式指南：如何添加 Provider、可用协议/端点、API Key 填写与保存、连接测试、模型发现、手动配置、凭据恢复/删除、可用的真实能力清单（以 `RR-05` 核实结论为准）、失败表现、费用由负责人与测试人员线下沟通、不做费用统计/额度 |
| RR-13 | 首次使用/操作指南、FAQ 与故障排查、安装前检查与环境要求缺失 | **未实施** | M5 有产品内导览；无书面 V2 内测手册；历史 V1 文档不可替代 | 编写“安装与哈希核对 → 账号登录 → 模型配置 → 选择文件夹 → 对话 → 计划确认 → 素材 → 剪辑/渲染 → 成片导出/重启恢复 → 断网受限”的操作指南；FAQ 覆盖登录/证书信任/设备上限/模型 401/超时/限流/渲染失败/安装失败；写明 Windows x64、WebView2、磁盘、联网与证书信任要求 |
| RR-14 | eVideo V2 内测反馈与问题收集机制缺失 | **未实施** | 无内测反馈渠道/模板/分级；Windows 内测可达设置面板仅本地设置，旧 Toonflow 帮助菜单不在可达路径 | 建立 eVideo 专属反馈入口/表单、问题分级、责任人、复现信息要求、修复/复测/关闭记录；U5-L5 使用同一机制 |
| RR-15 | 日志与诊断信息收集机制缺失 | **未实施** | 仅安装失败 `%TEMP%\eVideoInstall.log`、License Server 日志；无诊断包/脱敏清单/提交路径 | 定义诊断字段（版本/buildHash/安装包哈希/授权状态/模型配置概况/最近错误/脱敏日志）与隐私边界；提供用户可执行收集步骤；不得包含密码、API Key、Token、私钥、项目正文 |
| RR-16 | 数据备份/恢复说明及 License Server 备份恢复缺失 | **未实施** | 项目有 ZIP 导出；无内置备份/恢复 UI/手册；U2 仅 SQLite WAL 单实例，无自动备份/恢复演练 | 先提供项目/素材/模型配置备份恢复说明；U5-L3 前提供 License Server SQLite 一致性备份/恢复步骤并做一次隔离演练（服务在负责人本机） |
| RR-17 | 内测版本更新/回滚策略缺失（`OD-04` 后为 V2→V2 手动升级与回退） | **未实施** | `supportsAutoUpdate:false`；Windows `checkForUpdate` 明确“不提供自动更新”；R5 未验 | 明确手动升级/回退流程、旧包保留、升级失败处理、回退后数据可读、用户数据与授权凭据保留；与 `RR-04`、`RR-10` 对齐 |
| RR-18 | 新包卸载“勾选删除数据”分支与 D-11 授权凭据保留说明未验 | **未实施** | U5 报告 B4 未做；D-11 已决定保留 `%LOCALAPPDATA%\eVideoV2` 授权凭据；`installer.nsi` 当前文案只提“模型配置中心”配置/凭据 | 新包验证普通卸载与勾选删除分支；明确界面/发行说明告知“授权登录凭据仍保留”；不得删除受保护根或 V1 数据 |
| RR-33 | 凭据安全保护回归（`OD-02` 附带要求） | **未实施（本轮新增）** | `OD-02`：不得因开放模型配置而削弱现有凭据安全保护；U2/U3/U4 已有 DPAPI/ACL/日志脱敏测试 | 模型配置增删改与凭据保存/恢复/删除全流程回归：DPAPI 存储、ACL 边界、日志/错误/诊断/ZIP 导出/项目文件不含 API Key、Provider 删除后凭据清理、连接测试不落盘明文；测试人员自填密钥场景下的脱敏与提示 |

### 8.3 P2（可内测中迭代）

| 编号 | 缺口 | 状态 | 依据 | 说明 |
| --- | --- | --- | --- | --- |
| RR-19 | i18n 残留：其余 20 语依赖英文回退、英文缺译（M4 时点 1067 个源键；M5 后 `en.json` 4918/抽取 5854）、跨进程原始 message 不随语言切换 | **已知限制** | M4 报告 §5.3、§11；M5 计划 §6 | 中文受控内测不阻断；`OD-05` 清理会改动部分键，清理后需复核缺译数；不得机械替换版权/内部标识 |
| RR-20 | M5 P3 交互限制：模型连接复选框可能关闭设置对话框；导览锚点占用冲突可能不补播；导览期间页面内关闭按钮被锁拦截；首页文件夹记忆/导览状态不跨设备；项目卡片进度未展示 | **已知限制** | M5 验收记录已知限制 1–3、6；M5 计划已知限制 6 | 不因这些 P3 重开 M5；可在内测反馈中排期；`OD-02` 下模型连接复选框问题会影响模型配置体验，建议随 `RR-32` 一并观察 |
| RR-21 | U2–U4 既有运行限制：无硬件指纹、重装可能占新槽、无实时任务取消、每受保护请求在线 verify、设置/部分原生动作受限时放行、`pluginServer` 绑定 `0.0.0.0`、无管理 UI/审计查询、SQLite 单实例、DPAPI 当前用户范围、本机管理员可改客户端 | **已知限制 / 可延后** | U2 报告 §12；U3 报告 §11、§15.7；U4 报告 §10、§13；U5 报告 §2.3 | 不擅自修改 U2–U4 契约；仅在负责人改变范围时单独立项 |
| RR-22 | 反馈分级、SLA、缺陷复测与 U5-L5 收口机制尚未运营化 | **未实施（可迭代）** | U5-L5 未开始；`RR-14` | 先建立最小机制（`RR-14`），再在内测中迭代分级/统计/关闭 |
| RR-23 | 规划文档状态统一：M3/M4 接受记录、U5-L2 回写、R4/R5 术语、U4 接受记录索引 | **已实施待整理** | 本文件第 2.3 节 | 本轮已在本文件统一口径并在两份主文档追加第 24 部分/第 40 章与“旧建议作废清单”；后续不重复建平行规划 |
| RR-34 | 模型能力声明一致性缺少常态化回归 | **未实施（本轮新增，可迭代）** | `OD-03`：须检查 Provider 能力声明、模型配置、调用边界、实际执行与 UI 展示一致 | 建立“能力目录/适配器注册表/UI 展示/验收用例”四方一致的最小回归用例，纳入后续模型新增流程；本轮不扩项为能力目录重构 |

### 8.4 P3（后续优化/明确延期）

| 编号 | 事项 | 状态 | 说明 |
| --- | --- | --- | --- |
| RR-24 | 专业剪辑能力：多轨、转场、关键帧、变速、字幕/水印、混音、代理媒体、精确时间线 | **可延后** | D02 明确延期；V2.0 仅最小单轨成片 |
| RR-25 | V1/V2 完整双向数据桥接、V1 故事板/画布接入 V2 工程 | **可延后** | D04 明确延期；`OD-04` 只定安装包升级/回退与并存，不改变数据桥接延期 |
| RR-26 | Creative Plan/renderJob 运行历史随 ZIP、本地 ZIP 导入 UI | **可延后** | D05 明确延期；R6 必须披露 |
| RR-27 | 全局任务中心、审批收件箱、完整首次配置向导、完整帮助中心、Agent Eval、Feature Map、共享 contracts、Web/Server/B/C 完整交付 | **可延后** | D06 明确延期；不作为 V2.0 内测门禁 |
| RR-28 | 组件栈收敛、隐藏的 5 页镜头工作台/模板台处置、第三方声明集中、内部命名、`editingC3` 时序敏感测试、`inspect-plan` 误报 | **可延后** | 产品成熟度基线 PMB-18–23；不重开 M0–M5；其中**用户可见**的测试面板/占位内容按 `RR-30` 处理，不因 `RR-28` 延期而保留 |
| RR-29 | 账号级本地数据隔离、自主注册、RBAC/SSO、云同步、支付/自动续费、移动端 | **可延后** | 用户体系决策明确不做；U5-P 正式生产部署独立延后 |
| RR-35 | 费用统计、预算管理、调用额度、费用限制、账单追溯 | **明确不做（`OD-02`）** | 负责人明确不要求；费用由负责人与测试人员线下沟通；D08 旧口径不再作为 V2.0 内测门禁，也不得据此扩项 |

---

## 9. 工作依赖关系（按新基线）

```text
负责人输入：U5-L3 参数与防火墙批准、三账号租户/到期日、签名与 V2 版本策略、
          干净机资源、M3/M4 接受、运营责任人、真实能力开放清单确认（D-RR-14）
  │
  ├─ U5-L1/U5-2 接受记录 ── U5-L2 真实 Desktop 人工验收（WP2/WP4/WP5）
  │
  ├─ U5-L3 负责人本地授权服务（LAN/HTTPS/证书/反代/防火墙）──┐
  ├─ RR-31 三个内测账号（负责人创建，工程给步骤与记录）────────┤
  │                                                          ▼
  ├─ RR-05 真实能力策略修订（OD-03）──────────────────┐   U5-L4 最终 internal-test 包（RR-01）
  ├─ RR-30 测试占位与开源品牌遗留清理（OD-05）─────────┤        ▲
  ├─ RR-04a V2 版本策略修订（2.0.x，OD-04）───────────┤        │
  ├─ RR-06 M5 剪辑/渲染/成片当前构建桌面复验 ─────────┤        │
  ├─ M3/M4 接受或书面吸收 ───────────────────────────┘        │
  │                                                          │
  └──────────────> R4 干净 Windows x64 ×3（RR-03：含 RR-32 模型配置页 + 真实媒体闭环）
                                                             │
                                             ┌───────────────┴───────────────┐
                                    RR-04b V2→V2 升级/回退验收          RR-10 R6 发行说明
                                             └───────────────┬───────────────┘
                                                             │
                                            U5 总体验收 + 受控内测发放（三账号 + 最终包）
                                                             │
                                                        U5-L5 反馈收口（RR-14 机制先行）
```

依赖要点：

1. **U5-L4 依赖 U5-L3 的最终 HTTPS `serviceUrl`**（负责人本地授权服务），不能先打一个带占位地址的“最终包”；U5-2 的 `isolated` 包只证明构建注入机制，不是 U5-L4 交付物。
2. **R4 的最终证据必须来自可交付候选包/最终内测包**（或至少与其同哈希），不能用 12-21 R3 旧包、U5-2 `isolated` 机制包或开发机 dev 构建替代。
3. **`RR-05`（真实能力策略）、`RR-30`（占位清理）、`RR-04a`（版本策略）都必须进入最终包**，否则 R4 与 `RR-32` 验收的是旧行为；三者是产品代码修订，须负责人另行批准后单独实施。
4. **`RR-04b`（V2→V2 升级/回退）依赖 `RR-04a`**：没有第二个 V2 版本就无法验收升级与回退；它与 R4 可共用基线包。
5. **M5 剪辑/渲染/成片桌面复验（`RR-06`）是 R4 的前置证据**，尤其覆盖 M5 未测的 6.x/7.x/9.4，且 `OD-03` 后需用真实模型产物复验。
6. **R5/R6 与 U5 总体验收按 D-17 合并组织**；R6 可以在 R4/R5 并行起草，但必须在发放前定稿。
7. **三个账号（`RR-31`）与授权服务（`RR-02`）是发放前置**：账号必须由负责人创建并登记设备槽位，测试人员才能用分配账号登录 R4/内测包。
8. **内测运营材料（模型配置指南/首次使用/反馈/诊断/备份/更新）可与 U5-L3/L4、R4/R5 并行**，但必须在首次发放前完成最小版本。
9. **U5-L5 是发放后的反馈收口**；反馈机制、问题分级和诊断收集必须在发放前就绪，不能等 U5-L5 才开始。

---

## 10. 建议执行顺序

> 以下仅为规划建议，本轮不启动任何实施；每一步均须负责人另行批准。本轮明确不自动启动 U5-L3、U5-L4、R4、R5 或任何产品代码实施。

| 阶段 | 工作 | 产出/门禁 | 并行关系 |
| --- | --- | --- | --- |
| 0 | 负责人输入确认：U5-L3 参数与防火墙批准；三账号租户结构/到期日/设备槽位；签名与 V2 版本策略；干净 Windows x64 资源；M3/M4 接受或豁免；运营责任人；真实能力开放清单确认（`D-RR-14`）；V1 项目兼容范围（`D-RR-15`）；品牌遗留边界（`D-RR-16`） | 决策记录；无未决 P0 口径；干净机资源可用 | 所有后续工作的前置 |
| 1 | 产品验收补齐：U5-L2 WP2/WP4/WP5；`RR-06` M5 剪辑/渲染/成片当前构建桌面复验；M3/M4 接受或吸收；U5-L1/U5-2 接受记录 | U5-L2 人工结论；M5 剪辑闭环证据；M3/M4 状态明确；U5 接受记录 | 与阶段 2 可并行；不改产品范围 |
| 2 | 工程修订（需单独批准）：`RR-05` 真实能力策略与文案/断言修订（含 transcription 核实）；`RR-30` 占位内容与开源品牌遗留清理；`RR-04a` V2 版本策略修订 | 策略/文案/清理/版本策略改动与回归证据；`RR-33` 凭据安全回归 | 与阶段 1、3 可并行；必须先于最终包 |
| 3 | U5-L3 负责人本地授权服务部署与连接验收（LAN/HTTPS/证书/反代/防火墙/数据目录） | LAN HTTPS 服务、证书/反代/防火墙/数据目录验收证据；最终 `serviceUrl` | 依赖负责人参数与批准；可与阶段 1、2 并行 |
| 4 | `RR-31` 三个内测账号创建与交付记录；U5-L4 最终 `internal-test` 安装包构建、安装与交付 | 三账号交付记录（租户/到期日/设备槽位）；隔离暂存工程；最终包、哈希/收据、包内配置断言（最终 URL、无占位）、秘密扫描、干净安装记录 | 依赖阶段 2、3；账号与打包可并行 |
| 5 | `RR-03` R4 干净 Windows x64 ×3（含 `RR-32` 模型配置页与真实媒体闭环）；`RR-04b` V2→V2 升级/回退验收；`RR-10` R6 发行说明定稿 | R4/R5/R6 证据与发行说明；U5 总体验收建议 | R4 使用阶段 4 候选包；R5/R6 紧随/并行 |
| 6 | 内测运营准备收口：模型配置指南与能力清单（`RR-12`）、首次使用/FAQ（`RR-13`）、反馈（`RR-14`）、诊断（`RR-15`）、备份/恢复（`RR-16`）、更新/回滚（`RR-17`）、卸载说明（`RR-18`） | 内测运营手册/入口/责任人；无未关闭 P0/P1 | 阶段 2–5 期间并行，发放前完成 |
| 7 | 负责人审阅发布准备总表，批准受控内测发放 | 发布批准；最终状态更新；开始 U5-L5 反馈收口 | 未批准前不发放、不启动 M6 |

---

## 11. 明确不纳入 V2.0 受控内测的功能范围（按新决策修订）

以下范围不作为本轮内测门禁，不因缺口存在而自动扩围：

1. **费用统计、预算管理、调用额度、费用限制、账单追溯**（`OD-02` 明确不要求；费用由负责人与测试人员线下沟通）。
2. **专业剪辑**：多轨、转场、变速、字幕/水印、关键帧、混音、代理媒体、独立 Timeline、专业音频。
3. **V1→V2 原位升级**（`OD-04` 明确不承诺）；**V1/V2 完整双向数据桥接、V1 画布/故事板接入 V2 工程**（D04 延期）。
4. **Creative Plan/renderJob 运行历史随 ZIP 迁移、本地 ZIP 导入 UI**（D05 延期；R6 披露）。
5. **全局任务中心、全局审批收件箱、完整首次配置向导、完整帮助中心、Agent Eval、Feature Map、共享 contracts package、Web/Server/B/C 完整交付**（D06 延期）。
6. **账号级本地数据隔离、自主注册、RBAC/SSO、云同步、支付/自动续费、移动端**：用户体系决策明确不做。
7. **U5-P1/P2/P3 正式生产部署**：独立延后；U5-L 内部测试通过不代表正式生产部署通过。
8. **重开 M0–M5、启动 M6、组件栈大收敛、隐藏工作台处置、全量 i18n/第三方声明集中**：不因本盘点自动启动；P3 后续评估（用户可见的测试占位内容仍须按 `OD-05` 清理，不属此项延期）。
9. **自动更新/自动回滚**：当前 Windows 内测版明确不提供自动更新；仅手动升级/回退策略（`OD-04`、R5/R6 另行验证）。
10. **没有真实适配器或链路不可靠的模型能力**：按 `OD-03` 不得虚构；例如 `transcription` 当前无适配器，除非补齐真实链路否则不开放、不在 UI 声明。
11. **非 Kling 协议的“真实图片/视频”**：当前只有 `loopbackImage`/`loopbackVideo` 合成适配器，不得作为真实能力开放或宣传。

---

## 12. 尚待负责人决策的事项

### 12.1 已由 `OD-01`–`OD-05` 关闭（不再询问）

| 上一版编号 | 事项 | 关闭依据 |
| --- | --- | --- |
| D-RR-01 | R4 用真实 Chat 还是合成夹具 | `OD-03`：真实模型主路径；合成仅内部工程测试 |
| D-RR-02 | R5 在独立 V2 身份下的语义 | `OD-04`：V2→V2 升级/回退；V1/V2 并存；不做 V1 原位升级 |
| D-RR-03 | 外部测试者模型接入、费用上限、数据边界 | `OD-02`：测试人员自填 Provider/API Key；费用线下；不做费用功能 |
| D-RR-11 | 真实媒体生成是否开放 | `OD-03`：开放实际接入能力，不得虚构 |
| RR-05（旧） | 外部内测用户真实 Chat 接入未确认 | 同上，已关闭 |

### 12.2 仍需负责人决策/提供（只列资源、参数、签署类）

| 决策编号 | 事项 | 为什么必须负责人定 | 建议默认（如无异议） |
| --- | --- | --- | --- |
| D-RR-04 | U5-L3 实际参数与执行批准：负责人本机的 LAN IP 与测试人员网段、Windows Profile、HTTPS 端口、证书/CA/私钥及测试机信任方式、nginx 来源/路径、仓库外数据目录、管理员凭据、防火墙规则批准 | 外部资源与安全边界，工程无法自行假设；`OD-01` 已定由负责人本机部署 | 负责人提供并书面批准；先完成 U5-L2 人工项；防火墙修改单列批准；若测试人员不在同一局域网，需明确是否允许其他接入方式。**（2026-12-24：参数清单、建议默认值与阻断判定见 §18.12；本行仍待负责人决策，未关闭）** |
| D-RR-05 | U5-L1/U5-2 接受、U5-L2 人工验收安排与 U5-L3 启动时点 | U5-L1/U5-2 仍待接受，U5-L2 WP2/WP4/WP5 仍待人工验收 | 先完成 U5-L1/U5-2 接受记录；安排 U5-L2 人工走查；通过后再启动 U5-L3 |
| D-RR-06 | M3、M4 的正式接受/吸收/书面豁免；隐藏字典 PMB-16 清理口径 | M3/M4 未接受但 M5 已接受；清理涉及品牌/版权边界 | 负责人补签或书面确认 M5 吸收范围；清理只动用户可见部分，保留版权/归属键 |
| D-RR-07 | 最终包版本/签名/发布目录；**V2→V2 版本号策略**（`2.0.0` 固定断言如何放宽为 2.0.x）；是否接受 NotSigned；D-09 发布目录 | 影响交付物可信度、升级/回退可行性与用户信任；`OD-04` 要求 V2 自身可升级/回退 | 身份/安装标识/数据根保持冻结值；V2 版本允许 2.0.x 递增；内测若继续 NotSigned 必须在发行说明与交付记录明示 |
| D-RR-08 | 干净 Windows x64 验收资源：Windows Sandbox 还是全新 VM/物理机；由谁提供、是否可快照回滚 | R4/R5 必须有干净环境证据，不能用开发机替代 | 使用全新一次性 Windows Sandbox 或可快照干净 VM；记录环境基线、网络隔离方式、回滚方式 |
| D-RR-09 | 内测运营责任人：账号管理、模型配置支持、反馈分级、日志/诊断收集、备份/恢复、更新/回滚 | 这些是文档/运营缺口，不是产品自动能力 | 指定负责人和备份人员；使用受控管理员流程；不在仓库/证据保存凭据 |
| D-RR-10 | D-17 合并门禁确认：R4/R5/R6 与 U5 总体验收是否同一发放门禁；U5-L5 是否发放后启动 | U5-2 已记录 `combined`，具体验收/批准流程未定 | 采用同一发放门禁；U5-L5 在发放后启动，反馈/诊断机制在发放前就绪 |
| D-RR-12 | `pluginServer` 网关 `0.0.0.0` 观察项：接受并披露，还是后续单独整改 | U4 收口确认不构成授权绕过，但仍是暴露面观察项；整改会改上游实现 | 不在 V2.0 内测前扩项；在安全/发行说明中如实披露，后续单独评估 |
| D-RR-13 | D-11 授权凭据保留的用户告知：卸载界面/发行说明是否明确写“授权登录凭据保留” | D-11 已决定保留，但当前安装器文案只明确模型配置中心；用户需要知道重装可能自动恢复登录 | 保留行为不变；在卸载界面/发行说明补充明确说明，并由 U5-L4 验收确认 |
| D-RR-14 | 真实能力开放清单的最终确认：按 `RR-05` 核实结果确认本轮开放的 Provider/协议/能力（当前事实：chat、vision 有三协议真实适配器；image/video 真实适配器仅 kling-video；transcription 无适配器） | `OD-03` 已定方向（开放实际接入能力），但“哪些算实际接入且可靠”的最终清单需要负责人签字确认 | 开放清单以“有真实适配器且链路实测通过”为唯一准入；transcription 不补齐则不开放且 UI 不声明；不引入新 Provider 适配器除非另行批准。**（2026-12-24 只读调查结论与建议见 `docs/eVideoV2RealModelCapabilityMatrix.md`；`D-RR-14` 仍待负责人确认，本行不视为已关闭）** |
| D-RR-15 | V1 项目兼容/导入的承诺范围（`OD-04` 明确与安装包升级是不同问题）：首轮是否承诺“V2 能打开 V1 项目”、只读兼容还是可编辑导入 | 涉及 V1 用户承诺与数据安全边界，不能由工程自行承诺 | 首轮不承诺 V1 项目导入；若需验证，仅做“只读打开、不改写文件”的兼容性观察并写入 R6 已知限制 |
| D-RR-16 | 开源项目品牌遗留清理与 MIT 归属保留的边界：哪些用户可见 `Toonflow` 字样/关于页归属需要处理、处理到什么程度 | `OD-05` 要求清理品牌遗留，但 MIT 许可要求保留版权与许可声明；两者边界需负责人定 | 保留 LICENSE、版权归属、第三方许可与启动动画声明；清理用户可见界面中暗示“产品即 Toonflow”的命名/菜单/帮助文案；内部包名/协议头/环境变量不动 |
| D-RR-17 | 三个内测账号的租户结构、固定到期日、设备槽位分配与口令交接方式 | `OD-01` 已定“三个账号、一用户一租户、每账号两台设备”，但具体租户数量/到期日/归属由负责人定 | 建议单租户下三个账号（或按负责人偏好三租户）；到期日晚于内测周期并留延期余量；每账号 2 槽位登记到交付记录；口令经安全渠道交接且不落仓库 |
| D-RR-18–D-RR-22 | U5-L3 部署新增待决事项：TLS 终止组件（是否引入 nginx）、证书模式与测试机信任分发、服务运行方式与运行账户、备份/恢复策略与责任人、部署主机与网络参数冻结（LAN IP 稳定性、8443、网段、Profile）及停止 U5-L2 隔离实例释放 8092 的批准与时机 | 均为外部资源、安全边界或会冻结进安装包的参数，工程无法自行假设；停止现有受保护实例属对运行态的操作 | 逐项建议默认值见 §18.13。**2026-12-24 范围收敛后的处置（详见 §19.13）：`D-RR-18` 建议关闭（不引入 nginx，改由授权服务内置 HTTPS）；`D-RR-20` 建议关闭（不要求服务化，手动启停）；`D-RR-21` 建议关闭（接受手动备份，不建自动备份/灾备）；`D-RR-22` 部分关闭（新实例用独立端口 8443，无需停止 U5-L2 实例；仍待确认 LAN IP 稳定性、网段、Profile）；`D-RR-19` 保留并细化为“证书来源 + 测试机信任方式”** |
| D-RR-23 | 是否批准“授权服务内置 HTTPS”小工作包（U5-L3A）：`internal-test` 在**同时提供证书与私钥**时允许监听 RFC1918 LAN 地址 + 1024–65535 非 8092 端口；新增管理路由来源限制；扩展生命周期脚本；补充自动化测试（不改 U2–U4 契约、不改客户端、不改数据模型） | 该工作包会修改安全敏感的启动/配置代码并放宽 `internal-test` 的监听约束，属新范围，必须负责人批准；不批准则只能退回“外部 TLS 终止”（需引入 nginx 或自写代理，成本更高） | **已获负责人批准（2026-12-24），并已完成 U5-L3A 实施（§20）**；改动范围见 §19.4、实际实现与验证见 §20.4–§20.7；仍未部署，部署前需完成 §20.10 的前置条件 |
| D-RR-24 | 内测证书来源与测试机信任方式：自建一次性测试 CA 还是公司内部 CA；测试机用“系统受信任根存储”还是 `NODE_EXTRA_CA_CERTS` 用户环境变量（后者本轮实测在 Bun 1.4.4 上生效） | 涉及在测试机上安装根证书或设置环境变量（修改测试机信任配置），且不同方式对 U5-L4/R4 的验收步骤有影响 | 自建测试 CA（仅内测、离线生成、私钥只在负责人 PC）；测试机先试“当前用户受信任根存储”（需实测 Bun 是否读取 Windows 存储），不生效则改用 `NODE_EXTRA_CA_CERTS` 用户环境变量（已实测可行）；绝不关闭 TLS 校验；**2026-12-24 T0 已用自建一次性临时 CA 在回环 8443 验证叶证书与完整校验可用（§21）；D-RR-24 本身仍未定案**；**2026-12-24 并行准备（§22.4）：Bun 1.4.4 默认只信内置根、不读 Windows 根存储；系统存储需 `--use-system-ca` 或 `NODE_USE_SYSTEM_CA=1`；`NODE_EXTRA_CA_CERTS` 实测生效 → 待负责人定案** |

---

## 13. 本轮文档变更与边界

修改的文件与章节：

1. `docs/eVideoV2ReleaseReadinessInventory.md`（本文件）：新增“修订记录”表；按 `OD-01`–`OD-05` 重写第 0、1、2.3、3、4、5、6、7、8、9、10、11、12 节；第 1.1 节更新为 09:35–09:40 实测基线；第 3 节新增第 11–15 行（模型配置中心、真实图片/视频、Vision、Transcription、交付配置占位内容）；第 5.4 节新增 `OD-01` 交付安排；第 8 节新增 `RR-30`–`RR-35`，`RR-11` 并入 `RR-31`，`RR-05` 复用为真实能力策略修订；第 12 节拆分“已关闭”与“仍需决策”。
2. `docs/eVideoV2ImplementationPlan.md`：顶部状态区追加一条本轮状态记录；文末追加“第 24 部分：V2.0 受控内测发布准备基线修订（2026-12-24）”，含负责人决策、旧建议作废清单与状态指针。第 1–23 部分历史内容不改写。
3. `docs/eVideoV2ProductStrategyAndRoadmap.md`：顶部状态区追加一条本轮状态记录；文末追加“第 40 章：V2.0 受控内测发布准备基线修订状态回写（2026-12-24）”。第 1–39 章历史内容不改写。

边界：

- 未修改任何产品源码、测试、配置、锁文件、`project.json`、`verification/` 证据、`out/` 制品或本机运行态（PID 9544 的 U5-L2 License Server 未停止、未重启）；未执行构建、安装、部署、真实模型调用；未 commit、push、reset、clean、restore、checkout、stash。
- 本轮只做规划文档修订；`RR-05`、`RR-30`、`RR-04a` 等产品代码修订只是登记为缺口，**未实施**。
- 本文件不把 M3/M4/U5-L1/U5-L2/U5-2 的待接受状态改写为已接受，不把 R4/R5/R6 标记为完成，不把 U5-L3/L4/L5 标记为已实施。

```text
EVIDEO_V2_RELEASE_READINESS_BASELINE_UPDATED_PENDING_OWNER_REVIEW
```

---

## 14. D-RR-14 真实模型能力调查报告指针与摘要（2026-12-24，只读调查）

**报告指针**：`docs/eVideoV2RealModelCapabilityMatrix.md`（状态 `EVIDEO_V2_RR14_CAPABILITY_RESEARCH_COMPLETE_PENDING_OWNER_DECISION`）。本轮只新增该报告并在本节追加摘要；未修改产品源码、Provider 配置、默认模型、能力白名单或执行策略，未调用任何真实模型，未构建/安装/部署，未执行 Git 写操作。**`D-RR-14` 仍待负责人确认，本节不关闭该决策。**

本轮实测（只读、临时目录 + 回环、未出网；锁定 `bun 1.4.4`）：`verification/controlledModelSafety.test.ts` 13 pass / 0 fail；`verification/klingVideo45.test.ts` 8 pass / 0 fail；运行后工作树仍为 220 行未提交变更。

### 14.1 真实能力矩阵摘要

| 能力 | 当前状态 | 真实 Adapter / 通道 | 建议纳入首轮内测 |
| --- | --- | --- | --- |
| LLM Chat | `REAL_IMPLEMENTED` | `openaiCompletions` / `openaiResponses` / `anthropicMessages`（三协议真实；仅 `openai-completions` 有开发机真实模型证据） | 开放 |
| Vision | `REAL_IMPLEMENTED_NOT_E2E_VERIFIED` | 与 Chat 同一通道，**无独立适配器、无独立门控，事实上已随 Chat 可用**；无真实视觉模型实测 | 开放，附条件（先做能力声明一致性处理） |
| Image（Kling） | `BLOCKED` | `klingImage`（4 个 Profile；仅 `klingImage4` 有开发机真实证据） | 完成最小工程后开放 |
| Video（Kling） | `BLOCKED` | `klingVideo`（6 个 Profile；仅 `klingVideo45Preview` 有开发机真实证据）；`klingVideoOmni` 已注册但无可执行目录定义 | 同上 |
| Image/Video（OpenAI/Anthropic 协议） | `MOCK_OR_SYNTHETIC_ONLY` | `loopbackImage` / `loopbackVideo`（合成 PNG / 占位 MP4） | 不开放（不得宣传为真实） |
| Transcription | `NOT_IMPLEMENTED` | 无适配器、无入口；只有能力 ID，UI 仍展示 Transcription 角色 | 不开放，且应移除或标注声明面 |
| Audio 生成（补充核查） | `NOT_IMPLEMENTED` | 无 | 不开放 |

### 14.2 关键结论

1. **唯一被放行的真实能力是 Chat**：`packages/modelCatalog/controlledExecution.ts:22` 的 `controlledBetaRealCapabilities = ["chat"]`；受控内测下 Kling 真实生成、任务恢复、连接测试、多租户媒体分支共 4 处断言（`localProviders.ts:841`、`localProviders.ts:871`、`localProviders.ts:918`、`generation.ts:320`）在请求前 403；界面 4 处文案写“当前内测版本尚未开放真实图片和视频生成”。对应 `RR-05`。
2. **真实媒体只有 Kling 一条协议**（固定 `https://api-beijing.klingai.com`）。`kling-video` 目录共 10 个 ready 模型（4 图 + 6 视频）；`klingVideoOmni` 适配器已注册但无目录定义，执行报“该 Kling 模型尚未适配”，而 `profileForCapability` 与 V1→V2 迁移都会把视频模型落到该 Profile。
3. **模型配置的“测试连接 / 发现模型”不是真实网络操作**：非 Kling 协议走 `inspectLoopbackModels` 本机回环（返回 `demo-<api>`），界面如实标注“未连接真实服务”；Kling 发现为内置静态目录，Kling 连接测试被策略阻止；真实发现实现 `fetchProviderModels` 只挂在内部测试构建不可达的旧“文本模型”面板。`OD-02` 若要求这两项，需单列工程任务。
4. **错误/过度声明 10 项**（报告 6.3 节 M-01…M-10）：Transcription 仅声明；非 Kling 协议 `image`/`video` 落合成；`klingVideoOmni` 注册但不可执行；Vision 声明不参与门控；`defaults.vision/image/video/transcription` 无消费方；`/api/ai/media/models` 与模型目录徽标不区分真实/合成；模型设置页横幅无条件渲染。
5. **凭据与安全边界未发现退化**：DPAPI（`UI_FORBIDDEN`）+ SQLite `keys` 列 + ACL；目录配置禁止凭据字段；快照只给 `credentialStatus`；出网走 `endpointFetch`（公网分类 + DNS 固定 + 禁重定向）；Kling 结果域名白名单与公网校验；Kling 禁自动重试、恢复只查询不重提；U4 授权、Schema、工具白名单、用户确认、项目范围、副作用保护均独立于能力闸门，**开放媒体能力不得删除这些控制**。
6. **历史真实证据只有两条且都是开发机**：WP05（2026-12-17，Kling Image 4.0 + Kling 4.5 Preview 各 1 次真实调用，R2 之前代码，缺陷 `WP05-REAL-01` 仍未修）；M1（2026-12-23，真实 Chat `gpt-6-luna` 经 `openai-completions`，媒体步骤仅合成）。**无干净机与最终内测包的真实能力验收证据。**
7. **建议开放范围**：Chat（三协议）+ Vision（附条件）+ Kling Image / Video（仅 `kling-video` 协议，首轮只承诺已实测 Profile）；不开放 Transcription、非 Kling 协议的 image/video、音频生成。
8. **最小工程任务**（均需负责人另行批准）：T1 `RR-05` 白名单与文案/断言修订（放行 `image`/`video` 会一并放开 4 个断言，其中多租户分支 `generation.ts:320` 需单独评估）；T2 Kling 连接测试断言；T3 `WP05-REAL-01`；T4 Transcription 声明面；T5 非 Kling image/video 声明；T6 Vision 一致性；T7 `klingVideoOmni`；T8 真实发现/连接测试（可选，但影响 `OD-02` 验收结论）；T9 媒体目录区分真实/合成；T10 干净机真实能力验收（依赖 `D-RR-08` 与 `OD-02` 费用安排）。

负责人需就 `D-RR-14` 确认的 6 个决策点见报告第 11.2 节；在此之前 `D-RR-14` 保持未关闭。

```text
EVIDEO_V2_RR14_CAPABILITY_RESEARCH_COMPLETE_PENDING_OWNER_DECISION
```

---

## 15. RR14 真实能力收口 + HappyWan 接入实施回写（2026-12-24，`EVIDEO-V2-RR14-REAL-CAPABILITY-CLOSURE`）

性质：工程实施与自动化验证；只在本文件追加实施结果，不改写第 0–14 节的历史状态与决策。实施依据：负责人已确认的 6 项产品决策（Chat 三协议分别验证 / Vision 声明修正+真实验证后开放 / Kling Image 403 修复后开放 / Kling Video 修复后开放 / 新增 HappyWan 与 HappyWan Prime / 非 Kling 图片视频的合成实现不得作为真实能力开放 / Transcription 与 Audio 不开放）。详细回写见 `docs/eVideoV2RealModelCapabilityMatrix.md` 第 13 节。

最终状态：

```text
EVIDEO_V2_RR14_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

### 15.1 Git 基线与工作区保护

| 项目 | 实测 |
| --- | --- |
| 分支 / HEAD | `V1.0.0.0_dev` / `aeab5405adaf485846fe57a980b515734db00d8e`（未变，ahead 9，未 fetch） |
| 开工工作区 | `git status --porcelain=v1 -uall` 862 行（112 tracked modified + 750 untracked），staged 0 |
| 收尾工作区 | 892 行（新增本轮回写文件与证据目录），staged 0 |
| Git 写操作 | 无（未 add/commit/push/reset/clean/restore/checkout/stash/merge/rebase） |
| 并发/保护 | 未发现其他开发者在本轮窗口写入；授权服务实例 PID 9544（127.0.0.1:8092）未停止、未重启、未修改 |

既有未提交修改（R1–R3、U2–U5、M1–M5 等 112 个 tracked 修改与 750 个 untracked）原样保留，未被覆盖或回滚。

### 15.2 实际修改文件清单

产品源码（`toonflow/`）：

- `packages/modelCatalog/controlledExecution.ts`：受控内测真实能力白名单扩为 `chat/vision/image/video`（`transcription` 仍拒）；拦截文案调整。
- `packages/modelCatalog/protocolRegistryA1.ts`：新增 `happywan-video` 协议与 `happywanVideo` 适配器注册；移除 `klingVideoOmni` 适配器/Profile；协议新增 `selectableCapabilities`（非 Kling/HappyWan 协议只剩 `chat`/`vision`）。
- `packages/modelCatalog/happywanCatalog.ts`（新增）：HappyWan / HappyWan Prime 目录与参数边界（无示例地址/Key）。
- `packages/modelCatalog/catalogV2.ts`：HappyWan Profile 校验与设置字段；HappyWan 连接禁止自动重试；新增 `repairLegacyCatalogProfiles`（旧 `klingVideoOmni` → `klingVideo4`）。
- `packages/modelCatalog/catalogOperations.ts`：`profileForCapability` 指向真实 Profile；HappyWan 目录模型输入。
- `packages/modelCatalog/media.ts`：HappyWan 两个媒体 Profile 投影。
- `packages/modelCatalog/migrationA1.ts`：V1 `kling-video-omni` 迁移到 `klingVideo4`；`readCatalogV2` 读取时修复旧 Profile。
- `packages/modelCatalog/chat.ts`：`ChatCatalogItemV2.supportsVision`（需显式声明 `vision`）。
- `packages/toolScaffold/src/runtime.ts`：`MediaModel.executionKind?`。
- `apps/server/src/utils/media/happywanProvider.ts`（新增）：HappyWan 适配器（创建/查询/内容/下载策略/连接测试/恢复）。
- `apps/server/src/utils/media/localProviders.ts`：HappyWan 分派与下载策略；Kling checkpoint 深拷贝修复（`WP05-REAL-01`）；连接测试放行；`listLocalMediaModels` 带 `executionKind`。
- `apps/server/src/utils/media/generation.ts`：严格下载策略抽象（Kling / HappyWan 域名白名单）；多租户网关分支在受控内测显式拒绝。
- `apps/server/src/utils/media/tasks.ts`：`prepareBlobs` 缓存条件收紧；供应商互斥文案去 Kling 化；任务快照枚举补 `happywan-video` 与两个 Profile。
- `apps/server/src/utils/ai/chatV2.ts`：Vision 独立过闸并返回 `supportsVision`。
- `apps/server/src/utils/ai/index.ts`：`streamAi` 按 `supportsVision` 注册输入模态。
- `apps/server/src/agent/runtime/model.ts`：`createAgentModel` 按 `supportsVision` 注册输入模态。
- `apps/server/src/agent/runtime/index.ts`：模型未声明识图时拒绝发送图片内容块。
- `apps/server/src/utils/ai/modelCatalogInspect.ts`（新增）：真实连接测试与真实模型发现（`GET /models`）。
- `apps/server/package.json`：新增 `./localModelInspect` 导出。
- `apps/desktop/src/modelCatalogBridge.ts`：Kling/HappyWan/三协议对话的真实测试与发现；移除回环模拟路径。
- `apps/web/src/components/settings/panels/modelCatalog/{catalogPreview.ts,catalogPanel.vue,providerDrawer.vue,modelEditorDrawer.vue}`：能力入口收敛、能力徽标区分真实/合成、HappyWan 内置模型、Kling 测试按钮放行、横幅文案。
- `apps/web/src/components/agent/creativePlanCard.vue`：外部媒体提示与策略阻止提示文案。

测试与验证（`verification/`、`toonflow/tests/`）：

- `verification/happywanVideo.test.ts`（新增 11 项）、`verification/rr14RealCapabilityClosure.test.ts`（新增 8 项）。
- `verification/controlledModelSafety.test.ts`、`verification/m1RealChatAgent.test.ts`、`verification/m2PlanCardProductization.test.ts`：按新策略改写旧断言（不再把真实媒体描述为被阻止）。
- `toonflow/tests/modelCatalogA1/modelCatalogA1.test.ts`、`toonflow/tests/realModelAcceptance04/chatV2.test.ts`：Kling Profile 断言更新为真实可执行 Profile。
- `verification/README.md`：新增 RR14 测试说明。

文档：本文件第 15 节、`docs/eVideoV2RealModelCapabilityMatrix.md` 第 13 节、`verification/evidence/v2-rr14-real-capability-closure-20261224/`（证据目录）。

### 15.3 能力状态与验证证据（开发机、隔离目录 + 回环，无真实调用）

| 能力 | 实施后状态 | 真实调用证据 |
| --- | --- | --- |
| LLM Chat（三协议） | 开放（真实适配器 + 真实连接测试/发现） | 仅 `openai-completions` 有 2026-12-23 历史证据；另两协议待验证 |
| Vision | 声明一致性已修复；**未标记为已开放/已验收** | 无（待负责人授权真实视觉模型） |
| Kling Image | 开放（策略放行 + 连接测试放行） | `klingImage4` 2026-12-17 历史 1 次；其余 Profile 未实测 |
| Kling Video | 开放（策略放行 + `WP05-REAL-01` 修复 + `klingVideoOmni` 清理） | `klingVideo45Preview` 历史 1 次；其余 Profile 未实测 |
| HappyWan / HappyWan Prime | `REAL_IMPLEMENTED_NOT_E2E_VERIFIED` | 无（待负责人授权） |
| 非 Kling/HappyWan 协议 image/video | 仅内部合成，UI 不可选并标注 | — |
| Transcription / Audio | 不开放（入口移除，白名单外） | — |

证据：`verification/evidence/v2-rr14-real-capability-closure-20261224/`（已 `seal` / `verify-manifest`）。自动化：`controlledModelSafety` 13/0、`klingVideo45` 8/0、`happywanVideo` 11/0、`rr14RealCapabilityClosure` 8/0、`m1RealChatAgent` 6/0、`m2PlanCardProductization` 5/0、`modelCatalogA1` 19/0、`modelCatalogV2` 10/0、`realModelAcceptance04/chatV2` 6/0、Node 策略测试 13/0；`server`/`web`/`desktop` typecheck exit 0；隔离临时目录 Web 构建冒烟 exit 0（1152 文件 / 36,380,822 bytes）。**本轮没有任何能力被标记为 `REAL_E2E_VERIFIED`。**

### 15.4 尚未解决的问题 / 负责人仍需提供的输入

- 真实调用授权与测试凭据（三协议 Chat 分别验证、Vision、Kling Image、Kling Video、HappyWan、HappyWan Prime）与费用确认；`D-RR-08` 干净机资源；真实桌面 UI 走查（模型配置页）与最终安装包验收。
- `openai-responses` / `anthropic-messages` 真实端点、真实视觉模型、Kling 其余 8 个 Profile 未实测。
- HappyWan 连接测试依赖网关 `GET /v1/models`（若网关不提供则明确 404 失败）；结果域名只允许阿里云 OSS；时长上限 1–15s 与提示词上限 8000 字符为产品侧保守边界。
- `seedSyntheticLoopbackCatalog` 仍写入合成图片/视频默认值（RR-30 占位清理范围，本轮未清理，仅 UI 标注）。
- 多租户 `modelGateway` 媒体分支在受控内测被显式拒绝（未启用多租户，需另行评估）。
- 既有待决项（`D-RR-04`–`D-RR-17` 中未关闭者）状态不变。

### 15.5 对内测发布的实际影响

- `RR-05` 主体工程已实施（策略、文案、断言、连接测试、真实发现），负责人确认的真实能力开放清单已落到代码；`RR-32`/R4 的真实能力验收仍需授权后的真实调用与干净机证据。
- V2.0 受控内测发布仍**不具备**交付条件：最终安装包（U5-L4）、授权服务部署（U5-L3）、R4 干净机黄金流程、RR-30 占位清理、R5/R6 与内测运营材料未完成；本轮未改变这些状态，也未启动后续工作包。

---

## 16. RR14-B 工程验收归档 + 模型配置页面 UI 收口（2026-12-24，`EVIDEO-V2-RR14-B`）

性质：**只读工程审查 + 模型配置页面 UI 修复 + 开发机真实桌面走查 + 文档归档**。不改写第 0–15 节的历史结论与决策；不新增平行规划文档；不构建正式安装包；不调用真实模型。

建议状态（Codex 提供，**不代替负责人正式验收**）：

```text
EVIDEO_V2_RR14_B_ACCEPTANCE_COMPLETE_PENDING_OWNER_ACCEPTANCE

工程验收建议：EVIDEO_V2_RR14_IMPLEMENTATION_ACCEPTED_WITH_KNOWN_LIMITATIONS
真实能力验收：EVIDEO_V2_RR14_REAL_CAPABILITY_ACCEPTANCE_PENDING
```

### 16.1 Git 基线与工作区保护

| 项目 | 实测（2026-12-24 11:28 开工 / 收尾复核） |
| --- | --- |
| 分支 / HEAD | `V1.0.0.0_dev` / `aeab5405adaf485846fe57a980b515734db00d8e`（未变；与 `origin/V1.0.0.0_dev` ahead 9，未 fetch） |
| 工作区（开工） | `git status --porcelain=v1 -uall` 895 行（121 tracked modified + 774 untracked），staged 0，stash 0，单 worktree |
| 工作区（收尾） | 920 行（121 tracked modified + 799 untracked），staged 0；增量只有本轮证据目录与两份文档 |
| Git 写操作 | 无（未 add/commit/push/reset/clean/restore/checkout/stash/merge/rebase） |
| 并发修改 | 开工前最后一次仓库写入为 11:24:03（RR14-A 证据清单），本轮 11:28 开工；未观察到其他开发者或会话在本轮窗口写入 |
| 受保护服务 | U5-L2 回环授权服务 PID 9544（`127.0.0.1:8092`）仅被 `EV_LICENSE_SERVICE_URL` 指向；未停止、未重启、未修改账号/设备/数据库 |
| 既有未提交成果 | R1–R3、U2–U5、M1–M5、RR14-A 的 121 个 tracked 修改与 774 个 untracked 原样保留，未覆盖、未回滚 |

本轮修改的产品源码只有 3 个模型配置页面文件（`catalogPanel.vue`、`providerDrawer.vue`、`modelEditorDrawer.vue`）；另新增证据目录 `verification/evidence/v2-rr14b-model-config-ui-20261224/`，并追加本文件第 16 节与 `docs/eVideoV2RealModelCapabilityMatrix.md` 第 14 节。

### 16.2 RR14-A 工程审查结论（只读）

按任务要求的 8 个重点逐条核对，**未发现阻断性缺陷**；详细依据、代码落点与验证对应见 `docs/eVideoV2RealModelCapabilityMatrix.md` 第 14 节。

1. 白名单调整后的执行入口与安全校验：通过（`chat/vision/image/video` 放行；`transcription` 与未知能力仍 403；断言点见矩阵 14.2 第 1 行）。
2. 多租户执行路径：仍显式拒绝（`generation.ts` 的 `configuredProvider` 在受控内测直接 403，不随白名单放开）。
3. Vision 声明与 Agent 图片输入校验：一致（`supportsVision` 需显式声明 `vision`；未声明时运行时明确拒绝图片，不静默丢弃）。
4. Kling Video 任务状态 / checkpoint / 恢复 / 防重复提交：通过（`WP05-REAL-01` 深拷贝修复；恢复只查询不重提；`klingVideoOmni` 已移除并由 `repairLegacyCatalogProfiles` 归一）。
5. HappyWan 复用目录、凭据、异步任务生命周期与安全下载：通过（协议/目录/DPAPI/`tasks.ts`/严格下载策略全部复用，无 remix，无示例地址）。
6. HappyWan 发现与连接测试失败表达：准确（404 明确为“网关未提供模型列表接口”，未说成视频生成不可用；真实桌面已复核）。
7. 不支持能力的用户可见入口：已收敛（Transcription 无入口；非 Kling/HappyWan 的 image/video 不可选；合成能力标注“本机合成（仅测试）”）。
8. 凭据安全：无明文日志/诊断/前端快照（目录 sqlite 实测无明文，密钥为 DPAPI blob，错误信息 redact）。

非阻断问题 4 项（`generation.ts` 残留未使用导入、`tasks.ts` 兼容历史 `klingVideoOmni` 枚举、旧供应商路径 `supportsVision: true`、HappyWan 无“任务测试”面板）已登记在矩阵 14.2，**本轮不修改**（不属于阻断项，不扩大范围）。

### 16.3 模型配置页面 UI 问题与修复清单

方法：开发机真实桌面（eVideo V2 dev 构建，WebView2 窗口），1280x960 与 1000x760 两种尺寸；修复前后各一轮截图对照。发现 14 项，已修 12 项，2 项转为已知限制（明细与截图索引见 `verification/evidence/v2-rr14b-model-config-ui-20261224/data/ui-findings.json`）。

| 编号 | 问题（修复前实测） | 修复 | 状态 |
| --- | --- | --- | --- |
| UI-01 | 连接表状态列 70px，“未测试”徽标被裁成“未测试 …” | 状态列加宽（86），徽标完整 | 已修 |
| UI-02 | “模型数量”列 64px，表头折成两行 | 取消独立列，改为连接名称下“N 个模型”副行 | 已修 |
| UI-03 | 协议类型列 105px 折 3 行，family 与显示名重复 | 列内只显示协议显示名，两行内可读 | 已修 |
| UI-04 | 模型目录状态列 90px，开关 + “启用”折行 | 状态列 92 + 单元格 nowrap | 已修 |
| UI-05 | 能力列 130px，“生图 · 本机合成（仅测试）”被裁 | 能力列 168，徽标完整 | 已修 |
| UI-06 | 两张表固定列宽小于容器，右侧留白 80–100px，名称被截断 | 改弹性列（min-width）并重新分配，表格填满容器；名称加 title | 已修 |
| UI-07 | 窄窗口 1000x760 两张表横向溢出，操作列与状态开关被裁 | 列宽合计压进窄窗口容器（708 / 710px），不再溢出 | 已修 |
| UI-08 | Provider / 模型编辑抽屉过短：按钮被页脚半裁、结果提示不可见；窄窗口只剩 3 个字段 | 抽屉高度 `calc(72vh-170px)` → `calc(72vh-118px)`；测试/发现结果自动滚入可视区 | 已修 |
| UI-09 | 清除/替换 API Key 保存后，连接表仍显示上次测试的“可用” | 连接保存/归档后清除该连接的测试缓存 | 已修 |
| UI-10 | “添加模型”只对 Kling 连接显示，HappyWan 连接无入口 | HappyWan 连接同样提供“添加模型” | 已修 |
| UI-11 | `providerDrawer.vue` 残留 95 行注释旧模板；`.sideEditor` 重复 `min-height` | 删除死代码与重复声明 | 已修 |
| UI-12 | 默认模型提示使用英文工程术语 “Adapter” | 改为“当前版本可实际执行的模型” | 已修 |
| UI-13 | 连接名称下展示内部连接 ID（`eVideo` + 32 位十六进制） | 该副行改为“N 个模型” | 已修 |
| UI-14 | “HappyWan 内置模型”标题与说明并排，390px 抽屉里折行 | 标题与说明上下堆叠，说明去掉协议路径 | 已修 |

**未改动**：整体 UI 框架、设计系统、组件库用法、能力策略与白名单、授权与凭据机制、任何服务端代码。产品交互（按钮含义、抽屉字段、保存语义）未改变。

**已知限制（未修，不影响本轮验收）**：原生 `select` 超长选项文本会被截断；连接测试结果不保留历史；设置面板页签随内容滚动；抽屉以面板顶部定位（打开时先滚回顶部）；HappyWan 无任务测试面板；i18n 词典未重新 extract（新增/改写字面量暂未进词条）。

### 16.4 真实桌面走查结果与证据

- 环境：开发机 Windows x64，**真实桌面窗口**（非浏览器截图、非组件测试）；dev 构建 `bun apps/desktop/scripts/build.ts dev --profile v2`；隔离数据根 `C:\Users\love_\eVideoAcceptance\v2-rr14b-model-config-ui-20261224`；每轮自动弹出的窗口立即终止，仓库 `toonflow/data` 前后哈希一致。
- 覆盖项：模型配置主页面（模型连接 / 模型目录 / 默认模型）、Provider 新增与编辑抽屉、模型编辑抽屉（含 HappyWan 内置模型）、连接测试成功（200）与失败（401）、模型发现（2 个模型 + 勾选加入）、HappyWan 配置与能力展示（生视频徽标）、HappyWan 连接测试 404 表达、API Key 保留 / 替换 / 清除、1280x960 与 1000x760 两种窗口。
- 受控模拟：连接测试与发现走 `127.0.0.1` 回环桩（`harness/loopbackStubs.ts`，仅回答 `GET /v1/models`），**不是真实模型调用**，也未伪装成真实服务；未出网、未用真实凭据、未产生费用。
- 未覆盖：Kling 真实连接测试/任务测试（会访问外部域名）、任何真实模型调用、已授权（登录）状态下的模型配置页（合成账号已达两台上限，走查使用应用自身“尚未登录（仅浏览）”状态）、全部写路径（归档等）逐一执行。
- 证据：`verification/evidence/v2-rr14b-model-config-ui-20261224/`（39 张截图 + 走查记录 + 测试日志 + 构建摘要 + 凭据回归，已 `seal` / `verify-manifest`）。

### 16.5 自动化测试与构建

目标测试（Bun 1.4.4，隔离 TEMP + 回环，无真实调用）：`controlledModelSafety` 13/0、`klingVideo45` 8/0、`happywanVideo` 11/0、`rr14RealCapabilityClosure` 8/0、`m1RealChatAgent` 6/0、`m2PlanCardProductization` 5/0、`m4BrandCopyI18n` 4/0、`modelCatalogA1` 19/0、`modelCatalogV2` 10/0、`realModelAcceptance04/chatV2` 6/0、Node 策略测试 13/0（合计 103 项，0 失败）。

检查：`server` / `desktop` / `web` typecheck exit 0；隔离临时目录 Web 构建冒烟 exit 0（1152 文件 / 36,380,801 bytes）。未构建正式安装包、未安装、未跑与本轮无关的大规模验证。

### 16.6 凭据安全回归

- 模型目录快照 `config` 只含连接/模型/默认项与 `timeout/retries/headers/organization`，无凭据字段；`keys` 列为 DPAPI blob（328 字符），实测 sqlite 内**无明文 API Key**。
- 清除 API Key 后，`keys` 映射中该连接条目被移除；替换后重新写入 blob；界面只显示 `credentialStatus`（未设置 / 保留已保护的密钥 / 密钥不可解锁）。
- 连接测试错误信息对 API Key redact（`happywanVideo`、`rr14RealCapabilityClosure` 已断言）；桌面桥接层只记录稳定错误码，不回显输入值或路径。
- 本轮 UI 修复未削弱任何凭据保护；UI-09 的修复只影响展示缓存，不改变凭据存储。

### 16.7 未解决问题及原因

1. **真实能力验收未执行**：需负责人授权真实调用与测试凭据（三协议 Chat 分别验证、Vision、Kling Image/Video、HappyWan/Prime）与费用确认；本轮禁止真实调用。→ `EVIDEO_V2_RR14_REAL_CAPABILITY_ACCEPTANCE_PENDING`。
2. **干净机 / 最终安装包**：`D-RR-08` 资源与 U5-L4 未到位；本轮不构建正式安装包。
3. **RR-30 占位清理未做**：合成连接与合成默认模型仍在（UI 已标注“本机合成（仅测试）”），属既有工作项，本轮不扩大范围。
4. **RR-32 / RR-33 未关闭**：真实能力验收与凭据回归的发布结论仍待后续；本轮只做了开发机证据。
5. **登录态走查缺口**：合成测试账号已达两台设备上限，登录被拒；未改动授权账号或设备槽位。建议负责人在干净机或提供可用测试账号时补做登录态模型配置走查。
6. 已知限制 6 项（见 16.3 末）。

### 16.8 文档变更

- `docs/eVideoV2RealModelCapabilityMatrix.md`：新增第 14 节（RR14-A 审查结论、能力状态、HappyWan/Prime 边界与未验证事项、RR14-B 验证、未改变的状态）；未改写第 0–13 节。
- `docs/eVideoV2ReleaseReadinessInventory.md`：新增本节（第 16 节）；未改写第 0–15 节。
- `verification/evidence/v2-rr14b-model-config-ui-20261224/`：新增证据目录（README、data、logs、screenshots、harness）。

### 16.9 状态与后续

- 建议：`EVIDEO_V2_RR14_B_ACCEPTANCE_COMPLETE_PENDING_OWNER_ACCEPTANCE`；工程验收建议 `EVIDEO_V2_RR14_IMPLEMENTATION_ACCEPTED_WITH_KNOWN_LIMITATIONS`；真实能力验收保持 `EVIDEO_V2_RR14_REAL_CAPABILITY_ACCEPTANCE_PENDING`。
- 未关闭：`RR-30`（占位清理）、`RR-32`（真实能力验收）、`RR-33`（凭据回归发布结论）、`RR-01`/`RR-04`（最终包与版本策略）、U5-L3/L4、R4/R5/R6 与内测运营材料；`D-RR-*` 未关闭项不变。
- 本轮不负责 V2.0 正式发布，不构建最终安装包，不执行真实模型调用，不自动启动下一工作包。

---

## 17. RR-30/32/33 发布前产品收口（2026-12-24，`EVIDEO-V2-RR30-32-33`）

性质：**集中工程收口 + 定向验证 + 文档/证据归档**。不改写第 0–16 节的历史结论与决策；第 16 节中“RR-30 未做、RR-32/33 未关闭”的表述按当时状态保留，本轮实际状态以本节为准。未执行真实模型调用、未构建正式安装包、未做干净机安装验收、未执行任何 Git 写操作。

建议状态（Codex 提供，不代替负责人验收）：

```text
EVIDEO_V2_PRE_RELEASE_PRODUCT_CLOSURE_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

### 17.1 Git 基线与工作区保护

| 项目 | 开工实测（2026-12-24 12:19:55） | 收尾实测（2026-12-24 12:33:23） |
| --- | --- | --- |
| 分支 / HEAD | `V1.0.0.0_dev` / `aeab5405adaf485846fe57a980b515734db00d8e` | 未变 |
| 上游关系 | `origin/V1.0.0.0_dev`，ahead 9 / behind 0（未 fetch） | 未变 |
| `git status --porcelain=v1 -uall` | 928 行（121 tracked modified + 807 untracked） | 970 行（124 tracked modified + 846 untracked） |
| staged / stash / worktree | 0 / 0 / 单 worktree | 0 / 0 / 单 worktree |
| 进行中的 Git 状态 | 无 merge/rebase/cherry-pick/revert/bisect；`index.lock` 不存在；冲突 0 | 未变 |
| 受保护授权服务 | PID 9544，`127.0.0.1:8092` Listen，启动于 2026-12-23 15:34:14 | 未停止、未重启、未修改，PID 与监听保持 |
| 并发修改 | 开工前最后写入为 12:17:11（RR14-B 证据）；12:19:30 后所有仓库写入均可归属本轮 | 未观察到其他开发者/会话写入 |

增量：13 个 tracked 文件修改、2 个新增 verification 测试文件、1 个新增证据目录（36 个受 manifest 管理文件）及本轮文档回写。既有 R1–R3、U2–U5、M1–M5、RR14-A/B 的未提交成果全部原样保留，未覆盖、未回滚、未清理。

### 17.2 RR-30 清理范围和结果

**调查范围**：Windows 内测可达的应用窗口/欢迎页/工作台/设置（外观、账号与授权、画布与素材、模型、关于）、模型配置页、Provider/模型编辑、对话与 Creative Plan、成片与导出、用户帮助、用户可见错误/状态提示、安装器诊断路径、默认模型目录、i18n 与产品元数据；同时区分隐藏开发面板、设计评审组件、内部测试夹具和版权归属。

**已清理（普通用户默认路径）**

1. **合成回环默认种子**：`apps/desktop/src/modelCatalogBridge.ts` 原来每次打开模型目录都启动 `startSyntheticLoopbackServer()` 并调用 `seedSyntheticLoopbackCatalog()`，把 3 个合成模型写进目录并把图片/视频设为默认。现改为仅在显式 `EVIDEO_ENABLE_SYNTHETIC_TEST_MODELS=1` 的测试构建启用；正式构建默认不启动回环、不写合成连接/模型/默认值。隔离 V2 dev 桌面宿主首次打开实测：**0 连接 / 0 模型 / 0 默认项 / 0 凭据状态，无 `eVideoSynthetic*`**。
2. **假预览发现/假连接成功**：`catalogPreview.ts` 非桌面回退原返回 `demo-<protocol>` 模型与 `source: "synthetic"` 成功。现删除该分支；无桌面桥时明确提示“真实连接测试与模型发现只能在 Windows 桌面内测版中执行。”
3. **测试域名占位**：`providerDrawer.vue` 的 `https://provider.example.test/v1` 改为 `https://api.example.com/v1`。
4. **连接测试描述残留**：`protocolRegistryA1.ts` 三种对话协议的 `testStrategy` 由 `syntheticLoopback` 改为 `credentialCheck`，与真实 `GET /models` 连接测试/发现一致。
5. **安装器诊断品牌**：`webview2.nsh` 与 `checkWebView2.cs` 的 `toonflowWebView2Check.log` / `toonflowWebView2-*` 改为 `eVideoWebView2Check.log` / `eVideoWebView2-*`。
6. **新增文案 i18n**：为上述非桌面错误提示补齐 `en.json` / `zhCn.json` / `messageSources.json`，M4 英文覆盖测试保持通过。

**保留的内部测试/开发能力**

- `simulatedModels`、`inspectLoopbackModels`、`seedSyntheticLoopbackCatalog`、`startSyntheticLoopbackServer` 保留为 verification 与显式测试构建能力；产品源码扫描确认除 `catalog.ts` 与 `modelCatalogLoopback.ts` 外无调用方，`inspectLoopbackModels` 无产品调用方。现有 `controlledModelSafety`、`modelCatalogV2` 等自动化继续通过。
- 隐藏开发面板（`settings/panels/developer`）与设计评审组件（`reviewIdentity.vue` 等）中的模拟文案保留：Windows 内测 `localPanels` 不包含 developer，`studioExtrasEnabled=false` 使 `/studioReview` 不可达，属必要开发诊断/设计评审资料。
- 不执行数据库迁移；此前开发/验收目录中可能存在的内置合成连接/模型仍保留并继续标注“本机合成（仅测试）”，不进入新安装默认目录。

**受保护项（未删除、未改写）**

- `toonflow/LICENSE`（MIT，`Copyright (c) 2026 HBAI-Ltd`）。
- 关于页“基于 Toonflow-app v2.0.11；原著作权属于 HBAI-Ltd。本内测版不代表上游官方发行。”、“Toonflow MIT 许可证”、“启动动画组件声明”。
- FFmpeg / Bun / WebView2 许可与归属；`@toonflow/*` 包名、`x-toonflow-*` 请求头、`TOONFLOW_*` 环境变量等技术标识。

### 17.3 RR-32 工程验收结果及真实能力限制

**工程验收结论：通过（附既有已知限制），未发现新的发布阻断问题。** 复核项：

1. Provider 添加/编辑/归档、模型添加/编辑/归档、默认模型、连接测试、模型发现、凭据保留/替换/清除流程完整；RR14-B 已修 12 项 UI 问题与 UI-09 测试缓存失效保持有效。
2. 真实连接测试（`GET /models`，不发对话请求、不创建媒体任务）与真实模型发现已区分；非桌面假预览成功已移除。
3. HappyWan / HappyWan Prime 目录、两个内置视频模型、连接测试 404 语义、安全下载与参数边界说明与矩阵一致；真实调用仍未验证。
4. Chat / Vision / Kling Image / Kling Video / HappyWan 能力状态与矩阵一致；Transcription 无入口且白名单外；非 Kling/HappyWan 协议的 image/video 仍为内部合成、UI 不可选。
5. 无合成模型进入新安装默认目录；此前测试数据中的合成项仍有明确标识；不存在“合成能力冒充真实能力”的默认路径。
6. 连接失败 401/403/404/429/5xx、凭据缺失、供应商权限不足均有稳定用户文案；错误不回显 API Key/Bearer（RR-33 同步断言）。

**真实能力限制（不得改写）**

- `REAL_E2E_VERIFIED` 仍为空；本轮没有任何真实模型/媒体调用，未新增真实能力证据。
- Chat 仅 `openai-completions` 有 2026-12-23 历史证据；`openai-responses` / `anthropic-messages` 真实端点未验证；Vision 无真实证据；Kling 仅 `klingImage4` / `klingVideo45Preview` 各有历史单次证据；HappyWan / HappyWan Prime 仍为 `REAL_IMPLEMENTED_NOT_E2E_VERIFIED`。
- `RR-32` 的工程与可用性验收可视为完成，但真实能力验收保持待授权：需负责人提供真实调用授权、测试凭据与费用确认，以及干净 Windows x64 资源。
- 本轮未重跑 RR14-B 的 39 张截图；仅补做清理影响验证（隔离 dev 宿主默认目录为空）。真实桌面登录态模型配置走查缺口、RR14-B 已知限制 6 项保持原记录。

### 17.4 RR-33 凭据安全集中回归结果

基线：既有 DPAPI、SQLite、ACL 与桌面凭据桥接，不改变存储架构、不做数据库迁移。方法：生产 `buildScope`、真实 Windows DPAPI、生产 ACL 助手、隔离目录、合成凭据、回环 401、只读 SQLite 检查与项目 ZIP 导出检查；**不读取/导出/打印真实 API Key，证据不记录任何密钥值**。

| # | 回归项 | 结果 |
| --- | --- | --- |
| 1 | 新增 API Key | 通过；`credentialStatus=stored`，`readSecret` 返回自身值 |
| 2 | 替换 API Key | 通过；新值生效、旧值不可读 |
| 3 | 保留现有 API Key | 通过；改名/改超时后原值保留 |
| 4 | 清除 API Key | 通过；目标连接 keys 映射移除，其他连接保留 |
| 5 | 清除后连接状态/测试缓存同步 | 通过；状态条目移除；catalogPanel 保存/归档后按 connectionId 清缓存 |
| 6 | 错误提示不泄露 Key/Bearer | 通过；对话/HappyWan 回环 401、redact、保存错误与控制台捕获均不含明文 |
| 7 | 前端配置快照不含凭据 | 通过；CatalogSnapshotV2/config 无 API Key/secret/authorization |
| 8 | 日志/诊断/导出/错误对象不泄露 | 通过；SQLite/WAL/SHM 无明文；项目 ZIP 不含模型目录或 Key；目录路径导出 403 |
| 9 | 应用重启后状态一致 | 通过；关闭重开同目录，stored/missing 与 `readSecret` 一致 |
| 10 | HappyWan 同机制 | 通过；同 DPAPI/ACL/credentialStatus/redact 路径 |
| 11 | 不同 Provider 不错误关联 | 通过；Chat 与 HappyWan 增删改互不影响；Endpoint 变更时既有清密钥保护不变 |
| 12 | 不影响模型配置/项目数据 | 通过；连接/模型/默认项保留；项目文件 SHA-256 前后一致 |

### 17.5 实际修改文件及理由

**产品源码（13 个 tracked 文件）**

- `toonflow/electrobun.config.ts`、`apps/desktop/src/globals.d.ts`：新增编译期测试开关 `__EVIDEO_ENABLE_SYNTHETIC_TEST_MODELS__`，默认 false。
- `apps/desktop/src/modelCatalogBridge.ts`：正式路径默认不启动/不种入合成回环；仅在显式测试构建启用。
- `apps/desktop/src/syntheticLoopback.ts`：标注仅 verification/显式测试构建调用边界。
- `packages/modelCatalog/catalog.ts`：标注 `simulatedModels` 仅测试夹具使用。
- `packages/modelCatalog/protocolRegistryA1.ts`：对话协议 `testStrategy` 改为 `credentialCheck`。
- `apps/web/src/components/settings/panels/modelCatalog/catalogPreview.ts`：删除假预览发现/假成功，改为明确不可用提示。
- `apps/web/src/components/settings/panels/modelCatalog/providerDrawer.vue`：移除 `.test` 测试域名占位。
- `apps/desktop/installer/webview2.nsh`、`checkWebView2.cs`：安装诊断日志/临时目录去除旧品牌。
- `packages/i18n/src/locales/en.json`、`zhCn.json`、`messageSources.json`：补齐新错误文案与来源。

**新增验证与证据（untracked）**

- `verification/rr30PreReleaseProductClosure.test.ts`（6 项）：合成隔离、测试夹具调用面、假预览/占位清理、能力入口一致、品牌/版权边界。
- `verification/rr33CredentialSecurityRegression.test.ts`（4 项，含 12 个回归子项）：真实 DPAPI/ACL/重启/跨 Provider/脱敏/ZIP/项目数据。
- `verification/evidence/v2-rr30-32-33-pre-release-closure-20261224/`：README、data、logs、harness 与 manifest。

**文档**

- 本节（Inventory 第 17 节）、`docs/eVideoV2RealModelCapabilityMatrix.md` 第 15 节、`verification/README.md` 追加本轮验证说明；未新建平行规划文档。

### 17.6 自动化验证与构建结果

工具：Bun 1.4.4（仓库锁）；Node v24.19.0 仅用于既有 Node 策略测试；开发机 Windows x64、隔离临时目录、回环/合成输入。

| 验证 | 结果 |
| --- | --- |
| 新增 `rr30PreReleaseProductClosure` / `rr33CredentialSecurityRegression` | 6/0、4/0 |
| 既有定向回归（controlledModelSafety、rr14、happywan、kling、m1–m4、modelCatalogA1/V2、chatV2、r3a、licenseBuildConfig、licenseInternalTestReadiness） | 全部 0 失败（合计 131 项） |
| Node 策略测试（creativePolicy + localGatewayPolicy） | 13/0 |
| 本轮自动化合计 | **154 pass / 0 fail** |
| Server / Desktop / Web typecheck | exit 0 / 0 / 0 |
| 隔离临时目录 Web 构建冒烟 | exit 0；1152 文件 / 36,381,291 bytes |
| 隔离 V2 dev 桌面构建 + 宿主启动 | `electrobun build complete`；默认模型目录 0/0/0/0、无 `eVideoSynthetic*`；仓库 `toonflow/data` 哈希与 creativeRuns 未变 |

未执行：真实模型/媒体调用、正式安装包构建、安装/升级/卸载、干净 Windows x64 R4、RR14-B 39 张截图重跑。

### 17.7 证据归档及 manifest 校验

- 目录：`verification/evidence/v2-rr30-32-33-pre-release-closure-20261224/`
- `seal`：36 个文件生成 `evidence-manifest.json`。
- `verify-manifest`：`ok=true`，`checked=36`，`missing=[]`，`mismatched=[]`，`extra=[]`。
- 证据不包含任何真实或合成 API Key 值；仅保存脱敏摘要、计数、日志与合成测试结果。

### 17.8 未解决问题和已知限制

1. **真实能力验收未执行**：无真实调用授权/测试凭据/费用确认；`EVIDEO_V2_RR14_REAL_CAPABILITY_ACCEPTANCE_PENDING` 继续有效，`REAL_E2E_VERIFIED` 为空。
2. **最终安装包与干净机未做**：U5-L3 授权服务部署、U5-L4 最终 `internal-test` 包、R4 干净机黄金流程、R5 V2→V2 升级/回退、R6 发行说明均未启动；`RR-01` / `RR-04` 未关闭。
3. **未做数据库迁移**：历史开发/验收数据中的合成连接/模型不自动清理，继续明确标注；新安装默认目录为空。
4. **隐藏开发/设计评审面板**：模拟平台、模拟用户/角色等开发诊断文案仍在不可达组件中；不进入 Windows 内测普通用户路径。
5. **RR14-B 已知限制不变**：原生 select 长文本截断、测试结果不留历史、设置页签随内容滚动、抽屉定位、HappyWan 无任务测试面板、i18n 未全量重新 extract；均非本轮阻断。
6. **未重跑 39 张截图**；本轮只做清理影响与默认目录补充验证，不替代 RR14-B 已记录的桌面走查。

### 17.9 后续依赖关系

- **U5-L3 授权服务部署**：依赖负责人提供最终部署地址、管理员凭据与干净/受控主机；本轮未启动、未修改 PID 9544 的 U5-L2 回环实例。
- **U5-L4 最终安装包**：依赖 U5-L3 最终 HTTPS `serviceUrl`、三个内测账号就绪、本轮 RR-30 清理与既有版本策略；须在隔离暂存工程构建并做包内配置断言/秘密扫描/哈希，不得覆盖旧包。
- **R4 干净 Windows x64 ×3**：依赖 U5-L4 候选包、真实调用授权与测试凭据/费用确认、`RR-32` 真实能力验收；本轮不启动。
- **R5 V2→V2 升级/回退**：依赖 U5-L4 候选包与既有 `RR-04` 版本策略；本轮不启动。
- **R6 发行说明**：依赖 R4/R5 结果、最终包身份与已知限制清单；本轮不启动。
- **U5-L5 / 总体验收**：在 U5-L3/L4 与 R4–R6 完成后由负责人组织；本轮只提交工程收口建议。

### 17.10 状态与边界

- 建议状态：`EVIDEO_V2_PRE_RELEASE_PRODUCT_CLOSURE_COMPLETE_PENDING_OWNER_ACCEPTANCE`。
- 本轮只完成 RR-30/32/33 的工程收口、定向验证与证据归档；**不代表 V2.0 可以发放内测**，不自动启动 U5-L3、U5-L4、R4、R5、R6，不替代负责人验收。
- 等待负责人审阅并接受后，再按既有门禁进入下一阶段。

---

## 18. U5-L3 内部测试授权服务部署准备（2026-12-24，`EVIDEO-V2-U5-L3-DEPLOYMENT-READINESS`）

性质：本轮只做**只读调查 + 部署方案设计 + 现有文档更新**。未部署授权服务，未停止/重启/迁移/修改现有实例，未创建租户/账号/设备，未生成或安装证书，未安装 nginx，未修改防火墙，未构建 U5-L4 包，未执行 R4，未调用真实模型，未执行任何 Git 写操作（无 reset/clean/restore/checkout/rebase/merge/commit/push/stash）。第 0–17 节的历史结论不改写；第 5.1、8.1（`RR-02`）、12.2（`D-RR-04`）中 U5-L3 的“未实施”按当时状态保留，**U5-L3 当前实际状态以本节为准**。

最终状态（Codex 建议，不代替负责人决策）：

```text
EVIDEO_V2_U5_L3_DEPLOYMENT_READINESS_COMPLETE_PENDING_OWNER_DECISION
```

> **2026-12-24 范围收敛修订（`EVIDEO-V2-INTERNAL-TEST-LICENSE-MINIMAL-DEPLOYMENT`，见 §19）**：负责人已确认“所有内测人员与负责人同处一个局域网、负责人电脑为唯一内测授权主机、只部署一套独立内测实例、全新独立内测数据库、不要求公网/正式域名/隧道、不建设正式生产运维体系”。据此，本节（§18）中的 **nginx 反向代理方案、六路由白名单模板、Windows 服务化/开机自启、正式 CA 与域名、自动备份与灾备、多管理员与审计体系、访问日志与告警** 一律**推迟到正式发布准备阶段（U5-P）**，**不再属于内测阻断条件**；§18.5–§18.12 的 nginx 拓扑、S0–S12 步骤草案与 §18.13 的 `D-RR-18`/`D-RR-20`/`D-RR-21`/`D-RR-22` 处置已被 §19 取代，**不得作为当前执行依据**。本节保留的只读调查事实（§18.2–§18.4、§18.3.x）、`serviceUrl` 编译期冻结结论（§18.10）与仍成立的技术风险继续有效。**当前推荐方案、阻断判定与负责人待决事项以 §19 为准。**

### 18.1 Git 与工作区基线（2026-12-24 13:15–13:25 实测）

| 项目 | 开工实测 | 收尾实测 |
| --- | --- | --- |
| 仓库 | `E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product` | 同 |
| 分支 / HEAD | `V1.0.0.0_dev` / `aeab5405adaf485846fe57a980b515734db00d8e`（2026-12-18，`docs(v2): 补充 V2 规划…`） | 未变 |
| 上游关系 | `origin/V1.0.0.0_dev`，ahead 9 / behind 0（未执行 fetch） | 未变 |
| `git status --porcelain=v1 -uall` | 970 行（124 tracked modified + 846 untracked）；staged 0 | 970 行（124 + 846）；仅本轮文档回写，未新增/删除文件 |
| `git diff --shortstat` | 124 files changed, 18727 insertions(+), 7245 deletions(-) | 未变 |
| stash / worktree | 0 / 单 worktree（仅主工作树） | 未变 |
| 进行中的 Git 状态 | 无 merge/rebase/cherry-pick/revert/bisect；`index.lock` 不存在；未合并条目 0 | 未变 |
| 并发修改观察 | 本轮开工前最后一次仓库写入为 12:33:33（上一轮 RR-30/32/33 证据封存），此后 44 分钟内无新写入；未观察到其他开发者或会话写入 | 未观察到 |
| 工具链 | 锁定 `bun@1.4.4`（`D:\DevHome\.bun\versions\1.4.4\bun.exe`，本轮 `--version` 实测 1.4.4）；PowerShell 7 / Windows PowerShell 5.1；Git 2.34.1；Windows NT 10.0.26300 x64 | 未变 |

**口径**：本轮相对上一轮基线**零增量文件**；全部既有未提交/未跟踪成果原样保留，未覆盖、未回滚、未清理。`git status` 计数与 12:33 上一轮收尾一致。

### 18.2 受保护授权服务实例未受影响（证据）

| 检查（全部只读） | 实测结果 |
| --- | --- |
| `Get-NetTCPConnection -State Listen -LocalPort 8092` | 仅 `127.0.0.1:8092`，`OwningProcess=9544`；无 `0.0.0.0` / `::` 监听 |
| `Get-CimInstance Win32_Process -Filter "ProcessId=9544"` | `bun.exe`，`CreationDate=2026-12-23 15:34:14`，命令行 `"D:\DevHome\.bun\versions\1.4.4\bun.exe" "<repo>\toonflow\apps\licenseServer\src\index.ts"` —— 与上一轮记录的 PID、启动时间、命令行一致（**未重启**） |
| `GET http://127.0.0.1:8092/api/license/health` | `200 {"code":200,"data":{"status":"ok"},"message":"成功"}` |
| `GET http://127.0.0.1:8092/api/license/admin/users/devices`（无令牌） | `401`（管理 API 仍要求管理员 Bearer） |
| 数据目录 `C:\Users\love_\eVideoAcceptance\u5l2-license-internal-test-20261223`（只读列目录） | 存在：`license.sqlite` 126,976 B（2026-12-23 21:49:05）、`license.sqlite-wal` 424,392 B（2026-12-24 09:04:05）、`license.sqlite-shm`、`owner-handoff.json` 726 B、`server.pid.json` 656 B、`logs\`。本轮**未打开、未复制、未删除**其中任何文件；WAL mtime 说明当日有既有会话写入，但进程未重启 |
| 8443 / 443 / 80 监听 | 均无监听 |
| `nginx` 可执行文件 | `Get-Command nginx` 无结果，常见路径亦未发现 → **当前开发机未安装 nginx** |
| 防火墙规则（`eVideo V2 Internal Test License HTTPS` / 组 `eVideo V2 Internal Test`） | 均不存在（U5-L1 脚本从未执行） |
| 名称/显示名匹配 eVideo、License 的 Windows 服务 | 无（仅系统 `ClipSVC`、`LicenseManager` 等无关服务） |

本轮对受保护实例的**全部操作**：读取监听表、读取进程元数据、一次只读 HTTP GET（health 与无令牌 admin 探测）、只读列目录。未写入、未停止、未重启、未迁移、未修改配置或数据库。

### 18.3 只读调查：现有授权服务实现事实

#### 18.3.1 运行方式

- 独立 Bun 进程，入口 `toonflow/apps/licenseServer/src/index.ts`（`package.json`：`start=bun src/index.ts`、`dev=bun --watch`、`migrate=bun src/migrate.ts`、`build` 产出 `build/index.js`，已被 `.gitignore` 忽略；仓库内存在一份 2026-12-22 的旧构建产物，本轮未使用）。
- 当前受保护实例即以 `bun 1.4.4` 直接运行 `src/index.ts`（源码运行，不是构建产物）。
- 生命周期脚本 `deploy/internal-test/Manage-InternalTestLicenseServer.ps1`（Start/Stop/Restart/Status/Health）：`Start` 先用子进程跑 `migrate`（进程级 env），再 `Start-Process -WindowStyle Hidden -PassThru` 派生 bun 进程，重定向 stdout/stderr 到数据目录 `logs\`，轮询回环健康（默认 20 s），最后写 `server.pid.json`（pid/startedAtUtc/indexPath/dataDirectory/host/port/日志路径；**不含**管理员凭据）。
- **没有** Windows 服务注册、没有 NSSM/WinSW 等包装、没有计划任务、没有开机自启、没有崩溃自动重启、没有 watchdog。
- `Stop` 使用 `Stop-Process -Force`（硬终止）。代码中的 `SIGINT`/`SIGTERM` 优雅关闭（`server.close()` → `database.client.close()` → `exit(0)`）在 Windows 生命周期脚本路径下**不会被触发**；SQLite 依靠 WAL 崩溃恢复保持一致。
- 端口占用保护：`Start` 先 `TcpListener(127.0.0.1, 8092)` 探测，占用即报错拒绝，不会干扰其他服务；`Status` 同时校验 pid 身份（启动时间 ±2 s 与命令行匹配 `src/index.ts`）、健康响应与“仅回环监听”，任一不满足 `ok=false` 并退出 1。

#### 18.3.2 启动入口、健康检查与关闭机制

| 项 | 现状（代码依据） | 结论 |
| --- | --- | --- |
| 启动入口 | `src/index.ts`：读 env → 解析数据目录 → `loadConfig` → `openLicenseDatabase`（含 ACL 收紧与迁移）→ `app.listen(host, port)`；失败打印原因并 `exit(1)` | 有独立入口，但**完全依赖环境变量**，无命令行参数、无配置文件、无服务管理器集成 |
| 健康检查 | `GET /api/license/health` 固定返回 `{code:200,data:{status:"ok"}}`；**不访问数据库、不检查磁盘/证书/反代** | 仅为**存活探针**，不等于“可登录”；且 U5-L1 反代模板不代理该路径（只回环可用） |
| 关闭机制 | `SIGINT`/`SIGTERM` → `server.close` + 关闭数据库 + `exit(0)`；Windows 脚本用硬终止 | 优雅关闭代码存在，但内测部署路径实际为硬终止；无排空、无停机前检查 |
| 迁移入口 | `src/migrate.ts`：`assertInternalTestRuntime` + 打开库（触发迁移）后关闭 | 存在；`Start` 自动先跑 |

#### 18.3.3 本机地址、固定端口与开发默认值

| 变量 | 默认（`src/config.ts`） | 内测部署含义 |
| --- | --- | --- |
| `EV_LICENSE_ENVIRONMENT` | `production` | **必须显式设 `internal-test`**；否则按生产语义允许任意 host/port，且不做数据目录隔离校验 |
| `EV_LICENSE_HOST` | `127.0.0.1` | `internal-test` 强制必须为 `127.0.0.1`，否则拒绝启动 |
| `EV_LICENSE_PORT` | `8092` | `internal-test` 强制必须为 `8092`，否则拒绝启动 |
| `EV_LICENSE_DATA_DIR` | `<apps/licenseServer>/data`（生产且未设置时，**落在仓库内**） | `internal-test` 强制必填、绝对路径、仓库外、且不在 `%LOCALAPPDATA%\eVideoV2` 与 `%LOCALAPPDATA%\eVideo` 内 |
| `EV_LICENSE_ADMIN_TOKEN` | 无（必填，32–512 字符） | 只从 env 或脚本隐藏输入读取；不写库、不写文件、不进日志；每次启动都要重新提供 |
| 其余 TTL/限流 | 见 readme 表（Access 900 s、Refresh 30 天滑动、会话上限 90 天、失败 5 次锁 900 s、登录限流 120/600 s） | 内测沿用默认值；不得把 `EV_LICENSE_LOGIN_RATE_LIMIT` 设为 0 |

结论：**服务本身不含任何 LAN/HTTPS 能力**（Express `app.listen` 明文 HTTP，未设 `trust proxy`），LAN 访问只能靠外部 TLS 终止；端口 8092 与回环监听是 `internal-test` 的硬约束，不是可配置项。客户端侧地址来自包内 `licenseService.json`（发布构建）或 dev 环境变量 `EV_LICENSE_SERVICE_URL`（仅开发构建），代码中没有硬编码的正式/测试地址。

#### 18.3.4 用户、租户、设备激活与授权状态的保存方式

单一 SQLite 文件 `<数据目录>\license.sqlite`（`bun:sqlite` + Drizzle，`journal_mode=WAL`、`foreign_keys=ON`、`busy_timeout=5000`）。表（`src/db/schema.ts`）：

| 表 | 内容 | 敏感度 |
| --- | --- | --- |
| `licenseTenant` | 租户名、状态、禁用时间 | 低 |
| `licenseUser` | 所属租户、`userName`、`userNameKey`（唯一）、`passwordHash`（Argon2id）、状态、失败次数、锁定截止、最后登录 | 高（口令哈希） |
| `licenseEntitlement` | 每用户固定 `expiresAt` | 中 |
| `licenseDevice` | `deviceKey`（**明文**）、名称、平台、`slot ∈ {1,2}`、状态、激活/撤销时间；唯一索引 `(userId, deviceKey)` 与 `(userId, slot)` | 高（可作设备身份冒用凭据） |
| `licenseSession` | `refreshTokenHash`（SHA-256）、`previousRefreshTokenHash`、到期、撤销原因 | 高 |
| `licenseAccessToken` | `tokenHash`（主键）、会话、到期、撤销 | 中 |
| `licenseAuditLog` | 管理员操作与会话/设备事件（仅标识与状态） | 中 |

迁移：`licenseSchemaMigration` 版本表 + 版本化迁移（幂等）；数据库版本高于代码支持版本时在**任何写入前**只读预检并 `LICENSE_DATABASE_VERSION_TOO_NEW` 拒绝启动，不自动降级。

#### 18.3.5 数据目录、日志目录、配置目录

| 类别 | 位置 | 说明 |
| --- | --- | --- |
| 数据目录 | `EV_LICENSE_DATA_DIR`（内测必须仓库外绝对路径）；当前 U5-L2 实例为 `C:\Users\love_\eVideoAcceptance\u5l2-license-internal-test-20261223` | 目录本身在每次启动/迁移时被 `icacls` 收紧：移除继承与宽泛主体，仅授予“当前服务进程账号 + SYSTEM + Administrators”完全控制，既有子项 `/reset` 继承；失败即拒绝启动（`src/lib/windowsAcl.ts`） |
| 日志目录 | `<数据目录>\logs\server-<yyyyMMdd-HHmmss>.stdout.log` 与 `.stderr.log` | 由生命周期脚本重定向产生；服务自身只写 stdout/stderr（启动 3 行、关闭 1 行、内部错误摘要 ≤200 字符）；**无 HTTP 访问日志、无轮转、无保留策略**；日志位于数据目录下，随目录 DACL 受保护 |
| 配置目录 | **不存在** | 无配置文件、无 `.env`、无注册表项；全部参数为进程级环境变量；管理员凭据每次启动现场提供 |

#### 18.3.6 备份、恢复与迁移机制

- **没有**备份或恢复实现：`apps/licenseServer/src`、`deploy/` 全部脚本与 readme 中不存在 backup / VACUUM / `.bak` 逻辑（本轮全量检索）；readme 只写“升级前仍应备份”，无自动执行。
- **有**：版本化迁移、迁移幂等、高版本 fail-closed（`verification/licenseMigrationSafety.test.ts` 6 项，本轮复跑通过）。
- 因此“已有备份恢复能力”**不成立**；`RR-16`（License Server 数据备份与恢复）仍为未实施，本轮不得声称已有备份。

#### 18.3.7 认证、访问控制与安全日志

| 维度 | 已有 | 缺失（内测部署需知悉） |
| --- | --- | --- |
| 用户认证 | Argon2id 校验（未知账号也执行一次校验防枚举）、连续失败 5 次锁 900 s、按来源 IP 登录限流 120 次/600 s（内存固定窗口，重启清零）、Refresh 轮换 + 复用即撤销会话、Access Token 只存哈希 | 无 MFA、无自助改密、无自助注册；限流不跨重启/多实例共享 |
| 管理员认证 | 单一共享 Bearer（`EV_LICENSE_ADMIN_TOKEN`，仅 env）；普通用户令牌一律 401 `ADMIN_UNAUTHORIZED`；`sameAdminToken` 常量时间比较 | 无多管理员/最小权限分离、无凭据轮换流程（只能改 env 重启）、无管理 UI、无审计查询接口 |
| 访问控制 | 反代模板六路由方法白名单 + 默认 404、不代理 admin/health；管理 API 仅回环；无 CORS、`no-store`、`nosniff`、16 KiB body 上限、关闭 `x-powered-by`/`etag` | 应用层无 IP 白名单、无 mTLS；反代后 Express 看到的对端恒为 `127.0.0.1`，**应用层登录限流退化为所有测试人员共享同一桶**（120 次/600 s 全局），真实对端限流只在 nginx 层（`$binary_remote_addr`） |
| 安全日志 | `licenseAuditLog`（管理操作、会话撤销、登出、设备撤销）；启动/关闭/内部错误摘要写 stdout/stderr | 无访问日志、无登录成功/失败日志、无告警、无集中收集；审计表无导出接口 |
| 传输安全 | 仅回环明文 HTTP；LAN 侧依赖 nginx TLS 1.2/1.3 模板（未在真实 nginx 验证） | 服务自身无 TLS |

#### 18.3.8 开发默认值、测试账号、测试地址与不适合内测部署的配置

1. `EV_LICENSE_ENVIRONMENT` 默认 `production`，且生产语义下 `EV_LICENSE_HOST` 可被设为 `0.0.0.0`、数据目录默认落在仓库内 → 若负责人手工执行 `bun run start` 而不显式设置内测变量，会得到“明文 HTTP + 仓库内数据库”的错误形态。部署必须只用生命周期脚本 + `internal-test`。
2. U5-L2 隔离库内含合成租户与两个合成账号（`u5l2-owner-20261223`、`u5l2-expiry-auto-20261223`）以及 `owner-handoff.json`（含合成口令）。**该目录不得作为内测实例的数据目录**，也不得与内测实例共用。
3. 模板均为占位符：`licenseService.internal-test.template.json`（`serviceUrl: ""`）、`owner-inputs.template.json`、`nginxRateLimit.txt`（`<OWNER_LAN_IP>` 等）。模板不能直接打包或直接上线。
4. 客户端 dev 构建允许 `EV_LICENSE_SERVICE_URL=http://127.0.0.1:8092`（U5-L2 人工验收路径）；发布构建只读包内 `licenseService.json`，且 `internal-test` 只接受 RFC1918 LAN IPv4 字面量 + 显式 1024–65535 端口（不得 8092）+ 根路径。
5. 开发机上同时存在与本次无关的其他 `0.0.0.0` 监听（SSH 22、RDP 3389 等）与 WSL/Hyper-V 虚拟网卡（`172.17.224.1`、`172.23.32.1`）→ 反代必须**按具体 LAN IP 绑定**，不得 `0.0.0.0`；本轮未触碰这些既有监听。

#### 18.3.9 U5-L2 真实桌面验收结果对部署方案的约束

| U5-L2 事实（`docs/eVideoV2U5L2LocalDesktopAcceptanceReport.md`） | 对 U5-L3 的约束 |
| --- | --- |
| 隔离 `internal-test` 实例仍在运行并占用 `127.0.0.1:8092`（PID 9544） | `internal-test` 强制 8092，**同一台机器无法并行第二个实例**。部署前必须由负责人决定：停止 U5-L2 验收实例（`-Action Stop`，数据目录保留不动）或改在另一台主机部署 |
| U5-L2 的 Desktop 人工验收（WP2/WP4/WP5）仍为 `PENDING_OWNER_MANUAL_ACCEPTANCE`，且只能走 dev 构建 + 回环地址 | 真实登录验收要等 U5-L3/U5-L4；U5-L3 不得把 U5-L2 人工项视为已通过，也不得代替它 |
| U5-L2 已真机验证生命周期脚本 Start/Status/Health/Stop/Restart（自动化 34/34 PASS） | 部署可复用该脚本，不需要新增进程管理代码（除负责人另选服务化） |
| 已知行为：`Start`/`Restart` 派生进程继承调用方 stdout 管道（用管道或子表达式捕获会挂起）；PS 5.1 需 `-Encoding UTF8`（已修） | 部署步骤必须写“直接调用、不要管道捕获”；脚本保持 ASCII-only |
| 自动化验证到“授权客户端模块 + DPAPI + 真实 8092 服务”层；停服 → 1 ms 检出 `RESTRICTED/NETWORK_UNAVAILABLE`；起服 → `verifyNow` 9 ms 恢复 | 部署验收可用“停 nginx → 受限 / 恢复 → 重新验证”的等价路径观察客户端 fail-closed；证书/网络失败同样归入 `NETWORK_UNAVAILABLE` |
| U5-L2 数据目录在 `C:\Users\love_\eVideoAcceptance\...`（用户配置目录内），DACL 收紧为当前用户 + SYSTEM + Administrators | 内测实例必须用**新的独立数据目录**；不得复用，也不得把备份放回验收目录 |

### 18.4 状态归类（本轮只读核对结论）

| 归类 | 项 |
| --- | --- |
| **已有实现且已验证**（开发机 / 自动化） | `internal-test` 配置隔离约束（强制回环 8092、数据目录仓库外且非 eVideo 用户目录）；数据目录 ACL 收紧与失败即拒绝启动（U5-L2 真机 `ok=true`）；版本化迁移/幂等/高版本 fail-closed；生命周期脚本 Start/Status/Health/Stop/Restart（U5-L2 真机）；健康检查接口；管理 API 需管理员 Bearer（本轮 401 实测）；反代模板六路由白名单/默认 404/不代理 admin 与 health（静态断言）；客户端 `internal-test` `serviceUrl` 校验；`internal-test` 发布策略忽略运行时环境变量；打包断言（唯一 `licenseService.json`、不得含 licenseServer 代码或 sqlite、须与构建目标一致——机制已有，隔离包路径用过，`internal-test` 路径未跑） |
| **已有实现但未验证** | 真实 nginx 加载该模板（`nginx -t`、真实转发、限流）；证书脚本对真实证书/私钥的检查；TLS 端点预检；防火墙脚本真实创建/撤销；**Desktop（Bun 1.4.4 全局 `fetch`）是否信任 Windows 证书存储中的测试 CA 根**（间接静态证据：`bun.exe` 导入 `CRYPT32.dll` 的 `CertOpenStore`/`CertEnumCertificatesInStore`/`CertGetEnhancedKeyUsage`/`CertCloseStore`，且二进制含 `NODE_EXTRA_CA_CERTS`/`SSL_CERT_FILE`/`SSL_CERT_DIR`/`NODE_TLS_REJECT_UNAUTHORIZED` 字符串；但枚举哪个存储、打包后是否生效均未实测）；反代后应用层登录限流退化与 nginx 层限流是否误伤正常测试；交互式派生进程在注销/重启后是否存活；客户端证书/网络失败的用户可见文案 |
| **需要新增实现**（本轮不实施，仅在负责人选择对应方案时才成立） | Windows 服务/开机自启（若选服务化）；自动备份脚本或在线一致性备份（`VACUUM INTO`）；应用内加载私有 CA（仅当实测 Bun 不信任系统根时）；服务内 HTTPS 终止（若不用 nginx）；日志轮转；部署来源哈希清单（也可只做文档记录） |
| **需要负责人决策** | `D-RR-04`（参数与执行批准）+ 本轮新增 `D-RR-18`–`D-RR-22`（见 18.13） |

### 18.5 推荐部署拓扑（最小 LAN HTTPS）

```text
测试人员 Windows x64 测试机
  eVideo V2.0 internal-test 安装包（U5-L4 产出，包内 licenseService.json = https://<LAN-IP>:8443）
    └─ Desktop 主进程（Bun 1.4.4 运行时，全局 fetch，系统证书校验，不跳过）
         │  HTTPS（仅六个客户端路径+方法）
         v
负责人 PC  LAN IP : 8443（nginx，只绑定该 LAN IP）
         │  HTTP 127.0.0.1:8092（回环）
         v
License Server（EV_LICENSE_ENVIRONMENT=internal-test，独立 SQLite 数据目录，独立管理员凭据）
```

| 组件 | 现状 | 职责 |
| --- | --- | --- |
| License Server（`apps/licenseServer`） | 已有；`internal-test` 模式已验证可启动 | 账号/租户/授权/设备权威判断；仅监听 `127.0.0.1:8092` |
| 生命周期脚本 `Manage-InternalTestLicenseServer.ps1` | 已有；U5-L2 真机验证 | 迁移、启动、停止、重启、状态、健康 |
| nginx（Windows） | **未安装、未验证** | LAN HTTPS 终止；六路由方法白名单；默认 404；按真实 TCP 对端限流；不代理 admin/health |
| 测试服务器证书 + 私钥 | **未签发** | 证明 `https://<LAN-IP>:8443` 身份；IP SAN；由测试机信任的 CA 签发 |
| 测试机根 CA 信任 | **未安装** | 让测试机默认 TLS 校验通过（不允许客户端跳过） |
| Windows 防火墙入站规则 | 脚本已有，**未执行** | 仅允许指定测试网段访问 `LAN IP:8443`（TCP），仅 Domain/Private |
| 仓库外数据目录 | **未创建** | 保存 `license.sqlite`(+WAL/SHM)、`logs\`、`server.pid.json` |
| 包内 `licenseService.json` | 机制已有，**U5-L4 未构建** | 提供唯一最终 `serviceUrl` 与 `internal-test` 环境 |

不引入：公网暴露、云主机、托管数据库、负载均衡、多实例、SSO/RBAC、监控平台、自动备份服务、容器化。内测规模（3 个账号、每账号 2 台设备、单一负责人主机）不需要。

### 18.6 网络访问

| 项 | 结论 | 依据/说明 |
| --- | --- | --- |
| 服务监听地址 | License Server 保持 `127.0.0.1:8092`（不可改）；nginx 只监听 `192.168.2.90:8443`（**当前实测 LAN IP**，待负责人确认稳定值） | `internal-test` 强制回环 8092；nginx 模板 `listen <OWNER_LAN_IP>:<HTTPS_PORT> ssl`，禁止 `0.0.0.0`/`[::]`/`*` |
| LAN 内访问方式 | 测试人员用 `https://<LAN-IP>:8443`，只有 Desktop 主进程发起请求；Local Server 不直接访问授权服务（授权状态由 Desktop 进程内注入） | `apps/desktop/src/index.ts` 读包内配置；`apps/server/src/utils/license/enforcement.ts` 只认进程内 `ServerLicenseAuthority` |
| HTTPS 终止位置 | nginx（负责人 PC 上），TLS 1.2/1.3；nginx → 服务为明文回环 | 服务自身无 TLS；模板 `ssl_protocols TLSv1.2 TLSv1.3`、`server_tokens off` |
| 反向代理是否必要 | **必要**（当前实现下）。替代方案只有：在 `licenseServer` 内实现 HTTPS 终止（需新增实现 + 安全复审，本轮不建议）；其他反代（IIS/ARR、Caddy 等）需重新做同等安全验证 | 客户端配置只接受 `https`；`internal-test` 强制服务回环 8092 |
| 防火墙开放端口 | 仅入站 TCP `8443`，来源限定 RFC1918 窄网段（建议先 `/29` 或具体测试机 `/32`），仅 Domain/Private Profile，禁止边缘遍历；**不开放 8092**；不触碰其他规则 | `Add/Get/Remove-InternalTestFirewallRule.ps1` 固定规则名/组、存在同名不覆盖、按唯一 `Name` 删除、支持 `-WhatIf` |
| 是否暴露公网 | **否**。不做路由器端口映射、不做内网穿透/隧道、不上云 | `OD-01` 明确“负责人本地部署”；测试人员必须与负责人同处一个 LAN（当前 `192.168.2.0/24`，网关 `192.168.2.1`）。若测试人员不在同一局域网，属需负责人另行决策的阻断项，不得默认暴露公网 |
| 本机网络现状（实测） | 以太网 `192.168.2.90/24`（**DHCP**），网络配置文件 `Private`；另有 WSL/Hyper-V 虚拟网卡 `172.17.224.1/20`、`172.23.32.1/20`；无 8443/443 监听 | 多网卡 + DHCP 两点都必须由负责人处置（绑定具体 IP；IP 稳定性见 18.13 `D-RR-22`） |

### 18.7 HTTPS 与证书

1. **推荐证书获取方式**：由**公司内部 CA** 为负责人 PC 签发一张服务器证书（SAN 必须含 `IP:192.168.2.90`，EKU 含 `serverAuth`，可带 1 年有效期）。备选：**独立测试 CA**（离线生成、仅内测用），根证书由负责人以受控方式安装到测试机。
2. **不能用自签名证书或公共 CA 代替**：`serviceUrl` 被 `internal-test` 校验限定为 RFC1918 IPv4 字面量，公共 CA 不为私有 IP 签发；未经信任的自签名证书会被 Windows/Bun 默认校验拒绝。因此“自签名即可”不成立——要么让签发 CA 进入测试机信任存储，要么客户端无法连接。
3. **证书文件与私钥**：证书链（叶+中间）与私钥放在负责人 PC 仓库外的受控目录；私钥 ACL 不得含 `Everyone`/`Users`/`Authenticated Users` 等宽泛主体；**不得**进仓库、安装包、证据、云盘；备份须同等级保护。`Test-InternalTestCertificate.ps1` 已实现这些检查（SAN、有效期、EKU、私钥 ACL、证书/私钥匹配、链验证），但**未在真实证书上执行过**。
4. **测试客户端如何信任**：把签发 CA 的根证书安装到测试机的“受信任的根证书颁发机构”（优先机器级，需管理员；或当前用户级）。分发方式建议由 IT/GPO 下发，或负责人按受控步骤在每台测试机手工安装并记录——两种都需要负责人批准（会修改测试机信任库）。
5. **未验证点（必须最先实测）**：Desktop 主进程用 Bun 1.4.4 的全局 `fetch` 访问 `https://<LAN-IP>:8443` 时，是否读取 Windows 根证书存储（以及读机器级还是用户级）。仓库内无此实测证据；仅有静态间接证据（`bun.exe` 导入 `CRYPT32.dll` 的 `CertOpenStore`/`CertEnumCertificatesInStore`/`CertGetEnhancedKeyUsage`/`CertCloseStore`，且含 `NODE_EXTRA_CA_CERTS`/`SSL_CERT_FILE`/`SSL_CERT_DIR`/`NODE_TLS_REJECT_UNAUTHORIZED` 字符串）。**若实测不信任**：内测包的 `internal-test` 配置无法注入运行时 CA 环境变量，只能新增“应用内加载私有 CA”的实现（新工作包、需负责人批准），否则 LAN HTTPS 方案不成立。这一条是本方案最大的技术不确定性。
6. **证书更新与过期处理**：客户端不做证书固定（无 pinning），只做链与有效期校验 → 续期只需替换 nginx 的证书文件并 `nginx -s reload`，**不需要重出安装包**（前提：LAN IP 与端口不变）。建议在到期前 ≥14 天续期并登记到期日；服务证书过期后客户端 TLS 校验失败 → 进入受限状态（见第 7 条），因此到期日必须纳入内测运营日历（`D-RR-09` 责任人）。
7. **证书错误时客户端应如何表现**：代码中没有任何跳过校验的开关（无 `rejectUnauthorized=false`、无自定义 CA 回调、无 `-SkipCertificateCheck` 路径）；TLS 失败 → `fetch` 抛错 → `kind="network"` → 登录阶段 `UNAUTHENTICATED/NETWORK_UNAVAILABLE`，已授权会话转 `RESTRICTED/NETWORK_UNAVAILABLE`，受保护操作全部 `403 LICENSE_RESTRICTED`，只读浏览仍可，**无离线宽限**。用户可见提示应为网络/服务不可用类文案，不得直出内部错误码或证书细节（具体文案在 U5-L4/R4 核对，属 `RR-13`/`RR-30`）。

### 18.8 服务运行

| 项 | 推荐做法 | 依据/限制 |
| --- | --- | --- |
| 运行方式 | **短期最小方案**：沿用 U5-L1 生命周期脚本（`Start-Process -WindowStyle Hidden` 派生 Bun 进程，负责人账号交互会话）。**不推荐**为内测引入 Windows 服务包装（NSSM/WinSW 等第三方二进制需来源审批与安全复核） | 现有脚本已在真机验证；无服务化代码。若负责人要求无人值守/开机自启 → 选 `D-RR-20` 方案 B，另立工作包 |
| 启动 / 停止 / 异常恢复 | 启动：`-Action Start`（自动迁移 → 起进程 → 等健康 → 写 PID）。停止：`-Action Stop`（硬终止 → 清 PID）。检查：`-Action Status`（pid 身份 + 健康 + 仅回环监听）与 `-Action Health`。异常：进程死 → `Status ok=false`、PID 文件变 stale，`Stop` 清理后 `Start`；**无自动重启**，需负责人手工恢复 | 脚本硬编码 `127.0.0.1:8092` 与锁定 Bun 版本校验；`Start`/`Restart` 不要用管道或 `$(...)` 捕获输出（会挂起） |
| 服务运行账户与最小权限 | 以负责人的**普通（非提权）用户账号**在交互会话中运行；数据目录 DACL 自动收紧为“该用户 + SYSTEM + Administrators”；不要把服务以 SYSTEM/管理员身份长期运行（除非走服务化并重新评估 ACL 与凭据保管） | `enforceWindowsLicenseDataAcl` 以当前进程账号 SID 授权；`Stop-Process`/`icacls` 需同一账号或管理员 |
| 日志与敏感信息保护 | 服务日志 = `<数据目录>\logs\server-*.stdout/stderr.log`（仅启动 3 行、关闭 1 行、内部错误摘要 ≤200 字符）；日志随数据目录 DACL 受保护。nginx 日志放仓库外、ACL 收紧、不开启请求体记录。**任何文档、证据、脚本、PID 文件、日志均不得出现管理员凭据、测试账号口令、令牌、私钥** | 代码中无访问日志、无登录日志；`licenseAuditLog` 只记标识与状态；生命周期脚本不落凭据 |
| 端口占用与异常处理 | 8092 被占 → `Start` 直接拒绝（当前正被 U5-L2 实例 PID 9544 占用）；8443 被占 → nginx 启动失败（先测端口）；证书缺失/权限不足 → nginx 启动失败；配置错误 → `nginx -t` 拦截；nginx 停 → 客户端受限，恢复后下一次验证/受保护操作自动恢复。**异常处理不得用“关闭登录限流”“跳过 TLS 校验”“改监听 0.0.0.0”等方式绕过** | 脚本端口探测 + 健康等待 + stderr 摘要；模板默认 404 |

### 18.9 持久化与备份

1. **持久化位置**：新的独立数据目录（建议 `C:\ProgramData\eVideo\LicenseInternalTest`，由负责人确认；必须绝对路径、仓库外、不在 `%LOCALAPPDATA%\eVideoV2` 与 `%LOCALAPPDATA%\eVideo` 内、非盘符根、**不得复用 U5-L2 验收目录**）。内容：`license.sqlite`、`license.sqlite-wal`、`license.sqlite-shm`、`logs\`、`server.pid.json`。
2. **现状声明**：**没有**备份/恢复工具，也没有恢复演练记录（见 18.3.6）。以下为待负责人确认的建议，不视为已具备能力。
3. **备份频率与保留（建议）**：每次数据变更前后各 1 份（建租户/账号、改到期、撤销设备、迁移、换目录）；每个测试日结束 1 份；保留最近 7 个日备 + 全部变更前备份，至少保留到内测结束；文件名带 UTC 时间戳。
4. **备份方法（最小、零新代码）**：`Stop` → 复制 `license.sqlite` **连同** `license.sqlite-wal`（`-shm` 可一并）→ `Start` → `Status`/`Health` 复核。**不得只复制主库文件**：生命周期脚本是硬终止，不做 checkpoint，已提交事务可能仍在 WAL 中。可选增强（需新实现、另行批准）：用 `bun:sqlite` 的 `VACUUM INTO` 做在线一致性备份。
5. **恢复流程**：`Stop` → 把当前损坏/待替换文件改名留证（不直接删除）→ 放回备份文件（主库 + WAL）→ `Start` → `Status`/`Health` → 用管理员只读查询核对租户/账号/设备（不新建）→ 用已知账号验证登录 → 记录恢复时间点与丢失窗口。
6. **备份文件保护**：放仓库外的独立备份目录（建议 `C:\ProgramData\eVideo\LicenseInternalTestBackups`），ACL 仅负责人账号 + SYSTEM + Administrators；不上传云盘、不外发、不进仓库/证据；备份含 Argon2id 口令哈希与**明文 `deviceKey`**，按敏感数据处理；确需外带必须加密并另行批准。
7. **数据丢失/损坏对内测账号与设备激活的影响**：恢复到较早快照 → 丢失该时间点之后创建的租户/账号/设备激活/延期/审计；会话表回退 → 快照之后签发的 Refresh/Access Token 在恢复库中不存在，测试人员会收到 `REFRESH_TOKEN_INVALID`/`ACCESS_TOKEN_INVALID` 并需重新登录；完全丢失且无备份 → 三个账号、固定到期日、设备激活全部需重建（`RR-31`），已占用的设备槽位须先由管理员撤销旧设备，否则新登录会 `DEVICE_LIMIT_REACHED`；客户端只保存 DPAPI 保护的 `deviceKey`/Refresh Token，**无法从客户端恢复服务端状态**。
8. 本轮未创建任何备份、未做恢复演练；不得把本节当作已有备份能力的证据。

### 18.10 最终 `serviceUrl` 与 U5-L4 衔接

| 项 | 结论 |
| --- | --- |
| 形式 | `https://192.168.2.90:8443`（示例为当前实测 LAN IP，最终值由负责人确认）。规则：`https` + RFC1918 IPv4 **字面量** + 显式端口 1024–65535（≠8092）+ 根路径 + 无凭据/查询串/片段。**不接受**主机名/域名、`localhost`、`127.0.0.1`、`http`、带路径 |
| 配置来源 | U5-L4 构建命令 `--license-environment internal-test --license-service-url https://<LAN-IP>:8443` → 生成 `build/desktop/licenseService/licenseService.json` → 打入包内 `Resources/app/resources/licenseService.json`。运行期只读该文件；发布构建忽略 `EV_LICENSE_SERVICE_URL` / `EV_LICENSE_VERIFY_INTERVAL_SECONDS`（编译期冻结） |
| 环境隔离 | `environment` 必须为 `internal-test`；与构建目标不一致、字段集合不符、含秘密字段、文件缺失/超限 → 解析失败 → 客户端 `SERVICE_NOT_CONFIGURED` 受限（fail-closed）。`production`/`isolated` 语义保留 |
| localhost / 127.0.0.1 / 开发端口泄漏风险 | 机制上已阻断：① `licenseService.internal-test.template.json` 的 `serviceUrl` 为空 → 无法通过校验；② 模板文件不在打包复制清单，发布构建只注入生成的 `licenseService.json`（dev 构建不注入）；③ 打包断言要求归档与最终安装包内**恰好一个** `licenseService.json` 且与构建目标逐字段一致，且不得含 `licenseServer` 目录或 `license.sqlite`；④ 客户端 `internal-test` 校验拒绝回环/公网/域名/8092/带路径；⑤ 反代不代理 health 与 admin。**但最终 `internal-test` 包从未构建** → 必须在 U5-L4 实包上复验（唯一配置 + 值与 U5-L3 记录一致 + 秘密扫描 + 不覆盖旧包） |
| 与 U5-L4 的衔接（本轮不构建） | ① U5-L3 连接验收通过并产出“最终 `serviceUrl`”，由负责人书面确认；② 该值作为 U5-L4 唯一构建参数；③ U5-L4 包内 `licenseService.json` 的 origin 必须与 U5-L3 部署记录逐字符一致，不一致即阻断；④ **`serviceUrl` 编译期冻结** → LAN IP 或端口变化必须重出包并重新分发（因此 IP 稳定性是硬前置条件）；⑤ U5-L4 另需满足 U5-L2 人工项、`RR-30` 清理、`RR-04` 版本策略、三个账号就绪（`RR-31`）；⑥ 管理员凭据、私钥、License Server 代码与数据库**永不入包** |

### 18.11 与现有受保护实例的隔离

| 维度 | 受保护实例（当前开发机） | 未来内测实例（待部署） |
| --- | --- | --- |
| 进程 | PID 9544，`bun 1.4.4` 运行 `src/index.ts`，启动于 2026-12-23 15:34:14，**仍在运行** | 新建进程（部署时由负责人启动），新 PID |
| 监听 | `127.0.0.1:8092` | 同样 `127.0.0.1:8092`（`internal-test` 硬约束）→ **同一台机器二者互斥** |
| 数据目录 | `C:\Users\love_\eVideoAcceptance\u5l2-license-internal-test-20261223`（含合成租户/账号与 `owner-handoff.json`） | 新建独立目录（建议 `C:\ProgramData\eVideo\LicenseInternalTest`） |
| 管理员凭据 | U5-L2 当次运行期随机生成（未落盘） | 负责人新建的独立管理员凭据（不与验收凭据复用） |
| 用途 | U5-L2 本机人工验收的临时隔离实例 | `OD-01` 内测授权服务（三个内测账号） |
| 生命周期 | 保留至负责人决定停止/删除 | 内测期间运行 |

- **硬冲突与独立部署方案**：`internal-test` 强制 8092，因此“新实例”与“受保护实例”**不能同时存在**。最小方案：负责人完成 U5-L2 人工验收后，由负责人**明确批准**执行 `Manage-InternalTestLicenseServer.ps1 -Action Stop -DataDirectory <U5-L2 目录>`（仅停进程，**不动其数据目录与证据**），确认 8092 空闲，再用新数据目录启动内测实例。备选：在另一台负责人可控 Windows 主机部署（需重新提供全部参数并重做本方案的只读核对）。**未经负责人批准不得停止该实例**（本轮未停止、未重启、未迁移、未修改）。
- **不得**：把内测实例指向 U5-L2 的数据目录或复用其管理员凭据；把内测库与验收库合并；修改 PID 9544 的进程、配置或数据库；把 U5-L2 目录下的文件当作内测备份。

### 18.12 部署准备结论

**1. 推荐部署拓扑**：见 18.5（负责人 PC 上的 nginx LAN HTTPS 终止 → 回环 8092 的 `internal-test` License Server；测试机用 U5-L4 包内冻结的 `https://<LAN-IP>:8443`）。

**2. 必需组件与职责**：见 18.5 表（License Server、生命周期脚本、nginx、证书与私钥、测试机根 CA 信任、防火墙规则、仓库外数据目录、包内 `licenseService.json`）。

**3. 部署前置条件**

- 负责人已接受 U5-L1 / U5-2（`D-RR-05`），并明确 U5-L2 人工验收的处置（完成或书面豁免）；
- 负责人确认 LAN IP 稳定（建议静态地址或 DHCP 保留）、测试网段、Windows 网络配置文件为 Private/Domain；
- 负责人批准 nginx 的安装来源与版本（当前机器没有 nginx）；批准证书模式与测试机信任分发方式；批准防火墙规则执行；
- 负责人提供仓库外数据目录与运行时管理员凭据（不入仓库/证据/日志）；
- 负责人批准“停止 U5-L2 隔离实例以释放 8092”或选择另机部署；
- 三个内测账号的租户结构、到期日与口令交接方式已定（`D-RR-17`，`RR-31`，属后续执行，不在本轮）；
- 工程侧（本轮已备）：生命周期脚本、反代模板、证书/TLS 检查脚本、防火墙脚本、`internal-test` 包配置校验与打包断言（均已存在，但除生命周期脚本外均未在真实环境验证）。

**4. 负责人需要提供或确认的参数**

| 参数 | 建议值/默认 | 状态 |
| --- | --- | --- |
| 负责人 PC 的 LAN IP | 当前实测 `192.168.2.90`（DHCP，需确认稳定） | 待确认 |
| 允许访问的测试网段 CIDR | `192.168.2.0/24` 或更窄（具体测试机 `/32`） | 待提供 |
| Windows 网络配置文件 | 当前实测 `Private`；仅 Domain/Private | 待确认 |
| LAN HTTPS 端口 | `8443`（当前空闲，≠8092） | 待确认 |
| 证书模式 / 证书链 / 私钥 / 根证书路径 | 公司内部 CA 优先；独立测试 CA 备选；私钥在仓库外 | 待提供 |
| 测试机根 CA 信任方式 | IT/GPO 下发或负责人受控手工安装 | 待批准 |
| nginx 安装来源、版本与可执行文件路径 | 需负责人指定并记录哈希 | 待提供/安装 |
| 仓库外数据目录 | 建议 `C:\ProgramData\eVideo\LicenseInternalTest` | 待确认 |
| 备份目录与备份责任人 | 建议 `C:\ProgramData\eVideo\LicenseInternalTestBackups`；责任人 = 内测运营责任人（`D-RR-09`） | 待确认 |
| 管理员凭据 | ≥32 字符随机值，仅运行时输入 | 待提供（不得写入文件） |
| 最终 `serviceUrl` | `https://192.168.2.90:8443` | 待 U5-L3 验收后书面确认 |
| 防火墙执行批准 | 先 `-WhatIf` 预览，再执行 | 未批准 |
| 停止 U5-L2 实例的批准 | 由负责人决定时机 | 未批准 |

**5. 部署步骤草案**（每步均需负责人在场或批准；本轮全部未执行）

| 步骤 | 内容 | 产出/校验 |
| --- | --- | --- |
| S0 | 负责人确认 18.12 第 4 节全部参数与 `D-RR-18`–`D-RR-22` | 书面确认记录（脱敏） |
| S1 | 只读前置检查：LAN IP、Profile、8443/8092 占用、磁盘空间、Bun 1.4.4、系统时间 | 检查记录；发现异常即暂停 |
| S2 | 安装 nginx（仓库外目录，记录来源/版本/哈希），配置目录外置 | `nginx -v`、哈希记录 |
| S3 | 申请/签发服务器证书（含 IP SAN），放置受控目录并收紧私钥 ACL | `Test-InternalTestCertificate.ps1` 通过 |
| S4 | 创建空数据目录（仓库外、非 eVideo 用户目录、非 U5-L2 目录） | 路径确认记录 |
| S5 | 生成管理员凭据并交负责人保存（不入文件） | 凭据保管确认（不记录值） |
| S6 | 负责人批准后停止 U5-L2 隔离实例（只停进程，数据目录保留），确认 8092 空闲 | `Status` 与端口检查 |
| S7 | `-Action Start -DataDirectory <新目录>`（隐藏提示输入管理员凭据），`Status`/`Health`，`checkLicenseDataAcl.ts` | 仅 `127.0.0.1:8092` 监听；`ok=true`；DACL `ok=true` |
| S8 | 用负责人确认值替换 nginx 模板占位符（仓库外配置文件），`nginx -t`，启动 | 只监听 `LAN IP:8443`；非白名单路径 404 |
| S9 | TLS 预检：本机 `Test-InternalTestTlsEndpoint.ps1`（系统默认校验）；**首台测试机实测 Desktop 是否能通过 TLS** | 握手成功；证书错误必须失败（见 18.7 第 5 条未验证点） |
| S10 | 防火墙：`Add-InternalTestFirewallRule.ps1 -WhatIf` 预览 → 负责人批准 → 执行 → `Get-InternalTestFirewallRule.ps1` 核对 | 规则属性与参数一致；8092 无规则 |
| S11 | 验收（按 U5-L1 §9 的 A/B/C 组）：A 组授权业务由负责人在内测实例上执行（三个正式账号，属 `RR-31`）；B 组客户端、C 组局域网（本机与测试机连接、错误证书被拒、非允许网段被拒、`8092` 不可从 LAN 访问、`/api/license/admin/*` 经反代 404、六路由可用、限流按真实对端、日志无秘密） | 全部项留脱敏证据；不得预勾选 |
| S12 | 封存证据（脱敏、manifest）→ 产出并书面确认最终 `serviceUrl` → 移交 U5-L4 作为唯一构建参数 | 部署记录 + 最终 `serviceUrl`；U5-L4 仍单独门禁 |

**6. 备份与恢复方案**：见 18.9（无现有能力；建议停服三文件冷备 + 变更前备份 + 恢复流程 + 权限保护 + 丢失影响）。

**7. 安全风险及处理措施**

| # | 风险 | 处理措施 | 阻断? |
| --- | --- | --- | --- |
| R1 | Desktop（Bun 1.4.4 `fetch`）不信任 Windows 根存储中的测试 CA → 全部测试机登录失败 | 部署首步在 1 台测试机实测；失败则改用机器级信任或另行批准“应用内 CA 加载”实现 | 是（方案级） |
| R2 | 8092 被 U5-L2 实例占用，新实例无法启动 | 负责人批准后先 `Stop`（保留数据）；或另机部署；脚本对端口占用直接拒绝，不会静默覆盖 | 是（时序） |
| R3 | LAN IP 为 DHCP，变更后包内 `serviceUrl` 失效且需重发包 | 建议静态地址或 DHCP 保留；登记 IP；变更即触发 U5-L4 重出包 | 是（需确认） |
| R4 | 网络配置文件切到 Public → 防火墙规则不匹配 → 无法连接 | 确认 Profile；内测期间避免切换网络/加入其他网络；变更后复跑 `Get-InternalTestFirewallRule.ps1` | 否（需告知） |
| R5 | nginx 为未验证的第三方二进制 | 记录来源/版本/哈希；最小配置；仓库外；`nginx -t`；不接受来源不明的构建 | 是（需批准） |
| R6 | 反代后应用层登录限流退化为共享 `127.0.0.1` 桶（120 次/600 s 全局）；nginx 层限流（客户端 API 120 r/m、burst 20；登录另加 10 r/m、burst 5；单源并发 10）可能误伤正常测试 | 以 nginx 层真实对端限流为主；监控 429；必要时仅调整 nginx zone；**不得**把 `EV_LICENSE_LOGIN_RATE_LIMIT` 设为 0 | 否（需观察） |
| R7 | 单一共享管理员凭据、无多管理员/无轮换流程 | 仅运行时输入；仅本机回环使用（反代不暴露 admin）；泄露即改 env 重启更换；不得写入文件/证据 | 否 |
| R8 | 备份/日志含口令哈希与明文 `deviceKey` | ACL 收紧、仓库外、不上云不外发、必要时加密；文档与证据只写脱敏摘要 | 否 |
| R9 | 无自动重启、无服务化；负责人注销/重启后服务停止 | 内测期间保持 PC 开机并登录、不休眠；约定维护窗口与手工恢复步骤；需要无人值守时走 `D-RR-20` 方案 B | 否（需运营约定） |
| R10 | 服务从**未提交的脏工作树**运行，部署来源不可复现 | 部署记录登记 `apps/licenseServer` 源文件与 `bun 1.4.4` 的 SHA-256（脱敏、不入库）；后续若提交/换分支需重新核对 | 否（需记录） |
| R11 | 8443 被其他进程占用、证书文件权限不足、配置语法错误 | 启动前测端口；`nginx -t`；证书脚本预检；失败即停并报告 | 否 |
| R12 | 误用 `production` 默认值导致明文 HTTP + 仓库内数据库 | 只用生命周期脚本（强制 `internal-test`）；部署后核对 `Status` 的 `loopbackOnly=true` 与数据目录路径 | 否 |
| R13 | 误把公网暴露当作“让外部测试者接入”的捷径 | 明确禁止端口映射/隧道/云主机；测试人员必须同 LAN；不在同 LAN 属需负责人另行决策事项 | 否（边界） |

**8. 与 U5-L4 安装包配置的衔接**：见 18.10（U5-L3 通过后产出唯一 `serviceUrl` → U5-L4 用它构建 → 包内配置必须逐字段一致 → IP/端口变更需重出包）。本轮不构建 U5-L4。

**9. 尚未解决的问题及是否阻断部署**

| # | 问题 | 是否阻断 | 归属 |
| --- | --- | --- | --- |
| Q1 | nginx 未安装、来源与版本未定 | **阻断** | 负责人（`D-RR-18`） |
| Q2 | 证书未签发；CA 模式、IP SAN、私钥保管、测试机信任分发未定 | **阻断** | 负责人/IT（`D-RR-19`） |
| Q3 | Desktop 是否信任系统根存储中的测试 CA 未验证 | **阻断**（方案成立性） | 负责人 + 工程（首台测试机实测） |
| Q4 | LAN IP 为 DHCP；网段、端口、Profile 未确认 | **阻断** | 负责人（`D-RR-22`） |
| Q5 | 8092 被 U5-L2 实例占用，停止时机未批准 | **阻断**（执行时序） | 负责人（`D-RR-22`） |
| Q6 | 数据目录、管理员凭据、备份目录与责任人未提供 | **阻断**（执行前参数） | 负责人（`D-RR-21`/`D-RR-04`） |
| Q7 | 防火墙规则执行未批准 | **阻断** | 负责人（`D-RR-04`） |
| Q8 | 运行方式（交互式 vs 服务化）与运行账户未定 | 否（默认交互式可先行） | 负责人（`D-RR-20`） |
| Q9 | 无备份/恢复工具与演练；恢复后会话失效需重新登录 | 否（手工冷备可先行） | 负责人（`D-RR-21`） |
| Q10 | 反代后应用层限流退化、nginx 限流可能误伤 | 否（内测规模可接受，需观察） | 工程观察项 |
| Q11 | 无访问日志/登录日志/告警；日志无轮转 | 否（内测可接受，人工清理） | 工程/运营（`RR-15`） |
| Q12 | 服务从脏工作树运行、无部署来源哈希记录 | 否（部署记录可补） | 工程（S12 记录） |
| Q13 | U5-L2 人工验收（WP2/WP4/WP5）仍待负责人 | 否（但影响 U5-L4 门禁） | 负责人（`D-RR-05`） |

### 18.13 负责人待决事项（本轮新增，编号续 12.2）

| 决策编号 | 事项 | 为什么必须负责人定 | 建议默认（如无异议） |
| --- | --- | --- | --- |
| `D-RR-18` | TLS 终止组件：是否批准安装 nginx（来源、版本、哈希、仓库外目录）；是否接受“nginx 反代 + 回环 8092”为唯一方案 | 引入第三方二进制与新的攻击面；当前机器无 nginx；替代方案都要新增实现 | 批准官方 Windows 构建的 nginx，记录版本与 SHA-256，配置放仓库外；不接受来源不明构建；不选“服务内实现 HTTPS”（本轮不立项） |
| `D-RR-19` | 证书模式与信任分发：公司内部 CA 还是独立测试 CA；谁签发/续期；测试机根证书如何安装（IT/GPO 还是手工）；有效期与续期责任人 | 涉及公司 PKI 与修改测试机信任库，工程无法自行决定 | 公司内部 CA 签发带 `IP:192.168.2.90` SAN 的服务器证书，有效期 12 个月，到期前 14 天续期；测试机由 IT 或负责人受控安装根证书；续期只换 nginx 证书并 reload |
| `D-RR-20` | 服务运行方式与运行账户：短期沿用交互式生命周期脚本（PC 保持开机+登录），还是另立“Windows 服务/开机自启”工作包 | 服务化需要服务账号、凭据持久化、ACL 调整与新代码，属新范围 | 内测期先用现有交互式脚本 + 负责人账号（非提权）；服务化另立工作包，不在本轮内测前扩项 |
| `D-RR-21` | 备份/恢复：是否接受“无自动备份、停服三文件冷备 + 变更前备份”的最小方案；备份目录、保留份数、责任人 | 目前无任何备份能力；是否投入自动备份/演练属资源与风险取舍 | 接受手工冷备（每日 + 变更前，保留最近 7 日备）；备份目录 `C:\ProgramData\eVideo\LicenseInternalTestBackups`；责任人 = 内测运营责任人（`D-RR-09`）；自动备份与恢复演练列为后续可选 |
| `D-RR-22` | 部署主机与网络参数冻结：LAN IP 是否改为静态/DHCP 保留；确认 `8443` 与测试网段；确认 Profile 为 Private；以及“停止 U5-L2 隔离实例释放 8092”的批准与时机（或改另一台主机） | 参数会被编译期冻结进安装包；停止现有实例属对受保护运行态的操作，必须负责人批准 | 为负责人 PC 配置静态地址或 DHCP 保留；`192.168.2.90:8443`；测试网段 `/24` 或更窄；仅 Private；在 U5-L2 人工验收完成并获批准后停止 U5-L2 实例（保留其数据目录），同机启动内测实例 |

仍待负责人提供的既有参数：`D-RR-04`（18.12 第 4 节清单）、`D-RR-17`（三个账号的租户结构、到期日、设备槽位与口令交接）。本轮不关闭任何既有决策。

### 18.14 本轮验证、文档变更与边界

**只读验证（2026-12-24，开发机，锁定 `bun 1.4.4`，全部使用系统临时目录/合成输入，未连接真实内测数据）**

| 验证 | 结果 |
| --- | --- |
| `bun test --tsconfig toonflow/apps/licenseServer/tsconfig.json verification/licenseInternalTestReadiness.test.ts verification/licenseReverseProxyBoundary.test.ts verification/licenseBuildConfig.test.ts verification/licenseMigrationSafety.test.ts` | **26 pass / 0 fail**（8 + 3 + 9 + 6） |
| `bun test --tsconfig toonflow/apps/licenseServer/tsconfig.json verification/licenseService.test.ts` | **23 pass / 0 fail** |
| 运行态只读检查（监听、进程元数据、health、无令牌 admin 401、端口、nginx、防火墙规则、服务列表、网卡/Profile） | 见 18.2 与 18.6，全部与预期一致 |
| `bun.exe` 静态字符串/导入表检查（只读） | 见 18.4“未验证”行的间接证据（仅静态，不构成 TLS 信任结论） |

本轮**未**运行：U5-L2 生命周期脚本（避免触碰受保护实例）、证书/防火墙/TLS 脚本（无真实参数且属未批准执行）、`licenseServiceSmoke.ts`（会启动服务，可能占用 8092）、任何构建与打包。

**文档变更**

1. `docs/eVideoV2ReleaseReadinessInventory.md`：新增本节（§18，含 18.1–18.14）；在 §5.1 的 U5-L3 行、§8.1 的 `RR-02` 行、§12.2 的 `D-RR-04` 行各追加一行指针（不改写原表述）；§12.2 追加 `D-RR-18`–`D-RR-22`。未改动 §0–§17 的历史结论、验收状态与证据描述。
2. `docs/eVideoV2ImplementationPlan.md`：顶部状态区追加一条本轮状态记录；文末追加“第二十五部分”简短指针（不复述本节全文）。第 1–24 部分不改写。
3. `docs/eVideoV2ProductStrategyAndRoadmap.md`：顶部状态区追加一条本轮状态记录；文末追加“第 41 章”简短指针。第 1–40 章不改写。

未新建平行规划文档；未改产品源码、测试、配置、锁文件、`verification/` 证据或 `out/` 制品。

**边界**

- 未执行实际部署：未安装 nginx、未生成或安装证书、未创建数据目录、未启动内测实例、未添加防火墙规则、未停止/重启 U5-L2 实例（PID 9544 原样运行）。
- 未创建或修改内测账号、租户、设备记录；未打开或复制受保护实例数据库。
- 未构建 U5-L4 `internal-test` 安装包；未执行 R4；未开始 `RR-31` 账号交付；未进行真实模型调用；未 commit/push。
- 本轮所有部署参数均为**待负责人确认的建议值**；`EVIDEO_V2_U5_L3_DEPLOYMENT_READINESS_COMPLETE_PENDING_OWNER_DECISION` 只表示“部署准备完成、等待负责人决策”，不表示已部署、不表示 V2.0 可发放内测，也不自动进入实际部署。

```text
EVIDEO_V2_U5_L3_DEPLOYMENT_READINESS_COMPLETE_PENDING_OWNER_DECISION
```

---

## 19. 内测授权服务最小部署方案（2026-12-24 范围收敛，`EVIDEO-V2-INTERNAL-TEST-LICENSE-MINIMAL-DEPLOYMENT`）

性质：本轮只做**技术可行性分析 + 现有文档修订**。未实施任何源码修改，未部署授权服务，未生成或安装正式证书，未创建账号/租户/设备，未构建安装包，未执行 R4，未执行任何 Git 写操作；受保护实例（PID 9544 / `127.0.0.1:8092`）未停止、未重启、未修改、未复用。本轮唯一写盘动作：本文件、实施计划与路线图的文档回写，以及系统临时目录内的一次性回环 TLS 探针（见 §19.14，已停止并脱离仓库，**不是部署**）。

最终状态（Codex 建议，不代替负责人决策）：

```text
EVIDEO_V2_INTERNAL_TEST_LICENSE_MINIMAL_DEPLOYMENT_PLAN_COMPLETE_PENDING_OWNER_DECISION
```

### 19.1 负责人已确认决策（本轮输入，不再讨论）

| # | 已确认内容 | 对方案的影响 |
| --- | --- | --- |
| 1 | 所有内测人员都能访问负责人电脑所在的**同一个局域网** | 不需要公网、隧道或跨网段方案；不需要反代做来源收窄 |
| 2 | 负责人电脑是**唯一**内测授权服务主机 | 单实例、单数据目录、单证书 |
| 3 | 只部署**一套**独立内测授权服务 | 不建多实例/负载均衡；不需要服务发现 |
| 4 | 使用**全新独立内测数据库**，不复用 U5-L2 合成账号与数据 | 新数据目录；不复用 `C:\Users\love_\eVideoAcceptance\u5l2-...` |
| 5 | 不要求公网访问、正式域名或远程隧道 | `serviceUrl` 保持 RFC1918 IPv4 字面量 |
| 6 | 不建设正式生产环境的运维体系 | 不做服务化、自动恢复、灾备、多管理员、审计体系 |
| 7 | 测试人员使用负责人分配的账号登录 | 沿用 U2 账号/设备/授权模型，不扩展账号体系 |
| 8 | 模型配置与费用继续遵循 `OD-02` | 与授权部署无关，不变 |

### 19.2 与 §18 的关系：保留什么、推迟什么、取代什么

| 类别 | 内容 |
| --- | --- |
| **保留（仍有效）** | §18 的只读调查事实（§18.2 受保护实例证据、§18.3 运行方式/健康检查/关闭/配置默认值/数据模型/目录/备份现状/认证与日志/测试遗留、§18.4 状态归类）；§18.10 的 `serviceUrl` 编译期冻结与 U5-L4 注入结论；§18.11 的“不复用 U5-L2 数据目录与凭据”边界；§18.6 的“不暴露公网”边界 |
| **推迟至正式发布准备阶段（U5-P，不再是内测阻断）** | nginx 反向代理与六路由白名单模板（`nginxRateLimit.txt`）、反代层限流、Windows 服务化/开机自启/自动恢复、正式 CA 与正式域名、自动备份与灾备、多管理员与审计体系、访问日志与告警、证书自动续期体系、独立运维主机、日志轮转 |
| **被 §19 取代（不得再作为当前执行依据）** | §18.5 nginx 拓扑、§18.6 中“反向代理必要”的结论、§18.7 第 1–4 条中依赖 nginx 的证书部署路径、§18.8 的运行方式建议、§18.12 的 S0–S12 步骤草案与 Q1/Q2/Q5/Q7/Q8/Q9 阻断判定、§18.13 的 `D-RR-18`/`D-RR-20`/`D-RR-21`/`D-RR-22` 处置 |
| **仍然成立的技术风险** | Desktop 对测试 CA 的信任（本轮给出实测方法，见 §19.5）；`serviceUrl` 编译期冻结（IP 变化需重出包）；无备份实现（需手动冷备）；无访问日志/无自动重启（内测可接受）；证书过期即受限 |
| **已消失的风险** | “8092 与 U5-L2 实例互斥”不再成立——新实例使用独立端口 `8443`，可与 PID 9544 并存；采用内置 HTTPS 后“反代后应用层登录限流退化为共享桶”的问题也不存在（应用层看到的是真实对端） |

### 19.3 方案比较：A（授权服务直接提供 HTTPS）vs B（轻量 TLS 终止）

**方案 A：在 `apps/licenseServer` 内提供可选 HTTPS 监听。** 客户端契约、鉴权、设备激活、限流、数据安全机制全部不变。

**方案 B：保持服务回环 8092，外部再放一个 TLS 终止器。** 由于当前机器没有 nginx，B 要么引入第三方 nginx（下载/安装/配置/模板替换/白名单维护），要么自写一个 Bun TLS 代理（同样是新代码 + 第二个进程 + 第二个配置面 + 需自行维护路由白名单）。

| 维度 | A：服务内置 HTTPS | B：外部 TLS 终止（nginx 或自写代理） |
| --- | --- | --- |
| 新增二进制 | **无**（用 Bun 自带 `node:https`） | nginx 需下载安装；自写代理为新增代码 |
| 源码改动量 | 约 170–260 行（含测试），集中在 `config.ts` / `index.ts` / 一处中间件 / 生命周期脚本 | 自写代理约 80–150 行 + 仍需改生命周期脚本；nginx 方案则要改配置模板与验收步骤（并新增运维对象） |
| 进程数 | 1 | 2（服务 + 终止器），需分别启停、各自日志 |
| 鉴权与设备机制 | 完全不变（同一 Express 应用、同一路由、同一中间件） | 需确保六路由白名单与真实路由一一对应，漏配即暴露或阻断 |
| 应用层登录限流 | **保持按真实 TCP 对端**（无反代，`request.ip` 即测试机地址） | 反代后 `request.ip` 恒为 `127.0.0.1`，所有测试人员共享同一 120 次/600 s 桶（§18.3.7 已分析） |
| 管理 API 暴露面 | 监听 LAN 后管理路由变为 LAN 可达 → 必须加“仅回环或本机监听地址”的来源限制（约 10 行） | 反代白名单天然不代理 admin |
| 证书/私钥读取 | 服务启动时读两个 PEM 文件；私钥 ACL 由负责人控制 | 同左，但多一处配置文件引用 |
| 部署步骤 | 少 3–4 步（无 nginx 安装、无模板替换、无 `nginx -t`、无 reload） | 多出安装、模板替换、配置校验、reload、双日志 |
| 回退 | 不启用 TLS 即回到现状（`127.0.0.1:8092` 明文，行为与今天完全一致） | 需同时回退两个组件 |

**结论：推荐方案 A，可以取消 nginx。** 前提是负责人批准一个小工作包（`D-RR-23`，建议编号 U5-L3A）对授权服务做上述最小改动；若不批准任何服务端源码改动，则只能退回方案 B，而 B 在本机环境下的成本与风险**都高于** A（不是“更小”）。

**本轮实测证据（临时回环探针，系统临时目录，bun 1.4.4，见 §19.14）**

| 探针 | 结果 |
| --- | --- |
| `node:https.createServer({cert,key,minVersion:"TLSv1.2"}, expressApp).listen(port,"127.0.0.1")` | 成功启动并服务；Express 5.2.1 路由、`express.json()` 请求体解析、`Cache-Control` 中间件在 TLS 下正常 |
| 服务端读取对端地址 | `req.ip = 127.0.0.1`、`req.socket.remoteAddress = 127.0.0.1`、`req.socket.encrypted = true` → 未设 `trust proxy` 时应用层限流键就是真实 TCP 对端 |
| Bun `fetch` 默认校验 | 不受信证书直接失败：`TypeError: unable to verify the first certificate`（无法被静默接受） |
| `NODE_EXTRA_CA_CERTS=<测试根证书>` | 同一请求 `200`，健康检查与 JSON 登录请求均成功 → 私有 CA 可被显式信任 |
| IP SAN 强制 | 证书只含 `IP:127.0.0.1` 时，改用 `https://localhost:<port>` 访问失败：`ERR_TLS_CERT_ALTNAME_INVALID` → 证书必须带 LAN IP 的 IP SAN |
| 明文 HTTP 打到 TLS 端口 | 失败（无降级） |
| Desktop 运行时版本 | 打包产物 `build/desktop/products/v2/app/dev-win-x64/eVideoV2-dev/bin/bun.exe` 的 `--version` 为 `1.4.4`，SHA-256 `CB1D8E65…93C244`，与 `D:\DevHome\.bun\versions\1.4.4\bun.exe` **逐字节相同** → 上述探针结论适用于 Desktop 主进程运行时 |

### 19.4 方案 A 的最小改动范围（设计，**本轮未实施**）

| 文件 | 改动 | 规模 |
| --- | --- | --- |
| `apps/licenseServer/src/config.ts` | 新增可选 `EV_LICENSE_TLS_CERT_FILE` / `EV_LICENSE_TLS_KEY_FILE`（必须成对、绝对路径、普通文件、非符号链接、不在仓库内、有大小上限）；新增 TLS 分支的监听规则（见下表）；未配置 TLS 时**完全保持现状** | 约 40–60 行 |
| `apps/licenseServer/src/index.ts` | 有 TLS 时 `createServer({cert,key,minVersion:"TLSv1.2"}, app).listen(port, host)`；无 TLS 时继续 `app.listen(...)`；启动日志显示 `https://<host>:<port>`；关闭逻辑共用 | 约 20 行 |
| `apps/licenseServer/src/app.ts`（或 `routes/admin.ts` 前置中间件） | 管理路由来源限制：`/api/license/admin/*` 仅在“对端为回环地址”或“对端等于本实例配置的监听地址（负责人本机直连 LAN IP）”时放行，其余一律 404；管理员 Bearer 校验不变 | 约 10–15 行（**建议纳入**；若负责人只接受 token 保护可省略，但会新增 LAN 可达的管理接口） |
| `deploy/internal-test/Manage-InternalTestLicenseServer.ps1` | 新增可选参数（监听地址、HTTPS 端口、证书路径、私钥路径）；健康探针按模式使用 `http://127.0.0.1:8092` 或 `https://<host>:<port>`（系统默认校验）；`Status` 的监听期望值按模式判定；PID 记录增加 `mode`/`tls` 字段（不含私钥）；保持 ASCII-only 与 PS 5.1 兼容 | 约 40–60 行 |
| `verification/licenseInternalTestReadiness.test.ts`（扩展）+ 可能新增一个 TLS 用例文件 | 扩展而非删除既有断言：无 TLS → 现状不变（`192.168.10.20`、`18092` 仍被拒绝）；有 TLS → RFC1918 + 8443 允许，`0.0.0.0`/`::`/公网 IP/域名/8092 仍拒绝；证书缺失、只给一个、位于仓库内 → 拒绝；管理路由来源限制；真实回环 TLS 握手（临时自签证书）验证“不受信失败、受信成功” | 约 60–100 行 |
| `apps/licenseServer/readme.md` | 记录新变量、模式矩阵、证书与信任要求、无 nginx 的部署步骤 | 文档 |

**`internal-test` 监听规则矩阵（设计）**

| 条件 | 允许的 `EV_LICENSE_HOST` | 允许的 `EV_LICENSE_PORT` | 其它 |
| --- | --- | --- | --- |
| 未配置 TLS（现状，保持不变） | 仅 `127.0.0.1` | 仅 `8092` | 行为与今天完全一致；现有测试断言不改 |
| 同时配置证书与私钥 | `127.0.0.1` 或 RFC1918 IPv4 字面量（如 `192.168.2.90`） | 1024–65535 且 ≠ 8092 | 仍拒绝 `0.0.0.0`/`::`/公网 IP/主机名/域名；证书或私钥缺失、不可读、位于仓库内 → 启动失败并拒绝监听 |
| 只配置其中一项 / 路径非法 | — | — | 启动失败（fail-closed），不回落明文 |

**明确不改**：U2 数据模型与迁移、U3 客户端状态机与 DPAPI 凭据、U4 Local Server 授权边界与白名单、令牌生命周期、Argon2id/锁定/登录限流参数、数据目录 ACL、`trust proxy` 保持未设置、客户端 `licenseServiceConfig` 校验规则（已接受 `https://<RFC1918>:<端口>`）、打包注入机制、正式发布策略。

### 19.5 Desktop（Bun）证书信任：现状与验证方法

**已实测（本轮，回环 + 系统临时目录）**：Bun 1.4.4 的 `fetch` 默认强制 TLS 校验，不受信即失败；设置 `NODE_EXTRA_CA_CERTS=<根证书 PEM>` 后同一请求成功；证书必须含所连地址的 IP SAN；打包产物自带的运行时（`bin/bun.exe`）与 1.4.4 字节相同。因此“私有 CA + 显式信任”在 Desktop 运行时上**技术可行**，不需要也不允许关闭校验。

**仍未验证**：Bun 1.4.4 在 Windows 上是否读取**系统根证书存储**（`CurrentUser\Root` / `LocalMachine\Root`）。静态间接证据：`bun.exe` 导入 `CRYPT32.dll` 的 `CertOpenStore`/`CertEnumCertificatesInStore`/`CertGetEnhancedKeyUsage`/`CertCloseStore`。这决定测试机的默认做法是“装根证书即可”，还是必须改用环境变量。

**验证方法（按顺序，前两步在 U5-L3 执行阶段、获负责人批准后进行；本轮未执行）**

| 步骤 | 做法 | 判定 |
| --- | --- | --- |
| T0 本机回环预检 | 服务先以 `EV_LICENSE_HOST=127.0.0.1` + TLS 在 `8443` 启动（不暴露 LAN），用系统默认校验访问 `https://127.0.0.1:8443/api/license/health` | 验证证书/私钥/链/启动路径；失败即停，不进入 LAN 绑定 |
| T1 系统存储信任测试 | 在**负责人 PC**（同一 Bun 1.4.4）执行 `certutil -user -addstore Root <测试根证书>`，然后**不设** `NODE_EXTRA_CA_CERTS` 运行 `bun -e "await fetch('https://<LAN-IP>:8443/api/license/health')"` | 返回 200 → Bun 读取 Windows 存储，测试机只需装根证书；失败 → 走 T1b |
| T1b 环境变量兜底 | 同一请求改为 `NODE_EXTRA_CA_CERTS=<根证书 PEM 路径>` | 本轮已在回环实测可行；打包后由 launcher 派生的主进程是否继承用户级环境变量，需在 U5-L4/R4 确认 |
| T2 最终确认 | U5-L4 包在测试机上首次真实登录（R4） | 登录成功即闭环；失败时按 §19.5 决策树处理，不得用关闭校验绕过 |

**决策树**：T1 通过 → 测试机安装根证书即可（首选，无需环境变量）；T1 失败但 T1b 通过 → 测试机设用户环境变量 `NODE_EXTRA_CA_CERTS`；两者都失败 → 才需要新增“应用内加载私有 CA”的实现（新工作包，另行批准）。**任何情况下都不得**使用 `NODE_TLS_REJECT_UNAUTHORIZED=0`、自定义跳过校验回调或把私钥/根证书打进安装包。

### 19.6 证书方案（仅供内测的私有 CA）

| 项 | 方案 |
| --- | --- |
| CA 来源 | **首选自建一次性内测 CA**（负责人 PC 离线用 OpenSSL 生成，仅用于本次内测）；若公司内部 CA 可快速签发也可用。不做正式 CA 体系、不做域名证书 |
| 服务器证书 | 由上述 CA 签发，`subjectAltName` 必须含 `IP:<负责人 LAN IP>`，EKU `serverAuth`，有效期建议 12 个月（内测周期 + 余量） |
| 私钥位置 | 仅负责人 PC 仓库外受控目录（建议 `<数据目录>\certs\`），ACL 仅负责人账号 + SYSTEM + Administrators；**不入仓库、不入安装包、不入证据、不上云** |
| 测试机信任 | 只分发**根证书（公开材料）**：T1 通过则装到当前用户受信任根存储；否则设用户环境变量指向根证书 PEM（放在测试机固定路径，如 `%LOCALAPPDATA%\eVideoV2\trust\`） |
| 更新/过期 | 客户端不做证书固定，只校验链与有效期 → 到期前重新签发、替换证书文件、**重启授权服务**即可；LAN IP 与端口不变时**客户端无需重新配置、无需重出安装包**。建议到期前 ≥14 天续期并登记到期日 |
| 证书错误时的表现 | 不跳过校验：TLS 失败 → `NETWORK_UNAVAILABLE` 受限（已授权会话转 `RESTRICTED`，受保护操作 403），只读浏览仍可，无离线宽限 |
| 打包约束 | 安装包只带 `licenseService.json`；不得含 `*.pem`/`*.key`/证书。建议 U5-L4 增加一条“包内不得出现证书/私钥文件”的断言（可随 `RR-30` 一起做） |

### 19.7 推荐的最小内测拓扑与运行方式

```text
负责人 Windows PC（唯一内测授权主机）
  License Server（bun 1.4.4，EV_LICENSE_ENVIRONMENT=internal-test + TLS）
    listen 192.168.2.90:8443（仅该地址，HTTPS / TLS 1.2+；无 nginx、无反代）
    data   C:\ProgramData\eVideo\LicenseInternalTest\license.sqlite（全新独立库）
    cert   <数据目录>\certs\server.pem + server.key（仓库外，ACL 收紧）
    手动 Start / Stop；手动备份

测试人员 PC（同一 LAN，192.168.2.0/24）
  eVideo V2.0 internal-test 安装包（包内 licenseService.json = https://192.168.2.90:8443）
    Desktop 主进程（bun 1.4.4）→ HTTPS → 192.168.2.90:8443
```

| 项 | 结论 |
| --- | --- |
| 端口 | 服务直接监听 `8443`（独立于受保护实例的 `8092`）→ **两个实例可并存，无需停止 PID 9544**；8092 上的 U5-L2 实例原样保留 |
| 防火墙 | 只需一条入站规则：TCP `8443`，来源限测试网段（建议 `/29` 或具体测试机 `/32`），仅 Private/Domain Profile。可复用既有 `Add-InternalTestFirewallRule.ps1 -LanIp <IP> -AllowedCidr <CIDR> -Port 8443 -Profile Private`（脚本已支持任意非 8092 端口，先 `-WhatIf` 预览，负责人批准后执行）；也可由负责人手工添加等效规则 |
| 启动/停止 | 手动执行生命周期脚本（扩展后支持 LAN+TLS 模式）。不要求 Windows 服务、开机自启或自动恢复；负责人 PC 在内测窗口内保持开机+登录 |
| 日志 | 服务 stdout/stderr 重定向到 `<数据目录>\logs\`（启动 3 行 + 关闭 + 内部错误摘要），无访问日志；内测接受 |
| 运行账户 | 负责人的普通（非提权）账号；数据目录与证书目录 ACL 自动/手工收紧 |
| 不做的 | Windows 服务化、自动故障恢复、nginx、正式域名、公网访问、正式 CA、复杂审计、多管理员、自动灾备 |

### 19.8 独立内测数据库与三个内测账号初始化

| 步骤 | 内容 |
| --- | --- |
| 数据目录 | **新建**独立目录（建议 `C:\ProgramData\eVideo\LicenseInternalTest`；必须仓库外、非 `%LOCALAPPDATA%\eVideoV2`/`eVideo`、非盘符根、**不得复用 U5-L2 验收目录**） |
| 建库 | `-Action Start` 会自动先跑 `migrate` 建库（`licenseSchemaMigration` + 7 张业务表）；目录 ACL 由服务启动时自动收紧 |
| 管理员凭据 | 运行时生成 ≥32 字符随机值（建议 48+），仅负责人保管、每次启动隐藏输入；不写文件/日志/证据；与 U5-L2 验收凭据不复用 |
| 建租户/账号 | 负责人用管理员 Bearer 调 `POST /api/license/admin/tenants` 与 `POST /api/license/admin/users`（`tenantId`、`userName`、`password`、`entitlementExpiresAt`），共 **3 个真实内测账号**；`RR-31` 的交付记录登记租户归属、固定到期日、每账号 2 个设备槽位、口令交接方式 |
| 管理调用入口 | 采用方案 A 后管理路由在 LAN 监听上可达 → 由 §19.4 的来源限制把管理路由限定为“回环或本机监听地址”，即**只有负责人本机**能调（`https://<LAN-IP>:8443/api/license/admin/...`），测试机一律 404 |
| 安全机制 | 保持现有 DPAPI（客户端凭据）、数据目录 ACL、Argon2id 口令哈希、令牌仅存哈希、Refresh 轮换与复用撤销、失败锁定与登录限流；不扩大账号体系或授权架构 |
| 不复用 | 不导入 U5-L2 合成租户/账号（`u5l2-owner-20261223` 等），不复制其 `license.sqlite` |

### 19.9 `serviceUrl` 与 U5-L4 注入

| 项 | 结论 |
| --- | --- |
| 格式 | `https://<负责人 LAN IP>:8443`（示例 `https://192.168.2.90:8443`）：https + RFC1918 IPv4 字面量 + 显式端口（1024–65535，≠8092）+ 根路径，无凭据/查询/片段 |
| 与 LAN IP 的关系 | 地址就是负责人 PC 的局域网地址；客户端按 IP 直连，无 DNS、无域名 |
| IP 变化后 | `serviceUrl` 在 U5-L4 构建时**编译期冻结**（发布构建忽略 `EV_LICENSE_SERVICE_URL`）→ IP 变化必须**重出安装包并重新分发**。缓解：为负责人 PC 配置静态地址或 DHCP 保留；若短期无法固定，登记当前 IP 并接受“变化即重发包”（3 人内测可接受）。端口变化同理 |
| U5-L4 如何注入 | 沿用现有机制：`bun apps/desktop/scripts/build.ts package --profile v2 --license-environment internal-test --license-service-url https://<LAN-IP>:8443` → 生成 `build/desktop/licenseService/licenseService.json` → 包内 `Resources/app/resources/licenseService.json` |
| 如何确认包内不含 localhost / 127.0.0.1 / 开发端口 | ① 客户端 `internal-test` 校验拒绝回环、公网、域名、8092、带路径；② 模板 `serviceUrl` 为空且模板不入包；③ 打包断言要求归档与安装包内恰好一个 `licenseService.json` 且与构建目标逐字段一致，并禁止含 `licenseServer` 目录或 `license.sqlite`；④ U5-L4 验收时再对最终包做一次“解包读取 + 秘密扫描 + 无证书/私钥文件”核对 |
| 最终安装包如何完成真实登录验证 | U5-L4 产出包 → 测试机安装 → 首次启动读包内地址 → 用三个账号之一登录 → 观察设备激活（槽位 1/2）、定期验证、断网受限与恢复；该步骤属 U5-L4/R4，本轮不执行 |

### 19.10 手动启动、停止与手动备份（最小恢复）

| 动作 | 做法 |
| --- | --- |
| 启动 | `Manage-InternalTestLicenseServer.ps1 -Action Start …`（扩展后带监听地址/端口/证书参数）：自动迁移 → 起进程 → 等健康 → 写 PID 文件。`Start`/`Restart` **直接调用**，不要用管道或 `$(...)` 捕获输出 |
| 停止 | `-Action Stop`（硬终止并清 PID）。停止前建议先做一次冷备 |
| 状态/健康 | `-Action Status`（PID 身份 + 健康 + 监听地址符合预期）、`-Action Health` |
| 备份（手动） | 变更前（建账号/改到期/撤销设备）+ 每个测试日结束：`Stop` → 复制 `license.sqlite` **连同** `license.sqlite-wal`（`-shm` 可一并）→ `Start`。**不得只复制主库文件**（脚本是硬终止，不做 checkpoint） |
| 保留 | 建议最近 7 个日备 + 每次变更前备份；放仓库外独立目录（建议 `C:\ProgramData\eVideo\LicenseInternalTestBackups`），ACL 仅负责人账号 + SYSTEM + Administrators；不上云、不外发（含明文 `deviceKey` 与口令哈希） |
| 最小恢复 | `Stop` → 当前文件改名留证 → 放回备份的主库 + WAL → `Start` → `Status`/`Health` → 管理员只读查询核对账号/设备 → 用已知账号验证登录 → 记录恢复时间点与丢失窗口 |
| 损坏且无备份 | 三个账号、到期日、设备激活需按 `RR-31` 重建；已占槽位须先由管理员撤销旧设备，否则新登录 `DEVICE_LIMIT_REACHED`；客户端只存 DPAPI 的 `deviceKey`/Refresh Token，无法从客户端恢复服务端状态 |
| 现状声明 | 仍**没有**自动备份/恢复实现与演练；以上均为手动步骤 |

### 19.11 U5-L4 所需的最小前置条件

1. 负责人批准 `D-RR-23` 并完成 U5-L3A（授权服务内置 HTTPS）的**实施与自动化验证**（本轮未实施）；
2. U5-L3 部署与 LAN 验收通过，产出并书面确认最终 `serviceUrl`（`https://<LAN-IP>:8443`）；
3. 证书信任路径已验证（§19.5 T1 或 T1b 至少一条通过）；
4. 三个内测账号已创建并可登录（`RR-31`、`D-RR-17`）；
5. 既有门禁仍成立：U5-L2 人工项处置（`D-RR-05`）、`RR-30` 清理、`RR-04` 版本策略（V2 版本可递增）；
6. U5-L4 构建在隔离暂存工程执行，包内配置断言 + 秘密扫描 + 无证书/私钥文件断言通过，不覆盖 R3 旧包。

### 19.12 正式发布阶段才需要解决的事项（本轮明确推迟，不再是内测阻断）

nginx 反代与六路由白名单模板、反代层限流与真实对端恢复、Windows 服务化/开机自启/自动恢复/watchdog、正式 CA 与正式域名（含公共 CA 可行性）、公网或跨网段接入方案、自动备份与灾备/恢复演练、多管理员与最小权限分离、管理员凭据轮换流程、访问日志/登录审计/告警与集中收集、审计查询接口、日志轮转、监控与容量规划、证书自动续期体系、独立运维主机、`U5-P1`/`U5-P2`/`U5-P3` 全部内容。这些在 §18 中已有分析，保留为后续输入。

### 19.13 仍需负责人决策的事项

| 编号 | 事项 | 建议默认 |
| --- | --- | --- |
| `D-RR-23`（新） | 是否批准 U5-L3A 小工作包（授权服务内置 HTTPS + 管理路由来源限制 + 生命周期脚本扩展 + 测试） | 批准；范围见 §19.4；不批准则只能走成本更高的外部 TLS 终止 |
| `D-RR-24`（新） | 证书来源（自建内测 CA vs 公司内部 CA）与测试机信任方式（系统根存储 vs `NODE_EXTRA_CA_CERTS`） | 自建内测 CA；测试机先试系统根存储，失败改用环境变量；绝不关闭校验 |
| `D-RR-19`（保留细化） | 证书有效期、续期责任人、到期提醒 | 12 个月；负责人为续期责任人；到期前 14 天续期 |
| `D-RR-22`（部分保留） | 负责人 PC 的 LAN IP 是否固定（静态/DHCP 保留）、测试网段、确认 Profile 为 Private | 固定地址或 DHCP 保留；`192.168.2.90:8443`；网段 `/24` 或更窄；仅 Private。**停止 U5-L2 实例已不再需要**（端口独立） |
| `D-RR-04`（保留） | 防火墙规则执行批准（`-WhatIf` 预览后执行）、运行时管理员凭据与数据目录确认 | 批准；凭据仅运行时输入；数据目录 `C:\ProgramData\eVideo\LicenseInternalTest` |
| `D-RR-17`（保留） | 三个内测账号的租户结构、到期日、设备槽位与口令交接 | 单租户三账号；到期日晚于内测周期；每账号 2 槽位登记；口令安全渠道交接 |
| 建议关闭 | `D-RR-18`（不引入 nginx，改内置 HTTPS）、`D-RR-20`（不做服务化，手动启停）、`D-RR-21`（接受手动备份，不建自动备份/灾备） | 负责人确认关闭即可 |

### 19.14 本轮验证、文档变更与边界

**本轮实测（2026-12-24 13:34–13:45，开发机，锁定 bun 1.4.4）**

| 验证 | 结果 |
| --- | --- |
| 保护边界复核 | 分支 `V1.0.0.0_dev`、HEAD `aeab5405…`、上游 ahead 9；工作区 970 行（124 tracked modified + 846 untracked）、staged 0、stash 0、单 worktree、无 merge/rebase、无 `index.lock`；开工前最后写入为 13:23（上一轮文档回写），无并发修改；**PID 9544 仍在 `127.0.0.1:8092`，创建时间 2026-12-23 15:34:14 未变，health 200** |
| 回环 TLS 探针（方案 A 可行性） | 见 §19.3 表：`node:https` + Express 5.2.1 可用；`req.ip` 为真实对端；不受信即失败；`NODE_EXTRA_CA_CERTS` 生效；IP SAN 强制；明文打 TLS 端口失败 |
| Desktop 运行时版本核对 | 打包 `bin/bun.exe` 与 1.4.4 字节相同（SHA-256 一致） |
| 端口/服务现状 | 8443/443 无监听；无 nginx；无防火墙规则；无 eVideo/License Windows 服务（与 §18.2 一致） |

探针细节与清理：临时目录 `%TEMP%\evideo-u5l3-tls-probe-437649`（一次性 OpenSSL 测试 CA/证书、探针脚本与日志），仅绑定 `127.0.0.1:18443`，进程已停止、端口已释放；指向仓库 `node_modules` 的目录联接已删除；**该临时目录中的探针文件因沙箱禁止删除操作而保留**（不含任何真实凭据，未用于部署，可由负责人随时删除）。探针生成的是一次性测试材料，**不是正式证书**，未安装进任何信任存储，未写入仓库。

**未执行**：任何源码修改、任何部署动作、证书签发与信任安装、账号/租户创建、防火墙修改、U5-L4 构建、R4、真实模型调用、Git 写操作。

**文档变更**

1. `docs/eVideoV2ReleaseReadinessInventory.md`：§18 顶部新增“2026-12-24 范围收敛修订”指针（明确哪些推迟、哪些被取代）；§5.1 U5-L3 行、§8.1 `RR-02` 行追加范围收敛指针；§12.2 更新 `D-RR-18–D-RR-22` 处置并新增 `D-RR-23`、`D-RR-24`；新增本节 §19。§0–§17 与 §18 的历史调查事实、证据描述不改写。
2. `docs/eVideoV2ImplementationPlan.md`：顶部状态区追加一条；文末追加第二十六部分（指针）。
3. `docs/eVideoV2ProductStrategyAndRoadmap.md`：顶部状态区追加一条；文末追加第 42 章（指针）。

未新建平行规划文档；未改产品源码、测试、配置、锁文件、`verification/` 证据或 `out/` 制品。

**边界**

- 未部署、未改源码、未生成或分发正式证书、未创建账号/租户/设备、未修改授权数据库、未构建最终安装包、未执行 R4、未开始 `RR-31`、未 commit/push。
- 受保护实例（PID 9544 / `127.0.0.1:8092`）未被停止、重启、修改或复用；新方案使用独立端口与独立数据目录，**不需要也不允许**触碰该实例。
- `EVIDEO_V2_INTERNAL_TEST_LICENSE_MINIMAL_DEPLOYMENT_PLAN_COMPLETE_PENDING_OWNER_DECISION` 只表示“最小部署方案已完成、等待负责人决策”，不表示已部署或可发放内测；不自动进入实施或部署。

```text
EVIDEO_V2_INTERNAL_TEST_LICENSE_MINIMAL_DEPLOYMENT_PLAN_COMPLETE_PENDING_OWNER_DECISION
```


---

## 20. U5-L3A 授权服务内置 HTTPS 最小实施（2026-12-24，`EVIDEO-V2-U5-L3A-MINIMAL-BUILT-IN-HTTPS-IMPLEMENTATION`）

性质：本轮只实施源码、测试、生命周期脚本与必要文档更新。**未部署**授权服务，**未监听任何 LAN 地址**，**未生成或安装任何正式证书/根证书**，**未创建内测账号/租户/设备**，**未修改任何授权数据库**，**未修改防火墙**，**未构建 internal-test 安装包**，**未调用真实模型**，**未执行任何 Git 写操作**（无 reset/clean/restore/checkout/rebase/merge/commit/push/stash）。受保护实例（PID 9544 / `127.0.0.1:8092`）未被停止、重启、修改或复用。第 0–19 节历史记录不改写；U5-L3A 的实际实现与验证以本节为准。

最终状态：

```text
EVIDEO_V2_U5_L3A_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

---

## 21. U5-L3 T0 本机回环 HTTPS 部署预检（2026-12-24，`EVIDEO-V2-U5-L3-T0-LOCAL-HTTPS-DEPLOYMENT-PREFLIGHT`）

性质：本轮只做**本机回环部署预检**（`127.0.0.1:8443`）。**未进入 LAN 部署**、**未监听任何 LAN 地址**、**未修改 Windows 防火墙**、**未安装任何证书到 Windows 信任库**、**未创建正式内测账号/租户/设备**、**未导入历史数据**、**未构建安装包**、**未进入 R4**、**未调用真实模型**、**未执行任何 Git 写操作**（无 reset/clean/restore/checkout/rebase/merge/commit/push/stash）。受保护实例（PID 9544 / `127.0.0.1:8092`）未被停止、重启、修改或复用。第 0–20 节历史记录不改写；T0 实际结果以本节为准。

最终状态：

```text
EVIDEO_V2_U5_L3_T0_LOCAL_HTTPS_PREFLIGHT_COMPLETE_PENDING_OWNER_DECISION
```

### 21.1 结论（先读）

- **T0 通过。** U5-L3A 的内置 HTTPS 授权服务能在负责人本机以 `internal-test` + `127.0.0.1:8443` + TLS（最低 1.2）独立启动、通过完整证书校验提供 HTTPS health，并能被生命周期脚本安全停止。
- 一个中等严重度宿主兼容问题被发现并记录（`T0-F1`，见 21.7）：生命周期脚本在 **PowerShell 7.5+** 宿主下 `Stop`/`Status` 无法识别运行实例；按权威操作文档改用 **Windows PowerShell 5.1** 后行为正确。**本轮未修改任何产品代码。**
- 下一步建议：负责人决策后进入 **T1**（Windows 系统根证书信任 + Bun Desktop 信任验证）。`D-RR-24`（证书来源与测试机信任方式）仍待负责人定案。**本轮结束后不自动进入 T1/T2。** **（2026-12-24 并行准备：T0-F1 已修复、T1/T2 前置调查已完成，见 §22）**

### 21.2 Git 与工作区基线（2026-12-24 14:28–14:40 实测，开发机）

| 项目 | 开工前（14:28） | 收尾（见 `data/environment-after.json`） |
| --- | --- | --- |
| 分支 / HEAD | `V1.0.0.0_dev` / `aeab5405adaf485846fe57a980b515734db00d8e`（`origin/V1.0.0.0_dev` ahead 9 / behind 0，未 fetch） | 不变 |
| staged | 0 | 0 |
| 跟踪文件已修改 | 124 | 124（未新增产品代码改动） |
| 未跟踪条目 | 864 | 864 + 本轮新增证据目录（不计入对比） |
| worktree / stash / 进行中的 Git 状态 | 单 worktree、无 stash、无 merge/rebase/cherry-pick、无 `index.lock`、无未合并条目 | 不变 |
| 并发修改观察 | 开工前最后一次仓库写入为 14:19:49（U5-L3A 回写）；本轮窗口内只有本会话写入 | — |
| Git 写操作 | **无** | **无** |

本轮只新增：`verification/evidence/v2-u5-l3-t0-local-https-20261224/`（证据目录，含 harness 脚本）与本文件 §21 + `RR-02`/`D-RR-24` 行指针。**未改动任何 `toonflow/` 产品源码、测试或脚本。**

### 21.3 受保护实例（PID 9544）对照

| 项目 | 执行前 | 执行后 |
| --- | --- | --- |
| 进程 | `bun.exe` PID 9544，父 PID 42892，启动于 2026-12-23 15:34:14 +08:00 | 同 PID、同启动时间、同命令行 |
| 命令行 | `"D:\DevHome\.bun\versions\1.4.4\bun.exe" "...\toonflow\apps\licenseServer\src\index.ts"` | 不变 |
| 监听 | 仅 `127.0.0.1:8092` | 不变 |
| health | `http://127.0.0.1:8092/api/license/health` → 200 `{"status":"ok"}` | 200 `{"status":"ok"}` |

新实例（PID 18244）与受保护实例（PID 9544）PID、端口、数据目录均不同；`Stop` 只终止 PID 文件记录且身份校验通过的新实例。U5-L3A 生命周期回归用例（伪造指向 9544 的 PID 文件）本轮复跑仍通过（`logs/22`）。

### 21.4 临时证书与内测数据目录

**临时 CA 与叶证书**（仓库外、ACL 收紧到 服务账号 + SYSTEM + Administrators 的独立目录；绝对路径在证据中以 `<TLS_DIR>` 代替，位置见 21.9 备注）：

| 项 | 临时 CA | 叶证书 |
| --- | --- | --- |
| Subject | `CN=eVideo U5-L3 T0 Temporary Root CA` | `CN=eVideo U5-L3 T0 Loopback Leaf` |
| Issuer | 自签根 | `CN=eVideo U5-L3 T0 Temporary Root CA` |
| 序列号 | `7A0D57706E13E3859383C66001FA59B1C2DB69F9` | `37F86132C059E297FAFEA6843E1E5ABD61C54071` |
| 有效期（UTC） | 2026-12-24 06:29:36 → 2027-01-23 06:29:36（30 天） | 2026-12-24 06:29:36 → 2027-01-07 06:29:36（14 天） |
| 基本约束 | `critical CA:TRUE, pathlen:0` | `critical CA:FALSE`（**叶证书不是根证书**） |
| 密钥用途 | `keyCertSign, cRLSign` | `digitalSignature, keyEncipherment` + EKU `serverAuth` |
| SAN | — | `IP Address:127.0.0.1` |
| SHA-1 指纹 | `63:65:4F:F4:72:44:75:C9:1A:78:3B:2D:64:F1:10:CB:42:09:05:52` | `E4:26:14:77:51:4F:9F:B2:E6:12:E6:47:06:00:44:A6:E8:C0:B8:26` |
| SHA-256 指纹 | `4B:D9:C2:A5:2C:B8:C6:40:1E:95:DA:59:F3:9C:B3:E3:38:8F:89:FE:82:3E:19:44:AB:97:75:BA:23:B7:D2:C4` | `AA:41:1D:1C:78:BD:B8:D9:38:3E:19:5A:40:E6:24:AF:77:2C:8C:35:80:15:6E:51:AE:47:E5:CB:DE:D0:60:B6` |

- 链关系：`openssl verify -CAfile <CA> -purpose sslserver <leaf>` → `OK`；改用无关对照 CA → `error 20 unable to get local issuer certificate`；叶证书公钥与私钥匹配；叶证书 `CA:FALSE`。
- 仓库自带 `Test-InternalTestCertificate.ps1 -ExpectedLanIp 127.0.0.1 -TrustedRootPath <CA>` → `ok: true`（SAN、有效期、serverAuth EKU、私钥 ACL、密钥匹配、链信任全部通过）。
- 私钥只在仓库外该目录内；**未打印私钥内容**、**未写入仓库/日志/证据**；执行前后核对 `CurrentUser/LocalMachine` 的 Root/CA/My 存储，CA 与叶证书**均未进入任何 Windows 信任存储**。

**内测数据目录** `C:\ProgramData\eVideo\LicenseInternalTest`：

- 开工前**不存在**（全新目录）；由 `Start` 的迁移步骤创建并初始化**全新空库**。
- ACL：`checkLicenseDataAcl.ts --dir <目录>` → `ok: true`；仅 服务账号（`S-1-5-21-3736223876-3929745796-2067958808-1001`）、SYSTEM（`S-1-5-18`）、Administrators（`S-1-5-32-544`），受保护 DACL、无宽泛主体；子文件继承同一 DACL。
- 数据库：`license.sqlite`（110592 字节，SHA-256 `0548f4d5…acc549`），8 张表；`licenseSchemaMigration` 1 行（迁移记账），**其余业务表全部 0 行**（tenant/user/device/entitlement/session/accessToken/auditLog）；未导入历史数据、未创建任何账号/租户/设备、与 U5-L2 数据库无关；只读检查前后库文件 SHA-256 不变。
- 证书/私钥路径仅经 `EV_LICENSE_TLS_CERT_FILE` / `EV_LICENSE_TLS_KEY_FILE` 环境变量传入（由生命周期脚本设置）；`server.pid.json` 与服务日志**不含**证书路径、私钥内容或管理员令牌（逐项断言为 false）。

### 21.5 生命周期与 HTTPS 验证结果

宿主：**Windows PowerShell 5.1.26100.9818**（`powershell.exe`，与权威操作文档 `docs/eVideoV2U5L1InternalTestLicenseOperations.md` 和 U5-L3A 生命周期测试一致）。

| 步骤 | 结果 |
| --- | --- |
| Start | exit 0；PID 18244；`mode=https`、`tls=true`、`127.0.0.1:8443`；迁移先于服务启动 |
| Status | exit 0；`ok=true`、`running=true`、`health=true`、`mode=https`、`tls=true`、`listenAddress=127.0.0.1`、`listenPort=8443`、`listenerAddresses=["127.0.0.1"]`、`listenerMatchesExpected=true`、`loopbackOnly=true` |
| Health（`-TrustedRootCertificatePath <CA>`） | exit 0；`ok=true`；`https://127.0.0.1:8443/api/license/health` |
| Health（不带受信任根，仅系统存储） | exit 1；`ok=false`（CA 未安装，校验未被跳过） |
| Health（错误 CA） | exit 1；`ok=false` |
| Stop | exit 0；`stopped=true`、`stalePidFileRemoved=false` |
| Stop 后 Status | exit 1；`running=false`、`pidFilePresent=false`、`listenerAddresses=[]` |
| Stop 后 Health | exit 1；`ok=false` |
| Stop 后环境 | 新进程已退出；8443 无监听；PID 文件已移除；8092 仍由 PID 9544 监听 |

**TLS 与证书校验**（不使用 `curl -k`、不使用任何跳过校验方式）：

| 检查 | 结果 | 证据 |
| --- | --- | --- |
| HTTPS + 正确 CA（完整链/主机名/有效期） | 200 `{"code":200,"data":{"status":"ok"}}`；`curl ssl_verify_result=0`；`openssl s_client` → `Verification: OK`；Bun `authorized=true` | `logs/12`、`logs/13`、`logs/14` |
| TLS 1.2 握手 | 成功（`ECDHE-RSA-AES128-GCM-SHA256`） | 同上 |
| TLS 1.3 握手 | 成功（`TLS_AES_128_GCM_SHA256`） | 同上 |
| TLS 1.1 被拒 | 服务端 `TLSV1_ALERT_PROTOCOL_VERSION`（Bun 客户端）/ `tlsv1 alert protocol version` alert 70（`openssl s_client -tls1_1`） | 同上 |
| 错误 CA | 失败：curl exit 60（`certificate chain is incomplete`）、openssl `verify error 20`、Bun `unable to verify the first certificate` | 同上 |
| 仅系统信任库（未安装 CA） | 失败：curl exit 60 `SEC_E_UNTRUSTED_ROOT`、openssl `verify error 20` | 同上 |
| 主机名不匹配（`https://localhost:8443`） | 失败：curl exit 60 `CertGetNameString() failed to match connection hostname`、openssl `verify error 62 hostname mismatch` | 同上 |
| 明文 HTTP 打 TLS 端口 | 失败：curl exit 52 `Empty reply from server`、Bun `ECONNRESET` | 同上 |
| SAN 与 `127.0.0.1` 匹配 | `IP Address:127.0.0.1` 命中；`localhost` 不在 SAN（`checkHost("localhost")` 失败） | `logs/12` |

> 说明：Windows 自带 Schannel `curl --tlsv1.1` 因**客户端**不支持 TLS 1.1 而报 `SEC_E_UNSUPPORTED_FUNCTION`（不能作为服务端拒绝的证据）；TLS 1.1 被**服务端**拒绝由 Bun `node:tls` 与 `openssl s_client` 两条证据给出。

**管理 API 访问控制**（只读探针 `GET /api/license/admin/users/devices?userId=t0-probe-nonexistent`，不创建任何记录）：

| 场景 | 结果 |
| --- | --- |
| 回环来源、无 Bearer | **401** |
| 回环来源、错误 Bearer | **401** |
| 回环来源、无 Bearer + 伪造 `X-Forwarded-For`/`X-Real-IP`/`Forwarded` | **401**（伪造头不改变来源判定） |
| 回环来源、有效 Bearer | **404**（已通过来源校验与 Bearer 校验，进入业务查询后因该 userId 不存在返回 404） |
| 回环来源、有效 Bearer + 伪造转发头 | **404**（同上） |
| 普通 health 接口（无凭据） | **200** `{"status":"ok"}` |
| 非本机来源（LAN 对端）→ 一律 404 | 仅监听 `127.0.0.1` 的实例无法在本机产生非回环对端（T0 禁止监听 LAN），**现场负向测试不可行**；由 U5-L3A 自动化用例 8 覆盖，本轮复跑 `licenseBuiltInHttps.test.ts` **9 pass / 0 fail** |

### 21.6 自动化回归复跑（开发机，锁定 bun 1.4.4）

| 套件 | 结果 |
| --- | --- |
| `verification/licenseBuiltInHttps.test.ts` | 9 pass / 0 fail（含 TLS1.1 被拒、管理路由 LAN 来源 404、本机仍需 Bearer） |
| `verification/licenseLifecycleTls.test.ts` | 4 pass / 0 fail（含 TLS 模式 Start/Status/Health/Stop、伪造 PID 文件不终止 9544） |

### 21.7 发现项与已知限制

**`T0-F1`（medium，宿主兼容，未修复）**：生命周期脚本在 **PowerShell 7.5+** 下 `Stop`/`Status` 无法识别运行实例。 **→ 2026-12-24 并行准备已修复（§22.3）。**

- 观察：以 `pwsh 7.7.0` 调用 `-Action Start` 成功（PID 46148，`127.0.0.1:8443`），但同一宿主 `-Action Stop` 返回 `stopped=false / stalePidFileRemoved=true` 并把 PID 文件当陈旧文件删除，进程继续监听；PID 9544 未受影响。
- 根因（只读复算）：PowerShell 7.5+ 的 `ConvertFrom-Json` 把 `startedAtUtc` 自动转成 `[datetime]`，`[string]` 转换丢失时区后按本地时间解析，启动时间差 `28800.66` 秒 > 2 秒阈值 → `Get-ServerProcess` 返回 `$null`。
- 同一 PID 文件在 **Windows PowerShell 5.1** 下被正确接受（`stopped=true`，进程被终止，8443 释放）。
- 最小修复建议（**未在 T0 实施**）：`Get-ServerProcess` 从原始 JSON 文本取 `startedAtUtc` 字符串，或对已是 `[datetime]` 的值直接 `ToUniversalTime()`；或在脚本入口检测到 pwsh 7 时 fail-closed 并提示改用 `powershell.exe`。
- 证据：`verification/evidence/v2-u5-l3-t0-local-https-20261224/logs/04-powershell7-host-incompatibility.txt`。

其他已知限制：

- 首次误用 pwsh 7 宿主留下的**空**数据目录（仅空库 + 启动日志，无任何账号）已改名隔离为 `C:\ProgramData\eVideo\LicenseInternalTest.aborted-pwsh7-20261224-143042`（本环境策略禁止删除），**未删除、未复用**；正式数据目录 `C:\ProgramData\eVideo\LicenseInternalTest` 由随后按 5.1 宿主的完整重跑从全新目录创建。
- 临时 CA/叶证书有效期 30/14 天，仅用于本次 T0；未安装到任何信任存储。Bun 1.4.4（Desktop 运行时）是否读取 Windows 系统根存储**仍未验证**（属 T1）。
- 临时 TLS 目录与本次数据目录在预检后保留，去留由负责人决定。

### 21.8 未做事项与下一步

**明确未做**：T1（Windows 系统根证书信任 + Bun Desktop 信任验证）、T1b（`NODE_EXTRA_CA_CERTS`）、T2（另一台 Windows 电脑的 LAN HTTPS 验证）、防火墙规则、LAN 监听、正式内测账号创建（`RR-31`）、U5-L4 安装包构建、R4 干净机验收、真实模型调用、任何 Git 写操作。

**下一步建议**：T0 通过 → 建议负责人决策后进入 **T1**；`D-RR-24`（证书来源与测试机信任方式）需先定案。T1 若失败再走 T1b。**本轮结束即停，不自动进入 T1/T2。** **→ 2026-12-24 并行准备已给出 T1/T2 前置调查结论与最短步骤（§22）。**

### 21.9 证据与文档变更

- 证据目录：`verification/evidence/v2-u5-l3-t0-local-https-20261224/`（`README.md`、`data/*.json`、`logs/*`、`harness/*`、`evidence-manifest.json`）；`seal` 与 `verify-manifest` 均 `ok: true`。
- 本轮文档变更：本文件新增 §21；`RR-02` 行与 `D-RR-24` 行各追加一行指针（不改写原表述）。未新建平行管理文档，未改动 `docs/eVideoV2ImplementationPlan.md`、`docs/eVideoV2ProductStrategyAndRoadmap.md` 与其他既有报告。
- 临时 TLS 目录（仓库外，ACL 收紧，含临时 CA/叶证书与对照 CA 的密钥）位于 `C:\ProgramData\eVideo\LicenseTlsPreflight-20261224`；私钥内容未进入任何日志、证据或仓库。

```text
EVIDEO_V2_U5_L3_T0_LOCAL_HTTPS_PREFLIGHT_COMPLETE_PENDING_OWNER_DECISION
```

### 20.1 负责人批准与范围

- 负责人已批准 **`D-RR-23`**（授权服务内置 HTTPS 小工作包 U5-L3A）。本轮按 §19.4 的最小改动范围实施，不扩大授权：不引入 nginx、不改授权数据模型、不改 U2–U4 契约、不改 Desktop 客户端与证书校验逻辑、不改 `serviceUrl` 注入策略。
- **`D-RR-24` 本轮不最终定案**：未安装 CA 根证书、未生成正式内测证书、未改 Windows 根证书存储、未改 `NODE_EXTRA_CA_CERTS`、未改 Desktop 客户端 TLS 校验、未关闭证书校验、未把任何 CA 私钥放入仓库或安装包。后续 T1/T1b 验证要求见 §20.9。
- 本轮**未**执行 U5-L3 部署、**未**创建三个内测账号、**未**开始 `RR-31` / U5-L4。

### 20.2 Git 与工作区基线及收尾（2026-12-24 实测，开发机）

| 项目 | 实测 |
| --- | --- |
| 分支 / HEAD | `V1.0.0.0_dev` / `aeab5405adaf485846fe57a980b515734db00d8e`（`origin/V1.0.0.0_dev` ahead 9 / behind 0） |
| worktree / stash | 单 worktree、无 stash、无 merge/rebase 进行中、无 `index.lock` |
| staged | 0（本轮未 `git add`） |
| 跟踪文件已修改（含上轮遗留） | 124（本轮新增改动 4 个既有跟踪文件以外的产品文件全部位于未跟踪的 `toonflow/apps/licenseServer/`） |
| 未跟踪条目 | 开工前即有前几轮遗留未提交工作；本轮新增 2 个产品源码文件、3 个验证文件与 1 个证据目录 |
| Git 写操作 | **无**（未 commit/push/reset/clean/restore/checkout/rebase/merge/stash） |
| 并发修改 | 未发现并发修改者：开工前最后写入为 13:39 的本文件 §19 回写；本轮全程只有本会话写入 |

工作区在本轮开工前即带有前几轮未提交的改动（`toonflow/` 大量修改与未跟踪文件、`verification/` 证据目录等）。本轮**未**回滚、未覆盖、未整理任何在途改动；所有改动都限制在 `toonflow/apps/licenseServer/`、`verification/` 与 `docs/` 内。

### 20.3 实际修改文件清单

| 文件 | 类型 | 改动 |
| --- | --- | --- |
| `toonflow/apps/licenseServer/src/config.ts` | 修改 | 新增 `EV_LICENSE_TLS_CERT_FILE` / `EV_LICENSE_TLS_KEY_FILE` 解析与校验；`LicenseServiceConfig.tls`；`internal-test` 的 TLS 模式监听规则；未启用 TLS 时保持原规则 |
| `toonflow/apps/licenseServer/src/server.ts` | 新增 | `createLicenseServer(app, config)`：有 TLS → `node:https.createServer({ cert, key, minVersion: "TLSv1.2" }, app)`；无 TLS → `node:http.createServer(app)`；读取失败 fail-closed 且不回显路径/内容 |
| `toonflow/apps/licenseServer/src/index.ts` | 修改 | 按配置选择 HTTP/HTTPS 监听；日志只显示协议与「内置 HTTPS 已启用（最低 TLS 1.2）」，不输出证书/私钥路径；监听错误 fail-closed |
| `toonflow/apps/licenseServer/src/lib/localClient.ts` | 新增 | 管理路由来源判定（仅 `request.socket.remoteAddress`；IPv4 / IPv6 / IPv4-mapped IPv6 规范化；回环 + 本机接口/监听地址放行）与 404 守卫中间件 |
| `toonflow/apps/licenseServer/src/routes/admin.ts` | 修改 | 在 Bearer 校验之前挂载 `createLocalAdminGuard(context.config.host)`；`requireAdminToken` 保持不变 |
| `toonflow/apps/licenseServer/deploy/internal-test/Manage-InternalTestLicenseServer.ps1` | 修改 | 新增 TLS 参数与校验、HTTPS 健康探针、记录 `mode`/`tls`、`Status`/`Health` 输出监听与 TLS 模式、`Get-ServerProcess` 增加监听端口交叉校验 |
| `verification/licenseTlsTestKit.ts` | 新增 | 只在系统临时目录生成一次性测试 CA/服务器证书（SAN 仅 `127.0.0.1`）与回环端口分配 |
| `verification/licenseBuiltInHttps.test.ts` | 新增 | 9 个用例：配置回归/配对/路径安全/监听矩阵、HTTPS 握手与降级拒绝、真实对端与限流、TLS 下的完整登录/设备/管理流程、管理路由本机限制、源码守卫 |
| `verification/licenseLifecycleTls.test.ts` | 新增 | 4 个用例：脚本静态边界、TLS 模式 Start/Status/Health/Stop 实测、参数失败路径、伪造 PID 文件不终止受保护实例 |
| `verification/evidence/v2-u5-l3a-builtin-https-20261224/` | 新增 | 脱敏证据（日志、基线、受保护实例只读观察、摘要），已 `seal` / `verify-manifest`（12 个文件） |
| `docs/eVideoV2ReleaseReadinessInventory.md` | 修改 | 本 §20；`RR-02` 与 `D-RR-23` 行状态更新 |
| `toonflow/apps/licenseServer/readme.md` | 修改 | 新增两个 TLS 变量、TLS 模式规则、管理路由来源限制与生命周期脚本说明 |
| `verification/README.md` | 修改 | 新增 U5-L3A 验证命令与说明 |
| `docs/eVideoV2ImplementationPlan.md`、`docs/eVideoV2ProductStrategyAndRoadmap.md` | 修改 | 只追加本轮状态指针（不建立平行规划） |

未修改：授权数据模型/schema/迁移、`app.ts`（`trust proxy` 保持未设置）、U2 令牌与限流参数、U3 客户端与 DPAPI、U4 Local Server 授权边界、Desktop 打包与 `serviceUrl` 注入、任何安装包或 `out/` 制品、任何既有测试断言。

### 20.4 内置 HTTPS 实现方式

**新增配置项（全部来自环境变量）**

| 变量 | 要求 | 失败行为 |
| --- | --- | --- |
| `EV_LICENSE_TLS_CERT_FILE` | 与私钥必须**同时提供或同时不提供**；绝对路径；仓库外；普通文件（非目录、非符号链接/目录联接、真实路径与配置路径一致）；非空；≤ 128 KiB | 任一不满足 → 启动前抛错（fail-closed），不回落明文 LAN HTTP |
| `EV_LICENSE_TLS_KEY_FILE` | 同上；且不得与证书指向同一文件 | 同上 |

错误信息只给出变量名与原因，不回显路径值或文件内容；`index.ts`/`server.ts` 的启动日志不输出证书/私钥路径。

**`internal-test` 监听规则矩阵（实现后）**

| 条件 | 允许 `EV_LICENSE_HOST` | 允许 `EV_LICENSE_PORT` | 其它 |
| --- | --- | --- | --- |
| 未配置 TLS（既有行为，未改） | 仅 `127.0.0.1` | 仅 `8092` | 数据目录约束不变；无明文 LAN 监听 |
| 同时配置证书与私钥 | `127.0.0.1` 或 RFC1918 私网 IPv4 字面量（10/8、172.16/12、192.168/16） | 1024–65535 且 ≠ 8092 | 拒绝 `0.0.0.0`、`::`、`::1`、公网地址、`169.254/16`、`100.64/10`、`172.32+`、域名/主机名、前导零与非法 IPv4；数据目录约束不变 |
| 只配一项 / 路径非法 | — | — | 启动失败（fail-closed） |

`production` 下未启用 TLS 的行为与改造前完全一致；`production` 也允许显式配置 TLS（默认监听地址不变）。

**HTTPS Server**

- 使用 Bun 1.4.4 兼容的 `node:https.createServer`；**最低 TLS 版本 `TLSv1.2`**（`minVersion: "TLSv1.2"`），实测 TLS 1.1 握手被服务端拒绝。
- 复用同一个 Express 应用：`createLicenseApp` 的中间件（`Cache-Control`/`X-Content-Type-Options`/`express.json` 限 16 KiB）、路由、Bearer 认证、登录限流、设备激活与错误处理全部不变。
- `trust proxy` 保持**未设置**：`request.ip` 即真实 TCP 对端（实测 TLS 下 `req.ip === req.socket.remoteAddress === "127.0.0.1"`、`socket.encrypted === true`，携带伪造 `X-Forwarded-For`/`X-Real-IP`/`Forwarded` 时 `req.ip` 仍为真实对端，轮换伪造头不能重置登录限流桶）。
- 未启用 TLS 时继续走原有 `node:http` 监听路径，日志仍输出 `http://<host>:<port>`（既有 `licenseServiceSmoke.ts` 断言保持通过）。

**已实现但本轮未使用的能力**：`internal-test` 允许 TLS 监听 RFC1918 LAN 地址是**配置层**放行；本轮所有测试服务只监听 `127.0.0.1` 的临时端口，**没有**在负责人 LAN 地址 `192.168.2.90` 或任何 LAN 地址上监听。

### 20.5 管理路由安全边界

- 服务端强制：`/api/license/admin/*` 在路由挂载时先做来源校验，**仅当真实 TCP 对端（`request.socket.remoteAddress`）是回环地址（IPv4 `127/8`、IPv6 `::1`、IPv4-mapped IPv6 `::ffff:127/8`）或本机网络接口地址 / 本实例监听地址时才继续**；其余来源一律 `404 NOT_FOUND`（与未知路由不可区分，不泄露管理接口存在性）。
- 判定只读 socket 对端：不读 `X-Forwarded-For`、`X-Real-IP`、`Forwarded`，不使用可被 `trust proxy` 影响的 `request.ip`。
- 通过来源校验后**仍然**要求 `Authorization: Bearer <EV_LICENSE_ADMIN_TOKEN>`（原有 401 `ADMIN_UNAUTHORIZED` 不变）。普通用户令牌同样 401。
- 用户登录、设备激活、授权验证、`/api/license/health` 不受影响（测试覆盖完整 TLS 登录/设备流程）。
- 边界说明：来源限制对**所有环境**生效（含 production），属于收紧而非扩大权限；回环/本机判定对 IPv4、IPv6 与 IPv4-mapped IPv6 均已规范化（含 zone id、方括号形式）。伪造的 PID 文件无法让 `Stop` 终止受保护实例（见 §20.6）。

### 20.6 生命周期脚本行为

`toonflow/apps/licenseServer/deploy/internal-test/Manage-InternalTestLicenseServer.ps1`（ASCII-only、Windows PowerShell 5.1 兼容）：

| 能力 | 行为 |
| --- | --- |
| 新增参数 | `-ListenAddress`、`-ListenPort`、`-CertificatePath`、`-PrivateKeyPath`（四者同时提供才进入 TLS 模式）、`-TrustedRootCertificatePath`（仅用于 HTTPS 健康探针的受信任根证书，默认用系统信任库） |
| 参数校验 | 任一缺失/不匹配 → 明确失败；`-ListenAddress` 只接受 `127.0.0.1` 或 RFC1918 IPv4（拒绝通配符、公网、域名）；`-ListenPort` 1024–65535 且 ≠ 8092；证书/私钥须为仓库外绝对路径普通文件、非符号链接/联接、非空、≤128 KiB、不能同一文件 |
| 迁移 | Start/Restart 先跑 `migrate`，此时同时传入 `EV_LICENSE_HOST/PORT` 与 TLS 变量，使 `internal-test` 校验一致 |
| 健康探针 | 未启用 TLS：沿用 `http://127.0.0.1:8092`（`HttpWebRequest`）；启用 TLS：`https://<host>:<port>` 用系统 `curl.exe` 做**完整证书校验**（`--fail`；私测 CA 无 CRL 时仅跳过 Schannel 吊销查询，无 `--insecure`/跳过校验参数） |
| PID 记录 | `schemaVersion: 2`，新增 `mode`（http/https）与 `tls`；不含管理员凭据、不含证书/私钥路径 |
| Status | 读取记录（或显式参数）→ `mode`/`tls`/`listenAddress`/`listenPort`/`listenerAddresses`/`listenerMatchesExpected`/`loopbackOnly`；参数与运行实例记录不一致 → 明确失败 |
| Health | 输出 `ok`、`url`、`mode`、`tls`；未受信任 CA 且未提供根证书时**失败**（exit 1），不跳过校验 |
| Stop | 只终止 PID 文件记录且身份校验通过的进程：起始时间（±2s）+ 命令行包含 `src/index.ts` + 进程监听端口与记录端口一致；不按进程名匹配；**不**默认复用 8092；不在启动失败时删除数据 |
| 默认模式 | 未提供任何 TLS 参数 → 与 U5-L1 相同的回环 `127.0.0.1:8092` HTTP 行为 |

### 20.7 测试结果与覆盖（开发机，锁定 bun 1.4.4）

| 验证 | 结果 |
| --- | --- |
| 授权服务 7 个测试文件（`licenseService`、`licenseReverseProxyBoundary`、`licenseInternalTestReadiness`、`licenseBuildConfig`、`licenseMigrationSafety`、`licenseWindowsAcl` + 新增 `licenseBuiltInHttps`） | **61 pass / 0 fail** |
| 生命周期 TLS 测试 `licenseLifecycleTls.test.ts` | **4 pass / 0 fail** |
| Desktop 授权接入/网关/验收/服务端集成回归 4 文件 | **39 pass / 0 fail** |
| `rr33CredentialSecurityRegression.test.ts`（单独运行） | 4 pass / 0 fail |
| `licenseRestrictedWhitelist.test.ts`（单独运行） | 3 pass / 0 fail |
| `licenseServiceSmoke.ts`（独立子进程回环 HTTP 冒烟） | `ok: true` |
| `bun run typecheck`（apps/licenseServer） | exit 0 |
| `bun build src/index.ts --target=bun --minify`（输出仅写系统临时目录） | exit 0 |

> 既有跨文件测试隔离问题（非本轮引入）：`rr33CredentialSecurityRegression` 与 `licenseRestrictedWhitelist` 在**同一进程串联**运行时，rr33 的「项目 ZIP 导出」用例会因共享全局状态失败；单独运行两者均 0 fail。本轮未修改这两个文件及相关模块。

**任务要求 18 项覆盖对照**

| # | 要求 | 覆盖用例 |
| --- | --- | --- |
| 1 | 原有无 TLS 模式回归 | `licenseService.test.ts` 全量 + `licenseBuiltInHttps` 用例 1；`licenseServiceSmoke` |
| 2 | TLS 证书与私钥成对要求 | 用例 2 |
| 3 | 绝对路径及仓库外路径检查 | 用例 3 |
| 4 | 普通文件及不安全路径拒绝（目录/符号链接/缺失/空/超限/同文件/UNC/设备路径） | 用例 3 |
| 5 | internal-test TLS LAN 绑定配置成功（192.168.10.20:8443 等） | 用例 4（配置层；实际 LAN 监听留待 U5-L3 部署，测试不监听 LAN） |
| 6 | 未配置 TLS 时 LAN 绑定拒绝 | 用例 1 |
| 7 | 通配符、公网地址、域名和 8092 拒绝 | 用例 4 + 生命周期用例 3（脚本层） |
| 8 | HTTPS 握手成功 | 用例 5（`fetch` + `tls.ca` 200；`tls.connect` TLS1.2+ 成功） |
| 9 | 明文 HTTP 访问 TLS 端口失败 | 用例 5（`ECONNRESET`） |
| 10 | 不受信任证书被客户端拒绝 | 用例 5（无 ca / 错误 ca 均失败） |
| 11 | 真实请求 IP 正确 | 用例 6（探针：`req.ip`/`remoteAddress`/`encrypted`） |
| 12 | 伪造转发头不能绕过 IP 限流 | 用例 6（TLS 下轮换 `X-Forwarded-For`/`X-Real-IP`/`Forwarded` → 第 3 次 429） |
| 13 | LAN 用户无法访问 admin 路由 | 用例 8（LAN 对端 + 有效令牌 → 404；伪造回环转发头仍 404；IPv4-mapped 形式 404；写入被拒且无副作用）+ 地址判定矩阵 |
| 14 | 本机 admin 请求仍受 Bearer 认证保护 | 用例 8（回环无令牌 → 401 `ADMIN_UNAUTHORIZED`；有效凭据 → 200）+ 既有 `licenseService` 管理员用例 |
| 15 | 用户登录和设备激活流程不受影响 | 用例 7（TLS 下管理员建租户/账号、两台设备激活、第三台 403、验证、列表、刷新、登出、禁用后拒绝） |
| 16 | 生命周期 Start/Status/Health/Stop 行为正确 | 生命周期用例 2（真实进程 + 一次性测试证书，回环随机端口）+ 用例 3（参数失败）+ 静态用例 1 |
| 17 | Stop 不影响 PID 9544 | 生命周期用例 2（Stop 前后快照比对）+ 用例 4（伪造 PID 文件不被接管） |
| 18 | 现有凭据安全和数据库迁移测试继续通过 | `licenseMigrationSafety.test.ts`（在 61 pass 内）、`rr33CredentialSecurityRegression.test.ts` 4 pass、`desktopLicense.test.ts` 等 39 pass |

### 20.8 凭据安全与既有功能回归

- 管理员凭据仍只从环境变量或隐藏输入读取；测试用随机 32 字节令牌，日志与 PID 记录均不含凭据、令牌、口令或证书/私钥路径（生命周期测试逐项断言）。
- 数据模型、迁移、Argon2id 口令哈希、令牌仅存哈希、Refresh 轮换与复用撤销、失败锁定、登录限流参数、数据目录 ACL 均未改动（`licenseMigrationSafety`、`licenseWindowsAcl`、`licenseService`、`desktopLicense*`、`serverLicenseIntegration` 全通过）。
- 受保护实例证据：`verification/evidence/v2-u5-l3a-builtin-https-20261224/data/protected-9544.json`；生命周期测试在正常 Stop 与伪造 PID 文件两个方向后都比对 PID 9544 的 PID/启动时间/`127.0.0.1:8092` 监听不变。

### 20.9 尚未完成的证书信任验证（D-RR-24，本轮不做）

- **未验证**：Bun 1.4.4（Desktop 运行时）是否读取 Windows 系统根证书存储（`CurrentUser\Root` / `LocalMachine\Root`）。本轮只在测试内用 `fetch(..., { tls: { ca } })` 与系统 `curl.exe` 验证了证书链校验行为，**没有**安装根证书、没有改任何信任存储或环境变量。
- 后续要求（与 §19.5 一致，需负责人批准后执行）：
  - **T0 本机回环预检**：以 `EV_LICENSE_HOST=127.0.0.1` + TLS + 8443 启动（不暴露 LAN），用系统默认校验访问 `https://127.0.0.1:8443/api/license/health`；失败即停。
  - **T1 系统存储信任**：负责人 PC 把测试根证书装入当前用户受信任根存储后，**不设** `NODE_EXTRA_CA_CERTS` 直接 `fetch('https://<LAN-IP>:8443/api/license/health')`；200 即说明测试机只需装根证书。
  - **T1b 环境变量兜底**：T1 失败时改用 `NODE_EXTRA_CA_CERTS=<根证书 PEM>`（§19.5 已在回环实测生效；打包后主进程是否继承用户级环境变量需在 U5-L4/R4 确认）。
  - **T2 最终确认**：U5-L4 包在测试机上首次真实登录。
  - 任何情况下**不得**使用 `NODE_TLS_REJECT_UNAUTHORIZED=0`、自定义跳过校验回调，或把私钥/根证书打进安装包。

### 20.10 U5-L3 部署前置条件（仍未满足，部署不在本轮范围）

1. 负责人验收本 §20 的 U5-L3A 实施（源码、测试、文档）。
2. 负责人就 **`D-RR-24`** 定案：证书来源（公司内部 CA 或一次性自建测试 CA）与测试机信任方式（T1 或 T1b）。
3. 负责人提供/确认部署参数：LAN IP（当前开发机为 `192.168.2.90`，需确认是否为负责人内测主机且是否固定）、测试网段 CIDR、Windows 网络 Profile（仅 Domain/Private）、HTTPS 端口 `8443`、仓库外数据目录、运行时管理员凭据、证书/私钥文件路径（仓库外）。
4. 证书由负责人离线生成/签发（SAN 含负责人 LAN IP），私钥只在负责人 PC，入仓库/入包均禁止；`Test-InternalTestCertificate.ps1` 预检通过。
5. 防火墙入站规则单独批准后执行（`Add-InternalTestFirewallRule.ps1 -WhatIf` 预览 → 负责人批准 → 执行）。
6. 部署时用扩展后的生命周期脚本以 `-ListenAddress <LAN-IP> -ListenPort 8443 -CertificatePath ... -PrivateKeyPath ...` 启动；`Status`/`Health` 应显示 `mode=https`、`listenAddress=<LAN-IP>`、`listenPort=8443`。
7. 前置链条不变：U5-L2 人工项处置（`D-RR-05`）、`RR-30` 清理、`RR-04` 版本策略、三账号创建（`RR-31`）等仍未完成。

### 20.11 已知限制

- 管理路由来源判定不依赖任何转发头；若未来在正式阶段引入反向代理，必须由反代保证管理路径不可达（当前已由服务端 404 兜底）。本轮未修改 U5-L1 的 `nginxRateLimit.txt` 模板（该模板已推迟至正式发布准备阶段，不再是内测依据）。
- HTTPS 健康探针对私测 CA 使用系统 `curl.exe` 并在 Schannel 下跳过吊销查询（仅此一项；链、主机名、有效期校验保持开启）；未提供 `-TrustedRootCertificatePath` 且系统未信任 CA 时探针按预期失败。
- `internal-test` 的 TLS 允许监听 `127.0.0.1`（便于 T0 回环预检）；`127.0.0.1:8092` 在 TLS 模式下仍被禁止。
- 内置 HTTPS 不提供证书热更新：换证书需 Stop → 替换文件 → Start（与 §19.6 一致）。
- 早期失败运行遗留的 `%TEMP%\evideo-verify-u5-l3a-lifecycle-*` 目录（仅一次性测试材料）因沙箱禁止递归删除而保留在系统临时目录，**不在仓库内**；正常运行的测试由 `afterAll` 自行清理。

### 20.12 本轮边界声明

- **未部署**授权服务，**未启动任何 LAN 监听**；未生成/安装任何正式证书或根证书；未创建内测账号/租户/设备；未修改真实授权数据库；未修改防火墙；未构建 `internal-test` 安装包；未开始 `RR-31` / U5-L4；未调用真实模型；未执行 Git 提交或推送。
- 受保护实例 PID 9544 / `127.0.0.1:8092` 未被停止、重启、修改或复用；本轮全部测试服务只监听 `127.0.0.1` 的临时高位端口并在结束时停止。
- 状态只表示「U5-L3A 实施完成、等待负责人验收」，**不表示**已部署、可发放内测或 U5-L3/L4 完成。

```text
EVIDEO_V2_U5_L3A_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

## 22. U5-L3 并行准备：T0-F1 最小修复 + T1/T2 前置调查（2026-12-24，`EVIDEO-V2-U5-L3-PARALLEL-PREPARATION`）

性质：本轮只做三件事——**T0-F1 最小修复**（生命周期脚本 PowerShell 7.5+ 兼容）、**T1 前置调查**（Windows 根证书信任 / Bun Desktop，只读）、**T2 前置调查**（第二台 Windows 电脑 LAN HTTPS，只读），由主 Agent 与 3 个 Subagent 并行完成。**未进入 T1**（未安装根证书、未做 Desktop 真实信任验收）、**未做 T1b 环境变量部署**、**未做 T2**（未 LAN 监听、未改防火墙）、**未签发新 CA 或正式证书**、**未创建内测账号（`RR-31`）**、**未构建 U5-L4 安装包**、**未做 R4 干净机验收**、**未调用真实模型**、**未执行任何 Git 写操作**（无 reset/clean/restore/checkout/rebase/merge/commit/push/stash）。受保护实例（PID 9544 / `127.0.0.1:8092`）未被停止、重启、修改或复用。第 0–21 节历史记录不改写；**`T0-F1` 的当前状态以 §22.3 为准**。

最终状态：

```text
EVIDEO_V2_U5_L3_PARALLEL_PREPARATION_COMPLETE_PENDING_OWNER_DECISION
```

### 22.1 结论（先读）

| 任务 | 执行者 | 结论 |
| --- | --- | --- |
| T0-F1 最小修复 | Subagent A（唯一允许修改代码的 Agent） | **已修复**。唯一代码改动：`Manage-InternalTestLicenseServer.ps1` 的 `Get-ServerProcess`（+8/−2 行）。Windows PowerShell 5.1 与 PowerShell 7.7.0 双宿主 `Start → Status → Health → Stop → Status` 全部通过；身份校验未弱化；PID 9544 未受影响。 |
| T1 前置调查 | Subagent B（只读） | **已确认**：Desktop 运行时是官方 **bun 1.4.4**（`1.4.4+38afee6c8`，与 `toonflow/package.json` 的 pin 同一二进制哈希）；其默认信任集**只含内置 Mozilla 根（118 条）**，**不读** Windows 根证书存储；只有在 `--use-system-ca` 或 `NODE_USE_SYSTEM_CA=1` 时才合并系统存储；`NODE_EXTRA_CA_CERTS` 生效。→ 按 §19.5 的“仅装根证书、不设环境变量”T1 预期会**失败**；`D-RR-24` 需负责人在“`NODE_USE_SYSTEM_CA=1` + `CurrentUser\Root`”与“`NODE_EXTRA_CA_CERTS`”之间定案（或先实测 T1 拿一个负结果）。 |
| T2 前置调查 | Subagent C（只读） | **已确认**：唯一真实 LAN 网卡 `192.168.2.90/24`（**DHCP**），Profile=`Private`；Windows 防火墙**三档全 OFF**、无任何 eVideo 规则、8443 无监听；**第二台 Windows 测试电脑未记录/未知**；T0 叶证书 SAN 仅 `127.0.0.1` → **实测 `ok:false`，对 T2 不可用**，需新叶证书（SAN 含 `IP:192.168.2.90`）；internal-test `serviceUrl` 唯一合法形态为 `https://192.168.2.90:8443`（构建期注入 `licenseService.json`）；管理 API 对 LAN 来源一律 404（源码 + 已有自动化用例）。 |

- **未因调查发现而扩大范围**：本轮没有新增任何修复任务；B/C 的发现只登记为事实与待决项，不自动开工。
- 下一步最短路径见 §22.7。**本轮结束即停，等待负责人决策。**

### 22.2 Git 与工作区基线及本轮变化

| 项目 | 开工前（15:18 实测） | 收尾（15:41 实测） |
| --- | --- | --- |
| 分支 / HEAD | `V1.0.0.0_dev` / `aeab5405adaf485846fe57a980b515734db00d8e` | 不变 |
| `git status --porcelain=v1` | 248 条（124 已修改 + 124 未跟踪，未跟踪按目录折叠） | 与开工完全相同（`Compare-Object` 无差异） |
| worktree / stash / merge-rebase / `index.lock` | 单 worktree、无 stash、无进行中的 Git 状态、无锁 | 不变 |
| 并发修改观察 | 开工前最后一次仓库写入为 T0 自己的收尾（2026-12-24 14:43:08 +08:00） | 本轮窗口内只有 Subagent A 对一个文件的写入，以及主 Agent 对本文件的 §22 更新 |
| Git 写操作 | **无** | **无** |

**本轮唯一代码改动**（仓库内 mtime 扫描仅此一文件；T0 证据目录 37 个文件 SHA-256 全部未变）：

| 文件 | 变更 | 行数 | 大小 | SHA-256（前 → 后） |
| --- | --- | --- | --- | --- |
| `toonflow/apps/licenseServer/deploy/internal-test/Manage-InternalTestLicenseServer.ps1` | 修改（仅 `Get-ServerProcess`） | 544 → 550（+6） | 25,908 B | `1B28871AD34D6EF3E773BBA07E3B57134DA44E8F1AB3042C005998451A567639` → `6BE6486679CE4D192617137AD4230CC70FA4C7B07C962D1D6FE7CB0F90C62628` |

- 文件保持 ASCII-only（0 个非 ASCII 字节）、LF、无 BOM。该文件位于 Git **未跟踪**路径 `toonflow/apps/licenseServer/` 内，`git diff` 不显示它；差异以变更前后快照对比给出（原始副本：`%TEMP%\L3F1-20261224-151940\Manage-InternalTestLicenseServer.ORIGINAL.ps1`）。
- **未改动**：任何其它 `toonflow/` 源码/脚本/测试、`verification/**`（含 T0 证据与全部测试文件）、其它 `docs/**`、`docs/eVideoV2U5L1InternalTestLicenseOperations.md`、Desktop 源码。
- 本轮**未新建证据目录**；回归原始输出与临时 harness 留在 `%TEMP%` 与 `C:\ProgramData\eVideo\L3F1-*` / `L3MAIN*`（见 §22.7 残留物）。

### 22.3 T0-F1 修复（Subagent A：唯一允许修改代码的 Agent）

**根因（与 §21.7 一致，本轮复算）**：PowerShell 7.5+ 的 `ConvertFrom-Json` 把 `startedAtUtc` 自动转成 `[datetime]`；`[string]$record.startedAtUtc` 丢时区与秒以下精度，`[DateTime]::Parse(..., RoundtripKind)` 得到 `Unspecified`，`.ToUniversalTime()` 再减 8 小时 → 与真实启动时间差 `28800.5` 秒 > 2 秒阈值（修复前在 7.7.0 复现：`oldParseDeltaSeconds = 28800.5009`）→ `Get-ServerProcess` 返回 `$null` → `Stop`/`Status` 把运行中的实例当“陈旧 PID 文件”。

**最小修复**（只改 `Get-ServerProcess` 的取值来源，时间解析表达式本身不变）：

```diff
@@ -238,7 +238,8 @@ function Get-ServerProcess {
     if (-not (Test-Path -LiteralPath $PidFile -PathType Leaf)) { return $null }
     try {
-        $record = Get-Content -LiteralPath $PidFile -Raw | ConvertFrom-Json
+        $rawRecord = Get-Content -LiteralPath $PidFile -Raw
+        $record = $rawRecord | ConvertFrom-Json
     } catch {
         return $null
     }
@@ -246,8 +247,13 @@ function Get-ServerProcess {
     if (-not $process) { return $null }
     try {
+        # U5-L3A T0-F1: PowerShell 7.5+ ConvertFrom-Json auto-converts the ISO-8601 string into a [datetime]
+        # and [string] then drops the UTC offset, so re-parsing shifted the recorded start by the local
+        # offset. Take the original UTC text from the raw JSON so 5.1 and 7.5+ compute the same instant.
+        $startedMatch = [regex]::Match($rawRecord, '"startedAtUtc"\s*:\s*"([^"]+)"')
+        if (-not $startedMatch.Success) { return $null }
         $recordedStart = [DateTime]::Parse(
-            [string]$record.startedAtUtc,
+            $startedMatch.Groups[1].Value,
             [System.Globalization.CultureInfo]::InvariantCulture,
             [System.Globalization.DateTimeStyles]::RoundtripKind
         ).ToUniversalTime()
```

**身份校验逐项保留（未弱化）**：PID 文件存在性、PID 存在性、2 秒启动时间容差、`Win32_Process.CommandLine` 必须含 `$indexPath`、监听端口必须等于记录的 `port`。调用方审计：只有 `Get-ServerProcess` 读 `startedAtUtc`；`Record` 仅用于 `host/port/mode` 与真值判断；`Start`/`Restart` 输出里的 `startedAtUtc` 仍是新写出的字符串（第 437/441 行），未受影响。

**回归结果（开发机，bun 1.4.4，回环高位端口 18443/18444，隔离临时数据目录；临时 TLS 目录只读复用）**

| 检查 | Windows PowerShell 5.1.26100.9818 | PowerShell 7.7.0 |
| --- | --- | --- |
| Start | exit 0；`running:true, health:true`；`mode=https, tls=true, host=127.0.0.1, port=18443` | exit 0；同左（port=18444，PID 21264） |
| Status | exit 0；`ok:true, running:true, health:true, listenerMatchesExpected:true, loopbackOnly:true, pidFilePresent:true` | exit 0；同左 |
| Health（`-TrustedRootCertificatePath <CA>`） | exit 0；`ok:true` | exit 0；`ok:true` |
| Health（不带受信任根） | exit 1；`ok:false`（校验未被跳过） | exit 1；`ok:false` |
| Stop | exit 0；`stopped:true, stalePidFileRemoved:false` | exit 0；`stopped:true, stalePidFileRemoved:false` |
| Stop 后 | 进程退出、端口释放、PID 文件移除；Status exit 1 `running:false` | 同左 |
| 跨宿主 | pwsh 7.7.0 对 **5.1 启动**的实例执行 Status/Health/Stop 全部成功（`stopped:true`） | — |

**负向用例（两个宿主结果一致）**

| 用例 | 结果 |
| --- | --- |
| 伪造 PID 文件指向 9544（真实启动时间、记录端口 18443/18444 ≠ 其 8092） | `stopped:false`，9544 未被触碰（**端口校验仍生效**） |
| 伪造 PID 文件指向 9544（伪造 `startedAtUtc=2000-01-01`、记录端口 8092） | `stopped:false`，9544 未被触碰（**2 秒容差仍生效**） |
| 篡改自建实例的 `startedAtUtc`（−1 小时） | Status `running:false`；Stop `stopped:false` 且**进程保持存活**（时间校验未被绕过；随后核对身份后手工清理该自建实例） |
| PID 不存在的记录 | `stopped:false, stalePidFileRemoved:true` |

- 仓库既有测试（未修改）复跑：`bun test --tsconfig toonflow/apps/licenseServer/tsconfig.json verification/licenseLifecycleTls.test.ts` → **4 pass / 0 fail**（含“伪造 PID 文件不终止 9544”与源码静态断言）。
- **主 Agent 独立复核**：PowerShell 7.7.0 在 `127.0.0.1:18445` 复跑一轮 `Start → Status → Health → Stop → Status`（全新临时数据目录 `C:\ProgramData\eVideo\L3MAIN2-pwsh77-20261224`）：`Status ok:true, running:true, listenerMatchesExpected:true` → `Health ok:true` → `Stop stopped:true, stalePidFileRemoved:false` → 端口释放、`bun.exe` 仅剩 9544、PID 文件已移除。另在 5.1 与 7.7.0 下做语法解析（`Parser::ParseFile`）均 **0 错误**。复核期间 PID 9544 `/api/license/health` 始终 200。

**残留限制**：`-Action Restart` 未单独执行（其内部即 Stop+Start 同一函数）；`startedAtUtc` 缺失/非字符串的 PID 文件现在 fail-closed（判为陈旧、绝不终止进程），脚本自身写出的键名固定，无功能影响；未复跑更宽授权套件（本轮只改 `Get-ServerProcess`）；仅开发机验证。另记：以 pwsh 7 直接调用 `Start` 若未提供 `EV_LICENSE_ADMIN_TOKEN`，脚本会停在 `Read-Host` 交互等待（既有设计，非本轮回归；U5-L1 文档已有说明）。

### 22.4 T1 前置调查（Subagent B，只读，无任何系统设置变化）

**已确认（均有命令/文件证据）**

1. **Desktop 运行时 = 官方 bun 1.4.4**：`packageManager: bun@1.4.4`；`.hutch` 工具链、`apps/desktop/runtimeInfo.json` 的 `executableSha256`、开发/打包产物里的 `bin/bun.exe` 三处哈希一致（`cb1d8e65…`），`--revision` = `1.4.4+38afee6c8`；Windows 安装程序内嵌同一 `bun.zip` 并解压到 `%LOCALAPPDATA%\<app>\app\bin\bun.exe`；launcher 启动 bun 时**不传任何 `--use-system-ca` 等 CLI 标志**；本机 PATH 上的 bun 1.3.13 只是构建 CLI，不是 Desktop 运行时。
2. **该二进制默认不信任 Windows 根存储**：默认信任集 = 内置 Mozilla 根 **118** 条（`node:tls.getCACertificates()` 实测）；`getCACertificates("system")` = 139 条来自 Windows 存储，但只有在 `--use-system-ca` 或 `NODE_USE_SYSTEM_CA=1` 时才并入（默认集 118 → 257）。bun.exe 内嵌 JS（`cacheDefaultCACertificates`）的分支条件印证：`getUseSystemCA() || process.env.NODE_USE_SYSTEM_CA === "1"`。启用后 `CurrentUser\Root`（含仅存在于用户存储的根）与 `LocalMachine\Root` 都会被枚举（经 CRYPT32）。
3. **实测矩阵（临时 CA 未装入任何存储；探针 `Bun.serve` 绑定 `127.0.0.1:28443`，客户端为独立 bun 1.4.4 子进程、清空 `NODE_*`/`SSL_*`）**：默认 `fetch` / `node:https` → 失败 `UNABLE_TO_VERIFY_LEAF_SIGNATURE`；`NODE_EXTRA_CA_CERTS=<CA>` → **200**；`SSL_CERT_FILE=<CA>` → 200；`fetch(url,{tls:{ca}})` → 200；`NODE_EXTRA_CA_CERTS` 指向非 CA / 错误 CA / 不存在文件 → 失败（只追加、不放宽）；`NODE_TLS_REJECT_UNAUTHORIZED=0` 会被接受但**政策禁止**；`--tls-use-system-ca` 在 1.4.4 不存在（正确名是 `--use-system-ca`）。
4. **Desktop 授权请求的代码路径**：`apps/desktop/src/license/licenseClient.ts:117,129` 用**全局 `fetch`**，无 `tls`/`ca` 选项、不读任何 CA 相关环境变量；`licenseConfig.ts:112-130` 只从包内 `licenseService.json`（或 dev 的 `EV_LICENSE_SERVICE_URL`）取 `baseUrl`。
5. **证书存储可写性**：`HKCU\Software\Microsoft\SystemCertificates\Root\Certificates` 当前用户可写（**每用户安装根证书不需管理员**，Windows 会弹确认框）；`HKLM\...\Root` 需管理员；产品为 per-user 安装（`installer.nsi` `RequestExecutionLevel user`）。

**尚未确认（T1 实测才能定论）**：把 CA 装进 `CurrentUser\Root` 后，**不设**任何环境变量的真实 `fetch` 是否成功（据上列证据**预期失败**）；打包后 `launcher.exe` 是否把用户级环境变量传给 `bun.exe`（U5-L4/R4 确认）；新装根证书（无 EKU）是否会被 `getSystemCertificates` 纳入（预期会，T1 用 `node:tls.getCACertificates('system')` 一行确认）。

**最短 T1 验证步骤（需负责人批准；仅改当前用户信任存储）**：① 基线确认 CA 指纹不在 `Cert:\CurrentUser\Root`；② `certutil -user -addstore Root <临时 CA>`；③ 无 TLS 预检 `getCACertificates('system')` 是否含该 CA；④ 按 §19.5 在 `127.0.0.1:8443` 起 TLS 授权服务，用**干净环境**的 bun 1.4.4 执行 `fetch('https://127.0.0.1:8443/api/license/health')`——200 即“装根证书即可”，预期为 `UNABLE_TO_VERIFY_LEAF_SIGNATURE`；⑤ 若失败，二选一：`NODE_USE_SYSTEM_CA=1`（配合 `CurrentUser\Root`，本报告暂称 T1c）或 `NODE_EXTRA_CA_CERTS=<CA PEM>`（T1b）；⑥ 清理：`certutil -user -delstore Root <序列号>` 并复核基线。

**建议**：不要押“仅装 Windows 根证书”。先按既有 §19.5 跑一次 T1 把“预期失败”变成实测负结果，再由负责人就 `D-RR-24` 在 **T1c（`NODE_USE_SYSTEM_CA=1` + `CurrentUser\Root`，免维护 PEM 路径）** 与 **T1b（`NODE_EXTRA_CA_CERTS`，回环已实测生效）** 之间定案；两者都需在 U5-L4/R4 确认打包 launcher 会传递用户级环境变量。**本轮未安装任何证书、未改任何持久环境变量、未改任何系统设置。**

### 22.5 T2 前置调查（Subagent C，只读，无任何网络/防火墙变化）

**已确认**

1. **本机 LAN**：唯一真实网卡 `以太网`（Realtek PCIe GbE，ifIndex 7）`192.168.2.90/24`，**PrefixOrigin=DHCP**；Profile = `Private`。其余为虚拟网卡（WSL `172.17.224.1/20`、Hyper-V `172.23.32.1/20`）或未连接（Fortinet 虚拟网卡 APIPA、WLAN）。生命周期脚本只接受 `127.0.0.1` 或 RFC1918 字面量（`Manage-…ps1:68-85,134-139`），**不区分虚拟网卡**，操作者必须显式传 `192.168.2.90`。
2. **第二台 Windows 电脑**：文档中没有记录（`D-08` 仍是待决资源，`owner-inputs.template.json` 仍是占位符）。邻居缓存里虽有多个 `192.168.2.x` 对端，但**未做也禁止做任何探测**，无法据此认定测试机。→ 机器、主机名、IP、是否同网段、是否允许装根证书/设环境变量，**全部需负责人提供**。
3. **防火墙**：仓库脚本将创建入站规则 `eVideo V2 Internal Test License HTTPS`（TCP、`LocalAddress=<LAN IP>`、`LocalPort=8443`、`RemoteAddress=<批准 CIDR（仅 /24–/32）>`、Profile 仅 Domain/Private、EdgeTraversal Block、同名规则已存在则拒绝、支持 `-WhatIf`）。现场只读查询：**eVideo 相关规则 0 条、TCP 8443 端口过滤器 0 条；Windows 防火墙 Domain/Private/Public 三档全部 OFF**（`netsh advfirewall show allprofiles state` 三档 OFF，MpsSvc/BFE 服务 Running）。→ 只加规则在防火墙关闭时是空转；是否开启防火墙属主机级决定，**超出本轮授权**。8443 当前无监听；8092 仅 `127.0.0.1` 由 PID 9544 持有。
4. **证书 SAN**：`Test-InternalTestCertificate.ps1` 要求 `-ExpectedLanIp` 必填，SAN（2.5.29.17）IP 列表必须含该地址，另查有效期、serverAuth EKU、私钥 ACL（不得含 Everyone/Users 等）、密钥匹配、链信任。**对 T0 叶证书用 `-ExpectedLanIp 192.168.2.90` 实测 → `ok:false`，唯一错误 “Certificate SAN does not include the expected LAN IP”**。→ 需**新叶证书**，SAN 至少含 `IP:192.168.2.90`（可同时保留 `IP:127.0.0.1` 便于本机自检）；是否沿用 T0 根 CA（2027-01-23 到期）或新建，属 `D-RR-24`。
5. **测试机需装的根证书与作用域**：只需公开的**根证书**；首选 `CurrentUser\Root`（`certutil -user -addstore Root`，不需管理员）；`LocalMachine\Root` 需管理员、影响全机；走系统存储还是环境变量取决于 **T1 结论**（§22.4）。本机 6 个存储中 `*eVideo*` 证书为 0（与 T0 一致）。
6. **Desktop `serviceUrl`**：设置名 = 包内 `resources/licenseService.json` 的 `serviceUrl`（字段恰好 `schemaVersion/environment/serviceUrl/verifyIntervalSeconds`）。`internal-test` 校验（`licenseServiceConfig.ts:119-149`）要求 **`https:` + RFC1918 IPv4 字面量 + 显式端口（1024–65535、≠8092）+ pathname `/`**，无凭据/查询/片段。→ **`https://192.168.2.90:8443` 是唯一合法形态**。发布构建只读包内文件、**忽略 `EV_LICENSE_SERVICE_URL`**；该值在 **U5-L4 构建期**由 `build.ts package --license-environment internal-test --license-service-url …` 写入。Desktop **不会**拒绝非回环地址（打包策略强制 RFC1918 字面量，`127.0.0.1` 反而被拒）。IP/端口变化需重出包。
7. **管理 API 对本机/LAN 的判定**：`licenseServer/src/lib/localClient.ts:109-117` 只看 `request.socket.remoteAddress`（不读任何转发头）：回环、或等于本机任一接口地址、或等于配置的监听地址 → 放行；否则 **404 `NOT_FOUND`**（与未知路由不可区分）。管理路由先过本地守卫再过 Bearer（`routes/admin.ts:28-32`）。→ 第二台 PC 即使带有效管理员 Bearer，`/api/license/admin/*` 一律 404；普通授权路由与 health 正常。已有自动化用例覆盖（`verification/licenseBuiltInHttps.test.ts`，T0 复跑 9 pass / 0 fail）；**真实 LAN 对端的现场负向用例只能留到 T2**。

**最短 T2 步骤（获批后）**：① 冻结参数（LAN IP 建议先设静态/保留，允许 CIDR 建议测试机 `/32`，Profile `Private`，端口 8443）；② 新叶证书（SAN 含 `IP:192.168.2.90`）并用 `Test-InternalTestCertificate.ps1 -ExpectedLanIp 192.168.2.90 -TrustedRootPath <新根>` 预检 → `ok:true`；③ 防火墙先 `-WhatIf` 预览 → 批准 → 执行 → `Get-InternalTestFirewallRule.ps1` 复核 `exists/compliant`（并先就“防火墙三档 OFF”取得负责人决定）；④ 用 **Windows PowerShell 5.1** 执行 `Manage-…ps1 -Action Start -ListenAddress 192.168.2.90 -ListenPort 8443 …` → `Status` 期望 `listenerAddresses:["192.168.2.90"]、loopbackOnly:false、listenerMatchesExpected:true`；⑤ 第二台 PC：按 T1 结论装根证书或设环境变量 → `Test-NetConnection 192.168.2.90 -Port 8443` 为真 → `Test-InternalTestTlsEndpoint.ps1 -LanIp 192.168.2.90 -Port 8443` `ok:true`（或 `curl.exe https://192.168.2.90:8443/api/license/health` 200）；⑥ 负向：带有效 Bearer 访问 `/api/license/admin/...` 应 404；`192.168.2.90:8092` 连接失败；⑦ 收尾 `-Action Stop`，规则去留由负责人定；⑧ 最终 T2/R4 仍是 U5-L4 包在第二台 PC 首次真实登录。

**需负责人事先批准**：以 LAN 地址启动授权服务；创建防火墙入站规则**及是否开启 Windows 防火墙**；新叶证书（及是否新建/沿用根 CA）；在第二台 PC 安装根证书或设置环境变量；开放/放行 TCP 8443 及允许 CIDR、确认 LAN IP 稳定性；提供并授权第二台测试电脑；创建内测账号（`RR-31`）、确认最终 `serviceUrl`、U5-L4 构建与分发；任何清理动作。

### 22.6 受保护实例 PID 9544 对照

| 项目 | 开工前 | 收尾 |
| --- | --- | --- |
| 进程 | `bun.exe` PID 9544，启动 2026-12-23 15:34:14，命令行指向 `toonflow\apps\licenseServer\src\index.ts` | 同 PID、同启动时间、同命令行 |
| 监听 | 仅 `127.0.0.1:8092` | 不变 |
| health | 200 `{"code":200,"data":{"status":"ok"}}` | 200 |

- A 在每个 Start/Status/Stop 与每个负向用例前后都做过 9544 快照（前后一致）；C 在调查前后核对；主 Agent 在开工、A 复核后与收尾各核对一次。
- 收尾进程巡检：`bun.exe` 仅剩 9544；18443/18444/18445/28443/8443 无监听；无遗留测试实例。

### 22.7 未做事项、残留物与下一步

**明确未做**：T1 正式证书安装与 Desktop 真实信任验收；T1b/T1c 环境变量部署；T2 LAN 监听与第二台 PC 验证；防火墙变更（含是否开启防火墙）；新 CA 或正式证书签发；`RR-31` 账号创建；U5-L4 安装包构建；R4 干净机验收；真实模型调用；任何 Git 写操作。

**残留物（本环境策略禁止删除，均保留待负责人决定去留）**：
- `C:\ProgramData\eVideo\L3F1-*`（9 个临时数据目录，来自 A 的 5.1/7.7 回归与负向用例；均无残留进程、无 `server.pid.json`）；
- `C:\ProgramData\eVideo\L3MAIN2-pwsh77-20261224`（主 Agent 独立复核）；
- `C:\ProgramData\eVideo\L3MAIN-pwsh77-20261224`（主 Agent 首次复核未提供 `EV_LICENSE_ADMIN_TOKEN`，脚本停在 `Read-Host`；已终止该自建子进程，仅留下已迁移的空库与日志）；
- `%TEMP%\L3F1-20261224-151940\`（A 的 harness 与原始输出）、`%TEMP%\evideo-u5l3-t1pre-488877\`（B 的只读探针，无密钥副本）、`%TEMP%\l3main-out\`（主 Agent 复核输出）。
- 以上均不含私钥内容或管理员令牌；临时 TLS 目录（`C:\ProgramData\eVideo\LicenseTlsPreflight-20261224`）与 T0 数据目录未被修改、可继续复核。

**下一步最短执行建议**：① 负责人就 `D-RR-24` 定向（建议先按 §22.4 跑一次 T1 确认负结果，再选 T1c 或 T1b）；② 确认 LAN IP 是否固定、允许 CIDR、以及防火墙三档 OFF 的处置；③ 提供第二台 Windows 测试电脑并授权；④ 批准后依次做 T1 → T2 预检；⑤ 再决定是否进入 U5-L4 构建与 `RR-31` 账号创建。**本轮到此停止，不自动开始任何后续工作包。**

### 22.8 文档变更

- 本文件新增 §22（22.1–22.8）；并在 §21.1、§21.7（`T0-F1` 行）、§21.8、§5.1 的 U5-L3 行、§8.1 的 `RR-02` 行、§12.2 的 `D-RR-24` 行各追加一行指针（不改写原表述）。未新建平行管理文档，未改动其它 `docs/**`。
- 本轮未新增 `verification/evidence/` 目录（见 §22.2）。

```text
EVIDEO_V2_U5_L3_PARALLEL_PREPARATION_COMPLETE_PENDING_OWNER_DECISION
```

---

## 23. RR-31 三个内测账号交付准备（2026-12-24，`EVIDEO-V2-RR31`）

性质：本轮只做**只读调查 + 最小实施方案 + 本文件记录**（主 Agent + 3 个只读 Subagent）。**未创建任何账号/租户/设备**；**未调用任何写入型管理 API**；未生成、读取或输出管理员 Bearer；未读取或打印任何口令、密钥、令牌、`.env`；未修改授权服务源码、数据库结构、部署配置、防火墙、证书存储或环境变量；未停止/重启/触碰 PID 9544、46032；未启动 U5-L4、未构建安装包；未调用真实模型；未执行任何 Git 写操作（无 reset/clean/restore/checkout/rebase/merge/commit/push）。第 0–22 节历史记录不改写；本轮新增内容仅本 §23 与 §8.1 `RR-31` 行的一行指针。

最终状态：

```text
EVIDEO_V2_RR31_PREPARATION_COMPLETE_PENDING_OWNER_DECISION
```

### 23.1 结论（先读）

1. **租户/设备/受限状态的既有实现在本轮只读核对中与负责人决策一致，未发现新的代码阻断。** 一用户一租户、每账号 2 台（服务端强制）、联网定期验证、断网受限只读均成立（见 23.5）。**不新增开发任务。**
2. **`RR-31` 本身仍未关闭**：账号未创建；且「可直接执行的建账号操作步骤/脚本 + 交付记录模板」在仓库内**仍不存在**（U5-L1 文档只有端点说明一句，无命令示例）。这是运营/文档缺口 + 需负责人执行，不是产品缺陷。
3. **面向测试人员的交付文档仍为空**：仓库内不存在任何 V2.0 内测测试人员上手/安装/模型配置/反馈文档；产品内仅有登录框脚注、受限状态提示与新手导览。八项必答内容中 4 项缺失、4 项仅界面兜底（见 23.6）。
4. **本轮没有修改任何产品代码或用户可见文案**。涉及产品行为/账号安全/负责人未决参数的修改（安装器卸载文案、界面「管理员」角色用词、测试人员上手单）**只作建议上报，未擅自改动**（见 23.9）。
5. **三个账号的创建仍待负责人决策 `D-RR-17`**（租户结构、固定到期日、槽位归属、口令交接渠道）与 `D-RR-24`／LAN 参数确认；最小可执行方案见 23.7，本轮不执行。

### 23.2 Git 与工作区保护（2026-12-24 16:44–16:52 实测，开发机）

| 项目 | 实测值 |
| --- | --- |
| 分支 / HEAD | `V1.0.0.0_dev` / `aeab5405adaf485846fe57a980b515734db00d8e` |
| 上游 | `origin/V1.0.0.0_dev`，`[ahead 9]`；本轮未 fetch、未 push |
| `git status --porcelain=v1` | **250** 条（124 ` M` + 126 `??`，未跟踪按目录折叠）；开工快照 SHA-256 `4E85E7AD…D4AC` 存于 `%TEMP%\rr31-baseline-porcelain.txt` |
| worktree / stash | 单 worktree（仅本目录）；`git stash list` 为空 |
| merge / rebase / cherry-pick / bisect | 全部不存在（`MERGE_HEAD`/`REBASE_HEAD`/`CHERRY_PICK_HEAD`/`rebase-merge`/`rebase-apply`/`BISECT_LOG` 均为 False） |
| `index.lock` 等 Git 锁 | 无；`.git\index` mtime 2026-12-18 15:41:45（未被本轮触碰） |
| 并发修改观察 | 三个 Subagent 均为只读；收尾 `git status --porcelain=v1` 与开工快照 `Compare-Object` **0 处差异**；文档改动仅本文件 §23 + `RR-31` 行指针（主 Agent） |
| Git 写操作 | **无**（无 reset/clean/restore/checkout/rebase/merge/commit/push/stash） |

### 23.3 开工时观察到的运行态（只读；本文件 §22 未记录，本轮仅登记，不改动）

| 对象 | 观察 |
| --- | --- |
| PID 9544（受保护，U5-L2 回环实例） | `bun.exe` 启动 2026-12-23 15:34:14，命令行 `…\toonflow\apps\licenseServer\src\index.ts`；仅监听 `127.0.0.1:8092`；`GET /api/license/health` = 200 `{"code":200,"data":{"status":"ok"}}`。**本轮未停止、未重启、未修改、未复用** |
| PID 46032（**本轮开工前已由前序工作启动**，非本轮启动） | `bun.exe` 启动 2026-12-24 16:12:17，同 `index.ts`；监听 **`192.168.2.90:8443`（TLS，LAN 地址）**；`C:\ProgramData\eVideo\LicenseInternalTest\server.pid.json` 记录 `mode=https, tls=true, host=192.168.2.90, port=8443, dataDirectory=C:\ProgramData\eVideo\LicenseInternalTest` |
| 内测数据目录 `C:\ProgramData\eVideo\LicenseInternalTest` | `license.sqlite` mtime 2026-12-24 14:34:26、`-wal` 为 0 字节；同目录 `logs\`；**本轮只列目录与读 PID 文件，未打开/未查询数据库文件** |
| 新增证据目录（晚于 §22 成文时间 15:39） | `verification/evidence/v2-u5-l3-t1c-t2-20261224`（16:15）、`verification/evidence/v2-u5-l3-t2-isolated-windows-client-20261224`（16:40，标题为 ISO Windows 沙箱等效客户端验收，状态 `EVIDEO_V2_U5_L3_T2_ISOLATED_WINDOWS_CLIENT_ACCEPTANCE_COMPLETE_WITH_LIMITATIONS`）。**本文件尚无对应章节；本轮未补写、未改写前序记录** |
| 账号是否已存在（只读证据） | 两份证据的数据库只读检查（`…t2-isolated…/data/db-inspection-after.json`、`…t1c-t2…/logs/28-database-inspection.json`）`licenseTenant/licenseUser/licenseEntitlement/licenseDevice/licenseSession/licenseAccessToken/licenseAuditLog` **全部 0 行**，`licenseSchemaMigration` 1 行 → 内测库为空，**无任何租户、账号或设备**（与本轮“未创建”声明一致） |

### 23.4 Subagent A：账号创建流程（只读源码核对）

**现有实现事实（`toonflow/apps/licenseServer/src`，行号见下）**

- 管理路由挂载 `/api/license/admin`（`app.ts:31`），共 9 个处理器（`routes/admin.ts:12-23,34-82`）：`POST /tenants`、`POST /tenants/disable|enable`、`POST /users`、`POST /users/disable|enable`、`POST /users/extend`、`GET /users/devices?userId=`、`POST /devices/revoke`。**无用户/租户列表 API、无审计查询 API、无删除账号/租户接口、无改口令/重置接口**。
- 鉴权顺序：先来源守卫（`routes/admin.ts:28`，`lib/localClient.ts:109-128` 只看 `request.socket.remoteAddress`）→ 再管理员 Bearer（`routes/admin.ts:29-32`）。非本机来源（含携带有效 Bearer 的 LAN 对端）**一律 404 `NOT_FOUND`**；令牌缺失/错误 **401 `ADMIN_UNAUTHORIZED`**；令牌存于进程环境变量 `EV_LICENSE_ADMIN_TOKEN`（32–512 字符，`config.ts:25`），比较为 SHA-256 后 `timingSafeEqual`。
- `POST /users` 请求体：`tenantId`、`userName`（`accountNameSchema`：trim/NFKC/1–64/禁空白与控制字符，`config.ts:15`）、`password`（`min(8).max(128)`，**无复杂度规则**，`config.ts:16`）、`entitlementExpiresAt`（正整数 **Unix 纪元毫秒绝对时刻**，须 > 当前时间，`routes/admin.ts:43-46`）。
- 口令**由管理员在创建请求中直接指定**；服务**不生成初始口令**；**无首次登录强制改密、无自助改密/重置/找回**。存储 `Bun.password.hash(…, {algorithm:"argon2id"})`（`lib/passwords.ts:5-6`，未显式设置 memory/time 参数）。**创建响应不含 password / passwordHash**（`routes/admin.ts:52` 白名单），审计 detail 也不含（`routes/admin.ts:81`）。
- 失败锁定：账号级，默认 5 次 / 900 s（`config.ts:29-30`）；登录限流按来源默认 120 次 / 600 s（`config.ts:31-32`），内存计数、重启清零。
- 管理员令牌不落盘：生命周期脚本 `Read-AdminToken`（`deploy/internal-test/Manage-InternalTestLicenseServer.ps1:206-222`）优先取 `$env:EV_LICENSE_ADMIN_TOKEN`，否则 `Read-Host -AsSecureString`；仅进程级注入并在 `finally` 清除（`:404-428`）。服务端无 HTTP 访问日志，异常只打印 ≤200 字符 message（`app.ts:48-51`）。已知不便：pwsh 7 未提供环境变量令牌时 `Start` 停在隐藏输入（§22.3）；`Start` 不可用管道捕获（§18.3.9）。
- 可复用性：仓库内**没有**任何可直接对运行中实例执行的建租户/建账号脚本或命令示例；会调 admin 写接口的只有自动化测试/冒烟工具，且各自在临时目录起隔离实例、用内存随机令牌（`verification/licenseService.test.ts:61-63,103-111`、`verification/licenseServiceSmoke.ts:42-56` 等）。

**幂等与失败边界**

| 场景 | 行为 | 依据 |
| --- | --- | --- |
| 同名租户重复创建 | **不幂等**：租户名无唯一约束，返回 200 并产生第二个不同 `id` 的租户 | `services/admin.ts:13-20`、`db/migrate.ts:14-21` |
| 同 `userName` 重复创建（大小写/全半角归一后） | 409 `USER_NAME_TAKEN`（`userNameKey` 全局唯一，**不是**租户内唯一） | `routes/admin.ts:49,72`、`db/migrate.ts:26` |
| 账号 + 授权写入 | 单条 `BEGIN IMMEDIATE` 事务包住两张表，失败回滚 | `routes/admin.ts:67-70` |
| 半成品风险 | 租户建成后账号失败会**留下空租户**；审计写在事务提交之后（非事务，极端情况漏审计）；非唯一错误返回 500 `INTERNAL_ERROR` | `routes/admin.ts:13-20,75`、`app.ts:51` |
| 到期日修改 | 只能**延后**（`/users/extend`，须严格晚于现到期），不能提前 | `routes/admin.ts:105-123` |
| 凭据丢失 | 无口令重置/删除接口 → 只能另建账号或（不在本轮范围）人工改库 | 同上路由清单 |

**缺口**：① `RR-31` 本体——无操作步骤/脚本/交付记录模板；② 无用户/租户列表与审计查询入口（只能读创建响应 + 只读查 `licenseAuditLog`）；③ 无改口令/重置/删除；④ 租户名可重复、空租户残留；⑤ 审计非事务；⑥ 口令无复杂度规则；⑦ 管理凭据轮换需改 env 并重启。

### 23.5 Subagent B：租户与设备绑定核查（只读源码 + 既有测试断言）

| 决策 / 检查项 | 结论 | 主要证据 |
| --- | --- | --- |
| 一用户只属于一个租户 | **符合** | `src/db/schema.ts:14`、`db/migrate.ts:24`：`licenseUser.tenantId` NOT NULL + FK；无多对多表。唯一键是 `userNameKey` 全局唯一（`schema.ts:16`），登录按 `userNameKey` 单查（`services/authorization.ts:129`） |
| 每账号最多 2 台设备（服务端强制） | **符合** | `config.ts:6 maxDevicesPerAccount=2`；DDL `slot IN (1,2)`（`migrate.ts:48`）+ 唯一索引 `(userId,slot)`（`:55`）；登录路径 `authorization.ts:153` → `services/deviceSlots.ts:26-85`，超限 403 `DEVICE_LIMIT_REACHED`；`transaction().immediate()`（`:80`）抗并发，测试 `verification/licenseService.test.ts:473`（6 并发仅 1 成功） |
| 同设备重复激活 | **符合**：复用原设备行，不占新槽（`deviceSlots.ts:31-36`；测试 `:466-469`） | 同上 |
| 设备撤销与重新激活 | **符合**：撤销为软删除（`status=revoked`、`slot=null`、`revokedAt`；`deviceSlots.ts:94`），管理接口 `routes/admin.ts:79-82`；撤销后 verify/refresh 403 `DEVICE_REVOKED`（`authorization.ts:95`），客户端进入受限但不自动登出（`desktop/src/license/licenseController.ts:243-244`）；同一 deviceKey 重新登录恢复原设备并占新槽（测试 `:546-553`） | 同上 |
| 必须联网登录与定期验证 | **符合**：验证间隔为客户端语义（包内 `verifyIntervalSeconds`，模板 300，运行期夹取 30–3600，`desktop/src/license/licenseConfig.ts:52-54,100-103`），定时器周期 = interval/2（`controller.ts:154`）；受保护操作每次在线确认（`licenseGate.ts:49-50`） | 同上 |
| 断网受限与恢复 | **符合**：网络/超时 → `NETWORK_UNAVAILABLE`，5xx → `SERVICE_UNAVAILABLE`；定时器保留，联网后下次 verify 成功自动回 AUTHORIZED（`controller.ts:213-218,231-233,263`；`verification/desktopLicenseAcceptance.test.ts:596`）。**无离线宽限期**（决策未要求） | 同上 |
| 受限 = 只读浏览，不允许修改/生成/渲染/Agent | **符合**：桌面网关 403 `LICENSE_RESTRICTED`（`desktop/src/connection.ts:118-142` → `license/licenseGate.ts:48-58`），只读 = GET/HEAD/OPTIONS + 显式非创作本机动作，其余默认受保护（`licenseOperationPolicy.ts:17-34,58-63`）；Local Server 全局中间件（`server/src/app.ts:113-114`）+ 白名单 `utils/license/policy.ts:18-89`，`/mcp`、`/a2a` 恒受保护，未列路由默认拒；生成/渲染/Agent/工具路径有 `requireServerProtectedOperation` 覆盖，无授信来源 fail-closed | 同上 |
| 不开发账号级本地项目隔离 | **符合**（未见此类实现） | 本轮未发现相关代码 |
| 是否阻断三账号交付 | **无代码阻断**；阻断在运营面（见 23.4 缺口①、管理路由仅本机可达、`D-RR-17` 未定） | 同上 |

**既有测试覆盖**（合成数据 + 系统临时目录 / 回环；**本轮未运行任何测试**，因本机 `bun --version` = 1.3.13 与锁定 1.4.4 不一致且测试会写系统临时目录）：`licenseService.test.ts`、`licenseRestrictedWhitelist.test.ts`、`serverLicensePolicy.test.ts`、`serverLicenseHttpBypass.test.ts`、`serverLicenseInternalBypass.test.ts`、`desktopLicenseGateway.test.ts`、`serverLicenseIntegration.test.ts`、`desktopLicense.test.ts`、`desktopLicenseAcceptance.test.ts`、`licenseInternalTestReadiness.test.ts`、`licenseLifecycleTls.test.ts`。§20.7 记录的 bun 1.4.4 结果为授权 7 文件 61 pass / 0 fail、生命周期 TLS 4 pass、Desktop 39 pass、白名单 3 pass。**真实安装包上的人工项仍 PENDING，不能用这些自动化结果代替。**

**已知限制（已披露，非本轮新增）**：`deviceKey` 为客户端首次 `randomUUID()`（`desktop/src/license/licenseCredentialStore.ts:219`）DPAPI 落盘、服务端明文存、**无硬件指纹**（重装/换 Windows 用户占新槽，§228 区）；每受保护请求多一次 verify 往返；已启动任务不中途取消；设置偏好与部分原生动作受限时放行（D-13）；`pluginServer` 绑定 `0.0.0.0`（D-RR-12 观察项）。

**非阻断观察（仅登记，不新增任务）**：① 上限 2 为硬编码常量 + DDL CHECK，改上限需代码/迁移；② 并发同 deviceKey 登录时 `(userId,deviceKey)` 唯一冲突也被映射为 `DEVICE_LIMIT_REACHED`（`deviceSlots.ts:82`），错误码可能误导；③ 撤销不吊销已发令牌，仅靠下一次 verify 403；④ 登录占位事务与建会话事务分离（`authorization.ts:153` vs `:163`），中间崩溃可残留空槽；⑤ 令牌复用检测只保留一代 `previousRefreshTokenHash`；⑥ 租户禁用无主动通知，下一次验证生效。

### 23.6 Subagent C：测试人员交付文档现状

**结论：仓库内不存在 V2.0 内测测试人员上手/安装/模型配置/反馈文档**（§7、§8.2 的 `RR-12`–`RR-18` 均未实施；§6「无完整帮助中心（D06 已延期）」）。现有文档全部是内部资料：本文件、`docs/eVideoV2U5L1InternalTestLicenseOperations.md`（负责人向）、V1/Alpha 时代人工验收单（`windowsManual015.md`、`windowsCandidateInstall.md` 等）与上游 README。产品内仅两处帮助：新手导览 `apps/web/src/lib/tour/campaigns.ts` 与 `components/studio/guideBook.vue`（4 条创作指南）。

| 必答内容 | 判定 | 用户实际能看到什么 |
| --- | --- | --- |
| 安装与首次登录 | **缺失** | 无文档；仅 `installer.nsi:184,187` 安装/卸载选项文案 |
| 使用负责人分配的账号 | **部分** | `components/license/licenseLoginDialog.vue:13,19,23,30,59`（“账号由管理员创建。登录后需要联网完成授权验证…”）、`settings/panels/license/index.vue:27-33`（登录/重新验证/退出登录/重置本机授权凭据）；**无自助注册、无改密**；无任何文档说明账号从哪里领 |
| 配置 Provider / API Key / 模型 | **部分** | 设置 → 模型面板齐备（`catalogPanel.vue:66,68,70,98`、`providerDrawer.vue:5,44,51,59,105`、`modelEditorDrawer.vue:172`：新增连接、API Key、测试连接、发现模型、手动配置、保存）；**无书面步骤、无支持协议/端点说明** |
| 模型调用费用 | **缺失** | 无「由负责人与测试人员线下沟通、无额度统计」的口径文档（§7 第 15 项） |
| 必须联网登录与定期验证 | **部分** | 仅登录框脚注（`licenseLoginDialog.vue:30`）；模板 `verifyIntervalSeconds: 300`；无频率与失效表现说明 |
| 断网受限的表现与恢复 | **部分** | `components/license/licenseNotice.vue:31-35`：“当前处于受限状态…可以浏览本地作品，暂不能修改项目、生成、渲染或使用 AI 创作” + 重试验证/重新登录；无文档 |
| 项目/素材默认存本机、卸载保留什么 | **缺失** | `installer.nsi:187` 只写“模型配置中心的本地配置和凭据数据始终保留”，**未提授权登录凭据**（`RR-18`）；数据根 `%LOCALAPPDATA%\eVideoV2\data`（`packages/assets/productProfile.ts:60`、`desktop/src/productPaths.ts:55`）未在任何用户文档出现 |
| 提交问题与反馈 | **缺失** | 可达设置面板（外观/账号与授权/画布与素材/模型/关于）检索“帮助/反馈/导出诊断”0 命中；`RR-14` 未实施 |

**开发内部术语残留（只读检索）**

| 位置 | 文案 | 判定 |
| --- | --- | --- |
| `packages/i18n/src/locales/zhCn.json:566,567`、`en.json:446` | 测试模型 / Test model | **仅内部**：只被 `mediaModel` 面板引用，Windows 内测 `localPanels` 不含该面板 → 不可达，**保留** |
| `zhCn.json:2569-2579,489` | 模拟平台/模拟用户/模拟会话过期/模拟授权完成/模拟退出 | **仅内部**：developer 面板不在 `localPanels`、`/studioReview` 不可达（§17.2）→ **保留** |
| `zhCn.json:376-378,5114,5586` | 本机模拟连接/发现失败、本机合成模型模拟回复 | **测试构建专用**（`EVIDEO_ENABLE_SYNTHETIC_TEST_MODELS=1`，`desktop/src/modelCatalogBridge.ts:80-83`）→ **保留** |
| `catalogPanel.vue:71,232`、`zhCn.json:3278,5724`、`en.json:2783,4810`、`klingTestPanel.vue:5,105,338` | 「任务测试」「Kling Video 任务测试」「尚未运行真实测试。」「请输入测试提示词。」 | **用户可见**（设置 → 模型，Kling 连接下有模型时出现按钮）→ 属 `OD-05` 文案观察项，**本轮未改** |
| `catalogPanel.vue:141,193` | 「本机合成（仅测试）」 | 用户可见但仅在目录已存在合成模型时出现；默认目录已不再种入（§17.2）→ **保留** |
| `licenseLoginDialog.vue:30,59`、`settings/panels/license/index.vue:19` | 「管理员」 | 用户可见，但未定义“管理员”是谁；建议改为「内测负责人」（见 23.9） |
| `zhCn.json` 含 `Toonflow` 的 103 个键；`about/index.vue:10-11` | — | 前者均在隐藏/不可达面板；**关于页归属与 MIT 声明按 `D-RR-16` 保留** |
| `home/index.vue:93`、`studioNav.vue:60` 等「案例演示/效果演示」 | — | 可达性**未确认**（旧工作台导航路径），本轮未判定 |

**管理内部信息与秘密**：无面向测试人员的文档，故无误入；管理员 Bearer、部署命令、数据目录、LAN 地址仅在本文件 §19.8/§22.7 等内部资料中，**不得随测试交付物下发**。docs/README 全量正则扫描**未发现真实口令/Token/API Key/私钥**（唯一命中为 `eVideoV2U2LicenseServiceImplementationReport.md:124` 的字段类型说明 `password: string(8..128)`）；`licenseService.internal-test.template.json` 的 `serviceUrl` 为空占位、且模板不入包。

### 23.7 三个账号的最小可执行创建方案（**本轮不执行**）

**A. 必要前置条件（未满足前不进入执行）**

| # | 前置条件 | 现状 |
| --- | --- | --- |
| 1 | 负责人书面定 `D-RR-17`：租户结构（建议单租户 3 账号，或按负责人偏好 3 租户）、**固定到期日**（同一绝对时刻，换算 Unix 毫秒）、每账号 2 槽位归属、口令交接渠道（线下/口令管理器，不入仓库/证据/安装包/聊天记录） | **未定** |
| 2 | 授权服务实例就绪：独立内测数据目录、HTTPS、LAN 地址冻结 | 观察：PID 46032 已监听 `192.168.2.90:8443`，数据目录 `C:\ProgramData\eVideo\LicenseInternalTest`；`D-RR-24`（证书信任方式）仍待负责人定案 |
| 3 | 管理员令牌在手：由负责人在自己的终端现场生成 ≥32 字符随机值，经 `EV_LICENSE_ADMIN_TOKEN` 当前进程环境变量或隐藏输入提供 | 由负责人掌控；**工程不生成、不读取、不记录** |
| 4 | **仅从负责人本机**调用管理路由（回环或本机接口地址）；测试机一律 404 | 既有实现，已核对 |
| 5 | 交付记录模板（脱敏，仓库外或指定交付目录）：记录租户 id/名、账号 userName/userId、到期日、槽位（2）、口令交接时间与渠道（**不写口令值**） | **待工程/负责人补**，本轮不新建模板文件 |

**B. 参数**：租户 `name`（1–128）；3 × `userName`（1–64、无空白/控制字符、全局唯一）；3 × `password`（8–128，建议高熵随机，由负责人自拟并直接交接测试人员）；`entitlementExpiresAt` = 目标到期时刻的 Unix 毫秒（必须 > 当前时间）。

**C. 调用序列（负责人终端，逐条执行并保存脱敏输出）**：① `POST /api/license/admin/tenants {name}` → 记 `data.tenant.id`；② 3 × `POST /api/license/admin/users {tenantId, userName, password, entitlementExpiresAt}` → 逐个记 `data.user.id`、`data.entitlement.expiresAt`；③ 每个 `GET /api/license/admin/users/devices?userId=…` → 期望 `activeCount:0, maxDevices:2`。请求必须带 `Authorization: Bearer <EV_LICENSE_ADMIN_TOKEN>`，且只从负责人本机发出。**建议按「先建租户→立即建 3 账号」一次做完并记录；每次调用前确认上一次结果，避免重复建租户留下空租户。**

**D. 失败处理**：400 `INVALID_REQUEST`（到期时间非未来、口令长度、字段缺失/类型错）；404 `TENANT_NOT_FOUND`（`tenantId` 错）；409 `USER_NAME_TAKEN`（已存在；无查询接口，只能核交付记录或只读查审计）；401 `ADMIN_UNAUTHORIZED`（令牌缺失/错误 → 需重启实例并注入，属负责人决策）；**404 `NOT_FOUND` 有两种含义**（来源非本机被守卫拒绝／路径写错），先确认调用主机；500 时看 `<数据目录>\logs\server-*.stderr.log`，重试前先确认是否已残留租户（租户名无唯一约束，重复调用会多建租户）。

**E. 成功核对（不泄露凭据、不消耗槽位）**：创建响应 200 且 `entitlement.expiresAt` 与提交值一致（响应不含口令/哈希）；`users/devices` 返回 `activeCount:0, maxDevices:2`；负责人在本机只读检查 `licenseAuditLog` 的 `tenant.create`/`user.create` 记录（detail 含 `tenantId`/`userName`/`entitlementExpiresAt`，**不要查看或导出 `licenseUser.passwordHash`**）；把结果写入交付记录。**不要用真实账号做登录冒烟**：`POST /api/license/auth/login` 即占用 1/2 设备槽位；登录与设备激活的真实观察留到 U5-L4 安装包在测试机首次登录（§19.11、§22.7）。

**F. 交付**：口令经负责人选定安全渠道逐一交给测试人员；同一账号最多装 2 台设备；测试人员首登需联网；账号不可自助改密，遗忘/换机由负责人用 `users/extend`、`devices/revoke`、`users/disable` 处理（改口令需另建账号或授权外的运维手段）。

### 23.8 阻断 / 已知限制 / 非阻断（明确区分）

| 类别 | 项 | 说明 |
| --- | --- | --- |
| **真实阻断（交付三账号）** | `RR-31` 操作步骤/脚本 + 交付记录模板缺失 | 无需改产品代码，但负责人目前没有可直接照做的建账号操作材料（23.4 缺口①）；本轮未新增该文件 |
| **真实阻断（交付三账号）** | `D-RR-17` 未定 | 租户结构、固定到期日、槽位归属、口令交接渠道未决定 → 无法执行创建 |
| **真实阻断（测试人员上手，非账号创建）** | 无测试人员交付文档（`RR-12`–`RR-18`、`RR-14` 反馈渠道） | 测试人员拿到账号也无法从交付物知道自己该怎么做；已在 §8 登记，本轮不重写帮助体系 |
| **真实阻断（不属于 RR-31，未变化）** | U5-L4 `internal-test` 安装包未构建；`D-RR-24`/LAN 参数/防火墙处置未定；`RR-05`、`RR-30` 等其它 P0 | 本轮未触碰，仍按 §8 原状态 |
| **已知限制（接受或已披露）** | 无硬件指纹（重装/换用户占槽）；无宽限期；无改密/重置/删除账号接口；到期不可缩短；无用户/租户列表 API；审计非事务；口令无复杂度规则；管理凭据轮换需重启；管理 API 仅负责人本机 | 属既有设计，不因本轮调查新增任务 |
| **非阻断优化** | 并发同 deviceKey 冲突错误码误导；撤销不吊销已发令牌；占位事务与会话事务分离；复用检测只保一代；上限 2 硬编码；租户名可重复；用户可见「任务测试」「管理员」用词；`installer.nsi:187` 未提授权凭据保留；`zhCn.json` 案例演示类文案可达性 | 仅登记建议，**未改** |

### 23.9 文档变更与边界

- **本轮唯一改动文件**：`docs/eVideoV2ReleaseReadinessInventory.md` —— 新增本 §23（23.1–23.10）；并在 §8.1 `RR-31` 行末追加一行指针「（2026-12-24 `EVIDEO-V2-RR31`：只读核查结论与最小实施方案见 §23；账号仍未创建，待负责人决策）」。**未改写任何既有表述**，未改动其它 `docs/**`，未新增 `verification/evidence/` 目录，未改任何 `toonflow/**` 或 `verification/**` 文件。
- **本轮未做但建议（涉及产品行为/账号安全/负责人未决参数，按要求先报告不擅自修改）**：
  1. 测试人员上手单（建议落点 `docs/eVideoV2InternalTestTesterGuide.md`，属 `RR-12`/`RR-13`）：须等负责人确认 `D-RR-24`（证书信任方式）、测试机是否同一局域网、反馈渠道（`RR-14`）、到期日与账号发放渠道后才能写准，本轮不新建以免写入未定事实。
  2. `toonflow/apps/desktop/installer/installer.nsi:187` 卸载/安装文案增补「授权登录凭据也会保留」（`RR-18`、`D-RR-13`，改安装器文案属产品行为，待负责人确认）。
  3. `apps/web/src/components/license/licenseLoginDialog.vue:30,59`、`settings/panels/license/index.vue:19` 的「管理员」→「内测负责人」；`catalogPanel.vue:71,232`「任务测试」措辞（`OD-05` 文案，需负责人择一）。
  4. `RR-31` 可复用操作步骤/交付记录模板（仓库外交付目录或内部文档，不含任何口令/令牌；本轮因属执行准备材料且需先定 `D-RR-17` 参数而未新建）。

### 23.10 下一步最小执行建议（不自动开始）

1. 负责人就 `D-RR-17` 给出四项参数（租户结构 / 固定到期日 / 槽位归属 / 口令交接渠道），并确认 `D-RR-24` 与 LAN/防火墙处置的既有待决项。
2. 工程侧（如负责人批准）补一份**不含秘密**的最小操作材料：一条可照做的建租户→建 3 账号→核对设备查询命令序列 + 一张脱敏交付记录表；不写脚本自动化写管理 API，不新增管理 UI。
3. 负责人按 23.7 在本机执行创建并记录；**不**用真实账号做登录冒烟。
4. 同步定 `RR-14` 反馈渠道后，再产出一页测试人员上手单（23.9 第 1 项）；之后才进入 U5-L4 构建与测试机首登。
5. 以上均以负责人决定为前提；**本轮到此停止，不启动 U5-L4、不创建账号、不开始下一阶段。**

```text
EVIDEO_V2_RR31_PREPARATION_COMPLETE_PENDING_OWNER_DECISION
```
