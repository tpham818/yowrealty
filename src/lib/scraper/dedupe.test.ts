import { describe, expect, it } from "vitest";

import {
  compareDedupePost,
  dedupePost,
  extractUnitKey,
  type DedupePost,
} from "./dedupe";

const SAME_A = "0000000000000000";
const SAME_B = "0000000000000001";
const OTHER = "ffffffffffffffff";

function post(overrides: Partial<DedupePost> = {}): DedupePost {
  return {
    listingId: null,
    imageHashes: [],
    normalizedStreet: null,
    lat: null,
    lng: null,
    unitKey: null,
    postedAt: new Date("2026-12-01T00:00:00.000Z"),
    ...overrides,
  };
}

describe("dedupe", () => {
  it("links strong image overlap on the same street", () => {
    const result = compareDedupePost(
      post({
        imageHashes: [SAME_A, SAME_B],
        normalizedStreet: "nguyen van linh",
      }),
      post({
        listingId: "listing-1",
        imageHashes: [SAME_A, SAME_B],
        normalizedStreet: "nguyen van linh",
      }),
    );

    expect(result.decision).toBe("link");
    expect(result.score).toBe(1);
  });

  it("reviews strong image overlap at a different location", () => {
    const result = compareDedupePost(
      post({ imageHashes: [SAME_A, SAME_B] }),
      post({ listingId: "listing-1", imageHashes: [SAME_A, SAME_B] }),
    );

    expect(result.decision).toBe("review");
    expect(result.reasons).toContain("images:2");
  });

  it("reviews one shared image on the same street", () => {
    const result = compareDedupePost(
      post({ imageHashes: [SAME_A], normalizedStreet: "ngo thi sy" }),
      post({
        listingId: "listing-1",
        imageHashes: [SAME_A],
        normalizedStreet: "ngo thi sy",
      }),
    );

    expect(result.decision).toBe("review");
  });

  it("reviews same street with no images", () => {
    const result = compareDedupePost(
      post({ normalizedStreet: "ngo thi sy" }),
      post({ listingId: "listing-1", normalizedStreet: "ngo thi sy" }),
    );

    expect(result.decision).toBe("review");
    expect(result.score).toBe(0.3);
  });

  it("does not link unrelated posts", () => {
    expect(
      compareDedupePost(
        post({ imageHashes: [OTHER], normalizedStreet: "a" }),
        post({
          listingId: "listing-1",
          imageHashes: [SAME_A],
          normalizedStreet: "b",
        }),
      ).decision,
    ).toBe("none");
  });

  it("keeps conflicting units in review", () => {
    const result = compareDedupePost(
      post({
        imageHashes: [SAME_A, SAME_B],
        normalizedStreet: "ngo thi sy",
        unitKey: "1203",
      }),
      post({
        listingId: "listing-1",
        imageHashes: [SAME_A, SAME_B],
        normalizedStreet: "ngo thi sy",
        unitKey: "1502",
      }),
    );

    expect(result.decision).toBe("review");
    expect(result.reasons).toContain("unit-conflict");
  });

  it("picks the best candidate", () => {
    const result = dedupePost(
      post({ imageHashes: [SAME_A], normalizedStreet: "ngo thi sy" }),
      [
        post({ listingId: "weak", imageHashes: [SAME_A] }),
        post({
          listingId: "strong",
          imageHashes: [SAME_A],
          normalizedStreet: "ngo thi sy",
        }),
      ],
    );

    expect(result.listingId).toBe("strong");
    expect(result.decision).toBe("review");
  });

  it("extracts unit keys", () => {
    expect(extractUnitKey("Căn 1203, tòa nhà")).toBe("1203");
    expect(extractUnitKey("P. 305")).toBe("305");
    expect(extractUnitKey("2PN, 50m2")).toBeNull();
  });
});
