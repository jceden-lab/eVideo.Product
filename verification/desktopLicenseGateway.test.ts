import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * EVIDEO-V2-U3 本机入口拦截集成验证（真实 Express 网关 + 真实 licenseGateMiddleware + 真实策略）。
 *
 * 说明：本机安装的 Bun 为 1.3.13（锁文件为 1.4.4），`bun test` 下加载完整 Local Server（createApp）
 * 会因 undici@8.9.0 的 webidl 初始化失败（同样的失败可在未修改的 verification/editing.test.ts
 * “真实 HTTP 路由”用例复现），因此这里用最小 Express 路由复刻同一批受保护/只读/本机入口路径，
 * 验证网关中间件与策略的真实拦截行为；完整 Local Server 路由回归在 Bun 1.4.4 环境补跑。
 */

const root = await mkdtemp(join(tmpdir(), "evideo-verify-u3-license-gateway-"));
const { default: express } = await import("../toonflow/apps/server/node_modules/express/index.js");
const { licenseGateMiddleware } = await import("../toonflow/apps/desktop/src/license/licenseGate.ts");
const { licenseGateRejection } = await import("../toonflow/apps/desktop/src/license/licenseGate.ts");
const { localAlphaRouteDisposition } = await import("../toonflow/apps/desktop/src/localGatewayPolicy.ts");

afterAll(async () => {
  await rm(root, { recursive: true, force: true }).catch(() => undefined);
});

test("本机入口拦截：受限状态拒绝项目写入、生成、渲染与 Agent 操作（无副作用），只读浏览与本机握手仍可用", async () => {
  const workspace = join(root, "workspace");
  await mkdir(workspace, { recursive: true });
  const projectFile = join(workspace, "project.json");
  let generationRequests = 0;
  let renderRequests = 0;
  let agentRequests = 0;
  let desktopReadyRequests = 0;

  let allowed = false;
  const decide = () => (allowed
    ? { allowed: true as const }
    : { allowed: false as const, state: "RESTRICTED" as const, reason: "USER_DISABLED" as const, message: "账号已被禁用" });
  const gate = {
    authorizeProtectedOperation: decide,
    confirmProtectedOperation: async () => decide(),
  };
  const gateway = express();
  gateway.use(licenseGateMiddleware(gate));
  gateway.use(express.json());
  // 与 Local Server 同名的受保护 / 只读 / 本机入口路径（真实服务器实现在 Bun 1.4.4 环境回归）。
  gateway.post("/api/project/initialize", async (_request: any, response: any) => {
    await writeFile(projectFile, JSON.stringify({ name: "合成项目", revision: 1 }));
    response.json({ code: 200, data: { initialized: true }, message: "成功" });
  });
  gateway.put("/api/project/save", async (request: any, response: any) => {
    await writeFile(projectFile, JSON.stringify(request.body.project));
    response.json({ code: 200, data: { saved: true }, message: "成功" });
  });
  gateway.get("/api/project/get", (_request: any, response: any) => {
    response.json({ code: 200, data: { project: JSON.parse(readFileSync(projectFile, "utf8")) }, message: "成功" });
  });
  gateway.post("/api/ai/media/generate", (_request: any, response: any) => {
    generationRequests += 1;
    response.json({ code: 200, data: {}, message: "成功" });
  });
  gateway.post("/api/editing/render/start", (_request: any, response: any) => {
    renderRequests += 1;
    response.json({ code: 200, data: {}, message: "成功" });
  });
  gateway.post("/api/agent/create", (_request: any, response: any) => {
    agentRequests += 1;
    response.json({ code: 200, data: {}, message: "成功" });
  });
  gateway.post("/api/desktop/ready", (_request: any, response: any) => {
    desktopReadyRequests += 1;
    response.sendStatus(204);
  });

  const server = gateway.listen(0, "127.0.0.1") as any;
  await new Promise<void>((resolvePromise, reject) => {
    server.once("listening", resolvePromise);
    server.once("error", reject);
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const headers = { "x-toonflow-workspace": "1", "content-type": "application/json" };
  try {
    // 1) 受限：项目初始化被 403 拒绝，且没有任何副作用。
    const deniedInit = await fetch(`${base}/api/project/initialize`, { method: "POST", headers, body: JSON.stringify({ directory: workspace }) });
    assert.equal(deniedInit.status, 403);
    const deniedBody = await deniedInit.json() as any;
    assert.equal(deniedBody.errorCode, "LICENSE_RESTRICTED");
    assert.equal(deniedBody.state, "RESTRICTED");
    assert.equal(deniedBody.reason, "USER_DISABLED");
    assert.equal(deniedBody.message.includes("当前授权状态不允许此操作"), true);
    assert.deepEqual(await readdir(workspace), []);

    // 2) 授权后同一请求成功。
    allowed = true;
    const initialized = await fetch(`${base}/api/project/initialize`, { method: "POST", headers, body: JSON.stringify({ directory: workspace }) });
    assert.equal(initialized.status, 200);
    const before = await readFile(projectFile, "utf8");

    // 3) 再次受限：保存被拒且文件字节不变；只读 GET 仍然可用。
    allowed = false;
    const deniedSave = await fetch(`${base}/api/project/save`, {
      method: "PUT",
      headers,
      body: JSON.stringify({ directory: workspace, baseRevision: 1, project: { name: "被拒绝的修改", revision: 2 } }),
    });
    assert.equal(deniedSave.status, 403);
    assert.equal((await deniedSave.json() as any).errorCode, "LICENSE_RESTRICTED");
    assert.equal(await readFile(projectFile, "utf8"), before);

    const read = await fetch(`${base}/api/project/get`, { headers: { "x-toonflow-workspace": "1" } });
    assert.equal(read.status, 200);
    assert.equal((await read.json() as any).data.project.name, "合成项目");

    // 4) 生成、渲染与 Agent 入口在受限状态下被拒且下游未被调用。
    for (const path of ["/api/ai/media/generate", "/api/editing/render/start", "/api/agent/create"]) {
      const response = await fetch(`${base}${path}`, { method: "POST", headers, body: JSON.stringify({}) });
      assert.equal(response.status, 403, path);
      assert.equal((await response.json() as any).errorCode, "LICENSE_RESTRICTED", path);
    }
    assert.equal(generationRequests, 0);
    assert.equal(renderRequests, 0);
    assert.equal(agentRequests, 0);

    // 5) 非创作类本机握手不被授权网关拦截。
    const ready = await fetch(`${base}/api/desktop/ready`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    assert.equal(ready.status, 204);
    assert.equal(desktopReadyRequests, 1);

    // 6) 授权恢复后受保护写入重新可用。
    allowed = true;
    const saved = await fetch(`${base}/api/project/save`, {
      method: "PUT",
      headers,
      body: JSON.stringify({ directory: workspace, baseRevision: 1, project: { name: "授权后的修改", revision: 2 } }),
    });
    assert.equal(saved.status, 200);
    assert.equal(JSON.parse(await readFile(projectFile, "utf8")).name, "授权后的修改");
  } finally {
    await new Promise<void>(resolvePromise => server.close(() => resolvePromise()));
  }
});

test("Windows 内测网关分流：app 与 pass 入口都经过授权判断，forbidden 路径保持原有拒绝文案", async () => {
  // 与 apps/desktop/src/connection.ts 的 localAlpha 分支相同的中间件顺序：路径分流 → 授权判断 → app/pass。
  let allowed = false;
  const decide = () => (allowed
    ? { allowed: true as const }
    : { allowed: false as const, state: "UNAUTHENTICATED" as const, reason: "NOT_AUTHENTICATED" as const, message: "尚未登录" });
  const gate = {
    authorizeProtectedOperation: decide,
    confirmProtectedOperation: async () => decide(),
  };
  const app = express();
  app.use(express.json());
  const hits: string[] = [];
  app.post("/api/ai/media/generate", (_request: any, response: any) => {
    hits.push("generate");
    response.json({ code: 200, data: {}, message: "成功" });
  });
  app.post("/api/agent/create", (_request: any, response: any) => {
    hits.push("agent-create");
    response.json({ code: 200, data: {}, message: "成功" });
  });
  app.put("/api/project/save", (_request: any, response: any) => {
    hits.push("project-save");
    response.json({ code: 200, data: {}, message: "成功" });
  });
  app.get("/api/ai/models", (_request: any, response: any) => {
    hits.push("models-read");
    response.json({ code: 200, data: {}, message: "成功" });
  });
  const gateway = express();
  gateway.use((request: any, response: any, next: any) => {
    const disposition = localAlphaRouteDisposition(request.method, request.path);
    if (disposition === "forbidden") {
      return void response.status(403).json({ code: 403, message: "eVideo 内测版只提供本地创作，未开放此功能" });
    }
    // 与 connection.ts 相同：受保护入口先完成在线确认，再决定 app/pass 分流。
    void licenseGateRejection(gate, request.method, request.path).then(rejection => {
      if (rejection) return void response.status(rejection.code).json(rejection);
      if (disposition === "app") return void app(request, response, next);
      next();
    }, next);
  });
  gateway.use(app);
  const server = gateway.listen(0, "127.0.0.1") as any;
  await new Promise<void>((resolvePromise, reject) => {
    server.once("listening", resolvePromise);
    server.once("error", reject);
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const headers = { "x-toonflow-workspace": "1", "content-type": "application/json" };
  try {
    // app 分流入口（生成、Agent）与 pass 入口（项目保存）在未登录时都被拒绝，下游无调用。
    for (const path of ["/api/ai/media/generate", "/api/agent/create"]) {
      const response = await fetch(`${base}${path}`, { method: "POST", headers, body: "{}" });
      assert.equal(response.status, 403, path);
      assert.equal((await response.json() as any).errorCode, "LICENSE_RESTRICTED", path);
    }
    const save = await fetch(`${base}/api/project/save`, { method: "PUT", headers, body: "{}" });
    assert.equal(save.status, 403);
    assert.equal((await save.json() as any).errorCode, "LICENSE_RESTRICTED");
    assert.deepEqual(hits, []);

    // 只读入口保持可用。
    const models = await fetch(`${base}/api/ai/models`, { headers });
    assert.equal(models.status, 200);
    assert.deepEqual(hits, ["models-read"]);

    // 未开放路径保持原有 403 文案，不被授权错误替代。
    const forbidden = await fetch(`${base}/api/providers/debug/run`, { method: "POST", headers, body: "{}" });
    assert.equal(forbidden.status, 403);
    assert.equal((await forbidden.json() as any).errorCode, undefined);

    // 授权后受保护入口恢复可用。
    allowed = true;
    const generate = await fetch(`${base}/api/ai/media/generate`, { method: "POST", headers, body: "{}" });
    assert.equal(generate.status, 200);
    assert.deepEqual(hits, ["models-read", "generate"]);
  } finally {
    await new Promise<void>(resolvePromise => server.close(() => resolvePromise()));
  }
});
