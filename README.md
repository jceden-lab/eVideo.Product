# eVideo · Windows 内测版

本分支使用 Toonflow-app 的桌面、项目、画布和节点；当前只批准零云费的 Windows x64 构建与团队内测。[源码版本、来源及排除项](docs/TOONFLOW_WINDOWS_BASELINE.md)见基线记录。正式商用、客户部署和真实模型生成未获本次授权。

- **V1.0.0 版本：** [发行说明](docs/releases/v1.0.0-release-notes.md)、[冻结审计](docs/releases/v1.0.0-freeze-audit.md)。产品版本由 `toonflow/electrobun.config.ts` 单点驱动。
- **产品源目录：** `toonflow/`。用固定 Bun 1.4.4 和 `bun.lock`，不要在仓库根目录运行旧构建脚本。运行前核对 Windows/WebView2、.NET 编译器、Electrobun 与采用的打包物料；不在开发机现有 Toonflow 配置、数据目录或安装位置试装。
- **Windows 双包与一键打包：** [在线/离线安装器、固定下载白名单和一键命令](docs/windowsInstallerBeta.md)。该文是源码实现说明，不替代原生安装验收。
- **0.1.11 修复候选：** 使用 SDK 原生拖动区域，固定 `Segoe UI`/微软雅黑字体渲染；安装器结束前强校验实际落盘版本与构建标识，旧资源残留会使安装失败。在线包 SHA-256 `C6C9CEE6D5CE4037C96B89DD953A15CD6D70D88C563D3040651EBCACAEC979B9`。
- **新机运行环境：** [离线准备步骤](docs/windowsEnvironment.md)和[0.1.4 环境物料、实测与暂缓试装原因](docs/windowsEnvironmentAudit.md)。环境包与应用安装器分开，准备好依赖不表示原生隔离已经验收。
- **人工验证候选 0.1.6（开发机打包，未执行原生安装）：** [本轮 UI、模型管理与 Windows 候选记录](docs/windowsManual016.md)。已从最终 EXE 核验安装载荷和关键节点；指定机器原生隔离、试装和 125% 缩放仍须单独确认。
- **历史人工验证候选 0.1.5（未放行）：** [本地安装包、合成资料、操作手册与记录单](docs/windowsManual015.md)。下方各工作台交付记录保留其当时的安装包状态。
- **历史内测包：** 已构建 [0.1.3：最终制品核验、原生回归阻断与签收清单](docs/windowsCandidate013.md)，暂缓试装；保留的上一候选为 [0.1.2「本地创作室」：安装包、签收表与未验项](docs/studioCandidate.md)；此前版本见 [0.1.1「掠云」交付、复现步骤与验收边界](docs/cloudBrandAlpha.md)；[0.1.0 历史记录](docs/EVIDEO_WINDOWS_ALPHA.md)保留。已做本机桌面测试，安装验收另计。
- **普通项目 06／07（开发机）：** [主体引用与版本归属：入口、存储与走查](docs/shotOwnership.md)。从故事板关联主体、对照并采用镜头版本；未更新安装包。
- **普通项目 03（开发机）：** [剧集交接：分集、工作页与验收记录](docs/episodeHandoff.md)。本集的交接单可直达对应镜头；预演仅登记准备，不派发任务。
- **普通项目镜头工作台（开发机，未更新安装包）：** [四页正式接入、八组实拍与通过／未验清单](docs/shotDeskDelivery.md) · [原视觉签版稿](docs/shotDeskDesign/README.md)。打开项目仍先到画布。
- **普通项目 08 机位与白模（开发机，未更新安装包）：** [真实场景、按镜机位、六组实拍与验收清单](docs/cameraDeskDelivery.md) · [视觉签版 A](docs/cameraDeskDesign/README.md)。机位草案独立保存，不改变 07 采用版。
- **现行业务流程与体验审查（开发机）：** [从打开项目到交接重开、功能成熟度、导航与配置范围、待完善清单](docs/productFlowAudit.md)。本轮收整已有功能，不启动 09。
- **首版验收：** 从开始菜单打开 eVideo，建项目，输入短剧本和分镜，导入一张自有首帧，退出重开后核对。无云凭据可编辑但不能提交真实生成。结果分别标注构建、开发机运行及干净机安装；不得以样例素材代替真实生成。
- **退路：** 旧桌面壳、脚本和历史验收完整保留在 `codex/local-alpha-a`（`67a93a8`）；本分支不是旧 Alpha 的升级安装。
