#!/usr/bin/env bash
set -euo pipefail

# Keep the self-hosted MapLibre worker in sync with the installed package.
# Next/Turbopack cannot reliably resolve MapLibre's bundled worker URL, so the
# map points at this public copy through the `workerUrl` prop.
#
# Run after upgrading maplibre-gl:
#   bash scripts/sync-maplibre-worker.sh

DEST="public/maplibre/maplibre-gl-worker.mjs"
SRC="node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs"

mkdir -p "$(dirname "$DEST")"
cp "$SRC" "$DEST"
echo "copied $(node -p "require('./node_modules/maplibre-gl/package.json').version") worker to $DEST"
