import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";

/**
 * EVIDEO-V2-U2 中央授权服务隔离启动冒烟验证。
 * 在系统临时目录以独立子进程启动真实服务（bun apps/licenseServer/src/index.ts），
 * 只通过回环 HTTP 调用合成账号/设备数据，最后停止进程并清理本次临时目录。
 */

const projectRoot = resolve(import.meta.dirname, "..");
const serviceDirectory = join(projectRoot, "toonflow", "apps", "licenseServer");
const password = "Synthetic-Passw0rd!2026";
const dayMs = 24 * 60 * 60 * 1000;

interface StepResult {
  step: string;
  status: number;
  errorCode?: string;
  expected: number;
  ok: boolean;
}

const steps: StepResult[] = [];

function record(step: string, response: { status: number; body: any }, expected: number, expectedErrorCode?: string): any {
  const errorCode = response.body?.errorCode as string | undefined;
  const ok = response.status === expected && (expectedErrorCode === undefined || errorCode === expectedErrorCode);
  steps.push({ step, status: response.status, ...(errorCode ? { errorCode } : {}), expected, ok });
  if (!ok) throw new Error(`冒烟步骤失败：${step} 期望 ${expected}${expectedErrorCode ? `/${expectedErrorCode}` : ""}，实际 ${response.status}${errorCode ? `/${errorCode}` : ""}`);
  return response.body?.data;
}

async function freeLoopbackPort(): Promise<number> {
  const probe = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response("") });
  const port = probe.port;
  await probe.stop(true);
  return port;
}

const root = await mkdtemp(join(tmpdir(), "evideo-verify-u2-smoke-"));
const dataDirectory = join(root, "data");
const adminToken = randomBytes(32).toString("hex");
const port = await freeLoopbackPort();
const child = Bun.spawn([process.execPath, "src/index.ts"], {
  cwd: serviceDirectory,
  env: {
    ...process.env,
    EV_LICENSE_DATA_DIR: dataDirectory,
    EV_LICENSE_PORT: String(port),
    EV_LICENSE_ADMIN_TOKEN: adminToken,
  },
  stdout: "pipe",
  stderr: "pipe",
});
let stdoutText = "";
let stderrText = "";
async function pump(stream: ReadableStream<Uint8Array>, append: (chunk: string) => void) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      append(decoder.decode(value, { stream: true }));
    }
  } catch { /* 子进程退出时管道可能被关闭 */ }
}
void pump(child.stdout as ReadableStream<Uint8Array>, chunk => { stdoutText += chunk; });
void pump(child.stderr as ReadableStream<Uint8Array>, chunk => { stderrText += chunk; });

const base = `http://127.0.0.1:${port}`;
const secrets: string[] = [adminToken, password];

async function request(path: string, options: { method?: string; token?: string; body?: unknown } = {}) {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.token) headers.authorization = `Bearer ${options.token}`;
  const response = await fetch(`${base}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  return { status: response.status, body: await response.json() as any };
}

let ok = false;
let failure: string | undefined;
let summary: Record<string, unknown> = {};

try {
  let healthy = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      const response = await fetch(`${base}/api/license/health`);
      if (response.ok) { healthy = true; break; }
    } catch { /* 服务尚未开始监听 */ }
    await Bun.sleep(100);
  }
  if (!healthy) throw new Error("授权服务未在 10 秒内就绪");
  record("health", await request("/api/license/health"), 200);

  const tenant = record("admin.createTenant", await request("/api/license/admin/tenants", { method: "POST", token: adminToken, body: { name: "冒烟租户" } }), 200).tenant.id as string;
  const userId = record("admin.createUser", await request("/api/license/admin/users", {
    method: "POST", token: adminToken,
    body: { tenantId: tenant, userName: "smoke-user", password, entitlementExpiresAt: Date.now() + 30 * dayMs },
  }), 200).user.id as string;

  const first = record("auth.login.device1", await request("/api/license/auth/login", { method: "POST", body: { userName: "smoke-user", password, deviceKey: "smoke-device-1", deviceName: "合成工作站一", platform: "win32-x64" } }), 200);
  secrets.push(first.accessToken, first.refreshToken);
  record("auth.login.device2", await request("/api/license/auth/login", { method: "POST", body: { userName: "smoke-user", password, deviceKey: "smoke-device-2" } }), 200);
  record("auth.login.device3.rejected", await request("/api/license/auth/login", { method: "POST", body: { userName: "smoke-user", password, deviceKey: "smoke-device-3" } }), 403, "DEVICE_LIMIT_REACHED");
  record("auth.verify.ok", await request("/api/license/auth/verify", { token: first.accessToken }), 200);
  record("admin.disableUser", await request("/api/license/admin/users/disable", { method: "POST", token: adminToken, body: { userId } }), 200);
  record("auth.verify.userDisabled", await request("/api/license/auth/verify", { token: first.accessToken }), 403, "USER_DISABLED");
  record("admin.enableUser", await request("/api/license/admin/users/enable", { method: "POST", token: adminToken, body: { userId } }), 200);
  record("auth.verify.recovered", await request("/api/license/auth/verify", { token: first.accessToken }), 200);
  const devices = record("devices.list", await request("/api/license/devices", { token: first.accessToken }), 200);
  const secondDevice = devices.devices.find((device: any) => device.deviceKey === "smoke-device-2");
  record("devices.revoke", await request("/api/license/devices/revoke", { method: "POST", token: first.accessToken, body: { deviceId: secondDevice.id } }), 200);
  const rotated = record("auth.refresh", await request("/api/license/auth/refresh", { method: "POST", body: { refreshToken: first.refreshToken } }), 200);
  secrets.push(rotated.accessToken, rotated.refreshToken);
  record("auth.verify.rotated", await request("/api/license/auth/verify", { token: rotated.accessToken }), 200);
  record("auth.logout", await request("/api/license/auth/logout", { method: "POST", body: { refreshToken: rotated.refreshToken } }), 200);
  record("auth.verify.afterLogout", await request("/api/license/auth/verify", { token: rotated.accessToken }), 401, "ACCESS_TOKEN_INVALID");

  await Bun.sleep(100);
  const stdout = stdoutText;
  const stderr = stderrText;
  if (!stdout.includes(`http://127.0.0.1:${port}`)) throw new Error("服务启动日志未显示回环监听地址");
  const logs = `${stdout}\n${stderr}`;
  for (const secret of secrets) {
    if (logs.includes(secret)) throw new Error("服务日志出现了明文凭据或令牌");
  }
  if (/\bevat_[A-Za-z0-9_-]{43}\b|\bevrt_[A-Za-z0-9_-]{43}\b/.test(logs)) throw new Error("服务日志出现了明文令牌");
  const dataDirectoryResolved = resolve(dataDirectory);
  if (!dataDirectoryResolved.startsWith(`${resolve(tmpdir())}${sep}`)) throw new Error("数据目录不在系统临时目录内");
  if (!stdout.includes(dataDirectoryResolved)) throw new Error("服务启动日志未显示隔离数据目录");

  ok = true;
  summary = {
    ok,
    listening: `127.0.0.1:${port}`,
    dataDirectoryIsolated: true,
    logsSanitized: true,
    stepCount: steps.length,
    steps,
  };
} catch (error) {
  failure = error instanceof Error ? error.message : String(error);
  summary = { ok, failure, steps };
} finally {
  child.kill();
  await Promise.race([child.exited, Bun.sleep(3000)]);
  if (child.exitCode === null) child.kill(9);
  for (let attempt = 0; attempt < 5; attempt++) {
    Bun.gc(true);
    await Bun.sleep(50);
    try { await rm(root, { recursive: true, force: true }); break; } catch { /* 等待子进程句柄释放 */ }
  }
}

console.log(JSON.stringify(summary, null, 2));
if (!ok) process.exitCode = 1;
