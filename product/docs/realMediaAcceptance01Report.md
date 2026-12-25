# eVideo REAL-MEDIA-ACCEPTANCE-01 图片与视频真实模型受控验收报告

日期：2026-12-10（Asia/Shanghai）

最终状态：

```text
IMAGE_ACCEPTED_VIDEO_ACCEPTED
```

图片：已接受。

视频：首次运行提交前阻断；后续补验已通过，真实视频任务数为 1。详见 `realVideoAcceptance01Report.md`。

配置更新后复验：负责人已将视频参数改为 720p。Catalog revision `11` 已确认 5 秒、720p，但模型仍指向 `kling-video-omni-4.0` / `klingVideoOmni`，静态执行定义仍为 `null`。本轮没有创建视频任务。

本轮真实调用上限：

| 类型 | 上限 | 实际 |
| --- | --- | --- |
| 图片输出文件 | 5 | 1 |
| 视频任务 | 1 | 1 |

## 1. 工作区与安装版基线

| 项目 | 实际值 |
| --- | --- |
| 唯一工作区 | `E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product` |
| 源码入口 | `toonflow/` |
| 分支 | `codex/eVideo-V0.1.0.0` |
| HEAD | `4d9c70ab7cc8e04402b9a9f6611a8a13bf2b95ca` |
| 开始前已跟踪修改 | 23 |
| 开始前未跟踪状态条目 | 18 |
| 安装版 | eVideo `0.1.2` |
| build | `3qa0bpxyyx3si` |
| 内置 Bun | `1.4.4` |
| Bun SHA-256 | `CB1D8E6564E655E49D30CEAD359750A1CBBD12F42651CAA4B62244D7BD93C244` |

版本文件：

`C:\Users\love_\AppData\Local\local.evideo.desktop\stable\app\Resources\version.json`

正式 V2 Catalog：

`C:\Users\love_\AppData\Local\eVideo\data\localModelCatalog\modelCatalog.sqlite`

Catalog revision：`10`，schema version：`2`。

未执行 reset、clean、checkout、restore，未切换分支或 HEAD。未修改正式模型配置、Connection、API Key、DPAPI 凭据、Chat 主链路、依赖、lockfile 或安装程序。

## 2. 图片模型真实身份

| 字段 | 值 |
| --- | --- |
| UI 模型名 | `Kling Image 4.0` |
| Connection UI 名 | `Synthetic Kling` |
| Connection ID | `eVideo955f9c6917ca4ca38b84466b4180a028` |
| Protocol | `kling-video` |
| Endpoint | `https://api-beijing.klingai.com` |
| localModelId | `kling-image-4.0` |
| remoteModelId | `kling-4.0` |
| Profile | `klingImage4`，version 1 |
| Adapter | `klingImage` |
| implementationKey | `localProviders.klingImage` |
| executionKind | `real` |
| 任务入口 | `POST /image-generation/kling-4.0` |

媒体任务回读的模型快照：

```json
{
  "connectionId": "eVideo955f9c6917ca4ca38b84466b4180a028",
  "modelId": "kling-image-4.0",
  "remoteModelId": "kling-4.0",
  "displayName": "Kling Image 4.0",
  "protocolId": "kling-video",
  "capabilityId": "image",
  "profile": {
    "id": "klingImage4",
    "version": 1
  },
  "adapterId": "klingImage",
  "executionKind": "real"
}
```

身份判断：

- “Synthetic Kling” 只是 Connection 显示名称，不是 Synthetic Adapter。
- Protocol、Endpoint、Profile、Adapter 和 `executionKind=real` 均指向真实 Kling 图片执行。
- 实际供应商接受了任务并返回结果，排除了 loopback 或 mock 执行。

状态：`IMPLEMENTED_AND_TESTED`。

## 3. 真实图片调用

### 3.1 隔离项目

`E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product\output\imageAcceptance01\ia01-20261210-141716\project`

Prompt：

`一张简洁的未来城市街景概念图，单个主体，构图清晰，低细节要求。`

请求参数：

| 参数 | 值 |
| --- | --- |
| model | `kling-image-4.0` |
| size | `2k` |
| ratio | `16:9` |
| resultType | `single` |
| n | 1 |
| watermark | false |

`2k` 是当前 `klingImage4` 的最低支持档；没有通过修改协议伪造成更低档位。请求为单张输出。

### 3.2 提交前本地拒绝

首次请求使用 UI/Catalog 可选的 `ratio=auto`，被服务端公共图片 Schema 以 HTTP 400 拒绝。

结果：

- 未创建本地媒体任务。
- 未调用供应商。
- 未生成图片。
- 未产生供应商费用。

改用显式 `16:9` 后提交。保留为 P2：`auto` 的 Catalog/UI 暴露与公共 Schema 接受范围不一致。

### 3.3 真实任务

| 字段 | 值 |
| --- | --- |
| 内部 taskId | `a294f6ea-3abb-4365-b657-a411cb134236` |
| 供应商 task ID | `959878154628631823` |
| nodeId | `83e7dbc0-3696-4b11-9959-1cc22a9cdec7` |
| 画布 | `画布1.json` |
| 最终状态 | `succeeded` |
| resumable | false |
| 输出数量 | 1 |

后续使用原内部 taskId 查询本地媒体任务状态，返回：

```json
{
  "taskId": "a294f6ea-3abb-4365-b657-a411cb134236",
  "state": "succeeded",
  "resumable": false,
  "nodeId": "83e7dbc0-3696-4b11-9959-1cc22a9cdec7",
  "canvasPath": "画布1.json"
}
```

任务记录路径：

`C:\Users\love_\AppData\Local\local.evideo.desktop\stable\data\mediaTasks\workspacec106ff171886c31d2d125d34732cf2ca67c742001d1f0c5d9ded5a547ceffc5a\taska294f6ea3abb4365b657a411cb134236.json`

发现的问题：最终持久化 checkpoint 仍显示 `phase=submitting`，`providerData.externalTaskId` 保存的是本地 taskId，未保留响应中的供应商 task ID、usage 和 billing。任务结果本身、文件、节点输出和画布显示均正常；该问题是非阻断的可追溯性缺陷。

## 4. 图片文件和节点输出

文件：

`output/imageAcceptance01/ia01-20261210-141716/project/assets/generated/imagea294f6ea3abb4365b657a411cb1342360.png`

| 检查 | 实际值 |
| --- | --- |
| 格式 | PNG |
| 尺寸 | 2720×1536 |
| 大小 | 4,525,486 bytes |
| SHA-256 | `7FD050184C5164E4F96ACEE2AD613D220DA634103F58EBF9E6322D9577FA0852` |
| 项目中文件数 | 1 |

节点 `outputs.image`：

```json
{
  "mimeType": "image/png",
  "url": "assets/generated/imagea294f6ea3abb4365b657a411cb1342360.png"
}
```

节点 `mediaTask`：

```json
{
  "taskId": "a294f6ea-3abb-4365-b657-a411cb134236",
  "nodeId": "83e7dbc0-3696-4b11-9959-1cc22a9cdec7",
  "canvasPath": "画布1.json",
  "state": "succeeded",
  "applied": true,
  "resumable": false
}
```

原始 prompt 从画布节点 `data.prompt` 和 `data.promptModel[0].text` 均可读回。

## 5. 画布显示、刷新和重开

通过正式安装版页面打开隔离项目：

- 节点标题显示 `图片生成 · REAL-MEDIA-01`。
- 页面实际渲染 `<img alt="生成图片">`。
- 浏览器报告 `complete=true`、`naturalWidth=2720`、`naturalHeight=1536`。
- 截图确认画面为非空城市图像，不是占位图。

刷新页面后：

- 项目仍指向同一隔离目录。
- 图片仍加载为 2720×1536。
- 节点和输出未丢失。

返回项目列表并重新打开隔离项目后：

- 节点继续显示。
- 图片继续显示。
- `outputs.image`、prompt、model、size、ratio 和 `mediaTask` 保持。

画布文件：

`output/imageAcceptance01/ia01-20261210-141716/project/画布1.json`

画布 SHA-256：

`C0444F62E22B13D1D4E12192935AE04A20F6482867CD334F3916E0F307C5A2EA`

截图：

- `output/playwright/realMediaAcceptance01/.playwright-cli/page-2026-12-10T06-47-45-720Z.png`
- `output/playwright/realMediaAcceptance01/.playwright-cli/page-2026-12-10T06-48-13-735Z.png`
- `output/playwright/realMediaAcceptance01/.playwright-cli/page-2026-12-10T06-49-17-386Z.png`

状态：

- 文件真实下载并落盘：`IMPLEMENTED_AND_TESTED`
- 节点引用正确：`IMPLEMENTED_AND_TESTED`
- 画布实际加载：`IMPLEMENTED_AND_TESTED`
- 刷新恢复：`IMPLEMENTED_AND_TESTED`
- 项目重开恢复：`IMPLEMENTED_AND_TESTED`

## 6. 图片张数和分辨率

本轮真实输出图片总数：1。

申请档位：`2k`。

供应商实际输出：2720×1536 PNG。

本模型最低支持档位是 `2k`，因此没有使用更低或伪造的分辨率。没有追加生成，没有为改善效果重试。

## 7. 视频模型真实身份与阻断

当前正式配置：

| 字段 | 值 |
| --- | --- |
| UI 名称 | `Kling Video Omni 4.0` |
| Connection ID | `eVideo955f9c6917ca4ca38b84466b4180a028` |
| Protocol | `kling-video` |
| localModelId | `kling-video-omni-4.0` |
| remoteModelId | `kling-video-omni-4.0` |
| Profile | `klingVideoOmni`，version 1 |
| Adapter 注册 | `klingVideoOmni` |
| Adapter executionKind | `real` |
| Catalog revision | 11 |
| settings duration | 5 秒 |
| settings resolution | 720p |

无费用静态执行定义检查：

```json
{
  "klingVideoOmni": null,
  "klingVideo4": {
    "localModelId": "kling-video-4.0",
    "remoteModelId": "kling-4.0",
    "taskEntries": [
      "POST /text-to-video/kling-4.0",
      "POST /image-to-video/kling-4.0",
      "POST /omni-video/kling-4.0"
    ]
  }
}
```

证据：

- `packages/modelCatalog/klingCatalog.ts` 的 `klingCatalogModelByProfile()` 对 `klingVideoOmni` 返回空。
- 静态 `klingVideo4` 定义存在且远端模型 ID 为 `kling-4.0`。
- 当前正式模型没有指向 `klingVideo4`。
- 负责人已把分辨率改为 720p，但 Profile 和远端模型 ID 没有同步改为可执行定义。

因此：

- 不得把旧 Kling Video Omni 4.0 和 Kling 4.0 Video 宣称为同一模型。
- 不得修改或迁移正式配置后自行继续。
- 必须在供应商 POST 前停止。

真实视频任务：

- 创建数：0。
- task ID：无。
- 下载数：0。
- 费用：0；未调用供应商。

视频状态：`BLOCKED`。

## 8. 供应商 usage 与费用

图片：

- 供应商响应提供 billing：
  `charge_type=cash`、`cash_type=test_balance`、`amount=0.4`、`currency=CNY`、`list_price=0.4`。
- Provider usage 为 `null`，记为 `UNKNOWN`。
- 后续本地任务记录未持久化上述 usage/billing，属于可追溯性缺陷。

视频：

- 未提交，费用为 0。

没有把供应商未提供的 usage 估算成数值，也没有把未知 usage 记为 0。

## 9. 失败、UNKNOWN 和停止记录

图片：

- `ratio=auto` 本地 HTTP 400：未提交供应商、未创建任务、未计费。
- 显式 `16:9` 后只提交 1 个真实任务。
- 没有出现供应商 5xx、UNKNOWN 或重复提交。
- 成功后未追加任务。

视频：

- 初次预检因 Profile/执行定义不一致阻断；当时另有 1080p 配置问题。
- 配置更新后再次复验，720p 已修正，但 `klingVideoOmni` 执行定义仍为空，因此在供应商 POST 前再次停止。
- 没有使用 UNKNOWN 替代任务。
- 没有创建第二个任务。

现有保护保持启用：

- 自动重试为 0。
- Kling 请求禁止重定向。
- Endpoint DNS/公网地址安全策略未关闭。
- UNKNOWN 路径要求保留原任务 ID，只查询、不重新提交。

## 10. 无费用测试证据

使用正式安装版 Bun `1.4.4`：

```text
tests/modelCatalogA1
tests/modelCatalogV2
tests/realModelAcceptance04
--timeout 30000
```

结果：

```text
52 pass
0 fail
256 expect() calls
8 files
```

类型检查：

```text
@toonflow/server                  pass
@toonflow/web                     pass
@toonflow/node-shared             pass
@toonflow/node-image-generation   pass
@toonflow/node-video-generation   pass
@toonflow/node-image              pass
```

系统 PATH 中的 Bun `1.3.13` 与当前 `undici` 出现 Web IDL 兼容错误，未作为有效结果；安装版 Bun `1.4.4` 下测试通过。

## 11. 现有图片编辑与 prompt 回填暂缓说明

现有 UI 源码包含：

- 局部重绘。
- 原图、蒙版和引导图。
- 重绘 prompt。
- 参考图片。
- 结果创建新图节点。
- 光照、多角度、全景和标记。

源码入口：

- `packages/nodes/imageGenerationNode/src/index.vue`
- `packages/nodes/imageNode/src/imageInpaint.ts`
- `packages/nodes/imageNode/src/useImageVariationNode.ts`

本轮未调用真实图片编辑 API，未把现有 UI 按钮存在认定为编辑链路已验收。

明确暂缓：

- 选中图片自动回填原 prompt。
- 多张历史图片切换时自动恢复对应 prompt。
- 资产级 prompt、参数和 lineage sidecar。
- Chat 驱动完整图片编辑闭环。
- `node:editImage` Agent 专用工具。

这些能力不是本轮图片真实生成和画布显示验收的阻断条件。

## 12. 发现的问题与最小修复建议

### P1：视频旧 Profile 不可执行

影响：

- `klingVideoOmni` 可被旧配置选中，但找不到真实 Catalog 定义。
- 直接阻断视频真实调用。

最小建议：

- 由负责人确认旧 Omni 4.0 与 `klingVideo4` 的产品映射。
- 仅在单独授权后做显式迁移；默认配置同时改为符合验收要求的参数。
- 迁移前保持视频调用阻断。

### P2：`ratio=auto` 本地 Schema 不一致

Catalog 和节点 UI 暴露 `auto`，服务端公共图片 Schema 不接受。

最小建议：

- 统一公共 Schema 和 Profile 能力投影，或从当前模型节点选项移除 `auto`。
- 保持服务端最终校验，不放宽未知值。

### P2：供应商任务追踪字段未持久化

外部 task ID、usage、billing 在任务响应中出现，但最终本地 checkpoint 没有保留。

最小建议：

- 确保 Adapter 每次 checkpoint 保存使用任务内同一最新对象。
- 增加任务重开后的 provider task ID、usage、billing 回读测试。
- UNKNOWN 场景更需该字段，以防止创建替代任务。

### P2：Connection 显示名称有歧义

`Synthetic Kling` 实际绑定真实 Kling Endpoint 和 Real Adapter。

最小建议：

- 后续由负责人统一改名或在只读信息中明确标记 `REAL`。
- 本轮不修改正式配置。

## 13. 首次运行结论

图片：

- 真实供应商请求已发出。
- 供应商接受并返回任务 ID。
- 任务最终成功。
- 图片真实下载并落盘。
- `outputs.image` 正确。
- 画布实际显示。
- 刷新和项目重开恢复。
- 原始 prompt 和模型参数可回读。
- 生成 1 张，未超过 5 张限制。

结论：`IMAGE_ACCEPTED`。

视频：

- 模型身份存在冲突。
- `klingVideoOmni` 缺少可执行 Catalog 定义。
- 当前配置已调整为 5 秒、720p，但 Profile 和远端模型 ID 仍不可执行。
- 真实任务数为 0。

结论：`VIDEO_BLOCKED`。

## 14. 配置更新后的首次复验记录

复验时间：2026-12-10（Asia/Shanghai）。

负责人更新后的 Catalog：

| 项目 | 实际值 |
| --- | --- |
| revision | 11 |
| durationSeconds | 5 |
| resolution | 720p |
| localModelId | `kling-video-omni-4.0` |
| remoteModelId | `kling-video-omni-4.0` |
| Profile | `klingVideoOmni` |
| Catalog SHA-256 | `51F22341A967931ACB3F9BE0ED4A489C043A44B5DC258B756C080ECF4085C9E3` |

无费用复验：

```json
{
  "klingVideoOmni": null,
  "klingVideo4": {
    "localModelId": "kling-video-4.0",
    "remoteModelId": "kling-4.0",
    "taskEntries": [
      "POST /text-to-video/kling-4.0",
      "POST /image-to-video/kling-4.0",
      "POST /omni-video/kling-4.0"
    ]
  }
}
```

停止结果：

- 未创建视频验收项目。
- 未创建视频生成任务。
- 未调用 Kling 视频接口。
- 新增视频任务数：0。
- 供应商费用：0。

需要负责人继续调整的是模型身份，而不是 720p 参数：将正式视频模型切换到具有可执行 Catalog 定义的 `klingVideo4` / `kling-video-4.0` / `kling-4.0` 后，才能重新进入唯一一次真实视频任务验收。

## 15. 后续真实视频补验

负责人将正式视频模型切换为 `klingVideo4` 后，补验使用 eVideo `1.0.0`、build `1gjplla69xlb5`：

- 内部 taskId：`97fa3754-69c9-436b-9081-b515eec8ad98`
- 供应商 task ID：`959897882281641169`
- 终态：`succeeded`
- 真实视频任务数：1
- 请求：5 秒、720p、16:9、SDR
- 实际：1280×720 H.264/AAC，约 5.042 秒
- 文件 SHA-256：`8CD4EE43F926BE70FA932375FBC3F41FD14BDE9AB20C37502EAEFC6A607CE3E6`
- 画布显示、播放、刷新和项目重开均通过
- 供应商 billing：5 CNY 测试余额

视频补验详细证据见 `realVideoAcceptance01Report.md`。

```text
IMAGE_ACCEPTED_VIDEO_ACCEPTED
```

本轮完成后停止，不进入图片编辑、prompt 回填、资产元数据重构或其他未授权功能。
