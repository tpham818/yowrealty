import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { ALL_LISTINGS } from "@/lib/data/listings";
import type { BuildingListing } from "@/types/listing";

import enMessages from "@/messages/en.json";
import viMessages from "@/messages/vi.json";

import { ListingUnits } from "./listing-units";

// See listing-card.test.tsx: next-intl's navigation entry point does not resolve
// under Vitest, so stand in a minimal locale-aware Link.
vi.mock("@/i18n/navigation", async () => {
  const React = await import("react");
  const { useLocale } = await import("next-intl");

  function MockLink({
    href,
    children,
    ...props
  }: {
    href: string;
    children?: ReactNode;
  } & AnchorHTMLAttributes<HTMLAnchorElement>) {
    const locale = useLocale();

    return React.createElement(
      "a",
      { ...props, href: `/${locale}${href}` },
      children,
    );
  }

  return { Link: MockLink };
});

const MESSAGES = { vi: viMessages, en: enMessages } as const;

function findBuilding(slug: string): BuildingListing {
  const listing = ALL_LISTINGS.find((candidate) => candidate.slug === slug);

  if (!listing || listing.listingType !== "building") {
    throw new Error(`Missing building fixture ${slug}`);
  }

  return listing;
}

function getFirstUnit(listing: BuildingListing) {
  const unit = listing.units[0];

  if (!unit) {
    throw new Error(`Building ${listing.slug} has no units`);
  }

  return unit;
}

function renderUnits(listing: BuildingListing, locale: "vi" | "en") {
  return render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>
      <ListingUnits listing={listing} locale={locale} />
    </NextIntlClientProvider>,
  );
}

describe("ListingUnits", () => {
  it("groups available units by floor and opens the first floor", () => {
    const listing = findBuilding("son-tra-azura-da-nang-03");
    renderUnits(listing, "vi");

    expect(
      screen.getByRole("heading", { name: "Giá và tình trạng" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Tầng 8")).toBeInTheDocument();
    expect(screen.getByText("Tầng 9")).toBeInTheDocument();

    const firstUnit = getFirstUnit(listing);
    const firstRow = screen.getByText(firstUnit.name).closest("tr");

    if (!firstRow) {
      throw new Error("First unit row is missing");
    }

    expect(within(firstRow).getByText("45 m²")).toBeInTheDocument();
    expect(within(firstRow).getByText("2,1 tỷ")).toBeInTheDocument();
    expect(
      within(firstRow).getByRole("link", { name: firstUnit.name }),
    ).toHaveAttribute(
      "href",
      `/vi/homes/${listing.slug}/units/${firstUnit.id}`,
    );
    expect(
      screen.getByText("Giá và tình trạng có thể thay đổi"),
    ).toBeInTheDocument();
  });

  it("converts areas and prices for English", () => {
    const listing = findBuilding("son-tra-azura-da-nang-03");
    renderUnits(listing, "en");

    expect(
      screen.getByRole("heading", { name: "Pricing and availability" }),
    ).toBeInTheDocument();

    const firstUnit = getFirstUnit(listing);
    const firstRow = screen.getByText(firstUnit.name).closest("tr");

    if (!firstRow) {
      throw new Error("First unit row is missing");
    }

    expect(within(firstRow).getByText("484 sqft")).toBeInTheDocument();
    expect(within(firstRow).getByText("$80,769")).toBeInTheDocument();
    expect(
      screen.getByText("Pricing and availability subject to change"),
    ).toBeInTheDocument();
  });

  it("uses one paginated table when floors are sparse", async () => {
    const user = userEvent.setup();
    const listing = findBuilding("son-tra-azura-da-nang-03");
    const base = getFirstUnit(listing);
    const units = Array.from({ length: 15 }, (_, index) => ({
      ...base,
      id: `floor-${index + 1}`,
      name: `U-${index + 1}`,
      floor: index + 1,
    }));

    renderUnits({ ...listing, units }, "en");

    expect(
      screen.getByRole("columnheader", { name: "Floor" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
    expect(screen.getByText("U-1")).toBeInTheDocument();
    expect(screen.getByText("U-10")).toBeInTheDocument();
    expect(screen.queryByText("U-11")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();
    expect(screen.getByText("U-11")).toBeInTheDocument();
    expect(screen.getByText("U-15")).toBeInTheDocument();
    expect(screen.queryByText("U-1")).not.toBeInTheDocument();
  });

  it("paginates floor sections when floors have several units", async () => {
    const user = userEvent.setup();
    const listing = findBuilding("son-tra-azura-da-nang-03");
    const base = getFirstUnit(listing);
    const units = Array.from({ length: 10 }, (_, floorIndex) =>
      Array.from({ length: 4 }, (_, unitIndex) => ({
        ...base,
        id: `floor-${floorIndex + 1}-${unitIndex + 1}`,
        name: `F${floorIndex + 1}-${unitIndex + 1}`,
        floor: floorIndex + 1,
      })),
    ).flat();

    renderUnits({ ...listing, units }, "en");

    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
    expect(screen.getByText("Floor 1")).toBeInTheDocument();
    expect(screen.getByText("Floor 8")).toBeInTheDocument();
    expect(screen.queryByText("Floor 9")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();
    expect(screen.getByText("Floor 9")).toBeInTheDocument();
    expect(screen.getByText("Floor 10")).toBeInTheDocument();
  });

  it("hides units that are no longer available", () => {
    const listing = findBuilding("son-tra-azura-da-nang-03");
    const soldUnit = {
      ...getFirstUnit(listing),
      id: "sold-unit",
      status: "sold" as const,
    };
    const withSold: BuildingListing = {
      ...listing,
      units: [soldUnit, ...listing.units.slice(1)],
    };

    renderUnits(withSold, "en");

    expect(screen.queryByText(soldUnit.name)).not.toBeInTheDocument();
    expect(
      screen.getByText("Showing available units only."),
    ).toBeInTheDocument();
  });
});
