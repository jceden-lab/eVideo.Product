import { dlopen, ptr } from "bun:ffi";
import { join } from "node:path";
import { getProductProfile, type ProductProfileId } from "../../../packages/assets/productProfile";

export type SingleInstanceLease = Readonly<{ release(): void }>;

const waitObject0 = 0;
const waitAbandoned = 0x80;
const waitTimeout = 0x102;

// 每个 Profile（identifier + channel）一个内核命名互斥量：同一产品版本不能双开，V1 与 V2 互不阻塞。
export function acquireSingleInstance(profileId: ProductProfileId): SingleInstanceLease | null {
  if (process.platform !== "win32") return Object.freeze({ release() {} });
  const profile = getProductProfile(profileId);
  const kernel = dlopen(join(process.env.SystemRoot ?? "C:/Windows", "System32", "kernel32.dll"), {
    CreateMutexW: { args: ["ptr", "i32", "ptr"], returns: "ptr" },
    WaitForSingleObject: { args: ["ptr", "u32"], returns: "u32" },
    ReleaseMutex: { args: ["ptr"], returns: "i32" },
    CloseHandle: { args: ["ptr"], returns: "i32" },
  });
  const name = `Local\\eVideoDesktop-${profile.installIdentifier}-${profile.channel}`;
  const nameBytes = Buffer.from(`${name}\0`, "utf16le");
  const handle = kernel.symbols.CreateMutexW(null, 0, ptr(nameBytes));
  if (!handle) {
    kernel.close();
    throw new Error("无法创建桌面单实例保护对象。");
  }
  const wait = kernel.symbols.WaitForSingleObject(handle, 0);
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
  throw new Error(`桌面单实例检查失败（${wait}）。`);
}
