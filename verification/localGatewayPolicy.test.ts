import assert from "node:assert/strict";
import test from "node:test";
import { localAlphaRouteDisposition } from "../toonflow/apps/desktop/src/localGatewayPolicy.ts";

test("creative plan metadata routes are allowed through the local desktop gateway", () => {
  const routes: [string, string][] = [
    ["GET", "/api/creative/plans/get"],
    ["GET", "/api/creative/plans/list"],
    ["PUT", "/api/creative/plans/save"],
    ["POST", "/api/creative/plans/confirm"],
    ["POST", "/api/creative/plans/adopt"],
  ];
  for (const [method, path] of routes) {
    assert.equal(localAlphaRouteDisposition(method, path), "pass", `${method} ${path}`);
  }
});

test("unknown creative routes remain denied by the local desktop gateway", () => {
  assert.equal(localAlphaRouteDisposition("POST", "/api/creative/plans/execute"), "forbidden");
});

test("creative plan grants do not authorize other HTTP methods", () => {
  const wrongMethodRoutes: [string, string][] = [
    ["GET", "/api/creative/plans/confirm"],
    ["PUT", "/api/creative/plans/get"],
    ["POST", "/api/creative/plans/list"],
    ["DELETE", "/api/creative/plans/save"],
    ["GET", "/api/creative/plans/adopt"],
    ["HEAD", "/api/creative/plans/get"],
  ];

  for (const [method, path] of wrongMethodRoutes) {
    assert.equal(localAlphaRouteDisposition(method, path), "forbidden", `${method} ${path}`);
  }
});

test("editing plan and render routes are allowed through the local desktop gateway", () => {
  const routes: [string, string][] = [
    ["POST", "/api/editing/plans/create"],
    ["PUT", "/api/editing/plans/update"],
    ["GET", "/api/editing/plans/get"],
    ["GET", "/api/editing/plans/list"],
    ["POST", "/api/editing/plans/approve"],
    ["POST", "/api/editing/render/start"],
    ["GET", "/api/editing/render/status"],
    ["POST", "/api/editing/render/cancel"],
    ["POST", "/api/editing/render/retry"],
  ];
  for (const [method, path] of routes) {
    assert.equal(localAlphaRouteDisposition(method, path), "pass", `${method} ${path}`);
  }
});

test("editing routes require the exact method and unknown editing routes stay denied", () => {
  const wrongMethodRoutes: [string, string][] = [
    ["GET", "/api/editing/plans/create"],
    ["POST", "/api/editing/plans/get"],
    ["DELETE", "/api/editing/plans/update"],
    ["GET", "/api/editing/render/start"],
    ["POST", "/api/editing/render/status"],
    ["HEAD", "/api/editing/plans/list"],
  ];
  for (const [method, path] of wrongMethodRoutes) {
    assert.equal(localAlphaRouteDisposition(method, path), "forbidden", `${method} ${path}`);
  }
  assert.equal(localAlphaRouteDisposition("POST", "/api/editing/render/autoRetry"), "forbidden");
  assert.equal(localAlphaRouteDisposition("POST", "/api/editing/plans/../render/start"), "forbidden");
});

test("canonical method, case, trailing slash and query/hash resolve to the same allowlist entry", () => {
  const equivalentRoutes: [string, string][] = [
    ["get", "/api/creative/plans/get"],
    ["GET", "/API/Creative/Plans/Get"],
    ["GET", "/api/creative/plans/get/"],
    ["GET", "/api/creative/plans/get?x=1#y"],
    ["GET", "/api/creative/plans/get/?x=1#y"],
    ["GET", "/api/creative/plans/list#fragment"],
  ];

  for (const [method, path] of equivalentRoutes) {
    assert.equal(localAlphaRouteDisposition(method, path), "pass", `${method} ${path}`);
  }

  assert.equal(localAlphaRouteDisposition("GET", "/api/creative/plans/get//"), "forbidden");
});

test("traversal, backslashes, repeated slashes and encoded unknown paths cannot bypass the allowlist", () => {
  const forbiddenPaths = [
    "/api/creative/plans/../execute",
    "/api/creative/plans/%2e%2e/execute",
    "/api/creative/plans/%2E%2E/execute",
    "/api/creative/plans/%252e%252e/execute",
    "/api/creative/plans/%2e%2e%2fexecute",
    "/api/creative/plans/%2e%2e%5cexecute",
    "/api/creative/plans/./get",
    "/api/creative/plans/%2e/get",
    "/api\\creative\\plans\\get",
    "/api%5ccreative%5cplans%5cget",
    "/api//creative/plans/get",
    "//api/creative/plans/get",
    "/api/creative/plans//get",
    "/api/creative/plans/get//",
    "/api/creative/plans/get;ignored",
    "/%61pi/creative/plans/execute",
    "/%61pi/creative/plans/%65xecute",
    "/%61pi/creative/plans/%2e%2e/%65xecute",
    "/api/creative/plans/get%3fx=1",
    "/api/creative/plans/get%23x",
    "/api/creative/plans/%E0%A4%A/get",
  ];

  for (const method of ["GET", "POST"]) {
    for (const path of forbiddenPaths) {
      assert.equal(localAlphaRouteDisposition(method, path), "forbidden", `${method} ${path}`);
    }
  }

  // Percent-decoding is canonicalization, not an additional grant: an encoded
  // spelling of a granted route maps to that route; any other path stays denied.
  assert.equal(localAlphaRouteDisposition("GET", "/%61pi/creative/plans/get"), "pass");
});
