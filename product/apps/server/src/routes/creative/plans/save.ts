import { Router } from "express";
import { z } from "zod";
import u from "@/utils";
import { validateFields } from "@/lib/middleware";
import { success } from "@/lib/responseFormat";

export default Router().put("/", validateFields({
  directory: z.string().min(1).max(4096),
  planId: z.uuid(),
  revision: z.number().int().positive(),
  title: z.string().trim().min(1).max(120),
  goal: z.string().trim().min(1).max(4000),
  steps: z.array(z.strictObject({
    id: z.uuid(),
    title: z.string().trim().min(1).max(120),
    description: z.string().trim().min(1).max(4000),
  })).min(1).max(64),
}), async (req, res) => {
  const { directory, planId, ...input } = req.body;
  const cwd = await u.workspace.resolveWorkspace(req, directory);
  res.set("Cache-Control", "no-store").json(success(u.creative.planView(await u.creative.savePlanEdits(cwd, planId, input))));
});
