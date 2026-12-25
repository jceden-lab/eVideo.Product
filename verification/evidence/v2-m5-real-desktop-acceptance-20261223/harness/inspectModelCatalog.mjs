// Read-only: copies the isolated model catalog (sqlite + wal/shm) to a temp folder
// and prints a sanitized summary (no secrets are stored in the snapshot).
import { Database } from "bun:sqlite";
import { copyFileSync, mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = process.argv[2];
const copy = mkdtempSync(join(tmpdir(), "evideo-verify-m5catalog-"));
for (const name of readdirSync(dir)) {
  if (/^modelCatalog\.sqlite(-wal|-shm)?$/.test(name)) copyFileSync(join(dir, name), join(copy, name));
}
const db = new Database(join(copy, "modelCatalog.sqlite"), { readonly: true });
const tables = db.query("select name from sqlite_master where type='table'").all().map(row => row.name);
console.log("tables:", tables.join(", "));
for (const name of tables) {
  const rows = db.query(`select * from "${name}"`).all();
  console.log(`\n== ${name} (${rows.length} rows)`);
  for (const row of rows) {
    const text = JSON.stringify(row);
    console.log(text.length > 1500 ? `${text.slice(0, 1500)}…` : text);
  }
}
