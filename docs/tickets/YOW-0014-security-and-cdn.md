# YOW-0014 — Security, caching & media CDN

**Status:** Done — 2026-12-01 (repo implementation; Cloudflare/R2 dashboard rules and production verification are applied in YOW-0017)
**Depends on:** YOW-0013 (Postgres, server-side search)
**Blocks:** YOW-0015 (staff dashboard)
**Size:** L

## Goal

Keep the site online and cheap under abuse, and serve images, media, and tiles from Cloudflare R2 with long-lived edge caching — without exposing Vercel's free-tier quotas or image optimizer.

## Architecture

```
Visitor
  └── Cloudflare (DNS, proxy, WAF, DDoS, cache)
        ├── HTML/RSC ────────────► Vercel (static/dynamic pages; cached at the edge)
        │                            └── Neon Postgres (listing queries)
        ├── cdn.<domain> ────────► R2 (responsive images, video) + CF cache
        └── tiles.<domain> ──────► R2 (PMTiles) + CF cache

Admin
  └── /admin ───────────────────► Vercel (shared-password auth; never cached)
```

- Cloudflare proxy on (orange cloud), SSL **Full (strict)**.
- Disable Rocket Loader, Auto Minify, and Email Obfuscation — they break Next.js hydration or add no value.
- Launch runs on **Vercel Hobby** by decision. Hobby has no overage billing, so an attack cannot create a Vercel invoice — it can pause the project, and cached HTML/R2 assets keep most of the site available. Document the upgrade trigger (first paid marketing, sustained traffic, or need for Vercel Firewall/Spend Management). Note that the `*.vercel.app` production alias is still publicly reachable and can bypass Cloudflare; Vercel's own DDoS mitigation applies there, but our cache rules do not.

## Why this shape

- Listings now live in Postgres (YOW-0013), and `/buy`/`/rent` filter server-side. Their HTML **varies by query string**, so the edge cache must key on a normalized filter tuple rather than ignore the query. Home and detail pages can still be prerendered/revalidated; filtered results get a short TTL and tag purge on publish.
- Images and tiles are bytes on R2 with immutable URLs; Cloudflare serves them from cache. R2 has zero egress fees.
- The contact Server Action and the `/admin` dashboard are dynamic. Contact is small, captcha-protected and rate-limited; admin is authenticated and always bypasses the cache.

## Why R2 for media

Requirements: a generous free allowance, no bill explosion under attack, sane video behavior, and compatibility with the CDN.

| Option                    | Free allowance                        | Egress                                     | Attack exposure                               | Verdict                     |
| ------------------------- | ------------------------------------- | ------------------------------------------ | --------------------------------------------- | --------------------------- |
| **Cloudflare R2**         | 10 GB, 1M Class A, 10M Class B ops/mo | **$0**                                     | Ops/storage only; cache absorbs most; bounded | **Chosen**                  |
| Backblaze B2 + Cloudflare | 10 GB                                 | $0 through Cloudflare (Bandwidth Alliance) | Similar; spend caps available; more setup     | Runner-up                   |
| AWS S3 + CloudFront       | 5 GB S3, 1 TB CloudFront/mo           | ~$0.085/GB after that                      | A 10 TB flood ≈ $850                          | Avoid                       |
| Bunny.net                 | Trial/paid                            | ~$0.01/GB                                  | Traffic caps help, but bytes are billed       | Viable paid alternative     |
| Cloudinary / ImageKit     | Credit/bandwidth-limited              | Billed or throttled                        | Account throttling or suspension              | Avoid for attack resilience |
| Cloudflare Images         | Paid storage + delivery               | Included                                   | Per-delivery billing under attack             | Not for this                |

R2's decisive property is **zero egress**: a 10 TB image/video flood costs $0 in bandwidth, versus roughly $850 on CloudFront. The remaining exposure is operations and storage, which the edge cache and WAF keep small.

Cost math at launch:

- 40 listings × 5 images × 4 widths ≈ 800 objects, well under 100 MB → $0.
- 50 GB of video → ~$0.60/month storage if it exceeds the free 10 GB; egress $0.
- 100M read operations/month (already extreme) → ~$32; repeated-URL attacks hit Cloudflare's cache, not R2.

Setup requirements and guardrails:

- A Cloudflare account plus a zone whose DNS is on Cloudflare (needed for the `cdn.` and `tiles.` custom domains). **R2 requires a payment method on file even within the free allowance.**
- No guaranteed hard spend cap on R2. Set billing notifications at 50/80/100% and treat the cache/WAF rules as the real cap.
- Never expose the bucket endpoint or an `r2.dev` URL in production; route everything through the proxied custom domain.
- Cache 404s briefly and rate-limit `cdn.`/`tiles.` so random-key scans do not become R2 Class B operations.
- Keep originals private; only derivatives are public.

## DDoS & denial-of-wallet

1. **Cloudflare Free** (verify current plan limits when configuring):
   - Always-on L3/4/7 DDoS mitigation.
   - Managed WAF rules + Security Level + Bot Fight Mode.
   - Under Attack Mode as an incident switch.
   - **If the plan does not include rate-limiting rules, use a small Cloudflare
     Worker** for the dynamic endpoints (`/contact`, `/admin/login`). Do not
     rely on Vercel Firewall on Hobby.
2. **Cache rules (Cloudflare)**
   - `/_next/static/*`, `/fonts/*`, `/brand/*`: cache everything, immutable.
   - `cdn.<domain>`, `tiles.<domain>`: cache everything, ignore query, immutable.
   - `/`, `/homes/*`: cache HTML at the edge (TTL 5–15 min, `stale-while-revalidate`).
   - `/buy`, `/rent`: cache on a **normalized filter query** (sorted, allow-listed parameters) with a short TTL (30–60s). Do not ignore the query; do not cache arbitrary query strings. Purge by tag on publish/unpublish/archive, or accept the short TTL.
   - `/admin/*`: bypass cache entirely (`Cache-Control: no-store`); never cache a response that sets a cookie.
   - Cache 404s briefly to absorb random-slug and random-key scans.
3. **Rate limits**
   - `POST /[locale]/contact` (Server Action) per IP and per ASN: e.g. 5/10 min per IP, 200/min globally.
   - `/buy`, `/rent` per IP: generous (e.g. 120/min) so humans are unaffected; cached responses make this cheap. Because these queries hit Postgres, cap random-query floods with normalized cache keys and WAF rules.
   - `/admin/login` per IP: strict (e.g. 5/15 min) plus a global limit; `/admin/*` writes are rate-limited and require the signed cookie.
   - `cdn.`/`tiles.`: rate-limit bursty clients and return cached 404s for unknown keys.
   - Real client IP: when `CF-Ray` is present, trust **`CF-Connecting-IP`**; never trust arbitrary `X-Forwarded-For`.
4. **Cost controls**
   - Vercel Hobby: no overage billing; monitor usage and accept pause risk (upgrade trigger in YOW-0017).
   - Cloudflare Free: no overage.
   - R2: billing alerts at 50/80/100% of the free allowance. There is no guaranteed hard cap, so cache/WAF rules are the control.
   - Neon: set a compute/autoscaling ceiling, monitor active connections, and keep queries indexed. Cache and rate limits are the first line of defense against query floods.
   - Resend: alert at 50% (free ~3k/month, ~100/day).
   - Review Cloudflare/R2 usage weekly for the first month.
5. **Runbook** (add to `docs/RUNBOOK.md`)
   - Alert → confirm via Cloudflare analytics → enable Under Attack Mode → tighten rate limits → check Vercel/R2/Resend dashboards.
   - Cached static pages continue to serve even if Vercel pauses, as long as the cache TTL has not expired.
   - Rollback: promote the previous Vercel deployment; revert the tile/media URL env var if a bad asset is live.

## Media pipeline (R2)

### Buckets and domains

| Bucket          | Visibility | Domain           | Contents                         |
| --------------- | ---------- | ---------------- | -------------------------------- |
| `yow-originals` | private    | —                | Original uploads, full EXIF      |
| `yow-public`    | public     | `cdn.<domain>`   | Derived AVIF/WebP/MP4, manifests |
| `yow-tiles`     | public     | `tiles.<domain>` | Versioned `.pmtiles` archives    |

- Create with an **APAC location hint** (cannot be changed later).
- Never ship `r2.dev` URLs to production; they are rate-limited and not intended for traffic.
- Public-read only for derivatives; originals stay private behind a token.

### Images

1. Generate derivatives offline (build script or admin upload job), not at request time:
   - widths 400 / 800 / 1200 / 1600, AVIF + WebP, quality ~50–60.
   - content-hashed filenames (`my-khe-villa-01.8f3a2c-1200.avif`).
   - strip EXIF/GPS; normalize orientation.
   - produce a 16–24px LQIP (base64) and intrinsic dimensions.
2. Emit `src/lib/media/manifest.json` (or a TS module) mapping `imageId → { srcset, sizes, width, height, blurDataURL, alt }`.
3. Serve through **one wrapper**, `src/components/media/remote-image.tsx`, which uses `next/image` with a **custom loader** that simply returns the manifest URL:
   - `images.unoptimized: true` (or a loader that never emits `/_next/image`).
   - Reason: Vercel's optimizer is billed per transformation; a crawler varying `url`/`w` can inflate it. Pre-generated derivatives are free to serve and faster.
   - Keep `images.remotePatterns` limited to `cdn.<domain>` if any remote URLs remain.
4. Cache headers: `public, max-age=31536000, immutable`.
5. Hero image: preload the 1600w AVIF, `fetchPriority="high"`, no lazy loading. Everything below the fold lazy-loads with explicit dimensions.
6. Video (when added): H.264/AAC MP4 with `faststart`, 720p/1080p variants, poster image, `preload="metadata"`, no autoplay with sound. Transcode offline with ffmpeg; store segments + manifest in R2 for HLS if tours get long. Do not stream video through Vercel. Cloudflare Stream is the fallback if adaptive bitrate becomes a requirement.
7. Hotlink mitigation: a Cloudflare WAF/transform rule requiring a `Referer` from the site for heavy `cdn.` assets. Treat it as a cost deterrent, not authentication; use signed URLs/cookies for anything non-public.

### CORS

- Images: no CORS needed for `<img>`.
- Tiles: `GET`/`HEAD`, header `Range`, expose `Accept-Ranges`, `Content-Range`, `ETag`.
- Fonts: self-hosted by `next/font`, so no CORS.

## Security headers & CSP

Set in `next.config.ts` `headers()` (static, cache-friendly):

```
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(self)
X-Frame-Options: DENY
```

CSP (start permissive enough to work, then tighten):

```
default-src 'self';
img-src 'self' data: blob: https://cdn.<domain>;
media-src https://cdn.<domain>;
script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com;
style-src 'self' 'unsafe-inline';
font-src 'self';
connect-src 'self' https://cdn.<domain> https://tiles.<domain> https://challenges.cloudflare.com;
worker-src 'self' blob:;
frame-src https://challenges.cloudflare.com;
frame-ancestors 'none';
base-uri 'self';
form-action 'self';
object-src 'none';
```

- `worker-src blob:` is required by MapLibre.
- A nonce-based CSP forces dynamic rendering and defeats edge caching; do not adopt one without re-architecting. Keep the policy tight on sources instead.
- `poweredByHeader: false`.
- Verify with securityheaders.com, Mozilla Observatory, and the browser console on home/buy/detail/contact.

## Secrets & supply chain

- All secrets are server-only; `import 'server-only'` in the Resend/Turnstile, database and admin-auth modules. No secret in `NEXT_PUBLIC_*`.
- Add Neon `DATABASE_URL` (pooled) and `DIRECT_URL` (migrations only), plus `ADMIN_PASSWORD_HASH` and `ADMIN_SESSION_SECRET`, to the server-side env inventory and secret scanning.
- Separate Preview and Production credentials. Previews use a Neon branch and never the production database, inbox, or write-capable R2 tokens.
- R2 tokens: read-only for anything public at runtime; upload tokens are server-only and used by the admin upload route, never shipped to the browser except as a short-lived presigned URL.
- Dependabot + `npm audit` in CI; committed lockfile; patch Next.js within 48h of security releases (16.4.6 includes the Nov 2026 fixes).
- Vercel Deployment Protection on previews; confirm preview responses carry `X-Robots-Tag: noindex`.
- No `dangerouslySetInnerHTML` with user content; email HTML is escaped server-side (YOW-0012).

## Accounts & DNS

- 2FA (hardware key where possible) on Cloudflare, Vercel, GitHub, Resend, R2, and the domain registrar.
- Registrar transfer lock + DNSSEC; restrict Cloudflare zone membership and API tokens to the minimum needed.
- One API token per purpose (cache purge, R2 upload, CI), rotated on offboarding; no account-wide tokens in GitHub secrets.
- Keep the originals bucket private and versioned/lifecycle-managed so a bad overwrite is recoverable.

## Contact & email hardening

- Turnstile verification remains the primary bot control; honeypot + zod limits are secondary.
- Strip CR/LF from `name` and never interpolate user input into email headers; build the subject server-side.
- Resend free tier is ~3k/month and ~100/day; alert at 50%. A flood that exhausts it blocks real enquiries, so keep the phone fallback visible.
- The in-memory limiter in YOW-0012 is best-effort across serverless instances. The edge rate limit is authoritative; add Upstash/Vercel KV only if abuse persists.
- No PII in logs; log result codes and a request id only.

## Performance budgets

| Metric                          | Target                                                                                          |
| ------------------------------- | ----------------------------------------------------------------------------------------------- |
| LCP (mobile 4G, Da Nang)        | < 2.0s                                                                                          |
| CLS                             | < 0.05                                                                                          |
| INP                             | < 200ms                                                                                         |
| Initial JS on `/`               | < 150KB gzip                                                                                    |
| Initial JS on `/buy` (map lazy) | < 180KB gzip before map chunk                                                                   |
| MapLibre chunk                  | lazy, not in the initial bundle                                                                 |
| Hero image                      | < 200KB AVIF at 1600w                                                                           |
| Fonts                           | 2 families, max 4 files, `vietnamese` subset, display only preloaded                            |
| HTML                            | static/revalidated for home + detail; filtered `/buy`/`rent` queries cached 30–60s; p95 < 300ms |

- Use `next/font` with `display: 'swap'` and metric-adjusted fallbacks to avoid CLS.
- Do not load Playfair at body sizes; one display preload, Inter preloaded at 400.
- Third-party scripts: only Turnstile (contact page) and Vercel Analytics.

## Acceptance criteria

- [ ] Repeat requests to `/`, `/buy`, and a detail page return `cf-cache-status: HIT` for the same normalized query.
- [ ] `/buy` and `/buy?beds=2` are cached separately and return different result sets; arbitrary query strings cannot create unbounded cache keys.
- [ ] `/admin/*` cache-bypass and login rate-limit rules are configured here and verified in YOW-0015 (dashboard) and YOW-0017 (launch).
- [ ] No production request hits `/_next/image`; images load from `cdn.<domain>` with `immutable` caching.
- [ ] Images have width/height and LQIP placeholders; CLS target met.
- [ ] Tiles return `206` from `tiles.<domain>`.
- [ ] CSP/security headers present with no console violations; Observatory grade recorded.
- [ ] Contact endpoint rate-limits at the edge and returns 429 after the configured burst.
- [ ] Vercel spend cap + R2/Resend alerts are active.
- [ ] Preview deployments are protected and `noindex`.
- [ ] No secrets in the client bundle (`grep` the build output).
- [ ] Load test against staging (e.g. 1,000 req/min for 5 minutes) with > 90% cache hit on normalized queries, bounded DB load from random query strings, and zero origin errors.
- [ ] Projected monthly cost documented (target < $25 at launch traffic).

## Verify

```bash
curl -sI https://<domain>/buy | grep -iE 'cf-cache-status|strict-transport|x-content-type'
curl -sI 'https://<domain>/buy?beds=2' | grep -i cf-cache-status
grep -r "r2.dev" .next 2>/dev/null || echo "no r2.dev URLs"
npx lighthouse https://<domain>/buy --preset=desktop
```

## Notes

- Hobby is accepted for launch by decision; revisit it when the upgrade trigger is hit. Do not let the exception become the permanent default.
- R2 requires a payment method to enable, even on the free allowance. Budget alerts are not a hard cap; the cache rules are.
- Do not proxy API/Server Action POSTs through a cached path; the cache rules must exclude non-GET methods.
- If Cloudflare's free rate-limiting limits change, fall back to a small Worker or Vercel Firewall and document it.

## Implementation notes (2026-12-01)

- **Headers/CSP:** `src/lib/security/headers.ts` builds the static policy consumed by `next.config.ts`. The policy stays nonce-free so HTML remains edge-cacheable; `script-src 'unsafe-inline'` is required for Next's bootstrap and JSON-LD. HSTS is production-only, previews get `X-Robots-Tag: noindex`, and `/admin/*` is `no-store` + `noindex` before YOW-0015 creates those routes. `poweredByHeader: false`.
- **Images:** a custom loader (`src/lib/media/image-loader.ts`) replaces `images.unoptimized`. R2 derivative URLs follow `<base>-<width>.{avif,webp}` and are rewritten to the configured 400/800/1200/1600 widths; Unsplash fixture URLs get a responsive `w` parameter. Production therefore makes no `/_next/image` requests. `remotePatterns` is restricted to `NEXT_PUBLIC_MEDIA_BASE_URL` (Unsplash only when no CDN is configured).
- **Media pipeline:** `scripts/build-media.ts` generates content-hashed AVIF/WebP derivatives (400/800/1200/1600), strips EXIF/GPS, normalizes orientation, produces 24px LQIPs, and rewrites `src/lib/media/manifest.json`. Listing reads still take width/height/blur from Postgres; the manifest is for the upload job and non-database media. Upload remains a `wrangler r2 object put` step with immutable `Cache-Control`, documented in `docs/CLOUDFLARE.md`.
- **Edge cache:** `src/lib/cache/edge.ts` and `proxy.ts` emit `Cloudflare-CDN-Cache-Control`. Normalized `/buy`/`/rent` filter tuples get `s-maxage=60, stale-while-revalidate=30`; free-text searches and opaque cursors are `no-store`. The proxy 308-redirects non-canonical results URLs (unknown/invalid/unsorted parameters) to a no-store URL, so arbitrary query strings cannot create cache entries even if the dashboard rule is misconfigured. Cloudflare cache-key allow-listing is in `docs/CLOUDFLARE.md`.
- **Rate limits:** the authoritative contact/admin/results rules are Cloudflare rate-limiting rules; the app-level limiter stays as defense in depth. `docs/CLOUDFLARE.md` includes the expressions and a Worker fallback note for plans without native rules.
- **Operations:** `docs/CLOUDFLARE.md` covers DNS/TLS, cache rules, R2 buckets/CORS, preview protection and verification; `docs/RUNBOOK.md` covers incident response, cost alerts, media/tile refresh and rollback.
- **Supply chain:** `scripts/check-secrets.mjs` scans `.next/static` and `.next/server` for server-only env values and `r2.dev` URLs. `scripts/verify-production.sh` checks headers, cache status, `/admin`, CDN immutability and tile range/CORS after deploy.

**Deviation from the ticket:** the `imageId → srcset/LQIP` manifest is generated for the upload tooling, but public rows continue to store width/height/blur per image in `listing_images` (YOW-0013) and derive srcsets by naming convention in the loader. This avoids a second lookup and keeps the database as the single source of truth for listing photos. Cloudflare/R2 account configuration is documented rather than applied by the app; YOW-0017 performs it and closes the production acceptance boxes below.
