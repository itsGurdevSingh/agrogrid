/**
 * Effective status of one feeder. Pure: no clock, I/O, React or browser code.
 *
 * An open fault always makes the status FAULT. Staff can know about a fault
 * before the feeder's turn (a fallen pole, repair under way), and farmers need
 * to hear that power may be late. Whether the feeder is in its turn decides how
 * the fault is shown (live fault card or "power may be late"), not whether it
 * is a fault; see `feeder-view.ts`.
 */
import { statusFromSchedule } from './schedule-engine';
import type { CompensationWindow, FeederId, FeederStatus, RotationSequence } from './types';

/** True for the statuses in which the feeder is supposed to have power. */
export function isInSupplyTurn(status: FeederStatus): boolean {
  return status === 'ACTIVE' || status === 'COMPENSATION';
}

export function resolveFeederStatus(input: {
  feederId: FeederId;
  rotation: RotationSequence;
  nowMs: number;
  compensation?: CompensationWindow | undefined;
  hasUnresolvedFault: boolean;
  /** Operator-forced status (power toggle), if any. */
  override?: 'ACTIVE' | 'QUEUED' | undefined;
}): FeederStatus {
  const { feederId, rotation, nowMs, compensation, hasUnresolvedFault, override } = input;
  const base: FeederStatus =
    override ?? statusFromSchedule(feederId, rotation, nowMs, compensation, false);
  if (hasUnresolvedFault) return 'FAULT';
  return base;
}

