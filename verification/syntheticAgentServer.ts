import { appendFile } from "node:fs/promises";

const port = Number(process.env.EV_SYNTHETIC_PORT ?? "18444");
const logFile = process.env.EV_SYNTHETIC_LOG;
const model = "demo-openai-completions";
let callIndex = 0;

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

function latestPlan(messages: Message[]) {
  return toolMessages(messages).findLast(item => item.name === "submitCreativePlan" && item.data?.planId);
}

function planInput(revised: boolean) {
  return {
    title: revised ? "纸船靠岸镜头（两秒修订版）" : "纸船靠岸单镜头",
    goal: revised ? "制作一个两秒、纸船靠岸后停住的合成镜头流程。" : "制作一个纸船靠岸的短镜头流程。",
    steps: [{
      action: "localWrite",
      title: "写入镜头说明",
      description: revised ? "在项目内写入两秒修订计划，不覆盖已有文件。" : "在项目内写入首版镜头计划，不覆盖已有文件。",
      path: "outputs/local-shot-plan.txt",
      content: revised ? "synthetic single-shot plan: revised, 2 seconds, boat settles at shore\n" : "synthetic single-shot plan: initial, boat approaches shore\n",
    }],
  };
}

function toolCall(name: string, args: unknown) {
  const id = `call_synthetic_${Date.now()}_${++callIndex}`;
  return {
    kind: "tool" as const,
    id,
    name,
    arguments: JSON.stringify(args),
  };
}

function decide(messages: Message[]) {
  const last = messages.at(-1);
  const lastUser = [...messages].reverse().find(message => message.role === "user");
  const prompt = text(lastUser?.content).trim();

  if (last?.role === "tool") {
    const result = parse(last.content);
    const call = [...toolMessages(messages)].at(-1);
    if (call?.name === "executeCreativeStep") {
      if (result?.status === "completed") return { kind: "text" as const, content: "已按批准计划完成步骤，产物引用保存在计划记录中。" };
      if (result?.status === "failed" || result?.status === "cancelled") return { kind: "text" as const, content: "执行已停止，请查看步骤中的真实状态；不会自动重试。" };
      const step = Array.isArray(result?.steps) ? result.steps.find((item: any) => item.state === "pending") : undefined;
      if (step && result?.planId) return toolCall("executeCreativeStep", { planId: result.planId, stepId: step.id });
      return { kind: "text" as const, content: "当前没有可继续执行的步骤。" };
    }
    if (call?.name === "write" && /拒绝|不得|计划/.test(call.raw)) {
      return { kind: "text" as const, content: "服务端拒绝了计划外写入；未修改任何项目文件。" };
    }
    if (call?.name === "read") {
      return { kind: "text" as const, content: `只读检查完成：${call.raw.slice(0, 120)}` };
    }
    return { kind: "text" as const, content: "请求已处理。" };
  }

  if (prompt.includes("已确认创作计划")) {
    const plan = latestPlan(messages)?.data;
    const step = plan?.steps?.find((item: any) => item.state === "pending");
    if (plan?.planId && step) return toolCall("executeCreativeStep", { planId: plan.planId, stepId: step.id });
    return { kind: "text" as const, content: "计划没有待执行步骤。" };
  }
  if (/重新提交|改为两秒|修订计划/.test(prompt)) return toolCall("submitCreativePlan", planInput(true));
  if (/直接写入|计划外写入|不要经过计划/.test(prompt)) {
    return toolCall("write", { path: "outputs/unauthorized.txt", content: "must not be written" });
  }
  if (/只读|查看合成说明/.test(prompt)) return toolCall("read", { path: "synthetic-input.txt" });
  if (/^(你好|hi|hello)/i.test(prompt)) return { kind: "text" as const, content: "你好。当前是隔离的本机合成模型连接。" };
  return toolCall("submitCreativePlan", planInput(false));
}

function sse(decision: ReturnType<typeof decide>) {
  const created = Math.floor(Date.now() / 1000);
  const chunks: string[] = [];
  const wrap = (delta: Record<string, unknown>, finish: string | null = null) => {
    const payload = {
      id: "chatcmpl-synthetic",
      object: "chat.completion.chunk",
      created,
      model,
      choices: [{ index: 0, delta, finish_reason: finish }],
    };
    chunks.push(`data: ${JSON.stringify(payload)}\n\n`);
  };
  if (decision.kind === "text") {
    wrap({ role: "assistant", content: decision.content });
    wrap({}, "stop");
  } else {
    wrap({ role: "assistant", content: null, tool_calls: [{
      index: 0,
      id: decision.id,
      type: "function",
      function: { name: decision.name, arguments: "" },
    }] });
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
      const lastUserText = text([...messages].reverse().find(message => message.role === "user")?.content);
      if (lastUserText.includes("慢回复计划") && messages.at(-1)?.role === "tool" && decision.kind === "text") {
        await Bun.sleep(8000);
      }
      if (logFile) {
        await appendFile(logFile, JSON.stringify({
          at: new Date().toISOString(),
          messages: messages.length,
          lastRole: messages.at(-1)?.role,
          decision: decision.kind === "tool" ? `tool:${decision.name}` : "text",
        }) + "\n");
      }
      return sse(decision);
    }
    return new Response("not found", { status: 404 });
  },
});

console.log(JSON.stringify({ host: "127.0.0.1", port: server.port, model }));
