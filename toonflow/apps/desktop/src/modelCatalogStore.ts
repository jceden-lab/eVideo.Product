import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { applyCatalogChange, type Catalog, type CatalogSnapshot } from "../../../packages/modelCatalog/catalog";

export type CredentialProtection = { protect(secret: string): string; canOpen(cipher: string): boolean };
export function openModelCatalog(directory: string, protection: CredentialProtection) {
  mkdirSync(directory, { recursive: true });
  const db = new Database(join(directory, "modelCatalog.sqlite"), { create: true, strict: true });
  db.exec(`PRAGMA busy_timeout = 1500;
    CREATE TABLE IF NOT EXISTS catalog (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, config TEXT NOT NULL, keys TEXT NOT NULL);
    INSERT OR IGNORE INTO catalog VALUES (1, 0, '{"providers":[],"defaults":{}}', '{}');`);
  const select = db.query<{ revision: number; config: string; keys: string }, []>("SELECT revision, config, keys FROM catalog WHERE id=1");
  const update = db.query("UPDATE catalog SET revision=?, config=?, keys=? WHERE id=1");
  function read(): CatalogSnapshot {
    const row = select.get()!;
    const catalog: Catalog = JSON.parse(row.config);
    const keys: Record<string, string> = JSON.parse(row.keys);
    return { ...catalog, revision: row.revision, providers: catalog.providers.map(provider => ({ ...provider,
      keyStatus: Object.hasOwn(keys, provider.id) ? protection.canOpen(keys[provider.id]!) ? "stored" : "unavailable" : undefined,
    })) };
  }
  const save = db.transaction((value: unknown) => {
    const row = select.get()!;
    if (!value || typeof value !== "object" || !("revision" in value) || value.revision !== row.revision) {
      throw new Error("模型配置已被修改，重新读取后再保存；本次未覆盖。");
    }
    const { catalog, credential } = applyCatalogChange(JSON.parse(row.config), value);
    const keys: Record<string, string> = JSON.parse(row.keys);
    if (credential?.action === "replace") keys[credential.id] = protection.protect(credential.secret!);
    if (credential?.action === "clear") delete keys[credential.id];
    update.run(row.revision + 1, JSON.stringify(catalog), JSON.stringify(keys));
    return read();
  });
  return { read, save: (value: unknown) => save.immediate(value), close: () => db.close() };
}
