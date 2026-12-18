import { dirname, join, relative, resolve, sep } from "node:path";
import { lstat, readFile } from "@toonflow/file";
import { editRenderStagingDirectory, maxProjectBytes, parseProjectText, projectError, projectFileName } from "./schema";

const protectionCache = new Map<string, { signature: string; originalPaths: Set<string> }>();

function normalizedKey(directory: string) {
  const value = resolve(directory);
  return process.platform === "win32" ? value.toLowerCase() : value;
}

export function invalidateProtectionCache(directory: string) {
  protectionCache.delete(normalizedKey(directory));
}

async function readOriginalPaths(root: string) {
  const file = join(root, projectFileName);
  const info = await lstat(file).catch((cause: NodeJS.ErrnoException) => {
    if (cause.code === "ENOENT") return null;
    throw cause;
  });
  if (!info || !info.isFile() || info.isSymbolicLink()) return null;
  const key = normalizedKey(root);
  const signature = `${info.size}:${info.mtimeMs}:${info.ctimeMs}`;
  const cached = protectionCache.get(key);
  if (cached?.signature === signature) return cached.originalPaths;
  try {
    if (info.size > maxProjectBytes) return null;
    const text = new TextDecoder("utf-8", { fatal: true }).decode(await readFile(file));
    const project = parseProjectText(text);
    const originalPaths = new Set(project.assets.filter(asset => asset.origin === "original").map(asset => asset.path.toLowerCase()));
    protectionCache.set(key, { signature, originalPaths });
    return originalPaths;
  } catch {
    protectionCache.delete(key);
    return null;
  }
}

export async function assertProjectPathMutable(root: string, absolutePath: string) {
  const target = relative(resolve(root), resolve(absolutePath)).split(sep).join("/").toLowerCase();
  if (target === projectFileName) {
    throw projectError("project.json 只能通过统一创作工程接口修改", 409, "PROJECT_FILE_PROTECTED");
  }
  if (target === editRenderStagingDirectory || target.startsWith(`${editRenderStagingDirectory}/`)) {
    throw projectError("内部渲染暂存目录只能由剪辑渲染任务管理", 409, "PROJECT_RENDER_STAGING_PROTECTED");
  }
  const originalPaths = await readOriginalPaths(root);
  if (!originalPaths?.size) return;
  for (const assetPath of originalPaths) {
    if (assetPath === target || assetPath.startsWith(`${target}/`)) {
      throw projectError("原始素材不可被覆盖、移动或删除；请保留原文件并登记新的衍生素材", 409, "PROJECT_ORIGINAL_ASSET_PROTECTED");
    }
  }
}

async function findProjectRoot(absolutePath: string) {
  let current = dirname(resolve(absolutePath));
  while (true) {
    const info = await lstat(join(current, projectFileName)).catch((cause: NodeJS.ErrnoException) => {
      if (cause.code === "ENOENT") return null;
      throw cause;
    });
    if (info) return current;
    const parent = dirname(current);
    if (parent === current) return null;
    current = parent;
  }
}

// 写入等通用操作可能来自 HTTP、Agent 工具或内部任务；沿祖先目录找到工程根后统一校验。
export async function assertPathMutable(absolutePath: string) {
  const root = await findProjectRoot(absolutePath);
  if (root) await assertProjectPathMutable(root, absolutePath);
}
