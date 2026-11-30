#!/usr/bin/env bash
set -euo pipefail

# Fetch a small Da Nang PMTiles extract for local development.
#
# BUILD_DATE is a date from the Protomaps build calendar:
#   https://maps.protomaps.com/builds/
#
# Usage:
#   BUILD_DATE=20261129 bash scripts/fetch-tiles.sh
#
# The archive is intentionally not committed (see .gitignore). The app reads
# NEXT_PUBLIC_PMTILES_URL when set and otherwise falls back to this file.
#
# The extractor is the official go-pmtiles binary. Set PMTILES_BIN to use an
# existing install; otherwise the script downloads a pinned release to
# .cache/pmtiles (also git-ignored).

BUILD_DATE="${BUILD_DATE:?set BUILD_DATE=YYYYMMDD from the Protomaps build calendar}"
OUT="public/tiles/da-nang.pmtiles"
PMTILES_VERSION="${PMTILES_VERSION:-1.31.2}"
CACHE_DIR="${PMTILES_CACHE_DIR:-.cache/pmtiles}"

mkdir -p "$(dirname "$OUT")"

if [ -f "$OUT" ]; then
  echo "already present: $OUT"
  exit 0
fi

find_pmtiles() {
  if [ -n "${PMTILES_BIN:-}" ]; then
    echo "$PMTILES_BIN"
    return
  fi

  if command -v pmtiles >/dev/null 2>&1; then
    command -v pmtiles
    return
  fi

  if [ -x "$CACHE_DIR/pmtiles" ]; then
    echo "$CACHE_DIR/pmtiles"
    return
  fi

  local os arch asset archive
  os="$(uname -s)"
  arch="$(uname -m)"

  case "$os-$arch" in
    Darwin-arm64) asset="go-pmtiles-${PMTILES_VERSION}_Darwin_arm64.zip" ;;
    Darwin-x86_64) asset="go-pmtiles-${PMTILES_VERSION}_Darwin_x86_64.zip" ;;
    Linux-x86_64) asset="go-pmtiles_${PMTILES_VERSION}_Linux_x86_64.tar.gz" ;;
    Linux-aarch64 | Linux-arm64) asset="go-pmtiles_${PMTILES_VERSION}_Linux_arm64.tar.gz" ;;
    *)
      echo "unsupported platform: $os $arch; install go-pmtiles and set PMTILES_BIN" >&2
      exit 1
      ;;
  esac

  mkdir -p "$CACHE_DIR"
  archive="$CACHE_DIR/$asset"
  echo "downloading $asset" >&2
  curl -fsSL "https://github.com/protomaps/go-pmtiles/releases/download/v${PMTILES_VERSION}/${asset}" \
    -o "$archive"

  case "$asset" in
    *.zip) unzip -oq "$archive" -d "$CACHE_DIR" ;;
    *.tar.gz) tar -xzf "$archive" -C "$CACHE_DIR" ;;
  esac

  chmod +x "$CACHE_DIR/pmtiles"
  echo "$CACHE_DIR/pmtiles"
}

PMTILES="$(find_pmtiles)"

"$PMTILES" extract "https://build.protomaps.com/${BUILD_DATE}.pmtiles" \
  --bbox="107.95,15.95,108.35,16.15" \
  --maxzoom=15 \
  "$OUT"

du -h "$OUT"
