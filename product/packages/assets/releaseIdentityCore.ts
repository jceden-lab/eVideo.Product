import { createHash } from "node:crypto";
import {
  assertValidReleaseValues,
  getProductProfile,
  isProductProfileId,
  serializeReleaseIdentityMaterial,
  type ProductProfile,
  type ReleaseIdentity,
} from "./productProfile";

export function releaseIdentityHash(profile: ProductProfile, version: string) {
  return createHash("sha256").update(serializeReleaseIdentityMaterial(profile, version), "utf8").digest("hex");
}

export function buildReleaseIdentity(profileId: string, version: string): ReleaseIdentity {
  if (!isProductProfileId(profileId)) throw new Error(`未知产品 Profile：${profileId}。只允许 v1 或 v2。`);
  const profile = getProductProfile(profileId);
  assertValidReleaseValues(profile, version);
  return Object.freeze({
    ...profile,
    version,
    identityHash: releaseIdentityHash(profile, version),
  });
}

export const releaseIdentityKeys = [
  "schemaVersion",
  "profileId",
  "productName",
  "artifactSlug",
  "installerPrefix",
  "installIdentifier",
  "channel",
  "installDataDirectoryName",
  "userDataDirectoryName",
  "runtimeCacheNamespace",
  "shortcutBaseName",
  "installManifestFileName",
  "versionMajor",
  "minimumVersion",
  "legacyCatalogMigration",
  "supportsAutoUpdate",
  "version",
  "identityHash",
] as const;

// 严格校验身份对象：字段集合、Profile 固定值、版本规则与 identityHash 必须全部一致。
export function verifyReleaseIdentity(value: unknown): ReleaseIdentity {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("构建身份无效：identity 必须是对象");
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length !== releaseIdentityKeys.length || releaseIdentityKeys.some((key) => !(key in record))) {
    throw new Error("构建身份无效：字段集合不一致");
  }
  if (!isProductProfileId(record.profileId)) throw new Error(`构建身份无效：未知 Profile ${String(record.profileId)}`);
  const profile = getProductProfile(record.profileId);
  for (const key of releaseIdentityKeys) {
    if (key === "version" || key === "identityHash") continue;
    if (record[key] !== profile[key]) throw new Error(`构建身份无效：字段 ${key} 与 Profile ${profile.profileId} 不一致`);
  }
  if (typeof record.version !== "string") throw new Error("构建身份无效：版本号缺失");
  assertValidReleaseValues(profile, record.version);
  const expectedHash = releaseIdentityHash(profile, record.version);
  if (record.identityHash !== expectedHash) throw new Error("构建身份无效：identityHash 不匹配");
  return Object.freeze({ ...profile, version: record.version, identityHash: expectedHash });
}
