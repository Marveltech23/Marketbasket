# Food Basket — Style Reference

Source of truth for the **Food Basket** (`marketbasket-abuja` / `getfoodbasket.com`) visual design system. Derived directly from [index.html](file:///Users/book/Desktop/software/marketbasket-abuja/index.html), [tailwind.config.js](file:///Users/book/Desktop/software/marketbasket-abuja/tailwind.config.js), [src/index.css](file:///Users/book/Desktop/software/marketbasket-abuja/src/index.css), and [src/components/ui/](file:///Users/book/Desktop/software/marketbasket-abuja/src/components/ui/index.ts).

---

## Tokens — Colors

| Role | CSS Variable | Tailwind Token | Hex | Where It Is Used |
|---|---|---|---|---|
| Canvas background | `--bg-canvas` | `bg-canvas` | `#FAF8F3` | Page background across storefront and admin workspace |
| Surface (card/modal) | `--bg-surface` | `bg-surface` | `#FFFFFF` | Cards, panels, inputs, modals, drawers, sticky headers |
| Subtle surface | `--bg-subtle` | `bg-subtle` | `#F3EFE6` | Alternating bands, quiet utility bar, footer, summary boxes |
| Muted surface | `--bg-muted` | `bg-muted` | `#EBE5D8` | Progress tracks and subtle pressed states |
| Primary ink | `--text-primary` | `text-ink` | `#171715` | Headings, primary copy, prices, KPI values (`tabular-nums`) |
| Secondary ink | `--text-secondary` | `text-ink-secondary` | `#4A4842` | Body paragraphs, table labels, navigation links |
| Muted ink | `--text-muted` | `text-ink-muted` | `#6F6C64` | Captions, metadata, timestamps, placeholders |
| Inverse ink | `--text-inverse` | `text-ink-inverse` | `#FFFFFF` | Text on solid brand surfaces and dark buttons |
| Subtle border | `--border-subtle` | `border-line` | `#E7E2D8` | Hairline dividers, card boundaries, table rows |
| Strong border | `--border-strong` | `border-line-strong` | `#D4CDC0` | Inputs, selects, secondary buttons, hover borders |
| Brand primary (accent) | `--brand-primary` | `bg-brand` / `text-brand` | `#0F3E2E` | Primary CTA buttons, active tabs/nav, brand wordmark icon, admin rail |
| Brand hover | `--brand-primary-hover` | `bg-brand-hover` | `#16533F` | Hover state on primary CTA buttons |
| Brand soft tint | `--brand-soft` | `bg-brand-soft` | `#EEF5F1` | Selected variants, active chips, subtle brand callouts |
| Brand border | `--brand-border` | `border-brand-border` | `#C9DFD3` | Outlines on brand-tinted banners and badges |
| Success | `--status-success` | `text-status-success` | `#15623A` | Delivered/paid/saved confirmation text & icons (`bg: #EEF7F1`, `border: #C6E5D2`) |
| Info | `--status-info` | `text-status-info` | `#1E4B8A` | In-transit dispatch & info toasts (`bg: #EFF4FB`, `border: #C9DBF2`) |
| Warning | `--status-warning` | `text-status-warning` | `#9A510C` | Pending quotes, edits, after-hours notices (`bg: #FDF5EA`, `border: #F0D7B5`) |
| Danger | `--status-danger` | `text-status-danger` | `#A82424` | Errors, destructive actions, critical logs (`bg: #FDF1F1`, `border: #F2C8C8`) |

---

## Tokens — Typography

**Font Family:** `Figtree` (`400`, `500`, `600`, `700`) loaded via Google Fonts in `index.html`, mapped to both `font-sans` and `font-display`. No other font families are used.

| Role | Size | Weight | Line Height | Tracking | Usage |
|---|---|---|---|---|---|
| Hero Headline (Desktop) | `44–54px` (`text-[46px] lg:text-[54px]`) | `600` | `1.10` | `-0.02em` | Home hero headline |
| Hero Headline (Mobile) | `34px` (`text-[34px]`) | `600` | `1.10` | `-0.02em` | Home hero headline on mobile |
| Page Title | `24–28px` (`text-[24px] sm:text-[28px]`) | `600` | `1.15` | `-0.02em` | Shop, Custom List, Contact, Legal, Account, Section H2s |
| Card / Section Title | `18–20px` (`text-[18px]` / `text-[20px]`) | `600` | `1.25` | `-0.02em` | Bento headings, modal titles, product titles |
| Body Copy | `15px` (`text-[15px]`) | `400` | `1.50`–`1.55` | `0` | Default body text, descriptions |
| Meta / Table Text | `14px` (`text-[14px]`) | `400`–`500` | `1.45` | `0` | Table cells, inputs, list details, secondary copy |
| Small Label | `13px` (`text-[13px]`) | `500` | `1.40` | `0` | Form labels, quiet section eyebrows, filter pills |
| Status Badge | `11–12px` (`text-[11px]` / `text-[12px]`) | `500` | `1.35` | `0` | Status pills and timestamps |

- **Weights rule:** Never use `font-extrabold` (`800`) or `font-black` (`900`).
- **Numeric rule:** Always apply `.num` (`font-variant-numeric: tabular-nums`) to Naira (`₦`) prices, quantities, counts, and timestamps.

---

## Tokens — Spacing & Shapes

- **Spacing Scale:** Standard 4px/8px rhythm (`4`, `8`, `12`, `16`, `20`, `24`, `32`, `48`, `64`, `96px`).
  - Page horizontal padding: `px-4` (`16px` mobile), `sm:px-6` (`24px` tablet), `lg:px-8` (`32px` desktop).
  - Section vertical padding: `py-16 sm:py-24` on storefront sections; `p-5 sm:p-6` inside cards.
- **Corner Radii:**
  - `rounded-control` (`8px` / `--radius-control`): buttons, inputs, selects, icon containers, thumbnails.
  - `rounded-card` (`12px` / `--radius-card`): product cards, form panels, order cards, tables, toasts.
  - `rounded-panel` (`16px` / `--radius-panel`): landing `bento-ui` compartments and modals.
  - `rounded-full`: status badges and small live indicator dots only.
- **Borders:** `1px solid var(--border-subtle)` for containers; `1px solid var(--border-strong)` for interactive controls.
- **Shadows:** One warm-neutral ambient scale (`shadow-subtle`, `shadow-card`, `shadow-elevated`). Never use neon or colored glows.
- **Icons:** `lucide-react` thin outline icons (`strokeWidth={1.75}`) in `currentColor`.
- **Motion:** `cubic-bezier(0.22, 1, 0.36, 1)` (`ease-smooth`), strictly honoring `@media (prefers-reduced-motion: reduce)`.

---

## Components

All shared primitives live in [src/components/ui/](file:///Users/book/Desktop/software/marketbasket-abuja/src/components/ui/index.ts):

- **`Button` (`Button.tsx`):** Variants `primary` (`bg-brand`), `secondary` (`bg-surface border-line-strong`), `ghost`, `danger`; sizes `sm`, `md` (`min-h-[44px]`), `lg` (`min-h-[48px]`); supports `fullWidthOnMobile`, focus-visible ring, disabled, and subtle `active:scale-[0.985]` press.
- **`Card` (`Card.tsx`):** Variants `default` (surface + subtle border + soft shadow), `subtle` (`bg-subtle`), and `bento` (`rounded-panel` for landing feature grids), with `CardHeader`, `CardBody`, `CardFooter`.
- **`Badge` (`Badge.tsx`):** Tones `neutral`, `brand`, `success`, `info`, `warning`, `danger`. Used strictly for meaningful status or counts.
- **`Input`, `Textarea`, `Select`, `FieldLabel` (`Input.tsx`):** Unified `44px` minimum height, `14px` Figtree, tokenized `border-line-strong`, `focus:border-brand`, and `hasError` danger border state.
- **`Tabs` (`Tabs.tsx`):** `pills` and `underline` variants with horizontal scroll (`overflow-x-auto no-scrollbar`) on small screens instead of wrapping.
- **`Table` (`Table.tsx`):** `TableContainer` scrolls cleanly inside its card container on viewports `< 768px` (`-webkit-overflow-scrolling: touch`), with `TableHead`, `TableBody`, `TableRow`, `TableHeaderCell`, `TableCell`.
- **`Modal` (`Modal.tsx`):** `max-h-[90vh]` flex shell with sticky header/footer, internal body scroll, `role="dialog"`, `aria-modal="true"`, Escape-key dismissal, and solid `bg-ink/45` backdrop (no blur).
- **`StatePanel` (`StatePanel.tsx`):** Centered empty, no-results, error, and success state container (`neutral`, `error`, `success`) with icon, clear title, description, and primary next-step action.
- **`ProductCard` (`ProductCard.tsx`):** Consistent `4:3` image frame (`ResilientImage`), calm `16–18px` title, variant selector, primary-ink `₦` price, and touch-friendly quantity + add controls.

---

## Layout

- **Storefront max-width:** `max-w-7xl` (`1280px`) for landing, shop, contact, and account; `max-w-5xl` for Custom List; `max-w-4xl` for Legal pages.
- **Admin workspace:** Fixed `256px` left sidebar (`lg:w-64`) on desktop + `max-w-[1400px]` fluid content area; collapses to a compact top bar with horizontal scrollable tab strip below `1024px`.
- **Breakpoints:** Verified across `360px`, `390px`, `768px`, `1024px`, and `1280px+` with zero horizontal page scroll (`overflow-x: clip` on `html`/`body`).
- **Mobile navigation:** Top navbar shows only the Food Basket logo, Basket button (`≥ 44px`), and Menu button (`≥ 44px`); search, district picker, and all navigation links live inside the mobile drawer (supplemented by the 4-tab `MobileBottomNav`).
- **Landing Bento Grids:** `WhyFoodBasket` and `CustomListBanner` use asymmetrical 12-column CSS grids (`col-span-7`/`5` and `col-span-4` compartments) on `lg:` that collapse cleanly to 1 column on mobile.

---

## Do's and Don'ts

- **Do** use Deep Forest Green (`bg-brand` / `text-brand`) as the single primary accent per screen.
- **Do** keep prices and KPI numbers in primary ink (`text-ink num`), coloring a number only when it signals an error, risk, or discount.
- **Do** left-align copy everywhere except centered empty states (`StatePanel`).
- **Do** maintain at least `44px` tap targets on mobile buttons, links, and form inputs.
- **Don't** add gradients (`bg-gradient-*`), glassmorphism (`backdrop-blur-*`), neon glows, or decorative emojis/sparkle icons.
- **Don't** use `font-extrabold` (`800`), `font-black` (`900`), or wide-tracked all-caps headings (reserve uppercase strictly for tiny `11–12px` status badges if needed).
- **Don't** wrap every piece of text in pills or badges; create hierarchy with Figtree size, weight (`400`/`500`/`600`), spacing, and surface tone.

---

## Agent Prompt Guide

Read `DESIGN.md` before modifying any UI in this project. Use only the semantic color tokens (`bg-canvas`, `bg-surface`, `bg-subtle`, `text-ink`, `text-ink-secondary`, `text-ink-muted`, `border-line`, `bg-brand`, `status-*`) and the shared components in `src/components/ui/`. Keep Figtree (`400`–`700`) as the sole font, avoid gradients/blur/glows/emojis, keep prices in `text-ink num`, and test both `390px` mobile and `1280px` desktop widths with zero horizontal scroll.

---

## Open Questions

1. **Placeholder Paystack Simulator Copy:** `CheckoutModal.tsx` and `QuotationReviewModal.tsx` still contain simulated payment details (`4084 08 •••• •••• 1192`, `9938 1204 88`, `*737*000*4928#`, and `"Simulating automated Paystack card authentication"`). These were preserved verbatim per the visual-only rule; decide when to wire live Paystack Popup/Inline keys to replace them.
2. **External Hero Photography URL:** `Hero.tsx` still references an external `images.unsplash.com` hero banner photo (`photo-1596560548464-f010549b84d7`). All 19 catalog products already use Supabase Storage; consider migrating this single hero image to Supabase Storage too for zero third-party dependency.
3. **AdminDashboard Component Size:** `AdminDashboard.tsx` (~5,400 lines) now uses all unified tokens, weights, and modal surfaces, but its internal tables and buttons could optionally be split into per-tab subcomponents wrapping `src/components/ui/Table` and `Button` in a future refactor without visual change.
