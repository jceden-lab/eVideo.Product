import assert from "node:assert/strict";
import test from "node:test";
import { allowsAgentToolExecution } from "../toonflow/apps/server/src/agent/tools/creativePolicy.ts";

const allowed = (name: string, params: unknown = {}, creativeSession = true, hasPlan = false) =>
  Boolean(allowsAgentToolExecution({ creativeSession, hasPlan, name, params }));

test("new creative session denies side effects before any plan exists", () => {
  for (const name of ["write", "edit", "generateImage", "generateVideo", "subAgent", "webFetch", "mcp:tool", "getArbitraryPluginTool"]) {
    assert.equal(allowed(name), false, name);
  }
});

test("existing governed plan does not turn unrelated tools into approved steps", () => {
  for (const name of ["write", "generateImage", "node:generateVideo", "skillOperator", "installMarketPlugin"]) {
    assert.equal(allowed(name, {}, false, true), false, name);
  }
});

test("read-only inspection and plan operations remain available", () => {
  for (const name of ["read", "ls", "grep", "find", "getCanvas", "getCanvasNodes", "node:getConfig", "askUser", "listModelPromptSkills", "submitCreativePlan", "executeCreativeStep"]) {
    assert.equal(allowed(name), true, name);
  }
  assert.equal(allowed("skillOperator", { action: "read" }), true);
  assert.equal(allowed("skillOperator", { action: "update" }), false);
  assert.equal(allowed("memory", { action: "read" }), true);
  assert.equal(allowed("memory", { action: "save" }), false);
});

