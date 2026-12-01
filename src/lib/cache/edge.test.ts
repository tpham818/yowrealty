import { describe, expect, it } from "vitest";

import {
  CACHEABLE_RESULTS_CACHE_CONTROL,
  canonicalResultsPath,
  hasUnboundedResultsQuery,
  isResultsPath,
  resultsEdgeCacheControl,
  UNCACHEABLE_RESULTS_CACHE_CONTROL,
} from "./edge";

function url(path: string): URL {
  return new URL(path, "https://example.com");
}

describe("isResultsPath", () => {
  it("matches locale-prefixed buy and rent routes", () => {
    expect(isResultsPath("/vi/buy")).toBe(true);
    expect(isResultsPath("/en/rent")).toBe(true);
    expect(isResultsPath("/vi/buy/")).toBe(true);
  });

  it("does not match detail, home, or unlocalized redirects", () => {
    expect(isResultsPath("/vi")).toBe(false);
    expect(isResultsPath("/vi/homes/abc")).toBe(false);
    expect(isResultsPath("/buy")).toBe(false);
  });
});

describe("hasUnboundedResultsQuery", () => {
  it("flags free text and opaque cursors", () => {
    expect(hasUnboundedResultsQuery(url("/vi/buy?q=sea").searchParams)).toBe(
      true,
    );
    expect(
      hasUnboundedResultsQuery(url("/vi/buy?keywords=villa").searchParams),
    ).toBe(true);
    expect(
      hasUnboundedResultsQuery(url("/vi/buy?cursor=abc").searchParams),
    ).toBe(true);
    expect(
      hasUnboundedResultsQuery(url("/vi/buy?trail=abc").searchParams),
    ).toBe(true);
  });

  it("allows bounded filter tuples", () => {
    expect(
      hasUnboundedResultsQuery(
        url("/vi/buy?beds=2&minPrice=100&types=house").searchParams,
      ),
    ).toBe(false);
    expect(
      hasUnboundedResultsQuery(url("/vi/buy?utm_source=x").searchParams),
    ).toBe(false);
  });
});

describe("resultsEdgeCacheControl", () => {
  it("caches normalized filter tuples for a minute", () => {
    expect(resultsEdgeCacheControl(url("/vi/buy?beds=2"))).toBe(
      CACHEABLE_RESULTS_CACHE_CONTROL,
    );
    expect(resultsEdgeCacheControl(url("/en/rent"))).toBe(
      CACHEABLE_RESULTS_CACHE_CONTROL,
    );
  });

  it("bypasses the cache for unbounded queries", () => {
    expect(resultsEdgeCacheControl(url("/vi/buy?q=sea"))).toBe(
      UNCACHEABLE_RESULTS_CACHE_CONTROL,
    );
    expect(resultsEdgeCacheControl(url("/vi/buy?cursor=abc"))).toBe(
      UNCACHEABLE_RESULTS_CACHE_CONTROL,
    );
  });

  it("leaves other routes alone", () => {
    expect(resultsEdgeCacheControl(url("/vi/homes/abc"))).toBeNull();
    expect(resultsEdgeCacheControl(url("/vi"))).toBeNull();
  });
});

describe("canonicalResultsPath", () => {
  it("drops unknown parameters and normalizes filter order", () => {
    expect(
      canonicalResultsPath(
        url("/vi/buy?utm_source=newsletter&types=house&beds=2&foo=bar"),
      ),
    ).toBe("/vi/buy?beds=2&types=house");
  });

  it("sorts multi-select values so selection order does not split the cache", () => {
    expect(
      canonicalResultsPath(
        url("/vi/buy?types=villa%2Capartment%2Chouse&amenities=pool%2Cgym"),
      ),
    ).toBe("/vi/buy?types=apartment%2Chouse%2Cvilla&amenities=gym%2Cpool");
  });

  it("drops invalid values and default sort", () => {
    expect(canonicalResultsPath(url("/vi/buy?beds=abc&sort=recommended"))).toBe(
      "/vi/buy",
    );
  });

  it("keeps free-text and pagination parameters while still normalizing", () => {
    expect(
      canonicalResultsPath(url("/vi/rent?trail=abc&q=sea&beds=2&cursor=xyz")),
    ).toBe("/vi/rent?q=sea&beds=2&cursor=xyz&trail=abc");
  });

  it("returns the same path for an already canonical URL", () => {
    expect(canonicalResultsPath(url("/en/buy?beds=2&types=house"))).toBe(
      "/en/buy?beds=2&types=house",
    );
  });

  it("ignores non-results routes", () => {
    expect(canonicalResultsPath(url("/vi/homes/abc?x=1"))).toBeNull();
    expect(canonicalResultsPath(url("/vi?x=1"))).toBeNull();
  });

  it("does not rewrite Next internal RSC requests", () => {
    expect(canonicalResultsPath(url("/vi/buy?beds=2&_rsc=abc"))).toBeNull();
  });
});
