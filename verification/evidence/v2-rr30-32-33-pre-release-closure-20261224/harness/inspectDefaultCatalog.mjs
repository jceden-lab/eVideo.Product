// Read-only: copies the isolated catalog SQLite files and prints a sanitized summary.
// It never prints credential blobs, secret values, or raw keys.
import { Database } from "bun:sqlite";
import { copyFileSync, mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = process.argv[2];
if (!dir) throw new Error("catalog directory is required");
const copy = mkdtempSync(join(tmpdir(), "evideo-verify-rr30-catalog-"));
for (const name of readdirSync(dir)) {
  if (/^modelCatalog\.sqlite(-wal|-shm)?$/.test(name)) copyFileSync(join(dir, name), join(copy, name));
}
const db = new Database(join(copy, "modelCatalog.sqlite"), { readonly: true });
try {
  const row = db.query("SELECT config, keys FROM catalog WHERE id = 1").get();
  const config = row ? JSON.parse(row.config) : { connections: [], models: [], defaults: {} };
  const keys = row ? JSON.parse(row.keys) : {};
  const connections = Array.isArray(config.connections) ? config.connections : [];
  const models = Array.isArray(config.models) ? config.models : [];
  const syntheticIds = ["eVideoSyntheticLoopback", "eVideoSyntheticChat", "eVideoSyntheticImage", "eVideoSyntheticVideo"];
  const summary = {
    connections: connections.length,
    models: models.length,
    defaults: Object.keys(config.defaults ?? {}),
    credentialStatusEntries: Object.keys(keys).length,
    connectionIds: connections.map(item => item.id),
    modelIds: models.map(item => item.id),
    syntheticConnectionPresent: connections.some(item => syntheticIds.includes(item.id)),
    syntheticModelPresent: models.some(item => syntheticIds.includes(item.id)),
    keysAreNonEmptyStrings: Object.values(keys).every(value => typeof value === "string" && value.length > 0),
  };
  console.log(JSON.stringify(summary, null, 2));
  if (summary.connections !== 0 || summary.models !== 0 || summary.defaults.length !== 0
    || summary.credentialStatusEntries !== 0 || summary.syntheticConnectionPresent || summary.syntheticModelPresent) {
    process.exitCode = 1;
  }
} finally {
  db.close();
}
