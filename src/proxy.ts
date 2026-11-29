import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";

import { routing } from "./i18n/routing";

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

export default function proxy(request: NextRequest) {
  const firstSegment = request.nextUrl.pathname.split("/")[1] ?? "";

  if (isUnsupportedLocale(firstSegment)) {
    const url = request.nextUrl.clone();
    url.pathname = `/${routing.defaultLocale}${request.nextUrl.pathname}`;

    return NextResponse.rewrite(url);
  }

  return handleI18nRouting(request);
}

export const config = {
  // Skip API routes, Next internals, Vercel internals and static files.
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
