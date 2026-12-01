import {
  AppWindowIcon,
  ArrowUpDownIcon,
  BathIcon,
  Building2Icon,
  CarIcon,
  DropletsIcon,
  DumbbellIcon,
  FenceIcon,
  MountainIcon,
  ShieldCheckIcon,
  SofaIcon,
  SunIcon,
  WavesIcon,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";

import type { Locale } from "@/i18n/routing";
import {
  AMENITY_LABELS,
  UNIT_FEATURE_HINTS,
  UNIT_FEATURE_LABELS,
  VIEW_LABELS,
} from "@/lib/data/taxonomy";
import type { Amenity, Listing, UnitFeature, ViewId } from "@/types/listing";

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

const UNIT_FEATURE_ICONS: Record<UnitFeature, LucideIcon> = {
  balcony: FenceIcon,
  windows: AppWindowIcon,
  western_bathroom: BathIcon,
};

export interface ListingFeaturesProps {
  listing: Listing;
  locale: Locale;
  /** Unit-only features shown on a unit page. */
  unitFeatures?: UnitFeature[];
}

/** Unit features, amenities and views as outlined chips. */
export function ListingFeatures({
  listing,
  locale,
  unitFeatures = [],
}: ListingFeaturesProps) {
  const t = useTranslations("listing.detail");

  if (
    listing.amenities.length === 0 &&
    listing.views.length === 0 &&
    unitFeatures.length === 0
  ) {
    return null;
  }

  return (
    <div className="space-y-6">
      {unitFeatures.length > 0 ? (
        <section
          aria-labelledby="listing-unit-features-heading"
          className="space-y-3"
        >
          <h2
            id="listing-unit-features-heading"
            className="font-display text-xl font-semibold text-ink"
          >
            {t("unitFeatures")}
          </h2>

          <ul className="flex flex-wrap gap-2">
            {unitFeatures.map((feature) => {
              const Icon = UNIT_FEATURE_ICONS[feature];

              return (
                <li
                  key={feature}
                  title={UNIT_FEATURE_HINTS[feature][locale]}
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-sm text-ink"
                >
                  <Icon
                    aria-hidden="true"
                    className="size-4 text-muted-foreground"
                  />
                  {UNIT_FEATURE_LABELS[feature][locale]}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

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
