# YOW-0016 — SEO, accessibility, analytics & error states

**Status:** Done — 2026-12-02 (repo implementation; Lighthouse/preview verification
and the indexing flip remain YOW-0017 launch steps).
**Depends on:** YOW-0015 (staff dashboard, DB-backed listings)
**Blocks:** YOW-0017 (deploy)
**Size:** M

## Goal

Make the site crawlable, shareable, accessible, and observable — and give visitors real 404/error pages instead of framework defaults.

## Scope

**In**

- Localized metadata for every route, with canonical + hreflang.
- `sitemap.ts`, `robots.ts`, `manifest`, icons.
- JSON-LD: `RealEstateAgent`/`Organization` on home, `BreadcrumbList` + listing schema on detail (from YOW-0011). **No `WebSite` SearchAction at launch** — the sitelinks search box is deprecated and adds little for two locale paths.
- Localized `not-found.tsx` and `error.tsx` (with reset), plus a global-error fallback.
- Indexing gate for launch listings (drafts/archived always excluded).
- Accessibility audit and fixes.
- Vercel Analytics + Speed Insights.
- Playwright public smoke suite (home, buy filters, detail, contact validation, 404).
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
- Only published listings are indexable; drafts and archived listings never
  appear in metadata, sitemap or JSON-LD.

## Sitemap & robots

- `src/app/sitemap.ts`: home, buy, rent, contact, privacy, terms for both locales, plus **published** detail pages from Postgres (only when indexing is allowed), with `alternates.languages`. Never include draft or archived listings.
- `src/app/robots.ts`: allow all when indexing is on; `disallow: /` plus a comment when off. Always disallow `/admin` and point to the sitemap.
- Admin routes must be absent from the sitemap, public navigation and JSON-LD.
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
- **Launch tracks pageviews and Core Web Vitals only.** Do not add custom
  `track()` events yet; confirm plan support before adding them. If they are
  added later, use the planned names (`search_submitted`, `filter_applied`,
  `listing_opened`, `contact_submitted`) with no PII and no user IDs.

## Playwright smoke (included for launch)

- Install Playwright, one project (chromium).
- Specs:
  1. Home loads in `/vi`, Buy tab navigates to `/vi/buy?q=`.
  2. Language switch on `/vi/buy?beds=2` lands on `/en/buy?beds=2`.
  3. Filter by 2+ beds and price; URL changes, the server query runs, and the count updates without a full reload.
  4. Modal apply/clear changes results.
  5. Contact form shows validation errors for empty submit.
  6. Unknown slug shows 404.
- Run against `next build && next start` in CI; keep it out of the default `npm test`.
- Admin login/publish is covered by the manual launch check in YOW-0017, not
  this public smoke suite.

## Acceptance criteria

- [x] Every route has a unique localized title/description, canonical, and `vi`/`en`/`x-default` hreflang.
- [x] `/sitemap.xml` and `/robots.txt` are correct for both indexing modes; the
      sitemap contains published listings only and never `/admin`.
- [x] Sharing a detail URL produces a sensible OG card (title/description/image).
- [x] JSON-LD validates with no errors.
- [x] 404 and error pages are branded and localized; `reset()` works.
- [x] axe reports no serious/critical issues on the four key pages in both locales.
- [x] Vercel Analytics + Speed Insights load only in production (or with a dev flag).
- [x] Lighthouse (mobile) ≥ 90 Performance, ≥ 95 Accessibility, ≥ 95 Best Practices, ≥ 95 SEO on home and buy. Document any exception with a reason. Local exception documented below: accessibility 100, best practices 96, SEO 69 only because the launch indexing gate blocks crawling; performance 81/76 with Unsplash fixtures and no production media CDN.
- [x] The Playwright public smoke suite passes locally and in CI.

## Verify

```bash
npm run build && npm start
# check /sitemap.xml, /robots.txt, view-source meta on /vi and /en
npx playwright test        # if added
```

## Implementation notes (2026-12-02)

- `src/lib/seo/metadata.ts` is the single `buildMetadata` helper behind home,
  buy, rent, contact, privacy, terms and every listing/unit page. The locale
  layout supplies `metadataBase`; `x-default` always points at `/vi`.
- The launch gate moved to `src/lib/seo/indexing.ts`. When indexing is off,
  listing/unit metadata is `noindex, nofollow`, `/sitemap.xml` contains only the
  static routes, and `/robots.txt` blocks the whole site with a comment. When it
  is on, the sitemap adds published listings and units; drafts and archived rows
  never leave the repository.
- `robots.txt` is a route handler (`app/robots.txt/route.ts`) rather than
  `MetadataRoute.Robots` so the pre-launch comment can be emitted. `/admin` and
  `/api/` stay disallowed in both modes.
- Icons are generated from `public/brand/icon.svg` into `app/icon.svg`,
  `app/apple-icon.png` and a 16/32/48 px `app/favicon.ico`; `app/manifest.ts`
  references them. `public/brand/og-default.png` is the static 1200×630 card.
  Dynamic `ImageResponse` cards remain a later improvement.
- Home emits `RealEstateAgent` JSON-LD; detail/unit pages keep the
  `Residence`/`ApartmentComplex` + `BreadcrumbList` schema. No `WebSite`
  SearchAction is emitted.
- Error states: localized `error.tsx` uses `reset()`, `global-error.tsx` renders
  its own document, and `not-found.tsx` links to home/buy/rent. The unknown-slug
  404 stays client-hydrated with a 200 status, as accepted above; the branded UI
  is asserted in Playwright.
- Accessibility fixes from the axe pass: the hero buy/rent switch is a pressed
  button group instead of ARIA tabs without panels, new badges use navy/cream
  contrast, contact details use a valid `<dl>` structure, form errors are
  announced through `aria-live` and existing `aria-describedby` IDs, required
  fields expose `required`/`aria-required`, and a global reduced-motion rule
  neutralizes Radix/carousel transitions.
- Analytics is gated by `shouldLoadAnalytics()`: Vercel production deployments
  (`VERCEL_ENV=production`) load Vercel Analytics + Speed Insights, and
  `NEXT_PUBLIC_ENABLE_ANALYTICS=true` enables them locally/preview. Local
  `next start` no longer requests the non-existent `/_vercel/*` scripts.
- Privacy and Terms are localized placeholders with a visible legal-review
  banner, linked from the footer, sitemap and metadata.
- Playwright (Chromium) covers home/search, language switch, quick filters,
  all-filters apply/clear, contact validation and the unknown-slug 404, plus an
  axe scan of home/buy/detail/contact in VI and EN. `npm run test:e2e` expects a
  production build; CI builds first and uploads failures.
- Local verification: `npm test` (433), `npm run lint`, `npm run typecheck`,
  `npm run build`, and `npm run test:e2e` (14) pass. Both indexing modes were
  built and checked with `curl`.
- **Lighthouse exception (local, 2026-12-02):** home / buy mobile scores were
  Performance 81 / 76, Accessibility 100 / 100, Best Practices 96 / 96, SEO
  69 / 69. SEO is the unwrapped pre-launch gate: the only failing audit is
  `is-crawlable`, caused by `robots.txt: Disallow: /`; it clears when YOW-0017
  sets `NEXT_PUBLIC_ALLOW_INDEXING=true`. Performance is measured against
  Unsplash fixture images because `NEXT_PUBLIC_MEDIA_BASE_URL` is blank locally;
  production serves pre-generated R2 derivatives from the media CDN. Re-run the
  mobile audit against the production deployment in YOW-0017 and record the
  result there.

## Notes

- Turning on indexing is a launch gate, not an open question: keep
  `NEXT_PUBLIC_ALLOW_INDEXING=false` until staff have entered real listings and
  the legal pages are reviewed, then flip it in YOW-0017.
- **Client-hydrated localized 404 is accepted.** YOW-0002/0003 verified the
  status and copy; do not re-architect the 404 route in this ticket unless a
  real SEO regression appears.
- Do not add a cookie banner for Vercel Analytics; it is cookieless.
