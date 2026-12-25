import { getLocalModelCatalogHost, type LocalModelCatalogHost } from "../../../../../packages/modelCatalog/host";
import {
  projectChatV2,
  type ChatCatalogItemV2,
  type ChatCatalogResponseV2,
} from "../../../../../packages/modelCatalog/chat";
import { createExecutionSnapshot, type CatalogSnapshotV2 } from "../../../../../packages/modelCatalog/catalogV2";
import { getProtocolDescriptor } from "../../../../../packages/modelCatalog/protocolRegistryA1";
import { assertModelExecutionAllowed } from "../../../../../packages/modelCatalog/controlledExecution";
import { getProviderBaseUrl } from "@/utils/ai/provider";
import type { ThinkingLevel } from "@/lib/modelReasoning";

export type ChatModelReferenceState = {
  connectionId: string;
  modelId: string;
  remoteModelId: string;
  protocolId: ChatCatalogItemV2["protocol"];
  contextWindow: number;
  maxOutputTokens: number;
};

function error(message: string, code: string, status = 409) {
  return Object.assign(new Error(message), { code, status });
}

function connectionHeaders(snapshot: CatalogSnapshotV2, connectionId: string) {
  const connection = snapshot.catalog.connections.find(item => item.id === connectionId)!;
  const headers: Record<string, string> = {};
  const configured = connection.config.headers;
  if (Array.isArray(configured)) {
    for (const header of configured) {
      if (!header || typeof header !== "object" || Array.isArray(header)) continue;
      const { name, value } = header as { name?: unknown; value?: unknown };
      if (typeof name === "string" && name && typeof value === "string") headers[name] = value;
    }
  }
  if (connection.protocolId === "openai-completions" || connection.protocolId === "openai-responses") {
    if (typeof connection.config.organization === "string" && connection.config.organization.trim()) {
      headers["OpenAI-Organization"] = connection.config.organization.trim();
    }
  }
  if (connection.protocolId === "anthropic-messages") {
    headers["anthropic-version"] = typeof connection.config.anthropicVersion === "string" && connection.config.anthropicVersion
      ? connection.config.anthropicVersion
      : "2023-06-01";
    if (typeof connection.config.anthropicBeta === "string" && connection.config.anthropicBeta.trim()) {
      headers["anthropic-beta"] = connection.config.anthropicBeta.trim();
    }
  }
  return headers;
}

export function getLocalChatCatalog(host = getLocalModelCatalogHost()): ChatCatalogResponseV2 {
  if (!host) {
    return {
      state: "not_initialized",
      revision: 0,
      models: [],
      defaultChat: null,
      defaultStatus: "none",
    };
  }
  return projectChatV2(host.read());
}

export function resolveLocalChatModel(
  providerId: string,
  modelId: string,
  host: LocalModelCatalogHost | undefined = getLocalModelCatalogHost(),
) {
  if (!host) throw error("本机模型目录尚未初始化，请重新打开应用或模型配置中心", "CHAT_CATALOG_NOT_INITIALIZED", 503);
  const snapshot = host.read();
  const catalog = projectChatV2(snapshot);
  const selected = catalog.models.find(item => item.connectionId === providerId && item.modelId === modelId);
  if (!selected) {
    throw error("所选对话模型不可用，请重新选择", "CHAT_MODEL_NOT_AVAILABLE", 409);
  }
  if (selected.credentialStatus === "missing") {
    throw error("所选对话模型缺少 API Key", "CHAT_CREDENTIAL_MISSING", 409);
  }
  if (selected.credentialStatus === "unavailable") {
    throw error("所保存的 API Key 当前无法解密", "CHAT_CREDENTIAL_UNAVAILABLE", 409);
  }
  const connection = snapshot.catalog.connections.find(item => item.id === providerId)!;
  const model = snapshot.catalog.models.find(item => item.connectionId === providerId && item.id === modelId)!;
  const apiKey = host.readSecret(providerId);
  if (getProtocolDescriptor(selected.protocol).credentialRequired && !apiKey) {
    throw error("所选对话模型缺少可用 API Key", "CHAT_CREDENTIAL_MISSING", 409);
  }
  const execution = createExecutionSnapshot(snapshot.catalog, {
    connectionId: providerId,
    modelId,
    capabilityId: "chat",
    buildScope: snapshot.buildScope,
  });
  assertModelExecutionAllowed({
    executionKind: execution.executionKind,
    capabilityId: execution.capabilityId,
    connectionId: connection.id,
    protocolId: connection.protocolId,
    endpoint: connection.endpoint,
  });
  // Vision 独立于 Chat：只有模型在目录中显式声明 `vision` 能力（并解析到真实协议适配器）时，
  // 才向该模型发送图片内容。未声明时由 Agent 运行时明确拒绝图片附件，而不是静默丢弃或误发。
  if (selected.supportsVision) {
    const visionExecution = createExecutionSnapshot(snapshot.catalog, {
      connectionId: providerId,
      modelId,
      capabilityId: "vision",
      buildScope: snapshot.buildScope,
    });
    assertModelExecutionAllowed({
      executionKind: visionExecution.executionKind,
      capabilityId: visionExecution.capabilityId,
      connectionId: connection.id,
      protocolId: connection.protocolId,
      endpoint: connection.endpoint,
    });
  }
  const timeoutSeconds = typeof connection.config.timeout === "number" ? connection.config.timeout : 60;
  const headers = connectionHeaders(snapshot, providerId);
  const modelReference: ChatModelReferenceState = {
    connectionId: providerId,
    modelId,
    remoteModelId: model.remoteModelId,
    protocolId: selected.protocol,
    contextWindow: selected.contextWindow,
    maxOutputTokens: selected.maxOutputTokens,
  };
  return {
    provider: {
      id: connection.id,
      label: connection.name,
      apiUrl: connection.endpoint,
      apiKey: apiKey ?? "",
      headers,
      protocol: selected.protocol,
      maxRequestImageBytes: undefined,
      maxRequestBytes: undefined,
      models: [{
        id: model.remoteModelId,
        label: model.displayName || model.id,
        contextWindow: selected.contextWindow,
        maxOutputTokens: selected.maxOutputTokens,
      }],
    },
    model: {
      id: model.remoteModelId,
      label: model.displayName || model.id,
      contextWindow: selected.contextWindow,
      maxOutputTokens: selected.maxOutputTokens,
      reasoning: false,
      reasoningLevels: [] as ThinkingLevel[],
      thinkingLevelMap: {},
      compat: undefined,
    },
    baseUrl: getProviderBaseUrl(connection.endpoint, connection.protocolId),
    execution: undefined,
    route: undefined,
    revision: snapshot.revision,
    publicProviderId: connection.id,
    publicModelId: model.id,
    disableAutoRetry: true,
    timeoutMs: timeoutSeconds * 1000,
    modelReference,
    adapterId: execution.adapterId,
    supportsVision: selected.supportsVision,
  };
}
