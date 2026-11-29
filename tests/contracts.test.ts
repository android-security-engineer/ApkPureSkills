import { describe, test, expect, beforeAll } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Point telemetry at a throwaway dir before the module reads APKPURE_STATE_DIR.
beforeAll(() => {
  process.env.APKPURE_STATE_DIR = mkdtempSync(join(tmpdir(), "apkpure-contracts-"));
});
import {
  evaluateContract,
  diffReports,
  recordDrift,
  takePendingDrift,
  peekPendingDrift,
  type ContractReport,
} from "../src/core/contracts.js";

const HEADERS = {
  server: "cloudflare",
  "trpc-ret": "0",
  "ual-trace-id": "abc123",
  "content-type": "application/json",
};

describe("evaluateContract", () => {
  test("ok when all required paths exist", () => {
    const check = evaluateContract({
      name: "info",
      path: "GET /v3/get_app_detail",
      httpStatus: 200,
      headers: HEADERS,
      body: {
        app_detail: {
          package_name: "com.x",
          version_name: "1.0",
          asset: { url: "https://dl" },
        },
      },
      required: ["app_detail", "app_detail.package_name", "app_detail.asset.url"],
    });
    expect(check.status).toBe("ok");
    expect(check.missing).toEqual([]);
    expect(check.signals.server).toBe("cloudflare");
    expect(check.signals["ual-trace-id"]).toBe("abc123");
  });

  test("drift when a required field is renamed/absent", () => {
    const check = evaluateContract({
      name: "info",
      path: "GET /v3/get_app_detail",
      httpStatus: 200,
      headers: HEADERS,
      body: { app_detail: { package_name: "com.x", asset: { url: "https://dl" } } },
      required: ["app_detail.version_name"],
    });
    expect(check.status).toBe("drift");
    expect(check.missing).toEqual(["app_detail.version_name"]);
  });

  test("error when HTTP status is non-2xx, preserving backend signal", () => {
    const check = evaluateContract({
      name: "info",
      path: "GET /v3/get_app_detail",
      httpStatus: 555,
      headers: { ...HEADERS, "trpc-error-msg": "not allow request this interface" },
      body: { retcode: -1 },
      required: ["app_detail"],
    });
    expect(check.status).toBe("error");
    expect(check.signals["trpc-error-msg"]).toContain("not allow");
  });

  test("missing when body is empty on a 2xx", () => {
    const check = evaluateContract({
      name: "trending",
      path: "GET /v3/get_top",
      httpStatus: 200,
      headers: {},
      body: {},
      required: ["data"],
    });
    expect(check.status).toBe("missing");
  });

  test("array segments: index, named key, and empty array", () => {
    const body = { data: [{ data: [{ app_info: { package_name: "a" } }] }] };
    expect(
      evaluateContract({
        name: "s",
        path: "p",
        httpStatus: 200,
        headers: {},
        body,
        required: ["data.0.data"],
      }).status
    ).toBe("ok");
    expect(
      evaluateContract({
        name: "s",
        path: "p",
        httpStatus: 200,
        headers: {},
        body,
        required: ["data.app_info.package_name"],
      }).status
    ).toBe("ok");
    expect(
      evaluateContract({
        name: "s",
        path: "p",
        httpStatus: 200,
        headers: {},
        body: { data: [] },
        required: ["data.0.data"],
      }).status
    ).toBe("drift");
  });
});

describe("diffReports", () => {
  const base = (status: ContractReport["checks"][number]["status"]): ContractReport => ({
    generatedAt: "t",
    version: "1",
    ok: status === "ok",
    regressions: [],
    checks: [
      {
        name: "info",
        path: "GET /v3/get_app_detail",
        httpStatus: 200,
        status,
        missing: status === "drift" ? ["app_detail.version_name"] : [],
        signals: {},
      },
    ],
  });

  test("no diff against a missing baseline", () => {
    expect(diffReports(null, base("drift"), new Map())).toEqual([]);
  });

  test("flags ok -> drift as a regression on the lost field", () => {
    const regressions = diffReports(base("ok"), base("drift"), new Map());
    expect(regressions).toEqual([
      { check: "info", path: "GET /v3/get_app_detail", field: "app_detail.version_name" },
    ]);
  });

  test("flags ok -> error as a regression on every required field", () => {
    const current = base("error");
    current.checks[0].missing = [];
    const regressions = diffReports(
      base("ok"),
      current,
      new Map([["info", ["app_detail", "app_detail.asset.url"]]]),
    );
    expect(regressions.map((r) => r.field)).toEqual([
      "app_detail",
      "app_detail.asset.url",
    ]);
  });
});

describe("runtime drift buffer", () => {
  test("accumulates, peeks without clearing, takes and clears", () => {
    takePendingDrift(); // reset from prior tests
    recordDrift("versions", "GET /v3/get_app_his_version", "version_list");
    recordDrift("versions", "GET /v3/get_app_his_version", "version_list");
    recordDrift("info", "GET /v3/get_app_detail", "app_detail.asset.url");
    expect(peekPendingDrift()).toHaveLength(2);
    const taken = takePendingDrift();
    expect(taken).toHaveLength(2);
    expect(peekPendingDrift()).toHaveLength(0);
  });
});

describe("persisted drift log", () => {
  test("one-off misses are transient, recurring ones surface", async () => {
    const { readRecurringDrift, driftLogPath } = await import("../src/core/contracts.js");
    const { unlinkSync, existsSync } = await import("node:fs");
    const path = driftLogPath();
    if (existsSync(path)) unlinkSync(path);

    recordDrift("versions", "GET /v3/get_app_his_version", "version_list");
    // Single observation (count 1) must not count as drift.
    expect(readRecurringDrift()).toEqual([]);

    recordDrift("versions", "GET /v3/get_app_his_version", "version_list");
    recordDrift("versions", "GET /v3/get_app_his_version", "version_list");
    const recurring = readRecurringDrift();
    expect(recurring).toHaveLength(1);
    expect(recurring[0]).toMatchObject({
      check: "versions",
      field: "version_list",
      count: 3,
    });

    if (existsSync(path)) unlinkSync(path);
  });
});
