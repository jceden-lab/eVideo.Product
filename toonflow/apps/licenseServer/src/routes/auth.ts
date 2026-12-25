import { Router } from "express";
import { z } from "zod";
import { accountNameSchema, deviceKeySchema, deviceNameSchema, passwordSchema, platformSchema } from "@/config";
import type { LoginRateLimiter } from "@/lib/rateLimit";
import { requireUserToken } from "@/lib/requestAuth";
import { success } from "@/lib/response";
import { parseInput } from "@/lib/validation";
import { login, logout, refresh, verifyAccess } from "@/services/authorization";
import type { LicenseServiceContext } from "@/services/context";

const loginBodySchema = z.object({
  userName: accountNameSchema,
  password: passwordSchema,
  deviceKey: deviceKeySchema,
  deviceName: deviceNameSchema.optional(),
  platform: platformSchema.optional(),
});

const refreshBodySchema = z.object({ refreshToken: z.string().min(1).max(256) });

export function createAuthRoutes(context: LicenseServiceContext, limiter: LoginRateLimiter): Router {
  const router = Router();

  router.post("/login", async (request, response) => {
    limiter.consume(request.ip ?? request.socket.remoteAddress ?? "unknown", Date.now());
    const body = parseInput(loginBodySchema, request.body);
    response.json(success(await login(context, body)));
  });

  router.post("/refresh", (request, response) => {
    const body = parseInput(refreshBodySchema, request.body);
    response.json(success(refresh(context, body.refreshToken)));
  });

  router.post("/logout", (request, response) => {
    const body = parseInput(refreshBodySchema, request.body);
    response.json(success(logout(context, body.refreshToken)));
  });

  router.get("/verify", (request, response) => {
    response.json(success(verifyAccess(context, requireUserToken(request))));
  });

  return router;
}
