"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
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

import type { Locale } from "@/i18n/routing";
import { usePrefersReducedMotion } from "@/lib/hooks/use-prefers-reduced-motion";
import { ensureMapListing } from "@/lib/listings/map-listing";
import { readMapCamera, writeMapCamera } from "@/lib/search/results-state";
import { cn } from "@/lib/utils";
import type { MapListing } from "@/types/listing";

import { getMapBounds } from "./bounds";
import { ListingPopup } from "./listing-popup";
import { LocationMarker } from "./location-marker";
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

const MARKER_HEIGHT = 32;

// MapLibre positions the popup relative to the listing coordinate, which is
// also the bottom of the marker bubble. Trim the vertical gap so the tip meets
// the bubble: no offset below it, and the marker height above it.
const POPUP_OFFSET = {
  center: [0, 0] as [number, number],
  top: [0, 0] as [number, number],
  "top-left": [0, 0] as [number, number],
  "top-right": [0, 0] as [number, number],
  bottom: [0, -MARKER_HEIGHT] as [number, number],
  "bottom-left": [0, -MARKER_HEIGHT] as [number, number],
  "bottom-right": [0, -MARKER_HEIGHT] as [number, number],
  left: [MARKER_HEIGHT, -MARKER_HEIGHT / 2] as [number, number],
  right: [-MARKER_HEIGHT, -MARKER_HEIGHT / 2] as [number, number],
};

interface PopupPlacement {
  width: number;
  maxHeight: number;
  anchor: "top" | "bottom";
  offset: [number, number];
}

type MapStatus = "loading" | "ready" | "error";

export interface ListingMapProps {
  listings: readonly MapListing[];
  locale: Locale;
  /** Current date from `getListingsNow()`, used by the popup's newness badge. */
  now: Date;
  /** Stable key for the filtered set; changes on filters, not sort/selection. */
  resultKey: string;
  resultCount: number;
  selectedListingId?: string | null;
  hoveredListingId?: string | null;
  onHoverChange?: (id: string | null) => void;
  onSelect?: (id: string | null) => void;
  /**
   * Detail-page preview: markers are static, no popup, and zoom/pan remain the
   * only interactions. Selection props are ignored.
   */
  readOnly?: boolean;
  /** Restore and persist the camera under this sessionStorage key. */
  persistKey?: string;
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
 * MapLibre + PMTiles map for the results page and the detail-page location
 * preview (`readOnly`). This module is only reached through the dynamically
 * imported client wrapper, so home and first paint never download MapLibre.
 */
export function ListingMap({
  listings,
  locale,
  now,
  resultKey,
  resultCount,
  selectedListingId = null,
  hoveredListingId = null,
  onHoverChange,
  onSelect,
  readOnly = false,
  persistKey,
  className,
}: ListingMapProps) {
  const t = useTranslations("filters.map");
  const reducedMotion = usePrefersReducedMotion();
  const mapRef = useRef<MapRef | null>(null);
  const [initialStyle, setInitialStyle] = useState(() =>
    buildMapStyle(getPmtilesUrl(), locale),
  );
  const styleLocaleRef = useRef(locale);
  const [savedCamera] = useState(() =>
    persistKey ? readMapCamera(persistKey) : null,
  );
  const [initialViewState] = useState(
    () => savedCamera ?? { ...INITIAL_VIEW_STATE },
  );
  const [status, setStatus] = useState<MapStatus>("loading");
  const [mapKey, setMapKey] = useState(0);
  const [mapInstance, setMapInstance] = useState<ReturnType<
    MapRef["getMap"]
  > | null>(null);
  const fittedKey = useRef<string | null>(savedCamera ? resultKey : null);
  const errorLogged = useRef(false);

  ensurePmtilesProtocol();

  // A deploy can briefly hand the client a full-listing payload from an older
  // cache entry; normalize it instead of assuming `summary` always exists.
  const mapListings = useMemo(() => listings.map(ensureMapListing), [listings]);

  const selectedListing = useMemo(
    () =>
      readOnly
        ? undefined
        : mapListings.find((listing) => listing.id === selectedListingId),
    [mapListings, readOnly, selectedListingId],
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
    setMapInstance(mapRef.current?.getMap() ?? null);
  }, []);

  const handleMoveEnd = useCallback(() => {
    if (!persistKey) {
      return;
    }

    const map = mapRef.current?.getMap();

    if (!map) {
      return;
    }

    const center = map.getCenter();

    writeMapCamera(persistKey, {
      longitude: center.lng,
      latitude: center.lat,
      zoom: map.getZoom(),
    });
  }, [persistKey]);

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

    const bounds = getMapBounds(mapListings);
    const duration = reducedMotion ? 0 : 500;

    if (!bounds) {
      return;
    }

    if (mapListings.length === 1) {
      const listing = mapListings[0];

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
  }, [mapListings, reducedMotion, resultKey, status]);

  // Esc closes the popup without trapping focus.
  useEffect(() => {
    if (readOnly || !selectedListingId) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onSelect?.(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onSelect, readOnly, selectedListingId]);

  function retry() {
    errorLogged.current = false;
    fittedKey.current = null;
    // A retry may follow a locale change while the fallback was visible, so
    // rebuild the initial style for the current locale.
    styleLocaleRef.current = locale;
    setInitialStyle(buildMapStyle(getPmtilesUrl(), locale));
    setStatus("loading");
    setMapKey((key) => key + 1);
  }

  let popupPlacement: PopupPlacement | null = null;

  if (!readOnly && selectedListing && status === "ready" && mapInstance) {
    const container = mapInstance.getContainer();
    const mapWidth = container.clientWidth;
    const mapHeight = container.clientHeight;

    if (mapWidth > 0 && mapHeight > 0) {
      const point = mapInstance.project([
        selectedListing.coords.lng,
        selectedListing.coords.lat,
      ]);
      const width = Math.min(360, Math.max(200, mapWidth - 32));
      const spaceAbove = point.y - MARKER_HEIGHT;
      const spaceBelow = mapHeight - point.y;
      const placeAbove = spaceAbove >= spaceBelow;
      const available = Math.max(spaceAbove, spaceBelow) - 12;

      // Clamp horizontally so a marker near either edge still gets a popup
      // that stays inside the map.
      const desiredLeft = point.x - width / 2;
      const maxLeft = Math.max(16, mapWidth - width - 16);
      const left = Math.min(Math.max(desiredLeft, 16), maxLeft);
      const offsetX = Math.round(left - desiredLeft);

      popupPlacement = {
        width,
        maxHeight: Math.max(120, available),
        anchor: placeAbove ? "bottom" : "top",
        offset: placeAbove ? [offsetX, -MARKER_HEIGHT] : [offsetX, 0],
      };
    }
  }

  return (
    <div
      role="region"
      aria-label={t("title")}
      className={cn(
        "relative h-full w-full overflow-hidden bg-muted",
        className,
      )}
      style={
        popupPlacement
          ? ({
              "--listing-popup-width": `${popupPlacement.width}px`,
              "--listing-popup-max-height": `${popupPlacement.maxHeight}px`,
            } as CSSProperties)
          : undefined
      }
    >
      {status === "error" ? (
        <MapFallback
          resultCount={resultCount}
          onRetry={retry}
          variant={readOnly ? "preview" : "results"}
        />
      ) : (
        <>
          {/* Do not set `reuseMaps`. React-map-gl then keeps the Map alive
              across route unmounts, and client-side Back to a listing stalls
              the main thread when the retained map is reattached. */}
          <Map
            key={mapKey}
            ref={mapRef}
            mapStyle={initialStyle}
            styleDiffing={false}
            initialViewState={initialViewState}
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
            onMoveEnd={handleMoveEnd}
            style={{ width: "100%", height: "100%" }}
          >
            <NavigationControl position="top-right" showCompass={false} />
            <ScaleControl position="bottom-left" />
            <AttributionControl position="bottom-right" compact={false} />

            {mapListings.map((listing) => {
              const state =
                !readOnly && listing.id === selectedListingId
                  ? "selected"
                  : !readOnly && listing.id === hoveredListingId
                    ? "hovered"
                    : "default";

              return (
                <Marker
                  key={listing.id}
                  longitude={listing.coords.lng}
                  latitude={listing.coords.lat}
                  anchor={readOnly ? "center" : "bottom"}
                >
                  {readOnly ? (
                    <LocationMarker label={listing.title[locale]} />
                  ) : (
                    <PriceMarker
                      listing={listing}
                      locale={locale}
                      state={state}
                      onSelect={onSelect}
                      onHoverChange={onHoverChange}
                    />
                  )}
                </Marker>
              );
            })}

            {!readOnly && selectedListing ? (
              <Popup
                longitude={selectedListing.coords.lng}
                latitude={selectedListing.coords.lat}
                anchor={popupPlacement?.anchor}
                offset={popupPlacement?.offset ?? POPUP_OFFSET}
                maxWidth={
                  popupPlacement ? `${popupPlacement.width}px` : "360px"
                }
                closeButton={false}
                className="listing-map-popup"
                onClose={() => onSelect?.(null)}
              >
                <ListingPopup
                  key={selectedListing.id}
                  listing={selectedListing}
                  locale={locale}
                  now={now}
                />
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

          {status === "ready" && mapListings.length === 0 ? (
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
