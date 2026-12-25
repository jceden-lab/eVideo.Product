import { Router } from "express";
import { z } from "zod";
import u from "@/utils";
import { validateFields } from "@/lib/middleware";
import { success } from "@/lib/responseFormat";

export default Router().post("/", validateFields({
  directory: z.string().min(1).max(4096),
  planId: z.uuid(),
  revision: z.number().int().positive(),
  path: z.string().min(1).max(2048),
}), async (req, res) => {
  const { directory, planId, ...input } = req.body;
  const cwd = await u.workspace.resolveWorkspace(req, directory);
  res.set("Cache-Control", "no-store").json(success(u.creative.planView(await u.creative.adoptArtifact(cwd, planId, input))));
});
