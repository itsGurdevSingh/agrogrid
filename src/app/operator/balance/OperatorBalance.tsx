"use client";

import { useState, type FormEvent } from "react";
import { balanceText } from "@/components/staff/chart-data";
import { DateTimeField, Message, Section, SegmentedField, TextField } from "@/components/staff/forms";
import { notify } from "@/store/feedbackStore";
import { feederLabel, useStaff } from "@/components/staff/useStaff";
import { Button } from "@/components/ui/Button";
import { PageHeading } from "@/components/ui/Layout";
import { Pill } from "@/components/ui/Pill";
import { balanceOf, entryState, nextExpiryMs, suggestTransfers, writtenOffMinutes } from "@/lib/balance";
import { totalMinutes } from "@/lib/intervals";
import { effectiveSupplySpans } from "@/lib/supply-plan";
import { opAdjustBalance, opSetBalanceWindow, opWaiveEntry } from "@/store/staffActions";
import { useDraftView } from "@/components/staff/useDraftView";

const HOUR = 3_600_000;
const MINUTE = 60_000;

function TransferForm({
  nowMs,
  initial,
}: {
  nowMs: number;
  initial: { from: string; to: string; minutes: number };
}) {
  const { snapshot, add, view } = useDraftView();
  const ids = Object.keys(snapshot.state.feeders);
  const options = ids.map((id) => ({ value: id, label: feederLabel(snapshot, id) }));
  const [from, setFrom] = useState(initial.from || (ids[0] ?? ""));
  const [to, setTo] = useState(initial.to || (ids[1] ?? ""));
  const [minutes, setMinutes] = useState(String(initial.minutes || 60));
  const [startMs, setStartMs] = useState(Math.ceil(nowMs / HOUR) * HOUR);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const m = Math.round(Number(minutes));
    if (!Number.isFinite(m) || m < 5) {
      setError("Enter at least 5 minutes");
      return;
    }
    const endMs = startMs + m * MINUTE;
    if (view === null) return;
    const has = totalMinutes(effectiveSupplySpans(from, snapshot.state.rotation, view.world.edits, startMs, endMs));
    if (has < m) {
      setError(`${feederLabel(snapshot, from)} only has ${has} minutes of power in that window. Pick a window inside its supply.`);
      return;
    }
    if (from === to) {
      setError("Choose two different feeders");
      return;
    }
    add({ kind: "RESHAPE", feederId: from, old: { startMs, endMs } });
    add({ kind: "RESHAPE", feederId: to, next: { startMs, endMs }, direction: "RIGHT" });
    setError(null);
    setDone("Open the Balance tab on the Schedule page to see the draft balance, then publish.");
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-2">
        <SegmentedField label="Takes supply from" value={from} onChange={setFrom} options={options} />
        <SegmentedField label="Gives it to" value={to} onChange={setTo} options={options} />
        <DateTimeField label="Starting at" valueMs={startMs} onChange={setStartMs} />
        <TextField label="Minutes" value={minutes} onChange={setMinutes} type="number" inputMode="numeric" />
      </div>
      <Message error={error} done={done} />
      <Button type="submit" className="w-full md:w-fit">
        Add compensation to draft
      </Button>
    </form>
  );
}

function Adjust({ nowMs }: { nowMs: number }) {
  const { user, substationId, snapshot } = useStaff();
  const ids = Object.keys(snapshot.state.feeders);
  const [feederId, setFeederId] = useState(ids[0] ?? "");
  const [minutes, setMinutes] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (user === null) return;
    const r = opAdjustBalance(substationId, user, { feederId, minutes: Number(minutes), reason }, nowMs);
    if (r.ok) {
      setError(null);
      setDone(null);
      notify("done", "Balance changed", { detail: "Recorded in the registry under your name." });
      setMinutes("");
      setReason("");
    } else {
      setDone(null);
      setError(r.error);
    }
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-2">
        <SegmentedField label="Feeder" value={feederId} onChange={setFeederId} options={ids.map((id) => ({ value: id, label: feederLabel(snapshot, id) }))} />
        <TextField label="Minutes" value={minutes} onChange={setMinutes} type="number" inputMode="numeric" hint="Positive: the feeder is owed supply. Negative: it received extra." />
      </div>
      <TextField label="Reason" value={reason} onChange={setReason} />
      <Message error={error} done={done} />
      <Button type="submit" variant="outline" className="w-full md:w-fit">
        Adjust balance
      </Button>
    </form>
  );
}

/** Balance ledger: what each feeder is owed or has received, with advice and manual compensation. */
export function OperatorBalance() {
  const { user, substationId, snapshot, ops, nowMs, fmt } = useStaff();
  const { view } = useDraftView();
  const [plan, setPlan] = useState<{ from: string; to: string; minutes: number; key: number } | null>(null);
  const [hours, setHours] = useState(String(ops.settings.balanceWindowHours));
  const [windowMsg, setWindowMsg] = useState<{ error?: string; done?: string }>({});
  const ids = Object.keys(snapshot.state.feeders);

  if (nowMs === null) {
    return (
      <p role="status" className="t-small text-muted">
        Loading...
      </p>
    );
  }
  const balances = Object.fromEntries(ids.map((id) => [id, balanceOf(ops.ledger, id, nowMs)]));
  const suggestions = suggestTransfers(balances);
  const history = ops.ledger.slice().reverse();

  return (
    <>
      <PageHeading
        eyebrow="OPERATOR"
        title="Balance"
        subtitle="Minutes of supply each feeder is owed (+) or has received extra (-). Compensation is always your decision. Unused balance expires and is written off."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
        {ids.map((id) => {
          const expiry = nextExpiryMs(ops.ledger, id, nowMs);
          const off = writtenOffMinutes(ops.ledger, id, nowMs);
          return (
            <div key={id} className="flex min-w-0 flex-col gap-1 rounded-xl border border-line bg-panel p-4 md:p-5">
              <span className="t-row break-words text-ink">{feederLabel(snapshot, id)}</span>
              <span className="text-[24px] leading-8 font-semibold tabular-nums text-ink">{balances[id] > 0 ? "+" : ""}{balances[id]} min</span>
              <span className="t-small text-muted">{balanceText(balances[id])}</span>
              {view !== null && balanceOf(view.world.ledger, id, nowMs) !== balances[id] && (
                <span className="t-small font-semibold tabular-nums text-ink">Draft: {balanceOf(view.world.ledger, id, nowMs)} min</span>
              )}
              <span className="t-small tabular-nums text-muted">{expiry === undefined ? "Nothing expiring" : `Next expiry ${fmt.dateTime(expiry)}`}</span>
              {off !== 0 && <span className="t-small tabular-nums text-muted">Written off so far: {off} min</span>}
            </div>
          );
        })}
      </div>

      <Section title="Advice" hint="Only a hint. Nothing happens unless you press the button.">
        {suggestions.length === 0 ? (
          <p className="t-small text-muted">No feeder is owed supply while another holds extra. Nothing to balance.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {suggestions.map((s) => (
              <li key={`${s.fromFeederId}-${s.toFeederId}`} className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 py-3">
                <p className="t-row min-w-0 flex-1 basis-56 break-words text-ink">
                  {feederLabel(snapshot, s.fromFeederId)} could give {s.minutes} min back to {feederLabel(snapshot, s.toFeederId)}
                </p>
                <Button variant="outline" className="!min-h-11 !px-3 !py-2" onClick={() => setPlan({ from: s.fromFeederId, to: s.toFeederId, minutes: s.minutes, key: Date.now() })}>
                  Plan it
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Compensate" hint="Moves a window of power from one feeder to another, in a time when the first one has supply.">
        <TransferForm key={plan?.key ?? 0} nowMs={nowMs} initial={plan ?? { from: "", to: "", minutes: 60 }} />
      </Section>

      <Section title="Balance window" hint={`Entries expire after this many hours (1 to 168). Now ${ops.settings.balanceWindowHours} hours.`}>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (user === null) return;
            const r = opSetBalanceWindow(substationId, user, Number(hours), nowMs);
            setWindowMsg(r.ok ? {} : { error: r.error });
            if (r.ok) notify("done", "Balance window saved", { detail: "It applies to new entries." });
          }}
        >
          <div className="w-32">
            <TextField label="Hours" value={hours} onChange={setHours} type="number" inputMode="numeric" />
          </div>
          <Button type="submit" variant="outline">
            Save
          </Button>
        </form>
        <Message {...(windowMsg.error === undefined ? {} : { error: windowMsg.error })} {...(windowMsg.done === undefined ? {} : { done: windowMsg.done })} />
      </Section>

      <Section title="Adjust by hand">
        <Adjust nowMs={nowMs} />
      </Section>

      <Section title="History" hint="Every entry stays here, also after it expires.">
        {history.length === 0 ? (
          <p className="t-small text-muted">No entries yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {history.map((e) => {
              const state = entryState(e, nowMs);
              return (
                <li key={e.id} className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 py-3">
                  <div className="flex min-w-0 flex-1 basis-56 flex-col gap-[3px]">
                    <span className="t-row break-words text-ink">
                      {feederLabel(snapshot, e.feederId)}: {e.minutes > 0 ? "+" : ""}
                      {e.minutes} min
                    </span>
                    <span className="t-small break-words tabular-nums text-muted">
                      {e.reason}. {fmt.dateTime(e.atMs)} by {e.byName}. Expires {fmt.dateTime(e.expiresAtMs)}.
                    </span>
                  </div>
                  <Pill tone="muted">{state === "OPEN" ? "Open" : state === "WAIVED" ? "Waived" : "Written off"}</Pill>
                  {state === "OPEN" && (
                    <Button
                      variant="outline"
                      className="!min-h-11 !px-3 !py-2"
                      onClick={() => {
                        if (user === null) return;
                        const r = opWaiveEntry(substationId, user, e.id, nowMs);
                        if (r.ok) notify("done", "Entry waived", { detail: `${feederLabel(snapshot, e.feederId)}, ${e.minutes} min` });
                        else notify("error", "Not waived", { detail: r.error });
                      }}
                    >
                      Waive
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Section>
    </>
  );
}
