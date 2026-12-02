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
