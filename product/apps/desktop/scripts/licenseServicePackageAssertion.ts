import { existsSync, lstatSync, readdirSync, rmSync } from "@toonflow/file";
import { write } from "@toonflow/file/bun";
import { randomBytes } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import {
  parseLicenseServiceConfigText,
  type LicenseServiceConfigFile,
} from "../../../packages/assets/licenseServiceConfig";
import type { ReleaseIdentity } from "../../../packages/assets/productProfile";
import { windowsProductOutputPrefix } from "./releaseIdentity";

const sevenZipCandidates = [
  process.env.SEVEN_ZIP_PATH,
  "C:/Program Files/7-Zip/7z.exe",
  "C:/Program Files (x86)/7-Zip/7z.exe",
].filter((value): value is string => Boolean(value));

function sevenZipPath(): string {
  const candidate = sevenZipCandidates.find(existsSync);
  if (!candidate) throw new Error("打包断言失败：未找到 7-Zip，无法读取最终安装包内容。");
  return candidate;
}

function sameConfig(actual: LicenseServiceConfigFile, expected: LicenseServiceConfigFile): boolean {
  return actual.schemaVersion === expected.schemaVersion
    && actual.environment === expected.environment
    && actual.serviceUrl === expected.serviceUrl
    && actual.verifyIntervalSeconds === expected.verifyIntervalSeconds;
}

function assertConfigMatches(actual: LicenseServiceConfigFile, expected: LicenseServiceConfigFile, location: string): void {
  if (!sameConfig(actual, expected)) {
    throw new Error(`打包断言失败：${location} 中的授权服务配置与本次构建目标不一致。`);
  }
}

export async function verifyBuiltLicenseServiceConfig(
  identity: ReleaseIdentity,
  projectDir: string,
  expected: LicenseServiceConfigFile,
): Promise<string> {
  const resourcesDirectory = resolve(
    projectDir,
    "build/desktop",
    windowsProductOutputPrefix(identity),
    "app/stable-win-x64",
    identity.artifactSlug,
    "Resources",
  );
  const archives = readdirSync(resourcesDirectory).filter(name => name.endsWith(".tar.zst"));
  if (archives.length !== 1) {
    throw new Error("打包断言失败：构建资源目录必须包含且仅包含一个应用资源归档。");
  }
  const archivePath = join(resourcesDirectory, archives[0]!);
  const info = lstatSync(archivePath, { throwIfNoEntry: false });
  if (!info?.isFile() || info.isSymbolicLink() || info.size <= 0) {
    throw new Error("打包断言失败：应用资源归档无效。");
  }
  const listingBytes = await runAndRead(["tar.exe", "-tf", archivePath], resourcesDirectory, "列出构建资源归档");
  const members = new TextDecoder().decode(listingBytes).split(/\r?\n/u).filter(Boolean);
  const expectedMember = `${identity.artifactSlug}/Resources/app/resources/licenseService.json`;
  const configMembers = members.filter(member => /(?:^|\/)licenseService\.json$/iu.test(member));
  if (configMembers.length !== 1 || configMembers[0] !== expectedMember) {
    throw new Error(`打包断言失败：构建资源归档必须仅包含 ${expectedMember}，实际为 ${configMembers.join(", ") || "缺失"}。`);
  }
  if (members.some(member => /(?:^|\/)licenseServer(?:\/|$)/iu.test(member)
    || /(?:^|\/)license\.sqlite(?:$|[-.])/iu.test(member))) {
    throw new Error("打包断言失败：构建资源归档不得包含 License Server 服务端代码或数据库文件。");
  }
  const configBytes = await runAndRead(
    ["tar.exe", "-xOf", archivePath, expectedMember],
    resourcesDirectory,
    "读取构建资源归档授权配置",
  );
  if (configBytes.byteLength <= 0 || configBytes.byteLength > 8 * 1024) {
    throw new Error("打包断言失败：构建资源归档授权配置为空或超过大小上限。");
  }
  const actual = parseLicenseServiceConfigText(new TextDecoder().decode(configBytes), { expectedEnvironment: expected.environment });
  assertConfigMatches(actual, expected, "构建资源目录");
  return `${archivePath}::${expectedMember}`;
}

async function runAndRead(command: string[], cwd: string, label: string): Promise<Uint8Array> {
  const process = Bun.spawn(command, { cwd, stdout: "pipe", stderr: "pipe", windowsHide: true });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(process.stdout).arrayBuffer(),
    new Response(process.stderr).text(),
    process.exited,
  ]);
  if (exitCode !== 0) {
    const summary = stderr.trim().slice(0, 300);
    throw new Error(`${label}失败（退出码 ${exitCode}）${summary ? `：${summary}` : ""}`);
  }
  return new Uint8Array(stdout);
}

/**
 * 读取 NSIS 最终安装包内嵌的 installerPayload.tar，校验其中唯一的实际资源文件。
 * 该函数只读取最终安装包与本次临时文件，不安装、不启动任何产物。
 */
export async function verifyInstallerLicenseServiceConfig(options: {
  installerPath: string;
  stagingDirectory: string;
  identity: ReleaseIdentity;
  expected: LicenseServiceConfigFile;
}): Promise<{ member: string; bytes: number }> {
  const installerPath = resolve(options.installerPath);
  const stagingDirectory = resolve(options.stagingDirectory);
  if (dirname(installerPath) !== stagingDirectory) {
    throw new Error("打包断言拒绝在安装包暂存目录之外读取归档。");
  }
  const archivePath = join(stagingDirectory, `licenseServiceAssertion-${randomBytes(6).toString("hex")}.tar`);
  try {
    const embeddedTar = await runAndRead(
      [sevenZipPath(), "e", "-so", "-y", installerPath, "self-extraction\\installerPayload.tar"],
      stagingDirectory,
      "提取最终安装包内嵌应用归档",
    );
    await write(archivePath, embeddedTar);
    const listingBytes = await runAndRead(["tar.exe", "-tf", archivePath], stagingDirectory, "列出最终安装包应用归档");
    const members = new TextDecoder().decode(listingBytes).split(/\r?\n/u).filter(Boolean);
    const expectedMember = `${options.identity.artifactSlug}/Resources/app/resources/licenseService.json`;
    const configMembers = members.filter(member => /(?:^|\/)licenseService\.json$/iu.test(member));
    if (configMembers.length !== 1 || configMembers[0] !== expectedMember) {
      throw new Error(`打包断言失败：最终安装包必须仅包含 ${expectedMember}，实际为 ${configMembers.join(", ") || "缺失"}。`);
    }
    if (members.some(member => /(?:^|\/)licenseServer(?:\/|$)/iu.test(member)
      || /(?:^|\/)license\.sqlite(?:$|[-.])/iu.test(member))) {
      throw new Error("打包断言失败：最终安装包不得包含 License Server 服务端代码或数据库文件。");
    }
    const configBytes = await runAndRead(["tar.exe", "-xOf", archivePath, expectedMember], stagingDirectory, "读取最终安装包授权配置");
    if (configBytes.byteLength <= 0 || configBytes.byteLength > 8 * 1024) {
      throw new Error("打包断言失败：最终安装包授权配置为空或超过大小上限。");
    }
    const actual = parseLicenseServiceConfigText(new TextDecoder().decode(configBytes), { expectedEnvironment: options.expected.environment });
    assertConfigMatches(actual, options.expected, "最终安装包应用归档");
    return { member: expectedMember, bytes: configBytes.byteLength };
  } finally {
    rmSync(archivePath, { force: true });
  }
}
