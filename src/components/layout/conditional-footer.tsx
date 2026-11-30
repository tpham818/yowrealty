"use client";

import type { ReactNode } from "react";

import { usePathname } from "@/i18n/navigation";

/** Search results are an app-like surface and omit the marketing footer. */
const ROUTES_WITHOUT_FOOTER = new Set(["/buy", "/rent"]);

/** Detail pages carry a fixed mobile contact bar over the footer. */
const HOME_DETAIL_ROUTE = /^\/homes\/[^/]+$/;

export function ConditionalFooter({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const normalized = pathname.replace(/\/+$/, "") || "/";

  if (ROUTES_WITHOUT_FOOTER.has(normalized)) {
    return null;
  }

  return (
    <div
      className={
        HOME_DETAIL_ROUTE.test(normalized) ? "pb-24 lg:pb-0" : undefined
      }
    >
      {children}
    </div>
  );
}
