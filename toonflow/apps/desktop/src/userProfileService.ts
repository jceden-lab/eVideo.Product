import {
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  writeAtomicSync,
} from "@toonflow/file";
import {
  isAbsolute,
  join,
  parse,
  relative,
  resolve,
  sep,
} from "node:path";
import {
  parseUserProfile,
  userProfileFileName,
  type UserProfileErrorCode,
  type UserProfileState,
  type UserProfileV1,
} from "../../../packages/assets/userProfile";

const profileSizeLimit = 16 * 1024;

class UserProfileFailure extends Error {
  readonly code: UserProfileErrorCode;

  constructor(code: UserProfileErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.code = code;
  }
}

type ProfileReadResult = Readonly<{
  profile: UserProfileV1;
  source: "persisted";
}>;

function normalizedPath(path: string) {
  const value = resolve(path).replace(/[\\/]+$/u, "");
  return process.platform === "win32" ? value.toLowerCase() : value;
}

function isPermissionError(error: unknown) {
  const code = (error as NodeJS.ErrnoException | undefined)?.code;
  return code === "EACCES" || code === "EPERM";
}

function isRaceError(error: unknown) {
  return (error as NodeJS.ErrnoException & { win32Error?: number } | undefined)?.code === "EEXIST"
    || (error as NodeJS.ErrnoException & { win32Error?: number } | undefined)?.win32Error === 183;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function fail(code: UserProfileErrorCode, message: string, error?: unknown): never {
  const detail = error === undefined ? message : `${message} ${errorMessage(error)}`;
  console.error(`用户资料初始化失败 [${code}]: ${detail}`);
  throw new UserProfileFailure(code, message, error === undefined ? undefined : { cause: error });
}

function ensureDirectory(path: string) {
  const absolute = resolve(path);
  if (!isAbsolute(path)) fail("PROFILE_PERMISSION_DENIED", "用户资料目录必须是绝对路径。");
  const root = parse(absolute).root;
  let current = root;
  for (const part of relative(root, absolute).split(sep).filter(Boolean)) {
    current = join(current, part);
    const info = lstatSync(current, { throwIfNoEntry: false });
    if (!info) {
      try {
        mkdirSync(current, { mode: 0o700 });
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "EEXIST") {
          fail(isPermissionError(error) ? "PROFILE_PERMISSION_DENIED" : "PROFILE_WRITE_FAILED", "无法创建用户资料目录。", error);
        }
      }
    }
    const currentInfo = lstatSync(current, { throwIfNoEntry: false });
    if (!currentInfo?.isDirectory() || currentInfo.isSymbolicLink()) {
      fail("PROFILE_PERMISSION_DENIED", "用户资料目录不是普通目录。");
    }
  }
  const info = lstatSync(absolute, { throwIfNoEntry: false });
  if (!info?.isDirectory() || info.isSymbolicLink()) {
    fail("PROFILE_PERMISSION_DENIED", "用户资料目录不是普通目录。");
  }
  let actual: string;
  try {
    actual = realpathSync(absolute);
  } catch (error) {
    fail(isPermissionError(error) ? "PROFILE_PERMISSION_DENIED" : "PROFILE_READ_FAILED", "无法确认用户资料目录。", error);
  }
  if (normalizedPath(actual) !== normalizedPath(absolute)) {
    fail("PROFILE_PERMISSION_DENIED", "用户资料目录经过链接或重解析路径。");
  }
  return absolute;
}

function inspectRegularFile(path: string, template: boolean) {
  const info = lstatSync(path, { throwIfNoEntry: false });
  if (!info) return undefined;
  if (!info.isFile() || info.isSymbolicLink()) {
    fail(template ? "PROFILE_TEMPLATE_INVALID" : "PROFILE_INVALID", "用户资料必须是普通文件。");
  }
  if (info.size > profileSizeLimit) {
    fail(template ? "PROFILE_TEMPLATE_INVALID" : "PROFILE_INVALID", "用户资料文件超过允许大小。");
  }
  return info;
}

function parseFile(path: string, template: boolean) {
  const info = inspectRegularFile(path, template);
  if (!info) {
    fail(template ? "PROFILE_TEMPLATE_MISSING" : "PROFILE_READ_FAILED", template ? "正式用户资料模板缺失。" : "用户资料文件不可用。");
  }
  let content: string;
  try {
    content = readFileSync(path, "utf8").replace(/^\uFEFF/u, "");
  } catch (error) {
    const code = isPermissionError(error)
      ? "PROFILE_PERMISSION_DENIED"
      : template ? "PROFILE_TEMPLATE_INVALID" : "PROFILE_READ_FAILED";
    fail(code, template ? "无法读取正式用户资料模板。" : "无法读取用户资料。", error);
  }
  let value: unknown;
  try {
    value = JSON.parse(content);
  } catch (error) {
    fail(template ? "PROFILE_TEMPLATE_INVALID" : "PROFILE_INVALID", template ? "正式用户资料模板不是有效 JSON。" : "用户资料不是有效 JSON。", error);
  }
  const parsed = parseUserProfile(value);
  if (!parsed.ok) {
    fail(template ? "PROFILE_TEMPLATE_INVALID" : parsed.code, parsed.message);
  }
  return parsed.profile;
}

function readPersistedProfile(path: string): ProfileReadResult {
  try {
    return { profile: parseFile(path, false), source: "persisted" };
  } catch (error) {
    if (error instanceof UserProfileFailure) throw error;
    fail(isPermissionError(error) ? "PROFILE_PERMISSION_DENIED" : "PROFILE_READ_FAILED", "无法读取用户资料。", error);
  }
}

function stateFromFailure(error: unknown): UserProfileState {
  if (error instanceof UserProfileFailure) {
    return { status: "error", code: error.code, message: error.message };
  }
  console.error("用户资料初始化失败：", error);
  return {
    status: "error",
    code: isPermissionError(error) ? "PROFILE_PERMISSION_DENIED" : "PROFILE_READ_FAILED",
    message: "用户资料不可用。",
  };
}

export function userProfileRuntimePath(dataDirectory: string) {
  return join(resolve(dataDirectory), userProfileFileName);
}

export function initializeUserProfile(options: {
  templatePath: string;
  dataDirectory: string;
  requireAbsoluteDataDirectory: boolean;
}): UserProfileState {
  try {
    if (options.requireAbsoluteDataDirectory && !isAbsolute(options.dataDirectory)) {
      fail("PROFILE_PERMISSION_DENIED", "TOONFLOW_DATA_DIR 必须是绝对路径。");
    }
    const dataDirectory = ensureDirectory(options.dataDirectory);
    const profilePath = userProfileRuntimePath(dataDirectory);
    const existing = lstatSync(profilePath, { throwIfNoEntry: false });
    if (existing) {
      const result = readPersistedProfile(profilePath);
      return { status: "ready", ...result };
    }

    const template = parseFile(options.templatePath, true);
    const serialized = `${JSON.stringify(template, null, 2)}\n`;
    try {
      writeAtomicSync(profilePath, serialized, { exclusive: true, mode: 0o600 });
    } catch (error) {
      if (!isRaceError(error)) {
        fail(isPermissionError(error) ? "PROFILE_PERMISSION_DENIED" : "PROFILE_WRITE_FAILED", "无法创建用户资料。", error);
      }
      try {
        const result = readPersistedProfile(profilePath);
        return { status: "ready", ...result };
      } catch (raceError) {
        fail("PROFILE_RACE_FAILED", "并发初始化后未能读取有效用户资料。", raceError);
      }
    }

    const result = readPersistedProfile(profilePath);
    return { status: "ready", profile: result.profile, source: "initialized" };
  } catch (error) {
    return stateFromFailure(error);
  }
}

export function userProfilePreload(origin: string, state: UserProfileState) {
  const serialized = JSON.stringify(state).replaceAll("<", "\\u003c");
  return `
    if (window === window.top && location.origin === ${JSON.stringify(origin)}
      && !new URLSearchParams(location.search).has('remote')
      && !new URLSearchParams(location.search).has('host')) {
      const profileState = ${serialized};
      Object.freeze(profileState);
      if (profileState.status === 'ready') Object.freeze(profileState.profile);
      Object.defineProperty(window, 'evideoUserProfileState', {
        value: profileState,
        configurable: false,
        writable: false,
      });
    }
  `;
}
