/**
 * EVIDEO-V2-PRODUCT-MATURITY-M5（D2 / WP2）：本机用户视频登记的前端规则。
 *
 * 这里只做“文件是否像视频”“放到项目里的哪个路径”“服务端错误怎么说成人话”三件事；
 * 真正的写入与登记仍然走现有安全接口：
 *   PUT  /api/workspaces/files/write（独占写入项目内相对路径，项目边界校验由服务端执行）
 *   POST /api/project/registerAsset（项目范围 + revision 并发校验 + 素材校验，服务端执行）
 * 本模块不依赖 Vue / axios / DOM，可在 verification 中直接验证。
 */

export const localVideoMaxBytes = 100 * 1024 * 1024;
export const localVideoAccept = "video/*,.mp4,.mov,.m4v,.webm,.mkv,.avi";
export const localVideoDirectory = "assets/videos";

const videoExtensions = [".mp4", ".mov", ".m4v", ".webm", ".mkv", ".avi"];
const videoMimePrefixes = ["video/"];
const invalidNameCharacters = /[<>:"|?*\u0000-\u001f]/;
const reservedNames = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i;

export type LocalVideoFileInfo = { name: string; type?: string; size: number };

export type LocalVideoCheck = { ok: true } | { ok: false; reason: "empty" | "too-large" | "not-video" | "invalid-name"; message: string };

export function videoExtension(name: string) {
  const match = /\.[a-z0-9]+$/i.exec(name.trim());
  return match ? match[0].toLowerCase() : "";
}

export function isVideoFileName(name: string) {
  return videoExtensions.includes(videoExtension(name));
}

/** 检查用户选中的本机视频是否可以进入登记流程；不通过时给出用户能看懂的原因。 */
export function checkLocalVideoFile(file: LocalVideoFileInfo): LocalVideoCheck {
  if (!file.size) return { ok: false, reason: "empty", message: "这个文件是空的，请换一个有内容的视频文件。" };
  if (file.size > localVideoMaxBytes) {
    return { ok: false, reason: "too-large", message: `视频文件不能超过 ${Math.round(localVideoMaxBytes / 1024 / 1024)} MB，请换一个更小的文件。` };
  }
  const looksVideo = videoMimePrefixes.some(prefix => (file.type ?? "").toLowerCase().startsWith(prefix)) || isVideoFileName(file.name);
  if (!looksVideo) return { ok: false, reason: "not-video", message: "这里只能登记视频文件（例如 mp4、mov、webm）。" };
  if (!safeFileName(file.name)) return { ok: false, reason: "invalid-name", message: "文件名包含不能使用的字符，请重命名后再登记。" };
  return { ok: true };
}

/** 只保留文件名本身，去掉路径、非法字符与结尾的点/空格；保留原扩展名。 */
export function safeFileName(name: string) {
  const base = name.split(/[\\/]/).pop() ?? "";
  const trimmed = base.trim().replace(/[. ]+$/, "");
  if (!trimmed || invalidNameCharacters.test(trimmed) || reservedNames.test(trimmed)) return "";
  return trimmed.slice(0, 120);
}

/**
 * 登记后的项目内相对路径：固定放进 assets/videos/，同名文件已存在时依次加 -2、-3。
 * 结果一定在项目边界内、使用 / 分隔、不触碰 project.json 与 .evideo-render。
 */
export function videoAssetTargetPath(name: string, takenPaths: readonly string[]) {
  const fileName = safeFileName(name);
  if (!fileName) return "";
  const taken = new Set(takenPaths.map(path => path.toLowerCase()));
  const dot = fileName.lastIndexOf(".");
  const stem = dot > 0 ? fileName.slice(0, dot) : fileName;
  const extension = dot > 0 ? fileName.slice(dot).toLowerCase() : ".mp4";
  for (let index = 1; index <= 999; index += 1) {
    const candidate = `${localVideoDirectory}/${index === 1 ? stem : `${stem}-${index}`}${extension}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
  return "";
}

export type ProjectFileEntry = { name: string; path: string; type: "file" | "directory" };

/** 项目里存在但尚未登记的候选视频（只读列表，不扫描 .agent 与内部渲染暂存目录）。 */
export function unregisteredProjectVideos(entries: readonly ProjectFileEntry[], registeredPaths: readonly string[]) {
  const registered = new Set(registeredPaths.map(path => path.toLowerCase()));
  const ignored = (path: string) => {
    const lower = path.toLowerCase();
    return lower.startsWith(".agent/") || lower.startsWith(".evideo-render/") || lower === ".agent" || lower === ".evideo-render";
  };
  return entries
    .filter(entry => entry.type === "file" && isVideoFileName(entry.name) && !ignored(entry.path) && !registered.has(entry.path.toLowerCase()))
    .map(entry => entry.path)
    .sort((left, right) => left.localeCompare(right, "zh-CN", { numeric: true }));
}

export function formatVideoSize(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * 独占写入撞到同名文件：服务端 writeAtomic 用“目标不存在才提交”的原子操作，
 * 已存在时返回 409 + code EEXIST，原有文件不会被覆盖。
 * 这种情况说明目标名字在计算之后被占用了（别的窗口同时登记，或磁盘上已有未登记的同名文件），
 * 调用方应换下一个不重复的名字重试。
 */
export function isExclusiveWriteConflict(cause: unknown) {
  const response = (cause as { response?: { status?: number; data?: { code?: unknown } } } | undefined)?.response;
  return response?.status === 409 && response.data?.code === "EEXIST";
}

/** 把登记接口的失败整理成用户能理解的说明；原始错误码仍由调用方保留在技术详情里。 */
export function registrationFailureMessage(cause: unknown, fallback: string) {
  const response = (cause as { response?: { status?: number; data?: { message?: unknown; code?: unknown } } } | undefined)?.response;
  const message = typeof response?.data?.message === "string" ? response.data.message.trim() : "";
  if (response?.status === 409 && message.includes("已登记")) return "这个视频已经登记为项目素材了，无需重复登记。";
  if (response?.status === 409 && (message.includes("revision") || message.includes("已更新"))) return "项目内容刚刚更新，请重新读取后再登记。";
  if (response?.status === 409 && message.includes("正在被另一个")) return "项目正在被另一个 eVideo 窗口修改，请稍后再试。";
  if (response?.status === 404) return message || "找不到要登记的视频文件，请确认文件仍在项目文件夹里。";
  if (response?.status === 400 || response?.status === 422) return message || "这个文件不能登记为项目素材。";
  if (message) return message;
  if (cause instanceof Error && cause.message.trim()) return cause.message.trim();
  return fallback;
}
