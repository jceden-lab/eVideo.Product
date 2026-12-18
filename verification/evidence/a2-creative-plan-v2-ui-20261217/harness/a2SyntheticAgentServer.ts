// Verification-only loopback synthetic Chat model for the A2 Creative Plan v2 UI smoke test.
// It never calls any external model. It drives only the governed Agent tools.
import { appendFile } from "node:fs/promises";

const port = Number(process.env.EV_SYNTHETIC_PORT ?? "18644");
const logFile = process.env.EV_SYNTHETIC_LOG;
const model = "wp07-synthetic-chat";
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

function toolCall(name: string, args: unknown) {
  const id = `call_a2_ui_${Date.now()}_${++callIndex}`;
  return { kind: "tool" as const, id, name, arguments: JSON.stringify(args) };
}

function planInput() {
  const steps: Record<string, unknown>[] = [
    {
      key: "story", action: "writeStory", title: "写故事",
      description: "创建《云朵邮局的夏日奇遇》故事设定，确认标题、梗概与开场脚本。",
      story: {
        title: "云朵邮局的夏日奇遇",
        synopsis: "夏日小镇，九岁女孩林小满在云朵邮局发现了一封寄给未来自己的信，在云朵邮差的陪伴下开启一场温柔的小冒险。",
        script: "第一场：夏日午后的小镇。林小满推开云朵邮局的门，一封写着“寄给未来的林小满”的信从云朵信箱里飘落。",
      },
    },
    {
      key: "xiaoman", action: "writeCharacter", title: "小女孩林小满",
      description: "创建主角：九岁女孩林小满，穿黄色连衣裙、背帆布小包。",
      mode: "create", character: { name: "林小满", description: "九岁女孩，黄色连衣裙，背帆布小包，好奇又勇敢。" },
    },
    {
      key: "postman", action: "writeCharacter", title: "云朵邮差",
      description: "创建配角：会飞的云朵邮差，负责把信送到未来。",
      mode: "create", character: { name: "云朵邮差", description: "由柔软云朵变成的小邮差，戴着邮差帽，说话轻声细语。" },
    },
    {
      key: "town", action: "writeScene", title: "夏日小镇",
      description: "创建场景：阳光下的夏日小镇街道，蝉鸣、风铃与彩色屋檐。",
      mode: "create", scene: { name: "夏日小镇", description: "阳光下的夏日小镇街道，蝉鸣、风铃与彩色屋檐。" },
    },
    {
      key: "postoffice", action: "writeScene", title: "云朵邮局",
      description: "创建场景：漂浮着云朵的信件分拣大厅，窗口透进金色阳光。",
      mode: "create", scene: { name: "云朵邮局", description: "漂浮着云朵的信件分拣大厅，窗口透进金色阳光。" },
    },
  ];
  const shotTexts = [
    "夏日小镇远景，林小满沿着石板路跑向街角的云朵邮局。",
    "云朵邮局门口，林小满推开门，一封发光的信从云朵信箱飘落。",
    "云朵邮局大厅内，云朵邮差飞来，把信轻轻递到林小满手中。",
    "林小满和云朵邮差并肩站在窗口，望向洒满阳光的小镇与远处天空。",
  ];
  const sceneRefs = ["town", "town", "postoffice", "postoffice"];
  for (let i = 1; i <= 4; i++) {
    const nn = String(i).padStart(2, "0");
    steps.push({
      key: `shot${i}`, action: "writeShot", mode: "create",
      dependsOn: ["story", "xiaoman", "postman", "town", "postoffice"],
      title: `分镜 ${nn}`, description: `创建第 ${i} 个连续镜头：${shotTexts[i - 1]}`,
      shot: { order: i, sceneRef: sceneRefs[i - 1], characterRefs: ["xiaoman", "postman"], description: shotTexts[i - 1] },
    });
    steps.push({
      key: `img${i}`, action: "generateImage", dependsOn: [`shot${i}`],
      title: `镜头 ${nn} 图片`, description: `为第 ${i} 个镜头生成温暖治愈风格的图片（Mock 适配器）。`,
      request: { providerId: "loopback", modelId: "mock-image", prompt: `温暖治愈的儿童绘本风，${shotTexts[i - 1]}`, ratio: "16:9" },
    });
    steps.push({
      key: `vid${i}`, action: "generateVideo", dependsOn: [`img${i}`],
      title: `镜头 ${nn} 视频`, description: `以第 ${i} 个镜头的图片为首帧，生成 5 秒连续镜头（Mock 适配器）。`,
      request: { providerId: "loopback", modelId: "mock-video", prompt: `镜头缓慢推进，${shotTexts[i - 1]}`, firstFrameFromStepKey: `img${i}`, ratio: "16:9", duration: 5 },
    });
    steps.push({
      key: `adopt${i}`, action: "adoptMedia", dependsOn: [`vid${i}`, `shot${i}`],
      title: `登记镜头 ${nn} 成片素材`, description: `把第 ${i} 个镜头的 Mock 视频登记为工程素材，并引用到该镜头的 outputAssetIds。`,
      sourceStepKey: `vid${i}`, shotRef: `shot${i}`,
    });
  }
  return {
    title: "云朵邮局的夏日奇遇 · 4 镜头短片",
    goal: "创作一个温暖治愈风格的短剧片段：夏日小镇，小女孩在云朵邮局发现一封寄给未来自己的信；规划 4 个连续镜头，包含故事、角色、场景、分镜以及每个镜头的图片和视频生成步骤。",
    userRequest: "创作一个温暖治愈风格的短剧片段。故事发生在夏日小镇，一位小女孩在云朵邮局发现了一封寄给未来自己的信。请规划 4 个连续镜头，包含故事、角色、场景、分镜，并为每个镜头规划图片和视频生成步骤。",
    steps,
  };
}

function decide(messages: Message[]) {
  const last = messages.at(-1);
  const lastUser = [...messages].reverse().find(message => message.role === "user");
  const prompt = text(lastUser?.content).trim();
  if (last?.role === "tool") {
    const call = toolMessages(messages).at(-1);
    const result = parse(last.content);
    if (call?.name === "submitCreativePlanV2") {
      if (result?.status === "proposed") return { kind: "text" as const, content: "已整理多镜头 Creative Plan v2，请在计划卡片中查看故事、角色、场景、4 个镜头与依赖关系，并确认后执行。" };
      return { kind: "text" as const, content: "计划已提交，请以计划卡片显示的状态为准。" };
    }
    if (call?.name === "executeCreativePlan") {
      if (result?.status === "completed") return { kind: "text" as const, content: "已按已确认的多镜头计划完成全部步骤；请以计划卡片中的真实步骤状态和工程结果为准。" };
      if (result?.status === "failed") return { kind: "text" as const, content: "多镜头计划执行结束，存在失败或被阻塞的步骤；请查看计划卡片中的状态与失败原因，不会自动重试。" };
      return { kind: "text" as const, content: "多镜头计划执行尚未结束，请稍后刷新计划卡片查看状态。" };
    }
    return { kind: "text" as const, content: "请求已处理。" };
  }
  if (prompt.includes("已确认创作计划")) {
    const planId = prompt.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)?.[0];
    if (planId) return toolCall("executeCreativePlan", { planId });
    return { kind: "text" as const, content: "未在消息中找到计划 ID。" };
  }
  if (/云朵邮局|夏日奇遇|4\s*个连续镜头|多镜头/.test(prompt)) return toolCall("submitCreativePlanV2", planInput());
  return { kind: "text" as const, content: "请提交《云朵邮局的夏日奇遇》多镜头创作需求。" };
}

function sse(decision: ReturnType<typeof decide>) {
  const created = Math.floor(Date.now() / 1000);
  const chunks: string[] = [];
  const wrap = (delta: Record<string, unknown>, finish: string | null = null) => {
    chunks.push(`data: ${JSON.stringify({ id: "chatcmpl-a2-ui", object: "chat.completion.chunk", created, model, choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`);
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
        await appendFile(logFile, JSON.stringify({
          at: new Date().toISOString(), messages: messages.length, lastRole: messages.at(-1)?.role,
          decision: decision.kind === "tool" ? `tool:${decision.name}` : "text",
          ...(decision.kind === "tool" ? { args: decision.arguments.slice(0, 1000) } : { content: decision.content.slice(0, 200) }),
        }) + "\n");
      }
      return sse(decision);
    }
    return new Response("not found", { status: 404 });
  },
});

console.log(JSON.stringify({ listening: `http://127.0.0.1:${server.port}`, model }));
