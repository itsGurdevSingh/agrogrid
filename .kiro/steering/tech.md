
# AgroGrid: Technical Standards

## Stack
- **Framework:** Next.js with the App Router (`src/app`). Do not use the Pages Router. `cacheComponents` is on: read `params` and `useSearchParams` inside a `<Suspense>` boundary, and give dynamic routes `generateStaticParams`.
- **Language:** TypeScript with `"strict": true`. Avoid `any`; use explicit types for domain data.
- **Styling:** Tailwind CSS v4 with the design tokens below, defined as CSS variables in `src/app/globals.css`. Themes switch through `data-theme` on `<html>` (`day` is the default, `night` is the dark theme), not Tailwind `dark:` variants.
- **Fonts:** Inter for English and Mukta Mahee for Punjabi, loaded with `next/font/google` (`--font-inter`, `--font-mukta-mahee`).
- **Maps:** Leaflet inside the Find feeders screen. Use CARTO `dark_all` / `light_all` raster tiles matching the theme when `NEXT_PUBLIC_CARTO_KEY` is set, and otherwise OpenStreetMap tiles with a grayscale CSS filter. Leaflet touches `window`, so load map components with `next/dynamic` and `{ ssr: false }`. Pins and zones are monochrome.

## Source of truth: Figma
The design source of truth is the Figma file "kiro", page "agrogrid" (v0.1, file key `CWwcsuUjPM0q5Zr5L2EREa`). Screens are built to the desktop and mobile frames and stay fluid between them. When code and Figma disagree, Figma wins; change the design first, then the code. Icons are the Figma SVG paths, kept as `currentColor` components in `src/components/icons/mono.tsx`.

## Design system (AgroGrid Mono)
All UI uses these tokens. Never hardcode other colors in components.

| Token | Day (default) | Night |
|---|---|---|
| Page (`--page`) | `#FAFAFA` | `#101010` |
| Panel / chrome (`--panel`) | `#FFFFFF` | `#101010` |
| Soft fill (`--soft`) | `#F0F0F0` | `#1B1B1B` |
| Hairline (`--line`, always 1px) | `#D8D8D8` | `#454545` |
| Text (`--ink`) | `#141414` | `#FFFFFF` |
| Secondary text (`--muted`) | `#555555` | `#D4D4D4` |
| Text on ink (`--on-ink`) | `#FFFFFF` | `#141414` |
| Live-power card (`--hero`) | `#141414` | `#141414` with a `#555555` edge |
| Hero text / muted / pill / line | `#FFFFFF` / `#D4D4D4` / `#2A2A2A` / `#555555` | same |
| Scheduled-cut marker (`--cut`) | `#E85C63` | same |
| Weekly highlight (`--highlight`, `--highlight-line`) | `#CDEDE2`, `#18745A` | `#17352B`, `#3DA382` |

Tailwind names: `bg-page`, `bg-panel`, `bg-soft`, `border-line`, `text-ink`, `text-muted`, `bg-ink text-on-ink`, `bg-hero`, `text-hero-ink`. The older names (`bg-surface`, `text-foreground`, `border-border`) still resolve and are used only by the Operator panel and the map styles.

- **Type scale (utilities in `globals.css`):** `t-title` 44 / 34 / 30px, `t-display` (countdown) 76 / 54 / 46px, `t-headline` 46px, `t-section` 20px, `t-row` 16px, `t-body` 15px, `t-small` 14px, `t-control` 14px semibold, `t-label` 12px semibold. Steps happen at 768px and 360px.
- **Controls:** primary actions are 48px tall with an 8px radius; secondary and soft actions are 44px with a 10px radius. Panels use a 12px radius and the live-power card 16px. Borders and dividers are 1px.
- **Spacing:** 4px grid. Gutters are 20px on mobile and 40px from `md`. Sections are 24-32px apart.
- **Status is never color alone:** show it as words with a symbol (`● Power on`, `○ Power off`, `! Fault reported`) inside a pill. Pills are monochrome.
- **Numbers:** clocks, windows and countdowns use `tabular-nums` (set on `body`).
- **Overflow:** no horizontal scroll at any width from 320px. Dialogs fit the viewport (`max-h-[calc(100dvh-2rem)]`, `max-w-[calc(100vw-2rem)]`, inner scroll) and long text wraps (`min-w-0`, `break-words`).
- **Layout:** from `md` there is a fixed 216px nav rail, a top bar with a breadcrumb, and content up to 1144px wide. Below `md` there is a top bar and a bottom bar with four tabs. A 320px supporting column sits beside the primary column from `lg`. Touch targets stay at least 44x44.

## Routes
`/` Today, `/feeders` My feeders, `/feeders/find` Find feeders, `/feeders/[feederId]` Feeder detail, `/schedule` Weekly schedule, `/faults` and `/faults/[feederId]`, `/alerts`, `/report`, `/reports`, `/help`, `/settings`, `/setup`. `/operator` is the staff panel and renders outside the farmer shell. `/map` redirects to `/feeders/find`.

## Core logic
- Shift rotation and fault compensation math must be **pure, deterministic functions**:
  - No `Date.now()`, `new Date()` without arguments, `Math.random()`, I/O or mutation of inputs inside them.
  - Pass the current time and all other inputs as arguments.
  - Keep them in a separate module (for example `src/lib/`), with no React or browser dependencies.
- Planned cuts live in src/lib/planned-cuts.ts (types, validation, ctiveCut, upcomingCut) and are stored in the substation state as plannedCuts (optional, so older stored states still load).
- View models for screens (`src/lib/feeder-view.ts`, `src/lib/weekly.ts`) follow the same rules.
- Handle the 22:00-06:00 block crossing midnight explicitly.
- All days, blocks and shown times use the village wall clock, India Standard Time (UTC+05:30): `WALL_CLOCK_OFFSET_MS` in `src/lib/schedule-engine.ts`. Use `localDayStart`, `localDayFraction`, `toWallInput` and `fromWallInput` instead of UTC arithmetic.
- Cover these functions with unit and property-based tests.

## Next.js note
- This project's Next.js version may differ from what you know. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code.
- After adding a Tailwind `@utility` to `globals.css`, restart `next dev`; hot reload does not pick up new utilities.

