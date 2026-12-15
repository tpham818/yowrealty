import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * Client islands hydrate after their server markup is visible, so a click that
 * lands too early is silently lost. Retry until the popover actually opens,
 * checking `aria-expanded` so a retry never toggles an open popover closed.
 */
async function openPopover(page: Page, trigger: Locator, content: Locator) {
  await expect(async () => {
    if ((await trigger.getAttribute("aria-expanded")) !== "true") {
      await trigger.click();
    }

    await expect(content).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 10_000 });
}

test.describe("public smoke", () => {
  test("home loads in Vietnamese and buy search navigates", async ({
    page,
  }) => {
    await page.goto("/vi");

    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Tìm ngôi nhà của bạn tại Đà Nẵng",
    );

    await page
      .getByRole("combobox", { name: "Mua hoặc thuê" })
      .selectOption({ label: "Mua" });
    await page
      .getByRole("combobox", { name: "Loại BĐS" })
      .selectOption({ label: "Căn hộ" });
    await page.getByRole("button", { name: "Tìm kiếm" }).click();

    await expect(page).toHaveURL(/\/vi\/buy\?types=apartment$/);
    await expect(
      page.getByRole("heading", { name: "Mua nhà tại Đà Nẵng" }),
    ).toBeVisible({ timeout: 15_000 });
  });

  test("language switch keeps the path and query", async ({ page }) => {
    await page.goto("/vi/buy?beds=2");

    await page.getByRole("combobox", { name: "Chọn ngôn ngữ" }).click();
    await page.getByRole("option", { name: "English" }).click();

    await expect(page).toHaveURL(/\/en\/buy\?beds=2$/);
    await expect(
      page.getByRole("heading", { name: "Properties for sale in Da Nang" }),
    ).toBeVisible();
  });

  test("quick filters update the URL, count and results without a full reload", async ({
    page,
  }) => {
    await page.goto("/vi/buy");
    const count = page.locator(
      'section[aria-labelledby="results-heading"] p[aria-live="polite"]',
    );

    await expect(count).toContainText("bất động sản");
    const initialCount = await count.textContent();

    await page.evaluate(() => {
      (window as Window & { __yowSmokeMarker?: string }).__yowSmokeMarker =
        "kept";
    });

    await openPopover(
      page,
      page.getByRole("button", { name: "PN & PT" }),
      page.getByRole("group", { name: "Phòng ngủ" }),
    );
    await page
      .getByRole("group", { name: "Phòng ngủ" })
      .getByRole("button", { name: "2+" })
      .click();
    await expect(page).toHaveURL(/beds=2/);
    await expect.poll(async () => count.textContent()).not.toBe(initialCount);
    const bedsCount = await count.textContent();

    await openPopover(
      page,
      page.getByRole("button", { name: /^Giá/ }),
      page.getByRole("textbox", { name: "Tối thiểu" }),
    );
    await page.getByRole("textbox", { name: "Tối thiểu" }).fill("10000000000");
    await page.getByRole("button", { name: "Áp dụng" }).click();
    await expect(page).toHaveURL(/minPrice=10000000000/);

    await expect.poll(async () => count.textContent()).not.toBe(bedsCount);

    expect(
      await page.evaluate(
        () =>
          (window as Window & { __yowSmokeMarker?: string }).__yowSmokeMarker,
      ),
    ).toBe("kept");
  });

  test("all-filters dialog apply and clear update results", async ({
    page,
  }) => {
    await page.goto("/vi/buy");
    const count = page.locator(
      'section[aria-labelledby="results-heading"] p[aria-live="polite"]',
    );
    const initialCount = await count.textContent();

    await openPopover(
      page,
      page.getByRole("button", { name: "Bộ lọc khác" }),
      page.getByRole("checkbox", { name: "Hồ bơi", exact: true }),
    );
    await page.getByRole("checkbox", { name: "Hồ bơi", exact: true }).click();
    await page.getByRole("button", { name: "Áp dụng" }).click();

    await expect(page).toHaveURL(/amenities=pool/);
    await expect.poll(async () => count.textContent()).not.toBe(initialCount);

    await openPopover(
      page,
      page.getByRole("button", { name: /Bộ lọc khác/ }),
      page.getByRole("checkbox", { name: "Hồ bơi", exact: true }),
    );
    await page.getByRole("button", { name: "Xóa tất cả" }).click();
    await page.getByRole("button", { name: "Áp dụng" }).click();

    await expect(page).not.toHaveURL(/amenities=pool/);
  });

  test("contact form validates an empty submit", async ({ page }) => {
    await page.goto("/vi/contact");

    await page.getByRole("button", { name: "Gửi tin nhắn" }).click();

    await expect(page.getByText("Vui lòng nhập họ tên.")).toBeVisible();
    await expect(page.getByText("Vui lòng nhập email.")).toBeVisible();
    await expect(
      page.getByText("Vui lòng nhập nội dung tin nhắn."),
    ).toBeVisible();
    await expect(page.getByLabel("Họ và tên")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  test("faq topics, accordion and search work", async ({ page }) => {
    await page.goto("/vi/faq");

    await expect(
      page.getByRole("heading", {
        name: "Câu hỏi thường gặp về bất động sản Đà Nẵng",
      }),
    ).toBeVisible();

    await expect(page.locator("section[id^='phan-']")).toHaveCount(11);
    await expect(page.locator("h3")).toHaveCount(118);

    await page
      .getByRole("link", { name: "Mua nhà & người nước ngoài" })
      .click();
    await expect(page).toHaveURL(/#phan-2$/);

    await page
      .getByText("Người nước ngoài có được mua đất tại Việt Nam không?")
      .click();
    await expect(
      page.getByText("Đất đai tại Việt Nam thuộc sở hữu toàn dân", {
        exact: false,
      }),
    ).toBeVisible();

    await page.getByRole("textbox", { name: "Tìm câu hỏi" }).fill("nuoc ngoai");
    await expect(
      page.getByText("câu hỏi phù hợp", { exact: false }),
    ).toBeVisible();
  });

  test("unknown listing slug shows the localized 404", async ({ page }) => {
    // YOW-0016 accepts the client-hydrated localized 404; the assertion is on
    // the branded UI rather than the streamed status code.
    await page.goto("/vi/homes/does-not-exist");

    await expect(
      page.getByRole("heading", { name: "Không tìm thấy trang" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Về trang chủ" }),
    ).toBeVisible();
  });
});
