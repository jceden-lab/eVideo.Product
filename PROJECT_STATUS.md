# eVideo 项目状态

> 更新时间：2026-12-25（`EVIDEO-V2-PROJECT-BASELINE` 基线固化；同日 `EVIDEO-V2-PRODUCT-DIRECTORY-IDENTITY` 产品工程目录更名 `toonflow/` → `product/`）｜维护人：项目负责人（AI 只做记录与回写，不代替决策）
>
> 本文件回答三个问题：**现在是什么版本、已经有什么、还差什么。** 所有条目都带状态标签，不要把"已规划"读成"已有能力"。

状态标签：`已完成`（实施＋验收通过）｜`已接受`（负责人书面接受，可能带已知限制）｜`已实施待接受`（做了，未签收）｜`正在实施`｜`已规划未实施`｜`暂缓`｜`待负责人决策`。

## 1. 版本与基线

| 项 | 值 |
| --- | --- |
| 当前产品版本 | **2.0.0**（FileVersion `2.0.0.0`，ProductVersion `2.0.0`，ProductName `eVideo V2`） |
| 当前开发阶段 | 测试人员实际使用与问题收集（Bug 修复、稳定性、局部 UI/UX、版本维护）；不再处于集中建设阶段 |
| 当前测试交付版本 | `V2.0.0 Internal Test Build`（`distributionLabel`，只存在于 `build.json`，不出现在用户界面） |
| 安装标识 / 数据根 | `local.evideo.desktop.v2` / `%LOCALAPPDATA%\eVideoV2`（冻结，不随版本变更） |
| 授权环境 | `licenseEnvironment = internal-test`；授权服务 `https://192.168.2.90:8443`；三个内测账号，一账号一租户、每账号最多 2 台设备 |
| Git 分支 | `V1.0.0.0_dev`（不改名、不 push；远端 `origin` 为 GitHub，本轮未推送） |
| Git 基线标签 | 本地 annotated tag **`v2.0.0-test-baseline`**（指向本轮最后一个提交，即含全部交付源码与治理文档的提交；只创建本地 tag，未 push） |
| 交付源码提交 | **`192379d`** `feat(v2): 固化 V2.0.0 测试交付基线…`（Commit 1：产品实现源码、`verification/` 测试与证据）；该提交当时目录名为 `toonflow/`，2026-12-25 更名为 `product/`，源码内容未改 |
| 文档治理提交 | **`b7463d3`** `docs(baseline): 建立项目文档体系与统一入口…`（Commit 2：docs 分区 + 根入口文档） |
| 工程配置提交 | **`5af0984`** `chore(repo): 明确 .gitignore 的基线保留策略…`（Commit 3） |
| 基线回填提交 | Commit 4（本文件所在提交，回填上述哈希与 tag 说明）；`git log --oneline -5` 可见全部 |
| 目录更名提交 | `refactor(project): rename toonflow workspace to product`（2026-12-25，`EVIDEO-V2-PRODUCT-DIRECTORY-IDENTITY`，本文件所在提交）；详见 [目录更名迁移记录](docs/release/eVideoProductDirectoryRenameRecord.md) |
| 上游基线 | Toonflow-app（MIT），`product/package.json` 包名与 `bun.lock` 保持上游；工具链锁定 Bun 1.4.4 |

### 1.1 当前交付安装包

| 项 | 值 |
| --- | --- |
| 路径 | `out/finalTestBuild/run-20261225-105215/artifacts/v2/eVideo-V2-Setup-2.0.0-Offline.exe` |
| 大小 | 445,653,046 字节 |
| SHA-256 | `cd95b8e3b14fa25031012ccd79f46bedad3a4e98e36101dbc85b9ebed8c4d4c8` |
| 签名 | NotSigned（未配置签名指纹） |
| 构建时间 | 2026-12-25 10:53–11:02（+08:00），开发机隔离副本构建，退出码 0 |
| 交付报告 | `verification/evidence/v2-final-test-build-20261225/report.md` |
| 上一版（R4 包，未改动） | `out/u5l4FinalBuild/run-20261224-165922/artifacts/v2/eVideo-V2-Setup-2.0.0-Offline.exe`，445,668,301 字节，SHA-256 `fff93b7cb708c5a00ece4fd425986b575e7cdcf2f3a165091be1f84fd22d35b6` |
| 状态 | 已构建并完成一次性 Windows Sandbox 验证，**尚未发放**；等待负责人审阅与发放决定 |

## 2. 已完成的能力

### 2.1 已完成并验收

| 能力 | 状态 | 证据/说明 |
| --- | --- | --- |
| 统一创作工程与项目模型（project.json、Creative Plan v2 数据契约） | `已完成` | `verification/evidence/phase2-e2e-20261217`、`v2-m1-*` 等 |
| 剪辑能力 C1 调查 → C2 实施 → C3 实施与验收（EditPlan、renderJob、FFmpeg 固定编译器） | `已完成` | `docs/architecture/eVideoV2EditingArchitecture.md`、`editing-c2/c3-20261217` |
| 项目迁移 M0（运行历史恢复最小修复） | `已完成` | `verification/evidence/m0-migration-fix-20261218` |
| M1 真实 LLM 创作 Agent | `已完成` | 负责人验收 2026-12-23，`v2-m1-real-llm-creative-agent-20261223` |
| M2 创作计划卡产品化 | `已完成` | 负责人验收 2026-12-23，`v2-m2-plan-card-productization-20261223` |
| M5 首次进入、成片状态、恢复 UX、交互式新手导览 | `已接受`（带已知限制） | 负责人正式验收 2026-12-24，`v2-m5-*`、`docs/archive/v2/eVideoV2M5OwnerAcceptanceRecord.md` |
| U1 用户体系架构调查 → U2 中央授权服务 → U3 Desktop 登录与授权接入 → U4 Local Server 全面授权保护 | `已完成` | `v2-u2-*`、`v2-u3-*`、`v2-u4-*` |
| U5 部署准备：L1 内部测试授权运营、L2 本地桌面验收、L3 部署准备、L3A 授权服务内置 HTTPS | `已完成` | `v2-u5-*` |
| R2 受控模型安全定向修复（服务端拦截、默认本机合成模型收口） | `已完成` | `v2-r2-controlled-model-safety-20261218` |
| R3 数据路径修复、R3A 产品身份 | `已完成` | `v2-r3-*`、`v2-r3a-product-identity-20261218` |
| RR-14 真实模型能力收口 + HappyWan 接入；RR14-B 模型配置页 UI 收口；RR-30/32/33 发布前产品收口 | `已完成` | `v2-rr14-*`、`v2-rr30-32-33-pre-release-closure-20261224` |
| R4-05 断网恢复修复（硬截止、`connection: close`、`online` 恢复触发、单飞合并） | `已完成` | `verification/evidence/v2-r4-fix-20261225` |
| R4-07 项目创建 / 保存 / 正常退出 / 重启重开（隔离开发构建 + 合成账号） | `已完成` | 同上 |
| 测试反馈 FB-01：登录「无法连接授权服务」→ 授权 HTTPS 信任集并入 Windows 根证书存储 + 证书失败归类 `CERTIFICATE_UNTRUSTED` | `已实施待接受`（当前交付包未包含，待负责人批准隔离重建） | `verification/evidence/v2-license-tls-trust-20261225/`；`CHANGELOG.md` 2026-12-25 修复条目 |
| 用户可见文案最终收口（去"内测版"口径、默认资料去测试身份） | `已完成` | `verification/evidence/v2-final-test-build-20261225/report.md` §3 |
| V2.0.0 最终测试安装包构建 + 包内独立复核 + 一次性 Windows Sandbox 安装/启动/登录/模型页/授权连通/退出验证 | `已完成`（带限制） | `verification/evidence/v2-final-test-build-20261225` |

### 2.2 已实施，待负责人接受或补签

| 事项 | 状态 | 说明 |
| --- | --- | --- |
| M3 项目内容视图与主画布产品化 | `已实施待接受` | 报告已交付，负责人跳过 M3 真实桌面验收（见 `docs/archive/v2/eVideoV2M3ProjectContentWorkspaceReport.md`） |
| M4 品牌、文案与国际化产品化 | `已实施待接受` | 同上（`docs/archive/v2/eVideoV2ProductMaturityM4Report.md`） |
| U5-L1 内部测试授权准备 / U5-2 工程缺口关闭 | `已实施待接受` | 见 `docs/release/eVideoV2ReleaseReadinessInventory.md` §12.2 `D-RR-05` |

## 3. 已知限制（当前交付包）

来源：`verification/evidence/v2-final-test-build-20261225/report.md` §10。

1. **干净包内"新建项目、保存、重新打开"未验证**：本轮未使用正式账号（仅浏览态），该项上次在隔离开发构建 + 合成账号下通过（R4-07）。若要在干净包内复验，需负责人批准使用 1 个正式账号（占用 1 个设备槽位）。
2. **Windows Sandbox 镜像 WebView2 注册表陈旧**：未修改镜像上安装器 WebView2 检查会失败（与 R4 相同），在一次性访客内对齐注册表后通过。属镜像缺陷而非包缺陷；测试机需已正确安装/注册 WebView2 Runtime。
3. 验证环境是开发机上的 Windows Sandbox，**不是独立干净物理机**。
4. 除英文外其余 21 份语言字典保留改名前的旧键（不再被引用）；新键在非中/英语言按既有策略回退英文。
5. `distributionLabel` 仍为 `V2.0.0 Internal Test Build`（仅 `build.json`，不出现在界面）。
6. **反馈渠道未定**：用户指南 §10 改为"由负责人在发放安装包时一并告知"，需负责人补全。
7. `zhCn.json` / `messageSources.json` 未用 `extract` 全量重抽，存量陈旧键保持原样（非本轮引入）。
8. 安装目录内既有辅助文件 `闪退请双击我兼容运行.bat` 未在本轮评估范围内。
9. 包未签名（NotSigned）；版本号策略仍是"V2 固定 2.0.0"，`OD-04` 要求的 V2→V2 升级/回退尚无可用版本（见 `D-RR-07`）。
10. 真实能力覆盖有限：chat / vision 有 `openai-completions`、`openai-responses`、`anthropic-messages` 三协议真实适配器；image / video 真实适配器仅 `kling-video`（与 HappyWan 视频）；`transcription` 无适配器。

## 4. 正在处理的事项

见 [docs/work-in-progress/eVideoV2PostDeliveryWork.md](docs/work-in-progress/eVideoV2PostDeliveryWork.md)。

| 事项 | 状态 |
| --- | --- |
| 交付包审阅与发放决定（是否补验第 6 项、是否使用正式账号） | `待负责人决策` |
| 反馈渠道与内测运营责任人（`D-RR-09`） | `待负责人决策` |
| 测试人员反馈收集与 Bug 分级（本阶段主线） | `正在实施`（2026-12-25 首条反馈 FB-01：登录提示「无法连接授权服务」→ 已修复待负责人批准重建交付包，见 `docs/work-in-progress/eVideoV2PostDeliveryWork.md` §3） |

## 5. 后续已批准规划（已规划未实施）

| 规划 | 状态 | 入口 |
| --- | --- | --- |
| V2.1 Professional Skill Workbench、垂直领域模板与创作工作流深化 | `已规划未实施` | `docs/product/eVideoV2ProductStrategyAndRoadmap.md` §18.4 |
| V2.2 Web/Server 商业化、企业组织与协作能力 | `已规划未实施` | 同上 §18.5 |
| V2.3+ 移动端、多实例、Worker、规模化部署 | `已规划未实施` | 同上 §18.6 |
| 下一阶段功能设计清单 01–15（模板、分镜、版本对照、机位、剪辑预演…） | `已规划未实施`（仅设计稿，未排期） | `docs/roadmap/futureFeatureBacklog.md` |
| UI 迭代评估项 | `已规划未实施` | `docs/roadmap/uiIterationPlan.md` |
| 模型目录 A2 执行计划 | `已规划未实施`（本分支明确不引入 A2 代码） | `docs/roadmap/modelCatalogA2ExecutionPlan.md` |
| V1 项目兼容/导入（`D-RR-15`） | `待负责人决策` | `docs/release/eVideoV2ReleaseReadinessInventory.md` §12.2 |
| 授权服务 `pluginServer` 网关 `0.0.0.0` 观察项（`D-RR-12`） | `暂缓`（本版不扩项，需在安全/发行说明披露） | 同上 |
| 未完成的发布准备缺口（`RR-*` 清单中未关闭项） | `待负责人决策` | 同上 §8、§12.2 |

完整计划索引（含历史计划的实施/验收状态）：[docs/roadmap/eVideoRoadmapIndex.md](docs/roadmap/eVideoRoadmapIndex.md)。

## 6. 暂缓 / 待负责人决策

以下均取自 `docs/release/eVideoV2ReleaseReadinessInventory.md` §12.2（资源、参数、签署类，非方向性争议）：

| 编号 | 事项 | 状态 |
| --- | --- | --- |
| `D-RR-04` | U5-L3 实际部署参数与执行批准（LAN IP、网段、Profile、端口、证书、防火墙） | `待负责人决策`（U5-L3A 已实施后部分收敛） |
| `D-RR-05` | U5-L1/U5-2 接受、U5-L2 人工验收安排 | `待负责人决策` |
| `D-RR-06` | M3、M4 的正式接受/吸收/书面豁免；隐藏字典 PMB-16 清理口径 | `待负责人决策` |
| `D-RR-07` | 最终包版本/签名/发布目录；**V2→V2 版本号策略**；是否接受 NotSigned | `待负责人决策` |
| `D-RR-08` | 干净 Windows x64 验收资源（Sandbox / 全新 VM / 物理机） | `待负责人决策` |
| `D-RR-09` | 内测运营责任人：账号管理、模型配置支持、反馈分级、日志收集、备份恢复、更新回滚 | `待负责人决策` |
| `D-RR-10` | R4/R5/R6 与 U5 是否同一发放门禁；U5-L5 时点 | `待负责人决策` |
| `D-RR-12` | `pluginServer` 网关 `0.0.0.0` 观察项：披露或整改 | `暂缓` |
| `D-RR-13` | 卸载/发行说明中"授权登录凭据保留"的用户告知 | `待负责人决策` |
| `D-RR-14` | 真实能力开放清单最终签字 | `待负责人决策` |
| `D-RR-15` | V1 项目兼容/导入承诺范围 | `待负责人决策` |
| `D-RR-16` | 开源品牌遗留清理与 MIT 归属保留的边界 | `待负责人决策` |
| `D-RR-17` | 三个内测账号的租户结构、到期日、设备槽位与口令交接 | `待负责人决策` |
| `D-RR-18`–`D-RR-24` | U5-L3 部署新增待决事项（部分已由 U5-L3A 实施收敛） | `待负责人决策` / 部分关闭 |

`OD-01`–`OD-05`（账号与授权、模型配置与费用、真实模型与媒体能力、安装升级回退、测试占位清理）已由负责人关闭，不再重复讨论；详见 `docs/release/eVideoV2ReleaseReadinessInventory.md` §0 与 §12.1。

## 7. 重要保护约束（任何后续工作都不得违反）

1. 不 push、不商业分发、不执行真实计费；未获单独批准不得调用真实模型做非授权验证。
2. 不改正式授权服务、账号、密码、设备槽位与授权期限；不读取/复制账号交付文档。
3. 不修改当前产品版本号，不重建或替换当前交付安装包；如需新包必须由负责人批准并走 `windowsInstallerBeta.md` 的隔离构建流程。
4. 不清理 `verification/evidence/` 原始证据；不删除 `out/finalTestBuild/run-20261225-105215/`。
5. 不提交密码、API Key、Bearer、CA 私钥、授权数据库、用户项目与个人数据；只用隔离数据目录、回环服务、合成输入。
6. 不引入 A2 代码、动态 Provider/插件、共享、上游更新或真实模型默认配置。
7. 旧 Alpha 文件（根目录 `apps/`、`services/`、`tests/`、`scripts/`、`dist/`、`output/`、`artifacts/`）不属于本版构建，不修改；旧 Alpha 维护走 `codex/local-alpha-a`。
8. 禁止 `git reset --hard`、`git clean -fd`、`git restore .`、未经授权的 checkout、rebase、merge。

## 8. 状态汇总

```text
EVIDEO_V2_PROJECT_BASELINE_ESTABLISHED_PENDING_OWNER_REVIEW
```

- 本轮完成：Git 固化（4 个提交 + 本地 tag）、仓库与文档结构治理、历史构建产物清理、README / PROJECT_STATUS / CHANGELOG / CONTRIBUTING、路线图索引与进行中清单、AI 协作规范与适用性评估。
- 本轮未做：任何产品功能与行为变更、版本号变更、安装包重建、正式授权服务与账号操作、push。
- 下一步由负责人审阅后决定（不自动开始下一阶段开发）。

### 8.1 目录更名（2026-12-25 稍后，`EVIDEO-V2-PRODUCT-DIRECTORY-IDENTITY`）

```text
EVIDEO_V2_PRODUCT_DIRECTORY_IDENTITY_COMPLETE_WITH_LIMITATIONS
```

- 完成：产品工程目录 `toonflow/` → `product/`（2,670 个受跟踪文件全部识别为重命名，内容哈希逐一相同），同步更新 `.gitignore` / `.gitattributes`、`verification/` 44 个测试/工具与 2 份说明、根入口文档、当前有效的 docs、`product/AGENTS.md` 与授权服务运维脚本路径；新增 [迁移记录](docs/release/eVideoProductDirectoryRenameRecord.md)。
- 保留：`@toonflow/*` 包名、`TOONFLOW_*` 环境变量、`x-toonflow-*` 请求头、`toonflowCanvas` 等项目/画布格式字段、浏览器存储键、`toonflow://` 协议、`toonflow-mcp` 与上游版权/许可声明——本轮未改任何用户数据格式、安装身份或授权协议。
- 限制：两个正在运行的内测授权服务实例（PID 9544 / 46032）以 `toonflow\apps\licenseServer` 为工作目录，未停止也未重启（无管理员令牌，且未经批准不得停内测授权服务），因此磁盘上残留空目录 `toonflow\apps\licenseServer`（Git 不跟踪空目录）；两实例仍从旧路径的已加载代码继续服务，需负责人择机用新路径重启；`docs/archive/` 与 `verification/evidence/` 的历史路径引用保持原样。
- 未做：未改产品功能、版本号、用户数据格式、安装包与正式授权服务配置；未 push；未修改 `v2.0.0-test-baseline` tag。
