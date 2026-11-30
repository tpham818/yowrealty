"use client";

import { SlidersHorizontalIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

import { filterPillClassName } from "./filter-pill";

export interface AllFiltersTriggerProps {
  /** Amenities, views, size and keywords — the modal-only groups. */
  count: number;
}

/**
 * Trigger for YOW-0009's all-filters dialog. The dialog shell lives here so the
 * control is usable now; YOW-0009 replaces the placeholder body with the four
 * filter sections and draft-state Apply/Clear behavior.
 */
export function AllFiltersTrigger({ count }: AllFiltersTriggerProps) {
  const t = useTranslations("filters.allFilters");

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className={filterPillClassName(count > 0)}
          aria-label={count > 0 ? t("labelWithCount", { count }) : t("label")}
        >
          <SlidersHorizontalIcon aria-hidden="true" className="size-4" />
          {t("label")}
          {count > 0 ? (
            <span className="inline-flex size-5 items-center justify-center rounded-full bg-highlight text-[11px] font-semibold text-highlight-foreground">
              {count}
            </span>
          ) : null}
        </button>
      </DialogTrigger>

      <DialogContent showCloseButton={false} className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">
            {t("title")}
          </DialogTitle>
          <DialogDescription>{t("placeholder")}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              {t("close")}
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
