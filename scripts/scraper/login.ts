/**
 * Interactive Facebook login for the scraper (YOW-0026).
 *
 *   npm run scrape:login
 *
 * Opens a headed Chromium window. Log in with the dedicated scraper account,
 * make sure the two groups are joined, then return to the terminal and press
 * Enter. The session is saved to `.data/scraper/storage-state.json` (gitignored).
 */
import { chromium } from "playwright";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

import {
  SCRAPER_USER_AGENT,
  STORAGE_STATE_PATH,
  ensureStorageStateDirectory,
} from "./fetch";
import { SCRAPE_SOURCES } from "../../src/lib/scraper/sources";

async function main(): Promise<void> {
  const browser = await chromium.launch({
    headless: false,
    args: ["--disable-blink-features=AutomationControlled"],
  });
  const context = await browser.newContext({
    locale: "vi-VN",
    timezoneId: "Asia/Ho_Chi_Minh",
    userAgent: SCRAPER_USER_AGENT,
    viewport: { width: 1_280, height: 900 },
  });
  const page = await context.newPage();

  console.log("Opening Facebook login…");
  console.log(
    "Use the dedicated scraper account, not your personal account. " +
      "Join both groups before continuing.\n",
  );

  await page.goto("https://www.facebook.com/login", {
    waitUntil: "domcontentloaded",
    timeout: 60_000,
  });

  const readline = createInterface({ input: stdin, output: stdout });
  await readline.question(
    "Log in in the opened browser and join both groups, then press Enter here…",
  );
  readline.close();

  const cookies = await context.cookies("https://www.facebook.com");
  if (!cookies.some((cookie) => cookie.name === "c_user")) {
    throw new Error("No c_user cookie found. The login did not complete.");
  }

  await ensureStorageStateDirectory();
  await context.storageState({ path: STORAGE_STATE_PATH });

  // Verify the first group is reachable with this session.
  await page.goto(SCRAPE_SOURCES[0]!.url, {
    waitUntil: "domcontentloaded",
    timeout: 60_000,
  });
  await page.waitForTimeout(5_000);

  if (/\/login|login\.php/i.test(page.url())) {
    throw new Error(
      "Facebook redirected to login after saving the session. " +
        "The account may be restricted.",
    );
  }

  const body = await page.evaluate(() => document.body.innerText.slice(0, 5_000));
  if (/\b(join group|tham gia nhóm)\b/iu.test(body)) {
    console.warn(
      "Warning: this account may not have joined the group yet. " +
        "Join both groups before running the scraper.",
    );
  }

  await browser.close();
  console.log(`Saved session to ${STORAGE_STATE_PATH}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
