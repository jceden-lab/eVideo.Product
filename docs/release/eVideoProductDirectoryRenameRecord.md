# eVideo 产品工程目录更名迁移记录（`toonflow/` → `product/`）

| 项 | 值 |
| --- | --- |
| 任务 | `EVIDEO-V2-PRODUCT-DIRECTORY-IDENTITY` |
| 日期 | 2026-12-25（Asia/Shanghai）｜环境：开发机 |
| 性质 | 工程身份整理（治理变更）；不是产品功能开发或架构重构 |
| 最终状态 | `EVIDEO_V2_PRODUCT_DIRECTORY_IDENTITY_COMPLETE_WITH_LIMITATIONS` |
| Git 基线 | 分支 `V1.0.0.0_dev`，HEAD `43f73d6e36063327e0aff06b89893f3a09f6b6d1`，本地 tag `v2.0.0-test-baseline`（未修改） |
| 本轮提交 | `refactor(project): rename toonflow workspace to product`（未 push） |

## 1. 原目录与新目录

| 项 | 值 |
| --- | --- |
| 原目录 | `toonflow/`（Bun workspace 根；2,670 个受跟踪文件） |
| 新目录 | `product/`（同一 workspace 根；2,670 个受跟踪文件） |
| Git 识别 | 2,670 个重命名（其中 2,665 个 `R100` 内容逐字节相同；5 个文件仅注释/文案 9 行改动，见 §3.3） |
| 未变 | `product/` 内部结构、`package.json` 包名（`toonflow` / `@toonflow/*`）、`bun.lock`、`electrobun.config.ts`、全部 tsconfig 与 vite 配置（均为树内相对路径） |

## 2. 迁移原因

`toonflow/` 取自此前参考的开源项目名称，不适合作为 eVideo 独立产品的长期工程目录名。本轮只做目录身份整理：把它正式迁移为 `product/`，并处理相关工程配置、脚本、文档与产品身份引用；不改产品功能、用户数据格式与授权协议。

## 3. 修改范围

### 3.1 仓库根配置

- `.gitignore`：`/toonflow/out/`、`/toonflow/tests/`、`/toonflow/.playwright-cli/`、`!/toonflow/apps/server/src/utils/media/`、`!/toonflow/apps/server/src/utils/media/**` → `product/...`。
- `.gitattributes`：`/toonflow/** -text` → `/product/** -text`（保住 LF 原字节，避免 `core.autocrlf=true` 下的静默字节漂移）。
- 50 个受跟踪文件（`media/`、`*.png`、`*.jpg` 规则覆盖的既有跟踪文件）用 `git add -f` 维持跟踪状态，未改 `.gitignore` 语义。

### 3.2 验收区工具与测试（`verification/`，44 个 `.ts` + 2 份说明）

- 46 个顶层 `.ts` 中的路径引用：`../toonflow/...`、`"toonflow/..."`、`join(projectRoot, "toonflow")`、`resolve(..., "toonflow")` 与局部常量 `toonflowRoot` → `product` / `productRoot`。
- `verification/README.md`（60 处命令/路径）、`verification/AGENTS.md`（1 处）。
- **未改** `verification/evidence/**`（历史证据与 `evidence-manifest.json` 原样保留）。

### 3.3 产品树内文本（仅 5 个文件、9 行，均为路径注释/文案）

| 文件 | 改动 |
| --- | --- |
| `product/AGENTS.md` | 第 1 行"本规范适用于 `toonflow/` 产品源码" → `product/` |
| `product/apps/licenseServer/src/config.ts` | 2 行路径注释 |
| `product/apps/licenseServer/deploy/internal-test/Manage-InternalTestLicenseServer.ps1` | 2 行说明/报错文案（路径本身是相对计算的） |
| `product/apps/licenseServer/readme.md` | 3 处目录名/测试命令 |
| `product/apps/desktop/src/license/licenseProtocol.ts` | 1 行注释 |

### 3.4 文档

- 根入口：`README.md`、`AGENTS.md`、`CONTRIBUTING.md`、`PROJECT_STATUS.md`、`CHANGELOG.md`、`docs/README.md`。
- 当前有效文档（路径引用已同步为 `product/`）：`docs/development/*`、`docs/product/eVideoV2ProductStrategyAndRoadmap.md`、`docs/product/competitorWalkthrough.md`、`docs/architecture/eVideoV2RealModelCapabilityMatrix.md`、`docs/release/windowsInstallerBeta.md`、`docs/release/windowsEnvironment.md`、`docs/roadmap/futureFeatureBacklog.md`、`docs/roadmap/uiIterationPlan.md`。
- 含历史记录的当前文档（**只加"目录更名说明"横幅、不批量改写正文**）：`docs/roadmap/eVideoV2ImplementationPlan.md`、`docs/architecture/eVideoV2EditingArchitecture.md`、`docs/release/eVideoV2ReleaseReadinessInventory.md`、`docs/product/eVideoV2ProductMaturityBaseline.md`、`docs/release/eVideoBaselineArtifactCleanupLog.md`、`docs/architecture/TOONFLOW_WINDOWS_BASELINE.md`。
- **未改**：`docs/archive/**`（72 份归档）、`verification/evidence/**`。

## 4. 保留的兼容性标识（本轮未改）

| 类别 | 值 | 原因 |
| --- | --- | --- |
| 安装身份 / 数据根 | `local.evideo.desktop.v2`、`%LOCALAPPDATA%\eVideoV2`、`eVideoV2.ini`、单实例互斥 `Local\eVideoDesktop-…` | 冻结身份，本来就不含 `toonflow` |
| 工作区包名与锁 | 根包名 `toonflow`、58 个 `@toonflow/*` 包、`bun.lock` | 上游包名/锁保持；改则需全仓 import 与锁文件重写 |
| 环境变量 | `TOONFLOW_DATA_DIR` 等 18 个 `TOONFLOW_*` | 安装器 `prepareWindowsEnvironment.ps1` 与外部脚本/验收工具读取 |
| HTTP 头 | 12 个 `x-toonflow-*` | 网关 ↔ Local Server ↔ Web 契约 |
| 项目/画布格式字段 | `toonflowCanvas`、`toonflowUserMessage`、`toonflowAttachments`、`toonflowImageId` 等 | 已写入用户项目与会话历史 |
| 浏览器存储键 | `toonflow.projectList`、`toonflow.hello`、`toonflow.nodeModels`、IndexedDB `toonflow.nodeClipboard` 等 | 既有用户本地状态 |
| 插件/节点运行时契约 | `toonflowNodeHost`、`toonflowNodes`、`toonflowToolHost`、`toonflowTiptapHost`、`Symbol.for("toonflow.modelCatalog.v1")` 等 | 已安装的第三方节点/工具依赖 |
| 协议与 MCP | `toonflow://` scheme、`toonflow-mcp` bin、MCP server name `toonflow`、`toonflow://skills/...` | 外部集成面（Windows 未注册 scheme） |
| 原生 IPC 标记 | `toonflowSaveFile:`、`Local\ToonflowProtocol-*`、`Local\ToonflowUpdate-*`、`toonflow.ini` | 成对出现；Windows 上部分为死代码 |
| 上游版权/许可 | `LICENSE`（MIT © HBAI-Ltd）、关于页署名、`licenses/toonflow.txt`、`AssemblyCopyright`、`installer.nsi` LegalCopyright | 第三方归属，不得删除或改写 |
| 非 Windows 身份 | `local.toonflow.desktop`、`/opt/toonflow`、`com.toonflow.mobile`、Docker volume `toonflowData` | 仅其他平台/仅维持上游锁 |

## 5. 验证结果（2026-12-25，开发机，锁定 Bun 1.4.4）

| 项 | 结果 |
| --- | --- |
| Workspace | `bun pm ls --cwd product` 正常（1,093 installed，`@toonflow/*` 全部解析到 `product/...`） |
| `evideoVerify.ts doctor` | exit 0：`bunMatchesLock=true`、`productVerificationImports=[]`（扫描 `product/{apps,packages}/*/src`）、桌面构建摘要定位到 `product/build/desktop/...` |
| 类型检查 | Web（vue-tsc）exit 0；Desktop / Server / LicenseServer exit 0 |
| 自动化测试（全部 42 个 verification 测试文件） | Bun 40 文件 **338 pass / 1 fail**；Node 2 文件 **13 pass**。唯一失败 `licenseInternalTestReadiness.test.ts`「U5-L1 文档已收口…」为**既有失败**：读取 docs 旧扁平路径（docs 分区重排后已不存在），与本轮更名无关；`editingC3.test.ts` 一次计时抖动失败，单独重跑 4/4 pass（两次） |
| 开发构建 | `bun run --cwd product/apps/web build` exit 0，1,152 个文件 |
| 隔离生产构建 | 全新 robocopy `/SL` 副本（`out/productRenameBuild/run-20261225-124059/workspace/product`，143,683 文件 / 3.06 GB，0 目录联接）内 `bun apps/desktop/scripts/build.ts package --profile v2 --license-environment internal-test --license-service-url https://192.168.2.90:8443`：exit 0，305.5 s；产物 `artifacts/v2/eVideo-V2-Setup-2.0.0-Offline.exe`（445,666,642 字节，SHA-256 `cb3798ba9a406a0d73501af6e02acb09c0735970a95dd7bff33f587dcec4cb70`，见 `SHA256SUMS.txt`），`identityHash=70ea6da8…`、`distributionLabel=V2.0.0 Internal Test Build` 与当前交付包一致；**未覆盖当前交付包** |
| 启动与基本功能冒烟 | 隔离根 `C:\Users\love_\eVideoAcceptance\product-rename-smoke-20261225-124742` 解包新构建：launcher + bun 进程启动，本地服务 `GET /api/product/identity` → 200 `{profileId:"v2",productName:"eVideo V2",installIdentifier:"local.evideo.desktop.v2",version:"2.0.0"}`；数据落在隔离 `LOCALAPPDATA\eVideoV2\data`（user-profile.json、license/、localModelCatalog/）；随后只终止该隔离根下进程 |
| 用户数据/项目兼容 | 数据根 `%LOCALAPPDATA%\eVideoV2` 与 `local.evideo.desktop.v2` 未变；`toonflowCanvas`/`toonflowProvider`/存储键等格式字段未改；产品树 2,670 个文件中仅 5 个（9 行注释/文案）内容有差异 |
| 交付包与证据保护 | 当前交付包 SHA-256 `cd95b8e3…c4d8`、大小 445,653,046、mtime 未变；上一版 R4 包 `fff93b7c…d35b6` 未动；`verification/evidence/v2-final-test-build-20261225` manifest 复核 `ok=true`（148 项）；`verification/evidence/**` 无任何改动 |

## 6. 尚未处理的历史引用与限制

1. **运行中的内测授权服务**：PID 9544（127.0.0.1:8092）与 PID 46032（192.168.2.90:8443）以 `toonflow\apps\licenseServer` 为工作目录，未停止/未重启（无管理员令牌，且未经批准不得停内测授权服务）。目录因此无法整体 `Rename`（`Permission denied`），改为逐项迁移：磁盘上残留**空目录** `toonflow\apps\licenseServer`（及其上级 `toonflow\apps`、`toonflow`），Git 不跟踪空目录。两实例仍以已加载代码继续服务（8092 `/api/license/health` 200）。需负责人择机用新路径重启后删除空目录；重启前 `Manage-InternalTestLicenseServer.ps1` 的 `Status/Stop` 因命令行含旧路径而不再匹配这两个进程（fail-safe，不会误杀）。
2. **历史记录不改写**：`docs/archive/**`（含 37 处 `../toonflow/...` 链接）、`verification/evidence/**`（357 个文件、含 50 个写死 `toonflow\...` 的 harness）、6 份含历史记录的当前文档正文，仍保留 `toonflow/` 字样。
3. **既有失败未修**：`verification/licenseInternalTestReadiness.test.ts` 的 U5-L1 文档用例读取 `docs/` 旧扁平路径（docs 分区重排造成，非本轮引入）。
4. **旧构建缓存**：`product/build/**`、`product/.hutch/**` 内的旧绝对路径状态/产物不可当证据复用，需重建；本轮隔离构建已重新生成。
5. **未重复历史验收**：未在 Windows Sandbox / 干净机重做安装包安装、登录、模型页等完整验收；未调用真实模型；未 push。

## 7. 回退与复核

- 回退：`git revert <本轮提交>` 可整体恢复（纯重命名 + 文本路径替换），不涉及数据迁移；回退前需先停掉从 `product/` 路径启动的授权服务实例。
- 复核：`git log --stat -M --summary -1` 看重命名；`git grep -n toonflow/ -- product verification docs README.md AGENTS.md CONTRIBUTING.md PROJECT_STATUS.md CHANGELOG.md` 只剩兼容标识与历史记录；`bun verification/evideoVerify.ts doctor --data-dir <临时目录>`。
