/**
 * EVIDEO-V2-M5-ACCEPTANCE-DEFECT-CLOSURE（D-05 调查）：停止生成语义探针。
 *
 * 只在本机回环、隔离临时目录、合成模型下运行：
 *   1. 用与 verification/m1RealChatAgent.test.ts 相同的受控内测桩，起一个真实 Local Server；
 *   2. 合成对话模型在响应前延迟 N 毫秒（模拟「慢回复」，与验收用的 syntheticAgentServer 一致）；
 *   3. 发起 /api/agent 请求，中途调用 /api/agent/stop；
 *   4. 打印：停止请求的结果、原流什么时候结束、会话 jsonl 里到底写进了什么。
 *
 * 用来区分「测试夹具的 sleep 不可取消」与「产品停止语义失效」。
 */
import { mkdir, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const delayMs = Number(process.env.EV_D05_DELAY_MS ?? "3000");
const stopAfterMs = Number(process.env.EV_D05_STOP_AFTER_MS ?? "600");
const mode = process.env.EV_D05_MODE ?? "stop";
const repo = resolve(import.meta.dir, "../../../..");

const root = await mkdtemp(join(tmpdir(), "evideo-d05-stop-probe-"));
const dataDirectory = join(root, "data");
await mkdir(dataDirectory, { recursive: true });
process.env.TOONFLOW_DATA_DIR = dataDirectory;

const { setModelExecutionMode } = await import(join(repo, "toonflow/packages/modelCatalog/controlledExecution.ts"));
const { setLocalModelCatalogHost } = await import(join(repo, "toonflow/packages/modelCatalog/host.ts"));
const { applyCatalogChange } = await import(join(repo, "toonflow/packages/modelCatalog/catalogOperations.ts"));
const { validateCatalogV2 } = await import(join(repo, "toonflow/packages/modelCatalog/catalogV2.ts"));
const { createProductIdentity } = await import(join(repo, "toonflow/packages/assets/productProfile.ts"));
const { authorizedLicenseAuthority, cleanupServerLicenseEnforcement } = await import(join(repo, "verification/serverLicenseTestKit.ts"));
const project = await import(join(repo, "toonflow/apps/server/src/utils/project/index.ts"));

const now = 1_800_003_000_000;
let revision = 0;
let catalog: any = { connections: [], models: [], defaults: {} };
let keys: Record<string, string> = {};
const read = () => ({
  revision, schemaVersion: 2, writeEpoch: 1,
  catalog: validateCatalogV2(catalog, keys, "production"),
  credentialRefs: Object.fromEntries(Object.keys(keys).map(id => [id, "stored" as const])),
  credentialStatus: Object.fromEntries(Object.keys(keys).map(id => [id, "stored" as const])),
  compatibility: { catalogReadOnly: false, unavailable: [] },
  buildScope: "production" as const,
});
const store = {
  read,
  readSecret: () => "stub-chat-key",
  save(value: unknown) {
    const change = value as any;
    const result = applyCatalogChange(catalog, keys, { ...change, revision }, {
      now, buildScope: "production",
      protectedSecret: change.kind === "connection" && change.credentialAction === "replace" ? `cipher:${change.connectionId}` : undefined,
    });
    catalog = result.catalog; keys = result.keys; revision++;
    return read();
  },
};

let modelRequests = 0;
let abortedOnServer = 0;
const chat = Bun.serve({
  hostname: "127.0.0.1", port: 0,
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/v1/models") return Response.json({ object: "list", data: [{ id: "stub-slow", object: "model" }] });
    if (url.pathname !== "/v1/chat/completions") return new Response("not found", { status: 404 });
    modelRequests++;
    // 与验收夹具 verification/syntheticAgentServer.ts 相同的写法：响应前 Bun.sleep，不观察 request.signal。
    request.signal.addEventListener("abort", () => { abortedOnServer++; });
    await Bun.sleep(delayMs);
    const created = Math.floor(Date.now() / 1000);
    const chunk = (delta: Record<string, unknown>, finish: string | null = null) => `data: ${JSON.stringify({
      id: "chatcmpl-d05", object: "chat.completion.chunk", created, model: "stub-slow",
      choices: [{ index: 0, delta, finish_reason: finish }],
    })}\n\n`;
    return new Response(`${chunk({ role: "assistant", content: "请求已处理。" })}${chunk({}, "stop")}data: [DONE]\n\n`, {
      headers: { "content-type": "text/event-stream; charset=utf-8" },
    });
  },
});

store.save({
  kind: "connection", revision: store.read().revision, connectionId: "eVideoD05StubChat",
  connection: { name: "D-05 回环慢回复桩", protocolId: "openai-completions", endpoint: `http://127.0.0.1:${chat.port}/v1`, enabled: true,
    config: { timeout: 30, retries: 0, headers: [], organization: "" } },
  models: [{ id: "stub-slow", remoteModelId: "stub-slow", displayName: "慢回复桩模型", enabled: true, capabilities: [{ id: "chat" }] }],
  credentialAction: "replace", secret: "stub-chat-key",
});
store.save({ kind: "default", revision: store.read().revision, capabilityId: "chat", model: { connectionId: "eVideoD05StubChat", modelId: "stub-slow" } });
setModelExecutionMode("controlledBeta");
setLocalModelCatalogHost({ read: () => store.read(), readSecret: () => "synthetic-local-key" });

const webRoot = join(root, "web");
await mkdir(webRoot, { recursive: true });
const { createApp } = await import(join(repo, "toonflow/apps/server/src/app.ts"));
const app = await createApp({ webRoot, dataDirectory, productIdentity: createProductIdentity("v2", "2.0.0"), licenseAuthority: authorizedLicenseAuthority() });
const server = app.listen(0, "127.0.0.1") as any;
await new Promise<void>(resolvePromise => server.once("listening", resolvePromise));
const base = `http://127.0.0.1:${server.address().port}`;

const directory = join(dataDirectory, "workspaces", "d05-probe");
await mkdir(directory, { recursive: true });
await project.initializeProject(directory);

const runId = crypto.randomUUID();
const startedAt = Date.now();
const clientController = new AbortController();
const pending = fetch(`${base}/api/agent`, {
  method: "POST", headers: { "x-toonflow-workspace": "1", "content-type": "application/json" },
  body: JSON.stringify({ prompt: "慢回复计划：停止测试", directory, providerId: "eVideoD05StubChat", modelId: "stub-slow", runId }),
  signal: clientController.signal,
});
const response = await pending;
const reader = response.body!.getReader();
const events: string[] = [];
const pump = (async () => {
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      for (const line of decoder.decode(value).split("\n")) {
        if (line.startsWith("data:")) events.push(line.slice(5).trim());
      }
    }
  } catch { /* 客户端主动中止时读取会抛错，属于预期路径 */ }
})();

await Bun.sleep(stopAfterMs);
const stopAt = Date.now();
let stopStatus = 0;
let stopBody = "";
if (mode === "abort") {
  // 与前端 beginProjectStop() 的第一层相同：直接中止读取 SSE 的连接（不调用 /api/agent/stop）。
  clientController.abort();
} else {
  const stopResponse = await fetch(`${base}/api/agent/stop`, {
    method: "POST", headers: { "x-toonflow-workspace": "1", "content-type": "application/json" },
    body: JSON.stringify({ directory, runIds: [runId] }),
  });
  stopStatus = stopResponse.status;
  stopBody = await stopResponse.text();
}
const stopDoneAt = Date.now();
await pump.catch(() => undefined);
const streamEndedAt = Date.now();
await Bun.sleep(300);

const sessionDirectory = join(directory, ".agent", "sessions");
const files = await readdir(sessionDirectory).catch(() => [] as string[]);
const lines: any[] = [];
for (const file of files) {
  for (const line of (await readFile(join(sessionDirectory, file), "utf8")).split("\n").filter(Boolean)) {
    try { lines.push(JSON.parse(line)); } catch { /* ignore */ }
  }
}
const summary = {
  mode, delayMs, stopAfterMs,
  modelRequests, abortedOnServer,
  stopStatus, stopBody: stopBody.slice(0, 200),
  stopLatencyMs: stopDoneAt - stopAt,
  streamEndedAfterMs: streamEndedAt - startedAt,
  eventTypes: events.map(line => { try { return JSON.parse(line).type; } catch { return "?"; } }),
  sessionFiles: files,
  assistantMessages: lines.filter(line => line.type === "message" && line.message?.role === "assistant").map(line => ({
    stopReason: line.message?.stopReason, content: JSON.stringify(line.message?.content ?? []).slice(0, 120), at: line.timestamp,
  })),
  messageEntries: lines.filter(line => line.type === "message").map(line => ({ role: line.message?.role, stopReason: line.message?.stopReason ?? null, at: line.timestamp })),
};
console.log(JSON.stringify(summary, null, 2));

cleanupServerLicenseEnforcement();
await new Promise<void>(resolvePromise => server.close(() => resolvePromise()));
chat.stop(true);
setModelExecutionMode("standard");
setLocalModelCatalogHost();
if (!resolve(root).startsWith(resolve(tmpdir()))) throw new Error("清理路径越界");
await rm(root, { recursive: true, force: true });
process.exit(0);
