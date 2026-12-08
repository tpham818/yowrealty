"use client";

import { useState } from "react";
import { MapIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { ListingMapLoader } from "@/components/map/listing-map-loader";
import { MapSkeleton } from "@/components/map/map-skeleton";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { Locale } from "@/i18n/routing";
import type { MapListing } from "@/types/listing";

export interface MapSheetProps {
  listings: readonly MapListing[];
  locale: Locale;
  /** Current date from `getListingsNow()`, forwarded to the map popup. */
  now: Date;
  resultKey: string;
  resultCount: number;
  selectedListingId: string | null;
  hoveredListingId: string | null;
  onHoverChange: (id: string | null) => void;
  onSelect: (id: string | null) => void;
  persistKey?: string;
}

/**
 * Map trigger and sheet shared by every breakpoint. The map is hidden by
 * default; the MapLibre chunk is only requested when the sheet opens, and
 * closing unmounts the map and its WebGL canvas.
 */
export function MapSheet({
  listings,
  locale,
  now,
  resultKey,
  resultCount,
  selectedListingId,
  hoveredListingId,
  onHoverChange,
  onSelect,
  persistKey,
}: MapSheetProps) {
  const t = useTranslations("filters.map");
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        size="lg"
        onClick={() => setOpen(true)}
        aria-label={t("open")}
        className="fixed bottom-5 left-1/2 z-30 h-[3.75rem] -translate-x-1/2 gap-2.5 rounded-full px-9 text-lg shadow-card has-[>svg]:px-10"
      >
        <MapIcon aria-hidden="true" className="size-6" />
        {t("label")}
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="h-[85dvh] gap-0 p-0"
        >
          <SheetHeader className="flex flex-row items-center justify-between border-b border-border px-4 py-3">
            <SheetTitle className="font-display text-lg">
              {t("label")}
            </SheetTitle>
            <SheetDescription className="sr-only">
              {t("description")}
            </SheetDescription>
            <SheetClose asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("close")}
              >
                <XIcon aria-hidden="true" className="size-5" />
              </Button>
            </SheetClose>
          </SheetHeader>

          <div className="min-h-0 flex-1">
            {open ? (
              <ListingMapLoader
                listings={listings}
                locale={locale}
                now={now}
                resultKey={resultKey}
                resultCount={resultCount}
                selectedListingId={selectedListingId}
                hoveredListingId={hoveredListingId}
                onHoverChange={onHoverChange}
                onSelect={onSelect}
                persistKey={persistKey}
              />
            ) : (
              <MapSkeleton />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
