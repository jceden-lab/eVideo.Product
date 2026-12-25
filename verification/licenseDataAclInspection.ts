import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

export interface AclRule {
  sid: string;
  rights: string;
  inherited: boolean;
  type: string;
}

export interface AclEntry {
  path: string;
  isDirectory: boolean;
  protected: boolean;
  rules: AclRule[];
}

const inspectionScript = `
$ErrorActionPreference = 'Stop'
$target = $env:EV_LICENSE_ACL_TARGET
function Read-AclEntry([string]$path, [bool]$isDirectory) {
  $acl = Get-Acl -LiteralPath $path
  $rules = @($acl.Access | ForEach-Object {
    $identity = $_.IdentityReference
    $sid = if ($identity -is [System.Security.Principal.SecurityIdentifier]) {
      $identity.Value
    } else {
      $identity.Translate([System.Security.Principal.SecurityIdentifier]).Value
    }
    [pscustomobject]@{
      sid = $sid
      rights = $_.FileSystemRights.ToString()
      inherited = [bool]$_.IsInherited
      type = $_.AccessControlType.ToString()
    }
  })
  [pscustomobject]@{
    path = $path
    isDirectory = $isDirectory
    protected = [bool]$acl.AreAccessRulesProtected
    rules = $rules
  }
}
$entries = @(Read-AclEntry $target $true)
Get-ChildItem -LiteralPath $target -Force | ForEach-Object {
  $entries += Read-AclEntry $_.FullName $_.PSIsContainer
}
ConvertTo-Json -InputObject @($entries) -Compress -Depth 6
`;

export function currentUserSid(): string {
  const result = spawnSync("whoami.exe", ["/user", "/fo", "csv", "/nh"], {
    encoding: "utf8",
    windowsHide: true,
    timeout: 30_000,
  });
  if (result.error || result.status !== 0) throw new Error("无法读取当前 Windows 用户 SID");
  const fields = [...result.stdout.matchAll(/"([^"]*)"/gu)].map(match => match[1]!);
  const sid = fields.at(-1);
  if (!sid || !/^S-\d+(?:-\d+)+$/u.test(sid)) throw new Error("当前 Windows 用户 SID 无效");
  return sid;
}

export function ordinaryAccountSid(userName = "CodexSandboxOffline"): string | null {
  const script = `
$account = New-Object System.Security.Principal.NTAccount($env:EV_ACL_ORDINARY_ACCOUNT)
try { $account.Translate([System.Security.Principal.SecurityIdentifier]).Value } catch { exit 2 }
`;
  const result = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], {
    encoding: "utf8",
    windowsHide: true,
    timeout: 30_000,
    env: { ...process.env, EV_ACL_ORDINARY_ACCOUNT: `${process.env.COMPUTERNAME}\\${userName}` },
  });
  if (result.status !== 0) return null;
  const sid = result.stdout.trim();
  return /^S-\d+(?:-\d+)+$/u.test(sid) ? sid : null;
}

export function inspectLicenseDataAcl(directory: string): AclEntry[] {
  const target = resolve(directory);
  const result = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", inspectionScript], {
    encoding: "utf8",
    windowsHide: true,
    timeout: 30_000,
    maxBuffer: 1024 * 1024,
    env: {
      ...process.env,
      PSModulePath: resolve(process.env.WINDIR ?? "C:\\Windows", "System32/WindowsPowerShell/v1.0/Modules"),
      EV_LICENSE_ACL_TARGET: target,
    },
  });
  if (result.error || result.status !== 0) {
    throw new Error(`读取授权数据目录 ACL 失败：${result.stderr.trim().slice(0, 300)}`);
  }
  const parsed = JSON.parse(result.stdout.trim()) as AclEntry[];
  return parsed;
}

export function aclProblem(entries: AclEntry[], allowedSids: readonly string[]): string | null {
  const allowed = new Set(allowedSids);
  const directory = entries.find(entry => entry.isDirectory);
  if (!directory || !directory.protected) return "数据目录 DACL 未启用继承保护";
  for (const entry of entries) {
    const actual = new Set(entry.rules.map(rule => rule.sid));
    if (actual.size !== allowed.size || [...actual].some(sid => !allowed.has(sid))) {
      return `${entry.path} 的允许主体与预期不一致`;
    }
    for (const rule of entry.rules) {
      if (rule.type !== "Allow" || rule.rights !== "FullControl") {
        return `${entry.path} 存在非完全控制或拒绝项`;
      }
    }
  }
  return null;
}
