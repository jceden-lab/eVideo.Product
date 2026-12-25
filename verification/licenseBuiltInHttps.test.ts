import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { networkInterfaces, tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { connect as tlsConnect } from "node:tls";

import { generateTestCertificates } from "./licenseTlsTestKit.ts";

/**
 * EVIDEO-V2-U5-L3A（D-RR-23）：授权服务内置 HTTPS 最小实现验证。
 * 只使用系统临时目录、一次性自建测试 CA/证书（SAN 仅 127.0.0.1）与回环 HTTPS/HTTP；
 * 不监听任何 LAN 地址、不连接真实内测数据库、不调用真实模型、不安装证书、不改防火墙。
 */

const projectRoot = resolve(import.meta.dirname, "..");
const root = await mkdtemp(join(tmpdir(), "evideo-verify-u5-l3a-"));
const tlsKit = await generateTestCertificates(join(root, "tls"));
const expressModule = await import("../product/apps/licenseServer/node_modules/express/index.js");
const express = (expressModule.default ?? expressModule) as any;

const {
  loadConfig,
  resolveLicenseTlsConfig,
  isRfc1918Ipv4Literal,
  licenseTlsFileMaxBytes,
} = await import("../product/apps/licenseServer/src/config.ts");
const { createLicenseApp } = await import("../product/apps/licenseServer/src/app.ts");
const { createAdminRoutes } = await import("../product/apps/licenseServer/src/routes/admin.ts");
const { openLicenseDatabase } = await import("../product/apps/licenseServer/src/db/client.ts");
const { createLicenseServer, licenseTlsMinimumVersion } = await import("../product/apps/licenseServer/src/server.ts");
const { isLocalAdminClientAddress } = await import("../product/apps/licenseServer/src/lib/localClient.ts");

const defaultPassword = "Synthetic-Passw0rd!2026";
const dayMs = 24 * 60 * 60 * 1000;
const syntheticLanHost = "192.168.10.20";

afterAll(async () => {
  const resolvedRoot = resolve(root);
  if (!resolvedRoot.startsWith(`${resolve(tmpdir())}${sep}`) || !resolvedRoot.includes("evideo-verify-")) {
    throw new Error("测试清理路径越界");
  }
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

function tlsEnv(extra: Record<string, string> = {}): Record<string, string> {
  return {
    EV_LICENSE_TLS_CERT_FILE: tlsKit.serverCertPath,
    EV_LICENSE_TLS_KEY_FILE: tlsKit.serverKeyPath,
    ...extra,
  };
}

let serviceCounter = 0;

async function startHttpsService(extraEnv: Record<string, string> = {}) {
  const dataDirectory = await mkdtemp(join(root, `https-${++serviceCounter}-`));
  const adminToken = randomBytes(32).toString("hex");
  const config = loadConfig({
    EV_LICENSE_ADMIN_TOKEN: adminToken,
    ...tlsEnv(extraEnv),
  }, dataDirectory);
  assert.ok(config.tls, "测试服务必须启用 TLS");
  const database = openLicenseDatabase(config.dataDirectory);
  const app = createLicenseApp({ config, database });
  const server = createLicenseServer(app, config);
  await new Promise<void>((resolvePromise, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolvePromise());
  });
  const port = (server.address() as { port: number }).port;
  return {
    app,
    port,
    adminToken,
    dataDirectory,
    base: `https://127.0.0.1:${port}`,
    close: async () => {
      try { (server as any).closeAllConnections?.(); } catch { /* 忽略 */ }
      await new Promise<void>(resolvePromise => server.close(() => resolvePromise()));
      database.client.close();
    },
  };
}

async function request(base: string, path: string, options: { method?: string; token?: string; body?: unknown } = {}) {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.token) headers.authorization = `Bearer ${options.token}`;
  const response = await fetch(`${base}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    tls: { ca: tlsKit.caPem },
  } as any);
  const text = await response.text();
  let body: any;
  try { body = JSON.parse(text); } catch { body = { raw: text }; }
  return { status: response.status, body };
}

test("U5-L3A 配置：未启用 TLS 的既有模式保持不变，internal-test 仍只允许回环 127.0.0.1:8092", () => {
  const adminToken = randomBytes(32).toString("hex");
  const dataDirectory = join(root, "config-legacy");
  const config = loadConfig({ EV_LICENSE_ENVIRONMENT: "internal-test", EV_LICENSE_ADMIN_TOKEN: adminToken }, dataDirectory);
  assert.equal(config.environment, "internal-test");
  assert.equal(config.host, "127.0.0.1");
  assert.equal(config.port, 8092);
  assert.equal(config.tls, null);

  for (const host of ["0.0.0.0", "192.168.10.20", "10.20.30.40", "::", "localhost"]) {
    assert.throws(
      () => loadConfig({ EV_LICENSE_ENVIRONMENT: "internal-test", EV_LICENSE_HOST: host, EV_LICENSE_ADMIN_TOKEN: adminToken }, dataDirectory),
      /只允许监听 127\.0\.0\.1/u,
      `未配置 TLS 时不得监听 ${host}`,
    );
  }
  assert.throws(
    () => loadConfig({ EV_LICENSE_ENVIRONMENT: "internal-test", EV_LICENSE_PORT: "8443", EV_LICENSE_ADMIN_TOKEN: adminToken }, dataDirectory),
    /只允许监听 8092/u,
  );

  // 生产默认值不受影响：未配置 TLS 时行为与改造前一致。
  const production = loadConfig({ EV_LICENSE_ADMIN_TOKEN: adminToken }, join(root, "config-production"));
  assert.equal(production.environment, "production");
  assert.equal(production.host, "127.0.0.1");
  assert.equal(production.port, 8092);
  assert.equal(production.tls, null);
  assert.equal(loadConfig({ EV_LICENSE_ADMIN_TOKEN: adminToken, EV_LICENSE_PORT: "18092" }, join(root, "config-custom")).port, 18092);
});

test("U5-L3A 配置：TLS 证书与私钥必须成对提供，任一缺失即 fail-closed，不回落明文", () => {
  const adminToken = randomBytes(32).toString("hex");
  const dataDirectory = join(root, "config-pair");
  const base = {
    EV_LICENSE_ENVIRONMENT: "internal-test",
    EV_LICENSE_HOST: syntheticLanHost,
    EV_LICENSE_PORT: "8443",
    EV_LICENSE_ADMIN_TOKEN: adminToken,
  };
  assert.throws(
    () => loadConfig({ ...base, EV_LICENSE_TLS_CERT_FILE: tlsKit.serverCertPath }, dataDirectory),
    /必须同时提供或同时不提供/u,
  );
  assert.throws(
    () => loadConfig({ ...base, EV_LICENSE_TLS_KEY_FILE: tlsKit.serverKeyPath }, dataDirectory),
    /必须同时提供或同时不提供/u,
  );
  // 只有空白字符等同于未配置。
  assert.equal(resolveLicenseTlsConfig({ EV_LICENSE_TLS_CERT_FILE: "", EV_LICENSE_TLS_KEY_FILE: "   " }), null);

  const accepted = loadConfig({ ...base, ...tlsEnv() }, dataDirectory);
  assert.equal(accepted.host, syntheticLanHost);
  assert.equal(accepted.port, 8443);
  assert.equal(accepted.tls?.certFile, resolve(tlsKit.serverCertPath));
  assert.equal(accepted.tls?.keyFile, resolve(tlsKit.serverKeyPath));
});

test("U5-L3A 配置：证书/私钥必须是仓库外绝对路径普通文件，拒绝相对路径、仓库内、目录、符号链接与超限", async () => {
  const adminToken = randomBytes(32).toString("hex");
  const dataDirectory = join(root, "config-paths");
  const base = {
    EV_LICENSE_ENVIRONMENT: "internal-test",
    EV_LICENSE_HOST: syntheticLanHost,
    EV_LICENSE_PORT: "8443",
    EV_LICENSE_ADMIN_TOKEN: adminToken,
  };
  const attempt = (cert: string, key: string) =>
    loadConfig({ ...base, EV_LICENSE_TLS_CERT_FILE: cert, EV_LICENSE_TLS_KEY_FILE: key }, dataDirectory);

  assert.throws(() => attempt("server.pem", tlsKit.serverKeyPath), /必须是绝对路径/u);
  assert.throws(
    () => attempt(join(projectRoot, "product", "apps", "licenseServer", "package.json"), tlsKit.serverKeyPath),
    /必须指向仓库外的文件/u,
  );
  assert.throws(
    () => attempt(join(projectRoot, "docs", "release", "eVideoV2ReleaseReadinessInventory.md"), tlsKit.serverKeyPath),
    /必须指向仓库外的文件/u,
  );
  assert.throws(() => attempt(tlsKit.directory, tlsKit.serverKeyPath), /必须指向普通文件/u);
  const symlinkPath = join(tlsKit.directory, "server-link.pem");
  await symlink(tlsKit.serverCertPath, symlinkPath);
  assert.throws(() => attempt(symlinkPath, tlsKit.serverKeyPath), /不得指向符号链接或目录联接/u);
  assert.throws(() => attempt(join(root, "missing-cert.pem"), tlsKit.serverKeyPath), /不存在或无法访问/u);
  const emptyFile = join(tlsKit.directory, "empty.pem");
  await writeFile(emptyFile, "");
  assert.throws(() => attempt(emptyFile, tlsKit.serverKeyPath), /为空/u);
  const oversizedFile = join(tlsKit.directory, "oversized.pem");
  await writeFile(oversizedFile, Buffer.alloc(licenseTlsFileMaxBytes + 1, 0x41));
  assert.throws(() => attempt(oversizedFile, tlsKit.serverKeyPath), /超过大小上限/u);
  assert.throws(() => attempt(tlsKit.serverCertPath, tlsKit.serverCertPath), /不能指向同一个文件/u);
  assert.throws(() => attempt("\\\\server\\share\\server.pem", tlsKit.serverKeyPath), /不能指向设备路径或网络共享路径/u);
  assert.throws(() => attempt("\\\\?\\C:\\certs\\server.pem", tlsKit.serverKeyPath), /不能指向设备路径或网络共享路径/u);

  // 错误信息不回显敏感路径或证书内容。
  try {
    attempt(join(root, "secret-certs-directory", "private-key.pem"), tlsKit.serverKeyPath);
    assert.fail("应当拒绝");
  } catch (error) {
    const message = (error as Error).message;
    assert.equal(message.includes("secret-certs-directory"), false);
    assert.equal(message.includes("PRIVATE KEY"), false);
    assert.equal(message.includes(tlsKit.serverKeyPem.slice(30, 60)), false);
  }
});

test("U5-L3A 配置：internal-test 启用 TLS 只允许回环或 RFC1918 LAN IPv4 与 1024-65535 非 8092 端口", () => {
  const adminToken = randomBytes(32).toString("hex");
  const dataDirectory = join(root, "config-matrix");
  const build = (host: string, port: string) => ({
    EV_LICENSE_ENVIRONMENT: "internal-test",
    EV_LICENSE_HOST: host,
    EV_LICENSE_PORT: port,
    EV_LICENSE_ADMIN_TOKEN: adminToken,
    ...tlsEnv(),
  });

  for (const host of ["127.0.0.1", "192.168.10.20", "10.20.30.40", "172.16.0.1", "172.31.255.254", "192.168.0.1"]) {
    assert.equal(loadConfig(build(host, "8443"), dataDirectory).host, host, `应允许 ${host}`);
  }
  assert.equal(isRfc1918Ipv4Literal("192.168.10.20"), true);
  assert.equal(isRfc1918Ipv4Literal("172.32.0.1"), false);
  assert.equal(isRfc1918Ipv4Literal("192.168.010.20"), false);
  for (const host of [
    "0.0.0.0", "::", "::1", "8.8.8.8", "169.254.10.20", "100.64.0.1", "172.32.0.1", "172.15.0.1",
    "11.0.0.1", "localhost", "license.internal-test.invalid", "192.168.10", "192.168.10.256", "192.168.010.20",
  ]) {
    assert.throws(() => loadConfig(build(host, "8443"), dataDirectory), /只允许监听 127\.0\.0\.1 或 RFC1918/u, `应拒绝 ${host}`);
  }
  for (const port of ["1024", "8443", "9443", "65535"]) {
    assert.equal(loadConfig(build(syntheticLanHost, port), dataDirectory).port, Number(port));
  }
  for (const port of ["8092", "1023", "443", "80"]) {
    assert.throws(() => loadConfig(build(syntheticLanHost, port), dataDirectory), /端口必须在 1024-65535 之间且不得使用 8092/u, `应拒绝端口 ${port}`);
  }
  for (const port of ["0", "65536"]) {
    assert.throws(() => loadConfig(build(syntheticLanHost, port), dataDirectory), /授权服务配置无效/u);
  }

  // TLS 模式下数据目录约束仍然生效。
  assert.throws(
    () => loadConfig(build(syntheticLanHost, "8443"), join(projectRoot, "product", "apps", "licenseServer", "data")),
    /不得位于仓库内/u,
  );

  // production 允许 TLS（默认仍为回环），不改变既有默认行为。
  const productionTls = loadConfig(
    { EV_LICENSE_ADMIN_TOKEN: adminToken, ...tlsEnv() },
    join(root, "config-production-tls"),
  );
  assert.equal(productionTls.host, "127.0.0.1");
  assert.equal(productionTls.tls?.certFile, resolve(tlsKit.serverCertPath));
});

test("U5-L3A HTTPS：内置 HTTPS 握手成功，明文 HTTP 与 TLS 1.1 被拒绝，不受信任证书被客户端拒绝", async () => {
  const service = await startHttpsService();
  try {
    const trusted = await fetch(`${service.base}/api/license/health`, { tls: { ca: tlsKit.caPem } } as any);
    assert.equal(trusted.status, 200);
    assert.equal((await trusted.json() as any).data.status, "ok");

    // 不受信任证书：默认 TLS 校验直接失败，无法被静默接受。
    await assert.rejects(fetch(`${service.base}/api/license/health`));
    await assert.rejects(fetch(`${service.base}/api/license/health`, { tls: { ca: tlsKit.otherCaPem } } as any));

    // 明文 HTTP 打到 TLS 端口失败（无协议降级）。
    await assert.rejects(fetch(`http://127.0.0.1:${service.port}/api/license/health`));

    const attempt = (options: Record<string, unknown>) =>
      new Promise<string>(resolvePromise => {
        const socket = tlsConnect({ host: "127.0.0.1", port: service.port, ca: tlsKit.caPem, ...options } as any);
        const timer = setTimeout(() => { socket.destroy(); resolvePromise("TIMEOUT"); }, 5000);
        socket.once("secureConnect", () => {
          clearTimeout(timer);
          const protocol = socket.getProtocol();
          socket.destroy();
          resolvePromise(`OK:${protocol}`);
        });
        socket.once("error", error => {
          clearTimeout(timer);
          socket.destroy();
          resolvePromise(`ERR:${(error as Error).message}`);
        });
      });

    const tls11 = await attempt({ minVersion: "TLSv1", maxVersion: "TLSv1.1" });
    assert.match(tls11, /^ERR:/u, "TLS 1.1 客户端应被服务端拒绝");
    const tls12 = await attempt({ minVersion: "TLSv1.2" });
    assert.match(tls12, /^OK:TLSv1\.[23]$/u);
    assert.equal(licenseTlsMinimumVersion, "TLSv1.2");
  } finally {
    await service.close();
  }
});

test("U5-L3A HTTPS：request.ip 反映真实 TCP 对端，伪造转发头不能绕过登录 IP 限流", async () => {
  const adminToken = randomBytes(32).toString("hex");
  const dataDirectory = await mkdtemp(join(root, "https-peer-"));
  const config = loadConfig({ EV_LICENSE_ADMIN_TOKEN: adminToken, ...tlsEnv() }, dataDirectory);
  assert.equal(config.tls !== null, true);

  // 探针：同一 createLicenseServer 工厂 + 极简 Express 应用，观察 Express 看到的对端信息。
  const probeApp = express();
  probeApp.get("/probe", (req: any, res: any) => {
    res.json({ ip: req.ip, remoteAddress: req.socket.remoteAddress, encrypted: Boolean(req.socket.encrypted) });
  });
  const probeServer = createLicenseServer(probeApp, config);
  await new Promise<void>((resolvePromise, reject) => {
    probeServer.once("error", reject);
    probeServer.listen(0, "127.0.0.1", () => resolvePromise());
  });
  const probePort = (probeServer.address() as { port: number }).port;
  try {
    const response = await fetch(`https://127.0.0.1:${probePort}/probe`, {
      tls: { ca: tlsKit.caPem },
      headers: {
        "x-forwarded-for": "203.0.113.9",
        "x-real-ip": "203.0.113.9",
        forwarded: "for=203.0.113.9",
      },
    } as any);
    const observed = await response.json() as any;
    assert.equal(observed.ip, "127.0.0.1");
    assert.equal(observed.remoteAddress, "127.0.0.1");
    assert.equal(observed.encrypted, true);
  } finally {
    await new Promise<void>(resolvePromise => probeServer.close(() => resolvePromise()));
  }

  // 真实应用：轮换伪造转发头不能重置限流桶（限流键是真实 TCP 对端）。
  const service = await startHttpsService({ EV_LICENSE_LOGIN_RATE_LIMIT: "2", EV_LICENSE_LOGIN_RATE_WINDOW_SECONDS: "60" });
  try {
    assert.equal(service.app.get("trust proxy"), false, "TLS 模式下 trust proxy 仍必须保持关闭");
    for (let index = 1; index <= 2; index++) {
      const response = await fetch(`${service.base}/api/license/auth/login`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": `203.0.113.${index}`,
          "x-real-ip": `203.0.113.${index}`,
          forwarded: `for=203.0.113.${index}`,
        },
        body: "{}",
        tls: { ca: tlsKit.caPem },
      } as any);
      assert.equal(response.status, 400, "前两次由同一真实对端进入，应通过限流后因请求体无效返回 400");
    }
    const limited = await fetch(`${service.base}/api/license/auth/login`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "203.0.113.99",
        "x-real-ip": "203.0.113.99",
        forwarded: "for=203.0.113.99",
      },
      body: "{}",
      tls: { ca: tlsKit.caPem },
    } as any);
    assert.equal(limited.status, 429);
    assert.equal((await limited.json() as any).errorCode, "TOO_MANY_REQUESTS");
  } finally {
    await service.close();
  }
});

test("U5-L3A HTTPS：TLS 下管理员接口、用户登录、设备激活与授权验证流程不受影响", async () => {
  const service = await startHttpsService();
  try {
    const tenant = await request(service.base, "/api/license/admin/tenants", {
      method: "POST", token: service.adminToken, body: { name: "合成内测租户" },
    });
    assert.equal(tenant.status, 200);
    const tenantId = tenant.body.data.tenant.id as string;
    const user = await request(service.base, "/api/license/admin/users", {
      method: "POST",
      token: service.adminToken,
      body: { tenantId, userName: "tls-user", password: defaultPassword, entitlementExpiresAt: Date.now() + 30 * dayMs },
    });
    assert.equal(user.status, 200);
    const userId = user.body.data.user.id as string;

    const login = (deviceKey: string) => request(service.base, "/api/license/auth/login", {
      method: "POST", body: { userName: "tls-user", password: defaultPassword, deviceKey },
    });
    const first = await login("tls-device-1");
    const second = await login("tls-device-2");
    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    assert.equal(first.body.data.status.device.slot, 1);
    assert.equal(second.body.data.status.device.slot, 2);
    const third = await login("tls-device-3");
    assert.equal(third.status, 403);
    assert.equal(third.body.errorCode, "DEVICE_LIMIT_REACHED");

    const verify = await request(service.base, "/api/license/auth/verify", { token: first.body.data.accessToken });
    assert.equal(verify.status, 200);
    assert.equal(verify.body.data.status.authorized, true);
    const devices = await request(service.base, "/api/license/devices", { token: first.body.data.accessToken });
    assert.equal(devices.status, 200);
    assert.equal(devices.body.data.activeCount, 2);

    const refreshed = await request(service.base, "/api/license/auth/refresh", {
      method: "POST", body: { refreshToken: first.body.data.refreshToken },
    });
    assert.equal(refreshed.status, 200);
    const logout = await request(service.base, "/api/license/auth/logout", {
      method: "POST", body: { refreshToken: refreshed.body.data.refreshToken },
    });
    assert.equal(logout.status, 200);
    assert.equal((await request(service.base, "/api/license/auth/verify", { token: refreshed.body.data.accessToken })).status, 401);

    const disabled = await request(service.base, "/api/license/admin/users/disable", {
      method: "POST", token: service.adminToken, body: { userId },
    });
    assert.equal(disabled.status, 200);
    assert.equal((await request(service.base, "/api/license/auth/verify", { token: second.body.data.accessToken })).body.errorCode, "USER_DISABLED");
  } finally {
    await service.close();
  }
});

test("U5-L3A 管理路由：仅回环或本机监听地址可访问，LAN 来源一律 404，本机仍需 Bearer 认证", async () => {
  const allowed = ["127.0.0.1", "127.0.0.2", "127.255.255.254", "::1", "0:0:0:0:0:0:0:1", "::ffff:127.0.0.1", "::ffff:7f00:1", "[::1]", " 127.0.0.1 "];
  for (const address of allowed) assert.equal(isLocalAdminClientAddress(address), true, `应放行 ${address}`);
  const denied = [
    "192.168.10.20", "10.0.0.5", "172.16.0.9", "8.8.8.8", "::ffff:192.168.10.20", "::ffff:8.8.8.8",
    "::ffff:0a00:0005", "fe80::1", "::", "0.0.0.0", "", "unknown", "not-an-ip", "127.0.0.1.5", undefined,
  ];
  for (const address of denied) assert.equal(isLocalAdminClientAddress(address as any), false, `应拒绝 ${String(address)}`);
  // 负责人本机直连本实例监听的 LAN 地址时，对端就是该地址本身。
  assert.equal(isLocalAdminClientAddress(syntheticLanHost, syntheticLanHost), true);
  assert.equal(isLocalAdminClientAddress("192.168.10.21", syntheticLanHost), false);
  // 本机网络接口地址（若存在）视为本机来源。
  const localIpv4 = Object.values(networkInterfaces()).flat().find(entry => entry && entry.family === "IPv4" && !entry.internal)?.address;
  if (localIpv4) assert.equal(isLocalAdminClientAddress(localIpv4), true);

  const adminToken = randomBytes(32).toString("hex");
  const dataDirectory = await mkdtemp(join(root, "admin-guard-"));
  const config = loadConfig({ EV_LICENSE_ADMIN_TOKEN: adminToken }, dataDirectory);
  const database = openLicenseDatabase(config.dataDirectory);
  // 仅测试用的对端地址注入中间件：真实运行路径不读取任何请求头来决定来源。
  const app = express();
  app.use((req: any, _res: any, next: any) => {
    const fake = req.headers["x-test-remote-address"];
    if (typeof fake === "string" && fake.length > 0) {
      Object.defineProperty(req.socket, "remoteAddress", { value: fake, configurable: true });
    }
    next();
  });
  app.use(express.json({ limit: "16kb" }));
  app.use("/api/license/admin", createAdminRoutes({ config, database }));
  app.use((_req: any, res: any) => res.status(404).json({ code: 404, errorCode: "NOT_FOUND", data: null, message: "接口不存在" }));
  app.use((error: any, _req: any, res: any, _next: any) => {
    const status = error?.status ?? 500;
    res.status(status).json({ code: status, errorCode: error?.errorCode ?? "INTERNAL_ERROR", data: null, message: error?.message ?? "内部错误" });
  });
  const server = createLicenseServer(app, config);
  await new Promise<void>((resolvePromise, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolvePromise());
  });
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const call = async (path: string, headers: Record<string, string>, token?: string, init: { method?: string; body?: unknown } = {}) => {
    const mergedHeaders: Record<string, string> = { ...headers };
    if (init.body !== undefined) mergedHeaders["content-type"] = "application/json";
    if (token) mergedHeaders.authorization = `Bearer ${token}`;
    const response = await fetch(`${base}${path}`, {
      method: init.method ?? "GET",
      headers: mergedHeaders,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
    return { status: response.status, body: await response.json() as any };
  };
  try {
    // 本机回环：无 Bearer 仍被 401 拒绝。
    const anonymous = await call("/api/license/admin/users/devices?userId=synthetic-user", {});
    assert.equal(anonymous.status, 401);
    assert.equal(anonymous.body.errorCode, "ADMIN_UNAUTHORIZED");
    // 本机回环：有效管理员凭据仍可创建租户/账号并查询设备（即使带伪造 LAN 转发头，也只看真实对端）。
    const createdTenant = await call("/api/license/admin/tenants", { "x-forwarded-for": "203.0.113.50", forwarded: "for=203.0.113.50" }, adminToken, { method: "POST", body: { name: "合成管理租户" } });
    assert.equal(createdTenant.status, 200);
    const tenantId = createdTenant.body.data.tenant.id as string;
    const createdUser = await call("/api/license/admin/users", { "content-type": "application/json" }, adminToken, {
      method: "POST",
      body: { tenantId, userName: "admin-guard-user", password: defaultPassword, entitlementExpiresAt: Date.now() + 30 * dayMs },
    });
    assert.equal(createdUser.status, 200);
    const localAdmin = await call(`/api/license/admin/users/devices?userId=${createdUser.body.data.user.id}`, {}, adminToken);
    assert.equal(localAdmin.status, 200);
    // LAN 来源：即使带有效管理员凭据也 404，且与未知路由不可区分。
    const lan = await call(`/api/license/admin/users/devices?userId=${createdUser.body.data.user.id}`, { "x-test-remote-address": "203.0.113.50" }, adminToken);
    assert.equal(lan.status, 404);
    assert.equal(lan.body.errorCode, "NOT_FOUND");
    // LAN 来源伪造 X-Forwarded-For / Forwarded / X-Real-IP 为回环地址仍被拒绝。
    const lanForged = await call(`/api/license/admin/users/devices?userId=${createdUser.body.data.user.id}`, {
      "x-test-remote-address": "203.0.113.50",
      "x-forwarded-for": "127.0.0.1",
      "x-real-ip": "127.0.0.1",
      forwarded: "for=127.0.0.1",
    }, adminToken);
    assert.equal(lanForged.status, 404);
    // IPv4-mapped IPv6 形式的 LAN 对端同样被拒绝。
    const lanMapped = await call(`/api/license/admin/users/devices?userId=${createdUser.body.data.user.id}`, { "x-test-remote-address": "::ffff:203.0.113.50" }, adminToken);
    assert.equal(lanMapped.status, 404);
    // 管理写入路径同样被拒绝且无副作用（未创建新租户）。
    const lanWrite = await call("/api/license/admin/tenants", {
      "content-type": "application/json",
      "x-test-remote-address": "203.0.113.50",
    }, adminToken, { method: "POST", body: { name: "不应创建的租户" } });
    assert.equal(lanWrite.status, 404);
    const tenants = database.client.query<{ total: number }, []>(`SELECT COUNT(*) AS "total" FROM "licenseTenant"`).all();
    assert.equal(tenants[0].total, 1);
  } finally {
    try { (server as any).closeAllConnections?.(); } catch { /* 忽略 */ }
    await new Promise<void>(resolvePromise => server.close(() => resolvePromise()));
    database.client.close();
  }
});

test("U5-L3A 源码守卫：来源限制只读真实 socket 对端，TLS 最低 1.2，启动日志不输出证书路径", async () => {
  const sourceRoot = join(projectRoot, "product", "apps", "licenseServer", "src");
  const localClientSource = await readFile(join(sourceRoot, "lib", "localClient.ts"), "utf8");
  assert.match(localClientSource, /request\.socket\.remoteAddress/u);
  assert.equal(/request\.headers/u.test(localClientSource), false, "来源限制不得读取请求头");
  assert.equal(/request\.ip\b/u.test(localClientSource), false, "来源限制不得依赖可被 trust proxy 影响的 request.ip");
  const adminSource = await readFile(join(sourceRoot, "routes", "admin.ts"), "utf8");
  assert.match(adminSource, /router\.use\(createLocalAdminGuard\(context\.config\.host\)\);/u);
  assert.match(adminSource, /requireAdminToken\(request, context\.config\.adminToken\)/u);
  const serverSource = await readFile(join(sourceRoot, "server.ts"), "utf8");
  assert.match(serverSource, /minVersion: licenseTlsMinimumVersion/u);
  assert.match(serverSource, /createHttpsServer/u);
  const indexSource = await readFile(join(sourceRoot, "index.ts"), "utf8");
  assert.equal(indexSource.includes("certFile"), false, "启动日志/入口不得引用证书路径");
  assert.equal(indexSource.includes("keyFile"), false, "启动日志/入口不得引用私钥路径");
  assert.match(indexSource, /传输层：内置 HTTPS 已启用（最低 TLS 1\.2）/u);
  const appSource = await readFile(join(sourceRoot, "app.ts"), "utf8");
  assert.equal(appSource.includes("trust proxy"), false, "trust proxy 必须保持未设置");
});
