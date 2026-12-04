
# AgroGrid: Product Context

AgroGrid is a rural agricultural power-feeder and tubewell shift tracker. It tells farmers when their village feeder has power so they can run tubewells during their assigned window, and what to do when an outage or fault interrupts it.

The core question a screen answers: status first, then time, then the next action. Schedules, contacts and feeder controls live in detail views.

## Domain Rules

### Feeders and shifts
- There are 4 village 11kV feeders. They share the day's power in 8-hour blocks:
  - Block A: 06:00-14:00
  - Block B: 14:00-22:00
  - Block C: 22:00-06:00 (crosses midnight)
- Each feeder holds at most one block at a time. Four feeders share three blocks; the fourth slot is the Reserve slot (no supply that day).
- Block assignments rotate periodically so every feeder gets day and night supply fairly over time. The Weekly schedule shows seven days by Block A, B, C and Reserve, and tags cells that have an open fault, a scheduled cut or permit work.

### Following feeders
- Farmers do not create or delete feeders. They follow and unfollow them. Following also turns that feeder's alerts on.
- There is no "main feeder": every followed feeder is equal.
- Following and unfollowing happen only in the Feeders area (My feeders, Find feeders and a feeder's page). Unfollowing asks for confirmation; following does not.
- Following a feeder turns its alerts on. Alert types (power, fault, make-up, schedule changes) are all on by default and can be switched off on the Alerts page. Fault alerts fire for live faults and for faults announced before a turn.

### Outages and compensation
- An outage during a feeder's assigned block creates an exact make-up compensation window equal to the lost power duration.
- Compensation windows must be computed precisely (to the minute) from outage start and end times.

### Planned cuts
- A planned cut has a defined start and end time and is shown as a **Scheduled cut** (announced by the central or top-level stations, for example load shedding) or **Permit work** (work near the lines or lanes, done under a permit taken by a lineman or the public).
- Planned cuts are separate from faults. A feeder inside a planned cut shows the cut status and a countdown to when power returns. A cut that starts later in the shift is marked on the timeline.
- Planned cuts do not create a make-up window unless the product owner says so.

### Faults
- A fault can be known during the feeder's turn (power should be on but is not) or before it (staff know of a fallen pole or repair under way). During the turn the feeder shows a live fault card. Before the turn the feeder shows its next turn plus a warning that power may be late, with the repair time when it is known.
- When a repair time is known, farmers are told power may start after that time plus a 30-minute grace period (FAULT_GRACE_MIN).
- An unknown fault has no end time, so the weekly chart keeps it on its own day. When staff find the cause they set a repair estimate (turning it into a Known fault); they can revise the estimate later, and followers get a schedule-change alert. The chart then marks every window up to the estimate plus the grace period.
- Staff (operators) have full control: log, upgrade, revise and resolve faults, and add or cancel planned cuts and permit work.
- Faults are labelled **Fault** (never "Power off") and have their own status filter option.
- Every fault is categorized as either **Known** or **Unknown**.
- Every fault shows the assigned lineman's contact information (name and phone number), with a Call action.
- Farmers can report a problem (feeder, problem type, optional place, start time and photo, and a description). Reports are stored on the device and listed in My reports as Submitted or Resolved.

### Farmer-facing UI
- Today shows one tab per followed feeder. A tab only chooses what Today shows (it never follows or unfollows). Feeders that have power now get a big card: a grid on desktop and a swipeable row on mobile. The other selected feeders sit in a Next power windows list. There is no status filter.
- Farmer screens are: Today, My feeders, Find feeders, Feeder detail, Weekly schedule, Faults and make-up, Fault details, Alerts, Report a problem, My reports, Contacts and help, Settings, and Setup (language, area, follow feeders).
- All farmer-facing screens must support an English / Punjabi (ਪੰਜਾਬੀ) language toggle. No user-visible string may be hardcoded outside the translation layer (`src/lib/translate.ts` and `src/lib/strings-mono.ts`).
- All farmer-facing screens must offer a high-contrast night theme built for outdoor night visibility, with strong contrast and touch targets of at least 44px. The default theme is Day.
- Status is shown as words plus a symbol, never by color alone.








## Staff side (operator and lineman)
Staff screens follow the same monochrome design system as the farmer UI. They are English only. Farmers only see what the operator has set.

### Roles (only two)
- **Operator:** full control. Sets the schedule, approves and revokes permits, logs and revises faults, manages the balance ledger and resets lineman PINs.
- **Lineman:** farmer features plus requesting permits, reporting faults and confirming finished work with a personal PIN.
- Every staff action is written to an append-only **registry** with the acting person's name, time, target, reason and any attachment.

### Permits
- Lifecycle: lineman requests -> operator approves (or rejects) -> work finishes and the lineman confirms with their PIN -> operator revokes (closes) the permit and power returns.
- If the lineman cannot confirm (phone problem), the operator may close the permit anyway. The operator must attach the application image or write a letter, and takes responsibility. This is recorded in the registry.
- A permit names the lane or feeders it affects. While approved it shows farmers a Permit work cut on those feeders.

### Schedule and balance (manual, never forced)
- A feeder's supply windows are the rotation blocks (A/B/C) as a default, plus operator edits: extra supply windows and removed windows. The operator may place a window anywhere in the day.
- Every edit and every fault changes the feeder's **balance** in minutes. Positive means the feeder is owed supply; negative means it received extra supply.
- A balance entry expires after the balance window (default 24 hours, operator can set 48 or more). Expired entries are written off but stay in history.
- Compensation is the operator's own decision. Metrics only help to decide; nothing is automatic.
- Outages no longer create make-up windows by themselves.

### Weekly chart
- The farmer and operator schedule is a 24-hour grid on the x-axis. Supply, extra supply, scheduled cut, permit work and fault each have their own area.
- Chart areas may use a chart-only palette (an exception to the no-color-on-surfaces rule). Every area also has a pattern and a legend label, so color is never the only signal. History is kept.

### Storage
- With `MONGODB_URI` set, the server (Next.js route handlers on Vercel, MongoDB Atlas free tier) holds the shared copy of every substation. Farmers read it without signing in; screens poll every 5 seconds.
- Staff sign in on the server (hashed PINs, signed httpOnly session cookie). Only the signed-in operator of a substation may write its state; lineman actions and publishing run on the server. The registry and publish history are append-only, and new entries must be in the writer's own name.
- The operator's draft stays on the operator's own computer until Publish.
- Without `MONGODB_URI` (local development, tests) the app runs on browser storage only, as before.
- Farmer problem reports (with photos) stay on the farmer's device.
