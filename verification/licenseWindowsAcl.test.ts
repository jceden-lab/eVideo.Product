import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";

/**
 * EVIDEO-V2-U5-2 WP4：Windows 数据目录 ACL 隔离实测。
 * 仅在系统临时目录创建 SQLite/WAL/SHM；不触碰真实部署目录或正式数据库。
 */

if (process.platform !== "win32") throw new Error("本验证仅适用于 Windows ACL");
const projectRoot = resolve(import.meta.dirname, "..");
const root = await mkdtemp(join(tmpdir(), "evideo-verify-u5-2-acl-"));
const { openLicenseDatabase } = await import("../toonflow/apps/licenseServer/src/db/client.ts");
const {
  aclProblem,
  currentUserSid,
  inspectLicenseDataAcl,
  ordinaryAccountSid,
} = await import("./licenseDataAclInspection.ts");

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

const allowedSids = [currentUserSid(), "S-1-5-18", "S-1-5-32-544"];

test("隔离数据目录：服务账号可初始化、迁移、写入和读取，DACL 仅允许服务账号、SYSTEM、管理员", async () => {
  const directory = join(root, "data");
  const database = openLicenseDatabase(directory);
  try {
    const tenantId = randomUUID();
    database.client.query(`INSERT INTO "licenseTenant" ("id", "name", "status", "createdAt", "updatedAt", "disabledAt")
      VALUES (?, '合成租户', 'active', 1, 1, 0)`).run(tenantId);
    assert.equal(database.client.query<{ name: string }, [string]>(
      `SELECT "name" FROM "licenseTenant" WHERE "id" = ?`,
    ).get(tenantId)?.name, "合成租户");

    for (const suffix of ["", "-wal", "-shm"]) {
      assert.equal(existsSync(`${database.file}${suffix}`), true, `应存在 SQLite 文件 ${database.file}${suffix}`);
    }
    const entries = inspectLicenseDataAcl(directory);
    assert.equal(aclProblem(entries, allowedSids), null);
    assert.equal(entries.length, 4, "目录与 SQLite/WAL/SHM 三个文件均需实测");
    const directoryEntry = entries.find(entry => entry.isDirectory);
    assert.equal(directoryEntry?.protected, true);
    for (const entry of entries) {
      assert.deepEqual(entry.rules.map(rule => rule.sid).sort(), [...allowedSids].sort());
      for (const rule of entry.rules) {
        assert.equal(rule.type, "Allow");
        assert.equal(rule.rights, "FullControl");
      }
    }
    const ordinarySid = ordinaryAccountSid();
    if (ordinarySid) {
      assert.equal(allowedSids.includes(ordinarySid), false);
      for (const entry of entries) {
        assert.equal(entry.rules.some(rule => rule.sid === ordinarySid), false, "普通账号不得出现在允许 ACE 中");
      }
    }
    assert.equal(entries.some(entry => entry.rules.some(rule => rule.sid === "S-1-5-32-545")), false);
  } finally {
    database.client.close();
  }

  const reopened = openLicenseDatabase(directory);
  try {
    const total = reopened.client.query<{ total: number }, []>(`SELECT COUNT(*) AS "total" FROM "licenseTenant"`).get()?.total;
    assert.equal(total, 1, "ACL 收紧后服务账号仍可正常重新打开并读取");
  } finally {
    reopened.client.close();
  }
});

test("既有数据库若带宽泛显式 ACE，重新启动时会被重置为受保护目录的继承 ACE", async () => {
  const directory = join(root, "tighten-existing");
  const first = openLicenseDatabase(directory);
  const file = first.file;
  first.client.close();
  const grant = Bun.spawnSync([
    "icacls.exe",
    file,
    "/grant",
    "*S-1-5-32-545:(R)",
    "/C",
    "/Q",
  ], { windowsHide: true });
  assert.equal(grant.exitCode, 0);
  assert.equal(inspectLicenseDataAcl(directory).some(entry => entry.rules.some(rule => rule.sid === "S-1-5-32-545")), true);

  const reopened = openLicenseDatabase(directory);
  reopened.client.close();
  const entries = inspectLicenseDataAcl(directory);
  assert.equal(aclProblem(entries, allowedSids), null);
  assert.equal(entries.some(entry => entry.rules.some(rule => rule.sid === "S-1-5-32-545")), false);
});

test("ACL 检查脚本可独立运行并返回机器可读结果", async () => {
  const directory = join(root, "inspect-cli");
  const database = openLicenseDatabase(directory);
  database.client.close();
  const child = Bun.spawn([
    process.execPath,
    "verification/checkLicenseDataAcl.ts",
    "--dir",
    directory,
  ], {
    cwd: projectRoot,
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  assert.equal(exitCode, 0, stderr);
  const result = JSON.parse(stdout) as { ok: boolean; problem: string | null };
  assert.equal(result.ok, true);
  assert.equal(result.problem, null);
});
