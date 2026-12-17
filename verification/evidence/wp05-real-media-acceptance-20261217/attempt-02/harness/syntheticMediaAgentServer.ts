import { appendFile, readFile } from "node:fs/promises";

const port = Number(process.env.EV_SYNTHETIC_PORT ?? "18446");
const logFile = process.env.EV_SYNTHETIC_LOG;
const providerFile = process.env.EV_KLING_PROVIDER_FILE;
const model = "wp05-synthetic-chat";
let callIndex = 0;

type Message = {
  role: string;
  content?: unknown;
  tool_call_id?: string;
  tool_calls?: { id: string; function?: { name?: string; arguments?: string } }[];
};

type ToolMessage = {
  name: string;
  data?: Record<string, any>;
};

function text(value: unknown) {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(item => item && typeof item === "object" && "text" in item ? String(item.text ?? "") : "").join("");
  return "";
}

function parse(value: unknown) {
  try { return JSON.parse(text(value)) as Record<string, any>; } catch { return undefined; }
}

function toolMessages(messages: Message[]): ToolMessage[] {
  const calls = new Map<string, string>();
  for (const message of messages) {
    for (const call of message.tool_calls ?? []) calls.set(call.id, call.function?.name ?? "");
  }
  return messages.flatMap(message => {
    if (message.role !== "tool" || !message.tool_call_id) return [];
    const data = parse(message.content);
    return data ? [{ name: calls.get(message.tool_call_id) ?? "", data }] : [];
  });
}

function latestPlanState(messages: Message[]) {
  return toolMessages(messages).findLast(item =>
    (item.name === "submitCreativePlan" || item.name === "executeCreativeStep")
      && typeof item.data?.planId === "string"
      && Array.isArray(item.data?.steps));
}

async function providerId() {
  if (!providerFile) throw new Error("缺少 EV_KLING_PROVIDER_FILE");
  const value = (await readFile(providerFile, "utf8")).trim();
  if (!value) throw new Error("Kling provider ID 为空");
  return value;
}

async function planInput() {
  const provider = await providerId();
  return {
    title: "雨夜纸船单镜头",
    goal: "完成一个 3 秒单镜头：先用 Kling Image 4.0 生成 2K、16:9 单张首帧，再用该首帧通过 Kling Video 4.5 Preview 生成 1080p、3 秒视频。",
    steps: [
      {
        title: "生成 2K 单张首帧图片",
        description: "调用 Kling Image 4.0 生成 1 张 2K、16:9 的单张图片，作为下一步视频首帧。本步骤可能产生图片费用。",
        action: "generateImage",
        request: {
          providerId: provider,
          modelId: "kling-image-4.0",
          prompt: "雨夜海边的电影感写实单镜头。一艘白色折纸船从画面左侧缓缓漂向岸边石阶，最后停在石阶旁；柔和路灯、细雨、海面倒影，构图干净，主体清晰。",
          ratio: "16:9",
          size: "2k",
          other: { resultType: "single", n: 1 },
        },
      },
      {
        title: "用首帧生成 3 秒视频",
        description: "调用 Kling Video 4.5 Preview 执行 Image to Video。首帧来自第 1 步，分辨率 1080p、时长 3 秒、画幅比例 16:9。本步骤可能产生视频费用。",
        action: "generateVideo",
        request: {
          providerId: provider,
          modelId: "kling-video-4.5-preview",
          prompt: "保持首帧中的纸船、海岸、石阶与雨夜光线，镜头缓慢前推；纸船在水中轻轻漂到石阶旁停住，雨滴与水纹自然，稳定单镜头。",
          ratio: "16:9",
          resolution: "1080p",
          duration: 3,
          firstFrameFromStep: 1,
        },
      },
    ],
  };
}

function toolCall(name: string, args: unknown) {
  const id = `call_wp05_${Date.now()}_${++callIndex}`;
  return {
    kind: "tool" as const,
    id,
    name,
    arguments: JSON.stringify(args),
  };
}

async function decide(messages: Message[]) {
  const last = messages.at(-1);
  const calls = toolMessages(messages);
  const lastCall = calls.at(-1);

  if (last?.role === "tool") {
    if (lastCall?.name === "submitCreativePlan") {
      return {
        kind: "text" as const,
        content: "计划已提交。请你在应用界面核对模型、参数、提示词和费用后修改或确认计划。",
      };
    }
    if (lastCall?.name === "executeCreativeStep") {
      const data = lastCall.data;
      const status = typeof data?.status === "string" ? data.status : "";
      const steps = Array.isArray(data?.steps) ? data.steps : [];
      if (status === "completed" || steps.every((step: any) => step?.state === "succeeded")) {
        return {
          kind: "text" as const,
          content: "计划中的图片和视频步骤均已完成。请你在应用界面预览并分别采用图片和视频，然后关闭并重新打开项目核对恢复。",
        };
      }
      if (["failed", "cancelled", "rejected"].includes(status)
        || steps.some((step: any) => ["failed", "unknown", "interrupted"].includes(step?.state))) {
        return {
          kind: "text" as const,
          content: "执行已停止。请检查步骤的真实状态；不会自动重试，也不会回退到其他模型。",
        };
      }
      const imageReady = steps.some((step: any) => step?.index === 1 && step?.state === "succeeded");
      const videoPending = steps.some((step: any) => step?.index === 2 && step?.state === "pending");
      if (imageReady && videoPending) {
        return {
          kind: "text" as const,
          content: "首帧图片步骤已完成。请负责人在应用内核对图片与费用；核对后回复“继续执行视频步骤”。",
        };
      }
      return { kind: "text" as const, content: "当前没有可继续执行的已批准步骤。" };
    }
    return { kind: "text" as const, content: "请求已处理。" };
  }

  const lastUser = [...messages].reverse().find(message => message.role === "user");
  const prompt = text(lastUser?.content).trim();
  const planState = latestPlanState(messages);

  if (prompt.includes("继续执行视频步骤")) {
    const pending = planState?.data?.steps?.find((step: any) => step?.state === "pending");
    if (planState?.data?.planId && pending?.id) {
      return toolCall("executeCreativeStep", { planId: planState.data.planId, stepId: pending.id });
    }
    return { kind: "text" as const, content: "没有待执行的视频步骤。" };
  }
  if (prompt.includes("已确认创作计划")) {
    const pending = planState?.data?.steps?.find((step: any) => step?.state === "pending");
    if (planState?.data?.planId && pending?.id) {
      return toolCall("executeCreativeStep", { planId: planState.data.planId, stepId: pending.id });
    }
    return { kind: "text" as const, content: "当前计划没有待执行步骤。" };
  }

  let plan;
  try {
    plan = await planInput();
  } catch (error) {
    return { kind: "text" as const, content: error instanceof Error ? error.message : "无法读取隔离连接标识。" };
  }
  return toolCall("submitCreativePlan", plan);
}

function sse(decision: Awaited<ReturnType<typeof decide>>) {
  const created = Math.floor(Date.now() / 1000);
  const chunks: string[] = [];
  const wrap = (delta: Record<string, unknown>, finish: string | null = null) => {
    const payload = {
      id: "chatcmpl-wp05-synthetic",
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
    if (url.pathname === "/health" && request.method === "GET") {
      return Response.json({ ok: true, model, host: "127.0.0.1", port: server.port });
    }
    if (url.pathname === "/v1/models" && request.method === "GET") {
      return Response.json({ object: "list", data: [{ id: model, object: "model" }] });
    }
    if (url.pathname === "/v1/chat/completions" && request.method === "POST") {
      const body = await request.json() as { messages?: Message[] };
      const messages = body.messages ?? [];
      const decision = await decide(messages);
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
