/**
 * U4 Local Server 独立授权保护：入口分类策略（纯函数，无 I/O）。
 *
 * 判定原则（默认拒绝 + 显式只读白名单）：
 *   - 只有显式列出的「只读入口」在受限状态下放行；
 *   - 其余一律视为受保护（含未列出的新路由、编码/穿越等可疑路径、/mcp、/a2a）；
 *   - 按实际副作用分类，不按 HTTP 方法：GET 也可能受保护（如项目导出、惰性对账入口），
 *     POST 也可能只读（如桌面原生握手、剪贴板读取）。
 *
 * 只读白名单只覆盖「读取本地项目/素材/历史任务与结果/本机配置/账号与授权状态」以及
 * 与 U3 一致的、不写入创作数据的本机桌面动作。任何写入、生成、媒体任务、FFmpeg、剪辑、
 * 渲染、导出、Creative Plan 执行、Agent 创作、任务恢复与重试都不在白名单内。
 */

export type ServerLicenseOperationClass = "read" | "protected";

/** 受限状态下仍允许的只读入口（`METHOD /api/path`，方法大写、路径小写、无尾斜线）。 */
export const serverLicenseReadOnlyRoutes: readonly string[] = [
  // 目录与模型（只读取本机目录快照，不发起远端请求）
  "GET /api/ai/models",
  "GET /api/ai/media/models",
  "GET /api/ai/media/balanceEvents",
  "GET /api/providers/builtin/list",
  "GET /api/providers/builtin/source",
  "GET /api/providers/media/list",
  "GET /api/providers/media/source",
  // 项目与素材只读
  "GET /api/project/get",
  "GET /api/assets/list",
  "GET /api/assets/read",
  "GET /api/workspaces/check",
  "GET /api/workspaces/list",
  "GET /api/workspaces/files/list",
  "GET /api/workspaces/files/read",
  // 会话、任务与结果只读（渲染状态与计划查询的内部惰性对账另行在内部边界授权）
  "GET /api/agent/get",
  "GET /api/agent/list",
  "GET /api/agent/mentionSource",
  "GET /api/agent/skills",
  "GET /api/creative/plans/get",
  "GET /api/creative/plans/list",
  "GET /api/editing/plans/get",
  "GET /api/editing/plans/list",
  "GET /api/editing/render/status",
  "GET /api/ffmpeg/events",
  "GET /api/ffmpeg/progress",
  "GET /api/ffmpeg/status",
  // 本机配置与插件只读
  "GET /api/settings/get",
  "GET /api/settings/personalization/get",
  "GET /api/settings/systemPrompt",
  "GET /api/ext/list",
  "GET /api/ext/read",
  "GET /api/nodes/files",
  "GET /api/nodes/get",
  "GET /api/tools/client",
  "GET /api/tools/get",
  "GET /api/tools/renderers",
  "GET /api/skills/list",
  "GET /api/skills/get",
  "GET /api/skills/read",
  "GET /api/agents/get",
  "GET /api/agents/read",
  "GET /api/agents/a2a/get",
  "GET /api/mcp/status",
  "GET /api/mcp/skill",
  "GET /api/mcp/servers/list",
  // 产品身份与账号/授权状态
  "GET /api/product/identity",
  "GET /api/multiTenant/user/session",
  "GET /api/multiTenant/status",
  "GET /api/multiTenant/state",
  // 非创作类本机桌面动作（与 U3 一致：不写入项目/素材，不触发生成、渲染或 Agent）
  "POST /api/desktop/ready",
  "POST /api/desktop/devtools",
  "POST /api/desktop/clipboard/read",
  "POST /api/desktop/clipboard/write",
  "POST /api/desktop/notification",
  "POST /api/desktop/openUrl",
  "POST /api/desktop/saveFile",
  "POST /api/desktop/selectDirectory",
  "POST /api/desktop/selectSaveFile",
  "POST /api/desktop/providerFile/read",
  "POST /api/desktop/providerFile/select",
  "PUT /api/settings/save",
  "PUT /api/settings/personalization/save",
  "POST /api/workspaces/selectDirectory",
  "POST /api/workspaces/files/reveal",
];

const readOnlySet = new Set(serverLicenseReadOnlyRoutes.map(entry => entry.toLowerCase()));

/** 与 Desktop 网关同一套路径归一化规则；任何歧义路径都返回 undefined（随后按受保护处理）。 */
export function normalizeServerLicensePath(value: string): string | undefined {
  let path = value.split(/[?#]/u, 1)[0] ?? "";
  if (!path || path.length > 4096 || /[\u0000-\u001f\u007f]/u.test(path)) return undefined;
  // 接口路径不需要百分号编码：出现任何编码都按歧义路径处理（受保护），
  // 避免分类结果与 Express 的实际路由解码方式出现偏差。
  if (/%[\da-f]{2}/iu.test(path)) return undefined;
  if (path.includes("\\") || path.includes(";") || path.includes("//")
    || /(?:^|\/)\.{1,2}(?:\/|$)/u.test(path)) return undefined;
  path = path.toLowerCase();
  if (path.length > 1) path = path.replace(/\/+$/u, "");
  return path;
}

/** `/mcp` 与 `/a2a` 是 Agent 工具与团队执行入口，任何方法都受保护。 */
function isProtectedProtocolPath(path: string): boolean {
  return path === "/mcp" || path.startsWith("/mcp/") || path === "/a2a" || path.startsWith("/a2a/");
}

export function serverLicenseOperationClass(method: string, requestPath: string): ServerLicenseOperationClass {
  const normalizedMethod = method.toUpperCase();
  // 预检请求没有副作用；浏览器预检通常已由 cors 中间件直接应答。
  if (normalizedMethod === "OPTIONS") return "read";
  const normalizedPath = normalizeServerLicensePath(requestPath);
  if (!normalizedPath) return "protected";
  if (isProtectedProtocolPath(normalizedPath)) return "protected";
  if (normalizedPath === "/api" || normalizedPath.startsWith("/api/")) {
    return readOnlySet.has(`${normalizedMethod} ${normalizedPath}`.toLowerCase()) ? "read" : "protected";
  }
  // 静态前端资源：只允许只读方法。
  return normalizedMethod === "GET" || normalizedMethod === "HEAD" ? "read" : "protected";
}
