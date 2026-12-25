# EVIDEO-V2-R3-DATA-PATH-FIX 验收报告

日期：2026-12-21

最终状态：`EVIDEO_V2_R3_DATA_PATH_FIX_COMPLETE_WITH_ARTIFACT_PRESERVATION_INCIDENT_PENDING_OWNER_REVIEW`

## 1. 根因修复

根因已修复。`syntheticMedia.ts` 不再在模块顶层静态导入 `@/utils/ffmpeg`，改为仅在 `localSyntheticVideo()` 真正生成合成视频时动态加载 `getStatus`。Desktop 启动前加载 `modelCatalogBridge.ts -> localProviders.ts -> syntheticMedia.ts` 时，不再提前进入 `ffmpeg/index.ts -> conf/index.ts`，因此不会在 `start()` 确定数据目录之前创建目录或回写 `TOONFLOW_DATA_DIR`。

未修改 `productPaths.ts` 的路径公式，未新增迁移、冲突优先级、历史合并或回滚机制。

## 2. 实际修改

- `toonflow/apps/server/src/utils/media/syntheticMedia.ts`：将 FFmpeg 状态依赖改为按需动态加载。
- `verification/r3MinimalIsolation.test.ts`：新增 Desktop 入口相关模块预加载不初始化 `conf` 的回归测试；新增数据目录确定后再加载 FFmpeg/conf 时 V1/V2 各自绑定正确目录的测试；补强 V1/V2 Runtime Cache 独立断言。

## 3. 自动化验证

| 项目 | 结果 |
|---|---|
| 验证区测试（13 个文件，逐文件独立进程） | 133 pass / 0 fail |
| Model Catalog A1 | 19 pass / 0 fail |
| Model Catalog V2 | 10 pass / 0 fail |
| R3 最小隔离 | 12 pass / 0 fail |
| R3-A 产品身份 | 15 pass / 0 fail |
| R2 受控模型安全 | 11 pass / 0 fail |
| Server typecheck / build | pass / pass |
| Desktop typecheck | pass |
| Web typecheck / build | pass / pass |
| Desktop V1 默认构建 | pass，输出 `build/desktop/app` |
| Desktop V2 显式 `--profile v2` 构建 | pass，输出 `build/desktop/products/v2/app` |

## 4. 新安装包

Git：分支 `V1.0.0.0_dev`，HEAD `aeab5405adaf485846fe57a980b515734db00d8e`，upstream `origin/V1.0.0.0_dev`，ahead 9 / behind 0，dirty=true。构建记录中的 dirtyCount 为 66。

| Profile | 版本 | 安装包 | 字节 | SHA-256 |
|---|---|---|---|---|
| v1 | 1.0.0 | `out/r3DataPathFixArtifacts/20261221-154000/v1/eVideo-Setup-1.0.0-Offline.exe` | 445,588,629 | `73ad915a94e7579bde574c3e26a2118085a927573b9a15b899c02e9f4f2cabbf` |
| v2 | 2.0.0 | `out/r3DataPathFixArtifacts/20261221-154000/v2/eVideo-V2-Setup-2.0.0-Offline.exe` | 445,582,616 | `613917bd3ff4a7c3d76f30c4a89a250b3223bc0bb9236d0d8049e944ae1642f3` |

构建工具：Bun 1.4.4、Electrobun 2.0.5、NSIS v3.13。构建记录见 `data/v1-build.json`、`data/v2-build.json`。

## 5. 实际数据目录

| 数据类别 | V1 | V2 |
|---|---|---|
| 用户资料 | `%LOCALAPPDATA%\eVideo\data\user-profile.json` | `%LOCALAPPDATA%\eVideoV2\data\user-profile.json` |
| Model Catalog | `%LOCALAPPDATA%\eVideo\data\localModelCatalog\modelCatalog.sqlite` | `%LOCALAPPDATA%\eVideoV2\data\localModelCatalog\modelCatalog.sqlite` |
| Server 数据 | `<V1 安装目录>\stable\data` | `<V2 安装目录>\stable\data` |
| Runtime Cache | `%LOCALAPPDATA%\local.evideo.desktop\runtime` | `%LOCALAPPDATA%\local.evideo.desktop.v2\runtime` |

Sandbox 中 `%LOCALAPPDATA%\local.evideo.desktop\data` 与 `%LOCALAPPDATA%\local.evideo.desktop.v2\data` 均不存在。宿主既有数据目录未被读取、写入或删除，保护前后对比 `allIdentical=true`。

## 6. Windows Sandbox 验收

验收在全新一次性 Windows Sandbox 中完成，`Networking=Disable`，映射的安装包只读。

| 项目 | 结果 | 关键证据 |
|---|---|---|
| A V1/V2 同机安装 | PASS | `sandbox/out/10-A1-v1-install.json`、`sandbox/out/11-A2-v2-install.json` |
| B 同时启动、关闭、重启 | PASS | `sandbox/out/20-B1-both-running.json`、`sandbox/out/21-B2-restart-sequence.json` |
| C 数据路径、隔离、重启持久化 | PASS | `sandbox/out/31-C-data-isolation.json`、`sandbox/out/32-C-data-hashes-apps-closed.json`、`sandbox/out/34-C-persistence-after-restart.json` |
| D 跨版本项目并发锁 | PASS | `sandbox/out/40-D-project-concurrency.json` |
| E 双向卸载与重装 | PASS | `sandbox/out/50-E1-uninstall-v2.json`、`sandbox/out/51-E2-reinstall-v2.json`、`sandbox/out/52-E3-uninstall-v1.json` |

D 的证据是“与产品同算法的 Windows 命名互斥量持锁进程 + 真实安装版 V1/V2 HTTP API”的组合验证。持锁期间 V1/V2 保存均返回 409 `PROJECT_BUSY`，读取仍为 200；释放后保存成功。该证据不等同于“打开项目即长期持锁”的业务集成测试，产品本身没有该语义。

## 7. 构建产物保护事故

本轮运行 `bun run --cwd apps/desktop build` 时，Electrobun 清理了原 `artifacts` 目录，导致构建前已存在的两个最终安装包被删除。它们是：

- `toonflow/build/desktop/artifacts/eVideo-Setup-1.0.0-Offline.exe`，445,587,379 字节，SHA-256 `6e1409960cb313bbd0dfcc4370cbff5fdb277423f5bfd7bf7f3425fca1e844da`。
- `toonflow/build/desktop/products/v2/artifacts/eVideo-V2-Setup-2.0.0-Offline.exe`，445,595,278 字节，SHA-256 `1a358cf173cb092da1fabd914b683bc7c5a11d7dedbaeda74664019b58d54c56`。

工作区和临时目录中未找到同字节副本，无法恢复。发现后改为隔离暂存工程打包，新包输出到新的 `out/r3DataPathFixArtifacts/20261221-154000` 目录，未再覆盖任何已有安装包或验收证据。该事故不满足“不得覆盖或删除已有安装包”的约束，需由负责人审阅。

## 8. 已知限制

- 上一轮两个最终安装包因上述构建器清理事故不可恢复。
- 未执行 GUI 点击与视觉断言；本轮结论来自真实安装版进程、回环 HTTP、文件系统和注册表证据。
- 未修改或重新论证历史数据迁移策略；按负责人决定不迁移 R2/R3 期间错误目录数据，也不删除现存错误目录。
- 未扩展 R2 模型调用安全策略、Model Catalog schema、`project.json` schema 或 V2 功能范围。

## 9. 最终状态

`EVIDEO_V2_R3_DATA_PATH_FIX_COMPLETE_WITH_ARTIFACT_PRESERVATION_INCIDENT_PENDING_OWNER_REVIEW`

代码根因修复与 Sandbox A/B/C/D/E 功能验收均已完成；因构建阶段发生旧安装包不可恢复删除，停止并等待负责人审阅。
