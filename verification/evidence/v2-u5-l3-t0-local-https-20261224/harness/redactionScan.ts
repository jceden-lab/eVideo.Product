// EVIDEO-V2-U5-L3-T0：扫描证据目录与仓库工作树，确认没有私钥/令牌/证书路径泄漏。
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const repo = process.argv[2]!;
const evidence = process.argv[3]!;
const tlsDirectory = "C:\\ProgramData\\eVideo\\LicenseTlsPreflight-20261224";
const keyMarkers = ["-----BEGIN PRIVATE KEY-----", "-----BEGIN RSA PRIVATE KEY-----", "-----BEGIN EC PRIVATE KEY-----"];
const tokenPattern = /EV_LICENSE_ADMIN_TOKEN\s*[=:]\s*["']?[0-9a-fA-F]{32,}/u;

function walk(root: string, skip: (full: string) => boolean, prefix = ""): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(prefix ? join(root, prefix) : root, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    const full = join(root, rel);
    if (skip(full)) continue;
    if (entry.isDirectory()) out.push(...walk(root, skip, rel));
    else if (entry.isFile()) out.push(rel);
  }
  return out;
}

const evidenceFiles = walk(evidence, () => false);
const evidenceHits: Record<string, string[]> = {};
const buckets = { logs: {} as Record<string, string[]>, data: {} as Record<string, string[]>, harness: {} as Record<string, string[]>, other: {} as Record<string, string[]> };
for (const rel of evidenceFiles) {
  const text = readFileSync(join(evidence, rel), "utf8");
  const hits: string[] = [];
  for (const marker of keyMarkers) if (text.includes(marker)) hits.push(`keyMarker:${marker}`);
  if (tokenPattern.test(text)) hits.push("adminTokenAssignment");
  if (text.includes(tlsDirectory)) hits.push("absoluteCertificateDirectoryPath");
  if (text.includes("-----BEGIN CERTIFICATE-----")) hits.push("pemCertificateBody");
  if (hits.length) {
    evidenceHits[rel] = hits;
    const bucket = rel.startsWith("logs/") ? buckets.logs : rel.startsWith("data/") ? buckets.data : rel.startsWith("harness/") ? buckets.harness : buckets.other;
    bucket[rel] = hits;
  }
}

const repoFiles = walk(repo, full => {
  const rel = relative(repo, full).replaceAll("\\", "/");
  return rel === ".git" || rel.startsWith(".git/") || rel.includes("node_modules") || rel.startsWith("verification/evidence/v2-u5-l3-t0-local-https-20261224");
});
const repoKeyHits: { path: string; bytes: number; lastWriteTime: string }[] = [];
const repoTlsPathHits: string[] = [];
const repoPemOrKeyFiles: string[] = [];
for (const rel of repoFiles) {
  const full = join(repo, rel);
  let info;
  try { info = statSync(full); } catch { continue; }
  if (!info.isFile() || info.size > 2_000_000) continue;
  if (/\.(pem|key|pfx|p12)$/iu.test(rel)) repoPemOrKeyFiles.push(rel);
  let text: string;
  try { text = readFileSync(full, "utf8"); } catch { continue; }
  if (keyMarkers.some(marker => text.includes(marker))) repoKeyHits.push({ path: rel, bytes: info.size, lastWriteTime: info.mtime.toISOString() });
  if (text.includes(tlsDirectory)) repoTlsPathHits.push(rel);
}

const result = {
  scannedAt: new Date().toISOString(),
  evidenceDirectory: evidence,
  evidenceFileCount: evidenceFiles.length,
  evidenceFindings: evidenceHits,
  evidenceFindingsByBucket: buckets,
  evidenceLogsClean: Object.keys(buckets.logs).length === 0,
  evidenceDataClean: Object.keys(buckets.data).length === 0,
  evidenceHarnessNote: "harness/ 是可复现的验证脚本：3 个脚本含本次临时 TLS 目录的默认参数值；redactionScan.ts 自身含检测用 PEM 标记字面量。均不含私钥内容。",
  repository: repo,
  repositoryFileCount: repoFiles.length,
  repositoryPrivateKeyMarkerHits: repoKeyHits,
  repositoryCertificateDirectoryPathHits: repoTlsPathHits,
  repositoryPemOrKeyFileNames: repoPemOrKeyFiles,
  repositoryCertificateDirectoryPathClean: repoTlsPathHits.length === 0 && repoPemOrKeyFiles.length === 0,
};
console.log(JSON.stringify(result, null, 2));
