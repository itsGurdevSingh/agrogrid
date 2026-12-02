/**
 * Compensation math (pure, deterministic).
 *
 * No clock, randomness, I/O, React/browser dependencies, or input mutation.
 * All times are epoch milliseconds; all durations are whole minutes.
 *
 * Midnight convention: "local midnight" instants are `k * DAY_MS + midnightOffsetMs`.
 * `midnightOffsetMs` defaults to 0 (midnight of the shared timeline).
 *
 * TIME-ZONE CONVENTION: shared with schedule-engine.ts and clock.ts (see the
 * header of schedule-engine.ts). Wall clock = epochMs + WALL_CLOCK_OFFSET_MS, so
 * local midnight is at k * DAY_MS - WALL_CLOCK_OFFSET_MS, i.e. callers must pass
 * `midnightOffsetMs = -WALL_CLOCK_OFFSET_MS` (note the sign). Both are 0 today.
 */

export const MINUTE_MS = 60_000;
export const DAY_MS = 24 * 60 * MINUTE_MS;

export interface Interval {
  startMs: number;
  endMs: number;
}

/** endMs may be < startMs only when genuinely crossing midnight inside a block. */
export interface Outage {
  startMs: number;
  endMs: number;
}

import type { CompensationWindow } from './types';

// Single source of truth for this shape lives in types.ts.
export type { CompensationWindow };

export type OutageValidation = { ok: true } | { ok: false; error: string };

/** Returns the first local midnight strictly inside (block.startMs, block.endMs), or null. */
function midnightInside(block: Interval, midnightOffsetMs: number): number | null {
  const k = Math.floor((block.startMs - midnightOffsetMs) / DAY_MS) + 1;
  const m = k * DAY_MS + midnightOffsetMs;
  return m > block.startMs && m < block.endMs ? m : null;
}

/**
 * Resolve an outage to a forward interval [startMs, endMs], or an error string.
 * - Non-finite input is rejected.
 * - end >= start is taken as-is.
 * - end < start is accepted only as a true midnight crossing inside the block:
 *   the block contains a local midnight M, start lies in [block.start, M], and
 *   end + 1 day lies in [M, block.end]. It is then read as start .. end + 1 day.
 */
function normalizeOutage(
  block: Interval,
  outage: Outage,
  midnightOffsetMs: number,
): { ok: true; startMs: number; endMs: number } | { ok: false; error: string } {
  const { startMs, endMs } = outage;
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
    return { ok: false, error: 'Outage start and end must be finite timestamps.' };
  }
  if (endMs >= startMs) {
    return { ok: true, startMs, endMs };
  }
  const m = midnightInside(block, midnightOffsetMs);
  const wrappedEnd = endMs + DAY_MS;
  if (
    m !== null &&
    startMs >= block.startMs &&
    startMs <= m &&
    wrappedEnd >= m &&
    wrappedEnd <= block.endMs
  ) {
    return { ok: true, startMs, endMs: wrappedEnd };
  }
  return {
    ok: false,
    error: 'Outage end time is earlier than its start time and does not cross midnight within the block.',
  };
}

/** Whole minutes of the outage that fall inside the block. 0 if outside or invalid. */
export function overlapMinutes(block: Interval, outage: Outage, midnightOffsetMs = 0): number {
  const n = normalizeOutage(block, outage, midnightOffsetMs);
  if (!n.ok) return 0;
  const overlapMs = Math.min(block.endMs, n.endMs) - Math.max(block.startMs, n.startMs);
  return overlapMs > 0 ? Math.floor(overlapMs / MINUTE_MS) : 0;
}

export function validateOutage(
  block: Interval,
  outage: Outage,
  midnightOffsetMs = 0,
): OutageValidation {
  const n = normalizeOutage(block, outage, midnightOffsetMs);
  return n.ok ? { ok: true } : { ok: false, error: n.error };
}

/**
 * Clamp the outage to the block, then place a window of that many minutes at the
 * block end, sliding forward past any busy interval it would overlap.
 * An invalid outage yields a zero-minute window at the block end.
 */
export function computeCompensationWindow(
  block: Interval,
  outage: Outage,
  busyIntervals: ReadonlyArray<Interval>,
  midnightOffsetMs = 0,
): CompensationWindow {
  const durationMin = overlapMinutes(block, outage, midnightOffsetMs);
  const durationMs = durationMin * MINUTE_MS;
  if (durationMin === 0) {
    return { startMs: block.endMs, endMs: block.endMs, durationMin: 0 };
  }

  const busy = busyIntervals
    .filter(
      (b) => Number.isFinite(b.startMs) && Number.isFinite(b.endMs) && b.endMs > b.startMs,
    )
    .slice()
    .sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);

  let start = block.endMs;
  for (const b of busy) {
    if (b.startMs < start + durationMs && b.endMs > start) {
      start = b.endMs;
    }
  }
  return { startMs: start, endMs: start + durationMs, durationMin };
}

/**
 * Add extra lost minutes to an existing window (extends its end), or create a
 * window of `extraMinutes` starting at `fallbackStartMs` when none exists.
 * Negative or fractional extras are floored and clamped at 0.
 */
export function mergeCompensation(
  existing: CompensationWindow | undefined,
  extraMinutes: number,
  fallbackStartMs = 0,
): CompensationWindow {
  const extra = Number.isFinite(extraMinutes) ? Math.max(0, Math.floor(extraMinutes)) : 0;
  const base: CompensationWindow = existing ?? {
    startMs: fallbackStartMs,
    endMs: fallbackStartMs,
    durationMin: 0,
  };
  return {
    startMs: base.startMs,
    endMs: base.endMs + extra * MINUTE_MS,
    durationMin: base.durationMin + extra,
  };
}
