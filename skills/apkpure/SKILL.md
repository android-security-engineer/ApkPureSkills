---
name: apkpure
description: "Search, inspect, and download Android APK/XAPK files from APKPure. Use when the user wants to (1) search apps by name or keyword, (2) get app details (version, developer, size, rating, download URL), (3) list versions including ABI variants, (4) download APK/XAPK to disk with SHA-256 verification, (5) list trending apps, or (6) run one of 24 composable workflows (download-by-name, app-intelligence, security-scan, batch-download, version-audit, ...). Works with no login, no proxy, and no extra runtime dependency; every download is checked against the API-declared size and SHA-256, with automatic retry on CDN failures."
---

# APKPure — Android APK Search & Download

Complete workflow for finding and downloading Android APK files.

Default data source is the **Android mobile API** (same backend the APKPure
Android app uses): `search`, `info`, `versions`, `download` and `trending` work
with no login, no proxy, and **no extra runtime dependency** — if python/curl_cffi
is absent the client transparently falls back to a plain Node transport (the
mobile API validates the signed headers, not the TLS fingerprint). `info` reports the latest asset and supported CPU architectures.
`versions` uses the mobile version-history endpoint, preserves any ABI/package
variants returned for a release, and selects a universal asset as the primary
download when available. `trending` uses the mobile home-rank feed
(`get_top`), because the website's `/game-24h` page is hard-blocked by
Cloudflare. See
[the protocol coverage matrix](references/protocol-coverage.md) for the
implemented boundary and known unverified areas.

## Install

```bash
# Claude Code marketplace (recommended)
claude plugin marketplace add android-security-engineer/ApkPureSkills
claude plugin install apkpure@ApkPureSkills
```

> **Note:** The npm package name `apkpure` is taken by an unrelated project. Do not use `npm install -g apkpure` or `npx apkpure` — those will install a different package.

Standalone install for any client that reads a skills directory:

```bash
curl -fsSL https://raw.githubusercontent.com/android-security-engineer/ApkPureSkills/main/skills/apkpure/scripts/install-skill.sh | bash
```

## Quick Start

```bash
apkpure search telegram
apkpure info org.telegram.messenger
apkpure versions org.telegram.messenger
apkpure download org.telegram.messenger
```

## Invoking the CLI

Try these in order — the first that works is the right one for this install:

1. `apkpure <command>` — on `PATH` after a plugin install (restart the client
   once) or after `install-skill.sh`.
2. Installed skill copy:
   `bash "$HOME/.claude/skills/apkpure/scripts/apkpure.sh" <command>`
   (use your skills root instead of `~/.claude/skills` if you installed
   elsewhere).
3. The plugin's own `bin/` launcher:
   `bash "$(ls -d ~/.claude/plugins/cache/*/apkpure/*/bin/apkpure | head -1)" <command>`
4. A source checkout: `node dist/cli.cjs <command>`.

## Workflow: Search → Info → Versions → Download

### Step 1: Search

Find apps by name or keyword. Returns package name, version, developer, category.

```bash
apkpure search "whatsapp"
apkpure search "微信"
```

Default output is human-readable. Add `--json` for machine-readable output.

Results are **relevance-ranked and de-cloned**: the feed's paid/"recommended"
cards and same-named clones are pushed down, and the official app (verified via
the detail API's `is_official` + download count) is floated to the top. A
package-name query (`apkpure search com.whatsapp`) puts the exact package first.
A query that matches nothing returns a single weak fallback, never the promo list.

Output fields: package name (needed for subsequent commands), app name, version, developer, category, rating.

### Step 2: Get Info

Use the package name from search results to get full details.

```bash
apkpure info com.whatsapp
```

Returns: name, version, version code, developer, category, rating, update date, description, download availability (APK/XAPK/APKS), supported CPU architectures, screenshots.

### Step 3: List Versions

See all available versions before downloading.

```bash
apkpure versions org.telegram.messenger
```

Returns: version name, version code, file type (APK/XAPK/APKS). Latest version is marked.

### Step 4: Download

Download latest version or a specific version.

```bash
# Latest version
apkpure download com.whatsapp

# Specific version
apkpure download org.telegram.messenger -v 10.5.1

# Custom output directory
apkpure download com.whatsapp -o ~/Downloads
```

Returns: file path, file size, file type, SHA256 hash.

### Extra: Trending

```bash
apkpure trending
```

Lists the apps on APKPure's mobile home-rank feed (popular apps by country).
Sourced from the Android API, so it works without a proxy.

### Extra: Doctor (anti-scraping self-test)

```bash
apkpure doctor
apkpure contracts        # per-route response-shape report
apkpure contracts --record   # save a snapshot; next run diffs against it
```

Diagnoses the setup in layers: which TLS-impersonation backend is active, the
detected proxy, a live test of the Android mobile API (the default channel for
`search`/`info`/`versions`/`download`), and a live test of the apkpure.com
website (used only by `-m web` and the website fallback). The website test may
report BLOCKED while every default command still works; that is expected on
many networks. It also prints one contract line (`Checking response contracts ... OK ✓` or
`DRIFT ✗`). `apkpure contracts` is the detailed view: it reports whether each
core route still returns the fields the parsers expect, plus backend signals
(`trpc-ret`, `trpc-error-msg`, `ual-trace-id`). Exit code is non-zero on drift,
so it works as a cron/CI canary (`scripts/watch-contracts.sh`). Run `doctor`
first whenever search or download stops working. See
[Anti-Scraping](#anti-scraping--cloudflare) below.

## Anti-Scraping / Cloudflare

APKPure has two front doors with different protection:

- **Android mobile API** (`hyapi.pureapk.com`, the default for `search`/`info`/
  `versions`/`download`) is protected by Cloudflare **plus** a signed-header protocol
  (`Ual-Access-*`). The tool passes both automatically — browser TLS
  fingerprint via `curl_cffi` (Chrome 136) pinned to genuine Cloudflare IPs
  (resolved via Cloudflare DoH to bypass polluted local DNS) plus full Android
  device/signature headers. No proxy needed.
- **Website** (`apkpure.com`, used by `-m web` and as the fallback) is behind
  **Cloudflare** TLS fingerprinting (JA3/JA4). Plain Node/OpenSSL requests get
  blocked no matter what headers they send. The tool handles this automatically:

- **Search & info** default to the mobile API (`hyapi.pureapk.com`), reached
  with browser-TLS impersonation + genuine-IP resolution (see above) — so they
  work out of the box.
- **Web scraping fallback & downloads** use a real browser TLS fingerprint when
  an impersonation backend is installed, falling back to Node otherwise.
- **Transient TLS failures** on the mobile API (`curl: (35)` / timeouts from a
  flaky edge node) are retried automatically and rotated across the Cloudflare
  A-record pool before surfacing as an error.

The backend is **optional**. It is only needed for the website channel
(`-m web` and the rare `auto`-mode fallback to apkpure.com). The default mobile
API works with the built-in Node transport, so you do **not** need to install
anything. For website-channel reliability, install one:

```bash
pip install curl_cffi          # recommended, cross-platform
# or install curl-impersonate: https://github.com/lwthiker/curl-impersonate
```

Verify anytime with `apkpure doctor` (it shows which transport is active and
confirms the mobile API works either way). Full details, env-var overrides
(`APKPURE_IMPERSONATE`, `APKPURE_IMPERSONATE_TARGET`), and the detection order
are in [references/advanced.md](references/advanced.md#anti-scraping--cloudflare-bypass).

## Workflows (24 Built-in)

High-level operations that compose multiple steps into one call. Perfect for AI agents and automation — no need to chain individual commands.

```bash
# List all available workflows
apkpure workflows

# Run a workflow
apkpure workflow <name> [options]
```

### Search-based Workflows (input app name, no package name needed)

| Workflow | Command | What it does |
|----------|---------|-------------|
| `download-by-name` | `-q "Telegram"` | Search by name → download best match |
| `search-and-download` | `-q "WhatsApp"` | Search → download, return composed result |
| `search-and-info` | `-q "Signal"` | Search → get detailed info |
| `search-and-report` | `-q "Telegram"` | Search → info + all versions |
| `search-intelligence` | `-q "WeChat"` | Search → deep intelligence report |
| `quick-lookup` | `-q "VPN"` | Search → return key metadata only |
| `explore-category` | `-q "games"` | Keyword search → structured listing (APKPure's category API is offline, so this searches, it does not browse categories) |

### Package-based Workflows (input package name)

| Workflow | Command | What it does |
|----------|---------|-------------|
| `download-latest` | `-p org.telegram.messenger` | Download latest with metadata |
| `download-version` | `-p <pkg> -v 10.5.1` | Download a specific version |
| `download-oldest` | `-p com.whatsapp` | Download oldest *listed* version (see note below) |
| `verify-and-download` | `-p com.whatsapp` | Verify exists → download |
| `download-and-verify` | `-p com.whatsapp` | Download → return SHA256 for verification |
| `app-report` | `-p org.telegram.messenger` | Full info + all versions |
| `info-and-versions` | `-p com.whatsapp` | Info + versions (alias for app-report) |
| `validate-package` | `-p com.whatsapp` | Check if package exists on APKPure |

### Intelligence & Analysis Workflows

| Workflow | Command | What it does |
|----------|---------|-------------|
| `app-intelligence` | `-p com.whatsapp` | Deep report: info + versions + file types + range |
| `version-audit` | `-p com.whatsapp` | Version comparison table |
| `compare-versions` | `-p com.whatsapp` | Version jump analysis for diff targeting |
| `check-update` | `-p <pkg> --current-version 2.25` | Check if update available |
| `security-scan` | `-p com.whatsapp` | Download + version analysis for vuln research |

### Batch & Discovery Workflows

| Workflow | Command | What it does |
|----------|---------|-------------|
| `batch-download` | `--packages "com.a,com.b"` | Download multiple apps at once |
| `batch-info` | `--packages "com.a,com.b"` | Get info for multiple apps |
| `batch-validate` | `--packages "com.a,com.b"` | Validate multiple package names |
| `trending-and-info` | — | List trending apps |

### Workflow Examples

```bash
# One-step: download by name
apkpure workflow download-by-name -q "Telegram"

# Deep intelligence report for reverse engineering
apkpure workflow app-intelligence -p org.telegram.messenger

# Security scan: download + analyze versions
apkpure workflow security-scan -p com.whatsapp

# Download oldest LISTED version (version history returns only ~20 recent releases,
# so this is the oldest available in the window, not the app's first release)
apkpure workflow download-oldest -p com.whatsapp

# Check if an update is available
apkpure workflow check-update -p com.whatsapp --current-version 2.25.1

# Validate multiple package names
apkpure workflow batch-validate --packages "com.whatsapp,org.telegram.messenger,com.fake.app"

# Explore apps in a category
apkpure workflow explore-category -q "VPN"
```

### Programmatic Workflows

```typescript
import { runWorkflow, listWorkflows } from "apkpure";

// List available workflows
const workflows = listWorkflows();

// Run a workflow
const result = await runWorkflow("download-by-name", {
  query: "Telegram",
}, { outputDir: "/tmp/apks" });

if (result.success) {
  const output = result.output as {
    app: string;
    packageName: string;
    version: string;
    filePath: string;
    sha256: string;
  };
  console.log(`Downloaded ${output.app} to ${output.filePath}`);
}
```

### AI Agent Workflows

```typescript
import { handleSkillRequest } from "apkpure";

// One-step: download by name
const result = await handleSkillRequest({
  action: "workflow",
  workflow: "download-by-name",
  params: { query: "Telegram" },
});

// Security scan
const scan = await handleSkillRequest({
  action: "workflow",
  workflow: "security-scan",
  params: { package: "com.whatsapp" },
});

// List workflows
const workflows = await handleSkillRequest({
  action: "list-workflows",
});
```


## Agent Integration Modes

This tool exposes **two distinct integration modes** for AI agents, depending on
whether a GUI is involved.

### Mode 1: Headless (no GUI)

Call capabilities directly — no running server, no GUI required.

**Via SDK (TypeScript/Node):**
```typescript
import { handleSkillRequest } from "apkpure";

const result = await handleSkillRequest({ action: "search", query: "Telegram" });
const detail = await handleSkillRequest({ action: "info", package: "org.telegram.messenger" });
const dl = await handleSkillRequest({
  action: "download",
  package: "org.telegram.messenger",
  outputDir: "/tmp/apks",
});
```

**Via CLI (shell):**
```bash
apkpure search telegram --json
apkpure info org.telegram.messenger --json
apkpure download org.telegram.messenger --json
```

### Mode 2: GUI Control (HTTP API)

When a GUI is running, the Agent can drive it remotely through a local HTTP server.
The server broadcasts state changes over SSE so the GUI reacts in real time.

**Step 1 — Start the server** (typically done by the GUI application on launch):
```bash
apkpure serve --port 13456
```

**Step 2 — Agent sends commands** (same schema as `handleSkillRequest`):
```bash
# Search
curl -X POST http://127.0.0.1:13456/api/action \
     -H "Content-Type: application/json" \
     -d '{"action":"search","query":"Telegram"}'

# Download
curl -X POST http://127.0.0.1:13456/api/action \
     -H "Content-Type: application/json" \
     -d '{"action":"download","package":"org.telegram.messenger","outputDir":"/tmp/apks"}'

# Health check
curl http://127.0.0.1:13456/api/status
```

**Step 3 — GUI subscribes to SSE** for live updates:
```javascript
const events = new EventSource("http://127.0.0.1:13456/api/events");
events.onmessage = (e) => {
  const { type, payload } = JSON.parse(e.data);
  // type: "action:start" | "action:complete" | "action:error"
  updateUI(type, payload);
};
```

**Available endpoints:**

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/action` | POST | Execute any skill action (JSON body = `SkillRequest`) |
| `/api/events` | GET | SSE stream — GUI subscribes for real-time state |
| `/api/status` | GET | Health check: `{"ok":true,"port":13456,"clients":N}` |

**Via SDK:**
```typescript
import { ApkPureServer } from "apkpure";

const server = new ApkPureServer(13456);
await server.start();
```

### Choosing a mode

| Scenario | Use |
|----------|-----|
| Agent running a workflow, no UI involved | Headless — `handleSkillRequest()` or CLI |
| Agent controlling a web/desktop UI | GUI control — `POST /api/action` to running server |
| CI/CD, scripts, batch processing | Headless — CLI with `--json` flag |
| Live demo with visible progress in UI | GUI control — GUI subscribes to `/api/events` |

## Common Options

| Flag | Description |
|------|-------------|
| `-p, --proxy <url>` | Override auto-detected proxy |
| `-m, --mode <mode>` | `android` (default, mobile API), `web` (website), `auto` (Android first, web fallback) |
| `-o, --output <dir>` | Download output directory (default: `~/.apkpure/downloads/`) |
| `-v, --version <ver>` | Download specific version |
| `-j, --json` | Output raw JSON instead of formatted text |

## Proxy

Auto-detected in order: environment variables (`HTTPS_PROXY`, `HTTP_PROXY`, `ALL_PROXY`, case-insensitive including lowercase) → Clash/Mihomo config files → port scan (7897, 7890, 1080, 1087, 10809...). Works behind GFW without any manual config.

Override if needed:

```bash
apkpure search telegram --proxy http://127.0.0.1:7897
```

## Typical Session

```bash
# 1. Find the app
apkpure search "signal messenger"
# → Found: org.thoughtcrime.securesms

# 2. Check details
apkpure info org.thoughtcrime.securesms
# → Version 7.0.0, 80MB, APK

# 3. Check available versions
apkpure versions org.thoughtcrime.securesms
# → 7.0.0 (latest), 6.48.2, 6.47.2, ...

# 4. Download
apkpure download org.thoughtcrime.securesms -o ./apks
# → Saved: ./apks/org.thoughtcrime.securesms-7.0.0.apk (SHA256: abc...)
```

Or use a workflow to do it all in one step:

```bash
apkpure workflow download-by-name -q "Signal"
# → Downloads Signal and returns file path + SHA256
```

## Troubleshooting

- **Start here**: run `apkpure doctor` — it reports the impersonation backend, the detected proxy, and live status for both the mobile API (what default commands use) and the website.
- **Cloudflare block / "Just a moment" / HTTP 403 on scraping**: no TLS-impersonation backend installed. Run `pip install curl_cffi`, then retry. Verify with `apkpure doctor`.
- **No results / connection error**: Proxy not detected. Pass `--proxy http://127.0.0.1:7897` or set `HTTPS_PROXY`. (The default Android path needs no proxy — this mostly affects `-m web` and the website fallback.)
- **Errors now include the underlying cause** (e.g. `curl: (7) Failed to connect …`), followed by a `run apkpure doctor` hint when the failure looks network/proxy-related.
- **Download fails**: CDN URLs expire. Re-run `info` first, then download immediately.
- **Version not found**: Run `versions` command to see what's available.

For architecture, API protocol, CSS selectors, and TypeScript types, see [references/advanced.md](references/advanced.md).
