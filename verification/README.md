# eVideo 独立验证

此目录只由负责人显式调用，不被产品源码、构建或安装包引用。验证默认使用隔离的临时数据目录、回环服务和合成输入，不连接真实用户项目、模型配置或凭据。

## 环境检查

使用已核验的官方 `bun@1.4.4` 运行；doctor 会校验运行时版本与 `toonflow/package.json` 的 `packageManager` 一致，并报告当前桌面构建摘要（不通过时退出码为 1）。

```powershell
bun verification/evideoVerify.ts doctor --data-dir "$env:TEMP\evideo-verify-check"
```

如需保护核对，可加 `--formal-data "C:\Users\<user>\AppData\Local\eVideo\data"` 只读记录正式 Model Catalog SQLite/WAL 的摘要；不会读取内容。

## 计划、产物与证据只读检查

```powershell
bun verification/evideoVerify.ts inspect-plan --data-dir "<隔离数据目录>" --workspace "<项目目录>" --plan-id <计划ID> --tasks
bun verification/evideoVerify.ts inspect-files --workspace "<项目目录>" --path "assets/generated/image.png"
bun verification/evideoVerify.ts seal --dir "verification/evidence/<本轮证据>"
bun verification/evideoVerify.ts verify-manifest --dir "verification/evidence/<本轮证据>"
```

- `inspect-plan` 核对步骤产物、`adoptions`（含旧 `adoptedPath`）存在性与 SHA-256；加 `--tasks` 还核对媒体任务状态、请求提示词、产物引用与 checkpoint 文件哈希。`hasProviderTaskId` 仅作诊断字段，不因已知 `WP05-REAL-01` 判失败。
- `seal` 为显式证据目录生成排序的 `evidence-manifest.json`（相对路径、字节数、SHA-256）；`verify-manifest` 只读检测缺失、篡改或多余文件。只允许 `verification/evidence/` 下的目录或系统 TEMP 内 `evideo-verify-*` 临时目录。
- 清理只接受系统临时目录内、名称以 `evideo-verify-` 开头的非符号链接目录。实际 UI 验收必须操作真实应用，并另行保存脱敏截图、动作和未验项；工具不把静态检查或编译结果当作 UI 验收。

## 可复用桌面隔离沙箱

在新建的验收根目录（不要位于正式 AppData 或仓库内）解包当前构建、创建隔离环境、可选注入回环合成 Chat 模型并写入设置/资料模板：

```powershell
bun verification/evideoVerify.ts prepare-desktop `
  --root "C:\Users\<user>\eVideoAcceptance\<新目录>" `
  --archive "toonflow\build\desktop\app\stable-win-x64\eVideo-Setup.tar.zst" `
  --project-name "smoke-project" --synthetic-chat-port 18448
bun verification/evideoVerify.ts start-desktop --root "C:\Users\<user>\eVideoAcceptance\<新目录>"
bun verification/evideoVerify.ts stop-desktop --root "C:\Users\<user>\eVideoAcceptance\<新目录>"
```

`prepare-desktop` 拒绝覆盖已有目录；`start-desktop` 从 `logs/launch-env.json` 应用隔离的 `TOONFLOW_DATA_DIR`/`APPDATA`/`LOCALAPPDATA`/`TEMP`/WebView2 目录；`stop-desktop` 只终止可执行文件位于该根目录下的进程。Computer Use 截图可直接保存到证据目录，随后用 `seal` 封存并在报告中记录动作、未验项与脱敏检查。

## 测试

Node 策略测试（Node 24）：

```powershell
node --test verification/creativePolicy.test.ts verification/localGatewayPolicy.test.ts
```

Bun 1.4.4 测试（需使用官方 `bun@1.4.4`）：

```powershell
bun test --tsconfig toonflow/apps/server/tsconfig.json verification/creativeRuns.test.ts verification/klingVideo45.test.ts verification/verificationTools.test.ts
```

`verification/syntheticAgentServer.ts` 是回环合成 Chat 夹具（`EV_SYNTHETIC_PORT`、`EV_SYNTHETIC_LOG`），用于真实桌面验收。
