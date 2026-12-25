import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import type { LicenseDatabase } from "@/db/client";
import { licenseEntitlement, licenseTenant, licenseUser, type LicenseEntitlementRecord, type LicenseTenantRecord, type LicenseUserRecord } from "@/db/schema";
import { LicenseError, isUniqueConstraintError } from "@/lib/licenseError";
import { hashPassword } from "@/lib/passwords";
import { recordAudit } from "@/services/auditLog";
import type { LicenseServiceContext } from "@/services/context";
import { listUserDevices, revokeDevice, toDeviceView, type DeviceView } from "@/services/deviceSlots";

export const adminActorId = "env-admin";

export function createTenant(context: LicenseServiceContext, input: { name: string }): LicenseTenantRecord {
  const { db } = context.database;
  const now = Date.now();
  const tenant: LicenseTenantRecord = { id: randomUUID(), name: input.name, status: "active", createdAt: now, updatedAt: now, disabledAt: 0 };
  db.insert(licenseTenant).values(tenant).run();
  recordAudit(context.database, { actorType: "admin", actorId: adminActorId, action: "tenant.create", targetType: "tenant", targetId: tenant.id, detail: { name: tenant.name } });
  return tenant;
}

export function setTenantStatus(context: LicenseServiceContext, input: { tenantId: string; status: "active" | "disabled" }): LicenseTenantRecord {
  const { db } = context.database;
  const tenant = db.select().from(licenseTenant).where(eq(licenseTenant.id, input.tenantId)).get();
  if (!tenant) throw new LicenseError("TENANT_NOT_FOUND", "租户不存在", 404);
  if (tenant.status === input.status) return tenant;
  const now = Date.now();
  const updated: LicenseTenantRecord = { ...tenant, status: input.status, updatedAt: now, disabledAt: input.status === "disabled" ? now : 0 };
  db.update(licenseTenant).set({ status: updated.status, updatedAt: updated.updatedAt, disabledAt: updated.disabledAt }).where(eq(licenseTenant.id, tenant.id)).run();
  recordAudit(context.database, {
    actorType: "admin",
    actorId: adminActorId,
    action: input.status === "disabled" ? "tenant.disable" : "tenant.enable",
    targetType: "tenant",
    targetId: tenant.id,
    detail: { previousStatus: tenant.status },
  });
  return updated;
}

export async function createUser(context: LicenseServiceContext, input: { tenantId: string; userName: string; password: string; entitlementExpiresAt: number }): Promise<{ user: LicenseUserRecord; entitlement: LicenseEntitlementRecord }> {
  const { db, client } = context.database;
  const now = Date.now();
  if (!Number.isSafeInteger(input.entitlementExpiresAt) || input.entitlementExpiresAt <= now) {
    throw new LicenseError("INVALID_REQUEST", "entitlementExpiresAt 必须是未来的毫秒时间戳", 400);
  }
  const tenant = db.select().from(licenseTenant).where(eq(licenseTenant.id, input.tenantId)).get();
  if (!tenant) throw new LicenseError("TENANT_NOT_FOUND", "租户不存在", 404);
  const userNameKey = input.userName.normalize("NFKC").trim().toLowerCase();
  const passwordHash = await hashPassword(input.password);
  const user: LicenseUserRecord = {
    id: randomUUID(),
    tenantId: tenant.id,
    userName: input.userName,
    userNameKey,
    passwordHash,
    status: "active",
    failedAttempts: 0,
    lockedUntil: 0,
    createdAt: now,
    updatedAt: now,
    disabledAt: 0,
    lastLoginAt: 0,
  };
  const entitlement: LicenseEntitlementRecord = { userId: user.id, expiresAt: input.entitlementExpiresAt, createdAt: now, updatedAt: now };
  try {
    client.transaction(() => {
      db.insert(licenseUser).values(user).run();
      db.insert(licenseEntitlement).values(entitlement).run();
    }).immediate();
  } catch (error) {
    if (isUniqueConstraintError(error)) throw new LicenseError("USER_NAME_TAKEN", "账号名已存在", 409);
    throw error;
  }
  recordAudit(context.database, {
    actorType: "admin",
    actorId: adminActorId,
    action: "user.create",
    targetType: "user",
    targetId: user.id,
    detail: { tenantId: tenant.id, userName: user.userName, entitlementExpiresAt: entitlement.expiresAt },
  });
  return { user, entitlement };
}

export function setUserStatus(context: LicenseServiceContext, input: { userId: string; status: "active" | "disabled" }): LicenseUserRecord {
  const { db } = context.database;
  const user = db.select().from(licenseUser).where(eq(licenseUser.id, input.userId)).get();
  if (!user) throw new LicenseError("USER_NOT_FOUND", "账号不存在", 404);
  if (user.status === input.status) return user;
  const now = Date.now();
  const updated: LicenseUserRecord = { ...user, status: input.status, updatedAt: now, disabledAt: input.status === "disabled" ? now : 0 };
  db.update(licenseUser).set({ status: updated.status, updatedAt: updated.updatedAt, disabledAt: updated.disabledAt }).where(eq(licenseUser.id, user.id)).run();
  recordAudit(context.database, {
    actorType: "admin",
    actorId: adminActorId,
    action: input.status === "disabled" ? "user.disable" : "user.enable",
    targetType: "user",
    targetId: user.id,
    detail: { previousStatus: user.status },
  });
  return updated;
}

export function extendEntitlement(context: LicenseServiceContext, input: { userId: string; expiresAt: number }): LicenseEntitlementRecord {
  const { db } = context.database;
  const now = Date.now();
  if (!Number.isSafeInteger(input.expiresAt) || input.expiresAt <= now) throw new LicenseError("INVALID_EXTENSION", "新的到期时间必须在未来", 400);
  const entitlement = db.select().from(licenseEntitlement).where(eq(licenseEntitlement.userId, input.userId)).get();
  if (!entitlement) throw new LicenseError("USER_NOT_FOUND", "账号不存在", 404);
  if (input.expiresAt <= entitlement.expiresAt) throw new LicenseError("INVALID_EXTENSION", "新的到期时间必须晚于当前到期时间", 400);
  const updated: LicenseEntitlementRecord = { ...entitlement, expiresAt: input.expiresAt, updatedAt: now };
  db.update(licenseEntitlement).set({ expiresAt: updated.expiresAt, updatedAt: updated.updatedAt }).where(eq(licenseEntitlement.userId, entitlement.userId)).run();
  recordAudit(context.database, {
    actorType: "admin",
    actorId: adminActorId,
    action: "entitlement.extend",
    targetType: "entitlement",
    targetId: entitlement.userId,
    detail: { previousExpiresAt: entitlement.expiresAt, expiresAt: updated.expiresAt },
  });
  return updated;
}

export function listDevicesForAdmin(context: LicenseServiceContext, userId: string): DeviceView[] {
  const user = context.database.db.select({ id: licenseUser.id }).from(licenseUser).where(eq(licenseUser.id, userId)).get();
  if (!user) throw new LicenseError("USER_NOT_FOUND", "账号不存在", 404);
  return listUserDevices(context.database, userId).map(device => toDeviceView(device));
}

export function revokeDeviceByAdmin(context: LicenseServiceContext, deviceId: string): DeviceView {
  const revoked = revokeDevice(context.database, { deviceId, now: Date.now(), reason: "adminRevoked" });
  recordAudit(context.database, { actorType: "admin", actorId: adminActorId, action: "device.revoke", targetType: "device", targetId: revoked.id, detail: { userId: revoked.userId } });
  return toDeviceView(revoked);
}

export function revokeDeviceByUser(context: LicenseServiceContext, input: { userId: string; deviceId: string }): DeviceView {
  const revoked = revokeDevice(context.database, { deviceId: input.deviceId, userId: input.userId, now: Date.now(), reason: "userRevoked" });
  recordAudit(context.database, { actorType: "user", actorId: input.userId, action: "device.revoke", targetType: "device", targetId: revoked.id, detail: {} });
  return toDeviceView(revoked);
}
