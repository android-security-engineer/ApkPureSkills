#!/usr/bin/env bash
# Bundled entry point for the skill installer, so an agent that already has this
# plugin/repo can install the standalone skill without going to GitHub:
#
#   bash <plugin-root>/bin/install-skill.sh --dest ~/.claude/skills
#
# It is the same script as skills/apkpure/scripts/install-skill.sh; invoked from
# here it installs from this local copy (no download). All options pass through.
set -u
SRC="${BASH_SOURCE[0]}"
while [ -L "$SRC" ]; do
  DIR="$(cd "$(dirname "$SRC")" && pwd)"
  SRC="$(readlink "$SRC")"
  case "$SRC" in /*) ;; *) SRC="$DIR/$SRC" ;; esac
done
DIR="$(cd "$(dirname "$SRC")" && pwd)"
exec bash "$DIR/../skills/apkpure/scripts/install-skill.sh" "$@"
