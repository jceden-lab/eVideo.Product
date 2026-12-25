import { resolve } from "node:path";
import { assertInternalTestRuntime, resolveLicenseDataDirectory } from "@/config";
import { openLicenseDatabase } from "@/db/client";

try {
  const appDirectory = resolve(import.meta.dirname, "..");
  const dataDirectory = resolveLicenseDataDirectory(process.env, appDirectory);
  assertInternalTestRuntime(process.env, dataDirectory);
  const database = openLicenseDatabase(dataDirectory);
  console.log(`授权服务数据库已迁移：${database.file}`);
  database.client.close();
} catch (error) {
  console.error(`授权服务数据库迁移失败：${error instanceof Error ? error.message : "未知错误"}`);
  process.exit(1);
}
