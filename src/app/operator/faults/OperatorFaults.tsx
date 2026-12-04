"use client";

import { useState } from "react";
import { OperatorReports } from "@/components/operator/OperatorReports";
import { LogFaultForm } from "@/components/staff/LogFaultForm";
import { Message, QuickTimeField, Section, TextField } from "@/components/staff/forms";
import { feederLabel } from "@/components/staff/useStaff";
import { useDraftView } from "@/components/staff/useDraftView";
import { Button } from "@/components/ui/Button";
import { PageHeading } from "@/components/ui/Layout";
import { Pill } from "@/components/ui/Pill";
import { faultSpan } from "@/lib/day-chart";
import type { DraftOp } from "@/lib/draft";
import type { Fault } from "@/lib/types";
import { removeDraftOp } from "@/store/draftStore";
import { notify } from "@/store/feedbackStore";
import { opHandleReport } from "@/store/staffActions";

const MINUTE = 60_000;
const ETA_PRESETS = [
  { label: "+30 min", minutes: 30 },
  { label: "+1 h", minutes: 60 },
  { label: "+2 h", minutes: 120 },
  { label: "+4 h", minutes: 240 },
] as const;

type FaultOp = Extract<DraftOp, { kind: "FAULT_LOG" | "FAULT_ETA" | "FAULT_KNOWN" | "FAULT_RESOLVE" }>;

/** A pending draft change shown on a card, with Undo. */
function Pending({ text, opId }: { text: string; opId: string }) {
  const { substationId } = useDraftView();
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2 rounded-[10px] bg-soft px-3 py-2">
      <span className="t-label shrink-0 rounded-md bg-panel px-[7px] py-[5px] text-ink">In draft</span>
      <span className="t-small min-w-0 flex-1 break-words text-ink">{text}</span>
      <Button
        variant="ghost"
        className="!min-h-11 !px-3 !py-2"
        onClick={() => {
          removeDraftOp(substationId, opId);
          notify("done", "Draft change undone", { detail: text });
        }}
      >
        Undo
      </Button>
    </div>
  );
}

/**
 * One open fault as a card. The published state is shown, and pending draft changes are listed on the
 * card with Undo, so pressing Resolve visibly does something instead of the card vanishing.
 */
function FaultCard({ fault, pending, isNew, nowMs }: { fault: Fault; pending: FaultOp[]; isNew: FaultOp | undefined; nowMs: number }) {
  const { snapshot, fmt, add } = useDraftView();
  const [panel, setPanel] = useState<"none" | "resolve" | "estimate">("none");
  const [baseMs] = useState(() => Math.max(Math.floor(nowMs / MINUTE) * MINUTE, fault.outageStartMs));
  const [etaMs, setEtaMs] = useState(baseMs + 60 * MINUTE);
  const [reason, setReason] = useState(fault.reason ?? "");
  const [error, setError] = useState<string | null>(null);
  const known = fault.category === "KNOWN";
  const name = feederLabel(snapshot, fault.feederId);
  const resolving = pending.find((p) => p.kind === "FAULT_RESOLVE");
  const day = (ms: number) => `${fmt.day(ms)}, ${fmt.time(ms)}`;

  const saveEstimate = () => {
    if (!(etaMs > fault.outageStartMs)) return setError("Power must come back after the fault started");
    if (known) add({ kind: "FAULT_ETA", feederId: fault.feederId, etaMs });
    else {
      if (reason.trim() === "") return setError("Write the cause to mark this fault as known");
      add({ kind: "FAULT_KNOWN", feederId: fault.feederId, reason: reason.trim(), etaMs });
    }
    setError(null);
    setPanel("none");
  };

  return (
    <li className={`flex min-w-0 flex-col gap-3 rounded-xl border bg-panel p-4 md:p-5 ${resolving !== undefined ? "border-dashed border-ink" : "border-line"}`}>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <h3 className="t-row min-w-0 break-words text-ink">{name}</h3>
        <Pill>{known ? "Known" : "Unknown"}</Pill>
        {fault.outageStartMs > nowMs && <Pill tone="muted">Before its turn</Pill>}
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="t-small text-muted">Since</dt>
        <dd className="t-small tabular-nums text-ink">{day(fault.outageStartMs)}</dd>
        <dt className="t-small text-muted">Back by</dt>
        <dd className="t-small tabular-nums text-ink">{known && fault.etaMs !== undefined ? day(fault.etaMs) : "No estimate yet"}</dd>
        {fault.reason !== undefined && (
          <>
            <dt className="t-small text-muted">Cause</dt>
            <dd className="t-small break-words text-ink">{fault.reason}</dd>
          </>
        )}
      </dl>

      {isNew !== undefined && <Pending opId={isNew.id} text="New fault, not published yet" />}
      {pending
        .filter((p) => p.kind !== "FAULT_LOG")
        .map((p) => (
          <Pending
            key={p.id}
            opId={p.id}
            text={
              p.kind === "FAULT_RESOLVE"
                ? "Will be resolved when you publish"
                : p.kind === "FAULT_ETA"
                  ? `New estimate: back by ${day(p.etaMs)}`
                  : `Becomes known: ${p.kind === "FAULT_KNOWN" ? p.reason : ""}`
            }
          />
        ))}

      {resolving === undefined && panel === "none" && (
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setPanel("resolve")}>Resolve</Button>
          <Button variant="outline" onClick={() => setPanel("estimate")}>
            {known ? "Change estimate" : "Mark as known"}
          </Button>
        </div>
      )}

      {panel === "resolve" && (
        <div className="rise-in flex flex-col gap-3 rounded-[10px] bg-soft p-3.5">
          <p className="t-row text-ink">Is power back on {name}?</p>
          <p className="t-small text-muted">The lost supply is added to the feeder&apos;s balance when you publish.</p>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => {
                add({ kind: "FAULT_RESOLVE", feederId: fault.feederId });
                setPanel("none");
              }}
            >
              Yes, resolve
            </Button>
            <Button variant="outline" onClick={() => setPanel("none")}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {panel === "estimate" && (
        <div className="rise-in flex flex-col gap-4 rounded-[10px] bg-soft p-3.5">
          {!known && <TextField label="Cause" value={reason} onChange={setReason} placeholder="For example: fallen pole" />}
          <QuickTimeField label="Power back by" valueMs={etaMs} onChange={setEtaMs} baseMs={baseMs} presets={ETA_PRESETS} describe={day} />
          <Message error={error} />
          <div className="flex flex-wrap gap-2">
            <Button onClick={saveEstimate}>{known ? "Save estimate" : "Mark as known"}</Button>
            <Button
              variant="outline"
              onClick={() => {
                setPanel("none");
                setError(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

/** Operator faults: open faults as cards, the fault form beside them, reports and history below. */
export function OperatorFaults() {
  const { snapshot, ops, nowMs, fmt, view, draft, substationId, add } = useDraftView();
  if (nowMs === null || view === null) {
    return (
      <p role="status" className="t-small text-muted">
        Loading...
      </p>
    );
  }
  const faultOps = draft.ops.filter((o): o is FaultOp => o.kind === "FAULT_LOG" || o.kind === "FAULT_ETA" || o.kind === "FAULT_KNOWN" || o.kind === "FAULT_RESOLVE");
  const published = view.published.faults.filter((f) => !f.resolved);
  // Faults logged in this draft are shown too, marked as new.
  const fresh = view.world.faults.filter((f) => !published.some((p) => p.feederId === f.feederId) && (!f.resolved || faultOps.some((o) => o.kind === "FAULT_LOG" && o.feederId === f.feederId)));
  const open = [...published, ...fresh];
  const history = view.published.faults.filter((f) => f.resolved).slice().reverse();
  const reports = ops.faultReports.filter((r) => r.handledAtMs === undefined);
  const day = (ms: number) => `${fmt.day(ms)}, ${fmt.time(ms)}`;

  return (
    <>
      <PageHeading eyebrow="OPERATOR" title="Faults" subtitle="Changes go to your draft and reach farmers when you publish." />
      {/* Phones: open faults, then the form, then history. Desktop: the form is a side column. */}
      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_420px] xl:grid-rows-[auto_1fr] xl:items-start">
        <div className="flex min-w-0 flex-col gap-6 xl:col-start-1 xl:row-start-1">
          {reports.length > 0 && (
            <Section title={`Reports from linemen (${reports.length})`} hint="Add a report to the draft, or dismiss it.">
              <ul className="flex flex-col gap-3">
                {reports.map((r) => (
                  <li key={r.id} className="flex min-w-0 flex-wrap items-center gap-3 rounded-[10px] bg-soft p-3">
                    <div className="flex min-w-0 flex-1 basis-60 flex-col gap-[3px]">
                      <span className="t-row break-words text-ink">
                        {feederLabel(snapshot, r.feederId)}: {r.category === "KNOWN" ? "known" : "unknown"} fault
                      </span>
                      <span className="t-small break-words tabular-nums text-muted">
                        From {r.byName}, {fmt.time(r.atMs)}. Since {day(r.startMs)}.{r.reason ? ` ${r.reason}.` : ""}
                        {r.etaMs !== undefined ? ` Back by ${day(r.etaMs)}.` : ""}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        onClick={() => {
                          add({
                            kind: "FAULT_LOG",
                            feederId: r.feederId,
                            category: r.category,
                            startMs: r.startMs,
                            ...(r.category === "KNOWN" ? { reason: r.reason ?? "", ...(r.etaMs === undefined ? {} : { etaMs: r.etaMs }) } : {}),
                          });
                          opHandleReport(substationId, r.id, nowMs);
                        }}
                      >
                        Add to draft
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => {
                          opHandleReport(substationId, r.id, nowMs);
                          notify("done", "Report dismissed");
                        }}
                      >
                        Dismiss
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <section aria-labelledby="open-faults" className="flex min-w-0 flex-col gap-3">
            <h2 id="open-faults" className="t-section text-ink">
              Open faults {open.length > 0 ? `(${open.length})` : ""}
            </h2>
            {open.length === 0 ? (
              <p className="t-small rounded-xl border border-line bg-panel p-4 text-muted md:p-5">No open faults. Log one with the form, or drag a range with the Fault tool on the Schedule.</p>
            ) : (
              <ul className="grid min-w-0 gap-4 lg:grid-cols-2">
                {open.map((f) => (
                  <FaultCard
                    key={`${f.feederId}-${f.loggedAtMs}`}
                    fault={f}
                    nowMs={nowMs}
                    pending={faultOps.filter((o) => o.feederId === f.feederId && o.kind !== "FAULT_LOG")}
                    isNew={fresh.includes(f) ? faultOps.find((o) => o.kind === "FAULT_LOG" && o.feederId === f.feederId) : undefined}
                  />
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="xl:sticky xl:top-20 xl:col-start-2 xl:row-span-2 xl:row-start-1">
          <Section title="Log a fault" hint="Added to your draft. You can also drag a range with the Fault tool on the Schedule.">
            <LogFaultForm nowMs={nowMs} mode="draft" />
          </Section>
        </aside>

        <div className="flex min-w-0 flex-col gap-6 xl:col-start-1 xl:row-start-2">
          <details className="rounded-xl border border-line bg-panel p-4 md:p-5">
            <summary className="t-section min-h-11 cursor-pointer text-ink">Resolved faults ({history.length})</summary>
            {history.length === 0 ? (
              <p className="t-small mt-2 text-muted">No resolved faults yet.</p>
            ) : (
              <ul className="mt-2 flex flex-col divide-y divide-line">
                {history.map((f) => {
                  const span = faultSpan(f, nowMs);
                  return (
                    <li key={`${f.feederId}-${f.loggedAtMs}`} className="flex min-w-0 flex-col gap-1 py-3">
                      <span className="t-row break-words text-ink">
                        {feederLabel(snapshot, f.feederId)} ({f.category === "KNOWN" ? "Known" : "Unknown"})
                      </span>
                      <span className="t-small break-words tabular-nums text-muted">
                        {day(span.startMs)} to {day(span.endMs)}. {f.reason ?? ""}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </details>

          <Section title="Farmer reports" hint="Problems reported by farmers on this device.">
            <OperatorReports />
          </Section>
        </div>
      </div>
    </>
  );
}
