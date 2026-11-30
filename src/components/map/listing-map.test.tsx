import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getDistrict } from "@/lib/data/districts";
import { ALL_LISTINGS } from "@/lib/data/listings";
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
    closeButton?: boolean;
  };

  const MockMap = React.forwardRef<unknown, MockProps>(function MockMap(
    { children, onLoad, onError },
    ref,
  ) {
    React.useImperativeHandle(ref, () => ({
      fitBounds: mapSpies.fitBounds,
      flyTo: mapSpies.flyTo,
      easeTo: mapSpies.easeTo,
      getMap: () => ({
        setStyle: () => {},
        getContainer: () => ({ clientHeight: 600 }),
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
      }
      // Run once on mount; the mock has no real map lifecycle.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return React.createElement("div", { "data-testid": "map" }, children);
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
    const district = getDistrict(listing.address.district)?.name.vi;
    const address = [
      listing.address.street.vi,
      listing.address.ward.vi,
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
    expect(within(popup).getByRole("link")).toHaveAttribute(
      "href",
      `/vi/homes/${listing.slug}`,
    );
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
