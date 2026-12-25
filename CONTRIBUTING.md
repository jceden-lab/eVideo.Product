# CONTRIBUTING · eVideo 协作约定

本仓库当前处于**内部测试维护期**。协作规则以 [AGENTS.md](AGENTS.md) 的授权边界为准，本文件只补充日常操作约定。

## 1. 开工前

1. 读 [README.md](README.md) → [PROJECT_STATUS.md](PROJECT_STATUS.md) → 任务相关文档。
2. 看 Git：`git status --short`、`git log --oneline -5`、`git worktree list`、`git stash list`。工作区经常带着上一轮未提交的改动，**不得** reset / clean / restore / checkout / rebase / merge。
3. 确认没有别的开发者或 Agent 正在改同一批文件；有疑问先报告，不要覆盖。

## 2. 分支与提交

- 工作分支：`V1.0.0.0_dev`（不改名、不 push、不建远端分支）。
- 提交信息：`<type>(<scope>): <中文摘要>`，`type ∈ feat|fix|docs|test|chore|refactor`。
- 一次提交只做一件事；提交前看 `git diff --cached --stat` 与关键 diff。
- 提交前确认：无密钥/凭据、无用户数据、无媒体文件、无依赖缓存、无构建制品（`out/`、`dist/` 已被忽略）。
- 版本号只在负责人批准发版时改，且只在 `toonflow/electrobun.config.ts` 与冻结的发布身份处改。

## 3. 代码与工程

- 产品实现只在 `toonflow/`；遵循其上游 `AGENTS.md` 与既有目录规则。
- 工具链锁定 **Bun 1.4.4**（`toonflow/package.json` 的 `packageManager`）与 `toonflow/bun.lock`；PATH 上其它 Bun 版本不得用于构建/验证。
- 不新增依赖、不改锁文件，除非任务明确要求并记录理由与退路。
- 不引入 A2 代码、动态 Provider/插件、共享、上游更新、真实模型默认配置。

### 常用命令（在 `toonflow/` 目录下）

```powershell
bun run typecheck                      # 全工作区类型检查
bun run --cwd apps/web typecheck       # Web（vue-tsc）
bun run --cwd apps/desktop typecheck   # Desktop
bun run --cwd apps/server typecheck
bun run --cwd apps/licenseServer typecheck
```

### 独立验收测试（在仓库根目录）

完整清单与每个用例的边界见 [verification/README.md](verification/README.md)。常用：

```powershell
node --test verification/creativePolicy.test.ts verification/localGatewayPolicy.test.ts
bun test --tsconfig toonflow/apps/server/tsconfig.json verification/desktopLicenseGateway.test.ts
bun test --tsconfig toonflow/apps/licenseServer/tsconfig.json verification/desktopLicenseAcceptance.test.ts
bun verification/evideoVerify.ts verify-manifest --dir "verification/evidence/<本轮证据>"
```

测试只允许使用隔离临时目录、回环服务与合成输入；不得读取正式账号、正式授权数据库或用户项目。

## 4. 验收与证据

- 新证据放在 `verification/evidence/<日期-主题>/`，写 `report.md`，用 `bun verification/evideoVerify.ts seal --dir ...` 生成 `evidence-manifest.json`，并在 [verification/evidence/README.md](verification/evidence/README.md) 索引里加一行。
- 已封存的证据目录**只增不改**；修正结论请新建目录并在报告中说明取代关系。
- 验收必须注明"开发机"还是"干净机"；不得用编译结果、静态检查或模拟界面代替真实应用验收。
- 发现产品缺陷：记录动作、预期、实际、未验项。

## 5. 文档回写

| 变更类型 | 必须更新 |
| --- | --- |
| 产品行为、版本、交付包 | `CHANGELOG.md`、`PROJECT_STATUS.md`、对应 `docs/product`/`docs/release` 文档 |
| 新增未实施规划 | `docs/roadmap/` + [路线图索引](docs/roadmap/eVideoRoadmapIndex.md) |
| 进行中任务、待验收事项 | [docs/work-in-progress/eVideoV2PostDeliveryWork.md](docs/work-in-progress/eVideoV2PostDeliveryWork.md) |
| 完成并验收的历史报告 | 移入 `docs/archive/<alpha|v1|v2>/` 并在 `docs/README.md` 登记 |
| 新增文档 | 在 `docs/README.md` 的索引里登记 |

写文档的硬规则：不得把推测写成已批准决策；不得因为文档旧就删除仍有效的规划；不得把已完成的事重新列为待办。

## 6. 安全

- 不提交：密码、API Key、Bearer、CA 私钥、`.env`、授权数据库、账号交付文档、用户本地项目与个人数据。
- 不修改正式授权服务、账号、设备槽位与授权期限。
- 不把 `toonflow/` 与 `verification/` 互相引用；`verification/` 只由负责人显式调用。