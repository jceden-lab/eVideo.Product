# eVideo 图片生成与画布交互验收准备报告

日期：2026-12-10（Asia/Shanghai）

状态：

```text
IMAGE_ACCEPTANCE_READY
VIDEO_ACCEPTANCE_READY
```

图片与视频状态分别成立。图片链路已完成预检并满足真实调用条件；视频链路因模型 Profile 与 Catalog 执行定义不一致，在提交前阻断。

配置更新后复验：负责人已将视频参数调整为 720p。Catalog revision `11` 已确认 `durationSeconds=5`、`resolution=720p`，但 Profile 仍为 `klingVideoOmni`，执行定义仍为空，因此视频继续在供应商 POST 前阻断。

后续更新：负责人已将正式视频模型切换为 `klingVideo4`。真实 5 秒、720p 视频任务已成功完成，画布显示、播放、刷新和项目重开均通过，详见 `realVideoAcceptance01Report.md`。

本报告记录 IMAGE-ACCEPTANCE-01 的预检结果，并与后续获授权的 REAL-MEDIA-ACCEPTANCE-01 实调事实交叉核对。真实图片调用、任务 ID、文件、画布显示和费用证据见 `realMediaAcceptance01Report.md`。

## 1. 工作区与源码基线

| 项目 | 实际值 |
| --- | --- |
| 唯一工作区 | `E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product` |
| 源码入口 | `toonflow/` |
| 分支 | `codex/eVideo-V0.1.0.0` |
| HEAD | `4d9c70ab7cc8e04402b9a9f6611a8a13bf2b95ca` |
| 开始前已跟踪修改 | 23 |
| 开始前未跟踪状态条目 | 18 |
| 正式安装版 | eVideo `0.1.2` |
| build | `3qa0bpxyyx3si` |
| 内置 Bun | `1.4.4` |
| Bun SHA-256 | `CB1D8E6564E655E49D30CEAD359750A1CBBD12F42651CAA4B62244D7BD93C244` |

安装版版本和 build 来自：

`C:\Users\love_\AppData\Local\local.evideo.desktop\stable\app\Resources\version.json`

安装数据根目录：

`C:\Users\love_\AppData\Local\local.evideo.desktop\stable\data`

正式 V2 Catalog：

`C:\Users\love_\AppData\Local\eVideo\data\localModelCatalog\modelCatalog.sqlite`

本轮未执行 reset、clean、checkout、restore，未切换分支，未修改正式 Catalog、Connection、API Key、DPAPI 凭据、依赖、lockfile 或安装程序。除本报告和最终验收报告外，未修改应用源码。

## 2. 正式安装版节点插件

通过正式安装版本机 API `GET /api/nodes/get` 检查：

| 节点 | 显示名 | 版本 | 来源 | 启用 | loadError |
| --- | --- | --- | --- | --- | --- |
| `imageNode` | 图片 | `2.0.0` | builtin | true | 空 |
| `imageGenerationNode` | 图片生成 | `2.0.0` | builtin | true | 空 |
| `videoGenerationNode` | 视频生成 | `2.0.0` | builtin | true | 空 |

安装文件实际存在：

`C:\Users\love_\AppData\Local\local.evideo.desktop\stable\data\nodes\imageNode.umd.js`

`C:\Users\love_\AppData\Local\local.evideo.desktop\stable\data\nodes\imageGenerationNode.umd.js`

`C:\Users\love_\AppData\Local\local.evideo.desktop\stable\data\nodes\videoGenerationNode.umd.js`

状态：`IMPLEMENTED_AND_TESTED`。

## 3. 图片模型与 Connection

V2 Catalog revision 为 `10`，schema version 为 `2`。

Connection：

| 字段 | 值 |
| --- | --- |
| UI 名称 | `Synthetic Kling` |
| ID | `eVideo955f9c6917ca4ca38b84466b4180a028` |
| Protocol | `kling-video` |
| Endpoint | `https://api-beijing.klingai.com` |
| enabled | true |
| timeout | 60 |
| retries | 0 |
| 自定义 Headers | 无 |

图片模型：

| 字段 | 值 |
| --- | --- |
| UI 名称 | `Kling Image 4.0` |
| localModelId | `kling-image-4.0` |
| remoteModelId | `kling-4.0` |
| Profile | `klingImage4`，version 1 |
| Adapter | `klingImage` |
| implementationKey | `localProviders.klingImage` |
| executionKind | `real` |
| task entry | `POST /image-generation/kling-4.0` |
| 分辨率 | `2k`、`4k`、`8k` |
| 最低分辨率 | `2k` |

静态解析结果：

```json
{
  "profile": "klingImage4",
  "capability": "image",
  "resolved": {
    "key": "klingImage4",
    "localModelId": "kling-image-4.0",
    "remoteModelId": "kling-4.0",
    "taskEntry": "POST /image-generation/kling-4.0"
  }
}
```

源码证据：

- `packages/modelCatalog/klingCatalog.ts` 定义 `klingImage4` 的本地 ID、远端 ID、任务入口和最低 `2k` 能力。
- `packages/modelCatalog/protocolRegistryA1.ts` 将 `klingImage` 注册为 `kling-video` Protocol 下 `executionKind: "real"` 的图片 Adapter。
- `apps/server/src/utils/media/localProviders.ts` 的 `klingDefinition()`、`createAdapter()`、`generateImage()` 构造真实 Kling 请求并通过 `/tasks` 查询。
- `apps/server/src/utils/media/generation.ts` 的 `generateMedia()` 解析真实 Adapter、轮询结果、下载并写入工作区。

“Synthetic Kling”只是 Connection 的显示名称，不是执行类型。真实调用成功、供应商任务 ID 返回、结果文件和 billing 数据返回，进一步排除了 loopback 或 mock 路径。

状态：`IMPLEMENTED_AND_TESTED`。Connection 名称与真实语义不一致，保留为 P2 可维护性问题。

## 4. 视频模型预检与阻断

以下记录视频模型修复前的初始预检，用于保留阻断原因；该阻断已在后续模型切换后解除。

当前 Catalog 配置：

| 字段 | 值 |
| --- | --- |
| UI 名称 | `Kling Video Omni 4.0` |
| localModelId | `kling-video-omni-4.0` |
| remoteModelId | `kling-video-omni-4.0` |
| Profile | `klingVideoOmni`，version 1 |
| Adapter 注册 | `klingVideoOmni` |
| Adapter executionKind | `real` |
| Catalog revision | 11 |
| Catalog settings | `durationSeconds=5`、`resolution=720p` |

无费用静态解析结果：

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

`klingCatalogModelByProfile("klingVideoOmni", "video")` 返回 `null`。因此旧 Omni Profile 虽然能找到 Adapter 注册，却找不到真实 Catalog 执行定义，进入供应商 POST 前就会失败。

负责人已将正式模型设置改为 `720p`，本轮复验确认时长和分辨率满足硬性条件。但 Profile 和远端模型 ID 没有改为可执行的 `klingVideo4` / `kling-4.0`，执行定义仍为空，因此仍不能提交。

结论：

- 旧 `klingVideoOmni` 与当前可执行 `klingVideo4` 不是同一模型身份，不得混称。
- 720p 参数配置正确不代表执行定义已可解析。
- 本轮真实视频任务数必须为 0。
- 视频状态：`BLOCKED`。

## 5. 画布节点创建、图片输出与恢复

隔离项目：

`output/imageAcceptance01/ia01-20261210-141716/project`

节点：

| 字段 | 值 |
| --- | --- |
| nodeId | `83e7dbc0-3696-4b11-9959-1cc22a9cdec7` |
| canvas node type | `remote-imageGenerationNode` |
| label | `图片生成 · REAL-MEDIA-01` |
| prompt | `一张简洁的未来城市街景概念图，单个主体，构图清晰，低细节要求。` |
| model | `["eVideo955f9c6917ca4ca38b84466b4180a028","kling-image-4.0"]` |
| size | `2k` |
| ratio | `16:9` |
| resultType | `single` |
| n | 1 |
| output | `assets/generated/imagea294f6ea3abb4365b657a411cb1342360.png` |
| MIME | `image/png` |

画布保存文件：

`output/imageAcceptance01/ia01-20261210-141716/project/画布1.json`

画布 JSON SHA-256：

`C0444F62E22B13D1D4E12192935AE04A20F6482867CD334F3916E0F307C5A2EA`

正式安装版页面实际加载 `<img alt="生成图片">`，浏览器报告：

```text
complete=true
naturalWidth=2720
naturalHeight=1536
```

刷新后重新加载同一图片：

```text
complete=true
naturalWidth=2720
naturalHeight=1536
```

返回项目列表并再次打开隔离项目后，节点、prompt、模型参数和图片继续显示。

状态：

- 画布创建和显示：`IMPLEMENTED_AND_TESTED`。
- 参数保存与恢复：`IMPLEMENTED_AND_TESTED`。
- `assets` 缺失时创建输出目录：`IMPLEMENTED_AND_TESTED`；实际输出写入了新 `assets/generated` 路径。
- 刷新和项目重开恢复：`IMPLEMENTED_AND_TESTED`。

截图证据：

- `output/playwright/realMediaAcceptance01/.playwright-cli/page-2026-12-10T06-47-45-720Z.png`
- `output/playwright/realMediaAcceptance01/.playwright-cli/page-2026-12-10T06-48-13-735Z.png`
- `output/playwright/realMediaAcceptance01/.playwright-cli/page-2026-12-10T06-49-17-386Z.png`

## 6. 图片生成节点直接生成证据

生产调用链：

```text
imageGenerationNode
  -> nodeAi.generateImage()
  -> POST /api/ai/media/generate
  -> mediaTasks.start()
  -> generateMedia()
  -> resolveLocalMediaProvider()
  -> Kling Image Adapter
  -> external task query
  -> download
  -> workspace asset
  -> outputs.image
```

源码入口：

- `packages/nodes/imageGenerationNode/src/index.vue` 的 `generationInput`、`startGeneration` 和输出写入。
- `packages/nodeScaffold/src/nodeAi.ts` 的任务 ID、提交和状态查询。
- `apps/server/src/routes/ai/media/generate.ts` 的请求校验和任务启动。
- `apps/server/src/utils/media/tasks.ts` 的持久任务、状态和恢复。
- `apps/server/src/utils/media/generation.ts` 的 Adapter 执行、下载和落盘。
- `apps/server/src/utils/media/localProviders.ts` 的 Kling Image 真实请求。

真实结果：

- 内部 taskId：`a294f6ea-3abb-4365-b657-a411cb134236`
- 供应商 task ID：`959878154628631823`
- 最终状态：`succeeded`
- resumable：false
- 图片输出数：1
- 文件：`assets/generated/imagea294f6ea3abb4365b657a411cb1342360.png`
- PNG，2720×1536，4,525,486 bytes
- SHA-256：`7FD050184C5164E4F96ACEE2AD613D220DA634103F58EBF9E6322D9577FA0852`

状态：`IMPLEMENTED_AND_TESTED`。

提交前使用 `ratio=auto` 曾被本地 Zod 校验以 HTTP 400 拒绝，没有创建任务或调用供应商。改用 Catalog 支持的显式 `16:9` 后提交成功。该问题不阻断真实链路，但保留为 P2：Catalog 和 UI 暴露 `auto`，服务端公共 Schema 不接受它。

## 7. Chat 驱动画布生成图片的工具链

现有工具：

- `getCanvas`
- `findCanvasNodes`
- `getCanvasNodes`
- `getCanvasEdges`
- `getNodeTools`
- `addNode`
- `nodeTools`
- 图片生成节点的 `getConfig`、`setConfig`、`setPrompt`、`generateImage`
- `useNodeGeneration` 注册的 `getGenerationStatus`、`cancelGeneration`

源码证据：

- `packages/tools/canvas/src/runtime.ts` 定义画布读取、节点创建和 `nodeTools` 动态调用。
- `apps/web/src/pages/workspace/panels/canvas/useCanvasTools.ts` 的 `addNode` 和 `nodeTools` 分支。
- `apps/web/src/pages/workspace/panels/canvas/canvasQueries.ts` 的 `findCanvasNodes`、`getCanvasNodes`、`getNodeTools`。
- `packages/nodes/imageGenerationNode/src/index.vue` 的 `getConfig`、`setConfig`、`setPrompt`、`generateImage`。
- `packages/nodeShared/src/useNodeGeneration.ts` 的任务身份持久化、`getGenerationStatus`、恢复和输出回填。

状态：`IMPLEMENTED_NOT_VERIFIED`。

本轮没有再次调用 Chat/Agent 生成图片，也没有把直接节点真实调用冒充为 Chat 驱动验收。Chat 画布生成的完整无费用或真实端到端证据仍需后续单独执行。

## 8. 图片编辑 UI

现有 UI 能力：

- 局部重绘。
- 原图、蒙版和涂色引导图加载。
- 修改重绘 prompt。
- 额外图片参考。
- 生成编辑结果。
- 结果进入新图片生成节点，原图保留。
- 光照、多角度、全景和标记能力。

源码证据：

- `packages/nodes/imageGenerationNode/src/index.vue` 的 `startEditor("inpaint")`、`confirmInpaint()`、`buildInpaintRequest()`。
- `packages/nodes/imageNode/src/imageInpaint.ts` 的 `useImageInpaint()` 校验原图、蒙版、引导图尺寸，并在本地合成结果以保留蒙版外像素。
- `packages/nodes/imageNode/src/useImageVariationNode.ts` 创建新的 `remote-imageGenerationNode`，不覆盖父图片节点。

状态：`IMPLEMENTED_NOT_VERIFIED`。

本轮没有调用真实图片编辑 API，也没有完成编辑结果刷新与重开验收。图片编辑 Agent 专用工具和选中图片自动 prompt 回填按范围明确未实现，不作为本轮真实验收阻断项。

## 9. 无费用测试与类型检查

使用正式安装版锁定 Bun `1.4.4` 执行：

```text
tests/modelCatalogA1
tests/modelCatalogV2
tests/realModelAcceptance04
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

说明：

- 系统 PATH 中的 Bun `1.3.13` 与当前 `undici` 组合出现 Web IDL 兼容错误，故不作为有效验证运行时。
- 使用正式安装版 Bun `1.4.4` 和 30 秒测试超时后，全套 52 项通过。
- 这些测试证明 Catalog、迁移、Protocol/Profile/Adapter 解析、Chat Runtime 合成流、取消与持久化。
- 现有测试没有直接覆盖 Kling HTTP 请求、真实供应商结果下载、图片编辑 UI 或 Chat 生成入画布的完整 E2E。

## 10. Synthetic、Mock 与真实供应商的边界

| 层级 | 本轮证据 | 状态 |
| --- | --- | --- |
| Catalog/Profile/Adapter 静态解析 | 自动化测试与静态调用 | `IMPLEMENTED_AND_TESTED` |
| 画布节点本地保存 | 画布 JSON 与重开 | `IMPLEMENTED_AND_TESTED` |
| Mock 文件写入 | 不作为真实验收替代品 | `MOCK_ONLY` |
| 真实 Kling Image 请求 | 供应商接单并成功返回 | `IMPLEMENTED_AND_TESTED` |
| 真实文件下载和落盘 | PNG 与 SHA-256 | `IMPLEMENTED_AND_TESTED` |
| 画布实际加载图片 | 浏览器 natural size 与截图 | `IMPLEMENTED_AND_TESTED` |
| Chat 驱动图片生成 | 仅有源码链，无本轮 E2E | `IMPLEMENTED_NOT_VERIFIED` |
| 图片编辑真实调用 | 本轮未调用 | `NOT_VERIFIED` |

文件存在、节点路径存在和 UI 实际加载已分别取证，未互相替代。

## 11. 阻断项与非阻断项

阻断项：

- 视频旧 `klingVideoOmni` Profile 缺少 Catalog 执行定义。
- 初始阻断已通过切换到 `klingVideo4`、`kling-video-4.0`、`kling-4.0` 解除。

非阻断项：

- Connection 名称 `Synthetic Kling` 与实际真实 Kling 语义不一致。
- `ratio=auto` 在 Catalog/UI 可见但被公共 Schema 拒绝。
- 最终媒体任务记录没有持久化供应商 task ID、usage 和 billing；供应商响应中已观察到这些值，但后续本地记录无法完整复现。
- 图片编辑 UI 与 Chat 图片生成编排仍未做端到端验证。

## 12. E1、E2、E3 后续验收计划

### E1：画布图片生成节点直接生成

前置：

- 继续使用可执行 `klingImage4`。
- 使用最低支持档 `2k`、单张输出。
- 累计输出不得超过 5 张。
- UNKNOWN 后只按原 ID 查询，不重新提交。

通过标准：

- 供应商接单并返回任务 ID。
- 任务成功。
- 文件下载并记录格式、大小、尺寸和 SHA-256。
- 节点 `outputs.image` 正确。
- 画布实际显示。
- 刷新和项目重开恢复。

本轮结果：已通过，生成 1 张。

### E2：Chat 驱动画布生成图片

前置：

- 使用现有生产 Agent Runtime 和画布工具。
- 不另建生成客户端。
- 提交前固定单张和最低分辨率。

步骤：

```text
用户项目 Chat 提出图片生成需求
  -> getCanvas / findCanvasNodes
  -> addNode
  -> getNodeTools
  -> node:setConfig
  -> node:setPrompt
  -> node:generateImage
  -> node:getGenerationStatus
  -> 回读 node.outputs.image
  -> 验证画布显示、刷新和重开
```

本轮未执行，状态 `IMPLEMENTED_NOT_VERIFIED`。

### E3：现有图片编辑 UI

前置：

- 使用本地图片或已验收图片。
- 不调用真实编辑 API，直到单独授权。

通过标准：

- 原图和蒙版正常加载。
- 编辑 prompt 和参考图片传递正确。
- 结果创建新节点。
- 原图不被覆盖。
- 刷新和项目重开后原图与结果均恢复。

本轮未执行，状态 `NOT_VERIFIED`。

## 13. 是否具备真实图片调用条件

具备。

- Connection、Protocol、Profile、Adapter、Endpoint 均可解析。
- executionKind 为 `real`。
- 节点插件启用且无加载错误。
- 图片节点已在隔离项目创建并显示。
- 参数和输出可保存、读取和恢复。
- 真实调用已经成功完成。

视频不具备真实调用条件，当前不得创建视频任务。

```text
IMAGE_ACCEPTANCE_READY
VIDEO_ACCEPTANCE_READY
```
