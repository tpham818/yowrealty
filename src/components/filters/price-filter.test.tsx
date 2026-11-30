import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";

import enMessages from "@/messages/en.json";
import viMessages from "@/messages/vi.json";

import { PriceFilter } from "./price-filter";

const MESSAGES = { vi: viMessages, en: enMessages } as const;

function renderPrice(
  locale: "vi" | "en",
  minPrice?: number,
  maxPrice?: number,
) {
  return render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>
      <PriceFilter
        kind="sale"
        locale={locale}
        minPrice={minPrice}
        maxPrice={maxPrice}
        onChange={vi.fn()}
      />
    </NextIntlClientProvider>,
  );
}

describe("PriceFilter", () => {
  it("reflects the selected range in its trigger label", () => {
    renderPrice("vi", 2_000_000_000, 5_000_000_000);

    expect(
      screen.getByRole("button", { name: "Giá: 2 – 5 tỷ" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Xóa giá" })).toBeInTheDocument();
  });

  it("localizes the range trigger in English", () => {
    renderPrice("en", 2_000_000_000, 5_000_000_000);

    expect(
      screen.getByRole("button", { name: "Price: $77K – $192K" }),
    ).toBeInTheDocument();
  });

  it("uses the plain label when no price is selected", () => {
    renderPrice("vi");

    expect(screen.getByRole("button", { name: "Giá" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Xóa giá" }),
    ).not.toBeInTheDocument();
  });
});
