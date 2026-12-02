# Brand assets

`src/components/layout/logo.tsx` is the only place that reads these files.
Replace the placeholder wordmarks in place; keep the filenames and aspect
ratio so the header/footer layout does not shift.

| File              | Used by            | Size / format                                                     |
| ----------------- | ------------------ | ----------------------------------------------------------------- |
| `logo.svg`        | Header             | 220×44 viewBox, transparent background, ≤36px tall when rendered  |
| `logo-footer.svg` | Footer             | Same dimensions; monochrome or reversed variant for the dark slot |
| `icon.svg`        | Favicon / app icon | 512×512, safe padding of 8–10% (wired in YOW-0013)                |
| `apple-icon.png`  | Apple touch icon   | 180×180 PNG, opaque background (wired in YOW-0013)                |
| `favicon.ico`     | Browser tab        | 32×32 and 16×16 frames (wired in YOW-0013)                        |
| `og-default.png`  | Social cards       | 1200×630 PNG, navy field with wordmark and positioning line       |

## Palette

| Hex       | Role                                     |
| --------- | ---------------------------------------- |
| `#10263C` | Primary / navy: logo text and solid CTAs |
| `#F8F5EF` | Surface / cream: page and logo knockout  |
| `#E34D48` | Accent / coral: door mark, active states |
| `#A59A8B` | Muted / taupe: secondary logo text       |

## Guidelines

- Keep the wordmark legible at 32px tall on mobile; avoid hairlines below
  1.5px at that size.
- Leave clear space of at least half the icon height on every side.
- Do not bake text into a raster image if it can stay vector.
- The header is light-only, so `logo.svg` should read on white. The footer
  uses `logo-footer.svg`; a white/mono variant is fine if the footer
  background changes later.
- The favicon/app-icon set is reserved for YOW-0013; adding the files now
  keeps the brand folder complete.
