/**
 * Unknown-to-Known fault upgrade (Requirement 32).
 * Pure: no React, browser, clock, or random dependencies. Never mutates input.
 */

import type { Fault } from './types';
import { validateFaultDetails } from './validation';

/** True only for an existing, unresolved Fault of category UNKNOWN. */
export function canUpgrade(fault: Fault | undefined): boolean {
  return fault !== undefined && fault.category === 'UNKNOWN' && fault.resolved === false;
}

/**
 * Upgrades an Unknown fault to Known with a reason and ETA, reusing the
 * Known-fault validation. All other fields are preserved; the input is not mutated.
 */
export function upgradeFault(
  fault: Fault,
  reason: string,
  etaMs: number | undefined,
): { ok: true; fault: Fault } | { ok: false; error: string } {
  if (!canUpgrade(fault)) return { ok: false, error: 'Only an unresolved Unknown fault can be upgraded' };
  const check = validateFaultDetails({ category: 'KNOWN', reason, etaMs });
  if (!check.ok) return { ok: false, error: check.error };
  return {
    ok: true,
    fault: { ...fault, category: 'KNOWN', reason: reason.trim(), etaMs: etaMs as number },
  };
}

/** True only for an unresolved Known fault, the only kind that has an estimate. */
export function canReviseEstimate(fault: Fault | undefined): boolean {
  return fault !== undefined && fault.category === 'KNOWN' && fault.resolved === false;
}

/**
 * Sets a new repair estimate on an unresolved Known fault. The estimate must be
 * a finite time after the outage started. Other fields are preserved; the input
 * is not mutated.
 */
export function reviseFaultEstimate(
  fault: Fault,
  etaMs: number,
): { ok: true; fault: Fault } | { ok: false; error: string } {
  if (!canReviseEstimate(fault)) return { ok: false, error: 'Only an unresolved Known fault has an estimate' };
  if (typeof etaMs !== 'number' || !Number.isFinite(etaMs)) return { ok: false, error: 'Estimate must be a time' };
  if (etaMs <= fault.outageStartMs) return { ok: false, error: 'Estimate must be after the outage started' };
  return { ok: true, fault: { ...fault, etaMs } };
}
