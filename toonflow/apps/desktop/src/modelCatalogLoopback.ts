import { interfaces, isInterface, simulatedModels, type InterfaceId } from "../../../packages/modelCatalog/catalog";
import { profileForCapability, stableModelId, type ModelEditorInput } from "../../../packages/modelCatalog/catalogOperations";

const sample = "eVideo 本机模拟连接正常。";
const requests: Record<InterfaceId, object> = {
  "openai-completions": { messages: [{ role: "user", content: "synthetic check" }], stream: true },
  "openai-responses": { input: "synthetic check", stream: true },
  "anthropic-messages": { messages: [{ role: "user", content: "synthetic check" }], max_tokens: 32, stream: true },
  "kling-video": {},
};
function eventData(api: InterfaceId, text: string) {
  if (api === "openai-completions") return { choices: [{ delta: { content: text } }] };
  if (api === "openai-responses") return { type: "response.output_text.delta", delta: text };
  return { type: "content_block_delta", delta: { type: "text_delta", text } };
}
function readDelta(api: InterfaceId, value: string): string {
  if (value === "[DONE]") return "";
  const data = JSON.parse(value);
  if (api === "openai-completions") return data.choices?.[0]?.delta?.content ?? "";
  if (api === "openai-responses" && data.type === "response.output_text.delta") return data.delta;
  if (api === "anthropic-messages" && data.type === "content_block_delta" && data.delta?.type === "text_delta") return data.delta.text;
  return "";
}

function toModelEditorInput(api: InterfaceId, model: ReturnType<typeof simulatedModels>[number]): ModelEditorInput {
  return {
    id: stableModelId(model.id),
    remoteModelId: model.id,
    displayName: model.name || model.id,
    enabled: model.enabled,
    capabilities: model.capabilities.map(capability => ({
      id: capability,
      profile: profileForCapability(api, capability),
    })),
    ...(model.contextWindow != null || model.maxOutput != null || model.reasoning != null
      ? {
          limits: {
            contextWindow: model.contextWindow,
            maxOutput: model.maxOutput,
            reasoning: model.reasoning,
          },
        }
      : {}),
  };
}

// The address, prompt, headers and payload are chosen by the host, never by the form.
export async function inspectLoopbackModels(action: "discover" | "test", api: unknown, signal: AbortSignal) {
  if (!isInterface(api)) throw new Error("请选择受支持的协议。");
  signal.throwIfAborted();
  const route = `/v1${interfaces[api].route}`;
  const model = `demo-${api}`;
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, async fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === "/v1/models" && request.method === "GET") return Response.json({ data: [{ id: model }] });
    if (path !== route || request.method !== "POST") return new Response(null, { status: 404 });
    const body = await request.json() as { model?: string; stream?: boolean };
    if (body.model !== model || !body.stream || (api === "anthropic-messages" && request.headers.get("anthropic-version") !== "2023-06-01")) {
      return new Response(null, { status: 400 });
    }
    let index = 0;
    const chunks = [sample.slice(0, 7), sample.slice(7)];
    return new Response(new ReadableStream<Uint8Array>({ async pull(controller) {
      if (index >= chunks.length) { controller.close(); return; }
      await Bun.sleep(16);
      if (!request.signal.aborted) controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify(eventData(api, chunks[index++]!))}\n\n`));
    } }), { headers: { "content-type": "text/event-stream; charset=utf-8" } });
  } });
  try {
    const options = { signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]), redirect: "error" as const };
    if (action === "discover") {
      const response = await fetch(new URL("/v1/models", server.url), options);
      if (!response.ok) throw new Error("本机模拟发现失败。");
      const result = await response.json() as { data: { id: string }[] };
      const models = simulatedModels(api, false)
        .filter(item => result.data.some(entry => entry.id === item.id))
        .map(item => toModelEditorInput(api, item));
      return { models };
    }
    const response = await fetch(new URL(route, server.url), { ...options, method: "POST",
      headers: { "content-type": "application/json", ...(api === "anthropic-messages" ? { "anthropic-version": "2023-06-01" } : {}) },
      body: JSON.stringify({ model, ...requests[api] }),
    });
    if (!response.ok || !response.body || !response.headers.get("content-type")?.startsWith("text/event-stream")) throw new Error("本机模拟连接失败。");
    let pending = "", output = "";
    const stream = response.body.pipeThrough(new TextDecoderStream());
    for await (const chunk of stream) {
      pending += chunk;
      const events = pending.split("\n\n");
      pending = events.pop()!;
      for (const event of events) if (event.startsWith("data: ")) output += readDelta(api, event.slice(6));
    }
    signal.throwIfAborted();
    if (output !== sample) throw new Error("本机模拟流式回包不完整。");
    return { output };
  } finally { await server.stop(true); }
}
