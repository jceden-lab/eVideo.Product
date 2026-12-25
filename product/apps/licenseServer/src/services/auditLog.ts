import { randomUUID } from "node:crypto";
import type { LicenseDatabase } from "@/db/client";
import { licenseAuditLog } from "@/db/schema";

export interface AuditEntry {
  actorType: "admin" | "user" | "system";
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  detail?: Record<string, unknown>;
}

// 审计只记录标识与状态，调用方不得传入密码、令牌或哈希。
export function recordAudit(database: LicenseDatabase, entry: AuditEntry): void {
  database.db.insert(licenseAuditLog).values({
    id: randomUUID(),
    actorType: entry.actorType,
    actorId: entry.actorId,
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId,
    detail: JSON.stringify(entry.detail ?? {}),
    createdAt: Date.now(),
  }).run();
}
