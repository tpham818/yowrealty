import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = [
  { name: "home vi", path: "/vi" },
  { name: "home en", path: "/en" },
  { name: "buy vi", path: "/vi/buy" },
  { name: "buy en", path: "/en/buy" },
  { name: "detail vi", path: "/vi/homes/son-tra-villa-my-khe-01" },
  { name: "detail en", path: "/en/homes/son-tra-villa-my-khe-01" },
  { name: "contact vi", path: "/vi/contact" },
  { name: "contact en", path: "/en/contact" },
  { name: "faq vi", path: "/vi/faq" },
  { name: "faq en", path: "/en/faq" },
] as const;

for (const target of PAGES) {
  test(`axe has no serious or critical issues: ${target.name}`, async ({
    page,
  }) => {
    await page.goto(target.path);
    await page.locator("main").waitFor();

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();

    const blocking = results.violations.filter((violation) =>
      ["serious", "critical"].includes(violation.impact ?? ""),
    );

    expect(
      blocking.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        help: violation.help,
        targets: violation.nodes.map((node) => node.target),
      })),
    ).toEqual([]);
  });
}
