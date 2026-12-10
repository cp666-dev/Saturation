#!/usr/bin/env bash
# Copy the session template into the Add On and build saturation.lunaaddon.
# Usage: tools/pack.sh [path/to/session.lunatemplate]
set -euo pipefail
SRC="${1:-$HOME/Downloads/Grieves - Saturation - FULL Version.lunatemplate}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/saturation/session/$(basename "$SRC")"
rm -rf "$ROOT/saturation/session" && mkdir -p "$ROOT/saturation/session"
rsync -a --exclude .DS_Store "$SRC/" "$DEST/"
du -sh "$DEST"
cd "$ROOT/saturation" && npm test && npx ua-builder pack
