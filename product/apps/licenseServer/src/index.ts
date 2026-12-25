import { resolve } from "node:path";
import { createLicenseApp } from "@/app";
import { loadConfig, resolveLicenseDataDirectory } from "@/config";
import { openLicenseDatabase } from "@/db/client";
import { createLicenseServer } from "@/server";

try {
  const appDirectory = resolve(import.meta.dirname, "..");
  const dataDirectory = resolveLicenseDataDirectory(process.env, appDirectory);
  const config = loadConfig(process.env, dataDirectory);
  const database = openLicenseDatabase(config.dataDirectory);
  const app = createLicenseApp({ config, database });
  const server = createLicenseServer(app, config);
  const scheme = config.tls ? "https" : "http";

  server.listen(config.port, config.host, () => {
    console.log(`eVideo 中央授权服务已启动：${scheme}://${config.host}:${config.port}`);
    console.log(`运行环境：${config.environment}`);
    // 只报告传输层模式，不输出证书/私钥路径或内容。
    if (config.tls) console.log("传输层：内置 HTTPS 已启用（最低 TLS 1.2）");
    console.log(`数据目录：${config.dataDirectory}`);
  });
  server.on("error", error => {
    console.error(`授权服务监听失败：${error instanceof Error ? error.message : "未知错误"}`);
    process.exit(1);
  });

  function shutdown(signal: string) {
    console.log(`收到 ${signal}，正在关闭中央授权服务`);
    server.close(() => {
      database.client.close();
      process.exit(0);
    });
  }
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
} catch (error) {
  console.error(`授权服务启动失败：${error instanceof Error ? error.message : "未知错误"}`);
  process.exit(1);
}
