import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

// Disposable e2e database and proxy. Playwright resets and seeds this database
// before the build, so the developer's `yowrealty` database and the normal
// `neon-proxy` on port 4454 are never touched.
const POSTGRES_PORT = process.env.YOW_POSTGRES_PORT ?? "5434";
const E2E_PROXY_PORT = process.env.YOW_NEON_PROXY_E2E_PORT ?? "4455";
const E2E_DATABASE_URL = `postgres://yow:yow@127.0.0.1:${POSTGRES_PORT}/yowrealty_e2e`;
const E2E_PROXY_URL = `http://127.0.0.1:${E2E_PROXY_PORT}/sql`;

/**
 * Public production smoke suite. The webServer command resets the disposable
 * e2e database, migrates and seeds it, then builds and starts the production app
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
    command: `bash scripts/prepare-e2e-db.sh && npm run db:migrate && npm run db:seed && npm run build && npm run start -- --port ${PORT}`,
    url: `http://127.0.0.1:${PORT}/en`,
    // Always start the disposable server: reusing an old process would skip the
    // database reset and could serve stale data.
    reuseExistingServer: false,
    timeout: 420_000,
    env: {
      DATABASE_URL: E2E_DATABASE_URL,
      DIRECT_URL: E2E_DATABASE_URL,
      NEON_LOCAL_PROXY_URL: E2E_PROXY_URL,
      NEXT_PUBLIC_ALLOW_INDEXING: "false",
      NEXT_PUBLIC_SITE_URL: `http://127.0.0.1:${PORT}`,
      NEXT_PUBLIC_MEDIA_BASE_URL: "",
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
    },
  },
});
