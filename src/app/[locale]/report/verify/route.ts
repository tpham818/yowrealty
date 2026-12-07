import { NextResponse, type NextRequest } from "next/server";

import { resolveLocale } from "@/i18n/resolve-locale";
import { safeReportNext } from "@/lib/reports/navigation";

import { verifyReportLinkToken } from "../actions";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ locale: string }> },
) {
  const { locale: rawLocale } = await context.params;
  const locale = resolveLocale(rawLocale);
  const token = request.nextUrl.searchParams.get("token") ?? "";
  const next = safeReportNext(
    request.nextUrl.searchParams.get("next") ?? "",
    locale,
  );

  const verified = await verifyReportLinkToken(token);

  return NextResponse.redirect(
    new URL(verified ? next : `/${locale}/report?link=invalid`, request.url),
  );
}
