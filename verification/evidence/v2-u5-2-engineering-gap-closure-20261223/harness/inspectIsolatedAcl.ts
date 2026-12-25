import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { openLicenseDatabase } from "../../../../toonflow/apps/licenseServer/src/db/client.ts";
import { currentUserSid, ordinaryAccountSid } from "../../../licenseDataAclInspection.ts";

const projectRoot = resolve(import.meta.dirname, "../../../..");
const evidenceRoot = resolve(import.meta.dirname, "..");
const root = mkdtempSync(join(tmpdir(), "evideo-u5-2-acl-evidence-"));
const dataDirectory = join(root, "data");
const database = openLicenseDatabase(dataDirectory);
try {
  database.client.query(`INSERT INTO "licenseTenant" ("id", "name", "status", "createdAt", "updatedAt", "disabledAt")
    VALUES (?, '合成租户', 'active', 1, 1, 0)`).run(randomUUID());
  const child = Bun.spawnSync([
    process.execPath,
    "verification/checkLicenseDataAcl.ts",
    "--dir",
    dataDirectory,
  ], { cwd: projectRoot, stdout: "pipe", stderr: "pipe", windowsHide: true });
  if (child.exitCode !== 0) throw new Error(new TextDecoder().decode(child.stderr));
  const inspection = JSON.parse(new TextDecoder().decode(child.stdout));
  const ordinarySid = ordinaryAccountSid();
  const sanitizedEntries = inspection.entries.map((entry: any) => ({
    path: entry.path.replace(root, "<isolated-temp>").replaceAll("\\", "/"),
    isDirectory: entry.isDirectory,
    protected: entry.protected,
    rules: entry.rules,
  }));
  const result = {
    generatedAt: new Date().toISOString(),
    isolationRoot: "<isolated-temp>",
    serviceAccountSid: currentUserSid(),
    allowedSids: inspection.allowedSids,
    ordinaryAccountSid: ordinarySid,
    ordinaryAccountAllowed: ordinarySid
      ? sanitizedEntries.some((entry: any) => entry.rules.some((rule: any) => rule.sid === ordinarySid))
      : null,
    checkScriptOk: inspection.ok,
    checkScriptProblem: inspection.problem,
    directoryProtected: sanitizedEntries.find((entry: any) => entry.isDirectory)?.protected,
    inspectedEntries: sanitizedEntries,
  };
  writeFileSync(join(evidenceRoot, "data", "acl-observed.json"), `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify({ ok: result.checkScriptOk, ordinaryAccountAllowed: result.ordinaryAccountAllowed, entries: sanitizedEntries.length }));
} finally {
  database.client.close();
  if (resolve(root).startsWith(resolve(tmpdir())) && root.includes("evideo-u5-2-acl-evidence-")) {
    rmSync(root, { recursive: true, force: true });
  }
}
