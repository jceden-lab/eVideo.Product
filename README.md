# eVideo · Windows 内测版

本分支使用 Toonflow-app 的桌面、项目、画布和节点；当前只批准零云费的 Windows x64 构建与团队内测。[源码版本、来源及排除项](docs/TOONFLOW_WINDOWS_BASELINE.md)见基线记录。正式商用、客户部署和真实模型生成未获本次授权。

- **产品源目录：** `toonflow/`。用固定 Bun 1.4.3 和 `bun.lock`，不要在仓库根目录运行旧构建脚本。运行前核对 Windows/WebView2、.NET 编译器、Electrobun 与采用的打包物料；不在开发机现有 Toonflow 配置、数据目录或安装位置试装。
- **本机内测包：** 当前为 [0.1.1「掠云」交付、复现步骤与验收边界](docs/cloudBrandAlpha.md)；[0.1.0 历史记录](docs/EVIDEO_WINDOWS_ALPHA.md)保留。已做本机桌面测试，安装验收另计。
- **首版验收：** 从开始菜单打开 eVideo，建项目，输入短剧本和分镜，导入一张自有首帧，退出重开后核对。无云凭据可编辑但不能提交真实生成。结果分别标注构建、开发机运行及干净机安装；不得以样例素材代替真实生成。
- **退路：** 旧桌面壳、脚本和历史验收完整保留在 `codex/local-alpha-a`（`67a93a8`）；本分支不是旧 Alpha 的升级安装。
