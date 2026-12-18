import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = await mkdtemp(join(tmpdir(), "evideo-creative-plan-v2-test-"));
const dataDirectory = join(root, "data");
await mkdir(dataDirectory, { recursive: true });
process.env.TOONFLOW_DATA_DIR = dataDirectory;

const project = await import("../toonflow/apps/server/src/utils/project/index.ts");
const creative = await import("../toonflow/apps/server/src/utils/creativeRuns.ts");
const { isolatedMediaCatalog } = await import("../toonflow/apps/server/src/utils/isolatedMediaCatalog.ts");

afterAll(async () => {
  if (!resolve(root).startsWith(`${resolve(tmpdir())}\\`)) throw new Error("测试清理路径越界");
  await rm(root, { recursive: true, force: true });
});

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nWQAAAAASUVORK5CYII=", "base64");
const mp4 = Buffer.from("00000018667479706d703432000000006d70343269736f6d", "hex");
let sequence = 0;

async function workspaceDir(label: string) {
  const directory = join(root, "workspaces", `${label}-${++sequence}`);
  await mkdir(directory, { recursive: true });
  return directory;
}

async function initializedWorkspace(label: string) {
  const directory = await workspaceDir(label);
  const record = await project.initializeProject(directory);
  return { directory, record };
}

function planFile(cwd: string, planId: string) {
  const key = process.platform === "win32" ? resolve(cwd).toLowerCase() : resolve(cwd);
  return join(dataDirectory, "creativeRuns", `workspace${createHash("sha256").update(key).digest("hex")}`, `plan${planId.replaceAll("-", "")}.json`);
}

async function rewritePlan(cwd: string, planId: string, change: (value: Record<string, any>) => void) {
  const file = planFile(cwd, planId);
  const value = JSON.parse(await readFile(file, "utf8"));
  change(value);
  await writeFile(file, JSON.stringify(value));
}

function taskFile(cwd: string, taskId: string) {
  const key = process.platform === "win32" ? resolve(cwd).toLowerCase() : resolve(cwd);
  return join(dataDirectory, "mediaTasks", `workspace${createHash("sha256").update(key).digest("hex")}`, `task${taskId.replaceAll("-", "")}.json`);
}

function multiShotInput(shotCount = 4) {
  const steps: Record<string, any>[] = [
    { key: "story", action: "writeStory", title: "写故事", description: "创建故事", story: { title: "纸船", synopsis: "雨夜里的纸船漂向石阶。", script: "第一场：雨夜。" } },
    { key: "hero", action: "writeCharacter", title: "主角", description: "创建主角", mode: "create", character: { name: "林夏", description: "撑伞的女孩" } },
    { key: "friend", action: "writeCharacter", title: "同伴", description: "创建同伴", mode: "create", character: { name: "阿远", description: "提灯的男孩" } },
    { key: "street", action: "writeScene", title: "雨夜街道", description: "创建场景", mode: "create", scene: { name: "雨夜街道", description: "湿漉漉的旧街" } },
    { key: "sea", action: "writeScene", title: "海边石阶", description: "创建场景", mode: "create", scene: { name: "海边石阶", description: "潮水拍岸" } },
  ];
  for (let i = 1; i <= shotCount; i++) {
    const sceneKey = i % 2 === 1 ? "street" : "sea";
    steps.push({
      key: `shot${i}`, action: "writeShot", mode: "create",
      dependsOn: ["story", "hero", "friend", "street", "sea"],
      title: `镜头 ${i}`, description: `创建第 ${i} 个镜头`,
      shot: { order: i, sceneRef: sceneKey, characterRefs: ["hero", "friend"], description: `第 ${i} 个镜头的画面` },
    });
    steps.push({
      key: `img${i}`, action: "generateImage", dependsOn: [`shot${i}`],
      title: `镜头 ${i} 图片`, description: `生成第 ${i} 个镜头图片`,
      request: { providerId: "loopback", modelId: "demo-image", prompt: `第 ${i} 个镜头图片`, ratio: "16:9" },
    });
    steps.push({
      key: `vid${i}`, action: "generateVideo", dependsOn: [`img${i}`],
      title: `镜头 ${i} 视频`, description: `生成第 ${i} 个镜头视频`,
      request: { providerId: "loopback", modelId: "demo-video", prompt: `第 ${i} 个镜头视频`, firstFrameFromStepKey: `img${i}`, duration: 5 },
    });
    steps.push({
      key: `adopt${i}`, action: "adoptMedia", dependsOn: [`vid${i}`, `shot${i}`],
      title: `采用镜头 ${i} 视频`, description: `登记第 ${i} 个镜头成片素材`,
      sourceStepKey: `vid${i}`, shotRef: `shot${i}`,
    });
  }
  return { title: "纸船 · 多镜头", goal: "一个包含多镜头的短片", userRequest: "拍一个雨夜纸船的多镜头短片", steps };
}

function mockCatalog(options: { onImage?: (call: number) => void; onVideo?: (call: number, request: any) => void } = {}) {
  const calls = { image: 0, video: 0 };
  const videoRequests: any[] = [];
  const catalog = {
    models: [],
    resolve(request: any, type: "image" | "video") {
      if (type === "image") {
        return {
          generateImage: async () => {
            calls.image++;
            options.onImage?.(calls.image);
            return [{ type: "base64" as const, mediaType: "image" as const, data: png.toString("base64"), mimeType: "image/png" }];
          },
        };
      }
      return {
        generateVideo: async () => {
          calls.video++;
          videoRequests.push(request);
          options.onVideo?.(calls.video, request);
          return [{ type: "base64" as const, mediaType: "video" as const, data: mp4.toString("base64"), mimeType: "video/mp4" }];
        },
      };
    },
  };
  return { calls, videoRequests, catalog };
}

test("局部工程更新遵循 baseRevision、领域前置条件与稳定 ID", async () => {
  const { directory } = await initializedWorkspace("patch");
  let result = await project.patchProject(directory, 1, { story: { title: "旧标题", synopsis: "原始简介" } });
  assert.equal(result.changed, true);
  assert.equal(result.project.revision, 2);
  assert.equal(result.project.story.title, "旧标题");

  result = await project.patchProject(directory, 2, { story: { title: "新标题", expected: { title: "旧标题" } } });
  assert.equal(result.project.story.title, "新标题");
  assert.equal(result.project.story.synopsis, "原始简介");

  await assert.rejects(
    () => project.patchProject(directory, 3, { story: { title: "覆盖", expected: { title: "旧标题" } } }),
    (error: any) => error.code === "PROJECT_ENTITY_CONFLICT",
  );
  await assert.rejects(
    () => project.patchProject(directory, 1, { story: { title: "旧版本写入" } }),
    (error: any) => error.code === "PROJECT_REVISION_CONFLICT",
  );

  const characterId = crypto.randomUUID();
  const created = await project.patchProject(directory, 3, {
    characters: [{ id: characterId, mode: "create", change: { name: "林夏", description: "撑伞的女孩" } }],
  });
  assert.equal(created.project.revision, 4);
  const again = await project.patchProject(directory, 4, {
    characters: [{ id: characterId, mode: "create", change: { name: "林夏", description: "撑伞的女孩" } }],
  });
  assert.equal(again.changed, false);
  assert.equal(again.project.revision, 4);
  await assert.rejects(
    () => project.patchProject(directory, 4, { characters: [{ id: characterId, mode: "create", change: { name: "另一个人" } }] }),
    (error: any) => error.code === "PROJECT_ENTITY_CONFLICT",
  );

  const before = await readFile(join(directory, "project.json"), "utf8");
  await assert.rejects(
    () => project.patchProject(directory, 4, {
      shots: [{ id: crypto.randomUUID(), mode: "create", change: { order: 1, sceneId: crypto.randomUUID() } }],
    }),
    (error: any) => error.code === "PROJECT_PATCH_INVALID",
  );
  assert.equal(await readFile(join(directory, "project.json"), "utf8"), before);
});

test("同一 baseRevision 的并发写入最多一个成功，用户修改不会被旧快照覆盖", async () => {
  const { directory } = await initializedWorkspace("concurrent");
  const results = await Promise.allSettled([
    project.patchProject(directory, 1, { story: { title: "写入 A" } }),
    project.patchProject(directory, 1, { story: { title: "写入 B" } }),
  ]);
  const fulfilled = results.filter(item => item.status === "fulfilled");
  const rejected = results.filter(item => item.status === "rejected");
  assert.equal(fulfilled.length, 1);
  assert.equal(rejected.length, 1);
  assert.equal((rejected[0] as PromiseRejectedResult).reason.code, "PROJECT_REVISION_CONFLICT");
  const state = await project.getProjectState(directory);
  assert.ok(state.initialized);
  assert.equal(state.project!.revision, 2);
  assert.ok(["写入 A", "写入 B"].includes(state.project!.story.title));
});

test("createPlanV2 要求已初始化工程并校验缺失依赖、循环依赖、稳定引用与依赖闭包", async () => {
  const legacy = await workspaceDir("v2-legacy");
  await assert.rejects(
    () => creative.createPlanV2(legacy, multiShotInput(1), "legacy.jsonl", crypto.randomUUID()),
    (error: any) => error.status === 409 && error.code === "PROJECT_NOT_INITIALIZED",
  );
  assert.equal((await project.getProjectState(legacy)).initialized, false);

  const { directory, record } = await initializedWorkspace("v2-validate");
  const valid = await creative.createPlanV2(directory, multiShotInput(4), "valid.jsonl", crypto.randomUUID());
  assert.equal(valid.version, 2);
  assert.equal(valid.steps.length, 21);
  assert.equal(valid.projectId, record.id);
  assert.equal(valid.projectRevision, 1);
  assert.equal(new Set(valid.steps.map(step => step.id)).size, 21);
  assert.equal(new Set(valid.steps.map(step => step.key)).size, 21);
  assert.ok(valid.steps.every(step => step.state === "pending"));
  const byId = new Map(valid.steps.map(step => [step.id, step]));
  for (const step of valid.steps) {
    for (const dependency of step.dependsOn) assert.ok(byId.has(dependency));
  }
  const view = creative.planView(valid);
  assert.equal(view.version, 2);
  assert.equal(view.projectId, record.id);
  assert.equal(view.steps[0]!.key, "story");
  assert.ok(view.steps.some(step => step.action === "writeShot" && step.input.mode === "create"));
  assert.ok(view.steps.some(step => step.action === "adoptMedia" && step.input.sourceStepId));

  const missing = multiShotInput(1);
  missing.steps[0].dependsOn = ["not-a-step"];
  await assert.rejects(() => creative.createPlanV2(directory, missing, undefined, crypto.randomUUID()),
    (error: any) => error.status === 400 && /不存在的步骤/.test(error.message));

  await assert.rejects(() => creative.createPlanV2(directory, {
    title: "循环依赖", goal: "必须拒绝",
    steps: [
      { key: "a", action: "writeScene", title: "a", description: "a", mode: "create", scene: { name: "A" }, dependsOn: ["b"] },
      { key: "b", action: "writeScene", title: "b", description: "b", mode: "create", scene: { name: "B" }, dependsOn: ["a"] },
    ],
  }, undefined, crypto.randomUUID()), (error: any) => error.status === 400 && /循环/.test(error.message));

  const missingDependency = multiShotInput(1);
  const shot = missingDependency.steps.find(step => step.key === "shot1");
  shot.dependsOn = ["story", "hero", "friend", "street", "sea"].filter(key => key !== "street");
  await assert.rejects(() => creative.createPlanV2(directory, missingDependency, undefined, crypto.randomUUID()),
    (error: any) => error.status === 400 && /dependsOn/.test(error.message));

  const badFrame = multiShotInput(1);
  badFrame.steps.find(step => step.key === "vid1").dependsOn = [];
  await assert.rejects(() => creative.createPlanV2(directory, badFrame, undefined, crypto.randomUUID()),
    (error: any) => error.status === 400 && /dependsOn/.test(error.message));

  const badRef = multiShotInput(1);
  badRef.steps.find(step => step.key === "shot1").shot.sceneRef = "hero";
  await assert.rejects(() => creative.createPlanV2(directory, badRef, undefined, crypto.randomUUID()),
    (error: any) => error.status === 400 && /writeScene/.test(error.message));
});

test("createPlanV2 拒绝同一计划内新建镜头的 order 冲突，不产生可审批计划", async () => {
  const { directory } = await initializedWorkspace("v2-plan-order-conflict");
  const before = await creative.listPlans(directory);
  await assert.rejects(() => creative.createPlanV2(directory, {
    title: "计划内镜头顺序冲突",
    goal: "必须在创建阶段被拒绝",
    steps: [
      {
        key: "shotA", action: "writeShot", mode: "create",
        title: "镜头 A", description: "第一个新建镜头",
        shot: { order: 1, description: "镜头 A" },
      },
      {
        key: "shotB", action: "writeShot", mode: "create",
        title: "镜头 B", description: "与镜头 A 同序的新建镜头",
        shot: { order: 1, description: "镜头 B" },
      },
    ],
  }, "plan-order-conflict.jsonl", crypto.randomUUID()),
  (error: any) => error.status === 400 && error.code === "SHOT_ORDER_CONFLICT" && /order 1/.test(error.message) && /shotA/.test(error.message));
  assert.equal((await creative.listPlans(directory)).length, before.length);
});

test("createPlanV2 拒绝与工程已有镜头 order 冲突，且不修改 project.json", async () => {
  const { directory } = await initializedWorkspace("v2-existing-order-conflict");
  const existingShotId = crypto.randomUUID();
  await project.patchProject(directory, 1, {
    shots: [{ id: existingShotId, mode: "create", change: { order: 1, description: "工程已有镜头" } }],
  });
  const projectBefore = await readFile(join(directory, "project.json"), "utf8");
  const plansBefore = await creative.listPlans(directory);

  await assert.rejects(() => creative.createPlanV2(directory, {
    title: "与工程已有镜头顺序冲突",
    goal: "必须在创建阶段被拒绝",
    steps: [{
      key: "newshot", action: "writeShot", mode: "create",
      title: "新建镜头", description: "与已有镜头同序",
      shot: { order: 1, description: "冲突镜头" },
    }],
  }, "existing-order-conflict.jsonl", crypto.randomUUID()),
  (error: any) => error.status === 409 && error.code === "SHOT_ORDER_CONFLICT" && /order 1/.test(error.message));
  assert.equal(await readFile(join(directory, "project.json"), "utf8"), projectBefore);
  assert.equal((await creative.listPlans(directory)).length, plansBefore.length);

  // 非冲突 order 仍可正常创建；稳定 ID、key 与依赖机制不变。
  const valid = await creative.createPlanV2(directory, {
    title: "无冲突镜头", goal: "可以创建",
    steps: [{
      key: "newshot", action: "writeShot", mode: "create",
      title: "新建镜头", description: "使用空闲 order",
      shot: { order: 2, description: "无冲突镜头" },
    }],
  }, "existing-order-valid.jsonl", crypto.randomUUID());
  assert.equal(valid.steps.length, 1);
  assert.equal(valid.steps[0]!.key, "newshot");
  assert.equal((await creative.listPlans(directory)).some(item => item.id === valid.id), true);
});

test("createPlanV2 拒绝更新镜头到工程中已被其他镜头占用的 order", async () => {
  const { directory } = await initializedWorkspace("v2-update-order-conflict");
  const firstShotId = crypto.randomUUID();
  const secondShotId = crypto.randomUUID();
  await project.patchProject(directory, 1, {
    shots: [
      { id: firstShotId, mode: "create", change: { order: 1, description: "镜头一" } },
      { id: secondShotId, mode: "create", change: { order: 2, description: "镜头二" } },
    ],
  });
  const projectBefore = await readFile(join(directory, "project.json"), "utf8");
  await assert.rejects(() => creative.createPlanV2(directory, {
    title: "更新镜头顺序冲突", goal: "必须在创建阶段被拒绝",
    steps: [{
      key: "updateshot", action: "writeShot", mode: "update", targetId: secondShotId,
      title: "更新镜头二", description: "改成已占用的 order 1",
      shot: { order: 1 },
    }],
  }, "update-order-conflict.jsonl", crypto.randomUUID()),
  (error: any) => error.status === 409 && error.code === "SHOT_ORDER_CONFLICT");
  assert.equal(await readFile(join(directory, "project.json"), "utf8"), projectBefore);
});

test("未知计划版本明确报错，不静默改写旧记录", async () => {
  const { directory } = await initializedWorkspace("version");
  const plan = await creative.createPlanV2(directory, multiShotInput(1), undefined, crypto.randomUUID());
  await rewritePlan(directory, plan.id, value => { value.version = 99; });
  const before = await readFile(planFile(directory, plan.id), "utf8");
  await assert.rejects(() => creative.getPlan(directory, plan.id),
    (error: any) => error.status === 422 && error.code === "CREATIVE_PLAN_VERSION_UNSUPPORTED" && /99/.test(error.message));
  assert.equal(await readFile(planFile(directory, plan.id), "utf8"), before);
});

test("未批准计划不能执行，重复确认被拒绝，批准后篡改与依赖未完成均被拒绝", async () => {
  const { directory } = await initializedWorkspace("approval");
  const plan = await creative.createPlanV2(directory, multiShotInput(1), "approval.jsonl", crypto.randomUUID());
  const imgStep = plan.steps.find(step => step.key === "img1")!;
  await assert.rejects(() => creative.executePlanStepV2(directory, plan.id, imgStep.id, crypto.randomUUID()), { status: 403 });
  await assert.rejects(() => creative.runPlanV2(directory, plan.id, crypto.randomUUID()), { status: 403 });
  await assert.rejects(() => creative.confirmPlan(directory, plan.id, { revision: plan.revision + 9, decision: "approve" }), { status: 409 });

  const edited = await creative.savePlanEdits(directory, plan.id, {
    revision: plan.revision,
    title: "修改后的计划",
    goal: "修改后的目标",
    steps: plan.steps.map(step => ({ id: step.id, title: step.title, description: step.description })),
  });
  assert.equal(edited.revision, plan.revision + 1);
  const approved = await creative.confirmPlan(directory, plan.id, { revision: edited.revision, decision: "approve" });
  assert.equal(approved.status, "approved");
  await assert.rejects(() => creative.confirmPlan(directory, plan.id, { revision: approved.revision, decision: "approve" }), { status: 409 });
  await assert.rejects(() => creative.savePlanEdits(directory, plan.id, {
    revision: approved.revision, title: "批准后修改", goal: "不允许",
    steps: approved.steps.map(step => ({ id: step.id, title: step.title, description: step.description })),
  }), { status: 409 });
  await assert.rejects(() => creative.beginStep(directory, plan.id, imgStep.id, crypto.randomUUID()),
    (error: any) => error.status === 409 && error.code === "CREATIVE_DEPENDENCY_PENDING");

  await rewritePlan(directory, plan.id, value => { value.steps[0].story.title = "批准后被篡改"; });
  await assert.rejects(() => creative.beginStep(directory, plan.id, approved.steps[0]!.id, crypto.randomUUID()),
    (error: any) => error.status === 409 && /批准记录不一致/.test(error.message));
});

test("4 镜头多镜头计划闭环（Mock 适配器）：工程写入、mediaTasks、adoption 与素材引用", async () => {
  const { directory, record } = await initializedWorkspace("loop");
  const plan = await creative.createPlanV2(directory, multiShotInput(4), "loop.jsonl", crypto.randomUUID());
  await creative.confirmPlan(directory, plan.id, { revision: plan.revision, decision: "approve" });
  const mock = mockCatalog();
  const completed = await isolatedMediaCatalog.run(mock.catalog, () => creative.runPlanV2(directory, plan.id, crypto.randomUUID()));
  assert.equal(completed.version, 2);
  assert.equal(completed.status, "completed");
  assert.ok(completed.steps.every(step => step.state === "succeeded"));
  assert.equal(mock.calls.image, 4);
  assert.equal(mock.calls.video, 4);
  assert.equal(mock.videoRequests.length, 4);
  assert.ok(mock.videoRequests.every(request => request.firstFrame?.path && request.firstFrame.mimeType === "image/png"));

  const state = await project.getProjectState(directory);
  assert.ok(state.initialized);
  const saved = state.project!;
  assert.equal(saved.id, record.id);
  assert.equal(saved.story.title, "纸船");
  assert.equal(saved.characters.length, 2);
  assert.equal(saved.scenes.length, 2);
  assert.equal(saved.shots.length, 4);
  assert.equal(saved.assets.length, 4);
  const refs = completed.resolvedRefs!;
  const heroId = refs.hero!.id;
  const friendId = refs.friend!.id;
  const streetId = refs.street!.id;
  const seaId = refs.sea!.id;
  assert.ok(saved.characters.some(item => item.id === heroId && item.name === "林夏"));
  assert.ok(saved.scenes.some(item => item.id === streetId && item.name === "雨夜街道"));
  for (let i = 1; i <= 4; i++) {
    const shotStep = completed.steps.find(step => step.key === `shot${i}`) as any;
    const savedShot = saved.shots.find(item => item.id === refs[`shot${i}`]!.id);
    assert.ok(savedShot);
    assert.equal(savedShot!.id, shotStep.targetId);
    assert.equal(savedShot!.order, i);
    assert.equal(savedShot!.sceneId, i % 2 === 1 ? streetId : seaId);
    assert.deepEqual(savedShot!.characterIds, [heroId, friendId]);
    assert.equal(savedShot!.outputAssetIds.length, 1);
    const assetId = savedShot!.outputAssetIds[0]!;
    assert.equal(assetId, refs[`adopt${i}`]!.id);
    const asset = saved.assets.find(item => item.id === assetId);
    assert.ok(asset);
    assert.equal(asset!.kind, "video");
    assert.equal(asset!.origin, "original");
    assert.match(asset!.sha256 ?? "", /^[a-f0-9]{64}$/);
    assert.ok(savedShot!.outputAssetIds.every(id => saved.assets.some(item => item.id === id)));
  }
  const taskIds = completed.steps.filter(step => step.action === "generateImage" || step.action === "generateVideo").map(step => step.taskId!);
  assert.equal(taskIds.length, 8);
  for (const taskId of taskIds) {
    const task = JSON.parse(await readFile(taskFile(directory, taskId), "utf8"));
    assert.equal(task.state, "succeeded");
    assert.equal(task.taskId, taskId);
  }

  const callsBefore = { ...mock.calls };
  const again = await isolatedMediaCatalog.run(mock.catalog, () => creative.runPlanV2(directory, plan.id, crypto.randomUUID()));
  assert.equal(again.status, "completed");
  assert.deepEqual(mock.calls, callsBefore);
  const revisionAfter = (await project.getProjectState(directory)).project!.revision;
  assert.equal(revisionAfter, 14); // 初始 1 + 5 个写入步骤 + 4 个镜头写入 + 4 次 adoption
});

test("中断后继续不会重复执行已成功步骤；已提交任务但步骤未落盘时可回读结果", async () => {
  const { directory } = await initializedWorkspace("resume");
  const plan = await creative.createPlanV2(directory, multiShotInput(1), "resume.jsonl", crypto.randomUUID());
  await creative.confirmPlan(directory, plan.id, { revision: plan.revision, decision: "approve" });
  const mock = mockCatalog();
  const partial = await isolatedMediaCatalog.run(mock.catalog, () =>
    creative.runPlanV2(directory, plan.id, crypto.randomUUID(), { maxSteps: 7 }));
  assert.equal(partial.version, 2);
  assert.equal(partial.status, "running");
  assert.equal(partial.steps.filter(step => step.state === "succeeded").length, 7);
  assert.equal(mock.calls.image, 1);
  assert.equal(mock.calls.video, 0);

  const resumed = await isolatedMediaCatalog.run(mock.catalog, () => creative.runPlanV2(directory, plan.id, crypto.randomUUID()));
  assert.equal(resumed.status, "completed");
  assert.equal(mock.calls.image, 1);
  assert.equal(mock.calls.video, 1);

  // 模拟：媒体任务已成功提交并写入 mediaTasks，但本地计划步骤状态尚未落盘为 succeeded。
  const videoStep = resumed.steps.find(step => step.key === "vid1")!;
  await rewritePlan(directory, plan.id, value => {
    value.status = "running";
    const step = value.steps.find((item: any) => item.id === videoStep.id);
    step.state = "running";
    step.artifacts = [];
  });
  const recovered = await creative.getPlan(directory, plan.id);
  const recoveredVideo = recovered.steps.find(step => step.id === videoStep.id)!;
  assert.equal(recoveredVideo.state, "succeeded");
  assert.equal(recoveredVideo.artifacts.length, 1);
  assert.equal(recovered.status, "completed");
  assert.equal(mock.calls.video, 1);
});

test("真正的步骤结果持久化失败不会被误报为业务成功，且运行标记会被清理", async () => {
  const { directory } = await initializedWorkspace("persist-failure");
  const plan = await creative.createPlanV2(directory, {
    title: "结果持久化失败",
    goal: "验证结果持久化异常不会被误判为普通失败或成功",
    steps: [{
      key: "img", action: "generateImage",
      title: "生成图片", description: "合成图片步骤",
      request: { providerId: "loopback", modelId: "demo-image", prompt: "synthetic" },
    }],
  }, "persist-failure.jsonl", crypto.randomUUID());
  await creative.confirmPlan(directory, plan.id, { revision: plan.revision, decision: "approve" });
  const stepId = plan.steps[0]!.id;
  const file = planFile(directory, plan.id);
  let persistedBeforeFailure = "";
  let generated = 0;
  const catalog = {
    models: [],
    resolve(_request: any, type: "image" | "video") {
      if (type !== "image") throw new Error("不应生成视频");
      return {
        generateImage: async () => {
          generated++;
          // 媒体已实际生成后，让步骤结果写入计划记录失败：把计划文件临时替换为目录。
          persistedBeforeFailure = await readFile(file, "utf8");
          await rm(file);
          await mkdir(file);
          return [{ type: "base64" as const, mediaType: "image" as const, data: png.toString("base64"), mimeType: "image/png" }];
        },
      };
    },
  };

  let failure: any;
  try {
    await isolatedMediaCatalog.run(catalog, () => creative.executePlanStepV2(directory, plan.id, stepId, crypto.randomUUID()));
    assert.fail("真正的结果持久化失败应当抛出明确错误");
  } catch (error) {
    failure = error;
  }
  assert.equal(failure?.code, "CREATIVE_STEP_RESULT_PERSIST_FAILED");
  assert.match(failure?.message ?? "", /操作已经执行，但执行结果未能写入记录/);
  assert.ok(failure?.cause !== undefined);

  const persisted = JSON.parse(persistedBeforeFailure);
  assert.equal(persisted.status, "running");
  assert.equal(persisted.steps[0].state, "running");
  assert.equal(persisted.steps[0].result, undefined);
  assert.equal(persisted.steps[0].artifacts.length, 0);

  // 恢复被测试人为替换的计划文件；刷新后应通过原 mediaTasks 回读真实结果，且不重复生成。
  await rm(file, { recursive: true, force: true });
  await writeFile(file, persistedBeforeFailure);
  const recovered = await isolatedMediaCatalog.run(catalog, () => creative.getPlan(directory, plan.id));
  const recoveredStep = recovered.steps.find(step => step.id === stepId)!;
  assert.equal(recoveredStep.state, "succeeded");
  assert.equal(recoveredStep.artifacts.length, 1);
  assert.equal(recovered.status, "completed");
  assert.equal(generated, 1);
});

test("v2 unknown 媒体任务仍只查询原 mediaTasks，不自动提交", async () => {
  const { directory } = await initializedWorkspace("v2-unknown");
  const plan = await creative.createPlanV2(directory, {
    title: "未知媒体任务",
    goal: "验证 v2 unknown 恢复路径",
    steps: [{
      key: "img", action: "generateImage",
      title: "生成图片", description: "合成图片步骤",
      request: { providerId: "loopback", modelId: "demo-image", prompt: "synthetic" },
    }],
  }, "v2-unknown.jsonl", crypto.randomUUID());
  await creative.confirmPlan(directory, plan.id, { revision: plan.revision, decision: "approve" });
  const stepId = plan.steps[0]!.id;
  const taskId = crypto.randomUUID();
  const now = Date.now();
  const cwd = process.platform === "win32" ? resolve(directory).toLowerCase() : resolve(directory);
  const taskDirectory = join(dataDirectory, "mediaTasks", `workspace${createHash("sha256").update(cwd).digest("hex")}`);
  await mkdir(taskDirectory, { recursive: true });
  await writeFile(join(taskDirectory, `task${taskId.replaceAll("-", "")}.json`), JSON.stringify({
    version: 1, taskId, cwd: resolve(directory), mediaType: "image",
    request: { providerId: "loopback", modelId: "demo-image", prompt: "synthetic" },
    state: "unknown", createdAt: now, updatedAt: now, checkpoint: {},
    result: { code: 409, data: null, message: "original task unknown" },
  }));
  await rewritePlan(directory, plan.id, value => {
    value.status = "failed";
    const step = value.steps.find((item: any) => item.id === stepId);
    step.state = "unknown";
    step.taskId = taskId;
  });
  const mock = mockCatalog();
  const recovered = await isolatedMediaCatalog.run(mock.catalog, () => creative.getPlan(directory, plan.id));
  const step = recovered.steps.find(item => item.id === stepId)!;
  assert.equal(step.state, "unknown");
  assert.equal(step.taskId, taskId);
  assert.equal(step.error, "original task unknown");
  assert.equal(mock.calls.image, 0);
  assert.equal(mock.calls.video, 0);
});

test("已中断且无任务凭据的媒体步骤被标记 interrupted，依赖步骤 blocked，不自动重提", async () => {
  const { directory } = await initializedWorkspace("interrupted");
  const plan = await creative.createPlanV2(directory, multiShotInput(1), "interrupted.jsonl", crypto.randomUUID());
  await creative.confirmPlan(directory, plan.id, { revision: plan.revision, decision: "approve" });
  const img = plan.steps.find(step => step.key === "img1")!;
  await rewritePlan(directory, plan.id, value => {
    value.status = "running";
    const step = value.steps.find((item: any) => item.id === img.id);
    step.state = "running";
    // taskId 仍为计划创建时预分配的稳定 ID；对应 mediaTasks 文件不存在（提交前进程中断）。
  });
  const mock = mockCatalog();
  const recovered = await isolatedMediaCatalog.run(mock.catalog, async () => {
    const before = await creative.getPlan(directory, plan.id);
    const after = await creative.runPlanV2(directory, plan.id, crypto.randomUUID());
    return { before, after };
  });
  assert.equal(mock.calls.image, 0);
  assert.equal(mock.calls.video, 0);
  const byKey = new Map(recovered.after.steps.map(step => [step.key, step]));
  assert.equal(byKey.get("img1")!.state, "interrupted");
  assert.match(byKey.get("img1")!.error ?? "", /生成任务不存在/);
  assert.equal(byKey.get("vid1")!.state, "blocked");
  assert.equal(byKey.get("adopt1")!.state, "blocked");
  assert.equal(recovered.after.status, "failed");
  // 其余不依赖失败步骤的写入步骤仍继续完成
  assert.equal(byKey.get("story")!.state, "succeeded");
  assert.equal(byKey.get("shot1")!.state, "succeeded");
});

test("部分镜头失败不丢失其他镜头成果，失败镜头依赖步骤被 blocked", async () => {
  const { directory } = await initializedWorkspace("partial");
  const plan = await creative.createPlanV2(directory, multiShotInput(3), "partial.jsonl", crypto.randomUUID());
  await creative.confirmPlan(directory, plan.id, { revision: plan.revision, decision: "approve" });
  const mock = mockCatalog({
    onImage(call) {
      if (call === 2) throw Object.assign(new Error("模拟第 2 个镜头图片生成失败"), { code: "MEDIA_TASK_FAILED" });
    },
  });
  const result = await isolatedMediaCatalog.run(mock.catalog, () => creative.runPlanV2(directory, plan.id, crypto.randomUUID()));
  const byKey = new Map(result.steps.map(step => [step.key, step]));
  assert.equal(byKey.get("img2")!.state, "failed");
  assert.match(byKey.get("img2")!.error ?? "", /模拟第 2 个镜头图片生成失败/);
  assert.equal(byKey.get("vid2")!.state, "blocked");
  assert.equal(byKey.get("adopt2")!.state, "blocked");
  for (const index of [1, 3]) {
    assert.equal(byKey.get(`img${index}`)!.state, "succeeded");
    assert.equal(byKey.get(`vid${index}`)!.state, "succeeded");
    assert.equal(byKey.get(`adopt${index}`)!.state, "succeeded");
  }
  assert.equal(result.status, "failed");
  const saved = (await project.getProjectState(directory)).project!;
  assert.equal(saved.shots.length, 3);
  assert.equal(saved.assets.length, 2);
  assert.equal(saved.shots.find(shot => shot.order === 2)!.outputAssetIds.length, 0);
  assert.equal(saved.shots.find(shot => shot.order === 1)!.outputAssetIds.length, 1);
});

test("正常 writeShot 成功，重复执行不会再次改写工程", async () => {
  const { directory } = await initializedWorkspace("write-shot-success");
  const plan = await creative.createPlanV2(directory, {
    title: "正常镜头写入", goal: "验证正常 writeShot 成功路径",
    steps: [{
      key: "shot", action: "writeShot", mode: "create",
      title: "新建镜头", description: "正常写入一个镜头",
      shot: { order: 1, description: "正常镜头" },
    }],
  }, "write-shot-success.jsonl", crypto.randomUUID());
  await creative.confirmPlan(directory, plan.id, { revision: plan.revision, decision: "approve" });
  const completed = await creative.runPlanV2(directory, plan.id, crypto.randomUUID());
  assert.equal(completed.status, "completed");
  assert.equal(completed.steps[0]!.state, "succeeded");
  const saved = (await project.getProjectState(directory)).project!;
  assert.equal(saved.shots.length, 1);
  assert.equal(saved.shots[0]!.order, 1);
  assert.equal(saved.shots[0]!.description, "正常镜头");
  assert.equal(saved.revision, 2);

  const again = await creative.runPlanV2(directory, plan.id, crypto.randomUUID());
  assert.equal(again.status, "completed");
  assert.equal((await project.getProjectState(directory)).project!.revision, 2);
});

test("PROJECT_PATCH_INVALID 带 cause 时步骤转为 failed、清理执行标记且刷新后状态保持", async () => {
  const { directory } = await initializedWorkspace("patch-invalid-finalize");
  const plan = await creative.createPlanV2(directory, {
    title: "工程写入失败收尾", goal: "验证带 cause 的业务写入失败不会被当成结果持久化失败",
    steps: [{
      key: "newshot", action: "writeShot", mode: "create",
      title: "新建镜头", description: "执行时将与已有镜头 order 冲突",
      shot: { order: 1, description: "待写入镜头" },
    }],
  }, "patch-invalid-finalize.jsonl", crypto.randomUUID());
  await creative.confirmPlan(directory, plan.id, { revision: plan.revision, decision: "approve" });
  const stepId = plan.steps[0]!.id;
  // 计划确认后用户新增一个同序镜头，使执行期 patchProject 必然以 PROJECT_PATCH_INVALID 失败（错误带 cause）。
  await project.patchProject(directory, 1, {
    shots: [{ id: crypto.randomUUID(), mode: "create", change: { order: 1, description: "工程已有镜头" } }],
  });
  const projectBefore = await readFile(join(directory, "project.json"), "utf8");

  let thrown: any;
  try {
    await creative.executePlanStepV2(directory, plan.id, stepId, crypto.randomUUID());
    assert.fail("应抛出 PROJECT_PATCH_INVALID");
  } catch (error) {
    thrown = error;
  }
  assert.equal(thrown?.code, "PROJECT_PATCH_INVALID");
  assert.ok(thrown?.cause !== undefined, "PROJECT_PATCH_INVALID 应保留 cause");
  assert.equal(await readFile(join(directory, "project.json"), "utf8"), projectBefore);

  const failed = await creative.getPlan(directory, plan.id);
  const failedStep = failed.steps.find(step => step.id === stepId)!;
  assert.equal(failedStep.state, "failed");
  assert.match(failedStep.error ?? "", /镜头顺序不能重复/);
  assert.equal(failed.status, "failed");

  // 运行态标记已清理：把步骤人工置回 running 后，getPlan 应按既有恢复规则转为 interrupted。
  await rewritePlan(directory, plan.id, value => {
    value.status = "running";
    const step = value.steps.find((item: any) => item.id === stepId);
    step.state = "running";
    step.error = undefined;
  });
  const recovered = await creative.getPlan(directory, plan.id);
  const recoveredStep = recovered.steps.find(step => step.id === stepId)!;
  assert.equal(recoveredStep.state, "interrupted");
  assert.equal(recovered.status, "failed");
});

test("工程写入失败只阻塞依赖分支，无关分支继续完成且计划最终更新为 failed", async () => {
  const { directory } = await initializedWorkspace("write-failure-branch");
  const plan = await creative.createPlanV2(directory, {
    title: "写入失败分支隔离", goal: "验证失败不阻塞无关分支",
    steps: [
      {
        key: "shot1", action: "writeShot", mode: "create",
        title: "镜头一", description: "执行时会失败",
        shot: { order: 1, description: "镜头一" },
      },
      {
        key: "img1", action: "generateImage", dependsOn: ["shot1"],
        title: "镜头一图片", description: "依赖失败镜头",
        request: { providerId: "loopback", modelId: "demo-image", prompt: "synthetic" },
      },
      {
        key: "shot2", action: "writeShot", mode: "create",
        title: "镜头二", description: "无关分支应成功",
        shot: { order: 2, description: "镜头二" },
      },
    ],
  }, "write-failure-branch.jsonl", crypto.randomUUID());
  await creative.confirmPlan(directory, plan.id, { revision: plan.revision, decision: "approve" });
  await project.patchProject(directory, 1, {
    shots: [{ id: crypto.randomUUID(), mode: "create", change: { order: 1, description: "外部已有镜头" } }],
  });

  const mock = mockCatalog();
  const result = await isolatedMediaCatalog.run(mock.catalog, () => creative.runPlanV2(directory, plan.id, crypto.randomUUID()));
  const byKey = new Map(result.steps.map(step => [step.key, step]));
  assert.equal(byKey.get("shot1")!.state, "failed");
  assert.match(byKey.get("shot1")!.error ?? "", /镜头顺序不能重复/);
  assert.equal(byKey.get("img1")!.state, "blocked");
  assert.equal(byKey.get("shot2")!.state, "succeeded");
  assert.equal(result.status, "failed");
  assert.equal(mock.calls.image, 0);
  assert.equal(mock.calls.video, 0);
  const saved = (await project.getProjectState(directory)).project!;
  assert.equal(saved.shots.length, 2);
  assert.ok(saved.shots.some(shot => shot.order === 2 && shot.description === "镜头二"));
  assert.equal(saved.shots.some(shot => shot.description === "镜头一"), false);

  const again = await isolatedMediaCatalog.run(mock.catalog, () => creative.runPlanV2(directory, plan.id, crypto.randomUUID()));
  assert.equal(again.status, "failed");
  assert.equal(mock.calls.image, 0);
  assert.equal((await project.getProjectState(directory)).project!.revision, saved.revision);
});

test("revision 冲突与并发修改不会覆盖用户修改；同字段被用户改写时拒绝覆盖", async () => {
  const { directory } = await initializedWorkspace("revision");
  const shotId = crypto.randomUUID();
  await project.patchProject(directory, 1, {
    shots: [{ id: shotId, mode: "create", change: { order: 1, description: "原始描述" } }],
  });
  const base = (await project.getProjectState(directory)).project!;
  const plan = await creative.createPlanV2(directory, {
    title: "更新镜头描述", goal: "验证并发安全",
    steps: [{
      key: "shot", action: "writeShot", mode: "update", targetId: shotId,
      title: "更新镜头描述", description: "只改描述", shot: { description: "计划新描述" },
    }],
  }, "revision.jsonl", crypto.randomUUID());
  await creative.confirmPlan(directory, plan.id, { revision: plan.revision, decision: "approve" });

  // 用户在计划确认后新增了一个角色（无关修改），并改写了同一镜头的描述。
  const userCharacter = crypto.randomUUID();
  const userChange = await project.patchProject(directory, base.revision, {
    characters: [{ id: userCharacter, mode: "create", change: { name: "用户新增角色", description: "未在计划中" } }],
  });
  const userShotEdit = await project.patchProject(directory, userChange.project.revision, {
    shots: [{ id: shotId, mode: "update", change: { description: "用户手改描述" } }],
  });
  assert.equal(userShotEdit.project.shots.find(shot => shot.id === shotId)!.description, "用户手改描述");

  const result = await creative.runPlanV2(directory, plan.id, crypto.randomUUID());
  const step = result.steps[0]!;
  assert.equal(step.state, "failed");
  assert.match(step.error ?? "", /已被修改/);
  const saved = (await project.getProjectState(directory)).project!;
  assert.equal(saved.shots.find(shot => shot.id === shotId)!.description, "用户手改描述");
  assert.ok(saved.characters.some(item => item.id === userCharacter && item.name === "用户新增角色"));
});

test("两个计划并发更新同一工程的不同字段时都成功且不丢失修改", async () => {
  const { directory } = await initializedWorkspace("parallel-plans");
  await project.patchProject(directory, 1, { characters: [{ id: crypto.randomUUID(), mode: "create", change: { name: "原有角色" } }] });
  const planTitle = await creative.createPlanV2(directory, {
    title: "改标题", goal: "并发一",
    steps: [{ key: "story", action: "writeStory", title: "改标题", description: "只改标题", story: { title: "并发后的标题" } }],
  }, "parallel-title.jsonl", crypto.randomUUID());
  const planSynopsis = await creative.createPlanV2(directory, {
    title: "改简介", goal: "并发二",
    steps: [{ key: "story", action: "writeStory", title: "改简介", description: "只改简介", story: { synopsis: "并发后的简介" } }],
  }, "parallel-synopsis.jsonl", crypto.randomUUID());
  await creative.confirmPlan(directory, planTitle.id, { revision: planTitle.revision, decision: "approve" });
  await creative.confirmPlan(directory, planSynopsis.id, { revision: planSynopsis.revision, decision: "approve" });
  const [first, second] = await Promise.all([
    creative.runPlanV2(directory, planTitle.id, crypto.randomUUID()),
    creative.runPlanV2(directory, planSynopsis.id, crypto.randomUUID()),
  ]);
  assert.equal(first.status, "completed");
  assert.equal(second.status, "completed");
  const saved = (await project.getProjectState(directory)).project!;
  assert.equal(saved.story.title, "并发后的标题");
  assert.equal(saved.story.synopsis, "并发后的简介");
  assert.equal(saved.characters.length, 1);
});

test("v1 单镜头计划与 v2 多镜头计划可共存，旧项目无 project.json 仍可打开", async () => {
  const { directory } = await initializedWorkspace("compat");
  const legacyPlan = await creative.createPlan(directory, {
    title: "单镜头旧计划", goal: "验证兼容",
    steps: [{ action: "localWrite", title: "写入说明", description: "只写隔离文件", path: "outputs/v1.txt", content: "v1" }],
  }, "compat-v1.jsonl", crypto.randomUUID());
  assert.equal(legacyPlan.version, 1);
  const v2Plan = await creative.createPlanV2(directory, multiShotInput(1), "compat-v2.jsonl", crypto.randomUUID());
  const listed = await creative.listPlans(directory);
  assert.ok(listed.some(plan => plan.id === legacyPlan.id && plan.version === 1));
  assert.ok(listed.some(plan => plan.id === v2Plan.id && plan.version === 2));
  const viewed = listed.map(creative.planView);
  assert.ok(viewed.some(plan => plan.version === 2 && plan.projectId));

  const legacyDir = await workspaceDir("legacy-open");
  await writeFile(join(legacyDir, "画布1.json"), "{\"toonflowCanvas\":true,\"nodes\":[],\"edges\":[]}\n");
  const state = await project.getProjectState(legacyDir);
  assert.equal(state.initialized, false);
  assert.equal((await project.getProjectState(legacyDir)).initialized, false);
  await assert.rejects(() => project.patchProject(legacyDir, 1, { story: { title: "x" } }),
    (error: any) => error.code === "PROJECT_NOT_INITIALIZED");
});
