import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { copyFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { Database } from "bun:sqlite";

/**
 * EVIDEO-V2-U5-2 WP5：D-16B 数据库高版本降级保护。
 * 仅使用系统临时 SQLite；不连接真实数据库、正式备份或任何用户数据。
 */

const projectRoot = resolve(import.meta.dirname, "..");
const root = await mkdtemp(join(tmpdir(), "evideo-verify-u5-2-migration-"));
const {
  openLicenseDatabase,
} = await import("../toonflow/apps/licenseServer/src/db/client.ts");
const {
  appliedLicenseMigrationVersions,
  assertLicenseDatabaseVersionSupported,
  licenseDatabaseVersionTooNewCode,
  LicenseDatabaseVersionTooNewError,
  runLicenseMigrations,
  supportedLicenseMigrationVersion,
} = await import("../toonflow/apps/licenseServer/src/db/migrate.ts");

afterAll(async () => {
  const resolvedRoot = resolve(root);
  if (!resolvedRoot.startsWith(`${resolve(tmpdir())}${sep}`) || !resolvedRoot.includes("evideo-verify-")) {
    throw new Error("测试清理路径越界");
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    Bun.gc(true);
    await Bun.sleep(50);
    try {
      await rm(resolvedRoot, { recursive: true, force: true });
      return;
    } catch (error) {
      if (attempt === 4) throw error;
    }
  }
});

let caseSequence = 0;
async function caseDirectory(label: string): Promise<string> {
  return mkdtemp(join(root, `${label}-${++caseSequence}-`));
}

function tableSnapshot(file: string): string {
  const database = new Database(file, { readonly: true });
  try {
    const tables = database.query<{ name: string }, []>(
      `SELECT "name" FROM sqlite_master WHERE "type" = 'table' ORDER BY "name"`,
    ).all();
    const snapshot: Record<string, unknown[]> = {};
    for (const table of tables) {
      snapshot[table.name] = database.query(`SELECT * FROM "${table.name}" ORDER BY 1`).all();
    }
    return JSON.stringify(snapshot);
  } finally {
    database.close();
  }
}

function expectTooNew(run: () => unknown, expectedDatabaseVersion: number) {
  assert.throws(run, (error: unknown) => {
    assert.ok(error instanceof LicenseDatabaseVersionTooNewError);
    assert.equal(error.code, licenseDatabaseVersionTooNewCode);
    assert.equal(error.databaseVersion, expectedDatabaseVersion);
    assert.equal(error.supportedVersion, supportedLicenseMigrationVersion());
    assert.match(error.message, /拒绝启动/);
    assert.match(error.message, /不执行迁移或降级/);
    return true;
  });
}

test("空数据库正常初始化到当前版本并具备全部业务表", async () => {
  const directory = await caseDirectory("empty");
  const database = openLicenseDatabase(directory);
  try {
    assert.deepEqual(appliedLicenseMigrationVersions(database.client), [supportedLicenseMigrationVersion()]);
    const tables = new Set(database.client.query<{ name: string }, []>(
      `SELECT "name" FROM sqlite_master WHERE "type" = 'table'`,
    ).all().map(row => row.name));
    for (const table of [
      "licenseSchemaMigration", "licenseTenant", "licenseUser", "licenseEntitlement",
      "licenseDevice", "licenseSession", "licenseAccessToken", "licenseAuditLog",
    ]) assert.ok(tables.has(table), `缺少表 ${table}`);
  } finally {
    database.client.close();
  }
});

test("低版本数据库按现有迁移机制升级且保持幂等", async () => {
  const directory = await caseDirectory("upgrade");
  const file = join(directory, "license.sqlite");
  const legacy = new Database(file, { create: true, strict: true });
  legacy.exec(`CREATE TABLE "licenseSchemaMigration" (
    "version" INTEGER PRIMARY KEY NOT NULL,
    "name" TEXT NOT NULL,
    "appliedAt" INTEGER NOT NULL
  )`);
  legacy.query(`INSERT INTO "licenseSchemaMigration" ("version", "name", "appliedAt") VALUES (0, 'legacyBaseline', 1)`).run();
  legacy.close();

  const upgraded = openLicenseDatabase(directory);
  try {
    assert.deepEqual(appliedLicenseMigrationVersions(upgraded.client), [0, 1]);
    assert.equal(upgraded.client.query<{ total: number }, []>(`SELECT COUNT(*) AS "total" FROM "licenseTenant"`).get()?.total, 0);
    assert.deepEqual(runLicenseMigrations(upgraded.client), []);
    assert.deepEqual(appliedLicenseMigrationVersions(upgraded.client), [0, 1]);
  } finally {
    upgraded.client.close();
  }
});

test("当前版本数据库正常启动、重复打开幂等并保留业务数据", async () => {
  const directory = await caseDirectory("current");
  const first = openLicenseDatabase(directory);
  first.client.query(`INSERT INTO "licenseTenant" ("id", "name", "status", "createdAt", "updatedAt", "disabledAt")
    VALUES ('synthetic-tenant', '合成租户', 'active', 1, 1, 0)`).run();
  first.client.close();

  const second = openLicenseDatabase(directory);
  try {
    assert.deepEqual(appliedLicenseMigrationVersions(second.client), [1]);
    assert.equal(second.client.query<{ name: string }, []>(`SELECT "name" FROM "licenseTenant" WHERE "id" = 'synthetic-tenant'`).get()?.name, "合成租户");
    assert.deepEqual(runLicenseMigrations(second.client), []);
  } finally {
    second.client.close();
  }
});

test("高版本数据库拒绝启动：迁移前失败、不降级、不改字节也不改关键表", async () => {
  const directory = await caseDirectory("too-new");
  const file = join(directory, "license.sqlite");
  const initial = openLicenseDatabase(directory);
  initial.client.query(`INSERT INTO "licenseTenant" ("id", "name", "status", "createdAt", "updatedAt", "disabledAt")
    VALUES ('synthetic-tenant', '合成租户', 'active', 1, 1, 0)`).run();
  initial.client.query(`INSERT INTO "licenseAuditLog" ("id", "actorType", "actorId", "action", "targetType", "targetId", "detail", "createdAt")
    VALUES ('synthetic-audit', 'system', 'synthetic', 'synthetic.check', 'tenant', 'synthetic-tenant', '{}', 1)`).run();
  initial.client.exec("PRAGMA wal_checkpoint(TRUNCATE)");
  initial.client.exec("PRAGMA journal_mode = DELETE");
  initial.client.close();

  const future = new Database(file, { strict: true });
  future.query(`INSERT INTO "licenseSchemaMigration" ("version", "name", "appliedAt") VALUES (999, 'syntheticFutureVersion', 2)`).run();
  future.close();

  const bytesBefore = await readFile(file);
  const tablesBefore = tableSnapshot(file);
  expectTooNew(() => openLicenseDatabase(directory), 999);
  assert.deepEqual(await readFile(file), bytesBefore, "拒绝启动前后数据库主文件字节必须完全一致");
  assert.equal(tableSnapshot(file), tablesBefore, "拒绝启动前后关键表数据必须一致");
  assert.equal(existsSync(`${file}-wal`), false);
  assert.equal(existsSync(`${file}-shm`), false);

  const direct = new Database(file, { strict: true });
  try {
    expectTooNew(() => assertLicenseDatabaseVersionSupported(direct), 999);
    expectTooNew(() => runLicenseMigrations(direct), 999);
  } finally {
    direct.close();
  }
  assert.deepEqual(await readFile(file), bytesBefore, "runLicenseMigrations 拒绝前后数据库主文件字节必须完全一致");
  assert.equal(tableSnapshot(file), tablesBefore, "runLicenseMigrations 拒绝前后关键表数据必须一致");
});

test("高版本数据库带未 checkpoint WAL 时也只读预检，主库与 WAL 字节保持不变", async () => {
  const sourceDirectory = await caseDirectory("too-new-wal-source");
  const targetDirectory = join(await caseDirectory("too-new-wal-target"), "data");
  mkdirSync(targetDirectory, { recursive: true });
  const writer = openLicenseDatabase(sourceDirectory);
  try {
    writer.client.exec("PRAGMA wal_autocheckpoint = 0");
    writer.client.query(`INSERT INTO "licenseTenant" ("id", "name", "status", "createdAt", "updatedAt", "disabledAt")
      VALUES ('synthetic-wal-tenant', '合成 WAL 租户', 'active', 1, 1, 0)`).run();
    writer.client.query(`INSERT INTO "licenseSchemaMigration" ("version", "name", "appliedAt") VALUES (999, 'syntheticFutureVersion', 2)`).run();
    assert.equal(existsSync(`${writer.file}-wal`), true, "测试必须保留未 checkpoint 的 WAL");
    for (const name of readdirSync(sourceDirectory)) {
      if (name.startsWith("license.sqlite")) copyFileSync(join(sourceDirectory, name), join(targetDirectory, name));
    }
  } finally {
    writer.client.close();
  }

  const targetFile = join(targetDirectory, "license.sqlite");
  const mainBefore = await readFile(targetFile);
  const walBefore = await readFile(`${targetFile}-wal`);
  const tablesBefore = tableSnapshot(targetFile);
  expectTooNew(() => openLicenseDatabase(targetDirectory), 999);
  assert.deepEqual(await readFile(targetFile), mainBefore, "WAL 场景拒绝前后主库字节必须完全一致");
  assert.deepEqual(await readFile(`${targetFile}-wal`), walBefore, "WAL 场景拒绝前后 WAL 字节必须完全一致");
  assert.equal(tableSnapshot(targetFile), tablesBefore, "WAL 场景拒绝前后关键表数据必须一致");
});

test("高版本数据库通过真实迁移子进程退出 1，输出可诊断且不含敏感信息", async () => {
  const directory = await caseDirectory("cli-too-new");
  const database = openLicenseDatabase(directory);
  database.client.close();
  const raw = new Database(join(directory, "license.sqlite"), { strict: true });
  raw.query(`INSERT INTO "licenseSchemaMigration" ("version", "name", "appliedAt") VALUES (999, 'syntheticFutureVersion', 2)`).run();
  raw.close();

  const child = Bun.spawn([
    process.execPath,
    "apps/licenseServer/src/migrate.ts",
  ], {
    cwd: join(projectRoot, "toonflow"),
    env: { ...process.env, EV_LICENSE_DATA_DIR: directory },
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  assert.equal(exitCode, 1);
  assert.equal(stdout, "");
  assert.match(stderr, /授权数据库版本过高/);
  assert.match(stderr, /数据库 999/);
  assert.equal(stderr.includes("EV_LICENSE_ADMIN_TOKEN"), false);
  assert.equal(stderr.includes("evat_"), false);
  assert.equal(stderr.includes("evrt_"), false);
});
