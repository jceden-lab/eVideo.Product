import { Database } from "bun:sqlite";
import { drizzle, type BunSQLiteDatabase } from "drizzle-orm/bun-sqlite";
import { chmodSync, lstatSync, mkdirSync } from "@toonflow/file";
import { resolve } from "node:path";
import * as schema from "@/db/schema";
import { assertLicenseDatabaseVersionSupported, runLicenseMigrations } from "@/db/migrate";
import { enforceWindowsLicenseDataAcl } from "@/lib/windowsAcl";

export interface LicenseDatabase {
  client: Database;
  db: BunSQLiteDatabase<typeof schema>;
  file: string;
}

export function openLicenseDatabase(dataDirectory: string): LicenseDatabase {
  const directory = resolve(dataDirectory);
  const info = lstatSync(directory, { throwIfNoEntry: false });
  if (!info) mkdirSync(directory, { recursive: true, mode: 0o700 });
  else if (!info.isDirectory() || info.isSymbolicLink()) throw new Error("授权服务数据目录必须是普通目录");
  enforceWindowsLicenseDataAcl(directory);
  const file = resolve(directory, "license.sqlite");
  const existing = lstatSync(file, { throwIfNoEntry: false });
  if (existing) {
    if (!existing.isFile() || existing.isSymbolicLink()) throw new Error("授权数据库必须是普通文件");
    // 高版本数据库先用只读连接预检，避免 SQLite 关闭时自动 checkpoint WAL 而改变字节。
    const probe = new Database(file, { readonly: true, strict: true });
    try {
      assertLicenseDatabaseVersionSupported(probe);
    } finally {
      probe.close();
    }
  }
  const client = new Database(file, { create: true, strict: true });
  try {
    // 新建库或已通过只读预检的库，在任何 journal_mode / 建表 / 迁移写入前再确认一次。
    assertLicenseDatabaseVersionSupported(client);
    try { chmodSync(file, 0o600); } catch { /* Windows 上权限位由 ACL 决定，这里只尽力收紧 */ }
    client.exec("PRAGMA journal_mode = WAL");
    client.exec("PRAGMA foreign_keys = ON");
    client.exec("PRAGMA busy_timeout = 5000");
    const db = drizzle(client, { schema });
    runLicenseMigrations(client);
    return { client, db, file };
  } catch (error) {
    client.close();
    throw error;
  }
}
