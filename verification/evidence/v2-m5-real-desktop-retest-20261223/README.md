# eVideo V2.0 产品成熟度 M5 · 第二轮真实桌面验收（定向复测）证据（开发机）

任务：`EVIDEO-V2-M5-REAL-DESKTOP-RETEST`　日期：2026-12-23（Asia/Shanghai）
分支 `V1.0.0.0_dev`　HEAD `aeab5405adaf485846fe57a980b515734db00d8e`（未改动、未提交、未推送）

最终状态：`EVIDEO_V2_PRODUCT_MATURITY_M5_REAL_DESKTOP_RETEST_COMPLETE_PENDING_OWNER_ACCEPTANCE`

报告：`docs/eVideoV2M5RealDesktopRetestReport.md`；实施记录：`docs/eVideoV2ProductMaturityM5Plan.md` 第 12 节。

## 结果（真实 Windows 桌面 UI，全新隔离环境）

| 用例 | 结果 | 关键观察 |
| --- | --- | --- |
| 1.1 / 1.2 | PASS | 欢迎页 → 首页，home 导览自动出现 1/4 并可完成 |
| 1.4 / D-07 | PASS | 首页需求 → 工作区自动展开 AI 创作并提交；会话出现用户消息与创作计划卡（修复含本轮追加：去掉画布上下文门槛） |
| 1.5 | PASS | 重启（新端口）后恢复 r2-empty2 |
| 2.1 / 2.2 / 2.4 | PASS | 双原因同时可见；经真实「设置 → 模型」新增合成连接并设为 Chat 默认模型 |
| 4.2 / 4.3 / 4.4 | PASS | 全新空工程直接登记 `旅行.mp4`（sha256 与磁盘一致）；同名 → `旅行-2.mp4`；不同扩展名 → `旅行.mov` |
| 5.5 / D-04 | PASS | 旧卡立刻「已取消 / 已被后来提交的新计划替代并取消」，无确认按钮；新卡提示替代了 1 个计划 |
| 8.4 / 8.6 / D-05 | PASS | 弹窗文案正确；确认后会话只写 `stopReason: aborted` 空记录，迟到响应未落盘 |
| 9.2 / 9.3 | PASS | workspace 导览 1/5、plan 导览 1/4 自动出现 |
| 10.5 / 10.6 | PASS | 完成 / 跳过后重启不再自动播放（设备级 `settings.stores` 记录） |

未重跑：10.7、10.1–10.4、9.5、9.7、4.5–4.11、10.8–10.14（缺陷修复轮已验证，非同一构建）；6.x / 7.x / 9.4 仍缺剪辑与渲染夹具。

## 本轮新发现（未修）

1. 模型连接对话框里勾选「发现模型」的复选框会关掉整个设置对话框（可先保存连接再编辑连接设置 API Key 与默认模型绕过）。
2. 某 campaign 的锚点在其自动判定时正被另一个导览占用（例如 workspace 导览进行中计划卡挂载），前一个导览结束后不会补播该 campaign；手动重播可用。

## 文件

| 路径 | 内容 |
| --- | --- |
| `data/environment.json` | 环境、隔离目录、构建、模型与授权说明、端口 |
| `data/case-results.json` | 逐用例结果与观察 |
| `data/device-store-final.json` | 收尾时 `settings.stores` 里的导览状态与首页文件夹记忆 |
| `data/dev-build-summary.json` | 23:38:14 dev 构建摘要（仓库 dev 数据未变） |
| `data/r2-empty-project.json`、`data/r2-empty2-project.json` | 两个合成工程的 `project.json` |
| `logs/session-r2-empty2.jsonl.txt` | 会话原始记录（含 1.4 的用户消息与计划卡、8.6 的 `stopReason: aborted` 记录） |
| `logs/synthetic-chat-requests.jsonl` | 回环合成对话夹具的请求记录 |
| `logs/01-dev-build.*` | 构建输出 |
| `logs/test-*.log` | 本轮改动后的自动化回归输出 |
| `harness/*.ps1` | 本轮使用的构建、启动、合成夹具脚本 |

脱敏：未写入任何账号口令、API Key、Token 或 DPAPI 密文；合成授权账号与合成对话夹具均为本机回环占位。
