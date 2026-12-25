# eVideo Windows 内测：在线/离线双包与一键打包

状态：**源码实现与构建工具验证，不等于安装或干净机验收。** 本文记录 `0.1.11` 之后的 Windows x64 内测交付方式；真实首装、升级、卸载和出网边界仍须在获准的隔离测试机执行并留证据。

## 产物

- `eVideo-Setup-<版本>.exe`：在线精简安装包。缺少 Bun、FFmpeg、FFprobe 或 WebView2 时，自动从固定 HTTPS 白名单下载并校验。
- `eVideo-Setup-<版本>-Offline.exe`：离线完整安装包。内置固定 Bun、FFmpeg、FFprobe、WebView2 Standalone 及许可文本，安装阶段不访问网络。

两种安装包共用同一应用载荷、安装身份 `local.evideo.desktop`、安装根目录和数据目录。卸载默认保留 `<InstallRoot>\data`；只有用户明确勾选删除数据时才移除 FFmpeg/FFprobe 和项目数据。

## 一键打包

在 `toonflow/` 目录执行：

```powershell
bun run package:windows:beta -- 0.1.11
```

可选参数：

```powershell
bun run package:windows:beta -- 0.1.11 --variant online
bun run package:windows:beta -- 0.1.11 --variant offline
bun run package:windows:beta -- 0.1.11 --require-clean
```

命令默认生成在线和离线两包，依次执行 Web/桌面类型检查、现有桌面构建、NSIS 双包、摘要与收据生成。产物写入：

```text
out/windowsBeta/<版本>-<时间戳>-<短提交>/
```

目录包含两个安装包、`SHA256SUMS.txt`、`build.log` 和 `receipt.json`。`receipt.json` 的 `installVerified` 固定为 `false`，防止把构建成功误记为安装验收。

## 构建前置

- 原生 Windows x64。
- 项目锁定 Bun `1.4.4`，不要使用 PATH 中的其他版本。
- NSIS `3.11` 或更高版本；V1.0.0 实际使用 `3.13`。默认查找 `C:/Program Files (x86)/NSIS/makensis.exe`，也可设置 `NSIS_PATH`。
- .NET Framework 4.x x64 编译器。
- 已准备的 Electrobun `2.0.5` / Hutch 缓存；默认使用仓内 `.hutch/`，也可设置 `HUTCH_HOME`。
- 输出磁盘至少 4 GiB 可用空间。

预检只报告缺失工具，不自动安装系统组件。默认允许脏工作区，但会把分支、HEAD 和脏文件写入收据；`--require-clean` 会直接中止。

## 在线下载边界

- Bun：npmmirror、CNPM、GitHub 官方源、SourceForge 镜像。
- FFmpeg/FFprobe：npmmirror、GitHub 上游。
- WebView2：Microsoft 官方短链或其官方 CDN。

所有文件按固定大小和 SHA-256 校验。安装界面不允许任意 HTTPS 地址、动态 Provider、插件或脚本。下载失败时只提供重试和改用离线完整包的路径。

## 验收边界

- 构建、EXE 摘要和物料检查只证明构建结果。
- 必须在全新 Windows x64 快照验证在线首装、断网离线首装、断点续传、固定白名单、开始菜单启动、升级、保留数据卸载和删除数据卸载。
- 安装器或 WebView2 的网络观察不能替代应用自身的原生出网审计。
- 未签名内测包仍可能触发 SmartScreen/Defender；版本信息不等于数字签名。

## 2026-12-04 开发机验证（0.1.11）

- 在线包：`34,870,016` 字节，SHA-256 `C6C9CEE6D5CE4037C96B89DD953A15CD6D70D88C563D3040651EBCACAEC979B9`。
- 离线包：`445,452,808` 字节，SHA-256 `EC31255180CF7A7089E5F23F99F853ADDD215141FCFC885E91694BB0655A504D`。
- 两包均为 `NotSigned`，构建标识 `c1q53la45c5m`，收据位于忽略目录 `out/windowsBeta/`。
- 已实际验证在线下载器从固定来源补齐 Bun/FFmpeg/FFprobe，以及离线 Helper 从本地归档恢复三者；一键双包命令退出 `0`。
- **未执行安装器，未验证开始菜单、升级、卸载、WebView2 实际安装或原生网络边界。** `installVerified` 保持 `false`。

## 默认外观与用户设置

Windows 内测的外观默认值取自已确认的本机配置：

- 外观模式：浅色。
- 主色：`#ffffff`，背景模式跟随主题；标准浅色配置不显示额外背景着色。
- 字号缩放：`100%`；圆角：`8px`。
- 字体固定为 Windows 自带的 `Segoe UI` / `Microsoft YaHei`，与既定本机字体渲染一致，不依赖可选字体。

已有 `data/settings.json` 会被安装和升级保留。若旧数据从未修改过外观，将按 `appearancePresetVersion=2` 自动迁移到上述默认值；明确修改过主题、主色、背景、字号或圆角的用户设置不会被覆盖。

`theme` 背景模式继续使用主色种子；标准主色为白色，因此新用户首次安装和显式恢复默认外观时呈现白色/中性工作台，不会应用红色或粉色背景。`#e1314e` 仅作为旧数据里的自定义背景值保留，不参与标准默认渲染。

入口页使用 `Cache-Control: no-store`，主窗口 URL 追加产品版本与构建标识。安装后若仍显示旧内容，应先核对“关于”中的构建标识和安装包 SHA-256，而不是直接判断为 WebView2 缓存。

安装完成前的初始化步骤会读取最终落盘的 `Resources/version.json`，并要求版本和构建标识分别等于安装器本次构建值。旧资源残留、安装未覆盖或启动到另一份安装时，不会再被标记为安装成功。
