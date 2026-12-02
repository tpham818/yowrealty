import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

// Disposable database from docker-compose.yml. The Neon HTTP driver talks to
// `NEON_LOCAL_PROXY_URL` rather than `DATABASE_URL`, so these explicit values
// override `.env.local` and e2e never touches a developer's or preview database.
const LOCAL_DATABASE_URL = "postgres://yow:yow@127.0.0.1:5433/yowrealty";
const LOCAL_PROXY_URL = "http://127.0.0.1:4444/sql";

/**
 * Public production smoke suite. The webServer command starts the compose
 * Postgres, migrates and seeds it, then builds and starts the production app
 * (never `next dev`) against that database with Turnstile's always-pass test
 * key. Docker must be running; `npm run test:e2e` works on a clean checkout.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: "test-results",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "list",
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `docker compose up -d --wait postgres neon-proxy && npm run db:migrate && npm run db:seed && npm run build && npm run start -- --port ${PORT}`,
    url: `http://127.0.0.1:${PORT}/vi`,
    reuseExistingServer: !process.env.CI,
    timeout: 420_000,
    env: {
      DATABASE_URL: LOCAL_DATABASE_URL,
      DIRECT_URL: LOCAL_DATABASE_URL,
      NEON_LOCAL_PROXY_URL: LOCAL_PROXY_URL,
      NEXT_PUBLIC_ALLOW_INDEXING: "false",
      NEXT_PUBLIC_SITE_URL: `http://127.0.0.1:${PORT}`,
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
    },
  },
});
