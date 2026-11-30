import { ClockIcon, MailIcon, PhoneIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getListingShortPriceLabel } from "@/lib/listings/price-label";
import { cn } from "@/lib/utils";
import type { Listing } from "@/types/listing";

function contactHref(slug: string): string {
  return `/contact?listing=${encodeURIComponent(slug)}`;
}

export interface ListingContactCardProps {
  listing: Listing;
  locale: Locale;
  className?: string;
}

/** Sticky desktop contact card; carries the listing slug into /contact. */
export async function ListingContactCard({
  listing,
  locale,
  className,
}: ListingContactCardProps) {
  const t = await getTranslations({
    locale,
    namespace: "listing.detail.contact",
  });
  const footerT = await getTranslations({ locale, namespace: "footer" });

  return (
    <aside
      aria-labelledby="listing-contact-heading"
      className={cn(
        "rounded-2xl border border-border bg-card p-6 shadow-card",
        className,
      )}
    >
      <Logo variant="footer" className="h-7" />

      <h2
        id="listing-contact-heading"
        className="mt-4 font-display text-xl font-semibold text-ink"
      >
        {t("title")}
      </h2>
      <p className="mt-1 text-sm font-medium text-ink">{t("agentName")}</p>
      <p className="text-xs text-muted-foreground">{t("agentRole")}</p>

      <dl className="mt-5 space-y-2.5 text-sm">
        <div className="flex items-center gap-2">
          <dt className="sr-only">{t("phoneLabel")}</dt>
          <PhoneIcon
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground"
          />
          <dd>
            <a
              href={`tel:${footerT("phone").replace(/\s/g, "")}`}
              className="rounded-sm underline-offset-4 hover:text-ink hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              {footerT("phone")}
            </a>
          </dd>
        </div>

        <div className="flex items-center gap-2">
          <dt className="sr-only">{t("emailLabel")}</dt>
          <MailIcon
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground"
          />
          <dd>
            <a
              href={`mailto:${footerT("email")}`}
              className="rounded-sm underline-offset-4 hover:text-ink hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              {footerT("email")}
            </a>
          </dd>
        </div>

        <div className="flex items-center gap-2 text-muted-foreground">
          <dt className="sr-only">{t("hoursLabel")}</dt>
          <ClockIcon aria-hidden="true" className="size-4 shrink-0" />
          <dd>{footerT("hours")}</dd>
        </div>
      </dl>

      <Button asChild size="lg" className="mt-5 w-full">
        <Link href={contactHref(listing.slug)}>{t("button")}</Link>
      </Button>
    </aside>
  );
}

export interface ListingMobileContactBarProps {
  listing: Listing;
  locale: Locale;
}

/**
 * Fixed bottom CTA on small screens. The footer and page shell add bottom
 * padding on detail routes so this bar never covers their content.
 */
export async function ListingMobileContactBar({
  listing,
  locale,
}: ListingMobileContactBarProps) {
  const t = await getTranslations({
    locale,
    namespace: "listing.detail.contact",
  });
  const detailT = await getTranslations({
    locale,
    namespace: "listing.detail",
  });
  const listingT = await getTranslations({ locale, namespace: "listing" });

  const price = getListingShortPriceLabel(
    listing,
    locale,
    listingT("priceFrom"),
  );

  return (
    <div
      role="region"
      aria-label={detailT("mobileCtaLabel")}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 shadow-card backdrop-blur-sm lg:hidden"
    >
      <div className="mx-auto flex w-full max-w-page items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <p className="truncate font-display text-lg leading-tight font-semibold text-ink tabular-nums">
            {price}
          </p>
        </div>

        <Button asChild size="lg" className="shrink-0">
          <Link href={contactHref(listing.slug)}>{t("button")}</Link>
        </Button>
      </div>
    </div>
  );
}
