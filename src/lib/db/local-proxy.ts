/**
 * Resolve the local Neon HTTP proxy endpoint, if one should be used.
 *
 * `NEON_LOCAL_PROXY_URL` is only for the Docker Compose stack. A local `.env`
 * file must never redirect a Vercel build or function to `db.localtest.me`;
 * that host resolves to loopback and fails with `ECONNREFUSED`. Ignore the
 * value on any Vercel deployment, even if an env file leaks into the bundle.
 */
export interface LocalProxyEnvironment {
  VERCEL?: string;
  VERCEL_ENV?: string;
  NEON_LOCAL_PROXY_URL?: string;
}

export function resolveLocalProxyUrl(
  environment: LocalProxyEnvironment = {
    VERCEL: process.env.VERCEL,
    VERCEL_ENV: process.env.VERCEL_ENV,
    NEON_LOCAL_PROXY_URL: process.env.NEON_LOCAL_PROXY_URL,
  },
): string | undefined {
  if (environment.VERCEL || environment.VERCEL_ENV) {
    return undefined;
  }

  return environment.NEON_LOCAL_PROXY_URL?.trim() || undefined;
}
