import { dlopen, ptr, read, toArrayBuffer } from "bun:ffi";
import { randomUUID } from "node:crypto";
import {
  closeSync,
  fsyncSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  writeSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { deviceKeyPattern, refreshTokenPattern } from "./licenseProtocol";

/**
 * Windows 凭据保护（U3-02）。
 * - Refresh Token 与 deviceKey 使用当前 Windows 用户上下文的 DPAPI（CryptProtectData）落盘；
 * - Access Token 与密码永不写入磁盘；
 * - DPAPI 不可用或凭据损坏时安全失败（fail-closed），不降级为明文存储；
 * - 本模块只管理授权凭据文件，不触碰用户项目、素材或其他创作数据。
 */

export interface LicenseCredentialProtector {
  protect(plain: string): string;
  unprotect(cipher: string): string;
  close(): void;
}

// 沿用本仓库 modelCredential.ts 已验证的 FFI 方式调用系统 crypt32（当前用户上下文，UI_FORBIDDEN）。
export function createWindowsDpapiProtector(): LicenseCredentialProtector {
  if (process.platform !== "win32" || process.arch !== "x64") throw new Error("DPAPI 仅在 Windows x64 用户上下文可用。");
  const system = join(process.env.SystemRoot ?? "C:/Windows", "System32");
  const crypt = dlopen(join(system, "crypt32.dll"), {
    CryptProtectData: { args: ["ptr", "ptr", "ptr", "ptr", "ptr", "u32", "ptr"], returns: "i32" },
    CryptUnprotectData: { args: ["ptr", "ptr", "ptr", "ptr", "ptr", "u32", "ptr"], returns: "i32" },
  });
  // HLOCAL 以 64 位整数传递：bun:ffi 的 ptr 参数不接受数值地址，用 u64 声明等价且跨 Bun 版本稳定。
  const kernel = dlopen(join(system, "kernel32.dll"), { LocalFree: { args: ["u64"], returns: "u64" } });

  function transform(bytes: Uint8Array, protect: boolean): string {
    const source = new DataView(new ArrayBuffer(16));
    const target = new Uint8Array(16);
    source.setUint32(0, bytes.byteLength, true);
    source.setBigUint64(8, BigInt(ptr(bytes)), true);
    const invoke = protect ? crypt.symbols.CryptProtectData : crypt.symbols.CryptUnprotectData;
    // DATA_BLOB on Win64；dwFlags = CRYPTPROTECT_UI_FORBIDDEN，不包含 LOCAL_MACHINE。
    if (!invoke(ptr(source), null, null, null, null, 1, ptr(target))) throw new Error("DPAPI 无法保护或解锁本机授权凭据。");
    const size = read.u32(ptr(target), 0);
    const address = Number(read.u64(ptr(target), 8));
    const result = new Uint8Array(toArrayBuffer(address, 0, size));
    try {
      return protect ? Buffer.from(result).toString("base64") : new TextDecoder().decode(result);
    } finally {
      if (!protect) result.fill(0);
      kernel.symbols.LocalFree(address);
    }
  }

  return {
    protect(secret: string) {
      const bytes = new TextEncoder().encode(secret);
      try {
        return transform(bytes, true);
      } finally {
        bytes.fill(0);
      }
    },
    unprotect(cipher: string) {
      return transform(Buffer.from(cipher, "base64"), false);
    },
    close() {
      crypt.close();
      kernel.close();
    },
  };
}

export type LicenseCredentialStoreCode = "CREDENTIAL_STORE_UNAVAILABLE" | "CREDENTIAL_STORE_CORRUPT";

export type LicenseCredentialLoad =
  | {
      ok: true;
      deviceKey: string;
      createdDeviceKey: boolean;
      refresh: { token: string; accountKey: string; userName: string } | null;
      /** 刷新令牌损坏时被丢弃，需要重新登录。 */
      discardedCorruptRefresh: boolean;
    }
  | { ok: false; code: LicenseCredentialStoreCode };

export interface LicenseCredentialStore {
  readonly directory: string;
  readonly protection: "dpapi" | "unavailable";
  load(): Promise<LicenseCredentialLoad>;
  saveRefresh(input: { token: string; accountKey: string; userName: string }): Promise<boolean>;
  clearRefresh(): Promise<boolean>;
  /** 仅清理本机授权凭据文件（不含项目、素材或任何创作数据）。 */
  reset(): Promise<boolean>;
  close(): void;
}

const fileName = "licenseCredentials.json";
const schemaVersion = 1;
const fileSizeLimit = 64 * 1024;

interface StoredFile {
  schemaVersion: 1;
  deviceKey: { protected: string };
  refresh: { protected: string; accountKey: string; userName: string } | null;
  updatedAt: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function ensureDirectory(directory: string): boolean {
  try {
    const info = lstatSync(directory, { throwIfNoEntry: false });
    if (!info) mkdirSync(directory, { recursive: true, mode: 0o700 });
    else if (!info.isDirectory() || info.isSymbolicLink()) return false;
    const created = lstatSync(directory, { throwIfNoEntry: false });
    return !!created?.isDirectory() && !created.isSymbolicLink();
  } catch {
    return false;
  }
}

function writeFileAtomic(path: string, content: string): boolean {
  const temporary = `${path}.${process.pid}.${Date.now()}.tmp`;
  let descriptor: number | undefined;
  try {
    descriptor = openSync(temporary, "wx", 0o600);
    writeSync(descriptor, content, null, "utf8");
    fsyncSync(descriptor);
    closeSync(descriptor);
    descriptor = undefined;
    renameSync(temporary, path);
    return true;
  } catch {
    if (descriptor !== undefined) {
      try {
        closeSync(descriptor);
      } catch {
        /* 关闭失败不覆盖原始错误。 */
      }
    }
    try {
      rmSync(temporary, { force: true });
    } catch {
      /* 临时文件清理失败不改变失败结论。 */
    }
    return false;
  }
}

export function createLicenseCredentialStore(options: {
  directory: string;
  protector: LicenseCredentialProtector | null;
}): LicenseCredentialStore {
  const directory = resolve(options.directory);
  const protector = options.protector;
  let deviceKey: string | undefined;
  let loaded = false;

  const path = () => join(directory, fileName);

  function readStoredFile(): { ok: true; value: unknown } | { ok: false; missing: boolean } {
    let info;
    try {
      info = lstatSync(path(), { throwIfNoEntry: false });
    } catch {
      return { ok: false, missing: false };
    }
    if (!info) return { ok: false, missing: true };
    if (!info.isFile() || info.isSymbolicLink() || info.size <= 0 || info.size > fileSizeLimit) return { ok: false, missing: false };
    try {
      return { ok: true, value: JSON.parse(readFileSync(path(), "utf8")) };
    } catch {
      return { ok: false, missing: false };
    }
  }

  function serialize(refresh: StoredFile["refresh"]): string | undefined {
    if (!protector || !deviceKey) return undefined;
    try {
      const file: StoredFile = {
        schemaVersion: 1,
        deviceKey: { protected: protector.protect(deviceKey) },
        refresh,
        updatedAt: Date.now(),
      };
      return `${JSON.stringify(file)}\n`;
    } catch {
      return undefined;
    }
  }

  function writeRefresh(refresh: StoredFile["refresh"]): boolean {
    if (!protector || !loaded || !deviceKey) return false;
    if (!ensureDirectory(directory)) return false;
    const content = serialize(refresh);
    if (!content) return false;
    return writeFileAtomic(path(), content);
  }

  async function clearRefresh(): Promise<boolean> {
    return writeRefresh(null);
  }

  async function load(): Promise<LicenseCredentialLoad> {
    if (!protector) return { ok: false, code: "CREDENTIAL_STORE_UNAVAILABLE" };
    if (!ensureDirectory(directory)) return { ok: false, code: "CREDENTIAL_STORE_UNAVAILABLE" };
    const readResult = readStoredFile();
    if (!readResult.ok && readResult.missing) {
      // 首次创建：生成稳定 deviceKey，并以 DPAPI 保护落盘。
      deviceKey = randomUUID();
      const content = serialize(null);
      if (!content || !writeFileAtomic(path(), content)) {
        deviceKey = undefined;
        return { ok: false, code: "CREDENTIAL_STORE_UNAVAILABLE" };
      }
      loaded = true;
      return { ok: true, deviceKey, createdDeviceKey: true, refresh: null, discardedCorruptRefresh: false };
    }
    if (!readResult.ok) return { ok: false, code: "CREDENTIAL_STORE_CORRUPT" };
    const file = readResult.value;
    if (!isRecord(file) || file.schemaVersion !== schemaVersion || !isRecord(file.deviceKey) || typeof file.deviceKey.protected !== "string") {
      return { ok: false, code: "CREDENTIAL_STORE_CORRUPT" };
    }
    let storedDeviceKey: string;
    try {
      storedDeviceKey = protector.unprotect(file.deviceKey.protected);
    } catch {
      return { ok: false, code: "CREDENTIAL_STORE_CORRUPT" };
    }
    if (!deviceKeyPattern.test(storedDeviceKey)) return { ok: false, code: "CREDENTIAL_STORE_CORRUPT" };
    deviceKey = storedDeviceKey;
    loaded = true;
    if (file.refresh === null || file.refresh === undefined) {
      return { ok: true, deviceKey, createdDeviceKey: false, refresh: null, discardedCorruptRefresh: false };
    }
    if (!isRecord(file.refresh) || typeof file.refresh.protected !== "string"
      || typeof file.refresh.accountKey !== "string" || typeof file.refresh.userName !== "string") {
      await clearRefresh();
      return { ok: true, deviceKey, createdDeviceKey: false, refresh: null, discardedCorruptRefresh: true };
    }
    let token: string;
    try {
      token = protector.unprotect(file.refresh.protected);
    } catch {
      await clearRefresh();
      return { ok: true, deviceKey, createdDeviceKey: false, refresh: null, discardedCorruptRefresh: true };
    }
    if (!refreshTokenPattern.test(token)) {
      await clearRefresh();
      return { ok: true, deviceKey, createdDeviceKey: false, refresh: null, discardedCorruptRefresh: true };
    }
    return {
      ok: true,
      deviceKey,
      createdDeviceKey: false,
      refresh: { token, accountKey: file.refresh.accountKey, userName: file.refresh.userName },
      discardedCorruptRefresh: false,
    };
  }

  return {
    directory,
    protection: protector ? "dpapi" : "unavailable",
    load,
    async saveRefresh(input) {
      if (!refreshTokenPattern.test(input.token)) return false;
      if (!protector || !loaded || !deviceKey) return false;
      if (!ensureDirectory(directory)) return false;
      let protectedToken: string;
      try {
        protectedToken = protector.protect(input.token);
      } catch {
        return false;
      }
      const content = serialize({ protected: protectedToken, accountKey: input.accountKey, userName: input.userName });
      if (!content) return false;
      return writeFileAtomic(path(), content);
    },
    clearRefresh,
    async reset() {
      deviceKey = undefined;
      loaded = false;
      try {
        rmSync(path(), { force: true });
        return true;
      } catch {
        return false;
      }
    },
    close() {
      deviceKey = undefined;
      loaded = false;
      protector?.close();
    },
  };
}
