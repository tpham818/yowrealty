/**
 * Static security headers shared by `next.config.ts` and tests.
 *
 * The CSP is deliberately source-restricted but not nonce-based: nonces require
 * dynamic rendering for every response, which defeats the Cloudflare HTML cache
 * this ticket depends on. Keep the origin allow-list tight instead.
 *
 * Header rules are applied by Next.js before the filesystem, including for
 * `/public` assets. Later rules win when two rules set the same key.
 */

export const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com";

/**
 * Fixture listings still point at Unsplash until staff enter real photography.
 * This origin is development-only: production must serve every image from the
 * configured media CDN. Keeping it out of the production CSP makes a stray
 * fixture URL fail closed instead of silently hotlinking Unsplash.
 */
export const PLACEHOLDER_IMAGE_ORIGIN = "https://images.unsplash.com";

export interface SecurityHeaderEnvironment {
  /** Public media CDN origin, e.g. `https://cdn.example.com`. */
  mediaBaseUrl?: string;
  /** Public PMTiles archive URL, e.g. `https://tiles.example.com/v1.pmtiles`. */
  pmtilesUrl?: string;
  /** Enables HSTS and `upgrade-insecure-requests`; keep false locally. */
  isProduction?: boolean;
  /** Vercel previews are public but must never be indexed. */
  isPreview?: boolean;
}

export interface HeaderEntry {
  key: string;
  value: string;
}

export interface HeaderRule {
  source: string;
  headers: HeaderEntry[];
}

export const ADMIN_CACHE_CONTROL =
  "private, no-store, max-age=0, must-revalidate";

export const ADMIN_NOINDEX = "noindex, nofollow, noarchive";

const ADMIN_CACHE_HEADERS: HeaderEntry[] = [
  { key: "Cache-Control", value: ADMIN_CACHE_CONTROL },
  { key: "CDN-Cache-Control", value: "no-store" },
  { key: "Cloudflare-CDN-Cache-Control", value: "no-store" },
  { key: "X-Robots-Tag", value: ADMIN_NOINDEX },
];

/**
 * Resolve an absolute origin. Relative URLs are intentionally ignored: they
 * are same-origin, which `'self'` already covers.
 */
function absoluteOrigin(value: string | undefined): string | null {
  const trimmed = value?.trim();

  if (!trimmed || !/^https?:\/\//i.test(trimmed)) {
    return null;
  }

  try {
    return new URL(trimmed).origin;
  } catch {
    return null;
  }
}

function uniqueOrigins(origins: readonly (string | null)[]): string[] {
  return [...new Set(origins.filter((origin): origin is string => !!origin))];
}

export function buildContentSecurityPolicy(
  environment: SecurityHeaderEnvironment = {},
): string {
  const mediaOrigin = absoluteOrigin(environment.mediaBaseUrl);
  const tilesOrigin = absoluteOrigin(environment.pmtilesUrl);
  const isProduction = environment.isProduction ?? false;

  const imgSources = uniqueOrigins([
    "'self'",
    "data:",
    "blob:",
    isProduction ? null : PLACEHOLDER_IMAGE_ORIGIN,
    mediaOrigin,
  ]);
  const mediaSources = uniqueOrigins(["'self'", mediaOrigin]);
  const connectSources = uniqueOrigins([
    "'self'",
    mediaOrigin,
    tilesOrigin,
    TURNSTILE_ORIGIN,
  ]);
  if (!isProduction) {
    // Turbopack's HMR socket is same-origin but not always matched by 'self'.
    connectSources.push("ws:", "wss:");
  }

  const scriptSources = ["'self'", "'unsafe-inline'", TURNSTILE_ORIGIN];
  if (!isProduction) {
    // React needs eval in development for reconstructing server stacks.
    scriptSources.push("'unsafe-eval'");
  }

  const directives = [
    "default-src 'self'",
    `img-src ${imgSources.join(" ")}`,
    `media-src ${mediaSources.join(" ")}`,
    `script-src ${scriptSources.join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    `connect-src ${connectSources.join(" ")}`,
    "worker-src 'self' blob:",
    `frame-src ${TURNSTILE_ORIGIN}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ];

  if (isProduction) {
    directives.push("upgrade-insecure-requests");
  }

  return directives.join("; ");
}

/** Headers every response should carry, including cached HTML. */
export function buildSecurityHeaders(
  environment: SecurityHeaderEnvironment = {},
): HeaderEntry[] {
  const headers: HeaderEntry[] = [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(self)",
    },
    { key: "X-Frame-Options", value: "DENY" },
    {
      key: "Content-Security-Policy",
      value: buildContentSecurityPolicy(environment),
    },
  ];

  if (environment.isProduction) {
    headers.unshift({
      key: "Strict-Transport-Security",
      value: "max-age=31536000; includeSubDomains",
    });
  }

  return headers;
}

/**
 * Complete `headers()` rule set for `next.config.ts`.
 *
 * Order matters: the wildcard rule runs first, the preview/admin rules later so
 * their `X-Robots-Tag` and cache headers override the general values.
 */
export function buildHeaderRules(
  environment: SecurityHeaderEnvironment = {},
): HeaderRule[] {
  const rules: HeaderRule[] = [
    { source: "/:path*", headers: buildSecurityHeaders(environment) },
  ];

  if (environment.isPreview) {
    rules.push({
      source: "/:path*",
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
    });
  }

  rules.push(
    {
      // Immutable brand/font assets. `/_next/static/*` already gets these
      // headers from Next.js itself.
      source: "/brand/:path*",
      headers: [
        {
          key: "Cache-Control",
          value: "public, max-age=31536000, immutable",
        },
      ],
    },
    {
      source: "/fonts/:path*",
      headers: [
        {
          key: "Cache-Control",
          value: "public, max-age=31536000, immutable",
        },
      ],
    },
    {
      source: "/map-assets/:path*",
      headers: [
        {
          key: "Cache-Control",
          value: "public, max-age=604800, stale-while-revalidate=86400",
        },
      ],
    },
    {
      // Phase 1 ships the small Da Nang extract with the app. PMTiles needs
      // Range support (Vercel provides it for static files) and a cacheable
      // response. Dated archives are preferred; this path is the local
      // development fallback.
      source: "/tiles/:path*",
      headers: [
        {
          key: "Cache-Control",
          value: "public, max-age=604800, stale-while-revalidate=86400",
        },
      ],
    },
  );

  // YOW-0015 adds the routes; the rules are ready before they exist so a
  // forgotten config change can never expose a cached admin response. The
  // media route sits under `/api`, so it needs its own no-store rule.
  rules.push(
    { source: "/admin/:path*", headers: ADMIN_CACHE_HEADERS },
    { source: "/api/admin/:path*", headers: ADMIN_CACHE_HEADERS },
  );

  return rules;
}
