import "server-only";

/**
 * Cloudflare's "always passes" test secret. Never used in production.
 * @see https://developers.cloudflare.com/turnstile/tests/
 */
export const TURNSTILE_TEST_SECRET_KEY = "1x0000000000000000000000000000000AA";

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

const isProduction = process.env.NODE_ENV === "production";

interface TurnstileSiteverifyResponse {
  success?: boolean;
  hostname?: string;
  action?: string;
  "error-codes"?: string[];
}

export interface VerifyTurnstileInput {
  token: string;
  /** Visitor IP forwarded to Cloudflare as `remoteip`. */
  remoteIp?: string;
  /** Request host, compared to the hostname in production. */
  expectedHostname?: string;
  /** Expected widget action. */
  expectedAction?: string;
  /** Override for tests. */
  fetcher?: typeof fetch;
}

function getSecret(): string {
  const configured = process.env.TURNSTILE_SECRET_KEY?.trim();

  if (configured) {
    return configured;
  }

  return isProduction ? "" : TURNSTILE_TEST_SECRET_KEY;
}

function normalizeHostname(hostname: string | undefined): string | undefined {
  if (!hostname) {
    return undefined;
  }

  try {
    return new URL(`http://${hostname}`).hostname.toLowerCase();
  } catch {
    return hostname.toLowerCase();
  }
}

/**
 * Verify a Turnstile token server-side.
 *
 * Fails closed: missing secrets (in production), network errors, non-2xx
 * responses, hostname mismatches and Cloudflare error codes all return false.
 * Tokens are single use and must never be cached.
 */
export async function verifyTurnstile({
  token,
  remoteIp,
  expectedHostname,
  expectedAction,
  fetcher = fetch,
}: VerifyTurnstileInput): Promise<boolean> {
  const secret = getSecret();

  if (!secret || !token.trim()) {
    return false;
  }

  const body = new URLSearchParams({
    secret,
    response: token,
  });

  if (remoteIp && remoteIp !== "unknown") {
    body.set("remoteip", remoteIp);
  }

  let response: Response;

  try {
    response = await fetcher(VERIFY_URL, {
      method: "POST",
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return false;
  }

  if (!response.ok) {
    return false;
  }

  let result: TurnstileSiteverifyResponse;

  try {
    result = (await response.json()) as TurnstileSiteverifyResponse;
  } catch {
    return false;
  }

  if (!result.success) {
    return false;
  }

  if (isProduction) {
    const expected = normalizeHostname(expectedHostname);
    const actual = normalizeHostname(result.hostname);

    if (!expected || !actual || actual !== expected) {
      return false;
    }
  }

  if (expectedAction && result.action && result.action !== expectedAction) {
    return false;
  }

  return true;
}
