import { Router } from "express";
import { success } from "@/lib/responseFormat";
import { freezeProductIdentity } from "../../../../../packages/assets/productProfile";

const router = Router();

// 只读、脱敏的产品身份；不含本机路径或凭据。
export default router.get("/", (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json(success(freezeProductIdentity(req.app.locals.productIdentity)));
});
