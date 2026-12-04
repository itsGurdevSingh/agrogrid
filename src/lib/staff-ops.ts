/**
 * Lineman actions and the operator write check, as pure functions on the staff data.
 * The server runs these against the database copy; the browser runs them when no server
 * is configured. PIN checks happen in the caller. Pure module: no clock, I/O, React or browser.
 */

import { takeId, type FaultReport, type OpsState } from './ops-state';
import { cancelPermit, confirmWorkDone, requestPermit, type Permit, type PermitRequestInput, type PermitResult } from './permits';
import { appendAudit, type AuditInput } from './registry';
import type { StaffUser } from './staff-auth';
import type { FaultCategory, FeederId } from './types';

export type OpsResult = { ok: true; ops: OpsState } | { ok: false; error: string };

export interface OpsContext {
  knownFeederIds: ReadonlySet<FeederId>;
  feederName: (id: FeederId) => string;
  nowMs: number;
}

export interface FaultReportInput {
  feederId: FeederId;
  category: FaultCategory;
  reason?: string;
  etaMs?: number;
  startMs: number;
}

const fail = (error: string): OpsResult => ({ ok: false, error });

function actorEntry(actor: StaffUser, action: string, summary: string, extra: Partial<AuditInput> = {}): AuditInput {
  return { actorId: actor.id, actorName: actor.name, actorRole: actor.role, action, summary, ...extra };
}

/** Appends one registry entry with a fresh id. */
export function withAudit(ops: OpsState, entry: AuditInput, nowMs: number): OpsState {
  const t = takeId(ops, 'A-');
  return { ...t.state, audit: appendAudit(t.state.audit, entry, nowMs, t.id) };
}

function replacePermit(ops: OpsState, permit: Permit): OpsState {
  return { ...ops, permits: ops.permits.map((p) => (p.id === permit.id ? permit : p)) };
}

function onPermit(
  ops: OpsState,
  permitId: string,
  run: (p: Permit) => PermitResult,
  audit: (p: Permit) => AuditInput,
  nowMs: number,
): OpsResult {
  const permit = ops.permits.find((p) => p.id === permitId);
  if (permit === undefined) return fail('Permit not found');
  const r = run(permit);
  if (!r.ok) return fail(r.error);
  return { ok: true, ops: withAudit(replacePermit(ops, r.permit), audit(r.permit), nowMs) };
}

export function linemanRequestPermit(ops: OpsState, actor: StaffUser, input: PermitRequestInput, ctx: OpsContext): OpsResult {
  if (actor.role !== 'LINEMAN') return fail('Only a lineman can do this');
  const t = takeId(ops, 'P-');
  const r = requestPermit(input, { id: actor.id, name: actor.name }, ctx.knownFeederIds, ctx.nowMs, t.id);
  if (!r.ok) return fail(r.error);
  const names = r.permit.feederIds.map(ctx.feederName).join(', ');
  const next = { ...t.state, permits: [...t.state.permits, r.permit] };
  return {
    ok: true,
    ops: withAudit(
      next,
      actorEntry(actor, 'PERMIT_REQUESTED', `Permit requested for ${r.permit.lane} (${names})`, { feederIds: r.permit.feederIds, reason: r.permit.reason }),
      ctx.nowMs,
    ),
  };
}

/** A lineman withdraws their own permit, or the operator withdraws any, before the work starts. */
export function withdrawPermit(ops: OpsState, actor: StaffUser, permitId: string, ctx: OpsContext): OpsResult {
  const permit = ops.permits.find((p) => p.id === permitId);
  if (permit !== undefined && actor.role === 'LINEMAN' && permit.requestedBy.id !== actor.id) return fail('This is not your permit');
  return onPermit(
    ops,
    permitId,
    (p) => cancelPermit(p, { id: actor.id, name: actor.name }, ctx.nowMs),
    (p) => actorEntry(actor, 'PERMIT_CANCELLED', `Cancelled permit ${p.id} for ${p.lane}`, { feederIds: p.feederIds }),
    ctx.nowMs,
  );
}

/** The requesting lineman confirms the work is finished. `pinOk` is the result of the caller's PIN check. */
export function linemanConfirmWork(ops: OpsState, actor: StaffUser, permitId: string, pinOk: boolean, ctx: OpsContext): OpsResult {
  if (actor.role !== 'LINEMAN') return fail('Only a lineman can do this');
  return onPermit(
    ops,
    permitId,
    (p) => confirmWorkDone(p, { id: actor.id, name: actor.name }, pinOk, ctx.nowMs),
    (p) => actorEntry(actor, 'PERMIT_WORK_CONFIRMED', `Confirmed that work for permit ${p.id} is finished`, { feederIds: p.feederIds }),
    ctx.nowMs,
  );
}

export function linemanReportFault(ops: OpsState, actor: StaffUser, input: FaultReportInput, ctx: OpsContext): OpsResult {
  if (actor.role !== 'LINEMAN') return fail('Only a lineman can do this');
  if (!actor.feederIds.includes(input.feederId)) return fail('A lineman can only report faults on their own feeders');
  if (input.category !== 'KNOWN' && input.category !== 'UNKNOWN') return fail('Unknown fault kind');
  if (!Number.isFinite(input.startMs)) return fail('Enter when the fault started');
  const reason = (input.reason ?? '').trim();
  if (input.category === 'KNOWN' && reason === '') return fail('Write the cause of a known fault');
  if (input.category === 'KNOWN' && !(input.etaMs !== undefined && Number.isFinite(input.etaMs) && input.etaMs > input.startMs)) {
    return fail('The repair estimate must be after the start');
  }
  if (reason.length > 200) return fail('Keep the cause under 200 characters');
  const t = takeId(ops, 'R-');
  const report: FaultReport = {
    id: t.id,
    feederId: input.feederId,
    category: input.category,
    startMs: input.startMs,
    ...(input.category === 'KNOWN' ? { reason, etaMs: input.etaMs as number } : {}),
    byId: actor.id,
    byName: actor.name,
    atMs: ctx.nowMs,
  };
  const next = { ...t.state, faultReports: [...t.state.faultReports, report] };
  return {
    ok: true,
    ops: withAudit(
      next,
      actorEntry(actor, 'FAULT_REPORTED', `Reported a ${input.category === 'KNOWN' ? 'known' : 'unknown'} fault on ${ctx.feederName(input.feederId)}`, {
        feederIds: [input.feederId],
        ...(reason ? { reason } : {}),
      }),
      ctx.nowMs,
    ),
  };
}

/** The ids of `prev` that `next` kept must come first and in order, so nothing old is changed or dropped
 * except the oldest entries trimmed by the cap. */
function appendOnly<T extends { id: string }>(prev: readonly T[], next: readonly T[]): { ok: boolean; added: T[] } {
  const nextIds = new Map(next.map((e, i) => [e.id, i]));
  const firstKept = prev.findIndex((e) => nextIds.has(e.id));
  const kept = firstKept < 0 ? [] : prev.slice(firstKept);
  for (let i = 0; i < kept.length; i += 1) {
    if (next[i] === undefined || next[i].id !== kept[i].id || JSON.stringify(next[i]) !== JSON.stringify(kept[i])) {
      return { ok: false, added: [] };
    }
  }
  if (firstKept < 0 && prev.length > 0) return { ok: false, added: [] };
  return { ok: true, added: next.slice(kept.length) };
}

/**
 * Checks an operator's write of the whole staff data. The registry and the publish history are
 * append-only, and new entries must be in the name of the signed-in operator. Returns a problem or undefined.
 */
export function checkOperatorWrite(prev: OpsState, next: OpsState, actorId: string): string | undefined {
  const audit = appendOnly(prev.audit, next.audit);
  if (!audit.ok) return 'The registry cannot be changed, only added to';
  if (audit.added.some((e) => e.actorId !== actorId)) return 'New registry entries must be in your own name';
  const pubs = appendOnly(prev.publishes, next.publishes);
  if (!pubs.ok) return 'The publish history cannot be changed, only added to';
  if (pubs.added.some((p) => p.byId !== actorId)) return 'New publish records must be in your own name';
  return undefined;
}
