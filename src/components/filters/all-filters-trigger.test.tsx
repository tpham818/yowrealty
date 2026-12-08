import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";

import enMessages from "@/messages/en.json";
import viMessages from "@/messages/vi.json";
import type { Locale } from "@/i18n/routing";
import type { ListingFilters } from "@/types/listing";

import { AllFiltersTrigger } from "./all-filters-trigger";

const MESSAGES = { vi: viMessages, en: enMessages } as const;

function renderFilters(filters: ListingFilters = {}, locale: Locale = "vi") {
  const onApply = vi.fn();

  render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>
      <AllFiltersTrigger
        count={0}
        locale={locale}
        filters={filters}
        onApply={onApply}
      />
    </NextIntlClientProvider>,
  );

  return { onApply };
}

async function openDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    screen.getByRole("button", { name: /Bộ lọc khác|All filters/ }),
  );

  return screen.findByRole("dialog");
}

describe("AllFiltersTrigger", () => {
  it("keeps draft changes out of Apply until the user confirms", async () => {
    const user = userEvent.setup();
    const { onApply } = renderFilters();
    await openDialog(user);

    expect(screen.getByText("m²")).toBeVisible();
    await user.click(screen.getByRole("checkbox", { name: "Hồ bơi" }));

    expect(onApply).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Áp dụng" }));

    expect(onApply).toHaveBeenCalledWith({
      amenities: ["pool"],
      views: null,
      minArea: null,
      maxArea: null,
      keywords: null,
      hideFake: false,
      hideStale: false,
      hideUnavailableReports: false,
    });
  });

  it("applies the availability report filter", async () => {
    const user = userEvent.setup();
    const { onApply } = renderFilters();
    await openDialog(user);

    await user.click(
      screen.getByRole("checkbox", {
        name: "Ẩn tin bị báo cáo không còn trống",
      }),
    );
    await user.click(screen.getByRole("button", { name: "Áp dụng" }));

    expect(onApply).toHaveBeenCalledWith({
      amenities: null,
      views: null,
      minArea: null,
      maxArea: null,
      keywords: null,
      hideFake: false,
      hideStale: false,
      hideUnavailableReports: true,
    });
  });

  it("Clear all empties only the four modal groups", async () => {
    const user = userEvent.setup();
    const { onApply } = renderFilters({
      q: "my khe",
      minPrice: 1_000_000_000,
      beds: 2,
      types: ["villa"],
      amenities: ["pool"],
      views: ["sea"],
      minArea: 60,
      maxArea: 120,
      keywords: "sun",
    });
    await openDialog(user);

    await user.click(screen.getByRole("button", { name: "Xóa tất cả" }));
    await user.click(screen.getByRole("button", { name: "Áp dụng" }));

    expect(onApply).toHaveBeenCalledWith({
      amenities: null,
      views: null,
      minArea: null,
      maxArea: null,
      keywords: null,
      hideFake: false,
      hideStale: false,
      hideUnavailableReports: false,
    });
  });

  it("converts sqft, swaps inverted bounds and trims keywords", async () => {
    const user = userEvent.setup();
    const { onApply } = renderFilters({ minArea: 60, maxArea: 120 }, "en");
    await openDialog(user);

    expect(screen.getByText("sqft")).toBeVisible();
    expect(screen.getByLabelText("Min")).toHaveValue("646");
    expect(screen.getByLabelText("Max")).toHaveValue("1292");

    await user.clear(screen.getByLabelText("Min"));
    await user.type(screen.getByLabelText("Min"), "2000");
    await user.clear(screen.getByLabelText("Max"));
    await user.type(screen.getByLabelText("Max"), "1000");
    await user.type(
      screen.getByPlaceholderText("e.g. My Khe, pool, near the beach"),
      "  sun symphony  ",
    );
    await user.click(screen.getByRole("button", { name: "Apply" }));

    expect(onApply).toHaveBeenCalledWith({
      amenities: null,
      views: null,
      minArea: 92.9,
      maxArea: 185.81,
      keywords: "sun symphony",
      hideFake: false,
      hideStale: false,
      hideUnavailableReports: false,
    });
  });

  it("accepts a zero minimum area", async () => {
    const user = userEvent.setup();
    const { onApply } = renderFilters({}, "en");
    await openDialog(user);

    await user.type(screen.getByLabelText("Min"), "0");
    await user.type(screen.getByLabelText("Max"), "100");
    await user.click(screen.getByRole("button", { name: "Apply" }));

    expect(onApply).toHaveBeenCalledWith({
      amenities: null,
      views: null,
      minArea: 0,
      maxArea: 9.29,
      keywords: null,
      hideFake: false,
      hideStale: false,
      hideUnavailableReports: false,
    });
    expect(screen.queryByText("Enter a valid area.")).not.toBeInTheDocument();
  });

  it("announces an invalid size and does not apply", async () => {
    const user = userEvent.setup();
    const { onApply } = renderFilters();
    await openDialog(user);

    await user.type(screen.getByLabelText("Tối thiểu"), "abc");
    await user.click(screen.getByRole("button", { name: "Áp dụng" }));

    expect(onApply).not.toHaveBeenCalled();
    expect(screen.getByText("Vui lòng nhập diện tích hợp lệ.")).toBeVisible();
  });

  it("discards changes when closed and reopens from the URL state", async () => {
    const user = userEvent.setup();
    const { onApply } = renderFilters();
    await openDialog(user);

    await user.click(screen.getByRole("checkbox", { name: "Hồ bơi" }));
    await user.keyboard("{Escape}");

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );

    await openDialog(user);

    expect(screen.getByRole("checkbox", { name: "Hồ bơi" })).not.toBeChecked();
    expect(onApply).not.toHaveBeenCalled();
  });
});
