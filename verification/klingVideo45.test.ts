import { afterEach, test } from "bun:test";
import assert from "node:assert/strict";
import type { IncomingMessage } from "node:http";
import { EventEmitter } from "node:events";
import { Readable } from "node:stream";
import type { ProviderTaskData } from "@toonflow/providers";
import type { CatalogSnapshotV2 } from "../toonflow/packages/modelCatalog/catalogV2.ts";
import { setLocalModelCatalogHost } from "../toonflow/packages/modelCatalog/host.ts";
import {
  klingCatalogModelByLocalId,
  klingVideoConstraints,
  klingVideoProfileIds,
} from "../toonflow/packages/modelCatalog/klingCatalog.ts";
import { downloadKlingAsset } from "../toonflow/apps/server/src/utils/media/generation.ts";
import {
  listLocalMediaModels,
  resolveLocalMediaProvider,
} from "../toonflow/apps/server/src/utils/media/localProviders.ts";

const connectionId = "kling45Mock";
const modelId = "kling-video-4.5-preview";
const outputUrl = "https://v16-kling.klingai.com/result.mp4";

afterEach(() => setLocalModelCatalogHost());

function snapshot(endpoint: string, timeout = 5): CatalogSnapshotV2 {
  const now = Date.now();
  return {
    revision: 1,
    schemaVersion: 2,
    writeEpoch: 1,
    catalog: {
      connections: [{
        id: connectionId,
        name: "Mock Kling",
        protocolId: "kling-video",
        endpoint,
        enabled: true,
        config: { timeout, retries: 0, headers: [] },
        createdAt: now,
        updatedAt: now,
      }],
      models: [{
        id: modelId,
        connectionId,
        remoteModelId: "kling-4.5-preview",
        displayName: "Kling 4.5 Preview Video",
        enabled: true,
        capabilities: [{ id: "video", profile: { id: "klingVideo45Preview", version: 1 } }],
        createdAt: now,
        updatedAt: now,
      }],
      defaults: { video: { connectionId, modelId } },
    },
    credentialRefs: { [connectionId]: "stored" },
    credentialStatus: { [connectionId]: "stored" },
    compatibility: { catalogReadOnly: false, unavailable: [] },
    buildScope: "test",
  };
}

async function withMockKling<T>(
  action: (endpoint: string) => Promise<T>,
  handler: (request: Request, url: URL) => Response | Promise<Response>,
) {
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch: request => handler(request, new URL(request.url)),
  });
  try {
    return await action(new URL(server.url).origin);
  } finally {
    await server.stop(true);
  }
}

async function adapterFor(endpoint: string, taskId: string, timeout = 5) {
  const saved: ProviderTaskData[] = [];
  setLocalModelCatalogHost({
    read: () => snapshot(endpoint, timeout),
    readSecret: () => "mock-key",
  });
  const resolved = resolveLocalMediaProvider(
    { providerId: connectionId, modelId },
    "video",
    {
      taskId,
      signal: AbortSignal.timeout(5000),
      resume: false,
      save: async data => { saved.push(structuredClone(data)); },
    },
  );
  assert.ok(resolved);
  return { adapter: resolved.adapter, saved };
}

async function testImage(width: number, height: number, format: "png" | "jpeg" = "png") {
  const tiny = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zq0sAAAAASUVORK5CYII=", "base64");
  const image = new Bun.Image(tiny).resize(width, height, { fit: "fill" });
  const bytes = Buffer.from(await (format === "png" ? image.png() : image.jpeg()).buffer());
  return {
    type: "base64" as const,
    data: bytes.toString("base64"),
    mimeType: format === "png" ? "image/png" : "image/jpeg",
  };
}

function successfulTask(id: string, body: Record<string, any>) {
  return Response.json({
    code: 0,
    request_id: "req-ok",
    data: {
      id,
      status: "submitted",
      create_time: Date.now(),
      update_time: Date.now(),
      external_id: body.options?.external_task_id,
    },
  });
}

function succeededQuery(id: string) {
  return Response.json({
    code: 0,
    request_id: "req-query",
    data: {
      id,
      status: "succeeded",
      outputs: [{ type: "video", url: outputUrl, duration: "5" }],
      usage: { output_duration: "5" },
    },
  });
}

test("Kling 4.5 Profile、模型投影与参数边界独立于 Video 4.0", () => {
  assert.ok(klingVideoProfileIds.includes("klingVideo45Preview"));
  const model = klingCatalogModelByLocalId(modelId);
  assert.equal(model?.modelId, "kling-4.5-preview");
  assert.deepEqual(model?.taskEntries.map(item => item.path), [
    "/text-to-video/kling-4.5-preview",
    "/image-to-video/kling-4.5-preview",
  ]);
  const constraints = klingVideoConstraints("klingVideo45Preview");
  assert.deepEqual(constraints?.resolutions, ["480p", "1080p"]);
  assert.equal(constraints?.durations[0], 3);
  assert.equal(constraints?.durations.at(-1), 45);
  assert.deepEqual(constraints?.aspectRatios, ["21:9", "16:9", "4:3", "1:1", "3:4", "9:16", "adaptive"]);
  assert.deepEqual(constraints?.audioModes, []);
  assert.deepEqual(constraints?.dynamicRanges, []);
  assert.equal(klingCatalogModelByLocalId("kling-video-4.0")?.modelId, "kling-4.0");

  setLocalModelCatalogHost({ read: () => snapshot("http://127.0.0.1:1"), readSecret: () => "mock-key" });
  const projected = listLocalMediaModels().find(item => item.modelId === modelId);
  assert.ok(projected);
  assert.deepEqual(projected.durationResolutionMap?.[0]?.resolution, ["480p", "1080p"]);
  assert.equal(projected.audio, false);
});

test("Text to Video 使用 4.5 专用请求结构，480p 不自动转换为最终视频", async () => {
  const posts: { path: string; body: Record<string, any> }[] = [];
  let draftCalls = 0;
  await withMockKling(async endpoint => {
    const taskId = crypto.randomUUID();
    const { adapter } = await adapterFor(endpoint, taskId);
    const result = await adapter.generateVideo!({
      type: "video",
      model: "kling-4.5-preview",
      prompt: "single shot",
      duration: 3,
      resolution: "480p",
      ratio: "16:9",
    });
    assert.equal(posts.length, 1);
    assert.equal(posts[0]!.path, "/text-to-video/kling-4.5-preview");
    assert.deepEqual(posts[0]!.body, {
      prompt: "single shot",
      settings: { duration: 3, resolution: "480p", prompt_mode: "director", aspect_ratio: "16:9" },
      options: { external_task_id: taskId, watermark_info: { enabled: false } },
    });
    assert.equal(draftCalls, 0);
    assert.deepEqual(result.map(item => item.url), [outputUrl]);
  }, async (request, url) => {
    if (request.method === "POST") {
      const body = await request.json() as Record<string, any>;
      posts.push({ path: url.pathname, body });
      return successfulTask("provider-text-1", body);
    }
    if (request.method === "GET" && url.pathname === "/tasks") return succeededQuery("provider-text-1");
    if (url.pathname === "/draft-to-video/kling-4.5-preview") {
      draftCalls++;
      return new Response(null, { status: 500 });
    }
    return new Response(null, { status: 404 });
  });
});

test("Image to Video 将本地首帧映射为 contents，并支持 45 秒 1080p", async () => {
  const posts: { path: string; body: Record<string, any> }[] = [];
  const firstFrame = await testImage(300, 300);
  await withMockKling(async endpoint => {
    const taskId = crypto.randomUUID();
    const { adapter } = await adapterFor(endpoint, taskId);
    const result = await adapter.generateVideo!({
      type: "video",
      model: "kling-4.5-preview",
      prompt: "move the camera",
      firstFrame,
      duration: 45,
      resolution: "1080p",
      other: { watermark: true },
    });
    assert.equal(posts.length, 1);
    assert.equal(posts[0]!.path, "/image-to-video/kling-4.5-preview");
    assert.equal(posts[0]!.body.contents[0].type, "prompt");
    assert.equal(posts[0]!.body.contents[1].type, "first_frame");
    assert.match(posts[0]!.body.contents[1].url, /^data:image\/png;base64,/);
    assert.deepEqual(posts[0]!.body.settings, { duration: 45, resolution: "1080p", prompt_mode: "director" });
    assert.deepEqual(posts[0]!.body.options, {
      external_task_id: taskId,
      watermark_info: { enabled: true },
    });
    assert.equal(result[0]?.mimeType, "video/mp4");
  }, async (request, url) => {
    if (request.method === "POST") {
      const body = await request.json() as Record<string, any>;
      posts.push({ path: url.pathname, body });
      return successfulTask("provider-image-1", body);
    }
    if (request.method === "GET" && url.pathname === "/tasks") return succeededQuery("provider-image-1");
    return new Response(null, { status: 404 });
  });
});

test("4.5 在提交前拒绝 720p、越界时长、不支持比例和非 director 模式", async () => {
  let posts = 0;
  await withMockKling(async endpoint => {
    const taskId = crypto.randomUUID();
    const { adapter } = await adapterFor(endpoint, taskId);
    const base = {
      type: "video" as const,
      model: "kling-4.5-preview",
      prompt: "single shot",
      duration: 5,
      resolution: "1080p",
      ratio: "16:9",
    };
    await assert.rejects(() => adapter.generateVideo!({ ...base, resolution: "720p" }), /480p 或 1080p/);
    await assert.rejects(() => adapter.generateVideo!({ ...base, duration: 2 }), /3 到 45 秒/);
    await assert.rejects(() => adapter.generateVideo!({ ...base, duration: 46 }), /3 到 45 秒/);
    await assert.rejects(() => adapter.generateVideo!({ ...base, ratio: "2:1" }), /画面比例/);
    await assert.rejects(() => adapter.generateVideo!({ ...base, other: { promptMode: "precision" } }), /仅支持 director/);
    assert.equal(posts, 0);
  }, () => {
    posts++;
    return Response.json({ code: 0 });
  });
});

test("首帧校验拒绝过小、异常宽高比、非 JPEG/PNG 和超过 30 MB 的图片", async () => {
  let posts = 0;
  await withMockKling(async endpoint => {
    const taskId = crypto.randomUUID();
    const { adapter } = await adapterFor(endpoint, taskId);
    const base = {
      type: "video" as const,
      model: "kling-4.5-preview",
      prompt: "single shot",
      duration: 5,
      resolution: "1080p",
    };
    const small = await testImage(299, 300);
    const wide = await testImage(300, 800);
    const valid = await testImage(300, 300);
    await assert.rejects(() => adapter.generateVideo!({ ...base, firstFrame: small }), /不能小于 300px/);
    await assert.rejects(() => adapter.generateVideo!({ ...base, firstFrame: wide }), /2:5 至 5:2/);
    await assert.rejects(
      () => adapter.generateVideo!({ ...base, firstFrame: { ...valid, mimeType: "image/webp" } }),
      /仅支持 JPG、JPEG 或 PNG/,
    );
    await assert.rejects(
      () => adapter.generateVideo!({
        ...base,
        firstFrame: {
          type: "base64",
          mimeType: "image/png",
          data: "A".repeat(Math.ceil(30 * 1024 * 1024 / 3) * 4 + 4),
        },
      }),
      /不能超过 30 MB/,
    );
    assert.equal(posts, 0);
  }, () => {
    posts++;
    return Response.json({ code: 0 });
  });
});

test("查询失败进入 unknown，重启恢复只查询外部任务 ID，不重复 POST", async () => {
  let posts = 0;
  let queryMode: "fail" | "success" = "fail";
  const queryParams: string[] = [];
  await withMockKling(async endpoint => {
    const taskId = crypto.randomUUID();
    const first = await adapterFor(endpoint, taskId);
    let failure: any;
    try {
      await first.adapter.generateVideo!({
        type: "video",
        model: "kling-4.5-preview",
        prompt: "single shot",
        duration: 5,
        resolution: "1080p",
      });
    } catch (error) {
      failure = error;
    }
    assert.equal(failure?.code, "MEDIA_TASK_UNKNOWN");
    assert.equal(posts, 1);
    const checkpoint = first.saved.at(-1);
    assert.equal(checkpoint?.phase, "unknown");
    assert.equal(checkpoint?.externalTaskId, taskId);
    assert.equal(checkpoint?.providerTaskId, "provider-unknown");

    queryMode = "success";
    const resumed: ProviderTaskData[] = [];
    setLocalModelCatalogHost({
      read: () => snapshot(endpoint),
      readSecret: () => "mock-key",
    });
    const resumedAdapter = resolveLocalMediaProvider(
      { providerId: connectionId, modelId },
      "video",
      {
        taskId,
        signal: AbortSignal.timeout(5000),
        resume: true,
        save: async data => { resumed.push(structuredClone(data)); },
      },
    );
    assert.ok(resumedAdapter);
    const assets = await resumedAdapter.adapter.resumeTask!(checkpoint!);
    assert.equal(posts, 1);
    assert.ok(queryParams.includes("task_ids=provider-unknown"));
    assert.deepEqual(assets.map(item => item.url), [outputUrl]);
    assert.equal(resumed.at(-1)?.phase, "succeeded");
  }, async (request, url) => {
    if (request.method === "POST") {
      posts++;
      const body = await request.json() as Record<string, any>;
      return successfulTask("provider-unknown", body);
    }
    if (request.method === "GET" && url.pathname === "/tasks") {
      queryParams.push(url.search.replace(/^\?/, ""));
      if (queryMode === "fail") return Response.json({ code: 500, message: "temporary" }, { status: 500 });
      return succeededQuery("provider-unknown");
    }
    return new Response(null, { status: 404 });
  });
});

test("提交响应丢失保留 external_task_id，重启后按该 ID 查询原任务", async () => {
  let posts = 0;
  let queryMode: "fail" | "success" = "fail";
  const queryParams: string[] = [];
  const taskId = crypto.randomUUID();
  await withMockKling(async endpoint => {
    const first = await adapterFor(endpoint, taskId, 1);
    const failure = await first.adapter.generateVideo!({
      type: "video",
      model: "kling-4.5-preview",
      prompt: "single shot",
      duration: 5,
      resolution: "1080p",
    }).catch(error => error);
    assert.equal((failure as { code?: string }).code, "MEDIA_TASK_UNKNOWN");
    assert.equal(posts, 1);
    const checkpoint = first.saved.at(-1)!;
    assert.equal(checkpoint.phase, "unknown");
    assert.equal(checkpoint.externalTaskId, taskId);
    assert.equal(checkpoint.providerTaskId, undefined);

    await Bun.sleep(700);
    queryMode = "success";
    setLocalModelCatalogHost({
      read: () => snapshot(endpoint, 1),
      readSecret: () => "mock-key",
    });
    const resumed = resolveLocalMediaProvider(
      { providerId: connectionId, modelId },
      "video",
      { taskId, resume: true, signal: AbortSignal.timeout(5000), save: async () => {} },
    );
    assert.ok(resumed);
    const assets = await resumed.adapter.resumeTask!(checkpoint);
    assert.equal(posts, 1);
    assert.ok(queryParams.includes(`external_task_ids=${taskId}`));
    assert.deepEqual(assets.map(item => item.url), [outputUrl]);
  }, async (request, url) => {
    if (request.method === "POST") {
      posts++;
      await request.json();
      await Bun.sleep(1500);
      return Response.json({ code: 0 });
    }
    if (request.method === "GET" && url.pathname === "/tasks") {
      queryParams.push(url.search.replace(/^\?/, ""));
      if (queryMode === "fail") return Response.json({ code: 500, message: "temporary" }, { status: 500 });
      return succeededQuery("provider-lost-response");
    }
    return new Response(null, { status: 404 });
  });
});

test("Kling 结果下载依赖校验域名、公网解析并返回已验证媒体", async () => {
  let requestedHostname = "";
  let requestedHostHeader = "";
  const resolver = async () => [{ address: "8.8.8.8", family: 4 }];
  const content = Buffer.from("synthetic-video-bytes");
  const request = (_options: unknown, callback: (response: IncomingMessage) => void) => {
    const emitter = new EventEmitter() as EventEmitter & { end: () => void };
    emitter.end = () => {
      const response = Readable.from([content]) as Readable & {
        statusCode: number;
        headers: Record<string, string>;
      };
      response.statusCode = 200;
      response.headers = { "content-type": "video/mp4", "content-length": String(content.byteLength) };
      callback(response as unknown as IncomingMessage);
    };
    return emitter;
  };
  const downloaded = await downloadKlingAsset(outputUrl, undefined, {
    resolver,
    request: ((options: { hostname?: string; headers?: Record<string, string> }, callback: (response: IncomingMessage) => void) => {
      requestedHostname = options.hostname ?? "";
      requestedHostHeader = options.headers?.Host ?? "";
      return request(options, callback);
    }) as never,
  });
  assert.equal(requestedHostname, "8.8.8.8");
  assert.equal(requestedHostHeader, "v16-kling.klingai.com");
  assert.deepEqual(downloaded.bytes, content);
  assert.match(downloaded.mimeType, /^video\/mp4/);
  await assert.rejects(
    () => downloadKlingAsset("https://v16-kling.klingai.com/result.mp4", undefined, {
      resolver: async () => [{ address: "10.0.0.1", family: 4 }],
      request: (() => { throw new Error("不应建立连接"); }) as never,
    }),
    /非公网地址/,
  );
});
