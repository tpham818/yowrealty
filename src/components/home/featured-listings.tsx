import { ArrowRightIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { ListingCard } from "@/components/listings/listing-card";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import {
  getFeaturedOrNewestListingsCached,
  getListingsNow,
} from "@/lib/listings/queries";

const FEATURED_LIMIT = 4;

export async function HomeFeaturedListings({ locale }: { locale: Locale }) {
  const [t, listings, now] = await Promise.all([
    getTranslations({ locale, namespace: "home.featured" }),
    getFeaturedOrNewestListingsCached(FEATURED_LIMIT),
    getListingsNow(),
  ]);

  if (listings.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="featured-heading" className="bg-background">
      <div className="mx-auto w-full max-w-page px-4 pt-8 pb-12 sm:px-6 lg:px-8 lg:pt-10 lg:pb-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2
            id="featured-heading"
            className="font-display text-title font-semibold text-ink sm:text-4xl"
          >
            {t("title")}
          </h2>

          <Link
            href="/buy"
            className="inline-flex items-center gap-1.5 rounded-sm text-sm font-semibold text-ink underline decoration-highlight decoration-2 underline-offset-4 transition-colors hover:text-highlight focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            {t("viewAll")}
            <ArrowRightIcon aria-hidden="true" className="size-4" />
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
          {listings.map((listing) => (
            <ListingCard
              key={listing.id}
              listing={listing}
              locale={locale}
              variant="grid"
              now={now}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
