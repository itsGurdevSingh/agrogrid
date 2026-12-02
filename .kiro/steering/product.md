---
inclusion: always
---

# AgroGrid: Product Context

AgroGrid is a rural agricultural power-feeder and tubewell shift tracker. It tells farmers when their village feeder has power so they can run tubewells during their assigned window, and what to do when an outage or fault interrupts it.

## Domain Rules

### Feeders and shifts
- There are 4 village 11kV feeders. They share the day's power in 8-hour blocks:
  - Block A: 06:00-14:00
  - Block B: 14:00-22:00
  - Block C: 22:00-06:00 (crosses midnight)
- Each feeder holds at most one block at a time. Four feeders share three blocks, so the exact allocation (for example, whether one feeder is idle or two share a block) is not yet defined.
- Block assignments rotate periodically so every feeder gets day and night supply fairly over time.

### Outages and compensation
- An outage during a feeder's assigned block creates an exact make-up compensation window equal to the lost power duration.
- Compensation windows must be computed precisely (to the minute) from outage start and end times.

### Faults
- Every fault is categorized as either **Known** or **Unknown**.
- Every fault shows the assigned lineman's contact information (name and phone number).

### Farmer-facing UI
- All farmer-facing screens must support an English / Punjabi (ਪੰਜਾਬੀ) language toggle. No user-visible string may be hardcoded outside the translation layer.
- All farmer-facing screens must offer a high-contrast dark mode built for outdoor night visibility: large text, strong contrast, large touch targets.