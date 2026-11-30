# Self-hosted map assets

MapLibre loads glyphs and the sprite from this directory at runtime. Nothing on
the results page depends on `protomaps.github.io`.

## Contents

- `fonts/Noto Sans {Regular,Medium,Italic}/` — the glyph ranges needed for
  Latin and Vietnamese labels (basic Latin, Latin-1/Latin Extended-A, combining
  marks, Latin Extended Additional where Vietnamese diacritics live, and
  general punctuation). Maps are bounded to Da Nang, so other scripts are not
  bundled.
- `sprites/v4/light{,@2x}.{json,png}` — the light sprite used by the Protomaps
  "light" flavor.

## Licenses

- Fonts: Noto Sans, SIL Open Font License 1.1. The upstream license is kept in
  [`fonts/OFL.txt`](./fonts/OFL.txt).
- Sprites: derived from the MIT-licensed
  [Tangram icons](https://github.com/tangrams/icons/blob/master/LICENSE.md),
  served by [protomaps/basemaps-assets](https://github.com/protomaps/basemaps-assets).
  The license is kept in [`sprites/LICENSE.md`](./sprites/LICENSE.md).
- Map data: © OpenStreetMap contributors, ODbL. Attribution stays visible in
  the map control and in the fallback panel.

## Refreshing

Run `bash scripts/fetch-map-assets.sh` to download missing files. To support
another script or locale, add the matching 256-codepoint ranges from the
upstream font directories and rebuild the map.
