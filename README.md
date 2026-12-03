# APKPure Skills — `apkpure`

**English** · [简体中文](README.zh-CN.md)

A Claude Code **skill/plugin + CLI + TypeScript SDK** to search, inspect, and
download Android APKs/XAPKs from [APKPure](https://apkpure.com). Works with no
login, no proxy, and no extra runtime dependency; downloads are verified
end-to-end against the API's declared size and SHA-256.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js >=20](https://img.shields.io/node/v/apkpure.svg)](https://nodejs.org/)
[![Live-tested](https://img.shields.io/badge/live--tested-74%20cases%20passing-brightgreen)](#verifying-it-actually-works)
[![Workflows](https://img.shields.io/badge/workflows-24-blue)](#workflows)

---

## Install

### 1. Claude Code — plugin (recommended)

Two commands inside Claude Code (or a shell where the `claude` CLI works):

```bash
claude plugin marketplace add android-security-engineer/ApkPureSkills
claude plugin install apkpure@ApkPureSkills
```

Restart Claude Code (or start a new session) so the plugin's `bin/` lands on
`PATH`. You then get the `/apkpure` slash command, the `apkpure` skill with all
24 workflows, and the `apkpure` CLI.

<details>
<summary>No <code>claude</code> CLI? Do it inside the app</summary>

In an interactive Claude Code session, just send **`/plugin`** and follow the
prompts: *Marketplace* → `android-security-engineer/ApkPureSkills` → install
`apkpure`. Or paste this into the AI and let it run the two commands above.
</details>

Update and clean-up:

```bash
claude plugin update apkpure@ApkPureSkills   # restart to apply
claude plugin uninstall apkpure@ApkPureSkills
```

### 2. Any other agent client — prompt-based skill install

For clients that are not Claude Code (other agent CLIs, IDE agents, web agents,
custom assistants) but read a skills directory such as `~/.claude/skills/`:
paste the prompt below into the agent. It installs a **self-contained** copy of
the skill (bundled CLI included, no `npm install`, no `node_modules`) and puts
`apkpure` on `PATH`.

> **Copy this prompt:**
>
> ```text
> Install the APKPure agent skill on this machine.
>
> Run exactly this command, then show me its output:
>
>   curl -fsSL https://raw.githubusercontent.com/android-security-engineer/ApkPureSkills/main/skills/apkpure/scripts/install-skill.sh | bash
>
> What it does (read before running):
>   - Downloads the skill from the android-security-engineer/ApkPureSkills repository.
>   - Installs a self-contained copy into ~/.claude/skills/apkpure/ (SKILL.md, references/, and
>     a bundled dist/cli.cjs so no npm install or node_modules is needed).
>   - Links `apkpure` into ~/.local/bin/ and creates ~/.apkpure/downloads/.
>   - It does not read or write anything else. Node.js >= 20 is required.
>
> Customise by appending flags to the pipeline:
>   | bash -s -- --dest <skills-root> --bin-dir <path-dir> --ref <branch-or-tag> --no-link
>
> After it finishes:
>   1. Verify with: apkpure doctor
>   2. Tell me the installed version (apkpure --version) and whether PATH needs a reload.
>   3. Load the skill: read <skills-root>/apkpure/SKILL.md, then use it for Android APK
>     search/download requests (run `apkpure <command>`, never a browser).
> ```

The same one-liner works by hand, with no agent involved:

```bash
curl -fsSL https://raw.githubusercontent.com/android-security-engineer/ApkPureSkills/main/skills/apkpure/scripts/install-skill.sh | bash
```

The installer is idempotent: a re-run moves the old copy to `apkpure.bak-<timestamp>`
and replaces it. It refuses to install a copy whose CLI does not start.

### 3. From source (a checkout you want to run directly)

`dist/` is committed, so a clone already runs — no build needed:

```bash
git clone https://github.com/android-security-engineer/ApkPureSkills.git
cd ApkPureSkills
./bin/apkpure search telegram        # runs dist/cli.cjs; works even via a symlink
./install.sh                         # optional: links apkpure into ~/.local/bin
```

Rebuild after editing the source with `npm install && npm run build`.

> **Note:** The npm package name `apkpure` is owned by an **unrelated** project.
> Do **not** run `npm install -g apkpure` or `npx apkpure` — those install a
> different package. Use the marketplace plugin, the installer above,
> `install.sh`, or `bin/apkpure`.

### What each method ships

| Method | Skill | `apkpure` CLI | Slash command | Auto-updates |
| --- | :---: | :---: | :---: | :---: |
| Claude Code plugin | ✅ | ✅ `bin/` on PATH | ✅ `/apkpure` | `claude plugin update` |
| Prompt / `install-skill.sh` | ✅ self-contained | ✅ linked into `~/.local/bin` | — | re-run installer |
| Clone + `install.sh` | ✅ (in repo) | ✅ linked | — | `git pull` |

| Feature | How |
| --- | --- |
| 🔍 Search / info / versions | Mobile app backend, relevance-ranked, official app first |
| ⬇️ Download APK/XAPK/APKS | SHA-256 + size verified, auto-retry on CDN failure |
| 🔥 Trending, version history | Mobile home-rank feed and version-history endpoints |
| 🧩 24 workflows | `download-by-name`, `app-intelligence`, `security-scan`, `batch-download`, … |
| 🧠 Agent-native | Headless CLI/JSON + programmatic SDK + local HTTP/SSE server |
| 🛡️ Self-diagnosing | `doctor` and `contracts` detect protocol drift before it breaks you |

---

## Quick Start

Inside Claude Code (after the plugin install):

```
/apkpure search telegram
```

Or use the CLI directly (after any install method):

```bash
# Search
apkpure search "whatsapp"
apkpure search "微信" --page 2

# Get app details (includes supported CPU architectures)
apkpure info com.whatsapp

# List all versions
apkpure versions org.telegram.messenger

# Download latest APK/XAPK
apkpure download com.whatsapp

# Download a specific version to a custom directory
apkpure download org.telegram.messenger -v 10.5.1 -o ~/Downloads

# Output as JSON (for scripting)
apkpure search telegram --json
```

Running a checkout without linking it: `node dist/cli.cjs <command>`.

---

## CLI Reference

### Global Options

| Option | Description | Default |
|--------|-------------|---------|
| `-m, --mode <mode>` | Data source: `android` (default), `web`, or `auto` (Android first, web fallback). Legacy `api`/`scraping` aliases still work | `android` |
| `-p, --proxy <url>` | HTTP proxy URL | auto-detected |
| `-j, --json` | Output raw JSON | — |

### Commands

#### `search <query>`

Search for apps on APKPure.

```bash
apkpure search "telegram"
apkpure search "微信" --page 2 --json
```

| Option | Description | Default |
|--------|-------------|---------|
| `--page <num>` | Page number | `1` |

#### `info <package>`

Get detailed information about an app.

```bash
apkpure info com.whatsapp
apkpure info org.telegram.messenger --json
```

#### `download <package>`

Download an APK or XAPK file.

```bash
apkpure download com.whatsapp
apkpure download org.telegram.messenger -v 10.5.1 -o ~/Downloads
```

| Option | Description | Default |
|--------|-------------|---------|
| `-o, --output <dir>` | Output directory | `~/.apkpure/downloads` |
| `-v, --version <ver>` | Specific version to download | latest |

#### `versions <package>`

List all available versions of an app.

```bash
apkpure versions org.telegram.messenger
```

#### `trending`

List trending apps.

```bash
apkpure trending
```

#### `doctor`

Diagnose the anti-scraping setup: TLS-impersonation backend, proxy, and a live
connectivity test against apkpure.com. Run it first when search/download fails.

```bash
apkpure doctor
```

#### `contracts`

Probe the mobile API response shapes and report field drift. See
[Protocol Drift Detection](#protocol-drift-detection).

```bash
apkpure contracts           # per-route OK / drift / error
apkpure contracts --json    # machine-readable; exits 1 on drift
```

#### `serve`

Start the local HTTP API + SSE server for GUI control mode (default port 13456).

```bash
apkpure serve --port 13456
curl -s http://127.0.0.1:13456/api/status
```

---

## Data Sources: Android (default) · Web · iOS (not available)

All commands default to the **Android mobile API** (`hyapi.pureapk.com/v3`,
same backend the APKPure Android app uses) — no login, no proxy needed:

- `search`, `info`, `download` work out of the box, including a supported-CPU
  architecture list (`Architectures: arm64-v8a, armeabi-v7a, …`) on `info`.
- `info` reports the latest asset and supported CPU architectures. The mobile
  version-history endpoint may return multiple ABI/package assets for one
  release; `versions` preserves them under `variants` and prefers a universal
  asset as the primary download when available.
- `trending` uses the Android home-rank feed (`get_top`) in `android`/`auto`
  mode and falls back to the website only in `auto` mode. The website's
  `/game-24h` page is hard-blocked by Cloudflare, and `get_market_rank` returns
  an empty list on the live host, so `get_top` is the working trending source.

See [the Android protocol coverage matrix](skills/apkpure/references/protocol-coverage.md)
for the exact implemented boundary, historical compatibility evidence, and
unverified mobile capabilities.

Use `-m web` to force the website channel, or `-m auto` for Android-first with
web fallback. If the mobile version-history request fails in `auto` mode,
`versions` also falls back to the website. The website (`apkpure.com`) sits
behind Cloudflare — when it is unreachable in your network, Android-default
commands still work; only `-m web` (and auto-mode version fallback) are
affected. `apkpure doctor` tests both channels separately, so a website block
does not look like a total outage. Install `pip install curl_cffi` for the best
website-channel reliability.

**iOS:** not available — APKPure has no iOS store protocol to implement against
(the APKPure iOS app is a dual-install hub, not a store frontend of its own).
Regardless of which iOS identifiers you borrow from it, there is no independent
iOS backend result set to query. The mobile API below is reached with Android
identifiers only. If you need an iOS-specific result set, use a dedicated iOS
store (e.g. Apple's App Store API); this tool intentionally does not simulate
one.

## Reliability Under a Flaky CDN

Downloads are not fire-and-forget. APKPure's CDN occasionally serves a truncated
body, an error page with `200`, or a stale-token `403`. Every download is
handled as follows:

1. **End-to-end integrity** — the API states each asset's exact byte size and
   SHA-256, and the file on disk must match **both** before it is accepted. A
   short/long body or a corrupt-but-full-length file is rejected, not silently
   kept.
2. **Retry with backoff** — up to 4 attempts (0.6 s → 5.4 s). Retryable:
   `403/404/408/429/5xx`, socket reset, TLS blip, size/sha mismatch. Not retried:
   permission/no-space errors (they surface immediately).
3. **Fresh signed URL** — on a retry the client re-asks the API for a new
   download URL, because CDN links are signed and short-lived; hammering an
   expired URL would just fail again.
4. **Transport fallback** — a plain-Node attempt that gets JA3-blocked retries
   with the browser-fingerprint transport.
5. **Atomic publish** — the file is written to a unique per-process temp file
   and renamed into place, so concurrent sessions and interrupted downloads never
   leave a half-written `.apk`.

This is verified by fault injection, not just asserted: `verify-live.sh` compares
each downloaded file against the API's declared SHA-256 and size, and the unit
suite injects truncation, corruption, `403`, `503`, socket resets and zero-byte
responses.

## Requirements & Support Matrix

| Requirement | Value |
| --- | --- |
| Runtime | Node.js **>= 20** (bundled, self-contained `dist/cli.cjs`) |
| Extra dependencies | **None** for search/info/versions/trending/download |
| Optional | python + `curl_cffi` (or curl-impersonate) — only for the website channel (`-m web`) |
| OS | Linux, macOS, Windows (paths, symlinks, rename semantics handled) |
| Network | No proxy required for the default mobile API; proxy auto-detected if present |
| Login/API key | None |

## Verifying It Actually Works

`scripts/verify-live.sh` hits the real API and CDN (not mocks) across ~74
cases — several queries and packages, both file types, **every one of the 24
workflows**, real downloads checked against the **API-declared SHA-256 and
size** plus zip structure, concurrent same-directory downloads, the HTTP/SSE
contract, SDK/handler parity, **a no-dependency install** (no python on PATH),
and error-message checks — repeating read-only cases to catch flakiness. The
unit suite additionally covers CDN fault injection (truncation, corruption,
403/503, socket reset, zero-byte).

```bash
npm run verify:live         # full (includes downloads)
npm run verify:live:quick   # skip downloads
REPEATS=3 npm run verify:live
```

## Protocol Drift Detection

Every response shape this tool reads is an undocumented APKPure contract, so a
renamed field or a changed route silently degrades results (an app with no
version, a version list that parses to zero rows) instead of raising an error.
To make that observable:

```bash
apkpure doctor              # includes one contract summary line
apkpure contracts           # per-route report: OK / drift / error + backend signals
apkpure contracts --record  # save ~/.apkpure/contract-report.json, diff on next run
apkpure contracts --json    # machine-readable; exits 1 on drift
```

`contracts` probes `search_query_new`, `get_app_detail`,
`get_app_his_version`, and `get_top`, checks the exact dotted fields the
parsers consume, and prints backend protocol headers (`Trpc-Ret`,
`Trpc-Error-Msg`, `Ual-Trace-Id`, `Server`) so a signature/header rejection is
distinguishable from a shape change. The SDK's own parsers also call
`recordDrift()` on silent degradation; the next `contracts` run folds those
into a `runtime` check.

For scheduled monitoring use `scripts/watch-contracts.sh` (cron/systemd; non-zero
exit on drift). Details and a fix-by-signal table are in
[protocol-coverage.md](skills/apkpure/references/protocol-coverage.md#detecting-protocol-drift).

## Anti-Scraping / Cloudflare Bypass

APKPure has two front doors with different protection:

- **Android mobile API** (`hyapi.pureapk.com`, the default) is protected by
  Cloudflare **plus** a signed-header protocol (`Ual-Access-*`, MD5 of
  body + timestamp + secret + nonce). The SDK passes both: requests go out
  with a real browser TLS fingerprint (`curl_cffi`, Chrome 136) pinned to the
  genuine Cloudflare IPs (resolved via Cloudflare DoH to bypass polluted local
  DNS), with full Android device/signature headers. No proxy needed, and no
  extra runtime dependency: if python/curl_cffi is missing the client falls back
  to a plain Node transport (the API validates the signed headers, not the TLS
  fingerprint).
- **Website** (`apkpure.com`, used by `-m web` and as the fallback) is behind
  **Cloudflare** TLS-fingerprinting (JA3/JA4) — plain Node/OpenSSL requests are
  blocked regardless of the HTTP headers they send. The tool solves this in
  layers:
  - **Search & info** default to the mobile API (`hyapi.pureapk.com`), which the
    SDK reaches with browser-TLS impersonation + genuine-IP resolution (see
    above), so they work with zero setup.
  - **Web-scraping fallback & downloads** use a real browser TLS fingerprint via
    an external impersonation backend when one is installed, and fall back to
    Node (with a full Chrome header set) otherwise. If Cloudflare blocks the
    fallback, you get an actionable error instead of silent junk HTML.

Install **one** backend for maximum reliability — it's auto-detected, no config:

```bash
pip install curl_cffi          # recommended, cross-platform
# or curl-impersonate: https://github.com/lwthiker/curl-impersonate
```

Verify with `apkpure doctor`. Optional overrides: `APKPURE_IMPERSONATE`
(`auto`|`node`|`curl_cffi`|`curl-impersonate`|`<path>`) and
`APKPURE_IMPERSONATE_TARGET` (`chrome`, `chrome131`, …). Full details in
[skills/apkpure/references/advanced.md](skills/apkpure/references/advanced.md#anti-scraping--cloudflare-bypass).

---

## Workflows

24 built-in workflows for common multi-step operations. Each workflow chains
multiple SDK calls into a single command.

### Listing Workflows

```bash
apkpure workflows
```

### Running a Workflow

```bash
apkpure workflow download-by-name --query "Telegram"
```

### Available Workflows

#### Search-based (input app name, no package name needed)

| Workflow | Input | Description |
|----------|-------|-------------|
| `download-by-name` | `-q <name>` | Search by name, download best match |
| `search-and-download` | `-q <query>` | Search and download, return composed result |
| `search-and-info` | `-q <query>` | Search and get detailed info in one call |
| `search-and-report` | `-q <query>` | Search + info + versions without package name |
| `search-intelligence` | `-q <query>` | Search + deep intelligence report |
| `quick-lookup` | `-q <query>` | Search + return key metadata only |
| `explore-category` | `-q <query>` | Keyword search → structured listing (not a live category browse) |

#### Package-based (input package name)

| Workflow | Input | Description |
|----------|-------|-------------|
| `app-report` | `-p <package>` | Full info + all available versions |
| `download-latest` | `-p <package>` | Download latest with app metadata in result |
| `download-version` | `-p <pkg> -v <ver>` | Download a specific version |
| `download-oldest` | `-p <package>` | Download oldest *listed* version for vuln research |
| `verify-and-download` | `-p <package>` | Verify app exists before downloading |
| `download-and-verify` | `-p <package>` | Download + return SHA256 for integrity check |
| `info-and-versions` | `-p <package>` | Get info + all versions |
| `validate-package` | `-p <package>` | Check if package exists on APKPure |

#### Intelligence & Analysis

| Workflow | Input | Description |
|----------|-------|-------------|
| `app-intelligence` | `-p <package>` | Deep report: info + versions + file types + range |
| `version-audit` | `-p <package>` | Version comparison table for diff analysis |
| `compare-versions` | `-p <package>` | Version jump analysis for diff targeting |
| `check-update` | `-p <pkg> --current-version` | Check if update available |
| `security-scan` | `-p <package>` | Download + version analysis for vuln research |

#### Batch & Discovery

| Workflow | Input | Description |
|----------|-------|-------------|
| `batch-download` | `--packages <csv>` | Download multiple apps at once |
| `batch-info` | `--packages <csv>` | Get info for multiple apps |
| `batch-validate` | `--packages <csv>` | Validate multiple package names |
| `trending-and-info` | — | List trending apps |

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

> **Note:** Programmatic import (`import from "apkpure"`) requires building from source and referencing the local package. It is not available via the npm registry.

---

## Proxy Auto-Detection

Works behind GFW without any configuration. The SDK auto-detects proxy settings in this order:

1. **Environment variables:** `HTTPS_PROXY`, `HTTP_PROXY`, `ALL_PROXY` (case-insensitive, including lowercase variants)
2. **Clash config:** Reads `mixed-port` from Clash/Mihomo config directories
3. **Port scan:** Checks common proxy ports (7897, 7890, 1080, 1087, 10809, etc.) on localhost

Override with `--proxy` flag if auto-detection fails:

```bash
apkpure search telegram --proxy http://127.0.0.1:7890
```

---

## Programmatic SDK

Use as a Node.js library (requires building from source):

```typescript
import { ApkPure } from "apkpure";

const sdk = new ApkPure({ mode: "android" }); // or "web", or "auto" (Android first, web fallback)

// Search
const { apps } = await sdk.search("telegram");

// Get app details
const detail = await sdk.getInfo("org.telegram.messenger");

// Download
const result = await sdk.download("com.whatsapp", {
  outputDir: "/path/to/downloads",
  version: "2.24.5",  // optional, defaults to latest
  onProgress: (downloaded, total) => {
    console.log(`${(downloaded / total * 100).toFixed(1)}%`);
  },
});
console.log(`Downloaded: ${result.filePath}`);
console.log(`SHA-256: ${result.sha256}`);

// List versions
const versions = await sdk.getVersions("org.telegram.messenger");
```

> **Note:** Programmatic import requires building from source and referencing the local package. The `apkpure` name on npm is an unrelated package.

---

## AI Agent Integration

Built-in skill handler for AI agents (Claude, GPT, etc.):

```typescript
import { handleSkillRequest } from "apkpure";

const result = await handleSkillRequest({
  action: "download",
  package: "com.whatsapp",
  outputDir: "/tmp/apks",  // optional, defaults to ~/.apkpure/downloads
});
```

Supported actions: `search`, `info`, `download`, `versions`, `trending`, `workflow`, `list-workflows`.

### SDK Types

```typescript
interface AppInfo {
  packageName: string;
  name: string;
  version: string;
  versionCode?: number;
  size?: number;
  iconUrl?: string;
  description?: string;
  developer?: string;
  rating?: string;
  category?: string;
}

interface AppDetail extends AppInfo {
  downloadUrl: string;
  fileType: "apk" | "xapk" | "apks";
  screenshots?: string[];
  updateDate?: string;
  requiresAndroid?: string;
  olderVersions?: AppVersion[];
  /** CPU ABIs the file supports (universal APK covers all; XAPK bundles them) */
  nativeCode?: string[];
}

interface AppVersion {
  version: string;
  versionCode: number;
  downloadUrl: string;
  fileSize?: string;
  type: "apk" | "xapk" | "apks";
  nativeCode?: string[];
  updateDate?: string;
  whatsNew?: string;
  variants?: AppVersionVariant[];
}

interface AppVersionVariant {
  downloadUrl: string;
  fileSize?: string;
  type: "apk" | "xapk" | "apks";
  nativeCode?: string[];
}

interface DownloadOptions {
  outputDir: string;
  version?: string;
  fileName?: string;
  onProgress?: (downloaded: number, total: number) => void;
}

interface DownloadResult {
  filePath: string;
  packageName: string;
  version: string;
  fileType: string;
  fileSize: number;
  sha256: string;
}
```

---

## FAQ

**Do I need a proxy or VPN?** No. The default Android mobile API is reached
directly; a local proxy (Clash etc.) is auto-detected and used if present.

**Do I need python / curl_cffi?** No. Everything except the website channel
(`-m web`) works on plain Node. Install `curl_cffi` only if you need web scraping.

**Which install method should I pick?** Claude Code → the marketplace plugin
(three word commands, auto-updates). Any other agent client → the prompt in
[Install](#install), which runs `install-skill.sh`. Custom setups → clone +
`install.sh`.

**Is `apkpure` on PATH after the plugin install?** Yes, via the plugin's `bin/`
directory — restart Claude Code once after installing. If it is still not found,
invoke `bash "$(ls -d ~/.claude/plugins/cache/*/apkpure/*/bin/apkpure | head -1)"`.

**Why does `-m web` fail?** The apkpure.com website is behind a Cloudflare
JA3/JA4 fingerprint gate that blocks non-browser TLS. The default channel does
not touch it.

**Is the downloaded file safe / complete?** Each download is checked against the
asset's API-declared byte size and SHA-256; a truncated or corrupt file is
rejected and retried. The result includes the SHA-256 so you can verify it
independently.

**Why is the trending feed not the website's "24h" list?** That page is
Cloudflare-blocked; the tool uses the mobile home-rank feed instead.

**Does it violate APKPure's terms?** This tool speaks the same public endpoints
the APKPure Android app uses. Respect APKPure's terms and the apps' licenses; you
are responsible for what you download and how you use it.

**A field/route changed and results look empty.** Run `apkpure contracts` — it
reports exactly which expected field disappeared.

## Publishing to Skill Hubs

This repo is packaged to drop into any Agent Skill hub: a single
`skills/apkpure/SKILL.md`, a self-contained `dist/cli.cjs`, a one-line
`install-skill.sh`, a hub manifest (`skill-manifest.json`), and the Claude Code
plugin/marketplace manifests. See [docs/PUBLISHING.md](docs/PUBLISHING.md) for
the checklist, frontmatter rules, version-consistency list, and the npm-name
caveat.

## Contributing & Development

```bash
npm install
npm run build        # tsup → self-contained dist/cli.cjs
npm test             # 277 unit tests (incl. CDN fault injection)
npm run verify:live  # ~74 live cases against the real API/CDN
```

`dist/` is committed so the plugin works straight from a clone with no build
step. The skill lives in `skills/apkpure/SKILL.md`; protocol notes and drift
diagnostics are in `skills/apkpure/references/`.

---

## License

MIT
