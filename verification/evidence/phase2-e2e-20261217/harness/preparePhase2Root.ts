// Verification-only fixture preparation for EVIDEO-V2-PHASE2-E2E-ACCEPTANCE.
// Generates synthetic fixtures, copies the validated FFmpeg 6.1.1 binaries into the isolated
// data directory, and writes mock adapter configuration. Never touches formal user data.
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

function arg(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  if (index < 0 || !process.argv[index + 1]) throw new Error(`缺少参数 --${name}`);
  return process.argv[index + 1]!;
}

const root = resolve(arg("root"));
const sourceFfmpegDirectory = resolve(arg("ffmpeg-source"));
const outDir = resolve(arg("out"));
const dataDirectory = join(root, "data");
const ffmpegDir = join(dataDirectory, "ffmpeg", "win32-x64");
const mockDir = join(root, "mock-media");
if (!existsSync(dataDirectory)) throw new Error(`隔离数据目录不存在：${dataDirectory}`);
await mkdir(ffmpegDir, { recursive: true });
await mkdir(mockDir, { recursive: true });

for (const name of ["ffmpeg.exe", "ffprobe.exe"]) {
  const source = join(sourceFfmpegDirectory, name);
  const target = join(ffmpegDir, name);
  if (!existsSync(source)) throw new Error(`未找到固定 FFmpeg 二进制：${source}`);
  if (!existsSync(target)) await copyFile(source, target);
}

const ffmpegExe = join(ffmpegDir, "ffmpeg.exe");
const settingsPath = join(dataDirectory, "settings.json");
const settings = JSON.parse(await readFile(settingsPath, "utf8")) as Record<string, any>;
settings.settings ??= {};
settings.settings.ffmpeg = { mode: "download" };
await writeFile(settingsPath, `${JSON.stringify(settings, null, 2)}\n`, "utf8");
await writeFile(join(mockDir, "config.json"), `${JSON.stringify({ imageDelayMs: 450, videoDelayMs: 650 })}\n`, "utf8");

async function runFfmpeg(args: string[]) {
  const proc = Bun.spawn([ffmpegExe, "-v", "error", "-y", ...args], { stdout: "ignore", stderr: "pipe", windowsHide: true });
  const code = await proc.exited;
  if (code !== 0) throw new Error(`合成素材生成失败：${await new Response(proc.stderr).text()}`);
}

const font = "C\\:/Windows/Fonts/arial.ttf";
const colors = ["0x2E86AB", "0xE07A5F", "0x3D9970"];
const titles = ["SHOT 01 - TOWN", "SHOT 02 - WORKSHOP", "SHOT 03 - STARLIGHT"];
const freqs = [440, 554, 659];
for (let index = 0; index < 3; index++) {
  const nn = String(index + 1).padStart(2, "0");
  const imageFilter = `drawtext=fontfile=${font}:text='${titles[index]}':fontcolor=white:fontsize=72:x=(w-text_w)/2:y=(h-text_h)/2,drawbox=x=40:y=40:w=180:h=100:color=white@0.55:t=8`;
  await runFfmpeg([
    "-f", "lavfi", "-i", `color=c=${colors[index]}:s=1280x720:d=1`,
    "-frames:v", "1", "-vf", imageFilter, join(mockDir, `image-${nn}.png`),
  ]);
  const videoFilter = `${imageFilter},drawbox=x='40+t*120':y=620:w=160:h=60:color=yellow@0.8:t=fill`;
  await runFfmpeg([
    "-f", "lavfi", "-i", `color=c=${colors[index]}:s=1280x720:r=30:d=3`,
    "-f", "lavfi", "-i", `sine=frequency=${freqs[index]}:sample_rate=48000:duration=3`,
    "-vf", videoFilter,
    "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
    "-c:a", "aac", "-b:a", "128k", "-shortest",
    join(mockDir, `video-${nn}.mp4`),
  ]);
}

async function digest(path: string) {
  return createHash("sha256").update(await readFile(path)).digest("hex");
}

const fixtures = [];
for (let index = 1; index <= 3; index++) {
  const nn = String(index).padStart(2, "0");
  for (const mediaType of ["image", "video"]) {
    const path = join(mockDir, `${mediaType}-${nn}.${mediaType === "image" ? "png" : "mp4"}`);
    fixtures.push({ mediaType, shot: index, file: `${mediaType}-${nn}.${mediaType === "image" ? "png" : "mp4"}`, bytes: (await readFile(path)).length, sha256: await digest(path) });
  }
}

const summary = {
  root,
  dataDirectory,
  ffmpegDir,
  mockDir,
  ffmpegSha256: await digest(ffmpegExe),
  ffprobeSha256: await digest(join(ffmpegDir, "ffprobe.exe")),
  fixtures,
};
await writeFile(join(outDir, "fixture-prep-summary.json"), `${JSON.stringify(summary, null, 2)}\n`, "utf8");
console.log(JSON.stringify(summary, null, 2));
