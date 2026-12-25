[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][int]$ProcessId,
    [Parameter(Mandatory = $true)][string]$OutFile
)

# Read-only diagnostic: reads the environment block of another process owned by the same user
# (x64 PEB -> ProcessParameters -> Environment) to prove whether a launcher forwarded variables.
# Only the selected, non-secret variables below are written to the output file.
$ErrorActionPreference = "Stop"
if (-not [Environment]::Is64BitProcess) { throw "This probe requires a 64-bit PowerShell host." }

Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

public static class EvProbeProcessEnvironment {
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern IntPtr OpenProcess(uint access, bool inherit, int pid);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool CloseHandle(IntPtr handle);
    [DllImport("kernel32.dll", SetLastError = true, EntryPoint = "ReadProcessMemory")]
    static extern bool ReadProcessMemory(IntPtr process, IntPtr address, byte[] buffer, IntPtr size, out IntPtr read);
    [DllImport("ntdll.dll")]
    static extern int NtQueryInformationProcess(IntPtr process, int infoClass, byte[] info, int infoLength, out int returnLength);

    static byte[] ReadBytes(IntPtr process, long address, int size) {
        byte[] buffer = new byte[size];
        IntPtr read;
        if (!ReadProcessMemory(process, (IntPtr)address, buffer, (IntPtr)size, out read) || read.ToInt64() != size) {
            throw new Exception("ReadProcessMemory failed at 0x" + address.ToString("X") + " (win32 " + Marshal.GetLastWin32Error() + ")");
        }
        return buffer;
    }

    static long ReadPointer(IntPtr process, long address) {
        return BitConverter.ToInt64(ReadBytes(process, address, 8), 0);
    }

    public static string[] Read(int pid) {
        IntPtr process = OpenProcess(0x0400 | 0x0010, false, pid);
        if (process == IntPtr.Zero) throw new Exception("OpenProcess failed (win32 " + Marshal.GetLastWin32Error() + ")");
        try {
            byte[] pbi = new byte[48];
            int returned;
            int status = NtQueryInformationProcess(process, 0, pbi, pbi.Length, out returned);
            if (status != 0) throw new Exception("NtQueryInformationProcess failed (ntstatus " + status + ")");
            long peb = BitConverter.ToInt64(pbi, 8);
            long parameters = ReadPointer(process, peb + 0x20);
            long environment = ReadPointer(process, parameters + 0x80);
            List<byte> collected = new List<byte>();
            long cursor = environment;
            while (collected.Count < 2 * 1024 * 1024) {
                byte[] chunk = ReadBytes(process, cursor, 4096);
                collected.AddRange(chunk);
                byte[] all = collected.ToArray();
                for (int i = 0; i + 3 < all.Length; i += 2) {
                    if (all[i] == 0 && all[i + 1] == 0 && all[i + 2] == 0 && all[i + 3] == 0) {
                        string text = Encoding.Unicode.GetString(all, 0, i);
                        return text.Split(new char[] { '\0' }, StringSplitOptions.RemoveEmptyEntries);
                    }
                }
                cursor += chunk.Length;
            }
            throw new Exception("environment block terminator not found");
        } finally {
            CloseHandle(process);
        }
    }
}
"@

$all = [EvProbeProcessEnvironment]::Read($ProcessId)
$selectedNames = @("NODE_USE_SYSTEM_CA", "NODE_EXTRA_CA_CERTS", "NODE_TLS_REJECT_UNAUTHORIZED", "SSL_CERT_FILE", "EV_LICENSE_SERVICE_URL", "TOONFLOW_STARTUP_PID", "TOONFLOW_DATA_DIR", "APPDATA", "LOCALAPPDATA", "TEMP")
$selected = [ordered]@{}
foreach ($name in $selectedNames) {
    $hit = $all | Where-Object { $_ -like ($name + "=*") } | Select-Object -First 1
    $selected[$name] = if ($hit) { $hit.Substring($name.Length + 1) } else { $null }
}
$result = [ordered]@{
    capturedAt = (Get-Date).ToString("o")
    pid = $ProcessId
    totalVariableCount = $all.Count
    selected = $selected
}
$result | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $OutFile -Encoding UTF8
Write-Output ("pid=" + $ProcessId + " vars=" + $all.Count + " NODE_USE_SYSTEM_CA=" + $selected["NODE_USE_SYSTEM_CA"] + " EV_LICENSE_SERVICE_URL=" + $selected["EV_LICENSE_SERVICE_URL"])
