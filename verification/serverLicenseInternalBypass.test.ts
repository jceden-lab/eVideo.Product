import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cleanupServerLicenseEnforcement, createStubLicenseAuthority } from "./serverLicenseTestKit.ts";

/**
 * EVIDEO-V2-U4：内部调用绕过测试。
 *
 * 不经过 HTTP 路由中间件，直接调用 Agent / Worker / 后台任务 / 任务恢复 / 媒体生成 /
 * FFmpeg / 渲染 / Creative Plan 的内部入口，验证授权边界同样生效：
 * 未授权时在真正执行前抛出 403 LICENSE_RESTRICTED，且没有副作用。
 */

const root = await mkdtemp(join(tmpdir(), "evideo-verify-u4-internal-"));
const dataDirectory = join(root, "data");
const workspace = join(dataDirectory, "workspaces", "internal");
await mkdir(workspace, { recursive: true });
// 与 createApp 一致：数据目录由环境变量指定（本文件不创建 Local Server，只测内部入口）。
process.env.TOONFLOW_DATA_DIR = dataDirectory;

const stub = createStubLicenseAuthority({ allowed: false, state: "UNAUTHENTICATED", reason: "NOT_AUTHENTICATED" });
const license = await import("../toonflow/apps/server/src/utils/license/index.ts");
license.configureServerLicense({ enforcement: "enforce", authority: stub.authority });

const { generateMedia } = await import("../toonflow/apps/server/src/utils/media/generation.ts");
const { executeWorkspaceFfmpeg } = await import("../toonflow/apps/server/src/utils/ffmpeg/index.ts");
const mediaTasks = await import("../toonflow/apps/server/src/utils/media/tasks.ts");
const creative = await import("../toonflow/apps/server/src/utils/creativeRuns.ts");
const renderJobs = await import("../toonflow/apps/server/src/utils/editing/renderJobs.ts");
const agentRuntime = await import("../toonflow/apps/server/src/agent/runtime/index.ts");
const agentTools = await import("../toonflow/apps/server/src/agent/tools/index.ts");
const singleAgent = await import("../toonflow/apps/server/src/utils/singleAgent/index.ts");

afterAll(async () => {
  cleanupServerLicenseEnforcement();
  await rm(root, { recursive: true, force: true });
});

const isRestricted = (error: unknown) => !!error && typeof error === "object"
  && (error as { errorCode?: string }).errorCode === "LICENSE_RESTRICTED"
  && (error as { status?: number }).status === 403;

async function expectRestricted(action: () => Promise<unknown>, label: string) {
  let caught: unknown;
  try {
    await action();
  } catch (error) {
    caught = error;
  }
  assert.ok(caught, `${label} 必须被授权边界拒绝`);
  assert.ok(isRestricted(caught), `${label} 应以 403 LICENSE_RESTRICTED 拒绝，实际：${String((caught as Error)?.message ?? caught)}`);
}

test("未授权时内部执行入口在真正执行前被拒绝", async () => {
  const request = { prompt: "合成提示词", providerId: "synthetic-provider", modelId: "synthetic-model", aspectRatio: "16:9" } as any;
  await expectRestricted(() => generateMedia(workspace, "image", request), "媒体生成 generateMedia");
  await expectRestricted(() => executeWorkspaceFfmpeg(workspace, { directory: workspace, requestId: randomUUID(), options: [], calls: [] } as any, () => {}), "FFmpeg 执行");
  await expectRestricted(() => creative.executePlanStepV2(workspace, randomUUID(), "step-1", randomUUID()), "Creative Plan 步骤执行");
  await expectRestricted(() => creative.runPlanV2(workspace, randomUUID(), randomUUID()), "Creative Plan 整计划执行");
  await expectRestricted(() => renderJobs.finalizeRenderJob(workspace, randomUUID()), "渲染收尾续跑 finalizeRenderJob");
  await expectRestricted(() => agentRuntime.run({ prompt: "合成指令", cwd: workspace, providerId: "p", modelId: "m" } as any, () => {}), "Agent 运行 agent.run");
  await expectRestricted(() => singleAgent.run({ sessionId: randomUUID(), runId: randomUUID(), prompt: "x", providerId: "p", modelId: "m" } as any, () => {}), "Single Agent 运行");
  await expectRestricted(() => singleAgent.create({ tools: [] } as any), "Single Agent 创建");
});

test("未授权时 Agent 工具执行被拒绝且没有副作用", async () => {
  let sideEffects = 0;
  const fakeTool = {
    name: "syntheticWrite",
    description: "synthetic",
    parameters: { type: "object", properties: {} },
    async execute() { sideEffects += 1; return { ok: true }; },
  } as any;
  const governed = agentTools.governAgentTools(workspace, "session.jsonl", [fakeTool], false);
  await expectRestricted(() => governed[0]!.execute("call-1", {}, undefined, undefined, undefined as any), "Agent 工具执行");
  assert.equal(sideEffects, 0, "被拒绝的 Agent 工具不得执行");

  // 授权有效后同一工具可以正常执行。
  stub.set({ allowed: true, state: "AUTHORIZED", reason: "NONE" });
  const result = await governed[0]!.execute("call-2", {}, undefined, undefined, undefined as any);
  assert.deepEqual(result, { ok: true });
  assert.equal(sideEffects, 1);
  stub.set({ allowed: false, state: "UNAUTHENTICATED", reason: "NOT_AUTHENTICATED" });
});

test("未授权时排队/恢复中的媒体任务在实际执行前被拒绝", async () => {
  const taskId = randomUUID();
  const directory = join(dataDirectory, "mediaTasks", `workspace${createHash("sha256").update(workspace.toLowerCase()).digest("hex")}`);
  await mkdir(directory, { recursive: true });
  const record = {
    version: 1, taskId, cwd: workspace, state: "running", mediaType: "image",
    request: { providerId: "syntheticProvider", modelId: "synthetic-model", prompt: "合成提示词" },
    createdAt: Date.now(), updatedAt: Date.now(),
    checkpoint: { providerData: { providerTaskId: "synthetic-remote-task" } },
  };
  await writeFile(join(directory, `task${taskId.replaceAll("-", "").toLowerCase()}.json`), JSON.stringify(record));

  await expectRestricted(() => mediaTasks.status(workspace, [taskId], true, null), "媒体任务恢复 status(resume=true)");
  // 任务记录保持原状态：没有提交、没有轮询、没有写入结果。
  const stored = JSON.parse(await readFile(join(directory, `task${taskId.replaceAll("-", "").toLowerCase()}.json`), "utf8"));
  assert.equal(stored.state, "running");
  assert.equal(stored.result, undefined);
});

test("未授权时渲染惰性对账保持只读：不标记中断、不自动续跑收尾", async () => {
  const directory = join(dataDirectory, "renderJobs", `workspace${createHash("sha256").update(workspace.toLowerCase()).digest("hex")}`);
  await mkdir(directory, { recursive: true });
  const jobId = randomUUID();
  const job = {
    version: 1, renderJobId: jobId, projectId: randomUUID(), editPlanId: randomUUID(),
    planRevision: 1, planDigest: "a".repeat(64), inputProjectRevision: 1, status: "running",
    plannedDurationMs: 1000, progress: { percent: 0, updatedAt: Date.now() },
    output: { path: "out.mp4", stagingPath: ".evideo-render/x.mp4", outputAssetId: randomUUID() },
    createdAt: Date.now(), updatedAt: Date.now(),
  };
  const jobFile = join(directory, `job${jobId.replaceAll("-", "").toLowerCase()}.json`);
  await writeFile(jobFile, JSON.stringify(job));

  const listed = await renderJobs.reconcileRenderJobs(workspace);
  assert.equal(listed.length, 1);
  assert.equal(listed[0]!.status, "running", "受限状态下惰性对账不得写回任务状态");
  assert.equal(JSON.parse(await readFile(jobFile, "utf8")).status, "running");

  // 授权有效时同一对账会按既有规则把中断任务标记为 interrupted。
  stub.set({ allowed: true, state: "AUTHORIZED", reason: "NONE" });
  const reconciled = await renderJobs.reconcileRenderJobs(workspace);
  assert.equal(reconciled[0]!.status, "interrupted");
  stub.set({ allowed: false, state: "UNAUTHENTICATED", reason: "NOT_AUTHENTICATED" });
});

test("授权失效后已经通过的授权不再沿用：下一次内部调用立即被拒绝", async () => {
  const request = { prompt: "合成提示词", providerId: "synthetic-provider", modelId: "synthetic-model", aspectRatio: "16:9" } as any;
  stub.set({ allowed: true, state: "AUTHORIZED", reason: "NONE" });
  let authorizedError: unknown;
  try {
    await generateMedia(workspace, "image", request);
  } catch (error) {
    authorizedError = error;
  }
  assert.ok(authorizedError, "未配置供应商时生成应在授权通过后由业务校验失败");
  assert.ok(!isRestricted(authorizedError), "授权有效时不应以 LICENSE_RESTRICTED 拒绝");

  for (const [state, reason] of [
    ["RESTRICTED", "NETWORK_UNAVAILABLE"],
    ["RESTRICTED", "USER_DISABLED"],
    ["RESTRICTED", "ENTITLEMENT_EXPIRED"],
    ["UNAUTHENTICATED", "SESSION_INVALID"],
  ] as const) {
    stub.set({ allowed: false, state, reason });
    await expectRestricted(() => generateMedia(workspace, "image", request), `授权失效（${reason}）后的媒体生成`);
  }
});
