# Design Document

## Overview

AgroGrid MVP is a client-only Next.js (App Router) application. There is no backend: the authoritative "live" state for the demo (feeder statuses, faults, compensation windows, rotation sequence, operator action log, Demo_Clock) lives in a single shared state store that is persisted to `localStorage` and synchronized across browser tabs of the same browser via the Storage event. Farmer preferences (Watchlist, Alert_Subscriptions, language, notification log) are separate `localStorage`-backed stores so that farmer personalization and substation state can evolve independently (Requirement 5.6).

All scheduling and compensation math (block lookup, queue ordering, rotation advancement, outage-to-compensation conversion, status derivation) is isolated in a dependency-free `src/lib/schedule-engine` module of pure functions, per the `tech.md` steering rule. These functions take the current time and all other facts as explicit arguments, never reading `Date.now()`, `Math.random()`, or touching the DOM/`window`. React components and Zustand-style stores call into this module but contain no scheduling arithmetic themselves.

The UI splits into three areas under the App Router:

- `/` (Dashboard) and farmer routes (`/feeders`, `/my-feeders`, `/fairness`, `/settings`) — the Farmer_App, bilingual, with Night and Daylight themes.
- `/operator` — the PIN-gated Operator_Panel, English-only.
- Shared layout providing the Translation_Layer, theme, preferences, and the shared-state provider to both, plus the farmer app shell (Navigation_Rail / Bottom_Bar).

The latest revision (Requirements 18-32) adds: an app shell, a 12-column Dashboard, an inline SVG icon set, a Settings store and page, a pure `formatTime` helper, a CSS-variable theme mechanism applied before first paint, redesigned map controls with attribution, map search (local plus Nominatim), Locate Me with a simulated pin, a Contact_Sheet, a field-report drawer backed by an IndexedDB repository, and operator review of reports with an Unknown-to-Known fault upgrade. New decision-heavy logic stays in pure `src/lib` modules. Side-effecting code (IndexedDB, `fetch`, geolocation, `BroadcastChannel`) lives in `src/services` or `src/store` and receives its dependencies by injection so it can be tested without a browser.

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

**Theme mechanism (R21, R23).** The active theme is the `data-theme="night" | "day"` attribute on `<html>`. `globals.css` defines the palette as CSS custom properties under `:root[data-theme="night"]` and `:root[data-theme="day"]`, and Tailwind colors reference those variables (for example `bg-surface`, `text-fg`, `border-border`). `layout.tsx` renders a small inline `<script>` in `<head>` that reads the stored preferences key (`agrogrid.preferences.v1`), validates the theme value inline, and sets `data-theme` (and `lang`) on `<html>` before first paint. An invalid or missing value yields `night`. `<html>` carries `suppressHydrationWarning` because the attribute is set before React hydrates. The preferences store updates the attribute on every change, so no reload is needed. Leaflet tiles use a CSS filter on the tile pane in night mode (`.agrogrid-map[data-theme] .leaflet-tile-pane`) and no filter in day mode, while Feeder lines and zones use theme-aware stroke variables.

**Preferences (R21, R22).** `preferencesStore` follows the existing `persistedStore.ts` pattern: validated read from `localStorage`, write within 1 second, `storage` event listener for cross-tab propagation. It owns `{ timeFormat, language, theme }`. The existing `languageStore` becomes a thin selector over `preferencesStore` (the old `agrogrid.language` key is read once as a migration source if the preferences key is absent). All times flow through `useFormatTime()`, a hook that binds `formatTime` to the current preferences.

**App shell (R18).** `AppShell` is rendered by `layout.tsx` for all routes except `/operator`. At `min-width: 1024px` it shows `NavRail` on the left. Below that it shows `BottomBar`, fixed to the bottom, and the content wrapper adds bottom padding equal to the bar height plus the safe-area inset so the last row remains reachable. Entries are Dashboard (`/`), All Feeders (`/feeders`), My Feeders (`/my-feeders`), Fair Schedule (`/fairness`), Settings (`/settings`). The active entry uses `aria-current="page"`, a label, and a highlight. The header (`AppHeader`) keeps the Notification Bell and no longer holds the language toggle. A separate small "Operator" link sits in the header overflow area, outside the five main entries.

**Dashboard (R19).** `src/app/page.tsx` renders a 12-column CSS grid (`grid-cols-12`, collapsing to one column below 640px). Layout: four `SummaryTile`s (each `col-span-3` on large screens, two per row on medium, one per row on small), a `FeederCard` list in Queue_Order, and the `DetailStage` with the map and, for a selected Feeder, its Fault and Lineman card and report list. Tile numbers come from the pure `summary.ts`. Selecting a card stores `selectedFeederId` in component state only.

**Icons (R20).** `src/components/icons/` holds one inline SVG component per icon (feeder, tubewell, transformer, power line, lineman, bell, make-up power, fault, map pin, location, settings, and the four statuses). Each takes `title?: string`. With a title it renders `role="img"` and `<title>`; without one it renders `aria-hidden="true"`. No external icon font or image is requested.

**Map additions (R24-R27).** `MapClient.tsx` keeps its custom `SafeMapContainer` (which creates and destroys the Leaflet map imperatively and survives React strict-mode double mounting). It is configured with `zoomControl: false` and `attributionControl: false`. The new overlays are plain React siblings positioned over the map container: `MapControls` (zoom in, zoom out, Locate Me), `MapSearch`, `AttributionCredit` plus `InfoButton`, and `YouMarker` (a Leaflet `divIcon`). They talk to the Leaflet map through a `MapHandle` (`zoomIn`, `zoomOut`, `flyTo`, `fitBounds`) exposed by `SafeMapContainer` via a ref callback. `MapProps` gains `selectedFeederId`, `highlightedFeederId`, `youPosition`, `simulatePinArmed`, and `onZoomToFeeder`. Attribution state is a small pure reducer, `attributionReducer(state, event)`, with events `appear`, `timeout`, `interact`, `infoPressed`; the component schedules a 5-second timer on `appear` and `infoPressed`.

**Place search (R25).** `src/lib/place-search.ts` is pure: `normalizeQuery`, `cacheKey`, `buildNominatimUrl`, and `nextAllowedTime(lastRequestMs, nowMs, minIntervalMs)`. `src/services/nominatim.ts` creates a client from `{ fetch, now, sleep }` (all injected), holding an in-memory `Map` cache and the `lastRequestMs`. It sends only on explicit `submit(text)`, delays to honour 1 request per second, aborts after 10 seconds, and maps failures to `{ kind: 'unavailable' }`. Typing never calls it; typing calls only the pure local `searchItems`.

**Locate Me and simulated pin (R26).** A `useLocate` hook wraps `navigator.geolocation.getCurrentPosition` and returns a discriminated result (`position | denied | unavailable`). A pure `identifyFeeder(point, feeders)` in `geo.ts` returns `{ kind: 'inside', feederId } | { kind: 'nearest', feederId, distanceMeters }`. The position lives in component state only and is never written to storage or sent anywhere. When `simulatePinArmed` is true, `onMapTap` places the pin instead of its normal action.

**Contact_Sheet (R28).** `ContactSheet` is a modal dialog rendered in a portal with a focus trap. It restores focus to the trigger on close (Escape, backdrop tap, or close button). Copy uses `navigator.clipboard.writeText` and falls back to showing selectable text plus a manual-copy message. `telHref(phone)` already exists in `src/lib/tel.ts`.

**Field reports (R29-R31).** `ReportDrawer` is a controlled form. Previews use `URL.createObjectURL`; a `usePreviewUrl(file)` hook revokes the URL on file replacement, close, submit, and unmount. `src/lib/media.ts` validates type and size. `src/services/report-repository.ts` wraps IndexedDB (database `agrogrid-reports`, object store `reports` keyed by `id`, index `byFeeder`). Metadata and the media `Blob` are stored in the same record. After every write or clear, the repository posts `{ type: 'reports-changed' }` on a `BroadcastChannel('agrogrid-reports')`. Where `BroadcastChannel` is missing it writes a timestamp to `localStorage` key `agrogrid.reports.ping`, which other tabs observe through the `storage` event. `useReports()` subscribes to either signal and reloads. `ReportList` creates object URLs for stored blobs and revokes them on unmount or when the entry leaves the view.

**Operator review and upgrade (R32).** `substationStore` gains `upgradeFaultToKnown(feederId, reason, etaMs, nowMs)`, which calls the pure `upgradeFault` in `src/lib/fault-upgrade.ts`, replaces the fault in state, appends an `operatorLog` entry with action `FAULT_UPGRADED_TO_KNOWN`, and passes the old and new derived state through the existing transition diff so that FAULT and SCHEDULE_CHANGE alert events are raised for subscribed Feeders only.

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

**Property-based tests** implement each Correctness Property above as a single property test using **fast-check** (TypeScript/JavaScript PBT library), configured for a minimum of 100 runs per property. Each test file tags its test with a comment referencing the design property, for example:

```ts
// Feature: agrogrid-mvp, Property 24: Compensation duration equals in-block outage overlap
test.prop([blockArb, outageArb])('compensation duration equals overlap minutes', (block, outage) => {
  const window = computeCompensationWindow(block, outage, []);
  expect(window.durationMin).toBe(overlapMinutes(block, outage));
});
```

Custom fast-check arbitraries are defined once in `src/lib/__testing__/arbitraries.ts` for: timestamps within a multi-day range, `RotationSequence` values (all permutations of 4 feeder ids across the 4 slots), `Outage`/block interval pairs (including deliberately midnight-crossing and deliberately invalid-reversed variants), GeoJSON polygons with a guaranteed-interior point generator, feeder/landmark/transformer name strings with case-mutation, `AlertEvent`/subscription-set generators, partial/malformed `Preferences`-shaped objects, time zone offsets, `FieldReportMeta` values with mutated/missing fields, candidate file `{ type, size }` pairs spanning both sides of `MAX_MEDIA_BYTES` and the image/video/other type boundary, and `Fault` values in each category/resolved combination.

All tests run through a single command, `npm test` (Vitest, configured for both unit and property tests), satisfying Requirement 17.5.
