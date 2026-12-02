---
inclusion: always
---

# AgroGrid: Technical Standards

## Stack
- **Framework:** Next.js with the App Router (`src/app`). Do not use the Pages Router.
- **Language:** TypeScript with `"strict": true`. Avoid `any`; use explicit types for domain data.
- **Styling:** Tailwind CSS v4 with the design tokens below, defined as CSS variables in `src/app/globals.css`. Themes switch through `data-theme` on `<html>`, not Tailwind `dark:` variants.
- **Maps:** Leaflet. Use CARTO `dark_all` / `light_all` raster tiles matching the theme when `NEXT_PUBLIC_CARTO_KEY` is set, and otherwise OpenStreetMap tiles with a grayscale CSS filter. Leaflet touches `window`, so load map components with `next/dynamic` and `{ ssr: false }`.

## Design system (monochrome)
All UI edits must use these tokens. Never hardcode other colors in components.

| Token | Dark (default) | Light |
|---|---|---|
| Canvas (`--background`) | `#09090B` | `#FFFFFF` |
| Card surface (`--surface`) | `#111113` | `#FAFAFA` |
| Hover / input surface (`--surface-2`) | `#18181B` | `#F4F4F5` |
| Hairline border (`--border`, always 1px solid) | `#27272A` | `#E4E4E7` |
| Primary text (`--foreground`) | `#FAFAFA` | `#09090B` |
| Secondary text (`--muted`) | `#A1A1AA` | `#52525B` |
| Muted label (`--subtle`) | `#71717A` | `#71717A` |
| Primary button bg / text | `#FFFFFF` / `#09090B` | `#09090B` / `#FFFFFF` |

- **No color on surfaces:** no colored card backgrounds, banners, gradients, or heavy drop shadows. Cards are monochrome with hairline borders.
- **Status:** shown only as an 8px dot inside a monochrome pill with a text label. Dot colors: ACTIVE `#22C55E`, FAULT `#EF4444`, COMPENSATION `#F59E0B`, QUEUED `#71717A`. Status is never shown by color alone.
- **Contrast:** `--subtle` (`#71717A`) is about 4:1 on the dark canvas, below WCAG AA for small text. Use it only for text 18px or larger, icons, and decoration. Small labels use `--muted`.
- **Numbers:** every clock, shift window, queue number, and countdown uses `tabular-nums` so cards align.
- **Type scale:** base body text 15px (`text-[15px]`/`text-sm` for secondary, `text-xs` only for credits and captions). Headings: page 20-24px semibold, section 16px semibold, KPI values 24-28px. Clocks and countdowns may go larger but stay `tabular-nums`.
- **Spacing:** 4px grid. Cards use `p-4` (`p-5` from `md`), sections are separated by `space-y-8`, grids use `gap-4` (`gap-6` from `lg`). Leave at least 16px between any overlay and the viewport edge.
- **Overflow:** no horizontal scroll at any width from 320px. Popups, sheets and drawers must fit the viewport (`max-h-[calc(100dvh-2rem)]`, `max-w-[calc(100vw-2rem)]`, inner `overflow-y-auto`), and long text wraps (`min-w-0`, `break-words`) instead of pushing layout wider.
- **Layout:** desktop (`md:`+) has a fixed 240px sidebar and a `max-w-6xl mx-auto px-6 py-6` workspace. Mobile has a 56px top bar with `border-b` and a 64px bottom navigation bar. Touch targets stay at least 44x44.

## Core logic
- Shift rotation and fault compensation math must be **pure, deterministic functions**:
  - No `Date.now()`, `new Date()` without arguments, `Math.random()`, I/O or mutation of inputs inside them.
  - Pass the current time and all other inputs as arguments.
  - Keep them in a separate module (for example `src/lib/`), with no React or browser dependencies.
- Handle the 22:00-06:00 block crossing midnight explicitly.
- Cover these functions with unit and property-based tests.

## Next.js note
- This project's Next.js version may differ from what you know. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code.