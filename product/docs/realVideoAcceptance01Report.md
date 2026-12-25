# eVideo REAL-VIDEO-ACCEPTANCE-01 真实视频验收报告

日期：2026-12-10（Asia/Shanghai）

最终状态：

```text
VIDEO_ACCEPTED
```

本轮使用正式安装版 eVideo `1.0.0`、build `1gjplla69xlb5`，只创建一个真实 Kling 视频任务。请求参数为 5 秒、720p、16:9、SDR、无水印。

## 1. 验收边界

- 真实视频任务上限：1。
- 实际创建：1。
- 自动重试：0。
- UNKNOWN 后重新提交：无。
- 参考图片、参考视频和参考音频：无。
- 使用正式 Connection 和现有凭据，没有读取或导出密钥。
- 使用隔离临时项目，没有修改现有正式项目。

## 2. 模型与执行身份

Catalog revision：`13`。

Connection：

| 字段 | 值 |
| --- | --- |
| UI 名称 | `Synthetic Kling` |
| ID | `eVideo955f9c6917ca4ca38b84466b4180a028` |
| Protocol | `kling-video` |
| Endpoint | `https://api-beijing.klingai.com` |
| retries | 0 |

视频模型：

| 字段 | 值 |
| --- | --- |
| 本地 Model ID | `kling-video-4.0` |
| 远端 Model ID | `kling-4.0` |
| UI 名称 | `Kling 4.0 Video` |
| Profile | `klingVideo4` |
| Adapter | `klingVideo` |
| executionKind | `real` |
| 持久化默认参数 | 5 秒、720p、adaptive、native |

任务回读的模型快照：

```json
{
  "modelId": "kling-video-4.0",
  "remoteModelId": "kling-4.0",
  "profile": {
    "id": "klingVideo4",
    "version": 1
  },
  "adapterId": "klingVideo",
  "executionKind": "real"
}
```

旧 `klingVideoOmni` 模型已停用。静态解析仍为 `null`，本轮没有使用该 Profile。

## 3. 隔离项目和请求

项目目录：

`E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product\output\videoAcceptance01\va01-20261210-154535\project`

节点：

| 字段 | 值 |
| --- | --- |
| nodeId | `244cf7fd-544a-468b-a6a3-3564ce48a75b` |
| 节点类型 | `remote-videoGenerationNode` |
| 画布 | `画布1.json` |

Prompt：

`一个简洁的未来城市街景，单个主体，镜头缓慢向前移动，构图清晰，低细节要求。`

请求参数：

```json
{
  "modelId": "kling-video-4.0",
  "duration": 5,
  "resolution": "720p",
  "ratio": "16:9",
  "mode": "text",
  "generateAudio": true,
  "other": {
    "dynamicRange": "sdr",
    "watermark": false
  }
}
```

第一次本地画布 JSON 构造失败发生在 HTTP POST 之前，没有供应商任务，也没有费用。修正本地序列化后只执行了一次真实 POST。

## 4. 真实任务

| 字段 | 值 |
| --- | --- |
| 内部 taskId | `97fa3754-69c9-436b-9081-b515eec8ad98` |
| 供应商 task ID | `959897882281641169` |
| provider request ID | `adafb9cb-a880-414d-aeba-513f5dd94ade` |
| 终态 | `succeeded` |
| provider status | `succeeded` |
| resumable | false |
| 实际真实视频任务数 | 1 |

状态轨迹：

```text
running / processing
  -> running / succeeded
  -> succeeded / succeeded
```

全程只按内部 taskId 查询，供应商侧只按原 `959897882281641169` 关联，没有创建替代任务。

## 5. Usage 和费用

供应商 usage：

```json
{
  "output_duration": "5"
}
```

供应商 billing：

```json
[
  {
    "charge_type": "cash",
    "cash_type": "test_balance",
    "amount": "5",
    "currency": "CNY",
    "list_price": "5"
  }
]
```

实际计费：5 CNY 测试余额。

## 6. 下载文件

工作区相对路径：

`assets/244cf7fd-544a-468b-a6a3-3564ce48a75b/video97fa375469c9436b9081b515eec8ad980.mp4`

绝对路径：

`E:\Project_ED\AI.Private\eVideo.Workspace\projects\eVideo.Product\output\videoAcceptance01\va01-20261210-154535\project\assets\244cf7fd-544a-468b-a6a3-3564ce48a75b\video97fa375469c9436b9081b515eec8ad980.mp4`

| 检查 | 实测值 |
| --- | --- |
| MIME | `video/mp4` |
| 容器 | MP4 |
| 视频编码 | H.264 |
| 音频编码 | AAC |
| 分辨率 | 1280×720 |
| 帧率 | 24 fps |
| 容器时长 | 5.041667 秒 |
| 视频流时长 | 5.041667 秒 |
| 音频流时长 | 5.039002 秒 |
| 文件大小 | 4,668,470 bytes |
| SHA-256 | `8CD4EE43F926BE70FA932375FBC3F41FD14BDE9AB20C37502EAEFC6A607CE3E6` |

供应商 usage 和请求时长均为 5 秒。MP4 实际容器时长因视频帧和音频编码收尾为约 5.042 秒，属于正常封装偏差，没有达到 6 秒。

## 7. 节点输出和画布

节点输出：

```json
{
  "video": {
    "dataType": "VIDEO",
    "value": {
      "mimeType": "video/mp4",
      "url": "assets/244cf7fd-544a-468b-a6a3-3564ce48a75b/video97fa375469c9436b9081b515eec8ad980.mp4"
    }
  }
}
```

`mediaTask`：

```json
{
  "taskId": "97fa3754-69c9-436b-9081-b515eec8ad98",
  "nodeId": "244cf7fd-544a-468b-a6a3-3564ce48a75b",
  "canvasPath": "画布1.json",
  "state": "succeeded",
  "resumable": false,
  "applied": true
}
```

画布文件 SHA-256：

`4CCEDD2502F3B66538A7E1691278CC4AA95B2350C6CDC31AD983E85548F36B9F`

## 8. UI 显示和播放

正式安装版画布实际创建 `<video>`：

```text
readyState=4
duration=5.041667
videoWidth=1280
videoHeight=720
```

实际播放验证：

```text
play() 成功
1.5 秒后 currentTime=1.459943
```

截图：

- `output/playwright/realVideoAcceptance01/.playwright-cli/page-2026-12-10T07-51-33-908Z.png`
- `output/playwright/realVideoAcceptance01/.playwright-cli/page-2026-12-10T07-52-27-312Z.png`
- `output/playwright/realVideoAcceptance01/.playwright-cli/page-2026-12-10T07-53-13-698Z.png`

## 9. 刷新和项目重开

刷新页面后：

- 项目仍指向同一隔离目录。
- `<video>` `readyState=4`。
- 时长 5.041667 秒。
- 分辨率 1280×720。

返回项目列表并重新打开项目后：

- 节点 `视频生成 · REAL-VIDEO-01` 继续显示。
- 视频继续加载为 1280×720。
- `outputs.video` 和 `mediaTask` 保持完整。

## 10. 发现的问题

### P2：媒体任务 checkpoint 未保留终态供应商信息

任务 JSON 的 `checkpoint.providerData` 仍停留在 `submitting`，usage 和 billing 没有写入任务文件。实时状态接口能返回完整 supplier task ID、usage 和 billing，因此本轮验收证据完整，但项目重开后的历史追踪仍不足。

最小建议：

- 修复 Adapter checkpoint 保存引用，确保最终 `phase`、`providerTaskId`、usage 和 billing 持久化。
- 增加后续任务恢复回归验证。

## 11. 结论

- 真实 Kling 请求已发出。
- 供应商接受任务并返回 task ID。
- 任务最终成功。
- 视频真实下载并落盘。
- 节点输出引用正确。
- 画布实际加载并可播放。
- 刷新和项目重开恢复。
- 请求 5 秒，供应商 usage 为 5 秒。
- 实际 1280×720，达到 720p。
- 只创建 1 个视频任务。

最终状态：

```text
VIDEO_ACCEPTED
```
