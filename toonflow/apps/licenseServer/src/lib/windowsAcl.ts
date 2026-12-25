import { lstatSync, readdirSync } from "@toonflow/file";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const systemSid = "S-1-5-18";
const administratorsSid = "S-1-5-32-544";
const broadPrincipalSids = [
  "S-1-1-0",
  "S-1-5-2",
  "S-1-5-4",
  "S-1-5-6",
  "S-1-5-7",
  "S-1-5-11",
  "S-1-5-32-545",
  "S-1-5-32-546",
] as const;

function runWindowsTool(file: string, args: readonly string[], label: string): string {
  const result = spawnSync(file, args, {
    encoding: "utf8",
    timeout: 30_000,
    windowsHide: true,
    maxBuffer: 1024 * 1024,
  });
  if (result.error || result.status !== 0) {
    throw new Error(`${label}失败，拒绝以不安全的授权数据目录继续启动`);
  }
  return result.stdout;
}

export function currentWindowsUserSid(): string {
  const output = runWindowsTool("whoami.exe", ["/user", "/fo", "csv", "/nh"], "读取当前 Windows 服务账号 SID ");
  const fields = [...output.matchAll(/"([^"]*)"/gu)].map(match => match[1]!);
  const sid = fields.at(-1);
  if (!sid || !/^S-\d+(?:-\d+)+$/u.test(sid)) {
    throw new Error("当前 Windows 服务账号 SID 无效，拒绝继续");
  }
  return sid;
}

function resetExistingChildren(directory: string): void {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    const info = lstatSync(path, { throwIfNoEntry: false });
    if (!info || info.isSymbolicLink()) {
      throw new Error("授权数据目录包含符号链接或无法识别的条目，拒绝应用 ACL");
    }
    if (info.isDirectory()) {
      runWindowsTool("icacls.exe", [path, "/reset", "/T", "/C", "/Q"], "重置授权数据子目录 ACL ");
    } else if (info.isFile()) {
      runWindowsTool("icacls.exe", [path, "/reset", "/C", "/Q"], "重置授权数据文件 ACL ");
    } else {
      throw new Error("授权数据目录包含非普通文件，拒绝应用 ACL");
    }
  }
}

/**
 * 收紧授权数据目录：服务专用账号（当前进程账号）、SYSTEM、Administrators 完全控制；
 * 移除继承 ACE 与常见宽泛主体，并让既有数据库/日志 sidecar 重新继承受保护 DACL。
 * 新创建的 SQLite、WAL、SHM 由该目录继承同一 DACL。失败时抛错，服务 fail-closed。
 */
export function enforceWindowsLicenseDataAcl(directory: string): void {
  if (process.platform !== "win32") return;
  const target = resolve(directory);
  const serviceSid = currentWindowsUserSid();
  runWindowsTool("icacls.exe", [
    target,
    "/inheritance:r",
    "/remove:g",
    ...broadPrincipalSids.map(sid => `*${sid}`),
    "/grant:r",
    ...[serviceSid, systemSid, administratorsSid].map(sid => `*${sid}:(OI)(CI)F`),
    "/C",
    "/Q",
  ], "收紧授权数据目录 ACL ");
  resetExistingChildren(target);
}
