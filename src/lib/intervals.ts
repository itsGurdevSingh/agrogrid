/**
 * Half-open time intervals [startMs, endMs) and set operations on them.
 * Pure module: no clock, I/O, React or browser dependencies.
 */

export interface TimeSpan {
  startMs: number;
  endMs: number;
}

const MS_PER_MINUTE = 60_000;

/** Sorted, non-overlapping, non-touching spans. Empty and inverted spans are dropped. Never mutates the input. */
export function normalizeSpans(spans: readonly TimeSpan[]): TimeSpan[] {
  const sorted = spans
    .filter((s) => Number.isFinite(s.startMs) && Number.isFinite(s.endMs) && s.endMs > s.startMs)
    .map((s) => ({ startMs: s.startMs, endMs: s.endMs }))
    .sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);
  const out: TimeSpan[] = [];
  for (const s of sorted) {
    const last = out[out.length - 1];
    if (last !== undefined && s.startMs <= last.endMs) last.endMs = Math.max(last.endMs, s.endMs);
    else out.push(s);
  }
  return out;
}

export function unionSpans(a: readonly TimeSpan[], b: readonly TimeSpan[]): TimeSpan[] {
  return normalizeSpans([...a, ...b]);
}

/** The parts of `a` that are not inside `b`. */
export function subtractSpans(a: readonly TimeSpan[], b: readonly TimeSpan[]): TimeSpan[] {
  const cut = normalizeSpans(b);
  const out: TimeSpan[] = [];
  for (const s of normalizeSpans(a)) {
    let from = s.startMs;
    for (const c of cut) {
      if (c.endMs <= from || c.startMs >= s.endMs) continue;
      if (c.startMs > from) out.push({ startMs: from, endMs: c.startMs });
      from = Math.max(from, c.endMs);
    }
    if (from < s.endMs) out.push({ startMs: from, endMs: s.endMs });
  }
  return out;
}

/** The parts of `a` that are also inside `b`. */
export function intersectSpans(a: readonly TimeSpan[], b: readonly TimeSpan[]): TimeSpan[] {
  const bs = normalizeSpans(b);
  const out: TimeSpan[] = [];
  for (const s of normalizeSpans(a)) {
    for (const c of bs) {
      const startMs = Math.max(s.startMs, c.startMs);
      const endMs = Math.min(s.endMs, c.endMs);
      if (endMs > startMs) out.push({ startMs, endMs });
    }
  }
  return out;
}

/** Spans clipped to the window [fromMs, toMs). */
export function clipSpans(spans: readonly TimeSpan[], fromMs: number, toMs: number): TimeSpan[] {
  return intersectSpans(spans, [{ startMs: fromMs, endMs: toMs }]);
}

export function spanContains(spans: readonly TimeSpan[], instantMs: number): boolean {
  return spans.some((s) => instantMs >= s.startMs && instantMs < s.endMs);
}

/** Whole minutes covered by the union of the spans (rounded to the nearest minute). */
export function totalMinutes(spans: readonly TimeSpan[]): number {
  let ms = 0;
  for (const s of normalizeSpans(spans)) ms += s.endMs - s.startMs;
  return Math.round(ms / MS_PER_MINUTE);
}
