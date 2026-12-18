// Verification-only loopback Chat model for EVIDEO-V2-PHASE2-E2E-ACCEPTANCE.
// It never calls any external model or network. It only drives the governed Agent tools.
//
// The synthetic model deliberately does NOT receive asset IDs or file paths from the user.
// For the editing turn it first calls the ordinary `read` tool on project.json, derives the
// shot order from shots[].order and shots[].outputAssetIds, probes every selected video via
// probeEditMedia, and only then submits the structured EditPlan.
import { appendFileSync, writeFileSync } from "node:fs";

const port = Number(process.env.EV_SYNTHETIC_PORT ?? "18668");
const logFile = process.env.EV_SYNTHETIC_LOG;
const contractFile = process.env.EV_SYNTHETIC_CONTRACT;
const model = "wp07-synthetic-chat";
let callIndex = 0;
let contractWritten = false;

type Message = {
  role: string;
  content?: unknown;
  tool_call_id?: string;
  tool_calls?: { id: string; function?: { name?: string; arguments?: string } }[];
};

type ParsedTool = {
  name: string;
  data?: Record<string, any>;
  raw: string;
  callArgs?: Record<string, any>;
};

function text(value: unknown) {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(item => item && typeof item === "object" && "text" in item ? String(item.text ?? "") : "").join("");
  if (value && typeof value === "object" && "text" in value) return String((value as { text?: unknown }).text ?? "");
  return "";
}

function parse(value: unknown) {
  try { return JSON.parse(text(value)) as Record<string, any>; } catch { return undefined; }
}

function allToolMessages(messages: Message[]): ParsedTool[] {
  const calls = new Map<string, { name: string; args?: Record<string, any> }>();
  for (const message of messages) {
    for (const call of message.tool_calls ?? []) {
      let args: Record<string, any> | undefined;
      try { args = JSON.parse(call.function?.arguments ?? ""); } catch { args = undefined; }
      calls.set(call.id, { name: call.function?.name ?? "", args });
    }
  }
  return messages.flatMap(message => {
    if (message.role !== "tool" || !message.tool_call_id) return [];
    const raw = text(message.content);
    const call = calls.get(message.tool_call_id);
    return [{ name: call?.name ?? "", data: parse(raw), raw, callArgs: call?.args }];
  });
}

function indexOfLastUser(messages: Message[]) {
  for (let index = messages.length - 1; index >= 0; index--) {
    if (messages[index]?.role === "user") return index;
  }
  return -1;
}

function turnTools(messages: Message[]) {
  const lastUserIndex = indexOfLastUser(messages);
  if (lastUserIndex < 0) return allToolMessages(messages);
  return allToolMessages(messages.slice(lastUserIndex + 1));
}

function lastUserPrompt(messages: Message[]) {
  const lastUser = [...messages].reverse().find(message => message.role === "user");
  return text(lastUser?.content).trim();
}

function uuidCount(value: string) {
  return (value.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi) ?? []).length;
}

function isProject(value: Record<string, any> | undefined): value is Record<string, any> {
  return !!value && value.format === "eVideoProject" && typeof value.id === "string" && Array.isArray(value.shots) && Array.isArray(value.assets);
}

function latestProject(tools: ParsedTool[]) {
  return [...tools].reverse().find(item => item.name === "read" && isProject(parse(item.raw)))?.data as Record<string, any> | undefined;
}

function orderedShotVideos(project: Record<string, any>) {
  const assets = new Map<string, Record<string, any>>();
  for (const asset of project.assets as Record<string, any>[]) {
    if (asset && typeof asset.id === "string") assets.set(asset.id, asset);
  }
  return [...(project.shots as Record<string, any>[])]
    .sort((left, right) => Number(left.order) - Number(right.order))
    .flatMap(shot => (Array.isArray(shot.outputAssetIds) ? shot.outputAssetIds : [])
      .map((assetId: string) => assets.get(assetId))
      .filter((asset: Record<string, any> | undefined) => !!asset && asset.kind === "video" && asset.origin === "original")
      .slice(0, 1)
      .map((asset: Record<string, any>) => ({
        shotId: shot.id as string,
        shotOrder: Number(shot.order),
        shotDescription: String(shot.description ?? ""),
        assetId: asset.id as string,
        path: asset.path as string,
        sha256: asset.sha256 as string | undefined,
        origin: asset.origin as string,
      })));
}

function log(entry: Record<string, unknown>) {
  if (!logFile) return;
  appendFileSync(logFile, JSON.stringify({ at: new Date().toISOString(), ...entry }) + "\n");
}

function writeContract(body: Record<string, any>) {
  if (contractWritten || !contractFile) return;
  contractWritten = true;
  const messages = Array.isArray(body.messages) ? body.messages as Message[] : [];
  const systemText = messages.filter(item => item.role === "system" || item.role === "developer").map(item => text(item.content)).join("\n");
  const toolNames = Array.isArray(body.tools)
    ? body.tools.map((item: any) => item?.function?.name).filter((name: unknown): name is string => typeof name === "string")
    : [];
  writeFileSync(contractFile, `${JSON.stringify({
    capturedAt: new Date().toISOString(),
    model,
    endpoint: `http://127.0.0.1:${port}/v1`,
    requestToolNames: toolNames,
    systemPromptLength: systemText.length,
    systemMentionsProjectJson: systemText.includes("project.json"),
    systemMentionsProbeEditMedia: systemText.includes("probeEditMedia"),
    systemMentionsSubmitEditPlan: systemText.includes("submitEditPlan"),
    systemMentionsEditPlanAssetConstraint: systemText.includes("只填写 clipId"),
  }, null, 2)}\n`, "utf8");
}

function toolCall(name: string, args: unknown) {
  const id = `call_phase2_e2e_${Date.now()}_${++callIndex}`;
  return { kind: "tool" as const, id, name, arguments: JSON.stringify(args) };
}

function creativePlanInput() {
  const shots = [
    {
      order: 1,
      sceneRef: "town",
      characterRefs: ["xiaoxing"],
      description: "夕阳下，风车镇的木风车缓缓转动，小星沿着石板路跑向星灯工坊。",
    },
    {
      order: 2,
      sceneRef: "workshop",
      characterRefs: ["xiaoxing", "aluo"],
      description: "星灯工坊内，小星推开门，桌上的发光齿轮逐一亮起，灯灵阿洛从灯罩后探出身。",
    },
    {
      order: 3,
      sceneRef: "town",
      characterRefs: ["xiaoxing", "aluo"],
      description: "夜幕降临，阿洛点亮屋顶的星灯，整座风车镇亮起暖光，小星仰头露出笑容。",
    },
  ];
  const steps: Record<string, unknown>[] = [
    {
      key: "story",
      action: "writeStory",
      title: "写故事《风车镇的星灯》",
      description: "写入合成短剧《风车镇的星灯》的标题、梗概与三场短剧本。",
      story: {
        title: "风车镇的星灯",
        synopsis: "黄昏的风车镇，小女孩小星走进星灯工坊，与灯灵阿洛一起点亮屋顶星灯，让整座小镇重新亮起暖光。",
        script: "第一场：黄昏，风车镇广场。小星沿着石板路跑向星灯工坊。\n第二场：星灯工坊内。阿洛从灯罩后探身，发光齿轮依次亮起。\n第三场：夜幕中的屋顶。星灯点亮，暖光沿街道铺开，小星仰头微笑。",
      },
    },
    {
      key: "xiaoxing",
      action: "writeCharacter",
      title: "小女孩小星",
      description: "创建主角小星：红色围巾、蓝色背带裙，勇敢又好奇。",
      mode: "create",
      character: { name: "小星", description: "十岁女孩，红色围巾、蓝色背带裙，勇敢又好奇。" },
    },
    {
      key: "aluo",
      action: "writeCharacter",
      title: "灯灵阿洛",
      description: "创建灯灵阿洛：住在星灯里的暖黄色小精灵。",
      mode: "create",
      character: { name: "阿洛", description: "住在星灯里的暖黄色小精灵，圆滚滚的身形，头顶有一盏小灯。" },
    },
    {
      key: "town",
      action: "writeScene",
      title: "风车镇广场",
      description: "创建场景风车镇广场：黄昏的木屋、石板路和风车。",
      mode: "create",
      scene: { name: "风车镇广场", description: "黄昏的木屋、石板路和缓慢转动的木风车，空气里飘着暖色灯光。" },
    },
    {
      key: "workshop",
      action: "writeScene",
      title: "星灯工坊",
      description: "创建场景星灯工坊：木架、玻璃灯罩与发光齿轮。",
      mode: "create",
      scene: { name: "星灯工坊", description: "木架、玻璃灯罩与散落的发光齿轮，窗外透进橘色夕阳。" },
    },
  ];
  for (const shot of shots) {
    const nn = String(shot.order).padStart(2, "0");
    steps.push({
      key: `shot${shot.order}`,
      action: "writeShot",
      dependsOn: ["story", "xiaoxing", "aluo", "town", "workshop"],
      title: `分镜 ${nn}`,
      description: `创建第 ${shot.order} 个连续镜头：${shot.description}`,
      mode: "create",
      shot,
    });
    steps.push({
      key: `img${shot.order}`,
      action: "generateImage",
      dependsOn: [`shot${shot.order}`],
      title: `镜头 ${nn} 图片`,
      description: `为第 ${shot.order} 个镜头生成暖色绘本风格图片（隔离 Mock 适配器）。`,
      request: {
        providerId: "loopback",
        modelId: "mock-image",
        prompt: `暖色儿童绘本风，16:9，电影感构图，${shot.description}`,
        ratio: "16:9",
      },
    });
    steps.push({
      key: `vid${shot.order}`,
      action: "generateVideo",
      dependsOn: [`img${shot.order}`],
      title: `镜头 ${nn} 视频`,
      description: `以第 ${shot.order} 个镜头的图片为首帧，生成 3 秒连续镜头（隔离 Mock 适配器）。`,
      request: {
        providerId: "loopback",
        modelId: "mock-video",
        prompt: `镜头平稳推进，暖色灯光，${shot.description}`,
        firstFrameFromStepKey: `img${shot.order}`,
        ratio: "16:9",
        duration: 3,
      },
    });
    steps.push({
      key: `adopt${shot.order}`,
      action: "adoptMedia",
      dependsOn: [`vid${shot.order}`, `shot${shot.order}`],
      title: `登记镜头 ${nn} 视频素材`,
      description: `把第 ${shot.order} 个镜头的视频登记为工程原始素材，并引用到该镜头的 outputAssetIds。`,
      sourceStepKey: `vid${shot.order}`,
      shotRef: `shot${shot.order}`,
    });
  }
  return {
    title: "《风车镇的星灯》· 3 镜头短片",
    goal: "创作一个三镜头暖色绘本短片：黄昏的风车镇，小星与灯灵阿洛点亮星灯；为每个镜头规划图片、视频生成与素材登记。",
    userRequest: "创作一个三镜头暖色绘本风短剧《风车镇的星灯》：黄昏的风车镇，小女孩小星在星灯工坊遇见灯灵阿洛，一起点亮屋顶星灯。请包含故事、角色、场景、3 个分镜，并为每个镜头规划图片和视频生成。",
    steps,
  };
}

function editPlanInput(project: Record<string, any>, videos: ReturnType<typeof orderedShotVideos>, probes: Map<string, Record<string, any>>, prompt: string) {
  return {
    title: "《风车镇的星灯》三镜头合成成片",
    request: prompt.slice(0, 2000),
    output: { width: 1280, height: 720, fps: 30, format: "mp4", videoCodec: "libx264", audioCodec: "aac", fit: "contain" },
    clips: videos.map((video, index) => {
      const durationMs = Number(probes.get(video.assetId)?.durationMs ?? 3000);
      return {
        assetId: video.assetId,
        order: index + 1,
        sourceStartMs: 0,
        sourceEndMs: durationMs,
        enabled: true,
      };
    }),
  };
}

function isCreativeRequest(prompt: string) {
  return /风车镇|星灯|三镜头|创作.*短剧|多镜头/.test(prompt) && !/合成成片|剪辑/.test(prompt);
}

function isEditingRequest(prompt: string) {
  return /合成成片|合成一段|按镜头顺序|剪辑|用前面.*镜头.*视频/.test(prompt);
}

function decide(messages: Message[]) {
  const last = messages.at(-1);
  const prompt = lastUserPrompt(messages);
  const userUuids = uuidCount(prompt);
  const tools = turnTools(messages);
  const lastTool = tools.at(-1);

  if (last?.role === "user") {
    const confirmed = prompt.match(/已确认创作计划\s*([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
    if (confirmed) {
      return { kind: "tool" as const, id: "", name: "executeCreativePlan", arguments: JSON.stringify({ planId: confirmed[1] }), meta: { reason: "user-confirmed-plan" } };
    }
    if (isCreativeRequest(prompt) || isEditingRequest(prompt)) {
      return { kind: "tool" as const, id: "", name: "read", arguments: JSON.stringify({ path: "project.json" }), meta: { reason: isEditingRequest(prompt) ? "discover-current-project-for-edit" : "read-current-project-before-plan", userUuids } };
    }
    return { kind: "text" as const, content: "当前是隔离验收合成对话。请提交《风车镇的星灯》创作需求，或在素材完成后要求按镜头顺序合成成片。" };
  }

  if (lastTool?.name === "read") {
    const project = parse(lastTool.raw);
    if (isProject(project)) {
      if (isCreativeRequest(prompt) && !tools.some(item => item.name === "submitCreativePlanV2")) {
        return {
          kind: "tool" as const, id: "", name: "submitCreativePlanV2", arguments: JSON.stringify(creativePlanInput()),
          meta: { reason: "project-read-then-submit-creative-plan", userUuids, projectId: project.id, projectRevision: project.revision, shots: project.shots.length, assets: project.assets.length },
        };
      }
      if (isEditingRequest(prompt)) {
        const videos = orderedShotVideos(project);
        log({
          event: "project-discovery",
          userUuidCount: userUuids,
          projectId: project.id,
          projectRevision: project.revision,
          storyTitle: project.story?.title ?? "",
          characters: project.characters?.length ?? 0,
          scenes: project.scenes?.length ?? 0,
          shots: project.shots?.length ?? 0,
          assets: project.assets?.length ?? 0,
          orderedShotVideos: videos,
        });
        if (videos.length < 2) {
          return { kind: "text" as const, content: "当前工程中没有找到足够的已登记镜头视频素材，请先完成多镜头视频生成与登记。" };
        }
        return { kind: "tool" as const, id: "", name: "probeEditMedia", arguments: JSON.stringify({ assetId: videos[0]!.assetId }), meta: { reason: "probe-first-discovered-shot-video", chosenAssetIds: videos.map(item => item.assetId) } };
      }
    }
    return { kind: "text" as const, content: "已读取当前工程，但未识别接下来的操作。" };
  }

  if (lastTool?.name === "probeEditMedia") {
    const project = latestProject(tools);
    if (!project) return { kind: "text" as const, content: "缺少当前工程快照，无法继续选材。" };
    const videos = orderedShotVideos(project);
    const probes = new Map<string, Record<string, any>>();
    for (const item of tools) {
      if (item.name === "probeEditMedia" && item.data && typeof item.data.assetId === "string") probes.set(item.data.assetId, item.data);
    }
    const next = videos.find(video => !probes.has(video.assetId));
    if (next) {
      return { kind: "tool" as const, id: "", name: "probeEditMedia", arguments: JSON.stringify({ assetId: next.assetId }), meta: { reason: "probe-next-shot-video", probed: probes.size, selected: videos.length } };
    }
    const sized = videos.filter(video => Number(probes.get(video.assetId)?.durationMs) > 0);
    if (sized.length !== videos.length) return { kind: "text" as const, content: "部分候选素材未能通过 probeEditMedia 取得时长，已停止提交剪辑计划。" };
    return {
      kind: "tool" as const, id: "", name: "submitEditPlan", arguments: JSON.stringify(editPlanInput(project, videos, probes, prompt)),
      meta: { reason: "all-discovered-shot-videos-probed", probed: probes.size, clips: videos.length },
    };
  }

  if (lastTool?.name === "submitCreativePlanV2") {
    if (lastTool.data?.planId || lastTool.data?.plan?.id) {
      return { kind: "text" as const, content: "已提交多镜头 Creative Plan v2，请查看计划卡片中的故事、角色、场景、3 个镜头和媒体依赖，确认后执行。" };
    }
    return { kind: "text" as const, content: "创作计划未成功提交，请以工具返回的错误为准。" };
  }

  if (lastTool?.name === "executeCreativePlan") {
    const status = lastTool.data?.status;
    if (status === "completed") return { kind: "text" as const, content: "三镜头创作计划已完成：故事、角色、场景、3 个镜头，以及每个镜头的图片、视频和素材登记均已完成。" };
    if (status === "failed") return { kind: "text" as const, content: "多镜头创作计划执行结束，但有步骤失败或被阻塞；请查看计划卡片中的状态与原因。" };
    return { kind: "text" as const, content: "多镜头创作计划仍在执行，请查看计划卡片状态。" };
  }

  if (lastTool?.name === "submitEditPlan") {
    const plan = lastTool.data?.plan;
    if (plan?.id) {
      return { kind: "text" as const, content: `已根据当前工程中 3 个镜头已登记的视频提交结构化剪辑计划《${plan.title}》（第 ${plan.revision} 版，${plan.clips?.length ?? 0} 个片段）。请在卡片中检查顺序与裁剪区间，修改后确认批准并开始渲染。` };
    }
    return { kind: "text" as const, content: "剪辑计划未成功提交，请以工具返回的错误为准。" };
  }

  if (lastTool?.name === "startEditRender") {
    return { kind: "text" as const, content: "已提交本地渲染任务，请以卡片显示的进度与状态为准。" };
  }

  return { kind: "text" as const, content: "请求已处理。" };
}

function sse(decision: ReturnType<typeof decide>) {
  const created = Math.floor(Date.now() / 1000);
  const chunks: string[] = [];
  const wrap = (delta: Record<string, unknown>, finish: string | null = null) => {
    chunks.push(`data: ${JSON.stringify({ id: "chatcmpl-phase2-e2e", object: "chat.completion.chunk", created, model, choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`);
  };
  if (decision.kind === "text") {
    wrap({ role: "assistant", content: decision.content });
    wrap({}, "stop");
  } else {
    const id = decision.id || `call_phase2_e2e_${Date.now()}_${++callIndex}`;
    wrap({ role: "assistant", content: null, tool_calls: [{ index: 0, id, type: "function", function: { name: decision.name, arguments: "" } }] });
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
      const body = await request.json() as Record<string, any>;
      writeContract(body);
      const messages = Array.isArray(body.messages) ? body.messages as Message[] : [];
      const decision = decide(messages);
      const prompt = lastUserPrompt(messages);
      log({
        event: "decision",
        messages: messages.length,
        lastRole: messages.at(-1)?.role,
        lastUserUuidCount: uuidCount(prompt),
        decision: decision.kind === "tool" ? `tool:${decision.name}` : "text",
        ...(decision.kind === "tool" ? { args: decision.arguments.slice(0, 1400), ...(decision.meta ?? {}) } : { content: decision.content.slice(0, 240) }),
      });
      return sse(decision);
    }
    return new Response("not found", { status: 404 });
  },
});

console.log(JSON.stringify({ listening: `http://127.0.0.1:${server.port}`, model }));
