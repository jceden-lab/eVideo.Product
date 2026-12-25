import type { Database } from "bun:sqlite";

export interface LicenseMigration {
  version: number;
  name: string;
  statements: string[];
}

export const licenseMigrations: LicenseMigration[] = [
  {
    version: 1,
    name: "initialLicenseSchema",
    statements: [
      `CREATE TABLE IF NOT EXISTS "licenseTenant" (
        "id" TEXT PRIMARY KEY NOT NULL,
        "name" TEXT NOT NULL,
        "status" TEXT NOT NULL CHECK ("status" IN ('active', 'disabled')),
        "createdAt" INTEGER NOT NULL,
        "updatedAt" INTEGER NOT NULL,
        "disabledAt" INTEGER NOT NULL DEFAULT 0
      )`,
      `CREATE TABLE IF NOT EXISTS "licenseUser" (
        "id" TEXT PRIMARY KEY NOT NULL,
        "tenantId" TEXT NOT NULL REFERENCES "licenseTenant"("id"),
        "userName" TEXT NOT NULL,
        "userNameKey" TEXT NOT NULL UNIQUE,
        "passwordHash" TEXT NOT NULL,
        "status" TEXT NOT NULL CHECK ("status" IN ('active', 'disabled')),
        "failedAttempts" INTEGER NOT NULL DEFAULT 0,
        "lockedUntil" INTEGER NOT NULL DEFAULT 0,
        "createdAt" INTEGER NOT NULL,
        "updatedAt" INTEGER NOT NULL,
        "disabledAt" INTEGER NOT NULL DEFAULT 0,
        "lastLoginAt" INTEGER NOT NULL DEFAULT 0
      )`,
      `CREATE TABLE IF NOT EXISTS "licenseEntitlement" (
        "userId" TEXT PRIMARY KEY NOT NULL REFERENCES "licenseUser"("id"),
        "expiresAt" INTEGER NOT NULL,
        "createdAt" INTEGER NOT NULL,
        "updatedAt" INTEGER NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS "licenseDevice" (
        "id" TEXT PRIMARY KEY NOT NULL,
        "userId" TEXT NOT NULL REFERENCES "licenseUser"("id"),
        "deviceKey" TEXT NOT NULL,
        "name" TEXT NOT NULL DEFAULT '',
        "platform" TEXT NOT NULL DEFAULT '',
        "slot" INTEGER CHECK ("slot" IN (1, 2)),
        "status" TEXT NOT NULL CHECK ("status" IN ('active', 'revoked')),
        "activatedAt" INTEGER NOT NULL,
        "lastSeenAt" INTEGER NOT NULL DEFAULT 0,
        "revokedAt" INTEGER NOT NULL DEFAULT 0
      )`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "licenseDeviceUserDeviceKey" ON "licenseDevice" ("userId", "deviceKey")`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "licenseDeviceUserSlot" ON "licenseDevice" ("userId", "slot")`,
      `CREATE INDEX IF NOT EXISTS "licenseDeviceUserId" ON "licenseDevice" ("userId")`,
      `CREATE TABLE IF NOT EXISTS "licenseSession" (
        "id" TEXT PRIMARY KEY NOT NULL,
        "userId" TEXT NOT NULL REFERENCES "licenseUser"("id"),
        "deviceId" TEXT NOT NULL REFERENCES "licenseDevice"("id"),
        "refreshTokenHash" TEXT NOT NULL UNIQUE,
        "previousRefreshTokenHash" TEXT,
        "refreshExpiresAt" INTEGER NOT NULL,
        "expiresAt" INTEGER NOT NULL,
        "createdAt" INTEGER NOT NULL,
        "lastRefreshedAt" INTEGER NOT NULL DEFAULT 0,
        "revokedAt" INTEGER NOT NULL DEFAULT 0,
        "revokedReason" TEXT NOT NULL DEFAULT ''
      )`,
      `CREATE INDEX IF NOT EXISTS "licenseSessionUserId" ON "licenseSession" ("userId")`,
      `CREATE INDEX IF NOT EXISTS "licenseSessionDeviceId" ON "licenseSession" ("deviceId")`,
      `CREATE TABLE IF NOT EXISTS "licenseAccessToken" (
        "tokenHash" TEXT PRIMARY KEY NOT NULL,
        "sessionId" TEXT NOT NULL REFERENCES "licenseSession"("id"),
        "userId" TEXT NOT NULL,
        "deviceId" TEXT NOT NULL,
        "expiresAt" INTEGER NOT NULL,
        "createdAt" INTEGER NOT NULL,
        "revokedAt" INTEGER NOT NULL DEFAULT 0
      )`,
      `CREATE INDEX IF NOT EXISTS "licenseAccessTokenSessionId" ON "licenseAccessToken" ("sessionId")`,
      `CREATE TABLE IF NOT EXISTS "licenseAuditLog" (
        "id" TEXT PRIMARY KEY NOT NULL,
        "actorType" TEXT NOT NULL CHECK ("actorType" IN ('admin', 'user', 'system')),
        "actorId" TEXT NOT NULL,
        "action" TEXT NOT NULL,
        "targetType" TEXT NOT NULL,
        "targetId" TEXT NOT NULL,
        "detail" TEXT NOT NULL DEFAULT '{}',
        "createdAt" INTEGER NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS "licenseAuditLogCreatedAt" ON "licenseAuditLog" ("createdAt")`,
    ],
  },
];

export const licenseDatabaseVersionTooNewCode = "LICENSE_DATABASE_VERSION_TOO_NEW";

export class LicenseDatabaseVersionTooNewError extends Error {
  readonly code = licenseDatabaseVersionTooNewCode;
  readonly databaseVersion: number;
  readonly supportedVersion: number;

  constructor(databaseVersion: number, supportedVersion: number) {
    super(`授权数据库版本过高（数据库 ${databaseVersion}，当前代码支持 ${supportedVersion}）；拒绝启动，不执行迁移或降级。`);
    this.name = "LicenseDatabaseVersionTooNewError";
    this.databaseVersion = databaseVersion;
    this.supportedVersion = supportedVersion;
  }
}

export function supportedLicenseMigrationVersion(): number {
  return licenseMigrations.reduce((highest, migration) => Math.max(highest, migration.version), 0);
}

/** 只读识别数据库最高 migration；高版本在任何写入、PRAGMA 或建表之前 fail-closed。 */
export function assertLicenseDatabaseVersionSupported(client: Database): number {
  const migrationTable = client.query<{ name: string }, []>(
    `SELECT "name" FROM sqlite_master WHERE "type" = 'table' AND "name" = 'licenseSchemaMigration'`,
  ).get();
  if (!migrationTable) return 0;
  const rows = client.query<{ version: number }, []>(
    `SELECT "version" FROM "licenseSchemaMigration" ORDER BY "version"`,
  ).all();
  let highest = 0;
  for (const row of rows) {
    if (!Number.isSafeInteger(row.version) || row.version < 0) {
      throw new Error("授权数据库迁移记录无效，拒绝启动");
    }
    highest = Math.max(highest, row.version);
  }
  const supported = supportedLicenseMigrationVersion();
  if (highest > supported) throw new LicenseDatabaseVersionTooNewError(highest, supported);
  return highest;
}

export function runLicenseMigrations(client: Database): number[] {
  assertLicenseDatabaseVersionSupported(client);
  client.exec(`CREATE TABLE IF NOT EXISTS "licenseSchemaMigration" (
    "version" INTEGER PRIMARY KEY NOT NULL,
    "name" TEXT NOT NULL,
    "appliedAt" INTEGER NOT NULL
  )`);
  const applied = new Set(client.query<{ version: number }, []>(`SELECT "version" FROM "licenseSchemaMigration"`).all().map(row => row.version));
  const newlyApplied: number[] = [];
  for (const migration of licenseMigrations) {
    if (applied.has(migration.version)) continue;
    client.transaction(() => {
      for (const statement of migration.statements) client.exec(statement);
      client.query(`INSERT INTO "licenseSchemaMigration" ("version", "name", "appliedAt") VALUES (?, ?, ?)`).run(migration.version, migration.name, Date.now());
    }).immediate();
    newlyApplied.push(migration.version);
  }
  return newlyApplied;
}

export function appliedLicenseMigrationVersions(client: Database): number[] {
  return client.query<{ version: number }, []>(`SELECT "version" FROM "licenseSchemaMigration" ORDER BY "version"`).all().map(row => row.version);
}
