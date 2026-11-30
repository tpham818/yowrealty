#!/usr/bin/env bash
set -euo pipefail

# Refresh the self-hosted map glyphs and sprite under public/map-assets.
#
# Only the Latin + Vietnamese glyph ranges used by the Da Nang map are
# committed. The full upstream font sets live at:
#   https://github.com/protomaps/basemaps-assets
#
# Usage:
#   bash scripts/fetch-map-assets.sh

BASE="https://raw.githubusercontent.com/protomaps/basemaps-assets/main"
SPRITE_DIR="public/map-assets/sprites/v4"
FONT_DIR="public/map-assets/fonts"
RANGES=(0-255 256-511 512-767 768-1023 7680-7935 7936-8191 8192-8447)
FONTS=("Noto Sans Regular" "Noto Sans Medium" "Noto Sans Italic")

mkdir -p "$SPRITE_DIR" "$FONT_DIR"

for file in light.json light.png light@2x.json light@2x.png; do
  if [ ! -f "$SPRITE_DIR/$file" ]; then
    curl -fsSL "$BASE/sprites/v4/$file" -o "$SPRITE_DIR/$file"
  fi
done

for font in "${FONTS[@]}"; do
  mkdir -p "$FONT_DIR/$font"
  encoded="${font// /%20}"

  for range in "${RANGES[@]}"; do
    if [ ! -f "$FONT_DIR/$font/$range.pbf" ]; then
      curl -fsSL "$BASE/fonts/$encoded/$range.pbf" -o "$FONT_DIR/$font/$range.pbf"
    fi
  done
done

if [ ! -f "$FONT_DIR/OFL.txt" ]; then
  curl -fsSL "$BASE/fonts/OFL.txt" -o "$FONT_DIR/OFL.txt"
fi

echo "map assets ready under public/map-assets"
