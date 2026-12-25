# EVIDEO-V2-R4-FIX · 断网恢复修复与项目创建补验

执行日期：2026-12-25（+08:00）｜执行环境：**开发机**（非干净 Windows 镜像）

```text
EVIDEO_V2_R4_FIX_COMPLETE_WITH_LIMITATIONS
```

> 本轮只处理 R4-05 与 R4-07，不代表 R4 整体通过，也没有重建或发放正式安装包。R4-05 的修复与自动化回归完成，真实 Desktop GUI 在隔离回环授权端点断连/恢复下通过；R4-07 的真实 Desktop GUI 创建、保存、正常退出、重启重开通过。因本轮使用开发机开发构建、以隔离回环端点停机/恢复模拟不可达，并发生一次旧构建工作区生成物写入，状态保守标为 `COMPLETE_WITH_LIMITATIONS`，等待负责人审阅。

## 1. 开工基线

| 项 | 结果 |
| --- | --- |
| 分支 / HEAD | `V1.0.0.0_dev` / `aeab5405adaf485846fe57a980b515734db00d8e`（ahead 9） |
| 工作区 | 开工前已脏：252 行 porcelain，124 个已跟踪修改、128 个未跟踪、0 暂存；未假设干净、未 reset/clean/restore/checkout/commit/push |
| 并发写入 | 无 Git lock；目标授权文件 mtime 停在 12-22/12-23；未发现其他开发者正在修改相同源码 |
| 正式授权服务 | PID 9544（`127.0.0.1:8092`）与 PID 46032（`192.168.2.90:8443`）始终存活，健康 200；未停止、重启或修改 |
| 原安装包 | `out/u5l4FinalBuild/run-20261224-165922/artifacts/v2/eVideo-V2-Setup-2.0.0-Offline.exe`，445,668,301 B，SHA-256 `fff93b7cb708c5a00ece4fd425986b575e7cdcf2f3a165091be1f84fd22d35b6` |
| 原 R4 证据 | 目录完整；`verify-manifest`：`ok=true`，checked 160，missing/mismatched/extra 均为 0 |
| 可复用隔离环境 | Windows Sandbox 功能为 Disabled、旧实例已销毁；唯一旧 A2 VM 未启动未改动，因此本轮真实 GUI 在开发机隔离开发构建上执行 |

详见 `data/preflight.json`、`data/original-r4-manifest-verification.txt`。

## 2. R4-05 断网恢复

### 2.1 根因

状态迁移表本身允许 `RESTRICTED -> AUTHORIZED`，网络失败也只进入可恢复的 `RESTRICTED / NETWORK_UNAVAILABLE`，并未清除 Refresh Token。真正缺陷在验证链路的活性：

1. 所有验证/刷新/登录共用一个串行 `run()` 队列（`licenseController.ts:87-91`）。
2. HTTP 请求只靠协作式 `AbortController` 超时（`licenseClient.ts:120-163`）；底层 `fetch`/读响应在网卡切换后的半开连接上若不结算，任务永不返回，后续定时验证和手动重试验证全部排队卡死。
3. 授权请求复用 keep-alive 连接，网卡切换后可能继续复用失效连接；源码没有传输重建。
4. 定期验证 interval 被 `unref()`，且 WebView 没有 `online` 恢复触发；进入受限后受保护操作又按设计直接拒绝、不探测网络。
5. 手动重试没有前端在途保护，重复点击会堆叠任务；失败只记录迁移、不记录每次验证错误。

R4 现场与该链路吻合：受限已生效、外部 TCP/HTTPS 已恢复，但三次重试和 >7 分钟等待都没有新迁移。旧 R4 没有主进程每次请求耗时日志，无法进一步区分“底层 fetch 不结算”与“定时器未触发”，因此本轮同时封住两者。

### 2.2 修改文件与内容

| 文件 | 最小修复 |
| --- | --- |
| `toonflow/apps/desktop/src/license/licenseClient.ts` | 对完整请求加 `Promise.race` 硬截止；即使 `fetch` 忽略 Abort 也必定返回 `timeout` 释放队列；授权请求加 `connection: close` 避免复用切换前的 keep-alive 连接；迟到结果被丢弃 |
| `toonflow/apps/desktop/src/license/licenseController.ts` | 定时器移除 `unref()` 保持活性；`verifyNow()` 单飞合并；失败日志只输出 `kind/status/errorCode` 脱敏信息 |
| `toonflow/apps/web/src/stores/license.ts` | 监听 WebView `online`：仅在 `RESTRICTED/NETWORK_UNAVAILABLE` 时发起真实验证，不直接放行；增加 `licenseVerifyPending` 防重复点击 |
| `verification/desktopLicenseAcceptance.test.ts` | 新增 3 个 R4-05 回归测试；测试夹具增加 `requestTimeoutMs` 选项 |

未改授权服务器、数据库结构、账号、设备槽位、TLS 或状态放行条件；恢复 `AUTHORIZED` 仍必须先收到服务端成功响应并更新 `verifiedAt`。

### 2.3 自动化测试

锁定 Bun 1.4.4，全部 exit 0：

| 测试文件 | 结果 |
| --- | --- |
| `verification/desktopLicenseAcceptance.test.ts` | **11 pass / 0 fail**（原 8 + 新增 3） |
| `verification/desktopLicense.test.ts` | **28 pass / 0 fail** |
| `verification/desktopLicenseGateway.test.ts` | **2 pass / 0 fail** |
| Desktop typecheck | exit 0 |
| Web typecheck | exit 0 |

新增用例覆盖：fetch 忽略 Abort 且永不结算时硬截止释放队列、失败后再次重试成功、仅靠定时器在恢复后自动验证并完成两轮断网/恢复循环、恢复后手动重试验证、真实服务端禁用账号后保持 `RESTRICTED / USER_DISABLED` 不误恢复。原有 A–G 用例继续覆盖无离线宽限期、真正会话失效清理凭据等。输出见 `test-results/`。

### 2.4 真实 Desktop GUI 验证

环境：开发机、隔离开发构建 `dev-win-x64/eVideoV2-dev`、隔离 `TOONFLOW_DATA_DIR`/`LOCALAPPDATA`/WebView2 目录、独立临时回环授权库与合成账号 `r4fix-local-user`。**未使用三个正式账号，未接触正式授权服务/数据库。**

网络不可达模拟方式：只停止/重启本轮自建的 `127.0.0.1:18092` 合成授权服务，使客户端真实收到连接失败；未改宿主机网卡、防火墙、路由、DNS、IP 或环境变量。它不是操作系统网卡切换，这是本轮验证边界。

| 阶段 | 时间（+08:00） | 观察 |
| --- | --- | --- |
| 合成账号登录 | 09:45:40.362 | `AUTHENTICATING -> AUTHORIZED/NONE` |
| 第一轮端点停机 | 09:46:50.175 | 停止本轮隔离服务，端口关闭 |
| 自动检测不可达 | 09:48:10.368 | 定时验证真实失败；`AUTHORIZED -> RESTRICTED/NETWORK_UNAVAILABLE`；横幅/重试按钮可见 |
| 停机期间再次定时验证 | 09:50:40.367 | 日志新增 `授权验证失败：network`，证明定时器没有永久停止 |
| 端点恢复 | 09:52 左右 | 重启同一隔离服务/同一临时库 |
| **自动恢复（不点击）** | **09:53:10.395** | `RESTRICTED/NETWORK_UNAVAILABLE -> AUTHORIZED/NONE`；横幅消失 |
| 第二轮端点停机 | 09:53:34.703 | 再次停止同一隔离服务 |
| 再次受限 | 09:55:40.371 | `AUTHORIZED -> RESTRICTED/NETWORK_UNAVAILABLE` |
| 端点恢复并手动点击 | 09:56:05.662 | 恢复服务后在真实窗口点击「重试验证」；`RESTRICTED -> AUTHORIZED/NONE` |
| 重启恢复 | 09:58:53.194 | 正常退出后重启，DPAPI 凭据恢复 `AUTHENTICATING/RESTORING -> AUTHORIZED/NONE` |

**真实服务器验证证据**：隔离授权库 `licenseDevice.lastSeenAt` 在登录时为 `09:45:39.920`，自动恢复时更新为 `09:53:10.371`，手动重试恢复时更新为 `09:56:05.642`；两次分别与客户端迁移相差约 24 ms / 20 ms。会话保持 1 个 active，设备 active、slot 1。恢复来自服务端成功响应，不是客户端自行改状态。详见 `data/desktop-app-log.txt`、`data/isolated-license-state-after.json`、`data/desktop-recovery-observations.json`、截图 `02/03/05/06`。

## 3. R4-07 项目创建、保存、重新打开

目标 `C:\EVProjects\r4-demo-project` 开工时不存在；先确认不存在后创建为空目录（0 项），未覆盖/删除任何已有数据。

| 步骤 | 结果 |
| --- | --- |
| 启动 Desktop / 授权 | 隔离开发构建真实窗口；合成账号 `AUTHORIZED` |
| 进入新建项目 | 点击侧栏「新建项目」，出现原生 `选择文件夹` 对话框 |
| 原生选择器明确选目录 | 在对话框「文件夹」输入框填入 `C:\EVProjects\r4-demo-project`，点击「选择文件夹」；对话框关闭，应用回到主窗口并进入 `/workspace` |
| 项目创建 | 提示/页面进入 `r4-demo-project` 工作区；侧栏「最近项目 (1)」；工程概览显示故事/角色/场景/镜头/素材均空 |
| 保存 | 在真实画布添加文本节点并粘贴合成文本 `R4-07 合成保存验证`；等待防抖后磁盘 `画布1.json` 从 118 B 更新为 1,910 B，新增 `assets/455d.../content.md` 24 B 含该文本 |
| 正常关闭 | 点击窗口关闭 → 应用内「退出 eVideo V2」→「退出」；窗口和本轮进程退出 |
| 重新启动/打开 | 重启后侧栏仍显示「最近项目 (1)」；点击 `r4-demo-project` 回到 `/workspace`；切到画布，节点与 `R4-07 合成保存验证` 文本仍在 |
| 落盘确认 | `project.json` 318 B、`画布1.json` 1,910 B、2 个 `content.md`；`project.json` 为 `format=eVideoProject`、`schemaVersion=1`、`revision=1`、UUID id、空 story/characters/scenes/shots/assets；重开后 revision 未回退 |

证据：`data/project-summary.json`、`data/project-created/`、`data/settings-stores-summary.json`、截图 `07/08/09`。

附注：粘贴创建第二个文本节点时 `app.log` 记录一次非阻断 `EEXIST: mkdir ...\assets`；节点内容实际落盘、重开后可见。该现象不在本轮修复范围，建议另开工单跟踪。

## 4. Git 与构建

- 分支/HEAD 未变：`V1.0.0.0_dev` @ `aeab5405adaf485846fe57a980b515734db00d8e`，ahead 9。
- 未 commit、未 push、未暂存；最终 porcelain 253 行（开工 252，新增本证据目录 1 条未跟踪）；仍为原有脏工作区。
- 本轮产品/测试改动 4 个文件：上表 3 个产品文件 + `verification/desktopLicenseAcceptance.test.ts`；哈希与修改前后对照见 `data/changed-files-this-round.json`。
- **未构建正式安装包，未覆盖原安装包**；原安装包 SHA-256 复核仍为 `fff93b7c...22d35b6`。
- 为真实 GUI 验证仅构建隔离开发验证包（非交付包）：`bun apps/desktop/scripts/build.ts dev --profile v2`，Bun 1.4.4 / Electrobun 2.0.5，源码 HEAD 同上且 dirty；构建副本来自 R4 固定工作区快照并叠加本轮 3 个修复文件（哈希一致）。输出为 `dev-win-x64/eVideoV2-dev`，无安装包 SHA；运行树已在证据导出后清理。记录见 `data/dev-build-record.json`。

### 4.1 构建副本写入偏差（必须报告）

第一次隔离构建尝试在副本中用目录联接复用依赖，插件构建沿联接把生成物写回旧构建工作区 `out/u5l4FinalBuild/run-20261224-165922/workspace/toonflow`。发现后立即停止本轮构建及子进程，改用完整保留符号链接的独立副本重建。

受影响：旧工作区 `toonflow/build/{ext,nodes}` 与 `toonflow/data/{ext,nodes}` 下 **30 个生成 bundle** 被重写；清单/哈希见 `data/incidental-old-build-workspace-writes.json`。原安装包、`artifacts/`、`verify/`、原 R4 证据、源码、授权服务均未改动；未尝试回滚旧生成物。此偏差不影响本轮测试/安装包哈希，但属于应披露的构建隔离事故。

## 5. 保护状态

- **授权服务**：PID 9544 / 46032 启动时间、命令行、监听端口与健康 200 均未变；最终仍 200。
- **正式账号/槽位**：本轮没有登录、创建、改密、延期、撤销或清理任何正式账号；`evideo-aurora` 槽位状态保持 R4 基线（未新增占用），另两个账号未触碰。临时服务使用独立合成租户/用户/数据库，已随运行树删除。
- **宿主机保护**：与 R4 后基线语义比较，受保护进程、监听、健康、防火墙、宿主环境变量、证书存储计数、默认路由、hosts 哈希、DNS、IPv4、安装包、host V2 数据、Hyper-V 列表、Sandbox 进程均相同（`data/host-protection-compare.json`）；DHCP 租约在本轮开始前已正常续租，IP 未变。未改证书存储/环境变量/防火墙/网络配置。
- **清理**：本轮开发应用、构建进程、隔离授权服务均退出；端口 18092 未监听；`out/r4FixValidation/run-20261225-0925` 整个运行树已删除；`C:\EVProjects\r4-demo-project` 按 R4-07 作为合成验收项目保留供负责人查看。原 R4 manifest 最终复核仍 `ok=true`（160/160）。
- **脱敏**：截图左下角随仓库内置示例 profile 显示的个人信息区已统一遮盖；证据不含正式账号密码、Bearer、管理员令牌、API Key、CA 私钥、Refresh/Access Token 或授权数据库原件。脱敏扫描结果见 `data/redaction-scan.json`。

## 6. 证据目录

`verification/evidence/v2-r4-fix-20261225/`

- `report.md`、`summary.json`、`evidence-manifest.json`
- `screenshots/`：授权首页、断网受限、自动恢复、手动恢复、项目工作区、画布保存、重开画布（均脱敏）
- `data/`：基线/哈希/恢复观测/隔离库摘要/项目快照/宿主保护比较/事故清单/脱敏扫描
- `test-results/`：授权验收、控制器、网关测试与 Desktop/Web typecheck 输出
- `harness/`：本轮隔离启动、服务重启、截图脱敏、宿主比较辅助脚本

`evidence-manifest.json` 由锁定 Bun 1.4.4 的 `verification/evideoVerify.ts seal` 生成，随后以 `verify-manifest` 只读复核。

## 7. 最终状态

```text
EVIDEO_V2_R4_FIX_COMPLETE_WITH_LIMITATIONS
```

待负责人审阅。未宣称 `EVIDEO_V2_R4_ACCEPTED`；未启动后续发布、升级回退、真实模型或正式安装包流程。
