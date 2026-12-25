import { afterAll, afterEach, beforeEach, test } from "bun:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

/**
 * EVIDEO-V2-PRODUCT-MATURITY-M3 项目内容视图与主画布产品化。
 *
 * 覆盖：项目内容视图模型（只读，不改 Project Model）、动态空状态与下一步引导、
 * 对话创作/修改后工程视图同步、项目切换与刷新恢复、异常反馈、以及不显示虚假产物。
 * 端到端部分使用确定性回环对话服务与本机合成图片模型，不连接外部网络，不调用真实图片/视频 Provider。
 */

const root = await mkdtemp(join(tmpdir(), "evideo-m3-project-content-"));
const dataDirectory = join(root, "data");
await mkdir(dataDirectory, { recursive: true });
process.env.TOONFLOW_DATA_DIR = dataDirectory;

const content = await import("../toonflow/apps/web/src/lib/projectContentModel.ts");

const {
  setModelExecutionMode,
  syntheticLoopbackConnectionId,
  syntheticLoopbackImageModelId,
} = await import("../toonflow/packages/modelCatalog/controlledExecution.ts");
const { setLocalModelCatalogHost } = await import("../toonflow/packages/modelCatalog/host.ts");
const { seedSyntheticLoopbackCatalog, startSyntheticLoopbackServer } = await import("../toonflow/apps/desktop/src/syntheticLoopback.ts");
const { createProductIdentity } = await import("../toonflow/packages/assets/productProfile.ts");
const { authorizedLicenseAuthority, cleanupServerLicenseEnforcement } = await import("./serverLicenseTestKit.ts");
const project = await import("../toonflow/apps/server/src/utils/project/index.ts");
const creative = await import("../toonflow/apps/server/src/utils/creativeRuns.ts");

type CatalogSnapshotV2 = import("../toonflow/packages/modelCatalog/catalogV2.ts").CatalogSnapshotV2;
type CatalogChange = import("../toonflow/packages/modelCatalog/catalogOperations.ts").CatalogChange;
type ModelCatalogV2 = import("../toonflow/packages/modelCatalog/catalogV2.ts").ModelCatalogV2;
const { applyCatalogChange } = await import("../toonflow/packages/modelCatalog/catalogOperations.ts");
const { validateCatalogV2 } = await import("../toonflow/packages/modelCatalog/catalogV2.ts");

const now = 1_800_003_000_000;
const servers: ReturnType<typeof Bun.serve>[] = [];

function memoryStore() {
  let revision = 0;
  let catalog: ModelCatalogV2 = { connections: [], models: [], defaults: {} };
  let keys: Record<string, string> = {};
  const read = (): CatalogSnapshotV2 => ({
    revision,
    schemaVersion: 2,
    writeEpoch: 1,
    catalog: validateCatalogV2(catalog, keys, "production"),
    credentialRefs: Object.fromEntries(Object.keys(keys).map(id => [id, "stored" as const])),
    credentialStatus: Object.fromEntries(Object.keys(keys).map(id => [id, "stored" as const])),
    compatibility: { catalogReadOnly: false, unavailable: [] },
    buildScope: "production",
  });
  return {
    read,
    readSecret: () => "stub-chat-key",
    save(value: unknown): CatalogSnapshotV2 {
      const change = value as CatalogChange;
      const result = applyCatalogChange(catalog, keys, { ...change, revision } as CatalogChange, {
        now,
        buildScope: "production",
        protectedSecret: change.kind === "connection" && change.credentialAction === "replace"
          ? `cipher:${change.connectionId}` : undefined,
      });
      catalog = result.catalog;
      keys = result.keys;
      revision++;
      return read();
    },
  };
}

type Decision =
  | { kind: "text"; content: string }
  | { kind: "tool"; name: string; args: unknown };

type StubMessage = { role?: string; content?: unknown; tool_call_id?: string; tool_calls?: { id?: string; function?: { name?: string; arguments?: string } }[] };

function messageText(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(item => item && typeof item === "object" && "text" in item ? String((item as { text?: unknown }).text ?? "") : "").join("");
  return "";
}

function toolResults(messages: StubMessage[]) {
  const names = new Map<string, string>();
  for (const message of messages) for (const call of message.tool_calls ?? []) names.set(call.id ?? "", call.function?.name ?? "");
  return messages.flatMap(message => message.role !== "tool" || !message.tool_call_id ? [] : [{
    name: names.get(message.tool_call_id) ?? "",
    data: (() => { try { return JSON.parse(messageText(message.content)) as Record<string, any>; } catch { return undefined; } })(),
  }]);
}

function scriptedChatServer(decide: (messages: StubMessage[]) => Decision) {
  let callIndex = 0;
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      if (url.pathname === "/v1/models" && request.method === "GET") {
        return Response.json({ object: "list", data: [{ id: "stub-chat", object: "model" }] });
      }
      if (url.pathname !== "/v1/chat/completions" || request.method !== "POST") return new Response("not found", { status: 404 });
      const body = await request.json() as { messages?: StubMessage[] };
      const decision = decide(body.messages ?? []);
      const created = Math.floor(Date.now() / 1000);
      const chunk = (delta: Record<string, unknown>, finish: string | null = null) => `data: ${JSON.stringify({
        id: "chatcmpl-m3-stub", object: "chat.completion.chunk", created, model: "stub-chat",
        choices: [{ index: 0, delta, finish_reason: finish }],
      })}\n\n`;
      if (decision.kind === "text") {
        return new Response(`${chunk({ role: "assistant", content: decision.content })}${chunk({}, "stop")}data: [DONE]\n\n`, {
          headers: { "content-type": "text/event-stream; charset=utf-8" },
        });
      }
      const id = `call_m3_stub_${Date.now()}_${++callIndex}`;
      const args = JSON.stringify(decision.args);
      return new Response(`${chunk({ role: "assistant", content: null, tool_calls: [{ index: 0, id, type: "function", function: { name: decision.name, arguments: "" } }] })}${chunk({ tool_calls: [{ index: 0, function: { arguments: args } }] })}${chunk({}, "tool_calls")}data: [DONE]\n\n`, {
        headers: { "content-type": "text/event-stream; charset=utf-8" },
      });
    },
  });
  servers.push(server);
  return { origin: `http://127.0.0.1:${server.port}` };
}

function useStubChat(store: ReturnType<typeof memoryStore>, origin: string, modelId = "stub-chat") {
  store.save({
    kind: "connection",
    revision: store.read().revision,
    connectionId: "eVideoM3StubChat",
    connection: {
      name: "回环对话测试服务",
      protocolId: "openai-completions",
      endpoint: `${origin}/v1`,
      enabled: true,
      config: { timeout: 30, retries: 0, headers: [], organization: "" },
    },
    models: [{ id: modelId, remoteModelId: modelId, displayName: "回环对话模型", enabled: true, capabilities: [{ id: "chat" }] }],
    credentialAction: "replace",
    secret: "stub-chat-key",
  });
  store.save({ kind: "default", revision: store.read().revision, capabilityId: "chat", model: { connectionId: "eVideoM3StubChat", modelId } });
}

function sseEvents(text: string) {
  return text.split("\n").map(line => line.trim()).filter(Boolean).map(line => {
    try { return JSON.parse(line) as Record<string, any>; } catch { return undefined; }
  }).filter((item): item is Record<string, any> => !!item);
}

async function workspaceDirectory(label: string) {
  const directory = join(dataDirectory, "workspaces", `${label}-${crypto.randomUUID().slice(0, 8)}`);
  await mkdir(directory, { recursive: true });
  await project.initializeProject(directory);
  return directory;
}

let loopback: ReturnType<typeof startSyntheticLoopbackServer> | undefined;
let store: ReturnType<typeof memoryStore>;

beforeEach(() => {
  setModelExecutionMode("controlledBeta");
  store = memoryStore();
  loopback = startSyntheticLoopbackServer();
  seedSyntheticLoopbackCatalog(store, loopback.origin);
  setLocalModelCatalogHost({ read: () => store.read(), readSecret: () => "synthetic-local-key" });
});

afterEach(() => {
  setModelExecutionMode("standard");
  setLocalModelCatalogHost();
  loopback?.stop();
  loopback = undefined;
});

afterAll(async () => {
  cleanupServerLicenseEnforcement();
  await Promise.all(servers.map(server => server.stop(true)));
  if (!resolve(root).startsWith(`${resolve(tmpdir())}\\`)) throw new Error("测试清理路径越界");
  await rm(root, { recursive: true, force: true });
});

async function bootApp() {
  const { createApp } = await import("../toonflow/apps/server/src/app.ts");
  const webRoot = join(root, "web");
  await mkdir(webRoot, { recursive: true });
  const app = await createApp({ webRoot, dataDirectory, productIdentity: createProductIdentity("v2", "2.0.0"), licenseAuthority: authorizedLicenseAuthority() });
  const server = app.listen(0, "127.0.0.1") as any;
  await new Promise<void>((resolvePromise, reject) => {
    server.once("listening", resolvePromise);
    server.once("error", reject);
  });
  return {
    base: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise<void>(resolvePromise => server.close(() => resolvePromise())),
  };
}

async function postAgent(base: string, body: Record<string, unknown>) {
  const response = await fetch(`${base}/api/agent`, {
    method: "POST",
    headers: { "x-toonflow-workspace": "1", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, text, events: sseEvents(text) };
}

/** 与前端 lib/projectModel.ts 的 getProjectState 完全相同的读取入口。 */
async function readProjectContent(base: string, directory: string) {
  const response = await fetch(`${base}/api/project/get?directory=${encodeURIComponent(directory)}`, {
    headers: { "x-toonflow-workspace": "1" },
  });
  const body = await response.json() as { code: number; data: unknown; message?: string };
  return { status: response.status, body, state: content.parseProjectContentState(body.data) };
}

// ---------------------------------------------------------------------------
// 一、只读视图模型
// ---------------------------------------------------------------------------

test("M3-T01 空工程：导航分类全部为空并给出空状态，引导从对话开始创作故事", () => {
  const state = content.parseProjectContentState({
    initialized: true,
    project: {
      id: crypto.randomUUID(), revision: 1, createdAt: 1, updatedAt: 1,
      story: { title: "", synopsis: "", script: "" }, characters: [], scenes: [], shots: [], assets: [],
    },
  });
  assert.equal(state.initialized, true);
  const current = state.project!;
  const nav = content.buildContentNavigation(current);
  assert.deepEqual(nav.map(group => [group.label, group.count]), [["故事", 0], ["角色", 0], ["场景", 0], ["镜头", 0], ["素材", 0]]);
  assert.ok(nav.every(group => group.items.length === 0 && group.emptyText.length > 0));
  const summary = content.summarizeProjectContent(current);
  assert.equal(summary.hasStory, false);
  assert.equal(summary.shotCount, 0);
  const step = content.resolveNextStep(current);
  assert.equal(step.id, "story");
  assert.match(step.title, /从对话开始创作故事/);
  assert.ok(step.prompt && step.actionLabel, "空工程应给出可填入对话草稿的引导");
  // 没有 project.json 时（尚未初始化）返回空状态，而不是抛错或编造内容。
  assert.deepEqual(content.parseProjectContentState({ initialized: false, project: null }), { initialized: false, project: null });
  // 无法识别的结构必须明确报错。
  assert.throws(() => content.parseProjectContentState({ initialized: true, project: { story: {} } }), /工程数据无法读取/);
  assert.throws(() => content.parseProjectContentState(null), /工程数据无法读取/);
});

function richProject() {
  const characterId = crypto.randomUUID();
  const secondCharacterId = crypto.randomUUID();
  const sceneId = crypto.randomUUID();
  const shotFirstId = crypto.randomUUID();
  const shotSecondId = crypto.randomUUID();
  const imageAssetId = crypto.randomUUID();
  const videoAssetId = crypto.randomUUID();
  const derivedAssetId = crypto.randomUUID();
  const sha = "b".repeat(64);
  const state = content.parseProjectContentState({
    initialized: true,
    project: {
      id: crypto.randomUUID(), revision: 9, createdAt: 100, updatedAt: 1_800_000_000_000,
      story: { title: "纸船", synopsis: "雨夜里，一只纸船漂向石阶。", script: "第一场：雨夜，纸船靠岸。" },
      characters: [
        { id: characterId, name: "阿纸", description: "白色折纸小船，性格倔强，出身河边。", referenceAssetIds: [imageAssetId] },
        { id: secondCharacterId, name: "石阶", description: "", referenceAssetIds: [] },
      ],
      scenes: [{ id: sceneId, name: "石阶渡口", description: "雨夜的老石阶，青苔与积水。", referenceAssetIds: [] }],
      shots: [
        { id: shotSecondId, order: 2, sceneId, characterIds: [characterId], description: "纸船停在石阶下", outputAssetIds: [] },
        { id: shotFirstId, order: 1, sceneId, characterIds: [characterId], description: "纸船漂向石阶", outputAssetIds: [imageAssetId] },
      ],
      assets: [
        { id: imageAssetId, kind: "image", path: `assets/generated/${crypto.randomUUID()}.png`, mimeType: "image/png", sha256: sha, origin: "original" },
        { id: videoAssetId, kind: "video", path: "assets/generated/shot-01.mp4", origin: "original" },
        { id: derivedAssetId, kind: "image", path: "assets/generated/derived-cover.png", origin: "derived", derivedFrom: [imageAssetId] },
      ],
    },
  });
  return { project: state.project!, characterId, secondCharacterId, sceneId, shotFirstId, shotSecondId, imageAssetId, videoAssetId, derivedAssetId, sha };
}

test("M3-T02~T05/T13 导航分类、数量与顺序来自真实工程数据，且不泄漏内部标识", () => {
  const fixture = richProject();
  const nav = content.buildContentNavigation(fixture.project);
  assert.deepEqual(nav.map(group => [group.label, group.count]), [["故事", 1], ["角色", 2], ["场景", 1], ["镜头", 2], ["素材", 3]]);
  const [story, characters, scenes, shots, assets] = nav;
  assert.equal(story!.items[0]!.title, "纸船");
  assert.match(story!.items[0]!.subtitle, /纸船漂向石阶/);
  assert.deepEqual(characters!.items.map(item => item.title), ["阿纸", "石阶"]);
  assert.equal(characters!.items[1]!.subtitle, "还没有角色设定");
  assert.equal(scenes!.items[0]!.title, "石阶渡口");
  // 镜头按 order 排序，用「镜头 01」这样的编号展示。
  assert.deepEqual(shots!.items.map(item => item.title), ["镜头 01", "镜头 02"]);
  assert.deepEqual(shots!.items.map(item => item.id), [fixture.shotFirstId, fixture.shotSecondId]);
  // 文件名像内部标识时改用按类型编号的名称，普通文件名原样展示。
  assert.equal(assets!.items[0]!.title, "图片素材 1");
  assert.equal(assets!.items[1]!.title, "shot-01.mp4");
  assert.equal(assets!.items[1]!.subtitle, "视频");

  // 只检查界面真正渲染出来的文字（标题/副标题/分类名/空状态），选择用的 key 不参与展示。
  const rendered = JSON.stringify(nav.map(group => [group.label, group.emptyText, ...group.items.flatMap(item => [item.title, item.subtitle])]));
  for (const secret of [fixture.characterId, fixture.sceneId, fixture.shotFirstId, fixture.shotSecondId,
    fixture.imageAssetId, fixture.videoAssetId, fixture.derivedAssetId, fixture.sha, "assets/", fixture.project.id]) {
    assert.equal(rendered.includes(secret), false, `导航不得暴露内部标识：${secret.slice(0, 8)}…`);
  }
});

test("M3-T06/T10 镜头详情的关系由现有引用字段派生；缺失的引用不显示任何内容", () => {
  const fixture = richProject();
  const relations = content.buildContentRelations(fixture.project);
  assert.deepEqual((relations.shotsByCharacter.get(fixture.characterId) ?? []).map(shot => shot.order), [1, 2]);
  assert.equal((relations.shotsByScene.get(fixture.sceneId) ?? []).length, 2);
  assert.deepEqual((relations.shotsByOutputAsset.get(fixture.imageAssetId) ?? []).map(shot => shot.id), [fixture.shotFirstId]);
  assert.equal(relations.shotsByOutputAsset.get(fixture.videoAssetId), undefined, "没有镜头登记该素材时不显示关联");
  assert.equal(relations.charactersByAsset.get(fixture.imageAssetId)?.[0]?.name, "阿纸");
  assert.deepEqual((relations.assetsDerivedFrom.get(fixture.derivedAssetId) ?? []).map(item => item.id), [fixture.imageAssetId]);

  const shot = relations.shotById.get(fixture.shotFirstId)!;
  assert.equal(relations.sceneById.get(shot.sceneId!)?.name, "石阶渡口");
  assert.deepEqual(shot.characterIds.map(id => relations.characterById.get(id)?.name), ["阿纸"]);
  // 引用不存在时不猜测、不编造条目。
  const dangling = content.parseProjectContentState({
    initialized: true,
    project: {
      id: crypto.randomUUID(), revision: 2, createdAt: 1, updatedAt: 1,
      story: { title: "", synopsis: "", script: "" }, characters: [], scenes: [], shots: [
        { id: crypto.randomUUID(), order: 1, sceneId: crypto.randomUUID(), characterIds: [crypto.randomUUID()], description: "孤立镜头", outputAssetIds: [crypto.randomUUID()] },
      ], assets: [],
    },
  }).project!;
  const danglingRelations = content.buildContentRelations(dangling);
  assert.equal(danglingRelations.sceneById.size, 0);
  assert.equal(danglingRelations.characterById.size, 0);
  assert.equal(danglingRelations.assetById.size, 0);
  assert.equal(danglingRelations.shotsByOutputAsset.size, 0, "不存在的素材不得出现在任何关联里");
  assert.equal(content.previewModeForAsset({ kind: "image" }), "image");
  assert.equal(content.previewModeForAsset({ kind: "video" }), "video");
  assert.equal(content.previewModeForAsset({ kind: "audio" }), "audio");
  assert.equal(content.previewModeForAsset({ kind: "text" }), "none");
  assert.equal(content.previewModeForAsset({ kind: "file" }), "none");
});

function projectWith(overrides: {
  story?: boolean; characters?: number; scenes?: number; shots?: number; images?: number; videos?: number; editPlan?: "succeeded";
}) {
  const assetIds = [
    ...Array.from({ length: overrides.images ?? 0 }, () => crypto.randomUUID()),
    ...Array.from({ length: overrides.videos ?? 0 }, () => crypto.randomUUID()),
  ];
  const imageId = (overrides.images ?? 0) > 0 ? assetIds[0]! : undefined;
  const state = content.parseProjectContentState({
    initialized: true,
    project: {
      id: crypto.randomUUID(), revision: 3, createdAt: 1, updatedAt: 1,
      story: overrides.story ? { title: "纸船", synopsis: "雨夜纸船。", script: "第一场。" } : { title: "", synopsis: "", script: "" },
      characters: Array.from({ length: overrides.characters ?? 0 }, (_, index) => ({ id: crypto.randomUUID(), name: `角色${index + 1}`, description: "", referenceAssetIds: [] })),
      scenes: Array.from({ length: overrides.scenes ?? 0 }, (_, index) => ({ id: crypto.randomUUID(), name: `场景${index + 1}`, description: "", referenceAssetIds: [] })),
      shots: Array.from({ length: overrides.shots ?? 0 }, (_, index) => ({
        id: crypto.randomUUID(), order: index + 1, sceneId: null, characterIds: [], description: `镜头描述${index + 1}`,
        outputAssetIds: index === 0 && imageId ? [imageId] : [],
      })),
      assets: [
        ...Array.from({ length: overrides.images ?? 0 }, (_, index) => ({ id: assetIds[index]!, kind: "image", path: `assets/img-${index}.png`, origin: "original" })),
        ...Array.from({ length: overrides.videos ?? 0 }, (_, index) => ({ id: assetIds[(overrides.images ?? 0) + index]!, kind: "video", path: `assets/vid-${index}.mp4`, origin: "original" })),
      ],
      editPlans: overrides.editPlan === "succeeded"
        ? [{ status: "succeeded", outputAssetId: assetIds[(overrides.images ?? 0) + (overrides.videos ?? 0) - 1] }]
        : [],
    },
  });
  return state.project!;
}

test("M3-03 下一步引导随工程真实状态推进，不重复推荐已完成内容，并如实说明媒体能力限制", () => {
  const order: string[] = [];
  order.push(content.resolveNextStep(projectWith({})).id);
  order.push(content.resolveNextStep(projectWith({ story: true })).id);
  order.push(content.resolveNextStep(projectWith({ story: true, characters: 1 })).id);
  order.push(content.resolveNextStep(projectWith({ story: true, characters: 1, scenes: 1 })).id);
  order.push(content.resolveNextStep(projectWith({ story: true, characters: 1, scenes: 1, shots: 2 })).id);
  order.push(content.resolveNextStep(projectWith({ story: true, characters: 1, scenes: 1, shots: 2, images: 1 })).id);
  order.push(content.resolveNextStep(projectWith({ story: true, characters: 1, scenes: 1, shots: 2, images: 1, videos: 1 })).id);
  order.push(content.resolveNextStep(projectWith({ story: true, characters: 1, scenes: 1, shots: 2, images: 1, videos: 1, editPlan: "succeeded" })).id);
  assert.deepEqual(order, ["story", "characters", "scenes", "shots", "visuals", "video", "editing", "finished"]);

  // 需要真实媒体能力的步骤必须如实说明限制，引导文案不得要求 AI 生成图片或视频。
  for (const state of [
    projectWith({ story: true, characters: 1, scenes: 1, shots: 2 }),
    projectWith({ story: true, characters: 1, scenes: 1, shots: 2, images: 1 }),
  ]) {
    const step = content.resolveNextStep(state);
    assert.equal(step.note, content.mediaCapabilityNote);
    assert.match(step.note!, /尚未开放真实图片和视频生成/);
    assert.equal(/生成.*(图片|视频)|(图片|视频).*生成/.test(step.prompt ?? ""), false, `引导文案不得要求真实媒体生成：${step.prompt}`);
  }
  // 已经有成片后不再推荐任何操作。
  const finished = content.resolveNextStep(projectWith({ story: true, characters: 1, scenes: 1, shots: 2, images: 1, videos: 1, editPlan: "succeeded" }));
  assert.equal(finished.prompt, undefined);
  assert.equal(finished.actionLabel, undefined);
  // 已完成的内容不会被重复推荐：已有角色时不再提示设计角色。
  const afterCharacters = content.resolveNextStep(projectWith({ story: true, characters: 2 }));
  assert.equal(afterCharacters.id, "scenes");
});

test("M3-T08 过期响应、项目切换与被删除的选中内容都被丢弃或回退，不串用其他项目数据", () => {
  const fixture = richProject();
  const previous = fixture.project;
  const older = { ...previous, revision: previous.revision - 1 };
  const newer = { ...previous, revision: previous.revision + 1 };
  const base = { requestDirectory: "E:/p-a", currentDirectory: "E:/p-a", requestToken: 4, currentToken: 4, previous, next: newer };
  assert.equal(content.shouldAcceptProjectContentResponse(base), true);
  assert.equal(content.shouldAcceptProjectContentResponse({ ...base, next: older }), false, "同一工程的旧 revision 必须丢弃");
  assert.equal(content.shouldAcceptProjectContentResponse({ ...base, requestToken: 3 }), false, "被更新的请求取代后必须丢弃");
  assert.equal(content.shouldAcceptProjectContentResponse({ ...base, currentDirectory: "E:/p-b" }), false, "项目已切换时必须丢弃上一个项目的响应");
  assert.equal(content.shouldAcceptProjectContentResponse({ ...base, currentDirectory: undefined }), false);
  assert.equal(content.isStaleProjectContent(previous, { ...newer, id: crypto.randomUUID() }), false, "另一个工程的响应不按 revision 比较");

  const nav = content.buildContentNavigation(previous);
  assert.equal(content.findContentNavItem(nav, { kind: "character", id: fixture.characterId })?.title, "阿纸");
  assert.equal(content.findContentNavItem(nav, { kind: "character", id: crypto.randomUUID() }), null, "内容被删除后回到工程概览");
  assert.equal(content.findContentNavItem(nav, { kind: "story", id: "story" })?.title, "纸船");
  assert.equal(content.findContentNavItem(nav, null), null);
});

test("M3-T07 联动触发：只有受控写入工具与运行结束事件会请求刷新项目内容", () => {
  assert.equal(content.isProjectContentChangedEvent({ type: "tool", tool: { name: "executeCreativePlan", status: "success" } }), true);
  assert.equal(content.isProjectContentChangedEvent({ type: "tool", tool: { name: "executeCreativeStep", status: "success" } }), true);
  assert.equal(content.isProjectContentChangedEvent({ type: "tool", tool: { name: "submitEditPlan", status: "success" } }), true);
  assert.equal(content.isProjectContentChangedEvent({ type: "tool", tool: { name: "executeCreativePlan", status: "running" } }), false);
  assert.equal(content.isProjectContentChangedEvent({ type: "tool", tool: { name: "executeCreativePlan", status: "error" } }), true);
  assert.equal(content.isProjectContentChangedEvent({ type: "tool", tool: { name: "listMediaModels", status: "success" } }), false, "只读工具不触发刷新");
  assert.equal(content.isProjectContentChangedEvent({ type: "tool", tool: { name: "submitCreativePlanV2", status: "success" } }), false, "提交计划不写工程");
  assert.equal(content.isProjectContentChangedEvent({ type: "done" }), true);
  assert.equal(content.isProjectContentChangedEvent({ type: "error", message: "失败" }), true);
  assert.equal(content.isProjectContentChangedEvent({ type: "text", content: "好的" }), false);
  assert.equal(content.isProjectContentChangedEvent({ type: "subAgentEvent", file: "a.jsonl", event: { type: "tool", tool: { name: "executeCreativeStep", status: "success" } } }), true);
  assert.equal(content.isProjectContentChangedEvent(null), false);
});

// ---------------------------------------------------------------------------
// 二、真实创作闭环（确定性回环对话服务 + 本机合成图片模型）
// ---------------------------------------------------------------------------

function creationPlanInput() {
  return {
    title: "纸船靠岸",
    goal: "写入故事、角色、场景与两个镜头，并登记镜头 1 的图片素材",
    userRequest: "请帮我创作纸船靠岸的故事和两个镜头",
    steps: [
      { key: "story", action: "writeStory", title: "写入故事", description: "创建故事", story: { title: "纸船", synopsis: "雨夜里，一只纸船漂向石阶。", script: "第一场：雨夜，纸船靠岸。" } },
      { key: "char1", action: "writeCharacter", mode: "create", dependsOn: ["story"], title: "角色 阿纸", description: "创建角色", character: { name: "阿纸", description: "白色折纸小船，性格倔强，出身河边。" } },
      { key: "scene1", action: "writeScene", mode: "create", dependsOn: ["story"], title: "场景 石阶渡口", description: "创建场景", scene: { name: "石阶渡口", description: "雨夜的老石阶，青苔与积水。" } },
      { key: "shot1", action: "writeShot", mode: "create", dependsOn: ["char1", "scene1"], title: "镜头 1", description: "创建镜头 1", shot: { order: 1, sceneRef: "scene1", characterRefs: ["char1"], description: "纸船漂向石阶" } },
      { key: "shot2", action: "writeShot", mode: "create", dependsOn: ["char1", "scene1"], title: "镜头 2", description: "创建镜头 2", shot: { order: 2, sceneRef: "scene1", characterRefs: ["char1"], description: "纸船停在石阶下" } },
      {
        key: "img1", action: "generateImage", dependsOn: ["shot1"], title: "镜头 1 图片", description: "生成镜头 1 图片",
        request: { providerId: syntheticLoopbackConnectionId, modelId: syntheticLoopbackImageModelId, prompt: "雨夜纸船靠岸", ratio: "16:9" },
      },
      { key: "adopt1", action: "adoptMedia", dependsOn: ["img1", "shot1"], title: "登记素材", description: "登记为工程素材", sourceStepKey: "img1", shotRef: "shot1" },
    ],
  };
}

function modificationPlanInput(shotId: string) {
  return {
    title: "调整镜头 1 描述",
    goal: "把镜头 1 的描述改得更具体",
    userRequest: "请把镜头 1 的描述改成纸船在雨里慢慢漂向石阶",
    steps: [
      {
        key: "shotfix", action: "writeShot", mode: "update", targetId: shotId,
        title: "修改镜头 1", description: "修改镜头 1 的描述",
        shot: { description: "纸船在雨里慢慢漂向石阶" },
      },
    ],
  };
}

test("M3-T02~T07 真实创作闭环：对话创作与修改后，工程内容视图读到的是已持久化的真实数据", async () => {
  let shotId = "";
  const stub = scriptedChatServer(messages => {
    const last = messages.at(-1);
    const results = toolResults(messages);
    const lastResult = results.at(-1);
    const lastUser = messageText([...messages].reverse().find(message => message.role === "user")?.content);
    if (last?.role === "tool" && lastResult) {
      if (lastResult.name === "submitCreativePlanV2") return { kind: "text", content: "创作计划已整理好，请查看并确认后再执行。" };
      if (lastResult.name === "executeCreativePlan") return { kind: "text", content: "已按你确认的计划完成项目内容写入。" };
      return { kind: "text", content: "已处理。" };
    }
    if (lastUser.includes("已确认创作计划")) {
      const planId = /已确认创作计划\s+([0-9a-f-]{36})/.exec(lastUser)?.[1];
      return { kind: "tool", name: "executeCreativePlan", args: { planId } };
    }
    if (lastUser.includes("修改镜头")) return { kind: "tool", name: "submitCreativePlanV2", args: modificationPlanInput(shotId) };
    return { kind: "tool", name: "submitCreativePlanV2", args: creationPlanInput() };
  });
  useStubChat(store, stub.origin);
  const directory = await workspaceDirectory("m3-closed-loop");
  const app = await bootApp();
  try {
    // 1. 创作前：空工程 → 空状态与「从对话开始创作故事」引导。
    const before = await readProjectContent(app.base, directory);
    assert.equal(before.status, 200);
    assert.equal(before.state.initialized, true);
    assert.equal(content.resolveNextStep(before.state.project!).id, "story");
    assert.equal(content.summarizeProjectContent(before.state.project!).shotCount, 0);

    // 2. 真实对话模型提交计划（此时工程内容还没有变化）。
    const planned = await postAgent(app.base, {
      prompt: "请帮我创作纸船靠岸的故事和两个镜头。",
      directory, providerId: "eVideoM3StubChat", modelId: "stub-chat", runId: crypto.randomUUID(),
    });
    assert.equal(planned.status, 200, planned.text.slice(0, 400));
    const planTool = planned.events.filter(event => event.type === "tool" && event.tool?.status === "success").at(-1)!;
    assert.equal(planTool.tool.name, "submitCreativePlanV2");
    const planId = JSON.parse(planTool.tool.result).planId as string;
    const proposed = await creative.getPlan(directory, planId);
    assert.equal(proposed.status, "proposed");
    // 未确认前：工程仍为空，视图不会提前显示尚未持久化的内容（不使用乐观 UI）。
    const stillEmpty = await readProjectContent(app.base, directory);
    assert.equal(content.summarizeProjectContent(stillEmpty.state.project!).shotCount, 0);
    assert.equal(content.summarizeProjectContent(stillEmpty.state.project!).characterCount, 0);
    assert.equal(content.resolveNextStep(stillEmpty.state.project!).id, "story");

    // 3. 用户确认后 Agent 执行，工程数据落盘。
    const confirmed = await fetch(`${app.base}/api/creative/plans/confirm`, {
      method: "POST",
      headers: { "x-toonflow-workspace": "1", "content-type": "application/json" },
      body: JSON.stringify({ directory, planId, revision: proposed.revision, decision: "approve" }),
    });
    assert.equal(confirmed.status, 200);
    const executed = await postAgent(app.base, {
      prompt: `已确认创作计划 ${planId}。请调用 executeCreativePlan 执行。`,
      directory, providerId: "eVideoM3StubChat", modelId: "stub-chat", runId: crypto.randomUUID(),
    });
    assert.equal(executed.status, 200, executed.text.slice(0, 400));
    const executedTool = executed.events.filter(event => event.type === "tool" && event.tool?.status === "success").at(-1)!;
    assert.equal(executedTool.tool.name, "executeCreativePlan");
    assert.equal(JSON.parse(executedTool.tool.result).status, "completed");
    // 前端正是凭这条工具事件触发项目内容视图重新读取。
    assert.equal(content.isProjectContentChangedEvent(executedTool), true);

    // 4. 视图读到真实持久化内容：故事 / 角色 / 场景 / 两个镜头 / 一个图片素材。
    const afterCreate = await readProjectContent(app.base, directory);
    assert.equal(afterCreate.status, 200);
    const created = afterCreate.state.project!;
    const nav = content.buildContentNavigation(created);
    assert.deepEqual(nav.map(group => [group.label, group.count]), [["故事", 1], ["角色", 1], ["场景", 1], ["镜头", 2], ["素材", 1]]);
    assert.equal(nav[0]!.items[0]!.title, "纸船");
    assert.equal(nav[1]!.items[0]!.title, "阿纸");
    assert.equal(nav[2]!.items[0]!.title, "石阶渡口");
    assert.deepEqual(nav[3]!.items.map(item => item.title), ["镜头 01", "镜头 02"]);
    assert.equal(nav[4]!.items[0]!.subtitle, "图片");

    const relations = content.buildContentRelations(created);
    const firstShot = created.shots.find(shot => shot.order === 1)!;
    shotId = firstShot.id;
    assert.equal(firstShot.description, "纸船漂向石阶");
    assert.equal(relations.sceneById.get(firstShot.sceneId!)?.name, "石阶渡口");
    assert.deepEqual(firstShot.characterIds.map(id => relations.characterById.get(id)?.name), ["阿纸"]);
    assert.equal(firstShot.outputAssetIds.length, 1);
    const asset = relations.assetById.get(firstShot.outputAssetIds[0]!)!;
    assert.equal(asset.kind, "image");
    assert.match(asset.path, /\.png$/);
    assert.equal(content.previewModeForAsset(asset), "image");
    // 素材文件真实存在，且与登记的 SHA-256 一致。
    const assetBytes = await readFile(join(directory, asset.path));
    assert.deepEqual([...assetBytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.equal(asset.sha256, Buffer.from(await crypto.subtle.digest("SHA-256", assetBytes)).toString("hex"));
    // 第二个镜头没有产物素材：不显示任何虚假素材。
    const secondShot = created.shots.find(shot => shot.order === 2)!;
    assert.equal(secondShot.outputAssetIds.length, 0);
    assert.equal(relations.shotsByOutputAsset.get(asset.id)?.length, 1);

    // 5. 真实对话修改镜头描述 → 确认 → 执行 → 视图同步更新（无需重新打开工程）。
    const modifyPlanned = await postAgent(app.base, {
      prompt: "请帮我修改镜头 1 的描述，让它更具体。",
      directory, providerId: "eVideoM3StubChat", modelId: "stub-chat", runId: crypto.randomUUID(),
    });
    assert.equal(modifyPlanned.status, 200, modifyPlanned.text.slice(0, 400));
    const modifyTool = modifyPlanned.events.filter(event => event.type === "tool" && event.tool?.status === "success").at(-1)!;
    const modifyPlanId = JSON.parse(modifyTool.tool.result).planId as string;
    const modifyPlan = await creative.getPlan(directory, modifyPlanId);
    assert.equal(modifyPlan.status, "proposed");
    const modifyConfirm = await fetch(`${app.base}/api/creative/plans/confirm`, {
      method: "POST",
      headers: { "x-toonflow-workspace": "1", "content-type": "application/json" },
      body: JSON.stringify({ directory, planId: modifyPlanId, revision: modifyPlan.revision, decision: "approve" }),
    });
    assert.equal(modifyConfirm.status, 200);
    const modifyExecuted = await postAgent(app.base, {
      prompt: `已确认创作计划 ${modifyPlanId}。请调用 executeCreativePlan 执行。`,
      directory, providerId: "eVideoM3StubChat", modelId: "stub-chat", runId: crypto.randomUUID(),
    });
    assert.equal(modifyExecuted.status, 200, modifyExecuted.text.slice(0, 400));
    const modifyExecutedTool = modifyExecuted.events.filter(event => event.type === "tool" && event.tool?.status === "success").at(-1)!;
    assert.equal(modifyExecutedTool.tool.name, "executeCreativePlan");
    assert.equal(JSON.parse(modifyExecutedTool.tool.result).status, "completed");
    assert.equal(content.isProjectContentChangedEvent(modifyExecutedTool), true);

    const afterModify = await readProjectContent(app.base, directory);
    const modified = afterModify.state.project!;
    assert.equal(modified.revision > created.revision, true);
    const modifiedShot = modified.shots.find(shot => shot.id === shotId)!;
    assert.equal(modifiedShot.description, "纸船在雨里慢慢漂向石阶");
    const modifiedNav = content.buildContentNavigation(modified);
    assert.equal(modifiedNav[3]!.items[0]!.subtitle, "纸船在雨里慢慢漂向石阶");
    // 修改不产生重复内容项。
    assert.deepEqual(modifiedNav.map(group => group.count), [1, 1, 1, 2, 1]);
    assert.equal(new Set(modified.shots.map(shot => shot.id)).size, 2);

    // 6. 刷新（重新读取）与重启后恢复的是同一份持久化内容。
    const reread = await readProjectContent(app.base, directory);
    assert.deepEqual(reread.state.project, modified);
    const onDisk = JSON.parse(await readFile(join(directory, "project.json"), "utf8"));
    assert.equal(onDisk.story.title, "纸船");
    assert.equal(onDisk.characters.length, 1);
    assert.equal(onDisk.scenes.length, 1);
    assert.equal(onDisk.shots.length, 2);
    assert.equal(onDisk.assets.length, 1);
  } finally {
    await app.close();
  }
  // 重启（新的应用实例）后仍然读到同一份工程内容。
  const restarted = await bootApp();
  try {
    const afterRestart = await readProjectContent(restarted.base, directory);
    const nav = content.buildContentNavigation(afterRestart.state.project!);
    assert.deepEqual(nav.map(group => group.count), [1, 1, 1, 2, 1]);
    assert.equal(afterRestart.state.project!.shots.find(shot => shot.id === shotId)!.description, "纸船在雨里慢慢漂向石阶");
  } finally {
    await restarted.close();
  }
}, 90000);

test("M3-T08/T09 项目切换：两个工程的内容视图互不串用，切回后恢复各自真实数据", async () => {
  const app = await bootApp();
  try {
    const directoryA = await workspaceDirectory("m3-switch-a");
    const directoryB = await workspaceDirectory("m3-switch-b");
    await project.patchProject(directoryA, 1, {
      story: { title: "甲项目的故事", synopsis: "甲项目的简介。", script: "甲项目的正文。" },
      characters: [{ id: crypto.randomUUID(), mode: "create", change: { name: "甲角色", description: "甲角色的设定" } }],
    });
    await project.patchProject(directoryB, 1, {
      story: { title: "乙项目的故事", synopsis: "乙项目的简介。", script: "乙项目的正文。" },
      shots: [{ id: crypto.randomUUID(), mode: "create", change: { order: 1, description: "乙项目的镜头" } }],
    });
    const viewA = await readProjectContent(app.base, directoryA);
    const viewB = await readProjectContent(app.base, directoryB);
    assert.notEqual(viewA.state.project!.id, viewB.state.project!.id);
    const navA = content.buildContentNavigation(viewA.state.project!);
    const navB = content.buildContentNavigation(viewB.state.project!);
    assert.equal(navA[0]!.items[0]!.title, "甲项目的故事");
    assert.deepEqual(navA.map(group => group.count), [1, 1, 0, 0, 0]);
    assert.equal(navB[0]!.items[0]!.title, "乙项目的故事");
    assert.deepEqual(navB.map(group => group.count), [1, 0, 0, 1, 0]);
    // 切换后（B 视图）不得残留 A 的缓存内容。
    assert.equal(JSON.stringify(navB).includes("甲项目"), false);
    assert.equal(JSON.stringify(navA).includes("乙项目"), false);
    // 切回 A 仍然是 A 的真实数据。
    const backToA = await readProjectContent(app.base, directoryA);
    assert.deepEqual(backToA.state.project, viewA.state.project);
    assert.equal(content.resolveNextStep(backToA.state.project!).id, "scenes");
    assert.equal(content.resolveNextStep(viewB.state.project!).id, "characters");
  } finally {
    await app.close();
  }
});

test("M3-T11/T10 异常与缺失有明确反馈：工程文件损坏、素材文件缺失都不会显示虚假产物", async () => {
  const directory = await workspaceDirectory("m3-errors");
  const assetPath = "assets/generated/only-image.png";
  await mkdir(join(directory, "assets", "generated"), { recursive: true });
  const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3, 4]);
  await writeFile(join(directory, assetPath), png);
  const registered = await project.registerAsset(directory, { baseRevision: 1, path: assetPath, origin: "original" });
  assert.equal(registered.assets.length, 1);
  const app = await bootApp();
  try {
    const healthy = await readProjectContent(app.base, directory);
    assert.equal(healthy.state.project!.assets[0]!.sha256?.length, 64);
    // 素材文件被删除后：读取该素材返回 404（界面据此显示「素材文件不存在」，不显示占位图）。
    await unlink(join(directory, assetPath));
    const missing = await fetch(`${app.base}/api/workspaces/files/read?directory=${encodeURIComponent(directory)}&path=${encodeURIComponent(assetPath)}`, {
      headers: { "x-toonflow-workspace": "1" },
    });
    assert.equal(missing.status, 404);
    // 工程记录本身保留，素材仍然列出，但不会凭空显示预览内容。
    const afterDelete = await readProjectContent(app.base, directory);
    assert.equal(afterDelete.state.project!.assets.length, 1);
    assert.equal(content.previewModeForAsset(afterDelete.state.project!.assets[0]!), "image");
    // 工程文件损坏：接口返回明确的错误信息，视图模型抛出的也是可读错误。
    await writeFile(join(directory, "project.json"), "{ 这不是合法的 JSON");
    const broken = await fetch(`${app.base}/api/project/get?directory=${encodeURIComponent(directory)}`, { headers: { "x-toonflow-workspace": "1" } });
    const brokenBody = await broken.json() as { code: number; message?: string };
    assert.equal(broken.status, 422);
    assert.match(brokenBody.message ?? "", /工程文件不是有效的 JSON/);
    assert.throws(() => content.parseProjectContentState(brokenBody), /工程数据无法读取/);
  } finally {
    await app.close();
  }
});
