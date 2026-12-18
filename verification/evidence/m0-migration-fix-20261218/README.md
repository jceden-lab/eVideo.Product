# EVIDEO-V2-M0-MIGRATION-FIX · 隔离迁移验收证据

日期：2026-12-18（Asia/Shanghai）

最终状态：`EVIDEO_V2_M0_IMPLEMENTATION_COMPLETE_WITH_LIMITATIONS`

范围：仅按第 18 节调查结论关闭 M0-01（成片恢复路径）与 M0-02（Creative Plan 历史不可用提示）。未开始 B-lite、ZIP 导入 UI、B-01、A-02 或正式 NSIS 验收。

## 1. 基线与边界

- 分支 / HEAD：`V1.0.0.0_dev` / `327705043a4769e7a8b1e65765b270045d75c582`，相对 `origin/V1.0.0.0_dev` 仍为 ahead 5 / behind 0。
- 开工前：25 个已跟踪修改、21 个顶层未跟踪项；本轮未执行 `fetch/reset/clean/restore/checkout/rebase/merge/commit/push`。
- 工具：锁定 Bun 1.4.4（`toonflow/.hutch/toolchains/bun/1.4.4/windows-x64/bun.exe`），Node `v24.19.0`；`doctor-final.json`：`bunMatchesLock=true`、`productVerificationImports=[]`。
- M0 桌面归档：`82336354` 字节，SHA-256 `5977f0b502306c23e657672edb9ee682e2a4135e6f7132250e252c4b6a24200f`，buildHash `3tz2oo14o4rna`。
- 旧归档 `62691a8d…69e15` 在构建前备份，M0 归档复制到隔离制品目录后已恢复原 `stable-win-x64`；旧证据未改写。
- 环境为 **Windows x64 开发机、隔离解包归档、合成输入**，不是干净机、正式 NSIS 安装包或真实模型验收。

## 2. 修改范围

- `toonflow/apps/web/src/lib/editOutput.ts`：从 `outputAssetId -> project.assets[].path` 解析成片；安全相对路径校验；文件读取后的 SHA-256 校验；明确的缺失/错误文案。
- `toonflow/apps/web/src/lib/creativePlanError.ts`：只将 HTTP 404 转为历史不可用提示；500、其他 HTTP 状态与连接失败保留错误语义。
- `toonflow/apps/web/src/components/agent/editPlanCard.vue`：播放、另存、定位共用同一个已校验路径/结果；未就绪时禁用按钮；renderJob 元数据与流程保持不变。
- `toonflow/apps/web/src/components/agent/creativePlanCard.vue`：404 使用中性历史不可用区；其余错误仍显示真实原因；v1/v2 正常计划卡不变。
- `verification/m0Migration.test.ts`：6 项新验证。
- `docs/eVideoV2EditingArchitecture.md` 第 19 节与 `docs/eVideoV2ImplementationPlan.md` 顶部状态：记录本轮实现与验收。

未修改 `project.json` schema、EditPlan/renderJob 状态机、服务端路由、Agent 工具或 `videoPlayer.vue`；没有新增测试框架或产品依赖。

## 3. 根因与行为

EditPlan 的成片引用权威在项目内（`outputAssetId -> Asset.path/sha256`）。迁移后 `project.json` 与派生 MP4 都在，但 renderJob 不在新 dataDir，旧卡片只读 `renderJob.output.path`，所以播放器、保存、定位一起失效。修复后：

1. succeeded 计划有 `outputAssetId` 时，先从当前 `project.assets` 找 Asset，验证 `derived` + `video` + 安全项目相对路径；不凭文件名或用户输入找文件。
2. 通过既有工作区读取端点获取字节，该端点继续用 `resolveWorkspacePath` 检查 realpath 与工作区边界；前端用 Web Crypto 复核 SHA-256，只有匹配才创建 Blob URL 并挂载播放器。
3. 另存使用同一份已校验字节；定位使用同一个已校验路径，且仅在 ready 后可用；文件缺失或哈希不符时按钮禁用并显示明确错误。
4. renderJob 存在时仍显示其状态、进度、错误和输出元信息；无 job 时不创建假任务、不改计划状态、不重新渲染。
5. Creative Plan 仅把 HTTP 404 映射为“该创作计划记录未随项目迁移到当前环境。项目中的创作内容和已生成素材不受影响。”；500/断网不转换、不吞掉。

## 4. 自动化结果

锁定 Bun 1.4.4 按既有约定**逐文件**运行，合计 **82 pass / 0 fail**：

| 套件 | 通过 | 日志 |
| --- | ---: | --- |
| `verification/m0Migration.test.ts`（新增） | 6 | `logs/test-m0Migration.txt` |
| `verification/projectModel.test.ts` | 7 | `logs/test-projectModel.txt` |
| `verification/creativePlanV2.test.ts` | 20 | `logs/test-creativePlanV2.txt` |
| `verification/editing.test.ts` | 12 | `logs/test-editing.txt` |
| `verification/editingC3.test.ts` | 4 | `logs/test-editingC3.txt` |
| `verification/creativeRuns.test.ts` | 21 | `logs/test-creativeRuns.txt` |
| `verification/klingVideo45.test.ts` | 8 | `logs/test-klingVideo45.txt` |
| `verification/verificationTools.test.ts` | 4 | `logs/test-verificationTools.txt` |

Node 24 策略测试 `creativePolicy` + `localGatewayPolicy`：**13 pass / 0 fail**（`logs/test-node-policy.txt`）。`apps/web` 与 `apps/server` 的 `typecheck` 均通过（`logs/typecheck-web.txt`、`logs/typecheck-server.txt`）。

多个验证文件合并到同一 Bun 进程会因各自设置 `TOONFLOW_DATA_DIR`、共享模块缓存而相互影响；这与既有测试结构有关，本轮按单文件独立运行，不把合并运行的夹具干扰算作产品回归。

M0 新测试直接覆盖：原工程有 succeeded renderJob 与迁移副本无 job 的同一路径；job 路径冲突时 Asset 优先；outputAssetId 不存在；路径穿越/绝对路径/ADS/保留名/暂存路径拒绝；文件缺失；SHA-256 不一致不产出 bytes；真实回环 HTTP 读取与 404/500/断网和 200/v1/v2 差异；恢复不改 `project.json`、不创建 renderJob/staging/FFmpeg/mediaTasks。

## 5. 隔离桌面迁移验收

新根：`C:\Users\love_\eVideoAcceptance\m0-migration-fix-20261218`。旧 phase2 导出 ZIP `df7517bd…e28d` 仅作为手工解包夹具放入全新空工作区；新 dataDir 初始不存在 `creativeRuns`、`renderJobs`、`mediaTasks`。

| 项目 | 观察 |
| --- | --- |
| 迁移前后 | 原 dataDir 三类历史目录存在；新 dataDir 三类均不存在，且 `ffmpeg/` 不存在；工作区无 `.evideo-render` |
| `project.json` | revision 17、plan revision 2 succeeded、outputAssetId `fe5cdb21…`；SHA-256 `10a12f1a…e73d`，与旧 ZIP 内逐字节相同，全部 UI 操作后不变 |
| 成片 Asset | `assets/editing/72571fb9-82b7-4a44-be7b-2a1328b3e447/b5b01832-9d46-4179-9c47-967a6c7cee74.mp4`，217,907 字节；文件与 Asset SHA-256 均为 `a9992470785c3b8ae4be08abee0fb567771c01b201ddd4bdf0bbed746101bce6` |
| 播放 | 无 renderJob 仍显示播放器（00:00/00:08）；点击播放到 00:02/00:08（SHOT 01 - TOWN）并出现暂停按钮 |
| 另存 | 真实系统另存对话框写出 `exports/m0-restored-output.mp4`，217,907 字节，SHA-256 与 Asset/工作区文件完全一致 |
| 定位 | 打开新 Explorer 窗口至 `assets/editing/72571fb9-…`，目录内显示该唯一成片 MP4 |
| Creative Plan 404 | 旧会话卡片显示“历史创作计划暂不可用”及规定友好文案；无技术性 404 文本、无重建/执行按钮、未创建 creativeRuns |
| F5 | 重新打开对话后播放器恢复为 00:00/00:08；历史提示保持友好 |
| 桌面重启 | `stop-desktop` 后 `start-desktop`，打开工程与历史对话，播放器与友好历史提示均恢复 |
| 哈希不一致 UI | 临时追加字节并刷新：显示“成片文件完整性校验失败（SHA-256 不一致），已阻止播放、保存和定位。”；无播放器，保存/定位 disabled；恢复原文件刷新后播放器重新可用 |
| 文件缺失 UI | 临时移走文件并刷新：显示“成片文件不存在：…。不会自动重新渲染。”；无播放器，保存/定位 disabled；恢复文件刷新后播放器重新可用 |
| 无 FFmpeg/模型 | 全流程无 FFmpeg 进程；新 dataDir 始终无 `renderJobs/mediaTasks/ffmpeg`，工作区无暂存；只配置本地项目与旧会话，无 Provider/模型请求 |

定位窗口检查：新 Explorer 窗口 ID `76221396`，窗口路径为 `...\workspaces\m0-migrated-story\assets\editing\72571fb9-82b7-4a44-be7b-2a1328b3e447`。保存对话框为本轮真实系统另存对话框的验证 helper；仅向文件名框填入隔离绝对路径并调用“保存”，文件由产品 `saveFile` 流程写出。

最终桌面进程已停止（`logs/stop-desktop-final.json` 显示 `remaining=[]`）；隔离根与制品保留供负责人复核。所有截图仅来自隔离验收内容，已移除调试截图。

## 6. 证据索引

- `data/git-baseline.json`：实施前 Git 与保护基线。
- `data/build-summary.json`、`data/m0-build.metadata.json`、`logs/prepare-desktop.json`：M0 构建与隔离解包。
- `data/test-summary.json`、`logs/test-*.txt`、`logs/typecheck-*.txt`：自动化与类型检查。
- `data/runtime-state.json`：最终工程/Asset/另存哈希、目录不存在证明、进程观察。
- `data/ui-observations.json`：桌面动作、结果、负向验证与限制。
- `screenshots/01–10`：播放器恢复、播放、另存、定位、Creative Plan 提示、F5、重启、哈希错误、缺失文件。
- `logs/start-desktop.json`、`logs/restart-desktop.json`、`logs/stop-desktop*.json`：隔离进程生命周期。
- `harness/driveNativeSaveDialog.ps1`：仅用于隔离系统另存对话框的验证 helper。

## 7. 已知限制

1. Creative Plan 记录与 renderJob 仍不随项目 ZIP 携带；B-lite、ZIP 导入 UI、B-01 未实施。
2. 迁移后无 job 时仅显示项目内审批/Asset 信息，不再显示原 job 的宽度/帧率/进度等运行元信息；有 job 时保持原显示。
3. 旧工程 Asset 的 `sha256` 为 schema 可选字段；缺失时兼容读取，存在时必须匹配。
4. 验收为开发机隔离归档与合成输入，不等同干净机/正式 NSIS、真实用户项目或真实模型调用。
