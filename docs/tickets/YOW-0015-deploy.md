# YOW-0015 — Vercel deployment & launch checklist

**Status:** Todo
**Depends on:** YOW-0014
**Blocks:** Launch
**Size:** S

## Goal

Ship the hardened site to production: Vercel Hobby behind Cloudflare, R2 media/tiles on custom domains, real keys, and a launch checklist that closes the remaining content and legal gaps.

## Scope

**In**

- Git remote, CI checks, Vercel project on **Hobby** with a documented upgrade trigger.
- Cloudflare DNS + proxy for the apex, `cdn.`, and `tiles.`.
- Environment variables per environment.
- Turnstile hostnames, Resend domain verification, R2 custom domains.
- Production smoke, cache, security-header, and Lighthouse verification.
- Billing alerts and a launch checklist (no Vercel spend cap exists on Hobby).

**Out**

- Security/caching implementation details (YOW-0014).
- Real listing ingestion, auth, database (future phases).

## Steps

1. **Repo & CI**
   - `git init` if needed, push to GitHub/GitLab.
   - Protect `main`; require lint, typecheck, test, and build to pass.
2. **Vercel project**
   - Import the repo; framework preset Next.js; root = repo root.
   - Node 22.
   - **Stay on Hobby for now** (accepted risk). Write the upgrade trigger in the README: first paid marketing, sustained traffic, or any need for Vercel Firewall/Spend Management. Hobby has no overage billing, so there is no bill spike — but it can pause the project at its limits.
   - Set the function region to **Singapore (`sin1`)** if Hobby allows region selection — the nearest Vercel region to Da Nang. If not, the contact action runs in the default region and is simply a little slower for VN users.
   - Hobby has no Spend Management. Cost safety comes from static-first pages, Cloudflare caching, and R2's zero egress, not a Vercel cap.
3. **Environment variables**
   - `Preview`: preview Turnstile/Resend keys, local or preview media URLs, `NEXT_PUBLIC_ALLOW_INDEXING=false`.
   - `Production`: production keys, `NEXT_PUBLIC_SITE_URL=https://<domain>`, indexing decision.
   - Never commit `.env`; never expose secrets in `NEXT_PUBLIC_*`.
4. **DNS & proxy (Cloudflare)**
   - Move the zone to Cloudflare (or add the domain there) and create:
     - apex `A`/CNAME-flattened to Vercel with the **orange cloud on**
     - `www` → apex redirect
     - `cdn` → R2 public bucket custom domain
     - `tiles` → R2 tile bucket custom domain
   - Vercel domain verification behind Cloudflare: use the TXT record Vercel provides; expect the dashboard to warn that a proxy is detected.
   - SSL/TLS mode **Full (strict)**. Do **not** enable Rocket Loader, Auto Minify, or Email Obfuscation.
   - Confirm HSTS and security headers survive the proxy.
   - Turnstile: add apex + `www` + `*.vercel.app` preview hosts to the widget.
   - Resend: verify the sending domain (SPF/DKIM/DMARC), switch `CONTACT_FROM_EMAIL` to `hello@<domain>`.
5. **Production verification**
   - Pushing to `main` deploys; a PR gets a preview URL.
   - `curl -sI https://<domain>/buy | grep -i cf-cache-status` shows `HIT` on repeat requests (YOW-0014 rules).
   - `curl -sI https://<domain>/buy?beds=2` returns the **same cached HTML** (query-independent by design).
   - Images load from `cdn.<domain>`; no `/_next/image` requests in the network panel.
   - Tiles load from `tiles.<domain>` with `206` responses.
   - Submit a real contact message; confirm delivery, reply-to, and listing context. Confirm the Turnstile challenge appears.
   - Verify language switch, client-side filters, detail pages, 404 in both locales.
   - Run securityheaders.com / Mozilla Observatory against production; record the grade.
   - Run Lighthouse mobile on home and buy; record scores.
   - Check `robots.txt` / `sitemap.xml` match the indexing decision.
6. **Monitoring & alerts**
   - Uptime monitor on `/` and `/buy` (both locales).
   - Vercel Analytics/Speed Insights confirm data.
   - Cloudflare analytics + R2 operations + Resend delivery dashboards checked.
   - Alerts at 50% of R2/Resend free allowances; Vercel spend cap active.
   - Note where to find function logs for the contact action.

## Launch blockers

- [ ] **Plan.** Hobby accepted with a documented upgrade trigger; no-overage behavior and the `*.vercel.app` bypass understood.
- [ ] **Edge.** Cloudflare proxy active on the apex with Full (strict); cache rules verified (`HIT` on `/buy`).
- [ ] **Media.** Production images on `cdn.<domain>` with immutable caching; no `/_next/image` traffic; R2 billing alerts set; video (if any) tested on mobile.
- [ ] **Tiles.** Archive on `tiles.<domain>`, CORS + `Range` → `206`, attribution visible, refresh scheduled.
- [ ] **Security sign-off.** YOW-0014 acceptance criteria met, including CSP/header checks and contact rate limiting.
- [ ] **Real content.** Licensed property photography, verified stats, no placeholder copy.
- [ ] **Legal.** Privacy, Terms, and brokerage license/registration details reviewed for Vietnam.
- [ ] **Contact delivery.** Verified Resend domain, monitored inbox, correct fallback phone.
- [ ] **Indexing.** `NEXT_PUBLIC_ALLOW_INDEXING=true` only once real listings exist.
- [ ] **Brand.** Final logo, colors, and fonts (Playfair + Inter or the brand replacement) in place with Vietnamese glyph coverage.

## Environment matrix

| Variable                         | Preview                  | Production                                       |
| -------------------------------- | ------------------------ | ------------------------------------------------ |
| `NEXT_PUBLIC_SITE_URL`           | preview URL              | `https://<domain>`                               |
| `NEXT_PUBLIC_VND_PER_USD`        | 26000                    | current rate                                     |
| `NEXT_PUBLIC_PMTILES_URL`        | local extract `/tiles/…` | `https://tiles.<domain>/vietnam-YYYY-MM.pmtiles` |
| `NEXT_PUBLIC_MEDIA_BASE_URL`     | Unsplash or preview CDN  | `https://cdn.<domain>`                           |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | test/preview key         | prod key                                         |
| `TURNSTILE_SECRET_KEY`           | test secret              | prod secret                                      |
| `RESEND_API_KEY`                 | dev key                  | prod key                                         |
| `CONTACT_TO_EMAIL`               | your inbox               | business inbox                                   |
| `CONTACT_FROM_EMAIL`             | onboarding@resend.dev    | `hello@<domain>`                                 |
| `NEXT_PUBLIC_ALLOW_INDEXING`     | `false`                  | decision                                         |

## Acceptance criteria

- [ ] Pushing to `main` deploys production; PRs get preview URLs that are `noindex`.
- [ ] Apex serves over HTTPS with the chosen `www` redirect and HSTS.
- [ ] Cached HTML, media, and tiles are served by Cloudflare, not re-fetched from Vercel/R2 on every view.
- [ ] No secret appears in the client bundle or in build logs.
- [ ] A real contact submission arrives with the correct reply-to and listing context.
- [ ] Security headers and CSP produce no console violations.
- [ ] Lighthouse production scores meet YOW-0013 targets.
- [ ] Spend caps and alerts are active where they exist (R2/Resend); Hobby's no-overage behavior is confirmed.
- [ ] All launch blockers are checked or explicitly accepted in writing.
- [ ] Rollback: the previous deployment can be promoted from Vercel in under a minute; the previous tile archive URL is still reachable.

## Verify

```bash
curl -I https://<domain>/                         # 307 → /vi, HSTS present
curl -sI https://<domain>/buy | grep -i cf-cache-status
curl -sI https://<domain>/buy?beds=2 | grep -i cf-cache-status
curl -sI https://cdn.<domain>/listings/example-1600.avif
curl -sI -H "Range: bytes=0-1" https://tiles.<domain>/vietnam-YYYY-MM.pmtiles   # 206
curl -s https://<domain>/robots.txt
```

## Post-launch (next phase)

- Decide on real listing storage (Postgres/Supabase) and replace the repository implementation; move from client-filtered static data to API + pagination at that point.
- Add auth only when saved homes/searches are in scope.
- Revisit "search this area", clustering, richer detail pages, and a CMS for copy/imagery.
- Automate the PMTiles refresh (extract → R2 → env) and the image derivative rebuild.
- Upgrade to Vercel Pro when the trigger is hit; then set Spend Management, use the Firewall, and optionally restrict the `*.vercel.app` alias.
- Review Cloudflare cache hit ratio, Vercel usage, R2 operations, and Resend volume monthly.
