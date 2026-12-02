import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";

import type { Locale } from "@/i18n/routing";
import { ALL_LISTINGS } from "@/lib/data/listings";
import type { BuildingListing, Listing } from "@/types/listing";

import enMessages from "@/messages/en.json";
import viMessages from "@/messages/vi.json";

import { ListingDetailHeader } from "./listing-detail-header";

const MESSAGES = { vi: viMessages, en: enMessages } as const;
const NOW = new Date("2026-11-30T12:00:00Z");

function findBySlug(slug: string): Listing {
  const listing = ALL_LISTINGS.find((candidate) => candidate.slug === slug);

  if (!listing) {
    throw new Error(`Missing fixture ${slug}`);
  }

  return listing;
}

function renderHeader(listing: Listing, locale: Locale = "vi") {
  return render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>
      <ListingDetailHeader listing={listing} locale={locale} now={NOW} />
    </NextIntlClientProvider>,
  );
}

describe("ListingDetailHeader", () => {
  it("links to the project website instead of unit specs for a building", () => {
    const listing = findBySlug("son-tra-azura-da-nang-03") as BuildingListing;

    renderHeader(listing);

    expect(screen.getByRole("link", { name: "Website dự án" })).toHaveAttribute(
      "href",
      listing.websiteUrl,
    );
    expect(screen.queryByText("1–3 PN")).not.toBeInTheDocument();
    expect(screen.queryByText("1–2 PT")).not.toBeInTheDocument();
    expect(screen.queryByText(/m²/)).not.toBeInTheDocument();
    expect(screen.getByText("Căn hộ")).toBeInTheDocument();
  });

  it("omits the website link when a building has no website", () => {
    const listing: BuildingListing = {
      ...(findBySlug("son-tra-azura-da-nang-03") as BuildingListing),
      websiteUrl: undefined,
    };

    renderHeader(listing);

    expect(
      screen.queryByRole("link", { name: "Website dự án" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/m²/)).not.toBeInTheDocument();
  });

  it("still shows bed, bath and area specs for a single home", () => {
    renderHeader(findBySlug("son-tra-villa-my-khe-01"));

    expect(screen.getByText("4 PN")).toBeInTheDocument();
    expect(screen.getByText("3 PT")).toBeInTheDocument();
    expect(screen.getByText("220 m²")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Website dự án" }),
    ).not.toBeInTheDocument();
  });
});
