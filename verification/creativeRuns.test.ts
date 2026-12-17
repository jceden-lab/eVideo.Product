import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = await mkdtemp(join(tmpdir(), "evideo-creative-runs-test-"));
const dataDirectory = join(root, "data");
const workspace = join(root, "workspace");
await mkdir(dataDirectory);
await mkdir(workspace);
process.env.TOONFLOW_DATA_DIR = dataDirectory;
const creative = await import("../toonflow/apps/server/src/utils/creativeRuns.ts");
const promptSkills = await import("../toonflow/apps/server/src/utils/creativePromptSkills.ts");
const { isolatedMediaCatalog } = await import("../toonflow/apps/server/src/utils/isolatedMediaCatalog.ts");
const { createCreativeTools } = await import("../toonflow/apps/server/src/agent/tools/creative.ts");
const { createAgentToolContext, governAgentTools } = await import("../toonflow/apps/server/src/agent/tools/index.ts");

afterAll(async () => {
  if (!resolve(root).startsWith(`${resolve(tmpdir())}\\`)) throw new Error("测试清理路径越界");
  await rm(root, { recursive: true, force: true });
});

function input(content = "synthetic") {
  return {
    title: "单镜头测试",
    goal: "验证创作计划状态",
    steps: [{ action: "localWrite" as const, title: "写入说明", description: "只写隔离文件", path: "outputs/shot.txt", content }],
  };
}

function planFile(planId: string) {
  const cwd = process.platform === "win32" ? resolve(workspace).toLowerCase() : resolve(workspace);
  return join(dataDirectory, "creativeRuns", `workspace${createHash("sha256").update(cwd).digest("hex")}`, `plan${planId.replaceAll("-", "")}.json`);
}

async function rewritePlan(planId: string, change: (value: Record<string, any>) => void) {
  const file = planFile(planId);
  const value = JSON.parse(await readFile(file, "utf8"));
  change(value);
  await writeFile(file, JSON.stringify(value));
}

test("未批准计划和重复确认均被拒绝", async () => {
  const plan = await creative.createPlan(workspace, input(), "unapproved.jsonl", crypto.randomUUID());
  await assert.rejects(() => creative.beginStep(workspace, plan.id, plan.steps[0].id, crypto.randomUUID()), { status: 403 });
  const approved = await creative.confirmPlan(workspace, plan.id, { revision: plan.revision, decision: "approve" });
  assert.equal(approved.status, "approved");
  await assert.rejects(() => creative.confirmPlan(workspace, plan.id, { revision: plan.revision, decision: "approve" }), { status: 409 });
});

test("同一批准步骤只能启动一次", async () => {
  const plan = await creative.createPlan(workspace, input(), "duplicate.jsonl", crypto.randomUUID());
  const approved = await creative.confirmPlan(workspace, plan.id, { revision: plan.revision, decision: "approve" });
  const runId = crypto.randomUUID();
  const started = await creative.beginStep(workspace, plan.id, approved.steps[0].id, runId);
  assert.equal(started.plan.executionRunIds[0], runId);
  await assert.rejects(() => creative.beginStep(workspace, plan.id, approved.steps[0].id, crypto.randomUUID()), { status: 409 });
  await creative.finishStep(workspace, plan.id, approved.steps[0].id, { state: "failed", error: "test cleanup" });
});

test("新计划取消同会话旧批准，旧计划不能继续执行", async () => {
  const sessionFile = "superseded.jsonl";
  const first = await creative.createPlan(workspace, input("first"), sessionFile, crypto.randomUUID());
  const approved = await creative.confirmPlan(workspace, first.id, { revision: first.revision, decision: "approve" });
  const next = await creative.createPlan(workspace, input("second"), sessionFile, crypto.randomUUID());
  assert.equal((await creative.getPlan(workspace, first.id)).status, "cancelled");
  await assert.rejects(() => creative.beginStep(workspace, approved.id, approved.steps[0].id, crypto.randomUUID()), { status: 403 });
  assert.equal((await creative.getPlan(workspace, next.id)).status, "proposed");
});

test("批准后篡改执行参数会使摘要校验失效", async () => {
  const plan = await creative.createPlan(workspace, input("approved"), "digest.jsonl", crypto.randomUUID());
  const approved = await creative.confirmPlan(workspace, plan.id, { revision: plan.revision, decision: "approve" });
  await rewritePlan(plan.id, value => { value.steps[0].content = "changed-after-approval"; });
  await assert.rejects(() => creative.beginStep(workspace, approved.id, approved.steps[0].id, crypto.randomUUID()), { status: 409 });
});

test("重启后的无任务运行步骤转为 interrupted，不自动重试", async () => {
  const plan = await creative.createPlan(workspace, input(), "restart.jsonl", crypto.randomUUID());
  await creative.confirmPlan(workspace, plan.id, { revision: plan.revision, decision: "approve" });
  await rewritePlan(plan.id, value => {
    value.status = "running";
    value.steps[0].state = "running";
  });
  const recovered = await creative.getPlan(workspace, plan.id);
  assert.equal(recovered.steps[0].state, "interrupted");
  assert.equal(recovered.status, "failed");
});

test("未知媒体任务只查询原任务并保持 unknown", async () => {
  const plan = await creative.createPlan(workspace, {
    title: "未知任务",
    goal: "验证未知状态",
    steps: [{
      action: "generateImage",
      title: "生成图片",
      description: "合成模型",
      request: { providerId: "loopback", modelId: "demo", prompt: "synthetic" },
    }],
  }, "unknown.jsonl", crypto.randomUUID());
  await creative.confirmPlan(workspace, plan.id, { revision: plan.revision, decision: "approve" });
  const taskId = crypto.randomUUID();
  const now = Date.now();
  const cwd = process.platform === "win32" ? resolve(workspace).toLowerCase() : resolve(workspace);
  const taskDirectory = join(dataDirectory, "mediaTasks", `workspace${createHash("sha256").update(cwd).digest("hex")}`);
  await mkdir(taskDirectory, { recursive: true });
  await writeFile(join(taskDirectory, `task${taskId.replaceAll("-", "")}.json`), JSON.stringify({
    version: 1, taskId, cwd: resolve(workspace), mediaType: "image",
    request: { providerId: "loopback", modelId: "demo", prompt: "synthetic" },
    state: "unknown", createdAt: now, updatedAt: now, checkpoint: {},
    result: { code: 409, data: null, message: "original task unknown" },
  }));
  await rewritePlan(plan.id, value => {
    value.status = "failed";
    value.steps[0].state = "unknown";
    value.steps[0].taskId = taskId;
  });
  const recovered = await creative.getPlan(workspace, plan.id);
  assert.equal(recovered.steps[0].state, "unknown");
  assert.equal(recovered.steps[0].taskId, taskId);
});

async function mediaPlan(sessionFile: string) {
  const plan = await creative.createPlan(workspace, {
    title: "多产物采用",
    goal: "验证图片和视频分别采用",
    steps: [
      {
        action: "generateImage",
        title: "生成图片",
        description: "合成图片产物",
        request: { providerId: "loopback", modelId: "image", prompt: "synthetic image" },
      },
      {
        action: "generateVideo",
        title: "生成视频",
        description: "合成视频产物",
        request: { providerId: "loopback", modelId: "video", prompt: "synthetic video" },
      },
    ],
  }, sessionFile, crypto.randomUUID());
  const directory = join(workspace, "assets", "generated");
  await mkdir(directory, { recursive: true });
  const image = Buffer.from("synthetic-image");
  const video = Buffer.from("synthetic-video");
  await writeFile(join(directory, "image.png"), image);
  await writeFile(join(directory, "video.mp4"), video);
  const imagePath = "assets/generated/image.png";
  const videoPath = "assets/generated/video.mp4";
  await creative.finishStep(workspace, plan.id, plan.steps[0]!.id, {
    state: "succeeded",
    artifacts: [{ path: imagePath, mediaType: "image", mimeType: "image/png", sha256: createHash("sha256").update(image).digest("hex") }],
  });
  await creative.finishStep(workspace, plan.id, plan.steps[1]!.id, {
    state: "succeeded",
    artifacts: [{ path: videoPath, mediaType: "video", mimeType: "video/mp4", sha256: createHash("sha256").update(video).digest("hex") }],
  });
  return { plan: await creative.getPlan(workspace, plan.id), image, video, imagePath, videoPath };
}

test("图片和视频产物可分别采用并保留各自的来源步骤与哈希", async () => {
  const fixture = await mediaPlan("multi-adopt.jsonl");
  let plan = fixture.plan;
  await creative.adoptArtifact(workspace, plan.id, { revision: plan.revision, path: fixture.imagePath });
  plan = await creative.getPlan(workspace, plan.id);
  await creative.adoptArtifact(workspace, plan.id, { revision: plan.revision, path: fixture.videoPath });
  plan = await creative.getPlan(workspace, plan.id);
  const view = creative.planView(plan);

  assert.equal(view.adoptions.length, 2);
  assert.deepEqual(view.adoptions.map(item => item.path).sort(), [fixture.imagePath, fixture.videoPath].sort());
  assert.deepEqual(view.adoptions.map(item => item.mediaType).sort(), ["image", "video"]);
  assert.deepEqual(view.adoptions.map(item => item.stepIndex).sort(), [1, 2]);
  for (const adoption of view.adoptions) {
    const index = adoption.mediaType === "image" ? 0 : 1;
    assert.equal(adoption.stepId, plan.steps[index]!.id);
    assert.equal(adoption.sha256, createHash("sha256").update(index === 0 ? fixture.image : fixture.video).digest("hex"));
    assert.ok(adoption.adoptedAt > 0);
  }
  assert.deepEqual(await readFile(join(workspace, fixture.imagePath)), fixture.image);
  assert.deepEqual(await readFile(join(workspace, fixture.videoPath)), fixture.video);
});

test("采用时重新校验文件存在性和哈希，不改写项目原文件", async () => {
  const fixture = await mediaPlan("adopt-verify.jsonl");
  let plan = fixture.plan;
  await creative.adoptArtifact(workspace, plan.id, { revision: plan.revision, path: fixture.imagePath });
  plan = await creative.getPlan(workspace, plan.id);
  const changed = Buffer.from("changed-image");
  await writeFile(join(workspace, fixture.imagePath), changed);
  await assert.rejects(
    () => creative.adoptArtifact(workspace, plan.id, { revision: plan.revision, path: fixture.imagePath }),
    { status: 409 },
  );
  assert.deepEqual(await readFile(join(workspace, fixture.imagePath)), changed);
  await rm(join(workspace, fixture.videoPath));
  await assert.rejects(
    () => creative.adoptArtifact(workspace, plan.id, { revision: plan.revision, path: fixture.videoPath }),
    { status: 409 },
  );
});

test("旧 adoptedPath 计划可读取，新增采用不会覆盖历史采用记录", async () => {
  const fixture = await mediaPlan("legacy-adopt.jsonl");
  await rewritePlan(fixture.plan.id, value => {
    value.adoptedPath = fixture.imagePath;
    delete value.adoptions;
  });
  let plan = await creative.getPlan(workspace, fixture.plan.id);
  let view = creative.planView(plan);
  assert.equal(view.adoptedPath, fixture.imagePath);
  assert.deepEqual(view.adoptions, []);

  await creative.adoptArtifact(workspace, plan.id, { revision: plan.revision, path: fixture.videoPath });
  plan = await creative.getPlan(workspace, plan.id);
  view = creative.planView(plan);
  assert.equal(view.adoptedPath, fixture.imagePath);
  assert.deepEqual(view.adoptions.map(item => item.path), [fixture.videoPath]);
  assert.equal(view.adoptions[0]!.stepIndex, 2);
});

const promptGuideContent = `---
name: kling-prompt-guide
description: 合成 Kling 提示词规范，用于验证模型专属 Prompt Skill 链路。
metadata:
  version: "1.0.0"
  vendor: Kling
  models:
    - kling-image-4.0
    - kling-video-4.5-preview
  modes:
    - image
    - video
---

# 合成 Kling 提示词规范

最终提示词以【合成规范】开头，保留主体、动作、镜头与光线，不改变用户要求。
`;
const promptGuideVideoOnly = `---
name: kling-video-only-guide
description: 仅适用于视频生成的合成规范。
metadata:
  version: 2
  models:
    - kling-video-4.5-preview
  modes:
    - video
---

视频提示词遵循首帧连续性。
`;
const promptGuideInvalid = `---
name: not-a-prompt-guide
description: 没有模型声明，不应参与匹配。
metadata:
  version: "1.0.0"
  models: kling-video-4.5-preview
---

普通技能。
`;
const promptSkillDirectory = join(workspace, "skill");
const promptGuidePath = join(promptSkillDirectory, "kling-prompt-guide", "SKILL.md");
await mkdir(join(promptSkillDirectory, "kling-prompt-guide"), { recursive: true });
await mkdir(join(promptSkillDirectory, "kling-video-only-guide"), { recursive: true });
await mkdir(join(promptSkillDirectory, "not-a-prompt-guide"), { recursive: true });
await writeFile(promptGuidePath, promptGuideContent);
await writeFile(join(promptSkillDirectory, "kling-video-only-guide", "SKILL.md"), promptGuideVideoOnly);
await writeFile(join(promptSkillDirectory, "not-a-prompt-guide", "SKILL.md"), promptGuideInvalid);

function promptImageStep(prompt: string, extra: Record<string, unknown> = {}) {
  return {
    action: "generateImage" as const,
    title: "生成首帧图片",
    description: "合成图片步骤",
    request: { providerId: "loopback", modelId: "kling-image-4.0", prompt, size: "2k", ratio: "16:9" },
    ...extra,
  };
}

test("现有 Skill 目录按 metadata.models 和 modes 匹配模型提示词规范", async () => {
  const list = await promptSkills.listCreativePromptSkills(workspace);
  assert.deepEqual(list.map(item => item.name), ["kling-prompt-guide", "kling-video-only-guide"]);
  const guide = list[0]!;
  assert.equal(guide.scope, "workspace");
  assert.equal(guide.vendor, "Kling");
  assert.equal(guide.version, "1.0.0");
  assert.equal(guide.sha256, createHash("sha256").update(promptGuideContent).digest("hex"));
  assert.deepEqual(guide.models, ["kling-image-4.0", "kling-video-4.5-preview"]);
  assert.deepEqual(guide.modes, ["image", "video"]);

  assert.deepEqual((await promptSkills.findCreativePromptSkills(workspace, "kling-image-4.0", "image")).map(item => item.name), ["kling-prompt-guide"]);
  assert.deepEqual((await promptSkills.findCreativePromptSkills(workspace, "kling-video-4.5-preview", "video")).map(item => item.name), ["kling-prompt-guide", "kling-video-only-guide"]);
  assert.deepEqual(await promptSkills.findCreativePromptSkills(workspace, "unknown-model", "video"), []);
});

test("计划保存优化后的最终 Prompt、原始 Prompt 与规范版本哈希", async () => {
  const originalPrompt = "雨夜海边的纸船漂向石阶，电影感写实单镜头。";
  const finalPrompt = `【合成规范】${originalPrompt}`;
  const plan = await creative.createPlan(workspace, {
    title: "提示词规范追溯",
    goal: "验证模型专属提示词规范写入最终请求",
    steps: [promptImageStep(finalPrompt, { originalPrompt, promptSkill: "kling-prompt-guide" })],
  }, "prompt-trace.jsonl", crypto.randomUUID());
  const step = plan.steps[0]!;
  assert.equal(step.action, "generateImage");
  assert.equal(step.request.prompt, finalPrompt);
  assert.equal(step.originalPrompt, originalPrompt);
  assert.deepEqual(step.promptSkill, {
    name: "kling-prompt-guide",
    scope: "workspace",
    vendor: "Kling",
    version: "1.0.0",
    sha256: createHash("sha256").update(promptGuideContent).digest("hex"),
  });

  const view = creative.planView(plan);
  assert.equal(view.steps[0]!.input.promptPreview, finalPrompt.slice(0, 300));
  assert.equal(view.steps[0]!.input.promptLength, finalPrompt.length);
  assert.equal(view.steps[0]!.input.originalPromptPreview, originalPrompt);
  assert.equal(view.steps[0]!.input.originalPromptLength, originalPrompt.length);
  assert.deepEqual(view.steps[0]!.input.promptSkill, step.promptSkill);
});

test("提示词规范与模型或生成类型不匹配、缺少原始 Prompt 时拒绝提交", async () => {
  const base = {
    title: "不匹配规范",
    goal: "验证失败关闭",
    steps: [promptImageStep("最终提示词", { originalPrompt: "原始提示词", promptSkill: "kling-video-only-guide" })],
  };
  await assert.rejects(() => creative.createPlan(workspace, base, "mismatch-mode.jsonl", crypto.randomUUID()), { status: 400 });
  const wrongModelStep = {
    ...promptImageStep("最终提示词", { originalPrompt: "原始提示词", promptSkill: "kling-prompt-guide" }),
    request: { providerId: "loopback", modelId: "kling-video-4.0", prompt: "最终提示词" },
  };
  await assert.rejects(
    () => creative.createPlan(workspace, { ...base, steps: [wrongModelStep] }, "mismatch-model.jsonl", crypto.randomUUID()),
    { status: 400 },
  );
  await assert.rejects(
    () => creative.createPlan(workspace, { ...base, steps: [promptImageStep("最终提示词", { promptSkill: "kling-prompt-guide" })] }, "missing-original.jsonl", crypto.randomUUID()),
    { status: 400 },
  );
  await assert.rejects(
    () => creative.createPlan(workspace, { ...base, steps: [promptImageStep("最终提示词", { originalPrompt: "原始提示词", promptSkill: "missing-guide" })] }, "unknown-skill.jsonl", crypto.randomUUID()),
    { status: 400 },
  );
});

test("批准后篡改原始 Prompt 或规范哈希会使审批摘要失效", async () => {
  for (const mutate of [
    (value: Record<string, any>) => { value.steps[0].originalPrompt = "批准后被改写的原始 Prompt"; },
    (value: Record<string, any>) => { value.steps[0].promptSkill.sha256 = "0".repeat(64); },
  ]) {
    const plan = await creative.createPlan(workspace, {
      title: "审批绑定提示词来源",
      goal: "验证摘要覆盖规范追溯字段",
      steps: [promptImageStep("【合成规范】最终提示词", { originalPrompt: "原始提示词", promptSkill: "kling-prompt-guide" })],
    }, `prompt-digest-${crypto.randomUUID()}.jsonl`, crypto.randomUUID());
    const approved = await creative.confirmPlan(workspace, plan.id, { revision: plan.revision, decision: "approve" });
    await rewritePlan(plan.id, mutate);
    await assert.rejects(() => creative.beginStep(workspace, approved.id, approved.steps[0]!.id, crypto.randomUUID()), { status: 409 });
  }
});

test("未使用规范的生成步骤保持兼容且不伪造追溯字段", async () => {
  const plan = await creative.createPlan(workspace, {
    title: "普通生成计划",
    goal: "不使用提示词规范",
    steps: [promptImageStep("普通最终提示词")],
  }, "prompt-no-skill.jsonl", crypto.randomUUID());
  assert.equal(plan.steps[0]!.originalPrompt, undefined);
  assert.equal(plan.steps[0]!.promptSkill, undefined);
  const approved = await creative.confirmPlan(workspace, plan.id, { revision: plan.revision, decision: "approve" });
  const runId = crypto.randomUUID();
  const started = await creative.beginStep(workspace, approved.id, approved.steps[0]!.id, runId);
  assert.equal(started.plan.executionRunIds[0], runId);
  assert.equal(started.step.request.prompt, "普通最终提示词");
  await creative.finishStep(workspace, plan.id, approved.steps[0]!.id, { state: "failed", error: "test cleanup" });
});

test("规范在提交计划时形成快照，之后修改技能文件不改变已批准计划的追溯记录", async () => {
  const plan = await creative.createPlan(workspace, {
    title: "规范快照",
    goal: "验证已记录哈希不会随文件漂移",
    steps: [promptImageStep("【合成规范】固定提示词", { originalPrompt: "原始提示词", promptSkill: "kling-prompt-guide" })],
  }, "prompt-snapshot.jsonl", crypto.randomUUID());
  const recorded = plan.steps[0]!.promptSkill!.sha256;
  await writeFile(promptGuidePath, `${promptGuideContent}\n补充说明。\n`);
  try {
    const approved = await creative.confirmPlan(workspace, plan.id, { revision: plan.revision, decision: "approve" });
    const started = await creative.beginStep(workspace, approved.id, approved.steps[0]!.id, crypto.randomUUID());
    assert.equal(started.step.promptSkill?.sha256, recorded);
    assert.equal(started.step.request.prompt, "【合成规范】固定提示词");
    await creative.finishStep(workspace, plan.id, approved.steps[0]!.id, { state: "failed", error: "test cleanup" });
  } finally {
    await writeFile(promptGuidePath, promptGuideContent);
  }
});

test("执行已批准步骤时传给媒体模型的请求使用规范优化后的最终提示词", async () => {
  const originalPrompt = "雨夜海边的纸船漂向石阶。";
  const finalPrompt = `【合成规范】${originalPrompt}镜头缓慢前推，路灯倒影清晰。`;
  const plan = await creative.createPlan(workspace, {
    title: "最终模型请求",
    goal: "验证规范优化内容进入媒体任务请求",
    steps: [promptImageStep(finalPrompt, { originalPrompt, promptSkill: "kling-prompt-guide" })],
  }, "prompt-final-request.jsonl", crypto.randomUUID());
  const approved = await creative.confirmPlan(workspace, plan.id, { revision: plan.revision, decision: "approve" });
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nWQAAAAASUVORK5CYII=", "base64");
  const received: { prompt: string; model: string }[] = [];
  const tools = createCreativeTools({ cwd: workspace } as never, "prompt-final-request.jsonl", crypto.randomUUID());
  const execute = tools.find(tool => tool.name === "executeCreativeStep");
  assert.ok(execute);
  const result = await isolatedMediaCatalog.run({
    models: [],
    resolve(request, type) {
      assert.equal(type, "image");
      received.push({ prompt: request.prompt, model: request.modelId });
      return {
        generateImage: async () => [{ type: "base64", mediaType: "image", data: png.toString("base64"), mimeType: "image/png" }],
      };
    },
  }, () => execute.execute("call-prompt-final", { planId: plan.id, stepId: approved.steps[0]!.id }, undefined, undefined, undefined));
  assert.equal(received.length, 1);
  assert.equal(received[0]!.prompt, finalPrompt);
  assert.equal(received[0]!.model, "kling-image-4.0");
  assert.equal((result as { details?: { status?: string } }).details?.status, "completed");
  const finalPlan = await creative.getPlan(workspace, plan.id);
  assert.equal(finalPlan.status, "completed");
  assert.equal(finalPlan.steps[0]!.state, "succeeded");
  assert.equal(finalPlan.steps[0]!.artifacts.length, 1);
  assert.equal(finalPlan.steps[0]!.artifacts[0]!.mediaType, "image");
  assert.equal(finalPlan.steps[0]!.originalPrompt, originalPrompt);
  assert.equal(finalPlan.steps[0]!.promptSkill?.name, "kling-prompt-guide");
});

test("保存待确认计划的标题和目标不会改写提示词规范追溯与最终请求", async () => {
  const originalPrompt = "修改计划前的用户原始提示词";
  const finalPrompt = "【合成规范】修改计划后仍应使用的最终提示词";
  const created = await creative.createPlan(workspace, {
    title: "待修改计划",
    goal: "验证修订只改变展示字段",
    steps: [
      {
        action: "localWrite",
        title: "写入说明",
        description: "修改前的本地步骤说明",
        path: "outputs/edit-preserve.txt",
        content: "synthetic edit preservation",
      },
      promptImageStep(finalPrompt, { originalPrompt, promptSkill: "kling-prompt-guide" }),
    ],
  }, "edit-preserve.jsonl", crypto.randomUUID());
  const originalSkill = structuredClone(created.steps[1]!.promptSkill);

  const edited = await creative.savePlanEdits(workspace, created.id, {
    revision: created.revision,
    title: "修订后的计划标题",
    goal: "修订后的目标只影响标题和步骤说明",
    steps: created.steps.map((step, index) => ({
      id: step.id,
      title: index === 0 ? "修改后的本地步骤" : "修改后的图片步骤",
      description: index === 0 ? "修改后的本地步骤说明" : "修改后的图片步骤说明",
    })),
  });

  assert.equal(edited.revision, created.revision + 1);
  assert.equal(edited.status, "proposed");
  assert.equal(edited.title, "修订后的计划标题");
  assert.equal(edited.goal, "修订后的目标只影响标题和步骤说明");
  assert.equal(edited.steps[0]!.title, "修改后的本地步骤");
  assert.equal(edited.steps[0]!.description, "修改后的本地步骤说明");
  assert.equal(edited.steps[1]!.title, "修改后的图片步骤");
  assert.equal(edited.steps[1]!.description, "修改后的图片步骤说明");
  assert.equal(edited.steps[1]!.originalPrompt, originalPrompt);
  assert.deepEqual(edited.steps[1]!.promptSkill, originalSkill);
  const editedImage = edited.steps[1]!;
  assert.equal(editedImage.action, "generateImage");
  if (editedImage.action === "generateImage") assert.equal(editedImage.request.prompt, finalPrompt);

  await assert.rejects(() => creative.savePlanEdits(workspace, created.id, {
    revision: created.revision,
    title: "旧版本不应生效",
    goal: "旧版本不应生效",
    steps: edited.steps.map(step => ({ id: step.id, title: step.title, description: step.description })),
  }), { status: 409 });
  assert.equal((await creative.getPlan(workspace, created.id)).title, "修订后的计划标题");

  const approved = await creative.confirmPlan(workspace, created.id, {
    revision: edited.revision,
    decision: "approve",
  });
  assert.equal(approved.status, "approved");
  await assert.rejects(() => creative.savePlanEdits(workspace, created.id, {
    revision: approved.revision,
    title: "批准后不应允许修改",
    goal: "批准后不应允许修改",
    steps: approved.steps.map(step => ({ id: step.id, title: step.title, description: step.description })),
  }), { status: 409 });
  assert.equal((await creative.getPlan(workspace, created.id)).title, "修订后的计划标题");
});

test("localWrite 拒绝越界路径和绝对路径", async () => {
  const invalidPaths = [
    "../outside.txt",
    "nested/../../outside.txt",
    resolve(workspace, "outside.txt"),
  ];
  for (const [index, path] of invalidPaths.entries()) {
    await assert.rejects(() => creative.createPlan(workspace, {
      title: "非法本地写入路径",
      goal: "必须只允许工作区内的相对路径",
      steps: [{
        action: "localWrite",
        title: "尝试越界写入",
        description: "该步骤不应被创建",
        path,
        content: "must not be written",
      }],
    }, `invalid-local-write-${index}.jsonl`, crypto.randomUUID()));
  }
});

test("localWrite 目标已存在时失败且不覆盖原文件", async () => {
  const relativePath = "outputs/existing-local-write.txt";
  const target = join(workspace, relativePath);
  const original = Buffer.from("keep-original-content\n");
  await mkdir(join(workspace, "outputs"), { recursive: true });
  await writeFile(target, original);

  const sessionFile = "existing-local-write.jsonl";
  const plan = await creative.createPlan(workspace, {
    title: "不覆盖已有文件",
    goal: "验证本地写入的独占保护",
    steps: [{
      action: "localWrite",
      title: "写入已有文件",
      description: "目标已存在时必须失败",
      path: relativePath,
      content: "replacement-content-must-not-be-written",
    }],
  }, sessionFile, crypto.randomUUID());
  const approved = await creative.confirmPlan(workspace, plan.id, {
    revision: plan.revision,
    decision: "approve",
  });
  const context = createAgentToolContext(workspace);
  const executeStep = createCreativeTools(context, sessionFile, crypto.randomUUID())
    .find(tool => tool.name === "executeCreativeStep");
  assert.ok(executeStep);

  await assert.rejects(() => executeStep.execute(
    "call-existing-local-write",
    { planId: approved.id, stepId: approved.steps[0]!.id },
    undefined,
    undefined,
    undefined,
  ));

  const failed = await creative.getPlan(workspace, approved.id);
  assert.equal(failed.status, "failed");
  assert.equal(failed.steps[0]!.state, "failed");
  assert.ok(failed.steps[0]!.error);
  assert.deepEqual(await readFile(target), original);
});

test("hasCreativePlan 和 listPlans 与会话中的待确认计划保持一致", async () => {
  const sessionFile = "session-plan-consistency.jsonl";
  assert.equal(await creative.hasCreativePlan(workspace, sessionFile), false);
  const created = await creative.createPlan(workspace, input(), sessionFile, crypto.randomUUID());
  assert.equal(await creative.hasCreativePlan(workspace, sessionFile), true);
  const listed = (await creative.listPlans(workspace)).find(plan => plan.id === created.id);
  assert.ok(listed);
  assert.equal(listed.sessionFile, sessionFile);
  assert.equal(listed.status, "proposed");
  assert.equal(listed.revision, created.revision);
});

test("governAgentTools 实际包装入口在计划前后都只放行允许的工具", async () => {
  const sessionFile = "govern-wrapper.jsonl";
  const fake = (name: string) => ({
    name,
    label: name,
    description: name,
    parameters: {} as never,
    execute: async () => ({ content: [{ type: "text" as const, text: "ok" }], details: {} }),
  });
  const governed = governAgentTools(workspace, sessionFile, [fake("write"), fake("read"), fake("listModelPromptSkills"), fake("skillOperator"), fake("submitCreativePlan")], true);
  const byName = (name: string) => governed.find(tool => tool.name === name)!;
  const call = (name: string, params: unknown = {}) => byName(name).execute("call-govern", params as never, undefined as never, undefined as never, undefined as never);

  await assert.rejects(() => call("write"), { status: 403, code: "CREATIVE_ACTION_REQUIRED" });
  assert.equal((await call("read")).details && true, true);
  assert.equal((await call("listModelPromptSkills", { modelId: "kling-image-4.0" })).details && true, true);

  await creative.createPlan(workspace, input(), sessionFile, crypto.randomUUID());
  await assert.rejects(() => call("write"), { status: 403, code: "CREATIVE_ACTION_REQUIRED" });
  await assert.rejects(() => call("skillOperator", { action: "update" }), { status: 403, code: "CREATIVE_ACTION_REQUIRED" });
  assert.equal((await call("read")).details && true, true);
  assert.equal((await call("skillOperator", { action: "read" })).details && true, true);
});
