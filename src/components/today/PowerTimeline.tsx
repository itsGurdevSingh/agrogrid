import { PROGRESS_SEGMENTS, type FeederView } from "@/lib/feeder-view";

function pct(value: number): string {
  return `${Math.min(100, Math.max(0, value * 100)).toFixed(2)}%`;
}

/**
 * The 4px power timeline on the live-power card.
 * - ON / MAKE_UP: nine segments, elapsed ones bright.
 * - OFF: nine dim segments.
 * - FAULT_KNOWN: bright before the cut, the cut in the cut color, dim after.
 * - FAULT_UNKNOWN: nine dim segments.
 * Meaning is always repeated in text on the card, never color alone.
 */
export function PowerTimeline({ view, label }: { view: FeederView; label: string }) {
  if (view.phase === "FAULT_KNOWN" && view.span !== undefined) {
    const window = view.blockWindow ?? view.span;
    const total = Math.max(1, window.endMs - window.startMs);
    const cutStart = (view.span.startMs - window.startMs) / total;
    const cutEnd = (view.span.endMs - window.startMs) / total;
    return (
      <div
        role="img"
        aria-label={label}
        className="relative h-1 w-full rounded-[3px] bg-hero-line"
      >
        <span
          className="absolute top-0 left-0 h-1 rounded-l-[2px] bg-hero-ink"
          style={{ width: pct(cutStart) }}
        />
        <span
          className="absolute top-0 h-1 bg-cut"
          style={{ left: pct(cutStart), width: pct(cutEnd - cutStart) }}
        />
      </div>
    );
  }
  const lit = view.phase === "ON" || view.phase === "MAKE_UP" ? view.elapsedSegments : 0;
  return (
    <div role="img" aria-label={label} className="flex w-full items-center overflow-hidden rounded-[3px]">
      {Array.from({ length: PROGRESS_SEGMENTS }, (_, i) => (
        <span
          key={i}
          className={`h-1 min-w-px flex-1 ${i < lit ? "bg-hero-ink" : "bg-hero-line"}`}
        />
      ))}
    </div>
  );
}
