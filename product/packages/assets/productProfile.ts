// 唯一产品 Profile 来源。构建脚本、桌面入口、Server 与 Web 只消费这里的冻结值，
// 不在此文件之外重新定义产品身份默认值。

export const productProfileSchemaVersion = 1 as const;

export const productProfileIds = ["v1", "v2"] as const;

export type ProductProfileId = (typeof productProfileIds)[number];

export type ProductProfile = Readonly<{
  schemaVersion: 1;
  profileId: ProductProfileId;
  productName: string;
  artifactSlug: string;
  installerPrefix: string;
  installIdentifier: string;
  channel: string;
  installDataDirectoryName: string;
  userDataDirectoryName: string;
  runtimeCacheNamespace: string;
  shortcutBaseName: string;
  installManifestFileName: string;
  versionMajor: number;
  minimumVersion: string;
  legacyCatalogMigration: boolean;
  supportsAutoUpdate: boolean;
}>;

// V1：逐字段对应当前 eVideo Windows 内测版实际行为。
const v1Profile: ProductProfile = Object.freeze({
  schemaVersion: productProfileSchemaVersion,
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

// V2：负责人批准的固定值；首个正式版本固定为 2.0.0，数据与标识独立，不自动迁移 V1 数据或凭据。
const v2Profile: ProductProfile = Object.freeze({
  schemaVersion: productProfileSchemaVersion,
  profileId: "v2",
  productName: "eVideo V2",
  artifactSlug: "eVideoV2",
  // 负责人批准的 V2 安装包名：eVideo-V2-Setup-2.0.0-Offline.exe。
  installerPrefix: "eVideo-V2-Setup",
  installIdentifier: "local.evideo.desktop.v2",
  channel: "stable",
  installDataDirectoryName: "data",
  userDataDirectoryName: "eVideoV2",
  runtimeCacheNamespace: "local.evideo.desktop.v2",
  shortcutBaseName: "eVideo V2",
  installManifestFileName: "eVideoV2.ini",
  versionMajor: 2,
  minimumVersion: "2.0.0",
  legacyCatalogMigration: false,
  supportsAutoUpdate: false,
});

export const productProfiles: Readonly<Record<ProductProfileId, ProductProfile>> = Object.freeze({
  v1: v1Profile,
  v2: v2Profile,
});

export function isProductProfileId(value: unknown): value is ProductProfileId {
  return typeof value === "string" && (productProfileIds as readonly string[]).includes(value);
}

export function getProductProfile(profileId: unknown): ProductProfile {
  if (!isProductProfileId(profileId)) throw new Error(`未知产品 Profile：${String(profileId)}`);
  return productProfiles[profileId];
}

const versionPattern = /^\d+\.\d+\.\d+$/;
const identifierPattern = /^[a-z][a-z0-9]*(?:\.[a-z0-9]+)+$/;

export function isValidVersionString(value: unknown): value is string {
  if (typeof value !== "string" || !versionPattern.test(value)) return false;
  return value.split(".").every((part) => {
    const number = Number(part);
    return Number.isInteger(number) && number >= 0 && number <= 65534;
  });
}

export function isValidInstallIdentifier(value: unknown): value is string {
  return typeof value === "string" && value.length <= 155 && identifierPattern.test(value);
}

// 发布身份校验：格式、major、各段范围、identifier 与 Profile 固定值必须一致。
export function assertValidReleaseValues(profile: ProductProfile, version: string) {
  if (!isValidVersionString(version)) throw new Error(`产品版本号无效：${String(version)}`);
  if (Number(version.split(".")[0]) !== profile.versionMajor) {
    throw new Error(`产品版本 ${version} 与 Profile ${profile.profileId} 的 major ${profile.versionMajor} 不一致`);
  }
  if (!isValidInstallIdentifier(profile.installIdentifier)) throw new Error(`Profile ${profile.profileId} 的 identifier 无效`);
  if (profile.profileId === "v2" && version !== profile.minimumVersion) {
    throw new Error(`V2 版本固定为 ${profile.minimumVersion}，拒绝 ${version}`);
  }
}

// 计算 identityHash 时的规范化材料；字段顺序固定，两侧不重复拼接。
export function serializeReleaseIdentityMaterial(profile: ProductProfile, version: string): string {
  return JSON.stringify([
    profile.schemaVersion,
    profile.profileId,
    profile.productName,
    profile.artifactSlug,
    profile.installerPrefix,
    profile.installIdentifier,
    profile.channel,
    profile.installDataDirectoryName,
    profile.userDataDirectoryName,
    profile.runtimeCacheNamespace,
    profile.shortcutBaseName,
    profile.installManifestFileName,
    profile.versionMajor,
    profile.minimumVersion,
    profile.legacyCatalogMigration,
    profile.supportsAutoUpdate,
    version,
  ]);
}

export type ReleaseIdentity = Readonly<ProductProfile & {
  version: string;
  identityHash: string;
}>;

// Server、Web 与构建层共同使用的脱敏产品身份（不含本机路径）。
export type ProductIdentity = Readonly<{
  schemaVersion: 1;
  profileId: ProductProfileId;
  productName: string;
  installIdentifier: string;
  channel: string;
  version: string;
  versionMajor: number;
}>;

export function createProductIdentity(profileId: ProductProfileId, version: string): ProductIdentity {
  const profile = getProductProfile(profileId);
  if (!isValidVersionString(version)) throw new Error(`产品版本号无效：${String(version)}`);
  return Object.freeze({
    schemaVersion: productProfileSchemaVersion,
    profileId: profile.profileId,
    productName: profile.productName,
    installIdentifier: profile.installIdentifier,
    channel: profile.channel,
    version,
    versionMajor: profile.versionMajor,
  });
}

export function productIdentityFromReleaseIdentity(identity: ReleaseIdentity): ProductIdentity {
  return Object.freeze({
    schemaVersion: identity.schemaVersion,
    profileId: identity.profileId,
    productName: identity.productName,
    installIdentifier: identity.installIdentifier,
    channel: identity.channel,
    version: identity.version,
    versionMajor: identity.versionMajor,
  });
}

const productIdentityKeys = [
  "schemaVersion",
  "profileId",
  "productName",
  "installIdentifier",
  "channel",
  "version",
  "versionMajor",
] as const;

export function freezeProductIdentity(value: unknown): ProductIdentity {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("产品身份无效：必须是对象");
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length !== productIdentityKeys.length || productIdentityKeys.some((key) => !(key in record))) {
    throw new Error("产品身份无效：字段集合不一致");
  }
  if (record.schemaVersion !== productProfileSchemaVersion) throw new Error("产品身份无效：schemaVersion 不匹配");
  const profile = getProductProfile(record.profileId);
  if (!isValidVersionString(record.version)) throw new Error("产品身份无效：版本号格式错误");
  if (record.productName !== profile.productName || record.installIdentifier !== profile.installIdentifier
    || record.channel !== profile.channel || record.versionMajor !== profile.versionMajor) {
    throw new Error("产品身份无效：与 Profile 固定值不一致");
  }
  return Object.freeze({
    schemaVersion: productProfileSchemaVersion,
    profileId: profile.profileId,
    productName: profile.productName,
    installIdentifier: profile.installIdentifier,
    channel: profile.channel,
    version: record.version,
    versionMajor: profile.versionMajor,
  });
}

export function productIdentityEquals(left: ProductIdentity, right: ProductIdentity): boolean {
  return productIdentityKeys.every((key) => left[key] === right[key]);
}
