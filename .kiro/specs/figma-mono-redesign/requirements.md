# Requirements: AgroGrid Mono redesign (Figma v0.1)

## Introduction

The farmer-facing app is rebuilt to match the Figma file "kiro" (page "agrogrid", v0.1) as the source of truth. Desktop and mobile frames are matched closely, and layouts stay fluid between and beyond them, down to 320px. This spec supersedes the visual and navigation requirements of `agrogrid-mvp`; its domain rules (rotation, compensation, faults, bilingual strings) still apply.

## Requirements

### R1. Design system
1. The UI SHALL use the AgroGrid Mono tokens (page, panel, soft, line, ink, muted, hero) for Day and Night, with Day as the default.
2. The UI SHALL use Inter for English and Mukta Mahee for Punjabi, and the type scale from the design system frame.
3. Status SHALL be conveyed with words and a symbol, never color alone.
4. Icons SHALL be the Figma SVG paths.

### R2. Navigation
1. From 768px the app SHALL show a 216px nav rail (Home, Feeders, Faults, Settings, Contacts & help) and a top bar with breadcrumb, area chip and alerts bell.
2. Below 768px the app SHALL show a top bar and a bottom bar with Home, Feeders, Faults and Settings. Contacts & help SHALL be reachable from Settings.
3. The operator panel SHALL NOT appear in farmer navigation.

### R3. Screens
1. Today SHALL show the main feeder's live-power card (power on, make-up, power off, power cut, fault reported), the other followed feeders, an outage notice, and a power-status filter. When several followed feeders have power, it SHALL show them as current power windows.
2. My feeders SHALL list followed feeders and the rest of the substation, and offer Add feeder and a link to feeder alerts.
3. Find feeders SHALL offer search by village, PIN or transformer ID, a map view, a list view and Near me, and a path to follow a feeder.
4. Feeder detail SHALL show current power information, links to the weekly schedule and faults, and follow, unfollow and main-feeder controls with confirmations.
5. Weekly schedule SHALL show seven days by Block A, B, C and Reserve for a chosen substation, with one feeder highlighted and a details dialog.
6. Faults and make-up SHALL list open and resolved faults with Known or Unknown category, expected restoration, make-up window and the lineman's name, number and Call action. Fault details SHALL show one feeder's fault.
7. Alerts SHALL list updates from followed feeders and let the farmer mute each feeder.
8. Report a problem SHALL collect feeder, problem type, optional place, start time and photo, and a description, validate required fields, and save on the device. My reports SHALL list saved reports with Submitted or Resolved.
9. Contacts & help SHALL list the substation helpline and each feeder's lineman, and give outage guidance.
10. Settings SHALL provide language, appearance, time format, saved area, alerts summary and clearing local data.
11. Setup SHALL be three steps (language, area, follow feeders) with Skip.

### R4. Language and accessibility
1. Every visible string SHALL come from the translation layer in English and Punjabi.
2. Touch targets SHALL be at least 44x44px; dialogs SHALL trap focus and close on Escape.
3. No screen SHALL scroll horizontally from 320px.

### R5. Quality
1. View-model and schedule logic SHALL stay pure and have unit and property-based tests.
2. `npm run lint`, `tsc`, `vitest` and `next build` SHALL pass.

## Open questions for the product owner
- Setup allows several substations in Figma ("Choose one or more substations"); the app stores one active substation. Multi-substation following needs a data-model decision.
- Figma shows a "Scheduled cut" status (planned interruption inside a shift). The app has no planned-cut data, so Known faults with an ETA use the same layout labelled "Power cut".
- Figma shows an "In progress" report status and a Staff queue. Reports are device-local, so only Submitted and Resolved are produced.
- The Figma sample feeder windows (for example 06:15 to 14:00) are not 8-hour block aligned; the app uses the block rules.
