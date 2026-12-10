# eVideo 模型配置中心现有能力盘点与功能缺口审计

任务编号：`MFC-AUDIT-01`

审计日期：2026-12-09（Asia/Shanghai）

审计状态：`MODEL_CATALOG_CAPABILITY_GAP_AUDIT_PENDING_OWNER_REVIEW`

分支：`codex/eVideo-V0.1.0.0`

审计基线 HEAD：`8ccaf94c92a19f1fd054f65074c3a1caedc9f9fc`

本文是只读审计报告。本轮没有修改应用源码、测试代码、数据库、安装程序或系统配置，没有读取真实用户模型数据库、真实 API Key、DPAPI 明文或用户素材，没有访问真实供应商 API，没有创建真实付费任务。

## 1. 审计范围及环境

### 1.1 范围

本轮审计以 `toonflow/` 为产品实现入口，覆盖：

- 静态 Protocol Registry；
- Connection、Model、Capability、Default Model 类型和业务校验；
- SQLite 持久化、Schema 版本、迁移和 Store；
- Desktop Bridge、preload、主机回环校验；
- Renderer 设置页面和组件；
- 模型发现、保存、编辑、归档、启停、默认模型调用链；
- Kling Video 和 Kling Image 4.0 适配差距；
- 现有合成测试和可安全执行的本地验证。

根目录旧 Alpha 文件不属于本版构建，未作为实现依据，也未修改。

### 1.2 环境

| 项目 | 值 |
| --- | --- |
| 操作系统 | Microsoft Windows 11 专业版，Build 26200，x64 |
| 主机类型 | Windows 开发机，不是干净机 |
| 工作目录 | `E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product` |
| PowerShell | 7.7.0 |
| 仓库锁定包管理版本 | `bun@1.4.3` |
| 实际验证用 Bun | `D:\DevHome\.bun\install\cache\@oven\bun-windows-x64@1.4.3@@@1\bin\bun.exe` |
| 实际验证用 Bun SHA-256 | `095DB4ABAE203D42F29FDEC26DA4A882FCDE6333CDD84E40C0C7828C0CF543F6` |

### 1.3 证据口径

- `FACT`：当前源码、类型、SQL、测试代码或只读 Git 元数据直接证明。
- `CURRENTLY_VERIFIED`：本轮有实际源码或本地合成验证证据。
- `INFERENCE`：由事实推导，但没有真实桌面或供应商运行证据。
- `RECOMMENDATION`：最小修复建议，不代表已获准实施。
- `NOT_VERIFIED`：受本轮限制未验证，不能推断为 PASS。

### 1.4 网络与数据边界

本轮未访问外网。用户给出的 Kling Image 4.0 官方文档链接因此没有在线读取，Kling Image 4.0 的精确请求字段、响应字段、授权头和限制只能在后续获准联网或由负责人提供离线原文后复核，当前标记 `NOT_VERIFIED`。

## 2. 当前 Git 状态和未提交修改保护记录

### 2.1 审计开始时状态

`FACT`：审计开始时：

- 分支：`codex/eVideo-V0.1.0.0`；
- HEAD：`8ccaf94c92a19f1fd054f65074c3a1caedc9f9fc`；
- 暂存区：空；
- 已修改但未暂存文件：23 个；
- 未跟踪文件：30 个；
- 合计既有变更：53 个。

目标文档 `docs/modelCatalogCapabilityGapAudit.md` 在开始时不存在。

### 2.2 既有工作树保护摘要

对上述 53 个既有修改/未跟踪文件，按路径排序读取文件内容 SHA-256，再将“路径 + 文件摘要”拼接计算聚合 SHA-256：

`6E700A78AD0CE9174BD9D114E4E95B51A30700BC554959F78B12CBD90A27A343`

该摘要排除了本轮目标文档。交付前复核时，既有 53 个文件的聚合摘要必须保持一致。

### 2.3 本轮唯一允许新增内容

- `docs/modelCatalogCapabilityGapAudit.md`

未执行：

- `git reset`；
- `git checkout`；
- 清理未提交文件；
- 切换分支；
- 修改数据库；
- 执行迁移；
- 修改安装程序；
- 修改 ACL；
- 新增测试文件。

## 3. 当前模型配置中心架构图

```text
Renderer（设置 → 模型）
  catalogPanel.vue
    ├─ 模型连接页
    ├─ 模型目录页
    └─ 默认模型页
        ├─ providerDrawer.vue
        └─ modelEditorDrawer.vue
            │
            ▼
  catalogPreview.ts
    ├─ 有 evideoModelCatalog：走 Desktop Bridge
    └─ 无 Bridge：浏览器内存预览
            │
            ▼
Desktop preload / Bridge
  modelCatalogBridge.ts
    ├─ token + origin + top-window + 非 remote/host 校验
    ├─ save/read
    └─ discover/test
         ├─ Kling：固定 Video 模型发现；连接测试走真实 Kling 探测
         └─ 其他：本机 synthetic loopback
            │
            ▼
Desktop Store
  modelCatalogStore.ts
    ├─ DPAPI 凭据保护
    ├─ revision / writeEpoch
    ├─ applyCatalogChange
    └─ SQLite 单行快照
            │
            ├─ catalogOperations.ts
            │   ├─ Connection / Model 写入
            │   ├─ 默认项清理确认
            │   └─ 归档
            │
            ├─ catalogV2.ts
            │   ├─ 运行时结构校验
            │   ├─ 默认资格
            │   ├─ Adapter 解析
            │   └─ 执行快照
            │
            └─ protocolRegistryA1.ts
                ├─ Protocol Descriptor
                ├─ Capability 列表
                ├─ Adapter Registration
                └─ Endpoint canonicalization

运行态媒体链路
  server/localProviders.ts
    ├─ read host snapshot
    ├─ projectLocalMediaV2
    ├─ createExecutionSnapshot
    └─ 目前只执行 Kling Video Omni

运行态文本链路
  server/utils/ai
    └─ 仍读取旧 settings.customProviders，并由 Windows 内测网关阻断真实文本执行
```

## 4. 现有架构和能力盘点

| 能力 | 类型定义 | 后端逻辑 | Renderer 调用 | 运行态验证 | 结论 |
| --- | --- | --- | --- | --- | --- |
| 静态 Protocol Registry | 有 | 有 | 有 | 合成测试通过 | 已实现，但 Kling 能力范围过窄 |
| Connection 独立实体 | 有 | 有 | 有 | v2 合成测试通过 | 已实现 |
| Model 独立实体 | 有 | 有 | 有 | v2 合成测试通过 | 已实现 |
| Connection 1:N Model | 有 | 有 | 有 | 合成验证通过 | 已实现 |
| Capability 分类 | 有 | 有 | 有 | 部分 | 有 Chat、Vision、Image、Video、Transcription |
| Capability Profile / Settings | 有 | 有 | 部分 | 部分 | 只覆盖 Loopback 和 Kling Video |
| 默认模型 | 有 | 有 | 有 | 仅合成保存验证 | 配置面存在，业务消费未接通 |
| SQLite v2 | 有 | 有 | 经 Bridge | 文件型合成测试通过 | 已实现 |
| Schema 版本和迁移 | 有 | 有 | 不直接暴露 | 合成迁移测试通过 | 已实现 |
| Desktop Store | 有 | 有 | 有 | 合成测试通过 | 已实现 |
| Desktop Bridge | 有 | 有 | 有 | 源码审计 | 已实现，存在超时和错误映射问题 |
| 模型发现 | 有 | 有 | 有 | 合成发现通过 | 原生非 Kling 返回旧结构，存在 P1 Bug |
| 模型保存/重载 | 有 | 有 | 有 | v2 合成测试通过 | 手工标准结构可保存；真实桌面未验证 |
| 连接编辑 | 有 | 有 | 有 | 源码审计 | 已实现 |
| 连接启停 | 有 | 有 | 否 | 无 UI 调用 | P3 |
| 模型编辑 | 有 | 有 | 有 | 源码审计 | 已实现 |
| 模型启停 | 有 | 有 | 有 | 源码审计 | 已实现 |
| 模型删除 | 归档模型有 | 有 | 有归档入口 | 合成归档测试通过 | 无硬删除；归档恢复入口缺失 |
| Kling Video 执行 | 有 | 有 | 有专用测试页 | 源码审计，未调真实 Kling | 保留既有能力 |
| Kling Image 4.0 | 无 | 无 | 无 | 未验证官方 API | P4 |

## 5. Protocol / Connection / Model / Capability 现状

### 5.1 Protocol Registry

`FACT`：当前协议 ID 为：

- `openai-completions`
- `openai-responses`
- `anthropic-messages`
- `kling-video`

证据：`toonflow/packages/modelCatalog/protocolRegistryA1.ts:4-10`。

当前 Protocol Descriptor 包含显示名、family、路由、凭据要求、测试策略、允许的连接配置字段、能力列表和 Adapter 列表。证据：同文件 `28-38`、`56-101`。

当前 Adapter Registration 是静态源码注册，不是动态插件。证据：同文件 `103-215`。

### 5.2 Connection

`FACT`：v2 Connection 是独立实体，包含：

- `id`
- `name`
- `protocolId`
- `endpoint`
- `enabled`
- `config`
- `createdAt`
- `updatedAt`
- `archivedAt`

证据：`toonflow/packages/modelCatalog/catalogV2.ts:34-44`。

Connection 与凭据的关系是：

- 凭据密文按 Connection ID 存入 SQLite `keys` JSON；
- 不进入 Connection config；
- 读取时通过 DPAPI 的 `canOpen` 产生 `stored` 或 `unavailable` 状态。

证据：

- `toonflow/apps/desktop/src/modelCatalogStore.ts:140-147`；
- 同文件 `150-177`；
- `toonflow/apps/desktop/src/modelCredential.ts`。

### 5.3 Model

`FACT`：v2 Model 是独立实体，包含：

- `id`
- `connectionId`
- `remoteModelId`
- `displayName`
- `enabled`
- `capabilities`
- `limits`
- `legacy`
- `createdAt`
- `updatedAt`
- `archivedAt`

证据：`toonflow/packages/modelCatalog/catalogV2.ts:61-76`。

同一 Connection 内：

- 本地 `Model.id` 唯一；
- `remoteModelId` 唯一；
- 不同 Connection 可以使用同一个远端模型 ID；
- 每连接最多 64 个模型。

证据：`toonflow/packages/modelCatalog/catalogV2.ts:448-463`。

### 5.4 一个 Connection 关联多个 Model

`FACT`：数据结构是一对多，不是一对一：

- `ModelCatalogV2.connections: Connection[]`；
- `ModelCatalogV2.models: Model[]`；
- Model 通过 `connectionId` 关联 Connection。

证据：`toonflow/packages/modelCatalog/catalogV2.ts:83-87`。

本轮合成验证用同一个 OpenAI-compatible Connection 同时保存了：

- 两个 Chat/Vision 模型；
- 一个 Image 模型；
- 一个 Video 模型。

结果：`connections=1`，`models=4`，验证通过。

### 5.5 Capability

当前 Capability ID：

- `chat`
- `vision`
- `image`
- `video`
- `transcription`

证据：`toonflow/packages/modelCatalog/protocolRegistryA1.ts:1-2`。

Model Capability 可带：

- `profile`
- `settings.version`
- `settings.values`

证据：`toonflow/packages/modelCatalog/catalogV2.ts:46-53`。

当前静态 Profile 只有：

- `klingVideoOmni`
- `loopbackImage`
- `loopbackVideo`

证据：`toonflow/packages/modelCatalog/protocolRegistryA1.ts:19`。

### 5.6 Default Model

`FACT`：默认模型已持久化为五类引用：

```ts
defaults: Partial<Record<CapabilityId, {
  connectionId: string;
  modelId: string;
}>>
```

证据：`toonflow/packages/modelCatalog/catalogV2.ts:78-87`。

设置页已有五类默认模型下拉框，证据：`toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue:164-208`。

但全仓检索 `catalog.defaults` 只发现：

- 模型目录模块自身；
- 设置页和默认候选；
- 合成测试。

没有发现节点、任务提交或媒体运行态读取该默认项。当前默认模型是“已配置的数据和 UI”，不是“已接通的新任务默认解析”。

### 5.7 SQLite Schema 和版本管理

`FACT`：SQLite 使用单行快照：

```sql
CREATE TABLE catalog (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  revision INTEGER NOT NULL CHECK(revision >= 0),
  schemaVersion INTEGER NOT NULL CHECK(schemaVersion >= 2),
  writeEpoch INTEGER NOT NULL CHECK(writeEpoch >= 1),
  config TEXT NOT NULL,
  keys TEXT NOT NULL
);
```

证据：`toonflow/packages/modelCatalog/migrationA1.ts:326-337`。

当前目标版本为 `2`。读取高于当前版本的数据会失败关闭，不会降级或重置。证据：`toonflow/packages/modelCatalog/catalogV2.ts:19`、`toonflow/packages/modelCatalog/migrationA1.ts:410-436`。

迁移和写入使用事务；更新时比较 revision，并递增 writeEpoch。证据：`toonflow/packages/modelCatalog/migrationA1.ts:511-549`。

### 5.8 Desktop Store、Bridge、Renderer

- Store：`toonflow/apps/desktop/src/modelCatalogStore.ts`。
- Bridge：`toonflow/apps/desktop/src/modelCatalogBridge.ts`。
- preload：同文件 `20-60`。
- 主机注册和 token 校验：`toonflow/apps/desktop/src/index.ts:424-430`。
- Renderer 数据流：`toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPreview.ts`。
- 设置面板挂载：`toonflow/apps/web/src/components/settings/index.vue:113-119`。

## 6. OpenAI Compatible 能力审计

### 6.1 是否存在通用 OpenAI Chat API 兼容协议

`FACT`：存在 `openai-completions` 协议。

- 协议路由为 `/chat/completions`；
- Connection Endpoint 可配置；
- 只对明文 HTTP 做 loopback 限制；
- 没有把 Endpoint 固定为 `api.openai.com`。

证据：

- `toonflow/packages/modelCatalog/protocolRegistryA1.ts:56-67`；
- 同文件 `274-304`；
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/providerDrawer.vue:21-37`。

因此，从配置结构看，`openai-completions` 可以作为通用 OpenAI Chat API 兼容协议使用，没有被固定供应商绑死。

### 6.2 OpenAI、Responses、Anthropic 的实际适配

`FACT`：仓库已有三个文本 Adapter：

- `openAICompletionsApi`
- `openAIResponsesApi`
- `anthropicMessagesApi`

证据：`toonflow/apps/server/src/utils/ai/index.ts:1-3`、`81-85`。

但这些 Adapter 当前服务旧文本设置链，不消费本机 SQLite 模型目录。证据：

- `toonflow/apps/server/src/utils/ai/index.ts:43-56` 仍从 `getConfiguredProviders()` 列模型；
- `toonflow/apps/server/src/utils/ai/provider.ts:35-48` 的旧 Provider 配置直接包含 `apiKey`；
- Windows 内测网关在 `toonflow/apps/desktop/src/connection.ts:113-125` 返回空文本模型列表并阻断 `/api/ai`。

### 6.3 API Key、Endpoint、Model ID

| 审计项 | 结论 | 证据 |
| --- | --- | --- |
| Endpoint 是否可配置 | OpenAI/Responses/Anthropic 可配置；Kling 固定 | `providerDrawer.vue:21-37`；`protocolRegistryA1.ts:287-291` |
| API Key 是否关联 Connection | 是，按 `connection.id` 存入独立 `keys` JSON | `modelCatalogStore.ts:140-177` |
| Model ID 是否可手填 | 是，本地 ID 和远端 ID 分开 | `modelEditorDrawer.vue:21-25` |
| 一个 Connection 多模型 | 是 | `catalogV2.ts:83-87`、`448-463` |
| 保存后重载 | 合成测试通过 | `modelCatalogV2.test.ts:102-198` |

### 6.4 保存失败的真实原因

`FACT`：本轮已复现从“发现模型”到保存失败的完整错位链路。

原生桌面非 Kling 发现结果实际是旧 `CatalogModel`：

```json
{
  "id": "demo-openai-completions",
  "name": "模拟 Chat Completions",
  "enabled": true,
  "capabilities": ["chat", "vision"],
  "contextWindow": 32768,
  "maxOutput": 4096
}
```

该结果缺少：

- `remoteModelId`
- `displayName`
- 对象数组形式的 `capabilities: [{ id: ... }]`

把它交给 v2 保存后，合成复现得到：

```text
CatalogV2Error:INVALID_CATALOG:Model shape is invalid.
```

根因不是“OpenAI Compatible 不允许保存”，也不是“一个连接只能有一个模型”，而是发现结果仍未从 v1 结构转换为 v2 `ModelEditorInput`。

详细调用链见第 8 节。

### 6.5 连接测试是真实实现还是 Mock

| 协议 | 当前测试行为 | 结论 |
| --- | --- | --- |
| OpenAI Chat Completions | 启动本机 synthetic loopback，不使用用户 Endpoint 和 API Key | Mock |
| OpenAI Responses | 同上 | Mock |
| Anthropic Messages | 同上 | Mock |
| Kling Video | 调用 Kling tasks 探测接口，不创建生成任务 | 真实网络探测入口 |

证据：

- `toonflow/apps/desktop/src/modelCatalogLoopback.ts:25-70`；
- `toonflow/apps/desktop/src/modelCatalogBridge.ts:109-127`；
- `toonflow/apps/server/src/utils/media/localProviders.ts:582-614`。

当前 UI 将 synthetic loopback 直接显示为“测试连接”和“发现模型”，没有在结果中持续标注“模拟”，容易造成误判。

### 6.6 OpenAI Compatible 状态表

| 检查项 | 状态 | 说明 |
| --- | --- | --- |
| 通用 OpenAI Chat Completions 协议 | PASS | 协议存在，Endpoint 可配置 |
| 是否固定供应商 | PASS | 未固定到 `api.openai.com` |
| API Key 关联 Connection | PASS | 独立 DPAPI 密文表 |
| Model ID 手填 | PASS | 本地 ID 与远端 ID 分离 |
| 一个连接多个模型 | PASS | 数据结构和合成测试均通过 |
| 原生发现结果结构 | FAIL | 返回 v1 CatalogModel |
| 发现后保存 | FAIL | 结构错位触发 `Model shape is invalid.` |
| 手工标准结构保存 | PASS（合成） | v2 Store 合成测试通过 |
| 真实桌面保存后重载 | NOT_VERIFIED | 未启动真实桌面和真实数据库 |
| 连接测试 | FAIL（语义） | 非 Kling 为 Mock，但 UI 未明确 |
| 真实 `/models` 发现 | NOT_VERIFIED / 未实现 | 当前不使用用户 Endpoint 请求 |

## 7. Connection 与 Model 关系审计

### 7.1 基数关系

| 场景 | 数据层结论 | 运行态或 UI 结论 |
| --- | --- | --- |
| 同一 Connection 多个 Chat 模型 | 支持 | 模型目录可新增和编辑 |
| 同一 Connection 多个 Image 模型 | 支持 | 模型目录可新增；生产 Adapter 受限 |
| 同一 Connection 多个 Video 模型 | 支持 | 模型目录可新增；Kling 发现只给一个固定模型 |
| 同一 Connection 不同能力模型 | 支持 | 取决于 Protocol Descriptor 和 Adapter |
| 一个 Model 关联多个 Connection | 不支持 | 当前设计为单一 Connection 归属 |

### 7.2 Kling Video 是否占用了唯一模型关系

`FACT`：没有。

Kling Demo 首次发现返回一个 Video 模型，只是发现结果固定，不是数据结构只允许一个模型。数据层仍可保存多个 Kling 模型。

真正阻止 Kling Video 连接继续添加 Image 模型的，是以下多处视频专用限制：

1. Kling Protocol Descriptor 的 `capabilities` 只有 `video`：
   `toonflow/packages/modelCatalog/protocolRegistryA1.ts:90-100`。
2. Kling 发现结果固定为一个 Video 模型：
   `toonflow/apps/desktop/src/modelCatalogBridge.ts:109-117`。
3. 模型编辑器只展示 Protocol Descriptor 声明的能力：
   `toonflow/apps/web/src/components/settings/panels/modelCatalog/modelEditorDrawer.vue:170-173`。
4. `profileForCapability()` 只为 Kling Video 返回 `klingVideoOmni`，不存在 Kling Image Profile：
   `toonflow/packages/modelCatalog/catalogOperations.ts:411-415`。
5. 能力 Profile 白名单中 Image 只有 `loopbackImage`：
   `toonflow/packages/modelCatalog/catalogV2.ts:282-290`。
6. 媒体 Profile 只有 `kling-video-omni`，没有 Kling Image：
   `toonflow/packages/modelCatalog/media.ts:9-28`。
7. 本机媒体适配器对非 Video 请求直接返回不可用：
   `toonflow/apps/server/src/utils/media/localProviders.ts:116-118`。
8. 本机媒体解析把能力硬编码为 `video`：
   `toonflow/apps/server/src/utils/media/localProviders.ts:566-576`。
9. Kling 测试页只实现 Video：
   `toonflow/apps/web/src/components/settings/panels/modelCatalog/klingTestPanel.vue:5-6`、`367-369`。

### 7.3 验证结论

`CURRENTLY_VERIFIED`：同一 OpenAI-compatible Connection 可同时保存 Chat、Vision、Image、Video 四类模型。

`CURRENTLY_VERIFIED`：同一 Kling Connection 在数据层可保存 Video 和 Image 两条模型记录；但 Image 记录会因当前 Adapter 缺失而无法执行，`createExecutionSnapshot()` 返回 `ADAPTER_UNAVAILABLE`。

结论：Kling 的问题是能力、Profile、Adapter 和 UI 未实现，不是 Connection/Model 一对多结构错误。该问题不需要 P5 架构调整。

## 8. `Model shape is invalid.` 完整调用链及根因

### 8.1 调用链

1. 用户在连接编辑抽屉点击“发现模型”：
   `providerDrawer.vue:58-60`。
2. Renderer 调用 `inspectCatalog("discover", ...)`：
   `providerDrawer.vue:309-323`。
3. `catalogPreview.ts` 通过 Desktop Bridge 发送 `discover`：
   `catalogPreview.ts:100-108`。
4. Desktop Bridge 对非 Kling 协议调用 `inspectLoopbackModels()`：
   `modelCatalogBridge.ts:103-127`。
5. `inspectLoopbackModels()` 启动本机 synthetic loopback，并返回：

   ```ts
   { models: simulatedModels(api, false) }
   ```

   证据：`modelCatalogLoopback.ts:48-53`。

6. `simulatedModels()` 返回旧 `CatalogModel`：
   `toonflow/packages/modelCatalog/catalog.ts:64-66`。
7. 旧结构包含 `name` 和字符串能力数组，不包含 v2 需要的 `displayName`、`remoteModelId` 和对象能力数组。
8. `providerDrawer.vue` 没有转换或运行时校验，直接推入 `discoveredModels`：
   `providerDrawer.vue:325-328`。
9. 用户保存连接时，旧结构原样合并进 `models`：
   `providerDrawer.vue:368-375`。
10. Store 调用 `applyCatalogChange()`：
    `modelCatalogStore.ts:162-176`。
11. `normalizeModels()` 把缺失的 `remoteModelId` 和错误能力结构写入候选 Model：
    `catalogOperations.ts:161-179`。
12. `validateCatalogV2()` 调用 `assertModel()`：
    `catalogV2.ts:491-498`。
13. `assertModel()` 检查 `remoteModelId`、`displayName`、`capabilities` 等字段失败，抛出：
    `catalogV2.ts:396-408`。
14. Desktop Bridge 将 `CatalogV2Error` 统一映射为“模型配置格式无效。”：
    `modelCatalogBridge.ts:130-165`。

### 8.2 精确根因

`FACT`：原生非 Kling 发现结果仍跨越 v1/v2 边界：

- 发送端返回 v1 `CatalogModel`；
- 接收端类型标注为 v2 `ModelEditorInput`；
- Bridge 返回 `unknown`，Renderer 使用类型断言，没有运行时转换；
- 保存前才被 v2 Schema 拒绝。

这不是 Provider、Connection 或 Model 数据结构无法支持，也不是必填字段规则本身错误。通过放宽 Schema 会把无效模型写入数据库，不能作为修复方案。

### 8.3 为什么浏览器预览正常

浏览器预览的 `inspectCatalog()` 手工返回 v2 正确结构：

- `remoteModelId`
- `displayName`
- `capabilities: [{ id: ... }]`

证据：`toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPreview.ts:123-137`。

原生 Desktop 与浏览器预览走了不同发现实现，因此出现“预览可用、桌面发现保存失败”的不一致。

### 8.4 为什么现有测试没有发现

现有测试只验证：

- 发现结果中的模型 ID 是 `demo-openai-completions`；
- synthetic 测试输出字符串正确。

证据：`toonflow/tests/modelCatalogV2/modelCatalogV2.test.ts:419-426`。

测试没有把发现结果送入 `ModelEditorInput` 校验，也没有执行“发现 → 保存 → 重载”的完整合成链路。

## 9. 模型目录和默认模型功能现状

| 功能 | 状态 | 说明 |
| --- | --- | --- |
| 多连接管理 | 已实现 | 模型连接页可新增、编辑、测试、归档 |
| 多模型管理 | 已实现 | 模型目录有独立新增、编辑、启停、归档 |
| Chat / Image / Video 分类 | 已实现 | Capability 标签和筛选 |
| 模型搜索 | 已实现 | 按名称、本地 ID、远端 ID、连接名搜索 |
| 按连接筛选 | 已实现 | 模型目录页 |
| 按能力筛选 | 已实现 | 模型目录页 |
| 按状态筛选 | 已实现 | 已启用/已停用 |
| 模型启停 | 已实现 | 表格开关 |
| 模型编辑 | 已实现 | 独立模型编辑抽屉 |
| 模型删除 | 部分 | 只有归档，没有硬删除 |
| 默认模型配置 | 已实现 | 五类下拉框和持久化 |
| 默认模型运行态消费 | 未实现 | 节点和任务未读取 `catalog.defaults` |
| 连接与模型关联展示 | 部分 | 连接页显示数量；模型页可筛选，无内嵌展开模型列表 |
| 模型配置持久化 | 已实现 | 合成测试通过 |
| 连接启停 | 部分 | 数据/操作存在，UI 无入口 |
| 已归档项恢复 | 未实现 | 当前 UI 只显示活动连接/模型 |

### 9.1 默认模型未接通的具体证据

节点模型选择在未设置时使用：

- 上一次节点记忆的模型；
- 或第一个可用模型。

证据：

- `toonflow/packages/nodes/imageGenerationNode/src/index.vue:308-310`；
- `toonflow/packages/nodes/videoGenerationNode/src/index.vue:341-343`；
- `toonflow/packages/nodeScaffold/src/nodeAi.ts:61-65`。

没有节点读取 `catalog.defaults`。

### 9.2 文本默认项与内测网关不一致

`FACT`：

- 模型目录的 Chat/Vision 默认候选可通过生产 Adapter 注册解析；
- 但 Windows 内测网关 `/api/ai/models` 固定返回空数组；
- `/api/ai` 被统一阻断。

证据：

- `toonflow/apps/desktop/src/connection.ts:113-125`；
- `toonflow/apps/server/src/utils/ai/index.ts:43-56`。

因此当前 UI 可以保存 Chat/Vision 默认项，但该内测版不会把它们送入实际文本节点执行链。这是“配置面存在、运行态未接通”，不是 Schema 缺失。

## 10. UI 页面及交互能力盘点

| UI 项 | 页面/组件位置 | 是否存在 | 操作入口 | 连接真实逻辑 | 当前限制 | 需要补充或修复 |
| --- | --- | --- | --- | --- | --- | --- |
| 模型设置主页面 | `catalogPanel.vue` | 是 | 设置侧栏“模型” | 是 | 无独立新页面 | 保留 |
| 模型连接 | `catalogPanel.vue:24-79` | 是 | 新增/编辑/测试/归档 | 是 | 无连接启停入口 | P3 补入口 |
| 模型目录 | `catalogPanel.vue:81-162` | 是 | 新增/编辑/启停/归档 | 是 | 归档项不可见 | 保留并补归档视图 |
| 默认模型 | `catalogPanel.vue:164-208` | 是 | 下拉和保存 | 仅保存 | 运行态未消费 | P2 接通 |
| 新增连接 | `providerDrawer.vue` | 是 | “新增连接” | 是 | 发现结果结构错误 | P1 修复 |
| 编辑连接 | `providerDrawer.vue:236-267` | 是 | 行内“编辑” | 是 | 协议不可切换 | 符合现有设计 |
| 连接启停 | 无有效 UI | 否 | 无 | 后端有 `connectionStatus` | 后端操作未被页面调用 | P3 |
| 模型发现 | `providerDrawer.vue:309-353` | 是 | “发现模型” | 是 | 非 Kling 为 Mock 且结构错位 | P1 修复 |
| 新增模型 | `modelEditorDrawer.vue` | 是 | 模型目录“新增模型” | 是 | 受 Protocol Descriptor 限制 | 保留 |
| 编辑模型 | `modelEditorDrawer.vue:209-219` | 是 | 行内“编辑” | 是 | 已有模型不能迁移连接 | 符合现有设计 |
| 模型删除 | `catalogPanel.vue:541-553` | 归档 | 行内“归档” | 是 | 无硬删除、无恢复 | 是否增恢复需负责人确认 |
| 多模型管理 | 模型目录筛选 | 部分 | 连接筛选 | 是 | 连接行仅显示数量 | 可选补展开列表 |
| Kling Video 测试 | `klingTestPanel.vue` | 是 | “任务测试” | 是 | 真实网络，仅 Video | 保留 |
| Kling Image 测试 | 无 | 否 | 无 | 否 | Image 能力不存在 | P4 |

### 10.1 连接启停缺口

`FACT`：

- `CatalogChange` 定义接受 `connectionStatus`；
- `setConnectionStatus()` 已实现；
- `providerDrawer.vue` 的 `ConnectionForm` 读取和保存 `enabled`，但模板没有启停控件；
- `catalogPanel.vue` 也没有调用 `connectionStatus`。

证据：

- `toonflow/packages/modelCatalog/catalogOperations.ts:59-65`；
- 同文件 `263-284`；
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/providerDrawer.vue:132-145`；
- 同文件 `194-225`、`354-375`。

结论：底层能力存在，UI 入口缺失，属于 P3。

### 10.2 归档恢复缺口

`FACT`：

- 连接和模型归档后通过 `archivedAt` 隐藏；
- 页面只计算活动连接和活动模型；
- 没有 unarchive change；
- 没有已归档列表。

证据：

- `catalogPanel.vue:308-309`；
- `catalogOperations.ts:48-84`；
- 同文件 `263-307`。

是否必须提供恢复入口取决于产品需求；若需要避免误归档造成配置不可见，应优先在现有页面增加“已归档”筛选和恢复操作，而不是新建独立页面。

## 11. Kling Image 4.0 适配差距

### 11.1 官方文档核验状态

用户给出的 Kling Image 4.0 官方文档没有在线读取，原因是本轮明确禁止外网访问。

因此以下内容当前为 `NOT_VERIFIED`：

- Kling Image 4.0 创建任务的精确 Endpoint；
- 请求体字段和枚举；
- 参考图规则；
- 同步或异步任务模型；
- 查询接口；
- 返回结果域名和 MIME；
- 鉴权头是否与 Video 完全一致；
- 计费和权限规则。

本文只根据当前源码判断适配差距，不把任何未经核验的 Image API 字段写成既定事实。

### 11.2 当前源码事实

| 审计项 | 结论 | 证据 |
| --- | --- | --- |
| Kling 连接可否复用 | 数据和凭据层可复用同一 Connection ID；官方 Image 鉴权是否完全一致未验证 | `catalogV2.ts:34-44`、`modelCatalogStore.ts:140-177` |
| 模型目录是否支持 Image 能力 | Capability 枚举支持 | `protocolRegistryA1.ts:1-2` |
| Kling 是否声明 Image 能力 | 否 | `protocolRegistryA1.ts:90-100` |
| 是否存在 Image 能力定义 | 有通用 `image`，但 Profile 只有 Loopback | `catalogOperations.ts:411-415` |
| 是否已有 Kling Image Adapter | 否 | `media.ts:9-28`、`localProviders.ts:8-12` |
| 是否已有 Kling Image 测试页 | 否 | `klingTestPanel.vue` 仅 Video |
| Video/Image 参数是否混用 | 当前没有 Kling Image，因此没有共用；Image settings 目前只有 Loopback 尺寸/比例 | `catalogV2.ts:308-329` |
| 是否需新增 Image 模型定义 | 是 | 当前发现只返回 Video | `modelCatalogBridge.ts:109-117` |
| 是否需修改 Connection/Model 数据结构 | 否，先不需要 | 已支持同 Connection 多 Model、不同 Capability |
| 是否能不影响 Video 添加 Image | 源码上可以，只要新增独立 Capability/Profile/Adapter | `media.ts:50-86` |

### 11.3 最小适配边界

当前不需要推翻 Connection/Model 架构。建议的最小静态适配包括：

1. 在 Kling Protocol Descriptor 中声明 Image 能力；可保留现有 `kling-video` Protocol ID 以兼容已有 Connection 和凭据，或由负责人决定是否将显示名改为通用 Kling Media。
2. 新增静态 Kling Image Profile，例如 `klingImage4`，不要复用 `loopbackImage`。
3. 在 Adapter Registry 中注册 `kling-video + image + klingImage4`。
4. 在媒体 Profile 中新增 Kling Image 参数定义。
5. 在 `localProviders.ts` 中新增 Image 适配器，保留现有 Video Adapter 不动。
6. 在发现结果中增加 Kling Image 4.0 模型。
7. 在模型编辑器和连接测试 UI 中增量支持 Image Profile 和 Image 测试。
8. 调整 Kling 结果下载的 `Accept` 头或按媒体类型选择 `Accept`；当前硬编码为 `video/*`：
   `toonflow/apps/server/src/utils/media/generation.ts:165-168`。
9. 增加合成 HTTP Mock 验证，不调用真实 Kling API。

Connection/Model SQLite Schema 不需要因“同一 Kling Connection 多能力模型”而调整。真正需要的是静态 Capability/Profile/Adapter 扩展。

## 12. P1～P5 问题清单

### MFC-P1-01 原生模型发现返回 v1 结构，导致保存失败

- 分类：P1，已有功能存在 Bug。
- 严重程度：高。
- 具体表现：点击非 Kling 连接的“发现模型”后，保存连接报 `Model shape is invalid.` 或桌面端映射后的“模型配置格式无效。”。
- 源码证据：`modelCatalogLoopback.ts:48-53`、`catalog.ts:64-66`、`providerDrawer.vue:325-328`、`providerDrawer.vue:368-375`、`catalogOperations.ts:161-179`、`catalogV2.ts:396-408`。
- 根本原因：发现结果没有从 v1 `CatalogModel` 转换为 v2 `ModelEditorInput`，且跨 Bridge 后没有运行时校验。
- 影响范围：OpenAI Chat Completions、OpenAI Responses、Anthropic Messages 的“发现模型后保存连接”路径。
- 最小修复建议：在发现边界增加显式转换器和运行时校验，把 `name`、`id`、`capabilities` 转为 `displayName`、`remoteModelId`、`[{ id }]`；不允许通过放宽 v2 Schema 绕过。
- 是否涉及架构调整：否。
- 是否涉及 UI 调整：否，API 结构修复后现有 UI 可复用。
- 是否影响现有功能：修复后会改变发现结果结构，需回归手工模型保存。

### MFC-P1-02 非 Kling 连接测试和发现是 Mock，但 UI 未明确区分

- 分类：P1，已有功能行为与用户预期不一致。
- 严重程度：高。
- 具体表现：用户填写任意 OpenAI-compatible Endpoint 后点击“测试连接”，实际不会请求该 Endpoint；测试仍可能显示成功。
- 源码证据：`modelCatalogLoopback.ts:25-70`、`modelCatalogBridge.ts:103-127`、`providerDrawer.vue:58-60`。
- 根本原因：协议描述将 OpenAI/Responses/Anthropic 标为 `syntheticLoopback`，Bridge 直接调用本机模拟服务，结果没有持久标识为 synthetic。
- 影响范围：OpenAI-compatible、Responses、Anthropic 的连接验证和模型发现信任度。
- 最小修复建议：在当前零云费范围内，将入口和结果明确标为“本机模拟检查”，禁止把模拟成功当作真实连接成功；若业务要求真实兼容性测试，另行批准真实网络测试策略和域名/私网边界。
- 是否涉及架构调整：否。
- 是否涉及 UI 调整：是，至少增加“模拟”语义。
- 是否影响现有功能：真实连接测试接入前，模拟功能可保留为开发/测试能力。

### MFC-P1-03 Bridge 12 秒超时短于连接配置的 60 秒

- 分类：P1，已有功能存在 Bug。
- 严重程度：中。
- 具体表现：Kling 真实连接测试可能在 Bridge 已超时后才返回；用户看到“本机模型设置响应超时”，并触发取消。
- 源码证据：`modelCatalogBridge.ts:53` 固定 12 秒；`localProviders.ts:134-136` 允许默认或配置 1～600 秒，Kling 默认 60 秒；`localProviders.ts:589-591` 使用该超时发起真实探测。
- 根本原因：Renderer Bridge 的通用请求超时没有按操作和 Connection timeout 计算。
- 影响范围：Kling 连接测试、慢网络或代理环境。
- 最小修复建议：由请求携带受控超时或为 test 操作使用与连接配置一致的上限，并保证取消仍可中断。
- 是否涉及架构调整：否。
- 是否涉及 UI 调整：否。
- 是否影响现有功能：能减少真实测试的假失败。

### MFC-P1-04 多个默认模型保存不是原子操作

- 分类：P1，已有功能存在 Bug。
- 严重程度：中。
- 具体表现：一次修改多个默认项时，前端逐个请求保存；中途失败会留下部分已保存、部分未保存的状态。
- 源码证据：`catalogPanel.vue:561-575` 循环调用 `saveCatalog()`，每次只保存一个默认项。
- 根本原因：`CatalogChange` 只有单 Capability 的 `default` 变更，没有批量默认项事务。
- 影响范围：五类默认模型同时修改。
- 最小修复建议：增加受 revision 控制的批量 `defaults` change，在单个 SQLite 事务中校验并提交全部默认项；UI 只发起一次保存。
- 是否涉及架构调整：否。
- 是否涉及 UI 调整：否。
- 是否影响现有功能：会让默认模型保存具备原子性。

### MFC-P1-05 原生 Bridge 错误映射掩盖具体校验原因

- 分类：P1，已有错误可观测性缺陷。
- 严重程度：中。
- 具体表现：原生桌面把多种 `INVALID_CATALOG` 都显示为“模型配置格式无效。”，用户无法区分 Model shape、Capability、Limits 或 Profile 错误。
- 源码证据：`catalogV2.ts:396-437` 有多种具体校验；`modelCatalogBridge.ts:148-165` 全部合并为同一文案。
- 根本原因：Bridge 只按错误码映射，不提供安全的结构化字段路径或细分错误码。
- 影响范围：模型发现、保存、编辑和默认项错误诊断。
- 最小修复建议：保留通用文案给 UI，同时增加不含敏感值的结构化校验位置/字段名；仍不向前端泄露路径、密钥或原始请求。
- 是否涉及架构调整：否。
- 是否涉及 UI 调整：是，可显示安全的字段提示。
- 是否影响现有功能：改善诊断，不改变保存语义。

### MFC-P2-01 默认模型已经有 UI 和持久化，但没有进入运行态消费链

- 分类：P2，已有设计但功能未完成。
- 严重程度：高。
- 具体表现：设置页能保存默认 Chat/Vision/Image/Video/Transcription，节点和任务仍使用上次选择或第一个可用模型。
- 源码证据：`catalogPanel.vue:311-323`、`561-575` 管理默认项；全仓 `catalog.defaults` 没有节点消费方；`imageGenerationNode/src/index.vue:308-310` 和 `videoGenerationNode/src/index.vue:341-343` 使用模型记忆或第一个模型。
- 根本原因：默认项没有统一解析服务，也没有被节点和任务提交链读取。
- 影响范围：五类默认模型的实际产品语义。
- 最小修复建议：在受控 host 层增加默认模型解析函数，按 Capability 返回可执行 ModelReference；节点首次选模和媒体任务未显式选模时调用；保留旧模型失效时的明确错误，不静默替换。
- 是否涉及架构调整：否。
- 是否涉及 UI 调整：否，现有默认设置页可复用。
- 是否影响现有功能：会影响新节点/新任务默认选择，需要回归历史任务。

### MFC-P2-02 Windows 内测文本模型配置面与执行面不一致

- 分类：P2，已有设计但执行链未接通。
- 严重程度：中。
- 具体表现：模型目录允许保存 OpenAI/Responses/Anthropic 的 Chat/Vision 模型和默认项，但内测网关 `/api/ai/models` 固定返回空，`/api/ai` 被阻断。
- 源码证据：`connection.ts:113-125`；`server/utils/ai/index.ts:43-56`；`protocolRegistryA1.ts:107-151`。
- 根本原因：本机 SQLite 目录尚未成为文本模型事实源，文本仍读旧 `settings.customProviders`；内测网关又明确关闭文本真实执行。
- 影响范围：Chat/Vision 默认模型、文本节点、视觉节点。
- 最小修复建议：负责人先确认内测是否允许文本执行。若不允许，UI 应把 Chat/Vision 标为“仅配置/当前不可执行”，不把它们作为默认可执行候选；若允许，再单独把本机目录投影到 `listAiModels` 和文本执行链。
- 是否涉及架构调整：否。
- 是否涉及 UI 调整：是，资格状态文案。
- 是否影响现有功能：会避免用户误以为已配置的文本模型可运行。

### MFC-P2-03 Model 校验未统一校验 Protocol Capability 与 Adapter 可用性

- 分类：P2，已有设计但校验未完成。
- 严重程度：中高。
- 具体表现：数据层可以保存 Protocol Descriptor 未声明或当前 build scope 没有 Adapter 的 Model；只有执行或设为默认时才失败。
- 源码证据：`catalogV2.ts:396-419` 只校验能力枚举和 Profile，不校验 Connection Protocol；`catalogV2.ts:466-488` 只对 defaults 做 Adapter 资格检查；`protocolRegistryA1.ts:65-66` 为 OpenAI 声明 Image/Video，但对应真实 Adapter 不存在，只有 synthetic Loopback。
- 当前合成验证：Production build scope 下保存 OpenAI Image + `loopbackImage` 可通过 Model 校验，但 `createExecutionSnapshot()` 返回 `ADAPTER_UNAVAILABLE`。
- 根本原因：Model 校验和 Protocol/Adapter 资格校验分层不完整。
- 影响范围：生产模型目录、默认候选、媒体投影。
- 最小修复建议：保存 Model 时同时校验 `protocolId + capabilityId + profile + buildScope`；无 Adapter 的能力不应作为 production 可保存能力，或必须显式保存为不可执行/合成配置。
- 是否涉及架构调整：否。
- 是否涉及 UI 调整：是，按 build scope 过滤能力。
- 是否影响现有功能：会阻止无效配置，需兼容旧数据。

### MFC-P3-01 Connection 启停后端已存在，UI 无入口

- 分类：P3，现有 UI 缺少必要入口。
- 严重程度：中。
- 具体表现：用户只能通过编辑抽屉或归档间接改变 Connection 状态，连接列表没有启停控件。
- 源码证据：`catalogOperations.ts:59-65`、`263-284`；`providerDrawer.vue` 读取和发送 `enabled`，但模板没有开关。
- 根本原因：后端变更类型已实现，页面漏接。
- 影响范围：多连接日常管理。
- 最小修复建议：在现有连接表格增加启停开关，或在现有编辑抽屉增加启停控件，复用 `connectionStatus`。
- 是否涉及架构调整：否。
- 是否涉及 UI 调整：是。
- 是否影响现有功能：不会引入新页面。

### MFC-P3-02 归档后没有查看和恢复入口

- 分类：P3，现有 UI 缺少必要入口。
- 严重程度：中低。
- 具体表现：连接或模型归档后从列表消失，无法在 UI 中恢复。
- 源码证据：`catalogPanel.vue:308-309` 只计算活动项；`catalogOperations.ts:48-84` 没有 unarchive change。
- 根本原因：软删除数据结构已存在，但管理界面未完成。
- 影响范围：误归档、后续配置复用、历史引用排查。
- 最小修复建议：在现有页面增加“已归档”筛选和恢复操作；硬删除需另行设计活动任务和历史引用保护。
- 是否涉及架构调整：否。
- 是否涉及 UI 调整：是。
- 是否影响现有功能：不会改变现有引用和历史任务。

### MFC-P4-01 Kling Image 4.0 能力完全缺失

- 分类：P4，确实缺少必要能力。
- 严重程度：高。
- 具体表现：现有 Kling Video Connection 无法在模型编辑器选择 Image，发现也只返回 Video；没有 Kling Image Adapter 或测试页。
- 源码证据：`protocolRegistryA1.ts:90-100`、`modelCatalogBridge.ts:109-117`、`modelEditorDrawer.vue:170-173`、`catalogOperations.ts:411-415`、`catalogV2.ts:282-290`、`media.ts:9-28`、`localProviders.ts:116-118`、`klingTestPanel.vue:5-6`。
- 根本原因：Kling 仍被建模为 Video-only Protocol/Profile/Adapter，而不是 Video+Image 的静态媒体能力集合。
- 影响范围：Kling 同连接跨能力模型、图像生成、默认 Image 模型、Image 任务。
- 最小修复建议：新增 Kling Image Capability Profile、静态 Adapter、媒体 Profile、发现定义、参数 UI 和合成测试；复用现有 Connection、凭据和 Model Schema。
- 是否涉及架构调整：否；属于现有静态 Protocol Registry 的局部能力扩展。
- 是否涉及 UI 调整：是；复用现有模型编辑器和测试页。
- 是否影响现有功能：应在独立 Capability/Profile/Adapter 下实现，不应改变现有 Kling Video 参数和任务状态机。

### P5 结论

`FACT`：没有证据表明现有 Connection/Model/Capability 架构无法合理支持 Kling Video + Kling Image，也没有证据表明需要推翻现有模型目录。

`RECOMMENDATION`：本轮不提出 P5 架构调整项目。

## 13. 是否确实需要架构调整

### 13.1 当前架构已经满足什么

- 一个 Protocol 对应多个 Connection；
- 一个 Connection 对应多个 Model；
- 一个 Model 可声明多个 Capability；
- Model ID 与 remoteModelId 可分离；
- 默认模型按 Capability 存储；
- Capability 可带 Profile 和版本化 Settings；
- SQLite 用版本和 writeEpoch 控制迁移与并发；
- Store、Bridge 和 Renderer 已有真实调用链。

### 13.2 现有架构为什么仍出现问题

当前问题分为三类：

1. 局部实现 Bug：
   - 发现结果 v1/v2 结构错位；
   - 错误映射过粗；
   - Bridge 超时不一致；
   - 默认项多请求非原子。
2. 已有设计未接通：
   - 默认模型运行态消费；
   - 文本模型事实源；
   - Connection 启停 UI；
   - 归档恢复。
3. 静态能力缺失：
   - Kling Image Capability/Profile/Adapter；
   - Production 能力可用性过滤。

没有发现必须更改 `ModelCatalogV2` 基本实体关系或 SQLite 单行快照模型的证据。

### 13.3 局部调整边界

如果负责人批准后续实施，建议只做以下局部调整：

- 静态 Protocol Descriptor 增加 Kling Image；
- 增加静态 Profile 和 Adapter Registration；
- 增加发现结果转换和统一 Runtime Schema；
- 增加 Capability 可用性校验；
- 增加默认模型解析服务；
- 在现有 UI 内增加启停和归档入口。

不建议：

- 把 Connection/Model 重新合并成 Provider；
- 重新设计整个设置页；
- 引入动态 Provider 或动态插件；
- 改变现有 SQLite 主结构以解决一个一对多误判；
- 为避免校验错误放宽 v2 Schema。

## 14. 是否确实需要新增 UI

`FACT`：当前已经有模型连接、模型目录、默认模型、连接编辑、模型编辑和 Kling Video 测试页面。

结论：

- 不需要新建独立模型管理页面；
- 需要在现有页面补 3 个入口：
  1. Connection 启停；
  2. 已归档项查看和恢复；
  3. Kling Image 的模型编辑和测试能力；
- 需要修复 1 个现有交互：
  - 非 Kling 的“测试连接/发现模型”必须明确 synthetic 语义；
- 需要补 1 个状态文案：
  - 当前内测不可执行的 Chat/Vision 默认项不能显示成普通可执行候选。

## 15. 推荐修复顺序及任务依赖

### 阶段 1：先修确定性 P1

1. 修复原生发现结果 v1 → v2 转换；
2. 在 Bridge/Bridge 前后增加运行时 Schema 校验；
3. 修复错误映射，至少返回安全的字段级失败原因；
4. 修正 Bridge 超时；
5. 增加合成“发现 → 保存 → 重载”测试。

依赖：不依赖 Kling Image，也不依赖真实网络。

### 阶段 2：统一 Capability 与 Adapter 资格

1. 保存 Model 时校验 Protocol Descriptor、Profile 和 build scope Adapter；
2. Production 不把 synthetic Loopback 暴露为可执行能力；
3. 明确非 Kling 连接测试是 Mock，或另立真实测试授权；
4. 同步 UI 能力选项和不可执行原因。

依赖：阶段 1 的发现结构稳定。

### 阶段 3：Kling Image 4.0

1. 获取负责人批准的官方文档离线原文或单独联网授权；
2. 定义 `klingImage4` Profile、参数和响应模型；
3. 注册静态 Kling Image Adapter；
4. 增加发现结果；
5. 增加 Image UI 和合成 Mock 测试；
6. 验证 Video/Image 同一 Connection、同一凭据和独立模型共存。

依赖：阶段 2 的 Capability/Adapter 校验完成。

### 阶段 4：默认模型运行态

1. 增加默认模型解析服务；
2. 媒体节点和文本节点按 Capability 接入；
3. 批量默认项保存改为原子事务；
4. 保持历史任务不回溯改写。

依赖：负责人先确认文本执行是否在内测范围。

### 阶段 5：UI 补全

1. 连接启停；
2. 已归档查看/恢复；
3. 可执行/不可执行状态展示；
4. 窄窗与交互回归。

依赖：阶段 2、3、4 的能力资格定义稳定。

## 16. 自动化测试补充建议

根据 `toonflow/AGENTS.md`，本项目测试由软测人员负责，本轮不新增测试文件。以下仅为后续 QA 和批准实施后的测试建议。

### 16.1 模型发现

- 非 Kling synthetic 发现结果必须符合 v2 `ModelEditorInput`；
- `name`、`capabilities` 等 v1 字段不得原样进入保存；
- 发现 → 保存 → 重新读取后字段不变；
- 未知字段不得通过放宽 Schema 进入持久化。

### 16.2 Connection / Model

- 同一 Connection 保存两个 Chat 模型；
- 同一 Connection 保存两个 Image 模型；
- 同一 Connection 保存两个 Video 模型；
- 同一 Connection 保存不同 Capability 模型；
- 同 Connection 重复本地 ID 和远端 ID 失败；
- 不同 Connection 使用相同远端 ID 成功；
- 协议不可切换；
- 归档和恢复；
- Connection 启停。

### 16.3 Capability / Adapter

- Production 不注册 synthetic Loopback；
- 未注册 Adapter 的能力不能作为可执行默认项；
- 无 Profile、错误 Profile、高版本 Profile 的行为；
- Kling Video 和 Kling Image 共存；
- 现有 Kling Video 参数不因 Image 新增而变化。

### 16.4 默认模型

- 没有节点记忆时读取 Capability 默认模型；
- 默认模型停用、归档或凭据不可用时失败并说明原因；
- 默认模型不静默替换；
- 多个默认项批量保存全成或全不成；
- 历史任务不因默认项变化而改写。

### 16.5 Bridge

- token、origin、top-window、remote/host mode 限制；
- 超时与 Connection timeout 一致；
- 取消能中止测试；
- 错误不泄露路径、密钥和原始请求值；
- 长请求不会先被 12 秒通用计时器误取消。

### 16.6 Kling Image（合成）

- 使用本机 Mock HTTP Server，不调用真实 Kling；
- 创建任务请求字段；
- 参考图数量和 MIME；
- 异步查询；
- 结果域名、HTTPS、DNS/IP、重定向、MIME 和大小校验；
- Image 下载的 `Accept` 与 MIME；
- 不创建真实付费任务。

## 17. 尚未验证事项及风险

| 事项 | 状态 | 风险 |
| --- | --- | --- |
| 真实桌面 UI 点击流程 | NOT_VERIFIED | 未启动真实应用，不能替代安装/交互验收 |
| 真实 `modelCatalog.sqlite` | NOT_VERIFIED | 未读取真实用户数据库 |
| 真实 DPAPI 密文 | NOT_VERIFIED | 合成测试使用替代保护，不是真实 DPAPI 往返证据 |
| OpenAI-compatible 真实 Endpoint | NOT_VERIFIED | 未调用外部网络 |
| OpenAI `/models` 响应差异 | NOT_VERIFIED | 未实现真实发现 |
| Kling Video 真实 API | NOT_VERIFIED | 未调用真实供应商 |
| Kling Image 4.0 官方契约 | NOT_VERIFIED | 未读取官方文档 |
| 安装、升级、卸载 | NOT_VERIFIED | 不是干净机安装证据 |
| 类型检查 | NOT_VERIFIED | 本轮未运行全仓 typecheck |
| 构建 | NOT_VERIFIED | 本轮未运行构建 |
| 用户报告的精确失败 payload | UNKNOWN | 用户未提供请求、错误码或操作顺序 |

### 17.1 主要风险

- 如果直接放宽 v2 Schema 来修复发现问题，非法模型可能进入 SQLite，后续更难迁移。
- 如果继续把 synthetic loopback 当作真实连接测试，用户会误判 OpenAI-compatible 配置有效。
- 如果只改 UI 而不补 Capability/Adapter 资格，会继续产生不可执行模型。
- 如果只增加 Kling Image 的模型记录而不实现 Adapter，会得到无效默认项和运行态错误。
- 如果默认模型在节点首次选模时静默替换，可能改变历史工作流的预期。

## 18. 最终结论

### A. 现有架构是否足够，是否需要调整？

`结论：现有架构足够，不需要整体架构调整。`

当前已有静态 Protocol Registry、独立 Connection、独立 Model、Capability 枚举、Profile/Settings、Default Model、版本化 SQLite、Store、Bridge 和 Renderer。没有 P5 级结构性问题。

需要的是：

- 修复发现结果 v1/v2 转换 Bug；
- 补齐 Capability/Adapter/build scope 校验；
- 为 Kling 增加静态 Image Capability/Profile/Adapter；
- 把默认模型接入运行态。

### B. 现有 UI 是否足够，是否只需要调整和补全？

`结论：现有 UI 足够，只需修复和补全，不新建独立模型管理页面。`

应复用：

- 模型连接页；
- 模型目录页；
- 默认模型页；
- Connection Drawer；
- Model Editor Drawer；
- Kling Video 测试页。

需要补：

- Connection 启停入口；
- 已归档项查看/恢复；
- synthetic 状态说明；
- Kling Image 的增量编辑和测试能力。

### C. 完成当前需求，最小必要代码改动是什么？

最小必要改动按依赖排序为：

1. 修复 `modelCatalogLoopback.ts` 到 v2 `ModelEditorInput` 的发现结果转换，并增加运行时校验。
2. 修正 Bridge 错误映射和超时；明确非 Kling 测试为 synthetic。
3. 在 Model 保存校验中检查 Connection Protocol、Capability、Profile 和 build scope Adapter。
4. 为 Kling 增加静态 Image Profile、Adapter Registration、媒体 Profile、发现结果和执行 Adapter，复用现有 Connection/Model/凭据结构。
5. 把默认模型接入节点/任务解析；将多个默认项保存改为单事务。
6. 在现有 UI 增加 Connection 启停、归档恢复和 Kling Image 入口。

上述改动不需要：

- 更换 SQLite 主结构；
- 推翻 Connection/Model 分离；
- 新建独立设置页面；
- 引入动态 Provider；
- 接入真实 Kling API 或真实付费任务。

## 附录 A：合成验证记录

### A.1 锁定 Bun

```text
version: 1.4.3
path: D:\DevHome\.bun\install\cache\@oven\bun-windows-x64@1.4.3@@@1\bin\bun.exe
sha256: 095DB4ABAE203D42F29FDEC26DA4A882FCDE6333CDD84E40C0C7828C0CF543F6
```

### A.2 v2 Store 合成测试

命令：

```powershell
& 'D:\DevHome\.bun\install\cache\@oven\bun-windows-x64@1.4.3@@@1\bin\bun.exe' test tests/modelCatalogV2/modelCatalogV2.test.ts
```

结果：

```text
10 pass
0 fail
52 expect() calls
```

覆盖：

- v2 Store 持久化、revision、凭据和默认项；
- synthetic Image/Video 投影；
- v1 文件迁移和备份恢复；
- 单一权威目录选择；
- 迁移互斥；
- 本机 OpenAI-compatible loopback。

### A.3 A1 合成测试

命令：

```powershell
& 'D:\DevHome\.bun\install\cache\@oven\bun-windows-x64@1.4.3@@@1\bin\bun.exe' test tests/modelCatalogA1/modelCatalogA1.test.ts
```

结果：

```text
19 pass
0 fail
99 expect() calls
```

### A.4 发现结果 → 保存复现

合成输入：

- 协议：`openai-completions`；
- Connection ID：`eVideoSyntheticOpenAI`；
- 发现模型：`demo-openai-completions`；
- 不读取真实 Endpoint、API Key 或数据库。

发现输出：

```json
{
  "id": "demo-openai-completions",
  "name": "模拟 Chat Completions",
  "enabled": true,
  "capabilities": ["chat", "vision"],
  "contextWindow": 32768,
  "maxOutput": 4096
}
```

保存结果：

```text
CatalogV2Error:INVALID_CATALOG:Model shape is invalid.
```

### A.5 同一 Connection 多模型复现

同一 OpenAI-compatible Connection 合成保存：

- `chat-a`
- `chat-b`（Chat + Vision）
- `image-a`（Image + `loopbackImage`）
- `video-a`（Video + `loopbackVideo`）

结果：

```json
{
  "connections": 1,
  "models": [
    {"id": "chat-a", "capabilities": ["chat"]},
    {"id": "chat-b", "capabilities": ["chat", "vision"]},
    {"id": "image-a", "capabilities": ["image"]},
    {"id": "video-a", "capabilities": ["video"]}
  ]
}
```

结论：一对多结构正常。

### A.6 Kling Video + Image 数据层现象

同一 Kling Connection 可写入 Video 和 Image 两条模型记录，但 Image 执行解析返回：

```text
CatalogV2Error:ADAPTER_UNAVAILABLE
```

结论：

- 数据层不是一对一限制；
- UI/Protocol 层不提供 Image；
- 运行态 Adapter 缺失；
- 不能只补 Model 记录。

## 附录 B：审计开始时既有变更清单

### B.1 已修改文件（23）

```text
.gitignore
docs/modelProviderDesign.md
toonflow/apps/desktop/installer/installer.nsi
toonflow/apps/desktop/scripts/build.ts
toonflow/apps/desktop/scripts/packageWindows.ts
toonflow/apps/desktop/src/connection.ts
toonflow/apps/desktop/src/index.ts
toonflow/apps/desktop/src/modelCatalogBridge.ts
toonflow/apps/desktop/src/modelCatalogLoopback.ts
toonflow/apps/desktop/src/modelCatalogStore.ts
toonflow/apps/desktop/src/modelCredential.ts
toonflow/apps/server/package.json
toonflow/apps/server/src/utils/media/generation.ts
toonflow/apps/server/src/utils/media/tasks.ts
toonflow/apps/web/src/components/settings/index.vue
toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue
toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPreview.ts
toonflow/apps/web/src/components/settings/panels/modelCatalog/providerDrawer.vue
toonflow/electrobun.config.ts
toonflow/hutch.config.ts
toonflow/packages/modelCatalog/catalog.ts
toonflow/packages/modelCatalog/media.ts
toonflow/packages/nodeScaffold/src/nodeAi.ts
```

### B.2 未跟踪文件（30）

```text
docs/klingVideoOmniImplementation.md
docs/modelCatalogA1AcceptanceReport.md
docs/modelCatalogA2ExecutionPlan.md
docs/modelCatalogArchitectureAudit.md
docs/modelCatalogImplementationReview.md
docs/modelCatalogLocalRefactorReport.md
docs/modelCatalogRefactorPlan.md
docs/modelCatalogSecurityValidationPlan.md
docs/modelCatalogSecurityValidationReport.md
docs/modelCatalogWindowsAclP0AcceptancePreparationReport.md
docs/modelCatalogWindowsAclP0ClosurePlan.md
docs/modelCatalogWindowsAclRemediationPlan.md
docs/modelCatalogWindowsAclUninstallerHelperPlan.md
docs/windowsBuildRecoveryAndKlingPreflight.md
toonflow/apps/desktop/native/modelCatalogAcl.cs
toonflow/apps/desktop/src/modelCatalogAcl.ts
toonflow/apps/desktop/src/modelCatalogDataMigration.ts
toonflow/apps/server/src/utils/media/localProviders.ts
toonflow/apps/web/src/components/settings/panels/modelCatalog/klingTestPanel.vue
toonflow/apps/web/src/components/settings/panels/modelCatalog/modelEditorDrawer.vue
toonflow/packages/modelCatalog/catalogOperations.ts
toonflow/packages/modelCatalog/catalogV2.ts
toonflow/packages/modelCatalog/host.ts
toonflow/packages/modelCatalog/migrationA1.ts
toonflow/packages/modelCatalog/protocolRegistryA1.ts
toonflow/tests/modelCatalogA1/modelCatalogA1.test.ts
toonflow/tests/modelCatalogA2/a2Baseline.ts
toonflow/tests/modelCatalogA2/a2Prepare.ts
toonflow/tests/modelCatalogA2/a2SimplifiedFeasibility.ts
toonflow/tests/modelCatalogV2/modelCatalogV2.test.ts
```

## 附录 C：核心源码索引

| 主题 | 主要文件 |
| --- | --- |
| Protocol / Capability / Adapter | `toonflow/packages/modelCatalog/protocolRegistryA1.ts` |
| Connection / Model / Default 类型和执行快照 | `toonflow/packages/modelCatalog/catalogV2.ts` |
| Store 变更业务 | `toonflow/packages/modelCatalog/catalogOperations.ts` |
| SQLite v2 和迁移 | `toonflow/packages/modelCatalog/migrationA1.ts` |
| 本机目录 Store | `toonflow/apps/desktop/src/modelCatalogStore.ts` |
| Desktop Bridge | `toonflow/apps/desktop/src/modelCatalogBridge.ts` |
| 非 Kling synthetic loopback | `toonflow/apps/desktop/src/modelCatalogLoopback.ts` |
| 桌面内测网关 | `toonflow/apps/desktop/src/connection.ts` |
| 模型连接/目录/默认 UI | `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue` |
| 连接编辑和发现 UI | `toonflow/apps/web/src/components/settings/panels/modelCatalog/providerDrawer.vue` |
| 模型编辑 UI | `toonflow/apps/web/src/components/settings/panels/modelCatalog/modelEditorDrawer.vue` |
| Renderer 数据桥接和预览 | `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPreview.ts` |
| Kling Video 执行 | `toonflow/apps/server/src/utils/media/localProviders.ts` |
| 媒体生成和下载校验 | `toonflow/apps/server/src/utils/media/generation.ts` |
| 媒体模型投影 | `toonflow/packages/modelCatalog/media.ts` |
| Kling Video 测试 UI | `toonflow/apps/web/src/components/settings/panels/modelCatalog/klingTestPanel.vue` |
| 文本协议 Adapter | `toonflow/apps/server/src/utils/ai/index.ts` |

## 19. 最终状态

`MODEL_CATALOG_CAPABILITY_GAP_AUDIT_PENDING_OWNER_REVIEW`

本轮审计到此停止。等待负责人审阅后，再决定是否进入实施。不得根据本报告自行开始架构重构、Kling Image API 接入、数据库迁移或 UI 开发。
