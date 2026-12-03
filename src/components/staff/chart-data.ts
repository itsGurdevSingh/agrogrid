import { chartSegments, type ChartSegment, type SegmentKind } from "@/lib/day-chart";
import type { FeederView } from "@/lib/feeder-view";
import { permitCuts } from "@/lib/permits";
import { MS_PER_DAY } from "@/lib/schedule-engine";
import type { OpsState } from "@/store/opsStore";
import type { SubstationSnapshot } from "@/store/substationStore";
import type { StaffFormat } from "./useStaff";

export const KIND_LABELS: Record<SegmentKind, string> = {
  SUPPLY: "Power supply",
  EXTRA: "Extra supply",
  CUT: "Scheduled cut",
  PERMIT: "Permit work",
  FAULT: "Fault",
};

/** Midnight (wall clock, offset 0) of the day that holds `ms`. */
export function dayStartOf(ms: number): number {
  return Math.floor(ms / MS_PER_DAY) * MS_PER_DAY;
}

/** Segments of one feeder for one calendar day, with operator edits, permits and faults applied. */
export function feederDaySegments(
  snapshot: SubstationSnapshot,
  ops: OpsState,
  feederId: string,
  dayStartMs: number,
  nowMs: number,
): ChartSegment[] {
  const { state } = snapshot;
  return chartSegments(
    {
      feederId,
      rotation: state.rotation,
      edits: ops.edits,
      faults: state.faults,
      cuts: [...(state.plannedCuts ?? []), ...permitCuts(ops.permits, nowMs)],
      nowMs,
    },
    dayStartMs,
    dayStartMs + MS_PER_DAY,
  );
}

/** Text version of a day's segments, for screen readers. */
export function segmentSummary(segments: readonly ChartSegment[], fmt: StaffFormat): string {
  if (segments.length === 0) return "No power planned";
  return segments
    .slice()
    .sort((a, b) => a.startMs - b.startMs)
    .map((s) => `${fmt.time(s.startMs)} to ${fmt.time(s.endMs)}: ${KIND_LABELS[s.kind]}`)
    .join("; ");
}

/** One line for a feeder's state right now. */
export function phaseText(view: FeederView, fmt: StaffFormat): string {
  const until = view.span?.endMs;
  switch (view.phase) {
    case "ON":
      return `On until ${fmt.time(until ?? 0)}`;
    case "MAKE_UP":
      return `Extra supply until ${fmt.time(until ?? 0)}`;
    case "CUT_SCHEDULED":
      return `Scheduled cut until ${fmt.time(until ?? 0)}`;
    case "CUT_PERMIT":
      return `Permit work until ${fmt.time(until ?? 0)}`;
    case "FAULT_AHEAD":
      return view.nextStartMs === undefined ? "Fault, rest day" : `Fault before its turn (next ${fmt.time(view.nextStartMs)})`;
    case "FAULT_KNOWN":
      return `Fault, back by ${fmt.time(until ?? 0)}`;
    case "FAULT_UNKNOWN":
      return "Fault, no estimate yet";
    case "OFF":
      return view.nextStartMs === undefined ? "Off, rest day" : `Off, next at ${fmt.time(view.nextStartMs)}`;
  }
}

/** Minutes with a sign and a word: "+60 min owed" or "30 min extra received". */
export function balanceText(minutes: number): string {
  if (minutes === 0) return "Balanced";
  return minutes > 0 ? `${minutes} min owed` : `${-minutes} min extra received`;
}
