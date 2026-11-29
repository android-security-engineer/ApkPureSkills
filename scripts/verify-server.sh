#!/bin/bash
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$DIR/.." && pwd)"
if [ -n "${APKPURE_BIN:-}" ]; then read -r -a BINARR <<< "$APKPURE_BIN"; else BINARR=(node "$ROOT/dist/cli.cjs"); fi
PORT="${PORT:-13470}"; B=http://127.0.0.1:$PORT
"${BINARR[@]}" serve --port $PORT >/dev/null 2>&1 &
SRV=$!
for i in $(seq 1 30); do curl -s --noproxy '*' -m 1 $B/api/status >/dev/null 2>&1 && break; sleep 0.3; done
pass=0; fail=0
t(){ [ "$1" = "$2" ] && { pass=$((pass+1)); } || { fail=$((fail+1)); echo "FAIL $3: got '$1' want '$2'"; }; }
code(){ curl -s --noproxy '*' -m 20 -o /tmp/r.json -w "%{http_code}" -X POST $B/api/action -H 'Content-Type: application/json' -d "$1"; }
# status / schema / state
t "$(curl -s --noproxy '*' -m 5 $B/api/status | python3 -c 'import json,sys;print(json.load(sys.stdin)["ok"])')" True status-ok
t "$(curl -s --noproxy '*' -m 5 $B/api/schema | python3 -c 'import json,sys;print(len(json.load(sys.stdin)["actions"])>=7)')" True schema-actions
t "$(curl -s --noproxy '*' -m 5 $B/api/state | python3 -c 'import json,sys;print("history" in json.load(sys.stdin))')" True state-shape
# actions success paths
t "$(code '{"action":"search","query":"whatsapp"}')" 200 search
t "$(code '{"action":"info","package":"com.whatsapp"}')" 200 info
t "$(code '{"action":"versions","package":"com.whatsapp"}')" 200 versions
t "$(code '{"action":"trending"}')" 200 trending
t "$(code '{"action":"list-workflows"}')" 200 list-workflows
t "$(code '{"action":"workflow","workflow":"validate-package","params":{"package":"com.whatsapp"}}')" 200 workflow
# error paths
t "$(code '{"action":"info","package":"com.nope.zzz"}')" 422 info-notfound
t "$(code '{"action":"bogus"}')" 422 unknown-action
t "$(code '{"action":"search"}')" 422 missing-query
t "$(code '{"action":"workflow","workflow":"zzz"}')" 422 unknown-workflow
t "$(code 'not json')" 400 bad-json
t "$(curl -s --noproxy '*' -m 5 -o /dev/null -w '%{http_code}' $B/api/nope)" 404 notfound-path
t "$(curl -s --noproxy '*' -m 8 -o /dev/null -w '%{http_code}' $B/)" 200 gui-root
# SSE event types on success and failure
timeout 12 curl -s --noproxy '*' -N -m 12 $B/api/events >/tmp/ev.log 2>&1 &
sleep 1
code '{"action":"search","query":"telegram"}' >/dev/null
code '{"action":"info","package":"com.nope.zzz"}' >/dev/null
sleep 3
t "$(grep -c '"type":"action:start"' /tmp/ev.log)" 2 sse-start
t "$(grep -c '"type":"action:complete"' /tmp/ev.log)" 1 sse-complete
t "$(grep -c '"type":"action:error"' /tmp/ev.log)" 1 sse-error
t "$(grep -c '"type":"state:updated"' /tmp/ev.log)" 4 sse-state
# clients cleanup — wait past the SSE stream's own lifetime before checking
sleep 6
t "$(curl -s --noproxy '*' -m 3 $B/api/status | python3 -c 'import json,sys;print(json.load(sys.stdin)["clients"])')" 0 clients-cleanup
# Launching a second server on the same busy port must fail with a clear
# message and a non-zero exit, not an unhandled Node stack trace.
OUT2=$("${BINARR[@]}" serve --port $PORT 2>&1 | grep -v "Warning\|trace-warnings")
if echo "$OUT2" | grep -qi "already in use"; then
  pass=$((pass+1))
else
  fail=$((fail+1)); echo "FAIL port-in-use message: $(echo "$OUT2" | tail -1)"
fi

kill $SRV 2>/dev/null
echo "serve cases: $pass passed, $fail failed"
[ $fail -eq 0 ]
