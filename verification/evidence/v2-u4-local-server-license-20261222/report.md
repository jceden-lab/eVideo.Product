# EVIDEO-V2-U4 Local Server 独立授权保护 · 脱敏证据

日期：2026-12-22 · 最终状态：`EVIDEO_V2_U4_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

完整实施报告：`docs/eVideoV2U4LocalServerLicenseEnforcementReport.md`。

## 目录

- `data/git-baseline.json` — 开工/收尾 Git 状态（只读采集，未执行任何写命令）。
- `data/changed-files.json` — 本轮新增/修改文件与未修改范围。
- `data/route-matrix.json` — 242 个 `/api` 路由的逐条授权分类（64 只读 / 178 受保护）+ 只读白名单 + 非 `/api` 入口规则（由产品策略模块直接生成，无手工抄写）。
- `data/verification-summary.json` — 全部命令与结果。
- `logs/` — 每条命令的原始输出（Bun 1.4.4 / Node 24 / win32-x64）。
- `evidence-manifest.json` — 本目录封存清单（`evideoVerify seal` 生成）。

## 结论摘要

| 项 | 结果 |
| --- | --- |
| Local Server 启动默认未授权 | 是（默认 `enforce` + 无来源 → 403 `LICENSE_AUTHORITY_MISSING`） |
| 授权状态来自可信来源 | 是（Desktop 主进程 U3 授权控制器的进程内对象；不读任何 HTTP 输入/本地配置） |
| 直接 HTTP 不能绕过 | 是（56 个受保护入口 403，无副作用；伪造头/Cookie/请求体无效） |
| 内部 Agent/Worker/后台任务不能绕过 | 是（12 个内部执行边界全部在未授权时抛 403 `LICENSE_RESTRICTED`） |
| 任务恢复与重试执行前检查 | 是（`runJob` / `mediaTasks.launch` / `finalizeRenderJob` / `reconcileRenderJobs`） |
| 受限状态只允许约定只读操作 | 是（只读白名单 64 条；受限时渲染惰性对账保持只读） |
| 网络恢复需重新成功验证 | 是（隔离真实集成：断网 → 拒绝；重新验证成功 → 恢复） |
| U2/U3 契约与安全边界未被削弱 | 是（U2 23/23 + smoke；U3 28+8+2；未改 `licenseServer/**` 与 `desktop/src/license/**`） |
| R2 真实模型安全闸门回归 | 11 pass / 0 fail（未改 `packages/modelCatalog/**`） |
| 隔离真实集成测试 | 1 pass / 0 fail |

## 脱敏检查

- 仅使用系统临时目录、回环地址、临时 SQLite 与合成租户/账号（`synthetic-u4-user` / `Synthetic-Passw0rd!2026` 为测试固定口令，不含任何真实凭据）。
- 日志中不含 Access/Refresh Token、密码、DPAPI 密文、正式授权服务地址、真实用户名或本机绝对路径以外的用户数据。
- 未读取正式授权数据库、正式账号或真实用户项目。

