# Windows 内测基线来源

2026-11-25（上海）｜[Toonflow-app](https://github.com/HBAI-Ltd/Toonflow-app) `v2.0.11`，提交 `0f6ecd9675e199f763c38fa6f2d638f5c40ef278`，树 `e61c9aee659e252b2b222433e59487495d41573f`。批准记录：活动治理仓 `d18c053`、ADR-0007，限零云费桌面实现。

- 导入源为治理仓的已核验固定归档（SHA-256 `13b677d107edf9e09a1af964e0ccbfb6e1351078d68a808036fe1a94e3f0376d`），不是审计 Git 目录或 A2 实验。按上游审计清单逐文件匹配 SHA-256。2,411 个上游文件中 2,406 个原字节置于 `toonflow/`；排除 `.github/workflows/` 三个上游发布/调试工作流、`.claude/launch.json` 和 `apps/mobile/native/defaultSigning.keystore`（从未提取签名容器）。
- Windows 构建使用锁定依赖。工作区内其他平台源码只为维持原锁和比较上游保留，不进入 Windows 交付。根许可、上游出处及实际使用的第三方声明须保留；安装包须单独核对原生库、运行时及许可，不能用根 MIT 替代。
- 后续差异在本分支、基线引入提交之后独立保存。恢复原产品路线走保留的 `codex/local-alpha-a` 分支，不回写审计原件；不得借回退删除数据或覆盖原版安装。

## 构建与运行证据（2026-11-25，开发机）

| 项目 | 结果 |
| --- | --- |
| 导入完整性 | 2,406 个源码路径及字节与审计清单逐项一致。针对密钥文件名、私钥头及已知令牌格式的预检查无发现，不代替上线审查。 |
| 锁定依赖与 Web 构建 | Bun `1.4.3` 使用 `install --frozen-lockfile --ignore-scripts --no-progress` 安装 990 个包；锁文件不变。上游 Web 构建通过。 |
| Windows x64 桌面构建 | Electrobun `2.0.5` / Hutch `0.28.2` 的 `prepare` 与 `bun run build:desktop` 均退出 0；原源码未改。验证本地归档可列出 1,805 项，含 `bin/launcher.exe`、Web 入口和版本元数据；未见签名容器及明文配置文件路径；内置 Bun `1.4.4` 与固定清单的二进制 SHA-256 一致。 |
| 启动、创作及重开 | **NOT RUN**。原版会检查更新、请求上游社区服务，安装器也会写原版协议。当前未配置可隔离出网和原版注册的 Windows 来宾机；没有在日常用户配置中运行。 |
| eVideo 品牌、安装包及真实样片 | **未产出**。先验原版创作和重开，再做品牌与 eVideo 安装。未接受 NSIS 下载的非预期字节；未执行安装。真实云调用未获批。 |

本地复核用原版归档：`out/toonflowAlphaTools/toonflow-v2.0.11-windows-x64-baseline.tar.zst`（81,758,481 字节，SHA-256 `08183d3cf0cfd4429dc0b730989627cf34e49dcb8c8053f315717b42075b4515`）。不是 eVideo 安装包，不分发也不在日常用户配置上试装。同目录保留构建日志和摘要；这些本地文件不入 Git。

**复现要点：** 开发 Bun 保持 `1.4.3`；构建副本和空 `USERPROFILE/AppData/Local/Temp` 放在同一系统卷，令 Hutch 找到可信 Windows 临时目录。只对隔离缓存设置 `HUTCH_HOME`，不改 PATH 的系统配置。Electrobun 直连下载未完成时，通过仅绑定回环的构建期缓存提供经官方索引核对的 Windows core（SHA-256 `afae3152b0818b869df93a7a168d6cdc521f1eb9f512eed36356473c6f6d10be`），仅替换传输地址、保留大小和摘要。Hutch 自动取得 Bun 失败时，按上游应用清单核验官方 `bun-windows-x64.zip` 和 `bun.exe` 后放入此隔离缓存的 `toolchains/bun/1.4.4/windows-x64`；不要用同版本但摘要不同的 `baseline` 变体绕过上游二进制校验。物料齐备后启用 `DASH_RELEASE_OFFLINE=1` 准备 SDK 和构建；这是工具链开关，**不是产品防出网保证**。

**运行入场：** 使用可还原、外网禁用且有 WebView2 的 Windows x64 来宾机。核对归档摘要后在来宾机新目录解包，不执行上游安装器；仅用合成的短剧本和首帧，跑启动、建项目、分镜、导入、退出重开。通过后再实施 eVideo 品牌、禁用原版更新和协议注册，以及独立安装标识；之后另做干净机安装验收。
