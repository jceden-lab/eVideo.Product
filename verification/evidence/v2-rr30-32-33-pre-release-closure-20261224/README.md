# EVIDEO-V2-RR30-32-33 发布前产品收口 · 脱敏证据

日期：2026-12-24（Asia/Shanghai）　分支：`V1.0.0.0_dev`　基线 HEAD：`aeab5405adaf485846fe57a980b515734db00d8e`
环境：**开发机**（Windows x64）。全部验证使用隔离临时目录、隔离 `LOCALAPPDATA/APPDATA/TEMP/TOONFLOW_DATA_DIR`、回环服务与合成输入；**未访问真实模型服务、未使用真实凭据、未产生费用**。

## 目录

| 路径 | 内容 |
| --- | --- |
| `data/git-baseline.json` | 开工/收尾 Git 计数、受保护 PID 9544、并发修改窗口 |
| `data/environment.json` | 工具版本、隔离与边界声明 |
| `data/cleanup-inventory.json` | RR-30 清理项、保留的内部测试能力、受保护版权与已知限制 |
| `data/test-summary.json` | 154 项自动化、三项类型检查、隔离 Web 构建、隔离 dev 宿主默认目录摘要 |
| `data/credential-regression.json` | RR-33 凭据安全回归逐项结果（不记录任何密钥值） |
| `data/desktop-default-catalog.json` | 隔离 V2 dev 宿主首次打开后的脱敏模型目录摘要 |
| `data/dev-build-summary.json` | 隔离 dev 构建结果与仓库 `toonflow/data` 未变校验 |
| `logs/01`–`04` | 新增 RR-30/32、RR-33、受控模型安全、RR14 能力收口 |
| `logs/05`–`10` | HappyWan、Kling、M1、M2、M3、M4 回归 |
| `logs/11`–`17` | 模型目录 A1/V2、Chat V2、产品身份、授权构建、Node 策略 |
| `logs/20-web-build-isolated.txt` | 隔离临时目录 Web 构建冒烟（exit 0，1152 文件 / 36,381,291 bytes） |
| `logs/21`–`23` | Server / Desktop / Web typecheck（exit 0） |
| `logs/00-dev-build.*` | 隔离 V2 dev 构建输出；日志包含 `electrobun build complete` |
| `harness/*.ps1`、`harness/inspectDefaultCatalog.mjs` | 本轮实际使用的隔离 dev 构建、启动、停止与只读目录摘要脚本 |

## RR-30 清理结果

- 正式桌面宿主默认不再启动合成回环、不再调用 `seedSyntheticLoopbackCatalog`；仅显式 `EVIDEO_ENABLE_SYNTHETIC_TEST_MODELS=1` 的测试构建启用。隔离 V2 dev 宿主首次打开后：**0 连接 / 0 模型 / 0 默认项 / 0 凭据状态，无 `eVideoSynthetic*`**。
- 模型配置页非桌面回退不再返回 `demo-*` 或 `synthetic` 假发现/假连接成功；测试域名占位已移除；三种对话协议的 `testStrategy` 改为 `credentialCheck`。
- 安装器诊断日志/临时目录名称由 `toonflowWebView2*` 改为 `eVideoWebView2*`。
- `simulatedModels` / `inspectLoopbackModels` / `seedSyntheticLoopbackCatalog` 仍保留为 verification 与显式测试构建能力；产品源码扫描确认无其他调用方。
- 保留并保护：MIT LICENSE、关于页 Toonflow-app 归属与许可证、第三方许可、内部包名/协议头/环境变量等技术标识。
- 未执行数据库迁移；此前开发/验收数据中可能存在的内置合成连接/模型继续以“本机合成（仅测试）”标识，不进入新安装默认目录。

## RR-32 工程验收结果

- 模型配置页、Provider/模型编辑、真实连接测试、真实模型发现、HappyWan/Prime 配置说明、能力入口与能力矩阵的一致性复核通过；未发现新的发布阻断问题。
- 能力状态不变：Chat / Vision / Kling Image / Kling Video / HappyWan 的代码状态与矩阵一致；Transcription 仍无入口、白名单外；没有任何能力标记为 `REAL_E2E_VERIFIED`。
- 未重跑 RR14-B 的 39 张截图；本轮只补做清理影响验证（隔离 dev 宿主默认目录为空）。真实能力验收仍待负责人授权真实调用、测试凭据与干净 Windows x64 资源。

## RR-33 凭据安全回归结果

使用生产 `buildScope`、真实 Windows DPAPI、生产 ACL 助手、回环 HTTP 401 与只读 SQLite 检查，覆盖新增/保留/替换/清除、清除后状态与测试缓存、重启一致性、HappyWan 同机制、跨 Provider 不串用、错误/日志/快照/ZIP 不泄露、用户项目数据不变，全部通过。证据不记录任何合成或真实密钥值。

## 边界声明

- **没有真实模型调用**：全部模型/媒体测试使用回环与合成输入；未使用真实 API Key。
- **没有正式安装包**：只做隔离临时目录 Web 构建冒烟与隔离 V2 dev 桌面宿主验证；未构建、未安装、未做干净机 R4。
- **dev 构建包装器退出码**：`runDevBuild.ps1` 在检测到 `electrobun build complete` 后终止自动弹出的 launcher，因此包装器记录的 exitCode 可能为 1；`data/dev-build-summary.json` 的 `buildComplete=true` 与日志为准。
- 受保护授权服务 PID 9544 / `127.0.0.1:8092` 未停止、未重启、未修改。
- 未执行任何 Git 写操作（无 add/commit/push/reset/clean/restore/checkout/stash/merge/rebase）。
