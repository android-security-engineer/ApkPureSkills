#!/usr/bin/env bash
# APKPure skill installer — for any agent client that reads a skills directory.
#
# One-line install (no clone):
#   curl -fsSL https://raw.githubusercontent.com/android-security-engineer/ApkPureSkills/main/skills/apkpure/scripts/install-skill.sh | bash
#
# Installs a self-contained copy of the skill:
#
#   <skills-dir>/apkpure/
#     SKILL.md            # the skill itself
#     references/         # protocol notes, advanced setup
#     scripts/            # apkpure.sh launcher + this installer
#     bin/apkpure         # PATH launcher
#     dist/cli.cjs        # bundled CLI — no node_modules needed
#
# and links `apkpure` into a bin directory on PATH. Node.js >= 20 is the only
# requirement; no login, no proxy, no extra runtime dependency.
#
# Options:
#   --dest <dir>      Skills root to install into (default: ~/.claude/skills)
#   --bin-dir <dir>   Where to link the `apkpure` command (default: ~/.local/bin)
#   --ref <git-ref>   Branch/tag to install from (default: main)
#   --no-link         Install files only; do not touch PATH
#
# Environment equivalents: APKPURE_SKILLS_DIR, APKPURE_BIN_DIR,
# APKPURE_SKILL_REF, APKPURE_SKILL_RAW_BASE.

set -euo pipefail

REPO_OWNER="android-security-engineer"
REPO_NAME="ApkPureSkills"
REF="${APKPURE_SKILL_REF:-main}"
RAW_BASE="${APKPURE_SKILL_RAW_BASE:-https://raw.githubusercontent.com/$REPO_OWNER/$REPO_NAME/$REF}"

DEST_ROOT="${APKPURE_SKILLS_DIR:-$HOME/.claude/skills}"
BIN_DIR="${APKPURE_BIN_DIR:-$HOME/.local/bin}"
DO_LINK=1

usage() {
  sed -n '2,26p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
}

while [ $# -gt 0 ]; do
  case "$1" in
    --dest)     DEST_ROOT="${2:?--dest needs a directory}"; shift 2 ;;
    --dest=*)   DEST_ROOT="${1#--dest=}"; shift ;;
    --bin-dir)  BIN_DIR="${2:?--bin-dir needs a directory}"; shift 2 ;;
    --bin-dir=*) BIN_DIR="${1#--bin-dir=}"; shift ;;
    --ref)      REF="${2:?--ref needs a git ref}"; RAW_BASE="https://raw.githubusercontent.com/$REPO_OWNER/$REPO_NAME/$REF"; shift 2 ;;
    --ref=*)    REF="${1#--ref=}"; RAW_BASE="https://raw.githubusercontent.com/$REPO_OWNER/$REPO_NAME/$REF"; shift ;;
    --no-link)  DO_LINK=0; shift ;;
    -h|--help)  usage; exit 0 ;;
    *) echo "✗ Unknown option: $1 (see --help)" >&2; exit 2 ;;
  esac
done

# --- prerequisites -----------------------------------------------------------
if ! command -v node >/dev/null 2>&1; then
  echo "✗ Node.js >= 20 is required (https://nodejs.org)." >&2
  exit 1
fi
NODE_MAJOR="$(node -v | sed 's/^v//' | cut -d. -f1)"
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "✗ Node.js >= 20 is required. Current: $(node -v)" >&2
  exit 1
fi

STAGE="$(mktemp -d)"
cleanup() { rm -rf "$STAGE"; }
trap cleanup EXIT INT TERM

# --- assemble a complete skill tree in $STAGE --------------------------------
# When this script is run from a checkout (or from an already-installed skill),
# copy the local files. When run from `curl | bash` there is no checkout, so
# fetch the individual files from GitHub.
SCRIPT_DIR=""
if [ -n "${BASH_SOURCE[0]:-}" ] && [ -f "${BASH_SOURCE[0]}" ]; then
  SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
fi

LOCAL_SKILL=""
if [ -n "$SCRIPT_DIR" ] && [ -f "$SCRIPT_DIR/../SKILL.md" ]; then
  LOCAL_SKILL="$(cd "$SCRIPT_DIR/.." && pwd)"
fi

if [ -n "$LOCAL_SKILL" ]; then
  echo "→ Installing from local copy: $LOCAL_SKILL"
  cp -R "$LOCAL_SKILL/." "$STAGE/" 2>/dev/null || cp -R "$LOCAL_SKILL"/* "$STAGE/"

  # The bundled CLI lives inside the installed skill, or at the repo root.
  CLI=""
  for candidate in "$LOCAL_SKILL/dist/cli.cjs" "$LOCAL_SKILL/../../dist/cli.cjs"; do
    if [ -f "$candidate" ]; then CLI="$candidate"; break; fi
  done
  if [ -z "$CLI" ]; then
    echo "✗ dist/cli.cjs not found. From a checkout, run 'npm install && npm run build' first." >&2
    exit 1
  fi
  mkdir -p "$STAGE/dist"
  cp "$CLI" "$STAGE/dist/cli.cjs"
  if [ ! -f "$STAGE/bin/apkpure" ]; then
    mkdir -p "$STAGE/bin"
    cp "$LOCAL_SKILL/../../bin/apkpure" "$STAGE/bin/apkpure"
  fi
else
  echo "→ Downloading skill files from $RAW_BASE"
  fetch() { # $1 = path in the repo, $2 = path inside the installed skill
    local rel="$1" out="$STAGE/${2:-$1}"
    mkdir -p "$(dirname "$out")"
    if ! curl -fsSL --retry 3 --retry-delay 2 --connect-timeout 15 -o "$out" "$RAW_BASE/$rel"; then
      echo "✗ Failed to download: $RAW_BASE/$rel" >&2
      echo "  Check the ref (--ref) or your network. For offline install, clone the repo and run this script from it." >&2
      exit 1
    fi
  }
  fetch skills/apkpure/SKILL.md              SKILL.md
  fetch skills/apkpure/references/advanced.md references/advanced.md
  fetch skills/apkpure/references/protocol-coverage.md references/protocol-coverage.md
  fetch skills/apkpure/scripts/apkpure.sh    scripts/apkpure.sh
  fetch skills/apkpure/scripts/install-skill.sh scripts/install-skill.sh
  fetch bin/apkpure                          bin/apkpure
  fetch dist/cli.cjs                         dist/cli.cjs
fi

chmod +x "$STAGE/bin/apkpure" "$STAGE/scripts/"*.sh 2>/dev/null || true

# --- sanity-check the CLI before touching the destination --------------------
if ! node "$STAGE/dist/cli.cjs" --version >/dev/null 2>&1; then
  echo "✗ The bundled CLI (dist/cli.cjs) does not run — refusing to install a broken copy." >&2
  echo "  Expected Node.js >= 20; current: $(node -v)" >&2
  exit 1
fi
VERSION="$(node "$STAGE/dist/cli.cjs" --version 2>/dev/null | tail -1)"

# --- install ----------------------------------------------------------------
TARGET="$DEST_ROOT/apkpure"
mkdir -p "$DEST_ROOT"

if [ -e "$TARGET" ] || [ -L "$TARGET" ]; then
  BACKUP="$TARGET.bak-$(date +%Y%m%d-%H%M%S)"
  mv "$TARGET" "$BACKUP"
  echo "• Existing install moved to: $BACKUP"
fi

mkdir -p "$TARGET"
cp -R "$STAGE/." "$TARGET/"
chmod +x "$TARGET/bin/apkpure" "$TARGET/scripts/"*.sh 2>/dev/null || true

echo "✓ Skill installed: $TARGET (apkpure $VERSION)"

# --- expose `apkpure` on PATH ---------------------------------------------
if [ "$DO_LINK" -eq 1 ]; then
  mkdir -p "$BIN_DIR"
  if [ -e "$BIN_DIR/apkpure" ] && [ ! -L "$BIN_DIR/apkpure" ]; then
    echo "• $BIN_DIR/apkpure exists and is not a symlink — left untouched."
    echo "  Use: bash \"$TARGET/bin/apkpure\" <command>"
  else
    ln -sfn "$TARGET/bin/apkpure" "$BIN_DIR/apkpure"
    echo "✓ Linked: $BIN_DIR/apkpure -> $TARGET/bin/apkpure"
    case ":$PATH:" in
      *":$BIN_DIR:"*) ;;
      *) echo "  Add it to PATH:  export PATH=\"$BIN_DIR:\$PATH\"" ;;
    esac
  fi
fi

mkdir -p "$HOME/.apkpure/downloads"

echo
echo "Verify with:"
echo "  apkpure doctor"
echo "  # or, without PATH:"
echo "  bash \"$TARGET/scripts/apkpure.sh\" doctor"
