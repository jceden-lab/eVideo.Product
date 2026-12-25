# eVideo V2.0 产品成熟度 M5 · 第二轮真实桌面验收（定向复测）报告

任务：`EVIDEO-V2-M5-REAL-DESKTOP-RETEST`（负责人批准进入第二轮）　日期：2026-12-23（Asia/Shanghai）
分支 `V1.0.0.0_dev`　HEAD `aeab5405adaf485846fe57a980b515734db00d8e`（未改动、未提交、未推送）

最终状态：

```text
EVIDEO_V2_PRODUCT_MATURITY_M5_REAL_DESKTOP_RETEST_COMPLETE_PENDING_OWNER_ACCEPTANCE
```

> 本轮按缺陷修复报告 §12 的清单在**全新隔离环境**里定向复测：两条 P1（D-01/D-02）与 D-03/D-04/D-07 的修复、
> D-05 的停止语义，以及第一轮失败的 1.4/1.5/2.4/4.2/5.5/8.6/10.5/10.6。
> 复测中发现 D-07 还差一处（见 §3），已按最小修复补齐并重新构建后复测通过。
> 是否正式接受 M5 由负责人决定；本报告只给结论与建议。

---

## 1. 结论摘要

| 用例 | 第一轮 | 本轮 | 说明 |
| --- | --- | --- | --- |
| 1.1 / 1.2 首次启动与 home 导览 | PASS | **PASS** | 全新隔离目录，home 导览自动出现并可完成 |
| 1.4 首页需求进入工作区会话（D-07） | FAIL | **PASS** | 修复后（含 §3 的追加修复）自动展开 AI 创作并提交，出现用户消息与创作计划卡 |
| 1.5 首页文件夹记忆（D-02） | FAIL | **PASS** | 重启（新端口 61487）后恢复 r2-empty2 |
| 2.1 / 2.2 无模型提示与前往设置 | PASS | **PASS** | 经真实「设置 → 模型」界面新增合成连接并设为 Chat 默认模型 |
| 2.4 同时缺文件夹与模型（D-03） | FAIL | **PASS** | 两条原因与两个入口同时可见 |
| 4.2 全新空工程第一次登记视频（D-01） | FAIL | **PASS** | 无 `assets/videos` 直接成功，sha256 与磁盘一致 |
| 4.3 同名再次登记 | PASS | **PASS** | 生成 `旅行-2.mp4`，原件未覆盖 |
| 4.4 同名不同扩展名 | PASS | **PASS** | `旅行.mov` 独立登记 |
| 5.5 重新提交新计划后旧卡状态（D-04） | FAIL | **PASS** | 同一会话内旧卡立刻「已取消」，无确认按钮；新卡提示替代了 1 个计划 |
| 8.4 离开确认弹窗 | PASS | **PASS** | 文案与按钮符合清单 |
| 8.6 停止生成并离开（D-05） | FAIL | **PASS** | 确认后会话写入 `stopReason: aborted`、空正文；迟到响应未落盘 |
| 9.2 workspace 导览自动播放 | PASS | **PASS** | 首次进入工作区自动出现 1/5 |
| 9.3 plan 导览自动播放 | PASS | **PASS** | 计划卡出现时自动出现 1/4 |
| 10.5 完成后重启不重播（D-02） | FAIL | **PASS** | home `completedRevision=1` |
| 10.6 跳过后重启不重播（D-02） | FAIL | **PASS** | workspace / plan `skippedRevision=1`，progress 清除 |
| 10.7 中断恢复 / 10.1–10.4 / 9.5 / 9.7 | FAIL / PASS | 未重跑 | 缺陷修复轮已在真实桌面验证（同一导览状态机），本轮未重跑 |
| 6.x / 7.x / 9.4 剪辑与成片 | NOT TESTED | NOT TESTED | 合成对话夹具只产出创作计划，缺剪辑/渲染路径 |
| 4.5–4.11、10.8–10.14 | 部分 / NOT TESTED | 未重跑 | 沿用第一轮与缺陷修复轮结果 |

---

## 2. 环境与隔离

- **开发机**（Windows 11 专业版 10.0.26300）。dev 构建 23:38:14 由 `bun apps/desktop/scripts/build.ts dev --profile v2`
  从当前工作树重建（`data/dev-build-summary.json`：仓库 `toonflow\data\settings.json` 哈希不变、自动窗口被立即停止）。
- 全新隔离根目录 `C:\Users\love_\eVideoAcceptance\v2-m5-desktop-retest-20261223`（独立 `LOCALAPPDATA`/`APPDATA`/`TEMP`/
  `WEBVIEW2_USER_DATA_FOLDER`/`TOONFLOW_DATA_DIR`）；端口依次为 58574 → 59751 → 61487（每次启动不同）。
- 授权沿用既有 U5-L2 回环 `internal-test` 服务（127.0.0.1:8092，原本就在运行）；设备槽位复用上一轮已激活的合成设备凭据
  （只读复制 `licenseCredentials.json`，未修改上一轮隔离目录）。
- 对话模型：经真实「设置 → 模型」界面新增连接「M5R2验收合成对话」→ `http://127.0.0.1:18449/v1`，发现并保存模型
  `demo-openai-completions`，设为 Chat 默认模型；夹具为 `verification/syntheticAgentServer.ts`（仅回环，未出网、未计费）。
- 未打开任何真实用户项目；仓库 `toonflow\data` 未被本轮运行修改。

---

## 3. 复测中发现的 D-07 追加修复（已修并复测通过）

缺陷修复轮已让导览在首页需求待送达时暂缓（`pendingDelivery`），本轮复测发现**需求仍不会送达**：
`conversation.vue` 的待发送 watcher 还要求 `!!createCanvasContext?.()`，而 `canvasHost.getCanvasContext()` 只在画布视图激活时返回值；
内测版默认停在「项目内容」视图，`canvas` 处于隐藏状态，该值恒为 `undefined` → 首页提交的需求永远卡在 `queued`。
（与导览无关；第一轮验收里“重新读取/重开项目”也救不回它，只能重新输入。）

**最小修复**（`apps/web/src/components/agent/conversation.vue`）：待发送需求的判定去掉 `!!createCanvasContext?.()`。
画布上下文本来就不是发送前提——手动在对话输入框发送时同样允许没有画布上下文（请求体省略 `canvas`），两处保持一致。
`verification/m5DefectClosure.test.ts` 增加两条断言锁定该行为。重建（23:38:14）后复测：1.4 通过。

---

## 4. 本轮新发现（未修，供负责人判断）

1. **模型连接对话框：勾选「发现模型」的模型复选框会把整个设置对话框关掉**（「新增连接」与「编辑模型连接」都复现）。
   绕过：先保存连接（不勾模型），再编辑连接设置 API Key、默认模型。属设置界面小缺陷，不影响已保存的连接与模型目录。
2. **导览补播缺口**：若某 campaign 的锚点在其自动导览判定时正被另一个导览占用（例如 workspace 导览进行中计划卡挂载），
   前一个导览结束后不会再判定该 campaign，plan 导览不会自动补播；手动重播（画布视图 → 帮助 → 新手导览）仍可用。
   这是 M5 导览触发时机的小缺口（非本轮引入；本轮 D-07 修复后「需求先送达、计划卡在 workspace 导览期间出现」更容易触发）。
3. D-05 复核确认：第一轮 8.6 的“停止后仍写入”是确认点击晚于回复到达所致——本轮在回复到达前确认，回复被正确丢弃。

---

## 5. 逐项证据（真实桌面）

| 项 | 观察 |
| --- | --- |
| 1.4 / D-07 | 15:39:27 创建 r2-empty2；15:39:28 合成夹具收到 2 次请求（`submitCreativePlan` → text）；会话 `.agent/sessions/2026-12-23T15-39-27-582Z_*.jsonl` 出现用户消息与创作计划卡 |
| 5.5 / D-04 | 旧卡：`已取消` + `此计划已被后来提交的新计划替代并取消，不会再执行。请查看并确认最新的计划。`，无「确认并执行」；新卡：`等待你确认` + `此计划替代了之前提交的 1 个计划（旧计划已取消，不会再执行）。请确认这份最新计划。` |
| 8.6 / D-05 | 点击「停止生成并离开」15:42:15.595Z；会话 15:42:15.703Z 写入 `stopReason:"aborted"`、`errorMessage:"已停止生成"`、`content:[]`；夹具 15:42:15.722Z 的迟到响应未写入 |
| 4.2 / D-01 | `assets\videos\旅行.mp4` 40992 字节，`project.json` 记 `kind: video`、`origin: original`，sha256 `e3eb27e6…a94ad` 与磁盘一致；4.3 → `旅行-2.mp4`；4.4 → `旅行.mov` |
| 10.5 / 10.6 / 1.5 | `settings.stores['evideo.tour.state.v1']`：home `completedRevision=1`、workspace/plan `skippedRevision=1`（progress 已清除）；`settings.stores['evideo.home.directory.v1']` = r2-empty2；重启后首页与工作区都不再自动播放 |

证据目录：`verification/evidence/v2-m5-real-desktop-retest-20261223/`（`data/environment.json`、`data/case-results.json`、
`data/device-store-final.json`、`data/dev-build-summary.json`、`data/r2-empty*-project.json`、
`logs/session-r2-empty2.jsonl.txt`、`logs/synthetic-chat-requests.jsonl`、`logs/01-dev-build.*`、`logs/test-*.log`、`harness/*`）。
已 `seal` 并 `verify-manifest`。

自动化回归（本轮改动后）：`m5DefectClosure` 8 pass、`m5ProductMaturity` 15 pass、`m1RealChatAgent` 6 pass、
`m2PlanCardProductization` 5 pass；`toonflow/apps/web typecheck` exit 0。

---

## 6. 尚未关闭 / 未重跑

1. 6.x / 7.x / 9.4（成片、渲染中、剪辑导览）：仍缺可用的剪辑计划与渲染夹具，两轮都未测。
2. 本轮未重跑 10.7 中断恢复、10.1–10.4 交互锁细节、9.5/9.7 手动重播、4.5–4.11；这些在缺陷修复轮已用同一导览状态机与
   同一批修复验证过，但**不是同一构建**（本轮构建只多了 `conversation.vue` 的一行判定变化）。
3. 第 4 节两条新发现未修。
4. D-06（P3，导览中页面内关闭按钮被锁拦截）仍未处理。

---

## 7. 建议

**建议负责人接受 M5（附已知限制）**，理由：

- 两条 P1（D-01 本机视频登记、D-02 设备级持久化与中断恢复）在真实桌面（含跨进程重启）通过；
- D-03 / D-04 / D-07 三条 P2 修复在真实桌面通过；D-05 经复核为验收时序问题，产品停止语义成立；
- 剩余未测项集中在「剪辑计划 → 成片 → 渲染」路径（6.x/7.x/9.4），需要可用的剪辑夹具，属 M6/后续轮次；
- 第 4 节两条新发现是 P3 级体验问题，不阻断 M5 承诺（本机素材登记、设备级导览持久化与中断恢复、首页需求送达）。

若负责人要求零新增发现，可先安排第 4 节两条的修复（设置对话框勾选模型不关闭、导览结束后补播判定），再补测 6.x/7.x。

```text
EVIDEO_V2_PRODUCT_MATURITY_M5_REAL_DESKTOP_RETEST_COMPLETE_PENDING_OWNER_ACCEPTANCE
```
