// EVIDEO-V2-U5-L3-T2: read-only inspection of a COPY of the licence sqlite database.
// The live database is never opened by this script; the host copies license.sqlite (+ -wal/-shm)
// to a temporary directory first and only reads the copy.
// Usage: bun inspectLicenseDbCopy.ts <copyDir>
import { Database } from "bun:sqlite";
import { existsSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2];
const dbPath = join(dir, "license.sqlite");
if (!existsSync(dbPath)) {
  console.log(JSON.stringify({ error: "copy-missing", dir }));
  process.exit(1);
}
const db = new Database(dbPath, { readonly: true });
const tables = db.query("select name from sqlite_master where type='table' order by name").all() as Array<{ name: string }>;
const rowCounts: Record<string, number> = {};
for (const table of tables) {
  const row = db.query(`select count(*) as n from "${table.name.replace(/"/g, '""')}"`).get() as { n: number };
  rowCounts[table.name] = Number(row.n);
}
const userVersion = db.query("pragma user_version").get() as Record<string, unknown>;
db.close();
console.log(JSON.stringify({ copyDir: dir, tables: tables.map(t => t.name), rowCounts, pragmaUserVersion: userVersion }, null, 2));
