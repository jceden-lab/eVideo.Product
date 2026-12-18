// Verification-only isolated fixture preparation for EVIDEO-V2-C3 desktop acceptance.
// Creates synthetic media, registers them into an isolated project.json, and enables the
// fixed download-layout FFmpeg inside the isolated data directory. Never touches real data.
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { link, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

function arg(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  if (index < 0 || !process.argv[index + 1]) throw new Error(`缺少参数 --${name}`);
  return process.argv[index + 1]!;
}

const root = resolve(arg("root"));
const projectName = arg("project");
const repoRoot = resolve(import.meta.dir, "../../../..");
const dataDirectory = join(root, "data");
const workspace = join(root, "workspaces", projectName);
const originalLocalAppData = process.env.LOCALAPPDATA ?? "";
process.env.TOONFLOW_DATA_DIR = dataDirectory;
process.env.APPDATA = join(root, "appdata");
process.env.LOCALAPPDATA = join(root, "localappdata");

if (!existsSync(dataDirectory)) throw new Error("隔离数据目录不存在，请先执行 evideoVerify prepare-desktop");
if (!existsSync(workspace)) throw new Error("隔离工作区不存在");

const sourceFfmpegDirectory = process.env.EVIDEO_C3_FFMPEG_DIR
  ?? join(originalLocalAppData, "local.evideo.desktop", "stable", "data", "ffmpeg", "win32-x64");
const ffmpegDir = join(dataDirectory, "ffmpeg", "win32-x64");
await mkdir(ffmpegDir, { recursive: true });
for (const name of ["ffmpeg.exe", "ffprobe.exe"]) {
  const source = join(sourceFfmpegDirectory, name);
  const target = join(ffmpegDir, name);
  if (!existsSync(source)) throw new Error(`未找到固定 FFmpeg 二进制：${source}`);
  if (!existsSync(target)) {
    try { await link(source, target); } catch { await import("node:fs/promises").then(fs => fs.copyFile(source, target)); }
  }
}
const ffmpegExe = join(ffmpegDir, "ffmpeg.exe");

const settingsPath = join(dataDirectory, "settings.json");
const settings = JSON.parse(await readFile(settingsPath, "utf8")) as Record<string, any>;
settings.settings ??= {};
settings.settings.ffmpeg = { mode: "download" };
await writeFile(settingsPath, `${JSON.stringify(settings, null, 2)}\n`, "utf8");

async function runFfmpeg(args: string[]) {
  const proc = Bun.spawn([ffmpegExe, "-v", "error", "-y", ...args], { stdout: "ignore", stderr: "pipe", windowsHide: true });
  const code = await proc.exited;
  if (code !== 0) throw new Error(`合成媒体生成失败：${await new Response(proc.stderr).text()}`);
}

async function makeVideo(path: string, options: { width: number; height: number; fps: number; durationMs: number; audio: boolean; sar?: string }) {
  await mkdir(dirname(path), { recursive: true });
  const duration = (options.durationMs / 1000).toFixed(3);
  const args = ["-f", "lavfi", "-i", `testsrc=size=${options.width}x${options.height}:rate=${options.fps}:duration=${duration}`];
  if (options.audio) args.push("-f", "lavfi", "-i", `sine=frequency=440:sample_rate=48000:duration=${duration}`);
  if (options.sar) args.push("-vf", `setsar=${options.sar}`);
  args.push("-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-movflags", "+faststart");
  if (options.audio) args.push("-c:a", "aac", "-b:a", "128k", "-shortest");
  args.push(path);
  await runFfmpeg(args);
}

const mediaA = "素材 目录/片段 A.mp4";
const mediaB = "素材 目录/片段 B.mp4";
const mediaC = "素材 目录/长片段 C.mp4";
await makeVideo(join(workspace, mediaA), { width: 640, height: 360, fps: 30, durationMs: 4000, audio: true });
await makeVideo(join(workspace, mediaB), { width: 360, height: 640, fps: 25, durationMs: 3000, audio: false, sar: "2:1" });
await makeVideo(join(workspace, mediaC), { width: 1280, height: 720, fps: 30, durationMs: 30000, audio: true });

const projectModule = await import(pathToFileURL(join(repoRoot, "toonflow/apps/server/src/utils/project/index.ts")).href);
let state = await projectModule.initializeProject(workspace);

async function register(relativePath: string) {
  state = await projectModule.registerAsset(workspace, { baseRevision: state.revision, path: relativePath, origin: "original" });
  return state.assets.find((asset: any) => asset.path === relativePath)!;
}

const assetA = await register(mediaA);
const assetB = await register(mediaB);
const assetC = await register(mediaC);

const meta = {
  A: { id: assetA.id, path: mediaA, durationMs: 4000, width: 640, height: 360, hasAudio: true },
  B: { id: assetB.id, path: mediaB, durationMs: 3000, width: 360, height: 640, hasAudio: false },
  C: { id: assetC.id, path: mediaC, durationMs: 30000, width: 1280, height: 720, hasAudio: true },
};
await writeFile(join(root, "logs", "c3-assets.json"), `${JSON.stringify(meta, null, 2)}\n`, "utf8");
const summary = {
  root, workspace, dataDirectory, ffmpegDir,
  projectId: state.id, projectRevision: state.revision,
  assets: meta,
  mediaSha256: Object.fromEntries(await Promise.all(Object.entries({ A: mediaA, B: mediaB, C: mediaC }).map(async ([key, relative]) => {
    const bytes = await readFile(join(workspace, relative));
    return [key, createHash("sha256").update(bytes).digest("hex")];
  }))),
};
await writeFile(join(root, "logs", "c3-prep-summary.json"), `${JSON.stringify(summary, null, 2)}\n`, "utf8");
console.log(JSON.stringify(summary, null, 2));
