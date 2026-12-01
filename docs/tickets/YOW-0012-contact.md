# YOW-0012 — Contact page, Turnstile & Resend

**Status:** Done — 2026-11-30 (preview email + manual a11y sign-off pending)
**Depends on:** YOW-0011
**Blocks:** YOW-0013
**Size:** M

## Goal

A trustworthy contact page whose form actually emails the agent, protected by Cloudflare Turnstile, with no inquiry storage.

## Scope

**In**

- `/[locale]/contact` page with contact details and form.
- Fields: name, email, phone, message, implied-consent notice with Privacy link, honeypot, optional listing context.
- Turnstile widget (client) + server-side verification.
- Server Action validating with zod and sending via Resend.
- Localized validation and success/error states.
- Basic per-IP rate limiting.
- Link from header, home CTA, detail CTA, footer.

**Out**

- Database storage of inquiries, CRM integration, auto-replies, file attachments.
- User accounts.

## Page

Two columns at `lg`: intro panel (heading, short copy, phone, email, address, hours, map static or none) + form card. Stacked on mobile.

Prefill: if `?listing=<slug>` is present, show a small "Regarding: {title}" chip in the form and include the listing title/link in the email. Validate the slug against the repository; ignore unknown values.

## Form

| Field            | Rules                                                                           |
| ---------------- | ------------------------------------------------------------------------------- |
| `name`           | required, 2–80 chars                                                            |
| `email`          | required, valid email                                                           |
| `phone`          | optional, 8–20 chars, loose VN/international format                             |
| `message`        | required, 10–2000 chars, live character count                                   |
| `website`        | honeypot, must be empty (hidden with CSS, not `display:none` on the label only) |
| `listingSlug`    | optional, hidden                                                                |
| `turnstileToken` | required, from widget                                                           |

Consent is implied by submitting the form. A small notice near the submit button reads "By pressing Send message, you agree to our Privacy Policy…" and links to the Privacy page; there is no checkbox.

- shadcn `Form` + react-hook-form + `zodResolver`, shared schema in `src/lib/contact/schema.ts` (server re-validates).
- Labels above fields; errors below with `aria-invalid` + `aria-describedby`; first invalid field receives focus on submit.
- Submit button shows a spinner and disables while pending (`useActionState`).
- Success: replace the form with a confirmation panel (`Cảm ơn! Chúng tôi sẽ phản hồi trong vòng 1 ngày làm việc.`) and a reset link. Do not navigate away.
- Failure: keep values, show a translated error (`Không thể gửi tin nhắn. Vui lòng thử lại hoặc gọi …`), reset the Turnstile widget.

## Turnstile

- `@marsidev/react-turnstile`, site key from `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, theme `light`, language from the active locale.
- Render explicitly; reset on failure.
- Server verification with `https://challenges.cloudflare.com/turnstile/v0/siteverify`:
  - POST `secret`, `response`, `remoteip` (from `x-forwarded-for` first hop).
  - Check `success`, `hostname` (against the request host in production), and optionally `action`.
  - Fail closed in production; allow Cloudflare's test keys in development.
- Tokens are single-use; never cache.

## Server Action

`src/app/[locale]/contact/actions.ts` (or `src/lib/contact/send.ts` wrapped by the action):

1. Parse + validate (zod).
2. Honeypot check → pretend success (do not reveal).
3. Rate limit in two layers:
   - **Edge (authoritative):** a Cloudflare rule on `POST /[locale]/contact` (5 per 10 min per IP). When `CF-Ray` is present, read the client IP from `CF-Connecting-IP`; never trust raw `X-Forwarded-For`.
   - **App (best effort):** in-memory `Map<ip, timestamps[]>` as defense in depth. Serverless instances do not share it, so do not rely on it alone; move to Upstash/Vercel KV only if abuse persists.
4. Verify Turnstile.
5. Send email with Resend:
   - `from`: `CONTACT_FROM_EMAIL`
   - `to`: `CONTACT_TO_EMAIL`
   - `replyTo`: visitor email
   - Subject: `[YOW] {name} — {listing title or "General enquiry"}`. Strip CR/LF from `name` and never interpolate user input into headers.
   - HTML + plain-text bodies, escaped, no user HTML.
6. Return a discriminated result `{ ok: true } | { ok: false, code: 'captcha' | 'rate' | 'send' | 'validation' }` so the client can localize.

**Quota:** Resend's free tier is roughly 3,000 emails/month and 100/day. Alert at 50% and keep the phone fallback visible; an email flood that exhausts the quota silently blocks real enquiries.

**Do not** log full messages or PII to the console in production. Log only the result code and a request id.

## Env

```
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=
RESEND_API_KEY=
CONTACT_TO_EMAIL=
CONTACT_FROM_EMAIL=
```

Document Cloudflare test keys and Resend's onboarding sender for local development in `.env.example`.

## Accessibility & UX

- Visible focus, 44px tap targets, no placeholder-only labels.
- Consent notice includes a real link to `/[locale]/privacy`.
- Success/error announced via `aria-live`.
- Turnstile iframe has a visible label nearby: `Xác minh bạn không phải robot` / `Verify you are human`.

## Tests

- Schema: valid/invalid cases for each field; message length bounds.
- Action (with Resend + Turnstile mocked): success path calls Resend with expected fields; captcha failure returns `captcha`; honeypot returns `ok` without sending; rate limit triggers after 5 attempts.
- Component: required-field errors render localized; success state replaces the form.

## Acceptance criteria

- [ ] Form sends a real email in a preview deployment using Resend test credentials.
- [x] Missing/invalid Turnstile token is rejected server-side, even if the client is bypassed with curl.
- [x] Honeypot submissions send nothing and still show success.
- [x] Validation errors are localized and focus the first invalid field.
- [x] Rates limit kicks in after 5 submissions from one IP in 10 minutes.
- [x] `?listing=` shows the context chip and appears in the email; invalid slugs are ignored.
- [x] Works in VI and EN; no PII in logs.
- [ ] Keyboard and screen-reader pass.

## Verify

```bash
npm run dev
# submit valid/invalid; disable JS and POST the action manually; repeat 6×
npm test -- contact
```

## Notes

- No message persistence means a Resend outage loses the inquiry; the error copy includes the phone number as a fallback.
- Keep the action server-only (`import 'server-only'`) and never import the schema module into a client bundle with secrets.

## Deviations

- The app-level limiter allows five submissions per IP per ten minutes and rejects the sixth. The authoritative Cloudflare rule (5 per 10 minutes on `POST /[locale]/contact`) is edge configuration and is not represented in this repository.
- Development falls back to Cloudflare's always-pass Turnstile keys when the env vars are blank; production fails closed if `TURNSTILE_SECRET_KEY` is missing. The secret never reaches the client.
- The success panel's reset is a button that clears the form in place; it does not navigate.
- Resend failures and rejected captcha/rate attempts log only `{ requestId, result }` — no names, emails, messages, or IPs.
- **2026-11-30 product revision:** removed the required consent checkbox. Submitting the form now implies consent; a small notice near the button links to the Privacy page.
- Replaced `@marsidev/react-turnstile` with a local explicit-render `TurnstileWidget` (`src/components/contact/turnstile-widget.tsx`). The library keeps script readiness in module-level state, which can get stuck if the visitor navigates away while Turnstile is still loading; the local wrapper never renders into a detached container and removes the widget defensively.
