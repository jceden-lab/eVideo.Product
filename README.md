# eVideo Local Alpha · Windows 桌面入口

当前仅实现 A 工作包。打开真实的 Windows 窗口后，桌面壳启动专属 Runtime，展示连接状态，可点 **诊断**、**重新连接** 或 **退出**。不需要账号、网络、API Key 或数据库。此入口尚不能创建项目或生成图片。

## 从源码运行

开发机物料：Windows x64 交互桌面、.NET Framework 4.8 及其 x64 csc 编译器、安装在系统 Program Files/nodejs 的 Node.js 24.x（本轮验证 24.19.0）、PowerShell 7。无需 npm install、NuGet restore，Bun 和 Python 不是运行依赖。

在产品仓根目录执行：

~~~powershell
pwsh -NoProfile -File .\scripts\build.ps1
.\dist\EVideo.Desktop.exe
~~~

也可双击构建后的 EXE。保持同目录的 runtime.mts 和 offline.mts；不从 PATH、下载端点或其他项目寻找替代文件。连接正常时标题为 **eVideo Local Alpha | Connected**。点“退出”或窗口关闭按钮，壳先要求 Runtime 正常停止，再限时回收子进程。重开会生成全新会话。正常用户配置失败会显示不含路径、配置内容或凭据的提示。不要用任务管理器批量结束系统中的 node.exe。

## 复核

~~~powershell
pwsh -NoProfile -File .\scripts\test.ps1
~~~

测试会使用真实的非激活桌面窗口与专属子进程；会在独立验收配置中主动终止它们来验证恢复。需要交互式 Windows 桌面、CIM、Get-NetTCPConnection、可用本机非回环 IPv4 接口，以及支持硬链接与 junction 的本地 NTFS。不依赖公网。每次生成新 run ID，不覆盖历史运行；测试仅接管本次启动的 PID。

| 位置 | 边界 |
|---|---|
| apps/desktop、services/local-runtime | 原生壳、Bridge 和本机 Runtime 源码；无业务库和 Worker 业务实现 |
| scripts、tests | 离线构建、集成与故障测试；测试程序不进入产品入口 |
| docs、根目录的两份阶段报告 | 边界说明、经审查的脱敏验收摘要 |
| dist、out | 可重建二进制、验收配置和临时证据；忽略，不提交 |
| 本机用户 LocalApplicationData 下的 eVideo.LocalAlpha/A | 正常启动的 config 与 diagnostics；不在产品仓。A 不创建业务数据或媒体目录 |

[技术选择](docs/TECHNICAL_CHOICE_A.md) · [模块、配置及安全说明](docs/ARCHITECTURE_AND_SECURITY.md) · [实施报告](A_WORK_PACKAGE_IMPLEMENTATION_REPORT.md) · [验收报告](A_WORK_PACKAGE_ACCEPTANCE_REPORT.md)
