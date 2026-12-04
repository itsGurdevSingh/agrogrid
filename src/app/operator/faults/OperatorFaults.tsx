"use client";

import { useState } from "react";
import { OperatorReports } from "@/components/operator/OperatorReports";
import { LogFaultForm } from "@/components/staff/LogFaultForm";
import { DateTimeField, Message, Section, TextField } from "@/components/staff/forms";
import { feederLabel } from "@/components/staff/useStaff";
import { useDraftView } from "@/components/staff/useDraftView";
import { Button } from "@/components/ui/Button";
import { PageHeading } from "@/components/ui/Layout";
import { Pill } from "@/components/ui/Pill";
import { faultSpan } from "@/lib/day-chart";
import type { Fault } from "@/lib/types";
import { opHandleReport } from "@/store/staffActions";

const HOUR = 3_600_000;

function OpenFault({ fault, nowMs, inDraft }: { fault: Fault; nowMs: number; inDraft: boolean }) {
  const { snapshot, fmt, add } = useDraftView();
  const [etaMs, setEtaMs] = useState(Math.ceil((Math.max(nowMs, fault.etaMs ?? 0) + HOUR) / 900_000) * 900_000);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const known = fault.category === "KNOWN";
  const name = feederLabel(snapshot, fault.feederId);

  return (
    <li className="flex min-w-0 flex-col gap-3 py-4">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="t-row min-w-0 break-words text-ink">{name}</span>
        <Pill>{known ? "Known" : "Unknown"}</Pill>
        {fault.outageStartMs > nowMs && <Pill tone="muted">Before its turn</Pill>}
        {inDraft && <Pill tone="muted">Draft, not published</Pill>}
      </div>
      <p className="t-small break-words tabular-nums text-muted">
        Since {fmt.dateTime(fault.outageStartMs)}. {known && fault.etaMs !== undefined ? `Back by ${fmt.dateTime(fault.etaMs)}. ${fault.reason ?? ""}` : "No estimate yet."}
      </p>
      <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
        <DateTimeField label={known ? "New repair estimate" : "Repair estimate"} valueMs={etaMs} onChange={setEtaMs} />
        <Button
          variant="outline"
          onClick={() => {
            if (known) {
              add({ kind: "FAULT_ETA", feederId: fault.feederId, etaMs });
              setError(null);
            } else if (reason.trim() === "") setError("Write the cause to mark this fault as known");
            else {
              add({ kind: "FAULT_KNOWN", feederId: fault.feederId, reason: reason.trim(), etaMs });
              setError(null);
            }
          }}
        >
          {known ? "Save estimate to draft" : "Mark as known (draft)"}
        </Button>
      </div>
      {!known && <TextField label="Cause (needed to mark it known)" value={reason} onChange={setReason} />}
      <div className="flex flex-wrap items-center gap-2">
        {confirming ? (
          <>
            <span className="t-small text-ink">Power is back on {name}?</span>
            <Button
              onClick={() => {
                add({ kind: "FAULT_RESOLVE", feederId: fault.feederId });
                setConfirming(false);
              }}
            >
              Yes, add to draft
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

/** Operator faults: reports from linemen, open faults, history. Changes go to the draft. */
export function OperatorFaults() {
  const { snapshot, ops, nowMs, fmt, view, substationId, add } = useDraftView();
  if (nowMs === null || view === null) {
    return (
      <p role="status" className="t-small text-muted">
        Loading...
      </p>
    );
  }
  const faults = view.world.faults;
  const open = faults.filter((f) => !f.resolved);
  const history = faults.filter((f) => f.resolved).slice().reverse();
  const published = JSON.stringify(view.published.faults);
  const reports = ops.faultReports.filter((r) => r.handledAtMs === undefined);

  return (
    <>
      <PageHeading eyebrow="OPERATOR" title="Faults" subtitle="Changes here go to your draft and reach farmers when you publish. Resolving a fault credits the lost supply to the feeder's balance." />
      {reports.length > 0 && (
        <Section title="Reports from linemen" hint="Add a report to the draft, or dismiss it.">
          <ul className="flex flex-col divide-y divide-line">
            {reports.map((r) => (
              <li key={r.id} className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 py-3">
                <div className="flex min-w-0 flex-1 basis-60 flex-col gap-[3px]">
                  <span className="t-row break-words text-ink">
                    {feederLabel(snapshot, r.feederId)}: {r.category === "KNOWN" ? "known" : "unknown"} fault
                  </span>
                  <span className="t-small break-words tabular-nums text-muted">
                    {r.byName} at {fmt.dateTime(r.atMs)}. Since {fmt.dateTime(r.startMs)}. {r.reason ?? ""}
                    {r.etaMs !== undefined ? ` Back by ${fmt.dateTime(r.etaMs)}.` : ""}
                  </span>
                </div>
                <Button
                  onClick={() => {
                    add({ kind: "FAULT_LOG", feederId: r.feederId, category: r.category, startMs: r.startMs, ...(r.category === "KNOWN" ? { reason: r.reason ?? "", ...(r.etaMs === undefined ? {} : { etaMs: r.etaMs }) } : {}) });
                    opHandleReport(substationId, r.id, nowMs);
                  }}
                >
                  Add to draft
                </Button>
                <Button variant="outline" onClick={() => opHandleReport(substationId, r.id, nowMs)}>
                  Dismiss
                </Button>
              </li>
            ))}
          </ul>
        </Section>
      )}
      <Section title="Open faults">
        {open.length === 0 ? (
          <p className="t-small text-muted">No open faults.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {open.map((f) => (
              <OpenFault key={`${f.feederId}-${f.loggedAtMs}`} fault={f} nowMs={nowMs} inDraft={!published.includes(JSON.stringify(f))} />
            ))}
          </ul>
        )}
      </Section>
      <Section title="Log a fault" hint="You can also drag a range with the Fault tool on the Schedule grid.">
        <LogFaultForm nowMs={nowMs} mode="draft" />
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
