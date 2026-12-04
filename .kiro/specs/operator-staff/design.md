# Operator and staff side

Locked with the owner. See `.kiro/steering/product.md` ("Staff side") for the rules.

## Scope of the first implementation
1. Pure logic with tests: interval algebra, supply edits, permit state machine, balance ledger, registry, chart segments.
2. Browser store for staff data (users and PINs, session, permits, edits, ledger, registry, settings).
3. Staff shell and sign in (name + PIN). Operator pages: Overview, Schedule, Faults, Permits, Balance, Registry, People, Demo tools. Lineman pages: Overview, Permits.
4. Farmer weekly schedule on a 24-hour grid; farmer views honour supply edits and approved permits.

## Open for later
- Backend swap for the browser store, real authentication, push delivery of alerts.
- Multi-substation setup.

## Tasks
- [x] Pure logic with tests: interval algebra, supply plan, permits, balance ledger, registry, day chart (`src/lib/__tests__/staff-logic.test.ts`).
- [x] Browser store for staff data and session (`src/store/opsStore.ts`, `src/store/staffActions.ts`).
- [x] Staff sign in (`/staff`), operator pages (`/operator`, schedule, faults, permits, balance, registry, people) and lineman pages (`/lineman`, permits).
- [x] Farmer weekly schedule on a 24-hour grid; farmer views honour supply edits and approved permits; chart-only palette in `globals.css`.
- [x] Faults no longer create make-up windows by themselves.
- [ ] Backend swap, real authentication, push alerts, multi-substation setup.

## Schedule editor (second pass)
- All operator changes (supply, faults, cuts, permit decisions) go to a draft kept on the operator's computer. Farmers see the published state until Publish.
- Grid: every feeder on a 24-hour axis (12 or 24 hour labels, zoom), one fill per feeder with its short name, now line, drag to move or resize (30 min, Shift 5 min), keyboard nudges, tools Select / Add supply / Fault / Permit / Scheduled cut.
- Capacity (default 1 feeder at a time, operator can change it): growing a window trims the next upcoming section of other feeders in that direction. Publishing is blocked while the load passes capacity.
- Balance: live and draft values side by side. Publishing writes a history record and the balance entries.
- Linemen send fault reports; the operator adds them to the draft. Rotation changes and balance adjustments apply at once.
- Not yet: editing the 8-hour block template itself (blocks are changed per day).
