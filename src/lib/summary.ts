/**
 * Summary_Tile counts for the Dashboard. Pure and deterministic: no clock
 * reads, no I/O, and inputs are never mutated.
 */

import type { CompensationWindow, FeederId, FeederStatus } from './types';

export interface Summary {
  /** Feeders whose status is ACTIVE or COMPENSATION. */
  running: number;
  /** Feeders whose status is FAULT. */
  faults: number;
  /** Feeders with a Compensation_Window pending or running. */
  makeUpWindows: number;
  /** First queued Feeder after the running ones, with its projected start. */
  next?: { feederId: FeederId; startMs: number };
  /** First Feeder in Queue_Order whose status is ACTIVE. */
  activeFeederId?: FeederId;
}

/**
 * `compensation` holds only pending or running windows (ended ones are
 * removed by the caller), so every defined entry is counted. `queue` is in
 * Queue_Order; `next` is the first Feeder in it whose status is QUEUED and
 * that has a projected start time.
 */
export function summarize(
  statuses: Record<FeederId, FeederStatus>,
  compensation: Record<FeederId, CompensationWindow | undefined>,
  queue: FeederId[],
  projectedStartMs: Record<FeederId, number>,
): Summary {
  let running = 0;
  let faults = 0;
  for (const id of Object.keys(statuses)) {
    const status = statuses[id];
    if (status === 'ACTIVE' || status === 'COMPENSATION') running += 1;
    else if (status === 'FAULT') faults += 1;
  }

  let makeUpWindows = 0;
  for (const id of Object.keys(compensation)) {
    if (compensation[id] !== undefined) makeUpWindows += 1;
  }

  const summary: Summary = { running, faults, makeUpWindows };
  const activeFeederId = queue.find((id) => statuses[id] === 'ACTIVE');
  if (activeFeederId !== undefined) summary.activeFeederId = activeFeederId;
  for (const id of queue) {
    const startMs = projectedStartMs[id];
    if (statuses[id] === 'QUEUED' && startMs !== undefined && Number.isFinite(startMs)) {
      summary.next = { feederId: id, startMs };
      break;
    }
  }
  return summary;
}

export interface NowSummary {
  /** Every ACTIVE or COMPENSATION feeder, in queue order, with minutes of supply left. */
  active: Array<{ feederId: FeederId; remainingMinutes: number }>;
  /** First QUEUED feeder in queue order with a projected start, and minutes until it starts. */
  next?: { feederId: FeederId; startMs: number; remainingMinutes: number };
  faultCount: number;
  /** Feeders with a Compensation_Window that has not yet ended. */
  makeUpPendingCount: number;
}

const MS_PER_MINUTE = 60_000;

function minutesUntil(targetMs: number, nowMs: number): number {
  return Math.max(0, Math.ceil((targetMs - nowMs) / MS_PER_MINUTE));
}

/**
 * Now_Summary data. A COMPENSATION feeder's supply ends at its window's
 * `endMs`. An ACTIVE feeder's supply ends when the next turn begins, taken as
 * the earliest finite projected start after `nowMs` among the other feeders
 * (0 minutes remain when none is known). Feeders in `queue` come first, then
 * any remaining ids in `statuses`.
 */
export function nowSummary(
  statuses: Record<FeederId, FeederStatus>,
  compensation: Record<FeederId, CompensationWindow | undefined>,
  queue: FeederId[],
  projectedStartMs: Record<FeederId, number>,
  nowMs: number,
): NowSummary {
  const order = [...queue, ...Object.keys(statuses).filter((id) => !queue.includes(id))];

  const active: NowSummary['active'] = [];
  let faultCount = 0;
  for (const id of order) {
    const status = statuses[id];
    if (status === 'FAULT') {
      faultCount += 1;
    } else if (status === 'COMPENSATION') {
      const window = compensation[id];
      active.push({
        feederId: id,
        remainingMinutes: window ? minutesUntil(window.endMs, nowMs) : 0,
      });
    } else if (status === 'ACTIVE') {
      let endMs = Infinity;
      for (const other of order) {
        if (other === id) continue;
        const startMs = projectedStartMs[other];
        if (startMs !== undefined && Number.isFinite(startMs) && startMs > nowMs && startMs < endMs) {
          endMs = startMs;
        }
      }
      active.push({
        feederId: id,
        remainingMinutes: Number.isFinite(endMs) ? minutesUntil(endMs, nowMs) : 0,
      });
    }
  }

  let makeUpPendingCount = 0;
  for (const id of Object.keys(compensation)) {
    const window = compensation[id];
    if (window !== undefined && window.endMs > nowMs) makeUpPendingCount += 1;
  }

  const result: NowSummary = { active, faultCount, makeUpPendingCount };
  for (const id of order) {
    const startMs = projectedStartMs[id];
    if (statuses[id] === 'QUEUED' && startMs !== undefined && Number.isFinite(startMs)) {
      result.next = { feederId: id, startMs, remainingMinutes: minutesUntil(startMs, nowMs) };
      break;
    }
  }
  return result;
}
