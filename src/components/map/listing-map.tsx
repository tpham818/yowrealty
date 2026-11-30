"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LoaderCircleIcon } from "lucide-react";
import Map, {
  AttributionControl,
  Marker,
  NavigationControl,
  Popup,
  ScaleControl,
  type MapRef,
} from "react-map-gl/maplibre";
import { useTranslations } from "next-intl";

import { ListingCard } from "@/components/listings/listing-card";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { usePrefersReducedMotion } from "@/lib/hooks/use-prefers-reduced-motion";
import { cn } from "@/lib/utils";
import type { Listing } from "@/types/listing";

import { getMapBounds } from "./bounds";
import { MapFallback } from "./map-fallback";
import { PriceMarker } from "./price-marker";
import { ensurePmtilesProtocol } from "./protocol";
import { buildMapStyle, getPmtilesUrl } from "./style";

const INITIAL_VIEW_STATE = {
  longitude: 108.2022,
  latitude: 16.0544,
  zoom: 11.8,
} as const;

const MAX_BOUNDS: [number, number, number, number] = [
  107.9, 15.85, 108.45, 16.25,
];

type MapStatus = "loading" | "ready" | "error";

export interface ListingMapProps {
  listings: readonly Listing[];
  locale: Locale;
  /** Stable key for the filtered set; changes on filters, not sort/selection. */
  resultKey: string;
  resultCount: number;
  selectedListingId: string | null;
  hoveredListingId: string | null;
  onHoverChange: (id: string | null) => void;
  onSelect: (id: string | null) => void;
  className?: string;
}

function isTileError(event: { error?: Error; sourceId?: string }): boolean {
  const message = event.error?.message?.toLowerCase() ?? "";

  if (/abort/.test(message)) {
    return false;
  }

  const status = (event.error as (Error & { status?: number }) | undefined)
    ?.status;

  return (
    event.sourceId === "protomaps" ||
    status === 404 ||
    /pmtiles|tile|fetch|network|404/.test(message)
  );
}

/**
 * MapLibre + PMTiles map for the results page. This module is only reached
 * through the dynamically imported client wrapper, so home and first paint
 * never download MapLibre.
 */
export function ListingMap({
  listings,
  locale,
  resultKey,
  resultCount,
  selectedListingId,
  hoveredListingId,
  onHoverChange,
  onSelect,
  className,
}: ListingMapProps) {
  const t = useTranslations("filters.map");
  const reducedMotion = usePrefersReducedMotion();
  const mapRef = useRef<MapRef | null>(null);
  const [initialStyle, setInitialStyle] = useState(() =>
    buildMapStyle(getPmtilesUrl(), locale),
  );
  const styleLocaleRef = useRef(locale);
  const [status, setStatus] = useState<MapStatus>("loading");
  const [mapKey, setMapKey] = useState(0);
  const fittedKey = useRef<string | null>(null);
  const focusedId = useRef<string | null>(null);
  const errorLogged = useRef(false);

  ensurePmtilesProtocol();

  const selectedListing = useMemo(
    () => listings.find((listing) => listing.id === selectedListingId),
    [listings, selectedListingId],
  );

  const handleError = useCallback(
    (event: { error?: Error; sourceId?: string }) => {
      if (!isTileError(event)) {
        return;
      }

      if (!errorLogged.current) {
        console.error("Map tiles failed to load", event.error);
        errorLogged.current = true;
      }

      setStatus("error");
    },
    [],
  );

  // A failed tile request can arrive before the style's load event. Once the
  // fallback is showing, a late load must not replace it.
  const handleLoad = useCallback(() => {
    setStatus((current) => (current === "error" ? current : "ready"));
  }, []);

  // Rebuild the style on locale changes, preserving the camera. DOM markers
  // and the popup survive setStyle.
  useEffect(() => {
    if (status === "error" || styleLocaleRef.current === locale) {
      return;
    }

    const map = mapRef.current?.getMap();

    if (!map) {
      return;
    }

    styleLocaleRef.current = locale;
    map.setStyle(buildMapStyle(getPmtilesUrl(), locale));
  }, [locale, status]);

  // Fit the filtered results. resultKey excludes sort order and selection, so
  // sorting and clicking a card never move the camera.
  useEffect(() => {
    if (status !== "ready" || fittedKey.current === resultKey) {
      return;
    }

    fittedKey.current = resultKey;

    const bounds = getMapBounds(listings);
    const duration = reducedMotion ? 0 : 500;

    if (!bounds) {
      return;
    }

    if (listings.length === 1) {
      const listing = listings[0];

      if (listing) {
        mapRef.current?.flyTo({
          center: [listing.coords.lng, listing.coords.lat],
          zoom: 14,
          duration,
        });
      }
      return;
    }

    mapRef.current?.fitBounds(bounds, {
      padding: 64,
      maxZoom: 14,
      duration,
    });
  }, [listings, reducedMotion, resultKey, status]);

  // Bring a hovered/selected listing into view without changing zoom.
  useEffect(() => {
    const id = selectedListingId ?? hoveredListingId;

    if (status !== "ready") {
      return;
    }

    if (!id) {
      focusedId.current = null;
      return;
    }

    if (focusedId.current === id) {
      return;
    }

    const listing = listings.find((candidate) => candidate.id === id);

    if (!listing) {
      return;
    }

    focusedId.current = id;
    mapRef.current?.easeTo({
      center: [listing.coords.lng, listing.coords.lat],
      duration: reducedMotion ? 0 : 300,
    });
  }, [hoveredListingId, listings, reducedMotion, selectedListingId, status]);

  // Esc closes the popup without trapping focus.
  useEffect(() => {
    if (!selectedListingId) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onSelect(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onSelect, selectedListingId]);

  function retry() {
    errorLogged.current = false;
    fittedKey.current = null;
    focusedId.current = null;
    // A retry may follow a locale change while the fallback was visible, so
    // rebuild the initial style for the current locale.
    styleLocaleRef.current = locale;
    setInitialStyle(buildMapStyle(getPmtilesUrl(), locale));
    setStatus("loading");
    setMapKey((key) => key + 1);
  }

  return (
    <div
      role="region"
      aria-label={t("title")}
      className={cn(
        "relative h-full w-full overflow-hidden bg-muted",
        className,
      )}
    >
      {status === "error" ? (
        <MapFallback resultCount={resultCount} onRetry={retry} />
      ) : (
        <>
          <Map
            key={mapKey}
            ref={mapRef}
            mapStyle={initialStyle}
            styleDiffing={false}
            reuseMaps
            initialViewState={INITIAL_VIEW_STATE}
            maxBounds={MAX_BOUNDS}
            minZoom={9.5}
            maxZoom={18}
            maxPitch={0}
            dragRotate={false}
            touchPitch={false}
            renderWorldCopies={false}
            workerUrl="/maplibre/maplibre-gl-worker.mjs"
            attributionControl={false}
            onLoad={handleLoad}
            onError={handleError}
            style={{ width: "100%", height: "100%" }}
          >
            <NavigationControl position="top-right" showCompass={false} />
            <ScaleControl position="bottom-left" />
            <AttributionControl position="bottom-right" compact={false} />

            {listings.map((listing) => {
              const state =
                listing.id === selectedListingId
                  ? "selected"
                  : listing.id === hoveredListingId
                    ? "hovered"
                    : "default";

              return (
                <Marker
                  key={listing.id}
                  longitude={listing.coords.lng}
                  latitude={listing.coords.lat}
                  anchor="bottom"
                >
                  <PriceMarker
                    listing={listing}
                    locale={locale}
                    state={state}
                    onSelect={onSelect}
                    onHoverChange={onHoverChange}
                  />
                </Marker>
              );
            })}

            {selectedListing ? (
              <Popup
                longitude={selectedListing.coords.lng}
                latitude={selectedListing.coords.lat}
                anchor="bottom"
                offset={40}
                maxWidth="280px"
                className="listing-map-popup"
                onClose={() => onSelect(null)}
              >
                <div className="w-[252px]">
                  <ListingCard
                    listing={selectedListing}
                    locale={locale}
                    variant="compact"
                    className="border-0 shadow-none"
                  />
                  <Link
                    href={`/homes/${selectedListing.slug}`}
                    className="mt-1 block border-t border-border px-2 py-2 text-sm font-semibold text-brand hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    {t("popupDetails")}
                  </Link>
                </div>
              </Popup>
            ) : null}
          </Map>

          {status === "loading" ? (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-muted/70">
              <span className="flex items-center gap-2 rounded-full bg-card px-3 py-1.5 text-sm font-medium text-ink shadow-card">
                <LoaderCircleIcon
                  aria-hidden="true"
                  className="size-4 animate-spin motion-reduce:animate-none"
                />
                {t("loading")}
              </span>
            </div>
          ) : null}

          {status === "ready" && listings.length === 0 ? (
            <div className="pointer-events-none absolute inset-x-4 top-4 z-10 mx-auto max-w-sm rounded-xl border border-border bg-card/95 p-4 text-center shadow-card backdrop-blur-sm">
              <p className="font-display text-base font-semibold text-ink">
                {t("emptyTitle")}
              </p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {t("emptyDescription")}
              </p>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
