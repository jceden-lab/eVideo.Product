import { endpointFetch } from "@/utils/network/transport";
import { stableModelId, type ModelEditorInput } from "../../../../../packages/modelCatalog/catalogOperations";
import { z } from "zod";

// 模型配置页的“测试连接 / 发现模型”真实实现（OpenAI / Anthropic 三种对话协议）。
// 只读取 `GET /models`（Anthropic 为 `GET /v1/models`），不发送对话请求、不产生模型调用费用。
// 请求经 endpointFetch：公网地址校验 + DNS 固定 + 禁止重定向；密钥只出现在本次请求头，不写日志。

export type ChatCatalogProtocolId = "openai-completions" | "openai-responses" | "anthropic-messages";

export type ChatInspectConnection = {
  id: string;
  name: string;
  protocolId: string;
  endpoint: string;
  config: Record<string, unknown>;
};

function isChatProtocol(protocolId: string): protocolId is ChatCatalogProtocolId {
  return protocolId === "openai-completions" || protocolId === "openai-responses" || protocolId === "anthropic-messages";
}

function customHeaders(config: Record<string, unknown>) {
  const headers: Record<string, string> = {};
  if (Array.isArray(config.headers)) {
    for (const header of config.headers) {
      if (!header || typeof header !== "object" || Array.isArray(header)) continue;
      const { name, value } = header as { name?: unknown; value?: unknown };
      if (typeof name === "string" && name && typeof value === "string") headers[name] = value;
    }
  }
  return headers;
}

// 注意：本模块被 Desktop 模型配置桥接层预加载，不得导入 conf 或任何会提前初始化数据目录的模块。
function chatProviderBaseUrl(apiUrl: string, protocol: ChatCatalogProtocolId) {
  const url = new URL(apiUrl);
  url.pathname = url.pathname.replace(/\/+$/, "") || "/";
  // Anthropic SDK 自带 /v1/messages；兼容旧配置中的 /v1，同时保留网关路径前缀。
  if (protocol === "anthropic-messages") url.pathname = url.pathname.replace(/\/v1$/, "") || "/";
  else if (url.pathname === "/") url.pathname = "/v1";
  return url.href.replace(/\/+$/, "");
}

function modelsUrl(protocolId: ChatCatalogProtocolId, endpoint: string) {
  const url = new URL(chatProviderBaseUrl(endpoint, protocolId));
  url.pathname = `${url.pathname.replace(/\/+$/, "")}${protocolId === "anthropic-messages" ? "/v1" : ""}/models`;
  return url;
}

function authHeaders(protocolId: ChatCatalogProtocolId, apiKey: string, config: Record<string, unknown>) {
  const headers = new Headers({ Accept: "application/json" });
  if (protocolId === "anthropic-messages") {
    headers.set("anthropic-version", typeof config.anthropicVersion === "string" && config.anthropicVersion
      ? config.anthropicVersion : "2023-06-01");
    if (typeof config.anthropicBeta === "string" && config.anthropicBeta.trim()) headers.set("anthropic-beta", config.anthropicBeta.trim());
    if (apiKey) headers.set("x-api-key", apiKey);
  } else {
    if (apiKey) headers.set("Authorization", `Bearer ${apiKey}`);
    if (typeof config.organization === "string" && config.organization.trim()) headers.set("OpenAI-Organization", config.organization.trim());
  }
  for (const [name, value] of Object.entries(customHeaders(config))) headers.set(name, value);
  return headers;
}

function timeoutSeconds(config: Record<string, unknown>) {
  const value = config.timeout;
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 1 && value <= 600 ? value : 60;
}

function failureMessage(status: number | undefined) {
  if (status === 401) return "鉴权失败（HTTP 401），请检查 API Key。";
  if (status === 403) return "服务拒绝访问（HTTP 403），请检查账号或模型权限。";
  if (status === 404) return "服务未提供模型列表接口（HTTP 404），请检查 Endpoint 是否正确。";
  if (status === 429) return "请求过于频繁或额度受限（HTTP 429），请稍后重试。";
  if (status && status >= 500) return `服务暂时不可用（HTTP ${status}），请稍后重试。`;
  return "无法连接该服务，请检查 Endpoint、网络与证书。";
}

const discoveredModelSchema = z.object({
  id: z.string().optional(),
  name: z.string().optional(),
  display_name: z.string().optional(),
  displayName: z.string().optional(),
  inputTokenLimit: z.number().int().positive().optional(),
  outputTokenLimit: z.number().int().positive().optional(),
});

async function fetchChatModels(connection: ChatInspectConnection, apiKey: string, signal: AbortSignal) {
  if (!isChatProtocol(connection.protocolId)) throw new Error("此协议没有可用的真实模型发现。");
  const url = modelsUrl(connection.protocolId, connection.endpoint);
  if (connection.protocolId === "anthropic-messages") url.searchParams.set("limit", "1000");
  const headers = authHeaders(connection.protocolId, apiKey, connection.config);
  const models = new Map<string, { id: string; label: string; contextWindow?: number; maxOutputTokens?: number }>();
  const cursors = new Set<string>();
  for (let page = 0; page < 20; page++) {
    const response = await endpointFetch(url, { method: "GET", headers, redirect: "error", signal });
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      const failure = new Error(`模型列表获取失败：${failureMessage(response.status)}`) as Error & { status?: number };
      failure.status = response.status;
      throw failure;
    }
    const result = z.object({
      data: z.array(discoveredModelSchema),
      has_more: z.boolean().optional(),
      last_id: z.string().nullable().optional(),
    }).parse(await response.json());
    for (const item of result.data) {
      const id = item.id?.trim();
      if (!id) throw new Error("获取到的模型列表包含无效的模型 ID，无法正常加载。");
      models.set(id, {
        id,
        label: item.display_name || item.displayName || item.name || id,
        contextWindow: item.inputTokenLimit,
        maxOutputTokens: item.outputTokenLimit,
      });
    }
    const cursor = connection.protocolId === "anthropic-messages" && result.has_more ? result.last_id ?? undefined : undefined;
    if (connection.protocolId === "anthropic-messages" && result.has_more && !cursor) throw new Error("模型列表缺少分页游标，无法继续获取后续模型。");
    if (!cursor) break;
    if (cursors.has(cursor)) throw new Error("模型列表返回了重复的分页游标，已停止获取后续模型。");
    cursors.add(cursor);
    url.searchParams.set("after_id", cursor);
  }
  return [...models.values()];
}

export async function testLocalChatProvider(
  connection: ChatInspectConnection,
  apiKey: string,
  signal: AbortSignal,
) {
  if (!isChatProtocol(connection.protocolId)) throw new Error("此协议没有可用的真实连接测试。");
  if (!apiKey.trim()) throw new Error("请先设置 API Key。");
  const url = modelsUrl(connection.protocolId, connection.endpoint);
  const startedAt = performance.now();
  const timeout = AbortSignal.timeout(timeoutSeconds(connection.config) * 1000);
  const requestSignal = AbortSignal.any([signal, timeout]);
  try {
    const response = await endpointFetch(url, {
      method: "GET",
      headers: authHeaders(connection.protocolId, apiKey.trim(), connection.config),
      redirect: "error",
      signal: requestSignal,
    });
    await response.body?.cancel().catch(() => undefined);
    if (!response.ok) {
      return {
        success: false,
        provider: connection.name,
        endpoint: url.href,
        durationMs: Math.round(performance.now() - startedAt),
        httpStatus: response.status,
        message: `连接测试失败：${failureMessage(response.status)}`,
      };
    }
    return {
      success: true,
      provider: connection.name,
      endpoint: url.href,
      durationMs: Math.round(performance.now() - startedAt),
      httpStatus: response.status,
      message: "已连接真实服务并完成鉴权（读取模型列表，未发送对话请求）。",
    };
  } catch (cause) {
    if (signal.aborted) throw signal.reason;
    const timeoutHit = timeout.aborted;
    return {
      success: false,
      provider: connection.name,
      endpoint: url.href,
      durationMs: Math.round(performance.now() - startedAt),
      message: timeoutHit ? "连接测试超时，请检查 Endpoint 或网络。" : failureMessage(undefined),
      ...(timeoutHit ? { httpStatus: undefined } : {}),
      ...(cause && typeof cause === "object" && "code" in cause ? { code: String((cause as { code?: unknown }).code) } : {}),
    };
  }
}

export async function discoverLocalChatModels(
  connection: ChatInspectConnection,
  apiKey: string,
  signal: AbortSignal,
) {
  if (!isChatProtocol(connection.protocolId)) throw new Error("此协议没有可用的真实模型发现。");
  if (!apiKey.trim()) throw new Error("请先设置 API Key。");
  const timeout = AbortSignal.timeout(timeoutSeconds(connection.config) * 1000);
  const requestSignal = AbortSignal.any([signal, timeout]);
  const discovered = await fetchChatModels(connection, apiKey.trim(), requestSignal);
  const used = new Set<string>();
  const models: ModelEditorInput[] = [];
  for (const model of discovered.slice(0, 500)) {
    let id = stableModelId(model.id);
    for (let suffix = 2; used.has(id); suffix++) id = `${stableModelId(model.id)}-${suffix}`;
    used.add(id);
    models.push({
      id,
      remoteModelId: model.id,
      displayName: (model.label || model.id).slice(0, 160),
      enabled: true,
      capabilities: [{ id: "chat" }],
      ...(model.contextWindow || model.maxOutputTokens ? {
        limits: {
          ...(model.contextWindow ? { contextWindow: model.contextWindow } : {}),
          ...(model.maxOutputTokens ? { maxOutput: model.maxOutputTokens } : {}),
        },
      } : {}),
    });
  }
  return { models };
}
