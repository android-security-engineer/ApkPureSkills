import { describe, test, expect, vi, beforeEach } from "vitest";

const fetchMock = vi.fn();
vi.mock("undici", () => ({ fetch: (...a: unknown[]) => fetchMock(...a) }));

import { resolveViaDoh } from "../src/utils/resolve.js";

function dohResponse(answer: unknown) {
  fetchMock.mockImplementation(async () => ({ ok: true, json: async () => ({ Answer: answer }) }));
}

describe("resolveViaDoh", () => {
  beforeEach(() => { fetchMock.mockReset(); });

  test("returns A-record IPs only", async () => {
    dohResponse([
      { type: 1, data: "104.20.24.85" },
      { type: 1, data: "172.66.150.6" },
      { type: 1, data: "not-an-ip" },
    ]);
    expect(await resolveViaDoh("hyapi.pureapk.com")).toEqual(["104.20.24.85", "172.66.150.6"]);
  });

  test("returns [] on an empty answer and never throws", async () => {
    dohResponse([]);
    expect(await resolveViaDoh("x")).toEqual([]);
  });

  test("returns [] when the resolver call fails", async () => {
    fetchMock.mockImplementation(() => { throw new Error("network down"); });
    expect(await resolveViaDoh("x")).toEqual([]);
  });

  test("returns [] on a non-2xx response", async () => {
    fetchMock.mockImplementation(async () => ({ ok: false, status: 500, json: async () => ({}) }));
    expect(await resolveViaDoh("x")).toEqual([]);
  });
});
