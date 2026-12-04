"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { reportFault } from "@/store/staffApi";
import { Message, QuickTimeField, SegmentedField, TextField } from "./forms";
import { feederLabel } from "./useStaff";
import { useDraftView } from "./useDraftView";

const MINUTE = 60_000;

const START_PRESETS = [
  { label: "Now", minutes: 0 },
  { label: "15 min ago", minutes: -15 },
  { label: "1 h ago", minutes: -60 },
] as const;

const BACK_PRESETS = [
  { label: "+30 min", minutes: 30 },
  { label: "+1 h", minutes: 60 },
  { label: "+2 h", minutes: 120 },
  { label: "+4 h", minutes: 240 },
] as const;

/**
 * Fault form: feeder and kind are one tap each, times have quick presets. A lineman sends a report to
 * the operator (`report`); the operator adds the fault to the draft (`draft`). Allowed before the
 * feeder's turn too (pick a later start time).
 */
export function LogFaultForm({ nowMs, mode, allowedFeeders }: { nowMs: number; mode: "report" | "draft"; allowedFeeders?: readonly string[] }) {
  const { user, substationId, snapshot, add, fmt } = useDraftView();
  const ids = Object.keys(snapshot.state.feeders).filter((id) => allowedFeeders === undefined || allowedFeeders.includes(id));
  // Presets are counted from the moment the form opened, so they do not drift while the clock ticks.
  const [baseMs, setBaseMs] = useState(() => Math.floor(nowMs / MINUTE) * MINUTE);
  const [feederId, setFeederId] = useState(ids[0] ?? "");
  const [category, setCategory] = useState<"KNOWN" | "UNKNOWN">("UNKNOWN");
  const [reason, setReason] = useState("");
  const [startMs, setStartMs] = useState(baseMs);
  const [etaMs, setEtaMs] = useState(baseMs + 60 * MINUTE);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    const fresh = Math.floor(Date.now() / MINUTE) * MINUTE;
    const shift = fresh - baseMs;
    setBaseMs(fresh);
    setStartMs((s) => s + shift);
    setEtaMs((s) => s + shift);
    setReason("");
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (user === null || busy) return;
    const known = category === "KNOWN";
    if (!Number.isFinite(startMs)) return setError("Choose when the fault started");
    if (known && reason.trim() === "") return setError("Write the cause, for example: fallen pole");
    if (known && !(etaMs > startMs)) return setError("Power must come back after the fault started");
    setError(null);
    const base = { feederId, category, startMs, ...(known ? { reason: reason.trim(), etaMs } : {}) };
    if (mode === "draft") {
      add({ kind: "FAULT_LOG", ...base });
      reset();
      return;
    }
    setBusy(true);
    const r = await reportFault(substationId, user, base, nowMs);
    setBusy(false);
    if (r.ok) reset();
    else setError(r.error);
  };

  const day = (ms: number) => `${fmt.day(ms)}, ${fmt.time(ms)}`;

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <SegmentedField label="Feeder" value={feederId} onChange={setFeederId} options={ids.map((id) => ({ value: id, label: feederLabel(snapshot, id) }))} />
      <SegmentedField
        label="What is known"
        value={category}
        onChange={setCategory}
        options={[
          { value: "UNKNOWN", label: "Cause not found yet", detail: "Unknown fault" },
          { value: "KNOWN", label: "Cause and repair time", detail: "Known fault" },
        ]}
      />
      <QuickTimeField
        label="Started"
        valueMs={startMs}
        onChange={(ms) => {
          // Keep the same repair length when the start moves.
          setEtaMs((eta) => (Number.isFinite(eta) && Number.isFinite(startMs) ? eta + (ms - startMs) : eta));
          setStartMs(ms);
        }}
        baseMs={baseMs}
        presets={START_PRESETS}
        describe={day}
        hint="Pick a later time if you know of the fault before the feeder's turn."
      />
      {category === "KNOWN" && (
        <>
          <TextField label="Cause" value={reason} onChange={setReason} placeholder="For example: fallen pole near the canal" />
          <QuickTimeField label="Power back by" valueMs={etaMs} onChange={setEtaMs} baseMs={startMs} presets={BACK_PRESETS} describe={day} />
        </>
      )}
      <Message error={error} />
      <Button type="submit" className="w-full" loading={busy} loadingText="Sending...">
        {mode === "draft" ? "Add fault to draft" : "Send report to operator"}
      </Button>
    </form>
  );
}
