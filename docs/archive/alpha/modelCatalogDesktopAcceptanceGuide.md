# eVideo 模型配置中心正式桌面人工验收指南

任务编号：`MFC-DESKTOP-ACCEPTANCE-PREP-01`

准备日期：2026-12-09（Asia/Shanghai）

依据：

- `docs/modelCatalogFoundationCompletionReport.md`
- `docs/modelCatalogCapabilityGapAudit.md`
- 当前工作区源码、安装脚本及已有构建产物

当前状态：

`MODEL_CATALOG_DESKTOP_ACCEPTANCE_READY_AFTER_ACL_FIX`

结论先行：`TOONFLOW_DATA_DIR` 自定义目录的历史 ACL 失败已修复并重新打包。新 helper 保留 ReparsePoint、自定义根目录 DACL 和危险祖先检查，只把盘符根目录识别为操作系统信任边界。新的未签名 Windows x64 离线安装包已生成，可用于人工复验。

### 0. 2026-12-09 人工验收故障复核

实际表现：

```text
模型配置目录安全检查失败，模型配置中心暂不可用。
```

实际运行环境：

- 启动入口：`%LOCALAPPDATA%\local.evideo.desktop\stable\app\Resources\app\startupLauncher.exe`
- 隔离目录：`%LOCALAPPDATA%\eVideoAcceptance\20261209-173216-a2c4cbe52f0e4582af0a48360a3e4560`
- 模型目录：`<隔离目录>\localModelCatalog`
- 模型目录状态：尚未创建

根因：

1. 设置 `TOONFLOW_DATA_DIR` 后，ACL 使用 `custom` 范围。
2. `checkCustomParent()` 从隔离根目录一路检查到盘符根目录。
3. 本机 `C:\` 存在非白名单主体的危险 Allow ACE：

```text
NT AUTHORITY\Authenticated Users: Modify, Synchronize
NT AUTHORITY\Authenticated Users: CreateDirectories, Synchronize
BUILTIN\Users: FullControl
```

4. ACL helper 只允许当前用户、SYSTEM、Administrators，并把这些写权限视为危险权限。
5. 因此 helper 在创建 `localModelCatalog` 前以 `CATALOG_CUSTOM_PARENT_UNSAFE` 失败关闭。

这不是 SQLite 损坏、Schema 迁移失败、DPAPI 解密失败或模型数据格式错误。失败发生在模型存储初始化之前。

当前处理原则：

- 不得修改 `C:\`、`D:\`、`E:\` 或其他共享祖先目录 ACL 来绕过检查。
- 不得用管理员权限规避检查。
- 保留自定义根目录及盘符根以下祖先的 DACL 检查。
- 继续拒绝 ReparsePoint、公共可写父目录和不专用模型目录。

修复结果：

- 修改 `modelCatalogAcl.cs`：祖先链检查在盘符根目录处停止，盘符根不再作为应用 ACL 失败点。
- 正常隔离目录验证：`CATALOG_CUSTOM_PARENT_UNSAFE` 不再出现，`localModelCatalog` 创建成功。
- 负向验证：合成父目录显式授予 `Authenticated Users: Modify` 时，仍返回 `CATALOG_CUSTOM_PARENT_UNSAFE`，且不创建模型目录。
- 保护 DACL 验证：`localModelCatalog` 为受保护 DACL，仅当前用户、SYSTEM、Administrators 拥有 FullControl。

新安装包：

```text
toonflow\build\desktop\artifacts\eVideo-0.1.2-Offline-Setup.exe
```

- 大小：445,480,700 bytes
- SHA256：`D9E395B2B7390743314EB7F861DBFC83C3D829AE9981DCE0619FF08B38EAAE63`
- 构建 hash：`v9f9skutew7c`
- 签名状态：`NotSigned`

## 1. 审计范围及环境

### 1.1 环境

- 工作目录：`E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product`
- 分支：`codex/eVideo-V0.1.0.0`
- HEAD：`8ccaf94c92a19f1fd054f65074c3a1caedc9f9fc`
- 产品入口：`toonflow/`
- 锁定包管理版本：`bun@1.4.3`
- 目标平台：Windows x64

### 1.2 本轮边界

本指南最初用于验收准备。2026-12-09 人工验收发现自定义目录 ACL 缺陷后，补充修改了 `modelCatalogAcl.cs` 并重新打包；未修改 SQLite 数据、DPAPI 凭据、真实用户模型目录、安装程序安全策略或系统 ACL，未调用真实供应商 API。

本指南用于准备人工验收，不代表功能已验收通过。源码证明、自动化测试、桌面安装态人工操作必须分别记录，不能互相替代。

## 2. 工作区保护记录

准备本指南前的工作区状态：

- 已修改未暂存：23 个
- 已暂存：0 个
- 未跟踪：29 个
- 未跟踪/修改合计：52 个

本轮保留全部未提交修改，未执行 `git reset`、`git checkout`、清理文件、切换分支、数据库迁移或真实数据访问。

正式验收开始前仍须重新记录一次 `git status`，确认负责人审阅的源码与待验收安装包来自同一基线。

## 3. 构建与可验收性门禁

### 3.1 当前检查结果

| 检查项 | 状态 | 说明 |
| --- | --- | --- |
| Web TypeScript 检查 | PASS | 使用锁定 Bun `1.4.3` |
| Server TypeScript 检查 | PASS | 使用锁定 Bun `1.4.3` |
| Desktop TypeScript 检查 | PASS | 使用锁定 Bun `1.4.3` |
| 模型目录现有测试 | PASS | 29 pass / 0 fail / 151 expect |
| Web 构建 | PASS | `build/web/index.html` 为 2026-12-09 17:17:05 |
| Server 构建 | PASS | `build/server/index.js` 为 2026-12-09 17:07:39 |
| Windows 桌面安装包 | PASS | `eVideo-0.1.2-Offline-Setup.exe`，2026-12-09 18:00:01 |

安装包构建 hash：`v9f9skutew7c`。payload 内 `modelCatalogAcl.exe` SHA256 与构建 helper 一致。

### 3.2 本次人工验收安装包

使用以下文件：

```text
toonflow/build/desktop/artifacts/eVideo-0.1.2-Offline-Setup.exe
```

包信息：

- 时间：2026-12-09 18:00:01
- 大小：445,480,700 bytes
- SHA256：`D9E395B2B7390743314EB7F861DBFC83C3D829AE9981DCE0619FF08B38EAAE63`
- 签名状态：`NotSigned`

不得使用 2026-12-09 13:22:00 的旧 `eVideo-Setup.exe` 作为正式安装包。

### 3.3 桌面构建结果

构建使用：

```text
包管理：Bun 1.4.3
Electrobun 内置运行时：Bun 1.4.4
安装器：NSIS 3.13
```

Electrobun 应用包、离线依赖、NSIS 安装器均已成功生成。离线安装器压缩阶段处理约 550 MB 数据，因此完整打包耗时会明显长于一般代码构建。

### 3.4 构建门禁

只有以下条件全部满足才可开始桌面验收：

- 安装包构建时间晚于本轮全部相关源码修改。
- 安装包由锁定或负责人明确批准的工具链构建。
- 安装包 SHA256 已写入验收记录。
- 负责人确认安装包与待验收源码对应。
- 安装包未使用 2026-12-09 13:22 的旧 `eVideo-Setup.exe`。

## 4. 桌面启动方式与数据目录

### 4.1 安装目录与启动入口

默认安装目录：

```text
%LOCALAPPDATA%\local.evideo.desktop\stable
```

安装后正常启动入口：

```text
%LOCALAPPDATA%\local.evideo.desktop\stable\app\Resources\app\startupLauncher.exe
```

不要使用安装完成页的“立即打开 eVideo”进入隔离验收，因为该启动方式不会继承临时注入的 `TOONFLOW_DATA_DIR`。

### 4.2 默认数据目录

未设置 `TOONFLOW_DATA_DIR` 时：

| 数据类型 | 路径 |
| --- | --- |
| 服务数据 | `<安装目录>\data` |
| Windows 模型目录数据根 | `%LOCALAPPDATA%\eVideo\data` |
| 模型 SQLite | `%LOCALAPPDATA%\eVideo\data\localModelCatalog\modelCatalog.sqlite` |

默认模式下，安装目录下旧模型目录可作为既有迁移来源；真实用户数据不得用于本轮人工验收。

### 4.3 隔离覆盖目录

设置绝对路径 `TOONFLOW_DATA_DIR` 后：

| 数据类型 | 路径 |
| --- | --- |
| 服务数据 | `<TOONFLOW_DATA_DIR>` |
| Windows 模型目录数据根 | `<TOONFLOW_DATA_DIR>` |
| 模型目录 | `<TOONFLOW_DATA_DIR>\localModelCatalog` |
| 模型 SQLite | `<TOONFLOW_DATA_DIR>\localModelCatalog\modelCatalog.sqlite` |
| 迁移/备份 | `<TOONFLOW_DATA_DIR>\localModelCatalog\backups` |

自定义覆盖模式下：

- `legacyCatalogDirectory` 被禁用，不会自动从安装目录导入旧模型目录。
- ACL 使用 `custom` 模式。
- 模型目录仅应包含 SQLite、WAL/SHM、迁移收据和允许的备份内容。

不要使用 `toonflow/apps/desktop/scripts/build.ts` 的 `dev` 模式做正式验收。该模式会把 `TOONFLOW_DATA_DIR` 强制指向仓库 `toonflow/data`，不符合隔离验收要求。

### 4.4 隔离启动方式

安装新离线包后关闭所有 eVideo 窗口，再执行：

```powershell
$installDir = Join-Path $env:LOCALAPPDATA "local.evideo.desktop\stable"
$launcher = Join-Path $installDir "app\Resources\app\startupLauncher.exe"
$acceptanceRoot = Join-Path $env:LOCALAPPDATA ("eVideoAcceptance\" + (Get-Date -Format "yyyyMMdd-HHmmss") + "-" + [guid]::NewGuid().ToString("N"))

New-Item -ItemType Directory -Path $acceptanceRoot -Force | Out-Null
$previous = $env:TOONFLOW_DATA_DIR
try {
  $env:TOONFLOW_DATA_DIR = $acceptanceRoot
  Start-Process -FilePath $launcher -WorkingDirectory (Split-Path -LiteralPath $launcher)
} finally {
  if ($null -eq $previous) { Remove-Item Env:TOONFLOW_DATA_DIR -ErrorAction SilentlyContinue }
  else { $env:TOONFLOW_DATA_DIR = $previous }
}
Write-Host "验收数据目录：$acceptanceRoot"
```

预期模型目录：

```text
<验收数据目录>\localModelCatalog\modelCatalog.sqlite
```

不得把 Isolation 目录放在安装目录内部，不得使用 Junction、符号链接、网络路径或公共可写目录。

## 5. 合成 API Key 与安全操作矩阵

### 5.1 合成 Key

只使用明显非真实的合成字符串，例如：

```text
evideo-synthetic-openai-not-a-real-key-20261209
evideo-synthetic-kling-not-a-real-key-20261209
```

禁止：

- 输入真实 API Key。
- 从旧数据库、环境变量或凭据管理器复制真实 Key。
- 记录页面密码框中的值。
- 读取、打印、复制或解密 SQLite 中的 DPAPI 密文。

### 5.2 OpenAI Compatible 安全验收

适用协议：

- OpenAI Chat Completions
- OpenAI Responses
- Anthropic Messages

建议只选一个协议做主流程，另一个协议做快速回归：

1. 打开“设置” → “模型” → “模型连接”。
2. 点击“新增连接”。
3. 协议选择 OpenAI Chat Completions。
4. 连接名称填写“验收 OpenAI Synthetic”。
5. Endpoint 使用保留测试域名，例如 `https://provider.example.test/v1`。
6. API Key 选择“设置新密钥”，输入合成 Key。
7. 点击“测试连接”。
8. 点击“发现模型”。
9. 勾选合成发现模型并保存连接。

预期：

- 测试成功提示为“本机模拟检查通过，未访问真实服务”。
- 连接状态显示“模拟通过”，不能显示为真实供应商连接成功。
- 发现提示为“本机模拟发现到 1 个模型”。
- 模型保存成功后出现在“模型目录”。
- 发现失败或取消时，已填写的连接信息不应被清空。
- 不选发现模型时仍能只保存连接。

OpenAI Synthetic 调用链：

```text
providerDrawer
  -> catalogPreview
  -> modelCatalogBridge
  -> modelCatalogLoopback
  -> Bun.serve(hostname: "127.0.0.1", port: 0)
  -> fetch(server.url)
```

该路径不使用用户 Endpoint、API Key 或自定义请求头。回环服务器只监听本机随机端口，并在单次检查结束后关闭。

### 5.3 OpenAI Compatible 功能验收

至少验证：

| 项目 | 操作 | 预期 |
| --- | --- | --- |
| 自动发现保存 | 合成发现后保存连接 | 模型进入目录 |
| 手动添加 | 模型目录 → 新增模型，选择同一连接 | 可手动填写 Model ID 并保存 |
| 多 Chat 模型 | 同一连接再添加第二个 Chat 模型 | 两个模型可同时存在 |
| 重新加载 | 关闭应用，用同一隔离目录重启 | 连接和模型仍存在 |
| 编辑 | 修改模型显示名并保存 | 保存后刷新仍保留 |
| 启停 | 切换模型状态 | 状态保存且重新加载后一致 |
| 默认模型 | 设置 Chat 默认模型 | 刷新/重启后仍保留 |
| 归档 | 归档模型或连接 | 从新任务可选范围移除，历史记录不静默改写 |

### 5.4 Kling 安全验收

允许的操作：

1. 新建 Kling 连接。
2. 确认 Endpoint 固定为北京官方地址且只读。
3. 设置合成 Kling Key。
4. 点击“发现模型”。
5. 保存连接。
6. 在连接行点击“添加模型”。
7. 切换 Image / Video。
8. 选择 Kling 内置模型并保存。

预期：

- 发现提示为“内置目录读取到 9 个模型”。
- 内置目录来源显示为 `builtin`，不能显示为真实网络发现。
- 同一 Kling Connection 可添加多个 Video、多个 Image，以及 Image/Video 混合模型。
- 至少验证：
  - `Kling 4.0 Video`
  - `Kling Image 4.0`
  - `Kling Image 3.0`
  - `Kling 3.0 Video`
- 可选验证完整 9 模型矩阵。
- 已添加的同能力模型不再重复添加；相同官方 Model ID 可用于不同能力。
- 连接行“模型数量”与实际目录数量一致。

### 5.5 Kling 禁止误点项

以下操作在本次人工验收中一律禁止：

| 禁止操作 | 原因 |
| --- | --- |
| Kling 连接行“测试连接” | 发起真实外网连接测试 |
| Kling 编辑抽屉“测试连接” | 发起真实外网连接测试 |
| Kling 连接行“任务测试” | 打开真实任务链路 |
| “提交真实生成” | 可能创建真实付费任务 |
| “查询任务” | 访问真实 Kling 任务接口 |
| “保存到素材库”后的真实结果链路 | 本轮不验证真实媒体 |
| 任何“重试提交”或历史任务恢复 | 可能重复提交或访问真实服务 |

Kling 真实连接测试实际请求边界：

```text
GET https://api-beijing.klingai.com/tasks?external_task_ids=evideo-connection-probe
Authorization: Bearer <已设置的 Kling Key>
```

即使使用合成 Key，该操作仍会访问外网并可能返回 401/403。本次验收禁止点击。

## 6. 网络调用边界确认

### 6.1 OpenAI Synthetic

结论：不会访问外网。

证据：

- `modelCatalogLoopback.ts` 使用 `Bun.serve({ hostname: "127.0.0.1", port: 0 })`。
- 发现与测试只 `fetch` 当前回环服务器 URL。
- 请求地址、提示词、请求头和负载由宿主生成。
- 不使用连接表单中的 Endpoint、Key 或自定义请求头。
- 测试设置 `redirect: "error"`，不会跟随重定向。

### 6.2 Kling 内置模型目录

结论：不会访问外网。

证据：

- `modelCatalogBridge.ts` 对 `protocolId === "kling-video"` 且 `action === "discover"` 直接返回 `klingReadyCatalogModels()`。
- 该路径只读取 `klingCatalog.ts` 中的静态模型定义。
- 不调用 `fetch`，不访问 Endpoint。
- 首次打开模型目录可能初始化隔离 SQLite、ACL 和 DPAPI 状态，但不涉及供应商网络。

### 6.3 Kling 连接测试

结论：真实外网调用边界。

证据：

- `modelCatalogBridge.ts` 对 Kling `action === "test"` 返回 `source: "real"`。
- `testLocalMediaProvider()` 校验 Endpoint 必须为 `https://api-beijing.klingai.com/`。
- 该函数请求 `/tasks?external_task_ids=evideo-connection-probe`。
- 连接测试不会创建生成任务，但会携带 Key 访问真实 Kling 主机。

### 6.4 Kling 任务测试

结论：真实外网调用，且“提交真实生成”可能产生费用。

本次不验证、不点击、不执行。

## 7. Endpoint 与 Kling 连接配置关系

当前 Kling Connection 只接受：

```text
https://api-beijing.klingai.com/
```

页面中该字段只读，不允许配置：

- 新加坡 Endpoint
- 自定义代理
- 私网地址
- 其他区域域名
- 带用户名、密码、查询串或片段的 URL

Endpoint 是 Connection 级固定 API 根地址。不同模型使用相对任务路径，例如：

```text
/image-generation/kling-4.0
/text-to-video/kling-4.0
/image-to-video/kling-4.0
/omni-video/kling-4.0
/tasks
```

模型能力、版本和任务入口由 Model/Profile 决定，不应通过新增多个 Connection 模拟不同任务入口。

如果页面显示 Endpoint 校验失败，应停止验收并记录错误，不得修改 SQLite、ACL helper 或绕过 Endpoint 白名单。

## 8. 旧 Kling Video 配置兼容性

### 8.1 已确认的配置层兼容

现有 V1 迁移逻辑支持：

- Kling 连接、模型 ID、显示名和启用状态保留。
- 旧 Adapter `kling-video-omni` 映射为 `klingVideoOmni` Profile。
- 旧 Kling 模型只允许 Video 能力。
- 旧 Key 索引迁移为不透明 DPAPI 密文，不在迁移中解密或记录明文。
- 迁移前创建备份，失败时保留原行。

现有自动化测试覆盖了合成 V1 数据的迁移、备份、默认引用和旧 Adapter 解析。

### 8.2 隔离验证方式

不得读取真实旧数据库。需要验证时，应由负责人提供或现场生成合成 V1 SQLite，并只放入：

```text
<TOONFLOW_DATA_DIR>\localModelCatalog\modelCatalog.sqlite
```

启动应用后应验证：

- V1 Schema 自动迁移为 V2。
- 迁移前备份写入 `<TOONFLOW_DATA_DIR>\localModelCatalog\backups`。
- 旧连接、模型 ID、显示名、启用状态和默认引用按预期保留或按规则清除。
- 旧 Key 状态显示为“保留已保护的密钥”或明确“不可用”，页面不重新显示明文。
- 改写后再次启动仍可读取 V2。

### 8.3 当前限制

旧 Kling Video 的“模型目录迁入和配置读取”只能依据源码和已有合成测试确认；完整安装态迁移行为仍为 `NOT_VERIFIED`。

旧 Kling Video 的“真实任务执行兼容”在本轮范围外，且未调用真实 API。

静态检查还发现一个需要在后续验收前单独关注的风险：旧迁移 Profile 为 `klingVideoOmni`，但当前 `klingCatalogModelByProfile("klingVideoOmni", "video")` 返回空。旧配置虽然能解析到旧 Adapter 注册项，但媒体适配器定义查找可能无法映射到可执行模型。该问题不在本轮修复，须由负责人决定是否在正式验收前补充隔离验证和修复。

## 9. SQLite、DPAPI 和 ACL 隔离

### 9.1 SQLite

所有验收数据必须只位于：

```text
<TOONFLOW_DATA_DIR>\localModelCatalog\modelCatalog.sqlite
<TOONFLOW_DATA_DIR>\localModelCatalog\modelCatalog.sqlite-wal
<TOONFLOW_DATA_DIR>\localModelCatalog\modelCatalog.sqlite-shm
```

禁止：

- 打开或复制默认用户模型数据库。
- 对真实数据库执行查询、迁移、修复或清理。
- 将真实数据库放入隔离目录做兼容测试。
- 在 `localModelCatalog` 中预放日志、脚本、测试程序或无关文件。

### 9.2 DPAPI

模型 Key 使用 Windows 当前用户范围 DPAPI，参数为 `UI_FORBIDDEN`，不是机器级密钥。

验收预期：

- 保存合成 Key 后，页面只显示“保留已保护的密钥”。
- 关闭并以同一 Windows 用户重新启动后，Key 仍可用。
- 不读取、不显示、不记录、不复制密文。
- 不把隔离 SQLite 视为可跨用户、跨机器解密的数据包。
- 换 Windows 用户后显示“不可用”属于预期安全边界，不是验收失败。

### 9.3 ACL

当前 `TOONFLOW_DATA_DIR` 自定义数据目录使用 `custom` 范围：

- 检查隔离根目录及祖先。
- 拒绝 ReparsePoint。
- 初始化 `<root>\localModelCatalog` 和 `<root>\localModelCatalog\backups`。
- 模型目录 ACL 仅保留当前用户、SYSTEM、Administrators。
- 模型目录内只允许已知 SQLite、WAL/SHM、迁移收据、迁移临时项和备份文件。
- 安全检查失败时 fail-closed，模型配置中心不可用。

2026-12-09 已修复盘符根误判：祖先 DACL 检查到盘符根目录前停止，盘符根作为操作系统信任边界处理。修复后普通隔离目录可创建受保护模型目录；显式公共可写父目录仍会失败关闭。

应用关闭后可只读检查 ACL：

```powershell
$catalog = Join-Path $acceptanceRoot "localModelCatalog"
if (-not (Test-Path -LiteralPath $catalog -PathType Container)) {
  throw "未找到隔离模型目录：$catalog"
}

$acl = Get-Acl -LiteralPath $catalog
$acl.Access |
  Select-Object IdentityReference, FileSystemRights, AccessControlType, IsInherited |
  Format-Table -AutoSize

$acl.AreAccessRulesProtected
```

预期：

- `AreAccessRulesProtected` 为 `True`。
- 有效允许项只属于当前用户、SYSTEM、Administrators。
- 如果应用提示“模型配置目录安全检查失败”，停止验收并保留现场；不得放宽 ACL 或修改 helper。

### 9.4 清理

验收完成后先关闭应用，再保留整个隔离根目录作为证据。是否归档或删除由负责人决定；不得清理默认模型目录或安装目录中的真实数据。

## 10. 人工验收操作清单

| 编号 | 验收项 | 操作 | 状态 |
| --- | --- | --- | --- |
| D01 | 可信安装包 | 核对路径、时间、SHA256、源码基线 | PENDING |
| D02 | 隔离环境启动 | 使用新的 `TOONFLOW_DATA_DIR` 隔离目录启动 | PENDING |
| D03 | OpenAI Synthetic 测试 | 合成 Key + 测试连接 | PENDING |
| D04 | OpenAI Synthetic 发现 | 发现并保存模型 | PENDING |
| D05 | OpenAI 手动添加 | 手动填写 Model ID 添加 Chat 模型 | PENDING |
| D06 | 同一连接多 Chat 模型 | 添加第二个 Chat 模型 | PENDING |
| D07 | OpenAI 重载持久化 | 关闭后复用同一隔离目录重启 | PENDING |
| D08 | Kling 内置发现 | 发现 9 个内置模型 | PENDING |
| D09 | Kling Image 添加 | 同一连接添加 Image 模型 | PENDING |
| D10 | Kling Video 添加 | 同一连接添加 Video 模型 | PENDING |
| D11 | Kling 混合共存 | Image 与 Video 同时显示 | PENDING |
| D12 | Adapter Profile | 核对每个模型能力/Profile 展示正确 | PENDING |
| D13 | 模型编辑 | 修改显示名或参数并重载 | PENDING |
| D14 | 模型启停 | 切换启用状态并重载 | PENDING |
| D15 | 模型归档 | 归档后确认新任务范围变化 | PENDING |
| D16 | 默认模型 | 设置 Chat/Image/Video 默认项并重载 | PENDING |
| D17 | SQLite 隔离 | 只检查隔离根目录中的数据库文件 | PENDING |
| D18 | DPAPI 隔离 | 合成 Key 状态与同用户重启 | PENDING |
| D19 | ACL 隔离 | 检查 `localModelCatalog` ACL | PENDING |
| D20 | 旧 Kling 配置 | 仅用合成 V1 数据验证迁移 | NOT_VERIFIED |
| D21 | 旧 Kling 执行 | 本轮禁止真实调用 | NOT_VERIFIED |

状态只能填写：

- `PASS`
- `FAIL`
- `BLOCKED`
- `NOT_VERIFIED`

不能因为自动化测试通过、TypeScript 检查通过或 Web/Server 构建通过而填写桌面人工项 `PASS`。

## 11. 证据记录模板

正式验收时记录：

```text
验收日期：
验收人员：
Windows 版本：
当前 Windows 用户：
Git HEAD：
工作树状态摘要：
待验收安装包：
安装包 SHA256：
安装时间：
安装目录：
TOONFLOW_DATA_DIR：
应用版本/构建 hash：

D01：
D02：
D03：
D04：
D05：
D06：
D07：
D08：
D09：
D10：
D11：
D12：
D13：
D14：
D15：
D16：
D17：
D18：
D19：
D20：
D21：

异常与截图：
Kling 禁止项是否被点击：
是否发生外网请求：
是否有真实 Key、真实数据库或真实媒体接触：
负责人结论：
```

证据中禁止包含：

- API Key 明文
- DPAPI 密文
- 真实用户数据库内容
- 真实媒体或付费任务标识

## 12. 停止与中止条件

出现以下任一情况立即停止验收：

- 安装包时间早于当前相关源码。
- 安装包 SHA256 与负责人确认值不一致。
- 无法确认应用实际使用本次指定的 `TOONFLOW_DATA_DIR`。
- 发现应用把本次验收数据写入真实用户的默认 `%LOCALAPPDATA%\eVideo\data`。
- 再次出现 `CATALOG_CUSTOM_PARENT_UNSAFE` 或同等的模型配置目录安全错误。
- 隔离目录包含 ReparsePoint、意外文件或共享可写 ACL。
- 误点 Kling“测试连接”并发生外网访问。
- 打开 Kling 任务测试后发生真实请求。
- 页面要求输入真实 Key、真实数据库或真实媒体。
- ACL/DPAPI 初始化失败。

一旦中止，保留应用窗口、隔离目录、安装包 hash 和操作时间，不自行清理或修复真实数据。

## 13. 当前结论

### 13.1 是否可开始正式桌面验收

可以。ACL 自定义目录修复已通过正常路径和公共可写父目录负向验证，新的 Windows x64 离线安装包已生成。

### 13.2 当前实施代码是否完成必要构建

Web、Server、Desktop 类型检查和模型目录测试已通过。Electrobun 应用包、离线依赖和 NSIS 安装器均已完成构建；安装包 hash 为 `v9f9skutew7c`。

### 13.3 当前最安全的验收路径

1. 安装 `eVideo-0.1.2-Offline-Setup.exe`。
2. 关闭所有 eVideo 进程。
3. 按第 4.4 节使用新的绝对 `TOONFLOW_DATA_DIR` 启动。
4. 打开模型配置中心，确认不再出现“模型配置目录安全检查失败”。
5. 只执行 OpenAI Synthetic、Kling 内置目录和模型目录管理操作。
6. 严禁点击 Kling 真实连接测试和任务测试。
7. 关闭应用后检查隔离 SQLite、DPAPI 状态指示和 `localModelCatalog` ACL。
8. 保留证据，等待负责人独立审阅和人工验收结论。

当前状态保持：

`MODEL_CATALOG_DESKTOP_ACCEPTANCE_READY_AFTER_ACL_FIX`
