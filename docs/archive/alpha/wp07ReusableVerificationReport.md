# eVideo V2.0 WP-07 可复用验证能力实施与验证报告

日期：2026-12-17（Asia/Shanghai）

## A. 最终状态

`WP07_REUSABLE_VERIFICATION_READY_FOR_OWNER_ACCEPTANCE`

负责人验收：2026-12-17 验收通过（WP-07）；V2.0 第一阶段整体最终状态：`V2_PHASE1_ACCEPTED_WITH_KNOWN_LIMITATIONS`。

WP-07 原定目标完成：在现有 `verification/evideoVerify.ts` 和 tests 基础上补齐了前面工作包实际需要复用的验证能力；未建设测试平台、未修改产品源码、未新增依赖、未调用真实模型。

## B. 多 Agent 分工与实际交付

### 第一阶段：并行只读调查

| Agent | 任务 | 实际交付 |
| --- | --- | --- |
| A | 现有自动化测试、工具、数据与验证基础设施 | 盘点 4 个测试文件、`evideoVerify.ts`、`syntheticAgentServer.ts`、4 个证据目录；识别证据清单、adoptions/媒体任务一致性、README 命令缺口 |
| B | 桌面验证、Computer Use、截图与证据机制 | 复盘前几轮隔离根/启动/合成 Chat/CUA 截图/重启/审计方式；确认 ACL 导致验收根不在 TEMP、启动与进程归属无脚本、doctor 未校验 Bun 版本等缺口 |
| C | WP-03 至 WP-06 验证能力复用、重复与缺口 | 识别 `governAgentTools`、`savePlanEdits`、`localWrite` 覆盖保护、网关规范化拒绝、任务/checkpoint 检查等自动化缺口 |

### 第二阶段：并行实施与集成

- 主 Agent：实现 `verification/verificationTools.ts`、`verification/desktopSandbox.ts`，扩展 `verification/evideoVerify.ts` 与 `verification/README.md`；解决接口冲突并完成集成验证。
- Agent A（沿用）：仅改 `verification/localGatewayPolicy.test.ts`，新增方法限制、规范化、编码/穿越/反斜杠拒绝测试。
- Agent C（沿用）：仅改 `verification/creativeRuns.test.ts`，新增 `savePlanEdits` 保留 Prompt Skill 追溯、`localWrite` 越界和已有文件不覆盖等测试。
- 主 Agent 集成时补 `governAgentTools` 实际包装入口回归测试。
- 未修改任何产品源码；历史 evidence 目录保持只读。

## C. 实际复用与新增能力

### 复用

- 现有 `verification/evideoVerify.ts` CLI、Node/Bun 原生测试框架、已有回环 Mock Kling 与隔离媒体适配器模式、现有 `verification/syntheticAgentServer.ts`、现有证据目录和截图。
- 现有 `verification/creativeRuns.ts` / `creativePolicy.ts` / `localGatewayPolicy.ts` 验证对象。
- 未引入新依赖、新测试框架、CI、缺陷管理平台。

### 新增/增强

| 文件 | 能力 |
| --- | --- |
| `verification/verificationTools.ts`（新增） | `seal`/`verify-manifest` 证据目录 SHA-256 清单生成与缺失/篡改/多余检测；`inspect-plan` 增加 `adoptions`、旧 `adoptedPath`、媒体任务状态/请求提示词/产物引用/checkpoint 文件哈希核对；仅允许 `verification/evidence` 子目录或 TEMP 内 `evideo-verify-*`。 |
| `verification/desktopSandbox.ts`（新增） | 可复用桌面沙箱：`prepareDesktopIsolation` 创建隔离根、解包 stable 归档、写隔离设置/用户资料、可选种子化合成 Chat 模型目录；`startDesktop`/`stopDesktop` 复放隔离环境并只停止根目录内进程。 |
| `verification/evideoVerify.ts`（扩展） | `doctor` 强制 `bun@1.4.4` 锁版本、输出构建归档 SHA-256/build hash、可选只读正式 Model Catalog 摘要；新增 `seal`、`verify-manifest`、`prepare-desktop`、`start-desktop`、`stop-desktop`；`inspect-plan --tasks`；`inspect-plan`/`doctor` 可使用专用 `eVideoAcceptance` 根；cleanup 仍仅限 TEMP `evideo-verify-*`。 |
| `verification/README.md` | 补齐现有测试命令、工具治理/证据封存/桌面沙箱用法、官方 Bun 1.4.4 约束、CUA 截图证据约定。 |
| `verification/verificationTools.test.ts`（新增） | 清单闭环、inspect-plan adoptions/tasks 不一致检测、隔离 env 生成、doctor CLI 版本校验测试。 |
| 现有测试文件（追加） | 网关方法/路径规范化安全回归；`savePlanEdits` 追溯保留；`localWrite` 越界与不覆盖；`governAgentTools` 包装入口回归。 |

## D. 验证结果

| 项目 | 结果 |
| --- | --- |
| Bun 测试 | **41 pass / 0 fail**（`creativePolicy` 3、`creativeRuns` 21、`localGatewayPolicy` 5、`klingVideo45` 8、`verificationTools` 4） |
| Node 测试 | **8 pass / 0 fail**（`creativePolicy` 3、`localGatewayPolicy` 5） |
| 类型检查 | Server / Web / Desktop 均 exit 0（产品源码未改） |
| 构建 | 复用 WP-06 已构建 stable 归档 `gel7ounvjala` / SHA-256 `9cda547f…45bdd7`；未重新打包 |
| doctor | 官方 Bun 1.4.4：exit 0，`bunMatchesLock=true`；系统 PATH Bun 1.3.13：exit 1，`bunMatchesLock=false` |
| inspect-plan | 对 WP-05 真实验收数据（`data` + 工作区 + 计划 ID）只读核对：`ok=true`，2 条 adoptions `match=true`，2 个媒体任务 `ok=true`；`hasProviderTaskId=false` 仅作诊断，不因已知 `WP05-REAL-01` 失败 |
| 桌面沙箱 | `prepare-desktop` 新建隔离根并解包；`start-desktop` 启动真实桌面窗口（标题 eVideo，显示 `wp07-skill-smoke` 与 `WP07 合成 Chat`）；`stop-desktop` 停止仅属于该根目录的 launcher/bun 进程，`remaining=[]` |
| 证据封存 | `seal`/`verify-manifest` 自动化测试覆盖正常、篡改、缺失、多余文件 |
| 真实模型调用 | **0 次** |

证据目录：`verification/evidence/wp07-verifiable-tools-20261217/`（截图 `01`、doctor `02`、inspect-plan `03`、start/stop `04`/`05`、smoke summary `06`、测试日志 `07`/`08`、审计 `09`）。

## E. 发现的可靠性与体验问题

- `doctor` 之前只打印 Bun 版本、不校验版本；PATH 中 1.3.13 仍 exit 0。现已强制失败。
- 之前验收根受 ACL 限制放在 `eVideoAcceptance`，导致 `inspect-plan`/`cleanup` 无法使用；现 `inspect-plan`/`doctor` 可使用该专用根，`cleanup` 仍只处理 TEMP 安全范围。
- 前几轮启动、隔离 env、进程归属、合成模型种子均是一次性操作；现可用 `prepare-desktop`/`start-desktop`/`stop-desktop` 复用。
- 证据清单之前手工散落且部分目录缺失；`seal`/`verify-manifest` 提供统一格式。
- `WP05-REAL-01`（Kling `checkpoint.providerData` 持久化）未处理；`inspect-plan --tasks` 能报告 `hasProviderTaskId=false` 但按已知限制不失败。
- 未建设视觉 diff/自动截图平台；CUA 仍为人工操作并保存截图，避免超出 WP-07 范围。

## F. 未完成事项与对第一阶段影响

- 真实 Kling 视频账单与模型专属 Prompt Skill 的真实生成质量仍待负责人另行授权；不影响 WP-07 验证能力交付。
- 证据封存只支持显式本地目录；不自动跑 CI、不连接共享服务。
- V2.0 第一阶段最终验收状态：`V2_PHASE1_ACCEPTED_WITH_KNOWN_LIMITATIONS`（负责人 2026-12-17 批准）。WP-05–WP-07 的核心闭环、受治理执行、Prompt Skill 机制和可复用验证工具已通过；已知限制为真实生成质量的独立授权验证、Kling 视频账单未核实与 `WP05-REAL-01` 非阻断持久化缺陷。

## G. 结论

满足 WP-07 “可复用验证能力”完成定义；可在负责人验收后结束 V2.0 第一阶段本轮实施。本轮未自动进入下一阶段。
