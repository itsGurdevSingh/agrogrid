
# AgroGrid: Feature Freeze (Kiro hackathon)

The functionality is locked. From now on, only these changes are allowed:
- Bug fixes and crashes.
- Accessibility, contrast, overflow and touch-target fixes.
- Wording fixes, including Punjabi translations.
- Tests, documentation, demo data and demo script.
- Small visual polish that does not change behavior.

Not allowed without the owner's explicit approval: new screens, new roles, new data models, backend or authentication work, changing the block template, or reworking the schedule engine.

Approved exception: the MongoDB backend (branch `backend`), requested by the owner.

Known and accepted for the demo:
- PINs are demo credentials (hashed on the server). Farmer problem reports stay on the farmer's device.
- Staff screens are English only.
- Rotation changes, balance adjustments and the balance window apply immediately and are not part of the operator draft.
- Setup supports one substation.
