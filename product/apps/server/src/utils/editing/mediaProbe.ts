import { createHash } from "node:crypto";
import { createReadStream, lstat } from "@toonflow/file";
import { relative, resolve, sep } from "node:path";
import type { BrowserFfmpegRequest, FfmpegRemoteEvent } from "@toonflow/ffmpeg";
import { executeWorkspaceFfmpeg } from "@/utils/ffmpeg";
import { projectError, projectRelativePath, type EditInputSnapshot } from "@/utils/project/schema";
import { resolveWorkspacePath } from "@/utils/workspace/files";
import { prepareEditingFfmpeg } from "./ffmpegPolicy";

// 受控 FFprobe：只接受项目内普通文件，禁用网络与设备协议，不把用户参数传给探测命令。
const ffprobeOptions = ["-v", "error", "-protocol_whitelist", "file"];
const allowedContainers = new Set(["mov", "mp4", "m4a", "3gp", "3g2", "mj2", "matroska", "webm", "avi", "mpegts", "mpeg", "flv"]);
const allowedVideoCodecs = new Set(["h264", "hevc", "vp8", "vp9", "av1", "mpeg4", "mpeg2video", "mpeg1video", "mjpeg", "prores", "wmv3", "vc1", "flv1", "h263", "theora"]);

type RawStream = {
  codec_type?: string;
  codec_name?: string;
  width?: number;
  height?: number;
  avg_frame_rate?: string;
  r_frame_rate?: string;
  duration?: string;
  disposition?: { attached_pic?: number };
};
type RawFfprobe = {
  streams?: RawStream[];
  format?: { duration?: string; format_name?: string; size?: string };
};

export type ProbedVideo = {
  durationMs: number;
  width: number;
  height: number;
  fps: number;
  videoCodec: string;
  hasAudio: boolean;
  audioCodec?: string;
};

export type ProbedOutput = ProbedVideo & { formatName: string; size: number; sha256: string };

function parseRate(value: string | undefined) {
  if (!value) return 0;
  const [numerator, denominator] = value.split("/").map(Number);
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) return 0;
  const rate = numerator / denominator;
  return Number.isFinite(rate) && rate > 0 ? rate : 0;
}

function normalizeProbe(raw: RawFfprobe, label: string): ProbedVideo {
  const streams = raw.streams ?? [];
  const video = streams.find(stream => stream.codec_type === "video" && !stream.disposition?.attached_pic);
  if (!video) throw projectError(`${label}没有可用的视频流`, 422, "EDIT_MEDIA_NO_VIDEO");
  const videoCodec = video.codec_name ?? "";
  if (!allowedVideoCodecs.has(videoCodec)) {
    throw projectError(`${label}的视频编码 ${videoCodec || "未知"} 不在受支持白名单内`, 422, "EDIT_MEDIA_UNSUPPORTED");
  }
  const formatNames = (raw.format?.format_name ?? "").split(",").map(name => name.trim()).filter(Boolean);
  if (!formatNames.some(name => allowedContainers.has(name))) {
    throw projectError(`${label}的容器格式不在受支持白名单内`, 422, "EDIT_MEDIA_UNSUPPORTED");
  }
  const durationSeconds = Number(raw.format?.duration ?? video.duration);
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    throw projectError(`${label}缺少有效的媒体时长`, 422, "EDIT_MEDIA_DURATION_INVALID");
  }
  const width = video.width;
  const height = video.height;
  if (!width || !height || width <= 0 || height <= 0) {
    throw projectError(`${label}缺少有效的视频画幅`, 422, "EDIT_MEDIA_INVALID");
  }
  const fps = parseRate(video.avg_frame_rate) || parseRate(video.r_frame_rate);
  if (!fps) throw projectError(`${label}缺少有效的帧率信息`, 422, "EDIT_MEDIA_INVALID");
  const audio = streams.find(stream => stream.codec_type === "audio");
  const durationMs = Math.round(durationSeconds * 1000);
  if (durationMs <= 0) throw projectError(`${label}媒体时长过短`, 422, "EDIT_MEDIA_DURATION_INVALID");
  return { durationMs, width, height, fps, videoCodec, hasAudio: !!audio, ...(audio?.codec_name ? { audioCodec: audio.codec_name } : {}) };
}

export async function resolveProjectMediaFile(directory: string, assetPath: string) {
  const root = resolve(directory);
  const parsedPath = projectRelativePath.parse(assetPath);
  const resolved = await resolveWorkspacePath(root, parsedPath);
  const canonical = relative(root, resolved.path).split(sep).join("/");
  if (canonical !== parsedPath) {
    throw projectError("媒体路径必须是项目边界内的实际相对路径", 400, "EDIT_MEDIA_PATH_INVALID");
  }
  const info = await lstat(resolved.path).catch((cause: NodeJS.ErrnoException) => {
    if (cause.code === "ENOENT") return null;
    throw cause;
  });
  if (!info) throw projectError(`素材文件不存在：${assetPath}`, 404, "EDIT_MEDIA_NOT_FOUND");
  if (info.isSymbolicLink() || !info.isFile()) {
    throw projectError("素材必须是项目内的普通文件", 400, "EDIT_MEDIA_INVALID");
  }
  return { absolute: resolved.path, relative: canonical, size: info.size };
}

export async function hashFileStream(path: string, signal?: AbortSignal) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path, { signal })) hash.update(chunk as Uint8Array);
  return hash.digest("hex");
}

async function runFfprobe(directory: string, relativePath: string, signal?: AbortSignal): Promise<RawFfprobe> {
  await prepareEditingFfmpeg(directory, signal);
  const request: BrowserFfmpegRequest = {
    directory,
    requestId: crypto.randomUUID(),
    options: {},
    calls: [{ method: "input", args: [relativePath] }],
    operation: { method: "ffprobe", args: [{ index: 0, options: ffprobeOptions }] },
  };
  let result: RawFfprobe | undefined;
  let failure: { message?: string; code?: string } | undefined;
  const combined = signal ? AbortSignal.any([signal, AbortSignal.timeout(30000)]) : AbortSignal.timeout(30000);
  await executeWorkspaceFfmpeg(directory, request, (event: FfmpegRemoteEvent) => {
    if (event.event === "result") result = event.args[0] as RawFfprobe;
    else if (event.event === "error") failure = event.args[0] as { message?: string; code?: string };
  }, combined);
  if (failure) throw projectError(failure.message ?? "FFprobe 探测失败", 422, failure.code ?? "EDIT_MEDIA_PROBE_FAILED");
  if (!result) throw projectError("FFprobe 未返回媒体信息", 422, "EDIT_MEDIA_PROBE_FAILED");
  return result;
}

const probeCache = new Map<string, ProbedVideo>();

export async function probeProjectVideo(directory: string, assetId: string, assetPath: string, signal?: AbortSignal): Promise<EditInputSnapshot> {
  const file = await resolveProjectMediaFile(directory, assetPath);
  const sha256 = await hashFileStream(file.absolute, signal);
  const cacheKey = `${assetId}:${sha256}`;
  let probed = probeCache.get(cacheKey);
  if (!probed) {
    probed = normalizeProbe(await runFfprobe(directory, file.relative, signal), `素材 ${assetPath}`);
    if (probeCache.size > 512) probeCache.clear();
    probeCache.set(cacheKey, probed);
  }
  return {
    assetId,
    path: file.relative,
    size: file.size,
    sha256,
    durationMs: probed.durationMs,
    width: probed.width,
    height: probed.height,
    hasAudio: probed.hasAudio,
  };
}

export async function probeOutputFile(directory: string, relativePath: string, signal?: AbortSignal): Promise<ProbedOutput> {
  const file = await resolveProjectMediaFile(directory, relativePath);
  const sha256 = await hashFileStream(file.absolute, signal);
  const raw = await runFfprobe(directory, file.relative, signal);
  const probed = normalizeProbe(raw, `输出文件 ${relativePath}`);
  return { ...probed, formatName: raw.format?.format_name ?? "", size: file.size, sha256 };
}

export function clearProbeCache() {
  probeCache.clear();
}
