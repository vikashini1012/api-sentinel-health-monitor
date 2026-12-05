import dns from "node:dns/promises";
import net from "node:net";

export type SafeTarget = { url: URL; ipv4: string[] };

function ipv4ToInt(ip: string): number {
  return ip.split(".").reduce((acc, part) => ((acc << 8) | Number(part)) >>> 0, 0);
}

export function isPublicIPv4(ip: string): boolean {
  if (net.isIP(ip) !== 4) return false;
  const n = ipv4ToInt(ip);
  const ranges: Array<[string, string]> = [
    ["0.0.0.0", "0.255.255.255"],
    ["10.0.0.0", "10.255.255.255"],
    ["100.64.0.0", "100.127.255.255"],
    ["127.0.0.0", "127.255.255.255"],
    ["169.254.0.0", "169.254.255.255"],
    ["172.16.0.0", "172.31.255.255"],
    ["192.0.0.0", "192.0.0.255"],
    ["192.31.196.0", "192.31.196.255"],
    ["192.52.193.0", "192.52.193.255"],
    ["192.175.48.0", "192.175.48.255"],
    ["192.0.2.0", "192.0.2.255"],
    ["192.88.99.0", "192.88.99.255"],
    ["192.168.0.0", "192.168.255.255"],
    ["198.18.0.0", "198.19.255.255"],
    ["198.51.100.0", "198.51.100.255"],
    ["203.0.113.0", "203.0.113.255"],
    ["224.0.0.0", "255.255.255.255"]
  ];
  return !ranges.some(([start, end]) => n >= ipv4ToInt(start) && n <= ipv4ToInt(end));
}

export async function resolveSafeTarget(rawUrl: string): Promise<SafeTarget> {
  let url: URL;
  try { url = new URL(rawUrl); } catch { throw new Error("Enter a valid absolute URL."); }
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Only HTTP and HTTPS URLs are allowed.");
  if (url.username || url.password) throw new Error("URLs containing credentials are not allowed.");
  if (!url.hostname || url.hostname.endsWith(".local") || url.hostname === "localhost") {
    throw new Error("Local hostnames are not allowed.");
  }
  if (net.isIP(url.hostname)) throw new Error("IP-literal targets are not allowed; use a public DNS hostname.");
  let records: Array<{ address: string; family: number }>;
  try { records = await dns.lookup(url.hostname, { all: true, verbatim: true }); }
  catch { throw new Error("Target hostname could not be resolved."); }
  if (records.length === 0) throw new Error("Target hostname has no DNS addresses.");
  // This MVP deliberately supports public IPv4 only. Reject mixed/public+private answers.
  if (records.some(r => r.family !== 4 || !isPublicIPv4(r.address))) {
    throw new Error("Target DNS must resolve exclusively to public IPv4 addresses.");
  }
  return { url, ipv4: [...new Set(records.map(r => r.address))] };
}
