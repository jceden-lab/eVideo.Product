// Read-only inspection of a COPY of the licence database. Never opens the live file,
// never writes, and never prints token hashes, password hashes or admin material.
// Usage: bun inspectLicenseDbCopy.ts <copyDir> <outJson>
import { Database } from "bun:sqlite";
import { readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [dir, outJson] = process.argv.slice(2);
if (!dir || !outJson) {
  console.error("usage: bun inspectLicenseDbCopy.ts <copyDir> <outJson>");
  process.exit(2);
}

const files = readdirSync(dir).map(name => ({ name, bytes: statSync(join(dir, name)).size }));
const db = new Database(join(dir, "license.sqlite"), { readonly: true });

const tables = db.query("select name from sqlite_master where type='table' order by name").all() as { name: string }[];
const counts: Record<string, number> = {};
for (const t of tables) {
  const row = db.query(`select count(*) as c from "${t.name}"`).get() as { c: number };
  counts[t.name] = row.c;
}

const users = db
  .query(
    `select u.id as userId, u.userName, u.status, u.failedAttempts, u.lastLoginAt,
            e.expiresAt, t.name as tenantName, t.status as tenantStatus
     from licenseUser u
     left join licenseEntitlement e on e.userId = u.id
     left join licenseTenant t on t.id = u.tenantId
     order by u.userName`
  )
  .all() as any[];

const devices = db
  .query(
    `select d.id as deviceId, u.userName, d.name, d.platform, d.slot, d.status,
            d.activatedAt, d.lastSeenAt, d.revokedAt
     from licenseDevice d join licenseUser u on u.id = d.userId
     order by d.activatedAt`
  )
  .all() as any[];

const sessions = db
  .query(
    `select u.userName, count(*) as total,
            sum(case when s.revokedAt = 0 then 1 else 0 end) as active,
            max(s.createdAt) as latestCreatedAt, max(s.lastRefreshedAt) as latestRefreshedAt
     from licenseSession s join licenseUser u on u.id = s.userId
     group by u.userName order by u.userName`
  )
  .all() as any[];

const audit = db
  .query(
    `select actorType, action, targetType, createdAt from licenseAuditLog
     order by createdAt desc limit 40`
  )
  .all() as any[];

const accessTokenCount = db.query("select count(*) as c from licenseAccessToken").get() as { c: number };
const auditActionCounts = db
  .query("select action, count(*) as c from licenseAuditLog group by action order by action")
  .all() as any[];

db.close();

const result = {
  schemaVersion: 1,
  inspectedAt: new Date().toISOString(),
  note: "Read-only copy. No token hashes, password hashes or secrets are selected or written.",
  copyFiles: files,
  tableCounts: counts,
  accessTokenRows: accessTokenCount.c,
  users,
  devices,
  sessionsByUser: sessions,
  auditActionCounts,
  recentAudit: audit
};
writeFileSync(outJson, JSON.stringify(result, null, 2) + "\n", "utf8");
console.log(JSON.stringify({ ok: true, tableCounts: counts, devices: devices.length }));
