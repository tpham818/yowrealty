import Link from "next/link";

import {
  mergeCandidateAction,
  rejectCandidateAction,
} from "@/app/admin/actions/trust";
import { ConfigNotice } from "@/components/admin/config-notice";
import { getAdminDictionary } from "@/lib/admin/locale";
import { getDb, isDatabaseConfigured } from "@/lib/db/client";
import { createTrustRepository } from "@/lib/trust/repository";

export const instant = false;

const BUTTON =
  "rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-accent";

function priceLabel(value: number | null): string {
  return value === null ? "—" : `${value.toLocaleString("vi-VN")} ₫`;
}

export default async function DuplicateQueuePage() {
  const { t } = await getAdminDictionary();

  if (!isDatabaseConfigured()) {
    return (
      <div className="space-y-6">
        <h1 className="font-display text-2xl font-semibold text-ink">
          {t.trust.duplicates.title}
        </h1>
        <ConfigNotice message={t.trust.needsSetup} />
      </div>
    );
  }

  const items = await createTrustRepository(getDb()).getDuplicateQueue(50);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">
          {t.trust.duplicates.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t.trust.duplicates.subtitle}
        </p>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t.trust.duplicates.empty}
        </p>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li
              key={item.id}
              className="rounded-xl border border-border bg-card p-4 shadow-card"
            >
              <div className="grid gap-3 lg:grid-cols-[1fr_1fr_auto] lg:items-start">
                {[
                  {
                    id: item.listingAId,
                    slug: item.listingASlug,
                    title: item.listingATitleVi,
                    price: item.listingAPrice,
                  },
                  {
                    id: item.listingBId,
                    slug: item.listingBSlug,
                    title: item.listingBTitleVi,
                    price: item.listingBPrice,
                  },
                ].map((listing) => (
                  <div
                    key={listing.id}
                    className="min-w-0 rounded-lg border border-border p-3"
                  >
                    <Link
                      href={`/admin/listings/${listing.id}`}
                      className="font-medium text-ink underline-offset-2 hover:underline"
                    >
                      {listing.title}
                    </Link>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {listing.slug}
                    </p>
                    <p className="mt-1 text-sm text-ink">
                      {priceLabel(listing.price)}
                    </p>
                  </div>
                ))}

                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">
                    {t.trust.duplicates.image}:{" "}
                    {item.imageSimilarity?.toFixed(2) ?? "—"} ·{" "}
                    {t.trust.duplicates.street}:{" "}
                    {item.streetDistanceM?.toFixed(0) ?? "—"} m
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t.trust.duplicates.reasons}:{" "}
                    {String(
                      (item.reasons.reasons as unknown[])?.join(", ") ??
                        item.reasons.reasons ??
                        "—",
                    )}
                  </p>
                  <form
                    action={mergeCandidateAction}
                    className="flex flex-wrap items-center gap-2"
                  >
                    <input type="hidden" name="id" value={item.id} />
                    <select
                      name="survivorId"
                      aria-label={t.trust.duplicates.survivor}
                      className="h-8 rounded-md border border-border bg-background px-2 text-xs"
                    >
                      <option value={item.listingAId}>
                        {item.listingASlug}
                      </option>
                      <option value={item.listingBId}>
                        {item.listingBSlug}
                      </option>
                    </select>
                    <button type="submit" className={BUTTON}>
                      {t.trust.duplicates.merge}
                    </button>
                  </form>
                  <form action={rejectCandidateAction}>
                    <input type="hidden" name="id" value={item.id} />
                    <button type="submit" className={BUTTON}>
                      {t.trust.duplicates.reject}
                    </button>
                  </form>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
