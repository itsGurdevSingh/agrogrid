"use client";

import { useState } from "react";
import { ClockControl } from "@/components/operator/ClockControl";
import { ResetControl } from "@/components/operator/ResetControl";
import { Message, Section, TextField } from "@/components/staff/forms";
import { feederLabel, useStaff } from "@/components/staff/useStaff";
import { Button } from "@/components/ui/Button";
import { PageHeading } from "@/components/ui/Layout";
import { Pill } from "@/components/ui/Pill";
import type { StaffUser } from "@/lib/staff-auth";
import { resetOps } from "@/store/opsStore";
import { opResetPin } from "@/store/staffActions";

function PersonRow({ person, nowMs }: { person: StaffUser; nowMs: number }) {
  const { user, substationId, snapshot } = useStaff();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  return (
    <li className="flex min-w-0 flex-col gap-3 py-4">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="t-row break-words text-ink">{person.name}</span>
        <Pill tone="muted">{person.role === "OPERATOR" ? "Operator" : "Lineman"}</Pill>
      </div>
      {person.feederIds.length > 0 && (
        <p className="t-small break-words text-muted">Looks after {person.feederIds.map((id) => feederLabel(snapshot, id)).join(", ")}</p>
      )}
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (user === null) return;
          const r = opResetPin(substationId, user, person.id, pin, nowMs);
          if (r.ok) {
            setError(null);
            setDone("PIN changed. Tell the person their new PIN.");
            setPin("");
          } else {
            setDone(null);
            setError(r.error);
          }
        }}
      >
        <div className="w-40">
          <TextField label="New PIN" value={pin} onChange={(v) => setPin(v.replace(/\D/g, "").slice(0, 4))} type="password" inputMode="numeric" maxLength={4} />
        </div>
        <Button type="submit" variant="outline" disabled={pin.length !== 4}>
          Reset PIN
        </Button>
      </form>
      <Message error={error} done={done} />
    </li>
  );
}

/** People, PIN reset, and the demo tools (clock and reset). */
export function OperatorPeople() {
  const { ops, nowMs, substationId } = useStaff();
  const [confirming, setConfirming] = useState(false);
  if (nowMs === null) {
    return (
      <p role="status" className="t-small text-muted">
        Loading...
      </p>
    );
  }
  return (
    <>
      <PageHeading eyebrow="OPERATOR" title="People" subtitle="The operator can reset any PIN. Resetting also clears a lock-out." />
      <Section title="Staff of this substation">
        <ul className="flex flex-col divide-y divide-line">
          {ops.users.map((p) => (
            <PersonRow key={p.id} person={p} nowMs={nowMs} />
          ))}
        </ul>
      </Section>
      <Section title="Demo clock" hint="Move the clock to see the farmer screens at another time.">
        <ClockControl />
      </Section>
      <Section title="Demo data" hint="Restores the seed feeders, and clears permits, supply changes, the balance and the registry.">
        <ResetControl />
        {confirming ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="t-small text-ink">Clear all staff data and PINs?</span>
            <Button
              onClick={() => {
                resetOps(substationId);
                setConfirming(false);
              }}
            >
              Yes, clear
            </Button>
            <Button variant="outline" onClick={() => setConfirming(false)}>
              Keep
            </Button>
          </div>
        ) : (
          <Button variant="outline" className="w-fit" onClick={() => setConfirming(true)}>
            Clear staff data
          </Button>
        )}
      </Section>
    </>
  );
}
