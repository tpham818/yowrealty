/**
 * Generate a bcrypt hash for ADMIN_PASSWORD_HASH (YOW-0015).
 *
 *   npm run admin:hash -- "the shared password"
 *
 * The hash is safe to paste into Vercel env; the plaintext password is not
 * stored anywhere in the repository or the database.
 */
import { hash } from "bcryptjs";

async function main(): Promise<void> {
  const password = process.argv[2] ?? "";

  if (password.length < 12) {
    console.error(
      'Provide a password of at least 12 characters: npm run admin:hash -- "..."',
    );
    process.exit(1);
  }

  const digest = await hash(password, 12);

  console.log(digest);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
