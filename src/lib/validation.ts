/**
 * Hand-rolled, non-throwing validators for domain shapes and stored data.
 * Pure: no React, browser, clock, or random dependencies.
 */

import type {
  AlertSubscriptions,
  BlockId,
  CompensationWindow,
  Coord,
  DemoClock,
  Fault,
  Feeder,
  FeederStatus,
  OperatorLogEntry,
  RotationSequence,
  SubstationState,
  Watchlist,
} from './types';

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string; field?: string; feederId?: string };

type Obj = Record<string, unknown>;

const STATUSES: readonly FeederStatus[] = ['ACTIVE', 'QUEUED', 'FAULT', 'COMPENSATION'];
const BLOCKS: readonly BlockId[] = ['A', 'B', 'C', 'IDLE'];
const PHONE_RE = /^\+?[0-9][0-9()\s-]{4,19}$/;

function fail(error: string, field?: string, feederId?: string): { ok: false; error: string; field?: string; feederId?: string } {
  const r: { ok: false; error: string; field?: string; feederId?: string } = { ok: false, error };
  if (field !== undefined) r.field = field;
  if (feederId !== undefined) r.feederId = feederId;
  return r;
}

function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isInt(v: unknown): v is number {
  return isFiniteNum(v) && Number.isInteger(v);
}

function isNonEmptyStr(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

function isCoord(v: unknown): v is Coord {
  return (
    Array.isArray(v) &&
    v.length >= 2 &&
    isFiniteNum(v[0]) &&
    isFiniteNum(v[1]) &&
    v[0] >= -180 &&
    v[0] <= 180 &&
    v[1] >= -90 &&
    v[1] <= 90
  );
}

function isLocalizedName(v: unknown): boolean {
  return isObj(v) && isNonEmptyStr(v.en) && isNonEmptyStr(v.pa);
}

function checkPolygon(v: unknown): string | null {
  if (!isObj(v) || v.type !== 'Polygon') return 'must be a GeoJSON Polygon';
  const rings = v.coordinates;
  if (!Array.isArray(rings) || rings.length < 1) return 'must have at least one ring';
  for (const ring of rings) {
    if (!Array.isArray(ring) || ring.length < 4) return 'ring must have at least 4 positions';
    if (!ring.every(isCoord)) return 'ring contains an invalid coordinate';
    const first = ring[0] as number[];
    const last = ring[ring.length - 1] as number[];
    if (first[0] !== last[0] || first[1] !== last[1]) return 'ring must be closed';
  }
  return null;
}

function checkLine(v: unknown): string | null {
  if (!isObj(v) || v.type !== 'LineString') return 'must be a GeoJSON LineString';
  const c = v.coordinates;
  if (!Array.isArray(c) || c.length < 2) return 'must have at least 2 positions';
  if (!c.every(isCoord)) return 'contains an invalid coordinate';
  return null;
}

/** Validates a Feeder. `value` is the input narrowed to Feeder. */
export function validateFeeder(input: unknown): ValidationResult<Feeder> {
  if (!isObj(input)) return fail('Feeder must be an object');
  const id = input.id;
  if (!isNonEmptyStr(id)) return fail('Feeder id must be a non-empty string', 'id');
  const bad = (field: string, msg: string) => fail(`${field}: ${msg}`, field, id);

  if (!isLocalizedName(input.name)) return bad('name', 'must have non-empty en and pa strings');

  const polyErr = checkPolygon(input.boundary);
  if (polyErr) return bad('boundary', polyErr);
  const lineErr = checkLine(input.line);
  if (lineErr) return bad('line', lineErr);

  const lm = input.landmarks;
  if (!Array.isArray(lm) || lm.length < 2) return bad('landmarks', 'must contain at least 2 landmarks');
  for (const l of lm) {
    if (!isObj(l) || !isLocalizedName(l.name) || !isCoord(l.coord)) {
      return bad('landmarks', 'each landmark needs en/pa names and a coordinate');
    }
  }

  const tr = input.transformers;
  if (!Array.isArray(tr) || tr.length < 2) return bad('transformers', 'must contain at least 2 transformers');
  for (const t of tr) {
    if (!isObj(t) || !isNonEmptyStr(t.id) || !isCoord(t.coord)) {
      return bad('transformers', 'each transformer needs an id and a coordinate');
    }
  }

  const lineman = input.lineman;
  if (!isObj(lineman) || !isNonEmptyStr(lineman.name)) return bad('lineman', 'must have a non-empty name');
  if (typeof lineman.phone !== 'string' || !PHONE_RE.test(lineman.phone.trim())) {
    return bad('lineman', 'must have a valid phone number');
  }

  if (!STATUSES.includes(input.status as FeederStatus)) return bad('status', 'must be ACTIVE, QUEUED, FAULT or COMPENSATION');
  if (!isInt(input.queuePosition) || input.queuePosition < 1 || input.queuePosition > 4) {
    return bad('queuePosition', 'must be an integer from 1 to 4');
  }
  if (!BLOCKS.includes(input.initialSlot as BlockId)) return bad('initialSlot', 'must be A, B, C or IDLE');

  return { ok: true, value: input as unknown as Feeder };
}

/** Validates a Fault. */
export function validateFault(input: unknown): ValidationResult<Fault> {
  if (!isObj(input)) return fail('Fault must be an object');
  if (!isNonEmptyStr(input.feederId)) return fail('feederId must be a non-empty string', 'feederId');
  const fid = input.feederId;
  const bad = (field: string, msg: string) => fail(`${field}: ${msg}`, field, fid);

  if (input.category !== 'KNOWN' && input.category !== 'UNKNOWN') return bad('category', 'must be KNOWN or UNKNOWN');
  if (!isInt(input.lostMinutes) || input.lostMinutes < 1) return bad('lostMinutes', 'must be a whole number of at least 1');
  if (!isFiniteNum(input.outageStartMs)) return bad('outageStartMs', 'must be a finite number');
  if (!isFiniteNum(input.loggedAtMs)) return bad('loggedAtMs', 'must be a finite number');
  if (typeof input.resolved !== 'boolean') return bad('resolved', 'must be a boolean');

  if (input.category === 'KNOWN') {
    if (!isNonEmptyStr(input.reason)) return bad('reason', 'is required for a Known fault');
    if (!isFiniteNum(input.etaMs)) return bad('etaMs', 'is required for a Known fault');
  } else {
    if (input.reason !== undefined && typeof input.reason !== 'string') return bad('reason', 'must be a string');
    if (input.etaMs !== undefined && !isFiniteNum(input.etaMs)) return bad('etaMs', 'must be a finite number');
  }

  return { ok: true, value: input as unknown as Fault };
}

function checkCompensation(v: unknown): boolean {
  return (
    isObj(v) &&
    isFiniteNum(v.startMs) &&
    isFiniteNum(v.endMs) &&
    isInt(v.durationMin) &&
    v.durationMin >= 0 &&
    v.endMs >= v.startMs
  );
}

function checkLogEntry(v: unknown): boolean {
  return (
    isObj(v) &&
    isFiniteNum(v.atMs) &&
    typeof v.feederId === 'string' &&
    typeof v.action === 'string' &&
    (v.overload === undefined || typeof v.overload === 'boolean')
  );
}

function checkDemoClock(v: unknown): v is DemoClock {
  return (
    isObj(v) &&
    (v.mode === 'device' || v.mode === 'fixed') &&
    isFiniteNum(v.fixedAtMs) &&
    isFiniteNum(v.epochMs) &&
    isFiniteNum(v.speedMultiplier) &&
    v.speedMultiplier > 0
  );
}

function checkRotation(v: unknown, known: Set<string>): string | null {
  if (!isObj(v)) return 'must be an object';
  const slots = v.slots;
  if (!Array.isArray(slots) || slots.length !== 4) return 'slots must have exactly 4 entries';
  if (!slots.every((s) => typeof s === 'string')) return 'slots must be feeder ids';
  if (new Set(slots).size !== 4) return 'slots must be distinct';
  if (!slots.every((s) => known.has(s as string))) return 'slots must reference known feeders';
  if (!isInt(v.effectiveFromDay)) return 'effectiveFromDay must be an integer';
  return null;
}

/**
 * Validates a stored substation state (e.g. parsed from localStorage).
 * Never throws, whatever the input.
 */
export function validateSubstationState(input: unknown): ValidationResult<SubstationState> {
  try {
    if (!isObj(input)) return fail('Substation state must be an object');

    const feeders = input.feeders;
    if (!isObj(feeders)) return fail('feeders must be an object', 'feeders');
    const ids = Object.keys(feeders);
    if (ids.length !== 4) return fail('feeders must contain exactly 4 feeders', 'feeders');
    for (const key of ids) {
      const r = validateFeeder(feeders[key]);
      if (!r.ok) return fail(r.error, r.field ? `feeders.${r.field}` : 'feeders', r.feederId ?? key);
      if (r.value.id !== key) return fail('feeder key must equal feeder id', 'feeders', key);
    }
    const known = new Set(ids);

    if (!Array.isArray(input.faults)) return fail('faults must be an array', 'faults');
    for (const f of input.faults) {
      const r = validateFault(f);
      if (!r.ok) return fail(r.error, r.field ? `faults.${r.field}` : 'faults', r.feederId);
      if (!known.has(r.value.feederId)) return fail('fault references an unknown feeder', 'faults', r.value.feederId);
    }

    const comp = input.compensation;
    if (!isObj(comp)) return fail('compensation must be an object', 'compensation');
    for (const key of Object.keys(comp)) {
      if (!known.has(key)) return fail('compensation references an unknown feeder', 'compensation', key);
      if (comp[key] !== undefined && comp[key] !== null && !checkCompensation(comp[key])) {
        return fail('invalid compensation window', 'compensation', key);
      }
    }

    const rotErr = checkRotation(input.rotation, known);
    if (rotErr) return fail(`rotation: ${rotErr}`, 'rotation');

    if (!Array.isArray(input.operatorLog) || !input.operatorLog.every(checkLogEntry)) {
      return fail('operatorLog must be an array of valid entries', 'operatorLog');
    }
    if (!checkDemoClock(input.demoClock)) return fail('invalid demoClock', 'demoClock');

    return { ok: true, value: input as unknown as SubstationState };
  } catch {
    return fail('Unreadable substation state');
  }
}

function validateIdList(input: unknown, label: string): ValidationResult<{ feederIds: string[] }> {
  if (!isObj(input)) return fail(`${label} must be an object`);
  const ids = input.feederIds;
  if (!Array.isArray(ids)) return fail('feederIds must be an array', 'feederIds');
  for (const id of ids) {
    if (!isNonEmptyStr(id)) return fail('feederIds must contain only non-empty strings', 'feederIds');
  }
  if (new Set(ids as string[]).size !== ids.length) return fail('feederIds must not contain duplicates', 'feederIds');
  return { ok: true, value: { feederIds: ids as string[] } };
}

/** Validates a stored Watchlist. Non-throwing. */
export function validateWatchlist(input: unknown): ValidationResult<Watchlist> {
  return validateIdList(input, 'Watchlist');
}

/** Validates stored Alert_Subscriptions. Non-throwing. */
export function validateSubscriptions(input: unknown): ValidationResult<AlertSubscriptions> {
  return validateIdList(input, 'Alert subscriptions');
}

// ---------------------------------------------------------------------------
// Fault-form validators (Requirements 12.2, 12.3, 12.4)
// ---------------------------------------------------------------------------

export type LostMinutesResult =
  | { ok: true; value: number }
  | { ok: false; code: 'NOT_WHOLE_NUMBER' | 'EXCEEDS_REMAINING'; maxMinutes?: number };

/** Accepts exactly the finite whole numbers >= 1 (Requirement 12.3). Non-throwing. */
export function validateLostMinutes(input: unknown): LostMinutesResult {
  if (!isInt(input) || input < 1) return { ok: false, code: 'NOT_WHOLE_NUMBER' };
  return { ok: true, value: input };
}

/**
 * Validates lost minutes against the minutes remaining in the block
 * (Requirements 12.3, 12.4). A rejection for exceeding the bound reports
 * `maxMinutes` (the remaining block minutes). Non-throwing.
 */
export function validateLostMinutesWithinBlock(input: unknown, remainingBlockMinutes: unknown): LostMinutesResult {
  const base = validateLostMinutes(input);
  if (!base.ok) return base;
  const max = isFiniteNum(remainingBlockMinutes) ? Math.max(0, Math.floor(remainingBlockMinutes)) : 0;
  if (base.value > max) return { ok: false, code: 'EXCEEDS_REMAINING', maxMinutes: max };
  return base;
}

export interface KnownFaultDetailsInput {
  category: unknown;
  reason?: unknown;
  etaMs?: unknown;
}

export type FaultDetailsResult =
  | { ok: true }
  | { ok: false; field: 'category' | 'reason' | 'etaMs'; error: string };

/** A Known fault requires a non-blank reason and a finite ETA (Requirement 12.2). Non-throwing. */
export function validateFaultDetails(input: KnownFaultDetailsInput): FaultDetailsResult {
  if (!isObj(input)) return { ok: false, field: 'category', error: 'category must be KNOWN or UNKNOWN' };
  if (input.category === 'UNKNOWN') return { ok: true };
  if (input.category !== 'KNOWN') return { ok: false, field: 'category', error: 'category must be KNOWN or UNKNOWN' };
  if (!isNonEmptyStr(input.reason)) return { ok: false, field: 'reason', error: 'reason is required for a Known fault' };
  if (!isFiniteNum(input.etaMs)) return { ok: false, field: 'etaMs', error: 'ETA is required for a Known fault' };
  return { ok: true };
}

// Re-exported for consumers that need these shapes alongside validators.
export type { CompensationWindow, OperatorLogEntry, RotationSequence };
