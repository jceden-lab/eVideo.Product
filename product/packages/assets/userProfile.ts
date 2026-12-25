export const localUserProfileUserId = "6255f731-653d-447b-9b1e-0bf22cec64fa";
export const userProfileSchemaVersion = 1;
export const userProfileFileName = "user-profile.json";

export type UserProfileErrorCode =
  | "PROFILE_TEMPLATE_MISSING"
  | "PROFILE_TEMPLATE_INVALID"
  | "PROFILE_READ_FAILED"
  | "PROFILE_INVALID"
  | "PROFILE_UNSUPPORTED_SCHEMA"
  | "PROFILE_WRITE_FAILED"
  | "PROFILE_PERMISSION_DENIED"
  | "PROFILE_RACE_FAILED";

export type UserProfileV1 = Readonly<{
  schemaVersion: typeof userProfileSchemaVersion;
  userId: typeof localUserProfileUserId;
  name: string;
  email: string;
  organization: string;
  jobTitle: string;
  userType: "LOCAL";
}>;

export type UserProfileState =
  | Readonly<{
      status: "ready";
      profile: UserProfileV1;
      source: "initialized" | "persisted";
    }>
  | Readonly<{
      status: "error";
      code: UserProfileErrorCode;
      message: string;
    }>;

export type UserProfileParseResult =
  | Readonly<{ ok: true; profile: UserProfileV1 }>
  | Readonly<{ ok: false; code: UserProfileErrorCode; message: string }>;

const profileKeys = new Set([
  "schemaVersion",
  "userId",
  "name",
  "email",
  "organization",
  "jobTitle",
  "userType",
]);
const controlCharacterPattern = /[\u0000-\u001f\u007f-\u009f]/u;

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function normalizedText(value: unknown, maximumLength: number) {
  if (typeof value !== "string") return undefined;
  const text = value.trim();
  if (!text || text.length > maximumLength || controlCharacterPattern.test(text)) return undefined;
  return text;
}

export function parseUserProfile(value: unknown): UserProfileParseResult {
  if (!isRecord(value)) {
    return { ok: false, code: "PROFILE_INVALID", message: "用户资料必须是 JSON 对象。" };
  }
  if (value.schemaVersion !== userProfileSchemaVersion) {
    return { ok: false, code: "PROFILE_UNSUPPORTED_SCHEMA", message: "用户资料版本不受支持。" };
  }
  if (Object.keys(value).some(key => !profileKeys.has(key))) {
    return { ok: false, code: "PROFILE_INVALID", message: "用户资料包含不支持的字段。" };
  }
  if (value.userId !== localUserProfileUserId) {
    return { ok: false, code: "PROFILE_INVALID", message: "用户标识与当前产品不匹配。" };
  }
  if (value.userType !== "LOCAL") {
    return { ok: false, code: "PROFILE_INVALID", message: "用户类型必须为 LOCAL。" };
  }
  const name = normalizedText(value.name, 64);
  const email = normalizedText(value.email, 254);
  const organization = normalizedText(value.organization, 100);
  const jobTitle = normalizedText(value.jobTitle, 100);
  if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email) || !organization || !jobTitle) {
    return { ok: false, code: "PROFILE_INVALID", message: "用户资料字段格式无效。" };
  }
  return {
    ok: true,
    profile: Object.freeze({
      schemaVersion: userProfileSchemaVersion,
      userId: localUserProfileUserId,
      name,
      email,
      organization,
      jobTitle,
      userType: "LOCAL",
    }),
  };
}
