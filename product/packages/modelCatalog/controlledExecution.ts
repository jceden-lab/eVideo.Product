import type { CapabilityId } from "./protocolRegistryA1";

// 受控内测模型执行模式：默认（标准开发/测试环境）保持既有行为；只有受控内测宿主显式开启后，
// 才按模型能力执行边界：真实对话（chat / vision）、真实图片（Kling Image）、真实视频（Kling Video、
// HappyWan / HappyWan Prime）在具备真实适配器时允许调用；没有真实适配器的能力（transcription）
// 仍在请求发出前被拒绝。合成（loopback）适配器只作为内部工程测试能力保留。
export type ModelExecutionMode = "standard" | "controlledBeta";

export const modelExecutionBlockedCode = "MODEL_EXECUTION_BLOCKED_CONTROLLED_BETA";
export const syntheticLoopbackConnectionId = "eVideoSyntheticLoopback";
export const syntheticLoopbackChatModelId = "eVideoSyntheticChat";
export const syntheticLoopbackImageModelId = "eVideoSyntheticImage";
export const syntheticLoopbackVideoModelId = "eVideoSyntheticVideo";
// 策略拦截文案单独导出：计划视图据此把「被策略阻止」与普通失败区分开（只做展示归类，不参与任何放行判断）。
export const modelExecutionBlockedMediaMessage = "当前内测版本尚未开放此真实媒体能力，已阻止本次调用，未向任何模型服务发送请求。";
export const modelExecutionBlockedCapabilityMessage = "当前内测版本尚未开放此真实模型能力，已阻止本次调用，未向任何模型服务发送请求。";

export function isModelExecutionBlockedMessage(message: string | undefined) {
  return message === modelExecutionBlockedMediaMessage || message === modelExecutionBlockedCapabilityMessage;
}

// 受控内测允许真实调用的能力白名单（D-RR-14 负责人确认清单）。
// - chat：三协议真实适配器；
// - vision：仅当模型在目录中显式声明 vision 能力并解析到真实协议适配器时才有执行快照，
//   不会因与 chat 共用入口而继承（见 chatV2 / agent runtime 的 supportsVision）；
// - image / video：只有存在真实适配器（Kling、HappyWan）的 Profile 才能解析到真实执行快照；
//   非 Kling / HappyWan 协议的 image/video 只能解析到合成（loopback）适配器，不属于真实能力。
// - transcription：无任何适配器，不在白名单内，仍被拒绝。
export const controlledBetaRealCapabilities: readonly CapabilityId[] = ["chat", "vision", "image", "video"];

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

export function isControlledBetaRealCapability(capabilityId: CapabilityId | undefined) {
  return capabilityId !== undefined && controlledBetaRealCapabilities.includes(capabilityId);
}

export function isControlledBetaModelExecutionAllowed(check: {
  executionKind: "real" | "synthetic";
  capabilityId?: CapabilityId;
  connectionId?: string;
  protocolId?: string;
  endpoint?: string;
}) {
  if (!isControlledBetaExecution()) return true;
  if (check.executionKind === "synthetic") return true;
  // 白名单内的真实能力（chat / vision / image / video）。
  if (isControlledBetaRealCapability(check.capabilityId)) return true;
  return !!check.connectionId && !!check.protocolId && !!check.endpoint
    && isBuiltinSyntheticLoopbackConnection({ id: check.connectionId, protocolId: check.protocolId, endpoint: check.endpoint });
}

export function assertModelExecutionAllowed(check: {
  executionKind: "real" | "synthetic";
  capabilityId?: CapabilityId;
  connectionId?: string;
  protocolId?: string;
  endpoint?: string;
}) {
  if (isControlledBetaModelExecutionAllowed(check)) return;
  throw Object.assign(
    new Error(check.capabilityId === "image" || check.capabilityId === "video"
      ? modelExecutionBlockedMediaMessage
      : modelExecutionBlockedCapabilityMessage),
    { code: modelExecutionBlockedCode, status: 403 },
  );
}
