# eVideo V2.0 产品成熟度 M5 · 真实 Windows 桌面验收报告（开发机）

任务：`EVIDEO-V2-M5-REAL-DESKTOP-ACCEPTANCE`　日期：2026-12-23（Asia/Shanghai）
分支 `V1.0.0.0_dev`　HEAD `aeab5405adaf485846fe57a980b515734db00d8e`（未改动、未提交、未推送）

最终状态：`EVIDEO_V2_PRODUCT_MATURITY_M5_DESKTOP_ACCEPTANCE_COMPLETE_PENDING_OWNER_ACCEPTANCE`

> 本轮只做真实桌面验收，没有修改任何产品代码、配置、现有项目数据或正式安装包。
> 结论基于真实 Windows 桌面 UI 操作（WebView2 可访问树 + 截图 + 隔离磁盘/日志核对），不以自动化测试或源码代替。

---

## 1. 结论摘要

| 项 | 结果 |
| --- | --- |
| 清单用例总数 | **67** |
| 实际执行（有桌面操作与结果） | **38** |
| PASS | **31** |
| FAIL | **7**（1.5、2.4、4.2、8.6、10.5、10.6、10.7） |
| BLOCKED | **0** |
| NOT TESTED | **29**（见 §4，逐条注明原因） |
| 缺陷 | **P1 × 2**（D-01、D-02）、**P2 × 4**（D-03、D-04、D-05、D-07）、**P3 × 1**（D-06） |
| 是否建议正式接受 M5 | **不建议**（存在 P1 阻断，见 §7） |

环境：**开发机**（Windows 11 专业版 10.0.26300，x64）。构建来源：按 `docs/eVideoV2U5L2LocalDesktopAcceptanceReport.md` §11 的方式用
`bun apps/desktop/scripts/build.ts dev --profile v2` 从当前工作树重建 dev 构建（20:45:33–20:46:41），产物 `eVideo V2-dev` / `local.evideo.desktop.v2` / version 2.0.0 / hash dev。
随后以**完全隔离的环境**直接启动该构建：独立 `LOCALAPPDATA`/`APPDATA`/`TEMP`/`WEBVIEW2_USER_DATA_FOLDER`/`TOONFLOW_DATA_DIR`
（`C:\Users\love_\eVideoAcceptance\v2-m5-real-desktop-20261223\acc\...`）与 `EV_LICENSE_SERVICE_URL=http://127.0.0.1:8092`（既有 U5-L2 隔离回环授权服务，`internal-test`，合成账号）。
对话模型：经真实「设置 → 模型」界面新增连接「M5验收合成对话」指向本机回环合成对话夹具 `verification/syntheticAgentServer.ts`（127.0.0.1:18449，model `demo-openai-completions`），未使用真实模型、未计费、未出网。

数据安全：未打开任何真实用户项目或素材；隔离目录内只有合成输入（合成视频 40 KB / 30 KB / 20 KB / 50 KB、空文件、.txt、106 MB 稀疏文件）。
原生文件夹对话框启动时默认落在负责人上次的目录（`E:\ZhangJC\...\project-01`），**未在该目录确认**，只键入了隔离路径。
正式 `%LOCALAPPDATA%\eVideoV2\data` 与仓库 `toonflow\data` 未被验收运行修改（哈希/时间戳核对，见 `data/protected-artifacts-*.json`、`data/dev-build-summary.json`）。

---

## 2. 基线保护

| 项 | 结果 |
| --- | --- |
| 分支 / HEAD / 上游 | `V1.0.0.0_dev` / `aeab5405…d8e` / `origin/V1.0.0.0_dev`（ahead 9，未 fetch） |
| 开工工作区 | 744 项（109 已修改/暂存 + 635 未跟踪），stash 0，单 worktree；与历史基线（691 项）不同，已按现状记录 |
| 并发修改 | 未发现：开工前最近一次仓库写入为 20:35:37（上一轮 M5 证据封存） |
| git 破坏性命令 | 未执行 reset/clean/restore/checkout/stash/rebase/merge/commit/push |
| 收尾工作区 | 760 项（109 + 651），仅新增本证据目录文件；`git status` 对比除本目录外无差异 |
| 受保护制品 | `out/**` 未触碰；`toonflow\build\desktop\app\stable-win-x64\eVideo-Setup.*` 哈希不变；`toonflow\data\settings.json`、`package.json`、`bun.lock` 哈希不变 |
| 既有证据 | `verification/evidence/` 既有 30 个目录未改动；本目录为新增（开工前确认不存在） |
| 说明 | 文档规定的 dev 构建会重写 `toonflow\build\desktop\**` 共享开发产物（预期副作用）；隔离运行的 app 还写入了该 dev 产物下的 `bin\app.log` |

---

## 3. 五个重点领域的验收结果

### 3.1 首次创作入口

- 全新隔离用户数据目录首次启动：先显示欢迎页（`#/hello`，登录对话框「登录 eVideo V2 账号」），用合成账号登录 →「开始使用」→ 首页；无报错，入口清晰（1.1 PASS）。
- 首页自动出现 `home` 导览（1.2 PASS）；未选文件夹时的说明与「选择项目文件夹」按钮符合预期（1.3 PASS）。
- 选空文件夹并发送需求 →「已创建新项目：m5-empty」，生成 `project.json` 与 `画布1.json`（1.4 PASS）；但**该需求没有进入工作区会话**（D-07）。
- 没有对话模型时：选好文件夹后首页给出完整提示与「前往模型设置」，点击打开既有模型设置面板（2.1、2.2 PASS）；同时缺文件夹与模型时只显示文件夹原因（2.4 FAIL，D-03）。
- **重启后未恢复上次项目文件夹**（1.5 FAIL，D-02）。
- 3.1–3.4（非空目录进入）本轮 NOT TESTED。

### 3.2 本机素材登记

- 对话框与说明符合清单（4.1 PASS）；无效输入三类原因逐条给出且不写文件（4.8 PASS）；取消不写入（4.7 PASS）；候选列表与「登记」可用且不列 `.agent`（4.9 PASS）。
- 同名策略：第二份同名 → `旅行-2.mp4` 且原件哈希不变（4.3 PASS）；同名不同扩展名 → `旅行.mov` 独立（4.4 PASS）；项目内已有未登记同名文件 → `新片-2.mp4`，原文件不变（4.5 PASS）。
- **全新空工程第一次登记直接失败**（4.2 FAIL，P1 D-01）：`assets\videos` 不存在导致服务端 `realpath` ENOENT，界面显示「找不到这个文件或文件夹…」；手工建目录后同一路径成功，且素材自动选中、哈希与源文件一致（4.12 PASS 部分）。
- 4.6 并发、4.10 重复/revision 撞车、4.11 写入成功登记失败：NOT TESTED。

### 3.3 计划卡与创作内容

- 计划卡标题/目标/步骤/状态/受限说明齐全（5.1 PASS）；「修改计划」编辑态说明（5.2 PASS）、「保存计划说明」提示明确且 `project.json` 哈希不变（5.3 PASS）；只读态说明（5.4 PASS）。
- 重新提交新计划：新卡提示替代了 1 个旧计划；重新读取会话后旧卡显示「已取消 / 此计划已被后来提交的新计划替代并取消」（5.5 PASS）；**但同一会话内旧卡在重新读取前仍显示「等待你确认」且按钮可点**（D-04，P2）。

### 3.4 成片和剪辑状态 / 渲染状态

- 无剪辑计划时成片区如实显示「还没有成片」及原因（6.1 PASS）。
- 6.2–6.6、7.1–7.4：**NOT TESTED**。本轮合成对话夹具只能产出创作计划（`submitCreativePlan`），未能在真实桌面构造剪辑计划、批准与渲染，因此没有验证成片预览、另存、ZIP 导出、渲染中/完成/失败与自动刷新。**不据此判通过**，建议负责人用真实内测模型或受控夹具补测。

### 3.5 Agent 中断与恢复

- 生成中离开工作区：确认弹窗与文案符合清单（8.4 PASS）；「留在工作区」后生成继续并正常产出计划卡（8.5 PASS）。
- 「停止生成并离开」：已离开、项目内容完整，但**在途助手回复在点击停止后约 3 秒仍被写入会话**（8.6 FAIL，D-05，P2，待确认是否夹具 sleep 不可取消）。
- 8.1–8.3（刷新/重新读取/生成中关闭再启动）：NOT TESTED。

---

## 4. 导览恢复行为的真实桌面结果（重点）

### 4.1 四个导览的自动播放

| campaign | 结果 | 证据 |
| --- | --- | --- |
| home（4 步） | 首次进入首页自动出现，4 步逐一点亮创作输入区 / 项目选择 / 对话模型 / 打开画布（9.1 PASS） | screenshots/01–04 |
| workspace（5 步） | 进入工作区自动出现；1/5 内容导航、2/5 内容详情与下一步、3/5 项目内容与画布、5/5 返回与离开；第 4 步「AI 创作面板」因右侧面板未展开被安全跳过（9.2 PASS，10.14 PASS） | screenshots/09–12 |
| plan（4 步） | 对话出现创作计划卡时自动出现，4 步依次高亮计划卡 / 步骤 / 确认或拒绝 / 修改计划（9.3 PASS） | screenshots/14–17 |
| edit（4 步） | 未出现剪辑计划卡，未触发（9.4 NOT TESTED） | — |

### 4.2 锁定、跳过、完成（同一进程内）

- 导览中：点击高亮创作区后输入 `LOCKTEST` 未进入输入框；点击被遮住的「选择项目文件夹」无反应；滚轮无效；连续 Tab 焦点未进入业务控件（10.1 PASS）。
- 导览中按 Alt+F4 仍弹既有退出确认，取消后导览继续（10.2 PASS）；页面内「关闭窗口」按钮被锁拦截（D-06，P3）。
- 跳过：`skippedRevision=1`、`skippedAt`、进度清除、界面立即可用（10.3 PASS）。
- 完成：`completedRevision=1`、`completedAt`、进度清除，交互锁全部释放（10.4 PASS）。
- 最大化窗口（Win+↑）时气泡与高亮随目标重排并保持在视口内（9.6 PASS，滚动未单独验证）。

### 4.3 跨重启的持久化与恢复 —— **不成立**

| 用例 | 期望 | 实测 |
| --- | --- | --- |
| 10.5 完成后重启不再自动播放 | 不再播放 | **重启后 home 导览从 1/4 重新自动播放；重进项目时 workspace 导览也重新自动播放** |
| 10.6 跳过后重启不再自动播放 | 不再播放 | **状态整体丢失，重新自动播放** |
| 10.7 第 2/4 步异常结束进程后重启恢复 | 从第 2 步恢复 | **重启后显示 1/4，从第 1 步重新开始**（被终止前 leveldb 已写入 `progress{stepId:"project",stepIndex:1}`） |
| 10.8–10.11 | 正常关窗恢复 / 目标不存在回退 / 路由未就绪暂缓 / 恢复后完成 | NOT TESTED（恢复机制在真实桌面不生效，无法按设计验证） |

根因（D-02）：`evideo.tour.state.v1`（以及首页文件夹记忆 `evideo.home.directory.v1`）存在 WebView2 `localStorage`，而页面来源是
`http://127.0.0.1:<随机端口>`——每次启动端口不同（本次观察到 61941 / 56733 / 58261），localStorage 按 origin 隔离，因此跨进程状态全部丢失。
leveldb 证据：`000005.ldb` 中只有旧 origin `_http://127.0.0.1:61941` 的记录；重启后新 origin 写入的是全新状态（`completedRevision/skippedRevision=0`）。
`logs/03-leveldb-origin-evidence.txt`、`logs/tour-state-after-*.json`。

### 4.4 D3 两项已知限制的真实影响

1. **恢复只在目标可见时发生、不主动导航**：本轮无法评估——恢复本身在跨进程不触发（D-02）。进程内未观察到永久锁定。
2. **同一会话内异常结束的 campaign 不再自动恢复**：本轮未观察到该分支导致锁定；但也不构成通过依据。

### 4.5 10.15「不得发生」清单（在已执行范围内）

| 项 | 结论 |
| --- | --- |
| 同时出现两个气泡 / 遮罩 | 未出现（多次自动 + 手动切换页面均为单个气泡） |
| 重复进出页面后监听叠加 | 未观察到（点击一次只触发一次；未做内存/监听计数） |
| 异常中断或恢复后遮罩残留 | 未出现（完成/跳过后遮罩消失；强制结束后重启无残留） |
| `inert` 残留 | 未出现（结束后可点击、可输入、可滚动、可切换视图） |
| 焦点可回到页面 | 结束后可正常点击输入框输入（Tab 未单独复测） |
| 业务交互永久锁定 | 未出现 |
| 关闭窗口仍走退出确认 | Alt+F4 正常；页面内关闭按钮被锁拦截（D-06） |

---

## 5. 67 条用例结果

机器可读：`data/case-results.json`（每条含编号、状态、说明与证据）。汇总：

| 区块 | 用例数 | PASS | FAIL | BLOCKED | NOT TESTED |
| --- | --- | --- | --- | --- | --- |
| 1 首次启动与空工程创建 | 5 | 4 | 1 | 0 | 0 |
| 2 无模型配置和无文件夹状态 | 4 | 2 | 1 | 0 | 1 |
| 3 非空目录进入 | 4 | 0 | 0 | 0 | 4 |
| 4 本机视频登记 | 12 | 8 | 1 | 0 | 3 |
| 5 计划卡说明与重新提交计划 | 5 | 5 | 0 | 0 | 0 |
| 6 成片显示、预览和导出 | 6 | 1 | 0 | 0 | 5 |
| 7 渲染中状态及完成后自动刷新 | 4 | 0 | 0 | 0 | 4 |
| 8 Agent 中断、刷新和离开工作区 | 6 | 2 | 1 | 0 | 3 |
| 9 四个导览 | 7 | 4 | 0 | 0 | 3 |
| 10 锁定、跳过、完成、异常恢复、手动重播 | 14 | 5 | 3 | 0 | 6 |
| **合计** | **67** | **31** | **7** | **0** | **29** |

NOT TESTED 的原因归纳：

- 3.1–3.4：本轮桌面交互预算用于 1/2/4/5/8/9/10，未走查非空目录流程（已准备合成目录 `m5-nonempty`）。
- 4.6 / 4.10 / 4.11：并发与错误时序难以仅靠桌面 UI 构造（UI 已隐藏已登记候选）。
- 6.2–6.6、7.1–7.4、9.4：没有可用的剪辑计划/渲染路径（合成对话夹具只产出创作计划），未构造。
- 8.1–8.3：未在生成中执行页面刷新 / 重新读取 / 关闭应用。
- 9.5、9.7、10.12、10.13：未定位到「帮助 → 新手导览」手动重播入口；未在导览中切换路由。
- 10.8–10.11：跨进程恢复机制在真实桌面不生效（D-02），无法按设计验证。

---

## 6. 缺陷清单（P0–P3）

完整字段见 `data/defects.json`。

| 编号 | 级别 | 用例 | 摘要 | 安全替代路径 |
| --- | --- | --- | --- | --- |
| D-01 | **P1** | 4.2（4.9 同目录依赖） | 全新工程登记本机视频失败：`assets\videos` 不存在 → 服务端 `realpath` ENOENT → 误导提示「找不到这个文件或文件夹…」 | 仅在项目已存在 `assets\videos` 时可用；手工建目录后成功（非普通用户路径） |
| D-02 | **P1** | 1.5、10.5、10.6、10.7（10.8–10.11 连带） | 导览状态与首页文件夹记忆重启后全部丢失：localStorage 按 `http://127.0.0.1:<随机端口>` origin 隔离，每次启动端口不同 | 同一进程内正常（完成后不重播、跳过生效） |
| D-03 | P2 | 2.4 | 同时缺文件夹与模型时只显示文件夹原因，模型原因被 `v-else-if` 隐藏 | 选好文件夹后可见模型原因 |
| D-04 | P2 | 5.5 | 重新提交新计划后，同一会话内旧计划卡仍显示「等待你确认」且按钮可点，重新读取会话后才显示「已取消 / 已被替代」 | 返回首页重进项目即可看到正确状态 |
| D-05 | P2 | 8.6 | 「停止生成并离开」后在途助手回复仍在约 3 秒后写入会话 | 项目内容不丢；可重进会话忽略该回复（待确认是否夹具 sleep 导致） |
| D-07 | P2 | 1.4 | 首页提交的需求没有进入工作区 AI 创作会话（面板显示「新对话」，未调用模型） | 在工作区输入框重新发送 |
| D-06 | P3 | 10.2 | 导览中页面内「关闭窗口」按钮被锁拦截、不弹退出确认；系统级关闭正常 | 用标题栏 X / Alt+F4 |

无 P0。**两条 P1 均落在 M5 的核心承诺上**（本机素材登记、交互式导览的设备级持久化与中断恢复）。

---

## 7. 是否建议正式接受 M5

**不建议正式接受。** 依据任务规则「有 P0/P1 阻断不得建议正式接受」：

1. D-01（P1）使普通用户从新建空工程开始无法完成「本机素材登记」第一步，且提示误导。
2. D-02（P1）使 M5 第二轮重点（导览异常中断恢复）在真实桌面跨进程完全不成立，并连带首页项目文件夹记忆（1.5）失效。

建议负责人：先决定是否修复 D-01 / D-02（属代码修改，本轮按规则未修），修复后重跑本清单的 1.5、4.2、10.5–10.11；并补测本轮 NOT TESTED 的 3.x、6.x、7.x、8.1–8.3、9.4/9.5/9.7、10.12/10.13（需可用的剪辑计划/渲染夹具与手动重播入口）。
M5 维持 `EVIDEO_V2_PRODUCT_MATURITY_M5_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`，不得标记为正式接受。

---

## 8. 证据清单

目录：`verification/evidence/v2-m5-real-desktop-acceptance-20261223/`

| 路径 | 内容 |
| --- | --- |
| `data/environment.json` | 环境、隔离目录、构建、起止时间 |
| `data/git-baseline-before.json` / `git-baseline-after.json` | 基线/收尾工作区 |
| `data/protected-artifacts-before.json` / `-after.json` | 受保护制品哈希（不变） |
| `data/dev-build-summary.json` | dev 构建退出码、被立即停止的自动窗口、仓库 dev 数据未变 |
| `data/case-results.json` | 67 条用例逐条状态与说明 |
| `data/defects.json` | P0–P3 缺陷（复现、影响、实际/预期、证据、替代路径） |
| `screenshots/01…25` | 脱敏截图（导览各步、计划卡、编辑态、登记对话框、无效文件提示、候选列表、素材详情） |
| `logs/01-dev-build.*` | dev 构建输出 |
| `logs/02-app-log-enoent.txt` | 登记失败的服务端 ENOENT 原文 |
| `logs/03-leveldb-origin-evidence.txt` | localStorage origin 证据（旧 origin 与新 origin） |
| `logs/04-plan-records-server.json` | 计划替代/取消的服务端记录 |
| `logs/05-session-tail-after-stop.jsonl.txt` | 「停止生成并离开」后仍写入的助手回复 |
| `logs/06…08-*.txt` | 首页需求未入会话 / 旧卡状态滞后 / 导览中退出确认 的观察记录 |
| `logs/tour-state-*.json`、`logs/09-tour-state-leveldb-raw.txt` | 完成/重启后从 leveldb 解析出的导览状态，以及完成、跳过、workspace 完成时的 leveldb 原始状态序列 |
| `logs/git-status-before.txt` / `-after.txt` | 工作区快照 |
| `logs/synthetic-chat-requests.jsonl` | 合成对话夹具调用记录（仅回环） |
| `harness/*.ps1` / `*.mjs` | 本轮使用的构建、启动、合成夹具、只读检查脚本 |
| `evidence-manifest.json` | `evideoVerify seal` 封存清单（见 §9） |

脱敏：未写入任何账号口令、API Key、Token 或 DPAPI 密文；合成夹具密钥仅为本机占位串。

---

## 9. 封存与 manifest 验证

- `bun verification/evideoVerify.ts seal --dir verification/evidence/v2-m5-real-desktop-acceptance-20261223`
- `bun verification/evideoVerify.ts verify-manifest --dir verification/evidence/v2-m5-real-desktop-acceptance-20261223`
- 两条命令的 ok / checked / missing / mismatched / extra 结果在本次任务的最终答复中记录（封存后不再改动本目录）。

```text
EVIDEO_V2_PRODUCT_MATURITY_M5_DESKTOP_ACCEPTANCE_COMPLETE_PENDING_OWNER_ACCEPTANCE
```
