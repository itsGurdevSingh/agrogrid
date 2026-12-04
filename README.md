# AgroGrid

AgroGrid tells farmers in Punjab when their village feeder has power, so they can run tubewells in their window, and what to do when a fault or a planned cut interrupts it. It also gives the substation operator and the linemen one place to plan, publish and record the supply.

Four village feeders share the day's power in 8-hour blocks (06:00-14:00, 14:00-22:00, 22:00-06:00). The block of each feeder rotates, so every feeder gets day and night supply over time.

- **Live app:** https://agrogrid.vercel.app
- **Demo video:** _add YouTube link_

## Why we built it

One evening my uncle asked me when the power was coming. The only source was our substation's Telegram group, where staff sometimes post a voice note about the turn and often post nothing. I had no answer for him.

My father is a farmer. In the irrigation season the shift can be at 2 a.m., a fault can cut it short, or the turn can change without notice. Farmers wait at the switch, lose sleep, miss family functions, or keep calling a substation that cannot answer everyone. AgroGrid gives them one clear place to check, and gives the substation one place to publish.

## Who it is for

- **Farmers** (English and Punjabi, day and night themes, large touch targets): see which feeders they follow, power now and next, the weekly 24-hour chart, faults with the lineman's phone number, alerts, and a way to report a problem.
- **Operator**: edits the schedule on a 24-hour grid, logs faults, approves permits, manages a balance of owed supply minutes, and publishes changes in one step. Every action is recorded under the operator's name.
- **Lineman**: reports faults, asks for permits, and confirms finished work with a personal PIN.

## Try it

Farmer app: open https://agrogrid.vercel.app and complete the three setup steps (language, area, feeders to follow).

Staff app: open `/staff`, pick a substation and press **Open as operator** or **Open as lineman** in the Demo block. No PIN is needed. Everything done that way is still recorded under that demo person's name.

To sign in with a PIN instead, use these demo credentials:

| Person | Role | PIN |
|---|---|---|
| Ravi Sharma | Operator | 1234 |
| Linemen (listed on the sign-in page, in order) | Lineman | 1111, 2222, 3333, 4444 |

A 3-minute path through the whole system is in [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md).

## Backend

The app runs with or without a database:

- **With MongoDB** (set `MONGODB_URI`): one shared copy per substation on MongoDB Atlas. The farmer, lineman and operator can be on different devices. PINs are hashed on the server and staff get a signed httpOnly session cookie. Only the signed-in operator can change a substation; lineman actions and publishing run on the server.
- **Without it**: everything stays in the browser, which is handy for development and tests.

Environment variables (put them in `.env.local` locally and in Vercel project settings; never commit them):

| Name | Needed | What |
|---|---|---|
| `MONGODB_URI` | yes, for the backend | Atlas connection string |
| `SESSION_SECRET` | recommended | 32+ random characters for signing sessions. Without it, a key is derived from `MONGODB_URI`. |
| `MONGODB_DB` | no | Database name, default `agrogrid` |
| `NEXT_PUBLIC_CARTO_KEY` | no | CARTO map tiles |
| `DEMO_LOGIN` | no | Set to `off` to remove the one-tap demo sign in (for a real deployment) |

The first request seeds the database with the demo substations and staff.

## Deploy (Vercel Hobby, free)

1. In MongoDB Atlas: create the free cluster and a database user. Under Network Access allow `0.0.0.0/0` (Vercel has no fixed IP addresses).
2. Push this repo to GitHub, then import it in Vercel.
3. Add `MONGODB_URI` and `SESSION_SECRET` under Settings > Environment Variables, then deploy.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm run start
npx vitest --run   # 142 unit and property-based tests
npx tsc --noEmit -p . && npx eslint src
```

Optional: set `NEXT_PUBLIC_CARTO_KEY` for CARTO map tiles. Without it the map uses OpenStreetMap tiles.

## Demo data

Five demo substations: four around Ludhiana and **Sabhra 66 kV Substation** (Tarn Taran district; village Sabhra, also called Sabhron / Sobraon; PIN 143416, Harike 143412). The Sabhra substation is real; its 11 kV feeder names in the app (Sabhra Village, Harike Road, Beas Bundh, Patti Road) are demo names, because no public list of the real feeders was found. All linemen and phone numbers are made up.

All times use the village wall clock, India Standard Time (UTC+05:30).

## How it works

- Next.js (App Router), TypeScript strict, Tailwind CSS v4, Leaflet.
- Scheduling, compensation, capacity trimming, permits, balance and the draft are pure, deterministic functions in `src/lib` (no clock reads, no I/O), covered by unit and property-based tests (fast-check).
- Data is shared through the server when `MONGODB_URI` is set (see Backend). Server code is in `src/server` and `src/app/api`; it reuses the same pure functions from `src/lib`.
- The operator's changes wait in a draft on that computer. Farmers see only the published state.

## Built with Kiro

See [docs/KIRO_USAGE.md](docs/KIRO_USAGE.md). The `.kiro` folder holds the specs, steering files and hooks used to build this.

## Known limits

- PINs are demo credentials, and there is one shared demo database, so judges see each other's changes. The operator can clear the staff side under People.
- Farmer problem reports (with photos) stay on the farmer's device.
- Staff screens are English only.
- Setup supports one substation at a time.
- Rotation changes and balance adjustments by the operator apply immediately and are not part of the draft.

## License

MIT, see [LICENSE](LICENSE).
