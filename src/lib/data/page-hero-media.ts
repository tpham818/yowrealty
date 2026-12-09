/**
 * Committed hero photography for the editorial pages.
 *
 * Like the home-page assets, these are brand-level stock photos rather than
 * listing media, so they ship with the app instead of coming from the R2
 * media CDN. Every file is cropped to the same 2000×1124 canvas as the home
 * hero so the page headers read as one consistent set.
 *
 * Sources and licence: see `public/media/pages/README.md`.
 */
export const PAGE_HERO_MEDIA = {
  blog: "/media/pages/blog-hero.webp",
  faq: "/media/pages/faq-hero.webp",
} as const;
