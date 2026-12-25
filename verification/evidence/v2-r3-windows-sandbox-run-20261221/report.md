# EVIDEO-V2-R3-WINDOWS-SANDBOX-ACCEPTANCE · Windows Sandbox 真实验收报告

执行日期：2026-12-21（+08:00）｜执行者：Codex｜环境：宿主机 Windows 11 专业版 + Windows Sandbox（全新一次性 VM）

**最终状态：`EVIDEO_V2_R3_WINDOWS_INSTALLATION_FAILED`**

验收在获负责人批准的 Windows Sandbox 内**真实执行**：两个离线安装包在干净 Sandbox 内完成安装、同时启动、身份核验、重启、数据落点取证、项目并发互斥与双向卸载。**A（同机安装）、B（同时启动/身份/重启）、D（项目并发保护）、E（双向卸载）通过**；无数据丢失、无跨版本覆盖、无身份错配。**C（数据隔离）发现一项实质性偏离，验收不通过**：V1 实际运行时并未使用声明的受保护数据根 `%LOCALAPPDATA%\eVideo\data`（该目录在 Sandbox 内自始至终不存在），其用户资料（`user-profile.json`）与 Model Catalog（`modelCatalog.sqlite`）实际落入 `%LOCALAPPDATA%\local.evideo.desktop\data`（与 V1 的 settings 及 Server 运行数据同一目录）。V2 的受保护根 `%LOCALAPPDATA%\eVideoV2\data` 命中预期。详见 §5。

## 1. 授权、宿主机变更与 Sandbox 环境准备

### 1.1 负责人批准事项（上一轮三项决策）

1. 启用 Windows Sandbox 功能（`Containers-DisposableClientVM`）并重启宿主机；
2. 如启用过程需要，允许 Windows Update 取负载；
3. 重启后继续第二阶段（正式 `.wsb` + Sandbox 内 runner）并执行 A–E。

### 1.2 本轮对宿主机做的唯一变更（均已批准）

- `Enable-WindowsOptionalFeature -Online -FeatureName Containers-DisposableClientVM -All -NoRestart`：约 28 秒成功，`RestartNeeded=True`（日志 `logs/01-enable-pre-state.txt`、`logs/02-enable-result.txt`）。
- 宿主机重启一次：`shutdown /r /t 2 /f`，重启前 `LastBoot` 2026-11-30 15:19，重启后 2026-12-21 13:31:52。
- 重启后：`Containers-DisposableClientVM=Enabled`，`WindowsSandbox.exe` / `WindowsSandboxClient.exe` 已安装。
- 除此之外宿主机未安装/卸载 V1/V2，未改 HKCU 卸载键，未删除/迁移用户数据（见 §2）。宿主机 V1 安装与数据全程只读。

### 1.3 正式 Sandbox 配置（`sandbox/eVideo-R3-Acceptance.wsb`，已实际启动）

- `Networking=Disable`（Sandbox 完全离网；安装器为离线包，应用仅回环）。
- `VGpu=Disable`、`AudioInput/VideoInput/ClipboardRedirection=Disable`、`MemoryInMB=8192`。
- 映射：V1 安装包 artifacts 目录 → `C:\EVInput\v1`（只读）；V2 artifacts 目录 → `C:\EVInput\v2`（只读）；验收脚本 → `C:\EVInput\scripts`（只读）；专用空输出目录 → `C:\EVOutput`（读写）；控制目录 → `C:\EVControl`（读写，供作业调度）。
- 未映射 `%LOCALAPPDATA%`、用户配置、宿主机既有 eVideo 安装/数据目录。

### 1.4 Sandbox 内环境（真实验收 VM）

- 用户：`adee8ce1-758c-4\wdagutilityaccount`（管理员）；计算机名 `ADEE8CE1-758C-4`。
- OS：**Windows 11 企业版 10.0.26100 x64**（Sandbox 基础镜像，全新默认环境）。
- 安装前干净基线：`logs/05-attempt2-stalled/00-environment.json`（同配置、同镜像的全新 Sandbox 探针，先于任何安装运行）记录 V1/V2 安装目录、`%LOCALAPPDATA%\eVideo\data`、`%LOCALAPPDATA%\eVideoV2\data`、两个卸载键均不存在；最终 VM 的安装前基线见 `sandbox/out/10-A1-v1-install.json` 的 `preInstallSnapshot`（上述各项 exists 均为 false）。
- 首次启动 Sandbox 需从 Windows Update 下载/装配基础镜像（约 6 分钟），后续启动约 20 秒。
- 工具链：Sandbox 内由 `.wsb <LogonCommand>` 启动常驻 PowerShell agent-loop；宿主机把各阶段作业放入映射控制目录取回结果；结构化证据写入 `C:\EVOutput` 即宿主机 `sandbox/out/`。

### 1.5 Codex 工具能力边界（实测）

- 文件/命令/作业调度、回环 HTTP、进程/注册表/文件系统取证、manifest 封存：全部可用。
- CUA：能列举到新的 Windows Sandbox 远程窗口（进程 `WindowsSandboxRemoteSession/Server`），但 `getAXState()` 返回 *Accessibility state unavailable*，截图只能得到宿主机屏幕（Sandbox 窗口被遮挡时仅见其桌面边角）。因此本轮**未**在 Sandbox 内做人工点击/视觉 UI 断言；所有结论来自真实安装版进程、其真实 loopback 服务响应与文件系统/注册表实测。

## 2. 宿主机保护情况

- 开工前基线：`verification/evidence/v2-r3-windows-sandbox-acceptance-20261221/data/host-protection-before.json`（上一轮只读预检封存）。
- 收尾复核：`data/host-protection-after-run.json`；规范化比较 `data/host-protection-compare.json` → **allIdentical=true**：
  - 宿主机既有 V1（`…\local.evideo.desktop\stable`）`eVideo.ini` / `UninstallNSIS.exe` / `startupLauncher.exe` 路径、字节数、SHA-256、mtime 完全未变；
  - HKCU 卸载键 `local.evideo.desktop.stable`（eVideo 1.0.0）与 `local.toonflow.desktop.stable`（Toonflow 2.0.12）未变；`local.evideo.desktop.v2.stable` 仍不存在；
  - 宿主机 `%LOCALAPPDATA%\eVideo\data` 4 个文件（名称/大小/时间）未变；宿主机 `%LOCALAPPDATA%\eVideoV2\data` 与 `…\local.evideo.desktop.v2` 仍不存在；
  - 宿主机无 eVideo/安装器/卸载器/Sandbox 残留进程；Git HEAD `aeab5405`、分支 `V1.0.0.0_dev` 未变；无 git 写操作。
- 说明：上一轮基线里 V2 缺省键探针写的是 `…\local.evideo.desktop.v2`（少了 `.stable`）；本轮按安装器真实键名 `…\local.evideo.desktop.v2.stable` 查询，两者均不存在，属基线探针命名小误，不影响结论。
- 本轮新增写入仅在 `verification/evidence/v2-r3-windows-sandbox-run-20261221/`（另 `logs/` 下归档了多次尝试日志）。Sandbox VM 结束后其一次性虚拟磁盘随 VM 丢弃，未写入宿主机 eVideo 任何目录。

## 3. 安装包摘要复核（通过，只读）

在宿主机与 Sandbox 内分别计算，两者一致：

| | V1 | V2 |
|---|---|---|
| 文件名 | `eVideo-Setup-1.0.0-Offline.exe` | `eVideo-V2-Setup-2.0.0-Offline.exe` |
| 字节数 | 445,587,379 | 445,595,278 |
| SHA-256 | `6e1409960cb313bbd0dfcc4370cbff5fdb277423f5bfd7bf7f3425fca1e844da` | `1a358cf173cb092da1fabd914b683bc7c5a11d7dedbaeda74664019b58d54c56` |
| 与 R3 报告一致 | 是 | 是 |

## 4. 真实验收结果（Sandbox 内）

### A. V1/V2 同机安装 — **通过**

证据：`sandbox/out/10-A1-v1-install.json`、`11-A2-v2-install.json`。

| 项 | V1 | V2 |
|---|---|---|
| 静默安装命令 | `eVideo-Setup-1.0.0-Offline.exe /S` | `eVideo-V2-Setup-2.0.0-Offline.exe /S` |
| 结果 | exit 0，110.1 s，无超时，无 `%TEMP%\eVideoInstall.log` | exit 0，117.9 s，无超时 |
| 安装目录 | `%LOCALAPPDATA%\local.evideo.desktop\stable` | `%LOCALAPPDATA%\local.evideo.desktop.v2\stable` |
| 安装文件数 / 字节（装完时） | 1744 / 421,534,417 | 1744 / 421,533,899 |
| 归属清单 | `eVideo.ini`：identifier=`local.evideo.desktop`，installDirectory=`…\local.evideo.desktop\stable` | `eVideoV2.ini`：identifier=`local.evideo.desktop.v2`，installDirectory=`…\local.evideo.desktop.v2\stable` |
| 卸载注册项（HKCU） | `…\Uninstall\local.evideo.desktop.stable`：DisplayName=`eVideo`，DisplayVersion=`1.0.0`，Publisher=深圳市伊登软件有限公司，InstallLocation/UninstallString/QuietUninstallString/DisplayIcon 完整 | `…\Uninstall\local.evideo.desktop.v2.stable`：DisplayName=`eVideo V2`，DisplayVersion=`2.0.0`，其余同上 |
| 桌面快捷方式 | `Desktop\eVideo.lnk` 2698 B，内含 `startupLauncher.exe` 与安装标识 | `Desktop\eVideo V2.lnk` 存在，内含 `startupLauncher.exe` 与安装标识 |
| 开始菜单快捷方式 | `Programs\eVideo.lnk` 2706 B，同上 | `Programs\eVideo V2.lnk` 存在，同上 |
| 关键文件 SHA-256（节选） | `startupLauncher.exe` `03fb5e96…`；`UninstallNSIS.exe` `08e5834b…`；`eVideo.ini` `8d220196…` | `startupLauncher.exe` `1e167921…`（与 V1 不同）；`eVideoV2.ini`、`UninstallNSIS.exe` 等独立哈希见 JSON |

**无相互覆盖**：V2 安装后重新快照 V1，`manifestTextSame`、`keyFilesSame`（6 个关键文件 SHA-256 全同）、`uninstallKeySame`、`shortcutsSame`、`installFileCountSame`（1744）、`installTotalBytesSame`（421,534,417）全部 **true**；两版安装目录与卸载键彼此不同。`C:\EVOutput\11-A2-v2-install.json`。

### B. 同时启动、运行时身份、分别关闭/重启 — **通过**

证据：`sandbox/out/20-B1-both-running.json`、`21-B2-restart-sequence.json`。

- **真实启动链路**：`…\stable\app\Resources\app\startupLauncher.exe` → `…\stable\app\bin\launcher.exe` → `…\stable\app\bin\bun.exe "…\stable\app\bin\..\Resources\main.js"`。V1/V2 各 3 个进程共存（例：V1 pid 1264/7236/7632，V2 pid 1920/2736/6184）。
- **运行时身份（真实进程的本地回环 HTTP `GET /api/product/identity`，HTTP 200）**：
  - V1：`profileId=v1, productName=eVideo, installIdentifier=local.evideo.desktop, channel=stable, version=1.0.0, versionMajor=1`，监听 `127.0.0.1:61007`（pid 7632）。
  - V2：`profileId=v2, productName=eVideo V2, installIdentifier=local.evideo.desktop.v2, channel=stable, version=2.0.0, versionMajor=2`，监听 `127.0.0.1:57503`（pid 6184）。
  - 两服务端口不同、各在自己的安装目录进程内；无身份错配。
- **不同 Profile 同时运行**：就绪耗时 V1 10.1 s / V2 16.4 s；同一时刻双方 identity 均 200，`bothIdentityOk=true`，`differentPorts=true`。
- **分别关闭和重新启动（`21-B2`）**：
  1. 结束 V1 全部进程 → `afterV1Stop`：V1 identity 不可用（False），**V2 仍正常（True）**。
  2. 重新启动 V1 → 新端口 59553，`afterV1Relaunch`：V1 True、V2 True（双活恢复）。
  3. 结束 V2 全部进程 → `afterV2Stop`：V2 不可用（False），**V1 仍正常（True）**。
  4. 重新启动 V2 → 新端口 60324，`afterV2Relaunch`：V1 True、V2 True。
- 说明：本轮未做同一版本二次启动的 UI 提示验证（不在任务书 A–E 条目内，R3 单测已覆盖单实例互斥量）。

### C. 数据隔离 — **发现实质性偏离（不通过项）**

证据：`sandbox/out/05a-runtime-data-locations.json`、`05b-dir-inspection.json`、`05c-bundle-inspection.json`、`05d-env-check.json`、`05f-path-probe.ps1` 输出、`31-C-data-isolation.json`、`32-C-data-hashes-apps-closed.json`。

**实测路径（首次真实启动后由运行进程写出，含 createdUtc；均为 Sandbox 内 `C:\Users\WDAGUtilityAccount\AppData\Local` 下）**

| 数据类别 | V1 实际落点 | V2 实际落点 |
|---|---|---|
| 声明的受保护根 | `%LOCALAPPDATA%\eVideo\data` → **目录不存在（从未创建）** | `%LOCALAPPDATA%\eVideoV2\data` → **存在** |
| 用户资料 `user-profile.json`（237 B） | `%LOCALAPPDATA%\local.evideo.desktop\data\user-profile.json` | `%LOCALAPPDATA%\eVideoV2\data\user-profile.json` |
| Model Catalog `localModelCatalog\modelCatalog.sqlite` (+ -wal/-shm) | `%LOCALAPPDATA%\local.evideo.desktop\data\localModelCatalog\` | `%LOCALAPPDATA%\eVideoV2\data\localModelCatalog\` |
| Server 运行数据：`settings.json` | `%LOCALAPPDATA%\local.evideo.desktop\data\settings.json`（40 B） | `%LOCALAPPDATA%\local.evideo.desktop.v2\data\settings.json`（40 B） |
| Server 运行数据：`ext/ nodes/ skills/ tools/ + initialized` 副本 | `%LOCALAPPDATA%\local.evideo.desktop\data\`（整目录 70 文件 / 17,595,800 B） | `%LOCALAPPDATA%\local.evideo.desktop.v2\data\`（66 文件 / 17,513,347 B；无 profile、无 catalog） |
| 安装目录内 `…\stable\data` | 仅安装器预置 `ffmpeg`（7 文件）；**运行时不写它** | 同样仅 `ffmpeg`（7 文件） |
| Runtime cache | `%LOCALAPPDATA%\local.evideo.desktop\runtime\`（`bun\1.4.4\windowsx64`、`ffmpeg\6.1.1\windowsx64`，6 文件 / 229,116,728 B） | `%LOCALAPPDATA%\local.evideo.desktop.v2\runtime\`（同样 bun 1.4.4 + ffmpeg 6.1.1，6 文件 / 229,116,734 B） |

**判定与解释**

1. **V2 与设计一致**：受保护根 `%LOCALAPPDATA%\eVideoV2\data` 为 profile + Model Catalog；Server 数据在独立目录 `%LOCALAPPDATA%\local.evideo.desktop.v2\data`；其命名空间数据内不含 profile/catalog（`v2NamespaceHasNoProfileOrCatalog=True`）；cache 位于自己的命名空间 `local.evideo.desktop.v2\runtime`。
2. **V1 不符合 R3 声明的受保护根**：任务书要求的 `%LOCALAPPDATA%\eVideo\data` 从未出现；V1 的 user-profile 与 Model Catalog 实际与 V1 Server 数据一起落在 `%LOCALAPPDATA%\local.evideo.desktop\data`。R3 单测 `verification/r3MinimalIsolation.test.ts` 声明 V1 的 `protectedUserDataRoot / modelCatalogDataRoot / userProfileDirectory` 应为 `%LOCALAPPDATA%\eVideo\data`——真实安装版行为与之不符。
3. **不是环境或探针假象**：同一 Sandbox 内 V1 的确写出了这三类数据（有创建时间、内容大小、可哈希）；Sandbox 环境变量 `TOONFLOW_DATA_DIR` 未设置（`05d-env-check.json`）；`Utils.paths.appData` 在安装版 bundle 中定义为 `process.env.LOCALAPPDATA`；安装版 bundle 含 R3 的 V2/保护根逻辑（V1/V2 bundle SHA-256 分别为 `0d5d4727…`、`51c0d448…`，均含 `protectedUserDataRoot/eVideoV2/legacyCatalog` 等符号）。具体内部原因（为何 V1 进程把 dataDirectory 解析到 `…\local.evideo.desktop\data`）未在只读验收中定位，仅以实测落点为准。
4. **版本间隔离仍然成立**：V1 与 V2 的全部实际数据路径互不相同、无共享文件：V1 仅在 `local.evideo.desktop\*`（`data` + `runtime` + `stable`）；V2 仅在 `local.evideo.desktop.v2\*` 与 `eVideoV2\*`。**未观察到相互覆盖、错写对方目录或数据丢失。**
5. **默认内容哈希相同的说明**：应用关闭后哈希（`32-C-data-hashes-apps-closed.json`）显示两份 `modelCatalog.sqlite`（4096 B）同为 `97e8d54f8a7255106f66cf1b213c4a4d7b558d21310b1c2bfedc3d0d526dddda`，两份 `user-profile.json`（237 B）同为 `3f52030ede3506848950cd6d2fa9423a0c339b69d00d8056c10bea19c0a5a13c`——这是新建空库/默认模板的相同初始内容，不代表共享同一文件；隔离依据是彼此独立路径与独立进程访问。应用运行中 SQLite 主文件/WAL/SHM 被进程占用，`Get-FileHash` 不可读（`hashNote` 记录），属正常锁定。
6. **`31-C-data-isolation.json` 中 `distinctCatalogHashes=false / distinctProfileHashes=false`**：运行中哈希取不到（null）及默认模板相同所致，以 `32-C` 关闭态哈希与路径证据为准。

### D. 项目并发保护 — **通过（附方法学说明）**

证据：`sandbox/out/40-D-project-concurrency.json`（最终轮）、`40b-project-r3-copy2-project.json`（最终工程文件）；首轮带脚本笔误的存档 `40a-D-first-attempt-missing-get-headers.json`。

- 测试项目：Sandbox 内新建（V1 loopback API `POST /api/project/initialize` 初始化 `C:\EVTest\fixture-project2`，revision=1），复制为测试项目副本 `C:\EVTest\project-r3-copy2`（`project.json` 存在）。全部为合成测试数据，未用任何正式用户项目。
- **V1 打开项目**：V1 `GET /api/project/get?directory=<副本>`（带同源 `Origin` 与 `x-toonflow-workspace: 1`）→ 200，initialized=true。
- **V2 打开相同项目**：V2 同一请求 → 200，同一个 `project.json`（revision=1）。
- **V2 顺序保存**：V2 `PUT /api/project/save`（baseRevision=1，标题 `R3 sequential save by V2`）→ 200，revision=2。
- **并发占用（跨版本互斥量）**：
  - V1 侧持锁进程：用安装版 V1 自带的 `…\local.evideo.desktop\stable\app\bin\bun.exe` 运行 `C:\EVTest\project-lock-holder.ts`，按产品 `processLock.ts` 完全相同的命名算法获取内核互斥量：`Local\eVideoProject-<sha256(小写规范化项目路径) 前32位>`。实测名 `Local\eVideoProject-5242dd35b7e79c686329ae66465929ac`，pid 4152，`wait=0`（已持有），保持 12 秒。
  - 持锁期间：
    - V2 读取同一项目（GET）→ **200**（读不受锁影响，`revision=2`）。
    - **V2 尝试保存同一项目（PUT，baseRevision=2）→ HTTP 409，响应 `{"code":409,"data":{"code":"PROJECT_BUSY"},"message":"项目正在被另一个 eVideo 窗口或版本修改，请稍后重试"}`。**
    - V1 同时尝试保存 → 同样 409 `PROJECT_BUSY`。
    - 被拒写后 V2 再读：仍 **revision=2**、标题仍为 `R3 sequential save by V2`（无部分写入）。
  - **关闭第一个进程**：holder 进程正常退出（done 文件写入 `releasedAt 2026-12-21T06:43:32.864Z`，stdout `HOLDER_DONE\eVideoProject-5242…`，stderr 空），互斥量释放。
  - **第二个进程重新打开/保存**：V2 再次 `PUT /api/project/save`（baseRevision=2，标题 `R3 save after V1 holder released`）→ **200，revision=3**；V2 再读 → 200，revision=3，标题为最终值。
- **方法学说明（限制）**：安装版桌面应用并不存在「打开项目即长期持锁」的机制——`processLock.ts` 的互斥量只在 `withProjectLock` 的写操作（initialize/save/registerAsset/patch）内短暂持有；纯读取 `getProjectState` 不加锁（本次也实测持锁期间读取 200）。因此并发占用由「安装版 V1 的 bun.exe 运行与产品同算法的持锁脚本」扮演 V1 正在写项目，V2 为真实安装版桌面进程内的服务端 API；验证的是跨版本进程互斥量语义与 409/PROJECT_BUSY 传播。未声称「V1 UI 打开后一直占用」。
- **脚本笔误说明**：`40-D…json` 的 `verdict.projectUnchangedByRejectedSaves` 被写作 False，原因是 verdict 计算时 `$rev` 已被后续成功保存更新为 3，拿它去比拒写后读到的 revision 2。原始响应明确：`v2ReadDuringHold.revision=2`、`v2ReadAfterBusy.revision=2`、标题未变，拒写未改动工程。该字段属报告脚本笔误，不属产品缺陷。

### E. 双向卸载 — **通过**

证据：`sandbox/out/50-E1-uninstall-v2.json`、`51-E2-reinstall-v2.json`、`52-E3-uninstall-v1.json`。

**E1 卸载 V2（V1 保持运行）**

- 先结束 V2 进程，运行 `"…\local.evideo.desktop.v2\stable\UninstallNSIS.exe" /S`：返回 exit 0（0.16 s；NSIS 自提升子进程，已轮询等待卸载完成：安装键消失且 `app` 目录消失）。
- V2 程序清理：`app`、`UninstallNSIS.exe`、`eVideoV2.ini` 已删除；卸载键 `local.evideo.desktop.v2.stable` 已移除；`Desktop\eVideo V2.lnk` 与 `Programs\eVideo V2.lnk` 已移除；安装目录文件由 2185 个/465,275,594 B 降为残留 **445 个/209,303,799 B**，残留顶层 `data`、`WebView2`（静默卸载未勾选「同时删除用户数据」时的预期保留）。
- V2 用户数据保留：`%LOCALAPPDATA%\eVideoV2\data` 4 文件/82,453 B 与 `%LOCALAPPDATA%\local.evideo.desktop.v2\data` 66 文件/17,513,347 B 前后一致。
- **V1 仍可正常工作**：V2 卸载前后及卸载后 V1 identity 均 `ok=True`（profile v1 / 1.0.0，端口 50601）；V1 安装文件 2267 个/476,010,436 B 前后一致；6 个关键文件 SHA-256、卸载键、两个快捷方式、`%LOCALAPPDATA%\local.evideo.desktop\data` 70 文件/17,599,920 B 前后一致。**V2 卸载未触碰 V1 任何程序/注册表/快捷方式/数据。**

**E2 重新安装 V2（V1 仍在运行）**

- 再运行 `eVideo-V2-Setup-2.0.0-Offline.exe /S`：exit 0，92.35 s。
- 恢复：安装目录 2266 文件/474,713,829 B；卸载键 `eVideo V2 / 2.0.0` 恢复；桌面/开始菜单快捷方式恢复。
- 启动恢复后的 V2（10.6 s 就绪，端口 57861）：identity 200 → `profileId=v2, version=2.0.0, productName=eVideo V2`。
- 用户数据保留：`%LOCALAPPDATA%\eVideoV2\data` 仍 4 文件（user-profile.json + modelCatalog 三件套）；`local.evideo.desktop.v2\data` 仍 66 文件。
- V1 在重装全过程仍 `ok=True`。

**E3 卸载 V1（V2 保持运行）**

- 先结束 V1 进程，运行 `"…\local.evideo.desktop\stable\UninstallNSIS.exe" /S`：exit 0（0.08 s，同样轮询等待完成）。
- V1 程序清理：`app`、`UninstallNSIS.exe`、`eVideo.ini` 已删；卸载键 `local.evideo.desktop.stable` 已移除；`Desktop\eVideo.lnk`、`Programs\eVideo.lnk` 已移除；安装目录残留顶层 `data`、`WebView2`（同上为预期保留）。
- **V2 仍可启动并正常工作**：卸载 V1 前 V2 `ok=True`，卸载后 V2 仍 `ok=True`；结束并重新启动 V2（10.1 s 就绪，新端口 52288）→ identity 200，`profileId=v2, version=2.0.0`。
- **V2 完整性**：关键文件（`eVideoV2.ini`、`UninstallNSIS.exe`、`startupLauncher.exe`、`main.js`、`version.json`、`bun.exe`）SHA-256 前后一致；卸载键 `eVideo V2 / 2.0.0`（InstallLocation/UninstallString 同前）保持；两个快捷方式存在且 SHA-256 同前；`%LOCALAPPDATA%\eVideoV2\data` 文件名集合与 `user-profile.json` SHA-256 不变（目录字节 86,573→90,693 为 SQLite 重开 WAL 增长）；`%LOCALAPPDATA%\local.evideo.desktop.v2\data` 文件名与逐文件字节签名完全不变。
- **V1 用户数据保留**：`%LOCALAPPDATA%\local.evideo.desktop\data` 仍 70 文件（含 `user-profile.json`、`localModelCatalog\modelCatalog.sqlite(+wal/shm)`、`settings.json`）——卸载 V1 不删用户数据。
- **最终态**（`99-final-state.json`）：V1 identity 不可用、V1 卸载键不存在、桌面只剩 `eVideo V2.lnk`；V2 identity `ok=True`（端口 52288）；v1 数据 70 文件、V2 受保护数据 4 文件、V2 命名空间数据 66 文件。

## 5. 证据目录与 manifest 完整性

- 目录：`verification/evidence/v2-r3-windows-sandbox-run-20261221/`
- `report.md`、`data/host-protection-after-run.json`、`data/host-protection-compare.json`；
- `logs/01-enable-pre-state.txt`、`logs/02-enable-result.txt`；尝试过程归档 `logs/03-sandbox-smoke/`（最小探针通过）、`logs/04-attempt1-stalled/`、`logs/05-attempt2-stalled/`、`logs/06-job01-savejson-stall/`（均为验收工具自身的中间故障：Windows PowerShell 5.1 `ConvertTo-Json` 在复杂对象上卡死、GET 头缺失、verdict 变量复用；已换用确定性序列化器/补头/复核原始响应，非产品缺陷）；
- `sandbox/eVideo-R3-Acceptance.wsb`；`sandbox/input/scripts/`（`runner.ps1` 探针、`acceptance-runner.ps1` 初版、`agent-loop.ps1` 受控作业循环）；`sandbox/control/`（`lib.ps1`、`job.ps1` 最后一作业）；`sandbox/jobs/`（各阶段作业脚本原文）；
- `sandbox/out/`：Sandbox 写回的 22 个文件，含 `05a`–`99` 各阶段 JSON（`05a/05b/05c/05d` 现场定位与探针、`10/11` A 阶段、`20/21` B 阶段、`31/32` C 阶段、`33/40/40a/40b` D 阶段、`50/51/52` E 阶段、`99-final-state`）、`progress.log`、`agent-status.txt`、`job.out`、`90-applog-v2.txt`（仅启动时间戳与回环端口）、`40b-project-r3-copy2-project.json`；
- `evidence-manifest.json`：由官方 `bun@1.4.4` 运行 `verification/evideoVerify.ts seal --dir …` 生成；`verify-manifest` 复核结果见本轮最终答复。上一轮证据目录未改动。
- 敏感信息：两份用户数据均为 Sandbox 全新合成环境默认模板（仅哈希未输出内容）；仅保存文件元数据/哈希与合成测试项目；未读取或输出任何真实凭据。

## 6. 未执行项目、限制与说明

1. **GUI 人工交互/视觉断言未做**：启动的是真实桌面应用进程（WebView2 窗口链路由真实安装版 startupLauncher→launcher→bun 建立），但未通过 CUA 在 Sandbox 内点击 UI；B 的“同时运行/身份/重启”通过真实进程、回环 API、文件系统验证，未验证界面按钮级行为。
2. **D 的“打开即占锁”**：产品并无长期项目打开锁；以安装版 V1 bun 的持锁进程验证互斥量，与真实 V2 服务端 API 对抗；详见 §4 D 方法学说明。
3. **未验证同版本二开提示、更新/回滚、登录/模型调用/真实计费等**：均不在本轮 A–E 范围；Sandbox 离网且未使用真实模型。
4. **C 的根因未定位**：已证实是实际安装版 V1 的运行时行为偏离 R3 声明与单测预期（`%LOCALAPPDATA%\eVideo\data` 未使用），未能在只读验收中给出源码级修复点。
5. **宿主机变化仅授权项**：启用 Windows Sandbox 功能并重启一次；其余宿主 V1 安装与数据未动（§2）。

## 7. 结论与建议

- **通过项**：A（同机安装/归属/无覆盖）、B（同时启动/运行时身份/分别关闭重启）、D（跨版本项目互斥与释放后恢复）、E（双向卸载与另一版本完整性）、安装包摘要复核、宿主保护与证据封存。
- **不通过项**：C — **V1 的 Model Catalog 与用户资料未进入 R3 声明并作为验收目标的 `%LOCALAPPDATA%\eVideo\data`，而是与 V1 Server 数据混合落在 `%LOCALAPPDATA%\local.evideo.desktop\data`**；V1 的 `%LOCALAPPDATA%\eVideo\data` 从未创建。V2 的路径与设计一致。版本间实际数据目录彼此独立，未发生跨版本覆盖或数据丢失。
- **最终状态：`EVIDEO_V2_R3_WINDOWS_INSTALLATION_FAILED`**（因 C 验收项不符合预期目录；非环境阻断）。建议负责人将该 C 项作为 R3 产品缺陷单独立项定位（为何安装版 V1 运行时把 server/protected/profile/catalog 全部落到 `…\local.evideo.desktop\data`），修复并重建安装包后再以同样 Windows Sandbox 流程复验 C 及回归 A/B/D/E。
