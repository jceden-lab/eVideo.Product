import { lstatSync, readFileSync, realpathSync } from "@toonflow/file";
import { extname, isAbsolute, join, relative, resolve } from "node:path";
import {
  localTestProfileIdentitySource,
  type LocalTestProfile,
  type LocalTestProfileAvatar,
} from "../../../packages/assets/manualTestProfile";

export const manualTestProfileFileName = "manual-test-profile.json";
export const manualTestProfileAvatarDirectory = "avatars";

const configSizeLimit = 64 * 1024;
const avatarSizeLimit = 512 * 1024;
const controlCharacterPattern = /[\u0000-\u001f\u007f-\u009f]/;
const sensitiveKeyPattern = /(?:password|passwd|secret|token|session|credential|cookie|authorization|api.?key|role|permission|tenant)/i;
const imageTypes = new Map([
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".webp", "image/webp"],
]);

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function fallbackLog(reason: string) {
  console.warn(`本地测试用户资料未加载：${reason}。`);
  return undefined;
}

function normalizedText(value: unknown, maximumLength: number) {
  if (typeof value !== "string") return undefined;
  const text = value.trim();
  if (!text || text.length > maximumLength || controlCharacterPattern.test(text)) return undefined;
  return text;
}

function containsSensitiveField(value: unknown, depth = 0): boolean {
  if (depth > 4 || !value || typeof value !== "object") return false;
  if (Array.isArray(value)) return value.some(item => containsSensitiveField(item, depth + 1));
  for (const [key, child] of Object.entries(value)) {
    if (sensitiveKeyPattern.test(key)) return true;
    if (containsSensitiveField(child, depth + 1)) return true;
  }
  return false;
}

function initialAvatar(displayName: string, value?: unknown): LocalTestProfileAvatar {
  const configured = typeof value === "string" ? value.trim() : "";
  const initial = configured && configured.length <= 8 && !controlCharacterPattern.test(configured)
    ? configured
    : Array.from(displayName)[0] || "用";
  return Object.freeze({ kind: "initial", value: initial });
}

function localImageAvatar(root: string, value: unknown): LocalTestProfileAvatar | undefined {
  if (typeof value !== "string" || !value.trim() || controlCharacterPattern.test(value)) return undefined;
  const avatarRoot = resolve(root, manualTestProfileAvatarDirectory);
  const candidate = resolve(root, value);
  const candidateRelativeToAvatarRoot = relative(avatarRoot, candidate);
  if (!candidateRelativeToAvatarRoot || candidateRelativeToAvatarRoot.startsWith("..")
    || isAbsolute(candidateRelativeToAvatarRoot)) return undefined;

  const avatarRootInfo = lstatSync(avatarRoot, { throwIfNoEntry: false });
  if (!avatarRootInfo?.isDirectory() || avatarRootInfo.isSymbolicLink()) return undefined;
  const candidateInfo = lstatSync(candidate, { throwIfNoEntry: false });
  if (!candidateInfo?.isFile() || candidateInfo.isSymbolicLink() || candidateInfo.size > avatarSizeLimit) return undefined;

  const realAvatarRoot = realpathSync(avatarRoot);
  const realCandidate = realpathSync(candidate);
  const realRelative = relative(realAvatarRoot, realCandidate);
  if (!realRelative || realRelative.startsWith("..") || isAbsolute(realRelative)) return undefined;

  const mimeType = imageTypes.get(extname(realCandidate).toLowerCase());
  if (!mimeType) return undefined;
  try {
    const content = readFileSync(realCandidate);
    if (!content.length || content.length > avatarSizeLimit) return undefined;
    return Object.freeze({ kind: "image", value: `data:${mimeType};base64,${content.toString("base64")}` });
  } catch {
    return undefined;
  }
}

function readAvatar(root: string, displayName: string, value: unknown): LocalTestProfileAvatar {
  if (!isRecord(value)) return initialAvatar(displayName);
  if (value.type === "initial") return initialAvatar(displayName, value.value);
  if (value.type === "image") {
    const image = localImageAvatar(root, value.value);
    if (image) return image;
    console.warn("本地验收用户资料的头像文件无效或不可访问，已使用首字头像。");
    return initialAvatar(displayName);
  }
  console.warn("本地验收用户资料的 avatar.type 无效，已使用首字头像。");
  return initialAvatar(displayName);
}

export function manualTestProfilePath(directory: string) {
  return join(resolve(directory), manualTestProfileFileName);
}

export function loadManualTestProfile(directory: string): LocalTestProfile | undefined {
  const root = resolve(directory);
  const configPath = manualTestProfilePath(root);
  const directoryInfo = lstatSync(root, { throwIfNoEntry: false });
  if (!directoryInfo?.isDirectory() || directoryInfo.isSymbolicLink()) {
    console.info("本地测试用户资料目录未配置。");
    return undefined;
  }
  const configInfo = lstatSync(configPath, { throwIfNoEntry: false });
  if (!configInfo) {
    console.info(`本地验收用户资料未配置：${configPath}`);
    return undefined;
  }
  if (!configInfo.isFile() || configInfo.isSymbolicLink()) return fallbackLog("配置文件必须是普通文件");
  if (configInfo.size > configSizeLimit) return fallbackLog("配置文件超过 64 KiB");

  let value: unknown;
  try {
    const content = readFileSync(configPath, "utf8").replace(/^\uFEFF/, "");
    value = JSON.parse(content);
  } catch {
    return fallbackLog("JSON 格式错误");
  }
  if (!isRecord(value)) return fallbackLog("配置根节点必须是对象");
  if (containsSensitiveField(value)) return fallbackLog("配置包含凭据或权限字段");
  if (value.enabled !== true) {
    console.info("本地测试用户资料已禁用。");
    return undefined;
  }
  if (!isRecord(value.profile)) return fallbackLog("缺少 profile 对象");

  const displayName = normalizedText(value.profile.displayName, 64);
  if (!displayName) return fallbackLog("displayName 为空或格式无效");
  const email = normalizedText(value.profile.email, 254);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) return fallbackLog("email 格式无效");

  const organizationName = normalizedText(value.profile.organizationName, 100);
  const jobTitle = normalizedText(value.profile.jobTitle, 100);
  const presentation = isRecord(value.presentation) ? value.presentation : {};
  const profile: LocalTestProfile = Object.freeze({
    source: localTestProfileIdentitySource,
    displayName,
    email,
    avatar: readAvatar(root, displayName, value.profile.avatar),
    ...(organizationName ? { organizationName } : {}),
    ...(jobTitle ? { jobTitle } : {}),
    showIdentityMode: presentation.showIdentityMode !== false,
  });
  console.info(`本地测试用户资料已启用：${configPath}。身份来源：${profile.source}。`);
  return profile;
}

export function manualTestProfilePreload(origin: string, profile: LocalTestProfile) {
  const serialized = JSON.stringify(profile).replaceAll("<", "\\u003c");
  return `
    if (window === window.top && location.origin === ${JSON.stringify(origin)}
      && !new URLSearchParams(location.search).has('remote')
      && !new URLSearchParams(location.search).has('host')) {
      const testProfile = ${serialized};
      Object.freeze(testProfile.avatar);
      Object.freeze(testProfile);
      Object.defineProperty(window, 'evideoManualTestProfile', {
        value: testProfile,
        configurable: false,
        writable: false,
      });
    }
  `;
}
