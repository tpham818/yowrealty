import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

/**
 * Public production smoke suite. The webServer command builds and starts the
 * production app (never `next dev`) with fixtures and Turnstile's always-pass
 * test key, so `npm run test:e2e` works on a clean checkout.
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
    command: `npm run build && npm run start -- --port ${PORT}`,
    url: `http://127.0.0.1:${PORT}/vi`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    env: {
      LISTINGS_DATA_SOURCE: "fixtures",
      NEXT_PUBLIC_ALLOW_INDEXING: "false",
      NEXT_PUBLIC_SITE_URL: `http://127.0.0.1:${PORT}`,
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
    },
  },
});
