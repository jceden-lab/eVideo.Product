import { afterAll, afterEach, beforeEach, test } from "bun:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Database } from "bun:sqlite";

const root = await mkdtemp(join(tmpdir(), "evideo-controlled-model-safety-"));
const dataDirectory = join(root, "data");
const workspace = join(root, "workspace");
await mkdir(dataDirectory);
await mkdir(workspace);
process.env.TOONFLOW_DATA_DIR = dataDirectory;

const {
  setModelExecutionMode,
  modelExecutionBlockedCode,
  assertModelExecutionAllowed,
  syntheticLoopbackConnectionId,
  syntheticLoopbackChatModelId,
  syntheticLoopbackImageModelId,
  syntheticLoopbackVideoModelId,
} = await import("../toonflow/packages/modelCatalog/controlledExecution.ts");
const { applyCatalogChange } = await import("../toonflow/packages/modelCatalog/catalogOperations.ts");
const { validateCatalogV2 } = await import("../toonflow/packages/modelCatalog/catalogV2.ts");
const { resolveAdapter } = await import("../toonflow/packages/modelCatalog/protocolRegistryA1.ts");
const {
  createLegacyCatalogV1,
  migrateCatalogV1ToV2,
  readCatalogV2,
} = await import("../toonflow/packages/modelCatalog/migrationA1.ts");
const { setLocalModelCatalogHost } = await import("../toonflow/packages/modelCatalog/host.ts");
const { seedSyntheticLoopbackCatalog, startSyntheticLoopbackServer } = await import("../toonflow/apps/desktop/src/syntheticLoopback.ts");
const { resolveLocalChatModel } = await import("../toonflow/apps/server/src/utils/ai/chatV2.ts");
const { getConfiguredModel, streamAi } = await import("../toonflow/apps/server/src/utils/ai/index.ts");
const { generateMedia } = await import("../toonflow/apps/server/src/utils/media/generation.ts");
const {
  listLocalMediaModels,
  testLocalMediaProvider,
} = await import("../toonflow/apps/server/src/utils/media/localProviders.ts");
const mediaTasks = await import("../toonflow/apps/server/src/utils/media/tasks.ts");
const creative = await import("../toonflow/apps/server/src/utils/creativeRuns.ts");
const project = await import("../toonflow/apps/server/src/utils/project/index.ts");
const { createAgentToolContext } = await import("../toonflow/apps/server/src/agent/tools/index.ts");
const { getAgentModelConfiguration } = await import("../toonflow/apps/server/src/agent/runtime/model.ts");

type CatalogSnapshotV2 = import("../toonflow/packages/modelCatalog/catalogV2.ts").CatalogSnapshotV2;
type CatalogChange = import("../toonflow/packages/modelCatalog/catalogOperations.ts").CatalogChange;
type ModelCatalogV2 = import("../toonflow/packages/modelCatalog/catalogV2.ts").ModelCatalogV2;

const now = 1_800_001_000_000;
const counterServers: ReturnType<typeof Bun.serve>[] = [];

function counterServer() {
  let requests = 0;
  const methods: string[] = [];
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      requests++;
      methods.push(`${request.method} ${new URL(request.url).pathname}`);
      return Response.json({ error: { message: "must not be called" } }, { status: 500 });
    },
  });
  counterServers.push(server);
  return { origin: `http://127.0.0.1:${server.port}`, requests: () => requests, methods: () => methods };
}

function memoryStore(initial?: CatalogSnapshotV2) {
  let revision = initial?.revision ?? 0;
  let catalog: ModelCatalogV2 = initial ? structuredClone(initial.catalog) : { connections: [], models: [], defaults: {} };
  let keys: Record<string, string> = initial
    ? Object.fromEntries(Object.keys(initial.credentialRefs).map(id => [id, `cipher:${id}`]))
    : {};
  const read = (): CatalogSnapshotV2 => {
    const credentialStatus = Object.fromEntries(Object.keys(keys).map(id => [id, "stored" as const]));
    return {
      revision,
      schemaVersion: 2,
      writeEpoch: 1,
      catalog: validateCatalogV2(catalog, keys, "production"),
      credentialRefs: Object.fromEntries(Object.keys(keys).map(id => [id, "stored" as const])),
      credentialStatus,
      compatibility: { catalogReadOnly: false, unavailable: [] },
      buildScope: "production",
    };
  };
  return {
    read,
    readSecret: (_connectionId: string) => "synthetic-local-key",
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

function freshStore() {
  const store = memoryStore();
  const loopback = startSyntheticLoopbackServer();
  seedSyntheticLoopbackCatalog(store, loopback.origin);
  return { store, loopback };
}

function useHost(store: { read(): CatalogSnapshotV2 }) {
  setLocalModelCatalogHost({ read: () => store.read(), readSecret: () => "synthetic-local-key" });
}

function userChatConnection(store: ReturnType<typeof memoryStore>, endpoint: string) {
  return store.save({
    kind: "connection",
    revision: store.read().revision,
    connectionId: "eVideoUserReal",
    connection: {
      name: "用户添加的真实服务",
      protocolId: "openai-completions",
      endpoint,
      enabled: true,
      config: { timeout: 5, retries: 0, headers: [], organization: "" },
    },
    models: [{
      id: "user-real-chat",
      remoteModelId: "gpt-real-model",
      displayName: "用户真实对话模型",
      enabled: true,
      capabilities: [{ id: "chat" }],
    }],
    credentialAction: "replace",
    secret: "sk-user-entered-placeholder",
  });
}

function klingSnapshot(endpoint: string, kind: "image" | "video"): CatalogSnapshotV2 {
  const connectionId = kind === "image" ? "eVideoKlingImageTest" : "eVideoKlingVideoTest";
  const modelId = kind === "image" ? "kling-image-4.0" : "kling-video-4.5-preview";
  return {
    revision: 1,
    schemaVersion: 2,
    writeEpoch: 1,
    catalog: {
      connections: [{
        id: connectionId,
        name: "Kling 真实供应商测试",
        protocolId: "kling-video",
        endpoint,
        enabled: true,
        config: { timeout: 5, retries: 0, headers: [] },
        createdAt: now,
        updatedAt: now,
      }],
      models: [{
        id: modelId,
        connectionId,
        remoteModelId: kind === "image" ? "kling-4.0" : "kling-4.5-preview",
        displayName: "Kling 真实模型",
        enabled: true,
        capabilities: [kind === "image"
          ? { id: "image", profile: { id: "klingImage4", version: 1 } }
          : { id: "video", profile: { id: "klingVideo45Preview", version: 1 } }],
        createdAt: now,
        updatedAt: now,
      }],
      defaults: kind === "image"
        ? { image: { connectionId, modelId } }
        : { video: { connectionId, modelId } },
    },
    credentialRefs: { [connectionId]: "stored" },
    credentialStatus: { [connectionId]: "stored" },
    compatibility: { catalogReadOnly: false, unavailable: [] },
    buildScope: "production",
  } as CatalogSnapshotV2;
}

async function workspaceDir(label: string) {
  const directory = join(workspace, `${label}-${crypto.randomUUID().slice(0, 8)}`);
  await mkdir(directory, { recursive: true });
  return directory;
}

beforeEach(() => setModelExecutionMode("controlledBeta"));
afterEach(() => {
  setModelExecutionMode("standard");
  setLocalModelCatalogHost();
});
afterAll(async () => {
  await Promise.all(counterServers.map(server => server.stop(true)));
  if (!resolve(root).startsWith(`${resolve(tmpdir())}\\`)) throw new Error("测试清理路径越界");
  await rm(root, { recursive: true, force: true });
});

test("受控内测全新隔离环境保留本机合成测试模型，但对话默认不再指向合成模型", async () => {
  const { store, loopback } = freshStore();
  try {
    const snapshot = store.read();
    // M1（R2_CONTROLLED_MODEL_SAFETY_POLICY_REVISED）：正式创作入口使用用户配置的真实对话模型，
    // 合成对话只保留为工程测试能力，不再作为默认模型；图片、视频仍默认使用本机合成。
    assert.equal(snapshot.catalog.defaults.chat, undefined);
    assert.deepEqual(snapshot.catalog.defaults.image, {
      connectionId: syntheticLoopbackConnectionId,
      modelId: syntheticLoopbackImageModelId,
    });
    assert.deepEqual(snapshot.catalog.defaults.video, {
      connectionId: syntheticLoopbackConnectionId,
      modelId: syntheticLoopbackVideoModelId,
    });
    assert.equal(snapshot.catalog.connections[0]?.endpoint, `${loopback.origin}/v1`);
    assert.equal(snapshot.credentialStatus[syntheticLoopbackConnectionId], "stored");
    const configured = resolveLocalChatModel(syntheticLoopbackConnectionId, syntheticLoopbackChatModelId, store);
    assert.equal(configured.baseUrl, `${loopback.origin}/v1`);
    const stream = streamAi(configured, {
      messages: [{ role: "user", content: "你好，本机合成", timestamp: Date.now() }],
    }, AbortSignal.timeout(10000));
    let text = "";
    for await (const event of stream) {
      if (event.type === "text_delta") text += event.delta;
    }
    const result = await stream.result();
    assert.equal(result.stopReason, "stop");
    assert.match(text, /本机合成模型/);
    assert.ok(loopback.requestCount() > 0);
  } finally {
    loopback.stop();
  }
});

test("受控内测旧版本遗留的合成对话默认值会被清除，用户真实对话默认值保留", async () => {
  const store = memoryStore();
  const loopback = startSyntheticLoopbackServer();
  try {
    seedSyntheticLoopbackCatalog(store, loopback.origin);
    // 模拟 R2 时期遗留：默认对话指向合成对话。
    store.save({
      kind: "default",
      revision: store.read().revision,
      capabilityId: "chat",
      model: { connectionId: syntheticLoopbackConnectionId, modelId: syntheticLoopbackChatModelId },
    });
    assert.equal(store.read().catalog.defaults.chat?.modelId, syntheticLoopbackChatModelId);
    seedSyntheticLoopbackCatalog(store, loopback.origin);
    assert.equal(store.read().catalog.defaults.chat, undefined);

    // 用户配置的真实对话模型默认值不会被种子逻辑覆盖。
    userChatConnection(store, "https://chat.example.com/v1");
    store.save({
      kind: "default",
      revision: store.read().revision,
      capabilityId: "chat",
      model: { connectionId: "eVideoUserReal", modelId: "user-real-chat" },
    });
    seedSyntheticLoopbackCatalog(store, loopback.origin);
    assert.deepEqual(store.read().catalog.defaults.chat, { connectionId: "eVideoUserReal", modelId: "user-real-chat" });
  } finally {
    loopback.stop();
  }
});

test("受控内测全新隔离环境默认可执行图片合成", async () => {
  const { store, loopback } = freshStore();
  try {
    useHost(store);
    const snapshot = store.read();
    assert.deepEqual(snapshot.catalog.defaults.image, {
      connectionId: syntheticLoopbackConnectionId,
      modelId: syntheticLoopbackImageModelId,
    });
    assert.ok(listLocalMediaModels().some(model => model.providerId === syntheticLoopbackConnectionId
      && model.modelId === syntheticLoopbackImageModelId && model.type === "image"));
    const directory = await workspaceDir("synthetic-image");
    const files = await generateMedia(directory, "image", {
      providerId: syntheticLoopbackConnectionId,
      modelId: syntheticLoopbackImageModelId,
      prompt: "本机合成图片",
      ratio: "16:9",
    }, AbortSignal.timeout(10000));
    assert.equal(files.length, 1);
    assert.equal(files[0]?.mediaType, "image");
    assert.equal(files[0]?.mimeType, "image/png");
    const bytes = await readFile(join(directory, files[0]!.path));
    assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  } finally {
    loopback.stop();
  }
});

test("受控内测全新隔离环境默认可执行视频合成", async () => {
  const { store, loopback } = freshStore();
  try {
    useHost(store);
    const snapshot = store.read();
    assert.deepEqual(snapshot.catalog.defaults.video, {
      connectionId: syntheticLoopbackConnectionId,
      modelId: syntheticLoopbackVideoModelId,
    });
    const directory = await workspaceDir("synthetic-video");
    const taskId = crypto.randomUUID();
    await mediaTasks.start(directory, taskId, "video", {
      providerId: syntheticLoopbackConnectionId,
      modelId: syntheticLoopbackVideoModelId,
      prompt: "本机合成视频",
      duration: 4,
      resolution: "720p",
      ratio: "16:9",
    }, {}, undefined);
    const files = await mediaTasks.wait(directory, taskId, undefined, AbortSignal.timeout(10000));
    assert.equal(files.length, 1);
    assert.equal(files[0]?.mediaType, "video");
    assert.equal(files[0]?.mimeType, "video/mp4");
    const bytes = await readFile(join(directory, files[0]!.path));
    assert.equal(bytes.subarray(4, 8).toString("ascii"), "ftyp");
  } finally {
    loopback.stop();
  }
});

test("受控内测按能力放行：真实 Chat/Vision/Image/Video 允许，Transcription 与未知能力仍被拒绝", async () => {
  setModelExecutionMode("controlledBeta");
  for (const capabilityId of ["chat", "vision", "image", "video"] as const) {
    assert.doesNotThrow(() => assertModelExecutionAllowed({ executionKind: "real", capabilityId }), String(capabilityId));
  }
  for (const capabilityId of ["transcription", undefined] as const) {
    assert.throws(() => assertModelExecutionAllowed({ executionKind: "real", capabilityId }),
      (error: any) => error.code === modelExecutionBlockedCode && error.status === 403, String(capabilityId));
  }
  assert.doesNotThrow(() => assertModelExecutionAllowed({ executionKind: "synthetic", capabilityId: "video" }));
  setModelExecutionMode("standard");
  assert.doesNotThrow(() => assertModelExecutionAllowed({ executionKind: "real", capabilityId: "transcription" }));
});

test("用户添加真实 Provider、填写凭据并设为默认后，受控内测允许真实 Chat 模型解析且解析不发出请求", async () => {
  const { store, loopback } = freshStore();
  const counter = counterServer();
  try {
    userChatConnection(store, `${counter.origin}/v1`);
    store.save({
      kind: "default",
      revision: store.read().revision,
      capabilityId: "chat",
      model: { connectionId: "eVideoUserReal", modelId: "user-real-chat" },
    });
    assert.deepEqual(store.read().catalog.defaults.chat, { connectionId: "eVideoUserReal", modelId: "user-real-chat" });
    useHost(store);
    const configured = resolveLocalChatModel("eVideoUserReal", "user-real-chat", store);
    assert.equal(configured.baseUrl, `${counter.origin}/v1`);
    assert.equal(configured.model.id, "gpt-real-model");
    const agentModel = await getConfiguredModel("eVideoUserReal", "user-real-chat");
    assert.equal(agentModel.provider.id, "eVideoUserReal");
    assert.equal(counter.requests(), 0);
    // 内置合成对话仍保留为工程测试能力，可被直接解析。
    assert.equal(resolveLocalChatModel(syntheticLoopbackConnectionId, syntheticLoopbackChatModelId, store).model.id,
      syntheticLoopbackChatModelId);
  } finally {
    loopback.stop();
  }
});

test("Creative Plan 批准后的真实 Provider 媒体步骤按已配置端点执行，不再被能力策略拦截", async () => {
  const counter = counterServer();
  const snapshot = klingSnapshot(counter.origin, "image");
  const connectionId = snapshot.catalog.connections[0]!.id;
  const modelId = snapshot.catalog.models[0]!.id;
  setLocalModelCatalogHost({ read: () => snapshot, readSecret: () => "kling-test-key" });
  const directory = await workspaceDir("creative-plan");
  await project.initializeProject(directory);
  const plan = await creative.createPlanV2(directory, {
    title: "真实供应商计划",
    goal: "验证已批准步骤在受控内测中真实执行到已配置端点",
    steps: [{
      key: "img",
      action: "generateImage",
      title: "生成图片",
      description: "引用真实媒体供应商",
      request: { providerId: connectionId, modelId, prompt: "synthetic" },
    }],
  }, "controlled-plan.jsonl", crypto.randomUUID());
  const approved = await creative.confirmPlan(directory, plan.id, { revision: plan.revision, decision: "approve" });
  const step = approved.steps.find((item: any) => item.action === "generateImage")!;
  // 受控内测已开放真实图片能力：步骤不再以 MODEL_EXECUTION_BLOCKED 被阻止，而是发往用户配置的端点；
  // 测试端点固定返回 500，因此结果是供应商失败（MEDIA_TASK_UNKNOWN），不是策略阻止。
  await assert.rejects(() => creative.executePlanStepV2(directory, plan.id, step.id, crypto.randomUUID()), (error: any) =>
    error.code !== modelExecutionBlockedCode && /must not be called/.test(error.message));
  assert.equal(counter.requests(), 1);
  assert.deepEqual(counter.methods(), ["POST /image-generation/kling-4.0"]);
  // 步骤状态由任务收尾异步回写：等待计划步骤离开 running。
  let after = await creative.getPlan(directory, plan.id);
  for (let attempt = 0; attempt < 100 && after.steps.find((item: any) => item.id === step.id)?.state === "running"; attempt++) {
    await Bun.sleep(20);
    after = await creative.getPlan(directory, plan.id);
  }
  const afterStep = after.steps.find((item: any) => item.id === step.id);
  // 供应商 5xx 属于“结果不确定”，计划步骤标记为 failed 或 unknown，但都不是策略阻止。
  assert.ok(["failed", "unknown"].includes(afterStep?.state), String(afterStep?.state));
  assert.match(afterStep?.error ?? "", /must not be called/);
  assert.notEqual(afterStep?.blockedByPolicy, true);
});

test("图片与视频真实 Provider 请求发往已配置端点；音频/转写没有真实适配器仍在请求前被拒绝", async () => {
  const counter = counterServer();
  const directory = await workspaceDir("real-media");
  const imageSnapshot = klingSnapshot(counter.origin, "image");
  setLocalModelCatalogHost({ read: () => imageSnapshot, readSecret: () => "kling-test-key" });
  await assert.rejects(() => generateMedia(directory, "image", {
    providerId: imageSnapshot.catalog.connections[0]!.id,
    modelId: imageSnapshot.catalog.models[0]!.id,
    prompt: "真实图片请求",
  }, AbortSignal.timeout(10000)), (error: any) => error.code === "MEDIA_TASK_UNKNOWN" && error.code !== modelExecutionBlockedCode);
  assert.equal(counter.requests(), 1);
  assert.deepEqual(counter.methods(), ["POST /image-generation/kling-4.0"]);
  const videoSnapshot = klingSnapshot(counter.origin, "video");
  setLocalModelCatalogHost({ read: () => videoSnapshot, readSecret: () => "kling-test-key" });
  await assert.rejects(() => generateMedia(directory, "video", {
    providerId: videoSnapshot.catalog.connections[0]!.id,
    modelId: videoSnapshot.catalog.models[0]!.id,
    prompt: "真实视频请求",
    duration: 3,
    resolution: "480p",
    ratio: "16:9",
  }, AbortSignal.timeout(10000)), (error: any) => error.code === "MEDIA_TASK_UNKNOWN" && error.code !== modelExecutionBlockedCode);
  assert.equal(counter.requests(), 2);
  assert.equal(counter.methods()[1], "POST /text-to-video/kling-4.5-preview");
  // 音频/转写没有真实适配器，仍在本机目录路径被拒绝且不发出任何请求。
  await assert.rejects(() => generateMedia(directory, "audio", {
    providerId: videoSnapshot.catalog.connections[0]!.id,
    modelId: videoSnapshot.catalog.models[0]!.id,
    prompt: "音频转写请求",
  }, AbortSignal.timeout(10000)), /只允许执行已注册的静态媒体适配器/);
  assert.equal(counter.requests(), 2);
});

test("模型设置中的连接测试已按能力放行，但仍受端点校验与凭据约束", async () => {
  const counter = counterServer();
  const snapshot = klingSnapshot(counter.origin, "video");
  setLocalModelCatalogHost({ read: () => snapshot, readSecret: () => "kling-test-key" });
  const provider = snapshot.catalog.connections[0]!;
  // 不再以 MODEL_EXECUTION_BLOCKED 拒绝；回环地址不是 Kling 官方固定域名，被端点策略拒绝且不发请求。
  await assert.rejects(() => testLocalMediaProvider("kling-video-omni", {
    id: provider.id,
    name: provider.name,
    protocolId: "kling-video",
    endpoint: provider.endpoint,
    config: provider.config,
  }, "kling-test-key", AbortSignal.timeout(2000)), (error: any) =>
    error.code !== modelExecutionBlockedCode && /官方固定域名/.test(error.message));
  // 非真实连接测试入口的适配器名仍然被拒绝。
  await assert.rejects(() => testLocalMediaProvider("kling-video", {
    id: provider.id,
    name: provider.name,
    protocolId: "kling-video",
    endpoint: "https://api-beijing.klingai.com",
    config: provider.config,
  }, "kling-test-key", AbortSignal.timeout(2000)), /没有可用的真实连接测试/);
  assert.equal(counter.requests(), 0);
});

test("Agent 可触达的媒体入口与直接调用走同一能力策略与同一端点", async () => {
  const counter = counterServer();
  const imageSnapshot = klingSnapshot(counter.origin, "image");
  setLocalModelCatalogHost({ read: () => imageSnapshot, readSecret: () => "kling-test-key" });
  const directory = await workspaceDir("agent-tools");
  const context = createAgentToolContext(directory);
  await assert.rejects(() => context.media!.generateImage({
    providerId: imageSnapshot.catalog.connections[0]!.id,
    modelId: imageSnapshot.catalog.models[0]!.id,
    prompt: "agent 调用真实图片模型",
  }, AbortSignal.timeout(2000)), (error: any) => error.code === "MEDIA_TASK_UNKNOWN" && error.code !== modelExecutionBlockedCode);
  assert.equal(counter.requests(), 1);
  const requestsAfterMedia = counter.requests();
  const { store, loopback } = freshStore();
  try {
    const userSnapshot = userChatConnection(store, `${counter.origin}/v1`);
    assert.ok(userSnapshot.catalog.models.some(model => model.id === "user-real-chat"));
    useHost(store);
    // 同一真实连接的对话能力被允许；媒体入口仍被拒绝（见上方 generateImage 断言）。
    const agentModel = await getAgentModelConfiguration("eVideoUserReal", "user-real-chat");
    assert.equal(agentModel.model.id, "gpt-real-model");
    // 解析对话模型本身不发出任何请求（计数保持媒体调用后的值）。
    assert.equal(counter.requests(), requestsAfterMedia);
  } finally {
    loopback.stop();
  }
});

test("V1 迁移的真实模型配置不能绕过限制且原连接与凭据保留", async () => {
  const counter = counterServer();
  const db = new Database(":memory:", { strict: true });
  try {
    createLegacyCatalogV1(db, {
      revision: 7,
      config: {
        providers: [{
          id: "eVideoV1Real",
          name: "V1 真实模型",
          baseUrl: `${counter.origin}/v1`,
          api: "openai-completions",
          enabled: true,
          models: [{ id: "v1-real-chat", name: "V1 Real Chat", enabled: true, capabilities: ["chat"] }],
          headers: [],
          timeout: 60,
          retries: 0,
          organization: "",
          anthropicVersion: "",
          anthropicBeta: "",
        }],
        defaults: { chat: { providerId: "eVideoV1Real", modelId: "v1-real-chat" } },
      },
      keys: { eVideoV1Real: "v1-opaque-protected-cipher" },
    });
    const migration = migrateCatalogV1ToV2(db, { migratedAt: now, buildScope: "production" });
    assert.equal(migration.migrated, true);
    const migrated = readCatalogV2(db, "production");
    assert.deepEqual(migrated.catalog.defaults.chat, { connectionId: "eVideoV1Real", modelId: "v1-real-chat" });
    assert.equal(migrated.credentialStatus.eVideoV1Real, "stored");
    // 模拟受控内测宿主在迁移结果上补充本机合成模型：旧连接、旧密钥索引和旧数据都保留。
    const store = memoryStore(migrated);
    const loopback = startSyntheticLoopbackServer();
    try {
      seedSyntheticLoopbackCatalog(store, loopback.origin);
      const seeded = store.read();
      assert.ok(seeded.catalog.connections.some(item => item.id === "eVideoV1Real"));
      assert.equal(seeded.credentialStatus.eVideoV1Real, "stored");
      // 迁移得到的真实对话默认值保留，不被合成种子覆盖。
      assert.deepEqual(seeded.catalog.defaults.chat, { connectionId: "eVideoV1Real", modelId: "v1-real-chat" });
      assert.deepEqual(seeded.catalog.defaults.image, {
        connectionId: syntheticLoopbackConnectionId,
        modelId: syntheticLoopbackImageModelId,
      });
      useHost(store);
      // V1 迁移过来的真实对话模型在受控内测可用（对话能力）；凭据与连接原样保留。
      const migratedChat = resolveLocalChatModel("eVideoV1Real", "v1-real-chat", store);
      assert.equal(migratedChat.baseUrl, `${counter.origin}/v1`);
      assert.equal(counter.requests(), 0);
      assert.ok(resolveLocalChatModel(syntheticLoopbackConnectionId, syntheticLoopbackChatModelId, store));
    } finally {
      loopback.stop();
    }
  } finally {
    db.close();
  }
});

test("UNKNOWN 媒体任务恢复不会自动重新提交任何生成请求", async () => {
  const counter = counterServer();
  const snapshot = klingSnapshot(counter.origin, "video");
  setLocalModelCatalogHost({ read: () => snapshot, readSecret: () => "kling-test-key" });
  const directory = await workspaceDir("unknown-resume");
  const taskId = crypto.randomUUID();
  const key = process.platform === "win32" ? resolve(directory).toLowerCase() : resolve(directory);
  const taskDirectory = join(dataDirectory, "mediaTasks", `workspace${createHash("sha256").update(key).digest("hex")}`);
  await mkdir(taskDirectory, { recursive: true });
  const taskFile = join(taskDirectory, `task${taskId.replaceAll("-", "")}.json`);
  await writeFile(taskFile, JSON.stringify({
    version: 1,
    taskId,
    cwd: resolve(directory),
    mediaType: "video",
    request: {
      providerId: snapshot.catalog.connections[0]!.id,
      modelId: snapshot.catalog.models[0]!.id,
      prompt: "unknown task",
      duration: 3,
      resolution: "480p",
      ratio: "16:9",
    },
    state: "unknown",
    createdAt: now,
    updatedAt: now,
    checkpoint: {
      providerData: {
        version: 1,
        adapter: "kling-video-omni",
        mediaType: "video",
        localTaskId: taskId,
        externalTaskId: taskId,
        phase: "unknown",
      },
    },
    result: { code: 409, data: null, message: "原任务状态不确定" },
  }));
  // 受控内测已开放真实视频能力：恢复只按已保存的 external_task_id 查询原任务（GET /tasks），不重新提交 POST。
  await mediaTasks.status(directory, [taskId], true, undefined);
  for (let attempt = 0; attempt < 100 && counter.requests() === 0; attempt++) await Bun.sleep(20);
  await Bun.sleep(200);
  assert.equal(counter.requests(), 1);
  assert.deepEqual(counter.methods(), ["GET /tasks"]);
  const after = JSON.parse(await readFile(taskFile, "utf8"));
  assert.equal(after.state, "unknown");
  assert.equal(after.checkpoint.providerData.externalTaskId, taskId);
});

test("非受控开发环境保持既有回环 Chat 能力且 production 保护不变", async () => {
  setModelExecutionMode("standard");
  const counter = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch() {
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({
            id: "chatcmpl-dev",
            object: "chat.completion.chunk",
            created: 1,
            model: "dev-remote",
            choices: [{ index: 0, delta: { role: "assistant", content: "dev loopback reply" }, finish_reason: null }],
          })}\n\n`));
          controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({
            id: "chatcmpl-dev",
            object: "chat.completion.chunk",
            created: 1,
            model: "dev-remote",
            choices: [{ index: 0, delta: {}, finish_reason: "stop" }],
          })}\n\n`));
          controller.enqueue(new TextEncoder().encode("data: [DONE]\n\n"));
          controller.close();
        },
      });
      return new Response(body, { headers: { "content-type": "text/event-stream; charset=utf-8" } });
    },
  });
  counterServers.push(counter);
  const snapshot = {
    revision: 1,
    schemaVersion: 2,
    writeEpoch: 1,
    catalog: {
      connections: [{
        id: "eVideoDevLoopback",
        name: "开发回环连接",
        protocolId: "openai-completions",
        endpoint: `http://127.0.0.1:${counter.port}/v1`,
        enabled: true,
        config: { timeout: 5, retries: 0, headers: [], organization: "" },
        createdAt: now,
        updatedAt: now,
      }],
      models: [{
        id: "dev-chat",
        connectionId: "eVideoDevLoopback",
        remoteModelId: "dev-remote",
        displayName: "开发回环 Chat",
        enabled: true,
        capabilities: [{ id: "chat" }],
        createdAt: now,
        updatedAt: now,
      }],
      defaults: { chat: { connectionId: "eVideoDevLoopback", modelId: "dev-chat" } },
    },
    credentialRefs: { eVideoDevLoopback: "stored" },
    credentialStatus: { eVideoDevLoopback: "stored" },
    compatibility: { catalogReadOnly: false, unavailable: [] },
    buildScope: "production",
  } as CatalogSnapshotV2;
  const configured = resolveLocalChatModel("eVideoDevLoopback", "dev-chat", {
    read: () => snapshot,
    readSecret: () => "dev-key",
  });
  const stream = streamAi(configured, {
    messages: [{ role: "user", content: "dev prompt", timestamp: Date.now() }],
  }, AbortSignal.timeout(10000));
  let text = "";
  for await (const event of stream) {
    if (event.type === "text_delta") text += event.delta;
  }
  assert.match(text, /dev loopback reply/);
  assert.deepEqual(resolveAdapter({
    protocolId: "openai-completions",
    capabilityId: "image",
    profile: { id: "loopbackImage", version: 1 },
    buildScope: "production",
  }), { status: "unavailable", reason: "noAdapter" });
});
