# 模型配置目录「安全检查失败」复发修复报告（P0-10 口径修订）

状态：`EVIDEO_V2_MODEL_CATALOG_ACL_DEFAULT_ROOT_FIX_COMPLETE_PENDING_OWNER_ACCEPTANCE`

日期：2026-12-23（开发机）　关联：U3 授权接入、Model Catalog Windows ACL P0、V2 产品成熟度 M1 人工验收

---

## 1. 现象

设置 → 模型 显示「模型配置目录安全检查失败，模型配置中心暂不可用。」，模型列表读不出来；此时**用户还没有配置过任何模型**。同一现象在测试人员机器上也反复出现。

## 2. 根因

`toonflow/apps/desktop/native/modelCatalogAcl.cs` 的 `checkDefaultParents()`（原 642–674 行）要求默认数据根 `%LOCALAPPDATA%\eVideoV2\data` 的既有内容**只能**是白名单条目：

- 目录：仅 `localModelCatalog`
- 文件：仅 `user-profile.json`、`manual-test-profile.json`

而 U3 授权接入（2026-12-22）在同一个 `data` 根下新增了授权凭据目录 `%LOCALAPPDATA%\eVideoV2\data\license\licenseCredentials.json`（`apps/desktop/src/index.ts` → `resolve(protectedUserDataRoot, "license")`），它不在白名单里：

`ensureDefault → checkDefaultParents → CATALOG_DEFAULT_PARENT_NOT_DEDICATED → ModelCatalogSecurityError → 界面通用文案`

证据链（2026-12-23）：

| 时间 | 事实 |
| --- | --- |
| 15:25:47 | 首次 V2 dev 启动：当时还没有 `license` 目录，模型目录正常打开（`modelCatalog.sqlite` 等写入 15:25） |
| 15:32:51 | 桌面创建授权凭据（deviceKey），生成 `data\license\licenseCredentials.json` |
| 17:07 起 | 之后每次启动：模型目录文件时间停在 15:25（未再打开），设置 → 模型 报「安全检查失败」 |

隔离复现（临时目录 + 旧 helper `ensure`）：带 `data\license` → `CATALOG_DEFAULT_PARENT_NOT_DEDICATED`；去掉 `data\license` → `ok=true`。
只读核对真实模型目录文件（`verify` / `inspect`）全部 `ok=true`（owner、受保护 DACL、非重解析点都正常）——不是 ACL 被破坏，只是父目录「兄弟条目白名单」被 `license` 目录绊倒。

**为什么「还没配置模型」就报错**：`data\license` 在桌面启动创建授权凭据时就生成，早于模型配置；已登录用户 100% 命中。**与 M1 改动无关**（M1 未改 ACL 助手、目录布局或授权路径）。

**为什么反复**：这个检查是「硬编码白名单 × 多类数据共用一个根」的强耦合——先是 `user-profile.json` / `manual-test-profile.json` 补进白名单，U3 再加 `license\`。每加一个数据项都要同步 C# 白名单，漏一次模型目录就整体不可用；现有验证用例都是干净临时目录（没有 `license`），覆盖不到真实登录后布局；且界面丢弃了 `errorCode`，每次只能从通用文案猜。

## 3. 决策（负责人 2026-12-23 同意）

修订 P0-10 口径：**父目录只校验自身安全属性，不再按名称枚举兄弟条目**；模型目录自身的专用性保持严格。不迁移任何路径/凭据（不做「挪文件」式修法：挪到 `eVideoV2\license` 仍被上一级枚举拦；挪出 `eVideoV2` 要改 R2/P0/R3 已验收路径并迁移凭据，且耦合仍在）。

## 4. 本次修改

| 文件 | 改动 |
| --- | --- |
| `toonflow/apps/desktop/native/modelCatalogAcl.cs` | `checkDefaultParents`：对 `eVideoV2` 与 `data` 保留 `verifyRepairableDirectory`（owner、受保护 DACL、允许主体、访问权）与重解析点拒绝；删除兄弟条目名称白名单与未知条目失败分支。模型目录内部 `checkCatalogContent`、逐文件 ACL 应用与 `verifyPath`/`AccessCheck` 不变 |
| `toonflow/apps/desktop/src/modelCatalogBridge.ts` | 安全/目录失败时用 `console.error` 记录稳定错误码（不记录路径、输入值或凭据） |
| `toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue` | 模型配置失败文案附带稳定错误码（如 `CATALOG_DEFAULT_PARENT_NOT_DEDICATED`），便于支持与再次排查 |
| `verification/modelCatalogAclDefaultRoot.test.ts`（新增） | 回归：含 `license` 的真实登录布局通过；未知兄弟条目不阻塞；模型目录内未知文件仍拒绝（`CATALOG_DIRECTORY_NOT_DEDICATED`）；兄弟 junction 仍拒绝 |

未改：模型目录自身校验、DPAPI 凭据、U3 授权路径、`data\license` 位置、V1 数据目录、R3 数据路径契约。

## 5. 验证（Bun 1.4.4，开发机）

| 验证 | 结果 |
| --- | --- |
| 新增 `verification/modelCatalogAclDefaultRoot.test.ts`（用按本次源码重编的 helper） | 4 pass / 0 fail |
| 既有 `verification/r3MinimalIsolation.test.ts -t "ACL helper"`（同一新 helper） | 1 pass / 0 fail（V1/V2 隔离、错配、重解析点拒绝不变） |
| 新 helper 对真实 `%LOCALAPPDATA%\eVideoV2\data` 执行 `ensure`（与桌面启动同一请求） | `{"ok":true,"errorCode":null}` |
| `bun run typecheck`（web / desktop） | 均 exit 0（见证据日志） |

证据：`verification/evidence/v2-modelcatalog-acl-default-root-fix-20261223/`。

## 6. 生效方式与限制

- 需重出 **dev 构建**（`bun apps/desktop/scripts/build.ts dev --profile v2`，会重编 `modelCatalogAcl.exe` 与 web）并重启桌面；**不需要重新登录、不需要改数据目录、不需要迁移凭据**。
- 本轮只验证开发机 + 临时目录 + 真实数据目录的 helper 调用；未做正式安装包、未做测试人员机器复验。
- 测试人员机器的其他可能原因（如 `%LOCALAPPDATA%` 被企业重定向成重解析点）未在本次范围内；复现时可先看模型面板错误码。

## 7. 后续建议（未实施）

- 把「受保护根内 eVideo 自有条目」统一登记（TS 创建方与 C#/测试共用一份清单或约束），避免再靠记忆同步白名单；
- 在 UI 验收清单或 `verification/` 的真实流程回归中固化「登录后的数据根」布局。

```text
EVIDEO_V2_MODEL_CATALOG_ACL_DEFAULT_ROOT_FIX_COMPLETE_PENDING_OWNER_ACCEPTANCE
```
