# EVIDEO-V2-R3-WINDOWS-SANDBOX-ACCEPTANCE · 环境预检与阻断报告

采集时间：2026-12-21 13:16–13:20（+08:00）｜执行者：Codex｜性质：只读环境检查 + 待批准的启用请求

**最终状态：`EVIDEO_V2_R3_WINDOWS_INSTALLATION_BLOCKED_BY_ENVIRONMENT`**

Windows Sandbox 在本机**未启用**（可选功能 `Containers-DisposableClientVM` = `Disabled`，`WindowsSandbox.exe` 不存在）。启用它必须由管理员修改系统可选功能并**重启宿主机**，属于任务书明确要求「先报告、等待负责人明确批准后再执行」的操作，本轮未执行。因此 Sandbox 未启动，A–E 真实安装验收全部未执行。宿主上未安装/卸载任何 V1/V2，未改注册表，未删任何文件；本轮新增文件仅位于本证据目录。

## 1. Sandbox 环境准备结果

### 1.1 硬件与系统条件（满足）

| 项 | 实际 | 判定 |
|---|---|---|
| OS | Windows 11 专业版 10.0.26200 x64（Build 26200，Image 26200.9974） | 支持 Windows Sandbox |
| 机器 | Dell Inspiron 3910（物理机，BIOS 1.39.1），i5-12400 6 核，32 GB 内存 | 满足（≥4 GB、≥2 核） |
| 虚拟化 | `HypervisorPresent=True`，`hypervisorlaunchtype=Auto`，`Microsoft-Hyper-V-All=Enabled`，`VirtualMachinePlatform=Enabled`，VBS 运行中（`VirtualizationBasedSecurityStatus=2`） | VT-x 已开启且正在使用 |
| 会话权限 | `CCTVNULL\love_`，`IsAdministrator=True`（已提权） | 具备执行启用命令的权限，但**未授权使用** |
| 磁盘 | C: 剩 17.5 GB / E: 剩 422.1 GB，总内存 32 GB | 余量偏紧（Sandbox 基础镜像需数 GB），非主因 |

说明：Win32_Processor 的 `VirtualizationFirmwareEnabled=False` / `VMMonitorModeExtensions=False` / `SLAT=False` 是 Hyper-V 已接管后的正常假象，与 `HypervisorPresent=True` 并不矛盾；真正的结论以 Hyper-V/VBS 已在运行为准。

### 1.2 Windows Sandbox 功能状态（不满足 → 阻断）

| 检查 | 结果 |
|---|---|
| `Get-WindowsOptionalFeature -Online -FeatureName Containers-DisposableClientVM` | `State=Disabled`，`RestartRequired=Possible` |
| `dism /online /get-featureinfo` | 名称 `Containers-DisposableClientVM`（Windows 沙盒），状态 已禁用，需要重新启动：Possible |
| `C:\Windows\System32\WindowsSandbox.exe` / `WindowsSandboxClient.exe` | 均不存在 |
| `%LOCALAPPDATA%\Microsoft\WindowsSandbox` | 不存在（从未运行过） |
| 宿主 `*.wsb`（%USERPROFILE%、C:\ProgramData，3 层） | 无 |
| WinSxS 中的 Sandbox 客户端组件目录 | 存在（`amd64_…disposableclientvm…` 3 个版本 + zh-cn 资源，每个 5 个文件，合计约 0.4 MB 级），但未服务到 System32；**完整沙盒基础镜像负载是否已本地暂存未证实** |
| 相关功能 | `Containers=Disabled`、`HypervisorPlatform=Disabled`（非必需）；Hyper-V 已启用 |
| 待重启标记 | CBS `RebootPending` 与 WU `RebootRequired` 两个注册表键目前均存在；上次启动 2026-11-30 |

**结论**：当前无法启动 Windows Sandbox；静态条件（版本/硬件/虚拟化）满足，唯一缺口是该可选功能未启用且未重启。

### 1.3 如需启用：所需系统操作、权限与重启（等待批准，本轮未执行）

1. 管理员权限：当前 Codex 会话已是提权进程，可直接执行，无需再次输入凭据。
2. 系统操作（二选一，等价）：
   - `Enable-WindowsOptionalFeature -Online -FeatureName Containers-DisposableClientVM -All -NoRestart`
   - `dism /online /enable-feature /featurename:Containers-DisposableClientVM /all /norestart`
3. 重启：**需要**。该功能属「需要重新启动：Possible」且为基于虚拟化的沙盒宿主组件，实际必须重启宿主机才能生效（`-NoRestart` 只会把状态挂为挂起）。重启会中断本机所有会话中的开发工作（Chrome/企业微信/Xshell/VS Code 等）。
4. 可能的联网：客户端二进制在 WinSxS 已有组件目录，但完整负载（基础镜像）是否本地暂存未证实；若 DISM 需要取负载，会经 Windows Update 出网。若要求严格离线，需负责人提供离线源（`/Source` + `/LimitAccess`）或另行批准一次出网。
5. 影响与退路：启用只增加一个可选功能并写系统组件；如需回退可 `Disable-WindowsOptionalFeature -Online -FeatureName Containers-DisposableClientVM -Remove`（同样需重启）。重启不改变宿主已有 eVideo V1 安装与 `%LOCALAPPDATA%\eVideo\data`。
6. 启用并重启后，宿主机上的 Windows Sandbox 每次运行都是全新的一次性虚拟机；安装/卸载只发生在 Sandbox 内，不会写入宿主 V1 或真实用户数据。

### 1.4 其他孤立环境（均不可用/超范围）

- 宿主已有一个 Hyper-V 虚拟机 `eVideoA2Offline-20261208`（State=Off，Gen2，4 vCPU/8 GB，位于 `out\modelCatalogA2\20261208-a2-0-163958-a4ed22e1\vm\…`，无检查点）。它属于早前 A2 工作产物，AGENTS 规则禁止引入 A2、且本轮只批准 Windows Sandbox；未启动、未改动。
- 未在 E:\、D:\、常用软件/下载目录发现 Windows ISO/VHDX 候选；`Get-VM` 之外无现成干净验收 VM。
- 仓库内 `verification` 的 `prepare-desktop/start-desktop` 是「开发机上的隔离数据目录桌面沙箱」，不是 Windows Sandbox，不能替代真实安装验收。

### 1.5 本轮的准备工作（未执行）

- `sandbox-prep/eVideo-R3-Sandbox.wsb`（**草稿，从未启动**）：仅映射 V1/V2 安装包所在的两个 artifacts 目录（ReadOnly）、一个空白专用输出目录 `sandbox-out`（ReadWrite → `C:\EVOutput`）；不映射 `%LOCALAPPDATA%`、用户配置、既有 eVideo 安装目录；`Networking=Disable`；无 LogonCommand（待批准后连同 Sandbox 内 runner 脚本一起补上）。
- `sandbox-out/` 仅含占位 README，无任何验收输出。
- `data/capability-assessment.json`：工具能力评估。

## 2. 宿主机保护情况

- 未在宿主机运行任何安装器/卸载器/应用进程；未写注册表；未删除或移动任何文件；未重启；未改 Windows 功能；未做任何 git 写操作（HEAD 仍为 `aeab5405adaf485846fe57a980b515734db00d8e`，分支 `V1.0.0.0_dev`）。
- 新增写入**仅**为本目录 `verification/evidence/v2-r3-windows-sandbox-acceptance-20261221/` 下的脱敏证据与草稿。
- 只读基线 `data/host-protection-before.json`：宿主 V1 安装仍在（`…\local.evideo.desktop\stable\eVideo.ini` 123 B sha256 `0607ab78…c93b87`、`UninstallNSIS.exe` 59,953 B sha256 `a86078b1…442cbc2`、`startupLauncher.exe` 15,872 B sha256 `3f8ff431…8e86e093`）；HKCU 卸载键 `local.evideo.desktop.stable`（eVideo 1.0.0）与 `local.toonflow.desktop.stable`（Toonflow 2.0.12）存在；`local.evideo.desktop.v2` 键不存在；`%LOCALAPPDATA%\eVideo\data` 4 个文件（仅名称/大小/时间，未读内容）；`%LOCALAPPDATA%\eVideoV2\data`、`…\local.evideo.desktop.v2` 不存在；无 eVideo 相关进程（仅系统服务 vmcompute）。
- 收尾复核 `data/host-protection-after.json`：与基线逐项一致（见第 9 节）。

## 3. 安装包摘要复核结果（通过，只读）

| | V1 | V2 |
|---|---|---|
| 路径 | `toonflow\build\desktop\artifacts\eVideo-Setup-1.0.0-Offline.exe` | `toonflow\build\desktop\products\v2\artifacts\eVideo-V2-Setup-2.0.0-Offline.exe` |
| 字节数 | 445,587,379 | 445,595,278 |
| SHA-256 | `6e1409960cb313bbd0dfcc4370cbff5fdb277423f5bfd7bf7f3425fca1e844da` | `1a358cf173cb092da1fabd914b683bc7c5a11d7dedbaeda74664019b58d54c56` |
| 与 R3 报告一致 | 是（大小+哈希） | 是（大小+哈希） |

两包均存在，大小与 SHA-256 与 `v2-r3-windows-installation-20261221/report.md` 完全一致。未在宿主执行。`data/preflight-installers.json`。

## 4. 真实验收项目结果（全部未执行 —— 环境阻断）

| 项目 | 结果 | 原因 |
|---|---|---|
| A V1/V2 同机安装、安装目录、卸载注册项、快捷方式、归属清单、无相互覆盖 | **未执行** | Windows Sandbox 未启用（Disabled），无法启动隔离环境 |
| B 同时启动、运行时身份、不同 Profile 并存、分别关闭重启 | **未执行** | 同上 |
| C `%LOCALAPPDATA%\eVideo\data`、`%LOCALAPPDATA%\eVideoV2\data`、安装内 Server 数据、runtime cache、Model Catalog/资料/Server 数据真实路径 | **未执行**（未做任何运行时路径探测；宿主上只读看到 `%LOCALAPPDATA%\eVideo\data` 存在旧数据、`%LOCALAPPDATA%\eVideoV2\data` 不存在，这**不是** Sandbox 内结果，不能作为证据） | 同上 |
| D 项目并发保护（Sandbox 内新建测试项目副本，V1 占用 → V2 得到占用结果 → 关闭后可重开） | **未执行** | 同上 |
| E 双向卸载（卸 V2 → V1 仍可用 → 重装 V2 → 卸 V1 → V2 仍可用及完整性） | **未执行** | 同上 |

未执行项合计：A、B、C、D、E 全部。失败项：无。**本报告不构成任何真实安装验收结论；未将静态检查或开发机构建结果当作安装通过。**

## 5. Codex 工具能力边界

- 文件/命令能力：有（宿主机 PowerShell，已提权）。可创建 `.wsb`、可在批准后启用功能、可读取 Sandbox 写回宿主输出目录的证据、可做 manifest 封存与复核。
- 桌面控制能力：CUA（`cua.getState`）本轮可列举宿主机原生窗口（Chrome、VS Code、explorer、Typora、企业微信等）并具备截图/点击/键入 API；但清单中**没有** Windows Sandbox 程序或窗口（未安装）。启用并启动后，Sandbox 客户端窗口预计会出现在宿主桌面上，但 CUA 能否对其截图、读取可访问性树、把键盘/鼠标送入 Sandbox 桌面属于**未验证**，不得预先假定。
- 可行性较高的路径：批准后使用 `.wsb` 的 `<LogonCommand>` 在 Sandbox 登录时自动运行 PowerShell runner（输入来自只读映射的安装包，结果写回映射输出目录），覆盖 A/C/D/E 的脚本化取证；B 的 GUI 启动与截图仍需 CUA 或 runner 内的窗口级取证辅助。

## 6. 证据目录与 manifest 完整性

- 目录：`verification/evidence/v2-r3-windows-sandbox-acceptance-20261221/`
- 内容：`report.md`；`data/preflight-sandbox-environment.json`、`data/preflight-installers.json`、`data/host-protection-before.json`、`data/host-protection-after.json`、`data/host-protection-compare.json`、`data/capability-assessment.json`；`logs/01…04*.txt`；`sandbox-prep/eVideo-R3-Sandbox.wsb`；`sandbox-out/README.txt`；`evidence-manifest.json`（由 `evideoVerify seal` 用官方 bun@1.4.4 生成，`verify-manifest` 复核 13/13 一致、缺失 0、篡改 0、多余 0）。
- 上一轮 `v2-r3-windows-installation-20261221/` 未改动。

## 7. 未执行项目及原因（汇总）

- Sandbox 配置文件仅草稿生成，从未启动；Windows Sandbox 功能、Sandbox 启动、桌面操作、Sandbox 内安装/启动/卸载、沙箱内取证、清单封存后的内层 manifest —— 全部因功能 Disabled 未执行。
- 启用 Windows Sandbox（需要管理员 + 重启）与任何出网取负载：未获批准。
- 未使用既有 A2 虚拟机、未创建新的 Hyper-V VM、未在宿主安装或卸载 V1/V2。

## 8. 请负责人决策的事项

1. 是否批准在本机执行 `Enable-WindowsOptionalFeature -Online -FeatureName Containers-DisposableClientVM -All` 并**重启宿主机**（重启前请保存各窗口工作）？
2. 若启用过程需要 Windows Update 取负载，是否批准这一次出网；或提供离线源路径？
3. 重启后是否允许 Codex 重新启动本会话继续第二阶段（生成正式 `.wsb` + Sandbox 内 runner）并执行 A–E？建议选在无人使用该机的时段，因为重启会中断当前所有会话。

在获得明确批准前，本状态保持 `EVIDEO_V2_R3_WINDOWS_INSTALLATION_BLOCKED_BY_ENVIRONMENT`，本轮到此停止。
