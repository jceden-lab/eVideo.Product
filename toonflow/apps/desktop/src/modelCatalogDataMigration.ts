import { Database } from "bun:sqlite";
import { createHash } from "node:crypto";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeAtomicSync,
} from "@toonflow/file";
import { join, relative, resolve } from "node:path";
import { dlopen, ptr } from "bun:ffi";
import { localModelCatalogDirectory } from "../../../packages/modelCatalog/catalog";
import {
  backupCatalogDatabase,
  catalogSchemaState,
  migrateCatalogV1ToV2,
  readCatalogV2,
} from "../../../packages/modelCatalog/migrationA1";
import type { BuildScope } from "../../../packages/modelCatalog/protocolRegistryA1";
import {
  ensurePrivateModelCatalogRoot,
  inspectPrivateModelCatalogPaths,
  ModelCatalogSecurityError,
  securePrivateModelCatalogFiles,
  securePrivateModelCatalogTree,
  verifyPrivateModelCatalogPaths,
  type ModelCatalogAclScope,
} from "./modelCatalogAcl";

type CredentialChecker = {
  canOpen(cipher: string): boolean;
  close?(): void;
};

type PrepareModelCatalogOptions = {
  helperPath: string;
  scope: ModelCatalogAclScope;
  userDataRoot: string;
  catalogDirectory: string;
  backupDirectory: string;
  legacyCatalogDirectory?: string;
  localAppDataRoot: string;
  userDataDirectoryName: string;
  buildScope: BuildScope;
  now: number;
  openProtection: () => CredentialChecker;
};

type CatalogLogicalRow = {
  revision: number;
  schemaVersion?: number;
  writeEpoch?: number;
  config: string;
  keys: string;
};

type MigrationReceipt = {
  schemaVersion: 1;
  transactionId: string;
  sourcePathHash: string;
  sourceRevision: number;
  targetRevision: number;
  keyValueDigest: string;
  storedCredentials: number;
  unavailableCredentials: number;
  mainSha256: string;
  backupSha256: string[];
  completedAt: string;
};

function digest(value: string | Uint8Array) {
  return createHash("sha256").update(value).digest("hex").toUpperCase();
}

function normalizedPath(path: string) {
  return resolve(path).replaceAll("\\", "/").toLowerCase();
}

function inside(candidate: string, parent: string) {
  const child = normalizedPath(candidate);
  const root = normalizedPath(parent);
  return child.startsWith(`${root}/`);
}

function rowDigest(row: CatalogLogicalRow) {
  return digest([
    row.revision,
    row.schemaVersion ?? "v1",
    row.writeEpoch ?? "v1",
    row.config,
    row.keys,
  ].join("\u0000"));
}

function sameStringMap(left: Record<string, string>, right: Record<string, string>) {
  const leftKeys = Object.keys(left).sort();
  const rightKeys = Object.keys(right).sort();
  return leftKeys.length === rightKeys.length
    && leftKeys.every((key, index) => key === rightKeys[index] && left[key] === right[key]);
}

function readLogicalRowFromDatabase(db: Database): CatalogLogicalRow {
  const columns = new Set(
    db.query<{ name: string }, []>("PRAGMA table_info(catalog)").all().map(column => column.name),
  );
  if (columns.has("schemaVersion") && columns.has("writeEpoch")) {
    const row = db.query<CatalogLogicalRow, []>(
      "SELECT revision, schemaVersion, writeEpoch, config, keys FROM catalog WHERE id = 1",
    ).get();
    if (!row) throw new Error("Catalog row missing.");
    return row;
  }
  const row = db.query<CatalogLogicalRow, []>(
    "SELECT revision, config, keys FROM catalog WHERE id = 1",
  ).get();
  if (!row) throw new Error("Catalog row missing.");
  return row;
}

function readLogicalRow(databasePath: string): CatalogLogicalRow {
  const db = new Database(databasePath, { readonly: true, strict: true });
  try {
    return readLogicalRowFromDatabase(db);
  } finally {
    db.close();
  }
}

function parseKeys(row: CatalogLogicalRow) {
  const value = JSON.parse(row.keys) as unknown;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new ModelCatalogSecurityError("LEGACY_SNAPSHOT_UNSUPPORTED");
  }
  return value as Record<string, string>;
}

export type CatalogDatabaseState =
  | { status: "missing" }
  | { status: "invalid"; reason: string }
  | { status: "valid"; schema: "v1" | "v2"; hasData: boolean };

export type CatalogPreparationAction =
  | "use-formal"
  | "initialize-formal"
  | "migrate-legacy"
  | "fail-formal"
  | "fail-legacy";

function hasLegacyConfigData(config: {
  connections?: unknown[];
  providers?: unknown[];
  models?: unknown[];
  defaults?: Record<string, unknown>;
}, keys: Record<string, string>) {
  if (Object.keys(keys).length) return true;
  const containers = [config.connections, config.providers, config.models]
    .filter((value): value is unknown[] => Array.isArray(value));
  return containers.some(values => values.length > 0)
    || !!config.defaults && Object.keys(config.defaults).length > 0;
}

export function inspectCatalogDatabaseState(databasePath: string, buildScope: BuildScope): CatalogDatabaseState {
  if (!existsSync(databasePath)) return { status: "missing" };
  let db: Database;
  try {
    db = new Database(databasePath, { readonly: true, strict: true });
  } catch {
    return { status: "invalid", reason: "CATALOG_DATABASE_UNREADABLE" };
  }
  try {
    const schema = catalogSchemaState(db);
    if (schema === "missing") return { status: "invalid", reason: "CATALOG_SCHEMA_INVALID" };
    if (schema === "v2") {
      const snapshot = readCatalogV2(db, buildScope);
      return {
        status: "valid",
        schema,
        hasData: snapshot.catalog.connections.length > 0
          || snapshot.catalog.models.length > 0
          || Object.keys(snapshot.catalog.defaults).length > 0
          || Object.keys(snapshot.credentialRefs).length > 0,
      };
    }
    const row = readLogicalRowFromDatabase(db);
    const keys = parseKeys(row);
    const config = JSON.parse(row.config) as {
      connections?: unknown[];
      providers?: unknown[];
      models?: unknown[];
      defaults?: Record<string, unknown>;
    };
    return { status: "valid", schema, hasData: hasLegacyConfigData(config, keys) };
  } catch (error) {
    return {
      status: "invalid",
      reason: error instanceof ModelCatalogSecurityError ? error.code : "CATALOG_DATABASE_INVALID",
    };
  } finally {
    db.close();
  }
}

export function selectCatalogPreparationAction(
  formal: CatalogDatabaseState,
  legacy: CatalogDatabaseState,
): CatalogPreparationAction {
  if (formal.status === "invalid") return "fail-formal";
  if (formal.status === "valid") return "use-formal";
  if (legacy.status === "invalid") return "fail-legacy";
  if (legacy.status === "valid" && legacy.hasData) return "migrate-legacy";
  return "initialize-formal";
}

function listFiles(root: string) {
  if (!existsSync(root)) return [];
  const files: string[] = [];
  const visit = (directory: string) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isSymbolicLink()) throw new ModelCatalogSecurityError("CATALOG_SECURITY_REPARSE_POINT");
      if (entry.isDirectory()) visit(path);
      else if (entry.isFile()) files.push(path);
    }
  };
  visit(root);
  return files.sort();
}

function ensureFile(path: string) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (!stat?.isFile() || stat.isSymbolicLink()) {
    throw new ModelCatalogSecurityError("CATALOG_SECURITY_PATH_INVALID");
  }
}

export function withMigrationMutex<T>(root: string, callback: () => T): T {
  if (process.platform !== "win32") return callback();
  const kernel = dlopen(join(process.env.SystemRoot ?? "C:/Windows", "System32", "kernel32.dll"), {
    CreateMutexW: { args: ["ptr", "i32", "ptr"], returns: "ptr" },
    WaitForSingleObject: { args: ["ptr", "u32"], returns: "u32" },
    ReleaseMutex: { args: ["ptr"], returns: "i32" },
    CloseHandle: { args: ["ptr"], returns: "i32" },
  });
  const name = `Local\\eVideoModelCatalogMigration-${digest(normalizedPath(root)).slice(0, 32)}`;
  const nameBytes = Buffer.from(`${name}\0`, "utf16le");
  const handle = kernel.symbols.CreateMutexW(null, 0, ptr(nameBytes));
  try {
    if (!handle) throw new ModelCatalogSecurityError("CATALOG_SECURITY_UNAVAILABLE");
    const wait = kernel.symbols.WaitForSingleObject(handle, 30_000);
    if (wait !== 0 && wait !== 0x80) {
      throw new ModelCatalogSecurityError("LEGACY_CATALOG_BUSY");
    }
    try {
      return callback();
    } finally {
      kernel.symbols.ReleaseMutex(handle);
    }
  } finally {
    if (handle) kernel.symbols.CloseHandle(handle);
    kernel.close();
  }
}

function verifyRunningFiles(options: PrepareModelCatalogOptions, catalogDirectory: string) {
  const knownFiles = [
    join(catalogDirectory, "modelCatalog.sqlite"),
    join(catalogDirectory, "modelCatalog.sqlite-wal"),
    join(catalogDirectory, "modelCatalog.sqlite-shm"),
    ...listFiles(join(catalogDirectory, "backups")),
  ].filter(existsSync);
  if (knownFiles.length) verifyPrivateModelCatalogPaths(options.helperPath, knownFiles);
}

function assertLegacyIdentity(options: PrepareModelCatalogOptions, legacyCatalogDirectory: string) {
  const legacyDatabase = join(legacyCatalogDirectory, "modelCatalog.sqlite");
  const inspected = inspectPrivateModelCatalogPaths(options.helperPath, [
    legacyCatalogDirectory,
    legacyDatabase,
  ]);
  if (!inspected.items || inspected.items.length !== 2) {
    throw new ModelCatalogSecurityError("CATALOG_LEGACY_IDENTITY_AMBIGUOUS");
  }
  for (const item of inspected.items) {
    if (!item.exists || item.reparsePoint) {
      throw new ModelCatalogSecurityError("CATALOG_LEGACY_IDENTITY_AMBIGUOUS");
    }
    const trustedOwner = item.ownerSid === item.currentUserSid || item.ownerSid === "S-1-5-32-544";
    if (!trustedOwner) throw new ModelCatalogSecurityError("CATALOG_OWNER_UNTRUSTED");
  }
  if (!inside(legacyCatalogDirectory, options.localAppDataRoot)) {
    throw new ModelCatalogSecurityError("CATALOG_LEGACY_IDENTITY_AMBIGUOUS");
  }
  ensureFile(legacyDatabase);
}

function assertNoPendingSidecars(databasePath: string, cleanupStaleShm = false) {
  const walPath = `${databasePath}-wal`;
  const shmPath = `${databasePath}-shm`;
  if (existsSync(walPath) && statSync(walPath).size > 0) {
    throw new ModelCatalogSecurityError("CATALOG_WAL_PUBLISH_UNSAFE");
  }
  if (existsSync(shmPath)) {
    if (!cleanupStaleShm) throw new ModelCatalogSecurityError("CATALOG_WAL_PUBLISH_UNSAFE");
    // ACT: WAL 已为空时 SHM 只是派生索引；只读校验可能重建它，关闭连接后可在受控 staging 内清理。
    rmSync(shmPath, { force: true });
    if (existsSync(shmPath)) throw new ModelCatalogSecurityError("CATALOG_WAL_PUBLISH_UNSAFE");
  }
}

function checkpointAndValidate(
  databasePath: string,
  expected: { row: CatalogLogicalRow; buildScope: BuildScope },
) {
  const db = new Database(databasePath, { strict: true });
  try {
    db.exec("PRAGMA busy_timeout = 1500;");
    const checkpoint = db.query<{ busy: number; log: number; checkpointed: number }, []>(
      "PRAGMA wal_checkpoint(TRUNCATE)",
    ).get();
    if (!checkpoint || checkpoint.busy !== 0 || checkpoint.log >= 0 && checkpoint.checkpointed < checkpoint.log) {
      throw new ModelCatalogSecurityError("CATALOG_WAL_PUBLISH_UNSAFE");
    }
    const integrity = db.query<{ integrity_check: string }, []>("PRAGMA integrity_check").get();
    if (integrity?.integrity_check !== "ok") {
      throw new ModelCatalogSecurityError("CATALOG_WAL_PUBLISH_UNSAFE");
    }
  } finally {
    db.close();
  }
  assertNoPendingSidecars(databasePath);
  const readonly = new Database(databasePath, { readonly: true, strict: true });
  try {
    const integrity = readonly.query<{ integrity_check: string }, []>("PRAGMA integrity_check").get();
    if (integrity?.integrity_check !== "ok") {
      throw new ModelCatalogSecurityError("CATALOG_WAL_PUBLISH_UNSAFE");
    }
    const row = readonly.query<{ count: number }, []>("SELECT COUNT(*) AS count FROM catalog WHERE id = 1").get();
    if (row?.count !== 1) throw new ModelCatalogSecurityError("CATALOG_WAL_PUBLISH_UNSAFE");
    const published = readLogicalRowFromDatabase(readonly);
    if (published.schemaVersion !== 2 || rowDigest(published) !== rowDigest(expected.row)) {
      throw new ModelCatalogSecurityError("CATALOG_WAL_PUBLISH_UNSAFE");
    }
    const snapshot = readCatalogV2(readonly, expected.buildScope);
    const keys = parseKeys(published);
    const publishedKeys = Object.keys(keys).sort();
    const credentialKeys = Object.keys(snapshot.credentialRefs).sort();
    if (snapshot.revision !== published.revision
      || publishedKeys.length !== credentialKeys.length
      || publishedKeys.some((key, index) => key !== credentialKeys[index])) {
      throw new ModelCatalogSecurityError("CATALOG_WAL_PUBLISH_UNSAFE");
    }
  } finally {
    readonly.close();
  }
  assertNoPendingSidecars(databasePath, true);
}

function migrateLegacyCatalog(options: PrepareModelCatalogOptions, legacyCatalogDirectory: string) {
  assertLegacyIdentity(options, legacyCatalogDirectory);
  const catalogDirectory = options.catalogDirectory;
  const transactionId = crypto.randomUUID();
  const stagingDirectory = join(catalogDirectory, `.migration-${transactionId}`);
  if (existsSync(stagingDirectory)) throw new ModelCatalogSecurityError("CATALOG_LOCATION_CONFLICT");
  mkdirSync(stagingDirectory, { mode: 0o700 });
  securePrivateModelCatalogTree(options.helperPath, catalogDirectory, stagingDirectory);
  verifyPrivateModelCatalogPaths(options.helperPath, [stagingDirectory]);

  const sourcePath = join(legacyCatalogDirectory, "modelCatalog.sqlite");
  const stagingPath = join(stagingDirectory, "modelCatalog.sqlite");
  const sourceBefore = readLogicalRow(sourcePath);
  const source = new Database(sourcePath, { readonly: true, strict: true });
  try {
    source.query("VACUUM INTO ?").run(stagingPath);
  } catch {
    throw new ModelCatalogSecurityError("LEGACY_SNAPSHOT_UNSUPPORTED");
  } finally {
    source.close();
  }
  const sourceAfter = readLogicalRow(sourcePath);
  if (rowDigest(sourceBefore) !== rowDigest(sourceAfter)) {
    throw new ModelCatalogSecurityError("LEGACY_CATALOG_BUSY");
  }
  securePrivateModelCatalogTree(options.helperPath, catalogDirectory, stagingDirectory);
  verifyPrivateModelCatalogPaths(options.helperPath, [stagingPath]);

  const copiedBeforeMigration = readLogicalRow(stagingPath);
  if (copiedBeforeMigration.revision !== sourceBefore.revision
    || copiedBeforeMigration.config !== sourceBefore.config
    || copiedBeforeMigration.keys !== sourceBefore.keys) {
    throw new ModelCatalogSecurityError("LEGACY_SNAPSHOT_UNSUPPORTED");
  }

  let storedCredentials = 0;
  let unavailableCredentials = 0;
  let migratedLogicalRow: CatalogLogicalRow;
  const db = new Database(stagingPath, { strict: true });
  try {
    db.exec("PRAGMA busy_timeout = 1500; PRAGMA journal_mode = WAL;");
    const schema = catalogSchemaState(db);
    if (schema === "missing") throw new ModelCatalogSecurityError("LEGACY_SNAPSHOT_UNSUPPORTED");
    const stagingBackups = join(stagingDirectory, "backups");
    mkdirSync(stagingBackups, { recursive: true, mode: 0o700 });
    securePrivateModelCatalogTree(options.helperPath, stagingDirectory, stagingBackups);
    const backupName = schema === "v1" ? "modelCatalog-v1" : "modelCatalog-snapshot";
    const backupPath = join(stagingBackups, `${backupName}-${Date.now()}-${transactionId}.sqlite`);
    backupCatalogDatabase(db, backupPath);
    securePrivateModelCatalogFiles(options.helperPath, stagingBackups, [backupPath]);
    if (schema === "v1") {
      migrateCatalogV1ToV2(db, { migratedAt: options.now, buildScope: options.buildScope });
    }
    const migrated = readCatalogV2(db, options.buildScope);
    migratedLogicalRow = readLogicalRow(stagingPath);
    const migratedKeys = parseKeys(migratedLogicalRow);
    const sourceKeys = parseKeys(sourceBefore);
    if (!sameStringMap(migratedKeys, sourceKeys)
      || !sameStringMap(
        Object.fromEntries(Object.keys(migrated.credentialRefs).map(key => [key, key])),
        Object.fromEntries(Object.keys(sourceKeys).map(key => [key, key])),
      )) {
      throw new ModelCatalogSecurityError("LEGACY_SNAPSHOT_UNSUPPORTED");
    }
    const protection = options.openProtection();
    try {
      for (const cipher of Object.values(migratedKeys)) {
        if (protection.canOpen(cipher)) storedCredentials++;
        else unavailableCredentials++;
      }
    } finally {
      protection.close?.();
    }
    if (Object.keys(migratedKeys).length > 0 && storedCredentials === 0
      && !inside(legacyCatalogDirectory, options.localAppDataRoot)) {
      throw new ModelCatalogSecurityError("CATALOG_LEGACY_IDENTITY_AMBIGUOUS");
    }

    const checkpoint = db.query<{ busy: number; log: number; checkpointed: number }, []>(
      "PRAGMA wal_checkpoint(TRUNCATE)",
    ).get();
    if (!checkpoint || checkpoint.busy !== 0 || checkpoint.log >= 0 && checkpoint.checkpointed < checkpoint.log) {
      throw new ModelCatalogSecurityError("CATALOG_WAL_PUBLISH_UNSAFE");
    }
    const integrity = db.query<{ integrity_check: string }, []>("PRAGMA integrity_check").get();
    if (integrity?.integrity_check !== "ok") {
      throw new ModelCatalogSecurityError("CATALOG_WAL_PUBLISH_UNSAFE");
    }
  } finally {
    db.close();
  }

  checkpointAndValidate(stagingPath, { row: migratedLogicalRow!, buildScope: options.buildScope });
  securePrivateModelCatalogTree(options.helperPath, catalogDirectory, stagingDirectory);
  const backupFiles = listFiles(join(stagingDirectory, "backups"));
  if (backupFiles.length === 0) throw new ModelCatalogSecurityError("CATALOG_WAL_PUBLISH_UNSAFE");
  const backupRoot = join(stagingDirectory, "backups");
  const backupDigests = new Map(
    backupFiles.map(path => [relative(backupRoot, path), digest(readFileSync(path))]),
  );
  const publishedBackups = join(options.backupDirectory, `migration-${transactionId}`);
  if (existsSync(publishedBackups)) throw new ModelCatalogSecurityError("CATALOG_LOCATION_CONFLICT");
  mkdirSync(publishedBackups, { recursive: false, mode: 0o700 });
  securePrivateModelCatalogTree(options.helperPath, options.backupDirectory, publishedBackups);
  verifyPrivateModelCatalogPaths(options.helperPath, [publishedBackups]);
  for (const backupFile of backupFiles) {
    const relativePath = relative(backupRoot, backupFile);
    const destination = join(publishedBackups, relativePath);
    if (existsSync(destination)) throw new ModelCatalogSecurityError("CATALOG_LOCATION_CONFLICT");
    renameSync(backupFile, destination);
    verifyPrivateModelCatalogPaths(options.helperPath, [destination]);
    if (digest(readFileSync(destination)) !== backupDigests.get(relativePath)) {
      throw new ModelCatalogSecurityError("CATALOG_WAL_PUBLISH_UNSAFE");
    }
  }
  verifyPrivateModelCatalogPaths(options.helperPath, [publishedBackups, ...listFiles(publishedBackups)]);

  const finalDatabase = join(catalogDirectory, "modelCatalog.sqlite");
  const receiptPath = join(catalogDirectory, "catalog-migration.json");
  if (existsSync(finalDatabase) || existsSync(receiptPath)) {
    throw new ModelCatalogSecurityError("CATALOG_LOCATION_CONFLICT");
  }
  renameSync(stagingPath, finalDatabase);
  try {
    verifyPrivateModelCatalogPaths(options.helperPath, [finalDatabase]);
    checkpointAndValidate(finalDatabase, { row: migratedLogicalRow!, buildScope: options.buildScope });
    const finalRow = migratedLogicalRow!;
    const receipt: MigrationReceipt = {
      schemaVersion: 1,
      transactionId,
      sourcePathHash: digest(normalizedPath(legacyCatalogDirectory)),
      sourceRevision: sourceBefore.revision,
      targetRevision: finalRow.revision,
      keyValueDigest: digest(sourceBefore.keys),
      storedCredentials,
      unavailableCredentials,
      mainSha256: digest(readFileSync(finalDatabase)),
      backupSha256: listFiles(publishedBackups).map(path => digest(readFileSync(path))),
      completedAt: new Date(options.now).toISOString(),
    };
    writeAtomicSync(receiptPath, `${JSON.stringify(receipt, null, 2)}\n`, { exclusive: true, mode: 0o600 });
    securePrivateModelCatalogFiles(options.helperPath, catalogDirectory, [receiptPath]);
  } catch (error) {
    try {
      if (existsSync(receiptPath)) {
        renameSync(receiptPath, join(stagingDirectory, "catalog-migration.rejected.json"));
      }
      renameSync(finalDatabase, join(stagingDirectory, "modelCatalog.rejected.sqlite"));
    } catch {
      throw new ModelCatalogSecurityError("CATALOG_PUBLISH_ROLLBACK_FAILED");
    }
    throw error;
  }
}

export function prepareModelCatalogDirectory(options: PrepareModelCatalogOptions) {
  const expectedCatalog = join(options.userDataRoot, localModelCatalogDirectory);
  if (resolve(expectedCatalog) !== resolve(options.catalogDirectory)
    || resolve(join(options.catalogDirectory, "backups")) !== resolve(options.backupDirectory)) {
    throw new ModelCatalogSecurityError("CATALOG_SECURITY_PATH_INVALID");
  }
  const legacyDirectory = options.legacyCatalogDirectory
    && resolve(options.legacyCatalogDirectory) !== resolve(options.catalogDirectory)
    ? options.legacyCatalogDirectory
    : undefined;
  return withMigrationMutex(options.userDataRoot, () => {
    ensurePrivateModelCatalogRoot(options);
    const formalState = inspectCatalogDatabaseState(
      join(options.catalogDirectory, "modelCatalog.sqlite"),
      options.buildScope,
    );
    let legacyState: CatalogDatabaseState = { status: "missing" };
    if (formalState.status === "missing" && legacyDirectory
      && existsSync(join(legacyDirectory, "modelCatalog.sqlite"))) {
      assertLegacyIdentity(options, legacyDirectory);
      legacyState = inspectCatalogDatabaseState(
        join(legacyDirectory, "modelCatalog.sqlite"),
        options.buildScope,
      );
    }
    const action = selectCatalogPreparationAction(formalState, legacyState);
    if (action === "fail-formal") {
      throw new ModelCatalogSecurityError(
        formalState.status === "invalid" ? formalState.reason : "CATALOG_LOCATION_CONFLICT",
      );
    }
    if (action === "fail-legacy") {
      throw new ModelCatalogSecurityError(
        legacyState.status === "invalid" ? legacyState.reason : "CATALOG_LOCATION_CONFLICT",
      );
    }
    if (action === "migrate-legacy") {
      migrateLegacyCatalog(options, legacyDirectory!);
    }
    ensurePrivateModelCatalogRoot(options);
    verifyRunningFiles(options, options.catalogDirectory);
    return options.catalogDirectory;
  });
}
