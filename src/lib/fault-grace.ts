/**
 * Grace period after a repair estimate. Power rarely returns the minute a
 * repair is done (lines are re-checked and re-energised), so farmers are told
 * the estimate plus this grace. Pure module.
 */

export const FAULT_GRACE_MIN = 30;

/** When power can be expected after a repair estimate, grace included. */
export function powerReadyAfterMs(repairEtaMs: number): number {
  return repairEtaMs + FAULT_GRACE_MIN * 60_000;
}
