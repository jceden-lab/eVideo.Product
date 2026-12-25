# eVideo.Product · Windows 内测分支

本分支只落实治理仓 ADR-0007 和《RFC：用 Toonflow-app 交付 eVideo Windows 内测版》批准的零云费 Windows x64 范围。`product/` 是产品实现入口（2026-12-25 由 `toonflow/` 更名而来，见 [迁移记录](docs/release/eVideoProductDirectoryRenameRecord.md)；`docs/archive/` 与 `verification/evidence/` 里的 `toonflow/` 是历史记录，不得据此改写），遵循其上游工程规则；根目录保留的旧 Alpha 文件不属于本版构建，也不为本版修改。旧 Alpha 维护仍从 `codex/local-alpha-a` 开始。

只用隔离的本机配置、回环服务和合成输入；不引入 A2 代码、不下载执行动态 Provider 或插件、不启用共享、上游更新或真实模型，不外发素材，不提交密钥、媒体、依赖缓存、构建制品或本地运行状态。未获单独批准，不推送、商业分发或执行真实计费。不得在审计原件或旧工作区安装、构建或改动。

上游包名、工作区锁及项目格式默认保持；有意偏离固定版本时登记目的、路径、复核及退路。运行前先核工具来源、锁定版本及回环/出网边界；验收注明开发机或干净机，禁止用编译结果代替安装或生成证据。

Windows 内测 UI 任务按需读取[迭代评估](docs/roadmap/uiIterationPlan.md)和[开发工作单](docs/development/agentDeliveryGuide.md)；两者不扩大上述授权。

根目录 `verification/` 是负责人显式调用的独立验收区，只保存验证工具、功能地图和脱敏证据。它不得被 `product/` 产品源码、构建或安装包引用，也不是绕过产品目录测试禁令的入口；默认只使用隔离数据目录、回环服务和合成输入，不自动联网或调用真实模型。

## 文档索引（2026-12-25 基线治理）

- 入口：[README.md](README.md) → [PROJECT_STATUS.md](PROJECT_STATUS.md) → [docs/README.md](docs/README.md)。
- 当前有效：`docs/product/`（战略与产品决策）、`docs/architecture/`（架构与技术规范）、`docs/development/`（开发规范，含 [eVideoAIEngineeringWorkflow.md](docs/development/eVideoAIEngineeringWorkflow.md)）、`docs/user/`（用户指南）、`docs/release/`（发布与交付）、`docs/roadmap/`（未实施规划，含 [路线图索引](docs/roadmap/eVideoRoadmapIndex.md)）、`docs/work-in-progress/`（进行中事项）。
- 历史文档在 `docs/archive/`，**不得当作当前有效决策**。
- 变更记录：[CHANGELOG.md](CHANGELOG.md)；协作约定：[CONTRIBUTING.md](CONTRIBUTING.md)；验收证据索引：[verification/evidence/README.md](verification/evidence/README.md)。
