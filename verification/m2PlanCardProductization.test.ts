import { afterAll, afterEach, test } from "bun:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

/**
 * EVIDEO-V2-PRODUCT-MATURITY-M2 计划卡产品化（服务端可见性契约）。
 *
 * 覆盖：用户可见内容版本与内部 revision 分离、新旧计划替代关系、已执行计划不被改写、
 * 受控内测真实媒体步骤标记为“受限未执行”且不产生媒体任务记录。
 */

const root = await mkdtemp(join(tmpdir(), "evideo-m2-plan-card-test-"));
const dataDirectory = join(root, "data");
await mkdir(dataDirectory, { recursive: true });
process.env.TOONFLOW_DATA_DIR = dataDirectory;

const project = await import("../toonflow/apps/server/src/utils/project/index.ts");
const creative = await import("../toonflow/apps/server/src/utils/creativeRuns.ts");
const { isolatedMediaCatalog } = await import("../toonflow/apps/server/src/utils/isolatedMediaCatalog.ts");
const { assertModelExecutionAllowed, setModelExecutionMode } = await import("../toonflow/packages/modelCatalog/controlledExecution.ts");
const { setLocalModelCatalogHost } = await import("../toonflow/packages/modelCatalog/host.ts");
const { defaultCandidates } = await import("../toonflow/packages/modelCatalog/catalogOperations.ts");
const { isDefaultReferenceEligible } = await import("../toonflow/packages/modelCatalog/catalogV2.ts");

afterEach(() => {
  setModelExecutionMode("standard");
  setLocalModelCatalogHost();
});

afterAll(async () => {
  if (!resolve(root).startsWith(`${resolve(tmpdir())}\\`)) throw new Error("测试清理路径越界");
  await rm(root, { recursive: true, force: true });
});

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nWQAAAAASUVORK5CYII=", "base64");
const mp4 = Buffer.from("00000018667479706d703432000000006d70343269736f6d", "hex");
let sequence = 0;

function workspaceKey(cwd: string) {
  const key = process.platform === "win32" ? resolve(cwd).toLowerCase() : resolve(cwd);
  return createHash("sha256").update(key).digest("hex");
}

async function initializedWorkspace(label: string) {
  const directory = join(root, "workspaces", `${label}-${++sequence}`);
  await mkdir(directory, { recursive: true });
  await project.initializeProject(directory);
  return directory;
}

function planFile(cwd: string, planId: string) {
  return join(dataDirectory, "creativeRuns", `workspace${workspaceKey(cwd)}`, `plan${planId.replaceAll("-", "")}.json`);
}

async function rewritePlan(cwd: string, planId: string, change: (value: Record<string, any>) => void) {
  const file = planFile(cwd, planId);
  const value = JSON.parse(await readFile(file, "utf8"));
  change(value);
  await writeFile(file, JSON.stringify(value));
}

function multiShotInput() {
  return {
    title: "纸船 · 多镜头",
    goal: "一个包含多镜头的短片",
    userRequest: "拍一个雨夜纸船的多镜头短片",
    steps: [
      { key: "story", action: "writeStory", title: "写故事", description: "创建故事", story: { title: "纸船", synopsis: "雨夜里的纸船漂向石阶。", script: "第一场：雨夜。" } },
      { key: "shot1", action: "writeShot", mode: "create", dependsOn: ["story"], title: "镜头 1", description: "创建第 1 个镜头", shot: { order: 1, description: "第 1 个镜头的画面" } },
      {
        key: "img1", action: "generateImage", dependsOn: ["shot1"], title: "镜头 1 图片", description: "生成第 1 个镜头图片",
        request: { providerId: "loopback", modelId: "demo-image", prompt: "第 1 个镜头图片", ratio: "16:9" },
      },
      {
        key: "vid1", action: "generateVideo", dependsOn: ["img1"], title: "镜头 1 视频", description: "生成第 1 个镜头视频",
        request: { providerId: "loopback", modelId: "demo-video", prompt: "第 1 个镜头视频", firstFrameFromStepKey: "img1", duration: 5 },
      },
      {
        key: "adopt1", action: "adoptMedia", dependsOn: ["vid1", "shot1"], title: "采用镜头 1 视频", description: "登记第 1 个镜头成片素材",
        sourceStepKey: "vid1", shotRef: "shot1",
      },
    ],
  };
}

function mockCatalog() {
  const catalog = {
    models: [],
    resolve(_request: unknown, type: "image" | "video") {
      if (type === "image") {
        return { generateImage: async () => [{ type: "base64" as const, mediaType: "image" as const, data: png.toString("base64"), mimeType: "image/png" }] };
      }
      return { generateVideo: async () => [{ type: "base64" as const, mediaType: "video" as const, data: mp4.toString("base64"), mimeType: "video/mp4" }] };
    },
  };
  return { catalog };
}

test("用户可见内容版本只随修改计划递增，确认/拒绝/执行只推进内部 revision", async () => {
  const directory = await initializedWorkspace("version");
  const plan = await creative.createPlanV2(directory, multiShotInput(), "version.jsonl", crypto.randomUUID());
  let view = creative.planView(plan);
  assert.equal(view.contentVersion, 1);
  assert.equal(view.revision, 1);

  const edited = await creative.savePlanEdits(directory, plan.id, {
    revision: plan.revision,
    title: "改过的标题",
    goal: "改过的目标",
    steps: plan.steps.map(step => ({ id: step.id, title: step.title, description: step.description })),
  });
  view = creative.planView(edited);
  assert.equal(view.contentVersion, 2, "用户修改一次计划内容后才是第 2 版");
  assert.equal(view.revision, 2);

  const approved = await creative.confirmPlan(directory, plan.id, { revision: edited.revision, decision: "approve" });
  view = creative.planView(approved);
  assert.equal(view.contentVersion, 2, "确认不会改变用户可见版本");
  assert.ok(view.revision > edited.revision, "确认仍然推进内部 revision");

  const completed = await isolatedMediaCatalog.run(mockCatalog().catalog, () => creative.runPlanV2(directory, plan.id, crypto.randomUUID()));
  assert.equal(completed.status, "completed");
  view = creative.planView(completed);
  assert.equal(view.contentVersion, 2, "执行步骤不会改变用户可见版本");
  assert.ok(view.revision > approved.revision, "执行步骤仍然推进内部 revision");

  // 拒绝同样只推进内部 revision（换一个工程，避免与已写入的镜头 order 冲突）。
  const rejectDirectory = await initializedWorkspace("version-reject");
  const second = await creative.createPlanV2(rejectDirectory, multiShotInput(), "reject.jsonl", crypto.randomUUID());
  const rejected = await creative.confirmPlan(rejectDirectory, second.id, { revision: second.revision, decision: "reject" });
  view = creative.planView(rejected);
  assert.equal(rejected.status, "rejected");
  assert.equal(view.contentVersion, 1);
  assert.ok(rejected.revision > second.revision);

  // 旧记录没有 contentVersion 字段时按第 1 版读取，不改写记录。
  await rewritePlan(rejectDirectory, second.id, value => { delete value.contentVersion; });
  const legacy = await creative.getPlan(rejectDirectory, second.id);
  assert.equal(creative.planView(legacy).contentVersion, 1);
});

test("同一对话提交新计划：旧计划取消并留下可读的新旧替代关系", async () => {
  const directory = await initializedWorkspace("supersede");
  const first = await creative.createPlanV2(directory, multiShotInput(), "supersede.jsonl", crypto.randomUUID());
  const second = await creative.createPlanV2(directory, multiShotInput(), "supersede.jsonl", crypto.randomUUID());

  const firstAfter = await creative.getPlan(directory, first.id);
  assert.equal(firstAfter.status, "cancelled");
  assert.equal(firstAfter.supersededBy, second.id);
  assert.equal(second.supersedes?.[0], first.id);
  const firstView = creative.planView(firstAfter);
  assert.equal(firstView.supersededBy, second.id);
  assert.equal(firstView.status, "cancelled");
  assert.deepEqual(creative.planView(second).supersedes, [first.id]);
  // 旧计划已取消，不能执行。
  await assert.rejects(() => creative.runPlanV2(directory, first.id, crypto.randomUUID()), { status: 403 });

  // 再提交第三份：第二份被替代，第一份的替代关系不被覆盖。
  const third = await creative.createPlanV2(directory, multiShotInput(), "supersede.jsonl", crypto.randomUUID());
  const secondAfter = await creative.getPlan(directory, second.id);
  assert.equal(secondAfter.status, "cancelled");
  assert.equal(secondAfter.supersededBy, third.id);
  assert.equal(third.supersedes?.[0], second.id);
  assert.equal((await creative.getPlan(directory, first.id)).supersededBy, second.id);

  // 已确认（approved）的旧计划同样会被新计划取消。
  const fourth = await creative.createPlanV2(directory, multiShotInput(), "approved-session.jsonl", crypto.randomUUID());
  const approvedFourth = await creative.confirmPlan(directory, fourth.id, { revision: fourth.revision, decision: "approve" });
  assert.equal(approvedFourth.status, "approved");
  const fifth = await creative.createPlanV2(directory, multiShotInput(), "approved-session.jsonl", crypto.randomUUID());
  const fourthAfter = await creative.getPlan(directory, fourth.id);
  assert.equal(fourthAfter.status, "cancelled");
  assert.equal(fourthAfter.supersededBy, fifth.id);
  assert.equal(fifth.supersedes?.[0], fourth.id);

  // 旧记录缺省替代字段时照常读取。
  await rewritePlan(directory, third.id, value => { delete value.supersedes; });
  const legacy = await creative.getPlan(directory, third.id);
  assert.equal(legacy.supersedes, undefined);
  assert.equal(legacy.supersededBy, undefined);
});

test("已经执行完成的计划不会因为之后提交新计划被描述为未执行", async () => {
  const directory = await initializedWorkspace("executed");
  const plan = await creative.createPlanV2(directory, multiShotInput(), "executed.jsonl", crypto.randomUUID());
  await creative.confirmPlan(directory, plan.id, { revision: plan.revision, decision: "approve" });
  const completed = await isolatedMediaCatalog.run(mockCatalog().catalog, () => creative.runPlanV2(directory, plan.id, crypto.randomUUID()));
  assert.equal(completed.status, "completed");

  // 已执行完成后同一对话再次提交修改计划：只改故事，避免与已写入镜头的 order 冲突。
  const next = await creative.createPlanV2(directory, {
    title: "后续修改计划",
    goal: "只调整故事",
    userRequest: "把故事改一下",
    steps: [{ key: "story", action: "writeStory", title: "改故事", description: "更新故事", story: { synopsis: "新的简介" } }],
  }, "executed.jsonl", crypto.randomUUID());
  const oldAfter = await creative.getPlan(directory, plan.id);
  assert.equal(oldAfter.status, "completed");
  assert.equal(oldAfter.supersededBy, undefined);
  assert.equal(next.supersedes, undefined);
  assert.ok(oldAfter.steps.every(step => step.state === "succeeded"));
});

test("受控内测真实图片步骤不再被能力策略阻止：发往已配置端点并如实记录供应商失败", async () => {
  setModelExecutionMode("controlledBeta");
  const now = 1_800_003_000_000;
  // 只用回环端点：真实媒体能力已开放，但测试绝不访问外部网络。
  let requests = 0;
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch() {
      requests++;
      return Response.json({ code: 500, message: "loopback media endpoint rejected" }, { status: 500 });
    },
  });
  try {
    const snapshot = {
      revision: 1,
      schemaVersion: 2,
      writeEpoch: 1,
      catalog: {
        connections: [{
          id: "eVideoM2RealMedia",
          name: "真实媒体测试连接",
          protocolId: "kling-video",
          endpoint: `http://127.0.0.1:${server.port}`,
          enabled: true,
          config: { timeout: 5, retries: 0, headers: [] },
          createdAt: now,
          updatedAt: now,
        }],
        models: [{
          id: "kling-image-4.0", connectionId: "eVideoM2RealMedia", remoteModelId: "kling-4.0", displayName: "Kling Image 4.0",
          enabled: true, capabilities: [{ id: "image", profile: { id: "klingImage4", version: 1 } }], createdAt: now, updatedAt: now,
        }],
        defaults: {},
      },
      credentialRefs: { eVideoM2RealMedia: "stored" },
      credentialStatus: { eVideoM2RealMedia: "stored" },
      compatibility: { catalogReadOnly: false, unavailable: [] },
      buildScope: "production",
    };
    setLocalModelCatalogHost({ read: () => snapshot as any, readSecret: () => "kling-test-key" });

    const directory = await initializedWorkspace("policy-open");
    const plan = await creative.createPlanV2(directory, {
      title: "真实图片计划",
      goal: "包含一个真实图片步骤",
      userRequest: "用 Kling 生成一张图片",
      steps: [
        { key: "story", action: "writeStory", title: "写故事", description: "创建故事", story: { title: "纸船", synopsis: "雨夜" } },
        {
          key: "img", action: "generateImage", dependsOn: ["story"], title: "镜头图片", description: "生成图片",
          request: { providerId: "eVideoM2RealMedia", modelId: "kling-image-4.0", prompt: "雨夜纸船", ratio: "16:9" },
        },
      ],
    }, "policy-open.jsonl", crypto.randomUUID());
    await creative.confirmPlan(directory, plan.id, { revision: plan.revision, decision: "approve" });
    await creative.runPlanV2(directory, plan.id, crypto.randomUUID());
    let finished = await creative.getPlan(directory, plan.id);
    for (let attempt = 0; attempt < 150 && finished.steps.find(step => step.key === "img")?.state === "running"; attempt++) {
      await Bun.sleep(20);
      finished = await creative.getPlan(directory, plan.id);
    }
    assert.equal(finished.status, "failed");
    const imgStep = finished.steps.find(step => step.key === "img")!;
    assert.ok(["failed", "unknown"].includes(imgStep.state), imgStep.state);
    assert.ok(imgStep.error && !imgStep.error.includes("尚未开放"), imgStep.error);
    assert.ok(requests >= 1, String(requests));

    const view = creative.planView(finished);
    assert.notEqual(view.steps.find(step => step.action === "generateImage")!.blockedByPolicy, true);
    assert.equal(view.steps.find(step => step.action === "writeStory")!.blockedByPolicy, undefined);
    assert.equal(view.steps.find(step => step.action === "writeStory")!.state, "succeeded");

    // 真实能力开放后，媒体任务记录会正常落盘（不再在落盘前被策略拦截）。
    const taskDirectory = join(dataDirectory, "mediaTasks", `workspace${workspaceKey(directory)}`);
    const entries = await readdir(taskDirectory).catch(() => [] as string[]);
    assert.equal(entries.length, 1);
  } finally {
    await server.stop(true);
  }
});

test("Image/Video 默认模型候选：桌面渲染进程同步受控内测判定后才包含本机合成默认值", async () => {
  const now = 1_800_004_000_000;
  const catalog = {
    connections: [{
      id: "eVideoSyntheticLoopback", name: "本机合成模型", protocolId: "openai-completions",
      endpoint: "http://127.0.0.1:18448/v1", enabled: true,
      config: { timeout: 60, retries: 0, headers: [], organization: "" }, createdAt: now, updatedAt: now,
    }],
    models: [
      {
        id: "eVideoSyntheticImage", connectionId: "eVideoSyntheticLoopback", remoteModelId: "eVideoSyntheticImage",
        displayName: "本机合成图片", enabled: true, capabilities: [{ id: "image", profile: { id: "loopbackImage", version: 1 } }], createdAt: now, updatedAt: now,
      },
      {
        id: "eVideoSyntheticVideo", connectionId: "eVideoSyntheticLoopback", remoteModelId: "eVideoSyntheticVideo",
        displayName: "本机合成视频", enabled: true, capabilities: [{ id: "video", profile: { id: "loopbackVideo", version: 1 } }], createdAt: now, updatedAt: now,
      },
    ],
    defaults: {
      image: { connectionId: "eVideoSyntheticLoopback", modelId: "eVideoSyntheticImage" },
      video: { connectionId: "eVideoSyntheticLoopback", modelId: "eVideoSyntheticVideo" },
    },
  } as any;

  // 渲染进程默认处于标准模式：桌面快照的 buildScope 是 production，本机合成适配器不在 production 范围内，
  // 于是「默认模型」候选为空、已配置的默认值显示为“当前未配置默认模型”。
  assert.deepEqual(defaultCandidates(catalog, "image", "production"), []);
  assert.equal(isDefaultReferenceEligible(catalog, "image", catalog.defaults.image, "production"), false);

  // 桌面宿主在受控内测下放行本机合成适配器；渲染进程同步同一判定后候选与默认值一致。
  setModelExecutionMode("controlledBeta");
  const options = defaultCandidates(catalog, "image", "production");
  assert.equal(options.length, 1);
  assert.equal(options[0]!.executionKind, "synthetic");
  assert.equal(options[0]!.reference.modelId, "eVideoSyntheticImage");
  assert.equal(isDefaultReferenceEligible(catalog, "image", catalog.defaults.image, "production"), true);
  assert.equal(defaultCandidates(catalog, "video", "production")[0]?.reference.modelId, "eVideoSyntheticVideo");
  // 真实图片/视频已在受控内测开放；没有真实适配器的转写能力仍被拒绝。
  assert.doesNotThrow(() => assertModelExecutionAllowed({ executionKind: "real", capabilityId: "image" }));
  assert.throws(() => assertModelExecutionAllowed({ executionKind: "real", capabilityId: "transcription" }), /尚未开放此真实模型能力/);
});
