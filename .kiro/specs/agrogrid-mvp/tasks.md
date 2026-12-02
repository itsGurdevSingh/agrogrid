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

## Notes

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
    { "id": 17, "tasks": ["15"] }
  ]
}
```
