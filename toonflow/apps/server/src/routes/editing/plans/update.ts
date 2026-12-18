import { Router } from "express";
import { z } from "zod";
import u from "@/utils";
import { validateFields } from "@/lib/middleware";
import { success } from "@/lib/responseFormat";

const router = Router();
const inputSchema = z.strictObject({
  directory: z.string().min(1).max(4096),
  planId: z.uuid(),
  expectedRevision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  title: z.string().trim().min(1).max(200).optional(),
  request: z.string().max(8000).optional(),
  output: u.editing.editOutputInputSchema.optional(),
  clips: z.array(u.editing.editClipInputSchema).min(1).max(64).optional(),
});

export default router.put("/", validateFields(inputSchema.shape), async (req, res) => {
  const input = inputSchema.parse(req.body);
  const directory = await u.workspace.resolveWorkspace(req, input.directory);
  const result = await u.editing.updateEditPlan(directory, {
    planId: input.planId,
    expectedRevision: input.expectedRevision,
    ...(input.title === undefined ? {} : { title: input.title }),
    ...(input.request === undefined ? {} : { request: input.request }),
    ...(input.output === undefined ? {} : { output: input.output }),
    ...(input.clips === undefined ? {} : { clips: input.clips }),
  });
  res.json(success(result));
});
