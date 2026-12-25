import { randomUUID } from "node:crypto";
import type { ProviderTaskData } from "@toonflow/providers";
import { endpointFetch } from "@/utils/network/transport";
import { canonicalEffectiveEndpoint } from "../../../../../packages/modelCatalog/protocolRegistryA1";
import type { Connection, ExecutionSnapshotV2, Model } from "../../../../../packages/modelCatalog/catalogV2";
import { happywanCatalogModelByProfile, type HappywanCatalogModel } from "../../../../../packages/modelCatalog/happywanCatalog";
import type { IsolatedMediaAdapter } from "@/utils/isolatedMediaCatalog";

// HappyWan / HappyWan Prime 视频适配器。
// 上游是 OpenAI Videos 协议的 LiteLLM 网关：
//   POST {base}/v1/videos            创建任务 → { id, status: "queued", ... }
//   GET  {base}/v1/videos/{id}       查询状态 → { status: queued|in_progress|completed|failed|cancelled, url, video_url, error, usage }
//   GET  {base}/v1/videos/{id}/content 取视频地址 → { url, video_url }（未完成返回 409）
// 不支持 remix；素材必须是公网可访问的 HTTPS 地址（不接受 base64 或文件上传）。

export const happywanAdapter = "happywan-video";
const happywanExecutionAdapter = "happywanVideo";
let pollIntervalMs = 5000;
const pollLimitMs = 45 * 60 * 1000;
// 仅验证环境使用：缩短轮询间隔，避免确定性回环用例等待真实轮询节奏。
export function setHappywanPollIntervalMsForTests(value: number) {
  pollIntervalMs = Math.max(1, Math.min(60_000, Math.floor(value)));
}
const activeHappywanTasks = new Set<string>();

type HappywanPhase = "submitting" | "submitted" | "processing" | "succeeded" | "failed" | "unknown";
type HappywanRemoteStatus = "queued" | "in_progress" | "completed" | "failed" | "cancelled";

export type HappywanCheckpoint = {
  version: 1;
  adapter: typeof happywanAdapter;
  mediaType?: "video";
  localTaskId: string;
  /** 上游视频任务 ID（`dsv1.…`）。创建响应丢失时为空：此时只能等待人工核对，绝不自动重新提交。 */
  providerTaskId?: string;
  phase: HappywanPhase;
  submittedAt?: number;
  queriedAt?: number;
  remoteStatus?: HappywanRemoteStatus;
  progress?: number;
  usage?: Record<string, unknown>;
  error?: { code?: string; message: string };
};

export type HappywanTask = {
  id: string;
  status: HappywanRemoteStatus;
  progress?: number;
  url?: string;
  video_url?: string;
  error?: unknown;
  usage?: unknown;
};

type HappywanError = Error & {
  code?: string;
  status?: number;
  httpStatus?: number;
  networkFailure?: "dns" | "tls" | "timeout" | "network";
};

function invalid(message: string, status = 400): never {
  throw Object.assign(new Error(message), { status });
}

export function redactHappywanSecret(value: string, apiKey: string) {
  const redacted = apiKey ? value.split(apiKey).join("[REDACTED]") : value;
  return redacted.replace(/\bBearer\s+[^\s,;]+/gi, "Bearer [REDACTED]");
}

// 结果地址是带签名的阿里云 OSS 临时地址（约 24 小时有效），只允许 OSS 官方域名。
export function isHappywanResultUrl(url: URL) {
  const hostname = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || url.username || url.password || url.hash || (url.port && url.port !== "443")) return false;
  return /^[a-z0-9][a-z0-9-]*(\.[a-z0-9-]+)*\.oss-accelerate\.aliyuncs\.com$/.test(hostname)
    || /^[a-z0-9][a-z0-9-]*(\.[a-z0-9-]+)*\.oss-cn-[a-z0-9-]+\.aliyuncs\.com$/.test(hostname);
}

function networkFailure(cause: unknown): HappywanError["networkFailure"] {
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

function requestFailureMessage(failure: NonNullable<HappywanError["networkFailure"]>) {
  if (failure === "dns") return "HappyWan 域名解析失败（DNS）；生成请求是否已被受理无法确认，已停止自动重试";
  if (failure === "tls") return "HappyWan TLS 证书或握手校验失败；生成请求是否已被受理无法确认，已停止自动重试";
  if (failure === "timeout") return "HappyWan 请求超时；生成请求是否已被受理无法确认，已停止自动重试";
  return "HappyWan 网络连接失败；生成请求是否已被受理无法确认，已停止自动重试";
}

function providerMessage(value: unknown, fallback = "HappyWan 请求失败", apiKey = ""): string {
  if (typeof value === "string" && value.trim()) return redactHappywanSecret(value.trim(), apiKey).slice(0, 4000);
  if (value && typeof value === "object") {
    const data = value as Record<string, unknown>;
    for (const key of ["error", "message", "msg", "detail"]) {
      const message = providerMessage(data[key], "", apiKey);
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
  return (await response.text()).slice(0, 2 * 1024 * 1024);
}

export function happywanBaseEndpoint(connection: Pick<Connection, "endpoint">) {
  const effective = canonicalEffectiveEndpoint("happywan-video", connection.endpoint);
  return effective.replace(/\/videos$/, "");
}

async function requestHappywan(url: string, apiKey: string, timeoutSeconds: number, signal: AbortSignal | undefined, init: RequestInit = {}) {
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
    const failure = timeout.aborted ? "timeout" : networkFailure(cause) ?? "network";
    throw Object.assign(new Error(requestFailureMessage(failure)), {
      code: "MEDIA_TASK_UNKNOWN",
      networkFailure: failure,
    }) as HappywanError;
  }
  let text: string;
  try { text = await responseBody(response); }
  catch (cause) {
    if (signal?.aborted) throw signal.reason;
    throw Object.assign(new Error("HappyWan 响应读取中断，无法确认任务状态"), {
      status: response.status,
      httpStatus: response.status,
      code: "MEDIA_TASK_UNKNOWN",
    }) as HappywanError;
  }
  let body: Record<string, unknown> | undefined;
  if (text) {
    try { body = JSON.parse(text) as Record<string, unknown>; }
    catch {
      throw Object.assign(new Error(`HappyWan 返回了无法解析的响应（HTTP ${response.status}）`), {
        status: response.status,
        httpStatus: response.status,
        code: response.status >= 500 ? "MEDIA_TASK_UNKNOWN" : "MEDIA_TASK_FAILED",
      }) as HappywanError;
    }
  }
  if (!response.ok) {
    const message = providerMessage(body, `HappyWan 请求失败（HTTP ${response.status}）`, apiKey);
    throw Object.assign(new Error(message), {
      status: response.status,
      httpStatus: response.status,
      code: response.status >= 500 ? "MEDIA_TASK_UNKNOWN" : "MEDIA_TASK_FAILED",
    }) as HappywanError;
  }
  return { body: body ?? {}, status: response.status };
}

function parseTask(value: unknown): HappywanTask | undefined {
  if (!value || typeof value !== "object") return undefined;
  const item = value as Record<string, unknown>;
  if (typeof item.id !== "string" || !item.id) return undefined;
  const status = String(item.status ?? "");
  if (!["queued", "in_progress", "completed", "failed", "cancelled"].includes(status)) return undefined;
  return {
    id: item.id,
    status: status as HappywanRemoteStatus,
    progress: typeof item.progress === "number" ? item.progress : undefined,
    url: typeof item.url === "string" && item.url ? item.url : undefined,
    video_url: typeof item.video_url === "string" && item.video_url ? item.video_url : undefined,
    error: item.error,
    usage: item.usage,
  };
}

function parseCheckpoint(value: ProviderTaskData): HappywanCheckpoint {
  if (value.version !== 1 || value.adapter !== happywanAdapter || typeof value.localTaskId !== "string"
    || !["submitting", "submitted", "processing", "succeeded", "failed", "unknown"].includes(String(value.phase))) {
    invalid("HappyWan 任务恢复数据无效");
  }
  if (value.mediaType != null && value.mediaType !== "video") invalid("HappyWan 任务恢复数据无效");
  return value as HappywanCheckpoint;
}

async function saveCheckpoint(save: ((data: ProviderTaskData) => Promise<void>) | undefined, checkpoint: HappywanCheckpoint) {
  if (!save) return;
  // ACT: 每次保存传递独立副本，避免持久层按对象身份缓存旧快照（WP05-REAL-01 的同类缺陷）。
  await save(JSON.parse(JSON.stringify(checkpoint)) as ProviderTaskData);
}

function assertResultUrl(value: string) {
  let url: URL;
  try { url = new URL(value); }
  catch { invalid("HappyWan 返回了无效的结果地址"); }
  if (!isHappywanResultUrl(url)) invalid("HappyWan 返回的结果地址不在许可域名内");
  return url.href;
}

function outputAsset(task: HappywanTask): MediaAsset[] {
  const url = task.url ?? task.video_url;
  if (!url) {
    throw Object.assign(new Error("HappyWan 任务已成功，但未返回视频下载地址"), { code: "MEDIA_TASK_FAILED" });
  }
  return [{
    type: "url" as const,
    mediaType: "video",
    url: assertResultUrl(url),
    mimeType: "video/mp4",
    name: `${task.id}-1.mp4`,
  }];
}

export async function fetchHappywanContent(
  apiKey: string,
  timeoutSeconds: number,
  base: string,
  videoId: string,
  signal?: AbortSignal,
) {
  const url = `${base}/videos/${encodeURIComponent(videoId)}/content`;
  const { body } = await requestHappywan(url, apiKey, timeoutSeconds, signal, { method: "GET" });
  const value = typeof body.url === "string" && body.url ? body.url
    : typeof body.video_url === "string" && body.video_url ? body.video_url : "";
  if (!value) invalid("HappyWan 内容接口未返回视频地址");
  return assertResultUrl(value);
}

async function pollTask(
  apiKey: string,
  timeout: number,
  base: string,
  checkpoint: HappywanCheckpoint,
  save: ((data: ProviderTaskData) => Promise<void>) | undefined,
  signal?: AbortSignal,
): Promise<MediaAsset[]> {
  const startedAt = Date.now();
  const id = checkpoint.providerTaskId;
  if (!id) {
    checkpoint.phase = "unknown";
    checkpoint.error = { code: "TASK_ID_MISSING", message: "未获得 HappyWan 任务 ID，无法查询原任务；未自动重新提交" };
    await saveCheckpoint(save, checkpoint);
    throw Object.assign(new Error(checkpoint.error.message), { code: "MEDIA_TASK_UNKNOWN" }) as HappywanError;
  }
  while (Date.now() - startedAt < pollLimitMs) {
    signal?.throwIfAborted();
    let task: HappywanTask | undefined;
    try {
      const { body } = await requestHappywan(`${base}/videos/${encodeURIComponent(id)}`, apiKey, timeout, signal, { method: "GET" });
      task = parseTask(body);
    } catch (cause) {
      if (signal?.aborted) throw signal.reason;
      checkpoint.phase = "unknown";
      checkpoint.queriedAt = Date.now();
      checkpoint.error = { code: (cause as HappywanError).code, message: cause instanceof Error ? cause.message : "HappyWan 状态查询失败" };
      await saveCheckpoint(save, checkpoint);
      throw Object.assign(new Error(checkpoint.error.message), { code: "MEDIA_TASK_UNKNOWN", providerTaskId: id }) as HappywanError;
    }
    checkpoint.queriedAt = Date.now();
    if (!task) {
      checkpoint.phase = "unknown";
      checkpoint.error = { code: "TASK_RESPONSE_INVALID", message: "HappyWan 返回了无法解析的任务状态；已保留任务 ID，未自动重新提交" };
      await saveCheckpoint(save, checkpoint);
      throw Object.assign(new Error(checkpoint.error.message), { code: "MEDIA_TASK_UNKNOWN", providerTaskId: id }) as HappywanError;
    }
    checkpoint.remoteStatus = task.status;
    checkpoint.progress = task.progress;
    if (task.usage && typeof task.usage === "object") checkpoint.usage = task.usage as Record<string, unknown>;
    if (task.status === "queued" || task.status === "in_progress") {
      checkpoint.phase = task.status === "queued" ? "submitted" : "processing";
      checkpoint.error = undefined;
      await saveCheckpoint(save, checkpoint);
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, pollIntervalMs);
        signal?.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(signal.reason);
        }, { once: true });
      });
      continue;
    }
    if (task.status === "failed" || task.status === "cancelled") {
      checkpoint.phase = "failed";
      const message = task.status === "cancelled" ? "HappyWan 任务已取消"
        : providerMessage(task.error, "HappyWan 生成失败", apiKey);
      checkpoint.error = { code: task.status === "cancelled" ? "HAPPYWAN_TASK_CANCELLED" : "HAPPYWAN_TASK_FAILED", message };
      await saveCheckpoint(save, checkpoint);
      throw Object.assign(new Error(message), { code: "MEDIA_TASK_FAILED", providerTaskId: id }) as HappywanError;
    }
    // completed：查询响应已带 url/video_url；缺失时再走 /content 取地址（未完成时该接口返回 409）。
    let assets: MediaAsset[];
    try {
      assets = task.url || task.video_url ? outputAsset(task) : outputAsset({ ...task, url: await fetchHappywanContent(apiKey, timeout, base, id, signal) });
    } catch (cause) {
      if (signal?.aborted) throw signal.reason;
      checkpoint.phase = "failed";
      checkpoint.error = { code: (cause as HappywanError).code ?? "HAPPYWAN_RESULT_INVALID", message: cause instanceof Error ? cause.message : "HappyWan 结果无效" };
      await saveCheckpoint(save, checkpoint);
      throw Object.assign(cause instanceof Error ? cause : new Error("HappyWan 结果无效"), {
        code: "MEDIA_TASK_FAILED",
        providerTaskId: id,
      }) as HappywanError;
    }
    checkpoint.phase = "succeeded";
    checkpoint.error = undefined;
    await saveCheckpoint(save, checkpoint);
    return assets;
  }
  checkpoint.phase = "unknown";
  checkpoint.error = { code: "TASK_POLL_EXPIRED", message: "HappyWan 查询已达到 45 分钟上限；任务 ID 已保留，未自动重新提交" };
  await saveCheckpoint(save, checkpoint);
  throw Object.assign(new Error(checkpoint.error.message), { code: "MEDIA_TASK_UNKNOWN", providerTaskId: id }) as HappywanError;
}


function mediaUrlInput(value: unknown, kind: string): string {
  if (!value || typeof value !== "object") invalid(`HappyWan ${kind}格式无效`);
  const media = value as { type?: unknown; url?: unknown };
  if (media.type !== "url" || typeof media.url !== "string" || !media.url.trim()) {
    invalid(`HappyWan 仅接受公网可访问的 HTTPS 素材地址，${kind}不能使用本地上传文件`);
  }
  let url: URL;
  try { url = new URL(media.url); }
  catch { invalid(`HappyWan ${kind}地址无效`); }
  const hostname = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || url.username || url.password || url.port && url.port !== "443"
    || hostname === "localhost" || hostname.endsWith(".local") || hostname.endsWith(".internal")
    || /^(?:0|10|127)\./.test(hostname) || /^169\.254\./.test(hostname) || /^192\.168\./.test(hostname)
    || /^172\.(?:1[6-9]|2\d|3[01])\./.test(hostname) || hostname === "[::1]" || hostname.startsWith("[")) {
    invalid(`HappyWan ${kind}必须是公网可访问的 HTTPS 地址`);
  }
  return url.href;
}

export type HappywanRequestBody = Record<string, unknown>;

export function buildHappywanRequest(request: VideoRequest, definition: HappywanCatalogModel): HappywanRequestBody {
  const constraints = definition.video;
  const other = request.other && typeof request.other === "object" ? request.other : {};
  const prompt = typeof request.prompt === "string" ? request.prompt.trim() : "";
  if (!prompt) invalid("请输入生成提示词");
  if (prompt.length > constraints.maxPromptChars) invalid("HappyWan 提示词长度超过产品上限");
  if (Array.isArray(request.mode)) invalid("HappyWan 不支持混合参考模式声明");

  const media: Record<string, unknown>[] = [];
  const urlList = (value: unknown, label: string, limit: number) => {
    if (value == null) return [] as string[];
    if (!Array.isArray(value) || value.some(item => typeof item !== "string" || !item.trim())) invalid(`HappyWan ${label}格式无效`);
    if (value.length > limit) invalid(`HappyWan ${label}最多 ${limit} 个`);
    return value.map(item => mediaUrlInput({ type: "url", url: item }, label));
  };
  if (request.firstFrame) media.push({ type: "first_frame", url: mediaUrlInput(request.firstFrame, "首帧图") });
  if (request.lastFrame) media.push({ type: "last_frame", url: mediaUrlInput(request.lastFrame, "尾帧图") });
  if (request.images?.length) {
    if (request.images.length > constraints.maxReferenceImages) invalid(`HappyWan 参考图最多 ${constraints.maxReferenceImages} 张`);
    for (const image of request.images) media.push({ type: "reference_image", url: mediaUrlInput(image, "参考图") });
  }
  const referenceVideos = [
    ...(request.videos ?? []).map(video => mediaUrlInput(video, "参考视频")),
    ...urlList(other.referenceVideoUrls, "参考视频", constraints.maxReferenceVideos),
  ];
  if (referenceVideos.length > constraints.maxReferenceVideos) invalid(`HappyWan 参考视频最多 ${constraints.maxReferenceVideos} 段`);
  for (const url of referenceVideos) media.push({ type: "reference_video", url });
  const referenceAudios = [
    ...(request.audios ?? []).map(audio => mediaUrlInput(audio, "参考音频")),
    ...urlList(other.referenceAudioUrls, "参考音频", constraints.maxReferenceAudios),
  ];
  if (referenceAudios.length > constraints.maxReferenceAudios) invalid(`HappyWan 参考音频最多 ${constraints.maxReferenceAudios} 段`);
  for (const url of referenceAudios) media.push({ type: "reference_audio", url });
  const files = urlList(other.fileUrls, "文档", constraints.maxFiles);
  for (const url of files) media.push({ type: "file", url });
  const links = urlList(other.links, "网页链接", constraints.maxLinks);
  for (const url of links) media.push({ type: "link", url });

  const frameTypes = media.filter(item => item.type === "first_frame" || item.type === "last_frame").length;
  const referenceTypes = media.length - frameTypes;
  if (frameTypes && referenceTypes) {
    invalid("HappyWan 首帧/尾帧不能与参考图、参考视频、参考音频、文档或链接混用");
  }

  const hasReferenceVideo = referenceVideos.length > 0;
  const resolution = String(request.resolution ?? other.resolution ?? constraints.defaultResolution).toUpperCase();
  if (!constraints.resolutions.includes(resolution)) invalid("HappyWan 分辨率仅支持 480P、720P 或 1080P");
  const ratio = String(request.ratio ?? other.aspectRatio ?? constraints.defaultAspectRatio);
  const allowedRatios = hasReferenceVideo ? constraints.editAspectRatios : constraints.aspectRatios;
  if (!allowedRatios.includes(ratio)) {
    invalid(ratio === "adaptive" ? "HappyWan 自适应比例仅用于编辑或延长（需要参考视频）" : "HappyWan 画面比例不在当前模型支持范围内");
  }
  const seconds = request.duration ?? (typeof other.seconds === "number" ? other.seconds : constraints.defaultSeconds);
  if (!Number.isInteger(seconds)) invalid("HappyWan seconds 必须是整数");
  if (seconds === constraints.followInputSeconds) {
    if (!hasReferenceVideo) invalid("HappyWan seconds 为 -1（跟随输入视频）仅用于编辑或延长场景");
  } else if (seconds < constraints.minSeconds || seconds > constraints.maxSeconds) {
    invalid(`HappyWan 生成时长必须是 ${constraints.minSeconds} 到 ${constraints.maxSeconds} 秒之间的整数，或编辑/延长时使用 -1`);
  }

  const body: HappywanRequestBody = {
    model: definition.remoteModelId,
    prompt,
    seconds,
    resolution,
    ratio,
  };
  if (media.length) body.media = media;
  if (typeof other.size === "string" && other.size.trim()) {
    if (!/^\d{2,5}x\d{2,5}$/.test(other.size.trim())) invalid("HappyWan size 必须形如 1280x720");
    // size 与 resolution + ratio 二选一：显式传 size 时不再发送 resolution / ratio。
    body.size = other.size.trim();
    delete body.resolution;
    delete body.ratio;
  }
  if (typeof other.referenceTaskType === "string" && other.referenceTaskType.trim()) {
    body.reference_task_type = other.referenceTaskType.trim();
  }
  if (typeof other.negativePrompt === "string" && other.negativePrompt.trim()) body.negative_prompt = other.negativePrompt.trim();
  if (other.seed != null) {
    if (typeof other.seed !== "number" || !Number.isInteger(other.seed) || other.seed < 0) invalid("HappyWan seed 必须是非负整数");
    body.seed = other.seed;
  }
  if (typeof other.promptExtend === "boolean") body.prompt_extend = other.promptExtend;
  if (typeof request.watermark === "boolean") body.watermark = request.watermark;
  else if (typeof other.watermark === "boolean") body.watermark = other.watermark;
  if (typeof other.audio === "boolean") body.audio = other.audio;
  else if (typeof request.generateAudio === "boolean") body.audio = request.generateAudio;
  return body;
}

export function createHappywanAdapter(
  connection: Connection,
  apiKey: string,
  model: Model,
  execution: ExecutionSnapshotV2,
  context: { taskId?: string; signal?: AbortSignal; save?: (data: ProviderTaskData) => Promise<void> },
  timeoutSeconds: number,
): IsolatedMediaAdapter {
  const taskId = context.taskId ?? randomUUID();
  const taskKey = `${connection.id}:${taskId}`;
  const resolvedDefinition = happywanCatalogModelByProfile(execution.profile?.id ?? "");
  if (!resolvedDefinition || execution.capabilityId !== "video") invalid("HappyWan 模型 Profile 无效");
  const definition: HappywanCatalogModel = resolvedDefinition;
  const base = happywanBaseEndpoint(connection);
  const timeout = timeoutSeconds;

  function hasActiveConnectionTask() {
    for (const key of activeHappywanTasks) {
      if (key !== taskKey && key.startsWith(`${connection.id}:`)) return true;
    }
    return false;
  }

  async function generateVideo(request: VideoRequest): Promise<MediaAsset[]> {
    if (hasActiveConnectionTask()) {
      throw Object.assign(new Error("同一时间仅允许一个 HappyWan 任务，请等待当前任务结束"), { status: 429, code: "MEDIA_TASK_FAILED" }) as HappywanError;
    }
    const body = buildHappywanRequest(request, definition);
    activeHappywanTasks.add(taskKey);
    try {
      const checkpoint: HappywanCheckpoint = {
        version: 1,
        adapter: happywanAdapter,
        mediaType: "video",
        localTaskId: taskId,
        phase: "submitting",
        submittedAt: Date.now(),
      };
      await saveCheckpoint(context.save, checkpoint);
      let created: Awaited<ReturnType<typeof requestHappywan>>;
      try {
        created = await requestHappywan(`${base}/videos`, apiKey, timeout, context.signal, {
          method: "POST",
          body: JSON.stringify(body),
        });
      } catch (cause) {
        if (context.signal?.aborted) throw context.signal.reason;
        if ((cause as HappywanError).code === "MEDIA_TASK_UNKNOWN") {
          checkpoint.phase = "unknown";
          checkpoint.error = { code: "MEDIA_TASK_UNKNOWN", message: cause instanceof Error ? cause.message : "无法确认 HappyWan 是否已受理" };
        } else {
          checkpoint.phase = "failed";
          checkpoint.error = { code: (cause as HappywanError).code, message: cause instanceof Error ? cause.message : "HappyWan 拒绝了提交" };
        }
        await saveCheckpoint(context.save, checkpoint);
        throw cause;
      }
      const task = parseTask(created.body);
      if (!task) {
        checkpoint.phase = "unknown";
        checkpoint.error = { code: "TASK_RESPONSE_INVALID", message: "HappyWan 已响应，但任务 ID 无法解析；未自动重新提交" };
        await saveCheckpoint(context.save, checkpoint);
        throw Object.assign(new Error(checkpoint.error.message), { code: "MEDIA_TASK_UNKNOWN" }) as HappywanError;
      }
      checkpoint.providerTaskId = task.id;
      checkpoint.remoteStatus = task.status;
      checkpoint.phase = task.status === "queued" ? "submitted" : task.status === "in_progress" ? "processing"
        : task.status === "completed" ? "succeeded" : "failed";
      if (task.status === "completed") {
        const assets = outputAsset(task);
        await saveCheckpoint(context.save, checkpoint);
        return assets;
      }
      if (task.status === "failed" || task.status === "cancelled") {
        checkpoint.error = { code: "HAPPYWAN_TASK_FAILED", message: providerMessage(task.error, "HappyWan 生成失败", apiKey) };
        await saveCheckpoint(context.save, checkpoint);
        throw Object.assign(new Error(checkpoint.error.message), { code: "MEDIA_TASK_FAILED", providerTaskId: task.id }) as HappywanError;
      }
      await saveCheckpoint(context.save, checkpoint);
      return await pollTask(apiKey, timeout, base, checkpoint, context.save, context.signal);
    } catch (cause) {
      if (cause && typeof cause === "object" && "code" in cause) throw cause;
      throw Object.assign(cause instanceof Error ? cause : new Error("HappyWan 请求参数无效"), { code: "MEDIA_TASK_FAILED" }) as HappywanError;
    } finally {
      activeHappywanTasks.delete(taskKey);
    }
  }

  async function resumeTask(value: ProviderTaskData): Promise<MediaAsset[]> {
    const checkpoint = parseCheckpoint(value);
    if (!checkpoint.providerTaskId) {
      // 创建响应丢失或尚未收到任务 ID：没有可查询的上游任务标识，绝不自动重新提交计费请求。
      throw Object.assign(new Error("HappyWan 任务未保存上游任务 ID，无法查询原任务；未自动重新提交"), {
        code: "MEDIA_TASK_UNKNOWN",
      }) as HappywanError;
    }
    if (hasActiveConnectionTask()) {
      throw Object.assign(new Error("同一时间仅允许一个 HappyWan 任务，请等待当前任务结束"), { status: 429, code: "MEDIA_TASK_FAILED" }) as HappywanError;
    }
    activeHappywanTasks.add(taskKey);
    try {
      checkpoint.phase = "unknown";
      delete checkpoint.error;
      await saveCheckpoint(context.save, checkpoint);
      return await pollTask(apiKey, timeout, base, checkpoint, context.save, context.signal);
    } finally {
      activeHappywanTasks.delete(taskKey);
    }
  }

  return { generateVideo, resumeTask };
}


export { happywanExecutionAdapter };

export async function testHappywanProvider(
  provider: { id: string; name: string; protocolId: string; endpoint: string; config: Record<string, unknown> },
  apiKey: string,
  signal: AbortSignal,
) {
  if (provider.protocolId !== "happywan-video") invalid("此供应商没有可用的 HappyWan 连接测试");
  if (!apiKey.trim()) invalid("请先设置 HappyWan API Key");
  const base = happywanBaseEndpoint({ endpoint: provider.endpoint });
  const timeoutSeconds = typeof provider.config.timeout === "number" && Number.isSafeInteger(provider.config.timeout)
    && provider.config.timeout >= 1 && provider.config.timeout <= 600 ? provider.config.timeout : 60;
  const startedAt = performance.now();
  const endpoint = `${base}/models`;
  try {
    const result = await requestHappywan(endpoint, apiKey.trim(), timeoutSeconds, signal, { method: "GET" });
    const data = Array.isArray(result.body.data) ? result.body.data.length : undefined;
    return {
      success: true,
      provider: redactHappywanSecret(provider.name, apiKey),
      endpoint,
      durationMs: Math.round(performance.now() - startedAt),
      httpStatus: result.status,
      message: data === undefined
        ? "HappyWan 鉴权和连接正常；未创建生成任务。"
        : `HappyWan 鉴权和连接正常，已读取到 ${data} 个可用模型；未创建生成任务。`,
    };
  } catch (cause) {
    const error = cause as HappywanError;
    const status = error.httpStatus ?? error.status;
    let message: string;
    if (status === 401) message = "HappyWan 鉴权失败（HTTP 401），请检查 API Key。";
    else if (status === 403) message = "HappyWan 拒绝访问（HTTP 403），请检查 Key 的模型权限或团队策略。";
    else if (status === 404) message = "HappyWan 网关未提供模型列表接口（HTTP 404），无法完成无副作用连接测试。";
    else if (status === 429) message = "HappyWan 请求过于频繁或额度受限（HTTP 429），未创建生成任务。";
    else if (status && status >= 500) message = `HappyWan 服务暂时不可用（HTTP ${status}），未创建生成任务。`;
    else if (error.networkFailure === "dns") message = "HappyWan 域名解析失败（DNS），连接测试未创建生成任务。";
    else if (error.networkFailure === "tls") message = "HappyWan TLS 证书或握手校验失败，连接测试未创建生成任务。";
    else if (error.networkFailure === "timeout") message = "HappyWan 连接测试超时，未创建生成任务。";
    else if (error.networkFailure) message = "HappyWan 网络连接失败，连接测试未创建生成任务。";
    else message = redactHappywanSecret(error.message || "HappyWan 连接测试失败，未创建生成任务。", apiKey);
    return {
      success: false,
      provider: redactHappywanSecret(provider.name, apiKey),
      endpoint,
      durationMs: Math.round(performance.now() - startedAt),
      httpStatus: status,
      message,
    };
  }
}
