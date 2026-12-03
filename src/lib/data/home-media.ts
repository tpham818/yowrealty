/**
 * Committed home-page photography.
 *
 * These two images are editorial brand assets rather than listing photos, so
 * they ship with the app instead of coming from the R2 media CDN. That keeps
 * the home page working in every environment (including the phase-1
 * `*.vercel.app` deployment) without a remote image allow-list entry.
 *
 * Sources and licence: see `public/media/home/README.md`.
 */
export const HOME_MEDIA = {
  coast: "/media/home/da-nang-coast.webp",
  villaPool: "/media/home/villa-pool.webp",
} as const;
