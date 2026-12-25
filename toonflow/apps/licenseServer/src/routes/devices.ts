import { Router } from "express";
import { z } from "zod";
import { maxDevicesPerAccount } from "@/config";
import { requireUserToken } from "@/lib/requestAuth";
import { success } from "@/lib/response";
import { parseInput } from "@/lib/validation";
import { revokeDeviceByUser } from "@/services/admin";
import { authenticateAccessToken } from "@/services/authorization";
import type { LicenseServiceContext } from "@/services/context";
import { listUserDevices, toDeviceView } from "@/services/deviceSlots";

const revokeBodySchema = z.object({ deviceId: z.string().min(1).max(64) });

export function createDeviceRoutes(context: LicenseServiceContext): Router {
  const router = Router();

  router.get("/", (request, response) => {
    const access = authenticateAccessToken(context, requireUserToken(request));
    const devices = listUserDevices(context.database, access.user.id).map(device => toDeviceView(device, access.device.id));
    const activeCount = devices.filter(device => device.status === "active").length;
    response.json(success({ devices, activeCount, maxDevices: maxDevicesPerAccount }));
  });

  router.post("/revoke", (request, response) => {
    const access = authenticateAccessToken(context, requireUserToken(request));
    const body = parseInput(revokeBodySchema, request.body);
    const device = revokeDeviceByUser(context, { userId: access.user.id, deviceId: body.deviceId });
    response.json(success({ device }));
  });

  return router;
}
