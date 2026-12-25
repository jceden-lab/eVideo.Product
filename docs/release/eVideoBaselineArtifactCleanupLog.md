# 基线治理 · 历史构建产物清理记录（2026-12-25）

> **目录更名说明（2026-12-25 稍后）**：本记录执行时产品实现目录仍叫 `toonflow/`；同日更名 `product/` 后，文中 `toonflow/...` 路径对应现在的 `product/...`（见[迁移记录](eVideoProductDirectoryRenameRecord.md)）。清理事实与数字保持当时口径，未改写。

任务：`EVIDEO-V2-PROJECT-BASELINE`｜执行环境：开发机｜执行人：主 Agent（负责人授权本轮清理）
范围：仅 `out/` 下**可重新生成、无唯一证据、不被当前构建流程引用、不被其他工作树使用**的临时产物。

- 清理前：`out/` 1,396,150 文件 / 70,442.8 MB
- 清理后：`out/` 324,856 文件 / 24,586.0 MB
- 删除：9 个目录，1,071,294 文件，磁盘可用空间增加 **44.54 GB**（`Get-PSDrive E` 前后差）
- 未触碰：`toonflow/`、`verification/`、Git 跟踪文件、`out/finalTestBuild/`、正式授权服务与账号

> 说明：`out/` 全目录被 `.gitignore` 忽略，本次清理不影响 Git 历史；被删目录均为构建/运行时可再生的中间产物。

## 1. 删除清单（逐目录判定）

| # | 路径 | 大小 | 文件数 | 生成时间 | 用途 | 可否重新生成 | 唯一证据 | 被当前工程引用 | 删除理由 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `out/setupOfflineBuild/`（2 个 run：`20261211-163722`、`20261211-172104`） | 16,156.6 MB | 320,756 | 2026-12-11 | V1.0.0 离线安装包的隔离构建副本（每份含 `workspace/toonflow` 全量副本 + node_modules） | 可（robocopy 副本 + `packageWindows` 重新构建） | 否（结论与哈希在 `docs/archive/v1/v1.0.0SetupPackageBuildReport.md` 与 `out/windowsBeta/` 的安装包） | 否 | 两份 7.8 GB 级源码副本重复，构建结论已归档 |
| 2 | `out/runs/`（18 个运行目录） | 9,125.5 MB | 31,182 | 2026-11-24 → 12-01 | 旧 Alpha `scripts/test.ps1` 的开发机验收运行产物（run.json、observations、storage-fixture、ContractChecks.exe 等） | 可（重跑旧 Alpha 测试即可；旧 Alpha 维护在 `codex/local-alpha-a`） | 否（无 evidence-manifest；正式证据在 `verification/evidence/` 与 `docs/evidence/`） | 否（无文档引用 `out/runs`） | 旧 Alpha 临时运行产物，不属于 V2 构建 |
| 3 | `out/d1DesktopBuild/`（`20261211-D1-ecc03f79`、`-full`） | 5,111.1 MB | 288,347 | 2026-12-11 | V1.0.0 D1 桌面构建的源码副本（含 `.hutch` 工具链与 node_modules） | 可 | 否（报告在 `docs/archive/v1/v1.0.0D1DesktopBuildReport.md`） | 否 | 纯源码/依赖副本，产物安装包在 `out/windowsBeta/` |
| 4 | `out/toonflowAlphaTools/` | 3,511.4 MB | 136,279 | 2026-11-25 | Alpha 期工具缓存：`.hutch` 工具链、npm 缓存、NSIS 3.11、hostSmoke 运行记录 | 可（工具链可重新下载/解包） | 否（早期 Alpha 冒烟记录文本已归档在 docs） | 否（`docs/architecture/TOONFLOW_WINDOWS_BASELINE.md` 提到该目录作为历史工具来源） | 依赖与工具缓存 |
| 5 | `out/windowsRuntimePrep/` | 1,975.1 MB | 178 | 2026-11-26 | 新机运行环境准备试验：WebView2 安装器副本、bun.exe 副本、ffmpeg 副本、profile 试验目录 | 可 | 否（结论在 `docs/archive/alpha/windowsEnvironmentAudit.md`） | 否 | 环境试验临时副本 |
| 6 | `out/releaseInspection/` | 1,555.8 MB | 5,367 | 2026-12-10 | V1.0.0 发布包检查的暂存目录（payload 解包、隔离 AppData 副本、stableAppSource） | 可 | 否（结论在 `docs/release/` 与 `docs/archive/v1/`） | 否（无文档引用） | 发布检查暂存 |
| 7 | `out/u5-2MechanismBuild/` | 3,130.1 MB | 143,128 | 2026-12-23 | U5-2 机制验证构建（`isolated` 测试地址、NotSigned、未安装、**明确不可交付**） | 可（同参数重建） | 否（哈希与判定已记入 `docs/release/eVideoV2ReleaseReadinessInventory.md` §4.3） | 否（非当前交付包） | 机制验证用的源码副本，非交付物 |
| 8 | `out/u5l4FinalBuild/run-20261224-165922/workspace/`（**仅 workspace 子目录**） | 3,154.7 MB | 143,212 | 2026-12-24 | R4 构建的隔离源码副本（交付报告中记为"上轮事故副本"，未再复用） | 可 | 否 | 否 | 交付报告明确指出未复用；`artifacts/`、`verify/`、`README.md`、构建日志**全部保留** |
| 9 | `out/r3DataPathFixBuild/` | 2,136.7 MB | 2,845 | 2026-12-21 | R3 数据路径修复构建的隔离源码副本 | 可 | 否 | 否 | 构建副本；R3 安装包与 build.json 在 `out/r3DataPathFixArtifacts/` 保留 |

合计（清理前实测）：45,857.0 MB / 1,071,294 文件。

## 2. 保留清单（未删除）

| 路径 | 大小（清理前） | 保留理由 |
| --- | --- | --- |
| `out/finalTestBuild/run-20261225-105215/` | 7,691.3 MB | **当前交付包**与交付证据（artifacts / logs / verify / workspace 全保留，workspace 是交付报告 §4 的隔离副本，保留以便复核） |
| `out/finalTestBuild/run-20261225-102419/` | 同上（含在上一行合计） | 交付报告 §4 明确"保留作过程证据，不得发放"；**整目录保留** |
| `out/u5l4FinalBuild/run-20261224-165922/`（除 workspace） | 425.1 MB | 上一版 R4 交付包（445,668,301 B，SHA-256 `fff93b7c…d35b6`）与 verify 记录，交付报告引用 |
| `out/r3DataPathFixArtifacts/` | 849.9 MB | R3 验收的 V1/V2 安装包与 build.json（历史交付物，哈希在发布准备文档中引用） |
| `out/windowsBeta/` | 5,366.2 MB | V0.1.7–V1.0.0 历史安装包与审计副本，被 `docs/archive/` 多份报告引用 |
| `out/windowsAlpha/`、`out/rc013/`、`out/manual015/`、`out/manual016*/`、`out/manual017-focusfix-20261203/` | 3,384.6 MB | Alpha 期安装包、人工验证候选与记录 |
| `out/cameraDeskDelivery/`、`shotDeskDelivery/`、`shotDeskDesign/`、`cameraDeskDesign/`、`episodeHandoff/`、`shotOwnership/`、`productFlowAudit/`、`uiDesignReview/`、`reviewFlow/`、`reviewFlowC/`、`studioCandidate/`、`modelCatalogA2/`、`manualSamples/` | 7,166.4 MB | 各工作台交付记录与设计走查产物（被 `docs/archive/alpha/` 引用） |

## 3. 无法确定用途而保留的内容

- `toonflow/build/`（5,194 MB）、`toonflow/node_modules/`（1,240 MB）、`toonflow/.hutch/`（492 MB）、`toonflow/out/`、`toonflow/output/`：产品目录内的构建与依赖缓存，**当前构建流程仍在使用**，且已被 `toonflow/.gitignore` 忽略，保留不动。
- 根目录旧 Alpha 的 `dist/`、`output/`、`artifacts/`、`.playwright-cli/`：属于旧 Alpha 范围，按 AGENTS.md 不修改，保留。
- `out/manual016*`、`out/manual017-*`、`out/modelCatalogA2`、`out/uiDesignReview` 等小型目录用途明确但证据价值未逐份核对，保留。

## 4. 清理后的路径引用影响（诚实记录）

以下文档提到被删除目录的历史路径，**属于历史记录，不因此失效**，但读者应知道磁盘上已无该路径：

| 文档 | 提到的已删路径 |
| --- | --- |
| `docs/archive/v1/v1.0.0SetupPackageBuildReport.md` | `out/setupOfflineBuild/…`、`out/d1DesktopBuild/…` |
| `docs/archive/v1/v1.0.0D1DesktopBuildReport.md`、`v1.0.0D2NewMachineAcceptanceGuide.md`、`v1.0.0SetupPackageReadinessAudit.md` | `out/d1DesktopBuild/…` |
| `docs/archive/v1/eVideoDocumentationGovernanceAudit.md`、`docs/product/eVideoV2ProductStrategyAndRoadmap.md` | `out/d1DesktopBuild/…`（作为当时现状举例） |
| `docs/architecture/TOONFLOW_WINDOWS_BASELINE.md`、`docs/archive/alpha/windowsBuildRecoveryAndKlingPreflight.md` | `out/toonflowAlphaTools/…` |
| `docs/archive/alpha/windowsEnvironmentAudit.md`、`windowsManual015.md` | `out/windowsRuntimePrep/…` |
| `docs/release/eVideoV2ReleaseReadinessInventory.md` §4.3、`docs/roadmap/eVideoV2ImplementationPlan.md`、`docs/archive/v2/eVideoV2U5DeploymentReadinessReport.md` | `out/u5-2MechanismBuild/…`（U5-2 机制包，**非交付物**，哈希与判定已记录在案，可按同参数重建） |
| `docs/archive/v2/eVideoV2U5DeploymentReadinessReport.md` | `out/r3DataPathFixBuild/…` |

**没有**任何 `verification/evidence/` 下的 manifest 依赖上述被删目录（manifest 只覆盖各自证据目录内的文件）；清理后已用 `verify-manifest` 复核关键证据目录，`ok=true`。

## 5. 复核

| 项 | 结果 |
| --- | --- |
| 当前交付包存在且哈希一致 | 445,653,046 B，`cd95b8e3b14fa25031012ccd79f46bedad3a4e98e36101dbc85b9ebed8c4d4c8` ✅ |
| 上一版 R4 包存在且哈希一致 | 445,668,301 B，`fff93b7cb708c5a00ece4fd425986b575e7cdcf2f3a165091be1f84fd22d35b6` ✅ |
| R3 制品 | `out/r3DataPathFixArtifacts/20261221-154000/` 4 个文件完整 ✅ |
| 证据 manifest（抽查 4 个关键目录） | `v2-final-test-build-20261225` 148/148、`v2-r4-fix-20261225` 40/40、`v2-r4-clean-windows-20261224` 160/160、`v2-m5-product-maturity-20261223` 22/22，均 `ok=true` ✅ |
| 删除前 reparse point 检查 | `out/` 内 24,760 个 reparse point 全部指向 `out/` 内部，无越界链接 ✅ |
| 被删目录是否被 Git 跟踪 | 否（`out/` 全部被忽略），清理后 `git status` 无变化 ✅ |
