# YOW Realty runbook

Operational procedures for the launch stack: Cloudflare → Vercel (Next.js) →
Neon Postgres, with Cloudflare R2 for media and tiles.

Related: [`docs/CLOUDFLARE.md`](./CLOUDFLARE.md), [`README.md`](../README.md),
and the launch checklist in [`docs/tickets/YOW-0017-deploy.md`](./tickets/YOW-0017-deploy.md).

## 1. Alarm triage

1. Confirm scope in **Cloudflare Analytics** (requests, cached vs. uncached,
   status codes, top paths/ASNs).
2. Check **Vercel** function invocations/errors and project usage (Hobby has no
   overage billing; it can pause the project instead).
3. Check **Neon** active connections, compute, slow queries, and storage.
4. Check **R2** Class A/B operations and storage; check **Resend** delivery and
   monthly volume.
5. If the site is under active attack:
   - Enable **Under Attack Mode**.
   - Tighten the contact and results rate limits (temporarily halve them).
   - Add a temporary WAF block for the offending ASN/path if safe.
   - Do **not** disable Cloudflare's proxy: cached HTML/R2 assets are what keep
     the site serving if Vercel pauses.

## 2. Cost alerts

| Service    | Where                            | Alert / control                                                 |
| ---------- | -------------------------------- | --------------------------------------------------------------- |
| Cloudflare | Billing                          | No overage on Free; watch rate-limit rule count on plan changes |
| Vercel     | Usage dashboard                  | Hobby: no spend cap; monitor and accept possible pause          |
| Neon       | Billing + project compute limits | Budget alert; cap autoscaling; index-heavy queries reviewed     |
| R2         | Billing                          | Alerts at 50/80/100% of free allowance; cache is the real cap   |
| Resend     | Resend dashboard                 | Alert at 50% (~3k/month, ~100/day)                              |

Upgrade to Vercel Pro when the first paid marketing starts, traffic is
sustained, or Vercel Firewall/Spend Management is needed. Do not let Hobby
become the permanent default.

**Projected launch cost:** domain ~$12/year; Vercel Hobby $0; Cloudflare Free
$0; R2 ~$0 (≈1,600 tiny derivative objects, zero egress); Neon free tier ~$0;
Resend free tier ~$0. Target is under $25/month; the first paid upgrade trigger
is Vercel Pro (or Cloudflare R2 storage if video exceeds 10 GB).

## 3. Cache and content freshness

- A listing write should call `revalidateListings({ slug })` (YOW-0015). It
  refreshes `listing_summary`, expires Next tags/routes, and purges Cloudflare
  URLs when the API token is configured.
- If a stale result page is reported:
  1. Check whether the query has `q`, `keywords`, `cursor`, or `trail` — those
     bypass the edge cache by design.
  2. Purge the specific `/vi/buy`, `/en/buy`, `/vi/rent`, `/en/rent` URLs and
     the detail page.
  3. Confirm the next request is a `MISS`, then a `HIT`.
- Never purge the whole zone for routine edits; it turns a small write into a
  traffic spike against Vercel and Neon.

## 4. Media pipeline

```bash
# Build derivatives + LQIP + manifest from private originals:
MEDIA_ORIGINALS_DIR=media/originals npm run media:build

# Upload derivatives to the public bucket with immutable metadata:
# (repeat for each file; key is relative to media/derived/)
wrangler r2 object put "yow-public/<key>" --file "media/derived/<key>" \
  --cache-control "public, max-age=31536000, immutable"
```

- Widths are 400/800/1200/1600 in AVIF + WebP; quality is ~55–60.
- Originals stay in `yow-originals` (private, versioned). Only derivatives are
  public.
- If a bad derivative is live, upload a corrected object under a **new key** and
  update the listing row; immutable URLs must never be overwritten. If an
  overwrite is unavoidable, purge that URL and its variants.
- `npm run secrets:check` must report no server-only values in `.next/static`
  or `.next/server`, and no `r2.dev` URLs.

## 5. Tiles

- Production archive lives at `tiles.<domain>` with CORS + range requests.
- Verify `206` with:

  ```bash
  curl -sI -H "Range: bytes=0-1" "https://tiles.<domain>/<archive>.pmtiles"
  ```

- To refresh: extract a new dated archive, upload it (immutable), update
  `NEXT_PUBLIC_PMTILES_URL`, redeploy, and keep the previous archive reachable
  for rollback. Never overwrite an immutably cached archive.
- If the map loads but tiles 403/404, check the custom domain, bucket policy,
  CORS `AllowedOrigins`, and that the env var points at the new object.

## 6. Contact email

- Symptom: submissions show the generic error or no email arrives.
  1. Check Resend delivery logs and domain verification (SPF/DKIM/DMARC).
  2. Check `RESEND_API_KEY`, `CONTACT_FROM_EMAIL`, `CONTACT_TO_EMAIL`.
  3. Check function logs for `[contact] rejected` result codes — they contain no
     name, email, message, or IP.
  4. If the free tier is exhausted, the phone fallback stays visible; do not
     increase the Turnstile difficulty to compensate.
- Rotate a leaked Resend key immediately and redeploy.

## 7. Secrets and access

- 2FA (hardware key where possible) on Cloudflare, Vercel, GitHub, Resend, R2,
  Neon, and the registrar. Registrar transfer lock + DNSSEC.
- One API token per purpose (cache purge, R2 upload, CI); rotate on offboarding.
- Keep Preview and Production credentials separate. Previews use a Neon branch
  and must never write production.
- If `ADMIN_SESSION_SECRET` is rotated, every admin session is invalidated
  (YOW-0015). If a secret appears in a build artifact, rotate it, purge caches,
  and redeploy before investigating the cause.

## 8. Rollback

1. Promote the previous Vercel deployment (under a minute).
2. If a bad tile/media asset is live, point the corresponding env var back to
   the previous immutable object and redeploy.
3. If a bad database migration is involved, use the Neon branch/PITR path
   documented in YOW-0013/0017; do not hand-edit production tables during an
   incident.
4. If Cloudflare rules are the cause, disable the last rule (cache/rate limit)
   and re-test `/vi/buy` before re-enabling.

## 9. Known accepted risks

- Vercel Hobby is non-commercial and has no spend cap; an attack can pause the
  project. Cached HTML and R2 assets remain available.
- The `*.vercel.app` alias bypasses Cloudflare. Watch it; upgrade if targeted.
- The in-memory contact limiter is per serverless instance; the edge rule is the
  real limit.
- R2 has no guaranteed hard spend cap; the cache/WAF rules are the control.
- The shared admin password has no per-person attribution (YOW-0015).
