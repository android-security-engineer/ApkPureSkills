import { describe, test, expect, vi, beforeEach } from "vitest";

// These tests exercise the *fallback* inside mobileRequest: when the curl_cffi
// backend (python) is unavailable, the request must still go out over plain
// undici so a user without python is not left with a broken tool.

const execFileMock = vi.fn();
vi.mock("node:child_process", () => ({
  execFile: (...args: unknown[]) => execFileMock(...args),
}));

const fetchMock = vi.fn();
vi.mock("undici", () => ({
  fetch: (...args: unknown[]) => fetchMock(...args),
  ProxyAgent: class {
    constructor(public url: string) {}
  },
}));

import { mobileRequest } from "../src/client/mobile-transport.js";

/** Make execFile fail the way a missing python/curl_cffi does. */
function failExec(stderr: string) {
  execFileMock.mockImplementation(
    (_cmd: string, _args: string[], _opts: unknown, cb: (e: unknown) => void) => {
      const err = new Error("Command failed") as Error & { stderr: string };
      err.stderr = stderr;
      cb(err);
    },
  );
}

function okFetch(status: number, bodyText: string) {
  fetchMock.mockResolvedValue({
    status,
    headers: new Map([["content-type", "application/json"]]),
    arrayBuffer: async () => new TextEncoder().encode(bodyText),
  });
}

describe("mobileRequest fallback", () => {
  beforeEach(() => {
    execFileMock.mockReset();
    fetchMock.mockReset();
  });

  test("falls back to undici when curl_cffi is missing", async () => {
    failExec("ModuleNotFoundError: No module named 'curl_cffi'");
    okFetch(200, '{"retcode":0,"app_detail":{"title":"X"}}');

    const res = await mobileRequest("https://hyapi.pureapk.com/v3/get_app_detail?package_name=x&hl=en-US", {
      method: "GET",
      headers: { "Ual-Access-Signature": "", "User-Agent": "Dalvik/2.1.0" },
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(200);
    expect(JSON.parse(res.body.toString()).app_detail.title).toBe("X");
    // The signed headers must be forwarded, not dropped.
    const [, init] = fetchMock.mock.calls[0] as [string, { headers: Record<string, string> }];
    expect(init.headers["User-Agent"]).toBe("Dalvik/2.1.0");
  });

  test("falls back when python itself is not found", async () => {
    failExec("python3: command not found");
    okFetch(200, "[]");
    const res = await mobileRequest("https://hyapi.pureapk.com/v3/get_top", { method: "GET" });
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("does NOT fall back for a real HTTP error path (only backend absence)", async () => {
    // A genuine TLS failure should surface, not be silently retried via Node
    // when the backend exists — otherwise a certificate/proxy problem is masked.
    failExec("curl: (60) SSL certificate problem");
    await expect(
      mobileRequest("https://hyapi.pureapk.com/v3/get_top", { method: "GET" }),
    ).rejects.toThrow(/Mobile API request failed/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("forwards the proxy into the undici dispatcher", async () => {
    failExec("No module named curl_cffi");
    okFetch(200, "[]");
    await mobileRequest("https://hyapi.pureapk.com/v3/get_top", {
      method: "GET",
      proxy: "http://127.0.0.1:7890",
    });
    const [, init] = fetchMock.mock.calls[0] as [string, { dispatcher?: unknown }];
    expect(init.dispatcher).toBeTruthy();
  });
});
