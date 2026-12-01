import "server-only";

import { cookies } from "next/headers";

import {
  DEFAULT_ADMIN_LOCALE,
  getAdminMessages,
  isAdminLocale,
  type AdminLocale,
  type AdminMessages,
} from "./messages";

/**
 * Admin UI locale cookie (YOW-0015).
 *
 * The dashboard has no `/[locale]` prefix; the choice is stored in
 * `yow_admin_locale` (default VI) and read on the server so the first paint
 * matches. Listing content is bilingual regardless of this setting.
 */

export const ADMIN_LOCALE_COOKIE = "yow_admin_locale";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export async function getAdminLocale(): Promise<AdminLocale> {
  const store = await cookies();
  const value = store.get(ADMIN_LOCALE_COOKIE)?.value;

  return isAdminLocale(value) ? value : DEFAULT_ADMIN_LOCALE;
}

export async function getAdminDictionary(): Promise<{
  locale: AdminLocale;
  t: AdminMessages;
}> {
  const locale = await getAdminLocale();

  return { locale, t: getAdminMessages(locale) };
}

export async function setAdminLocaleCookie(locale: AdminLocale): Promise<void> {
  const store = await cookies();

  store.set(ADMIN_LOCALE_COOKIE, locale, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ONE_YEAR_SECONDS,
  });
}
