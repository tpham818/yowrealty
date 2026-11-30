import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ALL_LISTINGS } from "@/lib/data/listings";
import type { Listing } from "@/types/listing";

import enMessages from "@/messages/en.json";
import viMessages from "@/messages/vi.json";

import { ListingMap, type ListingMapProps } from "./listing-map";

vi.mock("./protocol", () => ({
  ensurePmtilesProtocol: vi.fn(),
}));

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

vi.mock("react-map-gl/maplibre", async () => {
  const React = await import("react");

  type MockProps = {
    children?: import("react").ReactNode;
    onLoad?: () => void;
    onError?: (event: { error?: Error; sourceId?: string }) => void;
    onClose?: () => void;
  };

  const MockMap = React.forwardRef<unknown, MockProps>(function MockMap(
    { children, onLoad, onError },
    ref,
  ) {
    React.useImperativeHandle(ref, () => ({
      fitBounds: () => {},
      flyTo: () => {},
      easeTo: () => {},
      getMap: () => ({ setStyle: () => {} }),
    }));

    React.useEffect(() => {
      const shouldError = (globalThis as { __MAP_ERROR__?: boolean })
        .__MAP_ERROR__;

      if (shouldError) {
        onError?.({
          error: new Error("Failed to fetch tiles"),
          sourceId: "protomaps",
        });
      } else {
        onLoad?.();
      }
      // Run once on mount; the mock has no real map lifecycle.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return React.createElement("div", { "data-testid": "map" }, children);
  });

  function MockMarker({ children }: MockProps) {
    return React.createElement("div", { "data-testid": "marker" }, children);
  }

  function MockPopup({ children, onClose }: MockProps) {
    return React.createElement(
      "div",
      { role: "dialog" },
      children,
      React.createElement(
        "button",
        { type: "button", onClick: onClose },
        "close popup",
      ),
    );
  }

  function MockControl() {
    return null;
  }

  return {
    default: MockMap,
    Marker: MockMarker,
    Popup: MockPopup,
    NavigationControl: MockControl,
    ScaleControl: MockControl,
    AttributionControl: MockControl,
  };
});

const MESSAGES = { vi: viMessages, en: enMessages } as const;

function findBySlug(slug: string): Listing {
  const listing = ALL_LISTINGS.find((candidate) => candidate.slug === slug);

  if (!listing) {
    throw new Error(`Missing fixture ${slug}`);
  }

  return listing;
}

function renderMap(
  listings: readonly Listing[],
  overrides: Partial<ListingMapProps> = {},
) {
  const props: ListingMapProps = {
    listings,
    locale: "vi",
    resultKey: listings
      .map((listing) => listing.id)
      .sort()
      .join("|"),
    resultCount: listings.length,
    selectedListingId: null,
    hoveredListingId: null,
    onHoverChange: vi.fn(),
    onSelect: vi.fn(),
    ...overrides,
  };

  render(
    <NextIntlClientProvider
      locale={props.locale}
      messages={MESSAGES[props.locale]}
    >
      <ListingMap {...props} />
    </NextIntlClientProvider>,
  );

  return props;
}

afterEach(() => {
  delete (globalThis as { __MAP_ERROR__?: boolean }).__MAP_ERROR__;
  vi.restoreAllMocks();
});

describe("ListingMap", () => {
  it("renders one price marker per filtered listing", async () => {
    const listings = ALL_LISTINGS.slice(0, 3);

    renderMap(listings);

    expect(await screen.findByTestId("map")).toBeInTheDocument();
    expect(screen.getAllByTestId("marker")).toHaveLength(3);
  });

  it("calls onSelect when a marker is activated", async () => {
    const user = userEvent.setup();
    const listing = findBySlug("son-tra-villa-my-khe-01");
    const { onSelect } = renderMap([listing]);

    await user.click(screen.getByRole("button", { name: /18,5 tỷ/ }));

    expect(onSelect).toHaveBeenCalledWith(listing.id);
  });

  it("opens a compact popup with a details link for the selected listing", () => {
    const listing = findBySlug("son-tra-villa-my-khe-01");

    renderMap([listing], { selectedListingId: listing.id });

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Xem chi tiết" })).toHaveAttribute(
      "href",
      `/vi/homes/${listing.slug}`,
    );
  });

  it("shows the fallback panel when the archive cannot load", async () => {
    (globalThis as { __MAP_ERROR__?: boolean }).__MAP_ERROR__ = true;
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    renderMap(ALL_LISTINGS.slice(0, 2));

    expect(
      await screen.findByText("Không tải được bản đồ"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
    expect(screen.getByText("2 bất động sản")).toBeInTheDocument();
    expect(consoleError).toHaveBeenCalledTimes(1);
  });
});
