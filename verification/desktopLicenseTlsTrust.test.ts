import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import * as nodeTls from "node:tls";

import { generateTestCertificates } from "./licenseTlsTestKit.ts";

/**
 * EVIDEO-V2-TLS-TRUST（2026-12-25）：授权 HTTPS 信任集并入 Windows 根证书存储 + 证书校验失败归类。
 *
 * 背景：测试人员反馈登录提示「无法连接授权服务，请检查网络后重试。」。服务端健康、授权库没有任何
 * 登录记录 → 请求根本没到服务端。根因是桌面运行时（Bun 1.4.4）默认只信内置 Mozilla 根，内测私有
 * CA 只有在进程启动时带 NODE_USE_SYSTEM_CA=1 才被合并；测试机漏掉/未生效时 TLS 握手失败，被归一化
 * 为 network 错误并显示误导性的“检查网络”文案。
 *
 * 本文件只用系统临时目录、一次性自建测试 CA（仅 SAN 127.0.0.1，不安装进任何信任存储）、回环 HTTPS
 * 与合成租户/账号；不连接真实内测授权服务、不读取正式账号或数据库、不改环境变量、不关闭任何校验。
 */

const root = await mkdtemp(join(tmpdir(), "evideo-verify-u3-tls-trust-"));
const tlsKit = await generateTestCertificates(join(root, "tls"));

const { createLicenseApp } = await import("../product/apps/licenseServer/src/app.ts");
const { loadConfig } = await import("../product/apps/licenseServer/src/config.ts");
const { openLicenseDatabase } = await import("../product/apps/licenseServer/src/db/client.ts");
const { createLicenseServer } = await import("../product/apps/licenseServer/src/server.ts");
const { createLicenseApiClient } = await import("../product/apps/desktop/src/license/licenseClient.ts");
const { loadLicenseTrustedCaCertificates } = await import("../product/apps/desktop/src/license/licenseSystemTrust.ts");
const { createLicenseCredentialStore, createWindowsDpapiProtector } = await import("../product/apps/desktop/src/license/licenseCredentialStore.ts");
const { createLicenseController } = await import("../product/apps/desktop/src/license/licenseController.ts");
const { licenseReasonMessage } = await import("../product/apps/desktop/src/license/licenseProtocol.ts");

type ApiClient = ReturnType<typeof createLicenseApiClient>;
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
  const resolvedRoot = resolve(root);
  if (!resolvedRoot.startsWith(`${resolve(tmpdir())}${sep}`) || !resolvedRoot.includes("evideo-verify-")) return;
  for (let attempt = 0; attempt < 5; attempt++) {
    Bun.gc(true);
    await Bun.sleep(50);
    try {
      await rm(resolvedRoot, { recursive: true, force: true });
      return;
    } catch (error) {
      if (attempt === 4) throw error;
    }
  }
});

// ---------------------------------------------------------------------------
// 回环 HTTPS 授权服务（真实 U2 应用 + 一次性自建 CA，仅 127.0.0.1）
// ---------------------------------------------------------------------------

interface Service {
  base: string;
  adminToken: string;
  close(): Promise<void>;
}

let serviceCount = 0;

async function startHttpsService(): Promise<Service> {
  const dataDirectory = await mkdtemp(join(root, `service-${++serviceCount}-`));
  const adminToken = randomBytes(32).toString("hex");
  const config = loadConfig({
    EV_LICENSE_ADMIN_TOKEN: adminToken,
    EV_LICENSE_TLS_CERT_FILE: tlsKit.serverCertPath,
    EV_LICENSE_TLS_KEY_FILE: tlsKit.serverKeyPath,
  }, dataDirectory);
  assert.ok(config.tls, "验证用授权服务必须启用 TLS");
  const database = openLicenseDatabase(config.dataDirectory);
  const app = createLicenseApp({ config, database });
  const server = createLicenseServer(app, config);
  await new Promise<void>((resolvePromise, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolvePromise());
  });
  const port = (server.address() as { port: number }).port;
  return {
    base: `https://127.0.0.1:${port}`,
    adminToken,
    close: async () => {
      try { (server as any).closeAllConnections?.(); } catch { /* 忽略 */ }
      await new Promise<void>(resolvePromise => server.close(() => resolvePromise()));
      database.client.close();
    },
  };
}

async function adminPost(service: Service, path: string, body: unknown) {
  const response = await fetch(`${service.base}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${service.adminToken}` },
    body: JSON.stringify(body),
    tls: { ca: tlsKit.caPem },
  } as any);
  return { status: response.status, body: await response.json() as any };
}

async function createTenant(service: Service) {
  const result = await adminPost(service, "/api/license/admin/tenants", { name: "合成租户" });
  assert.equal(result.status, 200);
  return result.body.data.tenant.id as string;
}

async function createUser(service: Service, tenantId: string, userName: string) {
  const result = await adminPost(service, "/api/license/admin/users", {
    tenantId,
    userName,
    password: defaultPassword,
    entitlementExpiresAt: Date.now() + 30 * dayMs,
  });
  assert.equal(result.status, 200);
  return result.body.data.user.id as string;
}

// ---------------------------------------------------------------------------
// Desktop 授权夹具
// ---------------------------------------------------------------------------

function newStore(directory: string): Store {
  const protector = createWindowsDpapiProtector();
  openedProtectors.push(protector);
  return createLicenseCredentialStore({ directory, protector });
}

function createController(options: { baseUrl: string; directory: string; client?: ApiClient; logs?: string[] }): Controller {
  const logs = options.logs ?? [];
  return createLicenseController({
    config: {
      baseUrl: options.baseUrl,
      source: "environment",
      verifyIntervalMs: 300_000,
      refreshAheadMs: 60_000,
      requestTimeoutMs: 5_000,
    },
    store: newStore(options.directory),
    client: options.client,
    deviceName: "合成验收机",
    platform: "win32-x64",
    onLog: event => logs.push(event),
  });
}

function fakeAccessToken(index: number) {
  return `evat_${`syntheticaccess${index}`.padEnd(43, "a").slice(0, 43)}`;
}

function fakeRefreshToken(index: number) {
  return `evrt_${`syntheticrefresh${index}`.padEnd(43, "r").slice(0, 43)}`;
}

function sessionBundle(index: number, userName: string) {
  return {
    accessToken: fakeAccessToken(index),
    accessTokenExpiresAt: Date.now() + 900_000,
    refreshToken: fakeRefreshToken(index),
    refreshTokenExpiresAt: Date.now() + 30 * dayMs,
    sessionExpiresAt: Date.now() + 90 * dayMs,
    status: {
      authorized: true as const,
      user: { id: "user-1", userName, status: "active" },
      tenant: { id: "tenant-1", name: "合成租户" },
      entitlement: { expiresAt: Date.now() + 30 * dayMs },
      device: { id: "device-1", deviceKey: "device-key-0001", name: "合成验收机", platform: "win32-x64", slot: 1, activatedAt: Date.now() },
      session: { expiresAt: Date.now() + 90 * dayMs },
    },
  };
}

// ---------------------------------------------------------------------------
// 1. 信任集：默认并入 Windows 系统根证书存储（不依赖 NODE_USE_SYSTEM_CA）
// ---------------------------------------------------------------------------

test("U3-TLS 修订：授权请求默认把 Windows 系统根证书存储并入 tls.ca，不需要 NODE_USE_SYSTEM_CA", async () => {
  const reader = nodeTls as unknown as { getCACertificates: (type: "default" | "system") => string[] };
  const runtimeDefaults = reader.getCACertificates("default");
  const systemStore = reader.getCACertificates("system");
  assert.ok(runtimeDefaults.length > 0);
  assert.ok(systemStore.length > 0, "本机应能读取 Windows 根证书存储");

  const trusted = loadLicenseTrustedCaCertificates();
  assert.ok(Array.isArray(trusted) && trusted.length > 0, "应能读取受信任根证书列表");
  const trustedSet = new Set(trusted);
  for (const certificate of runtimeDefaults) assert.ok(trustedSet.has(certificate), "必须保留运行时内置根");
  for (const certificate of systemStore) assert.ok(trustedSet.has(certificate), "必须并入 Windows 系统根证书存储");
  assert.ok(trusted.every(certificate => certificate.includes("-----BEGIN CERTIFICATE-----")));

  const seen: Array<{ ca?: string[] }> = [];
  const client = createLicenseApiClient({
    baseUrl: "https://127.0.0.1:1",
    fetchImpl: (async (_url: string, init?: any) => {
      seen.push({ ca: init?.tls?.ca });
      return new Response(JSON.stringify({ code: 401, errorCode: "ACCESS_TOKEN_INVALID", data: null, message: "访问令牌无效" }), { status: 401 });
    }) as unknown as typeof fetch,
  });
  const result = await client.verify("evat_" + "x".repeat(43));
  assert.equal(result.ok, false);
  assert.equal(seen.length, 1);
  assert.deepEqual(seen[0]!.ca, trusted, "授权请求必须携带合并后的 tls.ca");
});

test("U3-TLS 修订：显式受信任根可完成真实回环 HTTPS 登录；未受信任的证书归类为 certificate 而非 network", async () => {
  const service = await startHttpsService();
  try {
    const tenantId = await createTenant(service);
    await createUser(service, tenantId, "tls-trust-user");

    // 显式给出一次性测试 CA：握手成功，能走完真实 U2 登录。
    const trustedDirectory = await mkdtemp(join(root, "credentials-trusted-"));
    const trustedClient = createLicenseApiClient({ baseUrl: service.base, timeoutMs: 5_000, trustedCaCertificates: [tlsKit.caPem] });
    const trusted = createController({ baseUrl: service.base, directory: trustedDirectory, client: trustedClient });
    trusted.start();
    try {
      const authorized = await trusted.login("tls-trust-user", defaultPassword);
      assert.equal(authorized.state, "AUTHORIZED");
      assert.equal(authorized.reason, "NONE");
      assert.equal(authorized.userName, "tls-trust-user");
    } finally {
      trusted.stop();
    }

    // 缺省信任集（运行时内置根 + Windows 系统根存储）：一次性测试 CA 不在其中 → 证书校验失败。
    const untrustedDirectory = await mkdtemp(join(root, "credentials-untrusted-"));
    const untrustedClient = createLicenseApiClient({ baseUrl: service.base, timeoutMs: 5_000 });
    const untrusted = createController({ baseUrl: service.base, directory: untrustedDirectory, client: untrustedClient });
    untrusted.start();
    try {
      const snapshot = await untrusted.login("tls-trust-user", defaultPassword);
      assert.equal(snapshot.state, "UNAUTHENTICATED");
      assert.equal(snapshot.reason, "CERTIFICATE_UNTRUSTED");
      assert.equal(snapshot.message, licenseReasonMessage("CERTIFICATE_UNTRUSTED"));
      assert.match(snapshot.message, /根证书/);
      assert.equal(JSON.stringify(snapshot).includes("UNABLE_TO_VERIFY_LEAF_SIGNATURE"), false, "快照不包含底层 TLS 错误细节");

      const raw = await untrustedClient.login({ userName: "tls-trust-user", password: defaultPassword, deviceKey: "synthetic-device-0001" });
      assert.equal(raw.ok, false);
      if (!raw.ok) {
        assert.equal(raw.error.kind, "certificate");
        assert.equal(raw.error.tlsCode, "UNABLE_TO_VERIFY_LEAF_SIGNATURE");
      }
    } finally {
      untrusted.stop();
    }
  } finally {
    await service.close();
  }
});

// ---------------------------------------------------------------------------
// 2. 会话验证遇到证书失败：进入可恢复的 RESTRICTED / CERTIFICATE_UNTRUSTED
// ---------------------------------------------------------------------------

test("U3-TLS 修订：已登录后验证遇到证书失败进入 RESTRICTED / CERTIFICATE_UNTRUSTED，服务端恢复后重新验证可恢复", async () => {
  const directory = await mkdtemp(join(root, "credentials-session-"));
  const logs: string[] = [];
  const state = { certificate: true };
  const client: ApiClient = {
    login: async () => ({ ok: true, value: sessionBundle(1, "tls-session-user") }),
    verify: async () => state.certificate
      ? { ok: false, error: { kind: "certificate", tlsCode: "CERT_HAS_EXPIRED" } }
      : { ok: true, value: { status: sessionBundle(1, "tls-session-user").status, accessTokenExpiresAt: Date.now() + 900_000 } },
    refresh: async () => ({ ok: false, error: { kind: "certificate", tlsCode: "CERT_HAS_EXPIRED" } }),
    logout: async () => ({ ok: true, value: { loggedOut: true } }),
    listDevices: async () => ({ ok: true, value: { devices: [], activeCount: 0, maxDevices: 2 } }),
    revokeDevice: async () => ({ ok: false, error: { kind: "http", status: 404, errorCode: "DEVICE_NOT_FOUND" } }),
  };
  const controller = createController({ baseUrl: "https://127.0.0.1:1", directory, client, logs });
  controller.start();
  try {
    const authorized = await controller.login("tls-session-user", defaultPassword);
    assert.equal(authorized.state, "AUTHORIZED");

    const failed = await controller.verifyNow();
    assert.equal(failed.state, "RESTRICTED");
    assert.equal(failed.reason, "CERTIFICATE_UNTRUSTED");
    assert.equal(failed.message, licenseReasonMessage("CERTIFICATE_UNTRUSTED"));
    assert.equal(controller.authorizeProtectedOperation().allowed, false);
    assert.ok(logs.some(line => line.includes("授权验证失败：certificate/CERT_HAS_EXPIRED")), "失败日志只记录脱敏错误码");

    state.certificate = false;
    const recovered = await controller.verifyNow();
    assert.equal(recovered.state, "AUTHORIZED");
    assert.equal(recovered.reason, "NONE");
    assert.equal(controller.authorizeProtectedOperation().allowed, true);
  } finally {
    controller.stop();
  }
});
