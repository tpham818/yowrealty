# YOW-0003 — Brand system & app shell

**Status:** Todo
**Depends on:** YOW-0002
**Blocks:** YOW-0004 (visual), YOW-0006
**Size:** M

## Goal

A branded design system with explicit drop-in slots for your logo, colors, and fonts, plus the Zillow-like header and footer that every page shares.

## Scope

**In**

- Tailwind v4 theme tokens (color, type scale, radii, shadows, container widths) driven by CSS variables.
- Font loading via `next/font/google` with the recommended Vietnamese-capable pairing; a `next/font/local` slot remains for a future brand font.
- `Logo` component with header/footer variants reading from `public/brand/`.
- Three-zone header: Buy/Rent left, logo center, language switcher + Contact right.
- Mobile header + slide-out menu.
- Footer with navigation, contact details, legal links, language switcher, license placeholder.
- Root layout composition: skip link, `<main>`, min-height, font variables.

**Out**

- Page-specific content (YOW-0006+).
- Real legal text (placeholders only).

## Design tokens

Define in `src/app/globals.css` under `@theme` (oklch per shadcn convention):

| Token                           | Purpose                                 |
| ------------------------------- | --------------------------------------- |
| `--color-brand`                 | Primary brand color (from your palette) |
| `--color-brand-foreground`      | Text on brand                           |
| `--color-accent`                | Secondary/highlight                     |
| `--color-ink`                   | Primary text (near-black)               |
| `--color-muted`                 | Secondary text                          |
| `--color-surface`               | Page/section background                 |
| `--color-border`                | Hairlines and input borders             |
| `--radius-*`                    | 4/8/12px steps                          |
| `--shadow-card`                 | Subtle card elevation                   |
| `--font-sans`, `--font-display` | Body + headings                         |
| `--container-page`              | Max width (e.g. 1280px)                 |

Placeholder values are allowed until your palette arrives, but every color must be referenced by token — no raw hex in components.

## Fonts

No brand font is chosen yet. The following candidates were checked against Google Fonts' published subsets and **all include `vietnamese`**:

| Role                 | Recommendation                | Notes                                                                                         |
| -------------------- | ----------------------------- | --------------------------------------------------------------------------------------------- |
| Display / headings   | **Playfair Display**          | High-contrast serif with a premium, coastal-villa feel; variable; Vietnamese subset confirmed |
| Body / UI            | **Inter**                     | Best-in-class UI legibility, variable, complete Vietnamese coverage                           |
| Single-family option | **Be Vietnam Pro**            | Designed for Vietnamese specifically; removes any pairing risk                                |
| Modern alternative   | **Plus Jakarta Sans** + Inter | Cleaner and more "proptech"; less editorial than Playfair                                     |

**Default: Playfair Display for display/headings, Inter for body/UI.** Load with:

```ts
const display = Playfair_Display({
  subsets: ["latin", "vietnamese"],
  variable: "--font-display",
  display: "swap",
});
const body = Inter({
  subsets: ["latin", "vietnamese"],
  variable: "--font-sans",
  display: "swap",
});
```

Playfair is a display face: use it for the hero H1, section headings, and large price figures only. Never for body copy, form labels, filter controls, or the 12–14px card text — its thin strokes break down at small sizes. If a heading feels too ornate in EN, keep Playfair for VI and switch to Inter 600 for EN? **No** — one display face across locales is simpler and looks consistent; adjust size/weight instead.

Avoid these for Vietnamese text — verified to have **no Vietnamese subset**: DM Serif Display, Sora, Outfit, Figtree, Instrument Sans.

### Rules

- Load only `latin` + `vietnamese` subsets and only the weights used; `display: 'swap'`.
- If a custom brand font is adopted later, put woff2 files in `public/fonts/` and wire with `next/font/local`, but **only after** rendering `Tìm nhà, căn hộ, biệt thự tại Đà Nẵng` in the real file. Missing glyphs fall back mid-sentence otherwise.
- Declare a `fallback` array on the font instance so Vietnamese diacritics never disappear during load.
- Do not load a font family per page; define both variables once in the root layout.
- Test string for review: `Đà Nẵng — căn hộ view biển, giá 4,2 tỷ`.

## Logo

- `src/components/layout/logo.tsx` renders an inline SVG/`next/image` from `public/brand/logo.svg` with slots for `variant="header" | "footer"`.
- Header height 32–36px, footer variant can be white/mono.
- Until assets arrive, render a wordmark: **YOW Realty** with a small accent block. Never hardcode an `<img>` in pages — always use `<Logo />`.
- Add `public/brand/README.md` describing required files, dimensions, and the favicon/app-icon set.

## Header

- Sticky, white, `border-b`, height 64px (mobile) / 72px (desktop), `z-40`.
- Grid `grid-cols-[1fr_auto_1fr]`:
  - Left: `Buy` / `Rent` links (locale-aware), active state underlined/bold, `aria-current="page"` on the active route.
  - Center: logo link to `/[locale]`.
  - Right: language dropdown (flag + `VI`/`EN`, items `Tiếng Việt` / `English`) and `Contact` link styled as a quiet text link like Zillow's Sign in. On `lg+` show both; below `lg` show language only and put nav in the sheet.
- Mobile (`<lg`): hamburger left, logo center, language right; Sheet contains Buy, Rent, Contact, and the language options. Trap focus, close on navigation, `Esc` closes.
- Keyboard: visible focus rings on all controls, logical tab order.
- Flags: `country-flag-icons/react/3x2` (`VN`, `US`) at 20×14 with `aria-hidden`; the accessible name comes from the label.

## Footer

- `border-t`, muted background, container padding.
- Columns: brand + one-line positioning statement; Explore (Buy, Rent, Contact); legal (Privacy, Terms); contact block (phone, email, address, hours).
- Bottom bar: © `{year} YOW Realty`, real estate brokerage license placeholder, "Prices in USD are approximate" note, language switcher.
- Social links as icon buttons with accessible labels; omit any you don't operate.

## Acceptance criteria

- [ ] Header renders on every page with logo visually centered at 375/768/1280.
- [ ] Buy/Rent links navigate and reflect the active route; they do not open hover menus.
- [ ] Language switch changes the locale prefix and keeps the current path (verified on `/vi/buy?beds=2`).
- [ ] Contact link goes to `/[locale]/contact`.
- [ ] Mobile menu opens/closes via keyboard, traps focus, and closes after navigation.
- [ ] Footer links and language switcher work; layout stacks cleanly on mobile.
- [ ] No raw hex colors or ad-hoc font families in components; all use tokens.
- [ ] Vietnamese diacritics render correctly in both heading and body stacks; the string `Đà Nẵng — căn hộ view biển, giá 4,2 tỷ` has no fallback glyphs.
- [ ] Axe/Lighthouse a11y: no serious issues attributable to the shell.

## Verify

```bash
npm run dev   # 375 / 768 / 1280, VI + EN, keyboard-only pass
npm test
```

## Notes

- Header is light-only; do not add a dark variant.
- Keep the header height in a CSS variable (`--header-h`) because the sticky filter bar and map heights depend on it.
