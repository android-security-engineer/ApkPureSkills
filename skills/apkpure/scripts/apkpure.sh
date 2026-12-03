#!/bin/bash
# APKPure CLI wrapper
# Usage: ./apkpure.sh <command> [args...]
#
# Commands:
#   search <query>              Search apps
#   info <package>              Get app details
#   versions <package>          List available versions
#   download <package> [opts]   Download APK/XAPK
#   trending                    Trending games (24h)
#
# Options:
#   -j, --json                  Output raw JSON
#   -p, --proxy <url>           HTTP proxy
#   -o, --output <dir>          Download directory (default: ./apks)
#   -v, --version <ver>         Download specific version
#   -m, --mode <mode>           api|web|auto (default: android)

# Resolve the real path so a symlink on PATH still finds dist/.
SRC="$0"
while [ -L "$SRC" ]; do
  DIR="$(cd "$(dirname "$SRC")" && pwd)"
  SRC="$(readlink "$SRC")"
  case "$SRC" in /*) ;; *) SRC="$DIR/$SRC" ;; esac
done
SCRIPT_DIR="$(cd "$(dirname "$SRC")" && pwd)"
SKILL_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

# Two layouts are supported:
#   1. installed skill:   <skill-dir>/dist/cli.cjs        (install-skill.sh)
#   2. source checkout:   <repo>/skills/apkpure/scripts → <repo>/dist/cli.cjs
for CLI in "$SKILL_DIR/dist/cli.cjs" "$SKILL_DIR/../../dist/cli.cjs"; do
  if [ -f "$CLI" ]; then
    exec node "$CLI" "$@"
  fi
done

echo "✗ Cannot find dist/cli.cjs next to the skill or in the repo root." >&2
echo "  Reinstall the skill (scripts/install-skill.sh) or run 'npm run build' in a checkout." >&2
exit 1
