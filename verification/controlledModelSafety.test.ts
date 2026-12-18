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
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch() {
      requests++;
      return Response.json({ error: { message: "must not be called" } }, { status: 500 });
    },
  });
  counterServers.push(server);
  return { origin: `http://127.0.0.1:${server.port}`, requests: () => requests };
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

test("受控内测全新隔离环境默认提供本机合成聊天模型", async () => {
  const { store, loopback } = freshStore();
  try {
    const snapshot = store.read();
    assert.deepEqual(snapshot.catalog.defaults.chat, {
      connectionId: syntheticLoopbackConnectionId,
      modelId: syntheticLoopbackChatModelId,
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

test("用户添加真实 Provider、填写凭据并设为默认后 Chat 请求被拒绝且未发出请求", async () => {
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
    assert.throws(() => resolveLocalChatModel("eVideoUserReal", "user-real-chat", store), (error: any) =>
      error.code === modelExecutionBlockedCode && error.status === 403 && /受控内测/.test(error.message));
    await assert.rejects(() => getConfiguredModel("eVideoUserReal", "user-real-chat"), (error: any) =>
      error.code === modelExecutionBlockedCode);
    assert.equal(counter.requests(), 0);
    // 默认模型已切换为内置合成模型，真实模型仅保留在配置中且不可执行。
    assert.equal(resolveLocalChatModel(syntheticLoopbackConnectionId, syntheticLoopbackChatModelId, store).model.id,
      syntheticLoopbackChatModelId);
  } finally {
    loopback.stop();
  }
});

test("Creative Plan 批准后的真实 Provider 媒体步骤被拒绝且未发出请求", async () => {
  const counter = counterServer();
  const snapshot = klingSnapshot(counter.origin, "image");
  const connectionId = snapshot.catalog.connections[0]!.id;
  const modelId = snapshot.catalog.models[0]!.id;
  setLocalModelCatalogHost({ read: () => snapshot, readSecret: () => "kling-test-key" });
  const directory = await workspaceDir("creative-plan");
  await project.initializeProject(directory);
  const plan = await creative.createPlanV2(directory, {
    title: "真实供应商计划",
    goal: "验证已批准步骤在受控内测中被拒绝",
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
  await assert.rejects(() => creative.executePlanStepV2(directory, plan.id, step.id, crypto.randomUUID()), (error: any) =>
    error.code === modelExecutionBlockedCode);
  assert.equal(counter.requests(), 0);
  const after = await creative.getPlan(directory, plan.id);
  const afterStep = after.steps.find((item: any) => item.id === step.id);
  assert.equal(afterStep?.state, "failed");
  assert.match(afterStep?.error ?? "", /受控内测/);
});

test("图片与视频真实 Provider 请求被拒绝且未发出请求", async () => {
  const counter = counterServer();
  const directory = await workspaceDir("real-media");
  const imageSnapshot = klingSnapshot(counter.origin, "image");
  setLocalModelCatalogHost({ read: () => imageSnapshot, readSecret: () => "kling-test-key" });
  await assert.rejects(() => generateMedia(directory, "image", {
    providerId: imageSnapshot.catalog.connections[0]!.id,
    modelId: imageSnapshot.catalog.models[0]!.id,
    prompt: "真实图片请求",
  }, AbortSignal.timeout(10000)), (error: any) => error.code === modelExecutionBlockedCode);
  const videoSnapshot = klingSnapshot(counter.origin, "video");
  setLocalModelCatalogHost({ read: () => videoSnapshot, readSecret: () => "kling-test-key" });
  await assert.rejects(() => generateMedia(directory, "video", {
    providerId: videoSnapshot.catalog.connections[0]!.id,
    modelId: videoSnapshot.catalog.models[0]!.id,
    prompt: "真实视频请求",
    duration: 3,
    resolution: "480p",
    ratio: "16:9",
  }, AbortSignal.timeout(10000)), (error: any) => error.code === modelExecutionBlockedCode);
  assert.equal(counter.requests(), 0);
});

test("模型设置中的连接测试与任务测试不能触发真实 Provider", async () => {
  const counter = counterServer();
  const snapshot = klingSnapshot(counter.origin, "video");
  setLocalModelCatalogHost({ read: () => snapshot, readSecret: () => "kling-test-key" });
  const provider = snapshot.catalog.connections[0]!;
  await assert.rejects(() => testLocalMediaProvider("kling-video-omni", {
    id: provider.id,
    name: provider.name,
    protocolId: "kling-video",
    endpoint: provider.endpoint,
    config: provider.config,
  }, "kling-test-key", AbortSignal.timeout(2000)), (error: any) => error.code === modelExecutionBlockedCode);
  const directory = await workspaceDir("settings-task-test");
  const taskId = crypto.randomUUID();
  await assert.rejects(() => mediaTasks.start(directory, taskId, "video", {
    providerId: snapshot.catalog.connections[0]!.id,
    modelId: snapshot.catalog.models[0]!.id,
    prompt: "设置内任务测试",
    duration: 3,
    resolution: "480p",
    ratio: "16:9",
  }, {}, undefined), (error: any) => error.code === modelExecutionBlockedCode);
  assert.equal(counter.requests(), 0);
  const key = process.platform === "win32" ? resolve(directory).toLowerCase() : resolve(directory);
  const taskFile = join(dataDirectory, "mediaTasks", `workspace${createHash("sha256").update(key).digest("hex")}`,
    `task${taskId.replaceAll("-", "")}.json`);
  await assert.rejects(() => readFile(taskFile, "utf8"), /ENOENT/);
});

test("Agent 可触达的模型与媒体生成入口无法绕过执行模式限制", async () => {
  const counter = counterServer();
  const imageSnapshot = klingSnapshot(counter.origin, "image");
  setLocalModelCatalogHost({ read: () => imageSnapshot, readSecret: () => "kling-test-key" });
  const directory = await workspaceDir("agent-tools");
  const context = createAgentToolContext(directory);
  await assert.rejects(() => context.media!.generateImage({
    providerId: imageSnapshot.catalog.connections[0]!.id,
    modelId: imageSnapshot.catalog.models[0]!.id,
    prompt: "agent 调用真实图片模型",
  }, AbortSignal.timeout(2000)), (error: any) => error.code === modelExecutionBlockedCode);
  const { store, loopback } = freshStore();
  try {
    const userSnapshot = userChatConnection(store, `${counter.origin}/v1`);
    assert.ok(userSnapshot.catalog.models.some(model => model.id === "user-real-chat"));
    useHost(store);
    await assert.rejects(() => getAgentModelConfiguration("eVideoUserReal", "user-real-chat"), (error: any) =>
      error.code === modelExecutionBlockedCode);
    assert.equal(counter.requests(), 0);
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
      assert.deepEqual(seeded.catalog.defaults.chat, {
        connectionId: syntheticLoopbackConnectionId,
        modelId: syntheticLoopbackChatModelId,
      });
      useHost(store);
      assert.throws(() => resolveLocalChatModel("eVideoV1Real", "v1-real-chat", store), (error: any) =>
        error.code === modelExecutionBlockedCode);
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
  await assert.rejects(() => mediaTasks.status(directory, [taskId], true, undefined), (error: any) =>
    error.code === modelExecutionBlockedCode);
  assert.equal(counter.requests(), 0);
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
