# 正在进行的工作与待验收事项

更新：2026-12-25（`EVIDEO-V2-PROJECT-BASELINE`）｜当前阶段：**测试人员实际使用与问题收集**

> 本文件只记录**进行中 / 待验收 / 待决策**的事项。已完成的事项看 `PROJECT_STATUS.md` §2 与 `CHANGELOG.md`；未实施的规划看 `docs/roadmap/eVideoRoadmapIndex.md`。
> 2026-12-25 收到首条测试人员反馈 **FB-01**（登录提示「无法连接授权服务」），已登记在 §3，修复见 Task WIP-03。

---

## 1. 当前唯一主线：交付包审阅与发放

### Task WIP-01｜V2.0.0 最终测试安装包的审阅与发放决定

- **任务目标**：负责人审阅 2026-12-25 交付报告并决定是否发放、是否先补验第 6 项。
- **来源及关联规划**：`verification/evidence/v2-final-test-build-20261225/report.md`；`docs/release/eVideoV2ReleaseReadinessInventory.md`。
- **当前状态**：**待负责人审阅**（`EVIDEO_V2_PROJECT_BASELINE_ESTABLISHED_PENDING_OWNER_REVIEW`）。
- **负责人**：项目负责人。
- **Agent 分工**：本轮基线治理已完成 Git 固化、目录与文档治理、清理与索引；不再自动推进。
- **影响范围**：`out/finalTestBuild/run-20261225-105215/`（交付包）、`docs/user/eVideoV2UserGuide.md`、发放渠道。
- **验收标准**：负责人书面确认发放或提出补验要求；发放前完成 §2 的发放前清单。
- **实施结果**：交付包已构建并通过一次性 Windows Sandbox 的安装/启动/登录页/模型页/授权连通/退出验证；未发放、未推送。
- **测试证据**：`verification/evidence/v2-final-test-build-20261225/`（manifest 已封存）。
- **后续事项**：见 §2。

### 发放前待办清单（负责人）

| # | 事项 | 来源 | 状态 |
| --- | --- | --- | --- |
| 1 | 决定是否用 1 个正式账号在干净包内复验"新建项目→保存→重开"（占用 1 个设备槽位） | 交付报告 §10.1 | 待决策 |
| 2 | 补全用户指南 §10 的**反馈渠道**（当前为"由负责人在发放时告知"占位说明，交付前须删除该段提示） | 交付报告 §7、§10.6 | 待补 |
| 3 | 写 V2.0 内测**发行说明**（R6 / `RR-10`） | 发布准备 §4.1 | 未实施 |
| 4 | 指定内测运营责任人（账号管理、模型配置支持、反馈分级、日志收集、备份恢复、更新回滚） | `D-RR-09` | 待决策 |
| 5 | 三个内测账号的口令交接方式与到期日确认 | `D-RR-17` | 待决策 |
| 6 | 决定是否接受 NotSigned、版本号策略（2.0.0 固定 → 2.0.x） | `D-RR-07` | 待决策 |

### Task WIP-02｜目录更名（`toonflow/` → `product/`）后的收尾

- **任务目标**：负责人择机用新路径重启两个内测授权服务实例，并删除磁盘残留的空目录 `toonflow\apps\licenseServer`（及空壳 `toonflow\apps`、`toonflow`）。
- **来源及关联规划**：`EVIDEO-V2-PRODUCT-DIRECTORY-IDENTITY`（2026-12-25）；记录见 `docs/release/eVideoProductDirectoryRenameRecord.md`。
- **当前状态**：**待负责人操作**（目录更名本身已完成：`EVIDEO_V2_PRODUCT_DIRECTORY_IDENTITY_COMPLETE_WITH_LIMITATIONS`）。
- **影响范围**：仅本机两个运行中的内测授权服务实例的进程路径；不改数据目录 `C:\ProgramData\eVideo\LicenseInternalTest`、账号、设备槽位与授权。
- **原因**：PID 9544（127.0.0.1:8092）与 PID 46032（192.168.2.90:8443）以 `toonflow\apps\licenseServer` 为工作目录，本轮未停止（无管理员令牌，且未经批准不得停内测授权服务），因此该目录无法整体改名，只能逐项迁出文件，留下空目录。
- **现状**：两实例仍以已加载代码继续服务（`http://127.0.0.1:8092/api/license/health` → 200）；`Manage-InternalTestLicenseServer.ps1` 的 `Status/Stop` 因进程命令行仍含旧路径而不再匹配它们（fail-safe，不会误杀）。
- **后续事项**：负责人停旧实例 → 用 `product\apps\licenseServer\deploy\internal-test\Manage-InternalTestLicenseServer.ps1` 按原参数重启 → `Remove-Item toonflow` 删除空壳目录。

## 2. 待验收 / 待接受

| 事项 | 状态 | 说明 |
| --- | --- | --- |
| M3 项目内容视图与主画布产品化 | `已实施待接受` | 负责人跳过 M3 真实桌面验收；可补签或书面豁免（`D-RR-06`） |
| M4 品牌、文案与国际化产品化 | `已实施待接受` | 同上 |
| U5-L1 内部测试授权准备 | `已实施待接受` | `D-RR-05` |
| U5-2 工程缺口关闭 | `已实施待接受` | `D-RR-05` |
| R4 整体功能黄金流程（干净 Windows x64，≥3 次） | `未通过 / 未执行完` | R4-05、R4-07 已修复，但 R4 整体仍未按 `OD-02`/`OD-03` 扩围后的口径执行 |

## 3. 测试反馈登记

测试人员开始使用后，每条反馈一行；影响交付包的缺陷另建证据目录。

| 编号 | 日期 | 报告人 | 现象 | 复现条件 | 分级 | 归属（模块） | 状态 | 关联证据/提交 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| FB-01 | 2026-12-25 | 测试人员（账号 `evideo-harbor`，截图） | 登录对话框点「登录」后提示「无法连接授权服务，请检查网络后重试。」 | 测试机未使 `NODE_USE_SYSTEM_CA=1` 生效（或未把内测根证书导入 Windows 受信任根存储）：运行时只信内置根，TLS 握手失败被归为 `network`；授权库无该账号任何登录尝试 | P0（阻断登录） | Desktop 授权客户端 / 证书信任 | 代码已修复 + 回归通过；**当前 10:53 交付包未包含，待负责人批准隔离重建**；对已发包装机仍须按用户指南 §1 做两项准备 | `verification/evidence/v2-license-tls-trust-20261225/`；`CHANGELOG.md` 2026-12-25 修复条目 |

分级建议：`P0` 阻断使用/数据或授权安全 ｜ `P1` 主要功能不可用 ｜ `P2` 体验缺陷 ｜ `P3` 文案/外观。
修 Bug 的最小闭环：复现条件 → 根因 → 修复 → 回归测试 → `CHANGELOG.md` 一行 → 若影响交付包则走负责人批准的隔离重建流程。

### Task WIP-03｜FB-01 修复：授权 HTTPS 证书信任（`EVIDEO-V2-LICENSE-TLS-TRUST`）

- **任务目标**：测试人员登录不再因 Windows 根证书信任配置差异而失败；证书校验失败时给出可执行提示而不是「请检查网络」。
- **来源及关联规划**：测试反馈 FB-01（§3）；`docs/release/eVideoV2ReleaseReadinessInventory.md` §19–§22（`D-RR-24` 证书信任方式）。
- **当前状态**：**代码已修复 + 回归通过，待负责人决定是否批准隔离重建交付包**（`EVIDEO_V2_LICENSE_TLS_TRUST_FIXED_PENDING_PACKAGE_REBUILD`）。
- **负责人**：项目负责人（决定是否重建 2.0.0 测试包并重新发放；确认 `D-RR-24` 信任方式由「环境变量 + 用户根存储」收敛为「应用进程内读系统根存储」）。
- **Agent 分工**：主 Agent 完成只读取证（授权库只读、服务端健康、证书、运行时信任集）→ 最小修复 → 新增回归 → 证据封存 → 文档回写。
- **影响范围**：`product/apps/desktop/src/license/`（`licenseClient.ts`、`licenseController.ts`、`licenseProtocol.ts`、新增 `licenseSystemTrust.ts`）、`verification/desktopLicenseTlsTrust.test.ts`、`docs/user/eVideoV2UserGuide.md` §1/§6。**未改**授权服务、证书、账号、槽位、版本号、当前交付包。
- **验收标准**：`verification/desktopLicenseTlsTrust.test.ts` 3 pass 且既有授权回归全绿；在未设 `NODE_USE_SYSTEM_CA` 的进程里，授权客户端能用 Windows 根存储完成 HTTPS 握手（`data/tls-trust-probe.json`）。
- **实施结果**：授权请求的 `tls.ca` 缺省并入「运行时内置根 + Windows 根证书存储」；TLS 失败归类 `certificate` → `CERTIFICATE_UNTRUSTED`（「无法验证授权服务证书，请确认已在本机安装授权服务根证书后重试。」）；登录失败写脱敏日志。
- **测试证据**：`verification/evidence/v2-license-tls-trust-20261225/`（`report.md`、`data/`、`test-results/`，manifest 已封存）。
- **后续事项**：① 负责人决定是否按 `docs/release/windowsInstallerBeta.md` 隔离重建交付包（重建前须确认 `D-RR-24` 的表述）；② 重建前，已发出的 10:53 包仍须按用户指南 §1 导入根证书 + 设置 `NODE_USE_SYSTEM_CA=1` 并注销重登；③ 若测试机仍未导入根证书，新包会显示 `CERTIFICATE_UNTRUSTED` 提示。

## 4. 已知但**不在本轮处理**的事项

| 事项 | 原因 |
| --- | --- |
| R5 V2→V2 升级与回退 | 被版本号固定断言阻塞，需先定 `D-RR-07` |
| V1 项目兼容/导入 | 待 `D-RR-15` 决策 |
| `transcription` 能力 | 无真实适配器，按"不得虚构能力"不开放 |
| `pluginServer` 网关 `0.0.0.0` 观察项 | `D-RR-12` 暂缓，本版不扩项 |
| V2.1 / V2.2 / V2.3+ 规划 | 未到实施时点，见路线图索引 §6 |
| Verification Skill / Feature Map / Eval | 属建议，未立项，见 `docs/development/eVideoAIEngineeringWorkflow.md` §2 |

## 5. 边界提醒

- 本轮结束后**停止**，不自动开始下一阶段开发。
- 任何修复不得改版本号、不得替换当前交付包、不得动正式授权服务与账号。
- 新证据放新目录并封存，不修改已封存目录。
