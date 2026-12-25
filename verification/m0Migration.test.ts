import { afterAll, test } from "bun:test";
import { authorizedLicenseAuthority, cleanupServerLicenseEnforcement } from "./serverLicenseTestKit.ts";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { cp, mkdir, mkdtemp, readFile, rm, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  editOutputReadError,
  isSafeProjectRelativePath,
  loadVerifiedEditOutput,
  resolveEditPlanOutput,
  sha256Hex,
} from "../toonflow/apps/web/src/lib/editOutput.ts";
import {
  classifyCreativePlanLoadError,
  creativePlanHistoryUnavailableMessage,
} from "../toonflow/apps/web/src/lib/creativePlanError.ts";

/**
 * EVIDEO-V2-M0-MIGRATION-FIX：仅使用临时目录、合成字节、回环 HTTP。
 * 不配置 FFmpeg 或模型 Provider，不触发真实渲染、模型调用或外部网络。
 */
const root = await mkdtemp(join(tmpdir(), "evideo-m0-migration-test-"));
const dataDirectory = join(root, "data");
await mkdir(dataDirectory, { recursive: true });
process.env.TOONFLOW_DATA_DIR = dataDirectory;

const project = await import("../toonflow/apps/server/src/utils/project/index.ts");
const projectSchema = await import("../toonflow/apps/server/src/utils/project/schema.ts");
const editingSchema = await import("../toonflow/apps/server/src/utils/editing/schema.ts");
const renderJobs = await import("../toonflow/apps/server/src/utils/editing/renderJobs.ts");
const creative = await import("../toonflow/apps/server/src/utils/creativeRuns.ts");

afterAll(async () => {
  cleanupServerLicenseEnforcement();
  if (!resolve(root).startsWith(`${resolve(tmpdir())}\\`)) throw new Error("测试清理路径越界");
  await rm(root, { recursive: true, force: true });
});

let sequence = 0;
const outputPreset = { width: 1280, height: 720, fps: 30, format: "mp4", videoCodec: "libx264", audioCodec: "aac", fit: "contain" } as const;

function sha256(bytes: Uint8Array) {
  return createHash("sha256").update(bytes).digest("hex");
}

function asArrayBuffer(bytes: Uint8Array) {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function assetMap(projectRecord: any) {
  return Object.fromEntries(projectRecord.assets.map((asset: any) => [asset.id, {
    id: asset.id,
    kind: asset.kind,
    path: asset.path,
    origin: asset.origin,
    ...(asset.mimeType ? { mimeType: asset.mimeType } : {}),
    ...(asset.sha256 ? { sha256: asset.sha256 } : {}),
  }]));
}

async function newProject(label: string) {
  const directory = join(dataDirectory, "workspaces", `${label}-${++sequence}`);
  await mkdir(directory, { recursive: true });
  return { directory, project: await project.initializeProject(directory) };
}

async function createSucceededProject(label: string, options: { withRenderJob?: boolean } = {}) {
  const { directory } = await newProject(label);
  const inputBytes = new TextEncoder().encode(`synthetic-input:${label}:${sequence}`);
  const outputBytes = new TextEncoder().encode(`synthetic-rendered-output:${label}:${sequence}`);
  await mkdir(join(directory, "assets", "editing"), { recursive: true });
  await writeFile(join(directory, "assets", "input.mp4"), inputBytes);
  await writeFile(join(directory, "assets", "editing", "output.mp4"), outputBytes);

  let state = await project.getProjectState(directory);
  assert.equal(state.initialized, true);
  let updated = await project.registerAsset(directory, {
    baseRevision: state.project!.revision,
    path: "assets/input.mp4",
    origin: "original",
  });
  const inputAsset = updated.assets.find(asset => asset.path === "assets/input.mp4")!;
  updated = await project.registerAsset(directory, {
    baseRevision: updated.revision,
    path: "assets/editing/output.mp4",
    origin: "derived",
    derivedFrom: [inputAsset.id],
  });
  const outputAsset = updated.assets.find(asset => asset.path === "assets/editing/output.mp4")!;
  assert.equal(outputAsset.kind, "video");
  assert.equal(outputAsset.origin, "derived");
  assert.equal(outputAsset.sha256, sha256(outputBytes));

  const now = Date.now();
  const planId = crypto.randomUUID();
  const jobId = crypto.randomUUID();
  const draft = projectSchema.editPlanSchema.parse({
    version: 1,
    id: planId,
    revision: 1,
    title: `M0 迁移验证 ${label}`,
    status: "draft",
    output: { ...outputPreset },
    clips: [{
      clipId: crypto.randomUUID(),
      assetId: inputAsset.id,
      order: 1,
      sourceStartMs: 0,
      sourceEndMs: 1000,
      enabled: true,
    }],
    createdAt: now,
    updatedAt: now,
  });
  let patched = await project.patchProject(directory, updated.revision, {
    editPlans: [{ planId, expectedRevision: null, plan: draft }],
  });
  const projectId = patched.project.id;
  const inputs = [{
    assetId: inputAsset.id,
    path: inputAsset.path,
    size: inputBytes.length,
    sha256: sha256(inputBytes),
    durationMs: 2000,
    width: 640,
    height: 360,
    hasAudio: true,
  }];
  const approved = projectSchema.editPlanSchema.parse({
    ...draft,
    status: "approved",
    approval: {
      revision: 1,
      digest: editingSchema.computeEditPlanDigest(draft, inputs),
      projectId,
      approvedAt: now + 1,
      inputs,
    },
    inputProjectRevision: patched.project.revision,
    updatedAt: now + 1,
  });
  patched = await project.patchProject(directory, patched.project.revision, {
    editPlans: [{ planId, expectedRevision: 1, plan: approved }],
  });
  const rendering = projectSchema.editPlanSchema.parse({
    ...approved,
    status: "rendering",
    activeRenderJobId: jobId,
    updatedAt: now + 2,
  });
  patched = await project.patchProject(directory, patched.project.revision, {
    editPlans: [{ planId, expectedRevision: 1, plan: rendering }],
  });
  const succeeded = projectSchema.editPlanSchema.parse({
    ...rendering,
    status: "succeeded",
    outputAssetId: outputAsset.id,
    updatedAt: now + 3,
  });
  patched = await project.patchProject(directory, patched.project.revision, {
    editPlans: [{ planId, expectedRevision: 1, plan: succeeded }],
  });

  if (options.withRenderJob) {
    const jobDirectory = renderJobs.renderJobsDirectory(directory);
    await mkdir(jobDirectory, { recursive: true });
    const job = renderJobs.renderJobSchema.parse({
      version: 1,
      renderJobId: jobId,
      projectId,
      editPlanId: planId,
      planRevision: 1,
      planDigest: approved.approval!.digest,
      inputProjectRevision: approved.inputProjectRevision!,
      status: "succeeded",
      plannedDurationMs: 1000,
      progress: { percent: 100, updatedAt: now + 4 },
      output: {
        path: outputAsset.path,
        stagingPath: `.evideo-render/${jobId}/output.partial.mp4`,
        outputAssetId: outputAsset.id,
        sha256: outputAsset.sha256,
        size: outputBytes.length,
        durationMs: 1000,
        width: 1280,
        height: 720,
        fps: 30,
        hasAudio: true,
      },
      createdAt: now + 2,
      updatedAt: now + 4,
      startedAt: now + 2,
      finishedAt: now + 4,
    });
    await writeFile(join(jobDirectory, `job${jobId.replaceAll("-", "")}.json`), `${JSON.stringify(job, null, 2)}\n`);
  }

  return {
    directory,
    project: patched.project,
    plan: succeeded,
    inputAsset,
    outputAsset,
    inputBytes,
    outputBytes,
    jobId,
  };
}

test("M0-01 播放器路径：Asset 优先，renderJob 仅保留历史信息，迁移无 job 仍可恢复", async () => {
  const original = await createSucceededProject("original", { withRenderJob: true });
  const originalView = await renderJobs.getEditPlanWithRenderState(original.directory, original.plan.id);
  assert.equal(originalView.plan.status, "succeeded");
  assert.equal(originalView.plan.renderJob?.status, "succeeded");
  assert.equal(originalView.plan.renderJob?.progress.percent, 100);
  assert.equal(originalView.plan.renderJob?.output.width, 1280);
  assert.equal(originalView.plan.renderJob?.output.fps, 30);
  assert.equal(originalView.plan.renderJob?.output.durationMs, 1000);
  assert.equal(originalView.plan.renderJob?.output.size, original.outputBytes.length);

  const withoutAssets = resolveEditPlanOutput(originalView.plan, {});
  assert.equal(withoutAssets.state, "error", "找不到 Asset 时应明确报错，而不是退回 job 路径");
  const originalAssets = assetMap(original.project);
  const fromAsset = resolveEditPlanOutput(originalView.plan, originalAssets);
  assert.equal(fromAsset.state, "available");
  if (fromAsset.state !== "available") throw new Error("应解析到派生 Asset");
  assert.equal(fromAsset.source, "asset");
  assert.equal(fromAsset.path, original.outputAsset.path);

  const conflictingJobPlan = {
    ...originalView.plan,
    renderJob: {
      ...originalView.plan.renderJob!,
      output: { ...originalView.plan.renderJob!.output, path: "assets/editing/stale-wrong.mp4" },
    },
  };
  const preferred = resolveEditPlanOutput(conflictingJobPlan, originalAssets);
  assert.equal(preferred.state, "available");
  if (preferred.state !== "available") throw new Error("应优先使用 Asset 路径");
  assert.equal(preferred.source, "asset");
  assert.equal(preferred.path, original.outputAsset.path, "renderJob.output.path 不应覆盖已登记 Asset");

  const migratedDirectory = join(dataDirectory, "workspaces", `original-migrated-${++sequence}`);
  await cp(original.directory, migratedDirectory, { recursive: true });
  const migratedView = await renderJobs.getEditPlanWithRenderState(migratedDirectory, original.plan.id);
  assert.equal(migratedView.plan.status, "succeeded");
  assert.equal(migratedView.plan.outputAssetId, original.outputAsset.id);
  assert.equal(migratedView.plan.renderJob, null);
  const migratedProject = (await project.getProjectState(migratedDirectory)).project!;
  const migratedResolution = resolveEditPlanOutput(migratedView.plan, assetMap(migratedProject));
  assert.equal(migratedResolution.state, "available");
  if (migratedResolution.state !== "available") throw new Error("迁移后应从 Asset 路径恢复");
  assert.equal(migratedResolution.source, "asset");
  assert.equal(migratedResolution.path, original.outputAsset.path);

  const verified = await loadVerifiedEditOutput(
    migratedView.plan,
    assetMap(migratedProject),
    async path => asArrayBuffer(await readFile(join(migratedDirectory, path))),
  );
  assert.equal(verified.state, "ready");
  if (verified.state !== "ready") throw new Error("迁移后文件与哈希应通过");
  assert.equal(verified.path, original.outputAsset.path);
  assert.equal(sha256(new Uint8Array(verified.bytes)), original.outputAsset.sha256);
  assert.equal(sha256(new Uint8Array(verified.bytes)), sha256(original.outputBytes));

  const fallback = resolveEditPlanOutput({
    ...originalView.plan,
    outputAssetId: undefined,
    renderJob: originalView.plan.renderJob,
  }, {});
  assert.equal(fallback.state, "available");
  if (fallback.state !== "available") throw new Error("旧记录应兼容 renderJob fallback");
  assert.equal(fallback.source, "renderJob");
  assert.equal(fallback.path, original.outputAsset.path);

  const missingAsset = resolveEditPlanOutput({
    ...migratedView.plan,
    outputAssetId: crypto.randomUUID(),
  }, assetMap(migratedProject));
  assert.equal(missingAsset.state, "error");
  if (missingAsset.state === "error") assert.equal(missingAsset.code, "EDIT_OUTPUT_ASSET_MISSING");

  const missingAll = resolveEditPlanOutput({ ...migratedView.plan, outputAssetId: undefined, renderJob: null }, {});
  assert.equal(missingAll.state, "error");
  if (missingAll.state === "error") assert.equal(missingAll.code, "EDIT_OUTPUT_ASSET_MISSING");
});

test("M0-01 安全：路径穿越、绝对路径、保留名与暂存目录均拒绝", () => {
  for (const path of [
    "../outside.mp4",
    "assets/../../outside.mp4",
    "/assets/output.mp4",
    "\\assets\\output.mp4",
    "C:/outside.mp4",
    "assets/output.mp4:stream",
    "assets/CON.mp4",
    "assets/trailing.",
    "assets/trailing ",
    "project.json",
    ".evideo-render/output.mp4",
    "",
  ]) {
    assert.equal(isSafeProjectRelativePath(path), false, `应拒绝路径：${path}`);
  }
  assert.equal(isSafeProjectRelativePath("assets/editing/成片 01.mp4"), true);

  const assets = {
    "asset-1": { id: "asset-1", kind: "video", path: "../secret.mp4", origin: "derived", sha256: "a".repeat(64) },
  };
  const resolution = resolveEditPlanOutput({
    status: "succeeded",
    outputAssetId: "asset-1",
  }, assets);
  assert.equal(resolution.state, "error");
  if (resolution.state === "error") assert.equal(resolution.code, "EDIT_OUTPUT_PATH_INVALID");
});

test("M0-01 完整性：文件不存在与 SHA-256 不一致均有明确错误且不产生已校验输出", async () => {
  const created = await createSucceededProject("integrity");
  const view = await renderJobs.getEditPlanWithRenderState(created.directory, created.plan.id);
  const assets = assetMap(created.project);
  const outputFile = join(created.directory, created.outputAsset.path);
  const read = async (path: string) => asArrayBuffer(await readFile(join(created.directory, path)));

  const ready = await loadVerifiedEditOutput(view.plan, assets, read, sha256Hex);
  assert.equal(ready.state, "ready");
  if (ready.state === "ready") {
    assert.equal(ready.path, created.outputAsset.path);
    assert.equal(await sha256Hex(ready.bytes), created.outputAsset.sha256);
  }

  const originalBytes = await readFile(outputFile);
  await writeFile(outputFile, Buffer.concat([originalBytes, Buffer.from("tampered")]));
  const mismatch = await loadVerifiedEditOutput(view.plan, assets, read, sha256Hex);
  assert.equal(mismatch.state, "error");
  if (mismatch.state === "error") {
    assert.equal(mismatch.code, "EDIT_OUTPUT_HASH_MISMATCH");
    assert.match(mismatch.message, /SHA-256 不一致/);
    assert.equal("bytes" in mismatch, false, "哈希不一致不得产出可播放或可另存的字节");
  }
  await writeFile(outputFile, originalBytes);

  await unlink(outputFile);
  let missing: unknown;
  try {
    await loadVerifiedEditOutput(view.plan, assets, read, sha256Hex);
  } catch (error) {
    missing = error;
  }
  assert.ok(missing instanceof Error);
  assert.equal((missing as NodeJS.ErrnoException).code, "ENOENT");
  const text = editOutputReadError({ response: { status: 404 }, message: "Request failed with status code 404" }, created.outputAsset.path);
  assert.match(text, /成片文件不存在/);
  assert.match(text, /不会自动重新渲染/);
});

async function startServer() {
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
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    base,
    close: () => new Promise<void>(resolvePromise => server.close(() => resolvePromise())),
  };
}

test("M0-01 HTTP：真实读取端点校验路径边界，文件缺失返回 404", async () => {
  const created = await createSucceededProject("http-read");
  const view = await renderJobs.getEditPlanWithRenderState(created.directory, created.plan.id);
  const assets = assetMap(created.project);
  const server = await startServer();
  const headers = { "x-toonflow-workspace": "1" };
  const readUrl = (path: string) => `${server.base}/api/workspaces/files/read?directory=${encodeURIComponent(created.directory)}&path=${encodeURIComponent(path)}`;
  const readViaHttp = async (path: string) => {
    const response = await fetch(readUrl(path), { headers });
    if (!response.ok) throw Object.assign(new Error(`Request failed with status code ${response.status}`), { response: { status: response.status } });
    return response.arrayBuffer();
  };
  try {
    const verified = await loadVerifiedEditOutput(view.plan, assets, readViaHttp, sha256Hex);
    assert.equal(verified.state, "ready");
    if (verified.state === "ready") {
      assert.equal(verified.path, created.outputAsset.path);
      assert.equal(await sha256Hex(verified.bytes), created.outputAsset.sha256);
    }

    const outsidePath = join(root, `outside-${sequence}.txt`);
    await writeFile(outsidePath, "outside-secret-must-not-be-read");
    for (const unsafe of [`../outside-${sequence}.txt`, outsidePath]) {
      const response = await fetch(readUrl(unsafe), { headers });
      assert.notEqual(response.status, 200);
      const text = await response.text();
      assert.equal(text.includes("outside-secret-must-not-be-read"), false);
    }

    await unlink(join(created.directory, created.outputAsset.path));
    await assert.rejects(
      () => loadVerifiedEditOutput(view.plan, assets, readViaHttp, sha256Hex),
      (error: any) => error?.response?.status === 404,
    );
    const failure = editOutputReadError({ response: { status: 404 }, message: "Request failed with status code 404" }, created.outputAsset.path);
    assert.match(failure, /成片文件不存在/);
  } finally {
    await server.close();
  }
});

test("M0-02 Creative Plan：仅 404 转为历史不可用；实际 200/500/断网保持区别，v1/v2 正常", async () => {
  const unavailable404 = classifyCreativePlanLoadError({
    message: "Request failed with status code 404",
    response: { status: 404, data: { code: 404, message: "创作计划不存在" } },
  });
  assert.equal(unavailable404.kind, "unavailable");
  assert.equal(unavailable404.message, creativePlanHistoryUnavailableMessage);

  const serverError = classifyCreativePlanLoadError({
    message: "Request failed with status code 500",
    response: { status: 500, data: { code: 500, message: "记录读取失败" } },
  });
  assert.equal(serverError.kind, "error");
  assert.match(serverError.message, /HTTP 500/);
  assert.match(serverError.message, /记录读取失败/);
  assert.notEqual(serverError.message, creativePlanHistoryUnavailableMessage);

  const networkError = classifyCreativePlanLoadError({ code: "ERR_NETWORK", message: "Network Error" });
  assert.equal(networkError.kind, "error");
  assert.match(networkError.message, /无法连接本机服务/);
  assert.match(networkError.message, /Network Error/);
  assert.notEqual(networkError.message, creativePlanHistoryUnavailableMessage);

  const { directory } = await newProject("creative-m0");
  const v1 = await creative.createPlan(directory, {
    title: "M0 单镜头旧计划",
    goal: "验证 v1 兼容",
    steps: [{ action: "localWrite", title: "写入说明", description: "仅合成说明", path: "outputs/m0.txt", content: "m0" }],
  }, "m0-v1.jsonl", crypto.randomUUID());
  const v2 = await creative.createPlanV2(directory, {
    title: "M0 多镜头计划",
    goal: "验证 v2 兼容",
    steps: [{
      key: "story",
      action: "writeStory",
      title: "写入故事",
      description: "仅创建计划，不执行",
      story: { title: "迁移后的工程内容" },
    }],
  }, "m0-v2.jsonl", crypto.randomUUID());
  assert.equal(v1.version, 1);
  assert.equal(v2.version, 2);

  const server = await startServer();
  const headers = { "x-toonflow-workspace": "1" };
  const url = (planId: string) => `${server.base}/api/creative/plans/get?directory=${encodeURIComponent(directory)}&planId=${planId}`;
  let closed = false;
  try {
    const responseV1 = await fetch(url(v1.id), { headers });
    assert.equal(responseV1.status, 200);
    const bodyV1 = await responseV1.json() as any;
    assert.equal(bodyV1.code, 200);
    assert.equal(bodyV1.data.id, v1.id);
    assert.equal(bodyV1.data.version, undefined);
    assert.equal(bodyV1.data.steps[0].action, "localWrite");

    const responseV2 = await fetch(url(v2.id), { headers });
    assert.equal(responseV2.status, 200);
    const bodyV2 = await responseV2.json() as any;
    assert.equal(bodyV2.code, 200);
    assert.equal(bodyV2.data.version, 2);
    assert.equal(bodyV2.data.projectId, (await project.getProjectState(directory)).project!.id);

    const missing = crypto.randomUUID();
    const response404 = await fetch(url(missing), { headers });
    assert.equal(response404.status, 404);
    const body404 = await response404.json() as any;
    assert.equal(body404.code, 404);
    const classified404 = classifyCreativePlanLoadError({ message: "Request failed with status code 404", response: { status: response404.status, data: body404 } });
    assert.equal(classified404.kind, "unavailable");
    assert.equal(classified404.message, creativePlanHistoryUnavailableMessage);

    const identity = process.platform === "win32" ? resolve(directory).toLowerCase() : resolve(directory);
    const workspaceHash = createHash("sha256").update(identity).digest("hex");
    const planFile = join(dataDirectory, "creativeRuns", `workspace${workspaceHash}`, `plan${v2.id.replaceAll("-", "")}.json`);
    const originalPlanText = await readFile(planFile, "utf8");
    await writeFile(planFile, "{ invalid-json");
    const response500 = await fetch(url(v2.id), { headers });
    assert.equal(response500.status, 500);
    const body500 = await response500.json() as any;
    assert.equal(body500.code, 500);
    const classified500 = classifyCreativePlanLoadError({ message: "Request failed with status code 500", response: { status: response500.status, data: body500 } });
    assert.equal(classified500.kind, "error");
    assert.match(classified500.message, /HTTP 500/);
    assert.notEqual(classified500.message, creativePlanHistoryUnavailableMessage);
    await writeFile(planFile, originalPlanText);
    const restored = await fetch(url(v2.id), { headers });
    assert.equal(restored.status, 200);

    await server.close();
    closed = true;
    let connectionFailure: unknown;
    try {
      await fetch(url(v2.id), { headers });
    } catch (error) {
      connectionFailure = error;
    }
    assert.ok(connectionFailure);
    const classifiedNetwork = classifyCreativePlanLoadError(connectionFailure);
    assert.equal(classifiedNetwork.kind, "error");
    assert.match(classifiedNetwork.message, /无法连接本机服务/);
    assert.notEqual(classifiedNetwork.message, creativePlanHistoryUnavailableMessage);
  } finally {
    if (!closed) await server.close();
  }
});

test("M0 回归：恢复读取不改 project.json、不新建 renderJob、不触发 FFmpeg 或模型任务", async () => {
  const created = await createSucceededProject("readonly-recovery");
  const projectFile = join(created.directory, "project.json");
  const beforeText = await readFile(projectFile, "utf8");
  const beforeRevision = created.project.revision;
  const jobDirectory = renderJobs.renderJobsDirectory(created.directory);
  assert.equal(existsSync(jobDirectory), false);
  assert.equal(existsSync(join(created.directory, ".evideo-render")), false);
  assert.equal(existsSync(join(dataDirectory, "ffmpeg")), false);
  assert.equal(existsSync(join(dataDirectory, "mediaTasks")), false);

  const view = await renderJobs.getEditPlanWithRenderState(created.directory, created.plan.id);
  assert.equal(view.plan.status, "succeeded");
  assert.equal(view.plan.renderJob, null);
  assert.equal(view.plan.outputAssetId, created.outputAsset.id);
  const state = await project.getProjectState(created.directory);
  assert.equal(state.project!.revision, beforeRevision);
  const assets = assetMap(state.project);
  const verified = await loadVerifiedEditOutput(view.plan, assets, async path => asArrayBuffer(await readFile(join(created.directory, path))), sha256Hex);
  assert.equal(verified.state, "ready");
  if (verified.state === "ready") assert.equal(await sha256Hex(verified.bytes), created.outputAsset.sha256);

  assert.equal(await readFile(projectFile, "utf8"), beforeText);
  assert.equal((await project.getProjectState(created.directory)).project!.revision, beforeRevision);
  assert.equal(existsSync(jobDirectory), false, "恢复不得伪造 renderJob");
  assert.equal(existsSync(join(created.directory, ".evideo-render")), false, "恢复不得启动或留下渲染暂存");
  assert.equal(existsSync(join(dataDirectory, "ffmpeg")), false, "恢复过程未配置或调用 FFmpeg");
  assert.equal(existsSync(join(dataDirectory, "mediaTasks")), false, "恢复过程未提交模型或媒体任务");
  assert.equal(projectSchema.projectSchemaVersion, 1);
});
