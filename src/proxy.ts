import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";

import { routing } from "./i18n/routing";
import {
  canonicalResultsPath,
  resultsEdgeCacheControl,
} from "./lib/cache/edge";

const handleI18nRouting = createMiddleware(routing);

// Treat two-letter (or language-region) first segments as locale attempts so
// that unsupported locales like `/fr` render the localized 404 instead of
// next-intl redirecting them to `/vi/fr`. The route table has no two-letter
// pages, so this does not shadow real routes.
const LOCALE_LIKE = /^[a-z]{2}(?:-[a-z]{2})?$/i;

function isUnsupportedLocale(segment: string): boolean {
  return (
    LOCALE_LIKE.test(segment) &&
    !routing.locales.some((locale) => locale === segment)
  );
}

/**
 * Attach Cloudflare-specific cache directives to the final response.
 *
 * Cloudflare reads `Cloudflare-CDN-Cache-Control` in preference to
 * `Cache-Control`, so this lets Next keep its dynamic response headers while
 * still allowing a 60-second edge cache for the normalized filter tuple.
 * Searches and paginated cursors bypass the cache entirely.
 */
function applyEdgeCacheHeaders(response: NextResponse, request: NextRequest) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return response;
  }

  const cacheControl = resultsEdgeCacheControl(request.nextUrl);

  if (!cacheControl) {
    return response;
  }

  response.headers.set("Cloudflare-CDN-Cache-Control", cacheControl);
  response.headers.set("CDN-Cache-Control", cacheControl);

  return response;
}

export default function proxy(request: NextRequest) {
  if (request.method === "GET" || request.method === "HEAD") {
    const canonical = canonicalResultsPath(request.nextUrl);

    if (
      canonical &&
      canonical !== `${request.nextUrl.pathname}${request.nextUrl.search}`
    ) {
      const redirect = NextResponse.redirect(
        new URL(canonical, request.nextUrl.origin),
        308,
      );

      // An arbitrary query string must not create a cache entry, even for the
      // redirect that normalizes it.
      redirect.headers.set("Cache-Control", "no-store");
      redirect.headers.set("Cloudflare-CDN-Cache-Control", "no-store");

      return redirect;
    }
  }

  const firstSegment = request.nextUrl.pathname.split("/")[1] ?? "";

  if (isUnsupportedLocale(firstSegment)) {
    const url = request.nextUrl.clone();
    url.pathname = `/${routing.defaultLocale}${request.nextUrl.pathname}`;

    const response = NextResponse.rewrite(url);

    return applyEdgeCacheHeaders(response, request);
  }

  return applyEdgeCacheHeaders(handleI18nRouting(request), request);
}

export const config = {
  // Skip API routes, Next internals, Vercel internals and static files.
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
