"use client";

import { useRef, useState, type MouseEvent } from "react";
import { XIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { ContactForm } from "@/components/contact/contact-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { ContactListingContext } from "@/lib/contact/types";
import { cn } from "@/lib/utils";

export interface ListingContactDialogProps {
  locale: Locale;
  listing: ContactListingContext;
  /** Phone fallback shown when sending fails. */
  phone: string;
  triggerLabel: string;
  triggerClassName?: string;
  /**
   * Progressive-enhancement fallback. With JS the click opens the dialog
   * instead of navigating to the contact page.
   */
  triggerHref?: string;
  /**
   * Modal is only needed when this dialog is nested inside another modal (for
   * example the photo viewer). On listing pages the drawer stays non-modal so
   * the visitor can keep reading the listing while typing.
   */
  modal?: boolean;
}

function isPlainLeftClick(event: MouseEvent<HTMLAnchorElement>): boolean {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

/**
 * Lazily mounts the contact form in a responsive drawer. Nothing is rendered
 * until the trigger is pressed, so Turnstile never runs on listing page load.
 */
export function ListingContactDialog({
  locale,
  listing,
  phone,
  triggerLabel,
  triggerClassName,
  triggerHref,
  modal = false,
}: ListingContactDialogProps) {
  const formT = useTranslations("contact.form");
  const contactT = useTranslations("listing.detail.contact");
  const triggerRef = useRef<HTMLAnchorElement>(null);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  function handleOpenChange(next: boolean) {
    if (next) {
      setMounted(true);
    }

    setOpen(next);
  }

  const trigger = triggerHref ? (
    <Button asChild size="lg" className={triggerClassName}>
      <Link
        ref={triggerRef}
        href={triggerHref}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={(event) => {
          // Radix does not open when the trigger's click is prevented, so this
          // link is wired up manually. The href remains the no-JS fallback and
          // still supports modifier-clicks into a new tab.
          if (isPlainLeftClick(event)) {
            event.preventDefault();
            handleOpenChange(true);
          }
        }}
      >
        {triggerLabel}
      </Link>
    </Button>
  ) : (
    <Button type="button" size="lg" className={triggerClassName}>
      {triggerLabel}
    </Button>
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange} modal={modal}>
      {triggerHref ? trigger : <DialogTrigger asChild>{trigger}</DialogTrigger>}

      {mounted ? (
        <DialogContent
          showCloseButton={false}
          onCloseAutoFocus={(event) => {
            if (triggerHref && triggerRef.current) {
              event.preventDefault();
              triggerRef.current.focus();
            }
          }}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            const container = event.currentTarget as HTMLElement | null;

            container
              ?.querySelector<HTMLInputElement>('input[name="name"]')
              ?.focus();
          }}
          onInteractOutside={(event) => {
            // Non-modal: reading or clicking the listing must not throw away a
            // half-written message. Close explicitly with the X or Escape.
            if (!modal) {
              event.preventDefault();
            }
          }}
          className={cn(
            "fixed top-auto right-0 bottom-0 left-0 z-50 flex max-h-[85dvh] w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-y-auto overscroll-contain rounded-t-2xl rounded-b-none border-x-0 border-t border-b-0 bg-card p-5 shadow-2xl sm:max-w-none",
            "lg:inset-y-0 lg:top-0 lg:right-0 lg:bottom-0 lg:left-auto lg:h-dvh lg:max-h-none lg:w-[30rem] lg:max-w-[30rem] lg:rounded-none lg:border-y-0 lg:border-r-0 lg:border-l lg:p-6",
          )}
        >
          <DialogTitle className="sr-only">{formT("title")}</DialogTitle>
          <DialogDescription className="sr-only">
            {formT("description")}
          </DialogDescription>

          <DialogClose asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={contactT("close")}
              className="absolute top-3 right-3"
            >
              <XIcon aria-hidden="true" />
            </Button>
          </DialogClose>

          <ContactForm
            locale={locale}
            listing={listing}
            phone={phone}
            variant="panel"
          />
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
