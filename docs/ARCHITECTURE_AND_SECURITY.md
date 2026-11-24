# Local A：模块、协议、配置与信任边界

## 进程与生命周期

真实 WinForms Shell → 同进程 Desktop Bridge → 独立 Node／TypeScript Local Runtime。Shell 只持有健康检查、诊断和生命周期能力，不提供任意 HTTP 请求、插件加载、文件浏览器或数据库通道。Bridge 的 IDesktopBridge 是后续可替换的受控客户端边界；只有 Local 实现。不发现端口、不接管旧服务、不根据启动失败去找云端。

启动：壳锁定当前用户／测试配置的单实例，校验本地设置，按固定 Program Files 路径创建自己的 Node 子进程；清空子进程继承环境，只提供 SystemRoot。标准输入私有管道单次发送协议版本、独立随机的 32 字节会话凭据和 CSRF 值；不在命令行、环境、URL 或配置中传递它们。Runtime 在 127.0.0.1:0 绑定后，标准输出只回版本、PID、实际端口和非机密实例标识。Bridge 核对 PID／实例并实际探活，之后才显示 Connected。启动失败或握手超时，清理本次子进程。状态轮询不重叠；断开后由制作人员明确重连。

正常退出：带认证的 POST 停服 → 关闭控制管道 → 限时等进程退出；超时只终止本壳拥有的运行时，不按进程名批量清理。壳异常死亡：Runtime 收到 stdin EOF，自行停服。Runtime 先死：壳探测到 Disconnected，用户仍可重新连接。终止不留监听，并不意味着操作系统不能存在 TIME_WAIT。

## v1 本地 API

| 接口 | 用途 | 准入 |
|---|---|---|
| GET /v1/health | 活性与当前实例 | 仅回环 socket、精确 Host（含实际端口）、固定 Origin、Bearer 会话凭据 |
| GET /v1/diagnostics | 只读检查该实例是否 ready，不返回主机清单、目录或秘密 | 同上 |
| POST /v1/session/stop | 停止本次本地服务 | 同上，另需独立 X-eVideo-CSRF；无请求体 |

成功及错误统一返回 v、ok、code、data；成功 data 只含 state 和 instance。Bridge 验证协议版本、结果码、预期状态和实例；超时、断开、拒绝、协议错误分开。任何未列出的路径／查询字符串都不是文件接口。无 CORS 开放、重定向、代理、cookie 认证或 GET 变更；禁止跨站请求、非零请求体和转发。Native Origin 为 evideo://desktop；Origin 和随机端口都不是凭据。

## 配置、文件与日志

正常配置：%LOCALAPPDATA%/eVideo.LocalAlpha/A/config/shell.conf。仅接受 pollMs=500、1000、2000，首次默认 1000；关闭应用后编辑，下次启动读取。格式不合规就拒绝启动，不接受主机、端口、URL、脚本、凭据或绝对路径配置。diagnostics/lifecycle.log 与 config 分开，只记录 UTC 时间和固定事件枚举，不记录请求头、正文、路径、配置、上游错误堆栈等；单文件达到 256 KiB 后下次写入重置，不作为业务事实。无业务 SQLite 或媒体目录。显式的 --acceptance-profile 参数只接受 GUID，用同一产品程序和代码路径，但配置固定放在 EXE 旁 acceptance-data/GUID；该参数不接受任意目录。

Profile.cs 从本地盘根逐组件打开目录；每步通过已打开的父目录句柄相对打开下一组件、禁止跟随重解析点并检查实际句柄属性。最终文件要求普通文件且只有一个硬链接；验证后在同一句柄读写，不按字符串路径重新打开。拒绝 ..、绝对叶名、非法分隔符、ADS、junction 或其他重解析点；遇受重定向的用户目录选择拒绝，而非跟随到外部。A 不开放用户提供的媒体路径，未来业务存储不能把这个配置设施直接当 Asset 系统。

## 网络与限制

Bridge 只向启动握手指定的本机随机端口发固定请求，禁用系统代理、cookies 和跟随重定向。Runtime 没有传入 URL、DNS、上传、更新、遥测或厂商调用能力。启动导入 offline.mts，拒绝标准主动 TCP 拨号、DNS 名称查询、UDP 套接字、fetch 和 WebSocket；只允许 Node 为本机监听解析固定数字回环地址。不开放插件。Node 以 --permission 运行，仅向其开放两个运行模块的读取权限，不授予文件写入、启子进程或 Worker 等权限。

这是专属第一方进程的应用级策略，不是操作系统防火墙或恶意 JS 沙箱。假定当前 Windows 用户、安装目录、运行时二进制和 OS 可信；不抵御本机管理员、同用户调试／注入、二进制被替换、操作系统级流量转发。未安装系统过滤器或变更机器网络策略。未验证所有重解析点类型、企业重定向用户目录、其他系统版本、全机流量或干净机分发。未来新网络能力、文件接口、Worker、存储须重新评审授权，不能复用本地会话当 Remote 凭据。
