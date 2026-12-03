# Map tiles and assets

The results map uses MapLibre with a self-hosted Protomaps PMTiles archive. No
vendor key is required, and local development works with no environment
variables: the app falls back to `/tiles/da-nang.pmtiles`.

## Local tiles

```bash
# BUILD_DATE comes from https://maps.protomaps.com/builds/
BUILD_DATE=20261125 bash scripts/fetch-tiles.sh
npm run dev   # /vi/buy or /en/rent
```

The development archive is git-ignored.

## Phase 1 testing deployment

Without a custom domain, phase 1 serves the same small extract from the public
`yow-public` R2 bucket:

```text
tiles/da-nang-20261129.pmtiles
https://pub-<hash>.r2.dev/tiles/da-nang-20261129.pmtiles
```

Set `NEXT_PUBLIC_PMTILES_URL` to that versioned URL and upload the file with:

```bash
wrangler r2 object put yow-public/tiles/da-nang-20261129.pmtiles \
  --file public/tiles/da-nang.pmtiles \
  --content-type application/octet-stream \
  --cache-control "public, max-age=31536000, immutable"
```

The bucket must allow cross-origin `GET`/`HEAD` with the `Range` header
(PMTiles fetches byte ranges from the browser); the exact policy is in
[CLOUDFLARE.md](./CLOUDFLARE.md#tiles-cors). Use a dated key and never overwrite
it.

## Production tiles

- Extract Vietnam (or central Vietnam) at z0–15.
- Upload it to a public-read Cloudflare R2 bucket with CORS and `Range` support.
- Set `NEXT_PUBLIC_PMTILES_URL` to the versioned file URL.
- Verify range requests work:

```bash
curl -I -H "Range: bytes=0-1" <url>   # expect 206 Partial Content
```

A server that ignores `Range` makes PMTiles unusable. Refresh by extracting a new
file under a new dated name, updating the env var, and redeploying — never
overwrite an immutably cached archive. The previous archive URL must stay
reachable for rollback.

Bucket and CORS details are in [CLOUDFLARE.md](./CLOUDFLARE.md).

## Glyphs, sprite and attribution

- Glyphs and the light sprite are committed under `public/map-assets/` and served
  by the app. `scripts/fetch-map-assets.sh` restores missing files.
- Fonts are OFL-licensed; see `public/map-assets/fonts/OFL.txt`.
- OpenStreetMap attribution stays visible in the map control and the fallback
  panel.

## MapLibre worker

MapLibre's worker is served from `public/maplibre/maplibre-gl-worker.mjs` because
Turbopack cannot resolve the package's built-in worker URL under `next dev`. Run

```bash
bash scripts/sync-maplibre-worker.sh
```

after upgrading `maplibre-gl`.
