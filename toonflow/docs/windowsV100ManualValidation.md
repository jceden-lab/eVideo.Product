# eVideo Windows V1.0.0 打包与人工验证交接单

日期：2026-12-10（Asia/Shanghai）

状态：

```text
WINDOWS_V1_0_0_PACKAGED
MANUAL_VALIDATION_PENDING
```

本轮以当前工作树直接打包，不再查找或回退历史安装包。

## 1. 源码基线

| 项目 | 实际值 |
| --- | --- |
| 工作区 | `E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product` |
| 源码入口 | `toonflow/` |
| 分支 | `codex/eVideo-V0.1.0.0` |
| HEAD | `4d9c70ab7cc8e04402b9a9f6611a8a13bf2b95ca` |
| 打包时已跟踪修改 | 28 |
| 打包时未跟踪状态条目 | 20 |
| 版本 | `1.0.0` |
| build hash | `1gjplla69xlb5` |

最近提交：

- `84593da feat: 完善本机模型配置与 Windows 安装能力`
- `4d9c70a docs: 补齐模型配置与人工验证记录`

本安装包刻意包含当前未提交工作树，因为这些改动正是待人工验证的最新实现。

## 2. 当前最新项目内容

当前工作树相对 HEAD 的主要变化：

- V2 Model Catalog 的本机模型配置桥、凭据保留和配置刷新。
- Chat 模型目录 fail-closed 读取、默认模型状态和凭据状态投影。
- Agent Runtime 会话恢复、取消、请求持久化和项目目录隔离。
- Kling 图片/视频本地 Provider、媒体任务状态和错误处理补充。
- DNS/Endpoint 安全策略和本地网关策略。
- 项目 Chat 模型选择、待发送消息恢复和跨项目隔离。
- 工作区项目列表持久化与恢复。
- 模型目录编辑：
  - 现有 Kling 模型可重新选择内置 Kling 定义。
  - 本地 Model ID 和远端 Model ID 可由人工调整。
  - 修改本地 Model ID 时按原模型记录替换，避免错误追加重复模型。

最新未跟踪源码/报告还包括：

- `toonflow/apps/desktop/src/localGatewayPolicy.ts`
- `toonflow/apps/server/src/utils/ai/chatV2.ts`
- `toonflow/apps/server/src/utils/network/endpointPolicy.ts`
- `toonflow/packages/modelCatalog/chat.ts`
- 本轮之前的 Chat、模型目录和媒体验收报告

## 3. 构建工具和版本调整

| 工具 | 打包实际值 |
| --- | --- |
| Bun | `1.4.4` |
| Electrobun | `2.0.5` |
| NSIS | `3.13` |
| .NET Framework csc | x64 4.0.30319 |
| FFmpeg | `6.1.1` |
| WebView2 | 固定校验物料 |

为保证使用当前实际工具链完成打包，做了两项明确调整：

1. `packageManager` 从 `bun@1.4.3` 更新为 `bun@1.4.4`。
2. Windows 打包预检由“必须 3.11”改为“接受 NSIS 3.11 或更高版本”，本次实际使用 3.13。

回退方式：

- 将 `toonflow/package.json` 的 `packageManager` 恢复为 `bun@1.4.3`。
- 将 `packageWindowsBeta.ts` 的 NSIS 条件恢复为精确 3.11。
- 恢复后必须在本机安装对应 Bun 和 NSIS 版本才能重新打包。

## 4. 构建验证

已执行：

```text
apps/server typecheck
apps/web typecheck
apps/desktop typecheck
apps/desktop package
Windows online installer build
Windows offline installer build
```

结果：全部退出码为 0。

构建日志：

`E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product\out\windowsBeta\1.0.0-20261210-072554-4d9c70ab7cc8\build.log`

## 5. 安装包

输出目录：

`E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product\out\windowsBeta\1.0.0-20261210-072554-4d9c70ab7cc8`

### 在线版

文件：

`eVideo-1.0.0-Setup.exe`

| 检查 | 值 |
| --- | --- |
| 大小 | 34,917,586 bytes |
| FileVersion | `1.0.0.0` |
| ProductVersion | `1.0.0` |
| SHA-256 | `E742FD191C524A81483C7E861B0C1A1F0D14D8BA40D4D12E4A5504B25AC5685A` |
| 签名 | `NotSigned` |

### 离线版

文件：

`eVideo-1.0.0-Offline-Setup.exe`

| 检查 | 值 |
| --- | --- |
| 大小 | 445,479,523 bytes |
| FileVersion | `1.0.0.0` |
| ProductVersion | `1.0.0` |
| SHA-256 | `5F44B01C816B4717B21C8E72256D96CE2CA0BD294EE11E7F41FB7AB7D06ADC91` |
| 签名 | `NotSigned` |

建议人工验证优先使用在线版；若目标机缺少 WebView2、Bun 或 FFmpeg 运行时，使用离线版。

## 6. 安装前数据保护

当前正式数据仍在：

`C:\Users\love_\AppData\Local\local.evideo.desktop\stable\data`

当前正式 WebView 会话仍在：

`C:\Users\love_\AppData\Local\local.evideo.desktop\stable\WebView2`

安装前建议人工复制这两个目录到独立备份位置。V1.0.0 安装包不会把项目或凭据打入安装器，但安装器会更新应用资源，备份用于防止安装流程异常时影响本地历史。

模型 Catalog 实际位于：

`C:\Users\love_\AppData\Local\eVideo\data\localModelCatalog\modelCatalog.sqlite`

当前已核对的项目列表仍保存在正式 `settings.json` 中，包含 14 个项目；这些项目数据没有随安装包打包。

## 7. 人工验证清单

### 安装和版本

- 使用管理员或当前用户运行 `eVideo-1.0.0-Setup.exe`。
- 选择与现有正式安装一致的安装目录，保留现有 `data`。
- 启动后确认界面版本显示 `1.0.0`。
- 在“关于”或开发者信息中确认 build 为 `1gjplla69xlb5`。

### 正式用户数据

- 首页和侧栏应显示现有 14 个项目。
- 最近项目、项目名和最近打开时间应恢复。
- 确认当前用户入口使用正式用户资料，而不是临时隔离数据。
- 打开一个现有项目，确认文档、画布和会话仍可读取。

### 模型目录

- 进入 `设置 → 模型目录`。
- 确认现有 `Synthetic Kling` Connection 和 Kling Image 4.0 可见。
- 确认模型请求正常返回，不出现空模型或持续加载。
- 编辑当前 Kling 视频模型。
- 确认本地 Model ID、远端 Model ID可以编辑。
- 确认现有模型编辑页可见并可使用“Kling 内置模型”选择。
- 选择 `Kling 4.0 Video` 后，应得到：

```text
Profile        klingVideo4
localModelId   kling-video-4.0
remoteModelId  kling-4.0
```

- 保存后检查旧模型是否归档、默认视频模型是否被清空。
- 如需真实视频调用，重新将 `Kling 4.0 Video` 设为视频默认模型。

### 刷新和重开

- 保存模型编辑后刷新页面。
- 关闭并重新打开应用。
- 确认项目列表、模型目录和更新后的模型身份均保留。

## 8. 本轮未验证项

- `installVerified=false`：本轮没有执行安装器，也没有改写正式注册表或系统运行时。
- 两个安装包均为 `NotSigned`，不能据此认定 Defender/SmartScreen 告警已解决。
- 未发起真实图片或视频供应商调用。
- 未执行完整人工项目打开、画布渲染和模型保存流程。

这些项目由负责人按本交接单进行人工验证。

## 9. 证据文件

同目录下：

- `receipt.json`
- `SHA256SUMS.txt`
- `build.log`
- `eVideo-1.0.0-Setup.exe`
- `eVideo-1.0.0-Offline-Setup.exe`

```text
WINDOWS_V1_0_0_PACKAGED
MANUAL_VALIDATION_PENDING
```
