import {
  ArrowUpDownIcon,
  Building2Icon,
  CarIcon,
  DropletsIcon,
  DumbbellIcon,
  MountainIcon,
  ShieldCheckIcon,
  SofaIcon,
  SunIcon,
  WavesIcon,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";

import type { Locale } from "@/i18n/routing";
import { AMENITY_LABELS, VIEW_LABELS } from "@/lib/data/taxonomy";
import type { Amenity, Listing, ViewId } from "@/types/listing";

const AMENITY_ICONS: Record<Amenity, LucideIcon> = {
  pool: WavesIcon,
  gym: DumbbellIcon,
  elevator: ArrowUpDownIcon,
  parking: CarIcon,
  furnished: SofaIcon,
  balcony: SunIcon,
  security: ShieldCheckIcon,
};

const VIEW_ICONS: Record<ViewId, LucideIcon> = {
  sea: WavesIcon,
  river: DropletsIcon,
  city: Building2Icon,
  mountain: MountainIcon,
};

export interface ListingFeaturesProps {
  listing: Listing;
  locale: Locale;
}

/** Amenities and views as outlined chips, hidden when a section is empty. */
export function ListingFeatures({ listing, locale }: ListingFeaturesProps) {
  const t = useTranslations("listing.detail");

  if (listing.amenities.length === 0 && listing.views.length === 0) {
    return null;
  }

  return (
    <div className="space-y-6">
      {listing.amenities.length > 0 ? (
        <section
          aria-labelledby="listing-amenities-heading"
          className="space-y-3"
        >
          <h2
            id="listing-amenities-heading"
            className="font-display text-xl font-semibold text-ink"
          >
            {t("amenities")}
          </h2>

          <ul className="flex flex-wrap gap-2">
            {listing.amenities.map((amenity) => {
              const Icon = AMENITY_ICONS[amenity];

              return (
                <li
                  key={amenity}
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-sm text-ink"
                >
                  <Icon
                    aria-hidden="true"
                    className="size-4 text-muted-foreground"
                  />
                  {AMENITY_LABELS[amenity][locale]}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {listing.views.length > 0 ? (
        <section aria-labelledby="listing-views-heading" className="space-y-3">
          <h2
            id="listing-views-heading"
            className="font-display text-xl font-semibold text-ink"
          >
            {t("views")}
          </h2>

          <ul className="flex flex-wrap gap-2">
            {listing.views.map((view) => {
              const Icon = VIEW_ICONS[view];

              return (
                <li
                  key={view}
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-sm text-ink"
                >
                  <Icon
                    aria-hidden="true"
                    className="size-4 text-muted-foreground"
                  />
                  {VIEW_LABELS[view][locale]}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
