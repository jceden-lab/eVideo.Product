# EVIDEO-V2-R3-WINDOWS-INSTALLATION-ACCEPTANCE · 环境阻断报告

采集时间：2026-12-21（本机 +08:00）｜执行者：Codex｜性质：只读预检 + 环境阻断

**最终状态：`EVIDEO_V2_R3_WINDOWS_INSTALLATION_BLOCKED_BY_ENVIRONMENT`**

本轮在预检阶段确认当前宿主不是独立、可恢复的 Windows x64 验收环境，且无法安全控制既有用户数据与既有 V1 安装。按任务第二节：**未启动任何安装器或卸载器，未修改注册表，未删除或改动任何安装目录、用户数据或其他用户数据，未做任何清理**。以下 A–E 真实项目均未执行。

## 1. 验收环境与隔离条件（不满足）

| 项 | 实际 | 判定 |
|---|---|---|
| OS | Windows 11 专业版 10.0.26200，x64（64 位） | 架构满足 |
| 机器 | Dell Inspiron 3910，物理开发机（非独立验收 VM），32 GB 内存 | 不满足「独立、可恢复」 |
| 用户 | `CCTVNULL\love_`，管理员，单一交互式开发配置，`%LOCALAPPDATA%` / HKCU / 开始菜单 / 桌面（`E:\Desktop`）与日常开发共享 | 不满足 |
| 快照/回滚 | 无 VM 快照；系统还原仅 1 个「Windows 更新」自动还原点（seq 425），VSS 上限 4.40 GB | 不可恢复 |
| 磁盘 | C: 剩 18.4 GB；E: 剩 422.6 GB | 余量偏紧（非主因） |
| 既有产品 | 已有真实 **eVideo 1.0.0 安装**、真实 V1 用户数据、上游 Toonflow 2.0.12 安装、18 个历史验收沙箱（5.88 GB） | 不满足 |
| V2 | 安装目录/卸载键/快捷方式/数据根均不存在 | 仅 V2 目标干净 |
| 运行中产品进程 | 匹配 eVideo/toonflow/startupLauncher/UninstallNSIS 的进程 0 个 | — |

**阻断性冲突（详见 `data/conflict-analysis.json`）**

- **C1 — V1 安装会就地覆盖既有真实安装。** 新 V1 包身份为 `eVideo` / `local.evideo.desktop` / `1.0.0`，`installer.nsi` 默认 `InstallDir=$LOCALAPPDATA\local.evideo.desktop\stable`，卸载键 `HKCU\...\Uninstall\local.evideo.desktop.stable`。该目录与键在本机**已被既有真实 eVideo 1.0.0 占用**：`AppData\Local\local.evideo.desktop\stable`（2026-12-10 安装，整棵 `local.evideo.desktop` 约 1.05 GB / 9514 文件，含 `eVideo.ini identifier=local.evideo.desktop`、`app\bin\app.log`、`data\settings.json` 23,607 B、WebView2 状态、`UninstallNSIS.exe`）；卸载键 DisplayName `eVideo` 1.0.0、InstallLocation 同路径。`installer.nsi` 见到已存在的 `app\` + 匹配的 `eVideo.ini` 会**继续安装**：先 `RMDir /r` 旧 `app\Resources\app\{nodes,tools,skills,providers}` 再覆盖解压，并重写 ini、快捷方式与卸载键。既有安装是较早构建（`startupLauncher.exe`/`modelCatalogAcl.exe`/`runtimeDownloader.exe`/`updateHelper.exe` 的 SHA-256 与 R3 新构建均不同）。
- **C2 — V1 卸载不可逆地移除既有安装。** V1 卸载器删除 `$INSTDIR\app`、`self-extraction`、`UninstallNSIS.exe`、`eVideo.ini`、快捷方式、HKCU 卸载键；勾选「同时删除用户数据」还会删 `$INSTDIR\data`（settings.json + WebView2 状态）。它删的不是本轮创建的安装。
- **C3 — V1 用户数据根已存在真实数据。** `%LOCALAPPDATA%\eVideo\data` 已存在：`manual-test-profile.json`（321 B）、`localModelCatalog\{modelCatalog.sqlite(8192), modelCatalog.sqlite-wal(16512), modelCatalog.sqlite-shm(32768)}`。新 V1 与既有安装身份、数据根完全相同；真实启动会打开真实配置/凭据，不能视为合成输入，也无法判定数据由本轮还是历史写入。
- **C4 — 共享开发宿主。** 上游 Toonflow 2.0.12（`E:\SoftWare\stable`，卸载键 `local.toonflow.desktop.stable`）及大量开发遗留共存。

因此即便仅单独安装 V2 目标干净，也无法完成要求的同时启动、V1 数据隔离对照与 V1/V2 卸载隔离，且会在未获隔离授权的开发机上留下安装态；本轮整体不启动安装器。

## 2. 开工前检查（已完成，全部只读）

### 2.1 Git

- 仓库 `E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product`，分支 `V1.0.0.0_dev`，HEAD `aeab5405adaf485846fe57a980b515734db00d8e`，upstream `origin/V1.0.0.0_dev`（`2549730aa5704a565e5834943efbfcd301287cc7`），**ahead 9 / behind 0**，upstream 是 HEAD 祖先。
- staged **0**；unstaged（已跟踪）**47**；untracked **55**（含 R3 证据与未跟踪新源文件）；`git stash` 空；`git status --porcelain` 102 条。与 R3 实施收尾状态一致（R3 报告 dirty 59 = 47+ 新建源文件的构建期计数口径不同，未改动）。
- 本轮未执行 add/commit/reset/clean/restore/checkout/rebase/merge/push 或任何写操作；`data/git-state.json`。

### 2.2 R3 实施证据目录 `verification/evidence/v2-r3-minimal-isolation-20261221/`

- 28 个文件；`verify-manifest` **ok=true**；独立 PowerShell 复核 28/28 SHA-256 与字节数一致、缺失 0、篡改 0、多余 0。`evidence-manifest.json` SHA-256 `603d90d14a75261ee764a9973dbd662dd9dac5b9e0155494857a1699fe81dbde`（`logs/r3-evidence-*.txt`）。
- `data/test-summary.json` 自身记录：`尚未在干净机执行安装/卸载`；`limitations` 明示未执行真实安装/双版本/卸载，本轮正是要补这一段真实证据。
- 提示：其 `data/ps1-inspect-paths.json` 中名为 `v1Data` 的值是**安装目录内** `...\local.evideo.desktop\stable\data`（`serverDataDirectory`），不是任务书要求的受保护根 `%LOCALAPPDATA%\eVideo\data`（`productPaths.ts` 的 `protectedUserDataRoot`，由 `userDataDirectoryName` 派生）。两者是不同字段；真实运行到底从哪个根读取 Model Catalog/资料/凭据，只能靠真机验收确认，本轮未执行，列为未验项。

### 2.3 安装包与 SHA-256（已核对，与回执一致）

| | V1 | V2 |
|---|---|---|
| 仓库路径 | `toonflow/build/desktop/artifacts/` | `toonflow/build/desktop/products/v2/artifacts/` |
| 文件名 | `eVideo-Setup-1.0.0-Offline.exe` | `eVideo-V2-Setup-2.0.0-Offline.exe` |
| 字节数 | 445,587,379 | 445,595,278 |
| SHA-256 | `6e1409960cb313bbd0dfcc4370cbff5fdb277423f5bfd7bf7f3425fca1e844da` | `1a358cf173cb092da1fabd914b683bc7c5a11d7dedbaeda74664019b58d54c56` |
| 与 build-receipt 一致 | 是（大小+哈希） | 是（大小+哈希） |
| PE ProductName / ProductVersion | `eVideo` / `1.0.0` | `eVideo V2` / `2.0.0` |
| FileDescription | `eVideo 安装程序` | `eVideo V2 安装程序` |
| 回执 identifier / productName / version | `local.evideo.desktop` / `eVideo` / `1.0.0` | `local.evideo.desktop.v2` / `eVideo V2` / `2.0.0` |
| 身份核对（任务书 1.4） | 通过 | 通过 |
| Authenticode | NotSigned | NotSigned（内测离线包现状；未作为失败项） |

回执同源：`receipts/v{1,2}-build-receipt.json`（bun 1.4.4、electrobun 2.0.5、NSIS v3.13、commit aeab5405、dirty=true）。详见 `data/preflight-installers.json`。

## 3. 真实验收项目结果

| 项目 | 结果 | 说明 |
|---|---|---|
| A 安装 V1 | **未执行（环境阻断）** | 会覆盖既有真实 V1 安装（C1） |
| A 安装 V2 | **未执行（环境阻断）** | V2 目标本身干净，但同轮门禁不满足，不单独执行 |
| A 同时存在 / 目录 / 卸载项 / 快捷方式 / 归属清单 / 无相互覆盖 | **未执行** | 依赖安装 |
| B 同时启动、运行时身份、单实例互不阻塞、分别关闭重启 | **未执行** | 依赖 A |
| C `%LOCALAPPDATA%\eVideo\data`、`%LOCALAPPDATA%\eVideoV2\data`、Model Catalog/资料/凭据边界、V2 不读不迁移 V1 | **未执行** | 仅只读确认：前者已存在真实数据（未读内容），后者不存在 |
| D 项目并发保护（测试副本，V1 占用 → V2 明确占用结果 → 关闭后可打开 → 无残留锁） | **未执行** | 依赖 A/B；未使用任何正式用户项目 |
| E 卸载 V2 → V1 仍可启动；卸载 V1 → 不影响 V2 | **未执行** | 依赖 A；且卸载 V1 会不可逆移除既有安装（C2） |

失败项：无（未执行任何可能产生失败结果的动作）。
未执行项：上述 A–E 全部真实安装/启动/数据隔离/并发/卸载项目。

## 4. 本轮实际动作（全部只读）

- Git 状态读取；R3 证据目录 `verify-manifest` 与独立哈希复核。
- 两个安装包 `Get-FileHash`、PE 版本资源读取、`Get-AuthenticodeSignature`（未执行文件）。
- 注册表卸载项读取（HKCU）、目录存在性/元数据/大小读取、快捷方式目标读取、进程枚举、磁盘与还原点查询。
- 对既有用户数据文件仅记录名称/大小/时间/SHA-256，**未读取或输出任何凭据、模型配置或用户资料内容**；未启动任何 eVideo / 安装器 / 卸载器进程。
- 只在本证据目录写入报告与 JSON 并提供封存清单。

收尾复核（`data/post-check-readonly.json`）：既有安装与数据的关键文件哈希、既有卸载键、git HEAD 与本轮开始时一致。

## 5. 证据目录与完整性

- 目录：`verification/evidence/v2-r3-windows-installation-20261221/`
- `data/git-state.json`、`data/preflight-installers.json`、`data/preflight-environment.json`、`data/preflight-existing-state.json`、`data/conflict-analysis.json`、`data/post-check-readonly.json`
- `logs/r3-evidence-verify-manifest.txt`、`logs/r3-evidence-independent-check.txt`
- `report.md`、`evidence-manifest.json`（由 `evideoVerify seal` 生成，`verify-manifest` 复核）

## 6. 解除阻断的建议（等待负责人决定，本轮不执行）

提供以下任一：①带快照的全新 Windows x64 虚拟机/物理干净机（无任何 eVideo 安装或 `%LOCALAPPDATA%\eVideo*` 数据、无既有卸载键，可用快照回滚）；②在本机用第二个一次性 Windows 用户或 Windows Sandbox 做隔离的显式授权与配合方式；③明确授权备份并重置本机既有 eVideo 安装/数据（属于负责人操作，不作为本轮默认）。解除后需重跑 A–E，并按真实结果更新最终状态。