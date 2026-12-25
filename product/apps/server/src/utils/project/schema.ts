import { z } from "zod";

export const projectFormat = "eVideoProject";
export const projectSchemaVersion = 1;
export const projectFileName = "project.json";
export const maxProjectBytes = 16 * 1024 * 1024;
export const editRenderStagingDirectory = ".evideo-render";

export function projectError(message: string, status: number, code: string, cause?: unknown) {
  return Object.assign(new Error(message, cause === undefined ? undefined : { cause }), { status, code });
}

const invalidPathCharacters = /[<>:"|?*\u0000-\u001f]/;
const reservedPathName = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i;

export const projectRelativePath = z.string().min(1).max(2048).refine(value => {
  if (value.startsWith("/") || value.endsWith("/") || value.includes("\\")) return false;
  return value.split("/").every(part => !!part && part !== "." && part !== ".."
    && !invalidPathCharacters.test(part) && !/[. ]$/.test(part) && !reservedPathName.test(part));
}, "路径必须是项目内的相对路径，使用 / 分隔且不能越出项目");

const referenceIds = z.array(z.uuid()).max(128).refine(values => new Set(values).size === values.length, "引用不能重复");
const name = z.string().min(1).max(120).refine(value => value.trim().length > 0, "名称不能为空");
const description = z.string().max(8000);

export const storySchema = z.strictObject({
  title: z.string().max(200),
  synopsis: z.string().max(20000),
  script: z.string().max(2_000_000),
});

export const characterSchema = z.strictObject({
  id: z.uuid(),
  name,
  description,
  referenceAssetIds: referenceIds,
});

export const sceneSchema = z.strictObject({
  id: z.uuid(),
  name,
  description,
  referenceAssetIds: referenceIds,
});

export const shotSchema = z.strictObject({
  id: z.uuid(),
  order: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  sceneId: z.uuid().nullable(),
  characterIds: referenceIds,
  description,
  outputAssetIds: referenceIds,
});

export const assetSchema = z.strictObject({
  id: z.uuid(),
  kind: z.enum(["image", "video", "audio", "text", "file"]),
  path: projectRelativePath.refine(value => value.toLowerCase() !== projectFileName, "素材路径不能指向工程文件")
    .refine(value => {
      const lower = value.toLowerCase();
      return lower !== editRenderStagingDirectory && !lower.startsWith(`${editRenderStagingDirectory}/`);
    }, "内部渲染暂存目录不能登记为素材"),
  mimeType: z.string().min(1).max(255).optional(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  origin: z.enum(["original", "derived"]),
  derivedFrom: referenceIds.optional(),
});

// ---- 剪辑工程 EditPlan（V2.0 C2，随 project.json 持久化）----

export const editPlanOutputPresets = [
  { width: 1920, height: 1080 },
  { width: 1280, height: 720 },
  { width: 1080, height: 1920 },
  { width: 720, height: 1280 },
  { width: 1080, height: 1080 },
] as const;
export const editPlanFrameRates = [24, 25, 30, 60] as const;
export const editPlanStatuses = ["draft", "pendingApproval", "approved", "rendering", "succeeded", "failed", "cancelled"] as const;

export const editOutputSchema = z.strictObject({
  width: z.number().int().positive().max(8192),
  height: z.number().int().positive().max(8192),
  fps: z.number().int().positive().max(240),
  format: z.literal("mp4"),
  videoCodec: z.literal("libx264"),
  audioCodec: z.literal("aac"),
  fit: z.literal("contain"),
}).superRefine((value, ctx) => {
  if (!editPlanOutputPresets.some(preset => preset.width === value.width && preset.height === value.height)) {
    ctx.addIssue({ code: "custom", path: ["width"], message: "输出画幅不在固定白名单内" });
  }
  if (!editPlanFrameRates.includes(value.fps as (typeof editPlanFrameRates)[number])) {
    ctx.addIssue({ code: "custom", path: ["fps"], message: "输出帧率不在固定白名单内" });
  }
});

export const editClipSchema = z.strictObject({
  clipId: z.uuid(),
  assetId: z.uuid(),
  order: z.number().int().positive().max(64),
  sourceStartMs: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  sourceEndMs: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  enabled: z.boolean(),
}).refine(value => value.sourceEndMs > value.sourceStartMs, { path: ["sourceEndMs"], message: "片段结束时间必须大于开始时间" });

export const editInputSnapshotSchema = z.strictObject({
  assetId: z.uuid(),
  path: projectRelativePath.refine(value => {
    const lower = value.toLowerCase();
    return lower !== editRenderStagingDirectory && !lower.startsWith(`${editRenderStagingDirectory}/`);
  }, "内部渲染暂存目录不能作为剪辑输入"),
  size: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  durationMs: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  width: z.number().int().positive().max(100000),
  height: z.number().int().positive().max(100000),
  hasAudio: z.boolean(),
});

export const editApprovalSchema = z.strictObject({
  revision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  digest: z.string().regex(/^[a-f0-9]{64}$/),
  projectId: z.uuid(),
  approvedAt: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  inputs: z.array(editInputSnapshotSchema).min(1).max(64),
});

export const editPlanErrorSchema = z.strictObject({
  code: z.string().min(1).max(64),
  message: z.string().min(1).max(4000),
  at: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
});

export const editPlanSchema = z.strictObject({
  version: z.literal(1),
  id: z.uuid(),
  revision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  title: z.string().trim().min(1).max(200),
  request: z.string().max(8000).optional(),
  status: z.enum(editPlanStatuses),
  output: editOutputSchema,
  clips: z.array(editClipSchema).min(1).max(64),
  approval: editApprovalSchema.optional(),
  inputProjectRevision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),
  activeRenderJobId: z.uuid().optional(),
  outputAssetId: z.uuid().optional(),
  lastError: editPlanErrorSchema.optional(),
  createdAt: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  updatedAt: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
});

export type EditPlanRecord = z.infer<typeof editPlanSchema>;
export type EditClipRecord = z.infer<typeof editClipSchema>;
export type EditOutputRecord = z.infer<typeof editOutputSchema>;
export type EditInputSnapshot = z.infer<typeof editInputSnapshotSchema>;
export type EditPlanStatus = (typeof editPlanStatuses)[number];

type ProjectContentShape = {
  story: z.infer<typeof storySchema>;
  characters: z.infer<typeof characterSchema>[];
  scenes: z.infer<typeof sceneSchema>[];
  shots: z.infer<typeof shotSchema>[];
  assets: z.infer<typeof assetSchema>[];
  editPlans?: EditPlanRecord[];
};

function addIssue(ctx: z.core.$RefinementCtx, path: PropertyKey[], message: string) {
  ctx.addIssue({ code: "custom", path, message });
}

function validateProjectLinks(content: ProjectContentShape, ctx: z.core.$RefinementCtx) {
  const characterIndexById = new Map<string, number>();
  content.characters.forEach((character, index) => {
    if (characterIndexById.has(character.id)) addIssue(ctx, ["characters", index, "id"], "角色 ID 重复");
    else characterIndexById.set(character.id, index);
  });
  const sceneIndexById = new Map<string, number>();
  content.scenes.forEach((scene, index) => {
    if (sceneIndexById.has(scene.id)) addIssue(ctx, ["scenes", index, "id"], "场景 ID 重复");
    else sceneIndexById.set(scene.id, index);
  });
  const shotIds = new Set<string>();
  const shotOrders = new Set<number>();
  const assetIndexById = new Map<string, number>();
  const assetIndexByPath = new Map<string, number>();
  content.assets.forEach((asset, index) => {
    if (assetIndexById.has(asset.id)) addIssue(ctx, ["assets", index, "id"], "素材 ID 重复");
    else assetIndexById.set(asset.id, index);
    const pathKey = asset.path.toLowerCase();
    if (assetIndexByPath.has(pathKey)) addIssue(ctx, ["assets", index, "path"], "同一项目路径不能登记多个素材");
    else assetIndexByPath.set(pathKey, index);
  });

  content.characters.forEach((character, index) => {
    for (const assetId of character.referenceAssetIds) {
      if (!assetIndexById.has(assetId)) addIssue(ctx, ["characters", index, "referenceAssetIds"], "角色引用了不存在的素材");
    }
  });
  content.scenes.forEach((scene, index) => {
    for (const assetId of scene.referenceAssetIds) {
      if (!assetIndexById.has(assetId)) addIssue(ctx, ["scenes", index, "referenceAssetIds"], "场景引用了不存在的素材");
    }
  });
  content.shots.forEach((shot, index) => {
    if (shotIds.has(shot.id)) addIssue(ctx, ["shots", index, "id"], "镜头 ID 重复");
    shotIds.add(shot.id);
    if (shotOrders.has(shot.order)) addIssue(ctx, ["shots", index, "order"], "镜头顺序不能重复");
    shotOrders.add(shot.order);
    if (shot.sceneId !== null && !sceneIndexById.has(shot.sceneId)) addIssue(ctx, ["shots", index, "sceneId"], "镜头所属场景不存在");
    for (const characterId of shot.characterIds) {
      if (!characterIndexById.has(characterId)) addIssue(ctx, ["shots", index, "characterIds"], "镜头引用了不存在的角色");
    }
    for (const assetId of shot.outputAssetIds) {
      if (!assetIndexById.has(assetId)) addIssue(ctx, ["shots", index, "outputAssetIds"], "镜头引用了不存在的产物素材");
    }
  });

  content.assets.forEach((asset, index) => {
    if (asset.origin === "derived") {
      if (!asset.derivedFrom?.length) addIssue(ctx, ["assets", index, "derivedFrom"], "衍生素材必须声明来源素材");
      for (const sourceId of asset.derivedFrom ?? []) {
        if (sourceId === asset.id) addIssue(ctx, ["assets", index, "derivedFrom"], "衍生素材不能引用自身");
        else if (!assetIndexById.has(sourceId)) addIssue(ctx, ["assets", index, "derivedFrom"], "衍生素材引用了不存在的来源素材");
      }
    } else if (asset.derivedFrom !== undefined) {
      addIssue(ctx, ["assets", index, "derivedFrom"], "原始素材不能声明来源素材");
    }
  });

  const assetById = new Map(content.assets.map(asset => [asset.id, asset]));
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const visit = (id: string): boolean => {
    if (visiting.has(id)) return true;
    if (visited.has(id)) return false;
    visiting.add(id);
    for (const sourceId of assetById.get(id)?.derivedFrom ?? []) {
      if (assetById.has(sourceId) && visit(sourceId)) return true;
    }
    visiting.delete(id);
    visited.add(id);
    return false;
  };
  for (const [index, asset] of content.assets.entries()) {
    if (visit(asset.id)) addIssue(ctx, ["assets", index, "derivedFrom"], "衍生素材关系不能形成循环");
  }

  const planIds = new Set<string>();
  for (const [planIndex, plan] of (content.editPlans ?? []).entries()) {
    const planPath = ["editPlans", planIndex];
    if (planIds.has(plan.id)) addIssue(ctx, [...planPath, "id"], "剪辑计划 ID 重复");
    planIds.add(plan.id);
    if (plan.updatedAt < plan.createdAt) addIssue(ctx, [...planPath, "updatedAt"], "更新时间不能早于创建时间");
    const clipIds = new Set<string>();
    const orders = new Set<number>();
    const enabledAssetIds = new Set<string>();
    let enabledCount = 0;
    for (const [clipIndex, clip] of plan.clips.entries()) {
      const clipPath = [...planPath, "clips", clipIndex];
      if (clipIds.has(clip.clipId)) addIssue(ctx, [...clipPath, "clipId"], "片段 ID 重复");
      clipIds.add(clip.clipId);
      if (orders.has(clip.order)) addIssue(ctx, [...clipPath, "order"], "片段顺序不能重复");
      orders.add(clip.order);
      const asset = assetById.get(clip.assetId);
      if (!asset) addIssue(ctx, [...clipPath, "assetId"], "片段引用了不存在的素材");
      else if (asset.kind !== "video") addIssue(ctx, [...clipPath, "assetId"], "剪辑片段只能引用视频素材");
      if (clip.enabled) {
        enabledCount++;
        enabledAssetIds.add(clip.assetId);
      }
    }
    for (let order = 1; order <= plan.clips.length; order++) {
      if (!orders.has(order)) {
        addIssue(ctx, [...planPath, "clips"], "片段顺序必须是从 1 开始的连续整数");
        break;
      }
    }
    if (plan.status !== "draft" && enabledCount === 0) addIssue(ctx, [...planPath, "clips"], "计划至少需要一个启用的片段");
    if (plan.outputAssetId && !assetById.has(plan.outputAssetId)) addIssue(ctx, [...planPath, "outputAssetId"], "输出素材引用不存在");
    if (plan.status === "succeeded" && !plan.outputAssetId) addIssue(ctx, [...planPath, "outputAssetId"], "已成功的计划必须引用输出素材");
    const approvalRequired = plan.status === "approved" || plan.status === "rendering" || plan.status === "succeeded" || plan.status === "failed";
    if (approvalRequired && !plan.approval) addIssue(ctx, [...planPath, "approval"], "该状态的计划必须具有审批摘要");
    if ((plan.status === "draft" || plan.status === "pendingApproval") && plan.approval) addIssue(ctx, [...planPath, "approval"], "未批准的计划不能携带审批摘要");
    if (plan.approval) {
      if (plan.approval.revision !== plan.revision) addIssue(ctx, [...planPath, "approval", "revision"], "审批摘要必须对应当前计划版本");
      const snapshotIds = new Set<string>();
      for (const [inputIndex, input] of plan.approval.inputs.entries()) {
        if (snapshotIds.has(input.assetId)) addIssue(ctx, [...planPath, "approval", "inputs", inputIndex, "assetId"], "输入快照素材重复");
        snapshotIds.add(input.assetId);
        const asset = assetById.get(input.assetId);
        if (!asset) addIssue(ctx, [...planPath, "approval", "inputs", inputIndex, "assetId"], "输入快照引用了不存在的素材");
        else if (asset.path !== input.path) addIssue(ctx, [...planPath, "approval", "inputs", inputIndex, "path"], "输入快照素材路径与工程记录不一致");
      }
      for (const assetId of enabledAssetIds) {
        if (!snapshotIds.has(assetId)) addIssue(ctx, [...planPath, "approval", "inputs"], "输入快照未覆盖全部启用片段素材");
      }
    }
  }
}

const projectContentFields = {
  story: storySchema,
  characters: z.array(characterSchema).max(10000),
  scenes: z.array(sceneSchema).max(10000),
  shots: z.array(shotSchema).max(100000),
  assets: z.array(assetSchema).max(100000),
  editPlans: z.array(editPlanSchema).max(64).optional(),
};

export const projectContentSchema = z.strictObject(projectContentFields).superRefine(validateProjectLinks);

export const projectFileSchema = z.strictObject({
  format: z.literal(projectFormat),
  schemaVersion: z.literal(projectSchemaVersion),
  id: z.uuid(),
  revision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  createdAt: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  updatedAt: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  ...projectContentFields,
}).superRefine((project, ctx) => {
  if (project.updatedAt < project.createdAt) addIssue(ctx, ["updatedAt"], "更新时间不能早于创建时间");
  validateProjectLinks(project, ctx);
});

export type ProjectRecord = z.infer<typeof projectFileSchema>;
export type ProjectContent = z.infer<typeof projectContentSchema>;
export type ProjectAsset = z.infer<typeof assetSchema>;
export type ProjectShot = z.infer<typeof shotSchema>;
export type ProjectCharacter = z.infer<typeof characterSchema>;
export type ProjectScene = z.infer<typeof sceneSchema>;

function describeIssues(error: z.ZodError) {
  return error.issues.slice(0, 4)
    .map(issue => `${issue.path.length ? issue.path.join(".") : "根对象"}: ${issue.message}`)
    .join("；");
}

export function parseProjectText(text: string): ProjectRecord {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (cause) {
    throw projectError("工程文件不是有效的 JSON，原文件未修改", 422, "PROJECT_INVALID_JSON", cause);
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw projectError("工程文件必须是 JSON 对象，原文件未修改", 422, "PROJECT_INVALID");
  }
  const value = raw as Record<string, unknown>;
  if (value.format !== projectFormat) {
    throw projectError(value.format === undefined ? "工程文件缺少 format 标记，原文件未修改" : "工程文件 format 标记不受支持，原文件未修改", 422, value.format === undefined ? "PROJECT_INVALID" : "PROJECT_FORMAT_UNSUPPORTED");
  }
  if (typeof value.schemaVersion !== "number" || !Number.isInteger(value.schemaVersion)) {
    throw projectError("工程文件缺少有效的 schemaVersion，原文件未修改", 422, "PROJECT_INVALID");
  }
  if (value.schemaVersion !== projectSchemaVersion) {
    throw projectError(`工程格式版本 ${value.schemaVersion} 不受支持，当前仅支持版本 ${projectSchemaVersion}，原文件未修改`, 422, "PROJECT_VERSION_UNSUPPORTED");
  }
  const parsed = projectFileSchema.safeParse(raw);
  if (!parsed.success) {
    throw projectError(`工程文件不符合 schema（${describeIssues(parsed.error)}），原文件未修改`, 422, "PROJECT_INVALID");
  }
  return parsed.data;
}
