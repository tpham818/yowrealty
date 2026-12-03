import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { ALL_LISTINGS } from "@/lib/data/listings";
import type { Listing, ListingVideo } from "@/types/listing";

import enMessages from "@/messages/en.json";
import viMessages from "@/messages/vi.json";

import { ListingGallery } from "./listing-gallery";

vi.mock("@/components/contact/contact-form", async () => {
  const React = await import("react");

  function MockContactForm() {
    return React.createElement("input", {
      "aria-label": "message",
      name: "name",
    });
  }

  return { ContactForm: MockContactForm };
});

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

function findBySlug(slug: string): Listing {
  const listing = ALL_LISTINGS.find((candidate) => candidate.slug === slug);

  if (!listing) {
    throw new Error(`Missing fixture ${slug}`);
  }

  return listing;
}

const LISTING = findBySlug("son-tra-villa-my-khe-01");

function renderGallery(locale: "vi" | "en") {
  return render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>
      <ListingGallery listing={LISTING} locale={locale} />
    </NextIntlClientProvider>,
  );
}

describe("ListingGallery", () => {
  it("renders the photo mosaic without an image-count badge", () => {
    renderGallery("vi");

    expect(
      screen.getByRole("button", { name: "Xem tất cả 5 ảnh" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("1/5")).not.toBeInTheDocument();
    expect(
      screen.getByAltText(LISTING.images[0]?.alt.vi ?? ""),
    ).toBeInTheDocument();
    expect(
      screen.getByAltText(LISTING.images[4]?.alt.vi ?? ""),
    ).toBeInTheDocument();
  });

  it("opens the photo viewer from See all with listing details and contact", async () => {
    const user = userEvent.setup();
    renderGallery("vi");

    await user.click(screen.getByRole("button", { name: "Xem tất cả 5 ảnh" }));

    const dialog = await screen.findByRole("dialog");

    expect(
      within(dialog).getAllByText(LISTING.title.vi).length,
    ).toBeGreaterThan(0);
    expect(within(dialog).getByText("18,5 tỷ")).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: "Ảnh tiếp theo" }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("link", { name: "Liên hệ" }),
    ).toHaveAttribute("href", `/vi/contact?listing=${LISTING.slug}`);
    expect(
      within(dialog).getByRole("button", { name: "Xem ảnh 5" }),
    ).toBeInTheDocument();
  });

  it("opens the contact form from the photo viewer without leaving it", async () => {
    const user = userEvent.setup();
    renderGallery("vi");

    await user.click(screen.getByRole("button", { name: "Xem tất cả 5 ảnh" }));

    const dialog = await screen.findByRole("dialog");

    await user.click(within(dialog).getByRole("link", { name: "Liên hệ" }));

    expect(
      await screen.findByRole("textbox", { name: "message" }),
    ).toBeInTheDocument();
  });

  it("opens the viewer at the selected mosaic photo", async () => {
    const user = userEvent.setup();
    renderGallery("vi");

    await user.click(screen.getByRole("button", { name: "Xem ảnh 2" }));

    const dialog = await screen.findByRole("dialog");
    const secondImage = LISTING.images[1];

    expect(
      within(dialog).getByAltText(secondImage?.alt.vi ?? ""),
    ).toBeInTheDocument();
  });

  it("groups unit and building photos inside the viewer", async () => {
    const user = userEvent.setup();
    const unitPhotos = LISTING.images.slice(0, 2);
    const buildingPhotos = LISTING.images.slice(2, 4);

    render(
      <NextIntlClientProvider locale="en" messages={MESSAGES.en}>
        <ListingGallery
          listing={{ ...LISTING, images: unitPhotos }}
          locale="en"
          extraImages={buildingPhotos}
          photosLabel="Unit photos"
          extraImagesLabel="Building photos"
        />
      </NextIntlClientProvider>,
    );

    await user.click(screen.getByRole("button", { name: "See all 4 photos" }));

    const dialog = await screen.findByRole("dialog");

    expect(within(dialog).getByText("Unit photos (2)")).toBeInTheDocument();
    expect(within(dialog).getByText("Building photos (2)")).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: "Show photo 3" }),
    ).toBeInTheDocument();
  });

  it("renders videos and no photo mosaic for a video-only listing", async () => {
    const user = userEvent.setup();
    const video: ListingVideo = {
      id: "video-1",
      provider: "r2",
      url: "https://media.example.com/videos/abc-720.mp4",
      posterUrl: "https://media.example.com/listings/abc-1200.avif",
      title: { vi: "Tham quan căn hộ", en: "Apartment tour" },
      durationSeconds: 72,
      width: 1280,
      height: 720,
    };

    render(
      <NextIntlClientProvider locale="vi" messages={MESSAGES.vi}>
        <ListingGallery
          listing={{ ...LISTING, images: [], videos: [video] }}
          locale="vi"
        />
      </NextIntlClientProvider>,
    );

    expect(screen.getByText("Video")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Xem tất cả/ }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("1:12")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Xem video: Tham quan căn hộ" }),
    );

    const dialog = await screen.findByRole("dialog");
    const player = dialog.querySelector("video");

    expect(player).not.toBeNull();
    expect(player).toHaveAttribute("poster", video.posterUrl);
    expect(player).toHaveAttribute("controls");
  });

  it("renders nothing when the listing has no photos", () => {
    const listingWithoutPhotos: Listing = { ...LISTING, images: [] };

    const { container } = render(
      <NextIntlClientProvider locale="vi" messages={MESSAGES.vi}>
        <ListingGallery listing={listingWithoutPhotos} locale="vi" />
      </NextIntlClientProvider>,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("uses localized photo-viewer labels in English", async () => {
    const user = userEvent.setup();
    renderGallery("en");

    await user.click(screen.getByRole("button", { name: "See all 5 photos" }));

    const dialog = await screen.findByRole("dialog");

    expect(
      within(dialog).getByRole("button", { name: "Back to listing" }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: "Previous photo" }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: "Next photo" }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("link", { name: "Contact" }),
    ).toHaveAttribute("href", `/en/contact?listing=${LISTING.slug}`);
  });
});
