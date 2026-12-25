import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { LicenseDatabase } from "@/db/client";
import {
  licenseAccessToken,
  licenseDevice,
  licenseEntitlement,
  licenseSession,
  licenseTenant,
  licenseUser,
  type LicenseDeviceRecord,
  type LicenseEntitlementRecord,
  type LicenseSessionRecord,
  type LicenseTenantRecord,
  type LicenseUserRecord,
} from "@/db/schema";
import { LicenseError } from "@/lib/licenseError";
import { verifyAgainstDummyPassword, verifyPassword } from "@/lib/passwords";
import { createAccessToken, createRefreshToken, hashToken, isAccessToken, isRefreshToken } from "@/lib/tokens";
import { recordAudit } from "@/services/auditLog";
import type { LicenseServiceContext } from "@/services/context";
import { activateDeviceSlot } from "@/services/deviceSlots";

export interface AuthorizationSnapshot {
  user: LicenseUserRecord;
  tenant: LicenseTenantRecord;
  entitlement: LicenseEntitlementRecord;
  device: LicenseDeviceRecord;
  session: LicenseSessionRecord;
}

export interface AuthorizedAccess extends AuthorizationSnapshot {
  accessTokenExpiresAt: number;
}

export interface StatusPayload {
  authorized: true;
  user: { id: string; userName: string; status: string };
  tenant: { id: string; name: string };
  entitlement: { expiresAt: number };
  device: { id: string; deviceKey: string; name: string; platform: string; slot: number | null; activatedAt: number };
  session: { expiresAt: number };
}

export interface TokenBundle {
  accessToken: string;
  accessTokenExpiresAt: number;
  refreshToken: string;
  refreshTokenExpiresAt: number;
  sessionExpiresAt: number;
}

export interface LoginInput {
  userName: string;
  password: string;
  deviceKey: string;
  deviceName?: string;
  platform?: string;
}

export function accountKey(value: string): string {
  return value.normalize("NFKC").trim().toLowerCase();
}

export function buildStatusPayload(snapshot: AuthorizationSnapshot): StatusPayload {
  return {
    authorized: true,
    user: { id: snapshot.user.id, userName: snapshot.user.userName, status: snapshot.user.status },
    tenant: { id: snapshot.tenant.id, name: snapshot.tenant.name },
    entitlement: { expiresAt: snapshot.entitlement.expiresAt },
    device: {
      id: snapshot.device.id,
      deviceKey: snapshot.device.deviceKey,
      name: snapshot.device.name,
      platform: snapshot.device.platform,
      slot: snapshot.device.slot,
      activatedAt: snapshot.device.activatedAt,
    },
    session: { expiresAt: snapshot.session.expiresAt },
  };
}

/**
 * 授权状态的权威判断：用户禁用、租户禁用、设备撤销、授权到期都在下一次验证时生效。
 */
export function resolveAuthorizationState(context: LicenseServiceContext, session: LicenseSessionRecord, now = Date.now()): AuthorizationSnapshot {
  const { db } = context.database;
  const user = db.select().from(licenseUser).where(eq(licenseUser.id, session.userId)).get();
  if (!user) throw new LicenseError("USER_NOT_FOUND", "账号不存在", 403);
  const tenant = db.select().from(licenseTenant).where(eq(licenseTenant.id, user.tenantId)).get();
  if (!tenant) throw new LicenseError("TENANT_NOT_FOUND", "租户不存在", 403);
  const device = db.select().from(licenseDevice).where(eq(licenseDevice.id, session.deviceId)).get();
  if (user.status !== "active") throw new LicenseError("USER_DISABLED", "账号已被禁用", 403);
  if (tenant.status !== "active") throw new LicenseError("TENANT_DISABLED", "所属租户已被禁用", 403);
  if (!device || device.status !== "active" || device.slot === null) throw new LicenseError("DEVICE_REVOKED", "设备已被撤销", 403);
  const entitlement = db.select().from(licenseEntitlement).where(eq(licenseEntitlement.userId, user.id)).get();
  if (!entitlement || entitlement.expiresAt <= now) throw new LicenseError("ENTITLEMENT_EXPIRED", "授权已到期", 403);
  return { user, tenant, entitlement, device, session };
}

export function authenticateAccessToken(context: LicenseServiceContext, token: string, now = Date.now()): AuthorizedAccess {
  const { db } = context.database;
  if (!isAccessToken(token)) throw new LicenseError("ACCESS_TOKEN_INVALID", "访问令牌无效", 401);
  const record = db.select().from(licenseAccessToken).where(eq(licenseAccessToken.tokenHash, hashToken(token))).get();
  if (!record || record.revokedAt > 0) throw new LicenseError("ACCESS_TOKEN_INVALID", "访问令牌无效", 401);
  if (record.expiresAt <= now) throw new LicenseError("ACCESS_TOKEN_EXPIRED", "访问令牌已过期", 401);
  const session = db.select().from(licenseSession).where(eq(licenseSession.id, record.sessionId)).get();
  if (!session || session.revokedAt > 0) throw new LicenseError("SESSION_REVOKED", "会话已失效，请重新登录", 401);
  if (session.expiresAt <= now) throw new LicenseError("SESSION_EXPIRED", "会话已过期，请重新登录", 401);
  const snapshot = resolveAuthorizationState(context, session, now);
  db.update(licenseDevice).set({ lastSeenAt: now }).where(eq(licenseDevice.id, snapshot.device.id)).run();
  return { ...snapshot, accessTokenExpiresAt: record.expiresAt };
}

export function revokeSession(database: LicenseDatabase, sessionId: string, reason: string, now = Date.now()): void {
  const { db, client } = database;
  client.transaction(() => {
    db.update(licenseSession).set({ revokedAt: now, revokedReason: reason })
      .where(and(eq(licenseSession.id, sessionId), eq(licenseSession.revokedAt, 0))).run();
    db.update(licenseAccessToken).set({ revokedAt: now })
      .where(and(eq(licenseAccessToken.sessionId, sessionId), eq(licenseAccessToken.revokedAt, 0))).run();
  }).immediate();
}

export async function login(context: LicenseServiceContext, input: LoginInput): Promise<TokenBundle & { status: StatusPayload }> {
  const { config, database } = context;
  const { db, client } = database;
  const now = Date.now();
  const user = db.select().from(licenseUser).where(eq(licenseUser.userNameKey, accountKey(input.userName))).get();
  if (!user) {
    await verifyAgainstDummyPassword(input.password);
    throw new LicenseError("INVALID_CREDENTIALS", "账号或密码错误", 401);
  }
  if (user.lockedUntil > now) {
    throw new LicenseError("ACCOUNT_LOCKED", "尝试次数过多，请稍后重试", 429, { retryAfterSeconds: Math.ceil((user.lockedUntil - now) / 1000) });
  }
  const passwordMatches = await verifyPassword(input.password, user.passwordHash);
  if (!passwordMatches) {
    // ACT: 账号级失败锁定；锁定到期后下一次失败从 1 重新计数（与仓库现有账号认证口径一致）。
    const attempts = user.lockedUntil > 0 ? 1 : user.failedAttempts + 1;
    const lockedUntil = attempts >= config.loginMaxFailures ? now + config.loginLockMs : 0;
    db.update(licenseUser).set({ failedAttempts: attempts, lockedUntil, updatedAt: now }).where(eq(licenseUser.id, user.id)).run();
    throw new LicenseError("INVALID_CREDENTIALS", "账号或密码错误", 401);
  }
  if (user.status !== "active") throw new LicenseError("USER_DISABLED", "账号已被禁用", 403);
  const tenant = db.select().from(licenseTenant).where(eq(licenseTenant.id, user.tenantId)).get();
  if (!tenant) throw new LicenseError("TENANT_NOT_FOUND", "租户不存在", 403);
  if (tenant.status !== "active") throw new LicenseError("TENANT_DISABLED", "所属租户已被禁用", 403);
  const entitlement = db.select().from(licenseEntitlement).where(eq(licenseEntitlement.userId, user.id)).get();
  if (!entitlement || entitlement.expiresAt <= now) throw new LicenseError("ENTITLEMENT_EXPIRED", "授权已到期", 403);

  // 登录即占用设备槽位：新设备占空闲槽位，已撤销设备重新激活同样受两台上限约束。
  const activation = activateDeviceSlot(database, { userId: user.id, deviceKey: input.deviceKey, name: input.deviceName, platform: input.platform, now });

  const issuedAt = Date.now();
  const sessionId = randomUUID();
  const accessToken = createAccessToken();
  const refreshToken = createRefreshToken();
  const sessionExpiresAt = issuedAt + config.sessionMaxTtlMs;
  const accessTokenExpiresAt = Math.min(issuedAt + config.accessTokenTtlMs, sessionExpiresAt);
  const refreshTokenExpiresAt = Math.min(issuedAt + config.refreshTokenTtlMs, sessionExpiresAt);

  client.transaction(() => {
    // 同一设备重新登录会替换该设备上的旧会话，避免同一设备累积多个有效会话。
    db.update(licenseSession).set({ revokedAt: issuedAt, revokedReason: "replacedByLogin" })
      .where(and(eq(licenseSession.deviceId, activation.device.id), eq(licenseSession.revokedAt, 0))).run();
    db.update(licenseAccessToken).set({ revokedAt: issuedAt })
      .where(and(eq(licenseAccessToken.deviceId, activation.device.id), eq(licenseAccessToken.revokedAt, 0))).run();
    db.insert(licenseSession).values({
      id: sessionId,
      userId: user.id,
      deviceId: activation.device.id,
      refreshTokenHash: hashToken(refreshToken),
      previousRefreshTokenHash: null,
      refreshExpiresAt: refreshTokenExpiresAt,
      expiresAt: sessionExpiresAt,
      createdAt: issuedAt,
      lastRefreshedAt: 0,
      revokedAt: 0,
      revokedReason: "",
    }).run();
    db.insert(licenseAccessToken).values({
      tokenHash: hashToken(accessToken),
      sessionId,
      userId: user.id,
      deviceId: activation.device.id,
      expiresAt: accessTokenExpiresAt,
      createdAt: issuedAt,
      revokedAt: 0,
    }).run();
    db.update(licenseUser).set({ failedAttempts: 0, lockedUntil: 0, lastLoginAt: issuedAt, updatedAt: issuedAt }).where(eq(licenseUser.id, user.id)).run();
  }).immediate();

  recordAudit(database, {
    actorType: "user",
    actorId: user.id,
    action: "auth.login",
    targetType: "user",
    targetId: user.id,
    detail: { deviceId: activation.device.id, slot: activation.device.slot },
  });
  if (activation.created || activation.reactivated) {
    recordAudit(database, {
      actorType: "user",
      actorId: user.id,
      action: activation.created ? "device.activate" : "device.reactivate",
      targetType: "device",
      targetId: activation.device.id,
      detail: { slot: activation.device.slot },
    });
  }

  const session = db.select().from(licenseSession).where(eq(licenseSession.id, sessionId)).get();
  if (!session) throw new LicenseError("INTERNAL_ERROR", "会话创建失败", 500);
  return { accessToken, accessTokenExpiresAt, refreshToken, refreshTokenExpiresAt, sessionExpiresAt, status: buildStatusPayload(resolveAuthorizationState(context, session, issuedAt)) };
}

export function refresh(context: LicenseServiceContext, refreshToken: string): TokenBundle & { status: StatusPayload } {
  const { config, database } = context;
  const { db, client } = database;
  const now = Date.now();
  if (!isRefreshToken(refreshToken)) throw new LicenseError("REFRESH_TOKEN_INVALID", "刷新令牌无效", 401);
  const tokenHash = hashToken(refreshToken);
  const session = db.select().from(licenseSession).where(eq(licenseSession.refreshTokenHash, tokenHash)).get();
  if (!session) {
    const reused = db.select().from(licenseSession).where(eq(licenseSession.previousRefreshTokenHash, tokenHash)).get();
    if (reused) {
      revokeSession(database, reused.id, "refreshTokenReuse", now);
      recordAudit(database, { actorType: "user", actorId: reused.userId, action: "session.revoke", targetType: "session", targetId: reused.id, detail: { reason: "refreshTokenReuse" } });
      throw new LicenseError("REFRESH_TOKEN_REUSED", "刷新令牌已被使用过，会话已撤销，请重新登录", 401);
    }
    throw new LicenseError("REFRESH_TOKEN_INVALID", "刷新令牌无效", 401);
  }
  if (session.revokedAt > 0) throw new LicenseError("SESSION_REVOKED", "会话已失效，请重新登录", 401);
  if (session.expiresAt <= now) throw new LicenseError("SESSION_EXPIRED", "会话已过期，请重新登录", 401);
  if (session.refreshExpiresAt <= now) throw new LicenseError("REFRESH_TOKEN_EXPIRED", "刷新令牌已过期，请重新登录", 401);
  resolveAuthorizationState(context, session, now);

  const accessToken = createAccessToken();
  const nextRefreshToken = createRefreshToken();
  const accessTokenExpiresAt = Math.min(now + config.accessTokenTtlMs, session.expiresAt);
  const refreshTokenExpiresAt = Math.min(now + config.refreshTokenTtlMs, session.expiresAt);
  client.transaction(() => {
    db.update(licenseSession).set({
      refreshTokenHash: hashToken(nextRefreshToken),
      previousRefreshTokenHash: tokenHash,
      refreshExpiresAt: refreshTokenExpiresAt,
      lastRefreshedAt: now,
    }).where(eq(licenseSession.id, session.id)).run();
    db.insert(licenseAccessToken).values({
      tokenHash: hashToken(accessToken),
      sessionId: session.id,
      userId: session.userId,
      deviceId: session.deviceId,
      expiresAt: accessTokenExpiresAt,
      createdAt: now,
      revokedAt: 0,
    }).run();
  }).immediate();
  const updatedSession = db.select().from(licenseSession).where(eq(licenseSession.id, session.id)).get();
  if (!updatedSession) throw new LicenseError("INTERNAL_ERROR", "会话刷新失败", 500);
  return {
    accessToken,
    accessTokenExpiresAt,
    refreshToken: nextRefreshToken,
    refreshTokenExpiresAt,
    sessionExpiresAt: updatedSession.expiresAt,
    status: buildStatusPayload(resolveAuthorizationState(context, updatedSession, now)),
  };
}

export function logout(context: LicenseServiceContext, refreshToken: string): { loggedOut: boolean } {
  const { database } = context;
  const { db } = database;
  if (!isRefreshToken(refreshToken)) return { loggedOut: false };
  const tokenHash = hashToken(refreshToken);
  const session = db.select().from(licenseSession).where(eq(licenseSession.refreshTokenHash, tokenHash)).get()
    ?? db.select().from(licenseSession).where(eq(licenseSession.previousRefreshTokenHash, tokenHash)).get();
  if (!session || session.revokedAt > 0) return { loggedOut: false };
  revokeSession(database, session.id, "logout", Date.now());
  recordAudit(database, { actorType: "user", actorId: session.userId, action: "auth.logout", targetType: "session", targetId: session.id, detail: {} });
  return { loggedOut: true };
}

export function verifyAccess(context: LicenseServiceContext, accessToken: string): { status: StatusPayload; accessTokenExpiresAt: number } {
  const access = authenticateAccessToken(context, accessToken);
  return { status: buildStatusPayload(access), accessTokenExpiresAt: access.accessTokenExpiresAt };
}
