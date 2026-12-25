import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cleanupServerLicenseEnforcement, createStubLicenseAuthority } from "./serverLicenseTestKit.ts";

/**
 * EVIDEO-V2-U4：Desktop 本机网关 ↔ Local Server 授权边界的衔接。
 *
 * 验证两点：
 *   1. 同一次受保护请求只向可信授权来源确认一次（网关完成在线确认后，用进程内标记告知同进程的
 *      Local Server，不重复往返；该标记不经过 HTTP，无法伪造）。
 *   2. 网关的分类比 Local Server 宽松时（U3 把某些入口视为只读/预览），Local Server 仍按自己的
 *      策略独立确认，不会因为“网关放行”而跳过授权检查。
 */

const root = await mkdtemp(join(tmpdir(), "evideo-verify-u4-gateway-"));
const webRoot = join(root, "web");
const dataDirectory = join(root, "data");
const workspaces = join(dataDirectory, "workspaces");
const workspace = join(workspaces, "gateway-handoff");
await mkdir(webRoot, { recursive: true });
await mkdir(workspace, { recursive: true });
await writeFile(join(workspace, "画布1.json"), '{"toonflowCanvas":true,"nodes":[],"edges":[],"viewport":{"x":0,"y":0,"zoom":1}}\n');

const { createApp } = await import("../toonflow/apps/server/src/app.ts");
const { createProductIdentity } = await import("../toonflow/packages/assets/productProfile.ts");
const { licenseGateRejection } = await import("../toonflow/apps/desktop/src/license/licenseGate.ts");
const { licenseOperationClass } = await import("../toonflow/apps/desktop/src/license/licenseOperationPolicy.ts");
const { markLicenseConfirmedForRequest } = await import("../toonflow/apps/server/src/utils/license/index.ts");
const { default: express } = await import("../toonflow/apps/server/node_modules/express/index.js");

const stub = createStubLicenseAuthority({ allowed: true, state: "AUTHORIZED", reason: "NONE" });
const app = await createApp({
  webRoot,
  dataDirectory,
  productIdentity: createProductIdentity("v1", "1.0.0"),
  licenseAuthority: stub.authority,
});
const server = app.listen(0, "127.0.0.1") as any;
await once(server, "listening");
const base = `http://127.0.0.1:${server.address().port}`;

// 与 apps/desktop/src/connection.ts 的 Windows 内测分支同一顺序：网关授权门 → 进程内确认标记 → Local Server。
const gateway = express();
gateway.use((request: any, response: any, next: any) => {
  return void licenseGateRejection(stub.authority as any, request.method, request.path).then((rejection: any) => {
    if (rejection) return void response.status(rejection.code).json(rejection);
    if (licenseOperationClass(request.method, request.path) === "protected") markLicenseConfirmedForRequest(response);
    app(request, response, next);
  }, next);
});
const gatewayServer = gateway.listen(0, "127.0.0.1") as any;
await once(gatewayServer, "listening");
const gatewayBase = `http://127.0.0.1:${gatewayServer.address().port}`;

const originalConsoleError = console.error;
console.error = () => {};

afterAll(async () => {
  console.error = originalConsoleError;
  cleanupServerLicenseEnforcement();
  gatewayServer.closeAllConnections?.();
  server.closeAllConnections?.();
  await new Promise<void>(resolvePromise => gatewayServer.close(() => resolvePromise()));
  await new Promise<void>(resolvePromise => server.close(() => resolvePromise()));
  await rm(root, { recursive: true, force: true });
});

async function call(target: string, method: string, path: string, body?: unknown) {
  const headers: Record<string, string> = { origin: base, "x-toonflow-workspace": "1" };
  if (body !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(`${target}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await response.text();
  let parsed: any = null;
  try { parsed = JSON.parse(text); } catch { /* 非 JSON */ }
  return { status: response.status, body: parsed, text };
}

test("经 Desktop 网关的受保护请求只在线确认一次（进程内标记，不重复往返）", async () => {
  stub.set({ allowed: true, state: "AUTHORIZED", reason: "NONE" });
  stub.reset();
  const initialized = await call(gatewayBase, "POST", "/api/project/initialize", { directory: workspace });
  assert.equal(initialized.status, 200, initialized.text.slice(0, 200));
  assert.equal(stub.count(), 1, "网关确认一次后 Local Server 不应重复确认");
  assert.equal((await stat(join(workspace, "project.json"))).isFile(), true);

  // 只读入口不触发任何确认。
  stub.reset();
  const read = await call(gatewayBase, "GET", `/api/project/get?directory=${encodeURIComponent(workspace)}`);
  assert.equal(read.status, 200);
  assert.equal(stub.count(), 0);
});

test("绕过网关直接请求 Local Server 时由 Local Server 自己确认", async () => {
  stub.set({ allowed: true, state: "AUTHORIZED", reason: "NONE" });
  stub.reset();
  const written = await fetch(`${base}/api/workspaces/files/write?directory=${encodeURIComponent(workspace)}&path=${encodeURIComponent("画布1.json")}`, {
    method: "PUT",
    headers: { origin: base, "x-toonflow-workspace": "1", "content-type": "application/octet-stream" },
    body: new TextEncoder().encode('{"toonflowCanvas":true,"nodes":[],"edges":[],"viewport":{"x":5,"y":6,"zoom":1}}\n'),
  });
  assert.equal(written.status, 200);
  assert.equal(stub.count(), 1, "直接请求必须由 Local Server 自己向可信授权来源确认");
});

test("网关分类较宽松（U3 视为只读/预览）时 Local Server 仍按自己的策略独立确认并拒绝", async () => {
  // U3 的 Desktop 策略把这两个入口视为「非创作类本机操作」，网关不会确认；
  // U4 的 Local Server 策略把它们视为受保护（媒体任务状态可触发恢复；预览会启动 FFmpeg）。
  assert.equal(licenseOperationClass("POST", "/api/ai/media/tasks/status"), "read");
  assert.equal(licenseOperationClass("POST", "/api/media/preview"), "read");

  stub.set({ allowed: false, state: "RESTRICTED", reason: "USER_DISABLED" });
  stub.reset();
  for (const path of ["/api/ai/media/tasks/status", "/api/media/preview"]) {
    const response = await call(gatewayBase, "POST", path, { directory: workspace, taskIds: ["00000000-0000-4000-8000-000000000000"], resume: true });
    assert.equal(response.status, 403, `${path} 必须被 Local Server 独立拒绝`);
    assert.equal(response.body.errorCode, "LICENSE_RESTRICTED");
    assert.equal(response.body.reason, "USER_DISABLED");
  }
  assert.equal(stub.count(), 2, "两次请求都应由 Local Server 各自在线确认");

  // 授权有效时同一入口可正常进入业务处理（此处为参数校验错误，不是授权拒绝）。
  stub.set({ allowed: true, state: "AUTHORIZED", reason: "NONE" });
  const allowed = await call(gatewayBase, "POST", "/api/ai/media/tasks/status", { directory: workspace, taskIds: ["00000000-0000-4000-8000-000000000000"] });
  assert.notEqual(allowed.status, 403);
  assert.notEqual(allowed.body?.errorCode, "LICENSE_RESTRICTED");
});
