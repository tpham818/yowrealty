/**
 * Per-tab persistence for the results page. Returning from a listing should
 * restore the map camera and the list scroll position, so browsing state lives
 * in sessionStorage rather than in the URL or React state.
 */

export interface MapCameraState {
  longitude: number;
  latitude: number;
  zoom: number;
}

function getStorage(): Storage | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function readJson(key: string): unknown {
  const storage = getStorage();

  if (!storage) {
    return null;
  }

  try {
    const raw = storage.getItem(key);

    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  const storage = getStorage();

  if (!storage) {
    return;
  }

  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be full or blocked; losing restoration is better than a crash.
  }
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function readMapCamera(key: string): MapCameraState | null {
  const value = readJson(key);

  if (typeof value !== "object" || value === null) {
    return null;
  }

  const { longitude, latitude, zoom } = value as Record<string, unknown>;

  if (
    !isFiniteNumber(longitude) ||
    !isFiniteNumber(latitude) ||
    !isFiniteNumber(zoom)
  ) {
    return null;
  }

  return { longitude, latitude, zoom };
}

export function writeMapCamera(key: string, camera: MapCameraState): void {
  writeJson(key, camera);
}

export function readScrollPosition(key: string): number | null {
  const value = readJson(key);

  return isFiniteNumber(value) && value >= 0 ? value : null;
}

export function writeScrollPosition(key: string, top: number): void {
  writeJson(key, Math.max(0, Math.round(top)));
}
