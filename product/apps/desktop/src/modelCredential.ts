import { dlopen, ptr, read, toArrayBuffer } from "bun:ffi";
import { join } from "node:path";

export function openModelCredentialProtection() {
  if (process.platform !== "win32" || process.arch !== "x64") throw new Error("此模型目录需要 Windows x64 加密支持。");
  const system = join(process.env.SystemRoot ?? "C:/Windows", "System32");
  const crypt = dlopen(join(system, "crypt32.dll"), {
    CryptProtectData: { args: ["ptr", "ptr", "ptr", "ptr", "ptr", "u32", "ptr"], returns: "i32" },
    CryptUnprotectData: { args: ["ptr", "ptr", "ptr", "ptr", "ptr", "u32", "ptr"], returns: "i32" },
  });
  const kernel = dlopen(join(system, "kernel32.dll"), { LocalFree: { args: ["ptr"], returns: "ptr" } });
  function transform(bytes: Uint8Array, protect: boolean) {
    const source = new DataView(new ArrayBuffer(16));
    const target = new Uint8Array(16);
    source.setUint32(0, bytes.byteLength, true);
    source.setBigUint64(8, BigInt(ptr(bytes)), true);
    const invoke = protect ? crypt.symbols.CryptProtectData : crypt.symbols.CryptUnprotectData;
    // DATA_BLOB on Win64; UI_FORBIDDEN only, not LOCAL_MACHINE.
    if (!invoke(ptr(source), null, null, null, null, 1, ptr(target))) throw new Error("Windows 无法保护或解锁此 API Key。");
    const size = read.u32(ptr(target), 0);
    const address = read.u64(ptr(target), 8);
    const result = new Uint8Array(toArrayBuffer(address, 0, size));
    try { return protect ? Buffer.from(result).toString("base64") : new TextDecoder().decode(result); }
    finally { if (!protect) result.fill(0); kernel.symbols.LocalFree(address); }
  }
  return {
    protect(secret: string) {
      const bytes = new TextEncoder().encode(secret);
      try { return transform(bytes, true) as string; } finally { bytes.fill(0); }
    },
    canOpen(cipher: string) {
      try { return !!transform(Buffer.from(cipher, "base64"), false); } catch { return false; }
    },
    unprotect(cipher: string) {
      return transform(Buffer.from(cipher, "base64"), false) as string;
    },
    close() { crypt.close(); kernel.close(); },
  };
}
