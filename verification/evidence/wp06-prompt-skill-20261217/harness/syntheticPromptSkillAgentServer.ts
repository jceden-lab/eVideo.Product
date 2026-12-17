import { appendFile } from "node:fs/promises";

const port = Number(process.env.EV_SYNTHETIC_PORT ?? "18447");
const logFile = process.env.EV_SYNTHETIC_LOG;
const model = "wp06-synthetic-chat";
let callIndex = 0;

type Message = {
  role: string;
  content?: unknown;
  tool_call_id?: string;
  tool_calls?: { id: string; function?: { name?: string; arguments?: string } }[];
};
type ToolResult = { name: string; args: Record<string, any>; data: Record<string, any>; raw: string; index: number };

function text(value: unknown) {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(item => item && typeof item === "object" && "text" in item ? String(item.text ?? "") : "").join("");
  return "";
}

function parse(value: unknown) {
  try {
    const parsed = JSON.parse(text(value));
    return parsed && typeof parsed === "object" ? parsed as Record<string, any> : undefined;
  } catch { return undefined; }
}

function toolResults(messages: Message[]): ToolResult[] {
  const calls = new Map<string, { name: string; args: Record<string, any> }>();
  for (const message of messages) {
    for (const call of message.tool_calls ?? []) {
      calls.set(call.id, { name: call.function?.name ?? "", args: parse(call.function?.arguments) ?? {} });
    }
  }
  const results: ToolResult[] = [];
  messages.forEach((message, index) => {
    if (message.role !== "tool" || !message.tool_call_id) return;
    const call = calls.get(message.tool_call_id);
    const data = parse(message.content);
    if (call && data) results.push({ ...call, data, raw: text(message.content), index });
  });
  return results;
}

function sinceLastUser(messages: Message[]) {
  let lastUser = -1;
  messages.forEach((message, index) => { if (message.role === "user") lastUser = index; });
  return { prompt: text(messages[lastUser]?.content).trim(), results: toolResults(messages).filter(result => result.index > lastUser) };
}

function toolCall(name: string, args: unknown) {
  const id = `call_wp06_${Date.now()}_${++callIndex}`;
  return { kind: "tool" as const, id, name, arguments: JSON.stringify(args) };
}

function skillNames(result?: ToolResult) {
  return Array.isArray(result?.data?.skills) ? result.data.skills.map((skill: any) => String(skill?.name ?? "")) : [];
}

function pickSkill(result: ToolResult | undefined) {
  const skills = Array.isArray(result?.data?.skills) ? result.data.skills : [];
  return skills[0];
}

function optimizedPrompt(skillContent: string, original: string) {
  const marker = skillContent.match(/【[^】]+】/)?.[0];
  const suffix = skillContent.match(/以“([^”]+)”结尾/)?.[1];
  if (!marker || !suffix) return undefined;
  return `${marker}${original}，${suffix}。`;
}

function planInput(messages: Message[], results: ToolResult[], revised = false) {
  const imageSkill = pickSkill(results[0]);
  const videoSkill = pickSkill(results[1]);
  const imageRead = results[2]?.data;
  const videoRead = results[3]?.data;
  if (!imageSkill || !videoSkill || typeof imageRead?.content !== "string" || typeof videoRead?.content !== "string") return undefined;
  const imageOriginal = "雨夜海边，一艘白色纸船从左侧缓缓漂向石阶，柔和路灯、细雨与海面倒影。";
  const videoOriginal = "镜头缓慢前推，纸船在水面轻轻漂到石阶旁停住，雨滴与水纹自然。";
  const imagePrompt = optimizedPrompt(imageRead.content, imageOriginal);
  const videoPrompt = optimizedPrompt(videoRead.content, videoOriginal);
  if (!imagePrompt || !videoPrompt) return undefined;
  return {
    title: revised ? "雨夜纸船单镜头（规范优化修订版）" : "雨夜纸船单镜头（模型提示词规范版）",
    goal: revised
      ? "根据合成模型提示词规范优化后的单镜头计划：先生成图片首帧，再生成 3 秒视频。"
      : "使用模型专属提示词规范优化单镜头提示词：先生成 2K 图片首帧，再以首帧生成 3 秒 1080p 视频。",
    steps: [
      {
        action: "generateImage",
        title: "生成 2K 单张首帧图片",
        description: "按 Kling Image 4.0 提示词规范优化最终提示词后生成一张 2K、16:9 图片。",
        request: {
          providerId: "eVideoMock",
          modelId: "kling-image-4.0",
          prompt: imagePrompt,
          ratio: "16:9",
          size: "2k",
          other: { resultType: "single", n: 1 },
        },
        originalPrompt: imageOriginal,
        promptSkill: imageSkill.name,
      },
      {
        action: "generateVideo",
        title: "使用首帧生成 3 秒视频",
        description: "按 Kling Video 4.5 Preview 提示词规范优化最终提示词后，以第 1 步图片为首帧生成 1080p、3 秒视频。",
        request: {
          providerId: "eVideoMock",
          modelId: "kling-video-4.5-preview",
          prompt: videoPrompt,
          ratio: "16:9",
          resolution: "1080p",
          duration: 3,
          firstFrameFromStep: 1,
        },
        originalPrompt: videoOriginal,
        promptSkill: videoSkill.name,
      },
    ],
  };
}

function decide(messages: Message[]) {
  const last = messages.at(-1);
  const { prompt, results } = sinceLastUser(messages);

  if (last?.role === "tool") {
    const count = results.length;
    if (count === 1) return toolCall("listModelPromptSkills", { modelId: "kling-video-4.5-preview", capability: "video" });
    if (count === 2) {
      const skill = pickSkill(results[0]);
      if (!skill?.name) return { kind: "text" as const, content: "没有查询到图片模型提示词规范。" };
      return toolCall("skillOperator", { action: "read", name: skill.name, scope: skill.scope });
    }
    if (count === 3) {
      const skill = pickSkill(results[1]);
      if (!skill?.name) return { kind: "text" as const, content: "没有查询到视频模型提示词规范。" };
      return toolCall("skillOperator", { action: "read", name: skill.name, scope: skill.scope });
    }
    if (count === 4) {
      const input = planInput(messages, results, false);
      if (!input) return { kind: "text" as const, content: "提示词规范正文缺少可识别的合成规则，未提交计划。" };
      return toolCall("submitCreativePlan", input);
    }
    if (count === 5) {
      return { kind: "text" as const, content: "已按所选模型读取对应的提示词规范并提交计划。请查看计划卡中的规范名称、原始提示词与最终提示词，再修改或确认。" };
    }
    if (results.at(-1)?.name === "executeCreativeStep") {
      return { kind: "text" as const, content: "本轮是合成提示词规范验收，不调用真实媒体模型，不执行生成步骤。" };
    }
    return { kind: "text" as const, content: "请求已处理。" };
  }

  if (prompt.includes("已确认创作计划")) {
    return { kind: "text" as const, content: "已收到计划确认。本轮为合成模型提示词规范验证，不调用真实媒体模型，计划保持已批准状态。" };
  }
  if (/修订|重新提交/.test(prompt)) {
    return toolCall("submitCreativePlan", planInput(messages, results, true) ?? {});
  }
  if (/雨夜纸船|单镜头|提示词规范/.test(prompt)) {
    return toolCall("listModelPromptSkills", { modelId: "kling-image-4.0", capability: "image" });
  }
  return { kind: "text" as const, content: "请描述一个单镜头创作需求。" };
}

function sse(decision: ReturnType<typeof decide>) {
  const created = Math.floor(Date.now() / 1000);
  const chunks: string[] = [];
  const wrap = (delta: Record<string, unknown>, finish: string | null = null) => {
    const payload = {
      id: "chatcmpl-wp06-synthetic",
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
      if (logFile) {
        const { prompt, results } = sinceLastUser(messages);
        await appendFile(logFile, JSON.stringify({
          at: new Date().toISOString(),
          messages: messages.length,
          lastRole: messages.at(-1)?.role,
          prompt: prompt.slice(0, 120),
          toolResults: results.map(result => ({ name: result.name, args: { modelId: result.args?.modelId, capability: result.args?.capability, action: result.args?.action, name: result.args?.name }, skills: skillNames(result) })),
          decision: decision.kind === "tool" ? { tool: decision.name, args: JSON.parse(decision.arguments) } : { text: decision.content },
        }) + "\n");
      }
      return sse(decision);
    }
    return new Response("not found", { status: 404 });
  },
});

console.log(JSON.stringify({ host: "127.0.0.1", port: server.port, model }));
