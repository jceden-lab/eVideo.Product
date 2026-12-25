# EVIDEO-V2-R3 数据路径根因调查报告

日期：2026-12-21

状态：`EVIDEO_V2_R3_DATA_PATH_INVESTIGATION_COMPLETE`

## 1. 调查边界与开工保护

- 分支：`V1.0.0.0_dev`
- HEAD：`aeab5405adaf485846fe57a980b515734db00d8e`
- 上游：`origin/V1.0.0.0_dev`，`ahead 9 / behind 0`
- 开工时工作区：47 个 tracked 修改、0 个 staged、137 个 untracked 文件
- 已复核现有 Sandbox 验收证据目录：`evidence-manifest.json` 共 62 项，缺失 0、哈希不符 0、多余文件 0
- 本轮未修改产品源码、配置、测试、用户数据、安装包或 NSIS；未运行安装器、卸载器、迁移或构建
- 现有封存验收报告保持不变；本报告为同目录之外的专项调查记录

## 2. 结论摘要

R3-C 的直接根因不是 `productPaths.ts` 的公式错误，而是 Desktop 入口的静态依赖在 `start()` 读取 `TOONFLOW_DATA_DIR` 之前，提前初始化了 Server 的 `conf` 模块。

打包后的实际初始化链为：

`apps/desktop/src/index.ts`
→ `modelCatalogBridge.ts`
→ `@toonflow/server/localModelProvider` (`utils/media/localProviders.ts`)
→ `utils/media/syntheticMedia.ts`
→ `utils/ffmpeg/index.ts`
→ `utils/conf/index.ts`

`conf/index.ts` 在模块顶层执行：

1. 若 `TOONFLOW_DATA_DIR` 为空，则按 `import.meta.dirname` 回退到 `../../../../../data`；
2. 创建并规范化该目录；
3. 把结果写回 `process.env.TOONFLOW_DATA_DIR`；
4. 立即创建 `settings.json` 配置实例。

安装版 bundle 位于：

- V1：`%LOCALAPPDATA%\local.evideo.desktop\stable\app\Resources\app\bun\index.js`
- V2：`%LOCALAPPDATA%\local.evideo.desktop.v2\stable\app\Resources\app\bun\index.js`

从该位置向上五级再拼 `data`，分别得到：

- V1：`%LOCALAPPDATA%\local.evideo.desktop\data`
- V2：`%LOCALAPPDATA%\local.evideo.desktop.v2\data`

随后 Desktop `start()` 才读取 `process.env.TOONFLOW_DATA_DIR`，把上述“模块内部回退值”误认为外部显式覆盖，再传给 `resolveWindowsProductPaths()`：

- V1 的 Server 数据、用户资料和 Model Catalog 全部采用覆盖值；
- V1 的 `legacyCatalogDirectory` 因存在覆盖值而被禁用；
- V2 的 Server 数据采用覆盖值；
- V2 的用户资料和 Model Catalog 因受保护根硬编码为 `%LOCALAPPDATA%\eVideoV2\data` 而未被覆盖。

打包 bundle 的只读 AST 调用图确认了唯一一条从 Desktop 入口到 `conf` 的提前初始化路径：

`mUk`（Desktop 入口）→ `lUg`（modelCatalogBridge）→ `YK0`（localProviders）→ `EUg`（syntheticMedia）→ `ZY`（ffmpeg）→ `W4`（conf）

## 3. V1/V2 实际路径

### 3.1 V1 实际落盘

| 数据类别 | 实际路径 | 控制来源 |
|---|---|---|
| 用户资料 | `%LOCALAPPDATA%\local.evideo.desktop\data\user-profile.json` | `conf` 提前写入的环境覆盖 → `userProfileDirectory` |
| Model Catalog 与凭据 | `%LOCALAPPDATA%\local.evideo.desktop\data\localModelCatalog\modelCatalog.sqlite(+wal/shm)` | 同一覆盖值 → `modelCatalogDataRoot` |
| `settings.json` | `%LOCALAPPDATA%\local.evideo.desktop\data\settings.json` | `createApp(dataDirectory)` → Server `conf` |
| `ext/nodes/skills/tools` 副本 | `%LOCALAPPDATA%\local.evideo.desktop\data\...` | `createApp()` 在 `dataDirectory` 下初始化 |
| Runtime Cache | `%LOCALAPPDATA%\local.evideo.desktop\runtime\...` | 安装器 `--cache-namespace local.evideo.desktop` |
| 安装目录 `stable\data` | 仅安装器预置的 `ffmpeg` | 运行时未写入该目录 |

### 3.2 V2 实际落盘

| 数据类别 | 实际路径 | 控制来源 |
|---|---|---|
| 用户资料 | `%LOCALAPPDATA%\eVideoV2\data\user-profile.json` | V2 受保护根，拒绝环境覆盖 |
| Model Catalog 与凭据 | `%LOCALAPPDATA%\eVideoV2\data\localModelCatalog\modelCatalog.sqlite(+wal/shm)` | 同上 |
| `settings.json` | `%LOCALAPPDATA%\local.evideo.desktop.v2\data\settings.json` | `conf` 提前写入的环境覆盖 → `serverDataDirectory` |
| `ext/nodes/skills/tools` 副本 | `%LOCALAPPDATA%\local.evideo.desktop.v2\data\...` | `createApp()` 在覆盖后的 `dataDirectory` 下初始化 |
| Runtime Cache | `%LOCALAPPDATA%\local.evideo.desktop.v2\runtime\...` | 安装器 `--cache-namespace local.evideo.desktop.v2` |
| 安装目录 `stable\data` | 仅安装器预置的 `ffmpeg` | 运行时未写入该目录 |

V2 的受保护根和 Runtime Cache 符合批准约定；但按本轮给出的契约表，V2 的 Server 运行数据本应在 V2 安装目录 `data`，实际同样被提前写入的 `TOONFLOW_DATA_DIR` 改到了 V2 命名空间 `data`。这一点此前被“V2 路径彼此独立、受保护根正确”掩盖。

## 4. 关键代码调用链

1. `toonflow/apps/desktop/src/index.ts:28` 静态导入 `modelCatalogBridge`。
2. `toonflow/apps/desktop/src/modelCatalogBridge.ts:11` 静态导入 `testLocalMediaProvider`。
3. `toonflow/apps/server/src/utils/media/localProviders.ts:8` 静态导入 `createSyntheticMediaAdapter`。
4. `toonflow/apps/server/src/utils/media/syntheticMedia.ts:3` 静态导入 `getStatus`。
5. `toonflow/apps/server/src/utils/ffmpeg/index.ts:5` 静态导入 `conf`。
6. `toonflow/apps/server/src/utils/conf/index.ts:11-14` 计算默认目录、创建目录并写回 `process.env.TOONFLOW_DATA_DIR`。
7. `toonflow/apps/desktop/src/index.ts:113-121` 才读取 `TOONFLOW_DATA_DIR` 并调用 `resolveWindowsProductPaths()`。
8. `toonflow/apps/desktop/src/productPaths.ts:55-65` 将非空覆盖值用于 Server 数据、V1 Model Catalog、V1 用户资料，并禁用 V1 旧库迁移。
9. `toonflow/apps/server/src/app.ts:40-41` 再把传入的 `dataDirectory` 写入环境并加载同一个已初始化的 `conf`。

因此，同一类数据同时受两套来源控制：

- Desktop Profile 路径解析；
- Server `conf` 在导入期对环境变量的回写。

当前实际由后者先发生并覆盖前者输入。

## 5. 历史迁移关系

### 5.1 代码设计中的 V1 迁移

若 V1 没有外部 `TOONFLOW_DATA_DIR` 覆盖：

- 正式目录：`%LOCALAPPDATA%\eVideo\data\localModelCatalog`
- 旧目录：`%LOCALAPPDATA%\local.evideo.desktop\stable\data\localModelCatalog`
- `legacyCatalogDirectory` 仅在无覆盖且 `legacyCatalogMigration=true` 时启用

`modelCatalogDataMigration.ts` 的迁移规则：

- 正式库有效：优先使用正式库，即使旧库也存在；
- 正式库缺失、旧库有效且有数据：执行迁移；
- 正式库无效：`fail-formal`，不回退旧库；
- 旧库无效：`fail-legacy`；
- 发布阶段目标库或 receipt 已存在：`CATALOG_LOCATION_CONFLICT`，不覆盖；
- 迁移使用只读源库的 `VACUUM INTO` 生成 staging 快照，再在目标目录完成 v1→v2、备份、checkpoint、完整性校验和原子发布；
- 源库不被移动、删除或覆盖，成功结果写入目标目录的 `catalog-migration.json`。

SQLite sidecar 处理：

- 源库以只读方式读取快照，源目录的 WAL/SHM 不会被搬移或删除；
- 目标 staging 使用 WAL，发布前执行 `wal_checkpoint(TRUNCATE)`；
- 非空 WAL 或无法确认的 SHM 会以 `CATALOG_WAL_PUBLISH_UNSAFE` 失败关闭；
- 仅在 WAL 已清空、SHM 只是派生索引时，允许清理 staging 中的 stale SHM。

### 5.2 当前安装包的实际行为

当前 V1 因 `conf` 提前写入 `%LOCALAPPDATA%\local.evideo.desktop\data`，进入“存在覆盖值”分支：

- `legacyCatalogDirectory` 被设为 `undefined`；
- 不检查 `%LOCALAPPDATA%\eVideo\data\localModelCatalog`；
- 不检查 `%LOCALAPPDATA%\local.evideo.desktop\stable\data\localModelCatalog`；
- 若 `%LOCALAPPDATA%\local.evideo.desktop\data\localModelCatalog` 不存在，则直接初始化新的空 v2 Model Catalog；
- 用户资料只读取/初始化 `%LOCALAPPDATA%\local.evideo.desktop\data\user-profile.json`，没有旧路径回退；
- `settings.json` 与插件副本只使用同一命名空间目录，不读取历史 `stable\data`。

### 5.3 历史版本影响

历史 V1.0.0 发布基线 `ecc03f79ae6715834adbd551f82f19179a8c7762` 尚未引入 `syntheticMedia → ffmpeg → conf` 静态链，其预期落点是：

- 用户资料、Model Catalog：`%LOCALAPPDATA%\eVideo\data`
- Server 设置与插件副本：`%LOCALAPPDATA%\local.evideo.desktop\stable\data`

触发链由 R2 提交 `829a11f` 引入，并被当前 V1 构建继承。因此：

- 当前 V1 包只能读取 `%LOCALAPPDATA%\local.evideo.desktop\data` 中已有的数据；
- 不能读取历史 `%LOCALAPPDATA%\eVideo\data` 中的用户资料与 Model Catalog；
- 不能读取历史 `stable\data` 中的设置与插件副本；
- 历史 Model Catalog 不会被迁移，也不会被复制；若实际目录缺失，会新建空库并重新写入默认合成连接；
- 若历史 `%LOCALAPPDATA%\eVideo\data` 与当前命名空间目录同时存在，当前 V1 优先使用命名空间目录。

## 6. V1/V2 隔离与卸载/重装

- 当前没有观察到 V1/V2 共享同一实际文件；两版路径互不相同，隔离本身成立。
- V1 历史数据不可见，且可能在错误命名空间产生重复/空的 Model Catalog。
- V2 不读取、不迁移 V1 数据；V2 受保护根符合约定。
- NSIS 卸载只处理安装目录；勾选“同时删除用户数据”也只删除 `$INSTDIR\data` 与安装目录 WebView2。
- 当前 V1 的 `settings.json`、插件副本、用户资料和 Model Catalog 位于安装目录之外的 `%LOCALAPPDATA%\local.evideo.desktop\data`，因此：
  - 卸载不会删除当前实际 V1 用户数据；
  - “删除用户数据”反而只删除历史 `stable\data`，不删除当前实际运行数据；
  - 重装后当前 V1 仍读取同一错误命名空间，不会自动恢复到批准路径。

## 7. R3 自动化测试未发现的原因

`verification/r3MinimalIsolation.test.ts` 只直接导入并调用 `resolveWindowsProductPaths()`：

- 调用时 `dataDirectoryOverride` 明确为空，因此断言得到设计值；
- 未加载 Desktop 入口及其打包后的静态依赖图；
- 未触发 `conf` 模块在入口读取环境变量前写回 `process.env.TOONFLOW_DATA_DIR`；
- ACL helper 测试使用显式构造路径，不验证实际安装版启动参数；
- R3-A 身份测试检查 Profile、元数据和静态构建结果，不覆盖模块初始化顺序；
- R3 实施证据明确标注未在干净机或独立 Windows 环境执行真实安装/启动。

因此，测试验证的是纯函数公式，真实 Windows Sandbox 才第一次验证了“入口实际解析结果”。

## 8. 是否需要修复及最小范围

需要修复。根因必须消除“Desktop 启动前 `conf` 提前初始化并回写环境变量”这一控制流，不能只在 `productPaths.ts` 中特判。

最小产品修改范围建议只切断上述唯一静态链，例如二选一：

- 在 `syntheticMedia.ts` 中把 `getStatus` 改为仅在合成视频生成时动态导入；
- 或在 `modelCatalogBridge.ts` 中把 `testLocalMediaProvider` 改为仅在 Kling 测试分支动态导入。

这样 `conf` 会等到 `createApp()` 明确设置 `dataDirectory` 后再初始化。无需修改 `productProfile.ts`、`productPaths.ts`、Model Catalog schema、`project.json` 或 NSIS。

风险：

- 仅改 `conf` 不写环境变量仍不够，因为它在导入期已绑定错误目录；必须延迟初始化或切断提前导入；
- 纯切断静态链后，V1 将恢复读取 `%LOCALAPPDATA%\eVideo\data` 与 `stable\data`，从而不再看到 R2/R3 期间写入 `%LOCALAPPDATA%\local.evideo.desktop\data` 的新数据；
- V2 Server 数据也会恢复到安装目录 `data`，不再读取 `%LOCALAPPDATA%\local.evideo.desktop.v2\data` 中的 Server 设置/插件副本；
- 因而数据迁移/兼容策略必须先由负责人决定：是否保留错误目录作为兼容源、是否迁移、以及新旧目录冲突时谁优先。本轮不实施任何迁移或覆盖。

## 9. R3 验收建议

建议维持 R3 最终验收不通过，不把 C 项改为通过：

1. 先由负责人批准数据兼容/迁移策略；
2. 实施上述最小代码修复；
3. 重建 V1/V2 离线安装包；
4. 在新的 Windows Sandbox 复验 C，并回归 A/B/D/E；
5. C 项应同时断言：
   - V1 用户资料与 Model Catalog 位于 `%LOCALAPPDATA%\eVideo\data`；
   - V1/V2 Server 数据位于各自安装目录 `data`；
   - Runtime Cache 使用各自独立命名空间；
   - V1 历史库迁移按批准策略执行，V2 不读取/迁移 V1；
   - 卸载和重装不改变上述读取行为。

