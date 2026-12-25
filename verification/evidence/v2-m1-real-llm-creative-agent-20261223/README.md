# v2-m1-real-llm-creative-agent-20261223

EVIDEO-V2-PRODUCT-MATURITY-M1 真实 LLM 创作 Agent 的验证证据（开发机，隔离临时目录，未构建/未安装/未提交）。

状态：`EVIDEO_V2_PRODUCT_MATURITY_M1_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

## 内容

| 文件 | 说明 |
| --- | --- |
| `data/m1-real-chat-acceptance.json` | 负责人已配置真实对话模型的验收摘要（`verification/m1RealChatAcceptance.ts --report`）。不含任何密钥；模型只记 ID 与协议 |
| `data/toolchain.json` | 本轮工具链与锁版本核对（Bun 1.4.4，SHA-256 与 `packageManager` 一致） |
| `data/git-baseline.json` | 本轮结束时的分支 / HEAD / `git status` 行数（未提交、未推送） |
| `logs/01-controlledModelSafety.txt` | `bun test verification/controlledModelSafety.test.ts`（按 R2 修订策略重写，13 pass） |
| `logs/02-m1RealChatAgent.txt` | `bun test verification/m1RealChatAgent.test.ts`（新增，5 pass，确定性回环对话服务） |
| `logs/03-creativePlanV2.txt` | `bun test verification/creativePlanV2.test.ts`（定向回归，20 pass） |
| `logs/04-creativeRuns.txt` | `bun test verification/creativeRuns.test.ts`（定向回归，21 pass） |
| `logs/05-projectModel.txt` | `bun test verification/projectModel.test.ts`（定向回归，7 pass） |
| `logs/06-creativePolicy-node.txt` | `node --test verification/creativePolicy.test.ts`（6 pass） |
| `logs/07..09-typecheck-*.txt` | `bun run typecheck`（server / web / desktop，均 exit 0） |
| `logs/10-m1-real-chat-acceptance.txt` | 真实模型验收运行日志（15 项检查全部 PASS；已脱敏，无密钥） |

## 真实模型验收

- 运行：`D:\DevHome\.bun\versions\1.4.4\bun.exe verification/m1RealChatAcceptance.ts --report <路径>`（开发机，隔离临时数据目录，回环 Local Server）。
- 模型：负责人本机 V1 模型配置中已保存的对话连接与 DPAPI 凭据，只读复制到临时目录后在进程内解密；不打印、不落盘、不写入证据。
- 覆盖：真实 LLM 多轮对话 → Creative Plan v2 → 用户确认 → `executeCreativePlan` → `project.json` 故事/镜头持久化；媒体阶段真实 LLM 经 `listMediaModels` 只看到本机合成图片/视频模型并按其规划，执行产出真实文件；错误凭据返回失败原因。
- 观察：真实模型曾一次在 120 秒超时后把该轮标记为 interrupted（无副作用），追问后完成。

## 未验证 / 边界

- 未做真实桌面 UI 走查、干净机安装、正式构建（属 M5/R4 与负责人人工验收）。
- 真实图片/视频 Provider 仍被禁止，本轮只验证其被阻止（请求计数 0）与合成媒体可用。
- 测试为开发机结果，不代表干净机或安装包行为。
