import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";

import { ListingForm } from "@/components/admin/listing-form";
import { Button } from "@/components/ui/button";
import { getAdminDictionary } from "@/lib/admin/locale";
import type { AdminListing } from "@/lib/admin/types";
import { getWards } from "@/lib/data/districts";
import { isMediaUploadConfigured } from "@/lib/media/storage";

export const instant = false;

function emptyListing(today: string): AdminListing {
  return {
    id: "",
    slug: "",
    kind: "sale",
    listingType: "single",
    propertyType: "house",
    districtId: "hai-chau",
    titleVi: "",
    titleEn: "",
    descriptionVi: "",
    descriptionEn: "",
    street: "",
    ward: getWards("hai-chau")[0] ?? "",
    lat: 16.0544,
    lng: 108.2022,
    listedAt: today,
    featured: false,
    status: "draft",
    publishedAt: null,
    archivedAt: null,
    version: 1,
    priceVnd: null,
    areaM2: null,
    beds: 0,
    baths: 0,
    websiteUrl: null,
    amenities: [],
    views: [],
    units: [],
    images: [],
    videos: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export default async function AdminNewListingPage() {
  const { locale, t } = await getAdminDictionary();
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/admin/listings">
            <ArrowLeftIcon aria-hidden="true" />
            {t.editor.backToListings}
          </Link>
        </Button>

        <h1 className="mt-2 font-display text-2xl font-semibold text-ink">
          {t.editor.titleNew}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t.editor.subtitle}
        </p>
      </div>

      <div className="max-w-4xl">
        <ListingForm
          mode="create"
          listing={emptyListing(today)}
          locale={locale}
          t={t}
          today={today}
          images={[]}
          mediaJobs={[]}
          uploadEnabled={isMediaUploadConfigured()}
        />
      </div>
    </div>
  );
}
