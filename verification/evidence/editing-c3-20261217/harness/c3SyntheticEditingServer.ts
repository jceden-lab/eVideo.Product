// Verification-only loopback synthetic Chat model for the EVIDEO-V2-C3 editing UI acceptance.
// It never calls any external model or network. It drives only the governed Agent tools
// (probeEditMedia → submitEditPlan) against an isolated synthetic project.
import { appendFileSync, readFileSync } from "node:fs";

const port = Number(process.env.EV_SYNTHETIC_PORT ?? "18655");
const logFile = process.env.EV_SYNTHETIC_LOG;
const model = "wp07-synthetic-chat";
let callIndex = 0;

type AssetMeta = { id: string; path: string; durationMs: number; width: number; height: number; hasAudio: boolean };
let assets: Record<string, AssetMeta> = {};
try {
  if (process.env.EV_C3_ASSETS) assets = JSON.parse(readFileSync(process.env.EV_C3_ASSETS, "utf8")) as Record<string, AssetMeta>;
} catch { assets = {}; }

type Message = {
  role: string;
  content?: unknown;
  tool_call_id?: string;
  tool_calls?: { id: string; function?: { name?: string; arguments?: string } }[];
};

function text(value: unknown) {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(item => item && typeof item === "object" && "text" in item ? String(item.text ?? "") : "").join("");
  return "";
}

function parse(value: unknown) {
  try { return JSON.parse(text(value)) as Record<string, any>; } catch { return undefined; }
}

function toolMessages(messages: Message[]) {
  const calls = new Map<string, string>();
  for (const message of messages) {
    for (const call of message.tool_calls ?? []) calls.set(call.id, call.function?.name ?? "");
  }
  return messages.flatMap(message => {
    if (message.role !== "tool" || !message.tool_call_id) return [];
    return [{ name: calls.get(message.tool_call_id) ?? "", data: parse(message.content), raw: text(message.content) }];
  });
}

function toolCall(name: string, args: unknown) {
  const id = `call_c3_ui_${Date.now()}_${++callIndex}`;
  return { kind: "tool" as const, id, name, arguments: JSON.stringify(args) };
}

const output720p30 = { width: 1280, height: 720, fps: 30, format: "mp4", videoCodec: "libx264", audioCodec: "aac", fit: "contain" };
const output1080p30 = { width: 1920, height: 1080, fps: 30, format: "mp4", videoCodec: "libx264", audioCodec: "aac", fit: "contain" };

function mainPlan() {
  const a = assets.A;
  const b = assets.B;
  if (!a || !b) throw new Error("隔离项目缺少合成素材 A/B 元数据");
  return {
    title: "两段素材合成 · 720p 成片",
    request: "把两段素材合并并按顺序裁剪，输出 1280×720 / 30fps 成片",
    output: output720p30,
    clips: [
      { assetId: a.id, order: 1, sourceStartMs: 0, sourceEndMs: 2500, enabled: true },
      { assetId: b.id, order: 2, sourceStartMs: 300, sourceEndMs: 1800, enabled: true },
      { assetId: a.id, order: 3, sourceStartMs: 3000, sourceEndMs: 4000, enabled: true },
    ],
  };
}

function longPlan(endMs: number, title: string, request: string, options: { output?: typeof output1080p30; repeat?: number } = {}) {
  const c = assets.C;
  if (!c) throw new Error("隔离项目缺少合成素材 C 元数据");
  const clips = Array.from({ length: options.repeat ?? 1 }, (_, index) => ({
    assetId: c.id,
    order: index + 1,
    sourceStartMs: 0,
    sourceEndMs: Math.min(endMs, c.durationMs),
    enabled: true,
  }));
  return {
    title,
    request,
    output: options.output ?? output720p30,
    clips,
  };
}

function planForPrompt(prompt: string) {
  if (/取消测试/.test(prompt)) return longPlan(30000, "取消测试 · 长片段", "用长片段验证取消正在执行的渲染任务", { output: output1080p30 });
  if (/中断测试/.test(prompt)) return longPlan(30000, "中断测试 · 长片段", "用长片段验证关闭应用后中断与显式重试", { output: output1080p30, repeat: 2 });
  if (/失败测试/.test(prompt)) return longPlan(30000, "失败测试 · 长片段", "用长片段验证渲染失败状态与显式重试", { output: output1080p30 });
  if (/登记测试/.test(prompt)) return longPlan(30000, "登记测试 · 长片段", "用长片段验证登记失败只重做登记", { output: output1080p30 });
  if (/重启登记/.test(prompt)) return longPlan(30000, "重启登记 · 长片段", "用长片段验证 finalizing 阶段重启恢复", { output: output1080p30 });
  if (/剪辑|成片|合并|裁剪/.test(prompt)) return mainPlan();
  return undefined;
}

function revisedPlan(prompt: string, messages: Message[]) {
  const submitted = toolMessages(messages).findLast(item => item.name === "submitEditPlan" && item.data?.plan?.id);
  const plan = submitted?.data?.plan;
  if (!plan) return undefined;
  const clips = (plan.clips as Record<string, any>[]).map(clip => ({
    clipId: clip.clipId,
    assetId: clip.assetId,
    order: clip.order,
    sourceStartMs: clip.sourceStartMs,
    sourceEndMs: clip.sourceEndMs,
    enabled: clip.enabled,
  }));
  if (clips[1]) {
    clips[1]!.sourceStartMs = 200;
    clips[1]!.sourceEndMs = 1200;
  }
  return {
    planId: plan.id as string,
    expectedRevision: plan.revision as number,
    title: `${String(plan.title).replace(/\s*（修订）$/, "")}（修订）`,
    request: prompt.slice(0, 2000),
    output: plan.output,
    clips,
  };
}

function decide(messages: Message[]) {
  const last = messages.at(-1);
  const lastUser = [...messages].reverse().find(message => message.role === "user");
  const prompt = text(lastUser?.content).trim();
  if (last?.role === "tool") {
    const call = toolMessages(messages).at(-1);
    const result = parse(last.content);
    if (call?.name === "probeEditMedia") {
      const plan = planForPrompt(prompt);
      if (!plan) return { kind: "text" as const, content: "未识别剪辑需求；请描述需要合并与裁剪的素材。" };
      return toolCall("submitEditPlan", plan);
    }
    if (call?.name === "submitEditPlan") {
      const plan = result?.plan;
      if (plan?.id) return { kind: "text" as const, content: `已整理结构化剪辑计划：${plan.title}（第 ${plan.revision} 版，${plan.clips?.length ?? 0} 个片段）。请在卡片中调整片段并确认批准后，再开始本地渲染。` };
      return { kind: "text" as const, content: "剪辑计划已更新，请以卡片显示的版本与状态为准。" };
    }
    if (call?.name === "startEditRender") return { kind: "text" as const, content: "已提交本地渲染任务，请以卡片显示的进度与状态为准。" };
    return { kind: "text" as const, content: "请求已处理。" };
  }
  if (/修订|调整片段|把第二段/.test(prompt)) {
    const revised = revisedPlan(prompt, messages);
    if (revised) return toolCall("submitEditPlan", revised);
    return { kind: "text" as const, content: "还没有可修订的剪辑计划。" };
  }
  const plan = planForPrompt(prompt);
  if (!plan) return { kind: "text" as const, content: "请提出剪辑需求（合并、排序、裁剪本地视频），例如：请把两段素材剪成一段 720p 成片。" };
  const firstAssetId = plan.clips[0]!.assetId;
  return toolCall("probeEditMedia", { assetId: firstAssetId });
}

function sse(decision: ReturnType<typeof decide>) {
  const created = Math.floor(Date.now() / 1000);
  const chunks: string[] = [];
  const wrap = (delta: Record<string, unknown>, finish: string | null = null) => {
    chunks.push(`data: ${JSON.stringify({ id: "chatcmpl-c3-ui", object: "chat.completion.chunk", created, model, choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`);
  };
  if (decision.kind === "text") {
    wrap({ role: "assistant", content: decision.content });
    wrap({}, "stop");
  } else {
    wrap({ role: "assistant", content: null, tool_calls: [{ index: 0, id: decision.id, type: "function", function: { name: decision.name, arguments: "" } }] });
    wrap({ tool_calls: [{ index: 0, function: { arguments: decision.arguments } }] });
    wrap({}, "tool_calls");
  }
  chunks.push("data: [DONE]\n\n");
  return new Response(chunks.join(""), { headers: { "content-type": "text/event-stream; charset=utf-8" } });
}

const server = Bun.serve({
  hostname: "127.0.0.1",
  port,
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/v1/models" && request.method === "GET") {
      return Response.json({ object: "list", data: [{ id: model, object: "model" }] });
    }
    if (url.pathname === "/v1/chat/completions" && request.method === "POST") {
      const body = await request.json() as { messages?: Message[] };
      const messages = body.messages ?? [];
      const decision = decide(messages);
      if (logFile) {
        appendFileSync(logFile, JSON.stringify({
          at: new Date().toISOString(), messages: messages.length, lastRole: messages.at(-1)?.role,
          decision: decision.kind === "tool" ? `tool:${decision.name}` : "text",
          ...(decision.kind === "tool" ? { args: decision.arguments.slice(0, 1200) } : { content: decision.content.slice(0, 200) }),
        }) + "\n");
      }
      return sse(decision);
    }
    return new Response("not found", { status: 404 });
  },
});

console.log(JSON.stringify({ listening: `http://127.0.0.1:${server.port}`, model }));
