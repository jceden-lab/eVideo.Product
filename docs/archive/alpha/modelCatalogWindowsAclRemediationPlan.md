# eVideo 模型配置中心 Windows 数据目录与 ACL 最小安全修复实施方案

2026-12-08（上海）

状态：`WINDOWS_ACL_REMEDIATION_PLAN_PENDING_OWNER_APPROVAL`

本文件只制定修复方案。未修改任何应用源码、测试代码、依赖、lockfile、安装程序或系统 ACL，
未访问真实模型数据库、真实设置、真实 DPAPI 凭据或真实 Provider Key，未启动 Desktop，
未执行安装、升级、卸载或发布。

## 1. 结论摘要

推荐的最小 P0 修复为：

1. 仅将模型配置中心的数据根迁移到
   `%LOCALAPPDATA%\eVideo\data\localModelCatalog`，不顺手迁移其他无关应用数据。
2. 新增一次性 Windows ACL 辅助程序，在 SQLite 打开前创建、修复并验证受保护 DACL。
3. 保护 `eVideo`、`data`、`localModelCatalog`、`backups` 以及主库、WAL、SHM、备份文件和
   migration staging 目录。
4. Store 在打开 SQLite 前完成安全门禁；任一门禁失败即关闭模型配置中心，不影响 eVideo
   其他无关功能。
5. 旧目录迁移只允许在当前用户身份明确时执行；只复制不透明 DPAPI 密文，不以 SYSTEM 或
   安装器身份解密、重写或重新加密，失败时保留旧目录。
6. 普通非管理员用户实际运行验证是 P0 完成门禁。当前管理员令牌下的验证结果不能替代。

当前安全验证结果为 `FAIL`。阻断项是模型目录、主库、WAL、SHM 和备份继承了
`Authenticated Users: Modify` 与 `Users: FullControl`，以及清除凭据后的状态投影与已批准
验收口径不一致。本方案重点解决前一阻断；DPAPI-05 状态语义作为单独决策项处理。

## 2. 基线与现有证据

### 2.1 Git 基线

- 分支：`codex/eVideo-V0.1.0.0`
- HEAD：`8ccaf94c92a19f1fd054f65074c3a1caedc9f9fc`
- 本方案编写前工作区状态条目：35
- 工作区包含既有未提交修改和未跟踪文件，本方案不覆盖、不清理、不回退
- 本轮只新增本文件

### 2.2 最近安全验证

证据文档：

- `docs/modelCatalogSecurityValidationReport.md`
- `docs/modelCatalogSecurityValidationPlan.md`

已验证事实：

- DPAPI-01 至 DPAPI-04：`PASS`
- DPAPI-05：`FAIL`，清除后状态字段缺失而不是显式 `unavailable`
- DPAPI-06：`NOT_VERIFIED`，未批准第二用户
- ACL-01、ACL-02、ACL-03：`FAIL`
- ACL-04：`PASS`，但使用宿主提供的管理员令牌
- ACL-05：`NOT_VERIFIED`
- BRIDGE-01、BRIDGE-02、LEAK-01：`PASS`
- 由于 ACL 命中停止条件，FAIL-02、FAIL-03、FAIL-04 未继续执行

本次 ACL 证据中的目录和文件 SDDL 均带 `AI`，表示自动继承。继承 ACE 包括：

- `NT AUTHORITY\Authenticated Users`：Allow、Inherited、Modify、Synchronize
- `BUILTIN\Users`：Allow、Inherited、FullControl
- `NT AUTHORITY\SYSTEM`：Allow、Inherited、FullControl
- `BUILTIN\Administrators`：Allow、Inherited、FullControl

`localModelCatalog` 的 `AreAccessRulesProtected` 为 `False`。在 Store 打开期间，主库、
WAL 和 SHM 都继承同一组宽松 ACE；迁移备份目录和备份文件也一样。

### 2.3 A2 既有证据

目录：

```text
out/modelCatalogA2/20261208-a2-0-163958-a4ed22e1/
```

可用事实：

- `TOONFLOW_DATA_DIR` 静态控制 eVideo settings 和 `localModelCatalog`。
- `TOONFLOW_DATA_DIR` 不控制 Electrobun/WebView2 Profile。
- A2 简化隔离方案被判定为 `BLOCKED_SIMPLIFIED_SCHEME_CANNOT_PROVE_DATA_AND_NETWORK_ISOLATION`。
- A2-0 的离线 VM 未获得 Windows 安装介质，A2-1 未批准、未启动。
- A2 不能替代本方案要求的普通非管理员用户 ACL 验证。

## 3. 当前源码事实

### 3.1 数据目录与启动顺序

证据：`toonflow/apps/desktop/src/index.ts`

- 第 `89` 行从 `PATHS.RESOURCES_FOLDER` 反推程序安装目录。
- 第 `90-91` 行在 Windows 默认使用 `installDirectory/data`，只有在
  `TOONFLOW_DATA_DIR` 存在时才覆盖。
- NSIS 安装目录为 `%LOCALAPPDATA%\local.evideo.desktop\stable`，应用内容位于
  `$INSTDIR\app`，因此 `PATHS.RESOURCES_FOLDER` 为 `$INSTDIR\app\Resources`，
  当前 Windows 默认模型目录实际位于
  `%LOCALAPPDATA%\local.evideo.desktop\stable\data\localModelCatalog`。
- 第 `93` 行在启动期间读取该目录下的 `settings.json`。
- 第 `146` 行把同一 `dataDirectory` 传给 `createApp()`。
- 第 `259` 行在创建主窗口后注册模型目录 Bridge。
- Bridge 的 Store 为惰性初始化，首次 read/save/test 时才创建。

Electrobun 的 `Utils.paths.appData` 在 Windows 使用 `LOCALAPPDATA`，可作为稳定用户数据根
来源，不依赖固定用户名。

### 3.2 模型目录与 SQLite

证据：`toonflow/apps/desktop/src/modelCatalogStore.ts`

- 第 `27-35` 行创建 `backups` 目录。
- 第 `43` 行直接 `mkdirSync(directory, { recursive: true, mode: 0o700 })`。
- 第 `47` 行在 `mode: 0o700` 后直接 `new Database(...)`。
- 第 `51` 行设置 `PRAGMA journal_mode = WAL`。
- 第 `56-59` 行在 v1 迁移前调用 `VACUUM INTO` 备份。
- 第 `67-75` 行读取 snapshot，并调用 DPAPI `canOpen()` 投影凭据状态。
- 第 `83-88` 行在保存 replacement 凭据前调用 DPAPI `protect()`。
- 第 `108-117` 行通过 `canOpen()` 和 `unprotect()` 取得明文。

当前没有 Windows ACL 创建、修复、预检或验证。`mode: 0o700` 不能替代 Windows DACL。

### 3.3 DPAPI 与 Bridge

证据：

- `toonflow/apps/desktop/src/modelCredential.ts`
- `toonflow/apps/desktop/src/modelCatalogBridge.ts`

事实：

- DPAPI 使用 `CryptProtectData` / `CryptUnprotectData`。
- `dwFlags = 1`，即 `CRYPTPROTECT_UI_FORBIDDEN`，未使用 `LOCAL_MACHINE`。
- `pOptionalEntropy = null`。
- 密文以 Base64 字符串保存在 `catalog.keys[connectionId]`。
- Bridge 当前在 `localStore()` 中先创建 DPAPI wrapper，再打开 Store。
- Bridge 只向 Renderer 投影 `stored | unavailable`，不返回 keys 明文或密文。
- Bridge 对未知异常有固定兜底文案，但安全门禁仍应提供独立、稳定的错误码。
- 清除凭据后 snapshot 省略该 Connection 的 `credentialStatus`，而不是显式 `unavailable`。

### 3.4 安装、升级与卸载

证据：

- `toonflow/apps/desktop/installer/installer.nsi`
- `toonflow/apps/desktop/native/updateHelper.cs`

事实：

- NSIS 使用 `RequestExecutionLevel user`。
- 安装目录固定为 `%LOCALAPPDATA%\local.evideo.desktop\stable`。
- 安装内容在 `$INSTDIR\app`，运行时数据当前位于 `$INSTDIR\data`。
- NSIS 卸载体在第 `390` 行无条件执行 `RMDir /r "$INSTDIR\app"`。
- “删除用户数据”只在第 `406` 行额外删除 `$INSTDIR\data` 和 WebView2 状态。
- 因此当前 `$INSTDIR\data\localModelCatalog` 在未勾选“删除用户数据”时会被保留；
  勾选时则与其他 `$INSTDIR\data` 内容一起删除。
- 原生更新助手只整体移动 `$INSTDIR\app` 到 `appPrevious-*`，再把新版 stage 移动到
  `app`；当前 `$INSTDIR\data` 不在该 app 目录移动范围内。
- 当前主要结构风险是模型数据库仍与安装根绑定：卸载勾选删除数据、安装记录异常或安装根
  重定向会同时影响模型库；新的独立 `%LOCALAPPDATA%\eVideo\data` 可消除这层耦合。

### 3.5 Windows 构建能力

证据：

- `toonflow/apps/desktop/scripts/build.ts`
- `toonflow/apps/desktop/scripts/packageWindows.ts`
- `toonflow/electrobun.config.ts`

事实：

- 构建固定使用 Windows 自带 `csc.exe` 编译现有 C# 助手。
- 当前已构建并打包 `startupLauncher.exe`、`saveFileDialog.exe`、`updateHelper.exe`、
  `runtimeDownloader.exe`。
- helper 会被签名、打入 Electrobun 产物、从更新归档中校验版本和签名。
- .NET Framework 4.8 的当前运行环境提供
  `System.Security.AccessControl.DirectorySecurity` 和
  `Directory.CreateDirectory(string, DirectorySecurity)` API。
- API 可用性已通过只读反射检查。
- 该 overload 对已存在目录是否重写 DACL、递归创建多个中间目录时安全描述符如何应用，
  当前未通过源码或运行态验证，标记 `NOT_VERIFIED`。P0 不依赖其递归创建语义。

## 4. 风险与影响

| 编号 | 风险 | 等级 | P0 处理 |
| --- | --- | --- | --- |
| R1 | 普通用户组可读取 SQLite、WAL、SHM 和备份 | 高 | ACL 模块和 Store 门禁 |
| R2 | 普通用户组可修改、替换或删除数据库文件 | 高 | 受保护 DACL，移除父目录宽泛 ACE |
| R3 | CurrentUser DPAPI 被误当作 ACL 替代 | 高 | ACL 和 DPAPI 分别验证 |
| R4 | 新建目录先继承宽泛权限，随后才收紧 | 高 | 使用安全描述符原子创建并回读验证 |
| R5 | SQLite 后续创建 WAL/SHM 时继承不安全权限 | 高 | 先保护父目录，再在首次写入后验证 |
| R6 | 模型数据目录仍与安装根和卸载删除选项绑定 | 高 | 把模型数据根移出安装目录，并更新卸载体 |
| R7 | 迁移时以 SYSTEM 或安装器账户处理 DPAPI | 高 | 只允许当前用户上下文复制不透明密文 |
| R8 | 同时存在新旧目录时自动合并或覆盖 | 高 | 双目录冲突失败关闭，人工决定 |
| R9 | ACL 修复失败但应用继续打开数据库 | 高 | 任一安全错误停止模型配置中心 |
| R10 | 错误响应或日志泄露路径、密文、SID | 中 | 固定错误码和脱敏诊断 |
| R11 | 路径检查与 SQLite 打开之间发生替换 | 中 | P0 降低，P2 完整处理 |
| R12 | 同 Windows 用户的其他进程仍可解封 DPAPI | 中 | 明确威胁边界，不由 ACL 解决 |

## 5. 目标数据目录

### 5.1 P0 路径

Windows 默认模型配置数据根：

```text
%LOCALAPPDATA%\eVideo\data
```

默认模型目录：

```text
%LOCALAPPDATA%\eVideo\data\localModelCatalog
```

主库和备份：

```text
%LOCALAPPDATA%\eVideo\data\localModelCatalog\modelCatalog.sqlite
%LOCALAPPDATA%\eVideo\data\localModelCatalog\modelCatalog.sqlite-wal
%LOCALAPPDATA%\eVideo\data\localModelCatalog\modelCatalog.sqlite-shm
%LOCALAPPDATA%\eVideo\data\localModelCatalog\backups\
```

本阶段只为模型配置中心增加独立数据根，不把 settings、tools、nodes、projects 等其他
历史 `dataDirectory` 一并迁移。这样可避免在安全修复中引入无关的大规模数据搬迁。

### 5.2 `TOONFLOW_DATA_DIR`

P0 保留现有覆盖能力：

- 未设置时，Windows 模型数据根为 `%LOCALAPPDATA%\eVideo\data`。
- 已设置时，模型目录继续使用 `<TOONFLOW_DATA_DIR>\localModelCatalog`。
- 覆盖路径必须是绝对路径，并接受同一 ACL 门禁。
- 测试可以通过覆盖路径使用独立合成目录，但不能绕过 ACL 校验。
- 如果覆盖路径无法建立受保护 DACL，模型配置中心失败关闭，不回退到旧默认目录。
- `TOONFLOW_DATA_DIR` 对 settings、tools、nodes、ext、skills 等其他应用数据的原有路径语义
  保持不变；本修复只新增模型目录专用的安全门禁，不改动这些数据的根路径。

自定义路径的 ACL 修改边界：

- 只允许修改 `<TOONFLOW_DATA_DIR>\localModelCatalog` 及其 `backups` 和 migration staging。
- 不自动修改 `TOONFLOW_DATA_DIR` 本身；不修改其父目录、兄弟目录或任意上层目录 ACL。
- 不递归修改非 eVideo 专用目录，不接管用户已有共享目录。
- 如果 `<TOONFLOW_DATA_DIR>` 已存在，只读检查它是否为本地路径、非 reparse point，并判断
  未授权用户是否具有删除/重命名 `localModelCatalog` 等会破坏完整性的父目录权限。
- 父目录权限不得只依赖当前进程的 `AccessCheck`。必须读取父目录 DACL，并按 ACE 的
  Allow/Deny、继承标志、主体和映射后的目录权限，检查是否存在未授权主体可获得
  `FILE_DELETE_CHILD`、`FILE_ADD_FILE`、`FILE_ADD_SUBDIRECTORY`、`WRITE_DAC`、
  `WRITE_OWNER`、`GENERIC_WRITE` 或 `GENERIC_ALL` 等可删除、替换或接管叶目录的能力。
- 检查范围至少覆盖自定义路径的父目录，并沿祖先链检查是否可由未授权主体删除或替换该
  父目录；任一祖先无法读取、ACL 主体无法解析或存在上述危险 Allow 时拒绝。
- Deny ACE 不得被当作唯一保障。无法可靠证明父目录不会被未授权主体用于删除或替换
  `localModelCatalog` 时，返回 `CATALOG_CUSTOM_PARENT_UNSAFE`。
- `localModelCatalog` 必须是新建目录，或内容只包含 eVideo 已知的 catalog、sidecar、
  `backups` 和受控 staging 项；出现无关文件、目录或 reparse point 时拒绝使用。
- Owner 不是当前用户、当前账户缺少必要的 `WRITE_DAC`，或无法证明该叶目录为 eVideo 专用时，
  返回 `CATALOG_DIRECTORY_NOT_DEDICATED`，不做自动修复。
- 如果自定义父目录的现有权限允许未授权主体删除或替换安全叶目录，则因不能修改父目录而拒绝
  该路径，而不是削弱安全检查。

### 5.3 首次启动选择

未设置 `TOONFLOW_DATA_DIR` 时：

1. 新目录存在、旧目录不存在：使用新目录。
2. 新目录不存在、旧目录存在：进入旧目录迁移流程。
3. 新旧目录都存在：停止并报告 `CATALOG_LOCATION_CONFLICT`，不得自动选择、合并或覆盖。
4. 两者都不存在：创建新目录，并先建立安全 ACL。

旧目录按当前安装布局解析为：

```text
%LOCALAPPDATA%\local.evideo.desktop\stable\data\localModelCatalog
```

若路径无法可靠解析，或旧目录 owner 不属于当前用户/受信任主体，模型配置中心停止，
不得进入自动迁移。

## 6. Windows ACL 技术选型

### 6.1 最终推荐：一次性 C# ACL 辅助程序

新增：

```text
toonflow/apps/desktop/native/modelCatalogAcl.cs
→ build/desktop/protocol/modelCatalogAcl.exe
→ Resources/app/modelCatalogAcl.exe
```

理由：

- 项目已有 .NET Framework 4.8 C# helper 构建、签名、打包和版本校验链路。
- `System.Security.AccessControl` 可直接表达 owner、DACL、继承和 ACE，不需要第三方包。
- 可用 `DirectorySecurity`/`FileSecurity` 构造、修复和回读 DACL，并用受控 P/Invoke 完成
  安全目录创建与 `AccessCheck`。
- 一次性进程不引入常驻服务，不扩大运行时组件生命周期。
- 相比 Bun FFI，更少手工内存布局和 Win32 结构体维护。

目录创建最终使用 Win32 `CreateDirectoryW` 加显式 `SECURITY_ATTRIBUTES`，不依赖
`Directory.CreateDirectory(string, DirectorySecurity)` 的递归行为。原因见第 7.2 节。

不选择运行时 `icacls` 或 PowerShell：

- 不可作为稳定安全门禁。
- 受本地化文本、引号和子进程退出语义影响。
- 难以精确验证 owner、继承来源、ACL 类型和有效访问。

不选择 Bun FFI 作为 P0：

- 当前 FFI 已用于 DPAPI，但 ACL 需要 token、security descriptor、ACE 遍历、
  `AccessCheck` 和多路径递归修复，FFI 代码量与测试面显著更大。
- 任何结构体/对齐/句柄错误都可能形成虚假安全通过。
- Bun 1.4.4 的 FFI 行为可继续保留在 DPAPI 模块，ACL 不复用。

### 6.2 辅助程序接口

建议主进程通过 stdin 传入严格 JSON，stdout 返回非敏感 JSON：

```json
{
  "action": "ensure",
  "userDataRoot": "...",
  "catalogDirectory": "...",
  "backupDirectory": "...",
  "repairExisting": true
}
```

返回字段只包括：

- `ok`
- 稳定错误码
- 当前用户 SID
- Owner SID
- DACL protected 布尔值
- 允许 ACE 数量和分类
- `AccessCheck` 结果掩码
- 非敏感诊断摘要

不得返回明文凭据、DPAPI 密文、文件内容或 SQLite rows。Renderer 不得接触 helper 输出。

### 6.3 进程调用约束

- 只从打包资源目录按绝对路径启动，不使用 `PATH`。
- `UseShellExecute=false`、无窗口、固定超时。
- stdin 使用 UTF-8 JSON，输出大小设上限。
- helper 退出码 0 只表示协议执行完成，最终结果必须检查 `ok`。
- helper 不在命令行参数中传数据库路径、SID 或凭据。
- helper 的失败细节只进入宿主内部脱敏诊断；Bridge 返回固定错误码和文案。

## 7. 受保护 DACL 设计

### 7.1 主体

推荐允许主体：

| 主体 | SID | 权限 | 目的 |
| --- | --- | --- | --- |
| 当前 Windows 用户 | 动态 Token User SID | FullControl | 普通用户运行 |
| `NT AUTHORITY\SYSTEM` | `S-1-5-18` | FullControl | 系统备份和维护 |
| `BUILTIN\Administrators` | `S-1-5-32-544` | FullControl | 受信任恢复和管理 |

`Administrators` 是受信任特权主体，不属于普通用户隔离对象。管理员可以通过取得所有权
绕过 DACL，因此是否显示为允许主体不改变其系统级能力。若负责人要求更严格，可删除
Administrators ACE，但会增加恢复与支持成本。

禁止允许：

- `Everyone` (`S-1-1-0`)
- `BUILTIN\Users` (`S-1-5-32-545`)
- `NT AUTHORITY\Authenticated Users` (`S-1-5-11`)
- `NT AUTHORITY\INTERACTIVE` (`S-1-5-4`)
- `NT AUTHORITY\LOCAL` (`S-1-2-0`)
- `NT AUTHORITY\CONSOLE LOGON` (`S-1-2-1`)

不使用宽泛主体 Deny ACE。标准做法是受保护 DACL 加明确允许主体，不依赖 Deny 顺序。

### 7.2 目录 ACL

逻辑 SDDL：

```text
O:<current-user-SID>G:SY
D:P
(A;OICI;FA;;;<current-user-SID>)
(A;OICI;FA;;;SY)
(A;OICI;FA;;;BA)
```

解释：

- `O:` owner 为当前用户。
- `D:P` 表示 DACL protected，不继承父目录。
- `OICI` 表示目录和文件子对象继承。
- `FA` 为 FullControl。
- 不包含 `AI` 父目录自动继承 ACE。

默认 eVideo 专用路径至少保护以下目录链：

- `%LOCALAPPDATA%\eVideo`
- `%LOCALAPPDATA%\eVideo\data`
- `%LOCALAPPDATA%\eVideo\data\localModelCatalog`
- `%LOCALAPPDATA%\eVideo\data\localModelCatalog\backups`

保护 `data` 父目录是为了阻止其他用户通过父目录的删除子项权限删除或替换
`localModelCatalog`。

已存在的默认父目录专用性检查：

- 对 `%LOCALAPPDATA%\eVideo` 和 `%LOCALAPPDATA%\eVideo\data` 先检查规范化路径、reparse
  point、owner 和 DACL。
- `eVideo` 必须位于当前用户 `LOCALAPPDATA` 的预期直属位置；owner 必须是当前用户，或当前
  账户能够在不提权的前提下安全修复的受信任 legacy owner。
- `eVideo` 的既有内容只能是预期的 `data`；`data` 的既有内容只能是预期的
  `localModelCatalog`。发现其他应用数据、未知文件、未知目录或 reparse point 时，
  不得自动递归修改父目录或子项 ACL。
- `localModelCatalog` 内只允许已知的 catalog、sidecar、`backups` 和受控 staging 项。
- 只有上述目录层级、owner、内容和路径身份均能证明属于 eVideo 专用范围时，才允许自动
  修复默认父目录 ACL。
- 无法证明专用性时返回 `CATALOG_DEFAULT_PARENT_NOT_DEDICATED`，不修改任何 ACL 并停止。
- 父目录修复只覆盖已知目录和已知子项；不得递归修改未知内容或其他应用数据。

自定义 `TOONFLOW_DATA_DIR` 路径只允许保护：

- `<TOONFLOW_DATA_DIR>\localModelCatalog`
- `<TOONFLOW_DATA_DIR>\localModelCatalog\backups`
- 上述叶目录内的受控 staging 和文件

不得为自定义路径修改 `TOONFLOW_DATA_DIR` 自身或其任何父目录 ACL。

自定义路径父目录权限判定独立于当前进程 `AccessCheck`：

- 读取父目录及祖先链的安全描述符，解析所有相关 Allow/Deny ACE、继承和传播标志。
- 使用文件系统/目录映射后的具体权限检查可删除、创建子项、替换、修改 DACL 或修改 owner
  的能力。
- 当前用户、SYSTEM、Administrators 之外的主体获得上述危险权限时，拒绝 override。
- 无法读取安全描述符、无法解析 SID、存在未知主体或无法证明祖先链安全时，拒绝 override。
- 不允许通过添加 Deny ACE、修改父目录 ACL 或要求提权来使路径变得可用。

### 7.3 安全目录创建

`Directory.CreateDirectory(string, DirectorySecurity)` 的现状：

- 当前 .NET Framework 暴露该 overload。
- 对不存在目录，它在接口上允许同时传入 `DirectorySecurity`。
- 对已存在目录是否忽略 `directorySecurity`、是否重写 DACL，当前未验证。
- 对包含多个缺失中间目录的路径，是否只对最后一级、全部新建级别或仅部分级别应用安全
  descriptor，当前未验证。

因此 P0 不依赖该 overload 的递归创建行为，也不假设它能修复已存在目录。

最终创建方式：

1. helper 根据第 7.2 节 SDDL 构造 security descriptor。
2. 默认 eVideo 专用链路逐级检查并逐级创建，每一步只允许一个缺失叶级目录。
3. 每个缺失目录调用 Win32 `CreateDirectoryW`，传入已填入 `nLength`、
   `lpSecurityDescriptor` 且 `bInheritHandle=false` 的 `SECURITY_ATTRIBUTES`。
4. security descriptor 在创建调用期间保持 pinned；创建后 `LocalFree`。
5. 若返回 `ERROR_ALREADY_EXISTS`，不得把它视为“已安全创建”；转入已存在目录的只读验证。
6. 自定义 override 路径不得逐级创建父目录；父目录必须已经存在且通过只读父权限检查。
7. 已存在目录使用 `GetNamedSecurityInfoW` 读取当前 owner/DACL。只有位于允许自动修复的
   eVideo 专用范围时，才用 `SetNamedSecurityInfoW` 或对应安全对象 API 重写 canonical ACL。
8. 创建或修复后立即重新读取 security descriptor，执行 owner、protected DACL、ACE 白名单、
   `AccessCheck` 和实际打开验证。

不得采用以下降级：

- 先普通 `mkdir`，再“尽快”补 ACL。
- 假定 `Directory.CreateDirectory(path, security)` 会安全处理所有中间目录。
- 假定对已存在目录传 `DirectorySecurity` 会自动修复权限。
- 在安全 descriptor 创建失败后继续打开 SQLite。

Win32 `CreateDirectoryW` 接受创建时 security descriptor 是平台 API 契约；helper 在本项目
中的逐级创建、错误处理和回读实现仍标记 `NOT_VERIFIED`，必须由 P0 测试证明。

### 7.4 文件 ACL

新建主库、WAL、SHM、备份和 staging 文件应从已保护的父目录继承允许 ACE。

P0 验证规则：

- Owner 必须为当前用户。
- 所有 Allow ACE 的主体必须在允许列表中。
- 不允许未知主体、宽泛主体或无 SID 解析的 ACE。
- 不允许 Deny ACE 破坏 canonical scope。
- 目录必须具有 `OI|CI` 继承。
- 文件可具有继承或显式允许 ACE，但主体和权限必须符合白名单。
- 文件不得是目录、符号链接、junction 或其他 reparse point。

若现有文件 ACL 不合格，先由 helper 以 canonical ACL 修复，再重新读取验证。修复失败时
不得继续打开数据库。

### 7.5 有效访问检查与令牌

不得把进程主令牌直接传给 `AccessCheck` 作为最终方案。`AccessCheck` 的客户端令牌应当是
具有正确用户、组和特权的 impersonation token。P0 执行以下顺序：

1. 用 `OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY | TOKEN_DUPLICATE, ...)` 获取
   当前进程主令牌。
2. 用 `GetTokenInformation(TokenUser)` 读取进程 token 用户 SID。
3. 用 `OpenThreadToken(GetCurrentThread(), TOKEN_QUERY, true, ...)` 检查线程模拟。
   如果存在线程令牌，读取其 `TokenUser`/`TokenImpersonationLevel`。P0 不允许 ACL 验证在
   线程模拟下进行；即使模拟身份与进程用户相同，也返回
   `CATALOG_SECURITY_IDENTITY_AMBIGUOUS`，因为组和特权集合可能不同。
4. 用 `DuplicateTokenEx` 从进程 token 创建 impersonation token：

```text
DesiredAccess       = TOKEN_QUERY
ImpersonationLevel  = SecurityImpersonation
TokenType           = TokenImpersonation
```

5. 在该 impersonation token 上读取 `TokenUser`，要求 SID 与进程 token 相同。
6. 用 `GetNamedSecurityInfoW(..., OWNER_SECURITY_INFORMATION | DACL_SECURITY_INFORMATION, ...)`
   取得 owner 和 DACL。
7. 构造 `GENERIC_MAPPING`：

```text
GenericRead    = FILE_GENERIC_READ
GenericWrite   = FILE_GENERIC_WRITE
GenericExecute = FILE_GENERIC_EXECUTE
GenericAll     = FILE_ALL_ACCESS
```

8. 按 Operation 需要的具体 rights 组合 `DesiredAccess`，例如目录创建、SQLite 读写、
   sidecar 打开和备份校验所需 rights；然后调用
   `MapGenericMask(ref DesiredAccess, ref GenericMapping)`。
9. 分配 `PRIVILEGE_SET` 缓冲区，把长度写入 `PrivilegeSetLength`，调用 `AccessCheck`。
   如果返回 `ERROR_INSUFFICIENT_BUFFER`，按回填长度重新分配并做有界重试；不得传入零长度
   或越界缓冲区。
10. 只有 `AccessCheck` 返回 true、`AccessStatus` 为 true，且 `GrantedAccess` 包含全部所需
    rights 时才通过。
11. 所有 token handle、pinned `GENERIC_MAPPING`/`PRIVILEGE_SET` 缓冲区和
    `GetNamedSecurityInfoW` 分配的 security descriptor 都必须在 `finally` 中释放。

实际文件打开作为独立补充验证：

- 目录使用 `FILE_FLAG_BACKUP_SEMANTICS` 打开。
- 文件使用 `FILE_FLAG_OPEN_REPARSE_POINT` 检查 reparse 属性。
- 主库和备份需要可读写/校验的实际句柄。
- WAL/SHM 存在时进行同样检查。
- 打开操作使用明确的共享模式，不能以管理员备份权限绕过 ACL 失败。

实际打开不能替代 ACL 主体、owner、继承和 `AccessCheck` 检查。反过来，
`AccessCheck` 也不能替代实际文件打开，因为共享模式、文件属性、reparse point 和
SQLite 自身句柄都可能使实际访问失败。

## 8. 路径安全与 TOCTOU

### 8.1 P0 措施

- 所有输入路径先 `GetFullPathName` 规范化。
- 拒绝相对路径、设备路径、UNC 网络路径和空路径。
- 拒绝低于预期目录链的根路径或盘符根目录。
- 对目录链和已知文件使用 reparse point 检查。
- 检查目录 handle 的最终路径属于预期父目录。
- 新目录使用 security descriptor 直接创建，避免先继承再收紧。
- ACL 通过后立即打开 SQLite，减少路径被替换的窗口。
- 目录或文件出现 reparse point 时停止，不跟随目标。

### 8.2 明确延期

完整 handle-relative 路径操作、父目录句柄锁定和所有子对象的 TOCTOU 消除属于 P2。
P0 必须在方案和实现报告中承认：

- SQLite API只接受路径，不能接收已验证的文件 handle。
- 同一用户的其他进程仍可在检查与打开之间尝试替换路径。
- P0 降低风险，但不宣称完全消除 TOCTOU。

## 9. SQLite 全文件生命周期保护

### 9.1 安全打开顺序

`openModelCatalog()` 调整为严格顺序：

1. 解析模型数据根；Windows 默认使用
   `%LOCALAPPDATA%\eVideo\data`，或使用 `TOONFLOW_DATA_DIR`。
2. 解析 `catalogDirectory` 和 `backupDirectory`。
3. 检查路径链不是 reparse point，且位于允许的用户数据根。
4. 调用 ACL helper 创建或修复安全目录。
5. 默认路径回读 `eVideo`、`data`、`localModelCatalog`、`backups`；
   自定义路径只读检查 `TOONFLOW_DATA_DIR`，回读 `localModelCatalog` 和 `backups`。
6. 在打开 SQLite 前检查已有主库、`-wal`、`-shm` 和备份文件的 ACL。
7. ACL 全部通过后才实例化 DPAPI wrapper。
8. 通过后才允许 `new Database()`。
9. 设置 WAL 后检查新创建或用到的主库、WAL、SHM。
10. 执行 schema、migration、snapshot 和正常读写。

任一步失败：

- 不实例化或调用 DPAPI `protect` / `unprotect`。
- 不创建 SQLite。
- 不创建 migration backup。
- 不执行 schema migration。
- 不读取真实凭据。
- 返回固定安全错误。

### 9.2 主库

- 不存在时，先完成父目录 ACL，再由 SQLite 创建。
- 创建后立即验证 owner 和 DACL。
- 已存在时，必须在 `new Database()` 前完成 owner/DACL/AccessCheck。
- 只读打开也不能跳过 ACL 检查。

### 9.3 WAL 与 SHM

- 存在时，在打开 SQLite 前检查 ACL。
- 不存在时标记为 `NOT_APPLICABLE`，说明由安全父目录在后续创建。
- Store 设置 WAL 并进行首次写入后，再次检查已经出现的 WAL/SHM。
- 不为测试或验证主动修改 SQLite journal 配置。
- 不得只看主库而忽略 WAL/SHM。

### 9.4 迁移暂存

迁移 staging 必须位于已经受保护的模型目录内部：

```text
<catalogDirectory>\.migration-<uuid>\
```

要求：

- 父 `catalogDirectory` 必须已创建并受保护；自定义路径不得为此创建或修改其上层目录。
- staging 目录在 SQLite 一致性快照写入前已受保护 DACL。
- staging 内文件必须从安全目录继承 ACL。
- staging 路径、主库和已有 sidecar 在每次打开前验证。
- 发布前必须执行 WAL checkpoint、关闭全部 SQLite 连接、检查 sidecar、重新验证完整性，
  具体见第 11.5 节。
- P0 不使用目录级切换；只有 staging 主库可独立读取且不存在有效未合并 WAL 时，才允许在
  受保护目录内按既定顺序发布备份、主库和 receipt。
- 任一发布步骤失败时保留 staging，不移动或删除非空 WAL，不把新主库暴露给 Store。
- 完整目录级原子恢复只属于 P2。

### 9.5 备份

- `backups` 在创建备份前受保护并验证。
- `VACUUM INTO` 目标只允许位于受保护 `backups` 目录。
- 备份创建后立即检查 owner/DACL，再执行 `PRAGMA integrity_check`。
- ACL 或完整性检查失败时，不开始 schema 迁移。
- 已存在备份不覆盖。
- 备份失败可以保留失败文件用于诊断，但只能位于受保护目录。

## 10. Store 安全门禁与错误

### 10.1 新模块

建议新增：

```text
apps/desktop/src/modelCatalogAcl.ts
```

职责：

- 定位 `modelCatalogAcl.exe`。
- 构造和发送 JSON。
- 限制 stdout/stderr 大小和超时。
- 把 helper 非敏感结果转换为 `CatalogSecurityError`。

建议接口：

```ts
ensurePrivateModelCatalogRoot({
  modelCatalogDataRoot,
  catalogDirectory,
  backupDirectory,
}): Promise<CatalogAclResult>
```

当前用户 SID 由 helper 从当前 token 获取，不由 Renderer 传入。

### 10.2 固定错误码

至少定义：

- `CATALOG_SECURITY_UNAVAILABLE`
- `CATALOG_SECURITY_IDENTITY_MISMATCH`
- `CATALOG_SECURITY_PATH_INVALID`
- `CATALOG_SECURITY_REPARSE_POINT`
- `CATALOG_SECURITY_OWNER_INVALID`
- `CATALOG_SECURITY_DACL_INVALID`
- `CATALOG_SECURITY_ACCESS_DENIED`
- `CATALOG_SECURITY_BACKUP_INVALID`
- `CATALOG_DIRECTORY_NOT_DEDICATED`
- `CATALOG_CUSTOM_PARENT_UNSAFE`
- `CATALOG_DEFAULT_PARENT_NOT_DEDICATED`
- `CATALOG_LOCATION_CONFLICT`
- `CATALOG_LEGACY_IDENTITY_AMBIGUOUS`
- `CATALOG_OWNER_UNTRUSTED`
- `LEGACY_CATALOG_BUSY`
- `LEGACY_SNAPSHOT_UNSUPPORTED`
- `CATALOG_WAL_PUBLISH_UNSAFE`
- `CATALOG_PUBLISH_ROLLBACK_FAILED`

Bridge 只返回固定中文文案和错误码，不返回 helper 路径、ACL SDDL、SID、Win32 细节、
文件绝对路径或异常原文。

模型配置中心进入不可用状态，其他 eVideo 功能继续工作。

### 10.3 当前顺序需要调整

当前 Bridge 在 `localStore()` 中先执行：

```text
openModelCredentialProtection()
→ openModelCatalog()
```

修复后应由 Store 安全门禁先完成 ACL，再创建 DPAPI wrapper，或由 Bridge 显式先执行 ACL
门禁。仅“加载 crypt32 函数但未调用”不够清晰，方案要求安全失败时不进入 DPAPI 处理阶段。

## 11. DPAPI 用户上下文与旧数据迁移

### 11.1 DPAPI 原则

- 保持 CurrentUser 范围，不改为 LocalMachine。
- 不重新设计密文格式。
- 迁移不调用 `unprotect()` 后重新 `protect()`。
- 旧密文字符串值不得被解密后重写；迁移后的 `keys` JSON 值仍与原值逻辑一致，
  索引仍为 Connection ID。
- 新目录 ACL 通过后才允许 `canOpen()` 检查。

### 11.2 身份识别

自动迁移必须同时确认：

- 当前进程为用户 token，不是 SYSTEM、安装器服务或指定服务账户。
- 旧路径位于当前用户的 `LOCALAPPDATA` 下。
- 旧目录 owner 为当前用户或受信任的 legacy Administrators owner。
- 当前进程没有线程模拟成其他用户。
- 目标路径未存在。
- 旧 path 无 reparse point。

任何一项不明确时返回 `CATALOG_LEGACY_IDENTITY_AMBIGUOUS`，保留原数据，不自动迁移。

### 11.3 迁移步骤

旧 Store 停止条件：

- 当前应用只允许一个 Desktop 实例。
- 自动迁移在 Bridge 注册和任何 `openModelCatalog()` 之前执行。
- 当前进程不得持有任何指向旧或新 catalog 的 SQLite 连接。
- 迁移期间不得提供模型配置中心 read/save/test。
- 无法确认旧进程已停止时返回 `LEGACY_CATALOG_BUSY`。

应用级迁移锁：

1. 在调用 ACL helper 或 SQLite 前获取 `Local\eVideoModelCatalogMigration-<hash>` 命名 mutex。
2. hash 使用规范化的新模型数据根计算，不使用明文路径作为 mutex 名。
3. mutex 在迁移、ACL 建立、发布和失败清理完成前一直持有。
4. 获取失败时停止，不轮询无限等待，不删除旧数据。
5. P0 helper 不常驻持有 mutex；持久协调由 Desktop 主进程负责。

SQLite 一致性策略：

1. 简单复制主库、WAL 和 SHM 文件不构成一致性快照，P0 禁止把这种复制作为迁移依据。
2. 旧 legacy 数据库由独立 SQLite 连接以只读方式打开，仅用于
   `VACUUM INTO` 或等价的 SQLite Backup API 一致性导出。
3. 该只读连接是 legacy 迁移专用的受控例外；不能用它绕过正常 Store 的 ACL 门禁。
4. 目标路径必须已经位于受保护 staging 中，再执行一致性导出。
5. 不要求先对旧库做 checkpoint；已提交 WAL 数据必须由 SQLite 的一致性机制包含。
6. 如果当前 Bun/SQLite 版本无法在只读 legacy 连接上使用 `VACUUM INTO`，方案停止在
   `LEGACY_SNAPSHOT_UNSUPPORTED`，不得回退到裸文件复制。

迁移步骤：

1. 完成第 11.2 节身份和路径检查。
2. 获取应用级迁移 mutex，并确认 Desktop 单实例状态。
3. 创建新 `localModelCatalog` 及其 `backups`，逐级建立和验证安全 ACL。
4. 在受保护 `localModelCatalog` 内创建 staging。
5. 只读打开旧数据库，以 `VACUUM INTO` 或 SQLite Backup API 导出到受保护 staging。
6. 关闭旧数据库和导出连接；不读取或输出 keys 正文。
7. 对 staging 数据库执行 `PRAGMA integrity_check`，要求返回 `ok`。
8. 读取旧库和 staging 的 catalog 行，比较 revision、schemaVersion、writeEpoch、
   config 和 keys 的逻辑摘要；legacy v1 缺少的列按 v1 语义比较。
9. 校验每个 keys 索引都能解析到 Connection，且密文字符串与旧库逐值相等，
   不接受解密后重新生成的密文。
10. 在 staging ACL 已通过的前提下，使用当前用户 DPAPI 对每个密文调用 `canOpen()`，
    只记录 `stored/unavailable` 计数，不输出明文。
11. 若全部 keys 均不可解且源身份仍不能确认，停止，不发布新库。
12. 通过正常 Store 在 staging 上执行 schema v1→v2 migration，要求 revision 只递增一次，
    keys 索引不变，迁移备份位于受保护目录并通过完整性与 ACL 检查。
13. 写入 migration receipt，包含版本、时间、旧路径标识哈希、行摘要、key 值摘要、
    文件哈希和状态计数，不含密钥正文。
14. 停止 staging Store 写入后，按第 11.5 节完成 WAL checkpoint、关闭全部连接、
    sidecar 检查、独立完整性验证和备份/主库/receipt 的有序发布。
15. 重新打开并执行 ACL、schema、revision、keys 和 DPAPI 状态验证。
16. 保留旧目录作为回滚源；P0 不自动删除旧数据。

迁移失败时：

- 不覆盖旧目录。
- 不发布部分 staging。
- 不把复制出的 `modelCatalog.sqlite`、WAL 或 SHM 当成有效快照。
- 保留完整证据。
- 模型配置中心不可用，其他功能不受影响。

### 11.4 Owner 与自动修复边界

旧目录 owner：

- 当前用户 SID：允许继续身份检查。
- legacy `BUILTIN\Administrators`：仅当旧路径位于当前用户 `LOCALAPPDATA` 下、当前用户
  未模拟其他身份且后续 DPAPI 检查有明确结果时允许继续；不得把 Administrators owner
  当作跨用户 DPAPI 可解证明。
- `SYSTEM`、其他用户或无法解析的 owner：立即返回 `CATALOG_OWNER_UNTRUSTED`，保留旧目录，
  不自动修复、不迁移。

目标目录 owner：

- Owner 必须为当前用户。
- 新建目录必须由 security descriptor 明确设置当前用户 owner。
- 已存在目标目录 owner 为当前用户且 ACL 可修复时，允许在 P0 自动修复 DACL。
- 已存在目标目录 owner 为 legacy Administrators、但当前普通用户无法在不提权的情况下
  `WRITE_DAC` 或设置 owner 时，拒绝使用，不请求提权。
- Owner 为 SYSTEM、其他用户或无法解析时，拒绝使用。

自动修复边界：

- 默认 `%LOCALAPPDATA%\eVideo` 和 `data` 只有通过第 7.2 节的路径、owner、内容白名单和
  reparse point 专用性检查后，才允许修复已知目录和已知子项的 ACL。
- 默认父目录存在未知文件、其他应用数据、不可信 owner 或 reparse point 时，冻结 ACL，
  返回 `CATALOG_DEFAULT_PARENT_NOT_DEDICATED`。
- 自定义 override 只允许修复 `<TOONFLOW_DATA_DIR>\localModelCatalog` 叶目录及其已知子项。
- 修复前必须确认所有子项属于白名单，且不存在 reparse point。
- 不修改 override 父目录、兄弟目录或任何未知路径。
- 无法安全修复时拒绝，不扩大权限、不提权、不切换账户。

### 11.5 staging 发布、WAL 与 sidecar

禁止只移动主库而遗漏 staging 中尚未合并的有效 WAL。

发布前停止写入与 checkpoint：

1. 停止 staging Store 的所有写入路径，不再执行 save、migration 或凭据变更。
2. 在 staging Store 上执行 `PRAGMA wal_checkpoint(TRUNCATE)`。
3. 只有 checkpoint 返回 busy 为 0、可证明所有已提交 frames 已合并，且 WAL 已被截断时，
   才进入下一步。部分完成、busy 非 0 或返回语义不符合预期时停止。
4. checkpoint 后执行 `PRAGMA integrity_check`，要求返回 `ok`。
5. 关闭 staging Store 和所有独立 SQLite 连接；不得保留未关闭的读写句柄。
6. 关闭后检查 `modelCatalog.sqlite`、`-wal`、`-shm`。
7. 非空 `-wal` 必须判为 `CATALOG_WAL_PUBLISH_UNSAFE`。不得通过移动主库、忽略 WAL 或
   手工复制 WAL 继续。
8. `-shm` 应随最后一个连接关闭而消失。P0 如仍存在 `-shm`，同样停止，除非测试能够证明
   它不含未发布数据且不参与独立读取；该行为当前为 `NOT_VERIFIED`。
9. 在没有非空 WAL 和非预期 SHM 后，以只读方式重新打开 staging 主库，执行
   `PRAGMA integrity_check`、schemaVersion、revision、keys 索引和逻辑摘要验证。
10. 只读验证必须不创建新的 WAL/SHM，不修改 staging 主库。无法证明主库可独立发布时停止，
    保留 staging。

发布前准备：

- 备份文件必须在 staging 内单独验证 ACL、完整性和文件哈希。
- 主库发布候选必须已经通过第 1-10 项。
- 目标 `modelCatalog.sqlite` 和 receipt 路径必须不存在；存在即冲突停止。
- 发布操作只允许位于已受保护的 `catalogDirectory` 和 `backups`，不得跨越 ACL 边界。

发布顺序：

1. 先发布本事务创建的备份文件到 `backups\migration-<transactionId>\`。
2. 对已发布备份重新读取 owner、DACL 和 SHA-256；失败时停止，主库不发布。
3. 再以同卷文件 rename 将自包含 staging 主库移动到最终 `modelCatalog.sqlite`。
4. 主库 rename 成功后执行 ACL 和只读 `integrity_check`；失败时进入回滚。
5. 最后写入 migration receipt。receipt 写入失败同样视为发布失败，不进入成功状态。
6. 重新打开最终模型目录，验证 schema、revision、keys 索引和 DPAPI 状态。
7. 只有备份、主库、receipt 和发布后验证全部成功，才把迁移标记为成功。

中途失败处理：

- 备份已发布、主库未发布：迁移不得标记成功；备份保留在唯一 transaction 目录，staging 保留。
- 主库 rename 失败：不得创建或覆盖最终主库；staging 保留。
- 主库已发布但后验证或 receipt 失败：必须把新主库同卷 rename 回 staging 的 rejected 名称，
  且不得让正常 Store 打开它。
- 主库回滚 rename 失败：返回 `CATALOG_PUBLISH_ROLLBACK_FAILED`，模型配置中心不可用，
  保留所有 staging、receipt 尝试和发布文件用于诊断。
- 不删除旧目录、staging、已发布备份或未知文件来“清理”失败状态。
- 发布失败后不得用重跑覆盖同一 transaction；新尝试使用新的 transactionId。

成功判定：

- staging 主库已 checkpoint 为自包含状态。
- 非空 WAL 不存在，未预期 SHM 不存在或已有明确验证证据。
- 主库独立完整性、schema、revision 和 keys 检查通过。
- 备份、主库和 receipt 均按顺序发布成功。
- 发布后重新打开验证通过。
- 旧目录仍保留且可回滚。

## 12. 升级、安装与卸载

### 12.1 升级

- NSIS 和原生更新只操作程序目录。
- 新的 `%LOCALAPPDATA%\eVideo\data` 不属于安装目录，不随 `$INSTDIR\app` 移动。
- 升级后由当前用户在新进程中执行 ACL 校验和 schema migration。
- 不在安装器或 SYSTEM 中打开模型数据库。
- 不删除、重建或重新加密用户模型数据。

### 12.2 卸载

- 卸载 UI 的“删除用户数据”默认不勾选。
- 不勾选时，不得删除 `%LOCALAPPDATA%\eVideo\data`。
- 勾选时，才允许删除新的模型数据根。
- 当前 `$INSTDIR\data\localModelCatalog` 是 legacy 位置。
- 未勾选删除用户数据时，卸载体应保留 `$INSTDIR\data` 和新的
  `%LOCALAPPDATA%\eVideo\data`。
- 勾选删除用户数据时，才允许删除新的模型数据根；legacy `$INSTDIR\data` 仍按现有明确选项
  处理。
- 若新目录已有有效 migration receipt 和完整数据，legacy 副本可作为历史回滚源保留；
  清理策略另行批准。

### 12.3 安装目录不承载可变模型数据

安装器可以继续把 FFmpeg 等只读/可重建组件放到安装目录，但模型目录、SQLite、WAL/SHM、
备份和 DPAPI 密文不放在 `$INSTDIR\data` 下。

## 13. 备份与恢复边界

### 13.1 P0

- 保护备份目录和备份文件。
- 备份必须在迁移前完成 ACL 与完整性验证。
- 备份失败、ACL 失败或完整性失败时，不得执行迁移。
- 恢复源文件必须先写入受保护 staging。
- 恢复校验失败时不得覆盖当前有效数据库。
- 不要求建设目录级原子恢复体系。

### 13.2 恢复基本流程

1. 校验备份文件为非 reparse、普通文件。
2. 在受保护 staging 中创建新文件，不让外部源 ACL 覆盖目标 ACL。
3. 以只读方式打开 staging 备份，执行 `PRAGMA integrity_check` 和 schema 校验。
4. 关闭所有句柄。
5. 在当前数据库保留回滚副本的前提下替换。
6. 重新执行 ACL、Store 和 DPAPI 状态验证。

P1 再补完整端到端恢复和实际旧程序兼容；P2 再设计目录级原子切换。

## 14. 分阶段实施范围

### 14.1 P0：首轮必要安全修复

- Windows 模型数据根切换至 `%LOCALAPPDATA%\eVideo\data`。
- 保留 `TOONFLOW_DATA_DIR` 覆盖，并纳入同一安全门禁。
- 新增 C# ACL helper、TS wrapper 和构建/打包集成。
- 建立 owner、protected DACL、ACE 白名单和 AccessCheck。
- 保护目录链、主库、WAL、SHM、备份目录、备份文件和 migration staging。
- `openModelCatalog()` 在 SQLite 打开前执行安全门禁。
- 安全失败时不访问 DPAPI、不创建数据库、不备份、不迁移。
- Bridge 固定错误码和脱敏错误文案。
- 旧目录最小迁移方案，失败保留原数据。
- 卸载器增加新数据根的保留/删除选项，同时保持现有 legacy `$INSTDIR\data` 选择语义。
- 普通非管理员用户实际验证。
- P0 测试矩阵全部有实际证据。

### 14.2 P1：兼容与恢复增强

- 第二 Windows 用户隔离验证。
- 实际 NSIS 安装、覆盖升级后的 owner、ACL、DPAPI 兼容性实机验证。
- 更完整的备份恢复验证。
- 旧目录特殊权限与异常 owner 修复策略。
- 迁移 receipt 的长期兼容和回滚体验。
- 实际操作卸载程序验证“保留/删除用户数据”语义。

安装升级边界：

- P0 包含所需的安装器代码、打包、签名和应用侧路径兼容修改。
- P0 只要求编译、打包清单和版本/签名静态验证。
- P0 不把实际安装、覆盖升级或卸载执行冒充为已完成。
- P1-02、P1-05 才要求实际安装升级和卸载验收；未执行时不得整体声明升级/卸载兼容。

### 14.3 P2：纵深防护

- Junction、符号链接和复杂 reparse point 防护增强。
- 网络盘和非 NTFS 文件系统的完整拒绝/诊断。
- handle-relative 路径和完整 TOCTOU 防护。
- 目录级原子备份恢复。
- 更完整灾难恢复机制。

不把 P1/P2 强制塞入 P0。

## 15. P0 测试矩阵

所有测试使用合成数据库和合成凭据。当前管理员令牌结果只能证明 ACL 内容，不得替代普通
非管理员用户运行。

| 编号 | 内容 | PASS | FAIL / 停止 |
| --- | --- | --- | --- |
| P0-01 | 普通非管理员用户首次启动 | 非管理员进程可启动模型配置中心并完成首次创建 | 仅管理员令牌有数据；无标准用户时 `NOT_VERIFIED`，P0 不通过 |
| P0-02 | 默认 LOCALAPPDATA 目录创建 | 创建 `%LOCALAPPDATA%\eVideo\data\localModelCatalog`，不写入程序安装目录 | 落到 `$INSTDIR\data` 或其他目录 |
| P0-03 | Owner 与 protected DACL | Owner 当前 SID，DACL protected，当前用户/SYSTEM/Administrators 规则符合设计 | 继承父 ACL、owner 错误、ACL 未保护 |
| P0-04 | 无宽泛 Allow ACE | 无 Everyone/Users/Authenticated Users/INTERACTIVE/LOCAL allow | 存在任一宽泛主体可读或写 |
| P0-05 | 主库 ACL | 主库创建前后 ACL 均通过；当前用户 AccessCheck 通过 | 主库在任何检查前打开或权限不合格 |
| P0-06 | WAL/SHM ACL 与发布安全 | 存在时检查 ACL；实际 CRUD 后再次检查；staging 发布前 checkpoint 完整、连接关闭、无非空 WAL、独立 integrity 通过 | 任一 sidecar 继承宽泛权限、checkpoint 不完整、存在有效未合并 WAL |
| P0-07 | 备份目录和文件 ACL | 备份目录、备份文件均为同等或更严格保护 | 备份 ACL 宽于主库或未验证 |
| P0-08 | CRUD 和关闭重开 | 合成 Connection/Model/Default、保存、关闭、重开均正常 | revision、keys 或数据丢失 |
| P0-09 | DPAPI 合成凭据 | 保存、读取、替换、清除符合当前产品语义；无明文泄露 | 系统账户解密、重新加密、明文进入文件/日志 |
| P0-10 | 路径与父目录安全门禁 | 默认父目录非 eVideo 专用时拒绝；自定义父目录 DACL 无法证明安全时拒绝；tampered leaf ACL 被拒绝，Store 不打开 | 自动修改未知父目录、自动继续或放宽权限 |
| P0-11 | ACL 初始化失败 | 不创建 SQLite、不调用 DPAPI、不备份、不迁移 | 任一后续副作用发生 |
| P0-12 | 迁移备份失败 | 原数据库逻辑内容不变，失败文件不进入有效路径 | 覆盖或部分更新旧库 |
| P0-13 | 旧目录迁移与发布 | 合成旧库通过 SQLite 一致性导出到新安全 staging；checkpoint、sidecar 检查、备份→主库→receipt 顺序和失败回滚均符合预期；DPAPI 密文索引和值保持，旧目录保留 | 裸文件复制、只移动主库、遗漏有效 WAL、发布部分状态、丢失旧库、重新加密、自动覆盖 |
| P0-14 | Bridge 泄露检查 | Bridge 只有非敏感状态/固定错误，不含明文、密文、路径、SID、SDDL | 任一敏感值进入 Renderer |

P0 整体通过必须包括：

- 普通非管理员账户 P0-01 至 P0-14 实际完成。
- P0-02 的默认路径有文件系统证据。
- P0-03/04 有 owner、SDDL、ACE 和 AccessCheck 证据。
- P0-05/06 有主库、WAL、SHM 打开期间证据。
- P0-10/11/12 失败注入保持原数据。
- P0-13 只使用合成旧库。
- 安装器和打包配置完成编译/静态验收，但不把实际安装、升级或卸载记为 P0 `PASS`。

当前环境如果没有获批准的非管理员账户，P0-01 必须标记 `NOT_VERIFIED`，P0 不得整体通过。

## 16. P1 测试矩阵

| 编号 | 内容 | PASS |
| --- | --- | --- |
| P1-01 | 第二 Windows 用户访问 | 非授权标准用户不能列出、读取、修改或删除 catalog、sidecar、备份 |
| P1-02 | 实际安装/覆盖升级后兼容 | 实际执行获准的 per-user 安装和覆盖升级后，owner、ACL、DPAPI 状态和数据保持不变 |
| P1-03 | 备份恢复 | 受保护备份可恢复，校验失败不覆盖有效数据库 |
| P1-04 | 旧目录特殊 ACL | legacy broad/inherited ACL 可安全修复或明确拒绝 |
| P1-05 | 实际卸载数据语义 | 实际执行卸载：不勾选删除时保留新数据根；勾选时明确删除 |

P1 失败不阻止 P0 的 ACL 基础完成，但会影响正式发布/升级门禁。

## 17. P2 测试矩阵

| 编号 | 内容 | PASS |
| --- | --- | --- |
| P2-01 | Junction/符号链接 | 不跟随 reparse point，且不修改目标对象 |
| P2-02 | 网络盘/非 NTFS | 明确拒绝或提供可验证限制，不宣称 ACL 通过 |
| P2-03 | TOCTOU | 已验证路径与打开对象为同一物理目标 |
| P2-04 | 目录级备份恢复 | 失败恢复不影响有效数据库，成功恢复 sidecar 一致 |
| P2-05 | 灾难恢复 | 文件缺失、权限修复、备份降级路径有可审计状态 |

P2 未完成不得阻碍 P0，但不得把 P2 风险写成已解决。

## 18. 错误处理与停止条件

以下情况必须停止模型配置中心：

- 当前身份不确定或线程模拟身份不同。
- `TOONFLOW_DATA_DIR` 或默认路径不是绝对本地路径。
- 目录链或已知文件包含 reparse point。
- 无法创建或修复受保护 DACL。
- Owner、protected DACL、ACE 白名单或 AccessCheck 不符合要求。
- 主库、WAL、SHM 或备份在打开前未通过 ACL。
- staging checkpoint 未完整、连接未关闭或存在非空 WAL。
- staging 主库无法独立通过完整性、schema 和 keys 验证。
- 默认父目录无法证明为 eVideo 专用。
- 自定义 override 父目录或祖先链存在无法排除的删除、替换、DACL 或 Owner 接管风险。
- 新旧模型目录同时存在。
- migration staging 已存在且无法证明属于当前事务。
- 旧目录身份不明确。
- 备份创建、ACL 或完整性检查失败。
- 迁移失败、部分发布或目标重命名冲突。

失败行为：

- 模型配置中心显示固定错误并不可用。
- eVideo 其他功能可继续。
- 不备份、不迁移、不覆盖有效数据。
- 不自动修改系统安全策略或请求提权。
- 不自动删除旧目录或 staging。
- 不移动非空 WAL，不把未完成发布的 staging 主库暴露给 Store。
- 不向 Renderer 返回路径、ACL、SID、密文或异常原文。

## 19. 预计修改模块与工作量

P0 预计修改或新增：

| 模块/文件 | 工作 |
| --- | --- |
| `apps/desktop/native/modelCatalogAcl.cs` | 新建一次性 ACL helper、owner/DACL/AccessCheck、路径/reparse 基础检查 |
| `apps/desktop/src/modelCatalogAcl.ts` | 新 helper 协议、超时、错误码和脱敏 |
| `apps/desktop/src/modelCatalogDataMigration.ts` | 新默认目录判定、legacy 迁移、staging 和 receipt |
| `apps/desktop/src/index.ts` | 解析 Windows 模型数据根并传给 Bridge |
| `apps/desktop/src/modelCatalogStore.ts` | 打开前置安全门禁、SQLite sidecar 验证、备份验证 |
| `apps/desktop/src/modelCatalogBridge.ts` | 固定安全错误码、DPAPI 创建顺序和 UI 错误投影 |
| `apps/desktop/scripts/build.ts` | 编译和签署 ACL helper |
| `apps/desktop/scripts/packageWindows.ts` | 从更新归档校验和打包 helper |
| `electrobun.config.ts` | 将 helper 复制到 Resources/app |
| `apps/desktop/installer/installer.nsi` | 新数据根与卸载删除用户数据选项 |
| `tests/` | ACL、路径、迁移、Store gate、Bridge 和 sidecar 合成测试 |

预计 P0 工作量为中等偏高，主要成本在：

1. C# ACL helper 和 AccessCheck 的正确实现与签入构建。
2. legacy 迁移在不触碰 SYSTEM/安装器 DPAPI 上下文下完成 SQLite 一致性导出。
3. 普通非管理员账户、WAL/SHM 和备份的真实 ACL 验收。
4. 安装升级/卸载与新数据根兼容。

仅文档方案不产生以上代码改动。

## 20. 未决问题与负责人决策

1. **默认路径**：批准 `%LOCALAPPDATA%\eVideo\data\localModelCatalog`，
   或要求改为 `%LOCALAPPDATA%\local.evideo.desktop\data\localModelCatalog`。
2. **父目录保护范围**：是否同时保护 `%LOCALAPPDATA%\eVideo` 和
   `%LOCALAPPDATA%\eVideo\data`，推荐仅在默认 eVideo 专用路径同时保护；自定义
   `TOONFLOW_DATA_DIR` 只处理叶目录。
3. **Administrators ACE**：推荐保留 FullControl 作为受信任恢复主体。
4. **`TOONFLOW_DATA_DIR`**：推荐继续保留并保持其他应用数据语义；只对
   `<override>\localModelCatalog` 叶目录应用 ACL，父目录不修改且必须通过只读安全检查。
5. **legacy 成功迁移后的旧目录**：推荐 P0 保留，不自动删除；清理策略另批。
6. **legacy 不可解凭据**：推荐保留密文和 `unavailable` 状态，不在迁移中重新加密；
   若源身份不明确则停止。
7. **DPAPI-05 状态**：当前清除后字段缺失而非 `unavailable`。P0 是否顺带修正该状态语义，
   或把它保留为独立缺陷，需要负责人选择。
8. **普通非管理员测试账户**：必须指定一个已获批准的标准用户；不得自动创建。
9. **卸载时 legacy 数据处理**：当前 legacy catalog 位于 `$INSTDIR\data`。推荐未勾选
   删除用户数据时保留新旧两处；勾选时明确删除新数据根，并保留现有 legacy 删除语义。
10. **升级验证环境**：是否允许在开发机安装/覆盖升级；否则 P1 升级验收保持
    `NOT_VERIFIED`。

## 21. 主要未验证技术点

- `Directory.CreateDirectory(string, DirectorySecurity)` 对已存在目录和递归中间目录的
  实际安全 descriptor 语义。P0 不依赖该行为。
- Win32 `CreateDirectoryW` + `SECURITY_ATTRIBUTES` 在 eVideo helper 中逐级创建目录、
  错误处理和回读验证的实际行为。
- `OpenProcessToken` + 线程模拟检查 + `DuplicateTokenEx` + `GENERIC_MAPPING` +
  `PRIVILEGE_SET` + `AccessCheck` 在 eVideo/C# helper 进程中的实际行为。
- 普通非管理员账户下的最终 DACL 和 `AccessCheck` 结果。
- SQLite 在安全父目录下创建 WAL/SHM 的真实继承结果。
- `VACUUM INTO` 在安全 `backups` 目录中的实际文件 ACL。
- legacy `VACUUM INTO`/SQLite Backup API 在 WAL 存在、只读连接和异常关闭后的实际
  可用性与一致性。
- `PRAGMA wal_checkpoint(TRUNCATE)` 的 busy/log/checkpointed 返回解释，以及关闭连接后
  WAL/SHM 的实际存在状态。
- 默认父目录内容白名单、自定义 override 祖先链危险权限分析在真实 Windows ACL 上的
  覆盖完整性。
- 当前 NSIS 升级与卸载对 legacy/new 数据目录的实际行为。
- A2 的 WebView2/网络隔离限制是否会影响 P0 普通用户安装验证。

以上均为 `UNKNOWN` 或 `NOT_VERIFIED`，不得当作用户批准后的实现证据。

## 22. 完成验收标准

P0 实施完成后必须同时满足：

- 默认模型数据根在 `%LOCALAPPDATA%\eVideo\data\localModelCatalog`。
- 普通非管理员 Windows 用户可以首次创建、读写、关闭重开、替换和清除合成凭据。
- owner、protected DACL、SDDL、显式/继承 ACE 和 AccessCheck 证据齐全。
- 无 Everyone、Users、Authenticated Users、INTERACTIVE、LOCAL allow ACE。
- 主库、WAL、SHM、备份目录、备份文件、staging 均通过 ACL 检查。
- 安全检查失败时不创建数据库、不访问 DPAPI、不备份、不迁移。
- legacy 合成迁移成功，不重新加密、不覆盖旧目录，失败保留原数据。
- staging 发布前 checkpoint 完整、连接全部关闭、没有有效未合并 WAL；备份、主库和 receipt
  按顺序发布，任一步失败都不会让不完整主库进入正常 Store。
- 自定义 `TOONFLOW_DATA_DIR` 只修改 `localModelCatalog` 叶目录，不改变 settings 等其他
  数据的根路径和父目录 ACL。
- 默认 `%LOCALAPPDATA%\eVideo` 和 `data` 只有在 owner、内容白名单和 reparse 检查均证明
  eVideo 专用时才允许自动修复；自定义父目录未被修改且通过了独立 DACL 祖先链检查。
- Bridge/UI 不泄露明文、密文、路径、SID、SDDL 或异常原文。
- 安装/升级/卸载的实现和静态打包验收表明新数据根不在程序目录内；实际安装、升级和卸载
  运行验证按 P1 执行。
- 管理员令牌结果不被冒充普通用户结果。
- 第二用户或升级验证不足时明确标记 `NOT_VERIFIED`，不虚报 P1。
- 未修改无关架构、Provider、A2、云服务或真实计费边界。

## 23. 当前停止点

本文件是待负责人审阅的方案，不是实现或修复完成证明。

当前明确未执行：

- 未创建或修改任何 Windows ACL。
- 未创建、删除或修改 Windows 用户。
- 未修改系统安全策略、安装器或运行数据目录。
- 未访问真实 `modelCatalog.sqlite`、真实 settings、真实 DPAPI 凭据或真实 Provider Key。
- 未启动 Desktop 或执行真实用户数据访问。
- 未调用真实 Provider、模型、任务、上传或计费接口。
- 未修改源码、测试代码、依赖、lockfile、SQLite schema 或构建配置。
- 未执行安装、升级、卸载或发布。

等待负责人批准后，才能进入 P0 实施。

---

## 24. 修订记录（2026-12-23，P0-10 口径）

`EVIDEO_V2_MODEL_CATALOG_ACL_DEFAULT_ROOT_FIX_COMPLETE_PENDING_OWNER_ACCEPTANCE`

- 复发事实：U3 授权凭据目录 `%LOCALAPPDATA%\eVideoV2\data\license\` 不在 `eVideoV2` / `data` 的兄弟条目白名单里，导致已登录用户 100% 报「模型配置目录安全检查失败，模型配置中心暂不可用」（根因、证据与复现见 `docs/modelCatalogAclDefaultRootFixReport.md`）。
- 负责人已同意修订 **P0-10 口径**：`eVideoV2` 与 `data` 只校验自身安全属性（owner、受保护 DACL、允许主体、访问权、非重解析点），**不再按名称枚举兄弟条目**；未知兄弟条目不阻塞，也不会被递归改 ACL。模型目录自身的专用性（`checkCatalogContent` 白名单、逐文件 ACL、`verifyPath`/`AccessCheck`）保持不变。
- 本文件第 7.2 节、P0-10 等「data 既有内容只能是 localModelCatalog」的原始表述按此修订执行；历史记录保留不改写。
