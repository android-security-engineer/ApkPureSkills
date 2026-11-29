import { networkInterfaces } from "node:os";

/**
 * LAN IPv4 addresses of this machine (private ranges only).
 *
 * Proxy auto-detection probes 127.0.0.1 for a Clash/mixed port. A session that
 * runs with a global HTTP(S)_PROXY pointing at a LAN address (e.g. a phone
 * sharing its Clash over Wi-Fi) would silently fail that probe, so the
 * fallback chain also considers `<this machine's LAN IP>:<proxy port>`.
 */
export function lanIpv4Addresses(): string[] {
  const out: string[] = [];
  for (const entries of Object.values(networkInterfaces())) {
    for (const entry of entries ?? []) {
      if (entry.family !== "IPv4" || entry.internal) continue;
      if (!isPrivateIpv4(entry.address)) continue;
      out.push(entry.address);
    }
  }
  return out;
}

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n))) return false;
  const [a, b] = parts;
  return (
    a === 10 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    a === 127
  );
}
