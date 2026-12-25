import { createHash } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { link, lstat, mkdir, readFile, readdir, rm, unlink, writeAtomic } from "@toonflow/file";
import { z } from "zod";
import conf from "@/utils/conf";
import { executeWorkspaceFfmpeg } from "@/utils/ffmpeg";
import { patchProject, type ProjectPatch } from "@/utils/project";
import { projectError, type EditPlanRecord } from "@/utils/project/schema";
import { compileEditPlan, renderFinalPath, renderStagingPath, renderStagingRoot } from "./compiler";
import { probeOutputFile } from "./mediaProbe";
import { prepareEditingFfmpeg } from "./ffmpegPolicy";
import { describeEditPlan, type EditPlanView } from "./schema";
import { findEditPlan, loadProject, retryOnConflict, verifyApprovedPlanInputs } from "./service";
import { requireServerProtectedOperation } from "@/utils/license";

export const renderJobStatuses = ["queued", "running", "interrupted", "finalizing", "succeeded", "failed", "cancelled"] as const;
export type RenderJobStatus = (typeof renderJobStatuses)[number];

const renderJobErrorSchema = z.strictObject({
  code: z.string().min(1).max(64),
  message: z.string().min(1).max(4000),
  details: z.string().max(8000).optional(),
  at: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
});

export const renderJobSchema = z.strictObject({
  version: z.literal(1),
  renderJobId: z.uuid(),
  projectId: z.uuid(),
  editPlanId: z.uuid(),
  planRevision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  planDigest: z.string().regex(/^[a-f0-9]{64}$/),
  inputProjectRevision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  status: z.enum(renderJobStatuses),
  plannedDurationMs: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  progress: z.strictObject({
    percent: z.number().nonnegative().max(100),
    updatedAt: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  }),
  output: z.strictObject({
    path: z.string().min(1).max(2048),
    stagingPath: z.string().min(1).max(2048),
    outputAssetId: z.uuid(),
    sha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
    size: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),
    durationMs: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),
    width: z.number().int().positive().max(100000).optional(),
    height: z.number().int().positive().max(100000).optional(),
    fps: z.number().positive().max(1000).optional(),
    hasAudio: z.boolean().optional(),
  }),
  error: renderJobErrorSchema.optional(),
  createdAt: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  updatedAt: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  startedAt: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),
  finishedAt: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),
});

export type RenderJobRecord = z.infer<typeof renderJobSchema>;
export type RenderJobView = RenderJobRecord;

type ActiveJob = { controller: AbortController; done: Promise<void>; cancelRequested: boolean };
type QueueItem = { directory: string; jobId: string };

const activeJobs = new Map<string, ActiveJob>();
const finalizingJobs = new Map<string, Promise<void>>();
const queue: QueueItem[] = [];
const busyWorkspaces = new Map<string, string>();
const startLocks = new Map<string, Promise<void>>();
const maxConcurrentJobs = 2;
let runningCount = 0;

function identity(value: string) {
  return process.platform === "win32" ? value.toLowerCase() : value;
}

function workspaceKey(directory: string) {
  return createHash("sha256").update(identity(resolve(directory))).digest("hex");
}

function jobKey(directory: string, jobId: string) {
  return `${workspaceKey(directory)}:${jobId}`;
}

export function renderJobsDirectory(directory: string) {
  return join(dirname(conf.path), "renderJobs", `workspace${workspaceKey(directory)}`);
}

function jobFilePath(directory: string, jobId: string) {
  return join(renderJobsDirectory(directory), `job${jobId.replaceAll("-", "").toLowerCase()}.json`);
}

function projectPath(directory: string, relativePath: string) {
  return join(resolve(directory), relativePath);
}

function serializeJob(job: RenderJobRecord) {
  return `${JSON.stringify(job, null, 2)}\n`;
}

async function writeJob(job: RenderJobRecord, file: string) {
  await mkdir(dirname(file), { recursive: true });
  await writeAtomic(file, serializeJob(renderJobSchema.parse(job)), { mode: 0o600 });
}

export async function readRenderJob(directory: string, jobId: string): Promise<RenderJobRecord | null> {
  const file = jobFilePath(directory, jobId);
  const bytes = await readFile(file).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  if (!bytes) return null;
  return renderJobSchema.parse(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)));
}

async function listJobFiles(directory: string) {
  const dir = renderJobsDirectory(directory);
  const names = await readdir(dir).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return [] as string[];
    throw error;
  });
  return names.filter(name => /^job[0-9a-f]{32}\.json$/.test(name)).sort().map(name => join(dir, name));
}

export async function listRenderJobs(directory: string, editPlanId?: string) {
  const jobs: RenderJobRecord[] = [];
  for (const file of await listJobFiles(directory)) {
    try {
      const job = renderJobSchema.parse(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await readFile(file))));
      if (!editPlanId || job.editPlanId === editPlanId) jobs.push(job);
    } catch {
      // 损坏的任务记录不阻断其它任务查询。
    }
  }
  return jobs.sort((left, right) => right.createdAt - left.createdAt);
}

const jobLocks = new Map<string, Promise<void>>();
async function withJobLock<T>(key: string, action: () => Promise<T>): Promise<T> {
  const previous = jobLocks.get(key) ?? Promise.resolve();
  const next = previous.then(action);
  const tail = next.then(() => {}, () => {});
  jobLocks.set(key, tail);
  try {
    return await next;
  } finally {
    if (jobLocks.get(key) === tail) jobLocks.delete(key);
  }
}

/** 同一计划的启动/重试请求串行化，并发重复点击只能产生一个活动任务。 */
async function withStartLock<T>(directory: string, planId: string, action: () => Promise<T>): Promise<T> {
  const key = `${workspaceKey(directory)}:${planId}`;
  const previous = startLocks.get(key) ?? Promise.resolve();
  const next = previous.then(action);
  const tail = next.then(() => {}, () => {});
  startLocks.set(key, tail);
  try {
    return await next;
  } finally {
    if (startLocks.get(key) === tail) startLocks.delete(key);
  }
}

/** 任务仍在进程内活动或被排队（等待工作区/全局并发额度）时，对账不得将其误判为中断。 */
function isTrackedInMemory(directory: string, jobId: string) {
  if (activeJobs.has(jobKey(directory, jobId))) return true;
  const workspace = workspaceKey(directory);
  return queue.some(item => item.jobId === jobId && workspaceKey(item.directory) === workspace);
}

async function mutateJob(directory: string, jobId: string, mutate: (job: RenderJobRecord) => RenderJobRecord | null) {
  return withJobLock(jobKey(directory, jobId), async () => {
    const job = await readRenderJob(directory, jobId);
    if (!job) return null;
    const next = mutate(structuredClone(job));
    if (!next) return job;
    await writeJob(next, jobFilePath(directory, jobId));
    return next;
  });
}

function errorRecord(code: string, message: string, details?: string) {
  return { code, message: message.slice(0, 4000), ...(details ? { details: details.slice(0, 8000) } : {}), at: Date.now() };
}

/** 将任务终态同步到 project.json 的计划状态；仅在计划仍指向本任务且定义未变时更新。 */
async function settlePlanFromJob(directory: string, job: RenderJobRecord, status: "failed" | "cancelled", error: { code: string; message: string; at: number }) {
  await retryOnConflict(async () => {
    const project = await loadProject(directory);
    const plan = (project.editPlans ?? []).find(item => item.id === job.editPlanId);
    if (!plan) return;
    if (plan.activeRenderJobId !== job.renderJobId || plan.status !== "rendering") return;
    if (plan.revision !== job.planRevision || plan.approval?.digest !== job.planDigest) return;
    // project.json 的 lastError 只允许 code/message/at；渲染细节（details/stderr）留在 renderJob，避免整条工程补丁因严格 schema 被拒。
    const planError = { code: error.code, message: error.message.slice(0, 4000), at: error.at };
    const next: EditPlanRecord = { ...plan, status, lastError: planError, updatedAt: Math.max(Date.now(), plan.updatedAt) };
    await patchProject(directory, project.revision, {
      editPlans: [{ planId: plan.id, expectedRevision: plan.revision, plan: next }],
    });
  });
}

function stagingAbsolute(directory: string, job: RenderJobRecord) {
  return projectPath(directory, job.output.stagingPath);
}

function finalAbsolute(directory: string, job: RenderJobRecord) {
  return projectPath(directory, job.output.path);
}

function assertInsideStaging(directory: string, job: RenderJobRecord) {
  const expected = resolve(directory, renderStagingRoot, job.renderJobId, "output.partial.mp4");
  if (resolve(stagingAbsolute(directory, job)) !== expected || job.output.stagingPath !== renderStagingPath(job.renderJobId)) {
    throw projectError("渲染暂存路径必须由系统生成且位于受控目录内", 400, "EDIT_RENDER_STAGING_INVALID");
  }
}

async function cleanupStaging(directory: string, job: RenderJobRecord) {
  try {
    assertInsideStaging(directory, job);
    await rm(stagingAbsolute(directory, job), { force: true }).catch(() => {});
    // 任务目录由系统生成且已通过 assertInsideStaging 校验；rm 删除目录必须显式 recursive。
    await rm(dirname(stagingAbsolute(directory, job)), { recursive: true, force: true }).catch(() => {});
  } catch {
    // 暂存清理失败不影响任务终态；残余文件位于内部目录且不会被导出或登记。
  }
}

function outputToleranceMs(fps: number) {
  return Math.max(50, Math.round(2000 / fps));
}

async function verifyPublishedOutput(directory: string, job: RenderJobRecord, plan: EditPlanRecord, candidatePath: string) {
  const probed = await probeOutputFile(directory, candidatePath);
  const tolerance = outputToleranceMs(plan.output.fps);
  if (probed.videoCodec !== "h264") throw projectError("输出视频编码不是 H.264", 422, "EDIT_OUTPUT_INVALID");
  if (probed.width !== plan.output.width || probed.height !== plan.output.height) {
    throw projectError("输出画幅与计划不一致", 422, "EDIT_OUTPUT_INVALID");
  }
  if (Math.abs(probed.fps - plan.output.fps) > 0.1) throw projectError("输出帧率与计划不一致", 422, "EDIT_OUTPUT_INVALID");
  if (!probed.hasAudio || probed.audioCodec !== "aac") throw projectError("输出缺少 AAC 音频流", 422, "EDIT_OUTPUT_INVALID");
  if (Math.abs(probed.durationMs - job.plannedDurationMs) > tolerance) {
    throw projectError(`输出时长 ${probed.durationMs} ms 与计划 ${job.plannedDurationMs} ms 偏差超过允许范围`, 422, "EDIT_OUTPUT_INVALID");
  }
  if (probed.size <= 0) throw projectError("输出文件为空", 422, "EDIT_OUTPUT_INVALID");
  return probed;
}

async function fileExists(path: string) {
  const info = await lstat(path).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  return !!info;
}

/** 发布暂存文件到最终路径：使用同卷硬链接独占创建，目标已存在时绝不覆盖。 */
async function publishStagingFile(directory: string, job: RenderJobRecord) {
  assertInsideStaging(directory, job);
  const staging = stagingAbsolute(directory, job);
  const final = finalAbsolute(directory, job);
  await mkdir(dirname(final), { recursive: true });
  const created = await link(staging, final).then(() => true).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "EEXIST") return false;
    throw projectError(`渲染输出发布失败：${error.message}`, 500, "EDIT_OUTPUT_PUBLISH_FAILED", error);
  });
  if (!created) {
    // 目标已存在：只有内容一致（同一次渲染恢复）才允许继续，否则拒绝覆盖。
    const [stageProbe, finalProbe] = await Promise.all([probeOutputFile(directory, job.output.stagingPath), probeOutputFile(directory, job.output.path)]);
    if (stageProbe.sha256 !== finalProbe.sha256) {
      throw projectError("最终输出路径已存在不同内容，不会覆盖已有文件", 409, "EDIT_OUTPUT_EXISTS");
    }
  }
  await unlink(staging).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
  });
  await rm(dirname(staging), { recursive: true, force: true }).catch(() => {});
}

/**
 * 收尾阶段：验证输出文件 -> 原子发布 -> 一次受保护 patchProject 登记 Asset 并提交计划成功。
 * 可重复调用（应用重启、登记失败后显式重试），不会重新渲染，也不会重复登记素材。
 */
export async function finalizeRenderJob(directory: string, jobId: string): Promise<RenderJobRecord> {
  // U4：收尾续跑（应用重启后的自动继续、显式重试）属于任务恢复，执行前必须重新检查授权。
  await requireServerProtectedOperation("editing.render.finalize");
  const key = jobKey(directory, jobId);
  const existing = finalizingJobs.get(key);
  if (existing) { await existing; return (await readRenderJob(directory, jobId))!; }
  const task = finalizeRenderJobInner(directory, jobId);
  const guard = task.then(() => {}, () => {});
  finalizingJobs.set(key, guard);
  try {
    return await task;
  } finally {
    if (finalizingJobs.get(key) === guard) finalizingJobs.delete(key);
  }
}

async function finalizeRenderJobInner(directory: string, jobId: string): Promise<RenderJobRecord> {
  let job = await readRenderJob(directory, jobId);
  if (!job) throw projectError("渲染任务不存在", 404, "EDIT_RENDER_NOT_FOUND");
  if (job.status === "succeeded") return job;
  if (job.status !== "finalizing" && job.status !== "running") {
    throw projectError("只有已完成的渲染任务可以收尾登记", 409, "EDIT_RENDER_STATE_INVALID");
  }
  if (job.status === "running") {
    job = (await mutateJob(directory, jobId, current => ({ ...current, status: "finalizing", updatedAt: Date.now(), progress: { percent: 100, updatedAt: Date.now() } })))!;
  }
  try {
    const project = await loadProject(directory);
    const plan = findEditPlan(project, job.editPlanId);
    if (plan.revision !== job.planRevision || plan.approval?.digest !== job.planDigest) {
      throw projectError("剪辑计划在渲染期间已变更或被重新审批，不会登记本次输出", 409, "EDIT_PLAN_CHANGED");
    }
    if (plan.status === "cancelled") throw projectError("剪辑计划已取消，不会登记本次输出", 409, "EDIT_PLAN_CANCELLED");
    if (plan.status === "succeeded" && plan.outputAssetId) {
      const done = await mutateJob(directory, jobId, current => ({
        ...current,
        status: "succeeded",
        finishedAt: current.finishedAt ?? Date.now(),
        updatedAt: Date.now(),
        progress: { percent: 100, updatedAt: Date.now() },
        error: undefined,
      }));
      return done!;
    }
    assertInsideStaging(directory, job);
    const staging = stagingAbsolute(directory, job);
    const final = finalAbsolute(directory, job);
    const hasStaging = await fileExists(staging);
    const hasFinal = await fileExists(final);
    if (!hasStaging && !hasFinal) {
      throw projectError("未找到渲染输出文件，无法完成收尾", 422, "EDIT_OUTPUT_MISSING");
    }
    let verified;
    if (hasStaging) {
      verified = await verifyPublishedOutput(directory, job, plan, job.output.stagingPath);
      if (hasFinal) {
        const existingFinal = await probeOutputFile(directory, job.output.path);
        if (existingFinal.sha256 !== verified.sha256) throw projectError("最终输出路径已存在不同内容，不会覆盖", 409, "EDIT_OUTPUT_EXISTS");
        await unlink(staging).catch(() => {});
      } else {
        await publishStagingFile(directory, job);
      }
    } else {
      verified = await verifyPublishedOutput(directory, job, plan, job.output.path);
    }
    const outputPatch = {
      sha256: verified.sha256,
      size: verified.size,
      durationMs: verified.durationMs,
      width: verified.width,
      height: verified.height,
      fps: verified.fps,
      hasAudio: verified.hasAudio,
    };
    job = (await mutateJob(directory, jobId, current => ({ ...current, output: { ...current.output, ...outputPatch }, updatedAt: Date.now() })))!;
    // 一次 patchProject 完成输出 Asset 登记与计划成功状态提交；冲突时只重试同一语义增量。
    const committed = await retryOnConflict(async () => {
      const latest = await loadProject(directory);
      const latestPlan = findEditPlan(latest, job!.editPlanId);
      if (latestPlan.revision !== job!.planRevision || latestPlan.approval?.digest !== job!.planDigest) {
        throw projectError("剪辑计划在提交时已变更或被重新审批，不会覆盖", 409, "EDIT_PLAN_CHANGED");
      }
      if (latestPlan.status === "cancelled") throw projectError("剪辑计划已取消，不会登记输出", 409, "EDIT_PLAN_CANCELLED");
      if (latestPlan.status === "succeeded" && latestPlan.outputAssetId) {
        if (latestPlan.outputAssetId !== job!.output.outputAssetId) {
          const outputAsset = latest.assets.find(asset => asset.id === latestPlan.outputAssetId);
          if (!outputAsset || outputAsset.sha256 !== job!.output.sha256) {
            throw projectError("剪辑计划已由其他输出完成，不会覆盖", 409, "EDIT_PLAN_OUTPUT_IMMUTABLE");
          }
        }
        return latestPlan.outputAssetId;
      }
      const existingAsset = latest.assets.find(asset => asset.path.toLowerCase() === job!.output.path.toLowerCase());
      if (existingAsset && existingAsset.sha256 !== job!.output.sha256) {
        throw projectError("输出路径已登记不同内容的素材，不会覆盖", 409, "EDIT_PLAN_OUTPUT_CONFLICT");
      }
      const assetId = existingAsset?.id ?? job!.output.outputAssetId;
      const enabledSourceIds = [...new Set(latestPlan.clips.filter(clip => clip.enabled).map(clip => clip.assetId))];
      const nextPlan: EditPlanRecord = {
        ...latestPlan,
        status: "succeeded",
        outputAssetId: assetId,
        updatedAt: Math.max(Date.now(), latestPlan.updatedAt),
      };
      delete (nextPlan as { lastError?: unknown }).lastError;
      const patch: ProjectPatch = {
        editPlans: [{ planId: latestPlan.id, expectedRevision: latestPlan.revision, plan: nextPlan }],
        ...(existingAsset ? {} : {
          adopt: {
            assetId,
            path: job!.output.path,
            origin: "derived" as const,
            derivedFrom: enabledSourceIds,
          },
        }),
      };
      const result = await patchProject(directory, latest.revision, patch);
      return result.assetId ?? assetId;
    });
    job = (await mutateJob(directory, jobId, current => ({
      ...current,
      status: "succeeded",
      finishedAt: Date.now(),
      updatedAt: Date.now(),
      progress: { percent: 100, updatedAt: Date.now() },
      output: { ...current.output, outputAssetId: committed, ...outputPatch },
      error: undefined,
    })))!;
    return job;
  } catch (error) {
    const knownCode = !!error && typeof error === "object" && "code" in error && typeof (error as { code?: unknown }).code === "string";
    const code = knownCode ? String((error as { code?: string }).code) : "EDIT_FINALIZE_FAILED";
    const message = error instanceof Error ? error.message : "输出验收或登记失败";
    // 工程版本冲突、工程暂时不可读属于可重试的收尾失败；输出损坏、计划已变等属于终态失败。
    const retryable = !knownCode || code === "PROJECT_REVISION_CONFLICT" || code === "EDIT_PLAN_CONFLICT" || code === "PROJECT_NOT_INITIALIZED";
    const terminal = !retryable;
    const next = await mutateJob(directory, jobId, current => ({
      ...current,
      status: terminal ? "failed" : "finalizing",
      error: errorRecord(code, message),
      updatedAt: Date.now(),
      ...(terminal ? { finishedAt: Date.now() } : {}),
    }));
    if (terminal) {
      await settlePlanFromJob(directory, job, "failed", errorRecord(code, message)).catch(() => {});
    }
    throw error;
  }
}

async function runJob(directory: string, jobId: string) {
  const key = jobKey(directory, jobId);
  const deferred = Promise.withResolvers<void>();
  const controller = new AbortController();
  const active: ActiveJob = { controller, done: deferred.promise, cancelRequested: false };
  activeJobs.set(key, active);
  let stagingCleanupAllowed = true;
  try {
    const initial = await readRenderJob(directory, jobId);
    if (!initial || initial.status !== "queued") return;
    // U4：排队任务在实际开始执行前再次检查授权（入队时已检查过一次，授权失效后不得继续执行）。
    await requireServerProtectedOperation("editing.render.run");
    // 排队期间用户可能已取消：只有磁盘上仍为 queued 时才允许进入 running，避免复活已取消任务。
    const started = await mutateJob(directory, jobId, current => current.status === "queued" ? ({
      ...current,
      status: "running",
      startedAt: Date.now(),
      updatedAt: Date.now(),
      progress: { percent: 0, updatedAt: Date.now() },
      error: undefined,
    }) : null);
    if (!started || started.status !== "running") return;
    const project = await loadProject(directory);
    const plan = findEditPlan(project, started.editPlanId);
    if (plan.revision !== started.planRevision || plan.approval?.digest !== started.planDigest || plan.status !== "rendering" || plan.activeRenderJobId !== jobId) {
      throw projectError("剪辑计划在渲染开始前已变更或取消", 409, "EDIT_PLAN_CHANGED");
    }
    assertInsideStaging(directory, started);
    await prepareEditingFfmpeg(directory, controller.signal);
    const compiled = compileEditPlan({ plan, inputs: plan.approval.inputs, outputPath: started.output.stagingPath });
    await mkdir(dirname(stagingAbsolute(directory, started)), { recursive: true });
    if (await fileExists(stagingAbsolute(directory, started))) {
      throw projectError("渲染暂存路径已存在，重试必须使用新的任务路径", 409, "EDIT_RENDER_STAGING_EXISTS");
    }
    let failure: { message?: string; code?: string } | undefined;
    let sawEnd = false;
    let timedOut = false;
    let lastProgressAt = 0;
    let stderrTail = "";
    const emit = (event: { event: string; args: unknown[] }) => {
      if (event.event === "progress") {
        const progress = event.args[0] as { percent?: number } | undefined;
        const percent = typeof progress?.percent === "number" && Number.isFinite(progress.percent)
          ? Math.min(100, Math.max(0, progress.percent))
          : 0;
        const now = Date.now();
        if (now - lastProgressAt >= 1000) {
          lastProgressAt = now;
          void mutateJob(directory, jobId, current => current.status === "running"
            ? { ...current, progress: { percent, updatedAt: now }, updatedAt: now }
            : null).catch(() => {});
        }
      } else if (event.event === "stderr") {
        const line = typeof event.args[0] === "string" ? event.args[0] : "";
        stderrTail = `${stderrTail}${line}\n`.slice(-4000);
      } else if (event.event === "end") {
        sawEnd = true;
      } else if (event.event === "error") {
        failure = event.args[0] as { message?: string; code?: string };
      }
    };
    const watchdog = setTimeout(() => {
      timedOut = true;
      controller.abort(new Error("渲染超时"));
    }, (compiled.timeoutSeconds + 15) * 1000);
    let thrown: unknown;
    try {
      await executeWorkspaceFfmpeg(directory, {
        directory,
        requestId: crypto.randomUUID(),
        options: compiled.options,
        calls: compiled.calls,
        operation: compiled.operation,
      }, emit, controller.signal);
    } catch (error) {
      thrown = error;
    } finally {
      clearTimeout(watchdog);
    }
    const now = Date.now();
    if (active.cancelRequested) {
      if (thrown) stagingCleanupAllowed = false;
      if (stagingCleanupAllowed) await cleanupStaging(directory, started);
      const cancelled = await mutateJob(directory, jobId, current => ({
        ...current,
        status: "cancelled",
        finishedAt: now,
        updatedAt: now,
        error: errorRecord("EDIT_RENDER_CANCELLED", "用户已取消渲染"),
      }));
      if (cancelled) await settlePlanFromJob(directory, cancelled, "cancelled", errorRecord("EDIT_RENDER_CANCELLED", "用户已取消渲染")).catch(() => {});
      return;
    }
    const workerExited = thrown instanceof Error && thrown.message.includes("工作线程已退出");
    if (thrown || failure || !sawEnd) {
      if (timedOut) {
        await cleanupStaging(directory, started);
        const error = errorRecord("EDIT_RENDER_TIMEOUT", "渲染超时，已终止 FFmpeg 进程");
        const failed = await mutateJob(directory, jobId, current => ({ ...current, status: "failed", finishedAt: now, updatedAt: now, error }));
        if (failed) await settlePlanFromJob(directory, failed, "failed", error).catch(() => {});
        return;
      }
      if (workerExited) {
        // Worker 线程退出不等于其 FFmpeg 子进程已退出：保留旧暂存证据，不删除、不复用。
        stagingCleanupAllowed = false;
        const error = errorRecord("EDIT_RENDER_INTERRUPTED", "渲染工作线程异常退出，需用户确认后重试", thrown instanceof Error ? thrown.message : undefined);
        const interrupted = await mutateJob(directory, jobId, current => ({
          ...current,
          status: "interrupted",
          finishedAt: now,
          updatedAt: now,
          error,
        }));
        if (interrupted) await settlePlanFromJob(directory, interrupted, "failed", error).catch(() => {});
        return;
      }
      await cleanupStaging(directory, started);
      const detail = [failure?.message, thrown instanceof Error ? thrown.message : undefined, stderrTail.trim() || undefined]
        .filter(Boolean).join("\n");
      const error = errorRecord(failure?.code ?? "EDIT_RENDER_FAILED", failure?.message ?? (thrown instanceof Error ? thrown.message : "FFmpeg 渲染失败"), detail);
      const failed = await mutateJob(directory, jobId, current => ({ ...current, status: "failed", finishedAt: now, updatedAt: now, error }));
      if (failed) await settlePlanFromJob(directory, failed, "failed", error).catch(() => {});
      return;
    }
    const finalizing = await mutateJob(directory, jobId, current => ({
      ...current,
      status: "finalizing",
      updatedAt: now,
      progress: { percent: 100, updatedAt: now },
    }));
    if (!finalizing) return;
    await finalizeRenderJob(directory, jobId).catch(() => {
      // 收尾失败已记录在任务记录中（保持 finalizing 可显式重试），这里不再向上抛出。
    });
  } catch (error) {
    if (active.cancelRequested) {
      // 取消发生在 FFmpeg 启动前（准备/能力探测阶段）：仍按用户取消收尾。
      const latest = await readRenderJob(directory, jobId).catch(() => null);
      if (latest) await cleanupStaging(directory, latest);
      const errorRecordValue = errorRecord("EDIT_RENDER_CANCELLED", "用户已取消渲染");
      const cancelled = await mutateJob(directory, jobId, current => current.status === "succeeded" || current.status === "cancelled"
        ? null
        : ({ ...current, status: "cancelled", finishedAt: Date.now(), updatedAt: Date.now(), error: errorRecordValue })).catch(() => null);
      if (cancelled?.status === "cancelled") await settlePlanFromJob(directory, cancelled, "cancelled", errorRecordValue).catch(() => {});
      return;
    }
    const code = error && typeof error === "object" && "code" in error ? String((error as { code?: unknown }).code) : "EDIT_RENDER_FAILED";
    const message = error instanceof Error ? error.message : "渲染任务失败";
    const now = Date.now();
    const failed = await mutateJob(directory, jobId, current => ({
      ...current,
      status: code === "EDIT_PLAN_CHANGED" ? "failed" : current.status === "queued" ? "failed" : "failed",
      finishedAt: now,
      updatedAt: now,
      error: errorRecord(code, message),
    })).catch(() => null);
    if (failed) await settlePlanFromJob(directory, failed, "failed", errorRecord(code, message)).catch(() => {});
  } finally {
    activeJobs.delete(key);
    deferred.resolve();
  }
}

function pumpQueue() {
  while (runningCount < maxConcurrentJobs) {
    const index = queue.findIndex(item => !busyWorkspaces.has(workspaceKey(item.directory)));
    if (index < 0) break;
    const item = queue.splice(index, 1)[0]!;
    const workspace = workspaceKey(item.directory);
    busyWorkspaces.set(workspace, item.jobId);
    runningCount++;
    void runJob(item.directory, item.jobId).catch(() => {}).finally(() => {
      runningCount--;
      if (busyWorkspaces.get(workspace) === item.jobId) busyWorkspaces.delete(workspace);
      pumpQueue();
    });
  }
}

function enqueue(directory: string, jobId: string) {
  const workspace = workspaceKey(directory);
  if (busyWorkspaces.get(workspace) === jobId || queue.some(item => workspaceKey(item.directory) === workspace && item.jobId === jobId)) return;
  queue.push({ directory, jobId });
  pumpQueue();
}

async function markPlanRendering(directory: string, job: RenderJobRecord) {
  return retryOnConflict(async () => {
    const project = await loadProject(directory);
    const plan = findEditPlan(project, job.editPlanId);
    if (plan.revision !== job.planRevision || plan.approval?.digest !== job.planDigest) {
      throw projectError("剪辑计划在启动渲染前已变更或被重新审批", 409, "EDIT_PLAN_CHANGED");
    }
    if (plan.status === "rendering" && plan.activeRenderJobId === job.renderJobId) return plan;
    if (plan.status !== "approved" && plan.status !== "failed") {
      throw projectError("只有已批准或失败的剪辑计划可以启动渲染", 409, "EDIT_PLAN_STATE_INVALID");
    }
    if (plan.status === "failed" && plan.activeRenderJobId && plan.activeRenderJobId !== job.renderJobId) {
      const previous = await readRenderJob(directory, plan.activeRenderJobId);
      if (previous && (previous.status === "queued" || previous.status === "running" || previous.status === "finalizing")) {
        throw projectError("该计划已有进行中的渲染任务", 409, "EDIT_RENDER_ACTIVE");
      }
    }
    const next: EditPlanRecord = { ...plan, status: "rendering", activeRenderJobId: job.renderJobId, updatedAt: Math.max(Date.now(), plan.updatedAt) };
    delete (next as { lastError?: unknown }).lastError;
    await patchProject(directory, project.revision, {
      editPlans: [{ planId: plan.id, expectedRevision: plan.revision, plan: next }],
    });
    return next;
  });
}

async function adjustPlanAfterStartFailure(directory: string, job: RenderJobRecord, error: unknown) {
  const message = error instanceof Error ? error.message : "启动渲染失败";
  const code = error && typeof error === "object" && "code" in error ? String((error as { code?: unknown }).code) : "EDIT_RENDER_START_FAILED";
  await mutateJob(directory, job.renderJobId, current => ({
    ...current,
    status: "failed",
    finishedAt: Date.now(),
    updatedAt: Date.now(),
    error: errorRecord(code, message),
  })).catch(() => {});
}

async function findActiveJobForPlan(directory: string, planId: string) {
  const jobs = await listRenderJobs(directory, planId);
  return jobs.find(job => job.status === "queued" || job.status === "running" || job.status === "finalizing");
}

export function startEditRender(directory: string, input: { planId: string; baseRevision?: number }) {
  return withStartLock(directory, input.planId, () => startEditRenderInner(directory, input));
}

async function startEditRenderInner(directory: string, input: { planId: string; baseRevision?: number }) {
  const project = await loadProject(directory);
  const plan = findEditPlan(project, input.planId);
  if (plan.status === "rendering") {
    const active = plan.activeRenderJobId ? await readRenderJob(directory, plan.activeRenderJobId) : await findActiveJobForPlan(directory, plan.id);
    if (active) return { projectRevision: project.revision, plan: describeEditPlan(plan), job: active };
    throw projectError("剪辑计划处于渲染状态但没有可查询的任务，请重试或重新审批", 409, "EDIT_RENDER_STATE_INVALID");
  }
  if (plan.status === "succeeded") throw projectError("剪辑计划已完成渲染，不允许重复执行", 409, "EDIT_PLAN_ALREADY_SUCCEEDED");
  if (plan.status === "failed") throw projectError("上次渲染失败或中断，请通过显式重试接口重新渲染", 409, "EDIT_RENDER_RETRY_REQUIRED");
  if (plan.status !== "approved") throw projectError("剪辑计划尚未经用户批准，不能渲染", 403, "EDIT_PLAN_NOT_APPROVED");
  const active = await findActiveJobForPlan(directory, plan.id);
  if (active) return { projectRevision: project.revision, plan: describeEditPlan(plan), job: active };
  await verifyApprovedPlanInputs(directory, project, plan);
  const approval = plan.approval!;
  const plannedDurationMs = [...plan.clips].filter(clip => clip.enabled).reduce((sum, clip) => sum + clip.sourceEndMs - clip.sourceStartMs, 0);
  if (plannedDurationMs <= 0) throw projectError("计划没有有效的启用片段", 422, "EDIT_PLAN_EMPTY");
  const jobId = crypto.randomUUID();
  const stagingPath = renderStagingPath(jobId);
  const outputPath = renderFinalPath(plan.id, jobId);
  compileEditPlan({ plan, inputs: approval.inputs, outputPath: stagingPath });
  const now = Date.now();
  const job = renderJobSchema.parse({
    version: 1,
    renderJobId: jobId,
    projectId: project.id,
    editPlanId: plan.id,
    planRevision: plan.revision,
    planDigest: approval.digest,
    inputProjectRevision: plan.inputProjectRevision ?? approval.revision,
    status: "queued",
    plannedDurationMs,
    progress: { percent: 0, updatedAt: now },
    output: { path: outputPath, stagingPath, outputAssetId: crypto.randomUUID() },
    createdAt: now,
    updatedAt: now,
  });
  await writeJob(job, jobFilePath(directory, jobId));
  try {
    await markPlanRendering(directory, job);
  } catch (error) {
    await adjustPlanAfterStartFailure(directory, job, error);
    throw error;
  }
  enqueue(directory, jobId);
  const latest = await loadProject(directory);
  const updatedPlan = findEditPlan(latest, plan.id);
  return { projectRevision: latest.revision, plan: describeEditPlan(updatedPlan), job };
}

export async function retryRenderJob(directory: string, input: { jobId: string }) {
  const initial = await readRenderJob(directory, input.jobId);
  if (!initial) throw projectError("渲染任务不存在", 404, "EDIT_RENDER_NOT_FOUND");
  return withStartLock(directory, initial.editPlanId, () => retryRenderJobInner(directory, input));
}

async function retryRenderJobInner(directory: string, input: { jobId: string }) {
  const previous = await readRenderJob(directory, input.jobId);
  if (!previous) throw projectError("渲染任务不存在", 404, "EDIT_RENDER_NOT_FOUND");
  if (previous.status === "finalizing") {
    const finalized = await finalizeRenderJob(directory, previous.renderJobId).catch(async error => {
      const latest = await readRenderJob(directory, previous.renderJobId);
      if (latest?.status === "finalizing") return latest;
      throw error;
    });
    return { job: finalized };
  }
  if (previous.status !== "interrupted" && previous.status !== "failed") {
    throw projectError("只有中断或失败的任务可以显式重试", 409, "EDIT_RENDER_STATE_INVALID");
  }
  return retryOnConflict(async () => {
    const project = await loadProject(directory);
    const plan = findEditPlan(project, previous.editPlanId);
    if (plan.revision !== previous.planRevision) throw projectError("计划定义已变化，请重新审批后再渲染", 409, "EDIT_PLAN_CHANGED");
    await verifyApprovedPlanInputs(directory, project, plan);
    if (plan.status === "rendering") {
      const active = plan.activeRenderJobId ? await readRenderJob(directory, plan.activeRenderJobId) : undefined;
      if (active && active.status !== "failed" && active.status !== "interrupted") throw projectError("该计划已有进行中的渲染任务", 409, "EDIT_RENDER_ACTIVE");
    }
    if (plan.status !== "failed" && plan.status !== "approved") {
      throw projectError("计划当前状态不允许重试渲染", 409, "EDIT_PLAN_STATE_INVALID");
    }
    const approval = plan.approval!;
    const plannedDurationMs = [...plan.clips].filter(clip => clip.enabled).reduce((sum, clip) => sum + clip.sourceEndMs - clip.sourceStartMs, 0);
    const jobId = crypto.randomUUID();
    const stagingPath = renderStagingPath(jobId);
    const outputPath = renderFinalPath(plan.id, jobId);
    compileEditPlan({ plan, inputs: approval.inputs, outputPath: stagingPath });
    const now = Date.now();
    const job = renderJobSchema.parse({
      version: 1,
      renderJobId: jobId,
      projectId: project.id,
      editPlanId: plan.id,
      planRevision: plan.revision,
      planDigest: approval.digest,
      inputProjectRevision: plan.inputProjectRevision ?? approval.revision,
      status: "queued",
      plannedDurationMs,
      progress: { percent: 0, updatedAt: now },
      output: { path: outputPath, stagingPath, outputAssetId: crypto.randomUUID() },
      createdAt: now,
      updatedAt: now,
    });
    await writeJob(job, jobFilePath(directory, jobId));
    try {
      await markPlanRendering(directory, job);
    } catch (error) {
      await adjustPlanAfterStartFailure(directory, job, error);
      throw error;
    }
    enqueue(directory, jobId);
    return { job };
  });
}

export async function cancelRenderJob(directory: string, jobId: string) {
  const job = await readRenderJob(directory, jobId);
  if (!job) throw projectError("渲染任务不存在", 404, "EDIT_RENDER_NOT_FOUND");
  if (job.status === "queued") {
    const index = queue.findIndex(item => item.jobId === jobId);
    if (index >= 0 && workspaceKey(queue[index]!.directory) === workspaceKey(directory)) queue.splice(index, 1);
    const error = errorRecord("EDIT_RENDER_CANCELLED", "用户已取消渲染");
    const cancelled = (await mutateJob(directory, jobId, current => ({
      ...current,
      status: "cancelled",
      finishedAt: Date.now(),
      updatedAt: Date.now(),
      error,
    })))!;
    await settlePlanFromJob(directory, cancelled, "cancelled", error).catch(() => {});
    return cancelled;
  }
  if (job.status === "running") {
    const active = activeJobs.get(jobKey(directory, jobId));
    if (!active) {
      const error = errorRecord("EDIT_RENDER_INTERRUPTED", "渲染进程状态无法确认，已转为中断，请确认后重试");
      const interrupted = (await mutateJob(directory, jobId, current => ({
        ...current,
        status: "interrupted",
        updatedAt: Date.now(),
        error,
      })))!;
      await settlePlanFromJob(directory, interrupted, "failed", error).catch(() => {});
      return interrupted;
    }
    active.cancelRequested = true;
    active.controller.abort(new Error("用户已取消渲染"));
    await active.done;
    return (await readRenderJob(directory, jobId))!;
  }
  if (job.status === "finalizing") throw projectError("任务正在验收和登记输出，不能取消", 409, "EDIT_RENDER_STATE_INVALID");
  if (job.status === "succeeded") throw projectError("任务已完成，不能取消", 409, "EDIT_RENDER_STATE_INVALID");
  return job;
}

export async function resolveFinalizing(directory: string, jobId: string) {
  const job = await readRenderJob(directory, jobId);
  if (job?.status === "finalizing") await finalizeRenderJob(directory, jobId).catch(() => {});
  return readRenderJob(directory, jobId);
}

/**
 * 惰性对账：应用重启或查询任务时调用。queued/running 且进程内无活动任务 -> interrupted，不自动重跑；
 * finalizing -> 自动继续文件验收、Asset 登记和工程提交（不重新渲染）。
 */
export async function reconcileRenderJobs(directory: string) {
  const jobs: RenderJobRecord[] = [];
  for (const file of await listJobFiles(directory)) {
    try {
      jobs.push(renderJobSchema.parse(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await readFile(file)))));
    } catch {
      continue;
    }
  }
  // U4：惰性对账会写回（中断标记）并可能自动续跑收尾，因此只在确有写回工作且授权有效时执行；
  // 受限状态下保持只读，直接返回持久化的任务列表（历史任务与结果仍可查看）。
  const needsWrite = jobs.some(job => {
    const key = jobKey(directory, job.renderJobId);
    if (job.status === "queued" || job.status === "running") return !isTrackedInMemory(directory, job.renderJobId);
    return job.status === "finalizing" && !finalizingJobs.has(key);
  });
  if (needsWrite) {
    try {
      await requireServerProtectedOperation("editing.render.reconcile");
    } catch {
      return listRenderJobs(directory);
    }
  }
  for (const job of jobs) {
    const key = jobKey(directory, job.renderJobId);
    if (job.status === "queued" || job.status === "running") {
      if (isTrackedInMemory(directory, job.renderJobId)) continue;
      const error = errorRecord("EDIT_RENDER_INTERRUPTED", "上次渲染在应用退出时中断，需用户确认后重试");
      const interrupted = await mutateJob(directory, job.renderJobId, current => {
        if (current.status !== "queued" && current.status !== "running") return null;
        return { ...current, status: "interrupted", updatedAt: Date.now(), error };
      });
      if (interrupted?.status === "interrupted") await settlePlanFromJob(directory, interrupted, "failed", error).catch(() => {});
    } else if (job.status === "finalizing" && !finalizingJobs.has(key)) {
      void finalizeRenderJob(directory, job.renderJobId).catch(() => {});
    }
  }
  return listRenderJobs(directory);
}

export async function getRenderJobState(directory: string, jobId: string) {
  await reconcileRenderJobs(directory);
  const job = await readRenderJob(directory, jobId);
  if (!job) throw projectError("渲染任务不存在", 404, "EDIT_RENDER_NOT_FOUND");
  return job;
}

export async function getEditPlanWithRenderState(directory: string, planId: string) {
  await reconcileRenderJobs(directory);
  const project = await loadProject(directory);
  const plan = findEditPlan(project, planId);
  let renderJob: RenderJobRecord | null = null;
  if (plan.activeRenderJobId) renderJob = await readRenderJob(directory, plan.activeRenderJobId);
  if (!renderJob) {
    const jobs = await listRenderJobs(directory, planId);
    renderJob = jobs[0] ?? null;
  }
  const view: EditPlanView & { renderJob: RenderJobRecord | null } = { ...describeEditPlan(plan), renderJob };
  return { projectRevision: project.revision, plan: view };
}

