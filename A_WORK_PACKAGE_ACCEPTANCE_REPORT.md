# Local Alpha A 工作包验收报告

**最终状态：A_IMPLEMENTED_AND_VERIFIED。** 范围仅限 **Windows 11 开发机、同一交互桌面、隔离验收用户配置**。12 项均有本次范围内的运行或 Git 证据。测试使用实际编译的 WinForms EXE、独立 Node Runtime 和 Windows TCP／文件系统；只有 Bridge 时限控制的故障对端是测试夹具，不是正式 Runtime。**没有干净 Windows 虚机或另一台局域网主机参与。**

## 身份与复核命令

- 正式验证运行：b9da0f47-c307-4bb9-926e-379740e00b75；结束 2026-11-24T12:20:45.6513562Z（UTC）。运行元数据与实际二进制、两个 Runtime 源模块 SHA-256 见 [run.json](docs/evidence/windows-dev-run.json)。
- [脱敏观测输出](docs/evidence/windows-dev-observations.txt) · [壳生命周期记录](docs/evidence/windows-dev-lifecycle.txt) · [源码／证据 SHA-256 清单](docs/evidence/windows-dev.sha256)。原运行目录为 out/runs/b9da0f47-c307-4bb9-926e-379740e00b75，测试配置为 dist/acceptance-data/b9da0f47-c307-4bb9-926e-379740e00b75；这两个目录不提交，不含真实业务数据。长期复核以产品仓内经筛选的证据副本为准。
- 以下命令均以 E:/Project_ED/AI.Private/eVideo.Product 为工作目录。表中的 **T、N、F、W** 映射到实际命令，而不是假定读者持有某份未交付的测试计划。

~~~powershell
# T：从头构建、执行全部项目、生成一套新的独立证据
pwsh -NoProfile -File .\scripts\test.ps1
# T 实际先执行的构建亦可单独复核
pwsh -NoProfile -File .\scripts\build.ps1
# N：T 内部执行的原生 Node 测试命令（从产品根等价复跑）
& "$env:ProgramFiles\nodejs\node.exe" --test --test-reporter=spec .\tests\runtime.test.mjs .\tests\offline.test.mjs
# F：T 先用 csc 编译同一份 Bridge/Profile 源码和 ContractChecks；对该次新夹具执行
# 实际命令为 & $checks $fixture，两个参数按运行记录解析如下；不要拿已改坏配置的旧夹具当新初态。
# $checks = out/runs/b9da0f47-c307-4bb9-926e-379740e00b75/ContractChecks.exe
# $fixture = out/runs/b9da0f47-c307-4bb9-926e-379740e00b75/storage-fixture
# W：同一 T 中由 Process.Start 启动真实 EXE，首次与再次打开使用相同参数
# dist/EVideo.Desktop.exe --acceptance-profile b9da0f47-c307-4bb9-926e-379740e00b75
# Win32 Find/IsWindowVisible、按钮、WM_CLOSE 与 OS 采样步骤在 scripts/test.ps1，不依赖手动操作。
~~~

## A01–A12 逐项结论

| 编号｜结果 | 实际命令／方法 | 关键观察及解释 |
|---|---|---|
| **A01 · PASS** 仓独立 | T；git rev-parse --show-toplevel、父目录 rev-parse、git rev-list --all --count、git remote、git check-ignore | 产品自身顶层，父目录非仓，0 提交、0 远端；示例密钥、数据库、媒体、日志和 dist 均被忽略。治理仓前后状态及索引另核对。 |
| **A02 · PASS** 桌面启动 | T／W；Windows 枚举本次 PID 的真实窗口，读取标题并检查可见性 | 正式运行窗口句柄 4136662，标题 eVideo Local Alpha ｜ Connected（原始英文竖线见观测输出）；无浏览器静态替身。测试配置只改变目录、互斥名与窗口激活，不替换业务代码。 |
| **A03 · PASS** Runtime 生命周期 | T／W＋N；按父 PID 和本次运行文件定位独立子进程；杀子进程、观测窗口后点击重连 | 壳 29432 带起 48556；故障后 Disconnected，旧端口释放；同壳重连带起新 PID 21808 并恢复 Connected。正常停服另见 A11。 |
| **A04 · PASS** Bridge 通信与错误 | T／W 点击“诊断”；T／F 对本机可控停滞 TCP 对端、已关闭端口执行同一 LocalClient | 正常请求产生 DiagnosticsOk；停滞 → TIMEOUT、关闭端口 → DISCONNECTED；真实 Runtime 异常退出亦被壳检测。不把故障对端报成真实供应商。 |
| **A05 · PASS** 回环绑定 | T／N 枚举本机非回环 IPv4，尝试连接实际端口；T／W 通过 Get-NetTCPConnection 按壳和子 PID 查监听 | 3 个非回环地址均无法连接；三次 OS 采样均只有 127.0.0.1 上的 Runtime 监听，无通配／网卡监听。未从另一台机器探测。 |
| **A06 · PASS** 会话 | T／F 检查桌面密码学随机源结果；T／N 实际请求合法、空、错误及上次会话凭据 | 两个原生 32 字节样本不同；合法返回 ready；非法或旧凭据被拒，重启后实例不同。错误响应和记录均不回显凭据。 |
| **A07 · PASS** 来源与 CSRF | T／N：实际 HTTP 带错 Host、缺失／非法 Origin、跨站标记、缺失／错误 CSRF；之后以正确会话及 CSRF 停服 | 错来源被拒；非法停服后服务仍 ready；授权 POST 才进入 stopping 并以 0 退出。空 Origin 负例与缺字段共享同一个精确匹配门。 |
| **A08 · PASS** 文件边界 | T／F 在独立 fixture 建真实 junction、多硬链接和哨兵；尝试越根／非法组件及坏配置；T／N 访问不存在的文件能力 | 父跳转、分隔符、绝对叶名、ADS、junction 和多链接文件均被拒；目标哨兵内容保持 intact。未开放文件 API。没有验证每一种 Windows 重解析标签或对抗性并发压力。 |
| **A09 · PASS** 日志 | T／N 在内存中对生成凭据检查子进程 stdout/stderr；T／W 验证壳日志每行满足时间＋枚举格式 | 正式运行 13 行均为准入事件；无凭据、认证头、URL、原始正文或媒体内容。验证范围为产品管道和诊断文件，不涵盖 OS 内存转储。 |
| **A10 · PASS** 离线与外联 | T／N 对真实 offline.mts 的标准 TCP、DNS、UDP、fetch、WebSocket 发起受控负例；T／W 给壳设置不可用代理及不可继承的 Node 参数，按 PID 采样 TCP | 各负例在 I/O 前拒绝；壳无需账号即可进入；3 次 OS 采样非回环对端数均为 0。应用没有遥测／云回退实现。此为实际路径＋受控负例＋采样，不是全时抓包或系统防火墙认证。 |
| **A11 · PASS** 退出清理 | T／W 对真实窗口发 WM_CLOSE，分别等待两进程、验证旧端口拒连；再测试壳突死；T／N 关闭私有输入管道 | 正常壳与子进程均退出码 0，原端口拒连，正常退出未触发 ForceStopped。壳被终止后子进程也因 EOF 退出，没有遗留监听。 |
| **A12 · PASS** 再次启动 | T／W：同一 EXE、同一隔离配置正常退出后重开；T／N：旧会话用于新实例的负例 | 第一次连接 127.0.0.1:57494，故障重连 51270；重新启动为新 PID 52720、端口 62687，状态 Connected；不沿用之前会话授权。这不是 B 的项目数据恢复。 |

## 实施中发现、修复并复测

1. 旧版系统编译器不允许在 catch 中 await；将清理移至捕获之后，编译通过，未更换或在线安装工具链。
2. 早期隐藏窗口探针不能以 MainWindowTitle 判断窗口存在；改为按自有 PID 找真实窗口并用 Win32 操作。原探针曾强制收尾，**未**作为正常退出通过证据。
3. 早期夹具用同一短时限区分“停滞”和“端口已关闭”，导致观测混淆；两种测试采用不同截止时间。重新获取子 PID 后提前保留进程句柄，避免在进程结束后丢失退出码；最终明确观察退出码和端口结果。
4. 首版出站策略误拦 Node 对数字回环监听的内部 lookup；只允许精确数字 127.0.0.1 的本机路径，名称查询仍拒绝。WebSocket 构造器拒绝也改用统一错误。修复后四组 Node 测试、本机文件／Bridge 测试、真实桌面完整重跑通过。不得用中途失败的运行目录作为本次通过证据。

## 停止条件与未验证项

已验证项如表。**仅静态／设计边界**：API 不含业务读写、无远程模式、无厂商或数据库依赖；未来 B 的适配点仅说明。**尚未验证**：全新或离线企业 Windows 镜像上的安装与升级、签名发行包、完整网络抓包、故障压力／长跑、其他账号或架构、第三方独立签认。测试没有修改默认用户配置，未在生产环境执行。普通用户启动入口说明见 [README](README.md)。A 结束，未开始 B、Worker 业务、C4、模型或账务。
