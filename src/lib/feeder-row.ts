/**
 * Pure derivation of the compact Feeder_Row presentation data (R50).
 * No Date.now(), I/O, React or browser dependencies; all inputs are arguments.
 * The output never carries Lineman or Transformer data (R50.9).
 */

import type {
  CompensationWindow,
  Fault,
  FaultCategory,
  FeederId,
  FeederStatus,
} from './types';

export type TimeChip =
  | { kind: 'remaining'; minutes: number } // R50.4
  | { kind: 'startsIn'; minutes: number } // R50.5
  | { kind: 'faultCategory'; category: FaultCategory } // R50.6
  | { kind: 'restDay' }; // R50.3

export interface FeederRowData {
  feederId: FeederId;
  status: FeederStatus;
  queuePosition: number;
  /** undefined on a rest day. */
  blockWindow?: { startMs: number; endMs: number };
  timeChip: TimeChip;
  /** Shown when a Compensation_Window exists and status is not COMPENSATION (R50.7). */
  makeUpBadge?: { durationMin: number };
}

const MS_PER_MINUTE = 60_000;

/** Whole minutes from `fromMs` to `toMs`, rounded up, never negative. */
function minutesUntil(toMs: number, fromMs: number): number {
  return Math.max(0, Math.ceil((toMs - fromMs) / MS_PER_MINUTE));
}

function deriveTimeChip(
  status: FeederStatus,
  blockWindow: { startMs: number; endMs: number } | undefined,
  nextStartMs: number,
  activeEndMs: number,
  fault: Fault | undefined,
  nowMs: number,
): TimeChip {
  switch (status) {
    case 'ACTIVE':
    case 'COMPENSATION':
      return { kind: 'remaining', minutes: minutesUntil(activeEndMs, nowMs) };
    case 'FAULT':
      return { kind: 'faultCategory', category: fault?.category ?? 'UNKNOWN' };
    case 'QUEUED':
      if (blockWindow === undefined) return { kind: 'restDay' };
      return { kind: 'startsIn', minutes: minutesUntil(nextStartMs, nowMs) };
  }
}

export function deriveFeederRow(
  feederId: FeederId,
  status: FeederStatus,
  queuePosition: number,
  blockWindow: { startMs: number; endMs: number } | undefined,
  compensation: CompensationWindow | undefined,
  nextStartMs: number,
  activeEndMs: number,
  fault: Fault | undefined,
  nowMs: number,
): FeederRowData {
  const row: FeederRowData = {
    feederId,
    status,
    queuePosition,
    timeChip: deriveTimeChip(
      status,
      blockWindow,
      nextStartMs,
      activeEndMs,
      fault,
      nowMs,
    ),
  };
  if (blockWindow !== undefined) {
    row.blockWindow = { startMs: blockWindow.startMs, endMs: blockWindow.endMs };
  }
  if (compensation !== undefined && status !== 'COMPENSATION') {
    row.makeUpBadge = { durationMin: compensation.durationMin };
  }
  return row;
}
