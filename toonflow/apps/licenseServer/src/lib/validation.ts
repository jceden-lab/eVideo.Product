import type { z } from "zod";
import { LicenseError } from "@/lib/licenseError";

export function parseInput<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const issues = result.error.issues.map(issue => ({ path: issue.path.join(".") || "body", message: issue.message }));
  throw new LicenseError("INVALID_REQUEST", `参数错误：${issues.map(issue => `${issue.path} ${issue.message}`).join("；")}`, 400, issues);
}
