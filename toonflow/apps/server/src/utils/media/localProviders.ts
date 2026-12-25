import { randomUUID } from "node:crypto";
import type { ProviderTaskData } from "@toonflow/providers";
import { getLocalModelCatalogHost } from "../../../../../packages/modelCatalog/host";
import { endpointFetch } from "@/utils/network/transport";
import { projectLocalMediaV2 } from "../../../../../packages/modelCatalog/media";
import { createExecutionSnapshot, type Connection, type ExecutionSnapshotV2, type Model } from "../../../../../packages/modelCatalog/catalogV2";
import { assertModelExecutionAllowed } from "../../../../../packages/modelCatalog/controlledExecution";
import { createSyntheticMediaAdapter } from "@/utils/media/syntheticMedia";
import {
  klingCatalogModelByProfile,
  klingTaskPath,
  type KlingCatalogModel,
} from "../../../../../packages/modelCatalog/klingCatalog";
import type { IsolatedMediaAdapter } from "@/utils/isolatedMediaCatalog";
import {
  createHappywanAdapter,
  happywanExecutionAdapter,
  testHappywanProvider,
} from "@/utils/media/happywanProvider";

const klingAdapter = "kling-video-omni";
const klingImageAdapter = "kling-image";
const klingVideoExecutionAdapter = "klingVideo";
const klingImageExecutionAdapter = "klingImage";
const syntheticMediaAdapters = new Set(["loopbackImage", "loopbackVideo"]);
const klingHosts = ["klingai.com", "kechuangai.com"];
const activeKlingTasks = new Set<string>();

export type LocalProviderInput = Pick<Connection, "id" | "name" | "protocolId" | "endpoint" | "config">;
type KlingPhase = "submitting" | "submitted" | "processing" | "succeeded" | "failed" | "unknown";
type KlingUsage = { input_duration?: string; output_duration?: string };
type KlingBilling = { charge_type?: string; cash_type?: string; amount?: string; currency?: string; package_type?: string; list_price?: string };
type KlingCheckpoint = {
  version: 1;
  adapter: "kling-video-omni" | "kling-image";
  mediaType?: "image" | "video";
  localTaskId: string;
  externalTaskId: string;
  providerTaskId?: string;
  phase: KlingPhase;
  submittedAt?: number;
  queriedAt?: number;
  requestId?: string;
  remoteStatus?: "submitted" | "processing" | "succeeded" | "failed";
  usage?: KlingUsage;
  billing?: KlingBilling[];
  error?: { code?: string; message: string };
};

type KlingTask = {
  id: string;
  status: "submitted" | "processing" | "succeeded" | "failed";
  message?: string;
  request_id?: string;
  create_time?: number;
  update_time?: number;
  outputs?: { type?: string; url?: string; duration?: string; watermark_url?: string }[];
  usage?: KlingUsage;
  billing?: KlingBilling[];
};

type KlingResponse = {
  code: number;
  message?: string;
  request_id?: string;
  data?: unknown;
};

type KlingNetworkFailure = "dns" | "tls" | "timeout" | "network";
type KlingError = Error & {
  code?: string;
  status?: number;
  providerCode?: number;
  requestId?: string;
  networkFailure?: KlingNetworkFailure;
};

function invalid(message: string, status = 400): never {
  throw Object.assign(new Error(message), { status });
}

function redactKlingSecret(value: string, apiKey: string) {
  const redacted = apiKey ? value.split(apiKey).join("[REDACTED]") : value;
  return redacted.replace(/\bBearer\s+[^\s,;]+/gi, "Bearer [REDACTED]");
}

function networkFailure(cause: unknown): KlingNetworkFailure {
  const codes = new Set<string>();
  let current: unknown = cause;
  for (let depth = 0; depth < 4 && current && typeof current === "object"; depth++) {
    const code = (current as { code?: unknown }).code;
    if (typeof code === "string") codes.add(code.toUpperCase());
    current = (current as { cause?: unknown }).cause;
  }
  if (["ENOTFOUND", "EAI_AGAIN"].some(code => codes.has(code))) return "dns";
  if ([...codes].some(code => code.startsWith("ERR_TLS") || code.startsWith("CERT_")
    || ["UNABLE_TO_VERIFY_LEAF_SIGNATURE", "DEPTH_ZERO_SELF_SIGNED_CERT", "SELF_SIGNED_CERT_IN_CHAIN"].includes(code))) return "tls";
  if (["ETIMEDOUT", "UND_ERR_CONNECT_TIMEOUT"].some(code => codes.has(code))) return "timeout";
  return "network";
}

function requestFailureMessage(failure: KlingNetworkFailure) {
  if (failure === "dns") return "Kling 域名解析失败（DNS）；生成请求是否已被受理无法确认，已停止自动重试";
  if (failure === "tls") return "Kling TLS 证书或握手校验失败；生成请求是否已被受理无法确认，已停止自动重试";
  if (failure === "timeout") return "Kling 请求超时；生成请求是否已被受理无法确认，已停止自动重试";
  return "Kling 网络连接失败；生成请求是否已被受理无法确认，已停止自动重试";
}

function connectionFailureMessage(error: KlingError, apiKey: string) {
  const upstream = redactKlingSecret(error.message || "", apiKey);
  if (error.status === 401) return `Kling 鉴权失败（HTTP 401），请检查 API Key。${upstream && !/HTTP 401/.test(upstream) ? ` ${upstream}` : ""}`;
  if (error.status === 403) return `Kling 拒绝访问（HTTP 403），请检查账号权限或请求策略。${upstream && !/HTTP 403/.test(upstream) ? ` ${upstream}` : ""}`;
  if (error.status === 429) return `Kling 并发或额度受限（HTTP 429），连接测试未创建生成任务。${upstream && !/HTTP 429/.test(upstream) ? ` ${upstream}` : ""}`;
  if (error.status && error.status >= 500) {
    return `Kling 服务暂时不可用（HTTP ${error.status}），连接测试未创建生成任务。${upstream && !new RegExp(`HTTP ${error.status}`).test(upstream) ? ` ${upstream}` : ""}`;
  }
  if (error.networkFailure === "dns") return "Kling 域名解析失败（DNS），连接测试未创建生成任务。";
  if (error.networkFailure === "tls") return "Kling TLS 证书或握手校验失败，连接测试未创建生成任务。";
  if (error.networkFailure === "timeout") return "Kling 连接测试超时，未创建生成任务。";
  if (error.networkFailure) return "Kling 网络连接失败，连接测试未创建生成任务。";
  return upstream || "Kling 连接测试失败，未创建生成任务。";
}

function localModels() {
  const snapshot = getLocalModelCatalogHost()?.read();
  if (!snapshot) return [];
  return projectLocalMediaV2(snapshot, snapshot.buildScope, new Set(["real", "synthetic"]))
    .filter(item => item.adapterId === happywanExecutionAdapter
      || item.adapterId === klingVideoExecutionAdapter
      || item.adapterId === klingImageExecutionAdapter
      || syntheticMediaAdapters.has(item.adapterId));
}

function localProvider(request: { providerId: string; modelId: string }, mediaType: "image" | "video" | "audio") {
  if (mediaType === "audio") return undefined;
  const host = getLocalModelCatalogHost();
  const snapshot = host?.read();
  if (!host || !snapshot) return undefined;
  const connection = snapshot.catalog.connections.find(item => item.id === request.providerId);
  const model = snapshot.catalog.models.find(item => item.connectionId === request.providerId && item.id === request.modelId);
  if (!connection || !model) return undefined;
  try {
    const execution = createExecutionSnapshot(snapshot.catalog, {
      connectionId: connection.id,
      modelId: model.id,
      capabilityId: mediaType,
      buildScope: snapshot.buildScope,
    });
    if (execution.adapterId !== happywanExecutionAdapter
      && execution.adapterId !== klingVideoExecutionAdapter
      && execution.adapterId !== klingImageExecutionAdapter
      && !syntheticMediaAdapters.has(execution.adapterId)) {
      return undefined;
    }
    return { host, snapshot, connection, model, execution };
  } catch {
    return undefined;
  }
}

function connectionTimeout(connection: Pick<Connection, "config">) {
  const value = connection.config.timeout;
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 1 && value <= 600 ? value : 60;
}

function providerMessage(value: unknown, fallback = "Kling 请求失败", apiKey = ""): string {
  if (typeof value === "string" && value.trim()) return redactKlingSecret(value.trim(), apiKey).slice(0, 4000);
  if (value && typeof value === "object") {
    const data = value as Record<string, unknown>;
    for (const key of ["message", "msg", "error", "detail"]) {
      const message: string = providerMessage(data[key], "", apiKey);
      if (message) return message;
    }
  }
  return fallback;
}

async function responseBody(response: Response) {
  const type = response.headers.get("content-type") ?? "";
  if (!/json|text/i.test(type)) {
    await response.body?.cancel();
    return "";
  }
  const text = await response.text();
  return text.slice(0, 2 * 1024 * 1024);
}

async function requestKling(url: string, apiKey: string, timeoutSeconds: number, signal: AbortSignal | undefined, init: RequestInit = {}) {
  const timeout = AbortSignal.timeout(Math.max(1, timeoutSeconds) * 1000);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
  let response: Response;
  try {
    response = await endpointFetch(url, {
      ...init,
      redirect: "error",
      headers: {
        "Accept": "application/json",
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        ...init.headers,
      },
      signal: combined,
    });
  } catch (cause) {
    if (signal?.aborted) throw signal.reason;
    const failure = timeout.aborted ? "timeout" : networkFailure(cause);
    throw Object.assign(new Error(requestFailureMessage(failure)), {
      code: "MEDIA_TASK_UNKNOWN",
      networkFailure: failure,
    }) as KlingError;
  }
  let text: string;
  try { text = await responseBody(response); }
  catch (cause) {
    if (signal?.aborted) throw signal.reason;
    throw Object.assign(new Error("Kling 响应读取中断，无法确认任务状态"), {
      status: response.status,
      code: "MEDIA_TASK_UNKNOWN",
    }) as KlingError;
  }
  let body: KlingResponse | undefined;
  if (text) {
    try { body = JSON.parse(text) as KlingResponse; }
    catch {
      throw Object.assign(new Error(`Kling 返回了无法解析的响应（HTTP ${response.status}）`), {
        status: response.status,
        code: response.status >= 500 ? "MEDIA_TASK_UNKNOWN" : "MEDIA_TASK_FAILED",
      }) as KlingError;
    }
  }
  if (!response.ok || typeof body?.code !== "number" || body.code !== 0) {
    const providerCode = body?.code;
    const message = providerMessage(body, `Kling 请求失败（HTTP ${response.status}）`, apiKey);
    throw Object.assign(new Error(message), {
      status: response.status,
      providerCode,
      requestId: body?.request_id,
      code: response.status >= 500 ? "MEDIA_TASK_UNKNOWN" : "MEDIA_TASK_FAILED",
    }) as KlingError;
  }
  return { body, status: response.status };
}

function assertKlingResultUrl(value: string) {
  let url: URL;
  try { url = new URL(value); }
  catch { invalid("Kling 返回了无效的结果地址"); }
  if (url.protocol !== "https:" || url.username || url.password || url.port && url.port !== "443"
    || !klingHosts.some(host => url.hostname === host || url.hostname.endsWith(`.${host}`))) {
    invalid("Kling 返回的结果地址不在许可域名内");
  }
  return url.href;
}

function assertReferenceUrl(value: string) {
  let url: URL;
  try { url = new URL(value); }
  catch { invalid("参考视频地址无效"); }
  const hostname = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || url.username || url.password || url.port && url.port !== "443"
    || hostname === "localhost" || hostname.endsWith(".local") || hostname.endsWith(".internal")
    || /^(?:0|10|127)\./.test(hostname) || /^169\.254\./.test(hostname) || /^192\.168\./.test(hostname)
    || /^172\.(?:1[6-9]|2\d|3[01])\./.test(hostname) || hostname === "[::1]" || hostname.startsWith("[")) {
    invalid("参考视频必须是公开的 HTTPS 地址");
  }
  return url.href;
}

function promptWithinLimit(prompt: string, definition: KlingCatalogModel) {
  const constraints = definition.video;
  if (!constraints) return false;
  let english = 0;
  let nonEnglish = 0;
  for (const char of prompt) {
    if (/^[\x00-\x7f]$/.test(char)) english++;
    else nonEnglish++;
  }
  return english / constraints.promptMaxEnglish + nonEnglish / constraints.promptMaxNonEnglish <= 1;
}

async function kling45FrameUrl(value: unknown, label: string) {
  const url = mediaUrl(value, "image", 30);
  const media = value as { type?: unknown };
  if (media.type !== "base64") return url;
  const encoded = url.slice(url.indexOf(",") + 1);
  const bytes = Buffer.from(encoded, "base64");
  if (bytes.byteLength > 30 * 1024 * 1024) invalid(`Kling 4.5 Preview ${label}不能超过 30 MB`);
  const png = bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (!png && !jpeg) invalid(`Kling 4.5 Preview ${label}仅支持 JPEG、JPG 或 PNG`);
  let metadata: { width?: number; height?: number };
  try {
    metadata = await new Bun.Image(bytes).metadata();
  } catch {
    invalid(`Kling 4.5 Preview ${label}无法解析`);
  }
  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;
  if (width < 300 || height < 300) invalid(`Kling 4.5 Preview ${label}宽高均不能小于 300px`);
  if (width * 5 < height * 2 || height * 5 < width * 2) {
    invalid(`Kling 4.5 Preview ${label}宽高比必须在 2:5 至 5:2 之间`);
  }
  return url;
}

function mediaUrl(value: unknown, kind: "image" | "video", maxImageMB = 30) {
  if (!value || typeof value !== "object") invalid(`参考${kind === "image" ? "图片" : "视频"}格式无效`);
  const media = value as { type?: unknown; data?: unknown; url?: unknown; mimeType?: unknown };
  if (media.type === "url" && typeof media.url === "string") return kind === "image" ? media.url : assertReferenceUrl(media.url);
  if (media.type === "base64" && typeof media.data === "string" && typeof media.mimeType === "string") {
    if (kind === "video") invalid("Kling 官方文档仅支持 URL 参考视频；本地视频需先转为公开 HTTPS 地址");
    if (!/^image\/(?:jpeg|png)$/i.test(media.mimeType)) invalid("Kling 参考图片仅支持 JPG、JPEG 或 PNG");
    const data = media.data.replace(/^data:[^;]+;base64,/, "");
    if (!data || Buffer.byteLength(data, "utf8") > Math.ceil(maxImageMB * 1024 * 1024 / 3) * 4) {
      invalid(`Kling 单张参考图片不能超过 ${maxImageMB} MB`);
    }
    return `data:${media.mimeType};base64,${data}`;
  }
  invalid(`参考${kind === "image" ? "图片" : "视频"}格式无效`);
}

function klingDefinition(execution: ExecutionSnapshotV2) {
  const profileId = execution.profile?.id;
  if (!profileId || (execution.capabilityId !== "image" && execution.capabilityId !== "video")) {
    invalid("Kling 模型 Profile 无效");
  }
  const definition = klingCatalogModelByProfile(profileId, execution.capabilityId);
  if (!definition || definition.status !== "ready") invalid("该 Kling 模型尚未适配");
  return definition;
}

function klingEndpoint(connection: Connection, path: string) {
  return new URL(path, connection.endpoint).href;
}

function promptWithinImageLimits(prompt: string, definition: KlingCatalogModel, references: number) {
  let english = 0;
  let nonEnglish = 0;
  for (const char of prompt) {
    if (/^[\x00-\x7f]$/.test(char)) english++;
    else nonEnglish++;
  }
  if (definition.profileId === "klingImage4") {
    return references <= 7
      ? english / 50000 + nonEnglish / 21000 <= 1
      : english / 10000 + nonEnglish / 4200 <= 1;
  }
  return prompt.length <= 2500;
}

function buildImageContents(request: ImageRequest, definition: KlingCatalogModel) {
  const constraints = definition.image;
  if (!constraints) invalid("Kling Image 模型约束缺失");
  const images = Array.isArray(request.images) ? request.images : [];
  if (images.length > constraints.maxReferences) invalid(`该 Kling Image 模型最多支持 ${constraints.maxReferences} 张参考图片`);
  if (!promptWithinImageLimits(request.prompt, definition, images.length)) invalid("Kling Image 提示词长度超过官方限制");
  const contents: Record<string, unknown>[] = [{ type: "prompt", text: request.prompt }];
  images.forEach((image, index) => {
    contents.push({
      type: "refer_image",
      url: mediaUrl(image, "image", constraints.maxReferenceMB),
      id: `image_${index + 1}`,
    });
  });
  return contents;
}

function imageNumber(value: unknown, fallback: number, label: string) {
  if (value == null) return fallback;
  if (typeof value !== "number" || !Number.isInteger(value)) invalid(`${label}必须是整数`);
  return value;
}

function buildImageSettings(request: ImageRequest, definition: KlingCatalogModel) {
  const constraints = definition.image;
  if (!constraints) invalid("Kling Image 模型约束缺失");
  const other = request.other && typeof request.other === "object" ? request.other : {};
  const resultType = other.resultType === "series" && constraints.resultTypes.includes("series") ? "series" : "single";
  if (other.resultType != null && other.resultType !== resultType) invalid("该 Kling Image 模型不支持所选输出模式");
  const resolution = String(request.size ?? other.resolution ?? constraints.resolutions[0]).toLowerCase();
  if (!constraints.resolutions.includes(resolution)) invalid("Kling Image 分辨率不在当前模型支持范围内");
  const aspectRatio = String(request.ratio ?? other.aspectRatio ?? (constraints.aspectRatios.includes("auto") ? "auto" : constraints.aspectRatios[0]));
  if (!constraints.aspectRatios.includes(aspectRatio)) invalid("Kling Image 画面比例不在当前模型支持范围内");
  const references = Array.isArray(request.images) ? request.images.length : 0;
  if (definition.profileId === "klingImageO1" && aspectRatio === "auto" && references === 0) {
    invalid("Kling Image O1 的文生图不支持 auto 比例");
  }
  if (resultType === "series") {
    if (!references) invalid("Kling Image 系列模式要求至少一张参考图片");
    const rawAmount = other.seriesAmount;
    const seriesAmount = rawAmount === "auto" && constraints.seriesAuto
      ? "auto"
      : imageNumber(rawAmount, 4, "Kling Image 系列数量");
    if (seriesAmount !== "auto" && (!constraints.maxSeries || seriesAmount < 2 || seriesAmount > constraints.maxSeries)) {
      invalid("Kling Image 系列数量不在当前模型支持范围内");
    }
    return { result_type: "series", series_amount: seriesAmount, resolution, aspect_ratio: aspectRatio };
  }
  const count = imageNumber(request.n ?? other.n, 1, "Kling Image 生成数量");
  if (count < 1 || count > constraints.maxSingle) invalid("Kling Image 生成数量不在当前模型支持范围内");
  return { result_type: "single", n: count, resolution, aspect_ratio: aspectRatio };
}

function buildContents(request: VideoRequest) {
  const contents: Record<string, unknown>[] = [{ type: "prompt", text: request.prompt }];
  const used = new Set<string>();
  const add = (part: Record<string, unknown>) => {
    if (used.has(String(part.id))) invalid("Kling 素材 ID 不能重复");
    used.add(String(part.id));
    contents.push(part);
  };
  if (request.firstFrame) add({ type: "first_frame", url: mediaUrl(request.firstFrame, "image"), id: "first_frame" });
  const images = Array.isArray(request.images) ? request.images : [];
  if (images.length > 10) invalid("Kling 最多支持 10 张参考图片");
  if ((request.firstFrame ? 1 : 0) + images.length + (request.lastFrame ? 1 : 0) > 10) {
    invalid("Kling 首帧、尾帧和参考图片合计不能超过 10 张");
  }
  for (const [index, image] of images.entries()) add({ type: "refer_image", url: mediaUrl(image, "image"), id: `image_${index + 1}` });
  const other = request.other && typeof request.other === "object" ? request.other : {};
  const featureVideos = Array.isArray(other.featureVideoUrls) ? other.featureVideoUrls.filter((item: unknown): item is string => typeof item === "string").map(assertReferenceUrl) : [];
  const baseVideo = typeof other.baseVideoUrl === "string" && other.baseVideoUrl.trim() ? assertReferenceUrl(other.baseVideoUrl) : "";
  if (featureVideos.length > 5) invalid("Kling 最多支持 5 段参考视频");
  if (baseVideo && featureVideos.length >= 5) invalid("Kling 参考视频与待编辑视频总数不能超过 5");
  for (const [index, url] of featureVideos.entries()) add({ type: "feature_video", url, id: `video_${index + 1}` });
  if (baseVideo) add({ type: "base_video", url: baseVideo, id: `video_${featureVideos.length + 1}` });
  if (request.lastFrame) add({ type: "last_frame", url: mediaUrl(request.lastFrame, "image"), id: "last_frame" });
  if (contents.length - 1 > 15) invalid("Kling 图片、视频等参考素材总数不能超过 15");
  return contents;
}

function buildSettings(request: VideoRequest, definition: KlingCatalogModel) {
  const constraints = definition.video;
  if (!constraints) invalid("Kling Video 模型约束缺失");
  const other = request.other && typeof request.other === "object" ? request.other : {};
  const resolution = String(request.resolution ?? other.resolution ?? constraints.defaultResolution);
  if (!constraints.resolutions.includes(resolution)) invalid("Kling 分辨率不在当前模型支持范围内");
  const duration = request.duration ?? (typeof other.duration === "number" ? other.duration : constraints.defaultDuration);
  if (!constraints.durations.includes(duration)) invalid("Kling 生成时长不在当前模型支持范围内");
  const aspectRatio = String(request.ratio ?? other.aspectRatio ?? constraints.defaultAspectRatio);
  if (!constraints.aspectRatios.includes(aspectRatio)) invalid("Kling 画面比例不在当前模型支持范围内");
  const requestedAudio = typeof other.audioMode === "string"
    ? other.audioMode
    : request.generateAudio === false && constraints.audioModes.includes("off") ? "off" : constraints.defaultAudio;
  if (!constraints.audioModes.includes(requestedAudio as "native" | "off" | "original")) invalid("Kling 声音模式不可用");
  const audio = requestedAudio as "native" | "off" | "original";
  const requestedDynamicRange = typeof other.dynamicRange === "string" ? other.dynamicRange : "sdr";
  const supportsHdr = constraints.dynamicRanges.includes("hdr");
  if (requestedDynamicRange !== "sdr" && requestedDynamicRange !== "hdr") invalid("Kling 动态范围无效");
  if (supportsHdr && requestedDynamicRange === "hdr" && resolution === "720p") invalid("Kling HDR 仅支持 1080p 或 4k");
  if (!supportsHdr && requestedDynamicRange === "hdr") invalid("当前 Kling 模型不支持 HDR");
  const featureVideoUrls = Array.isArray(other.featureVideoUrls)
    ? other.featureVideoUrls.filter((item: unknown): item is string => typeof item === "string" && !!item.trim())
    : [];
  const baseVideoUrl = typeof other.baseVideoUrl === "string" ? other.baseVideoUrl.trim() : "";
  if (audio === "original" && !featureVideoUrls.length && !baseVideoUrl) {
    invalid("Kling 保留参考视频原声时，必须提供待编辑视频或至少一段参考视频");
  }
  return {
    resolution,
    duration,
    aspect_ratio: aspectRatio,
    audio,
    ...(supportsHdr ? { dynamic_range: requestedDynamicRange } : {}),
    ...(constraints.supportsMultiShot && typeof other.multiShot === "boolean" ? { multi_shot: other.multiShot } : {}),
  };
}

function buildVideo45Settings(request: VideoRequest, definition: KlingCatalogModel, includeAspectRatio: boolean) {
  const constraints = definition.video;
  if (!constraints) invalid("Kling 4.5 Preview 视频约束缺失");
  const other = request.other && typeof request.other === "object" ? request.other : {};
  const resolution = String(request.resolution ?? other.resolution ?? constraints.defaultResolution);
  if (!constraints.resolutions.includes(resolution)) {
    invalid("Kling 4.5 Preview 分辨率仅支持 480p 或 1080p");
  }
  const duration = request.duration ?? (typeof other.duration === "number" ? other.duration : constraints.defaultDuration);
  if (!Number.isInteger(duration) || !constraints.durations.includes(duration)) {
    invalid("Kling 4.5 Preview 时长必须是 3 到 45 秒之间的整数");
  }
  const aspectRatio = String(request.ratio ?? other.aspectRatio ?? constraints.defaultAspectRatio);
  if (!constraints.aspectRatios.includes(aspectRatio)) {
    invalid("Kling 4.5 Preview 画面比例不在当前模型支持范围内");
  }
  const promptMode = other.promptMode ?? other.prompt_mode ?? "director";
  if (promptMode !== "director") {
    invalid("Kling 4.5 Preview 当前仅支持 director 提示词模式");
  }
  return {
    duration,
    resolution,
    prompt_mode: "director",
    ...(includeAspectRatio ? { aspect_ratio: aspectRatio } : {}),
  };
}

async function buildVideo45Request(request: VideoRequest, definition: KlingCatalogModel, taskId: string) {
  if (request.lastFrame && !request.firstFrame) invalid("Kling 4.5 Preview 图生视频必须提供首帧");
  if (request.images?.length) invalid("Kling 4.5 Preview 不支持参考图片，图生视频仅接受首帧和可选尾帧");
  if (request.videos?.length || request.audios?.length) invalid("Kling 4.5 Preview 不支持参考视频或音频");
  const other = request.other && typeof request.other === "object" ? request.other : {};
  if (other.audioMode !== undefined || other.dynamicRange !== undefined || other.multiShot !== undefined
    || other.featureVideoUrls !== undefined || other.baseVideoUrl !== undefined) {
    invalid("Kling 4.5 Preview 不支持声音、动态范围、多镜头或参考视频参数");
  }
  if (Array.isArray(request.mode)) invalid("Kling 4.5 Preview 不支持混合参考模式");
  if (request.mode === "text" && request.firstFrame) invalid("Kling 4.5 Preview 文本模式不能携带首帧");
  if (!request.firstFrame && request.mode && request.mode !== "text") invalid("Kling 4.5 Preview 图生视频必须提供首帧");

  const mode = request.firstFrame ? "image" : "text";
  const path = klingTaskPath(definition, mode);
  if (!path) invalid("当前 Kling 4.5 Preview 模型没有匹配的任务入口");
  const settings = buildVideo45Settings(request, definition, mode === "text");
  const options = {
    external_task_id: taskId,
    watermark_info: { enabled: other.watermark === true },
  };
  if (mode === "text") {
    return { path, mode, body: { prompt: request.prompt, settings, options } };
  }
  const contents: Record<string, unknown>[] = [{ type: "prompt", text: request.prompt }];
  contents.push({ type: "first_frame", url: await kling45FrameUrl(request.firstFrame, "首帧"), id: "first_frame" });
  if (request.lastFrame) {
    contents.push({ type: "last_frame", url: await kling45FrameUrl(request.lastFrame, "尾帧"), id: "last_frame" });
  }
  return { path, mode, body: { contents, settings, options } };
}

async function buildVideoRequest(request: VideoRequest, definition: KlingCatalogModel, remoteModelId: string, taskId: string) {
  if (definition.profileId === "klingVideo45Preview") {
    return buildVideo45Request(request, definition, taskId);
  }
  const other = request.other && typeof request.other === "object" ? request.other : {};
  const featureVideos = Array.isArray(other.featureVideoUrls)
    ? other.featureVideoUrls.filter((item: unknown): item is string => typeof item === "string" && !!item.trim())
    : [];
  const baseVideo = typeof other.baseVideoUrl === "string" ? other.baseVideoUrl.trim() : "";
  const hasCompanionMedia = !!request.firstFrame || !!request.lastFrame
    || (Array.isArray(request.images) && request.images.length > 0)
    || featureVideos.length > 0 || !!baseVideo;
  let mode: "text" | "image" | "omni" = remoteModelId === "kling-video-omni-4.0"
    ? "omni"
    : !hasCompanionMedia
      ? "text"
      : !featureVideos.length && !baseVideo && !(Array.isArray(request.images) && request.images.length)
        ? "image"
        : "omni";
  let path = klingTaskPath(definition, mode);
  if (!path) {
    mode = "omni";
    path = klingTaskPath(definition, "omni");
  }
  if (!path) invalid("当前 Kling Video 模型没有匹配的任务入口");
  const settings: Record<string, unknown> = { ...buildSettings(request, definition) };
  if (mode === "image") delete settings.aspect_ratio;
  const options = {
    external_task_id: taskId,
    watermark_info: { enabled: other.watermark === true },
  };
  return {
    path,
    body: mode === "text"
      ? { prompt: request.prompt, settings, options }
      : { contents: buildContents(request), settings, options },
    mode,
  };
}

function parseProviderTask(value: unknown): KlingTask | undefined {
  if (!value || typeof value !== "object") return undefined;
  const item = value as Record<string, unknown>;
  if (typeof item.id !== "string" || !["submitted", "processing", "succeeded", "failed"].includes(String(item.status))) return undefined;
  return {
    id: item.id,
    status: item.status as KlingTask["status"],
    message: typeof item.message === "string" ? item.message : undefined,
    request_id: typeof item.request_id === "string" ? item.request_id : undefined,
    create_time: typeof item.create_time === "number" ? item.create_time : undefined,
    update_time: typeof item.update_time === "number" ? item.update_time : undefined,
    outputs: Array.isArray(item.outputs) ? item.outputs.filter((output): output is { type?: string; url?: string; duration?: string } => !!output && typeof output === "object") : undefined,
    usage: item.usage && typeof item.usage === "object" ? item.usage as KlingUsage : undefined,
    billing: Array.isArray(item.billing) ? item.billing.filter((entry): entry is KlingBilling => !!entry && typeof entry === "object") : undefined,
  };
}

function parseCheckpoint(value: ProviderTaskData): KlingCheckpoint {
  if (value.version !== 1 || (value.adapter !== klingAdapter && value.adapter !== klingImageAdapter) || typeof value.localTaskId !== "string"
    || typeof value.externalTaskId !== "string" || !["submitting", "submitted", "processing", "succeeded", "failed", "unknown"].includes(String(value.phase))) {
    invalid("Kling 任务恢复数据无效");
  }
  if (value.mediaType != null && value.mediaType !== "image" && value.mediaType !== "video") {
    invalid("Kling 任务恢复数据无效");
  }
  return value as KlingCheckpoint;
}

async function queryTask(apiKey: string, checkpoint: KlingCheckpoint, timeout: number, tasksUrl: string, signal?: AbortSignal) {
  const url = new URL(tasksUrl);
  if (checkpoint.providerTaskId) url.searchParams.set("task_ids", checkpoint.providerTaskId);
  else url.searchParams.set("external_task_ids", checkpoint.externalTaskId);
  const { body, status } = await requestKling(url.href, apiKey, timeout, signal);
  const data = body.data;
  const task = Array.isArray(data) ? data.map(parseProviderTask).find(Boolean) : parseProviderTask(data);
  return { task, requestId: body.request_id, status, found: !!task };
}

async function saveCheckpoint(save: ((data: ProviderTaskData) => Promise<void>) | undefined, checkpoint: KlingCheckpoint) {
  if (!save) return;
  // ACT: 每次保存都传递独立副本。持久层按对象身份复用已准备的快照；原地修改同一对象会让首次
  // （submitting）快照一直生效，导致 providerTaskId、remoteStatus、billing 与最终 phase 不落盘（WP05-REAL-01）。
  await save(JSON.parse(JSON.stringify(checkpoint)) as ProviderTaskData);
}

function outputAssets(task: KlingTask, mediaType: "image" | "video"): MediaAsset[] {
  const outputs = task.outputs?.filter(item => item.type === mediaType && typeof item.url === "string") ?? [];
  if (!outputs.length) {
    throw Object.assign(new Error(`Kling 任务已成功，但未返回${mediaType === "image" ? "图片" : "视频"}下载地址`), {
      code: "MEDIA_TASK_FAILED",
    });
  }
  return outputs.map((output, index) => ({
    type: "url" as const,
    mediaType,
    url: assertKlingResultUrl(output.url!),
    mimeType: mediaType === "image" ? "image/png" : "video/mp4",
    name: `${task.id}-${index + 1}.${mediaType === "image" ? "png" : "mp4"}`,
  }));
}

async function pollTask(
  apiKey: string,
  timeout: number,
  checkpoint: KlingCheckpoint,
  mediaType: "image" | "video",
  tasksUrl: string,
  save: ((data: ProviderTaskData) => Promise<void>) | undefined,
  signal?: AbortSignal,
): Promise<MediaAsset[]> {
  const startedAt = Date.now();
  while (Date.now() - startedAt < 45 * 60 * 1000) {
    signal?.throwIfAborted();
    let response: Awaited<ReturnType<typeof queryTask>>;
    try {
      response = await queryTask(apiKey, checkpoint, timeout, tasksUrl, signal);
    } catch (cause) {
      checkpoint.phase = "unknown";
      checkpoint.queriedAt = Date.now();
      checkpoint.error = { code: (cause as KlingError).code, message: cause instanceof Error ? cause.message : "Kling 状态查询失败" };
      await saveCheckpoint(save, checkpoint);
      throw Object.assign(new Error(checkpoint.error.message), { code: "MEDIA_TASK_UNKNOWN", providerTaskId: checkpoint.providerTaskId }) as KlingError;
    }
    checkpoint.queriedAt = Date.now();
    checkpoint.requestId = response.requestId ?? checkpoint.requestId;
    if (!response.task) {
      checkpoint.phase = "unknown";
      checkpoint.error = { code: "TASK_NOT_FOUND", message: "Kling 暂未返回该任务；已保留外部任务 ID，未自动重新提交" };
      await saveCheckpoint(save, checkpoint);
      throw Object.assign(new Error(checkpoint.error.message), { code: "MEDIA_TASK_UNKNOWN", providerTaskId: checkpoint.providerTaskId }) as KlingError;
    }
    const task = response.task;
    checkpoint.providerTaskId = task.id;
    checkpoint.remoteStatus = task.status;
    checkpoint.usage = task.usage;
    checkpoint.billing = task.billing;
    if (task.status === "submitted" || task.status === "processing") {
      checkpoint.phase = task.status;
      checkpoint.error = undefined;
      await saveCheckpoint(save, checkpoint);
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, 3000);
        signal?.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(signal.reason);
        }, { once: true });
      });
      continue;
    }
    if (task.status === "failed") {
      checkpoint.phase = "failed";
      checkpoint.error = { code: "KLING_TASK_FAILED", message: task.message || "Kling 生成失败" };
      await saveCheckpoint(save, checkpoint);
      throw Object.assign(new Error(checkpoint.error.message), {
        code: "MEDIA_TASK_FAILED",
        providerTaskId: checkpoint.providerTaskId,
      }) as KlingError;
    }
    let assets: MediaAsset[];
    try { assets = outputAssets(task, mediaType); }
    catch (cause) {
      checkpoint.phase = "failed";
      checkpoint.error = { code: (cause as KlingError).code, message: cause instanceof Error ? cause.message : "Kling 结果无效" };
      await saveCheckpoint(save, checkpoint);
      throw Object.assign(cause instanceof Error ? cause : new Error("Kling 结果无效"), {
        code: "MEDIA_TASK_FAILED",
        providerTaskId: checkpoint.providerTaskId,
      }) as KlingError;
    }
    checkpoint.phase = "succeeded";
    checkpoint.error = undefined;
    await saveCheckpoint(save, checkpoint);
    return assets;
  }
  checkpoint.phase = "unknown";
  checkpoint.error = { code: "TASK_POLL_EXPIRED", message: "Kling 查询已达到 45 分钟上限；任务 ID 已保留，未自动重新提交" };
  await saveCheckpoint(save, checkpoint);
  throw Object.assign(new Error(checkpoint.error.message), { code: "MEDIA_TASK_UNKNOWN", providerTaskId: checkpoint.providerTaskId }) as KlingError;
}

function createAdapter(connection: Connection, apiKey: string, model: Model, execution: ExecutionSnapshotV2, context: {
  taskId?: string; signal?: AbortSignal; save?: (data: ProviderTaskData) => Promise<void>;
}): IsolatedMediaAdapter {
  const taskId = context.taskId ?? randomUUID();
  const taskKey = `${connection.id}:${taskId}`;
  const timeout = connectionTimeout(connection);
  const definition = klingDefinition(execution);
  const tasksUrl = klingEndpoint(connection, "/tasks");
  function hasActiveConnectionTask() {
    for (const key of activeKlingTasks) {
      if (key !== taskKey && key.startsWith(`${connection.id}:`)) return true;
    }
    return false;
  }
  async function submitTask(
    mediaType: "image" | "video",
    path: string,
    body: Record<string, unknown>,
  ): Promise<MediaAsset[]> {
    if (hasActiveConnectionTask()) {
      throw Object.assign(new Error("同一时间仅允许一个 Kling 测试任务，请等待当前任务结束"), {
        status: 429,
        code: "MEDIA_TASK_FAILED",
      }) as KlingError;
    }
    activeKlingTasks.add(taskKey);
    try {
      const checkpoint: KlingCheckpoint = {
        version: 1,
        adapter: mediaType === "image" ? klingImageAdapter : klingAdapter,
        mediaType,
        localTaskId: taskId,
        externalTaskId: taskId,
        phase: "submitting", submittedAt: Date.now(),
      };
      await saveCheckpoint(context.save, checkpoint);
      let created: Awaited<ReturnType<typeof requestKling>>;
      try {
        created = await requestKling(klingEndpoint(connection, path), apiKey, timeout, context.signal, {
          method: "POST",
          body: JSON.stringify(body),
        });
      } catch (cause) {
        if (context.signal?.aborted) throw context.signal.reason;
        if ((cause as KlingError).code === "MEDIA_TASK_UNKNOWN") {
          checkpoint.phase = "unknown";
          checkpoint.error = { code: (cause as KlingError).code, message: cause instanceof Error ? cause.message : "无法确认 Kling 是否已受理" };
          await saveCheckpoint(context.save, checkpoint);
        } else {
          checkpoint.phase = "failed";
          checkpoint.error = { code: (cause as KlingError).code, message: cause instanceof Error ? cause.message : "Kling 拒绝了提交" };
          await saveCheckpoint(context.save, checkpoint);
        }
        throw cause;
      }
      const task = parseProviderTask(created.body.data);
      checkpoint.requestId = created.body.request_id;
      if (task) {
        checkpoint.providerTaskId = task.id;
        checkpoint.remoteStatus = task.status;
        checkpoint.phase = task.status === "failed" ? "failed" : task.status;
      } else {
        checkpoint.phase = "unknown";
        checkpoint.error = { code: "TASK_RESPONSE_INVALID", message: "Kling 已响应，但任务 ID 无法解析；未自动重新提交" };
        await saveCheckpoint(context.save, checkpoint);
        throw Object.assign(new Error(checkpoint.error.message), { code: "MEDIA_TASK_UNKNOWN" });
      }
      await saveCheckpoint(context.save, checkpoint);
      if (task?.status === "failed") throw Object.assign(new Error(task.message || "Kling 生成失败"), { code: "MEDIA_TASK_FAILED" });
      return await pollTask(apiKey, timeout, checkpoint, mediaType, tasksUrl, context.save, context.signal);
    } finally {
      activeKlingTasks.delete(taskKey);
    }
  }

  async function generateImage(request: ImageRequest): Promise<MediaAsset[]> {
    try {
      const path = definition.taskEntries[0]?.path;
      if (!path) invalid("当前 Kling Image 模型没有任务入口");
      const other = request.other && typeof request.other === "object" ? request.other : {};
      return await submitTask("image", path, {
        contents: buildImageContents(request, definition),
        settings: buildImageSettings(request, definition),
        options: {
          external_task_id: taskId,
          watermark_info: { enabled: other.watermark === true },
        },
      });
    } catch (cause) {
      if (cause && typeof cause === "object" && "code" in cause) throw cause;
      throw Object.assign(cause instanceof Error ? cause : new Error("Kling Image 请求参数无效"), {
        code: "MEDIA_TASK_FAILED",
      });
    }
  }

  async function generateVideo(request: VideoRequest): Promise<MediaAsset[]> {
    try {
      if (!promptWithinLimit(request.prompt, definition)) invalid("Kling 提示词长度超过官方限制");
      const built = await buildVideoRequest(request, definition, model.remoteModelId, taskId);
      return await submitTask("video", built.path, built.body);
    } catch (cause) {
      if (cause && typeof cause === "object" && "code" in cause) throw cause;
      throw Object.assign(cause instanceof Error ? cause : new Error("Kling 请求参数无效"), { code: "MEDIA_TASK_FAILED" });
    }
  }

  async function resumeTask(value: ProviderTaskData): Promise<MediaAsset[]> {
    const checkpoint = parseCheckpoint(value);
    const mediaType = checkpoint.mediaType ?? (checkpoint.adapter === klingImageAdapter ? "image" : "video");
    if (hasActiveConnectionTask()) {
      throw Object.assign(new Error("同一时间仅允许一个 Kling 测试任务，请等待当前任务结束"), {
        status: 429,
        code: "MEDIA_TASK_FAILED",
      }) as KlingError;
    }
    activeKlingTasks.add(taskKey);
    try {
      checkpoint.phase = "unknown";
      delete checkpoint.error;
      await saveCheckpoint(context.save, checkpoint);
      return await pollTask(apiKey, timeout, checkpoint, mediaType, tasksUrl, context.save, context.signal);
    } finally {
      activeKlingTasks.delete(taskKey);
    }
  }

  return {
    ...(execution.capabilityId === "image" ? { generateImage } : { generateVideo }),
    resumeTask,
  };
}

export function resolveLocalMediaProvider(request: { providerId: string; modelId: string }, mediaType: "image" | "video" | "audio", context: {
  taskId?: string; signal?: AbortSignal; save?: (data: ProviderTaskData) => Promise<void>; resume: boolean;
}) {
  if (mediaType === "audio") return undefined;
  const selected = localProvider(request, mediaType);
  if (!selected) return undefined;
  assertModelExecutionAllowed({
    executionKind: selected.execution.executionKind,
    capabilityId: selected.execution.capabilityId,
    connectionId: selected.connection.id,
    protocolId: selected.connection.protocolId,
    endpoint: selected.connection.endpoint,
  });
  if (selected.execution.executionKind === "synthetic") {
    return {
      adapter: createSyntheticMediaAdapter(mediaType),
      modelId: selected.model.id,
      providerId: selected.connection.id,
      synthetic: true as const,
      downloadPolicy: undefined as "kling" | "happywan" | undefined,
    };
  }
  if (selected.execution.adapterId === happywanExecutionAdapter) {
    if (!selected.connection.endpoint || selected.connection.protocolId !== "happywan-video") invalid("HappyWan 供应商配置无效");
    const apiKey = selected.host.readSecret(selected.connection.id);
    if (!apiKey?.trim()) invalid("请先在模型设置中保存 HappyWan API Key");
    return {
      adapter: createHappywanAdapter(selected.connection, apiKey, selected.model, selected.execution, context, connectionTimeout(selected.connection)),
      modelId: selected.model.id,
      providerId: selected.connection.id,
      synthetic: false as const,
      downloadPolicy: "happywan" as const,
    };
  }
  if (!selected.connection.endpoint || selected.connection.protocolId !== "kling-video") invalid("Kling 供应商配置无效");
  const apiKey = selected.host.readSecret(selected.connection.id);
  if (!apiKey?.trim()) invalid("请先在模型设置中保存 Kling API Key");
  return {
    adapter: createAdapter(selected.connection, apiKey, selected.model, selected.execution, context),
    modelId: selected.model.id,
    providerId: selected.connection.id,
    synthetic: false as const,
    downloadPolicy: "kling" as const,
  };
}

export function assertLocalMediaExecutionAllowed(request: { providerId: string; modelId: string }, mediaType: "image" | "video" | "audio") {
  if (mediaType === "audio") return;
  const selected = localProvider(request, mediaType);
  if (!selected) return;
  assertModelExecutionAllowed({
    executionKind: selected.execution.executionKind,
    capabilityId: selected.execution.capabilityId,
    connectionId: selected.connection.id,
    protocolId: selected.connection.protocolId,
    endpoint: selected.connection.endpoint,
  });
}

export function listLocalMediaModels() {
  // 同时返回 executionKind，让 Agent 与调用方能够区分真实媒体适配器与仅用于工程测试的本机合成适配器。
  return localModels().map(item => ({ ...item.mediaModel, executionKind: item.executionKind }));
}

export function isLocalMediaProvider(providerId: string) {
  const snapshot = getLocalModelCatalogHost()?.read();
  return !!snapshot && projectLocalMediaV2(snapshot, snapshot.buildScope, new Set(["real"]))
    .some(item => item.connection.id === providerId
      && (item.adapterId === happywanExecutionAdapter
        || item.adapterId === klingVideoExecutionAdapter
        || item.adapterId === klingImageExecutionAdapter));
}

// 结果下载策略：真实媒体适配器各自限定允许的结果域名（Kling / HappyWan），合成适配器不走严格下载。
export function localMediaDownloadPolicy(providerId: string): "kling" | "happywan" | undefined {
  const snapshot = getLocalModelCatalogHost()?.read();
  if (!snapshot) return undefined;
  const items = projectLocalMediaV2(snapshot, snapshot.buildScope, new Set(["real"]))
    .filter(item => item.connection.id === providerId);
  if (items.some(item => item.adapterId === happywanExecutionAdapter)) return "happywan";
  if (items.some(item => item.adapterId === klingVideoExecutionAdapter || item.adapterId === klingImageExecutionAdapter)) return "kling";
  return undefined;
}

export function resolveLocalMediaExecutionSnapshot(
  request: { providerId: string; modelId: string },
  mediaType: "image" | "video",
): ExecutionSnapshotV2 | undefined {
  const snapshot = getLocalModelCatalogHost()?.read();
  if (!snapshot) return undefined;
  try {
    const execution = createExecutionSnapshot(snapshot.catalog, {
      connectionId: request.providerId,
      modelId: request.modelId,
      capabilityId: mediaType,
      buildScope: snapshot.buildScope,
    });
    return execution.adapterId === happywanExecutionAdapter
      || execution.adapterId === klingVideoExecutionAdapter
      || execution.adapterId === klingImageExecutionAdapter
      || syntheticMediaAdapters.has(execution.adapterId)
      ? execution
      : undefined;
  } catch {
    return undefined;
  }
}

export async function testLocalMediaProvider(adapter: string, provider: LocalProviderInput, apiKey: string, signal: AbortSignal) {
  assertModelExecutionAllowed({
    executionKind: "real",
    capabilityId: "video",
    connectionId: provider.id,
    protocolId: provider.protocolId,
    endpoint: provider.endpoint,
  });
  if (adapter === happywanExecutionAdapter) return testHappywanProvider(provider, apiKey, signal);
  if (adapter !== klingAdapter || provider.protocolId !== "kling-video") invalid("此供应商没有可用的真实连接测试");
  const base = new URL(provider.endpoint);
  if (base.origin !== "https://api-beijing.klingai.com" || base.pathname !== "/") invalid("Kling Endpoint 必须使用官方固定域名");
  if (!apiKey.trim()) invalid("请先设置 Kling API Key");
  const tasksEndpoint = new URL("/tasks", provider.endpoint).href;
  const startedAt = performance.now();
  try {
    const url = new URL(tasksEndpoint);
    url.searchParams.set("external_task_ids", "evideo-connection-probe");
    const result = await requestKling(url.href, apiKey.trim(), connectionTimeout(provider), signal, { method: "GET" });
    return {
      success: true,
      provider: redactKlingSecret(provider.name, apiKey),
      endpoint: tasksEndpoint,
      durationMs: Math.round(performance.now() - startedAt),
      httpStatus: result.status,
      providerCode: result.body.code,
      requestId: result.body.request_id,
      message: result.body.message ? redactKlingSecret(result.body.message, apiKey) : "Kling 鉴权和连接正常；未创建生成任务。",
    };
  } catch (cause) {
    const error = cause as KlingError;
    return {
      success: false,
      provider: redactKlingSecret(provider.name, apiKey),
      endpoint: tasksEndpoint,
      durationMs: Math.round(performance.now() - startedAt),
      httpStatus: error.status,
      providerCode: error.providerCode,
      requestId: error.requestId,
      message: connectionFailureMessage(error, apiKey),
    };
  }
}
