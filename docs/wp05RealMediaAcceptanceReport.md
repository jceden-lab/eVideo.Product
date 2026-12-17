# eVideo V2.0 WP-05 真实媒体验收报告

日期：2026-12-17（Asia/Shanghai）

## A. 最终状态

`WP05_REAL_MEDIA_ACCEPTANCE_PASSED`

本轮完成了 Kling Image 4.0 → Kling Video 4.5 Preview 的真实单镜头闭环，包括计划生成与修改、审批、图片与视频生成、预览、分别采用、关闭重开和恢复核对。同时发现 1 个不影响本轮主场景交付的 P1 非阻断持久化缺陷，详见 E 节。

## B. 调用统计

| 项目 | 结果 |
| --- | --- |
| 图片提交次数 | 1（Kling Image 4.0） |
| 视频提交次数 | 1（Kling Video 4.5 Preview） |
| 自动重试次数 | 0 |
| Draft 调用次数 | 0 |
| 720p 请求次数 | 0 |
| 模型回退次数 | 0 |
| unknown 任务数量 | 0 |
| 是否发生重复提交 | 否 |
| 真实 Chat 调用 | 0（使用回环合成 Chat） |

只存在 2 个媒体任务文件：`ba105f82-7ab1-48e1-92ae-4a3efb68b051`（图片）和 `dcf70e79-067f-4817-8541-fe0725b8ac06`（视频）。重启后任务文件数量仍为 2，没有新增真实请求。

## C. 费用统计

| 项目 | 结果 |
| --- | --- |
| 图片费用 | **¥0.40**，负责人已核对并确认 |
| 视频费用 | 官方原价估算 **¥4.50**（¥1.50/秒 × 3 秒）；官方限时价估算 ¥3.60（¥1.20/秒 × 3 秒）；**尚未从账户账单确认实际扣费** |
| 累计费用 | 已确认 ¥0.40；按原价估算合计 ¥4.90 |
| 计价币种 | 人民币（CNY）；不涉及汇率 |
| 10 元预算 | 满足；即使视频按原价计费，累计估算 ¥4.90 < ¥10 |

价格依据：

- Image：<https://kling.ai/document-api/pricing/base/image>，Kling Image 4.0 单图 2K 为 16 积分（¥0.40）/张；本轮无参考图输入。
- Video：<https://kling.ai/document-api/pricing/base/video>，Kling 4.5 Preview 1080p 无输入视频为 1.2 积分（¥1.20）/秒限时价、1.5 积分（¥1.50）/秒原价；3 秒分别为 ¥3.60、¥4.50。

本轮没有依赖促销价核算预算，也没有继续发起任何新调用。视频实际账单仍需负责人按账户控制台最终核对。

## D. 功能验收

| 项目 | 结果 | 证据 |
| --- | --- | --- |
| 计划生成与修改 | 通过 | 首版标题经卡片修改为“雨夜纸船单镜头（参数已核对）”，生成第 2 版；修订未改变参数。见 `03-plan-r2.png`、`10-plan-final.json` |
| 审批绑定 | 通过 | 审批记录绑定第 2 版，摘要 `13c391d92e58288b3a00a2cfc89adb80d75c8b0220a3ba97f6516ec5500c2f9e`；执行计划为同一计划 ID。 |
| 图片真实生成 | 通过 | 1 次真实提交；`kling-image-4.0` / `klingImage4`，2K、16:9、单张；约 114 秒完成。 |
| 视频真实生成 | 通过 | 1 次真实提交；`kling-video-4.5-preview` / `klingVideo45Preview`，Image to Video，1080p、3 秒、16:9；约 96 秒完成。 |
| 首帧引用 | 通过 | 视频请求 `firstFrame` 指向图片产物路径；首帧与输入图片降采样后的平均绝对差为 1.387/255；首尾帧差为 19.347/255，确认有视频运动。 |
| 图片和视频预览 | 通过 | 图片在计划卡中显示；视频在应用内可播放，重启后再次播放至 0:03。见 `04-image-complete.png`、`06-video-playing.png`、`09-reopened-video-playing.png`。 |
| 独立采用记录 | 通过 | `adoptions` 有图片、视频 2 条；`adoptedPath` 保持为 null；两条记录的路径、类型、来源步骤、SHA-256、时间均独立。见 `07-both-adopted.png`。 |
| SHA-256 校验 | 通过 | 图片、视频文件哈希与计划记录及任务文件一致；重启后再次计算仍一致。 |
| 项目重启恢复 | 通过 | 完全退出桌面进程后使用同一隔离数据目录重新启动，再打开项目；计划仍为 completed，2 个步骤、2 个任务、2 条采用记录、图片与视频引用仍在。 |
| 无重复任务提交 | 通过 | 仅有图片、视频各 1 个任务文件；合成 Chat 请求日志仅出现 2 次 `executeCreativeStep`（每步一次），无第 3 次落盘或重启后重提。 |
| 真实 unknown 路径 | 未实测 | 没有为测试而制造付费任务超时；现有 Mock/隔离测试覆盖 unknown 及原任务查询。 |

### 产物元数据

| 产物 | 任务 ID | 实际文件 | 实际元数据 | SHA-256 |
| --- | --- | --- | --- | --- |
| 图片 | `ba105f82-7ab1-48e1-92ae-4a3efb68b051` | `assets/generated/imageba105f827ab148e192ae4a3efb68b0510.png` | PNG，6,224,968 字节，2720×1536（约 1.771:1） | `19362fc8c0a91ca688f9a5d82a1ccb9746140d2af3093d4f1c4ff40c6afd695a` |
| 视频 | `dcf70e79-067f-4817-8541-fe0725b8ac06` | `assets/generated/videodcf70e79067f48178541fe0725b8ac060.mp4` | MP4/H.264，6,399,862 字节，1888×1072，24 fps，73 帧，3.042 秒 | `3d0f7995235a6fd3a5015f83f28236624c932a28230e6e86e79627f81e75322e` |

图片和视频分别采用于 2026-12-17 13:20:56 和 13:21:17（Asia/Shanghai）。

实际像素/时长与标称档位存在厂商输出差异：请求的是 Image 4.0 2K 16:9 和 Video 4.5 Preview 1080p/3 秒；实际返回 2720×1536 与 1888×1072、3.042 秒。请求参数与执行快照均正确，未发生参数改写；指标按实际文件报告。

## E. 风险与缺陷

### 阻断问题

无。未阻断计划、审批、真实生成、预览、采用或重启恢复。

### 非阻断产品缺陷（P1，应另开修复任务）

**WP05-REAL-01：Kling 任务的 `checkpoint.providerData` 在成功后仍停留在 `submitting`，`providerTaskId` 与 `billing` 未持久化。**

- 源码位置：`toonflow/apps/server/src/utils/media/tasks.ts:172`、`toonflow/apps/server/src/utils/media/localProviders.ts:732-764`。
- 触发条件：Kling 适配器首次保存 `providerData` 后继续原地修改同一 checkpoint 对象；`prepareBlobs` 以对象身份缓存 `task.prepared`，后续保存复用旧快照，导致 `providerTaskId`、`phase`、`usage`、`billing` 更新不落盘。
- 实际表现：图片和视频任务的顶层 `state` 均正确为 `succeeded`，产物、结果与计划记录完整；但两个任务的 `checkpoint.providerData.phase` 仍是 `submitting`，没有 `providerTaskId`，也没有计费字段。
- 影响：不影响本轮真实生成、文件/哈希校验、采用和已完成的关闭重开；但削弱外部任务追踪、账单核验及后续恢复诊断。当前仍保留 `externalTaskId = local taskId`，Kling 查询可按外部任务 ID 继续。
- 建议：另开小范围修复任务，处理 `prepareBlobs` 的缓存失效或结构化克隆，补充“保存后 providerData 更新并持久化”的隔离测试，再复验 Kling 任务恢复与费用字段。

### 已知限制

- 视频实际账单未从账户控制台核验；当前仅依据官方价目估算且低于 ¥10。
- 厂商实际输出尺寸和时长与标称规格存在小幅差异（见 D 节），不是本地请求参数错误。
- 本轮没有制造真实 `unknown`；该路径继续依赖既有 Mock/隔离测试。
- 验收过程中在隔离测试项目画布中留下一条文本备注（由输入操作产生），仅存在于临时测试项目，不影响计划和两项采用记录，不是安装包或正式用户数据。

## F. 工作区保护

- 未修改应用源码、测试源码、`package.json`、`bun.lock`、数据库迁移、DPAPI、Windows ACL、安装包或发布产物。
- 未读取或修改正式用户凭据；正式 Model Catalog 数据库及 WAL 的 SHA-256 与运行前一致。
- 隔离运行目录为 `<LOCAL_PATH>`；正式用户数据未参与本轮运行。
- 未覆盖、清理或回退工作区已有的未提交修改；本轮新增内容仅为证据文件、验证用合成媒体 Agent 脚本和本报告。
- Git 分支仍为 `V1.0.0.0_dev`，HEAD 仍为 `2549730aa5704a565e5834943efbfcd301287cc7`。

## 证据位置

主证据目录：`verification/evidence/wp05-real-media-acceptance-20261217/attempt-02/`

- `01-environment.json`：构建、Bun、分支、隔离路径和初始正式数据摘要
- `02-plan-r1.png`、`03-plan-r2.png`：首版与修订版计划卡
- `04-image-complete.png`：真实图片预览与步骤状态
- `05-plan-after-image.json`：图片完成暂停时的计划快照
- `06-image-step-summary.json`、`11-video-step-summary.json`：脱敏任务摘要
- `06-video-playing.png`、`09-reopened-video-playing.png`：视频实际播放与重开播放
- `07-both-adopted.png`：图片、视频独立采用
- `08-reopened.png`：重启后计划与双产物采用状态
- `10-plan-final.json`、`12-acceptance-summary.json`：最终计划与验收摘要
- `harness/syntheticMediaAgentServer.ts`、`harness/synthetic-agent-requests.ndjson`：隔离合成 Chat 服务器与动作日志

证据中未保存 API Key、Authorization Header、DPAPI 密文或 Kling 签名媒体 URL。
