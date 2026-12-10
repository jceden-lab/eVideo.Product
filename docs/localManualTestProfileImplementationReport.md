# eVideo 本地验收用户资料实施报告

日期：2026-12-09（上海）

状态：`LOCAL_MANUAL_TEST_PROFILE_IMPLEMENTED`

范围：Windows x64 Desktop Local 内测显示资料。本实现不新增登录、用户管理、组织管理、Session、认证或权限能力，也不改动模型配置中心的数据和业务逻辑。

## 1. 实施结果

现有桌面侧栏用户卡片原先直接写死“林知夏 / 模拟用户”。本实现复用该卡片，通过桌面主进程在启动时读取独立 JSON，只把经过校验的展示资料注入本机页面。

- 加载入口：[manualTestProfile.ts](../toonflow/apps/desktop/src/manualTestProfile.ts)
- 桌面注入：[index.ts](../toonflow/apps/desktop/src/index.ts)
- 前端状态：[multiTenant.ts](../toonflow/apps/web/src/stores/multiTenant.ts)
- 用户卡片：[workbenchUserCard.vue](../toonflow/apps/web/src/components/studio/workbenchUserCard.vue)
- 示例模板：[manual-test-profile.example.json](../toonflow/docs/manual-test-profile.example.json)

资料只参与显示。内部身份来源固定为 `LOCAL_TEST_PROFILE`，不会写入 `currentUser`，不会形成登录成功状态，也不会参与角色、租户或权限判断。

## 2. 文件位置

Windows 当前用户实际路径：

```text
%LOCALAPPDATA%\eVideo\data\manual-test-profile.json
%LOCALAPPDATA%\eVideo\data\avatars\
```

本开发机实际路径：

```text
C:\Users\love_\AppData\Local\eVideo\data\manual-test-profile.json
```

该目录独立于可更新的安装程序目录 `C:\Users\love_\AppData\Local\local.evideo.desktop\stable`。安装器升级只替换应用目录及安装目录内的数据，不删除 `%LOCALAPPDATA%\eVideo\data`；静态核对结果为 `PASS`。

真实本地配置位于用户目录，不进入 Git。仓库内仅保留示例模板；产品目录增加了本地配置文件忽略规则，运行数据目录本身也已整体忽略，避免误提交。

若桌面进程显式设置 `TOONFLOW_DATA_DIR` 用于隔离运行，本地验收资料从该目录读取；默认安装场景仍使用上述 `%LOCALAPPDATA%\eVideo\data`。

## 3. 配置字段

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `enabled` | boolean | 是 | 仅 `true` 时启用本地展示资料。缺失或 `false` 时使用默认资料。 |
| `profile.displayName` | string | 是 | 显示名称，去除首尾空白后长度须为 1–64 个字符。 |
| `profile.email` | string | 是 | 显示邮箱，最长 254 个字符，须通过基础邮箱格式校验。 |
| `profile.avatar.type` | `"initial"` 或 `"image"` | 否 | `initial` 显示首字；`image` 显示本地图片。缺失或无效时回退到名称首字。 |
| `profile.avatar.value` | string | 否 | `initial` 时为 1–8 个字符；`image` 时为 `avatars/` 下的相对路径。 |
| `profile.organizationName` | string | 否 | 组织名称，最长 100 个字符。 |
| `profile.jobTitle` | string | 否 | 职位，最长 100 个字符。 |
| `presentation.showIdentityMode` | boolean | 否 | 默认 `true`；设为 `false` 时隐藏“模拟 / 模拟用户”标签。 |

本地图片只允许 `.png`、`.jpg`、`.jpeg`、`.webp`，单文件不得超过 512 KiB。示例：

```json
{
  "enabled": true,
  "profile": {
    "displayName": "林知夏",
    "email": "lin.zhixia@evideo.local",
    "avatar": {
      "type": "image",
      "value": "avatars/lin.png"
    },
    "organizationName": "eVideo 测试团队",
    "jobTitle": "产品体验人员"
  },
  "presentation": {
    "showIdentityMode": false
  }
}
```

头像文件应放在：

```text
%LOCALAPPDATA%\eVideo\data\avatars\lin.png
```

## 4. 修改与启停

修改名称、邮箱、组织或职位：

1. 打开 `%LOCALAPPDATA%\eVideo\data\manual-test-profile.json`。
2. 修改 `profile.displayName`、`profile.email`、`profile.organizationName` 或 `profile.jobTitle`。
3. 完全退出 eVideo，再重新启动。

修改为本地图片头像：

1. 将图片放入 `%LOCALAPPDATA%\eVideo\data\avatars\`。
2. 将 `avatar.type` 改为 `image`。
3. 将 `avatar.value` 改为 `avatars/图片文件名`。
4. 完全退出并重新启动。

启用或禁用：

- 启用：设置 `"enabled": true`。
- 禁用：设置 `"enabled": false`，或移除本地配置文件。
- 隐藏或显示身份模式标签：设置 `presentation.showIdentityMode`。

配置在桌面进程启动时读取一次，因此修改后必须完全退出并重启应用。仅刷新页面不能保证重新读取。

## 5. 异常与回退

| 情况 | 行为 |
| --- | --- |
| 配置文件不存在 | 使用原默认资料，不影响启动。 |
| `enabled` 为 `false` | 使用默认资料。 |
| JSON 格式错误 | 记录不含内容的警告，使用默认资料。 |
| 缺少 `profile`、名称为空、邮箱格式错误 | 记录原因，使用默认资料。 |
| 头像文件不存在、超限、扩展名不支持或校验失败 | 保留名称和邮箱，头像回退为名称首字。 |
| 出现密码、Token、Session、凭据、角色或权限字段 | 拒绝整份配置并记录警告，不读取这些值。 |
| 用户修改配置后重启 | 新进程重新读取并应用新值。 |

日志只记录配置文件路径、失败原因和身份来源，不记录配置中的完整内容或任何疑似凭据。

## 6. 安全边界

- 本地验收资料不进入 Session、`currentUser`、角色或权限链路。
- 页面内部保留 `LOCAL_TEST_PROFILE` 来源标识；即使隐藏“模拟”标签，也不改变底层身份来源。
- 不创建 `AUTHENTICATED_USER`，不伪造登录成功、组织成员或租户授权状态。
- 仅接受本地 `data:` 图片。远程 URL、绝对路径、`..` 穿越、符号链接和非普通文件均不会被加载。
- 配置文件上限 64 KiB，头像上限 512 KiB；所有展示字符串均限制长度并拒绝控制字符。
- 加载器不包含网络请求；仅在 Windows 内测本机窗口、非远端连接和非主机模式下注入。
- 当前 `%LOCALAPPDATA%\eVideo\data` ACL 为本用户完全控制，SYSTEM 与 Administrators 完全控制；未向其他普通用户授予显式权限。

## 7. 自动化与手工验证

验证环境：Windows 开发机。桌面检查工具使用安装包内置 Bun `1.4.4`，其 SHA-256 与 `apps/desktop/runtimeInfo.json` 中 Windows x64 固定值一致。

| 检查 | 结果 |
| --- | --- |
| `apps/desktop` 类型检查 | `PASS` |
| `apps/web` 类型检查 | `PASS` |
| `apps/web` 生产构建 | `PASS` |
| 加载器临时目录用例 | `MANUAL_PROFILE_LOADER_CASES=PASS` |
| 浏览器渲染：自定义名称、邮箱、图片头像、组织和职位 | `PASS`；图片实际解码为 64×64，隐藏身份标签 |
| 浏览器渲染：缺少本地资料 | `PASS`；恢复默认“林知夏 / 模拟用户” |
| 浏览器渲染：首字头像且显示身份模式 | `PASS` |
| 页面资源来源 | 仅 `http://127.0.0.1:4173`，未观察到外部来源 |
| 安装升级保留静态核对 | `PASS`；配置路径不在安装目录内，安装脚本未引用该路径 |
| 现有模型配置中心 | Web 类型检查和生产构建均通过；本任务未修改模型目录、凭据或模型配置 API |

加载器用例覆盖：配置不存在、正常首字资料、非法 JSON、名称空值、邮箱错误、凭据/权限字段、禁用、头像缺失、图片头像、路径穿越、修改后重新读取。

浏览器验证使用 Vite 本地页面、合成资料和本地 API 响应，不访问真实账号、真实模型或外部网络。实际安装包的干净机安装与升级流程尚未执行；本报告不把静态路径核对或构建结果替代干净机安装证据。

## 8. 未实施范围

- 未建设正式登录、用户数据库、组织管理或权限系统。
- 未修改现有 Session、安全认证、权限和模型配置中心业务。
- 未加入远程头像、网络资料同步、共享或云端用户信息。
- 未执行真实计费、生成、发布、推送或商业分发。
