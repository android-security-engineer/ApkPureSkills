import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";

const execFileP = promisify(execFile);

export interface MobileTransportOptions {
  method?: string;
  body?: string | Buffer;
  headers?: Record<string, string | string[]>;
  proxy?: string;
  timeout?: number;
  resolve?: string[];
}

export interface MobileTransportResponse {
  status: number;
  headers: Record<string, string>;
  body: Buffer;
}

const PYTHON = String.raw`
import base64, io, json, os, sys
from curl_cffi import Curl, CurlInfo, CurlOpt
url = sys.argv[1]
out_file = sys.argv[2]
c = Curl()
c.setopt(CurlOpt.URL, url.encode())
c.setopt(CurlOpt.CUSTOMREQUEST, os.environ.get("APK_METHOD", "GET").encode())
c.setopt(CurlOpt.IMPERSONATE, os.environ.get("APK_IMPERSONATE", "chrome136").encode())
c.setopt(CurlOpt.TIMEOUT, int(os.environ.get("APK_TIMEOUT", "30")))
c.setopt(CurlOpt.ACCEPT_ENCODING, b"")
headers = json.loads(os.environ.get("APK_HEADERS", "{}"))
c.setopt(CurlOpt.HTTPHEADER, [
    f"{k}: {value}".encode()
    for k, values in headers.items()
    for value in (values if isinstance(values, list) else [values])
])
body_b64 = os.environ.get("APK_BODY_B64", "")
if body_b64:
    body = base64.b64decode(body_b64)
    c.setopt(CurlOpt.POSTFIELDS, body)
    try:
        c.setopt(CurlOpt.POSTFIELDSIZE, len(body))
    except Exception:
        pass
resolve = json.loads(os.environ.get("APK_RESOLVE", "[]"))
if resolve:
    c.setopt(CurlOpt.RESOLVE, [x.encode() for x in resolve])
proxy = os.environ.get("APK_PROXY")
if proxy:
    c.setopt(CurlOpt.PROXY, proxy.encode())
buf = io.BytesIO()
res_headers = {}
def on_header(line):
    try:
        text = (line if isinstance(line, bytes) else str(line).encode()).decode("utf-8", "ignore").strip()
    except Exception:
        return 0
    if ":" in text:
        k, v = text.split(":", 1)
        k = k.strip().lower()
        if k and k not in res_headers:
            res_headers[k] = v.strip()
    return 0
try:
    c.setopt(CurlOpt.HEADERFUNCTION, on_header)
except Exception:
    pass
c.setopt(CurlOpt.WRITEFUNCTION, buf.write)
c.perform()
with open(out_file, "wb") as f:
    f.write(buf.getvalue())
print(json.dumps({"status": int(c.getinfo(CurlInfo.RESPONSE_CODE)), "headers": res_headers}))
`;

function resolveEntries(host: string, ips: string[]): string[] {
  return ips.map((ip) => `${host}:443:${ip}`);
}

const TRANSPORT_RETRIES = 2;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function mobileRequest(
  url: string,
  options: MobileTransportOptions = {},
): Promise<MobileTransportResponse> {
  // curl_cffi through this network intermittently fails a single TLS
  // handshake with `curl: (35) ... OPENSSL_internal:invalid library`, and the
  // next attempt on the same host/IP almost always succeeds. Retry transport
  // failures (never HTTP status errors) a few times with a short backoff so an
  // occasional link glitch doesn't abort a whole workflow.
  const attempts = TRANSPORT_RETRIES + 1;
  let lastError: Error | undefined;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await mobileRequestOnce(url, options);
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt === attempts - 1) break;
      await sleep(400 * (attempt + 1) + Math.floor(Math.random() * 300));
    }
  }
  throw lastError ?? new Error("Mobile API request failed");
}

/**
 * Plain-Node transport used when the curl_cffi backend is unavailable (python
 * missing, curl_cffi not installed, or the interpreter crashed). The mobile API
 * does not require a browser TLS fingerprint — the signed `Ual-Access-*` headers
 * are what it validates — so undici carries the same signed request fine. This
 * is what keeps `search`/`info`/`versions`/`download` working for a user who
 * installed only the plugin.
 */
async function mobileRequestViaNode(
  url: string,
  options: MobileTransportOptions,
): Promise<MobileTransportResponse> {
  const { fetch, ProxyAgent } = await import("undici");
  const body = options.body === undefined
    ? undefined
    : Buffer.isBuffer(options.body)
      ? options.body
      : Buffer.from(options.body, "utf8");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeout ?? 30000);
  try {
    const resp = await fetch(url, {
      method: (options.method ?? "GET").toUpperCase(),
      headers: options.headers as Record<string, string>,
      body: body as never,
      dispatcher: options.proxy ? new ProxyAgent(options.proxy) : undefined,
      signal: controller.signal,
      redirect: "follow",
    });
    const headers: Record<string, string> = {};
    resp.headers.forEach((value, key) => { headers[key.toLowerCase()] = value; });
    return { status: resp.status, headers, body: Buffer.from(await resp.arrayBuffer()) };
  } finally {
    clearTimeout(timer);
  }
}

/** Is the failure a "no curl_cffi / no python" environment problem? */
function isBackendUnavailable(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return /ModuleNotFoundError|No module named curl_cffi|ENOENT|spawn python|python3:.*not found|invalid library/i.test(message);
}

async function mobileRequestOnce(
  url: string,
  options: MobileTransportOptions = {},
): Promise<MobileTransportResponse> {
  // The curl_cffi path below is the default. If the backend is missing entirely,
  // fall through to plain undici rather than failing every command.
  try {
    return await mobileRequestViaCurlCffi(url, options);
  } catch (err) {
    if (!isBackendUnavailable(err)) throw err;
    return mobileRequestViaNode(url, options);
  }
}

async function mobileRequestViaCurlCffi(
  url: string,
  options: MobileTransportOptions = {},
): Promise<MobileTransportResponse> {
  const dir = mkdtempSync(join(tmpdir(), "apkpure-mobile-"));
  const output = join(dir, "response.bin");
  try {
    const body = options.body === undefined
      ? undefined
      : Buffer.isBuffer(options.body)
        ? options.body
        : Buffer.from(options.body, "utf8");
    const env = {
      ...process.env,
      APK_HEADERS: JSON.stringify(options.headers ?? {}),
      APK_IMPERSONATE: process.env.APKPURE_IMPERSONATE_TARGET || "chrome136",
      APK_METHOD: (options.method ?? "GET").toUpperCase(),
      APK_TIMEOUT: String(Math.ceil((options.timeout ?? 30000) / 1000)),
      APK_RESOLVE: JSON.stringify(options.resolve ?? []),
      APK_BODY_B64: body?.toString("base64") ?? "",
      ...(options.proxy ? { APK_PROXY: options.proxy } : {}),
    };
    const { stdout } = await execFileP("python3", ["-c", PYTHON, url, output], {
      env,
      timeout: (options.timeout ?? 30000) + 5000,
      maxBuffer: 1024 * 1024,
    });
    const meta = JSON.parse(stdout.trim()) as {
      status: number;
      headers?: Record<string, string>;
    };
    return {
      status: meta.status,
      headers: meta.headers ?? {},
      body: readFileSync(output),
    };
  } catch (err) {
    const e = err as { stderr?: string | Buffer; message?: string };
    const detail = e.stderr?.toString().trim().split(/\r?\n/).pop() || e.message || "unknown error";
    throw new Error(`Mobile API request failed: ${detail}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export { resolveEntries };
