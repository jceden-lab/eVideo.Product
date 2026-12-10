import {
  applyCatalogChange,
  klingCatalogDefinitionToInput,
  validateModelEditorInputs,
  type CatalogChange,
  type ConnectionEditorInput,
  type ModelEditorInput,
} from "../../../../../../../packages/modelCatalog/catalogOperations";
import {
  inspectCapabilityCompatibility,
  type CatalogSnapshotV2,
} from "../../../../../../../packages/modelCatalog/catalogV2";
import {
  getProtocolDescriptor,
  listProtocolDescriptors,
  type CapabilityId,
  type ProtocolId,
} from "../../../../../../../packages/modelCatalog/protocolRegistryA1";
import { klingReadyCatalogModels } from "../../../../../../../packages/modelCatalog/klingCatalog";

export * from "../../../../../../../packages/modelCatalog/catalogV2";
export * from "../../../../../../../packages/modelCatalog/catalogOperations";
export * from "../../../../../../../packages/modelCatalog/protocolRegistryA1";
export * from "../../../../../../../packages/modelCatalog/klingCatalog";

export const capabilityOptions: { id: CapabilityId; label: string }[] = [
  { id: "chat", label: "对话" },
  { id: "vision", label: "识图" },
  { id: "image", label: "生图" },
  { id: "video", label: "生视频" },
  { id: "transcription", label: "转写" },
];

export const protocolOptions = listProtocolDescriptors();
export const previewBuildScope = "test" as const;

type Bridge = { request(action: string, payload?: unknown, signal?: AbortSignal): Promise<unknown> };
const bridge = (window as Window & { evideoModelCatalog?: Bridge }).evideoModelCatalog;
export const nativeCatalog = !!bridge;
let previewKeys: Record<string, string> = {};
let preview: CatalogSnapshotV2 = {
  revision: 0,
  schemaVersion: 2,
  writeEpoch: 1,
  catalog: { connections: [], models: [], defaults: {} },
  credentialRefs: {},
  credentialStatus: {},
  compatibility: { catalogReadOnly: false, unavailable: [] },
  buildScope: previewBuildScope,
};

function previewSnapshot() {
  const compatibility = inspectCapabilityCompatibility(preview.catalog);
  return structuredClone({
    ...preview,
    compatibility,
    credentialRefs: Object.fromEntries(Object.keys(previewKeys).map(id => [id, "stored"])) as Record<string, "stored">,
    credentialStatus: Object.fromEntries(Object.keys(previewKeys).map(id => [id, "stored"])) as Record<string, "stored">,
  });
}

export async function readCatalog() {
  return bridge ? await bridge.request("read") as CatalogSnapshotV2 : previewSnapshot();
}

export async function saveCatalog(change: CatalogChange) {
  // Vue drafts contain reactive proxies; the bridge uses plain JSON and never caches the secret.
  const request = JSON.parse(JSON.stringify(change)) as CatalogChange;
  if (bridge) {
    const snapshot = await bridge.request("save", request) as CatalogSnapshotV2;
    window.dispatchEvent(new CustomEvent("toonflow:provider-config-changed"));
    return snapshot;
  }
  if (request.kind === "connection" && request.credentialAction === "replace") {
    if (!request.secret?.trim()) throw new Error("请输入新的 API Key。");
    request.secret = `preview:${crypto.randomUUID()}`;
  }
  if (request.revision !== preview.revision) throw new Error("预览目录已改变，请重新读取。");
  const mutation = applyCatalogChange(preview.catalog, previewKeys, request, {
    now: Date.now(),
    buildScope: previewBuildScope,
    protectedSecret: request.kind === "connection" && request.secret ? request.secret : undefined,
  });
  previewKeys = mutation.keys;
  preview = {
    ...preview,
    revision: preview.revision + 1,
    writeEpoch: preview.writeEpoch + 1,
    catalog: mutation.catalog,
    compatibility: inspectCapabilityCompatibility(mutation.catalog),
  };
  window.dispatchEvent(new CustomEvent("toonflow:provider-config-changed"));
  return previewSnapshot();
}

export type CatalogInspectConnection = Pick<ConnectionEditorInput, "name" | "protocolId" | "endpoint" | "config"> & { id: string };
export type CatalogInspectResult = {
  models?: ModelEditorInput[];
  output?: string;
  success?: boolean;
  source?: "synthetic" | "real" | "builtin";
  endpoint?: string;
  durationMs?: number;
  httpStatus?: number;
  providerCode?: number;
  requestId?: string;
  message?: string;
};

function validateInspectResult(value: unknown, protocolId: ProtocolId): CatalogInspectResult {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("模型检查结果格式无效。");
  const result = value as CatalogInspectResult;
  if (result.models != null) result.models = validateModelEditorInputs(result.models, protocolId);
  return result;
}

export async function inspectCatalog(
  action: "discover" | "test",
  connection: CatalogInspectConnection,
  secret: string | undefined,
  signal: AbortSignal,
): Promise<CatalogInspectResult> {
  if (bridge) {
    return validateInspectResult(
      await bridge.request(action, { connection, secret }, signal),
      connection.protocolId,
    );
  }
  signal.throwIfAborted();
  const descriptor = getProtocolDescriptor(connection.protocolId);
  if (connection.protocolId === "kling-video") {
    if (action === "discover") {
      return validateInspectResult({
        source: "builtin",
        models: klingReadyCatalogModels().map(entry => klingCatalogDefinitionToInput(entry)),
      }, connection.protocolId);
    }
    throw new Error("Kling 真实连接测试只能在 Windows 桌面内测版中执行。");
  }
  const id = `demo-${connection.protocolId}`;
  return action === "discover"
    ? validateInspectResult({ source: "synthetic" as const, models: [{
        id,
        remoteModelId: id,
        displayName: `模拟 ${descriptor.displayName}`,
        enabled: true,
        capabilities: [
          { id: "chat" },
          { id: "vision" },
          { id: "image", profile: { id: "loopbackImage", version: 1 } },
          { id: "video", profile: { id: "loopbackVideo", version: 1 } },
        ],
        limits: { contextWindow: 32768, maxOutput: 4096 },
      }] }, connection.protocolId)
    : { output: "浏览器预览示例，未进行回环连接。", source: "synthetic" as const };
}

export function emptyConnection(protocolId: ProtocolId = "openai-completions"): ConnectionEditorInput {
  return {
    name: protocolId === "kling-video" ? "Kling AI" : "",
    protocolId,
    endpoint: protocolId === "kling-video" ? "https://api-beijing.klingai.com" : "",
    enabled: true,
    config: protocolId === "kling-video"
      ? { timeout: 60, retries: 0, headers: [] }
      : protocolId === "anthropic-messages"
        ? { timeout: 60, retries: 0, headers: [], anthropicVersion: "2023-06-01", anthropicBeta: "" }
        : { timeout: 60, retries: 0, headers: [], organization: "" },
  };
}

export function connectionInput(value: {
  name: string;
  protocolId: ProtocolId;
  endpoint: string;
  enabled: boolean;
  config: Record<string, unknown>;
}): ConnectionEditorInput {
  return {
    name: value.name,
    protocolId: value.protocolId,
    endpoint: value.endpoint,
    enabled: value.enabled,
    config: JSON.parse(JSON.stringify(value.config)),
  };
}

export function newEmptyModel(connection: ConnectionEditorInput): ModelEditorInput {
  if (connection.protocolId === "kling-video") {
    return {
      id: "",
      remoteModelId: "",
      displayName: "",
      enabled: true,
      capabilities: [],
    };
  }
  return {
    id: "",
    remoteModelId: "",
    displayName: "",
    enabled: true,
    capabilities: [{ id: "chat" }],
  };
}
