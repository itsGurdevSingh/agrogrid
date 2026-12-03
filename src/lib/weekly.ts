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
import type { BlockId, FeederId, RotationSequence } from './types';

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
