import { afterAll, test } from "bun:test";
import { authorizedLicenseAuthority, cleanupServerLicenseEnforcement } from "./serverLicenseTestKit.ts";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { chmod, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const root = await mkdtemp(join(tmpdir(), "evideo-project-model-test-"));
const dataDirectory = join(root, "data");
const workspaces = join(dataDirectory, "workspaces");
await mkdir(workspaces, { recursive: true });
process.env.TOONFLOW_DATA_DIR = dataDirectory;

const project = await import("../toonflow/apps/server/src/utils/project/index.ts");
const schema = await import("../toonflow/apps/server/src/utils/project/schema.ts");
const workspaceFiles = await import("../toonflow/apps/server/src/utils/workspace/files.ts");
const { localAlphaRouteDisposition } = await import("../toonflow/apps/desktop/src/localGatewayPolicy.ts");

afterAll(async () => {
  cleanupServerLicenseEnforcement();
  if (!resolve(root).startsWith(`${resolve(tmpdir())}\\`)) throw new Error("测试清理路径越界");
  await rm(root, { recursive: true, force: true });
});

let sequence = 0;
async function projectDirectory(label: string) {
  const directory = join(workspaces, `${label}-${++sequence}`);
  await mkdir(directory, { recursive: true });
  return directory;
}

function contentOf(record: any) {
  return {
    story: structuredClone(record.story),
    characters: structuredClone(record.characters),
    scenes: structuredClone(record.scenes),
    shots: structuredClone(record.shots),
    assets: structuredClone(record.assets),
  };
}

function sha256(bytes: Uint8Array) {
  return createHash("sha256").update(bytes).digest("hex");
}

test("旧项目没有 project.json 时只读兼容，显式初始化不改原文件", async () => {
  const directory = await projectDirectory("legacy");
  const canvas = '{\n  "toonflowCanvas": true,\n  "nodes": [],\n  "edges": [],\n  "viewport": { "x": 0, "y": 0, "zoom": 1 }\n}\n';
  await writeFile(join(directory, "画布1.json"), canvas);
  const before = (await readdir(directory)).sort();
  const state = await project.getProjectState(directory);
  assert.equal(state.initialized, false);
  assert.equal(state.project, null);
  assert.deepEqual((await readdir(directory)).sort(), before);
  await assert.rejects(
    () => project.saveProject(directory, 1, { story: { title: "", synopsis: "", script: "" }, characters: [], scenes: [], shots: [], assets: [] }),
    (error: any) => error.code === "PROJECT_NOT_INITIALIZED",
  );
  assert.equal(await readFile(join(directory, "画布1.json"), "utf8"), canvas);
  assert.equal((await readdir(directory)).includes("project.json"), false);

  const initialized = await project.initializeProject(directory);
  assert.equal(initialized.format, "eVideoProject");
  assert.equal(initialized.schemaVersion, 1);
  assert.equal(initialized.revision, 1);
  assert.equal(initialized.createdAt, initialized.updatedAt);
  assert.match(initialized.id, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
  assert.deepEqual(initialized.characters, []);
  assert.deepEqual(initialized.assets, []);
  assert.equal(await readFile(join(directory, "画布1.json"), "utf8"), canvas);
  const onDisk = JSON.parse(await readFile(join(directory, "project.json"), "utf8"));
  assert.equal(onDisk.id, initialized.id);

  await assert.rejects(() => project.initializeProject(directory), (error: any) => error.code === "PROJECT_EXISTS");
  assert.equal(JSON.parse(await readFile(join(directory, "project.json"), "utf8")).id, initialized.id);
  assert.deepEqual(await project.getProjectState(directory), { initialized: true, project: initialized });
});

test("工程文件对非法 JSON、未知版本和不符合 schema 的内容给出明确错误且不改写", async () => {
  assert.throws(() => schema.parseProjectText("{bad"), (error: any) => error.code === "PROJECT_INVALID_JSON");
  const directory = await projectDirectory("invalid");
  const initialized = await project.initializeProject(directory);
  const file = join(directory, "project.json");
  const originalText = await readFile(file, "utf8");
  const valid = JSON.parse(originalText);

  assert.throws(
    () => schema.parseProjectText(JSON.stringify({ ...valid, schemaVersion: 2 })),
    (error: any) => error.code === "PROJECT_VERSION_UNSUPPORTED",
  );
  assert.throws(
    () => schema.parseProjectText(JSON.stringify({
      ...valid,
      assets: [{ id: crypto.randomUUID(), kind: "image", path: "../outside.png", origin: "original" }],
    })),
    (error: any) => error.code === "PROJECT_INVALID",
  );
  assert.throws(
    () => schema.parseProjectText(JSON.stringify({
      ...valid,
      shots: [{ id: crypto.randomUUID(), order: 1, sceneId: crypto.randomUUID(), characterIds: [], description: "", outputAssetIds: [] }],
    })),
    (error: any) => error.code === "PROJECT_INVALID",
  );

  await writeFile(file, JSON.stringify({ ...valid, schemaVersion: 2 }));
  const changed = await readFile(file, "utf8");
  await assert.rejects(
    () => project.getProjectState(directory),
    (error: any) => error.code === "PROJECT_VERSION_UNSUPPORTED",
  );
  assert.equal(await readFile(file, "utf8"), changed);
  await assert.rejects(() => project.initializeProject(directory), (error: any) => error.code === "PROJECT_EXISTS");
  assert.equal(await readFile(file, "utf8"), changed);
  assert.equal(initialized.id, valid.id);
});

test("素材登记、稳定 ID、衍生素材引用、revision 冲突和原始素材保护", async () => {
  const directory = await projectDirectory("assets");
  const initial = await project.initializeProject(directory);
  assert.equal(initial.revision, 1);
  await mkdir(join(directory, "assets"));
  const originalBytes = Buffer.from("synthetic original asset");
  await writeFile(join(directory, "assets", "reference.png"), originalBytes);

  const withOriginal = await project.registerAsset(directory, { baseRevision: 1, path: "assets/reference.png" });
  assert.equal(withOriginal.revision, 2);
  const originalAsset = withOriginal.assets[0]!;
  assert.equal(originalAsset.origin, "original");
  assert.equal(originalAsset.kind, "image");
  assert.equal(originalAsset.mimeType, "image/png");
  assert.equal(originalAsset.path, "assets/reference.png");
  assert.equal(originalAsset.sha256, sha256(originalBytes));
  assert.match(originalAsset.id, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);

  await assert.rejects(
    () => project.registerAsset(directory, { baseRevision: 1, path: "assets/reference.png" }),
    (error: any) => error.code === "PROJECT_REVISION_CONFLICT",
  );
  await assert.rejects(
    () => project.registerAsset(directory, { baseRevision: 2, path: "assets/reference.png" }),
    (error: any) => error.code === "PROJECT_ASSET_PATH_EXISTS",
  );
  await assert.rejects(
    () => project.registerAsset(directory, { baseRevision: 2, path: "../outside.png" }),
    (error: any) => error.code === "ZodError" || error.name === "ZodError",
  );
  await assert.rejects(
    () => project.registerAsset(directory, { baseRevision: 2, path: "assets/missing.png" }),
    (error: any) => error.code === "PROJECT_ASSET_NOT_FOUND",
  );

  await writeFile(join(directory, "assets", "derived.png"), Buffer.from("synthetic derived asset"));
  const withDerived = await project.registerAsset(directory, {
    baseRevision: 2,
    path: "assets/derived.png",
    origin: "derived",
    derivedFrom: [originalAsset.id],
  });
  assert.equal(withDerived.revision, 3);
  const derivedAsset = withDerived.assets.find((item: any) => item.origin === "derived")!;
  assert.deepEqual(derivedAsset.derivedFrom, [originalAsset.id]);
  assert.deepEqual((await project.getProjectState(directory)).project, withDerived);

  const content = contentOf(withDerived);
  const characterId = crypto.randomUUID();
  const sceneId = crypto.randomUUID();
  const shotId = crypto.randomUUID();
  content.story = { title: "合成故事", synopsis: "仅用于隔离测试", script: "第一场\n镜头 1" };
  content.characters.push({ id: characterId, name: "角色甲", description: "合成角色", referenceAssetIds: [originalAsset.id] });
  content.scenes.push({ id: sceneId, name: "场景甲", description: "合成场景", referenceAssetIds: [originalAsset.id] });
  content.shots.push({
    id: shotId,
    order: 1,
    sceneId,
    characterIds: [characterId],
    description: "合成镜头",
    outputAssetIds: [derivedAsset.id],
  });
  const saved = await project.saveProject(directory, 3, content);
  assert.equal(saved.revision, 4);
  assert.equal(saved.id, initial.id);
  assert.equal(saved.createdAt, initial.createdAt);
  assert.ok(saved.updatedAt >= withDerived.updatedAt);
  assert.equal(saved.shots[0]!.sceneId, sceneId);
  assert.deepEqual(JSON.parse(await readFile(join(directory, "project.json"), "utf8")), saved);

  await assert.rejects(
    () => project.saveProject(directory, 3, content),
    (error: any) => error.code === "PROJECT_REVISION_CONFLICT",
  );
  assert.equal(JSON.parse(await readFile(join(directory, "project.json"), "utf8")).revision, 4);

  const changedPath = contentOf(saved);
  changedPath.assets[0]!.path = "assets/replaced.png";
  await assert.rejects(
    () => project.saveProject(directory, 4, changedPath),
    (error: any) => error.code === "PROJECT_ASSET_IMMUTABLE",
  );
  const removed = contentOf(saved);
  removed.assets = removed.assets.filter((asset: any) => asset.id !== derivedAsset.id);
  removed.shots[0].outputAssetIds = [];
  await assert.rejects(
    () => project.saveProject(directory, 4, removed),
    (error: any) => error.code === "PROJECT_ASSET_IMMUTABLE",
  );
  assert.equal(JSON.parse(await readFile(join(directory, "project.json"), "utf8")).revision, 4);

  const raceContent = contentOf(saved);
  raceContent.story.synopsis = "并发保存";
  const results = await Promise.allSettled([
    project.saveProject(directory, 4, raceContent),
    project.saveProject(directory, 4, structuredClone(raceContent)),
  ]);
  assert.equal(results.filter(result => result.status === "fulfilled").length, 1);
  const failed = results.find(result => result.status === "rejected") as PromiseRejectedResult;
  assert.equal((failed.reason as any).code, "PROJECT_REVISION_CONFLICT");
  assert.equal(JSON.parse(await readFile(join(directory, "project.json"), "utf8")).revision, 5);

  await assert.rejects(
    () => project.assertWorkspacePathMutable(directory, join(directory, "project.json")),
    (error: any) => error.code === "PROJECT_FILE_PROTECTED",
  );
  await assert.rejects(
    () => project.assertWorkspacePathMutable(directory, join(directory, "assets", "reference.png")),
    (error: any) => error.code === "PROJECT_ORIGINAL_ASSET_PROTECTED",
  );
  await project.assertWorkspacePathMutable(directory, join(directory, "notes.txt"));
  await assert.rejects(
    () => workspaceFiles.writeWorkspaceFile(join(directory, "assets", "reference.png"), Buffer.from("overwrite")),
    (error: any) => error.code === "PROJECT_ORIGINAL_ASSET_PROTECTED",
  );
  await assert.rejects(
    () => workspaceFiles.writeWorkspaceFile(join(directory, "project.json"), "{}"),
    (error: any) => error.code === "PROJECT_FILE_PROTECTED",
  );
  await assert.rejects(
    () => workspaceFiles.renameWorkspaceFile(join(directory, "assets", "reference.png"), join(directory, "assets", "moved.png")),
    (error: any) => error.code === "PROJECT_ORIGINAL_ASSET_PROTECTED",
  );
  await assert.rejects(
    () => workspaceFiles.removeWorkspaceFile(directory, join(directory, "assets", "reference.png")),
    (error: any) => error.code === "PROJECT_ORIGINAL_ASSET_PROTECTED",
  );
  assert.deepEqual(await readFile(join(directory, "assets", "reference.png")), originalBytes);
  await workspaceFiles.writeWorkspaceFile(join(directory, "notes.txt"), "allowed content", true);
  assert.equal(await readFile(join(directory, "notes.txt"), "utf8"), "allowed content");

  const cloneTarget = await projectDirectory("clone-write");
  await mkdir(join(cloneTarget, "assets"));
  await workspaceFiles.writeWorkspaceFile(join(cloneTarget, "assets", "reference.png"), originalBytes, true);
  await workspaceFiles.writeWorkspaceFile(join(cloneTarget, "assets", "derived.png"), await readFile(join(directory, "assets", "derived.png")), true);
  await workspaceFiles.writeWorkspaceFile(join(cloneTarget, "project.json"), await readFile(join(directory, "project.json"), "utf8"), true);
  assert.deepEqual((await project.getProjectState(cloneTarget)).project, JSON.parse(await readFile(join(directory, "project.json"), "utf8")));
});

test("写入失败时保留原有 project.json", async () => {
  const directory = await projectDirectory("atomic");
  const initialized = await project.initializeProject(directory);
  const file = join(directory, "project.json");
  const before = await readFile(file, "utf8");
  await chmod(file, 0o444);
  try {
    const content = contentOf(initialized);
    content.story = { title: "不应写入", synopsis: "", script: "" };
    let rejected = false;
    try {
      await project.saveProject(directory, 1, content);
    } catch {
      rejected = true;
    }
    if (process.platform === "win32") assert.equal(rejected, true, "只读目标文件应使原子替换失败");
    if (!rejected) {
      // 某些文件系统允许替换只读文件时，确认写入仍为完整新版本且无半成品。
      const after = JSON.parse(await readFile(file, "utf8"));
      assert.equal(after.revision, 2);
      assert.equal(after.story.title, "不应写入");
    } else {
      assert.equal(await readFile(file, "utf8"), before);
    }
    const leftovers = (await readdir(directory)).filter(name => name.startsWith(".write-"));
    assert.deepEqual(leftovers, []);
  } finally {
    await chmod(file, 0o666).catch(() => {});
  }
}, 20000);

test("ZIP 工程文件校验素材存在性、哈希和旧项目兼容", async () => {
  const directory = await projectDirectory("archive");
  await project.initializeProject(directory);
  await mkdir(join(directory, "assets"));
  const bytes = Buffer.from("archive asset");
  await writeFile(join(directory, "assets", "a.png"), bytes);
  const registered = await project.registerAsset(directory, { baseRevision: 1, path: "assets/a.png" });
  const files = new Map<string, Uint8Array>();
  files.set("project.json", new TextEncoder().encode(await readFile(join(directory, "project.json"), "utf8")));
  files.set("assets/a.png", new Uint8Array(bytes));
  const parsed = project.validateProjectArchive(files);
  assert.equal(parsed.id, registered.id);

  const missing = new Map(files);
  missing.delete("assets/a.png");
  assert.throws(() => project.validateProjectArchive(missing), (error: any) => error.code === "PROJECT_ASSET_MISSING");
  const corrupted = new Map(files);
  corrupted.set("assets/a.png", new TextEncoder().encode("changed"));
  assert.throws(() => project.validateProjectArchive(corrupted), (error: any) => error.code === "PROJECT_ASSET_HASH_MISMATCH");
  const wrongName = new Map([["Project.json", files.get("project.json")!]]);
  assert.throws(() => project.validateProjectArchive(wrongName), (error: any) => error.code === "PROJECT_INVALID");
  const legacy = new Map<string, Uint8Array>([["画布1.json", new Uint8Array()]]);
  assert.equal(project.validateProjectArchive(legacy), null);
});

test("真实 HTTP 路由完成初始化、保存、原始素材保护和 ZIP 导出回读", async () => {
  const { createApp } = await import("../toonflow/apps/server/src/app.ts");
  const { unzipSync } = await import("../toonflow/apps/server/node_modules/fflate/esm/index.mjs");
  const webRoot = join(root, "web");
  await mkdir(webRoot, { recursive: true });
  // U4：Local Server 授权边界默认启用；本回归显式注入已授权的桩授权来源，继续验证既有业务行为。
  const app = await createApp({ webRoot, dataDirectory, productIdentity: (await import("../toonflow/packages/assets/productProfile.ts")).createProductIdentity("v1", "1.0.0"), licenseAuthority: authorizedLicenseAuthority() });
  const server = app.listen(0, "127.0.0.1") as any;
  await new Promise<void>((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  const originalConsoleError = console.error;
  console.error = () => {};
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const directory = await projectDirectory("http");
    await writeFile(join(directory, "画布1.json"), '{"toonflowCanvas":true,"nodes":[],"edges":[],"viewport":{"x":0,"y":0,"zoom":1}}\n');
    const workspaceHeaders = { "x-toonflow-workspace": "1" };
    const json = async (path: string, init?: RequestInit) => {
      const response = await fetch(`${base}${path}`, init);
      return { status: response.status, body: await response.json() as any };
    };
    const encodeDirectory = encodeURIComponent(directory);

    const missing = await json(`/api/project/get?directory=${encodeDirectory}`, { headers: workspaceHeaders });
    assert.equal(missing.status, 200);
    assert.equal(missing.body.data.initialized, false);
    assert.equal(missing.body.data.project, null);
    assert.equal((await readdir(directory)).includes("project.json"), false);

    const initialized = await json("/api/project/initialize", {
      method: "POST",
      headers: { ...workspaceHeaders, "content-type": "application/json" },
      body: JSON.stringify({ directory }),
    });
    assert.equal(initialized.status, 200);
    assert.equal(initialized.body.data.initialized, true);
    assert.equal(initialized.body.data.project.revision, 1);

    const updatedCanvas = '{"toonflowCanvas":true,"nodes":[],"edges":[],"viewport":{"x":8,"y":12,"zoom":1}}\n';
    const writeCanvas = await fetch(`${base}/api/workspaces/files/write?directory=${encodeDirectory}&path=%E7%94%BB%E5%B8%831.json`, {
      method: "PUT",
      headers: { ...workspaceHeaders, "content-type": "application/octet-stream" },
      body: new TextEncoder().encode(updatedCanvas),
    });
    assert.equal(writeCanvas.status, 200);
    assert.equal(await readFile(join(directory, "画布1.json"), "utf8"), updatedCanvas);

    await mkdir(join(directory, "assets"));
    const assetBytes = Buffer.from("http synthetic asset");
    await writeFile(join(directory, "assets", "http.png"), assetBytes);
    const registered = await json("/api/project/registerAsset", {
      method: "POST",
      headers: { ...workspaceHeaders, "content-type": "application/json" },
      body: JSON.stringify({ directory, baseRevision: 1, path: "assets/http.png" }),
    });
    assert.equal(registered.status, 200);
    assert.equal(registered.body.data.project.revision, 2);
    assert.equal(registered.body.data.project.assets[0].sha256, sha256(assetBytes));

    const overwriteAsset = await fetch(`${base}/api/workspaces/files/write?directory=${encodeDirectory}&path=assets%2Fhttp.png`, {
      method: "PUT",
      headers: { ...workspaceHeaders, "content-type": "application/octet-stream" },
      body: new TextEncoder().encode("overwrite"),
    });
    assert.equal(overwriteAsset.status, 409);
    const overwriteAssetBody = await overwriteAsset.json() as any;
    assert.equal(overwriteAssetBody.data.code, "PROJECT_ORIGINAL_ASSET_PROTECTED");
    assert.deepEqual(await readFile(join(directory, "assets", "http.png")), assetBytes);

    const overwriteProject = await fetch(`${base}/api/workspaces/files/write?directory=${encodeDirectory}&path=project.json`, {
      method: "PUT",
      headers: { ...workspaceHeaders, "content-type": "application/octet-stream" },
      body: new TextEncoder().encode("{}"),
    });
    assert.equal(overwriteProject.status, 409);
    assert.equal((await overwriteProject.json() as any).data.code, "PROJECT_FILE_PROTECTED");
    assert.equal(JSON.parse(await readFile(join(directory, "project.json"), "utf8")).revision, 2);

    const staleContent = contentOf(registered.body.data.project);
    staleContent.story = { title: "旧 revision", synopsis: "", script: "" };
    const stale = await json("/api/project/save", {
      method: "PUT",
      headers: { ...workspaceHeaders, "content-type": "application/json" },
      body: JSON.stringify({ directory, baseRevision: 1, project: staleContent }),
    });
    assert.equal(stale.status, 409);
    assert.equal(stale.body.data.code, "PROJECT_REVISION_CONFLICT");

    const savedContent = contentOf(registered.body.data.project);
    savedContent.story = { title: "HTTP 合成工程", synopsis: "隔离验收", script: "" };
    const saved = await json("/api/project/save", {
      method: "PUT",
      headers: { ...workspaceHeaders, "content-type": "application/json" },
      body: JSON.stringify({ directory, baseRevision: 2, project: savedContent }),
    });
    assert.equal(saved.status, 200);
    assert.equal(saved.body.data.project.revision, 3);
    assert.equal(saved.body.data.project.story.title, "HTTP 合成工程");
    const reread = await json(`/api/project/get?directory=${encodeDirectory}`, { headers: workspaceHeaders });
    assert.deepEqual(reread.body.data.project, saved.body.data.project);

    const exported = await fetch(`${base}/api/workspaces/files/export?directory=${encodeDirectory}`, { headers: workspaceHeaders });
    assert.equal(exported.status, 200);
    const archive = unzipSync(new Uint8Array(await exported.arrayBuffer())) as Record<string, Uint8Array>;
    assert.ok(archive["project.json"]);
    assert.ok(archive["画布1.json"]);
    assert.ok(archive["assets/http.png"]);
    const exportedProject = JSON.parse(new TextDecoder().decode(archive["project.json"]));
    assert.deepEqual(exportedProject, saved.body.data.project);
    assert.deepEqual(Buffer.from(archive["assets/http.png"]), assetBytes);
    const validated = project.validateProjectArchive(archive);
    assert.equal(validated.id, saved.body.data.project.id);
    assert.equal(validated.revision, 3);

    const importedDirectory = await projectDirectory("imported");
    for (const [path, bytes] of Object.entries(archive)) {
      const target = join(importedDirectory, ...path.split("/"));
      if (path.endsWith("/")) {
        await mkdir(target, { recursive: true });
        continue;
      }
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, bytes);
    }
    const imported = await project.getProjectState(importedDirectory);
    assert.equal(imported.initialized, true);
    assert.deepEqual(imported.project, saved.body.data.project);
    assert.deepEqual(await readFile(join(importedDirectory, "assets", "http.png")), assetBytes);
  } finally {
    console.error = originalConsoleError;
    server.closeAllConnections?.();
    await new Promise<void>(resolveClose => server.close(() => resolveClose()));
  }
}, 60000);

test("本机桌面网关只放行新增工程接口的对应方法", () => {
  const routes: [string, string][] = [
    ["GET", "/api/project/get"],
    ["POST", "/api/project/initialize"],
    ["POST", "/api/project/registerAsset"],
    ["PUT", "/api/project/save"],
  ];
  for (const [method, path] of routes) assert.equal(localAlphaRouteDisposition(method, path), "pass", `${method} ${path}`);
  assert.equal(localAlphaRouteDisposition("POST", "/api/project/get"), "forbidden");
  assert.equal(localAlphaRouteDisposition("GET", "/api/project/save"), "forbidden");
  assert.equal(localAlphaRouteDisposition("DELETE", "/api/project/registerAsset"), "forbidden");
  assert.equal(localAlphaRouteDisposition("GET", "/api/project/unknown"), "forbidden");
});
