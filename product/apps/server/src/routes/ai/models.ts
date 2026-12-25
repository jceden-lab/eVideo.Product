import { Router } from "express";
import { error, success } from "@/lib/responseFormat";
import u from "@/utils";
import { windowsInternalAlpha } from "../../../../../packages/assets/productBrand";

export default Router().get("/", async (_req, res) => {
  if (windowsInternalAlpha) {
    let catalog: ReturnType<typeof u.ai.getLocalChatCatalog>;
    try {
      catalog = u.ai.getLocalChatCatalog();
    } catch {
      res.set({ "Cache-Control": "no-store", "x-toonflow-chat-catalog-state": "failed" });
      return res.status(503).json(error("模型配置加载失败，请重新打开应用或模型配置中心。", null, 503));
    }
    res.set({
      "Cache-Control": "no-store",
      "x-toonflow-chat-catalog-state": catalog.state,
      "x-toonflow-chat-default-status": catalog.defaultStatus,
      "x-toonflow-chat-catalog-revision": String(catalog.revision),
    });
    return res.json(success(catalog.models));
  }
  res.json(success(await u.ai.listAiModels()));
});
