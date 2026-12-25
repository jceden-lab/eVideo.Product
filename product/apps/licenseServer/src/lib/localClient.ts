import type { NextFunction, Request, Response } from "express";
import { networkInterfaces } from "node:os";
import { failure } from "@/lib/response";

/**
 * D-RR-23 / U5-L3A：管理 API 仅允许负责人本机访问。
 * 只依据真实 TCP 对端（request.socket.remoteAddress）判断，不读取任何转发头；
 * 回环（IPv4 127/8、IPv6 ::1、IPv4-mapped IPv6 ::ffff:127/8）与本机网络接口地址放行。
 */

interface CanonicalIpv4 {
  family: 4;
  octets: number[];
}

interface CanonicalIpv6 {
  family: 6;
  groups: number[];
}

type CanonicalAddress = CanonicalIpv4 | CanonicalIpv6;

function parseIpv4(value: string): number[] | null {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/u.exec(value);
  if (!match) return null;
  const octets = match.slice(1).map(part => Number(part));
  if (octets.some(octet => octet < 0 || octet > 255)) return null;
  return octets;
}

function parseIpv6Groups(value: string): number[] | null {
  let input = value;
  const lastColon = input.lastIndexOf(":");
  if (lastColon < 0) return null;
  const tail = input.slice(lastColon + 1);
  if (tail.includes(".")) {
    const embedded = parseIpv4(tail);
    if (!embedded) return null;
    const high = ((embedded[0] << 8) | embedded[1]).toString(16);
    const low = ((embedded[2] << 8) | embedded[3]).toString(16);
    input = `${input.slice(0, lastColon + 1)}${high}:${low}`;
  }
  const doubleColon = input.indexOf("::");
  let parts: string[];
  if (doubleColon !== -1) {
    if (input.indexOf("::", doubleColon + 2) !== -1) return null;
    const head = input.slice(0, doubleColon);
    const rest = input.slice(doubleColon + 2);
    const headGroups = head === "" ? [] : head.split(":");
    const tailGroups = rest === "" ? [] : rest.split(":");
    const missing = 8 - (headGroups.length + tailGroups.length);
    if (missing < 0) return null;
    parts = [...headGroups, ...Array.from({ length: missing }, () => "0"), ...tailGroups];
  } else {
    parts = input.split(":");
    if (parts.length !== 8) return null;
  }
  const groups: number[] = [];
  for (const part of parts) {
    if (!/^[0-9a-f]{1,4}$/u.test(part)) return null;
    groups.push(Number.parseInt(part, 16));
  }
  return groups.length === 8 ? groups : null;
}

function canonicalizeAddress(raw: string | undefined): CanonicalAddress | null {
  if (typeof raw !== "string") return null;
  let value = raw.trim().toLowerCase();
  if (value === "") return null;
  const zoneIndex = value.indexOf("%");
  if (zoneIndex !== -1) value = value.slice(0, zoneIndex);
  if (value.startsWith("[") && value.endsWith("]")) value = value.slice(1, -1);
  const ipv4 = parseIpv4(value);
  if (ipv4) return { family: 4, octets: ipv4 };
  const ipv6 = parseIpv6Groups(value);
  if (!ipv6) return null;
  // IPv4-mapped IPv6（::ffff:a.b.c.d）还原成 IPv4 再判断，避免用映射形式绕过来源限制。
  const isMapped = ipv6.slice(0, 5).every(group => group === 0) && ipv6[5] === 0xffff;
  if (isMapped) {
    return {
      family: 4,
      octets: [(ipv6[6] >> 8) & 0xff, ipv6[6] & 0xff, (ipv6[7] >> 8) & 0xff, ipv6[7] & 0xff],
    };
  }
  return { family: 6, groups: ipv6 };
}

function addressKey(address: CanonicalAddress): string {
  if (address.family === 4) return `4:${address.octets.join(".")}`;
  return `6:${address.groups.map(group => group.toString(16)).join(":")}`;
}

function isLoopback(address: CanonicalAddress): boolean {
  if (address.family === 4) return address.octets[0] === 127;
  return address.groups.slice(0, 7).every(group => group === 0) && address.groups[7] === 1;
}

function collectLocalInterfaceKeys(): Set<string> {
  const keys = new Set<string>();
  for (const entries of Object.values(networkInterfaces())) {
    for (const entry of entries ?? []) {
      const canonical = canonicalizeAddress(entry.address);
      if (canonical) keys.add(addressKey(canonical));
    }
  }
  return keys;
}

export function isLocalAdminClientAddress(remoteAddress: string | undefined, configuredHost?: string): boolean {
  const remote = canonicalizeAddress(remoteAddress);
  if (!remote) return false;
  if (isLoopback(remote)) return true;
  if (collectLocalInterfaceKeys().has(addressKey(remote))) return true;
  // 负责人本机直连本实例监听的 LAN 地址时，TCP 对端就是该地址本身。
  const host = canonicalizeAddress(configuredHost);
  return Boolean(host && addressKey(host) === addressKey(remote));
}

export function createLocalAdminGuard(configuredHost: string) {
  return function localAdminGuard(request: Request, response: Response, next: NextFunction): void {
    if (!isLocalAdminClientAddress(request.socket.remoteAddress, configuredHost)) {
      // 与未知路由不可区分，不泄露管理接口存在性；不信任 X-Forwarded-For / Forwarded 等请求头。
      response.status(404).json(failure("NOT_FOUND", "接口不存在", 404));
      return;
    }
    next();
  };
}
