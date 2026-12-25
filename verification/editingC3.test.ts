import { afterAll, test } from "bun:test";
import { authorizedLicenseAuthority, cleanupServerLicenseEnforcement } from "./serverLicenseTestKit.ts";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

/**
 * EVIDEO-V2-C3 剪辑体验与恢复的补充自动化验证。
 * 仅使用系统临时目录、合成素材、本机固定 FFmpeg 与本机回环 HTTP，不读取正式用户项目、不调用模型。
 */
const root = await mkdtemp(join(tmpdir(), "evideo-editing-c3-test-"));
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
const compiler = await import("../toonflow/apps/server/src/utils/editing/compiler.ts");
const service = await import("../toonflow/apps/server/src/utils/editing/service.ts");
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

async function makeVideo(path: string, options: { width: number; height: number; fps: number; durationMs: number; audio: boolean }) {
  await mkdir(dirname(path), { recursive: true });
  const duration = (options.durationMs / 1000).toFixed(3);
  const args = ["-f", "lavfi", "-i", `testsrc=size=${options.width}x${options.height}:rate=${options.fps}:duration=${duration}`];
  if (options.audio) args.push("-f", "lavfi", "-i", `sine=frequency=440:sample_rate=48000:duration=${duration}`);
  args.push("-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-movflags", "+faststart");
  if (options.audio) args.push("-c:a", "aac", "-b:a", "128k", "-shortest");
  args.push(path);
  await runFfmpeg(args);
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

async function waitForJob(directory: string, jobId: string, timeoutMs = 180000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const job = await renderJobs.readRenderJob(directory, jobId);
    if (job && ["succeeded", "failed", "cancelled", "interrupted"].includes(job.status)) return job;
    await Bun.sleep(80);
  }
  throw new Error(`等待渲染任务超时：${jobId}`);
}

const output720p30 = { width: 1280, height: 720, fps: 30, format: "mp4", videoCodec: "libx264", audioCodec: "aac", fit: "contain" } as const;

test("C3 真实进度与并发重复启动：只创建一个任务、running 期间进度可见、旧暂存不被覆盖", async () => {
  const { directory } = await newProject("c3-progress");
  await makeVideo(join(directory, "progress.mp4"), { width: 640, height: 360, fps: 30, durationMs: 12000, audio: true });
  const asset = await registerVideo(directory, "progress.mp4");
  const created = await service.createEditPlan(directory, {
    title: "进度与幂等",
    output: { ...output720p30 },
    clips: [{ assetId: asset.id, order: 1, sourceStartMs: 0, sourceEndMs: 12000, enabled: true }],
  });
  await service.approveEditPlan(directory, { planId: created.plan.id });

  // 预先放置一份旧任务的暂存残留，新任务必须使用自己的路径且不得覆盖它。
  const oldStaging = join(directory, ".evideo-render", "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "output.partial.mp4");
  await mkdir(dirname(oldStaging), { recursive: true });
  await writeFile(oldStaging, "old-staging-evidence");

  // 并发重复点击/重复提交：串行锁保证同一计划只创建一个任务。
  const started = await Promise.all(Array.from({ length: 4 }, () => renderJobs.startEditRender(directory, { planId: created.plan.id })));
  const jobId = started[0]!.job.renderJobId;
  for (const item of started) assert.equal(item.job.renderJobId, jobId);
  assert.equal((await renderJobs.listRenderJobs(directory, created.plan.id)).length, 1);
  assert.notEqual(started[0]!.job.output.stagingPath, ".evideo-render/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/output.partial.mp4");

  const percents: number[] = [];
  let sawRunning = false;
  const begin = Date.now();
  let finalJob: Awaited<ReturnType<typeof waitForJob>> | undefined;
  while (Date.now() - begin < 120000) {
    const job = await renderJobs.readRenderJob(directory, jobId);
    if (!job) break;
    if (job.status === "running") {
      sawRunning = true;
      percents.push(job.progress.percent);
    }
    if (["succeeded", "failed", "cancelled", "interrupted"].includes(job.status)) {
      finalJob = job;
      break;
    }
    await Bun.sleep(60);
  }
  assert.ok(sawRunning, "应观察到 running 状态");
  assert.ok(percents.some(value => value > 0 && value < 100), `未观察到中间进度：${percents.join(",")}`);
  assert.equal(finalJob?.status, "succeeded", JSON.stringify(finalJob?.error));
  assert.equal(finalJob!.progress.percent, 100);
  assert.equal(await readFile(oldStaging, "utf8"), "old-staging-evidence");
  assert.equal(existsSync(join(directory, started[0]!.job.output.path)), true);
  assert.equal(existsSync(join(directory, started[0]!.job.output.stagingPath)), false);
  const state = (await project.getProjectState(directory)).project!;
  const plan = state.editPlans!.find(item => item.id === created.plan.id)!;
  assert.equal(plan.status, "succeeded");
  assert.equal(plan.outputAssetId, started[0]!.job.output.outputAssetId);
  const outputAsset = state.assets.find(item => item.id === plan.outputAssetId)!;
  assert.equal(outputAsset.origin, "derived");
  assert.ok(outputAsset.derivedFrom?.includes(asset.id));
  assert.equal(outputAsset.sha256, sha256(await readFile(join(directory, outputAsset.path))));
  await assert.rejects(() => renderJobs.startEditRender(directory, { planId: created.plan.id }), (error: any) => error.code === "EDIT_PLAN_ALREADY_SUCCEEDED");
  assert.equal((await renderJobs.listRenderJobs(directory, created.plan.id)).length, 1);
}, 180000);

test("C3 排队不误判中断：并发额度占满时 queued 任务保持 queued，取消后不会被复活", async () => {
  const prepared = [];
  for (let index = 0; index < 3; index++) {
    const { directory } = await newProject(`c3-queue-${index}`);
    await makeVideo(join(directory, "long.mp4"), { width: 1280, height: 720, fps: 30, durationMs: 15000, audio: true });
    const asset = await registerVideo(directory, "long.mp4");
    const created = await service.createEditPlan(directory, {
      title: `排队测试 ${index + 1}`,
      output: { ...output720p30 },
      clips: [{ assetId: asset.id, order: 1, sourceStartMs: 0, sourceEndMs: 15000, enabled: true }],
    });
    await service.approveEditPlan(directory, { planId: created.plan.id });
    prepared.push({ directory, planId: created.plan.id });
  }
  const started = [];
  for (const item of prepared) {
    const result = await renderJobs.startEditRender(item.directory, { planId: item.planId });
    started.push({ ...item, jobId: result.job.renderJobId });
  }
  const [first, second, third] = started;
  // 等前两个进入 running（全局并发 2），确认第三个处于 queued。
  const begin = Date.now();
  while (Date.now() - begin < 20000) {
    const [job1, job2, job3] = await Promise.all([
      renderJobs.readRenderJob(first!.directory, first!.jobId),
      renderJobs.readRenderJob(second!.directory, second!.jobId),
      renderJobs.readRenderJob(third!.directory, third!.jobId),
    ]);
    if (job1?.status === "running" && job2?.status === "running" && job3?.status === "queued") break;
    await Bun.sleep(40);
  }
  const before = await renderJobs.readRenderJob(third!.directory, third!.jobId);
  assert.equal((await renderJobs.readRenderJob(first!.directory, first!.jobId))?.status, "running");
  assert.equal((await renderJobs.readRenderJob(second!.directory, second!.jobId))?.status, "running");
  assert.equal(before?.status, "queued", `第三个任务应为 queued，实际 ${before?.status}`);

  // 状态查询/对账不能让仍在内存队列中的任务被误判为 interrupted。
  await renderJobs.reconcileRenderJobs(third!.directory);
  const afterReconcile = await renderJobs.getRenderJobState(third!.directory, third!.jobId);
  assert.equal(afterReconcile.status, "queued");

  const cancelled = await renderJobs.cancelRenderJob(third!.directory, third!.jobId);
  assert.equal(cancelled.status, "cancelled");
  await Bun.sleep(250);
  assert.equal((await renderJobs.getRenderJobState(third!.directory, third!.jobId)).status, "cancelled");
  const thirdState = (await project.getProjectState(third!.directory)).project!;
  assert.equal(thirdState.editPlans!.find(item => item.id === third!.planId)!.status, "cancelled");

  // 释放前两个任务，确认取消运行中任务仍可正常结束。
  const [done1, done2] = await Promise.all([
    renderJobs.cancelRenderJob(first!.directory, first!.jobId),
    renderJobs.cancelRenderJob(second!.directory, second!.jobId),
  ]);
  assert.equal(done1.status, "cancelled", JSON.stringify(done1.error));
  assert.equal(done2.status, "cancelled", JSON.stringify(done2.error));
}, 180000);

test("C3 项目导出 ZIP 排除 .evideo-render 内部暂存并保留已登记成片 Asset", async () => {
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
    const directory = join(dataDirectory, "workspaces", `c3-export-${++sequence}`);
    await mkdir(join(directory, "assets", "editing"), { recursive: true });
    await mkdir(join(directory, ".evideo-render", "leftover"), { recursive: true });
    await writeFile(join(directory, "assets", "input.mp4"), "synthetic input bytes");
    await writeFile(join(directory, "assets", "editing", "output.mp4"), "synthetic output bytes");
    await writeFile(join(directory, ".evideo-render", "leftover", "output.partial.mp4"), "must not be exported");
    await project.initializeProject(directory);
    const input = await registerVideo(directory, "assets/input.mp4");
    const state = await project.getProjectState(directory);
    await project.registerAsset(directory, {
      baseRevision: state.project!.revision,
      path: "assets/editing/output.mp4",
      origin: "derived",
      derivedFrom: [input.id],
    });
    const response = await fetch(`${base}/api/workspaces/files/export?directory=${encodeURIComponent(directory)}`, {
      headers: { "x-toonflow-workspace": "1" },
    });
    assert.equal(response.status, 200);
    const bytes = new Uint8Array(await response.arrayBuffer());
    const fflatePath = Bun.resolveSync("fflate", resolve(import.meta.dir, "../toonflow/apps/server"));
    const { unzipSync } = await import(fflatePath);
    const entries = unzipSync(bytes);
    const names = Object.keys(entries).sort();
    assert.ok(names.includes("project.json"));
    assert.ok(names.includes("assets/input.mp4"));
    assert.ok(names.includes("assets/editing/output.mp4"));
    assert.equal(names.some(name => name.startsWith(".evideo-render")), false, names.join(","));
  } finally {
    await new Promise<void>(resolvePromise => server.close(() => resolvePromise()));
  }
}, 60000);

test("C3 渲染失败状态：隔离 ffmpeg 进程被终止后计划转 failed，显式重试成功", async () => {
  const { directory } = await newProject("c3-fail");
  await makeVideo(join(directory, "fail.mp4"), { width: 1280, height: 720, fps: 30, durationMs: 30000, audio: true });
  const asset = await registerVideo(directory, "fail.mp4");
  const created = await service.createEditPlan(directory, {
    title: "失败恢复",
    output: { ...output720p30, width: 1920, height: 1080 },
    clips: [{ assetId: asset.id, order: 1, sourceStartMs: 0, sourceEndMs: 30000, enabled: true }],
  });
  await service.approveEditPlan(directory, { planId: created.plan.id });
  const started = await renderJobs.startEditRender(directory, { planId: created.plan.id });
  const jobId = started.job.renderJobId;
  const begin = Date.now();
  let running = false;
  while (Date.now() - begin < 20000) {
    const job = await renderJobs.readRenderJob(directory, jobId);
    if (job?.status === "running") { running = true; break; }
    if (job?.status === "succeeded" || job?.status === "failed") break;
    await Bun.sleep(20);
  }
  assert.ok(running, "未观察到 running 状态");
  // 只终止本次测试数据目录中的隔离 ffmpeg 子进程，模拟真实渲染失败。
  const escaped = dataFfmpegDirectory.replaceAll("'", "''");
  const finder = Bun.spawn([
    "powershell.exe", "-NoProfile", "-NonInteractive", "-Command",
    `Get-Process ffmpeg -ErrorAction SilentlyContinue | Where-Object { $_.Path -like '${escaped}*' } | ForEach-Object { $_.Id }`,
  ], { stdout: "pipe", stderr: "ignore", windowsHide: true });
  const pids = (await new Response(finder.stdout).text()).split(/\s+/).map(Number).filter(pid => Number.isInteger(pid) && pid > 0);
  assert.equal(await finder.exited, 0);
  assert.ok(pids.length > 0, "未找到隔离 ffmpeg 进程");
  for (const pid of pids) {
    try { process.kill(pid); } catch { /* 已退出 */ }
  }
  const failed = await waitForJob(directory, jobId);
  assert.equal(failed.status, "failed", JSON.stringify(failed.error));
  assert.equal(failed.error?.code, "EDIT_RENDER_FAILED");
  const state = (await project.getProjectState(directory)).project!;
  const plan = state.editPlans!.find(item => item.id === created.plan.id)!;
  assert.equal(plan.status, "failed");
  assert.equal(plan.lastError?.code, "EDIT_RENDER_FAILED");
  assert.equal(existsSync(join(directory, started.job.output.path)), false);

  const retried = await renderJobs.retryRenderJob(directory, { jobId });
  assert.notEqual(retried.job.renderJobId, jobId);
  const done = await waitForJob(directory, retried.job.renderJobId);
  assert.equal(done.status, "succeeded", JSON.stringify(done.error));
  const finalPlan = (await project.getProjectState(directory)).project!.editPlans!.find(item => item.id === created.plan.id)!;
  assert.equal(finalPlan.status, "succeeded");
  assert.equal(finalPlan.outputAssetId, done.output.outputAssetId);
}, 180000);
