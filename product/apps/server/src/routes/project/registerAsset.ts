import { Router } from "express";
import { z } from "zod";
import u from "@/utils";
import { validateFields } from "@/lib/middleware";
import { success } from "@/lib/responseFormat";
import { projectRelativePath } from "@/utils/project/schema";

const router = Router();
const inputSchema = z.strictObject({
  directory: z.string().min(1).max(4096),
  baseRevision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  path: projectRelativePath,
  origin: z.enum(["original", "derived"]).optional(),
  derivedFrom: z.array(z.uuid()).min(1).max(128).optional(),
});

export default router.post("/", validateFields(inputSchema.shape), async (req, res) => {
  const input = inputSchema.parse(req.body);
  const directory = await u.workspace.resolveWorkspace(req, input.directory);
  const project = await u.project.registerAsset(directory, {
    baseRevision: input.baseRevision,
    path: input.path,
    ...(input.origin ? { origin: input.origin } : {}),
    ...(input.derivedFrom ? { derivedFrom: input.derivedFrom } : {}),
  });
  res.json(success({ initialized: true, project }));
});
