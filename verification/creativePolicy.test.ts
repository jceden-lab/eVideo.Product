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
  for (const name of ["read", "ls", "grep", "find", "getCanvas", "getCanvasNodes", "node:getConfig", "askUser", "listModelPromptSkills", "listMediaModels", "submitCreativePlan", "executeCreativeStep"]) {
    assert.equal(allowed(name), true, name);
  }
  assert.equal(allowed("skillOperator", { action: "read" }), true);
  assert.equal(allowed("skillOperator", { action: "update" }), false);
  assert.equal(allowed("memory", { action: "read" }), true);
  assert.equal(allowed("memory", { action: "save" }), false);
});

test("generic ffmpeg/ffprobe tools stay blocked in governed sessions so editing cannot bypass the fixed compiler", () => {
  for (const name of ["ffmpeg", "ffprobe"]) {
    assert.equal(allowed(name, {}, true, false), false, name);
    assert.equal(allowed(name, {}, true, true), false, name);
    assert.equal(allowsAgentToolExecution({ creativeSession: false, hasPlan: true, name, params: {} }), false, name);
  }
});

test("non-creative sessions without a plan keep the pre-existing unrestricted tool policy", () => {
  for (const name of ["ffmpeg", "ffprobe"]) {
    assert.equal(allowsAgentToolExecution({ creativeSession: false, hasPlan: false, name, params: {} }), true, name);
  }
});

test("governed editing tools are allowed but approval is enforced by the backend", () => {
  for (const name of ["probeEditMedia", "submitEditPlan", "startEditRender", "getEditRenderStatus"]) {
    assert.equal(allowed(name, {}, true, false), true, name);
  }
});

