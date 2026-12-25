const readOnlyTools = new Set([
  "askUser",
  "read",
  "ls",
  "grep",
  "find",
  "getCanvas",
  "findCanvasNodes",
  "getCanvasNodes",
  "getCanvasEdges",
  "getNodeTools",
  "listModelPromptSkills",
  "listMediaModels",
  "node:getConfig",
]);

// 受治理会话（创意/剪辑会话或已有创作计划）不得绕开 EditPlan 审批与固定编译器使用通用 FFmpeg 工具；
// 非创意且无计划的会话保持既有工具策略，避免扩大限制到无关场景。
const blockedTools = new Set(["ffmpeg", "ffprobe"]);

const editingTools = new Set([
  "probeEditMedia",
  "submitEditPlan",
  "startEditRender",
  "getEditRenderStatus",
]);

export function isCreativeToolAllowed(name: string, params: unknown) {
  if (blockedTools.has(name)) return false;
  if (editingTools.has(name)) return true;
  if (name === "submitCreativePlan" || name === "submitCreativePlanV2" || name === "executeCreativeStep" || name === "executeCreativePlan") return true;
  const action = params && typeof params === "object" && !Array.isArray(params)
    ? (params as Record<string, unknown>).action
    : undefined;
  if (name === "skillOperator") return action === "list" || action === "read";
  if (name === "memory") return action === "read";
  return readOnlyTools.has(name);
}

export function allowsAgentToolExecution(input: {
  creativeSession: boolean;
  hasPlan: boolean;
  name: string;
  params: unknown;
}) {
  return (!input.creativeSession && !input.hasPlan) || isCreativeToolAllowed(input.name, input.params);
}
