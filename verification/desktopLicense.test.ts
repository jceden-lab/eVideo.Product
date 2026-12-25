import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * EVIDEO-V2-U3 Desktop 授权客户端自动化验证。
 * 只使用系统临时目录、合成账号/设备数据、本机回环 HTTP 与当前 Windows 用户的真实 DPAPI；
 * 不读取正式授权数据库或真实用户数据，不访问公网，不调用真实模型。
 */

const root = await mkdtemp(join(tmpdir(), "evideo-verify-u3-desktop-license-"));

const { createLicenseApp } = await import("../toonflow/apps/licenseServer/src/app.ts");
const { loadConfig } = await import("../toonflow/apps/licenseServer/src/config.ts");
const { openLicenseDatabase } = await import("../toonflow/apps/licenseServer/src/db/client.ts");

const protocol = await import("../toonflow/apps/desktop/src/license/licenseProtocol.ts");
const { createLicenseApiClient } = await import("../toonflow/apps/desktop/src/license/licenseClient.ts");
const { createLicenseCredentialStore, createWindowsDpapiProtector } = await import("../toonflow/apps/desktop/src/license/licenseCredentialStore.ts");
const { createLicenseController } = await import("../toonflow/apps/desktop/src/license/licenseController.ts");
const { resolveLicenseServiceConfig, normalizeLicenseServiceUrl } = await import("../toonflow/apps/desktop/src/license/licenseConfig.ts");
const { licenseOperationClass, licenseUnprotectedMutations } = await import("../toonflow/apps/desktop/src/license/licenseOperationPolicy.ts");
const { licenseGateMiddleware } = await import("../toonflow/apps/desktop/src/license/licenseGate.ts");
const { canTransitionLicenseState, evaluateProtectedAccess } = await import("../toonflow/apps/desktop/src/license/licenseState.ts");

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
  dataDirectory: string;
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
  return {
    base: `http://127.0.0.1:${address.port}`,
    adminToken,
    dataDirectory,
    close: async () => {
      await new Promise<void>(resolvePromise => server.close(() => resolvePromise()));
      database.client.close();
    },
  };
}

async function withService<T>(run: (service: Service) => Promise<T>): Promise<T> {
  const service = await startService();
  try {
    return await run(service);
  } finally {
    await service.close();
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

async function adminGet(service: Service, path: string) {
  const response = await fetch(`${service.base}${path}`, { headers: { authorization: `Bearer ${service.adminToken}` } });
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

function createStore(directory: string, protector: { protect(plain: string): string; unprotect(cipher: string): string; close(): void } | null = newProtector()): Store {
  return createLicenseCredentialStore({ directory, protector });
}

function createDesktopClient(options: {
  baseUrl: string | null;
  directory: string;
  verifyIntervalMs?: number;
  fetchImpl?: typeof fetch;
  now?: () => number;
  onChange?: (snapshot: any) => void;
  onLog?: (event: string) => void;
  store?: Store;
  client?: ApiClient;
}) {
  const store = options.store ?? createStore(options.directory);
  const config = {
    baseUrl: options.baseUrl,
    source: options.baseUrl ? ("environment" as const) : ("unconfigured" as const),
    verifyIntervalMs: options.verifyIntervalMs ?? 300_000,
    refreshAheadMs: 60_000,
    requestTimeoutMs: 5_000,
  };
  const client = options.client ?? (options.baseUrl
    ? createLicenseApiClient({ baseUrl: options.baseUrl, fetchImpl: options.fetchImpl, timeoutMs: 5_000 })
    : undefined);
  const controller: Controller = createLicenseController({
    config,
    store,
    client,
    now: options.now,
    onChange: options.onChange,
    onLog: options.onLog,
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

function statusPayload(userName: string, overrides: Record<string, any> = {}) {
  return {
    authorized: true as const,
    user: { id: "user-1", userName, status: "active" },
    tenant: { id: "tenant-1", name: "合成租户" },
    entitlement: { expiresAt: Date.now() + 30 * dayMs },
    device: { id: "device-1", deviceKey: "device-key-0001", name: "合成验收机", platform: "win32-x64", slot: 1, activatedAt: Date.now() },
    session: { expiresAt: Date.now() + 90 * dayMs },
    ...overrides,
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

function httpError(status: number, errorCode: string, retryAfterSeconds?: number): ApiResult<never> {
  return { ok: false, error: { kind: "http", status, errorCode, ...(retryAfterSeconds ? { retryAfterSeconds } : {}) } };
}

/** 可编排响应的桩客户端：只用于验证控制器的状态迁移，不替代真实 U2 集成用例。 */
function stubClient(handlers: Partial<Record<keyof ApiClient, (...args: any[]) => any>> = {}) {
  const calls: Array<{ method: string; args: any[] }> = [];
  const wrap = (method: keyof ApiClient, fallback: () => any) => async (...args: any[]) => {
    calls.push({ method, args });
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
  return { client, calls };
}

// ---------------------------------------------------------------------------
// A. 授权客户端：真实 U2 契约适配
// ---------------------------------------------------------------------------

test("授权客户端：按 U2 实际契约登录并返回令牌束与授权状态", async () => {
  await withService(async service => {
    const tenantId = await createTenant(service);
    await createUser(service, tenantId, "contract-user");
    const client = createLicenseApiClient({ baseUrl: service.base, timeoutMs: 5_000 });
    const result = await client.login({ userName: "contract-user", password: defaultPassword, deviceKey: "contract-device-0001", deviceName: "合成验收机", platform: "win32-x64" });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    const bundle = result.value;
    assert.match(bundle.accessToken, protocol.accessTokenPattern);
    assert.match(bundle.refreshToken, protocol.refreshTokenPattern);
    assert.ok(bundle.accessTokenExpiresAt > Date.now());
    assert.ok(bundle.refreshTokenExpiresAt >= bundle.accessTokenExpiresAt);
    assert.equal(bundle.status.authorized, true);
    assert.equal(bundle.status.user.userName, "contract-user");
    assert.equal(bundle.status.device.slot, 1);
    assert.ok(bundle.status.entitlement.expiresAt > Date.now());

    const verified = await client.verify(bundle.accessToken);
    assert.equal(verified.ok, true);
    if (verified.ok) {
      assert.equal(verified.value.status.user.userName, "contract-user");
      assert.equal(verified.value.accessTokenExpiresAt, bundle.accessTokenExpiresAt);
    }

    const devices = await client.listDevices(bundle.accessToken);
    assert.equal(devices.ok, true);
    if (devices.ok) {
      assert.equal(devices.value.activeCount, 1);
      assert.equal(devices.value.maxDevices, 2);
      assert.equal(devices.value.devices[0]?.current, true);
    }

    const refreshed = await client.refresh(bundle.refreshToken);
    assert.equal(refreshed.ok, true);
    if (refreshed.ok) assert.notEqual(refreshed.value.refreshToken, bundle.refreshToken);

    const loggedOut = await client.logout(refreshed.ok ? refreshed.value.refreshToken : bundle.refreshToken);
    assert.equal(loggedOut.ok, true);
    if (loggedOut.ok) assert.equal(loggedOut.value.loggedOut, true);
  });
});

test("授权客户端：响应格式异常、HTTP 错误码、网络失败与超时被稳定归一化", async () => {
  const malformed = createLicenseApiClient({
    baseUrl: "http://127.0.0.1:1",
    fetchImpl: (async () => new Response(JSON.stringify({ code: 200, data: { unexpected: true }, message: "成功" }), { status: 200 })) as unknown as typeof fetch,
  });
  const malformedResult = await malformed.verify("evat_" + "x".repeat(43));
  assert.equal(malformedResult.ok, false);
  if (!malformedResult.ok) assert.equal(malformedResult.error.kind, "malformed");

  const notJson = createLicenseApiClient({
    baseUrl: "http://127.0.0.1:1",
    fetchImpl: (async () => new Response("<html>gateway</html>", { status: 502 })) as unknown as typeof fetch,
  });
  const notJsonResult = await notJson.login({ userName: "a", password: "b", deviceKey: "k" });
  assert.equal(notJsonResult.ok, false);
  if (!notJsonResult.ok) assert.equal(notJsonResult.error.kind, "malformed");

  const locked = createLicenseApiClient({
    baseUrl: "http://127.0.0.1:1",
    fetchImpl: (async () => new Response(JSON.stringify({ code: 429, errorCode: "ACCOUNT_LOCKED", data: { retryAfterSeconds: 120 }, message: "尝试次数过多" }), { status: 429 })) as unknown as typeof fetch,
  });
  const lockedResult = await locked.login({ userName: "a", password: "b", deviceKey: "k" });
  assert.equal(lockedResult.ok, false);
  if (!lockedResult.ok) {
    assert.equal(lockedResult.error.kind, "http");
    assert.equal(lockedResult.error.status, 429);
    assert.equal(lockedResult.error.errorCode, "ACCOUNT_LOCKED");
    assert.equal(lockedResult.error.retryAfterSeconds, 120);
  }

  const offline = createLicenseApiClient({
    baseUrl: "http://127.0.0.1:1",
    fetchImpl: (async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch,
  });
  const offlineResult = await offline.verify("evat_" + "x".repeat(43));
  assert.equal(offlineResult.ok, false);
  if (!offlineResult.ok) assert.equal(offlineResult.error.kind, "network");

  const hanging = createLicenseApiClient({
    baseUrl: "http://127.0.0.1:1",
    timeoutMs: 40,
    fetchImpl: ((_url: string, init?: RequestInit) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
    })) as unknown as typeof fetch,
  });
  const timeoutResult = await hanging.verify("evat_" + "x".repeat(43));
  assert.equal(timeoutResult.ok, false);
  if (!timeoutResult.ok) assert.equal(timeoutResult.error.kind, "timeout");
});

test("授权客户端：令牌只经 Authorization 头发送，不出现在 URL 或错误信息中", async () => {
  const seen: Array<{ url: string; authorization: string | undefined }> = [];
  const accessToken = "evat_" + "t".repeat(43);
  const client = createLicenseApiClient({
    baseUrl: "http://127.0.0.1:9",
    fetchImpl: (async (url: string, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      seen.push({ url, authorization: headers.get("authorization") ?? undefined });
      return new Response(JSON.stringify({ code: 401, errorCode: "ACCESS_TOKEN_EXPIRED", data: null, message: "访问令牌已过期" }), { status: 401 });
    }) as unknown as typeof fetch,
  });
  const result = await client.verify(accessToken);
  assert.equal(seen.length, 1);
  assert.equal(seen[0]!.url.includes(accessToken), false);
  assert.equal(seen[0]!.authorization, `Bearer ${accessToken}`);
  assert.equal(result.ok, false);
  assert.equal(JSON.stringify(result).includes(accessToken), false);
});

// ---------------------------------------------------------------------------
// B. 授权服务地址与验证周期配置
// ---------------------------------------------------------------------------

test("授权服务配置：未配置时不硬编码任何默认地址", () => {
  const config = resolveLicenseServiceConfig({ env: {}, configFilePaths: [] });
  assert.equal(config.baseUrl, null);
  assert.equal(config.source, "unconfigured");
  assert.equal(config.verifyIntervalMs, 300_000);
});

test("授权服务配置：环境变量与打包配置均可解析，拒绝非回环明文 HTTP", async () => {
  assert.equal(normalizeLicenseServiceUrl("https://license.example.test"), "https://license.example.test");
  assert.equal(normalizeLicenseServiceUrl("https://license.example.test/base/"), "https://license.example.test/base");
  assert.equal(normalizeLicenseServiceUrl("http://127.0.0.1:8092"), "http://127.0.0.1:8092");
  assert.equal(normalizeLicenseServiceUrl("http://localhost:8092"), "http://localhost:8092");
  assert.equal(normalizeLicenseServiceUrl("http://license.example.test"), null);
  assert.equal(normalizeLicenseServiceUrl("https://user:pass@license.example.test"), null);
  assert.equal(normalizeLicenseServiceUrl("ftp://license.example.test"), null);
  assert.equal(normalizeLicenseServiceUrl("not a url"), null);

  const fromEnv = resolveLicenseServiceConfig({ env: { EV_LICENSE_SERVICE_URL: "http://127.0.0.1:18092", EV_LICENSE_VERIFY_INTERVAL_SECONDS: "5" }, configFilePaths: [] });
  assert.equal(fromEnv.baseUrl, "http://127.0.0.1:18092");
  assert.equal(fromEnv.source, "environment");
  assert.equal(fromEnv.verifyIntervalMs, 30_000);

  const packagedPath = join(root, "packaged-licenseService.json");
  await writeFile(packagedPath, JSON.stringify({
    schemaVersion: 1,
    environment: "isolated",
    serviceUrl: "https://license.example.test",
    verifyIntervalSeconds: 120,
  }));
  const fromPackaged = resolveLicenseServiceConfig({ env: {}, configFilePaths: [packagedPath] });
  assert.equal(fromPackaged.baseUrl, "https://license.example.test");
  assert.equal(fromPackaged.source, "packaged");
  assert.equal(fromPackaged.verifyIntervalMs, 120_000);

  const envWins = resolveLicenseServiceConfig({ env: { EV_LICENSE_SERVICE_URL: "https://override.example.test" }, configFilePaths: [packagedPath] });
  assert.equal(envWins.source, "environment");
  assert.equal(envWins.baseUrl, "https://override.example.test");

  const tooLong = resolveLicenseServiceConfig({ env: { EV_LICENSE_VERIFY_INTERVAL_SECONDS: "999999" }, configFilePaths: [] });
  assert.equal(tooLong.verifyIntervalMs, 3_600_000);
});

// ---------------------------------------------------------------------------
// C. Windows DPAPI 凭据保护
// ---------------------------------------------------------------------------

test("DPAPI 凭据：首次创建 deviceKey 并以 DPAPI 落盘，文件不含明文凭据", async () => {
  const directory = await newCredentialDirectory("first-create");
  const store = createStore(directory);
  const loaded = await store.load();
  assert.equal(loaded.ok, true);
  if (!loaded.ok) return;
  assert.equal(loaded.createdDeviceKey, true);
  assert.match(loaded.deviceKey, protocol.deviceKeyPattern);
  assert.equal(loaded.refresh, null);
  const text = await readFile(join(directory, "licenseCredentials.json"), "utf8");
  assert.equal(text.includes(loaded.deviceKey), false);
  assert.equal(text.includes("evrt_"), false);
  assert.equal(text.includes("evat_"), false);
  assert.equal(JSON.parse(text).deviceKey.protected.length > 40, true);
});

test("DPAPI 凭据：重启后 deviceKey 稳定且 Refresh Token 可安全读写", async () => {
  const directory = await newCredentialDirectory("restart");
  const first = createStore(directory);
  const loaded = await first.load();
  assert.equal(loaded.ok, true);
  if (!loaded.ok) return;
  const deviceKey = loaded.deviceKey;
  const token = fakeRefreshToken(7);
  assert.equal(await first.saveRefresh({ token, accountKey: "synthetic-user", userName: "合成账号" }), true);
  const text = await readFile(join(directory, "licenseCredentials.json"), "utf8");
  assert.equal(text.includes(token), false);
  assert.equal(text.includes("evat_"), false);
  assert.equal(text.includes(defaultPassword), false);

  // 模拟重启：新的存储实例读取同一目录。
  const second = createStore(directory);
  const reloaded = await second.load();
  assert.equal(reloaded.ok, true);
  if (!reloaded.ok) return;
  assert.equal(reloaded.createdDeviceKey, false);
  assert.equal(reloaded.deviceKey, deviceKey);
  assert.equal(reloaded.refresh?.token, token);
  assert.equal(reloaded.refresh?.accountKey, "synthetic-user");
  assert.equal(reloaded.refresh?.userName, "合成账号");
});

test("DPAPI 凭据：文件损坏与解密失败安全失败，损坏的 Refresh Token 被丢弃但保留 deviceKey", async () => {
  const directory = await newCredentialDirectory("corrupt");
  const store = createStore(directory);
  const loaded = await store.load();
  assert.equal(loaded.ok, true);
  if (!loaded.ok) return;
  const deviceKey = loaded.deviceKey;
  await store.saveRefresh({ token: fakeRefreshToken(3), accountKey: "synthetic-user", userName: "合成账号" });
  const path = join(directory, "licenseCredentials.json");

  // 1) 损坏 Refresh Token 密文：只丢弃刷新令牌，deviceKey 仍可读。
  const valid = JSON.parse(await readFile(path, "utf8"));
  const brokenRefresh = structuredClone(valid);
  brokenRefresh.refresh.protected = Buffer.from("not-a-dpapi-blob").toString("base64");
  await writeFile(path, JSON.stringify(brokenRefresh));
  const discarded = await createStore(directory).load();
  assert.equal(discarded.ok, true);
  if (discarded.ok) {
    assert.equal(discarded.deviceKey, deviceKey);
    assert.equal(discarded.refresh, null);
    assert.equal(discarded.discardedCorruptRefresh, true);
  }

  // 2) deviceKey 密文损坏：整体安全失败。
  const brokenDevice = structuredClone(valid);
  brokenDevice.deviceKey.protected = Buffer.from("not-a-dpapi-blob").toString("base64");
  await writeFile(path, JSON.stringify(brokenDevice));
  const broken = await createStore(directory).load();
  assert.equal(broken.ok, false);
  if (!broken.ok) assert.equal(broken.code, "CREDENTIAL_STORE_CORRUPT");

  // 3) 非法 JSON：整体安全失败。
  await writeFile(path, "{ not json");
  const invalid = await createStore(directory).load();
  assert.equal(invalid.ok, false);
  if (!invalid.ok) assert.equal(invalid.code, "CREDENTIAL_STORE_CORRUPT");
});

test("DPAPI 凭据：退出登录只清理 Refresh Token，deviceKey 与本地项目文件不受影响", async () => {
  const directory = await newCredentialDirectory("logout");
  const store = createStore(directory);
  const loaded = await store.load();
  assert.equal(loaded.ok, true);
  if (!loaded.ok) return;
  const deviceKey = loaded.deviceKey;
  await store.saveRefresh({ token: fakeRefreshToken(4), accountKey: "synthetic-user", userName: "合成账号" });

  // 模拟本地项目与素材（位于独立目录，任何授权清理都不得触碰）。
  const projectDirectory = join(root, "synthetic-project");
  await mkdir(join(projectDirectory, "assets"), { recursive: true });
  await writeFile(join(projectDirectory, "project.json"), JSON.stringify({ name: "合成项目" }));
  await writeFile(join(projectDirectory, "assets", "shot-01.txt"), "synthetic-asset");

  assert.equal(await store.clearRefresh(), true);
  const after = await createStore(directory).load();
  assert.equal(after.ok, true);
  if (after.ok) {
    assert.equal(after.deviceKey, deviceKey);
    assert.equal(after.refresh, null);
  }
  assert.deepEqual(await readdir(join(projectDirectory, "assets")), ["shot-01.txt"]);
  assert.equal(JSON.parse(await readFile(join(projectDirectory, "project.json"), "utf8")).name, "合成项目");

  // 显式重置只删除授权凭据文件本身。
  const resetDirectory = await newCredentialDirectory("reset");
  const resetStore = createStore(resetDirectory);
  await resetStore.load();
  assert.equal(await resetStore.reset(), true);
  assert.deepEqual(await readdir(resetDirectory), []);
});

test("DPAPI 不可用：安全失败并拒绝登录，不降级为明文存储", async () => {
  const directory = await newCredentialDirectory("no-dpapi");
  const store = createLicenseCredentialStore({ directory, protector: null });
  assert.equal(store.protection, "unavailable");
  const loaded = await store.load();
  assert.equal(loaded.ok, false);
  if (!loaded.ok) assert.equal(loaded.code, "CREDENTIAL_STORE_UNAVAILABLE");

  const { controller } = createDesktopClient({ baseUrl: "http://127.0.0.1:1", directory, store });
  controller.start();
  await waitFor(() => controller.snapshot().state === "RESTRICTED");
  assert.equal(controller.snapshot().reason, "CREDENTIAL_PROTECTION_UNAVAILABLE");
  assert.equal(controller.snapshot().credentialProtection, "unavailable");
  const login = await controller.login("synthetic-user", defaultPassword);
  assert.equal(login.state, "RESTRICTED");
  assert.deepEqual(await readdir(directory), []);
  controller.stop();
});

test("DPAPI 写入失败：登录不会把 Refresh Token 明文写入磁盘", async () => {
  const directory = await newCredentialDirectory("protect-failure");
  const failing = {
    protect(): string {
      throw new Error("DPAPI 无法保护本机授权凭据。");
    },
    unprotect(): string {
      throw new Error("DPAPI 无法解锁本机授权凭据。");
    },
    close() {},
  };
  const store = createLicenseCredentialStore({ directory, protector: failing });
  const loaded = await store.load();
  assert.equal(loaded.ok, false);
  if (!loaded.ok) assert.equal(loaded.code, "CREDENTIAL_STORE_UNAVAILABLE");
  assert.deepEqual(await readdir(directory), []);
});

// ---------------------------------------------------------------------------
// D. 授权状态机与受保护操作边界
// ---------------------------------------------------------------------------

test("状态机：五个状态的合法迁移表，未列出的迁移被拒绝", () => {
  assert.equal(canTransitionLicenseState("UNAUTHENTICATED", "AUTHENTICATING"), true);
  assert.equal(canTransitionLicenseState("AUTHENTICATING", "AUTHORIZED"), true);
  assert.equal(canTransitionLicenseState("AUTHORIZED", "RESTRICTED"), true);
  assert.equal(canTransitionLicenseState("AUTHORIZED", "LOGGING_OUT"), true);
  assert.equal(canTransitionLicenseState("RESTRICTED", "AUTHENTICATING"), true);
  assert.equal(canTransitionLicenseState("LOGGING_OUT", "UNAUTHENTICATED"), true);
  assert.equal(canTransitionLicenseState("UNAUTHENTICATED", "AUTHORIZED"), false);
  assert.equal(canTransitionLicenseState("LOGGING_OUT", "AUTHORIZED"), false);
  assert.equal(canTransitionLicenseState("AUTHENTICATING", "LOGGING_OUT"), false);
});

test("权限边界：受限状态允许只读浏览，拒绝项目修改、生成、渲染与 Agent 操作", () => {
  const readOperations: Array<[string, string]> = [
    ["GET", "/api/project/get"],
    ["GET", "/api/workspaces/files/read"],
    ["GET", "/api/assets/list"],
    ["GET", "/api/editing/plans/list"],
    ["HEAD", "/api/project/get"],
    ["POST", "/api/desktop/ready"],
    ["POST", "/api/desktop/clipboard/read"],
    ["PUT", "/api/settings/save"],
    ["POST", "/api/ai/media/tasks/status"],
  ];
  for (const [method, path] of readOperations) {
    assert.equal(licenseOperationClass(method, path), "read", `${method} ${path}`);
  }
  const protectedOperations: Array<[string, string]> = [
    ["PUT", "/api/project/save"],
    ["POST", "/api/project/initialize"],
    ["POST", "/api/project/registerAsset"],
    ["PUT", "/api/workspaces/files/write"],
    ["POST", "/api/workspaces/files/mkdir"],
    ["DELETE", "/api/workspaces/files/remove"],
    ["POST", "/api/workspaces/files/rename"],
    ["POST", "/api/workspaces/clone"],
    ["PUT", "/api/assets/save"],
    ["DELETE", "/api/assets/remove"],
    ["POST", "/api/ai/media/generate"],
    ["POST", "/api/ai/media/tasks/cancel"],
    ["POST", "/api/ffmpeg/execute"],
    ["POST", "/api/editing/plans/create"],
    ["PUT", "/api/editing/plans/update"],
    ["POST", "/api/editing/plans/approve"],
    ["POST", "/api/editing/render/start"],
    ["POST", "/api/editing/render/retry"],
    ["POST", "/api/creative/plans/confirm"],
    ["PUT", "/api/creative/plans/save"],
    ["POST", "/api/agent"],
    ["POST", "/api/agent/create"],
    ["POST", "/api/agent/queue/steer"],
    ["PATCH", "/api/agent/rename"],
    ["DELETE", "/api/agent/queue"],
    ["PUT", "/api/tools/save"],
  ];
  for (const [method, path] of protectedOperations) {
    assert.equal(licenseOperationClass(method, path), "protected", `${method} ${path}`);
  }
  // 归一化与 fail-closed：大小写、查询串、尾斜杠、编码与可疑路径。
  assert.equal(licenseOperationClass("put", "/API/Project/Save/?x=1"), "protected");
  assert.equal(licenseOperationClass("POST", "/api/desktop/ready?x=1"), "read");
  assert.equal(licenseOperationClass("POST", "/api/project/%73ave"), "protected");
  assert.equal(licenseOperationClass("POST", "/api/../api/project/save"), "protected");
  assert.equal(licenseOperationClass("POST", "/api/project/save;x"), "protected");
  assert.equal(licenseUnprotectedMutations.every(entry => /^[A-Z]+ \/api\//.test(entry)), true);
});

test("权限边界：未登录/受限状态下网关返回 403 LICENSE_RESTRICTED，且不调用下游处理", async () => {
  const directory = await newCredentialDirectory("gateway");
  const { controller } = createDesktopClient({ baseUrl: null, directory });
  const middleware = licenseGateMiddleware(controller);
  async function call(method: string, path: string) {
    let status = 0;
    let body: any;
    let nextCalled = false;
    await new Promise<void>((resolvePromise, rejectPromise) => {
      middleware(
        { method, path },
        {
          status(code: number) {
            status = code;
            return { json(value: unknown) { body = value; resolvePromise(); return value; } };
          },
        },
        (error?: unknown) => {
          if (error) return rejectPromise(error);
          nextCalled = true;
          resolvePromise();
        },
      );
    });
    return { status, body, nextCalled };
  }
  const denied = await call("PUT", "/api/project/save");
  assert.equal(denied.nextCalled, false);
  assert.equal(denied.status, 403);
  assert.equal(denied.body.errorCode, "LICENSE_RESTRICTED");
  assert.equal(denied.body.state, "UNAUTHENTICATED");
  assert.equal(JSON.stringify(denied.body).includes("evat_"), false);

  const read = await call("GET", "/api/project/get");
  assert.equal(read.nextCalled, true);
  controller.stop();
});

test("权限边界：验证时间超过验证周期后拒绝受保护操作并要求重新验证", () => {
  const now = 1_000_000;
  const authorized = { state: "AUTHORIZED" as const, reason: "NONE" as const, verifiedAt: now - 10_000 };
  assert.equal(evaluateProtectedAccess(authorized, now, 300_000).allowed, true);
  const stale = evaluateProtectedAccess({ ...authorized, verifiedAt: now - 300_001 }, now, 300_000);
  assert.equal(stale.allowed, false);
  assert.equal(stale.reason, "VERIFICATION_REQUIRED");
  assert.equal(evaluateProtectedAccess({ ...authorized, verifiedAt: null }, now, 300_000).allowed, false);
  assert.equal(evaluateProtectedAccess({ state: "RESTRICTED", reason: "USER_DISABLED", verifiedAt: now }, now, 300_000).reason, "USER_DISABLED");
  assert.equal(evaluateProtectedAccess({ state: "UNAUTHENTICATED", reason: "NOT_AUTHENTICATED", verifiedAt: null }, now, 300_000).reason, "NOT_AUTHENTICATED");
});

// ---------------------------------------------------------------------------
// E. 控制器状态流（桩客户端）
// ---------------------------------------------------------------------------

test("控制器：未登录时受保护操作被拒绝", async () => {
  const directory = await newCredentialDirectory("controller-unauthenticated");
  const { controller } = createDesktopClient({ baseUrl: "http://127.0.0.1:1", directory });
  controller.start();
  await waitFor(() => controller.snapshot().state === "UNAUTHENTICATED");
  const decision = controller.authorizeProtectedOperation();
  assert.equal(decision.allowed, false);
  if (!decision.allowed) assert.equal(decision.reason, "NOT_AUTHENTICATED");
  controller.stop();
});

test("控制器：登录失败按服务端错误码映射，不写入任何凭据", async () => {
  const directory = await newCredentialDirectory("controller-login-failure");
  const { client } = stubClient({
    login: () => httpError(401, "INVALID_CREDENTIALS"),
  });
  const { controller, store } = createDesktopClient({ baseUrl: "http://127.0.0.1:1", directory, client });
  controller.start();
  const invalid = await controller.login("synthetic-user", "wrong-password");
  assert.equal(invalid.state, "UNAUTHENTICATED");
  assert.equal(invalid.reason, "INVALID_CREDENTIALS");
  const loaded = await store.load();
  assert.equal(loaded.ok && loaded.refresh, null);

  const locked = createDesktopClient({ baseUrl: "http://127.0.0.1:1", directory, client: stubClient({ login: () => httpError(429, "ACCOUNT_LOCKED", 90) }).client });
  locked.controller.start();
  const lockedResult = await locked.controller.login("synthetic-user", "wrong-password");
  assert.equal(lockedResult.reason, "ACCOUNT_LOCKED");
  assert.equal(lockedResult.retryAfterSeconds, 90);
  assert.match(lockedResult.message, /重试/);

  const limited = createDesktopClient({ baseUrl: "http://127.0.0.1:1", directory, client: stubClient({ login: () => httpError(403, "DEVICE_LIMIT_REACHED") }).client });
  limited.controller.start();
  const limitedResult = await limited.controller.login("synthetic-user", defaultPassword);
  assert.equal(limitedResult.reason, "DEVICE_LIMIT_REACHED");
  controller.stop();
  locked.controller.stop();
  limited.controller.stop();
});

test("控制器：登录成功进入 AUTHORIZED，验证失败与断网立即受限，恢复后重新验证通过", async () => {
  const directory = await newCredentialDirectory("controller-state-flow");
  let verifyResult: ApiResult<any> = { ok: true, value: { status: statusPayload("synthetic-user"), accessTokenExpiresAt: Date.now() + 900_000 } };
  const { client } = stubClient({
    login: () => ({ ok: true, value: sessionBundle(1) }),
    verify: () => verifyResult,
    refresh: () => ({ ok: true, value: sessionBundle(2) }),
  });
  const { controller } = createDesktopClient({ baseUrl: "http://127.0.0.1:1", directory, client, verifyIntervalMs: 300_000 });
  controller.start();
  await waitFor(() => controller.snapshot().state === "UNAUTHENTICATED");

  const loggedIn = await controller.login("synthetic-user", defaultPassword);
  assert.equal(loggedIn.state, "AUTHORIZED");
  assert.equal(loggedIn.userName, "synthetic-user");
  assert.equal(controller.authorizeProtectedOperation().allowed, true);

  verifyResult = httpError(403, "USER_DISABLED");
  const disabled = await controller.verifyNow();
  assert.equal(disabled.state, "RESTRICTED");
  assert.equal(disabled.reason, "USER_DISABLED");
  const denied = controller.authorizeProtectedOperation();
  assert.equal(denied.allowed, false);
  if (!denied.allowed) assert.equal(denied.reason, "USER_DISABLED");

  verifyResult = { ok: false, error: { kind: "network" } };
  const offline = await controller.verifyNow();
  assert.equal(offline.state, "RESTRICTED");
  assert.equal(offline.reason, "NETWORK_UNAVAILABLE");

  verifyResult = { ok: false, error: { kind: "http", status: 503, errorCode: "INTERNAL_ERROR" } };
  const unavailable = await controller.verifyNow();
  assert.equal(unavailable.reason, "SERVICE_UNAVAILABLE");

  verifyResult = { ok: false, error: { kind: "malformed", status: 200 } };
  const malformed = await controller.verifyNow();
  assert.equal(malformed.reason, "UNEXPECTED_RESPONSE");

  verifyResult = { ok: true, value: { status: statusPayload("synthetic-user"), accessTokenExpiresAt: Date.now() + 900_000 } };
  const recovered = await controller.verifyNow();
  assert.equal(recovered.state, "AUTHORIZED");
  assert.equal(controller.authorizeProtectedOperation().allowed, true);
  controller.stop();
});

test("控制器：Refresh Token 失效时清理凭据并回到未登录，不保留授权", async () => {
  const directory = await newCredentialDirectory("controller-refresh-invalid");
  const { client } = stubClient({
    login: () => ({ ok: true, value: sessionBundle(1) }),
    verify: () => httpError(401, "ACCESS_TOKEN_EXPIRED"),
    refresh: () => httpError(401, "REFRESH_TOKEN_INVALID"),
  });
  const { controller, store } = createDesktopClient({ baseUrl: "http://127.0.0.1:1", directory, client });
  controller.start();
  await waitFor(() => controller.snapshot().state === "UNAUTHENTICATED");
  const loggedIn = await controller.login("synthetic-user", defaultPassword);
  assert.equal(loggedIn.state, "AUTHORIZED");
  const after = await controller.verifyNow();
  assert.equal(after.state, "UNAUTHENTICATED");
  assert.equal(after.reason, "SESSION_INVALID");
  assert.equal(controller.authorizeProtectedOperation().allowed, false);
  const loaded = await store.load();
  assert.equal(loaded.ok && loaded.refresh, null);
  controller.stop();
});

test("控制器：退出登录清理内存与存储凭据但保留 deviceKey，且不删除本地项目", async () => {
  const directory = await newCredentialDirectory("controller-logout");
  const logoutCalls: string[] = [];
  const { client } = stubClient({
    login: () => ({ ok: true, value: sessionBundle(1) }),
    logout: (token: string) => {
      logoutCalls.push(token);
      return { ok: true, value: { loggedOut: true } };
    },
  });
  const { controller, store } = createDesktopClient({ baseUrl: "http://127.0.0.1:1", directory, client });
  controller.start();
  await waitFor(() => controller.snapshot().state === "UNAUTHENTICATED");
  await controller.login("synthetic-user", defaultPassword);
  const before = await store.load();
  assert.equal(before.ok, true);
  if (!before.ok) return;
  const deviceKey = before.deviceKey;

  const projectDirectory = join(root, "logout-project");
  await mkdir(projectDirectory, { recursive: true });
  await writeFile(join(projectDirectory, "project.json"), JSON.stringify({ name: "退出后仍在" }));

  const loggedOut = await controller.logout();
  assert.equal(loggedOut.state, "UNAUTHENTICATED");
  assert.equal(loggedOut.reason, "SIGNED_OUT");
  assert.equal(loggedOut.userName, null);
  assert.equal(logoutCalls.length, 1);
  assert.equal(logoutCalls[0], fakeRefreshToken(1));
  const after = await createStore(directory).load();
  assert.equal(after.ok, true);
  if (after.ok) {
    assert.equal(after.deviceKey, deviceKey);
    assert.equal(after.refresh, null);
  }
  assert.equal(JSON.parse(await readFile(join(projectDirectory, "project.json"), "utf8")).name, "退出后仍在");
  controller.stop();
});

test("控制器：账号切换不复用上一个账号的令牌，快照与日志不含敏感值", async () => {
  const directory = await newCredentialDirectory("controller-switch");
  const logoutCalls: string[] = [];
  let loginCount = 0;
  const { client } = stubClient({
    login: () => {
      loginCount += 1;
      return { ok: true, value: sessionBundle(loginCount, loginCount === 1 ? "account-a" : "account-b") };
    },
    logout: (token: string) => {
      logoutCalls.push(token);
      return { ok: true, value: { loggedOut: true } };
    },
  });
  const logs: string[] = [];
  const snapshots: unknown[] = [];
  const { controller, store } = createDesktopClient({
    baseUrl: "http://127.0.0.1:1",
    directory,
    client,
    onLog: event => logs.push(event),
    onChange: snapshot => snapshots.push(snapshot),
  });
  controller.start();
  await waitFor(() => controller.snapshot().state === "UNAUTHENTICATED");
  const first = await controller.login("account-a", defaultPassword);
  assert.equal(first.userName, "account-a");
  const second = await controller.login("account-b", defaultPassword);
  assert.equal(second.state, "AUTHORIZED");
  assert.equal(second.userName, "account-b");
  // 切换前先注销上一个账号的会话，并清除其本机 Refresh Token。
  assert.deepEqual(logoutCalls, [fakeRefreshToken(1)]);
  const loaded = await createStore(directory).load();
  assert.equal(loaded.ok, true);
  if (loaded.ok) {
    assert.equal(loaded.refresh?.token, fakeRefreshToken(2));
    assert.equal(loaded.refresh?.accountKey, "account-b");
  }
  const sensitive = [fakeAccessToken(1), fakeAccessToken(2), fakeRefreshToken(1), fakeRefreshToken(2), defaultPassword];
  const logText = logs.join("\n");
  const snapshotText = JSON.stringify(snapshots);
  for (const secret of sensitive) {
    assert.equal(logText.includes(secret), false);
    assert.equal(snapshotText.includes(secret), false);
  }
  controller.stop();
});

// ---------------------------------------------------------------------------
// F. 隔离真实集成（真实 U2 服务 + 真实 HTTP 客户端 + 真实 DPAPI 存储）
// ---------------------------------------------------------------------------

test("真实集成：Desktop 授权客户端登录真实 U2 服务并占用设备槽位", async () => {
  await withService(async service => {
    const tenantId = await createTenant(service);
    const userId = await createUser(service, tenantId, "desktop-user");
    const directory = await newCredentialDirectory("integration-login");
    const { controller } = createDesktopClient({ baseUrl: service.base, directory });
    controller.start();
    await waitFor(() => controller.snapshot().state === "UNAUTHENTICATED");
    const snapshot = await controller.login("desktop-user", defaultPassword);
    assert.equal(snapshot.state, "AUTHORIZED");
    assert.equal(snapshot.userName, "desktop-user");
    assert.equal(snapshot.deviceSlot, 1);
    assert.ok(snapshot.entitlementExpiresAt && snapshot.entitlementExpiresAt > Date.now());
    assert.equal(controller.authorizeProtectedOperation().allowed, true);
    const devices = (await adminGet(service, `/api/license/admin/users/devices?userId=${encodeURIComponent(userId)}`)).body.data;
    assert.equal(devices.activeCount, 1);
    assert.equal(devices.maxDevices, 2);
    assert.equal(devices.devices[0].status, "active");
    assert.equal(devices.devices[0].slot, 1);
    controller.stop();
  });
});

test("真实集成：客户端重启后凭据恢复且不占用新设备槽位", async () => {
  await withService(async service => {
    const tenantId = await createTenant(service);
    const userId = await createUser(service, tenantId, "restart-user");
    const directory = await newCredentialDirectory("integration-restart");
    const first = createDesktopClient({ baseUrl: service.base, directory });
    first.controller.start();
    await waitFor(() => first.controller.snapshot().state === "UNAUTHENTICATED");
    assert.equal((await first.controller.login("restart-user", defaultPassword)).state, "AUTHORIZED");
    const firstDevice = await adminGet(service, `/api/license/admin/users/devices?userId=${userId}`);
    const firstDeviceId = firstDevice.body.data.devices[0].id as string;
    first.controller.stop();

    // 模拟应用重启：新控制器、同一凭据目录。
    const second = createDesktopClient({ baseUrl: service.base, directory });
    second.controller.start();
    await waitFor(() => second.controller.snapshot().state === "AUTHORIZED");
    assert.equal(second.controller.snapshot().userName, "restart-user");
    assert.equal(second.controller.authorizeProtectedOperation().allowed, true);
    const devices = await adminGet(service, `/api/license/admin/users/devices?userId=${userId}`);
    assert.equal(devices.body.data.activeCount, 1);
    assert.equal(devices.body.data.devices.length, 1);
    assert.equal(devices.body.data.devices[0].id, firstDeviceId);
    second.controller.stop();
  });
});

test("真实集成：第二台设备占用第二槽位，第三台被拒", async () => {
  await withService(async service => {
    const tenantId = await createTenant(service);
    await createUser(service, tenantId, "multi-device-user");
    const first = createDesktopClient({ baseUrl: service.base, directory: await newCredentialDirectory("device-1") });
    const second = createDesktopClient({ baseUrl: service.base, directory: await newCredentialDirectory("device-2") });
    const third = createDesktopClient({ baseUrl: service.base, directory: await newCredentialDirectory("device-3") });
    for (const desktop of [first, second, third]) desktop.controller.start();
    for (const desktop of [first, second, third]) await waitFor(() => desktop.controller.snapshot().state === "UNAUTHENTICATED");
    assert.equal((await first.controller.login("multi-device-user", defaultPassword)).state, "AUTHORIZED");
    assert.equal((await second.controller.login("multi-device-user", defaultPassword)).state, "AUTHORIZED");
    const thirdLogin = await third.controller.login("multi-device-user", defaultPassword);
    assert.equal(thirdLogin.state, "UNAUTHENTICATED");
    assert.equal(thirdLogin.reason, "DEVICE_LIMIT_REACHED");
    for (const desktop of [first, second, third]) desktop.controller.stop();
  });
});

test("真实集成：账号禁用、租户禁用、设备撤销与授权到期在下一次验证时进入受限状态", async () => {
  await withService(async service => {
    const tenantId = await createTenant(service);
    const userId = await createUser(service, tenantId, "revoke-user");
    const directory = await newCredentialDirectory("integration-revoke");
    const { controller } = createDesktopClient({ baseUrl: service.base, directory });
    controller.start();
    await waitFor(() => controller.snapshot().state === "UNAUTHENTICATED");
    assert.equal((await controller.login("revoke-user", defaultPassword)).state, "AUTHORIZED");

    // 1) 账号禁用 → 下一次验证受限；重新启用后恢复。
    assert.equal((await adminPost(service, "/api/license/admin/users/disable", { userId })).status, 200);
    const disabled = await controller.verifyNow();
    assert.equal(disabled.state, "RESTRICTED");
    assert.equal(disabled.reason, "USER_DISABLED");
    assert.equal(controller.authorizeProtectedOperation().allowed, false);
    assert.equal((await adminPost(service, "/api/license/admin/users/enable", { userId })).status, 200);
    assert.equal((await controller.verifyNow()).state, "AUTHORIZED");

    // 2) 租户禁用 → 下一次验证受限；重新启用后恢复。
    assert.equal((await adminPost(service, "/api/license/admin/tenants/disable", { tenantId })).status, 200);
    const tenantDisabled = await controller.verifyNow();
    assert.equal(tenantDisabled.state, "RESTRICTED");
    assert.equal(tenantDisabled.reason, "TENANT_DISABLED");
    assert.equal((await adminPost(service, "/api/license/admin/tenants/enable", { tenantId })).status, 200);
    assert.equal((await controller.verifyNow()).state, "AUTHORIZED");

    // 3) 设备撤销 → 下一次验证受限（并提示重新登录）。
    const devices = await adminGet(service, `/api/license/admin/users/devices?userId=${userId}`);
    const deviceId = devices.body.data.devices[0].id as string;
    assert.equal((await adminPost(service, "/api/license/admin/devices/revoke", { deviceId })).status, 200);
    const revoked = await controller.verifyNow();
    assert.equal(revoked.state, "RESTRICTED");
    assert.equal(revoked.reason, "DEVICE_REVOKED");
    controller.stop();
  });

  // 4) 授权到期 → 下一次验证受限；管理员延期后恢复（独立服务，避免与设备撤销互相影响）。
  await withService(async service => {
    const tenantId = await createTenant(service);
    const userId = await createUser(service, tenantId, "expiry-user", Date.now() + 2_000);
    const directory = await newCredentialDirectory("integration-expiry");
    const { controller } = createDesktopClient({ baseUrl: service.base, directory });
    controller.start();
    await waitFor(() => controller.snapshot().state === "UNAUTHENTICATED");
    assert.equal((await controller.login("expiry-user", defaultPassword)).state, "AUTHORIZED");
    await Bun.sleep(2_100);
    const expired = await controller.verifyNow();
    assert.equal(expired.state, "RESTRICTED");
    assert.equal(expired.reason, "ENTITLEMENT_EXPIRED");
    assert.equal((await adminPost(service, "/api/license/admin/users/extend", { userId, expiresAt: Date.now() + 30 * dayMs })).status, 200);
    assert.equal((await controller.verifyNow()).state, "AUTHORIZED");
    controller.stop();
  });
});

test("真实集成：退出登录后本地项目与素材仍然存在，会话在服务端被撤销", async () => {
  await withService(async service => {
    const tenantId = await createTenant(service);
    await createUser(service, tenantId, "logout-user");
    const directory = await newCredentialDirectory("integration-logout");
    const { controller, store } = createDesktopClient({ baseUrl: service.base, directory });
    controller.start();
    await waitFor(() => controller.snapshot().state === "UNAUTHENTICATED");
    assert.equal((await controller.login("logout-user", defaultPassword)).state, "AUTHORIZED");
    const stored = await store.load();
    assert.equal(stored.ok, true);
    const refreshToken = stored.ok ? stored.refresh?.token : undefined;
    assert.ok(refreshToken);

    const projectDirectory = join(root, "integration-project");
    await mkdir(join(projectDirectory, "assets"), { recursive: true });
    await writeFile(join(projectDirectory, "project.json"), JSON.stringify({ name: "退出后仍在的项目" }));
    await writeFile(join(projectDirectory, "assets", "clip.txt"), "synthetic-asset");
    const projectBefore = await readFile(join(projectDirectory, "project.json"), "utf8");

    const loggedOut = await controller.logout();
    assert.equal(loggedOut.state, "UNAUTHENTICATED");
    assert.equal(await readFile(join(projectDirectory, "project.json"), "utf8"), projectBefore);
    assert.deepEqual(await readdir(join(projectDirectory, "assets")), ["clip.txt"]);

    // 服务端会话已撤销：旧 Refresh Token 不可再用。
    const reuse = await fetch(`${service.base}/api/license/auth/refresh`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
    assert.equal(reuse.status, 401);
    assert.equal((await reuse.json() as any).errorCode, "SESSION_REVOKED");
    controller.stop();
  });
});

test("真实集成：账号切换不会复用上一个账号的会话凭据", async () => {
  await withService(async service => {
    const tenantId = await createTenant(service);
    await createUser(service, tenantId, "switch-a");
    await createUser(service, tenantId, "switch-b");
    const directory = await newCredentialDirectory("integration-switch");
    const { controller, store } = createDesktopClient({ baseUrl: service.base, directory });
    controller.start();
    await waitFor(() => controller.snapshot().state === "UNAUTHENTICATED");
    assert.equal((await controller.login("switch-a", defaultPassword)).state, "AUTHORIZED");
    const storedA = await store.load();
    assert.equal(storedA.ok, true);
    const tokenA = storedA.ok ? storedA.refresh?.token ?? "" : "";
    assert.ok(tokenA);
    const switched = await controller.login("switch-b", defaultPassword);
    assert.equal(switched.state, "AUTHORIZED");
    assert.equal(switched.userName, "switch-b");
    const reloaded = await store.load();
    assert.equal(reloaded.ok, true);
    if (reloaded.ok) {
      assert.notEqual(reloaded.refresh?.token, tokenA);
      assert.equal(reloaded.refresh?.accountKey, "switch-b");
    }
    // 上一个账号的 Refresh Token 已在切换时注销，不能继续使用。
    const reuse = await fetch(`${service.base}/api/license/auth/refresh`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ refreshToken: tokenA }),
    });
    assert.equal(reuse.status, 401);
    controller.stop();
  });
});

test("真实集成：网络不可用时立即受限，恢复后必须重新成功验证才恢复授权", async () => {
  await withService(async service => {
    const tenantId = await createTenant(service);
    await createUser(service, tenantId, "network-user");
    const directory = await newCredentialDirectory("integration-network");
    let offline = false;
    const fetchImpl = (async (input: any, init?: any) => {
      if (offline) throw new TypeError("fetch failed");
      return fetch(input, init);
    }) as unknown as typeof fetch;
    const { controller } = createDesktopClient({ baseUrl: service.base, directory, fetchImpl });
    controller.start();
    await waitFor(() => controller.snapshot().state === "UNAUTHENTICATED");
    assert.equal((await controller.login("network-user", defaultPassword)).state, "AUTHORIZED");

    offline = true;
    const offlineSnapshot = await controller.verifyNow();
    assert.equal(offlineSnapshot.state, "RESTRICTED");
    assert.equal(offlineSnapshot.reason, "NETWORK_UNAVAILABLE");
    assert.equal(controller.authorizeProtectedOperation().allowed, false);
    // 本地仍保存 Refresh Token，但不得据此继续授权。
    const stored = await createStore(directory).load();
    assert.equal(stored.ok && stored.refresh !== null, true);
    assert.equal(controller.snapshot().state, "RESTRICTED");

    offline = false;
    const recovered = await controller.verifyNow();
    assert.equal(recovered.state, "AUTHORIZED");
    assert.equal(controller.authorizeProtectedOperation().allowed, true);
    controller.stop();
  });
});
