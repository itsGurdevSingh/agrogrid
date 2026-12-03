# Design: AgroGrid Mono redesign

## Approach
The Figma frames were read with the Figma MCP (design context per screen, variables and the design-system frame). Tokens became CSS variables, type steps became Tailwind `@utility` classes, and each screen became a client component built from a small primitive set.

## Structure
- `src/app/globals.css`: tokens (Day, Night), type utilities, map styles.
- `src/components/ui/`: `Button` (variants, `Chip`), `Layout` (`PageHeading`, `SectionHeading`, `PageRegions`, `Panel`, `SoftPanel`), `Pill`, `Switch`, `Sheet` (modal, focus trap via `useModalA11y`), `CallButton`.
- `src/components/shell/`: `AppShell`, `Sidebar` (nav rail and `Brand`), `MobileTopBar` (`TopBar`), `BottomBar`, `nav-items`.
- `src/components/icons/mono.tsx`: Figma icons as `currentColor` components.
- `src/components/today/`, `feeders/`, `faults/`: screen-specific parts (`LivePowerCard`, `PowerTimeline`, `FeederRow`, `PowerFilter`, follow dialogs, tabs).
- `src/lib/feeder-view.ts`: pure per-feeder view model (phase ON, MAKE_UP, OFF, FAULT_KNOWN, FAULT_UNKNOWN, progress segments, next start, off since) and the Today filter. `src/lib/weekly.ts`: pure week matrix.
- `src/lib/strings-mono.ts`: all new strings, merged into `translate.ts`.
- Stores: `mainFeederStore` (new). Follow also enables alerts (`feeder-actions.ts`).

## Responsive rules
- Rail and top-bar breadcrumb from 768px; bottom bar below.
- Two columns (primary plus 320px supporting) from 1024px.
- Title and countdown sizes step at 768px and 360px.
- The weekly table is a grid from 768px and one card per day below.

## Decisions
- Day is the default theme (Figma shows Light as the primary frames).
- Native `select`, `input` and `textarea` are used in the report form instead of the prototype's picker sheets, for accessibility and reliability on low-end phones.
- Photos only, up to 10 MB, matching the form hint.
- The Leaflet map stays (the Figma map is illustrative) with monochrome pins and zones.
