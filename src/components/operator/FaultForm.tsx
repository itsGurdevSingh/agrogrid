"use client";

import { useState, useSyncExternalStore } from "react";
import type { FormEvent } from "react";
import { FaultIcon } from "@/components/icons";
import { useSubstationId } from "@/hooks/useSelectedSubstation";
import { useSubstation } from "@/hooks/useSubstation";
import { computeNow, remainingTime } from "@/lib/clock";
import { assignmentsForDay, blockWindowForDay, rotationDayFor } from "@/lib/schedule-engine";
import type { FaultCategory, FeederId } from "@/lib/types";
import { validateFaultDetails, validateLostMinutes } from "@/lib/validation";
import { getReportRepository } from "@/services/report-repository";
import { getSnapshot, logFault, resolveFault } from "@/store/substationStore";

// Operator screens are English only (Req 15.10), so strings live here, not in the Translation_Layer.

type FieldName = "feederId" | "outageStart" | "lostMinutes" | "reason" | "eta";
type Errors = Partial<Record<FieldName, string>>;

const pad = (n: number): string => String(n).padStart(2, "0");

/** Formats epoch ms as a local `datetime-local` input value (YYYY-MM-DDTHH:mm). */
function toLocalInput(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Parses a `datetime-local` value as local time; NaN when blank or invalid. */
function fromLocalInput(value: string): number {
  return value === "" ? Number.NaN : new Date(value).getTime();
}

/**
 * Minutes the feeder can still lose in its block from the outage start, or
 * null when the start is invalid or the feeder holds no supply block that day.
 */
function remainingBlockMinutes(
  rotation: Parameters<typeof assignmentsForDay>[0],
  feederId: FeederId,
  outageStartMs: number,
): number | null {
  if (!Number.isFinite(outageStartMs)) return null;
  const day = rotationDayFor(outageStartMs);
  const block = assignmentsForDay(rotation, day)[feederId];
  if (block === undefined || block === "IDLE") return 0;
  const w = blockWindowForDay(day, block);
  const left = remainingTime(Math.max(outageStartMs, w.startMs), w.endMs);
  return left.hours * 60 + left.minutes;
}

const inputClass =
  "min-h-12 w-full rounded-lg border border-muted bg-surface-2 px-3 text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";
const errorClass = "mt-1 flex items-start gap-2 text-sm font-medium text-foreground";
const subscribeNever = (): (() => void) => () => {};
const buttonClass =
  "min-h-12 rounded-lg px-4 text-base font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:opacity-50";

export default function FaultForm() {
  const substationId = useSubstationId();
  const snapshot = useSubstation(substationId);
  const feeders = Object.values(snapshot.state.feeders);

  const [feederId, setFeederId] = useState<FeederId>("");
  const [category, setCategory] = useState<FaultCategory>("UNKNOWN");
  const [lostText, setLostText] = useState("");
  // Outage start defaults to "now" on the client (empty on the server, so no hydration mismatch).
  // The default is computed once per mount; a user edit overrides it.
  const [defaultHolder] = useState<{ value: string | null }>(() => ({ value: null }));
  const defaultStart = useSyncExternalStore(
    subscribeNever,
    () => {
      defaultHolder.value ??= toLocalInput(computeNow(getSnapshot(substationId).state.demoClock, Date.now()));
      return defaultHolder.value;
    },
    () => "",
  );
  const [startOverride, setStartOverride] = useState<string | null>(null);
  const startText = startOverride ?? defaultStart;
  const setStartText = setStartOverride;
  const [reason, setReason] = useState("");
  const [etaText, setEtaText] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<string | null>(null);

  const selected = feederId !== "" && feederId in snapshot.state.feeders ? feederId : "";
  const outageStartMs = fromLocalInput(startText);
  const maxMinutes =
    selected === "" ? null : remainingBlockMinutes(snapshot.state.rotation, selected, outageStartMs);

  const faultyFeeders = feeders.filter((f) =>
    snapshot.state.faults.some((fault) => fault.feederId === f.id && !fault.resolved),
  );

  function validate(): { errors: Errors; lostMinutes: number; etaMs: number | undefined } {
    const next: Errors = {};
    if (selected === "") next.feederId = "Select a feeder.";
    if (!Number.isFinite(outageStartMs)) next.outageStart = "Enter a valid outage start time.";

    const lostNumber = lostText.trim() === "" ? Number.NaN : Number(lostText);
    const lost = validateLostMinutes(lostNumber);
    if (!lost.ok) {
      next.lostMinutes = "Lost minutes must be a whole number of at least 1.";
    } else if (maxMinutes !== null && lost.value > maxMinutes) {
      next.lostMinutes =
        maxMinutes > 0
          ? `Lost minutes cannot exceed ${maxMinutes} minutes, the time left in this block.`
          : "This feeder has no supply block remaining at the outage start (maximum 0 minutes).";
    }

    const etaMs = etaText === "" ? Number.NaN : fromLocalInput(etaText);
    const details = validateFaultDetails({
      category,
      reason,
      etaMs: Number.isFinite(etaMs) ? etaMs : undefined,
    });
    if (!details.ok) {
      if (details.field === "reason") next.reason = "Reason is required for a Known fault.";
      else if (details.field === "etaMs") next.eta = "ETA is required for a Known fault.";
    }
    return { errors: next, lostMinutes: lostNumber, etaMs: Number.isFinite(etaMs) ? etaMs : undefined };
  }

  function onSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setMessage(null);
    const checked = validate();
    setErrors(checked.errors);
    if (Object.keys(checked.errors).length > 0) return;

    const result = logFault(substationId, {
      feederId: selected,
      category,
      reason: category === "KNOWN" ? reason.trim() : undefined,
      etaMs: category === "KNOWN" ? checked.etaMs : undefined,
      lostMinutes: checked.lostMinutes,
      outageStartMs,
    });
    if (!result.ok) {
      const field: FieldName =
        result.field === "reason" ? "reason" : result.field === "etaMs" ? "eta" : "lostMinutes";
      const max =
        result.maxMinutes !== undefined ? ` Maximum allowed: ${result.maxMinutes} minutes.` : "";
      setErrors({ [field]: `${result.message}${max}` });
      return;
    }
    setErrors({});
    setLostText("");
    setReason("");
    setEtaText("");
    setMessage("Fault logged. Compensation window updated.");
  }

  async function onResolve(id: FeederId): Promise<void> {
    const result = resolveFault(substationId, id);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    setMessage("Fault resolved. Feeder status follows the schedule.");
    try {
      await getReportRepository().markFeederResolved(id);
    } catch {
      setMessage("Fault resolved, but field reports could not be updated.");
    }
  }

  return (
    <section aria-labelledby="fault-form-heading" className="space-y-8">
      <form onSubmit={onSubmit} noValidate className="space-y-4 rounded-lg border border-border bg-surface p-4 md:p-5">
        <h2 id="fault-form-heading" className="text-base font-semibold">
          Log fault
        </h2>

        <div>
          <label htmlFor="fault-feeder" className="mb-1 block font-medium">
            Feeder
          </label>
          <select
            id="fault-feeder"
            className={inputClass}
            value={selected}
            onChange={(e) => setFeederId(e.target.value)}
            aria-invalid={errors.feederId !== undefined}
            aria-describedby={errors.feederId ? "fault-feeder-error" : undefined}
          >
            <option value="">Select feeder</option>
            {feeders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name.en}
              </option>
            ))}
          </select>
          {errors.feederId && (
            <p id="fault-feeder-error" role="alert" className={errorClass}><span aria-hidden="true" className="mt-0.5 inline-flex shrink-0"><FaultIcon size={16} /></span><span>{errors.feederId}</span></p>
          )}
        </div>

        <fieldset>
          <legend className="mb-1 font-medium">Category</legend>
          <div className="flex gap-4">
            {(["KNOWN", "UNKNOWN"] as const).map((c) => (
              <label key={c} className="flex min-h-12 items-center gap-2">
                <input
                  type="radio"
                  name="fault-category"
                  className="h-6 w-6 accent-foreground"
                  checked={category === c}
                  onChange={() => setCategory(c)}
                />
                {c === "KNOWN" ? "Known" : "Unknown"}
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="fault-start" className="mb-1 block font-medium">
            Outage start
          </label>
          <input
            id="fault-start"
            type="datetime-local"
            className={inputClass}
            value={startText}
            onChange={(e) => setStartText(e.target.value)}
            aria-invalid={errors.outageStart !== undefined}
            aria-describedby={errors.outageStart ? "fault-start-error" : undefined}
          />
          {errors.outageStart && (
            <p id="fault-start-error" role="alert" className={errorClass}><span aria-hidden="true" className="mt-0.5 inline-flex shrink-0"><FaultIcon size={16} /></span><span>{errors.outageStart}</span></p>
          )}
        </div>

        <div>
          <label htmlFor="fault-lost" className="mb-1 block font-medium">
            Lost minutes
          </label>
          <input
            id="fault-lost"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            max={maxMinutes ?? undefined}
            className={inputClass}
            value={lostText}
            onChange={(e) => setLostText(e.target.value)}
            aria-invalid={errors.lostMinutes !== undefined}
            aria-describedby="fault-lost-hint fault-lost-error"
          />
          <p id="fault-lost-hint" className="mt-1 text-sm text-muted">
            {maxMinutes === null
              ? "Select a feeder and outage start to see the maximum."
              : `Maximum allowed: ${maxMinutes} minutes (time left in the block).`}
          </p>
          {errors.lostMinutes && (
            <p id="fault-lost-error" role="alert" className={errorClass}><span aria-hidden="true" className="mt-0.5 inline-flex shrink-0"><FaultIcon size={16} /></span><span>{errors.lostMinutes}</span></p>
          )}
        </div>

        {category === "KNOWN" && (
          <>
            <div>
              <label htmlFor="fault-reason" className="mb-1 block font-medium">
                Reason
              </label>
              <input
                id="fault-reason"
                type="text"
                className={inputClass}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                aria-invalid={errors.reason !== undefined}
                aria-describedby={errors.reason ? "fault-reason-error" : undefined}
              />
              {errors.reason && (
                <p id="fault-reason-error" role="alert" className={errorClass}><span aria-hidden="true" className="mt-0.5 inline-flex shrink-0"><FaultIcon size={16} /></span><span>{errors.reason}</span></p>
              )}
            </div>
            <div>
              <label htmlFor="fault-eta" className="mb-1 block font-medium">
                Estimated restoration time (ETA)
              </label>
              <input
                id="fault-eta"
                type="datetime-local"
                className={inputClass}
                value={etaText}
                onChange={(e) => setEtaText(e.target.value)}
                aria-invalid={errors.eta !== undefined}
                aria-describedby={errors.eta ? "fault-eta-error" : undefined}
              />
              {errors.eta && (
                <p id="fault-eta-error" role="alert" className={errorClass}><span aria-hidden="true" className="mt-0.5 inline-flex shrink-0"><FaultIcon size={16} /></span><span>{errors.eta}</span></p>
              )}
            </div>
          </>
        )}

        <button type="submit" className={`${buttonClass} bg-primary text-on-primary hover:opacity-90`}>
          Log fault
        </button>
      </form>

      <div className="rounded-lg border border-border bg-surface p-4">
        <h2 className="mb-3 text-base font-semibold">Unresolved faults</h2>
        {faultyFeeders.length === 0 ? (
          <p className="text-muted">No unresolved faults.</p>
        ) : (
          <ul className="space-y-2">
            {faultyFeeders.map((f) => (
              <li
                key={f.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface-2 p-3"
              >
                <span>{f.name.en}</span>
                <button
                  type="button"
                  className={`${buttonClass} border border-muted bg-transparent text-foreground hover:bg-surface`}
                  onClick={() => onResolve(f.id)}
                  aria-label={`Resolve fault on ${f.name.en}`}
                >
                  Resolve fault
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {message !== null && (
        <p role="status" className="rounded-lg border border-border bg-surface-2 p-3 font-medium text-foreground">
          {message}
        </p>
      )}
    </section>
  );
}
