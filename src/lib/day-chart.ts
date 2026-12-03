/**
 * Segments for the 24-hour supply chart of one feeder on one day. Pure module.
 * Paint order (later covers earlier): SUPPLY, EXTRA, CUT, PERMIT, FAULT.
 */

import { clipSpans, subtractSpans, type TimeSpan } from './intervals';
import type { PlannedCut } from './planned-cuts';
import { baseSupplySpans, effectiveSupplySpans, type SupplyEdit } from './supply-plan';
import type { Fault, FeederId, RotationSequence } from './types';

export type SegmentKind = 'SUPPLY' | 'EXTRA' | 'CUT' | 'PERMIT' | 'FAULT';

export const SEGMENT_ORDER: readonly SegmentKind[] = ['SUPPLY', 'EXTRA', 'CUT', 'PERMIT', 'FAULT'];

export interface ChartSegment extends TimeSpan {
  kind: SegmentKind;
  /** True for a fault with no estimate yet. */
  open?: boolean;
}

/** An unknown fault is drawn at least this long so it is visible. */
const MIN_OPEN_FAULT_MS = 30 * 60_000;

/** The span a fault covers on the chart. Resolved faults use the minutes they lost. */
export function faultSpan(fault: Fault, nowMs: number): TimeSpan & { open: boolean } {
  if (fault.resolved) {
    return { startMs: fault.outageStartMs, endMs: fault.outageStartMs + fault.lostMinutes * 60_000, open: false };
  }
  if (fault.category === 'KNOWN' && fault.etaMs !== undefined) {
    return { startMs: fault.outageStartMs, endMs: Math.max(fault.etaMs, fault.outageStartMs + 1), open: false };
  }
  return {
    startMs: fault.outageStartMs,
    endMs: Math.max(nowMs, fault.outageStartMs + MIN_OPEN_FAULT_MS),
    open: true,
  };
}

export interface ChartInput {
  feederId: FeederId;
  rotation: RotationSequence;
  edits: readonly SupplyEdit[];
  faults: readonly Fault[];
  /** Scheduled cuts and permit work (permit cuts from `permitCuts`). */
  cuts: readonly PlannedCut[];
  nowMs: number;
}

/** Segments of one feeder inside [dayStartMs, dayEndMs), clipped to the day, in paint order. */
export function chartSegments(input: ChartInput, dayStartMs: number, dayEndMs: number): ChartSegment[] {
  const { feederId, rotation, edits, faults, cuts, nowMs } = input;
  const base = baseSupplySpans(feederId, rotation, dayStartMs, dayEndMs);
  const effective = effectiveSupplySpans(feederId, rotation, edits, dayStartMs, dayEndMs);
  const out: ChartSegment[] = [];
  const supply = clipSpans(effective, dayStartMs, dayEndMs);
  const kept = subtractSpans(supply, subtractSpans(supply, base));
  for (const s of kept) out.push({ kind: 'SUPPLY', ...s });
  for (const s of subtractSpans(supply, base)) out.push({ kind: 'EXTRA', ...s });
  for (const c of cuts) {
    if (c.feederId !== feederId) continue;
    for (const s of clipSpans([c], dayStartMs, dayEndMs)) out.push({ kind: c.kind === 'PERMIT' ? 'PERMIT' : 'CUT', ...s });
  }
  for (const f of faults) {
    if (f.feederId !== feederId) continue;
    const span = faultSpan(f, nowMs);
    for (const s of clipSpans([span], dayStartMs, dayEndMs)) {
      out.push({ kind: 'FAULT', ...s, ...(span.open ? { open: true } : {}) });
    }
  }
  return out.sort(
    (a, b) => SEGMENT_ORDER.indexOf(a.kind) - SEGMENT_ORDER.indexOf(b.kind) || a.startMs - b.startMs,
  );
}
