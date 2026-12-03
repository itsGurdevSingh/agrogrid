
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
- Block assignments rotate periodically so every feeder gets day and night supply fairly over time. The Weekly schedule shows seven days by Block A, B, C and Reserve.

### Following feeders
- Farmers do not create or delete feeders. They follow and unfollow them. Following also turns that feeder's alerts on.
- A farmer has one main feeder, which Today shows first. It defaults to the first followed feeder.
- Unfollowing always asks for confirmation; following does not.

### Outages and compensation
- An outage during a feeder's assigned block creates an exact make-up compensation window equal to the lost power duration.
- Compensation windows must be computed precisely (to the minute) from outage start and end times.

### Planned cuts
- A planned cut has a defined start and end time and is shown as a **Scheduled cut** (announced by the central or top-level stations, for example load shedding) or **Permit work** (work near the lines or lanes, done under a permit taken by a lineman or the public).
- Planned cuts are separate from faults. A feeder inside a planned cut shows the cut status and a countdown to when power returns. A cut that starts later in the shift is marked on the timeline.
- Planned cuts do not create a make-up window unless the product owner says so.

### Faults
- A fault is only known while the feeder is working (its supply turn or a make-up window): power has to be on to see that it is not coming through. Outside its turn a feeder is shown as off, with a note that a fault is still open; the fault shows again when its next turn starts. Faults cannot be logged for a time outside the feeder's turn.
- Faults are labelled **Fault** (never "Power off") and have their own status filter option.
- Every fault is categorized as either **Known** or **Unknown**.
- Every fault shows the assigned lineman's contact information (name and phone number), with a Call action.
- Farmers can report a problem (feeder, problem type, optional place, start time and photo, and a description). Reports are stored on the device and listed in My reports as Submitted or Resolved.

### Farmer-facing UI
- Farmer screens are: Today, My feeders, Find feeders, Feeder detail, Weekly schedule, Faults and make-up, Fault details, Alerts, Report a problem, My reports, Contacts and help, Settings, and Setup (language, area, follow feeders).
- All farmer-facing screens must support an English / Punjabi (ਪੰਜਾਬੀ) language toggle. No user-visible string may be hardcoded outside the translation layer (`src/lib/translate.ts` and `src/lib/strings-mono.ts`).
- All farmer-facing screens must offer a high-contrast night theme built for outdoor night visibility, with strong contrast and touch targets of at least 44px. The default theme is Day.
- Status is shown as words plus a symbol, never by color alone.


