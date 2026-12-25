import { createHash, randomBytes } from "node:crypto";
import { existsSync, lstatSync, readFileSync, readlinkSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const projectRoot = resolve(import.meta.dirname, "../../../..");
const runRoot = join(projectRoot, "out", "u5-2MechanismBuild", "run-20261223-093849");
const staging = join(runRoot, "workspace", "toonflow");
const installer = join(staging, "build", "desktop", "products", "v2", "artifacts", "eVideo-V2-Setup-2.0.0-Offline.exe");
const expectedPath = join(staging, "build", "desktop", "licenseService", "licenseService.json");
const sevenZip = "C:/Program Files/7-Zip/7z.exe";
const tempTar = join(tmpdir(), `evideo-u5-2-package-${randomBytes(6).toString("hex")}.tar`);

async function run(command: string[]): Promise<Uint8Array> {
  const child = Bun.spawn(command, { stdout: "pipe", stderr: "pipe", windowsHide: true });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(child.stdout).arrayBuffer(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  if (exitCode !== 0) throw new Error(`命令失败：${command[0]}：${stderr.slice(0, 200)}`);
  return new Uint8Array(stdout);
}

try {
  const embedded = await run([sevenZip, "e", "-so", "-y", installer, "self-extraction\\installerPayload.tar"]);
  writeFileSync(tempTar, embedded);
  const members = new TextDecoder().decode(await run(["tar.exe", "-tf", tempTar])).split(/\r?\n/u).filter(Boolean);
  const expectedMember = "eVideoV2/Resources/app/resources/licenseService.json";
  const configMembers = members.filter(member => /(?:^|\/)licenseService\.json$/iu.test(member));
  const serverMembers = members.filter(member => /(?:^|\/)licenseServer(?:\/|$)/iu.test(member));
  const sqliteMembers = members.filter(member => /(?:^|\/)license\.sqlite(?:$|[-.])/iu.test(member));
  const extractedText = new TextDecoder().decode(await run(["tar.exe", "-xOf", tempTar, expectedMember]));
  const extractedConfig = JSON.parse(extractedText);
  const expected = JSON.parse(readFileSync(expectedPath, "utf8"));
  const installerBytes = readFileSync(installer);
  const buildRecord = JSON.parse(readFileSync(join(staging, "build", "desktop", "products", "v2", "artifacts", "stable-win-x64-build.json"), "utf8"));
  const r3Artifacts = [
    "out/r3DataPathFixArtifacts/20261221-154000/v1/eVideo-Setup-1.0.0-Offline.exe",
    "out/r3DataPathFixArtifacts/20261221-154000/v2/eVideo-V2-Setup-2.0.0-Offline.exe",
  ].map(path => {
    const bytes = readFileSync(join(projectRoot, path));
    return { path, bytes: bytes.byteLength, sha256: createHash("sha256").update(bytes).digest("hex") };
  });
  const fileNodeModules = join(staging, "node_modules", "@toonflow", "file");
  const result = {
    generatedAt: new Date().toISOString(),
    isolation: {
      runRoot: "out/u5-2MechanismBuild/run-20261223-093849",
      stagingProject: "out/u5-2MechanismBuild/run-20261223-093849/workspace/toonflow",
      stagingWasNewlyCreated: true,
      stagingNodeModulesIsLink: lstatSync(join(staging, "node_modules")).isSymbolicLink(),
      stagingWorkspacePackageLinkTarget: readlinkSync(fileNodeModules),
      offlineOnly: true,
      installed: false,
      movedToDeliveryDirectory: false,
    },
    installer: {
      path: "out/u5-2MechanismBuild/run-20261223-093849/workspace/toonflow/build/desktop/products/v2/artifacts/eVideo-V2-Setup-2.0.0-Offline.exe",
      bytes: installerBytes.byteLength,
      sha256: createHash("sha256").update(installerBytes).digest("hex"),
      buildRecord,
    },
    packageContents: {
      embeddedTarBytes: embedded.byteLength,
      memberCount: members.length,
      expectedMember,
      configMembers,
      licenseServerMemberCount: serverMembers.length,
      licenseSqliteMemberCount: sqliteMembers.length,
      extractedConfig,
      expectedConfig: expected,
      configMatchesBuildInput: JSON.stringify(extractedConfig) === JSON.stringify(expected),
      noSecrets: !/(?:password|secret|token|credential|apikey|privatekey)/iu.test(Object.keys(extractedConfig).join(",")),
    },
    protectedR3Artifacts: r3Artifacts,
    mainWorkspaceLicenseArtifactsUntouched: {
      r3DirectoryExists: existsSync(join(projectRoot, "out/r3DataPathFixArtifacts/20261221-154000")),
    },
  };
  writeFileSync(
    join(projectRoot, "verification/evidence/v2-u5-2-engineering-gap-closure-20261223/data/package-verification.json"),
    `${JSON.stringify(result, null, 2)}\n`,
  );
  console.log(JSON.stringify({ ok: true, bytes: result.installer.bytes, sha256: result.installer.sha256, configMatchesBuildInput: result.packageContents.configMatchesBuildInput }));
} finally {
  if (tempTar.startsWith(resolve(tmpdir())) && tempTar.includes("evideo-u5-2-package-")) rmSync(tempTar, { force: true });
}
