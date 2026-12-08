import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";

import { fromUsd } from "@/lib/format/money";
import enMessages from "@/messages/en.json";
import viMessages from "@/messages/vi.json";

import { PriceFilter } from "./price-filter";

const MESSAGES = { vi: viMessages, en: enMessages } as const;

function renderPrice(
  locale: "vi" | "en",
  minPrice?: number,
  maxPrice?: number,
  onChange = vi.fn(),
  priceCeiling = locale === "en" ? fromUsd(1_000_000) : 20_000_000_000,
) {
  return render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>
      <PriceFilter
        kind="sale"
        locale={locale}
        minPrice={minPrice}
        maxPrice={maxPrice}
        priceCeiling={priceCeiling}
        onChange={onChange}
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
      screen.getByRole("button", { name: "Price: $76,923 – $192,308" }),
    ).toBeInTheDocument();
  });

  it("uses the plain label when no price is selected", () => {
    renderPrice("vi");

    expect(screen.getByRole("button", { name: "Giá" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Xóa giá" }),
    ).not.toBeInTheDocument();
  });

  it("shows a clean dollar ceiling and a two-thumb slider", async () => {
    const user = userEvent.setup();
    renderPrice("en");

    await user.click(screen.getByRole("button", { name: "Price" }));

    expect(screen.getByText("$0")).toBeInTheDocument();
    expect(screen.getByText("$1,000,000+")).toBeInTheDocument();
    expect(screen.getAllByRole("slider")).toHaveLength(2);
  });

  it("applies typed USD prices as canonical VND", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    renderPrice("en", undefined, undefined, onChange);

    await user.click(screen.getByRole("button", { name: "Price" }));
    await user.type(screen.getByRole("textbox", { name: "Min" }), "100000");
    await user.type(screen.getByRole("textbox", { name: "Max" }), "500000");
    await user.click(screen.getByRole("button", { name: "Apply" }));

    expect(onChange).toHaveBeenCalledWith({
      minPrice: fromUsd(100000),
      maxPrice: fromUsd(500000),
    });
  });

  it("treats an empty max as no upper limit and rejects invalid input", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    renderPrice("en", undefined, undefined, onChange);

    await user.click(screen.getByRole("button", { name: "Price" }));
    await user.type(screen.getByRole("textbox", { name: "Min" }), "100000");
    await user.click(screen.getByRole("button", { name: "Apply" }));

    expect(onChange).toHaveBeenCalledWith({
      minPrice: fromUsd(100000),
      maxPrice: null,
    });

    await user.click(screen.getByRole("button", { name: "Price" }));
    await user.type(screen.getByRole("textbox", { name: "Min" }), "abc");
    await user.click(screen.getByRole("button", { name: "Apply" }));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Enter a valid price.")).toBeInTheDocument();
  });
});
