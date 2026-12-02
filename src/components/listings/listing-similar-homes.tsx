import { getTranslations } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import {
  getListingsNow,
  getSimilarListingsCached,
} from "@/lib/listings/queries";
import type { Listing } from "@/types/listing";

import { ListingCard } from "./listing-card";

const SIMILAR_LIMIT = 3;

export interface ListingSimilarHomesProps {
  listing: Listing;
  locale: Locale;
  /** Hide a listing that is already the parent context (e.g. a unit page). */
  excludeListingId?: string;
}

/** Up to three same-kind listings, ranked by district and property type. */
export async function ListingSimilarHomes({
  listing,
  locale,
  excludeListingId,
}: ListingSimilarHomesProps) {
  const [t, candidates, now] = await Promise.all([
    getTranslations({ locale, namespace: "listing.detail" }),
    getSimilarListingsCached(listing, SIMILAR_LIMIT),
    getListingsNow(),
  ]);
  const similar = candidates.filter(
    (candidate) => candidate.id !== excludeListingId,
  );

  if (similar.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="listing-similar-heading"
      className="space-y-4 pt-2"
    >
      <h2
        id="listing-similar-heading"
        className="font-display text-2xl font-semibold text-ink"
      >
        {t("similar")}
      </h2>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {similar.map((candidate) => (
          <ListingCard
            key={candidate.id}
            listing={candidate}
            locale={locale}
            variant="grid"
            now={now}
          />
        ))}
      </div>
    </section>
  );
}
