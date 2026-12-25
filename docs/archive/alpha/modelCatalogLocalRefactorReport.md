# eVideo 模型配置中心本地重构阶段报告

2026-12-08（上海）

状态：**IMPLEMENTED_WITH_OPEN_ITEMS**

本报告记录在当前 Windows 11 开发机、当前产品工作区内完成的模型配置中心重构与本地合成验证。
本轮没有启动旧版 0.1.11，没有打开真实用户数据库，没有调用真实 Provider，没有提交真实生成任务，
没有上传素材，也没有安装、发布或部署。

## 1. 完成模块

| 模块 | 状态 | 说明 |
| --- | --- | --- |
| v2 领域类型 | `IMPLEMENTED` | `Connection + Model + Capability + Protocol + Adapter` 类型、稳定引用、归档、凭据状态和兼容信息已落地 |
| 领域规则 | `IMPLEMENTED` | 唯一性、Endpoint、协议不可变、配置字段、凭据字段阻断、默认项资格和归档边界已校验 |
| Protocol Registry | `IMPLEMENTED` | 四种静态协议、Adapter、执行类型、构建范围、凭据要求和 Endpoint canonicalization 已实现 |
| SQLite v2 Store | `IMPLEMENTED_WITH_OPEN_ITEMS` | 正式桌面 Store 已切换到 v2；使用临时文件库验证迁移、回滚和恢复，未在真实用户数据上执行 |
| 配置 CRUD | `IMPLEMENTED` | 连接创建/修改/停用/归档、模型创建/修改/停用/归档、默认项设置/清除 |
| 凭据生命周期 | `IMPLEMENTED_WITH_OPEN_ITEMS` | 保留/替换/清除和有效 Endpoint 变化自动清除已实现；真实 DPAPI 未在本轮运行 |
| Provider 适配 | `IMPLEMENTED_WITH_OPEN_ITEMS` | Kling 媒体适配关系和安全投影已接入；Mock/loopback 已验证；真实 Kling 执行未验证 |
| 任务链路集成 | `IMPLEMENTED_WITH_OPEN_ITEMS` | Kling 媒体模型列表、解析、单任务限制和新任务执行快照已接入；未运行真实生成 |
| 迁移与恢复 | `IMPLEMENTED_WITH_OPEN_ITEMS` | v1→v2 文件库迁移、迁移前一致性备份、失败回滚和备份恢复已验证；未迁移真实库 |
| 设置界面 | `IMPLEMENTED_WITH_OPEN_ITEMS` | 已改为 v2 连接/模型/默认项管理；类型检查与 Web 构建通过；未启动桌面应用做交互回归 |
| 合成测试 | `IMPLEMENTED` | A1 与 v2 共 24 个测试、136 个断言通过 |

## 2. 未完成或未验证

| 项目 | 状态 | 原因 |
| --- | --- | --- |
| 真实 Kling API 连接与生成 | `NOT_VERIFIED` | 本轮明确禁止真实 Provider 和费用 |
| 其他真实模型 API | `NOT_IMPLEMENTED` | Windows 内测网关仍阻断真实文本模型和动态 Provider |
| 真实 DPAPI 合成密文往返 | `NOT_VERIFIED` | 测试使用明确标注的合成 CredentialProtection，没有加载 Windows 真实用户密钥 |
| 真实用户数据库迁移 | `NOT_VERIFIED` | 按边界只使用临时文件 SQLite |
| 实际旧版 0.1.11 读取/写入围栏 | `NOT_VERIFIED` | OLD-01～OLD-06 未执行，旧程序未启动 |
| Windows ACL 与磁盘故障恢复 | `NOT_VERIFIED` | 未制造 ACL、磁盘不足或备份冲突真实故障 |
| 桌面应用运行时 UI 回归 | `NOT_VERIFIED` | 未启动桌面应用，避免读取真实用户目录和执行 DPAPI |
| Desktop 完整打包 | `NOT_VERIFIED` | 构建推进到工具链阶段后，打包器尝试下载未锁定的 Bun 1.4.4；已中止，未启动应用 |
| 安装、签名、干净机 | `NOT_VERIFIED` | 未执行 |
| 旧 Alpha | `NOT_IMPLEMENTED` | 不属于本分支范围 |

## 3. 主要代码文件

| 文件 | 职责 |
| --- | --- |
| `toonflow/packages/modelCatalog/catalogV2.ts` | v2 类型、运行时校验、兼容状态、Endpoint/默认/执行快照规则 |
| `toonflow/packages/modelCatalog/catalogOperations.ts` | Connection/Model/Default 原子变更、凭据生命周期、默认影响分析 |
| `toonflow/packages/modelCatalog/protocolRegistryA1.ts` | 静态 Protocol Descriptor、Adapter Registry、Build Scope 解析和 Endpoint canonicalizer |
| `toonflow/packages/modelCatalog/migrationA1.ts` | v2 Schema、v1 迁移、旧程序写入围栏、事务、备份与完整性校验 |
| `toonflow/packages/modelCatalog/media.ts` | v2 媒体模型投影和 real/synthetic Adapter 分离 |
| `toonflow/packages/modelCatalog/host.ts` | 桌面 Store 到 Server 的只读目录与凭据宿主接口 |
| `toonflow/apps/desktop/src/modelCatalogStore.ts` | 正式 SQLite Store、迁移前备份、读取投影、revision 事务保存 |
| `toonflow/apps/desktop/src/modelCatalogBridge.ts` | 受 token/origin 限制的 Renderer Bridge、CRUD、连接测试和错误码 |
| `toonflow/apps/server/src/utils/media/localProviders.ts` | Kling 媒体适配器、任务查询、UNKNOWN 恢复和 v2 执行快照 |
| `toonflow/apps/server/src/utils/media/tasks.ts` | 新任务写入非敏感执行快照，旧任务保持可选字段兼容 |
| `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue` | 连接、模型、默认项和 Kling 测试入口 |
| `toonflow/apps/web/src/components/settings/panels/modelCatalog/providerDrawer.vue` | Connection/Model 编辑、凭据动作和模拟模板 |
| `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPreview.ts` | Renderer 类型、Bridge 调用和浏览器临时预览 |
| `toonflow/tests/modelCatalogV2/modelCatalogV2.test.ts` | 文件 SQLite、迁移恢复、CRUD、Mock Provider 集成测试 |

## 4. 数据结构与 Schema

### 4.1 持久化结构

继续使用单行 `catalog` 表：

- `id = 1`；
- `revision`：并发控制；
- `schemaVersion = 2`：写入与读取版本门禁；
- `writeEpoch`：旧程序写入围栏和单调写入轮次；
- `config`：`{ connections, models, defaults }`；
- `keys`：`{ [connectionId]: protectedCiphertext }`。

本轮没有引入多表拆分，也没有改变 v1 旧表和真实数据库。

### 4.2 新增/强化字段

- `Connection.config` 按 Protocol Descriptor 限制字段，并校验 timeout、retries、headers 和协议专属配置；
- `Model.id` 与 `remoteModelId` 分离；
- `ModelCapability.profile/settings` 使用显式版本；
- `CatalogSnapshotV2.credentialStatus` 在读取时投影 `stored | unavailable`，不写入 config；
- `ExecutionSnapshotV2` 作为任务非敏感快照，不包含 Endpoint、Key、密文或请求头凭据；
- `Model.archivedAt` 用于软删除和历史任务恢复。

## 5. Store、Registry 与 Provider 适配

### 5.1 Store

- 新库直接初始化 v2；
- 文件型 v1 库先通过 `VACUUM INTO` 创建一致性备份，再迁移；
- 备份使用独立只读数据库执行 `PRAGMA integrity_check`；
- 迁移失败时事务回滚，原库保持 v1；
- 保存使用 revision 比较和单事务写入；
- Connection、Model、Default、config、keys、revision 和 writeEpoch 在同一事务更新；
- 更高 `schemaVersion` 或更高 Capability Schema 拒绝写入。

### 5.2 Registry

- `openai-completions`；
- `openai-responses`；
- `anthropic-messages`；
- `kling-video`；
- Adapter 由 `protocolId + capabilityId + profile` 唯一解析；
- loopback 只在 development/test 注册并标记 `synthetic`；
- Kling 固定为真实视频 Adapter，不因旧 `legacy.adapterId` 绕过解析；
- synthetic 与 real 在默认候选和任务投影中明确区分。

### 5.3 Provider

- Kling 模型只从启用、未归档且能静态解析到 `klingVideoOmni` 的 v2 记录投影；
- 同一 Connection 同时只允许一个未结束 Kling 任务；
- 本地取消保持 `UNKNOWN`，不宣称远端取消；
- 恢复只查询原任务，不重新提交；
- Mock/loopback 只发送到 `127.0.0.1` 临时服务；
- 未见自动回退到真实 Provider 的路径。

## 6. 任务链路集成

已接入：

- `/api/ai/media/models` 使用 v2 目录投影；
- Kling 媒体生成按 `connectionId + modelId + capability` 解析静态 Adapter；
- 新任务记录可选 `modelSnapshot`，不含敏感字段；
- 旧任务没有 `modelSnapshot` 时仍可解析；
- 任务状态可返回 `modelSnapshot`，但不会据此自动重新提交；
- 归档或禁用连接不得启动新任务；
- 历史查询和任务恢复不依赖临时启用归档项。

未接入：

- 真实文本/视觉生成；
- 真实 Kling 端到端生成；
- 多租户模型路由；
- 动态 Provider 或插件。

## 7. 本地验证

环境：Windows 11 开发机，不是干净机，不是安装/升级证据。

工具：

- 锁定 Bun：`1.4.3`；
- 路径：`D:\DevHome\.bun\install\cache\@oven\bun-windows-x64@1.4.3@@@1\bin\bun.exe`；
- SHA-256：`095DB4ABAE203D42F29FDEC26DA4A882FCDE6333CDD84E40C0C7828C0CF543F6`；
- TypeScript：工作区依赖 `7.0.2`。

### 7.1 单元与集成测试

```powershell
bun test tests/modelCatalogA1 tests/modelCatalogV2
```

结果：

```text
24 pass
0 fail
136 expect() calls
```

覆盖：

- 新库 v2 初始化；
- v1→v2 迁移；
- 迁移失败回滚；
- 迁移前备份和恢复；
- 孤立 Key 拒绝；
- Connection/Model/Default 唯一性和引用；
- Connection/Model 归档；
- 默认项影响确认；
- revision 冲突；
- Endpoint 等价与有效变化；
- 凭据替换、保留和清除；
- Capability settings 和 Profile 版本；
- synthetic Adapter Build Scope；
- loopback OpenAI-compatible Mock Provider；
- 非敏感 Execution Snapshot。

### 7.2 类型检查

以下均通过：

- Desktop `tsc -p apps/desktop/tsconfig.json --noEmit`；
- Server `tsc -p apps/server/tsconfig.json --noEmit`；
- Web `vue-tsc -p apps/web/tsconfig.json --noEmit`；
- 模型目录、Store、Snapshot 和 v2 测试的严格独立 TypeScript 检查。

### 7.3 构建

| 目标 | 结果 | 备注 |
| --- | --- | --- |
| Web production build | `PASS` | Vite 完成 17,542 个模块转换；有既有 native config loader 和大 chunk 警告 |
| Server build | `PASS` | `build/server/index.js` 和 worker 构建完成 |
| Desktop typecheck | `PASS` | 无类型错误 |
| Desktop complete build | `NOT_VERIFIED` | 第一次子进程使用系统 Bun 1.3.13 崩溃；锁定 PATH 到 1.4.3 后继续，但 Hutch 尝试下载 Bun 1.4.4，已立即中止 |

Desktop 构建中止后，`.hutch/toolchains/bun/1.4.4` 作为被忽略的本地工具链残留存在；未执行该工具链，
未启动桌面应用。删除操作被当前执行策略阻止，因此未自行清理。

## 8. SQLite 迁移与恢复结果

使用临时目录和文件型 SQLite 验证：

- 源库 revision `7` 的 v1 合成数据迁移到 v2；
- 迁移前备份独立打开并通过 `PRAGMA integrity_check`；
- 备份保留原 Provider、Model、Default 和不透明 Key；
- 迁移成功后 v2 可重新打开；
- 人为创建迁移失败 Trigger 后，源库仍是 v1，schema 列未残留；
- 失败场景下备份仍可打开且 revision 与原库一致。

没有打开、迁移或修改真实用户数据库。

## 9. Mock Provider 结果

- `inspectLoopbackModels("discover", "openai-completions")` 成功返回 `demo-openai-completions`；
- `inspectLoopbackModels("test", "openai-completions")` 成功返回固定合成文本；
- 请求只发往 `127.0.0.1` 临时端口；
- 没有 API Key、外部域名、真实任务或计费；
- synthetic 媒体在 `test` Build Scope 可投影，在 `production` Build Scope 不可投影。

## 10. 已知风险

1. 真实 DPAPI 解锁、当前用户 ACL 和换用户失败路径未验证。
2. 实际旧版程序能否被 SQLite 围栏有效阻止仍未验证。
3. 桌面应用没有启动，UI 实际键盘、窄窗和真实 Bridge 往返未验证。
4. Desktop 完整打包因打包器尝试下载 Bun 1.4.4 而中止。
5. Web 构建保留既有 native config loader 警告和大 chunk 警告。
6. 文本模型配置可以保存，但 Windows 内测网关仍不允许真实文本生成。
7. 真实 Kling 的任务状态、错误映射和恢复语义仍只有源码与合成解析证据。
8. `.hutch/toolchains/bun/1.4.4` 本地残留未清理，处于 Git 忽略状态。

## 11. Git 状态

- 分支：`codex/eVideo-V0.1.0.0`；
- HEAD：`8ccaf94c92a19f1fd054f65074c3a1caedc9f9fc`；
- 本轮结束时 `git status --short` 共 33 项，其中未跟踪 20 项；
- 未暂存、未提交、未推送；
- 既有 16 个修改文件全部保留，没有执行 reset、clean、checkout 或 restore。

本轮直接修改/新增的主要文件：

- `.gitignore`；
- `docs/modelCatalogLocalRefactorReport.md`；
- `toonflow/apps/desktop/src/modelCatalogStore.ts`；
- `toonflow/apps/desktop/src/modelCatalogBridge.ts`；
- `toonflow/apps/server/src/utils/media/localProviders.ts`；
- `toonflow/apps/server/src/utils/media/tasks.ts`；
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue`；
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/providerDrawer.vue`；
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPreview.ts`；
- `toonflow/apps/web/src/components/settings/panels/modelCatalog/klingTestPanel.vue`；
- `toonflow/packages/modelCatalog/catalogV2.ts`；
- `toonflow/packages/modelCatalog/catalogOperations.ts`；
- `toonflow/packages/modelCatalog/protocolRegistryA1.ts`；
- `toonflow/packages/modelCatalog/migrationA1.ts`；
- `toonflow/packages/modelCatalog/media.ts`；
- `toonflow/packages/modelCatalog/host.ts`；
- `toonflow/packages/nodeScaffold/src/nodeAi.ts`；
- `toonflow/tests/modelCatalogV2/modelCatalogV2.test.ts`。

说明：`toonflow/apps/server/src/utils/media/localProviders.ts` 原先被根 `.gitignore` 的 `media/` 规则误忽略。
本轮只给这个源码目录增加白名单，没有放宽媒体文件忽略规则。

## 12. 停止点

本轮到此停止：

- 不启动旧版 0.1.11；
- 不启动桌面应用；
- 不访问真实用户数据库；
- 不调用真实 Provider；
- 不创建真实生成任务；
- 不发布、不部署、不推送。
