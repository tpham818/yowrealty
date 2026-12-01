/**
 * Origin validation for admin mutations (YOW-0015).
 *
 * Pure and framework-free so the rule is unit-testable: a state-changing
 * request must carry an `Origin` whose host matches the request host or the
 * configured public site URL. Missing Origin is rejected in production; Next's
 * own Server Action check and `SameSite=Lax` cover development tooling.
 */

export interface SameOriginEnvironment {
  siteUrl?: string;
  isProduction?: boolean;
}

export function allowedOrigins(
  requestHeaders: Headers,
  environment: SameOriginEnvironment = {},
): string[] {
  const hosts = new Set<string>();
  const forwarded = requestHeaders
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const host = requestHeaders.get("host")?.trim();

  if (forwarded) hosts.add(forwarded);
  if (host) hosts.add(host);

  const configured =
    environment.siteUrl ?? process.env.NEXT_PUBLIC_SITE_URL?.trim();

  if (configured) {
    try {
      hosts.add(new URL(configured).host);
    } catch {
      // Ignore a malformed public URL; Host is still checked.
    }
  }

  return [...hosts];
}

export function isSameOrigin(
  requestHeaders: Headers,
  environment: SameOriginEnvironment = {},
): boolean {
  const origin = requestHeaders.get("origin")?.trim();
  const isProduction =
    environment.isProduction ?? process.env.NODE_ENV === "production";

  if (!origin) {
    return !isProduction;
  }

  let originHost: string;

  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }

  return allowedOrigins(requestHeaders, environment).includes(originHost);
}
