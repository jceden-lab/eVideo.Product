import { test } from "bun:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

/**
 * EVIDEO-V2-U4：Local Server 授权策略单元测试（纯函数，无网络、无磁盘写入）。
 *
 * 覆盖：默认拒绝、只读白名单、按实际副作用分类（不按 HTTP 方法）、路径歧义 fail-closed、
 * /mcp 与 /a2a 始终受保护，以及「路由表 ↔ 白名单」一致性（白名单没有失效条目，
 * 路由表里未列入白名单的入口一律受保护）。
 */

const { serverLicenseOperationClass, serverLicenseReadOnlyRoutes, normalizeServerLicensePath } = await import(
  "../toonflow/apps/server/src/utils/license/index.ts"
);

const readOnly = new Set(serverLicenseReadOnlyRoutes.map(entry => entry.toLowerCase()));

test("未列入白名单的入口默认受保护（默认拒绝）", () => {
  assert.equal(serverLicenseOperationClass("POST", "/api/project/save"), "protected");
  assert.equal(serverLicenseOperationClass("PUT", "/api/project/save"), "protected");
  assert.equal(serverLicenseOperationClass("POST", "/api/ai/media/generate"), "protected");
  assert.equal(serverLicenseOperationClass("POST", "/api/ffmpeg/execute"), "protected");
  assert.equal(serverLicenseOperationClass("POST", "/api/editing/render/start"), "protected");
  assert.equal(serverLicenseOperationClass("POST", "/api/creative/plans/confirm"), "protected");
  assert.equal(serverLicenseOperationClass("POST", "/api/agent"), "protected");
  assert.equal(serverLicenseOperationClass("POST", "/api/editing/render/retry"), "protected");
  assert.equal(serverLicenseOperationClass("POST", "/api/ai/media/tasks/status"), "protected");
  assert.equal(serverLicenseOperationClass("POST", "/api/media/preview"), "protected");
  // 未知 /api 路径同样受保护（不因 404 而放行）。
  assert.equal(serverLicenseOperationClass("POST", "/api/does-not-exist"), "protected");
  assert.equal(serverLicenseOperationClass("GET", "/api/does-not-exist"), "protected");
});

test("只读白名单内的入口放行", () => {
  for (const entry of serverLicenseReadOnlyRoutes) {
    const [method, path] = entry.split(" ");
    assert.equal(serverLicenseOperationClass(method!, path!), "read", `${entry} 应为只读`);
  }
  assert.equal(serverLicenseOperationClass("get", "/api/project/get"), "read", "方法大小写不敏感");
  assert.equal(serverLicenseOperationClass("GET", "/api/project/get/"), "read", "尾斜线归一化");
  assert.equal(serverLicenseOperationClass("GET", "/api/project/get?directory=x"), "read", "查询串不参与分类");
});

test("按实际副作用分类：GET 也可能受保护，POST 也可能只读", () => {
  // GET 但有副作用 / 属于导出与渲染
  assert.equal(serverLicenseOperationClass("GET", "/api/workspaces/files/export"), "protected");
  assert.equal(serverLicenseOperationClass("GET", "/api/workspaces/clone"), "protected");
  // POST 但只读或属于非创作类本机动作
  assert.equal(serverLicenseOperationClass("POST", "/api/desktop/clipboard/read"), "read");
  assert.equal(serverLicenseOperationClass("POST", "/api/desktop/ready"), "read");
  assert.equal(serverLicenseOperationClass("PUT", "/api/settings/save"), "read");
  assert.equal(serverLicenseOperationClass("POST", "/api/workspaces/files/reveal"), "read");
  // 同一路径不同方法分类不同
  assert.equal(serverLicenseOperationClass("GET", "/api/project/get"), "read");
  assert.equal(serverLicenseOperationClass("PUT", "/api/project/save"), "protected");
});

test("路径歧义与穿越一律 fail-closed", () => {
  for (const path of [
    "/api/project/get/../save",
    "/api/project/get/%2e%2e/save",
    "/api/project%2fget",
    "/api/project\\get",
    "/api/project/get;x=1",
    "/api//project/get",
    "/api/project/get%00",
    `/api/${"a".repeat(5000)}`,
  ]) {
    assert.equal(serverLicenseOperationClass("GET", path), "protected", `${path} 必须按受保护处理`);
  }
  assert.equal(normalizeServerLicensePath("/api/project/get"), "/api/project/get");
  assert.equal(normalizeServerLicensePath("/api/project/get/%2e%2e"), undefined);
  // 非白名单的残余编码路径仍按受保护处理（不会命中只读白名单）。
  assert.equal(serverLicenseOperationClass("GET", "/api/project/get/%zz"), "protected");
});

test("/mcp 与 /a2a 是 Agent 执行入口，任何方法都受保护", () => {
  for (const method of ["GET", "POST", "PUT", "DELETE", "HEAD"]) {
    assert.equal(serverLicenseOperationClass(method, "/mcp"), "protected");
    assert.equal(serverLicenseOperationClass(method, "/mcp/anything"), "protected");
    assert.equal(serverLicenseOperationClass(method, "/a2a/team-a"), "protected");
  }
});

test("静态前端资源只读方法放行，其余方法受保护", () => {
  assert.equal(serverLicenseOperationClass("GET", "/"), "read");
  assert.equal(serverLicenseOperationClass("GET", "/assets/app.js"), "read");
  assert.equal(serverLicenseOperationClass("HEAD", "/index.html"), "read");
  assert.equal(serverLicenseOperationClass("POST", "/assets/app.js"), "protected");
  assert.equal(serverLicenseOperationClass("OPTIONS", "/api/project/save"), "read", "预检请求没有副作用");
});

test("路由表与只读白名单一致：白名单无失效条目，其余入口全部受保护", async () => {
  const routerSource = await readFile(new URL("../toonflow/apps/server/src/router.ts", import.meta.url), "utf8");
  const imports = new Map<string, string>();
  for (const match of routerSource.matchAll(/import (route\d+) from "\.\/(routes\/[^"]+)";/g)) {
    imports.set(match[1]!, match[2]!);
  }
  const routes: string[] = [];
  for (const match of routerSource.matchAll(/app\.use\("(\/api[^"]*)", (route\d+)\);/g)) {
    const file = new URL(`../toonflow/apps/server/src/${imports.get(match[2]!)}.ts`, import.meta.url);
    const source = await readFile(file, "utf8");
    const methods = [...new Set([...source.matchAll(/(?:\bRouter\(\)|\bcreateRouter\(\)|\brouter)\s*\.\s*(get|post|put|delete|patch|all)\s*\(/g)].map(m => m[1]!.toUpperCase()))];
    assert.ok(methods.length > 0, `未能解析 ${match[1]} 的 HTTP 方法`);
    for (const method of methods) routes.push(`${method.toLowerCase()} ${match[1]!.toLowerCase()}`);
  }
  assert.ok(routes.length > 200, `路由表解析结果过少：${routes.length}`);

  const routeSet = new Set(routes);
  // 白名单不能包含不存在的入口（避免复制粘贴造成的死条目）。
  const dead = [...readOnly].filter(entry => !routeSet.has(entry));
  assert.deepEqual(dead, [], `只读白名单包含不存在的入口：${dead.join(", ")}`);
  // 白名单之外的所有入口都必须是受保护。
  const leaked = routes.filter(route => !readOnly.has(route) && serverLicenseOperationClass(...(route.split(" ") as [string, string])) !== "protected");
  assert.deepEqual(leaked, [], `以下入口未被授权边界覆盖：${leaked.join(", ")}`);
  // 关键入口必须受保护。
  for (const critical of [
    "post /api/project/initialize",
    "post /api/project/registerasset",
    "put /api/project/save",
    "post /api/ai/media/generate",
    "post /api/ai/media/tasks/status",
    "post /api/ai/media/tasks/cancel",
    "post /api/ffmpeg/execute",
    "post /api/media/preview",
    "post /api/editing/render/start",
    "post /api/editing/render/retry",
    "post /api/editing/plans/approve",
    "post /api/creative/plans/confirm",
    "put /api/creative/plans/save",
    "post /api/agent",
    "post /api/singleagent/run",
    "put /api/workspaces/files/write",
    "get /api/workspaces/files/export",
    "delete /api/assets/remove",
    "post /api/pluginServer/connect".toLowerCase(),
  ]) {
    assert.ok(routeSet.has(critical), `关键入口不存在：${critical}`);
    assert.ok(!readOnly.has(critical), `关键入口不得列入只读白名单：${critical}`);
  }
});
