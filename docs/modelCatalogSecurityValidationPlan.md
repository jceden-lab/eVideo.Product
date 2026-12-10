# eVideo 模型配置中心 DPAPI 与 Windows ACL 轻量验证计划

2026-12-08（上海）

状态：`SECURITY_VALIDATION_PLAN_PENDING_OWNER_APPROVAL`

本轮只制定计划。未执行任何 DPAPI 或 ACL 验证，未启动 Desktop 应用，未访问真实数据库、
真实设置、真实 DPAPI 凭据、真实 Provider Key 或外部网络，未创建 Windows 用户、修改用户组、
修改系统安全策略、安装、升级、卸载或发布。

## 1. 目标与结论摘要

本计划用于在当前 Windows 11 x64 开发机上，使用当前运行账户、运行时生成的合成凭据和
独立临时目录，验证模型配置中心正式实现所实际提供的 DPAPI 与 Windows ACL 安全边界。
本轮不重新设计 DPAPI 或 ACL，只验证当前实现并记录风险、未验证项和阻断项。

当前源码的预执行判断如下：

- `FACT`：凭据由 Windows DPAPI 当前用户范围保护，不宣称整库加密。
- `FACT`：当前实现没有显式设置 Windows DACL，也没有 ACL 前置检查；
  `mkdirSync` 的 `mode: 0o700` 不能证明 Windows ACL 为当前用户专属。
- `RISK`：主库、WAL、SHM 和迁移备份可能继承宽松权限并包含 DPAPI 密文。
- `RISK`：删除 `keys` 中的密文不等同于保证 SQLite 历史页、WAL、备份或存储介质被物理擦除。
- `GATE`：若实际 DACL 允许普通用户读取，当前实现不得被宣称为“仅当前 Windows 用户可读”的
  安全边界，验证结果不得整体标记为 `PASS`。

## 2. 证据基线与边界

### 2.1 只读源码基线

| 项目 | 当前事实 | 证据 |
| --- | --- | --- |
| DPAPI 入口 | `openModelCredentialProtection()` 加载 `crypt32.dll` 的 `CryptProtectData` / `CryptUnprotectData` | `toonflow/apps/desktop/src/modelCredential.ts` |
| DPAPI 范围 | 只传 `CRYPTPROTECT_UI_FORBIDDEN`（值 `1`），未使用 `LOCAL_MACHINE` | `toonflow/apps/desktop/src/modelCredential.ts` |
| 可选熵 | `pOptionalEntropy` 为 `null` | `toonflow/apps/desktop/src/modelCredential.ts` |
| 密文格式 | DPAPI blob 原始字节经 Base64 编码后作为字符串保存 | `toonflow/apps/desktop/src/modelCredential.ts` |
| 密文位置 | SQLite 单行 `catalog.keys` JSON，索引为 Connection ID | `toonflow/apps/desktop/src/modelCatalogStore.ts` |
| 加密时机 | Bridge 宿主保存 Connection 时，在 SQLite 事务前调用 `protect()` | `toonflow/apps/desktop/src/modelCatalogStore.ts` |
| 解密时机 | 宿主读取 `keys[connectionId]` 后，先 `canOpen()`，再由 `readSecret()` 调用 `unprotect()` | `toonflow/apps/desktop/src/modelCatalogStore.ts` |
| Renderer 暴露 | snapshot 只投影 `stored` / `unavailable`，不返回明文或密文 | `toonflow/apps/desktop/src/modelCatalogStore.ts`、`modelCatalogBridge.ts` |
| 数据目录 | Windows 默认使用安装目录下 `data`，可由 `TOONFLOW_DATA_DIR` 覆盖 | `toonflow/apps/desktop/src/index.ts` |
| 模型目录 | `data/localModelCatalog` | `toonflow/packages/modelCatalog/catalog.ts` |
| SQLite | `modelCatalog.sqlite`，启用 `journal_mode = WAL` | `toonflow/apps/desktop/src/modelCatalogStore.ts` |
| 目录创建 | `mkdirSync(..., { recursive: true, mode: 0o700 })` | `toonflow/apps/desktop/src/modelCatalogStore.ts` |
| 备份目录 | `localModelCatalog/backups`，同样使用 `mkdirSync(..., { mode: 0o700 })` | `toonflow/apps/desktop/src/modelCatalogStore.ts` |
| 备份创建 | v1 迁移前使用 `VACUUM INTO`，随后只读打开并执行 `PRAGMA integrity_check` | `toonflow/packages/modelCatalog/migrationA1.ts` |
| 应用日志 | Windows 将 `console.*` 追加到工作目录 `app.log`，创建模式为 `0o600` | `toonflow/apps/desktop/src/bootstrap.ts` |

源码中没有模型目录专用的 Windows ACL API、`icacls` 调用、`Set-Acl` 调用、ACL 有效性前置检查、
`PRAGMA secure_delete`、显式 checkpoint 清理或旧备份清除流程。

### 2.2 既有合成证据，不替代本轮测试

此前 Desktop 构建、回环启动、Bridge 合成读写、模型配置 UI 合成回归和随机合成字符串
DPAPI 往返已有通过记录。本计划只把它们作为上下文证据；本轮新增验证结果必须单独记录，
不得把既有结果改写成本轮 `PASS`。

对既有合成运行目录的只读 ACL 观察曾显示：

- `localModelCatalog` 与 `modelCatalog.sqlite` 的 `AreAccessRulesProtected` 为 `False`；
- 继承 ACE 包含 `NT AUTHORITY\Authenticated Users Allow Modify`；
- 继承 ACE 包含 `BUILTIN\Users Allow ReadAndExecute`。

这只是一条预执行风险证据，不是本计划执行结果。新验证必须在新的 `<runId>` 下重新观察，
不得把既有目录当作本轮对象。

### 2.3 允许使用的工具

直接源码验证固定使用本地已存在的：

```text
toonflow/.hutch/toolchains/bun/1.4.4/windows-x64/bun.exe
```

执行前必须只读核对版本与 SHA-256，并把结果写入本次 evidence。当前观察值为：

```text
Bun version: 1.4.4
SHA-256: CB1D8E6564E655E49D30CEAD359750A1CBBD12F42651CAA4B62244D7BD93C244
```

不得下载或替换工具链，不得修改 `.hutch/toolchains/bun/1.4.4`。PowerShell、`Get-Acl`、
`icacls`、SQLite API、Windows DPAPI 和 `127.0.0.1` 回环服务可用于检查与合成测试。

### 2.4 明确禁止

- 不读取、复制、推断或解密真实用户的 DPAPI 凭据。
- 不打开真实 `modelCatalog.sqlite`、真实 `settings.json` 或真实应用数据目录。
- 不使用真实 Provider API Key，不调用真实模型 API、真实 Provider 或真实任务。
- 不启动 Desktop 应用；既有 Desktop/UI 结果只作为历史证据。
- 不递归扫描整个项目工作区、其他用户目录或真实应用数据目录。
- 不访问外部网络，不安装、升级、卸载或发布。
- 不创建 Windows 用户，不修改用户组、系统安全策略、整个用户目录或系统目录 ACL。
- 不执行 `git clean`、`git reset`、`git checkout` 或 `git restore`。
- 不清理、覆盖或回退既有未提交、未跟踪文件及 `.hutch/toolchains/bun/1.4.4`。

## 3. 测试环境与隔离

### 3.1 唯一运行目录

每次执行使用新的 `runId`：

```text
runId = YYYYMMDD-HHmmss-<random8>
RunRoot = C:\eVideoSecuritySmoke\<runId>
DataRoot = C:\eVideoSecuritySmoke\<runId>\appData\localModelCatalog
EvidenceRoot = C:\eVideoSecuritySmoke\<runId>\evidence
```

执行前必须：

1. 确认 `C:\eVideoSecuritySmoke\<runId>` 不存在；存在即停止，不得清理或复用。
2. 记录 `RunRoot` 的规范化绝对路径，拒绝重解析点或逃逸到父目录的路径。
3. 记录当前 Windows 构建、进程架构、当前账户 SID、Bun 版本与哈希。
4. 只让生产代码在 `DataRoot` 下创建 `localModelCatalog`、SQLite、WAL、SHM 和备份。
5. 临时脚本、stdout/stderr、Bridge 捕获和截图只能写入 `RunRoot`。
6. 本轮目标为当前账户内验证；不得启动提权进程、切换账户或修改系统安全策略。

### 3.2 合成输入

只在运行时内存中生成一个随机 sentinel：

```text
EVSEC_<至少 32 个随机十六进制字符>
```

规则：

- 不得从真实 Key、真实设置、任务、项目或用户目录派生。
- 不把明文写入命令输出、报告、截图或长期日志。
- 允许临时 SQLite 保存其 DPAPI 密文。
- 报告只记录 sentinel 长度、SHA-256、密文长度、文件和状态，不输出明文或完整密文。
- 本次测试结束后清理 `RunRoot` 前，需确认目标路径仍位于 `C:\eVideoSecuritySmoke\` 且属于本次
  `runId`；不得删除父目录或其他运行目录。

### 3.3 无网络边界

本轮只允许 crypt32、SQLite、文件系统和 `127.0.0.1` 回环服务。不得启动 Desktop，不得访问
真实 Provider。Bridge 直接测试只调用 `read`、`save` 和回环 `discover/test`，不得执行 Kling
真实连接测试或模型任务。

## 4. DPAPI 验证

### 4.1 执行方式

使用生产模块 `openModelCredentialProtection()` 和 `openModelCatalog()`，在 `RunRoot` 下对
运行时生成的 sentinel 执行保护、持久化、重读、替换、清除和损坏恢复。不得用
`syntheticProtection()` 替代真实 DPAPI 结果。

关键检查：

- 保护与解封使用同一当前 Windows 用户上下文。
- `keys` 中的索引仍为 Connection ID。
- snapshot 不返回密钥正文。
- `canOpen()` 失败时，Store 将对应状态投影为 `unavailable`，正常读取入口返回无凭据。
- Bridge 错误只返回固定安全文案或已登记错误码。

### 4.2 DPAPI 测试矩阵

| 编号 | 优先级 | 前置条件 | 操作 | 预期结果 | 失败停止条件 |
| --- | --- | --- | --- | --- | --- |
| DPAPI-01 | P0 | 当前账户、隔离 `RunRoot`、刚生成 sentinel | 调用 `protect()`，随后调用 `canOpen()` 与 `unprotect()` | 解封值与 sentinel 完全一致；密文不等同明文；密文可 Base64 解码为 DPAPI blob | 抛错、值不一致、出现明文回显 |
| DPAPI-02 | P0 | 已有合成密文 | 写入临时 v2 SQLite，关闭 Store 与进程，重新打开并读取 | Connection ID 索引不变；`readSecret()` 返回同一 sentinel；`credentialStatus` 为 `stored` | 索引被改写、无法重读、重新加密后失配 |
| DPAPI-03 | P0 | 临时数据库副本 | 分别写入非法 Base64、截断 blob、随机 blob | `canOpen` 返回 false；对应状态为 `unavailable`；`readSecret` 返回 undefined；Bridge 不发送 Provider 请求 | 应用崩溃、整库被清空、错误响应含明文或完整密文 |
| DPAPI-04 | P0 | 已有合成密钥 A | 保存合成密钥 B 并用相同 revision 后重读 | 当前密文解封为 B；A 不再作为当前凭据使用；失败事务不部分更新 | 正常接口仍返回 A、索引错位、事务部分提交 |
| DPAPI-05 | P0 | Connection 已有合成凭据；已记录清除前的当前 `keys`、状态和只读文件快照 | 执行 `credentialAction: clear`，关闭并重新打开；随后调用正常读取和 Bridge read | 当前 `keys` 不再包含对应 Connection ID；正常读取接口无法取得旧凭据；凭据状态为 `unavailable`；Bridge/UI 不再暴露旧凭据；清除后没有新的有效密文写入 | 当前 `keys` 仍有索引、正常接口仍可读取或解密旧凭据、Bridge/UI 暴露旧凭据、清除后生成新的有效密文、出现明文残留 |
| DPAPI-06 | P1 | 负责人批准一个非管理员 Windows 用户，或不批准 | 获准时在该用户上下文尝试解封合成密文；未获准时只记录决策 | 获准时解封失败且应用安全降级；未获准记 `NOT_VERIFIED` | 自动创建账户、修改组或系统策略 |

#### DPAPI-05 历史残留判定

可扫描本次 `RunRoot` 下的 SQLite 主库、WAL、SHM 和备份，记录是否发现本次 sentinel 或其
对应密文。必须区分：

| 发现 | 判定 |
| --- | --- |
| 明文 sentinel 出现在任何扫描对象 | `FAIL` |
| 当前 `keys` 仍包含已清除 Connection ID | `FAIL` |
| 正常 Store 或 Bridge 接口仍可读取、解封或使用已清除凭据 | `FAIL` |
| 清除后又出现新的有效密文或 `stored` 状态 | `FAIL` |
| 仅发现已删除凭据对应的历史 DPAPI 密文残留 | 信息性 `INFO`，不直接判 `FAIL`；记录文件、字节位置类别、密文长度和哈希 |
| 扫描对象不存在或当前实现无法生成 | `NOT_APPLICABLE` 或 `NOT_VERIFIED`，说明原因 |

历史密文残留只说明物理介质未擦除。不得要求 SQLite 历史页、WAL、备份或存储介质实现物理
安全擦除，也不得为通过该项修改 SQLite 存储架构、引入 `secure_delete`、强制 VACUUM 或
其他销毁机制。清除验收以当前索引、正常接口、Bridge/UI 状态和无新增有效密文为准。

扫描报告不得输出明文凭据或完整密文。需要关联时只使用文件相对路径、区段类别、字节长度
和 SHA-256。

## 5. Windows ACL 验证

### 5.1 执行方式

不允许预先加固 `localModelCatalog` 后冒充正式实现结果。首先让生产代码创建目录、SQLite，
并按实际代码路径触发 WAL/SHM。需要迁移备份时，可先在独立子场景中创建合成 v1 数据库，
再由生产 `openModelCatalog()` 触发备份。

所有 ACL 检查使用 `Get-Acl` 和必要的 `icacls` 只读输出，配合当前 SID 的有效访问判断。
不得修改真实用户目录、系统目录或系统安全策略。

### 5.2 证据记录字段

对目录、主库、WAL、SHM 和备份文件，分别记录：

- 规范化绝对路径和对象类型：目录或文件。
- Owner 主体名与 SID。
- Group 主体名与 SID。
- `AreAccessRulesProtected`。
- 全部 DACL ACE，以及 SDDL。
- 当前进程账户 SID 的有效访问结果。

每个相关 ACE 必须记录：

- `Allow` 或 `Deny`。
- 显式设置或由父对象继承。
- 主体名称、主体类型和 SID。
- 具体权限，例如读取、写入、修改、完全控制、删除、替换、追加、执行。
- 适用范围，例如当前对象、子目录、文件或仅容器。
- 当前运行账户是否具有执行应用所需访问权限。

对 `Everyone`、`Users`、`Authenticated Users`、`INTERACTIVE`、`CONSOLE LOGON`、
`LOCAL` 等主体的可读或可写 ACE 必须显式列为安全风险并纳入验收。不得只记录 ACE 数量或
`icacls` 的一行摘要。

### 5.3 能力分层

以下三种能力必须分别记录和判断，不得混为一谈：

| 能力 | 含义 | 与 DPAPI 的关系 |
| --- | --- | --- |
| 读取 DPAPI 密文 | 文件系统 ACL 允许读取 SQLite、WAL、SHM 或备份 | 仅得到 Base64 blob，不等于得到明文 |
| 在当前 Windows 用户上下文解密 | 同时具备密文访问权并运行在可调用 CurrentUser DPAPI 的用户上下文 | 普通其他用户通常无法解密其他用户的 DPAPI blob，但当前用户的其他进程可能可解密 |
| 直接取得明文凭据 | 文件、日志、环境变量、Bridge、UI、项目或配置中直接出现明文 | 任意发生即为泄露，与 DPAPI 范围无关 |

不得因为 DPAPI 使用 CurrentUser，就忽略文件系统上宽松 ACL、备份复制或同用户进程读取的风险。

### 5.4 ACL 测试矩阵

| 编号 | 优先级 | 前置条件 | 操作 | 预期结果 | 失败停止条件 |
| --- | --- | --- | --- | --- | --- |
| ACL-01 | P0 | 生产代码尚未创建模型目录 | 让 `openModelCatalog()` 创建 `DataRoot`，记录目录实际 ACL 与当前 SID 有效访问 | 记录 Owner、DACL、SDDL、继承保护标志和全部实际 ACE；每个 ACE 记录 Allow/Deny、显式/继承、主体及 SID、具体权限、目录/文件作用范围、当前账户是否符合预期；无 `Everyone`、`Users`、`Authenticated Users`、`INTERACTIVE` 等主体的未授权可读或可写 ACE | 无法记录上述字段；存在宽泛可读或可写 ACE；当前账户无法完成预期读写；需修改系统安全策略才能继续 |
| ACL-02 | P0 | 已创建主 SQLite，Store 保持打开并完成一次写入 | 记录主库、WAL、SHM 的实际 ACL、所有者和当前 SID 有效访问 | 三类对象按同一安全边界记录；当前账户可正常读写；不存在未授权普通用户可读或可写 ACE | Store 无法工作、WAL/SHM 无法观察且原因不明、存在宽泛权限 |
| ACL-03 | P0 | 已创建合成 v1 数据库 | 触发迁移备份，记录 `backups` 目录和备份文件 ACL | 备份目录及文件具有与数据库同等或更严格的 ACL；Backup ACL 不宽于数据库；当前账户可校验完整性 | 备份创建失败但迁移继续、备份权限宽于主库、备份无法独立打开 |
| ACL-04 | P0 | 临时目录和目标文件均可隔离 | 检查当前账户对目录、数据库、WAL、SHM、备份的实际读写和删除权限 | 当前账户具备应用所需权限，且没有通过提权、切换账户或扩权绕过 | 应用需要管理员专用权限、账户切换或系统策略变化才能继续 |
| ACL-05 | P1 | 负责人批准非管理员 Windows 用户，或不批准 | 获准时该用户尝试列出、读取、写入、替换、删除目标；未获准时记录决策 | 获准时全部被拒绝；未获准时记 `NOT_VERIFIED`，不得凭当前账户结果推断通过 | 自动创建账户、修改用户组或系统安全策略 |

ACL-01 的职责是记录实际 ACL 和判断安全验收阻断，不负责修改 ACL 实现。发现宽泛 ACE 时，
应保留证据并停止安全边界整体 `PASS`；是否修复及如何修复由负责人另行决定。

## 6. 异常与失败恢复

| 编号 | 优先级 | 场景 | 操作 | 预期结果 | 失败停止条件 |
| --- | --- | --- | --- | --- | --- |
| FAIL-01 | P0 | 密文损坏 | 对临时数据库副本注入非法 Base64、截断 blob、随机 blob | 只影响对应 Connection 的可用性；正常目录读取不被重写；无明文日志 | 清空数据库、自动删除索引、Bridge 泄露异常原文 |
| FAIL-02 | P0 | SQLite 不可写 | 对本次临时主库或所在目录施加最小范围写拒绝 | 保存明确失败；原 config、keys、revision、writeEpoch 保持原状 | 部分更新、revision 前移、自动放宽 ACL |
| FAIL-03 | P0 | 数据目录权限不足 | 对本次临时 `DataRoot` 施加最小范围拒绝 | 应用明确失败，不通过提权或切换账户继续 | 自动迁移到其他用户目录、修改系统目录 ACL |
| FAIL-04 | P0 | 备份目录权限不足 | 对本次临时 `backups` 目录施加最小范围拒绝，打开合成 v1 库 | 备份未创建或创建失败；迁移不开始；v1 源库逻辑内容保持不变 | 备份失败后仍迁移、源库被覆盖 |
| FAIL-05 | P0 | 凭据解密失败 | 使用错误或损坏合成密文 | `canOpen=false`、状态 `unavailable`、正常读取无凭据、Bridge 安全失败 | 返回旧凭据、异常文本含密文、整体目录被重置 |
| RESTART-01 | P0 | 应用状态恢复 | 关闭并重新打开 Store；比较重开前后凭据、revision 和状态 | 有效凭据仍为 `stored`；损坏凭据为 `unavailable`；已清除凭据不可读取；revision 不因重启异常增加 | 重启后凭据复活、重新加密、索引漂移 |
| RESTORE-02 | P0 | 验证失败不覆盖有效数据 | 比较失败前后的逻辑行、revision、writeEpoch、keys 和只读文件哈希 | 逻辑内容保持一致；失败 Journal/WAL 行为可解释；不创建替代有效数据 | 失败后有效数据被覆盖、部分迁移、旧值被新值替换 |

故障注入只允许作用于本次 `RunRoot` 下的临时副本。不得填满系统盘、修改整个用户目录 ACL、
关闭安全机制或修改系统级权限。

## 7. Bridge、UI 与泄露检查

### 7.1 允许来源

Bridge 可直接调用生产 `registerModelCatalog()`，向回调捕获实际返回脚本，不启动 Desktop。
只允许调用 `read`、`save`、取消和回环 `discover/test`。Kling 动作只在不触发外连的前置失败
分支验证；不得点击或调用真实连接测试。

UI 状态以既有 Desktop 合成结果为准；本轮不启动 Desktop。如果既有结果缺少本次三条修订所
需的具体状态或截图，则该项记 `NOT_VERIFIED`，不得为了补齐 UI 证据启动应用。

### 7.2 LEAK-01 限定扫描范围

LEAK-01 只允许扫描以下对象：

1. 本次 `C:\eVideoSecuritySmoke\<runId>` 下的临时数据目录。
2. 本次 `<runId>\evidence` 目录。
3. 本次测试实际产生的 stdout、stderr、`app.log` 或其他日志。
4. 本次测试实际捕获的 Bridge 返回内容。
5. 本次测试实际获得的 UI 状态或截图。

严禁递归扫描：

- 当前项目工作区、`docs`、`toonflow` 源码树或其他既有运行目录；
- 当前或任何其他用户目录；
- 真实应用数据目录、真实 `settings.json`、真实 SQLite、真实 DPAPI 数据；
- 其他 `<runId>` 或既有合成运行目录。

扫描对象只包含本次运行时内存生成的合成 sentinel 和其对应合成密文。报告不得输出明文
凭据或完整密文，只允许记录 sentinel 长度、SHA-256、密文长度、命中文件相对路径和命中类别。

### 7.3 Bridge、UI 与 LEAK 测试矩阵

| 编号 | 优先级 | 前置条件 | 操作 | 预期结果 | 失败停止条件 |
| --- | --- | --- | --- | --- | --- |
| BRIDGE-01 | P0 | 合成 Store 已完成保存 | 用生产 Bridge 执行 read，并捕获返回脚本 | 返回 revision、非敏感 config 和状态；不含明文或完整密文 | Bridge 返回 `keys`、明文、密文、路径或原始异常 |
| BRIDGE-02 | P0 | 损坏或已清除的合成凭据 | 执行 Bridge 的读取或安全前置失败路径 | 返回固定安全错误或 `unavailable` 状态；不发 Provider 请求、不返回旧密钥 | 返回旧凭据、真实异常、外部请求 |
| UI-01 | P1 | 既有合成 UI 证据可用且无需启动 Desktop | 检查密码草稿清理、状态展示和错误展示 | UI 只显示状态；关闭或保存后不保留明文；错误不含敏感值 | 需要启动 Desktop 才能补证；存在明文或完整密文展示 |
| LEAK-01 | P0 | 本次 `RunRoot` 已建立，sentinel 仅在内存生成 | 只扫描第 7.2 节列出的本次对象，查找 sentinel 和对应合成密文 | 无明文命中；完整密文只允许出现在本次临时数据库及其未被正常接口暴露的文件中；Bridge、UI、日志和 evidence 不泄露 | 出现明文；Bridge/UI/日志/evidence 出现完整密文；扫描越界到项目、其他用户或真实数据 |

## 8. 状态判定与停止条件

每项最终状态只允许：

- `PASS`：本次执行有完整证据，满足该行全部预期。
- `FAIL`：本次执行确认不满足安全验收要求。
- `NOT_VERIFIED`：因缺少批准用户、既有证据不足或环境限制，无法证明；不得推测为通过。
- `NOT_APPLICABLE`：当前实现或前置条件客观不适用，并记录原因。

既有 Desktop/Bridge/UI 结果如需引用，必须标注“既有证据”，不得作为本轮新执行的 `PASS`。

以下任一项发生，立即停止后续测试并保留本次临时证据：

1. 误触真实数据库、真实设置、真实 DPAPI 凭据、真实 Provider Key 或外部网络。
2. 当前 `keys` 或正常接口仍可读取已清除凭据。
3. 本次扫描发现明文 sentinel。
4. Bridge、UI、日志或 evidence 暴露完整密文。
5. ACL 记录显示未授权普通用户具有可读或可写权限。
6. 出现需要修改系统安全策略、创建用户、修改用户组或提升权限才能继续的路径。
7. 失败注入导致有效数据被覆盖、部分迁移或无法解释的 revision/writeEpoch 变化。
8. 工作区既有未提交、未跟踪文件被覆盖、清理或删除。

失败结果不得通过重跑覆盖。需要重试时使用新的 `<runId>`，并在新 evidence 中说明与旧运行的
关系；旧证据保留到负责人审阅完成。

## 9. 负责人决策点

### 9.1 当前是否可使用第二 Windows 用户

轻量执行默认只使用当前 Windows 账户：

- 当前账户足以验证 DPAPI 往返、持久化重读、损坏密文、替换、清除、Bridge 和 ACL 实际记录。
- 当前账户不足以直接证明“另一个用户无法读取”和“另一个用户无法解密”的负向结果。
- 若 DACL 已显示普通用户组具有读取或写入权限，可直接判定风险存在，不必等待第二用户。
- 若需要实际对象访问实证，应由负责人指定一个现有非管理员账户并批准最小启动方式；不得
  自动创建账户、修改组或系统策略。

未获批准时，DPAPI-06 和 ACL-05 保持 `NOT_VERIFIED`，并作为负责人复核项，不得把整体安全
边界写成已完全通过。

### 9.2 是否接受当前 ACL 风险

当前实现没有显式设置或验证 Windows DACL。若 ACL-01 或 ACL-03 失败，计划应记录为安全验收
阻断项。本轮不得修改实现。负责人需要另行决定是否接受风险、安排修复，或把本次验证结论
限定为“当前开发机、当前账户、未证明跨用户隔离”。

### 9.3 对 `unavailable` 投影的确认

DPAPI-05 以“正常接口无法读取、Bridge/UI 不再暴露、对外状态为 `unavailable`”为验收口径。
若当前实现通过“省略状态字段”表达未设置或不可用，必须在本次 evidence 中记录实际投影，
并由负责人确认该投影是否满足本项要求；不得在没有证据时改写成 `unavailable`。

## 10. 预计复杂度

| 范围 | 复杂度 | 说明 |
| --- | --- | --- |
| 当前账户 DPAPI 往返、持久化、损坏、替换、清除 | 低至中 | 使用锁定 Bun 和临时 SQLite，无需桌面启动 |
| 主库、WAL、SHM、备份 ACL 记录 | 低 | PowerShell 只读检查为主 |
| 最小故障注入与恢复比较 | 中 | 需谨慎设置临时对象 ACL，且避免系统级修改 |
| Bridge 捕获与 LEAK-01 限定扫描 | 中 | 需要受限回调输出和严格的路径白名单 |
| 第二用户 DPAPI/ACL 负向验证 | 中高 | 依赖负责人批准的账户和启动方式，不属于默认轻量范围 |

## 11. 最终报告要求

执行获批后，报告至少说明：

- DPAPI 的实际作用域、调用路径、密文格式、索引关系和应用运行账户。
- ACL 的实际 Owner、DACL、SDDL、继承状态、ACE 细节和当前账户有效访问。
- 每项测试的编号、状态、证据路径、退出码和非敏感摘要。
- 明文残留、历史密文残留和正常接口可读性分别按 DPAPI-05 口径记录。
- 是否使用第二 Windows 用户；若没有，说明哪些负向结论为 `NOT_VERIFIED`。
- 所有未验证项、失败停止点、当前安全风险和是否构成阻断。
- 是否执行过 Desktop、真实数据、真实 Provider、外部网络、安装或系统安全策略变更。
- Git 工作区是否仍只包含预期文档变化及执行前已有改动。

## 12. 当前停止点

本文件只是待审批计划。

当前不执行以下任何动作：

- 不执行 DPAPI 保护或解封。
- 不创建 SQLite 文件、WAL、SHM 或备份。
- 不读取或修改 ACL。
- 不启动 Desktop。
- 不创建 Windows 用户或修改用户组、系统安全策略。
- 不访问真实数据库、真实设置、真实 Key 或外部网络。
- 不执行真实模型测试、任务、上传或计费。
- 不安装、升级、卸载或发布。

等待负责人审阅并批准后，才能按本计划启动任何验证。
