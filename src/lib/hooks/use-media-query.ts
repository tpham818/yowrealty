"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Tracks a CSS media query. Server and pre-hydration renders return
 * `defaultValue`, which keeps markup deterministic.
 */
export function useMediaQuery(query: string, defaultValue = false): boolean {
  const subscribe = useCallback(
    (callback: () => void) => {
      if (typeof window === "undefined" || !window.matchMedia) {
        return () => {};
      }

      const media = window.matchMedia(query);
      media.addEventListener("change", callback);

      return () => media.removeEventListener("change", callback);
    },
    [query],
  );

  const getSnapshot = useCallback(() => {
    return typeof window !== "undefined" &&
      typeof window.matchMedia === "function"
      ? window.matchMedia(query).matches
      : defaultValue;
  }, [defaultValue, query]);

  return useSyncExternalStore(subscribe, getSnapshot, () => defaultValue);
}
