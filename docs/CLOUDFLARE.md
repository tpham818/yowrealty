# Cloudflare, R2 & edge configuration (YOW-0014)

This is the operational companion to the static security headers in
`next.config.ts`. The app side is committed; the account-side rules below must
be applied in the Cloudflare dashboard before launch (verified in YOW-0017).

Keep this file in sync with:

- `src/lib/security/headers.ts` — CSP, HSTS, `/admin` no-store/noindex.
- `src/lib/cache/edge.ts` — which results responses may be cached at the edge.
- `src/lib/media/derivatives.ts` — derivative width/format convention.
- `scripts/build-media.ts` — offline derivative + LQIP generation.
- `docs/RUNBOOK.md` — incident and cost response.

## 1. DNS and TLS

| Record  | Target                        | Proxy  |
| ------- | ----------------------------- | ------ |
| `@`     | Vercel (A/CNAME flattening)   | Orange |
| `www`   | Redirect to apex              | Orange |
| `cdn`   | R2 `yow-public` custom domain | Orange |
| `tiles` | R2 `yow-tiles` custom domain  | Orange |

- SSL/TLS mode: **Full (strict)**.
- Always Use HTTPS: on. Minimum TLS: 1.2 (or 1.3 if previews allow).
- **Disable** Rocket Loader, Auto Minify, and Email Obfuscation.
- Keep the `*.vercel.app` alias in mind: it bypasses these rules. Vercel's own
  DDoS protection still applies, but our cache/WAF do not. Review it in Vercel
  analytics; upgrade when the YOW-0017 trigger is hit.
- Turnstile hostnames: apex, `www`, and `*.vercel.app` preview hosts.

## 2. Cache rules

Order matters. Put bypass rules before cache rules. Non-GET methods must never
be cached; Cloudflare does not cache POST by default, but make it explicit.

### 2.1 Bypass rules

| Name              | Expression                                                                                                                                                                                                                                     | Action       |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| Admin bypass      | `starts_with(http.request.uri.path, "/admin") or starts_with(http.request.uri.path, "/api/admin")`                                                                                                                                             | Bypass cache |
| Contact POST      | `http.request.method eq "POST" and http.request.uri.path matches "^/(vi\|en)/contact/?$"`                                                                                                                                                      | Bypass cache |
| Unbounded results | `http.request.uri.path matches "^/(vi\|en)/(buy\|rent)/?$" and (http.request.uri.query contains "q=" or http.request.uri.query contains "keywords=" or http.request.uri.query contains "cursor=" or http.request.uri.query contains "trail=")` | Bypass cache |

The origin also emits `Cloudflare-CDN-Cache-Control: no-store` for the same
unbounded queries (`src/proxy.ts`), so a missed dashboard rule fails closed.

### 2.2 Static and media assets

| Name        | Expression                                             | Edge TTL                                     |
| ----------- | ------------------------------------------------------ | -------------------------------------------- |
| Next static | `starts_with(http.request.uri.path, "/_next/static/")` | 1 year, immutable (Next already sets this)   |
| Brand/fonts | `http.request.uri.path matches "^/(brand\|fonts)/"`    | 1 year, immutable                            |
| CDN objects | `http.host eq "cdn.<domain>"`                          | Respect origin `Cache-Control` (immutable)   |
| Tiles       | `http.host eq "tiles.<domain>"`                        | Respect origin `Cache-Control`; enable Range |
| Map assets  | `starts_with(http.request.uri.path, "/map-assets/")`   | 7 days                                       |

R2 custom domains cache objects according to the object's `Cache-Control`
metadata. Upload derivatives with:

```bash
wrangler r2 object put "yow-public/<key>" --file "<file>" \
  --cache-control "public, max-age=31536000, immutable"
```

Never expose the bucket S3 endpoint or an `r2.dev` URL in production.

### 2.3 HTML

| Name    | Expression                                                  | Cache key                                                                                                    | Edge TTL                         |
| ------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------- |
| Results | `http.request.uri.path matches "^/(vi\|en)/(buy\|rent)/?$"` | Include only `beds,baths,minPrice,maxPrice,minArea,maxArea,types,amenities,views,sort`; sort query arguments | 60s, `stale-while-revalidate=30` |
| Home    | `http.request.uri.path matches "^/(vi\|en)/?$"`             | None (ignore query)                                                                                          | 5–15 min                         |
| Detail  | `http.request.uri.path matches "^/(vi\|en)/homes/[^/]+/?$"` | None (ignore query)                                                                                          | 5–15 min                         |

The results allow-list deliberately excludes `q`, `keywords`, `cursor`, and
`trail`: those are bypassed. Unknown parameters are dropped from the cache key,
so a random `?utm_source=…` or `?foo=…` cannot create unbounded cache entries.
The app also 308-redirects non-canonical results URLs to a `no-store` canonical
URL (`canonicalResultsPath` in `src/lib/cache/edge.ts`), which drops unknown
parameters, invalid values and unstable ordering before they reach the page.
The app serializes filters in a stable order (`filtersToSearchParams`); enable
Cloudflare's query-string sorting if it is available on the plan.

Enable short-lived 404 caching if the plan exposes it. Next.js 404s are cheap
but random-slug scans should not reach the origin every time.

### 2.4 Purge

`revalidateListings()` expires Next tags/routes and calls the Cloudflare purge
API for the affected URLs when `CLOUDFLARE_ZONE_ID` and
`CLOUDFLARE_API_TOKEN` are set. Use a dedicated token with **Zone.Cache Purge**
only; never an account-wide token. Purge examples:

```bash
curl -X POST "https://api.cloudflare.com/client/v4/zones/$CLOUDFLARE_ZONE_ID/purge_cache" \
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
  -H "Content-Type: application/json" \
  --data '{"files":["https://<domain>/vi/buy","https://<domain>/en/buy"]}'
```

## 3. Rate limiting

Verify the current plan's rate-limiting allowance before launch. If native rules
are unavailable, put the same thresholds in a small Worker in front of the
dynamic paths (or upgrade) and record the deviation. Rules return **429** on
burst.

| Rule           | Expression                                                                                   | Characteristics | Threshold        |
| -------------- | -------------------------------------------------------------------------------------------- | --------------- | ---------------- |
| Contact per IP | `http.request.method eq "POST" and http.request.uri.path matches "^/(vi\|en)/contact/?$"`    | IP              | 5 / 10 minutes   |
| Contact global | same                                                                                         | IP (high cap)   | 200 / 1 minute   |
| Results per IP | `http.request.method eq "GET" and http.request.uri.path matches "^/(vi\|en)/(buy\|rent)/?$"` | IP              | 120 / 1 minute   |
| Admin login    | `http.request.method eq "POST" and http.request.uri.path eq "/admin/login"`                  | IP              | 5 / 15 minutes   |
| Admin global   | same                                                                                         | IP (high cap)   | 100 / 15 minutes |
| Admin uploads  | `http.request.method eq "POST" and http.request.uri.path eq "/api/admin/media/process"`      | IP              | 10 / 1 minute    |
| Admin writes   | `http.request.method eq "POST" and starts_with(http.request.uri.path, "/admin")`             | IP              | 120 / 1 minute   |
| CDN burst      | `http.host eq "cdn.<domain>"`                                                                | IP              | 600 / 1 minute   |
| Tiles burst    | `http.host eq "tiles.<domain>"`                                                              | IP              | 600 / 1 minute   |

- Trust **`CF-Connecting-IP`** when `CF-Ray` is present. Never trust arbitrary
  `X-Forwarded-For`; `src/lib/contact/ip.ts` implements this.
- The app-level contact limiter is defense in depth only: serverless instances
  do not share memory. The edge rule is authoritative.
- WAF: Managed Rules on, Security Level Medium, Bot Fight Mode on. Use **Under
  Attack Mode** as the incident switch, not as a permanent setting.
- Hotlink mitigation: for heavy `cdn.` media, add a WAF/transform rule requiring
  a `Referer` from the site. Treat it as a cost deterrent, not authentication.

## 4. R2 buckets

| Bucket          | Visibility | Domain           | Contents                               |
| --------------- | ---------- | ---------------- | -------------------------------------- |
| `yow-originals` | private    | —                | Original uploads, full EXIF            |
| `yow-public`    | public     | `cdn.<domain>`   | AVIF/WebP derivatives, video, manifest |
| `yow-tiles`     | public     | `tiles.<domain>` | Versioned `.pmtiles` archives          |

- Create each bucket with an **APAC location hint** (it cannot be changed).
- Enable versioning/lifecycle on `yow-originals` so a bad overwrite is
  recoverable.
- Public-read only for derivatives. Keep originals behind a token.
- R2 requires a payment method even on the free allowance. Set billing alerts at
  50/80/100%; there is no guaranteed hard cap. For YOW-0024, also set a
  **7 GB storage alert** so video growth is visible before the 10 GB free tier
  is reached.
- Expected launch usage: ~40 listings × 5 photos × 4 widths × 2 formats ≈ 1,600
  objects for images. Videos are capped at 3 × 80 MB = 240 MB per listing at
  the worst case. At a ~20 MB average, 100 video-heavy listings ≈ 6 GB video +
  1.5 GB images ≈ 7.5 GB; at the full cap the 10 GB free tier only holds ~35
  listings. Migrate to Cloudflare Stream earlier if long/high-bitrate clips
  become common or the 5 min/80 MB limits must grow.
- **Admin upload CORS.** The browser PUTs a presigned URL directly into
  `yow-originals`, so that bucket needs a CORS policy allowing `PUT` from the
  site origin (`content-type` signed):

  ```json
  [
    {
      "AllowedOrigins": ["https://<domain>"],
      "AllowedMethods": ["PUT", "GET", "HEAD"],
      "AllowedHeaders": ["content-type"],
      "ExposeHeaders": ["ETag"],
      "MaxAgeSeconds": 3600
    }
  ]
  ```

  `yow-public` only needs `GET`/`HEAD` (the custom domain serves it). Keep
  Cloudflare Access or a WAF origin check off the presigned host: the signed URL
  is the authorization.

- **R2 API tokens (server-only):** one token for the upload route with Object
  Read + Write on both buckets (`R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`,
  `R2_ACCOUNT_ID`). Scope it to these two buckets only and use separate Preview
  and Production tokens; the values never reach the browser. The only browser
  credential is the 15-minute presigned PUT for one non-guessable key.

### Tiles CORS

PMTiles reads the archive with ranged browser `fetch` requests, so the bucket
must return CORS headers. `GET`/`HEAD`, `Range`, expose range/ETag headers:

```json
[
  {
    "AllowedOrigins": ["https://<domain>"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["Range", "If-None-Match"],
    "ExposeHeaders": [
      "Accept-Ranges",
      "Content-Range",
      "Content-Length",
      "ETag"
    ],
    "MaxAgeSeconds": 86400
  }
]
```

Phase 1 has no custom domain and uses the shared `yow-public` bucket, so widen
`AllowedOrigins` to `["*"]` until the `tiles.<domain>` cutover. Use a separate
`yow-tiles` bucket with the origin-scoped policy above for production.

Verify:

```bash
curl -sI -H "Range: bytes=0-1" "https://tiles.<domain>/<archive>.pmtiles" | head
# expect 206 Partial Content and Accept-Ranges/Content-Range
```

## 5. Preview deployments

- Production deploys are manual; see
  [DEPLOYMENT.md](./DEPLOYMENT.md#deploying). Pull requests still get preview
  deployments automatically.
- Turn on Vercel Deployment Protection for previews.
- `next.config.ts` adds `X-Robots-Tag: noindex, nofollow` whenever
  `VERCEL_ENV` is set and is not `production`.
- Previews use a Neon branch and preview-only Turnstile/Resend/R2 credentials.
- Keep `NEXT_PUBLIC_ALLOW_INDEXING=false` on previews.

## 6. Verification

```bash
BASE_URL=https://<domain> \
CDN_ASSET_URL=https://cdn.<domain>/listings/example-1600.avif \
TILES_URL=https://tiles.<domain>/vietnam-YYYY-MM.pmtiles \
npm run verify:production

npm run build
npm run secrets:check
```

Notes:

- `cf-cache-status: HIT` appears on the second request to `/vi/buy`.
- `/vi/buy` and `/vi/buy?beds=2` must return different result sets.
- No production request may hit `/_next/image`; images load from `cdn.<domain>`.
- Security headers/CSP must produce no console violations on home, buy, detail
  and contact. Record the securityheaders.com/Mozilla Observatory grade in
  YOW-0017.
- `grep -R "r2.dev" .next` must be empty.
