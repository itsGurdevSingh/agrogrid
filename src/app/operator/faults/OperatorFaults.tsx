"use client";

import { useState } from "react";
import { OperatorReports } from "@/components/operator/OperatorReports";
import { DateTimeField, Message, Section, TextField } from "@/components/staff/forms";
import { feederLabel, useStaff } from "@/components/staff/useStaff";
import { Button } from "@/components/ui/Button";
import { PageHeading } from "@/components/ui/Layout";
import { Pill } from "@/components/ui/Pill";
import { faultSpan } from "@/lib/day-chart";
import { opReviseEstimate, opResolveFault, opUpgradeFault } from "@/store/staffActions";
import { LogFaultForm } from "@/components/staff/LogFaultForm";
import type { Fault } from "@/lib/types";

const HOUR = 3_600_000;

function OpenFault({ fault, nowMs }: { fault: Fault; nowMs: number }) {
  const { user, substationId, snapshot, fmt } = useStaff();
  const [etaMs, setEtaMs] = useState(Math.ceil((Math.max(nowMs, fault.etaMs ?? 0) + HOUR) / 900_000) * 900_000);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const known = fault.category === "KNOWN";
  const name = feederLabel(snapshot, fault.feederId);

  const run = (r: { ok: true } | { ok: false; error: string }) => setError(r.ok ? null : r.error);

  return (
    <li className="flex min-w-0 flex-col gap-3 py-4">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="t-row min-w-0 break-words text-ink">{name}</span>
        <Pill>{known ? "Known" : "Unknown"}</Pill>
        {fault.outageStartMs > nowMs && <Pill tone="muted">Before its turn</Pill>}
      </div>
      <p className="t-small break-words tabular-nums text-muted">
        Since {fmt.dateTime(fault.outageStartMs)}.{" "}
        {known && fault.etaMs !== undefined ? `Back by ${fmt.dateTime(fault.etaMs)}. ${fault.reason ?? ""}` : "No estimate yet."}
      </p>
      <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
        <DateTimeField label={known ? "New repair estimate" : "Repair estimate"} valueMs={etaMs} onChange={setEtaMs} />
        <Button
          variant="outline"
          onClick={() => {
            if (user === null) return;
            if (known) run(opReviseEstimate(substationId, user, fault.feederId, etaMs, nowMs));
            else if (reason.trim() === "") setError("Write the cause to mark this fault as known");
            else run(opUpgradeFault(substationId, user, fault.feederId, reason.trim(), etaMs, nowMs));
          }}
        >
          {known ? "Save estimate" : "Mark as known"}
        </Button>
      </div>
      {!known && <TextField label="Cause (needed to mark it known)" value={reason} onChange={setReason} />}
      <div className="flex flex-wrap items-center gap-2">
        {confirming ? (
          <>
            <span className="t-small text-ink">Power is back on {name}?</span>
            <Button
              onClick={() => {
                if (user !== null) run(opResolveFault(substationId, user, fault.feederId, nowMs));
                setConfirming(false);
              }}
            >
              Yes, resolve
            </Button>
            <Button variant="outline" onClick={() => setConfirming(false)}>
              Not yet
            </Button>
          </>
        ) : (
          <Button variant="outline" onClick={() => setConfirming(true)}>
            Resolve fault
          </Button>
        )}
      </div>
      <Message error={error} />
    </li>
  );
}

/** Operator faults: log, set estimates, resolve, and read farmer problem reports. */
export function OperatorFaults() {
  const { snapshot, nowMs, fmt } = useStaff();
  if (nowMs === null) {
    return (
      <p role="status" className="t-small text-muted">
        Loading...
      </p>
    );
  }
  const faults = snapshot.state.faults;
  const open = faults.filter((f) => !f.resolved);
  const history = faults.filter((f) => f.resolved).slice().reverse();

  return (
    <>
      <PageHeading eyebrow="OPERATOR" title="Faults" subtitle="Log faults, also ones you know of before a feeder's turn. Resolving a fault credits the lost supply to the feeder's balance." />
      <Section title="Open faults">
        {open.length === 0 ? (
          <p className="t-small text-muted">No open faults.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {open.map((f) => (
              <OpenFault key={`${f.feederId}-${f.loggedAtMs}`} fault={f} nowMs={nowMs} />
            ))}
          </ul>
        )}
      </Section>
      <Section title="Log a fault">
        <LogFaultForm nowMs={nowMs} />
      </Section>
      <Section title="Farmer reports" hint="Problems reported by farmers.">
        <OperatorReports />
      </Section>
      <Section title="History">
        {history.length === 0 ? (
          <p className="t-small text-muted">No resolved faults yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {history.map((f) => {
              const span = faultSpan(f, nowMs);
              return (
                <li key={`${f.feederId}-${f.loggedAtMs}`} className="flex min-w-0 flex-col gap-1 py-3">
                  <span className="t-row break-words text-ink">
                    {feederLabel(snapshot, f.feederId)} ({f.category === "KNOWN" ? "Known" : "Unknown"})
                  </span>
                  <span className="t-small break-words tabular-nums text-muted">
                    {fmt.dateTime(span.startMs)} to {fmt.dateTime(span.endMs)}. {f.reason ?? ""}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
    </>
  );
}
