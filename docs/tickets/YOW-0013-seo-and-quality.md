# YOW-0013 — SEO, accessibility, analytics & error states

**Status:** Todo
**Depends on:** YOW-0012
**Blocks:** YOW-0014
**Size:** M

## Goal

Make the site crawlable, shareable, accessible, and observable — and give visitors real 404/error pages instead of framework defaults.

## Scope

**In**

- Localized metadata for every route, with canonical + hreflang.
- `sitemap.ts`, `robots.ts`, `manifest`, icons.
- JSON-LD: `RealEstateAgent`/`Organization` on home, `BreadcrumbList` + listing schema on detail (from YOW-0011), `WebSite` with search action (optional).
- Localized `not-found.tsx` and `error.tsx` (with reset), plus a global-error fallback.
- Indexing gate for mock listing pages.
- Accessibility audit and fixes.
- Vercel Analytics + Speed Insights.
- Optional Playwright smoke suite.
- Placeholder Privacy/Terms pages.

**Out**

- Real legal copy (placeholders flagged for review).
- A CMS-driven blog or content marketing.
- Cookie consent banner unless analytics requires it (Vercel Analytics is cookieless).

## Metadata

- `src/lib/seo/metadata.ts` with `buildMetadata({ locale, title, description, path, image? })` returning:
  - `title`, `description`, `alternates.canonical`, `alternates.languages` (`vi`, `en`, `x-default` → `/vi`), `openGraph`, `twitter`.
- Title template: `%s | YOW Realty` (home uses the bare brand title).
- Use `metadataBase: new URL(NEXT_PUBLIC_SITE_URL)`.
- No duplicate titles; each route has a unique, localized description.
- Detail pages: `robots: { index: false }` unless `NEXT_PUBLIC_ALLOW_INDEXING === 'true'`.

## Sitemap & robots

- `src/app/sitemap.ts`: home, buy, rent, contact, privacy, terms for both locales, plus detail pages (only when indexing is allowed), with `alternates.languages`.
- `src/app/robots.ts`: allow all when indexing is on; `disallow: /` plus a comment when off. Always point to the sitemap.
- Verify generated output locally and on preview.

## Icons & manifest

- `app/icon.svg`, `app/apple-icon.png`, `app/favicon.ico` sourced from `public/brand/`.
- `app/manifest.ts`: name, short name, theme color, background, icons.
- OG image: reuse a static 1200×630 asset now; note dynamic `ImageResponse` as a later improvement.

## Error states

- `src/app/[locale]/not-found.tsx`: heading, line, links to home/buy/rent. Localized.
- `src/app/[locale]/error.tsx`: client component with `reset()` button, localized generic copy, and a `console.error` in dev only.
- Invalid locale currently hits next-intl's not-found; make sure it renders the same branded page.
- Verify no sensitive error details leak in production.

## Accessibility audit

- Automated: axe DevTools or `@axe-core/playwright` on home, buy, detail, contact in both locales.
- Manual: keyboard-only pass on header, filter bar, popovers, modal, map markers, form; screen-reader pass on the filter modal and form errors.
- Checks:
  - one `<h1>` per page; heading order
  - landmarks (`header`, `nav`, `main`, `footer`) and a skip link
  - visible `:focus-visible` on all interactive elements
  - color contrast ≥ 4.5:1 for text, 3:1 for UI
  - `alt` text on content images; `alt=""` on decorative
  - no keyboard traps; `Esc` closes overlays
  - map markers reachable and labeled
  - motion respects `prefers-reduced-motion`
  - form errors announced
- Fix everything found; log accepted exceptions with reasons in the ticket.

## Analytics

- `@vercel/analytics` and `@vercel/speed-insights` in the root layout.
- Track a small set of custom events (optional, via `track`):
  - `search_submitted` (mode, hasQuery)
  - `filter_applied` (group)
  - `listing_opened` (slug, mode)
  - `contact_submitted` (withListing)
- No PII in event payloads; no user IDs (no auth).

## Optional Playwright smoke (recommended)

- Install Playwright, one project (chromium).
- Specs:
  1. Home loads in `/vi`, Buy tab navigates to `/vi/buy?q=`.
  2. Language switch on `/vi/buy?beds=2` lands on `/en/buy?beds=2`.
  3. Filter by 2+ beds and price, URL changes, count updates.
  4. Modal apply/clear changes results.
  5. Contact form shows validation errors for empty submit.
  6. Unknown slug shows 404.
- Run against `next build && next start` in CI; keep it out of the default `npm test`.

## Acceptance criteria

- [ ] Every route has a unique localized title/description, canonical, and `vi`/`en`/`x-default` hreflang.
- [ ] `/sitemap.xml` and `/robots.txt` are correct for both indexing modes.
- [ ] Sharing a detail URL produces a sensible OG card (title/description/image).
- [ ] JSON-LD validates with no errors.
- [ ] 404 and error pages are branded and localized; `reset()` works.
- [ ] axe reports no serious/critical issues on the four key pages in both locales.
- [ ] Vercel Analytics + Speed Insights load only in production (or with a dev flag).
- [ ] Lighthouse (mobile) ≥ 90 Performance, ≥ 95 Accessibility, ≥ 95 Best Practices, ≥ 95 SEO on home and buy. Document any exception with a reason.
- [ ] Optional Playwright suite passes locally.

## Verify

```bash
npm run build && npm start
# check /sitemap.xml, /robots.txt, view-source meta on /vi and /en
npx playwright test        # if added
```

## Notes

- Turning on indexing is a launch decision; keep `NEXT_PUBLIC_ALLOW_INDEXING=false` until real listings and legal pages exist.
- Do not add a cookie banner for Vercel Analytics; it is cookieless.
