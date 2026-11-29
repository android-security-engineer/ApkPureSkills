#!/usr/bin/env bash
# Protocol drift canary for the APKPure mobile API.
#
# Runs `apkpure contracts --record` on a schedule. Each run exits non-zero when
# any core route no longer returns the fields the parser expects, or when a
# field that was present last run has disappeared. Run it from cron / systemd
# timer; point stdout at a log and alert on a non-zero exit.
#
#   crontab:  17 */6 * * *  /path/to/scripts/watch-contracts.sh >> ~/.apkpure/watch.log 2>&1
#
# Env:
#   APKPURE_BIN    CLI to invoke (defaults to the plugin binary or `dist/cli.cjs`)
#   APKPURE_PROXY  optional proxy URL (auto-detected otherwise)
set -u

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$DIR/.." && pwd)"

if [ -n "${APKPURE_BIN:-}" ]; then
  BIN=("${APKPURE_BIN}")
elif [ -x "$ROOT/bin/apkpure" ]; then
  BIN=("$ROOT/bin/apkpure")
else
  BIN=(node "$ROOT/dist/cli.cjs")
fi

PROXY_ARG=()
if [ -n "${APKPURE_PROXY:-}" ]; then PROXY_ARG=(--proxy "$APKPURE_PROXY"); fi

echo "=== $(date -Is) contract canary ==="
"${BIN[@]}" contracts --record "${PROXY_ARG[@]}"
status=$?
if [ "$status" -ne 0 ]; then
  echo "DRIFT DETECTED (exit $status) — inspect src/core/apkpure.ts parsers and src/core/contracts.ts required paths."
else
  echo "contracts OK"
fi
exit "$status"
