import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const projectRoot = resolve(import.meta.dirname, "..");
const toonflowRoot = join(projectRoot, "toonflow");
const temporaryRoot = await mkdtemp(join(tmpdir(), "evideo-r3-isolation-"));
const junctions: string[] = [];
afterAll(async () => {
  for (const junction of junctions) spawnSync("cmd.exe", ["/c", "rmdir", junction], { windowsHide: true });
  await rm(temporaryRoot, { recursive: true, force: true });
});

const profileModule = await import("../toonflow/packages/assets/productProfile.ts");
const productPaths = await import("../toonflow/apps/desktop/src/productPaths.ts");
const releaseIdentityModule = await import("../toonflow/apps/desktop/scripts/releaseIdentity.ts");
const { productProfiles } = profileModule;
const { resolveWindowsProductPaths } = productPaths;
const { resolveReleaseIdentity, writeReleaseIdentitySnapshot } = releaseIdentityModule;

const localAppData = join(temporaryRoot, "LocalAppData");
const v1InstallDirectory = join(localAppData, "local.evideo.desktop", "stable");
const v2InstallDirectory = join(localAppData, "local.evideo.desktop.v2", "stable");

function runChild(code: string, env: Record<string, string | undefined> = {}) {
  const childEnv: Record<string, string> = {};
  for (const [key, value] of Object.entries({ ...process.env, ...env })) if (value !== undefined) childEnv[key] = value;
  return Bun.spawn({ cmd: [process.execPath, "-e", code], cwd: projectRoot, env: childEnv, stdout: "pipe", stderr: "pipe" });
}

async function waitForFile(path: string, timeoutMs = 8000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (existsSync(path)) return;
    await Bun.sleep(20);
  }
  throw new Error(`等待子进程就绪超时：${path}`);
}

async function runChildJson(script: string, env: Record<string, string | undefined> = {}) {
  const child = runChild(script, env);
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  assert.equal(code, 0, stderr || stdout);
  return JSON.parse(stdout.trim()) as Record<string, unknown>;
}

test("V1/V2 Windows 路径按 Profile 隔离，V1 保持原路径", () => {
  const v1 = resolveWindowsProductPaths({ profileId: "v1", installDirectory: v1InstallDirectory, localAppDataRoot: localAppData });
  assert.equal(v1.serverDataDirectory.toLowerCase(), resolve(v1InstallDirectory, "data").toLowerCase());
  assert.equal(v1.protectedUserDataRoot.toLowerCase(), resolve(localAppData, "eVideo", "data").toLowerCase());
  assert.equal(v1.modelCatalogDataRoot.toLowerCase(), resolve(localAppData, "eVideo", "data").toLowerCase());
  assert.equal(v1.userProfileDirectory.toLowerCase(), resolve(localAppData, "eVideo", "data").toLowerCase());
  assert.equal(v1.manualTestProfileDirectory.toLowerCase(), resolve(localAppData, "eVideo", "data").toLowerCase());
  assert.equal(v1.modelCatalogAclScope, "default");
  assert.equal(v1.legacyCatalogDirectory?.toLowerCase(), resolve(v1InstallDirectory, "data", "localModelCatalog").toLowerCase());
  assert.equal(v1.runtimeCacheNamespace, "local.evideo.desktop");

  const v2 = resolveWindowsProductPaths({ profileId: "v2", installDirectory: v2InstallDirectory, localAppDataRoot: localAppData });
  assert.equal(v2.serverDataDirectory.toLowerCase(), resolve(v2InstallDirectory, "data").toLowerCase());
  assert.equal(v2.protectedUserDataRoot.toLowerCase(), resolve(localAppData, "eVideoV2", "data").toLowerCase());
  assert.equal(v2.modelCatalogDataRoot.toLowerCase(), resolve(localAppData, "eVideoV2", "data").toLowerCase());
  assert.equal(v2.userProfileDirectory.toLowerCase(), resolve(localAppData, "eVideoV2", "data").toLowerCase());
  assert.equal(v2.manualTestProfileDirectory.toLowerCase(), resolve(localAppData, "eVideoV2", "data").toLowerCase());
  assert.equal(v2.modelCatalogAclScope, "default");
  assert.equal(v2.legacyCatalogDirectory, undefined);
  assert.notEqual(v2.modelCatalogDataRoot.toLowerCase(), v1.modelCatalogDataRoot.toLowerCase());
  assert.notEqual(v2.userProfileDirectory.toLowerCase(), v1.userProfileDirectory.toLowerCase());
  assert.notEqual(v2.serverDataDirectory.toLowerCase(), v1.serverDataDirectory.toLowerCase());
  assert.equal(v2.runtimeCacheNamespace, "local.evideo.desktop.v2");
  assert.notEqual(v2.runtimeCacheNamespace, v1.runtimeCacheNamespace);
});

test("Desktop 入口相关模块预加载不会提前初始化 conf 或回写 TOONFLOW_DATA_DIR", async () => {
  const modelCatalogBridgeUrl = pathToFileURL(join(toonflowRoot, "apps/desktop/src/modelCatalogBridge.ts")).href;
  const confUrl = pathToFileURL(join(toonflowRoot, "apps/server/src/utils/conf/index.ts")).href;
  const result = await runChildJson(`(async () => {
    const { mock } = await import("bun:test");
    mock.module(${JSON.stringify(confUrl)}, () => { throw new Error("CONF_LOADED_EARLY"); });
    let error = null;
    try {
      await import(${JSON.stringify(modelCatalogBridgeUrl)});
    } catch (cause) {
      error = cause instanceof Error ? cause.message : String(cause);
    }
    console.log(JSON.stringify({ error, dataDirectory: process.env.TOONFLOW_DATA_DIR ?? null }));
  })();`, { TOONFLOW_DATA_DIR: undefined });
  assert.equal(result.error, null);
  assert.equal(result.dataDirectory, null);
});

test("数据目录确定后再加载 FFmpeg/conf，V1/V2 Server 均绑定各自目录", async () => {
  const syntheticMediaUrl = pathToFileURL(join(toonflowRoot, "apps/server/src/utils/media/syntheticMedia.ts")).href;
  const confUrl = pathToFileURL(join(toonflowRoot, "apps/server/src/utils/conf/index.ts")).href;
  await Promise.all((["v1", "v2"] as const).map(async (profileId) => {
    const expectedDirectory = join(temporaryRoot, `${profileId}-server-data`);
    await mkdir(expectedDirectory, { recursive: true });
    const expectedReal = realpathSync(expectedDirectory);
    const earlySentinel = join(temporaryRoot, `${profileId}-early-sentinel`, "nested", "..");
    const result = await runChildJson(`(async () => {
      const { createSyntheticMediaAdapter } = await import(${JSON.stringify(syntheticMediaUrl)});
      const afterImport = process.env.TOONFLOW_DATA_DIR ?? null;
      process.env.TOONFLOW_DATA_DIR = ${JSON.stringify(expectedReal)};
      const adapter = createSyntheticMediaAdapter("video");
      const assets = await adapter.generateVideo({ prompt: "synthetic", duration: 1 });
      const { dirname } = await import("node:path");
      const { default: conf } = await import(${JSON.stringify(confUrl)});
      console.log(JSON.stringify({
        afterImport,
        env: process.env.TOONFLOW_DATA_DIR ?? null,
        confDirectory: dirname(conf.path),
        assetCount: assets.length,
      }));
    })();`, { TOONFLOW_DATA_DIR: earlySentinel });
    assert.equal(result.afterImport, earlySentinel);
    assert.equal(String(result.env).toLowerCase(), expectedReal.toLowerCase());
    assert.equal(String(result.confDirectory).toLowerCase(), expectedReal.toLowerCase());
    assert.equal(result.assetCount, 1);
  }));
});

test("V1 的 TOONFLOW_DATA_DIR 隔离行为保持兼容；V2 受保护根不可被覆盖，且不因覆盖读取 V1 根", () => {
  const isolated = join(temporaryRoot, "isolated-data");
  const v1Override = resolveWindowsProductPaths({
    profileId: "v1", installDirectory: v1InstallDirectory, localAppDataRoot: localAppData, dataDirectoryOverride: isolated,
  });
  assert.equal(v1Override.serverDataDirectory.toLowerCase(), isolated.toLowerCase());
  assert.equal(v1Override.modelCatalogDataRoot.toLowerCase(), isolated.toLowerCase());
  assert.equal(v1Override.userProfileDirectory.toLowerCase(), isolated.toLowerCase());
  assert.equal(v1Override.modelCatalogAclScope, "custom");
  assert.equal(v1Override.legacyCatalogDirectory, undefined);

  const v2Override = resolveWindowsProductPaths({
    profileId: "v2", installDirectory: v2InstallDirectory, localAppDataRoot: localAppData, dataDirectoryOverride: isolated,
  });
  assert.equal(v2Override.serverDataDirectory.toLowerCase(), isolated.toLowerCase());
  assert.equal(v2Override.modelCatalogDataRoot.toLowerCase(), resolve(localAppData, "eVideoV2", "data").toLowerCase());
  assert.equal(v2Override.modelCatalogAclScope, "default");
  assert.equal(v2Override.legacyCatalogDirectory, undefined);

  for (const profileId of ["v1", "v2"] as const) {
    assert.throws(() => resolveWindowsProductPaths({
      profileId, installDirectory: profileId === "v2" ? v2InstallDirectory : v1InstallDirectory,
      localAppDataRoot: localAppData, dataDirectoryOverride: join(localAppData, "eVideoV2", "data"),
    }), /V2 受保护根目录/);
  }
  assert.throws(() => resolveWindowsProductPaths({
    profileId: "v2", installDirectory: v2InstallDirectory, localAppDataRoot: localAppData,
    dataDirectoryOverride: join(localAppData, "eVideo", "data"),
  }), /V1 受保护数据目录/);
});

test("ACL helper：V1/V2 默认数据根按 userDataDirectoryName 隔离并拒绝错配与重解析点", async () => {
  const helperCandidates = [
    join(toonflowRoot, "build/desktop/protocol/modelCatalogAcl.exe"),
    join(toonflowRoot, "build/desktop/products/v2/protocol/modelCatalogAcl.exe"),
  ];
  const helperPath = helperCandidates.find(existsSync);
  if (!helperPath) throw new Error("缺少已构建的 modelCatalogAcl.exe，请先运行桌面构建");
  const root = join(temporaryRoot, "acl");
  const local = join(root, "localappdata");
  await mkdir(local, { recursive: true });
  const call = (request: Record<string, unknown>) => {
    const result = spawnSync(helperPath, [], { input: JSON.stringify(request), encoding: "utf8", windowsHide: true, timeout: 10000 });
    if (result.status !== 0 || !result.stdout) throw new Error(`ACL helper 失败：${result.stderr || result.status}`);
    return JSON.parse(result.stdout) as { ok: boolean; errorCode: string | null; currentUserSid: string };
  };
  const ensure = (directoryName: string, userDataRoot: string) => call({
    action: "ensure",
    scope: "default",
    localAppDataRoot: local,
    userDataDirectoryName: directoryName,
    userDataRoot,
    catalogDirectory: join(userDataRoot, "localModelCatalog"),
    backupDirectory: join(userDataRoot, "localModelCatalog", "backups"),
  });

  const v1Root = join(local, "eVideo", "data");
  const v1Result = ensure("eVideo", v1Root);
  assert.equal(v1Result.ok, true, JSON.stringify(v1Result));
  const v2Root = join(local, "eVideoV2", "data");
  const v2Result = ensure("eVideoV2", v2Root);
  assert.equal(v2Result.ok, true, JSON.stringify(v2Result));
  assert.ok(existsSync(join(v2Root, "localModelCatalog")));
  assert.equal(existsSync(join(local, "eVideo", "data", "eVideoV2")), false);

  const mismatchedName = ensure("eVideo", v2Root);
  assert.equal(mismatchedName.ok, false);
  assert.equal(mismatchedName.errorCode, "CATALOG_SECURITY_PATH_INVALID");
  const mismatchedRoot = ensure("eVideoV2", join(local, "eVideo", "data"));
  assert.equal(mismatchedRoot.ok, false);
  const missingName = call({
    action: "ensure", scope: "default", localAppDataRoot: local, userDataRoot: v2Root,
    catalogDirectory: join(v2Root, "localModelCatalog"), backupDirectory: join(v2Root, "localModelCatalog", "backups"),
  });
  assert.equal(missingName.ok, false);
  assert.equal(missingName.errorCode, "CATALOG_SECURITY_PATH_INVALID");

  const junctionRoot = join(temporaryRoot, "acl-junction");
  const junctionLocal = join(junctionRoot, "localappdata");
  const junctionTarget = join(junctionRoot, "target");
  await mkdir(junctionLocal, { recursive: true });
  await mkdir(junctionTarget, { recursive: true });
  const link = join(junctionLocal, "eVideoV2");
  const made = spawnSync("cmd.exe", ["/c", "mklink", "/J", link, junctionTarget], { encoding: "utf8", windowsHide: true });
  assert.equal(made.status, 0, made.stderr || made.stdout);
  junctions.push(link);
  const linkRoot = join(link, "data");
  const reparseResult = call({
    action: "ensure", scope: "default", localAppDataRoot: junctionLocal, userDataDirectoryName: "eVideoV2",
    userDataRoot: linkRoot, catalogDirectory: join(linkRoot, "localModelCatalog"), backupDirectory: join(linkRoot, "localModelCatalog", "backups"),
  });
  assert.equal(reparseResult.ok, false);
  assert.ok(["CATALOG_SECURITY_REPARSE_POINT", "CATALOG_DEFAULT_PARENT_NOT_DEDICATED"].includes(reparseResult.errorCode ?? ""), JSON.stringify(reparseResult));
});

test("Profile 单实例保护：同一 Profile 第二进程被拒绝，V1 与 V2 互不阻塞", async () => {
  const moduleUrl = pathToFileURL(join(toonflowRoot, "apps/desktop/src/singleInstance.ts")).href;
  const child = (profileId: string, readyFile: string, holdMs: number) => runChild(`(async () => {
    const { acquireSingleInstance } = await import(${JSON.stringify(moduleUrl)});
    const { writeFileSync } = await import("node:fs");
    const lease = acquireSingleInstance(${JSON.stringify(profileId)});
    if (!lease) { console.log("BUSY"); process.exit(3); }
    writeFileSync(${JSON.stringify(readyFile)}, "1");
    await Bun.sleep(${holdMs});
    lease.release();
    console.log("DONE");
  })();`);

  const ready = join(temporaryRoot, "instance-v1.ready");
  const first = child("v1", ready, 900);
  await waitForFile(ready);
  const second = child("v1", join(temporaryRoot, "instance-v1-second.ready"), 10);
  const [secondOut, secondCode] = await Promise.all([new Response(second.stdout).text(), second.exited]);
  assert.equal(secondCode, 3, secondOut);
  assert.match(secondOut, /BUSY/);
  const v2 = child("v2", join(temporaryRoot, "instance-v2.ready"), 10);
  const [v2Out, v2Code] = await Promise.all([new Response(v2.stdout).text(), v2.exited]);
  assert.equal(v2Code, 0, v2Out);
  assert.match(v2Out, /DONE/);
  assert.equal(await first.exited, 0);
});

test("同一项目目录跨版本并发保护：不同进程互斥，释放后重试成功", async () => {
  const moduleUrl = pathToFileURL(join(toonflowRoot, "apps/server/src/utils/project/processLock.ts")).href;
  const projectDirectory = join(temporaryRoot, "cross-version-project");
  await mkdir(projectDirectory, { recursive: true });
  const child = (directory: string, readyFile: string, holdMs: number, waitMs: number) => runChild(`(async () => {
    const { acquireProjectProcessLock } = await import(${JSON.stringify(moduleUrl)});
    const { writeFileSync } = await import("node:fs");
    const lock = acquireProjectProcessLock(${JSON.stringify(directory)}, ${waitMs});
    if (!lock) { console.log("BUSY"); process.exit(3); }
    writeFileSync(${JSON.stringify(readyFile)}, "1");
    await Bun.sleep(${holdMs});
    lock.release();
    console.log("DONE");
  })();`);

  const ready = join(temporaryRoot, "project-lock.ready");
  const first = child(projectDirectory, ready, 900, 500);
  await waitForFile(ready);
  // 大小写不同仍映射到同一个规范化项目目录。
  const competitor = child(projectDirectory.toUpperCase(), join(temporaryRoot, "project-lock-second.ready"), 10, 80);
  const [competitorOut, competitorCode] = await Promise.all([new Response(competitor.stdout).text(), competitor.exited]);
  assert.equal(competitorCode, 3, competitorOut);
  assert.match(competitorOut, /BUSY/);
  assert.equal(await first.exited, 0);
  const retried = child(projectDirectory, join(temporaryRoot, "project-lock-retry.ready"), 10, 500);
  const [retryOut, retryCode] = await Promise.all([new Response(retried.stdout).text(), retried.exited]);
  assert.equal(retryCode, 0, retryOut);
  assert.match(retryOut, /DONE/);
});

test("checkInstallPath 拒绝重解析点、非目录目标、缺失目录并接受普通路径", async () => {
  const csc = join(process.env.WINDIR!, "Microsoft.NET/Framework64/v4.0.30319/csc.exe");
  const exe = join(temporaryRoot, "checkInstallPath.exe");
  const compiled = spawnSync(csc, ["/nologo", "/target:exe", `/out:${exe}`, resolve(toonflowRoot, "apps/desktop/installer/checkInstallPath.cs")], { encoding: "utf8", windowsHide: true });
  assert.equal(compiled.status, 0, compiled.stdout + compiled.stderr);
  const root = join(temporaryRoot, "install-path");
  const plain = join(root, "plain");
  await mkdir(plain, { recursive: true });
  const run = (args: string[]) => spawnSync(exe, args, { encoding: "utf8", windowsHide: true });
  assert.equal(run([plain]).status, 0);
  const missing = join(root, "missing");
  assert.equal(run([missing]).status, 0);
  assert.equal(run([missing, "--must-exist"]).status, 5);
  const file = join(root, "not-a-dir.txt");
  await writeFile(file, "x");
  assert.equal(run([file]).status, 4);
  const target = join(root, "target");
  await mkdir(target);
  const link = join(root, "linked-install");
  const made = spawnSync("cmd.exe", ["/c", "mklink", "/J", link, target], { encoding: "utf8", windowsHide: true });
  assert.equal(made.status, 0, made.stderr || made.stdout);
  junctions.push(link);
  assert.equal(run([link]).status, 3);
  assert.equal(run([plain]).status, 0);
  const inner = join(plain, "inner-link");
  const madeInner = spawnSync("cmd.exe", ["/c", "mklink", "/J", inner, target], { encoding: "utf8", windowsHide: true });
  assert.equal(madeInner.status, 0, madeInner.stderr || madeInner.stdout);
  junctions.push(inner);
  assert.equal(run([plain]).status, 3);
});

test("NSIS 安装身份、卸载身份与 V2 删除边界只使用 Profile 宏与自有目录", async () => {
  const nsis = await readFile(join(toonflowRoot, "apps/desktop/installer/installer.nsi"), "utf8");
  const packageSource = await readFile(join(toonflowRoot, "apps/desktop/scripts/packageWindows.ts"), "utf8");
  for (const macro of ["appName", "appIdentifier", "appChannel", "appManifestFileName", "appCacheNamespace", "installPathChecker"]) {
    assert.ok(nsis.includes(`!ifndef ${macro}`), `缺少宏必需检查：${macro}`);
  }
  assert.equal(nsis.includes('!define appName "eVideo"'), false);
  assert.ok(nsis.includes("$LOCALAPPDATA\\${appIdentifier}\\${appChannel}"));
  assert.ok(nsis.includes("Uninstall\\${appIdentifier}.${appChannel}"));
  assert.ok(nsis.includes("WriteINIStr \"$INSTDIR\\${appManifestFileName}\""));
  assert.ok(nsis.includes("ReadINIStr $0 \"$INSTDIR\\${appManifestFileName}\""));
  assert.equal(nsis.includes("eVideo.ini"), false);
  assert.ok(nsis.includes("CreateShortCut \"$DESKTOP\\${appName}.lnk\""));
  assert.ok(nsis.includes('checkInstallPath.exe" "$INSTDIR" --must-exist'));
  assert.ok(nsis.includes("local.evideo.desktop") === false);
  for (const macro of ["appName", "appIdentifier", "appChannel", "appManifestFileName", "appCacheNamespace", "installPathChecker"]) {
    assert.ok(packageSource.includes(`/D${macro}=`), `packageWindows 未传入 /D${macro}`);
  }
  const uninstallSection = nsis.slice(nsis.indexOf('Section "Uninstall"'));
  assert.equal(/eVideo\\data|eVideoV2|local\.eVideo|local\.eVideoV2/i.test(uninstallSection), false);
  const removed = [...uninstallSection.matchAll(/RMDir(?:\s+\/r)?\s+"([^"]+)"/g)].map((match) => match[1]!);
  assert.ok(removed.length >= 4);
  for (const path of removed) assert.ok(path.startsWith("$INSTDIR"), `卸载删除超出安装目录：${path}`);
  assert.ok(uninstallSection.includes("DeleteRegKey HKCU \"${uninstallKey}\""));
  assert.equal(/DeleteRegKey[^\r\n]*local\.eVideo/i.test(uninstallSection), false);
  const initializeInstall = await readFile(join(toonflowRoot, "apps/desktop/installer/initializeInstall.ts"), "utf8");
  assert.ok(initializeInstall.includes("displayName"));
  assert.ok(initializeInstall.includes("shortcutName"));
  assert.ok(initializeInstall.includes("desktop_shortcut: join(desktopDirectory, `${shortcutName}.lnk`)"));
});

test("V2 安装包名、独立构建输出目录与构建后身份校验路径", async () => {
  assert.equal(productProfiles.v2.installerPrefix, "eVideo-V2-Setup");
  assert.equal(`${productProfiles.v2.installerPrefix}-${productProfiles.v2.minimumVersion}-Offline.exe`, "eVideo-V2-Setup-2.0.0-Offline.exe");
  const v2Snapshot = writeReleaseIdentitySnapshot(resolveReleaseIdentity({ args: ["--profile", "v2"], env: {} }), join(temporaryRoot, "v2-snapshot"));
  const configUrl = pathToFileURL(join(toonflowRoot, "electrobun.config.ts")).href;
  const code = `const c=await import(${JSON.stringify(configUrl)}); console.log(JSON.stringify({buildFolder:c.default.build.buildFolder,artifactFolder:c.default.build.artifactFolder,identity:c.desktopProductIdentity,copy:c.default.build.copy}));`;
  const readConfig = async (env: Record<string, string | undefined>) => {
    const child = runChild(code, env);
    const [stdout, stderr, status] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
    assert.equal(status, 0, stderr);
    return JSON.parse(stdout.trim()) as { buildFolder: string; artifactFolder: string; identity: { profileId: string }; copy: Record<string, string> };
  };
  const v1Config = await readConfig({ EVIDEO_RELEASE_IDENTITY_SNAPSHOT: undefined, appVersion: undefined });
  assert.equal(v1Config.buildFolder, "build/desktop/app");
  assert.equal(v1Config.artifactFolder, "build/desktop/artifacts");
  const v2Config = await readConfig({ EVIDEO_RELEASE_IDENTITY_SNAPSHOT: v2Snapshot.file, appVersion: undefined });
  assert.equal(v2Config.buildFolder, "build/desktop/products/v2/app");
  assert.equal(v2Config.artifactFolder, "build/desktop/products/v2/artifacts");
  assert.equal(v2Config.identity.profileId, "v2");
  assert.equal(v2Config.copy["build/desktop/products/v2/protocol/startupLauncher.exe"], "startupLauncher.exe");
  assert.equal(v2Config.copy["build/desktop/products/v2/protocol/modelCatalogAcl.exe"], "modelCatalogAcl.exe");
});

test("runtimeDownloader 缓存命名空间来自快照/安装信息，不硬编码 V1 命名空间", async () => {
  const source = await readFile(join(toonflowRoot, "apps/desktop/native/runtimeDownloader.cs"), "utf8");
  assert.equal(source.includes('"local.evideo.desktop"'), false);
  assert.ok(source.includes("--cache-namespace"));
  assert.ok(source.includes("readInstalledCacheNamespace"));
  assert.ok(source.includes('cacheNamespace, "runtime", "bun"'));
  assert.ok(source.includes('cacheNamespace, "runtime", "ffmpeg"'));
  const prepare = await readFile(join(toonflowRoot, "apps/desktop/installer/prepareWindowsEnvironment.ps1"), "utf8");
  assert.ok(prepare.includes("$identity.runtimeCacheNamespace"));
  assert.ok(prepare.includes("$identity.installManifestFileName"));
  assert.ok(prepare.includes("$identity.installIdentifier"));
});

test("packageWindows 记录最小构建信息：commit、dirty 状态、工具版本与安装包 SHA-256", async () => {
  const source = await readFile(join(toonflowRoot, "apps/desktop/scripts/packageWindows.ts"), "utf8");
  assert.ok(source.includes("git rev-parse HEAD"));
  assert.ok(source.includes("git status --porcelain=v1"));
  assert.ok(source.includes("dirty: dirtyLines.length > 0"));
  assert.ok(source.includes("identityHash: releaseIdentity.identityHash"));
  assert.ok(source.includes("artifacts: installerArtifacts"));
  assert.ok(source.includes("sha256: await sha256(outputFile)"));
  assert.ok(source.includes("stable-win-${process.arch}-build.json"));
  assert.ok(source.includes("tools: {"));
});
