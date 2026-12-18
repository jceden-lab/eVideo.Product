import { Router } from "express";
import { z } from "zod";
import u from "@/utils";
import { validateFields } from "@/lib/middleware";
import { success } from "@/lib/responseFormat";

const router = Router();
const inputSchema = z.strictObject({
  directory: z.string().min(1).max(4096),
  title: z.string().trim().min(1).max(200),
  request: z.string().max(8000).optional(),
  output: u.editing.editOutputInputSchema,
  clips: z.array(u.editing.editClipInputSchema).min(1).max(64),
});

export default router.post("/", validateFields(inputSchema.shape), async (req, res) => {
  const input = inputSchema.parse(req.body);
  const directory = await u.workspace.resolveWorkspace(req, input.directory);
  const result = await u.editing.createEditPlan(directory, {
    title: input.title,
    ...(input.request === undefined ? {} : { request: input.request }),
    output: input.output,
    clips: input.clips,
  });
  res.json(success(result));
});
