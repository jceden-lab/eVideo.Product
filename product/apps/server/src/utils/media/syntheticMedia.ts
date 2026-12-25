import { crc32, deflateSync } from "node:zlib";
import type { IsolatedMediaAdapter } from "@/utils/isolatedMediaCatalog";

const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
// ACT: 没有可用本机 FFmpeg 时的占位 MP4（仅 ftyp 容器头，不含可解码帧）；有 FFmpeg 时生成可解码的本地纯色短片。
const placeholderMp4 = Buffer.from("00000018667479706d703432000000006d70343269736f6d", "hex");

async function localSyntheticVideo(durationSeconds?: number) {
  // ACT: FFmpeg 状态依赖 Server conf；仅在生成视频时加载，避免桌面入口在确定数据目录前初始化 conf。
  const tools = await import("@/utils/ffmpeg")
    .then(({ getStatus }) => getStatus())
    .catch(() => undefined);
  const executable = tools?.tools.ffmpeg.path;
  if (!executable || tools?.tools.ffmpeg.error) return undefined;
  const seconds = Math.min(8, Math.max(1, Math.round(durationSeconds ?? 4)));
  try {
    const child = Bun.spawn([
      executable, "-hide_banner", "-loglevel", "error", "-nostdin",
      "-f", "lavfi", "-i", `color=c=0x27527b:s=320x180:r=24:d=${seconds}`,
      "-c:v", "mpeg4", "-q:v", "6", "-pix_fmt", "yuv420p",
      "-movflags", "frag_keyframe+empty_moov+default_base_moof", "-f", "mp4", "pipe:1",
    ], { stdin: "ignore", stdout: "pipe", stderr: "ignore", windowsHide: true, timeout: 15000 });
    const [output, exitCode] = await Promise.all([new Response(child.stdout).arrayBuffer(), child.exited]);
    return exitCode === 0 && output.byteLength > 0 ? Buffer.from(output) : undefined;
  } catch {
    return undefined;
  }
}

function pngChunk(type: string, data: Buffer) {
  const header = Buffer.alloc(8);
  header.writeUInt32BE(data.length, 0);
  header.write(type, 4, 4, "ascii");
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([header.subarray(4), data])) >>> 0, 0);
  return Buffer.concat([header, data, checksum]);
}

function imageSize(ratio?: string) {
  const match = /^([1-9]\d{0,2}):([1-9]\d{0,2})$/.exec(ratio ?? "");
  if (!match) return { width: 256, height: 256 };
  const width = Number(match[1]);
  const height = Number(match[2]);
  const scale = 256 / Math.max(width, height);
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export function syntheticPng(ratio?: string) {
  const { width, height } = imageSize(ratio);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  const stride = 1 + width * 3;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const row = y * stride;
    for (let x = 0; x < width; x++) {
      const offset = row + 1 + x * 3;
      raw[offset] = 39 + Math.floor((x * 32) / width);
      raw[offset + 1] = 68 + Math.floor((y * 32) / height);
      raw[offset + 2] = 104;
    }
  }
  return Buffer.concat([
    pngSignature,
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

export function createSyntheticMediaAdapter(mediaType: "image" | "video"): IsolatedMediaAdapter {
  if (mediaType === "image") {
    return {
      generateImage: async (request: ImageRequest) => {
        const count = typeof request.n === "number" && Number.isSafeInteger(request.n)
          ? Math.min(9, Math.max(1, request.n)) : 1;
        const data = syntheticPng(request.ratio).toString("base64");
        return Array.from({ length: count }, () => ({
          type: "base64" as const,
          mediaType: "image" as const,
          data,
          mimeType: "image/png",
        }));
      },
    };
  }
  return {
    generateVideo: async (request: VideoRequest) => [{
      type: "base64" as const,
      mediaType: "video" as const,
      data: (await localSyntheticVideo(request.duration) ?? placeholderMp4).toString("base64"),
      mimeType: "video/mp4",
    }],
  };
}
