# Implementation Plan: AgroGrid Mono redesign

## Tasks

- [x] 1. Read the Figma file and capture tokens (design system frame, variables, night frame)
- [x] 2. Foundation: tokens, fonts, type utilities, icons, UI primitives, sheet
- [x] 3. Shell: nav rail, top bar, bottom bar, area chip, alerts bell
- [x] 4. Pure view models with tests (`feeder-view`, `weekly`, formatters, photo validation)
- [x] 5. Today (all power phases, filter, current windows, outage notice)
- [x] 6. My feeders, Find feeders (map, list, near me), Feeder detail with follow, unfollow and main feeder
- [x] 7. Weekly schedule
- [x] 8. Faults and make-up, Fault details, Alerts with per-feeder mute
- [x] 9. Report a problem and My reports
- [x] 10. Contacts & help and Settings (including clear data)
- [x] 11. Setup (language, area, follow feeders)
- [x] 12. Remove old screens and components; redirect `/map`; run lint, tests and build
- [x] 13. Update steering (`tech.md`, `product.md`)
- [x] 14. Today v0.2: single column, My feeders selector, current and next power windows, mobile status filter (frames 14:399, 14:213)
- [x] 15. Power status dropdown, unfollow confirmation, planned cuts (scheduled cut and permit work) on Today, feeder detail and Faults
- [x] 16. Faults known before the turn (fault ahead), repair grace period, alert type preferences, fault and cut tags on the weekly chart
- [x] 17. Today v0.3: no main feeder, no filter, view-only tabs for followed feeders, live cards as a grid (desktop) or swipe row (mobile)
- [ ] 18. Operator panel (full control, planned cuts and permit work for the rest of the week): add and cancel planned cuts and permit work, revise a fault estimate (store functions schedulePlannedCut, cancelPlannedCut, updateFaultEstimate, upgradeFaultToKnown exist)
- [ ] 19. Restyle the Operator panel and add the Staff queue frames (`Staff reports`, `Staff` dialogs)
- [ ] 20. Resolve open questions (multi-substation setup, scheduled cuts, report "In progress")
- [ ] 21. Visual QA against Figma at 320, 390, 768, 1024 and 1280px in both themes and both languages
- [ ] 22. Prune unused translation keys and the old icon set once the Operator panel is restyled






- [x] Feeders list shows all feeders in one row design with direct Follow / Following buttons; Settings > Change area is a one-step screen at /settings/area (setup is first run only).
