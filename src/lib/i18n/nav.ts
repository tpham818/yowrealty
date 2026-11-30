/**
 * Whether a header/footer link should be marked as the current page.
 *
 * `pathname` is the locale-less pathname returned by next-intl's
 * `usePathname` (`/buy`, `/homes/abc`), never the prefixed version.
 */
export function isNavItemActive(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/" || pathname === "";
  }

  const normalized = pathname.replace(/\/+$/, "") || "/";

  return normalized === href || normalized.startsWith(`${href}/`);
}
