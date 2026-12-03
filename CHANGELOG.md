# Changelog

## 1.0.6 — CDN resilience made explicit and verified

Downloads now verify the finished file against the **API-declared byte size and
SHA-256** before accepting it, retry up to 4 times with backoff on any transient
CDN failure (403/5xx, socket reset, truncation, hash mismatch), re-fetch a fresh
signed URL between attempts (CDN links expire), and only fall back to the
browser-fingerprint transport within each attempt. Permission/no-space errors
still fail fast.

Verified by fault injection, not assertion: a local server that truncates the
first response was retried to a complete 10 000-byte file; a deliberately wrong
expected SHA-256 was rejected on all 4 attempts and left no stray file; the
unit suite injects truncation, corruption, 403, 503, socket reset and zero-byte
responses.

Also:
- `install.sh` rewritten: it checked for the wrong artifact (`dist/cli.js`) and
  recommended `npx apkpure`, which installs an unrelated npm package. It now
  links the real `bin/apkpure` into PATH.
- `bin/apkpure` and the skill's script launcher resolve symlinks, so an
  installed symlink on PATH still finds `dist/`.
- README reworked for listing on skill hubs (requirements matrix, reliability
  section, FAQ, contributing); added `skill-manifest.json`.
- `skills/apkpure/scripts/install-skill.sh`: one-line, self-contained installer
  for non-Claude-Code clients (`curl … | bash`). It ships the skill plus a
  bundled CLI (no `node_modules`), refuses to install if the CLI does not start,
  backs up the previous copy, and links `apkpure` onto PATH. `bin/install-skill.sh`
  runs the same installer from a plugin checkout without downloading.
- `skills/apkpure/scripts/apkpure.sh` now finds the bundled CLI in either layout
  (installed skill `dist/` or repo root), so an installed skill works from any
  directory.
- README split into `README.md` (English, default) and `README.zh-CN.md`
  (简体中文), with the marketplace install at the top and a copy-paste prompt
  for one-click skill installation on other agent clients.

## 1.0.5 — works on a bare install (no python/curl_cffi)

The most common "installed it and it doesn't work" case: a user installs the
plugin but has no `curl_cffi` (or no python at all). Every core command used to
fail with `ModuleNotFoundError`. The mobile API does **not** require a browser
TLS fingerprint — it validates the signed `Ual-Access-*` headers — so the
transport now falls back to plain Node/undici with the same signed headers.

Verified with a fake `python3` that reports "not found", and with no python on
PATH: `info`, `search`, `versions`, `trending`, `download`, every workflow, and
`contracts` all work. `doctor` now reports the active transport accurately
("node … mobile API OK"). This is now a permanent case in `verify-live.sh`.

Also:
- DNS-over-HTTPS resolution (`resolveViaDoh`) uses undici instead of shelling
  to `python3`, so it works on Windows too.
- The Node fallback is only used when the backend is *absent* (missing module /
  missing interpreter / broken library), never for a real TLS/proxy failure —
  so genuine network errors still surface.

## 1.0.4 — capability audit + live multi-case verification

Every surfaced capability is now exercised against the **real** API and CDN
(not mocks) by `scripts/verify-live.sh` (`npm run verify:live`), which repeats
read-only cases and checks output content, file integrity, concurrency, the
HTTP/SSE contract, and SDK parity.

### Fixed (found by the audit)

- **Search ranking**: results are relevance-ranked and de-cloned. Paid /
  "recommended" cards and same-named clones no longer lead. The official app is
  confirmed via the detail API's `is_official` + download count and floated to
  the top (`VLC`, `WhatsApp`, `Telegram`, `Instagram`, `YouTube`, `Spotify`,
  `微信` → WeChat, `支付宝` → Alipay all lead correctly in the live suite).
  Package-name queries put the exact package first. A nonsense query returns a
  single weak fallback, never the promo list.
- **`validate-package` semantics**: a non-existent package is a successful run
  with `valid: false`, not a workflow failure — agents branch on `output.valid`.
- **Primary asset selection**: when a release has multiple ABI/package variants,
  the primary download is the universal (multi-ABI) one, not a single-ABI split
  (previously a `armeabi-v7a` XAPK could win over the universal APK).
- **Downloads**: retry the browser-fingerprint transport too (four attempts
  total); reject 0-byte / truncated CDN responses; unique per-process temp
  files so concurrent same-dir downloads do not clobber each other.
- **Drift telemetry noise**: a nonsense search query no longer records protocol
  drift (it is a normal "no match"), and `contracts --json` `ok` matches the
  runtime check; test runs no longer pollute `~/.apkpure` (honours
  `APKPURE_STATE_DIR`).
- **Icons**: `iconUrl`/search icons were empty because the payload puts the image
  under nested `icon.original`; now falls back to it.
- **trending**: `detailUrl` is the human-facing store page and `packageName` is
  included (previously it pointed at an API URL a person cannot open).
- **`search --page`**: a non-integer/negative value is rejected with a clear
  message instead of leaking `null` into JSON and querying garbage.
- **`versions` (text)**: shows the primary asset's ABIs and a "+N other
  variants" hint so architecture-specific builds are discoverable.

### Added

- `scripts/verify-live.sh` — live multi-case verifier (queries × repeats,
  packages × repeats, every workflow, real downloads with SHA256 + zip CRC,
  concurrent downloads, error-message checks, SDK/handler parity).
- `scripts/verify-server.sh` — HTTP API + SSE contract verifier (21 cases).
- `npm run verify:live` / `verify:live:quick`.

## 1.0.3 — full capability audit

- `pickBestMatch` no longer downloads the promoted ad slot for name-based workflows.
- curl_cffi download path checks HTTP status (an expired-token empty 403 was
  reported as a successful 0-byte file).
- Concurrent downloads use unique temp files (fixes intermittent `rename ENOENT`
  in `verify-and-download` under parallel sessions).
- SSE client cleanup on abrupt disconnect (`clients` no longer leaks).
- Server emits `action:error` (not `action:complete`) for handler-reported failures.
- `download-oldest` is documented and reported as the oldest *listed* release.

## 1.0.2 — protocol drift detection

- `apkpure contracts` (field-level contract probe, backend signals, `--record`
  snapshot + diff, non-zero exit on drift).
- `doctor` prints a contract summary; `recordDrift()` runtime telemetry persisted
  to `~/.apkpure/drift-events.jsonl` (recurs ≥3× in 7d to count).
- `scripts/watch-contracts.sh` cron canary.
- Input normalization, download stream integrity/backpressure.

## 1.0.1 — make the default Android flow work again

- `get_app_detail`: JSON call (the Nano/Proto POST returns HTTP 555).
- `trending`: Android `get_top` feed (website is Cloudflare-blocked, and
  `get_market_rank` is empty on the live host).
- Surfaced underlying error causes; correct non-zero exit codes; layered doctor.
