import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cleanupServerLicenseEnforcement, createStubLicenseAuthority } from "./serverLicenseTestKit.ts";

/**
 * EVIDEO-V2-U4：HTTP 绕过测试（直接请求 Local Server，不经过 Desktop UI / Desktop 网关）。
 *
 * 使用真实 `createApp` 的 Local Server、真实 Express 路由与真实 HTTP 请求；授权来源是
 * 进程内桩（不联网），用于验证「未授权 → 拒绝、只读可用、授权后可用、授权失效后立即拒绝、
 * HTTP 输入无法伪造授权」这几条边界。真实 U2 授权服务的隔离集成见 serverLicenseIntegration.test.ts。
 */

const root = await mkdtemp(join(tmpdir(), "evideo-verify-u4-http-"));
const webRoot = join(root, "web");
const dataDirectory = join(root, "data");
// 独立服务形态（runtimeHost=server）只允许使用 <dataDirectory>/workspaces 下的工作区。
const workspaces = join(dataDirectory, "workspaces");
await mkdir(webRoot, { recursive: true });
await mkdir(dataDirectory, { recursive: true });
await mkdir(workspaces, { recursive: true });

const { createApp } = await import("../toonflow/apps/server/src/app.ts");
const { createProductIdentity } = await import("../toonflow/packages/assets/productProfile.ts");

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

const originalConsoleError = console.error;
console.error = () => {};

afterAll(async () => {
  console.error = originalConsoleError;
  cleanupServerLicenseEnforcement();
  server.closeAllConnections?.();
  await new Promise<void>(resolvePromise => server.close(() => resolvePromise()));
  await rm(root, { recursive: true, force: true });
});

let sequence = 0;
async function newWorkspace(label: string) {
  const directory = join(workspaces, `${label}-${++sequence}`);
  await mkdir(directory, { recursive: true });
  return directory;
}

async function call(method: string, path: string, options: { body?: unknown; raw?: Uint8Array; headers?: Record<string, string> } = {}) {
  // 页面来源与本机工作区标记：与真实渲染进程的请求头一致（不携带任何授权信息）。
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

/** 受保护入口矩阵：每类副作用至少一个真实路由（全部由 Local Server 的授权边界判定）。 */
const protectedRoutes: Array<[string, string, unknown?]> = [
  // 项目写入
  ["POST", "/api/project/initialize", { directory: "PLACEHOLDER" }],
  ["POST", "/api/project/registerAsset", { directory: "PLACEHOLDER", baseRevision: 1, path: "assets/a.png" }],
  ["PUT", "/api/project/save", { directory: "PLACEHOLDER" }],
  // 素材与工作区写入
  ["PUT", "/api/assets/save"],
  ["POST", "/api/assets/mkdir"],
  ["POST", "/api/assets/rename"],
  ["DELETE", "/api/assets/remove"],
  ["PUT", "/api/workspaces/files/write"],
  ["POST", "/api/workspaces/files/mkdir"],
  ["POST", "/api/workspaces/files/rename"],
  ["DELETE", "/api/workspaces/files/remove"],
  ["POST", "/api/workspaces/files/copy"],
  ["POST", "/api/workspaces/files/importImage"],
  ["POST", "/api/workspaces/clone"],
  // 导出（GET 但有副作用）
  ["GET", "/api/workspaces/files/export"],
  // AI 生成
  ["POST", "/api/ai/generate"],
  ["POST", "/api/ai/media/generate"],
  // 媒体任务（含任务恢复）
  ["POST", "/api/ai/media/tasks/status", { directory: "PLACEHOLDER", taskIds: ["00000000-0000-4000-8000-000000000000"], resume: true }],
  ["POST", "/api/ai/media/tasks/cancel"],
  // FFmpeg 与预览
  ["POST", "/api/ffmpeg/execute"],
  ["POST", "/api/ffmpeg/download"],
  ["POST", "/api/media/preview"],
  // 剪辑与渲染
  ["POST", "/api/editing/plans/create"],
  ["PUT", "/api/editing/plans/update"],
  ["POST", "/api/editing/plans/approve"],
  ["POST", "/api/editing/render/start"],
  ["POST", "/api/editing/render/retry"],
  ["POST", "/api/editing/render/cancel"],
  // Creative Plan
  ["PUT", "/api/creative/plans/save"],
  ["POST", "/api/creative/plans/confirm"],
  ["POST", "/api/creative/plans/adopt"],
  // Agent 与 Single Agent
  ["POST", "/api/agent"],
  ["POST", "/api/agent/create"],
  ["POST", "/api/agent/answer"],
  ["POST", "/api/agent/queue/steer"],
  ["POST", "/api/agent/stop"],
  ["PATCH", "/api/agent/rename"],
  ["DELETE", "/api/agent/message"],
  ["POST", "/api/singleAgent/create"],
  ["POST", "/api/singleAgent/run"],
  // MCP / A2A / 插件服务桥
  ["GET", "/mcp"],
  ["POST", "/mcp"],
  ["POST", "/a2a/team-a"],
  ["POST", "/api/pluginServer/connect"],
  ["POST", "/api/pluginServer/message"],
  ["GET", "/api/mcp/control/events"],
  // 配置写入与其它副作用
  ["PUT", "/api/ext/save"],
  ["PUT", "/api/tools/save"],
  ["PUT", "/api/nodes/save"],
  ["POST", "/api/skills/create"],
  ["POST", "/api/tools/install"],
  ["PUT", "/api/mcp/servers/save"],
  ["POST", "/api/settings/network/test"],
  ["POST", "/api/providers/debug/run"],
  ["POST", "/api/browser/input"],
  ["POST", "/api/desktop/plugins/install"],
];

test("未授权时所有受保护入口都被 Local Server 自身拒绝，且没有副作用", async () => {
  const directory = await newWorkspace("denied");
  await writeFile(join(directory, "画布1.json"), '{"toonflowCanvas":true,"nodes":[],"edges":[],"viewport":{"x":0,"y":0,"zoom":1}}\n');
  const before = await readFile(join(directory, "画布1.json"), "utf8");

  for (const [method, path, body] of protectedRoutes) {
    const payload = JSON.stringify(body ?? {}).replaceAll("PLACEHOLDER", directory);
    const response = await fetch(`${base}${path}${path.includes("?") ? "&" : "?"}directory=${encodeURIComponent(directory)}`, {
      method,
      headers: { "content-type": "application/json", "x-toonflow-workspace": "1" },
      body: method === "GET" || method === "HEAD" ? undefined : payload,
    });
    const text = await response.text();
    assert.equal(response.status, 403, `${method} ${path} 应被拒绝，实际 ${response.status}: ${text.slice(0, 200)}`);
    const parsed = JSON.parse(text);
    assert.equal(parsed.errorCode, "LICENSE_RESTRICTED", `${method} ${path} 拒绝响应缺少 LICENSE_RESTRICTED`);
    assert.equal(parsed.code, 403);
    assert.equal(parsed.state, "UNAUTHENTICATED");
    assert.equal(parsed.reason, "NOT_AUTHENTICATED");
  }
  // 没有任何请求真正到达处理函数：项目文件未创建、已有文件字节不变。
  assert.equal(await readFile(join(directory, "画布1.json"), "utf8"), before);
  await assert.rejects(() => stat(join(directory, "project.json")));
});

test("每次受保护请求都向可信授权来源在线确认（不缓存、不设本地窗口）", () => {
  assert.equal(stub.count(), protectedRoutes.length);
});

test("未授权时只读入口仍然可用，且不触发在线确认", async () => {
  const directory = await newWorkspace("readonly");
  await writeFile(join(directory, "画布1.json"), '{"toonflowCanvas":true,"nodes":[],"edges":[],"viewport":{"x":0,"y":0,"zoom":1}}\n');
  // 先在授权有效时初始化工程（只读回归需要一个已初始化的项目），再切回未授权。
  stub.set({ allowed: true, state: "AUTHORIZED", reason: "NONE" });
  const initialized = await call("POST", "/api/project/initialize", { body: { directory } });
  assert.equal(initialized.status, 200, initialized.text.slice(0, 200));
  stub.set({ allowed: false, state: "UNAUTHENTICATED", reason: "NOT_AUTHENTICATED" });
  stub.reset();
  const reads: Array<[string, string]> = [
    ["GET", "/api/product/identity"],
    ["GET", "/api/settings/get"],
    ["GET", `/api/project/get?directory=${encodeURIComponent(directory)}`],
    ["GET", `/api/assets/list?directory=${encodeURIComponent(directory)}`],
    ["GET", `/api/workspaces/files/list?directory=${encodeURIComponent(directory)}`],
    ["GET", `/api/workspaces/files/read?directory=${encodeURIComponent(directory)}&path=${encodeURIComponent("画布1.json")}`],
    ["GET", `/api/agent/list?directory=${encodeURIComponent(directory)}`],
    ["GET", `/api/creative/plans/list?directory=${encodeURIComponent(directory)}`],
    ["GET", `/api/editing/plans/list?directory=${encodeURIComponent(directory)}`],
    ["GET", `/api/editing/render/status?directory=${encodeURIComponent(directory)}`],
    ["GET", "/api/ai/models"],
    ["GET", "/api/ffmpeg/status"],
    ["GET", "/api/tools/get"],
    ["GET", "/api/ext/list"],
    ["GET", "/api/multiTenant/user/session"],
  ];
  for (const [method, path] of reads) {
    const result = await call(method, path);
    assert.equal(result.status, 200, `${method} ${path} 只读应可用，实际 ${result.status}: ${result.text.slice(0, 200)}`);
  }
  assert.equal(stub.count(), 0, "只读入口不应触发在线确认");
});

test("HTTP 请求头、Cookie 与请求体中的授权字段无法伪造授权", async () => {
  const directory = await newWorkspace("forge");
  const forged = await fetch(`${base}/api/project/initialize`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-toonflow-workspace": "1",
      "x-license-authorized": "true",
      "x-ev-license-state": "AUTHORIZED",
      "x-evideo-license": "AUTHORIZED",
      authorization: "Bearer synthetic-forged-token",
      cookie: "evideoLicense=AUTHORIZED; licenseState=AUTHORIZED",
    },
    body: JSON.stringify({ directory, isAuthorized: true, licenseState: "AUTHORIZED", authorized: true, verifiedAt: Date.now() }),
  });
  assert.equal(forged.status, 403);
  assert.equal((await forged.json() as any).errorCode, "LICENSE_RESTRICTED");
  await assert.rejects(() => stat(join(directory, "project.json")));
});

test("授权有效时受保护操作正常执行；授权失效后立即拒绝且不再产生副作用", async () => {
  const directory = await newWorkspace("authorized");
  await writeFile(join(directory, "画布1.json"), '{"toonflowCanvas":true,"nodes":[],"edges":[],"viewport":{"x":0,"y":0,"zoom":1}}\n');

  stub.set({ allowed: true, state: "AUTHORIZED", reason: "NONE" });
  const initialized = await call("POST", "/api/project/initialize", { body: { directory }, headers: { "x-toonflow-workspace": "1" } });
  assert.equal(initialized.status, 200, initialized.text.slice(0, 200));
  assert.equal((await stat(join(directory, "project.json"))).isFile(), true);

  const canvas = '{"toonflowCanvas":true,"nodes":[],"edges":[],"viewport":{"x":3,"y":4,"zoom":1}}\n';
  const written = await call("PUT", `/api/workspaces/files/write?directory=${encodeURIComponent(directory)}&path=${encodeURIComponent("画布1.json")}`, {
    raw: new TextEncoder().encode(canvas),
    headers: { "x-toonflow-workspace": "1" },
  });
  assert.equal(written.status, 200, written.text.slice(0, 200));
  assert.equal(await readFile(join(directory, "画布1.json"), "utf8"), canvas);

  // 授权失效（账号禁用 / 设备撤销 / 授权到期 / 会话失效 / 网络不可用都落到同一条拒绝路径）
  for (const [state, reason] of [
    ["RESTRICTED", "USER_DISABLED"],
    ["RESTRICTED", "TENANT_DISABLED"],
    ["RESTRICTED", "DEVICE_REVOKED"],
    ["RESTRICTED", "ENTITLEMENT_EXPIRED"],
    ["RESTRICTED", "NETWORK_UNAVAILABLE"],
    ["UNAUTHENTICATED", "SESSION_INVALID"],
  ] as const) {
    stub.set({ allowed: false, state, reason });
    const denied = await call("PUT", `/api/workspaces/files/write?directory=${encodeURIComponent(directory)}&path=${encodeURIComponent("画布1.json")}`, {
      raw: new TextEncoder().encode("should-not-be-written"),
      headers: { "x-toonflow-workspace": "1" },
    });
    assert.equal(denied.status, 403);
    assert.equal(denied.body.errorCode, "LICENSE_RESTRICTED");
    assert.equal(denied.body.reason, reason);
    assert.equal(await readFile(join(directory, "画布1.json"), "utf8"), canvas, "拒绝时不得写入");
    // 受限状态下只读仍然可用
    const read = await call("GET", `/api/project/get?directory=${encodeURIComponent(directory)}`);
    assert.equal(read.status, 200);
  }

  // 重新授权后恢复
  stub.set({ allowed: true, state: "AUTHORIZED", reason: "NONE" });
  const restored = await call("PUT", `/api/workspaces/files/write?directory=${encodeURIComponent(directory)}&path=${encodeURIComponent("画布1.json")}`, {
    raw: new TextEncoder().encode(canvas),
    headers: { "x-toonflow-workspace": "1" },
  });
  assert.equal(restored.status, 200);
});

test("无法确认授权状态（授权来源异常）时按受限拒绝", async () => {
  const directory = await newWorkspace("authority-failure");
  stub.set({ allowed: true, state: "AUTHORIZED", reason: "NONE" });
  stub.setFailure(true);
  const denied = await call("POST", "/api/project/initialize", { body: { directory }, headers: { "x-toonflow-workspace": "1" } });
  assert.equal(denied.status, 403);
  assert.equal(denied.body.errorCode, "LICENSE_RESTRICTED");
  assert.equal(denied.body.reason, "LICENSE_AUTHORITY_UNAVAILABLE");
  await assert.rejects(() => stat(join(directory, "project.json")));
  stub.setFailure(false);
});

test("Local Server 重启（授权来源丢失）后重新回到默认未授权", async () => {
  const { configureServerLicense } = await import("../toonflow/apps/server/src/utils/license/index.ts");
  configureServerLicense({ enforcement: "enforce", authority: null });
  const directory = await newWorkspace("restart");
  const denied = await call("POST", "/api/project/initialize", { body: { directory }, headers: { "x-toonflow-workspace": "1" } });
  assert.equal(denied.status, 403);
  assert.equal(denied.body.reason, "LICENSE_AUTHORITY_MISSING");
  // 只读仍可用
  const read = await call("GET", "/api/product/identity");
  assert.equal(read.status, 200);
  configureServerLicense({ enforcement: "enforce", authority: stub.authority });
});
