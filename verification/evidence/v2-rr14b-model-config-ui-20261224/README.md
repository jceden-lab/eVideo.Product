# EVIDEO-V2-RR14-B 模型配置页面 UI 收口 · 脱敏证据

日期：2026-12-24（Asia/Shanghai）　分支：`V1.0.0.0_dev`　基线 HEAD：`aeab5405adaf485846fe57a980b515734db00d8e`
环境：**开发机**（Windows x64，真实桌面）。隔离数据根 `C:\Users\love_\eVideoAcceptance\v2-rr14b-model-config-ui-20261224`；回环服务 + 合成输入；**未访问真实模型服务、未使用真实凭据、未产生费用**。

## 目录

| 路径 | 内容 |
| --- | --- |
| `harness/runDevBuild.ps1` | 从当前工作树构建 V2 dev 构建并立即停掉自动弹出的窗口；校验仓库 `toonflow/data` 未被写入 |
| `harness/startAcceptanceApp.ps1` | 用隔离环境变量（LOCALAPPDATA/APPDATA/TEMP/WEBVIEW2/TOONFLOW_DATA_DIR）启动 `launcher.exe` |
| `harness/resizeWindow.ps1` | 用 Win32 `SetWindowPos` 把同一窗口改到 1280x960 / 1000x760 两种尺寸 |
| `harness/loopbackStubs.ts` | 受控回环 HTTP 桩：`127.0.0.1:18451/18452/18453/18454`，只回答 `GET /v1/models`（200 / 401 / 404） |
| `harness/inspectModelCatalog.mjs` | 只读复制模型目录 sqlite 并输出脱敏摘要（检查明文密钥） |
| `logs/01`–`07` | 目标测试：controlledModelSafety 13、klingVideo45 8、happywanVideo 11、rr14RealCapabilityClosure 8、m1RealChatAgent 6、m2PlanCardProductization 5、m4BrandCopyI18n 4 |
| `logs/08`–`11` | modelCatalogA1 19、modelCatalogV2 10、realModelAcceptance04/chatV2 6、Node 策略测试 13 |
| `logs/12`–`14` | `server` / `desktop` / `web` typecheck（exit 0） |
| `logs/15-web-build-isolated.txt` | 隔离临时目录 Web 构建冒烟（exit 0，1152 文件 / 36,380,801 bytes） |
| `logs/00-dev-build.*` | 各轮 dev 构建输出（自动弹出的窗口已立即终止） |
| `screenshots/01`–`30` | 修复前（round-1，RR14-A 工作树）真实桌面截图 |
| `screenshots/31`–`37` | 修复后（round-2）真实桌面截图 |
| `screenshots/43` | 修复后窄窗口连接表（round-3） |
| `screenshots/60`–`62` | 最终构建（round-4）1280x960 与 1000x760 截图 |
| `data/*.json` | Git 基线、环境、测试摘要、UI 发现清单、桌面走查记录、凭据回归 |

## 边界声明

- **真实桌面**：全部截图来自 Windows 桌面上的 eVideo V2 dev 构建窗口（WebView2），由 Computer Use 采集；不是浏览器截图，也不是组件测试。
- **没有真实模型调用**：连接测试与模型发现走 `127.0.0.1` 受控回环桩；`rr14b-loopback-synthetic-key` 是本机测试值，不是真实凭据。
- **未出网**：未点击 Kling 的真实连接测试（会访问 `api-beijing.klingai.com`），未访问任何外部模型服务。
- **授权状态**：U5-L2 回环授权服务的合成账号已达两台设备上限，登录被拒；走查使用应用自带的“尚未登录（仅浏览）”状态，未修改任何授权账号、设备槽位或数据库。
- **仓库 dev 数据**：每轮构建的自动弹窗被立即终止；`toonflow/data/settings.json` 哈希与 `toonflow/data/creativeRuns` 在所有轮次前后一致（`data/dev-build-summary.json` 为最后一轮结果）。
- 本证据只证明**工程实现、UI 修复与开发机真实桌面走查**，不代替负责人验收，也不构成真实模型能力验收。
- 未执行任何 Git 写操作（无 add/commit/push/reset/clean/restore/checkout/stash/merge/rebase）。

## 结论

- UI 发现 14 项，其中 12 项已在模型配置页面范围内修复，2 项（含若干）列为已知限制，见 `data/ui-findings.json`。
- 凭据安全回归：目录快照无明文密钥、密钥为 DPAPI blob、清除后从 keys 映射移除、错误信息不回显 Key，见 `data/credential-regression.json`。
- 自动化：目标测试 103 项全通过（13+8+11+8+6+5+4+19+10+6+13），server/desktop/web typecheck exit 0，隔离 Web 构建冒烟 exit 0。
