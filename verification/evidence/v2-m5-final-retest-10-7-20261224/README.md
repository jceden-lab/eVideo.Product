# eVideo V2.0 M5 · 10.7 导览异常中断恢复补充复测证据

任务：`EVIDEO-V2-M5-FINAL-RETEST-10-7`　日期：2026-12-24（Asia/Shanghai）
分支 `V1.0.0.0_dev`　HEAD `aeab5405adaf485846fe57a980b515734db00d8e`

结论：**10.7 PASS**。本轮只补测 10.7，未修改产品代码、导览持久化逻辑或 M5 计划。

状态保持：`EVIDEO_V2_PRODUCT_MATURITY_M5_REAL_DESKTOP_RETEST_COMPLETE_PENDING_OWNER_ACCEPTANCE`

## 使用的构建与环境

- 构建：第二轮 2026-12-23 23:38:14 的既有 dev 构建，未重建。
  `launcher.exe` SHA-256 `F1FF292A332662277B81113AFEBDAF032916D19023D016FD795190B95C532CFE`。
- 隔离根目录：`C:\Users\love_\eVideoAcceptance\v2-m5-final-retest-10-7-20261224`。
- 全新 `acc\serverdata`、`acc\webview2`、`acc\localappdata`、`acc\temp`；启动前 `settings.json` 不存在。
- 授权：只读复用既有合成设备凭据到新隔离目录，原文件未改；既有回环 `internal-test` 服务
  `127.0.0.1:8092`（PID 9544，原本就在运行）。
- 首次启动端口 59900；异常终止后重启端口 51488。
- 未打开任何真实用户项目，未启用真实模型，未出网。

## 10.7 结果与状态轨迹

| 时点 | 观察 |
| --- | --- |
| 09:03:14 | 全新状态首次进入首页，`home` 导览自动出现 `1 / 4`「从这里开始创作」 |
| 09:03:33 | 点「下一步」进入 `2 / 4`「先选择项目文件夹」，高亮 `[data-tour="home-project-picker"]` |
| 09:03:36 | `settings.stores['evideo.tour.state.v1']`：`home` `revision=1`、`completedRevision=0`、`skippedRevision=0`、`progress={revision:1,stepId:"project",stepIndex:1}` |
| 09:03:46 | 用 `taskkill.exe /F /T /PID 45596` 强制终止整个进程树，退出码 0；未走跳过/完成/正常退出 |
| 09:03:52 | 终止后 `settings.json` 哈希不变，仍只有原进度，完成/跳过计数均为 0 |
| 09:04:02 | 重启同一构建（新端口 51488） |
| 09:04:13 | 首页自动恢复 `2 / 4`「先选择项目文件夹」，目标锚点可见；未从 `1 / 4` 重来 |
| 09:04:15 | 重启后状态：`completedRevision=0`、`skippedRevision=0`，`progress={revision:1,stepId:"project",stepIndex:1}` |
| 09:04:24 | 人工点「跳过本次导览」结束恢复后的导览；`skippedRevision=1`、`progress` 清除、`completedRevision=0` |
| 09:04:29 后 | 遮罩/对话框消失；点击侧栏「项目」进入项目页，再点「首页」返回，业务界面可操作 |

> `04-after-skip-lock-released.png` 记录的是恢复验证完成后、人工主动跳过的结果；
> 「没有错误标记为 completed/skipped」以重启后、任何人工结束动作之前的 `afterRestart` 快照为准。

## 交互锁与安全回退

- 中断前与重启恢复后，可访问树都只暴露导览对话框及气泡按钮；对高亮项目选择按钮的坐标点击被拦住，
  仍停留 `2 / 4`，未弹出系统文件夹选择窗口。
- 人工跳过后，完整首页控件恢复可访问，侧栏导航可正常使用；交互锁已释放。
- 重启后恢复目标锚点可见，按原步骤恢复；未触发「目标不可见」的安全回退分支。

## 文件

| 路径 | 内容 |
| --- | --- |
| `data/case-result.json` | 10.7 结构化结果、状态轨迹、锁与回退结论 |
| `data/environment.json` | 构建、隔离、端口、授权复用说明 |
| `data/device-store-before.json` | 启动前无 `settings.json` |
| `data/device-store-interruptPreKill.json`、`data/device-store-interruptPostKill.json` | 中断前后持久化状态（哈希相同） |
| `data/device-store-afterRestart.json` | 重启恢复后、人工结束前的状态（completed=0 / skipped=0） |
| `data/device-store-afterSkip.json`、`data/device-store-final.json` | 人工跳过后与收尾状态（skipped=1，progress 清除） |
| `data/abnormal-termination.json` | 强制终止方式、PID、退出码与进程树 |
| `data/build-baseline.json` | 既有构建路径、时间与 SHA-256 |
| `data/git-baseline-before.json`、`data/git-baseline-after.json`、`logs/git-status-*.txt` | Git 基线 / 收尾工作区 |
| `data/license-credential-reuse.json` | 只读复用凭据的哈希一致性（无凭据内容） |
| `screenshots/01-home-tour-step1.png` | 首页导览 1/4 |
| `screenshots/02-home-tour-step2-before-kill.png` | 异常终止前 2/4 |
| `screenshots/03-home-tour-resumed-step2.png` | 重启后恢复 2/4 |
| `screenshots/04-after-skip-lock-released.png` | 人工跳过、交互锁释放后的首页 |
| `logs/ax-*.txt` | 导览各阶段可访问树（锁建立、恢复、释放） |
| `logs/app-log-retest-excerpt.txt` | 两次启动、端口与授权恢复日志 |
| `logs/verify-prior-*-manifest.json` | 前两轮已封存证据的 `verify-manifest` 结果（均 ok，未改动） |
| `harness/*.ps1` | 本轮启动、状态快照、强制终止、汇总脚本 |

脱敏：截图左下角账号区域已遮盖；AX 日志中的账号显示名与邮箱已替换为 `[redacted-user]` / `[redacted-email]`。
原始未脱敏截图仅保留在隔离目录，不进入仓库证据。

## 尚存限制

- 本轮仅补测 10.7（`home` campaign 第 2 步）；未重跑 10.8–10.14、9.5/9.7、6.x/7.x/9.4。
- 第二轮报告 §4 的两项 P3 体验问题与 D-06 仍保持未修。
- 本证据不构成 M5 正式接受；仍等待负责人验收决策。
