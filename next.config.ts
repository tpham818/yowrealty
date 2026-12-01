import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

import { buildRemotePatterns } from "./src/lib/media/derivatives";
import { buildHeaderRules } from "./src/lib/security/headers";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const isProduction = process.env.NODE_ENV === "production";
const isPreview = Boolean(
  process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production",
);

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  images: {
    // Derivatives are generated offline and served from R2, so the custom
    // loader never emits `/_next/image`. This removes Vercel's per-transform
    // billing surface entirely.
    loader: "custom",
    loaderFile: "./src/lib/media/image-loader.ts",
    deviceSizes: [800, 1200, 1600],
    imageSizes: [400],
    qualities: [55, 75],
    remotePatterns: buildRemotePatterns(process.env.NEXT_PUBLIC_MEDIA_BASE_URL),
  },
  headers() {
    return buildHeaderRules({
      mediaBaseUrl: process.env.NEXT_PUBLIC_MEDIA_BASE_URL,
      pmtilesUrl: process.env.NEXT_PUBLIC_PMTILES_URL,
      isProduction,
      isPreview,
    });
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
