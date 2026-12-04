"use client";

import { useState, type FormEvent } from "react";
import { DemoClockPanel, DemoResetPanel } from "@/components/staff/DemoPanels";
import { Message, Section, TextField } from "@/components/staff/forms";
import { feederLabel, useStaff } from "@/components/staff/useStaff";
import { Button } from "@/components/ui/Button";
import { PageHeading } from "@/components/ui/Layout";
import { Pill } from "@/components/ui/Pill";
import type { StaffUser } from "@/lib/staff-auth";
import { clearStaffData, resetPin } from "@/store/staffApi";

/** One person: role, feeders, lock state, and a PIN reset that opens on the card. */
function PersonCard({ person, nowMs }: { person: StaffUser; nowMs: number }) {
  const { user, substationId, snapshot } = useStaff();
  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const locked = person.gate.lockedUntilMs !== null && person.gate.lockedUntilMs > nowMs;
  const isMe = user?.id === person.id;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (user === null || busy) return;
    if (!/^\d{4}$/.test(pin)) return setError("A PIN is exactly 4 digits");
    setBusy(true);
    const r = await resetPin(substationId, user, person.id, pin, nowMs);
    setBusy(false);
    if (r.ok) {
      setError(null);
      setPin("");
      setOpen(false);
    } else setError(r.error);
  };

  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-xl border border-line bg-panel p-4 md:p-5">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <h3 className="t-row min-w-0 break-words text-ink">{person.name}</h3>
        <Pill tone="muted">{person.role === "OPERATOR" ? "Operator" : "Lineman"}</Pill>
        {isMe && <Pill>You</Pill>}
        {locked && <Pill>Locked for a moment</Pill>}
      </div>
      <p className="t-small break-words text-muted">
        {person.feederIds.length > 0 ? `Looks after ${person.feederIds.map((id) => feederLabel(snapshot, id)).join(", ")}` : "Runs the substation"}
      </p>
      {open ? (
        <form onSubmit={submit} className="rise-in flex flex-col gap-3 rounded-[10px] bg-soft p-3.5">
          <TextField
            label={`New PIN for ${person.name}`}
            value={pin}
            onChange={(v) => setPin(v.replace(/\D/g, "").slice(0, 4))}
            type="password"
            inputMode="numeric"
            maxLength={4}
            hint="4 digits. Tell the person their new PIN. This also ends a lock-out."
          />
          <Message error={error} />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={pin.length !== 4} loading={busy} loadingText="Saving...">
              Save PIN
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setOpen(false);
                setPin("");
                setError(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <Button variant="outline" className="w-fit" onClick={() => setOpen(true)}>
          Reset PIN
        </Button>
      )}
    </li>
  );
}

function ClearStaffPanel() {
  const { substationId } = useStaff();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  return confirming ? (
    <div className="rise-in flex flex-col gap-3 rounded-[10px] bg-soft p-3.5">
      <p className="t-row text-ink">Clear the staff side?</p>
      <p className="t-small text-muted">Permits, supply changes, the balance, the registry and all PINs go back to the demo start.</p>
      <div className="flex flex-wrap gap-2">
        <Button
          loading={busy}
          loadingText="Clearing..."
          onClick={async () => {
            setBusy(true);
            await clearStaffData(substationId);
            setBusy(false);
            setConfirming(false);
          }}
        >
          Yes, clear
        </Button>
        <Button variant="outline" onClick={() => setConfirming(false)}>
          Cancel
        </Button>
      </div>
    </div>
  ) : (
    <Button variant="outline" className="w-fit" onClick={() => setConfirming(true)}>
      Clear staff data
    </Button>
  );
}

/** People and the demo tools. */
export function OperatorPeople() {
  const { ops, nowMs } = useStaff();
  if (nowMs === null) {
    return (
      <p role="status" className="t-small text-muted">
        Loading...
      </p>
    );
  }
  return (
    <>
      <PageHeading eyebrow="OPERATOR" title="People" subtitle="Everyone who signs in at this substation. You can reset any PIN." />
      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_420px] xl:items-start">
        <ul className="grid min-w-0 gap-4 lg:grid-cols-2">
          {ops.users.map((p) => (
            <PersonCard key={p.id} person={p} nowMs={nowMs} />
          ))}
        </ul>
        <aside className="flex min-w-0 flex-col gap-6">
          <Section title="Demo clock" hint="Move the clock to show the farmer screens at another time of day.">
            <DemoClockPanel />
          </Section>
          <Section title="Demo data" hint="Use these before a demo or recording.">
            <div className="flex flex-col gap-3">
              <DemoResetPanel />
              <ClearStaffPanel />
            </div>
          </Section>
        </aside>
      </div>
    </>
  );
}
