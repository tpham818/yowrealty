"use client";

import { useMemo } from "react";
import "maplibre-gl/dist/maplibre-gl.css";

import {
  AttributionControl,
  Map,
  Marker,
  NavigationControl,
} from "react-map-gl/maplibre";

import { ensurePmtilesProtocol } from "@/components/map/protocol";
import { buildMapStyle, getPmtilesUrl } from "@/components/map/style";
import type { Locale } from "@/i18n/routing";

/**
 * Small click-to-place map for the listing editor (YOW-0015).
 *
 * Constrained to the same Da Nang bounds the server validates. Clicks move the
 * marker and feed the lat/lng inputs; the tiles are the self-hosted PMTiles
 * archive, so no external geocoder or API key is involved.
 */
export function LocationPicker({
  lat,
  lng,
  locale,
  label,
  onChange,
}: {
  lat: number;
  lng: number;
  locale: Locale;
  label: string;
  onChange: (lat: number, lng: number) => void;
}) {
  // Register before the first Map render; doing it in an effect can race the
  // style's initial source load and leave a blank canvas.
  ensurePmtilesProtocol();

  const style = useMemo(() => buildMapStyle(getPmtilesUrl(), locale), [locale]);

  return (
    <div
      className="h-64 w-full overflow-hidden rounded-lg border border-border bg-muted"
      aria-label={label}
      role="group"
    >
      <Map
        initialViewState={{ longitude: lng, latitude: lat, zoom: 13.5 }}
        mapStyle={style}
        maxBounds={[107.9, 15.85, 108.45, 16.25]}
        onClick={(event) => onChange(event.lngLat.lat, event.lngLat.lng)}
        cursor="crosshair"
        // Turbopack cannot resolve MapLibre's bundled worker URL under `next
        // dev`; the public map uses the same committed copy.
        workerUrl="/maplibre/maplibre-gl-worker.mjs"
        attributionControl={false}
        renderWorldCopies={false}
        minZoom={9.5}
        maxZoom={18}
        style={{ width: "100%", height: "100%" }}
      >
        <Marker longitude={lng} latitude={lat} color="#E34D48" />
        <NavigationControl position="top-right" showCompass={false} />
        <AttributionControl position="bottom-right" compact />
      </Map>
    </div>
  );
}
