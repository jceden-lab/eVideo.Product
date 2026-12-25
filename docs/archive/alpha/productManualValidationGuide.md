# eVideo 正式产品人工验证手册

任务编号：`MANUAL-VALIDATION-01`

准备日期：2026-12-09（Asia/Shanghai）

当前准备状态：`PRODUCT_MANUAL_VALIDATION_READY_AFTER_MODEL_CATALOG_FIX`

本文用于负责人执行正式产品人工验证。准备阶段只完成源码、现有产品文档、当前安装态界面和制品基线核对，不代表任何功能已经通过人工验收。

> 2026-12-09 复核与修复更新：旧安装版 `v9f9skutew7c` 未读取当前 `manual-test-profile.json`。已使用当前源码重新构建并覆盖安装为 `194gmjqdj52lf`。新正式应用实测显示配置中的“王天古”资料。问题处理记录见 `MVAL-20261209-001`。

> 2026-12-09 模型中心复核更新：默认数据根中的 `manual-test-profile.json` 曾使 ACL helper 返回 `CATALOG_DEFAULT_PARENT_NOT_DEDICATED`。现已只放行该精确文件名，重新构建并默认启动验证，模型连接、模型目录和默认模型页面均可正常读取。问题记录见 `MVAL-20261209-002`。

## 1. 结论与使用方式

- 当前正式桌面版本为 `0.1.2`，构建标识为 `e46oprgy98gu`。
- 当前安装目录为 `%LOCALAPPDATA%\local.evideo.desktop\stable`。
- 当前 Windows 本地展示资料配置存在且已启用，头像类型为 `initial`；不得在证据中记录配置里的姓名、邮箱等非必要个人信息。
- 当前模型配置中心数据位于 `%LOCALAPPDATA%\eVideo\data\localModelCatalog`；本轮只允许通过正式 UI 查看，不得读取、导出、复制或记录真实密钥、DPAPI 密文或完整数据库内容。
- 所有写操作、重启持久化、异常恢复和破坏性边界测试必须使用新的隔离 `TOONFLOW_DATA_DIR`。
- 真实 Provider 网络调用、真实图片或视频生成、真实用户素材外发和供应商费用均未授权。

执行者应按本文顺序逐项操作。每项只能记录以下结果：

| 结果 | 含义 |
| --- | --- |
| `PASS` | 实际结果完全符合预期，证据已保存 |
| `FAIL` | 已按步骤执行，实际结果不符合预期 |
| `BLOCKED` | 因环境、权限、审批、缺失夹具或外部依赖无法执行 |
| `NOT_IMPLEMENTED` | 当前产品没有该能力，不得虚构替代步骤或计为通过 |

每发现一个问题，先在[问题日志](productManualValidationIssueLog.md)登记，再决定是否继续。不得在人工验证过程中直接修改源码。

## 2. 基线与环境

### 2.1 当前制品基线

| 项目 | 当前值 |
| --- | --- |
| 分支 | `codex/eVideo-V0.1.0.0` |
| 源码 HEAD | `8ccaf94c92a19f1fd054f65074c3a1caedc9f9fc` |
| 工作树基线 | 准备前已有 61 项修改/未跟踪内容；本任务只新增 2 份文档，未改源码 |
| 产品版本 | `0.1.2` |
| 构建标识 | `e46oprgy98gu` |
| 安装身份 | `local.evideo.desktop` |
| 安装目录 | `%LOCALAPPDATA%\local.evideo.desktop\stable` |
| 安装版启动器 | `%LOCALAPPDATA%\local.evideo.desktop\stable\app\Resources\app\startupLauncher.exe` |
| 离线安装包 | `toonflow\build\desktop\artifacts\eVideo-0.1.2-Offline-Setup.exe` |
| 安装包大小 | `445462843` bytes |
| 安装包 SHA-256 | `C7B6017151A8F5CD21A82B4BDCC246FB3E8BF6A634D295967457C673EB5F431B` |
| 安装包签名 | `NotSigned` |
| 当前安装态门禁 | `PASS`：`e46oprgy98gu` 已包含 `manual-test-profile` 加载逻辑并实际显示配置资料 |
| 模型中心默认启动门禁 | `PASS`：默认数据根中的精确资料文件已放行，现有模型配置正常读取 |
| 回滚包 | `%LOCALAPPDATA%\eVideoRollback\20261209-232915\eVideo-0.1.2-Offline-Setup.previous-194gmjqdj52lf.exe` |

当前工作树不是干净状态，因此 HEAD 不能单独证明安装包与全部待验收源代码一致。正式验证开始前，负责人还必须确认安装包构建 `e46oprgy98gu` 与已审阅的实际工作树内容对应；无法确认时登记为基线阻断。

正式验证开始前由负责人再次核对：

1. 安装包路径、大小与 SHA-256 和上表一致。
2. 实际启动窗口显示 `eVideo v0.1.2`。
3. 页面 URL 的构建标识为 `e46oprgy98gu`。
4. 记录验证机器类型：`开发机` 或 `干净机`；不得用开发机结果代替干净机安装结果。
5. 如安装包、源码或安装态版本不一致，停止验证并登记 `P0` 基线不一致问题。

### 2.2 当前本地资料与模型配置

当前本地展示资料：

```text
%LOCALAPPDATA%\eVideo\data\manual-test-profile.json
```

准备阶段已确认该文件存在、`enabled=true`、使用首字头像；没有读取或输出其中的姓名和邮箱。

当前模型配置中心：

```text
%LOCALAPPDATA%\eVideo\data\localModelCatalog\modelCatalog.sqlite
```

准备阶段只确认目录和 SQLite/WAL/SHM 存在，没有读取 `config`、`keys` 或 DPAPI 密文。

当前配置必须按“只读核对”处理：

- 只通过正式 UI 查看连接名称、协议、模型名称、能力、启用状态和凭据状态。
- 不点击真实连接测试、真实发现、任务测试、提交生成、查询任务或重试。
- 不修改、归档或重新保存当前真实模型配置。
- 不对当前 SQLite 执行迁移、修复、查询脚本、复制或备份。
- 需要写操作时，切换到第 2.3 节的隔离运行，并使用合成配置。

### 2.3 两类运行方式

#### A. 当前配置只读核对

用途：

- 核对当前本地用户资料是否正确展示。
- 核对当前模型配置中心是否可读取、连接与模型摘要是否合理。
- 核对当前安装版的正式 UI、版本和本地数据入口。

限制：

- 不保存任何设置或模型变更。
- 不点击任何可能出网的按钮。
- 不读取或记录 API Key。

#### B. 隔离配置执行

所有写操作、重启持久化、合成模型和异常恢复都使用 B。先关闭所有 eVideo 进程，再创建新的隔离根目录：

```powershell
$installDir = Join-Path $env:LOCALAPPDATA "local.evideo.desktop\stable"
$launcher = Join-Path $installDir "app\Resources\app\startupLauncher.exe"
$runRoot = Join-Path $env:LOCALAPPDATA ("eVideoManualValidation\" + (Get-Date -Format "yyyyMMdd-HHmmss") + "-" + [guid]::NewGuid().ToString("N"))

New-Item -ItemType Directory -Path $runRoot -Force | Out-Null

# 只复制当前无凭据的展示资料，使隔离运行继续显示当前本地用户资料。
$profile = Join-Path $env:LOCALAPPDATA "eVideo\data\manual-test-profile.json"
if (Test-Path -LiteralPath $profile) {
  Copy-Item -LiteralPath $profile -Destination (Join-Path $runRoot "manual-test-profile.json")
}

$previousDataDirectory = $env:TOONFLOW_DATA_DIR
try {
  $env:TOONFLOW_DATA_DIR = $runRoot
  Start-Process -FilePath $launcher -WorkingDirectory (Split-Path -LiteralPath $launcher)
} finally {
  if ($null -eq $previousDataDirectory) {
    Remove-Item Env:TOONFLOW_DATA_DIR -ErrorAction SilentlyContinue
  } else {
    $env:TOONFLOW_DATA_DIR = $previousDataDirectory
  }
}

Write-Host "隔离验证根目录：$runRoot"
```

预期隔离数据位置：

```text
<runRoot>\settings.json
<runRoot>\manual-test-profile.json
<runRoot>\localModelCatalog\
<runRoot>\localModelCatalog\modelCatalog.sqlite
<runRoot>\localModelCatalog\backups\
```

要求：

- `runRoot` 必须位于安装目录之外。
- 不使用 Junction、符号链接、网络路径、公共可写目录或盘符根目录。
- 如果模型中心提示“模型配置目录安全检查失败”，记录为阻断并停止，不修改 ACL。
- `TOONFLOW_DATA_DIR` 不隔离 WebView 的 `localStorage`；“最近项目”和部分界面偏好可能沿用当前 Windows 用户的应用存储。所有测试项目必须使用唯一临时目录名，验收后只从列表移除，不删除真实文件。
- 关闭应用后保留整个 `runRoot` 作为证据。是否清理由负责人另行决定。

### 2.4 当前 UI 侦察记录

准备阶段使用隔离根目录启动过当前安装版。后续已用默认正式数据路径复验：

- 窗口显示 `eVideo v0.1.2`。
- 首页显示“首页 / 项目 / 素材”、最近项目和用户资料卡片。
- 首页显示“暂无可用模型”，发送按钮禁用。
- 重建并覆盖安装后，用户资料卡片显示“王天古 / wangtg@edensoft.com.cn / eVideo 测试团队 · 产品体验人员”，与当前配置一致。

旧安装包与源码基线不一致、默认模型目录与资料文件冲突的问题均已修复，当前安装包可用于继续人工验证。详见问题日志 `MVAL-20261209-001`、`MVAL-20261209-002`。

## 3. 合成输入与证据

### 3.1 合成项目输入

优先使用仓库已有的合成样例说明：

- [人工验收样例说明](manualSamples/README.md)
- [项目与镜头场景](manualSamples/stories.json)
- [模型设置附录](manualSamples/modelScenarios.json)

样例只包含合成内容，不包含真实凭据或客户素材。需要生成项目副本时，只使用已有脚本输出到隔离目录：

```powershell
python -I -B docs/manualSamples/buildSamples.py --output <runRoot>\samples
```

要求：

- 不联网下载图片、视频、模型或插件。
- 不把 `projects`、`exceptions` 或 `workspaces` 总目录直接作为项目打开。
- 不把样例目录放回仓库工作树。

### 3.2 证据保存

每次验证记录：

| 字段 | 内容 |
| --- | --- |
| 验证批次 | `MANUAL-VALIDATION-01` |
| 执行人 | |
| 日期时间 | |
| 机器类型 | 开发机 / 干净机 |
| Windows 版本与架构 | |
| 缩放比例 | 100% / 125% / 其他 |
| 应用版本与构建标识 | `0.1.2` / `e46oprgy98gu` |
| 运行方式 | A 当前配置只读 / B 隔离配置 |
| 隔离根目录 | |
| 出网边界 | 已阻断 / 未确认 / 经单独批准 |
| 证据目录 | |

截图和日志要求：

- 保存到仓外受控证据目录，不提交到 Git。
- 截图不得包含 API Key、密文、认证 Header、真实用户素材或无关个人信息。
- 日志只记录时间、操作、错误码、界面文案和文件路径摘要，不粘贴完整请求或敏感响应。
- 每个失败项至少保留复现步骤、截图和可读日志。

## 4. 实现范围与真实调用边界

### 4.1 实现状态

| 范围 | 实现状态 | 本轮边界 |
| --- | --- | --- |
| MV-01 桌面基础体验 | 已实现 | 使用当前安装版验证 |
| MV-02 用户资料展示 | 已实现 | 仅展示资料；不是登录、账号或权限系统 |
| MV-03 设置和模型配置中心 | 已实现 | 内测设置只显示外观、画布与素材、模型、关于 |
| MV-04 OpenAI Compatible 配置管理 | 已实现 | 连接测试和发现为本机 synthetic loopback |
| MV-05 Kling Image / Video 模型管理 | 已实现 | 模型目录为内置静态目录；不调用真实 Kling |
| MV-06 画布和素材管理 | 已实现 | 使用合成图片、音频和视频 |
| MV-07 项目创建及编辑 | 已实现 | 使用空目录和合成项目 |
| MV-08 剧本与分镜 | 部分实现 | 手工编辑正文、故事板和定位已实现 |
| MV-09 图片和视频创作流程 | 部分实现 | 本地导入、预览、版本快照可用；真实生成未授权 |
| MV-10 数据持久化 | 已实现 | 仅验证隔离目录内的保存与重开 |
| MV-11 异常处理及恢复 | 部分实现 | 可验证现有错误路径；部分权限故障需单独批准 |

### 4.2 明确未实现或本轮不可验证

| 能力 | 状态 | 说明 |
| --- | --- | --- |
| OpenAI Compatible 真实 `/models` 发现或真实连接请求 | `NOT_IMPLEMENTED` | 当前正式内测的连接测试/发现使用本机 synthetic loopback，不使用用户 Endpoint 和 Key |
| 默认模型的运行态消费 | `NOT_IMPLEMENTED` | 默认项可保存，但没有证据表明节点或任务会自动使用该默认值 |
| 自动剧本拆解或自动分镜生成 | `NOT_IMPLEMENTED` | 首页“拆分镜”只向草稿填入提示文本；发送在无模型时禁用 |
| AI 对话真实发送和执行 | `NOT_IMPLEMENTED` | 当前正式内测显示“暂无可用模型”，发送禁用 |
| Kling Image 专用任务测试面板 | `NOT_IMPLEMENTED` | 当前任务测试区只列 Kling Video 模型 |
| 连接或模型归档后的 UI 恢复入口 | `NOT_IMPLEMENTED` | 当前只有归档，没有已归档筛选和恢复入口 |
| 项目 ZIP 导入 | `NOT_IMPLEMENTED` | 已有 ZIP 导出，没有应用内 ZIP 导入 |
| 时间线成片、批量生成、真实 Agent、团队云资产 | `NOT_IMPLEMENTED` | 属于设计评审或未来范围，不进入本轮 |
| 真实图片或视频生成 | `BLOCKED` | 需单独批准 Provider、模型、合成素材范围、费用上限和停止条件 |
| 真实 Kling 连接测试、任务测试、查询和生成 | `BLOCKED` | 会出网，提交生成可能产生费用 |

### 4.3 真实调用审批表

本轮默认全部为“未批准”。只有负责人逐项填写并明确同意后，才可另开验证记录；不得把填写本表视为自动放行。

| 项目 | 供应商与模型 | 调用类型 | 允许素材 | 费用风险 | 审批状态 |
| --- | --- | --- | --- | --- | --- |
| OpenAI Compatible 真实连接/发现 | 待填写；例如指定 Endpoint 与模型 | 真实 HTTP 请求 | 合成请求，不含素材 | 通常无生成费用，但可能产生请求费用 | 未批准 |
| Kling 连接测试 | Kling；连接级 | `GET /tasks` 探测 | 无生成素材 | 请求成本和账号风控风险 | 未批准 |
| Kling Image 生成 | Kling Image 4.0 / 3.0 / 3.0 Omni / O1 | 创建、查询、下载 | 仅批准的合成图片与提示词 | 按供应商实际计费 | 未批准 |
| Kling Video 生成 | Kling 4.0 / 4.0 Flash / 3.0 / 3.0 Omni / O1 | 创建、查询、下载 | 仅批准的合成图片、视频 URL 与提示词 | 按供应商实际计费 | 未批准 |
| 任意真实用户素材外发 | 待填写 | 上传或 URL 引用 | 默认无 | 数据外发与合规风险 | 未批准 |

如批准真实调用，必须先固定：

1. 供应商、Endpoint、模型 ID 和能力。
2. 单次与总费用上限。
3. 允许的合成素材清单及摘要。
4. 任务数量、超时、取消和 `UNKNOWN` 处理。
5. 证据脱敏方式。
6. 负责人和时间窗口。

## 5. 逐步验证

## 5.1 MV-01 桌面基础体验

### MV-01-01 启动与首页

环境：A 或 B。

1. 关闭所有 eVideo 窗口，确认没有残留 eVideo/Bun 主进程。
2. 从安装目录的 `startupLauncher.exe` 启动。
3. 等待启动画面结束。
4. 观察窗口标题、版本、首页、侧栏和用户卡片。
5. 打开用户卡片，确认设置入口可访问，再按 `Esc` 关闭。

预期：

- 正式窗口显示 `eVideo`，无需登录即可进入本地工作台。
- 侧栏可见“首页、项目、素材”和“最近项目”。
- 首页显示创作输入区、快捷指令、选择项目入口和当前用户资料。
- 没有探索社区、上游账号、插件市场或自动更新入口。
- 没有图片、文字或控件互相遮挡。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

### MV-01-02 窗口、主题和窄窗

1. 在正常窗口宽度下检查侧栏折叠按钮。
2. 折叠、展开侧栏并确认当前页不丢失。
3. 以当前缩放比例检查首页和项目页。
4. 如负责人批准 125% 缩放下测试，记录缩放并重做布局检查。
5. 将窗口缩窄至约 760 px，或使用等效窄窗。
6. 打开导航抽屉，进入一个主要页面，再关闭抽屉。

预期：

- 侧栏可折叠，窄窗使用抽屉或顶部导航。
- 文本换行、按钮和输入区不重叠，不出现不可达的主要操作。
- 切换主题后当前页面可见元素同步更新，不出现黑底黑字或白底白字。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

### MV-01-03 键盘退出与状态保护

1. 使用 `Tab` 访问主要导航、用户卡片和设置入口。
2. 用 `Enter` 打开菜单，用 `Esc` 关闭菜单。
3. 在存在未保存草稿的页面尝试退出。
4. 在退出确认中先选择“取消”。
5. 再次退出并选择“退出”。

预期：

- 焦点可见，菜单打开后焦点进入可操作项，关闭后回到触发按钮。
- 存在未保存内容时出现明确确认。
- 取消后应用继续运行且内容仍在。
- 确认退出后进程结束，重新启动时无异常。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

## 5.2 MV-02 用户资料展示

### MV-02-01 当前本地资料

环境：A。

1. 不打开 `manual-test-profile.json` 原文到截图或证据中。
2. 启动当前正式应用。
3. 检查侧栏底部的头像、显示名称、邮箱、组织和职位。
4. 打开用户卡片，检查名称、身份标签和邮件展示。

预期：

- 页面显示内容与当前本地展示资料一致。
- 使用首字头像时显示稳定首字。
- 显示“模拟 / 模拟用户”时，不暗示登录成功或授权身份。
- 不出现密码、Token、角色授权或组织权限信息。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

### MV-02-02 隔离副本修改与重启

环境：B。

1. 只修改 `<runRoot>\manual-test-profile.json` 的展示字段，使用合成的替代名称、邮箱、组织或职位。
2. 完全退出应用。
3. 使用同一个 `TOONFLOW_DATA_DIR` 重新启动。
4. 检查用户卡片和用户菜单。
5. 将 `presentation.showIdentityMode` 改为 `false`，再次退出重开。

预期：

- 新显示资料只在重启后生效。
- 隐藏身份标签后仍保留 `LOCAL_TEST_PROFILE` 底层来源，不形成登录或权限状态。
- 页面没有网络头像请求，不接受远程 URL 或路径穿越。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

### MV-02-03 非法资料回退

环境：B，仅使用隔离副本。

1. 先保留原始隔离配置副本。
2. 将 `<runRoot>\manual-test-profile.json` 替换为非法 JSON，或删除必填名称/邮箱。
3. 完全退出并重新启动。

预期：

- 应用正常启动，不因资料配置失败而崩溃。
- 用户卡片回退到默认展示资料。
- 日志只记录失败原因，不回显配置全文或敏感字段。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

## 5.3 MV-03 设置和模型配置中心

### MV-03-01 设置入口与分类

环境：A 或 B。

1. 打开用户卡片 → “设置”。
2. 检查设置分类。
3. 依次打开每个分类，检查标题和内容是否可滚动。

预期当前 Windows 内测分类只有：

- 外观
- 画布与素材
- 模型
- 关于

不显示账号与余额、文本模型、媒体模型、插件市场、MCP、网络设置、设备互联、开发者选项或多租户设置。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

### MV-03-02 外观与画布偏好持久化

环境：B。

1. 在“外观”中切换主题、主色、字号或圆角。
2. 关闭设置对话框，再重新打开，确认显示值。
3. 完全退出并复用同一 `TOONFLOW_DATA_DIR` 重开。
4. 在“画布与素材”中修改一个明确、可恢复的偏好。
5. 再次重启并核对。

预期：

- 可见值立即更新。
- 设置成功后重启仍保留。
- 保存失败时出现明确提示，不把屏幕临时值伪装成已落盘值。
- “恢复默认外观”只重置外观范围，不改语言、启动动画或画布偏好。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

### MV-03-03 模型中心初始状态

环境：B，首次使用新的 `runRoot`。

1. 打开“设置 → 模型”。
2. 检查“模型连接、模型目录、默认模型”三个页签。
3. 检查空状态、按钮可用性和错误提示。

预期：

- 模型中心正常读取，不出现“模型配置目录安全检查失败”。
- 空状态显示“尚未添加模型连接”或“尚未添加模型”。
- 新增连接功能可用；默认模型页说明未配置项不会自动替换。
- 隔离目录内出现 `localModelCatalog`，但不向真实 `%LOCALAPPDATA%\eVideo\data` 写入。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

## 5.4 MV-04 OpenAI Compatible 模型管理

### MV-04-01 当前模型配置只读核对

环境：A。

1. 打开“设置 → 模型”。
2. 只查看现有连接名称、协议、Endpoint 摘要、模型数量、能力和状态。
3. 记录当前配置是否存在，不记录 Key 或认证信息。
4. 不点击测试连接、发现模型、保存、归档或任务测试。

预期：

- 当前正式配置可读取，页面不崩溃。
- 连接和模型信息可见，凭据只显示状态，不显示明文或密文。
- 如果读取失败，记录为问题并停止该分支，不尝试修复数据库。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

### MV-04-02 Synthetic 连接、测试和发现

环境：B。

只使用合成 Key，例如：

```text
evideo-synthetic-openai-not-a-real-key-20261209
```

步骤：

1. 打开“模型连接 → 新增连接”。
2. 协议选择 `OpenAI Chat Completions`。
3. 连接名称填写“验收 OpenAI Synthetic”。
4. Endpoint 使用 `https://provider.example.test/v1`。
5. 选择“设置新密钥”，输入上述合成 Key。
6. 点击“测试连接”。
7. 点击“发现模型”。
8. 保留至少一个发现模型并保存连接。

预期：

- 成功提示明确为“本机模拟检查通过，未访问真实服务”。
- 连接状态显示“模拟通过”，不得显示为真实供应商可用。
- 发现结果明确标注本机模拟来源。
- 发现或取消不丢失已填写连接表单。
- 合成模型保存后出现在“模型目录”。
- 不读取或展示合成 Key 明文，不记录认证 Header。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

### MV-04-03 同一连接多模型和手工模型

环境：B。

1. 在同一 OpenAI Compatible 连接下手工新增两个 Chat 模型。
2. 至少为其中一个模型填写本地 ID、远端 Model ID 和显示名称。
3. 修改显示名。
4. 切换一个模型的启用状态。
5. 设置 Chat 默认模型。
6. 关闭应用并用同一 `runRoot` 重开。
7. 检查连接、两个模型、编辑结果、启停状态和默认项。

预期：

- 同一连接可以保存多个模型。
- Chat 模型不要求真实网络发现即可手工配置。
- 模型、状态和默认项在重开后保持一致。
- 默认项只证明配置持久化，不证明节点已消费该默认模型。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

### MV-04-04 归档和不可恢复入口

环境：B。

1. 归档一个测试模型或测试连接。
2. 确认其从活动列表和默认候选中移除。
3. 查找“已归档”筛选或恢复入口。

预期：

- 归档后活动列表移除，历史引用不被静默改写。
- 当前版本没有已归档筛选和恢复入口，记录为 `NOT_IMPLEMENTED`，不得伪造恢复步骤。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

### MV-04-05 真实 OpenAI Endpoint 边界

状态：`BLOCKED`。

当前内测的 OpenAI Compatible“测试连接/发现模型”使用本机回环模拟，不代表真实 Endpoint 可用。真实 `/models` 发现或真实请求未在授权范围内。

禁止：

- 使用真实 API Key。
- 将真实 Endpoint 和 Key 提交给发现或测试按钮。
- 把 synthetic 成功显示当成真实供应商连通性。

结果：`BLOCKED`

问题编号：

证据：

## 5.5 MV-05 Kling Image / Video 模型管理

### MV-05-01 内置模型发现和连接保存

环境：B。

1. 打开“模型连接 → 新增连接”。
2. 协议选择 Kling。
3. 确认 Endpoint 固定为 `https://api-beijing.klingai.com/` 且不可编辑。
4. 使用合成 Kling Key，例如 `evideo-synthetic-kling-not-a-real-key-20261209`。
5. 点击“发现模型”。
6. 保存连接。

预期：

- 发现提示为内置目录读取到 9 个模型。
- 来源为 `builtin`，不得显示为真实网络发现。
- 不访问 Kling，不发送合成 Key。
- Endpoint 修改、私网地址、查询串和其他区域域名被拒绝。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

### MV-05-02 Image / Video 混合模型

环境：B。

1. 在同一个 Kling 连接行点击“添加模型”。
2. 添加至少以下模型：
   - Kling 4.0 Video
   - Kling Image 4.0
   - Kling Image 3.0
   - Kling 3.0 Video
3. 检查模型编辑器中的 Image / Video 能力切换、内置模型列表和已添加排除。
4. 可选：添加完整 9 个模型。
5. 设置一个 Image 默认项和 Video 默认项。
6. 关闭并重开应用。

预期：

- 同一连接可同时保存 Image 和 Video 模型。
- 相同官方 Model ID 可用于不同能力，同一能力不得重复添加。
- 连接行模型数量与目录一致。
- Image/Video 默认项能保存并在重开后保留。
- 默认项持久化不等于真实任务已接通。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

### MV-05-03 Kling 真实连接和任务边界

状态：`BLOCKED`。

以下按钮本轮禁止点击：

- Kling 连接行“测试连接”。
- Kling 编辑抽屉“测试连接”。
- Kling 连接行“任务测试”。
- “提交真实生成”。
- “查询任务”。
- “重试提交”。
- 任何历史任务恢复或结果下载。

原因：

- 连接测试会携带 Key 请求真实 Kling 主机。
- 任务测试会进入真实任务链路。
- 提交生成可能产生供应商费用。

结果：`BLOCKED`

问题编号：

证据：

### MV-05-04 Kling Image 任务测试入口

1. 在模型列表中找到已添加的 Kling Image 模型。
2. 查找专用 Image 任务测试面板或明确入口。

预期：

- 当前只提供 Kling Video 任务测试。
- Kling Image 只有模型目录和 Adapter，不提供专用任务测试页。
- 记录为 `NOT_IMPLEMENTED`，不得用 Video 测试面板代替。

结果：`NOT_IMPLEMENTED`

问题编号：

证据：

### MV-05-05 旧 Kling 配置迁移

状态：`BLOCKED`，除非负责人提供独立的合成 V1 SQLite。

禁止使用真实旧数据库。使用合成 V1 数据时：

1. 只把合成数据库放入新的 `<runRoot>\localModelCatalog\modelCatalog.sqlite`。
2. 启动应用，确认 V1 自动迁移至 V2。
3. 检查备份写入 `<runRoot>\localModelCatalog\backups`。
4. 检查连接、模型 ID、显示名、启停状态和默认引用。
5. 不使用旧真实 Key，不执行真实任务。

已知待复核风险：

- 旧 `klingVideoOmni` Profile 可能无法通过当前内置模型目录映射到可执行模型。
- 该风险必须用合成 V1 数据复现后，才能登记为确定缺陷。

结果：`BLOCKED`

问题编号：

证据：

## 5.6 MV-06 画布和素材管理

### MV-06-01 画布基础操作

环境：B，使用合成项目副本。

1. 打开“从零开拍”对应的空目录并创建项目。
2. 在画布添加一个文本节点，写入合成正文。
3. 移动、缩放、适应视图并保存。
4. 添加一个图片节点并从项目内图片中选择合成 PNG。
5. 搜索节点、切换移动/抓手工具、使用小地图。
6. 返回首页并重新打开项目。

预期：

- 空目录确认后才生成画布文件。
- 节点、正文、图片引用和画布位置可保存。
- 重新打开后节点和内容仍存在。
- 移动、缩放和搜索不改变其他节点正文。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

### MV-06-02 本机素材库

环境：B。

1. 打开侧栏“素材”。
2. 导入一个合成 PNG、一个合成 WAV 和一个已核验的合成 MP4。
3. 新建一个测试文件夹。
4. 按图片、视频、音频和其他类型筛选。
5. 按文件名搜索。
6. 打开图片预览、音频播放和视频播放。

预期：

- 导入只写入隔离配置对应的本机素材库。
- 类型筛选、搜索和预览工作正常。
- 超过 100 MB 的文件被拒绝并显示明确提示。
- 素材库与具体项目中的素材引用是两处存储，不混淆。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

### MV-06-03 文档树与项目内素材

1. 在项目右侧打开“文档”。
2. 展开画布节点并打开节点正文。
3. 编辑内容，确认自动保存或显式保存行为。
4. 打开项目内 `assets` 下的合成图片或视频。
5. 尝试打开 `传输清单.reviewonly` 负例。

预期：

- Markdown、TXT、图片和音视频使用内置编辑器/预览，不跳插件市场。
- 不支持的格式显示明确提示，其他文件仍可打开。
- 不从远程下载编辑器或插件。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

## 5.7 MV-07 项目创建及编辑

### MV-07-01 新建取消、空目录和非空目录

环境：B。

1. 点击“新建项目”，在原生目录选择框中取消。
2. 检查目标目录和最近项目。
3. 选择一个新的空目录并确认。
4. 选择一个包含文件的目录再次尝试“新建项目”。

预期：

- 取消不创建项目、不生成文件、不新增有效最近记录。
- 空目录确认后生成初始画布并进入工作区。
- 非空目录不能作为“新建项目”继续，提示清晰。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

### MV-07-02 打开、更改显示名和移除列表

1. 打开合成项目“空镜练习”。
2. 在项目列表更改显示名称。
3. 检查项目文件夹名称是否变化。
4. 从列表移除项目。
5. 检查磁盘项目文件是否存在。
6. 再次从“打开项目”定位同一目录。

预期：

- 更改显示名只影响项目列表，不改文件夹名。
- 从列表移除不删除项目目录。
- 重新定位后项目和内容可再次打开。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

### MV-07-03 ZIP 导出

1. 在项目卡片选择“打包导出 ZIP”。
2. 保存到隔离证据目录。
3. 检查 ZIP 可打开、CRC 正常、包含画布和项目文件。
4. 查找应用内“导入 ZIP”。

预期：

- ZIP 导出成功，内容完整。
- ZIP 是项目文件包，不是视频成片。
- 应用内 ZIP 导入未实现；解压后通过“打开项目”继续，记录为 `NOT_IMPLEMENTED`。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

## 5.8 MV-08 剧本与分镜

### MV-08-01 故事板编辑与保存

环境：B，使用“纸灯书店”合成项目副本。

1. 打开项目。
2. 点击“故事板 · 分镜索引”。
3. 选择“镜头 01 · 入店”。
4. 将“铜铃响两声”改为“铜铃响三声”。
5. 点击“保存正文”。
6. 点击“定位到画布”。
7. 返回故事板并重新选择该镜头。
8. 完全退出并重开项目。

预期：

- 镜头索引来自项目中的文本节点。
- 正文在故事板、画布节点和磁盘文件中一致。
- 重开后修改仍存在，其他镜头正文未改变。
- “定位到画布”只定位当前镜头节点。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

### MV-08-02 未保存变更保护

1. 在故事板修改正文但不保存。
2. 尝试切换到其他镜头或返回画布。
3. 先选择“留在本页”，再重复并选择“放弃修改并继续”。

预期：

- 离开前明确提示未保存状态。
- 留在本页时草稿仍存在。
- 放弃后不写入磁盘，重新读取得到原正文。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

### MV-08-03 自动拆镜边界

1. 在首页点击“拆分镜”快捷指令。
2. 检查输入区内容。
3. 检查“暂无可用模型”和发送按钮。

预期：

- 快捷指令只把提示文本加入草稿。
- 不自动解析故事、不自动创建分镜。
- 无可用模型时发送禁用。
- 自动剧本拆解和自动分镜生成记录为 `NOT_IMPLEMENTED`。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

## 5.9 MV-09 图片和视频创作流程

### MV-09-01 本地图片版本快照

环境：B，使用合成项目内的 PNG。

1. 打开项目并进入“版本对照”。
2. 为当前镜头从项目内图片建立一个候选版本。
3. 不立即采用，先查看该版本。
4. 再建立第二个候选版本。
5. 对照两个版本，选择其中一个点击“采用”。
6. 退出并重开项目。

预期：

- 建立版本会复制为项目内独立快照，不覆盖原图。
- 查看 V2 不等于采用 V2。
- 采用结果和版本快照在重开后保留。
- 快照缺失或损坏时保留版本归属并显示可读错误。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

### MV-09-02 本地视频和音频预演

环境：B，使用合成 MP4 和 WAV。

1. 从项目文档打开合成视频或音频。
2. 从本机素材库预览同一类媒体。
3. 将媒体拖入画布或引用到允许的节点。
4. 退出重开并再次打开。

预期：

- 媒体可播放、可引用、可重开。
- 不支持或损坏的媒体给出明确错误。
- 本机播放不等于模型生成。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

### MV-09-03 真实图片/视频生成边界

状态：`BLOCKED`。

1. 如界面存在图片生成、视频生成或任务测试入口，只观察模型和提交状态。
2. 不点击提交真实生成、查询任务、重试或下载真实结果。
3. 不输入真实 Key，不引用真实用户素材。

预期：

- 当前正式环境中不能把真实生成计入本轮验收。
- 真实调用必须按第 4.3 节单独审批。
- 不能用合成 Adapter 测试、可点击表单或历史开发机结果代替真实生成。

结果：`BLOCKED`

问题编号：

证据：

## 5.10 MV-10 数据持久化

### MV-10-01 项目数据重开

环境：B。

1. 打开一个合成项目，修改画布正文、镜头正文和至少一个版本采用结果。
2. 保存后完全退出应用，确认进程结束。
3. 使用同一 `TOONFLOW_DATA_DIR` 重新启动。
4. 从最近项目或项目列表重新打开。

预期：

- 项目名、画布、正文、图片引用、版本和采用结果一致。
- 全局素材库、设备偏好和项目文件没有被错误混为一体。
- 不从历史版本或缓存伪造当前结果。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

### MV-10-02 模型和设置重开

环境：B。

1. 保存一个 OpenAI Synthetic 连接和至少两个模型。
2. 保存一个 Kling 连接和 Image/Video 混合模型。
3. 保存 Chat、Image、Video 默认项。
4. 修改一个外观设置。
5. 完全退出并复用同一 `runRoot` 重开。

预期：

- 连接、模型、能力、启停状态和默认项保留。
- 凭据状态只显示安全摘要。
- 外观设置保留。
- 默认项只验证持久化，不验证运行态消费。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

### MV-10-03 隔离边界

1. 记录真实 `%LOCALAPPDATA%\eVideo\data` 的目录项和摘要，不读取数据库内容。
2. 在 B 中执行保存和重启。
3. 关闭应用后再次记录真实目录项。
4. 检查所有新增/变化是否只发生在 `runRoot`。

预期：

- 测试项目、设置和模型数据只写入 `runRoot` 或明确的测试项目目录。
- 当前真实模型配置和项目不被本轮测试改写。
- 如发现写入真实目录，立即停止并登记 P0。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

## 5.11 MV-11 异常处理及恢复

### MV-11-01 项目目录失效和重新定位

1. 在隔离目录创建项目后退出。
2. 将测试项目目录改名或移动到新的隔离位置。
3. 从最近项目打开原条目。
4. 选择重新定位并选择移动后的目录。

预期：

- 明确提示目录不存在，不静默新建空项目。
- 重新定位后可打开原内容。
- 取消后不创建替代项目。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

### MV-11-02 损坏索引和不支持附件

1. 使用样例中的“缺少正文”和“不支持的附件”负例。
2. 打开相关画布和文档。
3. 尝试重新读取。
4. 不使用空文件或覆盖原文件来“修复”负例。

预期：

- 错误面向用户可读，指出缺少正文或格式不支持。
- 不自动创建空正文，不覆盖源画布。
- 其他正常节点和文档仍可打开。

结果：`PASS / FAIL / BLOCKED / NOT_IMPLEMENTED`

问题编号：

证据：

### MV-11-03 模型目录安全检查失败

状态：`BLOCKED`，除非负责人单独批准隔离 ACL 故障注入。

说明：

- 不允许修改 `C:\`、`D:\`、`E:\` 或共享祖先目录 ACL。
- 不允许用管理员权限绕过失败关闭。
- 不允许修改 helper、关闭安全检查或删除真实模型目录。

如获准，只在合成父目录上注入危险 ACL，并验证：

- 应用返回固定安全错误。
- 不创建 SQLite、WAL、SHM、备份或迁移收据。
- 不调用 DPAPI，不扩大 ACL。

结果：`BLOCKED`

问题编号：

证据：

### MV-11-04 真实任务 `UNKNOWN` 恢复

状态：`BLOCKED`。

该路径需要真实或获准的模拟任务状态。未获批准时只检查源码和既有合成证据，不把其当作本轮桌面人工通过。

预期（如后续单独批准）：

- 网络中断后进入 `UNKNOWN`。
- 只查询原任务，不自动重新提交。
- 重启后仍按原任务恢复。
- 本地取消不冒充远端取消。

结果：`BLOCKED`

问题编号：

证据：

## 6. 建议执行顺序

1. 确认制品、源码、安装态版本和当前配置只读边界。
2. 执行 MV-01 桌面基础体验。
3. 执行 MV-02 当前资料展示和隔离资料回退。
4. 执行 MV-03 设置和模型中心初始状态。
5. 执行 MV-04 OpenAI Synthetic 主流程。
6. 执行 MV-05 Kling 内置目录与模型管理。
7. 执行 MV-06 到 MV-09 的项目、画布、分镜和本地媒体流程。
8. 执行 MV-10 完全退出与重开。
9. 执行 MV-11 的允许项；未批准故障注入保持 `BLOCKED`。
10. 汇总问题、证据和未实现范围，提交负责人决定。

出现以下任一情况立即停止：

- 当前安装包或构建标识与基线不一致。
- 应用要求真实 API Key 才能继续普通本地流程。
- 发生未批准的外部网络连接或真实生成。
- 测试数据写入真实模型目录或真实项目。
- 模型目录 ACL、DPAPI 或 SQLite 初始化失败。
- 出现数据损坏、密钥泄露、路径穿越或不安全下载迹象。
- 真实用户素材被引用、上传或记录。

## 7. 验收完成标准

只有同时满足以下条件，才能提交正式人工验证结论：

- 11 个范围内的已实现项均填写 `PASS`、`FAIL` 或确有理由的 `BLOCKED`。
- 未实现项明确填写 `NOT_IMPLEMENTED`，没有用原型、模拟或编译结果冒充通过。
- 所有 `FAIL` 已进入问题日志，包含复现步骤、预期、实际、严重程度和证据。
- 没有未处理的 P0。
- P1 已修复或由负责人明确接受风险并有后续处理约定。
- 未发生未批准的真实 Provider 调用、素材外发或费用。
- 验证环境明确标注为开发机或干净机。
- 当前真实配置未因测试被修改，隔离目录和证据仍保留。

建议最终状态之一：

| 最终状态 | 条件 |
| --- | --- |
| `PRODUCT_MANUAL_VALIDATION_PASSED` | 已实现项均通过，未实现项已列为范围缺口，无阻断问题 |
| `PRODUCT_MANUAL_VALIDATION_PASSED_WITH_OPEN_ITEMS` | 核心流程通过，但存在负责人接受的 P2/P3 或已知范围缺口 |
| `PRODUCT_MANUAL_VALIDATION_FAILED` | 核心流程失败、存在未解决 P1，或安全/数据边界失败 |
| `PRODUCT_MANUAL_VALIDATION_BLOCKED` | 环境、安装、权限或审批不足，无法作出有效结论 |

## 8. 结果汇总

负责人执行时填写以下表格。

| 编号 | 结果 | 问题编号 | 证据 | 备注 |
| --- | --- | --- | --- | --- |
| MV-01-01 | | | | |
| MV-01-02 | | | | |
| MV-01-03 | | | | |
| MV-02-01 | | | | |
| MV-02-02 | | | | |
| MV-02-03 | | | | |
| MV-03-01 | | | | |
| MV-03-02 | | | | |
| MV-03-03 | | | | |
| MV-04-01 | | | | |
| MV-04-02 | | | | |
| MV-04-03 | | | | |
| MV-04-04 | | | | |
| MV-04-05 | `BLOCKED` | | | 真实 OpenAI Endpoint 未授权 |
| MV-05-01 | | | | |
| MV-05-02 | | | | |
| MV-05-03 | `BLOCKED` | | | 真实 Kling 调用未授权 |
| MV-05-04 | `NOT_IMPLEMENTED` | | | 无 Kling Image 专用任务面板 |
| MV-05-05 | `BLOCKED` | | | 需合成 V1 数据 |
| MV-06-01 | | | | |
| MV-06-02 | | | | |
| MV-06-03 | | | | |
| MV-07-01 | | | | |
| MV-07-02 | | | | |
| MV-07-03 | | | | |
| MV-08-01 | | | | |
| MV-08-02 | | | | |
| MV-08-03 | | | | 自动拆镜未实现 |
| MV-09-01 | | | | |
| MV-09-02 | | | | |
| MV-09-03 | `BLOCKED` | | | 真实生成未授权 |
| MV-10-01 | | | | |
| MV-10-02 | | | | |
| MV-10-03 | | | | |
| MV-11-01 | | | | |
| MV-11-02 | | | | |
| MV-11-03 | `BLOCKED` | | | 需单独批准隔离 ACL 故障注入 |
| MV-11-04 | `BLOCKED` | | | 需真实或获准模拟任务 |

## 9. 结论记录

验证批次：

执行人：

执行日期：

机器类型：

应用版本 / 构建：

隔离根目录：

通过项数量：

失败项数量：

阻断项数量：

未实现项数量：

P0 数量：

P1 数量：

P2 数量：

P3 数量：

最终状态：

负责人结论：

签字 / 日期：

## 10. 事实来源

本手册依据以下源码和文档准备：

- 根目录 [AGENTS.md](../AGENTS.md)
- [toonflow 工程规则](../toonflow/AGENTS.md)
- [UI 与功能迭代评估](uiIterationPlan.md)
- [开发工作单](agentDeliveryGuide.md)
- [业务流程与体验审查](productFlowAudit.md)
- [基础点击走查](workbenchClickAudit.md)
- [模型配置中心桌面验收指南](modelCatalogDesktopAcceptanceGuide.md)
- [模型配置中心基础能力实施报告](modelCatalogFoundationCompletionReport.md)
- [本地验收用户资料实施报告](localManualTestProfileImplementationReport.md)
- [人工验收样例说明](manualSamples/README.md)
- [桌面主进程](../toonflow/apps/desktop/src/index.ts)
- [Windows 内测网关](../toonflow/apps/desktop/src/connection.ts)
- [用户资料加载器](../toonflow/apps/desktop/src/manualTestProfile.ts)
- [设置面板](../toonflow/apps/web/src/components/settings/index.vue)
- [模型配置中心](../toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue)
- [工作台导航](../toonflow/apps/web/src/components/studio/workbenchNav.vue)
- [用户资料卡片](../toonflow/apps/web/src/components/studio/workbenchUserCard.vue)
- [项目列表](../toonflow/apps/web/src/pages/home/pages/projects/index.vue)
- [工作区](../toonflow/apps/web/src/pages/workspace/index.vue)
- [镜头工作台](../toonflow/apps/web/src/components/studio/projectShots.vue)
- [本地项目持久化](../toonflow/apps/web/src/stores/workspace.ts)
