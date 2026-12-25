# v2-modelcatalog-acl-default-root-fix-20261223

模型配置目录「安全检查失败」复发修复（P0-10 口径修订）证据。开发机，系统临时目录 + 真实数据目录 helper 调用；未构建安装包、未安装、未提交。

状态：`EVIDEO_V2_MODEL_CATALOG_ACL_DEFAULT_ROOT_FIX_COMPLETE_PENDING_OWNER_ACCEPTANCE`

## 内容

| 文件 | 说明 |
| --- | --- |
| `logs/01-modelCatalogAclDefaultRoot.txt` | `bun test verification/modelCatalogAclDefaultRoot.test.ts`（新增，4 pass；用按本次源码重编的 helper） |
| `logs/02-r3MinimalIsolation-acl.txt` | 既有 `r3MinimalIsolation.test.ts -t "ACL helper"`（1 pass，V1/V2 隔离、错配、重解析点拒绝不变） |
| `logs/03-real-data-root-ensure.txt` | 新 helper 对真实 `%LOCALAPPDATA%\eVideoV2\data` 的 `ensure` 结果 `ok=true`（修订前同请求返回 `CATALOG_DEFAULT_PARENT_NOT_DEDICATED`） |
| `logs/04-typecheck-web.txt` / `05-typecheck-desktop.txt` | `bun run typecheck`，均 exit 0 |
| `data/toolchain.json` / `data/git-baseline.json` | 工具链与 Git 基线 |

## 根因与改动

详见 `docs/modelCatalogAclDefaultRootFixReport.md`。根因：U3 授权凭据目录 `data\license\` 不在 ACL 助手 `checkDefaultParents` 的兄弟条目白名单里；修订后父目录只校验自身安全属性，模型目录自身专用性不变。

## 边界

- 未跑完整安装包/干净机/测试人员机器复验。
- 真实桌面生效需重出 dev 构建并重启（无需重新登录或迁移数据）。
