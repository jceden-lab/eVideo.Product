import { spawnSync } from "node:child_process";
import { existsSync } from "@toonflow/file";

export type ModelCatalogAclScope = "default" | "custom";

export type ModelCatalogSecurityOptions = {
  helperPath: string;
  scope: ModelCatalogAclScope;
  userDataRoot: string;
  localAppDataRoot: string;
  userDataDirectoryName: string;
  catalogDirectory: string;
  backupDirectory: string;
};

export type ModelCatalogAclItem = {
  path: string;
  exists: boolean;
  directory: boolean;
  reparsePoint: boolean;
  ownerSid: string | null;
  currentUserSid: string;
};

export type ModelCatalogAclResult = {
  ok: boolean;
  errorCode: string | null;
  currentUserSid: string;
  items?: ModelCatalogAclItem[];
};

export class ModelCatalogSecurityError extends Error {
  constructor(readonly code: string) {
    super("模型配置目录安全检查失败。");
    this.name = "ModelCatalogSecurityError";
  }
}

function runAclHelper(helperPath: string, input: Record<string, unknown>): ModelCatalogAclResult {
  if (!existsSync(helperPath)) throw new ModelCatalogSecurityError("CATALOG_SECURITY_UNAVAILABLE");
  const result = spawnSync(helperPath, [], {
    input: JSON.stringify(input),
    encoding: "utf8",
    windowsHide: true,
    timeout: 5000,
    maxBuffer: 64 * 1024,
  });
  if (result.error || result.status !== 0 || !result.stdout) {
    throw new ModelCatalogSecurityError("CATALOG_SECURITY_UNAVAILABLE");
  }
  let output: ModelCatalogAclResult;
  try {
    output = JSON.parse(result.stdout) as ModelCatalogAclResult;
  } catch {
    throw new ModelCatalogSecurityError("CATALOG_SECURITY_UNAVAILABLE");
  }
  if (!output.ok) throw new ModelCatalogSecurityError(output.errorCode ?? "CATALOG_SECURITY_UNAVAILABLE");
  return output;
}

export function ensurePrivateModelCatalogRoot(
  options: ModelCatalogSecurityOptions,
): ModelCatalogAclResult {
  return runAclHelper(options.helperPath, {
    action: "ensure",
    scope: options.scope,
    userDataRoot: options.userDataRoot,
    localAppDataRoot: options.localAppDataRoot,
    userDataDirectoryName: options.userDataDirectoryName,
    catalogDirectory: options.catalogDirectory,
    backupDirectory: options.backupDirectory,
  });
}

export function verifyPrivateModelCatalogPaths(
  helperPath: string,
  paths: string[],
): ModelCatalogAclResult {
  return runAclHelper(helperPath, { action: "verify", paths });
}

export function inspectPrivateModelCatalogPaths(
  helperPath: string,
  paths: string[],
): ModelCatalogAclResult {
  return runAclHelper(helperPath, { action: "inspect", paths });
}

export function securePrivateModelCatalogTree(
  helperPath: string,
  root: string,
  path: string,
): ModelCatalogAclResult {
  return runAclHelper(helperPath, { action: "secure-tree", root, path });
}

export function securePrivateModelCatalogFiles(
  helperPath: string,
  root: string,
  paths: string[],
): ModelCatalogAclResult {
  return runAclHelper(helperPath, { action: "secure-files", root, paths });
}
