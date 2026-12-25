# eVideo V2.0 产品成熟度 M5 · 验收缺陷修复证据（开发机）

任务：`EVIDEO-V2-M5-ACCEPTANCE-DEFECT-CLOSURE`　日期：2026-12-23（Asia/Shanghai）
分支 `V1.0.0.0_dev`　HEAD `aeab5405adaf485846fe57a980b515734db00d8e`（未改动、未提交、未推送）

最终状态：`EVIDEO_V2_PRODUCT_MATURITY_M5_DEFECT_CLOSURE_COMPLETE_PENDING_REAL_DESKTOP_RETEST`

> 本轮只修复 `EVIDEO-V2-M5-REAL-DESKTOP-ACCEPTANCE` 的缺陷，不标记 M5 正式接受。报告见
> `docs/eVideoV2M5AcceptanceDefectClosureReport.md`，实施记录见 `docs/eVideoV2ProductMaturityM5Plan.md` 第 11 节。

## 1. 结论

| 项 | 结果 |
| --- | --- |
| D-01（P1）全新工程本机视频登记 | 修复；自动化 + **真实桌面**通过（全新空工程直接登记成功，sha256 与磁盘一致，同名生成 `旅行-2.mp4`） |
| D-02（P1）导览 / 首页文件夹记忆跨进程丢失 | 修复；自动化 + **真实桌面跨进程重启**通过（完成 / 跳过 / 中断恢复 / 文件夹记忆 / 手动重播） |
| D-03（P2）同时缺文件夹与模型 | 修复；自动化 + **真实桌面**通过（两条原因同时可见） |
| D-04（P2）旧计划卡未刷新 | 修复；自动化通过；真实桌面复测留待第二轮 |
| D-05（P2）停止生成后仍在途写入 | 只调查未改代码；探针证明两种停止路径都真正取消 |
| D-07（P2）首页需求未进入会话 | 修复；自动化通过；真实桌面复测留待第二轮 |
| D-06（P3）导览中页面内关闭按钮 | 不处理，已知限制 |

## 2. 环境与隔离

开发机（Windows 11 专业版 10.0.26300）。dev 构建由 `bun apps/desktop/scripts/build.ts dev --profile v2` 从当前工作树重建两次
（21:48:15–21:48:56、21:58:54–21:59:39；第二次含 `settings.stores` 适配器修复），`data/dev-build-summary.json` 记录退出码、
被立即停止的自动窗口，以及仓库 `toonflow\data\settings.json` 与 `creativeRuns` 未变。

应用以完全隔离的 `LOCALAPPDATA` / `APPDATA` / `TEMP` / `WEBVIEW2_USER_DATA_FOLDER` / `TOONFLOW_DATA_DIR`
（`C:\Users\love_\eVideoAcceptance\v2-m5-defect-closure-20261223\acc\...`）直接启动；授权沿用既有 U5-L2 回环 `internal-test`
服务（127.0.0.1:8092，本轮开始时已在运行）；设备槽位复用上一轮验收已激活的合成设备凭据（只读复制
`licenseCredentials.json`，未修改上一轮隔离目录）。未打开任何真实用户项目；未配置对话模型、未调用真实模型、未出网。

## 3. 真实桌面观察（详见 `data/desktop-observations.json`）

1. 首次启动（全新隔离目录）：首页自动出现 home 导览 1/4 → 点完 4 步并「完成」。
2. 结束进程后重启（新端口）：home 导览**不再**自动出现。
3. 首页选择隔离空文件夹 `dc-empty`；结束进程后重启：首页直接恢复该文件夹（不再提示“还没有选择项目文件夹”）。
4. 打开画布进入工作区：workspace 导览首次自动出现（1/5）→ 到 2/5「内容详情与下一步」后**强制结束进程**；
   重启进入同一项目：从 **2/5** 继续（不是 1/5）。结束前 `settings.stores` 里确有 `progress{stepId:"detail",stepIndex:1}`。
5. 点「跳过本次导览」→ 重启 → 进入工作区：home / workspace 都不再自动播放（`skippedRevision=1`，progress 清除）。
6. 画布视图 → 帮助 → 新手导览 →「首次进入」：手动重播 `manualReplays` 0→1，completed / skipped / autoShown 不变，
   手动重播不写 progress；完成后记录仍一致。
7. 全新空工程（只有 `project.json` 与 `画布1.json`）登记本机合成视频：素材出现并自动选中，
   `assets\videos\旅行.mp4` 40976 字节，`project.json` 记 `kind: video`、`origin: original`、sha256 与磁盘一致；
   再登记同一个文件 → `旅行-2.mp4`，原件未被覆盖。
8. 未选文件夹且无模型：两条原因与两个入口同时可见；选中文件夹后只剩模型原因。

未在桌面复测（留待第二轮）：D-04 / D-05 / D-07（需配置合成对话模型）、D-02 的「恢复目标不可见回退」。

## 4. 自动化测试与构建

`data/test-summary.json` 汇总；逐项输出在 `logs/test-*.log`、`logs/typecheck-*.log`、`logs/web-build-smoke.log`。

- `m5DefectClosure` 8 pass；`m5ProductMaturity` 15、`m2PlanCardProductization` 5、`m4BrandCopyI18n` 4、
  `m3ProjectContentWorkspace` 9、`m1RealChatAgent` 6、`projectModel` 7、`m0Migration` 6、`editing` 12、
  `editingC3` 4（批量运行时 1 项既有时间敏感用例偶发失败，单独重跑通过）、`creativePlanV2` 20、`creativeRuns` 21。
- server / web / desktop / i18n typecheck 全部 exit 0；Web 构建冒烟（隔离临时输出）exit 0，1152 文件 / 36,375,426 bytes。
- `i18n extract`：5856 条消息（新增 2 条服务端写入边界错误文案，`en.json` 已补英文，共 4920 键）。
- D-05 探针：`logs/d05-stop-endpoint.json.txt`、`logs/d05-client-abort.json.txt`。

## 5. 脚本（`harness/`）

| 文件 | 用途 |
| --- | --- |
| `runDevBuild.ps1` | 重建 V2 dev 构建并立即停止自动窗口（隔离环境，核对仓库 dev 数据未变） |
| `startAcceptanceApp.ps1` | 以隔离环境启动本轮 dev 构建 |
| `startSyntheticChat.ps1` | 启动回环合成对话夹具（本轮未用于桌面，保留供第二轮） |
| `d05StopProbe.ts` | D-05 只读探针：真实 Local Server + 慢回复合成模型，验证两种停止路径 |

## 6. 脱敏

未写入任何账号口令、API Key、Token 或 DPAPI 密文；合成授权账号与合成对话夹具均为本机回环占位。
`settings.json` 只摘录了 `settings.stores` 里与本轮相关的两个键（`data/device-store-snapshots.json`）。
