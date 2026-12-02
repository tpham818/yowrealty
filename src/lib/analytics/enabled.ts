/**
 * Vercel Analytics and Speed Insights are only needed on deployed production
 * traffic; preview deployments and local `next start` would otherwise request
 * `/_vercel/*` endpoints that do not exist. `NEXT_PUBLIC_ENABLE_ANALYTICS=true`
 * turns them on locally when validating events.
 */
export function shouldLoadAnalytics(): boolean {
  return (
    process.env.VERCEL_ENV === "production" ||
    process.env.NEXT_PUBLIC_ENABLE_ANALYTICS === "true"
  );
}
