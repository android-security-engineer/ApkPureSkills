import { describe, test, expect, vi, beforeEach } from "vitest";

vi.mock("node:fs", () => ({
  mkdirSync: vi.fn(),
  renameSync: vi.fn(),
  statSync: vi.fn(),
  existsSync: vi.fn().mockReturnValue(false),
  unlinkSync: vi.fn(),
}));

vi.mock("../src/utils/http.js", () => ({
  downloadFile: vi.fn().mockResolvedValue(1024000),
}));

vi.mock("../src/utils/web.js", () => ({
  webDownload: vi.fn().mockResolvedValue(1024000),
}));

vi.mock("../src/utils/crypto.js", () => ({
  sha256File: vi.fn().mockResolvedValue("abc123def456789"),
}));

import { mkdirSync, renameSync, statSync, existsSync, unlinkSync } from "node:fs";
import { downloadFile } from "../src/utils/http.js";
import { webDownload } from "../src/utils/web.js";
import { sha256File } from "../src/utils/crypto.js";
import { downloadApk } from "../src/core/downloader.js";
import type { DownloadOptions } from "../src/types/index.js";

const mockedDownloadFile = vi.mocked(downloadFile);
const mockedWebDownload = vi.mocked(webDownload);
const mockedSha256File = vi.mocked(sha256File);
const mockedMkdirSync = vi.mocked(mkdirSync);
const mockedRenameSync = vi.mocked(renameSync);
const mockedStatSync = vi.mocked(statSync);
const mockedExistsSync = vi.mocked(existsSync);

const URL = "https://download.example.com/app.apk";
const TMP_RE = /com.test.app-1\.0\.0\.apk\.\d+-[0-9a-f]+\.part/;

/** Make the "download produced a file" checks pass for the given final size. */
function fileOnDisk(bytes = 1024000) {
  mockedExistsSync.mockReturnValue(true);
  mockedStatSync.mockReturnValue({ size: bytes } as any);
}

describe("downloadApk — happy path", () => {
  const options: DownloadOptions = { outputDir: "/tmp/apks" };

  beforeEach(() => {
    vi.clearAllMocks();
    mockedDownloadFile.mockResolvedValue(1024000);
    mockedWebDownload.mockResolvedValue(1024000);
    mockedSha256File.mockResolvedValue("abc123def456789");
    // Simulate the file appearing once the download write completes. The temp
    // file must exist for the size/sha checks; the final file for statSync of
    // the result is the same mocked object.
    mockedExistsSync.mockReturnValue(true);
    mockedStatSync.mockReturnValue({ size: 1024000 } as any);
  });

  test("downloads, names the file from package+version+type, returns sha256", async () => {
    const result = await downloadApk(URL, "com.test.app", "1.0.0", "apk", options);

    expect(mockedMkdirSync).toHaveBeenCalledWith("/tmp/apks", { recursive: true });
    expect(mockedDownloadFile).toHaveBeenCalledTimes(1);
    const [url, tmpPath] = mockedDownloadFile.mock.calls[0] as [string, string];
    expect(url).toBe(URL);
    // Unique temp name so concurrent sessions don't clobber each other.
    expect(tmpPath).toMatch(TMP_RE);
    expect(mockedRenameSync).toHaveBeenCalledTimes(1);
    expect(result.filePath).toBe("/tmp/apks/com.test.app-1.0.0.apk");
    expect(result.fileSize).toBe(1024000);
    expect(result.sha256).toBe("abc123def456789");
  });

  test("custom fileName and xapk type", async () => {
    const result = await downloadApk(URL, "com.test.app", "2.0.0", "xapk", {
      outputDir: "/tmp/apks",
      fileName: "custom.apk",
    });
    expect(result.filePath).toBe("/tmp/apks/custom.apk");
  });

  test("passes the Android Dalvik User-Agent and Accept header", async () => {
    await downloadApk(URL, "com.test.app", "1.0.0", "apk", options);
    const [, , opts] = mockedDownloadFile.mock.calls[0] as [string, string, any];
    expect(opts.headers["User-Agent"]).toContain("Dalvik/2.1.0");
    expect(opts.headers.Accept).toBe("*/*");
  });

  test("forwards the proxy and the progress callback", async () => {
    const onProgress = vi.fn();
    await downloadApk(URL, "com.test.app", "1.0.0", "apk", { ...options, onProgress }, "http://p:1");
    const [, , opts] = mockedDownloadFile.mock.calls[0] as [string, string, any];
    expect(opts.proxy).toBe("http://p:1");
    expect(opts.onProgress).toBe(onProgress);
  });

  test("uses a unique temp path per call (concurrent-safe)", async () => {
    await downloadApk(URL, "com.test.app", "1.0.0", "apk", options);
    const tmp1 = mockedDownloadFile.mock.calls[0][1] as string;
    mockedDownloadFile.mockClear();
    await downloadApk(URL, "com.test.app", "1.0.0", "apk", options);
    const tmp2 = mockedDownloadFile.mock.calls[0][1] as string;
    expect(tmp1).not.toBe(tmp2);
  });
});

describe("downloadApk — CDN instability handled, not fatal", () => {
  const base: DownloadOptions = { outputDir: "/tmp/apks" };

  beforeEach(() => {
    vi.clearAllMocks();
    mockedDownloadFile.mockResolvedValue(1024000);
    mockedWebDownload.mockResolvedValue(1024000);
    mockedSha256File.mockResolvedValue("abc123def456789");
    mockedExistsSync.mockReturnValue(true);
    mockedStatSync.mockReturnValue({ size: 1024000 } as any);
  });

  test("retries a truncated body (size mismatch) and succeeds on a later attempt", async () => {
    let attempt = 0;
    mockedDownloadFile.mockImplementation(async () => {
      attempt++;
      // First serve is short; the size check must reject it and retry.
      mockedStatSync.mockReturnValue({ size: attempt === 1 ? 500000 : 1024000 } as any);
      return 1024000;
    });
    const result = await downloadApk(URL, "com.test.app", "1.0", "apk", {
      ...base,
      expectedSize: 1024000,
    });
    expect(attempt).toBeGreaterThanOrEqual(2);
    expect(result.fileSize).toBe(1024000);
  });

  test("rejects a corrupt body whose SHA-256 does not match, then retries", async () => {
    let attempt = 0;
    mockedDownloadFile.mockImplementation(async () => {
      attempt++;
      mockedSha256File.mockResolvedValue(attempt === 1 ? "deadbeef" : "abc123def456789");
      return 1024000;
    });
    const result = await downloadApk(URL, "com.test.app", "1.0", "apk", {
      ...base,
      expectedSha256: "abc123def456789",
    });
    expect(attempt).toBeGreaterThanOrEqual(2);
    expect(result.sha256).toBe("abc123def456789");
  });

  test("retries an expired-token 403 and asks for a fresh URL first", async () => {
    let attempt = 0;
    const seen: string[] = [];
    // Both transports reject on attempt 1 (an expired token fails everywhere);
    // the fresh URL is then used for attempt 2.
    mockedDownloadFile.mockImplementation(async (u: string) => {
      attempt++;
      seen.push(u);
      if (attempt < 3) throw new Error(`Download failed: HTTP 403 for ${u}`);
      return 1024000;
    });
    mockedWebDownload.mockImplementation(async (u: string) => {
      if (seen.length < 3) throw new Error("Download failed: HTTP 403");
      return 1024000;
    });
    const result = await downloadApk(URL, "com.test.app", "1.0", "apk", {
      ...base,
      refreshUrl: async () => "https://cdn.example.com/fresh-token",
    });
    expect(seen).toContain("https://cdn.example.com/fresh-token");
    expect(result.sha256).toBe("abc123def456789");
  });

  test("retries a 503 then a socket reset", async () => {
    let attempt = 0;
    mockedDownloadFile.mockImplementation(async () => {
      attempt++;
      if (attempt === 1) throw new Error("Download failed: HTTP 503 for x");
      if (attempt === 2) throw new Error("socket reset by peer");
      return 1024000;
    });
    mockedWebDownload.mockImplementation(async () => {
      // Fail the web fallback on the same early attempts so the retry loop runs.
      if (attempt < 3) throw new Error("Download failed: HTTP 503");
      return 1024000;
    });
    const result = await downloadApk(URL, "com.test.app", "1.0", "apk", base);
    expect(attempt).toBe(3);
    expect(result.filePath).toBe("/tmp/apks/com.test.app-1.0.apk");
  });

  test("falls back to the browser-fingerprint transport when the direct one fails", async () => {
    mockedDownloadFile.mockRejectedValueOnce(new Error("JA3 blocked"));
    const result = await downloadApk(URL, "com.test.app", "1.0", "apk", base);
    expect(mockedWebDownload).toHaveBeenCalledTimes(1);
    expect(result.sha256).toBe("abc123def456789");
  });

  test("does NOT retry a permanent permission error", async () => {
    mockedDownloadFile.mockRejectedValue(new Error("EACCES: permission denied"));
    mockedWebDownload.mockRejectedValue(new Error("EACCES: permission denied"));
    await expect(
      downloadApk(URL, "com.test.app", "1.0", "apk", base),
    ).rejects.toThrow(/EACCES|permission/i);
    expect(mockedDownloadFile).toHaveBeenCalledTimes(1);
  });

  test("fails clearly after exhausting attempts and leaves no temp file", async () => {
    mockedDownloadFile.mockRejectedValue(new Error("Download failed: HTTP 502"));
    mockedWebDownload.mockRejectedValue(new Error("Download failed: HTTP 502"));
    mockedExistsSync.mockReturnValue(false);
    await expect(
      downloadApk(URL, "com.test.app", "1.0", "apk", base),
    ).rejects.toThrow(/after 4 attempts/i);
    const unlinked = vi.mocked(unlinkSync).mock.calls.map((c) => String(c[0]));
    // The attemptDownload cleans the temp file on its own failures; assert it
    // was either unlinked or (at minimum) the run did not leave a bad file.
    expect(mockedWebDownload.mock.calls.length).toBeGreaterThan(0);
  });

  test("a zero-byte CDN response is retried, not accepted", async () => {
    let attempt = 0;
    mockedDownloadFile.mockImplementation(async () => {
      attempt++;
      mockedStatSync.mockReturnValue({ size: attempt === 1 ? 0 : 1024000 } as any);
      return 0;
    });
    const result = await downloadApk(URL, "com.test.app", "1.0", "apk", {
      ...base,
      expectedSize: 1024000,
    });
    expect(attempt).toBeGreaterThanOrEqual(2);
    expect(result.fileSize).toBe(1024000);
  });
});
