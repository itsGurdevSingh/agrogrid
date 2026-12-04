"use client";

import { useState, type FormEvent } from "react";
import { Message, QuickTimeField, Section, TextField } from "@/components/staff/forms";
import { PermitSummary } from "@/components/staff/permit-ui";
import { feederLabel, useStaff } from "@/components/staff/useStaff";
import { Button } from "@/components/ui/Button";
import { PageHeading } from "@/components/ui/Layout";
import type { Permit } from "@/lib/permits";
import { confirmWork, requestPermit, withdrawPermit } from "@/store/staffApi";

const HOUR = 3_600_000;

const START_PRESETS = [
  { label: "In 30 min", minutes: 30 },
  { label: "In 1 h", minutes: 60 },
  { label: "In 2 h", minutes: 120 },
] as const;

const LENGTH_PRESETS = [
  { label: "1 h", minutes: 60 },
  { label: "2 h", minutes: 120 },
  { label: "4 h", minutes: 240 },
  { label: "8 h", minutes: 480 },
] as const;

function RequestForm({ nowMs }: { nowMs: number }) {
  const { user, substationId, snapshot, fmt } = useStaff();
  const ids = Object.keys(snapshot.state.feeders);
  // Presets count from when the form opened (whole minutes), so they do not drift.
  const [baseMs] = useState(() => Math.floor(nowMs / 60_000) * 60_000);
  const [feederIds, setFeederIds] = useState<string[]>(user?.feederIds ?? []);
  const [lane, setLane] = useState("");
  const [reason, setReason] = useState("");
  const [startMs, setStartMs] = useState(baseMs + HOUR);
  const [endMs, setEndMs] = useState(baseMs + 3 * HOUR);
  const [error, setError] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (user === null || busy) return;
    if (feederIds.length === 0) return setError("Choose at least one feeder");
    if (lane.trim() === "" || reason.trim() === "") return setError("Write the place and the reason of the work");
    setBusy(true);
    const r = await requestPermit(substationId, user, { feederIds, lane, reason, startMs, endMs }, nowMs);
    if (r.ok) {
      setError(null);
      setLane("");
      setReason("");
    } else {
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
                className={`t-control min-h-11 rounded-[10px] border px-3 ${on ? "border-ink bg-ink text-on-ink" : "border-line bg-panel text-ink hover:border-ink"}`}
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
      <QuickTimeField
        label="Work starts"
        valueMs={startMs}
        onChange={(ms) => {
          // Keep the same length when the start moves.
          setEndMs((end) => (Number.isFinite(end) && Number.isFinite(startMs) ? end + (ms - startMs) : end));
          setStartMs(ms);
        }}
        baseMs={baseMs}
        presets={START_PRESETS}
        describe={(ms) => `${fmt.day(ms)}, ${fmt.time(ms)}`}
      />
      <QuickTimeField
        label="How long"
        valueMs={endMs}
        onChange={setEndMs}
        baseMs={startMs}
        presets={LENGTH_PRESETS}
        describe={(ms) => `Ends ${fmt.day(ms)}, ${fmt.time(ms)}`}
      />
      <Message error={error} />
      <Button type="submit" className="w-full" loading={busy} loadingText="Sending...">
        Send request
      </Button>
    </form>
  );
}

function PermitActions({ permit, nowMs }: { permit: Permit; nowMs: number }) {
  const { user, substationId } = useStaff();
  const [pin, setPin] = useState("");
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"none" | "confirm" | "cancel">("none");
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
              if (busy !== "none") return;
              setBusy("confirm");
              const r = await confirmWork(substationId, user, permit.id, pin, nowMs);
              setBusy("none");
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
            <Button type="submit" disabled={pin.length !== 4} loading={busy === "confirm"} loadingText="Checking...">
              Confirm finished
            </Button>
            <Button variant="outline" onClick={() => setAsking(false)}>
              Back
            </Button>
          </form>
        ) : (
          <Button className="w-fit" onClick={() => setAsking(true)}>
            Work is finished
          </Button>
        )
      )}
      {permit.status === "WORK_DONE" && <p className="t-small text-muted">You confirmed. The operator will revoke the permit and power returns.</p>}
      {canCancel && (
        <Button
          variant="outline"
          className="w-fit"
          loading={busy === "cancel"}
          loadingText="Withdrawing..."
          onClick={async () => {
            if (busy !== "none") return;
            setBusy("cancel");
            const r = await withdrawPermit(substationId, user, permit.id, nowMs);
            setBusy("none");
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
      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
        <section aria-labelledby="mine" className="flex min-w-0 flex-col gap-3 lg:col-start-1 lg:row-start-1">
          <h2 id="mine" className="t-section text-ink">
            Your permits {mine.length > 0 ? `(${mine.length})` : ""}
          </h2>
          {mine.length === 0 ? (
            <p className="t-small rounded-xl border border-line bg-panel p-4 text-muted md:p-5">You have not asked for a permit yet. Use the form to ask the operator.</p>
          ) : (
            <ul className="grid min-w-0 gap-4 xl:grid-cols-2">
              {mine.map((p) => (
                <li key={p.id} className="flex min-w-0 flex-col gap-3 rounded-xl border border-line bg-panel p-4 md:p-5">
                  <PermitSummary permit={p} snapshot={snapshot} fmt={fmt} nowMs={nowMs} />
                  <PermitActions permit={p} nowMs={nowMs} />
                </li>
              ))}
            </ul>
          )}
        </section>
        <aside className="lg:sticky lg:top-6 lg:col-start-2 lg:row-start-1">
          <Section title="Ask for a permit" hint="The operator approves it. Farmers see Permit work on these feeders.">
            <RequestForm nowMs={nowMs} />
          </Section>
        </aside>
      </div>
    </>
  );
}
