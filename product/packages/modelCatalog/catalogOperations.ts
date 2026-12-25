import {
  CatalogV2Error,
  catalogError,
  isCatalogConnectionId,
  isCatalogModelId,
  isDefaultReferenceEligible,
  validateCatalogV2,
  type Connection,
  type JsonValue,
  type Model,
  type ModelCapability,
  type ModelCatalogV2,
  type ModelLimits,
  type ModelReference,
} from "./catalogV2";
import {
  canonicalEffectiveEndpoint,
  capabilityIds,
  endpointSemanticallyEqual,
  getProtocolDescriptor,
  type CapabilityId,
  isCapabilityId,
  isProfileId,
  isProtocolId,
  resolveAdapter,
  supportedProfileVersions,
  type BuildScope,
  type ProtocolId,
} from "./protocolRegistryA1";
import {
  klingCatalogModelByKey,
  type KlingCatalogModel,
} from "./klingCatalog";
import {
  happywanCatalogModelByKey,
  type HappywanCatalogModel,
} from "./happywanCatalog";

export type CatalogCredentialAction = "preserve" | "replace" | "clear";

export type ConnectionEditorInput = {
  name: string;
  protocolId: ProtocolId;
  endpoint: string;
  enabled: boolean;
  config: Record<string, JsonValue>;
};

export type ModelEditorInput = {
  id: string;
  remoteModelId: string;
  displayName: string;
  enabled: boolean;
  capabilities: ModelCapability[];
  limits?: ModelLimits;
};

function isRecordValue(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function validateModelEditorInputs(value: unknown, protocolId: ProtocolId): ModelEditorInput[] {
  if (!Array.isArray(value)) catalogError("INVALID_CATALOG", "Discovered model list is invalid.");
  const capabilities = getProtocolDescriptor(protocolId).capabilities;
  return value.map(item => {
    if (!isRecordValue(item)
      || !isCatalogModelId(item.id)
      || typeof item.remoteModelId !== "string" || !item.remoteModelId.trim() || item.remoteModelId.length > 256
      || /[\u0000-\u001f\u007f]/.test(item.remoteModelId)
      || typeof item.displayName !== "string" || item.displayName.length > 160
      || /[\u0000-\u001f\u007f]/.test(item.displayName)
      || typeof item.enabled !== "boolean"
      || !Array.isArray(item.capabilities) || !item.capabilities.length
      || item.limits != null && !isRecordValue(item.limits)
      || item.legacy != null) {
      catalogError("INVALID_CATALOG", "Discovered model shape is invalid.");
    }
    const seen = new Set<CapabilityId>();
    const modelCapabilities: ModelCapability[] = item.capabilities.map((capability): ModelCapability => {
      if (!isRecordValue(capability) || !isCapabilityId(capability.id) || seen.has(capability.id)
        || !capabilities.includes(capability.id) || capability.settings != null) {
        catalogError("INVALID_CATALOG", "Discovered model capability is invalid.");
      }
      seen.add(capability.id);
      if (capability.profile != null) {
        if (!isRecordValue(capability.profile)) {
          catalogError("INVALID_CATALOG", "Discovered model profile is invalid.");
        }
        const profileId = capability.profile.id;
        const profileVersion = capability.profile.version;
        if (!isProfileId(profileId)
          || typeof profileVersion !== "number" || !Number.isSafeInteger(profileVersion) || profileVersion < 1
          || profileVersion > supportedProfileVersions[profileId]) {
          catalogError("INVALID_CATALOG", "Discovered model profile is invalid.");
        }
        return {
          id: capability.id,
          profile: { id: profileId, version: profileVersion },
        };
      }
      return {
        id: capability.id,
      };
    });
    const limits = item.limits == null ? undefined : {
      ...(typeof item.limits.contextWindow === "number" ? { contextWindow: item.limits.contextWindow } : {}),
      ...(typeof item.limits.maxOutput === "number" ? { maxOutput: item.limits.maxOutput } : {}),
      ...(typeof item.limits.reasoning === "boolean" ? { reasoning: item.limits.reasoning } : {}),
    };
    return {
      id: item.id,
      remoteModelId: item.remoteModelId,
      displayName: item.displayName,
      enabled: item.enabled,
      capabilities: modelCapabilities,
      ...(limits && Object.keys(limits).length ? { limits } : {}),
    };
  });
}

export type CatalogChange =
  | {
      kind: "connection";
      revision: number;
      connectionId: string;
      connection: ConnectionEditorInput;
      models: ModelEditorInput[];
      credentialAction: CatalogCredentialAction;
      secret?: string;
      confirmDefaultClear?: boolean;
    }
  | {
      kind: "connectionStatus";
      revision: number;
      connectionId: string;
      enabled: boolean;
      confirmDefaultClear?: boolean;
    }
  | {
      kind: "archiveConnection";
      revision: number;
      connectionId: string;
      confirmDefaultClear?: boolean;
    }
  | {
      kind: "archiveModel";
      revision: number;
      connectionId: string;
      modelId: string;
      confirmDefaultClear?: boolean;
    }
  | {
      kind: "default";
      revision: number;
      capabilityId: CapabilityId;
      model: ModelReference | null;
    };

export type CatalogMutationOptions = {
  now: number;
  buildScope: BuildScope;
  protectedSecret?: string;
};

export type CatalogMutationResult = {
  catalog: ModelCatalogV2;
  keys: Record<string, string>;
  result: {
    kind: CatalogChange["kind"];
    affectedDefaults: CapabilityId[];
    credentialAction?: "preserved" | "replaced" | "cleared";
  };
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function assertKnownConnection(catalog: ModelCatalogV2, connectionId: string) {
  const connection = catalog.connections.find(item => item.id === connectionId);
  if (!connection) catalogError("CONNECTION_NOT_FOUND", "Connection does not exist.");
  return connection;
}

function assertTimestamp(value: number) {
  if (!Number.isSafeInteger(value) || value < 0) {
    catalogError("INVALID_CATALOG", "Catalog mutation timestamp is invalid.");
  }
}

function assertDefaultConfirmation(affectedDefaults: CapabilityId[], confirmed: boolean) {
  if (affectedDefaults.length && !confirmed) {
    catalogError("DEFAULT_REFERENCE_CONFLICT", "Saving this change affects default models; confirm clearing them first.");
  }
}

function clearAffectedDefaults(catalog: ModelCatalogV2, buildScope: BuildScope) {
  const defaults = { ...catalog.defaults };
  const affectedDefaults: CapabilityId[] = [];
  for (const capabilityId of capabilityIds) {
    const reference = defaults[capabilityId];
    if (!reference || isDefaultReferenceEligible(catalog, capabilityId, reference, buildScope)) continue;
    delete defaults[capabilityId];
    affectedDefaults.push(capabilityId);
  }
  return { catalog: { ...catalog, defaults }, affectedDefaults };
}

function normalizeConnectionConfig(value: unknown): Record<string, JsonValue> {
  if (!isRecord(value)) catalogError("INVALID_CATALOG", "Connection config must be an object.");
  return JSON.parse(JSON.stringify(value)) as Record<string, JsonValue>;
}

function assertConnectionPayload(input: ConnectionEditorInput) {
  if (!isProtocolId(input.protocolId)) catalogError("INVALID_CATALOG", "Connection protocol is invalid.");
  try {
    canonicalEffectiveEndpoint(input.protocolId, input.endpoint);
  } catch {
    catalogError("INVALID_ENDPOINT", "Connection endpoint is invalid.");
  }
}

function normalizeModels(
  current: ModelCatalogV2,
  connectionId: string,
  inputs: ModelEditorInput[],
  now: number,
) {
  const seen = new Set<string>();
  const previousById = new Map(
    current.models.filter(model => model.connectionId === connectionId).map(model => [model.id, model]),
  );
  const models: Model[] = [];
  for (const input of inputs) {
    if (!isCatalogModelId(input.id) || seen.has(input.id)) {
      catalogError("DUPLICATE_MODEL", "Model IDs must be valid and unique within a Connection.");
    }
    seen.add(input.id);
    const previous = previousById.get(input.id);
    models.push({
      id: input.id,
      connectionId,
      remoteModelId: input.remoteModelId,
      displayName: input.displayName,
      enabled: input.enabled,
      capabilities: JSON.parse(JSON.stringify(input.capabilities)) as ModelCapability[],
      ...(input.limits ? { limits: JSON.parse(JSON.stringify(input.limits)) as ModelLimits } : {}),
      ...(previous?.legacy ? { legacy: previous.legacy } : {}),
      createdAt: previous?.createdAt ?? now,
      updatedAt: now,
      ...(previous?.archivedAt != null ? { archivedAt: previous.archivedAt } : {}),
    });
  }

  const archived = current.models
    .filter(model => model.connectionId === connectionId)
    .map(model => {
      if (seen.has(model.id)) return undefined;
      if (model.archivedAt != null) return model;
      return { ...model, enabled: false, updatedAt: now, archivedAt: now };
    })
    .filter((model): model is Model => !!model);
  return [
    ...current.models.filter(model => model.connectionId !== connectionId),
    ...models,
    ...archived,
  ];
}

function saveConnection(
  catalog: ModelCatalogV2,
  keys: Record<string, string>,
  change: Extract<CatalogChange, { kind: "connection" }>,
  options: CatalogMutationOptions,
): CatalogMutationResult {
  assertTimestamp(options.now);
  assertConnectionPayload(change.connection);
  if (!["preserve", "replace", "clear"].includes(change.credentialAction)) {
    catalogError("INVALID_CREDENTIAL_ACTION", "Credential action is invalid.");
  }
  if (!Array.isArray(change.models)) catalogError("INVALID_CATALOG", "Model list is invalid.");
  const previous = catalog.connections.find(item => item.id === change.connectionId);
  if (previous && previous.protocolId !== change.connection.protocolId) {
    catalogError("PROTOCOL_IMMUTABLE", "A Connection protocol cannot be changed; create a new Connection.");
  }
  if (!previous && catalog.connections.some(item => item.id === change.connectionId)) {
    catalogError("DUPLICATE_CONNECTION", "Connection ID must be unique.");
  }
  if (!isCatalogConnectionId(change.connectionId)) {
    catalogError("INVALID_CATALOG", "Connection ID is invalid.");
  }

  const endpointChanged = !!previous
    && !endpointSemanticallyEqual(previous.protocolId, previous.endpoint, change.connection.endpoint);
  const nextConnection: Connection = {
    id: change.connectionId,
    name: change.connection.name.trim(),
    protocolId: change.connection.protocolId,
    endpoint: change.connection.endpoint.trim(),
    enabled: change.connection.enabled,
    config: normalizeConnectionConfig(change.connection.config),
    createdAt: previous?.createdAt ?? options.now,
    updatedAt: options.now,
    ...(previous?.archivedAt != null ? { archivedAt: previous.archivedAt } : {}),
  };
  const nextKeys = { ...keys };
  let credentialAction: "preserved" | "replaced" | "cleared" = "preserved";
  if (change.credentialAction === "replace") {
    if (!options.protectedSecret) {
      catalogError("INVALID_CREDENTIAL_ACTION", "A protected replacement credential is required.");
    }
    nextKeys[change.connectionId] = options.protectedSecret;
    credentialAction = "replaced";
  } else if (change.credentialAction === "clear" || endpointChanged) {
    if (Object.hasOwn(nextKeys, change.connectionId)) credentialAction = "cleared";
    delete nextKeys[change.connectionId];
  }

  const connectionDraft: ModelCatalogV2 = {
    ...catalog,
    connections: previous
      ? catalog.connections.map(item => item.id === previous.id ? nextConnection : item)
      : [...catalog.connections, nextConnection],
  };
  const withoutOldModels = normalizeModels(catalog, change.connectionId, change.models, options.now);
  const candidate = clearAffectedDefaults({ ...connectionDraft, models: withoutOldModels }, options.buildScope);
  assertDefaultConfirmation(candidate.affectedDefaults, change.confirmDefaultClear === true);
  validateCatalogV2(candidate.catalog, nextKeys, options.buildScope);
  return {
    catalog: candidate.catalog,
    keys: nextKeys,
    result: { kind: change.kind, affectedDefaults: candidate.affectedDefaults, credentialAction },
  };
}

function setConnectionStatus(
  catalog: ModelCatalogV2,
  keys: Record<string, string>,
  change: Extract<CatalogChange, { kind: "connectionStatus" | "archiveConnection" }>,
  options: CatalogMutationOptions,
): CatalogMutationResult {
  const connection = assertKnownConnection(catalog, change.connectionId);
  const nextConnection: Connection = change.kind === "archiveConnection"
    ? { ...connection, enabled: false, updatedAt: options.now, archivedAt: connection.archivedAt ?? options.now }
    : { ...connection, enabled: change.enabled, updatedAt: options.now };
  const candidate = clearAffectedDefaults({
    ...catalog,
    connections: catalog.connections.map(item => item.id === connection.id ? nextConnection : item),
  }, options.buildScope);
  assertDefaultConfirmation(candidate.affectedDefaults, change.confirmDefaultClear === true);
  validateCatalogV2(candidate.catalog, keys, options.buildScope);
  return {
    catalog: candidate.catalog,
    keys,
    result: { kind: change.kind, affectedDefaults: candidate.affectedDefaults, credentialAction: "preserved" },
  };
}

function archiveModel(
  catalog: ModelCatalogV2,
  keys: Record<string, string>,
  change: Extract<CatalogChange, { kind: "archiveModel" }>,
  options: CatalogMutationOptions,
): CatalogMutationResult {
  const model = catalog.models.find(item => item.connectionId === change.connectionId && item.id === change.modelId);
  if (!model) catalogError("MODEL_NOT_FOUND", "Model does not exist.");
  const candidate = clearAffectedDefaults({
    ...catalog,
    models: catalog.models.map(item => item.id === model.id && item.connectionId === model.connectionId
      ? { ...item, enabled: false, updatedAt: options.now, archivedAt: item.archivedAt ?? options.now }
      : item),
  }, options.buildScope);
  assertDefaultConfirmation(candidate.affectedDefaults, change.confirmDefaultClear === true);
  validateCatalogV2(candidate.catalog, keys, options.buildScope);
  return {
    catalog: candidate.catalog,
    keys,
    result: { kind: change.kind, affectedDefaults: candidate.affectedDefaults, credentialAction: "preserved" },
  };
}

function setDefaultModel(
  catalog: ModelCatalogV2,
  keys: Record<string, string>,
  change: Extract<CatalogChange, { kind: "default" }>,
  options: CatalogMutationOptions,
): CatalogMutationResult {
  if (!isCapabilityId(change.capabilityId)) catalogError("INVALID_DEFAULT_REFERENCE", "Default capability is invalid.");
  const defaults = { ...catalog.defaults };
  if (change.model === null) {
    delete defaults[change.capabilityId];
  } else {
    if (!isCatalogConnectionId(change.model.connectionId) || !isCatalogModelId(change.model.modelId)
      || !isDefaultReferenceEligible(catalog, change.capabilityId, change.model, options.buildScope)) {
      catalogError("INVALID_DEFAULT_REFERENCE", "Default model is not executable for this capability.");
    }
    defaults[change.capabilityId] = { ...change.model };
  }
  const nextCatalog = { ...catalog, defaults };
  validateCatalogV2(nextCatalog, keys, options.buildScope);
  return {
    catalog: nextCatalog,
    keys,
    result: { kind: change.kind, affectedDefaults: [] },
  };
}

export function applyCatalogChange(
  catalog: ModelCatalogV2,
  keys: Record<string, string>,
  change: CatalogChange,
  options: CatalogMutationOptions,
): CatalogMutationResult {
  try {
    if (change.kind === "connection") return saveConnection(catalog, keys, change, options);
    if (change.kind === "connectionStatus" || change.kind === "archiveConnection") {
      return setConnectionStatus(catalog, keys, change, options);
    }
    if (change.kind === "archiveModel") return archiveModel(catalog, keys, change, options);
    if (change.kind === "default") return setDefaultModel(catalog, keys, change, options);
    catalogError("INVALID_CATALOG", "Catalog change kind is invalid.");
  } catch (error) {
    if (error instanceof CatalogV2Error) throw error;
    throw error;
  }
}

export function catalogChangeImpact(
  catalog: ModelCatalogV2,
  change: CatalogChange,
  keys: Record<string, string>,
  buildScope: BuildScope,
) {
  const mutation = applyCatalogChange(catalog, keys, {
    ...change,
    ...(change.kind === "default" ? {} : { confirmDefaultClear: true }),
  }, {
    now: Date.now(),
    buildScope,
    protectedSecret: "synthetic-preview-cipher",
  });
  const affectedDefaults = capabilityIds.filter(capabilityId =>
    !!catalog.defaults[capabilityId] && !mutation.catalog.defaults[capabilityId]);
  return { affectedDefaults, catalog: mutation.catalog };
}

export function defaultCandidates(
  catalog: ModelCatalogV2,
  capabilityId: CapabilityId,
  buildScope: BuildScope,
) {
  return catalog.models.flatMap(model => {
    const connection = catalog.connections.find(item => item.id === model.connectionId);
    const capability = model.capabilities.find(item => item.id === capabilityId);
    if (!connection || !capability) return [];
    const reference = { connectionId: connection.id, modelId: model.id };
    if (!isDefaultReferenceEligible(catalog, capabilityId, reference, buildScope)) return [];
    const resolution = resolveAdapter({
      protocolId: connection.protocolId,
      capabilityId,
      profile: capability.profile,
      buildScope,
    });
    if (resolution.status !== "resolved") return [];
    return [{
      reference,
      key: JSON.stringify([connection.id, model.id]),
      label: `${connection.name} / ${model.displayName || model.id}`,
      connectionName: connection.name,
      modelName: model.displayName || model.id,
      executionKind: resolution.adapter.executionKind,
      protocolId: connection.protocolId,
      credentialRequired: connectionCredentialRequired(connection.protocolId),
    }];
  });
}

export function protocolCapabilities(protocolId: ProtocolId) {
  return getProtocolDescriptor(protocolId).capabilities;
}

export function profileForCapability(protocolId: ProtocolId, capabilityId: CapabilityId) {
  if (protocolId === "kling-video" && capabilityId === "video") return { id: "klingVideo45Preview" as const, version: 1 };
  if (protocolId === "kling-video" && capabilityId === "image") return { id: "klingImage4" as const, version: 1 };
  if (protocolId === "happywan-video" && capabilityId === "video") return { id: "happywan" as const, version: 1 };
  if (protocolId !== "kling-video" && capabilityId === "video") return { id: "loopbackVideo" as const, version: 1 };
  if (protocolId !== "kling-video" && capabilityId === "image") return { id: "loopbackImage" as const, version: 1 };
  return undefined;
}

export function klingCatalogModelInput(modelKey: string): ModelEditorInput {
  const definition = klingCatalogModelByKey(modelKey);
  if (!definition) catalogError("MODEL_NOT_FOUND", "Kling catalog model does not exist.");
  if (definition.status !== "ready") {
    catalogError("ADAPTER_UNAVAILABLE", "This Kling model is documented but not executable.");
  }
  return klingCatalogDefinitionToInput(definition);
}

export function klingCatalogDefinitionToInput(definition: KlingCatalogModel): ModelEditorInput {
  if (definition.status !== "ready") {
    catalogError("ADAPTER_UNAVAILABLE", "This Kling model is documented but not executable.");
  }
  return {
    id: definition.localModelId,
    remoteModelId: definition.modelId,
    displayName: definition.displayName,
    enabled: true,
    capabilities: [{
      id: definition.capabilityId,
      profile: { id: definition.profileId, version: 1 },
    }],
  };
}

export function happywanCatalogModelInput(modelKey: string): ModelEditorInput {
  const definition = happywanCatalogModelByKey(modelKey);
  if (!definition) catalogError("MODEL_NOT_FOUND", "HappyWan catalog model does not exist.");
  return happywanCatalogDefinitionToInput(definition);
}

export function happywanCatalogDefinitionToInput(definition: HappywanCatalogModel): ModelEditorInput {
  return {
    id: definition.localModelId,
    remoteModelId: definition.remoteModelId,
    displayName: definition.displayName,
    enabled: true,
    capabilities: [{
      id: definition.capabilityId,
      profile: { id: definition.profileId, version: 1 },
    }],
  };
}

export function connectionCredentialRequired(protocolId: ProtocolId) {
  return getProtocolDescriptor(protocolId).credentialRequired;
}

export function newConnectionId() {
  return `eVideo${crypto.randomUUID().replaceAll("-", "")}`;
}

export function stableModelId(remoteModelId: string) {
  const normalized = remoteModelId.trim().replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
  return normalized || `model${crypto.randomUUID().replaceAll("-", "")}`;
}
