import { render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";

import { ALL_LISTINGS } from "@/lib/data/listings";
import type { BuildingListing } from "@/types/listing";

import enMessages from "@/messages/en.json";
import viMessages from "@/messages/vi.json";

import { ListingFloorPlans } from "./listing-floor-plans";

const MESSAGES = { vi: viMessages, en: enMessages } as const;

function findBuilding(slug: string): BuildingListing {
  const listing = ALL_LISTINGS.find((candidate) => candidate.slug === slug);

  if (!listing || listing.listingType !== "building") {
    throw new Error(`Missing building fixture ${slug}`);
  }

  return listing;
}

function getFirstPlan(listing: BuildingListing) {
  const plan = listing.floorPlans[0];

  if (!plan) {
    throw new Error(`Building ${listing.slug} has no floor plans`);
  }

  return plan;
}

function renderPlans(listing: BuildingListing, locale: "vi" | "en") {
  return render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>
      <ListingFloorPlans listing={listing} locale={locale} />
    </NextIntlClientProvider>,
  );
}

describe("ListingFloorPlans", () => {
  it("renders one row per plan with VI prices, areas and availability", () => {
    const listing = findBuilding("son-tra-azura-da-nang-03");
    renderPlans(listing, "vi");

    expect(
      screen.getByRole("heading", { name: "Giá và tình trạng" }),
    ).toBeInTheDocument();

    const rows = screen.getAllByRole("row");

    // Header row plus one row per floor plan.
    expect(rows).toHaveLength(listing.floorPlans.length + 1);

    const firstPlan = getFirstPlan(listing);
    const firstRow = screen.getByText(firstPlan.name.vi).closest("tr");

    if (!firstRow) {
      throw new Error("First floor-plan row is missing");
    }

    expect(within(firstRow).getByText("45 m²")).toBeInTheDocument();
    expect(within(firstRow).getByText("2,1 tỷ")).toBeInTheDocument();
    expect(within(firstRow).getByText("4")).toBeInTheDocument();
    expect(
      screen.getByText("Giá và tình trạng có thể thay đổi"),
    ).toBeInTheDocument();
  });

  it("converts areas and prices for English", () => {
    const listing = findBuilding("son-tra-azura-da-nang-03");
    renderPlans(listing, "en");

    expect(
      screen.getByRole("heading", { name: "Pricing and availability" }),
    ).toBeInTheDocument();

    const firstPlan = getFirstPlan(listing);
    const firstRow = screen.getByText(firstPlan.name.en).closest("tr");

    if (!firstRow) {
      throw new Error("First floor-plan row is missing");
    }

    expect(within(firstRow).getByText("484 sqft")).toBeInTheDocument();
    expect(within(firstRow).getByText("$81K")).toBeInTheDocument();
    expect(
      screen.getByText("Pricing and availability subject to change"),
    ).toBeInTheDocument();
  });

  it("shows Sold out instead of a count when no units remain", () => {
    const listing = findBuilding("son-tra-azura-da-nang-03");
    const soldOut: BuildingListing = {
      ...listing,
      floorPlans: listing.floorPlans.map((plan, index) =>
        index === 0 ? { ...plan, available: 0 } : plan,
      ),
    };

    renderPlans(soldOut, "en");

    const firstPlan = getFirstPlan(soldOut);
    const firstRow = screen.getByText(firstPlan.name.en).closest("tr");

    if (!firstRow) {
      throw new Error("First floor-plan row is missing");
    }

    expect(within(firstRow).getByText("Sold out")).toBeInTheDocument();
  });
});
