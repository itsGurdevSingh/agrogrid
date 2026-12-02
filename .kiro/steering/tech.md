---
inclusion: always
---

# AgroGrid: Technical Standards

## Stack
- **Framework:** Next.js with the App Router (`src/app`). Do not use the Pages Router.
- **Language:** TypeScript with `"strict": true`. Avoid `any`; use explicit types for domain data.
- **Styling:** Tailwind CSS. Use its dark mode support for the high-contrast night theme.
- **Maps:** Leaflet with OpenStreetMap tiles. Leaflet touches `window`, so load map components with `next/dynamic` and `{ ssr: false }`.

## Core logic
- Shift rotation and fault compensation math must be **pure, deterministic functions**:
  - No `Date.now()`, `new Date()` without arguments, `Math.random()`, I/O or mutation of inputs inside them.
  - Pass the current time and all other inputs as arguments.
  - Keep them in a separate module (for example `src/lib/`), with no React or browser dependencies.
- Handle the 22:00-06:00 block crossing midnight explicitly.
- Cover these functions with unit and property-based tests.

## Next.js note
- This project's Next.js version may differ from what you know. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code.