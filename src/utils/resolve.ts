import { fetch } from "undici";

const DOH_HOST = "1.1.1.1";

/**
 * Resolve a hostname's A records via Cloudflare DoH (1.1.1.1), bypassing polluted
 * local/recursive DNS. This lets the mobile API (hyapi.pureapk.com) reach its
 * real Cloudflare front instead of the bogus IP a filtered resolver may return.
 *
 * Uses undici directly rather than shelling out to python, so it works on any
 * platform (including Windows, where `python3` is often absent). Returns [] on
 * any failure so callers fall back to the system resolver.
 */
export async function resolveViaDoh(host: string, timeout = 8000): Promise<string[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const url = `https://${DOH_HOST}/dns-query?type=A&name=${encodeURIComponent(host)}`;
    const resp = await fetch(url, {
      headers: { Accept: "application/dns-json" },
      signal: controller.signal,
    });
    if (!resp.ok) return [];
    const json = (await resp.json()) as { Answer?: Array<{ type: number; data: string }> };
    return (json.Answer ?? [])
      .filter((a) => a.type === 1 && /^\d+\.\d+\.\d+\.\d+$/.test(a.data))
      .map((a) => a.data);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}
