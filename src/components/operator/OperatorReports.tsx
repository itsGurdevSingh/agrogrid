"use client";

import { useState, type FormEvent } from "react";
import { ReportList } from "@/components/reports/ReportList";
import { useReports } from "@/hooks/useReports";
import { useSubstationId } from "@/hooks/useSelectedSubstation";
import { useSubstation } from "@/hooks/useSubstation";
import { canUpgrade } from "@/lib/fault-upgrade";
import type { FeederId } from "@/lib/types";
import { upgradeFaultToKnown } from "@/store/substationStore";

// Operator screens are English only (Req 15.10), so strings live here, not in the Translation_Layer.

const inputClass =
  "min-h-12 w-full rounded border border-border bg-surface px-3 text-base text-foreground";
const buttonClass =
  "min-h-12 rounded-lg border border-primary px-4 text-base font-semibold text-foreground";

/** Epoch ms from a `datetime-local` value (local time); NaN when blank or invalid. */
function fromLocalInput(value: string): number {
  return value === "" ? Number.NaN : new Date(value).getTime();
}

/** Field reports from every feeder, with a Mark as Known action for unresolved Unknown faults. */
export function OperatorReports() {
  const substationId = useSubstationId();
  const snapshot = useSubstation(substationId);
  const { reports: allReports } = useReports();
  const [target, setTarget] = useState<FeederId | null>(null);
  const [reason, setReason] = useState("");
  const [etaText, setEtaText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const { feeders, faults } = snapshot.state;
  // Only reports for this substation's feeders are shown and counted.
  const reports = allReports.filter((r) => r.meta.feederId in feeders);
  const nameOf = (id: FeederId): string => feeders[id]?.name.en ?? id;
  const upgradable = (id: FeederId): boolean =>
    canUpgrade(faults.find((f) => f.feederId === id && !f.resolved));

  const upgradableFeeders = Object.keys(feeders).filter(upgradable);
  const pendingCount = reports.filter(
    (r) => !r.meta.faultResolved && upgradable(r.meta.feederId),
  ).length;
  // Hide the form if the fault was upgraded or resolved elsewhere.
  const activeTarget = target !== null && upgradable(target) ? target : null;

  function open(id: FeederId): void {
    setTarget(id);
    setReason("");
    setEtaText("");
    setError(null);
    setMessage(null);
  }

  function close(): void {
    setTarget(null);
    setError(null);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (activeTarget === null) return;
    const eta = fromLocalInput(etaText);
    const result = upgradeFaultToKnown(substationId, activeTarget, reason, Number.isFinite(eta) ? eta : undefined);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setMessage(`${nameOf(activeTarget)} fault marked as Known.`);
    setTarget(null);
    setError(null);
  }

  return (
    <section aria-labelledby="operator-reports-heading" className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="operator-reports-heading" className="text-base font-semibold">
          Field reports
        </h2>
        <span
          data-testid="reports-pending-count"
          className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-full bg-primary px-3 text-base font-bold text-on-primary"
          aria-label={`${pendingCount} reports on active Unknown faults`}
        >
          {pendingCount}
        </span>
      </div>
      <p className="text-base text-muted">
        Reports are visible only on this device. The count shows reports on active Unknown faults.
      </p>

      {message !== null && (
        <p role="status" className="font-medium text-foreground">
          {message}
        </p>
      )}

      {upgradableFeeders.length > 0 && (
        <div role="table" aria-label="Unknown faults awaiting review" className="space-y-2">
          <div role="rowgroup" className="sr-only">
            <div role="row">
              <span role="columnheader">Fault</span>
              <span role="columnheader">Action</span>
            </div>
          </div>
          <div role="rowgroup" className="space-y-2">
            {upgradableFeeders.map((id) => (
              <div
                key={id}
                role="row"
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-3"
              >
                <span role="cell" className="text-base">
                  {nameOf(id)}: Unknown fault
                </span>
                <span role="cell">
                  <button
                    type="button"
                    className={buttonClass}
                    onClick={() => open(id)}
                    aria-label={`Mark fault on ${nameOf(id)} as Known`}
                  >
                    Mark as Known
                  </button>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTarget !== null && (
        <form
          onSubmit={onSubmit}
          noValidate
          aria-labelledby="mark-known-heading"
          className="space-y-3 rounded-lg border border-primary bg-surface p-4"
        >
          <h3 id="mark-known-heading" className="text-base font-semibold">
            Mark {nameOf(activeTarget)} fault as Known
          </h3>
          <div>
            <label htmlFor="mark-known-reason" className="mb-1 block font-medium">
              Reason
            </label>
            <input
              id="mark-known-reason"
              type="text"
              className={inputClass}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              aria-invalid={error !== null}
              aria-describedby={error !== null ? "mark-known-error" : undefined}
            />
          </div>
          <div>
            <label htmlFor="mark-known-eta" className="mb-1 block font-medium">
              Estimated restoration time (ETA)
            </label>
            <input
              id="mark-known-eta"
              type="datetime-local"
              className={inputClass}
              value={etaText}
              onChange={(e) => setEtaText(e.target.value)}
              aria-invalid={error !== null}
              aria-describedby={error !== null ? "mark-known-error" : undefined}
            />
          </div>
          {error !== null && (
            <p id="mark-known-error" role="alert" className="text-sm font-medium text-foreground">
              {error}
            </p>
          )}
          <div className="flex gap-3">
            <button type="submit" className={`${buttonClass} bg-primary text-on-primary`}>
              Save as Known
            </button>
            <button type="button" className={buttonClass} onClick={close}>
              Cancel
            </button>
          </div>
        </form>
      )}

      <ReportList
        lang="en"
        showFeederName
        reports={reports}
        actions={(report) =>
          !report.meta.faultResolved && upgradable(report.meta.feederId) ? (
            <button
              type="button"
              className={`${buttonClass} self-start`}
              onClick={() => open(report.meta.feederId)}
              aria-label={`Mark fault on ${nameOf(report.meta.feederId)} as Known`}
            >
              Mark as Known
            </button>
          ) : null
        }
      />
    </section>
  );
}
