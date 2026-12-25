# eVideo V2.0 产品成熟度 M5 · 10.7 异常中断恢复补充复测

任务：`EVIDEO-V2-M5-FINAL-RETEST-10-7`　日期：2026-12-24（Asia/Shanghai）
分支 `V1.0.0.0_dev`　HEAD `aeab5405adaf485846fe57a980b515734db00d8e`

最终状态：

```text
EVIDEO_V2_PRODUCT_MATURITY_M5_REAL_DESKTOP_RETEST_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

> 本轮只补测第二轮未重跑的 10.7，不进行产品开发、不修改导览持久化、不修改 M5 计划、不覆盖前两轮证据。
> 10.7 **PASS**；是否正式接受 M5 仍由负责人决定。

---

## 1. 构建与环境

- 使用第二轮 2026-12-23 23:38:14 的既有 dev 构建，未重建：
  `toonflow\build\desktop\products\v2\app\dev-win-x64\eVideoV2-dev\bin\launcher.exe`
  SHA-256 `F1FF292A332662277B81113AFEBDAF032916D19023D016FD795190B95C532CFE`。
- 全新隔离根目录 `C:\Users\love_\eVideoAcceptance\v2-m5-final-retest-10-7-20261224`，
  启动前 `acc\serverdata\settings.json` 不存在。
- 只读复用既有合成设备凭据（原文件哈希未变）；授权沿用原本运行的回环 `internal-test` 服务
  `127.0.0.1:8092`（PID 9544）。未打开真实用户项目，未启用真实模型，未出网。
- 首次启动端口 59900；强制终止后重启端口 51488。
- 前两轮证据目录已重新 `verify-manifest`：第二轮 19 项、缺陷修复轮 37 项均 `ok=true`，未修改。

---

## 2. 用例 10.7 实际结果（PASS）

目标：导览在中途异常中断后，重新启动应用是否恢复到原来的导览步骤。

| 阶段 | 实际观察 |
| --- | --- |
| 首次自动导览 | 全新首页自动出现 `home` campaign `1 / 4`「从这里开始创作」 |
| 前进到非起始步骤 | 点「下一步」到 `2 / 4`「先选择项目文件夹」，高亮目标 `[data-tour="home-project-picker"]` 可见 |
| 中断前记录 | campaign `home`，`revision=1`，`stepId=project`，`stepIndex=1`；`completedRevision=0`、`skippedRevision=0`、`autoShownRevision=1` |
| 异常终止方式 | `taskkill.exe /F /T /PID 45596` 强制结束整个进程树，退出码 0；未点跳过、未点完成、未走正常关窗 |
| 终止后持久化 | `settings.json` SHA-256 与终止前相同；仍只有 `progress={revision:1,stepId:"project",stepIndex:1}`，完成/跳过仍为 0 |
| 重新启动 | 同一构建、同一隔离目录重启，新端口 51488 |
| 恢复结果 | 首页自动恢复 `2 / 4`「先选择项目文件夹」，不是从 `1 / 4` 重来；目标锚点可见 |
| 恢复后持久化 | `completedRevision=0`、`skippedRevision=0`，原 `progress{project,1}` 保留；没有错误标记为完成或跳过 |

重启后目标锚点可见，因此**未触发**「恢复目标不可见」的安全回退分支；该既有规则未被本轮改动。

---

## 3. 交互锁

- 中断前与重启恢复后，可访问树都只暴露导览对话框及气泡按钮；对高亮「选择项目」按钮做坐标点击，
  等待后仍停留 `2 / 4`，没有出现系统文件夹选择窗口，底层业务点击被拦住。
- 10.7 恢复结论记录完成后，人工点「跳过本次导览」结束导览：遮罩/对话框消失，完整首页控件回到可访问树；
  点击侧栏「项目」进入项目页、再点「首页」返回均正常，确认交互锁已释放。
- 此次人工跳过使 `skippedRevision` 从 0 变为 1、`progress` 清除；这是恢复验证之后的显式用户操作，
  不改变「重启后、人工结束前 completed=0 / skipped=0」的 10.7 结论。

---

## 4. 证据

证据目录：`verification/evidence/v2-m5-final-retest-10-7-20261224/`（41 个文件已 `seal` 并 `verify-manifest`：
`ok=true`、`checked=41`、`missing=[]`、`mismatched=[]`、`extra=[]`；manifest SHA-256
`BACE75C72294A31B2535A1A9EC228E0B0D81738A12C8FB15B962E6FA492F0EFF`）。

- `data/case-result.json`：10.7 结构化结果与状态轨迹。
- `data/device-store-interruptPreKill.json` / `device-store-interruptPostKill.json`：中断前后状态（哈希一致）。
- `data/device-store-afterRestart.json`：恢复后、人工结束前的状态。
- `data/abnormal-termination.json`：强制终止方式、PID、退出码与进程树。
- `screenshots/01-home-tour-step1.png`、`02-home-tour-step2-before-kill.png`、
  `03-home-tour-resumed-step2.png`、`04-after-skip-lock-released.png`。
- `logs/ax-*.txt`、`logs/app-log-retest-excerpt.txt`、`data/environment.json`、`data/build-baseline.json`。
- 截图左下角账号区域已遮盖，AX 日志账号显示名/邮箱已脱敏；原始截图只在隔离目录。

---

## 5. 尚存限制与结论

1. 本轮只覆盖 10.7（`home` campaign 第 2 步）；10.8–10.14、9.5/9.7、6.x/7.x/9.4 仍未在本轮重跑。
2. 第二轮报告 §4 的两项 P3 体验问题与 D-06 仍未处理，本轮按要求不扩大范围。
3. 10.7 已在本轮构建上通过；未修改任何产品代码或持久化逻辑，未修改 M5 计划。
4. 建议保持当前状态 `EVIDEO_V2_PRODUCT_MATURITY_M5_REAL_DESKTOP_RETEST_COMPLETE_PENDING_OWNER_ACCEPTANCE`，
   等待负责人验收决策；本补充报告不构成 M5 正式接受。
