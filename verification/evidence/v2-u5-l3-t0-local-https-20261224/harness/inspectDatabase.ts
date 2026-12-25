// EVIDEO-V2-U5-L3-T0：只读检查新建的内测授权数据库（不写入、不建账号/租户/设备）。
import { Database } from "bun:sqlite";
import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const directory = process.argv[2];
if (!directory) throw new Error("usage: bun inspectDatabase.ts <data-directory>");
const file = join(directory, "license.sqlite");
const hashOf = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");
const before = hashOf(file);
const client = new Database(file, { readonly: true, strict: true });
let userVersion: unknown;
let tables: string[] = [];
const counts: Record<string, number> = {};
try {
  userVersion = client.query("PRAGMA user_version").get();
  tables = (client.query("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all() as { name: string }[]).map(row => row.name);
  for (const table of tables) {
    if (table.startsWith("sqlite_")) continue;
    const row = client.query(`SELECT COUNT(*) AS c FROM "${table}"`).get() as { c: number };
    counts[table] = row.c;
  }
} finally {
  client.close();
}
const after = hashOf(file);
const files = ["license.sqlite", "license.sqlite-wal", "license.sqlite-shm"].map(name => {
  try { return { name, bytes: statSync(join(directory, name)).size }; } catch { return { name, bytes: null }; }
});
console.log(JSON.stringify({
  directory,
  databaseFile: file,
  pragmaUserVersion: userVersion,
  tables,
  rowCounts: counts,
  allBusinessTablesEmpty: Object.values(counts).every(count => count === 0),
  sha256BeforeRead: before,
  sha256AfterRead: after,
  readDidNotModifyDatabase: before === after,
  files,
}, null, 2));
