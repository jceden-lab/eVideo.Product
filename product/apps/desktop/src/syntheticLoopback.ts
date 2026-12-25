import {
  syntheticLoopbackChatModelId,
  syntheticLoopbackConnectionId,
  syntheticLoopbackImageModelId,
  syntheticLoopbackVideoModelId,
} from "../../../packages/modelCatalog/controlledExecution";
import type { CatalogSnapshotV2 } from "../../../packages/modelCatalog/catalogV2";
import type { ModelEditorInput } from "../../../packages/modelCatalog/catalogOperations";

const connectionName = "eVideo 本机合成模型";
// 仅用于让内置回环连接满足既有凭据状态投影；不是真实服务凭据，也不会外发。
const syntheticSecret = "evideo-local-synthetic";

const syntheticModels: ModelEditorInput[] = [
  {
    id: syntheticLoopbackChatModelId,
    remoteModelId: syntheticLoopbackChatModelId,
    displayName: "本机合成对话",
    enabled: true,
    capabilities: [{ id: "chat" }],
  },
  {
    id: syntheticLoopbackImageModelId,
    remoteModelId: syntheticLoopbackImageModelId,
    displayName: "本机合成图片",
    enabled: true,
    capabilities: [{ id: "image", profile: { id: "loopbackImage", version: 1 } }],
  },
  {
    id: syntheticLoopbackVideoModelId,
    remoteModelId: syntheticLoopbackVideoModelId,
    displayName: "本机合成视频",
    enabled: true,
    capabilities: [{ id: "video", profile: { id: "loopbackVideo", version: 1 } }],
  },
];

const replyText = "这是 eVideo 本机合成模型的模拟回复，未连接任何外部模型服务。";

export function startSyntheticLoopbackServer(options: { reply?: string } = {}) {
  const reply = options.reply ?? replyText;
  let requests = 0;
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      requests++;
      const url = new URL(request.url);
      if (url.pathname === "/v1/models" && request.method === "GET") {
        return Response.json({
          object: "list",
          data: syntheticModels.map(model => ({ id: model.remoteModelId, object: "model" })),
        });
      }
      if (url.pathname !== "/v1/chat/completions" || request.method !== "POST") {
        return new Response("not found", { status: 404 });
      }
      let body: { model?: unknown; stream?: unknown };
      try {
        body = await request.json() as typeof body;
      } catch {
        return Response.json({ error: { message: "invalid request" } }, { status: 400 });
      }
      const model = typeof body.model === "string" ? body.model : syntheticLoopbackChatModelId;
      const created = Math.floor(Date.now() / 1000);
      if (body.stream === false) {
        return Response.json({
          id: "chatcmpl-evideo-synthetic",
          object: "chat.completion",
          created,
          model,
          choices: [{ index: 0, message: { role: "assistant", content: reply }, finish_reason: "stop" }],
          usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
        });
      }
      const chunk = (delta: Record<string, unknown>, finish: string | null = null) => `data: ${JSON.stringify({
        id: "chatcmpl-evideo-synthetic",
        object: "chat.completion.chunk",
        created,
        model,
        choices: [{ index: 0, delta, finish_reason: finish }],
      })}\n\n`;
      return new Response(`${chunk({ role: "assistant", content: reply })}${chunk({}, "stop")}data: [DONE]\n\n`, {
        headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store" },
      });
    },
  });
  return {
    origin: `http://127.0.0.1:${server.port}`,
    port: server.port,
    requestCount: () => requests,
    stop: () => { void server.stop(true); },
  };
}

type SyntheticCatalogStore = {
  read(): CatalogSnapshotV2;
  save(value: unknown): CatalogSnapshotV2;
};

// 仅限 verification/ 独立验收与显式 EVIDEO_ENABLE_SYNTHETIC_TEST_MODELS=1 的工程测试构建调用；
// 正式桌面运行路径不得调用，避免合成连接、模型或默认值进入普通用户目录。
export function seedSyntheticLoopbackCatalog(store: SyntheticCatalogStore, origin: string) {
  const endpoint = `${origin.replace(/\/+$/, "")}/v1`;
  const existing = store.read();
  const connection = existing.catalog.connections.find(item => item.id === syntheticLoopbackConnectionId);
  const modelsReady = syntheticModels.every(model => existing.catalog.models.some(item =>
    item.connectionId === syntheticLoopbackConnectionId && item.id === model.id && item.enabled && item.archivedAt == null));
  if (!connection || connection.protocolId !== "openai-completions" || connection.endpoint !== endpoint
    || !connection.enabled || connection.archivedAt != null
    || existing.credentialStatus[syntheticLoopbackConnectionId] !== "stored" || !modelsReady) {
    const snapshot = store.save({
      kind: "connection",
      revision: existing.revision,
      connectionId: syntheticLoopbackConnectionId,
      connection: {
        name: connectionName,
        protocolId: "openai-completions",
        endpoint,
        enabled: true,
        config: { timeout: 60, retries: 0, headers: [], organization: "" },
      },
      models: syntheticModels,
      credentialAction: "replace",
      secret: syntheticSecret,
      confirmDefaultClear: true,
    });
    if (snapshot.credentialStatus[syntheticLoopbackConnectionId] !== "stored") {
      throw new Error("本机合成模型凭据状态未保存。");
    }
  }
  const defaults = [
    ["image", syntheticLoopbackImageModelId],
    ["video", syntheticLoopbackVideoModelId],
  ] as const;
  for (const [capabilityId, modelId] of defaults) {
    const snapshot = store.read();
    const current = snapshot.catalog.defaults[capabilityId];
    if (current?.connectionId === syntheticLoopbackConnectionId && current.modelId === modelId) continue;
    store.save({
      kind: "default",
      revision: snapshot.revision,
      capabilityId,
      model: { connectionId: syntheticLoopbackConnectionId, modelId },
    });
  }
  // 对话模型：合成对话只保留为工程测试能力，不再作为正式创作入口的默认模型；
  // 旧版本默认指向合成对话时清除默认，让用户改用自己在模型设置中配置的真实对话模型。
  const snapshot = store.read();
  const chatDefault = snapshot.catalog.defaults.chat;
  if (chatDefault?.connectionId === syntheticLoopbackConnectionId && chatDefault.modelId === syntheticLoopbackChatModelId) {
    store.save({ kind: "default", revision: snapshot.revision, capabilityId: "chat", model: null });
  }
}
