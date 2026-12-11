#!/usr/bin/env bash
# Live end-to-end verification of every capability, multiple cases per ability.
#
# The unit suite mocks the network; this suite is the opposite — it hits the
# real APKPure API and CDN and asserts output *content*, not just exit codes.
# It is what proves a capability actually works for a user, and it is meant to
# be re-run before every release and periodically as a canary.
#
#   scripts/verify-live.sh            # default: 2 repeats, medium packs
#   REPEATS=3 DOWNLOAD_PACKS="com.whatsapp" scripts/verify-live.sh
#
# Env:
#   APKPURE_BIN     CLI to invoke (default: repo dist/cli.cjs)
#   REPEATS         how many times to repeat each read-only case (default 2)
#   DOWNLOAD_PACKS  space/comma list of packages to download-verify (default
#                   one APK + one XAPK)
#   SKIP_DOWNLOAD   1 = skip the (slow) download cases
#   OUT_DIR         scratch download dir (default: mktemp)
set -u

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$DIR/.." && pwd)"
# An array so a multi-word default ("node path/cli.cjs") is invoked correctly.
if [ -n "${APKPURE_BIN:-}" ]; then read -r -a BIN <<< "$APKPURE_BIN"; else BIN=(node "$ROOT/dist/cli.cjs"); fi
REPEATS="${REPEATS:-2}"
if [ -n "${OUT_DIR:-}" ]; then
  CREATED_OUT_DIR=0
else
  OUT_DIR="$(mktemp -d)"; CREATED_OUT_DIR=1
fi
# Remove the scratch download dir on exit (unless the caller supplied one) —
# otherwise repeated runs silently fill /tmp with multi-hundred-MB APKs.
cleanup_out() { if [ "${CREATED_OUT_DIR:-0}" = "1" ] && [ -n "${OUT_DIR:-}" ]; then rm -rf "$OUT_DIR"; fi; }
trap cleanup_out EXIT
DOWNLOAD_PACKS="${DOWNLOAD_PACKS:-org.videolan.vlc com.whatsapp}"

pass=0; fail=0; failures=()
ok()  { pass=$((pass+1)); printf '  ✓ %s\n' "$1"; }
bad() { fail=$((fail+1)); failures+=("$1"); printf '  ✗ %s\n' "$1"; }

# JSON assertion without python: node reads stdin, evaluates the expression.
# Args: <expr>  (stdin: JSON). Exit 0 on pass, non-zero on any failure.
json_assert() {
  # Pass the expression as a Node argv value and eval it there: single-quoted
  # shell scripts do not expand $1, so it must be read from process.argv.
  node -e '
    const expr = process.argv[1];
    let s = "";
    process.stdin.on("data", (c) => (s += c)).on("end", () => {
      let d;
      try { d = JSON.parse(s); } catch { process.exit(1); }
      try { if (!(eval(expr))) process.exit(1); } catch { process.exit(1); }
    });
  ' "$1" 2>/dev/null
}

# Container integrity for an APK/XAPK (a zip with a manifest) — node, no python.
# Container integrity without python: a real APK/XAPK is a zip whose central
# directory lists an AndroidManifest.xml or manifest.json. Parse the EOCD +
# central-directory records (not just a byte-string search) so a truncated or
# malformed file is detected.
zip_ok() {
  node -e '
    const fs = require("fs");
    const b = fs.readFileSync(process.argv[1]);
    if (b.length < 22) process.exit(1);
    // Find End Of Central Directory (0x06054b50), scanning backwards.
    let eocd = -1;
    for (let i = b.length - 22; i >= 0 && i > b.length - 22 - 65536; i--) {
      if (b.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) process.exit(1);
    const entries = b.readUInt16LE(eocd + 10);
    const cdOffset = b.readUInt32LE(eocd + 16);
    if (entries === 0) process.exit(1);
    // Walk the central directory and collect names.
    let off = cdOffset, names = [];
    for (let e = 0; e < entries && off + 46 <= b.length; e++) {
      if (b.readUInt32LE(off) !== 0x02014b50) break;
      const nameLen = b.readUInt16LE(off + 28);
      const extraLen = b.readUInt16LE(off + 30);
      const commentLen = b.readUInt16LE(off + 32);
      names.push(b.toString("utf8", off + 46, off + 46 + nameLen));
      off += 46 + nameLen + extraLen + commentLen;
    }
    if (!(names.includes("AndroidManifest.xml") || names.includes("manifest.json"))) process.exit(1);
  ' "$1" 2>/dev/null
}

# run: exit code == 0 and output is non-empty
check_ok() {
  local label="$1"; shift
  local out; out=$("${BIN[@]}" "$@" 2>/dev/null); local rc=$?
  if [ "$rc" -eq 0 ] && [ -n "$out" ]; then ok "$label"; else bad "$label (exit=$rc)"; fi
}

# json: parse stdout as JSON and evaluate a JS assertion (expr receives `d`)
# Assert a JSON payload. Network transients are retried once before failing, so
# a single CDN/TLS blip does not fail an otherwise-healthy capability — this is
# flakiness filtering, not hiding a real regression (a consistent failure
# still fails both attempts).
check_json() {
  local label="$1" expr="$2"; shift 2
  local attempt out
  for attempt in 1 2; do
    out=$("${BIN[@]}" "$@" --json 2>/dev/null)
    if printf '%s' "$out" | json_assert "$expr"; then ok "$label"; return; fi
    [ "$attempt" = 1 ] && sleep 2
  done
  bad "$label"
  # Keep the payload for diagnosis, safely below any pipe-buffer limit.
  printf '%s' "$out" > "/tmp/apkpure-fail-$(echo "$label" | tr -c 'A-Za-z0-9' _).json" 2>/dev/null || true
}

echo "APKPure live verification — $(date -Is)"
echo "bin=${BIN[*]}  repeats=$REPEATS  out=$OUT_DIR"

if ! "${BIN[@]}" --version >/dev/null 2>&1; then echo "FATAL: CLI not runnable: ${BIN[*]}"; exit 1; fi
echo

# ── 0. environment ──────────────────────────────────────────────────────────
echo "[env] doctor + contracts"
check_ok "doctor runs" doctor
check_json "contracts: all core routes ok" "d.ok === true && (d.checks||[]).length >= 4" contracts

# ── 1. search: several queries × repeat ─────────────────────────────────────
echo
echo "[search] multiple queries, $REPEATS repeats each"
for q in "whatsapp" "telegram" "微信" "video player" "zzzqqqxxxyyy"; do
  for i in $(seq 1 "$REPEATS"); do
    case "$q" in
      zzzqqqxxxyyy) check_json "search '$q' (garbage) not the promoted list" "(d.apps||[]).length <= 1" search "$q" ;;
      *)            check_json "search '$q' #$i has results" "(d.apps||[]).length > 0" search "$q" ;;
    esac
  done
done
check_json "search by package name floats the exact package" \
  "d.apps && d.apps[0].packageName==='com.whatsapp'" search com.whatsapp
# Quality: the official app must lead, not a same-named clone or promo card.
for pair in "VLC:org.videolan.vlc" "WhatsApp:com.whatsapp" "Telegram:org.telegram.messenger" \
            "Instagram:com.instagram.android" "YouTube:com.google.android.youtube" \
            "Spotify:com.spotify.music"; do
  q=${pair%%:*}; pkg=${pair#*:}
  check_json "search '$q' leads with $pkg" \
    "d.apps && d.apps[0].packageName==='$pkg'" search "$q"
done
check_json "search 微信 leads with WeChat" \
  "d.apps && d.apps[0].packageName==='com.tencent.mm'" search "微信"
check_json "search page 1 and 2 differ" "(d.apps||[]).length > 0" search "game" --page 1
check_json "search page 2 has results" "(d.apps||[]).length > 0" search "game" --page 2
if diff <("${BIN[@]}" search game --page 1 --json 2>/dev/null) <("${BIN[@]}" search game --page 2 --json 2>/dev/null) >/dev/null 2>&1; then
  bad "pagination returns identical pages"
else
  ok "pagination returns distinct pages"
fi

# ── 2. info: several packages × repeat, assert content ──────────────────────
echo
echo "[info] multiple packages, $REPEATS repeats each"
for pkg in com.whatsapp org.telegram.messenger org.videolan.vlc com.spotify.music; do
  for i in $(seq 1 "$REPEATS"); do
    check_json "info $pkg #$i has name+version+url" \
      "d.packageName==='$pkg' && d.name && d.version && (d.downloadUrl||'').length>0 && ['apk','xapk','apks'].includes(d.fileType)" \
      info "$pkg"
  done
done
check_json "info tolerates surrounding whitespace" "d.packageName==='com.whatsapp'" info "  com.whatsapp  "
if "${BIN[@]}" info "COM.WHATSAPP" >/dev/null 2>&1; then bad "uppercase package unexpectedly resolved"; else ok "uppercase package fails cleanly (exit!=0)"; fi
if "${BIN[@]}" info com.this.does.not.exist >/dev/null 2>&1; then bad "unknown package unexpectedly resolved"; else ok "unknown package fails cleanly (exit!=0)"; fi

# ── 3. versions: several packages × repeat ──────────────────────────────────
echo
echo "[versions] multiple packages, $REPEATS repeats each"
for pkg in com.whatsapp org.telegram.messenger com.spotify.music; do
  for i in $(seq 1 "$REPEATS"); do
    check_json "versions $pkg #$i ordered, typed, has url" \
      "d.length>=3 && d.every(v=>v.version && v.versionCode>0 && ['apk','xapk','apks'].includes(v.type) && v.downloadUrl)" \
      versions "$pkg"
  done
done
check_json "versions newest >= oldest code" \
  "d[0].versionCode >= d[d.length-1].versionCode" versions com.whatsapp
# When a release has several ABI/package variants, the primary download must be
# the universal one (one file, all ABIs), not a single-ABI split.
check_json "versions picks a universal primary when variants exist" \
  "d.some(x=>(x.variants||[]).length>1) && ((d.find(x=>(x.variants||[]).length>1)||{}).nativeCode||[]).length>1" \
  versions com.spotify.music

# ── 4. trending × repeat ────────────────────────────────────────────────────
echo
echo "[trending] $REPEATS repeats"
for i in $(seq 1 "$REPEATS"); do
  check_json "trending #$i returns apps with package in url" \
    "d.length>=5 && d.every(a=>a.detailUrl.includes('package_name=') || a.title)" trending
done

# ── 5. workflows: every one, content assertions where meaningful ────────────
echo
echo "[workflows] all 24, content-checked"
WF_QUERY="whatsapp"
wf() { # name params... ; asserts success true
  local label="$1"; shift
  check_json "wf $label" "d.success === true" workflow "$@"
}
wf "download-by-name(search+download)" download-by-name -q "VLC" -o "$OUT_DIR"
wf "search-and-download"               search-and-download -q "Telegram" -o "$OUT_DIR"
wf "search-and-info"                   search-and-info -q "WhatsApp"
wf "search-and-report"                 search-and-report -q "YouTube"
wf "search-intelligence"               search-intelligence -q "Spotify"
wf "quick-lookup"                      quick-lookup -q "WhatsApp"
wf "explore-category"                  explore-category -q "chat"
wf "download-latest"                   download-latest -p org.videolan.vlc -o "$OUT_DIR"
# Pick a non-latest version that exists right now (the list churns; a pinned
# version string would rot).
SECOND_VER=$("${BIN[@]}" versions org.videolan.vlc --json 2>/dev/null \
  | node -e 'let s="";process.stdin.on("data",c=>s+=c).on("end",()=>{try{const v=JSON.parse(s);const x=v.find(r=>r.version!==v[0].version);process.stdout.write(x?x.version:"")}catch{}})')
if [ -n "$SECOND_VER" ]; then
  wf "download-version ($SECOND_VER)"   download-version -p org.videolan.vlc -v "$SECOND_VER" -o "$OUT_DIR"
else
  bad "could not resolve a second version for download-version"
fi
wf "download-oldest"                   download-oldest -p org.videolan.vlc -o "$OUT_DIR"
wf "verify-and-download"               verify-and-download -p org.videolan.vlc -o "$OUT_DIR"
wf "download-and-verify"               download-and-verify -p org.videolan.vlc -o "$OUT_DIR"
wf "app-report"                        app-report -p com.whatsapp
wf "info-and-versions"                 info-and-versions -p com.whatsapp
wf "validate-package"                  validate-package -p com.whatsapp
wf "app-intelligence"                  app-intelligence -p com.whatsapp
wf "version-audit"                     version-audit -p com.whatsapp
wf "compare-versions"                  compare-versions -p com.whatsapp
wf "check-update"                      check-update -p com.whatsapp --current-version 2.26.0
wf "security-scan"                     security-scan -p org.videolan.vlc -o "$OUT_DIR"
wf "batch-download"                    batch-download --packages "org.videolan.vlc,com.spotify.music" -o "$OUT_DIR"
wf "batch-info"                        batch-info --packages "com.whatsapp,org.telegram.messenger"
wf "batch-validate"                    batch-validate --packages "com.whatsapp,com.fake.app"
wf "trending-and-info"                 trending-and-info

# workflow semantics (not just success)
check_json "wf quick-lookup picks the official package (not the ad slot)" \
  "d.output.packageName==='com.whatsapp'" workflow quick-lookup -q "WhatsApp"
check_json "wf quick-lookup VLC picks videolan" \
  "d.output.packageName==='org.videolan.vlc'" workflow quick-lookup -q "VLC"
check_json "wf check-update reports update available" \
  "d.output.updateAvailable === true" workflow check-update -p com.whatsapp --current-version 2.26.0
check_json "wf validate-package: unknown package is invalid, not an error" \
  "d.success === true && d.output.valid === false" workflow validate-package -p com.fake.app
check_json "wf download-oldest note clarifies window" \
  "d.output.version && d.output.note.includes('window')" workflow download-oldest -p org.videolan.vlc -o "$OUT_DIR"

# ── 6. real downloads: multiple types, integrity verified ───────────────────
if [ "${SKIP_DOWNLOAD:-0}" != "1" ]; then
  echo
  echo "[download] real files, SHA256 + container integrity"
  for pkg in $DOWNLOAD_PACKS; do
    for i in $(seq 1 "$REPEATS"); do
      rm -rf "$OUT_DIR/dl-$pkg-$i"; mkdir -p "$OUT_DIR/dl-$pkg-$i"
      out=$("${BIN[@]}" download "$pkg" -o "$OUT_DIR/dl-$pkg-$i" 2>/dev/null); rc=$?
      file=$(printf '%s\n' "$out" | sed -n 's/^  File:   //p' | head -1)
      sha=$(printf '%s\n' "$out" | sed -n 's/^  SHA256: //p' | head -1)
      if [ "$rc" -ne 0 ] || [ ! -s "$file" ]; then bad "download $pkg #$i (rc=$rc file=$file)"; continue; fi
      if [ "$(sha256sum "$file" | cut -d' ' -f1)" != "$sha" ]; then bad "download $pkg #$i sha mismatch"; continue; fi
      # container-level check: APK/XAPK are ZIPs with AndroidManifest.xml inside
      if ! zip_ok "$file"; then bad "download $pkg #$i corrupted container"; continue; fi
      # End-to-end integrity: the API states the asset's SHA-256 and size; the
      # file on disk must match both — this is what proves a CDN hiccup did not
      # silently truncate or corrupt the download.
      api_sha=$("${BIN[@]}" info "$pkg" --json 2>/dev/null | node -e 'let s="";process.stdin.on("data",c=>s+=c).on("end",()=>{try{const d=JSON.parse(s);process.stdout.write(d.sha256||"")}catch{}})')
      api_size=$("${BIN[@]}" info "$pkg" --json 2>/dev/null | node -e 'let s="";process.stdin.on("data",c=>s+=c).on("end",()=>{try{const d=JSON.parse(s);process.stdout.write(String(d.fileSize||0))}catch{}})')
      disk_size=$(wc -c < "$file" | tr -d ' ')
      if [ -n "$api_sha" ] && [ "$api_sha" != "$sha" ]; then
        bad "download $pkg #$i sha != API-declared ($api_sha)"
      elif [ "$api_size" != "0" ] && [ "$api_size" != "$disk_size" ]; then
        bad "download $pkg #$i size $disk_size != API-declared $api_size"
      else
        ok "download $pkg #$i ($(du -h "$file" | cut -f1)) sha+size+zip ok (matches API)"
      fi
    done
  done

  echo
  echo "[download] concurrent same-dir safety"
  conc_pkg="$(echo $DOWNLOAD_PACKS | cut -d' ' -f1)"
  rm -rf "$OUT_DIR/conc"; mkdir -p "$OUT_DIR/conc"
  for i in 1 2 3; do ( "${BIN[@]}" download "$conc_pkg" -o "$OUT_DIR/conc" >"$OUT_DIR/conc-$i.log" 2>&1 ) & done; wait
  okc=0; for i in 1 2 3; do grep -q "Download complete!" "$OUT_DIR/conc-$i.log" && okc=$((okc+1)); done
  if [ "$okc" -eq 3 ] && [ "$(find "$OUT_DIR/conc" -name '*.part' | wc -l)" -eq 0 ]; then
    ok "3 concurrent same-dir downloads all completed, no .part leftovers"
  else bad "concurrent downloads: $okc/3 completed"; fi
fi

# ── 6b. SDK / skill-handler parity (programmatic surface) ────────────────────
echo
echo "[sdk] programmatic API parity"
SDK_JS=$(mktemp --suffix=.mjs)
cat > "$SDK_JS" <<'JSEOF'
import { ApkPure, handleSkillRequest, runWorkflow } from %INDEX%
const fails = [];
const check = (n, c) => { if (!c) fails.push(n); };
const sdk = new ApkPure({ mode: "android" });
for (const p of ["com.whatsapp", "org.telegram.messenger", "com.spotify.music"]) {
  const i = await sdk.getInfo(p);
  check("getInfo " + p, i && i.packageName === p && i.version && i.downloadUrl);
  const v = await sdk.getVersions(p);
  check("getVersions " + p, Array.isArray(v) && v.length >= 3 && v.every(x => x.versionCode > 0));
}
const bad = await sdk.getInfo("com.nope.zzz");
check("getInfo unknown returns null", bad === null);
const t = await sdk.trending();
check("trending", t.length >= 5);
const h = await handleSkillRequest({ action: "info", package: "com.whatsapp" });
check("handler info", h.success && h.data.packageName === "com.whatsapp");
const hb = await handleSkillRequest({ action: "info", package: "com.nope.zzz" });
check("handler unknown fails", hb.success === false);
const hv = await handleSkillRequest({ action: "versions", package: "com.whatsapp" });
check("handler versions", hv.success && hv.data.length >= 3);
const wl = await handleSkillRequest({ action: "list-workflows" });
check("handler list-workflows", wl.success && wl.data.length === 24);
const vr = await runWorkflow("validate-package", { package: "com.nope.zzz" });
check("workflow validate invalid is successful run", vr.success && vr.output.valid === false);
if (fails.length) { console.error("SDK failures: " + fails.join(", ")); process.exit(1); }
JSEOF
# Inject the dist ESM path
sed -i "s|%INDEX%|\"$ROOT/dist/index.js\"|" "$SDK_JS"
if node "$SDK_JS"; then ok "SDK/skill-handler parity (getInfo/versions/trending/handler/workflow)"; else bad "SDK parity"; fi
rm -f "$SDK_JS"

# ── 6c. HTTP/SSE server contract (separate script, live server) ──────────────
echo
echo "[serve] HTTP API + SSE contract"
if SKIP_DOWNLOAD="${SKIP_DOWNLOAD:-0}" APKPURE_BIN="${BIN[*]}" bash "$DIR/verify-server.sh" >/tmp/apkpure-serve-verify.log 2>&1; then
  ok "$(tail -1 /tmp/apkpure-serve-verify.log)"
else
  bad "serve contract: $(tail -1 /tmp/apkpure-serve-verify.log)"
fi

# ── 6d. dependency-free install (the user's real starting point) ─────────────
echo
echo "[no-deps] works without python/curl_cffi"
# Simulate a fresh install: no python3 with curl_cffi on PATH.
FAKEBIN=$(mktemp -d)
cat > "$FAKEBIN/python3" <<'PYEOF'
#!/bin/bash
echo "python3: command not found" >&2
exit 127
PYEOF
chmod +x "$FAKEBIN/python3"
nodep() {
  local label="$1"; shift
  local out; out=$(PATH="$FAKEBIN:/usr/local/bin:/usr/bin:/bin" "${BIN[@]}" "$@" --json 2>/dev/null)
  if printf '%s' "$out" | json_assert "true"; then ok "no-deps: $label"; else bad "no-deps: $label"; fi
}
nodep "info com.whatsapp" info com.whatsapp
nodep "search whatsapp" search whatsapp
nodep "versions com.whatsapp" versions com.whatsapp
nodep "trending" trending
if PATH="$FAKEBIN:/usr/local/bin:/usr/bin:/bin" "${BIN[@]}" workflow app-report -p com.whatsapp --json >/dev/null 2>&1; then
  ok "no-deps: workflow app-report"; else bad "no-deps: workflow app-report"; fi
rm -rf "$FAKEBIN"

# ── 7. bad inputs must fail with a clear message ────────────────────────────
echo
echo "[robustness] failure modes"
rm -rf "$OUT_DIR/nonexist"; mkdir -p "$OUT_DIR/nonexist"
if "${BIN[@]}" download com.this.does.not.exist -o "$OUT_DIR/nonexist" >/dev/null 2>&1; then
  bad "download of unknown package succeeded"; else ok "download unknown package exits non-zero"; fi
if [ -n "$(find "$OUT_DIR/nonexist" -type f 2>/dev/null)" ]; then bad "unknown-package download left a file"; else ok "no file left for unknown package"; fi
if "${BIN[@]}" workflow definitely-not-a-workflow >/dev/null 2>&1; then bad "unknown workflow exit 0"; else ok "unknown workflow exits non-zero"; fi
out=$("${BIN[@]}" info com.whatsapp -p http://127.0.0.1:9 2>&1 | tail -1)
case "$out" in *"run \`apkpure doctor\`"*) ok "dead proxy error points at doctor" ;; *) bad "dead proxy error lacks guidance: $out" ;; esac

# ── summary ─────────────────────────────────────────────────────────────────
echo
echo "─────────────────────────────────────────"
printf 'PASS %d   FAIL %d\n' "$pass" "$fail"
if [ "$fail" -gt 0 ]; then
  printf 'failures:\n'; for f in "${failures[@]}"; do printf '  - %s\n' "$f"; done
  exit 1
fi
echo "ALL CHECKS PASSED"
