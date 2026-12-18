import {
  editPlanSchema,
  projectError,
  type EditInputSnapshot,
  type EditPlanRecord,
  type ProjectRecord,
} from "@/utils/project/schema";
import { getProjectState, patchProject, type ProjectPatch } from "@/utils/project";
import {
  computeEditPlanDigest,
  createEditPlanInputSchema,
  describeEditPlan,
  normalizeClipInput,
  normalizeOutput,
  updateEditPlanInputSchema,
  type CreateEditPlanInput,
  type EditPlanView,
  type UpdateEditPlanInput,
} from "./schema";
import { hashFileStream, probeProjectVideo, resolveProjectMediaFile } from "./mediaProbe";

const conflictCodes = new Set(["PROJECT_REVISION_CONFLICT", "EDIT_PLAN_CONFLICT"]);

export function isProjectConflict(error: unknown) {
  return !!error && typeof error === "object" && conflictCodes.has(String((error as { code?: unknown }).code));
}

export async function retryOnConflict<T>(action: () => Promise<T>, attempts = 4): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await action();
    } catch (error) {
      lastError = error;
      if (!isProjectConflict(error) || attempt === attempts - 1) throw error;
    }
  }
  throw lastError;
}

export async function loadProject(directory: string): Promise<ProjectRecord> {
  const state = await getProjectState(directory);
  if (!state.initialized) throw projectError("项目尚未初始化统一创作工程", 409, "PROJECT_NOT_INITIALIZED");
  return state.project;
}

export function findEditPlan(project: ProjectRecord, planId: string): EditPlanRecord {
  const plan = (project.editPlans ?? []).find(item => item.id === planId);
  if (!plan) throw projectError("剪辑计划不存在", 404, "EDIT_PLAN_NOT_FOUND");
  return plan;
}

export function listEditPlanViews(project: ProjectRecord): EditPlanView[] {
  return (project.editPlans ?? []).map(describeEditPlan);
}

async function assertClipAssets(directory: string, project: ProjectRecord, clips: EditPlanRecord["clips"]) {
  const assets = new Map(project.assets.map(asset => [asset.id, asset]));
  const checked = new Set<string>();
  for (const clip of clips) {
    const asset = assets.get(clip.assetId);
    if (!asset) throw projectError(`片段 ${clip.order} 引用了不存在的素材`, 422, "EDIT_PLAN_ASSET_MISSING");
    if (asset.kind !== "video") throw projectError(`片段 ${clip.order} 只能引用视频素材`, 422, "EDIT_PLAN_ASSET_INVALID");
    if (checked.has(asset.id)) continue;
    checked.add(asset.id);
    await resolveProjectMediaFile(directory, asset.path);
  }
}

function stripRuntime(plan: EditPlanRecord): EditPlanRecord {
  return editPlanSchema.parse({
    version: plan.version,
    id: plan.id,
    revision: plan.revision,
    title: plan.title,
    ...(plan.request === undefined ? {} : { request: plan.request }),
    status: plan.status,
    output: plan.output,
    clips: plan.clips,
    ...(plan.approval ? { approval: plan.approval } : {}),
    ...(plan.inputProjectRevision !== undefined ? { inputProjectRevision: plan.inputProjectRevision } : {}),
    ...(plan.activeRenderJobId ? { activeRenderJobId: plan.activeRenderJobId } : {}),
    ...(plan.outputAssetId ? { outputAssetId: plan.outputAssetId } : {}),
    ...(plan.lastError ? { lastError: plan.lastError } : {}),
    createdAt: plan.createdAt,
    updatedAt: plan.updatedAt,
  });
}

export async function createEditPlan(directory: string, input: CreateEditPlanInput) {
  const args = createEditPlanInputSchema.parse(input);
  const output = normalizeOutput(args.output);
  const clips = normalizeClipInput(args.clips);
  return retryOnConflict(async () => {
    const project = await loadProject(directory);
    await assertClipAssets(directory, project, clips);
    const now = Date.now();
    const plan = editPlanSchema.parse({
      version: 1,
      id: crypto.randomUUID(),
      revision: 1,
      title: args.title,
      ...(args.request === undefined ? {} : { request: args.request }),
      status: "draft",
      output,
      clips,
      createdAt: now,
      updatedAt: now,
    });
    const patch: ProjectPatch = { editPlans: [{ planId: plan.id, expectedRevision: null, plan }] };
    const result = await patchProject(directory, project.revision, patch);
    return { projectRevision: result.project.revision, plan: describeEditPlan(plan) };
  });
}

export async function updateEditPlan(directory: string, input: UpdateEditPlanInput) {
  const args = updateEditPlanInputSchema.parse(input);
  return retryOnConflict(async () => {
    const project = await loadProject(directory);
    const current = findEditPlan(project, args.planId);
    if (current.revision !== args.expectedRevision) {
      throw projectError(`剪辑计划已更新（当前 revision ${current.revision}），请重新读取后再修改`, 409, "EDIT_PLAN_CONFLICT");
    }
    if (current.status !== "draft" && current.status !== "pendingApproval") {
      throw projectError("已批准或已结束的剪辑计划不可修改定义，请新建计划", 409, "EDIT_PLAN_APPROVED_IMMUTABLE");
    }
    const clips = args.clips ? normalizeClipInput(args.clips) : current.clips;
    await assertClipAssets(directory, project, clips);
    const next = stripRuntime({
      ...current,
      revision: current.revision + 1,
      title: args.title ?? current.title,
      ...(args.request !== undefined ? { request: args.request } : current.request === undefined ? {} : { request: current.request }),
      output: args.output ? normalizeOutput(args.output) : current.output,
      clips,
      status: current.status === "pendingApproval" ? "pendingApproval" : "draft",
      updatedAt: Date.now(),
    });
    const result = await patchProject(directory, project.revision, {
      editPlans: [{ planId: current.id, expectedRevision: current.revision, plan: next }],
    });
    return { projectRevision: result.project.revision, plan: describeEditPlan(next) };
  });
}

export async function approveEditPlan(directory: string, input: { planId: string; expectedRevision?: number }) {
  return retryOnConflict(async () => {
    const project = await loadProject(directory);
    const current = findEditPlan(project, input.planId);
    if (input.expectedRevision !== undefined && current.revision !== input.expectedRevision) {
      throw projectError(`剪辑计划已更新（当前 revision ${current.revision}），请重新读取后再批准`, 409, "EDIT_PLAN_CONFLICT");
    }
    if (current.status !== "draft" && current.status !== "pendingApproval") {
      throw projectError("只有草稿或待审批的剪辑计划可以批准", 409, "EDIT_PLAN_STATE_INVALID");
    }
    const enabledClips = [...current.clips].filter(clip => clip.enabled).sort((left, right) => left.order - right.order);
    if (!enabledClips.length) throw projectError("至少需要一个启用的片段才能批准", 422, "EDIT_PLAN_EMPTY");
    const assetById = new Map(project.assets.map(asset => [asset.id, asset]));
    const snapshots = new Map<string, EditInputSnapshot>();
    for (const clip of enabledClips) {
      if (snapshots.has(clip.assetId)) continue;
      const asset = assetById.get(clip.assetId);
      if (!asset) throw projectError(`片段 ${clip.order} 引用了不存在的素材`, 422, "EDIT_PLAN_ASSET_MISSING");
      if (asset.kind !== "video") throw projectError(`片段 ${clip.order} 只能引用视频素材`, 422, "EDIT_PLAN_ASSET_INVALID");
      snapshots.set(asset.id, await probeProjectVideo(directory, asset.id, asset.path));
    }
    for (const clip of enabledClips) {
      const snapshot = snapshots.get(clip.assetId)!;
      if (clip.sourceEndMs > snapshot.durationMs) {
        throw projectError(`片段 ${clip.order} 的结束时间超出素材时长（${snapshot.durationMs} ms）`, 422, "EDIT_PLAN_RANGE_OUT_OF_BOUNDS");
      }
    }
    const inputs = [...snapshots.values()].sort((left, right) => left.assetId.localeCompare(right.assetId));
    const approvedAt = Date.now();
    const next = stripRuntime({
      ...current,
      status: "approved",
      approval: {
        revision: current.revision,
        digest: computeEditPlanDigest(current, inputs),
        projectId: project.id,
        approvedAt,
        inputs,
      },
      inputProjectRevision: project.revision,
      updatedAt: approvedAt,
    });
    const result = await patchProject(directory, project.revision, {
      editPlans: [{ planId: current.id, expectedRevision: current.revision, plan: next }],
    });
    return { projectRevision: result.project.revision, plan: describeEditPlan(next) };
  });
}

/**
 * 渲染前/重试前的快照复核：校验审批摘要仍对应当前定义，并重新核对输入文件存在性、大小和哈希。
 * 项目其他字段（故事、角色等）变化不会使审批失效，只有计划定义、工程身份或输入素材变化才拒绝。
 */
export async function verifyApprovedPlanInputs(directory: string, project: ProjectRecord, plan: EditPlanRecord, signal?: AbortSignal) {
  const approval = plan.approval;
  if (!approval) throw projectError("剪辑计划尚未审批，不能渲染", 409, "EDIT_PLAN_NOT_APPROVED");
  if (approval.revision !== plan.revision) throw projectError("审批摘要与当前计划版本不一致，请重新审批", 409, "EDIT_PLAN_APPROVAL_INVALID");
  if (approval.projectId !== project.id) throw projectError("审批摘要不属于当前工程", 409, "EDIT_PLAN_APPROVAL_INVALID");
  if (computeEditPlanDigest(plan, approval.inputs) !== approval.digest) {
    throw projectError("计划定义或输入快照已被修改，审批摘要失效，请重新审批", 409, "EDIT_PLAN_APPROVAL_INVALID");
  }
  const assetById = new Map(project.assets.map(asset => [asset.id, asset]));
  const snapshotById = new Map(approval.inputs.map(item => [item.assetId, item]));
  for (const clip of plan.clips) {
    if (clip.enabled && !snapshotById.has(clip.assetId)) {
      throw projectError("计划片段缺少输入快照，请重新审批", 409, "EDIT_PLAN_APPROVAL_INVALID");
    }
  }
  for (const snapshot of approval.inputs) {
    const asset = assetById.get(snapshot.assetId);
    if (!asset) throw projectError("审批后的输入素材已被移出项目，请重新审批", 409, "EDIT_PLAN_INPUT_CHANGED");
    if (asset.kind !== "video" || asset.path !== snapshot.path) {
      throw projectError("审批后的输入素材记录已变化，请重新审批", 409, "EDIT_PLAN_INPUT_CHANGED");
    }
    const file = await resolveProjectMediaFile(directory, asset.path);
    if (file.size !== snapshot.size) throw projectError(`输入素材大小已变化：${asset.path}`, 409, "EDIT_PLAN_INPUT_CHANGED");
    const sha256 = await hashFileStream(file.absolute, signal);
    if (sha256 !== snapshot.sha256) throw projectError(`输入素材内容已变化：${asset.path}`, 409, "EDIT_PLAN_INPUT_CHANGED");
  }
  for (const clip of plan.clips) {
    if (!clip.enabled) continue;
    const snapshot = snapshotById.get(clip.assetId)!;
    if (clip.sourceStartMs < 0 || clip.sourceEndMs <= clip.sourceStartMs || clip.sourceEndMs > snapshot.durationMs) {
      throw projectError(`片段 ${clip.order} 的裁剪区间超出素材时长`, 422, "EDIT_PLAN_RANGE_OUT_OF_BOUNDS");
    }
  }
  return approval;
}
