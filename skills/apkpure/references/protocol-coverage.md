# Android Mobile Protocol Coverage

The Android client in this repository is based on the APKPure Android
`3.20.7901` APK and the two request stacks found in that APK. Coverage is
kept as public route tables so it can be checked against the reverse-engineered
command set instead of relying on a handful of high-level workflows.

| Protocol | APK route set | SDK coverage | Transport contract |
| --- | ---: | --- | --- |
| `ClientChannel4` | 108 `/v3/*` commands (103 direct assignments plus 5 assembled calls) | 108 named methods plus `call()`/`requestRaw()` | `hyapi.pureapk.com/v3`, `Ual-*` device headers, MD5 signature on POST, APK-specific GET/POST table |
| `ServerProtoBufV33` | 94 `/m/v3/*` paths (72 static calls plus runtime/CMS/upload paths) | 94 named methods plus `legacyCall()`/`legacyRaw()` | `api.pureapk.com/m/v3`, `X-*` device headers, JSON, Nano/binary, or multipart body/response |

The route tables are exported as `MOBILE_ANDROID_ROUTES` and
`MOBILE_LEGACY_ROUTES`. Every table entry is checked in unit tests for a
matching method and for its recorded HTTP verb. Unknown routes remain
available through the raw entry points, so a new APK command does not require
the response to be JSON before it can be called.

## High-level workflows

| Capability | Android route | SDK behavior |
| --- | --- | --- |
| Search | `GET /v3/search_query_new` | `search()` uses the Android client in `android`/`auto` mode. |
| Current app detail | `GET/POST /v3/get_app_detail` | `getInfo()` uses the JSON call (query `package_name` + `hl`, no body): the live host answers a Nano/Proto POST with HTTP 555. `getDetail({ binary: true })` still sends the Nano/Proto body and decodes the binary reply for deployments that speak it. |
| Batch app detail | `POST /v3/batch_get_app_detail` | `batchGetAppDetail()` accepts package names or a pre-encoded binary payload and returns the raw response. |
| Version history | `GET /v3/get_app_his_version` | `getVersions()` maps releases, preserves ABI/package variants, and prefers a universal asset as the primary URL. |
| Trending/ranking | `GET /v3/get_top` | `trending()` uses the Android home-rank feed in `android`/`auto` mode; `get_market_rank` returns an empty list on the live host and the website `/game-24h` page is hard-blocked by Cloudflare, so `get_top` is the working source. |
| Category/recommendation/CMS | Several `/v3/*` GET routes | `MobileClient` exposes named methods such as `getMarketCategory()`, `getAppCategory()`, `getAppRecommend()`, `getTopics()`, and `getTop()`. |
| Download | URL returned by an app asset | The SDK streams the signed API result’s CDN URL; no separate download RPC is required by the current flow. |
| Legacy account/comments/config | 94 `/m/v3/*` routes | Named `legacy*` methods preserve the APK’s GET/POST behavior; `legacyRaw()` and `legacyRawUrl()` are available for protobuf, upload, dynamic, and unknown response payloads. |
| Update, telemetry, and uploads | Old update GET, `pull_upgrade_config` Nano POST, tracking GET, and multipart comment/avatar POST | `autoUpdateConfig()`, `pullUpgradeConfig()`, `reportDownloadEvent()`, and `legacyMultipart*()` preserve the APK-specific wire format. |

The older `/m/v3/cms/app_version` path is therefore available as
`legacyCmsAppVersion()`, while the current high-level versions workflow uses
the newer `/v3/get_app_his_version` response contract.

## Protocol details

`ClientChannel4` defaults to POST. The APK explicitly marks a smaller set of
CMS and lookup commands as GET; the SDK keeps that distinction in the route
table. POST requests carry either JSON or the Nano/Proto binary payload. The
`AccessSignature` value is the APK’s hexadecimal MD5 calculation over
`body + timestamp + secret + nonce`; GET requests carry an empty signature and
no request body.

`ServerProtoBufV33` builds URLs under `https://api.pureapk.com/m/v3`, adds the
locale as `hl`, and selects GET when no request object/byte array is supplied.
Its headers include the APK’s `X-Auth-Key`, app/version/device fields, and one
`X-Abis` value per supported ABI. It does not use the `Ual-Access-*` signature
headers from `ClientChannel4`. Multipart calls use the APK’s `req_obj` and
`file` parts; dynamic upload URLs retain the same raw binary transport.

## Verification status

The route inventory was extracted from the installed APK’s decompiled
`ClientChannel4`, `ServerProtoBufV33`, `UrlParamV3`, and request-builder call
sites, then locked by the route-coverage tests. Current local verification is:

- 251 unit tests pass (live end-to-end: search / info / versions / download /
  all 24 workflows, including a downloaded XAPK verified by SHA256).
- TypeScript/tsup build passes and emits the public route tables and methods.
- Cloud phones running Android 13 with APKPure `3.20.7901` supplied the request
  headers and live route observations used by the implementation.
- The local MITM setup could observe request construction but could not obtain
  a complete upstream response from `hyapi.pureapk.com`; response models are
  therefore tested with captured/static protocol shapes and mocked transport,
  while raw response methods preserve unknown payloads.

This document describes the verified APK surface, not a claim that every
server-side endpoint is public or permanent.

## Detecting protocol drift

Because every response shape above is an **undocumented** contract, the SDK
checks the live responses against the exact fields its parsers consume. Three
layers, cheapest first:

1. **`apkpure doctor`** — one summary line after the usual checks:
   `Checking response contracts ... OK ✓` or `DRIFT ✗ (N/4 routes)`. Any
   `doctor` run is a lightweight canary.
2. **`apkpure contracts`** — a per-route report: HTTP status, fields the parser
   required but did not find, and the backend's protocol signals
   (`server`, `trpc-ret`, `trpc-error-msg`, `ual-trace-id`, `cf-ray`,
   `projecta-ipcountry`). `--json` emits the whole report; a non-OK contract
   exits 1, so CI/cron can treat it as a failed health check.
3. **`apkpure contracts --record`** — saves a snapshot to
   `~/.apkpure/contract-report.json`; the next run diffs against it and lists
   fields that used to be present and are now gone (`DRIFT vs last run`).

Runtime telemetry: the SDK's own parsers call `recordDrift()` whenever a
required field is missing mid-command (an app with no version, a version list
that parses to zero rows, an empty search for a non-empty query). Observations
persist to `~/.apkpure/drift-events.jsonl`, so `contracts` invoked from a
different process still sees degradation produced by real `search`/`download`
traffic. A field must recur ≥ 3 times within 7 days to count as drift (one miss
is treated as a transient), and it folds into a `runtime` check that also
fails the exit code. After fixing a parser, clear the log:
`rm -f ~/.apkpure/drift-events.jsonl`.

When a report shows `drift`/`error`:

| Signal | Likely cause | Fix |
| --- | --- | --- |
| `HTTP 555` on `get_app_detail` | Nano/Proto body rejected again | switch `getDetail()` back to the JSON call (it already is the default) |
| `missing app_detail.<field>` | field renamed/removed | update the mapping in `src/core/apkpure.ts` |
| `missing data.data.0.data` on search | search feed reshaped | update `search()` traversal / `types/api.ts` |
| `trpc-ret` / `trpc-error-msg` present on an error | backend rejects request shape (headers/signature) | check `src/utils/headers.ts` signing |
| `projecta-ipcountry` shifts unexpectedly | CORS/geo gating | verify the proxy / `X-Country` |

Keep the required-path lists in `src/core/contracts.ts` in lockstep with the
parsers: they are the contract, and a wrong list either hides real drift or
cries wolf.
