import { createHash } from "node:crypto";
import { dirname, join, relative, resolve } from "node:path";
import { lstat, mkdir, readFile, readdir, writeAtomic } from "@toonflow/file";
import { z } from "zod";
import conf from "@/utils/conf";
import { imageGenerationSchema, videoGenerationSchema } from "@/utils/media/schemas";
import * as mediaTasks from "@/utils/media/tasks";
import { currentIdentity } from "@/utils/multiTenant/context";
import { resolveWorkspacePath } from "@/utils/workspace/files";
import { resolveCreativePromptSkill } from "@/utils/creativePromptSkills";
import type { GeneratedMedia } from "@toonflow/tools-scaffold/runtime";
import type { CreativePlanView } from "@/types/creative";

const relativePath = z.string().min(1).max(2048).refine(
  path => !/^[\\/]|[:\u0000-\u001f]/.test(path)
    && path.split(/[\\/]/).every(part => part && part !== "." && part !== ".."),
  "路径必须是工作区内的相对路径，不能包含空路径段或 ..",
);

const baseStep = {
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(4000),
};

const localWriteStepSchema = z.strictObject({
  ...baseStep,
  action: z.literal("localWrite"),
  path: relativePath,
  content: z.string().max(200000),
});

const imageStepSchema = z.strictObject({
  ...baseStep,
  action: z.literal("generateImage"),
  request: imageGenerationSchema,
});

const videoRequestSchema = videoGenerationSchema
  .omit({ firstFrame: true, lastFrame: true })
  .extend({
    firstFrameFromStep: z.number().int().min(1).max(20).optional(),
    lastFrameFromStep: z.number().int().min(1).max(20).optional(),
  });

const videoStepSchema = z.strictObject({
  ...baseStep,
  action: z.literal("generateVideo"),
  request: videoRequestSchema,
});

const originalPromptSchema = z.string().trim().min(1).max(20000);
const promptSkillNameSchema = z.string().trim().min(1).max(64).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const promptProvenanceSchema = {
  originalPrompt: originalPromptSchema.optional(),
  promptSkill: promptSkillNameSchema.optional(),
};
const imageStepInputSchema = imageStepSchema.extend(promptProvenanceSchema);
const videoStepInputSchema = videoStepSchema.extend(promptProvenanceSchema);
const stepInputSchema = z.discriminatedUnion("action", [
  localWriteStepSchema,
  imageStepInputSchema,
  videoStepInputSchema,
]);

export const creativePlanInputSchema = z.strictObject({
  title: z.string().trim().min(1).max(120),
  goal: z.string().trim().min(1).max(4000),
  steps: z.array(stepInputSchema).min(1).max(12),
});

const stepStateSchema = z.enum(["pending", "running", "succeeded", "failed", "unknown", "interrupted"]);
const artifactSchema = z.strictObject({
  path: relativePath,
  mediaType: z.enum(["file", "image", "video"]),
  mimeType: z.string().max(256).optional(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
});
const adoptionSchema = z.strictObject({
  path: relativePath,
  mediaType: z.enum(["file", "image", "video"]),
  stepId: z.uuid(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  adoptedAt: z.number().int().nonnegative(),
});
const promptSkillRefSchema = z.strictObject({
  name: promptSkillNameSchema,
  scope: z.enum(["workspace", "global"]).optional(),
  vendor: z.string().trim().min(1).max(64).optional(),
  version: z.string().trim().min(1).max(64).optional(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
});

const stepRecordSchema = z.discriminatedUnion("action", [
  localWriteStepSchema,
  imageStepSchema,
  videoStepSchema,
]).and(z.object({
  id: z.uuid(),
  index: z.number().int().min(1).max(12),
  state: stepStateSchema,
  taskId: z.uuid().optional(),
  runId: z.uuid().optional(),
  artifacts: z.array(artifactSchema),
  error: z.string().max(8000).optional(),
  originalPrompt: originalPromptSchema.optional(),
  promptSkill: promptSkillRefSchema.optional(),
}));

const planRecordSchema = z.strictObject({
  version: z.literal(1),
  id: z.uuid(),
  sessionFile: z.string().regex(/^[\w-]+\.jsonl$/).optional(),
  sourceRunId: z.uuid().optional(),
  executionRunIds: z.array(z.uuid()).max(128).optional(),
  revision: z.number().int().positive(),
  title: z.string().min(1).max(120),
  goal: z.string().min(1).max(4000),
  status: z.enum(["proposed", "approved", "rejected", "running", "completed", "failed", "cancelled"]),
  steps: z.array(stepRecordSchema).min(1).max(12),
  approval: z.strictObject({
    revision: z.number().int().positive(),
    digest: z.string().regex(/^[a-f0-9]{64}$/),
    decidedAt: z.number().int().nonnegative(),
  }).optional(),
  adoptedPath: relativePath.optional(),
  adoptions: z.array(adoptionSchema).max(256).optional(),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
});

export type CreativePlan = z.infer<typeof planRecordSchema>;
export type CreativeStep = z.infer<typeof stepRecordSchema>;
export type CreativeArtifact = z.infer<typeof artifactSchema>;
export type CreativeAdoption = z.infer<typeof adoptionSchema>;
export function planView(plan: CreativePlan): CreativePlanView {
  return {
    id: plan.id,
    revision: plan.revision,
    title: plan.title,
    goal: plan.goal,
    status: plan.status,
    ...(plan.sourceRunId ? { sourceRunId: plan.sourceRunId } : {}),
    executionRunIds: plan.executionRunIds ?? [],
    ...(plan.approval ? { approvalRevision: plan.approval.revision } : {}),
    ...(plan.adoptedPath ? { adoptedPath: plan.adoptedPath } : {}),
    adoptions: (plan.adoptions ?? []).flatMap(adoption => {
      const step = plan.steps.find(item => item.id === adoption.stepId);
      return step ? [{ ...adoption, stepIndex: step.index }] : [];
    }),
    steps: plan.steps.map(step => {
      const input = step.action === "localWrite"
        ? { path: step.path, contentPreview: step.content.slice(0, 300), contentLength: step.content.length }
        : {
            providerId: step.request.providerId,
            modelId: step.request.modelId,
            promptPreview: step.request.prompt.slice(0, 300),
            promptLength: step.request.prompt.length,
            ...(step.originalPrompt !== undefined ? {
              originalPromptPreview: step.originalPrompt.slice(0, 300),
              originalPromptLength: step.originalPrompt.length,
            } : {}),
            ...(step.promptSkill ? { promptSkill: step.promptSkill } : {}),
            ...(step.action === "generateImage"
              ? { ratio: step.request.ratio, size: step.request.size }
              : {
                  ratio: step.request.ratio,
                  resolution: step.request.resolution,
                  duration: step.request.duration,
                  firstFrameFromStep: step.request.firstFrameFromStep,
                }),
          };
      return {
        id: step.id,
        index: step.index,
        action: step.action,
        title: step.title,
        description: step.description,
        state: step.state,
        ...(step.taskId ? { taskId: step.taskId } : {}),
        ...(step.runId ? { runId: step.runId } : {}),
        artifacts: step.artifacts,
        ...(step.error ? { error: step.error } : {}),
        input,
      };
    }),
  };
}

const editPlanSchema = z.strictObject({
  revision: z.number().int().positive(),
  title: z.string().trim().min(1).max(120),
  goal: z.string().trim().min(1).max(4000),
  steps: z.array(z.strictObject({
    id: z.uuid(),
    title: z.string().trim().min(1).max(120),
    description: z.string().trim().min(1).max(4000),
  })).min(1).max(12),
});

const confirmPlanSchema = z.strictObject({
  revision: z.number().int().positive(),
  decision: z.enum(["approve", "reject"]),
});

const operations = new Map<string, Promise<void>>();
const executingSteps = new Set<string>();

function stepKey(planId: string, stepId: string) {
  return `${planId}:${stepId}`;
}

function identity(value: string) {
  return process.platform === "win32" ? value.toLowerCase() : value;
}

function workspaceKey(cwd: string) {
  return createHash("sha256").update(identity(resolve(cwd))).digest("hex");
}

function planPath(cwd: string, planId: string) {
  z.uuid().parse(planId);
  return join(dirname(conf.path), "creativeRuns", `workspace${workspaceKey(cwd)}`, `plan${planId.replaceAll("-", "").toLowerCase()}.json`);
}

function sessionLockKey(cwd: string, sessionFile: string) {
  return `session:${workspaceKey(cwd)}:${sessionFile}`;
}

async function withSessionLock<T>(cwd: string, sessionFile: string | undefined, action: () => Promise<T>) {
  return sessionFile ? locked(sessionLockKey(cwd, sessionFile), action) : action();
}

function planDefinitionDigest(plan: CreativePlan) {
  return createHash("sha256").update(JSON.stringify({
    title: plan.title,
    goal: plan.goal,
    steps: plan.steps.map(step => {
      if (step.action === "localWrite") {
        return { id: step.id, title: step.title, description: step.description, action: step.action, path: step.path, content: step.content };
      }
      return {
        id: step.id, title: step.title, description: step.description, action: step.action, request: step.request,
        ...(step.originalPrompt !== undefined ? { originalPrompt: step.originalPrompt } : {}),
        ...(step.promptSkill ? { promptSkill: step.promptSkill } : {}),
      };
    }),
  })).digest("hex");
}

async function locked<T>(file: string, action: () => Promise<T>) {
  const previous = operations.get(file) ?? Promise.resolve();
  const next = previous.then(action);
  const tail = next.then(() => {}, () => {});
  operations.set(file, tail);
  try {
    return await next;
  } finally {
    if (operations.get(file) === tail) operations.delete(file);
  }
}

async function readPlan(cwd: string, planId: string) {
  const file = planPath(cwd, planId);
  try {
    const info = await lstat(file);
    if (!info.isFile() || info.isSymbolicLink()) throw Object.assign(new Error("创作计划记录无效"), { status: 403 });
    return planRecordSchema.parse(JSON.parse(await readFile(file, "utf8")));
  } catch (cause) {
    if ((cause as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw cause;
  }
}

async function writePlan(cwd: string, plan: CreativePlan) {
  const file = planPath(cwd, plan.id);
  await mkdir(dirname(file), { recursive: true, mode: 0o700 });
  const parsed = planRecordSchema.parse(plan);
  await writeAtomic(file, JSON.stringify(parsed));
  return parsed;
}

async function updatePlan(cwd: string, planId: string, expectedRevision: number | undefined, update: (plan: CreativePlan) => CreativePlan) {
  const file = planPath(cwd, planId);
  return locked(file, async () => {
    const current = await readPlan(cwd, planId);
    if (!current) throw Object.assign(new Error("创作计划不存在"), { status: 404 });
    if (expectedRevision !== undefined && current.revision !== expectedRevision) {
      throw Object.assign(new Error("计划已更新，请重新查看后再操作"), { status: 409 });
    }
    const next = update(structuredClone(current));
    next.revision = current.revision + 1;
    next.updatedAt = Date.now();
    return writePlan(cwd, next);
  });
}

function taskState(value: string): CreativeStep["state"] {
  if (value === "succeeded") return "succeeded";
  if (value === "failed" || value === "cancelled") return "failed";
  if (value === "unknown") return "unknown";
  if (value === "interrupted") return "interrupted";
  return "running";
}

async function refreshPlan(cwd: string, planId: string) {
  const file = planPath(cwd, planId);
  return locked(file, async () => {
    const plan = await readPlan(cwd, planId);
    if (!plan) throw Object.assign(new Error("创作计划不存在"), { status: 404 });
    if (plan.status !== "running" && !plan.steps.some(step => step.state === "unknown")) return plan;
    let changed = false;
    for (const step of plan.steps) {
      if (executingSteps.has(stepKey(plan.id, step.id))) continue;
      if ((step.state !== "running" && step.state !== "unknown") || !step.taskId || step.action === "localWrite") continue;
      const actor = currentIdentity();
      const task = await mediaTasks.status(cwd, [step.taskId], step.state === "unknown", actor).then(items => items[0]).catch(() => undefined);
      if (!task) {
        step.state = "interrupted";
        step.error ??= "上次媒体任务状态无法确认，不会自动重新提交";
        changed = true;
        continue;
      }
      const nextState = taskState(task.state);
      if (nextState !== step.state) {
        step.state = nextState;
        changed = true;
      }
      if (task.state === "succeeded" && task.result?.data?.length && !step.artifacts.length) {
        step.artifacts = await artifactsFromMedia(cwd, task.result.data);
        changed = true;
      }
      if (task.state === "unknown") {
        const message = task.result?.message || "外部任务状态未知，只查询原任务，不自动重新提交";
        if (step.error !== message) {
          step.error = message;
          changed = true;
        }
      }
    }
    for (const step of plan.steps) {
      if (step.state !== "running" || step.taskId || executingSteps.has(stepKey(plan.id, step.id))) continue;
      step.state = "interrupted";
      step.error ??= "上次本地操作已中断；为避免重复执行，不会自动重试";
      changed = true;
    }
    if (plan.steps.some(step => step.state === "unknown" || step.state === "failed" || step.state === "interrupted")) plan.status = "failed";
    else if (plan.steps.every(step => step.state === "succeeded")) plan.status = "completed";
    else plan.status = "running";
    if (!changed) return plan;
    plan.revision++;
    plan.updatedAt = Date.now();
    return writePlan(cwd, plan);
  });
}

export async function createPlan(cwd: string, input: unknown, sessionFile?: string, sourceRunId?: string) {
  const parsed = creativePlanInputSchema.parse(input);
  return withSessionLock(cwd, sessionFile, async () => {
    if (sessionFile) {
      for (const existing of await storedPlans(cwd)) {
        if (existing.sessionFile !== sessionFile) continue;
        if (existing.status === "running") throw Object.assign(new Error("当前对话已有执行中的创作计划，请等待其结束或处理异常后再提交新计划"), { status: 409 });
        if (existing.status === "proposed" || existing.status === "approved") {
          await updatePlan(cwd, existing.id, existing.revision, current => ({ ...current, status: "cancelled" }));
        }
      }
    }
    const now = Date.now();
    const steps: CreativePlan["steps"] = [];
    for (const [index, step] of parsed.steps.entries()) {
      const baseRecord = { id: crypto.randomUUID(), index: index + 1, state: "pending" as const, artifacts: [] };
      if (step.action === "localWrite") {
        steps.push({ ...step, ...baseRecord });
        continue;
      }
      const { originalPrompt, promptSkill: promptSkillName, ...definition } = step;
      let promptSkill: NonNullable<CreativePlan["steps"][number]["promptSkill"]> | undefined;
      if (promptSkillName) {
        if (!originalPrompt) {
          throw Object.assign(new Error("使用模型提示词规范时必须保留 originalPrompt（优化前的原始提示词）"), { status: 400 });
        }
        const skill = await resolveCreativePromptSkill(cwd, promptSkillName, {
          modelId: step.request.modelId,
          capability: step.action === "generateImage" ? "image" : "video",
        });
        promptSkill = {
          name: skill.name,
          scope: skill.scope,
          ...(skill.vendor ? { vendor: skill.vendor } : {}),
          ...(skill.version ? { version: skill.version } : {}),
          sha256: skill.sha256,
        };
      }
      steps.push({
        ...definition,
        ...baseRecord,
        ...(originalPrompt ? { originalPrompt } : {}),
        ...(promptSkill ? { promptSkill } : {}),
      });
    }
    const plan = planRecordSchema.parse({
      version: 1,
      id: crypto.randomUUID(),
      ...(sessionFile ? { sessionFile } : {}),
      ...(sourceRunId ? { sourceRunId } : {}),
      revision: 1,
      title: parsed.title,
      goal: parsed.goal,
      status: "proposed",
      steps,
      createdAt: now,
      updatedAt: now,
    });
    return writePlan(cwd, plan);
  });
}

export async function getPlan(cwd: string, planId: string) {
  const plan = await readPlan(cwd, planId);
  if (!plan) throw Object.assign(new Error("创作计划不存在"), { status: 404 });
  return plan.status === "running" || plan.steps.some(step => step.state === "unknown") ? refreshPlan(cwd, plan.id) : plan;
}

export async function listPlans(cwd: string) {
  const plans = await Promise.all((await storedPlans(cwd)).map(plan => getPlan(cwd, plan.id)));
  return plans.sort((left, right) => right.updatedAt - left.updatedAt);
}

async function storedPlans(cwd: string) {
  const directory = join(dirname(conf.path), "creativeRuns", `workspace${workspaceKey(cwd)}`);
  const entries = await readdir(directory).catch((cause: NodeJS.ErrnoException) => {
    if (cause.code === "ENOENT") return [] as string[];
    throw cause;
  });
  const plans: CreativePlan[] = [];
  for (const entry of entries) {
    if (!/^plan[a-f0-9]{32}\.json$/.test(entry)) continue;
    const planId = `${entry.slice(4, 12)}-${entry.slice(12, 16)}-${entry.slice(16, 20)}-${entry.slice(20, 24)}-${entry.slice(24, 36)}`;
    const plan = await readPlan(cwd, planId);
    if (plan) plans.push(plan);
  }
  return plans;
}

export async function hasCreativePlan(cwd: string, sessionFile: string) {
  return (await storedPlans(cwd)).some(plan => plan.sessionFile === sessionFile);
}

export async function savePlanEdits(cwd: string, planId: string, input: unknown) {
  const edits = editPlanSchema.parse(input);
  const initial = await readPlan(cwd, planId);
  if (!initial) throw Object.assign(new Error("创作计划不存在"), { status: 404 });
  return withSessionLock(cwd, initial.sessionFile, async () => {
    const plan = await getPlan(cwd, planId);
    if (plan.status !== "proposed") throw Object.assign(new Error("只有等待确认的计划可以修改"), { status: 409 });
    if (plan.revision !== edits.revision) throw Object.assign(new Error("计划已更新，请重新查看后再修改"), { status: 409 });
    const steps = new Map(edits.steps.map(step => [step.id, step]));
    if (steps.size !== edits.steps.length || edits.steps.length !== plan.steps.length
      || plan.steps.some(step => !steps.has(step.id))) {
      throw Object.assign(new Error("计划步骤已变化，请重新查看后再修改"), { status: 409 });
    }
    return updatePlan(cwd, planId, plan.revision, current => ({
      ...current,
      title: edits.title,
      goal: edits.goal,
      steps: current.steps.map(step => {
        const edit = steps.get(step.id)!;
        return { ...step, title: edit.title, description: edit.description };
      }),
    }));
  });
}

export async function confirmPlan(cwd: string, planId: string, input: unknown) {
  const confirmation = confirmPlanSchema.parse(input);
  const initial = await readPlan(cwd, planId);
  if (!initial) throw Object.assign(new Error("创作计划不存在"), { status: 404 });
  return withSessionLock(cwd, initial.sessionFile, async () => {
    const plan = await getPlan(cwd, planId);
    if (plan.status !== "proposed") throw Object.assign(new Error("该计划已经确认或结束"), { status: 409 });
    if (plan.revision !== confirmation.revision) throw Object.assign(new Error("计划已更新，请重新查看后确认"), { status: 409 });
    return updatePlan(cwd, planId, plan.revision, current => ({
      ...current,
      status: confirmation.decision === "approve" ? "approved" : "rejected",
      ...(confirmation.decision === "approve" ? {
        approval: {
          revision: confirmation.revision,
          digest: planDefinitionDigest(current),
          decidedAt: Date.now(),
        },
      } : { approval: undefined }),
    }));
  });
}

export async function beginStep(cwd: string, planId: string, stepId: string, runId: string) {
  const initial = await readPlan(cwd, planId);
  if (!initial) throw Object.assign(new Error("创作计划不存在"), { status: 404 });
  return withSessionLock(cwd, initial.sessionFile, async () => {
    const plan = await getPlan(cwd, planId);
    if (plan.status !== "approved" && plan.status !== "running") {
      throw Object.assign(new Error("计划尚未批准或已经结束，不能执行步骤"), { status: 403 });
    }
    if (!plan.approval || plan.approval.digest !== planDefinitionDigest(plan)) {
      throw Object.assign(new Error("计划内容与批准记录不一致，旧审批已经失效，请重新确认"), { status: 409 });
    }
    const step = plan.steps.find(item => item.id === stepId);
    if (!step) throw Object.assign(new Error("计划步骤不存在"), { status: 404 });
    if (step.state !== "pending") throw Object.assign(new Error("该步骤已经执行或正在恢复，不能重复执行"), { status: 409 });
    if (step.index > 1) {
      const previous = plan.steps.find(item => item.index === step.index - 1);
      if (!previous || previous.state !== "succeeded") throw Object.assign(new Error("前一步骤尚未完成"), { status: 409 });
    }
    const next = await updatePlan(cwd, planId, plan.revision, current => ({
      ...current,
      status: "running",
      executionRunIds: [...new Set([...(current.executionRunIds ?? []), runId])],
      steps: current.steps.map(item => item.id === stepId ? { ...item, state: "running", runId } : item),
    }));
    executingSteps.add(stepKey(planId, stepId));
    return { plan: next, step: next.steps.find(item => item.id === stepId)! };
  });
}

export async function attachTask(cwd: string, planId: string, stepId: string, taskId: string) {
  return updatePlan(cwd, planId, undefined, current => ({
    ...current,
    steps: current.steps.map(step => step.id === stepId ? { ...step, taskId } : step),
  }));
}

export async function finishStep(cwd: string, planId: string, stepId: string, result: {
  state: "succeeded" | "failed" | "unknown" | "interrupted";
  artifacts?: CreativeArtifact[];
  error?: string;
}) {
  try {
    return await updatePlan(cwd, planId, undefined, current => {
      const steps = current.steps.map(step => step.id === stepId
        ? { ...step, state: result.state, artifacts: result.artifacts ?? step.artifacts, error: result.error }
        : step);
      const status = steps.some(step => step.state === "unknown" || step.state === "failed" || step.state === "interrupted") ? "failed"
          : steps.every(step => step.state === "succeeded") ? "completed"
            : "running";
      return { ...current, status, steps };
    });
  } finally {
    executingSteps.delete(stepKey(planId, stepId));
  }
}

export async function adoptArtifact(cwd: string, planId: string, input: unknown) {
  const args = z.strictObject({ revision: z.number().int().positive(), path: relativePath }).parse(input);
  const plan = await getPlan(cwd, planId);
  if (plan.revision !== args.revision) throw Object.assign(new Error("计划已更新，请重新查看后再采用"), { status: 409 });
  const source = plan.steps.find(step => step.artifacts.some(artifact => artifact.path === args.path));
  const recorded = source?.artifacts.find(artifact => artifact.path === args.path);
  if (!source || !recorded) {
    throw Object.assign(new Error("该文件不属于此计划生成的产物"), { status: 400 });
  }
  const verifiedArtifact = await artifactForPath(cwd, recorded.path, recorded.mediaType, recorded.mimeType).catch(() => null);
  if (!verifiedArtifact || verifiedArtifact.sha256 !== recorded.sha256 || verifiedArtifact.path !== recorded.path) {
    throw Object.assign(new Error("产物文件已缺失或发生变化，不能继续采用"), { status: 409 });
  }
  return updatePlan(cwd, planId, plan.revision, current => ({
    ...current,
    adoptions: [
      ...(current.adoptions ?? []).filter(item => item.path !== recorded.path),
      {
        path: recorded.path,
        mediaType: recorded.mediaType,
        stepId: source.id,
        sha256: verifiedArtifact.sha256,
        adoptedAt: Date.now(),
      },
    ],
  }));
}

export async function artifactForPath(
  cwd: string,
  path: string,
  mediaType: "file" | "image" | "video",
  mimeType?: string,
): Promise<CreativeArtifact> {
  const { path: absolute } = await resolveWorkspacePath(cwd, path);
  const bytes = await readFile(absolute);
  return {
    path: relative(resolve(cwd), absolute).replaceAll("\\", "/"),
    mediaType,
    ...(mimeType ? { mimeType } : {}),
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
}

export function artifactsFromMedia(cwd: string, items: GeneratedMedia[]) {
  return Promise.all(items.map(item => artifactForPath(
    cwd,
    item.path,
    item.mediaType === "image" ? "image" : item.mediaType === "video" ? "video" : "file",
    item.mimeType,
  )));
}
