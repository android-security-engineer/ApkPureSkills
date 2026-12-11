#!/usr/bin/env bash
# APKPure Skills — local installer (for a source checkout).
#
# Most users should install via the Claude Code marketplace instead:
#   claude plugin marketplace add android-security-engineer/ApkPureSkills
#   claude plugin install apkpure@ApkPureSkills
#
# This script is only for a git clone you want to run directly. It builds the
# self-contained CLI and symlinks it onto PATH. It deliberately does NOT use
# `npm install -g` or `npx`: the npm package name `apkpure` is owned by an
# unrelated project.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if ! command -v node >/dev/null 2>&1; then
  echo "✗ Node.js >= 20 is required." >&2
  exit 1
fi
NODE_MAJOR=$(node -v | sed 's/^v//' | cut -d. -f1)
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "✗ Node.js >= 20 is required. Current: $(node -v)" >&2
  exit 1
fi

# The published CLI is dist/cli.cjs (self-contained, no runtime deps).
if [ ! -f "$SCRIPT_DIR/dist/cli.cjs" ]; then
  echo "Building the CLI (dist/ is normally committed; building from source)..."
  (cd "$SCRIPT_DIR" && npm install --production=false && npm run build)
fi

BIN="$SCRIPT_DIR/bin/apkpure"
chmod +x "$BIN" 2>/dev/null || true

# Prefer a PATH symlink into a writable dir; otherwise print the exact command.
TARGET_DIR="${APKPURE_INSTALL_DIR:-$HOME/.local/bin}"
mkdir -p "$TARGET_DIR"
ln -sf "$BIN" "$TARGET_DIR/apkpure"

echo "✓ Linked: $TARGET_DIR/apkpure -> $BIN"
if ! echo ":$PATH:" | grep -q ":$TARGET_DIR:"; then
  echo "  Add it to PATH:  export PATH=\"$TARGET_DIR:\$PATH\""
fi

DOWNLOAD_DIR="${HOME}/.apkpure/downloads"
mkdir -p "$DOWNLOAD_DIR"
echo "✓ Download directory: $DOWNLOAD_DIR"

echo
echo "Verify with:  apkpure doctor && apkpure info com.whatsapp"
