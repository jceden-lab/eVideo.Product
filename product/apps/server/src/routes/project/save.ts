import { Router } from "express";
import { z } from "zod";
import u from "@/utils";
import { validateFields } from "@/lib/middleware";
import { success } from "@/lib/responseFormat";
import { projectContentSchema } from "@/utils/project/schema";

const router = Router();
const inputSchema = z.strictObject({
  directory: z.string().min(1).max(4096),
  baseRevision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  project: projectContentSchema,
});

export default router.put("/", validateFields(inputSchema.shape), async (req, res) => {
  const input = inputSchema.parse(req.body);
  const directory = await u.workspace.resolveWorkspace(req, input.directory);
  const project = await u.project.saveProject(directory, input.baseRevision, input.project);
  res.json(success({ initialized: true, project }));
});
