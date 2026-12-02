# Design Document

## Overview

AgroGrid MVP is a client-only Next.js (App Router) application. There is no backend: the authoritative "live" state for the demo (feeder statuses, faults, compensation windows, rotation sequence, operator action log, Demo_Clock) lives in a single shared state store that is persisted to `localStorage` and synchronized across browser tabs of the same browser via the Storage event. Farmer preferences (Watchlist, Alert_Subscriptions, language, notification log) are separate `localStorage`-backed stores so that farmer personalization and substation state can evolve independently (Requirement 5.6).

All scheduling and compensation math (block lookup, queue ordering, rotation advancement, outage-to-compensation conversion, status derivation) is isolated in a dependency-free `src/lib/schedule-engine` module of pure functions, per the `tech.md` steering rule. These functions take the current time and all other facts as explicit arguments, never reading `Date.now()`, `Math.random()`, or touching the DOM/`window`. React components and Zustand-style stores call into this module but contain no scheduling arithmetic themselves.

The UI splits into three areas under the App Router:

- `/` (Dashboard) and farmer routes (`/feeders`, `/my-feeders`, `/fairness`, `/settings`) — the Farmer_App, bilingual, with Night and Daylight themes.
- `/operator` — the PIN-gated Operator_Panel, English-only.
- Shared layout providing the Translation_Layer, theme, preferences, and the shared-state provider to both, plus the farmer app shell (Navigation_Rail / Bottom_Bar).

The latest revision (Requirements 18-32) adds: an app shell, a 12-column Dashboard, an inline SVG icon set, a Settings store and page, a pure `formatTime` helper, a CSS-variable theme mechanism applied before first paint, redesigned map controls with attribution, map search (local plus Nominatim), Locate Me with a simulated pin, a Contact_Sheet, a field-report drawer backed by an IndexedDB repository, and operator review of reports with an Unknown-to-Known fault upgrade. New decision-heavy logic stays in pure `src/lib` modules. Side-effecting code (IndexedDB, `fetch`, geolocation, `BroadcastChannel`) lives in `src/services` or `src/store` and receives its dependencies by injection so it can be tested without a browser.

**Third revision (Requirements 33-39).** The visual language becomes strictly monochrome (CSS variable tokens, hairline borders, an 8px status dot inside a pill as the only status color), the navigation becomes a fixed 240px Sidebar with a four-entry mobile bottom bar, and the screens are consolidated: Overview replaces the Dashboard, All Feeders, My Feeders, and Fair Schedule screens, a slide-over Feeder_Detail_Drawer carries the detail content, and the map moves to `/map` with a CARTO or OpenStreetMap tile source chosen by a pure helper. The redirects, operator table layout, and segmented Settings controls are covered under "Architecture additions (Requirements 33-39)". Where this section's text about the five-entry rail, the Dashboard, or the in-page map conflicts with that later section, the later section wins.

Because this version of Next.js enforces `ssr: false` only inside Client Components (see `node_modules/next/dist/docs/01-app/02-guides/lazy-loading.md`, "Skipping SSR"), every Leaflet-using component is itself marked `'use client'` and is imported into pages via `next/dynamic` from a small client-only wrapper, never from a Server Component directly.

## Architecture

```mermaid
graph TD
    subgraph "src/lib (pure, no React/browser)"
        SE[schedule-engine.ts]
        COMP[compensation.ts]
        VAL[validation.ts]
        I18NLIB[translate.ts]
        GEO[geo.ts - point-in-polygon, nearest-line]
        SEARCH[search.ts]
    end

    subgraph "src/store (client, side-effecting)"
        SUBSTATE[substationStore - feeders, faults, compensation, rotation, operator log, DemoClock]
        WATCHLIST[watchlistStore]
        SUBS[subscriptionStore]
        NOTIF[notificationStore]
        LANG[languageStore]
    end

    subgraph "src/app (App Router)"
        LAYOUT[RootLayout: providers, Night Theme, Language Toggle]
        ALLFEEDERS["/feeders (All Feeders)"]
        MYFEEDERS["/my-feeders"]
        FAIRNESS["/fairness"]
        OPERATOR["/operator (PIN gated)"]
    end

    SUBSTATE --> SE
    SUBSTATE --> COMP
    SUBSTATE --> VAL
    WATCHLIST --> GEO
    WATCHLIST --> SEARCH
    ALLFEEDERS --> SUBSTATE
    ALLFEEDERS --> SUBS
    MYFEEDERS --> SUBSTATE
    MYFEEDERS --> WATCHLIST
    FAIRNESS --> SE
    OPERATOR --> SUBSTATE
    LAYOUT --> LANG
    SUBSTATE -->|state change| NOTIF
    NOTIF -->|Alert_Event| TOAST[Toast_Banner]
    NOTIF -->|Alert_Event| WEBNOTIF[Web Notification]
```

### Architecture additions (Requirements 18-32)

```mermaid
graph TD
    subgraph "src/lib (pure)"
        FT[format-time.ts]
        PREF[preferences.ts]
        PS[place-search.ts - key, url, rate scheduler]
        MEDIA[media.ts - size/type validation]
        REP[reports.ts - metadata validate, sort, filter]
        SUM[summary.ts - Summary_Tile counts]
        UPG[fault-upgrade.ts]
    end
    subgraph "src/services (side effects, injected deps)"
        NOM[nominatim.ts - fetch client + cache]
        REPO[report-repository.ts - IndexedDB + BroadcastChannel]
    end
    subgraph "src/store"
        PREFSTORE[preferencesStore]
        SUBSTATE2[substationStore + upgradeFaultToKnown]
    end
    subgraph "src/components"
        SHELL[shell/AppShell, NavRail, BottomBar]
        ICONS[icons/*.tsx]
        DASH[dashboard/*]
        MAPUI[map/MapControls, MapSearch, AttributionCredit, YouMarker]
        SHEET[ContactSheet]
        DRAWER[ReportDrawer, ReportList]
    end
    PREFSTORE --> PREF
    PREFSTORE --> FT
    NOM --> PS
    MAPUI --> NOM
    MAPUI --> SEARCH
    DRAWER --> MEDIA
    DRAWER --> REPO
    REPO --> REP
    SUBSTATE2 --> UPG
    DASH --> SUM
```

**Theme mechanism (R21, R23).** The active theme is the `data-theme="night" | "day"` attribute on `<html>` (stored values stay `night` and `day`; Settings labels them Dark and Light per R23.8 and R38.4). `globals.css` defines the palette as CSS custom properties under `:root[data-theme="night"]` and `:root[data-theme="day"]`, and Tailwind colors reference those variables (for example `bg-surface`, `text-fg`, `border-border`). The palette values are now the monochrome tokens of R33; see "Design tokens" below. `layout.tsx` renders a small inline `<script>` in `<head>` that reads the stored preferences key (`agrogrid.preferences.v1`), validates the theme value inline, and sets `data-theme` (and `lang`) on `<html>` before first paint. An invalid or missing value yields `night`. `<html>` carries `suppressHydrationWarning` because the attribute is set before React hydrates. The preferences store updates the attribute on every change, so no reload is needed. Leaflet tiles use a CSS filter on the tile pane in night mode (`.agrogrid-map[data-theme] .leaflet-tile-pane`) and no filter in day mode, while Feeder lines and zones use theme-aware stroke variables.

**Preferences (R21, R22).** `preferencesStore` follows the existing `persistedStore.ts` pattern: validated read from `localStorage`, write within 1 second, `storage` event listener for cross-tab propagation. It owns `{ timeFormat, language, theme }`. The existing `languageStore` becomes a thin selector over `preferencesStore` (the old `agrogrid.language` key is read once as a migration source if the preferences key is absent). All times flow through `useFormatTime()`, a hook that binds `formatTime` to the current preferences.

**App shell (R18, amended; see "Architecture additions (Requirements 33-39)").** `AppShell` is rendered by `layout.tsx` for all routes except `/operator`. At `min-width: 768px` (`md:`) it shows the fixed 240px `Sidebar`; below that it shows a 56px `MobileTopBar` and a 64px `BottomBar`. Both navigations have exactly four entries: Overview (`/`), Live Map (`/map`), Operator (`/operator`), Settings (`/settings`). The earlier five-entry `NavRail` and the `lg` breakpoint are superseded.

**Overview (R19, amended).** `src/app/page.tsx` renders `OverviewScreen` (the former `DashboardScreen`): a three-column KPI strip, an optional "My Saved Feeders" grid, and an "All Substation Feeders" grid. The four-tile `SummaryRow`, the 12-column grid, and the `DetailStage` are superseded by the KPI strip and the Feeder_Detail_Drawer. Selecting a card opens the drawer and stores `selectedFeederId` in component state only.

**Icons (R20).** `src/components/icons/` holds one inline SVG component per icon (feeder, tubewell, transformer, power line, lineman, bell, make-up power, fault, map pin, location, settings, and the four statuses). Each takes `title?: string`. With a title it renders `role="img"` and `<title>`; without one it renders `aria-hidden="true"`. No external icon font or image is requested.

**Map additions (R24-R27).** `MapClient.tsx` keeps its custom `SafeMapContainer` (which creates and destroys the Leaflet map imperatively and survives React strict-mode double mounting). It is configured with `zoomControl: false` and `attributionControl: false`. The new overlays are plain React siblings positioned over the map container: `MapControls` (zoom in, zoom out, Locate Me), `MapSearch`, `AttributionCredit` plus `InfoButton`, and `YouMarker` (a Leaflet `divIcon`). They talk to the Leaflet map through a `MapHandle` (`zoomIn`, `zoomOut`, `flyTo`, `fitBounds`) exposed by `SafeMapContainer` via a ref callback. `MapProps` gains `selectedFeederId`, `highlightedFeederId`, `youPosition`, `simulatePinArmed`, and `onZoomToFeeder`. Attribution state is a small pure reducer, `attributionReducer(state, event)`, with events `appear`, `timeout`, `interact`, `infoPressed`; the component schedules a 5-second timer on `appear` and `infoPressed`.

**Place search (R25).** `src/lib/place-search.ts` is pure: `normalizeQuery`, `cacheKey`, `buildNominatimUrl`, and `nextAllowedTime(lastRequestMs, nowMs, minIntervalMs)`. `src/services/nominatim.ts` creates a client from `{ fetch, now, sleep }` (all injected), holding an in-memory `Map` cache and the `lastRequestMs`. It sends only on explicit `submit(text)`, delays to honour 1 request per second, aborts after 10 seconds, and maps failures to `{ kind: 'unavailable' }`. Typing never calls it; typing calls only the pure local `searchItems`.

**Locate Me and simulated pin (R26).** A `useLocate` hook wraps `navigator.geolocation.getCurrentPosition` and returns a discriminated result (`position | denied | unavailable`). A pure `identifyFeeder(point, feeders)` in `geo.ts` returns `{ kind: 'inside', feederId } | { kind: 'nearest', feederId, distanceMeters }`. The position lives in component state only and is never written to storage or sent anywhere. When `simulatePinArmed` is true, `onMapTap` places the pin instead of its normal action.

**Contact_Sheet (R28).** `ContactSheet` is a modal dialog rendered in a portal with a focus trap. It restores focus to the trigger on close (Escape, backdrop tap, or close button). Copy uses `navigator.clipboard.writeText` and falls back to showing selectable text plus a manual-copy message. `telHref(phone)` already exists in `src/lib/tel.ts`.

**Field reports (R29-R31).** `ReportDrawer` is a controlled form. Previews use `URL.createObjectURL`; a `usePreviewUrl(file)` hook revokes the URL on file replacement, close, submit, and unmount. `src/lib/media.ts` validates type and size. `src/services/report-repository.ts` wraps IndexedDB (database `agrogrid-reports`, object store `reports` keyed by `id`, index `byFeeder`). Metadata and the media `Blob` are stored in the same record. After every write or clear, the repository posts `{ type: 'reports-changed' }` on a `BroadcastChannel('agrogrid-reports')`. Where `BroadcastChannel` is missing it writes a timestamp to `localStorage` key `agrogrid.reports.ping`, which other tabs observe through the `storage` event. `useReports()` subscribes to either signal and reloads. `ReportList` creates object URLs for stored blobs and revokes them on unmount or when the entry leaves the view.

**Operator review and upgrade (R32).** `substationStore` gains `upgradeFaultToKnown(feederId, reason, etaMs, nowMs)`, which calls the pure `upgradeFault` in `src/lib/fault-upgrade.ts`, replaces the fault in state, appends an `operatorLog` entry with action `FAULT_UPGRADED_TO_KNOWN`, and passes the old and new derived state through the existing transition diff so that FAULT and SCHEDULE_CHANGE alert events are raised for subscribed Feeders only.

## Architecture additions (Requirements 33-39)

This revision restyles the existing application and reshuffles its screens. It adds no new state store, no new persisted key, and no new service. Stores, `src/lib` engines, the report repository, and the Nominatim client are unchanged. New code is limited to presentational components, one CSS token layer, and three small pure helpers (`tileSource`, `resolveLegacyRoute`, an extended `summarize`).

```mermaid
graph TD
    subgraph "src/lib (pure)"
        TS[tile-source.ts - tileSource]
        RR[routes.ts - resolveLegacyRoute, NAV_PATHS]
        SUM2[summary.ts - summarize + activeFeederId]
        FS[schedule-engine.fairnessSchedule - reused]
    end
    subgraph "Shell"
        LAY[layout.tsx - theme init script]
        SB[Sidebar md+]
        TB[MobileTopBar below md]
        BB[BottomBar below md]
    end
    subgraph "Overview /"
        OV[OverviewScreen]
        KPI[KpiStrip + KpiCard x3]
        FC[FeederCard fixed 3 rows]
        SP[StatusPill]
        FDD[FeederDetailDrawer]
    end
    subgraph "Live Map /map"
        MS[MapScreen]
        MV[MapView -> MapClient/SafeMapContainer]
        FST[FeederStrip]
        CR[MapCredit + InfoButton]
    end
    OV --> KPI --> SUM2
    OV --> FC --> SP
    FC -->|onSelect| FDD
    FDD --> FS
    FDD --> FLC[FaultLinemanCard content]
    FDD --> CS[ContactSheet]
    FDD --> RD[ReportDrawer + ReportList]
    MS --> MV --> TS
    MS --> FST
    MV --> CR
    MV -->|Details| FDD
    LAY --> SB
    LAY --> TB
    LAY --> BB
```

### Design tokens (R16, R23, R33)

`globals.css` is rewritten so the palette is exactly the steering table. Token names that existing components already use keep working; new names are added.

| CSS variable | Night (`data-theme="night"`) | Day (`data-theme="day"`) | Tailwind utility |
|---|---|---|---|
| `--background` | `#09090B` | `#FFFFFF` | `bg-background` |
| `--surface` | `#111113` | `#FAFAFA` | `bg-surface` |
| `--surface-2` (new) | `#18181B` | `#F4F4F5` | `bg-surface-2` |
| `--border` | `#27272A` | `#E4E4E7` | `border-border` |
| `--foreground` | `#FAFAFA` | `#09090B` | `text-foreground`, `text-fg` |
| `--muted` | `#A1A1AA` | `#52525B` | `text-muted`, `border-muted` |
| `--subtle` (new) | `#71717A` | `#71717A` | `text-subtle` |
| `--primary` / `--on-primary` (new) | `#FFFFFF` / `#09090B` | `#09090B` / `#FFFFFF` | `bg-primary text-on-primary` |
| `--dot-active` (new) | `#22C55E` | `#22C55E` | `bg-dot-active` |
| `--dot-fault` (new) | `#EF4444` | `#EF4444` | `bg-dot-fault` |
| `--dot-compensation` (new) | `#F59E0B` | `#F59E0B` | `bg-dot-compensation` |
| `--dot-queued` (new) | `#71717A` | `#71717A` | `bg-dot-queued` |

Compatibility aliases keep unmigrated class names from breaking the build while components are converted: `--accent: var(--primary)`, `--on-accent: var(--on-primary)`, `--danger: var(--foreground)`, and `--status-active|queued|fault|compensation` pointing at the matching `--dot-*` value. After migration, no component may use `bg-status-*`, `text-status-*`, `border-status-*`, `bg-danger`, or `border-danger` on a surface, because those would be colored surfaces or text (R16.2, R33.4). A grep check in the test suite (see Testing Strategy) enforces this. The aliases are removed once the grep check passes with them removed.

Rules the CSS and components follow:

- `--border` is always a `1px solid` hairline (`border border-border`). The previous `border-2` card borders are replaced.
- `--subtle` is used only on text of 18px or larger, on icons, and on decoration (R16.4). The base font is 18px, so `text-subtle` is allowed on body-size text only for large labels such as `text-lg`; small labels use `text-muted`.
- Focus ring: `:focus-visible { outline: 2px solid var(--foreground); outline-offset: 2px; }`. The yellow accent is removed.
- **Interactive control outlines.** The hairline `--border` (`#27272A` on `#09090B`) is far below the 4.5:1 contrast R16.3 and R23.4 require for "interface component boundaries". The design resolves this by role: `--border` is used only for decorative containers (cards, table rules, separators). Every interactive control (button, input, segmented control, toggle) has a boundary of `border-muted` (`#A1A1AA` on `#09090B` is about 8.2:1; `#52525B` on `#FFFFFF` is about 7.6:1) or a `--primary` fill. This reading keeps both the hairline card rule and the contrast rule satisfiable. If the requirement is meant to cover card edges too, R16.3 and R23.4 must be relaxed for decorative borders; flagged for the next requirements pass.
- Shadows: `shadow-lg` on drawers and sheets is removed; the surface and hairline provide separation.
- `StatusPill`, map zone strokes, and the Status_Pill-style label inside `.agrogrid-zone-label` are the only users of `--dot-*`.
- The hardcoded blue `#2563eb` / `#1e3a8a` / `#ffffff` in the You_Marker CSS is replaced: ring and dot use `var(--foreground)` with a `var(--background)` border, and the "You" label uses `bg-primary text-on-primary`.
- `viewport.themeColor` and `colorScheme` in `layout.tsx` stay `#09090B` and `dark` (the default theme); a runtime `theme-color` update for Daylight Mode is not required for the MVP.

Tailwind v4 mapping is declared in the existing `@theme inline` block (no `tailwind.config`): `--color-surface-2`, `--color-subtle`, `--color-primary`, `--color-on-primary`, `--color-dot-active|fault|compensation|queued` are added next to the existing `--color-*` entries. Theme switching stays on `data-theme`; no `dark:` variants are used.

### Z-index scale

Seven layers, defined once as CSS variables in `globals.css` and consumed with Tailwind v4 arbitrary-property classes (for example `z-(--z-drawer)`). The existing literal values for the Contact_Sheet, Report_Drawer (`z-50`), and Toast_Banner (`z-[60]`) are kept.

| Layer | Variable | Value | Used by |
|---|---|---|---|
| Map internals | (Leaflet) | 200-700 inside an isolated stacking context | Leaflet panes |
| Map chrome | `--z-map-chrome` | 10 | Map_Controls, search, FeederStrip, credit, Info_Button, locate card |
| App chrome | `--z-chrome` | 30 | Sidebar, MobileTopBar, BottomBar |
| Detail drawer | `--z-drawer` | 40 | FeederDetailDrawer, NotificationDrawer backdrop |
| Sheets and modals | `--z-sheet` | 50 | ContactSheet, ReportDrawer, operator confirm dialogs |
| Toast | `--z-toast` | 60 | ToastHost |

The Live_Map container has `isolate` (`isolation: isolate`) so Leaflet's own panes (which use z-indexes up to 700) cannot climb above the Sidebar or drawers (R35.2). Because the Contact_Sheet and Report_Drawer open from inside the Feeder_Detail_Drawer, they sit one layer above it. This is consistent with R34.9 and R35.2 ("below the drawer and any modal" refers to the map layers).

### App shell: Sidebar, top bar, bottom bar (R18, R37)

- `src/components/shell/nav-items.ts` exports `NAV_ITEMS` with four entries: `{ href: '/', labelKey: 'nav.overview', Icon: HomeIcon }`, `{ href: '/map', labelKey: 'nav.map', Icon: MapPinIcon }`, `{ href: '/operator', labelKey: 'nav.operator', Icon: LinemanIcon }`, `{ href: '/settings', labelKey: 'nav.settings', Icon: SettingsIcon }`. `OPERATOR_ITEM` is folded into the list. `RAIL_WIDTH_PX` becomes `SIDEBAR_WIDTH_PX = 240`, and `BOTTOM_BAR_HEIGHT_PX` becomes 64. New constant `TOP_BAR_HEIGHT_PX = 56`. `isActivePath` is unchanged.
- `Sidebar.tsx` (replaces `NavRail.tsx`): `hidden md:flex fixed inset-y-0 left-0 w-60 flex-col border-r border-border bg-surface` and `z-(--z-chrome)`. Header: the Active_Substation name (translation key `shell.substation`, single substation per A10) with the Notification Bell at its right. Entries are 48px-tall links with icon, text label, `aria-current="page"` and, for the active entry, `bg-surface-2` plus a 2px left bar in `--foreground`, so the active state is not color-only (R18.4).
- `MobileTopBar.tsx` (replaces `AppHeader.tsx`): `md:hidden fixed inset-x-0 top-0 h-14 border-b border-border bg-background z-(--z-chrome)` with the current page title (from a `pathname -> titleKey` lookup) and the Notification Bell with its Unread_Badge. The operator link that lived in the header overflow is removed because Operator is now a main entry.
- `BottomBar.tsx`: `md:hidden fixed inset-x-0 bottom-0 h-16 border-t border-border bg-background z-(--z-chrome)` with four equal 48px-minimum entries, each with icon and label.
- `AppShell.tsx` content wrapper: `md:pl-60` beside the Sidebar; inner workspace `mx-auto max-w-6xl px-6 py-6` (R18.10, R37.3). On mobile it adds `pt-14` and `pb-[calc(4rem+env(safe-area-inset-bottom))]` so the last row clears the bottom bar (R18.8). `/operator` still renders without the shell (English-only panel, own layout); `OperatorGate` renders a "Back to Overview" link so the panel is not a dead end. This keeps R37.3 true for farmer-facing screens.
- Touch targets: the shell uses 48px targets, which satisfies the 44px minimum in R37.4 and the 48px minimum in R18.5.

### Status pill and feeder card (R16.7-16.9, R19.8, R19.12)

`StatusPill` replaces `StatusBadge`: `inline-flex h-8 items-center gap-2 rounded-full border border-border bg-surface-2 px-3 text-base font-semibold text-foreground`, containing an 8px dot `span` (`h-2 w-2 rounded-full bg-dot-*`, `aria-hidden`), the existing status icon (kept so status is never color-only, R16.8), and the translated status label. `StatusBadge` becomes a re-export during migration and is then deleted.

`FeederCard` keeps its file and prop interface (`feeder, status, nowMs, queuePosition, activeEndMs, nextStartMs, compensation, onPin, onSelect, showBell, showContact, showPin`) and is rebuilt as a fixed three-row card. `onZoom` is removed because the zoom control moves to the map FeederStrip. The card root is `rounded-lg border border-border bg-surface p-4 h-[11rem] flex flex-col justify-between` (11rem at the 18px root is 198px; this is tall enough for three rows with a 48px bottom row, and Punjabi text is clamped with `truncate` so it cannot grow the card). Colored left accent bar and `border-status-*` make-up chip are removed.

```text
Row 1: [FeederIcon] Name (truncate) / Transformer_ID (text-muted, small)      [StatusPill][Pin 48px][Bell 48px]
Row 2: Block window "06:00 - 14:00" (tabular-nums, text-3xl)   | countdown (tabular-nums, 32px) OR Make-up power badge
Row 3: Queue turn "Turn 2" OR fault summary (Cause known/not known yet)     [Details][Contact Lineman]
```

- Row 1: the Transformer_ID shown is the first Transformer_ID in `feeder.transformers`. R20.2 forbids raw Transformer_IDs outside search results; the requirements (R19.8) put it on the card, so the card shows it as the label "Transformer" plus the ID, and R20.2 is read as covering IDs outside the feeder card and search. Flagged for the next requirements pass.
- Row 2 left: the block window uses `formatTime` on the Feeder's current or next block start and end. The window shown is the active block for ACTIVE and COMPENSATION (compensation uses the Compensation_Window), and the next block for QUEUED. Row 2 right: the timer logic is unchanged from the current card (`timerLabel`, `targetMs`, `formatRemaining`). When a Compensation_Window exists, a monochrome badge (`border border-border rounded-full`, `MakeUpPowerIcon`, "Make-up power" label, time range) replaces the countdown if the status is not COMPENSATION and shares the row when it is.
- Row 3 left: `Turn n`, or when `status === 'FAULT'`, the fault category label ("Cause known" or "Cause not known yet"), followed by the Lineman name (decision D3). Row 3 right: `Details` (calls `onSelect`) and `Contact Lineman`, both 48px high with `border-muted`.
- Report field issue button: moves into the Feeder_Detail_Drawer (R34.6). R29.1 also asks for it on the card; the card shows no extra row, so the requirement is satisfied by the drawer and flagged. The `ReportDrawer` mount inside `FeederCard` is removed.
- Card activation: the whole card is a `button`-like region only through the `Details` button and a click handler on the root (pointer convenience, as today). Keyboard users use `Details`.
- The card never renders `feeder.lineman.phone`. `ContactSheet` is mounted inside the card as today, with the existing `stopPropagation` wrapper.

**Decision D3 (Lineman name on card).** R9.9 and R28.1 require the Lineman name on every card; R19.8 fixes three rows and lists no Lineman name. The design puts the name in Row 3 left next to the queue position or fault summary: `Turn 2 · <name>`. For FAULT the left text is `<fault summary> · <name>`. Text truncates with an ellipsis and exposes the full text through `title`. This satisfies both requirements without a fourth row.

### KPI strip (R19.2-19.5)

`KpiStrip` replaces `SummaryRow`. It is a `grid grid-cols-3 gap-4` (stays three columns at 360px because each KPI card has `min-w-0` and truncates; values use `text-xl` on mobile and `text-3xl` at `md:`), with three `KpiCard`s of identical height (`h-28`): `rounded-lg border border-border bg-surface p-4`.

| Card | Content |
|---|---|
| Active Feeder | Feeder name and its `StatusPill`; or "No feeder is running" when `summary.activeFeederId` is undefined |
| Next in Queue | Name of `summary.next.feederId` and `formatRemaining(next.startMs - now)`; or a dash when absent |
| System Status | `summary.faults` with the fault icon and label, and `summary.makeUpWindows` with the make-up icon and label |

`summarize` in `src/lib/summary.ts` gains `activeFeederId?: FeederId` (the first feeder in queue order whose status is `ACTIVE`; the existing `running` count is kept). The existing `next` rule (first `QUEUED` feeder in queue order) is unchanged. `SummaryTile.tsx` is deleted.

### Overview composition (R19, R4, R18.9)

`OverviewScreen` (renamed from `DashboardScreen`, same row-building `useMemo` over `getEffectiveStatuses`, `getQueueOrder`, `projectedStartTime`, `resolveBlockForTime`) renders, top to bottom:

1. `KpiStrip`.
2. "My Saved Feeders" section, only when the Watchlist is non-empty: `grid grid-cols-1 md:grid-cols-2 gap-4` with the saved feeders' cards in queue order.
3. "All Substation Feeders": the same grid with all four cards in queue order.

Both sections reuse one `FeederCard` component and the same rows array, so there is no second source of truth. Clicking a card or `Details` calls `openFeeder(id)`, which sets `selectedId` and renders `<FeederDetailDrawer feederId={selectedId} onClose=... />`. The opener element is stored in a ref so focus can return to it (R34.8).

**Pinning methods relocated (R4, R27).** The three pinning methods now live as follows:

| Method | Location | Implementation |
|---|---|---|
| Tap feeder on the map | `/map` | `MapScreen` handles `onPin` from the popup (`addFeeder` from `watchlistStore`, no confirmation per R27.6) |
| Locate Me / Simulate field pin | `/map` | existing `useLocate`, `identifyFeeder`, `LocateCard`, `YouMarker` |
| Search | `/map` (required) and Overview (optional) | `MapSearch` on the map; on Overview a compact `PinSearch` box using `searchItems` and `addFeeder` is optional and may be omitted from the first implementation |

Each `FeederCard` also has a one-tap `PinButton`, so Overview can pin and unpin directly. `PinTools.tsx` (the My Feeders panel with all three methods) is deleted. Its pure helper `resolveMapTap` moves to `src/lib/geo.ts` as an export (no logic change) because `/map` now uses it. The "empty watchlist instructions" requirement (R4.15) changes to: when the Watchlist is empty, Overview shows a one-line hint under "All Substation Feeders" ("Tap the pin on a feeder, or use Live Map to find your field") and the "My Saved Feeders" section is omitted (R19.1). The three-method instruction text stays on `/map` in a small collapsible help line.

### Feeder detail drawer (R34)

`src/components/dashboard/FeederDetailDrawer.tsx` (replaces `DetailStage`). It composes existing content; it does not copy logic.

```mermaid
graph TD
    D[FeederDetailDrawer - portal, focus trap] --> H[Header: name, StatusPill, close button]
    D --> F[FairnessWeek - fairnessSchedule rows for this feeder]
    D --> L[FaultLinemanCard content]
    D --> C[Lineman contact card: name, Copy Number, Call Lineman]
    D --> R[Report field issue button -> ReportDrawer]
    D --> P[ReportList feederId]
```

- Container: portal to `document.body`; `fixed inset-0 z-(--z-drawer)`; backdrop `bg-background/80` (opacity of a token, not a new color); panel `fixed inset-y-0 right-0 w-full md:max-w-md border-l border-border bg-surface overflow-y-auto`. Below `md` it is `inset-0` full-screen (R34.1). It does not change the URL (R34.2).
- Focus and dismissal: a shared hook `useModalA11y({ open, onClose, containerRef, returnFocusRef })` is extracted from the Tab-key focus trap, Escape handler, outside-tap handler, and focus-return code currently duplicated in `ContactSheet.tsx` (line 82) and `ReportDrawer.tsx` (line 121). `ContactSheet`, `ReportDrawer`, and `FeederDetailDrawer` all use it, which removes the duplication and keeps behavior identical. While the drawer is open, body scroll is locked (`overflow: hidden` on `<body>`, restored on close).
- **Fairness week.** `FairnessWeek` calls `fairnessSchedule(rotation, rotationDayFor(now), 7)` and renders the one row for this feeder (`assignments[feederId]` per day) as seven cells with the day label, block window via `formatTime`, a day/night icon with label (Blocks A and B are day, Block C night, `IDLE` labelled), and today marked with text, not color (R7.2, R34.3). The cell markup is extracted from `FairnessScreen.tsx` before that screen is deleted so the table cells are not rewritten.
- **Fault diagnostics.** When `faults` has an unresolved fault for the feeder, the drawer renders `FaultLinemanCard`'s fault body (category label, reason and ETA when Known, "under investigation" when Unknown, lost minutes, Make_Up_Power window). `FaultLinemanCard` is split: `FaultDetails` (fault body, no Lineman part) is exported and used by the drawer, and `FaultLinemanCard` keeps composing `FaultDetails` plus the Lineman block for any other caller. No fault: the drawer shows a "No fault" line.
- **Lineman contact card.** A card with the Lineman name and two actions rendered inside the drawer: Copy Number and Call Lineman. This reuses `ContactSheet`'s copy logic through an extracted `useCopyNumber(phone)` hook (clipboard, 2-second "Copied", manual-copy fallback) so `ContactSheet` and the drawer share it. The drawer shows the phone number (R34.5 requires the contact card; R9.5 and R19.9 only forbid it on the Feeder_Card). The `tel:` link uses `telHref` from `src/lib/tel.ts`.
- **Reports.** `Report field issue` button (visible while the status is FAULT, R29.1) opens the existing `ReportDrawer`; `ReportList feederId={id}` renders the feed newest first (R31.1). `ReportDrawer` and the Contact_Sheet render at `--z-sheet`, above the drawer.
- Every time goes through `useFormatTime` (R34.10).

### Live Map route (R35, R24-R27)

`src/app/map/page.tsx` (server component) renders `MapScreen` (client component) which dynamically imports `MapView` through the existing `next/dynamic` wrapper with `{ ssr: false }` (`MapView.tsx` already does this, satisfying R35.11). `SafeMapContainer` inside `MapClient.tsx` is kept unchanged: it imperatively creates and destroys the Leaflet map so React strict-mode double mount is safe. The change to `MapClient` is limited to (a) the tile layer, (b) the credit/overlay chrome, (c) the layout classes, and (d) `Details` in the popup.

**Container.** `MapScreen` wraps the map in `relative isolate h-[calc(100vh-7.5rem)] overflow-hidden rounded-lg border border-border` (R35.2). On mobile the 56px top bar and 64px bottom bar plus 24px of workspace padding on each side make `7.5rem` (135px at the 18px root) a close fit: 56 + 64 + 15 spare. This is a requirement-given height; if scroll appears at 360px the workspace padding for `/map` is reduced with a `px-0 py-0` override on mobile, without changing the class string above.

**Tile source (pure).** New `src/lib/tile-source.ts`:

```ts
export type Theme = 'night' | 'day';
export interface TileSource {
  kind: 'carto' | 'osm';
  /** Leaflet URL template. For CARTO it includes ?key=<encoded key>. */
  url: string;
  /** Value for the `.agrogrid-tiles` CSS filter. 'none' for CARTO. */
  filter: string;
  /** Credit to show: both providers for CARTO, OpenStreetMap only for the fallback. */
  credit: 'osm-carto' | 'osm';
  /** CARTO credit never collapses; the OSM credit collapses into the Info_Button. */
  creditCollapsible: boolean;
  subdomains: string[]; // ['a','b','c'] for OSM; [] for CARTO (single host)
}
export function tileSource(theme: Theme, cartoKey: string | undefined): TileSource;
```

Rules: a key counts as set when `cartoKey?.trim()` is non-empty. With a key, `kind: 'carto'`, `url: https://basemaps.cartocdn.com/rastertiles/{dark_all|light_all}/{z}/{x}/{y}.png?key=<encodeURIComponent(key.trim())>` where `dark_all` is used for `night` and `light_all` for `day`, `filter: 'none'`, `credit: 'osm-carto'`, `creditCollapsible: false`. Without a key, `kind: 'osm'`, `url: https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`, `filter: 'grayscale(1)'` for `day` and `'grayscale(1) invert(1)'` for `night` (R35.5), `credit: 'osm'`, `creditCollapsible: true`.

`MapClient` calls `tileSource(theme, process.env.NEXT_PUBLIC_CARTO_KEY)`. Next.js inlines `NEXT_PUBLIC_*` at build time, so the value is read once per build (R35.3). The `TileLayer` gets `key={source.url}` so a theme change swaps tiles, and the filter is applied through the CSS variable `--tile-filter` set inline on the map container from `source.filter`, replacing the hard-coded rule in `globals.css` (`filter: var(--tile-filter)` on `.agrogrid-tiles` stays). `theme` comes from `usePreferences()`.

**Credit.**
- CARTO: `MapCredit` renders a small, always visible, non-collapsing line at the bottom-right: `© OpenStreetMap © CARTO`, each part a link (`https://www.openstreetmap.org/copyright`, `https://carto.com/attributions`) with `target="_blank" rel="noopener noreferrer"`. `text-muted` on `bg-background/90`. No Info_Button.
- OSM fallback: the existing `AttributionCredit` and `InfoButton` with `attributionReducer` are kept (reveal on `appear`, collapse after `ATTRIBUTION_REVEAL_MS` or on interaction, `infoPressed` reveals again). Selected by `source.creditCollapsible`.
- The old `OSM_ATTRIBUTION` string passed to `TileLayer` is removed, and `.leaflet-control-attribution` is hidden with `display: none` in CSS as a second guard (R24.1).
- Tile errors: the existing tile-error fallback list is kept, and `MapCredit` or `InfoButton` stays mounted outside the fallback so the credit remains available (R24.10).
- Both credit variants have `text-muted` on a 90% `--background` backdrop, which gives at least 4.5:1 in both themes (R24.9).

**Overlays** (all `absolute`, `z-(--z-map-chrome)`, monochrome, 48px targets):
- Top-left: `MapSearch` (Local_Search on keystroke, Place_Search on submit, unchanged logic), then `Locate Me` and `Simulate field pin` as buttons beside it (R35.7).
- Top-right (or right-center): `MapControls` zoom in, zoom out. Locate Me is moved to the search cluster and is not duplicated.
- `FeederStrip`: new `src/components/map/FeederStrip.tsx`. Below `md`, `absolute inset-x-0 bottom-8 flex gap-2 overflow-x-auto px-3` (horizontal, compact); at `md:` and up, `absolute right-3 top-20 bottom-12 flex w-44 flex-col gap-2 overflow-y-auto` (vertical, on the side). One 48px button per feeder in queue order: feeder name, an 8px status dot with a status icon, and the label. Activating it calls the existing `fitBounds` through the `MapHandle` with the zone bounds (the `ringBounds` helper in `MapClient.tsx` is exported from `src/lib/geo.ts` as `zoneBounds(feeder)` so the strip and the map share it). The old `ZoomToFeederButton` on the card is deleted.
- Bottom-left or bottom-right: credit (above).

**Popup.** `FeederPopupBody` shows the feeder name, `StatusPill`, queue position and start time, the Pin button (pinned state with label and icon), the Bell, and a new `Details` button. `Details` calls `onDetails(feederId)` on `MapScreen`, which opens `FeederDetailDrawer` (R35.10). Popup chrome uses tokens: `background: var(--surface)`, `border: 1px solid var(--border)`, no shadow.

**Zone styling (R27).** `agrogrid-status-*` classes continue to set `--agrogrid-c` but now to the `--dot-*` variables. Fill opacity stays at the current low value so tiles remain readable. The tooltip label becomes `surface` with a 1px `--border`, the feeder name, an 8px dot in `--agrogrid-c`, the status icon and the status text. Saved and selected strokes use `var(--foreground)` with a thicker weight instead of the accent. Hover and press highlight keep the `agrogrid-hover` class.

### Redirects (R18.9, R35.12, R39.5)

The old routes `/feeders`, `/my-feeders`, `/fairness` redirect to `/`. Redirects are implemented in `next.config.ts` with `redirects()` returning `{ source, destination: '/', permanent: false }` for each, because it runs before rendering, needs no component, and works for direct loads and links. Before writing it, `node_modules/next/dist/docs/` is read for the `redirects` config reference in this Next.js version (AGENTS.md rule). `permanent: false` (307) is used so browsers do not cache the redirect while the layout is still evolving. The old page files and their screens are then deleted: `src/app/feeders/*`, `src/app/my-feeders/*`, `src/app/fairness/*`. If the version's docs show that `redirects()` is unavailable or behaves differently, the fallback is a `page.tsx` per route that calls `redirect('/')` from `next/navigation`.

`src/lib/routes.ts` holds a pure list `LEGACY_ROUTES = ['/feeders', '/my-feeders', '/fairness']` and `resolveLegacyRoute(path: string): '/' | null`. `next.config.ts` builds its `redirects()` from the same list (import via a relative path, since `next.config.ts` cannot use the `@/` alias), so there is one source of truth and a test can check both. `resolveLegacyRoute` strips a trailing slash and any query string or hash before matching.

"Preserve prior content" (R39.5) maps as: All Feeders board -> Overview "All Substation Feeders"; My Feeders -> Overview "My Saved Feeders"; Fair Schedule -> `FairnessWeek` in the drawer; map embedded in All Feeders -> `/map`.

### Operator panel layout (R36)

`src/app/operator/page.tsx` keeps `OperatorGate` and the same component set. The two-column layout of cards stays (`grid gap-6 lg:grid-cols-2 lg:items-start`). Changes are in each component, all token-only:

| Component | Change |
|---|---|
| `PowerControls` | A `<table>` with one row per feeder: name, `StatusPill`, toggle. Header row uses `text-muted`. Rows separated by `border-b border-border`. Toggle is a 48px button with `border-muted`, text "Switch on" or "Switch off" (never color-only). The Overload_Warning is an inline `border border-muted bg-surface-2` panel with a fault icon and a text heading, not a colored banner (R36.2) |
| `FaultForm` | `rounded-lg border border-border bg-surface p-4` card; inputs `bg-surface-2 border-muted`; validation messages `text-foreground` with a fault icon and `role="alert"` |
| `OperatorReports` | Rows of a table: feeder, tag, notes, time (`formatTime`, `tabular-nums`), media, `Mark as Known` button. Reuses `ReportList` with `actions` today; it stays on `ReportList` and wraps each entry in a table-like row, since a real table would break inline media layout. The requirement says "rows in a monochrome table", so the list is `role="table"` with `role="row"` and `role="cell"` roles for assistive technology |
| `RotateShift`, `ClockControl`, `ResetControl` | Sections with `border border-border bg-surface` and `h2` headings; no colored backgrounds |
| `ActionLog` | `<table>`; timestamp column `tabular-nums` via `formatTime` (R36.6) |

The `StatusPill` is the only status indicator in the operator tables (R36.7). Operator text stays English only.

### Settings layout (R38)

`SettingsScreen` renders `mx-auto w-full max-w-xl` with three `SegmentedControl` fieldsets (a new `src/components/SegmentedControl.tsx`). `SegmentedControl` is a `role="radiogroup"` with one `button role="radio"` per option, `aria-checked`, roving arrow-key navigation, each at least 48px tall. Selected: `bg-primary text-on-primary` plus a check icon; unselected: `bg-surface text-foreground border-muted`. Selection is shown by fill, icon, and `aria-checked`, so it does not rely on color alone (R38.5). The three controls:

| Control | Options (labels from the Translation_Layer) | Stored value |
|---|---|---|
| Time format | "12-hour AM/PM" (default), "24-hour" | `12h`, `24h` |
| Language | "English", "ਪੰਜਾਬੀ" | `en`, `pa` |
| Theme | "Dark", "Light" | `night`, `day` |

All three call `setPreference` from `preferencesStore` (unchanged), which already persists within 1 second, applies in under 200 ms, and syncs across tabs.

### Translation additions (R15, R20)

New keys (English and Punjabi, both non-empty, enforced by the existing key-completeness test): `nav.overview`, `nav.map`, `shell.substation`, `kpi.active`, `kpi.next`, `kpi.system`, `kpi.noneActive`, `kpi.faults`, `kpi.makeUp`, `overview.saved`, `overview.all`, `overview.emptyHint`, `drawer.fairness`, `drawer.fault.none`, `drawer.close`, `map.title`, `map.feederStrip`, `map.details`, `map.credit.osmCarto`, `settings.theme.dark`, `settings.theme.light`, `shell.backToOverview`, and the page-title keys for the mobile top bar. The keys `nav.dashboard`, `nav.allFeeders`, `nav.myFeeders`, `nav.fairness`, `dashboard.*`, and the `summary.*` tile keys are removed when their components are deleted. The legal credit text `© OpenStreetMap © CARTO` is a proper-noun string and is kept in the Translation_Layer with identical English and Punjabi values so R15.3 still holds.

### Files removed or replaced

Deleted: `components/shell/NavRail.tsx`, `components/AppHeader.tsx` (split into `Sidebar` header and `MobileTopBar`), `components/StatusBadge.tsx` (after migration), `components/ZoomToFeederButton.tsx`, `components/dashboard/DetailStage.tsx`, `components/dashboard/SummaryRow.tsx`, `components/dashboard/SummaryTile.tsx`, `app/feeders/*`, `app/my-feeders/*`, `app/fairness/*`. Renamed: `app/DashboardScreen.tsx` to `app/OverviewScreen.tsx`. Added: `components/shell/{Sidebar,MobileTopBar}.tsx`, `components/StatusPill.tsx`, `components/SegmentedControl.tsx`, `components/dashboard/{KpiStrip,KpiCard,FeederDetailDrawer,FairnessWeek}.tsx`, `components/map/{FeederStrip,MapCredit}.tsx`, `app/map/{page.tsx,MapScreen.tsx}`, `hooks/{useModalA11y,useCopyNumber}.ts`, `lib/{tile-source,routes}.ts`.

### Build verification (R39)

`npm run typecheck` (`tsc --noEmit`) and `npm run build` (`next build`) must exit with zero errors. Overflow checks at 390px and 1280px use a Playwright smoke script (`scripts/check-overflow.mjs`, not part of `npm test`) that loads `/`, `/map`, `/settings`, and `/operator` and asserts `document.documentElement.scrollWidth <= window.innerWidth`. At 360px (R16.10) the same script runs with an extra width. Redirect checks load `/feeders`, `/my-feeders`, `/fairness` and assert the final URL path is `/`.

### Cross-tab synchronization (Requirement 14)

The substation store, on every mutation, writes the serialized state to `localStorage` under a single key (`agrogrid.substation.v1`) and broadcasts via the native `storage` event, which fires in *other* tabs automatically. Each tab's store subscribes to `window.addEventListener('storage', ...)`, re-parses, and replaces in-memory state when the key matches and the value differs — satisfying the within-1-second cross-tab propagation without needing a backend or `BroadcastChannel` polyfill.

### Demo_Clock

`DemoClock` is a small piece of state (`{ mode: 'device' | 'fixed', fixedAtMs: number, speedMultiplier: number, epochMs: number }`) stored in the substation store. A single hook, `useNow()`, derives "now" every animation tick/interval by calling a pure function `computeNow(clock, realNowMs)` in `src/lib/clock.ts`. Every call into the Schedule_Engine receives this derived `now` as an explicit argument — the engine itself never reads the clock.

## Components and Interfaces

### `src/lib/schedule-engine.ts` (pure)

```ts
export type BlockId = 'A' | 'B' | 'C' | 'IDLE';
export type FeederId = string; // seed-assigned stable id, e.g. "F1".."F4"

export interface RotationSequence {
  // slot -> feederId, slot order fixed as [A, B, C, IDLE]
  slots: readonly [FeederId, FeederId, FeederId, FeederId];
  /** Rotation_Day (as epoch day number, 06:00-anchored) this sequence became effective. */
  effectiveFromDay: number;
}

export interface BlockWindow { block: Exclude<BlockId, 'IDLE'>; startMs: number; endMs: number; rotationDay: number; }

export function resolveBlockForTime(nowMs: number): BlockWindow;
export function rotationDayFor(nowMs: number): number;
export function assignmentsForDay(seq: RotationSequence, day: number): Record<FeederId, BlockId>;
export function advanceRotation(seq: RotationSequence, days: number): RotationSequence;
export function projectedStartTime(feederId: FeederId, seq: RotationSequence, nowMs: number): number;
export function computeQueueOrder(seq: RotationSequence, nowMs: number, activeOverrides: Partial<Record<FeederId, FeederStatus>>): FeederId[];
export function fairnessSchedule(seq: RotationSequence, startDay: number, days: number): Array<{ day: number; assignments: Record<FeederId, BlockId> }>;
export function statusFromSchedule(feederId: FeederId, seq: RotationSequence, nowMs: number, compensation?: CompensationWindow, fault?: boolean): FeederStatus;
```

### `src/lib/compensation.ts` (pure)

```ts
export interface Outage { startMs: number; endMs: number; } // endMs may be < startMs only when genuinely crossing midnight inside Block C
export interface CompensationWindow { startMs: number; endMs: number; durationMin: number; }

export function overlapMinutes(block: { startMs: number; endMs: number }, outage: Outage): number;
export function computeCompensationWindow(
  block: { startMs: number; endMs: number },
  outage: Outage,
  busyIntervals: Array<{ startMs: number; endMs: number }>,
): CompensationWindow;
export function validateOutage(block: { startMs: number; endMs: number }, outage: Outage): { ok: true } | { ok: false; error: string };
export function mergeCompensation(existing: CompensationWindow | undefined, extraMinutes: number): CompensationWindow;
```

`computeCompensationWindow` always clamps the outage to the block first (via `overlapMinutes`), then places the resulting duration starting at `block.endMs`, sliding forward past any `busyIntervals` that would overlap, guaranteeing no two feeders are simultaneously "active" (Requirement 8.7).

### `src/lib/geo.ts` (pure)

```ts
export function pointInPolygon(point: [number, number], polygon: GeoJSON.Polygon): boolean;
export function findFeederContainingPoint(point: [number, number], feeders: Feeder[]): FeederId | null;
export function nearestFeederByLine(point: [number, number], feeders: Feeder[]): { feederId: FeederId; distanceMeters: number };
```

### `src/lib/search.ts` (pure)

```ts
export function searchFeeders(query: string, feeders: Feeder[]): FeederId[]; // matches name/landmark/transformer, both languages, case-insensitive
```

### `src/lib/validation.ts` (pure)

Zod-style (hand-rolled, to avoid an extra dependency) validators for `Feeder`, `Fault`, `Outage`, stored `Watchlist`, stored `AlertSubscriptions`, and stored substation state, each returning a discriminated result `{ ok: true; value } | { ok: false; error: string; field?: string; feederId?: string }`.

### `src/lib/alerts.ts` (pure)

```ts
export type AlertType = 'ACTIVE' | 'COMPENSATION' | 'FAULT' | 'SCHEDULE_CHANGE';
export interface AlertEvent { id: string; feederId: FeederId; type: AlertType; atMs: number; read: boolean }
export interface StateTransition { feederId: FeederId; kind: AlertType; atMs: number }

export function deriveAlertEvents(transitions: StateTransition[], subscriptions: Set<FeederId>): AlertEvent[];
export function appendAlerts(existing: AlertEvent[], incoming: AlertEvent[], maxKept: number): AlertEvent[];
export function markAllRead(alerts: AlertEvent[]): AlertEvent[];
export function unreadCount(alerts: AlertEvent[]): number;
export function sortedReverseChronological(alerts: AlertEvent[]): AlertEvent[];
```

The substation store is the sole producer of `StateTransition` objects (one per feeder status flip, new compensation window, new fault, or schedule change), computed by diffing old vs. new derived state after every mutation. `deriveAlertEvents` is the single, pure, universally-testable gate that `alerts.ts` and the Notification_Center rely on for "subscribed → event; unsubscribed → nothing" (Requirements 6.1-6.4, 6.14).

### `src/lib/watchlist.ts` and `src/lib/subscriptions.ts` (pure)

```ts
export function addToWatchlist(watchlist: FeederId[], feederId: FeederId): { watchlist: FeederId[]; alreadyPresent: boolean };
export function removeFromWatchlist(watchlist: FeederId[], feederId: FeederId): FeederId[];
export function sanitizeWatchlist(raw: unknown, knownFeederIds: FeederId[]): FeederId[];
export function toggleSubscription(subs: Set<FeederId>, feederId: FeederId): Set<FeederId>;
```

### React layer (client components)

- `src/components/map/MapClient.tsx` — `'use client'`, wraps `react-leaflet`'s `MapContainer`; all pages import it via `next/dynamic(() => import('.../MapClient'), { ssr: false })` from inside another Client Component.
- `src/components/feeder/FeederCard.tsx`, `StatusBadge.tsx`, `BellToggle.tsx`, `FaultLinemanCard.tsx`.
- `src/components/notifications/NotificationBell.tsx`, `NotificationDrawer.tsx`, `ToastHost.tsx`.
- `src/components/i18n/LanguageToggle.tsx`, `src/lib/translate.ts` exposing `t(key, lang)`.
- `src/app/operator/*` — PIN gate (`OperatorGate.tsx`), feeder toggle controls, fault form, rotate-shift control, action log table.

### New pure modules (Requirements 17-32)

```ts
// src/lib/format-time.ts
export type TimeFormat = '12h' | '24h';
export type Lang = 'en' | 'pa';
/** Time-of-day only. Uses the village local zone supplied by the caller as an offset. */
export function formatTime(instantMs: number, format: TimeFormat, lang: Lang, tzOffsetMin: number): string;
export function formatDateTime(instantMs: number, format: TimeFormat, lang: Lang, tzOffsetMin: number): string;
export function formatDuration(totalMin: number, lang: Lang): string; // "2 h 5 min" / Punjabi equivalent

// src/lib/preferences.ts
export interface Preferences { timeFormat: TimeFormat; language: Lang; theme: 'night' | 'day'; }
export const DEFAULT_PREFERENCES: Preferences; // { '12h', 'en', 'night' }
export function sanitizePreferences(raw: unknown): Preferences; // per-field fallback, never throws
export function serializePreferences(p: Preferences): string;
export function parsePreferences(json: string | null): Preferences;

// src/lib/search.ts (extended)
export type SearchHit = { kind: 'feeder' | 'landmark' | 'transformer'; feederId: FeederId; label: { en: string; pa: string }; coord?: [number, number] };
export function searchItems(query: string, feeders: Feeder[]): SearchHit[];

// src/lib/place-search.ts
export function normalizeQuery(text: string): string;               // trim + lowercase
export function cacheKey(text: string): string;                      // normalizeQuery, idempotent
export function buildNominatimUrl(text: string, limit?: number): string; // limit clamped to 1..5
export function nextAllowedTime(lastRequestMs: number | null, nowMs: number, minIntervalMs?: number): number;

// src/lib/media.ts
export const MAX_MEDIA_BYTES = 25 * 1024 * 1024;
export function validateMedia(file: { type: string; size: number }): { ok: true; kind: 'image' | 'video' } | { ok: false; reason: 'too-large' | 'wrong-type' };

// src/lib/reports.ts
export type IssueTag = 'FALLEN_POLE' | 'TREE_ON_LINE' | 'SPARKING_TRANSFORMER' | 'BROKEN_WIRE' | 'OTHER';
export interface FieldReportMeta { id: string; feederId: FeederId; tag: IssueTag; notes: string; createdAtMs: number; media?: { type: string; size: number }; faultResolved?: boolean; }
export function validateReportDraft(d: { tag?: IssueTag; notes: string }): { ok: true } | { ok: false; field: 'tag' | 'notes' };
export function sanitizeReports(raw: unknown[], knownFeederIds: FeederId[]): FieldReportMeta[]; // skips malformed
export function reportsForFeeder(all: FieldReportMeta[], feederId: FeederId): FieldReportMeta[]; // newest first
export function reportsNewestFirst(all: FieldReportMeta[]): FieldReportMeta[];
export function serializeReportMeta(m: FieldReportMeta): string;
export function parseReportMeta(json: string): FieldReportMeta | null;

// src/lib/summary.ts
export interface Summary { running: number; faults: number; makeUpWindows: number; next?: { feederId: FeederId; startMs: number } }
export function summarize(statuses: Record<FeederId, FeederStatus>, compensation: Record<FeederId, CompensationWindow | undefined>, queue: FeederId[], projectedStartMs: Record<FeederId, number>): Summary;

// src/lib/fault-upgrade.ts
export function canUpgrade(fault: Fault | undefined): boolean; // unresolved and UNKNOWN
export function upgradeFault(fault: Fault, reason: string, etaMs: number | undefined): { ok: true; fault: Fault } | { ok: false; error: string };

// src/lib/geo.ts (extended)
export function identifyFeeder(point: [number, number], feeders: Feeder[]): { kind: 'inside'; feederId: FeederId } | { kind: 'nearest'; feederId: FeederId; distanceMeters: number };
```

`formatTime` converts the instant to a minute-of-day using the supplied `tzOffsetMin`, not the host zone, so it stays deterministic. 12-hour output maps hour 0 to 12 AM and hour 12 to 12 PM. Punjabi output maps digits 0-9 to U+0A66-U+0A6F and uses AM and PM strings from the Translation_Layer.

### New services and stores

```ts
// src/services/nominatim.ts
export interface PlaceResult { name: string; lat: number; lon: number }
export type PlaceSearchOutcome = { kind: 'results'; results: PlaceResult[]; cached: boolean } | { kind: 'empty' } | { kind: 'unavailable' } | { kind: 'ignored' };
export function createNominatimClient(deps: { fetch: typeof fetch; now: () => number; sleep: (ms: number) => Promise<void>; timeoutMs?: number }): { submit(text: string): Promise<PlaceSearchOutcome> };

// src/services/report-repository.ts
export interface ReportRepository {
  add(meta: FieldReportMeta, media?: Blob): Promise<void>;     // rejects with 'quota' | 'unavailable'
  list(): Promise<Array<{ meta: FieldReportMeta; media?: Blob }>>;
  markFeederResolved(feederId: FeederId): Promise<void>;
  clear(): Promise<void>;
  subscribe(onChange: () => void): () => void;
}

// src/store/preferencesStore.ts : usePreferences(), setPreference(key, value)
// src/store/substationStore.ts  : upgradeFaultToKnown(feederId, reason, etaMs)
```

## Data Models

```ts
interface Feeder {
  id: FeederId;
  name: { en: string; pa: string };
  boundary: GeoJSON.Polygon;
  line: GeoJSON.LineString;
  landmarks: Array<{ name: { en: string; pa: string }; coord: [number, number] }>; // >= 2
  transformers: Array<{ id: string; coord: [number, number] }>; // >= 2
  lineman: { name: string; phone: string };
  status: FeederStatus; // 'ACTIVE' | 'QUEUED' | 'FAULT' | 'COMPENSATION'
  queuePosition: number; // 1..4, derived but cached for seed/display
  initialSlot: BlockId;
}

interface Fault {
  feederId: FeederId;
  category: 'KNOWN' | 'UNKNOWN';
  reason?: string; // required if KNOWN
  etaMs?: number;  // required if KNOWN
  lostMinutes: number; // integer >= 1
  outageStartMs: number;
  loggedAtMs: number;
  resolved: boolean;
}

interface SubstationState {
  feeders: Record<FeederId, Feeder>;
  faults: Fault[];               // unresolved + resolved history
  compensation: Record<FeederId, CompensationWindow | undefined>;
  rotation: RotationSequence;
  operatorLog: Array<{ atMs: number; feederId: FeederId; action: string; overload?: boolean }>;
  demoClock: DemoClock;
}

interface Watchlist { feederIds: FeederId[]; }
interface AlertSubscriptions { feederIds: FeederId[]; } // Set, serialized as array
interface NotificationState { alerts: AlertEvent[]; } // capped at 100

// Stored shapes added by Requirements 21-30
interface StoredPreferences { timeFormat: '12h' | '24h'; language: 'en' | 'pa'; theme: 'night' | 'day'; } // localStorage "agrogrid.preferences.v1"
interface PlaceSearchCache { [key: string]: PlaceResult[]; }                                           // in memory only
// IndexedDB "agrogrid-reports" / store "reports": { id, feederId, tag, notes, createdAtMs, media?: {type,size}, faultResolved?, blob?: Blob }
// You_Marker position: component state only, never persisted (R26.10)
```

Each stored shape has a matching validator in `validation.ts` used both at seed-load time (Requirement 1.10) and at every `localStorage` read (Requirements 4.10, 14.5).

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Feeder serialization round trip

For any valid `Feeder` value, parsing the JSON produced by serializing it SHALL yield a `Feeder` deeply equal to the original.

**Validates: Requirements 1.9**

### Property 2: Block lookup always contains the queried time

For any timestamp, `resolveBlockForTime` SHALL return a block (A, B, or C) whose `[startMs, endMs)` interval contains that timestamp, with Block C treated as the single interval 22:00-06:00 crossing midnight, and times between 00:00 and 05:59 attributed to Block C of the previous Rotation_Day.

**Validates: Requirements 2.3, 2.4**

### Property 3: Daily assignment is a bijection onto {A, B, C, Idle}

For any `RotationSequence` and any Rotation_Day, `assignmentsForDay` SHALL assign each of the four feeders to exactly one of Block A, Block B, Block C, or Idle, with each slot used exactly once.

**Validates: Requirements 2.5**

### Property 4: Rotation periodicity

For any `RotationSequence`, advancing it by four Rotation_Days (or, equivalently, confirming the operator rotation four times) SHALL yield a sequence equal to the original.

**Validates: Requirements 2.6, 13.3, 13.6**

### Property 5: Queue order is a complete, correctly sorted permutation

For any valid substation state, `computeQueueOrder` SHALL return all four feeder ids exactly once, ordered by non-decreasing `Projected_Start_Time`, with the ACTIVE feeder (if any) at position 1.

**Validates: Requirements 2.7, 3.4, 11.2, 11.3, 13.4**

### Property 6: Schedule_Engine determinism

For any valid inputs, calling any Schedule_Engine function twice with identical arguments SHALL return equal results.

**Validates: Requirements 2.8**

### Property 7: Remaining-time countdown is non-negative and monotonically shrinks

For any end timestamp (block end, compensation end, or projected start) and any `now` at or before that timestamp, the computed remaining duration SHALL be non-negative, and for any two `now` values `t1 < t2 <= end`, the remaining duration at `t2` SHALL be less than or equal to the remaining duration at `t1`.

**Validates: Requirements 3.5, 3.6**

### Property 8: Point-in-polygon lookup matches the containing feeder

For any generated simple polygon assigned to a feeder and any point constructed to lie inside that polygon, `findFeederContainingPoint` SHALL return that feeder's id.

**Validates: Requirements 4.3**

### Property 9: Nearest-feeder fallback is the true arg-min by distance

For any point lying outside every feeder boundary and any set of feeder lines, `nearestFeederByLine` SHALL return the feeder whose line has the minimum distance to the point among all feeders.

**Validates: Requirements 4.4**

### Property 10: Search is case-insensitive and finds owning feeders

For any feeder/landmark/transformer name (English or Punjabi) and any case-randomized non-empty substring of that name, `searchFeeders` SHALL include the owning feeder's id in its results.

**Validates: Requirements 4.6**

### Property 11: Stored watchlist sanitization keeps only valid, known entries

For any raw stored value (well-formed or malformed) and any set of known feeder ids, `sanitizeWatchlist` SHALL return a list containing only ids present in the known set, preserving every valid entry from the input and discarding all others, never throwing.

**Validates: Requirements 4.10**

### Property 12: Adding a feeder to the watchlist is idempotent

For any watchlist and any feeder id, adding that id when it is already present SHALL leave the watchlist unchanged (and report `alreadyPresent: true`); adding it when absent SHALL grow the watchlist by exactly one and include the id.

**Validates: Requirements 4.13**

### Property 13: Watchlist and Alert_Subscriptions round trip

For any valid `Watchlist`, and separately for any valid `AlertSubscriptions` set, serializing to `localStorage` format and loading it back SHALL yield an equal value.

**Validates: Requirements 4.14, 5.7**

### Property 14: Bell toggle is an involution scoped to one feeder

For any subscription set and any feeder id, toggling that feeder's subscription twice in succession SHALL return the set to its original state, and a single toggle SHALL change the membership of that feeder only, leaving every other feeder's membership unchanged.

**Validates: Requirements 5.2, 5.3**

### Property 15: Watchlist and subscriptions are independent

For any sequence of watchlist operations (add/remove) and subscription operations (toggle) applied in any interleaving, the final subscription set SHALL depend only on the subscription operations in that sequence, and the final watchlist SHALL depend only on the watchlist operations in that sequence.

**Validates: Requirements 5.6**

### Property 16: Alert events fire if and only if the feeder is subscribed

For any state transition (becomes ACTIVE, receives a Compensation_Window, logs a Fault, or has a schedule change) on any feeder, and any subscription set, `deriveAlertEvents` SHALL produce an event of the matching type for that feeder if and only if the feeder's id is in the subscription set.

**Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.14**

### Property 17: Rendered alert content matches its source event

For any `AlertEvent`, the rendered Toast_Banner text and Notification_Center entry SHALL contain that event's feeder name, event type, and timestamp.

**Validates: Requirements 6.5, 6.6**

### Property 18: Unread badge count matches unread alerts, hidden at zero

For any list of alerts with arbitrary read/unread flags, the computed unread count SHALL equal the number of alerts with `read: false`, and the badge SHALL be hidden exactly when that count is zero.

**Validates: Requirements 6.7, 6.8**

### Property 19: Opening the drawer sorts and marks all read

For any list of alerts with arbitrary timestamps and read flags, `sortedReverseChronological` SHALL return them ordered by non-increasing timestamp, and applying `markAllRead` SHALL result in every alert having `read: true`.

**Validates: Requirements 6.9**

### Property 20: Clearing removes all alerts

For any list of alerts, clearing SHALL result in an empty list.

**Validates: Requirements 6.10**

### Property 21: Alert log retains at most 100, most-recent-first

For any sequence of appended alerts of any length, after each append the stored list SHALL contain at most 100 alerts, and SHALL always be the 100 most recent by timestamp among all alerts appended so far.

**Validates: Requirements 6.15**

### Property 22: Alert and UI text follows the selected language

For any `AlertEvent` and either supported language, the rendered text SHALL equal the Translation_Layer lookup for that event's message key in that language.

**Validates: Requirements 6.16**

### Property 23: Fairness invariant over four consecutive Rotation_Days

For any `RotationSequence` and any starting Rotation_Day, across four consecutive Rotation_Days each feeder SHALL be assigned to each of Block A, Block B, Block C, and Idle exactly once.

**Validates: Requirements 7.4**

### Property 24: Compensation duration equals in-block outage overlap

For any block interval and any outage interval (including those crossing midnight legitimately within Block C), the computed Compensation_Window duration in minutes SHALL equal the number of minutes of overlap between the outage and the block, correctly handling outages fully inside, partly outside, or fully outside the block (yielding zero).

**Validates: Requirements 8.1, 8.2, 8.4, 8.5, 8.8**

### Property 25: Outage validator distinguishes true midnight-crossing from reversed input

For any block interval and any (start, end) pair, `validateOutage` SHALL accept the input when the interval represents a genuine crossing of 00:00 inside Block C, and SHALL reject it with a validation error when `end` precedes `start` without such a crossing.

**Validates: Requirements 8.6**

### Property 26: Compensation placement never overlaps other busy intervals

For any block end time and any set of other feeders' busy intervals, the Compensation_Window chosen by `computeCompensationWindow` SHALL not overlap any busy interval, and SHALL start at the earliest time at or after the block end that satisfies this.

**Validates: Requirements 8.7, 12.6**

### Property 27: Splitting an outage preserves total compensation (metamorphic)

For any outage interval split at any interior point into two consecutive sub-intervals, the sum of the Compensation_Window durations computed for the two parts SHALL equal the Compensation_Window duration computed for the whole outage.

**Validates: Requirements 8.9**

### Property 28: Feeder status reflects compensation window membership

For any feeder, any Compensation_Window, and any `now`, `statusFromSchedule` SHALL report status `COMPENSATION` if and only if `now` falls within `[window.startMs, window.endMs)`.

**Validates: Requirements 8.11**

### Property 29: Resolving a fault restores the schedule-derived status

For any faulted feeder, resolving its fault SHALL clear its fault record, and the feeder's resulting status SHALL equal whatever `statusFromSchedule` computes from the (possibly now-active) Compensation_Window and rotation state at that moment.

**Validates: Requirements 9.10**

### Property 30: Lineman tel link is built from the phone number

For any valid lineman phone number string, the generated Call Lineman link SHALL equal the literal string `tel:` concatenated with that phone number.

**Validates: Requirements 9.6**

### Property 31: Lost-minutes validation accepts only positive integers

For any numeric input, the lost-minutes validator SHALL accept it if and only if it is a whole number greater than or equal to 1.

**Validates: Requirements 12.3**

### Property 32: Lost-minutes bound validation matches remaining block time

For any lost-minutes value and any remaining-block-minutes value, the validator SHALL accept the fault if and only if lost minutes does not exceed remaining block minutes, and on rejection SHALL report the remaining-block-minutes value as the maximum allowed.

**Validates: Requirements 12.4**

### Property 33: Overload warning triggers exactly on double-ACTIVE, and declining is a no-op

For any pair of distinct feeders where one is ACTIVE, attempting to set the other ACTIVE SHALL trigger an Overload_Warning naming both; declining it SHALL leave every feeder's status unchanged; confirming it SHALL apply the change and append exactly one new entry to the operator action log.

**Validates: Requirements 11.4, 11.5, 11.6**

### Property 34: Repeated faults accumulate compensation minutes additively

For any sequence of valid faults logged on the same feeder before the compensation is consumed, the total Compensation_Window duration SHALL equal the sum of each fault's lost minutes.

**Validates: Requirements 12.10**

### Property 35: Malformed stored substation state falls back to Seed_Data

For any malformed or garbage stored substation-state value, loading it SHALL not throw, and SHALL result in the Seed_Data being loaded in its place.

**Validates: Requirements 14.5**

### Property 36: Preferences sanitization keeps valid fields and defaults the rest

For any raw stored value, well-formed or malformed, `sanitizePreferences` SHALL return a `Preferences` value where each field equals the corresponding field of the input when that field holds a recognized value for its type, and equals the `DEFAULT_PREFERENCES` value for that field otherwise, and SHALL never throw.

**Validates: Requirements 21.6, 21.7, 21.11**

### Property 37: Preferences round trip

For any valid `Preferences` value, `parsePreferences(serializePreferences(p))` SHALL equal `p`.

**Validates: Requirements 21.12, 17.7**

### Property 38: 12-hour and 24-hour time output denote the same minute of day

For any instant, time zone offset, and language, the minute-of-day recovered from the 12-hour `formatTime` output (correcting for its AM/PM marker) SHALL equal the minute-of-day recovered from the 24-hour `formatTime` output for the same instant, and both SHALL equal the minute-of-day computed directly from the instant and offset.

**Validates: Requirements 22.4, 22.5, 22.10, 17.6**

### Property 39: Time formatting uses the digits and markers of the selected language

For any instant, time zone offset, and `Time_Format`, the `formatTime` output SHALL use only Gurmukhi numerals and the Punjabi AM/PM strings from the Translation_Layer when the language is Punjabi, and SHALL use only Western numerals and the literal markers "AM"/"PM" when the language is English.

**Validates: Requirements 22.6, 22.7**

### Property 40: formatTime determinism

For any instant, `Time_Format`, language, and time zone offset, calling `formatTime` twice with identical arguments SHALL return equal strings.

**Validates: Requirements 22.9**

### Property 41: Place-search cache key is a stable normalization

For any search text, `cacheKey` SHALL be unaffected by leading or trailing whitespace or by letter case in the input, and `cacheKey(text)` SHALL equal `cacheKey(cacheKey(text))` (idempotence).

**Validates: Requirements 25.9, 17.7**

### Property 42: Repeated submission of a cache-equivalent query never re-fetches

For any search text and any prior successful search whose normalized text is equal, submitting the second text through the Nominatim client SHALL return the cached results and SHALL NOT invoke the injected `fetch`.

**Validates: Requirements 25.9**

### Property 43: Place-search request throttling

For any `lastRequestMs` and `nowMs`, `nextAllowedTime` SHALL return a value greater than or equal to `nowMs`; it SHALL equal `nowMs` when `nowMs - lastRequestMs >= minIntervalMs` or `lastRequestMs` is null, and SHALL equal `lastRequestMs + minIntervalMs` otherwise.

**Validates: Requirements 25.7, 25.8**

### Property 44: Blank search text never triggers a request

For any string composed entirely of whitespace (including the empty string), submitting it through the Nominatim client SHALL resolve to `{ kind: 'ignored' }` and SHALL NOT invoke the injected `fetch`.

**Validates: Requirements 25.13**

### Property 45: Media validation rejects oversized or wrong-type files

For any candidate file size greater than `MAX_MEDIA_BYTES`, `validateMedia` SHALL return `{ ok: false; reason: 'too-large' }` regardless of its declared type; for any declared MIME type that does not start with `image/` or `video/`, `validateMedia` SHALL return `{ ok: false; reason: 'wrong-type' }` regardless of size; for any size at or below the limit and a type starting with `image/` or `video/`, `validateMedia` SHALL return `{ ok: true }` with the matching `kind`.

**Validates: Requirements 29.7, 29.8**

### Property 46: Field_Report metadata round trip

For any valid `FieldReportMeta` value, `parseReportMeta(serializeReportMeta(m))` SHALL equal `m`.

**Validates: Requirements 30.9, 17.7**

### Property 47: Stored report sanitization discards only malformed or orphaned entries

For any array of raw stored report values and any set of known feeder ids, `sanitizeReports` SHALL return every entry that is well-formed and references a known feeder id, unchanged, and SHALL omit every other entry, without throwing.

**Validates: Requirements 30.8**

### Property 48: Report ordering and per-feeder filtering

For any list of `FieldReportMeta` values with arbitrary timestamps and feeder ids, `reportsNewestFirst` SHALL return them ordered by non-increasing `createdAtMs`, and `reportsForFeeder` SHALL return, in that same order, exactly the subset whose `feederId` matches the requested id.

**Validates: Requirements 31.1, 31.4**

### Property 49: Fault upgrade predicate matches category and resolution state

For any `Fault`, `canUpgrade` SHALL return true if and only if its category is `UNKNOWN` and it is not resolved.

**Validates: Requirements 32.1, 32.10**

### Property 50: Fault upgrade rejects incomplete input

For any `Fault` eligible for upgrade and any reason that is empty or all-whitespace, or any missing ETA, `upgradeFault` SHALL return `{ ok: false }` and SHALL NOT alter the fault.

**Validates: Requirements 32.3**

### Property 51: Fault upgrade preserves unrelated fields

For any `Fault` eligible for upgrade and any valid non-empty reason and ETA, `upgradeFault` SHALL return a fault with `category: 'KNOWN'`, the given `reason` and `etaMs`, and every other field (`lostMinutes`, `outageStartMs`, `loggedAtMs`, `resolved`, `feederId`) equal to the input fault's corresponding field.

**Validates: Requirements 32.4, 32.5**

### Property 52: Fault upgrade is idempotent

For any `Fault` eligible for upgrade and any valid reason and ETA, applying `upgradeFault` to its own successful result with the same reason and ETA SHALL return an equal fault to applying it once.

**Validates: Requirements 32.11**

### Property 53: Point classification matches containment or nearest line

For any point and any set of feeders, `identifyFeeder` SHALL return `{ kind: 'inside', feederId }` for the feeder whose boundary contains the point when one exists, and otherwise SHALL return `{ kind: 'nearest', feederId }` for the feeder whose line has the minimum distance to the point among all feeders, consistent with `findFeederContainingPoint` and `nearestFeederByLine`.

**Validates: Requirements 26.3, 26.4**

### Property 54: Tile source selects CARTO when a key is present, matching the theme

For any theme (`night` or `day`) and any non-blank CARTO key string, `tileSource` SHALL return `kind: 'carto'`, a URL built from the `dark_all` endpoint when the theme is `night` and the `light_all` endpoint when the theme is `day`, with the trimmed, URL-encoded key present in the URL, `filter: 'none'`, and `creditCollapsible: false`.

**Validates: Requirements 35.4**

### Property 55: Tile source falls back to OpenStreetMap when no key is present, with theme-correct filter

For any theme and any CARTO key value that is `undefined`, empty, or composed entirely of whitespace, `tileSource` SHALL return `kind: 'osm'`, the fixed OpenStreetMap URL template, `filter` equal to the grayscale-only filter when the theme is `day` and the grayscale-and-inverted filter when the theme is `night`, and `creditCollapsible: true`.

**Validates: Requirements 35.5**

### Property 56: Legacy route resolution is normalization-stable and exhaustive

For any path string equal to one of the legacy routes with any combination of a trailing slash, a query string, or a hash fragment appended, `resolveLegacyRoute` SHALL return `/`; for any path string that does not normalize to one of the legacy routes, `resolveLegacyRoute` SHALL return `null`.

**Validates: Requirements 18.9, 35.12, 39.5**

### Property 57: Zone bounds contain every boundary point of the feeder

For any feeder with a non-empty GeoJSON boundary polygon, the bounds returned by `zoneBounds` SHALL contain every coordinate of every ring of that boundary, and SHALL be the smallest such axis-aligned box (no edge can move inward without excluding a point).

**Validates: Requirements 35.9**

## Error Handling

- **Seed/stored-data validation failures** (Requirements 1.10, 4.10, 14.5): every `localStorage` read and the seed loader run input through `validation.ts`. Validators never throw; they return a result object. On `{ ok: false }` for the substation store, the app falls back to `Seed_Data` and shows a one-time reset notice. For the Watchlist/Subscriptions, only the offending entries are dropped silently per Requirement 4.10, keeping the rest.
- **Outage input errors** (Requirement 8.6): `validateOutage` returns a typed error (`{ ok: false; error: string }`) that the Operator_Panel fault form surfaces inline; the fault is not accepted and no state mutation occurs.
- **Fault form validation** (Requirements 12.3, 12.4): client-side validation blocks submission and shows the specific message (including the computed maximum) before any store mutation; no partial state is ever written.
- **Geolocation failures** (Requirements 4.4, 4.5): permission-denied and no-boundary-match are distinct, non-throwing branches returning a discriminated result (`{ kind: 'denied' }`, `{ kind: 'no-match'; nearest: FeederId }`, `{ kind: 'matched'; feederId }`) consumed by the My Feeders UI; other pinning methods remain available regardless of branch.
- **Notification permission** (Requirements 6.11-6.13): Web Notification creation is wrapped so that unsupported browsers or denied permission never throw past the call site; Toast_Banner and Notification_Center delivery happen unconditionally before the Web Notification attempt, so that branch's failure cannot suppress the guaranteed in-app channels.
- **Operator PIN lockout** (Requirement 10.5): modeled as a tiny explicit state machine (`attempts`, `lockedUntilMs`) in the operator UI; wrong-PIN handling and the 30-second lock are deterministic given `attempts` and `now`, tested with unit tests rather than PBT (small, enumerable state space).
- **Map tile failures** (Requirement 16.10): Leaflet's tile `error` event swaps in a static list view fallback component that reads from the same `SubstationState`, so feeder lines/markers/list remain visible without the tile layer.
- **Preferences load failures** (Requirement 21.11): `sanitizePreferences` never throws; each field falls back independently to `DEFAULT_PREFERENCES`, so one corrupt field cannot discard the others.
- **Theme flash prevention** (Requirements 21.8, 23.6): the inline pre-paint script in `layout.tsx` sets `data-theme` synchronously from the same sanitization rule used at runtime, so the attribute is correct before the first paint and never flips after hydration unless the user changes it.
- **Place search failures** (Requirement 25.12): `createNominatimClient` maps network errors, non-2xx responses, JSON parse failures, and an injected 10-second timeout to `{ kind: 'unavailable' }`; it never rejects, so callers only branch on the returned `kind` and Local_Search keeps working regardless.
- **Geolocation failures** (Requirement 26.5): `useLocate` maps `PERMISSION_DENIED`, `POSITION_UNAVAILABLE`, and `TIMEOUT` to a single `denied` outcome distinct from `unavailable` is not needed because both lead to the same UI (message plus Simulate field pin offer); the hook never throws past its call site.
- **Media rejection** (Requirements 29.7, 29.8): `validateMedia` returns a typed reason instead of throwing; the Report_Drawer keeps all previously entered form fields on rejection because it only clears the file input, never the rest of the form state.
- **Report storage failures** (Requirements 30.6, 30.7): `ReportRepository.add` rejects with a typed reason (`'quota' | 'unavailable'`); the Report_Drawer catches this, keeps its entered data and open state, and shows the matching message instead of assuming success.
- **Malformed stored reports** (Requirement 30.8): `sanitizeReports` drops only the individual malformed or orphaned entries; the UI never sees an invalid entry and never loses the valid ones.
- **Media decode failures** (Requirement 31.7): the inline image/video element's `onError` handler swaps in a "media cannot be shown" message while still rendering the rest of the Field_Report entry.
- **Fault upgrade validation** (Requirement 32.3): `upgradeFault` returns `{ ok: false; error }` for an empty reason or missing ETA without mutating the fault; the Operator_Panel surfaces the same message style used for Known_Fault logging in Requirement 12.
- **Missing or blank CARTO key** (Requirement 35.5): `tileSource` treats `undefined`, empty, and whitespace-only key values identically and never throws; the Live_Map always has a usable tile source, falling back to OpenStreetMap with the theme-correct CSS filter.
- **Legacy routes** (Requirements 18.9, 35.12, 39.5): `resolveLegacyRoute` and the `next.config.ts` `redirects()` entries built from the same `LEGACY_ROUTES` list ensure `/feeders`, `/my-feeders`, and `/fairness` always resolve to `/`, including with a trailing slash or a query string, so no stale bookmark or link produces a 404 or a dead screen.
- **Interactive-control contrast vs. hairline borders** (Requirements 16.3, 23.4, 33.4): resolved by role, per "Design tokens" above — decorative borders use `--border`, interactive-control boundaries use `--border-muted` or a `--primary` fill, so the 1px-hairline rule and the 4.5:1 contrast rule do not conflict.

## Testing Strategy

**Unit tests** cover:
- Block boundaries at 06:00, 14:00, 22:00, and the midnight crossing inside Block C (Requirement 17.1).
- Outages that start before, end after, or span the 00:00 boundary of Block C (Requirement 17.3).
- Operator PIN flow transitions (correct PIN, wrong PIN, third-wrong-PIN lockout, session end relocks) (Requirement 10).
- Fault-category branches (Known shows reason/ETA, Unknown shows "under investigation") and fault form field requirements (Requirements 9.2-9.4, 12.1, 12.2).
- Static seed-data shape assertions (Requirement 1.1-1.8) and Translation_Layer key-completeness assertion (Requirement 15.4).
- Component/rendering and accessibility checks (touch target sizes, status color+icon pairing, no-horizontal-scroll at 360px, bell accessible label) via snapshot/DOM assertions, not PBT.
- Integration-style checks for cross-tab propagation timing, `localStorage` write latency, and UI re-render within 1 second of a store change (Requirements 3.7, 4.8, 5.4, 14.2) using a fake timer/mocked storage event.
- App shell: active nav entry highlight and `aria-current`, bottom bar content clearance, presence of the five entries, header bell visibility, separate operator entry point (Requirement 18).
- Dashboard: tile-to-store wiring with representative fixtures (one of each status), detail stage selection/deselection, empty-watchlist and empty-report states (Requirement 19, 29.3 counterpart in Detail_Stage).
- Icon set: one snapshot per icon for both the `title` (role="img") and no-title (aria-hidden) render paths (Requirement 20.7).
- Settings page: each control change updates the store and is reflected in another simulated tab via a mocked storage event within the stated latency (Requirement 21.8, 21.13).
- Theme: contrast ratio assertions computed from the CSS variable values for both `data-theme` values; no-flash check via snapshotting the server-rendered `<html>` attribute set by the inline script (Requirement 16.2, 23.3, 23.4).
- Map chrome: default Leaflet zoom/attribution controls absent, custom controls present with correct touch target size, attribution auto-collapse and Info_Button re-reveal timing via fake timers, tile-error fallback list view (Requirements 24, 16.10).
- Map search: debounced local list updates within 200 ms using fake timers; explicit-submit-only call to the injected Nominatim client; cached-result short-circuit; offline/timeout message path (Requirement 25).
- Locate Me / simulated pin: permission-denied and unavailable branches, marker replacement on repeated Locate Me, reduced-motion static ring, in-memory-only position (never read back from storage in the test) (Requirement 26).
- Feeder zone interaction: hover/press highlight, zoom-to-feeder bounds call, pinned-state label toggle (Requirement 27).
- Contact_Sheet: focus trap keeps focus inside, Escape/backdrop/close all return focus to the trigger, clipboard success and fallback paths (Requirement 28).
- Report_Drawer: required Issue_Tag validation, 500-character notes limit, preview creation and revocation call counts for close/replace/submit, Call Lineman tel link, drawer-stays-open on FAULT clearing mid-edit (Requirement 29).
- Report repository: IndexedDB add/list/clear against a fake-indexeddb implementation, cross-tab change notification via a mocked `BroadcastChannel` and via the `localStorage` ping fallback, quota-exceeded and unavailable rejection paths (Requirement 30).
- Operator report review and upgrade: Mark as Known hidden for Known/resolved faults, validation reuse from Requirement 12, operator log entry shape, alert events limited to subscribed feeders (Requirement 32).
- Design-token hygiene: a repository-wide grep/lint check that no component class name matches `bg-status-`, `text-status-`, `border-status-`, `bg-danger`, or `border-danger`, enforcing the token migration described under "Design tokens" (Requirements 16.2, 33.4).
- Shell and Overview: Sidebar/BottomBar/MobileTopBar render exactly four entries with 48px targets and `aria-current` highlighting; KpiStrip renders all three cards from `summarize` fixtures including the "no feeder active" and "no next feeder" cases; Overview section order and the empty-watchlist hint; FeederCard's fixed three-row content for each status including FAULT with an unresolved fault (Requirements 18, 19, 37).
- FeederDetailDrawer: opens without changing the URL, traps focus, closes on Escape/outside-tap/close button and returns focus to the opener, renders the 7-day fairness row, fault diagnostics, Lineman contact card, Report Field Issue button and feed, each wired to the same fixtures used for the deleted screens it replaces (Requirement 34).
- Live_Map: `tileSource` branch coverage (key present/absent/blank, both themes) wired into a `TileLayer` snapshot; CARTO credit always visible and non-collapsing; OSM credit collapse/reveal timing via fake timers (reusing the existing `attributionReducer` tests); FeederStrip activates `fitBounds` with the right feeder's zone bounds; popup Details opens the drawer (Requirements 24, 35).
- Operator layout: table roles and `tabular-nums` timestamps rendered via `formatTime`, Overload_Warning shown as a bordered panel rather than a colored banner (Requirement 36).
- Settings: SegmentedControl keyboard roving and `aria-checked`, selection shown by fill/icon/aria rather than color alone, each control writing through the existing `setPreference` path (Requirement 38).
- Build verification: `tsc --noEmit` and `next build` exit 0 in CI; the overflow smoke script asserts no horizontal scroll at 360px, 390px, and 1280px on `/`, `/map`, `/settings`, `/operator`; redirect smoke test asserts `/feeders`, `/my-feeders`, `/fairness` resolve to `/` (Requirement 39).

**Property-based tests** implement each Correctness Property above as a single property test using **fast-check** (TypeScript/JavaScript PBT library), configured for a minimum of 100 runs per property. Each test file tags its test with a comment referencing the design property, for example:

```ts
// Feature: agrogrid-mvp, Property 24: Compensation duration equals in-block outage overlap
test.prop([blockArb, outageArb])('compensation duration equals overlap minutes', (block, outage) => {
  const window = computeCompensationWindow(block, outage, []);
  expect(window.durationMin).toBe(overlapMinutes(block, outage));
});
```

Custom fast-check arbitraries are defined once in `src/lib/__testing__/arbitraries.ts` for: timestamps within a multi-day range, `RotationSequence` values (all permutations of 4 feeder ids across the 4 slots), `Outage`/block interval pairs (including deliberately midnight-crossing and deliberately invalid-reversed variants), GeoJSON polygons with a guaranteed-interior point generator, feeder/landmark/transformer name strings with case-mutation, `AlertEvent`/subscription-set generators, partial/malformed `Preferences`-shaped objects, time zone offsets, `FieldReportMeta` values with mutated/missing fields, candidate file `{ type, size }` pairs spanning both sides of `MAX_MEDIA_BYTES` and the image/video/other type boundary, `Fault` values in each category/resolved combination, `Theme` and CARTO-key-shaped strings (present, empty, whitespace-only, with surrounding whitespace) for `tileSource`, path strings built from the legacy-route set with optional trailing slash/query/hash for `resolveLegacyRoute`, and feeder boundary polygons for `zoneBounds`.

All tests run through a single command, `npm test` (Vitest, configured for both unit and property tests), satisfying Requirement 17.5.
