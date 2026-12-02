# Media pipeline

Listing photos are stored in Cloudflare R2 and served through a custom loader.
The app never calls Vercel's `/_next/image` optimizer.

## Storage model

- Postgres rows store **R2 object keys**, never absolute CDN URLs.
- Public URLs are derived at read time from `NEXT_PUBLIC_MEDIA_BASE_URL`
  (`src/lib/media/derivatives.ts`).
- The custom loader (`src/lib/media/image-loader.ts`) maps a stored key to its
  sibling widths and formats. Postgres stores the `-1200.avif` key and is the
  source of truth linking a listing row to its objects.
- Public keys are content-addressed; the listing slug is never part of the key
  because slugs can be edited.
- The only absolute image URLs are the temporary Unsplash `external_url` values
  used by fixtures. When no CDN is configured, the loader rewrites their width
  parameter so local previews are responsive without the optimizer.

## Buckets and derivatives

| Bucket          | Visibility | Contents                                   |
| --------------- | ---------- | ------------------------------------------ |
| `yow-originals` | private    | compressed source images (`originals/...`) |
| `yow-public`    | public     | AVIF + WebP derivatives (`listings/...`)   |

Each image gets 400 / 800 / 1200 / 1600 px widths in AVIF and WebP, a 24px LQIP,
and a source compressed once at 2400px (mozjpeg q82, or WebP when the image has
alpha). Derivatives are generated from the raw bytes before compression.

Local development without `R2_*` falls back to `.data/media` for originals and
`public/uploads` for derivatives (both git-ignored).

Admin uploads start at `originals/<listingId>/<uuid>.<ext>` and are replaced by a
compressed `originals/<listingId>/<content-hash>.<ext>` source after processing.
See [ADMIN.md](./ADMIN.md#photos) for the upload flow.

## Offline derivative build

```bash
MEDIA_ORIGINALS_DIR=media/originals npm run media:build
```

This writes content-hashed 400/800/1200/1600 px AVIF + WebP files under
`media/derived/`, strips EXIF, normalizes orientation, and refreshes
`src/lib/media/manifest.json` with srcsets and LQIPs. Upload each object with:

```text
Cache-Control: public, max-age=31536000, immutable
```

Bucket creation, custom domains, CORS and verification commands are in
[CLOUDFLARE.md](./CLOUDFLARE.md).

## Fixture photos

The seed stores 30 unique Unsplash URLs across the fixture listings. To move
them into R2, set the `R2_*` values and `NEXT_PUBLIC_MEDIA_BASE_URL` in
`.env.local`, then run:

```bash
npm run media:import-fixtures              # download, process, upload, repoint DB
npm run media:import-fixtures -- --dry-run # download + process only
npm run media:import-fixtures -- --limit=1 # test one image
```

The importer downloads each source at 2400px, generates the same derivative set
as the admin uploader, compresses the stored source, uploads both, and updates
`listing_images.storage_key` so the app stops using the Unsplash URL. Re-run it
after `npm run db:seed`, which resets those rows to the temporary URLs.

```text
yow-originals-local/
  originals/fixtures/<content-hash>.jpg

yow-public-local/
  listings/<content-hash>-400.avif
  listings/<content-hash>-400.webp
  listings/<content-hash>-800.avif
  listings/<content-hash>-800.webp
  listings/<content-hash>-1200.avif
  listings/<content-hash>-1200.webp
  listings/<content-hash>-1600.avif
  listings/<content-hash>-1600.webp
```

After importing, restart the app so the Next cache picks up the new database
values:

```bash
docker compose restart app
```
