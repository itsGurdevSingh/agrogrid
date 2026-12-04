/**
 * Staff users and PIN checks. Demo credentials only: PINs are stored in the browser
 * and give no real security. Pure module: the current time is always an argument.
 */

import {
  INITIAL_PIN_GATE_STATE,
  LOCKOUT_MS,
  MAX_FAILED_ATTEMPTS,
  isLockedOut,
  type PinGateState,
} from './pin-gate';
import type { StaffRole } from './registry';
import type { DemoSubstation, FeederId } from './types';

export interface StaffUser {
  id: string;
  name: string;
  role: StaffRole;
  /** Four digits. */
  pin: string;
  /** Feeders a lineman looks after. Empty for the operator. */
  feederIds: FeederId[];
  gate: PinGateState;
}

export type PinCheck = { outcome: 'ok' | 'wrong' | 'locked-out' | 'blocked'; gate: PinGateState };

export function isValidPin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

/**
 * One PIN attempt against a lock gate. `correct` is whether the PIN matched. Three wrong tries
 * lock entry for 30 seconds; while locked, the PIN is not even considered.
 */
export function applyPinAttempt(gate: PinGateState, correct: boolean, nowMs: number): PinCheck {
  if (isLockedOut(gate, nowMs)) return { outcome: 'blocked', gate };
  const current: PinGateState = gate.lockedUntilMs === null ? gate : INITIAL_PIN_GATE_STATE;
  if (correct) return { outcome: 'ok', gate: INITIAL_PIN_GATE_STATE };
  const failedAttempts = current.failedAttempts + 1;
  if (failedAttempts >= MAX_FAILED_ATTEMPTS) {
    return { outcome: 'locked-out', gate: { failedAttempts: 0, lockedUntilMs: nowMs + LOCKOUT_MS } };
  }
  return { outcome: 'wrong', gate: { failedAttempts, lockedUntilMs: null } };
}

/** Checks a PIN against a user (browser-only mode, where the demo PIN is known). */
export function checkPin(user: StaffUser, entered: string, nowMs: number): PinCheck {
  return applyPinAttempt(user.gate, entered === user.pin, nowMs);
}

/** Demo staff: one operator and the lineman of each feeder. */
export function seedStaff(substation: DemoSubstation): StaffUser[] {
  const users: StaffUser[] = [
    {
      id: `${substation.id}-OP1`,
      name: 'Ravi Sharma',
      role: 'OPERATOR',
      pin: '1234',
      feederIds: [],
      gate: INITIAL_PIN_GATE_STATE,
    },
  ];
  const seen = new Set<string>();
  substation.feeders.forEach((f, i) => {
    const key = f.lineman.name;
    const existing = users.find((u) => u.name === key);
    if (seen.has(key) && existing !== undefined) {
      existing.feederIds.push(f.id);
      return;
    }
    seen.add(key);
    users.push({
      id: `${substation.id}-LM${i + 1}`,
      name: key,
      role: 'LINEMAN',
      pin: String(1111 * (i + 1)).slice(0, 4),
      feederIds: [f.id],
      gate: INITIAL_PIN_GATE_STATE,
    });
  });
  return users;
}
