"use client";

import { useState, type FormEvent } from "react";
import { DateTimeField, Message, Section, TextField } from "@/components/staff/forms";
import { PermitSummary } from "@/components/staff/permit-ui";
import { feederLabel, useStaff } from "@/components/staff/useStaff";
import { Button } from "@/components/ui/Button";
import { PageHeading } from "@/components/ui/Layout";
import type { Permit } from "@/lib/permits";
import { confirmWork, requestPermit, withdrawPermit } from "@/store/staffApi";

const HOUR = 3_600_000;

function RequestForm({ nowMs }: { nowMs: number }) {
  const { user, substationId, snapshot } = useStaff();
  const ids = Object.keys(snapshot.state.feeders);
  const [feederIds, setFeederIds] = useState<string[]>(user?.feederIds ?? []);
  const [lane, setLane] = useState("");
  const [reason, setReason] = useState("");
  const [startMs, setStartMs] = useState(Math.ceil((nowMs + HOUR) / HOUR) * HOUR);
  const [endMs, setEndMs] = useState(Math.ceil((nowMs + HOUR) / HOUR) * HOUR + 2 * HOUR);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (user === null || busy) return;
    setBusy(true);
    const r = await requestPermit(substationId, user, { feederIds, lane, reason, startMs, endMs }, nowMs);
    if (r.ok) {
      setError(null);
      setDone("Request sent. The operator will approve or reject it.");
      setLane("");
      setReason("");
    } else {
      setDone(null);
      setError(r.error);
    }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="t-control mb-1 text-ink">Feeders affected</legend>
        <div className="flex flex-wrap gap-2">
          {ids.map((id) => {
            const on = feederIds.includes(id);
            return (
              <button
                key={id}
                type="button"
                aria-pressed={on}
                onClick={() => setFeederIds(on ? feederIds.filter((f) => f !== id) : [...feederIds, id])}
                className={`t-control min-h-11 rounded-lg border px-3 text-ink ${on ? "border-ink bg-soft" : "border-line bg-panel"}`}
              >
                {on ? "\u2713 " : ""}
                {feederLabel(snapshot, id)}
              </button>
            );
          })}
        </div>
      </fieldset>
      <TextField label="Lane or place of the work" value={lane} onChange={setLane} placeholder="For example: canal road, near the school" />
      <TextField label="Reason" value={reason} onChange={setReason} placeholder="For example: moving a pole" />
      <div className="grid gap-4 md:grid-cols-2">
        <DateTimeField label="Work starts" valueMs={startMs} onChange={setStartMs} />
        <DateTimeField label="Work ends" valueMs={endMs} onChange={setEndMs} />
      </div>
      <Message error={error} done={done} />
      <Button type="submit" className="w-full md:w-fit" disabled={busy}>
        {busy ? "Sending..." : "Send request"}
      </Button>
    </form>
  );
}

function PermitActions({ permit, nowMs }: { permit: Permit; nowMs: number }) {
  const { user, substationId } = useStaff();
  const [pin, setPin] = useState("");
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (user === null) return null;
  const canCancel = permit.status === "REQUESTED" || (permit.status === "APPROVED" && nowMs < permit.startMs);

  return (
    <div className="flex flex-col gap-3">
      {permit.status === "APPROVED" && nowMs >= permit.startMs && (
        asking ? (
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await confirmWork(substationId, user, permit.id, pin, nowMs);
              if (r.ok) {
                setAsking(false);
                setError(null);
              } else {
                setError(r.error);
              }
              setPin("");
            }}
          >
            <div className="w-40">
              <TextField label="Your PIN" value={pin} onChange={(v) => setPin(v.replace(/\D/g, "").slice(0, 4))} type="password" inputMode="numeric" maxLength={4} hint="Confirms the work is finished." />
            </div>
            <Button type="submit" disabled={pin.length !== 4}>
              Confirm finished
            </Button>
            <Button variant="outline" onClick={() => setAsking(false)}>
              Back
            </Button>
          </form>
        ) : (
          <Button className="w-fit" onClick={() => setAsking(true)}>
            Work finished
          </Button>
        )
      )}
      {permit.status === "WORK_DONE" && <p className="t-small text-muted">You confirmed. The operator will revoke the permit and power returns.</p>}
      {canCancel && (
        <Button
          variant="outline"
          className="w-fit"
          onClick={async () => {
            const r = await withdrawPermit(substationId, user, permit.id, nowMs);
            setError(r.ok ? null : r.error);
          }}
        >
          Cancel request
        </Button>
      )}
      <Message error={error} />
    </div>
  );
}

/** Lineman permits: request work, confirm it is finished with a PIN, cancel before it starts. */
export function LinemanPermits() {
  const { user, snapshot, ops, nowMs, fmt } = useStaff();
  if (user === null || nowMs === null) {
    return (
      <p role="status" className="t-small text-muted">
        Loading...
      </p>
    );
  }
  const mine = ops.permits.filter((p) => p.requestedBy.id === user.id).slice().reverse();
  return (
    <>
      <PageHeading eyebrow="LINEMAN" title="Permits" subtitle="Ask the operator for a permit before work near the lines. Confirm with your PIN when the work is finished." />
      <Section title="Request a permit">
        <RequestForm nowMs={nowMs} />
      </Section>
      <Section title="Your permits">
        {mine.length === 0 ? (
          <p className="t-small text-muted">You have not requested any permit yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {mine.map((p) => (
              <li key={p.id} className="flex min-w-0 flex-col gap-3 py-4">
                <PermitSummary permit={p} snapshot={snapshot} fmt={fmt} nowMs={nowMs} />
                <PermitActions permit={p} nowMs={nowMs} />
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
