/**
 * Substation capacity: how many feeders may be powered at the same time.
 * Pure module: no clock, I/O, React or browser dependencies.
 */

import { normalizeSpans, type TimeSpan } from './intervals';
import type { FeederId } from './types';

export const DEFAULT_CAPACITY = 1;
export const MAX_CAPACITY = 4;

export function clampCapacity(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_CAPACITY;
  return Math.min(MAX_CAPACITY, Math.max(1, Math.round(value)));
}

export type SupplyByFeeder = Readonly<Record<FeederId, readonly TimeSpan[]>>;

/** Spans in which more than `capacity` feeders are powered at once. */
export function overloadSpans(supply: SupplyByFeeder, capacity: number): TimeSpan[] {
  const points: Array<{ t: number; d: number }> = [];
  for (const spans of Object.values(supply)) {
    for (const s of normalizeSpans(spans)) {
      points.push({ t: s.startMs, d: 1 }, { t: s.endMs, d: -1 });
    }
  }
  // At the same instant, ends come before starts, so touching spans do not overlap.
  points.sort((a, b) => a.t - b.t || a.d - b.d);
  const out: TimeSpan[] = [];
  let count = 0;
  let from: number | null = null;
  for (const p of points) {
    count += p.d;
    if (count > capacity && from === null) from = p.t;
    else if (count <= capacity && from !== null) {
      if (p.t > from) out.push({ startMs: from, endMs: p.t });
      from = null;
    }
  }
  return out;
}

export type TrimDirection = 'LEFT' | 'RIGHT' | 'BOTH';

export interface Trim {
  feederId: FeederId;
  startMs: number;
  endMs: number;
}

/**
 * Supply that must be taken from other feeders so that giving `feederId` power in
 * `added` keeps the load within `capacity`. Only the feeders that are in the way are
 * trimmed, the next upcoming section first: when growing to the right, the section that
 * starts earliest; when growing to the left, the section that ends latest.
 * `others` holds the current supply of every other feeder.
 */
export function trimForCapacity(input: {
  added: TimeSpan;
  others: SupplyByFeeder;
  capacity: number;
  direction: TrimDirection;
}): Trim[] {
  const { added, others, capacity, direction } = input;
  const cuts = new Map<FeederId, TimeSpan[]>();
  const sections: Array<{ feederId: FeederId; span: TimeSpan }> = [];
  const points = new Set<number>([added.startMs, added.endMs]);
  for (const [feederId, spans] of Object.entries(others)) {
    for (const s of normalizeSpans(spans)) {
      if (s.endMs <= added.startMs || s.startMs >= added.endMs) continue;
      sections.push({ feederId, span: s });
      points.add(Math.max(s.startMs, added.startMs));
      points.add(Math.min(s.endMs, added.endMs));
    }
  }
  const ts = [...points].sort((a, b) => a - b);
  for (let i = 0; i + 1 < ts.length; i += 1) {
    const a = ts[i];
    const b = ts[i + 1];
    const covering = sections.filter((s) => s.span.startMs < b && s.span.endMs > a);
    const mustRemove = covering.length + 1 - capacity;
    if (mustRemove <= 0) continue;
    covering.sort((x, y) =>
      direction === 'LEFT' ? y.span.endMs - x.span.endMs : x.span.startMs - y.span.startMs,
    );
    for (const c of covering.slice(0, mustRemove)) {
      cuts.set(c.feederId, [...(cuts.get(c.feederId) ?? []), { startMs: a, endMs: b }]);
    }
  }
  const out: Trim[] = [];
  for (const [feederId, spans] of cuts) {
    for (const s of normalizeSpans(spans)) out.push({ feederId, startMs: s.startMs, endMs: s.endMs });
  }
  return out.sort((x, y) => x.startMs - y.startMs || x.feederId.localeCompare(y.feederId));
}
