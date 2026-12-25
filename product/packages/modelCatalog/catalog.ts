export const localModelCatalogDirectory = "localModelCatalog";

export const capabilities = [
  { id: "chat", label: "对话" }, { id: "vision", label: "识图" },
  { id: "image", label: "生图" }, { id: "video", label: "生视频" }, { id: "transcription", label: "转写" },
] as const;
export type Capability = typeof capabilities[number]["id"];
export const interfaces = {
  "openai-completions": { label: "Chat Completions", route: "/chat/completions", family: "OpenAI" },
  "openai-responses": { label: "Responses", route: "/responses", family: "OpenAI" },
  "anthropic-messages": { label: "Messages", route: "/messages", family: "Anthropic" },
  "kling-video": { label: "Kling Video API", route: "/omni-video/kling-4.0", family: "Kling" },
} as const;
export type InterfaceId = keyof typeof interfaces;
export type MediaAdapter = "loopback-image" | "loopback-video" | "kling-video-omni";
export type CatalogModel = {
  id: string; name: string; enabled: boolean; capabilities: Capability[];
  api?: InterfaceId; contextWindow?: number; maxOutput?: number; reasoning?: boolean; adapter?: MediaAdapter;
};
export type CatalogProvider = {
  id: string; name: string; baseUrl: string; api: InterfaceId; enabled: boolean; models: CatalogModel[];
  headers: { name: string; value: string }[]; timeout: number; retries: number; organization: string;
  anthropicVersion: string; anthropicBeta: string; keyStatus?: "stored" | "unavailable";
};
export type ModelRef = { providerId: string; modelId: string };
export type Catalog = { providers: CatalogProvider[]; defaults: Partial<Record<Capability, ModelRef>> };
export type CatalogSnapshot = Catalog & { revision: number };
export type CatalogChange = { revision: number } & (
  { kind: "provider"; id: string; provider?: CatalogProvider; key: "preserve" | "clear" | "replace"; secret?: string }
  | { kind: "default"; capability: Capability; model: ModelRef | null });

export function isInterface(value: unknown): value is InterfaceId {
  return typeof value === "string" && Object.hasOwn(interfaces, value);
}
export function requestAddress(base: string, api: InterfaceId): string {
  const raw = base.trim();
  if (!/^https?:\/\//i.test(raw) || /[\s\\?#]/.test(raw)) return "";
  try {
    const url = new URL(raw);
    if (!url.hostname || url.username || url.password) return "";
    if (api === "kling-video") {
      return url.origin === "https://api-beijing.klingai.com" && url.pathname === "/" ? `${url.origin}${interfaces[api].route}` : "";
    }
    if (url.protocol === "http:" && url.hostname !== "127.0.0.1" && url.hostname !== "[::1]" && url.hostname !== "localhost") return "";
    const path = url.pathname.replace(/\/+$/, "");
    if (/\/v1\/v1(?:\/|$)/.test(path)) return "";
    const suffix = interfaces[api].route;
    if (Object.values(interfaces).some(item => path.endsWith(item.route))) return path.endsWith(suffix) ? url.origin + path : "";
    return url.origin + path + (path.endsWith("/v1") ? "" : "/v1") + suffix;
  } catch { return ""; }
}
export function newProvider(api: InterfaceId = "openai-completions"): CatalogProvider {
  if (api === "kling-video") return {
    id: `eVideo${crypto.randomUUID().replaceAll("-", "")}`, name: "Kling AI", baseUrl: "https://api-beijing.klingai.com",
    api, enabled: true, models: [], headers: [], timeout: 60, retries: 0, organization: "", anthropicVersion: "2023-06-01", anthropicBeta: "",
  };
  return { id: `eVideo${crypto.randomUUID().replaceAll("-", "")}`, name: "", baseUrl: "", api, enabled: true, models: [], headers: [], timeout: 60, retries: 0,
    organization: "", anthropicVersion: "2023-06-01", anthropicBeta: "" };
}
export function newModel(api: InterfaceId = "openai-completions"): CatalogModel {
  if (api === "kling-video") return { id: "kling-video-omni-4.0", name: "Kling Video Omni 4.0", enabled: true, capabilities: ["video"], adapter: "kling-video-omni" };
  return { id: "", name: "", enabled: true, capabilities: ["chat"] };
}
// 仅限 verification/ 的模型目录夹具调用；正式桌面运行路径不得使用这些合成模型。
export function simulatedModels(api: InterfaceId, includeMedia = true): CatalogModel[] {
  if (api === "kling-video") return [{ id: "kling-video-omni-4.0", name: "Kling Video Omni 4.0", enabled: true, capabilities: ["video"], adapter: "kling-video-omni" }];
  const rows: CatalogModel[] = [{ id: `demo-${api}`, name: `模拟 ${interfaces[api].label}`, enabled: true, capabilities: ["chat", "vision"], contextWindow: 32768, maxOutput: 4096 }];
  if (includeMedia) rows.push(
    { id: "demo-image", name: "模拟图片", enabled: true, capabilities: ["image"], adapter: "loopback-image" },
    { id: "demo-video", name: "模拟视频", enabled: true, capabilities: ["video"], adapter: "loopback-video" },
  );
  return rows;
}
export function modelOptions(capability: Capability, providers: CatalogProvider[]) {
  return providers.filter(provider => provider.enabled).flatMap(provider => provider.models
    .filter(model => model.enabled && model.capabilities.includes(capability)
      && (capability !== "image" && capability !== "video" || model.adapter === `loopback-${capability}` || capability === "video" && model.adapter === "kling-video-omni"))
    .map(model => ({ ref: { providerId: provider.id, modelId: model.id }, key: JSON.stringify([provider.id, model.id]), label: `${provider.name} / ${model.name || model.id}`, id: model.id })));
}
export function reconcileDefaults(catalog: Catalog) {
  const defaults = { ...catalog.defaults };
  const affected = capabilities.filter(({ id }) => {
    const previous = defaults[id];
    return previous && !modelOptions(id, catalog.providers).some(({ ref }) => ref.providerId === previous.providerId && ref.modelId === previous.modelId);
  });
  for (const role of affected) delete defaults[role.id];
  return { defaults, affected };
}

const text = (value: unknown, length: number): value is string => typeof value === "string" && value.length <= length && !/[\u0000-\u001f\u007f]/.test(value);
const stableId = (value: unknown): value is string => text(value, 160) && !!value && !/\s/.test(value) && !["__proto__", "constructor", "prototype"].includes(value);
const int = (value: unknown, min: number, max: number): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const roleIds = new Set<unknown>(capabilities.map(role => role.id));
function validate(message: string): never { throw new Error(message); }
export function normalizeProvider(value: unknown): CatalogProvider {
  if (!record(value) || typeof value.id !== "string" || !/^[a-z][a-zA-Z0-9]{0,95}$/.test(value.id) || !text(value.name, 80) || !value.name.trim() || !text(value.baseUrl, 2048)
    || !isInterface(value.api) || !requestAddress(value.baseUrl, value.api) || typeof value.enabled !== "boolean") validate("请填写供应商名称和匹配协议的有效地址。");
  const { id, name, baseUrl, api, enabled, timeout, retries, organization, anthropicVersion, anthropicBeta } = value;
  if (!int(timeout, 1, 600) || !int(retries, 0, 5) || !text(organization, 128) || !text(anthropicVersion, 32) || !text(anthropicBeta, 200)) validate("请检查超时、重试、组织或协议字段。");
  if (api === "kling-video" && retries !== 0) validate("Kling 生成任务不能配置自动重试，请通过任务查询核对状态。");
  if (!Array.isArray(value.headers) || value.headers.length > 32) validate("自定义请求头不得超过 32 条。");
  const seenHeaders = new Set<string>();
  const headers = value.headers.map((header: unknown) => {
    if (!record(header) || !text(header.name, 80) || !/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(header.name) || !text(header.value, 1024)) validate("自定义请求头名称或值无效。");
    const lower = header.name.toLowerCase();
    if (seenHeaders.has(lower) || /(?:key|auth|token|secret|cookie|credential|password|signature)|^(?:host|content-length|connection|transfer-encoding)$/.test(lower)) validate("请求头重复或包含凭据字段；密钥请在 API Key 栏设置。");
    seenHeaders.add(lower);
    return { name: header.name, value: header.value };
  });
  if (!Array.isArray(value.models) || value.models.length > 64) validate("供应商模型不得超过 64 个。");
  const seenModels = new Set<string>();
  const models = value.models.map((model: unknown): CatalogModel => {
    if (!record(model) || !stableId(model.id) || seenModels.has(model.id) || !text(model.name, 80) || typeof model.enabled !== "boolean" || !Array.isArray(model.capabilities)
      || !model.capabilities.length || model.capabilities.length > capabilities.length || model.capabilities.some(role => !roleIds.has(role))) validate("模型 ID 必须唯一且不含空格，每个模型至少选一种能力。");
    const { id, name, enabled, contextWindow, maxOutput, reasoning, adapter } = model;
    if (model.api != null && (!isInterface(model.api) || interfaces[model.api].family !== interfaces[api].family || !requestAddress(baseUrl, model.api))) validate("模型协议必须与供应商地址和协议系列匹配。");
    if (contextWindow != null && !int(contextWindow, 1, 100000000) || maxOutput != null && !int(maxOutput, 1, 100000000)
      || typeof contextWindow === "number" && typeof maxOutput === "number" && maxOutput > contextWindow || reasoning != null && typeof reasoning !== "boolean") validate("模型上下文和输出限制无效。");
    if (adapter != null && (
      adapter !== "loopback-image" && adapter !== "loopback-video" && adapter !== "kling-video-omni"
      || adapter === "kling-video-omni" && (api !== "kling-video" || !model.capabilities.includes("video"))
      || adapter !== "kling-video-omni" && !model.capabilities.includes(adapter === "loopback-image" ? "image" : "video")
    )) validate("媒体适配器必须与所选供应商协议、图片或视频能力匹配。");
    if (api === "kling-video" && (adapter !== "kling-video-omni" || model.capabilities.some(role => role !== "video"))) {
      validate("Kling Video API 只能配置已绑定的视频模型。");
    }
    seenModels.add(id);
    return { id, name: name.trim(), enabled, capabilities: [...new Set(model.capabilities)], api: model.api ?? undefined,
      contextWindow: typeof contextWindow === "number" ? contextWindow : undefined, maxOutput: typeof maxOutput === "number" ? maxOutput : undefined,
      reasoning: reasoning === true, adapter: adapter ?? undefined };
  });
  return { id, name: name.trim(), baseUrl: baseUrl.trim(), api, enabled, timeout, retries, organization, anthropicVersion, anthropicBeta, headers, models };
}

export function applyCatalogChange(current: Catalog, value: unknown): { catalog: Catalog; credential?: { id: string; action: "preserve" | "replace" | "clear"; secret?: string } } {
  if (!record(value)) validate("配置格式无效。");
  const { id, provider, key, secret, capability, model } = value;
  if (value.kind === "provider") {
    if (!stableId(id) || key !== "preserve" && key !== "replace" && key !== "clear") validate("供应商或密钥操作无效。");
    const replacement = provider === undefined ? undefined : normalizeProvider(provider);
    if (replacement && replacement.id !== id || !replacement && key !== "clear") validate("供应商标识不一致。");
    const previous = current.providers.find(item => item.id === id);
    const providers = [...current.providers];
    if (replacement) {
      if (providers.some(item => item.id !== id && item.name.toLowerCase() === replacement.name.toLowerCase())) validate("已有同名供应商。");
      providers.splice(previous ? providers.indexOf(previous) : providers.length, previous ? 1 : 0, replacement);
    } else if (previous) providers.splice(providers.indexOf(previous), 1);
    if (providers.length > 32) validate("供应商不得超过 32 家。");
    if (key === "replace" && (!text(secret, 4096) || !secret.trim())) validate("请输入新的 API Key。");
    const moved = previous && replacement && previous.baseUrl !== replacement.baseUrl;
    const catalog = { providers, defaults: { ...current.defaults } };
    return { catalog: { ...catalog, defaults: reconcileDefaults(catalog).defaults }, credential: { id, action: moved && key === "preserve" ? "clear" : key, secret: key === "replace" ? secret as string : undefined } };
  }
  if (value.kind !== "default" || !roleIds.has(capability)) validate("默认模型类别无效。");
  const role = capability as Capability;
  const defaults = { ...current.defaults };
  if (model === null) delete defaults[role];
  else {
    const selected = modelOptions(role, current.providers).find(({ ref }) => record(model) && ref.providerId === model.providerId && ref.modelId === model.modelId);
    if (!selected) validate("此模型不能用于该默认项。");
    defaults[role] = selected.ref;
  }
  return { catalog: { providers: current.providers, defaults } };
}
