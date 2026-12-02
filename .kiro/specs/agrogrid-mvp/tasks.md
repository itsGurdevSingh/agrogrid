# Implementation Plan: AgroGrid MVP

## Overview

Implementation is in TypeScript (the design uses TypeScript) on Next.js App Router, Tailwind CSS, Leaflet, and Vitest with fast-check. Work proceeds bottom-up: pure `src/lib` modules first (schedule engine, compensation, geo, search, alerts, validation, translation), each followed by its property tests. Next come the client stores, then shared UI, map, farmer screens, and the operator panel. The last step wires everything together. Before writing any Next.js code, read the relevant guide in `node_modules/next/dist/docs/`, as required by `AGENTS.md`. Each property test goes in its own file, `src/lib/__tests__/pNN-<name>.test.ts` (or `src/store/__tests__/` for store-level properties), and runs at least 100 iterations.

## Tasks

- [x] 1. Set up project tooling and test infrastructure
  - Read the relevant guides in `node_modules/next/dist/docs/` (App Router, lazy loading / `ssr: false` in Client Components)
  - Install `leaflet`, `react-leaflet`, `@types/leaflet`, `@types/geojson`, `vitest`, `fast-check`, `@fast-check/vitest`, `jsdom`, and `@testing-library/react`
  - Add `vitest.config.ts` and a `"test": "vitest --run"` script in `package.json` so one command runs all tests once and exits
  - Confirm `"strict": true` in `tsconfig.json`
  - Create the empty `src/lib/`, `src/store/`, `src/components/` directory structure
  - _Requirements: 17.5_

- [x] 2. Define domain types, validation, seed data, and test arbitraries
  - [x] 2.1 Create domain types and stored-shape validators
    - Create `src/lib/types.ts` with `Feeder`, `Fault`, `SubstationState`, `DemoClock`, `Watchlist`, `AlertSubscriptions`, `FeederStatus`, `BlockId`
    - Create `src/lib/validation.ts` with hand-rolled non-throwing validators for `Feeder`, `Fault`, stored substation state, stored watchlist, and stored subscriptions, returning `{ ok: true; value } | { ok: false; error; field?; feederId? }`
    - _Requirements: 1.2, 1.3, 1.4, 1.5, 1.10, 4.10, 14.5_

  - [x] 2.2 Create Seed_Data and seed loader
    - Create `src/lib/seed.ts` with exactly four feeders: EN/PA names, GeoJSON polygon and line, at least 2 landmarks and 2 transformers each, one lineman each, initial status, queue position, and initial slot (each of A/B/C/IDLE held once)
    - Define Blocks A/B/C constants and the initial rotation sequence and Demo_Clock
    - Implement a loader that validates the seed and returns an error naming the invalid field and feeder
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.10_

  - [x] 2.3 Create shared fast-check arbitraries
    - Create `src/lib/__testing__/arbitraries.ts` with generators for timestamps, `RotationSequence` permutations, block/outage pairs (including midnight-crossing and reversed-invalid), polygons with a guaranteed interior point, case-mutated name substrings, and `AlertEvent` and subscription sets
    - _Requirements: 17.2, 17.4_

  - [ ]* 2.4 Write property test for feeder serialization round trip
    - **Property 1: Feeder serialization round trip**
    - **Validates: Requirements 1.9**

  - [ ]* 2.5 Write unit tests for seed data
    - Assert seed shape (4 feeders, landmarks, transformers, lineman, slots) and the validation error path naming field and feeder
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.10_

- [x] 3. Implement the schedule engine (pure)
  - [x] 3.1 Implement `src/lib/schedule-engine.ts`
    - Implement `resolveBlockForTime`, `rotationDayFor` (06:00-anchored; 00:00-05:59 belongs to Block C of the previous day), `assignmentsForDay`, `advanceRotation`, `projectedStartTime`, `computeQueueOrder`, and `fairnessSchedule`
    - No `Date.now()`, `new Date()` without arguments, `Math.random()`, I/O, input mutation, or React/browser imports
    - Handle the 22:00-06:00 block crossing midnight explicitly
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 7.1, 7.2, 7.3_

  - [ ]* 3.2 Write property test for block lookup
    - **Property 2: Block lookup always contains the queried time**
    - **Validates: Requirements 2.3, 2.4**

  - [ ]* 3.3 Write property test for daily assignment bijection
    - **Property 3: Daily assignment is a bijection onto {A, B, C, Idle}**
    - **Validates: Requirements 2.5**

  - [ ]* 3.4 Write property test for rotation periodicity
    - **Property 4: Rotation periodicity**
    - **Validates: Requirements 2.6, 13.3, 13.6**

  - [ ]* 3.5 Write property test for queue order
    - **Property 5: Queue order is a complete, correctly sorted permutation**
    - **Validates: Requirements 2.7, 3.4, 11.2, 11.3, 13.4**

  - [ ]* 3.6 Write property test for engine determinism
    - **Property 6: Schedule_Engine determinism**
    - **Validates: Requirements 2.8**

  - [ ]* 3.7 Write property test for the fairness invariant
    - **Property 23: Fairness invariant over four consecutive Rotation_Days**
    - **Validates: Requirements 7.4**

  - [ ]* 3.8 Write unit tests for block boundaries
    - Cover 06:00, 14:00, 22:00, and the midnight crossing inside Block C
    - _Requirements: 17.1_

- [x] 4. Implement the clock and countdown helpers
  - [x] 4.1 Implement `src/lib/clock.ts` and time formatting
    - Implement `computeNow(clock, realNowMs)` supporting device mode and fixed mode with speed multiplier
    - Implement a remaining-time helper returning non-negative hours and minutes
    - Implement 24-hour HH:MM formatting that takes a language argument and uses numerals consistently per language
    - _Requirements: 3.5, 3.6, 14.7, 15.8_

  - [ ]* 4.2 Write property test for countdown
    - **Property 7: Remaining-time countdown is non-negative and monotonically shrinks**
    - **Validates: Requirements 3.5, 3.6**

- [x] 5. Implement compensation (pure)
  - [x] 5.1 Implement `src/lib/compensation.ts`
    - Implement `overlapMinutes`, `computeCompensationWindow` (clamp to block, place at block end, slide past busy intervals), `validateOutage` (accept true midnight crossing inside Block C, reject reversed input), and `mergeCompensation`
    - All results exact to the minute
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 12.10_

  - [ ]* 5.2 Write property test for compensation duration
    - **Property 24: Compensation duration equals in-block outage overlap**
    - **Validates: Requirements 8.1, 8.2, 8.4, 8.5, 8.8**

  - [ ]* 5.3 Write property test for outage validation
    - **Property 25: Outage validator distinguishes true midnight-crossing from reversed input**
    - **Validates: Requirements 8.6**

  - [ ]* 5.4 Write property test for compensation placement
    - **Property 26: Compensation placement never overlaps other busy intervals**
    - **Validates: Requirements 8.7, 12.6**

  - [ ]* 5.5 Write property test for outage splitting
    - **Property 27: Splitting an outage preserves total compensation (metamorphic)**
    - **Validates: Requirements 8.9**

  - [ ]* 5.6 Write unit tests for outage edge cases
    - Cover outages starting before the block, ending after it, and spanning 00:00 inside Block C
    - _Requirements: 17.3, 8.3, 8.4, 8.5_

  - [x] 5.7 Add `statusFromSchedule` to the schedule engine
    - Derive ACTIVE, QUEUED, FAULT, or COMPENSATION from rotation, current time, compensation window, and fault flag
    - COMPENSATION applies exactly when `now` is in `[window.startMs, window.endMs)`
    - _Requirements: 8.11, 9.10, 12.8, 12.9_

  - [ ]* 5.8 Write property test for compensation status
    - **Property 28: Feeder status reflects compensation window membership**
    - **Validates: Requirements 8.11**

- [x] 6. Implement geo, search, watchlist, subscriptions, alerts, and fault-form validators (pure)
  - [x] 6.1 Implement `src/lib/geo.ts`
    - Implement `pointInPolygon`, `findFeederContainingPoint`, and `nearestFeederByLine`
    - _Requirements: 4.3, 4.4_

  - [ ]* 6.2 Write property test for point-in-polygon lookup
    - **Property 8: Point-in-polygon lookup matches the containing feeder**
    - **Validates: Requirements 4.3**

  - [ ]* 6.3 Write property test for nearest-feeder fallback
    - **Property 9: Nearest-feeder fallback is the true arg-min by distance**
    - **Validates: Requirements 4.4**

  - [x] 6.4 Implement `src/lib/search.ts`
    - `searchFeeders` matches feeder names, landmark names, and transformer ids in English and Punjabi, case-insensitively
    - _Requirements: 4.6_

  - [ ]* 6.5 Write property test for search
    - **Property 10: Search is case-insensitive and finds owning feeders**
    - **Validates: Requirements 4.6**

  - [x] 6.6 Implement `src/lib/watchlist.ts` and `src/lib/subscriptions.ts`
    - Implement `addToWatchlist` (idempotent, reports `alreadyPresent`), `removeFromWatchlist`, `sanitizeWatchlist` (never throws), `toggleSubscription`, and serialize/deserialize helpers
    - _Requirements: 4.8, 4.9, 4.10, 4.13, 4.14, 5.2, 5.3, 5.6, 5.7_

  - [ ]* 6.7 Write property test for watchlist sanitization
    - **Property 11: Stored watchlist sanitization keeps only valid, known entries**
    - **Validates: Requirements 4.10**

  - [ ]* 6.8 Write property test for watchlist idempotence
    - **Property 12: Adding a feeder to the watchlist is idempotent**
    - **Validates: Requirements 4.13**

  - [ ]* 6.9 Write property test for watchlist and subscription round trip
    - **Property 13: Watchlist and Alert_Subscriptions round trip**
    - **Validates: Requirements 4.14, 5.7, 17.4**

  - [ ]* 6.10 Write property test for bell toggle
    - **Property 14: Bell toggle is an involution scoped to one feeder**
    - **Validates: Requirements 5.2, 5.3**

  - [ ]* 6.11 Write property test for watchlist and subscription independence
    - **Property 15: Watchlist and subscriptions are independent**
    - **Validates: Requirements 5.6**

  - [x] 6.12 Implement `src/lib/alerts.ts`
    - Implement `deriveAlertEvents`, `appendAlerts` (cap 100, most recent kept), `markAllRead`, `unreadCount`, and `sortedReverseChronological`
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.7, 6.8, 6.9, 6.10, 6.14, 6.15_

  - [ ]* 6.13 Write property test for alert gating by subscription
    - **Property 16: Alert events fire if and only if the feeder is subscribed**
    - **Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.14**

  - [ ]* 6.14 Write property test for unread count
    - **Property 18: Unread badge count matches unread alerts, hidden at zero**
    - **Validates: Requirements 6.7, 6.8**

  - [ ]* 6.15 Write property test for drawer ordering and mark-read
    - **Property 19: Opening the drawer sorts and marks all read**
    - **Validates: Requirements 6.9**

  - [ ]* 6.16 Write property test for clearing alerts
    - **Property 20: Clearing removes all alerts**
    - **Validates: Requirements 6.10**

  - [ ]* 6.17 Write property test for the 100-alert cap
    - **Property 21: Alert log retains at most 100, most-recent-first**
    - **Validates: Requirements 6.15**

  - [x] 6.18 Add fault-form validators to `src/lib/validation.ts`
    - Lost minutes must be a whole number of at least 1
    - Lost minutes must not exceed the remaining block minutes, and a rejection reports the maximum
    - A Known fault requires a reason and an ETA
    - _Requirements: 12.2, 12.3, 12.4_

  - [ ]* 6.19 Write property test for lost-minutes validation
    - **Property 31: Lost-minutes validation accepts only positive integers**
    - **Validates: Requirements 12.3**

  - [ ]* 6.20 Write property test for lost-minutes upper bound
    - **Property 32: Lost-minutes bound validation matches remaining block time**
    - **Validates: Requirements 12.4**

- [x] 7. Implement the Translation_Layer
  - [x] 7.1 Implement `src/lib/translate.ts` and string tables
    - Implement `t(key, lang)` with English and Punjabi values for every user-visible string (statuses, blocks, fault categories, alert messages, operator-independent farmer UI text)
    - Include alert message keys so toast, drawer, and Web Notification text can all be derived from an `AlertEvent`
    - _Requirements: 15.3, 15.4, 15.6, 15.9, 6.16_

  - [ ]* 7.2 Write property test for alert text language
    - **Property 22: Alert and UI text follows the selected language**
    - **Validates: Requirements 6.16**

  - [ ]* 7.3 Write unit test for translation key completeness
    - Every key has a non-empty English and Punjabi value
    - _Requirements: 15.4_

- [x] 8. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 9. Implement client stores
  - [x] 9.1 Implement the substation store
    - Create `src/store/substationStore.ts`, a single shared store with feeders, faults, compensation, rotation, operator log, and Demo_Clock
    - Persist to `localStorage` key `agrogrid.substation.v1` on every mutation and restore on start, falling back to Seed_Data with a reset notice if the stored value is malformed
    - Sync across tabs through the `storage` event
    - Implement mutations: power on/off with overload detection and confirmed override logging, log fault (sets FAULT, recomputes compensation, merges repeated faults), resolve fault, rotate shift, set clock, and reset to seed
    - Diff old and new derived state after each mutation to emit `StateTransition` objects (ACTIVE, COMPENSATION, FAULT, SCHEDULE_CHANGE)
    - Contain no scheduling arithmetic; call `src/lib` only
    - _Requirements: 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 11.9, 12.5, 12.6, 12.7, 12.8, 12.9, 12.10, 13.3, 13.4, 13.5, 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7_

  - [ ]* 9.2 Write property test for malformed stored state
    - **Property 35: Malformed stored substation state falls back to Seed_Data**
    - **Validates: Requirements 14.5**

  - [ ]* 9.3 Write property test for fault resolution
    - **Property 29: Resolving a fault restores the schedule-derived status**
    - **Validates: Requirements 9.10**

  - [ ]* 9.4 Write property test for overload warning
    - **Property 33: Overload warning triggers exactly on double-ACTIVE, and declining is a no-op**
    - **Validates: Requirements 11.4, 11.5, 11.6**

  - [ ]* 9.5 Write property test for additive compensation
    - **Property 34: Repeated faults accumulate compensation minutes additively**
    - **Validates: Requirements 12.10**

  - [ ]* 9.6 Write unit tests for substation store persistence and sync
    - Cover localStorage write on mutation, cross-tab propagation via a mocked storage event, and reset to seed
    - _Requirements: 14.2, 14.3, 14.4, 14.6_

  - [x] 9.7 Implement the farmer preference stores
    - Create `src/store/watchlistStore.ts`, `subscriptionStore.ts`, `notificationStore.ts`, and `languageStore.ts`
    - Persist each to localStorage under its own key, restore on start, and sanitize invalid stored entries
    - Language defaults to English
    - The notification store consumes substation `StateTransition` events through `deriveAlertEvents` and `appendAlerts`, and exposes mark-read and clear
    - Wrap Web Notification creation so unsupported or denied permission never throws and never blocks the toast or drawer
    - _Requirements: 4.8, 4.9, 4.10, 5.4, 5.5, 5.6, 6.1, 6.2, 6.3, 6.4, 6.11, 6.12, 6.13, 6.14, 6.15, 15.5, 15.6_

  - [ ]* 9.8 Write unit tests for farmer stores
    - Cover restore from localStorage, notification permission fallbacks, language default, and persistence
    - _Requirements: 4.9, 5.5, 6.13, 15.5, 15.6_

- [x] 10. Build the layout and shared farmer UI components
  - [x] 10.1 Build the root layout, Night_Theme, and header
    - Update `src/app/layout.tsx`, `globals.css`, and Tailwind config for the high-contrast dark theme (contrast at least 7:1 for body text, base font 18px or larger)
    - Load a Gurmukhi-capable font
    - Add providers, `LanguageToggle`, and a `NotificationBell` with Unread_Badge in the header of every farmer screen
    - Language switch re-renders without a page reload
    - Add `useNow()` hook over `computeNow` and the Demo_Clock
    - _Requirements: 6.7, 6.8, 15.1, 15.2, 15.7, 16.1, 16.2, 16.3, 16.4_

  - [x] 10.2 Build feeder components
    - Create `StatusBadge` (distinct color plus icon plus label for each of ACTIVE, QUEUED, FAULT, COMPENSATION), `BellToggle` (48x48 minimum, accessible label with feeder name and state), `FeederCard`, and `FaultLinemanCard`
    - `FeederCard` shows lineman name and phone, a live timer at 32px or larger, and any compensation window
    - `FaultLinemanCard` shows the Known/Unknown category, reason and ETA for Known, a "cause under investigation" label for Unknown, lineman contact, the compensation window, and a Call Lineman `tel:` link with a 48x48 target
    - Take all strings from the Translation_Layer
    - _Requirements: 3.2, 3.3, 3.5, 3.6, 5.1, 5.8, 8.10, 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8, 9.9, 16.3, 16.4, 16.5, 16.6_

  - [ ]* 10.3 Write property test for the tel link
    - **Property 30: Lineman tel link is built from the phone number**
    - **Validates: Requirements 9.6**

  - [x] 10.4 Build notification UI
    - Create `NotificationDrawer` (reverse chronological, marks read on open, clear button), `ToastHost` (within 1 second of an event), and the Web Notification call site
    - All text is rendered in the selected language
    - _Requirements: 6.5, 6.6, 6.9, 6.10, 6.11, 6.12, 6.13, 6.16_

  - [ ]* 10.5 Write property test for rendered alert content
    - **Property 17: Rendered alert content matches its source event**
    - **Validates: Requirements 6.5, 6.6**

  - [ ]* 10.6 Write unit tests for UI accessibility
    - Check touch target classes, bell accessible label, status color-plus-icon pairing, and the fault card Known/Unknown branches
    - _Requirements: 5.8, 9.2, 9.3, 9.4, 9.7, 16.4, 16.5, 16.6_

- [x] 11. Build the Leaflet map
  - [x] 11.1 Implement map components
    - Create `src/components/map/MapClient.tsx` (`'use client'`, react-leaflet) rendering feeder boundaries, lines, and markers on OpenStreetMap tiles with a dark-compatible style
    - Create a client wrapper that imports it with `next/dynamic` and `{ ssr: false }`
    - A feeder tap opens a popup with name, status, queue position, projected start, and a `BellToggle`, plus a pin action with confirmation
    - On tile `error`, fall back to a list view of feeders
    - _Requirements: 3.8, 3.9, 4.2, 16.8, 16.9, 16.10_

- [x] 12. Build farmer screens
  - [x] 12.1 Build the All Feeders screen at `/feeders`
    - List four feeders in Queue_Order with status, queue position, block, projected start, remaining or countdown time, and ACTIVE highlighted
    - Include the map
    - Update within 1 second of store changes
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.10_

  - [x] 12.2 Build the My Feeders screen at `/my-feeders`
    - Show saved feeders side by side or stacked with live timer, queue position, next-turn start, and compensation window
    - Pin via map tap, GPS match (with denied and no-match branches offering the nearest feeder), and search
    - Show an already-saved message for duplicates and instructions for all three pinning methods when empty
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.11, 4.12, 4.13, 4.15, 8.10_

  - [x] 12.3 Build the fairness screen at `/fairness`
    - Show a seven-day grid from `fairnessSchedule`, with day, night, and idle marking and watchlist feeders highlighted
    - Regenerate from the new rotation after the operator rotates
    - _Requirements: 7.1, 7.2, 7.3, 7.5, 7.6_

  - [x] 12.4 Add navigation and home page
    - Update `src/app/page.tsx` to link to or redirect to `/feeders`
    - Add navigation between the three farmer screens
    - Layout must not scroll horizontally at 360px
    - _Requirements: 3.1, 16.7_

  - [ ]* 12.5 Write unit tests for farmer screens
    - Cover queue-ordered rendering, empty-watchlist instructions, duplicate-add message, geolocation branches, and Punjabi/English toggle on a screen
    - _Requirements: 3.4, 4.4, 4.5, 4.13, 4.15, 15.2_

- [x] 13. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 14. Build the Operator_Panel
  - [x] 14.1 Build the PIN gate at `/operator`
    - Create `OperatorGate` with PIN 1234, per-session unlock (sessionStorage), error on wrong PIN, 30-second lockout after three consecutive wrong PINs with a remaining-time display, and a demo-credential notice
    - Operator text is English only
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 15.10_

  - [x] 14.2 Build power controls with overload confirmation
    - Per-feeder toggle showing status, and an Overload_Warning dialog naming both feeders that requires confirmation
    - Declining changes nothing
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6_

  - [x] 14.3 Build the fault logging form and resolve control
    - Fields: feeder, Known/Unknown, lost minutes, outage start, plus reason and ETA for Known
    - Show inline validation messages including the maximum allowed
    - Include a resolve-fault control
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7, 12.8, 12.9, 12.10_

  - [x] 14.4 Build the Rotate Shift control
    - Show a preview of the new sequence and require confirmation
    - Warn when a feeder has an unresolved fault and require confirmation
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.7_

  - [x] 14.5 Build the action log, Demo_Clock control, and reset
    - Show the operator action log with timestamp, feeder, and action (including overload overrides)
    - Switch the Demo_Clock between device time and a fixed time with a speed multiplier
    - Add a reset-to-seed control with confirmation
    - _Requirements: 11.8, 14.6, 14.7_

  - [x] 14.6 Compose the operator page
    - Wire all operator components into `src/app/operator/page.tsx` behind `OperatorGate`
    - Verify farmer screens react to operator actions through the shared store
    - _Requirements: 10.1, 10.2, 11.7, 11.9, 12.7, 14.2_

  - [ ]* 14.7 Write unit tests for operator flows
    - Cover the PIN state machine (correct, wrong, third-wrong lockout, relock), the overload dialog accept and decline paths, fault form validation, and the rotate preview
    - _Requirements: 10.2, 10.3, 10.4, 10.5, 11.4, 11.5, 12.3, 12.4, 13.2_

- [x] 15. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 16. Translation keys and time formatting (Requirements 20, 22)
  - [x] 16.1 Append translation keys for Requirements 18-32
    - Append (do not reorder or remove) English and Punjabi values to `src/lib/translate.ts` for: navigation entries, Settings labels, Make-up power, "Cause known" / "Cause not known yet", "h" / "min", AM / PM markers, map control labels, attribution, search, Locate Me, Simulate field pin, Contact_Sheet text including "Copied", Report_Drawer text, Issue_Tag names, the 25 MB and photos-only messages, storage messages, operator report and Mark as Known text
    - Later tasks may append further keys the same way
    - _Requirements: 15.3, 15.4, 20.1, 20.3, 20.4, 20.8, 22.6, 28.11, 29.15_

  - [x] 16.2 Implement `src/lib/format-time.ts`
    - Implement `formatTime`, `formatDateTime`, and `formatDuration` as pure functions that use the supplied `tzOffsetMin` and never read the host clock or zone
    - 12-hour output maps hour 0 to 12 AM and hour 12 to 12 PM; Punjabi output uses Gurmukhi numerals (U+0A66-U+0A6F) and AM/PM strings from the Translation_Layer
    - _Requirements: 20.3, 22.1, 22.4, 22.5, 22.6, 22.7_

  - [ ]* 16.3 Write unit tests for `formatTime`
    - Cover 00:00, 12:00, 12:59, 13:00, and 23:59 in each Time_Format and each language, plus `formatDuration`
    - _Requirements: 17.6_

  - [ ]* 16.4 Write property test for 12-hour and 24-hour agreement
    - **Property 38: 12-hour and 24-hour time output denote the same minute of day**
    - **Validates: Requirements 22.4, 22.5, 22.10, 17.6**

  - [ ]* 16.5 Write property test for language-specific digits and markers
    - **Property 39: Time formatting uses the digits and markers of the selected language**
    - **Validates: Requirements 22.6, 22.7**

  - [ ]* 16.6 Write property test for `formatTime` determinism
    - **Property 40: formatTime determinism**
    - **Validates: Requirements 22.9**

- [x] 17. Preferences and place-search pure modules (Requirements 21, 25)
  - [x] 17.1 Implement `src/lib/preferences.ts`
    - Implement `Preferences`, `DEFAULT_PREFERENCES` (`12h`, `en`, `night`), `sanitizePreferences` (per-field fallback, never throws), `serializePreferences`, and `parsePreferences`
    - _Requirements: 21.6, 21.7, 21.11, 21.12_

  - [ ]* 17.2 Write property test for preferences sanitization
    - **Property 36: Preferences sanitization keeps valid fields and defaults the rest**
    - **Validates: Requirements 21.6, 21.7, 21.11**

  - [ ]* 17.3 Write property test for preferences round trip
    - **Property 37: Preferences round trip**
    - **Validates: Requirements 21.12, 17.7**

  - [x] 17.4 Implement `src/lib/place-search.ts`
    - Implement `normalizeQuery`, `cacheKey`, `buildNominatimUrl` (format=json, URL-encoded `q`, limit clamped to 1..5), and `nextAllowedTime`
    - _Requirements: 25.6, 25.7, 25.8, 25.9_

  - [ ]* 17.5 Write property test for the cache key
    - **Property 41: Place-search cache key is a stable normalization**
    - **Validates: Requirements 25.9, 17.7**

  - [ ]* 17.6 Write property test for request throttling
    - **Property 43: Place-search request throttling**
    - **Validates: Requirements 25.7, 25.8**

  - [ ]* 17.7 Write unit tests for place-search helpers
    - Cover URL encoding, limit clamping, and blank-text normalization
    - _Requirements: 17.8, 25.6, 25.13_

- [x] 18. Media, reports, summary, and fault-upgrade pure modules (Requirements 19, 29-32)
  - [x] 18.1 Implement `src/lib/media.ts`
    - Implement `MAX_MEDIA_BYTES` (25 MB) and `validateMedia` returning `too-large` or `wrong-type` reasons, with size checked first
    - _Requirements: 29.7, 29.8_

  - [ ]* 18.2 Write property test for media validation
    - **Property 45: Media validation rejects oversized or wrong-type files**
    - **Validates: Requirements 29.7, 29.8**

  - [x] 18.3 Implement `src/lib/reports.ts`
    - Implement `IssueTag`, `FieldReportMeta`, `validateReportDraft` (tag required, notes at most 500 characters), `sanitizeReports`, `reportsForFeeder`, `reportsNewestFirst`, `serializeReportMeta`, and `parseReportMeta`
    - _Requirements: 29.3, 29.4, 29.11, 30.2, 30.8, 30.9, 31.1_

  - [ ]* 18.4 Write property test for report metadata round trip
    - **Property 46: Field_Report metadata round trip**
    - **Validates: Requirements 30.9, 17.7**

  - [ ]* 18.5 Write property test for stored report sanitization
    - **Property 47: Stored report sanitization discards only malformed or orphaned entries**
    - **Validates: Requirements 30.8**

  - [ ]* 18.6 Write property test for report ordering and filtering
    - **Property 48: Report ordering and per-feeder filtering**
    - **Validates: Requirements 31.1, 31.4**

  - [x] 18.7 Implement `src/lib/summary.ts`
    - Implement `summarize` returning running count (ACTIVE or COMPENSATION), fault count, pending or running make-up window count, and the next Feeder with its start time
    - _Requirements: 19.3, 19.4, 19.5, 19.6_

  - [ ]* 18.8 Write unit tests for `summarize`
    - Use fixtures with one Feeder of each status
    - _Requirements: 19.3, 19.4, 19.5, 19.6, 17.8_

  - [x] 18.9 Implement `src/lib/fault-upgrade.ts`
    - Implement `canUpgrade` (UNKNOWN and unresolved) and `upgradeFault` (reuses the Known-fault reason and ETA validation, preserves all other fields, never mutates input)
    - _Requirements: 32.1, 32.3, 32.4, 32.5, 32.10, 32.11_

  - [ ]* 18.10 Write property test for the upgrade predicate
    - **Property 49: Fault upgrade predicate matches category and resolution state**
    - **Validates: Requirements 32.1, 32.10**

  - [ ]* 18.11 Write property test for incomplete upgrade input
    - **Property 50: Fault upgrade rejects incomplete input**
    - **Validates: Requirements 32.3**

  - [ ]* 18.12 Write property test for field preservation
    - **Property 51: Fault upgrade preserves unrelated fields**
    - **Validates: Requirements 32.4, 32.5**

  - [ ]* 18.13 Write property test for upgrade idempotence
    - **Property 52: Fault upgrade is idempotent**
    - **Validates: Requirements 32.11**

- [x] 19. Geo, search, and attribution extensions (Requirements 24-26)
  - [x] 19.1 Add `identifyFeeder` to `src/lib/geo.ts`
    - Return `inside` when a boundary contains the point, otherwise `nearest` with distance in meters, reusing `findFeederContainingPoint` and `nearestFeederByLine`
    - _Requirements: 26.3, 26.4_

  - [ ]* 19.2 Write property test for point classification
    - **Property 53: Point classification matches containment or nearest line**
    - **Validates: Requirements 26.3, 26.4**

  - [x] 19.3 Add `searchItems` and `SearchHit` to `src/lib/search.ts`
    - Match Feeder names, Landmark names, and Transformer_IDs in both languages, ignoring case, and return coordinates where available
    - Keep `searchFeeders` unchanged
    - _Requirements: 25.2, 25.3, 17.8_

  - [ ]* 19.4 Write unit tests for `searchItems` and `identifyFeeder`
    - Cover both languages, case mixing, landmark coordinates, inside, outside, and nearest results
    - _Requirements: 17.8, 25.2, 26.3, 26.4_

  - [x] 19.5 Implement `src/lib/attribution.ts`
    - Implement the pure `attributionReducer(state, event)` with events `appear`, `timeout`, `interact`, and `infoPressed`
    - _Requirements: 24.4, 24.5, 24.6, 24.7_

  - [ ]* 19.6 Write unit tests for `attributionReducer`
    - Cover appear, timeout, first interaction, and re-reveal then collapse
    - _Requirements: 24.4, 24.5, 24.6, 24.7_

- [x] 20. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 21. Preferences store, themes, and Settings page (Requirements 15, 16, 21, 23)
  - [x] 21.1 Implement `src/store/preferencesStore.ts`
    - Follow the `persistedStore` pattern: validated read of `agrogrid.preferences.v1`, write within 1 second, `storage` listener for cross-tab sync
    - Expose `usePreferences()` and `setPreference(key, value)`
    - Make `languageStore` and `useLanguage` thin selectors over it, reading the old `agrogrid.language` key once as a migration source
    - _Requirements: 15.5, 15.6, 21.6, 21.7, 21.8, 21.9, 21.10, 21.11, 21.13_

  - [x] 21.2 Define theme palettes in `globals.css`
    - Add CSS variables under `:root[data-theme="night"]` and `:root[data-theme="day"]` and map Tailwind colors to them (for example `bg-surface`, `text-fg`, `border-border`)
    - Meet contrast of at least 7:1 for body text and 4.5:1 for large text and component boundaries in both themes, and keep a distinct color per status
    - _Requirements: 16.1, 16.2, 16.3, 23.1, 23.2, 23.3, 23.4, 23.5_

  - [x] 21.3 Apply the theme before first paint
    - In `layout.tsx`, add `suppressHydrationWarning` and an inline `<head>` script that reads `agrogrid.preferences.v1`, validates the values, and sets `data-theme` and `lang` on `<html>`, defaulting to night
    - Add a small client component in `Providers.tsx` that updates both attributes when preferences change
    - _Requirements: 21.8, 23.6_

  - [x] 21.4 Add the `useFormatTime` hook
    - Create `src/hooks/useFormatTime.ts` binding `formatTime`, `formatDateTime`, and `formatDuration` to the current preferences and the village time zone offset
    - _Requirements: 22.2, 22.8_

  - [x] 21.5 Build the Settings page at `/settings`
    - Create `src/app/settings/page.tsx` and a client `SettingsScreen` with Time_Format, Language, and Theme controls (touch targets of at least 48x48, labels from the Translation_Layer) and no Demo_Clock control
    - _Requirements: 15.1, 21.1, 21.2, 21.3, 21.4, 21.5, 21.14_

  - [ ]* 21.6 Write unit tests for preferences, theme, and Settings
    - Cover defaults, per-field fallback, cross-tab update through a mocked storage event, the pre-paint script setting `data-theme`, and Settings control changes
    - _Requirements: 21.6, 21.7, 21.8, 21.9, 21.11, 21.13, 23.6_

- [x] 22. Migrate every displayed time to `formatTime` (Requirements 15, 22)
  - [x] 22.1 Migrate feeder components
    - Update `FeederCard.tsx`, `FaultLinemanCard.tsx`, and `map/FeederPopupBody.tsx` to render times through `useFormatTime`
    - _Requirements: 15.8, 22.2, 22.8_

  - [x] 22.2 Migrate farmer screens
    - Update `FeedersBoard.tsx`, `MyFeedersScreen.tsx`, and `FairnessScreen.tsx` (block times, projected starts, compensation windows)
    - _Requirements: 15.8, 22.2, 22.8_

  - [x] 22.3 Migrate notification UI
    - Update `NotificationDrawer.tsx` and `ToastHost.tsx` so Alert_Event timestamps and fault ETAs use the helper
    - _Requirements: 22.2, 22.8_

  - [x] 22.4 Migrate operator components
    - Update `ActionLog.tsx`, `FaultForm.tsx`, `ClockControl.tsx`, `RotateShift.tsx`, and `PowerControls.tsx`; operator text stays English-only
    - _Requirements: 15.10, 22.3_

  - [ ]* 22.5 Write unit tests for time rendering
    - Render a feeder card and the action log under 12-hour and 24-hour preferences and assert the output changes without reload
    - _Requirements: 22.2, 22.3, 22.8_

- [x] 23. SVG icons, app shell, and summary tiles (Requirements 16, 18, 19, 20)
  - [x] 23.1 Create the inline SVG icon set
    - Create `src/components/icons/` with one component per icon: feeder, tubewell, transformer, power line, lineman, bell, make-up power, fault, map pin, location, settings, and the four statuses
    - Each takes `title?: string`, rendering `role="img"` with `<title>` when given and `aria-hidden="true"` otherwise; no external icon font or image
    - _Requirements: 20.5, 20.6, 20.7_

  - [x] 23.2 Apply icons to status and bell components
    - Update `StatusBadge.tsx` and `BellToggle.tsx` to use the new icons, keeping label plus icon plus color and the 48x48 target
    - _Requirements: 5.8, 16.5, 16.6, 20.6, 23.5_

  - [x] 23.3 Build the app shell
    - Create `src/components/shell/AppShell.tsx`, `NavRail.tsx`, and `BottomBar.tsx` with entries for Dashboard, All Feeders, My Feeders, Fair Schedule, and Settings, `aria-current="page"`, labels, and 48x48 targets
    - Render the shell from `layout.tsx` for every route except `/operator`, add bottom padding equal to bar height plus safe-area inset, remove `LanguageToggle` and `MainNav` from `AppHeader`, keep the bell, and add a separate Operator link outside the five entries
    - _Requirements: 15.1, 18.1, 18.2, 18.3, 18.4, 18.5, 18.6, 18.7, 18.8_

  - [x] 23.4 Build Summary tiles
    - Create `src/components/dashboard/SummaryTile.tsx` and `SummaryRow.tsx` using `summarize` for running now, next turn, faults, and make-up power windows, using `useNow`
    - _Requirements: 19.2, 19.3, 19.4, 19.5, 19.6_

  - [ ]* 23.5 Write unit tests for icons and shell
    - Snapshot each icon with and without a title, and assert the five nav entries, active highlight, `aria-current`, and the separate Operator link
    - _Requirements: 18.3, 18.4, 18.7, 20.7_

- [x] 24. Contact_Sheet and compact Feeder cards (Requirements 9, 19, 28)
  - [x] 24.1 Build `ContactSheet`
    - Create `src/components/ContactSheet.tsx`: modal dialog in a portal with a focus trap, closing on Escape, backdrop tap, or close button and restoring focus to the trigger
    - Show name and number, a Copy Number button (shows "Copied" for at least 2 seconds, or selectable text with a manual-copy message on failure), and a Call Lineman `tel:` link built with `telHref`
    - _Requirements: 9.6, 9.7, 28.2, 28.3, 28.4, 28.5, 28.6, 28.7, 28.8, 28.9, 28.10, 28.11_

  - [ ]* 24.2 Write unit tests for the Contact_Sheet
    - Cover the focus trap, all three close paths returning focus, and the clipboard success and fallback paths
    - _Requirements: 28.5, 28.6, 28.8, 28.9_

  - [x] 24.3 Redesign `FeederCard` and `FaultLinemanCard`
    - Update `FeederCard.tsx` to the compact layout with a fixed order (status label and icon, queue turn, countdown, make-up power), the Lineman name, Bell toggle, and a Contact Lineman button that opens the `ContactSheet`
    - Remove the phone number from both cards, show the Make-up power label, and use "Cause known" / "Cause not known yet"
    - _Requirements: 9.5, 9.8, 9.9, 19.7, 19.8, 19.12, 20.1, 20.4, 28.1_

- [x] 25. Dashboard and plain wording (Requirements 19, 20)
  - [x] 25.1 Build `DetailStage`
    - Create `src/components/dashboard/DetailStage.tsx` showing the all-feeder map when nothing is selected, and for a selected Feeder the map, its Fault and Lineman card when a fault exists, and a slot for field reports
    - Load the map through the existing client wrapper; map-focus wiring is completed in task 29.2
    - _Requirements: 19.9, 19.10_

  - [x] 25.2 Build the Dashboard at `/`
    - Rewrite `src/app/page.tsx` with a 12-column grid reflowing to one column below 640px, the `SummaryRow`, Feeder cards in Queue_Order, and the `DetailStage`, with selection kept in component state
    - Update within 1 second of store changes and keep no horizontal scroll at 360px
    - _Requirements: 16.7, 19.1, 19.2, 19.7, 19.9, 19.10, 19.11_

  - [ ]* 25.3 Write unit tests for the Dashboard
    - Cover tile counts from fixtures, selection and deselection in the detail stage, and the 12-column class names
    - _Requirements: 19.2, 19.7, 19.9, 19.10_

  - [x] 25.4 Plain-wording sweep on farmer screens
    - Update `FeedersBoard.tsx`, `MyFeedersScreen.tsx`, `FairnessScreen.tsx`, `NotificationDrawer.tsx`, and `ToastHost.tsx` so no raw Feeder id, raw Transformer_ID (outside search), ISO date, or epoch value is shown, durations use `formatDuration`, and compensation reads "Make-up power"
    - _Requirements: 20.1, 20.2, 20.3, 20.4, 20.8_

- [x] 26. Map chrome and attribution (Requirements 16, 23, 24)
  - [x] 26.1 Refactor `MapClient` for custom chrome
    - Set `zoomControl: false` and `attributionControl: false`, expose a `MapHandle` (`zoomIn`, `zoomOut`, `flyTo`, `fitBounds`) from `SafeMapContainer`, extend `MapProps` in `types.ts` with `selectedFeederId`, `highlightedFeederId`, `youPosition`, `simulatePinArmed`, and `onZoomToFeeder`, and add the night tile CSS filter and theme-aware line and zone strokes
    - _Requirements: 16.9, 23.7, 24.1_

  - [x] 26.2 Build map overlay components
    - Create `MapControls.tsx` (zoom in, zoom out, Locate Me; 48x48 targets and translated labels), `AttributionCredit.tsx` (text "© OpenStreetMap" linking to https://www.openstreetmap.org/copyright in a new context, 4.5:1 contrast), and `InfoButton.tsx` driven by `attributionReducer` with a 5-second timer
    - _Requirements: 24.2, 24.3, 24.4, 24.5, 24.7, 24.8, 24.9, 24.10_

  - [x] 26.3 Wire overlays into the map
    - Render the overlays over `MapClient`, send the first pan, zoom, or tap as an `interact` event, and keep the credit and Info_Button when tiles fail and the list fallback shows
    - _Requirements: 3.8, 16.10, 24.6, 24.8, 24.11_

  - [ ]* 26.4 Write unit tests for map chrome
    - Use fake timers for collapse at 5 seconds, collapse on first interaction, and re-reveal; assert the default Leaflet controls are absent and control targets are at least 48x48
    - _Requirements: 24.1, 24.2, 24.3, 24.5, 24.6, 24.7_

- [x] 27. Map search and Place_Search service (Requirement 25)
  - [x] 27.1 Implement `src/services/nominatim.ts`
    - Create `createNominatimClient({ fetch, now, sleep, timeoutMs })` with an in-memory cache keyed by `cacheKey`, delay to honour 1 request per second, a 10-second timeout, and outcomes `results`, `empty`, `unavailable`, and `ignored`; it never rejects
    - _Requirements: 25.4, 25.6, 25.7, 25.8, 25.9, 25.11, 25.12, 25.13_

  - [ ]* 27.2 Write property test for blank submissions
    - **Property 44: Blank search text never triggers a request**
    - **Validates: Requirements 25.13**

  - [ ]* 27.3 Write property test for cache hits
    - **Property 42: Repeated submission of a cache-equivalent query never re-fetches**
    - **Validates: Requirements 25.9**

  - [ ]* 27.4 Write unit tests for the Nominatim client
    - Cover the request URL, the delay when submitted within 1 second, timeout, network error, non-2xx, and empty results
    - _Requirements: 25.6, 25.8, 25.11, 25.12_

  - [x] 27.5 Build `MapSearch`
    - Create `src/components/map/MapSearch.tsx` with a search bar overlay, Local_Search results updated within 200 ms of each keystroke through `searchItems`, and an explicit submit (Enter or button) that calls the Nominatim client, with in-progress, no-result, and unavailable messages
    - Typing never calls the client
    - _Requirements: 25.1, 25.2, 25.4, 25.5, 25.8, 25.10, 25.11, 25.12_

  - [x] 27.6 Wire search into the map
    - Add `MapSearch` to the map overlay; selecting a local match flies to it and sets the highlighted Feeder; selecting a place result flies to it
    - _Requirements: 25.3, 25.10_

- [x] 28. Locate Me and simulated field pin (Requirement 26)
  - [x] 28.1 Build `useLocate` and `YouMarker`
    - Create `src/hooks/useLocate.ts` returning `position`, `denied`, or `unavailable` and never throwing, and `src/components/map/YouMarker.tsx` as a `divIcon` labelled "You" with a pulse that becomes a static ring under `prefers-reduced-motion`
    - _Requirements: 26.1, 26.2, 26.5, 26.7_

  - [x] 28.2 Wire Locate Me and Simulate field pin
    - On a position, replace any existing You_Marker, fly to it, call `identifyFeeder`, and show the Feeder name, status, queue position, a "nearest" statement when outside every zone, plus Pin to My Feeders and Bell actions
    - On denial or unavailability, show the message and a Simulate field pin button that arms the next map tap to place a Simulated_Pin
    - Keep the position in component state only, never in localStorage, IndexedDB, or a request
    - _Requirements: 4.3, 4.4, 4.5, 26.2, 26.3, 26.4, 26.5, 26.6, 26.8, 26.9, 26.10_

  - [ ]* 28.3 Write unit tests for Locate Me
    - Cover denied and unavailable branches, marker replacement, simulated pin placement, the reduced-motion ring, and that nothing is written to storage
    - _Requirements: 26.5, 26.6, 26.7, 26.9, 26.10_

- [x] 29. Feeder zone interaction (Requirements 4, 5, 27)
  - [x] 29.1 Zone labels, highlight, and status on the map
    - In `MapClient.tsx`, render a name label on each Feeder_Zone, highlight on hover or press and for `highlightedFeederId`, and show status by label and icon in addition to color
    - _Requirements: 27.1, 27.2, 27.9_

  - [x] 29.2 Zoom-to-feeder, one-tap pin, and bell
    - Update `FeederPopupBody.tsx` and `FeederCard.tsx` with a zoom-to-feeder button (fits the zone bounds), a one-tap Pin to My Feeders action with no confirmation step and a pinned state with label and icon, and the Bell toggle, all 48x48
    - Update `DetailStage.tsx` to pass `selectedFeederId` and centre the map on the selected zone, and update the pin flow in `FeedersBoard.tsx`, `MyFeedersScreen.tsx`, and `PinTools.tsx` to match
    - _Requirements: 4.2, 4.13, 5.1, 19.9, 27.3, 27.4, 27.5, 27.6, 27.7, 27.8_

  - [ ]* 29.3 Write unit tests for zone interaction
    - Cover the highlight, fit-bounds call, one-tap pin adding to the Watchlist, the duplicate message, and the pinned state
    - _Requirements: 4.13, 27.2, 27.4, 27.6, 27.7_

- [x] 30. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 31. Field reports: storage, drawer, and detail view (Requirements 29, 30, 31)
  - [x] 31.1 Implement `src/services/report-repository.ts`
    - Wrap IndexedDB database `agrogrid-reports`, store `reports` keyed by `id` with index `byFeeder`, exposing `add`, `list`, `markFeederResolved`, `clear`, and `subscribe`
    - `add` rejects with `'quota'` or `'unavailable'`, `list` uses `sanitizeReports`, and every write or clear posts on `BroadcastChannel('agrogrid-reports')`, falling back to the `agrogrid.reports.ping` localStorage key
    - _Requirements: 30.1, 30.2, 30.3, 30.4, 30.5, 30.6, 30.7, 30.8_

  - [ ]* 31.2 Write unit tests for the repository
    - Use `fake-indexeddb` for add, list, mark resolved, and clear, a mocked `BroadcastChannel` and the storage-ping fallback for cross-tab notification, and quota and unavailable rejection
    - _Requirements: 30.5, 30.6, 30.7, 30.8_

  - [x] 31.3 Add `useReports` and `usePreviewUrl` hooks
    - `useReports` loads on start and reloads on repository change; `usePreviewUrl(file)` creates an object URL and revokes it on file replacement, close, submit, and unmount
    - _Requirements: 29.6, 29.10, 30.4, 30.5, 30.11_

  - [x] 31.4 Build `ReportDrawer`
    - Create `src/components/reports/ReportDrawer.tsx` with a required Issue_Tag, notes limited to 500 characters, a file input `accept="image/*,video/*"` with image or video preview, rejection messages for over 25 MB and wrong type that keep the other form data, a Call Lineman `tel:` link, and a note that reports stay on this device
    - On submit, save through the repository, close, and confirm; on a failed save keep the drawer open with the error; keep it open if the Feeder leaves FAULT
    - _Requirements: 29.2, 29.3, 29.4, 29.5, 29.6, 29.7, 29.8, 29.9, 29.10, 29.11, 29.12, 29.13, 29.14, 29.15, 30.6, 30.7_

  - [ ]* 31.5 Write unit tests for the drawer
    - Cover missing-tag validation, the 500-character limit, rejection keeping form content, preview revoke counts on close, replace, and submit, the Call Lineman link, and staying open when a fault clears
    - _Requirements: 29.4, 29.7, 29.8, 29.10, 29.11, 29.14_

  - [x] 31.6 Build `ReportList`
    - Create `src/components/reports/ReportList.tsx` listing reports newest first with tag, notes, date and time through `formatDateTime`, and inline image (alt text naming the tag and Feeder) or video, creating object URLs for stored blobs and revoking them on unmount or removal
    - On decode failure show a "media cannot be shown" message, and show an empty message when there are none
    - _Requirements: 30.11, 31.1, 31.2, 31.3, 31.7, 31.8_

  - [x] 31.7 Add the Report field issue button to cards
    - Update `FeederCard.tsx` to show a prominent Report field issue button, 48x48, while the Feeder is in FAULT (Known or Unknown), opening the `ReportDrawer`
    - _Requirements: 29.1, 29.2, 29.15_

  - [x] 31.8 Show reports in the detail view
    - Update `DetailStage.tsx` to list the selected Feeder's reports with `ReportList` and offer the Report field issue button while the Feeder is in FAULT
    - _Requirements: 29.1, 31.1, 31.2, 31.3_

  - [ ]* 31.9 Write unit tests for `ReportList`
    - Cover newest-first order, empty message, image alt text, decode failure message, and object URL revocation
    - _Requirements: 30.11, 31.1, 31.3, 31.7, 31.8_

- [x] 32. Operator report review and Unknown-to-Known upgrade (Requirements 14, 30, 31, 32)
  - [x] 32.1 Add `upgradeFaultToKnown` to the substation store
    - In `substationStore.ts`, call `upgradeFault`, replace the fault, append an operator log entry `FAULT_UPGRADED_TO_KNOWN`, and pass old and new derived state through the transition diff so FAULT and SCHEDULE_CHANGE alerts reach subscribed Feeders only
    - Leave lost minutes, compensation, and status unchanged
    - _Requirements: 32.3, 32.4, 32.5, 32.6, 32.7, 32.8, 32.9_

  - [x] 32.2 Build the operator report review
    - Create `src/components/operator/OperatorReports.tsx` listing reports of every Feeder newest first with Feeder name, tag, notes, timestamp, inline media, and a note that reports are visible only on this device
    - Add a Mark as Known action (on the Feeder fault and on each report of that Feeder) shown only for an unresolved Unknown fault, opening a reason and ETA form that shows `upgradeFault` validation messages
    - Compose it into `src/app/operator/page.tsx`
    - _Requirements: 31.4, 31.5, 32.1, 32.2, 32.3, 32.10_

  - [x] 32.3 Keep reports in step with reset and resolve
    - In `ResetControl.tsx`, clear the repository after the existing confirmation; in the resolve-fault handler in `FaultForm.tsx`, call `markFeederResolved` so that Feeder's reports are kept and marked resolved
    - _Requirements: 30.10, 31.6_

  - [ ]* 32.4 Write unit tests for the operator review
    - Cover Mark as Known hidden for Known and resolved faults, validation of reason and ETA, the operator log entry, alerts limited to subscribed Feeders, reset clearing reports, and resolve keeping them marked
    - _Requirements: 30.10, 31.6, 32.1, 32.3, 32.9, 32.10_

- [x] 33. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 34. Final verification and commit
  - Run `npx tsc --noEmit`, `npx eslint src`, and `npm run build`, and fix any failure until all three pass
  - Stage `.kiro/` together with the code changes and commit with a Conventional Commit message in the imperative mood and under 60 characters, for example `feat: add dashboard, settings, map search, reports`
  - Do not stage `.env*` files
  - _Requirements: 17.5_

- [x] 35. Monochrome design tokens (Requirements 16, 23, 33)
  - [x] 35.1 Rewrite the token layer in `src/app/globals.css`
    - Read the Tailwind v4 / Next.js CSS guides in `node_modules/next/dist/docs/` first
    - Define the Monochrome_Tokens exactly as in the design token table under `:root[data-theme="night"]` and `:root[data-theme="day"]`, including new `--surface-2`, `--subtle`, `--primary`, `--on-primary`, `--dot-active|fault|compensation|queued`
    - Extend the `@theme inline` block with `--color-surface-2`, `--color-subtle`, `--color-primary`, `--color-on-primary`, `--color-dot-*`
    - Add temporary compatibility aliases (`--accent`, `--on-accent`, `--danger`, `--status-*`) pointing at the new tokens
    - Add the z-index variables `--z-map-chrome` 10, `--z-chrome` 30, `--z-drawer` 40, `--z-sheet` 50, `--z-toast` 60
    - Set `:focus-visible` to a 2px `--foreground` outline, make borders 1px solid, and remove drawer/sheet shadows
    - Keep `.agrogrid-tiles { filter: var(--tile-filter) }`, hide `.leaflet-control-attribution`, and replace the blue You_Marker colors and zone/popup/tooltip colors with token variables
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.9, 23.1, 23.2, 23.3, 23.4, 24.1, 33.1, 33.2, 33.3, 33.4, 33.5_

- [x] 36. Pure helpers: tile source, legacy routes, zone bounds, summary (Requirements 19, 35, 39)
  - [x] 36.1 Implement `src/lib/tile-source.ts`
    - Export `Theme`, `TileSource`, and `tileSource(theme, cartoKey)` per the design: CARTO `dark_all`/`light_all` with the trimmed, URL-encoded key when the key is non-blank, otherwise OpenStreetMap with `grayscale(1)` (day) or `grayscale(1) invert(1)` (night)
    - No React or browser imports; never throws
    - _Requirements: 35.3, 35.4, 35.5_

  - [ ]* 36.2 Write property test for the CARTO branch
    - **Property 54: Tile source selects CARTO when a key is present, matching the theme**
    - **Validates: Requirements 35.4**

  - [ ]* 36.3 Write property test for the OpenStreetMap fallback
    - **Property 55: Tile source falls back to OpenStreetMap when no key is present, with theme-correct filter**
    - **Validates: Requirements 35.5**

  - [x] 36.4 Implement `src/lib/routes.ts`
    - Export `LEGACY_ROUTES = ['/feeders', '/my-feeders', '/fairness']` and `resolveLegacyRoute(path)` returning `'/'` or `null` after stripping a trailing slash, query string, and hash
    - _Requirements: 18.9, 35.12, 39.5_

  - [ ]* 36.5 Write property test for legacy route resolution
    - **Property 56: Legacy route resolution is normalization-stable and exhaustive**
    - **Validates: Requirements 18.9, 35.12, 39.5**

  - [x] 36.6 Add `zoneBounds` and `resolveMapTap` to `src/lib/geo.ts`
    - Export `zoneBounds(feeder)` returning the smallest axis-aligned box containing every boundary ring coordinate; replace the private `ringBounds` helper in `MapClient.tsx` with an import
    - Move `resolveMapTap` from `PinTools.tsx` into `geo.ts` unchanged and update its importers
    - _Requirements: 27.4, 35.9_

  - [ ]* 36.7 Write property test for zone bounds
    - **Property 57: Zone bounds contain every boundary point of the feeder**
    - **Validates: Requirements 35.9**

  - [x] 36.8 Extend `summarize` in `src/lib/summary.ts`
    - Add `activeFeederId?: FeederId`, the first feeder in queue order whose status is ACTIVE; keep existing fields and the `next` rule unchanged
    - _Requirements: 19.2, 19.3, 19.4, 19.5_

  - [ ]* 36.9 Write unit tests for `summarize` and `tileSource`/`resolveLegacyRoute` examples
    - Cover no active feeder, no next feeder, blank/whitespace keys, and each legacy route with trailing slash and query
    - _Requirements: 19.3, 19.4, 35.5, 18.9_

- [x] 37. Shared accessibility hooks (Requirements 28, 29, 34)
  - [x] 37.1 Extract `src/hooks/useModalA11y.ts`
    - Implement `useModalA11y({ open, onClose, containerRef, returnFocusRef })` with Tab focus trap, Escape, outside-tap close, focus return, and body scroll lock
    - Refactor `ContactSheet.tsx` and `ReportDrawer.tsx` to use it with no behavior change
    - _Requirements: 28.8, 28.9, 34.7, 34.8_

  - [x] 37.2 Extract `src/hooks/useCopyNumber.ts`
    - Implement `useCopyNumber(phone)` with clipboard copy, a "Copied" state shown at least 2 seconds, and a manual-copy fallback; refactor `ContactSheet.tsx` to use it
    - _Requirements: 28.5, 28.6, 34.5_

- [x] 38. Translation keys (Requirements 15, 18, 19, 34, 35)
  - [x] 38.1 Append translation keys to `src/lib/translate.ts`
    - Append English and non-empty Punjabi values for: `nav.overview`, `nav.map`, `shell.substation`, `shell.backToOverview`, mobile page-title keys, `kpi.*`, `overview.saved`, `overview.all`, `overview.emptyHint`, `drawer.fairness`, `drawer.fault.none`, `drawer.close`, `map.title`, `map.feederStrip`, `map.details`, `map.credit.osmCarto` (identical in both languages), `settings.theme.dark`, `settings.theme.light`
    - Append only; removal of obsolete keys happens in task 46.2
    - _Requirements: 15.3, 15.4, 18.3, 19.2, 34.3, 35.7, 38.4_

- [x] 39. StatusPill (Requirements 16, 23)
  - [x] 39.1 Create `src/components/StatusPill.tsx`
    - Pill with an 8px `bg-dot-*` dot (`aria-hidden`), the existing status icon, and the translated label, using `border border-border bg-surface-2` and `h-8`
    - Turn `StatusBadge.tsx` into a re-export of `StatusPill` during migration
    - _Requirements: 16.7, 16.8, 23.5_

  - [ ]* 39.2 Write unit tests for StatusPill
    - Assert dot class, icon, and label for each of the four statuses so status never relies on color alone
    - _Requirements: 16.7, 16.8_

- [x] 40. App shell: Sidebar, top bar, bottom bar (Requirements 18, 37)
  - [x] 40.1 Create `nav-items.ts` and `Sidebar.tsx` under `src/components/shell/`
    - `NAV_ITEMS` with four entries (Overview `/`, Live Map `/map`, Operator `/operator`, Settings `/settings`), `SIDEBAR_WIDTH_PX = 240`, `TOP_BAR_HEIGHT_PX = 56`, `BOTTOM_BAR_HEIGHT_PX = 64`; keep `isActivePath`
    - `Sidebar` is `hidden md:flex fixed inset-y-0 left-0 w-60`, with the substation name and Notification Bell in the header, 48px entries, `aria-current="page"`, and an active highlight using `bg-surface-2` plus a 2px left bar
    - _Requirements: 18.1, 18.3, 18.4, 18.5, 18.6, 18.7, 37.1, 37.4_

  - [x] 40.2 Create `MobileTopBar.tsx` and update `BottomBar.tsx`
    - `MobileTopBar`: `md:hidden fixed inset-x-0 top-0 h-14 border-b`, page title from a pathname lookup, Notification Bell with Unread_Badge
    - `BottomBar`: `md:hidden h-16`, four 48px entries from `NAV_ITEMS`
    - _Requirements: 18.2, 18.3, 18.4, 18.5, 18.6, 37.2, 37.4_

  - [x] 40.3 Wire the shell in `AppShell.tsx` and `layout.tsx`
    - Render Sidebar, MobileTopBar, and BottomBar; add `md:pl-60`, workspace `mx-auto max-w-6xl px-6 py-6`, mobile `pt-14` and bottom padding of 4rem plus the safe-area inset
    - Skip the shell for `/operator`; delete `NavRail.tsx` and `AppHeader.tsx` and fix their imports
    - _Requirements: 18.1, 18.2, 18.8, 18.10, 37.3_

  - [ ]* 40.4 Write unit tests for the shell
    - Assert exactly four entries in Sidebar and BottomBar, `aria-current`, 48px target classes, and the top bar bell
    - _Requirements: 18.3, 18.4, 18.5, 37.2, 37.4_

- [x] 41. KPI strip (Requirement 19)
  - [x] 41.1 Create `KpiCard.tsx` and `KpiStrip.tsx` under `src/components/dashboard/`
    - `grid grid-cols-3 gap-4` of three `h-28` cards (Active Feeder with StatusPill or "no feeder running", Next in Queue with countdown, System Status with fault and make-up counts) driven by `summarize` and `useNow`
    - _Requirements: 19.2, 19.3, 19.4, 19.5, 19.11_

  - [ ]* 41.2 Write unit tests for KpiStrip
    - Cover the no-active and no-next cases and the three-column class
    - _Requirements: 19.2, 19.3, 19.4_

- [x] 42. Uniform FeederCard (Requirements 9, 19, 27, 28)
  - [x] 42.1 Rebuild `src/components/FeederCard.tsx` as a fixed three-row card
    - Root `rounded-lg border border-border bg-surface p-4 h-[11rem]` with the three rows from the design (name and Transformer label, StatusPill, Pin, Bell; block window and countdown or Make-up power badge; `Turn n · name` or fault summary, Details, Contact Lineman)
    - Remove `onZoom` and the in-card `ReportDrawer`, never show the phone number, truncate long Punjabi text, use `tabular-nums` for times
    - Update all call sites to drop `onZoom`
    - _Requirements: 9.9, 19.8, 19.9, 19.10, 19.12, 27.5, 27.7, 27.8, 28.1_

  - [ ]* 42.2 Write unit tests for FeederCard
    - Assert the three rows for each status, no phone number, Details calling `onSelect`, and the Contact Lineman sheet
    - _Requirements: 9.9, 19.8, 19.9, 19.12_

- [x] 43. Overview at `/` (Requirements 4, 19)
  - [x] 43.1 Rename `DashboardScreen.tsx` to `OverviewScreen.tsx` and rebuild it
    - Render `KpiStrip`, the "My Saved Feeders" section only when the Watchlist is non-empty, and "All Substation Feeders", both as `grid grid-cols-1 md:grid-cols-2 gap-4` from one rows array in Queue_Order
    - Show the empty-watchlist hint under All Substation Feeders; keep `selectedId` in component state; update `src/app/page.tsx`
    - Delete `SummaryRow.tsx` and `SummaryTile.tsx` once unused
    - _Requirements: 4.15, 19.1, 19.6, 19.7, 19.10, 19.11_

- [x] 44. Feeder detail drawer (Requirements 7, 9, 28, 29, 31, 34)
  - [x] 44.1 Create `src/components/dashboard/FairnessWeek.tsx`
    - Extract the table-cell markup from `FairnessScreen.tsx` and render the 7-day row for one feeder from `fairnessSchedule`, with day/night/idle icon and text and today marked by text
    - _Requirements: 7.1, 7.2, 34.3_

  - [x] 44.2 Split `FaultDetails` out of `FaultLinemanCard.tsx`
    - Export `FaultDetails` (category, reason and ETA or "under investigation", lost minutes, Make-up power) and have `FaultLinemanCard` compose it plus the Lineman block
    - _Requirements: 9.2, 9.3, 9.4, 9.8, 34.4_

  - [x] 44.3 Create `FeederDetailDrawer.tsx`
    - Portal drawer using `useModalA11y` and `z-(--z-drawer)`: full-screen below `md`, right-anchored `md:max-w-md` above, no URL change
    - Contains header with StatusPill and close, `FairnessWeek`, `FaultDetails` or a "no fault" line, a Lineman contact card (name, Copy Number via `useCopyNumber`, Call Lineman via `telHref`), the Report field issue button while in FAULT opening `ReportDrawer` at `--z-sheet`, and `ReportList`
    - Render every time through `useFormatTime`
    - _Requirements: 28.4, 28.7, 29.1, 29.2, 31.1, 31.3, 34.1, 34.2, 34.3, 34.4, 34.5, 34.6, 34.7, 34.8, 34.9, 34.10_

  - [x] 44.4 Wire the drawer into `OverviewScreen.tsx`
    - Open on card activation or Details, store the opener ref for focus return, and drop the `DetailStage` usage
    - _Requirements: 19.10, 34.2, 34.8_

  - [ ]* 44.5 Write unit tests for the drawer
    - Cover open without URL change, focus trap, Escape/outside/close returning focus, fairness row, fault branches, contact actions, and reports feed
    - _Requirements: 34.2, 34.3, 34.4, 34.5, 34.6, 34.7, 34.8_

- [x] 45. Live Map route (Requirements 24-27, 35)
  - [x] 45.1 Update `MapClient.tsx`, `FeederPopupBody.tsx`, and `types.ts` for the new tile source and popup
    - Use `tileSource(theme, process.env.NEXT_PUBLIC_CARTO_KEY)`, key the `TileLayer` by URL, set `--tile-filter` on the container, remove the OSM attribution string, and accept `onDetails`
    - Popup shows name, StatusPill, queue position, start time, Pin, Bell, and a Details button; zone strokes use `--dot-*` and saved/selected strokes use `--foreground`
    - _Requirements: 24.1, 27.1, 27.2, 27.9, 35.3, 35.4, 35.5, 35.10_

  - [x] 45.2 Create `MapCredit.tsx` and `FeederStrip.tsx` under `src/components/map/`
    - `MapCredit`: always-visible "© OpenStreetMap © CARTO" with both links opening in a new context, or the existing collapsible credit and Info_Button when `creditCollapsible`, staying mounted during tile fallback
    - `FeederStrip`: 48px buttons in queue order with dot, icon, and label, horizontal at the bottom below `md` and vertical on the side at `md`, calling `fitBounds` with `zoneBounds`
    - _Requirements: 24.4, 24.5, 24.6, 24.7, 24.8, 24.9, 24.10, 35.6, 35.8, 35.9_

  - [x] 45.3 Create `src/app/map/page.tsx` and `MapScreen.tsx`
    - Read the Next.js docs for `next/dynamic` in Client Components first
    - Contained viewport `relative isolate h-[calc(100vh-7.5rem)] overflow-hidden rounded-lg border border-border`, overlays at `z-(--z-map-chrome)`
    - Move the existing MapSearch, Locate Me, Simulate field pin, LocateCard, YouMarker, and pin wiring from `FeedersBoard.tsx`/`MyFeedersScreen.tsx` into `MapScreen`, add `FeederStrip` and `MapCredit`, and open `FeederDetailDrawer` from popup Details
    - _Requirements: 4.2, 4.3, 4.4, 4.5, 25.1, 25.3, 26.1, 26.8, 35.1, 35.2, 35.7, 35.8, 35.9, 35.10, 35.11_

  - [ ]* 45.4 Write unit tests for the Live_Map screen
    - Cover credit variants for CARTO and OSM, FeederStrip calling `fitBounds`, popup Details opening the drawer, and the contained viewport classes
    - _Requirements: 24.4, 24.5, 35.2, 35.9, 35.10_

- [x] 46. Redirects and removal of obsolete screens (Requirements 18, 35, 39)
  - [x] 46.1 Add redirects in `next.config.ts`
    - Read the `redirects` reference in `node_modules/next/dist/docs/`; build `redirects()` from `LEGACY_ROUTES` (relative import) with `destination: '/'` and `permanent: false`
    - If unsupported, fall back to per-route pages calling `redirect('/')`
    - _Requirements: 18.9, 35.12, 39.5_

  - [x] 46.2 Delete obsolete screens and components after their content has moved
    - Confirm Overview, the drawer, and `/map` cover the former content, then delete `src/app/feeders/*`, `src/app/my-feeders/*`, `src/app/fairness/*`, `PinTools.tsx`, `ZoomToFeederButton.tsx`, `DetailStage.tsx`, `StatusBadge.tsx` (migrating remaining imports to `StatusPill`), and tests that target them
    - Remove obsolete translation keys (`nav.dashboard`, `nav.allFeeders`, `nav.myFeeders`, `nav.fairness`, `dashboard.*`, `summary.*`) and keep the key-completeness test passing
    - _Requirements: 18.9, 39.5_

- [x] 47. Operator panel layout (Requirements 33, 36)
  - [x] 47.1 Convert `PowerControls.tsx` to a monochrome table
    - Rows with feeder name, StatusPill, and a 48px "Switch on/off" button with `border-muted`; Overload_Warning as a bordered `bg-surface-2` panel with fault icon and heading
    - _Requirements: 36.1, 36.2, 36.7_

  - [x] 47.2 Restyle `FaultForm.tsx`, `RotateShift.tsx`, `ClockControl.tsx`, and `ResetControl.tsx`
    - Hairline cards and sections with `bg-surface` and `border-border`, inputs `bg-surface-2 border-muted`, validation messages with icon and `role="alert"`, no colored backgrounds
    - _Requirements: 36.3, 36.4, 33.6_

  - [x] 47.3 Convert `ActionLog.tsx` to a table and add table roles to `OperatorReports.tsx`
    - Timestamps through `useFormatTime` with `tabular-nums`; reports use `role="table"`, `role="row"`, `role="cell"` with the Mark as Known action in each row
    - _Requirements: 36.5, 36.6_

  - [x] 47.4 Add the back link in `OperatorGate.tsx` and tidy `operator/page.tsx`
    - Add a "Back to Overview" link, keep `grid gap-6 lg:grid-cols-2 lg:items-start`, and keep text English-only
    - _Requirements: 15.10, 36.4, 33.6_

- [x] 48. Settings segmented layout (Requirements 21, 38)
  - [x] 48.1 Create `src/components/SegmentedControl.tsx`
    - `role="radiogroup"` with `role="radio"` buttons, `aria-checked`, arrow-key roving, 48px height; selected uses `bg-primary text-on-primary` plus a check icon, unselected uses `bg-surface border-muted`
    - _Requirements: 38.5_

  - [x] 48.2 Rebuild `SettingsScreen.tsx` with segmented controls
    - Container `mx-auto w-full max-w-xl`; Time_Format (12h default, 24h), Language (English, ਪੰਜਾਬੀ), Theme (Dark, Light) writing through `setPreference`; no Demo_Clock control
    - _Requirements: 21.2, 21.3, 21.4, 21.5, 21.14, 38.1, 38.2, 38.3, 38.4_

  - [ ]* 48.3 Write unit tests for SegmentedControl and Settings
    - Cover keyboard roving, `aria-checked`, selection not relying on color, and each control calling `setPreference`
    - _Requirements: 38.2, 38.3, 38.4, 38.5_

- [x] 49. Token hygiene sweep (Requirements 16, 33)
  - [x] 49.1 Sweep farmer components and pages
    - In `src/components` (except operator) and `src/app` (except operator), replace `bg-status-*`, `text-status-*`, `border-status-*`, `bg-danger`, `border-danger`, hardcoded hex or rgb colors (except the four dot colors), gradients, `shadow-*`, and `border-2` card borders with tokens; ensure every clock, window, queue number, and countdown has `tabular-nums`
    - _Requirements: 16.2, 16.9, 33.4_

  - [x] 49.2 Sweep operator components and page
    - Apply the same replacements under `src/components/operator` and `src/app/operator`
    - _Requirements: 33.4, 33.6, 36.7_

  - [x] 49.3 Add the token-hygiene test
    - Create `src/lib/__tests__/token-hygiene.test.ts` that reads `src/**/*.tsx` and fails on `bg-status-`, `text-status-`, `border-status-`, `bg-danger`, `border-danger`, `gradient`, `shadow-`, or hex colors outside `globals.css`
    - _Requirements: 16.2, 33.4_

  - [x] 49.4 Remove the compatibility aliases from `globals.css`
    - Delete `--accent`, `--on-accent`, `--danger`, and `--status-*` aliases and confirm `npx tsc --noEmit` and the hygiene test still pass
    - _Requirements: 33.4_

- [x] 50. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 51. Final verification and commit
  - Run `npx tsc --noEmit`, `npx eslint src`, and `npm run build`, and fix failures until all pass
  - Smoke check routes `/`, `/map`, `/settings`, `/operator` and redirects `/feeders`, `/my-feeders`, `/fairness` to `/` (use `next start` in the background and `Invoke-WebRequest`, then stop it)
  - Check layouts at 1280px and 390px: use a headless browser only if one is already installed; otherwise inspect the CSS classes (`max-w-6xl`, `md:pl-60`, `grid-cols-1 md:grid-cols-2`, mobile bar paddings) and report that it was an inspection
  - Stage `.kiro/` together with the code changes, never `.env*`, and commit with `refactor(ui): apply minimal monochrome design system and uniform layout`
  - _Requirements: 39.1, 39.2, 39.3, 39.4, 39.5_

- [x] 52. Fix mobile layout defects at 390px
  - On `/`, make the KPI strip readable at 390px (for example stack to one column or a 1+2 layout below `sm`, keep uniform tile height per row) so labels and the status pill do not truncate or overflow
  - On `FeederCard`, keep the fixed height but let the bottom-row actions fit (icon-plus-short-label or icon-only with `aria-label` below `sm`) so Contact Lineman is never clipped; let the shift window and countdown fit without truncation (smaller `tabular-nums` size below `sm` or two lines inside the fixed middle row)
  - Keep the status pill on one line (`whitespace-nowrap`) everywhere
  - On `/map`, make the bottom `FeederStrip` fully visible above the bottom navigation and horizontally scrollable
  - Re-check `/`, `/map`, `/operator`, `/settings` at 390px and 1280px with the installed headless Chrome (screenshots outside the repo), then run `npx tsc --noEmit`, `npx eslint src`, `npm test`, `npm run build`, and commit with `fix(ui): fit overview cards and map strip at 390px`
  - _Requirements: 19.1, 35.1, 39.3_

- [x] 53. Fix the over-full Active Feeder KPI tile at md+
  - In `KpiStrip.tsx` / `KpiCard.tsx`, make all three KPI tiles share one height that fits their content at 768px and 1280px (for example a taller uniform height at `md` or a smaller value size), so the label, feeder name, and status pill never overlap or overflow
  - Re-check `/` at 390px, 768px, and 1280px with the installed headless Chrome (screenshots outside the repo), run `npx tsc --noEmit`, `npx eslint src`, `npm test`, `npm run build`, and commit with `fix(ui): keep KPI tiles uniform on desktop`
  - _Requirements: 19.2, 39.3_

- [x] 54. Fit feeder cards at tablet width (768px)
  - At 768px the 240px sidebar leaves about 480px, so the two-column feeder grid clips Contact Lineman and the times. Keep one column until there is room for two full cards (for example `grid-cols-1 lg:grid-cols-2`), or reuse the compact mobile card layout between `md` and `lg`; keep all cards the same height within a breakpoint
  - Re-check `/` at 390px, 768px, 1024px, and 1280px with the installed headless Chrome (screenshots outside the repo), run `npx tsc --noEmit`, `npx eslint src`, `npm test`, `npm run build`, and commit with `fix(ui): fit feeder cards at tablet width`
  - _Requirements: 19.1, 39.3_

- [x] 55. Fix Live Map overlays and KPI names at tablet width (768px)
  - On `/map` at `md` widths, keep the search bar, map controls, credit, locate card, and `FeederStrip` from overlapping (for example place the strip below the map viewport or as a narrower right column only from `lg`, and give the search a max width that leaves room for the controls)
  - In `KpiStrip`, make sure feeder names do not truncate at 768px (one column between `md` and `lg`, or a container query on the strip)
  - Re-check `/` and `/map` at 390px, 768px, 1024px, and 1280px with the installed headless Chrome (screenshots outside the repo), run `npx tsc --noEmit`, `npx eslint src`, `npm test`, `npm run build`, and commit with `fix(ui): fit map overlays and KPI tiles on tablets`
  - _Requirements: 19.2, 35.1, 39.3_

- [x] 56. Apply a calmer type scale and more breathing room
  - Follow the Type scale and Spacing rules in `.kiro/steering/tech.md`: lower the base font size in `globals.css` from 18px to 15px, shrink oversized headings, card text, KPI values and countdowns, and keep `tabular-nums`
  - Increase whitespace: card padding, gaps between sections and grids, line height, and padding in the shell (sidebar, top bar, bottom bar) and workspace; keep the fixed uniform card height but recompute it for the new sizes
  - Keep touch targets at least 44x44 even where text gets smaller
  - Run `npx tsc --noEmit`, `npx eslint src`, `npm test`, `npm run build`
  - _Requirements: 16.1, 19.1, 33.1_

- [x] 57. Keep every popup, sheet and drawer inside the viewport
  - Audit and fix `ContactSheet`, `ReportDrawer`, `FeederDetailDrawer`, `NotificationDrawer` / bell dropdown, `ToastHost`, the overload and rotate dialogs, `LocateCard`, `MapSearch` results, and Leaflet popups and tooltips (`maxWidth`, `autoPanPadding`, `keepInView`)
  - Each must fit at 320px, 390px and 1280px: cap width and height to the viewport with margins, scroll inside, respect safe-area insets, and never open off-screen (anchor the bell dropdown to the right edge on mobile or make it a full-width sheet)
  - Run `npx tsc --noEmit`, `npx eslint src`, `npm test`, `npm run build`
  - _Requirements: 6.9, 28.2, 29.2, 34.1, 39.3_

- [x] 58. Remove horizontal overflow on mobile and verify
  - Find every element wider than the viewport at 320px and 390px on `/`, `/map`, `/operator` (locked and unlocked with PIN 1234), and `/settings`, including with the detail drawer, contact sheet, report drawer and notification panel open, in both themes and in Punjabi
  - Measure with headless Chrome (`document.documentElement.scrollWidth` vs `clientWidth` and list offending elements), fix the causes (`min-w-0`, wrapping, `overflow-x-auto` only for tables, `max-w-full` on media), and keep the UX clear: one primary action per card row, readable labels, no truncated key numbers
  - Fix the truncated Operator label in the bottom bar with a shorter label
  - Re-check at 320px, 390px, 768px and 1280px with screenshots outside the repo, run `npx tsc --noEmit`, `npx eslint src`, `npm test`, `npm run build`, and commit with `fix(ui): add breathing room and fit popups on mobile` (`git add -A`, no `.env*`)
  - _Requirements: 16.7, 39.3_

- [x] 59. Multi-substation seed data and identifiers (Requirement 40)
  - [x] 59.1 Add substation types and restructure the seed
    - In `src/lib/types.ts` add `DemoSubstation`, `SeedVillage`, and `AreaSelection` per the design
    - In `src/lib/seed.ts` add `SEED_SUBSTATIONS` (at least three: Ludhiana, Jagraon, Samrala areas; each with name, district, coord, PIN_Codes, at least two Villages, four Feeders, own rotation, own demo clock, own Lineman records), `DEFAULT_SUBSTATION_ID`, `getSubstation`, and `loadSubstationSeed(id)`
    - Prefix every Feeder, Landmark, and Transformer id with its substation id (`${substationId}-F1` and so on); the default substation keeps the earlier seed data unchanged apart from the prefix
    - Include one PIN_Code served by two substations and one served by exactly one
    - Add a cross-substation uniqueness pass that returns an error naming the duplicated id and every affected substation
    - Keep temporary compatibility exports (`SEED_FEEDERS`, `SEED_ROTATION`, `SEED_DEMO_CLOCK`, `loadSeed`) aliased to the default substation so the app still compiles; they are removed in task 76
    - _Requirements: 40.1, 40.2, 40.3, 40.4, 40.5, 40.6, 40.7, 40.9, 40.10_

  - [x] 59.2 Fix existing tests and fixtures broken by prefixed ids
    - Update existing test files and `src/lib/__testing__/arbitraries.ts` that hard-code `F1`-`F4` or import the old seed constants so `npm test` passes again
    - Do not change test intent
    - _Requirements: 40.7_

  - [x] 59.3 Write new fast-check arbitraries for area and substations
    - Create `src/lib/__testing__/arbitraries-area.ts` with generators for `DemoSubstation` (with controllable id-collision injection), PIN_Code strings mixing ASCII and Gurmukhi digits and whitespace, India-Post-shaped response bodies (well-formed and malformed), `PinLookupResult`, coordinate pairs, partial or malformed `AreaSelection` objects, and status/compensation/fault combinations for summaries and rows
    - _Requirements: 52.2, 52.3, 52.4, 52.5_

  - [ ]* 59.4 Write property test for substation serialization round trip
    - **Property 58: Demo_Substation serialization round trip**
    - **Validates: Requirements 40.11**

  - [ ]* 59.5 Write property test for duplicate feeder ids
    - **Property 59: Duplicate feeder ids across Demo_Substations are detected**
    - **Validates: Requirements 40.10**

  - [ ]* 59.6 Write unit tests for the multi-substation seed
    - Every substation has exactly four feeders, all ids are unique and prefixed, and each rotation satisfies the daily-bijection and four-day fairness rules
    - _Requirements: 52.7, 40.4, 40.5_

- [x] 60. Legacy feeder id migration (Requirement 40)
  - [x] 60.1 Implement `src/lib/migrate.ts`
    - Export `migrateLegacyFeederId(id)` mapping `F1`-`F4` to the default-substation prefixed ids and returning every other string unchanged; pure and total
    - _Requirements: 40.8_

  - [x] 60.2 Write unit tests for migration
    - Cover `F1`-`F4`, already-prefixed ids, unknown ids, the empty string, and applying the function twice
    - _Requirements: 40.8, 52.1_

  - [ ]* 60.3 Write property test for migration
    - **Property 70: Legacy feeder id migration is total and idempotent**
    - **Validates: Requirements 40.8**

- [x] 61. PIN_Code pure library (Requirements 43, 44)
  - [x] 61.1 Implement `src/lib/pincode.ts`
    - Export `toAsciiDigits`, `normalizePinCode`, `validatePinCode`, `PinLookupResult`, `parsePinLookupResponse`, `serializePinLookupResult`, and `parsePinLookupResult`
    - The parser reads only post office name, district, and state, de-duplicates names, and returns null for error, "no records", and malformed bodies without throwing
    - _Requirements: 43.2, 43.3, 43.4, 44.3, 44.4, 44.14_

  - [x] 61.2 Write unit tests for PIN_Code parsing and validation
    - Cover Gurmukhi numerals, spaces, leading zero, wrong length, and the India Post success, error, "no records", and malformed response shapes, plus the serializer round trip on a fixed example
    - _Requirements: 52.1, 52.6_

  - [ ]* 61.3 Write property test for PIN_Code normalization
    - **Property 60: PIN_Code normalization is idempotent and numeral-system independent**
    - **Validates: Requirements 43.3, 52.2**

  - [ ]* 61.4 Write property test for PIN_Code validity
    - **Property 61: PIN_Code validity is exactly six digits not starting with zero**
    - **Validates: Requirements 43.4, 52.3**

  - [ ]* 61.5 Write property test for response parsing
    - **Property 63: PIN lookup response parsing accepts only well-formed success shapes**
    - **Validates: Requirements 44.3, 44.4, 52.6**

  - [ ]* 61.6 Write property test for PIN_Lookup_Result round trip
    - **Property 64: PIN lookup result round trip**
    - **Validates: Requirements 44.14, 52.5**

- [x] 62. Area_Selection pure library (Requirement 47)
  - [x] 62.1 Implement `src/lib/area.ts`
    - Export `sanitizeAreaSelection`, `serializeAreaSelection`, and `parseAreaSelection`; an unknown or missing substation yields null, a known substation with invalid fields keeps the substation and drops only the invalid fields; never throws
    - _Requirements: 47.3, 47.4, 47.6_

  - [ ]* 62.2 Write property test for Area_Selection sanitization
    - **Property 68: Area_Selection sanitization keeps a known substation and drops only invalid fields**
    - **Validates: Requirements 47.3, 47.4**

  - [ ]* 62.3 Write property test for Area_Selection round trip
    - **Property 69: Area_Selection round trip**
    - **Validates: Requirements 47.6**

- [x] 63. Substation ranking pure library (Requirement 45)
  - [x] 63.1 Implement `src/lib/substation-rank.ts`
    - Export `distanceKm` (haversine), `matchingSubstations` (village first, then PIN_Code), and `rankSubstations` (nearest first with a reference position, Seed_Data order otherwise)
    - _Requirements: 45.1, 45.2, 45.4, 45.5, 45.7, 45.12_

  - [x] 63.2 Write unit tests for ranking
    - Cover nearest-first order, Seed_Data order without a position, village and PIN_Code matching, no match, a PIN_Code shared by two substations, distance symmetry, and zero distance
    - _Requirements: 52.1, 52.4_

  - [ ]* 63.3 Write property test for ranking
    - **Property 66: Ranked substation list is a permutation with non-decreasing, symmetric distances**
    - **Validates: Requirements 45.4, 45.7, 45.12, 52.4**

  - [ ]* 63.4 Write property test for matching substations
    - **Property 67: Matching substations reflect village-first, then PIN_Code, membership**
    - **Validates: Requirements 45.1, 45.2**

- [x] 64. Search, summary, and Feeder_Row pure extensions (Requirements 43, 49, 50)
  - [x] 64.1 Add `searchVillages` and `VillageHit` to `src/lib/search.ts`
    - Match village names in English and Punjabi, ignoring case, across all substations; return name, PIN_Code, and serving substation ids; return nothing for empty text; leave existing exports unchanged
    - _Requirements: 43.8, 43.9_

  - [ ]* 64.2 Write property test for village search
    - **Property 62: Village search matches the owning substation set**
    - **Validates: Requirements 43.8**

  - [x] 64.3 Add `nowSummary` and `NowSummary` to `src/lib/summary.ts`
    - Active list with remaining minutes, next feeder with time until start, fault count, and pending make-up count; keep `summarize` unchanged
    - _Requirements: 49.5, 49.6, 49.7_

  - [x] 64.4 Implement `src/lib/feeder-row.ts`
    - Export `TimeChip`, `FeederRowData`, and `deriveFeederRow`; the output never carries Lineman or Transformer data
    - _Requirements: 50.2, 50.3, 50.4, 50.5, 50.6, 50.7_

  - [ ]* 64.5 Write property test for the Now_Summary active list
    - **Property 71: Now_Summary active list matches ACTIVE/COMPENSATION feeders with correct remaining time**
    - **Validates: Requirements 49.5, 49.7**

  - [ ]* 64.6 Write property test for the Now_Summary next feeder
    - **Property 72: Now_Summary next feeder is the first queued feeder in Queue_Order**
    - **Validates: Requirements 49.6**

  - [ ]* 64.7 Write property test for the Feeder_Row time chip
    - **Property 73: Feeder_Row time chip matches status**
    - **Validates: Requirements 50.3, 50.4, 50.5, 50.6, 50.7**

  - [ ]* 64.8 Write unit tests for `deriveFeederRow`
    - Assert no output contains a Lineman name, Lineman phone, or Transformer_ID, and cover rest day, fault, make-up badge, and compensation cases
    - _Requirements: 52.1, 52.8_

- [x] 65. PIN lookup service (Requirement 44)
  - [x] 65.1 Implement `src/services/pincode.ts`
    - `createPinLookupClient({ fetch, now, timeoutMs, storage })` with one GET per uncached valid PIN_Code, an 8-second abort, a cache under `agrogrid.pincode.v1.<pin>` read through the pure parser, in-progress de-duplication, Seed_Data fallback, and `not-found`; never rejects; sends only the PIN_Code
    - _Requirements: 44.1, 44.2, 44.5, 44.6, 44.7, 44.8, 44.9, 44.10, 44.11, 44.12_

  - [ ]* 65.2 Write unit tests for the PIN lookup client
    - Use an injected fetch for timeout, network failure, error response, cache hit with no request, malformed cache entry, in-progress, and seed fallback
    - _Requirements: 52.6_

  - [ ]* 65.3 Write property test for cached lookups
    - **Property 65: Cached PIN lookup never re-fetches**
    - **Validates: Requirements 44.6, 52.6**

- [x] 66. Area store (Requirement 47)
  - [x] 66.1 Implement `src/store/areaStore.ts`
    - Follow the `persistedStore` / `preferencesStore` pattern with key `agrogrid.area.v1`, validated read through `parseAreaSelection` using the known substation ids, write within 1 second, cross-tab `storage` sync; export `AREA_STORAGE_KEY`, `useAreaSelection`, `setAreaSelection`, `clearAreaSelection`
    - Keep it separate from the preferences store; reset never touches it
    - _Requirements: 47.1, 47.2, 47.3, 47.5, 47.7, 47.9_

  - [ ]* 66.2 Write unit tests for the area store
    - Cover restore, discard of an unknown substation, partial field discard, and cross-tab update through a mocked storage event
    - _Requirements: 47.2, 47.3, 47.4, 47.5_

- [x] 67. Per-substation shared state (Requirements 14, 40, 48)
  - [x] 67.1 Refactor `src/store/substationStore.ts` to one state per substation
    - Add `substationStorageKey(id)` (`agrogrid.substation.v1.<id>`), a map of snapshots keyed by id, and `getSnapshot`, `subscribe`, `getServerSnapshot`, `useSubstation`, `powerOn`, `powerOff`, `logFault`, `resolveFault`, `upgradeFaultToKnown`, `rotateShift`, `setClock`, and `resetToSeed` taking `substationId`
    - Add `peekSubstationSnapshot(id)` that reads without attaching listeners or mutating state
    - Storage events only affect the substation whose key changed; `setClock` and reset-clock write the shared Demo_Clock to every substation while rotation, faults, compensation, and log stay independent; reset restores only the given substation's seed
    - Keep temporary no-argument overloads that default to `DEFAULT_SUBSTATION_ID` so the rest of the app compiles; they are removed in task 76
    - _Requirements: 14.1, 14.3, 14.4, 14.5, 14.6, 14.7, 48.2, 48.8, 48.10, 48.12_

  - [x] 67.2 Add one-time legacy storage migration
    - In `substationStore.ts`, when the default substation has no per-substation entry, read the legacy `agrogrid.substation.v1` value, rewrite feeder ids with `migrateLegacyFeederId`, validate, and write it under the new key; leave the legacy key untouched; a malformed legacy value loads the seed with the reset notice
    - _Requirements: 40.8, 14.5_

  - [ ]* 67.3 Write unit tests for the per-substation store
    - Cover independence of two substations, the shared Demo_Clock, reset of one substation only, peek without side effects, and legacy migration including the malformed case
    - _Requirements: 14.6, 40.8, 48.2, 48.10, 48.12_

- [x] 68. Make existing stores substation-aware (Requirements 40, 48)
  - [x] 68.1 Update `src/store/watchlistStore.ts`
    - Run stored ids through `migrateLegacyFeederId`, validate against the feeder ids of all substations, keep entries of other substations stored, and expose a helper that filters the Watchlist to a given substation
    - _Requirements: 40.8, 48.4, 48.5, 4.10_

  - [x] 68.2 Update `src/store/subscriptionStore.ts`
    - Same migration and all-substation validation as the Watchlist, plus a per-substation filter helper
    - _Requirements: 40.8, 48.4, 48.5_

  - [x] 68.3 Update `src/store/notificationStore.ts`
    - Consume transitions from the selected substation's store, keep stored alerts of other substations (cap 100), and expose unread count and list filtered to the selected substation's feeders
    - _Requirements: 48.1, 48.6, 6.15_

  - [x] 68.4 Update `src/services/report-repository.ts`
    - Migrate legacy feeder ids when listing, validate against all substations' feeder ids, and add `clearForFeeders(feederIds)` so reset deletes only the selected substation's reports
    - _Requirements: 40.8, 30.10, 48.4_

  - [ ]* 68.5 Write unit tests for the updated stores
    - Cover legacy id migration, retention of other substations' entries, filtered display helpers, notification filtering, and `clearForFeeders`
    - _Requirements: 40.8, 48.4, 48.6, 30.10_

- [x] 69. Selected-substation scoping across screens (Requirement 48)
  - [x] 69.1 Create the selected-substation context and hooks
    - Create `src/components/SelectedSubstationProvider.tsx` and `src/hooks/useSelectedSubstation.ts` with `useSelectedSubstationId()` (from the Area_Selection) and `useSubstationId()` (context; throws in development, falls back to the default id in production)
    - _Requirements: 48.1, 48.3_

  - [x] 69.2 Wire the provider in `src/components/shell/AppShell.tsx`
    - Wrap content in the provider keyed by substation id so drawers and sheets unmount when the substation changes; render `/setup` without Sidebar, top bar, or bottom bar
    - _Requirements: 41.10, 48.3_

  - [x] 69.3 Add `substationBounds` to `src/lib/geo.ts`
    - Union of `zoneBounds` over a list of feeders
    - _Requirements: 48.7_

  - [x] 69.4 Scope the Live_Map
    - Update `MapScreen.tsx`, `MapView.tsx`, and `MapClient.tsx` to use the selected substation's feeders for zones, `FeederStrip`, Local_Search, zone matching, and the initial fit to `substationBounds`
    - _Requirements: 48.1, 48.7_

  - [x] 69.5 Scope the operator page and gate
    - Update `src/app/operator/page.tsx` and `OperatorGate.tsx` to show the selected substation name at the top and pass the id to child components
    - _Requirements: 48.9_

  - [x] 69.6 Scope operator controls
    - Update `PowerControls.tsx`, `FaultForm.tsx`, and `RotateShift.tsx` to call the store with the selected substation id
    - _Requirements: 48.2, 48.9_

  - [x] 69.7 Scope the remaining operator components
    - Update `ClockControl.tsx`, `ResetControl.tsx` (reset the selected substation and its reports through `clearForFeeders`, leave the Area_Selection unchanged), `ActionLog.tsx`, and `OperatorReports.tsx`
    - _Requirements: 48.9, 47.9, 30.10_

  - [x] 69.8 Scope the notification UI
    - Update `NotificationBell`, `NotificationDrawer`, and `ToastHost` to show only the selected substation's alerts, unread count, and toasts
    - _Requirements: 48.1, 48.6_

  - [x] 69.9 Show the substation name in the Sidebar header
    - Update `Sidebar.tsx` to show the selected substation's name in the selected language
    - _Requirements: 48.11, 37.1_

  - [x] 69.10 Update remaining substation store callers
    - Grep for remaining `useSubstation`, `getSnapshot`, and `SEED_FEEDERS` users (for example `useNow`, `FeedersBoard` remnants, hooks, and services) in files not edited by tasks 69.2-69.9, 74, and 75, and pass the selected substation id
    - _Requirements: 48.1, 48.2_

  - [ ]* 69.11 Write unit tests for substation scoping
    - Changing the selected substation closes the drawer and sheets, shows the new feeders, hides but keeps other substations' Watchlist entries, and leaves other substations' state unchanged
    - _Requirements: 48.3, 48.4, 52.12_

- [x] 70. Append translation keys for area setup and the new Overview
  - Append English and non-empty Punjabi values to `src/lib/translate.ts` (append only) for: setup step titles and step counter, Back, Next, Skip, Done, Cancel, language step heading in both languages, PIN_Code field label and errors, Find, progress and unavailable messages, PIN not found, village search label and no-result message, Use my location and its error, substation list texts (feeder count, no feeder has power, distance in km, no substation serves this area), My feeders step toggles, Overview header Change link, Now_Summary lines (Power now, Next, Faults, no faults, Make-up power count), rest-day label, drawer sections (Transformers, Landmarks, Add to My feeders, status block), Settings "My area"
  - _Requirements: 15.3, 15.4, 41.12, 42.2, 43.1, 43.4, 43.10, 43.13, 44.7, 44.8, 44.10, 45.6, 45.8, 46.1, 46.5, 49.1, 49.3, 49.10, 50.3_

- [x] 71. Setup route and flow (Requirements 41-47)
  - [x] 71.1 Define shared setup types
    - Create `src/app/setup/types.ts` with the wizard state (`language`, `pinCode`, `villageRef`, `referencePosition`, `substationId`) and the common step props (state, update, next, back, skip, cancel, heading ref)
    - _Requirements: 41.1, 41.4_

  - [x] 71.2 Build the Language step
    - Create `src/app/setup/LanguageStep.tsx`: two 48px choices written in their own script, bilingual heading, preselected stored language, applies via `setPreference` immediately
    - _Requirements: 42.1, 42.2, 42.3, 42.4, 42.5_

  - [x] 71.3 Build the PIN_Code field and results
    - Create `src/app/setup/PinCodeField.tsx`: six-digit numeric input, Gurmukhi and space normalization, validation message, explicit Find or Enter only, progress state, uses `createPinLookupClient`, lists district, state, and villages, handles seed fallback and not-found
    - _Requirements: 43.2, 43.3, 43.4, 43.5, 43.6, 43.7, 44.7, 44.8, 44.10, 44.13_

  - [x] 71.4 Build the village-name search
    - Create `src/app/setup/VillageSearch.tsx`: results within 200 ms of each keystroke using `searchVillages`, none for empty text, no-village message suggesting PIN_Code
    - _Requirements: 43.8, 43.9, 43.10, 43.11_

  - [x] 71.5 Build the Find your area step
    - Create `src/app/setup/FindAreaStep.tsx` composing the PIN_Code field, village search, and Use my location (via `useLocate`, 10-second limit, in-memory reference position only); selecting a village or position moves on
    - _Requirements: 43.1, 43.7, 43.11, 43.12, 43.13, 47.8_

  - [x] 71.6 Build the Choose substation step
    - Create `src/app/setup/ChooseSubstationStep.tsx`: list from `matchingSubstations` or all substations, order with `rankSubstations`, show name, feeder count, running feeder and remaining time (via `peekSubstationSnapshot`), distance with one decimal, the no-match message, 64px items, never auto-select; selecting stores the Area_Selection and continues
    - _Requirements: 45.1, 45.2, 45.3, 45.4, 45.5, 45.6, 45.7, 45.8, 45.9, 45.10, 45.11, 48.12_

  - [x] 71.7 Build the My feeders step
    - Create `src/app/setup/MyFeedersStep.tsx`: four feeders of the chosen substation with Status_Pill, "supplying my tubewells" toggle, Bell toggle with permission offer, toggles reflect existing state, primary button labelled Done or Skip
    - _Requirements: 46.1, 46.2, 46.3, 46.4, 46.5, 46.6_

  - [x] 71.8 Compose the Setup_Flow page
    - Create `src/app/setup/page.tsx` and `SetupFlow.tsx`: step counter, Back, Cancel when an Area_Selection exists, focus moves to the step heading, `?step=area` start with the current selection pre-filled, Skip on steps 1-3 stores the default substation with no PIN_Code or village, Skip on the last step leaves Watchlist and subscriptions unchanged, no Sidebar or bottom bar, no horizontal scroll at 320px
    - _Requirements: 41.1, 41.3, 41.4, 41.5, 41.6, 41.9, 41.10, 41.11, 41.12_

  - [ ]* 71.9 Write unit tests for the Setup_Flow
    - Cover step order, Back keeping values, Skip behaviors, Cancel keeping the stored selection, focus on the heading, and no auto-select with one result
    - _Requirements: 41.4, 41.5, 41.6, 41.9, 45.10, 52.11_

- [x] 72. Redirect guard (Requirement 41)
  - [x] 72.1 Extend the pre-paint script in `src/app/layout.tsx`
    - After setting theme and language, read `agrogrid.area.v1`; if there is no valid substation id and the path is not `/setup`, set `location.pathname` to `/setup` before paint
    - _Requirements: 41.2_

  - [x] 72.2 Add the client guard in `AppShell.tsx`
    - When `useAreaSelection()` is null and the path is not `/setup`, `router.replace('/setup')`; covers in-app navigation and blocked inline scripts
    - _Requirements: 41.2, 47.3_

  - [ ]* 72.3 Write unit tests for the guard
    - With no stored selection, `/`, `/map`, `/settings`, and `/operator` reach `/setup`; with one stored, nothing redirects
    - _Requirements: 41.2, 52.11_

- [x] 73. Settings "My area" entry
  - Update `src/app/settings/SettingsScreen.tsx` with a "My area" entry showing the current village or PIN_Code and the selected substation name, linking to `/setup?step=area`, 48px target, translated text
  - _Requirements: 41.7_

- [x] 74. Overview rebuild with Now_Summary and compact Feeder_Rows (Requirements 49, 50)
  - [x] 74.1 Build `FeederRow`
    - Create `src/components/FeederRow.tsx`: `li` of at least 72px with Status_Pill (dot, icon, label), one-line ellipsized name, shift window or rest-day label, queue turn, time chip, make-up badge, Bell toggle, decorative chevron; row activation by pointer, touch, Enter, or Space opens the drawer; Bell does not; accessible name with feeder name, status, and shift window; hover and focus use `--surface-2` and a visible ring; no Lineman, Transformer_ID, Pin, Details, or Report button; uses `deriveFeederRow`
    - _Requirements: 50.1, 50.2, 50.3, 50.4, 50.5, 50.6, 50.7, 50.8, 50.9, 50.10, 50.11, 50.12, 50.13, 50.14, 50.15, 50.16_

  - [x] 74.2 Build `NowSummary`
    - Create `src/components/dashboard/NowSummary.tsx`: one bordered surface with Power now, Next, and Faults; stacked below `md`, side by side from `md`; times through `useFormatTime`; `tabular-nums`
    - _Requirements: 49.3, 49.4, 49.5, 49.6, 49.7, 49.11_

  - [x] 74.3 Rebuild `OverviewScreen.tsx`
    - Header with substation name, village or PIN_Code, and a Change link (48px) to `/setup?step=area`; then `NowSummary`; "My feeders" list (only when the Watchlist holds a feeder of the selected substation); "All feeders" list; one bordered container per list with 1px dividers and no per-row card borders; Queue_Order; empty-watchlist hint; opener ref and focus return for the drawer kept; data scoped to the selected substation
    - _Requirements: 19.1, 19.3, 19.4, 19.5, 19.6, 19.7, 19.8, 49.1, 49.2, 49.8, 49.9, 49.10, 49.12_

  - [x] 74.4 Remove the superseded KPI strip
    - Delete `KpiStrip.tsx`, `KpiCard.tsx`, and their tests if nothing else imports them
    - _Requirements: 19.2_

  - [ ]* 74.5 Write unit tests for `FeederRow` and `NowSummary`
    - Cover row keyboard activation, Bell not opening the drawer, accessible name, no Lineman data, stacked versus side-by-side classes, and the no-active and no-next cases
    - _Requirements: 50.10, 50.11, 50.12, 49.4, 49.5, 49.6_

- [x] 75. Feeder_Detail_Drawer additions (Requirement 51)
  - [x] 75.1 Build the new drawer sections
    - Create `src/components/dashboard/DrawerStatusBlock.tsx` (shift window, countdown or time until start, queue turn, make-up window with start, end, duration) and `DrawerFeederInfo.tsx` (Transformer_IDs as stored, Landmark names in the selected language)
    - _Requirements: 51.1, 51.2, 51.7_

  - [x] 75.2 Reorder and extend `FeederDetailDrawer.tsx`
    - Order: header, status block, make-up power, fault details, Lineman card directly after fault details, actions (Add to My feeders via `PinButton`, Bell), Transformer_IDs and Landmarks, 7-day fairness, Report field issue button (only in FAULT) and Field_Report feed; Escape closes only the Contact_Sheet when it is open; updates within 1 second; scoped to the selected substation; fits the viewport with internal scroll
    - _Requirements: 51.1, 51.3, 51.4, 51.5, 51.6, 51.8, 51.9, 51.10, 51.11, 28.1, 9.9_

  - [ ]* 75.3 Write unit tests for the drawer additions
    - Cover section order with and without a fault, Lineman card after fault details, pinned state, report button only in FAULT, and Escape closing only the Contact_Sheet
    - _Requirements: 51.1, 51.5, 51.6, 51.8, 51.9_

- [x] 76. Remove temporary compatibility shims
  - Remove the no-argument overloads in `src/store/substationStore.ts` and the legacy `SEED_FEEDERS`, `SEED_ROTATION`, `SEED_DEMO_CLOCK`, and `loadSeed` aliases in `src/lib/seed.ts` once nothing imports them; fix any remaining imports and run `npx tsc --noEmit` until it is clean
  - Remove obsolete translation keys only if unused, keeping the completeness test passing
  - _Requirements: 40.7, 48.2_

- [x] 77. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 78. Final verification and commit
  - Run `npx tsc --noEmit`, `npx eslint src`, `npm test`, and `npm run build`; fix failures until all four pass
  - With the installed headless Chrome (screenshots outside the repo), load each of these at 320px, 390px, 768px, and 1280px, and for each assert `document.documentElement.scrollWidth <= clientWidth`, listing offending elements if not: every `/setup` step (Language, Find your area with a PIN_Code result list, Choose substation, My feeders), `/` with the Feeder_Detail_Drawer open, `/map`, `/operator` (locked and unlocked with PIN 1234), and `/settings`; also confirm that with no stored selection `/` reaches `/setup` and Skip shows the default substation's Overview
  - Fix any overflow found and re-run the checks and the four commands above
  - Stage `.kiro/` together with the code changes (no `.env*`) and commit with `feat: add area setup, multi-substation, compact overview`
  - _Requirements: 52.9, 52.10, 52.11, 52.12_

## Notes

- Tasks 59-78 cover Requirements 40-52 and the design's "Architecture additions (Requirements 40-52)"; Properties 58-73 each map to exactly one optional sub-task (58 to 59.4, 59 to 59.5, 60 to 61.3, 61 to 61.4, 62 to 64.2, 63 to 61.5, 64 to 61.6, 65 to 65.3, 66 to 63.3, 67 to 63.4, 68 to 62.2, 69 to 62.3, 70 to 60.3, 71 to 64.5, 72 to 64.6, 73 to 64.7)
- The unit tests for PIN_Code parsing (61.2), ranking (63.2), and migration (60.2) are required, not optional
- Requirement 41 defines four Setup_Flow steps (Language, Find your area, Choose substation, My feeders) followed by the Overview; task 71 builds those
- Tasks 59.1 and 67.1 keep temporary compatibility shims so the app compiles while consumers move over; task 76 removes them
- Tasks 35-51 cover Requirements 33-39 and the design's "Architecture additions (Requirements 33-39)"; Properties 54-57 map to sub-tasks 36.2, 36.3, 36.5, and 36.7
- Tasks 16-34 cover Requirements 18-32; Properties 36-53 each map to exactly one optional sub-task (Properties 42 and 44 sit under task 27)
- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design (Properties 1-35 each map to exactly one sub-task)
- Unit tests validate specific examples and edge cases
- Pure functions in `src/lib` must stay free of React, browser APIs, and clock/random reads

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["2.2", "2.3", "3.1", "4.1", "5.1", "6.1", "6.4", "6.6", "6.12", "6.18", "7.1"] },
    { "id": 3, "tasks": ["2.4", "2.5", "3.2", "3.3", "3.4", "3.5", "3.6", "3.7", "3.8", "4.2", "5.2", "5.3", "5.4", "5.5", "5.6", "5.7", "6.2", "6.3", "6.5", "6.7", "6.8", "6.9", "6.10", "6.11", "6.13", "6.14", "6.15", "6.16", "6.17", "6.19", "6.20", "7.2", "7.3"] },
    { "id": 4, "tasks": ["5.8"] },
    { "id": 5, "tasks": ["8"] },
    { "id": 6, "tasks": ["9.1", "9.7"] },
    { "id": 7, "tasks": ["9.2", "9.3", "9.4", "9.5", "9.6", "9.8", "10.1"] },
    { "id": 8, "tasks": ["10.2", "10.4"] },
    { "id": 9, "tasks": ["10.3", "10.5", "10.6", "11.1"] },
    { "id": 10, "tasks": ["12.1", "12.2", "12.3"] },
    { "id": 11, "tasks": ["12.4", "12.5"] },
    { "id": 12, "tasks": ["13"] },
    { "id": 13, "tasks": ["14.1"] },
    { "id": 14, "tasks": ["14.2", "14.3", "14.4", "14.5"] },
    { "id": 15, "tasks": ["14.6"] },
    { "id": 16, "tasks": ["14.7"] },
    { "id": 17, "tasks": ["15"] },
    { "id": 18, "tasks": ["16.1", "17.1", "17.4", "18.1", "18.3", "18.7", "18.9", "19.1", "19.3", "19.5"] },
    { "id": 19, "tasks": ["16.2", "17.2", "17.3", "17.5", "17.6", "17.7", "18.2", "18.4", "18.5", "18.6", "18.8", "18.10", "18.11", "18.12", "18.13", "19.2", "19.4", "19.6"] },
    { "id": 20, "tasks": ["16.3", "16.4", "16.5", "16.6"] },
    { "id": 21, "tasks": ["20"] },
    { "id": 22, "tasks": ["21.1", "21.2", "23.1", "24.1", "27.1"] },
    { "id": 23, "tasks": ["21.3", "21.4", "21.5", "23.2", "23.4", "24.2", "26.1", "26.2", "27.2", "27.3", "27.4", "27.5", "28.1"] },
    { "id": 24, "tasks": ["21.6", "22.1", "22.2", "22.3", "22.4", "23.3", "26.3"] },
    { "id": 25, "tasks": ["22.5", "23.5", "24.3", "26.4", "27.6"] },
    { "id": 26, "tasks": ["25.1", "28.2"] },
    { "id": 27, "tasks": ["25.2", "28.3", "29.1"] },
    { "id": 28, "tasks": ["25.3", "29.2"] },
    { "id": 29, "tasks": ["25.4", "29.3"] },
    { "id": 30, "tasks": ["30"] },
    { "id": 31, "tasks": ["31.1", "32.1"] },
    { "id": 32, "tasks": ["31.2", "31.3", "32.3"] },
    { "id": 33, "tasks": ["31.4", "31.6", "32.2"] },
    { "id": 34, "tasks": ["31.5", "31.7", "31.8", "31.9", "32.4"] },
    { "id": 35, "tasks": ["33"] },
    { "id": 36, "tasks": ["34"] },
    { "id": 37, "tasks": ["35.1", "36.1", "36.4", "36.6", "36.8", "38.1"] },
    { "id": 38, "tasks": ["36.2", "36.3", "36.5", "36.7", "36.9", "37.1", "39.1", "48.1"] },
    { "id": 39, "tasks": ["37.2", "39.2", "40.1", "41.1", "44.1", "44.2", "45.1", "45.2", "47.1", "48.2"] },
    { "id": 40, "tasks": ["40.2", "41.2", "42.1", "44.3", "47.2", "47.3", "47.4", "48.3"] },
    { "id": 41, "tasks": ["40.3", "42.2", "43.1", "45.3"] },
    { "id": 42, "tasks": ["40.4", "44.4", "45.4"] },
    { "id": 43, "tasks": ["44.5", "46.1"] },
    { "id": 44, "tasks": ["46.2"] },
    { "id": 45, "tasks": ["49.1", "49.2"] },
    { "id": 46, "tasks": ["49.3", "49.4"] },
    { "id": 47, "tasks": ["50"] },
    { "id": 48, "tasks": ["51"] },
    { "id": 49, "tasks": ["52"] },
    { "id": 50, "tasks": ["53"] },
    { "id": 51, "tasks": ["54"] },
    { "id": 52, "tasks": ["55"] },
    { "id": 53, "tasks": ["56"] },
    { "id": 54, "tasks": ["57"] },
    { "id": 55, "tasks": ["58"] },
    { "id": 56, "tasks": ["59.1", "61.1", "64.3", "64.4", "70", "72.1"] },
    { "id": 57, "tasks": ["59.2", "59.3", "60.1", "61.2", "62.1", "63.1", "64.1", "65.1", "67.1", "69.3", "71.1", "74.1", "74.2", "75.1"] },
    { "id": 58, "tasks": ["59.4", "59.5", "59.6", "60.2", "60.3", "61.3", "61.4", "61.5", "61.6", "62.2", "62.3", "63.2", "63.3", "63.4", "64.2", "64.5", "64.6", "64.7", "64.8", "65.2", "65.3", "66.1", "67.2", "68.1", "68.2", "68.3", "68.4", "71.2", "71.3", "71.4", "71.6", "74.5"] },
    { "id": 59, "tasks": ["66.2", "67.3", "68.5", "69.1", "71.5", "71.7"] },
    { "id": 60, "tasks": ["69.2", "69.4", "69.5", "69.6", "69.7", "69.8", "69.9", "71.8", "73", "74.3", "75.2"] },
    { "id": 61, "tasks": ["69.10", "69.11", "71.9", "72.2", "74.4", "75.3"] },
    { "id": 62, "tasks": ["72.3", "76"] },
    { "id": 63, "tasks": ["77"] },
    { "id": 64, "tasks": ["78"] }
  ]
}
```
