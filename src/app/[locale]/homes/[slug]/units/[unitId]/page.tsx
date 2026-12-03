import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ChevronRightIcon } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { ListingBreadcrumbs } from "@/components/listings/listing-breadcrumbs";
import {
  ListingContactCard,
  ListingMobileContactBar,
} from "@/components/listings/listing-contact-cta";
import { ListingDetailHeader } from "@/components/listings/listing-detail-header";
import { ListingFeatures } from "@/components/listings/listing-features";
import { ListingGallery } from "@/components/listings/listing-gallery";
import { ListingSimilarHomes } from "@/components/listings/listing-similar-homes";
import { ListingMapLoader } from "@/components/map/listing-map-loader";
import { resolveLocale } from "@/i18n/resolve-locale";
import { getDistrict } from "@/lib/data/districts";
import { formatNumber } from "@/lib/format/number";
import { getListingBreadcrumbs } from "@/lib/listings/breadcrumbs";
import { toMapListing } from "@/lib/listings/map-listing";
import { getListingBySlugCached, getListingsNow } from "@/lib/listings/queries";
import {
  buildListingStructuredData,
  serializeJsonLd,
} from "@/lib/seo/listing-json-ld";
import { buildListingMetadata } from "@/lib/seo/listing-metadata";
import type { BuildingListing, SingleListing, Unit } from "@/types/listing";

function unitDescription(unit: Unit): { vi: string; en: string } | null {
  const vi = unit.description?.vi.trim() ?? "";
  const en = unit.description?.en.trim() ?? "";

  if (!vi && !en) {
    return null;
  }

  return { vi: vi || en, en: en || vi };
}

function unitListing(
  building: BuildingListing,
  unit: Unit,
  titles: { vi: string; en: string },
): SingleListing {
  return {
    id: unit.id,
    // Keep the building slug so contact links resolve the parent listing;
    // `urlPath` carries the nested unit route for metadata and JSON-LD.
    slug: building.slug,
    urlPath: `${building.slug}/units/${unit.id}`,
    kind: building.kind,
    listingType: "single",
    propertyType: building.propertyType,
    title: titles,
    description: unitDescription(unit) ?? building.description,
    address: building.address,
    coords: building.coords,
    amenities: building.amenities,
    views: unit.views,
    images: unit.images.length > 0 ? unit.images : building.images,
    listedAt: building.listedAt,
    featured: false,
    priceVnd: unit.priceVnd,
    areaM2: unit.areaM2,
    beds: unit.beds,
    baths: unit.baths,
  };
}

// Unit pages are rendered on demand: a database with no buildings must still
// build, and Cache Components rejects an empty `generateStaticParams`.
export const instant = false;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/homes/[slug]/units/[unitId]">): Promise<Metadata> {
  const { locale: rawLocale, slug, unitId } = await params;
  const locale = resolveLocale(rawLocale);
  const building = await getListingBySlugCached(slug);

  if (!building || building.listingType !== "building") {
    notFound();
  }

  const unit = building.units.find((candidate) => candidate.id === unitId);

  if (!unit) {
    notFound();
  }

  const [detailVi, detailEn] = await Promise.all([
    getTranslations({ locale: "vi", namespace: "listing.detail" }),
    getTranslations({ locale: "en", namespace: "listing.detail" }),
  ]);
  const titles = {
    vi: detailVi("unitTitle", { building: building.title.vi, unit: unit.name }),
    en: detailEn("unitTitle", { building: building.title.en, unit: unit.name }),
  };

  return buildListingMetadata(unitListing(building, unit, titles), locale);
}

export default async function UnitDetailPage({
  params,
}: PageProps<"/[locale]/homes/[slug]/units/[unitId]">) {
  const { locale: rawLocale, slug, unitId } = await params;
  const locale = resolveLocale(rawLocale);
  const building = await getListingBySlugCached(slug);

  if (!building || building.listingType !== "building") {
    notFound();
  }

  const unit = building.units.find((candidate) => candidate.id === unitId);

  if (!unit) {
    notFound();
  }

  const [t, detailT, detailVi, detailEn, now] = await Promise.all([
    getTranslations({ locale, namespace: "listing" }),
    getTranslations({ locale, namespace: "listing.detail" }),
    getTranslations({ locale: "vi", namespace: "listing.detail" }),
    getTranslations({ locale: "en", namespace: "listing.detail" }),
    getListingsNow(),
  ]);
  const titles = {
    vi: detailVi("unitTitle", { building: building.title.vi, unit: unit.name }),
    en: detailEn("unitTitle", { building: building.title.en, unit: unit.name }),
  };
  const listing = unitListing(building, unit, titles);
  const kindLabel = t(
    building.kind === "sale" ? "breadcrumb.sale" : "breadcrumb.rent",
  );
  const breadcrumbs = [
    ...getListingBreadcrumbs(building, locale, kindLabel),
    {
      name: titles[locale],
      href: `/homes/${building.slug}/units/${unit.id}`,
    },
  ];
  const structuredData = buildListingStructuredData(listing, locale, {
    breadcrumbs,
    cityLabel: t("city"),
  });
  const district = getDistrict(building.address.district);
  const statusNotice =
    unit.status === "available"
      ? null
      : detailT("unitStatusNotice", {
          status: detailT(`unitStatuses.${unit.status}`),
        });

  return (
    <>
      {structuredData.map((entry, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(entry) }}
        />
      ))}

      <div className="mx-auto w-full max-w-page px-4 pb-24 sm:px-6 lg:px-8 lg:pb-16">
        <ListingBreadcrumbs items={breadcrumbs} />

        <ListingGallery
          listing={listing}
          locale={locale}
          extraImages={unit.images.length > 0 ? building.images : undefined}
          extraImagesLabel={detailT("buildingPhotos")}
          photosLabel={
            unit.images.length > 0
              ? detailT("unitPhotos")
              : detailT("buildingPhotos")
          }
        />

        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
          <div className="min-w-0 space-y-10">
            <ListingDetailHeader listing={listing} locale={locale} now={now} />

            <p className="text-sm text-muted-foreground">
              <span className="inline-flex rounded-full border border-border bg-card px-3 py-1 font-medium text-ink">
                {detailT("floorLabel", {
                  floor: formatNumber(unit.floor, locale),
                })}
              </span>
            </p>

            {statusNotice ? (
              <p className="rounded-lg border border-border bg-muted px-4 py-3 text-sm font-medium text-ink">
                {statusNotice}
              </p>
            ) : null}

            <section
              aria-labelledby="listing-description-heading"
              className="space-y-3"
            >
              <h2
                id="listing-description-heading"
                className="font-display text-xl font-semibold text-ink"
              >
                {detailT("about")}
              </h2>

              <div className="space-y-3 leading-relaxed text-muted-foreground">
                {listing.description[locale]
                  .split(/\n{2,}/)
                  .map((paragraph, index) => (
                    <p key={index} className="whitespace-pre-line">
                      {paragraph}
                    </p>
                  ))}
              </div>
            </section>

            <ListingFeatures
              listing={listing}
              locale={locale}
              unitFeatures={unit.features}
            />

            <section
              aria-labelledby="listing-location-heading"
              className="space-y-3"
            >
              <h2
                id="listing-location-heading"
                className="font-display text-xl font-semibold text-ink"
              >
                {detailT("location")}
              </h2>

              <div className="h-80 overflow-hidden rounded-xl border border-border bg-muted">
                <ListingMapLoader
                  listings={[toMapListing(listing)]}
                  locale={locale}
                  now={now}
                  resultKey={listing.id}
                  resultCount={1}
                  readOnly
                />
              </div>
            </section>

            <section
              aria-labelledby="listing-building-heading"
              className="space-y-2"
            >
              <h2
                id="listing-building-heading"
                className="font-display text-xl font-semibold text-ink"
              >
                {detailT("buildingSection")}
              </h2>
              <Link
                href={`/homes/${building.slug}`}
                className="group flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
              >
                <span className="min-w-0">
                  <span className="block font-medium text-ink underline-offset-4 group-hover:underline">
                    {building.title[locale]}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {[building.address.street, district?.name]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                </span>
                <ChevronRightIcon
                  aria-hidden="true"
                  className="size-4 shrink-0 text-muted-foreground"
                />
              </Link>
            </section>

            <ListingSimilarHomes
              listing={listing}
              locale={locale}
              excludeListingId={building.id}
            />
          </div>

          <ListingContactCard
            listing={listing}
            locale={locale}
            className="lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]"
          />
        </div>
      </div>

      <ListingMobileContactBar listing={listing} locale={locale} />
    </>
  );
}
