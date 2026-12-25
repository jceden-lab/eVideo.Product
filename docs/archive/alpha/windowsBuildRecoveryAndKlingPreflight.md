# Windows x64 构建恢复与 Kling 首次真实测试前置检查

2026-12-08（上海）｜项目 `eVideo.Product`｜增量恢复与验证记录

## 结论摘要

- Windows x64 stable 桌面完整构建：`PASS`
- 从 stable 归档解包的桌面应用启动：`PASS`
- 模型配置页与 Kling 测试区加载：`PASS`
- 正式 NSIS 离线安装包生成：`PASS`
- NSIS 安装、升级、卸载及干净机验证：`NOT_TESTED`
- Kling 真实连接、真实生成与真实素材上传：`NOT_TESTED`（按授权禁止）
- Codex 本轮未读取或搜索真实 Kling API Key，未调用 Kling 真实 API，未创建真实任务，未产生第三方模型费用。

## 1. 实施前 Git 基线

- 分支：`codex/eVideo-V0.1.0.0`
- HEAD：`8ccaf94c92a19f1fd054f65074c3a1caedc9f9fc`
- HEAD 标题：`feat: 完善 Windows 双包安装与默认外观`
- 工作区：非干净。已有上一轮 Kling 模型配置中心增量改动及未跟踪文件；本轮未清理、回退、切换分支或覆盖这些改动。

## 2. Bun 与构建工具

| 项目 | 结果 |
| --- | --- |
| 系统 PATH Bun | `D:\DevHome\.bun\bin\bun.exe`，`1.3.13`，用于桌面构建会触发编译器路径 panic |
| 项目 Bun | `toonflow/build/desktop/app/dev-win-x64/eVideo-dev/bin/bun.exe`，`1.4.4` |
| 项目 Bun 大小 | `115281496` bytes |
| 项目 Bun SHA-256 | `CB1D8E6564E655E49D30CEAD359750A1CBBD12F42651CAA4B62244D7BD93C244` |
| 项目 Bun Authenticode | `Valid`，签发者 `CN=Codeblog CORP` |
| Electrobun | `2.0.5`，已在 `toonflow/hutch.config.ts` 精确 pin |
| Electrobun core SHA-256 | `AFAE3152B0818B869DF93A7A168D6CDC521F1EB9F512EED36356473C6F6D10BE` |
| Hutch 状态 | cottontail `0.7.3`、Electrobun `2.0.5`、Bun `1.4.4` 均为 `reachable` |
| NSIS | 项目内既有便携工具 `out/toonflowAlphaTools/nsis-3.11/Bin/makensis.exe`，`v3.11` |
| NSIS 来源核对 | 官方 3.11 setup SHA-256 与 Chocolatey verification 文件记录的 `38D49F...D3B0A` 一致 |

stable 归档内的 Bun 与项目开发 Bun 版本、大小、SHA-256 和签名均一致。

## 3. 原始阻断与恢复措施

原始阻断分为三层：

1. 系统 Bun `1.3.13` 在桌面构建中触发编译器路径 panic。
2. `hutch.config.ts` 未固定 Electrobun 版本，Hutch 运行时缓存不完整，外部运行时下载长时间无进展。
3. Hutch 的 `electrobun run --env=stable` 直接执行构建目录里的 `launcher.exe`，该目录不是完整安装布局，弹出 `Application Setup`，提示缺少 `.installer` 文件。该结果属于运行入口失败，不是 stable 构建失败。

恢复措施：

- 不升级或降级项目依赖。
- 在 `toonflow/hutch.config.ts` 精确固定 Electrobun `2.0.5`。
- 使用已核验的官方 Electrobun core，并将其放入项目内运行时缓存。
- 让 Hutch 使用项目内 `.hutch` 缓存，设置 `DASH_RELEASE_OFFLINE=1`，避免构建期间再次访问外部运行时下载。
- 将项目 Bun `1.4.4` 放在构建 PATH 最前，不修改项目正式工具链版本。
- 使用项目内已核验 NSIS 3.11 生成正式 Windows 安装包。
- 为实际启动验证，从 stable 更新归档解包完整应用布局后启动包内 `launcher.exe`；未把自解压壳的失败误报成应用运行成功。

## 4. 最终构建产物

| 产物 | 大小 | SHA-256 |
| --- | ---: | --- |
| `toonflow/build/desktop/artifacts/eVideo-0.1.2-Offline-Setup.exe` | `445462966` | `E25ABD69F3AD4FAC96D4222E9F49461AD2B73C62DA970A6ED766FE7E209ACEFD` |
| `toonflow/build/desktop/artifacts/stable-win-x64-eVideo.tar.zst` | `82196258` | `D67E349CCA9770E118F2C6F0BB4FF68F16EF6C69784E52D0A92E4463100567FC` |
| `toonflow/build/desktop/artifacts/win-x64-eVideo-Setup.zip` | `82627843` | `6D98E6537D2DBA2BEF91795100FD9BF38DA5AA5F078CE6816B810546C6AFE7CC` |
| `toonflow/build/desktop/app/stable-win-x64/eVideo-Setup.exe` | `1307648` | `A65DF17A74D96404FAA35DCAE488FEF84350487130C16EA31AE9E5666B6697E6` |

构建标识：`1zclwlo5xs6cg`；应用版本：`0.1.2`。

NSIS 离线安装包已生成，但当前未配置 `windowsSigningThumbprint`，Authenticode 状态为 `NotSigned`。不能据此认定 Defender 告警或商业分发签名问题已解决。

## 5. 桌面启动与页面验证

验证方法：将 stable 更新归档解包到项目内独立目录，运行包内 `launcher.exe`。

| 项目 | 证据 |
| --- | --- |
| 应用窗口 | `eVideo` 成功显示 |
| 进程 | 包内 `bun.exe`，PID `33364` |
| 运行时版本 | `1.4.4` |
| WebView URL | `http://127.0.0.1:49297/?desktop=1&v=0.1.2&build=1zclwlo5xs6cg#/hello` |
| 监听地址 | `127.0.0.1:49297`，仅回环 |
| 页面导航 | 欢迎页 → 首页 → 账户菜单 → 设置 → 模型 |
| 模型页 | 成功显示 Provider、默认模型和 `Kling Video Omni 4.0 测试`区域 |
| 无 Provider 状态 | 显示“请先保存一个带 API Key 的 Kling 供应商” |
| 无项目状态 | 显示“请先打开或新建一个本地项目，再运行视频测试” |

`hutch electrobun run --env=stable` 本身：`FAIL`。它执行的是构建目录自解压壳，不是完整安装布局；失败信息为安装包不完整、需要 `.installer` 文件。该入口不能作为桌面运行证据。

## 6. Kling 前置检查

### 6.1 连接测试

使用替换后的 `fetch`，API Key 为合成字符串，未访问 Kling：

```json
{"ok":true,"http400":true,"http401":true,"http429":true,"http503":true,"onlyGet":true,"validQuery":true,"createTaskCalls":0}
```

- 固定请求：`GET https://api-beijing.klingai.com/tasks?external_task_ids=evideo-connection-probe`
- 无历史任务、返回 HTTP 200、业务码 0、空任务列表：判连接成功。
- HTTP 400、401、429、5xx：均判失败，并保留 HTTP 状态与可读说明。
- 参数错误不会被误判为成功。
- 只发送 GET，没有调用 `/omni-video/kling-4.0`，未创建生成任务。
- 没有保存 Key 时，连接入口要求先保存或输入 Key；本轮没有真实 Key，因此不会发起真实请求。

### 6.2 凭据

DPAPI 使用随机合成字符串完成 `protect → canOpen → unprotect`：

```json
{"roundtrip":true,"canOpen":true,"cipherLength":372,"syntheticOnly":true}
```

事务恢复数据只读取 Provider ID、任务 ID、状态、用量和费用摘要，不包含 API Key。Renderer 不持有明文 Key，也未直接请求 Kling。

### 6.3 结果下载安全

已实现并完成合成验证：

- 仅接受 HTTPS，且域名必须为 `klingai.com` 或 `kechuangai.com` 的自身或严格子域。
- 拒绝带账号密码、非 443 显式端口、相似域名和域名后缀伪装。
- DNS 解析必须全部为公网地址；任一结果为私网、回环、链路本地、保留地址或特殊 IPv6 地址即拒绝。
- 禁止重定向。
- 60 秒超时。
- 下载上限 100 MB。
- 内容按实际字节检查 MIME，不只信任响应头。

纯函数与 DNS 注入验证：

```json
{"ipCases":21,"badIps":[],"badUrls":[],"privateDnsBlocked":true,"publicDnsAccepted":true}
```

覆盖 IPv4 私网、CGNAT、回环、链路本地、文档/保留地址，以及 IPv6 回环、ULA、链路本地、文档、6to4、Teredo、NAT64 和 IPv4-mapped 私网。

残余风险：当前是“先 DNS 检查、再 fetch 域名”，理论上仍存在 DNS rebinding/TOCTOU。固定供应商域名降低了可利用面，但本轮没有改为 IP 固定连接或自定义 DNS pinning。

### 6.4 任务恢复与 `UNKNOWN`

使用替换后的 `fetch`：

1. 首次 POST 模拟网络中断，进入 `UNKNOWN`。
2. 恢复只查询原任务的 `external_task_ids`。
3. 生成请求次数保持 1，没有自动重提。

```json
{"firstCode":"MEDIA_TASK_UNKNOWN","initialSubmissions":1,"resumeQueries":1,"resumedByExternalId":true,"automaticResubmit":false,"finalPhase":"succeeded"}
```

使用磁盘任务记录模拟应用重启：

```json
{"returnedState":"reconciling","resumed":true,"queriedOriginal":true,"resubmitted":false,"queryMethod":"GET"}
```

本地取消边界已修复：Kling 没有可确认的远端取消接口时，通用取消只停止本地等待，将任务置为 `UNKNOWN` 并提示核对原任务；不再把本地取消误标为远端已取消，也不释放可能已受理任务的费用预占。

```json
{"state":"unknown","notLocallyCancelled":true,"providerPhase":"unknown","resultCode":499}
```

## 7. 构建、类型与回归

| 验证 | 状态 | 说明 |
| --- | --- | --- |
| Web typecheck | `PASS` | `vue-tsc` |
| Server typecheck | `PASS` | `tsc` |
| Desktop typecheck | `PASS` | Bun 1.4.4 |
| Web production build | `PASS` | 仅有既有 Vite 配置和大包警告 |
| Server/MCP build | `PASS` | MCP、FFmpeg worker、sandbox 已生成 |
| Windows stable complete build | `PASS` | Web、节点、MCP、Electrobun 全部完成 |
| NSIS offline package | `PASS` | 445,462,966 bytes |
| Stable archive runtime | `PASS` | 包内 Bun 1.4.4，回环 URL 正常 |
| Model page | `PASS` | Kling 测试区可见 |
| NSIS install/upgrade/uninstall | `NOT_TESTED` | 未在本轮改动系统安装状态 |
| Clean machine | `NOT_TESTED` | 环境未提供 |
| Real Kling API | `NOT_TESTED` | 按授权由负责人执行 |
| Hutch stable run wrapper | `FAIL` | 自解压壳缺少 `.installer` 布局 |

## 8. 修改文件

本轮构建恢复新增或修改：

- `toonflow/hutch.config.ts`：精确 pin Electrobun `2.0.5`。
- `toonflow/apps/server/src/utils/media/generation.ts`：下载域名、DNS/IP、重定向、超时、大小与 MIME 安全补强。
- `toonflow/apps/server/src/utils/media/tasks.ts`：Kling 取消不得冒充远端取消；同步补充 Kling 状态恢复相关验证。
- `docs/windowsBuildRecoveryAndKlingPreflight.md`：本报告。

上一轮 Kling 增量文件仍在工作区，未提交、未回退。详细清单见 `docs/klingVideoOmniImplementation.md`。

`.hutch/`、`build/`、运行时缓存和本地运行状态均属于构建缓存或运行状态，不应提交。

## 9. 验收状态

| 编号 | 状态 | 证据 |
| --- | --- | --- |
| A01 | `PASS` | stable 包内模型页加载 |
| A02 | `PASS` | 合成 Provider 持久化与重读；DPAPI 往返 |
| A03 | `PASS` | 通用目录、协议、静态适配器分层保留 |
| A04 | `PASS` | 快照不返回 Key，Renderer 不直接持有 Key |
| A05 | `PASS` | 桌面宿主同进程解封并交给可信执行层 |
| A06 | `PASS`（协议合成） | Kling 创建/查询/错误/状态封装；真实 API 未调用 |
| A07 | `PASS`（前置） | 连接测试请求与错误分支合成验证 |
| A08 | `PASS`（前置） | 真实生成入口存在；真实调用由负责人执行 |
| A09 | `PASS` | 状态展示与任务状态机合成验证 |
| A10 | `PASS` | `UNKNOWN` 不自动重提，恢复只查原任务 |
| A11 | `PASS`（合成） | 域名/IP/重定向/大小/MIME 安全检查 |
| A12 | `PASS`（实现） | 结果进入项目素材与全局素材按钮；真实视频未验证 |
| A13 | `PASS`（恢复层） | 磁盘任务重启恢复查询且不重提 |
| A14 | `PASS` | Mock 与真实入口明确区分 |
| A15 | `PASS` | 本轮无真实 Key 和真实调用 |
| A16 | `PASS`（本轮范围） | Web/Server/Desktop 类型与构建、stable 启动、模型页回归 |

## 10. 未解决与限制

- 安装包未签名；需要正式签名证书后才能进行可信分发评估。
- 未执行 NSIS 安装、覆盖升级和卸载，也未做干净 Windows x64 机器验证。
- `hutch electrobun run --env=stable` 不是完整安装布局入口，仍会失败；实际运行验证使用了 stable 归档解包。
- 下载安全仍存在 DNS rebinding/TOCTOU 理论窗口。
- Kling 官方没有文档化取消接口；本地取消只能进入待核对。
- 100 MB 媒体上限可能拒绝部分 4K 或长时长结果。
- Kling 参考视频只支持公开 HTTPS URL。
- 真实 Kling 鉴权、连接、提交、轮询、下载、预览和素材保存尚未验证。

## 11. 负责人首次真实 Kling 测试

1. 使用本轮 `eVideo-0.1.2-Offline-Setup.exe` 在隔离测试机安装；若需分发，先完成签名和干净机验证。
2. 启动应用，打开或新建一个本地合成项目。
3. 进入“设置 → 模型 → 新增供应商”，选择 `Kling Video API`。
4. 确认 Endpoint 为 `https://api-beijing.klingai.com`，输入负责人自己的真实 API Key 并保存。
5. 点击“测试真实连接”。该请求只查询观察任务，不创建生成任务；检查 Provider、Endpoint、耗时、HTTP/业务码和说明。
6. 在 Kling 测试区选择该项目与供应商，使用合成提示词、3–5 秒、较低分辨率。
7. 点击“提交真实生成”，阅读并确认费用提示。
8. 观察 `SUBMITTED/RUNNING/UNKNOWN/SUCCEEDED/FAILED`。出现 `UNKNOWN` 时只点击“查询任务”，不要新建任务。
9. 成功后检查视频预览、供应商任务 ID、用量和费用；保存到素材库。
10. 完全退出并重开应用，回到模型页查询同一任务，确认恢复后仍只查原任务。

记录真实测试证据时不要保存 API Key、认证 Header、完整敏感素材或不必要的供应商响应正文。
