import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { Database } from "bun:sqlite";
import { existsSync, mkdirSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

/**
 * EVIDEO-V2-RR33：凭据安全集中回归。
 * 使用隔离目录、真实 Windows DPAPI、生产 ACL 路径、回环 HTTP 与合成凭据；
 * 不读取、不导出、不打印任何真实 API Key，不调用真实模型。
 */

const projectRoot = resolve(import.meta.dir, "..");
const toonflowRoot = join(projectRoot, "toonflow");
const temporaryRoot = await mkdtemp(join(tmpdir(), "evideo-rr33-credential-"));
const serverDataDirectory = join(temporaryRoot, "server-data");
await mkdir(serverDataDirectory, { recursive: true });
process.env.TOONFLOW_DATA_DIR = serverDataDirectory;

const { openModelCatalog } = await import("../toonflow/apps/desktop/src/modelCatalogStore.ts");
const { openModelCredentialProtection } = await import("../toonflow/apps/desktop/src/modelCredential.ts");

const chatKey = "sk-rr33-synthetic-chat-7f3c";
const chatKeyReplacement = "sk-rr33-synthetic-chat-replacement-91ad";
const happyKey = "sk-rr33-synthetic-happywan-42e8";

afterAll(async () => {
  if (!resolve(temporaryRoot).startsWith(`${resolve(tmpdir())}\\`)) throw new Error("测试清理路径越界");
  await rm(temporaryRoot, { recursive: true, force: true });
});

function aclHelperPath() {
  const configured = process.env.EV_MODEL_CATALOG_ACL_HELPER?.trim();
  const candidates = [
    configured,
    join(toonflowRoot, "build/desktop/products/v2/protocol/modelCatalogAcl.exe"),
    join(toonflowRoot, "build/desktop/protocol/modelCatalogAcl.exe"),
  ].filter((value): value is string => !!value);
  const found = candidates.find(existsSync);
  if (!found) throw new Error("缺少已构建的 modelCatalogAcl.exe，请先运行桌面构建或设置 EV_MODEL_CATALOG_ACL_HELPER");
  return found;
}

function openProductionStore(label: string) {
  const localAppData = join(temporaryRoot, `localappdata-${label}`);
  const dataRoot = join(localAppData, "eVideoV2", "data");
  const catalogDirectory = join(dataRoot, "localModelCatalog");
  mkdirSync(localAppData, { recursive: true });
  const store = openModelCatalog(catalogDirectory, () => openModelCredentialProtection(), {
    buildScope: "production",
    security: {
      helperPath: aclHelperPath(),
      scope: "default",
      userDataRoot: dataRoot,
      localAppDataRoot: localAppData,
      userDataDirectoryName: "eVideoV2",
    },
  });
  return { store, localAppData, dataRoot, catalogDirectory };
}

function connectionInput(name: string, protocolId: "openai-completions" | "happywan-video", endpoint: string) {
  return {
    name,
    protocolId,
    endpoint,
    enabled: true,
    config: { timeout: 5, retries: 0, headers: [] },
  };
}

function chatModel(id = "rr33-chat") {
  return {
    id,
    remoteModelId: "rr33-remote-chat",
    displayName: "RR33 合成对话",
    enabled: true,
    capabilities: [{ id: "chat" as const }],
  };
}

function happywanModel() {
  return {
    id: "rr33-happywan",
    remoteModelId: "happywan",
    displayName: "RR33 合成 HappyWan",
    enabled: true,
    capabilities: [{ id: "video" as const, profile: { id: "happywan" as const, version: 1 } }],
  };
}

function assertNoSecret(value: unknown, secrets: string[]) {
  const text = JSON.stringify(value);
  for (const secret of secrets) assert.equal(text.includes(secret), false, "快照或结果不应包含 API Key 明文");
}

async function readDatabaseArtifacts(databasePath: string) {
  const paths = [databasePath, `${databasePath}-wal`, `${databasePath}-shm`].filter(existsSync);
  return Promise.all(paths.map(async path => ({ path, bytes: await readFile(path) })));
}

function readStoredKeys(databasePath: string) {
  const db = new Database(databasePath, { readonly: true });
  try {
    const row = db.query<{ keys: string }, []>("SELECT keys FROM catalog WHERE id = 1").get();
    return row ? JSON.parse(row.keys) as Record<string, string> : {};
  } finally {
    db.close();
  }
}

test("API Key 新增、保留、替换、清除、重启一致，且不同 Provider 不会错误关联", async () => {
  const workspace = join(temporaryRoot, "project-data-unchanged");
  await mkdir(workspace, { recursive: true });
  const projectFile = join(workspace, "project.json");
  const projectText = '{"format":"eVideoProject","schemaVersion":1,"revision":1}\n';
  await writeFile(projectFile, projectText, "utf8");
  const projectHashBefore = createHash("sha256").update(projectText).digest("hex");

  const { store, catalogDirectory } = openProductionStore("lifecycle");
  const chatId = "eVideoRR33Chat";
  const happyId = "eVideoRR33Happy";
  try {
    let snapshot = store.read();
    snapshot = store.save({
      kind: "connection",
      revision: snapshot.revision,
      connectionId: chatId,
      connection: connectionInput("RR33 Chat", "openai-completions", "http://127.0.0.1:18461/v1"),
      models: [chatModel()],
      credentialAction: "replace",
      secret: chatKey,
    });
    snapshot = store.save({
      kind: "connection",
      revision: snapshot.revision,
      connectionId: happyId,
      connection: connectionInput("RR33 HappyWan", "happywan-video", "http://127.0.0.1:18462"),
      models: [happywanModel()],
      credentialAction: "replace",
      secret: happyKey,
    });
    snapshot = store.save({
      kind: "default",
      revision: snapshot.revision,
      capabilityId: "chat",
      model: { connectionId: chatId, modelId: "rr33-chat" },
    });

    assert.equal(snapshot.credentialStatus[chatId], "stored");
    assert.equal(snapshot.credentialStatus[happyId], "stored");
    assert.equal(store.readSecret(chatId), chatKey);
    assert.equal(store.readSecret(happyId), happyKey);
    assertNoSecret(snapshot, [chatKey, happyKey]);
    assert.equal(JSON.stringify(snapshot).includes("apiKey"), false);
    assert.equal(JSON.stringify(snapshot).includes("authorization"), false);

    // 保留现有 API Key：改名/改超时不应丢失凭据，也不应影响另一 Provider。
    snapshot = store.save({
      kind: "connection",
      revision: snapshot.revision,
      connectionId: chatId,
      connection: { ...connectionInput("RR33 Chat renamed", "openai-completions", "http://127.0.0.1:18461/v1"), config: { timeout: 9, retries: 0, headers: [] } },
      models: [chatModel()],
      credentialAction: "preserve",
    });
    assert.equal(store.readSecret(chatId), chatKey);
    assert.equal(store.readSecret(happyId), happyKey);
    assert.equal(snapshot.credentialStatus[chatId], "stored");

    // 替换：新值生效，旧值不再可读，HappyWan 凭据保持不变。
    snapshot = store.save({
      kind: "connection",
      revision: snapshot.revision,
      connectionId: chatId,
      connection: connectionInput("RR33 Chat renamed", "openai-completions", "http://127.0.0.1:18461/v1"),
      models: [chatModel()],
      credentialAction: "replace",
      secret: chatKeyReplacement,
    });
    assert.equal(store.readSecret(chatId), chatKeyReplacement);
    assert.equal(store.readSecret(happyId), happyKey);
    assertNoSecret(snapshot, [chatKey, chatKeyReplacement, happyKey]);

    // 清除：只清除目标连接，连接与模型配置、默认项和其他 Provider 凭据保留。
    snapshot = store.save({
      kind: "connection",
      revision: snapshot.revision,
      connectionId: chatId,
      connection: connectionInput("RR33 Chat renamed", "openai-completions", "http://127.0.0.1:18461/v1"),
      models: [chatModel()],
      credentialAction: "clear",
    });
    assert.equal(store.readSecret(chatId), undefined);
    assert.equal(store.readSecret(happyId), happyKey);
    assert.equal(snapshot.credentialStatus[chatId], undefined);
    assert.equal(snapshot.credentialStatus[happyId], "stored");
    assert.equal(snapshot.catalog.connections.some(item => item.id === chatId), true);
    assert.equal(snapshot.catalog.models.some(item => item.connectionId === chatId && item.id === "rr33-chat"), true);
    assert.deepEqual(snapshot.catalog.defaults.chat, { connectionId: chatId, modelId: "rr33-chat" });

    store.close();
    const artifacts = await readDatabaseArtifacts(join(catalogDirectory, "modelCatalog.sqlite"));
    for (const { bytes } of artifacts) {
      for (const secret of [chatKey, chatKeyReplacement, happyKey]) {
        assert.equal(bytes.includes(Buffer.from(secret)), false, "SQLite 文件不应出现 API Key 明文");
      }
    }
    const keys = readStoredKeys(join(catalogDirectory, "modelCatalog.sqlite"));
    assert.equal(Object.hasOwn(keys, chatId), false);
    assert.equal(typeof keys[happyId], "string");
    assert.ok(keys[happyId]!.length > 100, "DPAPI 密文应为非明文 blob");
    assert.notEqual(keys[happyId], happyKey);
    assert.notEqual(Buffer.from(keys[happyId]!, "base64").toString("utf8"), happyKey);

    // 应用重启：重新打开同一目录，凭据状态与实际存储一致。
    const reopened = openProductionStore("lifecycle");
    try {
      const afterRestart = reopened.store.read();
      assert.equal(reopened.store.readSecret(chatId), undefined);
      assert.equal(reopened.store.readSecret(happyId), happyKey);
      assert.equal(afterRestart.credentialStatus[chatId], undefined);
      assert.equal(afterRestart.credentialStatus[happyId], "stored");
      assert.deepEqual(afterRestart.catalog.defaults.chat, { connectionId: chatId, modelId: "rr33-chat" });
    } finally {
      reopened.store.close();
    }

    const projectHashAfter = createHash("sha256").update(await readFile(projectFile, "utf8")).digest("hex");
    assert.equal(projectHashAfter, projectHashBefore, "凭据操作不应影响用户项目数据");
  } finally {
    try { store.close(); } catch { /* 已关闭 */ }
  }
});

test("错误对象、连接测试结果、诊断日志与 HappyWan 错误均不回显 API Key 或 Bearer Token", async () => {
  const { store } = openProductionStore("redaction");
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      const leaked = `invalid key ${chatKey} and ${happyKey}; Authorization: Bearer ${chatKey}`;
      return Response.json({ error: { message: leaked } }, { status: 401, headers: { "x-rr33-probe": request.method } });
    },
  });
  const outputs: string[] = [];
  const original = { log: console.log, error: console.error, warn: console.warn, info: console.info };
  const capture = (...values: unknown[]) => { outputs.push(values.map(String).join(" ")); };
  console.log = capture; console.error = capture; console.warn = capture; console.info = capture;
  try {
    const { testLocalChatProvider } = await import("../toonflow/apps/server/src/utils/ai/modelCatalogInspect.ts");
    const { testLocalMediaProvider } = await import("../toonflow/apps/server/src/utils/media/localProviders.ts");
    const { redactHappywanSecret } = await import("../toonflow/apps/server/src/utils/media/happywanProvider.ts");

    const chatResult = await testLocalChatProvider({
      id: "eVideoRR33RedactChat",
      name: "RR33 Chat redaction",
      protocolId: "openai-completions",
      endpoint: `http://127.0.0.1:${server.port}/v1`,
      config: { timeout: 5, retries: 0, headers: [] },
    }, chatKey, AbortSignal.timeout(5000));
    assert.equal(chatResult.success, false);
    assertNoSecret(chatResult, [chatKey, chatKeyReplacement, happyKey]);
    assert.equal(JSON.stringify(chatResult).includes("Bearer "), false);

    const happyResult = await testLocalMediaProvider("happywanVideo", {
      id: "eVideoRR33RedactHappy",
      name: "RR33 HappyWan redaction",
      protocolId: "happywan-video",
      endpoint: `http://127.0.0.1:${server.port}`,
      config: { timeout: 5, retries: 0, headers: [] },
    } as any, happyKey, AbortSignal.timeout(5000));
    assert.equal(happyResult.success, false);
    assertNoSecret(happyResult, [chatKey, chatKeyReplacement, happyKey]);

    const redacted = redactHappywanSecret(`invalid ${happyKey}; Authorization: Bearer ${happyKey}`, happyKey);
    assert.equal(redacted.includes(happyKey), false);
    assert.match(redacted, /\[REDACTED\]/);
    assert.doesNotMatch(redacted, new RegExp(`Bearer\\s+${happyKey.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));

    const before = store.read();
    assert.throws(() => store.save({
      kind: "connection",
      revision: before.revision,
      connectionId: "eVideoRR33EmptySecret",
      connection: connectionInput("RR33 empty secret", "openai-completions", "http://127.0.0.1:18463/v1"),
      models: [chatModel("rr33-empty")],
      credentialAction: "replace",
      secret: "   ",
    }), (error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      return message.includes("请输入新的 API Key") && !message.includes(chatKey) && !message.includes(happyKey);
    });

    assert.equal(outputs.some(line => [chatKey, chatKeyReplacement, happyKey].some(secret => line.includes(secret))), false);
  } finally {
    console.log = original.log; console.error = original.error; console.warn = original.warn; console.info = original.info;
    server.stop(true);
    store.close();
  }
});

test("前端配置快照不含凭据，连接保存后清除测试缓存，桥接层不返回模拟成功", async () => {
  const panel = await readFile(resolve(projectRoot, "toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue"), "utf8");
  const bridge = await readFile(resolve(projectRoot, "toonflow/apps/desktop/src/modelCatalogBridge.ts"), "utf8");
  assert.match(panel, /connectionTests\.value = Object\.fromEntries\(/);
  assert.match(panel, /filter\(\(\[id\]\) => id !== request\.connectionId\)/);
  assert.match(panel, /credentialStatus\[connection\.id\] === "unavailable"/);
  assert.match(panel, /getProtocolDescriptor\(connection\.protocolId\)\.credentialRequired && !catalog\.value\.credentialStatus\[connection\.id\]/);
  assert.doesNotMatch(bridge, /source:\s*["']synthetic["']/);
  assert.match(bridge, /source:\s*["']real["']/);
});

test("项目 ZIP 导出不包含模型目录或 API Key，模型目录本身拒绝作为项目导出", async () => {
  const { createApp } = await import("../toonflow/apps/server/src/app.ts");
  const { createProductIdentity } = await import("../toonflow/packages/assets/productProfile.ts");
  const { authorizedLicenseAuthority } = await import("./serverLicenseTestKit.ts");
  const { unzipSync } = await import("../toonflow/apps/server/node_modules/fflate/esm/index.mjs");
  const project = await import("../toonflow/apps/server/src/utils/project/index.ts");
  const webRoot = join(temporaryRoot, "web-root");
  await mkdir(webRoot, { recursive: true });
  const workspace = join(serverDataDirectory, "workspaces", "rr33-export");
  await mkdir(workspace, { recursive: true });
  await writeFile(join(workspace, "画布1.json"), '{"toonflowCanvas":true,"nodes":[],"edges":[],"viewport":{"x":0,"y":0,"zoom":1}}\n', "utf8");
  await project.initializeProject(workspace);
  const privateCatalog = join(serverDataDirectory, "localModelCatalog");
  await mkdir(privateCatalog, { recursive: true });
  await writeFile(join(privateCatalog, "modelCatalog.sqlite"), `synthetic-export-canary ${chatKey}\n`, "utf8");

  const app = await createApp({
    webRoot,
    dataDirectory: serverDataDirectory,
    productIdentity: createProductIdentity("v1", "1.0.0"),
    licenseAuthority: authorizedLicenseAuthority(),
  });
  const server = app.listen(0, "127.0.0.1") as any;
  await new Promise<void>((resolveListen, rejectListen) => {
    server.once("listening", resolveListen);
    server.once("error", rejectListen);
  });
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const headers = { "x-toonflow-workspace": "1" };
    const exported = await fetch(`${base}/api/workspaces/files/export?directory=${encodeURIComponent(workspace)}`, { headers });
    assert.equal(exported.status, 200);
    const archiveBytes = new Uint8Array(await exported.arrayBuffer());
    assert.equal(Buffer.from(archiveBytes).includes(Buffer.from(chatKey)), false);
    const archive = unzipSync(archiveBytes) as Record<string, Uint8Array>;
    assert.ok(archive["project.json"]);
    assert.equal(Object.keys(archive).some(path => /localModelCatalog|modelCatalog\.sqlite/i.test(path)), false);
    for (const bytes of Object.values(archive)) {
      assert.equal(Buffer.from(bytes).includes(Buffer.from(chatKey)), false);
    }

    const rejected = await fetch(`${base}/api/workspaces/files/export?directory=${encodeURIComponent(privateCatalog)}`, { headers });
    assert.equal(rejected.status, 403);
    const rejectedText = await rejected.text();
    assert.match(rejectedText, /服务器部署只能使用服务器工作区|本机模型配置不能作为项目导出/);
    assert.equal(rejectedText.includes(chatKey), false);
  } finally {
    await new Promise<void>(resolveClose => server.close(() => resolveClose()));
  }
});
