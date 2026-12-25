import { createHash } from "node:crypto";
import { realpathSync } from "@toonflow/file";
import { resolve } from "node:path";
import { dlopen, ptr } from "bun:ffi";

export type ProjectProcessLock = Readonly<{ release(): void }>;

const waitObject0 = 0;
const waitAbandoned = 0x80;
const waitTimeout = 0x102;

// 同一项目目录的跨进程（含 V1/V2 桌面版本并存）互斥量；按规范化路径散列命名，不向项目目录写入锁文件。
export function acquireProjectProcessLock(directory: string, waitMs = 1500): ProjectProcessLock | null {
  if (process.platform !== "win32") return Object.freeze({ release() {} });
  let canonical: string;
  try {
    canonical = realpathSync(directory);
  } catch {
    canonical = resolve(directory);
  }
  const key = canonical.toLowerCase();
  const digest = createHash("sha256").update(key, "utf8").digest("hex").slice(0, 32);
  const name = `Local\\eVideoProject-${digest}`;
  const kernel = dlopen(`${process.env.SystemRoot ?? "C:/Windows"}/System32/kernel32.dll`, {
    CreateMutexW: { args: ["ptr", "i32", "ptr"], returns: "ptr" },
    WaitForSingleObject: { args: ["ptr", "u32"], returns: "u32" },
    ReleaseMutex: { args: ["ptr"], returns: "i32" },
    CloseHandle: { args: ["ptr"], returns: "i32" },
  });
  const nameBytes = Buffer.from(`${name}\0`, "utf16le");
  const handle = kernel.symbols.CreateMutexW(null, 0, ptr(nameBytes));
  if (!handle) {
    kernel.close();
    throw new Error("无法创建项目并发保护对象。");
  }
  const wait = kernel.symbols.WaitForSingleObject(handle, waitMs);
  if (wait === waitObject0 || wait === waitAbandoned) {
    let released = false;
    return Object.freeze({
      release() {
        if (released) return;
        released = true;
        kernel.symbols.ReleaseMutex(handle);
        kernel.symbols.CloseHandle(handle);
        kernel.close();
      },
    });
  }
  kernel.symbols.CloseHandle(handle);
  kernel.close();
  if (wait === waitTimeout) return null;
  throw new Error(`项目并发保护检查失败（${wait}）。`);
}
