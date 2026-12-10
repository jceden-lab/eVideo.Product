# eVideo 模型配置中心重构 A1 验收报告

2026-12-08（上海）｜状态：**A1_IMPLEMENTATION_COMPLETE_PENDING_OWNER_REVIEW**

本报告只验收 A1。A2 未启动，正式数据层、正式任务提交链路、Bridge、Store 和真实用户数据均未改动。

## 1. 结论

A1 的隔离原型已完成，并在 Windows 开发机上通过：

- 独立严格 TypeScript 类型检查；
- 19 个合成测试，0 失败，99 个断言；
- 迁移成功、重复迁移、迁移失败回滚、孤立 Key 拒绝、旧程序三列写入围栏、
  Connection/Model/Default 引用、Endpoint 凭据生命周期、默认项事务清除、
  Capability 版本和归档任务解析分离。

A1 范围内没有 FAIL 项。以下内容明确不属于 A1 已完成证据，不能标记为 PASS：

- 实际旧版 Windows x64 程序读取或写入 v2 副本；
- 文件型 SQLite 的备份、WAL 一致性和恢复；
- Windows 当前用户 ACL；
- 真实 DPAPI 合成密文往返；
- 磁盘不足、备份冲突、备份校验失败等文件系统故障。

这些项目全部进入 A2，未因 A1 原型通过而被豁免。A1 完成不代表可以进入正式数据层改造。

## 2. 实施内容

| 文件 | A1 职责 |
| --- | --- |
| [protocolRegistryA1.ts](../toonflow/packages/modelCatalog/protocolRegistryA1.ts) | 静态 Protocol Descriptor、Adapter Registry、模块级 Profile/Adapter 解析、Endpoint canonicalizer |
| [catalogV2.ts](../toonflow/packages/modelCatalog/catalogV2.ts) | v2 类型、运行时结构/引用/版本校验、默认资格、协议不可变、归档解析边界、无密钥执行快照 |
| [migrationA1.ts](../toonflow/packages/modelCatalog/migrationA1.ts) | 单行 v2 SQLite Schema、旧程序写入围栏、v1→v2 迁移、事务更新原型、Endpoint Key 清除、默认项清除 |
| [modelCatalogA1.test.ts](../toonflow/tests/modelCatalogA1/modelCatalogA1.test.ts) | 完全合成的 v1/v2 快照与 SQLite `:memory:` 门禁测试 |

未修改：

- `toonflow/apps/desktop/src/modelCatalogStore.ts`；
- `toonflow/apps/desktop/src/modelCatalogBridge.ts`；
- `toonflow/apps/server/src/utils/media/tasks.ts`；
- 正式 UI、任务提交、Provider 调用；
- 既有用户改动。

## 3. 冻结的 A1 规则

### 3.1 SQLite v2

单行 `catalog` 表新增：

- `schemaVersion INTEGER NOT NULL`：唯一权威版本位置，不写入 `config` JSON；
- `writeEpoch INTEGER NOT NULL`：新程序每次成功写入必须单调递增；
- `revision INTEGER`：继续承担快照并发控制。

当前目标版本为 `schemaVersion=2`，新库初始 `writeEpoch=1`。高于当前版本的目录只读失败关闭，不降级、不重置。

旧程序写入围栏使用：

- `catalogGuardUpdate`：旧程序未增加 `writeEpoch` 的 UPDATE 被中止；
- `catalogGuardDelete`：v2 行 DELETE 被中止。

上述 Trigger 已在真实 Bun `bun:sqlite` 内存库中验证。它只证明 SQL 行为，**不证明实际旧版程序已被安全阻止**。

### 3.2 稳定引用

- `Connection.id` 原样继承旧 `provider.id`；
- `Model.id` 为本地稳定 ID，迁移时初始 `remoteModelId` 与旧模型 ID 相同；
- 同一 Connection 内 `Model.id` 与 `remoteModelId` 分别唯一；
- 不同 Connection 可使用相同 `remoteModelId`；
- 默认引用统一为 `{ connectionId, modelId }`；
- `keys` 索引继续等于 Connection ID，不以 `credentialRef` 重复持久化；
- Connection 可以没有 Key，但每个 Key 索引必须对应存在或归档的 Connection。

### 3.3 Capability 与 Adapter

- Capability settings schema 版本固定为静态源码中的 v1；
- Model Profile 版本属于静态源码，ModelCapability 只保存实际引用版本；
- v1 settings 进行未知字段、枚举、范围及 HDR/720p 冲突校验；
- 高于当前 settings schema 的原始值保留，目录进入只读兼容状态；
- 高于当前已知 Profile 版本的能力不可执行，但原始配置不删除；
- Adapter 由 `protocolId + capabilityId + profile` 唯一解析，不依赖常规持久化 `adapterId`；
- Kling 始终解析到 `klingVideoOmni`；
- loopback 标记为 `synthetic`，只在 development/test build scope 注册；
- production build scope 下 loopback 不进入默认资格。

### 3.4 Endpoint 与凭据

- Endpoint 比较使用 Protocol Descriptor 的 canonical effective endpoint；
- scheme/host 大小写、默认端口、尾部斜杠等价不触发 Key 清除；
- origin/path 等有效语义变化时，`preserve` 会被转换为清除旧 Key；
- Endpoint、Key 和 revision/writeEpoch 在单一 SQLite 事务内更新；
- 人为触发事务失败后，整行保持一致；
- Kling 仍只接受固定北京 Endpoint；
- `keyStatus` 不属于 v2 持久配置；A1 只记录不透明 Key 索引是否存在。

### 3.5 默认项

- 清除默认项必须带明确确认和当前精确引用；
- 当前引用不一致时失败关闭；
- 归档/禁用导致资格消失时只清除受影响默认项，不自动替换；
- 清除、config 和 revision/writeEpoch 在同一事务完成；
- 未经确认或失败时保持原状。

### 3.6 历史任务恢复

- `newTask` 查找排除禁用或归档 Connection；
- `historyDisplay` 允许展示归档 Connection；
- `historyRecovery` 明确只返回 `queryExistingTask`；
- A1 不接入正式任务链路，也不重新提交生成。

## 4. 验证证据

环境：Windows 开发机，不是干净机，不是安装/升级/生成证据。

工具：

- 锁定来源：`toonflow/package.json` 的 `packageManager: bun@1.4.3`；
- 实际执行：`D:\DevHome\.bun\install\cache\@oven\bun-windows-x64@1.4.3@@@1\bin\bun.exe`；
- Bun：`1.4.3`，SHA-256 `095DB4ABAE203D42F29FDEC26DA4A882FCDE6333CDD84E40C0C7828C0CF543F6`；
- TypeScript：工作区依赖 `7.0.2`。

类型检查：

```powershell
bun node_modules/typescript/bin/tsc --noEmit --strict --noUnusedLocals --noUnusedParameters `
  --skipLibCheck --target ESNext --module Preserve --moduleResolution Bundler --types bun `
  packages/modelCatalog/protocolRegistryA1.ts `
  packages/modelCatalog/catalogV2.ts `
  packages/modelCatalog/migrationA1.ts `
  tests/modelCatalogA1/modelCatalogA1.test.ts
```

结果：exit code `0`。

测试：

```powershell
bun test tests/modelCatalogA1/modelCatalogA1.test.ts
```

结果：

```text
bun test v1.4.3
19 pass
0 fail
99 expect() calls
```

数据边界：

- 所有数据库都是 `new Database(":memory:")`；
- 没有打开、读取或写入 `modelCatalog.sqlite`、`settings.json`、DPAPI 数据或用户私有设置；
- 没有 `fetch`、HTTP 调用、真实模型 API、任务提交、素材上传或计费；
- Key 值仅使用固定合成不透明字符串，未调用 DPAPI，也未尝试解密；
- 测试未创建持久化 SQLite、临时数据库文件、构建制品或运行状态。

## 5. A1 通过项

| 门禁 | 结果 | 合成证据 |
| --- | --- | --- |
| v2 类型与边界 | PASS | 严格类型检查通过 |
| 新库直接创建 v2 | PASS | `schemaVersion=2`、`writeEpoch=1`、空 v2 catalog |
| 合成 v1 迁移 v2 | PASS | Connection/Model 数量、ID、默认引用、opaque Key 保持 |
| revision 单次增加 | PASS | 迁移 `7 → 8`，重复打开不再增加 |
| 迁移失败原子回滚 | PASS | ALTER 后强制失败，列、Trigger、行恢复原状 |
| 重复迁移 | PASS | 第二次返回 `migrated=false`，整行不变 |
| 无 Key / 有 Key Connection | PASS | 两种索引状态均被接受 |
| 孤立 Key | PASS | 中止迁移，源行不变 |
| 归档 Connection | PASS | 保留历史展示/恢复，拒绝新任务解析 |
| Model 唯一性 | PASS | 同 Connection 重复失败，不同 Connection 同远端 ID 通过 |
| 默认引用 | PASS | 精确引用、资格、确认和事务清除通过 |
| Protocol 不可切换 | PASS | 普通更新抛出 `PROTOCOL_IMMUTABLE` |
| Adapter 静态解析 | PASS | Kling 不依赖旧 `adapterId` 仍唯一解析 |
| loopback 边界 | PASS | production 不可用；test 为 `synthetic` |
| Endpoint canonical 比较 | PASS | 等价写法不清 Key；有效目标变化原子清 Key |
| Capability 版本 | PASS | v1 schema 校验；高版本保留原值并标只读/不可执行 |
| 历史任务恢复分离 | PASS | 归档恢复只产生 `queryExistingTask` |
| 旧程序 SQL 围栏原型 | PASS（仅 SQLite 合成） | 三列旧式 UPDATE 与 DELETE 被阻止 |

## 6. A1 未通过项

无。

## 7. 待 A2 验证项

以下状态均为 **NOT_TESTED_A2**，不得在 A2 完成前标记 PASS：

| 事项 | A2 必须验证 | 对 A2 的影响 |
| --- | --- | --- |
| 实际旧程序读取 v2 | 用负责人指定旧版 Windows x64 程序打开隔离 v2 副本并记录真实表现 | 阻塞 A2 通过 |
| 实际旧程序写入围栏 | 旧程序保存尝试必须被阻止，失败后关键列与逻辑内容不变 | 阻塞 A2 通过 |
| 文件型迁移 | 使用临时 SQLite 文件副本，而非 `:memory:` | 阻塞 A2 通过 |
| 备份一致性 | Backup API/`VACUUM INTO` 覆盖 WAL 已提交数据并独立打开校验 | 阻塞 A2 通过 |
| 失败条件 | 磁盘不足、目标冲突、完整性失败、迁移中止均保持原库 | 阻塞 A2 通过 |
| Windows ACL | 当前用户专属权限，失败时迁移不开始 | 阻塞 A2 通过 |
| DPAPI 合成验证 | 合成密文往返、保留索引、无 Key 和归档状态 | 阻塞 A2 通过 |
| 备份恢复 | 恢复后旧程序可读取迁移前备份 | 阻塞 A2 通过 |

若实际旧程序保护无法被证明有效，A2 必须失败，并改用更强文件隔离或禁止旧程序打开 v2。

## 8. 停止点

A1 在此停止，等待负责人审阅：

- 不启动 A2；
- 不改造正式 Store/Bridge/任务链路；
- 不迁移真实数据库；
- 不接入真实模型或凭据；
- 不将本报告中的 A2 待验项视为已完成。
