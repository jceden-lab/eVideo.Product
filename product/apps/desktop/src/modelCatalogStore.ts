import { Database } from "bun:sqlite";
import { existsSync, mkdirSync } from "@toonflow/file";
import { join } from "node:path";
import {
  ModelCatalogSecurityError,
  securePrivateModelCatalogFiles,
  verifyPrivateModelCatalogPaths,
  type ModelCatalogAclScope,
} from "./modelCatalogAcl";
import { prepareModelCatalogDirectory } from "./modelCatalogDataMigration";
import type { CatalogSnapshotV2 } from "../../../packages/modelCatalog/catalogV2";
import { applyCatalogChange, type CatalogChange } from "../../../packages/modelCatalog/catalogOperations";
import {
  backupCatalogDatabase,
  catalogSchemaState,
  initializeCatalogV2,
  migrateCatalogV1ToV2,
  readCatalogV2,
  updateCatalogV2,
} from "../../../packages/modelCatalog/migrationA1";
import type { BuildScope } from "../../../packages/modelCatalog/protocolRegistryA1";

export type CredentialProtection = {
  protect(secret: string): string;
  canOpen(cipher: string): boolean;
  unprotect(cipher: string): string;
  close?(): void;
};

export type ModelCatalogSecurityOptions = {
  helperPath: string;
  scope: ModelCatalogAclScope;
  userDataRoot: string;
  localAppDataRoot: string;
  userDataDirectoryName: string;
  legacyCatalogDirectory?: string;
};

export type ModelCatalogOpenOptions = {
  buildScope?: BuildScope;
  now?: number;
  security?: ModelCatalogSecurityOptions;
};

function createBackupPath(directory: string, now: number) {
  const backupDirectory = join(directory, "backups");
  mkdirSync(backupDirectory, { recursive: true, mode: 0o700 });
  for (let attempt = 0; attempt < 8; attempt++) {
    const stamp = new Date(now).toISOString().replaceAll(/[:.]/g, "-");
    const path = join(backupDirectory, `modelCatalog-v1-${stamp}-${crypto.randomUUID()}.sqlite`);
    if (!existsSync(path)) return path;
  }
  throw new Error("无法创建唯一的模型目录迁移备份路径。");
}

export function openModelCatalog(
  directory: string,
  protection: CredentialProtection | (() => CredentialProtection),
  options: ModelCatalogOpenOptions = {},
) {
  const buildScope = options.buildScope ?? "test";
  const now = options.now ?? Date.now();
  const security = options.security;
  if (buildScope === "production" && !security) {
    throw new ModelCatalogSecurityError("CATALOG_SECURITY_UNAVAILABLE");
  }
  const backupDirectory = join(directory, "backups");
  if (security) {
    prepareModelCatalogDirectory({
      ...security,
      catalogDirectory: directory,
      backupDirectory,
      buildScope,
      now,
      openProtection: () => {
        const factory = typeof protection === "function";
        const candidate = factory ? protection() : protection;
        return {
          canOpen: candidate.canOpen.bind(candidate),
          close: factory ? candidate.close?.bind(candidate) : undefined,
        };
      },
    });
  } else {
    mkdirSync(directory, { recursive: true, mode: 0o700 });
  }
  const databasePath = join(directory, "modelCatalog.sqlite");
  const walPath = `${databasePath}-wal`;
  const shmPath = `${databasePath}-shm`;
  const existingRuntimeFiles = new Set(
    [databasePath, walPath, shmPath].filter(existsSync),
  );
  const verifyExistingFiles = () => {
    if (!security) return;
    const paths = [databasePath, walPath, shmPath].filter(existsSync);
    if (paths.length) verifyPrivateModelCatalogPaths(security.helperPath, paths);
  };
  const secureRuntimeFiles = () => {
    if (!security) return;
    const paths = [databasePath, walPath, shmPath].filter(existsSync);
    if (paths.length) securePrivateModelCatalogFiles(security.helperPath, directory, paths);
  };
  verifyExistingFiles();
  const activeProtection = typeof protection === "function" ? protection() : protection;
  let db: Database;
  try {
    db = new Database(databasePath, { create: true, strict: true });
  } catch (error) {
    activeProtection.close?.();
    throw error;
  }
  let closed = false;
  let migration: { from: 1; to: 2; backupPath: string } | undefined;
  try {
    db.exec("PRAGMA busy_timeout = 1500; PRAGMA journal_mode = WAL;");
    if (security) {
      const appearedFiles = [databasePath, walPath, shmPath]
        .filter(path => existsSync(path) && !existingRuntimeFiles.has(path));
      if (appearedFiles.length) securePrivateModelCatalogFiles(security.helperPath, directory, appearedFiles);
    }
    secureRuntimeFiles();
    const schemaState = catalogSchemaState(db);
    if (schemaState === "missing") {
      initializeCatalogV2(db, buildScope);
    } else if (schemaState === "v1") {
      const backupPath = createBackupPath(directory, now);
      backupCatalogDatabase(db, backupPath);
      if (security) {
        securePrivateModelCatalogFiles(security.helperPath, directory, [backupPath]);
      }
      migrateCatalogV1ToV2(db, { migratedAt: now, buildScope });
      migration = { from: 1, to: 2, backupPath };
    }
    readCatalogV2(db, buildScope);
    secureRuntimeFiles();
  } catch (error) {
    db.close();
    activeProtection.close?.();
    throw error;
  }

  function readSnapshot(): CatalogSnapshotV2 {
    secureRuntimeFiles();
    const snapshot = readCatalogV2(db, buildScope);
    const row = db.query<{ keys: string }, []>("SELECT keys FROM catalog WHERE id = 1").get();
    const keys = row ? JSON.parse(row.keys) as Record<string, string> : {};
    const credentialStatus: CatalogSnapshotV2["credentialStatus"] = {};
    for (const [connectionId, cipher] of Object.entries(keys)) {
      credentialStatus[connectionId] = activeProtection.canOpen(cipher) ? "stored" : "unavailable";
    }
    return { ...snapshot, credentialStatus };
  }

  function save(value: unknown) {
    if (!value || typeof value !== "object" || !("kind" in value) || !("revision" in value)) {
      throw new Error("模型配置变更格式无效。");
    }
    const change = value as CatalogChange;
    let protectedSecret: string | undefined;
    if (change.kind === "connection" && change.credentialAction === "replace") {
      if (typeof change.secret !== "string" || !change.secret.trim()) {
        throw new Error("请输入新的 API Key。");
      }
      protectedSecret = activeProtection.protect(change.secret);
    }
    updateCatalogV2(db, change.revision, buildScope, current => {
      const row = db.query<{ keys: string }, []>("SELECT keys FROM catalog WHERE id = 1").get();
      if (!row) throw new Error("模型目录记录不存在。");
      const keys = JSON.parse(row.keys) as Record<string, string>;
      const mutation = applyCatalogChange(current, keys, change, {
        now: options.now ?? Date.now(),
        buildScope,
        protectedSecret,
      });
      return {
        catalog: mutation.catalog,
        keys: mutation.keys,
        result: mutation.result,
      };
    });
    secureRuntimeFiles();
    return readSnapshot();
  }

  function readSecret(connectionId: string) {
    const row = db.query<{ keys: string }, []>("SELECT keys FROM catalog WHERE id = 1").get();
    if (!row) return undefined;
    const keys = JSON.parse(row.keys) as Record<string, string>;
    const cipher = keys[connectionId];
    if (!cipher || !activeProtection.canOpen(cipher)) return undefined;
    try {
      return activeProtection.unprotect(cipher);
    } catch {
      return undefined;
    }
  }

  return {
    databasePath,
    migration,
    read: readSnapshot,
    readSecret,
    save,
    close() {
      if (closed) return;
      closed = true;
      db.close();
      activeProtection.close?.();
    },
  };
}
