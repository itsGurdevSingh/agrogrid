/**
 * Draft: operator changes wait here until the operator presses Publish. Farmers keep
 * seeing the published state. A draft is a list of operations; the "draft world" is the
 * published world with every operation applied in order, so the draft always stays
 * consistent with changes made meanwhile. Pure module: no clock, I/O, React or browser code.
 */

import { balanceOf, makeLedgerEntry, type LedgerEntry } from './balance';
import { overloadSpans, trimForCapacity, type TrimDirection } from './capacity';
import { reviseFaultEstimate, upgradeFault } from './fault-upgrade';
import { subtractSpans, totalMinutes, type TimeSpan } from './intervals';
import {
  approvePermit,
  closePermit,
  rejectPermit,
  requestPermit,
  type Evidence,
  type Permit,
  type PersonRef,
} from './permits';
import { validatePlannedCutInput, type PlannedCut } from './planned-cuts';
import type { StaffRole } from './registry';
import { editDeltaMinutes, effectiveSupplySpans, type SupplyEdit } from './supply-plan';
import type { Fault, FaultCategory, FeederId, RotationSequence } from './types';
import { validateFaultDetails } from './validation';

const MS_PER_MINUTE = 60_000;
export const MIN_WINDOW_MINUTES = 5;

/** Everything the draft can change. */
export interface World {
  edits: SupplyEdit[];
  faults: Fault[];
  plannedCuts: PlannedCut[];
  permits: Permit[];
  ledger: LedgerEntry[];
}

export type DraftOp = { id: string } & (
  | {
      kind: 'RESHAPE';
      feederId: FeederId;
      /** The window as it is now. Missing when a new window is drawn. */
      old?: TimeSpan;
      /** The window as it should be. Missing when the window is deleted. */
      next?: TimeSpan;
      /** Which way the window grew, to decide which neighbour is trimmed. */
      direction?: TrimDirection;
    }
  | { kind: 'FAULT_LOG'; feederId: FeederId; category: FaultCategory; reason?: string; etaMs?: number; startMs: number }
  | { kind: 'FAULT_ETA'; feederId: FeederId; etaMs: number }
  | { kind: 'FAULT_KNOWN'; feederId: FeederId; reason: string; etaMs?: number }
  | { kind: 'FAULT_RESOLVE'; feederId: FeederId }
  | { kind: 'CUT_ADD'; feederId: FeederId; startMs: number; endMs: number; note?: string }
  | { kind: 'PERMIT_CREATE'; feederIds: FeederId[]; lane: string; reason: string; startMs: number; endMs: number }
  | { kind: 'PERMIT_APPROVE'; permitId: string }
  | { kind: 'PERMIT_REJECT'; permitId: string; reason: string }
  | { kind: 'PERMIT_CLOSE'; permitId: string; evidence?: Evidence }
);

export interface DraftContext {
  rotation: RotationSequence;
  capacity: number;
  windowHours: number;
  nowMs: number;
  actor: { id: string; name: string; role: StaffRole };
  feederIds: readonly FeederId[];
  feederName: (id: FeederId) => string;
  time: (ms: number) => string;
}

export interface OpResult {
  world: World;
  error?: string;
}

const person = (ctx: DraftContext): PersonRef => ({ id: ctx.actor.id, name: ctx.actor.name });

function supplyOf(world: World, ctx: DraftContext, feederId: FeederId, from: number, to: number): TimeSpan[] {
  return effectiveSupplySpans(feederId, ctx.rotation, world.edits, from, to);
}

/** Adds one edit and the balance entry it causes. The edit is skipped when it changes nothing. */
function pushEdit(
  world: World,
  ctx: DraftContext,
  opId: string,
  n: number,
  feederId: FeederId,
  kind: 'ADD' | 'REMOVE',
  span: TimeSpan,
  note: string,
): World {
  const before = supplyOf(world, ctx, feederId, span.startMs, span.endMs);
  const delta = editDeltaMinutes(before, { kind, ...span });
  if (delta === 0) return world;
  const id = `${opId}-${n}`;
  const edit: SupplyEdit = { id, feederId, kind, startMs: span.startMs, endMs: span.endMs, byName: ctx.actor.name, note };
  const entry = makeLedgerEntry(
    { feederId, minutes: kind === 'ADD' ? -delta : delta, reason: note, source: 'EDIT', byName: ctx.actor.name },
    ctx.nowMs,
    ctx.windowHours,
    `L-${id}`,
  );
  return {
    ...world,
    edits: [...world.edits, edit],
    ledger: entry === undefined ? world.ledger : [...world.ledger, { ...entry, refId: id }],
  };
}

function reshape(world: World, ctx: DraftContext, op: Extract<DraftOp, { kind: 'RESHAPE' }>): OpResult {
  const { old, next } = op;
  if (next !== undefined && next.endMs - next.startMs < MIN_WINDOW_MINUTES * MS_PER_MINUTE) {
    return { world, error: `A window must be at least ${MIN_WINDOW_MINUTES} minutes` };
  }
  const name = ctx.feederName(op.feederId);
  let w = world;
  let n = 1;
  for (const part of subtractSpans(old ? [old] : [], next ? [next] : [])) {
    w = pushEdit(w, ctx, op.id, n++, op.feederId, 'REMOVE', part, `${name}: window shortened or moved`);
  }
  for (const part of subtractSpans(next ? [next] : [], old ? [old] : [])) {
    // Keep the load within capacity: trim the next upcoming section of other feeders.
    const others: Record<FeederId, TimeSpan[]> = {};
    for (const id of ctx.feederIds) {
      if (id !== op.feederId) others[id] = supplyOf(w, ctx, id, part.startMs, part.endMs);
    }
    const trims = trimForCapacity({ added: part, others, capacity: ctx.capacity, direction: op.direction ?? 'BOTH' });
    for (const t of trims) {
      w = pushEdit(w, ctx, op.id, n++, t.feederId, 'REMOVE', { startMs: t.startMs, endMs: t.endMs }, `Trimmed for ${name} (capacity ${ctx.capacity})`);
    }
    w = pushEdit(w, ctx, op.id, n++, op.feederId, 'ADD', part, `${name}: window added or extended`);
  }
  return { world: w };
}

function openFault(world: World, feederId: FeederId): Fault | undefined {
  return world.faults.find((f) => f.feederId === feederId && !f.resolved);
}

function replaceFault(world: World, fault: Fault): World {
  return { ...world, faults: world.faults.map((f) => (f.feederId === fault.feederId && !f.resolved ? fault : f)) };
}

function replacePermit(world: World, permit: Permit): World {
  return { ...world, permits: world.permits.map((p) => (p.id === permit.id ? permit : p)) };
}

/** Applies one operation. An operation that cannot apply returns the world unchanged and an error. */
export function applyOp(world: World, op: DraftOp, ctx: DraftContext): OpResult {
  const fail = (error: string): OpResult => ({ world, error });
  switch (op.kind) {
    case 'RESHAPE':
      return reshape(world, ctx, op);
    case 'FAULT_LOG': {
      if (openFault(world, op.feederId) !== undefined) return fail(`${ctx.feederName(op.feederId)} already has an open fault`);
      const check = validateFaultDetails({ category: op.category, reason: op.reason, etaMs: op.etaMs });
      if (!check.ok) return fail(check.error);
      const known = op.category === 'KNOWN' && op.etaMs !== undefined;
      if (known && (op.etaMs as number) <= op.startMs) return fail('The repair estimate must be after the start');
      const fault: Fault = {
        feederId: op.feederId,
        category: op.category,
        ...(known ? { reason: (op.reason ?? '').trim(), etaMs: op.etaMs as number } : {}),
        lostMinutes: known ? Math.max(1, Math.round(((op.etaMs as number) - op.startMs) / MS_PER_MINUTE)) : 1,
        outageStartMs: op.startMs,
        loggedAtMs: ctx.nowMs,
        resolved: false,
      };
      return { world: { ...world, faults: [...world.faults, fault] } };
    }
    case 'FAULT_ETA': {
      const f = openFault(world, op.feederId);
      if (f === undefined) return fail('No open fault on this feeder');
      const r = reviseFaultEstimate(f, op.etaMs);
      return r.ok ? { world: replaceFault(world, r.fault) } : fail(r.error);
    }
    case 'FAULT_KNOWN': {
      const f = openFault(world, op.feederId);
      if (f === undefined) return fail('No open fault on this feeder');
      const r = upgradeFault(f, op.reason, op.etaMs);
      return r.ok ? { world: replaceFault(world, r.fault) } : fail(r.error);
    }
    case 'FAULT_RESOLVE': {
      const f = openFault(world, op.feederId);
      if (f === undefined) return fail('No open fault on this feeder');
      const end = Math.max(ctx.nowMs, f.outageStartMs + MS_PER_MINUTE);
      const lost = totalMinutes(supplyOf(world, ctx, op.feederId, f.outageStartMs, end));
      const entry = makeLedgerEntry(
        { feederId: op.feederId, minutes: lost, reason: 'Supply lost during a fault', source: 'FAULT', byName: ctx.actor.name },
        ctx.nowMs,
        ctx.windowHours,
        `L-${op.id}`,
      );
      return {
        world: {
          ...replaceFault(world, { ...f, resolved: true, lostMinutes: Math.max(1, Math.round((end - f.outageStartMs) / MS_PER_MINUTE)) }),
          ledger: entry === undefined ? world.ledger : [...world.ledger, { ...entry, refId: op.id }],
        },
      };
    }
    case 'CUT_ADD': {
      const checked = validatePlannedCutInput(
        { feederId: op.feederId, kind: 'SCHEDULED', startMs: op.startMs, endMs: op.endMs, ...(op.note ? { note: op.note } : {}) },
        new Set(ctx.feederIds),
      );
      if (!checked.ok) return fail(checked.error);
      return { world: { ...world, plannedCuts: [...world.plannedCuts, { id: `draft-${op.id}`, ...checked.value }] } };
    }
    case 'PERMIT_CREATE': {
      // The operator opens a permit directly: it is requested and approved in one step.
      const requested = requestPermit(
        { feederIds: op.feederIds, lane: op.lane, reason: op.reason, startMs: op.startMs, endMs: op.endMs },
        person(ctx),
        new Set(ctx.feederIds),
        ctx.nowMs,
        `P-${op.id}`,
      );
      if (!requested.ok) return fail(requested.error);
      const approved = approvePermit(requested.permit, person(ctx), ctx.nowMs);
      return approved.ok ? { world: { ...world, permits: [...world.permits, approved.permit] } } : fail(approved.error);
    }
    case 'PERMIT_APPROVE':
    case 'PERMIT_REJECT':
    case 'PERMIT_CLOSE': {
      const p = world.permits.find((x) => x.id === op.permitId);
      if (p === undefined) return fail('Permit not found');
      const r =
        op.kind === 'PERMIT_APPROVE'
          ? approvePermit(p, person(ctx), ctx.nowMs)
          : op.kind === 'PERMIT_REJECT'
            ? rejectPermit(p, person(ctx), op.reason, ctx.nowMs)
            : closePermit(p, person(ctx), ctx.nowMs, op.evidence);
      return r.ok ? { world: replacePermit(world, r.permit) } : fail(r.error);
    }
  }
}

export interface DraftResult {
  world: World;
  /** Operations that could not be applied, with the reason. */
  errors: Array<{ opId: string; error: string }>;
}

/** The draft world: `published` with every operation applied in order. */
export function applyDraft(published: World, ops: readonly DraftOp[], ctx: DraftContext): DraftResult {
  let world = published;
  const errors: DraftResult['errors'] = [];
  for (const op of ops) {
    const r = applyOp(world, op, ctx);
    if (r.error !== undefined) errors.push({ opId: op.id, error: r.error });
    world = r.world;
  }
  return { world, errors };
}

/** One line in plain words for an operation. */
export function describeOp(op: DraftOp, ctx: DraftContext, permits: readonly Permit[] = []): string {
  const span = (s: TimeSpan): string => `${ctx.time(s.startMs)} to ${ctx.time(s.endMs)}`;
  switch (op.kind) {
    case 'RESHAPE': {
      const name = ctx.feederName(op.feederId);
      if (op.old !== undefined && op.next !== undefined) return `${name}: ${span(op.old)} becomes ${span(op.next)}`;
      if (op.next !== undefined) return `${name}: new window ${span(op.next)}`;
      return `${name}: remove window ${op.old ? span(op.old) : ''}`;
    }
    case 'FAULT_LOG':
      return `${op.category === 'KNOWN' ? 'Known' : 'Unknown'} fault on ${ctx.feederName(op.feederId)}`;
    case 'FAULT_ETA':
      return `New repair estimate for ${ctx.feederName(op.feederId)}: ${ctx.time(op.etaMs)}`;
    case 'FAULT_KNOWN':
      return `Fault on ${ctx.feederName(op.feederId)} becomes known: ${op.reason}`;
    case 'FAULT_RESOLVE':
      return `Resolve the fault on ${ctx.feederName(op.feederId)}`;
    case 'CUT_ADD':
      return `Scheduled cut on ${ctx.feederName(op.feederId)}: ${ctx.time(op.startMs)} to ${ctx.time(op.endMs)}`;
    case 'PERMIT_CREATE':
      return `Permit work on ${op.feederIds.map((id) => ctx.feederName(id)).join(', ')}: ${op.lane}, ${ctx.time(op.startMs)} to ${ctx.time(op.endMs)}`;
    case 'PERMIT_APPROVE':
      return `Approve permit ${permits.find((p) => p.id === op.permitId)?.lane ?? op.permitId}`;
    case 'PERMIT_REJECT':
      return `Reject permit ${permits.find((p) => p.id === op.permitId)?.lane ?? op.permitId}`;
    case 'PERMIT_CLOSE':
      return `Revoke permit ${permits.find((p) => p.id === op.permitId)?.lane ?? op.permitId}`;
  }
}

/** Minutes each feeder's balance changes by when the draft is published. */
export function balanceChanges(published: World, draft: World, feederIds: readonly FeederId[], nowMs: number): Record<FeederId, number> {
  const out: Record<FeederId, number> = {};
  for (const id of feederIds) out[id] = balanceOf(draft.ledger, id, nowMs) - balanceOf(published.ledger, id, nowMs);
  return out;
}

/** Effective supply of every feeder in `from`..`to`, for the load check. */
export function supplyByFeeder(world: World, ctx: DraftContext, from: number, to: number): Record<FeederId, TimeSpan[]> {
  const out: Record<FeederId, TimeSpan[]> = {};
  for (const id of ctx.feederIds) out[id] = supplyOf(world, ctx, id, from, to);
  return out;
}

/** Where the load would pass capacity inside `from`..`to`. Publishing is blocked when this is not empty. */
export function capacityProblems(world: World, ctx: DraftContext, from: number, to: number): TimeSpan[] {
  return overloadSpans(supplyByFeeder(world, ctx, from, to), ctx.capacity);
}

// ---------------------------------------------------------------------------
// Checking a draft that arrives from outside (the server receives it from the browser)
// ---------------------------------------------------------------------------

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown, max = 500): v is string => typeof v === 'string' && v.length <= max;
const isSpan = (v: unknown): v is TimeSpan =>
  typeof v === 'object' && v !== null && isNum((v as TimeSpan).startMs) && isNum((v as TimeSpan).endMs);

function cleanOp(raw: unknown): DraftOp | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const o = raw as Record<string, unknown>;
  if (!isStr(o.id, 40)) return null;
  const id = o.id;
  switch (o.kind) {
    case 'RESHAPE': {
      if (!isStr(o.feederId, 60)) return null;
      if (o.old !== undefined && !isSpan(o.old)) return null;
      if (o.next !== undefined && !isSpan(o.next)) return null;
      if (o.old === undefined && o.next === undefined) return null;
      const dir = o.direction;
      if (dir !== undefined && dir !== 'LEFT' && dir !== 'RIGHT' && dir !== 'BOTH') return null;
      return {
        id,
        kind: 'RESHAPE',
        feederId: o.feederId,
        ...(o.old === undefined ? {} : { old: { startMs: (o.old as TimeSpan).startMs, endMs: (o.old as TimeSpan).endMs } }),
        ...(o.next === undefined ? {} : { next: { startMs: (o.next as TimeSpan).startMs, endMs: (o.next as TimeSpan).endMs } }),
        ...(dir === undefined ? {} : { direction: dir }),
      };
    }
    case 'FAULT_LOG':
      if (!isStr(o.feederId, 60) || (o.category !== 'KNOWN' && o.category !== 'UNKNOWN') || !isNum(o.startMs)) return null;
      if (o.reason !== undefined && !isStr(o.reason, 200)) return null;
      if (o.etaMs !== undefined && !isNum(o.etaMs)) return null;
      return {
        id,
        kind: 'FAULT_LOG',
        feederId: o.feederId,
        category: o.category,
        startMs: o.startMs,
        ...(o.reason === undefined ? {} : { reason: o.reason as string }),
        ...(o.etaMs === undefined ? {} : { etaMs: o.etaMs as number }),
      };
    case 'FAULT_ETA':
      return isStr(o.feederId, 60) && isNum(o.etaMs) ? { id, kind: 'FAULT_ETA', feederId: o.feederId, etaMs: o.etaMs } : null;
    case 'FAULT_KNOWN':
      if (!isStr(o.feederId, 60) || !isStr(o.reason, 200)) return null;
      if (o.etaMs !== undefined && !isNum(o.etaMs)) return null;
      return { id, kind: 'FAULT_KNOWN', feederId: o.feederId, reason: o.reason, ...(o.etaMs === undefined ? {} : { etaMs: o.etaMs as number }) };
    case 'FAULT_RESOLVE':
      return isStr(o.feederId, 60) ? { id, kind: 'FAULT_RESOLVE', feederId: o.feederId } : null;
    case 'CUT_ADD':
      if (!isStr(o.feederId, 60) || !isNum(o.startMs) || !isNum(o.endMs)) return null;
      if (o.note !== undefined && !isStr(o.note, 200)) return null;
      return { id, kind: 'CUT_ADD', feederId: o.feederId, startMs: o.startMs, endMs: o.endMs, ...(o.note === undefined ? {} : { note: o.note as string }) };
    case 'PERMIT_CREATE':
      if (!Array.isArray(o.feederIds) || !o.feederIds.every((f) => isStr(f, 60)) || o.feederIds.length > 10) return null;
      if (!isStr(o.lane, 200) || !isStr(o.reason, 200) || !isNum(o.startMs) || !isNum(o.endMs)) return null;
      return { id, kind: 'PERMIT_CREATE', feederIds: o.feederIds as string[], lane: o.lane, reason: o.reason, startMs: o.startMs, endMs: o.endMs };
    case 'PERMIT_APPROVE':
      return isStr(o.permitId, 60) ? { id, kind: 'PERMIT_APPROVE', permitId: o.permitId } : null;
    case 'PERMIT_REJECT':
      return isStr(o.permitId, 60) && isStr(o.reason, 300) ? { id, kind: 'PERMIT_REJECT', permitId: o.permitId, reason: o.reason } : null;
    case 'PERMIT_CLOSE': {
      if (!isStr(o.permitId, 60)) return null;
      const ev = o.evidence as Record<string, unknown> | undefined;
      if (ev === undefined) return { id, kind: 'PERMIT_CLOSE', permitId: o.permitId };
      if (ev.kind === 'LETTER' && isStr(ev.letter, 4000)) return { id, kind: 'PERMIT_CLOSE', permitId: o.permitId, evidence: { kind: 'LETTER', letter: ev.letter } };
      if (ev.kind === 'IMAGE' && isStr(ev.imageDataUrl, 1_500_000)) {
        return { id, kind: 'PERMIT_CLOSE', permitId: o.permitId, evidence: { kind: 'IMAGE', imageDataUrl: ev.imageDataUrl } };
      }
      return null;
    }
    default:
      return null;
  }
}

/** A draft from outside with every field checked, or null when any operation is malformed. */
export function sanitizeDraftOps(raw: unknown): DraftOp[] | null {
  if (!Array.isArray(raw) || raw.length > 500) return null;
  const out: DraftOp[] = [];
  for (const r of raw) {
    const op = cleanOp(r);
    if (op === null) return null;
    out.push(op);
  }
  return out;
}
