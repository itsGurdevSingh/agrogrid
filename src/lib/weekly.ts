/**
 * Pure helpers for the Weekly schedule matrix. No Date.now(), I/O, React or
 * browser dependencies; every input is an argument.
 */

import {
  MS_PER_DAY,
  assignmentsForDay,
  blockWindowForDay,
  rotationDayFor,
  rotationDayStartMs,
  type SupplyBlock,
} from './schedule-engine';
import { powerReadyAfterMs } from './fault-grace';
import type { PlannedCut } from './planned-cuts';
import type { BlockId, Fault, FeederId, RotationSequence } from './types';

/** Column order of the matrix: the three supply blocks, then the reserve slot. */
export const WEEK_COLUMNS: readonly BlockId[] = ['A', 'B', 'C', 'IDLE'];

export interface WeekCell {
  block: BlockId;
  feederId: FeederId;
  /** Window of the block on this rotation day; undefined for the reserve slot. */
  window?: { startMs: number; endMs: number };
}

export interface WeekRow {
  /** Rotation day number. */
  day: number;
  /** Instant at which this rotation day starts (06:00). */
  startMs: number;
  cells: WeekCell[];
}

/** Day of week of an instant: 0 = Sunday ... 6 = Saturday, for a wall-clock offset in minutes. */
export function weekdayOf(instantMs: number, tzOffsetMin: number): number {
  const days = Math.floor((instantMs + tzOffsetMin * 60_000) / MS_PER_DAY);
  return (((days + 4) % 7) + 7) % 7;
}

/**
 * First rotation day (a Monday) of the week that contains `nowMs`, shifted by
 * `weekOffset` whole weeks.
 */
export function weekStartDay(nowMs: number, weekOffset: number, tzOffsetMin: number): number {
  const today = rotationDayFor(nowMs);
  const sinceMonday = (weekdayOf(rotationDayStartMs(today), tzOffsetMin) + 6) % 7;
  return today - sinceMonday + weekOffset * 7;
}

/** Seven rows (Monday first) of the feeder holding each block. */
export function weekRows(rotation: RotationSequence, startDay: number): WeekRow[] {
  const rows: WeekRow[] = [];
  for (let i = 0; i < 7; i += 1) {
    const day = startDay + i;
    const assignments = assignmentsForDay(rotation, day);
    const cells: WeekCell[] = WEEK_COLUMNS.map((block) => {
      const feederId: FeederId =
        rotation.slots.find((id) => assignments[id] === block) ?? '';
      const cell: WeekCell = { block, feederId };
      if (block !== 'IDLE') {
        const w = blockWindowForDay(day, block as SupplyBlock);
        cell.window = { startMs: w.startMs, endMs: w.endMs };
      }
      return cell;
    });
    rows.push({ day, startMs: rotationDayStartMs(day), cells });
  }
  return rows;
}

/** What affects one cell of the week: an open fault and/or planned cuts. */
export interface CellMarks {
  /** LIVE: the fault touches a window that is running now. AHEAD: a later window. */
  fault?: 'LIVE' | 'AHEAD';
  cuts: PlannedCut[];
}

export function cellKey(day: number, block: BlockId): string {
  return `${day}:${block}`;
}


/**
 * Marks the cells of a week with open faults and planned cuts.
 * - A planned cut marks every cell of its feeder whose window overlaps it.
 * - A known fault marks the cells from its start up to its repair estimate plus
 *   the grace period.
 * - An unknown fault has no end yet, so it stays on its own day: the windows of the
 *   rotation day it was found (or today's, if it is older) that have not ended. If none
 *   is left that day, it marks the feeder's next window. Staff set an estimate once the
 *   cause is found, and the fault then spans up to that estimate.
 * Reserve cells have no window and are never marked. Windows that ended before
 * `nowMs` are not marked by faults.
 */
export function markWeek(
  rows: readonly WeekRow[],
  faults: readonly Fault[],
  cuts: readonly PlannedCut[],
  nowMs: number,
): Map<string, CellMarks> {
  const marks = new Map<string, CellMarks>();
  const get = (key: string): CellMarks => {
    let m = marks.get(key);
    if (m === undefined) {
      m = { cuts: [] };
      marks.set(key, m);
    }
    return m;
  };

  for (const row of rows) {
    for (const cell of row.cells) {
      const w = cell.window;
      if (w === undefined || cell.feederId === '') continue;
      for (const c of cuts) {
        if (c.feederId === cell.feederId && c.startMs < w.endMs && c.endMs > w.startMs) {
          get(cellKey(row.day, cell.block)).cuts.push(c);
        }
      }
    }
  }

  for (const fault of faults) {
    if (fault.resolved) continue;
    const known = fault.category === 'KNOWN' && fault.etaMs !== undefined;
    const until = known ? powerReadyAfterMs(fault.etaMs as number) : undefined;
    const candidates: Array<{ day: number; cell: WeekCell }> = [];
    for (const row of rows) {
      for (const cell of row.cells) {
        const w = cell.window;
        if (w === undefined || cell.feederId !== fault.feederId) continue;
        if (w.endMs <= nowMs || w.endMs <= fault.outageStartMs) continue;
        candidates.push({ day: row.day, cell });
      }
    }
    candidates.sort((a, b) => (a.cell.window?.startMs ?? 0) - (b.cell.window?.startMs ?? 0));
    let hit: typeof candidates;
    if (known) {
      hit = candidates.filter((c) => (c.cell.window?.startMs ?? 0) < (until as number));
    } else {
      const dayEnd = rotationDayStartMs(rotationDayFor(Math.max(nowMs, fault.outageStartMs)) + 1);
      hit = candidates.filter((c) => (c.cell.window?.startMs ?? 0) < dayEnd);
      if (hit.length === 0) hit = candidates.slice(0, 1);
    }    for (const { day, cell } of hit) {
      const w = cell.window as { startMs: number; endMs: number };
      get(cellKey(day, cell.block)).fault = w.startMs <= nowMs ? 'LIVE' : 'AHEAD';
    }
  }
  return marks;
}

