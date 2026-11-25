# Windows 内测基线来源

2026-11-25（上海）｜[Toonflow-app](https://github.com/HBAI-Ltd/Toonflow-app) `v2.0.11`，提交 `0f6ecd9675e199f763c38fa6f2d638f5c40ef278`，树 `e61c9aee659e252b2b222433e59487495d41573f`。批准记录：活动治理仓 `d18c053`、ADR-0007，限零云费桌面实现。

- 导入源为治理仓的已核验固定归档（SHA-256 `13b677d107edf9e09a1af964e0ccbfb6e1351078d68a808036fe1a94e3f0376d`），不是审计 Git 目录或 A2 实验。按上游审计清单逐文件匹配 SHA-256。2,411 个上游文件中 2,406 个原字节置于 `toonflow/`；排除 `.github/workflows/` 三个上游发布/调试工作流、`.claude/launch.json` 和 `apps/mobile/native/defaultSigning.keystore`（从未提取签名容器）。
- Windows 构建使用锁定依赖。工作区内其他平台源码只为维持原锁和比较上游保留，不进入 Windows 交付。根许可、上游出处及实际使用的第三方声明须保留；安装包须单独核对原生库、运行时及许可，不能用根 MIT 替代。
- 后续差异在本分支、基线引入提交之后独立保存。恢复原产品路线走保留的 `codex/local-alpha-a` 分支，不回写审计原件；不得借回退删除数据或覆盖原版安装。
