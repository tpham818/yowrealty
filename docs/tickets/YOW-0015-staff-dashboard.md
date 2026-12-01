# YOW-0015 — Password-protected staff dashboard

**Status:** Done — 2026-12-01 (repo implementation; account-side Cloudflare/R2 rules and the manual launch pass are verified in YOW-0017).
**Depends on:** YOW-0013 (Neon Postgres), YOW-0014 (R2 media pipeline)
**Blocks:** YOW-0016 (SEO/quality), YOW-0017 (deploy)
**Size:** XL (phased; auth + read-only list can ship first)

## Goal

A small internal dashboard at `/admin` where staff can sign in with one shared
password, create and edit listings, manage floor plans and photos, and publish
or archive listings without a code deploy. It is an internal tool, not a public
account system: no visitor sign-up, no saved homes, no agent marketplace.

This dashboard is part of launch scope: listings must be editable by staff
before the site goes live. YOW-0013 moves the public site onto Postgres first;
this ticket adds the writing side. The site is not deployed publicly until both
are done.

## Scope

**In**

- Single shared password, logout, signed session cookie, rate limiting.
- Bilingual VI/EN admin UI with a cookie-backed language toggle (default VI).
- No user accounts, no roles, no public sign-up, no password-reset flow.
- Listing list with status/kind filters, search and pagination.
- Create/edit/duplicate/archive listings with bilingual fields.
- Draft → publish → archive workflow; preview drafts before publishing.
- Building and floor-plan editor (add/remove/reorder plans, availability).
- Photo upload, reorder, cover selection, bilingual alt text, delete.
- Audit log of what changed and when (not who — see auth decision).
- Cache revalidation/purge after publish, unpublish, archive or edit.
- `noindex` and access protection for every `/admin` route.

**Out**

- Public user accounts, saved homes, saved searches.
- Per-user admin accounts, roles, individual audit attribution, password reset.
- Agent CRM, leads pipeline, messaging, email marketing.
- Bulk CSV/MLS import, syndication, scheduled publishing.
- Video uploads (the R2 pipeline supports them later).
- Photo cropping/retouching and AI description generation.

## Auth decision (confirmed)

**Decision 2026-11-30: one shared admin password.** Anyone with the password can
access the dashboard and make any update. There are no user accounts, no roles,
no user/session tables and no per-person audit attribution.

This is acceptable because it is an internal tool for a small team, with no
public sign-up and no customer accounts. The tradeoff is explicit: the audit log
records what changed and when, but not who changed it. Revisit this if staff
grows, if a mistake needs individual attribution, or if the password is shared
outside the team.

How it works:

- `ADMIN_PASSWORD_HASH` (Argon2id or bcrypt) and `ADMIN_SESSION_SECRET` are
  server-only env vars. There is no password in the database.
- Login verifies the password in constant time, requires Cloudflare Turnstile,
  returns a generic error, and is rate-limited per IP and globally (e.g. 5
  attempts / 15 min, then backoff).
- On success, set a signed stateless cookie `__Host-yow_admin` (HMAC over
  issued-at, expiry and a random nonce): `HttpOnly`, `Secure`, `SameSite=Lax`,
  `Path=/`, 8-hour expiry. No server-side session store.
- Check the cookie in `proxy.ts` for `/admin` pages **and** call
  `requireAdmin()` inside every Server Action and route handler. Middleware
  alone is not authorization.
- Logout clears the cookie. Rotating `ADMIN_SESSION_SECRET` invalidates every
  existing session.
- No password-reset email flow and **no scheduled password rotation**. The
  Argon2id/bcrypt hash lives in Vercel env (`ADMIN_PASSWORD_HASH`); change it
  only when someone with the password leaves, the password is exposed, or the
  owner chooses to. To change it: generate a new hash, update the env var,
  rotate `ADMIN_SESSION_SECRET` if existing sessions should be invalidated,
  redeploy, and tell the team.
- **Cloudflare Access is not part of launch.** The shared password, Turnstile
  and rate limits are the launch posture. Enable Access only if the login sees
  abuse or a compliance requirement appears. A shared TOTP secret is optional
  but also not launch scope.
- **Password ownership:** the business owner holds the password. The hash and
  session secret are stored only in Vercel env (separate values for Preview and
  Production); no separate password store or rotation schedule is required.
- Admin routes: `X-Robots-Tag: noindex`, `robots.txt` disallow, no public
  links, excluded from the sitemap and from Cloudflare's HTML cache.

## Routes

| Route                          | Purpose                                                |
| ------------------------------ | ------------------------------------------------------ |
| `/admin/login`                 | Shared password, Turnstile                             |
| `/admin`                       | Dashboard: counts by status, recent edits, quick links |
| `/admin/listings`              | Table with search, status/kind filters, pagination     |
| `/admin/listings/new`          | Create draft, then continue to photos                  |
| `/admin/listings/[id]`         | Edit listing, floor plans, photos, publish controls    |
| `/admin/listings/[id]/preview` | Render draft with the public components                |

`/admin` is intentionally **not** locale-prefixed and does not use the public
`/[locale]` routing, but **the admin UI supports both Vietnamese and English**.
Add a small VI/EN toggle in the admin header and login screen; persist the choice
in a `yow_admin_locale` cookie (default VI) and read it server-side so the first
paint matches the selection. Admin copy lives under an `admin` namespace in the
existing message catalogs (or `src/messages/admin.{vi,en}.json`) and is rendered
with `NextIntlClientProvider` or a small dictionary — no `/admin/vi` URL. Listing
content remains bilingual in the editor regardless of the UI language.

## Data model additions

YOW-0013 defines `listings`, `floor_plans`, `listing_images` and the publication
columns (`status`, `published_at`, `archived_at`, `version`). This ticket adds
the audit and media-job tables. It adds **no user or session tables** — auth is
a shared password verified server-side, with a stateless signed cookie.

```sql
create table listing_audit_log (
  id         bigint generated always as identity primary key,
  listing_id uuid references listings(id) on delete set null,
  action     text not null,             -- create | update | publish | unpublish | archive | image_add | ...
  changes    jsonb not null default '{}'::jsonb,  -- field-level before/after
  created_at timestamptz not null default now()
);

create table media_jobs (
  id           uuid primary key default gen_random_uuid(),
  listing_id   uuid not null references listings(id) on delete cascade,
  original_key text not null,
  status       text not null default 'queued'
                 check (status in ('queued','processing','ready','failed')),
  error        text,
  attempts     smallint not null default 0,
  created_at   timestamptz not null default now()
);
```

- Keep `listing_audit_log` append-only; no update/delete grants in the app. It
  records changes, not an individual actor, because the password is shared.
- **Retain audit rows for 12 months.** Prune quarterly (manual SQL or a scheduled
  job). No export UI for v1; export by SQL on request. Add an index on
  `created_at` if pruning becomes routine.
- Use `version` for optimistic concurrency: an edit submits the version it
  loaded; a mismatch returns a conflict instead of silently overwriting.
- Delete means archive (soft) for listings that were public. Staff can also
  permanently delete any listing, drafts included, from the editor; deletion
  cascades floor plans, photos and media jobs, cleans stored objects and keeps
  an audit snapshot.

## Listing editor

Sections, validated with zod on the server (reuse types where possible):

1. **Basics** — kind (sale/rent), property type, district, title/description
   in VI and EN, slug (auto-generated from the VI title, editable, unique).
2. **Location** — street/ward in both locales, lat/lng with a small map picker
   constrained to the Da Nang bbox. Validate coordinates server-side.
3. **Pricing and specs** — single listing: price VND, area m², beds, baths.
   Building: units available plus floor plans. Land allows beds/baths = 0.
4. **Features** — amenities, views, featured flag.
5. **Dates** — `listed_at`, with a rule for whether staff edit it or it is set
   on first publish (resolved in YOW-0013).
6. **Floor plans** — add/remove/reorder; each plan has bilingual name, beds,
   baths, area, price, availability.
7. **Photos** — upload, reorder, cover, alt text VI/EN, delete.
8. **Publish** — save draft, preview, publish, unpublish, archive, delete.

Behavior:

- Autosave is optional; an explicit Save with unsaved-changes warning is
  enough for v1.
- Publish validates required fields (title, description, address, coords,
  price, at least one image, at least one floor plan for buildings) and shows
  field-level errors.
- Publishing sets `status = 'published'` and `published_at` if empty; editing a
  published listing keeps it published. Unpublish returns it to `draft`.
- Preview renders the real public detail components with draft data and a
  visible "Draft preview" banner; it must never be indexable or cached publicly.
- Reuse the public card/detail primitives so the preview matches production.

## Photo upload pipeline

Uploads are the riskiest part; define the flow before coding.

1. Staff drops a file (JPEG/PNG/WebP, max ~15 MB). Browser asks a Server
   Action for a presigned R2 PUT scoped to one key.
2. The original goes to the private `yow-originals` bucket. Never public, never
   in Postgres.
3. Insert a `media_jobs` row and process asynchronously:
   - widths 400 / 800 / 1200 / 1600, AVIF + WebP, quality ~50–60;
   - strip EXIF/GPS, normalize orientation, generate a 16–24px LQIP;
   - content-hashed keys in `yow-public`, e.g.
     `listings/<slug>/<hash>-1200.avif`;
   - record width, height, `blur_data_url`, `storage_key`, `original_key`.
4. The UI polls the job (or receives a revalidation) and shows the photo when
   `status = 'ready'`; failures show a retry action and never leave a broken
   public image row.
5. Validate MIME by magic bytes, not the extension or client header. Reject
   SVG and anything that is not a raster image. Cap dimensions and file size.
6. **Run one Vercel Node.js route invocation per image**, at upload time, using
   `sharp` (`runtime = 'nodejs'`, bounded `maxDuration`). Process the widths
   sequentially and cap the original at 15 MB. Do **not** process a multi-photo
   batch in one invocation. If the Hobby timeout is too tight, fall back to the
   offline/CI batch script; add a queue or Worker only if upload volume grows.
7. Serve through `NEXT_PUBLIC_MEDIA_BASE_URL`; no `/_next/image` in production.
8. Deleting a photo removes the DB row and schedules the R2 objects for
   deletion; keep originals versioned so a bad delete is recoverable.

## Cache and publishing

- Public pages keep reading through the repository abstraction. After any
  write, call the single invalidation hook defined in YOW-0013:
  revalidate the listing tag and affected paths, refresh summary data, and
  purge the Cloudflare HTML cache for `/buy`, `/rent`, `/` and the detail slug.
- Draft/archive changes must remove or 404 the public page immediately after
  purge; do not wait for a TTL.
- Admin responses are always `Cache-Control: no-store` and bypass Cloudflare
  cache. Never cache a response that sets a cookie.
- Search (`search_vector`) is refreshed on write, so new/edited listings appear
  in text search without a rebuild.

## Security requirements

- Authorize every read and write server-side; never trust an ID from the client.
  The shared password grants full admin, but every action still re-checks the
  signed session and validates its input.
- CSRF: `SameSite=Lax` plus explicit `Origin` validation on every state-changing
  request; do not rely on the cookie alone.
- Rate limit login, uploads and writes. Cloudflare rules are authoritative; an
  in-memory limiter is best-effort only.
- Uploaded files are untrusted: magic-byte validation, size caps, random keys,
  no path traversal, no SVG, no public bucket writes from the browser beyond
  the presigned key.
- Use least-privilege R2 tokens: the app can write only the listing prefixes it
  needs; originals are private.
- No PII in logs; audit entries record the action and changed fields only. The
  shared password means there is no individual actor to record.
- Ship `noindex`, robots disallow, and no admin links in the public UI.
- Backups: Neon PITR/branching enabled; R2 originals versioned; test a restore
  before launch.
- Run `npm audit`, keep the lockfile committed, and patch security-relevant
  dependencies promptly.

## Implementation phases

1. **Auth + read-only admin** — login, session guard, listing table, detail
   preview. No writes yet.
2. **Core editor** — text, pricing, specs, publish/unpublish/archive, audit log.
3. **Floor plans and images** — building editor, upload/derivative pipeline.
4. **Polish** — bulk actions, duplicate, conflict handling, responsive pass.

Phases 1–2 are the minimum useful release; 3 can follow if photo management is
still done by a developer at first.

## Tests

- Unit: `requireAdmin` rejects missing, expired and tampered cookies; login rate
  limit; zod validation for every section; slug uniqueness; publish gating;
  optimistic-concurrency conflict; audit diff; media key derivation and MIME
  rejection.
- Integration: create → draft invisible publicly → publish → visible after
  revalidation → archive → 404; building floor-plan sums; image job transitions.
- Security: calling a Server Action directly without a session fails; a cookie
  signed with the wrong secret is rejected; CSRF/origin check; rotating
  `ADMIN_SESSION_SECRET` invalidates existing sessions.
- i18n: admin pages render in VI and EN; the toggle persists through a cookie;
  the server-rendered language matches the cookie (no hydration warning); the
  public site's locale is unaffected.
- E2E (optional Playwright): log in, create a listing, upload a photo, publish,
  open the public detail page, edit and archive.
- Manual: keyboard-only pass and 375/768/1280 layouts for the table and editor.

## Acceptance criteria

- [x] Unauthenticated `/admin` and `/admin/listings/*` redirect to login; direct
      Server Action calls are rejected server-side.
- [x] Login is rate-limited and lockout works; the shared password is stored as
      an Argon2id/bcrypt hash in a server-only env var; the signed cookie expires
      and logout clears it.
- [x] No public sign-up, user table or session table exists; changing
      `ADMIN_PASSWORD_HASH` and rotating `ADMIN_SESSION_SECRET`, then redeploying,
      locks out the old password and old sessions.
- [x] The admin UI renders in both Vietnamese and English, defaults to VI, keeps
      the choice across navigation, and has no `/admin/vi`-style URL prefix.
- [x] Staff can create, edit, duplicate, publish, unpublish and archive a
      listing without a deploy.
- [x] Drafts are invisible on every public route, sitemap and search; previews
      are `noindex` and never cached publicly.
- [x] Publishing a listing makes it appear on `/buy` or `/rent`, the home
      featured row where applicable, and its detail page after the documented
      revalidation/purge.
- [x] Building floor plans can be added/removed/reordered and availability
      changes are reflected in the public summary ranges.
- [x] Photos upload to R2, derivatives and LQIP are generated, reorder/cover/alt
      text work, and no image bytes or absolute media URLs live in Postgres.
- [x] Failed media jobs are visible and retryable; they never publish a broken
      image.
- [x] Every write produces an audit entry with the action and changed fields.
      The ticket does not claim per-person attribution.
- [x] Optimistic concurrency returns a conflict instead of overwriting a newer
      edit.
- [x] `noindex` headers and robots rules are present; `/admin` is absent from the
      sitemap and public navigation.
- [x] Network tab shows no `/_next/image` requests; admin responses are not
      cached.
- [x] `eslint .`, `tsc --noEmit`, `npm run build` and `vitest run` pass.

## Verify

```bash
# unauthenticated access
curl -sI https://<domain>/admin | grep -iE 'location|noindex|x-robots-tag'
# session cookie flags
curl -sI -X POST https://<domain>/admin/login | grep -i set-cookie
# no optimizer traffic on a public detail page
# (browser devtools: filter "image")
npm test -- admin
npm run typecheck
npm run build
```

## Notes

- This ticket is deliberately separate from YOW-0013: the database can land and
  remain read-only before the dashboard exists.
- Do not build an editing UI against fixtures. YOW-0013 must be live first.
- Keep the admin bundle out of the public bundle; use route-level code splitting
  and never import admin modules from public components.
- The shared password is a deliberate decision, not a shortcut. It removes the
  auth dependency and user tables. If the team grows or individual attribution
  becomes necessary, that is a new ticket: per-user accounts, roles, and an
  actor column on the audit log.
- Cloudflare Access in front of `/admin` is the cheapest upgrade if the shared
  password feels too weak; it does not change the app code.
- Do not add `dangerouslySetInnerHTML` for descriptions; render plain text or
  sanitize a deliberately limited markdown subset.

## Implementation notes (2026-12-01)

- **Password hashing:** bcrypt via the pure-JS `bcryptjs` package. It is still a
  bcrypt hash in `ADMIN_PASSWORD_HASH`, but avoids a native Argon2 binary on
  Vercel. `npm run admin:hash` and `npm run admin:secret` generate the two env
  values.
- **Dictionary:** the admin copy lives in `src/lib/admin/messages.ts` (VI + EN)
  rather than the public `next-intl` catalogs, because `/admin` has no locale
  request context. A parity test keeps both languages aligned; the cookie is
  `yow_admin_locale` (default VI).
- **Route groups:** `app/admin/layout.tsx` is the HTML root; the protected pages
  sit in `app/admin/(dashboard)/` behind `requireAdmin()`, while
  `app/admin/login` is the only unauthenticated route.
- **Authorization:** `proxy.ts` bypasses next-intl for `/admin`, redirects
  browsers, and a request-bound `requireAdmin()`/`isAdminSessionValid()` runs in
  every page, Server Action and route handler. Origin validation is a separate
  pure module (`src/lib/admin/origin.ts`) so it is unit-tested.
- **Audit ownership:** `listing_audit_log` writes live in the admin repository,
  so every repository mutation records an entry even if an action forgets to.
  The diff helper records field-level before/after only; there is no actor.
- **`listed_at`:** a draft starts at the creation date and staff can edit it. On
  first publish it is stamped with the publish day only when it was never edited
  (the date still equals the creation date), matching YOW-0013.
- **Media jobs:** the job is matched to the inserted image by `original_key`, so
  the table keeps the ticket's columns. Processing runs synchronously in one
  Node.js route invocation (`maxDuration = 60`) after the browser PUT;
  derivatives and the DB row are written only on success.
- **Preview language:** the preview renders the public components in Vietnamese
  (the default public locale) inside `NextIntlClientProvider`, because the admin
  chrome is outside `/[locale]`. The editor itself stays bilingual.
- **Address:** street and ward are single Vietnamese values, not bilingual
  columns. District and ward are both dropdowns in the location section (district
  on the left), and the server rejects a ward outside the selected district.
  The public VI and EN pages now show exactly the same address, district and
  ward names; migration `0003`/`0004` consolidates the old `*_vi`/`*_en`
  columns and backfills them. The editor's slug field sits at the top of the
  form.
- **Location:** the editor pairs the numeric lat/lng inputs (server-validated
  against the Da Nang bbox) with a small click-to-place MapLibre/PMTiles picker;
  no external geocoder or API key is involved. The picker loads MapLibre's CSS
  and the committed worker URL, matching the public map.
- **Write limits:** login, photo processing and ordinary admin writes each have
  a best-effort in-memory limit; the Cloudflare edge rules in
  `docs/CLOUDFLARE.md` are authoritative. Save is explicit and
  `beforeunload` warns about unsaved edits.
- **Cache/robots:** `/api/admin/*` also gets `no-store` + `noindex`, and
  `robots.txt` disallows `/admin` and `/api/`.
- **Verification:** `npm run lint`, `npm run typecheck`, `npm test` (406 tests)
  and `npm run build` pass. Manual keyboard-only/375/768/1280 passes and the
  optional Playwright E2E remain in the YOW-0017 launch checklist.

## Editor follow-up (2026-12-01)

- **One Save bar.** The editor is a single form: fields, floor plans, photo
  order/cover/alt text and deletions are local state. Nothing is written until
  the bottom action bar submits. The bar offers `Save as draft` (new/draft),
  `Save changes` (published/archived), `Publish`, `Unpublish` and `Archive`;
  publishing always saves the current form first and then validates it.
- **Draft meaning.** A new listing is only created by `Save as draft`; it stays
  invisible on every public route. `Publish` moves it to `published`; `Unpublish`
  returns a published listing to `draft`; `Archive` hides it without deleting.
- **Pending photos.** A file selected in the editor is uploaded and processed
  immediately, but the `listing_images` row is marked `pending`. Public queries
  exclude pending rows; `Save` commits order/cover/alt changes and clears the
  flag. Uploaded photos therefore show an "Unsaved" badge until the bottom Save
  runs, and abandoning the page cannot publish them.
- **Upload only.** The temporary "add photo by URL" fallback was removed. The
  editor only accepts JPEG/PNG/WebP files up to 15 MB. Production uses R2;
  without R2 credentials in local development, a filesystem fallback stores
  originals in `.data/media` and derivatives in `public/uploads` (both
  git-ignored), so upload works end to end before R2 is configured.

## Resolved decisions (2026-11-30)

- **Cloudflare Access:** not in launch scope. Shared password + Turnstile +
  rate limits; revisit only on abuse or compliance need.
- **Admin UI language:** bilingual Vietnamese + English, with a VI/EN toggle
  persisted in a cookie and defaulting to VI. No admin locale URL prefix;
  listing content stays bilingual regardless of UI language.
- **Image derivative jobs:** one Vercel Node.js route invocation per image at
  upload time, using `sharp`; offline/CI fallback if the function times out.
  No queue or Worker at launch.
- **Audit retention:** 12 months, append-only, no export UI; SQL export on
  request. Prune quarterly.
- **Password storage and changes:** the hash lives in Vercel env
  (`ADMIN_PASSWORD_HASH`), with a separate value per environment. No scheduled
  rotation and no extra password store. Change it only when someone leaves, the
  password is exposed, or the owner chooses; rotate `ADMIN_SESSION_SECRET` at the
  same time if existing sessions should be invalidated.

No open questions remain for this ticket.
