# 新机环境排查记录 · 0.1.4 Windows x64（暂缓试装）

2026-11-26，开发机。修复对象是新机依赖准备、安装器联网回退和 FFmpeg 缺件指引。**个人账户的 0.1.2 只读排查，未向其安装根、项目或系统写入。** 实际补件、负例和媒体验证均在产品仓 Git 外独立目录。旧 0.1.2 与 0.1.3 的安装器不变。

| 项目 | 本机实见 | 处理 / 边界 |
|---|---|---|
| 系统与安装身份 | Windows 11 Pro x64，build 26200；HKCU 注册的是 0.1.2。Framework Full Release 533509；查到了 VC++ x64 v14.50。 | 不将构建工具或全套 VC++ 当作新机必装。无授权干净机，不据此宣称所有 Windows 镜像兼容。 |
| Bun | 已安装程序自己的 `bun.exe` 和安装缓存均匹配 1.4.4；PATH 中的 Bun 不是这两项的依据。 | 环境包预置固定 ZIP；新 x64 内测 NSIS 显式传本用户的缓存根，使用 cache-only 模式，无资料或摘要不匹配直接失败。 |
| FFmpeg + FFprobe | 0.1.2 的私有 `data/ffmpeg/win32-x64` 两个程序均缺失，当前 PATH 也都没有，用户配置为默认 auto。包里的 JS worker 不能替代 EXE。 | 环境包离线校验两份 gzip、两份解压 EXE、许可及构建说明，仅在显式 Prepare 时写入私有目录。不改 PATH 和原设置。后续 Windows 内测网关阻止 `/api/ffmpeg/download` 联网入口，缺件错误提示两个工具。 |
| WebView2 | 已注册 158.0.4370.33，达到当前检测器最低 120；不是“未安装”。 | 环境包另备微软签名的完整 x64 Standalone 安装器，嵌入清单 158.0.4370.45。未运行、未升级本机。新版 x64 内测 NSIS 保留实际启动探测，失败即停止，不拉在线 Bootstrapper、不自动提权修复。 |
| 网络隔离 | 0.1.3 曾观察到实际系统渲染器连接本机代理。 | **仍是放行阻断**，不是 FFmpeg 缺件，也不通过装 WebView2 自动消除。未重启桌面壳，未查看代理日志。包内另附禁网、只读映射的 Sandbox 配置作为有条件时的验收入口，未执行。 |

## 制品及测试

- **离线环境包**：`out/windowsRuntimePrep/eVideo-windows-x64-environment-0.1.4.zip`，408,249,883 字节，SHA-256 `c1c348f2111e12871f2f67d66663bf1a78a0f13528fc340217ff3e12509fe068`。含 Bun、FFmpeg/FFprobe、配套许可、完整 WebView2 安装介质、只读检查/显式准备工具、操作单和清单。归档逐文件重新读出核对；不混入受阻的 eVideo 安装器。只作团队本地物料，未提交二进制、上传或分发。
- **0.1.4 候选**：`out/windowsRuntimePrep/hold/eVideo-0.1.4-Setup.exe`，32,830,658 字节，构建 `2hv8b90obqhoi`，未签名，SHA-256 `6771f34da33e1b1532e9f4177aa9e7a857b11e1481b74e49b4341b3d379bbcaa`。固定工具的 Web/桌面类型检查与构建、NSIS 均通过。直接从 EXE 提取 tar、Bun 缓存助手及 WebView2 声明；1,810 个 tar 条目、1,144 个 Web 文件与预期核对；安装器不再内嵌在线 WebView2 Bootstrapper，保持相同安装身份。不投放到正式候选目录。
- **组件实测**：用 64 位 Windows PowerShell 5.1 在新建的独立数据目录准备依赖；验证重复运行不重写现有匹配文件，拒绝非匹配目标、缺少物料、损坏的 WebView2 介质和与私有目录冲突的 system 模式。最终 EXE 中提取出的缓存助手在隔离缓存上实际运行：缺件退出 1、错误 ZIP 退出 1、正确 ZIP 退出 0，恢复出的固定 Bun 输出 `1.4.4`。未执行安装器。
- **媒体实测**：真实 `getToolStatus(..., 'auto')` 及其 worker 找到两个私有工具。另用最终载荷提取的 `ffmpegWorker.js` 和上述 Bun 实际检测两件，均报告 `6.1.1-essentials_build-www.gyan.dev`。私有 FFprobe 读取本地合成预演得到 H.264、640×360、8 秒；用私有 FFmpeg CLI 解码得到首帧 PNG。不是借模型生成，亦不等于从桌面媒体界面完成端到端导出。
- **证据**：`out/windowsRuntimePrep/` 下 `actualInspect.json`、`finalPrivate.json`、`finalPrivateRepeat.json`、`mediaWalk/finalWorker.json`、`mediaWalk/probe.json`、`finalHelperTrial/results.json`、`packageInspect/candidate.json`、`msStandalone.json`、`kit/manifest.json`、构建日志与 ZIP 独立摘要。
- **待验**：缺 WebView2 的新机实际离线安装、下一步原生渲染器/代理出口受控、两种模板正常退出重开、升级/卸载/回退。批准前不在日常账户试装。环境脚本成功的退出码不能代替这些关口。

准备与回退步骤见[新机环境包操作单](windowsEnvironment.md)。

## 专用离线笔记本 · 用户回传证据（2026-11-26）

- Windows 11 企业版 AMD64，build 26200；用户确认启动前断网预检通过。此项仅记录测试机离线前提，不证明原生桌面的出网策略。
- 环境 ZIP 摘要匹配。`Inspect` 显示 WebView2 已注册 `158.0.4370.33`、.NET Framework Release `533509`，均满足基线；未重装系统运行时。首次检查缺本用户 Bun 安装缓存及两个私有媒体工具。
- `Prepare` 按同一测试用户的默认安装根执行。回传确认 `BunCachePinned`、`ffmpegPrivatePinned`、`ffprobePrivatePinned`、`PrivateMediaPrepared`、`OsAndCachePrepared` 均为 `true`；未安装应用，`BunInstalledPinned=false`；两个媒体工具不在系统 PATH。
- 两个私有 EXE 均实际执行 `-version`，分别返回 `ffmpeg version 6.1.1-essentials_build-www.gyan.dev` 和 `ffprobe version 6.1.1-essentials_build-www.gyan.dev`。只验到 CLI 启动，未验笔记本上的实际媒体读写或应用 worker。
- **0.1.4 专用笔记本离线首装冒烟：用户回报通过。** 按本轮试装步骤，覆盖安装、开始菜单启动、「关于」页版本 `0.1.4`、本地预演播放/暂停/重播。证据为用户回传结论，未附现场日志或截图；未与开发机实测混记。
- **2026-11-27，原生本地创作闭环：用户回报通过。** 在专用离线笔记本的 0.1.4 中，用《潮汐来信》和《琥珀一刻》分别建立副本、修改第二镜正文、从故事板定位到画布、导入可辨认的本地测试图，正常退出后从开始菜单重启并分别打开副本，核对各自的文字和导入图片。图片为独立画布节点，此项未验证镜头与首帧绑定；证据为用户回传结论，未附现场日志。
- **2026-11-27，评审模式可见状态隔离：用户回报通过。** 在离线笔记本的 0.1.4 中修改评审示例镜头正文和预演版本，退出后核对原项目的测试文字、导入图片和最近项目列表未变，正常退出重启后默认进入普通模式。仅记录用户回传的界面走查，不代替项目文件或设置前后摘要、网络请求以及禁止执行的核验。
- **仍未放行。** WebView2 实际进程树与回环/代理出口、评审禁止执行及文件/设置比对、升级、卸载及回退仍待验。本次试装使用已满足 WebView2 基线的笔记本，不覆盖缺 WebView2 镜像。

- **2026-11-27，测试顺序调整：** 按用户要求跳过本轮应用网络隔离验证，仍记为未验，不解除放行阻断。下一项在专用离线笔记本验证 0.1.4 保留数据卸载与同版重装；不将同版重装记为升级或版本回退。

- **2026-11-27，保留数据卸载与同版重装：用户回报通过。** 专用离线笔记本卸载 0.1.4 时未选择删除数据；卸载后项目目录保留，同用户同路径重装后可从最近记录打开两个原副本，正文和导入图片仍在。未提供文件摘要；不算作 0.1.1 升级或版本回退。

- **2026-11-27，升级本轮跳过：** 按用户要求不执行 0.1.1 → 0.1.4 升级，结果记为未验。保留专用笔记本的 0.1.4 现状；版本回退也无实测结论，同版重装不替代升级或回退验收。
