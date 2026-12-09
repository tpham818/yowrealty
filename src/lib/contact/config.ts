/**
 * Client-safe contact configuration.
 *
 * Never import the Turnstile secret or Resend credentials here: this module is
 * part of the client bundle.
 */

/** Cloudflare's "always passes" test sitekey, safe for local development. */
export const TURNSTILE_TEST_SITE_KEY = "1x00000000000000000000AA";

/** Turnstile action name, verified server-side with the token. */
export const TURNSTILE_CONTACT_ACTION = "contact";

/** Turnstile action used by the blog newsletter form. */
export const TURNSTILE_BLOG_SUBSCRIBE_ACTION = "blog_subscribe";

/** Turnstile action used by the shared-password admin login (YOW-0015). */
export const TURNSTILE_ADMIN_LOGIN_ACTION = "admin_login";

const isProduction = process.env.NODE_ENV === "production";

/**
 * Public Turnstile sitekey. Production must configure
 * `NEXT_PUBLIC_TURNSTILE_SITE_KEY`; development falls back to Cloudflare's
 * always-pass test key so the page works with no environment variables.
 */
export function getTurnstileSiteKey(): string {
  const configured = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();

  if (configured) {
    return configured;
  }

  return isProduction ? "" : TURNSTILE_TEST_SITE_KEY;
}
