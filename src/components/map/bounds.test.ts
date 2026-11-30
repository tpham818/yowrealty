import { describe, expect, it } from "vitest";

import { getMapBounds } from "./bounds";

function point(lng: number, lat: number) {
  return { coords: { lng, lat } };
}

describe("getMapBounds", () => {
  it("returns null for no listings", () => {
    expect(getMapBounds([])).toBeNull();
  });

  it("returns a zero-area box for a single listing", () => {
    expect(getMapBounds([point(108.2467, 16.0605)])).toEqual([
      [108.2467, 16.0605],
      [108.2467, 16.0605],
    ]);
  });

  it("wraps every listing in a south-west / north-east box", () => {
    expect(
      getMapBounds([
        point(108.2467, 16.0605),
        point(108.1999, 16.0472),
        point(108.2632, 16.0035),
      ]),
    ).toEqual([
      [108.1999, 16.0035],
      [108.2632, 16.0605],
    ]);
  });
});
