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

- 239 unit tests pass (live end-to-end: search / info / versions / download /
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
