# YOW-0007 — Buy/Rent results page (static-first)

**Status:** Done — 2026-11-30
**Depends on:** YOW-0006
**Blocks:** YOW-0008
**Size:** L

## Goal

A shareable search page at `/buy` and `/rent` that is **statically generated and cached at the edge**, filters entirely in the browser, and lays out map + results in a 50/50 split.

## Why static-first

Zillow-style filtering with `searchParams` makes every filter click a serverless invocation, and every unique query string a cache miss. With ~40 listings, the whole dataset is a few hundred KB of text; shipping it once and filtering in the browser gives:

- instant filtering (no server round trip, better INP);
- HTML that is identical for every query string, so Cloudflare can cache `/buy` once and absorb traffic floods;
- no Vercel function usage for browsing;
- only the contact action remains dynamic on the whole site.

**Scale threshold:** this stays valid to roughly 300–500 listings or a few hundred KB of shipped data. Beyond that, move to server-side filtering/API + cursor pagination (the repository interface already allows it).

## Scope

**In**

- `/[locale]/buy` and `/[locale]/rent` routes rendering one shared page component.
- Build-time data load for the route's `kind`; full listing dataset passed to the client.
- Client-side filter parsing, filtering, sorting, count, and empty state.
- URL as the single source of truth via `nuqs` (shallow, no server navigation).
- Desktop 50/50 map + independent-scroll results; mobile results + map sheet.
- Static metadata and canonicals.

**Out**

- Server-side filtering per request.
- Pagination/infinite scroll (see scale threshold).
- Filter controls (YOW-0008/0009) and the map itself (YOW-0010).
- Geocoding, "search this area", saved search.

## Routes & data flow

```
src/app/[locale]/buy/page.tsx    → <SearchResultsPage kind="sale" />
src/app/[locale]/rent/page.tsx   → <SearchResultsPage kind="rent" />
```

```
SearchResultsPage (server, static)
  const listings = await getListings({ kind })     // build time
  return <ResultsExplorer listings={listings} kind={kind} locale={locale} />
```

Rules:

- The page **must not** read `searchParams` and must not be `dynamic`. Use the default static behavior; add `export const revalidate = 3600` only if listing data starts coming from a mutable source.
- `generateStaticParams` covers both locales; both routes are prerendered.
- The repository runs at build time; it must be import-safe for server code. Listings are passed as serializable props.
- `ResultsExplorer` is a client component. Add `NuqsAdapter` (from `nuqs/adapters/next/app`) in the locale layout once, in this ticket.
- Wrap the URL-reading subtree in `<Suspense>` with a fallback that renders the **unfiltered** list. Because the page is static, Next will prerender that fallback, so the HTML contains all listing cards (good for SEO and first paint). On the client, the filtered list takes over.
- Consequence to document in the PR: a deep link like `/vi/buy?beds=2` shows the unfiltered list for a frame before filtering. The bare `/buy` is unaffected. This is the price of query-independent HTML; it is acceptable for share links and essential for caching.

## URL state

Keep `src/lib/filters/schema.ts` (zod) from the original design, but parse in the browser:

```ts
const filterParamsSchema = z.object({
  q: z.string().trim().max(120).optional(),
  minPrice: z.coerce.number().int().nonnegative().optional(),
  maxPrice: z.coerce.number().int().nonnegative().optional(),
  beds: z.coerce.number().int().min(1).max(10).optional(),
  baths: z.coerce.number().min(1).max(10).optional(),
  types: z.string().optional(), // comma-separated PropertyType
  amenities: z.string().optional(), // comma-separated Amenity
  views: z.string().optional(), // comma-separated ViewId
  minArea: z.coerce.number().min(0).optional(),
  maxArea: z.coerce.number().min(0).optional(),
  keywords: z.string().trim().max(120).optional(),
  sort: z
    .enum(["recommended", "price-asc", "price-desc", "newest"])
    .default("recommended"),
});
```

- `nuqs` `useQueryStates` holds the typed state; updates use `history: 'replace'` and do not trigger a server navigation.
- `parseFilters` remains a **pure function** and is unit-tested: ignore invalid/unknown keys, drop empty values, swap inverted min/max.
- The URL is the only filter state; no `useState` mirror.
- Canonical for both base routes; filtered variants canonicalize to the base route (no duplicate indexing).

## Layout

Desktop (`lg+`):

```
┌───────────────────────────┬──────────────────────────┐
│ Map (50%)                 │ Results (50%)            │
│ sticky, h = 100dvh -      │ own scroll container,    │
│ header - filterbar        │ same height              │
└───────────────────────────┴──────────────────────────┘
```

- Heights derive from `--header-h` + `--filterbar-h`.
- The page itself does not scroll on desktop; only the results column does.
- Results density: two cards per row at `xl+` (`1280px`), one card per row from `lg` to `xl`, two cards per row from `sm` to `lg` without the map, and one card per row below `sm`.
- Search pages omit the marketing footer (Zillow-like); document the choice.
- Mobile (`<lg`): normal document scroll, full-width list, floating `Bản đồ` / `Map` button opening a Sheet (YOW-0010).

## Results header

- Count: `24 bất động sản đang bán tại Đà Nẵng` / `24 homes for sale in Da Nang`, ICU pluralized.
- Sort `Select`: Recommended, Price low→high, Price high→low, Newest.
- Sorting is client-side and instant; it writes `sort` to the URL.

## States

- **Default:** all matching cards; no page-level skeleton because the page is static.
- **Empty:** icon + `Không tìm thấy bất động sản phù hợp` / `No matching homes`, guidance, and `Xóa bộ lọc` / `Clear filters` (clears all params, keeps the route).
- **Map loading:** small skeleton inside the map slot only (YOW-0010).
- **Error:** the route error boundary (YOW-0013) covers unexpected render failures.
- Filtering must be synchronous; if it ever exceeds ~50ms, add `useDeferredValue` rather than a network call.

## Switching mode

Changing the first dropdown navigates between `/buy` and `/rent` (a real route change, edge-cached) while preserving `q`, `types`, `beds`, `baths`, `minArea`, `maxArea`, `amenities`, `views`, and `keywords`, but **resetting price** (sale and rent ranges are not comparable). Implement `switchListingKind(kind, filters, locale)`.

## Metadata & caching

- `/buy`: `Mua nhà tại Đà Nẵng` / `Homes for sale in Da Nang`; `/rent`: equivalent rent copy.
- Canonical + `hreflang` for both locales.
- The rendered HTML must not vary by query string. This is what allows Cloudflare's `/buy` and `/rent` cache rule to ignore query strings (YOW-0014).
- No `loading.tsx` needed; do not add one that would reintroduce a server-rendered fallback.

## Acceptance criteria

- [x] `view-source` of `/vi/buy` contains listing titles, prices, and links (prerendered, not a skeleton).
- [x] `/vi/buy?beds=2` and `/vi/buy` return the same HTML from the server; the difference is applied in the browser.
- [x] Filter changes issue **zero** document/RSC requests (check the Network panel; images may load).
- [x] No Vercel function invocation is logged when filtering or sorting.
- [x] Back/forward restores filters, results, and scroll position sensibly.
- [x] A deep link with filters is correct after hydration; the unfiltered flash is brief and documented.
- [x] Invalid params (`beds=abc`, unknown types, `minPrice > maxPrice`) are ignored or normalized.
- [x] Empty state appears for impossible filters and its clear link works.
- [x] Desktop: map slot and results scroll independently; the page does not bounce.
- [x] Mobile: map sheet opens/closes, traps focus, restores scroll.
- [x] Both locales and all breakpoints have no horizontal overflow.

## Verify

```bash
npm run dev
# /vi/buy, /en/rent, with and without query strings
# Network panel: filter changes should not fetch a document
# /vi/buy?beds=5&maxPrice=1000 (empty)
curl -s http://localhost:3000/vi/buy > /tmp/a.html
curl -s 'http://localhost:3000/vi/buy?beds=2' > /tmp/b.html
diff <(grep -o '<h1[^>]*>.*</h1>' /tmp/a.html) <(grep -o '<h1[^>]*>.*</h1>' /tmp/b.html)
```

## Notes

- The dataset is shipped to the browser; keep fixture fields lean and avoid duplicating descriptions in the list payload (the detail page can load its own).
- If `nuqs` proves heavier than needed, a small `useSyncExternalStore` + `history.replaceState` hook is an acceptable substitute; do not fall back to full `router.replace` navigations.
- Do not add pagination until the scale threshold is crossed.

## Deviations

- The map slot renders a styled placeholder until YOW-0010 supplies MapLibre. The mobile sheet, floating trigger and focus/scroll behavior are already in place.
- `--filterbar-h` is now `4rem`, matching YOW-0008's sticky quick-filter bar.
- The marketing footer is omitted with a small pathname-aware client wrapper (`ConditionalFooter`) rather than route groups, keeping the shared locale layout intact.
- Sorting in the results header is implemented here (URL-backed, client-side) because it is part of this ticket's results header; the rest of the filter controls remain in YOW-0008.
- Verified with `npm start`: `/vi/buy` and `/vi/buy?beds=2` return byte-identical HTML, a deep link hydrates to 21 filtered cards, clear restores 24, and sorting changes order with no document requests.
