import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";

import { routing } from "./i18n/routing";
import {
  canonicalResultsPath,
  resultsEdgeCacheControl,
} from "./lib/cache/edge";
import { adminCookieName, verifySessionToken } from "./lib/admin/session";

const handleI18nRouting = createMiddleware(routing);

// Treat two-letter (or language-region) first segments as locale attempts so
// that unsupported locales like `/fr` render the localized 404 instead of
// next-intl redirecting them to `/en/fr`. The route table has no two-letter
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

function adminRedirect(request: NextRequest, pathname: string, next?: string) {
  const url = request.nextUrl.clone();

  url.pathname = pathname;
  url.search = "";

  if (next) {
    url.searchParams.set("next", next);
  }

  const response = NextResponse.redirect(url);

  // Admin responses are never cacheable, not even a redirect.
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Cloudflare-CDN-Cache-Control", "no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");

  return response;
}

/**
 * Admin bootstrap check.
 *
 * Middleware only decides whether to show the login screen. Every page,
 * Server Action and route handler verifies the session again server-side, so a
 * direct Server Action call or a forged cookie cannot authorize a write.
 */
async function handleAdmin(request: NextRequest): Promise<NextResponse> {
  const pathname = request.nextUrl.pathname;
  const isLogin = pathname === "/admin/login" || pathname === "/admin/login/";
  const token = request.cookies.get(adminCookieName())?.value;
  const session = await verifySessionToken(
    token,
    process.env.ADMIN_SESSION_SECRET?.trim(),
  );

  if (!session && !isLogin) {
    const next = `${pathname}${request.nextUrl.search}`;

    return adminRedirect(
      request,
      "/admin/login",
      next === "/admin" ? undefined : next,
    );
  }

  if (session && isLogin) {
    return adminRedirect(request, "/admin");
  }

  const response = NextResponse.next();

  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("Cloudflare-CDN-Cache-Control", "no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");

  return response;
}

export default async function proxy(request: NextRequest) {
  // `/admin` is not locale-prefixed, so it must bypass the next-intl routing
  // middleware entirely; otherwise `/admin` would redirect to `/en/admin`.
  if (
    request.nextUrl.pathname === "/admin" ||
    request.nextUrl.pathname.startsWith("/admin/")
  ) {
    return handleAdmin(request);
  }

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
