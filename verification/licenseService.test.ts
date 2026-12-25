import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { Database } from "bun:sqlite";

/**
 * EVIDEO-V2-U2 中央授权服务自动化验证。
 * 仅使用系统临时目录、合成账号/设备数据与本机回环 HTTP；不读取正式用户数据、不访问公网、不调用真实模型。
 */

const projectRoot = resolve(import.meta.dirname, "..");
const root = await mkdtemp(join(tmpdir(), "evideo-verify-u2-license-service-test-"));
const { createLicenseApp } = await import("../toonflow/apps/licenseServer/src/app.ts");
const { loadConfig } = await import("../toonflow/apps/licenseServer/src/config.ts");
const { openLicenseDatabase } = await import("../toonflow/apps/licenseServer/src/db/client.ts");
const { appliedLicenseMigrationVersions, licenseMigrations, runLicenseMigrations } = await import("../toonflow/apps/licenseServer/src/db/migrate.ts");

const defaultPassword = "Synthetic-Passw0rd!2026";
const dayMs = 24 * 60 * 60 * 1000;

interface ServiceOptions {
  env?: Record<string, string>;
}

interface Service {
  base: string;
  adminToken: string;
  dataDirectory: string;
  dbFile: string;
  close(): Promise<void>;
}

interface RequestOptions {
  method?: string;
  token?: string;
  body?: unknown;
}

async function request(base: string, path: string, options: RequestOptions = {}) {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.token) headers.authorization = `Bearer ${options.token}`;
  const response = await fetch(`${base}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  let body: any;
  try { body = JSON.parse(text); } catch { body = { raw: text }; }
  return { status: response.status, body, headers: response.headers };
}

let serviceCount = 0;

async function startService(options: ServiceOptions = {}): Promise<Service> {
  const dataDirectory = await mkdtemp(join(root, `case-${++serviceCount}-`));
  const adminToken = options.env?.EV_LICENSE_ADMIN_TOKEN ?? randomBytes(32).toString("hex");
  const config = loadConfig({ EV_LICENSE_ADMIN_TOKEN: adminToken, ...options.env }, dataDirectory);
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
    dbFile: join(dataDirectory, "license.sqlite"),
    close: async () => {
      await new Promise<void>(resolvePromise => server.close(() => resolvePromise()));
      database.client.close();
    },
  };
}

async function withService<T>(run: (service: Service) => Promise<T>, options: ServiceOptions = {}): Promise<T> {
  const service = await startService(options);
  try {
    return await run(service);
  } finally {
    await service.close();
  }
}

function queryRows<T = any>(dbFile: string, sqlText: string, ...params: any[]): T[] {
  const client = new Database(dbFile, { readonly: true });
  try {
    return client.query(sqlText).all(...params) as T[];
  } finally {
    client.close();
  }
}

async function createTenant(service: Service, name = "合成租户") {
  const result = await request(service.base, "/api/license/admin/tenants", { method: "POST", token: service.adminToken, body: { name } });
  assert.equal(result.status, 200);
  return result.body.data.tenant.id as string;
}

async function createUser(service: Service, tenantId: string, userName: string, password = defaultPassword, expiresAt = Date.now() + 30 * dayMs) {
  const result = await request(service.base, "/api/license/admin/users", {
    method: "POST",
    token: service.adminToken,
    body: { tenantId, userName, password, entitlementExpiresAt: expiresAt },
  });
  assert.equal(result.status, 200);
  return result.body.data.user.id as string;
}

async function login(service: Service, userName: string, deviceKey: string, password = defaultPassword, extra: Record<string, unknown> = {}) {
  return request(service.base, "/api/license/auth/login", { method: "POST", body: { userName, password, deviceKey, ...extra } });
}

async function verify(service: Service, accessToken: string) {
  return request(service.base, "/api/license/auth/verify", { token: accessToken });
}

afterAll(async () => {
  const resolvedRoot = resolve(root);
  if (!resolvedRoot.startsWith(`${resolve(tmpdir())}${sep}`) || !resolvedRoot.includes("evideo-verify-")) throw new Error("测试清理路径越界");
  // ACT: Bun 1.4.4 的 bun:sqlite 在 drizzle 缓存预编译语句时，close() 后要等语句对象被回收才释放文件句柄（Windows）。
  // 生产进程常驻不受影响；测试清理前先触发 GC 再删除本次临时目录。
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

test("数据模型：一个用户只属于一个租户，一个租户可以有多个账号", async () => {
  await withService(async service => {
    const tenantA = await createTenant(service, "租户甲");
    const tenantB = await createTenant(service, "租户乙");
    const userA1 = await createUser(service, tenantA, "jia-one");
    const userA2 = await createUser(service, tenantA, "jia-two");
    const userB1 = await createUser(service, tenantB, "yi-one");
    const users = queryRows<{ id: string; tenantId: string }>(service.dbFile, `SELECT "id", "tenantId" FROM "licenseUser"`);
    assert.equal(users.length, 3);
    assert.equal(users.find(user => user.id === userA1)?.tenantId, tenantA);
    assert.equal(users.find(user => user.id === userA2)?.tenantId, tenantA);
    assert.equal(users.find(user => user.id === userB1)?.tenantId, tenantB);
    const grouped = queryRows<{ tenantId: string; total: number }>(service.dbFile, `SELECT "tenantId", COUNT(*) AS "total" FROM "licenseUser" GROUP BY "tenantId"`);
    assert.equal(grouped.find(row => row.tenantId === tenantA)?.total, 2);
    assert.equal(grouped.find(row => row.tenantId === tenantB)?.total, 1);
    const session = await login(service, "jia-one", "device-a1");
    assert.equal(session.status, 200);
    assert.equal(session.body.data.status.user.id, userA1);
    assert.equal(session.body.data.status.tenant.id, tenantA);
  });
});

test("数据模型：同一租户下不同账号的设备额度互不影响（按账号计，不按租户计）", async () => {
  await withService(async service => {
    const tenant = await createTenant(service);
    await createUser(service, tenant, "quota-one");
    await createUser(service, tenant, "quota-two");
    for (const deviceKey of ["q1-d1", "q1-d2"]) assert.equal((await login(service, "quota-one", deviceKey)).status, 200);
    const rejectedOne = await login(service, "quota-one", "q1-d3");
    assert.equal(rejectedOne.status, 403);
    assert.equal(rejectedOne.body.errorCode, "DEVICE_LIMIT_REACHED");
    for (const deviceKey of ["q2-d1", "q2-d2"]) assert.equal((await login(service, "quota-two", deviceKey)).status, 200);
    const rejectedTwo = await login(service, "quota-two", "q2-d3");
    assert.equal(rejectedTwo.status, 403);
    assert.equal(rejectedTwo.body.errorCode, "DEVICE_LIMIT_REACHED");
    const counts = queryRows<{ userId: string; total: number }>(service.dbFile, `SELECT "userId", COUNT(*) AS "total" FROM "licenseDevice" WHERE "status" = 'active' GROUP BY "userId"`);
    assert.equal(counts.length, 2);
    assert.deepEqual(counts.map(row => row.total).sort(), [2, 2]);
  });
});

test("数据库迁移：版本受控且可重复执行", async () => {
  const directory = await mkdtemp(join(root, "migration-"));
  const database = openLicenseDatabase(directory);
  try {
    assert.deepEqual(appliedLicenseMigrationVersions(database.client), [1]);
    assert.deepEqual(runLicenseMigrations(database.client), []);
    assert.deepEqual(appliedLicenseMigrationVersions(database.client), [1]);
    assert.deepEqual(licenseMigrations.map(migration => migration.version), [1]);
    const tables = database.client.query<{ name: string }, []>(`SELECT "name" FROM sqlite_master WHERE "type" = 'table'`).all().map(row => row.name);
    for (const table of ["licenseTenant", "licenseUser", "licenseEntitlement", "licenseDevice", "licenseSession", "licenseAccessToken", "licenseAuditLog", "licenseSchemaMigration"]) {
      assert.ok(tables.includes(table), `缺少表 ${table}`);
    }
  } finally {
    database.client.close();
  }
  const reopened = openLicenseDatabase(directory);
  try {
    assert.deepEqual(appliedLicenseMigrationVersions(reopened.client), [1]);
  } finally {
    reopened.client.close();
  }
});

test("认证：正常登录成功，数据库只保存令牌哈希", async () => {
  await withService(async service => {
    const tenant = await createTenant(service);
    const userId = await createUser(service, tenant, "login-ok");
    const result = await login(service, "LOGIN-OK", "device-1", defaultPassword, { deviceName: "合成工作站", platform: "win32-x64" });
    assert.equal(result.status, 200);
    const data = result.body.data;
    assert.match(data.accessToken, /^evat_[A-Za-z0-9_-]{43}$/);
    assert.match(data.refreshToken, /^evrt_[A-Za-z0-9_-]{43}$/);
    assert.equal(data.status.authorized, true);
    assert.equal(data.status.user.id, userId);
    assert.equal(data.status.tenant.id, tenant);
    assert.equal(data.status.device.slot, 1);
    assert.equal(data.status.device.name, "合成工作站");
    assert.equal(data.status.device.platform, "win32-x64");
    assert.ok(data.accessTokenExpiresAt > Date.now());
    const serialized = JSON.stringify(result.body);
    assert.equal(serialized.includes("passwordHash"), false);
    assert.equal(serialized.includes("$argon2"), false);
    assert.equal(serialized.includes("refreshTokenHash"), false);

    const sessions = queryRows<{ refreshTokenHash: string }>(service.dbFile, `SELECT "refreshTokenHash" FROM "licenseSession"`);
    assert.equal(sessions.length, 1);
    assert.equal(sessions[0].refreshTokenHash, createHash("sha256").update(data.refreshToken).digest("hex"));
    assert.notEqual(sessions[0].refreshTokenHash, data.refreshToken);
    const tokens = queryRows<{ tokenHash: string }>(service.dbFile, `SELECT "tokenHash" FROM "licenseAccessToken"`);
    assert.equal(tokens[0].tokenHash, createHash("sha256").update(data.accessToken).digest("hex"));
    const users = queryRows<{ passwordHash: string }>(service.dbFile, `SELECT "passwordHash" FROM "licenseUser"`);
    assert.equal(users[0].passwordHash.startsWith("$argon2id$"), true);

    for (const file of ["license.sqlite", "license.sqlite-wal"]) {
      const path = join(service.dataDirectory, file);
      if (!existsSync(path)) continue;
      const bytes = await readFile(path);
      assert.equal(bytes.includes(Buffer.from(data.accessToken)), false, `${file} 不应包含明文 accessToken`);
      assert.equal(bytes.includes(Buffer.from(data.refreshToken)), false, `${file} 不应包含明文 refreshToken`);
      assert.equal(bytes.includes(Buffer.from(defaultPassword)), false, `${file} 不应包含明文密码`);
      assert.equal(bytes.includes(Buffer.from(service.adminToken)), false, `${file} 不应包含管理凭据`);
    }
  });
});

test("认证：错误密码与不存在的账号统一拒绝，不泄露账号是否存在", async () => {
  await withService(async service => {
    const tenant = await createTenant(service);
    await createUser(service, tenant, "wrong-pass");
    const wrong = await login(service, "wrong-pass", "device-1", "Wrong-Passw0rd!x");
    const missing = await login(service, "no-such-user", "device-1", "Wrong-Passw0rd!x");
    assert.equal(wrong.status, 401);
    assert.equal(missing.status, 401);
    assert.equal(wrong.body.errorCode, "INVALID_CREDENTIALS");
    assert.equal(missing.body.errorCode, "INVALID_CREDENTIALS");
    assert.equal(wrong.body.message, missing.body.message);
    assert.equal(wrong.body.data, null);
    assert.equal(JSON.stringify(wrong.body).includes("Wrong-Passw0rd"), false);
  });
});

test("认证：连续失败触发账号锁定，锁定期内正确密码也被拒绝", async () => {
  await withService(async service => {
    const tenant = await createTenant(service);
    await createUser(service, tenant, "lock-me");
    for (let attempt = 1; attempt <= 3; attempt++) {
      const failed = await login(service, "lock-me", "device-1", "Wrong-Passw0rd!x");
      assert.equal(failed.status, 401);
    }
    const locked = await login(service, "lock-me", "device-1");
    assert.equal(locked.status, 429);
    assert.equal(locked.body.errorCode, "ACCOUNT_LOCKED");
    assert.ok(locked.body.data.retryAfterSeconds > 0);
  }, { env: { EV_LICENSE_LOGIN_MAX_FAILURES: "3", EV_LICENSE_LOGIN_LOCK_SECONDS: "60" } });
});

test("授权状态：用户禁用后下一次验证立即拒绝，重新启用后恢复", async () => {
  await withService(async service => {
    const tenant = await createTenant(service);
    const userId = await createUser(service, tenant, "disable-me");
    const session = await login(service, "disable-me", "device-1");
    assert.equal(session.status, 200);
    const accessToken = session.body.data.accessToken;
    const refreshToken = session.body.data.refreshToken;
    assert.equal((await verify(service, accessToken)).status, 200);
    const disable = await request(service.base, "/api/license/admin/users/disable", { method: "POST", token: service.adminToken, body: { userId } });
    assert.equal(disable.status, 200);
    const denied = await verify(service, accessToken);
    assert.equal(denied.status, 403);
    assert.equal(denied.body.errorCode, "USER_DISABLED");
    const refreshDenied = await request(service.base, "/api/license/auth/refresh", { method: "POST", body: { refreshToken } });
    assert.equal(refreshDenied.status, 403);
    assert.equal(refreshDenied.body.errorCode, "USER_DISABLED");
    const loginDenied = await login(service, "disable-me", "device-1");
    assert.equal(loginDenied.status, 403);
    assert.equal(loginDenied.body.errorCode, "USER_DISABLED");
    const enable = await request(service.base, "/api/license/admin/users/enable", { method: "POST", token: service.adminToken, body: { userId } });
    assert.equal(enable.status, 200);
    assert.equal((await verify(service, accessToken)).status, 200);
  });
});

test("授权状态：租户禁用后下一次验证立即拒绝，重新启用后恢复", async () => {
  await withService(async service => {
    const tenant = await createTenant(service);
    await createUser(service, tenant, "tenant-scope");
    const session = await login(service, "tenant-scope", "device-1");
    assert.equal(session.status, 200);
    const accessToken = session.body.data.accessToken;
    const refreshToken = session.body.data.refreshToken;
    const disable = await request(service.base, "/api/license/admin/tenants/disable", { method: "POST", token: service.adminToken, body: { tenantId: tenant } });
    assert.equal(disable.status, 200);
    const denied = await verify(service, accessToken);
    assert.equal(denied.status, 403);
    assert.equal(denied.body.errorCode, "TENANT_DISABLED");
    assert.equal((await request(service.base, "/api/license/auth/refresh", { method: "POST", body: { refreshToken } })).body.errorCode, "TENANT_DISABLED");
    assert.equal((await login(service, "tenant-scope", "device-1")).body.errorCode, "TENANT_DISABLED");
    const enable = await request(service.base, "/api/license/admin/tenants/enable", { method: "POST", token: service.adminToken, body: { tenantId: tenant } });
    assert.equal(enable.status, 200);
    assert.equal((await verify(service, accessToken)).status, 200);
  });
});

test("授权状态：授权到期后下一次验证立即拒绝，管理员手动延期后恢复", async () => {
  await withService(async service => {
    const tenant = await createTenant(service);
    const expiresAt = Date.now() + 1500;
    const userId = await createUser(service, tenant, "expire-me", defaultPassword, expiresAt);
    const session = await login(service, "expire-me", "device-1");
    assert.equal(session.status, 200);
    const accessToken = session.body.data.accessToken;
    const refreshToken = session.body.data.refreshToken;
    assert.equal((await verify(service, accessToken)).status, 200);
    await new Promise(resolvePromise => setTimeout(resolvePromise, Math.max(0, expiresAt - Date.now()) + 150));
    const denied = await verify(service, accessToken);
    assert.equal(denied.status, 403);
    assert.equal(denied.body.errorCode, "ENTITLEMENT_EXPIRED");
    assert.equal((await request(service.base, "/api/license/auth/refresh", { method: "POST", body: { refreshToken } })).body.errorCode, "ENTITLEMENT_EXPIRED");
    assert.equal((await login(service, "expire-me", "device-1")).body.errorCode, "ENTITLEMENT_EXPIRED");
    const earlier = await request(service.base, "/api/license/admin/users/extend", { method: "POST", token: service.adminToken, body: { userId, expiresAt: Date.now() - 1000 } });
    assert.equal(earlier.status, 400);
    assert.equal(earlier.body.errorCode, "INVALID_EXTENSION");
    const extended = await request(service.base, "/api/license/admin/users/extend", { method: "POST", token: service.adminToken, body: { userId, expiresAt: Date.now() + 30 * dayMs } });
    assert.equal(extended.status, 200);
    assert.equal((await verify(service, accessToken)).status, 200);
    assert.equal((await login(service, "expire-me", "device-1")).status, 200);
  });
}, 30000);

test("令牌：无效、伪造和过期的 Access Token 被拒绝，刷新后恢复", async () => {
  await withService(async service => {
    const tenant = await createTenant(service);
    await createUser(service, tenant, "token-check");
    const session = await login(service, "token-check", "device-1");
    assert.equal(session.status, 200);
    const accessToken = session.body.data.accessToken;
    const refreshToken = session.body.data.refreshToken;
    assert.equal((await verify(service, accessToken)).status, 200);
    const garbage = await verify(service, "not-a-token");
    assert.equal(garbage.status, 401);
    assert.equal(garbage.body.errorCode, "ACCESS_TOKEN_INVALID");
    const forged = await verify(service, `evat_${randomBytes(32).toString("base64url")}`);
    assert.equal(forged.status, 401);
    assert.equal(forged.body.errorCode, "ACCESS_TOKEN_INVALID");
    const missing = await request(service.base, "/api/license/auth/verify");
    assert.equal(missing.status, 401);
    assert.equal(missing.body.errorCode, "ACCESS_TOKEN_MISSING");
    await new Promise(resolvePromise => setTimeout(resolvePromise, 1200));
    const expired = await verify(service, accessToken);
    assert.equal(expired.status, 401);
    assert.equal(expired.body.errorCode, "ACCESS_TOKEN_EXPIRED");
    const refreshed = await request(service.base, "/api/license/auth/refresh", { method: "POST", body: { refreshToken } });
    assert.equal(refreshed.status, 200);
    assert.equal((await verify(service, refreshed.body.data.accessToken)).status, 200);
  }, { env: { EV_LICENSE_ACCESS_TTL_SECONDS: "1" } });
}, 30000);

test("令牌：Refresh Token 轮换，旧令牌重复使用会撤销整个会话", async () => {
  await withService(async service => {
    const tenant = await createTenant(service);
    await createUser(service, tenant, "rotate-me");
    const session = await login(service, "rotate-me", "device-1");
    const firstRefresh = session.body.data.refreshToken;
    const rotated = await request(service.base, "/api/license/auth/refresh", { method: "POST", body: { refreshToken: firstRefresh } });
    assert.equal(rotated.status, 200);
    assert.notEqual(rotated.body.data.refreshToken, firstRefresh);
    const secondRefresh = rotated.body.data.refreshToken;
    const secondAccess = rotated.body.data.accessToken;
    assert.equal((await verify(service, secondAccess)).status, 200);
    const reused = await request(service.base, "/api/license/auth/refresh", { method: "POST", body: { refreshToken: firstRefresh } });
    assert.equal(reused.status, 401);
    assert.equal(reused.body.errorCode, "REFRESH_TOKEN_REUSED");
    const afterReuse = await request(service.base, "/api/license/auth/refresh", { method: "POST", body: { refreshToken: secondRefresh } });
    assert.equal(afterReuse.status, 401);
    assert.equal(afterReuse.body.errorCode, "SESSION_REVOKED");
    const accessAfterReuse = await verify(service, secondAccess);
    assert.equal(accessAfterReuse.status, 401);
    assert.equal(accessAfterReuse.body.errorCode, "ACCESS_TOKEN_INVALID");
    const invalid = await request(service.base, "/api/license/auth/refresh", { method: "POST", body: { refreshToken: "evrt_not-a-real-token" } });
    assert.equal(invalid.status, 401);
    assert.equal(invalid.body.errorCode, "REFRESH_TOKEN_INVALID");
  });
});

test("令牌：登出撤销会话，访问令牌与刷新令牌同时失效", async () => {
  await withService(async service => {
    const tenant = await createTenant(service);
    await createUser(service, tenant, "logout-me");
    const session = await login(service, "logout-me", "device-1");
    const { accessToken, refreshToken } = session.body.data;
    const logout = await request(service.base, "/api/license/auth/logout", { method: "POST", body: { refreshToken } });
    assert.equal(logout.status, 200);
    assert.equal(logout.body.data.loggedOut, true);
    const verifyAfter = await verify(service, accessToken);
    assert.equal(verifyAfter.status, 401);
    assert.equal(verifyAfter.body.errorCode, "ACCESS_TOKEN_INVALID");
    const refreshAfter = await request(service.base, "/api/license/auth/refresh", { method: "POST", body: { refreshToken } });
    assert.equal(refreshAfter.status, 401);
    assert.equal(refreshAfter.body.errorCode, "SESSION_REVOKED");
    const logoutAgain = await request(service.base, "/api/license/auth/logout", { method: "POST", body: { refreshToken } });
    assert.equal(logoutAgain.status, 200);
    assert.equal(logoutAgain.body.data.loggedOut, false);
    assert.equal((await login(service, "logout-me", "device-1")).status, 200);
  });
});

test("管理员接口：拒绝匿名与普通用户令牌，仅接受管理凭据", async () => {
  await withService(async service => {
    const tenant = await createTenant(service);
    await createUser(service, tenant, "plain-user");
    const session = await login(service, "plain-user", "device-1");
    const userToken = session.body.data.accessToken;
    const anonymous = await request(service.base, "/api/license/admin/users/devices?userId=whatever");
    assert.equal(anonymous.status, 401);
    assert.equal(anonymous.body.errorCode, "ADMIN_UNAUTHORIZED");
    const asUser = await request(service.base, "/api/license/admin/users/devices?userId=whatever", { token: userToken });
    assert.equal(asUser.status, 401);
    assert.equal(asUser.body.errorCode, "ADMIN_UNAUTHORIZED");
    const wrongAdmin = await request(service.base, "/api/license/admin/tenants", { method: "POST", token: randomBytes(32).toString("hex"), body: { name: "非法租户" } });
    assert.equal(wrongAdmin.status, 401);
    assert.equal(wrongAdmin.body.errorCode, "ADMIN_UNAUTHORIZED");
    const health = await request(service.base, "/api/license/health");
    assert.equal(health.status, 200);
    assert.equal(health.body.data.status, "ok");
  });
});

test("设备：第一台、第二台激活成功，第三台被拒", async () => {
  await withService(async service => {
    const tenant = await createTenant(service);
    await createUser(service, tenant, "two-devices");
    const first = await login(service, "two-devices", "device-1", defaultPassword, { deviceName: "工作站一" });
    assert.equal(first.status, 200);
    assert.equal(first.body.data.status.device.slot, 1);
    const second = await login(service, "two-devices", "device-2", defaultPassword, { deviceName: "工作站二" });
    assert.equal(second.status, 200);
    assert.equal(second.body.data.status.device.slot, 2);
    const third = await login(service, "two-devices", "device-3");
    assert.equal(third.status, 403);
    assert.equal(third.body.errorCode, "DEVICE_LIMIT_REACHED");
    const active = queryRows<{ total: number }>(service.dbFile, `SELECT COUNT(*) AS "total" FROM "licenseDevice" WHERE "status" = 'active'`);
    assert.equal(active[0].total, 2);
    const again = await login(service, "two-devices", "device-1");
    assert.equal(again.status, 200);
    assert.equal(again.body.data.status.device.slot, 1);
    assert.equal(queryRows<{ total: number }>(service.dbFile, `SELECT COUNT(*) AS "total" FROM "licenseDevice" WHERE "status" = 'active'`)[0].total, 2);
  });
});

test("设备：并发请求竞争最后一个设备槽位时最多一个成功", async () => {
  await withService(async service => {
    const tenant = await createTenant(service);
    await createUser(service, tenant, "race-me");
    assert.equal((await login(service, "race-me", "device-1")).status, 200);
    const contenders = Array.from({ length: 6 }, (_, index) => `race-device-${index}`);
    const results = await Promise.all(contenders.map(deviceKey => login(service, "race-me", deviceKey)));
    const successes = results.filter(result => result.status === 200);
    const rejected = results.filter(result => result.status === 403);
    assert.equal(successes.length, 1);
    assert.equal(rejected.length, contenders.length - 1);
    for (const result of rejected) assert.equal(result.body.errorCode, "DEVICE_LIMIT_REACHED");
    const active = queryRows<{ total: number }>(service.dbFile, `SELECT COUNT(*) AS "total" FROM "licenseDevice" WHERE "status" = 'active'`);
    assert.equal(active[0].total, 2);
    const slots = queryRows<{ slot: number }>(service.dbFile, `SELECT "slot" FROM "licenseDevice" WHERE "status" = 'active' ORDER BY "slot"`);
    assert.deepEqual(slots.map(row => row.slot), [1, 2]);
  });
}, 30000);

test("设备：数据库唯一索引 (userId, slot) 独立兜底，直接写入重复槽位失败", async () => {
  await withService(async service => {
    const tenant = await createTenant(service);
    const userId = await createUser(service, tenant, "constraint-me");
    assert.equal((await login(service, "constraint-me", "device-1")).status, 200);
    const client = new Database(service.dbFile);
    try {
      assert.throws(() => {
        client.query(`INSERT INTO "licenseDevice" ("id", "userId", "deviceKey", "name", "platform", "slot", "status", "activatedAt", "lastSeenAt", "revokedAt") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
          .run("synthetic-duplicate", userId, "device-dup", "", "", 1, "active", Date.now(), Date.now(), 0);
      }, /UNIQUE constraint failed/);
    } finally {
      client.close();
    }
  });
});

test("设备：撤销后下一次验证拒绝；被撤销设备重新激活仍受两台上限约束", async () => {
  await withService(async service => {
    const tenant = await createTenant(service);
    await createUser(service, tenant, "revoke-me");
    const first = await login(service, "revoke-me", "device-1");
    const second = await login(service, "revoke-me", "device-2");
    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    const secondAccess = second.body.data.accessToken;
    const secondRefresh = second.body.data.refreshToken;
    const deviceList = await request(service.base, "/api/license/devices", { token: first.body.data.accessToken });
    assert.equal(deviceList.status, 200);
    assert.equal(deviceList.body.data.activeCount, 2);
    assert.equal(deviceList.body.data.maxDevices, 2);
    assert.equal(deviceList.body.data.devices.length, 2);
    assert.equal(deviceList.body.data.devices.find((device: any) => device.deviceKey === "device-1").current, true);
    assert.equal(deviceList.body.data.devices.find((device: any) => device.deviceKey === "device-2").current, false);
    const secondDeviceId = deviceList.body.data.devices.find((device: any) => device.deviceKey === "device-2").id;
    const revoke = await request(service.base, "/api/license/devices/revoke", { method: "POST", token: first.body.data.accessToken, body: { deviceId: secondDeviceId } });
    assert.equal(revoke.status, 200);
    assert.equal(revoke.body.data.device.status, "revoked");
    assert.equal(revoke.body.data.device.slot, null);
    const denied = await verify(service, secondAccess);
    assert.equal(denied.status, 403);
    assert.equal(denied.body.errorCode, "DEVICE_REVOKED");
    const refreshDenied = await request(service.base, "/api/license/auth/refresh", { method: "POST", body: { refreshToken: secondRefresh } });
    assert.equal(refreshDenied.status, 403);
    assert.equal(refreshDenied.body.errorCode, "DEVICE_REVOKED");
    const third = await login(service, "revoke-me", "device-3");
    assert.equal(third.status, 200);
    assert.equal(third.body.data.status.device.slot, 2);
    const reactivateBlocked = await login(service, "revoke-me", "device-2");
    assert.equal(reactivateBlocked.status, 403);
    assert.equal(reactivateBlocked.body.errorCode, "DEVICE_LIMIT_REACHED");
    const thirdDeviceId = third.body.data.status.device.id;
    const revokeThird = await request(service.base, "/api/license/devices/revoke", { method: "POST", token: first.body.data.accessToken, body: { deviceId: thirdDeviceId } });
    assert.equal(revokeThird.status, 200);
    const reactivated = await login(service, "revoke-me", "device-2");
    assert.equal(reactivated.status, 200);
    assert.equal(reactivated.body.data.status.device.id, secondDeviceId);
    assert.equal(reactivated.body.data.status.device.slot, 2);
    const oldAccess = await verify(service, secondAccess);
    assert.equal(oldAccess.status, 401);
    assert.equal(oldAccess.body.errorCode, "ACCESS_TOKEN_INVALID");
    assert.equal((await verify(service, reactivated.body.data.accessToken)).status, 200);
    const otherUserDevice = await request(service.base, "/api/license/devices/revoke", { method: "POST", token: reactivated.body.data.accessToken, body: { deviceId: "not-my-device" } });
    assert.equal(otherUserDevice.status, 404);
    assert.equal(otherUserDevice.body.errorCode, "DEVICE_NOT_FOUND");
  });
});

test("管理员：按账号查看设备并撤销；关键操作写入审计记录", async () => {
  await withService(async service => {
    const tenant = await createTenant(service, "审计租户");
    const userId = await createUser(service, tenant, "audit-me");
    const first = await login(service, "audit-me", "device-1");
    const second = await login(service, "audit-me", "device-2");
    assert.equal(first.status, 200);
    const list = await request(service.base, `/api/license/admin/users/devices?userId=${userId}`, { token: service.adminToken });
    assert.equal(list.status, 200);
    assert.equal(list.body.data.devices.length, 2);
    assert.equal(list.body.data.activeCount, 2);
    const secondDeviceId = list.body.data.devices.find((device: any) => device.deviceKey === "device-2").id;
    const revoke = await request(service.base, "/api/license/admin/devices/revoke", { method: "POST", token: service.adminToken, body: { deviceId: secondDeviceId } });
    assert.equal(revoke.status, 200);
    const denied = await verify(service, second.body.data.accessToken);
    assert.equal(denied.status, 403);
    assert.equal(denied.body.errorCode, "DEVICE_REVOKED");
    await request(service.base, "/api/license/admin/users/disable", { method: "POST", token: service.adminToken, body: { userId } });
    await request(service.base, "/api/license/admin/users/enable", { method: "POST", token: service.adminToken, body: { userId } });
    await request(service.base, "/api/license/admin/users/extend", { method: "POST", token: service.adminToken, body: { userId, expiresAt: Date.now() + 60 * dayMs } });
    const audits = queryRows<{ actorType: string; action: string; detail: string }>(service.dbFile, `SELECT "actorType", "action", "detail" FROM "licenseAuditLog"`);
    const adminActions = audits.filter(audit => audit.actorType === "admin").map(audit => audit.action);
    for (const action of ["tenant.create", "user.create", "device.revoke", "user.disable", "user.enable", "entitlement.extend"]) {
      assert.ok(adminActions.includes(action), `缺少审计动作 ${action}`);
    }
    for (const audit of audits) {
      assert.equal(audit.detail.includes(defaultPassword), false);
      assert.equal(audit.detail.includes(service.adminToken), false);
      assert.equal(audit.detail.includes("evat_"), false);
      assert.equal(audit.detail.includes("evrt_"), false);
    }
    const auditRoute = await request(service.base, "/api/license/admin/audit", { token: service.adminToken });
    assert.equal(auditRoute.status, 404);
  });
});

test("输入校验：非法请求体返回 400 INVALID_REQUEST，错误响应不泄露内部细节", async () => {
  await withService(async service => {
    const tenant = await createTenant(service);
    const shortPassword = await request(service.base, "/api/license/admin/users", { method: "POST", token: service.adminToken, body: { tenantId: tenant, userName: "short-pass", password: "1234567", entitlementExpiresAt: Date.now() + dayMs } });
    assert.equal(shortPassword.status, 400);
    assert.equal(shortPassword.body.errorCode, "INVALID_REQUEST");
    const pastExpiry = await request(service.base, "/api/license/admin/users", { method: "POST", token: service.adminToken, body: { tenantId: tenant, userName: "past-expiry", password: defaultPassword, entitlementExpiresAt: Date.now() - dayMs } });
    assert.equal(pastExpiry.status, 400);
    assert.equal(pastExpiry.body.errorCode, "INVALID_REQUEST");
    const missingTenant = await request(service.base, "/api/license/admin/users", { method: "POST", token: service.adminToken, body: { tenantId: "no-such-tenant", userName: "no-tenant", password: defaultPassword, entitlementExpiresAt: Date.now() + dayMs } });
    assert.equal(missingTenant.status, 404);
    assert.equal(missingTenant.body.errorCode, "TENANT_NOT_FOUND");
    await createUser(service, tenant, "dup-name");
    const duplicated = await request(service.base, "/api/license/admin/users", { method: "POST", token: service.adminToken, body: { tenantId: tenant, userName: "DUP-NAME", password: defaultPassword, entitlementExpiresAt: Date.now() + dayMs } });
    assert.equal(duplicated.status, 409);
    assert.equal(duplicated.body.errorCode, "USER_NAME_TAKEN");
    const badJson = await fetch(`${service.base}/api/license/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: "{not json" });
    assert.equal(badJson.status, 400);
    const badJsonBody = await badJson.json() as any;
    assert.equal(badJsonBody.errorCode, "INVALID_REQUEST");
    assert.equal(JSON.stringify(badJsonBody).includes("stack"), false);
    const unknownRoute = await request(service.base, "/api/license/unknown");
    assert.equal(unknownRoute.status, 404);
    assert.equal(unknownRoute.body.errorCode, "NOT_FOUND");
  });
});

test("隔离：测试数据只写入系统临时目录，数据库文件被 Git 忽略", async () => {
  await withService(async service => {
    const resolvedData = resolve(service.dataDirectory);
    assert.ok(resolvedData.startsWith(`${resolve(tmpdir())}${sep}`), "数据目录必须位于系统临时目录");
    assert.equal(resolvedData.startsWith(resolve(projectRoot)), false);
    assert.equal(existsSync(join(projectRoot, "toonflow", "apps", "licenseServer", "data")), false, "验证过程不应在产品目录生成运行数据");
  });
  const ignoreFile = await readFile(join(projectRoot, "toonflow", "apps", "licenseServer", ".gitignore"), "utf8");
  const rules = ignoreFile.split(/\r?\n/);
  for (const rule of ["node_modules/", "build/", "data/"]) assert.ok(rules.includes(rule), `缺少忽略规则 ${rule}`);
  for (const target of [
    "toonflow/apps/licenseServer/data/license.sqlite",
    "toonflow/apps/licenseServer/data/license.sqlite-wal",
    "toonflow/apps/licenseServer/build/index.js",
  ]) {
    const result = Bun.spawnSync(["git", "check-ignore", "-q", target], { cwd: projectRoot });
    assert.equal(result.exitCode, 0, `${target} 应被 Git 忽略`);
  }
});

test("安全：日志输出不包含密码、令牌或管理凭据", async () => {
  await withService(async service => {
    const captured: string[] = [];
    const originalLog = console.log;
    const originalError = console.error;
    const originalWarn = console.warn;
    console.log = (...args: unknown[]) => { captured.push(args.map(String).join(" ")); };
    console.error = (...args: unknown[]) => { captured.push(args.map(String).join(" ")); };
    console.warn = (...args: unknown[]) => { captured.push(args.map(String).join(" ")); };
    try {
      const tenant = await createTenant(service);
      await createUser(service, tenant, "log-check");
      await login(service, "log-check", "device-1", "Wrong-Passw0rd!x");
      const session = await login(service, "log-check", "device-1");
      await verify(service, session.body.data.accessToken);
      await request(service.base, "/api/license/auth/refresh", { method: "POST", body: { refreshToken: session.body.data.refreshToken } });
      await request(service.base, "/api/license/auth/login", { method: "POST", body: { userName: "log-check", password: "short" } });
    } finally {
      console.log = originalLog;
      console.error = originalError;
      console.warn = originalWarn;
    }
    const output = captured.join("\n");
    assert.equal(output.includes(defaultPassword), false);
    assert.equal(output.includes("Wrong-Passw0rd!x"), false);
    assert.equal(output.includes(service.adminToken), false);
    assert.equal(/evat_[A-Za-z0-9_-]{43}/.test(output), false);
    assert.equal(/evrt_[A-Za-z0-9_-]{43}/.test(output), false);
  });
});

test("部署：默认只监听回环地址，响应不带框架指纹且禁用缓存", async () => {
  const config = loadConfig({ EV_LICENSE_ADMIN_TOKEN: randomBytes(32).toString("hex") }, join(root, "config-default"));
  assert.equal(config.host, "127.0.0.1");
  assert.equal(config.port, 8092);
  assert.equal(config.accessTokenTtlMs, 15 * 60 * 1000);
  assert.equal(config.refreshTokenTtlMs, 30 * dayMs);
  assert.equal(config.sessionMaxTtlMs, 90 * dayMs);
  assert.equal(config.loginMaxFailures, 5);
  assert.equal(config.loginLockMs, 15 * 60 * 1000);
  assert.throws(() => loadConfig({}, join(root, "config-missing")), /授权服务配置无效/);
  assert.throws(() => loadConfig({ EV_LICENSE_ADMIN_TOKEN: "too-short" }, join(root, "config-weak")), /授权服务配置无效/);
  await withService(async service => {
    const health = await request(service.base, "/api/license/health");
    assert.equal(health.status, 200);
    assert.equal(health.headers.get("x-powered-by"), null);
    assert.equal(health.headers.get("cache-control"), "no-store");
    assert.equal(health.headers.get("x-content-type-options"), "nosniff");
    assert.equal(health.headers.get("access-control-allow-origin"), null);
  });
});

test("边界：授权服务源码不引用模型网关、multiTenant 或现有 Server，保持与 R2 闸门独立", async () => {
  const sourceRoot = join(projectRoot, "toonflow", "apps", "licenseServer", "src");
  const files: string[] = [];
  async function walk(directory: string) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const full = join(directory, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.name.endsWith(".ts")) files.push(full);
    }
  }
  await walk(sourceRoot);
  assert.ok(files.length >= 10);
  for (const file of files) {
    const content = await readFile(file, "utf8");
    for (const forbidden of ["multiTenant", "modelCatalog", "apps/server", "utils/media", "creativeRuns", "verification/"]) {
      assert.equal(content.includes(forbidden), false, `${file} 不应引用 ${forbidden}`);
    }
  }
  const packageJson = JSON.parse(await readFile(join(projectRoot, "toonflow", "apps", "licenseServer", "package.json"), "utf8"));
  assert.deepEqual(Object.keys(packageJson.dependencies).sort(), ["@toonflow/file", "drizzle-orm", "express", "zod"]);
});
