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

  it("navigates to the buy route by default", async () => {
    const user = userEvent.setup();
    renderSearch();

    await user.click(screen.getByRole("button", { name: "Tìm kiếm" }));

    expect(push).toHaveBeenCalledWith("/buy");
  });

  it("navigates to rent with the selected property type", async () => {
    const user = userEvent.setup();
    renderSearch();

    await user.selectOptions(screen.getByLabelText("Mua hoặc thuê"), "rent");
    await user.selectOptions(screen.getByLabelText("Loại BĐS"), "villa");
    await user.click(screen.getByRole("button", { name: "Tìm kiếm" }));

    expect(push).toHaveBeenCalledWith("/rent?types=villa");
  });

  it("omits the property type when any type is selected", async () => {
    const user = userEvent.setup();
    renderSearch();

    await user.selectOptions(screen.getByLabelText("Loại BĐS"), "apartment");
    await user.selectOptions(screen.getByLabelText("Loại BĐS"), "");
    await user.click(screen.getByRole("button", { name: "Tìm kiếm" }));

    expect(push).toHaveBeenCalledWith("/buy");
  });

  it("renders the English copy", () => {
    renderSearch("en");

    expect(screen.getByLabelText("Buy or rent")).toBeInTheDocument();
    expect(screen.getByLabelText("Property type")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Search" })).toBeInTheDocument();
  });
});
