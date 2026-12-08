import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";

import { ALL_LISTINGS } from "@/lib/data/listings";
import type { Listing } from "@/types/listing";

import enMessages from "@/messages/en.json";
import viMessages from "@/messages/vi.json";

import { ListingTrustPanel } from "./listing-trust-panel";

const MESSAGES = { vi: viMessages, en: enMessages } as const;

function listingWithTrust(trust: NonNullable<Listing["trust"]>): Listing {
  const listing = ALL_LISTINGS.find(
    (candidate) => candidate.slug === "son-tra-villa-my-khe-01",
  );

  if (!listing) {
    throw new Error("Missing fixture son-tra-villa-my-khe-01");
  }

  return { ...listing, trust };
}

function renderPanel(listing: Listing, locale: "vi" | "en") {
  return render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>
      <ListingTrustPanel listing={listing} locale={locale} />
    </NextIntlClientProvider>,
  );
}

describe("ListingTrustPanel", () => {
  it("shows the status heading, posted date and warning chips", () => {
    renderPanel(
      listingWithTrust({
        availabilityScore: 0.2,
        daysSincePosted: 9,
        lastPostedAt: "2026-11-21T00:00:00.000Z",
        fakeness: "orange",
        unavailableReports: 2,
        unavailableWarning: "orange",
      }),
      "vi",
    );

    expect(
      screen.getByRole("heading", { name: "Tình trạng tin đăng" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Đăng 9 ngày trước")).toBeInTheDocument();
    expect(screen.getByText("21/11/2026")).toBeInTheDocument();
    expect(screen.getByText("Bị báo cáo là tin giả")).toBeInTheDocument();
    expect(screen.getByText("2 báo cáo không còn trống")).toBeInTheDocument();
    expect(screen.queryByRole("meter")).not.toBeInTheDocument();
  });

  it("explains how reports are verified", () => {
    renderPanel(
      listingWithTrust({
        availabilityScore: 0.8,
        daysSincePosted: 3,
        lastPostedAt: "2026-11-27T00:00:00.000Z",
        fakeness: "green",
        unavailableReports: 0,
        unavailableWarning: "none",
      }),
      "en",
    );

    expect(
      screen.getByText(/We monitor the Facebook groups/),
    ).toBeInTheDocument();
    expect(screen.queryByText("Likely fake")).not.toBeInTheDocument();
  });

  it("links the report action with the listing slug", () => {
    renderPanel(
      listingWithTrust({
        availabilityScore: 0.8,
        daysSincePosted: 3,
        lastPostedAt: "2026-11-27T00:00:00.000Z",
        fakeness: "green",
        unavailableReports: 0,
        unavailableWarning: "none",
      }),
      "en",
    );

    expect(
      screen.getByRole("link", { name: "Report this listing" }),
    ).toHaveAttribute("href", "/en/report?listing=son-tra-villa-my-khe-01");
  });

  it("hides the posted line for manual listings without a source post", () => {
    renderPanel(
      listingWithTrust({
        availabilityScore: 0.05,
        daysSincePosted: null,
        lastPostedAt: null,
        fakeness: "green",
        unavailableReports: 0,
        unavailableWarning: "none",
      }),
      "vi",
    );

    expect(
      screen.getByRole("heading", { name: "Tình trạng tin đăng" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/ngày trước/)).not.toBeInTheDocument();
  });
});
