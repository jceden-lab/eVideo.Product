import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cleanupServerLicenseEnforcement, createStubLicenseAuthority } from "./serverLicenseTestKit.ts";

/**
 * EVIDEO-V2-U4 收口 · pluginServer 回环网关安全审查（隔离验证）。
 *
 * 回答一个问题：未授权调用者能否通过 pluginServer 网关绕过 U4 Local Server 授权保护？
 *
 * 被测对象（全部为真实产品代码）：
 *   - `toonflow/apps/server/src/utils/pluginServer/index.ts`（控制面：连接、事件流、消息）
 *   - `toonflow/apps/server/src/utils/pluginServer/gateway.ts`（`Bun.serve` 网关）
 *   - `toonflow/apps/server/src/routes/pluginServer/*`（`/api/pluginServer/{connect,events,message}`）
 *   - `toonflow/apps/server/src/utils/license/*`（U4 授权策略与进程内边界）
 *
 * 隔离约定：
 *   - 系统临时目录数据目录 + 回环 `127.0.0.1:0` 上的真实 Local Server（真实 `createApp`）；
 *   - 授权来源是进程内桩（`serverLicenseTestKit.ts`，不联网、不调用真实授权服务）；
 *   - 网关的 `Bun.serve` 在验证进程内被内存桩替换（只记录参数并暴露真实 `fetch`/`websocket` 处理器），
 *     因此**不会**真的在 `0.0.0.0` 上开放端口；对网关的每个请求都用真实 `Request` 对象直接交给
 *     产品网关的 `fetch` 处理器，判定逻辑与真实监听完全一致。
 *   - 合成插件服务（`SyntheticPluginClient`）按真实协议经 SSE 收 `request`、经
 *     `POST /api/pluginServer/message` 回 `response`，模拟渲染进程里的插件处理器。
 */

const root = await mkdtemp(join(tmpdir(), "evideo-verify-u4-plugin-"));
const webRoot = join(root, "web");
const dataDirectory = join(root, "data");
const workspaces = join(dataDirectory, "workspaces");
await mkdir(webRoot, { recursive: true });
await mkdir(dataDirectory, { recursive: true });
await mkdir(workspaces, { recursive: true });

const { createApp } = await import("../toonflow/apps/server/src/app.ts");
const { createProductIdentity } = await import("../toonflow/packages/assets/productProfile.ts");
const policy = await import("../toonflow/apps/server/src/utils/license/index.ts");

const stub = createStubLicenseAuthority({ allowed: false, state: "UNAUTHENTICATED", reason: "NOT_AUTHENTICATED" });
const app = await createApp({
  webRoot,
  dataDirectory,
  productIdentity: createProductIdentity("v1", "1.0.0"),
  licenseAuthority: stub.authority,
});
const server = app.listen(0, "127.0.0.1") as any;
await once(server, "listening");
const base = `http://127.0.0.1:${server.address().port}`;

// 进程内网关捕获：替换 Bun.serve，避免在 0.0.0.0 上真的开放端口（只使用回环服务）。
const originalServe = Bun.serve;
let serveCalls = 0;
let gateway: { options: any; server: any; fetch: (request: Request, server: unknown) => Promise<Response | undefined> } | undefined;
(Bun as any).serve = (options: any) => {
  serveCalls += 1;
  const fake = { port: 61000 + serveCalls, stopCalls: 0, stop: async () => { fake.stopCalls += 1; }, upgrade: () => true };
  gateway = { options, server: fake, fetch: options.fetch };
  return fake;
};

// 内部执行边界（与真实业务模块同一份代码；用于验证“插件处理器若在进程内直接调业务模块”也不放行）。
const { generateMedia } = await import("../toonflow/apps/server/src/utils/media/generation.ts");
const { executeWorkspaceFfmpeg } = await import("../toonflow/apps/server/src/utils/ffmpeg/index.ts");
const mediaTasks = await import("../toonflow/apps/server/src/utils/media/tasks.ts");
const creative = await import("../toonflow/apps/server/src/utils/creativeRuns.ts");
const renderJobs = await import("../toonflow/apps/server/src/utils/editing/renderJobs.ts");
const agentRuntime = await import("../toonflow/apps/server/src/agent/runtime/index.ts");
const agentTools = await import("../toonflow/apps/server/src/agent/tools/index.ts");

const observations: Record<string, unknown> = {};

afterAll(async () => {
  (Bun as any).serve = originalServe;
  cleanupServerLicenseEnforcement();
  server.closeAllConnections?.();
  await new Promise<void>(resolvePromise => server.close(() => resolvePromise()));
  await rm(root, { recursive: true, force: true });
  const reportPath = process.env.EV_PLUGIN_GATEWAY_REPORT;
  if (reportPath) await writeFile(reportPath, `${JSON.stringify(observations, null, 2)}\n`, "utf8");
});

let sequence = 0;
async function newWorkspace(label: string) {
  const directory = join(workspaces, `${label}-${++sequence}`);
  await mkdir(directory, { recursive: true });
  return directory;
}

async function call(method: string, path: string, options: { body?: unknown; raw?: Uint8Array; headers?: Record<string, string> } = {}) {
  const headers: Record<string, string> = { "x-toonflow-workspace": "1", origin: base, ...(options.headers ?? {}) };
  let body: BodyInit | undefined;
  if (options.raw !== undefined) {
    headers["content-type"] = headers["content-type"] ?? "application/octet-stream";
    body = options.raw;
  } else if (options.body !== undefined) {
    headers["content-type"] = headers["content-type"] ?? "application/json";
    body = JSON.stringify(options.body);
  }
  const response = await fetch(`${base}${path}`, { method, headers, body });
  const text = await response.text();
  let parsed: any = null;
  try { parsed = JSON.parse(text); } catch { /* 非 JSON 响应保持 null */ }
  return { status: response.status, body: parsed, text };
}

type PluginHandlerResult = { status: number; headers: [string, string][]; body: string };
type PluginHandler = (message: any) => Promise<PluginHandlerResult>;

/** 模拟渲染进程里的插件服务客户端：读 SSE、处理 `request`、回 `response`。 */
class SyntheticPluginClient {
  readonly messages: any[] = [];
  #waiters: Array<{ predicate: (message: any) => boolean; resolve: (message: any) => void }> = [];
  #controller = new AbortController();
  #handler: PluginHandler;

  constructor(readonly connectionId: string, readonly token: string, handler: PluginHandler) {
    this.#handler = handler;
  }

  async open() {
    const response = await fetch(`${base}/api/pluginServer/events?connectionId=${this.connectionId}`, {
      headers: { origin: base, "x-toonflow-workspace": "1", authorization: `Bearer ${this.token}` },
      signal: this.#controller.signal,
    });
    assert.equal(response.status, 200, `插件服务事件流应可建立，实际 ${response.status}`);
    const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
    void (async () => {
      let pending = "";
      try {
        while (true) {
          const chunk = await reader.read();
          if (chunk.done) break;
          pending += chunk.value;
          let index: number;
          while ((index = pending.indexOf("\n\n")) >= 0) {
            const block = pending.slice(0, index);
            pending = pending.slice(index + 2);
            for (const line of block.split("\n")) {
              if (!line.startsWith("data:")) continue;
              const message = JSON.parse(line.slice(5).trimStart());
              this.messages.push(message);
              for (const waiter of [...this.#waiters]) {
                if (!waiter.predicate(message)) continue;
                this.#waiters = this.#waiters.filter(item => item !== waiter);
                waiter.resolve(message);
              }
              if (message.type === "request") void this.#respond(message);
            }
          }
        }
      } catch { /* 流被关闭（测试收尾） */ }
    })();
  }

  async waitFor(predicate: (message: any) => boolean, label: string, timeoutMs = 5000) {
    const existing = this.messages.find(predicate);
    if (existing) return existing;
    return await new Promise<any>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`等待插件服务消息超时：${label}`)), timeoutMs);
      this.#waiters.push({ predicate, resolve: message => { clearTimeout(timer); resolve(message); } });
    });
  }

  async send(message: unknown) {
    return await call("POST", "/api/pluginServer/message", { body: { connectionId: this.connectionId, message }, headers: { authorization: `Bearer ${this.token}` } });
  }

  async #respond(message: any) {
    const result = await this.#handler(message);
    await call("POST", "/api/pluginServer/message", {
      body: { connectionId: this.connectionId, message: { type: "response", serviceId: message.serviceId, requestId: message.requestId, status: result.status, headers: result.headers, body: result.body } },
      headers: { authorization: `Bearer ${this.token}` },
    }).catch(() => undefined);
  }

  close() { this.#controller.abort(); }
}

type ServiceRoutes = Array<{ method: string; path: string }>;
type OpenService = { plugin: SyntheticPluginClient; serviceId: string; token: string; url: string; close(): void };

async function openPluginService(routes: ServiceRoutes, handler: PluginHandler): Promise<OpenService> {
  const connected = await call("POST", "/api/pluginServer/connect", { body: {} });
  assert.equal(connected.status, 200, `已授权时 /api/pluginServer/connect 应成功：${connected.text.slice(0, 200)}`);
  const { connectionId, token } = connected.body.data as { connectionId: string; token: string };
  const plugin = new SyntheticPluginClient(connectionId, token, handler);
  await plugin.open();
  await plugin.waitFor(message => message.type === "ready", "ready");
  const requestId = randomUUID();
  const registeredRequest = await plugin.send({ type: "register", requestId, routes });
  assert.equal(registeredRequest.status, 200, `已授权时注册插件服务应被接受：${registeredRequest.text.slice(0, 200)}`);
  const registered = await plugin.waitFor(message => (message.type === "registered" || message.type === "registerFailed") && message.requestId === requestId, "registered");
  assert.equal(registered.type, "registered", `插件服务应注册成功：${JSON.stringify(registered).slice(0, 200)}`);
  const parsed = new URL(registered.url as string);
  const segments = parsed.pathname.split("/");
  assert.equal(segments[1], "pluginServices");
  const serviceId = segments[2]!;
  const serviceToken = segments[3]!;
  assert.equal(serviceId, registered.serviceId);
  assert.equal(serviceToken.length, 43);
  return { plugin, serviceId, token: serviceToken, url: registered.url as string, close: () => plugin.close() };
}

/** 直接调用产品网关的 fetch 处理器（与真实监听同一份代码；未开放任何端口）。`pathname` 是完整请求路径。 */
async function gatewayRequest(pathname: string, init: { method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal } = {}) {
  assert.ok(gateway, "pluginServer 网关尚未打开");
  const request = new Request(`http://127.0.0.1${pathname}`, { method: init.method ?? "GET", headers: init.headers, body: init.body, signal: init.signal });
  const response = await gateway.fetch(request, gateway.server);
  assert.ok(response, "网关处理器应返回响应");
  return response as Response;
}

const servicePath = (service: { serviceId: string; token: string }, route: string) => `/pluginServices/${service.serviceId}/${service.token}${route}`;

async function waitUntil(predicate: () => boolean, label: string, timeoutMs = 10000) {
  const startedAt = Date.now();
  while (!predicate()) {
    if (Date.now() - startedAt > timeoutMs) throw new Error(`等待超时：${label}`);
    await new Promise(resolvePromise => setTimeout(resolvePromise, 20));
  }
}

const jsonBody = (payload: unknown, status = 200) => ({
  status,
  headers: [["content-type", "application/json"]] as [string, string][],
  body: Buffer.from(JSON.stringify(payload)).toString("base64"),
});

const isRestrictedError = (error: unknown) => !!error && typeof error === "object"
  && (error as { errorCode?: string }).errorCode === "LICENSE_RESTRICTED"
  && (error as { status?: number }).status === 403;

// ---------------------------------------------------------------------------------------------
// 1. 未授权：pluginServer 控制面入口全部被 U4 拒绝，且不产生任何连接、服务或网关端口
// ---------------------------------------------------------------------------------------------

test("未授权时 pluginServer 控制面入口被 Local Server 授权边界拒绝，不建立连接、不注册服务、不打开网关", async () => {
  stub.set({ allowed: false, state: "UNAUTHENTICATED", reason: "NOT_AUTHENTICATED" });
  const connectionId = randomUUID();
  const attempts: Array<[string, string, unknown?]> = [
    ["POST", "/api/pluginServer/connect", {}],
    ["GET", `/api/pluginServer/events?connectionId=${connectionId}`],
    ["POST", "/api/pluginServer/message", { connectionId, message: { type: "register", requestId: randomUUID(), routes: [{ method: "GET", path: "/hello" }] } }],
  ];
  for (const [method, path, body] of attempts) {
    // 携带“看起来正确”的 bearer 也不能绕过：授权边界挂在路由最前，且不读取任何 HTTP 输入。
    const result = await call(method, path, { body, headers: { authorization: `Bearer ${"A".repeat(43)}` } });
    assert.equal(result.status, 403, `${method} ${path} 应被拒绝，实际 ${result.status}: ${result.text.slice(0, 200)}`);
    assert.equal(result.body.code, 403);
    assert.equal(result.body.errorCode, "LICENSE_RESTRICTED");
    assert.equal(result.body.state, "UNAUTHENTICATED");
    assert.equal(result.body.reason, "NOT_AUTHENTICATED");
  }
  assert.equal(serveCalls, 0, "未授权时不得打开 pluginServer 网关（Bun.serve 未被调用）");
  assert.equal(gateway, undefined, "未授权时不存在可访问的插件服务网关");
  observations.unauthorizedControlPlane = { attempts: attempts.map(([method, path]) => `${method} ${path}`), status: 403, gatewayOpened: false };
});

// ---------------------------------------------------------------------------------------------
// 2. 网关自身不检查授权：它只把请求转发给「已注册插件服务」的渲染进程处理器，
//    未授权调用者没有服务凭据 → 全部 404；有凭据也触达不到任何业务模块。
// ---------------------------------------------------------------------------------------------

test("pluginServer 网关只暴露已注册插件服务的已注册路由：无凭据/错凭据/未注册路径一律 404，且不触达业务模块", async () => {
  stub.set({ allowed: true, state: "AUTHORIZED", reason: "NONE" });
  let handlerCalls = 0;
  const service = await openPluginService(
    [{ method: "GET", path: "/hello" }],
    async message => {
      handlerCalls += 1;
      return jsonBody({ handled: message.path, method: message.method });
    },
  );
  observations.gatewayServeOptions = {
    hostname: gateway!.options.hostname,
    port: gateway!.options.port,
    maxRequestBodySize: gateway!.options.maxRequestBodySize,
    idleTimeout: gateway!.options.idleTimeout,
    // 服务地址由产品代码生成：<origin>/pluginServices/<uuid>/<43 位服务凭据>/（主机与服务凭据均已脱敏）
    serviceUrlShape: `${new URL(service.url).protocol}//<gateway-host>${new URL(service.url).pathname.replace(service.serviceId, "<serviceId>").replace(service.token, "<redacted-43>")}`,
    serviceUrlHostSource: "networkInterfaces() 非回环 IPv4（产品既有实现）",
  };

  const unknownId = randomUUID();
  const wrongToken = "B".repeat(43);
  const probes: Array<[string, string, string]> = [
    ["网关根路径", "/", "GET"],
    ["控制面路径（不在网关命名空间）", "/api/project/initialize", "POST"],
    ["伪造服务 ID", `/pluginServices/${unknownId}/${service.token}/hello`, "GET"],
    ["错误服务凭据", `/pluginServices/${service.serviceId}/${wrongToken}/hello`, "GET"],
    ["已注册服务但未注册路由", `/pluginServices/${service.serviceId}/${service.token}/not-registered`, "GET"],
    ["已注册服务但方法不匹配", `/pluginServices/${service.serviceId}/${service.token}/hello`, "POST"],
  ];
  for (const [label, path, method] of probes) {
    const response = await gatewayRequest(path, { method });
    assert.equal(response.status, 404, `${label} 应返回 404，实际 ${response.status}`);
  }
  assert.equal(handlerCalls, 0, "上述探测都不得到达插件处理器");

  // 只有持有完整服务凭据（256 位随机）的调用者才会被转发到插件处理器；处理器本身没有业务权限。
  const forwarded = await gatewayRequest(servicePath(service, "/hello"));
  assert.equal(forwarded.status, 200);
  assert.deepEqual(await forwarded.json(), { handled: "/hello", method: "GET" });
  assert.equal(handlerCalls, 1, "网关只转发到已注册插件服务，不直接调用任何 Local Server 业务模块");
  assert.equal(gateway!.options.hostname, "0.0.0.0", "既有事实：网关监听所有网卡（上游实现，本轮未改动）");

  // 授权失效后，同一组无凭据探测仍然只能得到 404（网关本身不提供任何受保护能力）。
  stub.set({ allowed: false, state: "RESTRICTED", reason: "USER_DISABLED" });
  for (const [label, path, method] of probes) {
    const response = await gatewayRequest(path, { method });
    assert.equal(response.status, 404, `受限状态下${label} 仍应返回 404，实际 ${response.status}`);
  }
  observations.gatewayProbes = {
    probes: probes.map(([label, path, method]) => `${method} ${path.replace(service.token, "<redacted-43>").replace(service.serviceId, "<serviceId>")} → 404（${label}）`),
    forwardedWithValidServiceCredential: 200,
    gatewayBindsAllInterfaces: gateway!.options.hostname,
    note: "网关不检查授权，但只能转发到已注册插件服务的渲染进程处理器；未授权调用者没有服务凭据，探测一律 404。",
  };
  service.close();
});

// ---------------------------------------------------------------------------------------------
// ---------------------------------------------------------------------------------------------
// 3. 未授权经 pluginServer 触发受保护操作：项目写入 / 媒体任务 / Agent 工具 / 渲染 / Creative Plan
// ---------------------------------------------------------------------------------------------

test("未授权经 pluginServer 触发项目修改、媒体任务、Agent 工具、渲染与 Creative Plan：全部被 U4 边界拒绝且无副作用", async () => {
  stub.set({ allowed: true, state: "AUTHORIZED", reason: "NONE" });
  const workspace = await newWorkspace("plugin-protected");
  const canvas = '{"toonflowCanvas":true,"nodes":[],"edges":[],"viewport":{"x":0,"y":0,"zoom":1}}\n';
  await writeFile(join(workspace, "画布1.json"), canvas);
  const canvasBefore = await readFile(join(workspace, "画布1.json"), "utf8");

  // 合成媒体任务记录：用于验证“未授权触发任务恢复”不会写回状态或结果。
  const taskId = randomUUID();
  const taskDirectory = join(dataDirectory, "mediaTasks", `workspace${createHash("sha256").update(workspace.toLowerCase()).digest("hex")}`);
  await mkdir(taskDirectory, { recursive: true });
  const taskFile = join(taskDirectory, `task${taskId.replaceAll("-", "").toLowerCase()}.json`);
  await writeFile(taskFile, JSON.stringify({
    version: 1, taskId, cwd: workspace, state: "running", mediaType: "image",
    request: { providerId: "syntheticProvider", modelId: "synthetic-model", prompt: "合成提示词" },
    createdAt: Date.now(), updatedAt: Date.now(),
    checkpoint: { providerData: { providerTaskId: "synthetic-remote-task" } },
  }));
  const taskBefore = await readFile(taskFile, "utf8");

  const httpAttempts: Array<{ entry: string; method: string; path: string; body?: unknown; raw?: string }> = [
    { entry: "项目初始化", method: "POST", path: "/api/project/initialize", body: { directory: workspace } },
    { entry: "项目保存", method: "PUT", path: `/api/project/save?directory=${encodeURIComponent(workspace)}`, body: { directory: workspace } },
    { entry: "工作区文件写入", method: "PUT", path: `/api/workspaces/files/write?directory=${encodeURIComponent(workspace)}&path=${encodeURIComponent("画布1.json")}`, raw: "should-not-be-written" },
    { entry: "AI 媒体生成", method: "POST", path: "/api/ai/media/generate", body: { directory: workspace } },
    { entry: "媒体任务恢复", method: "POST", path: "/api/ai/media/tasks/status", body: { directory: workspace, taskIds: [taskId], resume: true } },
    { entry: "Agent 对话", method: "POST", path: "/api/agent", body: { directory: workspace } },
    { entry: "Agent 创建", method: "POST", path: "/api/agent/create", body: { directory: workspace } },
    { entry: "渲染启动", method: "POST", path: "/api/editing/render/start", body: { directory: workspace } },
    { entry: "Creative Plan 保存", method: "PUT", path: "/api/creative/plans/save", body: { directory: workspace } },
  ];

  const internalAttempts: Array<{ entry: string; run: () => Promise<unknown> }> = [
    { entry: "媒体生成 generateMedia", run: () => generateMedia(workspace, "image", { prompt: "合成提示词", providerId: "synthetic-provider", modelId: "synthetic-model", aspectRatio: "16:9" } as any) },
    { entry: "FFmpeg 执行", run: () => executeWorkspaceFfmpeg(workspace, { directory: workspace, requestId: randomUUID(), options: [], calls: [] } as any, () => {}) },
    { entry: "媒体任务恢复 mediaTasks.status", run: () => mediaTasks.status(workspace, [taskId], true, null) },
    { entry: "Agent 运行 agent.run", run: () => agentRuntime.run({ prompt: "合成指令", cwd: workspace, providerId: "p", modelId: "m" } as any, () => {}) },
    { entry: "渲染收尾 finalizeRenderJob", run: () => renderJobs.finalizeRenderJob(workspace, randomUUID()) },
    { entry: "Creative Plan 步骤执行", run: () => creative.executePlanStepV2(workspace, randomUUID(), "step-1", randomUUID()) },
  ];

  let agentToolSideEffects = 0;
  const governed = agentTools.governAgentTools(workspace, "session.jsonl", [{
    name: "syntheticWrite", description: "synthetic", parameters: { type: "object", properties: {} },
    async execute() { agentToolSideEffects += 1; return { ok: true }; },
  }] as any, false);

  const httpResults: Array<{ entry: string; method: string; path: string; status: number; errorCode?: string; state?: string; reason?: string }> = [];
  const internalResults: Array<{ entry: string; restricted: boolean; status: number | null; errorCode: string | null }> = [];
  let httpDone = false;
  let internalDone = false;

  const service = await openPluginService(
    [{ method: "POST", path: "/attempt-http" }, { method: "GET", path: "/attempt-internal" }],
    async message => {
      if (message.path === "/attempt-http") {
        for (const attempt of httpAttempts) {
          const result = await call(attempt.method, attempt.path, attempt.raw !== undefined
            ? { raw: new TextEncoder().encode(attempt.raw), headers: { "x-toonflow-workspace": "1" } }
            : { body: attempt.body, headers: { "x-toonflow-workspace": "1" } });
          httpResults.push({ entry: attempt.entry, method: attempt.method, path: attempt.path.split("?")[0]!, status: result.status, errorCode: result.body?.errorCode, state: result.body?.state, reason: result.body?.reason });
        }
        httpDone = true;
        return jsonBody({ results: httpResults });
      }
      for (const attempt of internalAttempts) {
        let caught: unknown;
        try { await attempt.run(); } catch (error) { caught = error; }
        internalResults.push({ entry: attempt.entry, restricted: isRestrictedError(caught), status: (caught as { status?: number })?.status ?? null, errorCode: (caught as { errorCode?: string })?.errorCode ?? null });
      }
      let toolCaught: unknown;
      try { await governed[0]!.execute("call-1", {}, undefined, undefined, undefined as any); } catch (error) { toolCaught = error; }
      internalResults.push({ entry: "Agent 工具执行 governAgentTools", restricted: isRestrictedError(toolCaught), status: (toolCaught as { status?: number })?.status ?? null, errorCode: (toolCaught as { errorCode?: string })?.errorCode ?? null });
      internalDone = true;
      return jsonBody({ results: internalResults, agentToolSideEffects });
    },
  );

  // 授权失效后再经 pluginServer 触发（网关不检查授权，请求仍会被转发给插件处理器）。
  stub.set({ allowed: false, state: "RESTRICTED", reason: "DEVICE_REVOKED" });
  const abortHttp = new AbortController();
  const pendingHttp = gatewayRequest(servicePath(service, "/attempt-http"), { method: "POST", signal: abortHttp.signal });
  await waitUntil(() => httpDone, "插件处理器完成受保护 HTTP 尝试");
  assert.equal(httpResults.length, httpAttempts.length);
  for (const result of httpResults) {
    assert.equal(result.status, 403, `${result.entry} 应被拒绝，实际 ${result.status}`);
    assert.equal(result.errorCode, "LICENSE_RESTRICTED", `${result.entry} 拒绝响应缺少 LICENSE_RESTRICTED`);
    assert.equal(result.state, "RESTRICTED");
    assert.equal(result.reason, "DEVICE_REVOKED");
  }

  const abortInternal = new AbortController();
  const pendingInternal = gatewayRequest(servicePath(service, "/attempt-internal"), { signal: abortInternal.signal });
  await waitUntil(() => internalDone, "插件处理器完成内部执行边界尝试");
  for (const result of internalResults) {
    assert.equal(result.restricted, true, `${result.entry} 必须被内部执行边界以 403 LICENSE_RESTRICTED 拒绝`);
    assert.equal(result.errorCode, "LICENSE_RESTRICTED");
    assert.equal(result.status, 403);
  }
  assert.equal(agentToolSideEffects, 0, "被拒绝的 Agent 工具不得执行");

  // 无副作用核对：项目未创建、画布字节不变、媒体任务记录未被写回。
  await assert.rejects(() => stat(join(workspace, "project.json")));
  assert.equal(await readFile(join(workspace, "画布1.json"), "utf8"), canvasBefore);
  assert.equal(await readFile(taskFile, "utf8"), taskBefore);

  // 受限状态下插件处理器连 `response` 都无法回传（控制面入口同样受 U4 保护）→ 网关请求不会得到插件响应。
  abortHttp.abort();
  abortInternal.abort();
  assert.equal((await pendingHttp).status, 504, "受限状态下插件响应无法回传，网关请求以超时/取消结束");
  assert.equal((await pendingInternal).status, 504);

  // 授权失效后，连 pluginServer 控制面本身也不再接受这个（此前已建立的）连接凭据。
  const staleMessage = await service.plugin.send({ type: "unregister", serviceId: service.serviceId });
  assert.equal(staleMessage.status, 403, "授权失效后 pluginServer 控制面入口立即拒绝");
  assert.equal(staleMessage.body.errorCode, "LICENSE_RESTRICTED");
  const staleEvents = await call("GET", `/api/pluginServer/events?connectionId=${service.plugin.connectionId}`, { headers: { authorization: `Bearer ${service.plugin.token}` } });
  assert.equal(staleEvents.status, 403);

  observations.unauthorizedProtectedAttempts = {
    http: httpResults, internal: internalResults, agentToolSideEffects,
    projectCreated: false, canvasUnchanged: true, mediaTaskRecordUnchanged: true,
    gatewayRequestStatusAfterRevocation: 504,
  };
  service.close();
});

// ---------------------------------------------------------------------------------------------
// 4. 已授权：pluginServer 全链路可用；授权失效后同一链路立即被拒绝
// ---------------------------------------------------------------------------------------------

test("已授权时 pluginServer 全链路正常工作，授权失效后同一链路立即被拒绝且不再产生副作用", async () => {
  stub.set({ allowed: true, state: "AUTHORIZED", reason: "NONE" });
  const workspace = await newWorkspace("plugin-authorized");
  const canvasBefore = '{"toonflowCanvas":true,"nodes":[],"edges":[],"viewport":{"x":0,"y":0,"zoom":1}}\n';
  await writeFile(join(workspace, "画布1.json"), canvasBefore);
  const canvasAfter = '{"toonflowCanvas":true,"nodes":[],"edges":[],"viewport":{"x":7,"y":8,"zoom":1}}\n';

  let recorded: { initialized: number; written: number; initializedError: string | null; writtenError: string | null } | undefined;
  const service = await openPluginService([{ method: "POST", path: "/project-write" }], async () => {
    const initialized = await call("POST", "/api/project/initialize", { body: { directory: workspace }, headers: { "x-toonflow-workspace": "1" } });
    const written = await call("PUT", `/api/workspaces/files/write?directory=${encodeURIComponent(workspace)}&path=${encodeURIComponent("画布1.json")}`, { raw: new TextEncoder().encode(canvasAfter), headers: { "x-toonflow-workspace": "1" } });
    recorded = { initialized: initialized.status, written: written.status, initializedError: initialized.body?.errorCode ?? null, writtenError: written.body?.errorCode ?? null };
    return jsonBody(recorded);
  });

  stub.reset();
  const allowed = await gatewayRequest(servicePath(service, "/project-write"), { method: "POST" });
  assert.equal(allowed.status, 200);
  assert.deepEqual(await allowed.json(), { initialized: 200, written: 200, initializedError: null, writtenError: null });
  assert.equal((await stat(join(workspace, "project.json"))).isFile(), true, "已授权时项目应被真正创建");
  assert.equal(await readFile(join(workspace, "画布1.json"), "utf8"), canvasAfter);
  const confirmationsWhileAuthorized = stub.count();
  assert.ok(confirmationsWhileAuthorized >= 2, `每个受保护 HTTP 调用都应向可信授权来源在线确认（实际 ${confirmationsWhileAuthorized} 次）`);

  // 授权失效：同一条 pluginServer 调用链立即被拒绝，且不再写入。
  stub.set({ allowed: false, state: "RESTRICTED", reason: "ENTITLEMENT_EXPIRED" });
  recorded = undefined;
  const abort = new AbortController();
  const pending = gatewayRequest(servicePath(service, "/project-write"), { method: "POST", signal: abort.signal });
  await waitUntil(() => recorded !== undefined, "受限状态下插件处理器完成尝试");
  assert.equal(recorded!.initialized, 403);
  assert.equal(recorded!.written, 403);
  assert.equal(recorded!.initializedError, "LICENSE_RESTRICTED");
  assert.equal(recorded!.writtenError, "LICENSE_RESTRICTED");
  assert.equal(await readFile(join(workspace, "画布1.json"), "utf8"), canvasAfter, "受限后不得再写入");
  abort.abort();
  assert.equal((await pending).status, 504);

  observations.authorizedFlow = {
    allowed: { initialized: 200, written: 200 }, confirmationsWhileAuthorized,
    deniedAfterRevocation: recorded, gatewayRequestStatusAfterRevocation: 504,
  };
  service.close();
});

// ---------------------------------------------------------------------------------------------
// 5. 结构性回归守卫：pluginServer 侧没有任何业务模块或授权判断的直接调用路径
// ---------------------------------------------------------------------------------------------

test("pluginServer 侧不存在绕过统一授权策略的直接调用路径（策略分类 + 源码结构守卫）", async () => {
  for (const [method, path] of [["POST", "/api/pluginServer/connect"], ["GET", "/api/pluginServer/events"], ["POST", "/api/pluginServer/message"]] as const) {
    assert.equal(policy.serverLicenseOperationClass(method, path), "protected", `${method} ${path} 必须归类为受保护`);
  }
  for (const entry of policy.serverLicenseReadOnlyRoutes) {
    assert.ok(!entry.toLowerCase().includes("pluginserver"), `只读白名单不得包含 pluginServer 入口：${entry}`);
  }

  // U3 Desktop 网关把任何 GET 视为只读放行；`GET /api/pluginServer/events` 由 U4 独立判定为受保护，
  // 因此单靠 U3 会放行的入口仍被 Local Server 拒绝（见用例 1 的 403 实测）。
  const u3Policy = await import("../toonflow/apps/desktop/src/license/licenseOperationPolicy.ts");
  assert.equal(u3Policy.licenseOperationClass("GET", "/api/pluginServer/events"), "read");
  assert.equal(u3Policy.licenseOperationClass("POST", "/api/pluginServer/connect"), "protected");
  assert.equal(policy.serverLicenseOperationClass("GET", "/api/pluginServer/events"), "protected");

  const gatewaySource = await readFile(join(import.meta.dir, "../toonflow/apps/server/src/utils/pluginServer/gateway.ts"), "utf8");
  const indexSource = await readFile(join(import.meta.dir, "../toonflow/apps/server/src/utils/pluginServer/index.ts"), "utf8");

  // 网关只依赖协议与系统模块，不 import 任何业务模块或授权模块（因此它没有可绕过的授权判断）。
  const gatewayImports = [...new Set([...gatewaySource.matchAll(/from\s+"([^"]+)"/g)].map(match => match[1]!))].sort();
  assert.deepEqual(gatewayImports, ["@toonflow/plugin-server/protocol", "./types", "node:crypto", "node:os"].sort());
  assert.ok(!gatewaySource.includes("requireServerProtectedOperation"));
  assert.ok(!gatewaySource.includes("confirmServerProtectedOperation"));

  // 控制面模块只做协议/来源/会话校验，不引用任何业务执行模块。
  const forbidden = ["utils/media/", "utils/ffmpeg", "utils/editing", "utils/creativeRuns", "utils/project", "utils/singleAgent", "agent/runtime", "agent/tools", "agent/a2a", "utils/mcp/tools", "lib/desktop"];
  for (const module of forbidden) {
    assert.ok(!gatewaySource.includes(module), `gateway.ts 不得引用业务模块 ${module}`);
    assert.ok(!indexSource.includes(module), `pluginServer/index.ts 不得引用业务模块 ${module}`);
  }

  observations.sourceGuards = {
    gatewayImports,
    policyClassification: { "POST /api/pluginServer/connect": "protected", "GET /api/pluginServer/events": "protected", "POST /api/pluginServer/message": "protected" },
    u3GatewayClassification: { "GET /api/pluginServer/events": u3Policy.licenseOperationClass("GET", "/api/pluginServer/events"), "POST /api/pluginServer/connect": u3Policy.licenseOperationClass("POST", "/api/pluginServer/connect") },
    whitelistHasPluginServer: false,
    gatewayImportsBusinessModules: false,
  };
});
