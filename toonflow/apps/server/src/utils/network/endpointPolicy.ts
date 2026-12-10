import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

export type EndpointAddressFamily = 4 | 6;
export type EndpointAddress = { address: string; family: EndpointAddressFamily };
export type EndpointAddressClass = "public" | "loopback" | "blocked" | "invalid";
export type EndpointResolver = (
  hostname: string,
  options: { all: true; verbatim: true },
) => Promise<EndpointAddress[]>;

const loopbackIpv4 = new BlockList();
loopbackIpv4.addSubnet("127.0.0.0", 8, "ipv4");

const blockedIpv4 = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) blockedIpv4.addSubnet(network, prefix, "ipv4");

const publicIpv6 = new BlockList();
publicIpv6.addSubnet("2000::", 3, "ipv6");

const blockedIpv6 = new BlockList();
for (const [network, prefix] of [
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16],
  ["3fff::", 20],
] as const) blockedIpv6.addSubnet(network, prefix, "ipv6");

export class EndpointSecurityError extends Error {
  constructor(readonly code: string) {
    super("Endpoint target failed the network security policy.");
    this.name = "EndpointSecurityError";
  }
}

export function endpointError(code: string) {
  return new EndpointSecurityError(code);
}

export function normalizeEndpointHost(hostname: string) {
  return hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "").toLowerCase();
}

export function isLoopbackHost(hostname: string) {
  const host = normalizeEndpointHost(hostname);
  return host === "localhost" || host.endsWith(".localhost") || isLoopbackAddress(host);
}

function ipv4MappedAddress(address: string) {
  const normalized = normalizeEndpointHost(address);
  const dotted = normalized.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (dotted) return dotted[1]!;
  const hexadecimal = normalized.match(/^::ffff:([\da-f]{1,4}):([\da-f]{1,4})$/i);
  if (!hexadecimal) return undefined;
  const high = Number.parseInt(hexadecimal[1]!, 16);
  const low = Number.parseInt(hexadecimal[2]!, 16);
  return `${high >> 8}.${high & 0xff}.${low >> 8}.${low & 0xff}`;
}

export function isLoopbackAddress(address: string): boolean {
  const normalized = normalizeEndpointHost(address);
  if (normalized.includes("%")) return false;
  const mapped = ipv4MappedAddress(normalized);
  if (mapped) return loopbackIpv4.check(mapped, "ipv4");
  const family = isIP(normalized);
  if (family === 4) return loopbackIpv4.check(normalized, "ipv4");
  return family === 6 && (normalized === "::1" || normalized === "0:0:0:0:0:0:0:1");
}

export function classifyEndpointAddress(address: string): EndpointAddressClass {
  const normalized = normalizeEndpointHost(address);
  if (!normalized || normalized.includes("%")) return "invalid";
  const mapped = ipv4MappedAddress(normalized);
  if (mapped) {
    if (loopbackIpv4.check(mapped, "ipv4")) return "loopback";
    return blockedIpv4.check(mapped, "ipv4") ? "blocked" : "public";
  }
  const family = isIP(normalized);
  if (family === 4) {
    if (loopbackIpv4.check(normalized, "ipv4")) return "loopback";
    return blockedIpv4.check(normalized, "ipv4") ? "blocked" : "public";
  }
  if (family !== 6) return "invalid";
  if (normalized === "::1" || normalized === "0:0:0:0:0:0:0:1") return "loopback";
  if (!publicIpv6.check(normalized, "ipv6") || blockedIpv6.check(normalized, "ipv6")) return "blocked";
  return "public";
}

export function parseEndpointUrl(value: string | URL) {
  let url: URL;
  try {
    url = value instanceof URL ? new URL(value.href) : new URL(value);
  } catch {
    throw endpointError("ENDPOINT_URL_INVALID");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw endpointError("ENDPOINT_PROTOCOL_FORBIDDEN");
  if (!url.hostname || url.username || url.password) throw endpointError("ENDPOINT_CREDENTIALS_FORBIDDEN");
  return url;
}

export function validateResolvedEndpoint(hostname: string, addresses: EndpointAddress[]) {
  if (!addresses.length) throw endpointError("ENDPOINT_DNS_EMPTY");
  const loopback = isLoopbackHost(hostname);
  const approved: EndpointAddress[] = [];
  for (const item of addresses) {
    const classification = classifyEndpointAddress(item.address);
    if (loopback ? classification !== "loopback" : classification !== "public") {
      throw endpointError(loopback ? "ENDPOINT_DNS_MIXED" : "ENDPOINT_PRIVATE_ADDRESS");
    }
    approved.push({ address: item.address, family: item.family });
  }
  return approved;
}

export async function resolveEndpoint(
  hostname: string,
  resolver: EndpointResolver = lookup as EndpointResolver,
): Promise<EndpointAddress[]> {
  const host = normalizeEndpointHost(hostname);
  const family = isIP(host);
  if (family) {
    return validateResolvedEndpoint(host, [{ address: host, family: family as EndpointAddressFamily }]);
  }
  let addresses: EndpointAddress[];
  try {
    addresses = await resolver(host, { all: true, verbatim: true });
  } catch {
    throw endpointError("ENDPOINT_DNS_FAILED");
  }
  return validateResolvedEndpoint(host, addresses.map(item => ({
    address: item.address,
    family: item.family as EndpointAddressFamily,
  })));
}
