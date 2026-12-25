import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";

/**
 * EVIDEO-V2-U5-2：D-10 / D-12 Desktop 配置策略与构建注入验证。
 * 仅使用系统临时目录、无秘密的保留测试域名和合成配置；不访问网络、不生成正式凭据。
 */

const projectRoot = resolve(import.meta.dirname, "..");
const root = await mkdtemp(join(tmpdir(), "evideo-verify-u5-2-license-config-"));
const {
  validateLicenseServiceConfig,
  parseLicenseServiceConfigText,
  LicenseServiceConfigValidationError,
} = await import("../toonflow/packages/assets/licenseServiceConfig.ts");
const {
  resolveLicenseServiceConfig,
  developmentLicenseServiceConfigPolicy,
  releaseLicenseServiceConfigPolicy,
} = await import("../toonflow/apps/desktop/src/license/licenseConfig.ts");
const { createLicenseController } = await import("../toonflow/apps/desktop/src/license/licenseController.ts");
const {
  resolveLicenseServiceBuildSelection,
  writeLicenseServiceConfig,
  readLicenseServiceConfigForPackaging,
} = await import("../toonflow/apps/desktop/scripts/licenseServiceBuild.ts");
const { verifyBuiltLicenseServiceConfig } = await import("../toonflow/apps/desktop/scripts/licenseServicePackageAssertion.ts");
const { buildReleaseIdentity } = await import("../toonflow/apps/desktop/scripts/releaseIdentity.ts");

const productionUrl = "https://license.prod-boundary-check.org/base/";
const isolatedUrl = "https://license.u5-2.invalid";
const validProduction = {
  schemaVersion: 1,
  environment: "production",
  serviceUrl: productionUrl,
  verifyIntervalSeconds: 120,
};

afterAll(async () => {
  const resolvedRoot = resolve(root);
  if (!resolvedRoot.startsWith(`${resolve(tmpdir())}${sep}`) || !resolvedRoot.includes("evideo-verify-")) {
    throw new Error("测试清理路径越界");
  }
  await rm(resolvedRoot, { recursive: true, force: true });
});

function expectConfigError(run: () => unknown, code: string) {
  assert.throws(run, (error: unknown) => error instanceof LicenseServiceConfigValidationError && error.code === code);
}

test("D-12 模板不含地址或秘密，且不能作为有效正式配置直接打包", async () => {
  const templatePath = join(projectRoot, "toonflow", "apps", "desktop", "resources", "licenseService.template.json");
  const template = await readFile(templatePath, "utf8");
  assert.equal(template.includes("http"), false);
  assert.equal(template.includes("evat_"), false);
  assert.equal(template.includes("evrt_"), false);
  expectConfigError(() => parseLicenseServiceConfigText(template, { expectedEnvironment: "production" }), "LICENSE_CONFIG_URL");
});

test("D-12 严格校验：缺失、非法 URL、HTTP、回环、错误环境、秘密字段均拒绝", () => {
  expectConfigError(() => validateLicenseServiceConfig(undefined), "LICENSE_CONFIG_NOT_OBJECT");
  expectConfigError(() => validateLicenseServiceConfig({ ...validProduction, serviceUrl: "not a url" }), "LICENSE_CONFIG_URL");
  expectConfigError(() => validateLicenseServiceConfig({ ...validProduction, serviceUrl: "http://license.prod-boundary-check.org" }), "LICENSE_CONFIG_URL_PROTOCOL");
  for (const serviceUrl of [
    "https://localhost",
    "https://127.0.0.1",
    "https://[::1]",
    "https://license.u5-2.invalid",
    "https://license.example.com",
    "https://10.0.0.8",
  ]) {
    expectConfigError(
      () => validateLicenseServiceConfig({ ...validProduction, serviceUrl }, { expectedEnvironment: "production" }),
      "LICENSE_CONFIG_URL_TEST_ADDRESS",
    );
  }
  expectConfigError(
    () => validateLicenseServiceConfig({ ...validProduction, environment: "isolated" }, { expectedEnvironment: "production" }),
    "LICENSE_CONFIG_ENVIRONMENT_MISMATCH",
  );
  expectConfigError(
    () => validateLicenseServiceConfig({ ...validProduction, adminToken: "synthetic-not-a-real-secret" }),
    "LICENSE_CONFIG_SECRET_FIELD",
  );
  expectConfigError(
    () => validateLicenseServiceConfig({ ...validProduction, verifyIntervalSeconds: 5 }),
    "LICENSE_CONFIG_INTERVAL",
  );
  expectConfigError(() => parseLicenseServiceConfigText("{not json"), "LICENSE_CONFIG_INVALID_JSON");
});

test("D-12 正确配置：正式环境仅接受非保留 HTTPS，隔离环境允许非正式测试地址", () => {
  const production = validateLicenseServiceConfig(validProduction, { expectedEnvironment: "production" });
  assert.equal(production.serviceUrl, "https://license.prod-boundary-check.org/base");
  assert.equal(production.environment, "production");
  assert.equal(production.verifyIntervalSeconds, 120);

  const isolated = validateLicenseServiceConfig({
    ...validProduction,
    environment: "isolated",
    serviceUrl: isolatedUrl,
  }, { expectedEnvironment: "isolated" });
  assert.equal(isolated.serviceUrl, isolatedUrl);
});

test("D-12 构建参数：显式目标环境与 URL 必填，并生成可复核的包内配置", async () => {
  assert.throws(() => resolveLicenseServiceBuildSelection(["--profile", "v2"]), /必须同时指定/);
  assert.throws(
    () => resolveLicenseServiceBuildSelection(["--profile", "v2", "--license-environment", "production", "--license-service-url", isolatedUrl]),
    /禁止回环/,
  );
  const selection = resolveLicenseServiceBuildSelection([
    "--profile", "v2",
    "--license-environment", "production",
    "--license-service-url", productionUrl,
  ]);
  assert.deepEqual(selection.remainingArgs, ["--profile", "v2"]);
  assert.equal(selection.config.environment, "production");
  assert.equal(selection.config.serviceUrl, "https://license.prod-boundary-check.org/base");

  const temporaryProject = await mkdtemp(join(root, "project-"));
  const path = writeLicenseServiceConfig(temporaryProject, selection.config);
  assert.ok(path.startsWith(temporaryProject));
  const packaged = readLicenseServiceConfigForPackaging(temporaryProject, "production");
  assert.deepEqual(packaged, selection.config);
  assert.throws(() => readLicenseServiceConfigForPackaging(temporaryProject, "isolated"), /不一致/);
});

test("D-10 发布策略忽略运行时环境变量覆盖；开发策略继续允许回环注入", async () => {
  const configPath = join(root, "production-licenseService.json");
  await writeFile(configPath, `${JSON.stringify(validProduction, null, 2)}\n`);
  const hostileEnv = {
    EV_LICENSE_SERVICE_URL: "http://127.0.0.1:18092",
    EV_LICENSE_VERIFY_INTERVAL_SECONDS: "5",
  };
  const release = resolveLicenseServiceConfig({
    env: hostileEnv,
    configFilePaths: [configPath],
    policy: releaseLicenseServiceConfigPolicy("production"),
  });
  assert.equal(release.source, "packaged");
  assert.equal(release.baseUrl, "https://license.prod-boundary-check.org/base");
  assert.equal(release.verifyIntervalMs, 120_000);

  const development = resolveLicenseServiceConfig({
    env: hostileEnv,
    configFilePaths: [configPath],
    policy: developmentLicenseServiceConfigPolicy,
  });
  assert.equal(development.source, "environment");
  assert.equal(development.baseUrl, "http://127.0.0.1:18092");
  assert.equal(development.verifyIntervalMs, 30_000);
});

test("D-10 发布包配置缺失、环境不符或含秘密字段时 fail-closed 为未配置", async () => {
  const missing = resolveLicenseServiceConfig({
    env: { EV_LICENSE_SERVICE_URL: "https://license.prod-boundary-check.org" },
    configFilePaths: [join(root, "does-not-exist.json")],
    policy: releaseLicenseServiceConfigPolicy("production"),
  });
  assert.equal(missing.baseUrl, null);
  assert.equal(missing.source, "unconfigured");

  const noEnvironment = resolveLicenseServiceConfig({
    env: {},
    configFilePaths: [],
    policy: releaseLicenseServiceConfigPolicy(null),
  });
  assert.equal(noEnvironment.baseUrl, null);
  assert.equal(noEnvironment.source, "unconfigured");

  const mismatchPath = join(root, "isolated-licenseService.json");
  await writeFile(mismatchPath, JSON.stringify({ ...validProduction, environment: "isolated", serviceUrl: isolatedUrl }));
  const mismatch = resolveLicenseServiceConfig({
    env: {},
    configFilePaths: [mismatchPath],
    policy: releaseLicenseServiceConfigPolicy("production"),
  });
  assert.equal(mismatch.baseUrl, null);

  const secretPath = join(root, "secret-licenseService.json");
  await writeFile(secretPath, JSON.stringify({ ...validProduction, refreshToken: "synthetic-not-a-real-token" }));
  const secret = resolveLicenseServiceConfig({
    env: {},
    configFilePaths: [secretPath],
    policy: releaseLicenseServiceConfigPolicy("production"),
  });
  assert.equal(secret.baseUrl, null);
  assert.equal(secret.source, "unconfigured");
});

test("D-10 未配置保持既有 SERVICE_NOT_CONFIGURED 受限识别", async () => {
  const config = resolveLicenseServiceConfig({
    env: {},
    configFilePaths: [],
    policy: releaseLicenseServiceConfigPolicy("production"),
  });
  const store = {
    directory: join(root, "unused-credentials"),
    protection: "dpapi" as const,
    load: async () => { throw new Error("未配置时不应读取凭据"); },
    saveRefresh: async () => false,
    clearRefresh: async () => true,
    reset: async () => true,
    close: () => undefined,
  };
  const controller = createLicenseController({ config, store, deviceName: "合成验收机", platform: "win32-x64" });
  const snapshot = await controller.verifyNow();
  assert.equal(snapshot.state, "RESTRICTED");
  assert.equal(snapshot.reason, "SERVICE_NOT_CONFIGURED");
  assert.equal(snapshot.serviceConfigured, false);
});

test("D-12 构建资源断言：仅接受与本次构建目标完全一致的实际文件", async () => {
  const temporaryProject = await mkdtemp(join(root, "built-"));
  const identity = buildReleaseIdentity("v2", "2.0.0");
  const resourcesDirectory = join(
    temporaryProject,
    "build", "desktop", "products", "v2", "app", "stable-win-x64", identity.artifactSlug,
    "Resources",
  );
  await mkdir(resourcesDirectory, { recursive: true });
  const archivePath = join(resourcesDirectory, "syntheticResources.tar.zst");
  const expected = validateLicenseServiceConfig(validProduction, { expectedEnvironment: "production" });
  const writeArchive = async (config: unknown | null) => {
    const tarRoot = await mkdtemp(join(root, "resource-tree-"));
    const memberPath = join(tarRoot, identity.artifactSlug, "Resources", "app", "resources", "licenseService.json");
    if (config !== null) {
      await mkdir(join(memberPath, ".."), { recursive: true });
      await writeFile(memberPath, JSON.stringify(config));
    } else {
      await mkdir(join(tarRoot, identity.artifactSlug, "Resources", "app", "resources"), { recursive: true });
    }
    const tarPath = join(tarRoot, "resources.tar");
    const tarProcess = Bun.spawnSync(["tar.exe", "-cf", tarPath, "-C", tarRoot, identity.artifactSlug], { windowsHide: true });
    assert.equal(tarProcess.exitCode, 0, new TextDecoder().decode(tarProcess.stderr));
    await writeFile(archivePath, Bun.zstdCompressSync(new Uint8Array(await readFile(tarPath))));
  };

  await writeArchive(expected);
  assert.ok((await verifyBuiltLicenseServiceConfig(identity, temporaryProject, expected)).endsWith("::eVideoV2/Resources/app/resources/licenseService.json"));

  await writeArchive({ ...expected, serviceUrl: "https://different.prod-boundary-check.org" });
  await assert.rejects(() => verifyBuiltLicenseServiceConfig(identity, temporaryProject, expected), /不一致/);
  await writeArchive(null);
  await assert.rejects(() => verifyBuiltLicenseServiceConfig(identity, temporaryProject, expected), /必须仅包含/);
});

test("D-12 Electrobun 白名单仅在发布构建注入 licenseService.json，目标环境由编译期冻结", async () => {
  const configUrl = new URL("../toonflow/electrobun.config.ts", import.meta.url).href;
  const run = async (mode: "dev" | "package") => {
    const child = Bun.spawn([
      process.execPath,
      "-e",
      `const c=(await import(${JSON.stringify(configUrl)})).default; console.log(JSON.stringify({copy:c.build.copy,define:c.build.bun.define}));`,
    ], {
      cwd: join(projectRoot, "toonflow"),
      env: {
        ...process.env,
        EVIDEO_DESKTOP_BUILD_MODE: mode,
        EVIDEO_LICENSE_CONFIG_ENVIRONMENT: mode === "package" ? "production" : "",
      },
      stdout: "pipe",
      stderr: "pipe",
    });
    const [stdout, stderr, exitCode] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ]);
    assert.equal(exitCode, 0, stderr);
    return JSON.parse(stdout.trim()) as { copy: Record<string, string>; define: Record<string, string> };
  };
  const packaged = await run("package");
  assert.equal(packaged.copy["build/desktop/licenseService/licenseService.json"], "resources/licenseService.json");
  assert.equal(packaged.define.__EVIDEO_LICENSE_CONFIG_ENVIRONMENT__, JSON.stringify("production"));
  const development = await run("dev");
  assert.equal("build/desktop/licenseService/licenseService.json" in development.copy, false);
  assert.equal(development.define.__EVIDEO_LICENSE_CONFIG_ENVIRONMENT__, "null");
});
