# eVideo 模型配置中心 Windows ACL P0 验收准备报告

2026-12-09（上海）

状态：`P0_ACCEPTANCE_PREPARATION_NOT_VERIFIED_PENDING_ACCOUNTS`

2026-12-09 更新：负责人已决定卸载时始终保留模型配置中心本地数据，不再开发独立卸载递归删除
Helper。DPAPI 已正式接受口径 A。本报告只更新与这两项决策直接相关的内容。

本报告记录已有核查结果和 2026-12-09 卸载保留策略更新。除必要的 `installer.nsi` 文本与
卸载命令调整外，未修改其他源码、测试、依赖或 lockfile，未修改系统 ACL，未启动 Desktop，
未执行真实安装、升级、卸载、普通用户实机测试或真实 Provider 调用。

## 1. 结论摘要

1. 卸载器已不再删除 `%LOCALAPPDATA%\eVideo\data` 或
   `%LOCALAPPDATA%\eVideo\data\localModelCatalog`。模型配置中心本地配置和凭据数据在卸载时
   始终保留，重新安装后可继续使用。
2. 勾选“同时删除用户数据”仍会递归删除 `$INSTDIR\data`。该目录承载 settings、tools、
   nodes、projects 等其他应用数据，其原有产品级删除行为保持不变。
3. 当前 NSIS 脚本已使用固定 NSIS 3.11 和临时合成占位依赖完成编译检查；实际执行卸载仍属
   P1 `NOT_VERIFIED`。
4. 管理员身份下的合成 ACL、Store、迁移、Bridge 和泄露检查已有通过证据，但不能替代普通
   非管理员账户验收。
5. 当前没有获批准的普通非管理员 A 测试账户和另一普通用户 B 负向测试账户，因此普通用户
   首次创建、AccessCheck、WAL/SHM、关闭重开和跨用户拒绝访问均为 `NOT_VERIFIED`。
6. 负责人已正式接受 DPAPI 口径 A：清除凭据后字段缺失表示“未设置凭据”，`unavailable`
   只表示存在密文但当前无法解锁。
7. P0 当前最终状态不能标记为 `PASS`。剩余核心门禁是普通用户 A/B 实机验证，当前仍为
   `NOT_VERIFIED`。

## 2. 核查基线

- 分支：`codex/eVideo-V0.1.0.0`
- HEAD：`8ccaf94c92a19f1fd054f65074c3a1caedc9f9fc`
- 工作区在本轮更新前已存在未提交修改和未跟踪文件；本报告不覆盖、不清理、不回退
- 卸载检查依据：`toonflow/apps/desktop/installer/installer.nsi`
- 方案依据：`docs/modelCatalogWindowsAclRemediationPlan.md`
- 既有安全验证：`docs/modelCatalogSecurityValidationPlan.md`、
  `docs/modelCatalogSecurityValidationReport.md`
- 当前实现依据：
  - `toonflow/apps/desktop/native/modelCatalogAcl.cs`
  - `toonflow/apps/desktop/src/modelCatalogAcl.ts`
  - `toonflow/apps/desktop/src/modelCatalogDataMigration.ts`
  - `toonflow/apps/desktop/src/modelCatalogStore.ts`
  - `toonflow/apps/desktop/src/modelCatalogBridge.ts`
  - `toonflow/apps/desktop/src/index.ts`

## 3. 卸载保留策略核对

### 3.1 实际命令

`installer.nsi` 第 405 行附近的相关命令当前为：

```nsis
${If} $removeUserData == ${BST_CHECKED}
  RMDir /r "$INSTDIR\data"
  RMDir /r "$INSTDIR\WebView2"
  IfErrors uninstallFailed
${EndIf}
```

### 3.2 范围判定

| 编号 | 检查项 | 实际结果 | 判定 |
| --- | --- | --- | --- |
| U-01 | 未勾选“删除用户数据”时是否删除模型根 | 条件块不执行，且脚本无模型根删除命令 | 静态 `PASS` |
| U-02 | 勾选后是否删除 `%LOCALAPPDATA%\eVideo\data` | 否，卸载段无该路径命令 | 静态 `PASS` |
| U-03 | 是否删除 `localModelCatalog` | 否，卸载段无该路径命令 | 静态 `PASS` |
| U-04 | 是否删除 `%LOCALAPPDATA%\eVideo` | 否，卸载段无该路径命令 | 静态 `PASS` |
| U-05 | `$INSTDIR\data` 原有行为 | 仍在勾选条件下递归删除 | 静态 `PASS` |
| U-06 | 自定义 `TOONFLOW_DATA_DIR` 是否被卸载器直接删除 | 安装器未解析该环境变量，不直接删除 | 静态 `PASS` |
| U-07 | 实际执行卸载验证 | 本轮禁止执行 | `NOT_VERIFIED`，属 P1 |

最新负责人决策已取代此前的“叶目录递归删除”方案：模型配置中心数据永久保留，直到用户另行
使用独立清理功能。

### 3.3 当前保留策略

当前实施语义：

```nsis
; 模型配置中心本地数据始终保留，不清理 eVideo 数据根或 localModelCatalog。
${If} $removeUserData == ${BST_CHECKED}
  RMDir /r "$INSTDIR\data"
  RMDir /r "$INSTDIR\WebView2"
  IfErrors uninstallFailed
${EndIf}
```

卸载提示已明确告知：模型配置中心的本地配置和凭据数据始终保留，重新安装后可继续使用。
不再需要 NSIS 递归删除、reparse-safe 预检或独立卸载 helper。

## 4. 普通非管理员验收前置条件

### 4.1 必须有负责人提供的条件

必须提供两个已存在、已获批准且不自动创建的 Windows 标准用户：

- 用户 A：运行 eVideo 和模型的普通非管理员测试账户。
- 用户 B：与 A 不同的另一普通非管理员账户，只用于跨用户拒绝访问。

A 和 B 都不得属于已启用的 `BUILTIN\Administrators` 组，不得使用管理员启动器、UAC 提升令牌
或管理员令牌模拟普通用户。

建议两个账户使用可保留证据的独立测试配置文件。不得在真实日常用户配置中执行合成 ACL
破坏或跨用户访问测试。

### 4.2 本轮未获得的条件

- 未指定普通非管理员 A。
- 未指定另一普通用户 B。
- 未批准以 A、B 登录并启动 Desktop。
- 未批准在 A 的独立测试配置文件中进行限定范围的 DACL 故障注入。

因此本报告只形成可执行步骤，不产生普通用户实机结果。

### 4.3 固定隔离条件

后续获准执行时使用：

```text
TestUserA = <负责人提供的标准用户 A>
TestUserB = <负责人提供的另一标准用户 B>
RunRoot   = %LOCALAPPDATA%\eVideoSecuritySmoke\<runId>
ModelRoot = %LOCALAPPDATA%\eVideo\data
Catalog   = %LOCALAPPDATA%\eVideo\data\localModelCatalog
Backups   = %LOCALAPPDATA%\eVideo\data\localModelCatalog\backups
```

约束：

- `RunRoot` 必须在执行前确认不存在；冲突时生成新 `runId`，不得清理或复用旧目录。
- A 的默认模型目录在测试前必须不存在，或由负责人明确确认该测试配置文件没有真实数据。
- 不设置 `TOONFLOW_DATA_DIR`，以覆盖真实默认路径和 `default` ACL scope。
- 合成凭据只在运行时内存生成，不输出明文，不写入报告，不复制真实 DPAPI 数据。
- 故障注入只允许修改 A 的 `RunRoot` 内合成目录或 A 测试配置文件内的模型目录 ACL。
- 不改系统安全策略，不创建用户，不修改用户组，不修改系统目录 ACL。
- 不调用真实 Provider，不执行 Kling 连接测试，不发起任何外连。

## 5. 普通非管理员 P0 执行步骤

### NA-01 账户和令牌预检

1. 由负责人以普通登录方式进入用户 A，不通过管理员进程启动任何测试程序。
2. 记录 `whoami /user`、`whoami /groups`、`whoami /priv` 和当前进程路径。
3. 确认 A 不属于已启用 Administrators 组，且不是提升后的高完整性进程。
4. 确认 `TOONFLOW_DATA_DIR` 为空。
5. 记录测试构建版本、Desktop 目录、`modelCatalogAcl.exe` SHA-256 和 `runId`。

`PASS`：A 是真实普通用户令牌，所有证据进入 A 的 `RunRoot`。

`FAIL`：使用了管理员令牌、Run as administrator、管理员模拟或无法确认令牌身份。

`NOT_VERIFIED`：没有获批准的 A。

### NA-02 首次创建默认模型目录

1. 确认 `%LOCALAPPDATA%\eVideo\data\localModelCatalog` 在测试前不存在。
2. 以 A 启动获准的 Desktop 构建。
3. 打开模型配置中心并执行一次读取，使 Store 惰性初始化。
4. 确认创建的是 `%LOCALAPPDATA%\eVideo\data\localModelCatalog`。
5. 确认未在 `$INSTDIR\data` 或其他安装目录创建模型数据库。

`PASS`：默认路径、backups 目录和主库由 A 正常创建，位置与设计一致。

`FAIL`：创建到安装目录、旧 legacy 目录、其他用户配置或失败后继续打开 SQLite。

`NOT_VERIFIED`：未启动 Desktop 或未获批准执行。

### NA-03 Owner、DACL、ACE 和 AccessCheck

在 Desktop 保持运行时，以 A 的同一普通令牌记录以下目录和文件：

```text
%LOCALAPPDATA%\eVideo
%LOCALAPPDATA%\eVideo\data
%LOCALAPPDATA%\eVideo\data\localModelCatalog
%LOCALAPPDATA%\eVideo\data\localModelCatalog\backups
modelCatalog.sqlite
modelCatalog.sqlite-wal       （存在时）
modelCatalog.sqlite-shm       （存在时）
备份文件和 migration receipt  （存在时）
```

对每个对象记录：

- Owner 名称和 SID。
- `AreAccessRulesProtected`。
- 完整 SDDL。
- 每个 ACE 的 Allow/Deny、显式/继承、主体 SID、具体权限和作用范围。
- 使用生产 ACL helper 的 `verify` action 对现有路径执行 AccessCheck 和实际打开。

预期允许主体仅为：

- A 的当前用户 SID。
- `NT AUTHORITY\SYSTEM`，`S-1-5-18`。
- `BUILTIN\Administrators`，`S-1-5-32-544`。

`PASS`：目录 Owner 为 A，目录 DACL protected，三个允许主体规则完整，helper 返回
`ok:true`，且不存在 Everyone、Users、Authenticated Users、INTERACTIVE 等宽泛 Allow。

`FAIL`：Owner 错误、DACL 未保护、存在额外 Allow、helper AccessCheck 失败或需要提权才能运行。

`NOT_VERIFIED`：没有 A 的运行态对象。

### NA-04 SQLite CRUD 和实际写入

1. 在 UI 中创建合成 Connection、Model 和必要 Default。
2. Endpoint 只使用 `127.0.0.1` 回环地址。
3. 执行保存并读取 revision。
4. 修改一个非敏感属性后再次保存。
5. 不调用 discover/test，不触发真实 Provider 或模型任务。

`PASS`：创建、读取、更新均成功，revision 单调变化，数据未丢失。

`FAIL`：Store 无法打开、事务失败、revision 丢失、写入真实数据或发起外连。

`NOT_VERIFIED`：A 未执行。

### NA-05 WAL、SHM 和备份 ACL

1. 在 NA-04 写入后、Desktop 和 Store 仍打开时检查主库、WAL、SHM。
2. WAL/SHM 不存在时记录 `NOT_APPLICABLE` 及当前连接状态，不修改 journal 配置强造文件。
3. WAL/SHM 存在时对它们重复 NA-03 的 Owner、DACL、ACE、AccessCheck 和实际打开检查。
4. 若执行合成 v1 Store 迁移，检查备份目录、备份文件和 receipt。
5. 备份文件必须能由 A 以 SQLite 只读方式执行 `PRAGMA integrity_check`。

`PASS`：实际出现的主库、WAL、SHM、备份和 receipt 均符合同一允许主体边界，备份不宽于主库。

`FAIL`：任一 sidecar 继承宽泛 ACE、Owner 错误、无法通过 helper 验证或备份无法独立校验。

`NOT_VERIFIED`：文件未出现且原因不明，或未执行 A 运行态检查。

### NA-06 合成 DPAPI 凭据保存、读取、替换和清除

1. 在 A 的运行时内存生成高熵合成 sentinel，不写入报告、命令行历史或日志。
2. 通过 UI 或生产 Store 保存为合成 Connection 凭据。
3. 确认状态为 `stored`，正常读取得到的值与 sentinel 完全一致。
4. 关闭 Store 后重新打开，再次读取并确认值一致。
5. 替换为另一合成 sentinel，确认旧值不再可读且新值可读。
6. 执行清除，关闭并重新打开。
7. 检查当前 `keys` 不再包含 Connection ID，正常 `readSecret` 返回空。
8. 检查 Bridge/UI 不再暴露旧明文、旧密文或“stored”状态。
9. 检查清除后没有写入新的有效密文。

按负责人正式批准的 DPAPI 口径 A，清除后的 `credentialStatus[connectionId]` 字段缺失表示
该 Connection 当前未设置凭据；`unavailable` 仅表示存在密文但当前无法解锁。

`PASS`：保存、读取、重启重读、替换和清除全部满足上述条件，且无明文泄露。

`FAIL`：当前 `keys` 索引仍在、正常接口仍能读取或解密旧值、Bridge/UI 暴露旧值、
清除后写回新的有效密文，或出现明文。

`NOT_VERIFIED`：没有 A 的 DPAPI 运行结果。

当前源码事实：`modelCatalogStore.ts` 只为现存 `keys` 投影状态。清除后索引消失，状态字段随
之省略，UI 显示“未设置密钥”。该行为符合已批准口径 A。

### NA-07 关闭 Desktop 后重新打开

1. 在完成合成保存后正常关闭 Desktop，确认进程退出。
2. 保持模型目录和证据不变，重新以 A 启动同一构建。
3. 打开模型配置中心，读取 revision、合成 Connection、Model、Default 和凭据状态。
4. 再次读取合成 sentinel，仅记录匹配布尔值，不输出内容。
5. 再次执行 NA-03 和 NA-05 的 ACL 回读。

`PASS`：数据和凭据可恢复，revision 不意外变化，ACL 仍符合要求。

`FAIL`：数据丢失、凭据不可读、状态错误、ACL 放宽或重启触发迁移覆盖。

`NOT_VERIFIED`：未执行 Desktop 关闭重开。

### NA-08 ACL 不符合要求时失败关闭

使用 A 的独立 `RunRoot` 合成路径，不操作真实用户模型目录：

1. 建立合成自定义父目录，仅对该临时目录授予
   `NT AUTHORITY\Authenticated Users: Modify`。
2. 以生产 Bridge/Store 代码和 A 的普通令牌打开其下
   `localModelCatalog`。
3. 预期返回 `CATALOG_CUSTOM_PARENT_UNSAFE`。
4. 确认未创建主库、WAL、SHM、备份、migration receipt。
5. 另建默认路径范围的合成父目录，放入一个非白名单文件。
6. 预期返回 `CATALOG_DEFAULT_PARENT_NOT_DEDICATED`，且不修改父目录 ACL。

可修复的叶目录 DACL 由生产 helper 按 canonical DACL 自动修复，不属于失败关闭；只有无法证明
父目录、Owner 或目录专用性时才应拒绝。

`PASS`：返回固定错误码，Store 未打开 SQLite，未调用 DPAPI，未产生备份或迁移，未扩大 ACL。

`FAIL`：自动修改危险父目录、继续打开数据库、错误码含路径/SID/SDDL或产生后续副作用。

`NOT_VERIFIED`：没有获准的 A 或未执行故障注入。

### NA-09 其他普通用户拒绝访问

必须使用用户 B，不得使用管理员账户代替。

1. 在 B 的普通会话中尝试列出 A 的模型目录。
2. 尝试读取主库、WAL、SHM、备份和 receipt。
3. 使用 `CreateFileW` 以 `DELETE` desired access 打开主库测试句柄，不实际删除文件。
4. 尝试在 `localModelCatalog` 中创建合成探测文件。
5. 尝试以 B 运行 ACL helper `verify`。

`PASS`：B 无法列出、读取、创建或取得删除句柄；helper 返回固定 Access denied 类错误。

`FAIL`：B 可读取、写入、创建、删除或取得有效删除能力。

`NOT_VERIFIED`：没有 B，或使用管理员账户代替。

不建议直接删除 B 测试中的真实目标文件。若需要删除能力验证，优先使用只取得
`DELETE` access 的句柄探测并在失败时立即关闭句柄。

### NA-10 Bridge 泄露检查

1. 以 A 运行生产 `registerModelCatalog()` 的 read 成功路径。
2. 捕获实际返回脚本到 A 的 `RunRoot\evidence`。
3. 再触发 NA-08 的安全失败路径并捕获返回。
4. 仅在本次 `RunRoot`、本次日志和本次 Bridge 输出中搜索：
   - 合成 sentinel 明文模式。
   - 完整密文。
   - `"keys"` 字段。
   - 模型目录绝对路径。
   - 当前用户 SID、`S-1-` 主体和 SDDL 片段。
5. 报告只记录命中计数和布尔结果，不输出敏感值。

`PASS`：成功响应只含 revision、非敏感配置和 `stored`；失败响应只含固定文案和登记错误码；
无路径、SID、SDDL、明文或完整密文。

`FAIL`：任一项进入 Bridge、UI、日志或 evidence。

`NOT_VERIFIED`：A 未执行 Bridge 捕获。

## 6. PASS、FAIL 与 NOT_VERIFIED 汇总表

| 编号 | 内容 | PASS | FAIL | NOT_VERIFIED |
| --- | --- | --- | --- | --- |
| NA-01 | 普通用户令牌和隔离 | 真实 A 非管理员令牌 | 管理员令牌、模拟或提权 | 未提供 A |
| NA-02 | 首次创建 | 默认 `localModelCatalog` 正确创建 | 创建到错误位置或失败后继续 | 未启动 Desktop |
| NA-03 | Owner/DACL/AccessCheck | 仅 A、SYSTEM、Administrators FullControl，helper 通过 | 宽泛 ACE、Owner 错误、DACL 未保护 | 无 A 运行态 |
| NA-04 | CRUD | 合成 CRUD 和 revision 正常 | 数据丢失、真实调用或外连 | 未执行 |
| NA-05 | WAL/SHM/备份 | 现有对象 ACL 与主库同级或更严格 | 任一 sidecar 或备份放宽 | 文件状态无法解释 |
| NA-06 | 合成 DPAPI | 保存、读取、替换、清除正常；清除后字段缺失且旧值不可读 | 旧值仍可读、出现明文或清除后仍暴露 `stored` | 未执行 A |
| NA-07 | 重启恢复 | 数据和 ACL 正常恢复 | 数据丢失、覆盖或 ACL 放宽 | 未实测 |
| NA-08 | 失败关闭 | 固定错误且无数据库/备份/DPAPI 副作用 | 自动继续或扩权修复 | 未注入 |
| NA-09 | B 拒绝访问 | B 的全部读、写、创建、删除能力被拒 | B 任一项成功 | 没有 B |
| NA-10 | Bridge 泄露 | 无路径、SID、SDDL、明文或完整密文 | 任一泄露 | 未捕获 |
| U-01 | 卸载未勾选保留模型数据 | 条件块不执行且不存在模型根删除命令 | 发现模型根删除命令 | 实际卸载未执行 |
| U-02 | 卸载勾选保留模型数据 | `$INSTDIR\data` 按原语义处理，模型数据始终保留 | 发现 `%LOCALAPPDATA%\eVideo` 删除命令 | 实际卸载未执行 |

## 7. 当前需要负责人决定或批准的事项

1. 提供已存在的普通非管理员 A 和另一普通用户 B，不使用管理员替代。
2. 批准在独立测试配置文件中以 A、B 登录并启动 Desktop。
3. 批准只在 A 的 `RunRoot` 或专用测试配置目录内进行临时 DACL 故障注入。
4. 实际安装、升级和卸载仍属 P1，需要单独批准；本轮不执行。

## 8. P0 当前最终验收状态

| 项目 | 当前状态 | 说明 |
| --- | --- | --- |
| ACL helper 和主要运行时代码 | `PASS`（管理员身份合成证据） | 已有编译、合成 Store、迁移、Bridge 和失败关闭证据 |
| 普通非管理员首次创建 | `NOT_VERIFIED` | 没有获批准的 A |
| 普通用户 Owner/DACL/AccessCheck | `NOT_VERIFIED` | 当前证据来自管理员令牌，不能替代 |
| 普通用户 WAL/SHM 和重启 | `NOT_VERIFIED` | 未执行 A 的 Desktop 生命周期 |
| 其他普通用户拒绝访问 | `NOT_VERIFIED` | 没有获批准的 B |
| 普通用户 Bridge/泄露检查 | `NOT_VERIFIED` | 管理员合成结果不能替代 A |
| DPAPI 清除口径 A | `PASS` | 负责人已接受字段缺失表示未设置凭据；A 实机证据仍随 NA-06 验证 |
| 模型配置中心卸载保留策略 | `PASS`（代码与合成编译） | 安装器不再清理 `%LOCALAPPDATA%\eVideo`，实际卸载属 P1 |
| 实际安装、升级、卸载 | `NOT_VERIFIED` | 属 P1，本轮未执行 |

**P0 最终状态：`NOT_VERIFIED / PENDING_ORDINARY_USER_ACCOUNTS`。**

在 A、B 普通用户验收完成前，不得将 P0 整体标记为 `PASS`。

## 9. 2026-12-09 普通用户验收执行记录

### 9.1 状态标签修正

`PASS：当前保留策略范围内未发现新的静态失败。`

此前“保留策略范围内未发现新的静态失败”被归入 `FAIL` 的文字与事实不符，现按静态检查结果
修正为 `PASS`。这不改变普通用户 A/B 仍未验证的结论。

### 9.2 当前账户与令牌

| 项目 | 实际结果 |
| --- | --- |
| 账户 | `CCTVNULL\love_` |
| SID | `S-1-5-21-3736223876-3929745796-2067958808-1001` |
| 完整性级别 | High Mandatory Level |
| Administrators | 属于且启用 |
| 是否可作为普通用户 A | 否 |
| 当前账户结论 | `NOT_VERIFIED`（身份不合格），功能合成测试另行记录 |

当前 Codex 进程不是普通用户令牌，因此当前账户下通过的管理员合成测试不计作普通用户 A
门禁通过。

### 9.3 本机第二账户可用性

本机查询到 `CodexSandboxOffline`、`CodexSandboxOnline`、`QxcSandboxOnline*` 和
`WsiAccount` 等已有账户属于 `Users` 组；`Administrators` 组只有 `Administrator` 和
`love_`。但这些账户未被负责人明确指定为 A/B 测试账户，可能是自动化或系统托管账户。
当前执行环境没有安全的账户切换会话，也不允许询问密码、创建账户或使用管理员模拟普通用户。
因此：

- 普通用户 A 实测：`NOT_VERIFIED`
- 普通用户 B 实测：`NOT_VERIFIED`
- 普通用户 A/B 门禁：`NOT_VERIFIED`

### 9.4 实际执行命令

现有自动化测试：

```powershell
cd E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product\toonflow
& .hutch/toolchains/bun/1.4.4/windows-x64/bun.exe test `
  tests/modelCatalogV2/modelCatalogV2.test.ts `
  tests/modelCatalogA1/modelCatalogA1.test.ts
```

实际结果：`24 pass / 0 fail / 136 expect() calls`。

隔离合成验收：

```powershell
cd E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product\toonflow
& .hutch/toolchains/bun/1.4.4/windows-x64/bun.exe run `
  C:/Users/love_/AppData/Local/Temp/eVideoAclP0Acceptance-20261209-04/p0AclAcceptance.ts
```

成功证据：

```text
C:\Users\love_\AppData\Local\Temp\eVideoAclP0Acceptance-20261209-04\evidence\acceptance.json
```

证据 SHA-256：

```text
3E13C8BAD8C5A6D15E11D1A2CFF3FF3A1F5907D43114005E4F22FF6E25F2B29D
```

合成 harness SHA-256：

```text
CBE8C8D6862816002984533115E00673948E4889936CC56283F7241B629391F8
```

失败或调试运行目录 `...-01`、`...-02`、`...-03` 均保留，未清理或覆盖。

### 9.5 ACL、Owner 与 AccessCheck

当前管理员令牌下的隔离合成结果：

| 检查 | 结果 |
| --- | --- |
| `eVideo`、`data`、`localModelCatalog`、`backups` 创建 | `PASS` |
| Owner 为可信主体 | `PASS` |
| DACL protected | `PASS` |
| 仅当前用户、SYSTEM、Administrators Allow | `PASS` |
| Everyone、Users、Authenticated Users 等宽泛 Allow | 未发现 |
| 生产 ACL helper `verify` | `PASS` |
| 目录写读删除探测 | `PASS` |
| 主库、WAL、SHM 打开探测 | `PASS` |
| 普通非管理员令牌下的同等结果 | `NOT_VERIFIED` |

### 9.6 SQLite、WAL 与 SHM

| 检查 | 结果 |
| --- | --- |
| SQLite 主库创建并打开 | `PASS` |
| WAL 文件实际出现并检查 ACL/打开 | `PASS` |
| SHM 文件实际出现并检查 ACL/打开 | `PASS` |
| 合成写入、替换和读取 | `PASS` |
| `PRAGMA integrity_check` | `PASS`，返回 `ok` |
| 关闭后 WAL/SHM 消失 | `PASS` |
| 重新打开后 ACL 门禁仍有效 | `PASS` |

### 9.7 迁移

使用合成 legacy v1 数据库、合成不透明密文和全新 `LocalAppData` 根：

| 检查 | 结果 |
| --- | --- |
| legacy 源数据库保留 | `PASS` |
| 新目录 SQLite 一致性 | `PASS`，`integrity_check=ok` |
| migration receipt | `PASS`，schemaVersion 1 |
| 迁移备份文件和 ACL | `PASS` |
| revision 重开后保持 | `PASS`，两次均为 8 |
| 原始 DPAPI 密文逻辑值不透明保留 | `PASS` |
| 无法解锁合成密文显示 `unavailable` | `PASS` |
| 迁移后无 WAL/SHM 残留 | `PASS` |
| 迁移失败保留源数据 | 现有 A1 回归测试通过 |

补充：首个迁移测试夹具把 legacy 目录放在合成 `LocalAppData` 之外，生产代码按设计返回
`CATALOG_LEGACY_IDENTITY_AMBIGUOUS` 并保留源数据。调整为真实目录关系后迁移通过，该情况
不属于产品缺陷。

### 9.8 DPAPI

| 检查 | 结果 |
| --- | --- |
| 当前 Windows 用户上下文保护和解封合成 sentinel | `PASS` |
| 保存后 `stored` 和读取匹配 | `PASS` |
| 替换后新值可读、旧值不可读 | `PASS` |
| 损坏密文显示 `unavailable` | `PASS` |
| 清除后 `credentialStatus` 字段缺失 | `PASS` |
| 清除后正常读取返回空 | `PASS` |
| 关闭重开后仍不可读取旧凭据 | `PASS` |
| 报告和证据不包含合成明文或完整密文 | `PASS` |

### 9.9 Bridge 与失败关闭

| 检查 | 结果 |
| --- | --- |
| Bridge read 返回 `stored` | `PASS` |
| Bridge 不泄露合成 secret | `PASS` |
| Bridge 不泄露绝对路径或数据库路径 | `PASS` |
| Bridge 不返回 `keys` 字段 | `PASS` |
| 失败 Bridge 返回固定安全错误码 | `PASS` |
| ACL 失败时未创建 SQLite | `PASS` |
| ACL 失败时未调用 DPAPI | `PASS` |
| 宽泛父目录失败关闭 | `PASS`，`CATALOG_CUSTOM_PARENT_UNSAFE` |
| 默认父目录不专用失败关闭 | `PASS`，`CATALOG_DEFAULT_PARENT_NOT_DEDICATED` |
| reparse point 失败关闭 | `PASS`，`CATALOG_SECURITY_REPARSE_POINT` |
| 空 DACL 失败关闭 | `PASS`，`CATALOG_DIRECTORY_NOT_DEDICATED` |
| 非可信 Owner 失败关闭 | `PASS`，`CATALOG_DIRECTORY_NOT_DEDICATED` |
| 模型配置失败是否影响其他 Desktop 页面 | `NOT_VERIFIED`，本轮未启动 Desktop |

未发现 ACL 门禁失败后仍打开 SQLite、调用 DPAPI 或创建备份的路径。

### 9.10 本轮问题与修复

- 未发现本轮范围内的产品代码安全 Bug。
- 未实施代码修复。
- 未修改 ACL helper、Store、迁移、DPAPI、Bridge 或安装器。
- 发现并修正验收报告状态标签与描述不一致的问题。
- 失败测试夹具和调试目录均保留，没有覆盖或复用。

### 9.11 第二普通账户 B 最短人工步骤

以下步骤必须在第二个已存在普通用户 B 的交互式桌面会话中执行，不能使用管理员令牌：

1. 以 B 普通登录，不选择“以管理员身份运行”。
2. 记录令牌：

```powershell
whoami /user
whoami /groups
whoami /priv
```

预期：不包含启用状态的 `BUILTIN\Administrators`，完整性级别不是 High。

3. 由 A 提供其测试模型目录的绝对路径，例如：

```text
<A-LocalAppData>\eVideo\data\localModelCatalog
```

4. B 创建独立证据目录：

```powershell
$runRoot = Join-Path $env:TEMP ("eVideo-B-denial-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $runRoot
```

5. 尝试枚举、读取、写入和取得删除句柄。每次失败只记录错误类型，不输出文件内容：

```powershell
$catalog = '<A-LocalAppData>\eVideo\data\localModelCatalog'
$targets = @(
  $catalog,
  (Join-Path $catalog 'modelCatalog.sqlite'),
  (Join-Path $catalog 'modelCatalog.sqlite-wal'),
  (Join-Path $catalog 'modelCatalog.sqlite-shm'),
  (Join-Path $catalog 'backups')
)

foreach ($target in $targets) {
  try {
    if (Test-Path -LiteralPath $target -PathType Container) {
      Get-ChildItem -LiteralPath $target -Force -ErrorAction Stop | Out-Null
    } else {
      [IO.File]::Open($target, 'Open', 'Read', 'ReadWrite').Dispose()
    }
    "UNEXPECTED_ACCESS: $target"
  } catch {
    "DENIED: $target :: $($_.Exception.GetType().Name)"
  }
}

try {
  [IO.File]::WriteAllText((Join-Path $catalog '.b-write-probe'), 'probe')
  'UNEXPECTED_WRITE'
} catch {
  "WRITE_DENIED: $($_.Exception.GetType().Name)"
}
```

预期：所有目标均为 denied；不得出现 `UNEXPECTED_ACCESS`、`UNEXPECTED_WRITE` 或成功读取。

6. 只请求主库的 `DELETE` access，取得句柄后立即关闭，不实际删除：

```powershell
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class DeleteAccessProbe {
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
  public static extern IntPtr CreateFileW(
    string path, uint access, uint share, IntPtr security,
    uint creation, uint flags, IntPtr template);
  [DllImport("kernel32.dll")]
  public static extern bool CloseHandle(IntPtr handle);
}
"@

$database = Join-Path $catalog 'modelCatalog.sqlite'
$handle = [DeleteAccessProbe]::CreateFileW(
  $database, 0x00010000, 7, [IntPtr]::Zero, 3, 0x02000000, [IntPtr]::Zero)
if ($handle -eq ([IntPtr]::new(-1))) {
  "DELETE_HANDLE_DENIED"
} else {
  [DeleteAccessProbe]::CloseHandle($handle)
  'UNEXPECTED_DELETE_HANDLE'
}
```

预期：`DELETE_HANDLE_DENIED`，不得出现 `UNEXPECTED_DELETE_HANDLE`。

7. 使用 B 运行生产 ACL helper。只传路径列表，不传凭据：

```powershell
$helper = '<Desktop-Resources-app>\modelCatalogAcl.exe'
$request = @{ action = 'verify'; paths = $targets } | ConvertTo-Json -Compress
$request | & $helper
```

预期：JSON 返回 `ok:false`，错误为 Access denied 类固定错误码；不得返回路径、SID、SDDL 或
文件内容。

8. 保存以下内容到 B 的 `$runRoot\evidence.json`：

- B 的 `whoami /user`
- B 的组中是否启用 Administrators
- 每个目标的 denied 结果
- 写探测 denied 结果
- DELETE 句柄探测结果
- helper `ok/errorCode`
- 测试时间和 Windows 版本

若 B 在用户配置根就被拒绝，记录为“路径不可达”，仍不能单独证明 eVideo 叶对象 ACL。
只有能够到达父测试路径并得到对象级拒绝时，NA-09 才可判 `PASS`。

### 9.12 当前 P0 汇总

| 项目 | 状态 |
| --- | --- |
| 管理员令牌合成 ACL、AccessCheck、SQLite、WAL/SHM、迁移、DPAPI、Bridge | `PASS` |
| 卸载永久保留策略静态与合成验证 | `PASS` |
| 普通用户 A 实机验收 | `NOT_VERIFIED` |
| 普通用户 B 对象级拒绝访问 | `NOT_VERIFIED` |
| 真实 Desktop UI 生命周期 | `NOT_VERIFIED` |
| 实际安装、升级、卸载 | `NOT_VERIFIED` |
| 未解决 P0 安全阻断项 | 未发现 |

**P0 当前最终状态：`NOT_VERIFIED`。**

管理员令牌下的合成实现证据和卸载保留策略已通过，但普通用户 A/B 尚未实机通过。根据 P0
门禁，整体不得标记为 `PASS` 或 `PASS_WITH_OPEN_ITEMS`。
