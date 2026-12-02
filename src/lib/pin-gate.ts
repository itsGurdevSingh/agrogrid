/**
 * Operator PIN gate state machine (pure).
 *
 * No clock reads, no storage, no React. The caller passes the current time
 * (epoch ms) into every function. The PIN is a demo credential and gives no
 * real security (Requirement 10.6).
 */

export const OPERATOR_PIN = "1234";
export const MAX_FAILED_ATTEMPTS = 3;
export const LOCKOUT_MS = 30_000;

export interface PinGateState {
  /** Consecutive wrong PINs since the last success or expired lockout. */
  readonly failedAttempts: number;
  /** Epoch ms until which PIN entry is blocked, or null when not locked out. */
  readonly lockedUntilMs: number | null;
}

export type PinOutcome = "unlocked" | "wrong" | "locked-out" | "blocked";

export interface PinSubmitResult {
  readonly state: PinGateState;
  readonly outcome: PinOutcome;
}

export const INITIAL_PIN_GATE_STATE: PinGateState = {
  failedAttempts: 0,
  lockedUntilMs: null,
};

/** True while PIN entry is blocked at `nowMs`. */
export function isLockedOut(state: PinGateState, nowMs: number): boolean {
  return state.lockedUntilMs !== null && nowMs < state.lockedUntilMs;
}

/** Whole seconds left in the lockout (rounded up), 0 when not locked out. */
export function remainingLockSeconds(state: PinGateState, nowMs: number): number {
  if (state.lockedUntilMs === null || nowMs >= state.lockedUntilMs) return 0;
  return Math.ceil((state.lockedUntilMs - nowMs) / 1000);
}

/**
 * Apply one PIN submission.
 * - While locked out, the PIN is not checked (outcome "blocked", state unchanged),
 *   even if it is correct.
 * - An expired lockout is cleared first, so a fresh run of three attempts starts.
 * - Correct PIN: "unlocked" and the counter resets.
 * - Wrong PIN: "wrong"; the third consecutive wrong PIN returns "locked-out"
 *   and blocks entry for 30 seconds.
 */
export function submitPin(state: PinGateState, pin: string, nowMs: number): PinSubmitResult {
  if (isLockedOut(state, nowMs)) {
    return { state, outcome: "blocked" };
  }
  const current: PinGateState =
    state.lockedUntilMs === null ? state : INITIAL_PIN_GATE_STATE;

  if (pin === OPERATOR_PIN) {
    return { state: INITIAL_PIN_GATE_STATE, outcome: "unlocked" };
  }

  const failedAttempts = current.failedAttempts + 1;
  if (failedAttempts >= MAX_FAILED_ATTEMPTS) {
    return {
      state: { failedAttempts: 0, lockedUntilMs: nowMs + LOCKOUT_MS },
      outcome: "locked-out",
    };
  }
  return { state: { failedAttempts, lockedUntilMs: null }, outcome: "wrong" };
}

/** Serialize gate state for sessionStorage. */
export function serializePinGateState(state: PinGateState): string {
  return JSON.stringify(state);
}

/** Parse stored gate state. Never throws; malformed input yields the initial state. */
export function deserializePinGateState(raw: string | null): PinGateState {
  if (raw === null) return INITIAL_PIN_GATE_STATE;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return INITIAL_PIN_GATE_STATE;
    const { failedAttempts, lockedUntilMs } = value as Record<string, unknown>;
    if (
      typeof failedAttempts !== "number" ||
      !Number.isInteger(failedAttempts) ||
      failedAttempts < 0 ||
      failedAttempts >= MAX_FAILED_ATTEMPTS
    ) {
      return INITIAL_PIN_GATE_STATE;
    }
    if (lockedUntilMs !== null && (typeof lockedUntilMs !== "number" || !Number.isFinite(lockedUntilMs))) {
      return INITIAL_PIN_GATE_STATE;
    }
    return { failedAttempts, lockedUntilMs: lockedUntilMs as number | null };
  } catch {
    return INITIAL_PIN_GATE_STATE;
  }
}
