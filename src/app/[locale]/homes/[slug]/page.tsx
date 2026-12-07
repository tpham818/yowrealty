import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { ListingBreadcrumbs } from "@/components/listings/listing-breadcrumbs";
import { ListingCard } from "@/components/listings/listing-card";
import {
  ListingContactCard,
  ListingMobileContactBar,
} from "@/components/listings/listing-contact-cta";
import { ListingDetailHeader } from "@/components/listings/listing-detail-header";
import { ListingFeatures } from "@/components/listings/listing-features";
import { ListingUnits } from "@/components/listings/listing-units";
import { ListingGallery } from "@/components/listings/listing-gallery";
import { ListingSimilarHomes } from "@/components/listings/listing-similar-homes";
import { ListingTrustPanel } from "@/components/listings/listing-trust-panel";
import { ListingMapLoader } from "@/components/map/listing-map-loader";
import { resolveLocale } from "@/i18n/resolve-locale";
import { getListingBreadcrumbs } from "@/lib/listings/breadcrumbs";
import { toMapListing } from "@/lib/listings/map-listing";
import {
  getHiddenListingBySlugCached,
  getListingBySlugCached,
  getListingsNow,
  getSimilarToHiddenCached,
} from "@/lib/listings/queries";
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
    const hidden = await getHiddenListingBySlugCached(slug);
    if (hidden) {
      const t = await getTranslations({
        locale,
        namespace: "listing.unavailable",
      });

      return {
        title: t("title"),
        robots: { index: false, follow: false },
      };
    }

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
    const hidden = await getHiddenListingBySlugCached(slug);

    if (hidden?.mergedIntoSlug) {
      redirect(`/${locale}/homes/${hidden.mergedIntoSlug}`);
    }

    if (hidden) {
      const [t, now, similar] = await Promise.all([
        getTranslations({ locale, namespace: "listing.unavailable" }),
        getListingsNow(),
        getSimilarToHiddenCached(slug, 3),
      ]);

      return (
        <div className="mx-auto w-full max-w-page px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {t("eyebrow")}
            </p>
            <h1 className="mt-2 font-display text-3xl font-semibold text-ink sm:text-4xl">
              {t("title")}
            </h1>
            <p className="mt-3 text-muted-foreground">{t("description")}</p>
            <p className="mt-4 text-sm font-medium text-ink">
              {locale === "vi" ? hidden.titleVi : hidden.titleEn}
            </p>
          </div>

          {similar.length > 0 ? (
            <section className="mt-12 space-y-4">
              <h2 className="font-display text-xl font-semibold text-ink">
                {t("similar")}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {similar.map((candidate) => (
                  <ListingCard
                    key={candidate.id}
                    listing={candidate}
                    locale={locale}
                    now={now}
                  />
                ))}
              </div>
            </section>
          ) : null}
        </div>
      );
    }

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

            <ListingTrustPanel listing={listing} locale={locale} />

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
