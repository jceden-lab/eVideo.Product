/**
 * EVIDEO-V2-PRODUCT-MATURITY-M1 真实对话模型验收（负责人显式调用）。
 *
 * 只读复用负责人本机已有的 V1 模型配置与 DPAPI 凭据（不写入、不打印、不落盘密钥），
 * 在系统临时目录启动隔离的 Local Server，用真实对话模型走一遍：
 * 自然语言 → 真实 LLM 理解 → Creative Plan → 用户确认 → 受控工具执行 → 项目持久化。
 *
 * 用法：
 *   bun verification/m1RealChatAcceptance.ts --report "<输出摘要 JSON 路径>"
 * 可用环境变量覆盖（不需要也不接受密钥）：
 *   EV_M1_REAL_MODEL      指定使用 V1 配置中的哪个模型 ID（默认取 V1 默认 chat 模型）
 *   EV_M1_LEGACY_CATALOG  只读复制来源目录（默认 %LOCALAPPDATA%\eVideo\data\localModelCatalog）
 */
import { Database } from "bun:sqlite";
import { dlopen, ptr, read, toArrayBuffer } from "bun:ffi";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const args = process.argv.slice(2);
function argValue(name: string) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}
const reportPath = argValue("--report");
const legacyDirectory = process.env.EV_M1_LEGACY_CATALOG?.trim()
  || join(process.env.LOCALAPPDATA ?? "", "eVideo", "data", "localModelCatalog");

function fail(message: string): never {
  console.error(`FAILED: ${message}`);
  process.exitCode = 1;
  throw new Error(message);
}

// ---- 1. 只读读取负责人既有模型配置（复制到临时目录后读取，不改动原目录） ----
const copyRoot = await mkdtemp(join(tmpdir(), "evideo-m1-legacy-catalog-"));
for (const name of readdirSync(legacyDirectory)) {
  const source = join(legacyDirectory, name);
  if (statSync(source).isFile()) copyFileSync(source, join(copyRoot, name));
}
const legacyDb = new Database(join(copyRoot, "modelCatalog.sqlite"), { readonly: true });
const legacyRow = legacyDb.query("select config, keys from catalog where id = 1").get() as { config: string; keys: string } | null;
legacyDb.close();
rmSync(copyRoot, { recursive: true, force: true });
if (!legacyRow) fail("未找到负责人既有模型配置");
const legacyConfig = JSON.parse(legacyRow.config) as {
  connections: { id: string; name: string; protocolId: string; endpoint: string; enabled: boolean }[];
  models: { id: string; connectionId: string; remoteModelId: string; displayName: string; enabled: boolean; capabilities: { id: string }[] }[];
  defaults: { chat?: { connectionId: string; modelId: string } };
};
const legacyKeys = JSON.parse(legacyRow.keys) as Record<string, string>;

function unprotect(cipher: string) {
  if (process.platform !== "win32") fail("该验收只支持 Windows DPAPI");
  const system = join(process.env.SystemRoot ?? "C:/Windows", "System32");
  const crypt = dlopen(join(system, "crypt32.dll"), { CryptUnprotectData: { args: ["ptr", "ptr", "ptr", "ptr", "ptr", "u32", "ptr"], returns: "i32" } });
  const kernel = dlopen(join(system, "kernel32.dll"), { LocalFree: { args: ["ptr"], returns: "ptr" } });
  const bytes = Buffer.from(cipher, "base64");
  const source = new DataView(new ArrayBuffer(16));
  const target = new Uint8Array(16);
  source.setUint32(0, bytes.byteLength, true);
  source.setBigUint64(8, BigInt(ptr(bytes)), true);
  if (!crypt.symbols.CryptUnprotectData(ptr(source), null, null, null, null, 1, ptr(target))) fail("既有模型凭据无法由当前用户解密");
  const size = read.u32(ptr(target), 0);
  const address = read.u64(ptr(target), 8);
  const result = new Uint8Array(toArrayBuffer(address, 0, size));
  try { return new TextDecoder().decode(result); } finally { result.fill(0); kernel.symbols.LocalFree(address); }
}

const preferredModelId = process.env.EV_M1_REAL_MODEL?.trim();
const chatModels = legacyConfig.models.filter(model => model.enabled && model.capabilities.some(capability => capability.id === "chat"));
const chosen = (preferredModelId ? chatModels.find(model => model.id === preferredModelId) : undefined)
  ?? chatModels.find(model => legacyConfig.defaults.chat?.modelId === model.id)
  ?? chatModels[0];
if (!chosen) fail("既有模型配置中没有可用的对话模型");
const legacyConnection = legacyConfig.connections.find(connection => connection.id === chosen.connectionId);
if (!legacyConnection || !legacyConnection.enabled || legacyConnection.protocolId === "kling-video") fail("既有对话模型连接不可用");
const legacySecret = legacyKeys[legacyConnection.id] ? unprotect(legacyKeys[legacyConnection.id]!) : "";
if (!legacySecret) fail("既有对话模型连接没有可用凭据");

// ---- 2. 隔离数据目录与进程内模型目录宿主 ----
const root = await mkdtemp(join(tmpdir(), "evideo-m1-real-chat-"));
const dataDirectory = join(root, "data");
await mkdir(dataDirectory, { recursive: true });
process.env.TOONFLOW_DATA_DIR = dataDirectory;

const { setLocalModelCatalogHost } = await import("../toonflow/packages/modelCatalog/host.ts");
const { validateCatalogV2 } = await import("../toonflow/packages/modelCatalog/catalogV2.ts");
const {
  setModelExecutionMode, syntheticLoopbackConnectionId, syntheticLoopbackImageModelId, syntheticLoopbackVideoModelId,
} = await import("../toonflow/packages/modelCatalog/controlledExecution.ts");
const { startSyntheticLoopbackServer } = await import("../toonflow/apps/desktop/src/syntheticLoopback.ts");
const { createProductIdentity } = await import("../toonflow/packages/assets/productProfile.ts");
const { authorizedLicenseAuthority, cleanupServerLicenseEnforcement } = await import("./serverLicenseTestKit.ts");
const project = await import("../toonflow/apps/server/src/utils/project/index.ts");
const creative = await import("../toonflow/apps/server/src/utils/creativeRuns.ts");

const now = Date.now();
// 与受控内测桌面一致：本机合成连接只提供图片/视频合成能力（工程与验收用），不作为对话模型。
const syntheticLoopback = startSyntheticLoopbackServer();
setModelExecutionMode("controlledBeta");
const catalog = {
  connections: [
    {
      id: "eVideoOwnerRealChat",
      name: legacyConnection.name,
      protocolId: legacyConnection.protocolId,
      endpoint: legacyConnection.endpoint,
      enabled: true,
      config: { timeout: 120, retries: 0, headers: [], organization: "" },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: syntheticLoopbackConnectionId,
      name: "eVideo 本机合成模型",
      protocolId: "openai-completions",
      endpoint: `${syntheticLoopback.origin}/v1`,
      enabled: true,
      config: { timeout: 60, retries: 0, headers: [], organization: "" },
      createdAt: now,
      updatedAt: now,
    },
  ],
  models: [
    {
      id: chosen.id,
      connectionId: "eVideoOwnerRealChat",
      remoteModelId: chosen.remoteModelId,
      displayName: chosen.displayName,
      enabled: true,
      capabilities: [{ id: "chat" }],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: syntheticLoopbackImageModelId,
      connectionId: syntheticLoopbackConnectionId,
      remoteModelId: syntheticLoopbackImageModelId,
      displayName: "本机合成图片",
      enabled: true,
      capabilities: [{ id: "image", profile: { id: "loopbackImage", version: 1 } }],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: syntheticLoopbackVideoModelId,
      connectionId: syntheticLoopbackConnectionId,
      remoteModelId: syntheticLoopbackVideoModelId,
      displayName: "本机合成视频",
      enabled: true,
      capabilities: [{ id: "video", profile: { id: "loopbackVideo", version: 1 } }],
      createdAt: now,
      updatedAt: now,
    },
  ],
  defaults: {
    chat: { connectionId: "eVideoOwnerRealChat", modelId: chosen.id },
    image: { connectionId: syntheticLoopbackConnectionId, modelId: syntheticLoopbackImageModelId },
    video: { connectionId: syntheticLoopbackConnectionId, modelId: syntheticLoopbackVideoModelId },
  },
};
validateCatalogV2(catalog, { eVideoOwnerRealChat: "stored", [syntheticLoopbackConnectionId]: "stored" }, "production");
const snapshot = {
  revision: 1,
  schemaVersion: 2,
  writeEpoch: 1,
  catalog,
  credentialRefs: { eVideoOwnerRealChat: "stored", [syntheticLoopbackConnectionId]: "stored" },
  credentialStatus: { eVideoOwnerRealChat: "stored", [syntheticLoopbackConnectionId]: "stored" },
  compatibility: { catalogReadOnly: false, unavailable: [] },
  buildScope: "production",
};
setLocalModelCatalogHost({ read: () => snapshot as never, readSecret: () => legacySecret });

const { createApp } = await import("../toonflow/apps/server/src/app.ts");
const webRoot = join(root, "web");
await mkdir(webRoot, { recursive: true });
const app = await createApp({
  webRoot,
  dataDirectory,
  productIdentity: createProductIdentity("v2", "2.0.0"),
  licenseAuthority: authorizedLicenseAuthority(),
});
const server = app.listen(0, "127.0.0.1") as any;
await new Promise<void>((resolvePromise, reject) => {
  server.once("listening", resolvePromise);
  server.once("error", reject);
});
const base = `http://127.0.0.1:${server.address().port}`;
const headers = { "x-toonflow-workspace": "1", "content-type": "application/json" };

const summary: Record<string, unknown> = {
  stage: "EVIDEO_V2_PRODUCT_MATURITY_M1_REAL_LLM_ACCEPTANCE",
  at: new Date().toISOString(),
  runtime: `bun ${Bun.version}`,
  model: { id: chosen.id, displayName: chosen.displayName, protocol: legacyConnection.protocolId },
  checks: [] as { name: string; ok: boolean; detail?: string }[],
};
function check(name: string, ok: boolean, detail?: string) {
  (summary.checks as { name: string; ok: boolean; detail?: string }[]).push({ name, ok, ...(detail ? { detail } : {}) });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) process.exitCode = 1;
}

async function readEvents(response: Response) {
  const text = await response.text();
  const events = text.split("\n").map(line => line.trim()).filter(Boolean).map(line => {
    try { return JSON.parse(line) as Record<string, any>; } catch { return undefined; }
  }).filter((item): item is Record<string, any> => !!item);
  return { text, events };
}

function sanitize(value: string) {
  return legacySecret ? value.split(legacySecret).join("[REDACTED]") : value;
}

async function agentTurn(prompt: string, sessionFile?: string) {
  const response = await fetch(`${base}/api/agent`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      prompt, directory, providerId: "eVideoOwnerRealChat", modelId: chosen!.id,
      runId: crypto.randomUUID(), ...(sessionFile ? { sessionFile } : {}),
    }),
  });
  const { events } = await readEvents(response);
  if (response.status !== 200) fail(`/api/agent 返回 ${response.status}：${sanitize(events.map(event => event.message ?? "").join(" ")).slice(0, 300)}`);
  return events;
}

function toolCalls(events: Record<string, any>[]) {
  return events.filter(event => event.type === "tool" && event.tool?.status && event.tool.status !== "running")
    .map(event => ({ name: event.tool.name as string, status: event.tool.status as string, result: String(event.tool.result ?? "") }));
}

function assistantText(events: Record<string, any>[]) {
  return events.filter(event => event.type === "text" && event.done).map(event => String(event.content ?? "")).join("");
}

let directory = join(dataDirectory, "workspaces", "m1-real-chat");
await mkdir(directory, { recursive: true });
await project.initializeProject(directory);

try {
  // ---- 第 1 轮：真实 LLM 理解自然语言需求 ----
  console.log("[progress] 第 1 轮 /api/agent 请求发出");
  const turn1 = await agentTurn("请帮我创作一个包含 2 个镜头的短片：雨夜里，一只纸船顺着水流漂到石阶边停下。请先把故事、角色、场景和镜头整理成一份多镜头创作计划供我确认，不要直接执行。");
  console.log(`[progress] 第 1 轮返回，事件 ${turn1.length} 个`);
  let sessionFile = String(turn1.find(event => event.type === "session")?.file ?? "");
  const turn1Text = sanitize(assistantText(turn1));
  const turn1Tools = toolCalls(turn1);
  check("真实对话模型完成第一轮回复", turn1Text.trim().length > 0 || turn1Tools.length > 0, `文本 ${turn1Text.length} 字，工具 ${turn1Tools.map(item => item.name).join("、") || "无"}`);
  check("第一轮没有绕过确认直接执行", !turn1Tools.some(item => item.name.startsWith("executeCreative")), turn1Tools.map(item => item.name).join("、") || "无");

  // 若模型先追问，补一句让它给计划（最多两轮）。
  const proposedPlan = async () => (await creative.listPlans(directory)).find(item => item.status === "proposed");
  let plan = await proposedPlan();
  for (let attempt = 0; !plan && attempt < 2; attempt++) {
    console.log(`[progress] 追问第 ${attempt + 1} 次`);
    const followUp = await agentTurn("就按你建议的来，请直接给出完整的多镜头创作计划供我确认，先不要执行。", sessionFile);
    const more = toolCalls(followUp);
    turn1Tools.push(...more);
    plan = await proposedPlan();
    if (!plan && attempt === 0 && !sessionFile) sessionFile = String(followUp.find(event => event.type === "session")?.file ?? "");
  }
  check("真实 LLM 生成 Creative Plan（Schema 校验通过）", !!plan, plan ? `步骤 ${plan.steps.length} 个` : `工具调用：${turn1Tools.map(item => item.name).join("、") || "无"}`);
  if (!plan) fail("真实模型没有生成创作计划");
  check("真实 LLM 选择多镜头 Creative Plan v2", plan.version === 2, `计划版本 v${plan.version}，动作 ${(plan.steps as { action: string }[]).map(step => step.action).join("、")}`);

  summary.plan = {
    version: plan.version, title: plan.title, goal: plan.goal, status: plan.status,
    actions: (plan.steps as { action: string }[]).map(step => step.action),
  };

  // ---- 多轮上下文：同一会话继续对话 ----
  const beforeMessages = (await readFile(join(directory, ".agent", "sessions", sessionFile), "utf8").catch(() => "")).length;
  if (sessionFile) {
    console.log("[progress] 第 2 轮（多轮上下文）请求发出");
    const turn2 = await agentTurn("请把这份计划的标题改成《纸船靠岸》，其余内容保持不变，仍然先不要执行。", sessionFile);
    console.log(`[progress] 第 2 轮返回，事件 ${turn2.length} 个`);
    const sessionText = await readFile(join(directory, ".agent", "sessions", sessionFile), "utf8").catch(() => "");
    check("多轮上下文保持在同一会话", sessionText.length > beforeMessages && turn2.some(event => event.type === "done"), `会话记录 ${beforeMessages} → ${sessionText.length} 字节`);
  } else {
    check("多轮上下文保持在同一会话", false, "未取得会话文件");
  }

  // ---- 用户确认 → Agent 调用受控工具 → 项目持久化 ----
  // 第 2 轮可能提交了修订后的新计划；确认当前仍待确认的最新计划。
  const latest = (await proposedPlan()) ?? (await creative.listPlans(directory))[0]!;
  summary.confirmedPlan = { version: latest.version, title: latest.title, actions: (latest.steps as { action: string }[]).map(step => step.action) };
  const confirmResponse = await fetch(`${base}/api/creative/plans/confirm`, {
    method: "POST", headers, body: JSON.stringify({ directory, planId: latest.id, revision: latest.revision, decision: "approve" }),
  });
  check("用户确认创作计划", confirmResponse.status === 200, `HTTP ${confirmResponse.status}`);
  console.log("[progress] 确认后执行请求发出");
  const executeEvents = await agentTurn(`已确认创作计划 ${latest.id}。请调用 executeCreativePlan 按步骤执行尚未完成的内容。`, sessionFile || undefined);
  console.log(`[progress] 执行轮返回，事件 ${executeEvents.length} 个`);
  const executeTools = toolCalls(executeEvents);
  summary.executionTools = executeTools.map(item => `${item.name}:${item.status}`);
  const executedPlan = await creative.getPlan(directory, latest.id);
  const states = (executedPlan.steps as { action: string; state: string; error?: string }[]).map(step => `${step.action}:${step.state}`);
  summary.stepStates = states;
  const storyStep = (executedPlan.steps as { action: string; state: string }[]).find(step => step.action === "writeStory");
  check("Agent 调用受控工具执行已批准计划", executeTools.some(item => item.name === "executeCreativePlan") || states.some(item => !item.endsWith(":pending")), executeTools.map(item => item.name).join("、") || "无工具调用");
  check("故事步骤写入成功", storyStep?.state === "succeeded", states.join("，"));

  const projectAfter = JSON.parse(await readFile(join(directory, "project.json"), "utf8")) as any;
  summary.project = {
    revision: projectAfter.revision,
    storyTitle: projectAfter.story?.title ?? "",
    shots: projectAfter.shots?.length ?? 0,
    assets: projectAfter.assets?.length ?? 0,
  };
  check("项目数据已持久化（故事/镜头）", Boolean(projectAfter.story?.title) && (projectAfter.shots?.length ?? 0) > 0, `故事「${projectAfter.story?.title ?? ""}」，镜头 ${projectAfter.shots?.length ?? 0} 个，素材 ${projectAfter.assets?.length ?? 0} 个`);

  // ---- 媒体能力受限：真实图片/视频调用被阻止，不伪装成功 ----
  const mediaSteps = (executedPlan.steps as { action: string; state: string; error?: string }[]).filter(step => step.action === "generateImage" || step.action === "generateVideo");
  if (mediaSteps.length) {
    const blocked = mediaSteps.every(step => step.state === "succeeded" || (step.state === "failed" && /尚未开放|本机合成|内测/.test(step.error ?? "")) || step.state === "blocked");
    check("媒体步骤按受控能力处理（未开放的真实媒体返回受限状态）", blocked, mediaSteps.map(step => `${step.action}:${step.state}`).join("，"));
    summary.media = mediaSteps.map(step => ({ action: step.action, state: step.state, error: step.error ? sanitize(step.error).slice(0, 160) : undefined }));
  } else {
    check("媒体步骤按受控能力处理（未开放的真实媒体返回受限状态）", true, "本轮计划未包含媒体生成步骤");
  }

  // ---- 第二阶段：含媒体步骤的创作闭环（真实 LLM 只能查到并选用本机合成媒体模型） ----
  directory = join(dataDirectory, "workspaces", "m1-real-chat-media");
  await mkdir(directory, { recursive: true });
  await project.initializeProject(directory);
  console.log("[progress] 媒体阶段第 1 轮请求发出");
  const mediaTurn = await agentTurn("请帮我做一个包含 1 个镜头的短片，并把镜头图片的生成也放进创作计划：先用 listMediaModels 查看当前可用的图片模型，再用它返回的 providerId 和 modelId 规划生成图片步骤。先给出计划，不要执行。");
  console.log(`[progress] 媒体阶段第 1 轮返回，事件 ${mediaTurn.length} 个`);
  const mediaSession = String(mediaTurn.find(event => event.type === "session")?.file ?? "");
  const mediaTools = toolCalls(mediaTurn);
  console.log(`[debug] 媒体阶段工具：${mediaTools.map(item => `${item.name}:${item.status}:${sanitize(item.result).slice(0, 160)}`).join(" | ") || "无"}`);
  console.log(`[debug] 媒体阶段文本：${sanitize(assistantText(mediaTurn)).slice(0, 400)}`);
  summary.mediaTurnTools = mediaTools.map(item => `${item.name}:${item.status}`);
  let mediaPlan = (await creative.listPlans(directory)).find(item => item.status === "proposed");
  for (let attempt = 0; !mediaPlan && attempt < 2; attempt++) {
    console.log(`[progress] 媒体阶段追问第 ${attempt + 1} 次`);
    await agentTurn("就按你建议的来，请直接给出包含图片生成步骤的完整创作计划供我确认，先不要执行。", mediaSession || undefined);
    mediaPlan = (await creative.listPlans(directory)).find(item => item.status === "proposed");
  }
  check("真实 LLM 查询可用媒体模型并生成含媒体步骤的计划", !!mediaPlan && (mediaPlan.steps as { action: string }[]).some(step => step.action === "generateImage" || step.action === "generateVideo"),
    mediaPlan ? (mediaPlan.steps as { action: string }[]).map(step => step.action).join("、") : "未生成计划");
  if (mediaPlan) {
    summary.mediaPlan = { version: mediaPlan.version, title: mediaPlan.title, actions: (mediaPlan.steps as { action: string }[]).map(step => step.action) };
    const mediaRequests = (mediaPlan.steps as { action: string; request?: { providerId?: string; modelId?: string } }[])
      .filter(step => step.action === "generateImage" || step.action === "generateVideo")
      .map(step => `${step.request?.providerId}/${step.request?.modelId}`);
    summary.mediaRequests = mediaRequests;
    check("媒体步骤只能选用当前可执行的模型（本机合成）", mediaRequests.every(item => item.startsWith("eVideoSyntheticLoopback/")), mediaRequests.join("、") || "无");
    const mediaConfirm = await fetch(`${base}/api/creative/plans/confirm`, {
      method: "POST", headers, body: JSON.stringify({ directory, planId: mediaPlan.id, revision: mediaPlan.revision, decision: "approve" }),
    });
    check("用户确认含媒体的创作计划", mediaConfirm.status === 200, `HTTP ${mediaConfirm.status}`);
    console.log("[progress] 媒体阶段执行请求发出");
    const mediaExecute = await agentTurn(mediaPlan.version === 2
      ? `已确认创作计划 ${mediaPlan.id}。请调用 executeCreativePlan 按步骤执行尚未完成的内容。`
      : `已确认创作计划 ${mediaPlan.id}。请按顺序调用 executeCreativeStep 执行尚未完成的步骤。`, mediaSession || undefined);
    console.log(`[progress] 媒体阶段执行返回，事件 ${mediaExecute.length} 个`);
    let mediaExecuted = await creative.getPlan(directory, mediaPlan.id);
    // v1 单镜头计划按工具规则每次只执行一个步骤；按提示继续直到没有 pending 步骤。
    for (let round = 0; round < 4; round++) {
      const pending = (mediaExecuted.steps as { state: string }[]).some(step => step.state === "pending");
      if (!pending || (mediaExecuted.steps as { state: string }[]).some(step => step.state === "failed")) break;
      console.log(`[progress] 媒体阶段继续执行第 ${round + 1} 次`);
      await agentTurn(mediaPlan.version === 2
        ? "请继续调用 executeCreativePlan 执行尚未完成的步骤。"
        : "请继续调用 executeCreativeStep 执行下一个尚未完成的步骤。", mediaSession || undefined);
      mediaExecuted = await creative.getPlan(directory, mediaPlan.id);
    }
    const mediaStates = (mediaExecuted.steps as { action: string; state: string; error?: string }[]).map(step => `${step.action}:${step.state}`);
    summary.mediaStepStates = mediaStates;
    const artifacts = (mediaExecuted.steps as { action: string; artifacts: { path: string; mediaType: string }[] }[])
      .flatMap(step => step.artifacts ?? []);
    summary.mediaArtifacts = artifacts.map(item => `${item.mediaType}:${item.path}`);
    const artifactBytes = await Promise.all(artifacts.map(item => readFile(join(directory, item.path)).then(bytes => bytes.length, () => 0)));
    check("合成媒体步骤执行并产出真实文件", artifacts.length > 0 && artifactBytes.every(size => size > 0) && mediaStates.every(item => !item.endsWith(":failed")),
      `${mediaStates.join("，")}；产物 ${artifacts.map((item, index) => `${item.path}(${artifactBytes[index]} 字节)`).join("、") || "无"}`);
  }

  // ---- 模型错误处理：错误凭据返回明确失败原因 ----
  const wrongSecret = "evideo-invalid-key-for-error-path";
  setLocalModelCatalogHost({ read: () => snapshot as never, readSecret: () => wrongSecret });
  const errorEvents = await agentTurn("这是一次模型错误处理验证。");
  const errorMessage = sanitize(errorEvents.find(event => event.type === "error")?.message ?? assistantText(errorEvents));
  check("模型调用失败时返回原因", /失败|错误|401|Unauthorized|鉴权|无效/.test(errorMessage), errorMessage.slice(0, 120));
  setLocalModelCatalogHost({ read: () => snapshot as never, readSecret: () => legacySecret });
} catch (error) {
  check("验收脚本异常", false, sanitize(error instanceof Error ? error.message : String(error)).slice(0, 300));
} finally {
  await new Promise<void>(resolvePromise => server.close(() => resolvePromise()));
  syntheticLoopback.stop();
  cleanupServerLicenseEnforcement();
  setLocalModelCatalogHost();
  setModelExecutionMode("standard");
  const ok = (summary.checks as { ok: boolean }[]).every(item => item.ok);
  summary.result = ok ? "PASSED" : "FAILED";
  if (reportPath) {
    mkdirSync(resolve(reportPath, ".."), { recursive: true });
    writeFileSync(reportPath, `${JSON.stringify(summary, null, 2)}\n`, "utf8");
  }
  console.log(`\nRESULT: ${summary.result}`);
  const leftover = await readdir(join(directory, ".agent", "sessions")).catch(() => [] as string[]);
  summary.sessionFiles = leftover.length;
  if (resolve(root).startsWith(`${resolve(tmpdir())}\\`)) await rm(root, { recursive: true, force: true });
  // 进程内仍可能留有回环服务/连接池句柄，验收结束后直接退出。
  process.exit(ok ? 0 : 1);
}
