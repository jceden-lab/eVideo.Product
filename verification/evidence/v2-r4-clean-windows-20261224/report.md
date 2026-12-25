# EVIDEO-V2-R4 · Windows 虚拟环境真实安装验收（Windows Sandbox）

执行日期：2026-12-24 23:09 → 2026-12-25 00:45（+08:00）｜执行者：Codex｜环境：**Windows Sandbox（一次性）**

```text
EVIDEO_V2_R4_BLOCKED
```

> 结论先行：安装包在**未修改的 Windows Sandbox 镜像**上两次于 WebView2 检测/安装步骤中止（返回码 1，EdgeUpdate `0x80040902` / code 11）；在**仅限一次性访客内**把沙箱镜像自带的 WebView2 159.0.4402.78 与陈旧注册表对齐后，安装、首次启动、**真实 Desktop GUI 登录**、重启恢复均通过。但**断网后恢复网络未能恢复授权**（R4-05 失败），**新建项目未完成**（R4-07 未通过），因此不得判定 R4 通过。

---

## 1. 使用的虚拟环境

| 项 | 值 |
| --- | --- |
| 类型 | **Windows Sandbox**（未使用 Hyper-V VM；唯一既有 VM `eVideoA2Offline-20261208` 属 A2 旧产物且无网卡，未启动未改动） |
| 实例 | 一次性实例共 2 个：attempt1（`eVideo-R4-CleanSandbox.wsb`，WebView2 步骤中止后销毁）；attempt2（`eVideo-R4-CleanSandbox-v2.wsb`，承载全部后续证据，结束已销毁） |
| 访客系统 | Microsoft Windows 11 企业版 10.0.26100.9974（24H2），**x64**，Virtual Machine，8 GB RAM，12 逻辑处理器 |
| 访客身份 | `ADEE8CE1-758C-4\WDAGUtilityAccount`（管理员，独立临时配置） |
| 访客隔离核对 | `E:\Project_ED`=False、`C:\Users\love_`=False、`C:\ProgramData\eVideo`=False、`E:` 不存在、`%LOCALAPPDATA%\eVideoV2` 初始不存在 |
| 开发工具 | 访客 PATH 无 bun / node / npm / git / python / deno（不干扰测试） |
| 映射 | 只读：`harness`（脚本）、`artifacts\v2`（固定安装包）、`ca`（CA **公钥** `ca.pem`）、`tools`（官方 Microsoft 签名的 WebView2 安装器，仅用于访客内环境修复）；读写：`sandbox\output`、`sandbox\control`。**未映射**账号交付文档、授权数据库、管理员凭据、宿主配置/证书存储/环境变量 |
| 显示 | 1520×786（Sandbox 窗口） |

## 2. 固定输入核验

| 项 | 结果 |
| --- | --- |
| 安装包 SHA-256（宿主） | `fff93b7cb708c5a00ece4fd425986b575e7cdcf2f3a165091be1f84fd22d35b6` ✅ 与固定值一致 |
| 安装包 SHA-256（访客内重算） | 同上 ✅；字节 445,668,301 |
| 版本 | 文件 FileVersion `2.0.0.0`、ProductVersion `2.0.0`、ProductName `eVideo V2`；应用内显示 `v2.0.0` |
| CA 公钥 | `ca.pem` 1224 B，SHA-256 `f87b8962…2b91`，SHA-1 `63654FF4…0552`，`HasPrivateKey=False`，有效期 2026-12-24→2027-01-23 |

## 3. R4 逐项结果

| 编号 | 结果 | 证据与说明 |
| --- | --- | --- |
| R4-01 安装包核验 | **通过** | 哈希/大小/版本一致；安装程序正常启动并显示安装界面（`screenshots/04*`, `05*`, `10*`；attempt1 `install-01..13.png`） |
| R4-02 首次安装和启动 | **通过（附环境修复说明）** | **未修改镜像上失败并复现两次**：`eVideoWebView2Check.log` = `stage=initial/offline-recheck; result=1; WebView2 Runtime unavailable; HRESULT=0x80070002`；EdgeUpdate 日志 `0x80040902 … code 11 无法创建临时目录`。镜像自带完整 WebView2 159.0.4402.72/.78（各 921 文件），但 `HKLM\…\EdgeUpdate\Clients\{F3017226…}\pv` 与 `ClientState\EBWebView` 仍指向不存在的 158.0.4370.45。**仅访客内**对齐到 159.0.4402.78 后，`checkWebView2.exe` 版本检查与启动探测均 exit 0（`159.0.4402.78`），安装完成（`screenshots/11`），Desktop 启动（startupLauncher→launcher→bun→msedgewebview2），登录界面正常渲染（`screenshots/12`, `31`），无崩溃/白屏，无证书信任错误 |
| R4-03 真实授权登录 | **通过** | 使用正式账号 `evideo-aurora`，密码仅在 CUA 键盘输入中键入（未写入任何脚本/日志/证据；字段全程掩码）。`app.log`：`UNAUTHENTICATING→AUTHENTICATED… → AUTHORIZED/NONE`（00:10:29）。授权库副本：`licenseDevice` 1 行 active、slot 1、`name=eVideo V2 adee8ce1-…`、`platform=win32-x64`；`licenseSession` 1 active；审计 `auth.login` + `device.activate`（actor=user）；`failedAttempts=0`。截图 `screenshots/27`, `36` |
| R4-04 重启恢复 | **通过** | 通过窗口关闭按钮+确认「退出」完全退出（进程清零，`screenshots/37/38`）；从桌面快捷方式重启（`screenshots/39`）；`app.log`：`RESTORING→AUTHORIZED/NONE`（00:12:40），无登录框（UIA 可见 Edit=0），无 TLS 错误；真实 `bun.exe` 进程环境读出 `NODE_USE_SYSTEM_CA=1`（`sandbox/output/42-bun-process-env.json`） |
| R4-05 联网与断网受限 | **失败（受限生效，恢复失败）** | 仅禁用访客网卡（`job60`，适配器 Disabled，TCP=False）。应用在约 20 秒内进入 `RESTRICTED/NETWORK_UNAVAILABLE`（00:22:38），横幅「当前处于受限状态…暂不能修改项目、生成、渲染或使用 AI 创作」，首页/浏览仍可用（`screenshots/52`）。**恢复失败**：重新启用网卡后访客内 `curl --ssl-no-revoke` 200 `ssl_verify_result=0`、.NET 200、TCP=True；三次触发「重试验证」（2 次 UIA Invoke + 1 次真实鼠标点击）并等待 >7 分钟，状态仍为 RESTRICTED，`app.log` 无新迁移，授权库 `lastSeenAt` 停在断网前 00:20:08。**未验证到恢复**，疑似产品缺陷（断网恢复后客户端未恢复授权） |
| R4-06 模型配置 | **通过** | 设置→模型：模型连接/模型目录/默认模型 三页签；「新增连接」抽屉含 连接名称、协议类型（OpenAI · OpenAI Chat Completions）、Endpoint、API Key 入口、测试连接/发现模型/请求设置/保存连接；无崩溃/布局异常（`screenshots/40`）。未填任何真实 Key、未发起真实模型调用；关闭抽屉未保存 |
| R4-07 基本创作流程 | **未通过（未完成）** | 已进入工作区/首页：侧栏 首页/项目/素材/最近项目(0)/新建项目、欢迎区、AI 创作草稿输入框、模型与思考强度设置、选择项目、打开画布；页面切换到模型设置正常。**新建项目未完成**：点击「新建项目」弹出原生文件夹选择器（`screenshots/51`），自动化把路径误落到「文档」→ 应用正确拒绝（「这个文件夹不是空的…」），随后未能用自动化把选择器切到 `C:\EVProjects\r4-demo-project`；未创建/保存项目。属验收未完成，非已证产品缺陷 |
| R4-08 卸载和数据保留 | **通过（静默卸载方式）** | 结束残留进程后运行产品自带 `UninstallNSIS.exe /S`（默认不勾选「同时删除用户数据」），exit 0。移除：`app\`、`UninstallNSIS.exe`、`HKCU\…\Uninstall\local.evideo.desktop.v2.stable`、桌面与开始菜单快捷方式。保留：安装根下 `data\`、`WebView2\`；`%LOCALAPPDATA%\eVideoV2\data` 5 个文件（含 `license\licenseCredentials.json` 882 B、`user-profile.json`、`localModelCatalog\modelCatalog.sqlite`）；项目文件夹保留。未删除任何用户数据（`sandbox/output/70-uninstall-retention.json`） |

## 4. 正式账号与设备槽位

- 仅使用 `evideo-aurora`；`evideo-harbor`、`evideo-lumen` 未登录（`failedAttempts=0`、`lastLoginAt=0`）。
- **占用 1 个设备槽位**（该账号上限 2）：device `7436a4fd-…`，slot 1，active；会话 1 个 active；access token 行数 2（仅哈希，未导出）。
- 过程中有 1 次因输入多一个字符导致的 `INVALID_CREDENTIALS`（00:00:00，`failedAttempts=1`），随后正确输入成功并归零；未锁定账号。
- 未创建账号、未重置密码、未修改授权期限；未使用管理员 Bearer。

## 5. 主机与授权服务保护

`data/host-baseline-before.json` / `-after.json` / `-compare.json` 全部 `equal=true`：

- PID 9544（`127.0.0.1:8092`）与 PID 46032（`192.168.2.90:8443`）：同一进程、同一启动时间（2026-12-23 15:34:14 / 2026-12-24 16:12:17）、命令行与监听不变；健康 https 200 / loopback 200。
- LAN `192.168.2.90` 未变；DHCP 租约 2026-12-24 21:32:37 → 2026-12-25 07:32:37（开工时有效）；默认路由、DNS、hosts 哈希不变。
- 叶证书 `CN=eVideo U5-L3 T2 Internal Test LAN Leaf`，SAN `192.168.2.90, 127.0.0.1`，有效期至 2027-01-07 16:12:04；CA 公钥未变。
- 防火墙三档、宿主用户/机器环境变量、证书存储计数（CurrentUser\Root 62、LocalMachine\Root 55 等）、Git（`V1.0.0.0_dev` @ `aeab5405…`，porcelain 252 行）、Hyper-V（仅 Off 的 A2 VM）、宿主 `%LOCALAPPDATA%\eVideoV2\data`（5 文件）全部不变；宿主未安装/卸载产品。
- 授权数据库未直接改写；仅以只读副本统计（`data/license-db-before.json`、`-after-failed-login.json`、`-after-login.json`、`-after-offline-attempt.json`）。
- Sandbox 已销毁：`vmwp`/`WindowsSandbox*` 进程数 0。

## 6. 访客内环境修复记录（仅一次性访客，不改宿主/不改产品）

1. CA 公钥经 `certutil -user -addstore Root` 装入访客 `CurrentUser\Root`（14→15，仅该存储含 CA；叶证书未入任何存储）；确认框截图 `screenshots/01`。
2. 访客用户变量 `NODE_USE_SYSTEM_CA=1`（HKCU\Environment，Explorer 进程已继承，真实 bun 进程读回=1）。
3. 首次尝试官方 Microsoft Edge WebView2 Evergreen Standalone 安装器（x64，fwlink 2124701，sha256 `3676000d…c8ac`，Authenticode Valid / Microsoft Corporation）——在访客内因 EdgeUpdate `0x80040902 code 11` 未能修复。
4. 对齐访客注册表：`Clients\{F3017226…}` pv、`ClientState\{F3017226…}` pv / EBWebView / UninstallString / LatestRecommendedVersion → `159.0.4402.78`（镜像自带完整运行时）。此后 `checkWebView2.exe --version-only` 与完整启动探测 exit 0。
5. 创建了访客缺失的 `systemprofile\AppData\Local\Temp`（对最终结果无影响，如实记录）。
6. 诊断日志与安装器输出保存在 `sandbox/output/logs/`（含 EdgeUpdate 日志节选，不含凭据）。

## 7. 证据目录

根目录：`verification/evidence/v2-r4-clean-windows-20261224/`

- `report.md`、`summary.json`、`evidence-manifest.json`
- `screenshots/`：CUA 与访客内截图（含 attempt1 `install-13` 失败对话框在 `sandbox/attempt1-webview2-abort/screenshots/`）
- `data/`：宿主基线 before/after/compare、CA/安装包元数据、授权库只读副本统计、脱敏扫描
- `sandbox/`：`.wsb` 配置（attempt1/attempt2）、`input/ca/ca.pem`（公钥）、`output/`（访客写回的 JSON、日志、截图）、`control/`（作业脚本）、`attempt1-webview2-abort/`（作废实例）
- `harness/`：宿主与访客脚本（`captureHostBaseline.ps1`、`runGuestJob.ps1`、`agent-loop*.ps1`、`guest-lib.ps1`、`guest-readProcessEnv.ps1`、`inspectLicenseDbCopy.ts`、`jobs/*.ps1`）

脱敏扫描 `data/redaction-scan.json`：92 个文本文件，密码/`evat_`/`evrt_`/Bearer/私钥块/交付文档标题/管理员令牌环境名 **0 命中**。密码从未写入任何脚本、日志或证据文件。

## 8. 最终判断

```text
EVIDEO_V2_R4_BLOCKED
```

未通过项：**R4-05（断网恢复失败）**、**R4-07（新建项目未完成）**。R4-02 依赖访客内环境修复方可完成，且未修改的 Windows Sandbox 镜像上安装器 WebView2 步骤两次中止，需负责人评估是否属于交付风险。本轮到负责人决策为止，未发放安装包。
