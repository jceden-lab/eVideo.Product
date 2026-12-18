# EVIDEO-V2-C2 剪辑工程核心能力验收证据（2026-12-17）

- 环境：Windows x64 开发机；官方锁定 `bun@1.4.4`（`toonflow/.hutch/toolchains/bun/1.4.4/windows-x64/bun.exe`）；Node 24.19.0 用于策略测试。
- 输入：全部为本次测试在系统临时目录生成的合成素材（`testsrc` / `sine`），包含中文、空格、特殊字符路径与无音轨片段；无真实模型调用、无真实用户项目、无外发网络。
- FFmpeg：复制到隔离数据目录的 `ffmpeg/win32-x64/` 固定 6.1.1 二进制（`origin=download`），验证了能力探测与固定编码器/滤镜白名单；另验证了缺失工具时不会回退系统 FFmpeg。
- 数据目录：临时隔离 `TOONFLOW_DATA_DIR`；`renderJobs/workspace<hash>/job<id>.json`、临时工程目录均在系统 TEMP 内，测试结束清理。
- 脱敏：证据不包含密钥、Cookie、凭据、真实用户项目路径或截图。

## 已执行验证

| 验证 | 命令/入口 | 结果 |
|---|---|---|
| 剪辑 C2 专项（编译器 golden、FFprobe、真实渲染、取消、中断恢复、finalizing、幂等登记、ZIP、HTTP 路由、FFmpeg 来源策略） | `verification/editing.test.ts` | 12 pass / 0 fail |
| 工程模型回归 | `verification/projectModel.test.ts` | 7 pass / 0 fail |
| Creative Plan v2 回归 | `verification/creativePlanV2.test.ts` | 20 pass / 0 fail |
| Creative Plan v1 / 创作工具/策略回归 | `verification/creativeRuns.test.ts` + `klingVideo45.test.ts` + `verificationTools.test.ts` | 33 pass / 0 fail |
| Node 策略测试（creativePolicy / localGatewayPolicy） | `node --test verification/creativePolicy.test.ts verification/localGatewayPolicy.test.ts` | 12 pass / 0 fail |
| Server typecheck / build | `bun run typecheck` / `bun run build`（apps/server） | 通过 |
| Web typecheck / Desktop typecheck | `bun run typecheck`（apps/web、apps/desktop） | 通过 |

## 真实本地 FFmpeg 渲染结果（合成素材）

- 输入 A：640×360 / 30fps / 2000ms / 有 AAC 音轨，路径 `素材 目录/片段 A.mp4`。
- 输入 B：320×640 / 25fps / 1500ms / 无音轨 / SAR 2:1，路径 `特殊 #1 (测试).mp4`。
- 计划：output 1280×720 / 30fps / MP4 H.264(libx264) + AAC / contain；A 裁剪 0–1500ms，B 裁剪 200–1200ms；计划时长 2500ms。
- 结果：renderJob `succeeded`；输出素材登记为 `assets/editing/<planId>/<renderJobId>.mp4`（origin=derived，derivedFrom 为两个输入 Asset）；FFprobe 实测 H.264 / 1280×720 / 30fps / SAR 1:1 / AAC / 时长容差内（约 2500ms）；原始输入文件字节与哈希未变；暂存 `.evideo-render/<jobId>/output.partial.mp4` 已清理。
- 单测输出见 `editing-test-output.txt`。

## 未在自动化中覆盖（已知限制）

- 真实桌面 UI 端到端点击验收未在本轮执行（仅完成最小 `editPlanCard.vue` 与类型检查）；Agent 真实模型对话未调用（零模型策略）。
- Worker 线程异常退出通过“遗留 running 任务 + 重启对账转 interrupted”等价场景验证，未注入真实 worker 崩溃。
