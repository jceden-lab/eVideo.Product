import { afterAll, afterEach, beforeEach, test } from "bun:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

/**
 * EVIDEO-V2-PRODUCT-MATURITY-M1 真实 LLM 创作 Agent（确定性回环对话服务，不连接外部网络）。
 *
 * 覆盖：受控内测按能力开放真实对话模型、真实 LLM 选择工具、工具参数 Schema 校验、
 * 工具结果回传、多轮上下文、用户确认、项目数据持久化、重复执行保护、模型错误无副作用。
 */

const root = await mkdtemp(join(tmpdir(), "evideo-m1-real-chat-agent-"));
const dataDirectory = join(root, "data");
await mkdir(dataDirectory, { recursive: true });
process.env.TOONFLOW_DATA_DIR = dataDirectory;

const {
  setModelExecutionMode,
  syntheticLoopbackConnectionId,
  syntheticLoopbackChatModelId,
  syntheticLoopbackImageModelId,
  modelExecutionBlockedCode,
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

const now = 1_800_002_000_000;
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
  | { kind: "tool"; name: string; args: unknown }
  | { kind: "http-error"; status: number; message: string };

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
    raw: messageText(message.content),
    data: (() => { try { return JSON.parse(messageText(message.content)) as Record<string, any>; } catch { return undefined; } })(),
  }]);
}

function scriptedChatServer(decide: (messages: StubMessage[]) => Decision) {
  let requests = 0;
  const bodies: StubMessage[][] = [];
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
      requests++;
      const body = await request.json() as { messages?: StubMessage[] };
      const messages = body.messages ?? [];
      bodies.push(messages);
      const decision = decide(messages);
      if (decision.kind === "http-error") {
        return Response.json({ error: { message: decision.message, type: "server_error" } }, { status: decision.status });
      }
      const created = Math.floor(Date.now() / 1000);
      const chunk = (delta: Record<string, unknown>, finish: string | null = null) => `data: ${JSON.stringify({
        id: "chatcmpl-m1-stub", object: "chat.completion.chunk", created, model: "stub-chat",
        choices: [{ index: 0, delta, finish_reason: finish }],
      })}\n\n`;
      if (decision.kind === "text") {
        return new Response(`${chunk({ role: "assistant", content: decision.content })}${chunk({}, "stop")}data: [DONE]\n\n`, {
          headers: { "content-type": "text/event-stream; charset=utf-8" },
        });
      }
      const id = `call_m1_stub_${Date.now()}_${++callIndex}`;
      const args = JSON.stringify(decision.args);
      return new Response(`${chunk({ role: "assistant", content: null, tool_calls: [{ index: 0, id, type: "function", function: { name: decision.name, arguments: "" } }] })}${chunk({ tool_calls: [{ index: 0, function: { arguments: args } }] })}${chunk({}, "tool_calls")}data: [DONE]\n\n`, {
        headers: { "content-type": "text/event-stream; charset=utf-8" },
      });
    },
  });
  servers.push(server);
  return { origin: `http://127.0.0.1:${server.port}`, requests: () => requests, bodies };
}

function useStubChat(store: ReturnType<typeof memoryStore>, origin: string, modelId = "stub-chat") {
  store.save({
    kind: "connection",
    revision: store.read().revision,
    connectionId: "eVideoM1StubChat",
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
  store.save({ kind: "default", revision: store.read().revision, capabilityId: "chat", model: { connectionId: "eVideoM1StubChat", modelId } });
}

function planInput() {
  return {
    title: "纸船靠岸",
    goal: "制作一个纸船靠岸的短镜头",
    userRequest: "请帮我做一个纸船靠岸的短镜头",
    steps: [
      { key: "story", action: "writeStory", title: "写入故事", description: "创建故事", story: { title: "纸船", synopsis: "雨夜里，一只纸船漂向石阶。", script: "第一场：雨夜，纸船靠岸。" } },
      { key: "shot1", action: "writeShot", mode: "create", dependsOn: ["story"], title: "镜头 1", description: "创建镜头 1", shot: { order: 1, description: "纸船漂向石阶" } },
      {
        key: "img1", action: "generateImage", dependsOn: ["shot1"], title: "镜头 1 图片", description: "生成镜头 1 图片",
        request: { providerId: syntheticLoopbackConnectionId, modelId: syntheticLoopbackImageModelId, prompt: "雨夜纸船靠岸", ratio: "16:9" },
      },
      { key: "adopt1", action: "adoptMedia", dependsOn: ["img1", "shot1"], title: "登记素材", description: "登记为工程素材", sourceStepKey: "img1", shotRef: "shot1" },
    ],
  };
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

test("真实对话模型经 Model Catalog 完成多轮工具调用、用户确认与项目持久化（确定性回环服务）", async () => {
  const stub = scriptedChatServer(messages => {
    const last = messages.at(-1);
    const results = toolResults(messages);
    const lastResult = results.at(-1);
    const lastUser = messageText([...messages].reverse().find(message => message.role === "user")?.content);
    if (last?.role === "tool" && lastResult) {
      if (lastResult.name === "listMediaModels") return { kind: "tool", name: "submitCreativePlanV2", args: planInput() };
      if (lastResult.name === "submitCreativePlanV2") return { kind: "text", content: "创作计划已整理好，请查看并确认后再执行。" };
      if (lastResult.name === "executeCreativePlan") {
        const plan = lastResult.data ?? {};
        const failed = (plan.steps ?? []).find((step: any) => step.state === "failed");
        return { kind: "text", content: failed ? `有步骤未执行：${failed.error ?? "未知原因"}` : "已按你确认的计划完成项目内容写入。" };
      }
      return { kind: "text", content: "已处理。" };
    }
    if (lastUser.includes("已确认创作计划")) {
      const planId = /已确认创作计划\s+([0-9a-f-]{36})/.exec(lastUser)?.[1];
      return { kind: "tool", name: "executeCreativePlan", args: { planId } };
    }
    return { kind: "tool", name: "listMediaModels", args: {} };
  });
  useStubChat(store, stub.origin);
  const directory = await workspaceDirectory("closed-loop");
  const app = await bootApp();
  try {
    const runId = crypto.randomUUID();
    const first = await postAgent(app.base, {
      prompt: "请帮我做一个纸船靠岸的短镜头，先给我看创作计划。",
      directory, providerId: "eVideoM1StubChat", modelId: "stub-chat", runId,
    });
    assert.equal(first.status, 200, first.text.slice(0, 400));
    const toolEvents = first.events.filter(event => event.type === "tool" && event.tool?.status && event.tool.status !== "running");
    assert.deepEqual(toolEvents.map(event => event.tool.name), ["listMediaModels", "submitCreativePlanV2"], JSON.stringify(first.events.map(event => event.type)));
    assert.equal(toolEvents[0]?.tool.status, "success");
    assert.equal(toolEvents[1]?.tool.status, "success");
    assert.ok(first.events.some(event => event.type === "text" && event.done && String(event.content ?? "").includes("请查看并确认")));

    const planId = JSON.parse(toolEvents[1]!.tool.result).planId as string;
    const proposed = await creative.getPlan(directory, planId);
    assert.equal(proposed.version, 2);
    assert.equal(proposed.status, "proposed");
    assert.equal(proposed.steps.length, 4);
    // 计划提交阶段不产生项目写入或媒体任务。
    const beforeProject = JSON.parse(await readFile(join(directory, "project.json"), "utf8"));
    assert.equal(beforeProject.story?.title ?? "", "");
    assert.equal(beforeProject.shots.length, 0);

    // 工具结果确实回传给了模型：第二次请求的上下文里包含 submitCreativePlanV2 的结果。
    assert.ok(stub.bodies.length >= 3);
    const afterPlan = toolResults(stub.bodies.at(-1)!);
    assert.ok(afterPlan.some(item => item.name === "submitCreativePlanV2" && item.data?.planId === planId));
    // 多轮上下文：模型收到了本轮用户消息与系统提示。
    assert.ok(stub.bodies[0]!.some(message => message.role === "system"));
    assert.ok(stub.bodies[0]!.some(message => message.role === "user" && messageText(message.content).includes("纸船")));

    const confirmResponse = await fetch(`${app.base}/api/creative/plans/confirm`, {
      method: "POST",
      headers: { "x-toonflow-workspace": "1", "content-type": "application/json" },
      body: JSON.stringify({ directory, planId, revision: proposed.revision, decision: "approve" }),
    });
    assert.equal(confirmResponse.status, 200);

    const second = await postAgent(app.base, {
      prompt: `已确认创作计划 ${planId}。请调用 executeCreativePlan 执行。`,
      directory, providerId: "eVideoM1StubChat", modelId: "stub-chat", runId: crypto.randomUUID(),
    });
    assert.equal(second.status, 200, second.text.slice(0, 400));
    const executed = second.events.filter(event => event.type === "tool" && event.tool?.status && event.tool.status !== "running");
    assert.deepEqual(executed.map(event => event.tool.name), ["executeCreativePlan"]);
    assert.equal(executed[0]?.tool.status, "success");
    const executedPlan = JSON.parse(executed[0]!.tool.result);
    assert.equal(executedPlan.status, "completed");
    assert.ok(executedPlan.steps.every((step: any) => step.state === "succeeded"), JSON.stringify(executedPlan.steps.map((step: any) => [step.action, step.state, step.error])));

    const afterProject = JSON.parse(await readFile(join(directory, "project.json"), "utf8"));
    assert.equal(afterProject.story?.title, "纸船");
    assert.equal(afterProject.shots.length, 1);
    assert.equal(afterProject.shots[0]?.description, "纸船漂向石阶");
    assert.equal(afterProject.shots[0]?.outputAssetIds.length, 1);
    assert.equal(afterProject.assets.length, 1);
    const assetFile = join(directory, afterProject.assets[0].path);
    const bytes = await readFile(assetFile);
    assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);

    // 重复执行保护：再次调用 executeCreativePlan 不会重复写入项目或重复生成素材。
    const revisionBefore = afterProject.revision;
    const third = await postAgent(app.base, {
      prompt: `已确认创作计划 ${planId}。请再次调用 executeCreativePlan。`,
      directory, providerId: "eVideoM1StubChat", modelId: "stub-chat", runId: crypto.randomUUID(),
    });
    assert.equal(third.status, 200);
    const repeated = JSON.parse(third.events.filter(event => event.type === "tool" && event.tool?.status !== "running").at(-1)!.tool.result);
    assert.equal(repeated.status, "completed");
    const projectAfterRepeat = JSON.parse(await readFile(join(directory, "project.json"), "utf8"));
    assert.equal(projectAfterRepeat.revision, revisionBefore);
    assert.equal(projectAfterRepeat.assets.length, 1);
  } finally {
    await app.close();
  }
}, 60000);

test("计划确认触发的内部指令以 planConfirmation 来源记录，不当作普通用户发言", async () => {
  const stub = scriptedChatServer(messages => {
    const last = messages.at(-1);
    if (last?.role === "tool") return { kind: "text", content: "已处理。" };
    return { kind: "text", content: "好的。" };
  });
  useStubChat(store, stub.origin);
  const directory = await workspaceDirectory("plan-confirmation-origin");
  const app = await bootApp();
  try {
    const normal = await postAgent(app.base, {
      prompt: "你好", directory, providerId: "eVideoM1StubChat", modelId: "stub-chat", runId: crypto.randomUUID(),
    });
    assert.equal(normal.status, 200, normal.text.slice(0, 300));
    assert.equal(normal.events.find(event => event.type === "userMessage")?.origin, undefined);

    const confirmation = await postAgent(app.base, {
      prompt: "已确认创作计划 00000000-0000-4000-8000-000000000000。请调用 executeCreativePlan 执行。",
      directory, providerId: "eVideoM1StubChat", modelId: "stub-chat", runId: crypto.randomUUID(),
      origin: "planConfirmation",
    });
    assert.equal(confirmation.status, 200, confirmation.text.slice(0, 300));
    const userEvent = confirmation.events.find(event => event.type === "userMessage");
    assert.equal(userEvent?.origin, "planConfirmation");
    // 内部指令原文照常送达模型（模型据此决定调用 executeCreativePlan）。
    assert.ok(stub.bodies.at(-1)!.some(message => message.role === "user" && messageText(message.content).includes("已确认创作计划")));

    // 历史回读同样带来源：刷新/重开对话后界面不会把它显示成普通用户消息。
    const sessionFile = confirmation.events.find(event => event.type === "session")?.file as string;
    assert.ok(sessionFile);
    const history = await fetch(`${app.base}/api/agent/get?directory=${encodeURIComponent(directory)}&sessionFile=${encodeURIComponent(sessionFile)}`, {
      headers: { "x-toonflow-workspace": "1" },
    });
    assert.equal(history.status, 200);
    const body = await history.json() as any;
    const stored = (body.data.messages as any[]).find(message => message.role === "user" && message.origin === "planConfirmation");
    assert.ok(stored, JSON.stringify((body.data.messages as any[]).map(message => ({ role: message.role, origin: message.origin }))));
    assert.equal(stored.content.includes("executeCreativePlan"), true);
    assert.equal(String(body.data.name).includes("已确认创作计划"), false, "内部指令不参与会话命名");

    const normalHistory = await fetch(`${app.base}/api/agent/get?directory=${encodeURIComponent(directory)}&sessionFile=${encodeURIComponent(normal.events.find(event => event.type === "session")?.file as string)}`, {
      headers: { "x-toonflow-workspace": "1" },
    });
    const normalBody = await normalHistory.json() as any;
    const ordinary = (normalBody.data.messages as any[]).find(message => message.role === "user");
    assert.equal(ordinary.content, "你好");
    assert.equal(ordinary.origin, undefined);

    // 只有服务端定义的来源值被接受，其他值在入口参数校验阶段被拒绝。
    const rejected = await postAgent(app.base, {
      prompt: "随便说点什么", directory, providerId: "eVideoM1StubChat", modelId: "stub-chat", runId: crypto.randomUUID(), origin: "user",
    });
    assert.notEqual(rejected.status, 200);
  } finally {
    await app.close();
  }
}, 60000);

test("模型生成的工具参数不符合 Schema 时被拒绝且不产生计划或项目副作用", async () => {
  const stub = scriptedChatServer(messages => {
    const last = messages.at(-1);
    if (last?.role === "tool") return { kind: "text", content: "参数不正确，已停止。" };
    return { kind: "tool", name: "submitCreativePlanV2", args: { title: "非法计划", goal: "缺少步骤", steps: [] } };
  });
  useStubChat(store, stub.origin);
  const directory = await workspaceDirectory("invalid-args");
  const app = await bootApp();
  try {
    const result = await postAgent(app.base, {
      prompt: "随便做一个视频", directory, providerId: "eVideoM1StubChat", modelId: "stub-chat", runId: crypto.randomUUID(),
    });
    assert.equal(result.status, 200);
    const toolEvent = result.events.filter(event => event.type === "tool" && event.tool?.status !== "running").at(-1);
    assert.equal(toolEvent?.tool.name, "submitCreativePlanV2");
    assert.equal(toolEvent?.tool.status, "error");
    const projectAfter = JSON.parse(await readFile(join(directory, "project.json"), "utf8"));
    assert.equal(projectAfter.story?.title ?? "", "");
    assert.equal(projectAfter.shots.length, 0);
    const { createHash } = await import("node:crypto");
    const key = process.platform === "win32" ? resolve(directory).toLowerCase() : resolve(directory);
    const planDirectory = join(dataDirectory, "creativeRuns", `workspace${createHash("sha256").update(key).digest("hex")}`);
    await assert.rejects(() => readdir(planDirectory), /ENOENT/);
  } finally {
    await app.close();
  }
}, 60000);

test("真实对话模型返回错误时给出失败原因且不产生项目副作用", async () => {
  const stub = scriptedChatServer(() => ({ kind: "http-error", status: 500, message: "upstream model exploded" }));
  useStubChat(store, stub.origin);
  const directory = await workspaceDirectory("model-error");
  const app = await bootApp();
  try {
    const result = await postAgent(app.base, {
      prompt: "帮我做一个镜头", directory, providerId: "eVideoM1StubChat", modelId: "stub-chat", runId: crypto.randomUUID(),
    });
    assert.ok(stub.requests() >= 1);
    const failed = result.events.find(event => event.type === "error") ?? result.events.find(event => event.type === "text" && event.done && /失败|错误/.test(String(event.content)));
    assert.ok(failed, JSON.stringify(result.events.map(event => event.type)));
    const projectAfter = JSON.parse(await readFile(join(directory, "project.json"), "utf8"));
    assert.equal(projectAfter.revision, 1);
    assert.equal(projectAfter.shots.length, 0);
  } finally {
    await app.close();
  }
}, 60000);

test("受控内测按能力放行：真实对话与真实媒体走同一执行策略，转写仍被拒绝且不发请求", async () => {
  const counter = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch() { return Response.json({ error: { message: "must not be called" } }, { status: 500 }); } });
  servers.push(counter);
  const origin = `http://127.0.0.1:${counter.port}`;
  const { assertModelExecutionAllowed } = await import("../toonflow/packages/modelCatalog/controlledExecution.ts");
  for (const capabilityId of ["chat", "vision", "image", "video"] as const) {
    assert.doesNotThrow(() => assertModelExecutionAllowed({ executionKind: "real", capabilityId }), String(capabilityId));
  }
  for (const capabilityId of ["transcription", undefined] as const) {
    assert.throws(() => assertModelExecutionAllowed({ executionKind: "real", capabilityId }),
      (error: any) => error.code === modelExecutionBlockedCode && error.status === 403 && /尚未开放/.test(error.message), String(capabilityId));
  }
  assert.doesNotThrow(() => assertModelExecutionAllowed({ executionKind: "synthetic", capabilityId: "image" }));

  // 真实媒体连接（Kling）在受控内测已开放：测试只用回环端点，绝不访问外部网络。
  const klingSnapshot = {
    revision: 1,
    schemaVersion: 2,
    writeEpoch: 1,
    catalog: {
      connections: [{
        id: "eVideoM1RealMedia",
        name: "真实媒体测试连接",
        protocolId: "kling-video",
        endpoint: origin,
        enabled: true,
        config: { timeout: 5, retries: 0, headers: [] },
        createdAt: now,
        updatedAt: now,
      }],
      models: [
        { id: "kling-image-4.0", connectionId: "eVideoM1RealMedia", remoteModelId: "kling-4.0", displayName: "Kling Image 4.0", enabled: true, capabilities: [{ id: "image", profile: { id: "klingImage4", version: 1 } }], createdAt: now, updatedAt: now },
        { id: "kling-video-4.5-preview", connectionId: "eVideoM1RealMedia", remoteModelId: "kling-4.5-preview", displayName: "Kling Video 4.5", enabled: true, capabilities: [{ id: "video", profile: { id: "klingVideo45Preview", version: 1 } }], createdAt: now, updatedAt: now },
      ],
      defaults: { image: { connectionId: "eVideoM1RealMedia", modelId: "kling-image-4.0" }, video: { connectionId: "eVideoM1RealMedia", modelId: "kling-video-4.5-preview" } },
    },
    credentialRefs: { eVideoM1RealMedia: "stored" },
    credentialStatus: { eVideoM1RealMedia: "stored" },
    compatibility: { catalogReadOnly: false, unavailable: [] },
    buildScope: "production",
  } as unknown as CatalogSnapshotV2;
  setLocalModelCatalogHost({ read: () => klingSnapshot, readSecret: () => "kling-test-key" });

  const { generateMedia } = await import("../toonflow/apps/server/src/utils/media/generation.ts");
  const directory = await workspaceDirectory("media-open");
  await assert.rejects(() => generateMedia(directory, "image", {
    providerId: "eVideoM1RealMedia", modelId: "kling-image-4.0", prompt: "真实图片请求",
  }, AbortSignal.timeout(5000)), (error: any) => error.code !== modelExecutionBlockedCode && /must not be called/.test(error.message));
  await assert.rejects(() => generateMedia(directory, "video", {
    providerId: "eVideoM1RealMedia", modelId: "kling-video-4.5-preview", prompt: "真实视频请求", duration: 3, resolution: "480p", ratio: "16:9",
  }, AbortSignal.timeout(5000)), (error: any) => error.code !== modelExecutionBlockedCode);

  // Agent 可触达的媒体生成入口走同一策略与同一端点，不再以策略拦截为由拒绝。
  const { createAgentToolContext } = await import("../toonflow/apps/server/src/agent/tools/index.ts");
  const context = createAgentToolContext(directory);
  await assert.rejects(() => context.media!.generateImage({
    providerId: "eVideoM1RealMedia", modelId: "kling-image-4.0", prompt: "agent 间接图片调用",
  }, AbortSignal.timeout(5000)), (error: any) => error.code !== modelExecutionBlockedCode && /must not be called/.test(error.message));
  // 真实对话能力放行：已配置的对话模型可以解析执行，且不会因此发出请求。
  const chatStore = memoryStore();
  const chatLoopback = startSyntheticLoopbackServer();
  try {
    seedSyntheticLoopbackCatalog(chatStore, chatLoopback.origin);
    useStubChat(chatStore, origin);
    const { resolveLocalChatModel } = await import("../toonflow/apps/server/src/utils/ai/chatV2.ts");
    const configured = resolveLocalChatModel("eVideoM1StubChat", "stub-chat", chatStore);
    assert.equal(configured.baseUrl, `${origin}/v1`);
  } finally {
    chatLoopback.stop();
  }
});

test("未授权时 Agent 入口被拒绝且不调用模型", async () => {
  const stub = scriptedChatServer(() => ({ kind: "text", content: "不应被调用" }));
  useStubChat(store, stub.origin);
  const directory = await workspaceDirectory("unauthorized");
  const { createApp } = await import("../toonflow/apps/server/src/app.ts");
  const webRoot = join(root, "web");
  await mkdir(webRoot, { recursive: true });
  const { createStubLicenseAuthority } = await import("./serverLicenseTestKit.ts");
  const authority = createStubLicenseAuthority({ allowed: false, state: "RESTRICTED", reason: "NOT_AUTHENTICATED", message: "请先登录" });
  const app = await createApp({ webRoot, dataDirectory, productIdentity: createProductIdentity("v2", "2.0.0"), licenseAuthority: authority.authority });
  const server = app.listen(0, "127.0.0.1") as any;
  await new Promise<void>((resolvePromise, reject) => {
    server.once("listening", resolvePromise);
    server.once("error", reject);
  });
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const response = await fetch(`${base}/api/agent`, {
      method: "POST",
      headers: { "x-toonflow-workspace": "1", "content-type": "application/json" },
      body: JSON.stringify({ prompt: "帮我创作", directory, providerId: "eVideoM1StubChat", modelId: "stub-chat", runId: crypto.randomUUID() }),
    });
    assert.equal(response.status, 403);
    const body = await response.json() as any;
    assert.equal(body.errorCode ?? body.code, "LICENSE_RESTRICTED");
    assert.equal(stub.requests(), 0);
    const projectAfter = JSON.parse(await readFile(join(directory, "project.json"), "utf8"));
    assert.equal(projectAfter.revision, 1);
  } finally {
    await new Promise<void>(resolvePromise => server.close(() => resolvePromise()));
  }
}, 60000);
