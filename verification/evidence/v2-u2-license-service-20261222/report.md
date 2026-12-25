# EVIDEO-V2-U2-CENTRAL-LICENSE-SERVICE 验证证据

日期：2026-12-22

最终状态：`EVIDEO_V2_U2_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`

环境：开发机（Windows x64，锁定 Bun 1.4.4，Node v24.19.0）。全部验证只使用系统临时目录、回环 HTTP（`127.0.0.1`）与合成租户/账号/设备；未访问公网、未读取正式用户数据、未调用真实模型。未执行打包、安装或公网部署。

## 1. 证据清单

| 路径 | 内容 |
| --- | --- |
| `logs/test-licenseService.txt` | U2 新增自动化验证（23 用例，bun:test）原始输出 |
| `logs/smoke.txt`、`data/smoke-result.json` | `verification/licenseServiceSmoke.ts` 以独立子进程启动真实服务的回环 API 冒烟结果（17 步） |
| `logs/typecheck-licenseServer.txt`、`logs/build-licenseServer.txt` | 授权服务 `tsc --noEmit` 与 `bun build` 输出 |
| `logs/doctor.json` | `verification/evideoVerify.ts doctor`：Bun 版本与锁一致、产品源码未引用 `verification/` |
| `logs/test-*.txt` | 既有验证区测试逐文件回归（含 R2 闸门 `controlledModelSafety`） |
| `data/test-summary.json` | 测试/类型检查/构建/冒烟汇总 |
| `data/git-baseline.json` | Git 基线与工作区前后对照 |
| `data/shared-file-deviation.json` | `toonflow/bun.lock` 共享文件改动登记（目的/路径/复核/退路） |

## 2. 自动化测试

命令：`bun test --tsconfig toonflow/apps/licenseServer/tsconfig.json verification/licenseService.test.ts`

| 分组 | 覆盖 | 结果 |
| --- | --- | --- |
| 数据模型 | 用户-租户关系、多账号租户、按账号独立设备额度、迁移可重复与版本表 | 4 pass |
| 认证 | 登录成功、错误密码与未知账号统一拒绝、失败锁定、用户禁用/租户禁用/授权到期即时生效、无效/过期令牌 | 6 pass |
| 令牌 | Refresh 轮换、旧刷新令牌复用撤销会话、登出撤销、数据库只存哈希、明文不落库 | 4 pass |
| 设备 | 两台成功第三台拒绝、6 路并发竞争最后槽位仅 1 成功、唯一索引 (userId, slot) 兜底、撤销后拒绝、重新激活受上限约束 | 5 pass |
| 管理与安全 | 管理员鉴权隔离、管理员设备管理与审计、输入校验、日志不含凭据、默认回环监听与响应头、源码与 R2 闸门独立 | 4 pass |

总计：**23 pass / 0 fail**。既有验证区测试逐文件回归全部通过（详见 `data/test-summary.json`；`editingC3` 首次运行的 1 项进度轮询时序抖动失败已保留在 `logs/test-editingC3-first-run.txt`，单独复跑 4/4 通过，与本轮改动无关）。

## 3. 隔离启动冒烟

`bun verification/licenseServiceSmoke.ts`：在系统临时目录创建隔离数据目录，以独立子进程运行 `toonflow/apps/licenseServer/src/index.ts`（默认 `EV_LICENSE_HOST=127.0.0.1`，随机回环端口，随机 32 字节管理凭据），依次验证：

health → 管理员创建租户 → 创建账号 → 设备 1 登录成功 → 设备 2 登录成功 → 设备 3 拒绝（`DEVICE_LIMIT_REACHED`）→ verify 成功 → 管理员禁用用户 → verify 拒绝（`USER_DISABLED`）→ 启用后恢复 → 设备列表 → 撤销设备 → refresh 轮换 → 新令牌 verify 成功 → logout → 旧令牌 verify 拒绝（`ACCESS_TOKEN_INVALID`）。

结果：exit 0，17 步全部符合预期；启动日志显示回环地址与隔离数据目录；日志与数据库文件中不含明文管理凭据、密码、Access/Refresh Token；进程结束后临时目录已删除。

## 4. 工程验证

| 项目 | 命令 | 结果 |
| --- | --- | --- |
| 类型检查 | `bun run --cwd toonflow/apps/licenseServer typecheck` | pass（退出码 0） |
| 构建 | `bun run --cwd toonflow/apps/licenseServer build` | pass（`build/index.js` 1.38MB，已 gitignore） |
| doctor | `bun verification/evideoVerify.ts doctor --data-dir <临时目录>` | pass（bunMatchesLock=true，productVerificationImports=[]） |
| R2 闸门回归 | `bun test --tsconfig toonflow/apps/server/tsconfig.json verification/controlledModelSafety.test.ts` | 11 pass / 0 fail |

## 5. 边界

- 未修改 Desktop、Local Server、`packages/multiTenant/*`、R2 模型闸门、安装包或发布脚本；未执行打包、安装、commit、push。
- 授权服务未被 `electrobun.config.ts`、`apps/desktop/scripts/*`、`apps/server` 引用，不进入 Windows 安装包。
- 未进行正式公网部署、域名/证书配置；未使用真实账号或真实授权数据。
- 未实施 U3（Desktop 登录接入）、U4（Local Server 全面授权保护）、U5（端到端验收）。

## 6. 已知限制

- 管理员第一版只有一个由环境变量提供的管理凭据，没有多管理员账号、管理后台 UI 与审计查询接口。
- 登录限流为单实例内存计数，重启清零、多实例不共享；账号失败锁定在数据库中。
- 单实例、SQLite（WAL），不做多实例部署与主从。
- 本机管理员可修改客户端程序，不能声称绝对防破解。
- 测试清理阶段观察到 Bun 1.4.4 + drizzle 缓存预编译语句时 `close()` 后需 GC 才释放文件句柄（Windows），已在测试 `afterAll` 处理；不影响常驻生产进程。
