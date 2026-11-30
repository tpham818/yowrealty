"use client";

import { useState } from "react";
import { MapIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { MapPlaceholder } from "./map-placeholder";

/**
 * Mobile map trigger and sheet. The map itself arrives in YOW-0010; this owns
 * the floating button, focus trap and scroll lock so the final component can
 * drop into the same slot.
 */
export function MobileMapSheet() {
  const t = useTranslations("filters.map");
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        size="lg"
        onClick={() => setOpen(true)}
        aria-label={t("open")}
        className="fixed bottom-5 left-1/2 z-30 -translate-x-1/2 rounded-full shadow-card lg:hidden"
      >
        <MapIcon aria-hidden="true" />
        {t("label")}
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="h-[80dvh] gap-0 p-0"
        >
          <SheetHeader className="flex flex-row items-center justify-between border-b border-border px-4 py-3">
            <SheetTitle className="font-display text-lg">
              {t("title")}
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
            <MapPlaceholder className="min-h-full" />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
