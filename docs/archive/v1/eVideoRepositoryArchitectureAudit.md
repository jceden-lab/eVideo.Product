# eVideo 代码仓库结构与技术架构审计

文档状态：`EVIDEO_V2_REPOSITORY_ARCHITECTURE_AUDIT_READY_FOR_OWNER_REVIEW`

任务编号：`EVIDEO-V2-STRATEGY-01`  
审计日期：2026-12-16  
审计对象：`eVideo.Product` 当前仓库及 `toonflow/` 产品实现  
Git 基线：分支 `V1.0.0.0_dev`，HEAD `2549730aa5704a565e5834943efbfcd301287cc7`  
执行边界：只读源码、配置、清单和文档审计；未安装依赖、未构建、未运行测试、未启动应用、未读取真实凭据或用户媒体、未调用真实模型。

证据标记约定：

- `[源码事实]`：来自当前工作树文件、导入关系、清单或配置。
- `[Git 事实]`：来自跟踪文件、提交历史或工作区状态。
- `[文档事实]`：来自仓库内说明文档，需与源码交叉核对。
- `[分析判断]`：基于证据的架构判断，不是已批准实施结论。
- `[待确认]`：需要负责人决策或专门验证。

---

## 1. 执行摘要

### 1.1 当前架构一句话描述

当前产品是**一个以 Bun workspace 组织的桌面优先 Monorepo**：`apps/desktop` 用 Electrobun 提供原生窗口、生命周期、本机回环网关、DPAPI/ACL 模型目录宿主和打包脚本；`apps/server` 用 Express 提供 `createApp()`、业务 API、Agent Runtime、媒体任务和多租户运行时；`apps/web` 是 Vue 3 + Pinia + Vite 创作界面；数据主要落在工作区目录、`settings.json`、任务 JSON/checkpoint、`modelCatalog.sqlite` 和多租户 SQLite/MySQL。`[源码事实]`

### 1.2 总体判断

**不建议推倒重写，也不建议为了“支持 Web/云端”立即拆微服务。**

现有架构中有三项高价值资产应保留：

1. `apps/desktop`、`apps/server`、`apps/web` 已经形成相对清楚的部署边界，且 Web 基本通过 HTTP API 访问服务端。`[源码事实]`
2. `packages/file`、`packages/ffmpeg`、`packages/providers`、`packages/nodeShared`、`packages/tools`、`packages/nodes` 等包已经在节点、工具、媒体和文件操作上形成复用基础。`[源码事实]`
3. `packages/multiTenant/*` 已提供用户、会话、钱包/计费账本、模型路由、来源映射和模型网关的可复用骨架；媒体任务也已具备 JSON checkpoint 和磁盘恢复基础。`[源码事实]`

当前最需要解决的不是“代码放在哪里”，而是五类边界尚未被包和契约固化：

1. **共享契约缺失**：`apps/web` 直接引用 `@toonflow/server/*` 66 处，应用代码通过深层相对路径直接访问 `packages` 源码 55 处。`[源码事实]`
2. **Model Catalog 不是独立包，且依赖桌面全局宿主**：`packages/modelCatalog` 没有 `package.json`/公开 exports；桌面通过 `globalThis` 上的 `Symbol.for("evideo.localModelCatalogHost")` 注入 Store，Server 再通过 getter 使用它。`[源码事实]`
3. **Agent 任务状态主要停留在单进程内存**：活动会话、运行、提问和画布回调在 `Map` 中；进程退出后不会自动恢复 Agent 运行，代码注释明确要求多进程时共享会话/回调通道。`[源码事实]`
4. **可复现测试体系缺位**：`toonflow/package.json` 没有 `test` 脚本；根 `.gitignore` 忽略 `toonflow/tests/`；`toonflow/AGENTS.md` 禁止在产品代码中新增测试模块。本机可见的局部测试文件不进入版本控制，无法形成可复现基线。`[源码事实]`
5. **历史实现与当前实现同仓并存**：根 `apps/`、`services/`、`scripts/`、`tests/` 是旧 Local Alpha；当前产品入口是 `toonflow/`。虽然根 `AGENTS.md` 已声明边界，但目录本身仍容易误导 Agent 和自动搜索。`[Git 事实]` `[源码事实]`

### 1.3 对 V2.0 的直接结论

- **保留** Bun workspace Monorepo，不改为每模块独立仓库。`[分析判断]`
- **保留** `apps/desktop`、`apps/server`、`apps/web` 三个应用边界；V2.0 不拆新服务。`[分析判断]`
- **新增**最小共享领域契约包（Project / Asset / Artifact / Run / Step / Approval / ModelRef / Usage 及公共 DTO），让 Web、Server、桌面壳和未来云端执行共享同一语义。`[分析判断]`
- **改造** `packages/modelCatalog` 为有 manifest 和 exports 的正式共享包，并把桌面 Store、DPAPI/ACL 变成适配器，而不是全局单例。`[分析判断]`
- **重构** Agent/媒体任务的最小持久化状态与接口，不重写模型适配器和现有 Pi SDK 集成。`[分析判断]`
- **建设**独立于上游产品源码的 `evideo-verify` / Feature Map / 真实应用验证通道，解决当前“禁止写测试”与 V2 交付质量要求之间的结构性冲突。`[分析判断]`
- **不调整**旧 Alpha 源码、上游多语言 README、许可证、V1 项目格式和锁文件；除非负责人后续批准专门迁移。`[分析判断]`

---

## 2. 仓库当前事实与规模

### 2.1 Git 与目录事实

- 当前分支：`V1.0.0.0_dev`。
- 当前 HEAD：`2549730aa5704a565e5834943efbfcd301287cc7`。
- 审计开始时工作区状态：只有 `docs/eVideoV2ProductStrategyAndRoadmap.md` 未跟踪；本轮新增两份审计报告。`[Git 事实]`
- `toonflow/` 是当前产品实现入口，固定 Bun 1.4.4；根目录旧 Alpha 文件不属于当前构建。`[文档事实：根 AGENTS 与 README]`
- 根 `apps/desktop/{Bridge.cs,Profile.cs,Shell.cs}`、`services/local-runtime/*.mts`、`scripts/*.ps1`、`tests/*` 共 11 个跟踪文件来自 2026-11-24 的 `67a93a8` Local Alpha 提交。`[Git 事实]`
- 根 `dist/`、`out/`、`output/`、`artifacts/` 及 `toonflow/build/`、`toonflow/out/`、`toonflow/output/` 为本地构建/验收输出区域；当前 Git 跟踪清单未把它们当作源码。`[Git 事实]`

### 2.2 `toonflow/` 规模

| 指标 | 数量 | 说明 |
| --- | ---: | --- |
| Git 跟踪文件 | 2,531 | 当前产品入口全部文件 |
| 跟踪的代码文件（ts/tsx/vue/js/mjs/cjs/cs/ps1/nsi/json/toml） | 2,321 | 含配置、脚本和原生辅助程序 |
| 应用区 TS/Vue/JS | 641 | `apps/*` |
| 包区 TS/Vue/JS | 1,489 | `packages/*` |
| `packages/nodes/trumanMap` 跟踪文件 | 1,216 | 约占 `toonflow/` 跟踪文件的 48% |
| `packages/` 下 workspace 包数量 | 52 | `apps/*` 下另有 5 个应用包；全 workspace 共 57 个 `package.json` 入口 |
| 声明式内部依赖边 | 44 | `packages/*/package.json` 中对 `@toonflow/*` 的 `dependencies` |
| API Route 文件 | 222 | `apps/server/src/routes/**/*.ts` |
| `router.ts` 自动挂载 | 223 | `app.use("/api...")` 行数 |
| Markdown（含本轮主规划外的 `toonflow` 文档） | 120 | 详见文档治理审计报告 |

所有数字均来自当前工作树只读统计。`[源码事实]` `[Git 事实]`

### 2.3 技术栈与构建体系

| 层次 | 当前声明/实现 | 证据 |
| --- | --- | --- |
| Workspace / 包管理 | Bun 1.4.4，`bun.lock`，`workspaces` 包含 apps、packages、multiTenant、nodes、tools、teams、ext | `toonflow/package.json` |
| 桌面壳 | Electrobun 2.0.5；原生窗口、启动画面、WebView、更新/协议辅助程序 | `apps/desktop/package.json`、`electrobun.config.ts`、`apps/desktop/src/index.ts` |
| 服务端 | Express 5.2.1，TypeScript，Bun 运行；`createApp()` 动态初始化插件、多租户、MCP、A2A、路由 | `apps/server/src/app.ts` |
| 前端 | Vue 3.5、Pinia 4、Vite 8、TypeScript、Element Plus/TDesign、Vue Flow、Three.js | `apps/web/package.json` |
| Agent SDK | `@earendil-works/pi-coding-agent` / `pi-ai` 0.85.1 系列，带本地 patch | `apps/server/package.json`、`patches/` |
| 模型接入 | 桌面本地 Model Catalog（SQLite + DPAPI/ACL）+ 服务端 MultiTenant Model Gateway | `packages/modelCatalog/*`、`apps/desktop/src/modelCatalog*`、`packages/multiTenant/gateway` |
| 关系数据 | Drizzle ORM；SQLite 使用 `bun:sqlite`，MySQL 使用 `mysql2` | `packages/multiTenant/db/*` |
| 构建/打包 | `bun run build`、`build:server`、`build:desktop`、Windows NSIS 脚本、C# 原生 helper、WebView2/Bun/FFmpeg 物料校验 | `toonflow/package.json`、`apps/desktop/scripts/*`、`apps/server/scripts/build.ts` |

---

## 3. 当前目录结构与职责

### 3.1 当前结构

```text
eVideo.Product/
├─ AGENTS.md                       # 当前分支授权边界（短规则）
├─ README.md                       # 当前入口 + 历史候选混排
├─ docs/                           # 产品规划、审计、发布、验收和历史报告
├─ apps/ services/ scripts/ tests/ # 旧 Local Alpha，不属于当前构建
├─ dist/ out/ output/ artifacts/   # 本地构建/验收输出（不在当前发布源码路径）
└─ toonflow/                       # 当前产品实现入口
   ├─ AGENTS.md                    # 上游规则与小驼峰/文件/测试/Server 约束
   ├─ electrobun.config.ts         # 桌面应用名、标识、资源复制、平台配置
   ├─ apps/
   │  ├─ desktop/                  # Electrobun 壳、回环网关、DPAPI/ACL、NSIS helper
   │  ├─ server/                   # Express app、routes、Agent、媒体、MCP、多租户运行时
   │  ├─ web/                      # Vue 3 / Pinia / Vite 创作界面
   │  ├─ mobile/                   # 上游移动端，不是当前 Windows 发布面
   │  └─ updateServer/             # 上游更新服务，当前内测不启用自动更新
   ├─ packages/
   │  ├─ file/ ffmpeg/ i18n/       # 文件、媒体、本地化基础
   │  ├─ providers/ modelIcons/    # 供应商与模型 UI 支持
   │  ├─ modelCatalog/             # V2 模型目录纯逻辑源码（当前无 package.json）
   │  ├─ nodeShared/ nodeScaffold/ # 节点公共组件与开发脚手架
   │  ├─ nodes/                    # 内置节点，含超大 trumanMap
   │  ├─ tools/ toolScaffold/      # Agent 工具与工具脚手架
   │  ├─ skills/                   # 产品运行时 Skill 与知识（不是研发 Skill）
   │  ├─ mcp/                      # MCP 服务端包及 MCP Skill
   │  ├─ pluginServer/ ext/ extScaffold/ # 插件服务与文档扩展
   │  ├─ teams/ teamScaffold/      # 团队运行时（当前桌面打包暂不启用）
   │  ├─ multiTenant/*             # auth/db/billing/gateway/models/sourceMapping/Web
   │  ├─ startup/ assets/          # 启动画面、品牌与安装资源
   │  └─ providers/                # 供应商抽象
   ├─ docs/                        # 上游开发说明 + eVideo 验收附记 + 20 语言 README
   ├─ compat/ohos/                 # 上游兼容说明与许可证
   ├─ patches/                     # 固定上游依赖 patch
   ├─ tests/                       # 被 Git 忽略的本机测试文件，不是可复现 CI
   └─ build/ out/ output/          # 本地构建产物（忽略）
```

### 3.2 关键模块职责与边界

| 模块 | 当前职责 | 边界观察 | 建议 |
| --- | --- | --- | --- |
| `apps/desktop` | Electrobun 主窗口、启动/退出、协议、本机回环网关、用户资料、Model Catalog Store/Bridge、原生 helper 打包 | 是桌面组合根；`index.ts` 633 行集中多项生命周期与窗口逻辑 | 保留为薄壳；拆分 `index.ts` 生命周期、窗口、目录宿主、更新/协议装配 |
| `apps/server` | `createApp()`、路由、工作区、Agent Runtime、媒体任务、MCP、插件、多租户接入 | 约 349 个应用文件；单 Bun 进程假设明确，部分运行状态在内存 | 保留单进程部署；先统一领域契约和可持久化 Run，不先拆服务 |
| `apps/web` | Vue/Pinia 界面、画布、对话、设置、管理后台 | 通过 API 为主，但直接引用 server 类型/工具 66 处；含 desktop 条件分支 | 保留 SPA；抽出浏览器安全契约和平台能力适配器 |
| `packages/modelCatalog` | 目录 v2 schema、迁移、协议注册、Kling 映射、媒体投影、宿主接口 | 没有 workspace 包清单；应用直接深层相对导入；宿主是全局 Symbol | 改为正式包；纯领域与宿主端口分离 |
| `packages/multiTenant/*` | 用户/Admin、Web 会话、钱包与账本、模型路由、来源映射、模型网关 | 包边界相对清楚，声明依赖无环；主要是模型执行和账号隔离，不等于团队资产权限 | 保留并扩展组织/权限前先确认 B 端场景 |
| `packages/file` | 原子写、进程内文件队列、统一文件 API | 边界清楚；被全仓广泛使用 | 保留为核心基础包 |
| `packages/nodeShared` / `nodes` / `tools` | 节点公共组件、节点插件、工具注册与执行 | 扩展机制成熟；trumanMap 体量大 | 保留；V2 控制默认构建/上下文范围 |
| `packages/skills` | 产品运行时剧本/画布/分镜 Skill | 与研发 Skill 语义不同；`workflow` 92.7 KB；存在断链 | 保留产品资产；先修复/确认引用，再评估拆分 |

---

## 4. 当前运行时与数据流

### 4.1 桌面启动链路

`apps/desktop/src/index.ts` 的关键路径：

1. 读取启动设置和隔离数据目录；
2. 设置 `runtimeHost = "desktop"`；
3. 调用 `@toonflow/server/app` 创建同一个 Express 应用；
4. 由 `connection.ts` 启动本机回环网关并生成访问 URL；
5. 创建 Electrobun `BrowserWindow`，注入窗口、Model Catalog、用户资料 preload；
6. 将桌面运行时对象挂到 `app.locals.desktop`；
7. 菜单/退出/通知/更新、原生图标等由 Electrobun 和原生 helper 处理。

证据：`toonflow/apps/desktop/src/index.ts`、`connection.ts`、`modelCatalogBridge.ts`、`apps/server/src/app.ts`。`[源码事实]`

### 4.2 服务端应用链路

`createApp()` 的初始化顺序：

1. 确定 `TOONFLOW_DATA_DIR` 和配置目录；
2. 清理已移除的内置 provider 残留文件；
3. 初始化网络、locale、内置 tools/nodes/ext/skills；
4. 开发环境生成/刷新路由，挂载 CORS、认证后的多租户访问控制；
5. 初始化插件服务、A2A、MCP；
6. 加载生成的 `router.ts`；
7. 挂载 Web 静态文件和统一错误处理。

证据：`toonflow/apps/server/src/app.ts`。`[源码事实]`

### 4.3 Agent 运行链路

- 对话入口使用 Pi Coding Agent SDK 的 `SessionManager` / `AgentSession`。
- 会话历史持久化到工作区 `.agent/sessions/*.jsonl`。
- 活动会话和运行保存在模块级 `Map`：
  - `activeSessions`
  - `activeRuns`
- 向用户提问的 `pendingQuestions` 和画布调用 `pendingCalls` 也保存在进程内 `Map`。
- 工具生成入口集中在 `agent/tools/index.ts`，组合文件、沙盒、FFmpeg、媒体、画布、节点工具、MCP、Skill 和插件工具。
- 进程退出后，不自动恢复运行中的 Agent 请求；已保存的 JSONL 可重开，但正在等待的审批、提问和画布回调不会靠磁盘自动恢复。

证据：`toonflow/apps/server/src/agent/runtime/index.ts`、`sessions.ts:72-101`、`bridge/question.ts`、`bridge/canvas.ts`、`agent/tools/index.ts`。`[源码事实]`

此外，`apps/server/src/utils/singleAgent/*` 还实现了一套用于设置页/供应商 Agent 等入口的临时对话运行器，单独拥有 `sessions` Map、暂停/恢复、客户端回调状态。它与主对话 Agent 共享部分模型/工具能力，但不是同一个运行状态模型。`[源码事实]`

### 4.4 模型目录链路

当前有两条模型相关路径并存：

1. **桌面本地 Model Catalog**
   - `packages/modelCatalog/*` 提供纯逻辑、迁移、协议描述和 snapshot；
   - `apps/desktop/src/modelCatalogStore.ts` 负责 SQLite、DPAPI 凭据、ACL helper 和迁移；
   - `modelCatalogBridge.ts` 注册桌面 `globalThis` 宿主，并通过 WebView preload 接收渲染层请求；
   - `apps/server/src/utils/ai/*` 和 `utils/media/*` 通过 `getLocalModelCatalogHost()` 读取目录。
2. **服务端多租户 Model Gateway**
   - `packages/multiTenant/models` 管理模型路由；
   - `packages/multiTenant/gateway` 负责统一模型执行/计费；
   - `apps/server/src/utils/multiTenant/*` 负责适配。

证据：`packages/modelCatalog/host.ts:8-18`、`apps/desktop/src/modelCatalogBridge.ts`、`apps/server/src/utils/ai/chatV2.ts`、`apps/server/src/utils/media/localProviders.ts`、`packages/multiTenant/gateway`。`[源码事实]`

### 4.5 数据与资产落点

| 数据 | 当前落点 | 生命周期/并发特性 | 对多端/云端的含义 |
| --- | --- | --- | --- |
| 应用设置 | 数据目录 `settings.json`（`conf`） | 单机文件；部分写操作有 revision/事务保护 | 需要服务端设置模型与租户归属 |
| 项目工作区 | 用户选择的绝对目录；项目内 JSON/画布/资产 | 依赖工作区路径；文件锁为进程内 | 云端/多端需要稳定 Project ID 和存储抽象 |
| Agent 会话历史 | `<workspace>/.agent/sessions/*.jsonl` | 追加/重写 JSONL，可重开 | 适合本地；云端需要会话归属和共享所有权 |
| 媒体任务 | 数据目录 `mediaTasks/workspace<hash>/task<uuid>.json` + checkpoint/blobs | 有磁盘记录、幂等/恢复状态；活动 Map 仍在内存 | 已有良好恢复基础，可提升为任务仓储接口 |
| 活跃 Agent/审批/回调 | 进程内 `Map` | 进程退出不恢复，不支持多实例 | V2.0 需统一 Run/Step/Approval 持久化 |
| 本地 Model Catalog | 桌面数据目录 `localModelCatalog/modelCatalog.sqlite` | DPAPI/ACL、revision/writeEpoch | 云端需服务器侧 Secret/ACL 适配器 |
| 多租户账户/钱包/路由 | `multiTenant/dataSource.json` 指向 SQLite 或 MySQL；Drizzle schema | 单实例可用，关系模型尚不含组织/团队 | 企业多租户需补组织/权限/项目归属 |

---

## 5. 模块边界、依赖与耦合审计

### 5.1 声明式依赖图

- `packages/` 下 52 个包清单（`apps/` 另有 desktop、server、web、mobile、updateServer 5 个应用包）；
- 44 条包间 `@toonflow/*` 声明依赖；
- 对声明式依赖图做 DFS 检查：**未发现环**。`[源码事实]`
- `packages/*` 未发现反向导入 `apps/*` 源码。`[源码事实]`

这说明当前 package 层的声明方向总体健康，没有“包 A 依赖包 B、B 依赖 A”的显性环。

### 5.2 深层相对路径与跨包内部访问

对 `apps/*/src` 与构建脚本的只读扫描：

| 位置 | 直接访问 `packages/*` 内部源码的行数 | 典型对象 |
| --- | ---: | --- |
| `apps/web/src` | 20 | `packages/modelCatalog/*`、`packages/ext/*`、`packages/startup/assets/license.txt`、`packages/nodes/trumanMap/src/*` |
| `apps/desktop/src` | 18 | `packages/modelCatalog/*`、`packages/assets/*` |
| `apps/server/src` | 14 | `packages/modelCatalog/*`、`packages/assets/productBrand` |
| `apps/desktop/scripts` | 3 | `packages/assets/productBrand`、`packages/ffmpeg/src/catalog`、Electrobun 配置 |
| 合计 | **55** | 大多集中在 Model Catalog、品牌和 trumanMap |

`toonflow/AGENTS.md` 明确要求跨 workspace 包通过包名及 exports 导入，不要穿透其他包 `src/`；当前 55 处穿透说明该规则没有被目录和工具强制。`[源码事实]` `[文档事实]`

### 5.3 Web 对 Server 的直接依赖

`apps/web/src` 中有 **66 行**导入 `@toonflow/server/*`，主要集中在：

- `channel`（22）
- `agent`（20）
- `desktop`（10）
- `i18n`（7）
- `modelReasoning`（5）
- `documentFormats`（5）
- `nodeMenu`（4）
- `singleAgent`（3）
- `multiTenant`、`pluginDevelopment`（各 2）
- `remoteConnection`、`mobileLink`、`browser`、`app`、`platform`、`localModelProvider`、`mcp`（各 1）

其中不少是 type-only 或纯工具函数，说明 `@toonflow/server` 事实上承担了“共享契约包”的角色。它不是传统意义上的 HTTP 后端包；前端构建会直接解析服务端导出的类型和值。`[源码事实]`

**风险**

- Web 与 Server 的发布/类型演进被一起绑定；
- 引入云端服务端或独立 Web 部署时，前端可能通过类型/值导入带上 Node/Bun 侧代码或配置假设；
- 没有单一位置定义“前端可安全使用的 DTO”。

**建议**

- 新增 `packages/contracts` 或 `packages/domain`，只放无副作用类型、Zod schema、序列化、状态机和纯函数；
- 逐步将 Web 的 server 导入迁移到 contracts；
- 不要求 V2.0 一次清完 66 处，只先覆盖 V2 新建的 Project/Run/Approval/ModelRef/Usage API。

### 5.4 Model Catalog 的隐式宿主反转

`packages/modelCatalog/host.ts` 通过全局 Symbol 保存宿主：

```ts
const hostKey = Symbol.for("evideo.localModelCatalogHost");
globalThis[hostKey] = host;
```

桌面端调用 `setLocalModelCatalogHost()`，服务端代码调用 `getLocalModelCatalogHost()`。这带来三个问题：

1. `packages/modelCatalog` 没有自己的 `package.json` 和 exports，消费者通过长短不一的相对路径访问内部文件；
2. 服务端在非桌面 / 远程 / 多租户模式下不能自然获得同样的目录能力，只能判断 host 是否存在；
3. 桌面关闭或替换窗口时需要清理全局 host，正确性依赖调用时序。`[源码事实]`

**建议**

- 把 `packages/modelCatalog` 升为正式包（名称是否改 `@evideo/*` 待品牌决策）；
- 明确导出纯领域层：`CatalogSnapshot`、`CatalogOperation`、协议描述、执行快照；
- 定义 `ModelCatalogPort` 接口，由 Desktop 提供 DPAPI/ACL 实现，由 Server/云端提供 Secret Manager/数据库实现；
- Server 通过显式组合根注入端口，无法初始化时返回明确错误，而不是依赖跨包全局状态。

### 5.5 循环依赖与动态耦合判断

| 检查项 | 结论 | 依据 |
| --- | --- | --- |
| 声明式 workspace 依赖环 | 未发现 | 44 条依赖边 DFS |
| `packages -> apps` 反向依赖 | 未发现源码导入 | 相对路径扫描 |
| 静态相对路径环 | 未做完整 AST 解析，不能宣称绝对无环 | 本轮未安装/执行分析器 |
| 运行时逻辑反转 | 存在 | Desktop 注入 Global Host，Server 读取 |
| 动态回调通道 | 存在多组跨 Web/Server/Desktop 通道 | 窗口、画布、提问、singleAgent、插件服务 |

结论：目前没有证据证明存在包级循环依赖，但“运行时宿主由桌面全局注入”与“Web 直接导入 Server”使边界比 package.json 表达得更耦合。`[分析判断]`

---

## 6. 逐项架构问题审计

### 6.1 职责混乱的目录

**存在，但集中在边界层，不是核心业务无序。**

- 根目录旧 Alpha 与 `toonflow/` 当前实现并存；`toonflow/docs` 又混合上游文档、eVideo 验收附记和产品运行时 Skill，文档治理报告已单独审计。`[源码事实]`
- `apps/desktop/src/index.ts` 同时负责启动、窗口、退出确认、导航白名单、协议、更新、通知、图标、模型目录注入等，633 行，后续加入 V2 任务中心会继续膨胀。`[源码事实]`
- `apps/server/src/agent/runtime/index.ts` 549 行，同时承载运行循环、会话、事件、工具、队列、模型与取消；`media/tasks.ts` 664 行，同时承载状态机、持久化、计费与执行。体量本身不是错误，但都缺少清晰的领域接口边界。`[源码事实]`

### 6.2 循环依赖

- 声明式包依赖无环；
- 未见包反向依赖 app；
- 不能排除源文件级环，需要 V2 增加静态边界检查；
- 真正的风险是隐式运行时依赖（全局 host、跨进程回调），而不是已证实的代码循环。`[分析判断]`

### 6.3 跨模块直接访问内部实现

**明确存在。**

- 55 处 apps 到 packages 的深层相对导入；
- Web 到 `@toonflow/server` 的 66 处导入；
- `packages/modelCatalog` 没有 exports，导致所有使用者都在知道文件布局；
- `packages/nodes/trumanMap/src/*` 被 Web 的机位组件直接引用。`[源码事实]`

影响：包的内部重构会同时触碰桌面、服务端和前端；无法通过 `package.json` 的 exports 做边界约束。

### 6.4 UI 与业务逻辑耦合

**总体是 API 驱动，但 desktop 耦合已经开始进入 Web。**

- 正面：`apps/web` 大部分状态通过 REST/SSE/axios 与 Server 通信，Pinia stores 与后端路由清晰对应；这利于未来独立 Web。`[源码事实]`
- 风险：Web 源码中出现 `desktop=1`、`remote=1`、`host=1` 查询条件、`x-toonflow-desktop` 请求头、`window.__electrobunSendToHost`、`evideoManualTestProfile`、Model Catalog preload 事件等桌面/宿主假设。`[源码事实]`
- `apps/web/src/lib/platform.ts` 已有平台判断，但仍是全局静态推断，没有形成显式的 `PlatformCapabilities` 适配层。`[源码事实]`

建议把“桌面专属行为”集中为 capability adapter；UI 只依赖“是否支持通知/剪贴板/文件选择/模型目录/本地工作区”的能力接口，不直接判断桌面来源。

### 6.5 重复实现

**存在三处需要区分的重复/并行实现：**

1. **Agent 运行器**：`agent/runtime` 与 `utils/singleAgent` 两套会话/状态/中断模型；用途不同，不应立即删掉，但应统一 Run 语义、事件协议和工具调用审计。`[源码事实]`
2. **模型目录与模型路由**：本地 Model Catalog 与 multiTenant Gateway 目标不同（本机桌面 vs 服务端租户），不能简单合并；但应在领域层统一 `ModelRef`、能力、执行结果、usage 语义。`[源码事实]`
3. **文档/状态描述**：见 `eVideoDocumentationGovernanceAudit.md`，不是代码重复但同样增加维护成本。`[文档事实]`

未发现需要立即清除的重复 UI 组件或明显复制粘贴的大规模业务实现；不建议为“去重”做全仓重构。`[分析判断]`

### 6.6 难以测试的模块

- `apps/desktop/src/index.ts`：依赖 Electrobun、真实窗口、原生 DLL、文件系统和回环端口，单测价值低，应以真实进程/隔离目录验证为主。`[源码事实]`
- `apps/server/src/agent/runtime`：依赖真实模型/SDK 事件流、文件锁、画布回调和时间；需要合成工具和可注入模型。`[源码事实]`
- `apps/server/src/utils/media/tasks.ts`：虽有 checkpoint 和清晰状态枚举，但活动 Map、abort controller、计费与文件 blob 并置，适合通过仓储/执行器接口测试。`[源码事实]`
- `packages/modelCatalog`：纯逻辑部分适合快速测试，但当前没有正式 package 和 exports，测试文件被忽略，形成“可测但不可复现纳入”的矛盾。`[源码事实]`

### 6.7 临时或历史遗留目录

- 根 `apps/`, `services/`, `scripts/`, `tests/`：旧 Alpha 实现，不能当成当前产品。`[Git 事实]`
- `toonflow/apps/mobile/`、`compat/ohos/`、`apps/updateServer/`：上游兼容/未来能力，不是之前 Windows 发布范围。`[源码事实]`
- `toonflow/tests/`：被 `.gitignore` 忽略的本地测试目录，不能算作可复现测试套件。`[Git 事实]`
- `toonflow/packages/teams/`：当前桌面打包未启用，但保留包与知识。`[源码事实]`

建议保留这些文件，不在 V2.0 前删除；用根导航和文档状态先隔离认知，之后再决定是否物理归档。

### 6.8 开发、测试、发布逻辑混杂

- 当前 `apps/desktop/scripts/build.ts`（140 行）和 `packageWindows.ts`（294 行）共同完成构建、原生 helper 编译、离线物料校验、NSIS 安装包与签名检查；构建和发布流程强绑定 Windows 宿主环境。`[源码事实]`
- `apps/server/scripts/build.ts` 负责服务端 bundle、FFmpeg/sandbox worker、文档依赖和 skills 复制；这属于构建编排，不是运行时业务。`[源码事实]`
- `toonflow/AGENTS.md` 禁止新增测试代码，而实际验收需要临时合成测试；当前“测试被排除在版本控制与统一脚本之外”的做法会在 V2 放大风险。`[源码事实]`

建议 V2 保持构建脚本归属 `apps/*/scripts`，但把验证入口放到独立 `verification/` 或治理仓的 `evideo-verify`，通过 CLI 调用真实构建产物；不要在 `toonflow` 产品源码里再藏一组不可复现的测试文件。

### 6.9 对 Web、服务端、多用户、多租户、多端的支撑

| 目标能力 | 当前基础 | 当前缺口 | 结论 |
| --- | --- | --- | --- |
| Web 端独立运行 | Vue SPA 已由 Server 静态托管；API 化程度高 | Web 直接导入 Server；desktop 条件分支；无独立认证/租户入口闭环 | 可复用，需先抽 contracts 与能力适配 |
| 服务端部署 | `createApp()` 可在 Bun 单进程启动；multiTenant SQLite/MySQL | 本地 Model Catalog host 仅桌面注入；工作区绝对路径；部署/升级/观测未产品化 | 保留，不重写；先做端口化 |
| 多用户 | multiTenant 有用户/管理员/会话/钱包/模型路由 | 业务数据项目/资产/任务归属不完整；很多功能仍受旧独立模式约束 | 可演进到 V2.2，不在 V2.0 全量实现 |
| 多组织/企业租户 | 仅有 `admin/user` 和租户设置基础 | 没有 org、team、RBAC、企业身份源、配额/审计模型 | 需新领域设计，不能把现有“用户隔离”冒充企业多租户 |
| 团队协作 | 有工作区、文件锁、插件/团队运行时 | 锁是进程内；没有多人实时合并、评论、审阅、资产共享权限 | 后移到 V2.2/V2.3 |
| 多端共享项目/资产 | 项目以本地绝对目录为根；有 mobile link 能力 | Project/Asset 没有稳定 ID 和服务端仓储边界 | 需要项目/资产契约和存储适配 |
| 云端 Agent 任务 | Agent SDK 与工具链完整；媒体任务有 checkpoint | 活跃 Run/Step/Approval/回调在内存；无队列/Worker 协议 | 先补持久 Run，再考虑独立 Worker |
| 移动端 | `apps/mobile` 与 OHOS 上游材料存在 | 不属于当前 Windows 发布路径；依赖本地目录模型 | V2.4 后复用 API/contracts，不先做移动专用后端 |

### 6.10 Agent、Skill、Tool 扩展适配

**现有扩展机制值得保留：**

- 节点、工具、扩展、团队均有独立包/脚手架；
- 内置工具通过目录安装/加载；
- Skill 以目录 + `SKILL.md` 加载；
- Agent 已有工具参数 Zod 校验、权限/工作区约束、取消信号、记忆和子 Agent 基础。`[源码事实]`

**不足：**

- 工具注册/发现依赖文件目录和 `loadTool`/`loadNodeServerTool`，缺少统一的 Tool Registry 描述与版本/风险等级；
- 工具调用结果与任务状态没有统一的 Run/Step 记录，评估时难以按步骤统计；
- 产品运行时 Skill 缺少打包后的路径完整性校验；
- 工具调用测试被排除在产品仓库之外，缺少稳定合成模型与回归集。`[源码事实]`

建议 V2 先增加“工具描述 + 风险等级 + 调用记录”的轻量接口，不急于做工具市场或动态远程工具。

---

## 7. 现有结构评估与目标仓库结构

### 7.1 是否需要 Monorepo

**结论：继续保留 Bun workspace Monorepo。**

理由：

- 桌面、服务端、Web、节点、工具、多租户包共享大量 TypeScript 类型和构建脚本；
- 当前 44 条内部依赖边无环，说明 workspace 体系可维护；
- 拆成多仓会扩大版本同步和构建物料校验成本，不符合“避免过度架构治理”的原则。

约束：

- 通过 package exports 和 domain contracts 约束边界；
- 不通过拆仓库解决当前耦合；
- 不新增微服务拆分，只保留未来 Worker/远端服务的接口位置。

### 7.2 推荐目标结构

```text
eVideo.Product/
├─ AGENTS.md                         # 根授权（保持短）
├─ README.md                         # 当前入口与导航
├─ docs/                             # 主规划、治理、发布和归档索引
├─ verification/                     # 新增：evideo-verify / Feature Map / 隔离验收脚本（可选位置）
└─ toonflow/
   ├─ apps/
   │  ├─ desktop/                    # 薄桌面壳：窗口、原生能力、桌面适配器、打包
   │  ├─ server/                     # 组合根：API、Agent 应用服务、媒体任务、多租户
   │  ├─ web/                        # Vue 创作界面，只依赖 contracts + capability adapter
   │  └─ mobile/ updateServer/       # 保留上游，不进入 Windows 默认构建
   ├─ packages/
   │  ├─ contracts/                  # 新增：浏览器安全 DTO、状态机、schema、领域事件
   │  ├─ modelCatalog/               # 改造：正式 package + exports + 纯逻辑
   │  ├─ file/ ffmpeg/ i18n/ providers/
   │  ├─ nodes/ nodeShared/ nodeScaffold/
   │  ├─ tools/ toolScaffold/
   │  ├─ skills/                     # 产品运行时 Skill
   │  ├─ mcp/ pluginServer/ ext/ teams/
   │  └─ multiTenant/*               # 保留并补组织/权限/项目归属
   ├─ docs/                          # 上游开发文档，不混入 eVideo 当前状态
   └─ tests/                         # 不新增/不强依赖；正式验证放 verification
```

关键不是马上创建所有目录，而是确定四个方向：

1. **应用变薄，领域契约变明确**：Desktop 不再拥有本地模型目录的“全局实现”，Server/Web 不再从彼此内部拿类型。
2. **模型目录端口化**：本地桌面实现保留 DPAPI/ACL，云端实现可替换为服务端密钥存储；本地/远程共享同一领域模型。
3. **Run 状态可持久化**：先让 Agent 对话、工具步、审批、媒体任务共享最小 Run/Step/Approval 接口，未来才可接 Worker 或多实例。
4. **验证独立**：把“真实验证”从上游产品代码禁区中移出到 `verification/` 或治理仓，保证同一验证命令可复现。

### 7.3 保留、重组、重构、不建议调整

| 类别 | 对象 | 说明 |
| --- | --- | --- |
| **保留** | Bun workspace Monorepo | 当前无环，复用收益高 |
| **保留** | `apps/desktop`、`apps/server`、`apps/web` | 部署边界清楚，不新增微服务 |
| **保留** | `packages/file`、`ffmpeg`、`i18n`、`providers`、`nodes`、`tools`、`mcp`、`multiTenant/*` | 已是稳定复用层，继续按 exports 维护 |
| **保留** | 现有 V1 项目格式和用户数据 | 需要兼容迁移策略，不在审计阶段改格式 |
| **重组** | `packages/modelCatalog` | 增加 `package.json`、exports，消除 apps 深层导入 |
| **重组** | `apps/web` 中的 server 导入和 desktop 分支 | 用 contracts + capability adapter 承载 |
| **重组** | `apps/desktop/src/index.ts` | 保留组合根角色，拆出窗口/生命周期/目录宿主/更新装配 |
| **重构** | `apps/server/src/agent` 与 `utils/singleAgent` 的 Run 语义 | 统一持久 Run/Step/Approval 事件模型，不先重写 SDK |
| **重构** | `utils/media/tasks.ts` 的状态/仓储/计费边界 | 保留 checkpoint 与幂等，抽出可替换存储端口 |
| **新增候选** | `packages/contracts` 或 `packages/domain` | 只有 V2 新契约达到足够覆盖面后创建，避免空包 |
| **新增候选** | `packages/agent-core` / 独立 Worker | 等出现第二个消费方（云端/CLI）后再拆，V2.0 不预设 |
| **新增候选** | 研发 Skills 目录 | 与 `packages/skills` 分开，先核实目标 Codex 的发现位置 |
| **不建议调整** | 旧 Alpha 根目录 | 保留回退证据，不清理、不引用进新架构 |
| **不建议调整** | 上游多语言 README、许可证、第三方声明 | 法务/许可保留，不能按品牌清理删除 |
| **不建议调整** | `packages/nodes/trumanMap` | 先确认产品是否需要，不在架构审计中删除或重写 |
| **不建议调整** | `bun.lock`、上游包名和项目键 | 刻意偏离需单独 ADR/负责人批准 |

### 7.4 为什么不立即拆微服务或独立 Agent 服务

- V2.0 仍需要桌面离线/本机运行，拆服务会增加本地部署、认证、网络错误和打包复杂度；
- Agent 与媒体任务的最大问题目前是状态契约、可恢复性和验证，不是吞吐量；
- 单 Bun 进程适合内测和小规模；等出现真实并发/多实例需求后，再根据 Run 存储接口抽 Worker 或独立服务；
- 先统一接口和持久化，再拆部署单元，可以避免接口返工。`[分析判断]`

---

## 8. 分阶段实施与成本控制

### 8.1 第一阶段：只读盘点（本轮完成）

- 完成当前目录、技术栈、依赖边界、运行状态、数据落点、测试与发布审计；
- 未修改任何源码、配置、数据库、锁文件或目录。

### 8.2 第二阶段：方案冻结（本轮完成，等待批准）

建议在负责人批准前冻结以下边界：

1. V2.0 只做单进程内可恢复 Run/Step/Approval 和共享契约，不做多实例/微服务；
2. `modelCatalog` 先作为正式 workspace 包，暂不改包名，品牌改名在独立批准后做；
3. 验证工具放 `verification/` 或在治理仓，不把测试文件重新塞回禁止测试的上游产品目录；
4. 共享领域契约只覆盖 V2 新增核心对象，不为全仓一次性建抽象。

### 8.3 第三阶段：批准后迁移顺序

| 顺序 | 工作包 | 内容 | 优先级 | 估算 | V2.0 前必须 | 依赖 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | ARC-01 当前边界固化 | 根 README/索引、旧 Alpha 边界、当前 `toonflow/` 入口说明 | P0 | S | 是 | DOC-01 状态整理 |
| 2 | ARC-02 契约包最小版 | 定义 Project/Asset/Artifact/Run/Step/Approval/ModelRef/Usage DTO、状态和事件 | P0 | M | 是 | 产品范围冻结 |
| 3 | ARC-03 Model Catalog 包化 | 增加正式 manifest/exports，迁移纯逻辑，建立 `ModelCatalogPort` | P0 | M | 是 | ARC-02 |
| 4 | ARC-04 运行状态持久化 | Agent/媒体统一最小 Run/Step/Approval 记录；保留 Pi SDK 与媒体适配器 | P0 | L | 是 | ARC-02 |
| 5 | ARC-05 验证通道 | `verification/` + `evideo-verify` + Feature Map + 隔离真实进程测试 | P0 | M | 是 | ARC-01 |
| 6 | ARC-06 Web 去 server 内部依赖 | 新页面/新契约使用 `contracts`；首轮只迁 V2 路径 | P1 | M | 建议 | ARC-02 |
| 7 | ARC-07 Desktop 拆分 | 拆 `index.ts` 生命周期/窗口/目录宿主/更新装配，保持行为不变 | P1 | M | 否 | 回归基线 |
| 8 | ARC-08 Run/Worker 端口 | 为未来云端 Agent/媒体 Worker 留仓储与调度接口 | P1 | L | 否 | ARC-04 |
| 9 | ARC-09 multiTenant 组织扩展 | org/team/RBAC/配额/审计领域与表结构 | P1 | L | 否（V2.2） | 企业设计伙伴 |
| 10 | ARC-10 上游目录整理 | 多语言/许可证索引、包说明分层、可选物理归档 | P2 | M | 否 | 文档治理 |

### 8.4 成本分级

- **S**：小于 1 人日，主要是文档/入口/薄检查；
- **M**：1–3 人日，涉及单个包或边界迁移；
- **L**：4–10 人日，涉及跨应用契约、持久化和验证；
- 这些是工程粗估，不含负责人决策、法务、设计和新机安装验收等待时间。

### 8.5 V2.0 前必须的架构结论

如果只能做五件事，建议按以下顺序：

1. 冻结最小共享领域契约（ARC-02）；
2. 把 Model Catalog 变成正式包并解除全局 host 依赖（ARC-03）；
3. 给 Agent 与媒体任务建立统一最小 Run/Step/Approval 接口（ARC-04）；
4. 做独立 `evideo-verify` 和黄金场景真实进程验证（ARC-05）；
5. 固化旧 Alpha 与当前 `toonflow/` 的边界，避免 Agent 改错目录（ARC-01）。

---

## 9. 审计证据索引

| 主题 | 源码/配置证据 | 结论 |
| --- | --- | --- |
| 根与当前入口 | 根 `AGENTS.md`、`README.md`、`toonflow/package.json` | 根是授权入口，产品入口为 `toonflow/` |
| 旧 Alpha | 根 `apps/`、`services/`、`scripts/`、`tests/`，提交 `67a93a8` | 不属于当前构建 |
| 桌面启动 | `toonflow/apps/desktop/src/index.ts`、`connection.ts`、`modelCatalogBridge.ts` | Desktop 是组合根与原生适配器 |
| 服务端 | `toonflow/apps/server/src/app.ts`、`core.ts`、`router.ts` | Express 单进程、动态路由、多租户接入 |
| Web | `toonflow/apps/web/package.json`、`src/lib/platform.ts`、`src/stores/*` | Vue/Pinia API 驱动；存在 desktop 条件分支 |
| Agent | `toonflow/apps/server/src/agent/runtime/index.ts`、`sessions.ts`、`agent/tools/index.ts` | Pi SDK + JSONL；活跃状态在内存 |
| singleAgent | `toonflow/apps/server/src/utils/singleAgent/index.ts`、`routes/singleAgent/*` | 第二套临时会话运行器 |
| 媒体任务 | `toonflow/apps/server/src/utils/media/tasks.ts` | JSON checkpoint、幂等/恢复基础 |
| Model Catalog | `toonflow/packages/modelCatalog/host.ts`、`catalog.ts`、`apps/desktop/src/modelCatalogStore.ts` | 纯逻辑 + 桌面 SQLite/DPAPI/ACL + 全局 host |
| 多租户 | `toonflow/packages/multiTenant/*`、`packages/multiTenant/db/schema.ts` | 账号/钱包/路由基础，不等同组织/团队 |
| 文件 API | `toonflow/packages/file/src/*` | 统一原子写与进程内队列 |
| 测试边界 | 根 `.gitignore`、`toonflow/package.json`、`toonflow/AGENTS.md`、`git status --ignored` | 无跟踪测试入口，本机测试被忽略 |
| 打包 | `toonflow/electrobun.config.ts`、`apps/desktop/scripts/build.ts`、`packageWindows.ts` | 桌面、原生 helper、离线物料、NSIS 强耦合 |
| 文档治理 | `docs/eVideoDocumentationGovernanceAudit.md` | 199 份文档、强制入口、状态和引用问题 |

---

## 10. 结论

当前仓库不是“架构已经不可用”，而是**实现能力领先于共享契约和验证基础设施**：桌面、服务端、Web、Agent、模型目录和多租户基础已经真实存在；但在进入 V2.0 多端/Agent/云端之前，需要先把跨应用共享语义、模型目录端口、Run 持久化和独立验证通道补齐。

不采用全量重写、微服务化或立即拆分 Agent 内核。按“保留现有 Monorepo 与插件体系 -> 抽最小 contracts -> Model Catalog 包化与端口化 -> Run/Step/Approval 持久化 -> 独立验证 CLI -> 再按真实需求扩展 Web/云端/企业”的顺序推进，风险和成本最低。

