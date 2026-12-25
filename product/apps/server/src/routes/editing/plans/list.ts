import { Router } from "express";
import { z } from "zod";
import u from "@/utils";
import { validateFields } from "@/lib/middleware";
import { success } from "@/lib/responseFormat";

const router = Router();

export default router.get("/", validateFields({ directory: z.string().min(1).max(4096) }, "query"), async (req, res) => {
  const directory = await u.workspace.resolveWorkspace(req, req.query.directory as string);
  await u.editing.reconcileRenderJobs(directory);
  const project = await u.editing.loadProject(directory);
  res.set("Cache-Control", "no-store").json(success({
    projectRevision: project.revision,
    plans: project.editPlans?.map(u.editing.describeEditPlan) ?? [],
  }));
});
