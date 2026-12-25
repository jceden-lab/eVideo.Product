/**
 * U3-04 受保护操作边界（Desktop 本机入口分类）。
 *
 * 规则：
 *   - GET / HEAD / OPTIONS 视为只读浏览，受限状态允许；
 *   - 其余方法默认受保护（fail-closed）；
 *   - 仅显式列出的“非创作类本机操作”保持可用（桌面原生握手、剪贴板、通知、设置、目录选择等）。
 *
 * 受保护类别（受限状态下拒绝）：修改本地项目与工作区文件、素材写入、媒体生成与任务取消、
 * FFmpeg 执行、剪辑计划与渲染、Creative Plan 写入、Agent 会话与队列操作、工具/节点/扩展配置写入。
 * U4 将在此基础上覆盖 Local Server 全入口（含 GET 副作用入口、后台任务恢复、Agent Tool 与插件入口）。
 */

export type LicenseOperationClass = "read" | "protected";

/** 受限状态下仍允许的非 GET 本机操作：不写入用户创作数据，也不触发创作/生成/渲染/Agent。 */
export const licenseUnprotectedMutations: readonly string[] = [
  "POST /api/desktop/ready",
  "POST /api/desktop/devtools",
  "POST /api/desktop/clipboard/read",
  "POST /api/desktop/clipboard/write",
  "POST /api/desktop/notification",
  "POST /api/desktop/openurl",
  "POST /api/desktop/savefile",
  "POST /api/desktop/selectdirectory",
  "POST /api/desktop/selectsavefile",
  "POST /api/connection/disconnect",
  "PUT /api/settings/save",
  "PUT /api/settings/personalization/save",
  "POST /api/workspaces/selectdirectory",
  "POST /api/workspaces/files/reveal",
  "POST /api/ai/media/tasks/status",
  "POST /api/media/preview",
];

const unprotected = new Set(licenseUnprotectedMutations.map(entry => entry.toLowerCase()));

function normalizePath(value: string): string | undefined {
  let path = value.split(/[?#]/u, 1)[0] ?? "";
  if (!path || path.length > 4096 || /[\u0000-\u001f\u007f]/u.test(path)) return undefined;
  for (let attempt = 0; attempt < 3; attempt++) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(path);
    } catch {
      return undefined;
    }
    if (decoded === path) break;
    path = decoded;
  }
  if (/%[\da-f]{2}/iu.test(path) || path.includes("\\") || path.includes(";") || path.includes("//")
    || /(?:^|\/)\.{1,2}(?:\/|$)/u.test(path)) return undefined;
  path = path.toLowerCase();
  if (path.length > 1) path = path.replace(/\/+$/u, "");
  return path;
}

export function licenseOperationClass(method: string, path: string): LicenseOperationClass {
  const normalizedMethod = method.toUpperCase();
  if (normalizedMethod === "GET" || normalizedMethod === "HEAD" || normalizedMethod === "OPTIONS") return "read";
  const normalizedPath = normalizePath(path);
  if (normalizedPath && unprotected.has(`${normalizedMethod} ${normalizedPath}`.toLowerCase())) return "read";
  return "protected";
}
