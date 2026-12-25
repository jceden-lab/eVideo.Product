/**
 * EVIDEO-V2-PRODUCT-MATURITY-M3：项目内容视图（只读）。
 *
 * 数据来源只有统一创作工程 project.json（Project Model v1，apps/server/src/utils/project/schema.ts）。
 * 本模块不新增持久化字段、不写回工程、不做本地缓存，只把现有字段整理成界面可用的视图模型；
 * 不依赖 Vue / axios / DOM，可在 verification 中直接验证。
 */

import { translate } from "@toonflow/i18n";

export type ProjectAssetKind = "image" | "video" | "audio" | "text" | "file";

export type ProjectContentStory = { title: string; synopsis: string; script: string };
export type ProjectContentCharacter = { id: string; name: string; description: string; referenceAssetIds: string[] };
export type ProjectContentScene = { id: string; name: string; description: string; referenceAssetIds: string[] };
export type ProjectContentShot = {
  id: string;
  order: number;
  sceneId: string | null;
  characterIds: string[];
  description: string;
  outputAssetIds: string[];
};
export type ProjectContentAsset = {
  id: string;
  kind: ProjectAssetKind;
  path: string;
  mimeType?: string;
  sha256?: string;
  origin: "original" | "derived";
  derivedFrom?: string[];
};
export type ProjectContentEditPlan = { status: string; outputAssetId?: string };
export type ProjectContentRecord = {
  id: string;
  revision: number;
  createdAt: number;
  updatedAt: number;
  story: ProjectContentStory;
  characters: ProjectContentCharacter[];
  scenes: ProjectContentScene[];
  shots: ProjectContentShot[];
  assets: ProjectContentAsset[];
  editPlans: ProjectContentEditPlan[];
};
/** 与 GET /api/project/get 的 data 同形：{ initialized, project }。 */
export type ProjectContentState = { initialized: boolean; project: ProjectContentRecord | null };

export const projectContentUnreadableMessage = "工程数据无法读取，请重新读取或重新打开项目。";

const assetKinds: readonly ProjectAssetKind[] = ["image", "video", "audio", "text", "file"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function textValue(value: unknown) {
  return typeof value === "string" ? value : "";
}

function idList(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item.length > 0) : [];
}

function finiteNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function parseStory(value: unknown): ProjectContentStory {
  const story = isRecord(value) ? value : {};
  return { title: textValue(story.title), synopsis: textValue(story.synopsis), script: textValue(story.script) };
}

function parseAsset(value: unknown): ProjectContentAsset | null {
  if (!isRecord(value)) return null;
  const id = textValue(value.id);
  const path = textValue(value.path);
  if (!id || !path) return null;
  const kind = assetKinds.includes(value.kind as ProjectAssetKind) ? (value.kind as ProjectAssetKind) : "file";
  const derivedFrom = idList(value.derivedFrom);
  return {
    id,
    kind,
    path,
    origin: value.origin === "derived" ? "derived" : "original",
    ...(typeof value.mimeType === "string" && value.mimeType ? { mimeType: value.mimeType } : {}),
    ...(typeof value.sha256 === "string" && value.sha256 ? { sha256: value.sha256 } : {}),
    ...(derivedFrom.length ? { derivedFrom } : {}),
  };
}

function parseEditPlan(value: unknown): ProjectContentEditPlan | null {
  if (!isRecord(value)) return null;
  const status = textValue(value.status);
  if (!status) return null;
  return { status, ...(typeof value.outputAssetId === "string" && value.outputAssetId ? { outputAssetId: value.outputAssetId } : {}) };
}

/**
 * 把 /api/project/get 的 data 解析成只读视图模型。
 * 结构不符合预期时抛出 projectContentUnreadableMessage，由界面显示明确错误，不猜测内容。
 */
export function parseProjectContentState(raw: unknown): ProjectContentState {
  if (!isRecord(raw)) throw new Error(translate("工程数据无法读取，请重新读取或重新打开项目。"));
  if (raw.initialized === false) return { initialized: false, project: null };
  if (raw.initialized !== true || !isRecord(raw.project)) throw new Error(translate("工程数据无法读取，请重新读取或重新打开项目。"));
  const project = raw.project;
  const id = textValue(project.id);
  if (!id || typeof project.revision !== "number" || !Number.isFinite(project.revision)) {
    throw new Error(translate("工程数据无法读取，请重新读取或重新打开项目。"));
  }
  const characters = (Array.isArray(project.characters) ? project.characters : []).flatMap(value => {
    if (!isRecord(value)) return [];
    const characterId = textValue(value.id);
    if (!characterId) return [];
    return [{
      id: characterId,
      name: textValue(value.name),
      description: textValue(value.description),
      referenceAssetIds: idList(value.referenceAssetIds),
    }];
  });
  const scenes = (Array.isArray(project.scenes) ? project.scenes : []).flatMap(value => {
    if (!isRecord(value)) return [];
    const sceneId = textValue(value.id);
    if (!sceneId) return [];
    return [{
      id: sceneId,
      name: textValue(value.name),
      description: textValue(value.description),
      referenceAssetIds: idList(value.referenceAssetIds),
    }];
  });
  const shots = (Array.isArray(project.shots) ? project.shots : []).flatMap(value => {
    if (!isRecord(value)) return [];
    const shotId = textValue(value.id);
    if (!shotId) return [];
    return [{
      id: shotId,
      order: finiteNumber(value.order),
      sceneId: typeof value.sceneId === "string" && value.sceneId ? value.sceneId : null,
      characterIds: idList(value.characterIds),
      description: textValue(value.description),
      outputAssetIds: idList(value.outputAssetIds),
    }];
  });
  const assets = (Array.isArray(project.assets) ? project.assets : []).flatMap(value => {
    const asset = parseAsset(value);
    return asset ? [asset] : [];
  });
  const editPlans = (Array.isArray(project.editPlans) ? project.editPlans : []).flatMap(value => {
    const plan = parseEditPlan(value);
    return plan ? [plan] : [];
  });
  return {
    initialized: true,
    project: {
      id,
      revision: project.revision,
      createdAt: finiteNumber(project.createdAt),
      updatedAt: finiteNumber(project.updatedAt),
      story: parseStory(project.story),
      characters,
      scenes,
      shots,
      assets,
      editPlans,
    },
  };
}

// ---- 展示用文案 ----

export function snippet(value: string, max = 40) {
  const text = value.replace(/\s+/g, " ").trim();
  if (!text) return "";
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}

export function assetKindLabel(kind: ProjectAssetKind) {
  return {
    image: translate("图片"), video: translate("视频"), audio: translate("音频"),
    text: translate("文本"), file: translate("其他文件"),
  }[kind];
}

export function assetOriginLabel(origin: ProjectContentAsset["origin"]) {
  return origin === "derived" ? translate("衍生素材") : translate("原始素材");
}

/** 素材预览方式：只有真实存在的图片/视频/音频才提供预览，其余类型只显示基本信息。 */
export function previewModeForAsset(asset: Pick<ProjectContentAsset, "kind">): "image" | "video" | "audio" | "none" {
  return asset.kind === "image" || asset.kind === "video" || asset.kind === "audio" ? asset.kind : "none";
}

const internalNamePattern = /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{16,})$/i;

function fileNameOf(path: string) {
  const parts = path.replaceAll("\\", "/").split("/").filter(Boolean);
  return parts.at(-1) ?? "";
}

/** 素材的展示名：只显示文件名；文件名本身像内部标识时改用按类型编号的名称。 */
export function assetDisplayName(asset: Pick<ProjectContentAsset, "kind" | "path">, index: number) {
  const file = fileNameOf(asset.path);
  const stem = file.replace(/\.[^.]+$/, "");
  if (!stem || internalNamePattern.test(stem)) return translate("{0}素材 {1}", [assetKindLabel(asset.kind), index + 1]);
  return file;
}

export function shotDisplayTitle(shot: Pick<ProjectContentShot, "order">) {
  const order = Number.isFinite(shot.order) && shot.order > 0 ? Math.floor(shot.order) : 0;
  return order ? translate("镜头 {0}", [String(order).padStart(2, "0")]) : translate("未编号镜头");
}

export function formatProjectTime(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "";
  const date = new Date(value);
  const pad = (input: number) => String(input).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// ---- 导航 ----

export type ContentKind = "story" | "character" | "scene" | "shot" | "asset";
export type ContentSelection = { kind: ContentKind; id: string };
export type ContentNavItem = { key: string; kind: ContentKind; id: string; title: string; subtitle: string };
export type ContentNavGroup = { kind: ContentKind; label: string; count: number; items: ContentNavItem[]; emptyText: string };

export const storySelectionId = "story";
export const overviewSelectionKey = "overview";

export function contentSelectionKey(selection: ContentSelection) {
  return `${selection.kind}:${selection.id}`;
}

/** 在导航里定位当前选中的内容；内容被删除或切换工程后返回 null（界面回到工程概览）。 */
export function findContentNavItem(groups: ContentNavGroup[], selection: ContentSelection | null): ContentNavItem | null {
  if (!selection) return null;
  const key = contentSelectionKey(selection);
  return groups.flatMap(group => group.items).find(item => item.key === key) ?? null;
}

/** 同一工程的 revision 只会递增：更小的 revision 说明响应已经过期，必须整包丢弃。 */
export function isStaleProjectContent(previous: ProjectContentRecord | null, next: ProjectContentRecord | null) {
  return !!next && !!previous && next.id === previous.id && next.revision < previous.revision;
}

export type ProjectContentResponseCheck = {
  requestDirectory: string;
  currentDirectory: string | undefined;
  requestToken: number;
  currentToken: number;
  previous: ProjectContentRecord | null;
  next: ProjectContentRecord | null;
};

/**
 * 异步读取结果是否仍属于「当前正在查看的项目」：目录已切换、请求已被更新的请求取代，
 * 或返回的是同一工程的更旧 revision 时，整包丢弃，避免把上一个项目或旧内容显示到当前视图。
 */
export function shouldAcceptProjectContentResponse(check: ProjectContentResponseCheck) {
  if (!check.currentDirectory || check.requestDirectory !== check.currentDirectory) return false;
  if (check.requestToken !== check.currentToken) return false;
  return !isStaleProjectContent(check.previous, check.next);
}

export function hasStory(project: Pick<ProjectContentRecord, "story">) {
  return !!(project.story.title.trim() || project.story.synopsis.trim() || project.story.script.trim());
}

/** 分类与数量完全由当前工程数据决定；空分类保留并给出空状态文案。 */
export function buildContentNavigation(project: ProjectContentRecord): ContentNavGroup[] {
  const storyItems: ContentNavItem[] = hasStory(project)
    ? [{
      key: contentSelectionKey({ kind: "story", id: storySelectionId }),
      kind: "story",
      id: storySelectionId,
      title: project.story.title.trim() || translate("未命名故事"),
      subtitle: snippet(project.story.synopsis || project.story.script, 28) || translate("还没有填写故事简介"),
    }]
    : [];
  const characters: ContentNavItem[] = project.characters.map(character => ({
    key: contentSelectionKey({ kind: "character", id: character.id }),
    kind: "character",
    id: character.id,
    title: character.name.trim() || translate("未命名角色"),
    subtitle: snippet(character.description, 28) || translate("还没有角色设定"),
  }));
  const scenes: ContentNavItem[] = project.scenes.map(scene => ({
    key: contentSelectionKey({ kind: "scene", id: scene.id }),
    kind: "scene",
    id: scene.id,
    title: scene.name.trim() || translate("未命名场景"),
    subtitle: snippet(scene.description, 28) || translate("还没有环境描述"),
  }));
  const shots: ContentNavItem[] = [...project.shots]
    .sort((left, right) => left.order - right.order)
    .map(shot => ({
      key: contentSelectionKey({ kind: "shot", id: shot.id }),
      kind: "shot",
      id: shot.id,
      title: shotDisplayTitle(shot),
      subtitle: snippet(shot.description, 28) || translate("还没有镜头描述"),
    }));
  const assets: ContentNavItem[] = project.assets.map((asset, index) => ({
    key: contentSelectionKey({ kind: "asset", id: asset.id }),
    kind: "asset",
    id: asset.id,
    title: assetDisplayName(asset, index),
    subtitle: assetKindLabel(asset.kind),
  }));
  return [
    { kind: "story", label: translate("故事"), count: storyItems.length, items: storyItems, emptyText: translate("还没有故事") },
    { kind: "character", label: translate("角色"), count: characters.length, items: characters, emptyText: translate("还没有角色") },
    { kind: "scene", label: translate("场景"), count: scenes.length, items: scenes, emptyText: translate("还没有场景") },
    { kind: "shot", label: translate("镜头"), count: shots.length, items: shots, emptyText: translate("还没有镜头") },
    { kind: "asset", label: translate("素材"), count: assets.length, items: assets, emptyText: translate("还没有素材") },
  ];
}

// ---- 关联关系（全部由现有引用字段派生） ----

export type ProjectContentRelations = {
  characterById: Map<string, ProjectContentCharacter>;
  sceneById: Map<string, ProjectContentScene>;
  shotById: Map<string, ProjectContentShot>;
  assetById: Map<string, ProjectContentAsset>;
  assetIndexById: Map<string, number>;
  shotsByCharacter: Map<string, ProjectContentShot[]>;
  shotsByScene: Map<string, ProjectContentShot[]>;
  charactersByAsset: Map<string, ProjectContentCharacter[]>;
  scenesByAsset: Map<string, ProjectContentScene[]>;
  shotsByOutputAsset: Map<string, ProjectContentShot[]>;
  assetsDerivedFrom: Map<string, ProjectContentAsset[]>;
};

function pushInto<T>(map: Map<string, T[]>, key: string, value: T) {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

export function buildContentRelations(project: ProjectContentRecord): ProjectContentRelations {
  const relations: ProjectContentRelations = {
    characterById: new Map(project.characters.map(item => [item.id, item])),
    sceneById: new Map(project.scenes.map(item => [item.id, item])),
    shotById: new Map(project.shots.map(item => [item.id, item])),
    assetById: new Map(project.assets.map(item => [item.id, item])),
    assetIndexById: new Map(project.assets.map((item, index) => [item.id, index])),
    shotsByCharacter: new Map(),
    shotsByScene: new Map(),
    charactersByAsset: new Map(),
    scenesByAsset: new Map(),
    shotsByOutputAsset: new Map(),
    assetsDerivedFrom: new Map(),
  };
  for (const shot of project.shots) {
    // 只登记工程里真实存在的对象：悬空引用（例如素材记录被删除）不会出现在任何关联里。
    for (const characterId of shot.characterIds) if (relations.characterById.has(characterId)) pushInto(relations.shotsByCharacter, characterId, shot);
    if (shot.sceneId && relations.sceneById.has(shot.sceneId)) pushInto(relations.shotsByScene, shot.sceneId, shot);
    for (const assetId of shot.outputAssetIds) if (relations.assetById.has(assetId)) pushInto(relations.shotsByOutputAsset, assetId, shot);
  }
  for (const character of project.characters) {
    for (const assetId of character.referenceAssetIds) if (relations.assetById.has(assetId)) pushInto(relations.charactersByAsset, assetId, character);
  }
  for (const scene of project.scenes) {
    for (const assetId of scene.referenceAssetIds) if (relations.assetById.has(assetId)) pushInto(relations.scenesByAsset, assetId, scene);
  }
  for (const asset of project.assets) {
    for (const sourceId of asset.derivedFrom ?? []) {
      const source = relations.assetById.get(sourceId);
      if (source) pushInto(relations.assetsDerivedFrom, asset.id, source);
    }
  }
  // 镜头关联一律按镜头顺序排列，界面无需再排序。
  for (const map of [relations.shotsByCharacter, relations.shotsByScene, relations.shotsByOutputAsset]) {
    for (const list of map.values()) list.sort((left, right) => left.order - right.order);
  }
  return relations;
}

// ---- 工程概览与下一步引导 ----

export type ProjectContentSummary = {
  hasStory: boolean;
  storyTitle: string;
  characterCount: number;
  sceneCount: number;
  shotCount: number;
  assetCount: number;
  imageCount: number;
  videoCount: number;
  visualShotCount: number;
  succeededEditPlanCount: number;
  hasEditOutput: boolean;
};

export function summarizeProjectContent(project: ProjectContentRecord): ProjectContentSummary {
  const succeeded = project.editPlans.filter(plan => plan.status === "succeeded");
  return {
    hasStory: hasStory(project),
    storyTitle: project.story.title.trim(),
    characterCount: project.characters.length,
    sceneCount: project.scenes.length,
    shotCount: project.shots.length,
    assetCount: project.assets.length,
    imageCount: project.assets.filter(asset => asset.kind === "image").length,
    videoCount: project.assets.filter(asset => asset.kind === "video").length,
    visualShotCount: project.shots.filter(shot => shot.outputAssetIds.length > 0).length,
    succeededEditPlanCount: succeeded.length,
    hasEditOutput: succeeded.some(plan => !!plan.outputAssetId),
  };
}

export type ProjectNextStepId = "story" | "characters" | "scenes" | "shots" | "visuals" | "video" | "editing" | "finished";

export type ProjectNextStep = {
  id: ProjectNextStepId;
  title: string;
  description: string;
  /** 引导按钮文案；点击只把建议写入对话草稿，不会自动发送或执行。 */
  actionLabel?: string;
  prompt?: string;
  /** 当前内测策略限制说明；没有限制时不出现。 */
  note?: string;
};

/** 当前内测版本未开放真实图片/视频生成的说明（与 M2 计划卡的限制文案一致）。 */
export const mediaCapabilityNote = "当前版本尚未开放真实图片和视频生成，AI 不会生成新的图片或视频素材。";

function localizedMediaCapabilityNote() {
  return translate("当前版本尚未开放真实图片和视频生成，AI 不会生成新的图片或视频素材。");
}

/**
 * 根据当前工程真实状态给出唯一的下一步引导；已经具备的内容不会重复推荐。
 * 返回的 prompt 只是建议草稿，仍需用户在对话里确认发送，执行前还要确认创作计划。
 */
export function resolveNextStep(project: ProjectContentRecord): ProjectNextStep {
  const summary = summarizeProjectContent(project);
  if (!summary.hasStory) {
    return {
      id: "story",
      title: translate("从对话开始创作故事"),
      description: translate("告诉 AI 你想要的题材或画面，它会先给出故事标题、简介和正文，再陪你逐步设计角色、场景和分镜。"),
      actionLabel: translate("在对话中写故事"),
      prompt: translate("请帮我为这个项目创作一个故事：给出标题、简介和正文。"),
    };
  }
  if (summary.characterCount === 0) {
    return {
      id: "characters",
      title: translate("继续设计故事角色"),
      description: translate("故事已经写好了，接下来可以让 AI 根据故事设计角色：名称、外观、性格和背景。"),
      actionLabel: translate("在对话中设计角色"),
      prompt: translate("请根据当前故事，帮我设计主要角色，写清每个角色的名称、外观、性格和背景。"),
    };
  }
  if (summary.sceneCount === 0) {
    return {
      id: "scenes",
      title: translate("继续设计故事场景"),
      description: translate("角色已经有了，接下来可以让 AI 为故事设计场景，写清每个场景的名称和环境描述。"),
      actionLabel: translate("在对话中设计场景"),
      prompt: translate("请根据当前故事和角色，帮我设计主要场景，写清每个场景的名称和环境描述。"),
    };
  }
  if (summary.shotCount === 0) {
    return {
      id: "shots",
      title: translate("开始规划分镜"),
      description: translate("故事、角色和场景都已就绪，可以开始规划分镜：每个镜头的描述、所属场景和出场角色。"),
      actionLabel: translate("在对话中规划分镜"),
      prompt: translate("请根据当前故事、角色和场景，帮我规划分镜：为每个镜头写清描述，并标明所属场景和出场角色。"),
    };
  }
  if (summary.visualShotCount === 0) {
    return {
      id: "visuals",
      title: translate("为镜头规划视觉素材"),
      description: translate("镜头已经规划好了，但还没有任何镜头关联到素材。可以先完善镜头描述，为后续素材制作做准备。"),
      actionLabel: translate("在对话中完善镜头描述"),
      prompt: translate("请帮我检查现有镜头，补全每个镜头的画面描述（景别、构图、光线），为后续制作视觉素材做准备。"),
      note: localizedMediaCapabilityNote(),
    };
  }
  if (summary.videoCount === 0) {
    return {
      id: "video",
      title: translate("准备视频素材以继续剪辑"),
      description: translate("已有镜头关联了素材，但项目中还没有视频素材，暂时无法剪辑成片。可以先检查镜头与素材的对应关系。"),
      actionLabel: translate("在对话中检查镜头与素材"),
      prompt: translate("请帮我核对每个镜头的描述和已关联的素材，指出还缺哪些视频素材，并把镜头描述补充完整。"),
      note: localizedMediaCapabilityNote(),
    };
  }
  if (!summary.hasEditOutput) {
    return {
      id: "editing",
      title: translate("继续完成剪辑与导出"),
      description: translate("镜头和视频素材都已就绪，可以请 AI 制定剪辑计划：安排片段顺序与时长，确认后再渲染成片。"),
      actionLabel: translate("在对话中创建剪辑计划"),
      prompt: translate("请根据项目中已有的视频素材，帮我创建一个剪辑计划：安排片段顺序和时长。"),
    };
  }
  return {
    id: "finished",
    title: translate("项目内容已基本完整"),
    description: translate("故事、角色、场景、镜头、素材和成片都已具备。可以继续在对话中调整任意内容，修改会立刻反映到项目内容视图。"),
  };
}

// ---- 对话与工程视图联动 ----

export const projectContentUpdatedEvent = "toonflow:project-updated";

/** 会写入统一创作工程的受控 Agent 工具（M1/M2 既有工具，未新增）。 */
export const projectContentWritingTools: readonly string[] = [
  "executeCreativeStep",
  "executeCreativePlan",
  "submitEditPlan",
  "startEditRender",
  "getEditRenderStatus",
];

/**
 * 判断一个 Agent 事件是否意味着工程内容可能已经变化。
 * 只用于触发一次重新读取 /api/project/get；不改变事件归并、执行或确认流程。
 */
export function isProjectContentChangedEvent(event: unknown): boolean {
  if (!event || typeof event !== "object") return false;
  const value = event as { type?: unknown; tool?: { name?: unknown; status?: unknown }; event?: unknown };
  if (value.type === "subAgentEvent") return isProjectContentChangedEvent(value.event);
  if (value.type === "done" || value.type === "error") return true;
  if (value.type !== "tool" || !value.tool) return false;
  const status = typeof value.tool.status === "string" ? value.tool.status : "";
  const name = typeof value.tool.name === "string" ? value.tool.name : "";
  return status !== "running" && projectContentWritingTools.includes(name);
}
