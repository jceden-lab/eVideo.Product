import {
  adapterRegistrations,
  canonicalEffectiveEndpoint,
  capabilityIds,
  getProtocolDescriptor,
  isCapabilityId,
  isProfileId,
  isProtocolId,
  protocolIds,
  resolveAdapter,
  supportedProfileVersions,
  type BuildScope,
  type CapabilityId,
  type ProfileId,
  type ProfileReference,
  type ProtocolId,
} from "./protocolRegistryA1";
import {
  klingImageProfileIds,
  klingImageConstraints,
  klingVideoProfileIds,
  klingVideoConstraints,
} from "./klingCatalog";
import { happywanProfileIds, happywanVideoConstraints } from "./happywanCatalog";

export const modelCatalogSchemaVersion = 2;
export const initialCatalogWriteEpoch = 1;
export const capabilityDescriptorVersion = 1;
export const capabilitySettingsSchemaVersion = 1;
export const capabilitySettingsVersions = {
  chat: 1,
  vision: 1,
  image: 1,
  video: 1,
  transcription: 1,
} as const satisfies Record<CapabilityId, number>;

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
export type CredentialStatus = "stored" | "unavailable";

export type Connection = {
  id: string;
  name: string;
  protocolId: ProtocolId;
  endpoint: string;
  enabled: boolean;
  config: Record<string, JsonValue>;
  createdAt: number;
  updatedAt: number;
  archivedAt?: number;
};

export type ModelCapability = {
  id: CapabilityId;
  profile?: ProfileReference;
  settings?: {
    version: number;
    values: Record<string, JsonValue>;
  };
};

export type ModelLimits = {
  contextWindow?: number;
  maxOutput?: number;
  reasoning?: boolean;
};

export type Model = {
  id: string;
  connectionId: string;
  remoteModelId: string;
  displayName: string;
  enabled: boolean;
  capabilities: ModelCapability[];
  limits?: ModelLimits;
  legacy?: {
    protocolOverride?: ProtocolId;
    adapterId?: string;
  };
  createdAt: number;
  updatedAt: number;
  archivedAt?: number;
};

export type ModelReference = {
  connectionId: string;
  modelId: string;
};

export type ModelCatalogV2 = {
  connections: Connection[];
  models: Model[];
  defaults: Partial<Record<CapabilityId, ModelReference>>;
};

export type CatalogSnapshotV2 = {
  revision: number;
  schemaVersion: 2;
  writeEpoch: number;
  catalog: ModelCatalogV2;
  credentialRefs: Record<string, "stored">;
  credentialStatus: Record<string, CredentialStatus>;
  compatibility: CapabilityCompatibility;
  buildScope: BuildScope;
};

export type CapabilityCompatibility = {
  catalogReadOnly: boolean;
  unavailable: {
    modelId: string;
    capabilityId: CapabilityId;
    reason: "unknownProfile" | "newerProfileVersion" | "newerSettingsVersion";
  }[];
};

export type ExecutionSnapshotV2 = {
  connectionId: string;
  modelId: string;
  remoteModelId: string;
  displayName: string;
  protocolId: ProtocolId;
  capabilityId: CapabilityId;
  profile?: ProfileReference;
  adapterId: string;
  executionKind: "real" | "synthetic";
  capabilityDescriptorVersion: number;
  capabilitySettingsVersion?: number;
};

export type CatalogLookupPurpose = "newTask" | "historyDisplay" | "historyRecovery";

export type CatalogErrorCode =
  | "INVALID_CATALOG"
  | "UNSUPPORTED_SCHEMA_VERSION"
  | "MIGRATION_REQUIRED"
  | "ORPHAN_CREDENTIAL"
  | "DUPLICATE_CONNECTION"
  | "DUPLICATE_MODEL"
  | "DUPLICATE_REMOTE_MODEL"
  | "INVALID_DEFAULT_REFERENCE"
  | "INVALID_DEFAULT_CONFIRMATION"
  | "DEFAULT_REFERENCE_CONFLICT"
  | "PROTOCOL_IMMUTABLE"
  | "CONNECTION_NOT_FOUND"
  | "MODEL_NOT_FOUND"
  | "CAPABILITY_NOT_DECLARED"
  | "ADAPTER_UNAVAILABLE"
  | "ARCHIVED_FOR_NEW_TASK"
  | "CREDENTIAL_MATERIAL_FORBIDDEN"
  | "REVISION_CONFLICT"
  | "INVALID_ENDPOINT"
  | "INVALID_CREDENTIAL_ACTION";

export class CatalogV2Error extends Error {
  readonly code: CatalogErrorCode;

  constructor(code: CatalogErrorCode, message: string) {
    super(message);
    this.name = "CatalogV2Error";
    this.code = code;
  }
}

export function catalogError(code: CatalogErrorCode, message: string): never {
  throw new CatalogV2Error(code, message);
}

export function isCatalogConnectionId(value: unknown): value is string {
  return isText(value, 160) && /^[a-z][a-zA-Z0-9]{0,95}$/.test(value);
}

export function isCatalogModelId(value: unknown): value is string {
  return isText(value, 160) && value.trim().length > 0 && !/\s/.test(value)
    && !["__proto__", "constructor", "prototype"].includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isSafeInteger(value: unknown, min = 0): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= min;
}

function isText(value: unknown, maxLength: number): value is string {
  return typeof value === "string" && value.length <= maxLength && !/[\u0000-\u001f\u007f]/.test(value);
}

function isRemoteModelId(value: unknown): value is string {
  return isText(value, 256) && value.trim().length > 0;
}

function assertJsonValue(value: unknown, depth = 0): asserts value is JsonValue {
  if (depth > 20) catalogError("INVALID_CATALOG", "Catalog JSON nesting is too deep.");
  if (value === null || typeof value === "string" || typeof value === "boolean") return;
  if (typeof value === "number" && Number.isFinite(value)) return;
  if (Array.isArray(value)) {
    value.forEach(item => assertJsonValue(item, depth + 1));
    return;
  }
  if (!isRecord(value)) catalogError("INVALID_CATALOG", "Catalog JSON value is invalid.");
  for (const [key, item] of Object.entries(value)) {
    if (["__proto__", "constructor", "prototype"].includes(key)) {
      catalogError("INVALID_CATALOG", "Catalog JSON key is forbidden.");
    }
    assertJsonValue(item, depth + 1);
  }
}

const credentialFieldPattern = /(?:api[-_]?key|auth|token|secret|cookie|credential|password|signature)/i;

function assertNoCredentialMaterial(value: unknown, path = "") {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertNoCredentialMaterial(item, `${path}[${index}]`));
    return;
  }
  for (const [key, item] of Object.entries(value)) {
    if (credentialFieldPattern.test(key)) catalogError("CREDENTIAL_MATERIAL_FORBIDDEN", "Credential material must not enter catalog config.");
    if (/(?:^|\.)headers(?:\[|$)/.test(path) && key === "name" && typeof item === "string"
      && (/^(?:authorization|proxy-authorization|cookie)$/i.test(item) || credentialFieldPattern.test(item))) {
      catalogError("CREDENTIAL_MATERIAL_FORBIDDEN", "Credential-bearing headers must not enter catalog config.");
    }
    assertNoCredentialMaterial(item, `${path}.${key}`);
  }
}

function assertConnectionConfig(protocolId: ProtocolId, config: Record<string, unknown>) {
  const descriptor = getProtocolDescriptor(protocolId);
  const unexpectedKeys = Object.keys(config).filter(key => !descriptor.allowedConnectionConfigKeys.includes(key));
  if (unexpectedKeys.length) catalogError("INVALID_CATALOG", "Connection config contains unsupported fields.");
  if (config.timeout != null && (!isSafeInteger(config.timeout, 1) || config.timeout > 600)) {
    catalogError("INVALID_CATALOG", "Connection timeout must be an integer from 1 to 600 seconds.");
  }
  if (config.retries != null && (!isSafeInteger(config.retries) || config.retries > 5)) {
    catalogError("INVALID_CATALOG", "Connection retry count must be an integer from 0 to 5.");
  }
  if (protocolId === "kling-video" && typeof config.retries === "number" && config.retries !== 0) {
    catalogError("INVALID_CATALOG", "Kling connections cannot enable automatic retries.");
  }
  if (protocolId === "happywan-video" && typeof config.retries === "number" && config.retries !== 0) {
    catalogError("INVALID_CATALOG", "HappyWan connections cannot enable automatic retries.");
  }
  if (config.organization != null && !isText(config.organization, 128)) {
    catalogError("INVALID_CATALOG", "OpenAI organization is invalid.");
  }
  if (config.anthropicVersion != null && !isText(config.anthropicVersion, 32)) {
    catalogError("INVALID_CATALOG", "Anthropic version is invalid.");
  }
  if (config.anthropicBeta != null && !isText(config.anthropicBeta, 200)) {
    catalogError("INVALID_CATALOG", "Anthropic beta header is invalid.");
  }
  if (config.headers != null) {
    if (!Array.isArray(config.headers) || config.headers.length > 32) {
      catalogError("INVALID_CATALOG", "Connection headers must be an array of at most 32 entries.");
    }
    const names = new Set<string>();
    for (const header of config.headers) {
      if (!isRecord(header) || !isText(header.name, 80) || !isText(header.value, 1024)
        || !/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(header.name)) {
        catalogError("INVALID_CATALOG", "Connection header is invalid.");
      }
      const lower = header.name.toLowerCase();
      if (names.has(lower) || /^(?:host|content-length|connection|transfer-encoding)$/.test(lower)
        || /(?:api[-_]?key|authorization|proxy-authorization|auth|token|secret|cookie|credential|password|signature)/i.test(lower)) {
        catalogError("CREDENTIAL_MATERIAL_FORBIDDEN", "Connection headers cannot duplicate or carry credentials.");
      }
      names.add(lower);
    }
  }
}

function assertProfileReference(value: unknown): asserts value is ProfileReference {
  if (!isRecord(value) || !isProfileId(value.id) || !isSafeInteger(value.version, 1)) {
    catalogError("INVALID_CATALOG", "Model profile reference is invalid.");
  }
}

function assertEnumString(value: unknown, allowed: readonly string[]) {
  if (typeof value !== "string" || !allowed.includes(value)) {
    catalogError("INVALID_CATALOG", "Capability setting value is outside the static profile range.");
  }
}

function assertStringSubset(value: unknown, allowed: readonly string[]) {
  if (!Array.isArray(value) || !value.length || value.some(item => typeof item !== "string" || !allowed.includes(item))) {
    catalogError("INVALID_CATALOG", "Capability support subset is invalid.");
  }
  if (new Set(value).size !== value.length) catalogError("INVALID_CATALOG", "Capability support subset contains duplicates.");
}

function assertCapabilityProfile(capabilityId: CapabilityId, profile: ProfileReference | undefined) {
  if (!profile) return;
  const allowedProfiles: Partial<Record<CapabilityId, readonly ProfileId[]>> = {
    image: ["loopbackImage", ...klingImageProfileIds],
    video: [...klingVideoProfileIds, ...happywanProfileIds, "loopbackVideo"],
  };
  if (!allowedProfiles[capabilityId]?.includes(profile.id)) {
    catalogError("INVALID_CATALOG", "Model capability profile is incompatible with the capability.");
  }
}

function assertCapabilitySettings(
  capabilityId: CapabilityId,
  profile: ProfileReference | undefined,
  value: unknown,
) {
  if (!isRecord(value) || !isSafeInteger(value.version, 1) || !isRecord(value.values)) {
    catalogError("INVALID_CATALOG", "Capability settings are invalid.");
  }
  assertJsonValue(value.values);
  assertNoCredentialMaterial(value.values);
  if (value.version > capabilitySettingsVersions[capabilityId]) return;
  if (value.version !== capabilitySettingsVersions[capabilityId]) {
    catalogError("INVALID_CATALOG", "Capability settings version is invalid.");
  }

  const values = value.values;
  if (capabilityId === "image") {
    const allowed = ["imageSizes", "imageRatios", "defaultImageSize", "defaultImageRatio"];
    if (Object.keys(values).some(key => !allowed.includes(key))) {
      catalogError("INVALID_CATALOG", "Image capability settings contain unknown fields.");
    }
    const klingProfile = profile ? klingImageConstraints(profile.id) : undefined;
    const sizes = klingProfile?.resolutions ?? ["1K", "2K"];
    const ratios = klingProfile?.aspectRatios ?? ["1:1", "16:9", "9:16"];
    if (values.imageSizes != null) assertStringSubset(values.imageSizes, sizes);
    if (values.imageRatios != null) assertStringSubset(values.imageRatios, ratios);
    if (values.defaultImageSize != null) {
      assertEnumString(values.defaultImageSize, sizes);
      if (Array.isArray(values.imageSizes) && !values.imageSizes.includes(values.defaultImageSize)) {
        catalogError("INVALID_CATALOG", "Default image size is outside the declared support subset.");
      }
    }
    if (values.defaultImageRatio != null) {
      assertEnumString(values.defaultImageRatio, ratios);
      if (Array.isArray(values.imageRatios) && !values.imageRatios.includes(values.defaultImageRatio)) {
        catalogError("INVALID_CATALOG", "Default image ratio is outside the declared support subset.");
      }
    }
    return;
  }
  if (capabilityId === "video") {
    const klingFields = ["durationSeconds", "resolution", "aspectRatio", "audioMode", "dynamicRange", "watermark", "multiShot"];
    const happywanFields = ["durationSeconds", "resolution", "aspectRatio", "watermark", "negativePrompt", "seed", "promptExtend", "audio"];
    const loopbackFields = ["durationSeconds", "resolution", "motion"];
    const allowed = profile?.id === "loopbackVideo" ? loopbackFields
      : profile && happywanProfileIds.includes(profile.id as typeof happywanProfileIds[number]) ? happywanFields
        : klingFields;
    if (Object.keys(values).some(key => !allowed.includes(key))) {
      catalogError("INVALID_CATALOG", "Video capability settings contain unknown fields.");
    }
    if (profile?.id === "loopbackVideo") {
      if (values.durationSeconds != null
        && (!isSafeInteger(values.durationSeconds) || ![4, 6].includes(values.durationSeconds))) {
        catalogError("INVALID_CATALOG", "Loopback video duration is outside the static profile range.");
      }
      if (values.resolution != null) assertEnumString(values.resolution, ["720p", "1080p"]);
      if (values.resolution === "1080p" && values.durationSeconds !== 4) {
        catalogError("INVALID_CATALOG", "Loopback video resolution and duration conflict.");
      }
      if (values.motion != null) assertEnumString(values.motion, ["gentle", "normal"]);
    } else if (profile && happywanProfileIds.includes(profile.id as typeof happywanProfileIds[number])) {
      const constraints = happywanVideoConstraints(profile.id);
      if (!constraints) catalogError("INVALID_CATALOG", "HappyWan video profile constraints are missing.");
      if (values.durationSeconds != null
        && (!isSafeInteger(values.durationSeconds) || values.durationSeconds < constraints.minSeconds
          || values.durationSeconds > constraints.maxSeconds)) {
        catalogError("INVALID_CATALOG", "HappyWan video duration is outside the static profile range.");
      }
      if (values.resolution != null) assertEnumString(values.resolution, constraints.resolutions);
      if (values.aspectRatio != null) assertEnumString(values.aspectRatio, constraints.editAspectRatios);
      if (values.watermark != null && typeof values.watermark !== "boolean") {
        catalogError("INVALID_CATALOG", "HappyWan watermark setting must be boolean.");
      }
      if (values.promptExtend != null && typeof values.promptExtend !== "boolean") {
        catalogError("INVALID_CATALOG", "HappyWan prompt-extend setting must be boolean.");
      }
      if (values.audio != null && typeof values.audio !== "boolean") {
        catalogError("INVALID_CATALOG", "HappyWan audio setting must be boolean.");
      }
      if (values.seed != null && !isSafeInteger(values.seed)) {
        catalogError("INVALID_CATALOG", "HappyWan seed setting must be a non-negative integer.");
      }
      if (values.negativePrompt != null && !isText(values.negativePrompt, 4000)) {
        catalogError("INVALID_CATALOG", "HappyWan negative prompt is invalid.");
      }
    } else {
      const constraints = profile ? klingVideoConstraints(profile.id) : undefined;
      const durations = constraints?.durations ?? Array.from({ length: 28 }, (_item, index) => index + 3);
      const resolutions = constraints?.resolutions ?? ["720p", "1080p", "4k"];
      const aspectRatios = constraints?.aspectRatios ?? ["adaptive", "21:9", "16:9", "9:16", "1:1", "4:3", "3:4"];
      const audioModes = constraints?.audioModes ?? ["native", "original"];
      const dynamicRanges = constraints?.dynamicRanges ?? ["sdr", "hdr"];
      if (values.durationSeconds != null
        && (!isSafeInteger(values.durationSeconds) || !durations.includes(values.durationSeconds))) {
        catalogError("INVALID_CATALOG", "Kling video duration is outside the static profile range.");
      }
      if (values.resolution != null) assertEnumString(values.resolution, resolutions);
      if (values.aspectRatio != null) assertEnumString(values.aspectRatio, aspectRatios);
      if (values.audioMode != null) assertEnumString(values.audioMode, audioModes);
      if (values.dynamicRange != null) assertEnumString(values.dynamicRange, dynamicRanges);
      if (values.watermark != null && typeof values.watermark !== "boolean") {
        catalogError("INVALID_CATALOG", "Kling watermark setting must be boolean.");
      }
      if (values.multiShot != null) {
        if (!constraints?.supportsMultiShot || typeof values.multiShot !== "boolean") {
          catalogError("INVALID_CATALOG", "Kling multi-shot setting is invalid for this profile.");
        }
      }
      if (values.dynamicRange === "hdr" && values.resolution === "720p") {
        catalogError("INVALID_CATALOG", "Kling HDR and 720p conflict.");
      }
    }
    return;
  }
  if (Object.keys(values).length) {
    catalogError("INVALID_CATALOG", "This capability does not persist settings in schema v1.");
  }
}

function assertConnection(value: unknown): asserts value is Connection {
  if (!isRecord(value)
    || !isCatalogConnectionId(value.id)
    || !isText(value.name, 160) || !value.name.trim()
    || !isProtocolId(value.protocolId)
    || !isText(value.endpoint, 2048)
    || typeof value.enabled !== "boolean"
    || !isRecord(value.config)
    || !isSafeInteger(value.createdAt)
    || !isSafeInteger(value.updatedAt)
    || value.updatedAt < value.createdAt
    || value.archivedAt != null && !isSafeInteger(value.archivedAt)) {
    catalogError("INVALID_CATALOG", "Connection shape is invalid.");
  }
  assertConnectionConfig(value.protocolId, value.config);
  assertJsonValue(value.config);
  assertNoCredentialMaterial(value.config);
  try {
    getEndpointCanonical(value.protocolId, value.endpoint);
  } catch {
    catalogError("INVALID_CATALOG", "Connection endpoint is invalid.");
  }
}

function assertModel(value: unknown): asserts value is Model {
  if (!isRecord(value)
    || !isCatalogModelId(value.id)
    || !isCatalogConnectionId(value.connectionId)
    || !isRemoteModelId(value.remoteModelId)
    || !isText(value.displayName, 160)
    || typeof value.enabled !== "boolean"
    || !Array.isArray(value.capabilities) || !value.capabilities.length || value.capabilities.length > capabilityIds.length
    || !isSafeInteger(value.createdAt)
    || !isSafeInteger(value.updatedAt)
    || value.updatedAt < value.createdAt
    || value.archivedAt != null && !isSafeInteger(value.archivedAt)) {
    catalogError("INVALID_CATALOG", "Model shape is invalid.");
  }
  const capabilityIdsSeen = new Set<CapabilityId>();
  value.capabilities.forEach((capability: unknown) => {
    if (!isRecord(capability) || !isCapabilityId(capability.id) || capabilityIdsSeen.has(capability.id)) {
      catalogError("INVALID_CATALOG", "Model capability is invalid or duplicated.");
    }
    capabilityIdsSeen.add(capability.id);
    if (capability.profile != null) assertProfileReference(capability.profile);
    const profile = capability.profile as ProfileReference | undefined;
    assertCapabilityProfile(capability.id, profile);
    if (capability.settings != null) assertCapabilitySettings(capability.id, profile, capability.settings);
  });
  if (value.limits != null) {
    if (!isRecord(value.limits)
      || value.limits.contextWindow != null && !isSafeInteger(value.limits.contextWindow, 1)
      || value.limits.maxOutput != null && !isSafeInteger(value.limits.maxOutput, 1)
      || typeof value.limits.contextWindow === "number" && typeof value.limits.maxOutput === "number"
      && value.limits.maxOutput > value.limits.contextWindow
      || value.limits.reasoning != null && typeof value.limits.reasoning !== "boolean") {
      catalogError("INVALID_CATALOG", "Model limits are invalid.");
    }
  }
  if (value.legacy != null) {
    if (!isRecord(value.legacy)
      || value.legacy.protocolOverride != null && !isProtocolId(value.legacy.protocolOverride)
      || value.legacy.adapterId != null && !isText(value.legacy.adapterId, 160)) {
      catalogError("INVALID_CATALOG", "Legacy model metadata is invalid.");
    }
  }
}

function assertModelReferences(catalog: ModelCatalogV2, buildScope?: BuildScope) {
  const connectionIds = new Set<string>();
  const connections = new Map<string, Connection>();
  catalog.connections.forEach(connection => {
    if (connectionIds.has(connection.id)) catalogError("DUPLICATE_CONNECTION", "Connection IDs must be unique.");
    connectionIds.add(connection.id);
    connections.set(connection.id, connection);
  });
  if (catalog.connections.length > 32) catalogError("INVALID_CATALOG", "Connection count exceeds the catalog limit.");

  const modelIds = new Set<string>();
  const remoteCapabilityKeys = new Map<string, Set<CapabilityId>>();
  const modelsPerConnection = new Map<string, number>();
  catalog.models.forEach(model => {
    const connection = connections.get(model.connectionId);
    if (!connection) catalogError("INVALID_CATALOG", "Model connection does not exist.");
    const localKey = JSON.stringify([model.connectionId, model.id]);
    if (modelIds.has(localKey)) catalogError("DUPLICATE_MODEL", "Model IDs must be unique within a connection.");
    modelIds.add(localKey);
    const remoteKey = JSON.stringify([model.connectionId, model.remoteModelId]);
    const remoteCapabilities = remoteCapabilityKeys.get(remoteKey) ?? new Set<CapabilityId>();
    for (const capability of model.capabilities) {
      if (!getProtocolDescriptor(connection.protocolId).capabilities.includes(capability.id)) {
        catalogError("INVALID_CATALOG", "Model capability is not supported by the Connection protocol.");
      }
      if (remoteCapabilities.has(capability.id)) {
        catalogError("DUPLICATE_REMOTE_MODEL", "The same remote model and capability can only appear once within a connection.");
      }
      remoteCapabilities.add(capability.id);
    }
    remoteCapabilityKeys.set(remoteKey, remoteCapabilities);
    const count = (modelsPerConnection.get(model.connectionId) ?? 0) + 1;
    if (count > 64) catalogError("INVALID_CATALOG", "Model count exceeds the per-connection limit.");
    modelsPerConnection.set(model.connectionId, count);
  });

  for (const [capabilityId, reference] of Object.entries(catalog.defaults) as [CapabilityId, ModelReference][]) {
    if (!isCapabilityId(capabilityId) || !isRecord(reference)
      || !isCatalogConnectionId(reference.connectionId) || !isCatalogModelId(reference.modelId)) {
      catalogError("INVALID_DEFAULT_REFERENCE", "Default model reference is invalid.");
    }
    const model = catalog.models.find(item => item.connectionId === reference.connectionId && item.id === reference.modelId);
    if (!model || !model.capabilities.some(capability => capability.id === capabilityId)) {
      catalogError("INVALID_DEFAULT_REFERENCE", "Default model reference does not resolve to a declared capability.");
    }
    if (buildScope) {
      const connection = catalog.connections.find(item => item.id === model.connectionId)!;
      const capability = model.capabilities.find(item => item.id === capabilityId)!;
      if (!connection.enabled || connection.archivedAt != null || !model.enabled || model.archivedAt != null
        || resolveAdapter({
          protocolId: connection.protocolId,
          capabilityId,
          profile: capability.profile,
          buildScope,
        }).status !== "resolved") {
        catalogError("INVALID_DEFAULT_REFERENCE", "Default model is not executable in this build scope.");
      }
    }
  }
}

export function validateCatalogV2(value: unknown, keysValue: unknown, buildScope?: BuildScope): ModelCatalogV2 {
  if (!isRecord(value) || !Array.isArray(value.connections) || !Array.isArray(value.models) || !isRecord(value.defaults)
    || Object.hasOwn(value, "schemaVersion") || Object.hasOwn(value, "providers")) {
    catalogError("INVALID_CATALOG", "Catalog v2 shape is invalid.");
  }
  value.connections.forEach(assertConnection);
  value.models.forEach(assertModel);
  assertModelReferences(value as ModelCatalogV2, buildScope);

  if (!isRecord(keysValue)) catalogError("INVALID_CATALOG", "Credential index is invalid.");
  const connectionIds = new Set(value.connections.map(connection => connection.id));
  for (const [connectionId, cipher] of Object.entries(keysValue)) {
    if (!connectionIds.has(connectionId)) catalogError("ORPHAN_CREDENTIAL", "Credential index has no matching connection.");
    if (!isText(cipher, 1024 * 1024) || !cipher) catalogError("INVALID_CATALOG", "Credential ciphertext index is invalid.");
  }
  return value as ModelCatalogV2;
}

/**
 * 旧版本目录可能仍引用已移除适配器注册的 `klingVideoOmni` Profile（V1 迁移与旧版模型编辑器都会写入）。
 * 读取时把该 Profile 归一到真实可执行的 Kling 4.0 视频 Profile，避免升级后整份目录无法读取；
 * 远端模型 ID 保持不变（`kling-video-omni-4.0` 仍由适配器映射到 omni 入口）。
 */
const legacyProfileReplacements: Record<string, ProfileId> = { klingVideoOmni: "klingVideo4" };

export function repairLegacyCatalogProfiles(value: unknown): unknown {
  if (!isRecord(value) || !Array.isArray(value.models)) return value;
  let changed = false;
  const models = value.models.map(model => {
    if (!isRecord(model) || !Array.isArray(model.capabilities)) return model;
    const capabilities = model.capabilities.map(capability => {
      if (!isRecord(capability) || !isRecord(capability.profile)) return capability;
      const replacement = typeof capability.profile.id === "string"
        ? legacyProfileReplacements[capability.profile.id] : undefined;
      if (!replacement) return capability;
      changed = true;
      return { ...capability, profile: { ...capability.profile, id: replacement, version: 1 } };
    });
    return changed ? { ...model, capabilities } : model;
  });
  return changed ? { ...value, models } : value;
}

export function inspectCapabilityCompatibility(catalog: ModelCatalogV2): CapabilityCompatibility {
  const unavailable: CapabilityCompatibility["unavailable"] = [];
  let catalogReadOnly = false;
  for (const model of catalog.models) {
    for (const capability of model.capabilities) {
      if (capability.settings && capability.settings.version > capabilitySettingsSchemaVersion) {
        catalogReadOnly = true;
        unavailable.push({ modelId: model.id, capabilityId: capability.id, reason: "newerSettingsVersion" });
      }
      if (capability.profile) {
        const currentVersion = supportedProfileVersions[capability.profile.id];
        if (!currentVersion) {
          unavailable.push({ modelId: model.id, capabilityId: capability.id, reason: "unknownProfile" });
        } else if (capability.profile.version > currentVersion) {
          unavailable.push({ modelId: model.id, capabilityId: capability.id, reason: "newerProfileVersion" });
        }
      }
    }
  }
  return { catalogReadOnly, unavailable };
}

export function applyConnectionUpdate(current: Connection, next: Connection): Connection {
  if (current.id !== next.id) catalogError("INVALID_CATALOG", "Connection ID cannot be changed by an update.");
  if (current.protocolId !== next.protocolId) {
    catalogError("PROTOCOL_IMMUTABLE", "A Connection protocol cannot be changed; create a new Connection.");
  }
  return next;
}

export function clearDefaultModel(
  catalog: ModelCatalogV2,
  input: {
    capabilityId: CapabilityId;
    expected: ModelReference;
    confirmed: boolean;
  },
): ModelCatalogV2 {
  if (!input.confirmed) catalogError("INVALID_DEFAULT_CONFIRMATION", "Clearing a default model requires explicit confirmation.");
  const current = catalog.defaults[input.capabilityId];
  if (!current || current.connectionId !== input.expected.connectionId || current.modelId !== input.expected.modelId) {
    catalogError("DEFAULT_REFERENCE_CONFLICT", "Default model changed; reload before clearing.");
  }
  const defaults = { ...catalog.defaults };
  delete defaults[input.capabilityId];
  return { connections: catalog.connections, models: catalog.models, defaults };
}

export function resolveConnectionForLookup(
  catalog: ModelCatalogV2,
  connectionId: string,
  purpose: CatalogLookupPurpose,
) {
  const connection = catalog.connections.find(item => item.id === connectionId);
  if (!connection) catalogError("CONNECTION_NOT_FOUND", "Connection does not exist.");
  if (purpose === "newTask" && (!connection.enabled || connection.archivedAt != null)) {
    catalogError("ARCHIVED_FOR_NEW_TASK", "Archived or disabled connections cannot start a new task.");
  }
  return {
    connection,
    recoveryOperation: purpose === "historyRecovery" ? "queryExistingTask" as const : undefined,
  };
}

export function createExecutionSnapshot(
  catalog: ModelCatalogV2,
  input: { connectionId: string; modelId: string; capabilityId: CapabilityId; buildScope: BuildScope },
): ExecutionSnapshotV2 {
  const connection = catalog.connections.find(item => item.id === input.connectionId);
  if (!connection || !connection.enabled || connection.archivedAt != null) {
    catalogError("CONNECTION_NOT_FOUND", "Executable Connection does not exist.");
  }
  const model = catalog.models.find(item => item.connectionId === input.connectionId && item.id === input.modelId);
  if (!model || !model.enabled || model.archivedAt != null) catalogError("MODEL_NOT_FOUND", "Executable Model does not exist.");
  const capability = model.capabilities.find(item => item.id === input.capabilityId);
  if (!capability) catalogError("CAPABILITY_NOT_DECLARED", "Model does not declare the requested capability.");
  const resolution = resolveAdapter({
    protocolId: connection.protocolId,
    capabilityId: capability.id,
    profile: capability.profile,
    buildScope: input.buildScope,
  });
  if (resolution.status !== "resolved") catalogError("ADAPTER_UNAVAILABLE", "No unique adapter registration matches this model.");
  return {
    connectionId: connection.id,
    modelId: model.id,
    remoteModelId: model.remoteModelId,
    displayName: model.displayName || model.id,
    protocolId: connection.protocolId,
    capabilityId: capability.id,
    profile: capability.profile,
    adapterId: resolution.adapter.id,
    executionKind: resolution.adapter.executionKind,
    capabilityDescriptorVersion,
    capabilitySettingsVersion: capability.settings?.version,
  };
}

export function isDefaultReferenceEligible(
  catalog: ModelCatalogV2,
  capabilityId: CapabilityId,
  reference: ModelReference,
  buildScope: BuildScope,
) {
  const connection = catalog.connections.find(item => item.id === reference.connectionId);
  const model = catalog.models.find(item => item.connectionId === reference.connectionId && item.id === reference.modelId);
  const capability = model?.capabilities.find(item => item.id === capabilityId);
  if (!connection || !model || !capability || !connection.enabled || connection.archivedAt != null
    || !model.enabled || model.archivedAt != null) return false;
  return resolveAdapter({
    protocolId: connection.protocolId,
    capabilityId,
    profile: capability.profile,
    buildScope,
  }).status === "resolved";
}

export function supportedCapabilityIds() {
  return [...capabilityIds];
}

export function supportedProtocolIds() {
  return [...protocolIds];
}

export function registeredAdapterIds() {
  return [...new Set(adapterRegistrations.map(adapter => adapter.id))];
}

function getEndpointCanonical(protocolId: ProtocolId, endpoint: string) {
  try {
    return resolveEndpointCanonical(protocolId, endpoint);
  } catch {
    catalogError("INVALID_ENDPOINT", "Connection endpoint is invalid.");
  }
}

const resolveEndpointCanonical = canonicalEffectiveEndpoint;
