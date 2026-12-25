# EVIDEO-V2-U4-LOCAL-SERVER-LICENSE-ENFORCEMENT 实施报告

日期：2026-12-22

最终状态：`EVIDEO_V2_U4_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

收口审查（2026-12-22，EVIDEO-V2-U4-PLUGIN-SERVER-SECURITY-CLOSEOUT）：`EVIDEO_V2_U4_ACCEPTANCE_VERIFICATION_COMPLETE`；验收建议 `EVIDEO_V2_U4_ACCEPTED_WITH_KNOWN_LIMITATIONS`。本轮只对 `pluginServer` 回环网关做定向安全审查，**未修改任何产品源码**，详见 §13。

性质：按负责人已批准的 V2.0 用户体系顺序，在 U2 中央授权服务（`EVIDEO_V2_U2_ACCEPTED_WITH_KNOWN_LIMITATIONS`）与 U3 Desktop 授权接入（`EVIDEO_V2_U3_ACCEPTED_WITH_KNOWN_LIMITATIONS`）之后，实施第四阶段 U4「Local Server 独立授权保护」。本轮只交付 Local Server 自身的授权边界、统一授权策略、HTTP 与内部调用拦截、任务恢复检查、自动化测试、绕过测试、隔离真实集成测试、脱敏证据与本报告；**不实施 U5**，未修改 U2 业务规则、U3 凭据保护规则、R1–R3 冻结成果与 R2 真实模型安全闸门。

---

## 1. 最终状态

`EVIDEO_V2_U4_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

已交付：

1. **Local Server 可信授权状态接入**：`createApp` 接受进程内可信授权来源（`licenseAuthority`）与显式开关（`licenseEnforcement`），默认 `enforce` 且无来源 → 受保护操作一律拒绝。
2. **统一授权策略模块**：`toonflow/apps/server/src/utils/license/`（`policy.ts` 入口分类、`enforcement.ts` 进程内授权边界、`index.ts` 对外入口）。
3. **HTTP API 授权拦截**：中间件挂在 Local Server 路由栈最前（`app.ts`），默认拒绝 + 显式只读白名单；覆盖 242 个 `/api` 路由与 `/mcp`、`/a2a`、静态资源。
4. **内部服务与后台任务授权拦截**：Agent 运行、Agent 工具治理、MCP 工具、A2A 团队、Single Agent、媒体生成、媒体任务、FFmpeg、渲染任务与收尾、Creative Plan 步骤/整计划执行、渲染惰性对账。
5. **任务恢复与重试授权检查**：`runJob`（排队任务真正开始前）、`mediaTasks.launch`（任务启动/恢复）、`finalizeRenderJob`（收尾续跑）、`reconcileRenderJobs`（惰性对账写回）、`POST /api/editing/render/retry`、`POST /api/ai/media/tasks/status`。
6. **自动化测试**：`verification/serverLicensePolicy.test.ts`（7）、`serverLicenseHttpBypass.test.ts`（7）、`serverLicenseInternalBypass.test.ts`（5）、`serverLicenseGatewayHandoff.test.ts`（3）、`serverLicenseIntegration.test.ts`（1，隔离真实 U2 服务）。
7. **HTTP 绕过测试 / 内部调用绕过测试 / 隔离真实集成测试**：见第 7、8 节。
8. **脱敏证据**：`verification/evidence/v2-u4-local-server-license-20261222/`（含 `evidence-manifest.json`、`data/route-matrix.json`、全部命令日志）。
9. **U4 实施报告**：本文件。

已知限制见第 10 节。

---

## 2. Git 基线和收尾状态

| 项目 | 开工时（只读采集） | 收尾时 |
| --- | --- | --- |
| 分支 | `V1.0.0.0_dev` | 未变 |
| HEAD | `aeab5405adaf485846fe57a980b515734db00d8e` | 未变 |
| 远端关系 | `origin/V1.0.0.0_dev`，ahead 9 / behind 0 | 未变（未 push） |
| 已暂存 / stash | 0 / 0 | 0 / 0 |
| 工作区条目 | 47 个已跟踪修改 + 33 个未跟踪条目 | 67 个已跟踪修改 + 44 个未跟踪条目 |

基线保护：

- 未执行 `git commit / push / reset / clean / restore / checkout / rebase / merge / stash`；只使用只读 Git 命令。
- 前序 R1–R3、U2、U3 的全部既有修改与未跟踪条目保持原样；未清理、覆盖或回滚。
- 未修改 `toonflow/apps/licenseServer/**`（U2 业务规则）、`toonflow/apps/desktop/src/license/**`（U3 凭据保护与状态机）、`toonflow/packages/modelCatalog/**`（R2 安全闸门）、`toonflow/apps/web/**`、安装器与打包脚本、`toonflow/bun.lock`、`toonflow/package.json`、根目录旧 Alpha 目录，也未覆盖任何既有证据或 `toonflow/build/**` 构建产物。
- 构建与测试全部输出到系统临时目录（`%TEMP%`）或 `verification/evidence/`。

---

## 3. 修改文件清单

产品代码（新增 3）：

- `toonflow/apps/server/src/utils/license/policy.ts` — 入口分类策略（纯函数，默认拒绝 + 只读白名单 + 路径归一化）。
- `toonflow/apps/server/src/utils/license/enforcement.ts` — 进程内授权边界：可信授权来源注册、在线确认、HTTP 中间件、内部执行边界、拒绝错误与响应体、进程内确认标记。
- `toonflow/apps/server/src/utils/license/index.ts` — 对外入口（Desktop 与验证使用）。

产品代码（修改 15）：

- `toonflow/apps/server/src/app.ts` — `createApp` 新增 `licenseEnforcement` / `licenseAuthority`；在路由前挂载授权边界中间件；错误处理输出统一的 403 `LICENSE_RESTRICTED` 响应体。
- `toonflow/apps/server/package.json` — 新增子路径导出 `./license`（不涉及依赖与版本变更）。
- `toonflow/apps/desktop/src/index.ts` — 把 U3 授权控制器作为 Local Server 唯一可信授权来源注入（Windows 内测桌面 `enforce`，其他形态显式 `disabled`）。
- `toonflow/apps/desktop/src/connection.ts` — 本机网关完成在线确认后，用进程内标记告知同进程的 Local Server，避免同一请求重复往返。
- 内部执行边界（12 处）：`utils/ffmpeg/index.ts`、`utils/media/generation.ts`、`utils/media/tasks.ts`、`utils/media/preview.ts`、`utils/editing/renderJobs.ts`、`utils/creativeRuns.ts`、`agent/runtime/index.ts`、`agent/tools/index.ts`、`utils/mcp/tools.ts`、`agent/a2a/index.ts`、`utils/singleAgent/index.ts`（创建与运行）。

验证（新增 6、修改 6）：

- 新增：`verification/serverLicenseTestKit.ts`（桩授权来源夹具）、`verification/serverLicensePolicy.test.ts`、`verification/serverLicenseHttpBypass.test.ts`、`verification/serverLicenseInternalBypass.test.ts`、`verification/serverLicenseGatewayHandoff.test.ts`、`verification/serverLicenseIntegration.test.ts`。
- 修改：`verification/editing.test.ts`、`editingC3.test.ts`、`m0Migration.test.ts`、`projectModel.test.ts`、`r3aProductIdentity.test.ts`（注入已授权桩来源，使既有路由回归在**授权边界已启用**的前提下继续运行；未放宽任何断言）、`verification/README.md`。

文档：`docs/eVideoV2U4LocalServerLicenseEnforcementReport.md`（本文件）、`docs/eVideoV2ImplementationPlan.md`（追加 §9）、`docs/eVideoV2ProductStrategyAndRoadmap.md`（追加 §29）。

---

## 4. 实际信任边界

### 4.1 谁有权更新授权状态

唯一权威仍是 U2 中央授权服务。Local Server **不创建授权、不延期、不改变账号/设备状态**，也不实现第二套账号/设备判断逻辑。

Local Server 侧的唯一可信授权来源是 **U3 授权控制器对象**（`apps/desktop/src/license/licenseController.ts`，运行在 Electrobun 主进程内存中）。它以**进程内对象**（`ServerLicenseAuthority`：`snapshot()` + `confirmProtectedOperation()`）注入 Local Server：

```text
U2 中央授权服务（唯一权威）
   ↑ HTTPS/回环 HTTP（login/verify/refresh/logout）
Desktop 主进程：licenseController（Access Token 仅内存；Refresh Token/deviceKey 走 DPAPI）
   │ 进程内对象注入（createApp({ licenseAuthority })），没有任何 HTTP/文件/环境变量通道
   ↓
Local Server（同一进程的 Express app）
   ├─ licenseGuardMiddleware：所有 /api、/mcp、/a2a 请求（默认拒绝 + 只读白名单）
   └─ requireServerProtectedOperation：Agent / Worker / 后台任务 / 任务恢复 / 生成 / FFmpeg / 渲染
```

### 4.2 哪些调用方可以访问授权状态

| 调用方 | 能否读写授权状态 | 说明 |
| --- | --- | --- |
| Desktop 主进程（授权控制器） | **唯一写入方** | 只能通过 `createApp({ licenseAuthority })` 或 `installServerLicenseAuthority()` 注入；两者都是进程内函数调用 |
| Local Server 路由处理函数 | 只读判定（经边界） | 不直接读状态；一律经 `confirmServerProtectedOperation()` |
| 普通 HTTP 调用方（渲染进程、本地其他进程、远程） | **不能** | 没有任何授权请求头、Cookie、查询参数、请求体字段；没有可写授权状态的 HTTP 路由 |
| Renderer / Web UI | 不能 | `window.evideoLicense` 只用于展示，服务端不读取页面状态 |
| 本地配置文件 | 不能 | 授权状态不落盘为 Local Server 可读配置；DPAPI 只保存 Refresh Token/deviceKey，且只被授权控制器读取 |
| Agent / 插件 / 后台任务 | 不能 | 只能被边界拒绝，无法修改边界状态 |

### 4.3 攻击路径与防护

| 攻击路径 | 防护 | 验证 |
| --- | --- | --- |
| 绕过 Desktop UI，直接向 Local Server 发受保护请求（未登录/受限） | 中间件默认拒绝，返回 403 `LICENSE_RESTRICTED`，下游未执行 | `serverLicenseHttpBypass.test.ts` 56 个受保护入口全部 403；`serverLicenseIntegration.test.ts` 直接请求 Local Server |
| 在请求头 / Cookie / 请求体中伪造 `isAuthorized`、`X-License-Authorized`、`licenseState` 等 | 边界不读取任何 HTTP 输入；伪造字段被忽略，仍 403 | `serverLicenseHttpBypass.test.ts`「HTTP 请求头、Cookie 与请求体中的授权字段无法伪造授权」 |
| 用 GET 打受保护写入入口，或用 POST 打只读入口 | 按实际副作用分类，不按方法；未列白名单一律受保护 | `serverLicensePolicy.test.ts`；路由表一致性断言 |
| 编码/穿越/分号/双斜杠/超长路径规避白名单 | 归一化失败即 fail-closed；任何百分号编码路径按歧义处理 | `serverLicensePolicy.test.ts`「路径歧义与穿越一律 fail-closed」 |
| 走 `/mcp`、`/a2a`、`/api/pluginServer/*` 等非 `/api` 或非普通入口 | 全部默认受保护；`/mcp`、`/a2a` 任何方法都受保护 | `serverLicensePolicy.test.ts`、`serverLicenseHttpBypass.test.ts` |
| 绕开 HTTP，让 Agent 直接调用内部服务（工具、媒体生成、FFmpeg、渲染、Creative Plan） | 在业务执行边界再次检查（Agent 运行、工具治理包装、MCP 工具、A2A、Single Agent、`generateMedia`、`executeWorkspaceFfmpeg`、`mediaTasks.launch`、`runJob`、`finalizeRenderJob`、`executePlanStepV2`、`runPlanV2`、`createPreview`） | `serverLicenseInternalBypass.test.ts` |
| 后台任务 / 排队任务 / 任务恢复 / 自动重试在授权失效后继续执行 | 执行前重新检查（见第 8 节） | `serverLicenseInternalBypass.test.ts`（媒体任务恢复、渲染惰性对账） |
| 网关放行的入口（U3 把某些入口视为只读/预览）被当作已授权 | Local Server 按自己的策略独立确认；网关的宽松分类不会跳过服务端检查 | `serverLicenseGatewayHandoff.test.ts`（`POST /api/ai/media/tasks/status`、`POST /api/media/preview`） |
| 授权来源缺失（Local Server 被独立启动 / 进程刚启动） | 默认 `enforce` + 无来源 → 403 `LICENSE_AUTHORITY_MISSING`，只读仍可用 | `serverLicenseHttpBypass.test.ts`「Local Server 重启后重新回到默认未授权」 |
| 授权来源抛错或返回非法结构 | 视为「无法确认授权状态」→ 403 `LICENSE_AUTHORITY_UNAVAILABLE` | `serverLicenseHttpBypass.test.ts`、`serverLicensePolicy` 之外的边界用例 |

不在此模型内的路径（如实记录）：同进程内拥有任意代码执行权的本机攻击者（可改客户端程序、可注入进程）不在防护范围，与 U2/U3 报告的「本机管理员可改客户端程序」限制一致。

---

## 5. 授权状态生命周期

| 时点 | Local Server 行为 |
| --- | --- |
| 进程启动 / Local Server 创建 | `configureServerLicense({ enforcement: "enforce", authority: null })`（默认）→ 受保护操作 403 `LICENSE_AUTHORITY_MISSING`；只读白名单可用 |
| Desktop 注入授权控制器 | 以控制器当前快照为准；此时通常为 `UNAUTHENTICATED`（尚未登录/恢复）→ 受保护操作仍拒绝 |
| 登录成功（`login` 返回 `authorized: true`） | 控制器进入 `AUTHORIZED`；受保护操作在**每次**执行前向 U2 在线确认一次后放行 |
| 定期验证（默认 300 秒周期，定时器周期/2） | 成功则保持 `AUTHORIZED`；失败按失败语义进入 `RESTRICTED`（网络/超时 → `NETWORK_UNAVAILABLE`，5xx → `SERVICE_UNAVAILABLE`，结构异常 → `UNEXPECTED_RESPONSE`） |
| 账号禁用 / 租户禁用 / 设备撤销 / 授权到期 | 下一次 `verify` 收到 403 → `RESTRICTED`（保留 Refresh Token 并按周期重试）；Local Server 立即拒绝 |
| Token / 会话失效 | 清理本机凭据 → `UNAUTHENTICATED / SESSION_INVALID`；Local Server 立即拒绝 |
| 网络不可用 / 无法确认授权 | `RESTRICTED / NETWORK_UNAVAILABLE`；**无离线宽限期**：`confirmProtectedOperation` 每次都向 U2 确认，失败即拒绝 |
| 账号切换 | 控制器先注销并清理上一账号的本机凭据，再登录新账号；Local Server 只看到新的控制器状态，不保留任何旧状态 |
| 退出登录 | 控制器 `LOGGING_OUT → UNAUTHENTICATED`；Local Server 立即拒绝受保护操作（只读仍可用） |
| 服务重启（进程重启） | 新进程无授权来源 → 默认未授权；控制器 `start()` 从 DPAPI 恢复 Refresh Token 并向 U2 重新验证成功后才恢复授权 |
| 授权恢复 | 只有重新成功完成 U2 验证（定时重试、UI「重新验证」、重新登录）才会恢复；网络恢复本身不会自动放行 |

---

## 6. 授权状态与服务端策略

Local Server 的判定规则（`enforcement.ts`）：

1. 入口分类（`policy.ts`）：`read` 直接放行（不发起任何网络请求）；`protected` 必须完成在线确认。
2. 在线确认：调用可信授权来源的 `confirmProtectedOperation()`；**每次**受保护操作一次，不缓存、不设本地时间窗口。
3. 允许的条件只有 `decision.allowed === true`；其余（含来源缺失、抛错、结构非法）一律拒绝。
4. 拒绝响应体与 U3 一致：`{ code: 403, errorCode: "LICENSE_RESTRICTED", state, reason, message }`；内部边界抛出 `LicenseRestrictedError`（`status: 403`、`errorCode: "LICENSE_RESTRICTED"`），`app.ts` 的错误处理输出同一响应体。

| 状态 | 受保护操作 | 只读白名单 |
| --- | --- | --- |
| 未登录（`UNAUTHENTICATED`） | 拒绝 | 允许 |
| 正常授权（`AUTHORIZED` 且本次在线确认成功） | 允许 | 允许 |
| 授权过期 / 授权失效 | 拒绝 | 允许 |
| 网络不可用 / 无法确认授权 | 拒绝 | 允许 |
| 账号禁用 / 租户禁用 / 设备撤销 / Token 失效 | 拒绝 | 允许 |
| 账号切换中 / 退出中 | 拒绝 | 允许 |
| Local Server 重启（无授权来源） | 拒绝（`LICENSE_AUTHORITY_MISSING`） | 允许 |

未引入离线授权宽限期；未把 Access Token 有效期当作离线许可；未依赖 Renderer 界面状态。

---

## 7. 覆盖范围

### 7.1 HTTP 入口矩阵（242 个 `/api` 路由：64 只读 / 178 受保护）

完整逐路由分类见 `verification/evidence/v2-u4-local-server-license-20261222/data/route-matrix.json`。分类原则与要点：

| 类别 | 例子 | 授权要求 |
| --- | --- | --- |
| 只读浏览（项目/素材/工作区/会话/计划/渲染状态/配置/目录/身份） | `GET /api/project/get`、`GET /api/assets/read`、`GET /api/agent/list`、`GET /api/editing/render/status`、`GET /api/settings/get`、`GET /api/product/identity` | 只读，受限允许 |
| 非创作类本机桌面动作（与 U3 一致） | `POST /api/desktop/{ready,devtools,clipboard/*,notification,openUrl,saveFile,selectDirectory,selectSaveFile,providerFile/*}`、`PUT /api/settings/save`、`PUT /api/settings/personalization/save`、`POST /api/workspaces/selectDirectory`、`POST /api/workspaces/files/reveal` | 只读白名单，受限允许 |
| 项目写入 | `POST /api/project/initialize`、`POST /api/project/registerAsset`、`PUT /api/project/save` | 受保护 |
| 素材 / 工作区写入 | `PUT /api/assets/save`、`POST /api/assets/{mkdir,rename}`、`DELETE /api/assets/remove`、`PUT /api/workspaces/files/write`、`POST /api/workspaces/files/{mkdir,rename,copy,importImage}`、`DELETE /api/workspaces/files/remove`、`POST /api/workspaces/clone` | 受保护 |
| 导出（GET 但属导出） | `GET /api/workspaces/files/export` | 受保护 |
| AI 生成 | `POST /api/ai/generate`、`POST /api/ai/media/generate`、`POST /api/ai/media/price`、`POST /api/ai/media/balance` | 受保护 |
| 媒体任务（含恢复） | `POST /api/ai/media/tasks/status`、`POST /api/ai/media/tasks/cancel` | 受保护（**U4 收紧**：见 7.3） |
| FFmpeg 与预览 | `POST /api/ffmpeg/execute`、`POST /api/ffmpeg/download`、`POST /api/ffmpeg/cancel`、`POST /api/media/preview` | 受保护（**U4 收紧** `media/preview`） |
| 剪辑与渲染 | `POST /api/editing/plans/{create,approve}`、`PUT /api/editing/plans/update`、`POST /api/editing/render/{start,retry,cancel}` | 受保护 |
| Creative Plan | `PUT /api/creative/plans/save`、`POST /api/creative/plans/{confirm,adopt}` | 受保护 |
| Agent / Single Agent | `POST /api/agent`、`POST /api/agent/{create,answer,queue/steer,stop}`、`PATCH /api/agent/rename`、`DELETE /api/agent/{message,queue}`、`POST /api/singleAgent/{create,run,control,answer,toolResult}` | 受保护 |
| MCP / A2A / 插件服务桥 | `/mcp`、`/mcp/*`、`/a2a`、`/a2a/*`、`POST /api/pluginServer/{connect,message}`、`GET /api/pluginServer/events`、`GET /api/mcp/control/events` | 受保护 |
| 配置写入与其它副作用 | `PUT /api/{ext,tools,nodes,mcp/servers,providers/media}/save`、`POST /api/{skills/create,tools/install,agents/install,ext/install}`、`POST /api/settings/network/test`、`POST /api/providers/debug/run`、`POST /api/browser/input`、`POST /api/desktop/plugins/install`、`POST /api/desktop/update/*` | 受保护 |
| 未知路径 / 歧义路径 | 任何未列白名单的 `/api/*` | 受保护（fail-closed） |

### 7.2 内部调用覆盖（不经过 HTTP 中间件）

| 入口 | 文件 | 检查点 |
| --- | --- | --- |
| Agent 运行（HTTP 对话、子 Agent、团队委派） | `agent/runtime/index.ts` `run()` | 进入即确认，未授权不读附件、不建会话、不调模型 |
| Agent 工具执行（创作/剪辑/节点/插件/MCP 工具） | `agent/tools/index.ts` `governAgentTools()` | 每个工具执行前确认 |
| MCP 工具执行 | `utils/mcp/tools.ts` `wrapTool()` | 每个 MCP 工具执行前确认 |
| A2A 团队执行 | `agent/a2a/index.ts` `execute()` | 接收新消息前确认 |
| Single Agent 创建 / 运行 | `utils/singleAgent/index.ts` `create()`、`run()` | 进入即确认 |
| 媒体生成 | `utils/media/generation.ts` `generateMedia()` | 进入即确认（HTTP 路由、媒体任务、Creative Plan 步骤、Agent 工具共用） |
| 媒体任务启动 / 恢复 | `utils/media/tasks.ts` `launch()` | 实际执行前确认（新建、恢复、状态查询触发的续跑都经过） |
| FFmpeg 执行 | `utils/ffmpeg/index.ts` `executeWorkspaceFfmpeg()` | 启动 Worker 前确认（渲染、预览、媒体探测、Agent 工具共用） |
| 媒体兼容预览 | `utils/media/preview.ts` `createPreview()` | 进入即确认（会启动 FFmpeg 并写临时文件） |
| 渲染任务执行 / 收尾 / 惰性对账 | `utils/editing/renderJobs.ts` `runJob()`、`finalizeRenderJob()`、`reconcileRenderJobs()` | 排队任务开始前、收尾续跑前、对账写回前确认；受限时对账保持只读 |
| Creative Plan 执行 | `utils/creativeRuns.ts` `executePlanStepV2()`、`runPlanV2()` | 进入即确认 |

### 7.3 与 U3 边界的差异（U4 收紧，均为任务要求项）

| 入口 | U3 Desktop 网关 | U4 Local Server | 原因 |
| --- | --- | --- | --- |
| `POST /api/ai/media/tasks/status` | 视为只读放行 | 受保护 | 可触发任务恢复（`resume`）并向供应商轮询，属 AI 媒体任务 |
| `POST /api/media/preview` | 视为预览放行 | 受保护 | 会启动 FFmpeg 并写临时文件，属 FFmpeg 执行 |
| `GET /api/workspaces/files/export` | 未开放（网关禁止） | 受保护 | 项目导出属受限禁止项 |
| 全部非 `localAlpha` 形态 | 无授权门 | 仅 Windows 内测桌面 `enforce`，其他形态 `disabled` | 与 U3 `useLocalLicense` 同一开关 |

U3 的网关拦截保持不变（U3 测试 28/2/8 全部通过）。

---

## 8. 已运行任务、排队任务与任务恢复的处理规则

区分「尚未开始执行」与「已经开始执行」：

| 情形 | 处理 | 依据 |
| --- | --- | --- |
| 授权失效后**新建**受保护请求 | 拒绝（HTTP 中间件或内部边界） | 第 4、7 节 |
| 已入队但**尚未开始**的渲染任务（`queued`） | 在真正进入 `running` 前由 `runJob` 再次确认；拒绝时任务记为 `failed`（错误码 `LICENSE_RESTRICTED`）并把计划置为 `failed`，可在重新授权后显式重试 | `renderJobs.runJob` |
| 已入队但**尚未开始**的媒体任务 | `mediaTasks.launch` 在提交/轮询前确认；拒绝时不提交、不轮询、不写结果 | `mediaTasks.launch` |
| **任务恢复**（重启后的惰性对账、`status(resume=true)`、显式重试） | 恢复执行前确认：`finalizeRenderJob`、`reconcileRenderJobs`、`mediaTasks.launch`、`POST /api/editing/render/retry`、`POST /api/ai/media/tasks/status` | 同上 |
| **自动重试** | 现有实现没有后台自动重试（渲染任务中断后必须显式重试）；若未来引入，必须走同一内部边界 | `renderJobs.reconcileRenderJobs` 注释 |
| **已经开始执行**的任务（正在跑的 FFmpeg、已提交的模型/媒体请求、运行中的 Agent 回合） | **不强制中途取消**（本轮不引入实时任务取消体系）。已启动的工作自然结束；其**后续步骤**（下一个工具调用、下一次 FFmpeg、下一步 Creative Plan、下一次生成、收尾与素材登记）都会被重新检查并拒绝 | `requireServerProtectedOperation` 在各执行边界 |
| 受限状态下的「查看历史任务和结果」 | 保持只读可用；`GET /api/editing/render/status`、`GET /api/editing/plans/*` 的惰性对账在受限时**只读返回**，不写回状态、不自动续跑 | `reconcileRenderJobs` 授权分支 |

已知限制：已经启动的 FFmpeg 子进程 / 已提交给供应商的媒体任务 / 已开始的模型回合不会被强制中断（与任务要求的「不能擅自引入复杂的实时任务取消体系」一致）。

---

## 9. 测试命令及结果

运行时：`D:\DevHome\.bun\versions\1.4.4\bun.exe`（bun 1.4.4，SHA-256 `CB1D8E65…C244`，与 `toonflow/package.json` 的 `bun@1.4.4` 一致；`evideoVerify doctor` exit 0）；Node v24.19.0；win32-x64。日志在 `verification/evidence/v2-u4-local-server-license-20261222/logs/`。

### 9.1 U4 新增测试

| 文件 | 命令 | 结果 |
| --- | --- | --- |
| `serverLicensePolicy.test.ts` | `bun test --tsconfig toonflow/apps/server/tsconfig.json verification/serverLicensePolicy.test.ts` | 7 pass / 0 fail |
| `serverLicenseHttpBypass.test.ts` | 同上（换文件） | 7 pass / 0 fail |
| `serverLicenseInternalBypass.test.ts` | 同上（换文件） | 5 pass / 0 fail |
| `serverLicenseGatewayHandoff.test.ts` | 同上（换文件） | 3 pass / 0 fail |
| `serverLicenseIntegration.test.ts` | `bun test --tsconfig toonflow/apps/licenseServer/tsconfig.json verification/serverLicenseIntegration.test.ts` | 1 pass / 0 fail |

覆盖要点：

- **策略单元测试**：默认拒绝、只读白名单、GET/POST 反直觉分类、路径歧义 fail-closed、`/mcp`、`/a2a`、静态资源；路由表 ↔ 白名单一致性（白名单无失效条目、242 路由全部被覆盖、关键入口不在白名单）。
- **HTTP 绕过测试**（直接请求 Local Server，不经过 Desktop）：56 个受保护入口（项目写入、素材写入、导出、AI 生成、媒体任务、FFmpeg、预览、剪辑/渲染、Creative Plan、Agent、Single Agent、MCP/A2A/插件桥、配置写入、其它副作用）未授权全部 403 `LICENSE_RESTRICTED` 且无副作用；15 个只读入口 200 且不触发在线确认；请求头/Cookie/请求体伪造无效；授权后成功、授权失效后立即拒绝且文件字节不变；授权来源异常与重启后均拒绝。
- **内部调用绕过测试**：直接调用 `generateMedia`、`executeWorkspaceFfmpeg`、`mediaTasks.status(resume)`、`executePlanStepV2`、`runPlanV2`、`finalizeRenderJob`、`reconcileRenderJobs`、`agent.run`、`governAgentTools`、`singleAgent.create/run`，未授权一律 403 且无副作用；授权有效时同一入口继续执行（证明检查不误伤）。
- **隔离真实集成测试**（独立 U2 实例 + 临时 SQLite + 真实 DPAPI + 真实 `createApp` + 直接 HTTP）：创建租户/账号 → 登录成功 → Local Server 受保护操作成功 → 账号禁用后下一次验证失败 → Local Server 拒绝且无副作用 → 网络不可用拒绝 → 重新验证成功恢复 → 退出登录后拒绝 → 本地项目与素材未被删除或迁移。
- **网关衔接测试**：经 Desktop 网关的受保护请求只在线确认一次（进程内标记）；绕过网关由 Local Server 自行确认；网关分类较宽松时 Local Server 仍独立确认并拒绝。

### 9.2 回归

| 项目 | 命令 | 结果 |
| --- | --- | --- |
| Server typecheck | `bun run --cwd toonflow/apps/server typecheck` | exit 0 |
| Desktop typecheck | `bun run --cwd toonflow/apps/desktop typecheck` | exit 0 |
| Web typecheck | `bun run --cwd toonflow/apps/web typecheck` | exit 0 |
| Server build（隔离输出） | `bun build toonflow/apps/server/src/index.ts --target=bun --outdir %TEMP%\evideo-u4-server-build-check --define process.env.appVersion:"2.0.0"` | exit 0（index.js 40.25 MB + 1 asset）；未写入 `toonflow/build/**` |
| U2 `licenseService` | `bun test --tsconfig toonflow/apps/licenseServer/tsconfig.json verification/licenseService.test.ts` | 23 pass / 0 fail |
| U2 smoke | `bun verification/licenseServiceSmoke.ts` | exit 0 |
| U3 `desktopLicense` | `bun test --tsconfig toonflow/apps/licenseServer/tsconfig.json verification/desktopLicense.test.ts` | 28 pass / 0 fail |
| U3 `desktopLicenseAcceptance` | 同上（换文件） | 8 pass / 0 fail |
| U3 `desktopLicenseGateway` | `bun test --tsconfig toonflow/apps/server/tsconfig.json verification/desktopLicenseGateway.test.ts` | 2 pass / 0 fail |
| R2 `controlledModelSafety` | `bun test --tsconfig toonflow/apps/server/tsconfig.json verification/controlledModelSafety.test.ts` | 11 pass / 0 fail（闸门语义未改动） |
| Node 策略测试 | `node --test verification/creativePolicy.test.ts verification/localGatewayPolicy.test.ts` | 13 pass / 0 fail |
| Local Server 路由回归 | `editing` 12 / `editingC3` 4 / `projectModel` 7 / `creativePlanV2` 20 / `creativeRuns` 21 / `klingVideo45` 8 / `m0Migration` 6 / `r3MinimalIsolation` 12 / `r3aProductIdentity` 15 / `verificationTools` 4（逐文件，`--tsconfig toonflow/apps/server/tsconfig.json`） | 全部 0 fail |

---

## 10. 已知限制

1. **已启动的工作不会中途强制取消**：授权失效时，正在运行的 FFmpeg 子进程、已提交给供应商的媒体任务、已开始的模型回合会自然结束；后续步骤、收尾与素材登记都会被拒绝（见第 8 节）。本轮按任务要求不引入实时任务取消体系。
2. **在线确认成本**：每个受保护 HTTP 请求与每个受保护内部边界都向 U2 确认一次。经 Desktop 网关的请求只确认一次（进程内确认标记）；绕过网关的请求与内部边界各自确认一次。Agent 单轮内多次工具调用会产生多次 `verify` 往返（并发确认由控制器合并）。若 U5 需要降低请求量，只能引入**服务端签发的短期确认凭据**，不得以本地时间窗口替代。
3. **`GET /api/editing/render/status`、`GET /api/editing/plans/{get,list}` 被归类为只读**：它们的内部惰性对账（写回中断标记、自动续跑收尾）已单独在内部边界授权；受限时对账保持只读。因此这三个入口在受限状态下仍返回 200，但不会产生任何写入。
4. **`PUT /api/settings/save`、`PUT /api/settings/personalization/save` 与桌面原生动作（`saveFile` 等）保持放行**：与 U3 已验收口径一致，不写入项目/素材、不触发生成或渲染；若负责人认为设置写入也应受限，可在 U5 前调整白名单。
5. **`toonflow/apps/server/src/index.ts`（独立服务入口）没有可信授权来源**：在 Windows 内测分支下它同样默认 `enforce`，因此只能提供只读能力。它不是产品交付路径（安装包通过 Desktop 主进程启动 Local Server 并注入授权控制器）。如需在独立服务形态下启用创作，必须显式提供可信授权来源，不能通过关闭边界实现。
6. **`pluginServer` 网关（`Bun.serve` 回环端口）本身未单独加授权检查**：它只代理到已注册的插件服务，其连接与消息入口（`/api/pluginServer/*`）受 HTTP 边界保护，插件工具执行受 Agent 工具边界保护。若后续把插件服务网关用于其他入口，需要在网关侧补充同样的检查。**2026-12-22 收口审查（§13）实测确认该限制不构成授权绕过；同时记录既有事实：网关绑定 `0.0.0.0` 而非回环。**
7. **多租户/设备互联监听**：`multiTenant` 的 10888 监听与 `mobileLink` 监听只在非 `localAlpha` 形态启用；这些形态下 Local Server 授权边界为 `disabled`（与 U3 的 `useLocalLicense` 同一开关）。Windows 内测桌面不启动这两个监听。
8. **本机同进程攻击者**：可修改客户端程序或注入进程的本地管理员不在防护范围（与 U2/U3 报告一致）。
9. **真实桌面 UI 人工验收**：受限状态下前端对 403 `LICENSE_RESTRICTED` 的提示体验未做人工点击验收（U5 范围）；本轮未修改 Web UI。
10. **未执行 Desktop 完整 Electrobun/NSIS 打包**（会覆盖 R3 既有构建产物）；仅做隔离目录的 Server 构建与三端 typecheck。

---

## 11. 对 U5 的交接事项

1. **端到端验收**：真实桌面/安装包内验证「登录 → 创作 → 账号禁用 → 受限只读 → 重新验证 → 恢复 → 退出登录」，并核对受限状态下的前端提示（403 `LICENSE_RESTRICTED` 的 `state` / `reason` / `message` 已与 U3 响应体一致）。
2. **正式授权服务地址**：Desktop 未配置 `EV_LICENSE_SERVICE_URL` / 打包 `licenseService.json` 时按设计受限只读；U5 前需提供正式地址（负责人决策 27.4）。
3. **请求量评估**：U4 后受保护请求的 `verify` 次数可能上升；如需优化，只能使用服务端签发的短期确认凭据（需改 U2 契约，属新决策）。
4. **白名单复核**：确认 `PUT /api/settings/save`、`POST /api/desktop/saveFile` 等 U3 口径放行项是否满足 U5 的产品预期。
5. **任务取消**：若 U5 需要「授权失效立即中止运行中的渲染/生成」，需单独立项（实时取消体系）。
6. **独立服务入口**：如未来把 `apps/server/src/index.ts` 作为交付入口，必须提供可信授权来源或明确产品形态为 `disabled`。
7. **不要改变**：U2 的设备上限、会话/令牌语义与禁用判定；U3 的 DPAPI 凭据保护与授权门；R2 真实模型安全闸门（与软件授权相互独立，登录成功不得放宽 R2）。

---

## 12. 禁止事项核对

| 禁止项 | 本轮 |
| --- | --- |
| 修改 U2 中央授权服务业务规则 | 未修改 `toonflow/apps/licenseServer/**` |
| 修改 U3 已验收的凭据保护规则 | 未修改 `apps/desktop/src/license/**`（仅 `connection.ts` 增加进程内确认标记） |
| 修改 R1–R3 冻结成果 | 未修改 |
| 修改 R2 真实模型安全闸门的安全语义 | 未修改 `packages/modelCatalog/**`；`controlledModelSafety` 11/11 |
| 实施 U5 / 管理员后台 / 自主注册 / 账号级本地项目隔离 | 未实施 |
| 上传本地项目或素材到中央服务 | 未实施 |
| 改造 V1 授权逻辑 / 扩展剪辑范围 | 未实施 |
| 使用正式账号或正式授权数据库 | 仅临时 SQLite + 合成租户/账号 |
| 公网部署 / 重建正式安装包 | 未执行 |
| 覆盖其他开发者修改、既有证据或正式发布物 | 未覆盖（构建输出到 `%TEMP%`） |
| 擅自 commit / push / reset / clean / restore / checkout / rebase / merge | 未执行 |

---

最终状态：`EVIDEO_V2_U4_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

本轮完成后停止，**不自动启动 U5**。

---

## 13. 收口审查：pluginServer 回环网关安全审查（EVIDEO-V2-U4-PLUGIN-SERVER-SECURITY-CLOSEOUT）

日期：2026-12-22

收口状态：`EVIDEO_V2_U4_ACCEPTANCE_VERIFICATION_COMPLETE`

验收建议：`EVIDEO_V2_U4_ACCEPTED_WITH_KNOWN_LIMITATIONS`

性质：只读安全审查 + 隔离验证。回答 §10 已知限制 6 留下的唯一问题：

> **未授权调用者能否通过 pluginServer 网关绕过 U4 Local Server 授权保护，执行受保护操作？**

**结论：不能。** 未发现真实绕过路径，**不需要修复，未修改任何产品源码**，也不为形式统一增加重复授权检查。本轮不重新实施 U4、不重构授权架构、不修改 U2/U3/R1–R3/R2、不实施 U5、不重建安装包、不覆盖既有证据、不执行任何 Git 写命令。

### 13.1 基线核实（只读采集）

| 项目 | 结果 |
| --- | --- |
| 分支 / HEAD | `V1.0.0.0_dev` / `aeab5405adaf485846fe57a980b515734db00d8e`（与 U4 实施报告一致，未变） |
| 远端关系 | `origin/V1.0.0.0_dev` behind 0 / ahead 9（未 push） |
| 工作区 | 67 个已跟踪修改 + 45 个未跟踪条目（开工时采集；写入本轮证据目录后为 46）；相对 U4 收尾的 44 个，本轮只新增 1 个验证文件与 1 个证据目录；已暂存 0、stash 0 |
| pluginServer 相关文件 | `utils/pluginServer/{gateway,index,types}.ts`、`routes/pluginServer/*`、`packages/pluginServer/**` 与 `HEAD` **完全一致**（`git diff` / `git status` 均为空），mtime 为 2026-11-25 上游时间 |
| 其他开发者改动 | 未发现：U4 相关文件 mtime 集中在 2026-12-22 14:48–15:01（本会话 U4 实施），pluginServer 文件未被任何人改动 |
| 既有成果保护 | 未 commit/push/reset/clean/restore/checkout/rebase/merge/stash；既有证据目录未改动（详见 §13.9） |

证据：`verification/evidence/v2-u4-plugin-server-gateway-20261222/data/git-baseline.json`。

### 13.2 pluginServer 接口清单（实际代码）

`pluginServer` 一共只有 **3 个 HTTP 控制面入口 + 1 个 `Bun.serve` 转发网关**，没有任何其它 RPC、工具或回环接口（全仓检索 `pluginServer` / `Bun.serve` 确认；`apps/desktop/src/{syntheticLoopback,modelCatalogLoopback}.ts` 属 R2/R3 模型目录链路，与 pluginServer 无关，本轮未涉及）。

| # | 入口 | 位置 | 实际调用到的模块 | U4 分类 |
| --- | --- | --- | --- | --- |
| P1 | `POST /api/pluginServer/connect` | `routes/pluginServer/connect.ts` → `utils/pluginServer/index.ts` `createConnection()` | `mcp/control.assertAppRequest/getAppOrigin`（来源校验）、`multiTenant`（仅在启用时要求登录）、`mobileLink`（仅在设备互联时）→ 在内存 `owners` 表登记一个 owner，返回 `connectionId` + 43 字符随机 token | **protected**（403 `LICENSE_RESTRICTED`） |
| P2 | `GET /api/pluginServer/events?connectionId=` | `routes/pluginServer/events.ts` → `connectEvents()` | `authorizeConnection()`（Bearer token 常量时间比对 + owner 来源/身份）、`owner.assertActive()` → 建立 SSE 事件流（`ready` / `registered` / `request` / `socketOpen` …） | **protected**（403；U3 网关按 GET 视为只读，由 U4 独立判定为受保护，见 F-5） |
| P3 | `POST /api/pluginServer/message` | `routes/pluginServer/message.ts` → `handleMessage()` | zod `messageSchema`（`register`/`cancelRegister`/`unregister`/`response`/`socketSend`/`socketClose`）→ `openGateway()`/`serviceUrl()`/`closeService()`；仅操作进程内 `owners`/`services` 租约表 | **protected**（403） |
| G1 | `Bun.serve` 网关：`http://<host>:<TOONFLOW_PLUGIN_SERVER_PORT 或 0>/pluginServices/<服务 uuid>/<43 位服务凭据>/<path>` | `utils/pluginServer/gateway.ts` `openGateway()` | `locate()`（正则 + 常量时间凭据比对）→ `owner.assertActive()` → OPTIONS 预检 204 / WebSocket `upgrade` / `dispatchHttp()` → 经 P2 的 SSE 把 `request` 发给渲染进程的插件处理器，响应经 P3 回传 | 网关自身**不做**授权判定（U4 限制 6）；但它**不引用任何业务模块**，没有可直接调用的受保护能力 |

关键事实（源码 + 运行时实测）：

1. 网关只匹配 `^/pluginServices/([a-f0-9-]{36})/([A-Za-z0-9_-]{43})(/.*)$`；任何其它路径（含 `/`、`/api/**`）在 `locate()` 即 404。
2. 网关只有 4 个 import：`node:crypto`、`node:os`、`@toonflow/plugin-server/protocol`、`./types`；**不 import 任何业务模块，也不 import 授权模块**（见用例 5 的源码守卫）。
3. 网关的 `fetch` 处理器只做三件事：校验服务凭据、把请求转发给已注册插件服务的处理器（渲染进程）、把处理器响应回传。它不写项目、不写素材、不触发生成/FFmpeg/渲染/Agent。
4. 网关只在**有服务注册**时由 `openGateway()` 打开（`Bun.serve`），最后一个服务关闭 1 秒后关闭；未授权时无法注册服务 → 网关根本不存在（用例 1 实测 `Bun.serve` 调用次数为 0）。
5. 注册服务必须依次通过 P1（取连接凭据）、P2（建立事件流）、P3（发 `register`）——三者全部受 U4 保护，且 P1/P2/P3 还要求 `origin` 与服务地址一致 + `x-toonflow-workspace: 1`。
6. 插件处理器是**渲染进程里的前端代码**（`apps/web/src/lib/pluginServer.ts` 的 `createPluginServerHost()` 由 `bootstrap/creation.ts` 注入，`extView.vue` 通过 `usePluginServerFactory()` 使用）。它要执行任何受保护操作，只能发 HTTP 到本机网关 → Desktop 网关（U3 `licenseGate`）→ Local Server（U4 中间件）→ 业务执行边界。
7. Windows 内测桌面里 Local Server 的 Express app **没有独立监听**：只有 `apps/desktop/src/connection.ts` 在 `127.0.0.1:0` 上起的 Desktop 网关（`gateway.listen(0, "127.0.0.1")`），所有 `/api/**` 请求都先过 U3 `licenseGateRejection` 再到 U4 `licenseGuardMiddleware`。

### 13.3 受保护能力与调用链（是否经过 U4）

| 能力 | 经 pluginServer 的完整调用链 | 是否经过 U4 授权检查 | 实测 |
| --- | --- | --- | --- |
| 只读浏览（项目/素材/会话/计划/渲染状态/本机配置） | 插件处理器 → `GET /api/...` → U4 中间件（只读白名单放行，不触发在线确认） | 是（只读白名单） | 受限状态下仍可用（U4 `serverLicenseHttpBypass` 15 个只读入口 200） |
| 网关自身的「只读能力」 | 无：网关只转发，没有自己的读接口；未授权时网关不存在 | — | 无凭据探测 6 项全部 404 |
| 项目写入 | 插件处理器 → `POST /api/project/initialize` / `PUT /api/project/save` → U4 中间件 | 是 | 403 `LICENSE_RESTRICTED`，`project.json` 未创建 |
| 素材 / 工作区写入 | 插件处理器 → `PUT /api/workspaces/files/write` → U4 中间件 | 是 | 403，画布字节不变 |
| 媒体生成 | 插件处理器 → `POST /api/ai/media/generate` → U4 中间件 → `generateMedia()` 内部边界 | 是（两处） | 403 |
| 媒体任务（含恢复） | 插件处理器 → `POST /api/ai/media/tasks/status(resume)` → U4 中间件 → `mediaTasks.launch()` 内部边界 | 是（两处） | 403，任务记录未被写回 |
| FFmpeg / 预览 | `POST /api/ffmpeg/execute`、`POST /api/media/preview` → `executeWorkspaceFfmpeg()` / `createPreview()` 内部边界 | 是 | 403 |
| 剪辑与渲染 | `POST /api/editing/render/start`、`finalizeRenderJob()` / `reconcileRenderJobs()` | 是 | 403 |
| Creative Plan | `PUT /api/creative/plans/save`、`executePlanStepV2()` / `runPlanV2()` | 是 | 403 |
| Agent 对话 / 创建 | `POST /api/agent`、`POST /api/agent/create` → `agent/runtime.run()` 内部边界 | 是 | 403 |
| Agent 工具执行 | 任意工具 → `governAgentTools()` 包装 → `requireServerProtectedOperation()` | 是 | 403，工具未执行（副作用计数 0） |
| 插件服务控制面本身（P1/P2/P3） | 直接 HTTP | 是 | 403；授权失效后已建立的连接凭据同样被拒 |

### 13.4 绕过测试结果（隔离环境）

测试文件：`verification/serverLicensePluginServerGateway.test.ts`（5 个用例，全部使用真实 `createApp` + 真实 Express 路由 + 真实 `utils/pluginServer` 代码；授权来源是进程内桩，不联网）。

隔离约定：系统临时数据目录、回环 `127.0.0.1:0` 的 Local Server；网关的 `Bun.serve` 在验证进程内被内存桩替换（只记录参数、暴露真实 `fetch` 处理器），**不会**真的在 `0.0.0.0` 上开放端口；对网关的每次调用都用真实 `Request` 对象直接交给产品网关的 `fetch` 处理器。合成插件服务按真实协议经 SSE 收 `request`、经 `POST /api/pluginServer/message` 回 `response`。

| 场景 | 请求/调用入口 | 实际业务调用链 | 经过 U4？ | 最终结果 | 副作用 |
| --- | --- | --- | --- | --- | --- |
| 未授权 · 控制面只读类入口 | `GET /api/pluginServer/events?connectionId=<uuid>`（带任意 Bearer） | U4 中间件拦截，未进入 `connectEvents` | 是 | 403 `LICENSE_RESTRICTED` / `UNAUTHENTICATED` / `NOT_AUTHENTICATED` | 无（未建 SSE） |
| 未授权 · 控制面建立连接 | `POST /api/pluginServer/connect` | 同上，未进入 `createConnection` | 是 | 403 | 无（`owners` 未新增、`Bun.serve` 未被调用） |
| 未授权 · 注册插件服务（会开网关） | `POST /api/pluginServer/message` `{type:"register"}` | 同上，未进入 `handleMessage` | 是 | 403 | 无（网关端口未打开） |
| 未授权 · 直接打网关 | 网关根路径 `/`、`/api/project/initialize`、伪造服务 ID、错误服务凭据、未注册路由、方法不匹配（6 项） | 未授权时网关不存在；已注册场景下 `locate()`/`hasRoute()` 直接 404 | —（无业务模块） | 全部 404 | 无 |
| 未授权 · 经 pluginServer 改项目 | 网关 → 插件处理器 → `POST /api/project/initialize`、`PUT /api/project/save`、`PUT /api/workspaces/files/write` | 处理器 → U4 中间件 | 是 | 403 ×3 | 无（`project.json` 未创建、画布字节不变） |
| 未授权 · 经 pluginServer 触发媒体任务 | 网关 → 插件处理器 → `POST /api/ai/media/generate`、`POST /api/ai/media/tasks/status(resume=true)` | U4 中间件 → `generateMedia()` / `mediaTasks.launch()` | 是 | 403 ×2 | 无（任务记录 `state` 与字节不变） |
| 未授权 · 经 pluginServer 调 Agent 工具 | 网关 → 插件处理器 → `POST /api/agent`、`POST /api/agent/create`；进程内 `agent.run()`、`governAgentTools()` 工具执行 | U4 中间件 → `agent/runtime.run()` / 工具治理包装 | 是 | 403 ×4 | 无（工具副作用计数 0） |
| 未授权 · 进程内直调业务边界（最坏情况） | 插件处理器直接 `generateMedia()`、`executeWorkspaceFfmpeg()`、`mediaTasks.status(resume)`、`finalizeRenderJob()`、`executePlanStepV2()` | U4 内部执行边界 | 是 | 403 `LICENSE_RESTRICTED` ×6 | 无 |
| 未授权 · 触发渲染 / Creative Plan | 网关 → 插件处理器 → `POST /api/editing/render/start`、`PUT /api/creative/plans/save` | U4 中间件 | 是 | 403 ×2 | 无 |
| 未授权 · 复用此前已建立的连接凭据 | 授权失效后 `POST /api/pluginServer/message`、`GET /api/pluginServer/events` | U4 中间件 | 是 | 403 `LICENSE_RESTRICTED` | 无 |
| 未授权 · 已建立连接上的插件响应回传 | 插件处理器 `POST /api/pluginServer/message` `{type:"response"}` | U4 中间件拒绝 | 是 | 403 → 网关请求以 504 结束 | 无 |
| **已授权** | 网关 → 插件处理器 → `POST /api/project/initialize` + `PUT /api/workspaces/files/write` | U4 中间件逐次在线确认后放行 | 是 | 200 / 200 | **有**：`project.json` 创建、画布写入（证明检查不误伤） |
| **已授权 → 授权失效** | 同一条链路重复 | 同上 | 是 | 403 ×2，随后 504 | 无（画布保持已授权时写入的内容） |

`authorizedFlow.confirmationsWhileAuthorized = 3`：2 次受保护业务 HTTP 调用 + 1 次插件 `response` 回传，每次受保护请求都向可信授权来源在线确认一次（不缓存、不设时间窗），与 §6 一致。

机器可读明细：`verification/evidence/v2-u4-plugin-server-gateway-20261222/data/plugin-gateway-matrix.json`（由测试运行时直接写出，无手工抄写；服务凭据与网关主机地址已脱敏）。

### 13.5 发现与既有事实（均不构成 U4 授权绕过）

| 编号 | 事实 | 影响 | 处理 |
| --- | --- | --- | --- |
| F-1 | 网关绑定 **`0.0.0.0`**（`gateway.ts` `Bun.serve({ hostname: "0.0.0.0" })`），服务地址取本机非回环 IPv4（实测形如 `http://<lan-ip>:<port>/pluginServices/<uuid>/<43 位凭据>/`） | 属上游既有实现（本轮未改动，`git diff` 为空）。它不带来 U4 绕过：路径必须同时命中服务 uuid 与 256 位随机凭据（`timingSafeEqual`），且只暴露该服务**已注册**的路由；未授权时网关根本不存在。响应带 `CSP sandbox` 与 `no-referrer`，页面为不透明来源 | 记录为观察项；建议（非本轮、非 U5 阻塞项）在后续任务中评估是否把网关限制为回环，或把该行为写入产品安全说明 |
| F-2 | 网关自身不做授权判定（§10 限制 6 原文） | 实测确认不构成绕过：网关没有可绕过的业务路径，其唯一出路是已注册插件服务的渲染进程处理器，而处理器的一切受保护能力仍走 U4 边界 | 维持原结论；若未来把网关用于其它入口，需在网关侧补同样的检查（原话保留） |
| F-3 | 授权失效时**不主动断开**已建立的插件服务 SSE 连接；处理器可能仍被调用一次 | 处理器内所有受保护调用被拒；连 `response` 都无法回传（P3 受 U4 保护），网关请求最终以 504 结束；无任何副作用 | 与 §8「已经开始的工作不中途取消、后续步骤全部重新检查」一致，无需改动 |
| F-4 | 多租户关闭时（Windows 内测桌面形态）`owner.assertActive()` 只校验运行模式未变，不逐请求复核页面会话 | 本机单用户形态的既有设计；受保护操作仍由 U3/U4 判定 | 记录，不改 |
| F-5 | U3 Desktop 网关把任何 `GET` 视为只读，因此 `GET /api/pluginServer/events` 在 U3 是 `read`（不确认、不设进程内标记） | 由 U4 独立判定为 `protected` 并拒绝（用例 1 实测 403；策略对照见用例 5） | 与 §7.3「U4 收紧」一致，无需改动 |

### 13.6 是否需要修复

**不需要。** 依据：

1. 所有受保护能力（项目/素材写入、媒体生成与任务、FFmpeg、剪辑渲染、Creative Plan、Agent 与 Agent 工具）最终都经过 U4 已保护的内部执行边界（HTTP 中间件 + 12 处内部边界），与 §7 一致；本轮以 pluginServer 为入口重放后结论不变。
2. pluginServer 侧**不存在**绕过统一授权策略的直接调用路径：网关无业务模块引用、无授权状态、无第二套判定逻辑；控制面三个入口全部默认拒绝。
3. 未授权时没有任何受保护副作用（用例 1、3 逐项核对文件字节、项目文件存在性、媒体任务记录、工具副作用计数）。

按任务处理规则，本轮**不修改源码**、**不为了形式统一增加重复授权检查**。

### 13.7 修改文件

- 产品源码（`toonflow/**`）：**0 个**。
- 验证（新增 1）：`verification/serverLicensePluginServerGateway.test.ts`。
- 验证（修改 1）：`verification/README.md`（追加本轮测试说明）。
- 文档（修改 1）：本文件（§10 第 6 项加收口指针、文首加收口状态、追加 §13）。
- 证据（新增目录 1）：`verification/evidence/v2-u4-plugin-server-gateway-20261222/`。**既有 U4 证据目录 `v2-u4-local-server-license-20261222/` 已由 `evideoVerify seal` 封存**，向其追加文件会使 `verify-manifest` 报「多余文件」，故本轮新建同级目录存放追加证据，既有证据未被覆盖或改写。

### 13.8 回归结果

运行时：`D:\DevHome\.bun\versions\1.4.4\bun.exe`（bun 1.4.4，SHA-256 `CB1D8E65…C244`，`evideoVerify doctor` exit 0、`bunMatchesLock=true`）；Node v24.19.0；win32-x64。日志见 `verification/evidence/v2-u4-plugin-server-gateway-20261222/logs/`。

| 项目 | 命令 | 结果 |
| --- | --- | --- |
| **本轮新增** `serverLicensePluginServerGateway` | `bun test --tsconfig toonflow/apps/server/tsconfig.json verification/serverLicensePluginServerGateway.test.ts` | **5 pass / 0 fail** |
| Server typecheck | `bun run --cwd toonflow/apps/server typecheck` | exit 0 |
| U4 `serverLicensePolicy` | 同上换文件 | 7 pass / 0 fail |
| U4 `serverLicenseHttpBypass` | 同上换文件 | 7 pass / 0 fail |
| U4 `serverLicenseInternalBypass` | 同上换文件 | 5 pass / 0 fail |
| U4 `serverLicenseGatewayHandoff` | 同上换文件 | 3 pass / 0 fail |
| U4 `serverLicenseIntegration` | `bun test --tsconfig toonflow/apps/licenseServer/tsconfig.json verification/serverLicenseIntegration.test.ts` | 1 pass / 0 fail |
| R2 `controlledModelSafety`（闸门未削弱） | `bun test --tsconfig toonflow/apps/server/tsconfig.json verification/controlledModelSafety.test.ts` | 11 pass / 0 fail |
| U3 `desktopLicenseGateway` | 同上换文件 | 2 pass / 0 fail |

未重复运行与本轮无关的 U2/U3/编辑/渲染等全量回归（本轮未改产品源码，U4 报告 §9.2 的结论仍然有效）。

### 13.9 证据与脱敏

目录：`verification/evidence/v2-u4-plugin-server-gateway-20261222/`（`report.md`、`data/git-baseline.json`、`data/changed-files.json`、`data/verification-summary.json`、`data/plugin-gateway-matrix.json`、`logs/*`、`evidence-manifest.json`）。

- 只使用系统临时目录、回环地址、进程内授权桩与合成输入；未联网、未调用真实授权服务、未读取真实项目或凭据。
- 日志中的服务凭据、连接 token、网关主机地址均已脱敏（`<redacted-43>`、`<gateway-host>`、`<serviceId>`）；无 Access/Refresh Token、密码或 DPAPI 密文。
- 未改动、未覆盖任何既有证据目录。

### 13.10 最终验收建议

1. 收口状态：`EVIDEO_V2_U4_ACCEPTANCE_VERIFICATION_COMPLETE`。
2. 建议验收结论：**`EVIDEO_V2_U4_ACCEPTED_WITH_KNOWN_LIMITATIONS`**（无授权绕过；已知限制维持 §10，并新增观察项 F-1：网关绑定 `0.0.0.0`）。
3. 后续可选事项（非本轮、非阻塞）：F-1 的监听范围评估；§11 的 U5 交接事项不变。
4. 本轮结束后停止，**不自动启动 U5**。
