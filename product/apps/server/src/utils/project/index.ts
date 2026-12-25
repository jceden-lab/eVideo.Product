import { createHash, randomUUID } from "node:crypto";
import { join, relative, resolve, sep } from "node:path";
import { createReadStream, lstat, readFile, writeAtomic } from "@toonflow/file";
import { z } from "zod";
import { mentionAssetType } from "@/agent/mentionSources";
import { lockWorkspaceFiles, resolveWorkspacePath } from "@/utils/workspace/files";
import { assertEditPlanTransition } from "@/utils/editing/schema";
import { invalidateProtectionCache } from "./protection";
import { acquireProjectProcessLock } from "./processLock";
import {
  editPlanSchema,
  editRenderStagingDirectory,
  maxProjectBytes,
  parseProjectText,
  projectContentSchema,
  projectError,
  projectFileSchema,
  projectFileName,
  projectFormat,
  projectRelativePath,
  projectSchemaVersion,
  type EditPlanRecord,
  type ProjectContent,
  type ProjectRecord,
} from "./schema";

export type ProjectState = { initialized: true; project: ProjectRecord } | { initialized: false; project: null };

const projectLocks = new Map<string, Promise<void>>();
export { assertProjectPathMutable as assertWorkspacePathMutable } from "./protection";

function normalizedKey(directory: string) {
  const value = resolve(directory);
  return process.platform === "win32" ? value.toLowerCase() : value;
}

async function withProjectLock<T>(directory: string, action: () => Promise<T>): Promise<T> {
  const key = normalizedKey(directory);
  const previous = projectLocks.get(key) ?? Promise.resolve();
  const next = previous.then(async () => {
    const processLock = acquireProjectProcessLock(directory);
    if (!processLock) {
      throw projectError("项目正在被另一个 eVideo 窗口或版本修改，请稍后重试", 409, "PROJECT_BUSY");
    }
    try {
      return await action();
    } finally {
      processLock.release();
    }
  });
  const tail = next.then(() => {}, () => {});
  projectLocks.set(key, tail);
  try {
    return await next;
  } finally {
    if (projectLocks.get(key) === tail) projectLocks.delete(key);
  }
}

function serializeProject(project: ProjectRecord) {
  return `${JSON.stringify(project, null, 2)}\n`;
}

async function readProjectRecord(directory: string): Promise<ProjectRecord | null> {
  const file = join(resolve(directory), projectFileName);
  const info = await lstat(file).catch((cause: NodeJS.ErrnoException) => {
    if (cause.code === "ENOENT") return null;
    throw cause;
  });
  if (!info) return null;
  if (info.isSymbolicLink() || !info.isFile()) {
    throw projectError("工程文件必须是普通文件且不能是符号链接，原文件未修改", 422, "PROJECT_INVALID");
  }
  if (info.size > maxProjectBytes) {
    throw projectError(`工程文件不能超过 ${maxProjectBytes / 1024 / 1024} MB，原文件未修改`, 413, "PROJECT_TOO_LARGE");
  }
  const bytes = await readFile(file).catch((cause: NodeJS.ErrnoException) => {
    if (cause.code === "ENOENT") return null;
    throw cause;
  });
  if (!bytes) return null;
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch (cause) {
    throw projectError("工程文件不是有效的 UTF-8 文本，原文件未修改", 422, "PROJECT_INVALID_ENCODING", cause);
  }
  return parseProjectText(text);
}

export async function getProjectState(directory: string): Promise<ProjectState> {
  const project = await readProjectRecord(directory);
  return project ? { initialized: true, project } : { initialized: false, project: null };
}

export async function initializeProject(directory: string): Promise<ProjectRecord> {
  const root = resolve(directory);
  return withProjectLock(root, async () => {
    const file = join(root, projectFileName);
    const release = lockWorkspaceFiles([file]);
    try {
      const existing = await lstat(file).catch((cause: NodeJS.ErrnoException) => {
        if (cause.code === "ENOENT") return null;
        throw cause;
      });
      if (existing) throw projectError("项目已存在工程文件 project.json，未覆盖", 409, "PROJECT_EXISTS");
      const now = Date.now();
      const project = projectFileSchema.parse({
        format: projectFormat,
        schemaVersion: projectSchemaVersion,
        id: randomUUID(),
        revision: 1,
        createdAt: now,
        updatedAt: now,
        story: { title: "", synopsis: "", script: "" },
        characters: [],
        scenes: [],
        shots: [],
        assets: [],
      });
      await writeAtomic(file, serializeProject(project), { exclusive: true });
      invalidateProtectionCache(root);
      return project;
    } catch (cause) {
      if ((cause as NodeJS.ErrnoException).code === "EEXIST") {
        throw projectError("项目已存在工程文件 project.json，未覆盖", 409, "PROJECT_EXISTS", cause);
      }
      throw cause;
    } finally {
      release();
    }
  });
}

function assertBaseRevision(current: ProjectRecord, baseRevision: number) {
  if (current.revision !== baseRevision) {
    throw projectError(`工程已更新（当前 revision ${current.revision}），请重新读取后再保存`, 409, "PROJECT_REVISION_CONFLICT");
  }
}

function contentOf(project: ProjectRecord): ProjectContent {
  const { story, characters, scenes, shots, assets, editPlans } = project;
  return structuredClone({
    story,
    characters,
    scenes,
    shots,
    assets,
    ...(editPlans === undefined ? {} : { editPlans }),
  });
}

function nextRecord(current: ProjectRecord, content: ProjectContent): ProjectRecord {
  if (current.revision >= Number.MAX_SAFE_INTEGER) {
    throw projectError("工程 revision 已达到可表示上限，未保存", 409, "PROJECT_REVISION_LIMIT");
  }
  return projectFileSchema.parse({
    format: projectFormat,
    schemaVersion: projectSchemaVersion,
    id: current.id,
    revision: current.revision + 1,
    createdAt: current.createdAt,
    updatedAt: Math.max(Date.now(), current.updatedAt),
    ...content,
  });
}

async function resolveAssetFile(root: string, path: string) {
  const parsedPath = projectRelativePath.parse(path);
  if (parsedPath.toLowerCase() === projectFileName) {
    throw projectError("素材路径不能指向工程文件", 400, "PROJECT_ASSET_INVALID");
  }
  if (parsedPath.toLowerCase() === editRenderStagingDirectory || parsedPath.toLowerCase().startsWith(`${editRenderStagingDirectory}/`)) {
    throw projectError("内部渲染暂存目录不能作为项目素材", 400, "PROJECT_ASSET_INVALID");
  }
  const resolved = await resolveWorkspacePath(root, parsedPath);
  const canonical = relative(root, resolved.path).split(sep).join("/");
  const checked = projectRelativePath.safeParse(canonical);
  if (!checked.success || canonical.toLowerCase() === projectFileName) {
    throw projectError("素材路径必须是项目边界内的安全相对路径", 400, "PROJECT_ASSET_INVALID");
  }
  const info = await lstat(resolved.path).catch((cause: NodeJS.ErrnoException) => {
    if (cause.code === "ENOENT") return null;
    throw cause;
  });
  if (!info) throw projectError("素材文件不存在", 404, "PROJECT_ASSET_NOT_FOUND");
  if (info.isSymbolicLink() || !info.isFile()) {
    throw projectError("素材必须是项目内的普通文件", 400, "PROJECT_ASSET_INVALID");
  }
  return { path: canonical, absolute: resolved.path };
}

async function hashFile(path: string) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk as Uint8Array);
  return hash.digest("hex");
}

function sameAsset(left: ProjectRecord["assets"][number], right: ProjectRecord["assets"][number]) {
  if (left.id !== right.id || left.kind !== right.kind || left.path !== right.path || left.mimeType !== right.mimeType
    || left.sha256 !== right.sha256 || left.origin !== right.origin) return false;
  const leftSources = left.derivedFrom ?? [];
  const rightSources = right.derivedFrom ?? [];
  return leftSources.length === rightSources.length && leftSources.every((value, index) => value === rightSources[index]);
}

async function validateAssetChanges(root: string, current: ProjectRecord, content: ProjectContent) {
  const existingById = new Map(current.assets.map(asset => [asset.id, asset]));
  for (const asset of current.assets) {
    const next = content.assets.find(item => item.id === asset.id);
    if (!next) throw projectError("已登记的素材不能通过整项目保存移除", 409, "PROJECT_ASSET_IMMUTABLE");
    if (!sameAsset(asset, next)) {
      throw projectError("已登记素材的身份、路径和来源不可修改；请保留原素材并登记新的衍生素材", 409, "PROJECT_ASSET_IMMUTABLE");
    }
  }
  for (const asset of content.assets) {
    if (existingById.has(asset.id)) continue;
    const target = await resolveAssetFile(root, asset.path);
    if (target.path !== asset.path) {
      throw projectError("新素材路径必须使用项目内的实际相对路径", 400, "PROJECT_ASSET_INVALID");
    }
    if (asset.sha256) {
      const actual = await hashFile(target.absolute);
      if (actual !== asset.sha256) {
        throw projectError(`素材哈希与文件内容不一致：${asset.path}`, 422, "PROJECT_ASSET_HASH_MISMATCH");
      }
    }
  }
}

export async function saveProject(directory: string, baseRevision: number, input: unknown): Promise<ProjectRecord> {
  const content = projectContentSchema.parse(input);
  const root = resolve(directory);
  return withProjectLock(root, async () => {
    const state = await getProjectState(root);
    if (!state.initialized) throw projectError("项目尚未初始化统一创作工程", 409, "PROJECT_NOT_INITIALIZED");
    const current = state.project;
    assertBaseRevision(current, baseRevision);
    // 整项目保存不管理剪辑计划：不传时保留当前记录，传入且不一致时拒绝，避免旧客户端静默丢失或绕过审批修改。
    if (content.editPlans === undefined) {
      if (current.editPlans !== undefined) content.editPlans = structuredClone(current.editPlans);
    } else if (JSON.stringify(content.editPlans) !== JSON.stringify(current.editPlans ?? [])) {
      throw projectError("剪辑计划只能通过剪辑计划接口修改，不能通过整项目保存覆盖", 409, "EDIT_PLAN_PATCH_REQUIRED");
    }
    const file = join(root, projectFileName);
    const release = lockWorkspaceFiles([file]);
    try {
      await validateAssetChanges(root, current, content);
      const next = nextRecord(current, content);
      await writeAtomic(file, serializeProject(next));
      invalidateProtectionCache(root);
      return next;
    } finally {
      release();
    }
  });
}

const registerAssetInputSchema = z.strictObject({
  baseRevision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  path: projectRelativePath,
  origin: z.enum(["original", "derived"]).optional(),
  derivedFrom: z.array(z.uuid()).min(1).max(128).optional(),
}).superRefine((value, ctx) => {
  if (value.origin === "original" && value.derivedFrom) {
    ctx.addIssue({ code: "custom", path: ["derivedFrom"], message: "原始素材不能声明来源素材" });
  }
  if (value.origin === "derived" && !value.derivedFrom?.length) {
    ctx.addIssue({ code: "custom", path: ["derivedFrom"], message: "衍生素材必须声明来源素材" });
  }
});

export type RegisterAssetInput = z.input<typeof registerAssetInputSchema>;

export async function registerAsset(directory: string, input: RegisterAssetInput): Promise<ProjectRecord> {
  const args = registerAssetInputSchema.parse(input);
  const root = resolve(directory);
  return withProjectLock(root, async () => {
    const state = await getProjectState(root);
    if (!state.initialized) throw projectError("项目尚未初始化统一创作工程", 409, "PROJECT_NOT_INITIALIZED");
    const current = state.project;
    assertBaseRevision(current, args.baseRevision);
    const target = await resolveAssetFile(root, args.path);
    const file = join(root, projectFileName);
    const release = lockWorkspaceFiles([file, target.absolute]);
    try {
      if (current.assets.some(asset => asset.path.toLowerCase() === target.path.toLowerCase())) {
        throw projectError("该文件已登记为项目素材", 409, "PROJECT_ASSET_PATH_EXISTS");
      }
      const origin = args.origin ?? (args.derivedFrom?.length ? "derived" : "original");
      if (args.derivedFrom) {
        for (const sourceId of args.derivedFrom) {
          if (!current.assets.some(asset => asset.id === sourceId)) {
            throw projectError("衍生素材引用的来源素材不存在", 400, "PROJECT_ASSET_SOURCE_MISSING");
          }
        }
      }
      const mention = mentionAssetType(target.path);
      const kind = mention.dataType === "IMAGE" ? "image"
        : mention.dataType === "VIDEO" ? "video"
          : mention.dataType === "AUDIO" ? "audio"
            : mention.dataType === "STRING" ? "text" : "file";
      const content = contentOf(current);
      const asset = {
        id: randomUUID(),
        kind,
        path: target.path,
        mimeType: mention.mimeType,
        sha256: await hashFile(target.absolute),
        origin,
        ...(origin === "derived" ? { derivedFrom: [...args.derivedFrom!] } : {}),
      } satisfies ProjectRecord["assets"][number];
      content.assets.push(asset);
      const next = nextRecord(current, content);
      await writeAtomic(file, serializeProject(next));
      invalidateProtectionCache(root);
      return next;
    } finally {
      release();
    }
  });
}

type ArchiveFiles = ReadonlyMap<string, Uint8Array> | Record<string, Uint8Array>;

function archiveEntries(files: ArchiveFiles) {
  return files instanceof Map ? [...files.entries()] : Object.entries(files);
}

function archiveFile(files: ArchiveFiles, path: string) {
  if (files instanceof Map) return files.get(path);
  const record = files as Record<string, Uint8Array>;
  return Object.hasOwn(record, path) ? record[path] : undefined;
}

export function validateProjectArchive(files: ArchiveFiles): ProjectRecord | null {
  const entry = archiveEntries(files).find(([path]) => !path.includes("/") && path.toLowerCase() === projectFileName);
  if (!entry) return null;
  if (entry[0] !== projectFileName) {
    throw projectError("ZIP 中的工程文件必须命名为 project.json", 422, "PROJECT_INVALID");
  }
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(entry[1]);
  } catch (cause) {
    throw projectError("ZIP 中的工程文件不是有效的 UTF-8 文本", 422, "PROJECT_INVALID_ENCODING", cause);
  }
  const project = parseProjectText(text);
  for (const asset of project.assets) {
    const bytes = archiveFile(files, asset.path);
    if (bytes === undefined) {
      throw projectError(`ZIP 缺少工程引用的素材：${asset.path}`, 422, "PROJECT_ASSET_MISSING");
    }
    if (asset.sha256 && createHash("sha256").update(bytes).digest("hex") !== asset.sha256) {
      throw projectError(`ZIP 中的素材内容与工程记录不一致：${asset.path}`, 422, "PROJECT_ASSET_HASH_MISMATCH");
    }
  }
  return project;
}

// ---- A2：局部领域更新（Creative Plan v2 使用）----
// 只接受按领域对象描述的增量修改，不接受整份工程快照覆盖；每次写入仍校验 baseRevision。

const mutableReferenceIds = z.array(z.uuid()).max(128).refine(values => new Set(values).size === values.length, "引用不能重复");
const mutableName = z.string().trim().min(1).max(120);

const storyPatchSchema = z.strictObject({
  title: z.string().max(200).optional(),
  synopsis: z.string().max(20000).optional(),
  script: z.string().max(2_000_000).optional(),
});

const characterFieldsPatch = z.strictObject({
  name: mutableName.optional(),
  description: z.string().max(8000).optional(),
  referenceAssetIds: mutableReferenceIds.optional(),
});
const sceneFieldsPatch = z.strictObject({
  name: mutableName.optional(),
  description: z.string().max(8000).optional(),
  referenceAssetIds: mutableReferenceIds.optional(),
});
const shotFieldsPatch = z.strictObject({
  order: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),
  sceneId: z.uuid().nullable().optional(),
  characterIds: mutableReferenceIds.optional(),
  description: z.string().max(8000).optional(),
  outputAssetIds: mutableReferenceIds.optional(),
});

function entityChangeSchema<T extends z.ZodRawShape>(fields: z.ZodObject<T>) {
  return z.strictObject({
    id: z.uuid(),
    mode: z.enum(["create", "update"]),
    change: fields,
    expected: fields.optional(),
  });
}

export const projectPatchSchema = z.strictObject({
  story: storyPatchSchema.extend({ expected: storyPatchSchema.optional() }).optional(),
  characters: z.array(entityChangeSchema(characterFieldsPatch)).max(256).optional(),
  scenes: z.array(entityChangeSchema(sceneFieldsPatch)).max(256).optional(),
  shots: z.array(entityChangeSchema(shotFieldsPatch)).max(512).optional(),
  adopt: z.strictObject({
    assetId: z.uuid(),
    path: projectRelativePath,
    origin: z.enum(["original", "derived"]).optional(),
    derivedFrom: z.array(z.uuid()).min(1).max(128).optional(),
    shotId: z.uuid().optional(),
  }).optional(),
  editPlans: z.array(z.strictObject({
    planId: z.uuid(),
    expectedRevision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).nullable(),
    plan: editPlanSchema,
  })).max(16).optional(),
});

export type ProjectPatch = z.input<typeof projectPatchSchema>;
export type ProjectPatchResult = { project: ProjectRecord; changed: boolean; assetId?: string };

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, item]) => item !== undefined)
      .sort(([left], [right]) => left.localeCompare(right));
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${stableJson(item)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function definedFields(value: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined));
}

function assertExpectedFields(current: Record<string, unknown>, expected: Record<string, unknown> | undefined, label: string) {
  for (const [key, value] of Object.entries(expected ?? {})) {
    if (value === undefined) continue;
    if (stableJson(current[key]) !== stableJson(value)) {
      throw projectError(`${label}已被修改，当前修改基于旧内容，不会覆盖新内容`, 409, "PROJECT_ENTITY_CONFLICT");
    }
  }
}

type MutableEntity = { id: string; [key: string]: unknown };

function applyEntityChange(
  list: MutableEntity[],
  change: { id: string; mode: "create" | "update"; change: Record<string, unknown>; expected?: Record<string, unknown> },
  label: string,
  defaults: Record<string, unknown>,
  requiredOnCreate: string[],
) {
  const fields = definedFields(change.change);
  const index = list.findIndex(item => item.id === change.id);
  if (change.mode === "create") {
    for (const key of requiredOnCreate) {
      if (fields[key] === undefined) throw projectError(`${label}新建缺少字段：${key}`, 400, "PROJECT_PATCH_INVALID");
    }
    if (index >= 0) {
      const desired = { ...defaults, ...fields, id: change.id };
      if (stableJson(list[index]) === stableJson(desired)) return false;
      throw projectError(`${label} ID 已存在且内容不同，不会覆盖已有对象`, 409, "PROJECT_ENTITY_CONFLICT");
    }
    list.push({ ...defaults, ...fields, id: change.id });
    return true;
  }
  if (index < 0) throw projectError(`${label}不存在`, 404, "PROJECT_ENTITY_NOT_FOUND");
  if (Object.keys(fields).length === 0) throw projectError(`${label}更新没有提供任何字段`, 400, "PROJECT_PATCH_INVALID");
  assertExpectedFields(list[index], change.expected, label);
  list[index] = { ...list[index], ...fields };
  return true;
}

async function applyProjectPatch(root: string, content: ProjectContent, patch: z.infer<typeof projectPatchSchema>): Promise<string | undefined> {
  if (patch.story) {
    const { expected, ...fields } = patch.story;
    const defined = definedFields(fields);
    if (Object.keys(defined).length === 0) throw projectError("故事更新没有提供任何字段", 400, "PROJECT_PATCH_INVALID");
    assertExpectedFields(content.story as unknown as Record<string, unknown>, expected, "故事");
    content.story = { ...content.story, ...defined };
  }
  for (const change of patch.characters ?? []) {
    applyEntityChange(content.characters as unknown as MutableEntity[], change, "角色", { description: "", referenceAssetIds: [] }, ["name"]);
  }
  for (const change of patch.scenes ?? []) {
    applyEntityChange(content.scenes as unknown as MutableEntity[], change, "场景", { description: "", referenceAssetIds: [] }, ["name"]);
  }
  for (const change of patch.shots ?? []) {
    applyEntityChange(content.shots as unknown as MutableEntity[], change, "镜头", { sceneId: null, characterIds: [], description: "", outputAssetIds: [] }, ["order"]);
  }
  let adoptedAssetId: string | undefined;
  if (patch.editPlans?.length) {
    const plans = content.editPlans ?? [];
    for (const item of patch.editPlans) {
      if (item.plan.id !== item.planId) throw projectError("剪辑计划补丁的 planId 与计划对象不一致", 400, "PROJECT_PATCH_INVALID");
      const index = plans.findIndex(plan => plan.id === item.planId);
      const previous = index >= 0 ? plans[index] : undefined;
      if (item.expectedRevision === null) {
        if (previous) throw projectError("剪辑计划 ID 已存在，不会覆盖已有计划", 409, "PROJECT_ENTITY_CONFLICT");
        assertEditPlanTransition(undefined, item.plan);
        plans.push(structuredClone(item.plan));
        continue;
      }
      if (!previous) throw projectError("剪辑计划不存在", 404, "PROJECT_ENTITY_NOT_FOUND");
      if (previous.revision !== item.expectedRevision) {
        throw projectError(`剪辑计划已更新（当前 revision ${previous.revision}），请重新读取后再修改`, 409, "EDIT_PLAN_CONFLICT");
      }
      assertEditPlanTransition(previous, item.plan);
      plans[index] = structuredClone(item.plan);
    }
    content.editPlans = plans;
  }
  if (patch.adopt) {
    const adopt = patch.adopt;
    const target = await resolveAssetFile(root, adopt.path);
    if (target.path !== adopt.path) throw projectError("素材路径必须使用项目内的实际相对路径", 400, "PROJECT_ASSET_INVALID");
    const sha256 = await hashFile(target.absolute);
    const existingByPath = content.assets.find(asset => asset.path.toLowerCase() === target.path.toLowerCase());
    if (existingByPath) {
      if (existingByPath.sha256 !== sha256) {
        throw projectError("同一路径已登记不同内容的素材，不会覆盖已有素材", 409, "PROJECT_ASSET_CONFLICT");
      }
      adoptedAssetId = existingByPath.id;
    } else {
      if (content.assets.some(asset => asset.id === adopt.assetId)) {
        throw projectError("素材 ID 已被其他素材占用，不会覆盖已有素材", 409, "PROJECT_ENTITY_CONFLICT");
      }
      const origin = adopt.origin ?? (adopt.derivedFrom?.length ? "derived" : "original");
      if (origin === "derived" && !adopt.derivedFrom?.length) throw projectError("衍生素材必须声明来源素材", 400, "PROJECT_PATCH_INVALID");
      if (origin === "original" && adopt.derivedFrom?.length) throw projectError("原始素材不能声明来源素材", 400, "PROJECT_PATCH_INVALID");
      for (const sourceId of adopt.derivedFrom ?? []) {
        if (!content.assets.some(asset => asset.id === sourceId)) throw projectError("衍生素材引用的来源素材不存在", 400, "PROJECT_ASSET_SOURCE_MISSING");
      }
      const mention = mentionAssetType(target.path);
      const kind = mention.dataType === "IMAGE" ? "image"
        : mention.dataType === "VIDEO" ? "video"
          : mention.dataType === "AUDIO" ? "audio"
            : mention.dataType === "STRING" ? "text" : "file";
      content.assets.push({
        id: adopt.assetId,
        kind,
        path: target.path,
        mimeType: mention.mimeType,
        sha256,
        origin,
        ...(origin === "derived" ? { derivedFrom: [...adopt.derivedFrom!] } : {}),
      } as ProjectContent["assets"][number]);
      adoptedAssetId = adopt.assetId;
    }
    if (adopt.shotId) {
      const shot = content.shots.find(item => item.id === adopt.shotId);
      if (!shot) throw projectError("镜头不存在", 404, "PROJECT_ENTITY_NOT_FOUND");
      if (!shot.outputAssetIds.includes(adoptedAssetId)) shot.outputAssetIds = [...shot.outputAssetIds, adoptedAssetId];
    }
  }
  return adoptedAssetId;
}

export async function patchProject(directory: string, baseRevision: number, input: ProjectPatch): Promise<ProjectPatchResult> {
  const patch = projectPatchSchema.parse(input);
  const root = resolve(directory);
  return withProjectLock(root, async () => {
    const state = await getProjectState(root);
    if (!state.initialized) throw projectError("项目尚未初始化统一创作工程", 409, "PROJECT_NOT_INITIALIZED");
    const current = state.project;
    assertBaseRevision(current, baseRevision);
    const content = contentOf(current);
    const before = stableJson(content);
    const assetId = await applyProjectPatch(root, content, patch);
    if (stableJson(content) === before) {
      return { project: current, changed: false, ...(assetId ? { assetId } : {}) };
    }
    try {
      projectContentSchema.parse(content);
    } catch (cause) {
      const detail = cause instanceof z.ZodError
        ? cause.issues.slice(0, 4)
            .map(issue => `${issue.path.length ? issue.path.join(".") : "根对象"}: ${issue.message}`)
            .join("；")
        : "";
      throw projectError(
        `工程修改不符合 schema 或跨实体引用校验${detail ? `（${detail}）` : ""}，原文件未修改`,
        422,
        "PROJECT_PATCH_INVALID",
        cause,
      );
    }
    const next = nextRecord(current, content);
    const file = join(root, projectFileName);
    const release = lockWorkspaceFiles([file]);
    try {
      await writeAtomic(file, serializeProject(next));
      invalidateProtectionCache(root);
      return { project: next, changed: true, ...(assetId ? { assetId } : {}) };
    } finally {
      release();
    }
  });
}

