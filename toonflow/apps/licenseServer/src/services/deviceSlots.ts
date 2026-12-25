import { randomUUID } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import type { LicenseDatabase } from "@/db/client";
import { licenseDevice, type LicenseDeviceRecord } from "@/db/schema";
import { maxDevicesPerAccount } from "@/config";
import { LicenseError, isUniqueConstraintError } from "@/lib/licenseError";

export interface DeviceActivationInput {
  userId: string;
  deviceKey: string;
  name?: string;
  platform?: string;
  now: number;
}

export interface DeviceActivationResult {
  device: LicenseDeviceRecord;
  created: boolean;
  reactivated: boolean;
}

/**
 * 设备槽位按 accountId（userId）独立计算：每个账号最多 maxDevicesPerAccount 个有效设备。
 * 占位在单个 IMMEDIATE 事务内完成，并由唯一索引 (userId, slot) 作为并发下的最终兜底。
 */
export function activateDeviceSlot(database: LicenseDatabase, input: DeviceActivationInput): DeviceActivationResult {
  const { db, client } = database;
  const run = client.transaction((): DeviceActivationResult => {
    const existing = db.select().from(licenseDevice)
      .where(and(eq(licenseDevice.userId, input.userId), eq(licenseDevice.deviceKey, input.deviceKey))).get();
    if (existing?.status === "active") {
      const name = input.name ?? existing.name;
      const platform = input.platform ?? existing.platform;
      db.update(licenseDevice).set({ name, platform, lastSeenAt: input.now }).where(eq(licenseDevice.id, existing.id)).run();
      return { device: { ...existing, name, platform, lastSeenAt: input.now }, created: false, reactivated: false };
    }
    const activeSlots = db.select({ slot: licenseDevice.slot }).from(licenseDevice)
      .where(and(eq(licenseDevice.userId, input.userId), eq(licenseDevice.status, "active"))).all();
    const usedSlots = new Set(activeSlots.map(row => row.slot));
    const freeSlot = Array.from({ length: maxDevicesPerAccount }, (_, index) => index + 1).find(slot => !usedSlots.has(slot));
    if (freeSlot === undefined) throw new LicenseError("DEVICE_LIMIT_REACHED", `该账号已激活 ${maxDevicesPerAccount} 台设备，无法再激活新设备`, 403);
    if (existing) {
      const updated: LicenseDeviceRecord = {
        ...existing,
        status: "active",
        slot: freeSlot,
        name: input.name ?? existing.name,
        platform: input.platform ?? existing.platform,
        activatedAt: input.now,
        lastSeenAt: input.now,
        revokedAt: 0,
      };
      db.update(licenseDevice).set({
        status: updated.status,
        slot: updated.slot,
        name: updated.name,
        platform: updated.platform,
        activatedAt: updated.activatedAt,
        lastSeenAt: updated.lastSeenAt,
        revokedAt: 0,
      }).where(eq(licenseDevice.id, existing.id)).run();
      return { device: updated, created: false, reactivated: true };
    }
    const device: LicenseDeviceRecord = {
      id: randomUUID(),
      userId: input.userId,
      deviceKey: input.deviceKey,
      name: input.name ?? "",
      platform: input.platform ?? "",
      slot: freeSlot,
      status: "active",
      activatedAt: input.now,
      lastSeenAt: input.now,
      revokedAt: 0,
    };
    db.insert(licenseDevice).values(device).run();
    return { device, created: true, reactivated: false };
  });
  try {
    return run.immediate();
  } catch (error) {
    if (isUniqueConstraintError(error)) throw new LicenseError("DEVICE_LIMIT_REACHED", `该账号已激活 ${maxDevicesPerAccount} 台设备，无法再激活新设备`, 403);
    throw error;
  }
}

export function revokeDevice(database: LicenseDatabase, input: { deviceId: string; userId?: string; now: number; reason: string }): LicenseDeviceRecord {
  const { db } = database;
  const device = db.select().from(licenseDevice).where(eq(licenseDevice.id, input.deviceId)).get();
  if (!device || (input.userId !== undefined && device.userId !== input.userId)) throw new LicenseError("DEVICE_NOT_FOUND", "设备不存在", 404);
  if (device.status === "revoked") return device;
  // 只撤销设备并释放槽位；该设备上的会话与访问令牌不单独撤销，下一次验证会因设备已撤销被拒（DEVICE_REVOKED）。
  // 同一设备重新激活时，登录事务会替换该设备上的全部旧会话与访问令牌。
  db.update(licenseDevice).set({ status: "revoked", slot: null, revokedAt: input.now }).where(eq(licenseDevice.id, device.id)).run();
  return { ...device, status: "revoked", slot: null, revokedAt: input.now };
}

export function listUserDevices(database: LicenseDatabase, userId: string): LicenseDeviceRecord[] {
  return database.db.select().from(licenseDevice).where(eq(licenseDevice.userId, userId))
    .orderBy(asc(licenseDevice.slot), asc(licenseDevice.activatedAt)).all();
}

export interface DeviceView {
  id: string;
  deviceKey: string;
  name: string;
  platform: string;
  slot: number | null;
  status: "active" | "revoked";
  activatedAt: number;
  lastSeenAt: number;
  revokedAt: number;
  current: boolean;
}

export function toDeviceView(device: LicenseDeviceRecord, currentDeviceId?: string): DeviceView {
  return {
    id: device.id,
    deviceKey: device.deviceKey,
    name: device.name,
    platform: device.platform,
    slot: device.slot,
    status: device.status,
    activatedAt: device.activatedAt,
    lastSeenAt: device.lastSeenAt,
    revokedAt: device.revokedAt,
    current: currentDeviceId !== undefined && device.id === currentDeviceId,
  };
}
