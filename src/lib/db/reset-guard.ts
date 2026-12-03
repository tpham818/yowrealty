/**
 * Safety checks for the destructive `db:seed:reset` command.
 *
 * The old guard only looked at `NODE_ENV`/`VERCEL_ENV`, so a developer with a
 * production `DIRECT_URL` in their shell could still wipe it. This module adds
 * an explicit confirmation and a local-host check. It is pure so the CLI and
 * the tests share the exact same rule.
 */

const LOCAL_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
  "[::1]",
  "db",
  "postgres",
  "host.docker.internal",
  "db.localtest.me",
]);

/** True when the connection string points at a local development database. */
export function isLocalDatabaseUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());

    if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
      return false;
    }

    const host = url.hostname.toLowerCase();

    return (
      LOCAL_HOSTS.has(host) ||
      host.endsWith(".localtest.me") ||
      host.endsWith(".local")
    );
  } catch {
    return false;
  }
}

export interface ResetGuardOptions {
  /** `--confirm` must be passed explicitly for a reset. */
  confirm: boolean;
  connectionString: string;
  environment?: {
    NODE_ENV?: string;
    VERCEL_ENV?: string;
  };
}

/**
 * Throw unless a reset is explicitly confirmed and targets a local database.
 * A non-reset seed is always allowed.
 */
export function assertResetConfirmed(
  reset: boolean | undefined,
  { confirm, connectionString, environment = process.env }: ResetGuardOptions,
): void {
  if (!reset) {
    return;
  }

  if (
    environment.NODE_ENV === "production" ||
    environment.VERCEL_ENV === "production"
  ) {
    throw new Error(
      "db:seed --reset is refused in production. Use a Neon branch instead.",
    );
  }

  if (!confirm) {
    throw new Error(
      "db:seed --reset requires an explicit --confirm. " +
        "Run `npm run db:seed:reset -- --confirm` after checking the target database.",
    );
  }

  if (!isLocalDatabaseUrl(connectionString)) {
    throw new Error(
      "db:seed --reset only runs against a local database. " +
        "Refusing to wipe a remote database; use a Neon branch or restore from a dump instead.",
    );
  }
}
