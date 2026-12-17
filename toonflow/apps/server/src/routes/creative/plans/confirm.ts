import { Router } from "express";
import { z } from "zod";
import u from "@/utils";
import { validateFields } from "@/lib/middleware";
import { success } from "@/lib/responseFormat";

export default Router().post("/", validateFields({
  directory: z.string().min(1).max(4096),
  planId: z.uuid(),
  revision: z.number().int().positive(),
  decision: z.enum(["approve", "reject"]),
}), async (req, res) => {
  const { directory, planId, ...input } = req.body;
  const cwd = await u.workspace.resolveWorkspace(req, directory);
  const plan = await u.creative.getPlan(cwd, planId);
  if (plan.sessionFile && u.agent.isAgentSessionRunning(plan.sessionFile)) {
    throw Object.assign(new Error("当前对话仍在生成回复，请等待本次回复结束后再确认计划"), { status: 409 });
  }
  res.set("Cache-Control", "no-store").json(success(u.creative.planView(await u.creative.confirmPlan(cwd, planId, input))));
});
