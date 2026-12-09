/**
 * Client-safe newsletter email helpers.
 *
 * Shared by the sidebar form and the server action so the browser and the
 * server validate exactly the same way. The stored form is always lowercase:
 * `Sub@Example.com` and `sub@example.com` are the same subscriber.
 */

/** Practical maximum from RFC 5321; also enforced by a database check. */
export const MAX_SUBSCRIBER_EMAIL_LENGTH = 254;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeSubscriberEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function isValidSubscriberEmail(value: string): boolean {
  const email = normalizeSubscriberEmail(value);

  return (
    email.length <= MAX_SUBSCRIBER_EMAIL_LENGTH && EMAIL_PATTERN.test(email)
  );
}
