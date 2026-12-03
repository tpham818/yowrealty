import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";

import type { Locale } from "@/i18n/routing";
import { ALL_LISTINGS } from "@/lib/data/listings";
import { toMapListing } from "@/lib/listings/map-listing";
import type { Listing } from "@/types/listing";

import enMessages from "@/messages/en.json";
import viMessages from "@/messages/vi.json";

import { PriceMarker } from "./price-marker";

const MESSAGES = { vi: viMessages, en: enMessages } as const;

function findBySlug(slug: string): Listing {
  const listing = ALL_LISTINGS.find((candidate) => candidate.slug === slug);

  if (!listing) {
    throw new Error(`Missing fixture ${slug}`);
  }

  return listing;
}

function renderMarker(
  listing: Listing,
  locale: Locale = "vi",
  state: "default" | "hovered" | "selected" = "default",
) {
  const onSelect = vi.fn();
  const onHoverChange = vi.fn();

  render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>
      <PriceMarker
        listing={toMapListing(listing)}
        locale={locale}
        state={state}
        onSelect={onSelect}
        onHoverChange={onHoverChange}
      />
    </NextIntlClientProvider>,
  );

  return { onSelect, onHoverChange };
}

describe("PriceMarker", () => {
  it("shows the short price and a descriptive accessible label", () => {
    const listing = findBySlug("son-tra-villa-my-khe-01");

    renderMarker(listing);

    const marker = screen.getByRole("button", {
      name: `Villa 4 phòng ngủ cách biển Mỹ Khê 2 phút — 18,5 tỷ (Đang bán)`,
    });

    expect(marker).toHaveTextContent("18,5 tỷ");
    expect(marker).toHaveAttribute("data-marker-state", "default");
  });

  it("prefixes building markers with the localized From label", () => {
    renderMarker(findBySlug("son-tra-azura-da-nang-03"), "vi", "hovered");

    const marker = screen.getByRole("button", { name: /2,1 tỷ/ });

    expect(marker).toHaveTextContent("Từ 2,1 tỷ");
    expect(marker).toHaveAttribute("data-marker-state", "hovered");
  });

  it("formats English marker prices and mode", () => {
    const listing = findBySlug("son-tra-villa-my-khe-01");

    renderMarker(listing, "en");

    expect(
      screen.getByRole("button", { name: /— \$712K \(For sale\)/ }),
    ).toBeInTheDocument();
  });

  it("selects the listing and reports hover from pointer and focus", async () => {
    const user = userEvent.setup();
    const listing = findBySlug("son-tra-villa-my-khe-01");
    const { onHoverChange, onSelect } = renderMarker(listing);
    const marker = screen.getByRole("button", { name: /18,5 tỷ/ });

    await user.hover(marker);
    expect(onHoverChange).toHaveBeenCalledWith(listing.id);

    await user.tab();
    expect(onHoverChange).toHaveBeenCalledWith(listing.id);

    await user.click(marker);
    expect(onSelect).toHaveBeenCalledWith(listing.id);
  });
});
