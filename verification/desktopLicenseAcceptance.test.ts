import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * EVIDEO-V2-U3 验收收口（2026-12-22）：断网与“无法确认授权状态”场景 A–F。
 *
 * 只使用系统临时目录、合成租户/账号、本机回环 HTTP（隔离 U2 授权服务实例）与当前 Windows 用户的真实 DPAPI；
 * 不访问公网，不读取正式授权数据库或真实账号，不调用真实模型。
 *
 * 场景：
 *   A. 登录并成功验证 → 断开网络 → 在 300 秒验证周期到达之前尝试受保护操作；
 *   B. 登录并成功验证 → 中央授权服务不可达（连接被拒 / 503）→ 在验证周期到达之前尝试受保护操作；
 *   C. 定期验证发生网络超时；
 *   D. Refresh Token 刷新失败（网络失败 / 服务端拒绝）；
 *   E. 网络恢复但尚未重新成功验证；
 *   F. 网络恢复并成功验证；
 *   G. 授权门对只读入口不触发在线确认，对受保护入口每次都向中央授权服务确认（并发去重）。
 *
 * 产品规则：必须联网验证；网络断开或无法确认授权状态时进入受限状态；不提供离线宽限期；
 * 受限状态允许只读浏览，不允许修改、生成、渲染和 Agent 执行。
 */

const root = await mkdtemp(join(tmpdir(), "evideo-verify-u3-acceptance-"));

const { createLicenseApp } = await import("../toonflow/apps/licenseServer/src/app.ts");
const { loadConfig } = await import("../toonflow/apps/licenseServer/src/config.ts");
const { openLicenseDatabase } = await import("../toonflow/apps/licenseServer/src/db/client.ts");
const { createLicenseApiClient } = await import("../toonflow/apps/desktop/src/license/licenseClient.ts");
const { createLicenseCredentialStore, createWindowsDpapiProtector } = await import("../toonflow/apps/desktop/src/license/licenseCredentialStore.ts");
const { createLicenseController } = await import("../toonflow/apps/desktop/src/license/licenseController.ts");
const { licenseGateMiddleware } = await import("../toonflow/apps/desktop/src/license/licenseGate.ts");
const { default: express } = await import("../toonflow/apps/server/node_modules/express/index.js");

type ApiClient = ReturnType<typeof createLicenseApiClient>;
type ApiResult<T> = { ok: true; value: T } | { ok: false; error: { kind: string; status?: number; errorCode?: string; retryAfterSeconds?: number } };
type Controller = ReturnType<typeof createLicenseController>;
type Store = ReturnType<typeof createLicenseCredentialStore>;

const defaultPassword = "Synthetic-Passw0rd!2026";
const dayMs = 24 * 60 * 60 * 1000;
const openedProtectors: Array<{ close(): void }> = [];

afterAll(async () => {
  for (const protector of openedProtectors) {
    try {
      protector.close();
    } catch {
      /* 进程退出前的关闭失败不影响结论。 */
    }
  }
  await rm(root, { recursive: true, force: true }).catch(() => undefined);
});

// ---------------------------------------------------------------------------
// U2 隔离服务（真实回环 HTTP + 临时 SQLite）
// ---------------------------------------------------------------------------

interface Service {
  base: string;
  adminToken: string;
  close(): Promise<void>;
}

let serviceCount = 0;

async function startService(): Promise<Service> {
  const dataDirectory = await mkdtemp(join(root, `service-${++serviceCount}-`));
  const adminToken = randomBytes(32).toString("hex");
  const config = loadConfig({ EV_LICENSE_ADMIN_TOKEN: adminToken }, dataDirectory);
  const database = openLicenseDatabase(config.dataDirectory);
  const app = createLicenseApp({ config, database });
  const server = app.listen(0, "127.0.0.1") as any;
  await new Promise<void>((resolvePromise, reject) => {
    server.once("listening", resolvePromise);
    server.once("error", reject);
  });
  const address = server.address() as { port: number };
  let closed = false;
  return {
    base: `http://127.0.0.1:${address.port}`,
    adminToken,
    close: async () => {
      if (closed) return;
      closed = true;
      server.closeAllConnections?.();
      await new Promise<void>(resolvePromise => {
        const timer = setTimeout(resolvePromise, 2_000);
        server.close(() => { clearTimeout(timer); resolvePromise(); });
      });
      database.client.close();
    },
  };
}

async function withService<T>(run: (service: Service) => Promise<T>): Promise<T> {
  const service = await startService();
  try {
    return await run(service);
  } finally {
    await service.close().catch(() => undefined);
  }
}

async function adminPost(service: Service, path: string, body: unknown) {
  const response = await fetch(`${service.base}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${service.adminToken}` },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() as any };
}

async function createTenant(service: Service, name = "合成租户") {
  const result = await adminPost(service, "/api/license/admin/tenants", { name });
  assert.equal(result.status, 200);
  return result.body.data.tenant.id as string;
}

async function createUser(service: Service, tenantId: string, userName: string, expiresAt = Date.now() + 30 * dayMs) {
  const result = await adminPost(service, "/api/license/admin/users", {
    tenantId,
    userName,
    password: defaultPassword,
    entitlementExpiresAt: expiresAt,
  });
  assert.equal(result.status, 200);
  return result.body.data.user.id as string;
}

// ---------------------------------------------------------------------------
// Desktop 授权客户端夹具
// ---------------------------------------------------------------------------

function newProtector() {
  const protector = createWindowsDpapiProtector();
  openedProtectors.push(protector);
  return protector;
}

async function newCredentialDirectory(label: string) {
  return mkdtemp(join(root, `credentials-${label}-`));
}

function createStore(directory: string): Store {
  return createLicenseCredentialStore({ directory, protector: newProtector() });
}

function createDesktopClient(options: {
  baseUrl: string | null;
  directory: string;
  verifyIntervalMs?: number;
  requestTimeoutMs?: number;
  fetchImpl?: typeof fetch;
  client?: ApiClient;
  store?: Store;
}) {
  const store = options.store ?? createStore(options.directory);
  const config = {
    baseUrl: options.baseUrl,
    source: options.baseUrl ? ("environment" as const) : ("unconfigured" as const),
    verifyIntervalMs: options.verifyIntervalMs ?? 300_000,
    refreshAheadMs: 60_000,
    requestTimeoutMs: options.requestTimeoutMs ?? 5_000,
  };
  const client = options.client ?? (options.baseUrl
    ? createLicenseApiClient({ baseUrl: options.baseUrl, fetchImpl: options.fetchImpl, timeoutMs: options.requestTimeoutMs ?? 5_000 })
    : undefined);
  const controller: Controller = createLicenseController({
    config,
    store,
    client,
    deviceName: "合成验收机",
    platform: "win32-x64",
  });
  return { controller, store, config };
}

async function waitFor(predicate: () => boolean, timeoutMs = 8_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await Bun.sleep(10);
  }
  throw new Error("等待授权状态超时");
}

function fakeAccessToken(index: number) {
  return `evat_${`syntheticaccess${index}`.padEnd(43, "a").slice(0, 43)}`;
}

function fakeRefreshToken(index: number) {
  return `evrt_${`syntheticrefresh${index}`.padEnd(43, "r").slice(0, 43)}`;
}

function statusPayload(userName: string) {
  return {
    authorized: true as const,
    user: { id: "user-1", userName, status: "active" },
    tenant: { id: "tenant-1", name: "合成租户" },
    entitlement: { expiresAt: Date.now() + 30 * dayMs },
    device: { id: "device-1", deviceKey: "device-key-0001", name: "合成验收机", platform: "win32-x64", slot: 1, activatedAt: Date.now() },
    session: { expiresAt: Date.now() + 90 * dayMs },
  };
}

function sessionBundle(index: number, userName = "synthetic-user") {
  return {
    accessToken: fakeAccessToken(index),
    accessTokenExpiresAt: Date.now() + 900_000,
    refreshToken: fakeRefreshToken(index),
    refreshTokenExpiresAt: Date.now() + 30 * dayMs,
    sessionExpiresAt: Date.now() + 90 * dayMs,
    status: statusPayload(userName),
  };
}

function httpError(status: number, errorCode: string): ApiResult<never> {
  return { ok: false, error: { kind: "http", status, errorCode } };
}

/** 可编排响应的桩客户端：用于验证授权门是否真的向中央服务确认（计数）与刷新失败分支。 */
function stubClient(handlers: Partial<Record<keyof ApiClient, (...args: any[]) => any>> = {}) {
  const calls: Array<{ method: string }> = [];
  const wrap = (method: keyof ApiClient, fallback: () => any) => async (...args: any[]) => {
    calls.push({ method });
    const handler = handlers[method];
    return handler ? handler(...args) : fallback();
  };
  const client: ApiClient = {
    login: wrap("login", () => ({ ok: false, error: { kind: "network" } })),
    verify: wrap("verify", () => ({ ok: false, error: { kind: "network" } })),
    refresh: wrap("refresh", () => ({ ok: false, error: { kind: "network" } })),
    logout: wrap("logout", () => ({ ok: true, value: { loggedOut: true } })),
    listDevices: wrap("listDevices", () => ({ ok: true, value: { devices: [], activeCount: 0, maxDevices: 2 } })),
    revokeDevice: wrap("revokeDevice", () => ({ ok: false, error: { kind: "http", status: 404, errorCode: "DEVICE_NOT_FOUND" } })),
  };
  const count = (method: string) => calls.filter(call => call.method === method).length;
  return { client, calls, count };
}

/** 可切换断网/挂起的 fetch：断网时抛 TypeError（与真实网络中断一致），挂起时等 AbortSignal 触发超时。 */
function switchableFetch() {
  const state = { mode: "online" as "online" | "offline" | "hang" };
  const impl = ((input: any, init?: any) => {
    if (state.mode === "offline") return Promise.reject(new TypeError("fetch failed"));
    if (state.mode === "hang") {
      return new Promise((_, reject) => {
        const signal: AbortSignal | undefined = init?.signal;
        const abort = () => reject(Object.assign(new Error("The operation was aborted"), { name: "AbortError" }));
        if (signal?.aborted) return abort();
        signal?.addEventListener("abort", abort, { once: true });
      });
    }
    return fetch(input, init);
  }) as unknown as typeof fetch;
  return { state, impl };
}

// ---------------------------------------------------------------------------
// 本机网关夹具（真实 Express + 真实 licenseGateMiddleware）
// ---------------------------------------------------------------------------

interface GatewayHarness {
  base: string;
  saveFile: string;
  sideEffects: { saves: number; generates: number; reads: number };
  close(): Promise<void>;
}

const jsonHeaders = { "content-type": "application/json" };

async function startGateway(gate: unknown, label: string): Promise<GatewayHarness> {
  const directory = await mkdtemp(join(root, `gateway-${label}-`));
  const saveFile = join(directory, "project.json");
  await writeFile(saveFile, JSON.stringify({ name: "授权有效时的修改", revision: 1 }));
  const sideEffects = { saves: 0, generates: 0, reads: 0 };
  const gateway = express();
  gateway.use(licenseGateMiddleware(gate as any));
  gateway.use(express.json());
  gateway.put("/api/project/save", async (request: any, response: any) => {
    sideEffects.saves += 1;
    await writeFile(saveFile, JSON.stringify(request.body ?? {}));
    response.json({ code: 200, data: { saved: true }, message: "成功" });
  });
  gateway.post("/api/ai/media/generate", (_request: any, response: any) => {
    sideEffects.generates += 1;
    response.json({ code: 200, data: {}, message: "成功" });
  });
  gateway.get("/api/project/get", (_request: any, response: any) => {
    sideEffects.reads += 1;
    response.json({ code: 200, data: { project: { name: "合成项目" } }, message: "成功" });
  });
  const server = gateway.listen(0, "127.0.0.1") as any;
  await new Promise<void>((resolvePromise, reject) => {
    server.once("listening", resolvePromise);
    server.once("error", reject);
  });
  return {
    base: `http://127.0.0.1:${server.address().port}`,
    saveFile,
    sideEffects,
    close: () => new Promise<void>(resolvePromise => {
      // Bun 1.3.13 下 node:http 的 server.close() 会等待 keep-alive 连接；先显式断开并加超时兜底。
      const timer = setTimeout(resolvePromise, 2_000);
      (server as any).closeAllConnections?.();
      server.close(() => { clearTimeout(timer); resolvePromise(); });
    }),
  };
}

async function attemptSave(gateway: GatewayHarness) {
  const response = await fetch(`${gateway.base}/api/project/save`, {
    method: "PUT",
    headers: jsonHeaders,
    body: JSON.stringify({ project: { name: "被拒绝的修改", revision: 2 } }),
  });
  return { status: response.status, body: await response.json() as any };
}

async function attemptGenerate(gateway: GatewayHarness) {
  const response = await fetch(`${gateway.base}/api/ai/media/generate`, { method: "POST", headers: jsonHeaders, body: "{}" });
  return { status: response.status, body: await response.json() as any };
}

async function attemptRead(gateway: GatewayHarness) {
  const response = await fetch(`${gateway.base}/api/project/get`);
  return { status: response.status, body: await response.json() as any };
}

function assertRestricted(response: { status: number; body: any }, expectedReason: string) {
  assert.equal(response.status, 403);
  assert.equal(response.body.errorCode, "LICENSE_RESTRICTED");
  assert.equal(response.body.state, "RESTRICTED");
  assert.equal(response.body.reason, expectedReason);
  assert.equal(response.body.message.includes("当前授权状态不允许此操作"), true);
}

// ---------------------------------------------------------------------------
// 场景 A：断网后、验证周期到达之前的受保护操作
// ---------------------------------------------------------------------------

test("验收 A：验证成功后断网，在 300 秒验证周期到达之前受保护操作必须被拒绝（无离线宽限期）", async () => {
  await withService(async service => {
    const tenantId = await createTenant(service);
    await createUser(service, tenantId, "offline-window-user");
    const directory = await newCredentialDirectory("offline-window");
    const network = switchableFetch();
    const { controller } = createDesktopClient({ baseUrl: service.base, directory, fetchImpl: network.impl, verifyIntervalMs: 300_000 });
    controller.start();
    await waitFor(() => controller.snapshot().state === "UNAUTHENTICATED");
    const loggedIn = await controller.login("offline-window-user", defaultPassword);
    assert.equal(loggedIn.state, "AUTHORIZED");
    assert.ok(typeof loggedIn.verifiedAt === "number");

    const gateway = await startGateway(controller, "offline-window");
    try {
      // 基线对照：授权有效时受保护操作正常执行。
      const allowed = await attemptSave(gateway);
      assert.equal(allowed.status, 200);
      assert.equal(gateway.sideEffects.saves, 1);

      // 断开网络：客户端尚未发起任何新的验证请求。
      network.state.mode = "offline";
      const snapshot = controller.snapshot();
      assert.equal(snapshot.state, "AUTHORIZED");
      const sinceVerifiedMs = Date.now() - (snapshot.verifiedAt ?? 0);
      assert.ok(sinceVerifiedMs >= 0 && sinceVerifiedMs < 300_000, "仍处于 300 秒验证周期之内");
      const savedBeforeDenied = await readFile(gateway.saveFile, "utf8");
      const verifiedBeforeDenied = snapshot.verifiedAt;

      // 受保护操作：网络已断开、无法确认授权状态 → 必须拒绝，且下游不得执行。
      const denied = await attemptSave(gateway);
      assertRestricted(denied, "NETWORK_UNAVAILABLE");
      assert.equal(gateway.sideEffects.saves, 1);
      assert.equal(await readFile(gateway.saveFile, "utf8"), savedBeforeDenied);

      // 生成入口同样被拒绝。
      const deniedGenerate = await attemptGenerate(gateway);
      assert.equal(deniedGenerate.status, 403);
      assert.equal(deniedGenerate.body.errorCode, "LICENSE_RESTRICTED");
      assert.equal(gateway.sideEffects.generates, 0);

      // 受限状态：只读浏览仍然可用。
      const read = await attemptRead(gateway);
      assert.equal(read.status, 200);
      assert.equal(gateway.sideEffects.reads, 1);
      assert.equal(controller.snapshot().state, "RESTRICTED");
      assert.equal(controller.snapshot().reason, "NETWORK_UNAVAILABLE");
      assert.equal(controller.snapshot().verifiedAt, verifiedBeforeDenied, "拒绝路径不得刷新 verifiedAt");
    } finally {
      await gateway.close();
      controller.stop();
    }
  });
});

// ---------------------------------------------------------------------------
// 场景 B：中央授权服务不可达
// ---------------------------------------------------------------------------

test("验收 B：中央授权服务不可达（连接被拒）时，在验证周期到达之前受保护操作必须被拒绝", async () => {
  const service = await startService();
  const tenantId = await createTenant(service);
  await createUser(service, tenantId, "unreachable-user");
  const directory = await newCredentialDirectory("service-unreachable");
  const { controller } = createDesktopClient({ baseUrl: service.base, directory, verifyIntervalMs: 300_000 });
  controller.start();
  const gateway = await startGateway(controller, "service-unreachable");
  try {
    await waitFor(() => controller.snapshot().state === "UNAUTHENTICATED");
    assert.equal((await controller.login("unreachable-user", defaultPassword)).state, "AUTHORIZED");
    assert.equal((await attemptSave(gateway)).status, 200);

    // 中央授权服务停止监听：TCP 连接被拒，授权状态无法确认。
    await service.close();
    assert.equal(controller.snapshot().state, "AUTHORIZED");
    const denied = await attemptSave(gateway);
    assertRestricted(denied, "NETWORK_UNAVAILABLE");
    assert.equal(gateway.sideEffects.saves, 1);

    const deniedGenerate = await attemptGenerate(gateway);
    assert.equal(deniedGenerate.status, 403);
    assert.equal(gateway.sideEffects.generates, 0);
    assert.equal((await attemptRead(gateway)).status, 200);
  } finally {
    await gateway.close();
    controller.stop();
    await service.close().catch(() => undefined);
  }
});

test("验收 B2：中央授权服务返回 5xx（暂时不可用）时，在验证周期到达之前受保护操作必须被拒绝", async () => {
  const directory = await newCredentialDirectory("service-5xx");
  let unavailable = false;
  const server = createServer((request, response) => {
    request.resume();
    request.on("end", () => {
      if (!unavailable && request.method === "POST" && request.url === "/api/license/auth/login") {
        response.writeHead(200, { "content-type": "application/json" });
        response.end(JSON.stringify({ code: 200, data: sessionBundle(9), message: "成功" }));
        return;
      }
      if (!unavailable && request.method === "GET" && request.url === "/api/license/auth/verify") {
        response.writeHead(200, { "content-type": "application/json" });
        response.end(JSON.stringify({
          code: 200,
          data: { status: statusPayload("synthetic-user"), accessTokenExpiresAt: Date.now() + 900_000 },
          message: "成功",
        }));
        return;
      }
      response.writeHead(503, { "content-type": "application/json" });
      response.end(JSON.stringify({ code: 503, errorCode: "INTERNAL_ERROR", data: null, message: "服务暂时不可用" }));
    });
  });
  await new Promise<void>(resolvePromise => server.listen(0, "127.0.0.1", resolvePromise));
  const base = `http://127.0.0.1:${(server.address() as any).port}`;
  const { controller } = createDesktopClient({ baseUrl: base, directory, verifyIntervalMs: 300_000 });
  controller.start();
  const gateway = await startGateway(controller, "service-5xx");
  try {
    await waitFor(() => controller.snapshot().state === "UNAUTHENTICATED");
    assert.equal((await controller.login("synthetic-user", defaultPassword)).state, "AUTHORIZED");
    assert.equal((await attemptSave(gateway)).status, 200);

    unavailable = true;
    assert.equal(controller.snapshot().state, "AUTHORIZED");
    const denied = await attemptSave(gateway);
    assertRestricted(denied, "SERVICE_UNAVAILABLE");
    assert.equal(gateway.sideEffects.saves, 1);
    assert.equal((await attemptRead(gateway)).status, 200);
  } finally {
    await gateway.close();
    controller.stop();
    await new Promise<void>(resolvePromise => {
      const timer = setTimeout(resolvePromise, 2_000);
      (server as any).closeAllConnections?.();
      server.close(() => { clearTimeout(timer); resolvePromise(); });
    });
  }
});

// ---------------------------------------------------------------------------
// 场景 C：定期验证发生网络超时
// ---------------------------------------------------------------------------

test("验收 C：定期验证发生网络超时 → 受限，受保护操作被拒绝，只读浏览仍可用", async () => {
  await withService(async service => {
    const tenantId = await createTenant(service);
    await createUser(service, tenantId, "timeout-user");
    const directory = await newCredentialDirectory("verify-timeout");
    const network = switchableFetch();
    // 验证周期 2 秒（定时器 1 秒），请求超时 400 毫秒：由真实的定期验证触发超时。
    const client = createLicenseApiClient({ baseUrl: service.base, fetchImpl: network.impl, timeoutMs: 400 });
    const { controller } = createDesktopClient({ baseUrl: service.base, directory, client, verifyIntervalMs: 2_000 });
    controller.start();
    await waitFor(() => controller.snapshot().state === "UNAUTHENTICATED");
    assert.equal((await controller.login("timeout-user", defaultPassword)).state, "AUTHORIZED");
    const gateway = await startGateway(controller, "verify-timeout");
    try {
      network.state.mode = "hang";
      await waitFor(() => controller.snapshot().state === "RESTRICTED", 15_000);
      const snapshot = controller.snapshot();
      assert.equal(snapshot.reason, "NETWORK_UNAVAILABLE");
      const denied = await attemptSave(gateway);
      assertRestricted(denied, "NETWORK_UNAVAILABLE");
      assert.equal(gateway.sideEffects.saves, 0);
      assert.equal((await attemptRead(gateway)).status, 200);
    } finally {
      await gateway.close();
      controller.stop();
    }
  });
});

// ---------------------------------------------------------------------------
// 场景 D：Refresh Token 刷新失败
// ---------------------------------------------------------------------------

test("验收 D1：刷新时网络失败 → 受限并拒绝受保护操作，本地仍保留 Refresh Token 但不据此授权", async () => {
  const directory = await newCredentialDirectory("refresh-network-failure");
  const stub = stubClient({
    login: () => ({ ok: true, value: sessionBundle(1) }),
    verify: () => httpError(401, "ACCESS_TOKEN_EXPIRED"),
    refresh: () => ({ ok: false, error: { kind: "network" } }),
  });
  const { controller, store } = createDesktopClient({ baseUrl: "http://127.0.0.1:1", directory, client: stub.client, verifyIntervalMs: 300_000 });
  controller.start();
  const gateway = await startGateway(controller, "refresh-network-failure");
  try {
    await waitFor(() => controller.snapshot().state === "UNAUTHENTICATED");
    assert.equal((await controller.login("synthetic-user", defaultPassword)).state, "AUTHORIZED");
    const denied = await attemptSave(gateway);
    assertRestricted(denied, "NETWORK_UNAVAILABLE");
    assert.equal(gateway.sideEffects.saves, 0);
    assert.equal(stub.count("refresh"), 1);
    const stored = await store.load();
    assert.equal(stored.ok && stored.refresh !== null, true);
    assert.equal((await attemptRead(gateway)).status, 200);
  } finally {
    await gateway.close();
    controller.stop();
  }
});

test("验收 D2：刷新被服务端拒绝（会话已撤销）→ 清理本机凭据回到未登录并拒绝受保护操作", async () => {
  await withService(async service => {
    const tenantId = await createTenant(service);
    await createUser(service, tenantId, "refresh-rejected-user");
    const directory = await newCredentialDirectory("refresh-rejected");
    const store = createStore(directory);
    const { controller } = createDesktopClient({ baseUrl: service.base, directory, store, verifyIntervalMs: 300_000 });
    controller.start();
    await waitFor(() => controller.snapshot().state === "UNAUTHENTICATED");
    assert.equal((await controller.login("refresh-rejected-user", defaultPassword)).state, "AUTHORIZED");
    const gateway = await startGateway(controller, "refresh-rejected");
    try {
      // 服务端撤销该会话（模拟 Refresh Token 被拒绝）。
      const loaded = await store.load();
      assert.equal(loaded.ok && loaded.refresh !== null, true);
      const refreshToken = loaded.ok && loaded.refresh ? loaded.refresh.token : "";
      const revoked = await fetch(`${service.base}/api/license/auth/logout`, {
        method: "POST",
        headers: jsonHeaders,
        body: JSON.stringify({ refreshToken }),
      });
      assert.equal(revoked.status, 200);

      const denied = await attemptSave(gateway);
      assert.equal(denied.status, 403);
      assert.equal(denied.body.errorCode, "LICENSE_RESTRICTED");
      assert.equal(denied.body.state, "UNAUTHENTICATED");
      assert.equal(denied.body.reason, "NOT_AUTHENTICATED");
      assert.equal(gateway.sideEffects.saves, 0);
      const snapshot = controller.snapshot();
      assert.equal(snapshot.state, "UNAUTHENTICATED");
      assert.equal(snapshot.reason, "SESSION_INVALID");
      const after = await store.load();
      assert.equal(after.ok && after.refresh, null);
      assert.equal((await attemptRead(gateway)).status, 200);
    } finally {
      await gateway.close();
      controller.stop();
    }
  });
});

// ---------------------------------------------------------------------------
// 场景 E / F：网络恢复后的状态变化
// ---------------------------------------------------------------------------

test("验收 E/F：网络恢复但尚未重新成功验证时仍然受限，重新验证成功后才恢复受保护操作", async () => {
  await withService(async service => {
    const tenantId = await createTenant(service);
    await createUser(service, tenantId, "recovery-user");
    const directory = await newCredentialDirectory("recovery");
    const network = switchableFetch();
    const { controller } = createDesktopClient({ baseUrl: service.base, directory, fetchImpl: network.impl, verifyIntervalMs: 300_000 });
    controller.start();
    await waitFor(() => controller.snapshot().state === "UNAUTHENTICATED");
    assert.equal((await controller.login("recovery-user", defaultPassword)).state, "AUTHORIZED");
    const gateway = await startGateway(controller, "recovery");
    try {
      network.state.mode = "offline";
      const offlineDecision = await controller.verifyNow();
      assert.equal(offlineDecision.state, "RESTRICTED");
      assert.equal(offlineDecision.reason, "NETWORK_UNAVAILABLE");
      assert.equal((await attemptSave(gateway)).status, 403);

      // E：网络恢复，但尚未重新成功验证。
      network.state.mode = "online";
      const stillRestricted = controller.snapshot();
      assert.equal(stillRestricted.state, "RESTRICTED");
      assert.equal(stillRestricted.reason, "NETWORK_UNAVAILABLE");
      const deniedAfterRecovery = await attemptSave(gateway);
      assertRestricted(deniedAfterRecovery, "NETWORK_UNAVAILABLE");
      assert.equal(gateway.sideEffects.saves, 0);
      assert.equal((await attemptRead(gateway)).status, 200);

      // F：重新成功验证后才恢复授权。
      const recovered = await controller.verifyNow();
      assert.equal(recovered.state, "AUTHORIZED");
      assert.ok(typeof recovered.verifiedAt === "number");
      const allowed = await attemptSave(gateway);
      assert.equal(allowed.status, 200);
      assert.equal(gateway.sideEffects.saves, 1);
      assert.equal(JSON.parse(await readFile(gateway.saveFile, "utf8")).project.name, "被拒绝的修改");
    } finally {
      await gateway.close();
      controller.stop();
    }
  });
});

// ---------------------------------------------------------------------------
// 场景 G：授权门的在线确认行为
// ---------------------------------------------------------------------------

test("验收 G：只读入口不触发在线确认；受保护入口每次都向中央授权服务确认，并发确认被合并", async () => {
  const directory = await newCredentialDirectory("gate-confirmation");
  const stub = stubClient({
    login: () => ({ ok: true, value: sessionBundle(1) }),
    verify: async () => {
      await Bun.sleep(120);
      return { ok: true, value: { status: statusPayload("synthetic-user"), accessTokenExpiresAt: Date.now() + 900_000 } };
    },
    refresh: () => ({ ok: true, value: sessionBundle(2) }),
  });
  const { controller } = createDesktopClient({ baseUrl: "http://127.0.0.1:1", directory, client: stub.client, verifyIntervalMs: 300_000 });
  controller.start();
  const gateway = await startGateway(controller, "gate-confirmation");
  try {
    await waitFor(() => controller.snapshot().state === "UNAUTHENTICATED");
    assert.equal((await controller.login("synthetic-user", defaultPassword)).state, "AUTHORIZED");
    assert.equal(stub.count("verify"), 0);

    // 只读浏览：不向中央服务确认。
    for (let index = 0; index < 3; index += 1) assert.equal((await attemptRead(gateway)).status, 200);
    assert.equal(stub.count("verify"), 0);

    // 受保护操作：每次操作都向中央授权服务确认一次。
    assert.equal((await attemptSave(gateway)).status, 200);
    assert.equal(stub.count("verify"), 1);
    assert.equal((await attemptSave(gateway)).status, 200);
    assert.equal(stub.count("verify"), 2);

    // 并发的受保护操作合并为同一次确认。
    const concurrent = await Promise.all([attemptSave(gateway), attemptSave(gateway), attemptSave(gateway)]);
    assert.deepEqual(concurrent.map(entry => entry.status), [200, 200, 200]);
    assert.equal(stub.count("verify"), 3);
    assert.equal(gateway.sideEffects.saves, 5);
  } finally {
    await gateway.close();
    controller.stop();
  }
});

// ---------------------------------------------------------------------------
// R4-05 回归：断网恢复必须依赖真实服务端验证，且不能被单个卡死请求锁住
// ---------------------------------------------------------------------------

test("R4-05 回归：fetch 忽略 Abort 且永不结算时硬截止释放队列，随后重试成功恢复", async () => {
  await withService(async service => {
    const tenantId = await createTenant(service);
    await createUser(service, tenantId, "hard-deadline-user");
    const directory = await newCredentialDirectory("hard-deadline");
    let stalled = false;
    const fetchImpl = ((input: any, init?: any) => {
      if (stalled) return new Promise<Response>(() => undefined);
      return fetch(input, init);
    }) as unknown as typeof fetch;
    const client = createLicenseApiClient({ baseUrl: service.base, fetchImpl, timeoutMs: 500 });
    const { controller } = createDesktopClient({ baseUrl: service.base, directory, client, verifyIntervalMs: 300_000 });
    controller.start();
    try {
      await waitFor(() => controller.snapshot().state === "UNAUTHENTICATED");
      assert.equal((await controller.login("hard-deadline-user", defaultPassword)).state, "AUTHORIZED");

      stalled = true;
      const startedAt = Date.now();
      const failed = await controller.verifyNow();
      assert.equal(failed.state, "RESTRICTED");
      assert.equal(failed.reason, "NETWORK_UNAVAILABLE");
      assert.ok(Date.now() - startedAt < 2_000, "硬截止必须在底层 fetch 不响应 Abort 时仍释放验证队列");
      assert.equal(controller.authorizeProtectedOperation().allowed, false);

      stalled = false;
      const recovered = await controller.verifyNow();
      assert.equal(recovered.state, "AUTHORIZED");
      assert.equal(recovered.reason, "NONE");
      assert.equal(controller.authorizeProtectedOperation().allowed, true);
    } finally {
      controller.stop();
    }
  });
});

test("R4-05 回归：不手动点击时，定时验证在网络恢复后自动恢复，并可重复断网/恢复循环", async () => {
  await withService(async service => {
    const tenantId = await createTenant(service);
    await createUser(service, tenantId, "auto-recovery-user");
    const directory = await newCredentialDirectory("auto-recovery");
    const network = switchableFetch();
    const { controller } = createDesktopClient({
      baseUrl: service.base,
      directory,
      fetchImpl: network.impl,
      verifyIntervalMs: 2_000,
    });
    controller.start();
    try {
      await waitFor(() => controller.snapshot().state === "UNAUTHENTICATED");
      assert.equal((await controller.login("auto-recovery-user", defaultPassword)).state, "AUTHORIZED");

      for (let cycle = 0; cycle < 2; cycle += 1) {
        const before = controller.snapshot().verifiedAt;
        network.state.mode = "offline";
        await waitFor(() => controller.snapshot().state === "RESTRICTED");
        assert.equal(controller.snapshot().reason, "NETWORK_UNAVAILABLE");
        assert.equal(controller.authorizeProtectedOperation().allowed, false);

        network.state.mode = "online";
        // 不调用 verifyNow()/licenseVerify()：只允许真实定时器触发下一次服务端验证。
        await waitFor(() => controller.snapshot().state === "AUTHORIZED");
        assert.equal(controller.snapshot().reason, "NONE");
        assert.ok((controller.snapshot().verifiedAt ?? 0) >= (before ?? 0));
        assert.equal(controller.authorizeProtectedOperation().allowed, true);
      }
    } finally {
      controller.stop();
    }
  });
});

test("R4-05 回归：网络恢复后手动重试可恢复；服务端确认授权失效时不得误恢复", async () => {
  await withService(async service => {
    const tenantId = await createTenant(service);
    const userId = await createUser(service, tenantId, "manual-and-invalid-user");
    const directory = await newCredentialDirectory("manual-and-invalid");
    const network = switchableFetch();
    const { controller } = createDesktopClient({
      baseUrl: service.base,
      directory,
      fetchImpl: network.impl,
      verifyIntervalMs: 300_000,
    });
    controller.start();
    try {
      await waitFor(() => controller.snapshot().state === "UNAUTHENTICATED");
      assert.equal((await controller.login("manual-and-invalid-user", defaultPassword)).state, "AUTHORIZED");

      network.state.mode = "offline";
      const offline = await controller.verifyNow();
      assert.equal(offline.state, "RESTRICTED");
      assert.equal(offline.reason, "NETWORK_UNAVAILABLE");

      network.state.mode = "online";
      const recovered = await controller.verifyNow();
      assert.equal(recovered.state, "AUTHORIZED");
      assert.equal(recovered.reason, "NONE");

      // 再次断网，并在客户端离线期间由真实服务端禁用该账号。
      network.state.mode = "offline";
      assert.equal((await controller.verifyNow()).reason, "NETWORK_UNAVAILABLE");
      assert.equal((await adminPost(service, "/api/license/admin/users/disable", { userId })).status, 200);
      network.state.mode = "online";
      const denied = await controller.verifyNow();
      assert.equal(denied.state, "RESTRICTED");
      assert.equal(denied.reason, "USER_DISABLED");
      assert.equal(controller.authorizeProtectedOperation().allowed, false);
      await Bun.sleep(50);
      assert.equal(controller.snapshot().state, "RESTRICTED");
    } finally {
      controller.stop();
    }
  });
});
