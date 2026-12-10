import {
  createExecutionSnapshot,
  type CatalogSnapshotV2,
  type Connection,
  type Model,
  type ModelReference,
} from "./catalogV2";
import { getProtocolDescriptor, type ProtocolId } from "./protocolRegistryA1";

export const chatProtocolIds = [
  "openai-completions",
  "openai-responses",
  "anthropic-messages",
] as const;

export type ChatProtocolId = typeof chatProtocolIds[number];
export type ChatCredentialStatus = "stored" | "missing" | "unavailable";

export type ChatCatalogItemV2 = {
  providerId: string;
  connectionId: string;
  providerLabel: string;
  modelId: string;
  remoteModelId: string;
  label: string;
  protocol: ChatProtocolId;
  reference: ModelReference;
  contextWindow: number;
  maxOutputTokens: number;
  reasoningLevels: [];
  credentialStatus: ChatCredentialStatus;
  selectable: boolean;
  isDefault: boolean;
};

export type ChatCatalogState = "ready" | "empty" | "credentials_missing" | "not_initialized";

export type ChatCatalogV2 = {
  state: Exclude<ChatCatalogState, "not_initialized">;
  revision: number;
  models: ChatCatalogItemV2[];
  defaultChat: ModelReference | null;
  defaultStatus: "valid" | "invalid" | "none";
};

export type ChatCatalogResponseV2 = Omit<ChatCatalogV2, "state"> & { state: ChatCatalogState };

function isChatProtocol(value: ProtocolId): value is ChatProtocolId {
  return chatProtocolIds.includes(value as ChatProtocolId);
}

function credentialStatus(snapshot: CatalogSnapshotV2, connection: Connection): ChatCredentialStatus {
  if (!getProtocolDescriptor(connection.protocolId).credentialRequired) return "stored";
  return snapshot.credentialStatus[connection.id] === "unavailable" ? "unavailable"
    : snapshot.credentialStatus[connection.id] === "stored" ? "stored" : "missing";
}

function projectModel(snapshot: CatalogSnapshotV2, connection: Connection, model: Model): ChatCatalogItemV2 | undefined {
  if (!isChatProtocol(connection.protocolId)) return undefined;
  if (!connection.enabled || connection.archivedAt != null || !model.enabled || model.archivedAt != null) return undefined;
  if (!model.capabilities.some(capability => capability.id === "chat")) return undefined;
  try {
    const execution = createExecutionSnapshot(snapshot.catalog, {
      connectionId: connection.id,
      modelId: model.id,
      capabilityId: "chat",
      buildScope: snapshot.buildScope,
    });
    if (!["openaiCompletions", "openaiResponses", "anthropicMessages"].includes(execution.adapterId)) return undefined;
    const credential = credentialStatus(snapshot, connection);
    return {
      providerId: connection.id,
      connectionId: connection.id,
      providerLabel: connection.name,
      modelId: model.id,
      remoteModelId: model.remoteModelId,
      label: `${connection.name} / ${model.displayName || model.id}`,
      protocol: connection.protocolId,
      reference: { connectionId: connection.id, modelId: model.id },
      contextWindow: model.limits?.contextWindow ?? 262144,
      maxOutputTokens: model.limits?.maxOutput ?? 32768,
      reasoningLevels: [],
      credentialStatus: credential,
      selectable: credential === "stored",
      isDefault: false,
    };
  } catch {
    return undefined;
  }
}

export function projectChatV2(snapshot: CatalogSnapshotV2): ChatCatalogV2 {
  const models = snapshot.catalog.models
    .flatMap(model => {
      const connection = snapshot.catalog.connections.find(item => item.id === model.connectionId);
      if (!connection) return [];
      const projected = projectModel(snapshot, connection, model);
      return projected ? [projected] : [];
    })
    .sort((left, right) => left.label.localeCompare(right.label));

  const defaultReference = snapshot.catalog.defaults.chat;
  const defaultModel = defaultReference && models.find(model =>
    model.connectionId === defaultReference.connectionId && model.modelId === defaultReference.modelId);
  const defaultStatus = !defaultReference ? "none" as const : defaultModel?.selectable ? "valid" as const : "invalid" as const;
  if (defaultStatus === "valid" && defaultModel) defaultModel.isDefault = true;

  return {
    state: models.length === 0 ? "empty" : models.every(model => !model.selectable) ? "credentials_missing" : "ready",
    revision: snapshot.revision,
    models,
    defaultChat: defaultStatus === "valid" && defaultReference ? { ...defaultReference } : null,
    defaultStatus,
  };
}
