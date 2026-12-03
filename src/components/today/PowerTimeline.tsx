import { PROGRESS_SEGMENTS, type FeederView } from "@/lib/feeder-view";

function pct(value: number): string {
  return `${(Math.min(1, Math.max(0, value)) * 100).toFixed(2)}%`;
}

/**
 * One continuous 4px bar with an outage marker, as in the Figma "Scheduled
 * cut" card: bright before the cut, the whole cut in a faded red, the part of
 * the cut that has already passed in solid red, dim after it.
 */
function CutBar({
  label,
  windowStartMs,
  windowEndMs,
  cutStartMs,
  cutEndMs,
  nowMs,
  litUntil,
}: {
  label: string;
  windowStartMs: number;
  windowEndMs: number;
  cutStartMs: number;
  cutEndMs: number;
  nowMs: number;
  /** Fraction of the bar that is bright before the cut (elapsed supply). */
  litUntil: number;
}) {
  const total = Math.max(1, windowEndMs - windowStartMs);
  const at = (ms: number): number => Math.min(1, Math.max(0, (ms - windowStartMs) / total));
  const cutStart = at(cutStartMs);
  const cutEnd = at(cutEndMs);
  const passed = Math.min(cutEnd, Math.max(cutStart, at(nowMs)));
  return (
    <div role="img" aria-label={label} className="relative h-1 w-full rounded-[3px] bg-hero-line">
      <span
        className="absolute top-0 left-0 h-1 rounded-l-[2px] bg-hero-ink"
        style={{ width: pct(Math.min(litUntil, cutStart)) }}
      />
      <span
        className="absolute top-0 h-1 bg-cut/60"
        style={{ left: pct(cutStart), width: pct(cutEnd - cutStart) }}
      />
      <span className="absolute top-0 h-1 bg-cut" style={{ left: pct(cutStart), width: pct(passed - cutStart) }} />
    </div>
  );
}

/**
 * The 4px power timeline on the live-power card.
 * - ON / MAKE_UP: nine segments, elapsed ones bright; with a later cut, one bar
 *   with the cut marked.
 * - OFF: nine dim segments.
 * - Scheduled cut, permit work, known fault: one bar with the outage marked.
 * - FAULT_UNKNOWN: nine dim segments (the end is not known).
 * Meaning is always repeated in text on the card, never color alone.
 */
export function PowerTimeline({ view, nowMs, label }: { view: FeederView; nowMs: number; label: string }) {
  const isCut =
    view.phase === "FAULT_KNOWN" || view.phase === "CUT_SCHEDULED" || view.phase === "CUT_PERMIT";
  if (isCut && view.span !== undefined) {
    const window = view.blockWindow ?? view.span;
    return (
      <CutBar
        label={label}
        windowStartMs={window.startMs}
        windowEndMs={window.endMs}
        cutStartMs={view.span.startMs}
        cutEndMs={view.span.endMs}
        nowMs={nowMs}
        litUntil={1}
      />
    );
  }
  if ((view.phase === "ON" || view.phase === "MAKE_UP") && view.upcomingCut !== undefined && view.span !== undefined) {
    return (
      <CutBar
        label={label}
        windowStartMs={view.span.startMs}
        windowEndMs={view.span.endMs}
        cutStartMs={view.upcomingCut.startMs}
        cutEndMs={view.upcomingCut.endMs}
        nowMs={nowMs}
        litUntil={view.elapsedSegments / PROGRESS_SEGMENTS}
      />
    );
  }
  const lit = view.phase === "ON" || view.phase === "MAKE_UP" ? view.elapsedSegments : 0;
  return (
    <div role="img" aria-label={label} className="flex w-full items-center overflow-hidden rounded-[3px]">
      {Array.from({ length: PROGRESS_SEGMENTS }, (_, i) => (
        <span key={i} className={`h-1 min-w-px flex-1 ${i < lit ? "bg-hero-ink" : "bg-hero-line"}`} />
      ))}
    </div>
  );
}
