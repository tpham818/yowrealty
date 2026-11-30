import Image from "next/image";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

const LOGO_ASSETS = {
  header: { src: "/brand/logo.svg", width: 220, height: 44 },
  footer: { src: "/brand/logo-footer.svg", width: 220, height: 44 },
} as const;

export type LogoVariant = keyof typeof LOGO_ASSETS;

/**
 * The single logo entry point for the app. Swap the SVG files in
 * `public/brand/` (see the README there) rather than hardcoding an image in a
 * page.
 */
export function Logo({
  variant = "header",
  className,
}: {
  variant?: LogoVariant;
  className?: string;
}) {
  const t = useTranslations("nav");
  const asset = LOGO_ASSETS[variant];

  return (
    <Image
      src={asset.src}
      alt={t("brandAlt")}
      width={asset.width}
      height={asset.height}
      priority={variant === "header"}
      className={cn("h-8 w-auto lg:h-9", className)}
    />
  );
}
