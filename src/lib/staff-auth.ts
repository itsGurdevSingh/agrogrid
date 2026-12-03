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

/** Checks a PIN against a user. Three wrong tries lock entry for 30 seconds. */
export function checkPin(user: StaffUser, entered: string, nowMs: number): PinCheck {
  if (isLockedOut(user.gate, nowMs)) return { outcome: 'blocked', gate: user.gate };
  const gate: PinGateState = user.gate.lockedUntilMs === null ? user.gate : INITIAL_PIN_GATE_STATE;
  if (entered === user.pin) return { outcome: 'ok', gate: INITIAL_PIN_GATE_STATE };
  const failedAttempts = gate.failedAttempts + 1;
  if (failedAttempts >= MAX_FAILED_ATTEMPTS) {
    return { outcome: 'locked-out', gate: { failedAttempts: 0, lockedUntilMs: nowMs + LOCKOUT_MS } };
  }
  return { outcome: 'wrong', gate: { failedAttempts, lockedUntilMs: null } };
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
