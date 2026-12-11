#!/usr/bin/env node
import { Command } from "commander";
import { ApkPure } from "./core/apkpure.js";
import { DEFAULT_DOWNLOAD_DIR, WEB_BASE_URL } from "./config.js";
import { runWorkflow, listWorkflows } from "./workflows.js";
import { detectBackend } from "./utils/impersonate.js";
import { webFetchHtml } from "./utils/web.js";
import { detectProxy } from "./utils/proxy.js";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { startServer } from "./server.js";
import {
  probeContracts,
  diffReports,
  readLastReport,
  writeLastReport,
  reportPath,
  peekPendingDrift,
  readRecurringDrift,
  driftLogPath,
  type ContractReport,
  type ContractCheck,
} from "./core/contracts.js";
import { MobileClient } from "./client/mobile-client.js";
import { createRequire } from "node:module";

const PKG_VERSION: string = (() => {
  try {
    return (createRequire(import.meta.url)("../package.json") as { version: string }).version;
  } catch {
    return "0.0.0";
  }
})();

function printContractReport(report: ContractReport, regressions = report.regressions): void {
  const fmt = (r: ContractCheck) =>
    r.status === "ok" ? "OK ✓" : `${r.status.toUpperCase()} ✗`;
  for (const check of report.checks) {
    console.log(`${check.name.padEnd(9)} ${check.path}`);
    console.log(`  ${fmt(check)}  HTTP ${check.httpStatus}`);
    if (check.missing.length) console.log(`  missing fields: ${check.missing.join(", ")}`);
    const signals = Object.entries(check.signals);
    if (signals.length) console.log(`  backend: ${signals.map(([k, v]) => `${k}=${v}`).join("  ")}`);
    if (check.error) console.log(`  error: ${check.error}`);
  }
  if (regressions.length) {
    console.log(`\nDRIFT vs last run (${regressions.length}):`);
    for (const r of regressions) console.log(`  ${r.check}: ${r.field} no longer present`);
  }
}

// Print clean, actionable error messages instead of raw stack traces.
process.on("unhandledRejection", (err) => {
  const msg = err instanceof Error ? err.message : String(err);
  console.error(`Error: ${msg}`);
  process.exit(1);
});

const program = new Command();

program
  .name("apkpure")
  .description("APKPure CLI — search, get info, and download Android APKs")
  .version("1.0.6");

program
  .command("search")
  .description("Search for apps on APKPure")
  .argument("<query>", "Search query")
  .option("-m, --mode <mode>", "API mode: android|web|auto (default: android)", "android")
  .option("-p, --proxy <proxy>", "HTTP proxy URL (auto-detected if not specified)")
  .option("--page <num>", "Page number (default: 1)", "1")
  .option("-j, --json", "Output raw JSON instead of table")
  .action(async (query: string, opts: { mode: string; proxy?: string; page?: string; json?: boolean }) => {
    const client = new ApkPure({ mode: opts.mode as "android" | "web" | "auto" | "api" | "scraping", proxy: opts.proxy });
    // Validate the page number: parseInt("abc") is NaN, which would silently
    // flow through as a `null` page in JSON output and query the API with
    // garbage. Reject it with a clear message instead.
    const page = Number.parseInt(opts.page ?? "1", 10);
    if (!Number.isInteger(page) || page < 1) {
      console.error(`Invalid page: "${opts.page}". Expected a positive integer.`);
      process.exitCode = 1;
      return;
    }
    const result = await client.search(query, page);

    if (opts.json) {
      console.log(JSON.stringify(result, null, 2));
      return;
    }

    if (!result.apps.length) {
      console.log("No apps found.");
      return;
    }

    for (const app of result.apps) {
      console.log(`${app.name}`);
      console.log(`  Package:  ${app.packageName}`);
      console.log(`  Version:  ${app.version}`);
      if (app.developer) console.log(`  Developer: ${app.developer}`);
      if (app.category) console.log(`  Category:  ${app.category}`);
      if (app.rating) console.log(`  Rating:    ${app.rating}`);
      console.log();
    }
    console.log(`Found ${result.apps.length} apps.`);
  });

program
  .command("info")
  .description("Get detailed info for an app")
  .argument("<package>", "Android package name (e.g. com.whatsapp)")
  .option("-m, --mode <mode>", "API mode: android|web|auto (default: android)", "android")
  .option("-p, --proxy <proxy>", "HTTP proxy URL (auto-detected if not specified)")
  .option("-j, --json", "Output raw JSON instead of formatted text")
  .action(async (pkg: string, opts: { mode: string; proxy?: string; json?: boolean }) => {
    const client = new ApkPure({ mode: opts.mode as "android" | "web" | "auto" | "api" | "scraping", proxy: opts.proxy });
    const detail = await client.getInfo(pkg);
    if (!detail) {
      console.error(opts.json ? JSON.stringify({ error: "App not found" }) : `App not found: ${pkg}`);
      // Set a failure code and stop this handler; throwing here would let the
      // parseAsync `.then(process.exit(0))` below overwrite it, making a failed
      // lookup exit 0 and look like a success to scripts and agents.
      process.exitCode = 1;
      return;
    }

    if (opts.json) {
      console.log(JSON.stringify(detail, null, 2));
      return;
    }

    console.log(`  ${detail.name}`);
    console.log(`  Package:      ${detail.packageName}`);
    console.log(`  Version:      ${detail.version}`);
    if (detail.versionCode) console.log(`  Version Code: ${detail.versionCode}`);
    if (detail.developer) console.log(`  Developer:    ${detail.developer}`);
    if (detail.category) console.log(`  Category:     ${detail.category}`);
    if (detail.rating) console.log(`  Rating:       ${detail.rating}`);
    if (detail.updateDate) console.log(`  Updated:      ${detail.updateDate}`);
    if (detail.requiresAndroid) console.log(`  Requires:     Android ${detail.requiresAndroid}`);
    if (detail.downloadUrl) console.log(`  Download:     ${detail.fileType.toUpperCase()} available`);
    if (detail.nativeCode?.length) console.log(`  Architectures: ${detail.nativeCode.join(", ")}`);
    if (detail.description) {
      const desc = detail.description.length > 200
        ? detail.description.slice(0, 200) + "..."
        : detail.description;
      console.log(`\n  ${desc}`);
    }
  });

program
  .command("download")
  .description("Download an APK/XAPK file")
  .argument("<package>", "Android package name")
  .option("-o, --output <dir>", "Output directory", DEFAULT_DOWNLOAD_DIR)
  .option("-v, --version <version>", "Specific version to download")
  .option("-m, --mode <mode>", "API mode: android|web|auto (default: android)", "android")
  .option("-p, --proxy <proxy>", "HTTP proxy URL (auto-detected if not specified)")
  .option("-j, --json", "Output raw JSON instead of progress info")
  .action(
    async (
      pkg: string,
      opts: { output: string; version?: string; mode: string; proxy?: string; json?: boolean }
    ) => {
      mkdirSync(opts.output, { recursive: true });
      const sdk = new ApkPure({ mode: opts.mode as "android" | "web" | "auto" | "api" | "scraping", proxy: opts.proxy });

      if (!opts.json) {
        const detail = await sdk.getInfo(pkg);
        if (!detail) {
          console.error(`App not found: ${pkg}`);
          process.exitCode = 1;
          return;
        }
        console.log(`Downloading: ${detail.name} (${pkg})`);
        if (opts.version) {
          console.log(`Version:     ${opts.version} (requested)`);
        } else {
          console.log(`Version:     ${detail.version} (latest)`);
        }
        console.log(`Output:      ${resolve(opts.output)}`);
        console.log();
      }

      const result = await sdk.download(pkg, {
        outputDir: resolve(opts.output),
        version: opts.version,
        onProgress: opts.json
          ? undefined
          : (downloaded, total) => {
              const pct = ((downloaded / total) * 100).toFixed(1);
              const mb = (downloaded / 1024 / 1024).toFixed(1);
              const totalMb = (total / 1024 / 1024).toFixed(1);
              process.stderr.write(`\r  Progress: ${mb}/${totalMb} MB (${pct}%)`);
            },
      });

      if (!opts.json) process.stderr.write("\n");

      if (opts.json) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        console.log(`\nDownload complete!`);
        console.log(`  File:   ${result.filePath}`);
        console.log(`  Size:   ${(result.fileSize / 1024 / 1024).toFixed(1)} MB`);
        console.log(`  Type:   ${result.fileType.toUpperCase()}`);
        console.log(`  SHA256: ${result.sha256}`);
      }
    }
  );

program
  .command("trending")
  .description("List trending games (24h)")
  .option("-m, --mode <mode>", "API mode: android|web|auto (default: android)", "android")
  .option("-p, --proxy <proxy>", "HTTP proxy URL (auto-detected if not specified)")
  .option("-j, --json", "Output raw JSON instead of list")
  .action(async (opts: { mode: string; proxy?: string; json?: boolean }) => {
    const sdk = new ApkPure({ mode: opts.mode as "android" | "web" | "auto" | "api" | "scraping", proxy: opts.proxy });
    const apps = await sdk.trending();

    if (opts.json) {
      console.log(JSON.stringify(apps, null, 2));
      return;
    }

    if (!apps.length) {
      console.log("No trending apps found.");
      return;
    }

    for (let i = 0; i < apps.length; i++) {
      const app = apps[i];
      console.log(`  ${i + 1}. ${app.title}`);
      console.log(`     ${app.detailUrl}`);
    }
    console.log(`\nTotal: ${apps.length} trending apps.`);
  });

program
  .command("versions")
  .description("List all available versions of an app")
  .argument("<package>", "Android package name")
  .option("-m, --mode <mode>", "API mode: android|web|auto (default: android)", "android")
  .option("-p, --proxy <proxy>", "HTTP proxy URL (auto-detected if not specified)")
  .option("-j, --json", "Output raw JSON instead of table")
  .action(async (pkg: string, opts: { mode: string; proxy?: string; json?: boolean }) => {
    const sdk = new ApkPure({ mode: opts.mode as "android" | "web" | "auto" | "api" | "scraping", proxy: opts.proxy });
    const versions = await sdk.getVersions(pkg);

    if (opts.json) {
      console.log(JSON.stringify(versions, null, 2));
      return;
    }

    if (!versions.length) {
      console.log("No versions found.");
      return;
    }

    console.log(`Versions for ${pkg}:`);
    console.log();
    for (const v of versions) {
      const tag = v.versionCode === versions[0]?.versionCode ? " (latest)" : "";
      // Surface alternate ABI/package variants and the ABIs the primary asset
      // covers, so a user on a specific architecture knows a matching build
      // exists instead of silently getting the universal one.
      const abis = v.nativeCode?.length ? `  ${v.nativeCode.join("/")}` : "";
      const alt = v.variants && v.variants.length > 1 ? `  (+${v.variants.length - 1} other variants)` : "";
      console.log(`  ${v.version}${tag}  [${v.type.toUpperCase()}]  code=${v.versionCode}${abis}${alt}`);
    }
    console.log();
    console.log(`Total: ${versions.length} versions.`);
    console.log(`\nDownload a specific version:`);
    console.log(`  apkpure download ${pkg} -v ${versions[0]?.version}`);
  });

program
  .command("workflow")
  .description("Run a built-in workflow (composable high-level operations)")
  .argument("<name>", "Workflow name (use 'apkpure workflows' to list)")
  .option("-q, --query <query>", "Search query (for search-based workflows)")
  .option("-p, --package <package>", "Package name (for package-based workflows)")
  .option("--packages <packages>", "Comma-separated package names (for batch workflows)")
  .option("-v, --version <version>", "Version string (for download-version workflow)")
  .option("--current-version <ver>", "Current version (for check-update workflow)")
  .option("-o, --output <dir>", "Download directory", DEFAULT_DOWNLOAD_DIR)
  .option("-m, --mode <mode>", "API mode: android|web|auto (default: android)", "android")
  .option("--proxy <proxy>", "HTTP proxy URL")
  .option("-j, --json", "Output raw JSON")
  .action(async (name: string, opts: { query?: string; package?: string; packages?: string; version?: string; currentVersion?: string; output: string; mode: string; proxy?: string; json?: boolean }) => {
    const params: Record<string, unknown> = {};
    if (opts.query) params.query = opts.query;
    if (opts.package) params.package = opts.package;
    if (opts.packages) params.packages = opts.packages;
    if (opts.version) params.version = opts.version;
    if (opts.currentVersion) params.currentVersion = opts.currentVersion;

    const result = await runWorkflow(name, params, {
      mode: opts.mode as "android" | "web" | "auto" | "api" | "scraping",
      proxy: opts.proxy,
      outputDir: resolve(opts.output),
    });

    if (opts.json) {
      console.log(JSON.stringify(result, null, 2));
      // Machine callers rely on the exit code, and `--json` is the mode they
      // use: a failed workflow must not exit 0 just because it printed JSON.
      if (!result.success) process.exitCode = 1;
      return;
    }

    if (!result.success) {
      console.error(`Workflow "${name}" failed: ${result.error}`);
      // Exit code, not process.exit(): the parseAsync tail calls exit(0), which
      // would mask this failure as success.
      process.exitCode = 1;
      return;
    }

    if (name === "search-and-download" || name === "download-by-name" || name === "download-latest" || name === "verify-and-download" || name === "download-oldest") {
      const out = result.output as any;
      if (out) {
        console.log(`Workflow: ${name}`);
        console.log(`  App:        ${out.app}`);
        console.log(`  Package:    ${out.packageName}`);
        console.log(`  Version:    ${out.version ?? out.actualVersion}`);
        console.log(`  Type:       ${out.fileType?.toUpperCase()}`);
        console.log(`  File:       ${out.filePath}`);
        console.log(`  Size:       ${(out.fileSize / 1024 / 1024).toFixed(1)} MB`);
        console.log(`  SHA256:     ${out.sha256}`);
        if (out.developer) console.log(`  Developer:  ${out.developer}`);
        if (out.updateDate) console.log(`  Updated:    ${out.updateDate}`);
        if (out.note) console.log(`  Note:       ${out.note}`);
      }
    } else if (name === "download-version") {
      const out = result.output as any;
      if (out) {
        console.log(`Workflow: download-version`);
        console.log(`  App:        ${out.app}`);
        console.log(`  Package:    ${out.packageName}`);
        console.log(`  Requested:  ${out.requestedVersion}`);
        console.log(`  Actual:     ${out.actualVersion}`);
        console.log(`  File:       ${out.filePath}`);
        console.log(`  Size:       ${(out.fileSize / 1024 / 1024).toFixed(1)} MB`);
        console.log(`  SHA256:     ${out.sha256}`);
      }
    } else if (name === "search-and-info" || name === "quick-lookup") {
      const out = result.output as any;
      if (out) {
        console.log(`Workflow: ${name}`);
        console.log(`  App:        ${out.searchMatch ?? out.name}`);
        console.log(`  Package:    ${out.packageName}`);
        console.log(`  Version:    ${out.version}`);
        if (out.developer) console.log(`  Developer:  ${out.developer}`);
        if (out.category) console.log(`  Category:   ${out.category}`);
        if (out.rating) console.log(`  Rating:     ${out.rating}`);
        if (out.updateDate) console.log(`  Updated:    ${out.updateDate}`);
        if (out.fileType) console.log(`  Type:       ${out.fileType.toUpperCase()}`);
      }
    } else if (name === "search-and-report" || name === "app-report" || name === "info-and-versions" || name === "app-intelligence" || name === "search-intelligence") {
      const out = result.output as any;
      if (out?.appInfo) {
        const info = out.appInfo;
        console.log(`Workflow: ${name}`);
        console.log(`  App:          ${info.name}`);
        console.log(`  Package:      ${info.packageName}`);
        console.log(`  Version:      ${info.version}`);
        console.log(`  Developer:    ${info.developer ?? "N/A"}`);
        console.log(`  Rating:       ${info.rating ?? "N/A"}`);
        console.log(`  Updated:      ${info.updateDate ?? "N/A"}`);
        if (out.versionCount !== undefined) console.log(`  Versions:     ${out.versionCount} (latest: ${out.latestVersion}, oldest: ${out.oldestVersion})`);
        if (out.fileTypes?.length) console.log(`  File Types:   ${out.fileTypes.join(", ").toUpperCase()}`);
        console.log();
      }
      if (out?.versions?.length) {
        console.log(`Version History:`);
        for (const v of out.versions) {
          console.log(`  ${v.version}  [${v.type.toUpperCase()}]  code=${v.versionCode}`);
        }
      }
    } else if (name === "version-audit") {
      const out = result.output as any;
      if (out) {
        console.log(`Workflow: version-audit`);
        console.log(`  Package:      ${out.packageName}`);
        console.log(`  Current:      ${out.currentVersion}`);
        console.log(`  Latest:       ${out.latestVersion}`);
        console.log(`  Oldest:       ${out.oldestVersion}`);
        console.log(`  Total:        ${out.versionCount} versions`);
        console.log();
        if (out.versions?.length) {
          for (const v of out.versions) {
            console.log(`  ${v.version}  [${v.type.toUpperCase()}]  code=${v.versionCode}`);
          }
        }
      }
    } else if (name === "check-update") {
      const out = result.output as any;
      if (out) {
        console.log(`Workflow: check-update`);
        console.log(`  Package:      ${out.packageName}`);
        console.log(`  Current:      ${out.currentVersion}`);
        console.log(`  Latest:       ${out.latestAvailable}`);
        console.log(`  Update:       ${out.updateAvailable ? "YES" : "No"}`);
        console.log(`  Versions:     ${out.versionCount} available`);
      }
    } else if (name === "batch-download") {
      const out = result.output as any;
      if (out?.results) {
        console.log(`Workflow: batch-download`);
        for (const r of out.results) {
          if (r.result) {
            console.log(`  ${r.package}  v${r.result.version}  ${(r.result.fileSize / 1024 / 1024).toFixed(1)} MB  ${r.result.filePath}`);
          } else {
            console.log(`  ${r.package}  FAILED: ${r.error}`);
          }
        }
      }
    } else if (name === "security-scan") {
      const out = result.output as any;
      if (out) {
        console.log(`Workflow: security-scan`);
        console.log(`  App:          ${out.app}`);
        console.log(`  Package:      ${out.packageName}`);
        console.log(`  Version:      ${out.currentVersion}`);
        console.log(`  Developer:    ${out.developer ?? "N/A"}`);
        if (out.versionCount !== undefined) console.log(`  Versions:     ${out.versionCount} (range: ${out.oldestVersion} → ${out.latestVersion})`);
        if (out.fileTypes?.length) console.log(`  File Types:   ${out.fileTypes.join(", ").toUpperCase()}`);
        if (out.downloadedFile) {
          console.log(`  Downloaded:   ${out.downloadedFile.filePath}`);
          console.log(`  Size:         ${(out.downloadedFile.fileSize / 1024 / 1024).toFixed(1)} MB`);
          console.log(`  SHA256:       ${out.downloadedFile.sha256}`);
        }
      }
    } else if (name === "download-and-verify") {
      const out = result.output as any;
      if (out) {
        console.log(`Workflow: download-and-verify`);
        console.log(`  Package:      ${out.packageName}`);
        console.log(`  Version:      ${out.version}`);
        console.log(`  Type:         ${out.fileType?.toUpperCase()}`);
        console.log(`  File:         ${out.filePath}`);
        console.log(`  Size:         ${(out.fileSize / 1024 / 1024).toFixed(1)} MB`);
        console.log(`  SHA256:       ${out.sha256}`);
        console.log(`  Verified:     ${out.verified ? "Yes" : "No"}`);
      }
    } else if (name === "compare-versions") {
      const out = result.output as any;
      if (out) {
        console.log(`Workflow: compare-versions`);
        console.log(`  Package:      ${out.packageName}`);
        console.log(`  Current:      ${out.currentVersion}`);
        console.log(`  Range:        ${out.oldestVersion} → ${out.latestVersion}`);
        console.log(`  Total:        ${out.versionCount} versions`);
        if (out.versionJumps?.length) {
          console.log();
          console.log(`  Top version jumps (by code delta):`);
          const top = [...out.versionJumps].sort((a: any, b: any) => b.codeDelta - a.codeDelta).slice(0, 5);
          for (const j of top) {
            console.log(`    ${j.from} → ${j.to}  (Δ${j.codeDelta})`);
          }
        }
      }
    } else if (name === "explore-category") {
      const out = result.output as any;
      if (out) {
        console.log(`Workflow: explore-category`);
        console.log(`  Query:        ${out.query}`);
        console.log(`  Results:      ${out.totalResults} apps`);
        if (out.apps?.length) {
          console.log();
          for (const a of out.apps) {
            console.log(`  ${a.name}`);
            console.log(`    Package: ${a.packageName}  Version: ${a.version}`);
          }
        }
      }
    } else if (name === "batch-info") {
      const out = result.output as any;
      if (out?.results) {
        console.log(`Workflow: batch-info`);
        for (const r of out.results) {
          if (r.info) {
            console.log(`  ${r.package}  ${r.info.name}  v${r.info.version}  ${r.info.developer ?? ""}`);
          } else {
            console.log(`  ${r.package}  NOT FOUND: ${r.error}`);
          }
        }
      }
    } else if (name === "validate-package") {
      const out = result.output as any;
      if (out) {
        console.log(`Workflow: validate-package`);
        console.log(`  Package:      ${out.packageName}`);
        console.log(`  Valid:        ${out.valid ? "Yes" : "No"}`);
        if (out.valid) {
          console.log(`  Name:         ${out.name}`);
          console.log(`  Version:      ${out.version}`);
          console.log(`  Developer:    ${out.developer ?? "N/A"}`);
        }
      }
    } else if (name === "batch-validate") {
      const out = result.output as any;
      if (out) {
        console.log(`Workflow: batch-validate`);
        console.log(`  Total: ${out.total}  Valid: ${out.valid}  Invalid: ${out.invalid}`);
        if (out.results?.length) {
          for (const r of out.results) {
            console.log(`  ${r.package}  ${r.valid ? "VALID" : "INVALID"}  ${r.name ?? ""}`);
          }
        }
      }
    } else {
      console.log(JSON.stringify(result.output, null, 2));
    }
  });

program
  .command("doctor")
  .description("Diagnose anti-scraping setup: TLS-impersonation backend, proxy, and connectivity")
  .option("-p, --proxy <proxy>", "HTTP proxy URL (auto-detected if not specified)")
  .action(async (opts: { proxy?: string }) => {
    console.log("APKPure doctor — anti-scraping diagnostics\n");

    // 1. Impersonation backend
    const backend = await detectBackend();
    const ok = backend.kind !== "node";
    console.log(`TLS impersonation backend: ${backend.kind}`);
    console.log(`  ${backend.detail}`);
    console.log(`  Target: ${process.env.APKPURE_IMPERSONATE_TARGET || "chrome"}`);
    if (!ok) {
      console.log(
        "  ⚠  Without a backend, apkpure.com web scraping may be blocked by Cloudflare.\n" +
          "     Install one:  pip install curl_cffi   (or curl-impersonate)"
      );
    } else {
      console.log("  ✓  Real browser TLS fingerprint available — Cloudflare bypass enabled.");
    }
    console.log();

    // 2. Proxy
    let proxy = opts.proxy ?? "";
    if (!proxy) {
      const detected = await detectProxy();
      if (detected) {
        proxy = detected.url;
        console.log(`Proxy: ${detected.url}  (${detected.source})`);
        const source = detected.source;
        if (!source.startsWith("environment variable")) {
          if (process.env.HTTPS_PROXY || process.env.https_proxy) {
            console.log(
              `  ↳ note: a global HTTPS_PROXY is set but a local proxy was chosen.\n` +
              `    Pass --proxy "$HTTPS_PROXY" if you meant to use it.`
            );
          }
        }
      } else {
        console.log("Proxy: none detected (direct connection)");
      }
    } else {
      console.log(`Proxy: ${proxy}  (from --proxy)`);
    }
    console.log();

    // 3. Primary channel: Android mobile API (search/info/versions/download).
    // This is what every default command uses, so it must be checked first —
    // a Cloudflare block on the website alone does NOT break the main flow.
    process.stdout.write("Testing Android mobile API (hyapi.pureapk.com) ... ");
    try {
      const client = new ApkPure({ mode: "android", proxy });
      const result = await client.search("whatsapp");
      console.log(
        result.apps.length
          ? `OK ✓  (${result.apps.length} results for "whatsapp")`
          : "OK ✓  (reachable, 0 results)"
      );
    } catch (err) {
      console.log("FAILED ✗");
      console.log(`  ${err instanceof Error ? err.message : String(err)}`);
    }
    console.log();

    // 4. Secondary channel: apkpure.com website (trending / -m web).
    process.stdout.write("Testing apkpure.com website ... ");
    try {
      // Diagnostic: fail fast, no retries — we just want a yes/no reachability read.
      const html = await webFetchHtml(`${WEB_BASE_URL}/search?q=whatsapp`, {
        proxy,
        timeout: 15000,
        retries: 0,
      });
      const good = /search-res|div class="first"|APKPure/i.test(html);
      console.log(good ? "OK ✓" : `reachable but unexpected content (${html.length} bytes)`);
    } catch {
      console.log("BLOCKED ✗  (Cloudflare challenge — expected on many networks)");
      console.log(
        "  Only affects `-m web` and the website fallback. Default `search`/`info`/\n" +
        "  `versions`/`download` use the mobile API above and still work."
      );
    }
    console.log();

    // 5. Protocol contract snapshot — flag field-level drift, not just outages.
    process.stdout.write("Checking response contracts ... ");
    try {
      const mobile = new MobileClient({ mode: "android", proxy });
      const report = await probeContracts(mobile, PKG_VERSION);
      const drifted = report.checks.filter((c) => c.status !== "ok");
      if (!drifted.length) {
        console.log("OK ✓  (all core routes still return the fields the SDK expects)");
      } else {
        console.log(`DRIFT ✗  (${drifted.length}/${report.checks.length} routes)`);
        for (const c of drifted) {
          console.log(`  ${c.name}: ${c.status} (HTTP ${c.httpStatus})` +
            (c.missing.length ? `  missing ${c.missing.join(", ")}` : ""));
        }
        console.log("  Run `apkpure contracts` for details. If the API renamed a field,");
        console.log("  the parsers in src/core/apkpure.ts need updating.");
      }
    } catch (err) {
      console.log("UNKNOWN ✗");
      console.log(`  ${err instanceof Error ? err.message : String(err)}`);
    }
  });

program
  .command("contracts")
  .description("Probe the mobile API response contracts and report field drift")
  .option("-p, --proxy <proxy>", "HTTP proxy URL (auto-detected if not specified)")
  .option("--record", "Save this snapshot and diff it against the previous one")
  .option("-j, --json", "Output the report as JSON")
  .action(async (opts: { proxy?: string; record?: boolean; json?: boolean }) => {
    const proxy = opts.proxy ?? "";
    let regressions = [];
    try {
      const mobile = new MobileClient({ mode: "android", proxy });
      const report = await probeContracts(mobile, PKG_VERSION);
      // Include drift recorded by other invocations (search/download ran in
      // separate processes), so a canary catches silent degradation from real
      // traffic too, not just from this probe.
      const observed = [
        ...peekPendingDrift(),
        ...readRecurringDrift().map((d) => ({ check: d.check, path: d.path, field: d.field })),
      ];
      if (observed.length) {
        // Fold in drift the normal commands hit during this session (e.g. a
        // version list that parsed to zero rows) so `contracts` reflects both
        // the active probe and real traffic.
        report.checks.push({
          name: "runtime",
          path: "(observed while running commands)",
          httpStatus: 200,
          status: "drift",
          missing: observed.map((d) => d.field),
          signals: {},
        });
      }
      const previous = readLastReport();
      regressions = diffReports(previous, report, new Map());
      report.regressions = regressions;
      // Keep the summary flag consistent with the appended runtime check, or
      // --json consumers see "ok: true" while a check reports "drift".
      report.ok = report.checks.every((c) => c.status === "ok");
      if (opts.record) writeLastReport(report);

      if (opts.json) {
        console.log(JSON.stringify(report, null, 2));
        return;
      }
      printContractReport(report, regressions);
      console.log();
      const runtimeDrift = report.checks.some((c) => c.name === "runtime");
      if (!report.ok) {
        console.log("Contract drift detected — a parser likely needs updating.\n" +
          "See src/core/apkpure.ts field mapping and src/core/contracts.ts required paths.");
        process.exitCode = 1;
      } else if (runtimeDrift) {
        console.log(
          "Core routes match the probe contract, but real commands are hitting\n" +
            "fields that no longer appear (runtime drift) — inspect the parser paths\n" +
            "listed above. After fixing, clear it with:\n" +
            `  rm -f ${driftLogPath()}`
        );
        process.exitCode = 1;
      } else {
        console.log("All core routes match the expected contract.");
      }
      if (opts.record) console.log(`Snapshot saved to ${reportPath()}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (opts.json) console.log(JSON.stringify({ error: message }));
      else console.log(`Probe failed: ${message}`);
      process.exitCode = 1;
    }
  });

program
  .command("workflows")
  .description("List available workflows")
  .action(() => {
    const workflows = listWorkflows();
    console.log("Available workflows:\n");
    for (const wf of workflows) {
      console.log(`  ${wf.name}`);
      console.log(`    ${wf.description}`);
      console.log();
    }
  });


program
  .command("serve")
  .description("Start HTTP API server for GUI control mode")
  .option("--port <port>", "Port to listen on (default: 13456)", "13456")
  .action(async (opts: { port: string }) => {
    const port = parseInt(opts.port, 10);
    await startServer(port);
    // Block until SIGINT/SIGTERM — parseAsync resolves after this promise,
    // then process.exit(0) fires. A never-resolving promise keeps the server alive.
    await new Promise<void>((resolve) => {
      process.once("SIGINT", resolve);
      process.once("SIGTERM", resolve);
    });
  });

// Run and exit explicitly. Network probes (undici ProxyAgent keep-alive sockets,
// port-scan connections) can otherwise keep the event loop alive after the
// command finishes, leaving the CLI hanging. parseAsync + process.exit is the
// standard one-shot-CLI pattern and guarantees a prompt exit.
program.parseAsync().then(
  // Preserve any failure code a command handler set via `process.exitCode`
  // (e.g. "app not found", failed workflow) instead of forcing success.
  () => process.exit(process.exitCode ?? 0),
  (err) => {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`Error: ${msg}`);
    process.exit(1);
  }
);
