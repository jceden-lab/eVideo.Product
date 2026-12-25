import { afterAll, afterEach, test } from "bun:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Database } from "bun:sqlite";

/**
 * EVIDEO-V2-RR14 真实能力收口（D-RR-14 负责人确认清单的工程实施）。
 * 覆盖：能力白名单、Vision 声明与执行门控一致、klingVideoOmni 注册清理与旧目录修复、
 * WP05-REAL-01 checkpoint 持久化、模型配置真实连接测试与模型发现、非 Kling 合成能力不进入用户可选能力。
 * 全部只使用系统临时目录与回环服务，不访问真实模型服务，不使用真实凭据。
 */

const root = await mkdtemp(join(tmpdir(), "evideo-rr14-closure-"));
const dataDirectory = join(root, "data");
const workspace = join(root, "workspace");
await mkdir(dataDirectory);
await mkdir(workspace);
process.env.TOONFLOW_DATA_DIR = dataDirectory;

const {
  assertModelExecutionAllowed,
  modelExecutionBlockedCode,
  setModelExecutionMode,
  controlledBetaRealCapabilities,
} = await import("../toonflow/packages/modelCatalog/controlledExecution.ts");
const {
  isProfileId,
  listProtocolDescriptors,
  protocolDescriptors,
  resolveAdapter,
} = await import("../toonflow/packages/modelCatalog/protocolRegistryA1.ts");
const {
  createExecutionSnapshot,
  inspectCapabilityCompatibility,
  validateCatalogV2,
} = await import("../toonflow/packages/modelCatalog/catalogV2.ts");
const {
  applyCatalogChange,
  happywanCatalogModelInput,
  profileForCapability,
} = await import("../toonflow/packages/modelCatalog/catalogOperations.ts");
const { projectChatV2 } = await import("../toonflow/packages/modelCatalog/chat.ts");
const {
  createLegacyCatalogV1,
  migrateCatalogV1ToV2,
  readCatalogV2,
} = await import("../toonflow/packages/modelCatalog/migrationA1.ts");
const { setLocalModelCatalogHost } = await import("../toonflow/packages/modelCatalog/host.ts");
const { resolveLocalChatModel } = await import("../toonflow/apps/server/src/utils/ai/chatV2.ts");
const { getConfiguredModel } = await import("../toonflow/apps/server/src/utils/ai/index.ts");
const { createAgentModel } = await import("../toonflow/apps/server/src/agent/runtime/model.ts");
const {
  discoverLocalChatModels,
  testLocalChatProvider,
} = await import("../toonflow/apps/server/src/utils/ai/modelCatalogInspect.ts");
const mediaTasks = await import("../toonflow/apps/server/src/utils/media/tasks.ts");
const { listLocalMediaModels, resolveLocalMediaProvider } = await import("../toonflow/apps/server/src/utils/media/localProviders.ts");

type CatalogSnapshotV2 = import("../toonflow/packages/modelCatalog/catalogV2.ts").CatalogSnapshotV2;
type ModelCatalogV2 = import("../toonflow/packages/modelCatalog/catalogV2.ts").ModelCatalogV2;
type CatalogChange = import("../toonflow/packages/modelCatalog/catalogOperations.ts").CatalogChange;

const now = 1_800_005_000_000;
const servers: ReturnType<typeof Bun.serve>[] = [];

afterEach(() => {
  setModelExecutionMode("standard");
  setLocalModelCatalogHost();
});
afterAll(async () => {
  await Promise.all(servers.map(server => server.stop(true)));
  if (!resolve(root).startsWith(`${resolve(tmpdir())}\\`)) throw new Error("测试清理路径越界");
  await rm(root, { recursive: true, force: true });
});

function serve(fetch: (request: Request, url: URL) => Response | Promise<Response>) {
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: request => fetch(request, new URL(request.url)) });
  servers.push(server);
  return `http://127.0.0.1:${server.port}`;
}

function chatSnapshot(endpoint: string, withVision: boolean): CatalogSnapshotV2 {
  return {
    revision: 1,
    schemaVersion: 2,
    writeEpoch: 1,
    catalog: {
      connections: [{
        id: "eVideoChatConn",
        name: "对话连接",
        protocolId: "openai-completions",
        endpoint,
        enabled: true,
        config: { timeout: 5, retries: 0, headers: [], organization: "" },
        createdAt: now,
        updatedAt: now,
      }],
      models: [{
        id: "chat-model",
        connectionId: "eVideoChatConn",
        remoteModelId: "gpt-test",
        displayName: "测试对话模型",
        enabled: true,
        capabilities: withVision ? [{ id: "chat" }, { id: "vision" }] : [{ id: "chat" }],
        createdAt: now,
        updatedAt: now,
      }],
      defaults: { chat: { connectionId: "eVideoChatConn", modelId: "chat-model" } },
    },
    credentialRefs: { eVideoChatConn: "stored" },
    credentialStatus: { eVideoChatConn: "stored" },
    compatibility: { catalogReadOnly: false, unavailable: [] },
    buildScope: "production",
  };
}

test("受控内测真实能力白名单：chat/vision/image/video，transcription 不在清单内", () => {
  assert.deepEqual([...controlledBetaRealCapabilities].sort(), ["chat", "image", "video", "vision"]);
  setModelExecutionMode("controlledBeta");
  for (const capabilityId of ["chat", "vision", "image", "video"] as const) {
    assert.doesNotThrow(() => assertModelExecutionAllowed({ executionKind: "real", capabilityId }));
  }
  assert.throws(() => assertModelExecutionAllowed({ executionKind: "real", capabilityId: "transcription" }),
    (error: any) => error.code === modelExecutionBlockedCode && error.status === 403);
});

test("Vision 不继承 Chat 状态：只有模型显式声明 vision 能力时才注册图片输入", async () => {
  const endpoint = "https://chat.example.com/v1";
  const withoutVision = chatSnapshot(endpoint, false);
  const withVision = chatSnapshot(endpoint, true);
  const projectedWithout = projectChatV2(withoutVision).models[0]!;
  const projectedWith = projectChatV2(withVision).models[0]!;
  assert.equal(projectedWithout.supportsVision, false);
  assert.equal(projectedWith.supportsVision, true);

  setModelExecutionMode("controlledBeta");
  setLocalModelCatalogHost({ read: () => withoutVision, readSecret: () => "sk-test" });
  const plain = resolveLocalChatModel("eVideoChatConn", "chat-model");
  assert.equal(plain.supportsVision, false);
  const configuredPlain = await getConfiguredModel("eVideoChatConn", "chat-model");
  assert.equal(configuredPlain.supportsVision, false);
  const createdPlain = await createAgentModel("eVideoChatConn", "chat-model");
  assert.equal(createdPlain.supportsVision, false);
  // 运行时模型注册的输入模态与声明一致（不声明 vision 时只注册文本输入）。
  assert.deepEqual(createdPlain.runtimeModel.input, ["text"]);

  setLocalModelCatalogHost({ read: () => withVision, readSecret: () => "sk-test" });
  const vision = resolveLocalChatModel("eVideoChatConn", "chat-model");
  assert.equal(vision.supportsVision, true);
  const createdVision = await createAgentModel("eVideoChatConn", "chat-model");
  assert.deepEqual(createdVision.runtimeModel.input, ["text", "image"]);

  // 目录里的 vision 能力声明必须能解析到真实适配器；未声明时不存在 vision 执行快照。
  assert.throws(() => createExecutionSnapshot(withoutVision.catalog, {
    connectionId: "eVideoChatConn", modelId: "chat-model", capabilityId: "vision", buildScope: "production",
  }), /CAPABILITY_NOT_DECLARED|does not declare/);
  const visionExecution = createExecutionSnapshot(withVision.catalog, {
    connectionId: "eVideoChatConn", modelId: "chat-model", capabilityId: "vision", buildScope: "production",
  });
  assert.equal(visionExecution.executionKind, "real");
});

test("klingVideoOmni 适配器注册已清理；旧 v2 目录里的该 Profile 读取时归一到可执行 Profile", () => {
  assert.equal(isProfileId("klingVideoOmni"), false);
  assert.equal(resolveAdapter({
    protocolId: "kling-video",
    capabilityId: "video",
    profile: { id: "klingVideoOmni" as never, version: 1 },
    buildScope: "production",
  }).status, "unavailable");
  assert.equal(protocolDescriptors["kling-video"].adapterIds.includes("klingVideoOmni" as never), false);
  assert.equal(profileForCapability("kling-video", "video")?.id, "klingVideo45Preview");
  assert.equal(profileForCapability("happywan-video", "video")?.id, "happywan");

  const legacyCatalog: ModelCatalogV2 = {
    connections: [{
      id: "eVideoLegacyKling",
      name: "旧 Kling 连接",
      protocolId: "kling-video",
      endpoint: "https://api-beijing.klingai.com",
      enabled: true,
      config: { timeout: 60, retries: 0, headers: [] },
      createdAt: now,
      updatedAt: now,
    }],
    models: [{
      id: "kling-video-omni-4.0",
      connectionId: "eVideoLegacyKling",
      remoteModelId: "kling-video-omni-4.0",
      displayName: "Kling Video Omni 4.0",
      enabled: true,
      capabilities: [{ id: "video", profile: { id: "klingVideoOmni" as never, version: 1 } }],
      createdAt: now,
      updatedAt: now,
    }],
    defaults: { video: { connectionId: "eVideoLegacyKling", modelId: "kling-video-omni-4.0" } },
  };
  // 未修复的旧数据无法通过校验（Profile 已不在注册表中）。
  assert.throws(() => validateCatalogV2(legacyCatalog, { eVideoLegacyKling: "cipher" }, "production"));

  const db = new Database(":memory:", { strict: true });
  try {
    // 用真实 v1 迁移路径确认迁移产物指向可执行 Profile。
    createLegacyCatalogV1(db, {
      revision: 3,
      config: {
        providers: [{
          id: "eVideoV1Kling",
          name: "V1 Kling",
          baseUrl: "https://api-beijing.klingai.com",
          api: "kling-video",
          enabled: true,
          models: [{ id: "kling-video-omni-4.0", name: "Kling Video Omni 4.0", enabled: true, capabilities: ["video"], adapter: "kling-video-omni" }],
          headers: [],
          timeout: 60,
          retries: 0,
          organization: "",
          anthropicVersion: "",
          anthropicBeta: "",
        }],
        defaults: {},
      },
      keys: { eVideoV1Kling: "v1-cipher" },
    });
    migrateCatalogV1ToV2(db, { migratedAt: now, buildScope: "production" });
    const migrated = readCatalogV2(db, "production");
    const model = migrated.catalog.models[0]!;
    assert.deepEqual(model.capabilities[0]?.profile, { id: "klingVideo4", version: 1 });
    assert.equal(model.remoteModelId, "kling-video-omni-4.0");
    const execution = createExecutionSnapshot(migrated.catalog, {
      connectionId: "eVideoV1Kling", modelId: model.id, capabilityId: "video", buildScope: "production",
    });
    assert.equal(execution.adapterId, "klingVideo");
    assert.equal(execution.executionKind, "real");
    assert.deepEqual(inspectCapabilityCompatibility(migrated.catalog).unavailable, []);
  } finally {
    db.close();
  }
});

test("WP05-REAL-01：Kling 任务成功后 providerTaskId、remoteStatus、usage 与 billing 真实落盘", async () => {
  let taskId = "";
  const origin = serve((request, url) => {
    if (request.method === "POST" && url.pathname === "/image-generation/kling-4.0") {
      return Response.json({ code: 0, request_id: "req-create", data: { id: "kling-provider-task-1", status: "submitted" } });
    }
    if (request.method === "GET" && url.pathname === "/tasks") {
      return Response.json({
        code: 0,
        request_id: "req-query",
        data: {
          id: "kling-provider-task-1",
          status: "succeeded",
          outputs: [{ type: "image", url: "https://not-allowed.example.com/result.png" }],
          usage: { output_duration: "0" },
          billing: [{ charge_type: "cash", amount: "0.40", currency: "CNY" }],
        },
      });
    }
    return new Response(null, { status: 404 });
  });
  const snapshot: CatalogSnapshotV2 = {
    revision: 1,
    schemaVersion: 2,
    writeEpoch: 1,
    catalog: {
      connections: [{
        id: "eVideoKlingCheckpoint",
        name: "Kling checkpoint",
        protocolId: "kling-video",
        endpoint: origin,
        enabled: true,
        config: { timeout: 5, retries: 0, headers: [] },
        createdAt: now,
        updatedAt: now,
      }],
      models: [{
        id: "kling-image-4.0",
        connectionId: "eVideoKlingCheckpoint",
        remoteModelId: "kling-4.0",
        displayName: "Kling Image 4.0",
        enabled: true,
        capabilities: [{ id: "image", profile: { id: "klingImage4", version: 1 } }],
        createdAt: now,
        updatedAt: now,
      }],
      defaults: {},
    },
    credentialRefs: { eVideoKlingCheckpoint: "stored" },
    credentialStatus: { eVideoKlingCheckpoint: "stored" },
    compatibility: { catalogReadOnly: false, unavailable: [] },
    buildScope: "production",
  };
  setLocalModelCatalogHost({ read: () => snapshot, readSecret: () => "kling-test-key" });
  const directory = join(workspace, `checkpoint-${crypto.randomUUID().slice(0, 8)}`);
  await mkdir(directory, { recursive: true });
  taskId = crypto.randomUUID();
  await mediaTasks.start(directory, taskId, "image", {
    providerId: "eVideoKlingCheckpoint",
    modelId: "kling-image-4.0",
    prompt: "雨夜纸船",
  }, {}, undefined);
  // 结果地址不在 Kling 许可域名内：下载前即被拒绝，但任务状态与计费信息必须已经落盘。
  const failure = await mediaTasks.wait(directory, taskId, undefined, AbortSignal.timeout(15000)).catch(cause => cause as any);
  assert.ok(failure);
  const key = process.platform === "win32" ? resolve(directory).toLowerCase() : resolve(directory);
  const taskFile = join(dataDirectory, "mediaTasks", `workspace${createHash("sha256").update(key).digest("hex")}`,
    `task${taskId.replaceAll("-", "")}.json`);
  const stored = JSON.parse(await readFile(taskFile, "utf8"));
  const providerData = stored.checkpoint.providerData;
  assert.equal(providerData.providerTaskId, "kling-provider-task-1");
  assert.equal(providerData.remoteStatus, "succeeded");
  assert.deepEqual(providerData.billing, [{ charge_type: "cash", amount: "0.40", currency: "CNY" }]);
  assert.equal(providerData.usage.output_duration, "0");
  assert.equal(providerData.phase, "failed");
  assert.notEqual(providerData.phase, "submitting");
  assert.equal(stored.state === "submitting", false);
});

test("模型配置真实连接测试与真实模型发现（GET /models），错误分类且不回显 API Key", async () => {
  let modelsRequests = 0;
  const origin = serve((request, url) => {
    if (request.method === "GET" && url.pathname === "/v1/models") {
      modelsRequests++;
      if (request.headers.get("authorization") !== "Bearer sk-real-test") {
        return Response.json({ error: { message: "Incorrect API key provided: sk-real-test" } }, { status: 401 });
      }
      return Response.json({ object: "list", data: [
        { id: "gpt-test-model", object: "model", display_name: "GPT Test" },
        { id: "claude-test-model", object: "model" },
      ] });
    }
    return new Response(null, { status: 404 });
  });
  const connection = {
    id: "eVideoChatConn",
    name: "对话连接",
    protocolId: "openai-completions",
    endpoint: origin,
    config: { timeout: 5, retries: 0, headers: [], organization: "" },
  };
  const ok = await testLocalChatProvider(connection, "sk-real-test", AbortSignal.timeout(5000));
  assert.equal(ok.success, true);
  assert.equal(ok.httpStatus, 200);
  assert.match(ok.message, /未发送对话请求/);

  const denied = await testLocalChatProvider(connection, "sk-wrong-key", AbortSignal.timeout(5000));
  assert.equal(denied.success, false);
  assert.equal(denied.httpStatus, 401);
  assert.match(denied.message, /401/);
  assert.equal(JSON.stringify(denied).includes("sk-wrong-key"), false);

  const discovered = await discoverLocalChatModels(connection, "sk-real-test", AbortSignal.timeout(5000));
  assert.deepEqual(discovered.models.map(model => model.remoteModelId), ["gpt-test-model", "claude-test-model"]);
  assert.deepEqual(discovered.models[0]!.capabilities, [{ id: "chat" }]);
  assert.equal(discovered.models[0]!.displayName, "GPT Test");
  assert.ok(modelsRequests >= 3);
  assert.equal(JSON.stringify(discovered).includes("sk-real-test"), false);

  const anthropicConnection = { ...connection, protocolId: "anthropic-messages", config: { timeout: 5, retries: 0, headers: [], anthropicVersion: "2023-06-01" } };
  const wrongProtocol = await testLocalChatProvider({ ...anthropicConnection, protocolId: "kling-video" }, "sk-real-test", AbortSignal.timeout(5000)).catch(cause => cause as any);
  assert.match(wrongProtocol.message, /没有可用的真实连接测试/);
});

test("模型配置入口只展示有真实适配器的能力：非 Kling/HappyWan 协议的 image/video 不再可选", () => {
  for (const protocolId of ["openai-completions", "openai-responses", "anthropic-messages"] as const) {
    const descriptor = protocolDescriptors[protocolId];
    assert.deepEqual([...descriptor.selectableCapabilities], ["chat", "vision"]);
    assert.equal(descriptor.selectableCapabilities.includes("transcription"), false);
  }
  assert.deepEqual([...protocolDescriptors["kling-video"].selectableCapabilities], ["image", "video"]);
  assert.deepEqual([...protocolDescriptors["happywan-video"].selectableCapabilities], ["video"]);
  for (const descriptor of listProtocolDescriptors()) {
    assert.equal(descriptor.capabilities.includes("transcription"), false);
  }
  // HappyWan 目录模型输入可直接通过模型编辑器校验。
  const input = happywanCatalogModelInput("happywan-prime");
  assert.equal(input.remoteModelId, "happywan-prime");
  assert.deepEqual(input.capabilities, [{ id: "video", profile: { id: "happywan-prime", version: 1 } }]);
});

test("HappyWan 在受控内测按真实能力放行，并走与 Kling 相同的模型目录与授权链路", async () => {
  setModelExecutionMode("controlledBeta");
  const origin = serve((request, url) => {
    if (request.method === "POST" && url.pathname === "/v1/videos") {
      return Response.json({ id: "dsv1.beta", object: "video", status: "queued", progress: 0 });
    }
    if (request.method === "GET" && url.pathname === "/v1/videos/dsv1.beta") {
      return Response.json({ id: "dsv1.beta", status: "completed", url: "https://dashscope-a717.oss-accelerate.aliyuncs.com/out.mp4", video_url: "https://dashscope-a717.oss-accelerate.aliyuncs.com/out.mp4" });
    }
    return new Response(null, { status: 404 });
  });
  const snapshot: CatalogSnapshotV2 = {
    revision: 1,
    schemaVersion: 2,
    writeEpoch: 1,
    catalog: {
      connections: [{
        id: "eVideoHappywan",
        name: "HappyWan 连接",
        protocolId: "happywan-video",
        endpoint: origin,
        enabled: true,
        config: { timeout: 5, retries: 0, headers: [] },
        createdAt: now,
        updatedAt: now,
      }],
      models: [{
        id: "happywan",
        connectionId: "eVideoHappywan",
        remoteModelId: "happywan",
        displayName: "HappyWan Video",
        enabled: true,
        capabilities: [{ id: "video", profile: { id: "happywan", version: 1 } }],
        createdAt: now,
        updatedAt: now,
      }],
      defaults: { video: { connectionId: "eVideoHappywan", modelId: "happywan" } },
    },
    credentialRefs: { eVideoHappywan: "stored" },
    credentialStatus: { eVideoHappywan: "stored" },
    compatibility: { catalogReadOnly: false, unavailable: [] },
    buildScope: "production",
  };
  setLocalModelCatalogHost({ read: () => snapshot, readSecret: () => "sk-happywan-test" });
  assert.ok(listLocalMediaModels().some(model => model.modelId === "happywan" && model.type === "video"));
  const resolved = resolveLocalMediaProvider({ providerId: "eVideoHappywan", modelId: "happywan" }, "video", {
    taskId: crypto.randomUUID(), signal: AbortSignal.timeout(5000), resume: false,
  });
  assert.ok(resolved);
  assert.equal(resolved.synthetic, false);
  assert.equal(resolved.downloadPolicy, "happywan");
  const assets = await resolved.adapter.generateVideo!({
    type: "video", model: "happywan", prompt: "海边日落", duration: 2, resolution: "480P", ratio: "16:9",
  });
  assert.deepEqual(assets.map(item => item.url), ["https://dashscope-a717.oss-accelerate.aliyuncs.com/out.mp4"]);
});

test("默认模型候选：受控内测下真实媒体模型可被选为默认，合成模型仍标注 synthetic", async () => {
  setModelExecutionMode("controlledBeta");
  let catalog: ModelCatalogV2 = { connections: [], models: [], defaults: {} };
  let keys: Record<string, string> = {};
  let revision = 0;
  const save = (change: CatalogChange) => {
    const result = applyCatalogChange(catalog, keys, { ...change, revision } as CatalogChange, {
      now, buildScope: "production",
      protectedSecret: change.kind === "connection" && change.credentialAction === "replace" ? `cipher:${change.connectionId}` : undefined,
    });
    catalog = result.catalog;
    keys = result.keys;
    revision++;
    return validateCatalogV2(catalog, keys, "production");
  };
  save({
    kind: "connection", revision, connectionId: "eVideoHappywanDefault",
    connection: { name: "HappyWan", protocolId: "happywan-video", endpoint: "https://gateway.example.com", enabled: true, config: { timeout: 60, retries: 0, headers: [] } },
    models: [happywanCatalogModelInput("happywan"), happywanCatalogModelInput("happywan-prime")],
    credentialAction: "replace", secret: "sk-test",
  });
  save({ kind: "default", revision, capabilityId: "video", model: { connectionId: "eVideoHappywanDefault", modelId: "happywan" } });
  const { defaultCandidates } = await import("../toonflow/packages/modelCatalog/catalogOperations.ts");
  const options = defaultCandidates(catalog, "video", "production");
  assert.equal(options.length, 2);
  assert.ok(options.every(option => option.executionKind === "real"));
  assert.deepEqual(catalog.defaults.video, { connectionId: "eVideoHappywanDefault", modelId: "happywan" });
});
