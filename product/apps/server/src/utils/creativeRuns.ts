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
import { getProjectState, patchProject, type ProjectPatch, type ProjectPatchResult } from "@/utils/project";
import { isModelExecutionBlockedMessage, modelExecutionBlockedCode } from "../../../../packages/modelCatalog/controlledExecution";
import type { GeneratedMedia } from "@toonflow/tools-scaffold/runtime";
import type { CreativePlanView } from "@/types/creative";
import { requireServerProtectedOperation } from "@/utils/license";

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

const planV1RecordSchema = z.strictObject({
  version: z.literal(1),
  id: z.uuid(),
  sessionFile: z.string().regex(/^[\w-]+\.jsonl$/).optional(),
  sourceRunId: z.uuid().optional(),
  executionRunIds: z.array(z.uuid()).max(128).optional(),
  revision: z.number().int().positive(),
  // 用户可见的计划内容版本：只在用户修改计划内容时递增，与内部并发控制用的 revision 无关。
  contentVersion: z.number().int().positive().optional(),
  // 同一对话内新旧计划的替代关系：提交新计划会取消旧的待确认计划（生命周期不变，只记录关联）。
  supersedes: z.array(z.uuid()).max(64).optional(),
  supersededBy: z.uuid().optional(),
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

// ---- Creative Plan v2：多镜头创作计划 ----

const stepKeySchema = z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/, "步骤 key 只能包含字母、数字、下划线和连字符");
const v2ReferenceIds = z.array(z.uuid()).max(128).refine(values => new Set(values).size === values.length, "引用不能重复");
const v2StepStateSchema = z.enum(["pending", "running", "succeeded", "failed", "unknown", "interrupted", "blocked"]);
const v2StepResultSchema = z.strictObject({
  entityId: z.uuid().optional(),
  assetId: z.uuid().optional(),
  projectRevision: z.number().int().positive().optional(),
});

const v2CharacterFields = z.strictObject({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(8000).optional(),
  referenceAssetIds: v2ReferenceIds.optional(),
});
const v2SceneFields = z.strictObject({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(8000).optional(),
  referenceAssetIds: v2ReferenceIds.optional(),
});
const v2ShotFields = z.strictObject({
  order: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),
  sceneRef: z.string().trim().min(1).max(64).nullable().optional(),
  characterRefs: z.array(z.string().trim().min(1).max(64)).max(128).optional(),
  description: z.string().max(8000).optional(),
  outputAssetIds: v2ReferenceIds.optional(),
});
const v2PersistedShotFields = z.strictObject({
  order: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),
  sceneId: z.uuid().nullable().optional(),
  characterIds: v2ReferenceIds.optional(),
  description: z.string().max(8000).optional(),
  outputAssetIds: v2ReferenceIds.optional(),
});
const v2StoryFields = z.strictObject({
  title: z.string().max(200).optional(),
  synopsis: z.string().max(20000).optional(),
  script: z.string().max(2_000_000).optional(),
});
const v2VideoRequestInput = videoGenerationSchema
  .omit({ firstFrame: true, lastFrame: true })
  .extend({
    firstFrameFromStepKey: stepKeySchema.optional(),
    lastFrameFromStepKey: stepKeySchema.optional(),
  });
const v2VideoRequestRecord = videoGenerationSchema
  .omit({ firstFrame: true, lastFrame: true })
  .extend({
    firstFrameFromStepId: z.uuid().optional(),
    lastFrameFromStepId: z.uuid().optional(),
  });

const v2InputBase = { key: stepKeySchema, dependsOn: z.array(stepKeySchema).max(64).optional(), ...baseStep };
const v2WriteStoryInput = z.strictObject({
  ...v2InputBase,
  action: z.literal("writeStory"),
  story: v2StoryFields,
});
const v2WriteCharacterInput = z.strictObject({
  ...v2InputBase,
  action: z.literal("writeCharacter"),
  mode: z.enum(["create", "update"]),
  targetId: z.uuid().optional(),
  character: v2CharacterFields,
});
const v2WriteSceneInput = z.strictObject({
  ...v2InputBase,
  action: z.literal("writeScene"),
  mode: z.enum(["create", "update"]),
  targetId: z.uuid().optional(),
  scene: v2SceneFields,
});
const v2WriteShotInput = z.strictObject({
  ...v2InputBase,
  action: z.literal("writeShot"),
  mode: z.enum(["create", "update"]),
  targetId: z.uuid().optional(),
  shot: v2ShotFields,
});
const v2GenerateImageInput = z.strictObject({
  ...v2InputBase,
  action: z.literal("generateImage"),
  request: imageGenerationSchema,
  ...promptProvenanceSchema,
});
const v2GenerateVideoInput = z.strictObject({
  ...v2InputBase,
  action: z.literal("generateVideo"),
  request: v2VideoRequestInput,
  ...promptProvenanceSchema,
});
const v2AdoptMediaInput = z.strictObject({
  ...v2InputBase,
  action: z.literal("adoptMedia"),
  sourceStepKey: stepKeySchema,
  shotRef: z.string().trim().min(1).max(64).optional(),
});
const v2StepInputSchema = z.discriminatedUnion("action", [
  v2WriteStoryInput,
  v2WriteCharacterInput,
  v2WriteSceneInput,
  v2WriteShotInput,
  v2GenerateImageInput,
  v2GenerateVideoInput,
  v2AdoptMediaInput,
]);

export const creativePlanV2InputSchema = z.strictObject({
  title: z.string().trim().min(1).max(120),
  goal: z.string().trim().min(1).max(4000),
  userRequest: z.string().trim().min(1).max(20000).optional(),
  steps: z.array(v2StepInputSchema).min(1).max(64),
});

const v2RuntimeBase = {
  id: z.uuid(),
  index: z.number().int().min(1).max(64),
  key: stepKeySchema,
  title: baseStep.title,
  description: baseStep.description,
  dependsOn: z.array(z.uuid()).max(64),
  state: v2StepStateSchema,
  taskId: z.uuid().optional(),
  runId: z.uuid().optional(),
  artifacts: z.array(artifactSchema),
  error: z.string().max(8000).optional(),
  result: v2StepResultSchema.optional(),
};
const v2WriteStoryRecord = z.strictObject({
  ...v2RuntimeBase,
  action: z.literal("writeStory"),
  story: v2StoryFields,
  expected: v2StoryFields.optional(),
});
const v2WriteCharacterRecord = z.strictObject({
  ...v2RuntimeBase,
  action: z.literal("writeCharacter"),
  mode: z.enum(["create", "update"]),
  targetId: z.uuid(),
  character: v2CharacterFields,
  expected: v2CharacterFields.optional(),
});
const v2WriteSceneRecord = z.strictObject({
  ...v2RuntimeBase,
  action: z.literal("writeScene"),
  mode: z.enum(["create", "update"]),
  targetId: z.uuid(),
  scene: v2SceneFields,
  expected: v2SceneFields.optional(),
});
const v2WriteShotRecord = z.strictObject({
  ...v2RuntimeBase,
  action: z.literal("writeShot"),
  mode: z.enum(["create", "update"]),
  targetId: z.uuid(),
  shot: v2PersistedShotFields,
  expected: v2PersistedShotFields.optional(),
});
const v2GenerateImageRecord = z.strictObject({
  ...v2RuntimeBase,
  action: z.literal("generateImage"),
  request: imageGenerationSchema,
  originalPrompt: originalPromptSchema.optional(),
  promptSkill: promptSkillRefSchema.optional(),
});
const v2GenerateVideoRecord = z.strictObject({
  ...v2RuntimeBase,
  action: z.literal("generateVideo"),
  request: v2VideoRequestRecord,
  originalPrompt: originalPromptSchema.optional(),
  promptSkill: promptSkillRefSchema.optional(),
});
const v2AdoptMediaRecord = z.strictObject({
  ...v2RuntimeBase,
  action: z.literal("adoptMedia"),
  sourceStepId: z.uuid(),
  shotId: z.uuid().optional(),
  assetId: z.uuid(),
});
const v2StepRecordSchema = z.discriminatedUnion("action", [
  v2WriteStoryRecord,
  v2WriteCharacterRecord,
  v2WriteSceneRecord,
  v2WriteShotRecord,
  v2GenerateImageRecord,
  v2GenerateVideoRecord,
  v2AdoptMediaRecord,
]);

const planV2RecordSchema = z.strictObject({
  version: z.literal(2),
  id: z.uuid(),
  sessionFile: z.string().regex(/^[\w-]+\.jsonl$/).optional(),
  sourceRunId: z.uuid().optional(),
  executionRunIds: z.array(z.uuid()).max(128).optional(),
  revision: z.number().int().positive(),
  // 用户可见的计划内容版本：只在用户修改计划内容时递增，与内部并发控制用的 revision 无关。
  contentVersion: z.number().int().positive().optional(),
  // 同一对话内新旧计划的替代关系：提交新计划会取消旧的待确认计划（生命周期不变，只记录关联）。
  supersedes: z.array(z.uuid()).max(64).optional(),
  supersededBy: z.uuid().optional(),
  title: z.string().min(1).max(120),
  goal: z.string().min(1).max(4000),
  request: z.string().min(1).max(20000),
  projectId: z.uuid(),
  projectRevision: z.number().int().positive(),
  status: z.enum(["proposed", "approved", "rejected", "running", "completed", "failed", "cancelled"]),
  steps: z.array(v2StepRecordSchema).min(1).max(64),
  approval: z.strictObject({
    revision: z.number().int().positive(),
    digest: z.string().regex(/^[a-f0-9]{64}$/),
    decidedAt: z.number().int().nonnegative(),
  }).optional(),
  resolvedRefs: z.record(stepKeySchema, z.strictObject({ kind: z.enum(["character", "scene", "shot", "asset"]), id: z.uuid() })).optional(),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
});

export type CreativePlan = z.infer<typeof planV1RecordSchema>;
export type CreativeStep = z.infer<typeof stepRecordSchema>;
export type CreativePlanV2 = z.infer<typeof planV2RecordSchema>;
export type CreativeStepV2 = CreativePlanV2["steps"][number];
export type AnyCreativePlan = CreativePlan | CreativePlanV2;
export type CreativeStepState = CreativeStep["state"] | "blocked";
export type CreativeArtifact = z.infer<typeof artifactSchema>;
export type CreativeAdoption = z.infer<typeof adoptionSchema>;

export function planView(plan: AnyCreativePlan): CreativePlanView {
  if (plan.version === 2) return planV2View(plan);
  return {
    id: plan.id,
    revision: plan.revision,
    contentVersion: plan.contentVersion ?? 1,
    title: plan.title,
    goal: plan.goal,
    status: plan.status,
    ...(plan.sourceRunId ? { sourceRunId: plan.sourceRunId } : {}),
    executionRunIds: plan.executionRunIds ?? [],
    ...(plan.supersedes ? { supersedes: plan.supersedes } : {}),
    ...(plan.supersededBy ? { supersededBy: plan.supersededBy } : {}),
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
        ...(step.state === "failed" && isModelExecutionBlockedMessage(step.error) ? { blockedByPolicy: true } : {}),
        input,
      };
    }),
  };
}

function definedFields(value: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined));
}

function v2StepInputView(step: CreativeStepV2): Record<string, unknown> {
  switch (step.action) {
    case "writeStory": {
      const synopsis = step.story.synopsis ?? "";
      const script = step.story.script ?? "";
      return {
        kind: "story",
        title: step.story.title ?? "",
        synopsisPreview: synopsis.slice(0, 300),
        synopsisLength: synopsis.length,
        scriptLength: script.length,
      };
    }
    case "writeCharacter":
      return {
        mode: step.mode,
        name: step.character.name ?? "",
        descriptionPreview: (step.character.description ?? "").slice(0, 300),
        characterId: step.targetId,
      };
    case "writeScene":
      return {
        mode: step.mode,
        name: step.scene.name ?? "",
        descriptionPreview: (step.scene.description ?? "").slice(0, 300),
        sceneId: step.targetId,
      };
    case "writeShot":
      return {
        mode: step.mode,
        order: step.shot.order,
        sceneId: step.shot.sceneId ?? null,
        characterIds: step.shot.characterIds ?? [],
        descriptionPreview: (step.shot.description ?? "").slice(0, 300),
        shotId: step.targetId,
      };
    case "adoptMedia":
      return {
        sourceStepId: step.sourceStepId,
        ...(step.shotId ? { shotId: step.shotId } : {}),
        assetId: step.assetId,
      };
    case "generateImage":
    case "generateVideo": {
      const common = {
        providerId: step.request.providerId,
        modelId: step.request.modelId,
        promptPreview: step.request.prompt.slice(0, 300),
        promptLength: step.request.prompt.length,
        ...(step.originalPrompt !== undefined ? {
          originalPromptPreview: step.originalPrompt.slice(0, 300),
          originalPromptLength: step.originalPrompt.length,
        } : {}),
        ...(step.promptSkill ? { promptSkill: step.promptSkill } : {}),
      };
      if (step.action === "generateImage") {
        return { ...common, ratio: step.request.ratio, size: step.request.size };
      }
      return {
        ...common,
        ratio: step.request.ratio,
        resolution: step.request.resolution,
        duration: step.request.duration,
        ...(step.request.firstFrameFromStepId ? { firstFrameFromStepId: step.request.firstFrameFromStepId } : {}),
        ...(step.request.lastFrameFromStepId ? { lastFrameFromStepId: step.request.lastFrameFromStepId } : {}),
      };
    }
  }
}

function planV2View(plan: CreativePlanV2): CreativePlanView {
  return {
    id: plan.id,
    revision: plan.revision,
    contentVersion: plan.contentVersion ?? 1,
    version: 2,
    title: plan.title,
    goal: plan.goal,
    status: plan.status,
    ...(plan.sourceRunId ? { sourceRunId: plan.sourceRunId } : {}),
    executionRunIds: plan.executionRunIds ?? [],
    ...(plan.supersedes ? { supersedes: plan.supersedes } : {}),
    ...(plan.supersededBy ? { supersededBy: plan.supersededBy } : {}),
    ...(plan.approval ? { approvalRevision: plan.approval.revision } : {}),
    adoptions: [],
    projectId: plan.projectId,
    projectRevision: plan.projectRevision,
    request: plan.request,
    ...(plan.resolvedRefs ? { resolvedRefs: plan.resolvedRefs } : {}),
    steps: plan.steps.map(step => ({
      id: step.id,
      index: step.index,
      key: step.key,
      dependsOn: step.dependsOn,
      action: step.action,
      title: step.title,
      description: step.description,
      state: step.state,
      ...(step.taskId ? { taskId: step.taskId } : {}),
      ...(step.runId ? { runId: step.runId } : {}),
      artifacts: step.artifacts,
      ...(step.error ? { error: step.error } : {}),
      ...(step.state === "failed" && isModelExecutionBlockedMessage(step.error) ? { blockedByPolicy: true } : {}),
      ...(step.result ? { result: step.result } : {}),
      input: v2StepInputView(step),
    })),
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
  })).min(1).max(64),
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

function planDefinitionDigest(plan: AnyCreativePlan) {
  if (plan.version === 2) {
    return createHash("sha256").update(JSON.stringify({
      version: 2,
      title: plan.title,
      goal: plan.goal,
      request: plan.request,
      projectId: plan.projectId,
      projectRevision: plan.projectRevision,
      steps: plan.steps.map(step => {
        const { state: _state, runId: _runId, artifacts: _artifacts, error: _error, result: _result, ...definition } = step;
        return definition;
      }),
    })).digest("hex");
  }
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
    const raw = JSON.parse(await readFile(file, "utf8")) as unknown;
    const version = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>).version : undefined;
    if (version === 1) return planV1RecordSchema.parse(raw);
    if (version === 2) return planV2RecordSchema.parse(raw);
    throw Object.assign(
      new Error(version === undefined ? "创作计划缺少 version 标记，无法读取" : `不支持的创作计划版本 ${String(version)}，不会静默改写`),
      { status: 422, code: "CREATIVE_PLAN_VERSION_UNSUPPORTED" },
    );
  } catch (cause) {
    if ((cause as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw cause;
  }
}

async function writePlan(cwd: string, plan: AnyCreativePlan) {
  const file = planPath(cwd, plan.id);
  await mkdir(dirname(file), { recursive: true, mode: 0o700 });
  const parsed = plan.version === 1 ? planV1RecordSchema.parse(plan) : planV2RecordSchema.parse(plan);
  await writeAtomic(file, JSON.stringify(parsed));
  return parsed;
}

async function updatePlan(cwd: string, planId: string, expectedRevision: number | undefined, update: (plan: AnyCreativePlan) => AnyCreativePlan) {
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

function blockV2Dependents(steps: CreativeStepV2[]) {
  let changed = false;
  const byId = new Map(steps.map(step => [step.id, step]));
  for (let pass = 0; pass < steps.length; pass++) {
    let passChanged = false;
    for (const step of steps) {
      if (step.state !== "pending") continue;
      const deps = step.dependsOn.map(id => byId.get(id));
      if (deps.some(dep => !dep)) {
        step.state = "blocked";
        step.error = "依赖步骤不存在或已丢失";
        passChanged = changed = true;
        continue;
      }
      if (deps.some(dep => dep && ["failed", "unknown", "interrupted", "blocked"].includes(dep.state))) {
        step.state = "blocked";
        step.error = "依赖步骤未成功，暂不能执行";
        passChanged = changed = true;
      }
    }
    if (!passChanged) break;
  }
  return changed;
}

function v2PlanStatus(steps: CreativeStepV2[]): CreativePlanV2["status"] {
  if (steps.every(step => step.state === "succeeded")) return "completed";
  if (steps.some(step => step.state === "pending" || step.state === "running")) return "running";
  return "failed";
}

async function refreshPlanV2Record(cwd: string, plan: CreativePlanV2) {
  let changed = false;
  for (const step of plan.steps) {
    if (executingSteps.has(stepKey(plan.id, step.id))) continue;
    if (step.state !== "running" && step.state !== "unknown") continue;
    if (step.action !== "generateImage" && step.action !== "generateVideo") {
      if (step.state === "running") {
        step.state = "interrupted";
        step.error ??= "上次本地操作已中断；为避免重复执行，不会自动重试";
        changed = true;
      }
      continue;
    }
    if (!step.taskId) {
      step.state = "interrupted";
      step.error ??= "上次媒体任务状态无法确认，不会自动重新提交";
      changed = true;
      continue;
    }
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
    } else if (nextState === "interrupted" || nextState === "failed") {
      const message = task.result?.message || "媒体任务未成功完成，不会自动重新提交";
      if (step.error !== message) {
        step.error = message;
        changed = true;
      }
    }
  }
  if (blockV2Dependents(plan.steps)) changed = true;
  const status = v2PlanStatus(plan.steps);
  if (status !== plan.status) {
    plan.status = status;
    changed = true;
  }
  if (!changed) return plan;
  plan.revision++;
  plan.updatedAt = Date.now();
  return writePlan(cwd, plan);
}

async function refreshPlan(cwd: string, planId: string) {
  const file = planPath(cwd, planId);
  return locked(file, async () => {
    const plan = await readPlan(cwd, planId);
    if (!plan) throw Object.assign(new Error("创作计划不存在"), { status: 404 });
    if (plan.status !== "running" && !plan.steps.some(step => step.state === "unknown")) return plan;
    if (plan.version === 2) return refreshPlanV2Record(cwd, plan);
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
    const planId = crypto.randomUUID();
    const superseded: string[] = [];
    if (sessionFile) {
      for (const existing of await storedPlans(cwd)) {
        if (existing.sessionFile !== sessionFile) continue;
        if (existing.status === "running") throw Object.assign(new Error("当前对话已有执行中的创作计划，请等待其结束或处理异常后再提交新计划"), { status: 409 });
        if (existing.status === "proposed" || existing.status === "approved") {
          await updatePlan(cwd, existing.id, existing.revision, current => ({ ...current, status: "cancelled", supersededBy: planId }));
          superseded.push(existing.id);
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
    const plan = planV1RecordSchema.parse({
      version: 1,
      id: planId,
      ...(sessionFile ? { sessionFile } : {}),
      ...(sourceRunId ? { sourceRunId } : {}),
      revision: 1,
      ...(superseded.length ? { supersedes: superseded } : {}),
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
  return plan.status === "running" || plan.steps.some(step => step.state === "unknown")
    ? refreshPlan(cwd, plan.id)
    : plan;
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
  const plans: AnyCreativePlan[] = [];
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
      // 用户可见的内容版本只跟随“用户修改计划内容”递增；确认、拒绝、执行推进只增加内部 revision。
      contentVersion: (current.contentVersion ?? 1) + 1,
      title: edits.title,
      goal: edits.goal,
      steps: current.steps.map(step => {
        const edit = steps.get(step.id)!;
        return { ...step, title: edit.title, description: edit.description };
      }),
    } as unknown as AnyCreativePlan));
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
    if (plan.version === 2) {
      const step = plan.steps.find(item => item.id === stepId);
      if (!step) throw Object.assign(new Error("计划步骤不存在"), { status: 404 });
      if (step.state !== "pending") {
        throw Object.assign(new Error(step.state === "blocked"
          ? (step.error || "该步骤依赖的步骤未成功，已被阻塞")
          : "该步骤已经执行或正在恢复，不能重复执行"), { status: 409 });
      }
      const byId = new Map(plan.steps.map(item => [item.id, item]));
      for (const dependencyId of step.dependsOn) {
        const dependency = byId.get(dependencyId);
        if (!dependency || dependency.state !== "succeeded") {
          throw Object.assign(new Error("依赖步骤尚未完成，不能提前执行"), { status: 409, code: "CREATIVE_DEPENDENCY_PENDING" });
        }
      }
    } else {
      const step = plan.steps.find(item => item.id === stepId);
      if (!step) throw Object.assign(new Error("计划步骤不存在"), { status: 404 });
      if (step.state !== "pending") throw Object.assign(new Error("该步骤已经执行或正在恢复，不能重复执行"), { status: 409 });
      if (step.index > 1) {
        const previous = plan.steps.find(item => item.index === step.index - 1);
        if (!previous || previous.state !== "succeeded") throw Object.assign(new Error("前一步骤尚未完成"), { status: 409 });
      }
    }
    const next = await updatePlan(cwd, planId, plan.revision, current => ({
      ...current,
      status: "running",
      executionRunIds: [...new Set([...(current.executionRunIds ?? []), runId])],
      steps: current.steps.map(item => item.id === stepId ? { ...item, state: "running", runId } : item),
    } as unknown as AnyCreativePlan));
    executingSteps.add(stepKey(planId, stepId));
    return { plan: next, step: next.steps.find(item => item.id === stepId)! };
  });
}

export async function attachTask(cwd: string, planId: string, stepId: string, taskId: string) {
  return updatePlan(cwd, planId, undefined, current => ({
    ...current,
    steps: current.steps.map(step => step.id === stepId ? { ...step, taskId } : step),
  } as unknown as AnyCreativePlan));
}

export async function finishStep(cwd: string, planId: string, stepId: string, result: {
  state: CreativeStepState;
  artifacts?: CreativeArtifact[];
  error?: string;
  result?: { entityId?: string; assetId?: string; projectRevision?: number };
  resolvedRef?: { key: string; kind: "character" | "scene" | "shot" | "asset"; id: string };
}) {
  try {
    return await updatePlan(cwd, planId, undefined, current => {
      if (current.version === 2) {
        const steps = current.steps.map(step => step.id === stepId
          ? {
              ...step,
              state: result.state,
              artifacts: result.artifacts ?? step.artifacts,
              error: result.error,
              ...(result.result ? { result: result.result } : {}),
            }
          : step) as CreativePlanV2["steps"];
        blockV2Dependents(steps);
        return {
          ...current,
          status: v2PlanStatus(steps),
          steps,
          ...(result.resolvedRef ? {
            resolvedRefs: {
              ...(current.resolvedRefs ?? {}),
              [result.resolvedRef.key]: { kind: result.resolvedRef.kind, id: result.resolvedRef.id },
            },
          } : {}),
        };
      }
      const steps = current.steps.map(step => step.id === stepId
        ? { ...step, state: result.state as CreativeStep["state"], artifacts: result.artifacts ?? step.artifacts, error: result.error }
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
  if (plan.version === 2) {
    throw Object.assign(new Error("多镜头创作计划通过 adoptMedia 步骤登记素材，不支持旧的单产物采用接口"), { status: 400 });
  }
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
  return updatePlan(cwd, planId, plan.revision, current => {
    if (current.version !== 1) {
      throw Object.assign(new Error("多镜头创作计划不支持旧的单产物采用接口"), { status: 400 });
    }
    return {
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
    };
  });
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

// ---- Creative Plan v2：创建、执行、恢复 ----

const uuidLike = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function expectedSnapshot(source: Record<string, unknown>, fields: Record<string, unknown>) {
  const expected: Record<string, unknown> = {};
  for (const key of Object.keys(fields)) {
    if (fields[key] !== undefined) expected[key] = structuredClone(source[key]);
  }
  return expected;
}

export async function createPlanV2(cwd: string, input: unknown, sessionFile?: string, sourceRunId?: string): Promise<CreativePlanV2> {
  const parsed = creativePlanV2InputSchema.parse(input);
  const state = await getProjectState(cwd);
  if (!state.initialized) {
    throw Object.assign(new Error("创建多镜头创作计划前需要先初始化统一创作工程 project.json"), { status: 409, code: "PROJECT_NOT_INITIALIZED" });
  }
  const project = state.project;
  const projectShots = project.shots;
  return withSessionLock(cwd, sessionFile, async () => {
    const planId = crypto.randomUUID();
    const superseded: string[] = [];
    if (sessionFile) {
      for (const existing of await storedPlans(cwd)) {
        if (existing.sessionFile !== sessionFile) continue;
        if (existing.status === "running") throw Object.assign(new Error("当前对话已有执行中的创作计划，请等待其结束或处理异常后再提交新计划"), { status: 409 });
        if (existing.status === "proposed" || existing.status === "approved") {
          await updatePlan(cwd, existing.id, existing.revision, current => ({ ...current, status: "cancelled", supersededBy: planId }));
          superseded.push(existing.id);
        }
      }
    }
    const inputs = parsed.steps;
    const byKey = new Map(inputs.map(step => [step.key, step]));
    if (byKey.size !== inputs.length) throw Object.assign(new Error("计划步骤 key 不能重复"), { status: 400 });
    const dependsOnKeys = new Map<string, string[]>();
    for (const step of inputs) {
      const deps = [...new Set(step.dependsOn ?? [])];
      if (deps.includes(step.key)) throw Object.assign(new Error(`步骤 ${step.key} 不能依赖自身`), { status: 400 });
      for (const dep of deps) {
        if (!byKey.has(dep)) throw Object.assign(new Error(`步骤 ${step.key} 依赖了不存在的步骤 ${dep}`), { status: 400 });
      }
      dependsOnKeys.set(step.key, deps);
    }
    const visiting = new Set<string>();
    const visited = new Set<string>();
    const visit = (key: string): void => {
      if (visiting.has(key)) throw Object.assign(new Error("计划步骤依赖不能形成循环"), { status: 400 });
      if (visited.has(key)) return;
      visiting.add(key);
      for (const dep of dependsOnKeys.get(key) ?? []) visit(dep);
      visiting.delete(key);
      visited.add(key);
    };
    for (const step of inputs) visit(step.key);
    const closureCache = new Map<string, Set<string>>();
    const closure = (key: string): Set<string> => {
      const cached = closureCache.get(key);
      if (cached) return cached;
      const result = new Set<string>();
      for (const dep of dependsOnKeys.get(key) ?? []) {
        result.add(dep);
        for (const item of closure(dep)) result.add(item);
      }
      closureCache.set(key, result);
      return result;
    };
    // 预分配稳定工程对象 ID、素材 ID 与媒体任务 ID，执行重放时保持幂等。
    const assigned = new Map<string, { stepId: string; targetId?: string; assetId?: string; taskId?: string }>();
    for (const step of inputs) {
      const entry: { stepId: string; targetId?: string; assetId?: string; taskId?: string } = { stepId: crypto.randomUUID() };
      if (step.action === "writeCharacter" || step.action === "writeScene" || step.action === "writeShot") {
        if (step.mode === "update") {
          if (!step.targetId) throw Object.assign(new Error("更新已有对象的步骤必须提供 targetId"), { status: 400 });
          entry.targetId = step.targetId;
        } else {
          entry.targetId = step.targetId ?? crypto.randomUUID();
        }
      }
      if (step.action === "adoptMedia") entry.assetId = crypto.randomUUID();
      if (step.action === "generateImage" || step.action === "generateVideo") entry.taskId = crypto.randomUUID();
      assigned.set(step.key, entry);
    }
    // 工程 schema 要求同一工程内镜头 order 唯一；在创建计划时即校验，避免生成注定无法写入的计划。
    const plannedShotOrders = new Map<number, string>();
    const assertShotOrderAvailable = (ownerKey: string, selfId: string | undefined, order: number) => {
      const existing = projectShots.find(item => item.order === order);
      if (existing && existing.id !== selfId) {
        throw Object.assign(
          new Error(`镜头步骤 ${ownerKey} 的 order ${order} 与工程中已有镜头重复；同一工程的镜头顺序必须唯一`),
          { status: 409, code: "SHOT_ORDER_CONFLICT" },
        );
      }
      const plannedBy = plannedShotOrders.get(order);
      if (plannedBy !== undefined && plannedBy !== ownerKey) {
        throw Object.assign(
          new Error(`镜头步骤 ${ownerKey} 的 order ${order} 与计划内步骤 ${plannedBy} 重复；同一工程的镜头顺序必须唯一`),
          { status: 400, code: "SHOT_ORDER_CONFLICT" },
        );
      }
    };
    const resolveReference = (owner: string, value: string, expectedAction: "writeCharacter" | "writeScene" | "writeShot", label: string): string => {
      if (uuidLike.test(value)) return value;
      const target = byKey.get(value);
      if (!target) throw Object.assign(new Error(`${label} 引用了不存在的步骤 ${value}`), { status: 400 });
      if (target.action !== expectedAction) throw Object.assign(new Error(`${label} 必须引用 ${expectedAction} 步骤`), { status: 400 });
      if (!closure(owner).has(value)) throw Object.assign(new Error(`${label} 引用的步骤 ${value} 必须在 dependsOn 中声明依赖`), { status: 400 });
      return assigned.get(value)!.targetId!;
    };
    const steps: unknown[] = [];
    for (const [index, step] of inputs.entries()) {
      const ids = assigned.get(step.key)!;
      const base = {
        id: ids.stepId,
        index: index + 1,
        key: step.key,
        dependsOn: (dependsOnKeys.get(step.key) ?? []).map(key => assigned.get(key)!.stepId),
        state: "pending" as const,
        artifacts: [] as CreativeArtifact[],
        ...(ids.taskId ? { taskId: ids.taskId } : {}),
      };
      switch (step.action) {
        case "writeStory": {
          const fields = definedFields(step.story as unknown as Record<string, unknown>);
          if (!Object.keys(fields).length) throw Object.assign(new Error("writeStory 步骤没有提供任何故事字段"), { status: 400 });
          const expected = expectedSnapshot(project.story as unknown as Record<string, unknown>, fields);
          steps.push({ ...base, action: "writeStory", title: step.title, description: step.description, story: step.story, expected });
          break;
        }
        case "writeCharacter": {
          const fields = definedFields(step.character as unknown as Record<string, unknown>);
          if (step.mode === "update") {
            const existing = project.characters.find(item => item.id === ids.targetId);
            if (!existing) throw Object.assign(new Error("要更新的角色在工程中不存在"), { status: 404 });
            if (!Object.keys(fields).length) throw Object.assign(new Error("更新角色没有提供任何字段"), { status: 400 });
            const expected = expectedSnapshot(existing as unknown as Record<string, unknown>, fields);
            steps.push({ ...base, action: "writeCharacter", title: step.title, description: step.description, mode: step.mode, targetId: ids.targetId!, character: step.character, expected });
          } else {
            if (!step.character.name) throw Object.assign(new Error("新建角色必须提供 name"), { status: 400 });
            if (project.characters.some(item => item.id === ids.targetId)) throw Object.assign(new Error("新建角色的 targetId 已存在"), { status: 409 });
            steps.push({ ...base, action: "writeCharacter", title: step.title, description: step.description, mode: step.mode, targetId: ids.targetId!, character: step.character });
          }
          break;
        }
        case "writeScene": {
          const fields = definedFields(step.scene as unknown as Record<string, unknown>);
          if (step.mode === "update") {
            const existing = project.scenes.find(item => item.id === ids.targetId);
            if (!existing) throw Object.assign(new Error("要更新的场景在工程中不存在"), { status: 404 });
            if (!Object.keys(fields).length) throw Object.assign(new Error("更新场景没有提供任何字段"), { status: 400 });
            const expected = expectedSnapshot(existing as unknown as Record<string, unknown>, fields);
            steps.push({ ...base, action: "writeScene", title: step.title, description: step.description, mode: step.mode, targetId: ids.targetId!, scene: step.scene, expected });
          } else {
            if (!step.scene.name) throw Object.assign(new Error("新建场景必须提供 name"), { status: 400 });
            if (project.scenes.some(item => item.id === ids.targetId)) throw Object.assign(new Error("新建场景的 targetId 已存在"), { status: 409 });
            steps.push({ ...base, action: "writeScene", title: step.title, description: step.description, mode: step.mode, targetId: ids.targetId!, scene: step.scene });
          }
          break;
        }
        case "writeShot": {
          const shot: Record<string, unknown> = {};
          if (step.shot.order !== undefined) shot.order = step.shot.order;
          if (step.shot.description !== undefined) shot.description = step.shot.description;
          if (step.shot.outputAssetIds !== undefined) shot.outputAssetIds = step.shot.outputAssetIds;
          if (step.shot.sceneRef !== undefined) {
            shot.sceneId = step.shot.sceneRef === null ? null : resolveReference(step.key, step.shot.sceneRef, "writeScene", "sceneRef");
          }
          if (step.shot.characterRefs !== undefined) {
            shot.characterIds = step.shot.characterRefs.map(ref => resolveReference(step.key, ref, "writeCharacter", "characterRefs"));
          }
          if (step.mode === "update") {
            const existing = projectShots.find(item => item.id === ids.targetId);
            if (!existing) throw Object.assign(new Error("要更新的镜头在工程中不存在"), { status: 404 });
            if (!Object.keys(shot).length) throw Object.assign(new Error("更新镜头没有提供任何字段"), { status: 400 });
            if (shot.order !== undefined) {
              assertShotOrderAvailable(step.key, ids.targetId, shot.order as number);
              plannedShotOrders.set(shot.order as number, step.key);
            }
            const expected = expectedSnapshot(existing as unknown as Record<string, unknown>, shot);
            steps.push({ ...base, action: "writeShot", title: step.title, description: step.description, mode: step.mode, targetId: ids.targetId!, shot, expected });
          } else {
            if (shot.order === undefined) throw Object.assign(new Error("新建镜头必须提供 order"), { status: 400 });
            if (projectShots.some(item => item.id === ids.targetId)) throw Object.assign(new Error("新建镜头的 targetId 已存在"), { status: 409 });
            assertShotOrderAvailable(step.key, undefined, shot.order as number);
            plannedShotOrders.set(shot.order as number, step.key);
            steps.push({ ...base, action: "writeShot", title: step.title, description: step.description, mode: step.mode, targetId: ids.targetId!, shot });
          }
          break;
        }
        case "generateImage":
        case "generateVideo": {
          let promptSkill: Record<string, unknown> | undefined;
          if (step.promptSkill) {
            if (!step.originalPrompt) {
              throw Object.assign(new Error("使用模型提示词规范时必须保留 originalPrompt（优化前的原始提示词）"), { status: 400 });
            }
            const skill = await resolveCreativePromptSkill(cwd, step.promptSkill, {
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
          const provenance = {
            ...(step.originalPrompt ? { originalPrompt: step.originalPrompt } : {}),
            ...(promptSkill ? { promptSkill } : {}),
          };
          if (step.action === "generateImage") {
            steps.push({ ...base, action: "generateImage", title: step.title, description: step.description, request: step.request, ...provenance });
          } else {
            const { firstFrameFromStepKey, lastFrameFromStepKey, ...request } = step.request;
            const frameStepId = (key: string | undefined, label: string) => {
              if (!key) return undefined;
              const target = byKey.get(key);
              if (!target) throw Object.assign(new Error(`${label} 引用了不存在的步骤 ${key}`), { status: 400 });
              if (target.action !== "generateImage") throw Object.assign(new Error(`${label} 必须引用 generateImage 步骤`), { status: 400 });
              if (!closure(step.key).has(key)) throw Object.assign(new Error(`${label} 引用的步骤 ${key} 必须在 dependsOn 中声明依赖`), { status: 400 });
              return assigned.get(key)!.stepId;
            };
            const firstFrameFromStepId = frameStepId(firstFrameFromStepKey, "firstFrameFromStepKey");
            const lastFrameFromStepId = frameStepId(lastFrameFromStepKey, "lastFrameFromStepKey");
            steps.push({
              ...base,
              action: "generateVideo",
              title: step.title,
              description: step.description,
              request: {
                ...request,
                ...(firstFrameFromStepId ? { firstFrameFromStepId } : {}),
                ...(lastFrameFromStepId ? { lastFrameFromStepId } : {}),
              },
              ...provenance,
            });
          }
          break;
        }
        case "adoptMedia": {
          const source = byKey.get(step.sourceStepKey);
          if (!source) throw Object.assign(new Error("adoptMedia 引用了不存在的来源步骤"), { status: 400 });
          if (source.action !== "generateImage" && source.action !== "generateVideo") {
            throw Object.assign(new Error("adoptMedia 只能采用图片或视频生成步骤的产物"), { status: 400 });
          }
          if (!closure(step.key).has(step.sourceStepKey)) {
            throw Object.assign(new Error("adoptMedia 的 sourceStepKey 必须在 dependsOn 中声明依赖"), { status: 400 });
          }
          let shotId: string | undefined;
          if (step.shotRef !== undefined) {
            if (uuidLike.test(step.shotRef)) {
              if (!projectShots.some(item => item.id === step.shotRef)) throw Object.assign(new Error("adoptMedia 指向的镜头不存在"), { status: 404 });
              shotId = step.shotRef;
            } else {
              const target = byKey.get(step.shotRef);
              if (!target || target.action !== "writeShot") throw Object.assign(new Error("shotRef 必须引用 writeShot 步骤或已有镜头 ID"), { status: 400 });
              if (!closure(step.key).has(step.shotRef)) throw Object.assign(new Error("shotRef 必须在 dependsOn 中声明依赖"), { status: 400 });
              shotId = assigned.get(step.shotRef)!.targetId;
            }
          }
          steps.push({
            ...base,
            action: "adoptMedia",
            title: step.title,
            description: step.description,
            sourceStepId: assigned.get(step.sourceStepKey)!.stepId,
            ...(shotId ? { shotId } : {}),
            assetId: ids.assetId!,
          });
          break;
        }
      }
    }
    const now = Date.now();
    const plan = planV2RecordSchema.parse({
      version: 2,
      id: planId,
      ...(sessionFile ? { sessionFile } : {}),
      ...(sourceRunId ? { sourceRunId } : {}),
      revision: 1,
      ...(superseded.length ? { supersedes: superseded } : {}),
      title: parsed.title,
      goal: parsed.goal,
      request: parsed.userRequest ?? parsed.goal,
      projectId: project.id,
      projectRevision: project.revision,
      status: "proposed",
      steps,
      createdAt: now,
      updatedAt: now,
    });
    return (await writePlan(cwd, plan)) as CreativePlanV2;
  });
}

function v2WritePatch(step: CreativeStepV2): ProjectPatch {
  switch (step.action) {
    case "writeStory":
      return {
        story: {
          ...definedFields(step.story as unknown as Record<string, unknown>),
          ...(step.expected ? { expected: step.expected } : {}),
        },
      } as unknown as ProjectPatch;
    case "writeCharacter":
      return {
        characters: [{
          id: step.targetId,
          mode: step.mode,
          change: definedFields(step.character as unknown as Record<string, unknown>),
          ...(step.expected ? { expected: step.expected } : {}),
        }],
      } as unknown as ProjectPatch;
    case "writeScene":
      return {
        scenes: [{
          id: step.targetId,
          mode: step.mode,
          change: definedFields(step.scene as unknown as Record<string, unknown>),
          ...(step.expected ? { expected: step.expected } : {}),
        }],
      } as unknown as ProjectPatch;
    case "writeShot":
      return {
        shots: [{
          id: step.targetId,
          mode: step.mode,
          change: definedFields(step.shot as unknown as Record<string, unknown>),
          ...(step.expected ? { expected: step.expected } : {}),
        }],
      } as unknown as ProjectPatch;
    default:
      throw new Error("该步骤不是工程写入步骤");
  }
}

async function applyV2PatchWithRetry(cwd: string, plan: CreativePlanV2, patch: ProjectPatch): Promise<ProjectPatchResult> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const state = await getProjectState(cwd);
    if (!state.initialized) {
      throw Object.assign(new Error("项目尚未初始化统一创作工程 project.json"), { status: 409, code: "PROJECT_NOT_INITIALIZED" });
    }
    if (state.project.id !== plan.projectId) {
      throw Object.assign(new Error("当前 project.json 与计划所属工程不一致，拒绝写入"), { status: 409, code: "PROJECT_ID_MISMATCH" });
    }
    try {
      // 冲突后重新读取最新工程，在最新状态上重新应用同一语义增量；不会用旧快照覆盖。
      return await patchProject(cwd, state.project.revision, patch);
    } catch (error) {
      if ((error as { code?: string }).code === "PROJECT_REVISION_CONFLICT" && attempt < 2) continue;
      throw error;
    }
  }
  throw Object.assign(new Error("工程 revision 冲突重试后仍失败"), { status: 409 });
}

const stepResultPersistenceFailureCode = "CREATIVE_STEP_RESULT_PERSIST_FAILED";

class StepResultPersistenceError extends Error {
  readonly status = 500;
  readonly code = stepResultPersistenceFailureCode;

  constructor(cause: unknown) {
    super("操作已经执行，但执行结果未能写入记录；请勿重复执行", { cause });
    this.name = "StepResultPersistenceError";
  }
}

function isStepResultPersistenceError(error: unknown): error is StepResultPersistenceError {
  return error instanceof StepResultPersistenceError
    || (!!error && typeof error === "object" && (error as { code?: unknown }).code === stepResultPersistenceFailureCode);
}

async function persistV2AfterEffect(cwd: string, planId: string, stepId: string, value: Parameters<typeof finishStep>[3]) {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await finishStep(cwd, planId, stepId, value);
    } catch (error) {
      lastError = error;
    }
  }
  throw new StepResultPersistenceError(lastError);
}

export async function executePlanStepV2(cwd: string, planId: string, stepId: string, runId: string, signal?: AbortSignal): Promise<{ plan: CreativePlanV2; step: CreativeStepV2 }> {
  // U4：Creative Plan 步骤执行的统一授权边界（Agent 工具与内部续跑都经过这里）。
  await requireServerProtectedOperation("creative.executeStep");
  const initial = await readPlan(cwd, planId);
  if (!initial) throw Object.assign(new Error("创作计划不存在"), { status: 404 });
  if (initial.version !== 2) throw Object.assign(new Error("该计划不是多镜头创作计划（v2）"), { status: 400 });
  const started = await beginStep(cwd, planId, stepId, runId);
  const plan = started.plan as CreativePlanV2;
  const step = plan.steps.find(item => item.id === stepId)!;
  try {
    if (step.action === "writeStory" || step.action === "writeCharacter" || step.action === "writeScene" || step.action === "writeShot") {
      const applied = await applyV2PatchWithRetry(cwd, plan, v2WritePatch(step));
      const kind = step.action === "writeCharacter" ? "character" as const
        : step.action === "writeScene" ? "scene" as const
          : step.action === "writeShot" ? "shot" as const : undefined;
      const entityId = "targetId" in step ? step.targetId : undefined;
      const next = await persistV2AfterEffect(cwd, planId, stepId, {
        state: "succeeded",
        result: { ...(kind && entityId ? { entityId } : {}), projectRevision: applied.project.revision },
        ...(kind && entityId ? { resolvedRef: { key: step.key, kind, id: entityId } } : {}),
      });
      return { plan: next as CreativePlanV2, step: (next as CreativePlanV2).steps.find(item => item.id === stepId)! };
    }
    if (step.action === "adoptMedia") {
      const source = plan.steps.find(item => item.id === step.sourceStepId);
      const artifact = source?.artifacts.find(item => item.mediaType === "image" || item.mediaType === "video");
      if (!artifact) throw new Error("上游生成步骤没有可采用的图片或视频产物");
      const patch = {
        adopt: {
          assetId: step.assetId,
          path: artifact.path,
          ...(step.shotId ? { shotId: step.shotId } : {}),
        },
      } as unknown as ProjectPatch;
      const applied = await applyV2PatchWithRetry(cwd, plan, patch);
      const assetId = applied.assetId ?? step.assetId;
      const next = await persistV2AfterEffect(cwd, planId, stepId, {
        state: "succeeded",
        result: { assetId, projectRevision: applied.project.revision },
        resolvedRef: { key: step.key, kind: "asset", id: assetId },
      });
      return { plan: next as CreativePlanV2, step: (next as CreativePlanV2).steps.find(item => item.id === stepId)! };
    }
    // generateImage / generateVideo：复用现有 mediaTasks，不复制任务状态。
    const taskId = step.taskId;
    if (!taskId) throw new Error("计划步骤缺少媒体任务 ID");
    const actor = currentIdentity();
    try {
      signal?.throwIfAborted();
      if (step.action === "generateImage") {
        await mediaTasks.start(cwd, taskId, "image", step.request, {}, actor);
      } else {
        const { firstFrameFromStepId, lastFrameFromStepId, ...videoRequest } = step.request;
        const frameFor = (id: string | undefined) => id
          ? plan.steps.find(item => item.id === id)?.artifacts.find(item => item.mediaType === "image")
          : undefined;
        const firstFrame = frameFor(firstFrameFromStepId);
        const lastFrame = frameFor(lastFrameFromStepId);
        if ((firstFrameFromStepId && !firstFrame) || (lastFrameFromStepId && !lastFrame)) {
          throw new Error("视频引用的图片步骤尚未生成可用图片");
        }
        await mediaTasks.start(cwd, taskId, "video", {
          ...videoRequest,
          ...(firstFrame ? { firstFrame: { path: firstFrame.path, mimeType: firstFrame.mimeType! } } : {}),
          ...(lastFrame ? { lastFrame: { path: lastFrame.path, mimeType: lastFrame.mimeType! } } : {}),
        }, {}, actor);
      }
      const media = await mediaTasks.wait(cwd, taskId, actor, signal);
      const artifacts = await artifactsFromMedia(cwd, media);
      const next = await persistV2AfterEffect(cwd, planId, stepId, { state: "succeeded", artifacts });
      return { plan: next as CreativePlanV2, step: (next as CreativePlanV2).steps.find(item => item.id === stepId)! };
    } catch (error) {
      if (isStepResultPersistenceError(error)) throw error;
      const blocked = !!error && typeof error === "object" && "code" in error && error.code === modelExecutionBlockedCode;
      const task = await mediaTasks.status(cwd, [taskId], false, actor).then(items => items[0]).catch(() => undefined);
      const state = blocked ? "failed" : task ? taskState(task.state) : "interrupted";
      let artifacts: CreativeArtifact[] = [];
      if (task?.state === "succeeded" && task.result?.data?.length) {
        artifacts = await artifactsFromMedia(cwd, task.result.data);
      }
      const message = blocked && error instanceof Error
        ? error.message
        : task?.result?.message || (error instanceof Error ? error.message : "媒体任务状态无法确认");
      const next = await persistV2AfterEffect(cwd, planId, stepId, {
        state,
        ...(artifacts.length ? { artifacts } : {}),
        error: state === "succeeded" ? undefined : message,
      });
      if (state === "succeeded") {
        return { plan: next as CreativePlanV2, step: (next as CreativePlanV2).steps.find(item => item.id === stepId)! };
      }
      throw error;
    }
  } catch (error) {
    if (isStepResultPersistenceError(error)) throw error;
    const latest = await readPlan(cwd, planId);
    const latestStep = latest?.version === 2 ? latest.steps.find(item => item.id === stepId) : undefined;
    if (latestStep?.state === "running") {
      const message = error instanceof Error ? error.message : "步骤执行失败";
      await finishStep(cwd, planId, stepId, { state: "failed", error: message });
    }
    throw error;
  } finally {
    executingSteps.delete(stepKey(planId, stepId));
  }
}

export async function runPlanV2(cwd: string, planId: string, runId: string, options: { signal?: AbortSignal; maxSteps?: number } = {}) {
  // U4：整计划执行的授权边界；未授权时不推进任何步骤。
  await requireServerProtectedOperation("creative.runPlan");
  const initial = await getPlan(cwd, planId);
  if (initial.version !== 2) throw Object.assign(new Error("该计划不是多镜头创作计划（v2）"), { status: 400 });
  if (initial.status === "proposed" || initial.status === "rejected" || initial.status === "cancelled") {
    throw Object.assign(new Error("多镜头计划尚未经用户确认或已经结束，不能执行"), { status: 403 });
  }
  if (initial.status !== "approved" && initial.status !== "running") return initial;
  let executed = 0;
  while (options.maxSteps === undefined || executed < options.maxSteps) {
    options.signal?.throwIfAborted();
    const plan = await getPlan(cwd, planId);
    if (plan.version !== 2) throw Object.assign(new Error("该计划不是多镜头创作计划（v2）"), { status: 400 });
    const byId = new Map(plan.steps.map(step => [step.id, step]));
    const ready = plan.steps.filter(step => step.state === "pending"
      && step.dependsOn.every(id => byId.get(id)?.state === "succeeded"));
    if (!ready.length) break;
    const next = ready[0];
    try {
      await executePlanStepV2(cwd, planId, next.id, runId, options.signal);
    } catch (error) {
      if (options.signal?.aborted) throw error;
      if (isStepResultPersistenceError(error)) throw error;
      const after = await getPlan(cwd, planId);
      const afterStep = after.version === 2 ? after.steps.find(step => step.id === next.id) : undefined;
      // 步骤没有推进（例如审批摘要失效、依赖校验失败）时直接抛出，避免无限重试同一步骤。
      if (afterStep?.state === "pending") throw error;
      // 该步骤已持久化为失败/未知/中断；继续执行不依赖它的其他分支。
    }
    executed++;
  }
  return getPlan(cwd, planId);
}
