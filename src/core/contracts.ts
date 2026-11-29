/**
 * Protocol contract probing and drift reporting.
 *
 * This tool speaks undocumented APKPure endpoints. Their response shapes are
 * the real "protocol": when a field is renamed, a wrapper added, a route starts
 * returning 555, or a new required header appears, our parsers break —
 * usually silently, by producing empty arrays or zeroed fields instead of an
 * error. `doctor` alone answers "is it up right now"; this module answers
 * "is the shape still what our parsers assume, and when did it change".
 *
 * Two entry points:
 *   - `probeContracts()` hits each core route and reports acquired fields vs
 *     the fields our parser requires, plus error bodies and backend protocol
 *     signals (`Trpc-Ret`, `Ual-Trace-Id`, `Server`).
 *   - `readLastReport()` / `writeLastReport()` persist the last report so the
 *     next run can show a diff ("these fields stopped appearing").
 *
 * The checks are pure functions over response JSON so they can be unit-tested
 * without network access; the live probe is a thin wrapper around them.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { MobileClient } from "../client/mobile-client.js";

export type ContractStatus = "ok" | "drift" | "missing" | "error";

export interface ContractCheck {
  name: string;
  path: string;
  /** HTTP status of the live response (0 when the request itself failed). */
  httpStatus: number;
  status: ContractStatus;
  /** Fields the SDK depends on that did not appear in the response. */
  missing: string[];
  /** Backend protocol signals (e.g. Trpc-Ret, Trpc-Error-Msg, Server). */
  signals: Record<string, string>;
  /** Truncated response body when the request failed or returned no data. */
  error?: string;
}

export interface DriftEntry {
  check: string;
  path: string;
  field: string;
}

export interface ContractReport {
  /** ISO timestamp of when the probe ran. */
  generatedAt: string;
  /** SDK version at the time. */
  version: string;
  checks: ContractCheck[];
  /** Fields that were present last run but missing now (only on --record runs). */
  regressions: DriftEntry[];
  ok: boolean;
}

// Override with APKPURE_STATE_DIR so tests (and sandboxes) never write into the
// real ~/.apkpure — a polluted drift log would trip `contracts` on a healthy API.
// Resolved lazily so a test can set APKPURE_STATE_DIR after import (and so a
// sandbox can redirect at runtime) without needing a separate module instance.
function stateDir(): string {
  return process.env.APKPURE_STATE_DIR?.trim() || join(homedir(), ".apkpure");
}
function reportPathInternal(): string {
  return join(stateDir(), "contract-report.json");
}
function driftLogPathInternal(): string {
  return join(stateDir(), "drift-events.jsonl");
}

/** Paths a field lives at in an object tree, stopping at arrays. */
export type JsonRecord = Record<string, unknown>;

export function asRecord(value: unknown): JsonRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonRecord)
    : null;
}

/** Depth-first search for `key` in an array tree; returns its first value. */
function findInArray(items: unknown[], key: string): unknown {
  for (const item of items) {
    const rec = asRecord(item);
    if (!rec) continue;
    if (key in rec) return rec[key];
    for (const child of Object.values(rec)) {
      if (Array.isArray(child)) {
        const hit = findInArray(child, key);
        if (hit !== undefined) return hit;
      }
    }
  }
  return undefined;
}

function hasPath(root: unknown, dotted: string): boolean {
  let cur: unknown = root;
  for (const key of dotted.split(".")) {
    if (Array.isArray(cur)) {
      // Numeric segment = explicit index; the first element is non-empty for
      // `data.0`-style checks.
      if (/^\d+$/.test(key)) {
        const idx = Number(key);
        if (idx >= cur.length) return false;
        cur = cur[idx];
        continue;
      }
      // Named segment on an array: satisfied when any element has it, or any
      // element (recursively) contains it — search feeds nest cards by rank.
      if (cur.length === 0) return false;
      const found = findInArray(cur, key);
      if (found === undefined) return false;
      cur = found;
      continue;
    }
    const rec = asRecord(cur);
    if (!rec || !(key in rec)) return false;
    cur = rec[key];
  }
  return true;
}

function pickSignals(headers: Record<string, string>): Record<string, string> {
  const wanted = [
    "server",
    "trpc-ret",
    "trpc-func-ret",
    "trpc-error-msg",
    "ual-trace-id",
    "cf-ray",
    "content-type",
    "projecta-ipcountry",
  ];
  const out: Record<string, string> = {};
  for (const key of wanted) {
    const value = headers[key];
    if (value) out[key] = value.slice(0, 120);
  }
  return out;
}

export interface ContractProbeInput {
  name: string;
  path: string;
  httpStatus: number;
  headers: Record<string, string>;
  body: unknown;
  /** Dotted paths the SDK needs; status is "drift" when any are absent. */
  required: string[];
}

export function evaluateContract(
  input: ContractProbeInput,
): ContractCheck {
  const { name, path, httpStatus, headers, body, required } = input;
  const record = asRecord(body) as JsonRecord | null;
  const missing = required.filter((dotted) => !hasPath(record, dotted));
  const nonEmpty = record !== null && Object.keys(record).length > 0;

  let status: ContractStatus;
  if (httpStatus < 200 || httpStatus >= 300) status = "error";
  else if (!nonEmpty) status = "missing";
  else if (missing.length) status = "drift";
  else status = "ok";

  // Only surface a body for hard failures / missing payloads; a field-level
  // drift is already described by `missing`, and a large body buries it.
  const bodyText = JSON.stringify(body ?? null);
  const errorText =
    status === "error" || status === "missing"
      ? bodyText.length > 300
        ? bodyText.slice(0, 300) + "…"
        : bodyText
      : undefined;

  return {
    name,
    path,
    httpStatus,
    status,
    missing,
    signals: pickSignals(headers),
    ...(errorText !== undefined ? { error: errorText } : {}),
  };
}

/**
 * In-memory drift buffer populated by the SDK's own parsers when a required
 * field goes missing mid-run. It is flushed into the persisted report by
 * `contracts` and surfaced by `doctor`, so silent degradation (empty versions,
 * a package with no download URL) shows up in monitoring without anyone having
 * to re-run the probe.
 */
const pendingDrift: Map<string, { path: string; fields: Set<string> }> = new Map();

/**
 * Drift buffer persistence. The buffer is in-process, but agent sessions run
 * `search`/`info`/`download` in one CLI invocation and `contracts` in another,
 * so it is also appended to a small JSONL file on every record. `contracts`
 * reads it, ages it per check (recurring misses = real drift, one-off = a
 * transient), and reaps entries with a heartbeat.
 */

const DRIFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const RECUR_MULTIPLE = 3;

export function recordDrift(check: string, path: string, ...fields: string[]): void {
  const entry = pendingDrift.get(check) ?? { path, fields: new Set<string>() };
  for (const field of fields) if (field) entry.fields.add(field);
  pendingDrift.set(check, entry);
  try {
    mkdirSync(stateDir(), { recursive: true });
    const lines = fields
      .filter(Boolean)
      .map((field) => JSON.stringify({ t: Date.now(), check, path, field }));
    if (lines.length) appendFileSync(driftLogPathInternal(), lines.join("\n") + "\n", "utf8");
  } catch {
    // Telemetry must never break a real command.
  }
}

export interface RecurringDrift {
  check: string;
  path: string;
  field: string;
  count: number;
}

/**
 * Fields that recur in the persisted drift log within the age window enough to
 * be real protocol drift. A single miss (one weird response) is transient; N
 * misses across sessions means the parser's assumption is wrong.
 */
export function readRecurringDrift(now = Date.now()): RecurringDrift[] {
  const counts = new Map<string, RecurringDrift>();
  let fresh = false;
  try {
    const logPath = driftLogPathInternal();
    if (!existsSync(logPath)) return [];
    const text = readFileSync(logPath, "utf8");
    for (const line of text.split("\n")) {
      if (!line.trim()) continue;
      let rec: { t?: number; check?: string; path?: string; field?: string };
      try { rec = JSON.parse(line); } catch { continue; }
      if (!rec.t || !rec.check || !rec.field) continue;
      if (now - rec.t > DRIFT_MAX_AGE_MS) continue;
      fresh = true;
      const key = `${rec.check}|${rec.field}`;
      const entry = counts.get(key);
      if (entry) entry.count++;
      else counts.set(key, { check: rec.check, path: rec.path ?? "", field: rec.field, count: 1 });
    }
    if (fresh) {
      const kept = [...counts.values()];
      if (kept.length) {
        writeFileSync(
          logPath,
          kept.flatMap((e) => Array.from({ length: e.count }, () =>
            JSON.stringify({ t: now, check: e.check, path: e.path, field: e.field }),
          )).join("\n") + "\n",
          "utf8",
        );
      } else {
        writeFileSync(logPath, "", "utf8");
      }
    }
  } catch {
    // Best effort; monitoring must not throw.
  }
  return [...counts.values()]
    .filter((e) => e.count >= RECUR_MULTIPLE)
    .sort((a, b) => b.count - a.count);
}

export function driftLogPath(): string {
  return driftLogPathInternal();
}

export function takePendingDrift(): Array<{ check: string; path: string; field: string }> {
  const out: Array<{ check: string; path: string; field: string }> = [];
  for (const [check, entry] of pendingDrift) {
    for (const field of entry.fields) out.push({ check, path: entry.path, field });
  }
  pendingDrift.clear();
  return out;
}

export function peekPendingDrift(): Array<{ check: string; path: string; field: string }> {
  const out: Array<{ check: string; path: string; field: string }> = [];
  for (const [check, entry] of pendingDrift) {
    for (const field of entry.fields) out.push({ check, path: entry.path, field });
  }
  return out;
}

export function writeLastReport(report: ContractReport): string {
  const path = reportPathInternal();
  mkdirSync(stateDir(), { recursive: true });
  writeFileSync(path, JSON.stringify(report, null, 2), "utf8");
  return path;
}

export function readLastReport(): ContractReport | null {
  try {
    const path = reportPathInternal();
    if (!existsSync(path)) return null;
    return JSON.parse(readFileSync(path, "utf8")) as ContractReport;
  } catch {
    return null;
  }
}

export function reportPath(): string {
  return reportPathInternal();
}

/**
 * Compare a fresh report against the previous one and return fields that use
 * to be present and no longer are. Only comparing `ok` against `ok`/`drift`
 * would miss a check that went from ok straight to error, so a check that is
 * now error/missing is reported against every required field it declares.
 */
export function diffReports(
  previous: ContractReport | null,
  current: ContractReport,
  requiredByCheck: Map<string, string[]>,
): DriftEntry[] {
  if (!previous) return [];
  const prev = new Map(previous.checks.map((c) => [c.name, c]));
  const regressions: DriftEntry[] = [];
  for (const check of current.checks) {
    const before = prev.get(check.name);
    if (!before) continue;
    if (before.status === "ok" && check.status !== "ok") {
      const required = requiredByCheck.get(check.name) ?? check.missing;
      const fields = check.missing.length ? check.missing : required;
      for (const field of fields) {
        if (!regressions.some((r) => r.check === check.name && r.field === field)) {
          regressions.push({ check: check.name, path: check.path, field });
        }
      }
    }
    // Fields that vanished even though the check still passes overall.
    for (const field of check.missing) {
      if (!before.missing.includes(field) &&
        !regressions.some((r) => r.check === check.name && r.field === field)) {
        regressions.push({ check: check.name, path: check.path, field });
      }
    }
  }
  return regressions;
}

/**
 * Run each core probe against the live mobile host. Every probe isolates its
 * own failure: one 555/timeout is recorded, not thrown, so a single degraded
 * route still yields a full report.
 */
export async function probeContracts(
  mobile: MobileClient,
  version: string,
): Promise<ContractReport> {
  const checks: ContractCheck[] = [];
  const requiredByCheck = new Map<string, string[]>();

  const probe = async (
    name: string,
    path: string,
    required: string[],
    run: () => Promise<unknown>,
  ): Promise<void> => {
    requiredByCheck.set(name, required);
    let headers: Record<string, string> = {};
    let httpStatus = 200;
    try {
      // Clear first so a thrown request does not leave the previous probe's
      // headers paired with this probe's error status.
      mobile.lastResponseHeaders = undefined;
      mobile.lastResponseStatus = undefined;
      const body = await run();
      headers = mobile.lastResponseHeaders ?? {};
      httpStatus = mobile.lastResponseStatus ?? 200;
      checks.push(
        evaluateContract({ name, path, httpStatus, headers, body, required }),
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const match = message.match(/HTTP (\d{3})/);
      const capturedHeaders = mobile.lastResponseHeaders ?? {};
      checks.push(
        evaluateContract({
          name,
          path,
          httpStatus: match ? Number(match[1]) : 0,
          headers: capturedHeaders,
          body: undefined,
          required,
        }),
      );
      const last = checks[checks.length - 1];
      last.error = message.slice(0, 300);
    }
  };

  await probe(
    "search",
    "GET /v3/search_query_new",
    ["data.data", "data.data.0.data"],
    () => mobile.search("whatsapp"),
  );
  await probe(
    "info",
    "GET /v3/get_app_detail",
    ["app_detail", "app_detail.package_name", "app_detail.version_name", "app_detail.asset.url"],
    () => mobile.getDetail("com.whatsapp"),
  );
  await probe(
    "versions",
    "GET /v3/get_app_his_version",
    ["version_list"],
    () => mobile.getVersionHistory("com.whatsapp"),
  );
  await probe(
    "trending",
    "GET /v3/get_top",
    ["data", "data.0.data"],
    () => mobile.getTrending(1, 10),
  );

  return {
    generatedAt: new Date().toISOString(),
    version,
    checks,
    regressions: [],
    ok: checks.every((c) => c.status === "ok"),
  };
}
