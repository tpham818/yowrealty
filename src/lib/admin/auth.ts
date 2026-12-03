import "server-only";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { isSameOrigin } from "./origin";
import { getAdminPasswordHash, isSupportedPasswordHash } from "./password";
import {
  ADMIN_SESSION_SECRET_MIN_LENGTH,
  ADMIN_SESSION_TTL_SECONDS,
  adminCookieName,
  createSessionToken,
  isStrongAdminSecret,
  verifySessionToken,
  type AdminSession,
} from "./session";

/**
 * Request-bound admin authentication (YOW-0015).
 *
 * `proxy.ts` checks the cookie to redirect browsers, but middleware is not
 * authorization: every Server Action and route handler calls
 * `isAdminSessionValid()` (or `requireAdmin()` for pages) before touching data.
 * The session is stateless, so there is no server-side store to revoke; rotate
 * `ADMIN_SESSION_SECRET` to invalidate every existing session.
 */

export function getAdminSessionSecret(): string {
  return process.env.ADMIN_SESSION_SECRET?.trim() ?? "";
}

/** Both a strong signing secret and a valid bcrypt hash are required. */
export function isAdminConfigured(): boolean {
  return (
    isStrongAdminSecret(getAdminSessionSecret()) &&
    isSupportedPasswordHash(getAdminPasswordHash())
  );
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const store = await cookies();
  const token = store.get(adminCookieName())?.value;

  return verifySessionToken(token, getAdminSessionSecret());
}

export async function isAdminSessionValid(): Promise<boolean> {
  if (!isAdminConfigured()) {
    return false;
  }

  return (await getAdminSession()) !== null;
}

/** Page guard: redirects unauthenticated visitors to the login screen. */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdminSessionValid())) {
    redirect("/admin/login");
  }
}

export async function establishAdminSession(): Promise<void> {
  const secret = getAdminSessionSecret();

  if (!isStrongAdminSecret(secret)) {
    throw new Error(
      `ADMIN_SESSION_SECRET must be at least ${ADMIN_SESSION_SECRET_MIN_LENGTH} characters.`,
    );
  }

  const token = await createSessionToken(secret);
  const store = await cookies();

  store.set(adminCookieName(), token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_SESSION_TTL_SECONDS,
  });
}

export async function destroyAdminSession(): Promise<void> {
  const store = await cookies();

  store.delete(adminCookieName());
}

/** CSRF check bound to the current request headers. */
export async function isSameOriginRequest(): Promise<boolean> {
  return isSameOrigin(await headers());
}

export { isSameOrigin };
