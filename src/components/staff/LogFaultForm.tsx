"use client";

import { useState, type FormEvent } from "react";
import { DateTimeField, Message, SelectField, TextField } from "@/components/staff/forms";
import { feederLabel, useStaff } from "@/components/staff/useStaff";
import { Button } from "@/components/ui/Button";
import { staffLogFault } from "@/store/staffActions";

const HOUR = 3_600_000;

/** Log a fault: known (with a repair estimate) or unknown. Allowed before the feeder's turn too. */
export function LogFaultForm({ nowMs, allowedFeeders }: { nowMs: number; allowedFeeders?: readonly string[] }) {
  const { user, substationId, snapshot } = useStaff();
  const ids = Object.keys(snapshot.state.feeders).filter((id) => allowedFeeders === undefined || allowedFeeders.includes(id));
  const [feederId, setFeederId] = useState(ids[0] ?? "");
  const [category, setCategory] = useState<"KNOWN" | "UNKNOWN">("UNKNOWN");
  const [reason, setReason] = useState("");
  const [startMs, setStartMs] = useState(Math.floor(nowMs / 60_000) * 60_000);
  const [etaMs, setEtaMs] = useState(Math.ceil((nowMs + HOUR) / 900_000) * 900_000);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (user === null) return;
    const known = category === "KNOWN";
    if (known && !(etaMs > startMs)) {
      setError("The repair estimate must be after the start");
      return;
    }
    const r = staffLogFault(
      substationId,
      user,
      {
        feederId,
        category,
        outageStartMs: startMs,
        // Real lost supply is worked out when the fault is resolved.
        lostMinutes: known ? Math.max(1, Math.round((etaMs - startMs) / 60_000)) : 1,
        ...(known ? { reason: reason.trim(), etaMs } : {}),
      },
      nowMs,
    );
    if (r.ok) {
      setError(null);
      setDone("Fault logged. Farmers of this feeder see it now.");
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
        Log fault
      </Button>
    </form>
  );
}
