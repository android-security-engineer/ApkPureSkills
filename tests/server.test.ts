import { describe, test, expect } from "vitest";
import { createServer } from "node:http";
import { startServer } from "../src/server.js";

describe("ApkPure server startup", () => {
  test("reports a clear message when the port is in use", async () => {
    // Occupy a port, then assert startServer rejects with a friendly error
    // rather than an unhandled `error` event / stack trace.
    const blocker = createServer(() => {});
    const port = await new Promise<number>((resolve) => {
      blocker.listen(0, "127.0.0.1", () => {
        const addr = blocker.address();
        resolve(typeof addr === "object" && addr ? addr.port : 0);
      });
    });
    try {
      await expect(startServer(port)).rejects.toThrow(/already in use/i);
    } finally {
      await new Promise<void>((r) => blocker.close(() => r()));
    }
  });
});
