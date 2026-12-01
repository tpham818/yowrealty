import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["vi", "en"],
  defaultLocale: "vi",
  localePrefix: "always",
  localeDetection: false,
  // The locale lives in the URL. A NEXT_LOCALE cookie would add `Set-Cookie`
  // to every HTML response and prevent Cloudflare from caching it (YOW-0014).
  localeCookie: false,
});

export type Locale = (typeof routing.locales)[number];
