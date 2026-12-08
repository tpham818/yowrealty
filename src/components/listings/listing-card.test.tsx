import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { ALL_LISTINGS } from "@/lib/data/listings";
import type { Locale } from "@/i18n/routing";
import type { Listing } from "@/types/listing";

import enMessages from "@/messages/en.json";
import viMessages from "@/messages/vi.json";

import { ListingCard } from "./listing-card";

// next-intl's navigation entry point imports `next/navigation` without its
// extension, which Vitest cannot resolve. The card only needs the locale-aware
// href, so stand in a minimal Link that applies the same prefix.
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
const NOW = new Date("2026-11-30T00:00:00Z");

function findBySlug(slug: string): Listing {
  const listing = ALL_LISTINGS.find((candidate) => candidate.slug === slug);

  if (!listing) {
    throw new Error(`Missing fixture ${slug}`);
  }

  return listing;
}

function renderCard(
  listing: Listing,
  locale: Locale,
  variant: "grid" | "list" | "compact" = "grid",
) {
  return render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>
      <ListingCard
        listing={listing}
        locale={locale}
        variant={variant}
        now={NOW}
      />
    </NextIntlClientProvider>,
  );
}

describe("ListingCard", () => {
  it("renders bed, bath and area ranges for a building with an en dash", () => {
    renderCard(findBySlug("son-tra-azura-da-nang-03"), "vi");

    expect(screen.getByText("1–3 PN")).toBeInTheDocument();
    expect(screen.getByText("1–2 PT")).toBeInTheDocument();
    expect(screen.getByText("45–100 m²")).toBeInTheDocument();
  });

  it("shows the units-available badge and the From price prefix for a building", () => {
    renderCard(findBySlug("son-tra-azura-da-nang-03"), "vi");

    expect(screen.getByText("12 căn còn trống")).toBeInTheDocument();
    expect(screen.getByText("Từ 2,1 tỷ")).toBeInTheDocument();
  });

  it("shows the posted age and hides healthy trust warnings", () => {
    const listing = findBySlug("son-tra-villa-my-khe-01");

    renderCard(
      {
        ...listing,
        trust: {
          availabilityScore: 0.8,
          daysSincePosted: 3,
          lastPostedAt: "2026-11-27T00:00:00.000Z",
          fakeness: "green",
          unavailableReports: 0,
          unavailableWarning: "none",
        },
      },
      "vi",
    );

    expect(screen.getByText("Đăng 3 ngày trước")).toBeInTheDocument();
    expect(screen.queryByRole("meter")).not.toBeInTheDocument();
    expect(screen.queryByText("Bị báo cáo là tin giả")).not.toBeInTheDocument();
    expect(screen.queryByText("Có thể đã không còn")).not.toBeInTheDocument();
  });

  it("shows warning chips for fake and unavailable reports", () => {
    const listing = findBySlug("son-tra-villa-my-khe-01");

    renderCard(
      {
        ...listing,
        trust: {
          availabilityScore: 0.45,
          daysSincePosted: 9,
          lastPostedAt: "2026-11-21T00:00:00.000Z",
          fakeness: "orange",
          unavailableReports: 2,
          unavailableWarning: "orange",
        },
      },
      "vi",
    );

    expect(screen.getByText("Đăng 9 ngày trước")).toBeInTheDocument();
    expect(screen.getByText("Bị báo cáo là tin giả")).toBeInTheDocument();
    expect(screen.getByText("2 báo cáo không còn trống")).toBeInTheDocument();
  });

  it("shows the may-be-gone chip for a stale listing with no reports", () => {
    const listing = findBySlug("son-tra-villa-my-khe-01");

    renderCard(
      {
        ...listing,
        trust: {
          availabilityScore: 0.2,
          daysSincePosted: 45,
          lastPostedAt: "2026-10-16T00:00:00.000Z",
          fakeness: "green",
          unavailableReports: 0,
          unavailableWarning: "none",
        },
      },
      "vi",
    );

    expect(screen.getByText("Có thể đã không còn")).toBeInTheDocument();
    expect(screen.getByText("Đăng 6 tuần trước")).toBeInTheDocument();
  });

  it("shows the verified badge for admin-verified listings", () => {
    const listing = findBySlug("son-tra-villa-my-khe-01");

    renderCard(
      {
        ...listing,
        trust: {
          availabilityScore: 0.9,
          daysSincePosted: 3,
          lastPostedAt: "2026-11-27T00:00:00.000Z",
          fakeness: "green",
          unavailableReports: 0,
          unavailableWarning: "none",
          verified: true,
        },
      },
      "vi",
    );

    expect(screen.getByText("Đã xác minh")).toBeInTheDocument();
  });

  it("does not show the sale/rent mode badge", () => {
    renderCard(findBySlug("son-tra-villa-my-khe-01"), "vi");

    expect(screen.queryByText("Đang bán")).not.toBeInTheDocument();
  });

  it("renders single values for a single listing and no From prefix", () => {
    renderCard(findBySlug("son-tra-villa-my-khe-01"), "vi");

    expect(screen.getByText("4 PN")).toBeInTheDocument();
    expect(screen.getByText("3 PT")).toBeInTheDocument();
    expect(screen.getByText("220 m²")).toBeInTheDocument();
    expect(screen.getByText("18,5 tỷ")).toBeInTheDocument();
    expect(screen.queryByText(/Từ /)).not.toBeInTheDocument();
  });

  it("hides bed and bath specs for land", () => {
    renderCard(findBySlug("cam-le-land-vo-chi-cong-10"), "vi");

    expect(screen.getByText("180 m²")).toBeInTheDocument();
    expect(screen.queryByText(/PN/)).not.toBeInTheDocument();
    expect(screen.queryByText(/PT/)).not.toBeInTheDocument();
  });

  it("formats square feet and USD in English", () => {
    renderCard(findBySlug("son-tra-villa-my-khe-01"), "en");

    expect(screen.getByText("2,368 sqft")).toBeInTheDocument();
    expect(screen.getByText("$712K")).toBeInTheDocument();
  });

  it("uses the abbreviated price in the list variant", () => {
    renderCard(findBySlug("son-tra-villa-my-khe-01"), "vi", "list");

    expect(screen.getByText("18,5 tỷ")).toBeInTheDocument();
    expect(screen.queryByText(/18\.500\.000\.000/)).not.toBeInTheDocument();
  });

  it("carousels the photos on a list card and hides the photo-count badge", async () => {
    const user = userEvent.setup();
    const listing = findBySlug("son-tra-villa-my-khe-01");

    renderCard(listing, "vi", "list");

    const firstAlt = listing.images[0]?.alt.vi ?? "";
    const secondAlt = listing.images[1]?.alt.vi ?? firstAlt;

    expect(screen.getByAltText(firstAlt)).toBeInTheDocument();
    expect(
      screen.queryByText(`1/${listing.images.length}`),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Ảnh tiếp theo" }));

    expect(screen.getByAltText(secondAlt)).toBeInTheDocument();
  });

  it("limits card carousels to five photos", () => {
    const listing = findBySlug("son-tra-villa-my-khe-01");
    const image = listing.images[0]!;
    const manyImages = Array.from({ length: 8 }, (_, index) => ({
      ...image,
      url: `https://example.com/photo-${index}.jpg`,
      alt: { vi: `Ảnh ${index + 1}`, en: `Photo ${index + 1}` },
    }));

    renderCard({ ...listing, images: manyImages }, "vi");

    expect(
      screen.getByRole("button", { name: "Xem ảnh 5" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Xem ảnh 6" }),
    ).not.toBeInTheDocument();
  });

  it("appends the localised monthly suffix to rent prices", () => {
    renderCard(findBySlug("rent-son-tra-muong-thanh-ocean-view-01"), "vi");

    expect(screen.getByText("Từ 6 triệu/tháng")).toBeInTheDocument();
  });

  it("links to the locale-prefixed listing page", () => {
    const listing = findBySlug("son-tra-villa-my-khe-01");

    const { unmount } = renderCard(listing, "vi");

    expect(screen.getByRole("link")).toHaveAttribute(
      "href",
      "/vi/homes/son-tra-villa-my-khe-01",
    );

    unmount();
    renderCard(listing, "en");

    expect(screen.getByRole("link")).toHaveAttribute(
      "href",
      "/en/homes/son-tra-villa-my-khe-01",
    );
  });

  it("shows the New badge for listings from the last 14 days", () => {
    renderCard(findBySlug("son-tra-villa-my-khe-01"), "vi");

    expect(screen.getByText("Mới")).toBeInTheDocument();
  });

  it("hides the New badge for older listings", () => {
    renderCard(findBySlug("cam-le-land-vo-chi-cong-10"), "vi");

    expect(screen.queryByText("Mới")).not.toBeInTheDocument();
  });
});
