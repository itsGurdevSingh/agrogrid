"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { reportFault } from "@/store/staffApi";
import { DateTimeField, Message, SelectField, TextField } from "./forms";
import { feederLabel } from "./useStaff";
import { useDraftView } from "./useDraftView";

const HOUR = 3_600_000;

/**
 * Fault form. A lineman sends a report to the operator (`report`); the operator adds the fault to the
 * draft (`draft`). Allowed before the feeder's turn too.
 */
export function LogFaultForm({ nowMs, mode, allowedFeeders }: { nowMs: number; mode: "report" | "draft"; allowedFeeders?: readonly string[] }) {
  const { user, substationId, snapshot, add } = useDraftView();
  const ids = Object.keys(snapshot.state.feeders).filter((id) => allowedFeeders === undefined || allowedFeeders.includes(id));
  const [feederId, setFeederId] = useState(ids[0] ?? "");
  const [category, setCategory] = useState<"KNOWN" | "UNKNOWN">("UNKNOWN");
  const [reason, setReason] = useState("");
  const [startMs, setStartMs] = useState(Math.floor(nowMs / 60_000) * 60_000);
  const [etaMs, setEtaMs] = useState(Math.ceil((nowMs + HOUR) / 900_000) * 900_000);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (user === null) return;
    const known = category === "KNOWN";
    if (known && !(etaMs > startMs)) {
      setError("The repair estimate must be after the start");
      return;
    }
    if (known && reason.trim() === "") {
      setError("Write the cause of a known fault");
      return;
    }
    const base = { feederId, category, startMs, ...(known ? { reason: reason.trim(), etaMs } : {}) };
    if (mode === "draft") {
      add({ kind: "FAULT_LOG", ...base });
      setError(null);
      setDone("Added to the draft. Farmers see it after you publish.");
      setReason("");
      return;
    }
    const r = await reportFault(substationId, user, base, nowMs);
    if (r.ok) {
      setError(null);
      setDone("Report sent to the operator. Farmers see it after the operator publishes.");
      setReason("");
    } else {
      setDone(null);
      setError(r.error);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-2">
        <SelectField label="Feeder" value={feederId} onChange={setFeederId} options={ids.map((id) => ({ value: id, label: feederLabel(snapshot, id) }))} />
        <SelectField
          label="Kind"
          value={category}
          onChange={(v) => setCategory(v === "KNOWN" ? "KNOWN" : "UNKNOWN")}
          options={[
            { value: "UNKNOWN", label: "Unknown (cause not found yet)" },
            { value: "KNOWN", label: "Known (cause and estimate)" },
          ]}
        />
        <DateTimeField label="Started at" valueMs={startMs} onChange={setStartMs} hint="Can be later than now if you already know of it." />
        {category === "KNOWN" && <DateTimeField label="Power back by" valueMs={etaMs} onChange={setEtaMs} />}
      </div>
      {category === "KNOWN" && <TextField label="Cause" value={reason} onChange={setReason} placeholder="For example: fallen pole" />}
      <Message error={error} done={done} />
      <Button type="submit" className="w-full md:w-fit">
        {mode === "draft" ? "Add fault to draft" : "Send report"}
      </Button>
    </form>
  );
}
