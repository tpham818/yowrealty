"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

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
  // Next restores the previous route on browser Back, including this client
  // subtree. React-map-gl's map instance does not survive that restore cleanly,
  // so bump the key on popstate to give the map a fresh mount.
  const [epoch, setEpoch] = useState(0);
  const [mountEpoch, setMountEpoch] = useState(0);

  useEffect(() => {
    function handlePopState() {
      setEpoch((value) => value + 1);
    }

    window.addEventListener("popstate", handlePopState);

    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    // A restored route mounts this loader again, but the first map instance
    // can come back without its marker tree. Remount once when this path was
    // mounted earlier in the session; the first visit needs no extra mount.
    try {
      const key = `yow:map-mounted:${window.location.pathname}`;

      if (window.sessionStorage.getItem(key)) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time remount after route restoration
        setMountEpoch((value) => value + 1);
      } else {
        window.sessionStorage.setItem(key, "1");
      }
    } catch {
      // Storage can be unavailable in private browsing; the map still mounts.
    }
  }, []);

  return <ListingMap key={`${epoch}-${mountEpoch}`} {...props} />;
}
