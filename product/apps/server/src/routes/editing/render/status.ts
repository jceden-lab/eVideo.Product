import { Router } from "express";
import { z } from "zod";
import u from "@/utils";
import { validateFields } from "@/lib/middleware";
import { success } from "@/lib/responseFormat";

const router = Router();
const querySchema = { directory: z.string().min(1).max(4096), jobId: z.uuid().optional() };

export default router.get("/", validateFields(querySchema, "query"), async (req, res) => {
  const directory = await u.workspace.resolveWorkspace(req, req.query.directory as string);
  const jobId = req.query.jobId as string | undefined;
  if (jobId) {
    const job = await u.editing.getRenderJobState(directory, jobId);
    res.set("Cache-Control", "no-store").json(success({ job }));
    return;
  }
  const jobs = await u.editing.reconcileRenderJobs(directory);
  res.set("Cache-Control", "no-store").json(success({ jobs }));
});
