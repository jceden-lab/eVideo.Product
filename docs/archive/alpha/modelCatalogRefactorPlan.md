# eVideo 模型配置中心重构工程实施方案

2026-12-08（上海）｜阶段一：工程实施方案制定与设计落地规划

状态：**PLAN_READY_FOR_OWNER_REVIEW**

本版已纳入负责人最终审阅意见：修正 DPAPI 索引完整性关系、归档任务恢复边界、
ModelCapability Adapter 解析、Protocol 修改限制、SQLite 高版本保护和 loopback 注册范围，
并将阶段 A 拆为 A1/A2 独立验收门禁。

本文是实施前方案，不是实施完成记录。除本文和
[模型配置中心实施审阅记录](modelCatalogImplementationReview.md) 外，本轮未修改业务代码、
SQLite、IPC、Adapter、正式 UI 或测试代码，未调用真实模型接口，未创建任务，未上传素材，
未产生费用。

## 0. 证据与测试标识

### 0.1 事实等级

- `FACT`：可从当前源码、类型、SQL 定义或本轮只读观察直接证明。
- `INFERENCE`：由已核实的源码关系推导，但尚未通过运行态或迁移验证。
- `RECOMMENDATION`：建议方案，需负责人批准后才能实施。
- `UNKNOWN`：当前证据不足，或本轮被安全边界禁止读取。

### 0.2 测试标识

- `CURRENTLY_VERIFIED`：本轮有实际证据支持。本文仅用于材料存在性、图片审阅和源码检查。
- `PLAN_REQUIRED`：后续实施必须执行，但本轮尚未执行。
- `NOT_TESTED`：本轮明确没有执行。
- `UNKNOWN`：现有证据不足，不能判定。

测试计划一律不是测试结果。没有实际执行证据的条目不得改写成“通过”。

### 0.3 本轮基线

- `FACT`｜产品仓根：`E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product`。
- `FACT`｜分支：`codex/eVideo-V0.1.0.0`。
- `FACT`｜HEAD：`8ccaf94c92a19f1fd054f65074c3a1caedc9f9fc`。
- `FACT`｜工作树在本轮开始时非干净：16 个已修改文件、5 个未跟踪文件，暂存区为空。
- `FACT`｜本轮只读取源码、审计文档、设计图和 Git 元数据；未读取真实 API Key、
  `modelCatalog.sqlite`、`settings.json` 或用户私有项目内容。
- `NOT_TESTED`｜本轮未运行类型检查、构建、安装、数据库迁移、UI 自动化和真实桌面回归。

## 1. 结论摘要

### 1.1 当前问题

- `FACT`｜`CatalogProvider` 同时承载品牌展示、协议选择、Endpoint、凭据引用、请求参数和
  模型集合，Connection 只隐含存在。
- `FACT`｜Protocol 目前是闭集枚举 `InterfaceId` 和静态 `interfaces` 表，不是完整的
  Protocol Descriptor 与 Adapter Registry。
- `FACT`｜Model 是 Provider 的嵌套子项，没有独立持久化身份；旧模型 ID 同时被当作远端 ID。
- `FACT`｜Capability 目前只是字符串标签，参数约束散落在 TypeScript 校验、媒体 Profile、
  Kling Adapter 和前端条件分支中。

### 1.2 推荐方向

`RECOMMENDATION`：继续保留现有 Adapter、DPAPI、Kling 任务状态机和结果下载保护，以
`Protocol + Connection + Model + Capability` 作为正式逻辑边界，采用静态 Protocol
Descriptor 和 Adapter Registry，不建设动态插件机制。

`RECOMMENDATION`：SQLite 优先采用**单行版本化快照**。该选择有现有表结构和事务模型支撑，
但仍必须在阶段 A 用迁移原型、失败回滚和备份恢复证据再次确认，不能仅凭本方案直接视为
不可变结论。

`RECOMMENDATION`：默认模型采用五类统一槽位，但“已配置”不等于“可执行”。只有 Adapter
已注册且执行策略已授权的模型才能进入生产运行候选；模拟测试不得提升真实执行资格。

`RECOMMENDATION`：Adapter 优先由 `protocolId + capabilityId + Model Profile` 静态解析，
不作为普通 ModelCapability 持久字段；Connection 创建后不允许直接切换 Protocol；
归档只阻止新任务，不删除历史查询、恢复元数据和 DPAPI 索引。

## 2. 当前架构与源码事实

### 2.1 生效入口与职责边界

- `FACT`｜Windows 内测设置页只挂载 `modelCatalog`，旧 `languageModel` 和 `mediaModel`
  面板不在 `localPanels` 中。证据：
  `toonflow/apps/web/src/components/settings/index.vue:112-122`。
- `FACT`｜桌面主窗口只在 Windows x64 本机内测、非远端、非 host mode 时注册模型目录
  preload 和宿主处理。证据：`toonflow/apps/desktop/src/index.ts:178-190, 259-260,
  407-413`。
- `FACT`｜Renderer 通过随机 token、主窗口 origin 和 `evideoModelCatalog` 桥访问本机目录；
  Renderer 不直接读取 DPAPI 明文。证据：
  `toonflow/apps/desktop/src/modelCatalogBridge.ts:9-98`。
- `FACT`｜Windows 内测网关开放媒体模型读取和媒体任务接口，但仍阻断 `/api/ai`、动态
  Provider、插件安装、共享和真实文本模型入口。证据：
  `toonflow/apps/desktop/src/connection.ts:113-125`。

### 2.2 SQLite 单行快照

`FACT`｜当前数据库路径为桌面数据目录下的
`localModelCatalog/modelCatalog.sqlite`。证据：
`toonflow/apps/desktop/src/modelCatalogBridge.ts:48-58`、
`toonflow/packages/modelCatalog/catalog.ts:1`。

当前建表 SQL 为：

```sql
CREATE TABLE IF NOT EXISTS catalog (
  id INTEGER PRIMARY KEY CHECK(id=1),
  revision INTEGER NOT NULL,
  config TEXT NOT NULL,
  keys TEXT NOT NULL
);

INSERT OR IGNORE INTO catalog
VALUES (1, 0, '{"providers":[],"defaults":{}}', '{}');
```

`FACT`｜源码只设置 `PRAGMA busy_timeout = 1500`，没有显式设置
`PRAGMA journal_mode=WAL`。证据：`toonflow/apps/desktop/src/modelCatalogStore.ts:7-13`。

`UNKNOWN`｜现有用户数据库的实际 `journal_mode`。不打开真实数据库就无法确认其当前状态，
因此不得把“未显式设置 WAL”推断为“一定不是 WAL”。

`FACT`｜源码中没有模型目录专用的备份、升级快照或回滚机制。现有 updater 的备份机制
不覆盖本机模型目录，不能据此认定模型配置可恢复。

### 2.3 revision 并发控制与事务

`FACT`｜`save()` 使用 `db.transaction(...)` 包装，并调用 `save.immediate(value)`：

- 先读取当前行 revision；
- 要求请求 revision 与数据库 revision 一致，否则拒绝覆盖；
- 调用 `applyCatalogChange` 验证并生成完整 snapshot；
- 同时更新 `config`、`keys` 和 `revision + 1`。

证据：`toonflow/apps/desktop/src/modelCatalogStore.ts:14-39`。

`INFERENCE`｜在当前单进程、单个桌面宿主连接的前提下，`save.immediate`、行内 revision
比较和一次 UPDATE 可以保证目录数据与凭据密文在同一事务提交。跨进程、多窗口或外部直接
写库没有额外锁协议，不能由现有源码证明。

### 2.4 Provider ID 的持久引用

`FACT`｜`provider.id` 同时被以下位置引用：

- DPAPI 密文索引：`keys[provider.id]`；
- 默认模型引用：`{ providerId, modelId }`；
- 媒体任务请求：`request.providerId` 和 `request.modelId`；
- 项目节点/前端模型选择：通常使用 `[providerId, modelId]` 组合键；
- Kling 恢复：按当前目录中的 `provider.id` 找 Connection，再读取凭据。

主要证据：

- `toonflow/packages/modelCatalog/catalog.ts:20-30, 135-163`；
- `toonflow/apps/desktop/src/modelCatalogStore.ts:15-39`；
- `toonflow/apps/server/src/utils/media/localProviders.ts:70-79, 448-505`；
- `toonflow/apps/server/src/utils/media/tasks.ts:487-525, 535-590`；
- `toonflow/packages/nodes/videoGenerationNode/src/index.vue:331-343`。

`RECOMMENDATION`：不批量重写已有 ID。`Connection.id` 原样继承旧 `provider.id`，执行边界
暂时继续接收 `providerId` 名称，内部映射为 `connectionId`。

### 2.5 Model ID 现状

`FACT`｜当前 `CatalogModel.id` 是用户输入的模型 ID，既用于远端请求，也用于默认引用、
项目选择、任务记录和恢复。它只在所属 Provider 内去重。

`INFERENCE`｜如果直接让本地 ID 和远端 ID 长期保持相同，修改远端模型名会破坏项目、默认值
和任务引用。因此目标结构必须拆分二者。

### 2.6 DPAPI 凭据边界

`FACT`｜API Key 密文存储在 SQLite `keys` JSON，不带入 `config`，也不在 snapshot 中返回。
界面只返回 `stored | unavailable`。

`FACT`｜DPAPI 使用 `CryptProtectData` / `CryptUnprotectData` 和
`CRYPTPROTECT_UI_FORBIDDEN`，没有 `LOCAL_MACHINE`。证据：
`toonflow/apps/desktop/src/modelCredential.ts:4-38`。

`INFERENCE`｜密文与当前 Windows 用户和主机安全上下文绑定。保留相同 `provider.id` 是保留
索引的必要条件，但不保证跨用户、迁移电脑或用户配置文件损坏后仍可解密。

`RECOMMENDATION`｜凭据完整性关系固定为：

- `keys` 中每个密文索引必须对应一个存在或已归档的 Connection；
- Connection 可以没有凭据，不得强制每个 Connection 都有 Key；
- 只有 Protocol Descriptor 声明需要认证时，新建测试或新任务才检查凭据是否存在；
- 不允许出现找不到 Connection 的孤立密文索引；
- `canOpen` 是单个 Connection 的可用性状态，不是所有 Connection 的统一完整性条件；
- `canOpen=false` 必须保留索引并显示“凭据不可用”，不得自动删除或重建。

`INFERENCE`｜无 Key Connection 适用于不需要认证的本机/合成场景；真实 Kling 连接仍必须
在测试、查询或新任务前取得可解封 Key。历史任务的“可展示”不等于“可恢复查询”。

### 2.7 Kling 专属行为

`FACT`｜Kling 使用固定创建地址
`https://api-beijing.klingai.com/omni-video/kling-4.0` 和任务查询地址
`https://api-beijing.klingai.com/tasks`。配置层只接受官方固定根地址。证据：
`toonflow/packages/modelCatalog/catalog.ts:35-56, 97-126`；
`toonflow/apps/server/src/utils/media/localProviders.ts:8-11, 367-445, 473-506`。

`FACT`｜Kling 不配置自动重试；提交结果不确定时进入 `UNKNOWN`；恢复只查询原任务，不重新
提交。本地取消只停止本地等待并进入 `UNKNOWN`，不宣称远端已取消。证据：
`toonflow/apps/server/src/utils/media/localProviders.ts:261-365, 381-445`；
`toonflow/apps/server/src/utils/media/tasks.ts:535-590`。

`FACT`｜结果下载限制允许域名、HTTPS、DNS 公网地址、禁止重定向、超时、大小和 MIME。
证据：`toonflow/apps/server/src/utils/media/generation.ts:104-190`。

`RECOMMENDATION`｜重构不得重写这些行为。Protocol Descriptor 只描述入口、字段和策略；
Kling Adapter 保留请求构造、状态映射、错误映射和恢复语义。

### 2.8 loopback 的真实定位

`FACT`｜`modelCatalogLoopback.ts` 临时启动 `127.0.0.1` Bun 服务，用合成请求验证 OpenAI
Completions、OpenAI Responses 和 Anthropic Messages 的 SDK/流式路径；它不使用用户输入的
Endpoint 或 API Key。证据：
`toonflow/apps/desktop/src/modelCatalogLoopback.ts:1-82`。

`FACT`｜`loopback-image` 和 `loopback-video` 是媒体 Profile，不是生产供应商 Adapter。
当前 Windows 本机媒体执行只投影并解析 `kling-video-omni`：
`toonflow/apps/server/src/utils/media/localProviders.ts:64-79, 448-470`。

`RECOMMENDATION`：

- loopback 归入 `synthetic` 开发/测试 Adapter；
- 优先只在开发和测试构建注册，生产构建不注册 loopback Adapter；
- 不得进入正常 Windows 内测生产默认候选；
- 不得把“回环测试成功”显示成“真实供应商连接成功”；
- 不得因 UI 预览需要而开放旧动态 Provider 或真实外连。

### 2.9 旧配置链仍在源码中使用

`FACT`｜旧文本配置 `settings.customProviders` 仍被以下模块读取或写入：

- `toonflow/apps/web/src/stores/settings.ts`；
- `toonflow/apps/web/src/stores/hello.ts`；
- `toonflow/apps/web/src/pages/hello/index.vue`；
- `toonflow/apps/server/src/utils/ai/provider.ts`；
- 旧 `languageModel` 设置面板。

旧文本配置在 `CustomProvider` 内直接包含 `apiKey`、`apiUrl`、`protocol` 和 `models[]`。

`FACT`｜旧媒体配置 `settings.mediaProviderConfigs` 仍被以下模块读取或写入：

- 旧 `mediaModel` 设置面板；
- `toonflow/apps/server/src/utils/media/provider.ts`；
- `toonflow/apps/server/src/utils/media/billing.ts`；
- 多租户 Provider Adapter；
- 余额、匿名统计和 MCP 相关设置更新。

`FACT`｜Windows 本机内测 UI 隐藏旧面板，网关阻断旧 AI/动态 Provider 调用；但旧代码和
配置数据仍存在。证据：
`toonflow/apps/web/src/components/settings/index.vue:112-122`；
`toonflow/apps/desktop/src/connection.ts:113-125`。

`INFERENCE`｜当前 Windows 本机执行链以 SQLite 模型目录为主，但仓库仍存在第二套文本和媒体
配置事实源。两者不会自动迁移或双写；旧配置也可能影响非 Windows 流程、欢迎页判断或后续
版本切换。

`RECOMMENDATION`｜阶段一不迁移、不清理、不双写旧配置。兼容策略是继续保持旧链路原样读取，
Windows 本机链路继续只认 SQLite 目录，并在设置界面明确区分。未来迁移必须同时满足：

1. 已确定唯一事实源和生效顺序；
2. 旧明文凭据具有独立安全迁移方案；
3. 现有 Adapter 和目标执行授权已批准；
4. 备份、回退、跨用户凭据失败路径已验证。

## 3. 目标逻辑结构

### 3.1 Protocol Descriptor

`RECOMMENDATION`：Protocol 是静态代码描述，不进入 SQLite。

```ts
type ProtocolDescriptor = {
  id: ProtocolId;
  displayName: string;
  family: "OpenAI" | "Anthropic" | "Kling";
  endpointPolicy: EndpointPolicy;
  authMethods: AuthMethod[];
  connectionFields: FieldDescriptor[];
  capabilityIds: CapabilityId[];
  adapters: {
    id: AdapterId;
    capabilityId: CapabilityId;
    executionKind: "real" | "synthetic";
  }[];
  testStrategy: TestStrategy;
};
```

首批 Descriptor：

- `openai-completions`；
- `openai-responses`；
- `anthropic-messages`；
- `kling-video`。

Protocol 负责 API 形态、鉴权方式、Endpoint 策略、字段定义、测试策略和允许的 Adapter；
不负责持久化用户连接、模型或凭据。

### 3.2 Connection

```ts
type Connection = {
  id: string;
  name: string;
  protocolId: ProtocolId;
  endpoint: string;
  enabled: boolean;
  config: Record<string, JsonValue>;
  createdAt: number;
  updatedAt: number;
  archivedAt?: number;
  keyStatus?: "stored" | "unavailable"; // snapshot 投影，不入库
};
```

约束：

- `id` 保留旧 `provider.id` 原值；
- `credentialRef` 逻辑上等于 `id`，不重复持久化；
- Connection 创建后 `protocolId` 默认不可修改；
- 需要更换 Protocol 时，优先创建新 Connection；
- 不得通过普通 Connection 编辑请求只替换 `protocolId`；
- Endpoint 变化时，如选择保留旧 Key，保存事务必须清除旧 Key；
- `keyStatus` 是读取投影，不写入 config；
- 连接测试状态属于当前界面会话；数据库不把它写成永久健康事实；
- 归档连接保留非敏感元数据，供历史任务展示和恢复。

`RECOMMENDATION`｜如果未来确需 Protocol 转换，必须作为独立高风险操作重新批准，并一次性
校验已有模型、remoteModelId、凭据、Capability、默认引用、历史任务和恢复状态。阶段 A–E
不提供普通用户 Protocol 切换入口。

#### 3.2.1 Endpoint 与 Key 生命周期

`RECOMMENDATION`｜Connection 保存时，由 Protocol Descriptor 计算
`canonicalEffectiveEndpoint`，再比较旧值和新值的有效语义：

- 无语义规范化不触发 Key 清除，例如尾部空斜杠、scheme/host 大小写、默认端口写法；
- 影响请求目标或安全域的修改视为有效 Endpoint 变化，例如 origin、路径、查询策略或
  Descriptor 声明的租户边界；
- Protocol 不可切换，因此不存在通过换 Protocol 复用旧 Key 的路径；
- 有效 Endpoint 变化时不得保留旧 Key；
- 用户只能同时输入新 Key/重新确认凭据，或在同一事务中清除 Key；
- 旧 Key 清除、Endpoint 更新和 revision 更新必须在一个事务内完成；
- 任一操作失败时 Endpoint、Key 和 revision 全部保持原状；
- 清除后 `keyStatus` 为未设置/待确认，不能显示“已连接”。

`RECOMMENDATION`｜canonicalizer 规则属于 Protocol Descriptor 版本。修改规则时必须提供
兼容迁移，避免应用升级后把语义相同的 Endpoint 误判为变化并批量清 Key。

### 3.3 Model

```ts
type Model = {
  id: string;              // 本地稳定 ID
  connectionId: string;
  remoteModelId: string;   // 供应商实际模型 ID
  displayName: string;
  enabled: boolean;
  capabilities: ModelCapability[];
  limits?: {
    contextWindow?: number;
    maxOutput?: number;
    reasoning?: boolean;
  };
  legacy?: {
    protocolOverride?: ProtocolId;
    adapterId?: string;
  };
  createdAt: number;
  updatedAt: number;
  archivedAt?: number;
};
```

唯一性：

- `(connectionId, id)` 唯一；
- `(connectionId, remoteModelId)` 精确字符串唯一；
- 不同 Connection 可以配置相同远端模型 ID；
- 修改 `remoteModelId` 不得修改 `Model.id`；
- 迁移时旧模型 ID 同时写入 `Model.id` 和初始 `remoteModelId`，之后两者允许分离。

如果迁移发现同一 Connection 下重复 remoteModelId，必须中止迁移并保留原数据，由负责人
选择保留项；不得自动重命名、合并或丢弃。

### 3.4 Capability

`RECOMMENDATION`：Capability 分三层表达：

1. **通用 Capability Descriptor**：操作类别、通用输入槽、生命周期和状态枚举；
2. **Model Profile**：某模型/Adapter 的静态支持范围，如时长、分辨率、比例、参考槽；
3. **Protocol Adapter**：把标准请求映射到供应商协议，并执行协议专属校验。

持久化的 ModelCapability 只保存该模型的能力声明、支持子集、默认值和可选 Model Profile
标识。Adapter 默认不持久化：

```ts
type ModelCapability = {
  id: "chat" | "vision" | "image" | "video" | "transcription";
  profile?: {
    id: ProfileId;
    version: number;
  };
  settings?: {
    version: number;
    values: Record<string, JsonValue>;
  };
};
```

约束：

- `settings` 由 Capability Descriptor 的版本化 schema 校验，不接受任意 JSON；
- Kling 的创建请求、任务查询、错误映射、`UNKNOWN` 恢复不能写入通用 Capability；
- `request.other` 不得整体复制进 Model 配置；
- Image/Video 的静态支持范围可以由 Model Profile 提供，UI 只编辑允许保存的模型子集；
- Adapter 优先通过 `protocolId + capabilityId + Model Profile` 从静态 Registry 唯一解析；
- `adapterId` 不是 ModelCapability 的必需持久字段；
- 迁移时为识别旧 `adapter` 值，可暂存为只读兼容元数据，不把它当作长期用户配置；
- 新 UI 不向用户暴露内部 Adapter 选择。

`RECOMMENDATION`｜版本归属固定为：

- Capability Descriptor 的 `version` 和 settings schema 版本属于静态源码；
- Model Profile 的 `id` 和 `version` 属于静态源码；
- ModelCapability 只持久化其实际选用的 `profile.version` 和 `settings.version`；
- Adapter Registry 不复制 Capability/Profile 版本，解析时以静态 Descriptor 校验；
- 同一 ID 的低版本 settings 必须有显式升级函数；不能静默删除未知字段；
- 保存的 settingsVersion 高于当前支持版本时，整个模型目录进入只读/版本不兼容状态；
- Model Profile 高版本未知时，该 Capability 不可执行，但原始参数必须保留，不得重置为空；
- 如果低版本无法无损升级，保留原 raw 值并将 Capability 标为待迁移，不自动清空。

`RECOMMENDATION`｜只有在后续源码证明同一 `protocolId + capabilityId + Model Profile`
确实存在多个运行实现且必须按模型区分时，才允许持久化 `adapterId`。届时必须同时定义
Adapter ID 稳定规则、版本兼容和 Registry 回退策略。

如果未来保留持久化 `adapterId`，必须具备：

- 明确的持久化必要性证据，不能只为了 UI 方便；
- Adapter ID 一经保存不可因实现文件改名而改变；
- Adapter 实现版本与 ID 分离，通过显式版本字段或兼容映射处理升级；
- 旧 ID 无法解析时失败关闭，不猜测替代实现；
- 用户界面只能显示只读来源和不可用原因，不能自由选择内部 Adapter；
- Kling 等已有专属 Adapter 不因 Registry 升级改变行为。

### 3.5 Adapter Registry

`RECOMMENDATION`：Registry 是静态 TypeScript 注册表，不加载远程代码、不扫描动态插件。

注册项至少包含：

```ts
type AdapterRegistration = {
  id: AdapterId;
  protocolId: ProtocolId;
  capabilityId: CapabilityId;
  profileIds?: ProfileId[];
  executionKind: "real" | "synthetic";
  buildScope: "development" | "test" | "production";
  implementation: unknown;
  testStrategy: TestStrategy;
};
```

首批实现：

- 文本三协议继续使用现有 pi-ai Adapter；
- Kling 继续使用现有专属 Adapter；
- loopback 仅注册为 `synthetic`，优先限定在 development/test buildScope；
- 未获准执行的真实文本、生图或转写能力不得以空实现或假实现注册为生产 Adapter。

解析顺序固定为：

1. 根据 Connection.protocolId 选择 Protocol；
2. 根据 ModelCapability.id 校验能力声明；
3. 根据 Model Profile 收窄静态实现集合；
4. 由 Registry 返回唯一匹配项；
5. 无匹配或多匹配均视为不可执行配置，禁止在运行时猜测。

`FACT`｜当前 `CatalogModel.adapter` 确实影响本机媒体执行投影，因此迁移必须识别旧值。
`RECOMMENDATION`｜该旧值只用于迁移期兼容和冲突检查；迁移后不要求长期保存为新模型的
`adapterId`。Kling 的解析结果必须始终唯一落到现有 `kling-video-omni` 专属 Adapter。

### 3.6 存储位置矩阵

| 数据 | 位置 | 说明 |
| --- | --- | --- |
| Protocol Descriptor | 源码 | 静态、可版本化、不可由用户修改 |
| Adapter Registry | 源码 | 静态，不动态下载 |
| Connection 元数据 | SQLite config | 不含明文 Key |
| Model 与 Capability 配置 | SQLite config | 结构校验后保存 |
| 默认模型引用 | SQLite config | `connectionId + modelId` |
| API Key 密文 | SQLite keys | 仍以原 Connection/Provider ID 索引 |
| 连接测试中状态 | Renderer/宿主内存 | 不持久化 |
| 上次测试错误文案 | 内存或不落库 | 避免供应商错误文本进入持久配置 |
| 任务状态与恢复点 | 独立任务 JSON | 沿用现有任务状态机 |
| 任务非敏感执行快照 | 任务 JSON | 保存标签、远端 ID、Adapter 与能力版本 |
| loopback 合成结果 | 临时内存 | 不形成真实连接或执行证据 |

## 4. 旧字段映射与兼容

| 旧字段/结构 | 新结构 | 策略 |
| --- | --- | --- |
| `CatalogProvider.id` | `Connection.id` | 原值保留 |
| `CatalogProvider.name` | `Connection.name` | 原值迁移，可重命名 |
| `CatalogProvider.api` | `Connection.protocolId` | 按闭集枚举映射 |
| `CatalogProvider.baseUrl` | `Connection.endpoint` | Kling 继续固定校验 |
| `timeout/retries/headers/organization/anthropic*` | `Connection.config` | 仅保留协议允许字段 |
| `keys[providerId]` | 不变 | 不解密、不重新加密、不改索引 |
| `CatalogProvider.enabled` | `Connection.enabled` | 原值迁移 |
| `CatalogModel.id` | `Model.id` + 初始 `remoteModelId` | 二者初始相同，之后可分离 |
| `CatalogModel.name` | `Model.displayName` | 原值迁移 |
| `CatalogModel.enabled` | `Model.enabled` | 原值迁移 |
| `CatalogModel.capabilities[]` | `Model.capabilities[]` | 字符串标签升级为带配置对象 |
| `contextWindow/maxOutput/reasoning` | `Model.limits` | 原值迁移 |
| `CatalogModel.api` | `Model.legacy.protocolOverride` | 保留兼容，新 UI 隐藏，执行未消费 |
| `CatalogModel.adapter` | 迁移期 `Model.legacy.adapterId` / Profile 解析 | 仅用于兼容识别，不作为常规持久绑定 |
| `defaults[capability].providerId` | `connectionId` | 值不变，仅语义改名 |

### 4.1 `model.api`

- `FACT`｜当前只会检查协议所属 family 和地址有效性，没有发现本机模型执行链消费它。
- `UNKNOWN`｜用户现有数据中是否存在不同模型覆盖协议的情况；不得读取真实数据库确认。
- `RECOMMENDATION`｜迁移保留为遗留只读元数据；如同一 Connection 下出现不同覆盖值，迁移
  报告非敏感计数并标记待审查。后续废弃需另立兼容评估，不在本轮自动删除。

### 4.2 `adapter`

- `FACT`｜`adapter` 决定模型能否投影到本机媒体执行。
- `RECOMMENDATION`｜迁移时保留旧 `adapter` 作为非用户可见兼容元数据，再由
  `protocolId + capabilityId + Model Profile` 静态解析；Kling 模型继续唯一解析到
  `kling-video-omni`，loopback 不能获得生产默认资格。
- `RECOMMENDATION`｜Adapter 版本变化由 Registry 迁移和 Profile 版本兼容处理，不通过修改
  用户配置中的 Adapter 字符串解决。

### 4.3 `request.other`

- `FACT`｜Kling Adapter 当前从 `request.other` 读取 `featureVideoUrls`、
  `baseVideoUrl`、`resolution`、`aspectRatio`、`audioMode`、`dynamicRange`、
  `watermark` 等字段。
- `RECOMMENDATION`｜继续由 Kling Adapter 解释和校验；新模型配置只保存用户可选择的
  支持范围/default，不把所有 `other` 键塞入通用 Capability。
- `RECOMMENDATION`｜如果后续改用命名空间字段，Adapter 必须同时读取旧平铺字段一个兼容
  周期，并保存迁移测试证据。

### 4.4 静态 Model Profile

- `FACT`｜`localMediaProfiles` 是视觉/执行投影用的静态 Profile，不是已持久化的模型参数。
- `RECOMMENDATION`｜保留为代码内 Profile，并由 Capability Descriptor 校验；Model 只保存
  用户允许裁剪的支持子集和默认值，不复制完整 Protocol 行为。

## 5. SQLite 版本化迁移

### 5.1 方案判断

单行快照具备以下源码证据：

- 已有 `id=1` 约束；
- revision 与 config/keys 同事务更新；
- keys 与 config 分列保存；
- 现有界面和 Bridge 一次读取完整快照；
- 数据规模上限明确：32 个 Provider、每个 64 个模型，见
  `toonflow/packages/modelCatalog/catalog.ts:135-148`。

因此单行版本化快照是优先候选。阶段 A 需要通过以下门禁后确认：

- 旧库复制件迁移成功；
- 失败事务不改变原行；
- 备份恢复后旧版本可读；
- 模型/能力参数仍可通过 schema 校验；
- 没有因 JSON 单行导致不可接受的配置读写冲突。

如上述任一门禁失败，才重新评估规范化多表，不在无证据时提前拆表。

### 5.2 schemaVersion 权威位置

`RECOMMENDATION`：如果采用单行快照，下一版本定义为 schema v2，并增加 SQL 列：

```sql
ALTER TABLE catalog
ADD COLUMN schemaVersion INTEGER NOT NULL DEFAULT 1;
```

权威版本只来自 `catalog.schemaVersion`：

- 不把第二份 `schemaVersion` 写入 `config` JSON；
- 读取时先校验列版本，再解析 config；
- 新数据库直接创建 v2 表和 v2 config；
- 任何具备 schemaVersion 检查的应用版本遇到高于自身支持的版本时，必须进入只读/
  版本不兼容状态；
- 不认识 schemaVersion 列的历史版本不能依赖该检查，必须由 5.2.1 的数据库层围栏或更强
  隔离保护；
- 不得覆盖、不得自动降级、不得把未知结构重置为空配置；
- 停止所有写入并显示版本不兼容提示；
- 只有与当前应用明确支持的 schemaVersion 完全一致时才允许保存。

`RECOMMENDATION`｜每次写入前都在事务内复核 schemaVersion。版本检查不能只在启动时执行，
避免升级/回退工具或并发进程在运行期间改变版本。

### 5.2.1 新程序版本检查与旧程序兼容保护

`FACT`｜当前旧版 `modelCatalogStore` 的 SELECT 只读取 `revision/config/keys`，UPDATE 也只写
这三个字段，不知道未来新增的 `schemaVersion`。因此不能把“新程序会检查 schemaVersion”
当成“旧程序不会破坏 v2”。

`RECOMMENDATION`｜采用两层保护：

1. **新程序检查**：启动、读取和每次写入事务都校验精确 schemaVersion；高于支持版本时
   停止写入、保留原文件并提示版本不兼容。
2. **数据库层旧程序围栏**：v2 行增加单调递增的非敏感 `writeEpoch`，并建立 UPDATE/DELETE
   Trigger。旧程序 UPDATE 不修改 `writeEpoch`，Trigger 因此中止写入。

候选 SQL：

```sql
ALTER TABLE catalog
ADD COLUMN writeEpoch INTEGER NOT NULL DEFAULT 0;

CREATE TRIGGER IF NOT EXISTS catalogGuardUpdate
BEFORE UPDATE ON catalog
WHEN OLD.schemaVersion > 1 AND NEW.writeEpoch <= OLD.writeEpoch
BEGIN
  SELECT RAISE(ABORT, 'MODEL_CATALOG_READ_ONLY_FOR_OLDER_APP');
END;

CREATE TRIGGER IF NOT EXISTS catalogGuardDelete
BEFORE DELETE ON catalog
WHEN OLD.schemaVersion > 1
BEGIN
  SELECT RAISE(ABORT, 'MODEL_CATALOG_READ_ONLY_FOR_OLDER_APP');
END;
```

新程序每次合法保存必须在同一 UPDATE 中增加 `writeEpoch`；迁移器在 v1→v2 提交时初始化该值。
Trigger 只负责数据库层 fail-closed，不能替代新程序错误提示。

`UNKNOWN`｜旧程序在读取 v2 config 时是报错、空列表、崩溃还是其他行为，当前没有隔离运行
证据。必须使用负责人指定的实际旧版 Windows x64 程序，在隔离目录和 v2 数据库副本上验证：

- 旧程序能打开文件时的读取表现；
- 旧程序尝试保存时 Trigger 是否阻止；
- 失败后 `schemaVersion/config/keys/writeEpoch/revision` 是否逐字节逻辑不变；
- 是否触发旧程序自己的修复、重置或迁移路径。

`RECOMMENDATION`｜如果 A2 无法证明旧程序写入被可靠阻止，方案不得把 Trigger 写成保护能力；
必须改用“v2 使用新数据库文件并禁止旧程序打开”等更强隔离方案，或明确禁止旧程序访问 v2。
该替代方案尚未设计或验证，标记 `UNKNOWN`。

### 5.3 迁移前结构

```text
catalog
├─ id = 1
├─ revision
├─ config TEXT
│  └─ { providers: CatalogProvider[], defaults }
└─ keys TEXT
   └─ { [providerId]: DPAPI ciphertext }
```

### 5.4 目标结构

```text
catalog
├─ id = 1
├─ revision
├─ schemaVersion = 2
├─ writeEpoch
├─ config TEXT
│  └─ {
│       connections: Connection[],
│       models: Model[],
│       defaults: {
│         chat?, vision?, image?, video?, transcription?
│       }
│     }
└─ keys TEXT
   └─ { [connectionId]: DPAPI ciphertext }  // 原值保持
```

本阶段不新增规范化 `connections/models/capabilities` 物理表。若阶段 A 门禁失败，再提交
新的表结构方案。

### 5.5 备份

`RECOMMENDATION`：首次把 v1 迁移到 v2 前，创建独立一致性备份：

- 位置：同一本机模型目录内的专用备份文件；
- 内容：完整 SQLite，包括 `keys` 密文；
- 权限：Windows 当前用户专属 ACL，禁止其他普通用户继承访问；
- 命名：包含版本、时间和一次性迁移标识；
- 不覆盖已有备份；
- 不打印 Key、密文或用户配置正文；
- 备份目录继续受项目导出排除规则保护；
- 自动删除不属于本阶段授权，保留策略由负责人后续决定。

`RECOMMENDATION`｜备份必须使用可靠的 SQLite 一致性机制：

- 优先使用 SQLite Backup API 或 `VACUUM INTO`；
- 必须覆盖当前 WAL 中已提交但尚未 checkpoint 的数据；
- 不允许简单复制正在使用的主 `.sqlite` 文件并把它当作完整备份；
- 不得只复制主文件而遗漏 `-wal`/`-shm` 状态；
- 备份完成后在独立连接执行 `PRAGMA integrity_check` 或等价只读校验；
- 校验失败不得开始迁移。

`RECOMMENDATION`｜备份路径必须解析并确认位于应用数据目录，不得位于源码仓库、项目工作区
或用户可选的任意源码路径。创建前验证：

- 目标目录存在且属于应用数据目录；
- Windows 当前用户 ACL 设置成功，目录和文件不继承宽泛写权限；
- 目标文件不存在；已存在时生成新名称，不覆盖；
- 可用磁盘空间满足备份和临时 WAL 需要；
- SQLite Backup API/`VACUUM INTO` 返回成功；
- 备份文件可独立打开并通过完整性校验。

任一条件失败时，停止迁移并保留原数据库和原备份，不自动删除失败文件或旧备份。

`FACT`｜当前源码没有上述备份实现，因此这是阶段 A 的新增门禁，不是既有能力。

`UNKNOWN`｜当前源码没有既有备份机制或备份保留规范，最终文件名、保留数量和清理责任需在
阶段 A 实施前由负责人确认。

### 5.6 迁移事务

`RECOMMENDATION`：

1. 只读探测表结构和 `schemaVersion`；
2. v1 时先完成一致性备份并验证备份可打开；
3. `BEGIN IMMEDIATE`；
4. 再次读取版本，确认未发生并发迁移；
5. 解析旧 config，不解析或解密 keys 内容；
6. Provider → Connection；
7. 嵌套 Model → 独立 Model；
8. 旧模型参数映射为 Capability settings v1，并为已知 Adapter 选择静态 Profile 版本；
9. 旧 defaults 的 `providerId` 改写为 `connectionId`，模型 ID 保持迁移值；
10. 重建并校验默认项资格，记录被清空项的非敏感类别；
11. 校验 connection/model/default 引用、唯一性、settings/profile 版本和数量，并确认每个
    Key 索引都能解析到
    有效或归档 Connection；
12. UPDATE `schemaVersion=2`、`writeEpoch`、config 和 revision；
13. 创建/校验旧程序写入保护 Trigger；
14. 提交并重新读取验证。

任一步失败：ROLLBACK，保留 v1 原行和原 keys。不得在失败时部分重写 JSON。

### 5.7 旧版本恢复

`RECOMMENDATION`：升级成功后如需回退到旧应用，停止应用并恢复迁移前备份；不要用旧代码
直接写 v2 行。

禁止：

- 在 v2 已写入后，用旧快照覆盖 config 但保留新 revision；
- 只恢复 config 不恢复 keys；
- 通过删除表或记录尝试“重新迁移”；
- 在未备份时执行破坏性修复。

`PLAN_REQUIRED`：验证 v2 迁移后用旧版本程序打开备份可以正常读取原 Provider、模型和
DPAPI 状态。

### 5.8 重复迁移

- `schemaVersion=2` 时不再次执行 v1 转换；
- 读取后执行 schema 校验和引用校验；
- 不应因版本已更新而增加 revision；
- 残留迁移标记不能覆盖用户配置；
- 若发现 v2 结构无效，停止保存并提示恢复备份，不自动猜测修复。

`RECOMMENDATION`｜高于当前支持版本的数据库不得被迁移器“尝试修复”。旧应用或旧迁移器
必须关闭写入能力，保留原文件并提示使用匹配版本；只有新版本可以显式迁移。

### 5.9 一致性校验

迁移前后至少比较：

- Connection 数量与该旧 Provider 数量；
- 每个 Connection 的模型数量；
- 全量 `connectionId + modelId` 集合；
- 默认类型与引用是否仍能解析；
- 每个 `keys` 索引必须对应一个有效或归档 Connection；
- Connection 可以没有 Key；
- 认证协议的新任务/测试前必须有可解封凭据；
- 不允许孤立 Key；
- 逐 Connection 记录 `canOpen`，但不要求所有 Connection 都可解封；
- `schemaVersion`、`writeEpoch`、config 和 revision 同步提交；
- 旧程序围栏 Trigger 存在且行为符合 A2 证据；
- revision 单次递增；
- 无明文 Key 进入 config、日志或迁移报告。

`PLAN_REQUIRED`：只使用临时数据库和合成密文执行上述验证；不读取真实数据库。

## 6. 删除、归档与历史任务

### 6.1 软删除

`RECOMMENDATION`：默认删除动作是归档：

- `enabled=false`；
- 写入 `archivedAt`；
- 正常列表隐藏，历史筛选可显示；
- 保留 Connection、Model、Capability 和 DPAPI 索引；
- 不自动改写项目节点、旧任务或默认引用。

默认引用受影响时，必须在同一事务清除并事先列出类别。不得自动切换到其他模型。

归档/禁用默认项的统一规则：

1. 提交前计算受影响的 Chat、Vision、Image、Video、Transcription 默认槽位；
2. 明确展示 Connection、Model 和槽位，用户取消则全部保持不变；
3. 用户确认后，在同一 SQLite 事务中执行归档/禁用和默认引用清除；
4. 不静默替换为其他模型，清除后的槽位显示“待重新选择”；
5. 事务任一步失败时，归档状态、默认引用、revision 和凭据保持原状。

### 6.2 归档后的新任务与历史任务

`RECOMMENDATION`｜归档不是任务数据清除，也不是恢复能力删除。规则固定为：

- 禁用或归档 Connection 不得创建新任务；
- 禁用或归档 Connection 不得启动新的连接测试或生成；
- 历史任务仍允许查询、展示、核对状态和查看已有结果；
- 原任务恢复只在凭据可解封、原 checkpoint 完整且远端任务可查询时允许；
- 恢复只能查询原远端任务，不得重新提交生成请求；
- 恢复不得改变原任务 ID、providerTaskId 或 externalTaskId；
- 凭据不可用时进入明确的“凭据不可用 / 待核对”状态，不自动重试、不新建替代任务；
- 归档不得删除恢复所需的非敏感元数据和 DPAPI 索引；
- 只有完成中的任务、用户明确核对或未来独立清理策略才能改变这些记录。

`RECOMMENDATION`｜新任务、历史展示和历史恢复使用三个独立解析入口，禁止复用同一个
“Provider 查找”函数：

1. **新任务执行解析**：只接受启用、未归档、Connection/Model/Capability 资格满足、Adapter
   已注册且执行已授权的配置；不允许回退到归档项。
2. **历史任务展示解析**：只读取任务快照、当前/归档 Connection 的非敏感元数据和 Model
   标签；不需要 Key，不要求远端可查询。
3. **历史任务恢复解析**：允许读取归档 Connection 和原任务 checkpoint，但必须同时满足
   凭据可解封、原 providerTaskId/externalTaskId 完整、远端任务仍可查询。

历史恢复不得：

- 重新提交生成请求；
- 临时把归档 Connection 改为启用以绕过新任务限制；
- 修改原任务 ID、远端任务 ID 或 checkpoint；
- 在恢复失败后自动创建替代任务；
- 因恢复可用而恢复该 Connection 的新任务资格。

Kling `UNKNOWN` 的恢复路径固定为：

1. 从原任务 checkpoint 读取 providerTaskId；没有时使用 externalTaskId；
2. 使用归档 Connection 的 DPAPI 索引解封 Key；
3. 只发送 `GET /tasks?task_ids=...` 或原方案允许的
   `GET /tasks?external_task_ids=...`；
4. 不发送创建任务请求，不增加自动重试次数；
5. Key 不可解封、checkpoint 不完整或远端不可查询时，保持 `UNKNOWN`/待核对并附明确原因；
6. 用户只能核对原任务，不能从该入口重新生成。

`RECOMMENDATION`｜建议把恢复可用性作为任务状态投影，而不是改写历史任务 ID：

- `available`：归档配置、凭据和原 checkpoint 均可用，可查询原任务；
- `credentialUnavailable`：索引仍在但 DPAPI 不可解封；
- `metadataIncomplete`：缺少远端任务 ID 或必要 checkpoint；
- `remoteNotQueryable`：协议无法再查询原远端任务。

具体任务主状态仍沿用现有枚举。Kling 凭据不可用时继续显示 `UNKNOWN`/待核对语义，并附
“凭据不可用，不能自动核对或重提”，不得自行映射为成功、失败或已取消。

### 6.3 未终态任务保护

以下状态视为不能物理删除：

- `submitted`；
- `running`；
- `reconciling`；
- `unknown`；
- `interrupted`；
- 具有可恢复 checkpoint 的其他非终态。

`FACT`｜当前本机 Provider 解析依赖 SQLite 目录中仍存在连接、模型和可解密 Key；删除配置后
任务恢复请求会失败。证据：
`toonflow/apps/server/src/utils/media/localProviders.ts:448-459`。

`RECOMMENDATION`：

- Connection 删除前扫描相关本机任务的非敏感 providerId；
- Model 删除前检查当前及历史模型引用；
- 有未终态任务时禁止物理删除；
- 已归档配置仍允许查看历史任务，并在凭据和原状态满足时恢复查询；
- 归档保留 DPAPI 索引，不因列表隐藏而删除 Key；
- 密钥不可解密时显示“凭据不可用”，不重新提交。

### 6.4 历史任务快照

`FACT`｜当前任务来源记录包含 `providerId`、`modelId` 和 Adapter checkpoint，但没有稳定保存
连接显示名、模型显示名、remoteModelId 或能力版本。

`RECOMMENDATION`｜执行快照按阶段落地：

- 阶段 A：定义快照类型、schema 和旧任务缺快照时的兼容读取；不改变任务提交链路；
- 阶段 C：新任务创建时写入非敏感执行快照；
- 阶段 E：验证写入、历史展示、旧任务兼容和恢复读取。

新任务执行快照：

```ts
type ExecutionSnapshot = {
  connectionId: string;
  modelId: string;
  remoteModelId: string;
  connectionLabel: string;
  modelLabel: string;
  protocolId: ProtocolId;
  adapterId: AdapterId;
  capabilityVersion: string;
};
```

`INFERENCE`｜快照中的 `adapterId` 是任务提交时由 Registry 解析出的审计值，不是
ModelCapability 的常规持久配置；它用于解释历史任务当时使用的实现，不参与用户自由选择。

旧任务没有快照时：

- 能解析当前或归档配置则投影显示；
- 无法解析时显示原 ID；
- 显示“配置已归档或不可用”；
- 不推测供应商、模型或费用；
- 恢复仍以原任务 checkpoint 和原供应商任务 ID 为准。

### 6.5 物理删除准入

`RECOMMENDATION`：物理删除不是常规 UI 动作。只有全部满足时才可另行设计：

1. 无默认引用；
2. 无当前或历史任务依赖；
3. 所有历史任务已有不可变执行快照；
4. 无待审查或可恢复 `UNKNOWN` 任务；
5. 用户明确确认影响范围；
6. 有备份与恢复演练证据；
7. 负责人单独批准清理策略。
8. 如果物理删除 Connection，必须在同一事务处理对应 Key 索引，不得留下孤立 Key；
   历史任务仍需凭据时只能保留归档 Connection，不得物理删除。

如果缺少跨项目引用索引，不能声称已扫描所有项目；应保留 ID 并使用“不可用”状态，不能
为了清理界面而破坏历史可追溯性。

## 7. 默认模型与执行资格

### 7.1 五类默认槽位

保留现有五类能力：

- `chat`；
- `vision`；
- `image`；
- `video`；
- `transcription`。

默认引用为 `{ connectionId, modelId }`。保存前验证、保存时事务复核、删除/禁用时显式清除
受影响项。

归档/禁用时的影响计算、确认、同事务清除、失败回滚和“待重新选择”状态，统一遵循
第 6.1 节规则；默认模型页不得自行采用“自动替换”或分步保存。

### 7.2 状态分层

每个 ModelCapability 的资格独立计算：

1. `configured`：配置已保存；
2. `declared`：模型声明该 Capability；
3. `registered`：存在匹配的 Adapter；
4. `authorized`：当前产品策略/网关允许执行；
5. `runtimeAvailable`：当前能否连通或成功处理，动态状态；
6. `defaultEligible`：前四项均满足，且 Connection/Model 启用。

默认下拉只列 `defaultEligible` 且未归档的模型。`runtimeAvailable` 不作为永久存储事实；
测试失败或未测试不应删除默认值，但界面要提示当前状态。

### 7.3 当前现实

| 能力 | 当前可执行现实 | 默认项处理 |
| --- | --- | --- |
| Chat | 文本 Adapter 在仓库存在，但 Windows 本机 `/api/ai` 被阻断 | 可配置槽位；无授权候选时显示不可用 |
| Vision | 同上，多个节点可引用文本协议视觉能力 | 可配置槽位；不开放网关 |
| Image Generation | 本机目录只有 loopback Profile，不是生产 Adapter | 显示暂无生产可用模型 |
| Video Generation | Kling 具备受控真实 Adapter | 可进入默认候选，仍以真实执行策略为准 |
| Transcription | 当前使用浏览器 Web Speech ASR；没有模型目录 Adapter | 默认槽位保留，显示无目录执行模型 |

### 7.4 节点选择兼容

`FACT`｜节点当前通常在空配置时优先使用上次本地选择，否则选择返回列表第一项。

`RECOMMENDATION`：

- 有默认值且满足资格时，空配置优先默认；
- 已有项目显式选择保持不变；
- 默认模型不可用时不静默换到其他模型；
- 项目刷新或配置中心变更不批量重写节点；
- 无生产资格的模型不进入节点可执行列表。

## 8. 新版 UI 落地规划

### 8.1 共同约束

四张设计图决定：

- 设置弹窗内的侧栏与内容层级；
- “模型”下的三页结构；
- 连接表格、模型表格和右侧编辑抽屉；
- 字体、颜色、间距、按钮和状态信息的视觉方向。

源码和 Descriptor 决定：

- 实际字段；
- 参数选项和校验；
- Endpoint 策略；
- Capability 资格；
- 状态来源；
- Kling 固定行为。

不得：

- 扩大全局设置弹窗或改变全局视觉体系；
- 实现 API Key 明文显示；
- 让用户把 Kling Endpoint 改为任意域名；
- 使用设计图样例模型 ID 代替真实远端 ID；
- 为了“满页”展示模拟数据；
- 为尚未实现的生图、转写制造可执行按钮。

### 8.2 模型连接

页面结构：

- 顶部“模型连接”；
- 新增连接按钮；
- 表格列出名称、协议、Endpoint、状态、模型数、操作；
- 右侧抽屉编辑连接名称、协议、Endpoint、凭据动作和协议字段。

交互：

- 协议选择来自 Descriptor；
- Endpoint 字段按 endpointPolicy 决定可编辑或只读；
- API Key 只允许“保留/替换/清除”，不回显；
- 测试状态仅代表当前会话，显示测试中、成功、失败、未测试及说明；
- “删除”先归档；
- 存在未终态任务时禁止物理删除。

### 8.3 模型目录

页面结构：

- 顶部统计；
- 搜索名称/模型 ID/远端 ID；
- 连接、能力、状态筛选；
- 表格列出显示名、远端模型 ID、所属连接、能力、启用状态、编辑/更多；
- 新增模型抽屉。

分页/窄窗策略：

- 不增加全局弹窗宽度；
- 表格在窄窗使用横向局部滚动或转为分组行；
- 操作按钮保持固定尺寸，不用文字挤压图标；
- 长 Endpoint、模型 ID 可换行；
- 键盘焦点和 Esc 行为保持可用。

### 8.4 新增/编辑模型

- 连接来自可用 Connection；
- 本地显示名与 remoteModelId 分离；
- 本地 `Model.id` 编辑后不可随意更换；新增时内部生成；
- 已有 Connection 的 Protocol 字段只读，变更引导新建 Connection；
- 能力多选；
- 每个能力使用 Descriptor 和 Model Profile 渲染动态字段；
- 参数保存前按 schema 校验；
- 协议专属字段由 Adapter 决定，不出现在通用表单；
- 切换所属 Connection 后重新校验能力、Profile 和 Registry 解析；
- 停用或删除前显示受影响的默认项。

### 8.5 默认模型

- 五类槽位全部显示；
- 每个槽位列出“连接 / 模型 / 远端 ID”；
- 无可资格模型时显示原因：未配置、能力未声明、Adapter 未注册、执行未授权、
  运行时不可用；
- 未配置不使用空泛成功提示；
- 说明“修改后只影响后续新任务，不改历史任务”；
- 归档/禁用确认清除后，受影响槽位显示“待重新选择”，不自动选择替代项；
- 保存使用 revision 事务，失败保留当前选择并提示重新读取。

### 8.6 设计图差异处理

1. `01-model-connections.png`：保留连接表与右侧抽屉布局；去掉 API Key 显示/隐藏样例，
   Kling Endpoint 改为固定只读，删除改为归档优先。
2. `02-model-catalog.png`：保留统计、搜索和筛选；实际字段以 Model/Remote ID 和资格状态
   为准，不使用设计稿模拟数据。
3. `03-model-editor.png`：保留基本信息、连接、能力多选和动态参数层级；参数值使用 Kling
   Adapter 的真实范围，不采用图中的固定示例值。
4. `04-default-models.png`：保留五类默认槽位和连接说明；无生产 Adapter 的类别显示不可用，
   不显示成可执行。

## 9. 实施阶段

### A. 数据模型、SQLite 迁移、兼容层

阶段 A 分为两个强制门禁子阶段。A1/A2 均完成后必须分别提交独立验收报告，等待负责人
批准；在此之前不得进入正式产品数据层改造。本方案修订不构成阶段 A 实施授权。

#### A1. 新类型、Schema、迁移原型和合成数据测试

**范围**

- 冻结 v2 类型、schemaVersion 权威位置和引用约束；
- 建立迁移原型，只作用于临时数据库和合成快照；
- 验证 Connection 可无 Key、Key 索引不得孤立；
- 验证 Model.id/remoteModelId 唯一性和默认引用；
- 验证 Protocol 不可直接切换的类型/服务约束；
- 验证 Adapter 解析不依赖常规持久化 adapterId。
- 定义旧程序写入围栏 Trigger 和 `writeEpoch` 的原型 schema。

**验收**

- 合成 v1 数据可生成 v2 快照；
- 合成数据覆盖无 Key Connection、认证 Connection、归档 Connection、孤立 Key；
- 迁移原型不读取真实数据库；
- 形成 A1 独立验收报告并等待负责人批准。

#### A2. 隔离副本迁移、失败回滚、备份恢复、DPAPI 合成验证

**范围**

- 使用临时 SQLite 副本和可靠 SQLite 备份机制；
- 验证应用数据目录边界和 Windows 当前用户专属 ACL；
- 覆盖 WAL 中已提交数据的备份一致性；
- 覆盖备份创建失败、磁盘不足、目标冲突和验证失败时停止迁移；
- 执行迁移成功、迁移失败、重复打开、高版本拒绝写入；
- 执行旧程序读取迁移前备份；
- 使用负责人指定的实际旧版 Windows x64 程序访问 v2 临时副本，验证读取和写入行为；
- 使用合成 DPAPI 字符串验证保留索引和无 Key/归档行为。

**验收**

- 备份通过完整性检查；
- 备份位于应用数据目录且 ACL 符合要求；
- 备份失败、磁盘不足、目标冲突或验证失败时迁移不开始；
- 失败迁移保持原行、revision 和 keys 不变；
- 高 schemaVersion 拒绝写入且不重置配置；
- 旧程序可读取备份；
- 旧程序对 v2 副本的任何保存尝试均被阻止，失败后数据保持原状；
- 如果旧程序保护无法被实际验证，A2 判定失败，不得进入正式数据层改造；
- 合成凭据结果符合索引关系；
- 形成 A2 独立验收报告并等待负责人批准。

#### A. 正式数据层改造（仅 A1/A2 批准后）

**范围**

- 新 Catalog v2 类型和 schema 校验；
- schemaVersion、备份、迁移、只读兼容投影；
- Connection/Model 稳定 ID、软删除字段、默认引用；
- 任务执行快照类型和旧任务兼容读取，不改变任务提交链路；
- 旧 `model.api`、`adapter` 和 keys 映射。

**涉及模块**

- `toonflow/packages/modelCatalog/catalog.ts`；
- `toonflow/apps/desktop/src/modelCatalogStore.ts`；
- 必要时新增小驼峰命名的迁移模块；
- `toonflow/apps/desktop/src/modelCatalogBridge.ts`；
- `toonflow/packages/modelCatalog/host.ts`；
- `toonflow/apps/server/src/utils/media/tasks.ts` 的兼容读取；阶段 A 不写新快照。

**依赖**

- A1/A2 独立验收报告均获负责人批准；
- 负责人确认单行 v2 候选；
- 本地备份路径和保留策略；
- 旧任务快照兼容字段批准。

**数据风险**

- ID 改写导致默认、项目、DPAPI 或任务失配；
- keys 被错误解密、重新加密或遗漏；
- 迁移只更新部分 JSON；
- 更高版本被旧代码覆盖。

**验收**

- A1/A2 报告中的门禁全部通过；
- 旧库临时副本迁移通过；
- 新库直接初始化 v2；
- revision 单次增加；
- 每个 Key 索引对应有效或归档 Connection，允许无 Key Connection，不允许孤立 Key；
- 失败事务无部分写入；
- 备份恢复后旧版本可读；
- 任务快照兼容旧记录。

**回滚**

- 提交前自动 rollback；
- 提交后停止应用并恢复迁移前备份；
- 不用旧程序直接写 v2。

**负责人确认点**

- 单行快照门禁结果；
- 备份保留策略；
- `model.api` 遗留兼容的保留/废弃；
- 软删除字段命名和历史任务快照范围；
- A1/A2 验收报告批准。

### B. Protocol Descriptor、Adapter Registry

**范围**

- 静态描述四种现有协议；
- 注册 OpenAI、Anthropic、Kling 和 synthetic Adapter；
- 建立 endpoint、auth、capability、test 和 executionKind 元数据；
- 由 `protocolId + capabilityId + Model Profile` 解析 Adapter；
- loopback 只在 development/test buildScope 注册；
- Kling 继续通过现有实现，不重写高风险请求/恢复代码。

**涉及模块**

- `toonflow/packages/modelCatalog/catalog.ts`；
- 必要时新增 Descriptor/Registry 小驼峰模块；
- `toonflow/packages/modelCatalog/media.ts`；
- `toonflow/apps/desktop/src/modelCatalogLoopback.ts`；
- `toonflow/apps/server/src/utils/media/localProviders.ts` 的分配入口。

**依赖**

- 阶段 A 的类型稳定；
- A1/A2 报告和阶段 A 门禁已获负责人批准；
- 执行授权范围不变。

**数据风险**

- 把 loopback 错标为真实 Adapter；
- 协议字段和 UI 字段再次分散；
- Kling Endpoint 或恢复语义被泛化破坏。

**验收**

- 所有协议可静态枚举；
- Adapter 只能由 Registry 解析；
- synthetic 与 real 标识不可混淆；
- 常规 ModelCapability 不要求持久化 adapterId；
- 多匹配或无匹配时拒绝执行，不猜测；
- loopback 不在生产构建注册，也不进入生产默认候选；
- Kling 固定 Endpoint、无重试和 `UNKNOWN` 不变；
- 未注册协议不能保存为执行模型。

**回滚**

- 保留旧实现文件作为门面；
- 通过切换 Registry 映射回旧分配路径；
- 不改写持久化 ID。

**负责人确认点**

- 四种 Protocol 的显示名称和字段；
- loopback 仅在 development/test buildScope 注册；
- 现有文本 Adapter 的授权状态文案。

### C. Connection、Model、Capability 管理

**范围**

- 独立 CRUD 变更类型；
- 凭据保留/替换/清除；
- 无 Key Connection 的合法状态；
- 认证协议在测试/新任务前的凭据检查；
- Connection 创建后 Protocol 不可直接修改；
- 软删除；
- 唯一性和引用校验；
- 默认项事务更新；
- 新任务创建时写入非敏感执行快照；
- 任务/配置引用保护。

**涉及模块**

- `toonflow/packages/modelCatalog/catalog.ts`；
- `toonflow/apps/desktop/src/modelCatalogStore.ts`；
- `toonflow/apps/desktop/src/modelCatalogBridge.ts`；
- `toonflow/apps/server/src/utils/media/localProviders.ts`；
- `toonflow/apps/server/src/utils/media/tasks.ts`。

**依赖**

- A 的 schema/兼容层；
- B 的 Registry；
- 任务引用查询入口。

**数据风险**

- 改名/删除破坏默认或任务；
- Endpoint 改变后旧 Key 被发往新服务；
- Protocol 直接切换导致旧模型、凭据和历史任务失配；
- 混合协议遗留模型被错误归一；
- 并发编辑覆盖。

**验收**

- 所有 CRUD 均走 revision；
- 同一 Endpoint 变更清除旧 Key；
- 无 Key Connection 可保存，但认证协议不能新建测试或任务；
- 孤立 Key 被拒绝并报告；
- Connection 的 protocolId 在创建后只读；
- 归档 Connection 不能创建新任务，但历史任务可展示；
- 归档配置和 DPAPI 索引仍能解析历史任务；
- 未终态任务禁用物理删除；
- 同 Connection remoteModelId 冲突被拒绝；
- 不同 Connection 同远端 ID 可用。
- 新任务记录包含执行快照；旧任务无需补写。

**回滚**

- 新操作类型可回退到旧 Bridge 读取兼容投影；
- schema 不降级，应用回退依赖备份；
- 软删除记录可取消归档。

**负责人确认点**

- 归档 UI 与物理清理入口；
- Protocol 变更采用新建 Connection 的交互口径；
- 删除时受影响节点的提示方式；
- 凭据不可解锁时的恢复文案。

### D. 模型配置中心 UI、默认模型

**范围**

- 三页设置视图；
- Connection 抽屉；
- Model 目录和模型编辑器；
- 默认模型页；
- Descriptor 驱动参数与资格状态；
- 节点默认选择消费。

**涉及模块**

- `toonflow/apps/web/src/components/settings/index.vue`；
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/*`；
- `toonflow/packages/modelCatalog/catalog.ts`；
- `toonflow/packages/modelCatalog/media.ts`；
- 需要消费默认值的节点。

**依赖**

- A/B/C API 稳定；
- 四张设计图最终视觉确认；
- 默认资格规则批准。

**数据风险**

- UI 写回旧字段导致 schema 分叉；
- 删除/停用未列影响；
- 按设计图创造非真实能力；
- 窄窗表格操作不可用。

**验收**

- 四页核心状态可键盘操作；
- 1366×768、125% 和窄窗无横向页面溢出；
- API Key 无明文；
- Kling Endpoint 只读；
- Connection Protocol 在编辑态只读；
- loopback 不显示为真实连接或生产默认候选；
- 默认项只显示有资格模型；
- 无资格类别显示具体原因；
- 已有项目引用不被静默修改。

**回滚**

- 保留旧设置面板挂载开关；
- 可通过应用版本回退恢复旧 UI；
- 数据层回退仍依赖备份。

**负责人确认点**

- 最终视觉签字；
- “暂无可用执行模型”的展示口径；
- 默认模型修改对后续任务的文案。

### E. 回归验证、交付

**范围**

- 类型检查、构建、桌面启动；
- 临时数据库迁移回归；
- DPAPI 合成回归；
- UI 回归；
- Kling 合成协议与任务恢复回归；
- 执行快照写入、展示、旧任务兼容和恢复读取；
- 文档、证据与限制说明。

**依赖**

- A–D 全部完成；
- 固定 Bun/构建工具来源；
- 隔离 Windows x64 开发机；
- 软测提供临时配置和合成输入。

**数据风险**

- 使用真实用户配置或真实 Key；
- 把编译通过当成安装或运行证明；
- 把 mock 当成真实供应商证据；
- 干净机和安装状态被误报。

**验收**

- 只使用临时/合成数据；
- 网络边界可核对；
- 旧库/新库/失败迁移均有记录；
- Kling 无真实调用且 `UNKNOWN` 不重提；
- 新任务快照存在且不含密钥；旧任务仍可展示和恢复；
- UI 与任务回归有实际观察证据；
- 未测、阻断和 `UNKNOWN` 原样保留。

**回滚**

- 代码回退到 A 阶段前；
- 若 schema 已升级，恢复备份；
- 不执行未经批准的真实供应商回退测试。

**负责人确认点**

- 验收环境；
- 是否允许真实 Kling 前置测试另行批准；
- 安装/升级/卸载和干净机是否纳入本轮。

## 10. 测试计划

### 10.1 数据与迁移

| 编号 | 场景 | 状态 | 预期 |
| --- | --- | --- | --- |
| DB-01 | 新数据库初始化 | `PLAN_REQUIRED` | 创建 v2 schema，零 Provider，默认空 |
| DB-02 | v1 多 Provider/多模型迁移 | `PLAN_REQUIRED` | ID、数量、默认引用保持 |
| DB-03 | 重复打开已迁移库 | `PLAN_REQUIRED` | 不重复迁移，不增加 revision |
| DB-04 | 迁移中语法/引用失败 | `PLAN_REQUIRED` | 事务回滚，原行不变 |
| DB-05 | 备份恢复后旧版本读取 | `PLAN_REQUIRED` | Provider、模型和 DPAPI 状态可读 |
| DB-06 | 未知更高 schemaVersion | `PLAN_REQUIRED` | 停止写入、提示版本不兼容、不降级、不重置为空 |
| DB-07 | 同连接 duplicate remoteModelId | `PLAN_REQUIRED` | 中止并给出非敏感冲突报告 |
| DB-08 | 不同连接同 remoteModelId | `PLAN_REQUIRED` | 允许并独立引用 |
| DB-09 | WAL 中有已提交未 checkpoint 数据时备份 | `PLAN_REQUIRED` | Backup API/`VACUUM INTO` 生成的备份包含一致数据 |
| DB-10 | 旧程序读取迁移前备份 | `PLAN_REQUIRED` | 原 Provider、模型、默认和凭据状态可读 |
| DB-11 | 当前用户 ACL 设置失败 | `PLAN_REQUIRED` | 不创建可迁移备份，迁移不开始 |
| DB-12 | 磁盘空间不足 | `PLAN_REQUIRED` | 迁移停止，原数据库保持原状 |
| DB-13 | 备份目标文件冲突 | `PLAN_REQUIRED` | 不覆盖、不删除，改用新名称或停止迁移 |
| DB-14 | 备份完整性验证失败 | `PLAN_REQUIRED` | 不开始迁移，保留原数据库和旧备份 |
| DB-15 | 实际旧版程序读取 v2 副本 | `PLAN_REQUIRED` | 记录真实读取表现；不得据此假设安全 |
| DB-16 | 实际旧版程序保存 v2 副本 | `PLAN_REQUIRED` | Trigger 阻止写入，schema/config/keys/revision 不变 |
| DB-17 | 旧版程序保护不可证明 | `PLAN_REQUIRED` | A2 失败；改用更强隔离或禁止旧程序打开 |

### 10.2 凭据

| 编号 | 场景 | 状态 | 预期 |
| --- | --- | --- | --- |
| SEC-01 | 合成 Key DPAPI 往返 | `PLAN_REQUIRED` | 解封值与合成原文一致 |
| SEC-02 | 迁移后保留 provider.id | `PLAN_REQUIRED` | 原索引仍可解析；`canOpen` 逐连接记录 |
| SEC-03 | snapshot/日志/任务 JSON | `PLAN_REQUIRED` | 不出现明文或密文 |
| SEC-04 | 有效 Endpoint 改变 | `PLAN_REQUIRED` | 原子清除旧 Key 并要求重新确认，不发往新地址 |
| SEC-05 | 不同 Windows 用户 | `UNKNOWN` | 需隔离用户环境；不得用真实 Key |
| SEC-06 | 用户新输入的 Key 生命周期 | `PLAN_REQUIRED` | Renderer 保存后不持有明文 |
| SEC-07 | 无 Key Connection | `PLAN_REQUIRED` | 可迁移/保存；非认证协议可用，认证协议阻止新任务 |
| SEC-08 | 孤立 Key 索引 | `PLAN_REQUIRED` | 迁移中止或明确拒绝保存，不静默删除 |
| SEC-09 | 归档 Connection 的 Key | `PLAN_REQUIRED` | 索引和密文保留，逐连接 `canOpen` 状态不变 |
| SEC-10 | 单个 `canOpen=false` | `PLAN_REQUIRED` | 只标记该连接不可用，不判整个目录完整性失败 |
| SEC-11 | 尾部斜杠/默认端口/主机大小写变化 | `PLAN_REQUIRED` | canonical endpoint 相同，不误清 Key |
| SEC-12 | origin/path 等有效语义变化 | `PLAN_REQUIRED` | 同事务清除 Key，不保留旧凭据 |
| SEC-13 | Endpoint/Key 更新事务失败 | `PLAN_REQUIRED` | Endpoint、Key、revision 全部保持原状 |

### 10.3 Connection、Model、Capability

| 编号 | 场景 | 状态 | 预期 |
| --- | --- | --- | --- |
| CRUD-01 | 多 Connection | `PLAN_REQUIRED` | 独立 Endpoint、Key 和模型 |
| CRUD-02 | 同 Connection 多 Model | `PLAN_REQUIRED` | 独立启停、能力和编辑 |
| CRUD-03 | Model 多 Capability | `PLAN_REQUIRED` | 每项独立参数校验 |
| CRUD-04 | 已有 Connection 修改 Protocol | `PLAN_REQUIRED` | 普通编辑拒绝，提示新建 Connection |
| CRUD-05 | revision 冲突 | `PLAN_REQUIRED` | 拒绝覆盖，保留草稿提示重读 |
| CRUD-06 | 归档 Connection/Model | `PLAN_REQUIRED` | 正常列表隐藏，历史仍可解析 |
| CRUD-07 | 同模型 ID 重命名远端 ID | `PLAN_REQUIRED` | 本地引用稳定 |
| CRUD-08 | Adapter 静态解析 | `PLAN_REQUIRED` | 由 Protocol/Capability/Profile 唯一解析，无持久 adapterId 也可执行 |
| CRUD-09 | 低版本 Capability settings | `PLAN_REQUIRED` | 通过显式迁移升级，未知字段不被静默删除 |
| CRUD-10 | 高版本 Capability settings/Profile | `PLAN_REQUIRED` | 停止保存或标记不可执行，原始参数保留 |
| CRUD-11 | 无法无损升级的参数 | `PLAN_REQUIRED` | 保留 raw 值并标记待迁移，不重置为空 |

### 10.4 删除与历史任务

| 编号 | 场景 | 状态 | 预期 |
| --- | --- | --- | --- |
| TASK-01 | 有 active/unknown 任务删除连接 | `PLAN_REQUIRED` | 阻止物理删除 |
| TASK-02 | 归档/禁用被默认引用的 Connection/Model | `PLAN_REQUIRED` | 先列影响；确认后同事务归档/禁用并清默认；失败全部保持原状 |
| TASK-03 | 删除被历史任务引用的模型 | `PLAN_REQUIRED` | 优先归档，不丢历史快照 |
| TASK-04 | 旧任务无快照 | `PLAN_REQUIRED` | 显示 ID/归档状态，不猜测 |
| TASK-05 | 归档后查询/恢复 | `PLAN_REQUIRED` | 原任务 ID 仍可核对，不重新提交 |
| TASK-06 | 归档 Connection 新建任务 | `PLAN_REQUIRED` | 明确阻止，不创建远端任务 |
| TASK-07 | 归档后凭据不可用 | `PLAN_REQUIRED` | 历史可展示；进入不可恢复/待核对，不自动重试 |
| TASK-08 | 归档后 Kling `UNKNOWN` 恢复 | `PLAN_REQUIRED` | 有 Key 和原 checkpoint 时只查原任务 |
| TASK-09 | 新任务解析归档 Connection | `PLAN_REQUIRED` | 不返回归档项，不允许回退 |
| TASK-10 | 历史展示解析无 Key | `PLAN_REQUIRED` | 仍显示快照/ID/归档状态，不触发网络 |
| TASK-11 | 历史恢复解析 | `PLAN_REQUIRED` | 归档允许恢复，不临时改启用状态 |
| TASK-12 | Kling `UNKNOWN` 恢复请求方法 | `PLAN_REQUIRED` | 只有原任务 GET，创建请求次数保持 0 增量 |
| SNAP-01 | 阶段 A 旧任务无快照 | `PLAN_REQUIRED` | 可读、可展示，任务提交链路不变 |
| SNAP-02 | 阶段 C 新任务创建 | `PLAN_REQUIRED` | 写入非敏感执行快照 |
| SNAP-03 | 阶段 E 快照恢复/展示 | `PLAN_REQUIRED` | 快照与 checkpoint 一致，不含密钥 |

### 10.5 协议与 Kling

| 编号 | 场景 | 状态 | 预期 |
| --- | --- | --- | --- |
| K-01 | 固定北京 Endpoint | `PLAN_REQUIRED` | 非官方地址被拒绝 |
| K-02 | 3–30 秒、分辨率、比例 | `PLAN_REQUIRED` | Adapter 真实范围校验 |
| K-03 | HDR 与 720p 冲突 | `PLAN_REQUIRED` | 拒绝 |
| K-04 | 单 Provider 单 active task | `PLAN_REQUIRED` | 第二个提交被阻止 |
| K-05 | 提交网络不确定 | `PLAN_REQUIRED` | `UNKNOWN`，无自动重试 |
| K-06 | `UNKNOWN` 恢复 | `PLAN_REQUIRED` | 只查原外部 ID，不重提 |
| K-07 | 本地取消 | `PLAN_REQUIRED` | `UNKNOWN`，不宣称远端取消 |
| K-08 | 应用重启恢复 | `PLAN_REQUIRED` | 查询原任务且不重新提交 |
| K-09 | 结果域名/IP/重定向/MIME | `PLAN_REQUIRED` | 非法地址和文件被拒绝 |

### 10.6 loopback 与默认资格

| 编号 | 场景 | 状态 | 预期 |
| --- | --- | --- | --- |
| DEF-01 | 五类默认可配置槽位 | `PLAN_REQUIRED` | 统一渲染和存储 |
| DEF-02 | 已配置但 Adapter 未注册 | `PLAN_REQUIRED` | 不进入默认候选 |
| DEF-03 | Adapter 注册但未授权 | `PLAN_REQUIRED` | 显示不可执行原因 |
| DEF-04 | loopback 测试成功 | `PLAN_REQUIRED` | 显示 synthetic，不提升真实连接或生产默认资格 |
| DEF-05 | 模型禁用/归档后的默认值 | `PLAN_REQUIRED` | 展示影响，不静默换模型；同事务清除并显示待重选 |
| DEF-06 | 视频节点空配置 | `PLAN_REQUIRED` | 有 Kling 默认时优先，已有选择不改 |
| DEF-07 | 生产构建 Registry | `PLAN_REQUIRED` | loopback 不注册，不出现在可执行模型列表 |
| DEF-08 | 无持久 adapterId 的模型 | `PLAN_REQUIRED` | Protocol/Capability/Profile 唯一解析成功 |
| DEF-09 | 默认清除事务中途失败 | `PLAN_REQUIRED` | 归档/禁用、默认引用、revision 和凭据全部保持原状 |

### 10.7 UI、构建与交付

| 编号 | 场景 | 状态 | 预期 |
| --- | --- | --- | --- |
| UI-01 | 1366×768、125% | `PLAN_REQUIRED` | 无文字遮挡/页面溢出 |
| UI-02 | 窄窗和 390px 等效宽度 | `PLAN_REQUIRED` | 抽屉、表格仍可操作 |
| UI-03 | 键盘 Tab/Enter/Esc | `PLAN_REQUIRED` | 焦点顺序和对话框行为正确 |
| UI-04 | 主题与减少动态 | `PLAN_REQUIRED` | 不覆盖显式偏好 |
| BUILD-01 | Web/Server/Desktop typecheck | `PLAN_REQUIRED` | 使用锁定工具和隔离缓存 |
| BUILD-02 | Web/Server 构建 | `PLAN_REQUIRED` | 记录真实退出结果 |
| BUILD-03 | Desktop 启动 | `PLAN_REQUIRED` | 仅回环，页面可用 |
| BUILD-04 | NSIS 安装/升级/卸载 | `NOT_TESTED` | 本轮未执行，后续另行安排 |
| BUILD-05 | 干净机 | `NOT_TESTED` | 本轮未执行，后续另行安排 |

## 11. 待负责人决定与未知事项

### 11.1 进入阶段 A 前

1. 是否批准单行 v2 作为实施候选，并以迁移原型结果作为最终门禁。
2. 迁移备份的路径、命名、保留数量和清理责任。
3. 软删除字段和 UI 是否允许普通用户查看归档项。
4. 阶段 A 执行快照类型、旧任务兼容读取和 C 阶段写入字段的最终命名。
5. `model.api` 遗留覆盖项的最长兼容周期。
6. A2 使用哪个实际旧版 Windows x64 构建，以及其批准来源和摘要。
7. Trigger 写入围栏无法证明安全时，是否改为新数据库文件隔离或禁止旧程序打开。
8. Capability settings v1 和 Model Profile 初始版本的冻结范围。
9. 各 Protocol 的 canonical Effective Endpoint 规则。

### 11.2 进入阶段 D 前

1. 五类默认槽位在无生产 Adapter 时的文案。
2. 连接测试状态是否只在当前会话显示，还是允许保存非敏感测试时间。
3. 删除/归档操作是否按项目或全局范围提示。
4. Kling 专属测试区是保留过渡工具还是迁移到通用能力测试。

### 11.3 `UNKNOWN`

- 真实 `modelCatalog.sqlite` 的 schema、行数、模型分布和 `journal_mode`；
- 真实 `settings.json` 中旧文本/媒体配置数量；
- 是否存在 `model.api` 覆盖数据；
- 真实用户 Key 是否可跨用户或换机解锁；
- 未来图片、转写及第二个真实媒体协议的具体接口形态；
- 真实 Kling 鉴权、提交、结果下载和重启恢复结果；
- 干净机、NSIS 安装升级和签名状态。

## 12. 完成标准与停止点

本阶段文档完成标准：

- 已审阅实际源码和架构审计；
- 已逐张检查四张设计图；
- 已给出目标数据结构、SQLite 兼容迁移、旧配置共存、删除保护、默认资格、
  UI 和 A–E 实施规划；
- 已给出测试、回滚、证据与未知项；
- 未修改业务代码、数据库、IPC、Adapter、正式 UI 或测试代码；
- 未访问真实 Key、真实 SQLite、私有设置或供应商 API；
- 未创建任务、上传素材或产生费用。

最终状态：**PLAN_READY_FOR_OWNER_REVIEW**

负责人批准前，不进入阶段 A 或任何正式业务代码实施。
