# eVideo Windows x64：新机环境包与修复顺序

> **2026-12-03 更新：** `toonflow/` 已提供在线精简包与离线完整包的源码实现及一键打包命令，见[双包说明](windowsInstallerBeta.md)。本页环境 ZIP 在新的双包方案完成干净机安装、升级和卸载验收前继续作为保守回退路径；旧环境包及其记录不能被当作新版安装结果。

这不是「下载一个 EXE 就能安装」的交付。环境工具只准备私有运行时和检查已注册的组件，不安装 eVideo、不提升权限、不改 PATH/代理/注册表、不修改项目或 `settings.json`。环境检查即使全部满足，也不解除 Windows 原生出网隔离的放行阻断。仅限团队内部、授权的离线测试环境。

## 先判断缺的是哪一层

| 层 | 检查及处理 |
|---|---|
| Windows 基础 | 以受支持、已维护的原生 Windows x64、64 位 Windows PowerShell 5.1、.NET Framework 4.8+ 为准备基线。4.8 是本工作单的镜像基线，不把原安装器仅对 ARM64 的 4.8.1 门槛套到 x64。系统目录需可加载 Win32/图形组件，当前用户能写入安装、TEMP、缓存和项目目录；企业策略拦截须交 IT，不绕过签名或执行策略。 |
| Bun：启动和安装的必要条件 | 应用启动用 `安装根\app\bin\bun.exe`，不是 PATH 里的 bun。新装/升级另需当前用户的 `%LOCALAPPDATA%\local.evideo.desktop\runtime\bun\1.4.4\windowsx64\bun.zip` 或已经校验通过的缓存 `bun.exe`。两者分别检查。Bun 必须是清单指定的 x64 构建，不以同版本 baseline 或开发 Bun 替换。 |
| WebView2：桌面渲染的必要条件 | 检查 Evergreen Runtime 的用户、机器注册记录；候选安装器检查版本 ≥120 并做实际启动探测。系统 Edge 浏览器、SDK 中的 `WebView2Loader.dll` 或在线引导器均不代替 Runtime。注册与真实渲染器、能启动与网络隔离是不同关口。 |
| FFmpeg **和** FFprobe：音视频处理条件 | 固定 Windows x64 `6.1.1`；私有位置 `数据目录\ffmpeg\win32-x64\{ffmpeg,ffprobe}.exe`。默认数据目录是 `安装根\data`，如覆盖 `TOONFLOW_DATA_DIR` 则按实际宿主指定。`auto` 优先私有、`download` 仅私有、`system` 仅 PATH；明确选了 system 不会因复制私有文件生效。`ffmpegWorker.js` 不是这两个程序。缺少它们不等同于首页/手编分镜不能用；准备好也不会开启评审工具、导出或模型。 |
| 非通用安装项 | Node、Python、Git、NSIS、Hutch、开发 Bun、独立系统 tar、CUDA、模型账号不是本次用户安装清单。安装解包有内置 tar 回退。未在本次核对的宿主和媒体可执行文件的直接/延迟导入中发现独立 VC++ 14 运行库硬依赖；不因此建议全机安装一套 VC++，也不据此断言整条动态加载链无需任何系统 DLL。 |

## 在专用测试机上操作

1. 从可信交接渠道拿到**环境 ZIP 和独立摘要**，先核 ZIP 摘要，再解压到本地普通目录。保留 `materials`、说明及许可；使用同一个将来运行 eVideo 的测试用户。仅将本包作为本地物料；不要安装旧候选来“补环境”。
2. 在包目录用 **64 位 PowerShell** 运行 ` .\prepareWindowsEnvironment.ps1 -Mode Inspect -Json `。此操作只读，显示应用私有与 PATH 分开、已安装 Bun 与安装缓存分开、WebView2 注册与离线安装介质分开。`false` 是检查项状态，不是脚本崩溃；脚本异常返回非零。`OsAndCachePrepared` 不是放行结论。
3. **缺 WebView2 或低于 120：** 在隔离网络、专用快照并获 IT 批准后，先核 `materials\MicrosoftEdgeWebView2RuntimeInstallerX64.exe` 的固定 SHA-256 及 Microsoft Corporation 的有效 Authenticode 签名，再运行该完整离线安装器（组织允许的静默参数：`/silent /install`）。不要改用在线 Bootstrapper。已注册且版本足够则跳过，不降级、不因原生探测失败而强行修复。重跑 `Inspect`；仍不满足则停止。本包签名外壳文件版本为 `1.3.319.41`，其离线清单内的 x64 WebView2 安装项为 `158.0.4370.45`。两者不要混淆；以安装后的注册和实际启动结果为准。
4. **准备 Bun 和媒体工具：** 关闭测试实例后执行 ` .\prepareWindowsEnvironment.ps1 -Mode Prepare -Json `。优先取已注册 eVideo 安装根，未装时取 `%LOCALAPPDATA%\local.evideo.desktop\stable`；自定义安装根用 `-InstallRoot 'D:\eVideoTest'` 明确指定，与之后 NSIS 目标一致。宿主使用数据目录覆盖时还要传 `-DataDirectory`。`-LocalAppDataRoot` 仅用于隔离准备演练；实际安装须与 NSIS 当前用户一致。该步骤校验 gzip 和解出的两个 EXE，只补缺件；已有不同文件、目录链接或 system 模式会停止，不覆盖、不改用户偏好。如果已有合法的私有 FFmpeg 与 FFprobe、Bun 缓存一致，重复执行不重写它们。
5. 复核 `BunCachePinned`、`WebView2Registered120OrLater`、`Framework48Baseline`、`ffmpegPrivatePinned`、`ffprobePrivatePinned` 和 `PrivateMediaPrepared`。新机安装前 `BunInstalledPinned=false` 正常。**仅在放行阻断解除及试装授权到位后**才安装应用。新版在线安装器可在固定白名单内补齐 Bun、FFmpeg/FFprobe 与 WebView2；离线完整包只读取包内已校验物料。旧 0.1.2/0.1.3 安装器不包含本页所述双包改动。
6. 安装后重新检查私有 Bun 和工具；再用合成素材验 `ffprobe` 识别流、`ffmpeg` 读取首帧、应用的 worker 能检测两者，并分别做桌面正常退出重开及安装/升级验收。减少动态、只读权限、代理与卸载共存不能用版本输出代替。

## 物料来源与固定范围

- Bun：本仓 `apps/desktop/runtimeInfo.json` 固定到官方 `oven-sh/bun` 的 `bun-v1.4.4`、`bun-windows-x64.zip`，完整 ZIP 和 EXE 分别按清单核验。随包保留此标签的 `LICENSE.md`。
- FFmpeg/FFprobe：本仓 `packages/ffmpeg/src/catalog.ts` 指定 `eugeneware/ffmpeg-static` 发布标签 `b6.1.1`；Windows 产物为 Gyan essentials build。以同一 release 的 gzip 与未压缩文件摘要交叉校验；经目录内列出的镜像取得的部分也必须满足同一摘要。`materials/win32-x64.LICENSE` 与 `win32-x64.README` 是配套发布原件，包含 GPLv3、构建信息及源代码出处。不要把它们删去或据此批准商业发行。
- WebView2：微软 Evergreen **Standalone Installer x64**。本次从官方入口 `https://go.microsoft.com/fwlink/p/?LinkId=2124701` 解析到固定微软 CDN 对象 `58f85fae-b5f5-4443-9b8d-6d4cf627d6f6`，已核微软签名与 SHA-256 `45769d66809a9652050f8a91ab5329881b65cc4123fe7c733841deefbef91bf6`。升级物料需重新复核、更新摘要，不在新机临时跟随短链。遵循 Microsoft WebView2 Runtime 许可；不要从系统目录复制运行时冒充安装器。
- 放行边界：上一轮观察到系统 WebView2 连到本机代理，未证明流量离机，也未证明全链路无外联。安装或升级 WebView2 不会自动解决。仅在无上联网卡/无代理转发的专用测试机或 VM 快照中进行原生回归：离线导入物料，核实际渲染器及子进程、回环目标与代理出口，保留断网且其他本机代理不可转发的证据。仅“系统代理未勾选”或只有 Bun 的 WFP 规则不足以放行。

**可选测试环境：** 物料包附 `offlineWindowsTest.wsb`，仅在已获批准且已具备 Windows Sandbox 的专用机上使用。提前把核准物料（非项目仓、非客户素材）单独放到 `C:\eVideoQaInput`；配置仅只读映射该目录、禁用网络和剪贴板，不自动运行命令。不要在本轮为日常账户启用系统特性。启动后复核无可转发的网络/代理；Sandbox 是临时环境，跨重启升级/回退应使用可保留快照的专用 VM。这个模板不是隔离验收证据。

默认配置的回退：保留原安装包与工程数据；环境准备不替换不匹配的文件。优先恢复测试快照；手工撤销时仅核对并撤除本次新增的固定私有工具/物料，不递归清理安装根、数据目录或项目，不卸载其他程序共用的 WebView2。
