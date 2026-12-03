# Staff dashboard (`/admin`)

`/admin` is an internal, shared-password dashboard for creating and editing
listings without a deploy. It is not locale-prefixed and has no public
navigation, sitemap entry or indexable preview; every admin response is
`no-store` + `noindex`.

## Setup

```bash
# One shared password lives in server env as a bcrypt hash.
npm run admin:hash -- "<long shared password>"   # ADMIN_PASSWORD_HASH
npm run admin:secret                              # ADMIN_SESSION_SECRET
```

`ADMIN_SESSION_SECRET` must be at least 32 characters; `admin:secret` generates 43. A shorter value is rejected and the login screen shows the configuration
notice.

Next expands `$NAME` in `.env` files, and bcrypt hashes contain `$`. Escape every
dollar sign when writing the hash to `.env.local`:

```bash
npm run --silent admin:hash -- "<password>" | sed 's/\$/\\$/g'
```

Vercel env values are stored literally and do not need escaping.

## Authentication

- One shared password (bcrypt, server-only) plus Turnstile on the login form.
- Rate limit: 5 failures per 15 minutes per IP and globally, then lockout.
- A successful login sets a signed, stateless `__Host-yow_admin` cookie
  (8 hours, `HttpOnly`, `Secure`, `SameSite=Lax`).
- Rotating `ADMIN_SESSION_SECRET` logs everyone out; changing
  `ADMIN_PASSWORD_HASH` invalidates the old password.
- `src/proxy.ts` redirects unauthenticated browsers, and every page, Server
  Action and route handler calls `requireAdmin()` / `isAdminSessionValid()`
  again. Middleware is not authorization.
- CSRF protection is `SameSite=Lax` plus an explicit `Origin` check on every
  mutation (`src/lib/admin/origin.ts`).

## Editor workflow

- One form with a single action bar at the bottom: fields, floor plans and photo
  metadata stay local until **Save as draft**, **Save changes** or **Publish**.
- Publishing saves the current form first, then validates it.
- Drafts are invisible publicly. Unpublish returns to draft; archive hides the
  listing.
- Every write bumps `version`; a stale form returns a conflict instead of
  overwriting.
- Writes are recorded in the append-only `listing_audit_log` (action plus
  changed fields, no actor) and call `revalidateListings()`.
- The admin UI toggles VI/EN through the `yow_admin_locale` cookie (default VI).
  Listing content stays bilingual, and there is no `/admin/vi` URL.

## Photos

Staff choose a JPEG/PNG/WebP file (max 15 MB).

- With `R2_*` configured, the browser gets a short-lived presigned PUT into the
  private `yow-originals` bucket.
- Otherwise local development writes originals to `.data/media` and derivatives
  to `public/uploads` (both git-ignored).
- `POST /api/admin/media/process` validates the bytes by magic number, writes
  AVIF/WebP derivatives and a 24px LQIP with `sharp`, and replaces the raw upload
  with a compressed 2400px source (mozjpeg q82, or WebP when alpha) when that is
  smaller. Derivatives are generated from the raw bytes first so visible images
  keep their quality.
- The route inserts a **pending** image row. Pending rows are excluded from
  public reads until the bottom Save commits them; failed jobs stay visible and
  retryable.

Bucket CORS, token scopes and CDN setup are in [CLOUDFLARE.md](./CLOUDFLARE.md).
The derivative/key model is in [MEDIA.md](./MEDIA.md).

## Deliberately out of scope

Per-user accounts, roles, password reset, individual audit attribution and
Cloudflare Access. The shared password is an accepted risk: revisit if staff
grows or audit attribution becomes necessary.
