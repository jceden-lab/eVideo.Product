import { getStatus, prepareWorkspaceFfmpeg } from "@/utils/ffmpeg";
import { projectError } from "@/utils/project/schema";

const requiredEncoders = ["libx264", "aac"];
const requiredFilters = ["fps", "scale", "pad", "setsar", "format", "atrim", "asetpts", "aresample", "aformat", "anullsrc", "concat"];
const verifiedCapabilities = new Map<string, Promise<void>>();

function listedNames(output: string) {
  const names = new Set<string>();
  for (const line of output.split(/\r?\n/)) {
    const match = line.match(/^\s*\S+\s+([a-zA-Z0-9_]+)(?:\s|$)/);
    if (match?.[1]) names.add(match[1]);
  }
  return names;
}

async function spawnCapabilityList(binary: string, flag: "-encoders" | "-filters", signal?: AbortSignal) {
  const child = Bun.spawn([binary, "-hide_banner", flag], {
    stdin: "ignore", stdout: "pipe", stderr: "ignore", windowsHide: true, timeout: 15000,
    ...(signal ? { signal } : {}),
  });
  const output = await new Response(child.stdout).text();
  const code = await child.exited;
  if (code !== 0) throw projectError(`FFmpeg 能力探测失败（${flag}）`, 424, "EDIT_FFMPEG_CAPABILITY_MISSING");
  return listedNames(output);
}

async function verifyFfmpegCapabilities(ffmpegPath: string, cacheKey: string, signal?: AbortSignal) {
  let pending = verifiedCapabilities.get(cacheKey);
  if (!pending) {
    pending = (async () => {
      const [encoders, filters] = await Promise.all([
        spawnCapabilityList(ffmpegPath, "-encoders", signal),
        spawnCapabilityList(ffmpegPath, "-filters", signal),
      ]);
      const missingEncoders = requiredEncoders.filter(name => !encoders.has(name));
      const missingFilters = requiredFilters.filter(name => !filters.has(name));
      if (missingEncoders.length || missingFilters.length) {
        throw projectError(
          `当前 FFmpeg 缺少剪辑必需能力：${[...missingEncoders, ...missingFilters].join("、")}`,
          424,
          "EDIT_FFMPEG_CAPABILITY_MISSING",
        );
      }
    })();
    verifiedCapabilities.set(cacheKey, pending);
    pending.catch(() => verifiedCapabilities.delete(cacheKey));
  }
  await pending;
}

/**
 * 剪辑渲染的 FFmpeg 来源策略：
 * - 正式运行只接受应用数据目录内经固定校验下载的 6.1.1（origin=download 且版本匹配）；
 * - 不静默回退到系统 FFmpeg；开发/验收环境必须显式设置 EVIDEO_EDITING_DEV_SYSTEM_FFMPEG=1；
 * - 无论来源，执行前都探测 libx264/aac 编码器与固定滤镜能力。
 */
export async function prepareEditingFfmpeg(directory: string, signal?: AbortSignal) {
  const status = await getStatus();
  const { ffmpeg, ffprobe } = status.tools;
  if (!ffmpeg.path || !ffprobe.path || ffmpeg.error || ffprobe.error) {
    // 复用现有 FFmpeg 准备流程以触发前端所需提示，并抛出 FFMPEG_REQUIRED。
    return prepareWorkspaceFfmpeg(signal);
  }
  const fixedSource = ffmpeg.origin === "download" && ffprobe.origin === "download";
  if (fixedSource) {
    if (status.version && (!ffmpeg.version?.includes(status.version) || !ffprobe.version?.includes(status.version))) {
      throw projectError(
        `数据目录内的 FFmpeg/FFprobe 版本与固定清单 ${status.version} 不一致，禁止渲染`,
        424,
        "EDIT_FFMPEG_VERSION_UNSUPPORTED",
      );
    }
  } else if (process.env.EVIDEO_EDITING_DEV_SYSTEM_FFMPEG !== "1") {
    throw projectError(
      "正式运行只允许使用应用数据目录内经过固定校验的 FFmpeg/FFprobe；开发环境显式设置 EVIDEO_EDITING_DEV_SYSTEM_FFMPEG=1 才能使用系统工具",
      424,
      "EDIT_FFMPEG_SOURCE_UNTRUSTED",
    );
  }
  const cacheKey = `${status.platform}-${status.arch}-${ffmpeg.path}|${ffmpeg.version}|${ffprobe.path}|${ffprobe.version}`;
  await verifyFfmpegCapabilities(ffmpeg.path, cacheKey, signal);
  signal?.throwIfAborted();
  return { ffmpeg: ffmpeg.path, ffprobe: ffprobe.path };
}
