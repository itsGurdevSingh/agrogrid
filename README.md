# AgroGrid

AgroGrid tells farmers in Punjab when their village feeder has power, so they can run tubewells in their window, and what to do when a fault or a planned cut interrupts it. It also gives the substation operator and the linemen one place to plan, publish and record the supply.

Four village feeders share the day's power in 8-hour blocks (06:00-14:00, 14:00-22:00, 22:00-06:00). The block of each feeder rotates, so every feeder gets day and night supply over time.

## Who it is for

- **Farmers** (English and Punjabi, day and night themes, large touch targets): see which feeders they follow, power now and next, the weekly 24-hour chart, faults with the lineman's phone number, alerts, and a way to report a problem.
- **Operator**: edits the schedule on a 24-hour grid, logs faults, approves permits, manages a balance of owed supply minutes, and publishes changes in one step. Every action is recorded under the operator's name.
- **Lineman**: reports faults, asks for permits, and confirms finished work with a personal PIN.

## Try it

Live app: _add your deployed URL here_

Farmer app: open the live URL and complete the three setup steps (language, area, feeders to follow).

Staff app: open `/staff`. Demo PINs (these are demo credentials; data stays in your browser):

| Person | Role | PIN |
|---|---|---|
| Ravi Sharma | Operator | 1234 |
| Linemen (listed on the sign-in page, in order) | Lineman | 1111, 2222, 3333, 4444 |

A 3-minute path through the whole system is in [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md).

## Run it locally

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm run start
npx vitest --run   # 129 unit and property-based tests
npx tsc --noEmit -p . && npx eslint src
```

Optional: set `NEXT_PUBLIC_CARTO_KEY` for CARTO map tiles. Without it the map uses OpenStreetMap tiles.

## How it works

- Next.js (App Router), TypeScript strict, Tailwind CSS v4, Leaflet.
- Scheduling, compensation, capacity trimming, permits, balance and the draft are pure, deterministic functions in `src/lib` (no clock reads, no I/O), covered by unit and property-based tests (fast-check).
- All data lives in the browser (local storage) behind small store modules in `src/store`, so a backend can replace them later. Because of this, farmer, lineman and operator share data only inside one browser. Use one browser for the demo.
- The operator's changes wait in a draft on that computer. Farmers see only the published state.

## Built with Kiro

See [docs/KIRO_USAGE.md](docs/KIRO_USAGE.md). The `.kiro` folder holds the specs, steering files and hooks used to build this.

## Known limits

- No backend or real authentication yet. PINs are demo credentials.
- Staff screens are English only.
- Setup supports one substation at a time.
- Rotation changes and balance adjustments by the operator apply immediately and are not part of the draft.

## License

MIT, see [LICENSE](LICENSE).
