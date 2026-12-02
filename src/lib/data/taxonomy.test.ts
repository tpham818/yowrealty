import { describe, expect, it } from "vitest";

import { AMENITIES, VIEWS } from "@/lib/filters/schema";

import {
  AMENITY_GROUPS,
  AMENITY_LABELS,
  VIEW_GROUPS,
  VIEW_LABELS,
} from "./taxonomy";

describe("amenity taxonomy", () => {
  it("groups every amenity exactly once", () => {
    const grouped = AMENITY_GROUPS.flatMap((group) => group.amenities);

    expect(grouped.slice().sort()).toEqual([...AMENITIES].sort());
    expect(new Set(grouped).size).toBe(grouped.length);
  });

  it("has a localized label for every amenity", () => {
    expect(Object.keys(AMENITY_LABELS).sort()).toEqual([...AMENITIES].sort());
  });
});

describe("view taxonomy", () => {
  it("groups every view exactly once", () => {
    const grouped = VIEW_GROUPS.flatMap((group) => group.views);

    expect(grouped.slice().sort()).toEqual([...VIEWS].sort());
    expect(new Set(grouped).size).toBe(grouped.length);
  });

  it("has a localized label for every view", () => {
    expect(Object.keys(VIEW_LABELS).sort()).toEqual([...VIEWS].sort());
  });
});
