import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

/**
 * EVIDEO-V2-RR30-32-33：发布前产品收口定向验证（RR-30 清理 + RR-32 工程一致性）。
 * 只读取源码、运行隔离目录测试；不启动正式安装包、不调用真实模型。
 */

const projectRoot = resolve(import.meta.dir, "..");
const toonflowRoot = join(projectRoot, "toonflow");
const read = (path: string) => readFile(resolve(projectRoot, path), "utf8");
const temporaryRoot = await mkdtemp(join(tmpdir(), "evideo-rr30-product-closure-"));

afterAll(async () => {
  if (!resolve(temporaryRoot).startsWith(`${resolve(tmpdir())}\\`)) throw new Error("测试清理路径越界");
  await rm(temporaryRoot, { recursive: true, force: true });
});

test("正式桌面路径默认不启动、不种入本机合成回环；测试开关只接受显式测试环境值", async () => {
  const config = await read("toonflow/electrobun.config.ts");
  const bridge = await read("toonflow/apps/desktop/src/modelCatalogBridge.ts");
  assert.match(config, /__EVIDEO_ENABLE_SYNTHETIC_TEST_MODELS__/);
  assert.match(config, /EVIDEO_ENABLE_SYNTHETIC_TEST_MODELS === "1"/);
  assert.match(bridge, /typeof __EVIDEO_ENABLE_SYNTHETIC_TEST_MODELS__ !== "undefined"/);
  assert.match(bridge, /syntheticTestModelsEnabled \? startSyntheticLoopbackServer\(\) : undefined/);
  assert.match(bridge, /if \(syntheticLoopback\) \{[\s\S]{0,320}seedSyntheticLoopbackCatalog\(store, syntheticLoopback\.origin\)/);
  assert.match(bridge, /syntheticLoopback\?\.stop\(\)/);
});

test("合成模型与回环发现仅存在于测试夹具路径，产品运行路径没有调用方", async () => {
  const simulatedModelCallers: string[] = [];
  const loopbackInspectCallers: string[] = [];
  for (const pattern of ["apps/*/src/**/*.{ts,vue}", "packages/*/*.{ts,vue}", "packages/*/src/**/*.{ts,vue}"]) {
    const glob = new Bun.Glob(pattern);
    for await (const file of glob.scan({ cwd: toonflowRoot })) {
      const source = await readFile(join(toonflowRoot, file), "utf8");
      if (source.includes("simulatedModels")) simulatedModelCallers.push(file.replaceAll("\\", "/"));
      if (source.includes("inspectLoopbackModels")) loopbackInspectCallers.push(file.replaceAll("\\", "/"));
    }
  }
  assert.deepEqual(simulatedModelCallers.sort(), [
    "apps/desktop/src/modelCatalogLoopback.ts",
    "packages/modelCatalog/catalog.ts",
  ]);
  assert.deepEqual(loopbackInspectCallers.sort(), ["apps/desktop/src/modelCatalogLoopback.ts"]);
  const loopback = await read("toonflow/apps/desktop/src/modelCatalogLoopback.ts");
  assert.match(loopback, /inspectLoopbackModels/);
  assert.doesNotMatch(loopback, /from\s+["'][^"']*verification/);
});

test("verification 显式种子化仍可运行，保留内部自动化测试所需的合成能力", async () => {
  const { openModelCatalog } = await import("../toonflow/apps/desktop/src/modelCatalogStore.ts");
  const { seedSyntheticLoopbackCatalog, startSyntheticLoopbackServer } = await import("../toonflow/apps/desktop/src/syntheticLoopback.ts");
  const {
    syntheticLoopbackChatModelId,
    syntheticLoopbackConnectionId,
    syntheticLoopbackImageModelId,
    syntheticLoopbackVideoModelId,
  } = await import("../toonflow/packages/modelCatalog/controlledExecution.ts");
  const directory = join(temporaryRoot, "seeded-catalog");
  const store = openModelCatalog(directory, {
    protect: secret => `cipher:${secret}`,
    canOpen: () => true,
    unprotect: () => "synthetic-local-key",
  }, { buildScope: "test", now: 1_800_000_000_000 });
  const loopback = startSyntheticLoopbackServer();
  try {
    seedSyntheticLoopbackCatalog(store, loopback.origin);
    const snapshot = store.read();
    assert.equal(snapshot.credentialStatus[syntheticLoopbackConnectionId], "stored");
    assert.equal(snapshot.catalog.connections.some(item => item.id === syntheticLoopbackConnectionId), true);
    assert.deepEqual(snapshot.catalog.defaults.image, {
      connectionId: syntheticLoopbackConnectionId,
      modelId: syntheticLoopbackImageModelId,
    });
    assert.deepEqual(snapshot.catalog.defaults.video, {
      connectionId: syntheticLoopbackConnectionId,
      modelId: syntheticLoopbackVideoModelId,
    });
    assert.equal(snapshot.catalog.defaults.chat, undefined);
    assert.equal(snapshot.catalog.models.some(item => item.id === syntheticLoopbackChatModelId), true);
  } finally {
    loopback.stop();
    store.close();
  }
});

test("模型配置页没有假预览发现、demo 模型或测试域名占位，连接测试与模型发现保持真实入口", async () => {
  const preview = await read("toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPreview.ts");
  const drawer = await read("toonflow/apps/web/src/components/settings/panels/modelCatalog/providerDrawer.vue");
  const panel = await read("toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue");
  const registry = await read("toonflow/packages/modelCatalog/protocolRegistryA1.ts");
  assert.doesNotMatch(preview, /demo-/);
  assert.doesNotMatch(preview, /source:\s*["']synthetic["']/);
  assert.match(preview, /连接测试与模型发现只能在 Windows 桌面版中执行。/);
  assert.doesNotMatch(drawer, /example\.test/);
  assert.match(drawer, /测试连接/);
  assert.match(drawer, /发现模型/);
  assert.match(panel, /当前支持：对话、识图/);
  assert.doesNotMatch(registry, /testStrategy:\s*"syntheticLoopback"/);
  assert.equal((registry.match(/testStrategy:\s*"credentialCheck",/g) ?? []).length, 5);
});

test("能力入口与真实能力矩阵一致：Transcription 不在可选入口，非 Kling/HappyWan 图片视频不可选", async () => {
  const {
    getProtocolDescriptor,
    resolveAdapter,
  } = await import("../toonflow/packages/modelCatalog/protocolRegistryA1.ts");
  const { controlledBetaRealCapabilities } = await import("../toonflow/packages/modelCatalog/controlledExecution.ts");
  const { happywanCatalogModels } = await import("../toonflow/packages/modelCatalog/happywanCatalog.ts");
  assert.deepEqual(controlledBetaRealCapabilities, ["chat", "vision", "image", "video"]);
  assert.deepEqual(getProtocolDescriptor("openai-completions").selectableCapabilities, ["chat", "vision"]);
  assert.deepEqual(getProtocolDescriptor("openai-responses").selectableCapabilities, ["chat", "vision"]);
  assert.deepEqual(getProtocolDescriptor("anthropic-messages").selectableCapabilities, ["chat", "vision"]);
  assert.deepEqual(getProtocolDescriptor("kling-video").selectableCapabilities, ["image", "video"]);
  assert.deepEqual(getProtocolDescriptor("happywan-video").selectableCapabilities, ["video"]);
  assert.equal(happywanCatalogModels.length, 2);
  assert.ok(happywanCatalogModels.every(model => model.capabilityId === "video"));
  assert.equal(resolveAdapter({
    protocolId: "openai-completions",
    capabilityId: "image",
    profile: { id: "loopbackImage", version: 1 },
    buildScope: "production",
  }).status, "unavailable");
  assert.equal(resolveAdapter({
    protocolId: "happywan-video",
    capabilityId: "video",
    profile: { id: "happywan", version: 1 },
    buildScope: "production",
  }).status, "resolved");
});

test("用户可见品牌清理与版权保护同时成立", async () => {
  const about = await read("toonflow/apps/web/src/components/settings/panels/about/index.vue");
  const license = await read("toonflow/LICENSE");
  const installer = await read("toonflow/apps/desktop/installer/webview2.nsh");
  const helper = await read("toonflow/apps/desktop/installer/checkWebView2.cs");
  const panel = await read("toonflow/apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue");
  assert.match(about, /基于 Toonflow-app v2\.0\.11；原著作权属于 HBAI-Ltd/);
  assert.match(about, /Toonflow MIT 许可证/);
  assert.match(about, /启动动画组件声明/);
  assert.match(license, /MIT License/);
  assert.match(license, /Copyright \(c\) 2026 HBAI-Ltd/);
  assert.doesNotMatch(installer, /toonflowWebView2/i);
  assert.doesNotMatch(helper, /toonflowWebView2/i);
  assert.doesNotMatch(panel, /HBAI-Ltd/);
  assert.doesNotMatch(panel, /["'>]Toonflow/);
});
