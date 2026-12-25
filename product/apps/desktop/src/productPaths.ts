import { resolve } from "node:path";
import {
  getProductProfile,
  productProfiles,
  type ProductProfileId,
} from "../../../packages/assets/productProfile";

export type WindowsProductPaths = Readonly<{
  profileId: ProductProfileId;
  userDataDirectoryName: string;
  runtimeCacheNamespace: string;
  installDirectory: string;
  serverDataDirectory: string;
  protectedUserDataRoot: string;
  modelCatalogDataRoot: string;
  modelCatalogAclScope: "default" | "custom";
  userProfileDirectory: string;
  manualTestProfileDirectory: string;
  legacyCatalogDirectory: string | undefined;
}>;

function normalized(path: string) {
  return resolve(path).replace(/[\\/]+$/, "").toLowerCase();
}

function isWithin(candidate: string, root: string) {
  const child = normalized(candidate);
  const parent = normalized(root);
  return child === parent || child.startsWith(`${parent}\\`);
}

// Windows 桌面数据路径的唯一解析点：只从已批准 Profile 派生，不在各调用处拼接身份路径。
export function resolveWindowsProductPaths(options: {
  profileId: ProductProfileId;
  installDirectory: string;
  localAppDataRoot: string;
  dataDirectoryOverride?: string;
}): WindowsProductPaths {
  const profile = getProductProfile(options.profileId);
  const installDirectory = resolve(options.installDirectory);
  const localAppDataRoot = resolve(options.localAppDataRoot);
  const trimmedOverride = options.dataDirectoryOverride?.trim();
  const dataOverride = trimmedOverride ? resolve(trimmedOverride) : undefined;
  const v1ProtectedDirectory = resolve(localAppDataRoot, productProfiles.v1.userDataDirectoryName);
  const v2ProtectedDirectory = resolve(localAppDataRoot, productProfiles.v2.userDataDirectoryName);
  if (dataOverride) {
    // 任何 Profile 都不得用环境变量覆盖 V2 受保护根目录；V2 也不得被指向 V1 受保护目录。
    if (isWithin(dataOverride, v2ProtectedDirectory)) {
      throw new Error("TOONFLOW_DATA_DIR 不得覆盖 V2 受保护根目录。");
    }
    if (profile.profileId === "v2" && isWithin(dataOverride, v1ProtectedDirectory)) {
      throw new Error("V2 不允许 TOONFLOW_DATA_DIR 指向 V1 受保护数据目录。");
    }
  }
  const protectedUserDataRoot = resolve(localAppDataRoot, profile.userDataDirectoryName, "data");
  const serverDataDirectory = dataOverride ?? resolve(installDirectory, profile.installDataDirectoryName);
  const protectedProfile = profile.profileId === "v2";
  // V2 的 Model Catalog、凭据与用户资料根始终固定在受保护目录，不接受 TOONFLOW_DATA_DIR 覆盖。
  const modelCatalogDataRoot = protectedProfile ? protectedUserDataRoot : (dataOverride ?? protectedUserDataRoot);
  const modelCatalogAclScope = protectedProfile ? "default" : (dataOverride ? "custom" : "default");
  const userProfileDirectory = protectedProfile ? protectedUserDataRoot : (dataOverride ?? protectedUserDataRoot);
  const manualTestProfileDirectory = protectedProfile ? protectedUserDataRoot : (dataOverride ?? protectedUserDataRoot);
  const legacyCatalogDirectory = !protectedProfile && profile.legacyCatalogMigration && !dataOverride
    ? resolve(serverDataDirectory, "localModelCatalog")
    : undefined;
  return Object.freeze({
    profileId: profile.profileId,
    userDataDirectoryName: profile.userDataDirectoryName,
    runtimeCacheNamespace: profile.runtimeCacheNamespace,
    installDirectory,
    serverDataDirectory,
    protectedUserDataRoot,
    modelCatalogDataRoot,
    modelCatalogAclScope,
    userProfileDirectory,
    manualTestProfileDirectory,
    legacyCatalogDirectory,
  });
}
