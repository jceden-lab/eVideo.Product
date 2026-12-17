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
  "node:getConfig",
]);

export function isCreativeToolAllowed(name: string, params: unknown) {
  if (name === "submitCreativePlan" || name === "executeCreativeStep") return true;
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
