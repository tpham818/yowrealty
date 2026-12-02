import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { ArrowLeftIcon, EyeIcon } from "lucide-react";

import { ListingDetailHeader } from "@/components/listings/listing-detail-header";
import { ListingFeatures } from "@/components/listings/listing-features";
import { ListingUnits } from "@/components/listings/listing-units";
import { ListingGallery } from "@/components/listings/listing-gallery";
import { StatusBadge } from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";
import { getAdminDictionary } from "@/lib/admin/locale";
import { toPreviewListing } from "@/lib/admin/preview";
import { getAdminRepository } from "@/lib/admin/repository";
import { getListingsNow } from "@/lib/listings/queries";
import enMessages from "@/messages/en.json";
import viMessages from "@/messages/vi.json";

export const instant = false;

export const metadata: Metadata = {
  title: "Preview",
  robots: { index: false, follow: false, noarchive: true, nosnippet: true },
};

const MESSAGES = { vi: viMessages, en: enMessages } as const;

/**
 * Draft preview (YOW-0015).
 *
 * Renders the real public detail components against unpublished data. The
 * route lives under `/admin`, so it inherits `no-store` + `noindex`; it is never
 * added to the sitemap or linked from the public site. `NextIntlClientProvider`
 * is required because the admin shell is outside `/[locale]`; the preview uses
 * the admin UI locale so staff review the same language they are working in.
 */
export default async function AdminListingPreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { locale, t } = await getAdminDictionary();
  const listing = await getAdminRepository().getById(id);

  if (!listing) {
    notFound();
  }

  const now = await getListingsNow();

  const preview = toPreviewListing(listing);
  const title =
    (locale === "vi"
      ? listing.titleVi || listing.titleEn
      : listing.titleEn || listing.titleVi) || t.editor.untitled;
  const description =
    locale === "vi"
      ? preview.description.vi || preview.description.en
      : preview.description.en || preview.description.vi;
  // Public components require at least one unit for a building; a draft may
  // not have one yet, so preview the basics instead of throwing.
  const canRenderDetail =
    preview.listingType !== "building" || preview.units.length > 0;

  return (
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-highlight/40 bg-accent px-4 py-3">
          <EyeIcon aria-hidden="true" className="size-4 shrink-0 text-brand" />
          <p className="text-sm font-medium text-ink">
            {listing.status === "published"
              ? t.preview.publishedBanner
              : t.preview.banner}
          </p>
          <StatusBadge
            status={listing.status}
            label={t.listings.status[listing.status]}
            className="ml-auto"
          />
          <Button asChild variant="outline" size="sm">
            <Link href={`/admin/listings/${listing.id}`}>
              <ArrowLeftIcon aria-hidden="true" />
              {t.preview.backToEditor}
            </Link>
          </Button>
        </div>

        <div className="rounded-xl border border-border bg-background p-4 sm:p-6">
          <ListingGallery listing={preview} locale={locale} />

          <div className="mt-8 space-y-10">
            {canRenderDetail ? (
              <ListingDetailHeader
                listing={preview}
                locale={locale}
                now={now}
              />
            ) : (
              <div className="space-y-2">
                <h2 className="font-display text-2xl font-semibold text-ink">
                  {title}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {t.preview.missingUnits}
                </p>
              </div>
            )}

            <section
              aria-labelledby="preview-description-heading"
              className="space-y-3"
            >
              <h2
                id="preview-description-heading"
                className="font-display text-xl font-semibold text-ink"
              >
                {title}
              </h2>
              <div className="space-y-3 leading-relaxed text-muted-foreground">
                {description
                  .split(/\n{2,}/)
                  .filter(Boolean)
                  .map((paragraph, index) => (
                    <p key={index} className="whitespace-pre-line">
                      {paragraph}
                    </p>
                  ))}
              </div>
            </section>

            {canRenderDetail ? (
              <ListingFeatures listing={preview} locale={locale} />
            ) : null}

            {preview.listingType === "building" && canRenderDetail ? (
              <ListingUnits listing={preview} locale={locale} />
            ) : null}
          </div>
        </div>
      </div>
    </NextIntlClientProvider>
  );
}
