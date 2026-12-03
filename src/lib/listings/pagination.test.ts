import { describe, expect, it } from "vitest";

import {
  currentPageNumber,
  decodeCursor,
  decodeCursorStack,
  encodeCursor,
  encodeCursorStack,
  parsePagination,
  pushCursorTrail,
  type ListingCursor,
} from "./pagination";

const CURSOR: ListingCursor = {
  f: true,
  t: 1_760_000_000_000,
  p: 2_100_000_000,
  x: 18_500_000_000,
  s: "son-tra-villa-my-khe-01",
};

describe("cursor encoding", () => {
  it("round-trips a cursor", () => {
    expect(decodeCursor(encodeCursor(CURSOR))).toEqual(CURSOR);
  });

  it("rejects tampered or partial cursors", () => {
    expect(decodeCursor("not-a-cursor")).toBeNull();
    expect(
      decodeCursor(
        Buffer.from(JSON.stringify({ s: "slug" }), "utf8").toString(
          "base64url",
        ),
      ),
    ).toBeNull();
    expect(decodeCursor("")).toBeNull();
  });

  it("keeps only string entries in a trail", () => {
    const encoded = Buffer.from(
      JSON.stringify(["one", 2, null, "three"]),
      "utf8",
    ).toString("base64url");

    expect(decodeCursorStack(encoded)).toEqual(["one", "three"]);
    expect(decodeCursorStack("garbage")).toEqual([]);
  });

  it("round-trips a cursor stack", () => {
    expect(decodeCursorStack(encodeCursorStack(["a", "b"]))).toEqual([
      "a",
      "b",
    ]);
  });
});

describe("parsePagination", () => {
  it("ignores a malformed cursor while keeping a valid trail", () => {
    const trail = encodeCursorStack(["previous"]);

    expect(parsePagination({ cursor: "nope", trail })).toEqual({
      cursor: null,
      trail: ["previous"],
    });
  });

  it("reads the first value when a param repeats", () => {
    const cursor = encodeCursor(CURSOR);

    expect(parsePagination({ cursor: [cursor, "other"] }).cursor).toEqual(
      CURSOR,
    );
  });
});

describe("pushCursorTrail", () => {
  it("does not push the first page", () => {
    expect(pushCursorTrail([], null)).toEqual([]);
  });

  it("appends the current cursor", () => {
    expect(pushCursorTrail(["a"], "b")).toEqual(["a", "b"]);
  });
});

describe("currentPageNumber", () => {
  it("is page 1 without a cursor or trail", () => {
    expect(currentPageNumber([], null)).toBe(1);
  });

  it("counts page 2 even though its trail is still empty", () => {
    expect(currentPageNumber([], "cursor-1")).toBe(2);
  });

  it("counts pages after the second from the trail plus the current cursor", () => {
    expect(currentPageNumber(["cursor-1"], "cursor-2")).toBe(3);
    expect(currentPageNumber(["cursor-1", "cursor-2"], "cursor-3")).toBe(4);
  });
});
