import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getDistrict } from "@/lib/data/districts";
import { ALL_LISTINGS } from "@/lib/data/listings";
import { toMapListing } from "@/lib/listings/map-listing";
import { readMapCamera } from "@/lib/search/results-state";
import type { Listing } from "@/types/listing";

import enMessages from "@/messages/en.json";
import viMessages from "@/messages/vi.json";

import { ListingMap, type ListingMapProps } from "./listing-map";

vi.mock("./protocol", () => ({
  ensurePmtilesProtocol: vi.fn(),
}));

const mapSpies = vi.hoisted(() => ({
  fitBounds: vi.fn(),
  flyTo: vi.fn(),
  easeTo: vi.fn(),
}));

const NOW = new Date("2026-11-30T12:00:00Z");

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
    onMoveEnd?: () => void;
    onError?: (event: { error?: Error; sourceId?: string }) => void;
    onClose?: () => void;
    closeButton?: boolean;
    initialViewState?: {
      longitude: number;
      latitude: number;
      zoom: number;
    };
  };

  const MockMap = React.forwardRef<unknown, MockProps>(function MockMap(
    { children, onLoad, onMoveEnd, onError, initialViewState },
    ref,
  ) {
    React.useImperativeHandle(ref, () => ({
      fitBounds: mapSpies.fitBounds,
      flyTo: mapSpies.flyTo,
      easeTo: mapSpies.easeTo,
      getMap: () => ({
        setStyle: () => {},
        getContainer: () => ({ clientHeight: 600 }),
        getCenter: () => ({ lng: 108.25, lat: 16.07 }),
        getZoom: () => 13,
      }),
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
        onMoveEnd?.();
      }
      // Run once on mount; the mock has no real map lifecycle.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return React.createElement(
      "div",
      {
        "data-testid": "map",
        "data-longitude": initialViewState?.longitude,
        "data-latitude": initialViewState?.latitude,
        "data-zoom": initialViewState?.zoom,
      },
      children,
    );
  });

  function MockMarker({ children }: MockProps) {
    return React.createElement("div", { "data-testid": "marker" }, children);
  }

  function MockPopup({ children, onClose, closeButton = true }: MockProps) {
    return React.createElement(
      "div",
      { role: "dialog" },
      children,
      closeButton
        ? React.createElement(
            "button",
            { type: "button", onClick: onClose },
            "close popup",
          )
        : null,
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
  const mapListings = listings.map(toMapListing);
  const props: ListingMapProps = {
    listings: mapListings,
    locale: "vi",
    now: NOW,
    resultKey: mapListings
      .map((listing) => listing.id)
      .sort()
      .join("|"),
    resultCount: mapListings.length,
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
  sessionStorage.clear();
  vi.clearAllMocks();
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

  it("does not move the map when a listing is selected", async () => {
    const listing = findBySlug("son-tra-villa-my-khe-01");

    renderMap([listing], { selectedListingId: listing.id });

    // Let the map become ready and run fit-bounds; selection must not pan.
    await waitFor(() => {
      expect(mapSpies.flyTo).toHaveBeenCalled();
    });

    expect(mapSpies.easeTo).not.toHaveBeenCalled();
  });

  it("never pans the map when a marker is hovered", async () => {
    const listing = findBySlug("son-tra-villa-my-khe-01");

    renderMap([listing], { hoveredListingId: listing.id });

    // Let the map become ready and run fit-bounds; hover must not easeTo.
    await waitFor(() => {
      expect(mapSpies.flyTo).toHaveBeenCalled();
    });

    expect(mapSpies.easeTo).not.toHaveBeenCalled();
  });

  it("opens a listing popup with a carousel, address and no extra chrome", async () => {
    const user = userEvent.setup();
    const listing = findBySlug("son-tra-villa-my-khe-01");

    renderMap([listing], { selectedListingId: listing.id });

    const popup = screen.getByRole("dialog");
    const district = getDistrict(listing.address.district)?.name;
    const address = [
      listing.address.street,
      listing.address.ward,
      district,
      "Đà Nẵng",
    ]
      .filter(Boolean)
      .join(", ");

    expect(within(popup).queryByText("Xem chi tiết")).not.toBeInTheDocument();
    expect(within(popup).queryByText(listing.title.vi)).not.toBeInTheDocument();
    expect(within(popup).queryByText("Đang bán")).not.toBeInTheDocument();
    expect(
      within(popup).queryByRole("button", { name: "close popup" }),
    ).not.toBeInTheDocument();
    const links = within(popup).getAllByRole("link");

    expect(links).toHaveLength(2);
    for (const link of links) {
      expect(link).toHaveAttribute("href", `/vi/homes/${listing.slug}`);
    }
    expect(
      within(popup).getByRole("link", { name: listing.title.vi }),
    ).toHaveAttribute("href", `/vi/homes/${listing.slug}`);
    expect(within(popup).getByText(address)).toBeInTheDocument();
    expect(within(popup).getByText("18,5 tỷ")).toBeInTheDocument();
    expect(
      within(popup).queryByText(/18\.500\.000\.000/),
    ).not.toBeInTheDocument();

    const firstAlt = listing.images[0]?.alt.vi;
    const secondAlt = listing.images[1]?.alt.vi ?? firstAlt;

    expect(within(popup).getByAltText(firstAlt ?? "")).toBeInTheDocument();
    expect(
      within(popup).getByRole("button", { name: "Xem ảnh 1" }),
    ).toHaveAttribute("aria-current", "true");

    await user.click(
      within(popup).getByRole("button", { name: "Ảnh tiếp theo" }),
    );

    expect(within(popup).getByAltText(secondAlt ?? "")).toBeInTheDocument();
    expect(
      within(popup).getByRole("button", { name: "Xem ảnh 2" }),
    ).toHaveAttribute("aria-current", "true");
  });

  it("restores a saved camera and skips the initial auto-fit", async () => {
    sessionStorage.setItem(
      "map:restore",
      JSON.stringify({ longitude: 108.3, latitude: 16.1, zoom: 14.2 }),
    );
    const listing = findBySlug("son-tra-villa-my-khe-01");

    renderMap([listing], { persistKey: "map:restore" });

    const map = await screen.findByTestId("map");

    expect(map).toHaveAttribute("data-longitude", "108.3");
    expect(map).toHaveAttribute("data-latitude", "16.1");
    expect(map).toHaveAttribute("data-zoom", "14.2");
    expect(mapSpies.flyTo).not.toHaveBeenCalled();
  });

  it("persists the camera after the map moves", async () => {
    const listing = findBySlug("son-tra-villa-my-khe-01");

    renderMap([listing], { persistKey: "map:write" });

    await waitFor(() => {
      expect(readMapCamera("map:write")).toEqual({
        longitude: 108.25,
        latitude: 16.07,
        zoom: 13,
      });
    });
  });

  it("renders a simple marker without a price or popup in preview mode", async () => {
    const listing = findBySlug("son-tra-villa-my-khe-01");

    renderMap([listing], {
      readOnly: true,
      selectedListingId: listing.id,
    });

    expect(
      await screen.findByRole("img", { name: listing.title.vi }),
    ).toBeInTheDocument();
    expect(screen.queryByText("18,5 tỷ")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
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
