import { mkdirSync, renameSync, statSync, unlinkSync, existsSync } from "node:fs";
import { join } from "node:path";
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
  // try the browser-fingerprint transport once before surfacing the error.
  try {
    await webDownload(url, tmpPath, {
      headers: { "User-Agent": ANDROID_UA, Accept: "*/*" },
      proxy,
      onProgress,
    });
    return;
  } catch (err) {
    clean();
    const reason = err instanceof Error ? err.message : String(err);
    const prior = lastError instanceof Error ? lastError.message : "";
    throw new Error(
      prior && prior !== reason ? `${reason} (direct attempt: ${prior})` : reason
    );
  }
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
  const tmpPath = filePath + ".part";

  await fetchApkFile(url, tmpPath, proxy, options.onProgress);

  renameSync(tmpPath, filePath);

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
}
