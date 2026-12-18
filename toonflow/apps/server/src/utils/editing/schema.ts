import { createHash } from "node:crypto";
import { z } from "zod";
import {
  editPlanOutputPresets,
  projectError,
  type EditClipRecord,
  type EditInputSnapshot,
  type EditOutputRecord,
  type EditPlanRecord,
  type EditPlanStatus,
} from "@/utils/project/schema";

export { editPlanOutputPresets, editPlanFrameRates, editPlanStatuses } from "@/utils/project/schema";
export type { EditClipRecord, EditInputSnapshot, EditOutputRecord, EditPlanRecord, EditPlanStatus } from "@/utils/project/schema";

const titleSchema = z.string().trim().min(1).max(200);
const requestSchema = z.string().max(8000);

export const editOutputInputSchema = z.strictObject({
  width: z.number().int().positive().max(8192),
  height: z.number().int().positive().max(8192),
  fps: z.number().int().positive().max(240),
  format: z.literal("mp4"),
  videoCodec: z.literal("libx264"),
  audioCodec: z.literal("aac"),
  fit: z.literal("contain"),
});

export const editClipInputSchema = z.strictObject({
  clipId: z.uuid().optional(),
  assetId: z.uuid(),
  order: z.number().int().positive().max(64),
  sourceStartMs: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  sourceEndMs: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  enabled: z.boolean(),
}).refine(value => value.sourceEndMs > value.sourceStartMs, { path: ["sourceEndMs"], message: "片段结束时间必须大于开始时间" });

export const createEditPlanInputSchema = z.strictObject({
  title: titleSchema,
  request: requestSchema.optional(),
  output: editOutputInputSchema,
  clips: z.array(editClipInputSchema).min(1).max(64),
});

export const updateEditPlanInputSchema = z.strictObject({
  planId: z.uuid(),
  expectedRevision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  title: titleSchema.optional(),
  request: requestSchema.optional(),
  output: editOutputInputSchema.optional(),
  clips: z.array(editClipInputSchema).min(1).max(64).optional(),
}).refine(value => value.title !== undefined || value.request !== undefined || value.output !== undefined || value.clips !== undefined,
  "更新剪辑计划至少需要一个变更字段");

export type CreateEditPlanInput = z.infer<typeof createEditPlanInputSchema>;
export type UpdateEditPlanInput = z.infer<typeof updateEditPlanInputSchema>;

export function normalizeClipInput(clips: z.infer<typeof editClipInputSchema>[]): EditClipRecord[] {
  const sorted = [...clips].sort((left, right) => left.order - right.order);
  for (let index = 0; index < sorted.length; index++) {
    if (sorted[index]!.order !== index + 1) {
      throw projectError("片段顺序必须是从 1 开始的连续整数", 400, "EDIT_PLAN_INVALID");
    }
  }
  const ids = new Set<string>();
  return sorted.map(clip => {
    const clipId = clip.clipId ?? crypto.randomUUID();
    if (ids.has(clipId)) throw projectError("片段 ID 不能重复", 400, "EDIT_PLAN_INVALID");
    ids.add(clipId);
    return {
      clipId,
      assetId: clip.assetId,
      order: clip.order,
      sourceStartMs: clip.sourceStartMs,
      sourceEndMs: clip.sourceEndMs,
      enabled: clip.enabled,
    };
  });
}

export function normalizeOutput(output: z.infer<typeof editOutputInputSchema>): EditOutputRecord {
  const preset = editPlanOutputPresets.find(item => item.width === output.width && item.height === output.height);
  if (!preset) throw projectError("输出画幅不在固定白名单内", 400, "EDIT_PLAN_OUTPUT_UNSUPPORTED");
  const parsed = z.strictObject({
    width: z.number().int(),
    height: z.number().int(),
    fps: z.number().int(),
    format: z.literal("mp4"),
    videoCodec: z.literal("libx264"),
    audioCodec: z.literal("aac"),
    fit: z.literal("contain"),
  }).parse({ ...output, width: preset.width, height: preset.height });
  if (![24, 25, 30, 60].includes(parsed.fps)) throw projectError("输出帧率不在固定白名单内", 400, "EDIT_PLAN_OUTPUT_UNSUPPORTED");
  return parsed as EditOutputRecord;
}

export type EditClipView = EditClipRecord & { durationMs: number; timelineStartMs: number };
export type EditPlanView = Omit<EditPlanRecord, "clips"> & { clips: EditClipView[]; totalDurationMs: number };

/** 时间线位置和总时长只由片段顺序与源区间派生，不持久化。 */
export function describeEditPlan(plan: EditPlanRecord): EditPlanView {
  let timelineStartMs = 0;
  const clips = [...plan.clips].sort((left, right) => left.order - right.order).map(clip => {
    const durationMs = clip.sourceEndMs - clip.sourceStartMs;
    const view = { ...clip, durationMs, timelineStartMs: clip.enabled ? timelineStartMs : -1 };
    if (clip.enabled) timelineStartMs += durationMs;
    return view;
  });
  return { ...plan, clips, totalDurationMs: timelineStartMs };
}

export function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, item]) => item !== undefined)
      .sort(([left], [right]) => left.localeCompare(right));
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${stableJson(item)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export function editPlanDefinition(plan: EditPlanRecord) {
  return {
    version: plan.version,
    id: plan.id,
    revision: plan.revision,
    title: plan.title,
    ...(plan.request === undefined ? {} : { request: plan.request }),
    output: plan.output,
    clips: [...plan.clips].sort((left, right) => left.order - right.order).map(clip => ({
      clipId: clip.clipId,
      assetId: clip.assetId,
      order: clip.order,
      sourceStartMs: clip.sourceStartMs,
      sourceEndMs: clip.sourceEndMs,
      enabled: clip.enabled,
    })),
  };
}

/** 审批摘要绑定计划版本、片段、输出规格和输入文件快照；运行状态字段不参与。 */
export function computeEditPlanDigest(plan: EditPlanRecord, inputs: EditInputSnapshot[]): string {
  const payload = {
    definition: editPlanDefinition(plan),
    inputs: [...inputs].sort((left, right) => left.assetId.localeCompare(right.assetId)),
  };
  return createHash("sha256").update(stableJson(payload)).digest("hex");
}

export function sameEditPlanDefinition(left: EditPlanRecord, right: EditPlanRecord) {
  return stableJson(editPlanDefinition(left)) === stableJson(editPlanDefinition(right));
}

const allowedTransitions: Record<EditPlanStatus, readonly EditPlanStatus[]> = {
  draft: ["draft", "pendingApproval", "approved", "cancelled"],
  pendingApproval: ["pendingApproval", "draft", "approved", "cancelled"],
  approved: ["approved", "rendering", "failed", "cancelled"],
  rendering: ["rendering", "succeeded", "failed", "cancelled"],
  failed: ["failed", "rendering", "cancelled"],
  succeeded: ["succeeded"],
  cancelled: ["cancelled"],
};

/**
 * EditPlan 状态机与不可变约束。patchProject 在写入 project.json 前调用，
 * 保证已批准计划定义不可修改、终态不可逆、输出引用不可被覆盖。
 */
export function assertEditPlanTransition(previous: EditPlanRecord | undefined, next: EditPlanRecord) {
  if (!previous) {
    if (next.version !== 1) throw projectError("新建剪辑计划版本必须为 1", 400, "EDIT_PLAN_INVALID");
    if (next.revision !== 1) throw projectError("新建剪辑计划 revision 必须为 1", 400, "EDIT_PLAN_INVALID");
    if (next.status !== "draft") throw projectError("新建剪辑计划必须处于 draft 状态", 400, "EDIT_PLAN_INVALID");
    if (next.approval || next.outputAssetId || next.activeRenderJobId || next.inputProjectRevision || next.lastError) {
      throw projectError("新建剪辑计划不能携带审批、输出或运行状态", 400, "EDIT_PLAN_INVALID");
    }
    return;
  }
  if (next.id !== previous.id) throw projectError("剪辑计划 ID 不可修改", 400, "EDIT_PLAN_INVALID");
  if (next.createdAt !== previous.createdAt) throw projectError("剪辑计划创建时间不可修改", 400, "EDIT_PLAN_INVALID");
  if (next.revision < previous.revision) throw projectError("剪辑计划 revision 不能回退", 409, "EDIT_PLAN_CONFLICT");
  const definitionChanged = next.revision !== previous.revision;
  if (definitionChanged) {
    if (next.revision !== previous.revision + 1) throw projectError("剪辑计划 revision 每次只能递增 1", 400, "EDIT_PLAN_INVALID");
    if (previous.status !== "draft" && previous.status !== "pendingApproval") {
      throw projectError("已批准或已结束的剪辑计划不可修改定义，请新建计划", 409, "EDIT_PLAN_APPROVED_IMMUTABLE");
    }
    if (next.status !== "draft" && next.status !== "pendingApproval") {
      throw projectError("修改计划定义后必须重新审批", 409, "EDIT_PLAN_REAPPROVAL_REQUIRED");
    }
    if (next.approval || next.inputProjectRevision !== undefined) {
      throw projectError("计划定义变更后旧审批立即失效", 409, "EDIT_PLAN_REAPPROVAL_REQUIRED");
    }
  } else if (!sameEditPlanDefinition(previous, next)) {
    throw projectError("修改剪辑计划定义必须递增 revision 并重新审批", 409, "EDIT_PLAN_REAPPROVAL_REQUIRED");
  }
  if (!allowedTransitions[previous.status].includes(next.status)) {
    throw projectError(`剪辑计划状态不能从 ${previous.status} 变为 ${next.status}`, 409, "EDIT_PLAN_STATE_INVALID");
  }
  if (previous.outputAssetId !== undefined && next.outputAssetId !== previous.outputAssetId) {
    throw projectError("剪辑计划的输出素材引用不可被覆盖", 409, "EDIT_PLAN_OUTPUT_IMMUTABLE");
  }
  const previousApproved = previous.approval;
  const nextApproved = next.approval;
  if (definitionChanged) {
    // 定义变更时上面的分支已要求 approval 为空。
  } else if (previousApproved) {
    if (!nextApproved || stableJson(previousApproved) !== stableJson(nextApproved)) {
      throw projectError("已批准的剪辑计划不能替换审批摘要", 409, "EDIT_PLAN_APPROVED_IMMUTABLE");
    }
    if (next.inputProjectRevision !== previous.inputProjectRevision) {
      throw projectError("已批准的剪辑计划不能修改审批绑定的工程 revision", 409, "EDIT_PLAN_APPROVED_IMMUTABLE");
    }
  } else if (nextApproved) {
    if (next.status !== "approved") throw projectError("审批摘要写入时计划必须进入 approved 状态", 409, "EDIT_PLAN_STATE_INVALID");
    if (nextApproved.revision !== next.revision) throw projectError("审批摘要必须对应当前计划 revision", 409, "EDIT_PLAN_APPROVAL_INVALID");
    if (nextApproved.digest !== computeEditPlanDigest(next, nextApproved.inputs)) {
      throw projectError("审批摘要与计划定义或输入快照不一致", 409, "EDIT_PLAN_APPROVAL_INVALID");
    }
  }
  if (next.status === "succeeded" && (!next.outputAssetId || !nextApprovalOrExisting(next, previous))) {
    throw projectError("已成功的剪辑计划必须具有审批摘要和输出素材", 409, "EDIT_PLAN_STATE_INVALID");
  }
}

function nextApprovalOrExisting(next: EditPlanRecord, previous: EditPlanRecord) {
  return next.approval ?? previous.approval;
}
