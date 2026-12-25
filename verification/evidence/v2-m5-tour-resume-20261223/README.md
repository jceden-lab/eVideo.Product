# V2 产品成熟度 M5 收尾：导览异常中断恢复与同名文件冲突策略 · 验证证据（2026-12-23）

任务编号：`EVIDEO-V2-M5-TOUR-RESUME-AND-DESKTOP-ACCEPTANCE-PREP`

状态：`EVIDEO_V2_PRODUCT_MATURITY_M5_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

本目录只保存本轮（M5 收尾）自动化验证的脱敏输出：分支 / HEAD 基线、工具链摘要、逐项测试与类型检查日志。不含密钥、凭据、真实用户项目或媒体；日志中的仓库、临时目录与用户目录路径已替换为 `<REPO>` / `<TEMP>` / `<USER>`。

## 环境

- 分支 `V1.0.0.0_dev`，HEAD `aeab5405adaf485846fe57a980b515734db00d8e`；既有未提交 / 未跟踪修改全部保留（见 `data/git-baseline.json`、`data/git-baseline-after.json`）。
- Bun `1.4.4`（`D:\DevHome\.bun\versions\1.4.4\bun.exe`，SHA-256 见 `data/toolchain.json`）；Node `v24.19.0`（本轮未用于验证）。
- 测试在系统临时目录内创建隔离数据目录，只使用回环 / 合成输入，不读取正式数据目录、不连接外网、不调用真实模型、不启动正式桌面。
- Web 构建冒烟输出到系统临时目录 `evideo-m5-tour-resume-web-build-20261223`；`toonflow/build/web`、`toonflow/build/desktop` 未被本轮写入。

## 复现命令（在仓库根目录）

```powershell
$bun = "D:\DevHome\.bun\versions\1.4.4\bun.exe"
& $bun test --tsconfig toonflow/apps/server/tsconfig.json verification/m5ProductMaturity.test.ts
& $bun test --tsconfig toonflow/apps/server/tsconfig.json verification/m4BrandCopyI18n.test.ts
& $bun test --tsconfig toonflow/apps/server/tsconfig.json verification/m3ProjectContentWorkspace.test.ts
& $bun run --cwd toonflow/apps/web typecheck
Push-Location toonflow\apps\web
.\node_modules\.bin\vite.exe build --outDir "$env:TEMP\evideo-m5-tour-resume-web-build-20261223" --emptyOutDir
Pop-Location
```

## 结果（详见 `data/test-summary.json` 与 `logs/`）

| 日志 | 内容 | 结果 |
| --- | --- | --- |
| `logs/01-m5ProductMaturity.txt` | M5 定向验证：原 11 项（D1/D2/D3/D4/D6/WP1/WP4/i18n）+ 本轮新增 4 项（D3 异常中断恢复语义、控制器从上次步骤恢复与安全回退、宿主只在自动导览时记录进度并按合适时机判定、D2 同名文件不覆盖 / 不重复命名 / 并发 / 失败不留不完整登记） | 15 pass / 0 fail |
| `logs/02-m4BrandCopyI18n.txt` | M4 回归（品牌、文案、i18n、剪辑计划卡） | 4 pass / 0 fail |
| `logs/03-m3ProjectContentWorkspace.txt` | M3 回归（项目内容视图，含本机视频登记对话框所在界面） | 9 pass / 0 fail |
| `logs/04-typecheck-web.txt` | `bun run --cwd toonflow/apps/web typecheck`（vue-tsc） | exit 0 |
| `logs/05-web-build-isolated.txt` | `apps/web` 生产构建冒烟，输出到隔离临时目录 | exit 0；1151 个文件、36,372,468 bytes |

本轮没有新增或修改任何 i18n 文案，因此未重新执行 `i18n extract`，也未改动 `zhCn.json` / `en.json` / `messageSources.json`；M5 的 i18n 覆盖断言仍在 `01-m5ProductMaturity.txt` 中通过。

## 未覆盖（不属于本目录证据）

- **真实桌面走查未执行**：导览遮罩 / 高亮 / 气泡定位与缩放、窄窗口、面板展开、计划卡与剪辑卡步骤、导览异常中断后的真实恢复（结束进程 / 正常关窗 / 页面刷新）、成片面板预览与交付按钮、本机视频登记对话框：由负责人按 `docs/eVideoV2M5DesktopAcceptanceChecklist.md` 在真实 Windows 桌面执行。
- 正式安装包构建、安装与干净机验收（R4 独立安排）；U5-L3/L4/L5。
- 真实模型调用、真实图片 / 视频 Provider（本轮未开放，也未调用）。

本目录不是 UI 验收或安装验收的替代品，也不构成 R4 或 V2.0 发布结论。
