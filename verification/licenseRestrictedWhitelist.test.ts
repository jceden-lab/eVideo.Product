import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative, resolve, sep } from "node:path";
import { cleanupServerLicenseEnforcement, createStubLicenseAuthority } from "./serverLicenseTestKit.ts";

/**
 * EVIDEO-V2-U5-2 WP6：D-13 只验证 U3 既有受限状态白名单，不扩大白名单。
 * 真实 Local Server + 进程内受限授权桩；不联网、不调用模型、不执行 FFmpeg。
 */

const projectRoot = resolve(import.meta.dirname, "..");
const root = await mkdtemp(join(tmpdir(), "evideo-verify-u5-2-whitelist-"));
const webRoot = join(root, "web");
const dataDirectory = join(root, "data");
const workspaces = join(dataDirectory, "workspaces");
await mkdir(webRoot, { recursive: true });
await mkdir(dataDirectory, { recursive: true });
await mkdir(workspaces, { recursive: true });

const { createApp } = await import("../toonflow/apps/server/src/app.ts");
const { createProductIdentity } = await import("../toonflow/packages/assets/productProfile.ts");
const { serverLicenseOperationClass, serverLicenseReadOnlyRoutes } = await import("../toonflow/apps/server/src/utils/license/index.ts");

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
  const resolvedRoot = resolve(root);
  if (!resolvedRoot.startsWith(`${resolve(tmpdir())}${sep}`) || !resolvedRoot.includes("evideo-verify-")) {
    throw new Error("测试清理路径越界");
  }
  await rm(resolvedRoot, { recursive: true, force: true });
});

async function call(method: string, path: string, body?: unknown) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      "x-toonflow-workspace": "1",
      origin: base,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let parsed: any = null;
  try { parsed = JSON.parse(text); } catch { /* 保留原始文本用于诊断 */ }
  return { status: response.status, body: parsed, text };
}

async function workspaceSnapshot(directory: string): Promise<Record<string, string>> {
  const snapshot: Record<string, string> = {};
  async function walk(current: string) {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.isFile()) {
        snapshot[relative(directory, full).replaceAll("\\", "/")] = createHash("sha256").update(await readFile(full)).digest("hex");
      }
    }
  }
  await walk(directory);
  return snapshot;
}

test("D-13 只读白名单分类保持不变：作品可查看，项目/素材/生成/渲染/创作执行默认拒绝", () => {
  for (const route of [
    "GET /api/project/get",
    "GET /api/assets/list",
    "GET /api/assets/read",
    "GET /api/workspaces/files/list",
    "GET /api/workspaces/files/read",
    "GET /api/agent/list",
    "GET /api/editing/plans/list",
  ]) {
    assert.equal(serverLicenseOperationClass(...(route.split(" ") as [string, string])), "read", `${route} 应允许只读`);
  }
  for (const route of [
    "POST /api/project/initialize",
    "PUT /api/project/save",
    "POST /api/project/registerAsset",
    "PUT /api/assets/save",
    "POST /api/assets/mkdir",
    "PUT /api/workspaces/files/write",
    "POST /api/ai/generate",
    "POST /api/ai/media/generate",
    "POST /api/ai/media/tasks/status",
    "POST /api/media/preview",
    "POST /api/ffmpeg/execute",
    "POST /api/editing/render/start",
    "POST /api/editing/render/retry",
    "PUT /api/creative/plans/save",
    "POST /api/creative/plans/confirm",
    "POST /api/creative/plans/adopt",
    "POST /api/agent",
    "POST /api/agent/answer",
    "POST /api/singleAgent/run",
    "POST /mcp",
    "POST /a2a/team-a",
  ]) {
    assert.equal(serverLicenseOperationClass(...(route.split(" ") as [string, string])), "protected", `${route} 必须受保护`);
  }
  for (const route of [
    "PUT /api/settings/save",
    "PUT /api/settings/personalization/save",
    "POST /api/desktop/ready",
    "POST /api/desktop/clipboard/read",
    "POST /api/workspaces/selectDirectory",
    "POST /api/workspaces/files/reveal",
  ]) {
    assert.ok(serverLicenseReadOnlyRoutes.includes(route), `${route} 按 D-13 保留既有非创作策略`);
    assert.equal(serverLicenseOperationClass(...(route.split(" ") as [string, string])), "read");
  }
});

test("D-13 受限时作品只读可用；项目/素材写入、生成、FFmpeg、渲染、Creative Plan 与 Agent 均 403 且无副作用", async () => {
  const directory = join(workspaces, "restricted-whitelist");
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, "画布1.json"), '{"toonflowCanvas":true,"nodes":[],"edges":[],"viewport":{"x":0,"y":0,"zoom":1}}\n');
  stub.set({ allowed: true, state: "AUTHORIZED", reason: "NONE" });
  const initialized = await call("POST", "/api/project/initialize", { directory });
  assert.equal(initialized.status, 200, initialized.text.slice(0, 200));
  const before = await workspaceSnapshot(directory);

  stub.set({ allowed: false, state: "RESTRICTED", reason: "ENTITLEMENT_EXPIRED" });
  for (const [method, path] of [
    ["GET", `/api/project/get?directory=${encodeURIComponent(directory)}`],
    ["GET", `/api/assets/list?directory=${encodeURIComponent(directory)}`],
    ["GET", `/api/workspaces/files/list?directory=${encodeURIComponent(directory)}`],
    ["GET", `/api/workspaces/files/read?directory=${encodeURIComponent(directory)}&path=${encodeURIComponent("画布1.json")}`],
  ]) {
    const result = await call(method, path);
    assert.equal(result.status, 200, `${method} ${path} 受限时仍应可读：${result.text.slice(0, 160)}`);
  }

  const protectedRequests: Array<[string, string, unknown]> = [
    ["PUT", `/api/project/save?directory=${encodeURIComponent(directory)}`, { directory, project: {} }],
    ["POST", "/api/project/registerAsset", { directory, baseRevision: 1, path: "assets/a.png" }],
    ["PUT", `/api/assets/save?directory=${encodeURIComponent(directory)}&path=${encodeURIComponent("assets/a.txt")}`, {}],
    ["PUT", `/api/workspaces/files/write?directory=${encodeURIComponent(directory)}&path=${encodeURIComponent("画布1.json")}`, { content: "should-not-write" }],
    ["POST", "/api/ai/generate", { directory }],
    ["POST", "/api/ai/media/generate", { directory, mediaType: "video" }],
    ["POST", "/api/ffmpeg/execute", { directory, requestId: "00000000-0000-4000-8000-000000000000", options: {}, calls: [], operation: { method: "prepare", args: [] } }],
    ["POST", "/api/editing/render/start", { directory, planId: "00000000-0000-4000-8000-000000000000" }],
    ["POST", "/api/creative/plans/confirm", { directory, planId: "00000000-0000-4000-8000-000000000000", revision: 1, decision: "approve" }],
    ["POST", "/api/agent", { directory, prompt: "合成提示词" }],
    ["POST", "/mcp", {}],
    ["POST", "/a2a/team-a", {}],
  ];
  for (const [method, path, body] of protectedRequests) {
    const result = await call(method, path, body);
    assert.equal(result.status, 403, `${method} ${path} 应被 Local Server 拒绝：${result.text.slice(0, 160)}`);
    assert.equal(result.body?.errorCode, "LICENSE_RESTRICTED");
    assert.equal(result.body?.reason, "ENTITLEMENT_EXPIRED");
  }
  assert.deepEqual(await workspaceSnapshot(directory), before, "受限拒绝不得改变项目/素材/渲染输出");
});

test("D-13 设置偏好等既有非创作操作在受限状态仍按现有策略工作", async () => {
  stub.set({ allowed: false, state: "RESTRICTED", reason: "USER_DISABLED" });
  const confirmationsBefore = stub.count();
  const saved = await call("PUT", "/api/settings/save", {
    settings: { general: { uiLanguage: "zh-CN", preferenceProbe: "u5-2" } },
  });
  assert.equal(saved.status, 200, saved.text.slice(0, 300));
  const loaded = await call("GET", "/api/settings/get");
  assert.equal(loaded.status, 200);
  assert.equal(loaded.body?.data?.general?.preferenceProbe, "u5-2");
  const persisted = JSON.parse(await readFile(join(dataDirectory, "settings.json"), "utf8"));
  assert.equal(persisted.settings.general.preferenceProbe, "u5-2");
  assert.equal(stub.count(), confirmationsBefore, "只读与非创作白名单不触发授权在线确认");
});
