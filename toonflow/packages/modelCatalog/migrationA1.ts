import { Database } from "bun:sqlite";
import {
  CatalogV2Error,
  catalogError,
  clearDefaultModel,
  initialCatalogWriteEpoch,
  inspectCapabilityCompatibility,
  modelCatalogSchemaVersion,
  repairLegacyCatalogProfiles,
  validateCatalogV2,
  type CatalogSnapshotV2,
  type CatalogLookupPurpose,
  type Connection,
  type Model,
  type ModelCapability,
  type ModelCatalogV2,
  type ModelReference,
} from "./catalogV2";
import {
  canonicalEffectiveEndpoint,
  capabilityIds,
  endpointSemanticallyEqual,
  getProtocolDescriptor,
  isCapabilityId,
  isProfileId,
  isProtocolId,
  resolveAdapter,
  supportedProfileVersions,
  type BuildScope,
  type CapabilityId,
  type ProfileId,
  type ProtocolId,
} from "./protocolRegistryA1";

export type LegacyHeaderV1 = {
  name: string;
  value: string;
};

export type LegacyCatalogModelV1 = {
  id: string;
  name: string;
  enabled: boolean;
  capabilities: string[];
  api?: string;
  contextWindow?: number;
  maxOutput?: number;
  reasoning?: boolean;
  adapter?: string;
};

export type LegacyCatalogProviderV1 = {
  id: string;
  name: string;
  baseUrl: string;
  api: string;
  enabled: boolean;
  models: LegacyCatalogModelV1[];
  headers: LegacyHeaderV1[];
  timeout: number;
  retries: number;
  organization: string;
  anthropicVersion: string;
  anthropicBeta: string;
};

export type LegacyCatalogV1 = {
  providers: LegacyCatalogProviderV1[];
  defaults: Partial<Record<CapabilityId, {
    providerId: string;
    modelId: string;
  }>>;
};

export type MigrationA1Options = {
  migratedAt: number;
  buildScope: BuildScope;
};

export type MigrationA1Result = {
  migrated: boolean;
  revision: number;
  connectionCount: number;
  modelCount: number;
  credentialCount: number;
  clearedDefaults: CapabilityId[];
};

type CatalogRowV1 = {
  revision: number;
  config: string;
  keys: string;
};

type CatalogRowV2 = CatalogRowV1 & {
  schemaVersion: number;
  writeEpoch: number;
};

type CatalogRowAny = CatalogRowV2 | CatalogRowV1;

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isText(value: unknown, maxLength: number): value is string {
  return typeof value === "string" && value.length <= maxLength && !/[\u0000-\u001f\u007f]/.test(value);
}

function isSafeInteger(value: unknown, min = 0): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= min;
}

function isConnectionId(value: unknown): value is string {
  return isText(value, 160) && /^[a-z][a-zA-Z0-9]{0,95}$/.test(value);
}

function isModelId(value: unknown): value is string {
  return isText(value, 160) && value.trim().length > 0 && !/\s/.test(value)
    && !["__proto__", "constructor", "prototype"].includes(value);
}

function invalid(message: string): never {
  catalogError("INVALID_CATALOG", message);
}

function parseObject(text: string, label: string): Record<string, unknown> {
  try {
    const value = JSON.parse(text) as unknown;
    if (!isRecord(value)) invalid(`${label} must be a JSON object.`);
    return value;
  } catch (error) {
    if (error instanceof CatalogV2Error) throw error;
    invalid(`${label} is not valid JSON.`);
  }
}

function parseLegacyCatalog(value: unknown): LegacyCatalogV1 {
  if (!isRecord(value) || !Array.isArray(value.providers) || !isRecord(value.defaults)) {
    invalid("Legacy catalog shape is invalid.");
  }
  if (value.providers.length > 32) invalid("Legacy catalog has too many providers.");
  return value as LegacyCatalogV1;
}

function validateLegacyProvider(provider: unknown): asserts provider is LegacyCatalogProviderV1 {
  if (!isRecord(provider)) invalid("Legacy provider shape is invalid.");
  if (!isConnectionId(provider.id)
    || !isText(provider.name, 160) || !provider.name.trim()
    || !isText(provider.baseUrl, 2048)
    || !isProtocolId(provider.api)
    || typeof provider.enabled !== "boolean"
    || !Array.isArray(provider.models) || provider.models.length > 64
    || !Array.isArray(provider.headers) || provider.headers.length > 32
    || !isSafeInteger(provider.timeout, 1)
    || !isSafeInteger(provider.retries)
    || !isText(provider.organization, 128)
    || !isText(provider.anthropicVersion, 32)
    || !isText(provider.anthropicBeta, 200)) {
    invalid("Legacy provider shape is invalid.");
  }
  try {
    canonicalEffectiveEndpoint(provider.api, provider.baseUrl);
  } catch {
    invalid("Legacy provider endpoint is invalid.");
  }
  for (const header of provider.headers) {
    if (!isRecord(header) || !isText(header.name, 80) || !isText(header.value, 1024)) {
      invalid("Legacy provider header is invalid.");
    }
  }
}

function profileForLegacyAdapter(adapter: string | undefined, capabilityId: CapabilityId): ProfileId | undefined {
  // V1 的 `kling-video-omni` 适配器没有可执行的静态 Profile；迁移到真实存在的 Kling 4.0 视频 Profile，
  // 由 buildVideoRequest 依据迁移保留的远端模型 ID（kling-video-omni-4.0）选择 omni 入口。
  if (adapter === "kling-video-omni" && capabilityId === "video") return "klingVideo4";
  if (adapter === "loopback-image" && capabilityId === "image") return "loopbackImage";
  if (adapter === "loopback-video" && capabilityId === "video") return "loopbackVideo";
  return undefined;
}

function createConnectionConfig(provider: LegacyCatalogProviderV1): Record<string, unknown> {
  const descriptor = getProtocolDescriptor(provider.api as ProtocolId);
  const allConfig: Record<string, unknown> = {
    timeout: provider.timeout,
    retries: provider.retries,
    headers: provider.headers,
    organization: provider.organization,
    anthropicVersion: provider.anthropicVersion,
    anthropicBeta: provider.anthropicBeta,
  };
  return Object.fromEntries(descriptor.allowedConnectionConfigKeys.map(key => [key, allConfig[key]]));
}

function createCapabilities(model: LegacyCatalogModelV1): ModelCapability[] {
  const seen = new Set<CapabilityId>();
  return model.capabilities.map(rawCapability => {
    if (!isCapabilityId(rawCapability) || seen.has(rawCapability)) invalid("Legacy model capability is invalid.");
    seen.add(rawCapability);
    const profileId = profileForLegacyAdapter(model.adapter, rawCapability);
    if (model.adapter && !profileId) invalid("Legacy media adapter does not match the model capability.");
    return {
      id: rawCapability,
      profile: profileId ? { id: profileId, version: supportedProfileVersions[profileId] } : undefined,
    };
  });
}

function isDefaultEligible(
  connection: Connection,
  model: Model,
  capability: ModelCapability,
  buildScope: BuildScope,
) {
  if (!connection.enabled || connection.archivedAt != null || !model.enabled || model.archivedAt != null) return false;
  return resolveAdapter({
    protocolId: connection.protocolId,
    capabilityId: capability.id,
    profile: capability.profile,
    buildScope,
  }).status === "resolved";
}

export function migrateLegacyCatalogData(
  value: unknown,
  keysValue: unknown,
  options: MigrationA1Options,
): { catalog: ModelCatalogV2; keys: Record<string, string>; clearedDefaults: CapabilityId[] } {
  if (!isSafeInteger(options.migratedAt) || !["development", "test", "production"].includes(options.buildScope)) {
    invalid("Migration options are invalid.");
  }
  const legacy = parseLegacyCatalog(value);
  if (!isRecord(keysValue)) invalid("Legacy credential index is invalid.");
  const keys: Record<string, string> = {};
  for (const [connectionId, cipher] of Object.entries(keysValue)) {
    if (!isConnectionId(connectionId) || !isText(cipher, 1024 * 1024) || !cipher) {
      invalid("Legacy credential index is invalid.");
    }
    keys[connectionId] = cipher;
  }

  const connections: Connection[] = [];
  const models: Model[] = [];
  for (const provider of legacy.providers as unknown[]) {
    if (!isRecord(provider)) invalid("Legacy provider shape is invalid.");
    validateLegacyProvider(provider);
    connections.push({
      id: provider.id,
      name: provider.name.trim(),
      protocolId: provider.api as ProtocolId,
      endpoint: provider.baseUrl.trim(),
      enabled: provider.enabled,
      config: createConnectionConfig(provider) as Connection["config"],
      createdAt: options.migratedAt,
      updatedAt: options.migratedAt,
    });
    for (const legacyModel of provider.models) {
      if (!isModelId(legacyModel.id)
        || !isText(legacyModel.name, 160)
        || typeof legacyModel.enabled !== "boolean"
        || !Array.isArray(legacyModel.capabilities) || !legacyModel.capabilities.length
        || legacyModel.api != null && !isProtocolId(legacyModel.api)
        || legacyModel.adapter != null && !["loopback-image", "loopback-video", "kling-video-omni"].includes(legacyModel.adapter)) {
        invalid("Legacy model shape is invalid.");
      }
      if (provider.api === "kling-video" && (legacyModel.adapter !== "kling-video-omni"
        || legacyModel.capabilities.some(capability => capability !== "video"))) {
        invalid("Legacy Kling model is invalid.");
      }
      models.push({
        id: legacyModel.id,
        connectionId: provider.id,
        remoteModelId: legacyModel.id,
        displayName: legacyModel.name,
        enabled: legacyModel.enabled,
        capabilities: createCapabilities(legacyModel),
        limits: legacyModel.contextWindow != null || legacyModel.maxOutput != null || legacyModel.reasoning != null
          ? {
              contextWindow: legacyModel.contextWindow,
              maxOutput: legacyModel.maxOutput,
              reasoning: legacyModel.reasoning,
            }
          : undefined,
        legacy: legacyModel.api || legacyModel.adapter
          ? {
              protocolOverride: legacyModel.api as ProtocolId | undefined,
              adapterId: legacyModel.adapter,
            }
          : undefined,
        createdAt: options.migratedAt,
        updatedAt: options.migratedAt,
      });
    }
  }

  const connectionIds = new Set(connections.map(connection => connection.id));
  for (const connectionId of Object.keys(keys)) {
    if (!connectionIds.has(connectionId)) catalogError("ORPHAN_CREDENTIAL", "Credential index has no matching connection.");
  }

  const defaults: ModelCatalogV2["defaults"] = {};
  const clearedDefaults: CapabilityId[] = [];
  for (const [rawCapability, rawReference] of Object.entries(legacy.defaults)) {
    if (!isCapabilityId(rawCapability)
      || !isRecord(rawReference)
      || !isConnectionId(rawReference.providerId)
      || !isModelId(rawReference.modelId)) {
      invalid("Legacy default reference is invalid.");
    }
    const connection = connections.find(item => item.id === rawReference.providerId);
    const model = models.find(item => item.connectionId === rawReference.providerId && item.id === rawReference.modelId);
    const capability = model?.capabilities.find(item => item.id === rawCapability);
    if (!connection || !model || !capability || !isDefaultEligible(connection, model, capability, options.buildScope)) {
      clearedDefaults.push(rawCapability);
      continue;
    }
    defaults[rawCapability] = {
      connectionId: rawReference.providerId,
      modelId: rawReference.modelId,
    };
  }

  const catalog: ModelCatalogV2 = { connections, models, defaults };
  validateCatalogV2(catalog, keys, options.buildScope);
  return { catalog, keys, clearedDefaults };
}

export const catalogV2SchemaSql = `
  CREATE TABLE IF NOT EXISTS catalog (
    id INTEGER PRIMARY KEY CHECK(id = 1),
    revision INTEGER NOT NULL CHECK(revision >= 0),
    schemaVersion INTEGER NOT NULL CHECK(schemaVersion >= 2),
    writeEpoch INTEGER NOT NULL CHECK(writeEpoch >= 1),
    config TEXT NOT NULL,
    keys TEXT NOT NULL
  );
  INSERT OR IGNORE INTO catalog(id, revision, schemaVersion, writeEpoch, config, keys)
  VALUES(1, 0, 2, 1, '{"connections":[],"models":[],"defaults":{}}', '{}');
`;

export const catalogV2GuardSql = `
  CREATE TRIGGER IF NOT EXISTS catalogGuardUpdate
  BEFORE UPDATE ON catalog
  WHEN OLD.schemaVersion > 1 AND NEW.writeEpoch <= OLD.writeEpoch
  BEGIN
    SELECT RAISE(ABORT, 'MODEL_CATALOG_READ_ONLY_FOR_OLDER_APP');
  END;
  CREATE TRIGGER IF NOT EXISTS catalogGuardDelete
  BEFORE DELETE ON catalog
  WHEN OLD.schemaVersion > 1
  BEGIN
    SELECT RAISE(ABORT, 'MODEL_CATALOG_READ_ONLY_FOR_OLDER_APP');
  END;
`;

export function initializeCatalogV2(db: Database, buildScope: BuildScope = "production") {
  db.exec(`${catalogV2SchemaSql}${catalogV2GuardSql}`);
  return readCatalogV2(db, buildScope);
}

export function createLegacyCatalogV1(
  db: Database,
  row: {
    revision: number;
    config: LegacyCatalogV1;
    keys: Record<string, string>;
  },
) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS catalog (
      id INTEGER PRIMARY KEY CHECK(id = 1),
      revision INTEGER NOT NULL,
      config TEXT NOT NULL,
      keys TEXT NOT NULL
    );
  `);
  db.query("INSERT OR REPLACE INTO catalog(id, revision, config, keys) VALUES(1, ?, ?, ?)")
    .run(row.revision, JSON.stringify(row.config), JSON.stringify(row.keys));
}

export function catalogTableColumns(db: Database) {
  return new Set(db.query<{ name: string }, []>("PRAGMA table_info(catalog)").all().map(row => row.name));
}

export function catalogSchemaState(db: Database) {
  const columns = catalogTableColumns(db);
  if (!columns.size) return "missing" as const;
  if (columns.has("schemaVersion") && columns.has("writeEpoch")) return "v2" as const;
  return "v1" as const;
}

function readAnyRow(db: Database, hasMetadataColumns: boolean): CatalogRowAny {
  if (hasMetadataColumns) {
    return db.query<CatalogRowV2, []>(
      "SELECT revision, schemaVersion, writeEpoch, config, keys FROM catalog WHERE id = 1",
    ).get() ?? invalid("Catalog row does not exist.");
  }
  return db.query<CatalogRowV1, []>("SELECT revision, config, keys FROM catalog WHERE id = 1").get()
    ?? invalid("Catalog row does not exist.");
}

function parseKeys(text: string) {
  const keys = parseObject(text, "Credential index");
  for (const [connectionId, cipher] of Object.entries(keys)) {
    if (!isConnectionId(connectionId) || !isText(cipher, 1024 * 1024) || !cipher) {
      invalid("Credential index is invalid.");
    }
  }
  return keys as Record<string, string>;
}

export function readCatalogV2(db: Database, buildScope: BuildScope = "production"): CatalogSnapshotV2 {
  const columns = catalogTableColumns(db);
  if (!columns.has("schemaVersion") || !columns.has("writeEpoch")) {
    catalogError("MIGRATION_REQUIRED", "Catalog v2 metadata columns are missing.");
  }
  const row = readAnyRow(db, true) as CatalogRowV2;
  if (row.schemaVersion > modelCatalogSchemaVersion) {
    catalogError("UNSUPPORTED_SCHEMA_VERSION", "Catalog schema is newer than this application supports.");
  }
  if (row.schemaVersion !== modelCatalogSchemaVersion) {
    catalogError("MIGRATION_REQUIRED", "Catalog migration is required before this application can read it.");
  }
  const config = parseObject(row.config, "Catalog config");
  const keys = parseKeys(row.keys);
  const catalog = validateCatalogV2(repairLegacyCatalogProfiles(config), keys, buildScope);
  const compatibility = inspectCapabilityCompatibility(catalog);
  return {
    revision: row.revision,
    schemaVersion: modelCatalogSchemaVersion,
    writeEpoch: row.writeEpoch,
    catalog,
    credentialRefs: Object.fromEntries(Object.keys(keys).map(connectionId => [connectionId, "stored"])) as Record<string, "stored">,
    credentialStatus: Object.fromEntries(Object.keys(keys).map(connectionId => [connectionId, "stored"])) as Record<string, "stored">,
    compatibility,
    buildScope,
  };
}

export function migrateCatalogV1ToV2(db: Database, options: MigrationA1Options): MigrationA1Result {
  if (!isSafeInteger(options.migratedAt)) invalid("Migration timestamp is invalid.");
  const initialColumns = catalogTableColumns(db);
  if (!initialColumns.size) invalid("Catalog table does not exist.");
  const initialRow = readAnyRow(db, initialColumns.has("schemaVersion") && initialColumns.has("writeEpoch"));
  if ("schemaVersion" in initialRow) {
    if (initialRow.schemaVersion > modelCatalogSchemaVersion) {
      catalogError("UNSUPPORTED_SCHEMA_VERSION", "Catalog schema is newer than this migration supports.");
    }
    if (initialRow.schemaVersion === modelCatalogSchemaVersion) {
      const current = readCatalogV2(db, options.buildScope);
      return {
        migrated: false,
        revision: current.revision,
        connectionCount: current.catalog.connections.length,
        modelCount: current.catalog.models.length,
        credentialCount: Object.keys(current.credentialRefs).length,
        clearedDefaults: [],
      };
    }
    if (initialRow.schemaVersion !== 1) {
      catalogError("UNSUPPORTED_SCHEMA_VERSION", "Catalog schema version is not supported by this prototype.");
    }
  }

  const legacyConfig = parseObject(initialRow.config, "Legacy catalog config");
  const legacyKeys = parseObject(initialRow.keys, "Legacy credential index");
  const migrated = migrateLegacyCatalogData(legacyConfig, legacyKeys, options);

  db.exec("BEGIN IMMEDIATE");
  try {
    const columns = catalogTableColumns(db);
    const current = readAnyRow(db, columns.has("schemaVersion") && columns.has("writeEpoch"));
    if (current.revision !== initialRow.revision || current.config !== initialRow.config || current.keys !== initialRow.keys) {
      catalogError("REVISION_CONFLICT", "Catalog changed while migration was being prepared.");
    }
    if (!columns.has("schemaVersion")) {
      db.exec("ALTER TABLE catalog ADD COLUMN schemaVersion INTEGER NOT NULL DEFAULT 1");
    }
    if (!columns.has("writeEpoch")) {
      db.exec("ALTER TABLE catalog ADD COLUMN writeEpoch INTEGER NOT NULL DEFAULT 0");
    }
    db.query(
      "UPDATE catalog SET revision = ?, schemaVersion = ?, writeEpoch = ?, config = ?, keys = ? WHERE id = 1",
    ).run(
      current.revision + 1,
      modelCatalogSchemaVersion,
      initialCatalogWriteEpoch,
      JSON.stringify(migrated.catalog),
      current.keys,
    );
    db.exec(catalogV2GuardSql);
    db.exec("COMMIT");
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // SQLite may already have rolled back the transaction.
    }
    throw error;
  }

  const saved = readCatalogV2(db, options.buildScope);
  return {
    migrated: true,
    revision: saved.revision,
    connectionCount: saved.catalog.connections.length,
    modelCount: saved.catalog.models.length,
    credentialCount: Object.keys(saved.credentialRefs).length,
    clearedDefaults: migrated.clearedDefaults,
  };
}

export function updateCatalogV2<T>(
  db: Database,
  expectedRevision: number,
  buildScope: BuildScope,
  mutate: (catalog: ModelCatalogV2, keys: Record<string, string>, row: CatalogRowV2) => {
    catalog: ModelCatalogV2;
    keys: Record<string, string>;
    result: T;
  },
) {
  const transaction = db.transaction(() => {
    const current = readCatalogV2(db, buildScope);
    if (current.compatibility.catalogReadOnly) {
      catalogError("UNSUPPORTED_SCHEMA_VERSION", "Catalog contains a newer capability schema and is read-only.");
    }
    if (current.revision !== expectedRevision) {
      catalogError("REVISION_CONFLICT", "Catalog revision changed; reload before saving.");
    }
    const row = readAnyRow(db, true) as CatalogRowV2;
    const keys = parseKeys(row.keys);
    const mutation = mutate(current.catalog, keys, row);
    validateCatalogV2(mutation.catalog, mutation.keys, buildScope);
    db.query(
      "UPDATE catalog SET revision = ?, schemaVersion = ?, writeEpoch = ?, config = ?, keys = ? WHERE id = 1",
    ).run(
      row.revision + 1,
      modelCatalogSchemaVersion,
      row.writeEpoch + 1,
      JSON.stringify(mutation.catalog),
      JSON.stringify(mutation.keys),
    );
    return {
      result: mutation.result,
      revision: row.revision + 1,
      writeEpoch: row.writeEpoch + 1,
    };
  });
  return transaction();
}

export function backupCatalogDatabase(db: Database, targetPath: string) {
  if (!targetPath.trim()) invalid("Catalog backup path is invalid.");
  db.query("VACUUM INTO ?").run(targetPath);
  let backup: Database | undefined;
  try {
    backup = new Database(targetPath, { readonly: true, strict: true });
    const integrity = backup.query<{ integrity_check: string }, []>("PRAGMA integrity_check").get();
    if (integrity?.integrity_check !== "ok") invalid("Catalog backup integrity check failed.");
    const row = backup.query<{ count: number }, []>("SELECT COUNT(*) AS count FROM catalog WHERE id = 1").get();
    if (row?.count !== 1) invalid("Catalog backup does not contain the catalog row.");
  } finally {
    backup?.close();
  }
  return { path: targetPath };
}

export function updateConnectionEndpointA1(
  db: Database,
  input: {
    revision: number;
    connectionId: string;
    endpoint: string;
    credentialAction: "preserve" | "replace" | "clear";
    secret?: string;
    updatedAt: number;
    buildScope: BuildScope;
  },
) {
  if (!isSafeInteger(input.updatedAt)) invalid("Connection update timestamp is invalid.");
  return updateCatalogV2(db, input.revision, input.buildScope, (catalog, keys) => {
    const connection = catalog.connections.find(item => item.id === input.connectionId);
    if (!connection) catalogError("CONNECTION_NOT_FOUND", "Connection does not exist.");
    try {
      canonicalEffectiveEndpoint(connection.protocolId, input.endpoint);
    } catch {
      catalogError("INVALID_ENDPOINT", "Connection endpoint is invalid.");
    }
    if (input.credentialAction === "replace") {
      if (!isText(input.secret, 4096)) {
        catalogError("INVALID_CREDENTIAL_ACTION", "A replacement credential is required.");
      }
      if (!input.secret.trim()) {
        catalogError("INVALID_CREDENTIAL_ACTION", "A replacement credential is required.");
      }
    }
    if (!["preserve", "replace", "clear"].includes(input.credentialAction)) {
      catalogError("INVALID_CREDENTIAL_ACTION", "Credential action is invalid.");
    }

    const endpointChanged = !endpointSemanticallyEqual(connection.protocolId, connection.endpoint, input.endpoint);
    const nextKeys = { ...keys };
    let credentialAction: "preserved" | "replaced" | "cleared" = "preserved";
    if (input.credentialAction === "replace") {
      nextKeys[connection.id] = input.secret!;
      credentialAction = "replaced";
    } else if (input.credentialAction === "clear" || endpointChanged) {
      delete nextKeys[connection.id];
      credentialAction = "cleared";
    }
    const nextConnection = {
      ...connection,
      endpoint: input.endpoint.trim(),
      updatedAt: input.updatedAt,
    };
    const nextCatalog = {
      ...catalog,
      connections: catalog.connections.map(item => item.id === connection.id ? nextConnection : item),
    };
    return { catalog: nextCatalog, keys: nextKeys, result: { credentialAction } };
  });
}

export function clearDefaultModelA1(
  db: Database,
  input: {
    revision: number;
    capabilityId: CapabilityId;
    expected: ModelReference;
    confirmed: boolean;
    buildScope: BuildScope;
  },
) {
  return updateCatalogV2(db, input.revision, input.buildScope, (catalog, keys) => {
    const nextCatalog = clearDefaultModel(catalog, {
      capabilityId: input.capabilityId,
      expected: input.expected,
      confirmed: input.confirmed,
    });
    return {
      catalog: nextCatalog,
      keys,
      result: { cleared: input.capabilityId },
    };
  });
}

export type CredentialLookupA1 = {
  purpose: CatalogLookupPurpose;
  connectionId: string;
  operation: "readMetadata" | "queryExistingTask";
};

export function resolveHistoricalTaskA1(catalog: ModelCatalogV2, connectionId: string): CredentialLookupA1 {
  const connection = catalog.connections.find(item => item.id === connectionId);
  if (!connection) catalogError("CONNECTION_NOT_FOUND", "Connection does not exist.");
  return {
    purpose: "historyRecovery",
    connectionId,
    operation: "queryExistingTask",
  };
}

export function assertA1NoCredentialIndexKeys(value: Record<string, unknown>) {
  const allowed = new Set([
    "connectionId",
    "modelId",
    "remoteModelId",
    "displayName",
    "protocolId",
    "capabilityId",
    "profile",
    "adapterId",
    "executionKind",
    "capabilityDescriptorVersion",
    "capabilitySettingsVersion",
  ]);
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) invalid("Execution snapshot contains a field outside the non-sensitive allowlist.");
  }
}

export function profileVersion(profileId: ProfileId) {
  if (!isProfileId(profileId)) invalid("Profile ID is invalid.");
  return supportedProfileVersions[profileId];
}

export function availableCapabilityIds() {
  return [...capabilityIds];
}
