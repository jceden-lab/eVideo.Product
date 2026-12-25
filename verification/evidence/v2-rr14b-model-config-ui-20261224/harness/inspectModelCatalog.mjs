// Read-only: copies the isolated model catalog (sqlite + wal/shm) to a temp folder and
// prints a sanitized summary. Checks that no plaintext API key is stored in the catalog.
import { Database } from "bun:sqlite";
import { copyFileSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = process.argv[2];
const secret = process.argv[3] ?? "";
const copy = mkdtempSync(join(tmpdir(), "evideo-verify-rr14b-catalog-"));
for (const name of readdirSync(dir)) {
  if (/^modelCatalog\.sqlite(-wal|-shm)?$/.test(name)) copyFileSync(join(dir, name), join(copy, name));
}
const raw = readFileSync(join(copy, "modelCatalog.sqlite"));
console.log("plaintextSecretPresentInDb:", secret ? raw.includes(Buffer.from(secret)) : "n/a");
const db = new Database(join(copy, "modelCatalog.sqlite"), { readonly: true });
const tables = db.query("select name from sqlite_master where type='table'").all().map(row => row.name);
console.log("tables:", tables.join(", "));
for (const name of tables) {
  const rows = db.query(`select * from "${name}"`).all();
  console.log(`\n== ${name} (${rows.length} rows)`);
  for (const row of rows) {
    const clone = { ...row };
    for (const key of Object.keys(clone)) {
      if (/secret|key|credential|value/i.test(key) && typeof clone[key] === "string") {
        clone[key] = clone[key].length > 0 ? `<redacted:${clone[key].length}chars>` : "";
      }
    }
    const text = JSON.stringify(clone);
    console.log(text.length > 900 ? `${text.slice(0, 900)}…` : text);
  }
}
