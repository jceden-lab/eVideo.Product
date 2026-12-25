import {
  klingImageProfileIds,
  klingVideoProfileIds,
  type KlingImageProfileId,
  type KlingVideoProfileId,
} from "./klingCatalog";
import { happywanProfileIds, type HappywanProfileId } from "./happywanCatalog";
import { isControlledBetaExecution } from "./controlledExecution";

export const capabilityIds = ["chat", "vision", "image", "video", "transcription"] as const;
export type CapabilityId = typeof capabilityIds[number];

export const protocolIds = [
  "openai-completions",
  "openai-responses",
  "anthropic-messages",
  "kling-video",
  "happywan-video",
] as const;
export type ProtocolId = typeof protocolIds[number];

export type AdapterId =
  | "openaiCompletions"
  | "openaiResponses"
  | "anthropicMessages"
  | "klingVideo"
  | "klingImage"
  | "happywanVideo"
  | "loopbackImage"
  | "loopbackVideo";
export type ProfileId = KlingImageProfileId | KlingVideoProfileId | HappywanProfileId | "loopbackImage" | "loopbackVideo";
export type BuildScope = "development" | "test" | "production";
export type ExecutionKind = "real" | "synthetic";

export type ProfileReference = {
  id: ProfileId;
  version: number;
};

export type ProtocolDescriptor = {
  id: ProtocolId;
  displayName: string;
  family: "OpenAI" | "Anthropic" | "Kling" | "HappyWan";
  route: string;
  credentialRequired: boolean;
  testStrategy: "credentialCheck" | "syntheticLoopback";
  allowedConnectionConfigKeys: readonly string[];
  capabilities: readonly CapabilityId[];
  /**
   * 用户可在模型编辑器中勾选的能力子集。
   * 协议在数据层仍可承载内部合成（loopback）夹具，但不得把合成能力作为正常产品能力提供给用户选择。
   */
  selectableCapabilities: readonly CapabilityId[];
  adapterIds: readonly AdapterId[];
};

export type AdapterRegistration = {
  id: AdapterId;
  protocolId: ProtocolId;
  capabilityId: CapabilityId;
  profileIds?: readonly ProfileId[];
  executionKind: ExecutionKind;
  buildScopes: readonly BuildScope[];
  implementationKey: string;
};

export const supportedProfileVersions = {
  klingVideo45Preview: 1,
  klingImage4: 1,
  klingImage3: 1,
  klingImage3Omni: 1,
  klingImageO1: 1,
  klingVideo4: 1,
  klingVideo4Flash: 1,
  klingVideo3: 1,
  klingVideo3Omni: 1,
  klingVideoO1: 1,
  happywan: 1,
  "happywan-prime": 1,
  loopbackImage: 1,
  loopbackVideo: 1,
} as const satisfies Record<ProfileId, number>;

export const protocolDescriptors = {
  "openai-completions": {
    id: "openai-completions",
    displayName: "OpenAI Chat Completions",
    family: "OpenAI",
    route: "/chat/completions",
    credentialRequired: true,
    testStrategy: "credentialCheck",
    allowedConnectionConfigKeys: ["timeout", "retries", "headers", "organization"],
    capabilities: ["chat", "vision", "image", "video"],
    selectableCapabilities: ["chat", "vision"],
    adapterIds: ["openaiCompletions"],
  },
  "openai-responses": {
    id: "openai-responses",
    displayName: "OpenAI Responses",
    family: "OpenAI",
    route: "/responses",
    credentialRequired: true,
    testStrategy: "credentialCheck",
    allowedConnectionConfigKeys: ["timeout", "retries", "headers", "organization"],
    capabilities: ["chat", "vision", "image", "video"],
    selectableCapabilities: ["chat", "vision"],
    adapterIds: ["openaiResponses"],
  },
  "anthropic-messages": {
    id: "anthropic-messages",
    displayName: "Anthropic Messages",
    family: "Anthropic",
    route: "/messages",
    credentialRequired: true,
    testStrategy: "credentialCheck",
    allowedConnectionConfigKeys: ["timeout", "retries", "headers", "anthropicVersion", "anthropicBeta"],
    capabilities: ["chat", "vision", "image", "video"],
    selectableCapabilities: ["chat", "vision"],
    adapterIds: ["anthropicMessages"],
  },
  "kling-video": {
    id: "kling-video",
    displayName: "Kling Media API",
    family: "Kling",
    route: "/omni-video/kling-4.0",
    credentialRequired: true,
    testStrategy: "credentialCheck",
    allowedConnectionConfigKeys: ["timeout", "retries", "headers"],
    capabilities: ["image", "video"],
    selectableCapabilities: ["image", "video"],
    adapterIds: ["klingImage", "klingVideo"],
  },
  "happywan-video": {
    id: "happywan-video",
    displayName: "HappyWan Videos",
    family: "HappyWan",
    route: "/videos",
    credentialRequired: true,
    testStrategy: "credentialCheck",
    allowedConnectionConfigKeys: ["timeout", "retries", "headers"],
    capabilities: ["video"],
    selectableCapabilities: ["video"],
    adapterIds: ["happywanVideo"],
  },
} as const satisfies Record<ProtocolId, ProtocolDescriptor>;

export const adapterRegistrations = [
  {
    id: "openaiCompletions",
    protocolId: "openai-completions",
    capabilityId: "chat",
    executionKind: "real",
    buildScopes: ["development", "test", "production"],
    implementationKey: "piAi.openaiCompletions",
  },
  {
    id: "openaiCompletions",
    protocolId: "openai-completions",
    capabilityId: "vision",
    executionKind: "real",
    buildScopes: ["development", "test", "production"],
    implementationKey: "piAi.openaiCompletions",
  },
  {
    id: "openaiResponses",
    protocolId: "openai-responses",
    capabilityId: "chat",
    executionKind: "real",
    buildScopes: ["development", "test", "production"],
    implementationKey: "piAi.openaiResponses",
  },
  {
    id: "openaiResponses",
    protocolId: "openai-responses",
    capabilityId: "vision",
    executionKind: "real",
    buildScopes: ["development", "test", "production"],
    implementationKey: "piAi.openaiResponses",
  },
  {
    id: "anthropicMessages",
    protocolId: "anthropic-messages",
    capabilityId: "chat",
    executionKind: "real",
    buildScopes: ["development", "test", "production"],
    implementationKey: "piAi.anthropicMessages",
  },
  {
    id: "anthropicMessages",
    protocolId: "anthropic-messages",
    capabilityId: "vision",
    executionKind: "real",
    buildScopes: ["development", "test", "production"],
    implementationKey: "piAi.anthropicMessages",
  },
  {
    id: "klingImage",
    protocolId: "kling-video",
    capabilityId: "image",
    profileIds: klingImageProfileIds,
    executionKind: "real",
    buildScopes: ["development", "test", "production"],
    implementationKey: "localProviders.klingImage",
  },
  {
    id: "klingVideo",
    protocolId: "kling-video",
    capabilityId: "video",
    profileIds: klingVideoProfileIds,
    executionKind: "real",
    buildScopes: ["development", "test", "production"],
    implementationKey: "localProviders.klingVideo",
  },
  {
    id: "happywanVideo",
    protocolId: "happywan-video",
    capabilityId: "video",
    profileIds: happywanProfileIds,
    executionKind: "real",
    buildScopes: ["development", "test", "production"],
    implementationKey: "localProviders.happywanVideo",
  },
  {
    id: "loopbackImage",
    protocolId: "openai-completions",
    capabilityId: "image",
    profileIds: ["loopbackImage"],
    executionKind: "synthetic",
    buildScopes: ["development", "test"],
    implementationKey: "loopback.image",
  },
  {
    id: "loopbackImage",
    protocolId: "openai-responses",
    capabilityId: "image",
    profileIds: ["loopbackImage"],
    executionKind: "synthetic",
    buildScopes: ["development", "test"],
    implementationKey: "loopback.image",
  },
  {
    id: "loopbackImage",
    protocolId: "anthropic-messages",
    capabilityId: "image",
    profileIds: ["loopbackImage"],
    executionKind: "synthetic",
    buildScopes: ["development", "test"],
    implementationKey: "loopback.image",
  },
  {
    id: "loopbackVideo",
    protocolId: "openai-completions",
    capabilityId: "video",
    profileIds: ["loopbackVideo"],
    executionKind: "synthetic",
    buildScopes: ["development", "test"],
    implementationKey: "loopback.video",
  },
  {
    id: "loopbackVideo",
    protocolId: "openai-responses",
    capabilityId: "video",
    profileIds: ["loopbackVideo"],
    executionKind: "synthetic",
    buildScopes: ["development", "test"],
    implementationKey: "loopback.video",
  },
  {
    id: "loopbackVideo",
    protocolId: "anthropic-messages",
    capabilityId: "video",
    profileIds: ["loopbackVideo"],
    executionKind: "synthetic",
    buildScopes: ["development", "test"],
    implementationKey: "loopback.video",
  },
] as const satisfies readonly AdapterRegistration[];

export type AdapterResolution =
  | { status: "resolved"; adapter: AdapterRegistration }
  | { status: "unavailable"; reason: "unknownProtocol" | "unsupportedCapability" | "noAdapter" | "profileRequired" }
  | { status: "ambiguous"; reason: "multipleAdapters" };

export function isProtocolId(value: unknown): value is ProtocolId {
  return typeof value === "string" && protocolIds.includes(value as ProtocolId);
}

export function isCapabilityId(value: unknown): value is CapabilityId {
  return typeof value === "string" && capabilityIds.includes(value as CapabilityId);
}

export function isProfileId(value: unknown): value is ProfileId {
  return klingImageProfileIds.includes(value as KlingImageProfileId)
    || klingVideoProfileIds.includes(value as KlingVideoProfileId)
    || happywanProfileIds.includes(value as HappywanProfileId)
    || value === "loopbackImage" || value === "loopbackVideo";
}

export function getProtocolDescriptor(protocolId: ProtocolId): ProtocolDescriptor {
  return protocolDescriptors[protocolId];
}

export function listProtocolDescriptors(): ProtocolDescriptor[] {
  return protocolIds.map(protocolId => protocolDescriptors[protocolId]);
}

export function resolveAdapter(input: {
  protocolId: ProtocolId;
  capabilityId: CapabilityId;
  profile?: ProfileReference;
  buildScope: BuildScope;
}): AdapterResolution {
  const protocol = protocolDescriptors[input.protocolId];
  const protocolCapabilities: readonly CapabilityId[] = protocol.capabilities;
  const registrations: readonly AdapterRegistration[] = adapterRegistrations;
  if (!protocolCapabilities.includes(input.capabilityId)) {
    return { status: "unavailable", reason: "unsupportedCapability" };
  }
  const profileRequired = registrations.some(registration =>
    registration.protocolId === input.protocolId
    && registration.capabilityId === input.capabilityId
    && !!registration.profileIds,
  );
  if (profileRequired && !input.profile) {
    return { status: "unavailable", reason: "profileRequired" };
  }
  const matches = registrations.filter(registration => {
    if (registration.protocolId !== input.protocolId || registration.capabilityId !== input.capabilityId) return false;
    // ACT: 受控内测构建显式开放本机合成适配器（仅 executionKind==="synthetic"），不改变标准 production 保护。
    if (!registration.buildScopes.includes(input.buildScope)
      && !(isControlledBetaExecution() && registration.executionKind === "synthetic")) return false;
    return !registration.profileIds
      || !!input.profile && input.profile.version === supportedProfileVersions[input.profile.id]
      && registration.profileIds.includes(input.profile.id);
  });
  if (!matches.length) return { status: "unavailable", reason: "noAdapter" };
  if (matches.length > 1) return { status: "ambiguous", reason: "multipleAdapters" };
  return { status: "resolved", adapter: matches[0] };
}

export function canonicalEffectiveEndpoint(protocolId: ProtocolId, value: string): string {
  const raw = value.trim();
  if (!raw || /[\s\\?#]/.test(raw)) throw new Error("INVALID_ENDPOINT");
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("INVALID_ENDPOINT");
  }
  if (!url.hostname || url.username || url.password || url.hash || url.search) {
    throw new Error("INVALID_ENDPOINT");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("INVALID_ENDPOINT");
  if (protocolId === "kling-video") {
    if (url.origin !== "https://api-beijing.klingai.com" || url.pathname.replace(/\/+$/, "") !== "") {
      throw new Error("INVALID_ENDPOINT");
    }
    return `${url.origin}${protocolDescriptors[protocolId].route}`;
  }
  if (url.protocol === "http:") {
    const hostname = url.hostname.toLowerCase();
    if (hostname !== "127.0.0.1" && hostname !== "[::1]" && hostname !== "::1" && hostname !== "localhost") {
      throw new Error("INVALID_ENDPOINT");
    }
  }
  const path = url.pathname.replace(/\/+$/, "");
  if (/\/v1\/v1(?:\/|$)/.test(path)) throw new Error("INVALID_ENDPOINT");
  const route = protocolDescriptors[protocolId].route;
  if (path.endsWith(route)) return `${url.origin}${path}`;
  return `${url.origin}${path}${path.endsWith("/v1") ? "" : "/v1"}${route}`;
}

export function endpointSemanticallyEqual(protocolId: ProtocolId, left: string, right: string) {
  try {
    return canonicalEffectiveEndpoint(protocolId, left) === canonicalEffectiveEndpoint(protocolId, right);
  } catch {
    return false;
  }
}
