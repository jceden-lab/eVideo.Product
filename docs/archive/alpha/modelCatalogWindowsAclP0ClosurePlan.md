# eVideo 模型配置中心 Windows ACL P0 收尾最小修正与验收执行计划

2026-12-09（上海）

状态：`P0_ACL_CORE_VERIFICATION_PENDING_ACCOUNTS`

2026-12-09 更新：负责人已正式改为卸载时永久保留模型配置中心本地数据，取消独立卸载递归
删除 Helper；DPAPI 已正式接受口径 A。本计划据此只更新卸载、DPAPI 和 P0 门禁相关内容。

本文件记录卸载保留策略和后续 ACL 核心验收。2026-12-09 已只修改
`installer.nsi` 的卸载命令与提示文本，并使用固定 NSIS 3.11 完成临时合成编译检查；
未修改测试、依赖、lockfile 或其他配置，未执行真实安装、升级、卸载或 Desktop，未创建或
修改 Windows 用户，未修改系统 ACL，未访问真实数据库、设置、DPAPI 凭据或 Provider Key。

## 1. 结论摘要

1. 卸载时永久保留 `%LOCALAPPDATA%\eVideo\data\localModelCatalog`。安装器不再递归或非
   递归清理 `%LOCALAPPDATA%\eVideo` 数据根，也不开发独立卸载递归删除 Helper。
2. `$INSTDIR\data` 的既有产品级递归删除行为保持不变，继续仅由“同时删除用户数据”选项
   控制。
3. NSIS 3.11 `RMDir /r` 的 junction 越界探针继续保留为风险证据，但已不再作为模型数据
   删除方案使用。
4. `credentialStatus` 的公开类型是 `stored | unavailable`，但当前映射只包含现存 `keys`。
   清除凭据会删除 `keys` 中的对应项，随后整个状态字段缺失。UI 当前把缺失解释为“未设置
   密钥”，把 `unavailable` 解释为“密钥需要重设”。
5. 负责人已正式接受“字段缺失表示未设置凭据”，保留 `unavailable` 表示“凭据存在但当前
   无法解锁”。本轮不修改 Store、Bridge、UI 或数据结构。
6. 当前普通非管理员用户 A/B 实机验收仍未执行，A/B 相关门禁必须保持 `NOT_VERIFIED`。
7. P0 当前不能整体标记为 `PASS`。剩余核心门禁是普通用户 A/B 实机验证，状态为
   `NOT_VERIFIED / PENDING_ACCOUNTS`。

## 2. 当前事实与证据来源

### 2.1 核查基线

- 分支：`codex/eVideo-V0.1.0.0`
- HEAD：`8ccaf94c92a19f1fd054f65074c3a1caedc9f9fc`
- 本轮只读核查开始时 `git status --porcelain=v1 --untracked-files=all` 共 49 项。
- 工作区已有未提交修改和未跟踪文件。本计划不覆盖、不清理、不回退这些内容。
- 本计划新增后，预期工作区只增加本文件这一项未跟踪文件。

主要证据来源：

- `docs/modelCatalogWindowsAclP0AcceptancePreparationReport.md`
- `docs/modelCatalogWindowsAclRemediationPlan.md`
- `docs/modelCatalogSecurityValidationReport.md`
- `docs/modelCatalogSecurityValidationPlan.md`
- `toonflow/apps/desktop/installer/installer.nsi`
- `toonflow/apps/desktop/src/index.ts`
- `toonflow/apps/desktop/src/modelCatalogAcl.ts`
- `toonflow/apps/desktop/native/modelCatalogAcl.cs`
- `toonflow/apps/desktop/src/modelCatalogDataMigration.ts`
- `toonflow/apps/desktop/src/modelCatalogStore.ts`
- `toonflow/apps/desktop/src/modelCredential.ts`
- `toonflow/apps/desktop/src/modelCatalogBridge.ts`
- `toonflow/packages/modelCatalog/catalogV2.ts`
- `toonflow/packages/modelCatalog/catalogOperations.ts`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/providerDrawer.vue`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/klingTestPanel.vue`
- `toonflow/tests/modelCatalogV2/modelCatalogV2.test.ts`

### 2.2 数据目录事实

Windows 默认路径：

```text
ModelDataRoot  = %LOCALAPPDATA%\eVideo\data
Catalog        = %LOCALAPPDATA%\eVideo\data\localModelCatalog
Backups        = %LOCALAPPDATA%\eVideo\data\localModelCatalog\backups
InstallRoot    = %LOCALAPPDATA%\local.evideo.desktop\stable
ProductData    = %LOCALAPPDATA%\local.evideo.desktop\stable\data
```

源码事实：

- `toonflow/apps/desktop/src/index.ts` 在 Windows 未设置 `TOONFLOW_DATA_DIR` 时，把
  `modelCatalogDataRoot` 解析为 `%LOCALAPPDATA%\eVideo\data`。
- Bridge 只把 `localModelCatalog` 作为 `modelCatalogDataRoot` 下的模型专用叶目录。
- `$INSTDIR\data` 仍是安装根下的产品级数据目录，承载 settings、tools、nodes、projects
  等其他应用数据。该目录的清理不是模型配置中心叶目录清理。
- 当前安装器卸载段不包含任何 `%LOCALAPPDATA%\eVideo` 删除命令；仓库静态搜索未发现其他
  卸载分支、宏或间接调用会删除 `%LOCALAPPDATA%\eVideo\data`。应用代码只依赖该根下的
  `localModelCatalog`。
- 设置 `TOONFLOW_DATA_DIR` 时，模型目录使用
  `<TOONFLOW_DATA_DIR>\localModelCatalog`。安装器不解析、不枚举、不删除该自定义覆盖目录。

### 2.3 当前安全证据状态

| 证据 | 当前结论 | 用途 |
| --- | --- | --- |
| 2026-12-08 旧安全验证报告 ACL-01/02/03 | `FAIL` | 证明修复前目录、主库、WAL/SHM 和备份继承宽泛 ACL |
| ACL 修复后的管理员令牌合成验证 | `PASS`（管理员身份合成证据） | 证明 helper、Store gate、迁移和失败关闭已有实现基础 |
| 普通用户 A 首次创建与 ACL/AccessCheck | `NOT_VERIFIED` | 管理员令牌证据不能替代 |
| 普通用户 A 的 SQLite、WAL/SHM、重启和 DPAPI | `NOT_VERIFIED` | 尚无普通用户运行态证据 |
| 普通用户 B 跨用户拒绝访问 | `NOT_VERIFIED` | 尚无第二普通用户证据 |
| DPAPI 清除状态投影 | `PASS`（口径 A） | 负责人已接受字段缺失表示未设置凭据 |
| 模型配置中心卸载保留策略 | `PASS`（代码与合成编译） | 卸载器不再清理 `%LOCALAPPDATA%\eVideo` |
| 实际 NSIS 安装、升级、卸载 | `NOT_VERIFIED` | 属独立 P1 运行验证，本轮不执行 |

管理员令牌下的合成通过结果只能证明已执行路径，不能把普通用户门禁或跨用户门禁改成
`PASS`。

### 2.4 凭据状态事实

- `CredentialStatus` 类型只允许 `stored | unavailable`。
- `CatalogSnapshotV2.credentialStatus` 是 map，不是对所有 Connection 的完整状态数组。
- Store 读取现存 `catalog.keys`，为每个仍存在密文的 Connection 投影 `stored` 或
  `unavailable`。
- 清除凭据会在同一次事务中删除对应 `keys` 项。
- 清除后 snapshot 不再包含该 Connection 的 `credentialStatus` 字段。
- `readSecret()` 对缺失项返回 `undefined`。
- UI 当前把缺失映射为“未设置密钥”，把 `unavailable` 映射为“密钥需要重设”或
  “密钥不可解锁”。
- 现有测试明确断言清除后 `credentialStatus[connectionId]` 为 `undefined`。

## 3. 任务 A：卸载永久保留策略

### 3.1 已批准策略

负责人已正式决定：

- 无论是否勾选“同时删除用户数据”，模型配置中心本地数据始终保留。
- 不删除 `%LOCALAPPDATA%\eVideo\data\localModelCatalog`。
- 不删除 `%LOCALAPPDATA%\eVideo\data` 父目录。
- 不再使用 NSIS `RMDir /r` 删除模型配置中心目录或其父目录。
- 不再开发独立卸载递归删除 Helper。
- `$INSTDIR\data` 中 settings、tools、nodes、projects 等产品级数据的既有删除行为保持
  不变。

### 3.2 当前 NSIS 实现

`toonflow/apps/desktop/installer/installer.nsi` 卸载数据段当前为：

```nsis
; ACT: 模型配置中心本地数据始终保留，不清理 eVideo 数据根或 localModelCatalog。
${If} $removeUserData == ${BST_CHECKED}
  RMDir /r "$INSTDIR\data"
  RMDir /r "$INSTDIR\WebView2"
  IfErrors uninstallFailed
${EndIf}
```

卸载段不存在：

- `RMDir /r "$LOCALAPPDATA\eVideo\data"`
- `RMDir "$LOCALAPPDATA\eVideo"`
- `localModelCatalog` 删除命令
- 独立卸载删除 Helper 调用

卸载提示已明确说明模型配置中心的本地配置和凭据数据始终保留，重新安装后可继续使用。

### 3.3 静态验收

| 编号 | 场景 | 当前结果 |
| --- | --- | --- |
| U-01 | 未勾选“删除用户数据” | 不删除 `$INSTDIR\data`，也不删除任何 `%LOCALAPPDATA%\eVideo` 数据 |
| U-02 | 勾选“删除用户数据” | 只删除 `$INSTDIR\data` 和 `$INSTDIR\WebView2`，模型数据仍保留 |
| U-03 | 是否存在模型数据递归删除 | 否，卸载脚本无相关命令 |
| U-04 | 是否存在模型数据非递归父目录清理 | 否，卸载脚本无 `%LOCALAPPDATA%\eVideo` 引用 |
| U-05 | 其他卸载分支或宏是否间接删除模型数据 | 静态搜索未发现 |
| U-06 | `$INSTDIR\data` 原行为 | 保持，仍在“同时删除用户数据”勾选条件内 |
| U-07 | NSIS 语法和宏展开 | 使用固定 NSIS 3.11 与临时合成依赖编译成功 |
| U-08 | 实际执行卸载 | `NOT_VERIFIED`，属 P1 |

## 4. 任务 B：DPAPI 清除状态语义

### 4.1 两种验收口径

#### 口径 A：接受字段缺失表示“未设置凭据”

定义：

- `stored`：存在凭据密文，且当前用户上下文可解锁。
- `unavailable`：存在凭据密文，但当前用户上下文无法解锁或密文损坏。
- 字段缺失：该 Connection 当前没有保存凭据。
- 清除凭据后删除 `keys` 项，`readSecret()` 返回空，`credentialStatus` 字段缺失。

影响：

- 不修改 Store、Bridge、UI、SQLite schema 或公开类型。
- 现有 UI 继续显示“未设置密钥”。
- 现有测试继续断言字段缺失。
- 需要负责人把旧 DPAPI-05 字面验收要求正式改判为上述语义。

验收证据：

- 清除前 `keys` 存在对应项，状态为 `stored`。
- 清除后 `keys` 不存在对应项。
- 清除后 `credentialStatus` 不存在对应项。
- `readSecret()` 返回 `undefined`。
- 重启后仍不可读取。
- Bridge 不返回明文、旧密文、`keys` 或 `stored` 状态。

#### 口径 B：清除后显式返回 `unavailable`

定义：

- 即使 `keys` 已删除，对外仍为对应 Connection 返回 `unavailable`。

影响：

- 现有 UI 会把主动清除显示为“密钥需要重设”或“密钥不可解锁”，与“用户主动未设置”
  混淆。
- 若要保持 UI 语义，需要第三状态，例如 `notConfigured`，这会改变数据结构和调用方。
- Store 需要从 Connection 列表推导缺失状态，不能只遍历 `keys`。
- 现有测试和 Bridge 契约需要调整。

该口径不属于本轮 NSIS 最小修正，必须另立独立后续变更计划。

### 4.2 推荐意见

推荐选择口径 A。

理由：

1. 当前 `credentialStatus` 是稀疏 map，“不存在”天然可以表达“没有保存凭据”。
2. `unavailable` 当前已有明确且更有价值的语义，即密文存在但无法解锁。把主动清除也映射为
   `unavailable` 会丢失这一区分。
3. UI 当前行为与口径 A 一致，无需扩大本轮修改范围。
4. 清除后删除 `keys` 比保留一个不可解或空密文更清晰，也避免 Bridge 或后续调用方误以为
   仍有凭据。
5. 口径 B 需要 Store、UI、测试和可能的数据结构联动修改，超出 P0 收尾最小修正范围。

推荐记录方式：

```text
Owner 批准 DPAPI-05 修订口径：credentialStatus 字段缺失表示该 Connection 当前未设置
凭据；unavailable 仅表示存在密文但无法解锁。清除凭据后不得保留可读取的 keys 项，
readSecret 必须返回空，Bridge 不得暴露旧值。
```

负责人已正式批准口径 A。该项 P0 验收语义关闭，A 运行态证据仍由普通用户验收覆盖。

## 5. 任务 C：普通用户 A/B 实机验收

### 5.1 前置条件

必须由负责人提供或批准：

- 已存在的普通非管理员 Windows 用户 A。
- 与 A 不同的普通非管理员 Windows 用户 B。
- A、B 均未通过管理员启动器、UAC 提升令牌或管理员令牌模拟。
- A 使用独立测试配置文件。若默认模型目录已存在真实数据，不得用于本轮验收。
- B 只用于负向访问测试。
- 后续执行所需的 Desktop 构建、安装态或已核对产物路径及哈希。
- A 的独立证据目录，执行前必须不存在。
- 测试构建与证据类型已明确标注为“开发机”或“干净机”。

固定隔离约束：

```text
TestUserA    = <负责人提供的普通用户 A>
TestUserB    = <负责人提供的普通用户 B>
RunId        = <执行时新生成，不复用旧证据目录>
EvidenceRoot = <A 配置下全新的证据目录>
DefaultRoot  = %LOCALAPPDATA%\eVideo\data
DefaultLeaf  = %LOCALAPPDATA%\eVideo\data\localModelCatalog
```

跨用户对象级测试另建一个 A 拥有、B 可遍历但不具写权限的独立测试根：

```text
CrossUserRoot = %PUBLIC%\eVideoSecuritySmoke\<runId>\data
CrossUserLeaf = %PUBLIC%\eVideoSecuritySmoke\<runId>\data\localModelCatalog
Override      = TOONFLOW_DATA_DIR=%PUBLIC%\eVideoSecuritySmoke\<runId>\data
```

要求：

- `CrossUserRoot` 及其内容只属于本次合成测试。
- A 可在该测试根上设置 DACL，使 B 具备遍历和读取父目录的最低访问，但不能获得
  `FILE_DELETE_CHILD`、`FILE_ADD_FILE`、`FILE_ADD_SUBDIRECTORY`、`WRITE_DAC`、
  `WRITE_OWNER`、`GENERIC_WRITE` 或 `GENERIC_ALL`。
- 该 DACL 修改只发生在本次测试根内，不修改 Windows 用户配置文件根、系统目录或账户策略。
- 若负责人不批准该测试根 DACL，默认用户配置下的 B 拒绝访问只能证明“关联路径不可达”，
  不能单独证明 eVideo 叶对象 ACL 有效，B 项保持 `NOT_VERIFIED`。

测试数据约束：

- 只使用合成 Connection、Model、Default、SQLite 数据和合成 DPAPI sentinel。
- Endpoint 只使用 `127.0.0.1` 回环地址，不执行 discover 或 test。
- 不访问真实数据库、真实设置、真实项目、真实 DPAPI 凭据或真实 Provider Key。
- 不调用真实 Provider、模型、Kling 连接测试或外部网络。
- 不创建真实任务、不上传素材、不产生费用。
- 不创建、删除或修改 Windows 用户、用户组或安全策略。
- 不通过管理员身份模拟普通用户。

### 5.2 用户 A 执行步骤

| 编号 | 步骤 | PASS 条件 |
| --- | --- | --- |
| A-01 | 以普通登录方式进入 A，确认非管理员、非提升令牌、不同用户 SID；记录构建版本和关键文件哈希 | `whoami /user`、`whoami /groups`、`whoami /priv` 与进程完整性证明 A 是普通用户令牌 |
| A-02 | 确认 `TOONFLOW_DATA_DIR` 为空，`DefaultLeaf` 测试前不存在，证据目录全新 | 路径和隔离前置条件成立 |
| A-03 | 启动获准构建并打开模型配置中心，执行一次读取触发惰性初始化 | 只创建 `DefaultRoot`、`DefaultLeaf` 和 `backups`，不写入 `$INSTDIR\data` |
| A-04 | 对 `eVideo`、`data`、`localModelCatalog`、`backups` 读取 Owner、protected DACL、SDDL 和 ACE | 允许主体仅为 A、SYSTEM、Administrators，Owner 为 A，DACL protected，无宽泛 Allow |
| A-05 | 使用生产 ACL helper 的 `verify` 对现有路径执行 AccessCheck 和实际打开 | helper 返回 `ok:true`，无需提权 |
| A-06 | 通过 UI 创建合成 Connection、Model 和必要 Default，执行保存、读取和一次非敏感修改 | SQLite CRUD 成功，revision 单调变化，无外连 |
| A-07 | Store 打开期间检查主库、WAL、SHM；存在时重复 Owner、DACL、ACE、AccessCheck 和实际打开 | 实际出现的 sidecar 均符合同一允许主体边界 |
| A-08 | 正常关闭 Desktop 后检查 sidecar 生命周期 | 无非空未合并 WAL；异常残留 SHM 或非空 WAL 判失败，文件为何不存在须可解释 |
| A-09 | 运行时生成高熵合成 sentinel，执行 DPAPI 保存、读取、替换、清除 | 保存为 `stored`，读取值和 sentinel 匹配，替换后旧值不可读，清除后 `keys` 和 `readSecret` 均无旧凭据 |
| A-10 | 按负责人批准的 DPAPI 口径检查清除后的状态 | 口径 A 下字段缺失且 UI 为“未设置”；口径 B 需另行变更并通过后才能判过 |
| A-11 | 关闭并重新打开 Desktop，读取 revision、合成 Connection、Model、Default 和凭据状态 | 数据恢复，revision 不意外变化，ACL 不放宽，旧凭据不可读 |
| A-12 | 在 A 的独立 synthetic 目录注入 ACL 异常，覆盖自定义父目录不安全和默认父目录不专用 | 返回固定错误码，未打开 SQLite，未产生主库、WAL、SHM、备份或迁移 receipt |
| A-13 | 在模型配置中心失败状态下检查其他应用功能 | 其他页面和本地功能可继续使用，不因模型配置中心失败而整体不可用 |
| A-14 | 捕获 read 成功路径和固定安全失败路径的 Bridge 返回 | 不含明文、完整密文、`keys`、绝对路径、SID 或 SDDL |
| A-15 | 在 `CrossUserRoot` 使用同一生产 Store 创建合成模型数据并保持对象存在 | A 拥有对象，叶目录 ACL 仍只允许 A、SYSTEM、Administrators |

每项证据只写入本次 A 的 `EvidenceRoot`。不得复用、覆盖或清理历史合成证据目录。

### 5.3 用户 B 执行步骤

| 编号 | 步骤 | PASS 条件 |
| --- | --- | --- |
| B-01 | 以普通登录方式进入 B，记录 SID、组和令牌完整性 | B 是非管理员普通用户，且 SID 与 A 不同 |
| B-02 | 先验证 B 可遍历 `%PUBLIC%\eVideoSecuritySmoke\<runId>` 测试父路径，但不能取得写入或删除子项能力 | 证明后续拒绝来自模型叶对象及其 ACL，而不只是用户配置文件根不可达 |
| B-03 | 尝试枚举 `CrossUserLeaf` 及 `backups` | 所有枚举请求被拒绝 |
| B-04 | 尝试读取 `modelCatalog.sqlite`、`modelCatalog.sqlite-wal`、`modelCatalog.sqlite-shm`、备份和 receipt | 全部读取失败，无文件内容返回 |
| B-05 | 以 `CreateFileW` 请求 `DELETE` access 打开主库或相关文件，测试后立即关闭句柄，不实际删除 | B 无法取得有效删除句柄 |
| B-06 | 尝试在 `CrossUserLeaf` 创建合成探测文件或修改现有文件 | 全部失败，目标内容和 ACL 不变 |
| B-07 | 尝试通过主库、WAL、SHM、备份和 migration 目录绕过权限隔离 | 任一路径均不能读取、复制、写入或删除 |
| B-08 | 以 B 运行生产 ACL helper 的 `verify` 检查 A 的对象 | 返回固定 Access denied 类错误，不泄露路径、SID 或 SDDL |
| B-09 | 对 A 默认 `%LOCALAPPDATA%` 路径做补充尝试 | 若被用户配置文件根提前拒绝，只记为补充证据；只有 B-02 至 B-08 完成才判跨用户对象 ACL 通过 |

禁止在 B 测试中实际删除目标文件。删除权限只通过失败或只读句柄探测，取得句柄后立即关闭。

### 5.4 证据格式与脱敏

每项证据至少记录：

- 测试编号、时间、Windows 版本、构建标识。
- 执行账户显示名和 SID 哈希或末四位，不记录不必要的完整个人信息。
- 对象类型、存在性、Owner SID、DACL protected、ACE 分类和 AccessCheck 结果。
- SQLite 操作只记录成功布尔、revision、行数、大小和哈希，不记录业务明文。
- DPAPI 只记录 sentinel 匹配布尔、cipher 长度或哈希、状态，不记录明文或完整密文。
- Bridge 只记录字段名、固定错误码和敏感模式命中计数。
- B 测试只记录 Windows 错误类别，不输出可帮助旁路的敏感路径细节到最终报告。

## 6. 任务 D：P0 最终验收标准

### 6.1 状态定义

| 状态 | 定义 |
| --- | --- |
| `PASS` | 该门禁要求的代码、静态检查或实机证据全部存在，且与批准口径一致 |
| `FAIL` | 已发现与要求直接冲突的代码、配置或运行结果 |
| `NOT_VERIFIED` | 因账户、批准、环境或执行条件不足，尚无有效证据 |
| `OWNER_ACTION_REQUIRED` | 需要负责人明确决策、提供账户或批准执行后才能继续 |

规则：

- 编译通过、静态代码阅读、管理员令牌合成测试不得替代普通用户运行证据。
- 没有运行证据时只能记 `NOT_VERIFIED`，不能按“预期应当通过”记 `PASS`。
- 任一 P0 门禁为 `FAIL` 或 `NOT_VERIFIED`，P0 整体不得 `PASS`。
- 任一负责人决策未记录，相关门禁记 `OWNER_ACTION_REQUIRED`。

### 6.2 P0 门禁

| 门禁 | 要求 | 当前状态 | 目标状态 |
| --- | --- | --- | --- |
| G-01 ACL helper 和数据目录保护 | 普通用户 A 下目录 Owner、protected DACL、ACE 白名单、AccessCheck 和实际打开全部通过 | `NOT_VERIFIED` | `PASS` |
| G-02 SQLite 主库及 WAL/SHM 生命周期 | A 下 CRUD、主库、实际出现 sidecar、关闭后生命周期均符合同一安全边界 | `NOT_VERIFIED` | `PASS` |
| G-03 迁移和失败关闭 | 合成旧库迁移、备份、receipt、发布顺序和失败回滚通过；ACL 异常时无数据库、备份、DPAPI 或迁移副作用 | `NOT_VERIFIED` | `PASS` |
| G-04 卸载保留策略 | 所有卸载选项均不清理 `%LOCALAPPDATA%\eVideo` 或模型叶目录；`$INSTDIR\data` 原行为保持 | `PASS`（代码与合成编译） | 实际卸载仍为 P1 `NOT_VERIFIED` |
| G-05 普通用户 A/B 实机验证 | A 的全部正向步骤和 B 的对象级跨用户拒绝步骤通过 | `NOT_VERIFIED` | `PASS` |
| G-06 DPAPI 清除状态语义 | 实际行为符合负责人批准的 A 口径 | `PASS`（口径 A） | 保持 |
| G-07 无未处理 P0 安全阻断项 | 无未决 P0 `FAIL`、无缺失 P0 证据、无未批准范围变化 | `NOT_VERIFIED` | A/B 完成后复核 |

### 6.3 P0 整体判定

P0 整体 `PASS` 必须同时满足：

1. G-01 至 G-07 全部为 `PASS`。
2. G-04 的 `PASS` 明确限定为代码、构建和静态验收；实际卸载若未执行，仍需单独标注
   P1 `NOT_VERIFIED`，不得写成实际卸载已验证。
3. DPAPI 口径 A 已由负责人书面批准，并且普通用户运行态测试结果与该口径一致。
4. A/B 账户、测试构建和证据根均可追溯，所有测试只使用合成数据。
5. 没有未处理的安全失败、范围扩大、真实数据访问或敏感信息泄露。
6. 最终报告明确区分开发机或干净机证据。

P0 整体不得 `PASS` 的情形：

- 仅完成源码检查或构建。
- 没有普通用户 A。
- 没有普通用户 B，或 B 的拒绝只由用户配置文件根不可达导致且未完成跨用户对象级测试。
- 管理员令牌测试通过。
- 卸载器重新引入了 `%LOCALAPPDATA%\eVideo` 删除命令。

## 7. 负责人决策清单

已记录决策：

1. 卸载时始终保留模型配置中心本地数据，取消独立卸载递归删除 Helper。
2. DPAPI 接受口径 A。

仍需负责人提供或批准：

1. 两个已存在、非管理员、非提升的普通 Windows 用户 A/B。
2. 批准使用独立测试配置和限定测试根进行普通用户实机与 DACL 故障注入验证。
3. 明确 A/B 测试构建以及开发机或干净机环境。

## 8. 执行顺序

### 阶段 0：决策与基线冻结

1. 记录卸载保留和 DPAPI 口径 A 决策。
2. 记录分支、HEAD、完整 `git status`、构建版本、工具链路径和哈希。
3. 确认 A/B 账户已存在且不由执行方创建。
4. 确认本轮实施不触碰真实用户数据、Provider、外网和系统安全策略。

### 阶段 1：卸载保留修正

1. 已完成：移除卸载器中的 `%LOCALAPPDATA%\eVideo` 清理命令。
2. 已完成：卸载文案明确模型配置中心本地配置和凭据数据始终保留。
3. 已完成：静态确认 `$INSTDIR\data` 行为未变。
4. 已完成：使用固定 NSIS 3.11 和临时合成占位依赖完成编译检查。
5. 未执行：实际安装、升级或卸载。

### 阶段 2：DPAPI 口径记录

1. 已完成：记录负责人接受口径 A。
2. 已完成：不修改接口、UI、Store 或数据结构。
3. 普通用户 A 下的 DPAPI 生命周期仍属于 A 实机门禁。

### 阶段 3：普通用户 A 验收

1. 使用负责人提供的 A 和全新证据根。
2. 按 A-01 至 A-15 顺序执行。
3. 任一 ACL、AccessCheck、SQLite、WAL、DPAPI、迁移或 Bridge 检查失败时立即停止。
4. 失败时保留证据，不清理、不覆盖、不尝试用后续步骤“补齐”。

### 阶段 4：普通用户 B 验收

1. 使用负责人提供的 B 和 A 提供的对象路径。
2. 先在可遍历测试根上证明对象级隔离，再补默认路径测试。
3. 禁止实际删除 A 的测试文件。
4. 任一读取、写入、创建、删除句柄或旁路成功时立即停止并判定 `FAIL`。

### 阶段 5：最终汇总

1. 逐项填写 G-01 至 G-07。
2. 明确区分 P0 代码/静态门禁和 P1 安装/卸载运行门禁。
3. 只有全部门禁满足时标记 P0 `PASS`。
4. 保留所有既有未提交修改和未跟踪文件，不执行 `git reset`、`git clean`、
   `git checkout` 或 `git restore`。

## 9. 停止条件

出现以下任一情况立即停止，不以局部测试结果继续推断整体通过：

- 未提供普通用户 A 或 B。
- A/B 是管理员、提升令牌或通过管理员权限模拟。
- A 的测试配置存在无法隔离的真实模型数据。
- 卸载器重新出现任何 `%LOCALAPPDATA%\eVideo` 删除命令。
- 卸载器重新引入模型配置中心数据删除 Helper。
- `$INSTDIR\data` 的既有行为被误改或与模型叶目录混合。
- ACL 出现宽泛 Allow、Owner 错误、DACL 未保护或 AccessCheck 失败。
- WAL、SHM、备份或 receipt ACL 宽于主库。
- 非空 WAL、异常 SHM 或迁移发布失败无法解释。
- ACL 异常时仍打开 SQLite、调用 DPAPI、创建备份或修改危险父目录。
- B 能读取、写入、创建、删除或通过 sidecar/备份旁路访问 A 的数据。
- Bridge、UI、日志或 evidence 出现明文、完整密文、`keys`、绝对路径、SID 或 SDDL。
- 测试需要真实 Provider Key、真实模型、真实素材、外网或计费。
- 测试需要创建 Windows 用户、修改系统 ACL、用户组或安全策略。
- 实际安装、升级或卸载未获单独批准。
- 有人试图清理、覆盖或复用历史证据目录。

## 10. 执行状态与残余风险

已完成：

- NSIS 卸载保留策略最小修正。
- 卸载界面提示更新。
- 静态删除范围检查。
- 真实 `installer.nsi` 的 NSIS 3.11 合成编译检查。

未执行：

- 未新增独立卸载 Helper。
- 未新增或修改测试、构建脚本或打包脚本。
- 未执行真实安装、升级、卸载或 Desktop。
- 未创建、删除或修改 Windows 用户。
- 未修改任何 ACL 或安全策略。
- 未访问真实数据库、设置、项目、DPAPI 凭据或 Provider Key。
- 未调用真实 Provider、模型或外部网络。
- 未清理、覆盖或复用已有合成证据目录。
- 未执行 Git 破坏性命令。

残余风险：

1. 实际卸载执行未验证。编译通过不能替代 P1 安装、升级和卸载运行证据。
2. 普通用户默认模型目录位于其用户配置树内。B 可能先被用户配置文件 ACL 拒绝，因此默认
   路径测试不能单独证明 eVideo 叶对象 ACL；必须补充 B 可遍历测试根上的对象级负向测试。
3. 管理员可以在取得所有权后绕过 DACL，本轮只验证普通用户隔离。
4. DPAPI 的安全边界是 Windows 当前用户。同一 Windows 用户下的其他进程仍可能尝试解封
   当前用户的 DPAPI 数据，ACL 不能消除该边界。
5. 删除 `keys` 不等于物理擦除。SQLite 历史页、WAL、备份或存储介质可能保留历史密文。
6. 管理员令牌下的合成证据已经存在，但不能替代普通用户 A/B 实机证据。
7. 本计划不新增测试代码。后续验证应按项目规则使用已有检查入口、手工步骤或获准的外部
   验收流程。

## 11. 最终建议

后续工作应收敛到 ACL 核心安全验收：

1. 提供普通用户 A/B。
2. 批准普通用户实机和限定测试根内的 DACL 故障注入。
3. 执行 ACL、AccessCheck、SQLite、WAL/SHM、迁移、DPAPI、重启和 Bridge 泄露检查。
4. 保持实际安装、升级、卸载为单独批准的 P1。

本计划当前保持 `P0_ACL_CORE_VERIFICATION_PENDING_ACCOUNTS`，P0 整体保持
`NOT_VERIFIED`。
