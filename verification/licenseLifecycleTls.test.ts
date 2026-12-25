import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";

import { allocateLoopbackPort, generateTestCertificates } from "./licenseTlsTestKit.ts";

/**
 * EVIDEO-V2-U5-L3A（D-RR-23）：internal-test 生命周期脚本（Manage-InternalTestLicenseServer.ps1）扩展验证。
 * 只使用系统临时目录、一次性自建测试 CA/证书、回环地址 127.0.0.1 上的随机高位端口；
 * 不监听 LAN 地址、不触碰受保护实例 PID 9544 / 127.0.0.1:8092（只读观察）、不创建真实账号、不改防火墙。
 */

const projectRoot = resolve(import.meta.dirname, "..");
const root = await mkdtemp(join(tmpdir(), "evideo-verify-u5-l3a-lifecycle-"));
const deployDirectory = join(projectRoot, "toonflow", "apps", "licenseServer", "deploy", "internal-test");
const manageScript = join(deployDirectory, "Manage-InternalTestLicenseServer.ps1");
const indexScript = join(projectRoot, "toonflow", "apps", "licenseServer", "src", "index.ts");
const tlsKit = await generateTestCertificates(join(root, "tls"));
const adminToken = randomBytes(32).toString("hex");
const harnessPath = join(root, "manage-harness.ps1");

const protectedPid = 9544;
const protectedPort = 8092;

const harnessSource = [
  "param([string]$Manage, [string]$ArgsFile, [string]$ResultFile, [string]$WorkDir)",
  "$ErrorActionPreference = \"Stop\"",
  "$extra = @()",
  "if (Test-Path -LiteralPath $ArgsFile) {",
  "    $parsed = Get-Content -LiteralPath $ArgsFile -Raw | ConvertFrom-Json",
  "    foreach ($item in $parsed) { $extra += [string]$item }",
  "}",
  "function Read-SharedText {",
  "    param([string]$Path)",
  "    if (-not (Test-Path -LiteralPath $Path)) { return \"\" }",
  "    $stream = [System.IO.File]::Open($Path, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)",
  "    try {",
  "        $reader = New-Object System.IO.StreamReader($stream)",
  "        try { return $reader.ReadToEnd() } finally { $reader.Dispose() }",
  "    } finally { $stream.Dispose() }",
  "}",
  "$stamp = [guid]::NewGuid().ToString(\"N\")",
  "$outFile = Join-Path $WorkDir (\"manage-\" + $stamp + \".stdout.txt\")",
  "$errFile = Join-Path $WorkDir (\"manage-\" + $stamp + \".stderr.txt\")",
  "$argList = @(\"-NoProfile\", \"-ExecutionPolicy\", \"Bypass\", \"-File\", $Manage) + $extra",
  "$process = Start-Process -FilePath \"powershell.exe\" -ArgumentList $argList -WindowStyle Hidden -RedirectStandardOutput $outFile -RedirectStandardError $errFile -PassThru",
  "$null = $process.Handle",
  "if (-not $process.WaitForExit(180000)) { try { $process.Kill() } catch { }; $code = -1 } else { $code = $process.ExitCode }",
  "$text = Read-SharedText -Path $outFile",
  "$errText = Read-SharedText -Path $errFile",
  "[System.IO.File]::WriteAllText($ResultFile, ([ordered]@{ exitCode = $code; text = $text; stderr = $errText } | ConvertTo-Json -Compress), (New-Object System.Text.UTF8Encoding($false)))",
  "exit 0",
].join("\n");

await writeFile(harnessPath, harnessSource, "utf8");

interface ManageResult {
  exitCode: number;
  text: string;
  stderr: string;
}

let invocationCounter = 0;

async function runManage(args: string[]): Promise<ManageResult> {
  const id = ++invocationCounter;
  const argsFile = join(root, `args-${id}.json`);
  const resultFile = join(root, `result-${id}.json`);
  await writeFile(argsFile, JSON.stringify(args), "utf8");
  // 注意：Start 会派生常驻授权服务，后者会继承父进程的标准输出管道；这里不读取管道，
  // 只等待包装脚本退出并从结果文件取回退出码与文本（与 U5-L2 证据 harness 同一处理方式）。
  const child = Bun.spawn(
    ["powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", harnessPath, "-Manage", manageScript, "-ArgsFile", argsFile, "-ResultFile", resultFile, "-WorkDir", root],
    { windowsHide: true, stdout: "ignore", stderr: "ignore", env: { ...process.env, EV_LICENSE_ADMIN_TOKEN: adminToken } },
  );
  const exitCode = await child.exited;
  assert.equal(exitCode, 0, `生命周期测试包装脚本失败（exit ${exitCode}）`);
  const parsed = JSON.parse(await readFile(resultFile, "utf8")) as ManageResult;
  return parsed;
}

async function describeProtectedInstance(): Promise<{ present: boolean; startTime?: string; listeners?: string[] }> {
  const command = [
    `$p = Get-Process -Id ${protectedPid} -ErrorAction SilentlyContinue`,
    "if (-not $p) { @{ present = $false } | ConvertTo-Json -Compress; exit 0 }",
    `$listeners = @(Get-NetTCPConnection -State Listen -LocalPort ${protectedPort} -ErrorAction SilentlyContinue | Where-Object { $_.OwningProcess -eq ${protectedPid} } | ForEach-Object { [string]$_.LocalAddress } | Sort-Object)`,
    "@{ present = $true; startTime = $p.StartTime.ToUniversalTime().ToString('o'); listeners = $listeners } | ConvertTo-Json -Compress",
  ].join("; ");
  const result = Bun.spawnSync(["powershell.exe", "-NoProfile", "-Command", command], { windowsHide: true, stdout: "pipe", stderr: "pipe" });
  assert.equal(result.exitCode, 0, new TextDecoder().decode(result.stderr));
  const text = new TextDecoder().decode(result.stdout).trim();
  const parsed = JSON.parse(text) as { present: boolean; startTime?: string; listeners?: string[] | string };
  return {
    present: parsed.present,
    ...(parsed.startTime ? { startTime: parsed.startTime } : {}),
    ...(parsed.listeners === undefined ? {} : { listeners: Array.isArray(parsed.listeners) ? parsed.listeners : [String(parsed.listeners)] }),
  };
}

async function waitForPortReleased(port: number): Promise<void> {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    const probe = Bun.spawnSync(
      ["powershell.exe", "-NoProfile", "-Command", `@(Get-NetTCPConnection -State Listen -LocalPort ${port} -ErrorAction SilentlyContinue).Count`],
      { windowsHide: true, stdout: "pipe", stderr: "pipe" },
    );
    const count = Number(new TextDecoder().decode(probe.stdout).trim() || "0");
    if (count === 0) return;
    await Bun.sleep(200);
  }
  throw new Error(`端口 ${port} 未在超时前释放`);
}

afterAll(async () => {
  const resolvedRoot = resolve(root);
  if (!resolvedRoot.startsWith(`${resolve(tmpdir())}${sep}`) || !resolvedRoot.includes("evideo-verify-")) {
    throw new Error("测试清理路径越界");
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    Bun.gc(true);
    await Bun.sleep(50);
    try {
      await rm(resolvedRoot, { recursive: true, force: true });
      return;
    } catch (error) {
      if (attempt === 4) throw error;
    }
  }
});

test("U5-L3A 生命周期脚本：新增监听地址/端口/证书/私钥参数与 TLS 环境变量，不按进程名终止进程", async () => {
  const source = await readFile(manageScript, "utf8");
  for (const token of [
    "[string]$ListenAddress",
    "[int]$ListenPort = 0",
    "[string]$CertificatePath",
    "[string]$PrivateKeyPath",
    "[string]$TrustedRootCertificatePath",
    "EV_LICENSE_TLS_CERT_FILE",
    "EV_LICENSE_TLS_KEY_FILE",
    "TLS mode requires -ListenAddress, -ListenPort, -CertificatePath and -PrivateKeyPath together.",
    "ListenAddress must be 127.0.0.1 or an RFC1918 private IPv4 literal",
    "ListenPort must be between 1024 and 65535 in TLS mode.",
    "ListenPort must not be 8092",
    "must be outside the repository",
    "must not be a symbolic link or junction",
    "must be a regular file",
    "refusing to disturb another service",
    "mode = $listen.mode",
    "tls = [bool]$listen.tls",
    "listenerMatchesExpected = $listener.matches",
    "Listen parameters do not match the running instance recorded in the PID file.",
  ]) {
    assert.ok(source.includes(token), `生命周期脚本缺少：${token}`);
  }
  // 只按 PID 文件记录并校验身份后终止，不按宽泛进程名匹配。
  assert.equal(/Stop-Process\s+-Name/u.test(source), false);
  assert.equal(/Get-Process\s+-Name/u.test(source), false);
  assert.equal(/taskkill/iu.test(source), false);
  assert.match(source, /Stop-Process -Id \$running\.Process\.Id -Force/u);
  // 不默认复用 8092 作为 TLS 端口，不包含通配符绑定示例。
  assert.equal(source.includes("0.0.0.0"), false);
  assert.equal(source.includes("[string]$AdminToken"), false);
  assert.equal(source.includes("EV_LICENSE_LOGIN_RATE_LIMIT"), false);
  assert.equal(/SkipCertificateCheck|ServerCertificateValidationCallback|RemoteCertificateValidationCallback|rejectUnauthorized\s*=\s*false|--insecure|-k\b/iu.test(source), false);
  assert.equal(/New-SelfSignedCertificate|openssl\s+req/iu.test(source), false);

  // PowerShell 语法解析（Windows PowerShell 5.1）。
  const parseScript = join(root, "parse.ps1");
  await writeFile(parseScript, [
    "$ErrorActionPreference = 'Stop'",
    "$tokens = $null; $errors = $null",
    `[System.Management.Automation.Language.Parser]::ParseFile('${manageScript.replaceAll("'", "''")}', [ref]$tokens, [ref]$errors) | Out-Null`,
    "if ($errors -and $errors.Count -gt 0) { $errors | ForEach-Object { Write-Output $_.Message }; exit 1 }",
    "Write-Output 'POWERSHELL_SYNTAX_OK'",
  ].join("\n"), "utf8");
  const parsed = Bun.spawnSync(["powershell.exe", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", parseScript], { windowsHide: true, stdout: "pipe", stderr: "pipe" });
  const parseOut = new TextDecoder().decode(parsed.stdout);
  assert.equal(parsed.exitCode, 0, `${parseOut}\n${new TextDecoder().decode(parsed.stderr)}`);
  assert.match(parseOut, /POWERSHELL_SYNTAX_OK/u);
});

test("U5-L3A 生命周期：TLS 模式 Start/Status/Health/Stop 行为正确，Stop 不影响受保护 PID 9544", async () => {
  const bunVersion = Bun.spawnSync([process.execPath, "--version"], { windowsHide: true, stdout: "pipe" }).stdout;
  const packageJson = JSON.parse(await readFile(join(projectRoot, "toonflow", "package.json"), "utf8")) as { packageManager: string };
  assert.equal(`bun@${new TextDecoder().decode(bunVersion).trim()}`, packageJson.packageManager, "测试运行时必须是锁定的 bun 版本");

  const protectedBefore = await describeProtectedInstance();
  const dataDirectory = join(root, "lifecycle-data");
  const port = await allocateLoopbackPort();
  assert.notEqual(port, protectedPort);

  const start = await runManage([
    "-Action", "Start",
    "-DataDirectory", dataDirectory,
    "-BunPath", process.execPath,
    "-ListenAddress", "127.0.0.1",
    "-ListenPort", String(port),
    "-CertificatePath", tlsKit.serverCertPath,
    "-PrivateKeyPath", tlsKit.serverKeyPath,
    "-TrustedRootCertificatePath", tlsKit.caCertPath,
  ]);
  assert.equal(start.exitCode, 0, `${start.text}\n${start.stderr}`);
  let serverPid = 0;

  try {
    const started = JSON.parse(start.text);
    assert.equal(started.running, true);
    assert.equal(started.record.mode, "https");
    assert.equal(started.record.tls, true);
    assert.equal(started.record.host, "127.0.0.1");
    assert.equal(started.record.port, port);
    // 输出与 PID 记录不含管理员凭据、证书/私钥路径。
    assert.equal(start.text.includes(adminToken), false);
    assert.equal(start.text.includes(tlsKit.serverKeyPath), false);
    assert.equal(start.text.includes(tlsKit.serverCertPath), false);
    const pidFileText = await readFile(join(dataDirectory, "server.pid.json"), "utf8");
    assert.equal(pidFileText.includes(adminToken), false);
    assert.equal(pidFileText.includes(tlsKit.serverKeyPath), false);
    serverPid = started.record.pid as number;
    assert.notEqual(serverPid, protectedPid);

    // 真实 HTTPS 握手成功、明文 HTTP 失败。
    const healthy = await fetch(`https://127.0.0.1:${port}/api/license/health`, { tls: { ca: tlsKit.caPem } } as any);
    assert.equal(healthy.status, 200);
    await assert.rejects(fetch(`http://127.0.0.1:${port}/api/license/health`));

    const status = await runManage([
      "-Action", "Status", "-DataDirectory", dataDirectory,
      "-TrustedRootCertificatePath", tlsKit.caCertPath,
    ]);
    assert.equal(status.exitCode, 0, `${status.text}\n${status.stderr}`);
    const statusJson = JSON.parse(status.text);
    assert.equal(statusJson.ok, true);
    assert.equal(statusJson.running, true);
    assert.equal(statusJson.health, true);
    assert.equal(statusJson.mode, "https");
    assert.equal(statusJson.tls, true);
    assert.equal(statusJson.listenAddress, "127.0.0.1");
    assert.equal(statusJson.listenPort, port);
    assert.equal(statusJson.listenerMatchesExpected, true);
    assert.deepEqual(statusJson.listenerAddresses, ["127.0.0.1"]);

    const healthAction = await runManage([
      "-Action", "Health", "-DataDirectory", dataDirectory,
      "-TrustedRootCertificatePath", tlsKit.caCertPath,
    ]);
    assert.equal(healthAction.exitCode, 0, `${healthAction.text}\n${healthAction.stderr}`);
    const healthJson = JSON.parse(healthAction.text);
    assert.equal(healthJson.ok, true);
    assert.equal(healthJson.mode, "https");
    assert.equal(healthJson.url, `https://127.0.0.1:${port}/api/license/health`);

    // 未提供受信任根证书且系统未信任测试 CA 时，HTTPS 健康检查必须失败（不跳过证书校验）。
    const untrustedHealth = await runManage(["-Action", "Health", "-DataDirectory", dataDirectory]);
    assert.equal(untrustedHealth.exitCode, 1);
    assert.equal(JSON.parse(untrustedHealth.text).ok, false);

    // 与运行实例记录不一致的监听参数必须明确失败。
    const mismatch = await runManage([
      "-Action", "Status", "-DataDirectory", dataDirectory,
      "-ListenAddress", "127.0.0.1",
      "-ListenPort", String(port + 1),
      "-CertificatePath", tlsKit.serverCertPath,
      "-PrivateKeyPath", tlsKit.serverKeyPath,
      "-TrustedRootCertificatePath", tlsKit.caCertPath,
    ]);
    assert.notEqual(mismatch.exitCode, 0);
    assert.match(mismatch.stderr, /Listen parameters do not match the running instance/u);
  } finally {
    const stop = await runManage(["-Action", "Stop", "-DataDirectory", dataDirectory]);
    assert.equal(stop.exitCode, 0, `${stop.text}\n${stop.stderr}`);
    assert.equal(JSON.parse(stop.text).result.stopped, true);
  }

  await waitForPortReleased(port);
  const stillRunning = Bun.spawnSync(["powershell.exe", "-NoProfile", "-Command", `if (Get-Process -Id ${serverPid} -ErrorAction SilentlyContinue) { 'ALIVE' } else { 'GONE' }`], { windowsHide: true, stdout: "pipe" });
  assert.match(new TextDecoder().decode(stillRunning.stdout), /GONE/u);
  const protectedAfter = await describeProtectedInstance();
  assert.deepEqual(protectedAfter, protectedBefore, "受保护实例 PID 9544 / 127.0.0.1:8092 必须保持不变");
}, 180000);

test("U5-L3A 生命周期：参数缺失、不匹配与不安全路径明确失败，且不触碰受保护实例", async () => {
  const bun = process.execPath;
  const dataDirectory = join(root, "param-failure-data");
  const protectedBefore = await describeProtectedInstance();
  const symlinkPath = join(tlsKit.directory, "server-link.pem");
  await symlink(tlsKit.serverCertPath, symlinkPath);

  const tlsArgs = (overrides: { address?: string; port?: string; cert?: string; key?: string } = {}) => [
    "-Action", "Start",
    "-DataDirectory", dataDirectory,
    "-BunPath", bun,
    "-ListenAddress", overrides.address ?? "127.0.0.1",
    "-ListenPort", overrides.port ?? "18444",
    "-CertificatePath", overrides.cert ?? tlsKit.serverCertPath,
    "-PrivateKeyPath", overrides.key ?? tlsKit.serverKeyPath,
  ];

  const cases: Array<[string, string[], RegExp]> = [
    ["only-address", ["-Action", "Start", "-DataDirectory", dataDirectory, "-BunPath", bun, "-ListenAddress", "127.0.0.1"], /TLS mode requires -ListenAddress, -ListenPort, -CertificatePath and -PrivateKeyPath together/u],
    ["only-port", ["-Action", "Start", "-DataDirectory", dataDirectory, "-BunPath", bun, "-ListenPort", "18444"], /TLS mode requires/u],
    ["wildcard", tlsArgs({ address: "0.0.0.0" }), /ListenAddress must be 127\.0\.0\.1 or an RFC1918 private IPv4 literal/u],
    ["public", tlsArgs({ address: "8.8.8.8" }), /ListenAddress must be 127\.0\.0\.1 or an RFC1918 private IPv4 literal/u],
    ["domain", tlsArgs({ address: "license.internal-test.invalid" }), /ListenAddress must be 127\.0\.0\.1 or an RFC1918 private IPv4 literal/u],
    ["ipv6-wildcard", tlsArgs({ address: "::" }), /ListenAddress must be 127\.0\.0\.1 or an RFC1918 private IPv4 literal/u],
    ["port-8092", tlsArgs({ port: "8092" }), /ListenPort must not be 8092/u],
    ["port-low", tlsArgs({ port: "1023" }), /ListenPort must be between 1024 and 65535 in TLS mode/u],
    ["cert-in-repo", tlsArgs({ cert: join(projectRoot, "toonflow", "apps", "licenseServer", "package.json") }), /CertificatePath must be outside the repository/u],
    ["cert-directory", tlsArgs({ cert: tlsKit.directory }), /CertificatePath does not exist or is not a regular file/u],
    ["cert-symlink", tlsArgs({ cert: symlinkPath }), /CertificatePath must not be a symbolic link or junction/u],
    ["cert-missing", tlsArgs({ cert: join(root, "missing-cert.pem") }), /CertificatePath does not exist or is not a regular file/u],
    ["key-equals-cert", tlsArgs({ key: tlsKit.serverCertPath }), /CertificatePath and PrivateKeyPath must not be the same file/u],
  ];
  for (const [name, args, pattern] of cases) {
    const result = await runManage(args);
    assert.notEqual(result.exitCode, 0, `${name} 应明确失败`);
    assert.match(result.stderr, pattern, `${name} 的失败信息不符合预期：${result.stderr.slice(0, 200)}`);
    assert.equal(result.text.includes(adminToken), false, `${name} 不得输出管理员凭据`);
  }

  // 未提供任何 TLS 参数时保持既有回环 8092 行为；该端口被受保护实例占用时必须拒绝，而不是去干扰它。
  if (protectedBefore.present) {
    const legacy = await runManage(["-Action", "Start", "-DataDirectory", dataDirectory, "-BunPath", bun]);
    assert.notEqual(legacy.exitCode, 0);
    assert.match(legacy.stderr, /already in use; refusing to disturb another service/u);
  }

  const protectedAfter = await describeProtectedInstance();
  assert.deepEqual(protectedAfter, protectedBefore, "失败路径不得影响受保护实例");
}, 180000);

test("U5-L3A 生命周期：伪造指向受保护实例的 PID 文件时 Stop 不会终止它", async () => {
  const protectedBefore = await describeProtectedInstance();
  if (!protectedBefore.present) return; // 仅在存在受保护实例的环境断言
  const dataDirectory = join(root, "forged-pid-data");
  await mkdir(dataDirectory, { recursive: true });
  const pidFile = join(dataDirectory, "server.pid.json");

  // 伪造记录 1：起始时间与命令行都匹配，但记录端口与被保护实例实际监听端口不同 → 不接管。
  await writeFile(pidFile, JSON.stringify({
    schemaVersion: 2,
    pid: protectedPid,
    startedAtUtc: protectedBefore.startTime,
    indexPath: indexScript,
    dataDirectory,
    host: "127.0.0.1",
    port: 18445,
    mode: "https",
    tls: true,
    stdoutLog: "",
    stderrLog: "",
  }), "utf8");
  const stopByPort = await runManage(["-Action", "Stop", "-DataDirectory", dataDirectory]);
  assert.equal(stopByPort.exitCode, 0, stopByPort.stderr);
  assert.equal(JSON.parse(stopByPort.text).result.stopped, false);
  assert.deepEqual(await describeProtectedInstance(), protectedBefore, "端口不匹配的伪造 PID 记录不得终止受保护实例");

  // 伪造记录 2：端口一致但起始时间不同（陈旧 PID 文件）→ 不接管。
  await writeFile(pidFile, JSON.stringify({
    schemaVersion: 1,
    pid: protectedPid,
    startedAtUtc: "2000-01-01T00:00:00.0000000Z",
    indexPath: indexScript,
    dataDirectory,
    host: "127.0.0.1",
    port: protectedPort,
    stdoutLog: "",
    stderrLog: "",
  }), "utf8");
  const stopByStartTime = await runManage(["-Action", "Stop", "-DataDirectory", dataDirectory]);
  assert.equal(stopByStartTime.exitCode, 0, stopByStartTime.stderr);
  assert.equal(JSON.parse(stopByStartTime.text).result.stopped, false);
  assert.deepEqual(await describeProtectedInstance(), protectedBefore, "起始时间不匹配的陈旧 PID 文件不得终止受保护实例");
}, 120000);
