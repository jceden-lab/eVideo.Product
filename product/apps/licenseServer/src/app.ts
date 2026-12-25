import express from "express";
import type { NextFunction, Request, Response } from "express";
import { LicenseError } from "@/lib/licenseError";
import { createLoginRateLimiter } from "@/lib/rateLimit";
import { failure, success } from "@/lib/response";
import { createAdminRoutes } from "@/routes/admin";
import { createAuthRoutes } from "@/routes/auth";
import { createDeviceRoutes } from "@/routes/devices";
import type { LicenseServiceContext } from "@/services/context";

export type LicenseAppOptions = LicenseServiceContext;

export function createLicenseApp(context: LicenseAppOptions) {
  const app = express();
  app.disable("x-powered-by");
  app.disable("etag");
  app.set("case sensitive routing", true);

  app.use((_request, response, next) => {
    response.set("Cache-Control", "no-store");
    response.set("X-Content-Type-Options", "nosniff");
    next();
  });
  app.use(express.json({ limit: "16kb" }));

  app.get("/api/license/health", (_request, response) => {
    response.json(success({ status: "ok" }));
  });
  app.use("/api/license/auth", createAuthRoutes(context, createLoginRateLimiter(context.config.loginRateLimit, context.config.loginRateWindowMs)));
  app.use("/api/license/devices", createDeviceRoutes(context));
  app.use("/api/license/admin", createAdminRoutes(context));

  app.use((_request, response) => {
    response.status(404).json(failure("NOT_FOUND", "接口不存在", 404));
  });

  app.use((error: unknown, _request: Request, response: Response, next: NextFunction) => {
    if (response.headersSent) return next(error);
    if (error instanceof LicenseError) {
      response.status(error.status).json(failure(error.errorCode, error.message, error.status, error.data));
      return;
    }
    const status = (error as { status?: number } | null)?.status;
    if (status === 400 || status === 413) {
      response.status(status).json(failure("INVALID_REQUEST", status === 413 ? "请求体过大" : "请求体不是有效的 JSON", status));
      return;
    }
    // 只记录消息摘要，避免把请求体、令牌或数据库参数写进日志。
    const message = error instanceof Error ? error.message.slice(0, 200) : "unknown";
    console.error("授权服务内部错误：", message);
    response.status(500).json(failure("INTERNAL_ERROR", "服务器内部错误", 500));
  });

  return app;
}
