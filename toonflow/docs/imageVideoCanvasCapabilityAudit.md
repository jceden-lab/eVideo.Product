# eVideo 图片、视频与画布能力审查及验收评估

日期：2026-12-10（上海）

最终状态：

```text
IMAGE_VIDEO_CANVAS_AUDIT_COMPLETE
```
本轮只检查源码、现有文档与已有测试，没有调用真实图片或视频 API，没有创建供应商任务，没有修改模型配置、Connection、API Key、DPAPI 凭据、应用源码、依赖、lockfile 或正式项目数据。除本报告外未新增或修改文件。

## 1. 工作区与源码基线

| 项目 | 实际值 |
| --- | --- |
| 唯一工作区 | `E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product` |
| 产品实现入口 | `toonflow/` |
| 当前分支 | `codex/eVideo-V0.1.0.0` |
| HEAD | `4d9c70ab7cc8e04402b9a9f6611a8a13bf2b95ca` |
| 开始前已跟踪修改 | 23 |
| 开始前未跟踪条目 | 17 |

开始前已跟踪修改：

```text
toonflow/apps/desktop/src/connection.ts
toonflow/apps/desktop/src/modelCatalogBridge.ts
toonflow/apps/desktop/src/modelCatalogStore.ts
toonflow/apps/server/src/agent/runtime/index.ts
toonflow/apps/server/src/agent/runtime/requests.ts
toonflow/apps/server/src/agent/runtime/sessions.ts
toonflow/apps/server/src/routes/ai/models.ts
toonflow/apps/server/src/utils/ai/index.ts
toonflow/apps/server/src/utils/ai/models.ts
toonflow/apps/server/src/utils/media/localProviders.ts
toonflow/apps/server/src/utils/network/index.ts
toonflow/apps/server/src/utils/network/transport.ts
toonflow/apps/web/src/components/agent/conversation.vue
toonflow/apps/web/src/components/agent/index.vue
toonflow/apps/web/src/components/modelPopover.vue
toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPreview.ts
toonflow/apps/web/src/components/studio/draftComposer.vue
toonflow/apps/web/src/components/studio/homeComposer.vue
toonflow/apps/web/src/components/studio/projectChat.vue
toonflow/apps/web/src/pages/home/index.vue
toonflow/apps/web/src/pages/workspace/index.vue
toonflow/apps/web/src/stores/settings.ts
toonflow/apps/web/src/stores/workspace.ts
```

开始前未跟踪条目包括现有验收报告、`output/`、`toonflow/tests/`，以及 V2 Chat、Endpoint Policy 和本地网关相关源码。以上内容均按现状只读审查；本报告没有整理、覆盖或撤回它们。

## 2. 审查方法与验证边界

本轮主要通过以下证据判断能力状态：

- 从 Model Catalog、Renderer、Desktop Host、Server Routes、Agent Runtime、画布节点、工作区文件到供应商 Adapter 的调用链。
- 节点数据和画布 JSON 的实际结构，而不是仅检查 UI 是否存在按钮或模型选项。
- 现有合成测试和静态类型检查。
- 既有 `../docs/realChatAcceptance02Report.md` 中已记录的真实 Chat 验收事实；该报告不能替代图片、视频或画布生成验收。

本轮没有：

- 调用 Kling 或任何真实图片、图片编辑、视频 API。
- 创建真实供应商任务。
- 启动真实生成或轮询供应商任务。
- 对正式安装版做 UI 点击验收。
- 修改生产 Agent Runtime 或尝试绕过画布节点另建生成链路。

## 3. 图片模型现状

### 3.1 V2 Model Catalog 已支持图片能力

状态：`IMPLEMENTED_NOT_VERIFIED`

证据：

- `packages/modelCatalog/protocolRegistryA1.ts:108-118` 定义 `kling-video` 协议同时支持 `image` 和 `video`，并注册 `klingImage` Adapter。
- `packages/modelCatalog/protocolRegistryA1.ts:180-187` 将 `klingImage` 绑定到 `klingImage4`、`klingImage3`、`klingImage3Omni`、`klingImageO1` Profile。
- `packages/modelCatalog/klingCatalog.ts:74-158` 定义四个可执行 Kling Image 模型，包括远端模型 ID、任务入口、分辨率、比例、数量、参考图数量和参考图大小。
- `apps/desktop/src/modelCatalogBridge.ts:123-128` 在 Kling 连接发现模型时返回静态 Kling Catalog，不依赖远程预设。
- `packages/modelCatalog/media.ts:193-220` 只把当前构建作用域中可执行且 Adapter 可解析的图片模型投影给节点。
- `apps/server/src/routes/ai/media/models.ts:1-7` 通过 `u.mediaGeneration.listMediaModels()` 提供给图片/视频节点。

生产 Windows 内测路径使用 `buildScope: "production"`，因此合成 `loopbackImage` 不会进入正式媒体模型列表；`apps/desktop/src/modelCatalogBridge.ts:82` 明确设置该作用域。

### 3.2 图片生成调用链

状态：`IMPLEMENTED_NOT_VERIFIED`

从图片生成节点开始的路径如下：

```text
imageGenerationNode
  -> useNodeAi.generateImage()
  -> POST /api/ai/media/generate
  -> mediaTasks.start()
  -> generateMedia()
  -> resolveLocalMediaProvider()
  -> Kling Image submitTask()
  -> poll /tasks
  -> downloadKlingAsset()
  -> write workspace asset
  -> node outputs.image
```

关键证据：

- `packages/nodes/imageGenerationNode/src/index.vue:159-163` 初始化节点 prompt、promptModel、model、size、ratio 和 `other`。
- `packages/nodes/imageGenerationNode/src/index.vue:225` 将节点输出目录设置为 `assets/${id}`。
- `packages/nodes/imageGenerationNode/src/index.vue:355-371` 提交生成并在成功后把 `{ path, mimeType }` 写入 `outputs.image`。
- `packages/nodeScaffold/src/nodeAi.ts:398-450` 在调用 `/api/ai/media/generate` 前固定任务 ID，提交后轮询 `/api/ai/media/tasks/status`。
- `apps/server/src/routes/ai/media/generate.ts:14-27` 校验图片请求，解析工作区并启动持久媒体任务。
- `apps/server/src/utils/media/generation.ts:437-455` 解析本机媒体 Adapter 并调用 `generateImage`。
- `apps/server/src/utils/media/localProviders.ts:684-701` 构建并提交 Kling Image 请求。
- `apps/server/src/utils/media/generation.ts:463-494` 下载、校验并写入工作区文件。

该链路具备真实执行代码，但没有真实供应商调用证据，因此不能标记为 `IMPLEMENTED_AND_TESTED`。

### 3.3 图片请求参数覆盖

| 参数 | 当前情况 | 状态 |
| --- | --- | --- |
| prompt | `ImageRequest.prompt` 传入 Kling `contents[].type="prompt"` | 已实现 |
| 参考图片 | `images[]` 映射为 `refer_image`，支持 base64、JPG/PNG 和 URL | 已实现 |
| 尺寸/分辨率 | `size` 或 `other.resolution`，按 Profile 校验 | 已实现 |
| 宽高比 | `ratio` 或 `other.aspectRatio`，按 Profile 校验 | 已实现 |
| 图片数量 | `other.n`，按模型 `maxSingle` 校验 | 已实现 |
| 系列图片 | `other.resultType="series"`、`other.seriesAmount` | 已实现 |
| 水印版本 | `other.watermark` -> `watermark_info.enabled` | 已实现 |
| negative prompt | 没有公共字段，Kling Image Builder 不读取 | `NOT_IMPLEMENTED` |
| seed | 没有公共字段，Kling Image Builder 不读取 | `NOT_IMPLEMENTED` |
| 任意模型特有参数 | `other` 可进入 Schema，但 Kling Adapter 只读取已写明的字段 | `PARTIALLY_IMPLEMENTED` |

`other` 不是任意参数透传。`apps/server/src/utils/media/schemas.ts` 允许 `other` 为 JSON 对象，但 `localProviders.ts:340-368` 仅消费 `resultType`、`resolution`、`aspectRatio`、`seriesAmount`、`n` 等已知字段。

### 3.4 文件落盘、任务与来源信息

状态：`PARTIALLY_IMPLEMENTED`

已实现：

- `apps/server/src/utils/media/generation.ts:397-400` 解析输出目录。
- `apps/server/src/utils/media/generation.ts:480-494` 递归创建输出目录，并在发布前记录文件哈希。
- 文件最终位于节点指定的工作区相对目录，例如 `assets/<nodeId>/image<taskId>0.png`。
- 画布节点输出保存相对路径和 MIME，而不是绝对路径。
- 媒体任务 JSON 保存完整请求、节点 ID、画布路径和模型执行快照；`apps/server/src/utils/media/tasks.ts:69-80`、`:504-545`。
- 同一媒体任务记录中的 Kling checkpoint 另存供应商任务 ID、request ID、远端状态、usage 和 billing 摘要；`apps/server/src/utils/media/localProviders.ts:479-495`。

缺口：

- 项目内输出只有 `path + mimeType`，没有独立资产 ID、生成记录 ID、prompt 摘要、参数摘要或来源关系。
- 完整请求保存在宿主数据目录的 `mediaTasks/` 任务记录中，而不是项目内。`apps/server/src/utils/media/tasks.ts:131-133` 使用工作区路径哈希定位任务目录。
- 节点只长期保存 `mediaTask.taskId/state/resumable`；`packages/nodeShared/src/useNodeGeneration.ts:9-22` 不保存请求快照。
- 因此“本机当前任务可追溯”成立，但“随项目迁移、复制到另一台机器、按资产直接审计”不成立。

### 3.5 失败、取消、UNKNOWN 与重复计费风险

状态：`IMPLEMENTED_NOT_VERIFIED`

- Kling 提交遇到 DNS、TLS、超时、连接中断，或服务端 5xx，会标记 `MEDIA_TASK_UNKNOWN`，保留外部任务 ID，不自动重新提交；`apps/server/src/utils/media/localProviders.ts:179-230`、`:645-675`。
- 查询暂时失败、查询不到任务、或 45 分钟轮询超时，也进入 UNKNOWN，不重新创建任务；`localProviders.ts:543-607`。
- 轮询间隔为 3 秒，总上限 45 分钟；`localProviders.ts:540-576`、`:602-606`。
- 同一 Connection 同时只允许一个 Kling 测试任务；`localProviders.ts:617-634`。
- Kling Connection 禁止配置自动重试；`packages/modelCatalog/catalogV2.ts:227-239`。
- 相同任务 ID 只能复用相同请求；请求变化返回 409；`apps/server/src/utils/media/tasks.ts:516-523`。
- 页面关闭或节点卸载只停止等待，不自动取消已提交的远端任务；`packages/nodeScaffold/src/nodeAi.ts:398-449`。
- 用户明确取消 Kling 时，本地状态转为 `unknown`，因为当前没有可安全确认的远端取消接口；`apps/server/src/utils/media/tasks.ts:615-624`。

风险：

- `apps/server/src/routes/ai/media/generate.ts` 仍保留无 `taskId` 的一次性调用路径。画布节点使用持久任务路径，但其他插件或未来的直接媒体调用若遗漏任务 ID，就不会获得同等恢复能力。
- 自动重试为 0，但供应商是否按 `external_task_id` 去重仍取决于 Kling 服务端行为，`NOT_VERIFIED`。

## 4. 视频模型现状

### 4.1 V2 Model Catalog 支持

状态：`IMPLEMENTED_NOT_VERIFIED`

证据：

- `packages/modelCatalog/protocolRegistryA1.ts:188-196` 注册 `klingVideo` Adapter 和全部视频 Profile。
- `packages/modelCatalog/klingCatalog.ts:159-299` 定义 Kling Video 4.0、4.0 Flash、3.0、3.0 Omni、O1 的任务入口和约束。
- `packages/modelCatalog/media.ts:89-152` 把模型约束投影为视频节点的模式、时长、分辨率、比例、声音和自定义参数。
- `packages/nodes/videoGenerationNode/src/index.vue:145-153` 维护 prompt、model、duration、resolution、ratio、mode、audio 和 `other`。
- `packages/nodes/videoGenerationNode/src/index.vue:238-279` 把参考图片、视频、音频、首尾帧和引用顺序组装为视频请求。
- `packages/nodes/videoGenerationNode/src/index.vue:391-396` 在成功后写入 `outputs.video`。

### 4.2 Kling Video Omni 4.0 的实现判断

状态：`PARTIALLY_IMPLEMENTED`

这里存在一个必须在视频真实验收前处理的模型身份冲突：

1. 旧模型 `kling-video-omni-4.0` 迁移后仍映射为 Profile `klingVideoOmni`；`packages/modelCatalog/migrationA1.ts:173-203`。
2. `packages/modelCatalog/catalogOperations.ts:478-480` 仍把 Kling 视频默认 Profile 设为 `klingVideoOmni`。
3. `packages/modelCatalog/protocolRegistryA1.ts:171-177` 仍将 `klingVideoOmni` 注册为可执行 Adapter。
4. 但 `packages/modelCatalog/klingCatalog.ts:74-300` 中没有任何模型的 `profileId` 是 `klingVideoOmni`。
5. `apps/server/src/utils/media/localProviders.ts:615` 先执行 `klingDefinition(execution)`；`:307-315` 通过 `klingCatalogModelByProfile(profileId, capabilityId)` 查找定义。对 `klingVideoOmni` 返回空后直接报“该 Kling 模型尚未适配”。

静态核验结果：

```json
{
  "defaultVideoProfile": {
    "id": "klingVideoOmni",
    "version": 1
  },
  "definition": null
}
```

因此：

- 若负责人所称“Kling Video Omni 4.0”指旧 `kling-video-omni-4.0` / Profile `klingVideoOmni`，当前模型目录解析通过，但真实执行会在进入供应商请求前失败。
- 当前可执行的替代是 `Kling 4.0 Video`：`localModelId=kling-video-4.0`、`remoteModelId=kling-4.0`、`profile=klingVideo4`，它具备 `/omni-video/kling-4.0` 入口。
- 是否将旧 Omni 配置迁移到该新 Profile，属于模型身份和兼容决策，标记为 `NEEDS_OWNER_DECISION`。

### 4.3 任务创建、查询、下载与登记

状态：`IMPLEMENTED_NOT_VERIFIED`

三阶段可清晰分开：

| 阶段 | 实现位置 | 行为 |
| --- | --- | --- |
| 创建 | `localProviders.ts:623-678` | 保存提交意图和外部任务 ID，调用对应 Kling POST 入口 |
| 查询 | `localProviders.ts:499-507`、`:530-607` | 每 3 秒查询 `/tasks`，按 provider task ID 或 external task ID 查找 |
| 下载 | `localProviders.ts:514-527`、`generation.ts:147-203`、`:463-494` | 只接受许可 Kling 域名，解析公网地址，拒绝重定向，校验类型与大小后落盘 |

异步任务：

- 供应商侧为异步。
- 服务端启动后台 `MediaTask`，节点工具立即返回 `{ status: "generating" }`。
- 前端短轮询 `/api/ai/media/tasks/status`，默认 1 秒调度，90 秒连续查询失败后结束本地等待。
- 画布节点通过 `node:getGenerationStatus` 查询节点状态和实际输出。

页面刷新与项目重开：

- 节点在调用前先写入 `mediaTask.taskId`；`useNodeGeneration.ts:123-139`。
- 重开后 `resume()` 先按原任务 ID 查询，不创建新任务；`useNodeGeneration.ts:187-222`。
- 服务端任务记录持久化在宿主数据目录，并校验 `cwd/taskId/nodeId/canvasPath`。

状态：`IMPLEMENTED_NOT_VERIFIED`，因为尚未用隔离项目实际完成重开恢复。

### 4.4 UNKNOWN、取消与重复创建

状态：`IMPLEMENTED_NOT_VERIFIED`

- 提交、查询或超时进入 UNKNOWN 后，只允许用已保存的供应商凭据复查，不重新 POST。
- 本地取消 Kling 只停止等待，并明确提示“远端任务未确认取消”；`apps/server/src/utils/media/tasks.ts:615-624`。
- 同一 Connection 的并发任务被拒绝，降低误开多个付费任务的风险。
- 自动重试为 0。
- 相同任务 ID 的请求不一致会返回 409。

未验证：

- 真实 Kling `external_task_id` 去重语义。
- 刷新、项目移动、画布改名后是否仍能按 `canvasPath` 正确恢复。
- 远端任务成功后，下载 URL 过期再查询的行为。

## 5. 图片生成后进入画布

### 5.1 文件与画布引用

状态：`IMPLEMENTED_NOT_VERIFIED`

- 图片生成节点的输出目录为 `assets/<nodeId>`。
- 生成文件返回工作区相对路径。
- 节点把 `{ dataType: "IMAGE", value: { url, mimeType } }` 写入 `node.data.outputs.image`。
- 画布保存时写入：

```json
{
  "toonflowCanvas": true,
  "nodes": [],
  "edges": [],
  "viewport": {}
}
```

实际 node data、edges 和 viewport 由 `apps/web/src/pages/workspace/panels/canvas/index.vue:753-760` 整体快照保存。

- 项目重开时，`apps/web/src/pages/workspace/panels/canvas/canvasFiles.ts:50-77` 读取并校验画布文件。
- 图片节点通过 `workspaceFiles.read()` 按相对路径读取文件；文件缺失时显示预览失败，不会伪造成功。

### 5.2 是否自动进入画布

状态：`PARTIALLY_IMPLEMENTED`

存在两种路径：

1. 用户直接在图片生成节点点击生成时，节点自身会把结果写入 `outputs.image`，画布立即显示，属于已实现节点行为。
2. 用户在项目对话中要求 Agent 生成图片时，没有独立的“服务器生成成功后自动创建画布节点”回调。生产 Agent 必须通过画布工具：

```text
getCanvas
 -> addNode
 -> getNodeTools
 -> node:setConfig
 -> node:setPrompt
 -> node:generateImage
 -> node:getGenerationStatus
```

画布工具本身支持动态发现和调用节点函数：

- `packages/tools/canvas/src/index.ts:10-29` 将 `canvasOperations` 暴露给 Agent。
- `packages/tools/canvas/src/runtime.ts:96` 描述 `findCanvasNodes`。
- `apps/web/src/pages/workspace/panels/canvas/useCanvasTools.ts:316-320` 执行 `nodeTools`。

但“对话要求生成”不会因为一次媒体 API 成功而自动出现画布节点。是否入画布取决于 Agent 是否按工具流程显式创建或更新节点。没有文件系统资产监听器或后端生成完成后对画布的自动回写。

因此：

- 图片文件成功生成并保存，可独立成立。
- 图片成功进入画布不是媒体后端的自动结果，当前依赖 Agent 工具编排。
- 端到端结果必须 `NEEDS_RUNTIME_VERIFICATION`。

### 5.3 生成结果是否自动登记为项目素材

状态：`PARTIALLY_IMPLEMENTED`

当前架构没有独立“项目素材数据库”：

- 文件位于当前项目 `assets/<nodeId>/`。
- 节点 ID 同时作为素材目录归属。
- 画布 JSON 中节点的 `outputs` 是实际引用登记处。
- 素材历史只扫描节点目录下的图片或视频文件；`packages/nodeShared/src/components/mediaHistory.vue`。

这满足“文件 + 节点输出引用”的最低可用登记，但没有：

- 独立 assetId。
- 资产级来源、prompt、模型、参数记录。
- 资产版本关系。
- 画布监听 workspace 新增资产的机制。

## 6. 选中图片与 prompt 回填

状态：`NOT_IMPLEMENTED`

生产对话请求只带当前画布 ID 和动态画布工具：

- `apps/web/src/components/agent/conversation.vue:528` 获取画布上下文。
- `conversation.vue:566` 发送 `{ canvas: { id, tools } }`。
- `useCanvasTools.ts:73-83` 的 `CanvasContext.tools` 固定为空数组，不携带选中节点、选中资产或 prompt。

Agent 可以主动查询选中项：

- `packages/tools/canvas/src/runtime.ts:36-40` 提供 `findCanvasNodes` 和 `selectedOnly`。
- `apps/web/src/pages/workspace/panels/canvas/useCanvasTools.ts:291-299` 返回 `selectedNodeIds`。
- `getCanvasNodes` 可以进一步读取节点 `data`，从而取得最新 `data.prompt`。

这只证明 Agent 具备“被要求后去查选区”的能力，不证明聊天输入框会自动回填 prompt。

当前缺失：

- 没有画布选区到 Vue 对话组件的响应式状态通道。
- 没有发送消息时附带 `selectedAssetId`、`selectedNodeId` 或当前图片摘要。
- 没有“选中图片后加载原 prompt”的自动动作。
- 没有切换图片时清空旧 prompt 的显式状态机。

因此预期业务流程 C2 不成立。

## 7. 原 prompt 的存储与关联

状态：`PARTIALLY_IMPLEMENTED`

当前 prompt 主要存在于节点：

- 图片生成节点：`node.data.prompt`、`node.data.promptModel`。
- 视频生成节点：`node.data.prompt`、`node.data.promptModel`。
- 局部重绘节点：另有 `inpaintPrompt`、`inpaintPromptModel` 和 `inpaint` 素材关系。

服务器任务记录保存更完整：

- `apps/server/src/utils/media/tasks.ts:69-80` 保存完整请求和模型快照。
- 记录包含 prompt、参考素材、输出目录、模型 ID、Profile 和 Adapter。

关键缺口：

- prompt 与“节点最新状态”关联，不与每个输出文件一一关联。
- 同一节点重新生成两次时，历史文件都保存在节点目录，但画布只保留最新 prompt。
- 从历史记录切回旧图片时，没有代码恢复该图片生成时的 prompt 和参数。
- 保存到全局素材库只复制文件字节，没有 sidecar prompt 或 generation metadata。

所以：

- “选中仍在同一生成节点上的当前图片，在节点内可看到最新 prompt”成立。
- “任意资产都能准确找回其原始 prompt”不成立。

## 8. 图片编辑现状

### 8.1 用户界面内的局部重绘与变体

状态：`IMPLEMENTED_NOT_VERIFIED`

现有图片节点支持：

- 局部重绘。
- 打光。
- 多角度。
- 全景图。
- 宫格切分。
- 图片标记。

局部重绘的真实数据关系：

- `packages/nodes/imageNode/src/components/imageEditor.vue:362-401` 生成原图、红色引导图和蒙版。
- `packages/nodes/imageNode/src/imageInpaint.ts:15-19` 把原图、引导图、额外参考图和重绘 prompt 一起传给生成模型。
- `imageInpaint.ts:89-96` 使用本地蒙版把供应商结果与未编辑区域合成，保留区域外像素。
- `useImageVariationNode.ts:10-33` 创建新的图片生成节点，并从原图片节点连线到新节点。

因此 UI 内重绘不是覆盖原图，而是保留原节点并创建结果关系。

### 8.2 对话驱动的编辑当前图

状态：`PARTIALLY_IMPLEMENTED`

能力存在：

- Agent 可以通过当前画布工具读取选中图片节点，并读其 `data.prompt`。
- 对图片生成节点可调用 `node:setPrompt` 后 `node:generateImage`。
- 可添加新的图片生成节点并把原图输出连接到输入口。

能力不足：

- 对话发送时不自动携带选中图片。
- 用户修改的 prompt 不会自动复制到目标图片生成节点。
- 没有专用 `node:editImage` 或等价工具。
- 局部重绘、打光、多角度等 UI 功能没有注册为 Agent 可调用节点函数。`packages/nodes/imageNode/src/index.vue:144-160` 只注册 `setImage`；图片生成节点只注册 `getConfig`、`setConfig`、`setPrompt`、`generateImage`。
- Agent 对“编辑当前图”的理解依赖它先发现选区、读取 prompt、创建或选择生成节点、连接参考图，再由模型自行选择合适参数。

因此普通“以当前图为参考再生成一张”的节点链可构成编辑近似，但预期 E2 中“选中图片 -> prompt 回填 -> 修改 -> 明确编辑原图 -> 建立版本关系”没有形成稳定产品闭环。

## 9. Chat、Agent 与工具链衔接

### 9.1 已保留生产 Agent Runtime

状态：`IMPLEMENTED`

- `apps/server/src/agent/runtime/index.ts:178` 调用 `createAgentTools(cwd, canvas, question)`。
- `apps/server/src/agent/tools/index.ts:122-170` 从现有节点/工具插件创建工具。
- `packages/tools/canvas/src/index.ts` 将画布操作和节点函数作为同一生产工具链提供给模型。
- 画布调用通过 `apps/server/src/agent/bridge/canvas.ts` 发到前端执行，再回传结果。

没有发现与生产 Runtime 平行的图片/视频调用框架；底层媒体能力仍由节点调用现有 `/api/ai/media/*`。

### 9.2 工具输入、输出与结果反馈

图片生成节点工具：

- `getConfig`
- `setConfig`
- `setPrompt`
- `generateImage`
- 由 `useNodeGeneration` 自动注册 `getGenerationStatus`、`cancelGeneration`

视频生成节点工具：

- `getConfig`
- `setConfig`
- `setPrompt`
- `generateVideo`
- `getGenerationStatus`
- `cancelGeneration`

工具执行结果会以 JSON 文本返回模型；`packages/tools/canvas/src/index.ts:24-27`。生成启动只返回 `status: "generating"`，模型必须继续查询状态。

### 9.3 当前关键断点

状态：`PARTIALLY_IMPLEMENTED`

- Agent 不知道“本轮开始时用户选中了哪张图片”，除非主动调用 `findCanvasNodes({ selectedOnly:true })`。
- Agent 可以把节点 prompt 读回自己的上下文，但不会把 prompt 自动回填到聊天输入框。
- Agent 可以调用生成节点，但没有显式“编辑当前资产”的用户意图对象。
- Chat 的 `canvas.tools` 初始为空，节点函数必须动态发现；这降低上下文体积，但也使模型是否正确选择 `getNodeTools` 依赖提示词与模型能力。
- 画布调用默认 120 秒超时，但 `node:generateImage/generateVideo` 设计成立即返回，正常不应占满调用超时；实际行为仍需 UI 验收。

## 10. 画布与素材库一致性

### 10.1 节点删除

状态：`IMPLEMENTED_NOT_VERIFIED`

- 画布宿主设置 `retainNodeFiles=true`；`apps/web/src/pages/workspace/panels/canvas/index.vue:282`。
- 节点删除会调用 `removeNodeFiles`，但该函数在保留模式下直接返回，不删除物理文件；`packages/nodeScaffold/src/workspaceFiles.ts:54-60`。
- 这保护撤销历史和共享引用，代价是需要另设垃圾回收策略。

### 10.2 复制节点

状态：`IMPLEMENTED_NOT_VERIFIED`

- 节点副本共享原输出路径，不复制物理媒体文件。
- 复制时删除 `mediaTask`，避免副本继续占用原任务；`apps/web/src/pages/workspace/panels/canvas/canvasFiles.ts:11-13`、`nodeClipboard.ts:45-55`。
- 画布文件夹复制会为画布节点生成新 ID，并复制 `assets/<nodeId>` 后重写路径；`canvasFiles.ts:85-153`。

共享路径与保留文件同时存在，因此单个副本删除不会误删原图。

### 10.3 全局素材库

状态：`IMPLEMENTED_NOT_VERIFIED`

- 全局素材库位于宿主数据目录 `assets/`，不是项目 `assets/`；`apps/server/src/utils/assets/index.ts:13-20`。
- 从全局素材库引用到画布时会先复制到项目工作区；`canvas/index.vue:385-422`。
- 删除全局素材不会直接改变已复制到项目的节点文件。
- 保存到全局素材库只复制文件，不保存 prompt、模型、参数关系。

### 10.4 路径解析

状态：`IMPLEMENTED`

- 项目节点统一保存工作区相对路径，如 `assets/<nodeId>/file.png`。
- 前后端分别通过 `useWorkspaceFiles` 和 `resolveWorkspacePath` 解析。
- 全局素材库使用独立 `/api/assets/*` 路径空间。
- 未发现把绝对本机路径写入画布 node output 的正常路径。

### 10.5 剩余一致性风险

- 节点目录不受画布节点删除影响，需要后续单独设计安全清理。
- 通用文件树一旦直接删除被画布引用的项目文件，画布会保留悬空路径；节点专用删除路径不会这样做。直接文件树删除未做运行时验证。
- 复制节点共享同一文件路径，没有引用计数；当前因文件保留策略而不致命，但无法判断何时可安全回收。

## 11. `assets` 目录缺失问题

状态：`NON_BLOCKING_CONFIRMED`

源码确认：

- 新项目封面懒加载会主动 `files.list("assets")`；`apps/web/src/pages/home/pages/projects/projectCover.vue:38-46`。
- 该调用外层有 catch，封面失败最终显示文件夹图标；`projectCover.vue:54-56`。
- 服务端通用文件夹列表在没有 `assets` 时返回 404；`apps/server/src/routes/workspaces/files/list.ts:11-19`。
- 项目首次加载画布不要求 `assets` 存在；画布扫描会跳过或仅按现有目录遍历。
- 图片/视频生成会在写入前递归创建输出目录；`apps/server/src/utils/media/generation.ts:480-484`。
- 节点上传也会先创建 `assets` 和 `assets/<nodeId>`；`packages/nodeScaffold/src/workspaceFiles.ts:25-35`。

结论：

- 图片/视频生成本身会创建项目 `assets` 目录，不构成生成阻断。
- 空素材目录不是画布首次加载的必需条件。
- 当前 P2 是项目封面探测把“目录不存在”当成普通请求发出，导致无意义 404 日志；不是目标图片/视频链路的默认阻断项。

建议单独将“目录不存在”规范化为空素材列表，或封面探测先检查根目录，不与本轮业务实现混做。

## 12. Endpoint 与网络安全现状

状态：`IMPLEMENTED_NOT_VERIFIED`

- `apps/server/src/utils/network/transport.ts` 的 `endpointFetch` 对 HTTP/HTTPS Endpoint 做 DNS 分类，私网、链路本地、保留地址和混合解析默认拒绝。
- `apps/server/src/utils/media/localProviders.ts:179-230` 的 Kling 提交和查询使用 `endpointFetch`，并禁止重定向。
- Kling 结果下载只允许 `klingai.com`、`kechuangai.com` 域，解析后要求全部为公网地址，连接固定解析地址并校验 TLS，拒绝重定向；`apps/server/src/utils/media/generation.ts:124-203`。
- 本地网关明确放行媒体模型、生成、状态和取消路由；`apps/desktop/src/localGatewayPolicy.ts:19-41`。

注意：

- 若系统代理配置使 `endpointFetch` 无法证明目标直连策略，当前代码会 fail closed，而不是静默绕过代理。
- 图片请求与视频请求共用同一 Endpoint 安全实现。
- 网关策略测试通过，但真实 Kling DNS、TLS、代理和结果下载仍未验证。

## 13. 现有测试覆盖

本轮实际执行：

| 检查 | 命令/范围 | 结果 |
| --- | --- | --- |
| 锁定 Bun | `bun 1.4.3`，SHA-256 `095DB4ABAE203D42F29FDEC26DA4A882FCDE6333CDD84E40C0C7828C0CF543F6` | 通过 |
| 模型目录定向测试 | `modelCatalogA1`、`modelCatalogV2`、`gatewayPolicy`、`chatV2` | 38 pass / 0 fail |
| REAL-MODEL-ACCEPTANCE-04 全套合成测试 | `toonflow/tests/realModelAcceptance04` | 23 pass / 0 fail |
| Server typecheck | `apps/server` | 通过 |
| Web typecheck | `apps/web` | 通过 |
| Desktop typecheck | `apps/desktop` | 通过 |
| 节点/画布相关 typecheck | `tools/canvas`、`nodeShared`、`imageGenerationNode`、`videoGenerationNode`、`imageNode` | 通过 |
| Git diff whitespace | `git diff --check` | 通过 |

这些测试能够证明：

- V2 Catalog 持久化、迁移、Profile/Adapter 解析和 Chat 投影。
- 非生产 loopback 图片/视频投影。
- 本地网关对媒体路由的放行范围。
- 现有 Chat Runtime 的合成流式、取消、持久化和工具链。

不能证明：

- Kling 请求体被真实供应商接受。
- 图片/视频文件真实下载。
- 画布节点插件是否在目标安装包中已安装并启用。
- 对话生成后确实自动进入画布。
- 刷新、项目重开和取消恢复。
- prompt 回填和图片编辑业务闭环。

现有测试没有覆盖：

- `buildImageContents`、`buildImageSettings`、`buildVideoRequest`。
- Kling 任务创建、查询、下载、恢复和 UNKNOWN。
- `mediaTasks` 的跨进程/重启恢复。
- `imageGenerationNode`、`videoGenerationNode` 的端到端行为。
- 画布选区到 Chat 的数据传递。
- 资产级 prompt / model / parameter / lineage。
- 节点复制、删除、素材清理和悬空引用。

## 14. 关键问题与严重程度

### P1：旧 `klingVideoOmni` Profile 可解析但不可执行

影响：

- 旧 Kling Video Omni 4.0 配置或迁移数据可能在 UI 中仍可选择。
- 执行前会在 Adapter 定义查找阶段失败。
- 直接阻断“请用 Kling Video Omni 4.0 做真实验收”的计划。

建议：

- 由负责人确认目标模型是旧 `kling-video-omni-4.0` 名称，还是当前 `Kling 4.0 Video`。
- 若采用当前模型，必须提供明确的旧 Profile 到 `klingVideo4` 的迁移/重建方案。
- 在修改前，不应创建真实 Kling Video 任务。

### P1：没有资产级原始 prompt 与生成参数关系

影响：

- 图片历史切换后无法恢复该图片真实生成 prompt。
- 保存到素材库后来源信息丢失。
- 项目迁移后只能依赖宿主 `mediaTasks`，不能自包含审计。

建议：

- 为每个生成文件保存稳定 generation record：assetId、sourcePath、taskId、prompt、model reference、parameters、reference paths、operation、parentAssetId。
- 优先使用项目内 sidecar JSON 或画布节点内独立的 `generations[]`，不覆盖现有格式兼容字段。
- 不把 API Key、DPAPI 密文或敏感 headers 写入项目。

### P1：选中图片与 Chat prompt 没有连接

影响：

- “选中图片 -> 看到原 prompt -> 修改 -> 编辑该图”的预期流程不可达。
- Agent 只能靠 prompt 指令和主动查询猜中当前目标。
- 多图切换时没有明确的旧 prompt 清理机制。

建议：

- 建立 selection context，包含 canvasPath、nodeId、asset path、prompt 可选值、是否模型生成。
- 切换选择时发送明确的 selection revision。
- 对话输入区只在用户选择“编辑当前图”或明确进入编辑模式时回填，不能无条件覆盖用户正在写的草稿。

### P1：Chat 生成入画布依赖 Agent 自行编排

影响：

- 媒体生成成功不等于画布出现节点。
- 模型若直接调用其他媒体工具，结果可能只进入工作区而不形成可见节点。

建议：

- 保持同一 Agent Runtime，但增加确定性的“画布图片生成任务”终态回调，或在工具规范中要求图片/视频只能经画布节点生成并回读实际输出。
- 最小方案可先增加 E2E 验收和在报告中明确该编排约束，不必新建第二套系统。

### P1：图片编辑未暴露为稳定的 Agent 动作

影响：

- UI 内已有局部重绘，但对话无法直接触发。
- 当前只能近似为“新建图片生成节点 + 原图为参考”，不具备明确的编辑版本语义。

建议：

- 为现有重绘/打光/多角度能力选择最小公开节点工具。
- 工具返回新资产、父资产和关系，不直接覆盖原图。

### P2：无 negative prompt、seed 和任意模型参数直通

影响：

- 如果真实验收要求这些参数，当前请求不完整。
- 仅把字段塞入 `other` 不会被 Kling Adapter 消费。

建议：

- 在真实验收单中明确该模型是否要求这些字段；未要求则不扩 scope。
- 要求时按静态 Profile 定义，不在 UI 和 Adapter 两处各自散落判断。

### P2：项目 `assets` 缺失仍产生无意义 404

影响：

- 不阻断图片/视频生成或画布恢复。
- 污染日志并可能误导诊断。

建议：

- 独立最小修复：目录不存在按空列表处理，或封面探测先检查目标是否存在。

## 15. 完整度评估

### 15.1 图片生成

| 层级 | 状态 |
| --- | --- |
| V2 Catalog / Adapter / Profile | `IMPLEMENTED_NOT_VERIFIED` |
| 图片参数构建与 Kling API Adapter | `IMPLEMENTED_NOT_VERIFIED` |
| 文件下载、校验、项目落盘 | `IMPLEMENTED_NOT_VERIFIED` |
| 节点输出与画布保存 | `IMPLEMENTED_NOT_VERIFIED` |
| Chat 生成后确定性入画布 | `PARTIALLY_IMPLEMENTED` |
| 资产级 prompt / 参数 / 来源 | `PARTIALLY_IMPLEMENTED` |
| 真实供应商调用 | `NOT_VERIFIED` |

### 15.2 图片编辑

| 层级 | 状态 |
| --- | --- |
| UI 局部重绘、打光、多角度、全景 | `IMPLEMENTED_NOT_VERIFIED` |
| 原图、掩码、引导图和子节点关系 | `IMPLEMENTED_NOT_VERIFIED` |
| 原图保留、生成新节点 | `IMPLEMENTED_NOT_VERIFIED` |
| 选中图片自动回填原 prompt | `NOT_IMPLEMENTED` |
| Chat 明确编辑当前资产 | `PARTIALLY_IMPLEMENTED` |
| 多轮编辑和历史版本查询 | `PARTIALLY_IMPLEMENTED` |
| 真实编辑 API 验证 | `NOT_VERIFIED` |

### 15.3 视频生成

| 层级 | 状态 |
| --- | --- |
| V2 Catalog / 多 Kling Video Profile | `IMPLEMENTED_NOT_VERIFIED` |
| 当前 `Kling 4.0 Video` 的 omni 入口 | `IMPLEMENTED_NOT_VERIFIED` |
| 旧 `kling-video-omni-4.0` / `klingVideoOmni` | `PARTIALLY_IMPLEMENTED`，执行定义缺失 |
| 异步任务、状态、恢复、下载 | `IMPLEMENTED_NOT_VERIFIED` |
| 节点输出与画布保存 | `IMPLEMENTED_NOT_VERIFIED` |
| 真实视频任务创建 | `NOT_VERIFIED` |
| 真实状态查询和结果下载 | `NOT_VERIFIED` |

## 16. 推荐的最小实施顺序

1. **先收敛 Kling Video 模型身份**
   - 明确旧 Omni 4.0 与当前 Kling 4.0 Video 的映射。
   - 消除“Profile 可解析但 Catalog definition 不存在”的状态。
   - 保留迁移、回退和旧画布读取兼容说明。

2. **增加资产级生成记录**
   - 每个输出文件关联 prompt、模型、参数、taskId、参考素材、操作类型和父资产。
   - 优先项目内持久化，保证项目复制/迁移后仍可还原。
   - 历史文件切换时能恢复对应 prompt，而不是只保留节点最新 prompt。

3. **接通选区与对话上下文**
   - Chat 请求明确携带当前选中图片的 canvasPath、nodeId、asset URL 和可用 prompt。
   - 切换选区时使旧编辑目标失效并清理未提交的自动回填内容。
   - 导入图片无 prompt 时显示空状态，不伪造来源。

4. **提供最小图片编辑 Agent 工具**
   - 先复用已有局部重绘流程，不重写图片编辑器。
   - 明确原图、蒙版、参考图、修改 prompt、结果资产和父资产关系。
   - 默认创建新结果，不覆盖原图。

5. **确认 Chat 图片生成入画布为确定性行为**
   - 优先在一次 E2E 中验证 Agent 能按现有工具链完成 `addNode -> setPrompt -> generateImage -> getGenerationStatus -> 回读输出`。
   - 如果模型编排不稳定，再评审最小终态回写机制；不要直接建立第二套并行 Runtime。

6. **最后处理 P2 清洁项**
   - `assets` 目录缺失的 404。
   - 节点素材回收策略。
   - 可选的 negative prompt / seed。

## 17. 后续真实验收方案

以下方案仅用于负责人后续授权，本轮不执行。

### E1：图片模型真实调用验收

前置条件：

- 负责人明确选择一个已静态实现的 Kling Image Profile。
- 新建隔离项目，目录为空。
- 安装版中图片节点、图片生成节点已安装并启用。
- 画布已打开且能创建图片生成节点。
- 使用专用测试 Connection 和测试 API Key；不修改正式项目。
- 明确预算或单次任务上限；若费用不可得，写 `UNKNOWN` 并授权最多 1 个任务。

实际调用点：

- `POST /api/ai/media/generate`，`mediaType=image`。
- 只允许一个 Kling 图片任务。
- 自动重试保持 0。

通过标准：

- 供应商接受任务并返回可查询任务 ID。
- 状态最终成功。
- 生成文件落盘到隔离项目。
- 画布出现或更新图片生成节点并显示图片。
- 项目关闭、刷新、重开后图片仍显示。
- 可取得该图片对应 prompt、模型、参数和任务 ID。

失败/UNKNOWN 停止条件：

- 提交响应不明确、网络中断、5xx、查询不到任务或供应商超时。
- 一旦 UNKNOWN，不自动重发，不创建第二个任务。
- 先核对供应商任务和日志，再由负责人决定。

证据：

- Job/task ID。
- 节点 ID 和画布路径。
- 输出相对路径、MIME、文件大小和 SHA-256。
- 画布 JSON 摘要。
- 刷新和重开记录。
- 费用或 `UNKNOWN`。
- 日志只保留脱敏摘要。

### E2：图片编辑交互验收

前置条件：

- E1 已通过，或使用已存在、来源明确的合成图片。
- 选区到 Chat 的 prompt 关联能力已完成。
- 至少一个明确的图片编辑操作可被 Agent 调用，或验收范围明确限定为 UI 内局部重绘。

通过标准：

- 选中图片后 Chat 或编辑区加载正确原 prompt。
- 切换图片时 prompt 和编辑目标同步切换，不残留上一张图。
- 修改 prompt 后系统明确以当前图片为输入。
- 生成新资产或新版本，不覆盖原图。
- 画布保留原图和结果，父子关系可追溯。
- 刷新、重开后关系仍存在。

停止条件：

- 无法证明原图作为参考输入。
- 生成结果只关联文字，不关联原图。
- 只覆盖原文件。
- prompt 与错误资产关联。

### E3：视频模型真实调用验收

前置条件：

- 先解决 `klingVideoOmni` / `klingVideo4` 身份冲突。
- 负责人明确模型、远端模型 ID、任务入口、分辨率、时长、比例和音频模式。
- 使用隔离项目、专用测试 Connection、明确单任务预算。
- 图片节点和视频生成节点已启用。

通过标准：

- 只创建一个真实视频任务。
- 任务 ID 和 external task ID 持久化。
- 供应商状态查询可按原 ID 恢复。
- 成功后只下载一次到隔离项目。
- 视频节点和画布引用可刷新、重开恢复。
- 原 prompt、参考图、模型、参数和父任务可追溯。

停止条件：

- 提交 UNKNOWN。
- 状态查询失败或超过约定上限。
- 结果下载 URL 失效。
- 项目重开不能恢复任务。
- 任何可能自动重试或重复计费的路径。

注意：

- 创建、查询、下载分别验收，不能因创建成功就认定全链路通过。
- 本地“取消”不等于供应商任务取消。
- 费用信息缺失时写 `UNKNOWN`，不得写成零费用。

## 18. 最终建议

### 是否可开始图片模型真实调用验收

条件性可以，前提是负责人授权并使用当前已静态实现的 Kling Image 模型。开始前应先做一次不产生供应商费用的预检，确认隔离项目中图片生成节点已启用、画布能添加节点、`assets` 目录可创建且输出能恢复。

不建议把“模型目录里看到图片模型”当成可以验收的充分条件；真实通过标准必须包含文件落盘、画布显示、prompt 关联和重开恢复。

### 是否需要先补齐画布图片加载

图片生成节点自身更新输出并落盘的能力已存在，不需要推翻画布结构。但 Chat 生成后“确定性进入画布”当前依赖 Agent 工具编排，缺少端到端证据。应在 E1 中把它作为独立检查项；若实际编排不稳定，再补最小终态回写。

### 是否需要先补齐 prompt 回填和图片编辑

是。E2 不应在以下三项缺失时开始：

- 选区与图片标识稳定传给 Chat。
- 原 prompt 与具体资产一一关联。
- 明确以原图为输入的编辑动作及新结果关系。

现有 UI 内局部重绘可以继续作为产品能力保留，但不能据它宣称“选中图片后对话编辑”已经完成。

### 是否可开始视频模型真实调用验收

当前不建议。

必须先处理旧 `klingVideoOmni` Profile 无法解析 Catalog definition 的问题，并由负责人确认旧 Omni 4.0 与当前 Kling 4.0 Video 的产品口径。修复后可以针对当前 `klingVideo4` 做隔离的创建、查询、下载三阶段验收；仍不得自动重试或凭 UNKNOWN 重发。

### 必须先修复的问题

1. Kling Video 旧 Profile / 新模型身份冲突。
2. 资产级 prompt、模型、参数和 lineage。
3. 画布选区到 Chat 的上下文契约。
4. 图片编辑能力面向 Agent 的稳定入口。

### 可以后续处理的问题

1. 新项目缺少 `assets` 目录时的 404 日志。
2. 节点删除后的安全垃圾回收。
3. negative prompt、seed 等当前目标未要求的参数。
4. 资产浏览器中的生成记录可视化和筛选。

## 19. 停止状态

本轮审查和报告已完成。没有执行真实图片、图片编辑或视频调用，没有创建真实任务，没有继续实施修复。

```text
IMAGE_VIDEO_CANVAS_AUDIT_COMPLETE
```
