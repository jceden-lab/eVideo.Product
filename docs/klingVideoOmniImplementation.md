# Kling Video Omni 4.0 与模型配置中心实施记录

2026-12-07（上海）｜Windows x64 内测增量实施｜产品仓 `codex/eVideo-V0.1.0.0`

2026-12-08 已恢复 Windows x64 stable 完整构建并完成 Kling 首次真实测试前置检查，详见 [Windows x64 构建恢复与 Kling 首次真实测试前置检查](windowsBuildRecoveryAndKlingPreflight.md)。

## 2026-12-09 真实 API 验证前增量

状态：`READY_WITH_OPEN_ITEMS`

本轮没有读取真实 Key、模型配置数据库或 DPAPI 凭据，没有请求 `api-beijing.klingai.com`，没有创建真实任务、上传素材或产生费用。所有 Adapter、连接、恢复和下载检查均使用合成的 DNS/HTTP transport、合成 Key 和仓库 `build/` 下的隔离目录。

### 修复

- 修正可执行 Adapter ID 过滤：受限执行层返回 `klingVideoOmni`，此前错误地用媒体配置值 `kling-video-omni` 过滤，导致 Kling 模型无法进入实际生成链路。
- 修正同 Connection 并发锁键判断，并在并发拒绝时返回 `MEDIA_TASK_FAILED`，防止并发请求越过进程内锁。
- 连接测试区分 DNS、TLS、超时、普通网络失败，以及 HTTP 401、403、429、5xx；上游错误文本会删除实际/合成 API Key 和 `Bearer` 值。
- 创建请求在提交前拒绝首帧、尾帧和参考图片合计超过 10 张，以及 `audio=original` 但未提供 `base_video`/`feature_video` 的请求。
- 恢复任务若已保存结果 URL，也重新执行 Kling 域名、HTTPS 和公网 DNS 检查，不再因跳过 Provider 调用而绕过下载白名单。
- Kling 结果下载改为单次 DNS 解析并校验全部地址，随后直接连接已校验 IP；TLS SNI 和 Host 头仍绑定原始可信域名，不再让 `fetch` 独立二次解析。
- Kling 结果下载默认拒绝全部 3xx；不跟随同域或跨域重定向。IPv4/IPv6 私网、环回、链路本地、文档、保留、组播和特殊地址均在连接前拒绝。
- UI 提示词上限改为 26000 个字符并由 Adapter 执行官方英文/非英文混合公式；图片计数显示首帧、尾帧和参考图总数。
- UI 增加强制费用确认：负责人必须在 Kling 控制台核对计费并勾选确认后，才可能启用“提交真实生成”。

### 官方协议核对

从官方文档页面加载的 4.0 Omni 协议数据确认：

- `POST /omni-video/kling-4.0`，`Authorization: Bearer <API Key>`。
- `contents[]` 使用 `prompt`、`first_frame`、`last_frame`、`refer_image`、`feature_video`、`base_video` 等类型；图片与视频 ID 在任务内唯一。
- `settings` 使用 `resolution`、`duration`、`aspect_ratio`、`audio`、`dynamic_range`；当前范围为 3–30 秒、720p/1080p/4k。
- `options.external_task_id` 用于外部任务 ID，`options.watermark_info.enabled` 控制水印版本。
- `GET /tasks?task_ids=...` 与 `GET /tasks?external_task_ids=...` 二选一；查询响应 `data[]` 包含 `submitted`、`processing`、`succeeded`、`failed`、`outputs[]`、`usage` 和 `billing[]`。
- 创建任务受账号、模型和资源包并发约束；查询不占创建并发。具体并发额度随账号资源变化，Kling 内测页面仍对同一 Connection 只允许一个未结束任务。
- 官方文档未提供取消任务接口，`UNKNOWN`/`RECONCILING` 只查询原任务，不自动重提。

### 合成验证结果

| 场景 | 结果 |
| --- | --- |
| 连接测试 200/Key 头 | 仅 `GET /tasks?external_task_ids=evideo-connection-probe`，创建调用 `0` |
| 401/403/429/5xx | 均失败并给出可读分类；Key 与 Bearer 回显被脱敏 |
| DNS/TLS/超时 | 分别识别；超时约 1 秒中止，创建调用 `0` |
| 创建成功 | 字段、内容顺序、设置、Bearer、外部任务 ID 和查询 ID 均符合协议 |
| 并发创建 | 第二个任务拒绝，Provider 创建调用保持 `1` |
| 响应丢失 | 本地进入 `UNKNOWN`，保留外部任务 ID，创建调用 `1`、自动重提 `0` |
| 跨进程恢复 | 第二进程只查询 `external_task_ids`；创建 `0`、查询 `1`，`reconciling → succeeded` |
| 查询 401/空结果 | 保持 `UNKNOWN`，不重提 |
| 创建 429 | 失败且创建调用 `1`，无自动重试 |
| 恶意结果 URL | 在下载前拒绝；无正式素材、无二次创建 |
| URL 变体 | HTTP、localhost、IPv4/IPv6 环回、相似域名、用户信息、异常端口和 fragment 均拒绝 |
| DNS 多地址/变化 | 任一私网答案即拒绝全部；仅解析一次，后续 DNS 变化不会改变实际连接目标 |
| 连接绑定 | 实际 `https.request` 的 `hostname` 为已校验 IP，`servername` 和 `Host` 为可信域名，证书校验保持开启 |
| 重定向 | 到不可信域名和私网地址的 3xx 均拒绝，后续请求数 `0` |
| 下载中断 | 下载调用 `1`，`assets/generated` 无半成品 |
| Asset 发布失败 | 独占原子发布冲突时保留原文件，不新增半成品或替换正式文件 |
| 正常入库 | MP4 按实际字节识别，原子落盘并保存 SHA-256；同任务恢复复用，下载次数保持 `1` |
| DPAPI | 合成 Key `protect → canOpen → unprotect` 往返成功；篡改密文拒绝解锁 |
| 凭据生命周期 | 保存、重开、替换、清除成功；不可解锁时状态为 `unavailable`，快照不返回 Key/Cipher |
| 任务与 Bridge 脱敏 | 扫描任务文件与状态快照，未出现合成 Key |
| TypeScript | Server、Web、Desktop 均使用项目 Bun `1.4.4` 通过 |
| 既有模型目录测试 | `tests/modelCatalogA1`、`tests/modelCatalogV2` 共 `24 pass / 0 fail` |
| Windows stable 构建 | Web、节点、工具、扩展、MCP、Electrobun stable 与离线 NSIS 均完成 |

下载安全结论：`PASS`。源码证据位于 `generation.ts` 的 `downloadKlingAsset()`：解析结果只使用一次，校验全部 IP 后直接以该 IP 建立 HTTPS 请求，并显式设置可信域名 SNI、Host、`rejectUnauthorized`、`agent: false` 和 3xx 拒绝；未找到由 HTTP 客户端再次 DNS 解析或复用既有连接改变目标的窗口。

### Windows 候选

- 应用版本：`0.1.2`
- 构建标识：`3kbhhle705802`
- 安装包：`toonflow/build/desktop/artifacts/eVideo-0.1.2-Offline-Setup.exe`
  - 大小：`445472924` bytes
  - SHA-256：`4C2AF1F398606CC1B7D278FEF8018E767A69C36044BBC9A64473CA6D2860A624`
- stable 归档：`toonflow/build/desktop/artifacts/stable-win-x64-eVideo.tar.zst`
  - 大小：`82216845` bytes
  - SHA-256：`915251022AE8448A1DA7A0E9A733E1BF3662819ADBC3BCFDC416C8FCC6C4DBB2`
- 解包运行目录：`toonflow/build/desktop/candidate/klingDownloadSecurityFinal-0.1.2`
  - `eVideo/bin/launcher.exe` SHA-256：`F1FF292A332662277B81113AFEBDAF032916D19023D016FD795190B95C532CFE`
  - `Resources/app/modelCatalogAcl.exe` SHA-256：`ECC6B45D3A2961927ADC229E6C6C0E393942E8CFE5BF0CDB723C9225E369FD28`

候选从 stable 归档解包后确认包含 `MEDIA_ASSET_REDIRECT_FORBIDDEN`、`rejectUnauthorized:!0` 和 `agent:!1` 的打包代码。此前的合成 UI 验证完成项目、Kling Connection、Omni 4.0 Model/Capability 和 DPAPI 合成凭据保存，并确认未勾选费用确认时提交按钮保持禁用；未点击真实连接测试或生成按钮。

NSIS 安装包未签名，未执行安装、升级、卸载或干净机验证；不能据此声称安装验收通过。

### 负责人真实 API 验证步骤

1. 在隔离 Windows 测试机使用上述 stable 归档解包运行，或在本轮安装包完成签名和单独安装验收后再使用安装包。创建合成项目，不使用客户素材或敏感内容。
2. 打开“设置 → 模型 → 新增连接 → Kling”，确认 Endpoint 为 `https://api-beijing.klingai.com`。负责人本人输入自己的 Key，只保存在应用 DPAPI 凭据中；不要通过聊天、Codex、命令行、源码或文档传递 Key。
3. 保存后确认显示“密钥已保护”。先执行只读连接测试；观察到它只访问 `/tasks?external_task_ids=evideo-connection-probe`。失败即停止。
4. 在 Kling 测试区选择 Synthetic 项目和 Omni 4.0，首次只用纯文本提示词、3–5 秒、720p、低风险合成内容，不上传参考图/视频。
5. 只有负责人在 Kling 控制台核对计费并亲自勾选费用确认、再次确认提交后，才进行首次真实生成。费用无法确认时停止。
6. 若状态进入 `UNKNOWN`/`RECONCILING`，只点击“查询任务”，不得新建或重复点击生成来恢复。
7. 成功后核对本地/远端任务关联、视频预览、下载、素材落盘、重启恢复、用量和费用。证据中不得保存 Key、认证 Header 或敏感素材。

### 未解决项

- 本轮没有执行真实 Kling 连接、生成、下载、预览或素材保存。
- 安装包未签名；NSIS 安装、升级、卸载和干净 Windows x64 验证未执行。
- 单个媒体文件仍限制 100 MB，4K 或长时长结果可能被拒绝。
- 官方并发额度取决于账号和资源包；本轮只验证同一 Connection 的单任务应用约束，没有推断具体账号额度。
- 官方文档写明图片可传 Base64，但公开页面未给出带 `data:` 前缀的完整示例；本地图片 Base64 形态仍应作为负责人首次真实验证的观察点。

## 1. 基线与边界

- 实施前分支：`codex/eVideo-V0.1.0.0`
- 实施前 HEAD：`8ccaf94`
- 实施前工作区：干净
- 实现入口：`toonflow/`
- 真实请求：本轮未配置、读取或使用任何真实 Kling API Key，未调用 Kling 生成接口，未上传素材，未创建真实任务。
- 官方核对：仅访问 Kling 官方开发文档页面；本地协议验证全部使用合成配置、合成提示词和拦截后的 `fetch`。

官方文档核对页面：

- `https://klingai.com/document-api/api/video/4-0/video-omni`
- `https://klingai.com/document-api/api/get-started/authentication`
- `https://klingai.com/document-api/api/get-started/error-codes`
- `https://klingai.com/document-api/api/get-started/concurrency-rules`

## 2. 官方协议事实

| 项目 | 本轮实现依据 |
| --- | --- |
| 调用域名 | `https://api-beijing.klingai.com` |
| 鉴权 | `Authorization: Bearer <API Key>`；当前 Kling 4.0 使用单一 API Key |
| 创建任务 | `POST /omni-video/kling-4.0` |
| 查询任务 | `GET /tasks?task_ids=...`；超时核对使用 `external_task_ids` |
| 任务状态 | `submitted`、`processing`、`succeeded`、`failed` |
| 输入结构 | `contents` 中一项 `prompt`，并可带首帧、尾帧、参考图、参考视频、待编辑视频、主体和音色 |
| 输出参数 | `settings.resolution`、`duration`、`aspect_ratio`、`audio`、`dynamic_range` |
| 通用选项 | `options.external_task_id`、`options.watermark_info.enabled` |
| 图片约束 | JPG/JPEG/PNG，单图不超过 30 MB，宽高不小于 300px |
| 视频约束 | 官方参考视频使用 URL；MP4/MOV，单段和总时长 3–30 秒 |
| 总体约束 | 图片、视频、主体和音色合计不超过 15 项 |
| 输出结果 | `outputs[]` 中视频 `url`；结果按官方说明会保留 30 天 |
| 用量与费用 | 终态可返回 `usage.input_duration`、`usage.output_duration` 与 `billing[]` |
| 并发 | 创建任务按账号/模型/资源包占并发；查询不占并发；官方说明不设 QPS |
| 错误 | 401 鉴权错误、429 并发/额度错误、400 策略或参数错误、5xx 服务错误 |

官方没有提供取消任务接口；本轮未实现供应商取消。查询断线或提交结果不确定时保留本地任务与外部任务 ID，不自动重新提交。

## 3. 主要改动

### 3.1 模型配置中心

- 新增 `Kling Video API` 协议和 `Kling Video Omni 4.0` 静态适配器类型。
- Kling Endpoint 固定为官方北京域名，配置层拒绝其他域名。
- 新增 Kling 连接测试：使用已保存或当前新输入的 API Key 查询观察任务，不创建任务。
- 保留 OpenAI、Responses、Anthropic 配置；这些协议的现存本机模拟测试继续明确标为模拟，不冒充真实供应商结果。
- 模型能力、启用状态、默认模型和 DPAPI 凭据状态沿用现有模型目录。

### 3.2 凭据

- 本机配置继续存入受项目导出保护的 `localModelCatalog/modelCatalog.sqlite`。
- 新增 DPAPI 解封能力；配置快照只返回 `stored`/`unavailable` 状态，不返回明文 Key。
- 桌面宿主通过同进程可信注册表向服务端提供按供应商即时解封的 Key。
- Renderer 不直接请求 Kling，API Key 不进入项目文件、任务恢复数据、日志或错误文本。
- 用户新输入 Key 只经受信桌面桥接交给宿主；保存后界面不再持有。

### 3.3 Kling Adapter 与任务

- Kling 请求、认证、内容数组、设置、响应和错误映射集中在 `apps/server/src/utils/media/localProviders.ts`。
- 提交前保存 `external_task_id = 本地 taskId`，成功后保存供应商任务 ID。
- 提交网络断开或超时映射为 `UNKNOWN`；查询只使用已保存的供应商任务 ID或外部任务 ID。
- 同一供应商同时只允许一个未结束测试；页面在运行中、待核对和中断状态禁止再次提交。
- 本地任务状态扩展为 `SUBMITTED`、`RUNNING`、`UNKNOWN`、`RECONCILING`、`INTERRUPTED`、`SUCCEEDED`、`FAILED`、`CANCELLED`。
- 应用重启后，页面从非敏感本地记录恢复任务 ID；已提交/运行中任务重新连接查询，`UNKNOWN` 仅由用户主动核对。
- 生成结果进入当前项目 `assets/generated`，页面可转存到现有全局素材库。

### 3.4 网络与下载边界

- Kling API 请求只允许固定 HTTPS 域名和固定路径，禁止重定向。
- 结果下载只接受 `*.klingai.com`、`*.kechuangai.com` 的 HTTPS 地址，并再次禁止重定向。
- 参考视频 URL 拒绝 HTTP、本机、回环、私网、链路本地地址和带账号密码的地址。
- Kling 不自动重试生成请求；官方并发/限流错误直接转为可读失败，不触发后台重复提交。
- 结果 URL 过期时只重新查询原任务一次，不重新生成。

## 4. 页面能力

现有“设置 → 模型”页面新增：

- Kling 协议选择与官方模型模板。
- Endpoint、超时、API Key 状态、模型 ID、启用状态和默认视频模型。
- 真实连接测试结果：Provider、Endpoint、响应时间、HTTP 状态、供应商业务码和说明。
- 真实生成测试：项目、提示词、首帧、尾帧、参考图、公开参考视频 URL、待编辑视频 URL、时长、分辨率、比例、HDR、声音和水印。
- 明确的费用确认框；没有 Key 时不提交。
- 任务 ID、供应商任务 ID、状态、提交时间、耗时、提示词摘要、参数摘要、用量、费用或“待核对”。
- 视频预览、失败原因、查询原任务和保存到素材库。

未使用本地文件作为 Kling 参考视频：官方文档只说明视频可通过 URL 传入，未给出视频上传接口。本轮暴露公开 HTTPS URL 输入，不伪造本地上传能力。

## 5. 修改文件

修改：

- `toonflow/apps/desktop/src/connection.ts`
- `toonflow/apps/desktop/src/modelCatalogBridge.ts`
- `toonflow/apps/desktop/src/modelCatalogLoopback.ts`
- `toonflow/apps/desktop/src/modelCatalogStore.ts`
- `toonflow/apps/desktop/src/modelCredential.ts`
- `toonflow/apps/server/package.json`
- `toonflow/apps/server/src/utils/media/generation.ts`
- `toonflow/apps/server/src/utils/media/tasks.ts`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPreview.ts`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/providerDrawer.vue`
- `toonflow/packages/modelCatalog/catalog.ts`
- `toonflow/packages/modelCatalog/media.ts`
- `toonflow/packages/nodeScaffold/src/nodeAi.ts`

新增：

- `toonflow/apps/server/src/utils/media/localProviders.ts`
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/klingTestPanel.vue`
- `toonflow/packages/modelCatalog/host.ts`
- `docs/klingVideoOmniImplementation.md`

## 6. 验证记录

### 6.1 开发机类型与构建

| 验证 | 结果 | 说明 |
| --- | --- | --- |
| `bun run --cwd apps/server typecheck` | 通过 | 服务端 TypeScript |
| `bun run --cwd apps/web typecheck` | 通过 | Vue/TypeScript |
| `bun run --cwd apps/desktop typecheck` | 通过 | 桌面、服务端及共享包 |
| `bun run --cwd apps/server build` | 通过 | 服务端与 MCP 打包 |
| `bun run --cwd apps/web build` | 通过 | 仅 Vite 既有配置/大包警告 |
| 正确工具链桌面构建 | 通过 | 使用项目 Bun 1.4.4、固定 Electrobun 2.0.5 和项目内运行时缓存完成 stable 构建；已生成 Windows x64 离线 NSIS 安装包与 stable 更新归档 |

### 6.2 DPAPI 与目录

- Windows DPAPI 使用合成字符串完成 `protect → canOpen → unprotect` 往返，解封值一致。
- 合成 Kling Provider 写入 SQLite 后返回 `keyStatus=stored`。
- 合成 Key 可由宿主读取，但配置快照 JSON 不包含该 Key。

### 6.3 协议与状态机

使用拦截后的 `fetch`，未访问 Kling：

- 提交请求使用 `POST`，携带 Bearer，并保存 `submitting → submitted → processing → succeeded`。
- 无 API Key 或断网模拟进入 `UNKNOWN`，自动重试次数为 0。
- 从 `UNKNOWN` 恢复时使用 `GET /tasks?external_task_ids=...`，创建请求次数保持 1。
- 恶意结果地址 `http://127.0.0.1/...` 在下载前被拒绝，并映射为失败。
- 连接测试只发 `GET /tasks?external_task_ids=evideo-connection-probe`，不创建任务；200/空任务列表成功，400/401/429/5xx 均失败。
- 结果下载域名、DNS/IP、禁重定向、100 MB 上限和 MIME 检查已补齐合成验证。

### 6.4 页面

- 1280×900：检查 Kling 协议、固定 Endpoint、Key 状态、模型适配器、测试区、项目选择和结果区。
- 390×844：检查抽屉单列布局、Endpoint 换行、模型字段和底部操作，无横向溢出。
- 真实 Key、真实连接、真实生成和真实视频预览未验证，由负责人完成。

## 7. 验收矩阵

| 编号 | 状态 | 证据/限制 |
| --- | --- | --- |
| A01 | 实现并验证 | 模型页完成 1280/390 宽度走查 |
| A02 | 实现并验证 | 合成 Provider 写入 SQLite 后重读 |
| A03 | 实现并验证 | 原三协议保留，新增独立 Kling 协议与静态适配器 |
| A04 | 实现并验证 | DPAPI 往返、快照无 Key、模型目录排除项目导出 |
| A05 | 实现并验证 | 同进程可信注册表按需解封；无 Renderer 供应商直连 |
| A06 | 实现，协议 Mock 验证 | 官方创建、查询、错误、用量和约束已封装；真实 API 未调用 |
| A07 | 实现，待负责人真实验证 | 页面连接测试入口可用；测试请求不创建任务 |
| A08 | 实现，待负责人真实验证 | 页面真实生成入口、确认、提交与轮询已完成 |
| A09 | 实现并验证 | 本地任务状态和供应商状态分层展示；协议状态机 Mock 通过 |
| A10 | 实现并验证 | `UNKNOWN` 自动重试次数 0；恢复仅 GET 原任务 |
| A11 | 实现并验证 | 固定 HTTPS/域名、禁重定向；恶意地址拦截通过 |
| A12 | 实现 | 输出进入项目 `assets/generated`；另有全局素材库保存按钮，真实文件未验证 |
| A13 | 实现并验证到协议层 | 任务文件与本地非敏感记录可恢复；页面重开后查询；真实关进程重启未验证 |
| A14 | 实现并验证 | Kling 标为真实；现有 loopback 仍明确标为模拟；动态 Provider 在本地内测继续阻断 |
| A15 | 实现并验证 | 本轮未使用真实 Key；所有 adapter 验证替换了 `fetch` |
| A16 | 实现并验证（开发机） | 三类类型检查、Web/Server 构建、stable 桌面启动和模型页回归通过；安装/升级/卸载与干净机仍未验证 |

## 8. 已知限制

- 未执行真实 Kling 鉴权、任务提交、结果下载或素材转存。
- 页面只保留最近一条 Kling 测试的非敏感本地记录，不是完整多任务历史。
- 当前媒体文件统一上限 100 MB；4K 或最长 30 秒结果可能超过该上限并明确失败，不会假装成功。
- Kling 参考视频只支持公开 HTTPS URL；官方本轮文档未提供本地视频上传路径。
- Kling 官方没有文档化取消接口，本地取消不代表远端任务已取消。
- OpenAI、Responses、Anthropic 的本机连接测试仍是隔离模拟；只有 Kling 适配器是真实请求实现。
- 已从 stable 归档解包验证桌面运行时、模型页和回环服务；未执行 NSIS 安装/升级/卸载、干净机或签名分发验证。

## 9. 负责人真实测试步骤

1. 使用指定 Bun 1.4.x 构建 Windows x64 内测桌面应用，在隔离开发机启动。
2. 打开一个本地合成项目；准备一张合成 PNG/JPG 作为参考图。
3. 设置 → 模型 → 新增供应商 → Kling Video API。
4. 确认 Endpoint 为 `https://api-beijing.klingai.com`，输入自己的真实 API Key 并保存。
5. 点击“测试真实连接”。预期得到 HTTP/业务码、耗时和可读结果；该测试不创建视频任务。
6. 在 Kling 测试区选择项目和供应商，输入合成提示词，设置 3–5 秒与较低分辨率。
7. 点击“提交真实生成”，再次确认费用提示。
8. 观察 `已提交/运行中/待核对/已完成/失败`；若出现“待核对”，先点“查询任务”，不要新建任务。
9. 成功后检查视频预览、供应商任务 ID、用量和费用；点击“保存到素材库”。
10. 完全退出并重开应用，回到模型页查询同一任务，确认任务状态可恢复。

真实调用记录应另存脱敏证据；不要把 API Key、认证 Header 或素材正文写入仓内记录。
