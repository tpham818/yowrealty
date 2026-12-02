"use client";

import type { ReactNode } from "react";
import { NuqsAdapter } from "nuqs/adapters/next/app";

import { canonicalResultsSearchParams } from "@/lib/cache/edge";

/**
 * Client wrapper around the Next nuqs adapter. Sorting every filter update
 * through the same canonicalizer as the edge prevents the proxy from issuing
 * a redirect (and a full document reload) for reordered query parameters.
 */
export function SearchParamsProvider({ children }: { children: ReactNode }) {
  return (
    <NuqsAdapter processUrlSearchParams={canonicalResultsSearchParams}>
      {children}
    </NuqsAdapter>
  );
}
