import { t, translateMessage } from "@/lib/i18n";
import { mkdir, readFile, realpath, stat, unlink } from "@toonflow/file";
import { join, relative } from "node:path";
import { createHash } from "node:crypto";
import type { IncomingMessage } from "node:http";
import { lookup } from "node:dns/promises";
import { request as httpsRequest, type RequestOptions } from "node:https";
import { BlockList, isIP } from "node:net";
import type { Provider, ProviderTaskData } from "@toonflow/providers";
import type { GeneratedMedia, MediaGenerationRequest, MediaModel, MediaReference } from "@toonflow/tools-scaffold/runtime";
import conf from "@/utils/conf";
import { getAccountProvider } from "@/utils/ai/provider";
import { getMediaProvider, listMediaProviders, loadMediaProviderSource } from "@/utils/media/provider";
import { lockWorkspaceFiles, resolveWorkspacePath, writeWorkspaceFile } from "@/utils/workspace/files";
import { beginGeneration, getProviderPrice } from "@/utils/media/billing";
import { detectMimeType, readPriceReference } from "@/utils/media/priceReference";
import { modelGateway } from "@/utils/multiTenant/gateway";
import { isolatedMediaCatalog } from "@/utils/isolatedMediaCatalog";
import { getLocalModelCatalogHost } from "../../../../../packages/modelCatalog/host";
import {
  assertModelExecutionAllowed,
  isControlledBetaExecution,
  modelExecutionBlockedCapabilityMessage,
  modelExecutionBlockedCode,
} from "../../../../../packages/modelCatalog/controlledExecution";
import { listLocalMediaModels, localMediaDownloadPolicy, resolveLocalMediaProvider } from "@/utils/media/localProviders";
import { isHappywanResultUrl } from "@/utils/media/happywanProvider";
import { requireServerProtectedOperation } from "@/utils/license";

const maxMediaSize = 100 * 1024 * 1024;
const klingResultHosts = ["klingai.com", "kechuangai.com"] as const;
const blockedIpv4 = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
  ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24],
  ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4], ["255.255.255.255", 32],
] as const) blockedIpv4.addSubnet(network, prefix, "ipv4");
const publicIpv6 = new BlockList();
publicIpv6.addSubnet("2000::", 3, "ipv6");
const blockedIpv6 = new BlockList();
for (const [network, prefix] of [
  ["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20], ["5f00::", 16],
] as const) blockedIpv6.addSubnet(network, prefix, "ipv6");
export type MediaGenerationCheckpoint = {
  providerData?: ProviderTaskData;
  assets?: Extract<MediaAsset, { type: "url" }>[];
  assetCount?: number;
  files?: (GeneratedMedia & { index: number; hash: string })[];
};

type MediaGenerationTask = {
  taskId: string;
  resume: boolean;
  checkpoint: MediaGenerationCheckpoint;
  modelRouteCipher?: string;
  save: (patch: Partial<MediaGenerationCheckpoint>) => Promise<void>;
};
type KlingDownloadDependencies = {
  resolver?: typeof lookup;
  request?: (options: RequestOptions, callback: (response: IncomingMessage) => void) => ReturnType<typeof httpsRequest>;
};
const notSubmittedFailures = new WeakSet<object>();

export function isMediaNotSubmitted(cause: unknown) {
  return !!cause && typeof cause === "object" && notSubmittedFailures.has(cause);
}
const mediaExtensions: Record<string, string> = {
  "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif",
  "image/avif": "avif", "image/bmp": "bmp", "image/tiff": "tiff",
  "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov", "video/ogg": "ogv",
  "audio/mpeg": "mp3", "audio/wav": "wav", "audio/ogg": "ogg", "audio/webm": "webm",
  "audio/flac": "flac", "audio/aac": "aac", "audio/mp4": "m4a", "audio/opus": "opus", "audio/pcm": "pcm",
};

function invalid(message: string): never {
  throw Object.assign(new Error(message), { status: 400 });
}

function requireGenerationMode(task?: MediaGenerationTask) {
  if (modelGateway.enabled()) {
    if (!task?.modelRouteCipher) invalid("多租户媒体生成必须通过持久任务提交");
  } else if (task?.modelRouteCipher) {
    throw Object.assign(new Error("多租户模型路由尚未开启"), { status: 403 });
  }
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function imageOptions(value: unknown, pattern: RegExp) {
  return Array.isArray(value) ? [...new Set(value.filter((item): item is string => typeof item === "string" && item.length <= 64 && item === item.trim() && pattern.test(item)))] : undefined;
}

export async function listMediaModels(): Promise<MediaModel[]> {
  if (modelGateway.enabled()) return modelGateway.catalog(["image", "video", "audio"]);
  if (getLocalModelCatalogHost()) return listLocalMediaModels();
  const isolated = isolatedMediaCatalog.getStore();
  if (isolated) return isolated.models;
  const installedProviders = await listMediaProviders();
  installedProviders.sort((left, right) => Number(right.id === "toonflow") - Number(left.id === "toonflow"));
  // ACT: 模型能力以已安装源码为准，读取目录不请求在线预设；旧源码需更新后才能获得新增能力。
  return installedProviders.filter(provider => provider.id !== "toonflow" || !!getAccountProvider()).flatMap(provider => provider.models.flatMap(model => {
    if (model.type !== "image" && model.type !== "video" && model.type !== "audio") return [];
    return [{
      providerId: provider.id, providerLabel: provider.label, modelId: model.id, label: model.label, type: model.type,
      supportsPrice: "supportsPrice" in provider && provider.supportsPrice === true,
      rules: model.rules,
      mode: model.mode, durationResolutionMap: model.durationResolutionMap, audio: model.audio,
      ...(model.type === "audio" ? { voices: model.voices } : {}),
      ...(model.type === "image" ? {
        imageSizes: imageOptions(model.imageSizes, /^[^\u0000-\u001f\u007f]+$/),
        imageRatios: imageOptions(model.imageRatios, /^[1-9]\d{0,3}:[1-9]\d{0,3}$/),
      } : {}),
    } as MediaModel];
  }));
}

export async function readReference(cwd: string, reference: MediaReference, mediaType: string, signal?: AbortSignal): Promise<Extract<MediaInput, { type: "base64" }>> {
  signal?.throwIfAborted();
  const { path } = await resolveWorkspacePath(cwd, reference.path);
  const info = await stat(path);
  if (!info.isFile() || info.size > maxMediaSize) invalid("参考媒体须为不超过 100 MB 的文件");
  const bytes = await readFile(path, { signal });
  if (!bytes.length || bytes.length > maxMediaSize) invalid("参考媒体为空或超过 100 MB");
  const mimeType = detectMimeType(bytes, reference.mimeType);
  if (!mimeType.startsWith(`${mediaType}/`)) invalid(t`参考媒体类型须为 ${mediaType}`);
  return { type: "base64", data: bytes.toString("base64"), mimeType, name: reference.path };
}

export function isKlingResultUrl(url: URL) {
  const hostname = url.hostname.toLowerCase();
  return url.protocol === "https:" && !url.username && !url.password && !url.hash && (!url.port || url.port === "443")
    && klingResultHosts.some(host => hostname === host || hostname.endsWith(`.${host}`));
}

// HappyWan（OpenAI Videos 网关）返回的是带签名的阿里云 OSS 临时地址（约 24 小时有效）；
// 域名谓词由适配器模块统一提供，避免下载策略与结果解析出现两份定义。
export { isHappywanResultUrl };

export type StrictResultPolicy = "kling" | "happywan";

export function isStrictResultUrl(url: URL, policy: StrictResultPolicy) {
  return policy === "kling" ? isKlingResultUrl(url) : isHappywanResultUrl(url);
}

export function isPublicNetworkAddress(address: string): boolean {
  const family = isIP(address);
  if (address.includes("%")) return false;
  if (family === 4) return !blockedIpv4.check(address, "ipv4");
  if (family === 6) return publicIpv6.check(address, "ipv6") && !blockedIpv6.check(address, "ipv6");
  return false;
}

export async function assertPublicStrictTarget(url: URL, policy: StrictResultPolicy, resolver: typeof lookup = lookup) {
  if (!isStrictResultUrl(url, policy)) {
    invalid(policy === "kling" ? "Kling 生成结果地址不在许可域名内" : "HappyWan 生成结果地址不在许可域名内");
  }
  const addresses = await resolver(url.hostname, { all: true, verbatim: true }).catch(() => []);
  if (!addresses.length || addresses.some(({ address }) => !isPublicNetworkAddress(address))) {
    invalid(policy === "kling" ? "Kling 生成结果域名解析到非公网地址" : "HappyWan 生成结果域名解析到非公网地址");
  }
  return addresses;
}

export async function assertPublicKlingTarget(url: URL, resolver: typeof lookup = lookup) {
  return assertPublicStrictTarget(url, "kling", resolver);
}

export async function downloadStrictAsset(
  url: string,
  policy: StrictResultPolicy,
  signal?: AbortSignal,
  dependencies: KlingDownloadDependencies = {},
) {
  const label = policy === "kling" ? "Kling" : "HappyWan";
  if (!/^https:\/\//i.test(url)) invalid(`${label} 生成结果必须使用 HTTPS`);
  const parsed = new URL(url);
  const addresses = await assertPublicStrictTarget(parsed, policy, dependencies.resolver ?? lookup);
  const address = addresses[0]!;
  const timeout = AbortSignal.timeout(60_000);
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const response = await new Promise<IncomingMessage>((resolve, reject) => {
    const request = (dependencies.request ?? httpsRequest)({
      protocol: "https:",
      hostname: address.address,
      port: parsed.port ? Number(parsed.port) : 443,
      path: `${parsed.pathname}${parsed.search}`,
      method: "GET",
      servername: parsed.hostname,
      rejectUnauthorized: true,
      agent: false,
      signal: requestSignal,
      headers: {
        "Accept": "image/*,video/*,application/octet-stream;q=0.9,*/*;q=0.1",
        "Host": parsed.host,
      },
    }, resolve);
    request.once("error", reject);
    request.end();
  });
  const status = response.statusCode ?? 0;
  if (status >= 300 && status < 400) {
    response.resume();
    throw Object.assign(new Error(t`${label} 生成结果返回了重定向（HTTP ${status}），已拒绝跟随`), {
      code: "MEDIA_ASSET_REDIRECT_FORBIDDEN",
    });
  }
  if (status < 200 || status >= 300) {
    response.resume();
    throw Object.assign(new Error(t`下载生成结果失败（HTTP ${status}）`), {
      code: [401, 403, 404, 410].includes(status) ? "MEDIA_ASSET_URL_EXPIRED" : "MEDIA_ASSET_DOWNLOAD_FAILED",
    });
  }
  const contentLength = Number(response.headers["content-length"]);
  if (Number.isFinite(contentLength) && contentLength > maxMediaSize) {
    response.destroy();
    invalid("生成文件不能超过 100 MB");
  }
  const chunks: Buffer[] = [];
  let size = 0;
  try {
    for await (const chunk of response) {
      signal?.throwIfAborted();
      const value = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += value.byteLength;
      if (size > maxMediaSize) invalid("生成文件不能超过 100 MB");
      chunks.push(value);
    }
  } finally { response.destroy(); }
  return { bytes: Buffer.concat(chunks, size), mimeType: String(response.headers["content-type"] ?? "") };
}

export async function downloadKlingAsset(url: string, signal?: AbortSignal, dependencies: KlingDownloadDependencies = {}) {
  return downloadStrictAsset(url, "kling", signal, dependencies);
}

export async function downloadHappywanAsset(url: string, signal?: AbortSignal, dependencies: KlingDownloadDependencies = {}) {
  return downloadStrictAsset(url, "happywan", signal, dependencies);
}

async function downloadAsset(url: string, signal?: AbortSignal, policy?: StrictResultPolicy) {
  if (policy) return downloadStrictAsset(url, policy, signal);
  if (!/^https?:\/\//i.test(url)) invalid("生成结果必须使用 HTTP 或 HTTPS 地址");
  const parsed = new URL(url);
  const timeout = AbortSignal.timeout(60_000);
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const response = await fetch(parsed, { signal: requestSignal, redirect: "follow" });
  if (!response.ok) {
    await response.body?.cancel();
    throw Object.assign(new Error(t`下载生成结果失败（HTTP ${response.status}）`), {
      code: [401, 403, 404, 410].includes(response.status) ? "MEDIA_ASSET_URL_EXPIRED" : "MEDIA_ASSET_DOWNLOAD_FAILED",
    });
  }
  if (Number(response.headers.get("content-length")) > maxMediaSize) {
    await response.body?.cancel();
    invalid("生成文件不能超过 100 MB");
  }
  const reader = response.body?.getReader();
  if (!reader) invalid("生成结果为空");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      signal?.throwIfAborted();
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxMediaSize) invalid("生成文件不能超过 100 MB");
      chunks.push(value);
    }
  } finally { await reader.cancel(); }
  return { bytes: Buffer.concat(chunks, size), mimeType: response.headers.get("content-type") ?? "" };
}

async function assetBytes(asset: MediaAsset, mediaType: "image" | "video" | "audio", signal?: AbortSignal, policy?: StrictResultPolicy) {
  if (!asset || asset.mediaType !== mediaType) invalid("供应商返回的媒体类型不正确");
  let bytes: Uint8Array;
  let mimeType = asset.mimeType ?? "";
  if (asset.type === "url") {
    const result = await downloadAsset(asset.url, signal, policy);
    bytes = result.bytes;
    const responseMimeType = result.mimeType.split(";")[0].trim().toLowerCase();
    mimeType = responseMimeType && responseMimeType !== "application/octet-stream" ? result.mimeType : mimeType;
  } else if (asset.type === "base64") {
    const data = /^data:([^;,]+);base64,([\s\S]+)$/.exec(asset.data);
    const content = (data?.[2] ?? asset.data).replace(/\s/g, "");
    if (content.length > Math.ceil(maxMediaSize / 3) * 4 || !/^[a-zA-Z0-9+/]*={0,2}$/.test(content) || content.length % 4 === 1) invalid("生成结果的 base64 内容无效或超过 100 MB");
    bytes = Buffer.from(content, "base64");
    mimeType = data?.[1] ?? mimeType;
  } else if (asset.type === "binary" && ArrayBuffer.isView(asset.data) && asset.data.BYTES_PER_ELEMENT === 1) {
    bytes = asset.data;
  } else { return invalid("供应商返回了无效的媒体结果"); }
  if (!bytes.byteLength || bytes.byteLength > maxMediaSize) invalid("生成文件为空或超过 100 MB");
  mimeType = detectMimeType(bytes, mimeType);
  if (!mimeType.startsWith(`${mediaType}/`) || !mediaExtensions[mimeType]) invalid("生成结果不是支持的图片、视频或音频格式");
  return { bytes, mimeType };
}

function resumableAssets(assets: MediaAsset[], mediaType: "image" | "video" | "audio") {
  for (const asset of assets) {
    if (!asset || asset.mediaType !== mediaType || !["url", "base64", "binary"].includes(asset.type)) invalid("供应商返回的媒体类型不正确");
    if (asset.type === "url" && (typeof asset.url !== "string" || !/^https?:\/\//i.test(asset.url))) invalid("生成结果必须使用 HTTP 或 HTTPS 地址");
  }
  return assets.every(asset => asset.type === "url") ? assets.map(asset => {
    const value = asset as Extract<MediaAsset, { type: "url" }>;
    return { type: "url" as const, mediaType, url: value.url, ...(typeof value.mimeType === "string" ? { mimeType: value.mimeType } : {}) };
  }) : undefined;
}

async function prepareRequest<T>(directory: string | undefined, mediaType: "image" | "video" | "audio", request: MediaGenerationRequest,
  read: (cwd: string, reference: MediaReference, type: string, signal?: AbortSignal) => Promise<T>, signal?: AbortSignal, supportsOrder = false) {
  // ACT: 仅向已适配引用映射的内置供应商传递，其他第三方适配器仍接收原有公共参数。
  const referenceOrder = mediaType === "video" && (supportsOrder || ["toonflow", "apiMart", "metaso", "compshare"].includes(request.providerId)) ? request.referenceOrder : undefined;
  if (referenceOrder) {
    const media = { image: request.images, video: request.videos, audio: request.audios };
    for (const [index, reference] of referenceOrder.entries()) {
      const available = reference.type === "text" || ("index" in reference
        ? Number.isSafeInteger(reference.index) && reference.index >= 0 && !!media[reference.type]?.[reference.index]
        : !!request[reference.type]);
      if (!available) invalid(`参考 ${index + 1} 指向的素材不存在，请重新选择引用`);
    }
    for (const match of request.prompt.matchAll(/\{\{ref (\d+)\}\}/g)) {
      if (!referenceOrder[Number(match[1]) - 1]) invalid(`引用标记 ${match[0]} 没有对应素材，请重新选择引用`);
    }
  }
  const references = async (items: MediaReference[] | undefined, type: string) => {
    if (!items?.length) return items ? [] : undefined;
    if (!directory) invalid("参考媒体需要工作目录");
    // ACT: 单次请求顺序处理引用，避免数十个参考媒体同时启动探测进程。
    const result: T[] = [];
    for (const item of items) result.push(await read(directory, item, type, signal));
    return result;
  };
  const images = await references(request.images, "image");
  if (mediaType === "audio") return {
    type: "audio" as const, model: request.modelId, text: request.prompt, images, audios: await references(request.audios, "audio"), other: request.other,
    voice: request.voice, speed: request.speed, volume: request.volume, pitch: request.pitch, language: request.language, format: request.format, sampleRate: request.sampleRate,
  };
  if (mediaType === "image") return { type: "image" as const, model: request.modelId, prompt: request.prompt, images, ratio: request.ratio, size: request.size, other: request.other };
  return {
    type: "video" as const, model: request.modelId, prompt: request.prompt, images, other: request.other,
    ...(referenceOrder ? { referenceOrder } : {}),
    videos: await references(request.videos, "video"), audios: await references(request.audios, "audio"),
    firstFrame: (await references(request.firstFrame ? [request.firstFrame] : undefined, "image"))?.[0],
    lastFrame: (await references(request.lastFrame ? [request.lastFrame] : undefined, "image"))?.[0],
    ratio: request.ratio, resolution: request.resolution, duration: request.duration, generateAudio: request.generateAudio, mode: request.mode,
  };
}

async function configuredProvider(request: MediaGenerationRequest, mediaType: "image" | "video" | "audio", signal?: AbortSignal, directory?: string,
  saveTaskData?: (data: ProviderTaskData) => Promise<void>, resume = false, modelRouteCipher?: string, taskId?: string) {
  if (modelGateway.enabled() || modelRouteCipher) {
    // 受控内测未启用多租户模型网关：不随能力白名单放开该分支（真实能力只在本地模型目录适配器链路上开放）。
    if (isControlledBetaExecution()) {
      throw Object.assign(new Error(modelExecutionBlockedCapabilityMessage), {
        code: modelExecutionBlockedCode,
        status: 403,
      });
    }
    const { upstream } = await modelGateway.resolve(mediaType, request.providerId, request.modelId, modelRouteCipher, request);
    const provider = await loadMediaProviderSource(upstream.source, upstream.config, signal, undefined, directory, saveTaskData, upstream.cloud);
    return { provider, request: { ...request, providerId: provider.id, modelId: upstream.upstreamModelId }, isolated: false as const, downloadPolicy: undefined as StrictResultPolicy | undefined };
  }
  const local = resolveLocalMediaProvider(request, mediaType, { taskId, signal, save: saveTaskData, resume });
  if (local) return { provider: { ...local.adapter, id: local.providerId, config: {} }, request, isolated: true as const, downloadPolicy: local.synthetic ? undefined : local.downloadPolicy };
  if (getLocalModelCatalogHost()) invalid("本机只允许执行已注册的静态媒体适配器");
  const isolated = isolatedMediaCatalog.getStore();
  if (isolated) {
    const adapter = mediaType === "audio" ? undefined : isolated.resolve(request, mediaType, { directory, signal, save: saveTaskData, resume });
    if (!adapter) invalid("模拟目录中的模型不可用或类型不匹配，未调用旧供应商。");
    return { provider: adapter, request, isolated: true as const, downloadPolicy: undefined as StrictResultPolicy | undefined };
  }
  const info = await getMediaProvider(request.providerId);
  if (!resume && !info.models.some(model => model.id === request.modelId && model.type === mediaType)) invalid("所选媒体模型不存在或类型不匹配，请重新选择");
  const configurations = record(conf.get("settings", {}).mediaProviderConfigs);
  const provider = await loadMediaProviderSource(info.source, record(configurations[info.id]), signal, undefined, directory, saveTaskData);
  return { provider, request, isolated: false as const, downloadPolicy: undefined as StrictResultPolicy | undefined };
}

async function preparePriceRequest(directory: string | undefined, mediaType: "image" | "video" | "audio", request: MediaGenerationRequest, signal?: AbortSignal) {
  const deadline = AbortSignal.timeout(5000);
  const combined = signal ? AbortSignal.any([signal, deadline]) : deadline;
  try {
    const prepared = await prepareRequest(directory, mediaType, request, readPriceReference, combined);
    if (prepared.type === "video") delete prepared.referenceOrder;
    return prepared;
  }
  catch (error) {
    signal?.throwIfAborted();
    if (deadline.aborted) throw new Error("读取参考媒体信息超时，请稍后重试");
    throw error;
  }
}

export async function getMediaPrice(directory: string | undefined, mediaType: "image" | "video" | "audio", request: MediaGenerationRequest, signal?: AbortSignal) {
  signal?.throwIfAborted();
  if (modelGateway.enabled()) {
    const quote = await modelGateway.quoteRequest(mediaType, request.providerId, request.modelId, request);
    return { ...quote, price: `${quote.amount} ${quote.currency}`, tips: translateMessage("平台售价，按实际用量结算") };
  }
  const { provider, isolated } = await configuredProvider(request, mediaType, signal, directory);
  if (isolated || !provider.getPrice) return null;
  const prepared = await preparePriceRequest(directory, mediaType, request, signal);
  signal?.throwIfAborted();
  return getProviderPrice(provider, prepared);
}

export async function generateMedia(
  cwd: string,
  mediaType: "image" | "video" | "audio",
  request: MediaGenerationRequest,
  signal?: AbortSignal,
  task?: MediaGenerationTask,
): Promise<GeneratedMedia[]> {
  // U4：媒体生成的统一授权边界。HTTP 路由、媒体任务、Creative Plan 步骤与 Agent 工具都经过这里，
  // 未授权时不解析供应商、不读取素材，也不发起任何生成请求。
  await requireServerProtectedOperation("media.generate");
  requireGenerationMode(task);
  const checkpoint = task?.checkpoint;
  let submitted = task?.resume === true || !!checkpoint?.providerData || checkpoint?.assetCount !== undefined || !!checkpoint?.files?.length;
  try {
    return await executeMedia(cwd, mediaType, request, signal, task, () => { submitted = true; });
  } catch (cause) {
    // ACT: 仅宿主确认尚未调用供应商的异常证明未提交；供应商错误码不能伪造此证据。
    if (!task?.modelRouteCipher || submitted) throw cause;
    const failure = cause instanceof Error ? cause : new Error(String(cause));
    notSubmittedFailures.add(failure);
    throw failure;
  }
}

async function executeMedia(
  cwd: string,
  mediaType: "image" | "video" | "audio",
  request: MediaGenerationRequest,
  signal: AbortSignal | undefined,
  task: MediaGenerationTask | undefined,
  markSubmitted: () => void,
): Promise<GeneratedMedia[]> {
  signal?.throwIfAborted();
  if (!request.prompt.trim()) invalid("请输入生成提示词");
  const modelRouteCipher = task?.modelRouteCipher;
  const directory = await realpath(cwd);
  const outputDirectory = request.outputDirectory ?? "assets/generated";
  await resolveWorkspacePath(directory, outputDirectory, true);
  const checkpoint = task?.checkpoint;
  const saved = new Map<number, GeneratedMedia>();
  for (const file of checkpoint?.files ?? []) {
    const expected = join(outputDirectory, `${mediaType}${task!.taskId.replaceAll("-", "")}${file.index}.${mediaExtensions[file.mimeType]}`).replace(/\\/g, "/");
    if (file.path !== expected || file.mediaType !== mediaType) invalid("任务结果文件记录与原生成请求不匹配");
    const { path } = await resolveWorkspacePath(directory, file.path);
    try {
      const info = await stat(path);
      if (!info.isFile() || info.size > maxMediaSize) invalid("任务结果文件已被修改，不能覆盖");
      const bytes = await readFile(path, { signal });
      if (createHash("sha256").update(bytes).digest("hex") !== file.hash) invalid("任务结果文件已被修改，不能覆盖");
      saved.set(file.index, { path: file.path, mimeType: file.mimeType, mediaType });
    } catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
  }
  if (checkpoint?.assetCount && saved.size === checkpoint.assetCount && [...saved.keys()].every(index => index >= 0 && index < checkpoint.assetCount!)) {
    return Array.from({ length: checkpoint.assetCount }, (_, index) => saved.get(index)!);
  }
  let finish = () => {};
  let downloadPolicy: StrictResultPolicy | undefined = localMediaDownloadPolicy(request.providerId);
  const resumeAssets = async () => {
    const { provider, isolated, downloadPolicy: resumedPolicy } = await configuredProvider(request, mediaType, signal, directory, data => task!.save({ providerData: data }), true, modelRouteCipher, task?.taskId);
    downloadPolicy = resumedPolicy;
    const resume = isolated ? provider.resumeTask : provider.resumeTask?.bind(provider);
    if (!checkpoint?.providerData || !resume) invalid("该任务没有可恢复的供应商凭据，不能重新提交生成");
    requireGenerationMode(task);
    finish();
    if (!modelRouteCipher && !isolated) finish = beginGeneration(provider);
    // 恢复只使用已保存的凭据，不重新读取参考文件、预处理或提交生成。
    return resume(checkpoint.providerData);
  };
  const written: string[] = [];
  const result: GeneratedMedia[] = [];
  try {
    signal?.throwIfAborted();
    let assets: MediaAsset[] | undefined;
    if (task?.resume) {
      assets = checkpoint?.assets ?? await resumeAssets();
    } else {
      const { provider, request: upstreamRequest, isolated, downloadPolicy: submittedPolicy } = await configuredProvider(request, mediaType, signal, directory,
        task ? data => task.save({ providerData: data }) : undefined, false, modelRouteCipher, task?.taskId);
      downloadPolicy = submittedPolicy;
      const generate = mediaType === "image" ? provider.generateImage : mediaType === "video" ? provider.generateVideo : provider.generateAudio;
      if (typeof generate !== "function") invalid(t`此供应商不支持${translateMessage({ image: "图片", video: "视频", audio: "音频" }[mediaType])}生成`);
      const rules = !isolated && Array.isArray(provider.rules) ? provider.rules : [];
      if (!isolated && provider.id !== "toonflow" && rules.some(rule => rule.field === "apiKey")
        && (typeof provider.config.apiKey !== "string" || !provider.config.apiKey.trim())) invalid("请先在媒体模型设置中配置供应商 API Key");
      const { type, ...parameters } = await prepareRequest(directory, mediaType, upstreamRequest, readReference, signal, isolated);
      signal?.throwIfAborted();
      requireGenerationMode(task);
      if (!modelRouteCipher && !isolated) finish = beginGeneration(provider);
      markSubmitted();
      if (isolated) {
        assets = type === "image" ? await provider.generateImage!(parameters as ImageRequest) : await provider.generateVideo!(parameters as VideoRequest);
      } else {
        assets = type === "audio" ? await provider.generateAudio!(parameters as AudioRequest)
          : type === "image" ? await provider.generateImage!(parameters as ImageRequest) : await provider.generateVideo!(parameters as VideoRequest);
      }
    }
    if (!Array.isArray(assets) || !assets.length) invalid("供应商未返回生成结果");
    if (checkpoint?.assetCount !== undefined && checkpoint.assetCount !== assets.length) invalid("恢复任务的结果数量发生变化");
    // ACT: 只持久化下载地址；二进制直接落盘，避免把大媒体复制进任务 JSON。未落盘部分由 resumeTask 重新取回。
    await task?.save({ assetCount: assets.length, assets: resumableAssets(assets, mediaType) });
    let refreshed = false;
    for (let index = 0; index < assets.length; index++) {
      signal?.throwIfAborted();
      const existing = saved.get(index);
      if (existing) { result.push(existing); continue; }
      let content: Awaited<ReturnType<typeof assetBytes>>;
      try { content = await assetBytes(assets[index]!, mediaType, signal, downloadPolicy); }
      catch (cause) {
        if (refreshed || !checkpoint?.providerData || (cause as { code?: string } | null)?.code !== "MEDIA_ASSET_URL_EXPIRED") throw cause;
        // 下载地址过期时只重新查询原任务一次，不重提生成，也不无限重试同一失效地址。
        assets = await resumeAssets();
        refreshed = true;
        if (!Array.isArray(assets) || assets.length !== checkpoint.assetCount) invalid("恢复任务的结果数量发生变化");
        await task!.save({ assets: resumableAssets(assets, mediaType) });
        content = await assetBytes(assets[index]!, mediaType, signal, downloadPolicy);
      }
      const { bytes, mimeType } = content;
      signal?.throwIfAborted();
      const output = await resolveWorkspacePath(directory, outputDirectory, true);
      const release = lockWorkspaceFiles([output.path]);
      try {
        await mkdir(output.path, { recursive: true });
        const file = join(outputDirectory, `${mediaType}${task ? `${task.taskId.replaceAll("-", "")}${index}` : crypto.randomUUID()}.${mediaExtensions[mimeType]}`);
        const { path } = await resolveWorkspacePath(directory, file);
        const outputFile = { path: relative(directory, path).replace(/\\/g, "/"), mimeType, mediaType };
        if (task) {
          const fileRecord = { ...outputFile, index, hash: createHash("sha256").update(bytes).digest("hex") };
          await task.save({ files: [...(checkpoint?.files ?? []).filter(item => item.index !== index), fileRecord] });
        }
        signal?.throwIfAborted();
        await writeWorkspaceFile(path, bytes, true);
        written.push(path);
        result.push(outputFile);
      } finally { release(); }
    }
    signal?.throwIfAborted();
    return result;
  } catch (err) {
    // ACT: 只回滚本次创建的文件，保留目录中已有的节点资源。
    if (!task && !modelRouteCipher) await Promise.all(written.map(path => unlink(path).catch((error: NodeJS.ErrnoException) => { if (error.code !== "ENOENT") throw error; })));
    throw err;
  } finally { finish(); }
}
