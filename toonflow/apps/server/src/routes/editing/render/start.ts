import { Router } from "express";
import { z } from "zod";
import u from "@/utils";
import { validateFields } from "@/lib/middleware";
import { success } from "@/lib/responseFormat";

const router = Router();
const inputSchema = z.strictObject({
  directory: z.string().min(1).max(4096),
  planId: z.uuid(),
});

export default router.post("/", validateFields(inputSchema.shape), async (req, res) => {
  const input = inputSchema.parse(req.body);
  const directory = await u.workspace.resolveWorkspace(req, input.directory);
  const result = await u.editing.startEditRender(directory, { planId: input.planId });
  res.json(success(result));
});
