"use client";

import { useEffect } from "react";

import "./globals.css";

/**
 * Last-resort error page. It replaces both root layouts, so it must render its
 * own document and copy. The public site is Vietnamese-first; the second line
 * keeps the message understandable on English URLs too.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: unknown;
  reset: () => void;
}) {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") {
      console.error(error);
    }
  }, [error]);

  return (
    <html lang="vi">
      <body className="flex min-h-dvh items-center justify-center bg-background p-8 text-foreground">
        <title>YOW Realty</title>
        <main className="max-w-md space-y-4 text-center">
          <p className="text-sm font-semibold tracking-[0.16em] text-muted-foreground uppercase">
            500
          </p>
          <h1 className="font-display text-3xl font-semibold text-ink">
            Đã xảy ra lỗi
          </h1>
          <p className="text-muted-foreground">
            Không thể tải trang này. Vui lòng thử lại.
          </p>
          <p className="text-sm text-muted-foreground">
            Something went wrong. Please try again.
          </p>
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-brand px-5 text-sm font-semibold text-brand-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            Thử lại / Try again
          </button>
        </main>
      </body>
    </html>
  );
}
