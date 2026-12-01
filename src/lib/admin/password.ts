import "server-only";

import { compare } from "bcryptjs";

import { ADMIN_LIMITS } from "./validation";

/**
 * Shared admin password verification (YOW-0015).
 *
 * Only the bcrypt hash lives in the environment (`ADMIN_PASSWORD_HASH`); the
 * plaintext password never reaches the database or the bundle. bcrypt is a
 * deliberate choice over Argon2id because the pure-JS implementation needs no
 * native binary on Vercel. The hash is server-only.
 */

export const SUPPORTED_BCRYPT_PREFIXES = ["$2a$", "$2b$", "$2y$"] as const;

export function getAdminPasswordHash(): string {
  return process.env.ADMIN_PASSWORD_HASH?.trim() ?? "";
}

export function isSupportedPasswordHash(hash: string): boolean {
  return SUPPORTED_BCRYPT_PREFIXES.some((prefix) => hash.startsWith(prefix));
}

/**
 * Constant-time bcrypt comparison. Missing configuration, malformed hashes
 * and over-long input all fail closed without throwing.
 */
export async function verifyAdminPassword(
  password: string,
  hash: string = getAdminPasswordHash(),
): Promise<boolean> {
  if (!password || !hash || !isSupportedPasswordHash(hash)) {
    return false;
  }

  if (password.length > ADMIN_LIMITS.password) {
    return false;
  }

  try {
    return await compare(password, hash);
  } catch {
    return false;
  }
}
