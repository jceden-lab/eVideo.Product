import { readFileSync } from "node:fs";
import { createServer as createHttpServer } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import type { Server } from "node:http";
import type { Express } from "express";
import type { LicenseServiceConfig } from "@/config";

// D-RR-23 / U5-L3A：内置 HTTPS 最低 TLS 1.2，复用同一个 Express 应用（认证、限流、设备激活与错误处理不变）。
export const licenseTlsMinimumVersion = "TLSv1.2";

export function createLicenseServer(app: Express, config: LicenseServiceConfig): Server {
  if (!config.tls) return createHttpServer(app);
  let cert: Buffer;
  let key: Buffer;
  try {
    cert = readFileSync(config.tls.certFile);
    key = readFileSync(config.tls.keyFile);
  } catch {
    // 只报告“无法读取”，不回显路径或文件内容。
    throw new Error("授权服务 TLS 证书或私钥文件无法读取");
  }
  return createHttpsServer({ cert, key, minVersion: licenseTlsMinimumVersion }, app);
}
