import { randomBytes } from "node:crypto";
import { join, resolve } from "node:path";
import { lstatSync, mkdirSync, readFileSync, writeAtomicSync } from "@toonflow/file";
import {
  assertValidReleaseValues,
  isProductProfileId,
  productProfiles,
  type ProductProfileId,
  type ReleaseIdentity,
} from "../../../packages/assets/productProfile";
import { buildReleaseIdentity as buildCoreReleaseIdentity, verifyReleaseIdentity } from "../../../packages/assets/releaseIdentityCore";

// 环境变量只传递快照文件路径，不承担 Profile 选择。
export const releaseIdentitySnapshotEnvironmentVariable = "EVIDEO_RELEASE_IDENTITY_SNAPSHOT";
export const releaseIdentitySnapshotFileName = "releaseIdentity.json";
const snapshotSchemaVersion = 1;
const snapshotSizeLimit = 16 * 1024;

export function buildReleaseIdentity(profileId: ProductProfileId, version: string): ReleaseIdentity {
  return buildCoreReleaseIdentity(profileId, version);
}

// 仅 V2 使用独立最终产物目录；V1 保持既有 build/desktop/app 与 build/desktop/artifacts。
export function windowsProductOutputPrefix(identity: Pick<ReleaseIdentity, "profileId">): string {
  return identity.profileId === "v2" ? "products/v2/" : "";
}

function parseProfileArgument(args: readonly string[]): ProductProfileId {
  let selected: string | undefined;
  for (let index = 0; index < args.length; index++) {
    const argument = args[index]!;
    if (argument === "--profile") {
      const value = args[index + 1];
      if (value === undefined) throw new Error("--profile 缺少 Profile 值（只允许 v1 或 v2）。");
      if (selected !== undefined) throw new Error("重复指定 --profile。");
      selected = value;
      index++;
    } else if (argument.startsWith("--profile=")) {
      if (selected !== undefined) throw new Error("重复指定 --profile。");
      selected = argument.slice("--profile=".length);
    } else {
      throw new Error(`无法识别的构建身份参数：${argument}`);
    }
  }
  if (selected === undefined) return "v1";
  if (!isProductProfileId(selected)) throw new Error(`未知产品 Profile：${selected}。只允许 v1 或 v2。`);
  return selected;
}

// 无参数默认 V1；V2 只能显式 --profile v2；不从 appVersion/EVIDEO_PROFILE/TOONFLOW_PROFILE 推断 Profile。
export function resolveReleaseIdentity(options: {
  args?: readonly string[];
  env?: Record<string, string | undefined>;
} = {}): ReleaseIdentity {
  const env = options.env ?? process.env;
  const profileId = parseProfileArgument(options.args ?? []);
  const profile = productProfiles[profileId];
  if (profileId === "v2") {
    const appVersion = env.appVersion?.trim();
    if (appVersion && appVersion !== profile.minimumVersion) {
      throw new Error(`V2 版本固定为 ${profile.minimumVersion}，拒绝 appVersion=${appVersion}`);
    }
    return buildReleaseIdentity(profileId, profile.minimumVersion);
  }
  const appVersion = env.appVersion?.trim();
  const version = appVersion || profile.minimumVersion;
  assertValidReleaseValues(profile, version);
  return buildReleaseIdentity(profileId, version);
}

// 严格校验快照内容：只接受与 productProfiles 完全一致的字段，并重新计算 identityHash。
export function assertReleaseIdentityIntegrity(value: unknown): ReleaseIdentity {
  return verifyReleaseIdentity(value);
}

export function readReleaseIdentitySnapshot(filePath: string): ReleaseIdentity {
  const absolute = resolve(filePath);
  const info = lstatSync(absolute, { throwIfNoEntry: false });
  if (!info) throw new Error(`构建身份快照缺失：${absolute}`);
  if (!info.isFile() || info.isSymbolicLink()) throw new Error(`构建身份快照必须是普通文件：${absolute}`);
  if (info.size <= 0 || info.size > snapshotSizeLimit) throw new Error("构建身份快照大小无效");
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(absolute, "utf8"));
  } catch {
    throw new Error(`构建身份快照不是有效 JSON：${absolute}`);
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("构建身份快照结构无效");
  const envelope = parsed as Record<string, unknown>;
  if (envelope.schemaVersion !== snapshotSchemaVersion) throw new Error("构建身份快照 schemaVersion 不匹配");
  if (Object.keys(envelope).length !== 2 || !("identity" in envelope)) throw new Error("构建身份快照包含未知字段");
  return assertReleaseIdentityIntegrity(envelope.identity);
}

// 独占创建快照目录；同名目录已存在时重试随机名，绝不覆盖已有快照。
export function writeReleaseIdentitySnapshot(identity: ReleaseIdentity, rootDirectory: string) {
  const validated = assertReleaseIdentityIntegrity(identity);
  const root = resolve(rootDirectory);
  mkdirSync(root, { recursive: true });
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\..+$/, "").replace("T", "-");
  const content = `${JSON.stringify({ schemaVersion: snapshotSchemaVersion, identity: validated }, null, 2)}\n`;
  for (let attempt = 0; attempt < 8; attempt++) {
    const directory = join(root, `${validated.profileId}-${validated.version}-${stamp}-${randomBytes(6).toString("hex")}`);
    try {
      mkdirSync(directory);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "EEXIST") continue;
      throw error;
    }
    const file = join(directory, releaseIdentitySnapshotFileName);
    writeAtomicSync(file, content, { exclusive: true, mode: 0o600 });
    return { directory, file };
  }
  throw new Error("无法独占创建构建身份快照目录，拒绝覆盖已有快照。");
}

export function releaseIdentityFromEnvironment(env: Record<string, string | undefined> = process.env): ReleaseIdentity | undefined {
  const raw = env[releaseIdentitySnapshotEnvironmentVariable];
  if (raw === undefined || raw.trim() === "") return undefined;
  const snapshotPath = raw.trim();
  if (!/^(?:[a-zA-Z]:[\\/]|[\\/])/.test(snapshotPath)) throw new Error("构建身份快照路径必须是本机绝对路径");
  return readReleaseIdentitySnapshot(snapshotPath);
}

// electrobun.config 的 Windows 消费入口：有快照只能消费快照；没有快照时保留 V1 无参数兼容行为。
export function loadWindowsReleaseIdentityForBuild(env: Record<string, string | undefined> = process.env): ReleaseIdentity {
  const snapshotIdentity = releaseIdentityFromEnvironment(env);
  if (snapshotIdentity) return snapshotIdentity;
  return resolveReleaseIdentity({ args: [], env });
}

// 构建后静态校验构建产物身份与冻结快照一致，发现不一致立即中止。
export function verifyBuiltWindowsIdentity(identity: ReleaseIdentity, projectDir: string, mode: "build" | "dev" | "package") {
  const validated = assertReleaseIdentityIntegrity(identity);
  const productRoot = join(projectDir, "build/desktop", windowsProductOutputPrefix(validated));
  if (mode === "dev") {
    const versionJsonPath = join(productRoot, "app/dev-win-x64", `${validated.artifactSlug}-dev`, "Resources/version.json");
    const info = lstatSync(versionJsonPath, { throwIfNoEntry: false });
    if (!info?.isFile()) throw new Error(`未找到冻结身份的开发构建 version.json：${versionJsonPath}`);
    const versionInfo = JSON.parse(readFileSync(versionJsonPath, "utf8")) as Record<string, unknown>;
    // U5-L2 实测（electrobun 2.0.5）：dev 构建 version.json.name 保留显示名空格（eVideo V2-dev），
    // 目录名仍是去空格的产物名；dev 模式比较时忽略空白，正式/打包路径保持严格。
    const devVersionName = typeof versionInfo.name === "string" ? versionInfo.name.replace(/\s+/gu, "") : "";
    if (versionInfo.identifier !== validated.installIdentifier || versionInfo.version !== validated.version
      || versionInfo.channel !== "dev" || devVersionName !== `${validated.artifactSlug}-dev`) {
      throw new Error(`开发构建身份与冻结快照不一致：期望 ${validated.installIdentifier}/${validated.version}`);
    }
    return;
  }
  const metadataPath = join(productRoot, "app/stable-win-x64", validated.artifactSlug, "Resources/metadata.json");
  const metadataInfo = lstatSync(metadataPath, { throwIfNoEntry: false });
  if (!metadataInfo?.isFile()) throw new Error(`未找到冻结身份的 Windows 构建产物 metadata.json：${metadataPath}`);
  const metadata = JSON.parse(readFileSync(metadataPath, "utf8")) as Record<string, unknown>;
  if (metadata.identifier !== validated.installIdentifier || metadata.name !== validated.productName || metadata.channel !== validated.channel) {
    throw new Error(`Windows 构建产物身份与冻结快照不一致：期望 ${validated.productName}/${validated.installIdentifier}/${validated.channel}`);
  }
  const updatePath = join(productRoot, "artifacts", "stable-win-x64-update.json");
  const updateInfo = lstatSync(updatePath, { throwIfNoEntry: false });
  if (updateInfo?.isFile()) {
    const update = JSON.parse(readFileSync(updatePath, "utf8")) as Record<string, unknown>;
    if (update.identifier !== validated.installIdentifier || update.channel !== validated.channel || update.version !== validated.version) {
      throw new Error(`Windows 构建更新清单身份与冻结快照不一致：期望 ${validated.version}`);
    }
  }
}
