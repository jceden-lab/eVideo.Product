# V2 产品成熟度 M5：交互式新手导览、本机视频登记与成片状态 · 验证证据（2026-12-23）

状态：`EVIDEO_V2_PRODUCT_MATURITY_M5_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

本目录只保存本轮自动化验证的脱敏输出：分支 / HEAD、工具链摘要、逐项测试与类型检查日志。不含密钥、凭据、真实用户项目或媒体；日志中的仓库与临时路径已替换为 `<REPO>` / `<TEMP>` / `<USER>`。

## 环境

- 分支 `V1.0.0.0_dev`，HEAD `aeab5405adaf485846fe57a980b515734db00d8e`；既有未提交 / 未跟踪修改全部保留（见 `data/git-baseline.json`、`data/git-baseline-after.json`）。
- Bun `1.4.4`（`D:\DevHome\.bun\versions\1.4.4\bun.exe`，SHA-256 见 `data/toolchain.json`）；Node `v24.19.0`（本轮未用于新增验证）。
- 所有测试都在系统临时目录内创建隔离数据目录，只使用回环 / 合成输入，不读取正式数据目录、不连接外网、不调用真实模型、不启动正式桌面。
- Web 构建冒烟输出到系统临时目录 `evideo-m5-web-build-20261223`；`toonflow/build/web`、`toonflow/build/desktop` 最后写入时间保持 17:19，未被本轮写入。

## 复现命令（在仓库根目录，逐文件独立进程）

```powershell
bun test --tsconfig toonflow/apps/server/tsconfig.json verification/m5ProductMaturity.test.ts
bun test --tsconfig toonflow/apps/server/tsconfig.json verification/m4BrandCopyI18n.test.ts
bun test --tsconfig toonflow/apps/server/tsconfig.json verification/m3ProjectContentWorkspace.test.ts
bun test --tsconfig toonflow/apps/server/tsconfig.json verification/m2PlanCardProductization.test.ts
bun test --tsconfig toonflow/apps/server/tsconfig.json verification/m1RealChatAgent.test.ts
bun test --tsconfig toonflow/apps/server/tsconfig.json verification/projectModel.test.ts
bun test --tsconfig toonflow/apps/server/tsconfig.json verification/m0Migration.test.ts
bun test --tsconfig toonflow/apps/server/tsconfig.json verification/editing.test.ts
bun test --tsconfig toonflow/apps/server/tsconfig.json verification/editingC3.test.ts
bun test --tsconfig toonflow/apps/server/tsconfig.json verification/creativePlanV2.test.ts
bun test --tsconfig toonflow/apps/server/tsconfig.json verification/creativeRuns.test.ts
bun run --cwd toonflow/packages/i18n typecheck
bun run --cwd toonflow/apps/web typecheck
bun run --cwd toonflow/apps/server typecheck
bun run --cwd toonflow/apps/desktop typecheck
bun run --cwd toonflow/packages/i18n extract
cd toonflow/apps/web; .\node_modules\.bin\vite.exe build --outDir "$env:TEMP\evideo-m5-web-build-20261223" --emptyOutDir
```

## 结果（详见 `data/test-summary.json` 与 `logs/`）

| 日志 | 内容 | 结果 |
| --- | --- | --- |
| `logs/01-m5ProductMaturity.txt` | 本轮新增：D1 计划卡语义文案；D2 本机视频登记规则 + 既有 `registerAsset` 端到端；D3 导览状态隔离与手动重播；D4 控制器导航 / 目标缺失恢复 / 功能更新登记 / 交互锁与宿主约束；D6/WP3 成片阶段与自动刷新；WP4 恢复提示与离开确认；WP1 首次进入；i18n 覆盖与回退 | 11 pass / 0 fail |
| `logs/02-m4BrandCopyI18n.txt` | M4 回归（品牌、文案、i18n、剪辑计划卡） | 4 pass / 0 fail |
| `logs/03-m3ProjectContentWorkspace.txt` | M3 回归（项目内容视图） | 9 pass / 0 fail |
| `logs/04-m2PlanCardProductization.txt` | M2 回归（计划卡产品化） | 5 pass / 0 fail |
| `logs/05-m1RealChatAgent.txt` | M1 回归（真实 LLM 创作 Agent） | 6 pass / 0 fail |
| `logs/06-projectModel.txt` | 统一创作工程回归（Project Model 未修改） | 7 pass / 0 fail |
| `logs/07-m0Migration.txt` | M0 回归 | 6 pass / 0 fail |
| `logs/08-editing.txt` / `09-editingC3.txt` | 剪辑执行与成片交付回归（EditPlan / renderJob 未修改） | 12 / 4 pass |
| `logs/10-creativePlanV2.txt` / `11-creativeRuns.txt` | Creative Plan v2 与受控执行回归 | 20 / 21 pass |
| `logs/12`–`15-typecheck-*.txt` | i18n / web / server / desktop 类型检查 | exit 0 |
| `logs/16-web-build-isolated.txt` | `apps/web` 生产构建冒烟，输出到隔离临时目录 | exit 0；1151 个文件、36,368,885 bytes |
| `logs/17-i18n-extract.txt` | i18n 抽取（`zhCn.json` / `messageSources.json` 重新生成） | 5854 条消息 |

## 未覆盖（不属于本目录证据）

- 真实桌面 UI 走查：导览遮罩 / 高亮 / 气泡定位与缩放恢复、窄窗口、面板展开、计划卡与剪辑卡步骤、成片面板预览与交付按钮、本机视频登记对话框、离开确认与中断提示：需负责人在真实 Windows 桌面环境验收。
- 正式安装包构建、安装与干净机验收（R4 独立安排）。
- 真实模型调用（本轮未开放任何新的真实媒体能力，也未调用真实 LLM）。
- U2–U4 授权完整验收矩阵（本轮未改授权代码，只做定向回归）。

本目录不是 UI 验收或安装验收的替代品，也不构成 R4 或 V2.0 发布结论。
