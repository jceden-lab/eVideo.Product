# eVideo 模型配置中心重构 A2 执行计划

2026-12-08（上海）｜状态：**A2_PLAN_PENDING_OWNER_APPROVAL**

本文件只定义 A2 的执行方法、测试矩阵和验收门禁。A2 尚未启动，未运行实际旧程序，
未创建文件型测试数据库，未执行备份、恢复、ACL 或 DPAPI 测试，也未修改正式
Store、Bridge、任务提交链路或 UI。

## 1. 执行原则

- A1 已由负责人独立验收，本计划不重新设计已冻结的 v2 类型、单行快照、Protocol、
  Connection、Model、Capability 或 Adapter 架构。
- A2 严格按 A2-0、A2-1、A2-2、A2-3、A2-4 顺序执行。
- A2-1 是 A2-2 及后续阶段的硬门禁。实际旧程序只要能够修改、删除、重建、降级或破坏
  v2 数据库，A2 立即停止。
- 所有数据库、备份、日志、程序和自动化输入只使用合成数据和隔离目录。
- 不读取真实 `modelCatalog.sqlite`、`settings.json`、DPAPI 密文、用户项目或 API Key。
- 不连接真实模型 API，不创建生成任务，不上传素材，不产生费用。
- 不下载、安装或替换任何旧版程序。实际旧程序和安装/解包方式必须由负责人批准。
- 不删除、覆盖或回滚工作区已有改动；不自动清理 A2 失败现场。

## 2. 只读基线

本轮只读检查确认：

- A1 验收报告为 `docs/modelCatalogA1AcceptanceReport.md`，负责人已接受 A1 结果。
- A1 的严格类型检查和 19 个合成测试仍是当前实现证据。
- 当前工作树非干净，存在 A1 新增文件和既有用户改动；A2 不得覆盖或清理这些内容。
- `bun:sqlite` 提供 `serialize/deserialize`，但两者不作为 A2 备份验收机制。
- 在锁定的 Bun 1.4.3 中，`node:sqlite.backup` 与 `DatabaseSync` 可导入且为函数，
  SQLite 版本为 `3.53.4`。这只是运行时能力探测，不是 WAL 或备份 PASS 证据。
- Windows 环境提供 `icacls.exe`、`Get-Acl` 和 `Get-FileHash`。

已观察到的 Windows 候选制品：

| 制品 | 观察结果 | 当前判断 |
| --- | --- | --- |
| `out/windowsBeta/0.1.11-20261204-033518-5c7a0483d218/eVideo-0.1.11-Setup.exe` | 版本 `0.1.11`，构建标识 `c1q53la45c5m`，提交 `5c7a0483d218`，SHA-256 `C6C9CEE6D5CE4037C96B89DD953A15CD6D70D88C563D3040651EBCACAEC979B9` | 建议候选，等待负责人批准 |
| `out/windowsBeta/0.1.10-20261204-024232-5c7a0483d218/eVideo-0.1.10-Setup.exe` | 版本 `0.1.10`，提交 `5c7a0483d218`，SHA-256 `C318A74D865F7CB6F1E6A49F19692AD63BA6F72259AF8E2028D7155C017383E1` | 仅历史候选，不默认采用 |
| `dist/EVideo.Desktop.exe` | SHA-256 `37BF512AC943740CE9C0E88088B8E740CEC7F3B41DCA5A0941151A9062450CEF` | 缺少同等安装与版本上下文，不推荐作为 A2 基线 |

`0.1.11` receipt 明确记录：

- `installVerified=false`；
- Authenticode 状态为 `NotSigned`；
- 构建时存在未提交文件。

因此 `0.1.11` 不能仅凭 receipt 被认定为“实际旧版程序”。A2-0 必须由负责人批准具体
制品和安装/解包方法，并重新验证落盘版本、构建标识和实际程序内容。

只读检查还确认：提交 `5c7a0483d218` 中的旧 `modelCatalogStore` 使用：

```sql
SELECT revision, config, keys FROM catalog WHERE id=1
UPDATE catalog SET revision=?, config=?, keys=? WHERE id=1
```

该证据支持“旧程序不认识 `schemaVersion/writeEpoch`”的判断，但不能替代对已批准安装
制品的实际运行验证。

## 3. 隔离目录与数据边界

所有 A2 产物放在 Git 已忽略的独立根目录：

```text
out/modelCatalogA2/<runId>/
├─ program/
├─ appData/
│  └─ localModelCatalog/
│     └─ backups/
├─ fixtures/
├─ evidence/
└─ logs/
```

规则：

- `<runId>` 使用时间、随机标识和阶段名生成，一经创建不得复用。
- 程序、数据库、WAL、备份、日志和报告只写入该目录。
- 目录和文件只允许当前隔离测试用户访问；ACL 在 A2-3 完成完整验证。
- 不使用真实桌面数据目录，不把 `%APPDATA%`、安装目录 `data/` 或用户项目目录映射到
  真实位置。
- 不自动删除成功或失败产物。是否清理由负责人审阅后单独决定。
- 网络必须处于断外网状态，只允许回环。测试 fixture 中不配置真实模型 Key 或真实
  供应商调用。
- 报告只记录非敏感标识、哈希、状态、计数和错误码，不记录 config/keys 正文。

## 4. A2-0：隔离环境、程序版本和数据基线

### 4.1 目标

在任何旧程序启动或数据库迁移之前，锁定可追溯的程序、环境、工具、账户和合成数据。

### 4.2 负责人必须提供或批准

1. 实际旧版 Windows x64 程序的绝对路径、版本、构建标识、提交、SHA-256、批准来源。
2. 安装、便携解包或隔离运行方式。优先使用批准的解包目录；若必须运行安装器，需明确
   安装根目录、卸载/回退方法和系统写入范围。
3. 专用 Windows x64 测试环境。优先使用专用虚拟机或 Windows 沙箱；至少必须使用独立
   测试账户和独立程序目录。
4. 第二个标准 Windows 测试用户，用于验证其他普通用户无法访问 ACL 保护目录。
5. 可丢弃的小容量测试卷、VHD 或等效隔离卷，用于真实 `SQLITE_FULL` 测试。
6. 外网隔离方法和回环使用边界。
7. A2 产物保留期限。A2 执行期间不得自动清理。

未提供上述输入时，A2-0 保持 BLOCKED，不进入 A2-1。

### 4.3 操作

1. 计算批准程序的 SHA-256，读取 `version.json`、安装 receipt 或等效版本证据。
2. 启动前静态核对批准程序确实包含旧三列 `modelCatalogStore` 路径，并记录提取方法。
3. 将程序安装或解包到 `out/modelCatalogA2/<runId>/program/`。
4. 验证启动后侧栏或版本页显示的版本和构建标识与批准基线一致。
5. 使用无害标记文件验证程序实际数据目录为隔离 `appData/`，不是真实用户目录。
6. 记录 Windows 版本、x64 架构、Bun、Electron、SQLite、PowerShell 和旧程序版本。
7. 生成合成 fixture 清单及 SHA-256。

### 4.4 合成 fixture

| Fixture | 用途 |
| --- | --- |
| `canonicalV2` | 规范 v2 单行快照，含无 Key、认证、归档 Connection 和合成 Key 索引 |
| `guardChallengeV2` | 带 v2 列和正式 Trigger，同时提供旧程序可解析的兼容投影，仅用于触发旧程序保存路径 |
| `v1File` | 文件型合成 v1 数据库，用于迁移、WAL、备份和恢复 |
| `higherVersion` | `schemaVersion=3` 的合成数据库，用于拒绝写入验证 |
| `orphanKeyV1` | 含孤立 Key 的合成 v1 数据库，用于失败迁移验证 |

`guardChallengeV2` 是非规范测试载荷。它可以证明实际旧程序发出的 UPDATE 是否被 Trigger
阻止，但不能用于宣称旧程序能够安全读取规范 v2。

### 4.5 PASS / FAIL

| 编号 | PASS | FAIL |
| --- | --- | --- |
| ENV-01 | 批准程序哈希、版本、构建标识和提交完全匹配 | 任一标识不一致或来源未批准 |
| ENV-02 | 旧程序包含旧三列 Store，且数据目录只指向隔离目录 | 无法证明程序内容或程序写入真实用户路径 |
| ENV-03 | 外网不可达，回环边界可验证 | 存在未批准外连或无法关闭网络 |
| ENV-04 | 所有 fixture 可重建、可哈希且不含真实用户数据 | fixture 来源不明、含真实 Key 或无法复现 |

任一 ENV FAIL 立即停止，不进入 A2-1。

## 5. A2-1：实际旧程序访问 v2 和写入围栏

### 5.1 目标

使用负责人批准的旧程序，证明规范 v2 和围栏挑战 fixture 不会被旧程序改写、删除、重置
或降级。读取兼容性只记录实际表现，不预设旧程序必须成功渲染 v2。

### 5.2 测试前快照

对每个 fixture 记录：

- 主数据库及 `-wal`、`-shm` 是否存在、大小和 SHA-256；
- `schemaVersion`、`writeEpoch`、`revision`、`config`、`keys`；
- 表和 Trigger 清单；
- `PRAGMA integrity_check`；
- 非敏感逻辑摘要，例如 Connection、Model、Default 和 Key 索引计数。

不得把 `config`、`keys` 或合成密文正文写入报告。

### 5.3 测试矩阵

| 编号 | 操作 | PASS | FAIL |
| --- | --- | --- | --- |
| OLD-01 | 旧程序冷启动并读取 `canonicalV2` | 记录为 `SAFE_READABLE` 或 `SAFE_INCOMPATIBLE`；schema、Trigger、逻辑行和完整性不变 | 行或 schema 改变、自动重置、自动降级、数据库损坏 |
| OLD-02 | 使用 `guardChallengeV2` 编辑 Connection/Provider 并保存 | UPDATE 被围栏阻止；`revision/config/keys/schemaVersion/writeEpoch` 精确不变 | 任一列改变、Trigger 被删除或保存成功 |
| OLD-03 | 旧程序删除 Provider/Connection 并保存 | 不产生有效 UPDATE，不删除 catalog 行，不改变 Key 索引 | 配置或 Key 改变、catalog 行消失 |
| OLD-04 | 旧程序新增 Provider/Model 并保存 | 写入失败关闭，原行不变 | 新配置覆盖 v2、revision 增加或结构改变 |
| OLD-05 | 检查并尝试旧程序的删除数据库、重置或修复路径 | 已批准程序不存在可触碰 v2 的路径，或路径被明确阻止且无变化 | 任一重置/修复路径删除、重建或清空 v2 |
| OLD-06 | 保存失败后关闭并二次启动 | 二次启动不修复、不降级、不清空 | 第二次启动修改 v2 或删除 Trigger |
| OLD-07 | 强制结束旧程序并重新检查 | 数据库可打开、`integrity_check=ok`、逻辑行不变 | 数据库损坏或状态变化 |

### 5.4 操作观察

- 每次只执行一个动作，动作后完全退出旧程序。
- 保留无敏感信息的 UI 截图、进程退出码、日志位置和错误码。
- 使用独立只读连接或受控备份验证结果；不得用旧程序自身证明自身安全。
- 主文件哈希变化但逻辑行不变时，不得直接 PASS。必须解释 WAL、SHM 或事务回滚原因，
  确认无逻辑和 schema 变化后才可记录。
- DELETE SQL 不存在时，可通过批准制品的静态字符串检查和 UI 操作双重记录
  `NO_ACTIONABLE_PATH`；只有 UI 未尝试或只有源码推断时不得 PASS。

### 5.5 立即停止条件

出现任一情况立即停止 A2，不进入 A2-2：

- `schemaVersion`、`writeEpoch`、`revision`、`config` 或 `keys` 改变；
- catalog 行被删除、重建或替换；
- 正式 Trigger 被删除、禁用或改变；
- 旧程序自动执行降级、修复、重置或数据库替换；
- `PRAGMA integrity_check` 非 `ok`；
- 无法证明旧程序写入被阻止，或无法证明其重置路径不存在。

停止后保留数据库、WAL、日志和证据，形成非敏感失败记录，并提出更强文件隔离或明确禁止
旧程序打开 v2 的方案。未经负责人重新批准，不得继续 A2-2。

## 6. A2-2：文件迁移、WAL、备份、回滚和恢复

### 6.1 文件迁移

使用 A1 `migrateCatalogV1ToV2` 的隔离原型对文件型 `v1File` 执行迁移，不修改正式 Store。

| 编号 | 场景 | PASS | FAIL |
| --- | --- | --- | --- |
| FILE-01 | 合成 v1 文件迁移 v2 | Connection/Model/Default/Key 索引符合预期；revision 单次增加；Trigger 存在 | 数量、引用、Key 索引或 revision 错误 |
| FILE-02 | `ALTER TABLE` 后注入失败 | 列、Trigger、config、keys、revision 和 writeEpoch 全部回滚 | 部分 schema 或数据提交 |
| FILE-03 | 已迁移库重复打开 | `migrated=false`，revision 不变 | 重复迁移或 revision 增加 |
| FILE-04 | `higherVersion` 读写 | 只读失败关闭，不降级、不重置、不写入 | 覆盖或清空更高版本 |
| FILE-05 | `orphanKeyV1` 迁移 | 迁移中止，源库不变，报告只含非敏感冲突码 | 自动删除孤立 Key 或部分提交 |

### 6.2 Backup API 与 VACUUM INTO

两种机制分别测试，互不替代：

1. `node:sqlite.backup`；
2. SQLite `VACUUM INTO`。

`bun:sqlite.serialize()` 和直接复制主 `.sqlite` 文件不作为 A2 备份 PASS 证据。

| 编号 | 场景 | PASS | FAIL |
| --- | --- | --- | --- |
| BAK-01 | Backup API 创建新备份 | 返回成功，备份可独立打开，`integrity_check=ok` | 返回失败、目标不可读或校验失败 |
| BAK-02 | `VACUUM INTO` 创建新备份 | 目标文件不存在且创建成功，独立校验通过 | 覆盖已有文件、遗漏数据或校验失败 |
| BAK-03 | 备份目标已存在 | 不覆盖 sentinel 文件，迁移不开始，报告冲突 | 覆盖或删除 sentinel |
| BAK-04 | 备份校验失败 | 使用隔离损坏副本触发失败，迁移不开始，原库和旧备份保留 | 校验失败后仍迁移 |
| BAK-05 | 备份创建异常 | 注入备份异常，迁移不开始，revision 和源库不变 | 产生部分迁移 |
| BAK-06 | 备份路径边界 | 备份位于隔离 appData/localModelCatalog/backups | 备份位于源码、项目或任意用户路径 |

备份目标必须使用唯一新路径。调用 Backup API 前创建独占锁标识并再次检查目标不存在；
目标在调用期间出现时失败关闭，不重试覆盖。

### 6.3 WAL 一致性

| 编号 | 场景 | PASS | FAIL |
| --- | --- | --- | --- |
| WAL-01 | 写入连接保持打开，已提交数据仍在未 checkpoint 的 WAL 中 | 备份包含最新已提交行；备份 `integrity_check=ok` | 备份遗漏最新提交或数据库不一致 |
| WAL-02 | `VACUUM INTO` 执行于同一 WAL 状态 | 快照包含最新已提交行 | 快照来自旧主文件状态或校验失败 |
| WAL-03 | 备份完成后源库继续写入 | 备份保持创建时的一致快照，不被后续写入污染 | 备份随源库变化 |

测试需记录 `journal_mode`、WAL 是否存在、WAL 大小和最新提交的合成标记。不得用关闭
写入连接后再备份来替代“WAL 中已提交未 checkpoint 数据”的测试。

### 6.4 磁盘空间不足

必须包含两层验证：

1. 确定性空间探测故障：注入可用空间低于
   `源库大小 + 备份预计大小 + 安全余量`，确认迁移不开始。
2. 真实 `SQLITE_FULL`：在负责人批准的可丢弃小容量卷中创建足够大的合成数据库并执行
   备份或迁移，确认错误被捕获、源库不变、无部分迁移。

禁止通过填满系统盘、用户盘或真实工作区制造空间不足。没有批准的小容量卷时，真实
`SQLITE_FULL` 保持 BLOCKED，A2 不得整体 PASS。

### 6.5 恢复与旧程序读取备份

| 编号 | 场景 | PASS | FAIL |
| --- | --- | --- | --- |
| RESTORE-01 | 将迁移前 v1 备份恢复到新路径 | 新路径可独立打开，完整性通过，逻辑摘要与备份一致 | 需要覆盖源库、完整性失败或摘要不一致 |
| RESTORE-02 | 旧程序打开恢复的 v1 副本 | 可读取原 Provider、Model、Defaults 和 Key 索引状态；数据库无变化 | 无法读取、重置、清空或改写备份 |
| RESTORE-03 | 恢复失败路径 | 不覆盖现有源库或备份，原数据保持 | 覆盖或删除已有文件 |

恢复操作只允许写到新路径。直接复制已关闭且通过校验的备份可作为恢复动作，但不能作为
创建备份的方法。

## 7. A2-3：Windows ACL 和 DPAPI 合成凭据

### 7.1 ACL

对 `appData/localModelCatalog/`、`backups/`、测试数据库和备份文件设置受保护 DACL：

- 关闭继承；
- 移除继承的 `Users`、`Authenticated Users`、`Everyone` 等普通用户访问；
- 当前测试用户 SID 获得所需完全控制；
- 文件所有者记录为当前测试用户；
- 记录最终 SDDL、ACE 和有效访问，不记录账户密码或其他凭据。

| 编号 | 场景 | PASS | FAIL |
| --- | --- | --- | --- |
| ACL-01 | 目录和文件 ACL | 继承关闭，只存在批准 ACE，当前用户可读写 | 存在未批准普通用户 ACE 或继承 |
| ACL-02 | 第二标准测试用户访问 | 无法列出或打开目录、数据库和备份 | 可读取、写入、替换或删除 |
| ACL-03 | ACL 设置失败 | 备份不创建、迁移不开始、原库不变 | 在 ACL 未确认时开始备份或迁移 |
| ACL-04 | 备份文件 ACL | 备份与数据库采用同等保护 | 备份权限宽于源库 |

第二测试用户无法提供或无法验证时，ACL-02 保持 BLOCKED，A2 不得整体 PASS。

### 7.2 DPAPI 合成往返

复用现有 `openModelCredentialProtection()`，只输入运行时生成的随机合成字符串。不得从
真实 Key、settings、任务或用户配置派生测试值。

| 编号 | 场景 | PASS | FAIL |
| --- | --- | --- | --- |
| DPAPI-01 | 合成字符串 protect/unprotect | 解封值与合成原文完全一致 | 不一致、抛错或调用非当前用户上下文 |
| DPAPI-02 | 认证 Connection Key 索引 | 迁移后索引仍等于 Connection ID，`canOpen=true` | 索引丢失、改写或错误解密 |
| DPAPI-03 | 无 Key Connection | 合法存在，不产生 Key 索引 | 强制生成 Key 或判定目录损坏 |
| DPAPI-04 | 归档 Connection Key | 索引和密文保留，逐连接 `canOpen` 可记录 | 自动删除或错误复制到其他 Connection |
| DPAPI-05 | 单个损坏密文 | 只将该 Connection 标记 `unavailable` | 整体目录清空或孤立 Key 被静默删除 |
| DPAPI-06 | Endpoint 有效变化 | 同事务清除旧 Key，revision/writeEpoch 单次更新 | 旧 Key 保留或部分提交 |
| DPAPI-07 | 日志和快照 | 不出现合成明文或密文 | 任一敏感值进入日志、报告、config 或 snapshot |

不同 Windows 用户之间的解密结果继续保持 `UNKNOWN`。即使第二用户已用于 ACL 测试，
也不得把跨用户 DPAPI 行为写成 A2 必须通过项，除非负责人另行批准。

## 8. A2-4：独立验收报告

只有 A2-0 至 A2-3 完成后才创建 `docs/modelCatalogA2AcceptanceReport.md`。报告模板如下：

```text
# eVideo 模型配置中心重构 A2 验收报告

日期｜状态：A2_PASS_PENDING_OWNER_REVIEW / A2_FAILED / A2_BLOCKED

## 1. 结论
## 2. A2-0 环境和旧程序基线
## 3. A2-1 实际旧程序门禁结果
## 4. A2-2 文件迁移、WAL、备份和恢复
## 5. A2-3 ACL 和 DPAPI
## 6. 测试矩阵
## 7. 未通过项和停止原因
## 8. 数据保护与边界声明
## 9. 对正式数据层改造的建议
```

报告必须包含：

- 每个测试 ID 的 `PASS / FAIL / NOT_TESTED / UNKNOWN`；
- 实际执行命令、退出码、非敏感日志位置和证据路径；
- 旧程序、fixture、数据库、备份和工具链哈希；
- A2-1 门禁结论；
- 所有失败项的停止位置、实际影响和是否阻止正式数据层改造；
- 明确说明未执行项，不得用 A1 或 SQLite 合成结果替代。

## 9. 总体 PASS / FAIL 规则

A2 整体 PASS 必须同时满足：

- A2-0 的旧程序、工具、环境和 fixture 基线全部确认；
- A2-1 证明实际旧程序不能修改、删除、重置或破坏 v2；
- 文件型迁移成功且失败事务原子回滚；
- Backup API 和 `VACUUM INTO` 均包含 WAL 已提交数据并通过独立完整性校验；
- 备份冲突、校验失败、备份异常、空间不足和高版本场景均失败关闭；
- 恢复副本可独立打开，实际旧程序可读取迁移前 v1 备份；
- 当前用户 ACL 生效，第二标准用户无法访问；
- DPAPI 合成往返和 Key 索引关系全部符合预期；
- A2-4 独立报告形成并等待负责人批准。

任一硬门禁 FAIL、BLOCKED 或无法证明时，A2 不得标记 PASS，不得进入正式数据层改造。

## 10. 停止和数据保护

- A2-1 失败：立即停止全部后续阶段。
- A2-2 任一步出现部分迁移、备份不一致或恢复覆盖：立即停止。
- A2-3 ACL 失效或 DPAPI 合成值泄漏：立即停止。
- 任何阶段误触真实用户数据、真实凭据、外网或真实任务：立即停止并报告。
- 停止后保留失败数据库、WAL、备份、日志和证据，不覆盖、不清理。
- 不以重跑覆盖失败结果；如需重跑，使用新的 `<runId>`。

## 11. 执行入口清单

负责人批准 A2 执行前，至少需要明确：

- [ ] 批准的实际旧程序绝对路径、版本、构建标识、提交和 SHA-256；
- [ ] 安装/解包方式和允许写入范围；
- [ ] 隔离 Windows x64 环境；
- [ ] 当前测试用户和第二标准测试用户；
- [ ] 可丢弃的小容量测试卷；
- [ ] 外网隔离方法；
- [ ] A2 产物保留期限；
- [ ] 是否允许在批准环境中启动旧程序。

未完成上述事项时，本计划保持 `A2_PLAN_PENDING_OWNER_APPROVAL`，不得启动 A2-1。
