# EVIDEO-V2-FINAL-DELIVERY · 最终测试安装包更新与交付

执行日期：2026-12-25（+08:00）｜执行环境：**开发机**（负责人电脑，非独立干净物理机；验证用一次性 Windows Sandbox）

```text
EVIDEO_V2_FINAL_TEST_BUILD_COMPLETE_WITH_LIMITATIONS
```

> 结论先行：已基于 R4 修复成果重建 Windows x64 离线安装包（`2.0.0`），完成用户可见文案收口、用户指南更新、隔离构建、包内独立复核，以及一次性 Windows Sandbox 内的安装/启动/登录页/模型页/授权连通/正常退出验证。因**未使用任何正式账号**，新包在干净环境中的「新建项目、保存、重新打开」未能验证（未登录为仅浏览），故状态保守标为 `WITH_LIMITATIONS`，等待负责人审阅与发放决定。未 commit、未 push、未发放账号信息。

## 1. 最终交付物

| 项 | 值 |
| --- | --- |
| 安装包路径 | `out/finalTestBuild/run-20261225-105215/artifacts/v2/eVideo-V2-Setup-2.0.0-Offline.exe` |
| 版本 | `2.0.0`（FileVersion `2.0.0.0`，ProductVersion `2.0.0`，ProductName `eVideo V2`） |
| 文件大小 | **445,653,046 字节** |
| SHA-256 | **`cd95b8e3b14fa25031012ccd79f46bedad3a4e98e36101dbc85b9ebed8c4d4c8`** |
| 签名 | NotSigned（未配置 `windowsSigningThumbprint`） |
| identityHash | `70ea6da8847447fae4d208983f6e42c94a9dbe2a7d1cb09f988c41a19d888c27`（与旧包一致） |
| distributionLabel（仅 build.json） | `V2.0.0 Internal Test Build` |
| licenseEnvironment | `internal-test` |
| 授权服务 URL | `https://192.168.2.90:8443` |
| 包内 `licenseService.json` | 136 B：`{"schemaVersion":1,"environment":"internal-test","serviceUrl":"https://192.168.2.90:8443","verifyIntervalSeconds":300}`（唯一一份，位于 `eVideoV2/Resources/app/resources/licenseService.json`） |
| 构建时间 | 2026-12-25 10:53:37 → 11:02:03（+08:00），退出码 0 |

原 R4 安装包未改动：`out/u5l4FinalBuild/run-20261224-165922/artifacts/v2/eVideo-V2-Setup-2.0.0-Offline.exe`，445,668,301 B，SHA-256 `fff93b7cb708c5a00ece4fd425986b575e7cdcf2f3a165091be1f84fd22d35b6`（复核一致）。

## 2. 开工保护检查

| 项 | 结果 |
| --- | --- |
| 分支 / HEAD | `V1.0.0.0_dev` / `aeab5405adaf485846fe57a980b515734db00d8e`（ahead 9） |
| 工作区 | 开工前已脏：254 行 porcelain（124 已跟踪修改、130 未跟踪、0 暂存）；未假设干净，未 reset/clean/restore/checkout/rebase/merge/commit/push |
| 并发写入 | 无 Git lock；`toonflow/` 最近写入停在 2026-12-25 09:24:48（上一轮 R4 修复）；未发现其他开发者同时修改目标文件 |
| R4 修复文件 | `licenseClient.ts`(10,123 B) / `licenseController.ts`(20,036 B) / `web stores/license.ts`(5,409 B) / `verification/desktopLicenseAcceptance.test.ts`(36,666 B) 均在位 |
| 授权服务 | PID 9544（`127.0.0.1:8092`，启动 2026-12-23 15:34:14）与 PID 46032（`192.168.2.90:8443`，启动 2026-12-24 16:12:17）全程存活，健康 200；未停止/重启/修改 |
| 原始证据 | `v2-r4-fix-20261225` manifest `ok=true`（40/40）；`v2-r4-clean-windows-20261224` manifest `ok=true`（160/160） |
| Sandbox | Windows Sandbox 功能 Enabled，旧 Hyper-V VM `eVideoA2Offline-20261208` 保持 Off 未启动 |

详见 `data/preflight.json`、`data/host-baseline-before.json`、`data/original-r4*-manifest-verification.txt`。

## 3. 产品文案最终收口

只改用户可见文案，不改功能逻辑；未删除第三方版权/许可声明、开发工具或自动化测试夹具。

| 文件 | 旧文案（节选） | 新文案 |
| --- | --- | --- |
| `apps/web/.../settings/panels/about/index.vue` | `{productName} · Windows 内测版 · v{version}` | `{productName} · Windows 桌面版 · v{version}` |
| 同上 | `…本内测版不代表上游官方发行。` | `…eVideo V2 是独立发行版本，不代表上游官方发行。`（保留 Toonflow 著作权声明） |
| `.../modelCatalog/catalogPanel.vue` | `当前内测开放：对话、识图…转写与音频生成尚未开放。` | `当前支持：对话、识图…转写与音频生成暂未支持。` |
| `.../modelCatalog/catalogPreview.ts` | `Kling 真实连接测试只能在 Windows 桌面内测版中执行。` 等 3 条 | `Kling 连接测试只能在 Windows 桌面版中执行。` 等 3 条 |
| `apps/web/src/pages/hello/index.vue` | `eVideo Windows 内测版 · 本地创作` | `eVideo · 本地创作` |
| `apps/web/src/pages/home/index.vue` | `●　Windows 内测版` | `●　Windows 桌面版` |
| `apps/web/src/pages/home/pages/home/index.vue` | `…内测期间不使用云端生成。` | `…内容全部在本机处理，不上传云端。` |
| `.../agent/creativePlanCard.vue` | `有步骤被当前内测版本的执行策略阻止…` | `有步骤被当前版本的执行策略阻止…` |
| `apps/web/src/lib/projectContentModel.ts` | `当前内测版本尚未开放真实图片和视频生成…`（2 处） | `当前版本尚未开放真实图片和视频生成…` |
| `apps/desktop/src/index.ts` | `eVideo 内测版不提供自动更新` | `eVideo 当前版本不提供自动更新` |
| `apps/desktop/src/connection.ts` | `eVideo 内测版只提供本地创作，未开放此功能` | `eVideo 仅提供本地创作，未开放此功能` |
| `apps/desktop/installer/installer.nsi` | `${appName} 内测版只允许安装到自己的默认目录。` | `${appName} 只允许安装到自己的默认目录。` |
| `apps/server/src/utils/media/generation.ts` | `本机内测只允许执行已注册的静态媒体适配器` | `本机只允许执行已注册的静态媒体适配器` |
| `packages/assets/defaultUserProfile.json` | `王天古 / wangtg@edensoft.com.cn / eVideo 测试团队 / 产品体验人员` | `本地用户 / local-user@evideo.local / eVideo / 本地创作者` |

- 字典：`zhCn.json`、`en.json`、`messageSources.json` 仅做 11 组键的**外科式改名**（键数不变：zhCn 5857、en 4921、messageSources 5857）；未整表重抽（`extract` 会产生 94 个与本轮无关的存量键churn，已放弃并还原）。
- 内置示例资料（`defaultUserProfile.json`）是**首个构建后**在 Sandbox 侧栏发现的残留测试身份（`eVideo 测试团队 · 产品体验人员`），已在最终构建前修正并重新出包。
- 断言旧文案的 3 处验证断言同步更新（`verification/rr30PreReleaseProductClosure.test.ts` 2 处、`verification/m4BrandCopyI18n.test.ts` 1 处），其余测试未改。
- 保留不动：第三方版权/许可证（`toonflow/LICENSE`、about 页 Toonflow MIT/启动动画声明）、`distributionLabel`（仅 build.json）、代码注释中的内部用语、测试夹具与合成模型标注（仅测试路径可见）。

## 4. 隔离构建

- **隔离方式**：全新 `robocopy /SL` 全量副本 → `out/finalTestBuild/run-20261225-105215/workspace/toonflow`（2.41 GB，143,675 文件，3,382 个相对符号链接全部保留，**0 个链接逃出副本根**；无任何指向旧工作区/旧构建副本的目录联接）。未复用 `out/u5l4FinalBuild/workspace`（上轮事故副本）。主 `toonflow/` 全程只读。
- **命令**（工作目录 = 副本）：`bun apps/desktop/scripts/build.ts package --profile v2 --license-environment internal-test --license-service-url "https://192.168.2.90:8443"`
- **环境**：PATH 首项 `D:\DevHome\.bun\versions\1.4.4`；`DASH_RELEASE_OFFLINE=1`；`eVideoInstallerVariants=offline`；`HUTCH_HOME=<副本>/.hutch`。
- **工具**：bun 1.4.4 / bunRuntime 1.4.4 / electrobun 2.0.5 / NSIS v3.13。
- **结果**：exit 0，505.8 s；NSIS 断言 `最终安装包授权配置断言通过：eVideoV2/Resources/app/resources/licenseService.json（136 字节）`。日志 `test-results/build-final.stdout.log`、`build-final.stderr.log`（仅未签名提示与 Vite 提示）。
- **构建记录**：`data/build-record.json`、`data/stable-win-x64-build.json`（commit `aeab5405…`，dirty=true，dirtyCount=256）。
- **首个构建已作废**：`out/finalTestBuild/run-20261225-102419`（445,634,696 B，`5ef726fe…60d1602`）在 Sandbox 验证中发现侧栏仍显示测试团队资料，已修正文案后重新构建；该目录与 `sandbox-build1-superseded/` 保留作过程证据，**不得发放**。

### 4.1 包内独立复核（从最终 exe 抽取 `self-extraction\installerPayload.tar`，7-Zip）

- 成员 1,822 项；`licenseService.json` 恰 1 份（136 B，内容见 §1）；`version.json` = `{"version":"2.0.0","hash":"rhcqvxc69irk","channel":"stable","baseUrl":"","name":"eVideoV2","displayName":"eVideo V2","identifier":"local.evideo.desktop.v2"}`。
- 成员名扫描：`licenseServer`=0、`*.sqlite*`=0、`*.pem/*.key/*.pfx/*.p12`=0、`bun.exe`=0（离线包由 NSIS 前置件释放运行时）。
- 文本扫描（`data/package-binary-text-scan.json`）：旧内测/测试身份文案 10 项全部 **0**（`Windows 内测版`、`当前内测开放`、`eVideo 测试团队`、`产品体验人员`、`王天古`、`wangtg@edensoft.com.cn` 等）；新正式文案均 >0；`EV_LICENSE_ADMIN_TOKEN`/`EV_LICENSE_DATA_DIR`/`license.sqlite`/`adminToken`/`BEGIN PRIVATE KEY`/私有 CA 主体串均为 0；`192.168.2.90` 恰 1 次（即包内配置）。
- **R4-05 修复已在包内**（`data/package-r4fix-presence.json`）：`connection:"close"`=1、`verifyNow`=2、`NETWORK_UNAVAILABLE`=4、web `addEventListener(\`online\`…)` 恢复监听=1、`state===\`RESTRICTED\`&&…NETWORK_UNAVAILABLE`=1。

## 5. 新包安装验证（一次性 Windows Sandbox）

环境：全新一次性 Windows Sandbox（x64，8 GB，访客 `ADEE8CE1-758C-4\WDAGUtilityAccount`）；映射仅：脚本(只读)、**新包 artifacts**(只读)、CA 公钥(只读)、官方签名 WebView2 安装器(只读，仅访客内环境修复)、output/control(读写)。未映射账号文档、授权库、宿主配置/证书/环境变量。访客内无宿主痕迹（`E:\Project_ED`=False、`C:\Users\love_`=False 等）。访客内重算安装包 SHA-256 = `cd95b8e3…4d4c8` ✅。

| # | 验证项 | 结果 | 证据 |
| --- | --- | --- | --- |
| 1 | 安装包正常启动 | **通过** | 安装器窗口正常出现；`eVideo V2 已经成功安装到本机`；安装目录含 app/data/WebView2/uninstall.exe 等 |
| 2 | WebView2 检查通过 | **通过（需访客内环境修复）** | 未修改镜像存在与 R4 相同的镜像缺陷（EdgeUpdate `pv=158.0.4370.45`，实际文件 159.0.4402.72/.78）。仅在一次性访客内对齐注册表后，安装器自带 `checkWebView2.exe --version-only` exit 0、完整启动探测 exit 0（159.0.4402.78，navigationAndScript 通过） |
| 3 | Desktop 正常启动 | **通过** | startupLauncher→launcher→bun→msedgewebview2；窗口 `eVideo V2`（120,32,1400,706）；`app.log` 桌面进程启动 / 桌面服务 `http://127.0.0.1:59595` |
| 4 | 登录页面正常显示 | **通过** | 模态框「登录 eVideo V2 账号」：账号/密码/登录/稍后登录（仅浏览）+ 脚注；UIA 文本已记录 |
| 5 | 模型配置页面正常显示 | **通过** | 设置→模型：新文案「当前支持：对话、识图…暂未支持。」、模型连接、新增连接；设置→关于：`eVideo V2 · Windows 桌面版 · v2.0.0`；侧栏：`本地用户 / local-user@evideo.local / eVideo · 本地创作者`（截图 03/04/05） |
| 6 | 新建项目、保存、重新打开 | **未验证（限制）** | 未使用正式账号 → 客户端保持 `UNAUTHENTICATED`（仅浏览，横幅「尚未登录…只能浏览本地作品」）。点击「新建项目」弹出原生「选择文件夹」选择器；自动化无法确认该原生对话框（UIA 不暴露确认按钮；SendKeys 输入路径后点击/回车均未提交；最终 WM_CLOSE 取消，`app.log` 记录 `File dialog cancelled or no selection made`），`C:\EVProjects\final-demo` 保持为空。该项上次在隔离开发构建 + 合成账号下通过（R4-07），本轮未在干净包内复验 |
| 7 | 授权服务连接正常 | **通过** | 访客仅信任 CurrentUser\Root 中的负责人 CA + `NODE_USE_SYSTEM_CA=1`；`curl --ssl-no-revoke` 200 `ssl_verify_result=0`；.NET 健康 200；**打包客户端真实往返**：用不存在的合成用户名 `evideo-synthetic-probe` 提交登录 → `app.log`：`UNAUTHENTICATED/NOT_AUTHENTICATED -> AUTHENTICATING/AUTHENTICATING -> UNAUTHENTICATED/INVALID_CREDENTIALS`，界面显示「账号或密码不正确。」 |
| 8 | 应用正常退出 | **通过** | 点窗口关闭 → 应用内确认「退出」→ 窗口与 eVideo/launcher/bun/msedgewebview2 进程全部消失 |

证据：`screenshots/01..07`、`data/guest-*.json`、`data/guest-app-log.txt`、`data/verification-observations.json`、`sandbox/`（wsb、control、output）。

## 6. 账号保护

- **未使用任何正式账号**（`evideo-aurora` / `evideo-harbor` / `evideo-lumen` 均未登录、未改密、未延期、未撤销、未重置设备槽位）。账号文档未读取、未复制进仓库。
- 授权连通性用**不存在的合成用户名** `evideo-synthetic-probe` + 一次性假口令探测：服务端按未知用户返回 401 `INVALID_CREDENTIALS`，不创建账号/设备/会话，不累加任何正式账号的失败计数（服务端未知用户分支直接抛错）。
- 因此三个账号的设备槽位与到期时间（`2026-12-31 16:57:00 Asia/Shanghai`）**均未变化**。

## 7. 用户指南（`docs/eVideoV2UserGuide.md`）

- 已更新 §8 安装包信息：文件大小 `445,653,046 字节`、SHA-256 `cd95b8e3…8c4d4c8`，并注明「2026-12-25 重新构建，含断网恢复修复与正式产品文案，版本号仍为 2.0.0」。
- 已覆盖核对：安装与首次登录、账号与设备数量限制、Provider/API Key/模型配置、联网验证与断网受限、本地存储位置、卸载与数据保留、版本与哈希。
- §10 反馈渠道**占位符已删除**：改为「由负责人在发放安装包时一并告知（本说明不列出具体联系方式）」；文末新增**明确标注的「负责人交付前必读」**段落，说明目前没有真实联系人或群组、请负责人补全并删除该段，且不得向测试人员给出示例联系方式。

## 8. Git 与工作区

- 分支/HEAD 未变：`V1.0.0.0_dev` @ `aeab5405adaf485846fe57a980b515734db00d8e`，ahead 9；未 commit、未 push、未暂存。
- porcelain 254 → **256** 行（已跟踪修改 124→126，未跟踪 130，暂存 0）；未 reset/clean/restore/checkout/rebase/merge。
- 本轮改动 **18 个文件**（15 已跟踪 + 3 未跟踪）：12 个用户可见文案文件（web 8、desktop/安装器 3、server 1）+ 3 个 i18n 字典 + `defaultUserProfile.json` + 2 个验证断言文件；清单与哈希见 `data/changed-files-this-round.json`、`data/copy-edits-source.json`。

## 9. 宿主保护

`data/host-baseline-before.json` / `-after.json` / `-compare.json`：授权服务进程/启动时间/监听/健康、原始安装包哈希、网络（默认路由/DNS/hosts）、防火墙三档、证书存储计数、用户/机器环境变量哈希、`%LOCALAPPDATA%\eVideoV2` 数据文件、`local.evideo.desktop.v2` 安装目录、Hyper-V 列表、Sandbox 状态 **全部 equal=true**。宿主未安装/卸载产品、未改防火墙/证书/环境变量/网络。

## 10. 已知限制

1. **第 6 项未验证**：未使用正式账号，干净包内无法验证「新建项目、保存、重新打开」；该项上次在开发构建 + 合成账号下通过（R4-07），本轮未复验。若负责人要求干净包内通过，需批准使用 1 个正式账号（将占用其 1 个设备槽位）后重跑该步骤。
2. **Windows Sandbox 镜像 WebView2 注册表陈旧**：未修改镜像上安装器 WebView2 检查会失败（与 R4 相同）；本轮在一次性访客内做同一修复后通过。属镜像缺陷而非包缺陷，但提示测试机需已正确安装/注册 WebView2 Runtime。
3. 验证环境为开发机上的 Windows Sandbox，非独立干净物理机。
4. 除英文外其余 21 份语言字典仍保留改名前的旧键（不再被引用）；新键在非中/英语言按既有策略回退英文。
5. `distributionLabel` 仍为 `V2.0.0 Internal Test Build`，仅存在于 `build.json`，不出现在用户界面。
6. 反馈渠道需负责人补全（见 §7）。
7. `zhCn.json`/`messageSources.json` 未用 `extract` 全量重抽，存量陈旧键维持原样（非本轮引入）。
8. 安装目录内既有辅助文件 `闪退请双击我兼容运行.bat` 未在本轮评估范围内。

## 11. 证据目录

`verification/evidence/v2-final-test-build-20261225/`

- `report.md`、`summary.json`、`evidence-manifest.json`
- `screenshots/`：07 张（仅浏览提示、首次导览、首页侧栏本地用户、模型设置、关于页、原生文件夹选择器、退出前）
- `data/`：preflight、宿主 before/after/compare、构建记录、隔离副本校验、包内授权配置/版本/成员清单、二进制文本扫描、R4 修复特征、验证观测、脱敏扫描、改动清单、guest 环境与日志
- `test-results/`：文案与回归测试、Desktop/Web typecheck、最终构建日志
- `harness/`：宿主/访客脚本与 job（含本机基线采集、隔离副本 staging）
- `sandbox/`：最终包 `.wsb`、control、output；`sandbox-build1-superseded/`：作废构建的观测

脱敏扫描 `data/redaction-scan.json`：89 个文本文件，`realSecretHits=0`（9 条命中均为公开 CA 主题名/宿主清单中的文件名/扫描器自身针串，已逐条归类）。证据不含正式账号密码、令牌、授权数据库原件、CA 私钥或账号交付文档副本。

## 12. 最终状态

```text
EVIDEO_V2_FINAL_TEST_BUILD_COMPLETE_WITH_LIMITATIONS
```

未发放、未提交、未推送；等待负责人审阅与发放决定。