import { afterAll, test } from "bun:test";
import { authorizedLicenseAuthority, cleanupServerLicenseEnforcement } from "./serverLicenseTestKit.ts";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const projectRoot = resolve(import.meta.dirname, "..");
const toonflowRoot = join(projectRoot, "toonflow");
const temporaryRoot = await mkdtemp(join(tmpdir(), "evideo-r3a-"));
afterAll(async () => {
  cleanupServerLicenseEnforcement();
  await rm(temporaryRoot, { recursive: true, force: true });
});

const profileModule = await import("../toonflow/packages/assets/productProfile.ts");
const identityCore = await import("../toonflow/packages/assets/releaseIdentityCore.ts");
const releaseIdentity = await import("../toonflow/apps/desktop/scripts/releaseIdentity.ts");
const desktopIdentity = await import("../toonflow/apps/desktop/src/productIdentity.ts");
const gatewayPolicy = await import("../toonflow/apps/desktop/src/localGatewayPolicy.ts");
const webIdentity = await import("../toonflow/apps/web/src/lib/productIdentity.ts");

const { productProfiles, createProductIdentity, productIdentityEquals, productIdentityFromReleaseIdentity } = profileModule;
const { buildReleaseIdentity, verifyReleaseIdentity } = identityCore;
const v1 = buildReleaseIdentity("v1", "1.0.0");
const v2 = buildReleaseIdentity("v2", "2.0.0");

test("V1 Profile 逐字段保持当前实际行为", () => {
  assert.deepEqual(productProfiles.v1, {
    schemaVersion: 1,
    profileId: "v1",
    productName: "eVideo",
    artifactSlug: "eVideo",
    installerPrefix: "eVideo-Setup",
    installIdentifier: "local.evideo.desktop",
    channel: "stable",
    installDataDirectoryName: "data",
    userDataDirectoryName: "eVideo",
    runtimeCacheNamespace: "local.evideo.desktop",
    shortcutBaseName: "eVideo",
    installManifestFileName: "eVideo.ini",
    versionMajor: 1,
    minimumVersion: "1.0.0",
    legacyCatalogMigration: true,
    supportsAutoUpdate: false,
  });
  assert.equal(Object.isFrozen(productProfiles.v1), true);
  assert.equal(Object.isFrozen(productProfiles.v2), true);
});

test("V2 Profile 使用负责人批准的固定值", () => {
  assert.equal(productProfiles.v2.productName, "eVideo V2");
  assert.equal(productProfiles.v2.installIdentifier, "local.evideo.desktop.v2");
  assert.equal(productProfiles.v2.channel, "stable");
  assert.equal(productProfiles.v2.versionMajor, 2);
  assert.equal(productProfiles.v2.minimumVersion, "2.0.0");
  assert.equal(productProfiles.v2.legacyCatalogMigration, false);
  assert.notEqual(productProfiles.v2.installIdentifier, productProfiles.v1.installIdentifier);
});

test("V1 无参数构建默认选择 V1 且版本保持既有行为", () => {
  const identity = releaseIdentity.resolveReleaseIdentity({ args: [], env: {} });
  assert.equal(identity.profileId, "v1");
  assert.equal(identity.productName, "eVideo");
  assert.equal(identity.installIdentifier, "local.evideo.desktop");
  assert.equal(identity.version, "1.0.0");
  assert.equal(identity.identityHash, v1.identityHash);
  const withPatchVersion = releaseIdentity.resolveReleaseIdentity({ args: [], env: { appVersion: "1.0.7" } });
  assert.equal(withPatchVersion.version, "1.0.7");
  assert.equal(withPatchVersion.profileId, "v1");
});

test("环境变量不能推断 Profile，V2 无显式 Profile 时拒绝", () => {
  const notInferred = releaseIdentity.resolveReleaseIdentity({
    args: [],
    env: { EVIDEO_PROFILE: "v2", TOONFLOW_PROFILE: "v2" },
  });
  assert.equal(notInferred.profileId, "v1");
  assert.throws(() => releaseIdentity.resolveReleaseIdentity({ args: [], env: { appVersion: "2.0.0" } }), /major/);
});

test("V2 只能显式 --profile v2 且只能生成 2.0.0", () => {
  const identity = releaseIdentity.resolveReleaseIdentity({ args: ["--profile", "v2"], env: {} });
  assert.deepEqual(identity, v2);
  assert.equal(identity.version, "2.0.0");
  assert.equal(identity.productName, "eVideo V2");
  assert.equal(identity.installIdentifier, "local.evideo.desktop.v2");
  assert.equal(identity.channel, "stable");
  assert.throws(() => releaseIdentity.resolveReleaseIdentity({ args: ["--profile", "v2"], env: { appVersion: "1.0.0" } }), /V2/);
  assert.throws(() => releaseIdentity.resolveReleaseIdentity({ args: ["--profile=v2", "--profile=v2"], env: {} }), /重复/);
  assert.throws(() => buildReleaseIdentity("v2", "1.0.0"), /major/);
  assert.throws(() => buildReleaseIdentity("v2", "2.0.1"), /V2/);
});

test("未知 Profile、非法版本、错误 identifier、错误 hash 全部拒绝", () => {
  assert.throws(() => releaseIdentity.resolveReleaseIdentity({ args: ["--profile", "v3"], env: {} }), /未知/);
  assert.throws(() => releaseIdentity.resolveReleaseIdentity({ args: ["--profile"], env: {} }), /缺少/);
  assert.throws(() => releaseIdentity.resolveReleaseIdentity({ args: ["--version", "1.0.0"], env: {} }), /无法识别/);
  assert.throws(() => releaseIdentity.resolveReleaseIdentity({ args: [], env: { appVersion: "1.0" } }), /版本号无效/);
  assert.throws(() => releaseIdentity.resolveReleaseIdentity({ args: [], env: { appVersion: "1.65535.0" } }), /版本号无效/);
  assert.throws(() => buildReleaseIdentity("v1", "0.9.0"), /major/);
  const wrongIdentifier = { ...v1, installIdentifier: "local.evideo.desktop.fake" };
  assert.throws(() => verifyReleaseIdentity(wrongIdentifier), /字段 installIdentifier/);
  const wrongHash = { ...v1, identityHash: "0".repeat(64) };
  assert.throws(() => verifyReleaseIdentity(wrongHash), /identityHash/);
  const extraKey = { ...v1, extra: true };
  assert.throws(() => verifyReleaseIdentity(extraKey), /字段集合/);
});

test("快照独占创建且只能被快照消费者读取，缺失或篡改拒绝", async () => {
  const root = join(temporaryRoot, "snapshots");
  const first = releaseIdentity.writeReleaseIdentitySnapshot(v2, root);
  const second = releaseIdentity.writeReleaseIdentitySnapshot(v2, root);
  assert.notEqual(first.directory, second.directory);
  assert.deepEqual(releaseIdentity.readReleaseIdentitySnapshot(first.file), v2);
  assert.deepEqual(releaseIdentity.readReleaseIdentitySnapshot(second.file), v2);
  const directories = await readdir(root);
  assert.equal(directories.length, 2);
  const raw = JSON.parse(await readFile(first.file, "utf8"));
  raw.identity.installIdentifier = "local.evideo.desktop.other";
  const tampered = join(temporaryRoot, "tampered.json");
  await writeFile(tampered, JSON.stringify(raw));
  assert.throws(() => releaseIdentity.readReleaseIdentitySnapshot(tampered), /字段 installIdentifier/);
  assert.throws(() => releaseIdentity.readReleaseIdentitySnapshot(join(temporaryRoot, "missing", "releaseIdentity.json")), /缺失/);
  assert.throws(() => releaseIdentity.releaseIdentityFromEnvironment({ EVIDEO_RELEASE_IDENTITY_SNAPSHOT: join(temporaryRoot, "nope.json") }), /缺失/);
  const fromEnv = releaseIdentity.releaseIdentityFromEnvironment({ EVIDEO_RELEASE_IDENTITY_SNAPSHOT: first.file });
  assert.deepEqual(fromEnv, v2);
  assert.throws(() => releaseIdentity.loadWindowsReleaseIdentityForBuild({
    EVIDEO_RELEASE_IDENTITY_SNAPSHOT: tampered,
    appVersion: "1.0.0",
  }), /字段/);
});

test("构建后身份不一致时直接中止（不允许静默回退 V1）", async () => {
  const fakeProject = join(temporaryRoot, "project-v1-output");
  await mkdir(join(fakeProject, "build/desktop/products/v2/app/stable-win-x64/eVideoV2/Resources"), { recursive: true });
  await writeFile(
    join(fakeProject, "build/desktop/products/v2/app/stable-win-x64/eVideoV2/Resources/metadata.json"),
    JSON.stringify({ identifier: "local.evideo.desktop", name: "eVideo", channel: "stable", hash: "abc" }),
  );
  assert.throws(() => releaseIdentity.verifyBuiltWindowsIdentity(v2, fakeProject, "build"), /不一致/);
  const devProject = join(temporaryRoot, "project-dev");
  await mkdir(join(devProject, "build/desktop/app/dev-win-x64/eVideo-dev/Resources"), { recursive: true });
  await writeFile(
    join(devProject, "build/desktop/app/dev-win-x64/eVideo-dev/Resources/version.json"),
    JSON.stringify({ name: "eVideo-dev", identifier: "local.evideo.desktop", channel: "dev", version: "1.0.0", hash: "dev" }),
  );
  releaseIdentity.verifyBuiltWindowsIdentity(v1, devProject, "dev");
  assert.throws(() => releaseIdentity.verifyBuiltWindowsIdentity(v2, devProject, "dev"), /未找到|不一致/);
  // U5-L2 实测（electrobun 2.0.5）：dev 构建 version.json.name 保留显示名空格（eVideo V2-dev），目录名仍为产物名 eVideoV2-dev。
  const v2DevProject = join(temporaryRoot, "project-v2-dev");
  const v2DevVersionPath = join(v2DevProject, "build/desktop/products/v2/app/dev-win-x64/eVideoV2-dev/Resources/version.json");
  await mkdir(join(v2DevProject, "build/desktop/products/v2/app/dev-win-x64/eVideoV2-dev/Resources"), { recursive: true });
  await writeFile(v2DevVersionPath, JSON.stringify({ name: "eVideo V2-dev", identifier: "local.evideo.desktop.v2", channel: "dev", version: "2.0.0", hash: "dev" }));
  releaseIdentity.verifyBuiltWindowsIdentity(v2, v2DevProject, "dev");
  await writeFile(v2DevVersionPath, JSON.stringify({ name: "eVideo V3-dev", identifier: "local.evideo.desktop.v2", channel: "dev", version: "2.0.0", hash: "dev" }));
  assert.throws(() => releaseIdentity.verifyBuiltWindowsIdentity(v2, v2DevProject, "dev"), /不一致/);
});

test("Desktop 身份校验：匹配通过，任一字段或快照不一致 fail-closed", async () => {
  const resources = join(temporaryRoot, "resources-v1");
  await mkdir(resources, { recursive: true });
  const writeVersion = (value: unknown) => writeFile(join(resources, "version.json"), JSON.stringify(value));
  await writeVersion({ name: "eVideo", identifier: "local.evideo.desktop", channel: "stable", version: "1.0.0", hash: "abc123" });
  const verified = desktopIdentity.verifyPackagedProductIdentity({ resourcesFolder: resources, expected: v1, buildMode: "package" });
  assert.deepEqual(verified, productIdentityFromReleaseIdentity(v1));
  assert.equal(Object.isFrozen(verified), true);
  for (const [field, value] of [
    ["name", "eVideo V2"],
    ["identifier", "local.evideo.desktop.v2"],
    ["channel", "dev"],
    ["version", "1.0.1"],
    ["hash", "dev"],
  ] as const) {
    const current = { name: "eVideo", identifier: "local.evideo.desktop", channel: "stable", version: "1.0.0", hash: "abc123" };
    await writeVersion({ ...current, [field]: value });
    assert.throws(() => desktopIdentity.verifyPackagedProductIdentity({ resourcesFolder: resources, expected: v1, buildMode: "package" }), /产品身份校验失败/);
  }
  await writeVersion({ name: "eVideo-dev", identifier: "local.evideo.desktop", channel: "dev", version: "1.0.0", hash: "dev" });
  assert.equal(desktopIdentity.verifyPackagedProductIdentity({ resourcesFolder: resources, expected: v1, buildMode: "dev" }).version, "1.0.0");
  await rm(join(resources, "version.json"));
  assert.throws(() => desktopIdentity.verifyPackagedProductIdentity({ resourcesFolder: resources, expected: v1, buildMode: "package" }), /缺少/);
  assert.throws(() => desktopIdentity.verifyPackagedProductIdentity({ resourcesFolder: resources, expected: null }), /冻结/);
  assert.throws(() => desktopIdentity.verifyPackagedProductIdentity({ resourcesFolder: resources, expected: { ...v1, identityHash: "x" } }), /冻结身份无效/);

  const resourcesV2 = join(temporaryRoot, "resources-v2");
  await mkdir(resourcesV2, { recursive: true });
  await writeFile(join(resourcesV2, "version.json"), JSON.stringify({
    name: "eVideoV2", displayName: "eVideo V2", identifier: "local.evideo.desktop.v2", channel: "stable", version: "2.0.0", hash: "v2hash",
  }));
  assert.equal(desktopIdentity.verifyPackagedProductIdentity({ resourcesFolder: resourcesV2, expected: v2, buildMode: "package" }).profileId, "v2");
  await writeFile(join(resourcesV2, "version.json"), JSON.stringify({
    name: "eVideoV2", displayName: "eVideo V2", identifier: "local.evideo.desktop.v2", channel: "stable", version: "1.0.0", hash: "v2hash",
  }));
  assert.throws(() => desktopIdentity.verifyPackagedProductIdentity({ resourcesFolder: resourcesV2, expected: v2, buildMode: "package" }), /不一致/);
  // U5-L2：dev 构建的 version.json.name 保留显示名空格（electrobun 2.0.5 实际产物）；dev 比较忽略空白，但仍拒绝其他名称。
  const resourcesV2Dev = join(temporaryRoot, "resources-v2-dev");
  await mkdir(resourcesV2Dev, { recursive: true });
  await writeFile(join(resourcesV2Dev, "version.json"), JSON.stringify({
    name: "eVideo V2-dev", identifier: "local.evideo.desktop.v2", channel: "dev", version: "2.0.0", hash: "dev",
  }));
  assert.equal(desktopIdentity.verifyPackagedProductIdentity({ resourcesFolder: resourcesV2Dev, expected: v2, buildMode: "dev" }).profileId, "v2");
  await writeFile(join(resourcesV2Dev, "version.json"), JSON.stringify({
    name: "eVideo V3-dev", identifier: "local.evideo.desktop.v2", channel: "dev", version: "2.0.0", hash: "dev",
  }));
  assert.throws(() => desktopIdentity.verifyPackagedProductIdentity({ resourcesFolder: resourcesV2Dev, expected: v2, buildMode: "dev" }), /不一致/);
  await writeFile(join(resourcesV2Dev, "version.json"), JSON.stringify({
    name: "eVideoV2-dev", identifier: "local.evideo.desktop.v2", channel: "dev", version: "2.0.0", hash: "dev",
  }));
  assert.equal(desktopIdentity.verifyPackagedProductIdentity({ resourcesFolder: resourcesV2Dev, expected: v2, buildMode: "dev" }).profileId, "v2");
});

test("Desktop 启动中身份检查位于读取用户资料、Model Catalog 与数据目录之前", async () => {
  const source = await readFile(join(toonflowRoot, "apps/desktop/src/index.ts"), "utf8");
  const verifyIndex = source.indexOf("verifyPackagedProductIdentity({ resourcesFolder: PATHS.RESOURCES_FOLDER })");
  assert.ok(verifyIndex > 0);
  assert.ok(verifyIndex < source.indexOf("settings.json"));
  assert.ok(verifyIndex < source.indexOf("initializeUserProfile({"));
  assert.ok(verifyIndex < source.indexOf("registerModelCatalog({"));
  assert.ok(verifyIndex < source.indexOf("createApp({"));
});

test("Web 身份校验：不一致或缺失时抛出启动错误，且校验早于业务 UI 初始化", async () => {
  const expected = createProductIdentity("v1", "1.0.0");
  const envelope = { code: 200, data: expected, message: "成功" };
  assert.deepEqual(webIdentity.verifyServerProductIdentity(expected, envelope), expected);
  assert.throws(() => webIdentity.verifyServerProductIdentity(expected, {
    code: 200, data: { ...expected, version: "1.0.1" }, message: "成功",
  }), /不一致/);
  assert.throws(() => webIdentity.verifyServerProductIdentity(expected, {
    code: 200, data: { ...expected, profileId: "v2" }, message: "成功",
  }), /无效/);
  assert.throws(() => webIdentity.verifyServerProductIdentity(expected, { code: 404, data: null, message: "not found" }), /not found/);
  const fetcher = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
  const matched = await webIdentity.assertServerProductIdentity({ expected, fetcher: fetcher(200, envelope) });
  assert.ok(productIdentityEquals(matched, expected));
  await assert.rejects(() => webIdentity.assertServerProductIdentity({ expected, fetcher: fetcher(500, {}) }), /HTTP 500/);
  await assert.rejects(() => webIdentity.assertServerProductIdentity({
    expected, fetcher: fetcher(200, { code: 200, data: { ...expected, installIdentifier: "local.evideo.desktop.v2" }, message: "成功" }),
  }), /无效|不一致/);
  await assert.rejects(() => webIdentity.assertServerProductIdentity({ expected: null }), /期望身份缺失/);
  const mainSource = await readFile(join(toonflowRoot, "apps/web/src/main.ts"), "utf8");
  const checkIndex = mainSource.indexOf("await assertServerProductIdentity()");
  assert.ok(checkIndex > 0);
  assert.ok(checkIndex < mainSource.indexOf("await initializeMultiTenant()"));
  assert.ok(checkIndex < mainSource.indexOf("createCreationApp(") || mainSource.indexOf("createCreationApp(", checkIndex) > -1);
  assert.ok(checkIndex < mainSource.indexOf("app.mount("));
});

test("Local Gateway 只精确放行 GET /api/product/identity", () => {
  assert.equal(gatewayPolicy.localAlphaRouteDisposition("GET", "/api/product/identity"), "pass");
  for (const [method, path] of [
    ["POST", "/api/product/identity"],
    ["PUT", "/api/product/identity"],
    ["DELETE", "/api/product/identity"],
    ["PATCH", "/api/product/identity"],
    ["HEAD", "/api/product/identity"],
    ["GET", "/api/product/identity/extra"],
    ["GET", "/api/product/identity2"],
    ["GET", "/api/product/other"],
  ]) assert.equal(gatewayPolicy.localAlphaRouteDisposition(method, path), "forbidden", `${method} ${path}`);
});

test("Server createApp 暴露冻结身份，GET /api/product/identity 返回脱敏身份", async () => {
  const cases = join(temporaryRoot, "server");
  const dataDirectory = join(cases, "data");
  const webRoot = join(cases, "web");
  await mkdir(dataDirectory, { recursive: true });
  await mkdir(webRoot, { recursive: true });
  const previousNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "test";
  const { createApp } = await import("../toonflow/apps/server/src/app.ts");
  const identity = createProductIdentity("v1", "1.0.0");
  // U4：Local Server 授权边界默认启用；本回归显式注入已授权的桩授权来源，只读取身份接口。
  const app = await createApp({ webRoot, productIdentity: identity, dataDirectory, licenseAuthority: authorizedLicenseAuthority() });
  assert.equal(app.locals.appVersion, "1.0.0");
  assert.deepEqual(app.locals.productIdentity, identity);
  assert.equal(Object.isFrozen(app.locals.productIdentity), true);
  const server = app.listen(0, "127.0.0.1");
  try {
    const address = server.address() as { port: number };
    const response = await fetch(`http://127.0.0.1:${address.port}/api/product/identity`, {
      headers: { "x-toonflow-workspace": "1", Referer: `http://127.0.0.1:${address.port}/` },
    });
    assert.equal(response.status, 200);
    const body = await response.json() as { code: number; data: Record<string, unknown>; message: string };
    assert.equal(body.code, 200);
    assert.deepEqual(Object.keys(body.data).sort(), ["channel", "installIdentifier", "productName", "profileId", "schemaVersion", "version", "versionMajor"]);
    assert.deepEqual(body.data, identity);
    const post = await fetch(`http://127.0.0.1:${address.port}/api/product/identity`, { method: "POST" });
    assert.notEqual(post.status, 200);
    await assert.rejects(async () => createApp({ webRoot, productIdentity: { ...identity, installIdentifier: "local.evideo.desktop.v2" }, dataDirectory }), /产品身份无效/);
  } finally {
    await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = previousNodeEnv;
  }
}, 60000);

test("Windows 构建配置只从冻结快照读取身份，V2 无回退", async () => {
  const snapshot = releaseIdentity.writeReleaseIdentitySnapshot(v2, join(temporaryRoot, "config-snapshot"));
  const script = "const c = await import('./electrobun.config.ts'); console.log(JSON.stringify({ identity: c.desktopProductIdentity, name: c.default.app.name, identifier: c.default.app.identifier, version: c.default.app.version, channel: c.desktopReleaseChannel }));";
  const runConfig = (env: Record<string, string | undefined>) => Bun.spawn({
    cmd: [process.execPath, "-e", script],
    cwd: toonflowRoot,
    env: { ...process.env, ...env },
    stdout: "pipe",
    stderr: "pipe",
  });
  const childEnv = { ...process.env };
  delete childEnv.appVersion;
  delete childEnv.EVIDEO_RELEASE_IDENTITY_SNAPSHOT;
  const v1Child = Bun.spawn({ cmd: [process.execPath, "-e", script], cwd: toonflowRoot, env: childEnv, stdout: "pipe", stderr: "pipe" });
  const [v1Out, v1Code] = await Promise.all([new Response(v1Child.stdout).text(), v1Child.exited]);
  assert.equal(v1Code, 0);
  const v1Config = JSON.parse(v1Out.trim());
  assert.equal(v1Config.identifier, "local.evideo.desktop");
  assert.equal(v1Config.name, "eVideo");
  assert.equal(v1Config.version, "1.0.0");

  const v2Child = runConfig({ EVIDEO_RELEASE_IDENTITY_SNAPSHOT: snapshot.file, appVersion: "1.0.0" });
  const [v2Out, v2Code] = await Promise.all([new Response(v2Child.stdout).text(), v2Child.exited]);
  assert.equal(v2Code, 0, v2Out);
  const v2Config = JSON.parse(v2Out.trim());
  assert.equal(v2Config.identity.profileId, "v2");
  assert.equal(v2Config.name, "eVideo V2");
  assert.equal(v2Config.identifier, "local.evideo.desktop.v2");
  assert.equal(v2Config.version, "2.0.0");
  assert.equal(v2Config.channel, "stable");

  const missingChild = runConfig({ EVIDEO_RELEASE_IDENTITY_SNAPSHOT: join(temporaryRoot, "missing-snapshot.json") });
  const [missingErr, missingCode] = await Promise.all([new Response(missingChild.stderr).text(), missingChild.exited]);
  assert.notEqual(missingCode, 0, missingErr);
});

test("NSIS/离线准备脚本只消费 Profile 宏，不保留第二份产品身份默认值", async () => {
  const nsis = await readFile(join(toonflowRoot, "apps/desktop/installer/installer.nsi"), "utf8");
  const prepare = await readFile(join(toonflowRoot, "apps/desktop/installer/prepareWindowsEnvironment.ps1"), "utf8");
  assert.equal(nsis.includes('!define appName "eVideo"'), false);
  assert.ok(nsis.includes("!ifndef appName"));
  assert.ok(nsis.includes("$LOCALAPPDATA\\${appIdentifier}\\${appChannel}"));
  assert.ok(nsis.includes("${appManifestFileName}"));
  assert.equal(nsis.includes("eVideo.ini"), false);
  assert.ok(nsis.includes('--cache-namespace "${appCacheNamespace}"'));
  assert.ok(prepare.includes("local.evideo.desktop"));
  assert.ok(prepare.includes("eVideo.ini"));
  // V1 身份保持原值。
  assert.equal(productProfiles.v1.shortcutBaseName, "eVideo");
  assert.equal(productProfiles.v1.installManifestFileName, "eVideo.ini");
  assert.equal(productProfiles.v2.installerPrefix, "eVideo-V2-Setup");
});
