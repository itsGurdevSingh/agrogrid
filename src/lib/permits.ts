/**
 * Permit workflow: a lineman requests, the operator approves, the lineman
 * confirms finished work with a PIN, and the operator revokes (closes) it.
 * If the lineman cannot confirm, the operator may close with evidence and
 * takes responsibility. Pure module: no clock, I/O, React or browser code.
 */

import type { PlannedCut } from './planned-cuts';
import type { FeederId } from './types';

export type PermitStatus = 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'WORK_DONE' | 'CLOSED' | 'CANCELLED';

export type CloseMode = 'CONFIRMED' | 'OVERRIDE';

export type Evidence =
  | { kind: 'IMAGE'; imageDataUrl: string }
  | { kind: 'LETTER'; letter: string };

export interface PersonRef {
  id: string;
  name: string;
}

export interface Permit {
  id: string;
  feederIds: FeederId[];
  /** Lane or place of the work, free text. */
  lane: string;
  reason: string;
  startMs: number;
  endMs: number;
  status: PermitStatus;
  requestedBy: PersonRef;
  requestedAtMs: number;
  approvedBy?: PersonRef;
  approvedAtMs?: number;
  rejectedBy?: PersonRef;
  rejectedReason?: string;
  /** Lineman confirmed the work is finished (PIN checked by the caller). */
  workDoneAtMs?: number;
  closedBy?: PersonRef;
  closedAtMs?: number;
  closeMode?: CloseMode;
  evidence?: Evidence;
  cancelledBy?: PersonRef;
}

export type PermitResult = { ok: true; permit: Permit } | { ok: false; error: string };

export const MAX_PERMIT_TEXT = 120;
export const MIN_LETTER_LENGTH = 20;
/** While an approved permit is still open past its planned end, farmers are told power is back this long from now. */
export const OVERRUN_ASSUMED_MIN = 15;

const fail = (error: string): PermitResult => ({ ok: false, error });

export interface PermitRequestInput {
  feederIds: readonly FeederId[];
  lane: string;
  reason: string;
  startMs: number;
  endMs: number;
}

export function requestPermit(
  input: PermitRequestInput,
  by: PersonRef,
  knownFeederIds: ReadonlySet<FeederId>,
  nowMs: number,
  id: string,
): PermitResult {
  const feederIds = Array.from(new Set(input.feederIds));
  if (feederIds.length === 0) return fail('Choose at least one feeder');
  if (!feederIds.every((f) => knownFeederIds.has(f))) return fail('Unknown feeder');
  const lane = input.lane.trim();
  const reason = input.reason.trim();
  if (lane === '') return fail('Enter the lane or place of the work');
  if (reason === '') return fail('Enter the reason for the work');
  if (lane.length > MAX_PERMIT_TEXT || reason.length > MAX_PERMIT_TEXT) {
    return fail(`Keep the lane and the reason under ${MAX_PERMIT_TEXT} characters`);
  }
  if (!Number.isFinite(input.startMs) || !Number.isFinite(input.endMs)) return fail('Enter a start and an end time');
  if (input.endMs <= input.startMs) return fail('End must be after start');
  if (input.endMs <= nowMs) return fail('The work window is already over');
  return {
    ok: true,
    permit: {
      id,
      feederIds,
      lane,
      reason,
      startMs: input.startMs,
      endMs: input.endMs,
      status: 'REQUESTED',
      requestedBy: by,
      requestedAtMs: nowMs,
    },
  };
}

export function approvePermit(permit: Permit, by: PersonRef, nowMs: number): PermitResult {
  if (permit.status !== 'REQUESTED') return fail('Only a requested permit can be approved');
  if (permit.endMs <= nowMs) return fail('The work window is already over');
  return { ok: true, permit: { ...permit, status: 'APPROVED', approvedBy: by, approvedAtMs: nowMs } };
}

export function rejectPermit(permit: Permit, by: PersonRef, reason: string, nowMs: number): PermitResult {
  if (permit.status !== 'REQUESTED') return fail('Only a requested permit can be rejected');
  const text = reason.trim();
  if (text === '') return fail('Write the reason for rejecting');
  return { ok: true, permit: { ...permit, status: 'REJECTED', rejectedBy: by, rejectedReason: text, closedAtMs: nowMs } };
}

export function cancelPermit(permit: Permit, by: PersonRef, nowMs: number): PermitResult {
  if (permit.status !== 'REQUESTED' && permit.status !== 'APPROVED') return fail('This permit can no longer be cancelled');
  if (permit.status === 'APPROVED' && nowMs >= permit.startMs) return fail('Work has started; close the permit instead');
  return { ok: true, permit: { ...permit, status: 'CANCELLED', cancelledBy: by, closedAtMs: nowMs } };
}

/** The requesting lineman confirms the work is finished. `pinOk` is the result of checking their PIN. */
export function confirmWorkDone(permit: Permit, by: PersonRef, pinOk: boolean, nowMs: number): PermitResult {
  if (permit.status !== 'APPROVED') return fail('Only an approved permit can be confirmed');
  if (permit.requestedBy.id !== by.id) return fail('Only the lineman who requested this permit can confirm it');
  if (!pinOk) return fail('Wrong PIN');
  if (nowMs < permit.startMs) return fail('The work has not started yet');
  return { ok: true, permit: { ...permit, status: 'WORK_DONE', workDoneAtMs: nowMs } };
}

export function validateEvidence(evidence: Evidence | undefined): string | undefined {
  if (evidence === undefined) return 'Attach the application image or write a letter';
  if (evidence.kind === 'IMAGE') {
    return evidence.imageDataUrl.startsWith('data:image/') ? undefined : 'The attachment must be an image';
  }
  return evidence.letter.trim().length >= MIN_LETTER_LENGTH
    ? undefined
    : `The letter must be at least ${MIN_LETTER_LENGTH} characters`;
}

/**
 * The operator revokes the permit and power returns.
 * - After the lineman confirmed (WORK_DONE): no evidence needed.
 * - Without confirmation (APPROVED): the operator must give evidence and takes responsibility.
 */
export function closePermit(permit: Permit, by: PersonRef, nowMs: number, evidence?: Evidence): PermitResult {
  if (permit.status === 'WORK_DONE') {
    return { ok: true, permit: { ...permit, status: 'CLOSED', closedBy: by, closedAtMs: nowMs, closeMode: 'CONFIRMED' } };
  }
  if (permit.status === 'APPROVED') {
    const problem = validateEvidence(evidence);
    if (problem !== undefined) return fail(problem);
    return {
      ok: true,
      permit: {
        ...permit,
        status: 'CLOSED',
        closedBy: by,
        closedAtMs: nowMs,
        closeMode: 'OVERRIDE',
        ...(evidence === undefined ? {} : { evidence }),
      },
    };
  }
  return fail('Only an approved permit can be closed');
}

/** True while a permit still holds its feeders off (approved and not yet closed). */
export function isPermitOpen(permit: Permit): boolean {
  return permit.status === 'APPROVED' || permit.status === 'WORK_DONE';
}

/**
 * Permit work as planned cuts, one per feeder. An open permit stays in force until the operator
 * closes it, so past its planned end it is extended to `OVERRUN_ASSUMED_MIN` after `nowMs`.
 * A closed permit ends when it was closed (history keeps it). Requested, rejected and
 * cancelled permits make no cut.
 */
export function permitCuts(permits: readonly Permit[], nowMs: number): PlannedCut[] {
  const cuts: PlannedCut[] = [];
  for (const p of permits) {
    let endMs: number;
    if (isPermitOpen(p)) endMs = Math.max(p.endMs, nowMs + OVERRUN_ASSUMED_MIN * 60_000);
    else if (p.status === 'CLOSED' && p.closedAtMs !== undefined) endMs = Math.min(p.endMs, p.closedAtMs);
    else continue;
    if (endMs <= p.startMs) continue;
    for (const feederId of p.feederIds) {
      cuts.push({ id: `permit:${p.id}:${feederId}`, feederId, kind: 'PERMIT', startMs: p.startMs, endMs, note: p.lane });
    }
  }
  return cuts;
}
