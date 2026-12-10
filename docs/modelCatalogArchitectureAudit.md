# eVideo 模型配置中心架构审计与统一化改造评估

2026-12-08（上海）｜只读架构审计｜产品分支 `codex/eVideo-V0.1.0.0`｜审计时 HEAD `8ccaf94`

## 0. 审计口径

- `FACT`：当前代码、当前类型或当前持久化结构可以直接证明。
- `INFERENCE`：由已确认实现推导，但本次没有执行真实请求或运行时迁移验证。
- `RECOMMENDATION`：建议，不代表已获准实施。
- `UNKNOWN`：当前证据不足，或需要负责人做产品/安全决策。

本次只审计当前唯一项目目录及 `toonflow/` 实现入口。审计时工作区已有未提交修改，涉及模型目录、Kling、桌面桥接和服务端媒体任务；本文以当前工作树为对象，不回退、不覆盖这些修改。未读取任何真实 API Key、Token、密码或实际 `settings.json`、`modelCatalog.sqlite`，未访问真实模型供应商，未创建生成任务。

---

## 1. 结论摘要

### 1.1 直接结论

| 问题 | 结论 | 证据等级 |
| --- | --- | --- |
| 当前是否已有合理的 Protocol / Connection / Model 三层？ | **没有完整分层。** 当前 `CatalogProvider` 同时承担供应商展示、协议选择、连接地址、凭据归属、连接参数和模型容器。 | `FACT` |
| `provider` 表示什么？ | 在 Windows 内测模型目录中，`providerId` 实际是“连接容器”的稳定 ID，但对象名、UI 名称和默认供应商模板又让它同时像“供应商”。 | `FACT` / `INFERENCE` |
| 是否存在独立 Protocol 实体？ | 只有一个闭集枚举 `InterfaceId` 和静态描述表 `interfaces`，不是可独立持久化、可组合或可扩展的协议实体。 | `FACT` |
| 是否存在独立 Connection 实体？ | 没有。`provider.id + baseUrl + api + headers/timeout...` 事实上构成连接，但 Connection 不是独立类型或表。 | `FACT` |
| 一个连接能否有多个模型？ | 能。`CatalogProvider.models[]` 是一对多嵌套。 | `FACT` |
| 一个模型能否关联多个连接？ | 不能直接关联；同一模型出现在多个连接时会重复成多条模型记录。 | `FACT` |
| API Key 与谁绑定？ | 本机目录中按 `provider.id` 绑定；该 ID 当前等价于连接 ID。文本旧设置中直接嵌在 `CustomProvider.apiKey`。 | `FACT` |
| Endpoint 能否按连接配置？ | 文本协议可以；Kling 配置层只接受官方固定域名，且适配器实际使用硬编码 Endpoint。 | `FACT` |
| 是否存在供应商专用配置页？ | 没有完全独立的供应商页面，但有供应商/协议专用分支和独立 Kling 测试区。新增真实媒体供应商通常仍需代码分支。 | `FACT` / `INFERENCE` |
| 当前能力模型能否支撑未来多供应商视频模型？ | 不足以在“只加配置、不改代码”的前提下扩展；现有字段能表达部分运行参数，但本地目录未持久化完整能力，且大量 Kling 限制散落在代码中。 | `FACT` / `INFERENCE` |

### 1.2 推荐结论

`RECOMMENDATION`：现在不建议直接实施完整方案 C，也不认为方案 A 足够。推荐采用**方案 B，并按方案 C 的 Protocol / Connection / Model / Capability 边界设计数据与 UI，但暂不建设动态 Protocol 插件机制**。

理由：

1. 真正需要立即修正的是数据分层和 UI 语义，而不是马上引入可动态加载的协议包。
2. 当前只有 Kling 一个真实媒体协议；现有任务恢复、DPAPI、下载域名校验和 `UNKNOWN` 状态机已经形成高风险资产，应先保留。
3. 文本链路的三个协议适配器已经可复用，不应重写。
4. 媒体链路确实需要独立协议适配层，但无需为每个供应商做独立配置页面。
5. 等出现第二个、第三个生命周期明显不同的媒体协议，且动态供应商/插件边界获得单独授权后，再推进完整方案 C。

---

## 2. 当前架构实际是什么

### 2.1 Windows 内测的生效入口

`FACT`：Windows 内测版设置侧栏只挂载新的本机模型目录页，不挂载旧“文本模型”和“媒体模型”页。

- `toonflow/apps/web/src/components/settings/index.vue:112-122`
  - 本机内测 `localPanels` 包含 `modelCatalog`。
  - `allSettingsPanels` 中仍保留 `languageModel`、`mediaModel`，但内测版走 `localPanels`，旧两页不显示。
- `toonflow/apps/desktop/src/index.ts:178-190`
  - 只有 Windows x64 本机内测、非远端、非 host mode 时启用 `useLocalCatalog` 和模型目录 preload。
- `toonflow/apps/desktop/src/index.ts:259-260, 410-413`
  - 桌面宿主注册模型目录桥，并通过随机 token 接收页面消息。
- `toonflow/apps/desktop/src/connection.ts:113-125`
  - 只放行媒体模型、媒体生成和任务状态/取消接口。
  - `/api/ai/models` 固定返回空数组。
  - `/api/ai`、`/api/providers`、动态 Provider 安装等仍被拦截。

`INFERENCE`：当前本机模型目录是“配置与 Kling 静态媒体执行”的管理面；旧文本模型、旧动态媒体 Provider 代码仍在仓库中，但不是本轮 Windows 内测用户入口。

### 2.2 持久化

`FACT`：本机模型目录不是关系型 Provider/Model 表，而是一行 JSON 快照加一张按 Provider ID 索引的密文表。

`toonflow/apps/desktop/src/modelCatalogStore.ts:7-41`：

```text
modelCatalog.sqlite
  catalog
    id = 1
    revision INTEGER
    config TEXT  // JSON: { providers: CatalogProvider[], defaults: ... }
    keys TEXT    // JSON: { [providerId]: DPAPI ciphertext }
```

- `CatalogProvider` 和 `CatalogModel` 都存放在 `config` JSON 内。
- API Key 不进入 `config`；`keys` 只按 `provider.id` 保存 DPAPI 密文。
- `read()` 返回快照时只附加 `keyStatus: stored | unavailable`，不回显密文或明文。
- `save()` 使用 `revision` 做乐观并发控制，整次 Provider 变更与受影响默认值在一个 SQLite 事务中提交。
- `readSecret(providerId)` 只在桌面宿主或服务端同进程注册表中按需解密。

`FACT`：DPAPI 按当前 Windows 用户范围保护，不是整库加密。

- `toonflow/apps/desktop/src/modelCredential.ts:4-38`
- 使用 `CryptProtectData` / `CryptUnprotectData`，标志为 `UI_FORBIDDEN`，不是 `LOCAL_MACHINE`。

`FACT`：项目导出会排除本机模型目录。

- `toonflow/apps/server/src/routes/workspaces/files/export.ts:17-31`

### 2.3 当前关系图

```text
当前本机目录（Windows 内测）

Catalog（SQLite 单行 JSON）
└─ providers[] : CatalogProvider
   ├─ id            <- 稳定标识；默认模型引用、DPAPI keys、媒体任务请求都使用它
   ├─ name          <- 展示名称，默认供应商模板会影响它
   ├─ api           <- InterfaceId，既像协议 ID，又带 OpenAI/Anthropic/Kling family
   ├─ baseUrl       <- 实际连接地址（Kling 被限制为官方固定地址）
   ├─ headers/timeout/retries/organization/anthropicVersion/anthropicBeta
   └─ models[] : CatalogModel
      ├─ id
      ├─ capabilities[]
      ├─ api?       <- 文本协议覆盖字段；当前本机执行链未消费
      ├─ adapter?   <- loopback-image / loopback-video / kling-video-omni
      └─ enabled/contextWindow/maxOutput/reasoning

defaults[capability] -> { providerId, modelId }
keys[providerId]     -> DPAPI ciphertext
```

`INFERENCE`：从数据关系看，`CatalogProvider` 最接近 Connection，但其外层语义和字段又同时承担供应商、协议和模型目录职责。

---

## 3. Provider、Protocol、Connection、Model 的实际关系

### 3.1 `provider` 到底表示什么

`FACT`：当前没有名为 `Provider` 的独立数据库表或单一字段。核心对象是 `CatalogProvider`：

- `toonflow/packages/modelCatalog/catalog.ts:20-24`

```ts
export type CatalogProvider = {
  id: string;
  name: string;
  baseUrl: string;
  api: InterfaceId;
  enabled: boolean;
  models: CatalogModel[];
  headers: { name: string; value: string }[];
  timeout: number;
  retries: number;
  organization: string;
  anthropicVersion: string;
  anthropicBeta: string;
  keyStatus?: "stored" | "unavailable";
};
```

因此当前 `CatalogProvider` 同时承担：

| 语义 | 当前承载字段 |
| --- | --- |
| 供应商标识/展示 | `id`、`name` |
| 协议 | `api`；文本模型还可有 `model.api` |
| API 服务连接 | `baseUrl`、`headers`、`timeout`、`retries`、`organization`、`anthropicVersion`、`anthropicBeta` |
| 凭据归属 | `keys[provider.id]`，UI 回显 `keyStatus` |
| 模型目录 | `models[]` |
| 默认模型解析 | `ModelRef = { providerId, modelId }` |

`FACT`：`ModelRef` 没有独立 connection ID，直接使用 `providerId`：

- `toonflow/packages/modelCatalog/catalog.ts:25-27`

`INFERENCE`：当前 `provider` 不是纯供应商概念，而是“按协议配置的连接容器 + 供应商展示 + 模型集合”的合并实体。

### 3.2 是否存在独立 Protocol

`FACT`：存在协议枚举，但不存在独立 Protocol 实体。

- `toonflow/packages/modelCatalog/catalog.ts:8-14`

```ts
interfaces = {
  "openai-completions": { ..., family: "OpenAI" },
  "openai-responses": { ..., family: "OpenAI" },
  "anthropic-messages": { ..., family: "Anthropic" },
  "kling-video": { ..., family: "Kling" },
}
```

- `InterfaceId` 是 `interfaces` 的 key 联合类型。
- 协议 ID、路径拼接规则和供应商 family 一起硬编码在该对象。
- `CatalogProvider.api` 直接保存 `InterfaceId`。
- 新增协议需要修改源码；不能只新增配置数据。

`INFERENCE`：这是一个“协议枚举”，不是协议描述符；没有独立协议能力、鉴权方式、生命周期、参数 schema 或测试策略的可组合结构。

### 3.3 是否存在独立 Connection

`FACT`：没有独立类型、表或稳定 Connection ID。`CatalogProvider.id` 事实上承担连接 ID：

- 默认模型引用使用 `providerId + modelId`。
- DPAPI keys 使用 `provider.id`。
- 媒体任务请求使用 `providerId + modelId`。
- `resolveLocalMediaProvider` 通过当前目录中的 `providerId` 找 Provider，再取凭据。

证据：

- `toonflow/apps/server/src/utils/media/localProviders.ts:64-79`
- `toonflow/apps/server/src/utils/media/localProviders.ts:448-459`
- `toonflow/apps/server/src/utils/media/schemas.ts:10-14`

`INFERENCE`：Connection 的存在是隐式的；换字段名不能解决一对多和连接编辑语义问题。

### 3.4 Model 与 Connection 的基数关系

| 关系 | 当前是否支持 | 依据 |
| --- | --- | --- |
| 一个连接有多个模型 | 是 | `CatalogProvider.models[]`，最多 64 个 |
| 一个模型关联多个连接 | 否 | 模型嵌套在连接内；跨连接复用只能复制模型条目 |
| 同一模型 ID 出现在多个连接 | 是 | 模型 ID 只在单个 Provider 内去重 |
| 默认模型唯一引用 | 是 | `defaults[capability] = { providerId, modelId }` |
| 连接删除后模型独立存在 | 否 | 模型随整个 Provider 一起移除 |

证据：

- `toonflow/packages/modelCatalog/catalog.ts:79-87`
- `toonflow/packages/modelCatalog/catalog.ts:110-131`
- `toonflow/packages/modelCatalog/catalog.ts:135-163`

### 3.5 模型 ID、Endpoint、API Key 存放位置

| 数据 | 当前存放位置 | 粒度 |
| --- | --- | --- |
| Provider/连接 ID | `CatalogProvider.id` | 连接 |
| Endpoint | `CatalogProvider.baseUrl` | 连接 |
| API Key | `catalog.keys[provider.id]` 的 DPAPI 密文 | 连接容器 |
| 模型 ID | `CatalogProvider.models[].id` | 模型，只在所属 Provider 内唯一 |
| 展示名 | `CatalogProvider.name`、`CatalogModel.name` | 连接、模型各自独立 |
| 协议 | `CatalogProvider.api`，文本模型可覆盖 `model.api` | 连接为主，模型可覆盖但执行未消费 |
| 连接参数 | `headers`、`timeout`、`retries`、`organization`、Anthropic 字段 | 连接 |
| 能力 | `CatalogModel.capabilities[]` | 模型 |
| 媒体适配器 | `CatalogModel.adapter` | 模型，但适配器值本身是闭集 |

`FACT`：更换 `baseUrl` 且选择保留旧密钥时，当前代码会清除旧密钥，避免把原凭据发往新地址：

- `toonflow/packages/modelCatalog/catalog.ts:149-152`

### 3.6 OpenAI、Anthropic、Kling 是否同一套结构

`FACT`：配置外壳相同，执行实现与约束不同。

| 维度 | OpenAI Chat Completions | OpenAI Responses | Anthropic Messages | Kling Video |
| --- | --- | --- | --- | --- |
| 是否同一 `CatalogProvider` | 是 | 是 | 是 | 是 |
| 协议字段 | `api` | `api` | `api` | `api` |
| 模型嵌套 | 是 | 是 | 是 | 是 |
| 本机执行 | 被内测网关阻断 | 被内测网关阻断 | 被内测网关阻断 | 允许已注册 Kling 媒体接口 |
| 当前连接测试 | 回环模拟 | 回环模拟 | 回环模拟 | 真实连接测试入口 |
| 模型适配器 | 通常无真实媒体 adapter | 通常无真实媒体 adapter | 通常无真实媒体 adapter | 强制 `kling-video-omni` |
| Endpoint 自由度 | 任意合法 HTTP(S)，非回环 HTTP 受限 | 同左 | 同左 | 只允许官方固定 HTTPS 域名 |
| 任务生命周期 | 文本流式响应，由 SDK 处理 | 文本流式响应，由 SDK 处理 | 文本流式响应，由 SDK 处理 | 提交/查询/恢复/UNKNOWN |

证据：

- `toonflow/packages/modelCatalog/catalog.ts:35-50`：地址拼接与 Kling 固定域名。
- `toonflow/packages/modelCatalog/catalog.ts:119-126`：Kling 只能配置视频模型并绑定 Kling adapter。
- `toonflow/apps/server/src/utils/media/localProviders.ts:448-470`：本机媒体执行只解析 Kling adapter。
- `toonflow/apps/desktop/src/connection.ts:113-125`：文本接口被拦，媒体任务接口放行。

### 3.7 是否存在硬编码

`FACT`：存在，而且分为三类。

**协议路由与 family**

- `toonflow/packages/modelCatalog/catalog.ts:8-14`
- `toonflow/packages/modelCatalog/catalog.ts:41-49`

**供应商/模型专属执行**

- `toonflow/apps/server/src/utils/media/localProviders.ts:8-11`
  - Kling 创建、任务查询 Endpoint 和结果域名硬编码。
- `toonflow/apps/server/src/utils/media/localProviders.ts:64-79`
  - 本机目录只投影 Kling adapter，媒体类型只接受 `video`。
- `toonflow/apps/server/src/utils/media/localProviders.ts:367-445`
  - Kling Adapter 集中实现 Kling 请求、参数限制、状态和恢复。
- `toonflow/apps/server/src/utils/media/localProviders.ts:473-506`
  - 真实连接测试只支持 Kling。
- `toonflow/apps/server/src/utils/media/generation.ts:104-106`
  - Kling 结果域名校验。
- `toonflow/apps/server/src/utils/media/generation.ts:221`
  - 节点参考顺序能力使用供应商 ID 列表判断。

**前端协议/供应商分支**

- `toonflow/apps/web/src/components/settings/panels/modelCatalog/providerDrawer.vue:8, 17, 28-31, 37-38, 42, 47-53`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/providerDrawer.vue:103-105, 125-133, 144-158`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue:52`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/klingTestPanel.vue:5, 11, 18-21, 59-92, 105-108, 297-354`
- `toonflow/apps/desktop/src/modelCatalogBridge.ts:76-81`

`INFERENCE`：不是所有硬编码都是错误。文本协议的路径、鉴权和响应差异需要适配器分支；真正的问题是**供应商特殊能力、模型 ID、测试入口和能力描述同时散落在前端、协议表、媒体 profile 和 Adapter 中**，缺少单一描述源。

---

## 4. 模型目录与连接配置问答

### 4.1 当前模型目录是否支持一个连接关联多个模型？

`FACT`：支持。`CatalogProvider.models[]` 是一对多；保存时 Provider 作为整体替换，模型列表一起提交。

- `toonflow/packages/modelCatalog/catalog.ts:16-24`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/providerDrawer.vue:35-59`

### 4.2 新增模型是否必须先新增供应商类型？

`FACT`：

- 在同一连接下增加配置条目：不需要新增类型，可手动添加模型。
- 增加新的真实媒体协议或真实媒体适配器：当前需要改代码，不只是新增配置。

需要改动的典型位置：

1. `interfaces` / `InterfaceId`
2. `MediaAdapter`
3. `localMediaProfiles`
4. `normalizeProvider` 的协议/Adapter 校验
5. `localProviders` 的 Adapter 解析和执行
6. 桌面桥接测试分支
7. Provider drawer 的字段、测试和 Adapter 选项
8. 可能的专用测试 UI

### 4.3 是否存在模型配置和供应商凭据重复存储？

`FACT`：本机模型目录内部没有重复存明文 Key；Key 固定存于 `keys[provider.id]`。

`FACT`：仓库中仍存在另一套旧配置链：

- 文本旧设置：`settings.customProviders[]`，其中 `CustomProvider` 直接包含 `apiKey`、`apiUrl`、`protocol`、`models[]`。
  - `toonflow/apps/web/src/stores/settings.ts:170-181`
  - `toonflow/apps/server/src/utils/ai/provider.ts:35-48`
- 动态媒体旧设置：`settings.mediaProviderConfigs[provider.id]`，Provider 源码的 `rules` 决定连接字段和凭据。
  - `toonflow/apps/server/src/utils/media/provider.ts:30-45, 660-669`

`INFERENCE`：当前 Windows 内测用户只看到本机模型目录，因此不是同一条生效链上的双写；但代码中存在两个配置体系和无自动迁移关系。未来统一化必须先决定唯一事实源，避免 OpenAI/Anthropic 同时落入旧 `settings.json` 和新 SQLite。

### 4.4 API Key 与供应商还是连接绑定？

`FACT`：本机目录中按 `provider.id` 绑定。由于 `provider.id` 事实上代表连接容器，所以逻辑上已是“连接凭据”，只是没有改名为 `connectionId`。

`FACT`：旧文本设置按 `CustomProvider` 绑定，旧媒体设置按 Provider 配置对象绑定。

### 4.5 Endpoint 是否可以按连接配置？

`FACT`：

- 文本协议：可以，`CatalogProvider.baseUrl` 参与实际请求地址与密钥变更保护。
- Kling：可以填写，但只接受 `https://api-beijing.klingai.com` 根地址；适配器创建请求时使用硬编码 `klingEndpoint`，不是直接使用保存的 `baseUrl`。

关键证据：

- `toonflow/packages/modelCatalog/catalog.ts:41-42, 53-56`
- `toonflow/apps/server/src/utils/media/localProviders.ts:8-9`
- `toonflow/apps/server/src/utils/media/localProviders.ts:387`
- `toonflow/apps/server/src/utils/media/localProviders.ts:475-476`

### 4.6 是否支持同一供应商多个 Endpoint 或账号？

`FACT`：

- 文本协议可以通过创建多个 `CatalogProvider` 表达多个 Endpoint/账号；每个都有独立 `id`、`baseUrl` 和 DPAPI Key。
- Kling 可以创建多个 Provider 记录表达多个账号，但每个仍必须使用同一个官方域名，不能表达地域或代理 Endpoint。
- 同一 API Key 不能被多个 Provider 直接共享，也没有 `credentialId` 引用表。

### 4.7 是否支持不同供应商使用同一种 API 协议？

`FACT`：

- 文本协议支持。Provider 名称与 `baseUrl` 可不同，`api` 可相同。
- Kling 协议当前等于固定的 Kling 官方 API 形态；配置和 Adapter 都限制官方域名，所以不同供应商复用该协议尚不支持。

`INFERENCE`：协议 ID 中混入 `Kling` family，容易被理解为“供应商专属协议”，但按目标架构它可以是一种由 Kling 定义的媒体协议，未来同形态服务是否允许复用需要安全决策。

### 4.8 更换供应商或 Endpoint 时是否要复制或重建模型？

`FACT`：

- 原连接内改 Endpoint：模型列表可由同一草稿保留；若保留旧 Key，代码会因地址变化清除 Key。
- 同时保留旧、新 Endpoint：需要复制第二份 Provider 及模型列表。
- 改协议：`protocolChanged()` 会重置/过滤媒体模型；Kling 协议切换会重建 Kling 模型。
- 删除连接：模型和受影响默认项一起消失。

证据：

- `toonflow/apps/web/src/components/settings/panels/modelCatalog/providerDrawer.vue:95-98, 122-133`
- `toonflow/packages/modelCatalog/catalog.ts:135-163`

---

## 5. 当前数据结构与关联关系

### 5.1 逻辑快照

`FACT`：有效快照结构如下，省略真实值：

```ts
type CatalogSnapshot = {
  revision: number;
  providers: Array<{
    id: string;
    name: string;
    baseUrl: string;
    api: "openai-completions" | "openai-responses" | "anthropic-messages" | "kling-video";
    enabled: boolean;
    headers: Array<{ name: string; value: string }>;
    timeout: number;
    retries: number;
    organization: string;
    anthropicVersion: string;
    anthropicBeta: string;
    keyStatus?: "stored" | "unavailable";
    models: Array<{
      id: string;
      name: string;
      enabled: boolean;
      capabilities: Array<"chat" | "vision" | "image" | "video" | "transcription">;
      api?: InterfaceId;
      contextWindow?: number;
      maxOutput?: number;
      reasoning?: boolean;
      adapter?: "loopback-image" | "loopback-video" | "kling-video-omni";
    }>;
  }>;
  defaults: Partial<Record<Capability, { providerId: string; modelId: string }>>;
};
```

### 5.2 关联关系

| 关联 | 实现 |
| --- | --- |
| 默认能力 -> 模型 | `defaults[capability] -> { providerId, modelId }` |
| 模型 -> 连接 | 物理嵌套，无独立外键 |
| 连接 -> 凭据 | `keys[providerId]` |
| 模型 -> 执行实现 | `CatalogModel.adapter` |
| 项目/节点选模型 | `JSON.stringify([providerId, modelId])` |
| 媒体任务 -> 连接/模型 | 请求保存 `providerId + modelId` |
| 任务恢复 -> 凭据 | 当前目录按 `providerId` 查连接，再查 DPAPI |

### 5.3 对数据层的影响

`FACT`：

- Provider 的编辑是整对象替换。
- 模型是 Provider 子对象，没有独立的 revision 或模型级变更。
- 模型 ID 只保证 Provider 内唯一。
- 删除/重命名连接会影响默认引用和后续任务恢复。

`INFERENCE`：

- 当前结构适合单个连接一次性编辑，不适合大量连接、模型复用、批量管理或独立模型生命周期。
- 由于 SQLite 目前只有一行 JSON，数据迁移可以在应用层完成，不必马上拆成复杂关系表；但逻辑类型应拆开。

---

## 6. 文本模型与媒体模型的实现差异

### 6.1 文本模型

`FACT`：当前旧文本配置是“连接式 Provider”：

- `apiUrl`：Endpoint。
- `protocol`：三种文本协议之一。
- `apiKey`：Provider 级凭据。
- `models[]`：一个连接下多个模型。

证据：

- `toonflow/apps/server/src/utils/ai/provider.ts:35-48`
- `toonflow/apps/web/src/stores/settings.ts:170-171`

协议适配：

- `toonflow/apps/server/src/utils/ai/index.ts:81-85`
  - 三个协议分别映射到 `openAICompletionsApi`、`openAIResponsesApi`、`anthropicMessagesApi`。
- `toonflow/apps/server/src/utils/ai/index.ts:187-247`
  - 构造统一 `Model`，调用对应协议 SDK 的 `streamSimple`。
  - 主请求传入 `provider.apiKey`、自定义 headers、取消信号和重试。
- `toonflow/apps/server/src/utils/ai/index.ts:120-144`
  - 图片、视频、文件引用按协议转换为不同 content part。
- `toonflow/apps/server/src/utils/ai/models.ts:12-47`
  - 模型发现按协议设置鉴权头和分页。
- `toonflow/apps/server/src/utils/ai/billingUsage.ts:68-90, 175`
  - 用量解析按协议分支。

`INFERENCE`：文本模型已经有较成熟的“协议适配器 + 连接配置 + 模型目录”逻辑。主要问题是它仍命名为 Provider，并且与新的本机 SQLite 目录是两套系统。

### 6.2 图像模型

`FACT`：通用媒体接口能表达图像请求和结果：

- `packages/providers/types.d.ts:137-152`
  - prompt、images、mask、n、ratio、size、quality、outputFormat。
- `packages/providers/types.d.ts:254-260`
  - `generateImage`、`processMedia` 等。
- `packages/toolScaffold/src/runtime.ts:80-94`
  - `MediaModel` 提供 type、rules、imageSizes、imageRatios 等。

`FACT`：当前 Windows 本机目录没有真实图像 Adapter：

- `catalog.ts` 只有 `loopback-image`、`loopback-video`、`kling-video-omni`。
- `localProviders.ts:64-79` 只投影并解析 Kling 视频 Adapter。
- `localMediaProfiles` 中的 `loopback-image` 是能力 profile，不等同于已接入真实图像执行。

`INFERENCE`：图像请求结构已有通用基础，但当前配置中心的“生图”能力主要是模拟/占位，不足以证明真实图像供应商接入路径已经可用。

### 6.3 视频模型

`FACT`：通用视频接口表达：

- `packages/providers/types.d.ts:154-172`
  - prompt、mode、images、videos、audios、firstFrame、lastFrame、duration、ratio、resolution、generateAudio、watermark。
- `packages/providers/types.d.ts:206-213`
  - 生成函数返回最终媒体；异步过程由 Adapter 内部处理。
- `packages/providers/types.d.ts:253-260`
  - `generateVideo`、`resumeTask`、`processMedia`。

`FACT`：服务端任务层已经具备通用异步外壳：

- `toonflow/apps/server/src/utils/media/tasks.ts:38-67`
  - 任务状态、checkpoint、结果和文件结构。
- `toonflow/apps/server/src/utils/media/tasks.ts:379-427`
  - 提交、恢复、保存 providerData、成功/失败/UNKNOWN/interrupted 状态转换。
- `toonflow/apps/server/src/utils/media/tasks.ts:535-557`
  - 查询状态并按需恢复。
- `toonflow/apps/server/src/utils/media/tasks.ts:581-590`
  - Kling 本地取消不宣称远端取消，转为 `unknown`。

`FACT`：Kling Adapter 内部处理：

- 提交：`localProviders.ts:367-429`
- 查询：`localProviders.ts:269-277`
- 轮询：`localProviders.ts:290-365`
- 恢复：`localProviders.ts:431-445`
- 结果下载许可：`generation.ts:104-106, 141-156`
- 用量/费用：`localProviders.ts:17-32, 318-322`

`INFERENCE`：任务层和结果处理已经足够通用，但 Kling 协议适配、参数约束和测试 UI 仍然都以供应商为单位集中实现。

### 6.4 Kling Video Omni 4.0 特殊参数存放位置

| 参数/约束 | 存储或实现位置 |
| --- | --- |
| 固定官方域名 | `catalog.ts:41-42, 53-56`；`localProviders.ts:8, 387, 475-476` |
| 模型 ID `kling-video-omni-4.0` | `catalog.ts:60-65`；`modelCatalogBridge.ts:78`；`klingTestPanel.vue:336, 343` |
| Adapter 类型 `kling-video-omni` | `catalog.ts:15, 119-126`；`media.ts:10`；`localProviders.ts:10` |
| 首帧、尾帧、最多 10 图 | `localProviders.ts:206-227`；`media.ts:10-16` |
| 视频引用、待编辑视频 URL | `localProviders.ts:168-180, 218-225`；`klingTestPanel.vue:87-92, 331-334` |
| 3–30 秒、720p/1080p/4k | `localProviders.ts:230-242`；`media.ts:10-16`；`klingTestPanel.vue:59-65` |
| 画幅比例 | `media.ts:17-23`；`localProviders.ts:236-241`；`klingTestPanel.vue:67-72` |
| HDR、水印 | `media.ts:21-24`；`localProviders.ts:392-395`；`klingTestPanel.vue:74-86` |
| 音频模式 | `localProviders.ts:238-241`；`klingTestPanel.vue:80-84` |
| 不自动重试 | `catalog.ts:100`；`providerDrawer.vue:28-29` |
| 单供应商单活动任务 | `localProviders.ts:12, 372-375`；`tasks.ts:499-503` |
| UNKNOWN 恢复 | `localProviders.ts:300-365, 398-425`；`tasks.ts:535-590` |

`FACT`：Kling 特殊参数一部分在请求公共字段，一部分在 `request.other`：

- `klingTestPanel.vue:331-346`
- `localProviders.ts:206-242`

### 6.5 通用、协议、供应商、模型约束的边界

| 类别 | 应放位置 | 当前实际 |
| --- | --- | --- |
| 通用媒体请求字段 | 公共 Request/Capability | 已有，但仅部分覆盖，如 duration、ratio、resolution |
| 协议鉴权/请求/状态/错误 | Protocol Adapter | Kling 集中在一个 Adapter；文本在 pi-ai SDK |
| 供应商专属参数 | Protocol 扩展或 Capability 扩展 | `other`、静态 rules、Adapter 分支、UI 分支混合 |
| 具体模型限制 | Model capability/constraint | 当前主要固化在 Adapter/profile/UI 常量 |
| 用户连接信息 | Connection | 当前合并在 Provider |
| 模型身份与启用状态 | Model | 当前嵌套在 Provider |

---

## 7. 模型能力定义是否足够

### 7.1 当前表达方式

`FACT`：本机模型目录只用一个宽松能力枚举：

- `CatalogModel.capabilities[]`
- 值只有：`chat`、`vision`、`image`、`video`、`transcription`
- `toonflow/packages/modelCatalog/catalog.ts:3-7, 16-19`

`FACT`：运行态 `MediaModel` 还有更丰富字段：

- `type`
- `mode`
- `imageSizes`
- `imageRatios`
- `durationResolutionMap`
- `audio`
- `voices`
- `rules`
- `supportsPrice`

- `toonflow/packages/toolScaffold/src/runtime.ts:80-94`

`FACT`：这些字段没有作为 `CatalogModel` 持久化，而是由 `localMediaProfiles[adapter]` 静态投影：

- `toonflow/packages/modelCatalog/media.ts:7-34`

### 7.2 对需求能力的覆盖

| 能力 | 当前表达 | 是否可持久化到具体模型 | 结论 |
| --- | --- | --- | --- |
| 文本生成 | `chat` | 是 | 粗粒度 |
| 图像生成 | `image` + adapter/profile | adapter 是 | 仅静态 |
| 图像编辑 | 无独立 capability；请求有 mask | 否 | 不足 |
| 文生视频 | `video` + profile mode `text` | 间接 | 依赖 adapter profile |
| 图生视频 | `video` + `singleImage` | 间接 | 依赖 adapter profile |
| 视频编辑 | Kling `baseVideoUrl` 在 `other` | 否 | 供应商/UI 专用 |
| 首帧/尾帧 | 公共请求字段 + profile mode | 否 | Adapter/UI 约定 |
| 多参考图 | profile mode | 否 | 静态约束 |
| 参考视频 | profile mode + 公共字段 | 否 | 静态约束；Kling 仅 URL |
| 音频/音色 | `audio`/`voices` 运行字段 | 否 | 本机目录未建模 |
| 时长/分辨率/比例 | profile + VideoRequest | 否 | 静态 profile |
| HDR/水印 | Kling rules/`other` | 否 | 供应商专用 |
| 异步任务查询 | 通用任务层 + Adapter | 任务层是 | 协议/模型能力未显式声明 |
| 用量/费用 | checkpoint 通用 JSON + Kling 字段 | 否 | 无通用 capability/schema |

### 7.3 能否支持未来其他视频供应商而无需重写配置中心

`INFERENCE`：不能按“只新增配置”支持。

至少要改：

1. `InterfaceId`
2. `MediaAdapter`
3. `localMediaProfiles`
4. `normalizeProvider` 校验
5. `localProviders` 解析和执行
6. 前端测试按钮、参数显隐、模型 ID 或测试面板
7. 可能的下载域名、错误码和任务状态映射

`RECOMMENDATION`：能力模型应至少改为“操作能力 + 输入槽位 + 参数约束 + 生命周期能力”的结构，不能继续只靠 `image/video` 两个布尔式标签。

---

## 8. 当前前端配置页面分析

### 8.1 实际交互

`FACT`：当前 Windows 内测入口是“设置 -> 模型”。

- `catalogPanel.vue:3-32`
  - 标题写“模型供应商”。
  - 按钮写“新增供应商”。
  - Provider 卡片展示 family、protocol、host、模型数量、Key 状态。
  - 默认模型按能力分别选择。
  - Kling 测试区单独插入。
- `providerDrawer.vue:3-10`
  - 打开抽屉时先选“协议”。
- `providerDrawer.vue:11-59`
  - 同一表单内编辑名称、协议、地址、密钥、连接参数、请求头和模型清单。
- `klingTestPanel.vue:2-126`
  - 独立 Kling 测试区，固定模型和参数。

### 8.2 问题回答

| 问题 | 当前答案 |
| --- | --- |
| 用户是否必须先选择供应商？ | 文案是“新增供应商”，实际第一步是选择协议；没有独立“品牌供应商”实体。 |
| 协议、连接、模型是否混为一体？ | 是。一个抽屉同时保存连接、凭据和模型，`CatalogProvider` 是三者容器。 |
| 新增不同供应商是否必须增加专属 UI 组件？ | 不一定增加完整组件，但当前至少增加协议分支、字段、adapter 选项和测试逻辑；新增真实媒体协议通常需要专用 UI 代码。 |
| 连接配置和模型配置能否独立编辑？ | 不能。模型只能随 Provider 整体保存。 |
| 模型测试区是否与具体供应商绑定？ | 是。Kling 有独立测试区；文本协议测试是回环模拟；测试行为不是按能力统一分派。 |
| 能否按协议和模型能力动态显示配置参数和测试表单？ | 只能按硬编码协议条件显示少量字段；不是由 Capability schema 驱动。 |

### 8.3 纯 UI 问题

- `FACT`：“供应商”与“协议”两个词交替使用，用户无法区分品牌、API 形态和账号连接。
- `FACT`：新增入口先选协议，但结果卡片叫供应商。
- `FACT`：模型在连接抽屉深处编辑，模型生命周期不独立。
- `FACT`：Kling 测试表单固定大量专用字段，未来每新增视频供应商容易复制一套表单。
- `FACT`：已有能力 checkbox 与下方媒体参数说明并非同一数据源，用户修改能力不会自动改变约束。

### 8.4 底层架构问题

- `FACT`：没有独立 Connection 类型，无法独立编辑/测试/复用连接。
- `FACT`：模型没有独立持久化身份，只存在于 Provider 数组。
- `FACT`：Capability 只是枚举标签，不能表达参数、输入槽位和任务生命周期。
- `FACT`：Adapter 与 Protocol 的约束写死在验证函数和 UI 条件中。
- `FACT`：协议/供应商分支同时存在于：
  - 共享 `catalog.ts`
  - `media.ts`
  - 桌面桥
  - 服务端 Adapter
  - Provider drawer
  - Kling 测试面板

---

## 9. 已发现的主要耦合和扩展性问题

### 9.1 高优先级问题

| 编号 | 问题 | 等级 | 证据 |
| --- | --- | --- | --- |
| A1 | Provider 同时承担供应商、协议、连接和模型容器 | 高 | `catalog.ts:20-24` |
| A2 | 本地 Catalog 与旧 `customProviders` / `mediaProviderConfigs` 是两套事实源 | 高 | `settings.ts:170-181`；`provider.ts:67-70`；`modelCatalogStore.ts:7-41` |
| A3 | 模型能力无持久化参数约束，Kling 参数散落在 Adapter/profile/UI | 高 | `catalog.ts:16-24`；`media.ts:7-26`；`klingTestPanel.vue:297-346` |
| A4 | 新增真实媒体协议需要跨前后端多点改代码 | 高 | 第 4.2、7.3 节所列位置 |
| A5 | 协议测试与媒体测试不统一，Kling 使用独立 UI 和固定模型 ID | 高 | `catalogPanel.vue:24`；`klingTestPanel.vue:105-108, 336, 343` |
| A6 | Kling Endpoint 保存值与真实执行值分离 | 中高 | `localProviders.ts:387, 475-476` |

### 9.2 中优先级问题

| 编号 | 问题 | 等级 | 证据 |
| --- | --- | --- | --- |
| B1 | `model.api` 可配置但本机执行链未消费 | 中 | `catalog.ts:116, 128`；`providerDrawer.vue:48` |
| B2 | 删除/改名活动连接可能影响 UNKNOWN 任务恢复 | 中高 | `localProviders.ts:448-455`；`tasks.ts:535-590` |
| B3 | 同一物理模型跨多个连接只能复制，无法共享能力定义 | 中 | `catalog.ts:73-77, 110-131` |
| B4 | `providerId` 同时进入项目节点选择、默认值、DPAPI 和任务记录，ID 迁移雷区大 | 中高 | `nodeAi.ts:26-46`；`catalog.ts:25`；`localProviders.ts:448-459` |
| B5 | 能力枚举 `transcription` 与媒体运行类型 `audio` 不一一对应，语义不完整 | 中 | `catalog.ts:3-7`；`runtime.ts:87` |

### 9.3 应保留的合理部分

`RECOMMENDATION`：以下部分不应在数据分层改造中被顺手重写。

- 稳定 ID + 乐观 revision。
- DPAPI 密文与配置快照分离。
- Renderer 不直接请求供应商、Key 不进入任务恢复数据。
- 本机目录 preload 的 origin/token 约束。
- 项目导出排除本机目录。
- Kling 无自动重试和 `UNKNOWN` 恢复语义。
- 媒体结果域名、DNS/IP、禁止重定向和 MIME/大小校验。
- 文本模型的三个 pi-ai 协议适配器。

---

## 10. 统一化目标架构建议

### 10.1 建议的逻辑实体

```text
Protocol（静态描述 + 内部 Adapter）
  id
  displayName
  apiFamily / vendorMetadata?
  authStrategy
  endpointPolicy
  request/response adapter
  taskLifecycle: sync | async
  capability parameter schemas
  testStrategy

Connection（持久化）
  id
  name
  protocolId
  baseUrl
  credentialRef
  timeout / headers / protocol options
  enabled
  securityBinding: origin/domain policy

Model（持久化）
  id
  connectionId
  remoteModelId
  displayName
  modelType: text | image | video | audio
  capabilities[]
  parameterConstraints
  enabled
  defaultFor?

Adapter（系统内部）
  protocolId -> runtime implementation
  不要求用户编辑或理解

Capability（描述符）
  operation
  input slots
  supported modes
  parameter constraints
  output/task semantics
  price/usage semantics?
```

### 10.2 关系图

```text
Protocol 1 ─── N Connection 1 ─── N Model
                    │
                    └─ credentialRef

Protocol Registry ──> Adapter implementation
Model.capabilities ──> Capability descriptors ──> UI fields + test entry
```

### 10.3 关键设计原则

`RECOMMENDATION`：

1. **Connection 必须是稳定实体。** 可以继续复用当前 `provider.id` 值作为 `connection.id`，避免项目引用迁移。
2. **一个 Connection 拥有多个 Model。** 这是当前已有关系，直接承认即可。
3. **Model 默认只属于一个 Connection。** 若以后确需“同一模型定义复用到多个连接”，先引入 ModelTemplate，不要马上做模型与连接多对多。
4. **API Key 通过 credentialRef 引用。** 物理实现可以继续用 `keys[connectionId]`，不必立即拆凭据表。
5. **Protocol 是 API 形态，不是品牌。** Provider/Vendor 只作为连接展示或模板元数据。
6. **Capability 决定 UI。** 参数和测试入口从 Capability descriptor 生成，不在 Kling 页或 Provider drawer 中写死。
7. **Adapter 内部实现，不暴露为用户配置类型。** 用户只配置连接与模型。
8. **Kling 特殊能力通过 Protocol/Capability 扩展表达。** 不需要独立供应商页面。
9. **现阶段 Protocol Registry 可以是静态 TypeScript 注册表。** 不需要动态加载 Provider 或插件。

### 10.4 Capability 建议粒度

不建议把每个模型参数都做成全局固定字段。建议分层：

```text
通用必要条件
  modelType
  operation: generate / edit / understand / transcribe
  sync/async

输入槽位
  text, image, firstFrame, lastFrame, video, audio, mask
  每个槽位有 min/max/required/mutuallyExclusive

参数约束
  duration/range/step
  resolution/allowedValues
  ratio/allowedValues
  audio/boolean/mode
  watermark/HDR/...

供应商扩展
  namespace: "kling"
  typed JSON schema
```

`RECOMMENDATION`：前端只消费经过校验的 descriptor，不能把任意 `other` JSON 直接当成动态表单；任意 JSON 容易把协议缺陷推到运行时。

---

## 11. 三种改造方案对比

### 11.1 总表

| 评估项 | 方案 A：保留结构，只优化 UI | 方案 B：保留适配器，调整 Connection/Model 分层 | 方案 C：完整 Protocol + Connection + Model + Capability |
| --- | --- | --- | --- |
| 当前代码复用 | 最高 | 高 | 中低 |
| 是否解决 Provider 兼作 Connection | 否 | 是 | 是 |
| 是否解决模型嵌套和独立编辑 | 部分 | 是 | 是 |
| 是否解决能力描述不足 | 否 | 可增量解决 | 完整解决 |
| 是否解决新增供应商 UI 分支 | 部分 | 大部分 | 较彻底 |
| 是否解决新增协议仍需代码 | 否 | 仍需静态 Adapter 代码 | 可设计动态注册，但当前授权不允许 |
| 数据迁移 | 无 | 本地 SQLite JSON 结构迁移/兼容层 | 迁移范围最大，可能涉及文本、媒体、任务 |
| OpenAI/Anthropic 影响 | 低 | 中：需决定旧 settings 与新目录唯一源 | 高：可能统一两套系统 |
| Kling DPAPI 影响 | 无 | 可控：保留 `keys`，ID 映射连接；不得解密再加密 | 中高：凭据模型若拆表需迁移 |
| 现有 Kling 任务/UNKNOWN | 无 | 可控：保留 `providerId/modelId` 或做双读 | 中高：状态机/请求结构若同时改风险大 |
| 新增其他媒体模型 | 仍多点改代码 | 可按 Protocol + Capability 增量接入 | 理论上最通用 |
| 开发复杂度 | 低 | 中 | 高 |
| 回归风险 | 低，但治标 | 中 | 高 |
| 是否现在实施 | 不建议单独实施 | **建议现在立项** | 暂不建议完整实施 |

### 11.2 方案 A：保留现有结构，只优化 UI

`FACT`：A 可以改善“供应商/协议/连接”文案、拆分模型编辑入口、把 Kling 测试区改得更通用。

`INFERENCE`：A 不能改变以下事实：

- 模型仍嵌套在 Provider。
- 凭据仍按 Provider ID。
- Protocol 仍是闭集。
- 新增媒体协议仍在多处改代码。

`RECOMMENDATION`：A 可作为 B 的前端过渡设计，不足以单独作为长期方案。

### 11.3 方案 B：保留适配器，调整 Connection/Model 分层

`FACT`：B 可继续复用：

- `packages/modelCatalog/catalog.ts` 中的协议地址和控制面。
- pi-ai 三协议文本适配器。
- Kling Adapter、DPAPI、任务状态机、结果下载保护。

`RECOMMENDATION`：B 应做：

1. 增加 `Connection`、`Model` 独立持久化类型。
2. 用现有 `provider.id` 作为兼容 `connection.id`。
3. `CatalogProvider` 仅作为兼容迁移层或展示投影，逐步退出主路径。
4. `Model` 持有持久化的 type/capabilities/constraints。
5. Protocol 至少提升为静态 descriptor，不立即做动态注册。
6. UI 分为“连接”、“模型”和“按能力测试”三个入口。

`INFERENCE`：B 能解决本次任务中大多数扩展问题，且风险显著低于 C。

### 11.4 方案 C：完整统一架构

`RECOMMENDATION`：C 是长期目标边界，但当前不立即完整实施，原因：

1. 当前唯一真实媒体接入是 Kling。
2. 分支规则禁止动态 Provider/插件和共享，完整动态协议注册与当前安全边界冲突。
3. 文本真实执行尚未在本机目录开放。
4. 同时改数据、协议、任务和 UI 风险过高。
5. 过度抽象可能把 Kling 的临时安全约束复制成无效通用层。

`INFERENCE`：出现以下条件之一时，再升级 C：

- 第二个真实媒体协议进入实施阶段。
- 同一协议明确需要服务多个供应商或 Endpoint。
- 真实文本模型执行迁移到本机目录。
- 经单独批准允许动态/可安装协议适配器。

---

## 12. 推荐方案与阶段

### 12.1 推荐结论

`RECOMMENDATION`：选择**方案 B，保持 C 的实体边界，不做完整动态 C。**

这是一个可逆、分阶段的 B：

```text
Phase 1：数据模型拆层，兼容旧 JSON
Phase 2：协议 descriptor 与 Adapter 注册表静态化
Phase 3：Capability 驱动 UI 和通用测试
Phase 4：文本配置事实源统一，另行批准
Phase 5：具备第二/第三媒体协议后再评估完整 C
```

### 12.2 阶段范围

#### 阶段 1：Connection/Model 数据拆分

预计涉及：

- `toonflow/packages/modelCatalog/catalog.ts`
- `toonflow/apps/desktop/src/modelCatalogStore.ts`
- `toonflow/apps/desktop/src/modelCatalogBridge.ts`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/providerDrawer.vue`
- 必要时新增模型目录 schema/migration 模块

要求：

- 保留当前 `provider.id` 作为 `connection.id`。
- 保留 `keys[providerId]`，不重新加密、不迁移明文。
- 提供旧 `Catalog` 读取兼容层。
- 保持默认模型引用为 `{ connectionId, modelId }`，可暂时继续输出 `providerId` 名称兼容。

#### 阶段 2：静态 Protocol Descriptor 与 Adapter

预计涉及：

- `packages/modelCatalog/catalog.ts`
- `packages/modelCatalog/media.ts`
- `apps/server/src/utils/media/localProviders.ts`
- `apps/desktop/src/modelCatalogLoopback.ts`
- `apps/desktop/src/modelCatalogBridge.ts`

要求：

- 把 `Kling` 的鉴权、Endpoint 策略、提交、查询、状态、错误映射放到独立 Protocol Adapter。
- `localProviders.ts` 保留为分发门面，避免一次性移动高风险代码。
- 不引入动态源码加载。

#### 阶段 3：Capability 驱动 UI 与测试

预计涉及：

- `providerDrawer.vue`
- `catalogPanel.vue`
- `klingTestPanel.vue`
- 新增通用媒体测试组件
- `catalogPreview.ts`

要求：

- Connection 和 Model 分开编辑。
- 测试入口由 Capability + Protocol test strategy 生成。
- Kling 专用测试区可以暂时保留为“供应商诊断”，但不能成为新协议模板。
- 媒体参数从 Model constraint 渲染，避免再写死 3–30 秒、HDR 等通用表单。

#### 阶段 4：文本事实源统一

`UNKNOWN`：以下事项需负责人先决定：

- 旧 `settings.customProviders` 是否迁移到本机 SQLite。
- 是否保留旧设置作为非内测/上游能力。
- 真实文本执行是否在本机网关开放。

未决策前，不建议修改：

- `apps/server/src/utils/ai/provider.ts`
- `apps/server/src/utils/ai/index.ts`
- `apps/web/src/components/settings/panels/languageModel/`

---

## 13. 数据迁移、兼容与风险

### 13.1 本地 Catalog 迁移

`FACT`：当前 JSON 中 `providers[].models[]` 已包含迁移所需的大部分信息。

`RECOMMENDATION`：

- 使用 schema version 字段或兼容解析器，不直接覆盖旧 JSON。
- 迁移时保留 Provider ID 原值作为 Connection ID。
- `keys` 原样保留；禁止解密后写回明文或重新生成新随机 ID。
- 迁移完成后保留一份只读回退路径，直到完成一次重开、默认模型和任务查询回归。

### 13.2 对 OpenAI/Anthropic 的影响

`FACT`：当前 Windows 内测的本机目录文本模型不执行；旧文本设置仍能通过 pi-ai 路径运行，但内测网关会拦截。

`INFERENCE`：数据拆分对现有内测用户主要影响配置展示与默认模型引用，不应当改变真实文本执行；因为真实文本执行目前不在内测链路中。

`RECOMMENDATION`：

- 先做兼容层，不直接迁移旧 `customProviders.apiKey`。
- 不让新 Connection 页面回显旧明文 Key。
- 若将来统一，必须单独立项，不在 UI 美化中顺带处理。

### 13.3 对 DPAPI 的影响

`FACT`：当前密文按 Provider ID 存放，配置快照不含明文。

`RECOMMENDATION`：

- 连接 ID 迁移保持原值。
- 继续使用 `credentialRef = connection.id`。
- 增加凭据与 Origin/域名的绑定校验。当前仅在保存时因 `baseUrl` 变化清 Key，未来应有持久的安全绑定元数据。
- 不在迁移脚本中输出 Key、密文或解密结果。

### 13.4 对 Kling 任务和 UNKNOWN 恢复的影响

`FACT`：任务记录保存 `providerId`、`modelId`，Kling checkpoint 保存：

- `adapter`
- `localTaskId`
- `externalTaskId`
- `providerTaskId`
- `phase`
- `remoteStatus`
- `usage`
- `billing`

证据：

- `toonflow/apps/server/src/utils/media/tasks.ts:40-52`
- `toonflow/apps/server/src/utils/media/localProviders.ts:18-32`
- `toonflow/apps/server/src/utils/media/localProviders.ts:261-282`
- `toonflow/apps/server/src/utils/media/localProviders.ts:431-445`

`RECOMMENDATION`：

- 不重写历史任务文件。
- 新 schema 读取旧 `providerId` 时映射为旧 Connection alias。
- `UNKNOWN` 恢复仍使用原 checkpoint，不重新提交生成。
- Connection 删除/改名应阻止或警告存在活动/UNKNOWN 任务时执行。
- 只有确认无活动任务后才允许废弃旧 ID alias。

### 13.5 对其他媒体模型扩展的影响

`INFERENCE`：

- 方案 B 完成后，新增一个已有 Protocol 的模型主要只需增加 Model + Capability constraint。
- 新增一个全新媒体协议仍需新增静态 Protocol Adapter，但无需新增供应商页面。
- 图像、视频、音频可以共用 Connection/Model 管理面，运行态仍保留各协议自己的异步或同步实现。

### 13.6 回归风险

| 风险 | 影响 | 缓解 |
| --- | --- | --- |
| Provider ID 被改 | 默认模型、项目节点、DPAPI、任务恢复全部受影响 | 保持 ID，不因改名生成新随机 ID |
| Base URL 改变但 Key 保留 | 密钥可能被发往错误服务 | 保留现有清 Key 规则，增加 Origin 绑定 |
| 迁移旧 JSON 时丢模型 | 默认模型被清空 | 迁移前快照 + 兼容只读 + 默认值重算 |
| Capability 过宽 | UI 发送模型不支持参数 | Adapter 前置校验 + descriptor 校验 |
| 通用测试误发真实请求 | 产生费用或外发素材 | 测试策略必须区分模拟/真实，真实测试二次确认 |
| 拆 `localProviders.ts` 过猛 | Kling 状态机回归 | 先抽接口和 descriptor，再逐步移动实现 |

---

## 14. 暂时不建议改动的现有模块

`RECOMMENDATION`：

- `apps/desktop/src/modelCredential.ts` 的 DPAPI 原语。
- `apps/desktop/src/modelCatalogStore.ts` 的 revision 并发控制。
- `apps/desktop/src/modelCatalogBridge.ts` 的 token、origin、同进程可信注册表。
- `apps/desktop/src/connection.ts` 的内测网关边界。
- `apps/server/src/utils/media/tasks.ts` 的任务状态机、checkpoint、文件哈希与 UNKNOWN 语义。
- `apps/server/src/utils/media/generation.ts` 的结果下载域名、DNS/IP、MIME 和大小校验。
- `apps/server/src/utils/media/localProviders.ts` 的 Kling 请求/响应/错误映射，直到已抽出的 Protocol Adapter 验证完成。
- `apps/web/src/components/settings/panels/modelCatalog/klingTestPanel.vue`，直到通用 Capability 测试存在。
- `apps/server/src/utils/ai/index.ts` 与三协议 pi-ai 适配器。
- `apps/server/src/routes/workspaces/files/export.ts` 的本机目录排除规则。
- 旧 `languageModel`、`mediaModel`、动态 Provider 系统，除非先决定唯一事实源。

---

## 15. 尚未查明的问题与负责人决策

### 15.1 必须先决策

| 编号 | 决策 | 为什么必须 |
| --- | --- | --- |
| D1 | 本机 SQLite 是否将成为文本、图像、视频、音频配置的唯一事实源？ | 决定是否迁移旧 `customProviders` / `mediaProviderConfigs` |
| D2 | 同一物理模型是否必须跨多个 Connection 复用？ | 决定是单连接归属，还是需要 ModelTemplate 或模型-连接多对多 |
| D3 | 下一阶段是否只接静态、批准的 Protocol Adapter？ | 决定方案 B 是否足够 |
| D4 | “供应商”是否要求作为独立品牌实体存在？ | 决定是否需要 Vendor/Brand 元数据；无需独立配置页 |
| D5 | 真实媒体协议允许哪些域名、私网、重定向和多账号策略？ | 决定 Protocol descriptor 的安全字段 |
| D6 | Kling 专用测试区是过渡工具还是长期供应商诊断页？ | 决定何时抽取通用测试界面 |
| D7 | 连接/模型删除时，活动或 UNKNOWN 任务如何处理？ | 当前恢复依赖现存目录，误删可能使任务不可恢复 |

### 15.2 暂未查明

| 编号 | 未查明项 | 影响 |
| --- | --- | --- |
| U1 | 负责人实际 `modelCatalog.sqlite` 中的配置数量和 ID 分布 | 影响迁移兼容成本；本次未读取本机状态 |
| U2 | 旧 `settings.customProviders` 是否已有真实配置 | 决定文本迁移是否需要兼容与提示；本次未读取实际设置文件 |
| U3 | 用户对“协议”和“供应商”概念的实际理解 | 影响 UI 文案与引导方式 |
| U4 | 未来首批图像/视频供应商及其实 API 形态 | 决定 Capability schema 的最小必要子集 |
| U5 | 许可证、商业分发和真实计费范围 | 不扩大本次审计授权 |

---

## 16. 若批准下一阶段，预计修改模块

### 16.1 最小阶段 1 范围

- `toonflow/packages/modelCatalog/catalog.ts`
- `toonflow/apps/desktop/src/modelCatalogStore.ts`
- `toonflow/apps/desktop/src/modelCatalogBridge.ts`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/providerDrawer.vue`
- 必要时新增小驼峰命名的本地 schema/migration 模块

### 16.2 阶段 2 范围

- `toonflow/packages/modelCatalog/media.ts`
- `toonflow/apps/server/src/utils/media/localProviders.ts`
- `toonflow/apps/desktop/src/modelCatalogLoopback.ts`
- `toonflow/apps/desktop/src/modelCatalogBridge.ts`
- 必要时新增 Kling Protocol Adapter 文件，`localProviders.ts` 暂时保留为分发门面

### 16.3 阶段 3 范围

- `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/providerDrawer.vue`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPreview.ts`
- 通用 Capability 测试组件
- `klingTestPanel.vue` 的保留/迁移决策

### 16.4 暂不纳入

- 动态 Provider/插件加载。
- 真实模型连接或真实计费。
- 旧工作区或审计原件改动。
- 文本真实执行网关开放。
- 项目格式或包名迁移。

---

## 17. 最终判断

`FACT`：当前配置中心不是完全没有分层；它已经有协议字段、连接式地址/凭据字段、模型列表和默认能力引用。

`FACT`：但当前分层是不完整的：

- Protocol 只是闭集枚举。
- Connection 隐藏在 Provider 中。
- Model 嵌套在 Connection 中。
- Capability 只是粗粒度标签。
- Kling 的协议、模型、参数和测试仍强烈绑定供应商。

`RECOMMENDATION`：存在明显的 Provider 与 Protocol/Connection 耦合，长期会让每个新媒体供应商增加前端条件、Adapter 分支和测试面板。应统一，但应以方案 B 渐进完成，不应立即追求完整动态方案 C。

建议下一次评审只批准三件事：

1. 是否以“Connection + Model”作为下一阶段正式数据边界。
2. 是否允许保留当前 `provider.id` 作为 Connection ID，以降低 DPAPI、项目和任务迁移风险。
3. 是否先只支持静态 Protocol Adapter，暂不做动态协议注册。

在这三项决策明确前，不进入代码改造阶段。

---

## 附录：核心证据索引

| 结论 | 主要文件与行号 |
| --- | --- |
| 当前 Provider 是合并实体 | `toonflow/packages/modelCatalog/catalog.ts:20-24` |
| Protocol 是闭集枚举 | `toonflow/packages/modelCatalog/catalog.ts:8-14` |
| SQLite 单行 JSON + keys | `toonflow/apps/desktop/src/modelCatalogStore.ts:7-41` |
| DPAPI 保护 | `toonflow/apps/desktop/src/modelCredential.ts:4-38` |
| 桌面桥接与密钥不回显 | `toonflow/apps/desktop/src/modelCatalogBridge.ts:47-98` |
| Kling Adapter 和固定 Endpoint | `toonflow/apps/server/src/utils/media/localProviders.ts:8-11, 367-445, 448-506` |
| Kling UNKNOWN 恢复 | `toonflow/apps/server/src/utils/media/tasks.ts:535-590` |
| 媒体结果域名保护 | `toonflow/apps/server/src/utils/media/generation.ts:104-106, 141-156` |
| 文本三协议适配 | `toonflow/apps/server/src/utils/ai/index.ts:81-85, 187-247` |
| 旧文本配置含 apiKey | `toonflow/apps/web/src/stores/settings.ts:170-181`；`toonflow/apps/server/src/utils/ai/provider.ts:35-48` |
| 新 UI 先选协议但叫供应商 | `toonflow/apps/web/src/components/settings/panels/modelCatalog/providerDrawer.vue:3-59` |
| Kling 测试与固定模型 ID | `toonflow/apps/web/src/components/settings/panels/modelCatalog/klingTestPanel.vue:105-108, 297-354` |
| 内测只显示模型配置页 | `toonflow/apps/web/src/components/settings/index.vue:112-122` |
| 内测网关只放行媒体接口 | `toonflow/apps/desktop/src/connection.ts:113-125` |
| 项目导出排除本机目录 | `toonflow/apps/server/src/routes/workspaces/files/export.ts:17-31` |
