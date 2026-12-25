# EVIDEO-V2-U4 收口 · pluginServer 回环网关安全审查 · 脱敏证据

日期：2026-12-22 · 收口状态：`EVIDEO_V2_U4_ACCEPTANCE_VERIFICATION_COMPLETE` · 验收建议：`EVIDEO_V2_U4_ACCEPTED_WITH_KNOWN_LIMITATIONS`

完整报告：`docs/eVideoV2U4LocalServerLicenseEnforcementReport.md` §13。

> 本目录是 U4 证据的**追加**目录。既有 `verification/evidence/v2-u4-local-server-license-20261222/` 已由 `evideoVerify seal` 封存，
> 向其追加文件会使 `verify-manifest` 报“多余文件”，因此追加证据放在同级新目录，既有证据未被改写。

## 目录

- `data/git-baseline.json` — 开工时只读采集的 Git 状态与相关文件 mtime。
- `data/changed-files.json` — 本轮新增/修改文件；产品源码为 0。
- `data/plugin-gateway-matrix.json` — 由 `serverLicensePluginServerGateway.test.ts` 运行时直接写出的机器可读明细（凭据、服务 ID、网关主机地址已脱敏）。
- `data/verification-summary.json` — 命令与结果。
- `logs/` — 每条命令的原始输出（Bun 1.4.4 / Node 24 / win32-x64）。
- `evidence-manifest.json` — 本目录封存清单（`evideoVerify seal` 生成）。

## 结论摘要

| 项 | 结果 |
| --- | --- |
| 未授权调用者能否经 pluginServer 绕过 U4 | **不能**（未发现真实绕过路径） |
| pluginServer 接口总数 | 3 个 HTTP 控制面入口 + 1 个 `Bun.serve` 转发网关；全部默认拒绝，网关不引用任何业务模块 |
| 未授权时网关是否存在 | 否（`Bun.serve` 未被调用；无服务可注册） |
| 网关无凭据探测（6 项） | 全部 404 |
| 未授权经 pluginServer 触发项目/媒体/Agent/渲染/Creative Plan | 全部 403 `LICENSE_RESTRICTED`，无副作用（文件字节、项目存在性、任务记录、工具副作用计数均核对） |
| 已授权链路 | 正常（200，项目真正创建、画布写入），每次受保护调用在线确认 1 次 |
| 授权失效后同一链路 | 立即 403；插件响应也无法回传（控制面被拒）→ 网关请求 504；无副作用 |
| 是否需要修复 | 不需要；产品源码 0 修改 |
| 本轮新增测试 | `serverLicensePluginServerGateway.test.ts` 5 pass / 0 fail |
| U4 既有回归 | policy 7 / http-bypass 7 / internal-bypass 5 / gateway-handoff 3 / integration 1，全部 0 fail |
| R2 / U3 闸门回归 | `controlledModelSafety` 11 pass；`desktopLicenseGateway` 2 pass |
| 既有事实（非绕过） | F-1 网关绑定 `0.0.0.0`；F-2 网关自身不做授权判定；F-3 失效不主动断开已建立的 SSE；F-4 多租户关闭时不逐请求复核页面会话；F-5 U3 把 GET 视为只读、由 U4 独立判定 |

## 隔离与脱敏

- 仅使用系统临时目录、回环 `127.0.0.1:0` 的 Local Server、进程内授权桩与合成输入；未联网、未调用真实授权服务、未读取真实项目或凭据。
- 网关的 `Bun.serve` 在验证进程内被内存桩替换（只记录参数并暴露真实 `fetch` 处理器），**未**真的在 `0.0.0.0` 上开放端口。
- 日志中的服务凭据、连接 token、网关主机地址已脱敏（`<redacted-43>` / `<gateway-host>` / `<serviceId>`）；无 Access/Refresh Token、密码或 DPAPI 密文。
- 未执行任何 Git 写命令（commit/push/reset/clean/restore/checkout/rebase/merge/stash）。
