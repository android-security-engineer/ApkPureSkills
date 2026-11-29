import { mkdirSync, renameSync, statSync, unlinkSync, existsSync } from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { downloadFile } from "../utils/http.js";
import { webDownload } from "../utils/web.js";
import { sha256File } from "../utils/crypto.js";
import type { DownloadOptions, DownloadResult } from "../types/index.js";

const ANDROID_UA =
  "Dalvik/2.1.0 (Linux; U; Android 14; SM-G955F Build/AP2A.240805.005)";

/** Fetch with progress, retrying transient failures, then fall back to the
 * impersonation transport. A partial write is always cleaned up before retry so
 * a resumed `.part` never mixes bytes from two attempts. */
async function fetchApkFile(
  url: string,
  tmpPath: string,
  proxy: string,
  onProgress?: (d: number, t: number) => void
): Promise<void> {
  const clean = () => { if (existsSync(tmpPath)) { try { unlinkSync(tmpPath); } catch { /* ignore */ } } };

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await downloadFile(url, tmpPath, {
        headers: { "User-Agent": ANDROID_UA, Accept: "*/*" },
        proxy,
        onProgress,
      });
      return;
    } catch (err) {
      lastError = err;
      clean();
      if (attempt === 0) await new Promise((r) => setTimeout(r, 800));
    }
  }

  // Plain Node fetch failed twice (expired token, CDN hiccup, or a JA3 gate);
  // try the browser-fingerprint transport with its own retry before surfacing
  // the error. Four attempts total, so a single transient CDN reset on an
  // otherwise-good link does not fail the download.
  let webError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await webDownload(url, tmpPath, {
        headers: { "User-Agent": ANDROID_UA, Accept: "*/*" },
        proxy,
        onProgress,
      });
      return;
    } catch (err) {
      webError = err;
      clean();
      if (attempt === 0) await new Promise((r) => setTimeout(r, 1200));
    }
  }

  const reason = webError instanceof Error ? webError.message : String(webError);
  const prior = lastError instanceof Error ? lastError.message : "";
  throw new Error(
    prior && prior !== reason ? `${reason} (direct attempt: ${prior})` : reason
  );
}

export async function downloadApk(
  url: string,
  packageName: string,
  version: string,
  fileType: string,
  options: DownloadOptions,
  proxy = ""
): Promise<DownloadResult> {
  mkdirSync(options.outputDir, { recursive: true });
  const fileName =
    options.fileName ?? `${packageName}-${version}.${fileType}`;
  const filePath = join(options.outputDir, fileName);
  // A per-process temp name. Several agent sessions routinely download the same
  // package into the same directory at once; a shared `<file>.part` made them
  // delete and rename each other's temp files (rename ENOENT / corrupt bytes).
  const tmpPath = `${filePath}.${process.pid}-${randomBytes(4).toString("hex")}.part`;

  try {
    await fetchApkFile(url, tmpPath, proxy, options.onProgress);

    // Publishing the finished file is a last-writer-wins rename, which is
    // atomic: concurrent downloads produce independent temps and one wins the
    // final name, never a half-written file. On Windows rename-over-existing
    // throws, so unlink first there.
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
  } finally {
    if (existsSync(tmpPath)) {
      try { unlinkSync(tmpPath); } catch { /* ignore */ }
    }
  }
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
