"use client";

import dynamic from "next/dynamic";

import "maplibre-gl/dist/maplibre-gl.css";

import type { ListingMapProps } from "./listing-map";
import { MapSkeleton } from "./map-skeleton";

const ListingMap = dynamic(
  () => import("./listing-map").then((module) => module.ListingMap),
  {
    ssr: false,
    loading: () => <MapSkeleton />,
  },
);

/**
 * Client-only boundary for the map. Import this from client components; the
 * MapLibre bundle stays out of the home page and the initial results HTML.
 */
export function ListingMapLoader(props: ListingMapProps) {
  return <ListingMap {...props} />;
}
