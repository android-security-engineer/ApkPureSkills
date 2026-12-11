import { mkdirSync, renameSync, statSync, unlinkSync, existsSync } from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { downloadFile } from "../utils/http.js";
import { webDownload } from "../utils/web.js";
import { sha256File } from "../utils/crypto.js";
import type { DownloadOptions, DownloadResult } from "../types/index.js";

const ANDROID_UA =
  "Dalvik/2.1.0 (Linux; U; Android 14; SM-G955F Build/AP2A.240805.005)";

/** The CDN answers a stale/unknown token (or a rate limit) with these. */
const RETRYABLE_HTTP = new Set([403, 404, 408, 425, 429, 500, 502, 503, 504]);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function clean(tmpPath: string): void {
  if (existsSync(tmpPath)) {
    try { unlinkSync(tmpPath); } catch { /* ignore */ }
  }
}

function isRetryable(err: unknown): boolean {
  const m = err instanceof Error ? err.message : String(err);
  // Permission / no-space errors are permanent; everything else a CDN can throw
  // (expired token, error page, truncation, socket reset) is worth retrying.
  if (/EACCES|ENOSPC|EISDIR/.test(m)) return false;
  const status = Number(m.match(/Download failed: HTTP (\d{3})/)?.[1] ?? 0);
  if (status) return RETRYABLE_HTTP.has(status);
  return true;
}

/**
 * Download one attempt and verify the finished file against the API's declared
 * size and SHA-256. A CDN that serves a truncated body (content-length lies) or
 * a corrupt-but-full-length file is rejected here, not silently accepted.
 */
async function attemptDownload(
  url: string,
  tmpPath: string,
  proxy: string,
  options: DownloadOptions,
): Promise<void> {
  try {
    await downloadFile(url, tmpPath, {
      headers: { "User-Agent": ANDROID_UA, Accept: "*/*" },
      proxy,
      onProgress: options.onProgress,
    });
  } catch (err) {
    clean(tmpPath);
    // The plain-Node transport can hit a JA3 gate on some CDNs; retry with the
    // browser-fingerprint transport before giving up on this attempt.
    try {
      await webDownload(url, tmpPath, {
        headers: { "User-Agent": ANDROID_UA, Accept: "*/*" },
        proxy,
        onProgress: options.onProgress,
      });
    } catch (webErr) {
      clean(tmpPath);
      const direct = err instanceof Error ? err.message : String(err);
      const web = webErr instanceof Error ? webErr.message : String(webErr);
      throw new Error(direct && direct !== web ? `${web} (direct: ${direct})` : web);
    }
  }

  if (!existsSync(tmpPath)) throw new Error("Download produced no file");
  const size = statSync(tmpPath).size;
  if (options.expectedSize && size !== options.expectedSize) {
    clean(tmpPath);
    throw new Error(
      `Size mismatch: got ${size} bytes, expected ${options.expectedSize}`,
    );
  }
  if (options.expectedSha256) {
    const actual = await sha256File(tmpPath);
    if (actual.toLowerCase() !== options.expectedSha256.toLowerCase()) {
      clean(tmpPath);
      throw new Error(
        `SHA-256 mismatch: got ${actual}, expected ${options.expectedSha256}`,
      );
    }
  }
}

export async function downloadApk(
  url: string,
  packageName: string,
  version: string,
  fileType: string,
  options: DownloadOptions,
  proxy = "",
): Promise<DownloadResult> {
  mkdirSync(options.outputDir, { recursive: true });
  const fileName =
    options.fileName ?? `${packageName}-${version}.${fileType}`;
  const filePath = join(options.outputDir, fileName);
  // Per-process temp name: several agent sessions routinely download the same
  // package into the same directory; a shared `.part` made them delete and
  // rename each other's temp files (rename ENOENT / corrupt bytes).
  const tmpPath = `${filePath}.${process.pid}-${randomBytes(4).toString("hex")}.part`;

  const maxAttempts = 4;
  let currentUrl = url;
  let lastError: unknown;

  try {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        await attemptDownload(currentUrl, tmpPath, proxy, options);
        // Publishing the finished file is a last-writer-wins rename, which is
        // atomic: concurrent downloads produce independent temps and one wins
        // the final name, never a half-written file.
        publish(tmpPath, filePath);
        const sha256 = await sha256File(filePath);
        const stat = statSync(filePath);
        return {
          filePath,
          packageName,
          version,
          fileType,
          fileSize: stat.size,
          sha256,
        };
      } catch (err) {
        lastError = err;
        clean(tmpPath);
        if (attempt === maxAttempts || !isRetryable(err)) break;
        // Back off (0.6s, 2.4s, 5.4s) and, for an expired URL, re-fetch a fresh
        // signed link — the same expired URL would just fail again.
        await sleep(600 * attempt * attempt);
        const fresh = await options.refreshUrl?.().catch(() => undefined);
        if (fresh && fresh !== currentUrl) currentUrl = fresh;
      }
    }
  } finally {
    clean(tmpPath);
  }

  const reason = lastError instanceof Error ? lastError.message : String(lastError);
  throw new Error(
    `Download failed after ${maxAttempts} attempts for "${packageName}": ${reason}`,
  );
}

/** Move a completed temp file to its final name, tolerating existing targets. */
function publish(tmpPath: string, filePath: string): void {
  try {
    renameSync(tmpPath, filePath);
    return;
  } catch (err) {
    if (process.platform !== "win32") throw err;
    // Windows refuses to rename over an existing file.
    try { unlinkSync(filePath); } catch { /* ignore */ }
    renameSync(tmpPath, filePath);
  }
}
