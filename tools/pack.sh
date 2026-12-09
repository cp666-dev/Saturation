#!/usr/bin/env bash
# Copy the session into the Add On and build saturation.lunaaddon.
# Usage: tools/pack.sh [path/to/session.luna]
set -euo pipefail
SRC="${1:-$HOME/Desktop/LUNA DEMO SESSIONS/Grieves - Saturation LUNA Session/Grieves - Saturation - FULL Version.luna}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/saturation/session/$(basename "$SRC")"
rm -rf "$ROOT/saturation/session" && mkdir -p "$ROOT/saturation/session"
# renders/ holds clip renderings LUNA rebuilds on demand; the staging folders are scratch.
rsync -a --exclude renders --exclude audio_staging --exclude sessions_staging --exclude .DS_Store "$SRC/" "$DEST/"
du -sh "$DEST"
cd "$ROOT/saturation" && npm test && npx ua-builder pack
