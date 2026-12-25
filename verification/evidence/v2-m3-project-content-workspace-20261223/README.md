# V2 产品成熟度 M3：项目内容视图与主画布产品化 · 验证证据（2026-12-23）

状态：`EVIDEO_V2_PRODUCT_MATURITY_M3_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

本目录只保存本轮自动化验证的脱敏输出：分支/HEAD、工具链摘要、逐文件测试日志与结果汇总。不含密钥、凭据、真实用户项目或媒体；日志中的临时目录与仓库路径已替换为 `<TEMP>` / `<REPO>`。

## 环境

- 分支 `V1.0.0.0_dev`，HEAD `aeab5405adaf485846fe57a980b515734db00d8e`；工作区既有未提交/未跟踪修改全部保留（见 `data/git-baseline.json`）。
- Bun `1.4.4`（`D:\DevHome\.bun\versions\1.4.4\bun.exe`，SHA-256 `CB1D8E65…C244`）；Node `v24.19.0`（本轮未用于新增验证）。
- 所有测试都在系统临时目录内创建隔离数据目录，只使用回环 HTTP 与合成输入，不读取正式数据目录、不连接外网、不调用真实模型。
- 端到端用例的对话模型是脚本化回环 HTTP 服务（`127.0.0.1`），图片步骤使用本机合成回环适配器（`eVideoSyntheticLoopback`），与 M1/M2 自动化验收口径一致。

## 复现命令（在仓库根目录）

按仓库既有约定逐文件独立进程执行（同一进程连续跑多个文件会互相影响 `TOONFLOW_DATA_DIR`，属既有行为）。

```powershell
bun test --tsconfig toonflow/apps/server/tsconfig.json verification/m3ProjectContentWorkspace.test.ts
bun test --tsconfig toonflow/apps/server/tsconfig.json verification/m2PlanCardProductization.test.ts
bun test --tsconfig toonflow/apps/server/tsconfig.json verification/projectModel.test.ts
bun test --tsconfig toonflow/apps/server/tsconfig.json verification/m1RealChatAgent.test.ts
cd toonflow; bun run --filter '@toonflow/web' typecheck
cd toonflow/apps/web; .\node_modules\.bin\vite.exe build --outDir "$env:TEMP\evideo-m3-web-build" --emptyOutDir
```

## 结果（详见 `data/test-summary.json` 与 `logs/`）

| 日志 | 内容 | 结果 |
| --- | --- | --- |
| `logs/01-m3ProjectContentWorkspace.txt` | 本轮新增：空工程空状态（M3-T01）、导航分类与计数（M3-T02~T05/T13）、镜头关联与缺失引用（M3-T06/T10）、动态下一步引导与媒体能力限制（M3-03）、过期响应/项目切换/选中项失效（M3-T08）、联动触发条件（M3-T07）、真实创作闭环与对话修改（M3-T02~T07）、项目切换与重启恢复（M3-T08/T09）、异常与缺失反馈（M3-T11/T10） | 9 pass / 0 fail |
| `logs/02-m2PlanCardProductization.txt` | M2 回归（计划卡产品化） | 5 pass / 0 fail |
| `logs/03-projectModel.txt` | 统一创作工程回归（Project Model 未被修改） | 7 pass / 0 fail |
| `logs/04-m1RealChatAgent.txt` | M1 真实 LLM 创作 Agent 回归 | 6 pass / 0 fail |
| `logs/05-typecheck-web.txt` | `@toonflow/web` 类型检查（含新增组件模板检查） | exit 0 |
| `logs/06-web-build-isolated.txt` | `apps/web` 生产构建冒烟，输出到隔离临时目录 | exit 0 |

`logs/01-*.txt` 中的 `ENOENT` 与 `工程文件不是有效的 JSON` 堆栈是 M3-T11/T10 用例故意制造的失败场景，由服务端错误处理打印，对应断言为通过。

## 未覆盖（不属于本目录证据）

- 真实桌面 UI 走查：主区域「项目内容 / 画布」切换、导航选中态、详情滚动、素材预览（图片/视频/音频）、窄窗口（M3-T12）与视觉层级：需负责人在真实桌面环境验收。
- 正式安装包构建、安装与干净机验收（M5/R4）。
- 完整 U2–U4 验收矩阵（按要求只做定向回归）。
- `@toonflow/server` / `@toonflow/desktop` 类型检查：本轮未改动这两个工作区。

本目录不是 UI 验收或安装验收的替代品，也不构成 R4 或 V2.0 发布结论。
