// 受控内测模型执行模式：默认（标准开发/测试环境）保持既有行为；只有受控内测宿主显式开启后，
// 才只允许本机合成适配器与受控内测内置的回环合成连接执行，真实 Provider 在请求发出前被拒绝。
export type ModelExecutionMode = "standard" | "controlledBeta";

export const modelExecutionBlockedCode = "MODEL_EXECUTION_BLOCKED_CONTROLLED_BETA";
export const syntheticLoopbackConnectionId = "eVideoSyntheticLoopback";
export const syntheticLoopbackChatModelId = "eVideoSyntheticChat";
export const syntheticLoopbackImageModelId = "eVideoSyntheticImage";
export const syntheticLoopbackVideoModelId = "eVideoSyntheticVideo";

let executionMode: ModelExecutionMode = "standard";

export function setModelExecutionMode(mode: ModelExecutionMode) {
  executionMode = mode;
}

export function isControlledBetaExecution() {
  return executionMode === "controlledBeta";
}

export function isLoopbackEndpoint(endpoint: string) {
  try {
    const url = new URL(endpoint);
    const hostname = url.hostname.toLowerCase();
    return (url.protocol === "http:" || url.protocol === "https:")
      && (hostname === "localhost" || hostname === "[::1]" || hostname === "::1" || /^127\./.test(hostname));
  } catch {
    return false;
  }
}

export function isBuiltinSyntheticLoopbackConnection(connection: {
  id: string;
  protocolId: string;
  endpoint: string;
}) {
  return connection.id === syntheticLoopbackConnectionId
    && connection.protocolId === "openai-completions"
    && isLoopbackEndpoint(connection.endpoint);
}

export function isControlledBetaModelExecutionAllowed(check: {
  executionKind: "real" | "synthetic";
  connectionId?: string;
  protocolId?: string;
  endpoint?: string;
}) {
  if (!isControlledBetaExecution()) return true;
  if (check.executionKind === "synthetic") return true;
  return !!check.connectionId && !!check.protocolId && !!check.endpoint
    && isBuiltinSyntheticLoopbackConnection({ id: check.connectionId, protocolId: check.protocolId, endpoint: check.endpoint });
}

export function assertModelExecutionAllowed(check: {
  executionKind: "real" | "synthetic";
  connectionId?: string;
  protocolId?: string;
  endpoint?: string;
}) {
  if (isControlledBetaModelExecutionAllowed(check)) return;
  throw Object.assign(
    new Error("受控内测仅允许本机合成/回环模型，已拒绝真实模型调用。"),
    { code: modelExecutionBlockedCode, status: 403 },
  );
}
