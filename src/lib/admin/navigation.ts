import type { AdminLocale, AdminMessages } from "./messages";

/** Path helpers shared by the login/locale actions and their forms. */

/** Only same-site admin paths are valid post-login targets. */
export function safeNextPath(value: string | null | undefined): string {
  const next = (value ?? "").trim();

  if (
    !next.startsWith("/admin") ||
    next.startsWith("//") ||
    next.startsWith("/admin/login")
  ) {
    return "/admin";
  }

  return next;
}

/** Path used after a locale switch; never an external URL. */
export function safeAdminPath(value: string | null | undefined): string {
  const path = (value ?? "").trim();

  return path.startsWith("/admin") && !path.startsWith("//") ? path : "/admin";
}

export function adminLocaleLabel(
  t: AdminMessages,
  locale: AdminLocale,
): string {
  return t.locale[locale];
}
