# eVideo 模型配置中心独立卸载 Helper 最小实施计划（已取消）

2026-12-09（上海）

状态：`SUPERSEDED_BY_UNINSTALL_RETENTION_DECISION`

负责人后续正式决定卸载时始终保留模型配置中心本地数据，不开发独立卸载递归删除 Helper。
本文件仅保留为历史技术分析，禁止据此实施 `removeModelCatalogData.cs`、句柄级递归删除或
相关构建和 NSIS 集成。

本文件原为独立 C# 卸载 helper 的最小实施计划。该方案已被卸载保留决策取消；本 helper
计划本身未新增或修改 helper、构建脚本、源码、测试、配置、依赖或 lockfile。2026-12-09
另行完成的 `installer.nsi` 修改只落实模型数据永久保留，不包含本文件设计的 helper。

## 1. 结论摘要

1. NSIS 3.11 原生 `RMDir /r` 已通过独立合成探针确认会跟随 junction 并删除目标目录中的
   sentinel 文件。该机制不能继续用于删除
   `%LOCALAPPDATA%\eVideo\data\localModelCatalog`。
2. 先前曾建议新增一个只用于卸载的独立 C# helper：
   `toonflow/apps/desktop/installer/removeModelCatalogData.cs`。
3. helper 不接受命令行删除根，只通过 Windows Known Folder API 自行定位当前用户的
   `%LOCALAPPDATA%`，再固定拼接 `eVideo\data\localModelCatalog`。
4. helper 使用句柄级枚举和删除，不执行“路径预检后调用递归删除”：
   - 每一级目录和每个子项都以 `FILE_FLAG_OPEN_REPARSE_POINT` 打开。
   - 通过 `GetFileInformationByHandleEx(FileAttributeTagInfo)` 检查真实对象属性。
   - 任何 `FILE_ATTRIBUTE_REPARSE_POINT` 或非零 reparse tag 均失败关闭。
   - 通过目录句柄枚举子项，持有父目录和子对象句柄，阻止已检查对象在删除前被替换。
   - 通过 `SetFileInformationByHandle(FILE_DISPOSITION_INFO)` 删除已打开的对象。
   - 不使用 `Directory.Delete(path, true)`、`RMDir /r`、`cmd /c rmdir /s` 或
     `robocopy /MIR` 作为递归删除实现。
5. 多文件删除无法提供目录级原子回滚。安全目标必须限定为：
   - 不删除已批准叶目录之外的任何对象。
   - 不跟随任何 reparse point。
   - 失败后停止继续扩大删除。
   - 已删除内容只可能位于本次已批准的 `localModelCatalog` 叶目录内。
6. 真实构建文件路径需要修正为
   `toonflow/apps/desktop/scripts/packageWindows.ts`，而非用户消息中的
   `toonflow/apps/desktop/packageWindows.ts`。
7. 最小代码修改范围为三个文件：
   - `toonflow/apps/desktop/installer/removeModelCatalogData.cs`
   - `toonflow/apps/desktop/scripts/packageWindows.ts`
   - `toonflow/apps/desktop/installer/installer.nsi`
8. 不修改 `toonflow/apps/desktop/native/modelCatalogAcl.cs`、`build.ts`、
   `electrobun.config.ts`、应用更新归档或正常运行时代码。
9. 当前存在必须通过实现后合成测试确认的 `UNKNOWN`：
   - `GetFileInformationByHandleEx` 目录枚举结构在 .NET Framework 4.8 x64/ARM64 helper
     中的布局和多次调用行为。
   - `FILE_DISPOSITION_INFO` 对目录句柄及硬链接文件的最终删除语义。
   - NSIS `nsExec` 超时终止 helper 时的准确进程行为。
   - 其他 reparse tag 的合成方式及覆盖程度。
10. 本计划不宣告 P0 通过。普通用户 A/B 仍为 `NOT_VERIFIED`。

## 2. 当前事实与证据

### 2.1 工作区基线

- 分支：`codex/eVideo-V0.1.0.0`
- HEAD：`8ccaf94c92a19f1fd054f65074c3a1caedc9f9fc`
- 本轮只读分析开始时，`git status --porcelain=v1 --untracked-files=all` 共 50 项。
- 状态摘要 SHA-256：
  `6EC6C6876702E47E9D19342DA553381A0EA104B1BC1DF8412EF7B95C51AF209F`
- 工作区已有未提交修改和未跟踪文件，本计划不覆盖、不清理、不回退。

### 2.2 NSIS 原生删除风险证据

依据前轮保留的独立合成探针：

```text
ProbeRoot = C:\Users\love_\AppData\Local\Temp\eVideoNsisReparseProbe-20261209-01
```

文件摘要：

```text
probe.nsi SHA-256
3B308A5C14232BD8C4CA79671AAFAB7C6DDE87FAE276144728727FE6C85675C2

probe.exe SHA-256
8488F099FE662C53BF1F7E20FD4C70A26FA9D1A9654F0E7D24C008DCA93EC3A0
```

合成结构：

```text
source\link       -> junction -> target
source\regular.txt
target\sentinel.txt
```

执行 `RMDir /r "...\source"` 后：

- `source` 被删除。
- `target` 仍存在。
- `target\sentinel.txt` 被删除。
- 探针进程退出码为 `0`。

判定：`FAIL`。NSIS 递归删除越过了 source 边界并删除了 target 中的文件。

探针目录、脚本和可执行文件必须继续保留，不得清理、覆盖或复用为其他测试。

2026-12-09 证据核对：上述临时探针目录当前在预期路径下已不存在。本轮没有执行针对该目录的
删除命令，也不重建、不覆盖该证据。前轮记录的探针结果和 SHA-256 保留在本文件中，但原始
临时文件可用性应记为证据保留异常。

### 2.3 当前 installer.nsi 事实

当前卸载段第 405 至 411 行为：

```nsis
${If} $removeUserData == ${BST_CHECKED}
  RMDir /r "$INSTDIR\data"
  RMDir /r "$LOCALAPPDATA\eVideo\data"
  RMDir /r "$INSTDIR\WebView2"
  IfErrors uninstallFailed
  RMDir "$LOCALAPPDATA\eVideo"
${EndIf}
```

其中：

- `$INSTDIR\data` 是安装根下的产品级用户数据，必须保持原有行为。
- `%LOCALAPPDATA%\eVideo\data` 当前被整体递归删除，属于待修正缺陷。
- `%LOCALAPPDATA%\eVideo` 当前使用非递归 `RMDir`。

### 2.4 当前 Windows helper 构建与打包事实

应用内 helper：

- `toonflow/apps/desktop/native/modelCatalogAcl.cs` 在
  `toonflow/apps/desktop/scripts/build.ts` 中使用 .NET Framework 4.8 `csc.exe` 编译为
  `build/desktop/protocol/modelCatalogAcl.exe`。
- 该 helper 在非开发构建中通过 `signWindows()` 签名。
- `toonflow/electrobun.config.ts` 将它复制到应用资源，随后进入安装载荷和更新归档。
- 本轮不得修改该 helper 或其编译、复制、签名链路。

安装器专用 helper：

- `packageWindows.ts` 使用同一 `csc.exe` 编译 `checkRunning.exe` 和
  `checkDiskSpace.exe`。
- `helperPlatform` 在 x64 构建时为 `/platform:x64`，在 ARM64 构建时为
  `/platform:anycpu`。
- 安装器 helper 在 `packageWindows.ts` 中通过 `signWindows()` 签名。
- NSIS 通过 `/D` 宏接收 helper 路径，例如 `${runningChecker}`、`${diskChecker}`。
- 卸载器通过 `File "/oname=$PLUGINSDIR\..."` 将 helper 放入 NSIS 插件临时目录。

新 helper 应复用安装器专用 helper 链路，不进入应用包、`modelCatalogAcl` 或更新归档。

### 2.5 packageWindows.ts 实际路径

实际存在并应修改的文件是：

```text
toonflow/apps/desktop/scripts/packageWindows.ts
```

以下路径不存在：

```text
toonflow/apps/desktop/packageWindows.ts
```

后续工作单、实现记录和审批应使用真实路径。

## 3. 实施范围

### 3.1 三个文件的最小修改

#### 文件 1：新 helper

```text
toonflow/apps/desktop/installer/removeModelCatalogData.cs
```

职责仅限：

- 定位当前用户的默认模型配置叶目录。
- 对路径链和叶目录内容执行句柄级安全检查。
- 删除叶目录内的普通文件和普通子目录。
- 成功删除叶目录本身。
- 返回固定的进程退出码。

不得包含：

- 任意路径参数。
- ACL 修复。
- DPAPI。
- SQLite。
- 数据迁移。
- Provider 或网络访问。
- 通用目录清理器。

#### 文件 2：安装器构建脚本

```text
toonflow/apps/desktop/scripts/packageWindows.ts
```

最小职责：

- 定义新 helper 的输出路径。
- 使用现有 `csc` 和 `helperPlatform` 编译。
- 加入现有 `signWindows()` 调用。
- 通过新的 `/D` 宏将 helper 路径传给 NSIS。

不修改：

- `build.ts`
- `electrobun.config.ts`
- 应用运行时归档
- `modelCatalogAcl.exe` 的生成或打包

#### 文件 3：NSIS 卸载器

```text
toonflow/apps/desktop/installer/installer.nsi
```

最小职责：

- 仅勾选“同时删除用户数据”时准备并执行 helper。
- helper 缺失或非零退出时安全失败。
- helper 成功后仅对 `data` 和 `eVideo` 执行非递归清理。
- 保留 `$INSTDIR\data` 原行为。
- 修正卸载文案，避免把独立模型配置描述成位于安装目录内。

### 3.2 明确不修改

- `%LOCALAPPDATA%\eVideo\data` 的默认路径。
- 数据迁移逻辑。
- `modelCatalogAcl.cs` 和 `modelCatalogAcl.ts`。
- SQLite schema、WAL/SHM 或备份策略。
- DPAPI 和 `credentialStatus`。
- Provider、Bridge、Web、UI 或服务端代码。
- 依赖、lockfile、包名和工作区锁。

## 4. Helper 安全设计

### 4.1 删除根来源

helper 不接收删除根参数。命令行参数只允许为空；出现任何参数均返回
`INVALID_ARGUMENTS` 非零退出码。

默认根通过 Windows Known Folder API 获取：

```text
FOLDERID_LocalAppData -> SHGetKnownFolderPath
```

然后固定拼接：

```text
<KnownLocalAppData>\eVideo\data\localModelCatalog
```

不使用：

- `%TOONFLOW_DATA_DIR%`
- `%INSTDIR%`
- NSIS 命令行路径
- 用户输入的相对路径
- 当前工作目录

原因：

- `SHGetKnownFolderPath` 返回当前登录用户在系统中的 Known Folder，比直接信任环境变量更稳定。
- NSIS 的 `$LOCALAPPDATA` 主要用于展示或父目录非递归清理，不用于构造 helper 删除根。
- 环境变量和 Known Folder 的差异不会扩大删除范围。

### 4.2 路径链信任与句柄固定

helper 按以下顺序建立路径信任链：

1. 通过 `SHGetKnownFolderPath(FOLDERID_LocalAppData)` 取得 Known Folder 路径。
2. 要求路径为完全限定本地路径，拒绝 UNC、设备路径和网络路径。
3. 要求卷为本地固定卷，并使用 NTFS。
4. 以 `CreateFileW` 打开 `%LOCALAPPDATA%`：
   - `FILE_FLAG_BACKUP_SEMANTICS`
   - `FILE_FLAG_OPEN_REPARSE_POINT`
   - read/list attributes 和必要的目录枚举权限
   - 不授予继承句柄
5. 检查 LocalAppData 打开对象：
   - 必须是目录。
   - 不得带 `FILE_ATTRIBUTE_REPARSE_POINT`。
   - 不得有非零 reparse tag。
   - Owner 必须为当前用户、SYSTEM 或 Administrators 之一。
6. 保持 LocalAppData 句柄打开，使用其 `GetFinalPathNameByHandleW` 规范化路径。
7. 依次打开并持有 `eVideo`、`data`、`localModelCatalog`：
   - 子路径只由已固定父句柄的 final path 和安全目录项名称组成。
   - 每一级都以 `FILE_FLAG_OPEN_REPARSE_POINT` 打开。
   - 每一级都检查是目录且不是 reparse point。
   - 每一级都验证 Owner 和当前进程实际访问。
   - 父句柄持续打开，share mode 不包含 `FILE_SHARE_DELETE`，阻止已打开对象在删除期间被重命名或替换。
8. 任意一级缺失：
   - `eVideo`、`data` 或 `localModelCatalog` 不存在时，视为叶目录不存在，返回成功 no-op。
   - 但无法访问、路径类型错误、Owner 不信任或 reparse point 时返回失败，不得当作缺失。
9. `localModelCatalog` 必须是普通目录，不能是文件、junction、symlink、mount point 或其他
   reparse point。

限制说明：

- helper 不尝试证明 `%LOCALAPPDATA%` 之上的 Windows 用户配置路径没有重定向。
  Known Folder API 是 helper 信任的起点。
- helper 拒绝 LocalAppData 句柄本身是 reparse point 的情况。
- 不删除 LocalAppData 之上的任何对象。

### 4.3 Owner、DACL 和实际身份

helper 必须验证：

- 当前进程 Token User SID 与 `WindowsIdentity.GetCurrent().User` 明确可得。
- helper 不以线程模拟身份运行。
- Known Folder 路径来自当前进程 Token 对应的用户配置。
- 对 LocalAppData、`eVideo`、`data`、`localModelCatalog` 读取 Owner 和安全描述符。
- Owner 只接受当前用户、SYSTEM、Administrators。
- `eVideo`、`data`、`localModelCatalog` Owner 不是其他普通用户。
- 使用 `AccessCheck` 或等价的安全描述符检查证明当前 Token 至少拥有执行本操作所需权限：
  - `READ_CONTROL`
  - `FILE_READ_ATTRIBUTES`
  - `FILE_READ_DATA`
  - `DELETE`
  - `SYNCHRONIZE`
- 实际 `CreateFileW` 打开成功是最终访问证明；`AccessCheck` 只用于诊断，不替代真实打开。

helper 不修复 DACL，不改 Owner，不提权，不请求 SeTakeOwnershipPrivilege 或
SeRestorePrivilege。

Owner 或 DACL 无法读取、当前用户无必要权限、对象不在当前身份可删除边界内时失败关闭。

### 4.4 所有 reparse point 类型的识别

对每个已打开对象调用：

```text
GetFileInformationByHandleEx(
  handle,
  FileAttributeTagInfo,
  ...
)
```

判定：

- `FileAttributes & FILE_ATTRIBUTE_REPARSE_POINT != 0`：失败。
- `ReparseTag != 0`：失败。
- 不要求只识别 junction、mount point 或 symlink。
- 不按 tag 白名单放行任何类型。
- 未知、未来或损坏的 reparse tag 同样失败。

打开对象时必须带：

```text
FILE_FLAG_OPEN_REPARSE_POINT
```

这确保 helper 打开的是 reparse point 本身，而不是其目标。

对普通文件不递归，对普通目录递归处理。任何已枚举子项若是 reparse point，整个操作进入
失败关闭状态。

### 4.5 句柄级枚举

helper 不使用 `Directory.EnumerateFileSystemEntries(path)` 后再按路径删除作为最终安全机制。

目录枚举通过已打开目录句柄完成：

```text
GetFileInformationByHandleEx(
  directoryHandle,
  FileIdBothDirectoryRestartInfo / FileIdBothDirectoryInfo,
  ...
)
```

设计约束：

- 每个目录第一次枚举使用 `FileIdBothDirectoryRestartInfo`。
- 后续使用 `FileIdBothDirectoryInfo`。
- 解析 `FILE_ID_BOTH_DIR_INFO` 链时检查：
  - `NextEntryOffset`
  - `FileNameLength`
  - 4 字节/8 字节对齐
  - 固定结构头长度
  - 名称长度上限
- 拒绝 `.`、`..`、空名称和带路径分隔符的名称。
- 记录子项名称、属性、File ID、父目录 File ID 和父目录句柄。
- 所有枚举都绑定到已经打开并验证的目录句柄，不重新按完整路径扫描父目录。
- 对同一目录的枚举必须使用独立句柄或严格保证只有一个枚举游标，避免 Restart/Info 调用互相干扰。

该项结构布局和枚举游标行为在实现前标记为 `UNKNOWN`，必须通过 x64/ARM64 合成测试确认。

### 4.6 子对象打开和 TOCTOU 处理

对每个枚举到的子项：

1. 以已固定父目录句柄的 final path 加上已验证目录项名称构造子路径。
2. 使用 `CreateFileW` 打开子项：
   - `FILE_FLAG_OPEN_REPARSE_POINT`
   - 若预期为目录，则带 `FILE_FLAG_BACKUP_SEMANTICS`
   - share mode 至少允许现有正常读取需求，但不允许 `FILE_SHARE_DELETE`
   - 请求删除、读取属性和枚举所需权限
3. 立即检查已打开的实际对象：
   - 类型
   - attributes/tag
   - Owner
   - 链接数
   - 与枚举记录的 File ID 是否一致
4. File ID 不一致时视为并发替换，失败关闭。
5. 检查完成后继续持有子项句柄，直到全树验证完成或进入句柄删除阶段。

为什么这比普通路径预检后再递归删除安全：

- 父目录在整次操作期间保持打开，且不允许 delete-share，因此不能在路径链中被重命名或替换。
- 子项在检查后继续持有句柄，后续删除使用同一句柄，而不是重新按名称递归。
- 检查后即使其他进程把目录项替换成 junction，已持有的句柄仍指向原对象，不会用于跟随新目标。
- 新创建但未被枚举的对象不会被本次 helper 删除。
- 叶目录最终删除若因新对象而失败，helper 返回非零，不再执行第二轮递归删除。

限制：

- 该设计依赖 Windows 对目录句柄 share mode、File ID 和目录项替换语义的实际行为。
- 必须通过并发替换合成测试，不得仅凭设计推断为 `PASS`。

### 4.7 全树预验证和句柄预算

删除前先完成全树预验证：

1. 打开叶目录。
2. 递归枚举并打开所有文件和目录。
3. 对每个对象检查 reparse、Owner、访问、File ID 和硬链接。
4. 任一对象不安全、被占用、无权限或结构变化时：
   - 关闭全部句柄。
   - 不调用 `SetFileInformationByHandle`。
   - 返回非零。
5. 全部通过后才进入删除阶段。

建议初始上限：

- 最大对象数 4096。
- 最大相对路径深度 64。
- 最大单个目录项名称长度 255 UTF-16 code units。
- 最大完整路径长度 32767 UTF-16 code units。

超过上限时失败关闭，不扩大预算或改为路径式递归删除。

句柄预算和最大对象数必须在实现评审中确认。该限制只影响删除，不影响应用运行。

### 4.8 文件和目录删除

删除阶段只使用已打开句柄：

```text
SetFileInformationByHandle(
  handle,
  FileDispositionInfo,
  FILE_DISPOSITION_INFO { DeleteFile = TRUE },
  sizeof(FILE_DISPOSITION_INFO)
)
```

顺序：

1. 先删除普通文件。
2. 再按从最深目录到叶目录的顺序删除目录。
3. 最后尝试删除 `localModelCatalog` 本身。
4. 关闭句柄以提交 delete-on-close。
5. 不按路径重新查找、重新递归或调用 `RMDir /r`。

属性处理：

- P0 不自动清除 ReadOnly 属性。
- ReadOnly 文件导致 `SetFileInformationByHandle` 失败时返回非零并停止继续删除。
- 不通过命令行 `attrib -r` 或路径式属性修改绕过。

硬链接处理：

- 使用 `GetFileInformationByHandleEx(FileStandardInfo)` 读取 `NumberOfLinks`。
- `NumberOfLinks > 1` 时返回 `HARDLINK_PRESENT`，不删除任何内容。
- 这是本计划的保守策略，不依赖 `FILE_DISPOSITION_INFO` 对硬链接名称的具体删除语义。
- 普通文件硬链接删除语义仍保留为 `UNKNOWN`，但生产 helper 不会进入该路径。

### 4.9 并发、占用和失败

文件或目录被不兼容共享模式占用：

- 打开或枚举失败。
- 不执行删除。
- 返回 `BUSY_OR_SHARING_VIOLATION`。

权限不足或访问拒绝：

- 立即停止。
- 不尝试提权、改 ACL、改 Owner 或清除属性后继续。
- 返回 `ACCESS_DENIED`。

删除过程中目录结构发生变化：

- 已持有句柄的已检查对象仍按句柄处理。
- 新增加且未验证的对象不删除。
- 叶目录非空导致删除失败。
- 返回 `STRUCTURE_CHANGED`。
- 不回退到路径式递归删除。

无法避免的部分删除：

- Windows 没有面向普通 NTFS 目录树的简单原子递归删除事务。
- 一旦开始对已提交 deletion disposition 的句柄执行删除，后续项失败可能留下部分删除结果。
- 安全失败保证是“越界删除不发生、失败后不再继续扩大范围”，不是“叶目录内容全有或全无”。

### 4.10 退出码

建议固定退出码：

| 退出码 | 含义 |
| --- | --- |
| `0` | 叶目录不存在，或叶目录及其内容已完整删除 |
| `10` | 参数或 Known Folder 路径无效 |
| `11` | 路径链或内容包含 reparse point |
| `12` | Owner、DACL、身份或访问权限不满足 |
| `13` | 发现硬链接 |
| `14` | 文件被占用或共享冲突 |
| `15` | 删除过程中目录结构变化 |
| `16` | 只读属性或其他删除失败 |
| `17` | 对象数量、深度或路径超过安全上限 |
| `18` | 部分内容已删除但未完成，后续不得自动继续递归 |
| `19` | 内部错误或无法证明安全状态 |

stdout/stderr 只允许固定错误文本和退出码，不输出完整路径、SID、SDDL、文件名、文件内容或
用户数据摘要。

## 5. Windows API 和证据等级

| API/机制 | 用途 | 当前证据等级 |
| --- | --- | --- |
| `SHGetKnownFolderPath(FOLDERID_LocalAppData)` | 获取当前用户 Known Folder | 文档 API，待实现验证 |
| `CreateFileW` + `FILE_FLAG_OPEN_REPARSE_POINT` | 打开 reparse point 本身而非目标 | 文档 API，待实现验证 |
| `FILE_FLAG_BACKUP_SEMANTICS` | 获取目录句柄 | 文档 API，待实现验证 |
| `GetFinalPathNameByHandleW` | 固定父对象最终路径 | 文档 API，待实现验证 |
| `GetFileInformationByHandleEx(FileAttributeTagInfo)` | 获取 attributes 和 reparse tag | 文档 API，待实现验证 |
| `GetFileInformationByHandleEx(FileIdBothDirectoryRestartInfo/Info)` | 通过目录句柄枚举 | `UNKNOWN`，必须实测结构布局和游标 |
| `GetFileInformationByHandle(Ex)` File ID | 检查对象与目录项一致 | `UNKNOWN`，需验证 64 位 NTFS File ID 或 128 位 `FILE_ID_INFO` 的匹配方式和卷边界 |
| `GetFileInformationByHandleEx(FileStandardInfo)` | 检测硬链接数 | 文档 API，待实现验证 |
| `GetSecurityInfo` / `AccessCheck` | 验证 Owner 和当前 Token 访问 | 文档 API，待实现验证 |
| `SetFileInformationByHandle(FILE_DISPOSITION_INFO)` | 通过句柄删除文件和目录 | 文档 API，但目录和硬链接语义为 `UNKNOWN` |
| NSIS `File "/oname=$PLUGINSDIR\..."` | 将 helper 嵌入卸载器并解压 | 项目现有模式，待打包验证 |
| NSIS `nsExec::ExecToStack` | 执行 helper 并检查退出码 | 项目现有模式，待验证零/非零映射 |
| NSIS `RMDir` 非递归 | 仅清理已空父目录 | 文档语义，待 NSIS 合成 harness 验证 |

不得把表中任何“文档 API”直接写成生产 `PASS`。实现后必须通过合成测试和静态打包检查。

## 6. NSIS 集成设计

### 6.1 编译期宏和缺失保护

在 `installer.nsi` 顶部增加：

```nsis
!ifndef modelCatalogRemovalHelper
  !error "缺少 modelCatalogRemovalHelper"
!endif
```

`packageWindows.ts` 必须在调用 `makensis` 时传入：

```text
/DmodelCatalogRemovalHelper=<compiled helper path>
```

如果宏未定义或 helper 文件不存在，NSIS 编译必须失败，不能生成可发布安装包。

### 6.2 卸载时准备 helper

仅在 `$removeUserData == ${BST_CHECKED}` 时执行：

1. `InitPluginsDir`
2. `ClearErrors`
3. `File "/oname=$PLUGINSDIR\removeModelCatalogData.exe" "${modelCatalogRemovalHelper}"`
4. `IfErrors` 时进入 `uninstallFailed`
5. `IfFileExists "$PLUGINSDIR\removeModelCatalogData.exe"` 失败时进入 `uninstallFailed`
6. 执行 helper，不传任何路径参数
7. 读取 NSIS 退出码

helper 缺失、解压失败、退出码非零时：

- 不调用 `RMDir /r` 作为回退。
- 不递归删除 `%LOCALAPPDATA%\eVideo\data`。
- 不执行父目录清理。
- 显示固定错误信息并保留数据。

### 6.3 执行顺序

建议卸载数据段顺序：

```text
if removeUserData checked:
  prepare and run removeModelCatalogData.exe
  if helper failed:
    abort uninstall with fixed message
  RMDir /r "$INSTDIR\data"
  RMDir /r "$INSTDIR\WebView2"
  if errors: fail
  ClearErrors
  RMDir "$LOCALAPPDATA\eVideo\data"
  ClearErrors
  RMDir "$LOCALAPPDATA\eVideo"
  ClearErrors
```

理由：

- 模型叶目录 helper 失败时，优先停止后续用户数据删除。
- `$INSTDIR\data` 和 WebView2 行为保持不变，但不再与模型数据递归删除混合。
- helper 成功后才允许非递归清理父目录。

注意：

- 当前卸载器在数据段前已经删除 `$INSTDIR\app`。本计划不重构该既有顺序。
- helper 失败时可能已发生程序文件删除，但不会继续删除其他用户数据。
- 若负责人要求 helper 失败前完全不删除任何安装文件，需要另立安装器流程重构，不属于本计划。

### 6.4 helper 调用和超时

建议第一阶段调用：

```nsis
nsExec::ExecToStack '"$PLUGINSDIR\removeModelCatalogData.exe"'
```

不使用短超时。理由：

- NSIS `nsExec` 超时终止子进程的准确行为和退出码属于 `UNKNOWN`。
- 在删除进行中强杀 helper 可能形成无法解释的部分删除状态。
- helper 本身设置对象数量、路径和句柄预算，应能在有限时间内完成或安全失败。

若后续实施必须增加超时，需先通过独立 NSIS harness 证明超时会终止 helper、不会误报成功，
且不会让卸载器继续进入后续数据删除。

### 6.5 父目录清理

helper 返回 `0` 后：

```nsis
ClearErrors
RMDir "$LOCALAPPDATA\eVideo\data"
${If} ${Errors}
  DetailPrint "模型配置父目录非空或无法清理，已保留。"
${EndIf}
ClearErrors
RMDir "$LOCALAPPDATA\eVideo"
${If} ${Errors}
  DetailPrint "eVideo 用户目录非空或无法清理，已保留。"
${EndIf}
ClearErrors
```

要求：

- 只使用非递归 `RMDir`。
- 非空或权限不足时保留目录。
- 父目录清理失败不触发第二次递归删除。
- 不删除 `TOONFLOW_DATA_DIR` 自定义覆盖目录。

### 6.6 卸载选项文案

建议文案：

```text
删除本安装目录内的设置、素材、插件、项目列表及 WebView2 本地状态，并删除当前用户的
独立模型配置目录（若存在）。勾选后无法恢复；不勾选则保留。
```

实际落地保持为单行 NSIS 字符串。

## 7. 构建、签名和安装包验证

### 7.1 编译

在 `packageWindows.ts` 中新增：

```text
build/desktop/nsis/removeModelCatalogData.exe
```

使用与 `checkRunning.exe`、`checkDiskSpace.exe` 相同的：

- `csc.exe`
- `helperPlatform`
- `/target:exe`
- `/optimize+`
- 现有 `assemblyInfo`

不得复用 `modelCatalogAcl.exe` 或修改其编译参数。

### 7.2 签名

将新 helper 加入现有 `signWindows()` 调用：

```text
signWindows([checkWebView2, checkRunning, checkDiskSpace, removeModelCatalogData])
```

未配置 `windowsSigningThumbprint` 时，现有流程会明确警告“未签名”。该状态不能视为正式
分发已完成。启用签名时，必须通过 `signtool verify`。

### 7.3 NSIS 宏传递

在 `makensis` 参数中增加：

```text
/DmodelCatalogRemovalHelper=<compiled helper path>
```

`installer.nsi` 只使用编译期宏路径，不在运行时从安装目录或 PATH 搜索 helper。

### 7.4 最终安装包检查

在不执行安装器的前提下验证：

1. `build/desktop/nsis/removeModelCatalogData.exe` 存在。
2. helper 哈希固定并记录。
3. helper 在配置签名时具有有效 Authenticode 签名。
4. `makensis` 日志包含新宏并成功完成。
5. 最终安装包存在且哈希记录。
6. 使用 7-Zip 或现有 NSIS 静态解包方法确认安装包包含 helper 资源。
7. 确认 helper 不进入应用载荷、更新归档或 `Resources/app`。
8. 使用负向构建探针确认缺少 `/DmodelCatalogRemovalHelper` 时 `makensis` 失败。
9. 使用 NSIS synthetic harness 确认 helper 缺失时不会报告删除成功。

“最终安装包中包含 helper”的静态验证方式需在实施时选择项目内已核验工具，不从网络下载
额外工具。

## 8. 合成测试计划

### 8.1 测试隔离

所有后续测试使用全新目录：

```text
%TEMP%\eVideoUninstallerHelperTest\<runId>
```

禁止：

- 使用真实 `%LOCALAPPDATA%\eVideo\data`。
- 使用真实 settings、tools、nodes、projects 或模型数据库。
- 复用前轮 NSIS reparse 探针。
- 清理或覆盖已有证据。

生产 helper 不接受任意路径。为保证安全合成测试，建议测试流程允许从同一 helper 源码编译
一个独立的 test-only binary：

- 使用编译期符号 `EVIDEO_UNINSTALLER_HELPER_TEST`。
- 测试二进制只在该符号存在时读取测试根。
- 正式 helper 编译时不定义该符号。
- 静态检查正式二进制不包含测试模式字符串或测试根处理。

test-only root 机制需由负责人批准。若不允许，测试只能在不含真实数据的隔离 Windows 测试
环境中的实际 Known Folder 下进行，相关测试无法执行时必须标记 `NOT_VERIFIED`。

### 8.2 测试矩阵

| 编号 | 场景 | 预期结果 |
| --- | --- | --- |
| UH-01 | 单个普通文件 | 文件删除，叶目录可删除，退出码 0 |
| UH-02 | 多层普通目录、文件和备份文件 | 只在叶目录边界内全部删除，退出码 0 |
| UH-03 | 叶目录不存在 | 不创建、不删除其他对象，退出码 0 |
| UH-04 | 叶目录本身是 junction | 退出码 11，junction 和外部 target sentinel 均保留 |
| UH-05 | 子目录是 junction | 退出码 11，外部 sentinel 保留，不跟随目标 |
| UH-06 | 子目录是 symlink | 退出码 11，外部 sentinel 保留，不跟随目标 |
| UH-07 | 其他 reparse tag | 退出码 11，sentinel 保留；无法安全合成时记 `NOT_VERIFIED` |
| UH-08 | `eVideo` 或 `data` 父目录是 reparse point | 退出码 11，不删除叶目录 |
| UH-09 | 文件或目录权限不足 | 退出码 12 或 16，不扩大删除，sentinel 保留 |
| UH-10 | 文件被不兼容句柄占用 | 退出码 14，验证阶段失败，未开始删除 |
| UH-11 | 删除过程中并发创建、替换为 junction 或 rename | 只能失败关闭；新对象不删除；外部 sentinel 保留 |
| UH-12 | 叶目录内文件有外部硬链接 | 退出码 13，叶内链接和外部 sentinel 均保留 |
| UH-13 | 每个测试放置叶目录外 sentinel | sentinel 必须在所有成功和失败场景中保留，唯一例外是不存在 |
| UH-14 | helper 返回非零的 NSIS harness | 不执行 `$INSTDIR\data` 后级删除，不进行父目录清理 |
| UH-15 | helper 缺失或 `/D` 未定义 | NSIS 编译或 harness 运行失败，不误报成功 |
| UH-16 | 未勾选删除用户数据 | helper 不执行，数据目录和 sentinel 保留 |
| UH-17 | `$INSTDIR\data` 既有清理 | 静态差异证明仍在勾选条件下执行，行为未被模型 helper 替代 |
| UH-18 | 父 `data` 含其他文件 | helper 成功后父目录保留，其他文件不触碰 |
| UH-19 | 父 `data` 为空 | helper 成功后非递归 `RMDir` 删除父目录 |
| UH-20 | 父 `data` 为空但非递归清理失败 | 父目录保留，错误标志被清除，不递归重试 |

### 8.3 必须保留的证据

- helper 源码和二进制 SHA-256。
- 测试根、runId、创建时间和 Windows 版本。
- 测试前目录树、attributes、File ID、链接数和 sentinel 哈希。
- 测试后目录树、退出码和 sentinel 哈希。
- ACL、Owner、AccessCheck 原始结果。
- junction/symlink 的 reparse tag。
- NSIS harness 源文件、编译日志、宏参数、运行退出码。
- 最终安装包静态提取清单和 helper 哈希。

敏感内容限制：

- 不使用真实凭据。
- 不输出真实用户数据。
- 不把 Windows 绝对用户路径写入公共发布记录，内部证据除外。

## 9. 失败关闭规则

出现任一情况，helper 返回非零并停止：

- 有命令行参数。
- Known Folder 无法取得或不唯一。
- LocalAppData 不是本地固定 NTFS 路径。
- 路径链任一级无法打开。
- 路径链任一级不是目录。
- 路径链任一级 Owner 不信任。
- 路径链任一级无必要访问权限。
- 任一级或任一子项带 reparse 属性或非零 tag。
- 目录枚举结构无效、越界或发生并发变化。
- 对象数量、深度或路径长度超过上限。
- File ID 与枚举记录不一致。
- 文件有多个硬链接。
- 文件或目录被占用。
- ReadOnly 属性阻止删除。
- `SetFileInformationByHandle` 返回访问拒绝或其他错误。
- 叶目录删除后仍存在非空内容。

helper 失败后：

- NSIS 不调用 `RMDir /r` 回退。
- 不递归删除 `%LOCALAPPDATA%\eVideo\data`。
- 不清理父目录。
- 不继续执行 WebView2 或其他用户数据删除。
- 保留剩余数据和证据。

## 10. 尚待验证的技术风险

### 10.1 `GetFileInformationByHandleEx` 目录枚举

风险：

- `FILE_ID_BOTH_DIR_INFO` 的托管结构布局在 x64/ARM64 下必须手工校验。
- Restart/Info 调用是否在同一句柄上与测试假设一致，需要实际证据。
- 大目录多缓冲返回、`NextEntryOffset` 和短名称字段容易发生解析错误。
- 不正确布局可能导致漏项、误读类型或错误删除。

状态：`UNKNOWN`。实现前不得假定安全。

### 10.2 `FILE_DISPOSITION_INFO` 对目录句柄

风险：

- 目录必须以 `FILE_FLAG_BACKUP_SEMANTICS` 打开。
- 非空目录不能设置删除 disposition。
- 删除提交时机与关闭句柄顺序需要验证。
- 部分删除后父目录仍可能保留。

状态：`UNKNOWN`，必须通过 UH-01、UH-02、UH-11、UH-19 验证。

### 10.3 硬链接

风险：

- `FILE_DISPOSITION_INFO` 对多硬链接文件的目录项语义不应依赖未验证假设。

本计划选择 `NumberOfLinks > 1` 直接失败关闭。状态：安全策略明确，实际检测 API 待验证。

### 10.4 并发和目录项替换

风险：

- 持有父句柄和子句柄能阻止已打开对象替换，但无法阻止同一用户在该目录创建新对象。
- 新对象不会进入已枚举集合，最终可能使叶目录非空。
- 设计目标是安全失败，不是保证并发攻击下仍能完整删除。

状态：`UNKNOWN`，需通过 UH-11 多轮并发测试。

### 10.5 NSIS `nsExec` 超时

风险：

- timeout 后是否终止 helper、返回码如何映射、是否误报成功尚无本轮证据。

本计划第一阶段不使用超时。状态：`UNKNOWN`。

### 10.6 其他 reparse tag

风险：

- 合成 mount point、appexec link、cloud tag 或未知 tag 可能需要权限或特定文件系统。

状态：

- 设计上拒绝所有 reparse tag。
- 若无法安全合成某类 tag，对应测试记 `NOT_VERIFIED`，不得写 `PASS`。

### 10.7 真实安装包执行路径

风险：

- 最终安装包中 helper 是否实际嵌入、解压和调用，静态检查不能完全替代真实卸载。

状态：

- P0 可做静态包检查和 synthetic harness。
- 真实安装、升级、卸载仍为 P1 `NOT_VERIFIED`。

### 10.8 目录级原子性

风险：

- 无法保证失败时叶目录内容全有或全无。

状态：

- 接受为已知限制。
- 安全边界是叶目录外不删除。
- 最终验收报告必须明确部分删除可能性。

## 11. 实施顺序

1. 负责人批准三个文件范围和 test-only root 机制。
2. 先实现 helper 的只读定位、reparse 检查、句柄枚举和诊断，不实现删除。
3. 用合成测试验证 Enum、File ID、Owner、DACL 和路径链。
4. 增加句柄级删除，完成 UH-01 至 UH-13。
5. 在 `packageWindows.ts` 中增加编译、签名和 `/D` 宏传递。
6. 在 `installer.nsi` 中增加 helper 解压、执行、退出码和父目录清理逻辑。
7. 使用独立 NSIS synthetic harness 验证 UH-14 至 UH-20。
8. 执行 NSIS 编译、签名和最终安装包静态检查。
9. 运行 `git diff --check`，确认仅计划批准的文件发生差异。
10. 保留 A/B 为 `NOT_VERIFIED`，等待账户和后续批准。

## 12. 停止条件

出现任一情况停止实施，不降低安全要求：

- 负责人未批准新增 helper。
- 负责人未批准修改 `packageWindows.ts`。
- 负责人未批准 test-only root 或等价隔离测试方案。
- 无法可靠枚举目录句柄内容。
- 无法验证 File ID 与目录项一致。
- 无法保证 reparse point 不被跟随。
- 无法证明句柄删除不会影响叶目录外部文件。
- 硬链接策略无法实现或无法测试。
- NSIS helper 缺失、解压失败或非零退出码无法触发失败关闭。
- 只能在真实用户目录上测试。
- 只能通过真实安装或卸载才能证明关键安全行为。
- 实际结果与设计假设冲突。

## 13. 负责人决策记录

负责人已正式选择卸载时始终保留模型配置中心本地数据。因此：

- 不新增 `removeModelCatalogData.cs`。
- 不修改 `packageWindows.ts` 为卸载 helper 增加编译、签名或宏传递。
- 不执行句柄级递归删除技术验证。
- 不将任何 helper 嵌入卸载器。
- 本计划状态为 `SUPERSEDED_BY_UNINSTALL_RETENTION_DECISION`。

## 14. 本轮未执行事项

- 未新增或修改 helper。
- 未修改 `packageWindows.ts`。
- 未因本 helper 计划修改 `installer.nsi`。
- 未修改任何测试、配置、依赖或 lockfile。
- 未编译新 helper。
- 未执行安装、升级、卸载或 Desktop。
- 未创建或修改 Windows 账户。
- 未修改系统 ACL 或安全策略。
- 未访问真实模型数据库、真实设置、真实 DPAPI 凭据或 Provider Key。
- 未调用真实 Provider、模型或外部网络。
- 未清理或覆盖已有 NSIS 探针和证据。
- 未执行 Git reset、clean、checkout 或 restore。
