import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { ListingBreadcrumbs } from "@/components/listings/listing-breadcrumbs";
import {
  ListingContactCard,
  ListingMobileContactBar,
} from "@/components/listings/listing-contact-cta";
import { ListingDetailHeader } from "@/components/listings/listing-detail-header";
import { ListingFeatures } from "@/components/listings/listing-features";
import { ListingUnits } from "@/components/listings/listing-units";
import { ListingGallery } from "@/components/listings/listing-gallery";
import { ListingSimilarHomes } from "@/components/listings/listing-similar-homes";
import { ListingMapLoader } from "@/components/map/listing-map-loader";
import { resolveLocale } from "@/i18n/resolve-locale";
import { getListingBreadcrumbs } from "@/lib/listings/breadcrumbs";
import { toMapListing } from "@/lib/listings/map-listing";
import { getListingBySlugCached, getListingsNow } from "@/lib/listings/queries";
import {
  buildListingStructuredData,
  serializeJsonLd,
} from "@/lib/seo/listing-json-ld";
import { buildListingMetadata } from "@/lib/seo/listing-metadata";

// The detail page blocks on its listing query; Cache Components should treat it
// as a blocking SEO route rather than an instant client navigation. It renders
// on demand instead of using `generateStaticParams` because Cache Components
// rejects an empty params list, and a database with no published listings must
// still build.
export const instant = false;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/homes/[slug]">): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale = resolveLocale(rawLocale);
  const listing = await getListingBySlugCached(slug);

  if (!listing) {
    notFound();
  }

  return buildListingMetadata(listing, locale);
}

export default async function ListingDetailPage({
  params,
}: PageProps<"/[locale]/homes/[slug]">) {
  const { locale: rawLocale, slug } = await params;
  const locale = resolveLocale(rawLocale);
  const listing = await getListingBySlugCached(slug);

  if (!listing) {
    notFound();
  }

  const [t, detailT, now] = await Promise.all([
    getTranslations({ locale, namespace: "listing" }),
    getTranslations({
      locale,
      namespace: "listing.detail",
    }),
    getListingsNow(),
  ]);

  const kindLabel = t(
    listing.kind === "sale" ? "breadcrumb.sale" : "breadcrumb.rent",
  );
  const breadcrumbs = getListingBreadcrumbs(listing, locale, kindLabel);
  const structuredData = buildListingStructuredData(listing, locale, {
    breadcrumbs,
    cityLabel: t("city"),
  });
  const unitTableListing =
    listing.listingType === "building"
      ? {
          slug: listing.slug,
          kind: listing.kind,
          units: listing.units.map((unit) => ({
            id: unit.id,
            name: unit.name,
            floor: unit.floor,
            beds: unit.beds,
            baths: unit.baths,
            areaM2: unit.areaM2,
            priceVnd: unit.priceVnd,
            status: unit.status,
          })),
        }
      : null;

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

        <ListingGallery listing={listing} locale={locale} />

        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
          <div className="min-w-0 space-y-10">
            <ListingDetailHeader listing={listing} locale={locale} now={now} />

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

            <ListingFeatures listing={listing} locale={locale} />

            {unitTableListing ? (
              <ListingUnits listing={unitTableListing} locale={locale} />
            ) : null}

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

            <ListingSimilarHomes listing={listing} locale={locale} />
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
