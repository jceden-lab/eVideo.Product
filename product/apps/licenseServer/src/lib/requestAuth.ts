import type { Request } from "express";
import { LicenseError } from "@/lib/licenseError";
import { sameAdminToken } from "@/lib/tokens";

export function readBearerToken(request: Request): string | undefined {
  const header = request.headers.authorization;
  if (typeof header !== "string") return undefined;
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match?.[1];
}

export function requireUserToken(request: Request): string {
  const token = readBearerToken(request);
  if (!token) throw new LicenseError("ACCESS_TOKEN_MISSING", "缺少访问令牌", 401);
  return token;
}

export function requireAdminToken(request: Request, adminToken: string): void {
  const token = readBearerToken(request);
  if (!token || !sameAdminToken(token, adminToken)) throw new LicenseError("ADMIN_UNAUTHORIZED", "管理凭据无效", 401);
}
