"use client";

import type { ReactNode } from "react";

import { usePathname } from "@/i18n/navigation";

/** Search results are an app-like surface and omit the marketing footer. */
const ROUTES_WITHOUT_FOOTER = new Set(["/buy", "/rent"]);

export function ConditionalFooter({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const normalized = pathname.replace(/\/+$/, "") || "/";

  if (ROUTES_WITHOUT_FOOTER.has(normalized)) {
    return null;
  }

  return <>{children}</>;
}
