# V2 产品成熟度 M2：创作计划卡产品化 · 验证证据（2026-12-23）

状态：`EVIDEO_V2_PRODUCT_MATURITY_M2_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

本目录只保存本轮自动化验证的脱敏输出：分支/HEAD、工具链摘要、逐文件测试日志与结果汇总。不含密钥、凭据、真实用户项目或媒体。

## 环境

- 分支 `V1.0.0.0_dev`，HEAD `aeab5405adaf485846fe57a980b515734db00d8e`；工作区既有未提交/未跟踪修改全部保留（见 `data/git-baseline.json`）。
- Bun `1.4.4`（`D:\DevHome\.bun\versions\1.4.4\bun.exe`，SHA-256 `CB1D8E65…C244`）；Node `v24.19.0` 仅用于既有 Node 策略测试。
- 所有测试都在系统临时目录内创建隔离数据目录，不读取正式数据目录、不连接外网、不调用真实模型。

## 复现命令（在仓库根目录）

按仓库既有约定逐文件独立进程执行（同一进程连续跑多个文件会互相影响 `TOONFLOW_DATA_DIR`，属既有行为）。

```powershell
bun test --tsconfig toonflow/apps/server/tsconfig.json verification/m2PlanCardProductization.test.ts
bun test --tsconfig toonflow/apps/server/tsconfig.json verification/m1RealChatAgent.test.ts
bun test --tsconfig toonflow/apps/server/tsconfig.json verification/creativePlanV2.test.ts
bun test --tsconfig toonflow/apps/server/tsconfig.json verification/creativeRuns.test.ts
bun test --tsconfig toonflow/apps/server/tsconfig.json verification/controlledModelSafety.test.ts
bun test --tsconfig toonflow/apps/server/tsconfig.json verification/projectModel.test.ts
bun test --tsconfig toonflow/apps/server/tsconfig.json verification/m0Migration.test.ts
node --test verification/creativePolicy.test.ts
cd toonflow; bun run --filter '@toonflow/server' typecheck; bun run --filter '@toonflow/web' typecheck; bun run --filter '@toonflow/desktop' typecheck
```

## 结果（详见 `data/test-summary.json` 与 `logs/`）

| 日志 | 内容 | 结果 |
| --- | --- | --- |
| `logs/01-m2PlanCardProductization.txt` | 用户可见内容版本与内部 revision 分离；新旧计划替代关系；已执行计划不被改写；策略拦截步骤标记且不产生媒体任务；Image/Video 默认候选判定 | 5 pass / 0 fail |
| `logs/02-m1RealChatAgent.txt` | M1 闭环回归 + 新增「计划确认内部指令带 `planConfirmation` 来源，普通消息不带」 | 6 pass / 0 fail |
| `logs/03-creativePlanV2.txt` | Creative Plan v2 回归 | 20 pass / 0 fail |
| `logs/04-creativeRuns.txt` | Creative Plan v1 / 审批摘要 / 采用回归 | 21 pass / 0 fail |
| `logs/05-controlledModelSafety.txt` | 受控模型安全回归（真实图片/视频仍被拒绝） | 13 pass / 0 fail |
| `logs/06-projectModel.txt` | 统一创作工程回归 | 7 pass / 0 fail |
| `logs/07-m0Migration.txt` | M0 恢复路径回归 | 6 pass / 0 fail |
| `logs/08..10-typecheck-*.txt` | server / web / desktop 类型检查 | 全部 exit 0 |
| `logs/11-creativePolicy-node.txt` | Node 策略测试（工具白名单） | 6 pass / 0 fail |

## 未覆盖（不属于本目录证据）

- 真实桌面 UI 走查（计划卡文案与布局、确认后的系统提示、新旧计划关系展示、Image/Video 默认模型显示、模型按钮窄窗口）：需负责人在真实桌面环境验收。
- 正式安装包构建、安装与干净机验收（M5/R4）。
- 完整 U2–U4 验收矩阵（按要求只做定向回归）。

本目录不是 UI 验收或安装验收的替代品，也不构成 R4 或 V2.0 发布结论。
