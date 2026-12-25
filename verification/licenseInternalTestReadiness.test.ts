import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";

/**
 * EVIDEO-V2-U5-L1：内部测试授权准备。
 * 仅使用系统临时目录、合成局域网 IPv4、静态模板和 PowerShell 语法解析；
 * 不启动长期测试服务、不修改防火墙、不生成证书、不构建安装包、不访问网络。
 */

const projectRoot = resolve(import.meta.dirname, "..");
const root = await mkdtemp(join(tmpdir(), "evideo-verify-u5-l1-"));
const serviceDirectory = join(projectRoot, "product", "apps", "licenseServer");
const deployDirectory = join(serviceDirectory, "deploy", "internal-test");
const syntheticLanIp = "192.168.10.20";
const syntheticInternalTestUrl = `https://${syntheticLanIp}:8443`;

const { loadConfig, resolveLicenseDataDirectory, assertInternalTestRuntime } = await import("../product/apps/licenseServer/src/config.ts");
const {
  validateLicenseServiceConfig,
  parseLicenseServiceConfigText,
} = await import("../product/packages/assets/licenseServiceConfig.ts");
const {
  resolveLicenseServiceConfig,
  releaseLicenseServiceConfigPolicy,
} = await import("../product/apps/desktop/src/license/licenseConfig.ts");
const {
  resolveLicenseServiceBuildSelection,
  licenseServiceDistributionLabel,
  writeLicenseServiceConfig,
  readLicenseServiceConfigForPackaging,
} = await import("../product/apps/desktop/scripts/licenseServiceBuild.ts");

afterAll(async () => {
  const resolvedRoot = resolve(root);
  if (!resolvedRoot.startsWith(`${resolve(tmpdir())}${sep}`) || !resolvedRoot.includes("evideo-verify-")) {
    throw new Error("测试清理路径越界");
  }
  await rm(resolvedRoot, { recursive: true, force: true });
});

function expectConfigError(run: () => unknown, code: string) {
  assert.throws(run, (error: unknown) => {
    return Boolean(error && typeof error === "object" && "code" in error && (error as { code?: unknown }).code === code);
  });
}

async function assertPowerShellSyntax(relativeFiles: readonly string[]) {
  const absoluteFiles = relativeFiles.map(file => join(projectRoot, file));
  const script = [
    "$ErrorActionPreference = 'Stop'",
    `$files = @(${absoluteFiles.map(file => `'${file.replaceAll("'", "''")}'`).join(", ")})`,
    "foreach ($file in $files) {",
    "  $tokens = $null",
    "  $errors = $null",
    "  [System.Management.Automation.Language.Parser]::ParseFile($file, [ref]$tokens, [ref]$errors) | Out-Null",
    "  if ($errors -and $errors.Count -gt 0) {",
    "    $errors | ForEach-Object { Write-Output ($file + ': ' + $_.Message) }",
    "    exit 1",
    "  }",
    "}",
    "Write-Output 'POWERSHELL_SYNTAX_OK'",
  ].join("\n");
  const scriptPath = join(root, `parse-${randomBytes(6).toString("hex")}.ps1`);
  await writeFile(scriptPath, script, "utf8");
  const result = Bun.spawnSync(
    ["powershell.exe", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", scriptPath],
    { windowsHide: true, stdout: "pipe", stderr: "pipe" },
  );
  const stdout = new TextDecoder().decode(result.stdout);
  const stderr = new TextDecoder().decode(result.stderr);
  assert.equal(result.exitCode, 0, `${stdout}\n${stderr}`);
  assert.match(stdout, /POWERSHELL_SYNTAX_OK/u);
}

test("U5-L1 WP2 internal-test 配置显式隔离：回环 127.0.0.1:8092、独立绝对数据目录、管理员凭据仍必填", () => {
  const dataDirectory = join(root, "internal-test-data");
  const adminToken = randomBytes(32).toString("hex");
  const config = loadConfig({
    EV_LICENSE_ENVIRONMENT: "internal-test",
    EV_LICENSE_ADMIN_TOKEN: adminToken,
  }, dataDirectory);
  assert.equal(config.environment, "internal-test");
  assert.equal(config.host, "127.0.0.1");
  assert.equal(config.port, 8092);
  assert.equal(config.dataDirectory, resolve(dataDirectory));
  assert.equal(config.adminToken, adminToken);

  for (const host of ["0.0.0.0", "192.168.10.20", "::"]) {
    assert.throws(
      () => loadConfig({ EV_LICENSE_ENVIRONMENT: "internal-test", EV_LICENSE_HOST: host, EV_LICENSE_ADMIN_TOKEN: adminToken }, dataDirectory),
      /只允许监听 127\.0\.0\.1/u,
    );
  }
  assert.throws(
    () => loadConfig({ EV_LICENSE_ENVIRONMENT: "internal-test", EV_LICENSE_PORT: "18092", EV_LICENSE_ADMIN_TOKEN: adminToken }, dataDirectory),
    /只允许监听 8092/u,
  );
  assert.throws(
    () => loadConfig({ EV_LICENSE_ENVIRONMENT: "internal-test", EV_LICENSE_ADMIN_TOKEN: adminToken }, join(projectRoot, "product", "apps", "licenseServer", "data")),
    /不得位于仓库内/u,
  );
  if (process.env.LOCALAPPDATA) {
    assert.throws(
      () => loadConfig({
        EV_LICENSE_ENVIRONMENT: "internal-test",
        EV_LICENSE_ADMIN_TOKEN: adminToken,
        LOCALAPPDATA: process.env.LOCALAPPDATA,
      }, join(process.env.LOCALAPPDATA!, "eVideoV2", "license-test")),
      /不得位于 eVideo 用户数据目录内/u,
    );
  }
  assert.throws(
    () => loadConfig({ EV_LICENSE_ENVIRONMENT: "unknown", EV_LICENSE_ADMIN_TOKEN: adminToken }, dataDirectory),
    /授权服务配置无效/u,
  );
  assert.throws(
    () => loadConfig({ EV_LICENSE_ENVIRONMENT: "internal-test" }, dataDirectory),
    /授权服务配置无效/u,
  );

  assert.throws(
    () => resolveLicenseDataDirectory({ EV_LICENSE_ENVIRONMENT: "internal-test" }, serviceDirectory),
    /必须显式设置 EV_LICENSE_DATA_DIR/u,
  );
  assert.throws(
    () => resolveLicenseDataDirectory({
      EV_LICENSE_ENVIRONMENT: "internal-test",
      EV_LICENSE_DATA_DIR: join(projectRoot, "product", "apps", "licenseServer", "data"),
    }, serviceDirectory),
    /不得位于仓库内/u,
  );
  assert.equal(
    resolveLicenseDataDirectory({ EV_LICENSE_ENVIRONMENT: "internal-test", EV_LICENSE_DATA_DIR: dataDirectory }, serviceDirectory),
    resolve(dataDirectory),
  );
  assert.throws(
    () => assertInternalTestRuntime({ EV_LICENSE_ENVIRONMENT: "internal-test", EV_LICENSE_HOST: "0.0.0.0" }, dataDirectory),
    /只允许监听 127\.0\.0\.1/u,
  );

  // 默认/生产配置保持既有行为，不把 internal-test 约束扩散到其他实例。
  const defaultConfig = loadConfig({ EV_LICENSE_ADMIN_TOKEN: adminToken }, join(root, "default-data"));
  assert.equal(defaultConfig.environment, "production");
  assert.equal(defaultConfig.host, "127.0.0.1");
  assert.equal(defaultConfig.port, 8092);
  const customPort = loadConfig({ EV_LICENSE_ADMIN_TOKEN: adminToken, EV_LICENSE_PORT: "18092" }, join(root, "custom-port"));
  assert.equal(customPort.port, 18092);
});

test("U5-L1 WP6 Desktop 配置只接受已确认 RFC1918 LAN IPv4 + 显式 HTTPS 测试端口，禁止回环/公网/域名/8092/路径", async () => {
  const templatePath = join(projectRoot, "product", "apps", "desktop", "resources", "licenseService.internal-test.template.json");
  const template = await readFile(templatePath, "utf8");
  assert.equal(template.includes("http"), false);
  assert.equal(template.includes("evat_"), false);
  assert.equal(template.includes("evrt_"), false);
  assert.equal(JSON.parse(template).environment, "internal-test");
  expectConfigError(
    () => parseLicenseServiceConfigText(template, { expectedEnvironment: "internal-test" }),
    "LICENSE_CONFIG_URL",
  );

  const valid = {
    schemaVersion: 1,
    environment: "internal-test",
    serviceUrl: syntheticInternalTestUrl,
    verifyIntervalSeconds: 300,
  };
  const accepted = validateLicenseServiceConfig(valid, { expectedEnvironment: "internal-test" });
  assert.equal(accepted.environment, "internal-test");
  assert.equal(accepted.serviceUrl, syntheticInternalTestUrl);
  for (const serviceUrl of ["https://10.20.30.40:9443", "https://172.31.10.20:8443", "https://192.168.10.20:65535"]) {
    assert.equal(validateLicenseServiceConfig({ ...valid, serviceUrl }).serviceUrl, serviceUrl);
  }

  const cases: Array<[string, string]> = [
    ["http://192.168.10.20:8443", "LICENSE_CONFIG_URL_PROTOCOL"],
    ["https://localhost:8443", "LICENSE_CONFIG_URL_INTERNAL_TEST_LAN"],
    ["https://127.0.0.1:8443", "LICENSE_CONFIG_URL_INTERNAL_TEST_LAN"],
    ["https://8.8.8.8:8443", "LICENSE_CONFIG_URL_INTERNAL_TEST_LAN"],
    ["https://license.internal-test.invalid:8443", "LICENSE_CONFIG_URL_INTERNAL_TEST_LAN"],
    ["https://192.168.10.20", "LICENSE_CONFIG_URL_INTERNAL_TEST_PORT"],
    ["https://192.168.10.20:443", "LICENSE_CONFIG_URL_INTERNAL_TEST_PORT"],
    ["https://192.168.10.20:8092", "LICENSE_CONFIG_URL_INTERNAL_TEST_PORT"],
    ["https://192.168.10.20:8443/base", "LICENSE_CONFIG_URL_INTERNAL_TEST_PATH"],
    ["https://192.168.10.20:8443?x=1", "LICENSE_CONFIG_URL_QUERY"],
    ["https://user:pass@192.168.10.20:8443", "LICENSE_CONFIG_URL_CREDENTIALS"],
  ];
  for (const [serviceUrl, code] of cases) {
    expectConfigError(() => validateLicenseServiceConfig({ ...valid, serviceUrl }), code);
  }
  expectConfigError(
    () => validateLicenseServiceConfig({ ...valid, serviceUrl: "https://127.0.0.1:8443" }, { allowTestServiceUrl: true }),
    "LICENSE_CONFIG_URL_INTERNAL_TEST_LAN",
  );
  expectConfigError(
    () => validateLicenseServiceConfig({ ...valid, environment: "isolated" }, { expectedEnvironment: "internal-test" }),
    "LICENSE_CONFIG_ENVIRONMENT_MISMATCH",
  );
  expectConfigError(
    () => validateLicenseServiceConfig({ ...valid, adminToken: "synthetic-not-a-real-secret" }),
    "LICENSE_CONFIG_SECRET_FIELD",
  );
});

test("U5-L1 WP6 internal-test 发布策略忽略运行时授权地址覆盖，构建记录标识为 V2.0.0 Internal Test Build", async () => {
  const configPath = join(root, "internal-test-licenseService.json");
  await writeFile(configPath, `${JSON.stringify({
    schemaVersion: 1,
    environment: "internal-test",
    serviceUrl: syntheticInternalTestUrl,
    verifyIntervalSeconds: 300,
  }, null, 2)}\n`);
  const hostileEnv = {
    EV_LICENSE_SERVICE_URL: "http://127.0.0.1:18092",
    EV_LICENSE_VERIFY_INTERVAL_SECONDS: "5",
  };
  const release = resolveLicenseServiceConfig({
    env: hostileEnv,
    configFilePaths: [configPath],
    policy: releaseLicenseServiceConfigPolicy("internal-test"),
  });
  assert.equal(release.source, "packaged");
  assert.equal(release.baseUrl, syntheticInternalTestUrl);
  assert.equal(release.verifyIntervalMs, 300_000);

  const mismatched = resolveLicenseServiceConfig({
    env: hostileEnv,
    configFilePaths: [configPath],
    policy: releaseLicenseServiceConfigPolicy("production"),
  });
  assert.equal(mismatched.baseUrl, null);
  assert.equal(mismatched.source, "unconfigured");

  const selection = resolveLicenseServiceBuildSelection([
    "--profile", "v2",
    "--license-environment", "internal-test",
    "--license-service-url", syntheticInternalTestUrl,
  ]);
  assert.deepEqual(selection.remainingArgs, ["--profile", "v2"]);
  assert.equal(selection.config.environment, "internal-test");
  assert.equal(selection.config.serviceUrl, syntheticInternalTestUrl);
  assert.equal(licenseServiceDistributionLabel("internal-test", "2.0.0"), "V2.0.0 Internal Test Build");
  assert.equal(licenseServiceDistributionLabel("production", "2.0.0"), null);
  assert.equal(licenseServiceDistributionLabel("isolated", "2.0.0"), null);
  assert.throws(
    () => resolveLicenseServiceBuildSelection([
      "--profile", "v2",
      "--license-environment", "internal-test",
      "--license-service-url", "https://127.0.0.1:8443",
    ]),
    /内部测试授权服务地址无效/u,
  );

  const temporaryProject = await mkdtemp(join(root, "project-"));
  const writtenPath = writeLicenseServiceConfig(temporaryProject, selection.config);
  assert.ok(writtenPath.startsWith(temporaryProject));
  assert.deepEqual(readLicenseServiceConfigForPackaging(temporaryProject, "internal-test"), selection.config);
  assert.throws(() => readLicenseServiceConfigForPackaging(temporaryProject, "production"), /不一致/u);

  const packageWindowsSource = await readFile(join(projectRoot, "product", "apps", "desktop", "scripts", "packageWindows.ts"), "utf8");
  assert.match(packageWindowsSource, /licenseServiceDistributionLabel\(licenseServiceConfig\.environment, releaseIdentity\.version\)/u);
  assert.match(packageWindowsSource, /\.\.\.\(distributionLabel \? \{[\s\S]*?distributionLabel,/u);

  const configUrl = new URL("../product/electrobun.config.ts", import.meta.url).href;
  const child = Bun.spawn([
    process.execPath,
    "-e",
    `const c=(await import(${JSON.stringify(configUrl)})).default; console.log(JSON.stringify({define:c.build.bun.define}));`,
  ], {
    cwd: join(projectRoot, "product"),
    env: {
      ...process.env,
      EVIDEO_DESKTOP_BUILD_MODE: "package",
      EVIDEO_LICENSE_CONFIG_ENVIRONMENT: "internal-test",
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
  const packaged = JSON.parse(stdout.trim()) as { define: Record<string, string> };
  assert.equal(packaged.define.__EVIDEO_LICENSE_CONFIG_ENVIRONMENT__, JSON.stringify("internal-test"));
});

test("U5-L1 WP3 反代白名单与 License Server 实际路由/方法一一对应，管理 API 与 health 不经代理暴露", async () => {
  const template = await readFile(join(serviceDirectory, "deploy", "nginxRateLimit.txt"), "utf8");
  const authSource = await readFile(join(serviceDirectory, "src", "routes", "auth.ts"), "utf8");
  const deviceSource = await readFile(join(serviceDirectory, "src", "routes", "devices.ts"), "utf8");
  const appSource = await readFile(join(serviceDirectory, "src", "app.ts"), "utf8");
  const expected = [
    ["/api/license/auth/login", "POST", /router\.post\("\/login"/u, authSource],
    ["/api/license/auth/verify", "GET", /router\.get\("\/verify"/u, authSource],
    ["/api/license/auth/refresh", "POST", /router\.post\("\/refresh"/u, authSource],
    ["/api/license/auth/logout", "POST", /router\.post\("\/logout"/u, authSource],
    ["/api/license/devices", "GET", /router\.get\("\/"/u, deviceSource],
    ["/api/license/devices/revoke", "POST", /router\.post\("\/revoke"/u, deviceSource],
  ] as const;
  for (const [path, method, routePattern, source] of expected) {
    assert.match(source, routePattern, `License Server 实际路由缺失：${path}`);
    const blockPattern = new RegExp(
      `location = ${path.replaceAll("/", "\\/")} \\{[\\s\\S]*?limit_except ${method} \\{ deny all; \\}[\\s\\S]*?proxy_pass http:\\/\\/127\\.0\\.0\\.1:8092;`,
      "u",
    );
    assert.match(template, blockPattern, `反代缺少精确白名单：${method} ${path}`);
  }
  assert.match(appSource, /app\.use\("\/api\/license\/admin", createAdminRoutes\(context\)\);/u);
  assert.equal(template.includes("location /api/license/"), false);
  assert.equal(template.includes("/api/license/admin"), false);
  assert.equal(template.includes("location = /api/license/health"), false);
  assert.match(template, /listen <OWNER_LAN_IP>:<HTTPS_PORT> ssl;/u);
  assert.equal(/listen\s+(?:0\.0\.0\.0|\[::\]|\*):/u.test(template), false);
  assert.match(template, /location \/ \{\s*return 404;\s*\}/u);
  assert.equal((template.match(/proxy_pass http:\/\/127\.0\.0\.1:8092;/gu) ?? []).length, expected.length);
  const directives = template.split(/\r?\n/u).filter(line => !line.trimStart().startsWith("#")).join("\n");
  assert.equal(directives.includes("$http_x_forwarded_for"), false);
  assert.equal(directives.includes("real_ip_header"), false);
  assert.match(template, /limit_req_zone \$binary_remote_addr zone=evideo_license_login:/u);
  assert.match(template, /limit_conn_zone \$binary_remote_addr zone=evideo_license_conn:/u);
  assert.match(template, /proxy_set_header X-Forwarded-For "";/u);
  assert.match(template, /ssl_protocols TLSv1\.2 TLSv1\.3;/u);
  assert.match(template, /NOT validated against a live nginx instance and NOT deployed/u);
});

test("U5-L1 WP2/WP4/WP5 所有 PowerShell 部署脚本通过语法解析，且不包含跳过 TLS 或自动生成证书逻辑", async () => {
  const files = (await readdir(deployDirectory)).filter(name => name.endsWith(".ps1")).sort();
  assert.equal(files.length, 7);
  await assertPowerShellSyntax(files.map(name => `product/apps/licenseServer/deploy/internal-test/${name}`));

  const manage = await readFile(join(deployDirectory, "Manage-InternalTestLicenseServer.ps1"), "utf8");
  assert.match(manage, /\$internalTestHost = "127\.0\.0\.1"/u);
  assert.match(manage, /\$internalTestPort = 8092/u);
  assert.match(manage, /EV_LICENSE_ENVIRONMENT = "internal-test"/u);
  assert.match(manage, /EV_LICENSE_HOST = \$internalTestHost/u);
  assert.match(manage, /EV_LICENSE_PORT = \[string\]\$internalTestPort/u);
  assert.match(manage, /Read-Host -AsSecureString/u);
  assert.match(manage, /packageManager/u);
  assert.match(manage, /Start-Process -FilePath \$bun\.Path .* -WindowStyle Hidden/u);
  assert.equal(manage.includes("EV_LICENSE_LOGIN_RATE_LIMIT"), false);
  assert.equal(manage.includes("EV_LICENSE_LOGIN_RATE_WINDOW_SECONDS"), false);
  assert.equal(manage.includes("0.0.0.0"), false);
  assert.equal(manage.includes("[string]$AdminToken"), false);
  const recordStart = manage.indexOf("$record = [ordered]@{");
  const recordEnd = manage.indexOf("}", recordStart);
  assert.ok(recordStart > 0 && recordEnd > recordStart);
  assert.equal(manage.slice(recordStart, recordEnd).includes("ADMIN_TOKEN"), false);

  const cert = await readFile(join(deployDirectory, "Test-InternalTestCertificate.ps1"), "utf8");
  const tls = await readFile(join(deployDirectory, "Test-InternalTestTlsEndpoint.ps1"), "utf8");
  for (const source of [cert, tls]) {
    assert.equal(/SkipCertificateCheck|ServerCertificateValidationCallback|RemoteCertificateValidationCallback|rejectUnauthorized\s*=\s*false/iu.test(source), false);
    assert.equal(/New-SelfSignedCertificate|openssl\s+req|openssl\s+genrsa|openssl\s+genpkey/iu.test(source), false);
  }
  assert.match(cert, /2\.5\.29\.17/u);
  assert.match(cert, /NotBefore/u);
  assert.match(cert, /NotAfter/u);
  assert.match(cert, /1\.3\.6\.1\.5\.5\.7\.3\.1/u);
  assert.match(cert, /Test-PrivateKeyAcl/u);
  assert.match(cert, /CustomRootTrust/u);
  assert.match(cert, /TrustedRootPath/u);
  assert.match(tls, /AuthenticateAsClient\(\$address\.ToString\(\)\)/u);
  assert.match(tls, /system-default/u);
});

test("U5-L1 WP5 防火墙脚本只创建/撤销精确命名的窄规则，拒绝 8092、Public/Any 和宽网段", async () => {
  const common = await readFile(join(deployDirectory, "InternalTestFirewallCommon.ps1"), "utf8");
  const add = await readFile(join(deployDirectory, "Add-InternalTestFirewallRule.ps1"), "utf8");
  const inspect = await readFile(join(deployDirectory, "Get-InternalTestFirewallRule.ps1"), "utf8");
  const remove = await readFile(join(deployDirectory, "Remove-InternalTestFirewallRule.ps1"), "utf8");

  assert.match(common, /\$script:EvideoFirewallRuleName = "eVideo V2 Internal Test License HTTPS"/u);
  assert.match(common, /\$script:EvideoFirewallRuleGroup = "eVideo V2 Internal Test"/u);
  assert.match(common, /\$prefix -lt 24 -or \$prefix -gt 32/u);
  assert.match(common, /\$Port -eq 8092/u);
  assert.match(common, /Public and Any are rejected/u);
  assert.match(common, /\$part -notin @\("Domain", "Private"\)/u);
  assert.match(common, /Assert-EvideoFirewallRuleMatches/u);
  assert.match(common, /EdgeTraversalPolicy/u);
  assert.match(common, /-notlike "\*U5-L1\*"/u);

  assert.match(add, /SupportsShouldProcess = \$true, ConfirmImpact = "High"/u);
  assert.match(add, /New-NetFirewallRule/u);
  assert.match(add, /-Direction Inbound/u);
  assert.match(add, /-Action Allow/u);
  assert.match(add, /-Protocol TCP/u);
  assert.match(add, /-LocalAddress \$lanAddress/u);
  assert.match(add, /-LocalPort \$httpsPort/u);
  assert.match(add, /-RemoteAddress \$cidr/u);
  assert.match(add, /-Profile \$normalizedProfile/u);
  assert.match(add, /-EdgeTraversalPolicy Block/u);
  assert.match(add, /if \(\$existing\.Count -gt 0\)/u);
  for (const source of [add, remove]) {
    assert.equal(source.includes("-RemoteAddress Any"), false);
    assert.equal(source.includes("-Profile Any"), false);
    assert.equal(source.includes("0.0.0.0/0"), false);
    assert.equal(source.includes("-LocalPort 8092"), false);
    assert.equal(source.includes("-RemoteAddress *"), false);
  }

  assert.match(inspect, /Get-EvideoFirewallRules/u);
  assert.match(inspect, /compliant = \$compliant/u);
  assert.match(remove, /SupportsShouldProcess = \$true, ConfirmImpact = "High"/u);
  assert.match(remove, /Assert-EvideoFirewallRuleMatches/u);
  assert.match(remove, /Remove-NetFirewallRule -Name \$rules\[0\]\.Name/u);
  assert.equal(remove.includes("Remove-NetFirewallRule -DisplayName"), false);
  assert.equal(remove.includes("Remove-NetFirewallRule -Name *"), false);
});

test("U5-L1 负责人输入模板与部署模板不含真实 IP、秘密、私钥或管理员凭据", async () => {
  const ownerInputs = JSON.parse(await readFile(join(deployDirectory, "owner-inputs.template.json"), "utf8")) as Record<string, unknown>;
  assert.equal(ownerInputs.status, "TEMPLATE_NOT_CONFIRMED");
  assert.equal(ownerInputs.httpsPort, 8443);
  assert.match(String(ownerInputs.lanIp), /^<OWNER_CONFIRMED_/u);
  assert.match(String(ownerInputs.finalPackageServiceUrl), /^<ONLY_AFTER_/u);
  assert.equal(String(ownerInputs.adminCredentialSource), "RUNTIME_SECURE_INPUT_NOT_THIS_FILE");

  const files = [
    "owner-inputs.template.json",
    "Manage-InternalTestLicenseServer.ps1",
    "InternalTestFirewallCommon.ps1",
    "Add-InternalTestFirewallRule.ps1",
    "Get-InternalTestFirewallRule.ps1",
    "Remove-InternalTestFirewallRule.ps1",
    "Test-InternalTestCertificate.ps1",
    "Test-InternalTestTlsEndpoint.ps1",
  ];
  for (const file of files) {
    const source = await readFile(join(deployDirectory, file), "utf8");
    assert.equal(/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/u.test(source), false, `${file} 不得包含私钥`);
    assert.equal(/evat_[A-Za-z0-9_-]{20,}|evrt_[A-Za-z0-9_-]{20,}/u.test(source), false, `${file} 不得包含令牌`);
    assert.equal(
      /\b(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})\b/u.test(source),
      false,
      `${file} 不得预置真实 LAN IP`,
    );
  }
});

test("U5-L1 文档已收口 U5-L 与 U5-P 路线、状态和未执行边界", async () => {
  const plan = await readFile(join(projectRoot, "docs", "roadmap", "eVideoV2ImplementationPlan.md"), "utf8");
  const roadmap = await readFile(join(projectRoot, "docs", "product", "eVideoV2ProductStrategyAndRoadmap.md"), "utf8");
  const report = await readFile(join(projectRoot, "docs", "archive", "v2", "eVideoV2U5DeploymentReadinessReport.md"), "utf8");
  const guide = await readFile(join(projectRoot, "docs", "archive", "v2", "eVideoV2U5L1InternalTestLicenseOperations.md"), "utf8");
  const status = "EVIDEO_V2_U5_L1_INTERNAL_TEST_LICENSE_READINESS_COMPLETE_PENDING_OWNER_ACCEPTANCE";
  for (const document of [plan, roadmap, report, guide]) {
    assert.ok(document.includes(status), "缺少 U5-L1 最终状态");
    for (const item of ["U5-L1", "U5-L2", "U5-L3", "U5-L4", "U5-L5", "U5-P1", "U5-P2", "U5-P3"]) {
      assert.ok(document.includes(item), `缺少路线项 ${item}`);
    }
    assert.ok(document.includes("未执行") || document.includes("未实际执行"), "必须标明未执行边界");
  }
  assert.match(report, /管理 API/u);
  assert.match(report, /V2\.0\.0 Internal Test Build/u);
  assert.match(guide, /\[ \] 未执行/u);
  assert.match(guide, /不自动启动 U5-L2/u);
});
