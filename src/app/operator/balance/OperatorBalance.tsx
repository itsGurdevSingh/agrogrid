"use client";

import { useState, type FormEvent } from "react";
import { balanceText } from "@/components/staff/chart-data";
import { Message, QuickTimeField, Section, SegmentedField, TextField } from "@/components/staff/forms";
import { useDraftView } from "@/components/staff/useDraftView";
import { feederLabel, useStaff } from "@/components/staff/useStaff";
import { Button } from "@/components/ui/Button";
import { PageHeading } from "@/components/ui/Layout";
import { Pill } from "@/components/ui/Pill";
import { balanceOf, entryState, nextExpiryMs, suggestTransfers, writtenOffMinutes } from "@/lib/balance";
import { totalMinutes } from "@/lib/intervals";
import { effectiveSupplySpans } from "@/lib/supply-plan";
import { notify } from "@/store/feedbackStore";
import { opAdjustBalance, opSetBalanceWindow, opWaiveEntry } from "@/store/staffActions";

const MINUTE = 60_000;
const MINUTE_CHOICES = ["30", "60", "90", "120", "other"] as const;
type MinuteChoice = (typeof MINUTE_CHOICES)[number];
const minuteOptions = MINUTE_CHOICES.map((m) => ({ value: m, label: m === "other" ? "Other" : m }));

/** "Rampur Feeder" becomes "Rampur", so four feeders fit on one row of the side panel. */
const shortFeeder = (name: string): string => name.replace(/\s+Feeder$/i, "");

/** Minutes picked from presets, or typed when "Other" is chosen. */
function useMinutes(initial: number) {
  const preset = MINUTE_CHOICES.find((m) => m === String(initial));
  const [choice, setChoice] = useState<MinuteChoice>(preset ?? "other");
  const [typed, setTyped] = useState(preset === undefined ? String(initial) : "");
  const minutes = choice === "other" ? Math.round(Number(typed)) : Number(choice);
  const field = (
    <>
      <SegmentedField label="Minutes" value={choice} onChange={setChoice} options={minuteOptions} />
      {choice === "other" && <TextField label="Minutes" value={typed} onChange={(v) => setTyped(v.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" />}
    </>
  );
  return { minutes, field };
}

function TransferForm({ nowMs, initial }: { nowMs: number; initial: { from: string; to: string; minutes: number } }) {
  const { snapshot, add, view, fmt } = useDraftView();
  const ids = Object.keys(snapshot.state.feeders);
  const options = ids.map((id) => ({ value: id, label: shortFeeder(feederLabel(snapshot, id)) }));
  const [baseMs] = useState(() => Math.ceil(nowMs / (30 * MINUTE)) * 30 * MINUTE);
  const [from, setFrom] = useState(initial.from || (ids[0] ?? ""));
  const [to, setTo] = useState(initial.to || (ids[1] ?? ""));
  const { minutes, field } = useMinutes(initial.minutes || 60);
  const [startMs, setStartMs] = useState(baseMs);
  const [error, setError] = useState<string | null>(null);
  const endMs = startMs + minutes * MINUTE;
  const valid = Number.isFinite(minutes) && minutes >= 5;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (view === null) return;
    if (from === to) return setError("Choose two different feeders");
    if (!valid) return setError("Choose at least 5 minutes");
    const has = totalMinutes(effectiveSupplySpans(from, snapshot.state.rotation, view.world.edits, startMs, endMs));
    if (has < minutes) {
      return setError(`${feederLabel(snapshot, from)} has power for only ${has} of those minutes. Pick a time inside its supply.`);
    }
    add({ kind: "RESHAPE", feederId: from, old: { startMs, endMs } });
    add({ kind: "RESHAPE", feederId: to, next: { startMs, endMs }, direction: "RIGHT" });
    setError(null);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <SegmentedField
        label="Takes supply from"
        value={from}
        onChange={(v) => {
          setFrom(v);
          if (v === to) setTo(ids.find((id) => id !== v) ?? "");
        }}
        options={options}
      />
      <SegmentedField label="Gives it to" value={to} onChange={setTo} options={options.filter((o) => o.value !== from)} />
      {field}
      <QuickTimeField
        label="Starting"
        valueMs={startMs}
        onChange={setStartMs}
        baseMs={baseMs}
        presets={[
          { label: "Next :30", minutes: 0 },
          { label: "+1 h", minutes: 60 },
          { label: "+2 h", minutes: 120 },
        ]}
        describe={(ms) => `${fmt.day(ms)}, ${fmt.time(ms)}`}
      />
      {valid && from !== to && (
        <p className="t-small rounded-[10px] bg-soft px-3 py-2 tabular-nums text-ink">
          {shortFeeder(feederLabel(snapshot, from))} gives {minutes} min, {fmt.time(startMs)} to {fmt.time(endMs)}, to {shortFeeder(feederLabel(snapshot, to))}.
        </p>
      )}
      <Message error={error} />
      <Button type="submit" className="w-full">
        Add compensation to draft
      </Button>
    </form>
  );
}

function AdjustForm({ nowMs }: { nowMs: number }) {
  const { user, substationId, snapshot } = useStaff();
  const ids = Object.keys(snapshot.state.feeders);
  const [feederId, setFeederId] = useState(ids[0] ?? "");
  const [sign, setSign] = useState<"owed" | "extra">("owed");
  const { minutes, field } = useMinutes(30);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (user === null) return;
    if (!Number.isFinite(minutes) || minutes <= 0) return setError("Choose how many minutes");
    if (reason.trim() === "") return setError("Write why, for the registry");
    const r = opAdjustBalance(substationId, user, { feederId, minutes: sign === "owed" ? minutes : -minutes, reason }, nowMs);
    if (r.ok) {
      setError(null);
      setReason("");
      notify("done", "Balance changed", { detail: `${feederLabel(snapshot, feederId)}: ${sign === "owed" ? "+" : "-"}${minutes} min. Recorded under your name.` });
    } else setError(r.error);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <SegmentedField label="Feeder" value={feederId} onChange={setFeederId} options={ids.map((id) => ({ value: id, label: shortFeeder(feederLabel(snapshot, id)) }))} />
      <SegmentedField
        label="Change"
        value={sign}
        onChange={setSign}
        options={[
          { value: "owed", label: "Owed supply (+)" },
          { value: "extra", label: "Got extra (-)" },
        ]}
      />
      {field}
      <TextField label="Why" value={reason} onChange={setReason} placeholder="For example: voltage too low for tubewells" />
      <Message error={error} />
      <p className="t-small text-muted">Applies at once, not through the draft.</p>
      <Button type="submit" className="w-full">
        Change balance
      </Button>
    </form>
  );
}

const WINDOWS = ["24", "48", "72", "168"] as const;

function WindowForm({ nowMs }: { nowMs: number }) {
  const { user, substationId, ops } = useStaff();
  const current = String(ops.settings.balanceWindowHours);
  const [hours, setHours] = useState<string>(WINDOWS.includes(current as (typeof WINDOWS)[number]) ? current : "24");
  return (
    <div className="flex flex-col gap-5">
      <SegmentedField
        label="Unused balance expires after"
        value={hours}
        onChange={setHours}
        options={WINDOWS.map((h) => ({ value: h, label: h === "168" ? "1 week" : `${h} h` }))}
        hint={`Now ${ops.settings.balanceWindowHours} hours. Expired minutes are written off but stay in the history.`}
      />
      <Button
        className="w-full"
        disabled={hours === current}
        onClick={() => {
          if (user === null) return;
          const r = opSetBalanceWindow(substationId, user, Number(hours), nowMs);
          if (r.ok) notify("done", "Expiry saved", { detail: "It applies to new entries." });
          else notify("error", "Not saved", { detail: r.error });
        }}
      >
        Save
      </Button>
    </div>
  );
}

type Tab = "compensate" | "adjust" | "expiry";

/** Balance: each feeder's owed or extra minutes, advice, an action panel, and the full history. */
export function OperatorBalance() {
  const { user, substationId, snapshot, ops, nowMs, fmt } = useStaff();
  const { view } = useDraftView();
  const [plan, setPlan] = useState<{ from: string; to: string; minutes: number; key: number } | null>(null);
  const [tab, setTab] = useState<Tab>("compensate");
  const [showAll, setShowAll] = useState(false);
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
  const shown = showAll ? history : history.filter((e) => entryState(e, nowMs) === "OPEN");
  const tabs: Array<[Tab, string]> = [
    ["compensate", "Compensate"],
    ["adjust", "Adjust"],
    ["expiry", "Expiry"],
  ];

  return (
    <>
      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_420px] xl:grid-rows-[auto_1fr] xl:items-start">
        <div className="flex min-w-0 flex-col gap-6 xl:col-start-1 xl:row-start-1">
          <PageHeading eyebrow="OPERATOR" title="Balance" subtitle="Minutes each feeder is owed (+) or got extra (-). You decide if and when to compensate." />
      <ul className="grid gap-4 sm:grid-cols-2">
        {ids.map((id) => {
          const expiry = nextExpiryMs(ops.ledger, id, nowMs);
          const off = writtenOffMinutes(ops.ledger, id, nowMs);
          const draft = view === null ? balances[id] : balanceOf(view.world.ledger, id, nowMs);
          return (
            <li key={id} className="flex min-w-0 flex-col gap-1 rounded-xl border border-line bg-panel p-4 md:p-5">
              <span className="t-row break-words text-ink">{feederLabel(snapshot, id)}</span>
              <span className="text-[28px] leading-8 font-semibold tabular-nums text-ink">
                {balances[id] > 0 ? "+" : ""}
                {balances[id]}
                <span className="t-small ml-1 font-normal text-muted">min</span>
              </span>
              <span className="t-small text-muted">{balanceText(balances[id])}</span>
              {draft !== balances[id] && (
                <span className="t-small mt-1 rounded-md bg-soft px-2 py-1 tabular-nums text-ink">
                  After publishing: {draft > 0 ? "+" : ""}
                  {draft} min
                </span>
              )}
              <span className="t-small tabular-nums text-muted">{expiry === undefined ? "Nothing expiring" : `Next expiry ${fmt.day(expiry)}, ${fmt.time(expiry)}`}</span>
              {off !== 0 && <span className="t-small tabular-nums text-muted">Written off: {off} min</span>}
            </li>
          );
        })}
      </ul>
        </div>

        <div className="flex min-w-0 flex-col gap-6 xl:col-start-1 xl:row-start-2">
          <Section title="Advice" hint="Only a hint. Nothing changes unless you choose it.">
            {suggestions.length === 0 ? (
              <p className="t-small text-muted">No feeder is owed supply while another holds extra.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {suggestions.map((s) => (
                  <li key={`${s.fromFeederId}-${s.toFeederId}`} className="flex min-w-0 flex-wrap items-center gap-3 rounded-[10px] bg-soft p-3">
                    <p className="t-small min-w-0 flex-1 basis-56 break-words text-ink">
                      <strong className="font-semibold">{feederLabel(snapshot, s.fromFeederId)}</strong> could give {s.minutes} min back to{" "}
                      <strong className="font-semibold">{feederLabel(snapshot, s.toFeederId)}</strong>
                    </p>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setPlan({ from: s.fromFeederId, to: s.toFeederId, minutes: s.minutes, key: Date.now() });
                        setTab("compensate");
                      }}
                    >
                      Use this
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="History" hint="Every entry stays here, also after it expires.">
            <SegmentedField
              label="Show"
              value={showAll ? "all" : "open"}
              onChange={(v) => setShowAll(v === "all")}
              options={[
                { value: "open", label: "Open" },
                { value: "all", label: `All (${history.length})` },
              ]}
            />
            {shown.length === 0 ? (
              <p className="t-small text-muted">{showAll ? "No entries yet." : "No open entries."}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {shown.map((e) => {
                  const state = entryState(e, nowMs);
                  return (
                    <li key={e.id} className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 py-3">
                      <div className="flex min-w-0 flex-1 basis-56 flex-col gap-[3px]">
                        <span className="t-row break-words text-ink">
                          {feederLabel(snapshot, e.feederId)}: {e.minutes > 0 ? "+" : ""}
                          {e.minutes} min
                        </span>
                        <span className="t-small break-words tabular-nums text-muted">
                          {e.reason}. {fmt.day(e.atMs)}, {fmt.time(e.atMs)} by {e.byName}.
                        </span>
                      </div>
                      <Pill tone="muted">{state === "OPEN" ? "Open" : state === "WAIVED" ? "Waived" : "Written off"}</Pill>
                      {state === "OPEN" && (
                        <Button
                          variant="ghost"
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
        </div>

        <aside className="flex min-w-0 flex-col gap-3 rounded-xl border border-line bg-panel p-4 xl:sticky xl:top-[77px] xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:max-h-[calc(100dvh-93px)] xl:overflow-y-auto">
          <div role="tablist" aria-label="Balance actions" className="flex flex-wrap gap-2">
            {tabs.map(([id, label]) => (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`t-control min-h-11 rounded-lg px-3 ${tab === id ? "bg-ink text-on-ink" : "bg-soft text-ink hover:bg-line"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div role="tabpanel">
            {tab === "compensate" && (
              <div className="flex flex-col gap-2">
                <p className="t-small text-muted">Moves power from one feeder to another, in your draft.</p>
                <TransferForm key={plan?.key ?? 0} nowMs={nowMs} initial={plan ?? { from: "", to: "", minutes: 60 }} />
              </div>
            )}
            {tab === "adjust" && <AdjustForm nowMs={nowMs} />}
            {tab === "expiry" && <WindowForm nowMs={nowMs} />}
          </div>
        </aside>
      </div>
    </>
  );
}
