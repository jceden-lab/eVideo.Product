import * as nodeTls from "node:tls";

/**
 * U3 修订（2026-12-25）：授权 HTTPS 请求的信任集并入 Windows 系统根证书存储。
 *
 * 背景：桌面运行时（官方 Bun 1.4.4）默认只信任内置 Mozilla 根，不读取 Windows 证书存储。
 * 内测授权服务使用私有内测 CA：测试机把根证书导入「当前用户 → 受信任的根证书颁发机构」后，
 * 运行时仍只有在进程启动时带有 NODE_USE_SYSTEM_CA=1 才会合并系统存储，而用户级环境变量
 * 修改后还需注销重登才对新进程生效。漏掉这一步时 TLS 握手失败，客户端只能看到 network
 * 错误，界面显示「无法连接授权服务，请检查网络后重试。」——服务端根本收不到请求。
 *
 * 这里改为在进程内直接读取系统根存储，并随授权请求的 tls.ca 一并提交：
 * - 只追加受信任根，不关闭任何校验：证书链、有效期与主机名（IP SAN）仍由运行时强制；
 * - 不读取、不打包任何证书文件：根证书仍由测试机自行导入 Windows 受信任根存储；
 * - 运行时没有该能力（非 Bun 或旧版本）时返回 null，行为与修复前一致（不降级校验）。
 */

type CaCertificateType = "default" | "system";

interface CaCertificateReader {
  getCACertificates?: (type?: CaCertificateType) => string[];
}

let cached: string[] | null | undefined;

/**
 * 返回「运行时内置根 + Windows 系统根存储（CurrentUser\Root 与 LocalMachine\Root）」的 PEM 列表。
 * 读取失败或运行时没有该能力时返回 null（调用方退回运行时默认信任集，不降级校验）。
 * 运行时自身会缓存系统证书列表；测试机导入根证书后需重启应用才会读到新的信任集。
 */
export function loadLicenseTrustedCaCertificates(): string[] | null {
  if (cached !== undefined) return cached;
  cached = readTrustedCaCertificates();
  return cached;
}

function readTrustedCaCertificates(): string[] | null {
  try {
    const reader = nodeTls as unknown as CaCertificateReader;
    if (typeof reader.getCACertificates !== "function") return null;
    const merged = new Set<string>();
    for (const type of ["default", "system"] as const) {
      for (const certificate of reader.getCACertificates(type) ?? []) {
        if (typeof certificate === "string" && certificate.length > 0) merged.add(certificate);
      }
    }
    return merged.size > 0 ? [...merged] : null;
  } catch {
    return null;
  }
}
