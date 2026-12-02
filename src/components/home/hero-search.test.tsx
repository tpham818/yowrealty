import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Locale } from "@/i18n/routing";
import enMessages from "@/messages/en.json";
import viMessages from "@/messages/vi.json";

import { HeroSearch } from "./hero-search";

const push = vi.hoisted(() => vi.fn());

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push }),
}));

const MESSAGES = { vi: viMessages, en: enMessages } as const;

function renderSearch(locale: Locale = "vi") {
  return render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>
      <HeroSearch />
    </NextIntlClientProvider>,
  );
}

describe("HeroSearch", () => {
  beforeEach(() => {
    push.mockClear();
  });

  it("navigates to the buy route with the encoded query", async () => {
    const user = userEvent.setup();
    renderSearch();

    await user.type(screen.getByRole("searchbox"), "Mỹ Khê");
    await user.click(screen.getByRole("button", { name: "Tìm kiếm" }));

    expect(push).toHaveBeenCalledWith("/buy?q=M%E1%BB%B9+Kh%C3%AA");
  });

  it("switches to rent: updates the placeholder and submit target", async () => {
    const user = userEvent.setup();
    renderSearch();

    expect(screen.getByRole("searchbox")).toHaveAttribute(
      "placeholder",
      "Địa điểm, khu vực, từ khóa",
    );

    await user.click(screen.getByRole("button", { name: "Thuê" }));

    const input = screen.getByRole("searchbox");

    expect(input).toHaveAttribute(
      "placeholder",
      "Địa điểm, khu vực, từ khóa cho thuê",
    );

    await user.type(input, "biển");
    await user.click(screen.getByRole("button", { name: "Tìm kiếm" }));

    expect(push).toHaveBeenCalledWith("/rent?q=bi%E1%BB%83n");
  });

  it("navigates to the unfiltered route when the query is empty", async () => {
    const user = userEvent.setup();
    renderSearch();

    await user.click(screen.getByRole("button", { name: "Tìm kiếm" }));

    expect(push).toHaveBeenCalledWith("/buy");
  });

  it("renders the English copy and placeholders", async () => {
    const user = userEvent.setup();
    renderSearch("en");

    const input = screen.getByRole("searchbox");

    expect(input).toHaveAttribute("placeholder", "City, neighborhood, keyword");

    await user.click(screen.getByRole("button", { name: "Rent" }));

    expect(input).toHaveAttribute(
      "placeholder",
      "City, neighborhood, keyword to rent",
    );
  });
});
