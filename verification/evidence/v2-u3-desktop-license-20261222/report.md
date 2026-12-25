# EVIDEO-V2-U3-DESKTOP-LICENSE-INTEGRATION 验证证据

日期：2026-12-22

最终状态：`EVIDEO_V2_U3_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE_WITH_LIMITATIONS`

环境：开发机（Windows x64，Node v24.19.0，**本机 Bun 1.3.13**，锁文件要求 `bun@1.4.4`）。全部验证只使用系统临时目录、回环 HTTP（`127.0.0.1`）、合成账号/设备/项目数据与当前 Windows 用户的真实 DPAPI；未访问公网、未读取正式授权数据库或正式用户数据、未调用真实模型。未执行打包、安装或公网部署。

> 环境偏差（影响回归范围，如实记录）：本机安装的 Bun 为 1.3.13，与 `toonflow/package.json` 的 `packageManager: bun@1.4.4` 不一致（`doctor` 报告 `bunMatchesLock=false`）。在该运行时下，`bun test` 加载 `undici@8.9.0` 会在模块初始化阶段抛出 `webidl.util.markAsUncloneable is not a function`，导致任何导入完整 Local Server（`createApp`）的既有用例失败。该失败可在**未修改的既有测试**上复现（`verification/editing.test.ts` 的“真实 HTTP 路由”用例、`verification/controlledModelSafety.test.ts`），与本轮 U3 改动无关；详见 `data/regression-summary.json` 与 `logs/test-*.txt`。U3 新增测试与 U2 授权服务测试不经过该模块，全部通过。

## 1. 证据清单

| 路径 | 内容 |
| --- | --- |
| `logs/test-desktopLicense.txt` | U3 授权客户端 / DPAPI / 状态机 / 权限边界 / 真实 U2 集成测试（28 用例）原始输出 |
| `logs/test-desktopLicenseGateway.txt` | U3 本机网关拦截集成测试（2 用例：中间件 + 内测网关分流顺序） |
| `logs/test-licenseService.txt` | U2 授权服务回归（23 用例，未修改 U2 代码） |
| `logs/typecheck-desktop.txt`、`logs/typecheck-server.txt`、`logs/typecheck-web.txt` | Desktop / Server / Web 类型检查（均 exit=0） |
| `logs/desktop-bundle-smoke.txt` | 桌面主进程隔离打包冒烟（`Bun.build` 输出到系统临时目录，含新增 license 模块） |
| `logs/web-build.txt` | Web 生产构建到系统临时目录（`--outDir`，未覆盖 `toonflow/build/web`） |
| `logs/doctor.json` | `verification/evideoVerify.ts doctor`（`bunMatchesLock=false`，`productVerificationImports=[]`） |
| `logs/smoke-licenseService.txt` | U2 授权服务独立进程冒烟（17 步，exit=0） |
| `logs/test-node-policy.txt` | Node 策略测试（13 pass，含 `localGatewayPolicy` 路由白名单） |
| `logs/test-*.txt`、`data/regression-summary.json` | 既有验证区逐文件回归结果（含环境失败标注） |
| `data/git-baseline.json` | Git 基线与收尾状态、修改/新增文件清单 |
| `data/verification-summary.json` | 本轮命令与结果汇总 |

## 2. 自动化测试结果

### 2.1 U3 新增测试

`bun test --tsconfig toonflow/apps/licenseServer/tsconfig.json verification/desktopLicense.test.ts` → **28 pass / 0 fail**。

| 分组 | 覆盖 | 用例数 |
| --- | --- | --- |
| 授权客户端契约 | U2 实际 login/verify/refresh/logout/devices 响应适配；响应格式异常、HTTP 错误码与 `retryAfterSeconds`、网络失败与超时归一化；令牌只走 `Authorization` 头且不出现在 URL 或错误对象中 | 3 |
| 授权服务配置 | 未配置时不硬编码默认地址；环境变量与打包配置解析；拒绝非回环明文 HTTP、带凭据地址；验证周期边界 | 2 |
| Windows DPAPI 凭据 | 首次创建 deviceKey；重启稳定；Refresh Token 加解密往返且文件无明文；Access Token/密码不落盘；密文/JSON 损坏安全失败（保留 deviceKey 或整体失败）；退出清理保留 deviceKey；重置只删授权凭据；DPAPI 不可用与写入失败时不降级明文并拒绝登录 | 6 |
| 状态机与权限边界 | 五状态迁移表；受限/未登录拒绝项目修改、生成、渲染、Agent 操作，只读 GET 与非创作本机操作放行；路径归一化与 fail-closed；网关 403 `LICENSE_RESTRICTED` 且不调用下游；验证超过周期要求重新验证 | 4 |
| 控制器状态流（桩客户端） | 未登录拒绝受保护操作；登录失败错误码映射（凭据错误/锁定/设备上限）；验证失败与断网/503/格式异常立即受限并可恢复；Refresh Token 失效清理凭据；退出登录；账号切换不复用上一账号令牌；快照与日志不含令牌/密码 | 6 |
| 隔离真实集成（真实 U2 服务 + 真实 HTTP + 真实 DPAPI） | 登录并占用设备槽位；重启后凭据恢复且不占新槽位；第二台占第二槽位、第三台被拒；账号禁用 / 租户禁用 / 设备撤销 / 授权到期下一次验证受限并可恢复；退出登录后本地项目与素材仍在且服务端会话已撤销；账号切换不复用会话；断网立即受限、恢复后必须重新验证 | 7 |

`bun test --tsconfig toonflow/apps/server/tsconfig.json verification/desktopLicenseGateway.test.ts` → **2 pass / 0 fail**：真实 Express 网关 + 真实 `licenseGateMiddleware` / `licenseGateRejection` 下，受限状态拒绝项目初始化、项目保存、生成、渲染与 Agent 入口且无副作用；只读 GET 与非创作本机握手放行；Windows 内测网关 `app` 与 `pass` 两类分流都经过授权判断，`forbidden` 路径保持原有 403 文案。

### 2.2 回归

| 项目 | 命令 | 结果 |
| --- | --- | --- |
| Desktop typecheck | `bun run --cwd toonflow/apps/desktop typecheck` | pass（exit 0） |
| Server typecheck | `bun run --cwd toonflow/apps/server typecheck` | pass（exit 0） |
| Web typecheck | `bun run --cwd toonflow/apps/web typecheck` | pass（exit 0） |
| Desktop 主进程隔离打包 | `Bun.build(apps/desktop/src/bootstrap.ts)` → 系统临时目录 | pass（1 output，31.6MB） |
| Web 生产构建（隔离输出） | `bun run --cwd toonflow/apps/web build --outDir <TEMP>` | pass（exit 0） |
| U2 授权服务测试 | `bun test --tsconfig toonflow/apps/licenseServer/tsconfig.json verification/licenseService.test.ts` | 23 pass / 0 fail |
| U2 授权服务冒烟 | `bun verification/licenseServiceSmoke.ts` | exit 0（17 步） |
| Node 策略测试 | `node --test verification/creativePolicy.test.ts verification/localGatewayPolicy.test.ts` | 13 pass / 0 fail |
| R2 真实模型安全闸门 | `bun test --tsconfig toonflow/apps/server/tsconfig.json verification/controlledModelSafety.test.ts` | **未通过（环境）**：bun 1.3.13 下导入 Local Server 触发 undici 初始化失败，0 pass / 1 error；未修改任何 R2 闸门代码（`toonflow/packages/modelCatalog/**` 无本轮改动） |
| 既有验证区其它文件 | 见 `data/regression-summary.json` | 每个文件均有 1 项（或整文件）因同一 undici 环境问题失败；其余用例全部通过（projectModel 6、r3MinimalIsolation 11、r3aProductIdentity 14、editing 11、editingC3 3、verificationTools 3） |
| `doctor` | `bun verification/evideoVerify.ts doctor --data-dir <TEMP>` | exit 1：`bunMatchesLock=false`（本机 Bun 1.3.13 ≠ 锁 1.4.4）；`productVerificationImports=[]` |

未为了通过测试修改或放宽任何安全闸门、既有测试或产品配置。

## 3. 边界与脱敏

- 证据只包含测试名称、计数、类型检查与构建输出、Git 路径清单；不含密码、Access/Refresh Token、DPAPI 密文或用户数据（测试中的账号/口令/令牌均为合成值，且不打印到日志）。
- 未修改 `toonflow/apps/licenseServer/**`（U2 业务规则）、`toonflow/apps/server/**`、`toonflow/packages/modelCatalog/**`、`toonflow/packages/multiTenant/**`、安装器/打包脚本、旧 Alpha 目录或任何既有安装包与验收证据。
- 未执行 commit、push、reset、clean、restore、checkout、rebase、merge；未打包、未安装、未公网部署。
- 隔离输出：桌面打包冒烟与 Web 构建均输出到系统临时目录；未覆盖 `toonflow/build/desktop/**` 既有 R3 构建产物与 `toonflow/build/web`。

## 4. 未验项

1. 真实桌面应用（Electrobun 窗口 + 真实 U2 实例）中的人工 UI 验收（登录对话框、受限提示条、账号与授权面板、用户卡片账号行）尚未在真实应用里点击验证；本轮只完成类型检查、Web 构建与网关/客户端自动化验证。
2. 需要 Bun 1.4.4 环境的回归（R2 闸门、Local Server 路由用例）需在符合锁文件版本的运行时补跑。
3. U4 范围内的 Local Server 全入口保护（GET 副作用入口、后台任务恢复、Agent Tool、插件入口、`pluginServer` 监听地址）不在本轮，尚未验证。
