# eVideo 模型配置中心基础能力完善及 Kling 多模型适配实施报告

任务编号：`MFC-AUDIT-01` 后续实施

完成日期：2026-12-09（Asia/Shanghai）

最终状态：`MODEL_CATALOG_FOUNDATION_IMPLEMENTED_PENDING_OWNER_ACCEPTANCE`

本报告记录基于 `docs/modelCatalogCapabilityGapAudit.md` 的现有架构修复、Kling 多模型静态目录与适配器补齐、UI 增量改造及隔离自动化验证结果。

本轮未调用真实 Kling API，未生成真实图片或视频，未创建付费任务，未读取真实用户数据库、API Key 或 DPAPI 明文。

## 1. 工作区与修改保护

### 1.1 任务开始时基线

- 分支：`codex/eVideo-V0.1.0.0`
- HEAD：`8ccaf94c92a19f1fd054f65074c3a1caedc9f9fc`
- 已修改未暂存：23 个
- 未跟踪：30 个
- 暂存区：空
- 审计报告：`docs/modelCatalogCapabilityGapAudit.md` 已存在
- 实施报告：`docs/modelCatalogFoundationCompletionReport.md` 不存在

### 1.2 保护措施

- 未执行 `git reset`、`git checkout`、清理未提交文件或分支切换。
- 未修改真实数据库、DPAPI 凭据、安装程序或系统 ACL。
- 未删除用户已有文件。
- 浏览器验收产生的 `.playwright-cli` 临时目录已在确认位于工作区后移出工作树。
- Vite 开发服务自动改写的 `toonflow/apps/web/src/types/components.d.ts` 已恢复到任务开始时内容。
- UI 验收使用的本机 server 数据目录位于系统临时目录，不是产品真实数据目录。

### 1.3 本轮实际源码修改

本轮修改或新增：

```text
docs/modelCatalogFoundationCompletionReport.md
toonflow/packages/modelCatalog/klingCatalog.ts
toonflow/packages/modelCatalog/protocolRegistryA1.ts
toonflow/packages/modelCatalog/catalogV2.ts
toonflow/packages/modelCatalog/catalogOperations.ts
toonflow/packages/modelCatalog/media.ts
toonflow/apps/desktop/src/modelCatalogLoopback.ts
toonflow/apps/desktop/src/modelCatalogBridge.ts
toonflow/apps/server/src/utils/media/localProviders.ts
toonflow/apps/server/src/utils/media/generation.ts
toonflow/apps/server/src/utils/media/tasks.ts
toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPreview.ts
toonflow/apps/web/src/components/settings/panels/modelCatalog/providerDrawer.vue
toonflow/apps/web/src/components/settings/panels/modelCatalog/modelEditorDrawer.vue
toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue
toonflow/apps/web/src/components/settings/panels/modelCatalog/klingTestPanel.vue
```

未修改测试文件。根据 `toonflow/AGENTS.md`，自动化验证通过已有测试和隔离运行时脚本执行，没有新增测试模块。

## 2. OpenAI Compatible 修复结果

### 2.1 V1 / V2 发现结构错位

已修复原生非 Kling 模型发现结果的结构错位。

修复前：

- `simulatedModels()` 返回 v1 `CatalogModel`；
- 字段是 `name`、字符串能力数组；
- 缺少 `remoteModelId`、`displayName`、对象能力数组；
- 保存时触发 `Model shape is invalid.`。

修复后：

- `modelCatalogLoopback.ts` 在发现边界将 v1 模型转换为 v2 `ModelEditorInput`；
- `remoteModelId` 使用原始发现 ID；
- `id` 使用稳定的本地模型 ID；
- 能力转换为对象数组；
- Profile 通过现有 `profileForCapability()` 生成；
- `contextWindow`、`maxOutput`、`reasoning` 映射到新模型 `limits`。

### 2.2 运行时 Schema 校验

新增 `validateModelEditorInputs()`：

- 校验 `id`、`remoteModelId`、`displayName`、`enabled`；
- 校验能力数组非空、无重复、属于当前 Protocol；
- 校验 Profile 存在且版本不超过静态 Registry；
- Renderer 在 Bridge 返回后再次校验发现结果；
- 保存阶段仍执行完整 `validateCatalogV2()`。

没有通过放宽 v2 Schema 处理该问题。

### 2.3 发现与保存解耦

连接编辑器的发现结果现在以可选行展示：

- 默认勾选；
- 用户可取消选择；
- 只把所选模型合并进连接保存；
- 不选择模型时仍可保存连接；
- 连接保存后仍可从连接行单独添加模型；
- 发现失败不会删除或回滚已填写的连接信息。

### 2.4 Synthetic / Builtin / Real 区分

`CatalogInspectResult` 增加来源：

- `synthetic`：本机回环模拟；
- `builtin`：Kling 内置官方目录；
- `real`：真实网络探测。

当前行为：

- OpenAI、Responses、Anthropic 测试/发现：`synthetic`；
- Kling 模型发现：`builtin`；
- Kling 连接测试：`real`，但仍未在本次验收中调用真实 API。

UI 会显示“本机模拟发现”“内置目录读取”和“模拟通过”，不会把 Mock 成功显示为真实连接成功。

### 2.5 Bridge 超时修复

Bridge 请求超时改为：

- 普通 read/save：12 秒；
- test：至少 12 秒，并按 Connection `timeout` 增加 5 秒余量，最大 10 分钟；
- 取消仍会发送 `cancel` 并中止宿主操作。

## 3. Kling 官方模型目录

### 3.1 官方来源

本轮通过 Playwright 读取了用户指定的 Kling 官方 API 文档，并补充读取：

- `https://kling.ai/document-api/api/image/4-0/image-generation`
- `https://kling.ai/document-api/api/image/3-0-omni/image-generation`
- `https://kling.ai/document-api/api/image/3-0-omni/image-omni`
- `https://kling.ai/document-api/api/image/o1/image-generation`
- `https://kling.ai/document-api/api/usage-guide/kling-4-0`
- `https://kling.ai/document-api/api/video/4-0/video-omni`
- `https://kling.ai/document-api/api/video/4-0-flash/text-to-video`
- `https://kling.ai/document-api/api/video/4-0-flash/image-to-video`
- `https://kling.ai/document-api/api/video/4-0-flash/video-omni`
- `https://kling.ai/document-api/api/video/3-0-omni/text-to-video`
- `https://kling.ai/document-api/api/video/3-0-omni/image-to-video`
- `https://kling.ai/document-api/api/video/3-0-omni/video-omni`
- `https://kling.ai/document-api/api/video/o1/video-omni`
- `https://kling.ai/document-api/guides/capability-map/image`
- `https://kling.ai/document-api/guides/capability-map/video`

### 3.2 内置模型

新增 `packages/modelCatalog/klingCatalog.ts`，当前包含 9 个已实现可添加模型：

| 能力 | 显示名 | 官方 Model ID | Profile | 任务入口 |
| --- | --- | --- | --- | --- |
| Image | Kling Image 4.0 | `kling-4.0` | `klingImage4` | `/image-generation/kling-4.0` |
| Image | Kling Image 3.0 | `kling-v3` | `klingImage3` | `/image-generation/kling-3.0` |
| Image | Kling Image 3.0 Omni | `kling-v3-omni` | `klingImage3Omni` | `/image-generation/kling-3.0-omni` |
| Image | Kling Image O1 | `kling-image-o1` | `klingImageO1` | `/image-generation/kling-image-o1` |
| Video | Kling 4.0 Video | `kling-4.0` | `klingVideo4` | `/text-to-video/kling-4.0`、`/image-to-video/kling-4.0`、`/omni-video/kling-4.0` |
| Video | Kling 4.0 Flash Video | `kling-4.0-flash` | `klingVideo4Flash` | `/text-to-video/kling-4.0-flash`、`/image-to-video/kling-4.0-flash`、`/omni-video/kling-4.0-flash` |
| Video | Kling 3.0 Video | `kling-v3` | `klingVideo3` | `/text-to-video/kling-3.0`、`/image-to-video/kling-3.0` |
| Video | Kling 3.0 Omni Video | `kling-v3-omni` | `klingVideo3Omni` | `/omni-video/kling-3.0-omni` |
| Video | Kling Video O1 | `kling-video-o1` | `klingVideoO1` | `/omni-video/kling-o1` |

所有模型状态均为 `ready`，只有 `ready` 模型可通过内置目录添加到连接。

### 3.3 同一官方 ID、不同能力

官方模型中：

- `kling-4.0` 同时用于 Image 4.0 和 Video 4.0；
- `kling-v3` 同时用于 Image 3.0 和 Video 3.0；
- `kling-v3-omni` 同时用于 Image 3.0 Omni 和 Video 3.0 Omni。

原 v2 校验要求同一 Connection 内 `remoteModelId` 全局唯一，会阻止这些跨能力组合。

本轮将规则局部调整为：

- 同一 Connection 内，`remoteModelId + capabilityId` 不得重复；
- 同一 `remoteModelId` 可用于不同能力；
- 同一 `remoteModelId` 的同一能力仍被拒绝。

该调整不修改 SQLite Schema，不需要数据迁移。

## 4. Kling Adapter 适配结果

### 4.1 Protocol Registry

`kling-video` Protocol 从 Video-only 扩展为：

- Capability：`image`、`video`
- Adapter：`klingImage`、`klingVideo`、兼容旧 `klingVideoOmni`
- 现有 Connection ID、Endpoint、API Key 和 DPAPI 索引保持复用

### 4.2 Image Adapter

新增共享 `klingImage` Adapter，覆盖 4 个 Image Profile：

- 统一使用新版 `contents + settings + options` 请求结构；
- 统一复用 `/tasks` 异步查询；
- 支持多图输出；
- 按模型校验参考图数量、图像分辨率、比例、单图/系列数量和提示词长度；
- Image 4.0 支持 `2k`、`4k`、`8k` 和 series；
- Image 3.0 支持 `1k`、`2k`，最多 1 张普通参考图；
- Image 3.0 Omni 支持系列和 `auto` 数量；
- Image O1 仅支持单图模式；
- 参考图 Base64 限制按模型分别使用 30 MB 或 10 MB。

没有为每个 Image 模型重复实现完整 Adapter。

### 4.3 Video Adapter

新增共享 `klingVideo` Profile 分发，按模型配置选择入口：

- Text-to-Video；
- Image-to-Video；
- Omni Video。

当前校验覆盖：

- 模型允许的时长枚举；
- 分辨率；
- 画面比例；
- 音频模式；
- 动态范围；
- multi-shot 支持；
- 提示词长度；
- 异步任务创建和查询。

旧 `klingVideoOmni` 与旧模型 ID `kling-video-omni-4.0` 保留兼容路径，现有 Kling Video 任务恢复语义未被删除。

### 4.4 媒体投影和下载

- `media.ts` 增加每个 Kling Image/Video Profile 的媒体模型投影；
- `localProviders.ts` 支持 Image 和 Video 的 `generateImage` / `generateVideo`；
- `tasks.ts` 的 execution snapshot Profile 枚举扩展；
- Kling 下载 `Accept` 从 `video/*` 扩展为 `image/*,video/*,...`；
- 结果 URL、HTTPS、许可域名和大小校验继续复用现有安全逻辑。

## 5. UI 调整结果

没有新增独立模型管理页面，复用现有设置页面和抽屉。

### 5.1 连接发现

- 发现模型以可选行展示；
- 明确显示 Synthetic / Builtin 来源；
- 只有勾选模型随连接保存；
- 允许只保存连接，稍后通过连接行单独添加模型。

### 5.2 Kling 添加模型

现有 Kling 连接行增加“添加模型”入口。

模型编辑器内增加：

- Image / Video 能力切换；
- Kling 内置官方模型选择；
- 官方 Model ID；
- 可用状态；
- 已添加模型自动排除；
- 新增后直接进入现有模型目录。

同一 Kling Connection 可反复添加不同模型。

### 5.3 模型目录

- Model 表格 row key 改为 `connectionId + model.id`，避免不同连接使用相同本地 ID 时表格行冲突；
- 现有编辑、启停、归档、搜索、能力筛选和连接筛选保留。

### 5.4 Kling 测试页

- 标题从固定 “Kling Video Omni 4.0” 改为通用 Kling Video；
- 新 Video Profile 可进入现有任务测试页；
- 分辨率、时长、比例、动态范围和声音选项根据所选模型约束动态生成；
- 未支持的参数不会继续显示为可选。

### 5.5 默认模型

默认模型页面和持久化逻辑保持现有设计。本轮没有扩大默认模型运行态消费范围。

## 6. 自动化验证结果

### 6.1 现有测试

使用锁定 Bun 1.4.3：

```text
tests/modelCatalogA1/modelCatalogA1.test.ts
19 pass / 0 fail / 99 expect() calls

tests/modelCatalogV2/modelCatalogV2.test.ts
10 pass / 0 fail / 52 expect() calls
```

覆盖现有迁移、SQLite、revision、默认项、归档、DPAPI 边界模型、Synthetic Adapter 和 Kling Video 基础解析。

### 6.2 基础能力合成验收

隔离临时 SQLite 验证通过：

- OpenAI 发现结果通过运行时 Schema；
- OpenAI 发现模型保存成功；
- 手工 Chat 模型加入同一连接；
- 同一 OpenAI Connection 保存两个 Chat 模型；
- Kling Image 4.0、Image 3.0、Video 4.0、Video 3.0 同时保存；
- `kling-4.0`、`kling-v3` 在不同能力下共存；
- Image 和 Video 解析到不同 Adapter；
- Image/Video 默认项保存；
- 模型归档；
- SQLite 关闭后重新打开仍可读取；
- 空 `remoteModelId` 被 Schema 拒绝。

结果：`FOUNDATION_SYNTHETIC_CHECKS=PASS`

### 6.3 全部 Kling 模型矩阵

9 个内置 Kling 模型全部：

- 可通过 `klingCatalogModelInput()` 生成配置；
- 可保存到同一 Connection；
- 可解析到对应 Adapter Profile。

结果：

```text
KLING_CATALOG_ADAPTER_MATRIX=PASS models=9
```

### 6.4 Kling Mock 请求验证

使用本地拦截的 `fetch` Mock，无外网请求：

- Image 4.0 请求 `/image-generation/kling-4.0`；
- 请求结构为 `contents + settings + options`；
- Image 多结果返回可生成多个 `MediaAsset`；
- Video 4.0 文本输入选择 `/text-to-video/kling-4.0`；
- 9 个 ready 模型的 Image/Video 请求路径均与静态定义一致。

结果：

```text
KLING_MOCK_ADAPTER_CHECKS=PASS
KLING_ALL_READY_MODEL_REQUEST_PATHS=PASS
```

### 6.5 DPAPI 合成往返

未读取真实 Key，使用随机合成字符串调用 Windows 当前用户 DPAPI：

- protect 后密文不含明文；
- canOpen 成功；
- unprotect 与输入一致。

结果：`DPAPI_SYNTHETIC_ROUNDTRIP=PASS`

### 6.6 UI 操作流程

使用本机回环 Vite + 临时数据目录 + Playwright 完成：

- 打开设置 → 模型；
- 新建 OpenAI 连接；
- “发现模型”显示“本机模拟发现”；
- 保存连接后模型进入目录；
- 新建 Kling 连接；
- “发现模型”显示“内置目录读取到 9 个模型”；
- 同一 Kling Connection 保存 9 个 Image/Video 模型；
- 连接行显示 9 个模型；
- Kling 连接行存在“添加模型”；
- 模型编辑器显示 Image / Video 切换和内置模型选择器；
- 默认模型页面正常读取现有模型；
- 720×900 窄视口和 1280×900 桌面视口未发现文字或控件互相遮挡；
- 模型编辑器在窄视口使用全宽侧栏，内容可滚动。

未启动真实桌面 WPF/Bun 安装包，真实 Desktop Bridge + SQLite + DPAPI 的完整安装态人工流程仍待验收。

## 7. 类型检查与构建

均使用仓库锁定版本 `bun@1.4.3`：

| 检查 | 结果 |
| --- | --- |
| `apps/web` `vue-tsc` | PASS |
| `apps/server` `tsc` | PASS |
| `apps/desktop` typecheck | PASS |
| `apps/web` production build | PASS |
| `apps/server` build | PASS |

Web 构建保留了既有 Vite 配置扩展名/ESM 警告和 chunk 体积警告，不影响本轮构建成功。

## 8. 未完成事项

- 未调用真实 Kling API，真实供应商响应、计费、并发和结果下载未验证。
- 未启动真实安装版 Desktop 应用执行人工 UI 流程。
- 未读取真实用户 `modelCatalog.sqlite`，未验证真实历史配置分布。
- 未执行安装、升级、卸载或干净机验收。
- 默认模型运行态消费按任务要求未扩展。
- 硬删除仍保持现有归档策略；本轮未引入破坏历史引用的物理删除。
- Kling Image 专用测试面板未新增；本轮完成的是模型目录、Adapter 和现有任务链路接入。

## 9. 风险及限制

### 9.1 官方 API 演进

内置目录和请求结构依据 2026-12-09 读取到的 Kling 官方文档。供应商后续修改模型 ID、路径、参数或输出结构时，需要更新静态目录和相应校验。

### 9.2 区域 Endpoint

当前产品 Kling Connection 仍固定北京 Endpoint；官方文档示例使用新加坡 Endpoint。本轮复用的是同 Host 相对路径和现有固定域名策略，没有扩大 Endpoint 白名单。

### 9.3 真实任务

异步任务状态机、UNKNOWN 恢复和下载安全逻辑沿用现有实现。真实 Image 任务未产生，因此无法证明真实 Kling Image 返回文件、MIME、多图顺序和错误码完全符合文档。

### 9.4 同一远端 ID 跨能力

`remoteModelId + capabilityId` 唯一性规则已通过合成验证。真实历史数据若存在同 Connection、同 Remote ID、重叠能力的历史模型，读取时仍会失败关闭；不会静默删除或改写。

### 9.5 测试代码策略

由于仓库规则禁止本轮新增测试模块，新增能力主要通过已有测试、隔离运行时脚本和浏览器 UI 流程验证。后续仍应由软测人员补充持久化正式测试。

## 10. 最终状态

`MODEL_CATALOG_FOUNDATION_IMPLEMENTED_PENDING_OWNER_ACCEPTANCE`

本轮实施到此停止。等待负责人独立审阅和人工验收，不自行进入真实 Kling 生成、计费测试或额外架构扩展。

## 11. 2026-12-09 自定义数据目录 ACL 修复与重新打包

人工验收在 `TOONFLOW_DATA_DIR` 自定义目录模式下出现：

```text
模型配置目录安全检查失败，模型配置中心暂不可用。
```

根因为 `modelCatalogAcl.cs` 的自定义目录检查沿祖先链一直扫描到盘符根目录。当前 Windows 环境中 `C:\` 存在 `Authenticated Users: Modify` 与 `Users: FullControl`，导致所有普通本地自定义路径在创建 `localModelCatalog` 前以 `CATALOG_CUSTOM_PARENT_UNSAFE` 失败关闭。

最小修复：

- 保留自定义根目录、盘符根以下祖先、Owner、DACL、ReparsePoint 和目录专用性检查。
- 将盘符根目录识别为操作系统信任边界，不再把盘符根的系统级创建/修改 ACE 当成应用自定义路径失败。

验证：

- 正常隔离目录：`localModelCatalog` 创建成功。
- 模型目录 DACL：受保护，仅当前用户、SYSTEM、Administrators 拥有 FullControl。
- 负向测试：合成父目录显式授予 `Authenticated Users: Modify` 时仍返回 `CATALOG_CUSTOM_PARENT_UNSAFE`，且不创建模型目录。
- Web、Server、Desktop 类型检查通过。
- 模型目录测试：29 pass / 0 fail / 151 expect。

新安装包：

```text
toonflow\build\desktop\artifacts\eVideo-0.1.2-Offline-Setup.exe
```

- 大小：445,480,700 bytes
- SHA256：`D9E395B2B7390743314EB7F861DBFC83C3D829AE9981DCE0619FF08B38EAAE63`
- 构建 hash：`v9f9skutew7c`
- 签名状态：`NotSigned`

当前状态：

`MODEL_CATALOG_ACL_FIX_PACKAGED_PENDING_MANUAL_VALIDATION`
