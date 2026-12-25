# eVideo V2.0 产品成熟度 M5 · 真实桌面验收缺陷修复报告

任务编号：`EVIDEO-V2-M5-ACCEPTANCE-DEFECT-CLOSURE`　日期：2026-12-23（Asia/Shanghai）
分支 `V1.0.0.0_dev`　HEAD `aeab5405adaf485846fe57a980b515734db00d8e`（未改动、未提交、未推送）

最终状态：

```text
EVIDEO_V2_PRODUCT_MATURITY_M5_DEFECT_CLOSURE_COMPLETE_PENDING_REAL_DESKTOP_RETEST
```

> 本轮只修复 `EVIDEO-V2-M5-REAL-DESKTOP-ACCEPTANCE` 已确认的缺陷，为第二轮真实桌面验收做准备。
> **本轮代码修复不等于 M5 正式接受**：M5 维持 `EVIDEO_V2_PRODUCT_MATURITY_M5_IMPLEMENTATION_COMPLETE_PENDING_OWNER_ACCEPTANCE`，
> 是否接受由负责人在第二轮真实桌面验收后决定。本轮未启动第二轮验收、未构建正式安装包、未 commit / push。

---

## 1. 结论摘要

| 缺陷 | 级别 | 处理 | 结论 |
| --- | --- | --- | --- |
| D-01 全新工程本机视频登记失败 | P1 | 已修复（服务端写入边界） | 自动化测试 + **真实桌面**验证通过 |
| D-02 导览与首页文件夹记忆跨进程丢失 | P1 | 已修复（设备级持久化） | 自动化测试 + **真实桌面跨进程重启**验证通过 |
| D-03 同时缺文件夹和模型只显示一个原因 | P2 | 已修复（两条原因独立显示） | 自动化测试 + **真实桌面**验证通过 |
| D-04 旧计划卡未及时刷新 | P2 | 已修复（计划替代信号触发重读） | 自动化测试通过；真实桌面复测留给第二轮 |
| D-05 停止生成后仍在途写入 | P2 | **只调查，未改产品代码**：两种停止路径都能真正取消，验收观察更可能是确认点击晚于回复落盘 | 自动化测试 + 回环探针；第二轮需带时间戳复测 8.6 |
| D-07 首页需求未进入工作区会话 | P2 | 已修复（导览不抢刚打开的 AI 创作面板；面板收起不降级为失败） | 自动化测试通过；真实桌面复测留给第二轮（需配置合成模型） |
| D-06 导览中页面内关闭按钮被锁拦截 | P3 | 本轮不处理，记录为已知限制 | 沿用既有 workaround（标题栏 X / Alt+F4） |

未扩大 M5 范围：未重做 Tour 架构、未改 Project Model、未改 M1/M2 已接受的生命周期、未扩展剪辑能力、未扩展用户体系与授权服务、未开放真实图片/视频 Provider、未新增第三方依赖、未改 100 MB 上限、未覆盖旧验收证据、未构建或覆盖正式发布安装包。

---

## 2. Git 基线和工作区保护

开工前重新核对（不假设历史基线有效）：

| 项 | 实际值 |
| --- | --- |
| 分支 / HEAD / 上游 | `V1.0.0.0_dev` / `aeab5405adaf485846fe57a980b515734db00d8e` / `origin/V1.0.0.0_dev`（ahead 9，未 fetch） |
| 开工工作区 | 206 项（`git status --porcelain=v1`）：109 已修改未暂存 + 97 未跟踪条目；staged 0、stash 0、单 worktree |
| 并发写入者 | 未发现：开工时仓库最近写入为上一轮 M5 证据封存（20:44），本轮所有改动均来自本任务 |
| 破坏性 git 命令 | 未执行 reset / clean / restore / checkout / stash / rebase / merge / commit / push |
| 收尾工作区 | 214 项（112 已修改 + 102 未跟踪条目；`--untracked-files=all` 802 项）；只新增 / 修改第 7 节列出的文件 |
| 受保护制品 | `out/**`、正式安装包未触碰；仓库 `toonflow\data\settings.json` 与 `toonflow\data\creativeRuns` 在两次 dev 构建前后哈希 / 时间戳不变（`data/dev-build-summary.json`） |
| 既有证据 | `verification/evidence/` 既有 31 个目录原样保留；本轮新增第 32 个 `v2-m5-defect-closure-20261223` |
| 说明 | 文档规定的 dev 构建会重写 `toonflow\build\desktop\**` 与 `toonflow\build\web`（预期副作用）；Web 构建冒烟输出到系统临时目录，未覆盖 `toonflow\build\web` |

---

## 3. D-01 ～ D-07 逐项处理结果

### 3.1 D-01 全新工程本机视频登记失败（P1，已修复）

**复现**：全新空工程没有 `assets/videos`，第一次登记本机视频时服务端 `realpath` 抛 ENOENT，界面显示「找不到这个文件或文件夹…」。

**根因**：`PUT /api/workspaces/files/write` 先用 `resolveWorkspaceFile` 解析目标路径，解析时对**已存在的父目录**做 `realpath`；`assets/videos` 还不存在就抛 ENOENT，被错误映射成“用户文件找不到”。写入本身（`writeAtomic` + 独占重命名）没问题。

**修复（只改服务端写入边界）**：

- `utils/workspace/files.ts`：`resolveWorkspaceFile` 增加可选 `allowMissingParents`；新增 `ensureWorkspaceDirectory(root, path)`，**逐级**创建缺失目录：任何一级已存在但不是普通目录（符号链接 / 文件）一律拒绝；并发 `mkdir` 撞 `EEXIST` 时只接受“另一个请求已建好普通目录”；创建后用 `realpath` 复核最终目录仍在工作区根目录内。
- `routes/workspaces/files/write.ts`：仅当 `exclusive=true`（新建文件的独占写入）时允许缺失父目录并在写入前初始化；覆盖已有文件的非独占保存保持原行为，不会凭空建目录。写入仍是 `writeAtomic(..., { exclusive: true })`（Windows `MoveFileExW` 不覆盖 / 其它平台 `renameat2(RENAME_NOREPLACE)`）。

**逐条对照要求**：

| 要求 | 落实 |
| --- | --- |
| 在安全的服务端写入边界初始化目录 | 只在该路由、只在独占写入时；逐级创建 + 符号链接/文件阻断 + realpath 复核 |
| 保持独占写入、不覆盖 | 未改 `writeAtomic` 与 `writeWorkspaceFile(..., exclusive)` |
| 保持同名冲突递增策略 | 前端 `videoAssetTargetPath`（`-2`、`-3`）未改；撞名仍返回 409 `EEXIST` |
| 保持大小写不敏感同名检查 | 未改；Windows 上 `旅行.MP4` 与 `旅行.mp4` 视为同名（真实桌面 + 测试覆盖） |
| 文件哈希与磁盘一致 | 未改 `registerAsset` 的 sha256 计算；桌面验证 sha256 与磁盘一致 |
| 失败不错误修改 project.json | 写入失败在登记之前，`project.json` 不变（测试断言字节相等） |
| 不削弱并发写入保护 | 仍走 `lockWorkspaceFiles` + 独占重命名；并发同名只有一个成功 |
| 不改 100 MB 限制 | `localVideoMaxBytes` 与既有服务端上限均未改 |
| 不要求用户手动建内部目录 | 真实桌面：全新空工程直接登记成功 |

### 3.2 D-02 导览与首页文件夹记忆跨进程丢失（P1，已修复）

见第 5 节（根因、持久化方案、迁移兼容）。

### 3.3 D-03 同时缺少文件夹和模型时只显示一个原因（P2，已修复）

`homeComposer.vue` 的状态区原来用 `v-if="!homeDirectory"` / `v-else-if="noChatModel"`，两个条件同时成立时模型原因被隐藏。改为两条**独立**的 `v-if`：同时缺文件夹与模型时，两条原因与各自入口（「选择项目文件夹」「前往模型设置」）同时可见；发送仍然要求同时具备文件夹与模型（未改发送前置判断）。真实桌面已验证两条原因同时出现。

### 3.4 D-04 旧计划卡未及时刷新（P2，已修复）

**根因**：计划卡只在挂载时读一次 `/api/creative/plans/get`，只在 `approved` / `running` 时轮询。同一会话重新提交新计划后，服务端已把旧计划标为 `cancelled` + `supersededBy`，旧卡界面仍停在 `proposed`（「等待你确认」+ 可点按钮）。

**修复（只做前端状态同步）**：新增 `lib/creativePlanSync.ts`（纯函数：广播被替代的计划编号 / 判断是否与当前卡相关）。新计划卡读到 `supersedes` 后广播被替代的编号；旧计划卡收到后**重新读取自己的记录**，从而显示「已取消 / 此计划已被后来提交的新计划替代并取消」，按钮随 `status !== 'proposed'` 消失；若当时正在编辑，读到非 `proposed` 时退出编辑态。

**未改**：M2 已接受的计划生命周期、确认 / 拒绝 / 保存 / 替代关系、服务端 `confirmPlan` 链路（测试断言确认路由仍走 `u.creative.confirmPlan`）。

### 3.5 D-05 停止生成并离开后在途回复仍然写入（P2，只调查，未改产品代码）

见第 6 节。

### 3.6 D-06 导览中页面内「关闭窗口」被锁拦截（P3）

本轮不扩大处理范围：记录为 P3 已知限制（标题栏 X / Alt+F4 正常弹出退出确认，导览期间仍可用）。

### 3.7 D-07 首页提交的需求未进入工作区 AI 创作会话（P2，已修复）

**根因（链路追踪）**：首页提交 → `workspaceStore.setPendingAgentMessage` → 进入工作区 → `pages/workspace/index.vue` 的 `shouldOpenProjectChat` 自动展开 AI 创作面板 → `conversation.vue` 的待发送 watcher 填充并提交。与此同时 `TourHost` 的 workspace campaign 自动开始，**第一步 `panel: "content"`** 会派发 `evideo:tour-prepare` 让工作区「切回项目内容并收起右侧面板」。面板被收起使会话 `active=false`，待发送 watcher 的“已成功载入”判定不成立，需求被 `failPendingAgentMessage` 标成 `failed`（只剩草稿，不会调用模型）。验收观察到的「面板未展开 + 新对话 + 无模型请求」与该链路一致。

**最小修复（两处，均为“不抢用户刚提交的需求”）**：

1. `lib/tour/resume.ts` + `components/tour/TourHost.vue`：`decideAutoStart` 增加可选 `pendingDelivery` 上下文——当首页需求处于 `queued` / `submitting` 时暂缓自动导览（`defer` / `pending-delivery`）；`TourHost` 额外监听 `workspaceStore.pendingAgentMessage?.state` 重新判定，需求送达（或失败）后按原有规则正常判定。导览的交互锁、跳过、完成、退出行为未改。
2. `components/agent/conversation.vue`：面板在送达过程中被收起（`!props.active`）不再算失败，保持 `queued`，面板再次展开时重新送达，不会把首页需求降级成需要用户重新输入的草稿。

未新增旁路：需求仍然只经既有 `pendingAgentMessage` → 会话提交链路。

> **第二轮复测补充（2026-12-23 晚）**：真实桌面复测发现上述修复还不够——`conversation.vue` 的待发送 watcher 还要求
> `!!createCanvasContext?.()`，而内测默认的「项目内容」视图下画布未激活、该值恒为 `undefined`，首页需求仍会卡在 `queued`。
> 已在第二轮复测中按最小修复去掉该门槛（与手动发送一致），重建并复测通过。详见 `docs/eVideoV2M5RealDesktopRetestReport.md` §3。

---

## 4. D-01 的并发与失败边界（测试覆盖）

`verification/m5DefectClosure.test.ts` 用真实 Local Server + 真实 HTTP 路由验证：

- 同一新路径并发独占写：只有一个 200，另一个 409（`EEXIST` 或 `EBUSY`），磁盘内容等于成功那一份；
- 同一个还不存在的目录里并发写两个不同文件：两个都成功（目录创建对并发友好）；
- 目标路径被同名**文件**占用（`assets/blocker` 是文件）：409 `EPATHBLOCKED`，不写文件、不改 `project.json`；
- 越界路径 `../escape.mp4`：400；
- 非独占保存到缺失目录：不成功且不会创建目录（保持原行为）；
- 过期 revision 登记：409 `PROJECT_REVISION_CONFLICT`，`project.json` 字节不变；
- 并发登记同一文件：一个 200，一个 409，工程里只有一个素材且 sha256 与磁盘一致；
- 已登记原始素材再次写入：409 `PROJECT_ORIGINAL_ASSET_PROTECTED`（既有保护，未改）；未登记的磁盘同名文件：409 `EEXIST`。

---

## 5. D-02 根因、持久化方案与数据迁移兼容性

### 5.1 根因

Windows 桌面页面来源是 `http://127.0.0.1:<随机端口>`（本轮实测 63378 / 63801 / 63510 / 63603 / 58808 / 57568），浏览器按 origin 隔离 `localStorage`，每次启动都读不到上次写的 `evideo.tour.state.v1` 与 `evideo.home.directory.v1`，所以完成后/跳过后仍重播、中断进度丢失、首页文件夹记忆丢失。

### 5.2 采用的方案（复用既有设备级持久化，不新建持久化体系）

Desktop 既有的设备级界面状态持久化是服务端数据目录下 `settings.json` 的 `settings.stores` 桶（`stores/settings.ts` 的 `settingsStorage`），已在用：`toonflow.projectList`、`toonflow.nodeModels`、文档布局、文件树展开状态等。它按数据目录固定、跨进程稳定，与随机端口无关。

本轮把导览状态与首页文件夹记忆改存到这个桶：

| 文件 | 改动 |
| --- | --- |
| `lib/devicePreferenceStorage.ts`（新） | 纯模块（不依赖 Vue / axios / DOM）：`PreferenceStorage` 类型、`createDevicePreferenceStorage(device, legacy)`（设备级优先 + 旧值兼容迁移）、`createStoreBucketStorage(read, write)`（对象桶适配成字符串存储）、启动注册表 `registerDevicePreferenceStorage` / `defaultPreferenceStorage` |
| `stores/settings.ts` | 导出 `devicePreferenceStorage`（`createStoreBucketStorage` 读写 `settings.value.stores`），不改 `settingsStorage` 与 pinia 持久化 |
| `bootstrap/creation.ts` | `loadSettings()` 之后注册设备级存储（`publicWeb` 时传 null，公开网页端保持原 localStorage 行为，不把界面状态写进账号设置） |
| `lib/tour/state.ts` | `defaultTourStorage()` 改用 `defaultPreferenceStorage()`；键名 `evideo.tour.state.v1`、版本、campaign 结构、语义全部不变 |
| `lib/homeDirectoryPreference.ts` | `defaultStorage()` 改用 `defaultPreferenceStorage()`；键名 `evideo.home.directory.v1`、校验与清除规则不变 |

**逐条对照要求**：设备级作用域（同一数据目录 / 同一台设备，不扩 U2–U4）✅；不上传中央服务器（适配层无任何网络调用；publicWeb 不启用）✅；不依赖随机 WebView2 origin ✅；campaign ID / revision / 完成 / 跳过 / 手动重播 / 异常恢复语义不变（`state.ts` 的判定函数与 `resume.ts` 未改判定规则，只加 `pendingDelivery` 暂缓）✅；不因手动重播重置自动播放记录 ✅（真实桌面：`manualReplays` 0→1，其余不变）；不因异常中断错误记为完成或跳过 ✅（真实桌面：中断只留 `progress`）；交互锁与退出行为未改 ✅。

### 5.3 数据迁移与兼容性

- 存储值就是原来 `localStorage` 里的同一个 JSON 文本，**格式与版本号不变**，不需要迁移脚本，也不需要提升版本号；`parseTourState` 的容错解析原样保留（坏数据退回空状态）。
- **旧值兼容读取**：设备级存储里没有该键时，才读取同一次运行（同一 origin）遗留的旧 `localStorage` 值，原样写入设备级存储后返回；设备级已有值时不回退；旧 `localStorage` 值保留不删除。跨进程本来就读不到旧 origin 的 `localStorage`，因此不会出现“旧状态盖掉新状态”。
- 设备级存储不可用（未注册、被禁用、`publicWeb`）时退回旧 `localStorage` 行为；两者都没有时退回空状态，不抛错、不阻断启动。
- 值按原样存成字符串（不经过 JSON 二次编码）：导览状态是 JSON 文本，首页文件夹记忆是普通路径字符串，读回与写入完全一致。**本轮真实桌面发现并修正了这一处**：第一版适配器对 `stores` 值统一 `JSON.parse`，导致路径字符串解析失败而静默不落盘（已改为原样字符串存取，并补了桶适配器往返用例）。
- 写入时机：`settings.stores` 变化即触发既有设置自动保存（与项目列表等界面状态同一路径），不需要新接口。

---

## 6. D-05 调查结论（未改产品代码）

**验收观察**：点击「停止生成并离开」后约 3 秒，会话 jsonl 仍写入 assistant「请求已处理。」（13:17:34.879）。

**调查方式**：读前端停止链路（`pages/workspace/index.vue` 的离开确认 → 卸载时 `agent/index.vue` 的 `stopProject` → `conversation.vue` 的 `beginProjectStop` / `stopAgent`）、服务端取消边界（`routes/agent.ts` 的 `close` / `stop`、`agent/runtime/sessions.ts` 的 `stopAgentRuns`、`runtime/index.ts` 的 abort 传递），并用**真实 Local Server + 慢回复合成模型**（响应前 `Bun.sleep`，不观察 `request.signal`，与验收夹具同写法）跑探针：

| 路径 | 结果 |
| --- | --- |
| `POST /api/agent/stop`（带 runId） | 200 / 约 67 ms；模型请求在夹具侧被真正中止；流在 657 ms 结束（不是 3 秒）；会话只写入一条 `stopReason: "aborted"`、内容为空的助手记录，**没有**模型正文 |
| 只中止前端 SSE 连接（`abortRequest()` 的做法，不调 stop 接口） | 流在 644 ms 结束；服务端 `res.once("close")` 触发取消；同样只留 `aborted` 空记录，没有正文 |

**结论**：产品的停止语义成立；夹具的 `Bun.sleep` 虽然不可取消，但服务端会中止对它的请求并丢弃迟到响应，因此**不是夹具问题导致正文落盘**。验收里的现象与“用户确认点击发生在回复已到达之后”一致（夹具 8 秒慢回复在 13:17:34.879 返回；8.4 只记录了弹窗出现的时间）。因此本轮**不修改**停止/取消/落盘相关产品代码。

**遗留**：第二轮验收复测 8.6 时请记录**确认按钮点击时刻**（而不是「返回首页」点击时刻），并同时观察会话里是否出现 `stopReason: aborted`。

---

## 7. 修改文件清单

**新增（源码 / 验证 / 证据 / 文档）**

- `toonflow/apps/web/src/lib/devicePreferenceStorage.ts`
- `toonflow/apps/web/src/lib/creativePlanSync.ts`
- `verification/m5DefectClosure.test.ts`
- `verification/evidence/v2-m5-defect-closure-20261223/**`
- `docs/eVideoV2M5AcceptanceDefectClosureReport.md`（本文件）

**修改**

- 服务端：`toonflow/apps/server/src/utils/workspace/files.ts`、`toonflow/apps/server/src/routes/workspaces/files/write.ts`
- Web：`toonflow/apps/web/src/lib/tour/state.ts`、`lib/tour/resume.ts`、`lib/homeDirectoryPreference.ts`、`stores/settings.ts`、`bootstrap/creation.ts`、`components/studio/homeComposer.vue`、`components/tour/TourHost.vue`、`components/agent/creativePlanCard.vue`、`components/agent/conversation.vue`
- i18n：`toonflow/packages/i18n/src/locales/zhCn.json`、`en.json`、`messageSources.json`（重新抽取：5856 条；新增 2 条服务端写入边界错误文案并补英文）
- 文档：`docs/eVideoV2ProductMaturityM5Plan.md`（追加第 11 节）、`docs/eVideoV2ImplementationPlan.md`（追加第 20 节）、`verification/README.md`

**未改**：`toonflow/apps/desktop/**`、Project Model / `project.json` 契约、EditPlan / renderJob、Creative Plan 生命周期与确认链路、`stopAgent` / 取消语义、工具白名单、U2–U4 授权代码、`bun.lock`、`toonflow/data/**`、既有证据目录、正式安装包。

---

## 8. 自动化测试与构建结果

工具：bun 1.4.4，逐文件独立进程；未联网、未调用真实模型。

| 验证 | 结果 |
| --- | --- |
| `verification/m5DefectClosure.test.ts`（新增） | **8 pass / 0 fail**：D-01 全新工程写入边界 + 独占/同名/哈希；D-01 并发与失败边界；D-02 设备级持久化 + 旧 localStorage 迁移 + 重启往返；D-02 持久化位置与桶适配器往返；D-03 双原因；D-04 计划替代刷新；D-07 待送达需求暂缓导览；D-05 停止语义（stop 接口 + SSE 中止两条路径） |
| `verification/m5ProductMaturity.test.ts` | 15 pass / 0 fail |
| `verification/m2PlanCardProductization.test.ts` | 5 pass / 0 fail |
| `verification/m4BrandCopyI18n.test.ts` | 4 pass / 0 fail |
| `verification/m3ProjectContentWorkspace.test.ts` | 9 pass / 0 fail |
| `verification/m1RealChatAgent.test.ts` | 6 pass / 0 fail |
| `verification/projectModel.test.ts` / `m0Migration.test.ts` | 7 / 6 pass |
| `verification/editing.test.ts` / `editingC3.test.ts` | 12 / 4 pass（`editingC3` 批量运行时曾 3 pass / 1 fail：既有 C3 进度轮询用例在机器负载下未观察到中间进度；单独重跑 4 pass / 0 fail，与本轮改动无关） |
| `verification/creativePlanV2.test.ts` / `creativeRuns.test.ts` | 20 / 21 pass |
| `bun run --cwd toonflow/apps/server typecheck` | exit 0 |
| `bun run --cwd toonflow/apps/web typecheck` | exit 0 |
| `bun run --cwd toonflow/apps/desktop typecheck` | exit 0 |
| `bun run --cwd toonflow/packages/i18n typecheck` | exit 0 |
| Web 生产构建冒烟（隔离临时输出） | exit 0；1152 个文件、36,375,426 bytes；仅既有大 chunk 提示 |
| i18n 抽取 | 5856 条消息；`en.json` 4920 键（新增 2 条英文） |
| D-05 回环探针（`harness/d05StopProbe.ts`） | `stop` 模式与 `abort` 模式均只写入 `stopReason: aborted`、内容为空的助手记录 |

---

## 9. 真实桌面跨进程验证（开发机）

环境：**开发机**（Windows 11 专业版 10.0.26300）。dev 构建按文档方式从当前工作树重建（21:48 与 21:59 两次，`data/dev-build-summary.json`），以完全隔离的 `LOCALAPPDATA` / `APPDATA` / `TEMP` / `WEBVIEW2_USER_DATA_FOLDER` / `TOONFLOW_DATA_DIR` 启动；授权服务沿用既有 U5-L2 回环 `internal-test`（127.0.0.1:8092），设备槽位复用上一轮验收已激活的合成设备凭据（只读复制 `licenseCredentials.json`，未修改上一轮隔离目录）；未打开任何真实用户项目；未配置对话模型、未调用真实模型、未出网。状态从隔离的 `acc\serverdata\settings.json` 只读核对。

| 用例 | 结果 | 观察 |
| --- | --- | --- |
| D-01 全新空工程第一次登记本机视频 | **PASS** | 素材出现「旅行.mp4 视频」并自动选中；`assets\videos\旅行.mp4` 40976 字节；`project.json` 记录 `kind: video`、`origin: original`、sha256 与磁盘一致 |
| D-01 同名再次登记 | **PASS** | 生成「旅行-2.mp4」，原件未覆盖 |
| D-02 导览完成后重启 | **PASS** | 新端口重启后 home 导览不再自动出现（`completedRevision=1`） |
| D-02 首页文件夹记忆恢复 | **PASS** | 重启后首页直接是已选的 `dc-empty` |
| D-02 中途异常终止后恢复 | **PASS** | 在 workspace 导览 2/5「内容详情与下一步」强制结束进程，重启进入项目后从 **2/5** 继续（不是 1/5） |
| D-02 跳过后重启 | **PASS** | 跳过 workspace 导览后重启，home / workspace 都不再自动播放（`skippedRevision=1`，progress 清除） |
| D-02 手动重播 | **PASS** | 帮助 → 新手导览 → 「首次进入」：`manualReplays` 0→1，completed / skipped / autoShown 不变，不写 progress；完成后记录仍一致 |
| D-03 两条原因同时显示 | **PASS** | 未选文件夹且无模型时两条提示与两个入口同时可见；选中文件夹后只剩模型原因 |
| D-02 恢复目标不可见时的回退 | NOT TESTED（桌面） | 由 `m5DefectClosure.test.ts` 的 `decideAutoStart` fallback / not-ready 用例覆盖 |
| D-04 / D-05 / D-07 桌面复测 | NOT TESTED（桌面） | 本轮桌面未配置对话模型（D-01/D-02 不需要模型）；由自动化测试覆盖判定逻辑，列入第二轮验收 |

---

## 10. 已知限制

1. 导览状态与首页文件夹记忆是**设备级**（同一台设备 / 同一个数据目录），不支持跨设备同步，也不代表账号级状态。
2. 设备级状态通过既有设置自动保存落盘（本地回环 HTTP）；进程在写入后的极短时间内被强杀，可能丢掉最后一次写入。真实桌面验证中，进入步骤后等待界面稳定再结束进程，状态已落盘。
3. 公开网页端（`publicWeb`）不启用设备级存储，仍用原 localStorage 行为（不把界面状态写进账号设置）。
4. `pendingDelivery` 暂缓导览只在首页需求处于 `queued` / `submitting` 时生效；需求送达后 workspace 导览仍会按其既有规则自动开始（可能收起刚打开的 AI 创作面板），这是 M5 既有导览行为，本轮不重做。
5. 旧计划卡的刷新依赖新计划卡读到 `supersedes`；如果新计划卡尚未渲染（例如用户立刻切走），旧卡会在下次读取 / 重新进入会话时纠正。
6. 其余沿用 M5 第 7 节与第 10.7 节（不覆盖 V1 画布节点编辑、D6 项目卡片进度为 P2、恢复不主动导航等）。

---

## 11. 尚未关闭的问题

1. **M5 尚未正式接受**：本轮只是缺陷修复，需第二轮真实桌面验收后再由负责人决定。
2. D-04 / D-05 / D-07 的**真实桌面**复测未在本轮完成（需配置合成对话模型），列入第二轮清单。
3. D-02 的“恢复目标不可见 → 安全回退到起始步骤”只在自动化测试覆盖，未在真实桌面构造。
4. D-06（导览中页面内关闭按钮被锁拦截，P3）仍未处理。
5. 第一轮验收中 NOT TESTED 的 3.x / 4.6 / 4.10 / 4.11 / 6.x / 7.x / 8.1–8.3 / 9.4 / 9.5 / 9.7 / 10.12 / 10.13 仍未测。
6. `verification/editingC3.test.ts` 的 C3 进度轮询用例在负载下偶发失败（既有时间敏感用例），未在本轮修改。

---

## 12. 第二轮真实桌面验收建议

1. 环境：按本轮方式重建 dev 构建（或用负责人批准的安装包），使用**全新隔离数据目录**；授权仍用既有回环 `internal-test` 服务与合成账号。注意该合成账号最多 2 台设备，若槽位已满需先在已激活设备退出或由管理员释放。
2. 必测（本轮修复项）：
   - 1.5 首页文件夹记忆：选文件夹 → 结束进程 → 重启 → 应恢复。
   - 4.2 全新空工程第一次登记本机视频（不需要手工建 `assets\videos`）；4.3 / 4.4 / 4.5 同名与扩展名；4.6 并发（可在同一对话框连点两次，或两台窗口）。
   - 10.5 完成后重启不再自动播放；10.6 跳过后重启不再自动播放；10.7 第 2 步异常结束进程后重启应从第 2 步恢复；10.8–10.11 正常关窗恢复 / 目标不存在回退 / 路由未就绪暂缓 / 恢复后完成。
   - 9.5 / 9.7 手动重播入口（画布视图 → 帮助 → 新手导览）与手动重播不重置记录。
   - 2.4 同时缺文件夹与模型时两条原因都可见。
3. 需配置合成对话模型（`verification/syntheticAgentServer.ts`，127.0.0.1:18449，`demo-openai-completions`）后复测：
   - 1.4 / D-07：首页提交需求 → 进入工作区后 AI 创作面板应自动展开并提交该需求（不再需要重新输入）。
   - 5.5 / D-04：重新提交新计划后，**同一会话内**旧计划卡应立刻显示「已取消 / 已被后来提交的新计划替代并取消」，按钮不可点。
   - 8.6 / D-05：慢回复（8 秒）时点「返回首页」→「停止生成并离开」，请记录**确认按钮点击时刻**；期望会话只留 `stopReason: aborted` 的空助手记录，不出现模型正文。
4. 补测第一轮 NOT TESTED 项（尤其 6.x / 7.x 需要可用的剪辑计划与渲染夹具）。

---

## 13. 证据清单

目录：`verification/evidence/v2-m5-defect-closure-20261223/`（`evideoVerify seal` 封存，`verify-manifest` 校验）

| 路径 | 内容 |
| --- | --- |
| `README.md` | 本轮证据说明与结论 |
| `data/environment.json` | 环境、隔离目录、构建、端口、凭据复用说明 |
| `data/git-baseline-before.json`、`logs/git-status-after.txt` | 基线 / 收尾工作区 |
| `data/dev-build-summary.json` | 两次 dev 构建退出码、被立即停止的自动窗口、仓库 dev 数据未变 |
| `data/desktop-observations.json` | D-01 / D-02 / D-03 的真实桌面逐项观察（含未测项） |
| `data/device-store-snapshots.json` | `settings.stores` 里导览状态与文件夹记忆在各步骤的取值 |
| `data/test-summary.json` | 自动化测试、类型检查、Web 构建、D-05 探针汇总 |
| `logs/test-*.log` | 12 个测试文件的逐项输出（含 `editingC3` 重跑） |
| `logs/typecheck-*.log` | server / web / desktop / i18n 类型检查输出 |
| `logs/web-build-smoke.log` | 隔离临时输出的 Web 生产构建输出 |
| `logs/d05-stop-endpoint.json.txt`、`logs/d05-client-abort.json.txt` | D-05 两种停止路径的探针输出 |
| `logs/01-dev-build.*`、`logs/head-after.txt`、`logs/branch-after.txt` | 构建输出与收尾 git 信息 |
| `harness/*.ps1`、`harness/d05StopProbe.ts` | 本轮使用的构建、启动、合成夹具与只读探针脚本 |

脱敏：未写入任何账号口令、API Key、Token 或 DPAPI 密文；合成夹具与授权账号均为本机回环占位。

```text
EVIDEO_V2_PRODUCT_MATURITY_M5_DEFECT_CLOSURE_COMPLETE_PENDING_REAL_DESKTOP_RETEST
```
