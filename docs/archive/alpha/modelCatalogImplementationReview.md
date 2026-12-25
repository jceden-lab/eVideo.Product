# eVideo 模型配置中心阶段一实施审阅记录

2026-12-08（上海）｜只读检查与工程实施规划审阅

状态：**PLAN_READY_FOR_OWNER_REVIEW**

本记录已同步负责人最终审阅意见及对应风险、阶段门禁和测试状态修订。

配套方案：[eVideo 模型配置中心重构工程实施方案](modelCatalogRefactorPlan.md)

本文记录本轮材料检查、源码事实、设计图审阅、架构与 UI 映射、风险、阶段依赖、待决事项和
Git 安全结果。本文不是业务实施、数据库迁移、UI 验收或真实供应商测试报告。

## 0. 标识口径

- `FACT`：由当前源码、SQL、类型定义或只读 Git 元数据直接证明。
- `INFERENCE`：由事实推导，但尚无运行态或迁移验证。
- `RECOMMENDATION`：建议，需负责人批准。
- `UNKNOWN`：证据不足或本轮禁止读取。
- `CURRENTLY_VERIFIED`：本轮有实际证据。
- `PLAN_REQUIRED`：后续实施必须执行的测试。
- `NOT_TESTED`：本轮未执行。

## 1. 材料检查结果

### 1.1 架构审计报告

| 项目 | 结果 | 状态 |
| --- | --- | --- |
| 路径 | `docs/modelCatalogArchitectureAudit.md` | `CURRENTLY_VERIFIED` |
| 大小 | 55,265 bytes | `CURRENTLY_VERIFIED` |
| 内容 | 已读取并核对当前 Provider、SQLite、DPAPI、Kling、UI 和扩展风险 | `CURRENTLY_VERIFIED` |

### 1.2 四张 UI 设计图

| 文件 | 尺寸 | 大小 | SHA-256 | 审阅状态 |
| --- | --- | ---: | --- | --- |
| `docs/design/model-catalog/01-model-connections.png` | 1824×1280 | 673,317 bytes | `8AEDFD0B512137E11917D1283998118364F7956D9EF7E970623106551C79CE13` | `CURRENTLY_VERIFIED` |
| `docs/design/model-catalog/02-model-catalog.png` | 1833×1286 | 1,099,443 bytes | `B0D5001EEC5E1DD22207D33695853111313ADE3B1D51AE9B6F51F0D940B851C6` | `CURRENTLY_VERIFIED` |
| `docs/design/model-catalog/03-model-editor.png` | 1824×1280 | 1,229,717 bytes | `238654442D605E64318DF64D13B63C58B25F9286E969DB614C037D00AC2EB02E` | `CURRENTLY_VERIFIED` |
| `docs/design/model-catalog/04-default-models.png` | 1824×1280 | 1,572,602 bytes | `832E033A03EC57A7DF0AFB1572A4A6A211A2B7399D7DA66FDDD9B2AAD8D5D9C1` | `CURRENTLY_VERIFIED` |

四张图已逐张查看，没有缺失、损坏或替代文件。

### 1.3 目标文档

| 文档 | 本轮开始时 | 当前 |
| --- | --- | --- |
| `docs/modelCatalogRefactorPlan.md` | 不存在 | 本轮新增 |
| `docs/modelCatalogImplementationReview.md` | 不存在 | 本轮新增 |

### 1.4 本轮禁止的数据与操作

`NOT_TESTED` 且未读取：

- 真实 `modelCatalog.sqlite`；
- 真实 `settings.json`；
- 真实 API Key、Token、密码或 DPAPI 密文；
- 用户私有项目、真实任务和素材；
- 供应商实际响应和费用信息。

`NOT_TESTED` 且未执行：

- 数据库迁移；
- 正式 API 调用、任务创建、素材上传；
- 业务代码、IPC、Bridge、Adapter 或正式 UI 修改；
- 类型检查、构建、安装、端到端 UI 或真实桌面回归；
- 测试模块、fixture 或自检脚本新增。

## 2. 当前架构摘要

### 2.1 生效链路

- Windows 内测设置页只展示新的 `modelCatalog`，旧文本/媒体设置页不挂载。
- 桌面主窗口只在 Windows x64 本机内测、非远端、非 host mode 时注册模型目录 preload
  和宿主处理器。
- Renderer 使用 token + origin 校验的桥读取本机目录；不直接读 DPAPI。
- Windows 网关开放 `/api/ai/media/models` 和媒体任务接口，阻断真实文本模型、动态
  Provider、插件和共享入口。

主要证据：

- `toonflow/apps/web/src/components/settings/index.vue:112-122`；
- `toonflow/apps/desktop/src/index.ts:178-190, 259-260, 407-413`；
- `toonflow/apps/desktop/src/modelCatalogBridge.ts:9-98`；
- `toonflow/apps/desktop/src/connection.ts:113-125`。

### 2.2 数据

`FACT`：当前 SQLite 是一个 `catalog` 单行快照：

```sql
CREATE TABLE IF NOT EXISTS catalog (
  id INTEGER PRIMARY KEY CHECK(id=1),
  revision INTEGER NOT NULL,
  config TEXT NOT NULL,
  keys TEXT NOT NULL
);
```

- `config` 保存 `{ providers, defaults }`；
- `keys` 保存 `{ [provider.id]: DPAPI ciphertext }`；
- 不存在独立 Connection、Model 或 Capability 表；
- 保存时比较 revision 后一次更新 config/keys/revision。

证据：`toonflow/apps/desktop/src/modelCatalogStore.ts:7-41`。

### 2.3 事务与 WAL

- `FACT`：保存使用 `db.transaction` 和 `save.immediate`。
- `FACT`：源码设置 `PRAGMA busy_timeout = 1500`。
- `FACT`：源码未显式设置 WAL。
- `FACT`：源码没有模型目录专用的备份/恢复机制。
- `FACT`：当前旧版 SELECT/UPDATE 不认识未来 `schemaVersion` 或数据库层写入围栏。
- `UNKNOWN`：现有真实数据库的实际 `journal_mode`。

不得把“未写 WAL PRAGMA”写成“一定不是 WAL”；也不得把单次事务证明扩展为多进程安全。
迁移备份必须使用 SQLite Backup API 或 `VACUUM INTO` 等一致性方式，覆盖 WAL 中已提交数据；
不得把简单复制正在使用的主数据库文件当作完整备份。
备份必须位于应用数据目录并设置 Windows 当前用户专属 ACL；ACL、磁盘空间、目标冲突或
完整性验证失败时停止迁移，不覆盖、不自动删除原备份。

`RECOMMENDATION`：新程序使用精确 schemaVersion 检查；旧程序保护通过
`writeEpoch` + UPDATE/DELETE Trigger 作为候选数据库层围栏。Trigger 和旧程序实际行为均未
实现或验证，A2 必须用实际旧版 Windows x64 程序在隔离副本上证明，否则不得声称具备保护。

### 2.4 ID 与凭据

- 旧 `provider.id` 是 Provider 容器 ID，也是 DPAPI keys 的索引。
- 旧 `model.id` 同时承担本地引用和远端模型 ID。
- 默认模型引用为 `{ providerId, modelId }`。
- 项目节点通常存组合键，媒体任务存 providerId + modelId。
- DPAPI 使用 Windows 当前用户范围，`UI_FORBIDDEN`，不是 `LOCAL_MACHINE`。

结论：保留旧 ID 是兼容默认值、项目和任务的首要条件；但本地 Model ID 与 remoteModelId
应在目标结构中分离。

凭据完整性规则：

- 每个 Key 索引必须对应有效或归档 Connection；
- Connection 可以没有 Key；
- 只有声明认证要求的 Protocol 才在新测试/新任务前要求凭据；
- 不允许孤立 Key；
- `canOpen` 逐 Connection 记录，不是全目录统一强制条件；
- 归档 Connection 保留 DPAPI 索引，不因隐藏而删除。

### 2.5 默认模型

`FACT`：

- SQLite 已保存五类默认值引用；
- 设置页已经展示五类下拉；
- 默认值当前没有统一进入所有业务消费者；
- 媒体节点通常在空配置时选择上次本地选择或列表第一项；
- 文本节点和视觉分析节点也使用类似“第一项”策略。

`INFERENCE`：现有默认值更接近配置中心数据，而不是统一的新任务默认解析服务。因此需要用
资格状态和消费路径判定“已配置”与“可执行”的差异。

### 2.6 旧配置事实源

`customProviders` 和 `mediaProviderConfigs` 仍存在源码读取/写入：

- 旧文本设置与 Provider；
- 旧媒体设置与动态 Provider；
- 旧余额、匿名统计和部分欢迎页判断；
- 多租户 Provider Adapter。

Windows 本机内测 UI 隐藏旧面板，网关阻断旧执行入口，但旧配置代码不是可安全删除的死代码。
本期不读取、不迁移、不清理、不双写。

## 3. 已确认的架构决策

1. 逻辑边界采用 `Protocol + Connection + Model + Capability`。
2. 一个 Protocol 可关联多个 Connection。
3. 一个 Connection 可关联多个 Model。
4. 一个 Model 可声明多个 Capability，Capability 参数属于 Model。
5. 保留旧 `provider.id` 值并迁移为 Connection ID。
6. 使用静态 Protocol Descriptor + Adapter Registry，不做动态插件。
7. 保留 OpenAI、Anthropic、Kling Adapter、DPAPI、任务状态机和 `UNKNOWN` 语义。
8. SQLite 优先采用单行版本化快照，但阶段 A 仍需用迁移和恢复证据确认门禁。
9. 五类默认槽位全部建模，但能力、Adapter、授权和运行时可用必须分层。
10. 旧文本/媒体配置不纳入本期迁移，只记录共存和安全准入条件。
11. Key 索引必须从属于 Connection；无 Key Connection 合法，孤立 Key 不允许。
12. 归档 Connection 禁止新任务，但历史任务可查询/展示，恢复只查原远端任务。
13. Adapter 优先由 `protocolId + capabilityId + Model Profile` 静态解析，不作为常规
    ModelCapability 持久字段。
14. Connection 创建后 Protocol 默认不可修改，变更优先新建 Connection。
15. 具备版本检查的应用面对更高 schemaVersion 必须停止写入，不降级、不重置；不认识该列
    的旧程序由数据库层围栏或更强隔离另行保护。
16. loopback 只属于 synthetic 开发/测试能力，生产构建不注册。
17. 阶段 A 分为 A1/A2，独立验收报告获批前不得进入正式数据层改造。
18. 旧程序可能不认识 schemaVersion，数据库层写入围栏只能作为候选，必须由 A2 用实际
    旧版程序验证；未验证前不得称为既有保护。
19. 归档/禁用、默认引用清除必须在确认后同事务完成，失败全部保持原状。
20. 新任务解析、历史展示解析和历史恢复解析必须分离；归档项不得临时启用绕过限制。
21. 执行快照在 A 只定义结构和旧任务兼容读取，C 写入新任务，E 验证。
22. Capability settings 和 Model Profile 使用显式版本；未知高版本保留原值并失败关闭。
23. Endpoint 使用 Descriptor canonicalization；无语义规范化不误清 Key，有效变化原子清 Key。
24. 备份仅写入应用数据目录，使用当前用户 ACL；创建或验证失败不得开始迁移。

## 4. 四张设计图审阅

### 4.1 模型连接

视觉基准：

- 设置弹窗左侧分类，模型页顶部三级导航；
- “模型连接”表格展示名称、协议、Endpoint、状态、模型数、操作；
- 右侧新增连接抽屉。

业务调整：

- API Key 不提供明文显示/隐藏；
- Kling Endpoint 固定官方地址并只读；
- 状态是当前会话信息，不是永久健康证明；
- 删除优先归档；
- 协议字段由 Descriptor 决定。

### 4.2 模型目录

视觉基准：

- 顶部统计；
- 搜索、连接、能力、状态筛选；
- 模型名、Model ID、所属连接、能力、状态、操作表格；
- 右侧新增模型抽屉。

业务调整：

- 明确区分本地 Model ID 和 remoteModelId；
- 统计只使用真实目录数据；
- 如图中模拟模型或能力不匹配源码，按真实数据替换；
- 不展示无生产 Adapter 的可执行操作。

### 4.3 模型编辑器

视觉基准：

- 所属连接、显示名、模型 ID、说明、启用状态；
- 能力多选；
- 视频能力下方动态参数区。

业务调整：

- 参数由 Capability Descriptor/Model Profile 生成；
- Kling 固定范围由 Adapter 校验；
- 不采用图中无源码依据的固定值；
- 不把协议专属参数全部放入通用配置；
- 不提供 adapter 下拉让用户自由绕过协议约束。

### 4.4 默认模型

视觉基准：

- 对话、识图、生图、生视频、转写五类；
- 每类模型下拉与所属连接说明；
- 保存/取消底部操作。

业务调整：

- 五类都保留配置槽位；
- 默认候选需配置、声明、注册、授权四项合格；
- 运行时可用状态单独显示；
- 无真实 Adapter 的类别显示不可用和原因；
- 修改只影响后续任务，不回写历史。

## 5. 架构与 UI 映射

| UI 元素 | 数据来源 | 资格/状态 | 禁止的替代做法 |
| --- | --- | --- | --- |
| Connection 列表 | `connections[]` | enabled/archived + 会话测试状态 | 不把显示名当 ID |
| Protocol 字段 | Protocol Descriptor | 创建后只读 | 不按设计图硬编码字段或直接切换 |
| Endpoint | Connection.endpoint | Descriptor 校验 | 不放宽 Kling 域名 |
| Key 状态 | DPAPI keys 投影 | stored/unavailable/未设置 | 不显示明文；不允许孤立 Key |
| 模型列表 | `models[]` | Connection.Model 引用 | 不读切换后的旧配置 |
| 能力标签 | ModelCapability[] | declared | 不只靠 UI 标签决定执行 |
| 动态参数 | Capability + Model Profile | 校验后的子集 | 不塞入协议专属 JSON |
| 默认下拉 | defaults + eligibility | configured/authorized | 不因测试成功就授权 |
| Kling 状态 | 任务 JSON + checkpoint | active/UNKNOWN/终态 | 不把本地取消当远端取消 |
| 历史配置 | 活跃或归档 Connection/Model | archived fallback | 不依赖已硬删除配置 |

## 6. 关键技术风险

| 编号 | 风险 | 等级 | 缓解 |
| --- | --- | --- | --- |
| R1 | 旧 ID 被改写导致默认、项目、任务和 DPAPI 失配 | 高 | 连接 ID 原样保留；禁止批量重建 |
| R2 | 迁移失败造成单行 config 部分更新 | 高 | 一致性备份 + `BEGIN IMMEDIATE` + 失败回滚 |
| R3 | keys 被解密、重新加密或进入日志 | 高 | 迁移只搬 JSON；合成凭据验证；输出脱敏 |
| R4 | v2 写入后旧版本直接覆盖 | 高 | 新程序版本检查 + `writeEpoch` Trigger 候选；A2 实际旧程序验证 |
| R5 | 物理删除破坏历史任务恢复 | 高 | 软删除；未终态任务禁用硬删除；任务快照 |
| R6 | customProviders 与新 SQLite 形成双事实源 | 高 | 本期隔离；迁移另立准入条件 |
| R7 | loopback 被误认成真实 Adapter | 高 | executionKind 区分；生产和合成资格分离 |
| R8 | 按 UI 图实现不存在的生图/转写 | 中高 | 五类槽位建模但无资格显示原因 |
| R9 | model.api 旧覆盖项被静默丢失 | 中高 | 保留 legacy 元数据并记录冲突 |
| R10 | Kling 固定 Endpoint、参数或恢复语义被泛化 | 高 | 保留专属 Adapter；Protocol 只做描述 |
| R11 | 同一 Connection 的 remoteModelId 冲突 | 中高 | 严格唯一约束；冲突迁移中止 |
| R12 | 设置弹窗窄窗表格不可操作 | 中 | 局部滚动/分组行；真实视口回归 |
| R13 | 默认值指向已禁用模型 | 中高 | 保存时事务复核；不静默换模型 |
| R14 | 真实数据库 WAL/数据分布未知 | 中 | 阶段 A 使用临时副本和隔离观测 |
| R15 | Key 集合与 Connection 被错误要求一一对应 | 高 | 允许无 Key；禁止孤立 Key；认证协议单独检查 |
| R16 | 归档后错误创建新任务或误判可恢复 | 高 | 归档禁新任务；历史只查原任务；凭据不可用显式待核对 |
| R17 | 持久 adapterId 绑定过时 | 中高 | Protocol/Capability/Profile 静态解析；仅迁移兼容保留旧值 |
| R18 | 旧应用覆盖更高 schemaVersion | 高 | 写入前版本复核；拒绝降级和空配置重置 |
| R19 | 简单复制 WAL 数据库造成不完整备份 | 高 | 使用 Backup API/`VACUUM INTO` 并执行完整性检查 |
| R20 | 旧程序不认识 schemaVersion 仍尝试保存 | 高 | `writeEpoch` + Trigger 候选；A2 实际旧程序验证；失败则改用更强隔离 |
| R21 | 归档/禁用与默认清除分步提交 | 高 | 先列影响，确认后同事务；失败全部回滚 |
| R22 | 新任务与历史恢复复用同一解析入口 | 高 | 三套解析职责分离；归档不临时启用 |
| R23 | 执行快照过早改动任务提交链路 | 中高 | A 只读兼容，C 写入，E 验证 |
| R24 | Capability/Profile 参数升级被静默清空 | 高 | 显式版本和无损迁移；未知高版本失败关闭 |
| R25 | Endpoint 规范化误清或漏清 Key | 高 | Descriptor canonicalization + 同事务清除/回滚 |
| R26 | 备份 ACL、磁盘或冲突失败后仍迁移 | 高 | 备份失败即停止；不覆盖、不自动删除 |

## 7. 实施阶段与依赖

```text
A1 类型、Schema、迁移原型和合成测试
  ↓
A2 隔离副本、回滚、备份恢复和 DPAPI 合成验证
  ↓
A 独立验收批准与正式数据层门禁
  ↓
B Protocol Descriptor、Adapter Registry
  ↓
C Connection、Model、Capability 管理
  ↓
D 模型配置中心 UI、默认模型
  ↓
E 回归验证、交付
```

| 阶段 | 目标 | 主要依赖 | 回滚基础 | 负责人确认 |
| --- | --- | --- | --- | --- |
| A1 | 类型、Schema、Trigger/`writeEpoch` 原型、迁移与合成数据 | 单行候选批准 | 仅临时数据库 | A1 报告 |
| A2 | 隔离副本、回滚、ACL/WAL 备份、DPAPI 合成、实际旧程序读写验证 | A1 报告批准 | 事务 + SQLite 一致性备份 | A2 报告 |
| A | 正式数据层改造门禁 | A1/A2 报告批准 | 事务 + 备份 | 正式进入授权 |
| B | 静态协议描述和 Adapter 解析 | A 批准、执行授权不变 | 旧实现门面 | 协议字段、loopback buildScope |
| C | 独立 CRUD、凭据/Endpoint、归档、默认同事务、任务快照写入 | A/B、任务引用查询 | 兼容投影 + 备份 | 删除门槛和凭据恢复 |
| D | 三页 UI、动态能力表单、默认模型 | A/B/C、视觉确认 | 旧 UI 挂载开关 + 备份 | 视觉签字与不可用文案 |
| E | 快照/恢复/UI/构建回归、交付证据 | A–D、隔离环境 | 代码回退 + 数据备份 | 环境和真实测试授权 |

详细范围、风险、验收和回滚见配套方案第 9 节。

## 8. 测试状态

### 8.1 当前已验证

`CURRENTLY_VERIFIED`：

- 架构审计报告存在且已读取；
- 四张设计图存在、尺寸/摘要已记录且逐张审阅；
- 当前分支、HEAD、工作树和暂存状态已只读核对；
- 当前 SQLite 建表、revision、事务、DPAPI 索引、Kling Adapter、任务状态和默认值消费
  路径已做源码核对。

### 8.2 尚未测试

`NOT_TESTED`：

- 类型检查；
- 构建；
- 数据库迁移；
- 备份恢复；
- DPAPI 迁移；
- UI 实际交互；
- 桌面启动；
- Kling 合成协议回归；
- 真实供应商连接和生成；
- 安装、升级、卸载、干净机。

### 8.3 测试计划必须覆盖

`PLAN_REQUIRED`：可靠 SQLite 备份、WAL 一致性、当前用户 ACL、备份失败停止迁移、迁移
回滚、高版本拒绝写入、实际旧程序访问 v2 副本的读写行为、旧程序读取备份、无 Key
Connection、孤立 Key、归档 Key、默认清除同事务、三套任务解析、归档后新任务阻止与历史
任务恢复、执行快照分阶段、Capability/Profile 版本迁移、Endpoint canonicalization、
静态 Adapter 解析、Protocol 不可切换、五类默认资格、loopback 生产隔离、Kling
`UNKNOWN`、UI 响应式和构建。完整矩阵见配套方案第 10 节。

### 8.4 证据不足

`UNKNOWN`：

- 真实 SQLite 的 schemaVersion、数据量、ID 分布和 WAL 模式；
- 真实 `settings.json` 中旧配置数量；
- `model.api` 覆盖数据；
- 旧版程序读取 v2 副本时的实际行为；
- 旧版程序是否能被 Trigger 稳定阻止写入；
- 现有 Capability/Profile 参数的实际版本分布；
- 跨用户 DPAPI；
- 真实 Kling 账号、任务和计费状态；
- 未来第二媒体协议和生图/转写的真实接口。

## 9. 尚待负责人决定

进入阶段 A 前：

1. 单行 v2 快照是否批准为实施候选，并接受迁移/恢复门禁。
2. 迁移备份的位置、保留数量和清理责任。
3. 软删除/归档字段和操作入口。
4. 阶段 A 快照类型、旧任务兼容读取和 C 阶段写入字段的最终命名。
5. 旧 `model.api` 兼容多久、何时废弃。
6. A1 独立验收报告是否通过。
7. A2 独立验收报告是否通过，以及是否批准进入正式数据层改造。
8. A2 使用哪一个实际旧版 Windows x64 构建，及其版本、摘要和批准来源。
9. 如果 Trigger 无法证明安全，是否改为新数据库文件隔离或明确禁止旧程序打开。

进入阶段 D 前：

1. 五类默认槽位的不可用原因文案。
2. 连接测试状态是否只保留在会话内。
3. Kling 专属测试区保留或迁移为通用测试。
4. 最终视觉和窄窗降级方案。

进入阶段 E 前：

1. 验收环境是开发机还是干净机。
2. 是否另行批准真实 Kling 前置测试。
3. 安装、升级、卸载和签名是否纳入本轮。

## 10. 本轮修改文件与 Git 安全

### 10.1 本轮涉及文件

- `docs/modelCatalogRefactorPlan.md`；
- `docs/modelCatalogImplementationReview.md`。

这两份文档是本轮唯一允许修改的文件；其余业务代码、审计原件和用户未提交修改保持不变。

### 10.2 用户既有工作区（不含两份规划文档）

已修改 16 个文件：

- `docs/modelProviderDesign.md`；
- `toonflow/apps/desktop/src/connection.ts`；
- `toonflow/apps/desktop/src/modelCatalogBridge.ts`；
- `toonflow/apps/desktop/src/modelCatalogLoopback.ts`；
- `toonflow/apps/desktop/src/modelCatalogStore.ts`；
- `toonflow/apps/desktop/src/modelCredential.ts`；
- `toonflow/apps/server/package.json`；
- `toonflow/apps/server/src/utils/media/generation.ts`；
- `toonflow/apps/server/src/utils/media/tasks.ts`；
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue`；
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPreview.ts`；
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/providerDrawer.vue`；
- `toonflow/hutch.config.ts`；
- `toonflow/packages/modelCatalog/catalog.ts`；
- `toonflow/packages/modelCatalog/media.ts`；
- `toonflow/packages/nodeScaffold/src/nodeAi.ts`。

未跟踪 5 个文件：

- `docs/klingVideoOmniImplementation.md`；
- `docs/modelCatalogArchitectureAudit.md`；
- `docs/windowsBuildRecoveryAndKlingPreflight.md`；
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/klingTestPanel.vue`；
- `toonflow/packages/modelCatalog/host.ts`。

### 10.3 Git 基线

- 分支：`codex/eVideo-V0.1.0.0`；
- HEAD：`8ccaf94c92a19f1fd054f65074c3a1caedc9f9fc`；
- 暂存区：空；
- 本轮开始时既有修改/未跟踪文件内容摘要：
  `C714DB2F197FCEFF310CABBC1FD626B2FBA85B8DA2BE82655563C1D38B7D7F77`。

该摘要对每个既有文件计算 SHA-256，再按路径排序拼接计算聚合 SHA-256。最终安全复核应排除
本轮两份新增文档后重新计算，并与该值一致。

### 10.4 安全结论

- `FACT`：本轮仅新增两份计划/审阅文档。
- `NOT_TESTED`：未执行正式迁移、真实 API、生成任务或安装操作。
- `CURRENTLY_VERIFIED`：未读取真实凭据、真实 SQLite 和用户私有设置。
- 既有 16 个修改文件和 5 个未跟踪文件必须在交付前复核保持原样。

## 11. 最终状态

本记录与配套方案构成阶段一文档交付。

最终状态：**PLAN_READY_FOR_OWNER_REVIEW**

负责人审阅并明确批准前，不开始正式业务代码实施。
