import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

const accessTokenPrefix = "evat_";
const refreshTokenPrefix = "evrt_";

export function createAccessToken(): string {
  return `${accessTokenPrefix}${randomBytes(32).toString("base64url")}`;
}

export function createRefreshToken(): string {
  return `${refreshTokenPrefix}${randomBytes(32).toString("base64url")}`;
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function isAccessToken(token: string): boolean {
  return /^evat_[A-Za-z0-9_-]{43}$/.test(token);
}

export function isRefreshToken(token: string): boolean {
  return /^evrt_[A-Za-z0-9_-]{43}$/.test(token);
}

export function sameAdminToken(presented: string, expected: string): boolean {
  const actual = Buffer.from(hashToken(presented), "hex");
  const wanted = Buffer.from(hashToken(expected), "hex");
  return actual.length === wanted.length && timingSafeEqual(actual, wanted);
}
