import { Router } from "express";
import { basename, relative } from "node:path";
import { windowsInternalAlpha } from "../../../../../packages/assets/productBrand";
import { z } from "zod";
import u from "@/utils";
import { validateFields } from "@/lib/middleware";
import { error, success } from "@/lib/responseFormat";

const router = Router();

export default router.get("/", validateFields({ directory: z.string().min(1).max(4096) }, "query"), async (req, res) => {
  const directory = await u.workspace.resolveWorkspace(req, req.query.directory as string);
  if (windowsInternalAlpha && process.platform === 'win32' && basename(directory).toLowerCase() === 'workspaces'
    && relative(await u.workspace.getWorkspaceRoot(req), directory) === '') {
    return res.status(409).json(error('这里是项目总目录，请进入具体项目文件夹后再选择。', { code: 'PROJECT_COLLECTION' }, 409));
  }
  res.set("Cache-Control", "no-store").json(success({ directory }));
});
