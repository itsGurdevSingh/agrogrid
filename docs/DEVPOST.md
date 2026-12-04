# Devpost submission text

Copy each block into the matching field. Only the YouTube link and the student details are left to add.

---

## Project name

AgroGrid

## Elevator pitch (short tagline)

Tells farmers in rural Punjab when their village feeder has power, why it is off, and when the lost hours come back.

## Category

Frankenstein

## Bonus prizes

- Best Student Project: Frankenstein (add LinkedIn, student email, year and degree, school name)
- Best Demo (automatic)
- Bonus Blog Prize / Social Blitz: only if you publish them before the deadline, then add the URLs
- Best Ghost of Kiroween Past: only if you registered for Kiroween 2025

## Links

- Live app: https://agrogrid.vercel.app
- Code: https://github.com/itsGurdevSingh/agrogrid
- Video: [YouTube link]

---

## About the project

### Inspiration

One evening my uncle asked me when the power was coming. The only source we had was our substation's Telegram group, where staff sometimes post a voice note about the turn and often post nothing. I had no answer for him.

My father is a farmer, and we live among the fields. Tubewells in Punjab run on feeder shifts that rotate: sometimes in the day, sometimes at 2 a.m. A fault can cut a shift short, or the turn can change without notice. Farmers wait at the switch, lose sleep, miss family functions, or keep calling a substation that cannot answer everyone. That is a real problem for real people I know, so that is what I built for.

### What it does

AgroGrid stitches three worlds into one app: the substation, the lineman on the pole, and the farmer at the switch.

**Farmers** (English and Punjabi, high-contrast night mode, large touch targets)
- Pick a language, find their substation by location or PIN code, and follow their feeders.
- See at a glance: is my feeder live, how long it stays on, and when the next power comes.
- Every outage has a reason: fault (known or unknown), scheduled cut, or permit work, with the assigned lineman's name and phone number.
- A weekly 24-hour chart shows supply, cuts, faults, permit work and extra supply.
- Lost hours come back as an exact make-up window, computed to the minute.

**Substation operator**
- Plans the day on a 24-hour grid: three 8-hour blocks shared across four feeders, rotated so every village gets daytime power fairly.
- Logs faults, approves lineman permits, and keeps a balance of owed supply minutes.
- Every change waits in a draft. The operator reviews it feeder by feeder and publishes in one tap. Farmers only see published changes.

**Lineman**
- Asks for a permit to shut a feeder before working on the line, and confirms it with a personal PIN.
- Reports faults and confirms finished work.

Every action is recorded with a name and a time, in an append-only history.

### How we built it

- Next.js App Router, TypeScript (strict), Tailwind CSS v4 with a monochrome design system.
- MongoDB Atlas behind Next.js route handlers, deployed on Vercel. PINs are hashed with scrypt; staff sessions use a signed httpOnly cookie.
- Leaflet maps with CARTO or OpenStreetMap tiles.
- The schedule, rotation, compensation, permit, balance and draft logic are pure, deterministic functions with no clock reads or I/O, covered by 142 unit and property-based tests (Vitest and fast-check). The 22:00-06:00 block that crosses midnight is handled explicitly.
- Built entirely with Kiro (see below).

### Challenges we ran into

- Time. Shifts cross midnight, outages split windows, and compensation must be exact to the minute. Keeping all of that in pure functions made it testable.
- Time zones. The app first used UTC, which put Indian shifts at the wrong hours. Everything now runs on India Standard Time.
- Real data. Sabhra 66 kV Substation (Tarn Taran) is real, but no public list of its feeders exists, so feeder names, linemen and phone numbers are demo data.
- Making one app work for a farmer outdoors at night and for an operator at a desk.

### Accomplishments that we're proud of

- A complete product for three roles, live on the web, in two languages.
- An operator workflow with draft and publish, so nothing reaches farmers by accident.
- Lineman safety permits with PIN confirmation, on record.

### What we learned

Writing the rule down first (in specs and steering) and then building against it kept a large app consistent. Pure functions plus property-based tests gave confidence in the time math that hand-written examples alone would not.

### What's next for AgroGrid

- Real authentication instead of demo PINs.
- SMS or WhatsApp alerts for farmers without a smartphone.
- A pilot with a real substation, using its real feeder list.
- Letting the operator edit the block template.

### Pre-existing code

Started from the `create-next-app` starter. Uses the open-source libraries listed in `package.json`. Everything else was built during the submission period.

---

## Built with

kiro, next.js, react, typescript, tailwindcss, mongodb-atlas, vercel, leaflet, openstreetmap, carto, vitest, fast-check, figma, playwright

---

## How Kiro was used

**Kiro apps.** All development ran in the Kiro CLI on Windows (PowerShell). The agent read the repo, wrote code, ran the type checker, linter, tests and production builds, and drove a browser to check screens. We used only the Kiro CLI, not the IDE, Web or Crew. We found the real problem late and built AgroGrid in about 2-3 days; with Kiro we still shipped every essential feature for all three roles, a backend and a live deployment.

**Spec-driven development.** Three specs in `.kiro/specs`: `agrogrid-mvp` (requirements, design and tasks for the feeder and shift tracker), `figma-mono-redesign` (rebuilding the farmer UI from a Figma file, screen by screen) and `operator-staff` (locked decisions for roles, permits, balance, capacity, draft and publish). Each round started by writing the rule down, for example "balance entries expire after 24 hours", then building and testing against it. When a rule changed, the spec changed first. Compared to vibe coding, later screens stayed consistent with earlier ones, and requirements did not drift.

**Steering.** `.kiro/steering` has `product.md` (domain rules: feeders, blocks, outages, faults, Punjabi toggle, night mode), `tech.md` (stack, monochrome design tokens, accessibility and overflow rules, and the rule that schedule math must be pure functions), `git.md` (Conventional Commits, always stage `.kiro`) and `freeze.md` (a feature freeze for the final week: only fixes, polish, tests and docs). The biggest effect came from `tech.md`: the token rule and the pure-function rule are also enforced by tests, so the agent could not drift from them. `freeze.md` stopped scope creep near the deadline.

**Agent hooks.** `.kiro/hooks` has a git checkpoint hook (commits after each finished spec task) and a typecheck-on-save hook (runs the TypeScript compiler on every `.ts`/`.tsx` save). Both are shell commands, so they are fast and cost no credits.

**MCP.** The Figma MCP server read the design file (frames, tokens, fonts, icons), so the farmer UI was rebuilt against the real design instead of screenshots. The Playwright MCP server recorded the demo video against the live site, with cursor, action callouts and chapter cards, in one scripted run.

**Property-based testing.** fast-check covers time intervals, supply edits, the permit state machine, the balance ledger, the registry, capacity trimming and the operator draft. Example properties: "after trimming, the load never passes capacity", "suggested transfers never exceed what is owed or held", and "applying a draft never changes the published state". The tests run after every change, so a regression in the time math shows up at once. Bugs the tests could not see, such as the app first using UTC instead of India Standard Time and a lost Punjabi label, were caught by Kiro checking the real screens in a browser, then fixed and retested.

**Custom agents and powers.** None. We used the default Kiro CLI agent with specs, steering, hooks and MCP servers.

---

## Testing instructions (private field)

Farmer app: open https://agrogrid.vercel.app and complete the three setup steps (language, area, feeders). Choose "Sabhra 66 kV Substation" or allow location.

Staff app: open https://agrogrid.vercel.app/staff, choose a substation and press "Open as operator" or "Open as lineman" in the DEMO block. No PIN needed.

PIN sign-in: Operator Ravi Sharma, PIN 1234. Linemen (in the order shown on the sign-in page): 1111, 2222, 3333, 4444.

The database is shared, so judges may see each other's changes. The operator can restore demo data under People > Demo data.
