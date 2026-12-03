/**
 * Effective status of one feeder. Pure: no clock, I/O, React or browser code.
 *
 * A fault is only known while the feeder is working: power has to be on (its
 * supply turn or a make-up window) for anyone to see that it is not coming
 * through. Outside its turn a feeder is simply off, even if an earlier fault
 * is still open; the fault shows again when its next turn starts.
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
  if (hasUnresolvedFault && isInSupplyTurn(base)) return 'FAULT';
  return base;
}
