import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const licenseTenant = sqliteTable("licenseTenant", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  status: text("status", { enum: ["active", "disabled"] }).notNull(),
  createdAt: integer("createdAt").notNull(),
  updatedAt: integer("updatedAt").notNull(),
  disabledAt: integer("disabledAt").notNull().default(0),
});

export const licenseUser = sqliteTable("licenseUser", {
  id: text("id").primaryKey(),
  tenantId: text("tenantId").notNull().references(() => licenseTenant.id),
  userName: text("userName").notNull(),
  userNameKey: text("userNameKey").notNull().unique(),
  passwordHash: text("passwordHash").notNull(),
  status: text("status", { enum: ["active", "disabled"] }).notNull(),
  failedAttempts: integer("failedAttempts").notNull().default(0),
  lockedUntil: integer("lockedUntil").notNull().default(0),
  createdAt: integer("createdAt").notNull(),
  updatedAt: integer("updatedAt").notNull(),
  disabledAt: integer("disabledAt").notNull().default(0),
  lastLoginAt: integer("lastLoginAt").notNull().default(0),
});

export const licenseEntitlement = sqliteTable("licenseEntitlement", {
  userId: text("userId").primaryKey().references(() => licenseUser.id),
  expiresAt: integer("expiresAt").notNull(),
  createdAt: integer("createdAt").notNull(),
  updatedAt: integer("updatedAt").notNull(),
});

export const licenseDevice = sqliteTable("licenseDevice", {
  id: text("id").primaryKey(),
  userId: text("userId").notNull().references(() => licenseUser.id),
  deviceKey: text("deviceKey").notNull(),
  name: text("name").notNull().default(""),
  platform: text("platform").notNull().default(""),
  // slot 只对有效设备有值（1 或 2）；设备撤销后置空，释放该账号的设备槽位。
  slot: integer("slot"),
  status: text("status", { enum: ["active", "revoked"] }).notNull(),
  activatedAt: integer("activatedAt").notNull(),
  lastSeenAt: integer("lastSeenAt").notNull().default(0),
  revokedAt: integer("revokedAt").notNull().default(0),
}, table => [
  uniqueIndex("licenseDeviceUserDeviceKey").on(table.userId, table.deviceKey),
  uniqueIndex("licenseDeviceUserSlot").on(table.userId, table.slot),
  index("licenseDeviceUserId").on(table.userId),
]);

export const licenseSession = sqliteTable("licenseSession", {
  id: text("id").primaryKey(),
  userId: text("userId").notNull().references(() => licenseUser.id),
  deviceId: text("deviceId").notNull().references(() => licenseDevice.id),
  refreshTokenHash: text("refreshTokenHash").notNull().unique(),
  previousRefreshTokenHash: text("previousRefreshTokenHash"),
  refreshExpiresAt: integer("refreshExpiresAt").notNull(),
  expiresAt: integer("expiresAt").notNull(),
  createdAt: integer("createdAt").notNull(),
  lastRefreshedAt: integer("lastRefreshedAt").notNull().default(0),
  revokedAt: integer("revokedAt").notNull().default(0),
  revokedReason: text("revokedReason").notNull().default(""),
});

export const licenseAccessToken = sqliteTable("licenseAccessToken", {
  tokenHash: text("tokenHash").primaryKey(),
  sessionId: text("sessionId").notNull().references(() => licenseSession.id),
  userId: text("userId").notNull(),
  deviceId: text("deviceId").notNull(),
  expiresAt: integer("expiresAt").notNull(),
  createdAt: integer("createdAt").notNull(),
  revokedAt: integer("revokedAt").notNull().default(0),
});

export const licenseAuditLog = sqliteTable("licenseAuditLog", {
  id: text("id").primaryKey(),
  actorType: text("actorType", { enum: ["admin", "user", "system"] }).notNull(),
  actorId: text("actorId").notNull(),
  action: text("action").notNull(),
  targetType: text("targetType").notNull(),
  targetId: text("targetId").notNull(),
  detail: text("detail").notNull().default("{}"),
  createdAt: integer("createdAt").notNull(),
});

export type LicenseTenantRecord = typeof licenseTenant.$inferSelect;
export type LicenseUserRecord = typeof licenseUser.$inferSelect;
export type LicenseEntitlementRecord = typeof licenseEntitlement.$inferSelect;
export type LicenseDeviceRecord = typeof licenseDevice.$inferSelect;
export type LicenseSessionRecord = typeof licenseSession.$inferSelect;
export type LicenseAccessTokenRecord = typeof licenseAccessToken.$inferSelect;
