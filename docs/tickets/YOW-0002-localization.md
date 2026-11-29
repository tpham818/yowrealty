# YOW-0002 — Localization, currency & units

**Status:** Done
**Completed:** 2026-11-29
**Depends on:** YOW-0001
**Blocks:** YOW-0003
**Size:** M

## Goal

Every route exists in Vietnamese and English, the language switch preserves context, and all prices/areas render correctly per locale from canonical VND/m² data.

## Scope

**In**

- next-intl v4 setup with `vi` (default) and `en`, `localePrefix: 'always'`, no Accept-Language detection.
- `/[locale]` route tree, static generation, `lang` attribute, 404 for unknown locales.
- `/` → `/vi` redirect.
- Message catalogs with the namespaces listed in the overview.
- Formatting utilities for money and area, with unit tests.
- Language switcher navigation helper (the visible control lands in YOW-0003).
- Metadata alternates (`hreflang`) scaffolding.

**Out**

- The styled header/footer (YOW-0003).
- Translated listing content itself (data carries both languages in YOW-0004).

## Implementation notes

1. **Files**
   ```
   src/i18n/routing.ts        # defineRouting({ locales: ['vi','en'], defaultLocale: 'vi',
                            #   localePrefix: 'always', localeDetection: false })
   src/i18n/request.ts        # getRequestConfig → messages from src/messages/{locale}.json
   src/i18n/navigation.ts     # createNavigation(routing) → Link, usePathname, useRouter, redirect
   src/proxy.ts               # createMiddleware(routing)  (middleware.ts if on Next 15)
   next.config.ts             # createNextIntlPlugin('./src/i18n/request.ts')
   ```
   Matcher in `proxy.ts` must exclude `/api`, `/_next`, `/_vercel`, and files with extensions.
2. **Layout** `src/app/[locale]/layout.tsx`
   - `generateStaticParams()` returns both locales.
   - Validate with `hasLocale(routing.locales, locale)`; `notFound()` otherwise.
   - `setRequestLocale(locale)` for static rendering; `<html lang={locale}>`.
   - Wrap children in `NextIntlClientProvider`.
   - Export `generateMetadata` with title template, description, and `alternates.languages` for `/vi` and `/en`.
3. **Messages**: `src/messages/vi.json`, `src/messages/en.json` with identical keys and ICU plurals where needed (e.g. `{count, plural, one {# căn} other {# căn}}`). Add a Vitest test that walks both files and fails on missing/unused keys (shallow key comparison is enough).
4. **Formatting module** `src/lib/format/`
   - `money.ts`
     - `VND_PER_USD = Number(process.env.NEXT_PUBLIC_VND_PER_USD ?? 26000)`
     - `toUsd(vnd)`, `fromUsd(usd)`
     - `formatPrice(vnd, locale)`: VI `Intl.NumberFormat('vi-VN', { style:'currency', currency:'VND', maximumFractionDigits:0 })`; EN converted to USD with `maximumFractionDigits: 0`.
     - `formatPriceShort(vnd, locale)`: VI `4,2 tỷ`, `850 triệu`, `45 triệu`; EN `$165K`, `$1.2M`. Round sensibly; never show `0 tỷ`.
     - `formatRent(vnd, locale)`: appends `/tháng` or `/mo`.
   - `area.ts`: `formatArea(m2, locale)` → `85 m²` / `915 sqft` (`m2 * 10.7639`, nearest whole); `parseAreaToM2(value, locale)` for filter input.
   - `number.ts`: localized digit grouping helpers if needed.
   - All functions take an explicit `locale`; never read the ambient locale.
5. **Price boundaries** live in `src/lib/filters/price-buckets.ts` (used by YOW-0008/0009) as VND constants:
   - Sale min/max options: 500M, 1B, 1.5B, 2B, 3B, 5B, 10B, 20B, 50B.
   - Rent min/max options: 3M, 5M, 10M, 15M, 20M, 30M, 50M, 100M.
   - Export `getPriceOptions(kind, locale)` that returns `{ value: number, label: string }[]`, converting labels only.
6. **Locale switch**: a helper that takes the current pathname + search params and returns the same URL with the other locale prefix. Unit-test that `/vi/buy?beds=2` → `/en/buy?beds=2`.

## Acceptance criteria

- [x] `/vi` and `/en` render the same placeholder page with translated copy.
- [x] `/` redirects to `/vi`; `/fr` returns the localized 404.
- [x] Pre-rendered HTML for both locales is identical in structure and free of hydration warnings.
- [x] `formatPrice(4_200_000_000, 'vi')` → `4.200.000.000 ₫`; `(…, 'en')` → `$161,538`-style output at the default rate.
- [x] `formatPriceShort` handles 950M, 1B, 4.2B, 12.5B correctly in both locales.
- [x] `formatArea(85, 'en')` → `915 sqft`; VI → `85 m²`.
- [x] Unit tests cover money thresholds, rounding, area conversion, and locale path switching.
- [x] Language catalogs have matching keys (test enforces it).
- [x] `NEXT_PUBLIC_VND_PER_USD` changing in `.env.local` changes EN output.

## Verify

```bash
npm test
npm run typecheck
npm run dev   # visit /, /vi, /en, /fr, and inspect <html lang>
```

## Notes

- Vietnamese uses comma as the decimal separator (`4,2 tỷ`); do not hand-roll this — go through `Intl.NumberFormat('vi-VN')` where possible.
- Avoid storing formatted strings anywhere; store VND and m² only.

## Deviations

- `VND_PER_USD` treats a blank/invalid `NEXT_PUBLIC_VND_PER_USD` as unset and
  falls back to 26,000. The literal `Number(env ?? 26000)` would turn the blank
  value in `.env.example` into `0` and divide by zero.
- `formatPrice` for VI keeps `Intl`'s non-breaking space before `₫`
  (`4.200.000.000\u00a0₫`); tests assert the NBSP, and it renders exactly like
  the acceptance string.
- Unsupported two-letter locale prefixes are rewritten to
  `/{defaultLocale}{path}` in `src/proxy.ts` before next-intl's middleware, so
  `GET /fr` itself returns the localized 404. Without this, next-intl redirects
  `/fr` → `/vi/fr` and only the redirected URL is a 404.
- The catch-all 404 page exports `instant = false` (Next 16 Cache Components) so
  the always-blocking 404 route skips instant-navigation validation instead of
  logging a dev error.
- `src/i18n/resolve-locale.ts` centralizes locale validation and
  `setRequestLocale`; `request.ts` keeps the ticket's `requestLocale` API rather
  than the newer `next/root-params` recommendation.
- `parseAreaToM2` returns `number | null` (invalid input) and rounds to whole
  m², which is what the size filters need.
- `filters`, `listing`, `contact`, `footer` and `validation` catalogs exist but
  are intentionally empty until their tickets land. The key-comparison test
  covers both files as they grow.
- With the root layout under the dynamic `[locale]` segment, Next 16 serves
  `notFound()` through its error shell and hydrates the localized 404 client
  side. Status, `<html lang>` and translated copy were verified in the browser;
  server-rendered 404 content can be revisited in YOW-0013 if needed.
