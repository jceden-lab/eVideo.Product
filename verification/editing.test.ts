import { afterAll, test } from "bun:test";
import { authorizedLicenseAuthority, cleanupServerLicenseEnforcement } from "./serverLicenseTestKit.ts";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, readFile, readdir, rename, rm, stat, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const root = await mkdtemp(join(tmpdir(), "evideo-editing-test-"));
const dataDirectory = join(root, "data");
await mkdir(dataDirectory, { recursive: true });
process.env.TOONFLOW_DATA_DIR = dataDirectory;

function findFfmpegDirectory() {
  const candidates = [
    process.env.EVIDEO_TEST_FFMPEG_DIR,
    process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, "local.evideo.desktop", "stable", "data", "ffmpeg", "win32-x64") : undefined,
  ].filter((value): value is string => !!value);
  return candidates.find(candidate => existsSync(join(candidate, "ffmpeg.exe")) && existsSync(join(candidate, "ffprobe.exe")));
}

const ffmpegDirectory = findFfmpegDirectory();
if (!ffmpegDirectory) throw new Error("未找到可用的本机 FFmpeg/FFprobe（可通过 EVIDEO_TEST_FFMPEG_DIR 指定）");
const ffmpegExe = join(ffmpegDirectory, "ffmpeg.exe");
const ffprobeExe = join(ffmpegDirectory, "ffprobe.exe");
// 按正式数据目录布局放置固定版本工具（优先同卷硬链接，避免复制大文件），并显式选择 download 模式。
const dataFfmpegDirectory = join(dataDirectory, "ffmpeg", "win32-x64");
await mkdir(dataFfmpegDirectory, { recursive: true });
for (const name of ["ffmpeg.exe", "ffprobe.exe"]) {
  try {
    const { linkSync } = await import("node:fs");
    linkSync(join(ffmpegDirectory, name), join(dataFfmpegDirectory, name));
  } catch {
    await copyFile(join(ffmpegDirectory, name), join(dataFfmpegDirectory, name));
  }
}
await writeFile(join(dataDirectory, "settings.json"), JSON.stringify({ settings: { ffmpeg: { mode: "download" } } }, null, 2));

const project = await import("../toonflow/apps/server/src/utils/project/index.ts");
const projectSchema = await import("../toonflow/apps/server/src/utils/project/schema.ts");
const editingSchema = await import("../toonflow/apps/server/src/utils/editing/schema.ts");
const compiler = await import("../toonflow/apps/server/src/utils/editing/compiler.ts");
const service = await import("../toonflow/apps/server/src/utils/editing/service.ts");
const mediaProbe = await import("../toonflow/apps/server/src/utils/editing/mediaProbe.ts");
const renderJobs = await import("../toonflow/apps/server/src/utils/editing/renderJobs.ts");

afterAll(async () => {
  cleanupServerLicenseEnforcement();
  if (!resolve(root).startsWith(`${resolve(tmpdir())}\\`)) throw new Error("测试清理路径越界");
  await rm(root, { recursive: true, force: true });
});

let sequence = 0;
async function newProject(label: string) {
  const directory = join(root, "workspaces", `${label}-${++sequence}`);
  await mkdir(directory, { recursive: true });
  return { directory, project: await project.initializeProject(directory) };
}

function sha256(bytes: Uint8Array) {
  return createHash("sha256").update(bytes).digest("hex");
}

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

async function probeWithCli(path: string) {
  const proc = Bun.spawn([ffprobeExe, "-v", "error", "-print_format", "json", "-show_streams", "-show_format", path], { stdout: "pipe", stderr: "pipe", windowsHide: true });
  const text = await new Response(proc.stdout).text();
  const code = await proc.exited;
  if (code !== 0) throw new Error(`ffprobe 失败：${path}`);
  return JSON.parse(text);
}

async function registerVideo(directory: string, relativePath: string) {
  const state = await project.getProjectState(directory);
  assert.equal(state.initialized, true);
  const updated = await project.registerAsset(directory, {
    baseRevision: state.project!.revision,
    path: relativePath,
    origin: "original",
  });
  return updated.assets[updated.assets.length - 1]!;
}

async function waitForJob(directory: string, jobId: string, timeoutMs = 120000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const job = await renderJobs.getRenderJobState(directory, jobId);
    if (["succeeded", "failed", "cancelled", "interrupted"].includes(job.status)) return job;
    await Bun.sleep(100);
  }
  throw new Error(`等待渲染任务超时：${jobId}`);
}

function planFixture() {
  const jobId = "11111111-2222-4333-8444-555555555555";
  const clipA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const clipB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const clipC = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  const assetA = "10000000-0000-4000-8000-000000000001";
  const assetB = "10000000-0000-4000-8000-000000000002";
  const plan = projectSchema.editPlanSchema.parse({
    version: 1,
    id: "20000000-0000-4000-8000-000000000001",
    revision: 1,
    title: "黄金样例",
    status: "approved",
    output: { width: 1280, height: 720, fps: 30, format: "mp4", videoCodec: "libx264", audioCodec: "aac", fit: "contain" },
    clips: [
      { clipId: clipA, assetId: assetA, order: 1, sourceStartMs: 0, sourceEndMs: 1000, enabled: true },
      { clipId: clipB, assetId: assetB, order: 2, sourceStartMs: 250, sourceEndMs: 750, enabled: true },
      { clipId: clipC, assetId: assetA, order: 3, sourceStartMs: 0, sourceEndMs: 500, enabled: false },
    ],
    createdAt: 1,
    updatedAt: 1,
  });
  const inputs = [
    { assetId: assetA, path: "素材 目录/片段 A.mp4", size: 100, sha256: "a".repeat(64), durationMs: 2000, width: 640, height: 360, hasAudio: true },
    { assetId: assetB, path: "special #1 (测试).mp4", size: 200, sha256: "b".repeat(64), durationMs: 1500, width: 320, height: 640, hasAudio: false },
  ];
  return { plan, inputs, jobId };
}

test("固定编译器 golden：完整调用数组、滤镜模板与路径原样传递", () => {
  const { plan, inputs, jobId } = planFixture();
  const outputPath = compiler.renderStagingPath(jobId);
  const compiled = compiler.compileEditPlan({ plan, inputs, outputPath });
  const filter = [
    "[0:v]setpts=PTS-STARTPTS,fps=30,scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,format=yuv420p[v0]",
    "[0:a]asetpts=PTS-STARTPTS,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad,atrim=duration=1.000[a0]",
    "[1:v]setpts=PTS-STARTPTS,fps=30,scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,format=yuv420p[v1]",
    "anullsrc=r=48000:cl=stereo,atrim=duration=0.500,asetpts=PTS-STARTPTS[a1]",
    "[v0][a0][v1][a1]concat=n=2:v=1:a=1[vout][aout]",
  ].join(";");
  assert.deepEqual(compiled, {
    options: { timeout: 120 },
    plannedDurationMs: 1500,
    timeoutSeconds: 120,
    operation: { method: "run", args: [] },
    calls: [
      { method: "input", args: ["素材 目录/片段 A.mp4"] },
      { method: "inputOptions", args: [["-ss", "0.000", "-t", "1.000", "-protocol_whitelist", "file"]] },
      { method: "input", args: ["special #1 (测试).mp4"] },
      { method: "inputOptions", args: [["-ss", "0.250", "-t", "0.500", "-protocol_whitelist", "file"]] },
      { method: "complexFilter", args: [filter] },
      { method: "output", args: [".evideo-render/11111111-2222-4333-8444-555555555555/output.partial.mp4"] },
      {
        method: "outputOptions",
        args: [[
          "-map", "[vout]", "-map", "[aout]",
          "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-r", "30",
          "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
          "-sn", "-dn", "-map_metadata", "-1", "-movflags", "+faststart", "-f", "mp4",
        ]],
      },
    ],
  });
});

test("固定编译器拒绝非法输出路径、越界区间、缺失输入与不支持的输出规格", () => {
  const { plan, inputs, jobId } = planFixture();
  assert.throws(() => compiler.compileEditPlan({ plan, inputs, outputPath: "assets/out.mp4" }), (error: any) => error.code === "EDIT_COMPILE_OUTPUT_INVALID");
  assert.throws(() => compiler.compileEditPlan({ plan, inputs, outputPath: `.evideo-render/../escape/${jobId}/output.partial.mp4` }), (error: any) => error.code === "EDIT_COMPILE_OUTPUT_INVALID");
  const outOfRange = { ...plan, clips: plan.clips.map(clip => clip.order === 1 ? { ...clip, sourceEndMs: 5000 } : clip) };
  assert.throws(() => compiler.compileEditPlan({ plan: outOfRange, inputs, outputPath: compiler.renderStagingPath(jobId) }), (error: any) => error.code === "EDIT_COMPILE_RANGE_INVALID");
  const missingInput = { ...plan, clips: plan.clips.map(clip => clip.order === 1 ? { ...clip, assetId: "99999999-9999-4999-8999-999999999999" } : clip) };
  assert.throws(() => compiler.compileEditPlan({ plan: missingInput, inputs, outputPath: compiler.renderStagingPath(jobId) }), (error: any) => error.code === "EDIT_COMPILE_INPUT_MISSING");
  const disabled = { ...plan, clips: plan.clips.map(clip => ({ ...clip, enabled: false })) };
  assert.throws(() => compiler.compileEditPlan({ plan: disabled, inputs, outputPath: compiler.renderStagingPath(jobId) }), (error: any) => error.code === "EDIT_COMPILE_EMPTY");
  for (const output of [
    { ...plan.output, width: 640, height: 480 },
    { ...plan.output, fps: 50 },
    { ...plan.output, videoCodec: "h264_nvenc" },
    { ...plan.output, fit: "cover" },
  ]) {
    assert.equal(projectSchema.editOutputSchema.safeParse(output).success, false);
  }
});

test("EditPlan 领域规则：规范化、摘要绑定与状态机不可变", () => {
  const { plan, inputs } = planFixture();
  const normalized = editingSchema.normalizeClipInput([...plan.clips].reverse());
  assert.deepEqual(normalized.map(clip => clip.order), [1, 2, 3]);
  assert.deepEqual(normalized.map(clip => clip.clipId), plan.clips.map(clip => clip.clipId));
  assert.throws(() => editingSchema.normalizeClipInput([
    { clipId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", assetId: "10000000-0000-4000-8000-000000000001", order: 1, sourceStartMs: 0, sourceEndMs: 100, enabled: true },
    { clipId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", assetId: "10000000-0000-4000-8000-000000000001", order: 3, sourceStartMs: 0, sourceEndMs: 100, enabled: true },
  ]), (error: any) => error.code === "EDIT_PLAN_INVALID");
  assert.throws(() => editingSchema.normalizeClipInput([
    { clipId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", assetId: "10000000-0000-4000-8000-000000000001", order: 1, sourceStartMs: 0, sourceEndMs: 100, enabled: true },
    { clipId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", assetId: "10000000-0000-4000-8000-000000000001", order: 2, sourceStartMs: 0, sourceEndMs: 100, enabled: true },
  ]), (error: any) => error.code === "EDIT_PLAN_INVALID");
  const digest = editingSchema.computeEditPlanDigest(plan, inputs);
  assert.match(digest, /^[a-f0-9]{64}$/);
  assert.notEqual(editingSchema.computeEditPlanDigest({ ...plan, clips: plan.clips.map(clip => clip.order === 1 ? { ...clip, sourceEndMs: 900 } : clip) }, inputs), digest);
  assert.notEqual(editingSchema.computeEditPlanDigest(plan, inputs.map(item => item.assetId === inputs[0]!.assetId ? { ...item, sha256: "c".repeat(64) } : item)), digest);
  const view = editingSchema.describeEditPlan(plan);
  assert.equal(view.totalDurationMs, 1500);
  assert.deepEqual(view.clips.map(clip => [clip.order, clip.durationMs, clip.timelineStartMs]), [[1, 1000, 0], [2, 500, 1000], [3, 500, -1]]);

  const approved = projectSchema.editPlanSchema.parse({
    ...plan,
    approval: { revision: 1, digest, projectId: "30000000-0000-4000-8000-000000000001", approvedAt: 5, inputs },
    inputProjectRevision: 3,
  });
  assert.throws(() => editingSchema.assertEditPlanTransition(approved, {
    ...approved,
    revision: 2,
    title: "改标题",
    status: "draft",
    approval: undefined,
    inputProjectRevision: undefined,
  }), (error: any) => error.code === "EDIT_PLAN_APPROVED_IMMUTABLE");
  assert.throws(() => editingSchema.assertEditPlanTransition(approved, { ...approved, title: "不递增版本" }), (error: any) => error.code === "EDIT_PLAN_REAPPROVAL_REQUIRED");
  const succeeded = projectSchema.editPlanSchema.parse({
    ...approved,
    status: "succeeded",
    outputAssetId: "40000000-0000-4000-8000-000000000001",
  });
  assert.throws(() => editingSchema.assertEditPlanTransition(succeeded, { ...succeeded, status: "rendering" }), (error: any) => error.code === "EDIT_PLAN_STATE_INVALID");
  assert.doesNotThrow(() => editingSchema.assertEditPlanTransition(approved, { ...approved, status: "rendering", activeRenderJobId: "50000000-0000-4000-8000-000000000001" }));
});

test("Editorial FFprobe：真实素材探测、损坏/非视频拒绝、中文与空格路径", async () => {
  const { directory } = await newProject("probe");
  await makeVideo(join(directory, "素材 目录", "片段 A.mp4"), { width: 640, height: 360, fps: 30, durationMs: 2000, audio: true });
  await makeVideo(join(directory, "特殊 #1 (测试).mp4"), { width: 320, height: 640, fps: 25, durationMs: 1500, audio: false, sar: "2/1" });
  await writeFile(join(directory, "坏 文件.mp4"), "not a real video file");
  const assetA = await registerVideo(directory, "素材 目录/片段 A.mp4");
  const assetB = await registerVideo(directory, "特殊 #1 (测试).mp4");
  const assetBad = await registerVideo(directory, "坏 文件.mp4");
  const snapshotA = await mediaProbe.probeProjectVideo(directory, assetA.id, assetA.path);
  assert.equal(snapshotA.assetId, assetA.id);
  assert.equal(snapshotA.path, "素材 目录/片段 A.mp4");
  assert.equal(snapshotA.hasAudio, true);
  assert.equal(snapshotA.width, 640);
  assert.equal(snapshotA.height, 360);
  assert.ok(Math.abs(snapshotA.durationMs - 2000) <= 80, `duration=${snapshotA.durationMs}`);
  assert.equal(snapshotA.sha256, sha256(await readFile(join(directory, "素材 目录", "片段 A.mp4"))));
  const snapshotB = await mediaProbe.probeProjectVideo(directory, assetB.id, assetB.path);
  assert.equal(snapshotB.hasAudio, false);
  assert.equal(snapshotB.width, 320);
  assert.ok(Math.abs(snapshotB.durationMs - 1500) <= 80, `duration=${snapshotB.durationMs}`);
  await assert.rejects(() => mediaProbe.probeProjectVideo(directory, assetBad.id, assetBad.path), (error: any) => ["EDIT_MEDIA_NO_VIDEO", "EDIT_MEDIA_PROBE_FAILED", "EDIT_MEDIA_UNSUPPORTED", "EDIT_MEDIA_DURATION_INVALID"].includes(error.code));
  await assert.rejects(() => mediaProbe.probeProjectVideo(directory, "60000000-0000-4000-8000-000000000001", "missing.mp4"), (error: any) => error.code === "EDIT_MEDIA_NOT_FOUND");
});

const output720p30 = { width: 1280, height: 720, fps: 30, format: "mp4", videoCodec: "libx264", audioCodec: "aac", fit: "contain" } as const;

async function writeJobFile(directory: string, job: unknown) {
  const dir = renderJobs.renderJobsDirectory(directory);
  await mkdir(dir, { recursive: true });
  const record = job as { renderJobId: string };
  await writeFile(join(dir, `job${record.renderJobId.replaceAll("-", "")}.json`), JSON.stringify(job, null, 2));
}

async function markPlanRendering(directory: string, planId: string, jobId: string) {
  const state = await project.getProjectState(directory);
  const plan = state.project!.editPlans!.find(item => item.id === planId)!;
  await project.patchProject(directory, state.project!.revision, {
    editPlans: [{ planId: plan.id, expectedRevision: plan.revision, plan: { ...plan, status: "rendering", activeRenderJobId: jobId } }],
  });
}

test("真实 FFmpeg 全链路：审批 → 固定编译渲染 → FFprobe 验收 → Asset 登记 → 工程提交", async () => {
  const { directory } = await newProject("render");
  await makeVideo(join(directory, "素材 目录", "片段 A.mp4"), { width: 640, height: 360, fps: 30, durationMs: 2000, audio: true });
  await makeVideo(join(directory, "特殊 #1 (测试).mp4"), { width: 320, height: 640, fps: 25, durationMs: 1500, audio: false });
  const assetA = await registerVideo(directory, "素材 目录/片段 A.mp4");
  const assetB = await registerVideo(directory, "特殊 #1 (测试).mp4");
  const originalA = await readFile(join(directory, assetA.path));
  const originalB = await readFile(join(directory, assetB.path));
  const created = await service.createEditPlan(directory, {
    title: "合成剪辑",
    request: "合并两段素材并裁剪",
    output: { ...output720p30 },
    clips: [
      { assetId: assetB.id, order: 2, sourceStartMs: 200, sourceEndMs: 1200, enabled: true },
      { assetId: assetA.id, order: 1, sourceStartMs: 0, sourceEndMs: 1500, enabled: true },
    ],
  });
  assert.equal(created.plan.status, "draft");
  assert.equal(created.plan.totalDurationMs, 2500);
  assert.deepEqual(created.plan.clips.map(clip => clip.order), [1, 2]);
  await assert.rejects(() => renderJobs.startEditRender(directory, { planId: created.plan.id }), (error: any) => error.code === "EDIT_PLAN_NOT_APPROVED");
  const updated = await service.updateEditPlan(directory, { planId: created.plan.id, expectedRevision: 1, title: "合成剪辑（改）" });
  assert.equal(updated.plan.revision, 2);
  const approved = await service.approveEditPlan(directory, { planId: created.plan.id, expectedRevision: 2 });
  assert.equal(approved.plan.status, "approved");
  assert.match(approved.plan.approval!.digest, /^[a-f0-9]{64}$/);
  assert.equal(approved.plan.approval!.inputs.length, 2);
  const projectAfterApprove = (await project.getProjectState(directory)).project!;
  assert.equal(approved.plan.approval!.projectId, projectAfterApprove.id);
  assert.equal(approved.plan.inputProjectRevision, approved.projectRevision - 1);
  assert.deepEqual(approved.plan.approval!.inputs.map(item => item.assetId).sort(), [assetA.id, assetB.id].sort());
  const inputA = approved.plan.approval!.inputs.find(item => item.assetId === assetA.id)!;
  const inputB = approved.plan.approval!.inputs.find(item => item.assetId === assetB.id)!;
  assert.equal(inputA.hasAudio, true);
  assert.equal(inputB.hasAudio, false);
  assert.equal(inputA.sha256, sha256(originalA));
  assert.equal(inputB.sha256, sha256(originalB));
  assert.equal(inputA.width, 640);
  assert.equal(inputB.height, 640);

  const started = await renderJobs.startEditRender(directory, { planId: created.plan.id });
  assert.equal(started.job.editPlanId, created.plan.id);
  assert.equal(started.plan.status, "rendering");
  const second = await renderJobs.startEditRender(directory, { planId: created.plan.id }).catch((error: any) => error);
  if (second instanceof Error) assert.equal(second.code, "EDIT_PLAN_ALREADY_SUCCEEDED");
  else assert.equal((second as any).job.renderJobId, started.job.renderJobId);

  const job = await waitForJob(directory, started.job.renderJobId);
  assert.equal(job.status, "succeeded", JSON.stringify(job.error));
  assert.equal(job.progress.percent, 100);
  assert.equal(job.output.width, 1280);
  assert.equal(job.output.height, 720);
  assert.ok(Math.abs((job.output.fps ?? 0) - 30) < 0.1);
  assert.equal(job.output.hasAudio, true);
  assert.ok(Math.abs((job.output.durationMs ?? 0) - 2500) <= 100, `duration=${job.output.durationMs}`);
  assert.ok(job.startedAt && job.finishedAt);

  const state = await project.getProjectState(directory);
  const plan = state.project!.editPlans!.find(item => item.id === created.plan.id)!;
  assert.equal(plan.status, "succeeded");
  assert.ok(plan.outputAssetId);
  assert.equal(plan.outputAssetId, job.output.outputAssetId);
  const outputAsset = state.project!.assets.find(asset => asset.id === plan.outputAssetId)!;
  assert.equal(outputAsset.kind, "video");
  assert.equal(outputAsset.origin, "derived");
  assert.equal(outputAsset.path, `assets/editing/${created.plan.id}/${job.renderJobId}.mp4`);
  assert.equal(outputAsset.sha256, job.output.sha256);
  assert.deepEqual([...outputAsset.derivedFrom!].sort(), [assetA.id, assetB.id].sort());

  const finalPath = join(directory, outputAsset.path);
  assert.equal(sha256(await readFile(finalPath)), job.output.sha256);
  await assert.rejects(() => stat(join(directory, ".evideo-render", job.renderJobId, "output.partial.mp4")));
  const probed = await probeWithCli(finalPath) as any;
  const video = probed.streams.find((stream: any) => stream.codec_type === "video");
  const audio = probed.streams.find((stream: any) => stream.codec_type === "audio");
  assert.equal(video.codec_name, "h264");
  assert.equal(video.width, 1280);
  assert.equal(video.height, 720);
  assert.equal(video.sample_aspect_ratio, "1:1");
  assert.equal(audio.codec_name, "aac");
  assert.ok(Math.abs(Number(probed.format.duration) * 1000 - 2500) <= 100);
  const fpsParts = video.avg_frame_rate.split("/").map(Number);
  assert.ok(Math.abs(fpsParts[0] / fpsParts[1] - 30) < 0.1);

  assert.deepEqual(await readFile(join(directory, assetA.path)), originalA);
  assert.deepEqual(await readFile(join(directory, assetB.path)), originalB);
  await assert.rejects(() => renderJobs.startEditRender(directory, { planId: created.plan.id }), (error: any) => error.code === "EDIT_PLAN_ALREADY_SUCCEEDED");
});

test("审批后输入变化/删除被拒绝，已批准计划定义不可修改", async () => {
  const { directory } = await newProject("input-guard");
  await makeVideo(join(directory, "clip.mp4"), { width: 640, height: 360, fps: 30, durationMs: 1200, audio: true });
  const asset = await registerVideo(directory, "clip.mp4");
  const original = await readFile(join(directory, asset.path));
  const created = await service.createEditPlan(directory, {
    title: "输入保护",
    output: { ...output720p30 },
    clips: [{ assetId: asset.id, order: 1, sourceStartMs: 0, sourceEndMs: 1000, enabled: true }],
  });
  const approved = await service.approveEditPlan(directory, { planId: created.plan.id });
  assert.equal(approved.plan.status, "approved");
  await assert.rejects(
    () => service.updateEditPlan(directory, { planId: created.plan.id, expectedRevision: 1, title: "不应允许" }),
    (error: any) => error.code === "EDIT_PLAN_APPROVED_IMMUTABLE",
  );
  await writeFile(join(directory, asset.path), Buffer.concat([original, Buffer.from("tampered")]));
  await assert.rejects(() => renderJobs.startEditRender(directory, { planId: created.plan.id }), (error: any) => error.code === "EDIT_PLAN_INPUT_CHANGED" || error.code === "EDIT_MEDIA_NOT_FOUND");
  await writeFile(join(directory, asset.path), original);
  await unlink(join(directory, asset.path));
  await assert.rejects(() => renderJobs.startEditRender(directory, { planId: created.plan.id }), (error: any) => error.code === "EDIT_MEDIA_NOT_FOUND");
  const planAfter = (await project.getProjectState(directory)).project!.editPlans![0]!;
  assert.equal(planAfter.status, "approved");
});

test("用户主动取消：终止运行中任务、清理暂存并标记计划取消", async () => {
  const { directory } = await newProject("cancel");
  await makeVideo(join(directory, "long.mp4"), { width: 640, height: 360, fps: 30, durationMs: 10000, audio: true });
  const asset = await registerVideo(directory, "long.mp4");
  const created = await service.createEditPlan(directory, {
    title: "取消测试",
    output: { ...output720p30, width: 1920, height: 1080 },
    clips: [{ assetId: asset.id, order: 1, sourceStartMs: 0, sourceEndMs: 10000, enabled: true }],
  });
  await service.approveEditPlan(directory, { planId: created.plan.id });
  const started = await renderJobs.startEditRender(directory, { planId: created.plan.id });
  const begin = Date.now();
  while (Date.now() - begin < 15000) {
    const current = await renderJobs.readRenderJob(directory, started.job.renderJobId);
    if (current?.status === "running") break;
    if (current?.status === "succeeded" || current?.status === "failed") break;
    await Bun.sleep(20);
  }
  const beforeCancel = await renderJobs.readRenderJob(directory, started.job.renderJobId);
  assert.equal(beforeCancel!.status, "running", `任务在取消前已变为 ${beforeCancel!.status}`);
  const cancelled = await renderJobs.cancelRenderJob(directory, started.job.renderJobId);
  assert.equal(cancelled.status, "cancelled", JSON.stringify(cancelled.error));
  assert.equal(cancelled.error?.code, "EDIT_RENDER_CANCELLED");
  await assert.rejects(() => stat(join(directory, ".evideo-render", started.job.renderJobId, "output.partial.mp4")));
  assert.equal(existsSync(join(directory, started.job.output.path)), false);
  const state = await project.getProjectState(directory);
  const plan = state.project!.editPlans!.find(item => item.id === created.plan.id)!;
  assert.equal(plan.status, "cancelled");
  assert.equal(state.project!.assets.some(item => item.path === started.job.output.path), false);
});

test("应用重启恢复：queued/running 转 interrupted 不自动重跑，显式重试使用新路径且不覆盖旧输出", async () => {
  const { directory } = await newProject("restart");
  await makeVideo(join(directory, "clip.mp4"), { width: 640, height: 360, fps: 30, durationMs: 1200, audio: true });
  const asset = await registerVideo(directory, "clip.mp4");
  const created = await service.createEditPlan(directory, {
    title: "重启恢复",
    output: { ...output720p30 },
    clips: [{ assetId: asset.id, order: 1, sourceStartMs: 0, sourceEndMs: 1000, enabled: true }],
  });
  const approved = await service.approveEditPlan(directory, { planId: created.plan.id });
  const approval = approved.plan.approval!;
  const fakeJobId = crypto.randomUUID();
  const now = Date.now();
  const fakeJob = {
    version: 1,
    renderJobId: fakeJobId,
    projectId: approved.plan.approval!.projectId,
    editPlanId: created.plan.id,
    planRevision: approved.plan.revision,
    planDigest: approval.digest,
    inputProjectRevision: approved.plan.inputProjectRevision!,
    status: "running",
    plannedDurationMs: 1000,
    progress: { percent: 10, updatedAt: now },
    output: {
      path: compiler.renderFinalPath(created.plan.id, fakeJobId),
      stagingPath: compiler.renderStagingPath(fakeJobId),
      outputAssetId: crypto.randomUUID(),
    },
    createdAt: now,
    updatedAt: now,
    startedAt: now,
  };
  await writeJobFile(directory, fakeJob);
  await markPlanRendering(directory, created.plan.id, fakeJobId);
  const jobs = await renderJobs.reconcileRenderJobs(directory);
  const interrupted = jobs.find(job => job.renderJobId === fakeJobId)!;
  assert.equal(interrupted.status, "interrupted");
  assert.equal(interrupted.error?.code, "EDIT_RENDER_INTERRUPTED");
  const stateAfterInterrupt = (await project.getProjectState(directory)).project!;
  const planAfterInterrupt = stateAfterInterrupt.editPlans!.find(item => item.id === created.plan.id)!;
  assert.equal(planAfterInterrupt.status, "failed");
  assert.equal(planAfterInterrupt.lastError?.code, "EDIT_RENDER_INTERRUPTED");
  await Bun.sleep(200);
  const again = await renderJobs.getRenderJobState(directory, fakeJobId);
  assert.equal(again.status, "interrupted");
  assert.equal(existsSync(join(directory, fakeJob.output.stagingPath)), false);

  const retried = await renderJobs.retryRenderJob(directory, { jobId: fakeJobId });
  assert.notEqual(retried.job.renderJobId, fakeJobId);
  assert.notEqual(retried.job.output.stagingPath, fakeJob.output.stagingPath);
  assert.notEqual(retried.job.output.path, fakeJob.output.path);
  const done = await waitForJob(directory, retried.job.renderJobId);
  assert.equal(done.status, "succeeded", JSON.stringify(done.error));
  assert.equal(existsSync(join(directory, fakeJob.output.path)), false);
  assert.equal(existsSync(join(directory, done.output.path)), true);
  const oldJob = await renderJobs.readRenderJob(directory, fakeJobId);
  assert.equal(oldJob!.status, "interrupted");
  const finalState = (await project.getProjectState(directory)).project!;
  const finalPlan = finalState.editPlans!.find(item => item.id === created.plan.id)!;
  assert.equal(finalPlan.status, "succeeded");
  assert.equal(finalPlan.outputAssetId, done.output.outputAssetId);
});

test("finalizing 恢复、输出已存在与 Asset 幂等登记、重试登记、损坏输出与提交失败重试", async () => {
  async function preparedProject(label: string) {
    const { directory } = await newProject(label);
    await makeVideo(join(directory, "clip.mp4"), { width: 640, height: 360, fps: 30, durationMs: 1200, audio: true });
    const asset = await registerVideo(directory, "clip.mp4");
    const created = await service.createEditPlan(directory, {
      title: label,
      output: { ...output720p30 },
      clips: [{ assetId: asset.id, order: 1, sourceStartMs: 0, sourceEndMs: 1000, enabled: true }],
    });
    const approved = await service.approveEditPlan(directory, { planId: created.plan.id });
    return { directory, asset, planId: created.plan.id, approved: approved.plan };
  }
  async function makeValidOutput(path: string) {
    await mkdir(dirname(path), { recursive: true });
    await runFfmpeg([
      "-f", "lavfi", "-i", "testsrc=size=1280x720:rate=30:duration=1.000",
      "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000:duration=1.000",
      "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-shortest", path,
    ]);
  }
  function finalizingJob(planId: string, planRevision: number, digest: string, projectId: string, inputProjectRevision: number, jobId: string) {
    const now = Date.now();
    return {
      version: 1,
      renderJobId: jobId,
      projectId,
      editPlanId: planId,
      planRevision,
      planDigest: digest,
      inputProjectRevision,
      status: "finalizing",
      plannedDurationMs: 1000,
      progress: { percent: 100, updatedAt: now },
      output: {
        path: compiler.renderFinalPath(planId, jobId),
        stagingPath: compiler.renderStagingPath(jobId),
        outputAssetId: crypto.randomUUID(),
      },
      createdAt: now,
      updatedAt: now,
      startedAt: now,
    };
  }

  // A. 暂存文件存在、尚未登记：重启后 finalizing 自动完成验收、发布、登记与提交，重复调用不产生重复 Asset。
  const a = await preparedProject("final-staging");
  const aJobId = crypto.randomUUID();
  const aJob = finalizingJob(a.planId, a.approved.revision, a.approved.approval!.digest, a.approved.approval!.projectId, a.approved.inputProjectRevision!, aJobId);
  await makeValidOutput(join(a.directory, aJob.output.stagingPath));
  await writeJobFile(a.directory, aJob);
  await markPlanRendering(a.directory, a.planId, aJobId);
  const aResult = await renderJobs.resolveFinalizing(a.directory, aJobId);
  assert.equal(aResult!.status, "succeeded", JSON.stringify(aResult!.error));
  const aState = (await project.getProjectState(a.directory)).project!;
  assert.equal(aState.editPlans!.find(item => item.id === a.planId)!.outputAssetId, aJob.output.outputAssetId);
  assert.equal(aState.assets.filter(item => item.path === aJob.output.path).length, 1);
  await assert.rejects(() => stat(join(a.directory, aJob.output.stagingPath)));
  await renderJobs.finalizeRenderJob(a.directory, aJobId);
  await renderJobs.reconcileRenderJobs(a.directory);
  const aState2 = (await project.getProjectState(a.directory)).project!;
  assert.equal(aState2.assets.filter(item => item.path === aJob.output.path).length, 1);

  // B. 最终文件已发布但 Asset 未登记（崩溃窗口）：不重新渲染，直接登记。
  const b = await preparedProject("final-existing");
  const bJobId = crypto.randomUUID();
  const bJob = finalizingJob(b.planId, b.approved.revision, b.approved.approval!.digest, b.approved.approval!.projectId, b.approved.inputProjectRevision!, bJobId);
  await makeValidOutput(join(b.directory, bJob.output.path));
  await writeJobFile(b.directory, bJob);
  await markPlanRendering(b.directory, b.planId, bJobId);
  const bResult = await renderJobs.resolveFinalizing(b.directory, bJobId);
  assert.equal(bResult!.status, "succeeded", JSON.stringify(bResult!.error));
  const bState = (await project.getProjectState(b.directory)).project!;
  assert.equal(bState.assets.filter(item => item.path === bJob.output.path).length, 1);

  // C. 输出文件损坏：验收失败进入 failed，不登记 Asset。
  const c = await preparedProject("final-corrupt");
  const cJobId = crypto.randomUUID();
  const cJob = finalizingJob(c.planId, c.approved.revision, c.approved.approval!.digest, c.approved.approval!.projectId, c.approved.inputProjectRevision!, cJobId);
  await mkdir(dirname(join(c.directory, cJob.output.stagingPath)), { recursive: true });
  await writeFile(join(c.directory, cJob.output.stagingPath), "corrupted output");
  await writeJobFile(c.directory, cJob);
  await markPlanRendering(c.directory, c.planId, cJobId);
  const cResult = await renderJobs.resolveFinalizing(c.directory, cJobId);
  assert.equal(cResult!.status, "failed");
  assert.ok(cResult!.error?.code.startsWith("EDIT_"));
  const cState = (await project.getProjectState(c.directory)).project!;
  assert.equal(cState.editPlans!.find(item => item.id === c.planId)!.status, "failed");
  assert.equal(cState.assets.some(item => item.path === cJob.output.path), false);

  // D. 工程提交暂时失败：保持 finalizing 与错误信息，恢复后重试登记成功且只登记一次。
  const d = await preparedProject("final-retry-commit");
  const dJobId = crypto.randomUUID();
  const dJob = finalizingJob(d.planId, d.approved.revision, d.approved.approval!.digest, d.approved.approval!.projectId, d.approved.inputProjectRevision!, dJobId);
  await makeValidOutput(join(d.directory, dJob.output.stagingPath));
  await writeJobFile(d.directory, dJob);
  await markPlanRendering(d.directory, d.planId, dJobId);
  await rename(join(d.directory, "project.json"), join(d.directory, "project.json.bak"));
  await assert.rejects(() => renderJobs.finalizeRenderJob(d.directory, dJobId));
  const dMid = await renderJobs.readRenderJob(d.directory, dJobId);
  assert.equal(dMid!.status, "finalizing");
  assert.equal(dMid!.error?.code, "PROJECT_NOT_INITIALIZED");
  await rename(join(d.directory, "project.json.bak"), join(d.directory, "project.json"));
  const dFinal = await renderJobs.finalizeRenderJob(d.directory, dJobId);
  assert.equal(dFinal.status, "succeeded");
  const dState = (await project.getProjectState(d.directory)).project!;
  assert.equal(dState.assets.filter(item => item.path === dJob.output.path).length, 1);
  assert.equal(dState.editPlans!.find(item => item.id === d.planId)!.status, "succeeded");
}, 60000);

test("EditPlan 随 project.json 持久化、整项目保存不丢失、ZIP 校验往返与旧工程兼容", async () => {
  const { directory } = await newProject("persist");
  await mkdir(join(directory, "assets"), { recursive: true });
  await writeFile(join(directory, "assets", "demo.mp4"), "placeholder video bytes");
  const asset = await registerVideo(directory, "assets/demo.mp4");
  const created = await service.createEditPlan(directory, {
    title: "持久化",
    output: { ...output720p30 },
    clips: [{ assetId: asset.id, order: 1, sourceStartMs: 0, sourceEndMs: 900, enabled: true }],
  });
  const onDisk = JSON.parse(await readFile(join(directory, "project.json"), "utf8"));
  assert.equal(onDisk.editPlans.length, 1);
  assert.equal(onDisk.editPlans[0].id, created.plan.id);
  assert.equal(onDisk.editPlans[0].clips[0].sourceEndMs, 900);
  const state = await project.getProjectState(directory);
  assert.equal(state.project!.editPlans!.length, 1);

  const content = {
    story: { ...state.project!.story, title: "整项目保存" },
    characters: structuredClone(state.project!.characters),
    scenes: structuredClone(state.project!.scenes),
    shots: structuredClone(state.project!.shots),
    assets: structuredClone(state.project!.assets),
  };
  const saved = await project.saveProject(directory, state.project!.revision, content);
  assert.equal(saved.story.title, "整项目保存");
  assert.equal(saved.editPlans!.length, 1);
  assert.equal(saved.editPlans![0]!.title, "持久化");
  await assert.rejects(
    () => project.saveProject(directory, saved.revision, {
      ...content,
      editPlans: [{ ...saved.editPlans![0]!, title: "绕过审批的篡改" }],
    }),
    (error: any) => error.code === "EDIT_PLAN_PATCH_REQUIRED",
  );
  // 工程文件中的计划引用非法（非视频素材）时 schema 拒绝
  const invalidProject = structuredClone(saved);
  invalidProject.editPlans![0]!.clips[0]!.assetId = "99999999-9999-4999-8999-999999999999";
  const invalidText = JSON.stringify(invalidProject);
  assert.throws(() => projectSchema.parseProjectText(invalidText), (error: any) => error.code === "PROJECT_INVALID");

  const files = new Map<string, Uint8Array>();
  files.set("project.json", new TextEncoder().encode(await readFile(join(directory, "project.json"), "utf8")));
  files.set("assets/demo.mp4", new Uint8Array(await readFile(join(directory, "assets", "demo.mp4"))));
  const parsed = project.validateProjectArchive(files);
  assert.equal(parsed!.editPlans!.length, 1);
  assert.equal(parsed!.editPlans![0]!.id, created.plan.id);
  const missingAsset = new Map(files);
  missingAsset.delete("assets/demo.mp4");
  assert.throws(() => project.validateProjectArchive(missingAsset), (error: any) => error.code === "PROJECT_ASSET_MISSING");

  const legacy = await newProject("legacy-plan");
  assert.equal((await project.getProjectState(legacy.directory)).project!.editPlans, undefined);
});

test("真实 HTTP 路由：创建、读取、批准、渲染、查询状态并拒绝非法输入", async () => {
  const { createApp } = await import("../toonflow/apps/server/src/app.ts");
  const webRoot = join(root, "web");
  await mkdir(webRoot, { recursive: true });
  // U4：Local Server 授权边界默认启用；本回归显式注入已授权的桩授权来源，继续验证既有业务行为。
  const app = await createApp({ webRoot, dataDirectory, productIdentity: (await import("../toonflow/packages/assets/productProfile.ts")).createProductIdentity("v1", "1.0.0"), licenseAuthority: authorizedLicenseAuthority() });
  const server = app.listen(0, "127.0.0.1") as any;
  await new Promise<void>((resolvePromise, reject) => {
    server.once("listening", resolvePromise);
    server.once("error", reject);
  });
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const headers = { "x-toonflow-workspace": "1", "content-type": "application/json" };
    const request = async (path: string, init?: RequestInit) => {
      const response = await fetch(`${base}${path}`, init);
      return { status: response.status, body: await response.json() as any };
    };
    const directory = join(dataDirectory, "workspaces", `http-${++sequence}`);
    await mkdir(directory, { recursive: true });
    await makeVideo(join(directory, "http clip.mp4"), { width: 640, height: 360, fps: 30, durationMs: 1200, audio: true });
    const initialized = await request("/api/project/initialize", { method: "POST", headers, body: JSON.stringify({ directory }) });
    assert.equal(initialized.status, 200);
    const registered = await request("/api/project/registerAsset", { method: "POST", headers, body: JSON.stringify({ directory, baseRevision: 1, path: "http clip.mp4" }) });
    assert.equal(registered.status, 200);
    const assetId = registered.body.data.project.assets[0].id;
    const create = await request("/api/editing/plans/create", {
      method: "POST", headers,
      body: JSON.stringify({ directory, title: "HTTP 剪辑", output: { ...output720p30 }, clips: [{ assetId, order: 1, sourceStartMs: 0, sourceEndMs: 1000, enabled: true }] }),
    });
    assert.equal(create.status, 200);
    const planId = create.body.data.plan.id;
    const badCreate = await request("/api/editing/plans/create", {
      method: "POST", headers,
      body: JSON.stringify({ directory, title: "非法画幅", output: { ...output720p30, width: 640, height: 480 }, clips: [{ assetId, order: 1, sourceStartMs: 0, sourceEndMs: 1000, enabled: true }] }),
    });
    assert.notEqual(badCreate.status, 200);

    const fetched = await request(`/api/editing/plans/get?directory=${encodeURIComponent(directory)}&planId=${planId}`, { headers: { "x-toonflow-workspace": "1" } });
    assert.equal(fetched.status, 200);
    assert.equal(fetched.body.data.plan.status, "draft");
    assert.equal(fetched.body.data.plan.totalDurationMs, 1000);
    const listed = await request(`/api/editing/plans/list?directory=${encodeURIComponent(directory)}`, { headers: { "x-toonflow-workspace": "1" } });
    assert.equal(listed.body.data.plans.length, 1);

    const approve = await request("/api/editing/plans/approve", { method: "POST", headers, body: JSON.stringify({ directory, planId, expectedRevision: 1 }) });
    assert.equal(approve.status, 200);
    assert.equal(approve.body.data.plan.status, "approved");
    const start = await request("/api/editing/render/start", { method: "POST", headers, body: JSON.stringify({ directory, planId }) });
    assert.equal(start.status, 200);
    const jobId = start.body.data.job.renderJobId;
    let status: any;
    for (let attempt = 0; attempt < 600; attempt++) {
      status = await request(`/api/editing/render/status?directory=${encodeURIComponent(directory)}&jobId=${jobId}`, { headers: { "x-toonflow-workspace": "1" } });
      if (["succeeded", "failed", "cancelled", "interrupted"].includes(status.body.data.job.status)) break;
      await Bun.sleep(100);
    }
    assert.equal(status.body.data.job.status, "succeeded", JSON.stringify(status.body.data.job.error));
    const after = await request(`/api/editing/plans/get?directory=${encodeURIComponent(directory)}&planId=${planId}`, { headers: { "x-toonflow-workspace": "1" } });
    assert.equal(after.body.data.plan.status, "succeeded");
    assert.ok(after.body.data.plan.outputAssetId);
  } finally {
    await new Promise<void>(resolvePromise => server.close(() => resolvePromise()));
  }
}, 60000);

test("FFmpeg 来源策略：缺失固定工具时不静默回退到系统 FFmpeg", async () => {
  const { directory } = await newProject("no-ffmpeg");
  await writeFile(join(directory, "plain.mp4"), "not media");
  const moved = join(dataDirectory, ".ffmpeg-hidden");
  await rename(join(dataDirectory, "ffmpeg"), moved);
  try {
    await assert.rejects(
      () => mediaProbe.probeProjectVideo(directory, "60000000-0000-4000-8000-000000000001", "plain.mp4"),
      (error: any) => error.code === "FFMPEG_REQUIRED",
    );
  } finally {
    await rename(moved, join(dataDirectory, "ffmpeg"));
  }
});
