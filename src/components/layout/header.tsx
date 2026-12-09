"use client";

import { useState } from "react";
import { MenuIcon, XIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { routing, type Locale } from "@/i18n/routing";
import { Link, usePathname } from "@/i18n/navigation";
import { isNavItemActive } from "@/lib/i18n/nav";
import { useLocaleSwitch } from "@/lib/i18n/use-locale-switch";
import { cn } from "@/lib/utils";

import { LanguageSwitcher } from "./language-switcher";
import { LocaleFlag } from "./locale-flag";
import { Logo } from "./logo";

const PRIMARY_NAV = [
  { key: "buy", href: "/buy" },
  { key: "rent", href: "/rent" },
  { key: "blogInsights", href: "/blog" },
  { key: "faq", href: "/faq" },
] as const;

const linkFocus =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

export function Header() {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const switchLocale = useLocaleSwitch();
  const [mobileOpen, setMobileOpen] = useState(false);

  const labels: Record<Locale, string> = {
    vi: t("languages.vi"),
    en: t("languages.en"),
  };

  return (
    <header className="sticky top-0 z-40 h-(--header-h) border-b border-border bg-card">
      <div className="mx-auto grid h-full w-full max-w-page grid-cols-[1fr_auto_1fr] items-center gap-6 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className={cn("shrink-0 justify-self-start rounded-sm", linkFocus)}
        >
          <Logo />
        </Link>

        <nav
          aria-label={t("primary")}
          className="hidden h-full items-center gap-5 justify-self-center lg:col-start-2 lg:flex xl:gap-6"
        >
          {PRIMARY_NAV.map((item) => {
            const active = isNavItemActive(pathname, item.href);

            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-full items-center border-b-2 text-sm whitespace-nowrap transition-colors",
                  linkFocus,
                  active
                    ? "border-highlight font-semibold text-ink"
                    : "border-transparent font-medium text-muted-foreground hover:text-ink",
                )}
              >
                {t(item.key)}
              </Link>
            );
          })}
        </nav>

        <div className="col-start-3 flex items-center gap-1 justify-self-end sm:gap-2">
          <LanguageSwitcher />
          <Link
            href="/contact"
            aria-current={
              isNavItemActive(pathname, "/contact") ? "page" : undefined
            }
            className={cn(
              "hidden rounded-sm text-sm font-semibold transition-colors lg:inline-flex",
              linkFocus,
              isNavItemActive(pathname, "/contact")
                ? "text-ink underline decoration-highlight decoration-2 underline-offset-4"
                : "text-ink hover:underline hover:decoration-highlight hover:decoration-2 hover:underline-offset-4",
            )}
          >
            {t("contact")}
          </Link>

          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("openMenu")}
                className="-mr-2 size-10 lg:hidden"
              >
                <MenuIcon className="size-5" />
              </Button>
            </SheetTrigger>

            <SheetContent
              side="left"
              showCloseButton={false}
              className="gap-0 p-0"
            >
              <SheetHeader className="flex flex-row items-center justify-between border-b border-border px-4 py-3">
                <SheetTitle className="text-base">{t("menu")}</SheetTitle>
                <SheetDescription className="sr-only">
                  {t("menuDescription")}
                </SheetDescription>
                <SheetClose asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("closeMenu")}
                  >
                    <XIcon className="size-5" />
                  </Button>
                </SheetClose>
              </SheetHeader>

              <nav
                aria-label={t("primary")}
                className="flex flex-col gap-1 p-4"
              >
                {PRIMARY_NAV.map((item) => {
                  const active = isNavItemActive(pathname, item.href);

                  return (
                    <SheetClose asChild key={item.key}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "rounded-md px-3 py-2 text-base font-medium transition-colors",
                          linkFocus,
                          active
                            ? "bg-accent text-accent-foreground"
                            : "text-ink hover:bg-muted",
                        )}
                      >
                        {t(item.key)}
                      </Link>
                    </SheetClose>
                  );
                })}
                <SheetClose asChild>
                  <Link
                    href="/contact"
                    aria-current={
                      isNavItemActive(pathname, "/contact") ? "page" : undefined
                    }
                    className={cn(
                      "rounded-md px-3 py-2 text-base font-medium transition-colors",
                      linkFocus,
                      isNavItemActive(pathname, "/contact")
                        ? "bg-accent text-accent-foreground"
                        : "text-ink hover:bg-muted",
                    )}
                  >
                    {t("contact")}
                  </Link>
                </SheetClose>
              </nav>

              <div className="border-t border-border p-4">
                <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {t("language")}
                </p>
                <div className="flex flex-col gap-1">
                  {routing.locales.map((item) => (
                    <button
                      key={item}
                      type="button"
                      aria-current={item === locale ? "true" : undefined}
                      onClick={() => {
                        switchLocale(item);
                        setMobileOpen(false);
                      }}
                      className={cn(
                        "flex items-center gap-2 rounded-md px-3 py-2 text-left text-base font-medium transition-colors",
                        linkFocus,
                        item === locale
                          ? "bg-accent text-accent-foreground"
                          : "text-ink hover:bg-muted",
                      )}
                    >
                      <LocaleFlag locale={item} />
                      <span>{labels[item]}</span>
                    </button>
                  ))}
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
