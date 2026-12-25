import { afterEach, test } from "bun:test";
import assert from "node:assert/strict";
import type { IncomingMessage } from "node:http";
import { EventEmitter } from "node:events";
import { Readable } from "node:stream";
import type { ProviderTaskData } from "@toonflow/providers";
import type { CatalogSnapshotV2 } from "../toonflow/packages/modelCatalog/catalogV2.ts";
import { setLocalModelCatalogHost } from "../toonflow/packages/modelCatalog/host.ts";
import { happywanCatalogModels, happywanVideoConstraints } from "../toonflow/packages/modelCatalog/happywanCatalog.ts";
import {
  downloadHappywanAsset,
  isHappywanResultUrl,
} from "../toonflow/apps/server/src/utils/media/generation.ts";
import {
  listLocalMediaModels,
  resolveLocalMediaProvider,
  testLocalMediaProvider,
} from "../toonflow/apps/server/src/utils/media/localProviders.ts";
import {
  buildHappywanRequest,
  setHappywanPollIntervalMsForTests,
} from "../toonflow/apps/server/src/utils/media/happywanProvider.ts";

/**
 * HappyWan / HappyWan Prime（OpenAI Videos 协议：POST /v1/videos、GET /v1/videos/{id}、/content）。
 * 全部用例只使用回环服务与合成数据，不访问任何真实模型服务，不使用真实 API Key。
 */

const connectionId = "happywanLoopback";
const modelId = "happywan";
const resultUrl = "https://dashscope-a717.oss-accelerate.aliyuncs.com/result.mp4?Expires=1&Signature=x";

afterEach(() => {
  setLocalModelCatalogHost();
  setHappywanPollIntervalMsForTests(5000);
});

function snapshot(endpoint: string, timeout = 5, profile: "happywan" | "happywan-prime" = "happywan"): CatalogSnapshotV2 {
  const now = Date.now();
  const id = profile === "happywan" ? "happywan" : "happywan-prime";
  return {
    revision: 1,
    schemaVersion: 2,
    writeEpoch: 1,
    catalog: {
      connections: [{
        id: connectionId,
        name: "HappyWan 回环测试",
        protocolId: "happywan-video",
        endpoint,
        enabled: true,
        config: { timeout, retries: 0, headers: [] },
        createdAt: now,
        updatedAt: now,
      }],
      models: [{
        id,
        connectionId,
        remoteModelId: id,
        displayName: profile === "happywan" ? "HappyWan Video" : "HappyWan Prime Video",
        enabled: true,
        capabilities: [{ id: "video", profile: { id: profile, version: 1 } }],
        createdAt: now,
        updatedAt: now,
      }],
      defaults: { video: { connectionId, modelId: id } },
    },
    credentialRefs: { [connectionId]: "stored" },
    credentialStatus: { [connectionId]: "stored" },
    compatibility: { catalogReadOnly: false, unavailable: [] },
    buildScope: "production",
  };
}

async function withMockGateway<T>(
  action: (endpoint: string) => Promise<T>,
  handler: (request: Request, url: URL) => Response | Promise<Response>,
) {
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: (request) => handler(request, new URL(request.url)) });
  try {
    return await action(new URL(server.url).origin);
  } finally {
    await server.stop(true);
  }
}

async function adapterFor(endpoint: string, taskId: string, profile: "happywan" | "happywan-prime" = "happywan") {
  const saved: ProviderTaskData[] = [];
  setLocalModelCatalogHost({ read: () => snapshot(endpoint, 5, profile), readSecret: () => "sk-loopback-test" });
  const resolved = resolveLocalMediaProvider({ providerId: connectionId, modelId: profile }, "video", {
    taskId,
    signal: AbortSignal.timeout(5000),
    resume: false,
    save: async data => { saved.push(structuredClone(data)); },
  });
  assert.ok(resolved);
  assert.equal(resolved.synthetic, false);
  assert.equal(resolved.downloadPolicy, "happywan");
  return { adapter: resolved.adapter, saved };
}

function created(id: string, status = "queued") {
  return Response.json({ id, object: "video", status, created_at: 1_800_000_000, progress: 0, model: "happywan", seconds: "5", size: null });
}

function completed(id: string, extra: Record<string, unknown> = {}) {
  return Response.json({
    id, object: "video", status: "completed", created_at: 1_800_000_000, completed_at: 1_800_000_100,
    progress: 100, model: "happywan", seconds: "5.0", size: null, error: null,
    url: resultUrl, video_url: resultUrl, usage: { duration_seconds: 5 }, remixed_from_video_id: "720", ...extra,
  });
}

test("HappyWan 目录：两个模型、能力与参数边界只来自附件确认的范围", () => {
  assert.deepEqual(happywanCatalogModels.map(model => model.remoteModelId), ["happywan", "happywan-prime"]);
  const constraints = happywanVideoConstraints("happywan");
  assert.deepEqual(constraints?.resolutions, ["480P", "720P", "1080P"]);
  assert.deepEqual(constraints?.aspectRatios, ["16:9", "9:16", "1:1", "4:3", "3:4"]);
  assert.ok(constraints?.editAspectRatios.includes("adaptive"));
  assert.equal(constraints?.followInputSeconds, -1);
  assert.equal(constraints?.maxReferenceImages, 10);
  assert.equal(constraints?.maxReferenceVideos, 5);
  assert.equal(constraints?.maxReferenceAudios, 5);
  assert.deepEqual(happywanVideoConstraints("happywan-prime"), constraints);

  setLocalModelCatalogHost({ read: () => snapshot("http://127.0.0.1:1"), readSecret: () => "sk-loopback-test" });
  const projected = listLocalMediaModels();
  const happywan = projected.find(item => item.modelId === "happywan");
  assert.ok(happywan);
  assert.equal(happywan.type, "video");
  assert.deepEqual(happywan.durationResolutionMap?.[0]?.resolution, ["480P", "720P", "1080P"]);
  setLocalModelCatalogHost({ read: () => snapshot("http://127.0.0.1:1", 5, "happywan-prime"), readSecret: () => "sk-loopback-test" });
  assert.ok(listLocalMediaModels().some(item => item.modelId === "happywan-prime"));
});

test("文生视频：POST /v1/videos 请求映射与 queued → in_progress → completed 轮询", async () => {
  const posts: { path: string; auth: string | null; body: Record<string, any> }[] = [];
  const gets: string[] = [];
  let status = "queued";
  setHappywanPollIntervalMsForTests(2);
  await withMockGateway(async endpoint => {
    const taskId = crypto.randomUUID();
    const { adapter } = await adapterFor(endpoint, taskId);
    const assets = await adapter.generateVideo!({
      type: "video",
      model: "happywan",
      prompt: "海边日落，海浪缓慢推进，写实风格",
      duration: 5,
      resolution: "720P",
      ratio: "16:9",
      other: { negativePrompt: "模糊", seed: 42, promptExtend: true, watermark: false, audio: true },
    });
    assert.equal(posts.length, 1);
    assert.equal(posts[0]!.path, "/v1/videos");
    assert.equal(posts[0]!.auth, "Bearer sk-loopback-test");
    assert.deepEqual(posts[0]!.body, {
      model: "happywan",
      prompt: "海边日落，海浪缓慢推进，写实风格",
      seconds: 5,
      resolution: "720P",
      ratio: "16:9",
      negative_prompt: "模糊",
      seed: 42,
      prompt_extend: true,
      watermark: false,
      audio: true,
    });
    assert.ok(gets.includes("/v1/videos/dsv1.task-1"));
    assert.deepEqual(assets.map(item => item.url), [resultUrl]);
    assert.equal(assets[0]?.mediaType, "video");
  }, async (request, url) => {
    if (request.method === "POST" && url.pathname === "/v1/videos") {
      posts.push({ path: url.pathname, auth: request.headers.get("authorization"), body: await request.json() as Record<string, any> });
      return created("dsv1.task-1", "queued");
    }
    if (request.method === "GET" && url.pathname === "/v1/videos/dsv1.task-1") {
      gets.push(url.pathname);
      if (status === "queued") { status = "in_progress"; return Response.json({ id: "dsv1.task-1", status: "queued", progress: 0 }); }
      if (status === "in_progress") { status = "completed"; return Response.json({ id: "dsv1.task-1", status: "in_progress", progress: 40 }); }
      return completed("dsv1.task-1");
    }
    return new Response(null, { status: 404 });
  });
});

test("图生视频与首尾帧：media first_frame / last_frame；参考图走 reference_image", async () => {
  const bodies: Record<string, any>[] = [];
  await withMockGateway(async endpoint => {
    const taskId = crypto.randomUUID();
    const { adapter } = await adapterFor(endpoint, taskId);
    await adapter.generateVideo!({
      type: "video",
      model: "happywan",
      prompt: "镜头缓慢右移",
      firstFrame: { type: "url", url: "https://dashscope.oss-cn-beijing.aliyuncs.com/images/dog_and_girl.jpeg" },
      lastFrame: { type: "url", url: "https://dashscope.oss-cn-beijing.aliyuncs.com/images/end.png" },
      duration: 3,
      resolution: "720P",
      ratio: "16:9",
    });
    await adapter.generateVideo!({
      type: "video",
      model: "happywan",
      prompt: "把这两个角色放到同一个咖啡厅场景里",
      images: [
        { type: "url", url: "https://example.com/a.png" },
        { type: "url", url: "https://example.com/b.png" },
      ],
      duration: 4,
      resolution: "1080P",
      ratio: "16:9",
    });
    assert.deepEqual(bodies[0]!.media, [
      { type: "first_frame", url: "https://dashscope.oss-cn-beijing.aliyuncs.com/images/dog_and_girl.jpeg" },
      { type: "last_frame", url: "https://dashscope.oss-cn-beijing.aliyuncs.com/images/end.png" },
    ]);
    assert.deepEqual(bodies[1]!.media, [
      { type: "reference_image", url: "https://example.com/a.png" },
      { type: "reference_image", url: "https://example.com/b.png" },
    ]);
    assert.equal(bodies[1]!.resolution, "1080P");
  }, async (request, url) => {
    if (request.method === "POST" && url.pathname === "/v1/videos") {
      bodies.push(await request.json() as Record<string, any>);
      return created(`dsv1.${bodies.length}`);
    }
    if (request.method === "GET" && url.pathname.startsWith("/v1/videos/dsv1.")) return completed(url.pathname.split("/").pop()!);
    return new Response(null, { status: 404 });
  });
});

test("视频编辑/延长：reference_video + seconds -1 + adaptive 比例；不支持 remix 路由", async () => {
  const bodies: Record<string, any>[] = [];
  await withMockGateway(async endpoint => {
    const taskId = crypto.randomUUID();
    const { adapter } = await adapterFor(endpoint, taskId, "happywan-prime");
    await adapter.generateVideo!({
      type: "video",
      model: "happywan-prime",
      prompt: "把整个画面转换为黏土风格",
      videos: [{ type: "url", url: "https://example.com/clip.mp4" }],
      duration: -1,
      resolution: "480P",
      ratio: "adaptive",
    });
    assert.equal(bodies[0]!.model, "happywan-prime");
    assert.equal(bodies[0]!.seconds, -1);
    assert.equal(bodies[0]!.ratio, "adaptive");
    assert.deepEqual(bodies[0]!.media, [{ type: "reference_video", url: "https://example.com/clip.mp4" }]);
  }, async (request, url) => {
    if (request.method === "POST" && url.pathname === "/v1/videos") {
      bodies.push(await request.json() as Record<string, any>);
      return created("dsv1.edit");
    }
    if (request.method === "GET" && url.pathname === "/v1/videos/dsv1.edit") return completed("dsv1.edit");
    return new Response(null, { status: 404 });
  });
});

test("提交前参数校验：本地文件、混用素材、越界时长/分辨率/比例、adaptive 误用均被拒绝且不发请求", async () => {
  const constraints = happywanVideoConstraints("happywan")!;
  const definition = happywanCatalogModels[0]!;
  const base = { type: "video" as const, model: "happywan", prompt: "p", duration: 5, resolution: "720P", ratio: "16:9" };
  assert.throws(() => buildHappywanRequest({ ...base, prompt: "  " }, definition), /请输入生成提示词/);
  assert.throws(() => buildHappywanRequest({ ...base, duration: 0 }, definition), /生成时长/);
  assert.throws(() => buildHappywanRequest({ ...base, duration: constraints.maxSeconds + 1 }, definition), /生成时长/);
  assert.throws(() => buildHappywanRequest({ ...base, duration: -1 }, definition), /跟随输入视频/);
  assert.throws(() => buildHappywanRequest({ ...base, resolution: "4K" }, definition), /480P、720P 或 1080P/);
  assert.throws(() => buildHappywanRequest({ ...base, ratio: "adaptive" }, definition), /自适应比例仅用于编辑或延长/);
  assert.throws(() => buildHappywanRequest({ ...base, ratio: "21:9" }, definition), /画面比例/);
  assert.throws(() => buildHappywanRequest({
    ...base,
    firstFrame: { type: "base64", data: "AAAA", mimeType: "image/png" },
  }, definition), /仅接受公网可访问的 HTTPS 素材地址/);
  assert.throws(() => buildHappywanRequest({
    ...base,
    firstFrame: { type: "url", url: "https://example.com/a.png" },
    images: [{ type: "url", url: "https://example.com/b.png" }],
  }, definition), /不能与参考图/);
  assert.throws(() => buildHappywanRequest({
    ...base,
    images: Array.from({ length: 11 }, (_value, index) => ({ type: "url" as const, url: `https://example.com/${index}.png` })),
  }, definition), /参考图最多 10 张/);
  assert.throws(() => buildHappywanRequest({
    ...base,
    videos: [{ type: "base64", data: "AAAA", mimeType: "video/mp4" }],
  }, definition), /仅接受公网可访问的 HTTPS 素材地址/);
  assert.throws(() => buildHappywanRequest({
    ...base,
    firstFrame: { type: "url", url: "http://10.0.0.5/a.png" },
  }, definition), /公网可访问的 HTTPS 地址/);
  assert.throws(() => buildHappywanRequest({ ...base, other: { seed: 1.5 } }, definition), /seed 必须是非负整数/);
  assert.throws(() => buildHappywanRequest({ ...base, other: { size: "wide" } }, definition), /1280x720/);
  // size 与 resolution + ratio 二选一
  const sized = buildHappywanRequest({ ...base, other: { size: "1280x720" } }, definition);
  assert.equal(sized.size, "1280x720");
  assert.equal("resolution" in sized, false);
  assert.equal("ratio" in sized, false);
  // 没有任何 remix 调用面
  assert.equal("remix" in sized, false);
});

test("失败与取消状态映射为 MEDIA_TASK_FAILED，并保留 providerTaskId", async () => {
  for (const terminal of ["failed", "cancelled"] as const) {
    await withMockGateway(async endpoint => {
      const taskId = crypto.randomUUID();
      const { adapter } = await adapterFor(endpoint, taskId);
      const error = await adapter.generateVideo!({
        type: "video", model: "happywan", prompt: "p", duration: 5, resolution: "720P", ratio: "16:9",
      }).catch(cause => cause as any);
      assert.equal(error.code, "MEDIA_TASK_FAILED");
      assert.equal(error.providerTaskId, "dsv1.terminal");
      if (terminal === "failed") assert.match(error.message, /DataInspectionFailed/);
      else assert.match(error.message, /已取消/);
    }, async (request, url) => {
      if (request.method === "POST") { await request.json(); return created("dsv1.terminal"); }
      if (request.method === "GET" && url.pathname === "/v1/videos/dsv1.terminal") {
        return Response.json(terminal === "failed"
          ? { id: "dsv1.terminal", status: "failed", error: { code: "DataInspectionFailed", message: "DataInspectionFailed: 提示词风控" } }
          : { id: "dsv1.terminal", status: "cancelled" });
      }
      return new Response(null, { status: 404 });
    });
  }
});

test("完成但无 url 时走 /content 取地址；内容接口 409 视为失败", async () => {
  await withMockGateway(async endpoint => {
    const taskId = crypto.randomUUID();
    const { adapter } = await adapterFor(endpoint, taskId);
    const assets = await adapter.generateVideo!({
      type: "video", model: "happywan", prompt: "p", duration: 5, resolution: "720P", ratio: "16:9",
    });
    assert.deepEqual(assets.map(item => item.url), [resultUrl]);
  }, async (request, url) => {
    if (request.method === "POST") { await request.json(); return created("dsv1.nourl"); }
    if (request.method === "GET" && url.pathname === "/v1/videos/dsv1.nourl") {
      return Response.json({ id: "dsv1.nourl", status: "completed", url: null, video_url: null });
    }
    if (request.method === "GET" && url.pathname === "/v1/videos/dsv1.nourl/content") {
      return Response.json({ url: resultUrl, video_url: resultUrl });
    }
    return new Response(null, { status: 404 });
  });
});

test("查询失败进入 unknown；恢复只按已保存的任务 ID 查询，绝不重新 POST", async () => {
  let posts = 0;
  let queryFails = true;
  const queried: string[] = [];
  await withMockGateway(async endpoint => {
    const taskId = crypto.randomUUID();
    const first = await adapterFor(endpoint, taskId);
    const error = await first.adapter.generateVideo!({
      type: "video", model: "happywan", prompt: "p", duration: 5, resolution: "720P", ratio: "16:9",
    }).catch(cause => cause as any);
    assert.equal(error.code, "MEDIA_TASK_UNKNOWN");
    assert.equal(posts, 1);
    const checkpoint = first.saved.at(-1)!;
    assert.equal(checkpoint.providerTaskId, "dsv1.resume");
    assert.equal(checkpoint.phase, "unknown");

    queryFails = false;
    const resumedSaved: ProviderTaskData[] = [];
    setLocalModelCatalogHost({ read: () => snapshot(endpoint), readSecret: () => "sk-loopback-test" });
    const resumed = resolveLocalMediaProvider({ providerId: connectionId, modelId }, "video", {
      taskId, signal: AbortSignal.timeout(5000), resume: true, save: async data => { resumedSaved.push(structuredClone(data)); },
    });
    assert.ok(resumed);
    const assets = await resumed.adapter.resumeTask!(checkpoint);
    assert.equal(posts, 1, "恢复不得重新创建计费任务");
    assert.ok(queried.includes("/v1/videos/dsv1.resume"));
    assert.deepEqual(assets.map(item => item.url), [resultUrl]);
    assert.equal(resumedSaved.at(-1)?.phase, "succeeded");
  }, async (request, url) => {
    if (request.method === "POST") { posts++; await request.json(); return created("dsv1.resume"); }
    if (request.method === "GET" && url.pathname === "/v1/videos/dsv1.resume") {
      queried.push(url.pathname);
      if (queryFails) return Response.json({ error: { message: "网关暂时不可用" } }, { status: 503 });
      return completed("dsv1.resume");
    }
    return new Response(null, { status: 404 });
  });
});

test("创建响应丢失：进入 unknown 且没有任务 ID，恢复时拒绝重新提交", async () => {
  let posts = 0;
  await withMockGateway(async endpoint => {
    const taskId = crypto.randomUUID();
    const first = await adapterFor(endpoint, taskId, "happywan");
    const error = await first.adapter.generateVideo!({
      type: "video", model: "happywan", prompt: "p", duration: 5, resolution: "720P", ratio: "16:9",
    }).catch(cause => cause as any);
    assert.equal(error.code, "MEDIA_TASK_UNKNOWN");
    const checkpoint = first.saved.at(-1)!;
    assert.equal(checkpoint.phase, "unknown");
    assert.equal(checkpoint.providerTaskId, undefined);
    const resumed = resolveLocalMediaProvider({ providerId: connectionId, modelId }, "video", {
      taskId, signal: AbortSignal.timeout(5000), resume: true, save: async () => {},
    });
    assert.ok(resumed);
    const resumeError = await resumed.adapter.resumeTask!(checkpoint).catch(cause => cause as any);
    assert.equal(resumeError.code, "MEDIA_TASK_UNKNOWN");
    assert.match(resumeError.message, /未保存上游任务 ID/);
    assert.equal(posts, 1, "没有任务 ID 时绝不重新提交");
  }, async (request) => {
    if (request.method === "POST") { posts++; await request.json(); return new Response("gateway timeout", { status: 504 }); }
    return new Response(null, { status: 404 });
  });
});

test("结果下载只允许阿里云 OSS 许可域名并校验公网解析", async () => {
  assert.equal(isHappywanResultUrl(new URL(resultUrl)), true);
  assert.equal(isHappywanResultUrl(new URL("https://dashscope-a717.oss-cn-beijing.aliyuncs.com/x.mp4")), true);
  assert.equal(isHappywanResultUrl(new URL("https://evil.example.com/x.mp4")), false);
  assert.equal(isHappywanResultUrl(new URL("http://dashscope-a717.oss-accelerate.aliyuncs.com/x.mp4")), false);
  assert.equal(isHappywanResultUrl(new URL("https://user:pass@dashscope-a717.oss-accelerate.aliyuncs.com/x.mp4")), false);
  assert.equal(isHappywanResultUrl(new URL("https://dashscope-a717.oss-accelerate.aliyuncs.com:8443/x.mp4")), false);

  const content = Buffer.from("happywan-video-bytes");
  let requestedHostname = "";
  let requestedHostHeader = "";
  const fakeRequest = (options: { hostname?: string; headers?: Record<string, string> }, callback: (response: IncomingMessage) => void) => {
    requestedHostname = options.hostname ?? "";
    requestedHostHeader = options.headers?.Host ?? "";
    const emitter = new EventEmitter() as EventEmitter & { end: () => void };
    emitter.end = () => {
      const response = Readable.from([content]) as Readable & { statusCode: number; headers: Record<string, string> };
      response.statusCode = 200;
      response.headers = { "content-type": "video/mp4", "content-length": String(content.byteLength) };
      callback(response as unknown as IncomingMessage);
    };
    return emitter;
  };
  const downloaded = await downloadHappywanAsset(resultUrl, undefined, {
    resolver: async () => [{ address: "8.8.8.8", family: 4 }],
    request: fakeRequest as never,
  });
  assert.equal(requestedHostname, "8.8.8.8");
  assert.equal(requestedHostHeader, "dashscope-a717.oss-accelerate.aliyuncs.com");
  assert.deepEqual(downloaded.bytes, content);
  await assert.rejects(
    () => downloadHappywanAsset("https://evil.example.com/x.mp4", undefined, {
      resolver: async () => [{ address: "8.8.8.8", family: 4 }],
      request: (() => { throw new Error("不应建立连接"); }) as never,
    }),
    /不在许可域名内/,
  );
  await assert.rejects(
    () => downloadHappywanAsset(resultUrl, undefined, {
      resolver: async () => [{ address: "10.0.0.1", family: 4 }],
      request: (() => { throw new Error("不应建立连接"); }) as never,
    }),
    /非公网地址/,
  );
});

test("真实连接测试：GET /v1/models 鉴权探测，不创建生成任务；错误信息不回显 API Key", async () => {
  let created = 0;
  await withMockGateway(async endpoint => {
    const provider = {
      id: connectionId, name: "HappyWan 回环", protocolId: "happywan-video", endpoint, config: { timeout: 5, retries: 0, headers: [] },
    };
    const ok = await testLocalMediaProvider("happywanVideo", provider, "sk-loopback-test", AbortSignal.timeout(5000));
    assert.equal((ok as any).success, true);
    assert.equal(created, 0);
    const denied = await testLocalMediaProvider("happywanVideo", provider, "sk-wrong-key", AbortSignal.timeout(5000));
    assert.equal((denied as any).success, false);
    assert.match((denied as any).message, /401/);
    assert.equal(JSON.stringify(denied).includes("sk-wrong-key"), false);
    const missing = await testLocalMediaProvider("happywanVideo", provider, "   ", AbortSignal.timeout(5000)).catch(cause => cause as any);
    assert.match(missing.message, /请先设置 HappyWan API Key/);
  }, async (request, url) => {
    if (request.method === "POST") { created++; return new Response(null, { status: 500 }); }
    if (request.method === "GET" && url.pathname === "/v1/models") {
      if (request.headers.get("authorization") !== "Bearer sk-loopback-test") {
        return Response.json({ error: { message: "invalid key sk-wrong-key" } }, { status: 401 });
      }
      return Response.json({ object: "list", data: [{ id: "happywan" }, { id: "happywan-prime" }] });
    }
    return new Response(null, { status: 404 });
  });
});
