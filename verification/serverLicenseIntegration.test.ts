import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { randomBytes, createHash } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cleanupServerLicenseEnforcement } from "./serverLicenseTestKit.ts";

/**
 * EVIDEO-V2-U4：隔离真实集成测试。
 *
 * 组成（全部本机回环、临时目录、合成数据）：
 *   独立 U2 授权服务实例（临时 SQLite） → 隔离 Desktop 授权客户端（真实 DPAPI 凭据目录）
 *   → 可信授权来源注入 → Local Server（真实 createApp）+ 直接 HTTP 请求（不经过 Desktop 网关）。
 *
 * 验证：登录成功 → Local Server 受保护操作成功 → 账号禁用后下一次验证失败 → Local Server 拒绝
 * → 网络不可用拒绝 → 重新验证成功恢复 → 退出登录后拒绝；本地项目与素材全程不被删除或迁移。
 */

const root = await mkdtemp(join(tmpdir(), "evideo-verify-u4-integration-"));
const dataDirectory = join(root, "data");
const workspaces = join(dataDirectory, "workspaces");
const workspace = join(workspaces, "synthetic-project");
const webRoot = join(root, "web");
await mkdir(workspace, { recursive: true });
await mkdir(webRoot, { recursive: true });

const { createLicenseApp } = await import("../toonflow/apps/licenseServer/src/app.ts");
const { loadConfig } = await import("../toonflow/apps/licenseServer/src/config.ts");
const { openLicenseDatabase } = await import("../toonflow/apps/licenseServer/src/db/client.ts");
const { createLicenseApiClient } = await import("../toonflow/apps/desktop/src/license/licenseClient.ts");
const { createLicenseCredentialStore, createWindowsDpapiProtector } = await import("../toonflow/apps/desktop/src/license/licenseCredentialStore.ts");
const { createLicenseController } = await import("../toonflow/apps/desktop/src/license/licenseController.ts");
const { createApp } = await import("../toonflow/apps/server/src/app.ts");
const { createProductIdentity } = await import("../toonflow/packages/assets/productProfile.ts");
const license = await import("../toonflow/apps/server/src/utils/license/index.ts");

const defaultPassword = "Synthetic-Passw0rd!2026";
const dayMs = 24 * 60 * 60 * 1000;
const openedProtectors: Array<{ close(): void }> = [];
let closeService: (() => Promise<void>) | undefined;
let closeServer: (() => Promise<void>) | undefined;

afterAll(async () => {
  cleanupServerLicenseEnforcement();
  for (const protector of openedProtectors) {
    try { protector.close(); } catch { /* 退出前的关闭失败不影响结论 */ }
  }
  await closeServer?.().catch(() => undefined);
  await closeService?.().catch(() => undefined);
  // SQLite/DPAPI 句柄释放可能有短暂延迟：重试后仍失败则保留临时目录（不掩盖测试结论）。
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      await rm(root, { recursive: true, force: true });
      break;
    } catch {
      await Bun.sleep(150);
    }
  }
});

// ---------------------------------------------------------------------------
// 独立 U2 授权服务（回环 HTTP + 临时 SQLite）
// ---------------------------------------------------------------------------

const serviceDirectory = await mkdtemp(join(root, "license-service-"));
const adminToken = randomBytes(32).toString("hex");
const serviceConfig = loadConfig({ EV_LICENSE_ADMIN_TOKEN: adminToken }, serviceDirectory);
const serviceDatabase = openLicenseDatabase(serviceConfig.dataDirectory);
const licenseApp = createLicenseApp({ config: serviceConfig, database: serviceDatabase });
const licenseServer = licenseApp.listen(0, "127.0.0.1") as any;
await once(licenseServer, "listening");
const serviceBase = `http://127.0.0.1:${licenseServer.address().port}`;
closeService = async () => {
  licenseServer.closeAllConnections?.();
  await new Promise<void>(resolvePromise => {
    const timer = setTimeout(resolvePromise, 2_000);
    licenseServer.close(() => { clearTimeout(timer); resolvePromise(); });
  });
  serviceDatabase.client.close();
};

async function adminPost(path: string, body: unknown) {
  const response = await fetch(`${serviceBase}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${adminToken}` },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() as any };
}

// ---------------------------------------------------------------------------
// 可切换断网 fetch + 隔离 Desktop 授权客户端
// ---------------------------------------------------------------------------

const network = { mode: "online" as "online" | "offline" };
const fetchImpl = ((input: any, init?: any) => {
  if (network.mode === "offline") return Promise.reject(new TypeError("fetch failed"));
  return fetch(input, init);
}) as unknown as typeof fetch;

function newProtector() {
  const protector = createWindowsDpapiProtector();
  openedProtectors.push(protector);
  return protector;
}

const credentialDirectory = await mkdtemp(join(root, "license-credentials-"));
const store = createLicenseCredentialStore({ directory: credentialDirectory, protector: newProtector() });
const controller = createLicenseController({
  config: { baseUrl: serviceBase, source: "environment", verifyIntervalMs: 300_000, refreshAheadMs: 60_000, requestTimeoutMs: 5_000 },
  store,
  client: createLicenseApiClient({ baseUrl: serviceBase, fetchImpl, timeoutMs: 5_000 }),
  deviceName: "合成验收机",
  platform: "win32-x64",
});

// ---------------------------------------------------------------------------
// Local Server（真实 createApp）+ 可信授权来源 = 上面的授权控制器
// ---------------------------------------------------------------------------

const app = await createApp({
  webRoot,
  dataDirectory,
  productIdentity: createProductIdentity("v1", "1.0.0"),
  licenseAuthority: controller,
});
const server = app.listen(0, "127.0.0.1") as any;
await once(server, "listening");
const base = `http://127.0.0.1:${server.address().port}`;
closeServer = async () => {
  server.closeAllConnections?.();
  await new Promise<void>(resolvePromise => {
    const timer = setTimeout(resolvePromise, 2_000);
    server.close(() => { clearTimeout(timer); resolvePromise(); });
  });
};

const originalConsoleError = console.error;
console.error = () => {};

/** 直接请求 Local Server（不经过 Desktop 本机网关），只带页面来源与本机工作区标记。 */
async function call(method: string, path: string, body?: unknown, raw?: Uint8Array) {
  const headers: Record<string, string> = { origin: base, "x-toonflow-workspace": "1" };
  let payload: BodyInit | undefined;
  if (raw) {
    headers["content-type"] = "application/octet-stream";
    payload = raw;
  } else if (body !== undefined) {
    headers["content-type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const response = await fetch(`${base}${path}`, { method, headers, body: payload });
  const text = await response.text();
  let parsed: any = null;
  try { parsed = JSON.parse(text); } catch { /* 非 JSON 响应 */ }
  return { status: response.status, body: parsed, text };
}

async function writeProtected(path: string, content: string) {
  return call("PUT", `/api/workspaces/files/write?directory=${encodeURIComponent(workspace)}&path=${encodeURIComponent(path)}`, undefined, new TextEncoder().encode(content));
}

async function directoryDigest(directory: string) {
  const entries = (await readdir(directory, { withFileTypes: true })).sort((left, right) => left.name.localeCompare(right.name));
  const hash = createHash("sha256");
  for (const entry of entries) {
    hash.update(`${entry.name}:${entry.isDirectory() ? "d" : "f"}\n`);
    if (entry.isFile()) hash.update(await readFile(join(directory, entry.name)));
  }
  return hash.digest("hex");
}

test("隔离真实集成：U2 → Desktop 授权控制器 → Local Server 独立授权保护", async () => {
  // 1. 创建测试租户与账号（合成数据）
  const tenant = await adminPost("/api/license/admin/tenants", { name: "合成租户" });
  assert.equal(tenant.status, 200);
  const tenantId = tenant.body.data.tenant.id as string;
  const userName = "synthetic-u4-user";
  const user = await adminPost("/api/license/admin/users", { tenantId, userName, password: defaultPassword, entitlementExpiresAt: Date.now() + 30 * dayMs });
  assert.equal(user.status, 200);
  const userId = user.body.data.user.id as string;

  // Local Server 启动默认未授权：登录前受保护操作一律拒绝。
  assert.equal(license.serverLicenseStatus().mode, "enforce");
  const beforeLogin = await writeProtected("画布1.json", "not-allowed");
  assert.equal(beforeLogin.status, 403);
  assert.equal(beforeLogin.body.errorCode, "LICENSE_RESTRICTED");

  // 准备合成项目素材
  await writeFile(join(workspace, "画布1.json"), '{"toonflowCanvas":true,"nodes":[],"edges":[],"viewport":{"x":0,"y":0,"zoom":1}}\n');
  await mkdir(join(workspace, "assets"), { recursive: true });
  await writeFile(join(workspace, "assets", "source.png"), Buffer.from("synthetic-source-asset"));
  const digestBefore = await directoryDigest(workspace);

  // 2. Desktop 登录并成功验证
  const login = await controller.login(userName, defaultPassword);
  assert.equal(login.state, "AUTHORIZED", `登录应成功：${login.state}/${login.reason}`);
  assert.equal((await controller.verifyNow()).state, "AUTHORIZED");

  // 3. Local Server 获得可信授权状态（来自注入的授权控制器，不来自任何 HTTP 输入）
  assert.equal(license.serverLicenseStatus().authorityRegistered, true);
  const authorizedRead = await call("GET", `/api/project/get?directory=${encodeURIComponent(workspace)}`);
  assert.equal(authorizedRead.status, 200);

  // 4. 授权状态下执行受保护操作成功
  const initialized = await call("POST", "/api/project/initialize", { directory: workspace });
  assert.equal(initialized.status, 200, initialized.text.slice(0, 200));
  assert.equal((await stat(join(workspace, "project.json"))).isFile(), true);
  const written = await writeProtected("画布1.json", '{"toonflowCanvas":true,"nodes":[],"edges":[],"viewport":{"x":9,"y":9,"zoom":1}}\n');
  assert.equal(written.status, 200, written.text.slice(0, 200));
  const digestAuthorized = await directoryDigest(workspace);

  // 5. 账号禁用 → 下一次验证失败
  const disabled = await adminPost("/api/license/admin/users/disable", { userId });
  assert.equal(disabled.status, 200);
  const afterDisable = await controller.verifyNow();
  assert.equal(afterDisable.state, "RESTRICTED");
  assert.equal(afterDisable.reason, "USER_DISABLED");

  // 6. Local Server 随后拒绝受保护操作，且没有副作用；只读仍然可用
  const deniedAfterDisable = await writeProtected("画布1.json", "should-not-be-written");
  assert.equal(deniedAfterDisable.status, 403);
  assert.equal(deniedAfterDisable.body.errorCode, "LICENSE_RESTRICTED");
  assert.equal(deniedAfterDisable.body.state, "RESTRICTED");
  assert.equal(deniedAfterDisable.body.reason, "USER_DISABLED");
  assert.equal(await directoryDigest(workspace), digestAuthorized, "拒绝时项目与素材不得被修改");
  assert.equal((await call("GET", `/api/project/get?directory=${encodeURIComponent(workspace)}`)).status, 200);

  // 7. 网络不可用时同样拒绝受保护操作（不提供离线宽限期）
  const enabled = await adminPost("/api/license/admin/users/enable", { userId });
  assert.equal(enabled.status, 200);
  network.mode = "offline";
  const offlineVerify = await controller.verifyNow();
  assert.equal(offlineVerify.state, "RESTRICTED");
  assert.equal(offlineVerify.reason, "NETWORK_UNAVAILABLE");
  const deniedOffline = await writeProtected("画布1.json", "should-not-be-written-offline");
  assert.equal(deniedOffline.status, 403);
  assert.equal(deniedOffline.body.errorCode, "LICENSE_RESTRICTED");
  assert.equal(deniedOffline.body.reason, "NETWORK_UNAVAILABLE");
  assert.equal(await directoryDigest(workspace), digestAuthorized);
  // 网络恢复但尚未重新成功验证：仍然受限。
  network.mode = "online";
  const stillRestricted = await writeProtected("画布1.json", "still-restricted");
  assert.equal(stillRestricted.status, 403);
  assert.equal(stillRestricted.body.errorCode, "LICENSE_RESTRICTED");

  // 8. 重新验证成功后恢复授权
  const reverified = await controller.verifyNow();
  assert.equal(reverified.state, "AUTHORIZED", `${reverified.state}/${reverified.reason}`);
  const restored = await writeProtected("画布1.json", '{"toonflowCanvas":true,"nodes":[],"edges":[],"viewport":{"x":1,"y":2,"zoom":1}}\n');
  assert.equal(restored.status, 200, restored.text.slice(0, 200));
  const digestRestored = await directoryDigest(workspace);

  // 9. 退出登录后 Local Server 受保护操作被拒绝
  const loggedOut = await controller.logout();
  assert.equal(loggedOut.state, "UNAUTHENTICATED");
  const deniedAfterLogout = await writeProtected("画布1.json", "after-logout");
  assert.equal(deniedAfterLogout.status, 403);
  assert.equal(deniedAfterLogout.body.errorCode, "LICENSE_RESTRICTED");
  assert.equal(deniedAfterLogout.body.state, "UNAUTHENTICATED");
  assert.equal(await directoryDigest(workspace), digestRestored);
  // 受限状态仍可只读浏览本地项目
  assert.equal((await call("GET", `/api/project/get?directory=${encodeURIComponent(workspace)}`)).status, 200);
  assert.equal((await call("GET", `/api/workspaces/files/list?directory=${encodeURIComponent(workspace)}`)).status, 200);

  // 10. 本地项目和素材没有被删除或迁移（初始素材仍在原路径，字节不变）
  assert.equal(await readFile(join(workspace, "assets", "source.png"), "utf8"), "synthetic-source-asset");
  const listing = await readdir(workspace);
  assert.ok(listing.includes("project.json"));
  assert.ok(listing.includes("assets"));
  assert.ok(listing.includes("画布1.json"));
  assert.notEqual(digestBefore, digestRestored, "授权期间应确实发生了受保护写入");
});
