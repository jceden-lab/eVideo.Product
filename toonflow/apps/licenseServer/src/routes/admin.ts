import { Router } from "express";
import { z } from "zod";
import { accountNameSchema, maxDevicesPerAccount, passwordSchema } from "@/config";
import { createLocalAdminGuard } from "@/lib/localClient";
import { requireAdminToken } from "@/lib/requestAuth";
import { success } from "@/lib/response";
import { parseInput } from "@/lib/validation";
import { createTenant, createUser, extendEntitlement, listDevicesForAdmin, revokeDeviceByAdmin, setTenantStatus, setUserStatus } from "@/services/admin";
import type { LicenseServiceContext } from "@/services/context";

const idSchema = z.string().min(1).max(64);
const createTenantBodySchema = z.object({ name: z.string().trim().min(1).max(128) });
const tenantBodySchema = z.object({ tenantId: idSchema });
const createUserBodySchema = z.object({
  tenantId: idSchema,
  userName: accountNameSchema,
  password: passwordSchema,
  entitlementExpiresAt: z.number().int().positive(),
});
const userBodySchema = z.object({ userId: idSchema });
const extendBodySchema = z.object({ userId: idSchema, expiresAt: z.number().int().positive() });
const adminRevokeBodySchema = z.object({ deviceId: idSchema });
const listDevicesQuerySchema = z.object({ userId: idSchema });

export function createAdminRoutes(context: LicenseServiceContext): Router {
  const router = Router();
  // 先限制来源（仅负责人本机），再校验管理员 Bearer 令牌；两者都保留。
  router.use(createLocalAdminGuard(context.config.host));
  router.use((request, _response, next) => {
    requireAdminToken(request, context.config.adminToken);
    next();
  });

  router.post("/tenants", (request, response) => {
    const body = parseInput(createTenantBodySchema, request.body);
    response.json(success({ tenant: createTenant(context, body) }));
  });

  router.post("/tenants/disable", (request, response) => {
    const body = parseInput(tenantBodySchema, request.body);
    response.json(success({ tenant: setTenantStatus(context, { tenantId: body.tenantId, status: "disabled" }) }));
  });

  router.post("/tenants/enable", (request, response) => {
    const body = parseInput(tenantBodySchema, request.body);
    response.json(success({ tenant: setTenantStatus(context, { tenantId: body.tenantId, status: "active" }) }));
  });

  router.post("/users", async (request, response) => {
    const body = parseInput(createUserBodySchema, request.body);
    const created = await createUser(context, body);
    response.json(success({ user: { id: created.user.id, tenantId: created.user.tenantId, userName: created.user.userName, status: created.user.status, createdAt: created.user.createdAt }, entitlement: { expiresAt: created.entitlement.expiresAt } }));
  });

  router.post("/users/disable", (request, response) => {
    const body = parseInput(userBodySchema, request.body);
    const user = setUserStatus(context, { userId: body.userId, status: "disabled" });
    response.json(success({ user: { id: user.id, tenantId: user.tenantId, userName: user.userName, status: user.status } }));
  });

  router.post("/users/enable", (request, response) => {
    const body = parseInput(userBodySchema, request.body);
    const user = setUserStatus(context, { userId: body.userId, status: "active" });
    response.json(success({ user: { id: user.id, tenantId: user.tenantId, userName: user.userName, status: user.status } }));
  });

  router.post("/users/extend", (request, response) => {
    const body = parseInput(extendBodySchema, request.body);
    const entitlement = extendEntitlement(context, body);
    response.json(success({ entitlement: { userId: entitlement.userId, expiresAt: entitlement.expiresAt, updatedAt: entitlement.updatedAt } }));
  });

  router.get("/users/devices", (request, response) => {
    const query = parseInput(listDevicesQuerySchema, request.query);
    const devices = listDevicesForAdmin(context, query.userId);
    response.json(success({ devices, activeCount: devices.filter(device => device.status === "active").length, maxDevices: maxDevicesPerAccount }));
  });

  router.post("/devices/revoke", (request, response) => {
    const body = parseInput(adminRevokeBodySchema, request.body);
    response.json(success({ device: revokeDeviceByAdmin(context, body.deviceId) }));
  });

  return router;
}
