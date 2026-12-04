/**
 * Substation store: the single shared state for feeders, faults, compensation,
 * rotation, operator log and Demo_Clock.
 *
 * - Persists to localStorage (`agrogrid.substation.v1`) on every mutation and
 *   restores on start. Malformed stored state falls back to Seed_Data and sets
 *   `resetNotice` on the snapshot (Requirements 14.3-14.5).
 * - Syncs across tabs through the `storage` event (Requirement 14.2).
 * - Diffs old/new derived state after every change and emits StateTransition
 *   objects to transition listeners (Requirements 11.9, 12.7, 13.5).
 * - Contains no scheduling arithmetic: every schedule/compensation decision is
 *   delegated to `src/lib`.
 * - SSR safe: nothing touches `window` at import time. The API is compatible
 *   with `useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)`;
 *   snapshots are replaced only when state changes, so they are stable.
 */

import type { StateTransition } from '../lib/alerts';
import { migrateLegacyFeederId } from '../lib/migrate';
import { computeNow } from '../lib/clock';
import {
  advanceRotation,
  assignmentsForDay,
  computeQueueOrder,
  projectedStartTime,
  rotationDayFor,
} from '../lib/schedule-engine';
import { canUpgrade, reviseFaultEstimate, upgradeFault } from '../lib/fault-upgrade';
import { resolveFeederStatus } from '../lib/feeder-status';
import {
  sanitizePlannedCuts,
  validatePlannedCutInput,
  type PlannedCutInput,
} from '../lib/planned-cuts';
import {
  DEFAULT_SUBSTATION_ID,
  SEED_SUBSTATIONS,
  getSubstation,
  loadSubstationSeed,
} from '../lib/seed';
import type {
  CompensationWindow,
  DemoClock,
  Fault,
  FaultCategory,
  Feeder,
  FeederId,
  FeederStatus,
  OperatorLogEntry,
  RotationSequence,
  SubstationState,
} from '../lib/types';
import {
  validateFaultDetails,
  validateSubstationState,
} from '../lib/validation';

export type { StateTransition };

/** Pre-multi-substation key. Read by the one-time migration (task 67.2); never written or removed. */
export const LEGACY_SUBSTATION_STORAGE_KEY = 'agrogrid.substation.v1';

const SUBSTATION_KEY_PREFIX = `${LEGACY_SUBSTATION_STORAGE_KEY}.`;

/** localStorage key holding one substation's state. */
export function substationStorageKey(substationId: string): string {
  return `${SUBSTATION_KEY_PREFIX}${substationId}`;
}

function substationIdFromKey(key: string): string | null {
  if (!key.startsWith(SUBSTATION_KEY_PREFIX)) return null;
  const id = key.slice(SUBSTATION_KEY_PREFIX.length);
  return id.length > 0 ? id : null;
}

/** Operator-forced statuses (power toggle). Cleared by faults, rotation and reset. */
export type StatusOverrides = Partial<Record<FeederId, 'ACTIVE' | 'QUEUED'>>;

export interface SubstationSnapshot {
  readonly state: SubstationState;
  readonly overrides: StatusOverrides;
  /** True when stored state was malformed and Seed_Data was loaded instead. */
  readonly resetNotice: boolean;
}

export interface MutationOptions {
  /** Explicit "now" (epoch ms). Defaults to the Demo_Clock applied to the device time. */
  nowMs?: number;
}

export type MutationResult =
  | { ok: true; transitions: StateTransition[] }
  | {
      ok: false;
      code:
        | 'UNKNOWN_SUBSTATION'
        | 'UNKNOWN_FEEDER'
        | 'FEEDER_FAULT'
        | 'OVERLOAD_WARNING'
        | 'INVALID_FAULT'
        | 'NOT_UPGRADABLE'
        | 'NO_UNRESOLVED_FAULT'
        | 'UNRESOLVED_FAULT'
        | 'INVALID_CLOCK'
        | 'INVALID_CUT'
        | 'UNKNOWN_CUT';
      message: string;
      /** OVERLOAD_WARNING: the feeders that are already ACTIVE. */
      activeFeederIds?: FeederId[];
      /** UNRESOLVED_FAULT: feeders with unresolved faults. */
      faultedFeederIds?: FeederId[];
      /** INVALID_FAULT: offending form field. */
      field?: string;
      /** INVALID_FAULT: maximum lost minutes allowed. */
      maxMinutes?: number;
    };

export interface LogFaultInput {
  feederId: FeederId;
  category: FaultCategory;
  reason?: string;
  etaMs?: number;
  lostMinutes: number;
  outageStartMs: number;
}

export type SetClockInput =
  | { mode: 'device' }
  | { mode: 'fixed'; fixedAtMs: number; speedMultiplier: number };

// ---------------------------------------------------------------------------
// Internal model
// ---------------------------------------------------------------------------

interface Core {
  state: SubstationState;
  overrides: StatusOverrides;
}

type Listener = () => void;
type TransitionListener = (transitions: StateTransition[]) => void;

/** One snapshot per substation, created lazily; replaced only when that substation's state changes. */
const snapshots = new Map<string, SubstationSnapshot>();
const serverSnapshots = new Map<string, SubstationSnapshot>();
const listeners = new Map<string, Set<Listener>>();
const transitionListeners = new Set<TransitionListener>();
let storageAttached = false;
/** Called after every local mutation (not after applying a server copy). Used by the server sync. */
const localCommitListeners = new Set<(substationId: string) => void>();

export function onLocalCommit(listener: (substationId: string) => void): () => void {
  localCommitListeners.add(listener);
  return () => {
    localCommitListeners.delete(listener);
  };
}

function seedCore(substationId: string): Core {
  const seed = loadSubstationSeed(substationId);
  if (!seed.ok) throw new Error(`Seed_Data invalid: ${seed.error} (${seed.field})`);
  return { state: seed.value, overrides: {} };
}

function toSnapshot(core: Core, resetNotice: boolean): SubstationSnapshot {
  return { state: core.state, overrides: core.overrides, resetNotice };
}

// ---------------------------------------------------------------------------
// Derived state (delegates to src/lib)
// ---------------------------------------------------------------------------

function unresolvedFaults(state: SubstationState, feederId: FeederId): Fault[] {
  return state.faults.filter((f) => f.feederId === feederId && !f.resolved);
}

function effectiveStatuses(core: Core, nowMs: number): Record<FeederId, FeederStatus> {
  const out: Record<FeederId, FeederStatus> = {};
  for (const id of Object.keys(core.state.feeders)) {
    out[id] = resolveFeederStatus({
      feederId: id,
      rotation: core.state.rotation,
      nowMs,
      compensation: core.state.compensation[id],
      hasUnresolvedFault: unresolvedFaults(core.state, id).length > 0,
      override: core.overrides[id],
    });
  }
  return out;
}
/** Effective feeder statuses at `nowMs` (faults > operator override > compensation > schedule). */
export function getEffectiveStatuses(
  snapshot: SubstationSnapshot,
  nowMs: number,
): Record<FeederId, FeederStatus> {
  return effectiveStatuses(snapshot, nowMs);
}

/** Queue order of all feeders at `nowMs`. */
export function getQueueOrder(snapshot: SubstationSnapshot, nowMs: number): FeederId[] {
  return computeQueueOrder(snapshot.state.rotation, nowMs, effectiveStatuses(snapshot, nowMs));
}

/** The sequence the Rotate Shift control would produce (for the confirmation preview). */
export function previewRotation(snapshot: SubstationSnapshot): RotationSequence {
  return advanceRotation(snapshot.state.rotation, 1);
}

/** Demo_Clock "now" for a snapshot given the device time. */
export function getNowMs(snapshot: SubstationSnapshot, realNowMs: number): number {
  return computeNow(snapshot.state.demoClock, realNowMs);
}

/** Refreshes the cached `status` and `queuePosition` on every feeder. */
function withCachedFeederFields(core: Core, nowMs: number): Core {
  const statuses = effectiveStatuses(core, nowMs);
  const order = computeQueueOrder(core.state.rotation, nowMs, statuses);
  const feeders: Record<FeederId, Feeder> = {};
  for (const [id, feeder] of Object.entries(core.state.feeders)) {
    feeders[id] = { ...feeder, status: statuses[id], queuePosition: order.indexOf(id) + 1 };
  }
  return { ...core, state: { ...core.state, feeders } };
}

function sameWindow(a: CompensationWindow | undefined, b: CompensationWindow | undefined): boolean {
  if (a === undefined || b === undefined) return a === b;
  return a.startMs === b.startMs && a.endMs === b.endMs && a.durationMin === b.durationMin;
}

/**
 * Transitions between two states. Old and new are each evaluated at their own
 * "now" so a Demo_Clock jump surfaces status flips. Schedule changes compare
 * both rotations at the new "now".
 */
export function diffTransitions(
  oldCore: Core,
  oldNowMs: number,
  newCore: Core,
  newNowMs: number,
): StateTransition[] {
  const oldStatus = effectiveStatuses(oldCore, oldNowMs);
  const newStatus = effectiveStatuses(newCore, newNowMs);
  const oldDay = rotationDayFor(newNowMs);
  const oldAssign = assignmentsForDay(oldCore.state.rotation, oldDay);
  const newAssign = assignmentsForDay(newCore.state.rotation, oldDay);
  const out: StateTransition[] = [];

  for (const id of Object.keys(newCore.state.feeders)) {
    if (!(id in oldCore.state.feeders)) continue;
    const before = oldStatus[id];
    const after = newStatus[id];
    const oldComp = oldCore.state.compensation[id];
    const newComp = newCore.state.compensation[id];

    if (after === 'ACTIVE' && before !== 'ACTIVE') {
      out.push({ feederId: id, kind: 'ACTIVE', atMs: newNowMs });
    }
    if (
      after === 'FAULT' &&
      (before !== 'FAULT' ||
        unresolvedFaults(newCore.state, id).length > unresolvedFaults(oldCore.state, id).length)
    ) {
      out.push({ feederId: id, kind: 'FAULT', atMs: newNowMs });
    }
    if (
      (newComp !== undefined && !sameWindow(oldComp, newComp)) ||
      (after === 'COMPENSATION' && before !== 'COMPENSATION')
    ) {
      out.push({ feederId: id, kind: 'COMPENSATION', atMs: newNowMs });
    }
    const startChanged =
      projectedStartTime(id, oldCore.state.rotation, newNowMs) !==
      projectedStartTime(id, newCore.state.rotation, newNowMs);
    const blockChanged = oldAssign[id] !== newAssign[id];
    const compShifted =
      oldComp !== undefined && newComp !== undefined && oldComp.startMs !== newComp.startMs;
    if (startChanged || blockChanged || compShifted) {
      out.push({ feederId: id, kind: 'SCHEDULE_CHANGE', atMs: newNowMs });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Persistence
// ---------------------------------------------------------------------------

function serialize(core: Core): string {
  return JSON.stringify({ ...core.state, statusOverrides: core.overrides });
}

type ParseResult = { kind: 'absent' } | { kind: 'ok'; core: Core } | { kind: 'malformed' };

function parseStored(raw: string | null): ParseResult {
  if (raw === null) return { kind: 'absent' };
  try {
    const parsed: unknown = JSON.parse(raw);
    const checked = validateSubstationState(parsed);
    if (!checked.ok) return { kind: 'malformed' };
    const v = checked.value;
    const known = new Set(Object.keys(v.feeders));

    const compensation: Record<FeederId, CompensationWindow | undefined> = {};
    for (const [id, w] of Object.entries(v.compensation)) {
      if (w !== undefined && w !== null) compensation[id] = w;
    }
    const overrides: StatusOverrides = {};
    const rawOverrides = (parsed as { statusOverrides?: unknown }).statusOverrides;
    if (typeof rawOverrides === 'object' && rawOverrides !== null) {
      for (const [id, s] of Object.entries(rawOverrides as Record<string, unknown>)) {
        if (known.has(id) && (s === 'ACTIVE' || s === 'QUEUED')) overrides[id] = s;
      }
    }
    return {
      kind: 'ok',
      core: {
        state: {
          feeders: v.feeders,
          faults: v.faults,
          compensation,
          rotation: v.rotation,
          operatorLog: v.operatorLog,
          demoClock: v.demoClock,
          plannedCuts: sanitizePlannedCuts((parsed as { plannedCuts?: unknown }).plannedCuts, known),
        },
        overrides,
      },
    };
  } catch {
    return { kind: 'malformed' };
  }
}

function readStorage(substationId: string): string | null {
  try {
    return window.localStorage.getItem(substationStorageKey(substationId));
  } catch {
    return null;
  }
}

function readLegacyStorage(): string | null {
  try {
    return window.localStorage.getItem(LEGACY_SUBSTATION_STORAGE_KEY);
  } catch {
    return null;
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function rewriteKeys(v: unknown): unknown {
  if (!isRecord(v)) return v;
  const out: Record<string, unknown> = {};
  for (const [k, val] of Object.entries(v)) out[migrateLegacyFeederId(k)] = val;
  return out;
}

function rewriteField(item: unknown, field: string): unknown {
  if (!isRecord(item) || typeof item[field] !== 'string') return item;
  return { ...item, [field]: migrateLegacyFeederId(item[field]) };
}

/** Rewrites every feeder id in a legacy stored state. Unknown shapes pass through for validation to reject. */
function migrateLegacyState(parsed: unknown): unknown {
  if (!isRecord(parsed)) return parsed;
  const out: Record<string, unknown> = { ...parsed };
  if (isRecord(out.feeders)) {
    const feeders: Record<string, unknown> = {};
    for (const [k, f] of Object.entries(out.feeders)) {
      feeders[migrateLegacyFeederId(k)] = rewriteField(f, 'id');
    }
    out.feeders = feeders;
  }
  if (Array.isArray(out.faults)) out.faults = out.faults.map((f) => rewriteField(f, 'feederId'));
  out.compensation = rewriteKeys(out.compensation);
  out.statusOverrides = rewriteKeys(out.statusOverrides);
  if (isRecord(out.rotation) && Array.isArray(out.rotation.slots)) {
    out.rotation = {
      ...out.rotation,
      slots: out.rotation.slots.map((s) => (typeof s === 'string' ? migrateLegacyFeederId(s) : s)),
    };
  }
  if (Array.isArray(out.operatorLog)) {
    out.operatorLog = out.operatorLog.map((e) => rewriteField(e, 'feederId'));
  }
  return out;
}

/**
 * One-time migration for the default substation: when it has no per-substation
 * entry, parse the legacy value, rewrite feeder ids and validate. The legacy
 * key is left untouched. Returns 'absent' when there is nothing to migrate.
 */
function parseLegacy(): ParseResult {
  const raw = readLegacyStorage();
  if (raw === null) return { kind: 'absent' };
  try {
    return parseStored(JSON.stringify(migrateLegacyState(JSON.parse(raw))));
  } catch {
    return { kind: 'malformed' };
  }
}

/** Per-substation entry, or (default substation only) the migrated legacy value. */
function loadStored(substationId: string): { result: ParseResult; migrated: boolean } {
  const own = readStorage(substationId);
  if (own !== null || substationId !== DEFAULT_SUBSTATION_ID) {
    return { result: parseStored(own), migrated: false };
  }
  return { result: parseLegacy(), migrated: true };
}

function writeStorage(substationId: string, core: Core): void {
  try {
    window.localStorage.setItem(substationStorageKey(substationId), serialize(core));
  } catch {
    // Storage full or unavailable: keep running with in-memory state.
  }
}

// ---------------------------------------------------------------------------
// Lifecycle
// ---------------------------------------------------------------------------

function ensureInitialized(substationId: string): SubstationSnapshot {
  const existing = snapshots.get(substationId);
  if (existing !== undefined) return existing;
  const { result: parsed, migrated } = loadStored(substationId);
  let snap: SubstationSnapshot;
  if (parsed.kind === 'ok') {
    snap = toSnapshot(parsed.core, false);
    if (migrated) writeStorage(substationId, parsed.core);
  } else {
    const seed = seedCore(substationId);
    snap = toSnapshot(seed, parsed.kind === 'malformed');
    if (parsed.kind === 'malformed') writeStorage(substationId, seed);
  }
  snapshots.set(substationId, snap);
  return snap;
}

function realNow(): number {
  return Date.now();
}

function notify(substationId: string): void {
  const set = listeners.get(substationId);
  if (set === undefined) return;
  for (const l of Array.from(set)) l();
}

function emit(transitions: StateTransition[]): void {
  if (transitions.length === 0) return;
  for (const l of Array.from(transitionListeners)) l(transitions);
}

function listenerTotal(): number {
  let n = 0;
  for (const set of listeners.values()) n += set.size;
  return n;
}

/** Applies another tab's change to one already-loaded substation. */
function applyExternal(substationId: string, raw: string | null): void {
  const prev = ensureInitialized(substationId);
  const parsed = parseStored(raw);
  let next: Core;
  let notice = false;
  if (parsed.kind === 'ok') {
    next = parsed.core;
  } else {
    next = seedCore(substationId);
    notice = parsed.kind === 'malformed';
  }
  if (serialize(next) === serialize(prev) && notice === prev.resetNotice) return;

  const real = realNow();
  const transitions = diffTransitions(
    prev,
    computeNow(prev.state.demoClock, real),
    next,
    computeNow(next.state.demoClock, real),
  );
  snapshots.set(substationId, toSnapshot(next, notice));
  notify(substationId);
  emit(transitions);
}

/** Only the substation whose key changed is touched (a null key means storage was cleared). */
function onStorage(event: StorageEvent): void {
  if (event.key === null) {
    for (const id of Array.from(snapshots.keys())) applyExternal(id, null);
    return;
  }
  const id = substationIdFromKey(event.key);
  if (id === null || !snapshots.has(id)) return;
  applyExternal(id, event.newValue);
}

function attachStorage(): void {
  if (storageAttached || typeof window === 'undefined') return;
  window.addEventListener('storage', onStorage);
  storageAttached = true;
}

function detachStorage(): void {
  if (!storageAttached || typeof window === 'undefined') return;
  window.removeEventListener('storage', onStorage);
  storageAttached = false;
}

// ---------------------------------------------------------------------------
// useSyncExternalStore API
// ---------------------------------------------------------------------------

/** Subscribes to one substation's changes. */
export function subscribe(id: string, listener: Listener): () => void {
  if (typeof window !== 'undefined') {
    ensureInitialized(id);
    attachStorage();
  }
  let set = listeners.get(id);
  if (set === undefined) {
    set = new Set();
    listeners.set(id, set);
  }
  set.add(listener);
  return () => {
    const s = listeners.get(id);
    if (s === undefined) return;
    s.delete(listener);
    if (s.size === 0) listeners.delete(id);
    if (listenerTotal() === 0) detachStorage();
  };
}

export function getSnapshot(id: string): SubstationSnapshot {
  if (typeof window === 'undefined') return getServerSnapshot(id);
  return ensureInitialized(id);
}

/** Stable Seed_Data snapshot used on the server and during hydration. */
export function getServerSnapshot(id: string): SubstationSnapshot {
  let snap = serverSnapshots.get(id);
  if (snap === undefined) {
    snap = toSnapshot(seedCore(id), false);
    serverSnapshots.set(id, snap);
  }
  return snap;
}

/**
 * Reads a substation's snapshot without attaching listeners or changing any
 * state: an already-loaded snapshot is returned as is; otherwise storage is
 * parsed (or the seed built) and discarded. Null for an unknown substation.
 */
export function peekSubstationSnapshot(substationId: string): SubstationSnapshot | null {
  if (getSubstation(substationId) === undefined) return null;
  const loaded = snapshots.get(substationId);
  if (loaded !== undefined) return loaded;
  if (typeof window === 'undefined') return getServerSnapshot(substationId);
  const parsed = loadStored(substationId).result;
  if (parsed.kind === 'ok') return toSnapshot(parsed.core, false);
  return toSnapshot(seedCore(substationId), parsed.kind === 'malformed');
}

/** Receives StateTransition objects after every state change (local or from another tab). */
export function subscribeTransitions(listener: TransitionListener): () => void {
  transitionListeners.add(listener);
  return () => {
    transitionListeners.delete(listener);
  };
}

/** Hides the "stored state was reset" notice. In-memory only. */
export function dismissResetNotice(id: string): void {
  const snap = getSnapshot(id);
  if (!snap.resetNotice) return;
  snapshots.set(id, { ...snap, resetNotice: false });
  notify(id);
}

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

function nowFor(core: Core, options?: MutationOptions): number {
  return options?.nowMs ?? computeNow(core.state.demoClock, realNow());
}

function log(core: Core, atMs: number, feederId: string, action: string, overload?: boolean): Core {
  const entry: OperatorLogEntry =
    overload === undefined ? { atMs, feederId, action } : { atMs, feederId, action, overload };
  return { ...core, state: { ...core.state, operatorLog: [...core.state.operatorLog, entry] } };
}

function withoutOverride(overrides: StatusOverrides, feederId: FeederId): StatusOverrides {
  const next = { ...overrides };
  delete next[feederId];
  return next;
}

/** Caches derived fields, persists, notifies, and emits transitions. */
function commit(
  substationId: string,
  prev: SubstationSnapshot,
  oldNowMs: number,
  next: Core,
  newNowMs: number,
  extraTransitions: StateTransition[] = [],
): MutationResult {
  const finalCore = withCachedFeederFields(next, newNowMs);
  const transitions = diffTransitions(prev, oldNowMs, finalCore, newNowMs);
  for (const extra of extraTransitions) {
    if (!transitions.some((t) => t.feederId === extra.feederId && t.kind === extra.kind)) {
      transitions.push(extra);
    }
  }
  snapshots.set(substationId, toSnapshot(finalCore, false));
  writeStorage(substationId, finalCore);
  notify(substationId);
  emit(transitions);
  for (const l of Array.from(localCommitListeners)) l(substationId);
  return { ok: true, transitions };
}

function unknownFeeder(feederId: string): MutationResult {
  return { ok: false, code: 'UNKNOWN_FEEDER', message: `Unknown feeder: ${feederId}` };
}

function unknownSubstation(substationId: string): MutationResult {
  return { ok: false, code: 'UNKNOWN_SUBSTATION', message: `Unknown substation: ${substationId}` };
}

export function powerOn(
  substationId: string,
  feederId: FeederId,
  confirmOverload = false,
  options?: MutationOptions,
): MutationResult {
  if (getSubstation(substationId) === undefined) return unknownSubstation(substationId);
  const prev = getSnapshot(substationId);
  if (!(feederId in prev.state.feeders)) return unknownFeeder(feederId);
  const now = nowFor(prev, options);
  const statuses = effectiveStatuses(prev, now);
  if (statuses[feederId] === 'FAULT') {
    return { ok: false, code: 'FEEDER_FAULT', message: `${feederId} has an unresolved fault.` };
  }
  const others = Object.keys(statuses).filter((id) => id !== feederId && statuses[id] === 'ACTIVE');
  const overload = others.length > 0;
  if (overload && !confirmOverload) {
    return {
      ok: false,
      code: 'OVERLOAD_WARNING',
      message: `Switching on ${feederId} while ${others.join(', ')} is ACTIVE risks overload.`,
      activeFeederIds: others,
    };
  }
  let core: Core = { ...prev, overrides: { ...prev.overrides, [feederId]: 'ACTIVE' } };
  core = log(core, now, feederId, overload ? 'POWER_ON_OVERLOAD_OVERRIDE' : 'POWER_ON', overload || undefined);
  return commit(substationId, prev, now, core, now);
}

/**
 * Switch a feeder on. If another feeder is ACTIVE, nothing changes unless
 * `confirmOverload` is true; otherwise an OVERLOAD_WARNING result lists the
 * ACTIVE feeders. A confirmed override is logged with `overload: true`.
 */

export function powerOff(substationId: string, feederId: FeederId, options?: MutationOptions): MutationResult {
  if (getSubstation(substationId) === undefined) return unknownSubstation(substationId);
  const prev = getSnapshot(substationId);
  if (!(feederId in prev.state.feeders)) return unknownFeeder(feederId);
  const now = nowFor(prev, options);
  if (effectiveStatuses(prev, now)[feederId] === 'FAULT') {
    return { ok: false, code: 'FEEDER_FAULT', message: `${feederId} has an unresolved fault.` };
  }
  let core: Core = { ...prev, overrides: { ...prev.overrides, [feederId]: 'QUEUED' } };
  core = log(core, now, feederId, 'POWER_OFF');
  return commit(substationId, prev, now, core, now);
}

/** Switch a feeder off (status QUEUED). */

export function logFault(substationId: string, input: LogFaultInput, options?: MutationOptions): MutationResult {
  if (getSubstation(substationId) === undefined) return unknownSubstation(substationId);
  const prev = getSnapshot(substationId);
  if (!(input.feederId in prev.state.feeders)) return unknownFeeder(input.feederId);
  const now = nowFor(prev, options);

  const details = validateFaultDetails({
    category: input.category,
    reason: input.reason,
    etaMs: input.etaMs,
  });
  if (!details.ok) {
    return { ok: false, code: 'INVALID_FAULT', message: details.error, field: details.field };
  }

  // Faults can be logged at any time, also before the feeder's turn. Make-up supply is no longer
  // created automatically: the operator decides through supply edits and the balance ledger.
  if (!Number.isInteger(input.lostMinutes) || input.lostMinutes < 1) {
    return {
      ok: false,
      code: 'INVALID_FAULT',
      message: 'Lost minutes must be a whole number of at least 1.',
      field: 'lostMinutes',
    };
  }
  const lost = { value: input.lostMinutes };
  const compensation = { ...prev.state.compensation };

  const fault: Fault =
    input.category === 'KNOWN'
      ? {
          feederId: input.feederId,
          category: 'KNOWN',
          reason: input.reason,
          etaMs: input.etaMs,
          lostMinutes: lost.value,
          outageStartMs: input.outageStartMs,
          loggedAtMs: now,
          resolved: false,
        }
      : {
          feederId: input.feederId,
          category: 'UNKNOWN',
          lostMinutes: lost.value,
          outageStartMs: input.outageStartMs,
          loggedAtMs: now,
          resolved: false,
        };

  let core: Core = {
    state: { ...prev.state, faults: [...prev.state.faults, fault], compensation },
    overrides: withoutOverride(prev.overrides, input.feederId),
  };
  core = log(core, now, input.feederId, 'FAULT_LOGGED');
  return commit(substationId, prev, now, core, now);
}

/**
 * Log a fault: validates the form, sets FAULT, computes (or merges into) the
 * compensation window, and records the fault.
 */

export function resolveFault(substationId: string, feederId: FeederId, options?: MutationOptions): MutationResult {
  if (getSubstation(substationId) === undefined) return unknownSubstation(substationId);
  const prev = getSnapshot(substationId);
  if (!(feederId in prev.state.feeders)) return unknownFeeder(feederId);
  if (unresolvedFaults(prev.state, feederId).length === 0) {
    return { ok: false, code: 'NO_UNRESOLVED_FAULT', message: `${feederId} has no unresolved fault.` };
  }
  const now = nowFor(prev, options);
  let core: Core = {
    state: {
      ...prev.state,
      faults: prev.state.faults.map((f) =>
        f.feederId === feederId && !f.resolved
          ? {
              ...f,
              resolved: true,
              // The chart draws a resolved fault for the time it really lasted.
              lostMinutes: Math.max(1, Math.round((now - f.outageStartMs) / 60_000)),
            }
          : f,
      ),
    },
    overrides: withoutOverride(prev.overrides, feederId),
  };
  core = log(core, now, feederId, 'FAULT_RESOLVED');
  return commit(substationId, prev, now, core, now);
}

/**
 * Adds a planned cut (an announced cut or permit work) with a defined time.
 * It changes what farmers see during that window; it does not create a make-up
 * window.
 */
export function schedulePlannedCut(
  substationId: string,
  input: PlannedCutInput,
  options?: MutationOptions,
): MutationResult {
  if (getSubstation(substationId) === undefined) return unknownSubstation(substationId);
  const prev = getSnapshot(substationId);
  const checked = validatePlannedCutInput(input, new Set(Object.keys(prev.state.feeders)));
  if (!checked.ok) {
    return { ok: false, code: 'INVALID_CUT', message: checked.error, field: checked.field };
  }
  const now = nowFor(prev, options);
  const cut = { id: `${now}-${checked.value.feederId}-${checked.value.kind}`, ...checked.value };
  let core: Core = {
    state: { ...prev.state, plannedCuts: [...(prev.state.plannedCuts ?? []), cut] },
    overrides: prev.overrides,
  };
  core = log(core, now, cut.feederId, `CUT_${cut.kind}_ADDED`);
  return commit(substationId, prev, now, core, now, [{ feederId: cut.feederId, kind: 'SCHEDULE_CHANGE', atMs: now }]);
}

/** Removes a planned cut by id. */
export function cancelPlannedCut(substationId: string, cutId: string, options?: MutationOptions): MutationResult {
  if (getSubstation(substationId) === undefined) return unknownSubstation(substationId);
  const prev = getSnapshot(substationId);
  const existing = (prev.state.plannedCuts ?? []).find((c) => c.id === cutId);
  if (existing === undefined) {
    return { ok: false, code: 'UNKNOWN_CUT', message: `Unknown cut: ${cutId}` };
  }
  const now = nowFor(prev, options);
  let core: Core = {
    state: { ...prev.state, plannedCuts: (prev.state.plannedCuts ?? []).filter((c) => c.id !== cutId) },
    overrides: prev.overrides,
  };
  core = log(core, now, existing.feederId, 'CUT_CANCELLED');
  return commit(substationId, prev, now, core, now);
}
/**
 * Staff revise the repair estimate of an open Known fault (for example when the
 * work takes longer). Followers get a schedule-change alert.
 */
export function updateFaultEstimate(
  substationId: string,
  feederId: FeederId,
  etaMs: number,
  options?: MutationOptions,
): MutationResult {
  if (getSubstation(substationId) === undefined) return unknownSubstation(substationId);
  const prev = getSnapshot(substationId);
  if (!(feederId in prev.state.feeders)) return unknownFeeder(feederId);
  const index = prev.state.faults.findIndex((f) => f.feederId === feederId && !f.resolved && f.category === 'KNOWN');
  if (index < 0) {
    return { ok: false, code: 'NOT_UPGRADABLE', message: `${feederId} has no open Known fault to revise.` };
  }
  const revised = reviseFaultEstimate(prev.state.faults[index], etaMs);
  if (!revised.ok) return { ok: false, code: 'INVALID_FAULT', message: revised.error, field: 'eta' };
  const now = nowFor(prev, options);
  let core: Core = {
    state: { ...prev.state, faults: prev.state.faults.map((f, i) => (i === index ? revised.fault : f)) },
    overrides: prev.overrides,
  };
  core = log(core, now, feederId, 'FAULT_ESTIMATE_REVISED');
  return commit(substationId, prev, now, core, now, [{ feederId, kind: 'SCHEDULE_CHANGE', atMs: now }]);
}
/** Mark every unresolved fault on the feeder resolved; status then follows the schedule. */

export function upgradeFaultToKnown(
  substationId: string,
  feederId: FeederId,
  reason: string,
  etaMs: number | undefined,
  options?: MutationOptions,
): MutationResult {
  if (getSubstation(substationId) === undefined) return unknownSubstation(substationId);
  const prev = getSnapshot(substationId);
  if (!(feederId in prev.state.feeders)) return unknownFeeder(feederId);
  const index = prev.state.faults.findIndex((f) => f.feederId === feederId && canUpgrade(f));
  if (index < 0) {
    return {
      ok: false,
      code: 'NOT_UPGRADABLE',
      message: `${feederId} has no unresolved Unknown fault to upgrade.`,
    };
  }
  const upgraded = upgradeFault(prev.state.faults[index], reason, etaMs);
  if (!upgraded.ok) {
    const check = validateFaultDetails({ category: 'KNOWN', reason, etaMs });
    return {
      ok: false,
      code: 'INVALID_FAULT',
      message: upgraded.error,
      ...(check.ok ? {} : { field: check.field }),
    };
  }
  const now = nowFor(prev, options);
  let core: Core = {
    state: {
      ...prev.state,
      faults: prev.state.faults.map((f, i) => (i === index ? upgraded.fault : f)),
    },
    overrides: prev.overrides,
  };
  core = log(core, now, feederId, 'FAULT_UPGRADED_TO_KNOWN');
  return commit(substationId, prev, now, core, now, [{ feederId, kind: 'FAULT', atMs: now }]);
}

/**
 * Upgrade the feeder's unresolved Unknown fault to Known with a reason and ETA.
 * Status, lost minutes and compensation are unchanged. The status stays FAULT, so
 * the normal diff emits nothing; an explicit (deduplicated) FAULT transition lets
 * subscribed farmers receive the alert.
 */

export function rotateShift(
  substationId: string,
  confirmUnresolvedFault = false,
  options?: MutationOptions,
): MutationResult {
  if (getSubstation(substationId) === undefined) return unknownSubstation(substationId);
  const prev = getSnapshot(substationId);
  const now = nowFor(prev, options);
  const faulted = Object.keys(prev.state.feeders).filter(
    (id) => unresolvedFaults(prev.state, id).length > 0,
  );
  if (faulted.length > 0 && !confirmUnresolvedFault) {
    return {
      ok: false,
      code: 'UNRESOLVED_FAULT',
      message: 'An unresolved fault will keep the feeder in FAULT status.',
      faultedFeederIds: faulted,
    };
  }
  let core: Core = {
    state: { ...prev.state, rotation: advanceRotation(prev.state.rotation, 1) },
    overrides: {},
  };
  core = log(core, now, 'ALL', 'ROTATE_SHIFT');
  return commit(substationId, prev, now, core, now);
}

/**
 * Advance the rotation by one slot. If any feeder has an unresolved fault the
 * rotation is refused until `confirmUnresolvedFault` is true.
 */

export function setClock(substationId: string, input: SetClockInput, options?: MutationOptions): MutationResult {
  if (getSubstation(substationId) === undefined) return unknownSubstation(substationId);
  const real = realNow();
  let clock: DemoClock;
  if (input.mode === 'device') {
    clock = { mode: 'device', fixedAtMs: 0, epochMs: 0, speedMultiplier: 1 };
  } else {
    if (
      !Number.isFinite(input.fixedAtMs) ||
      !Number.isFinite(input.speedMultiplier) ||
      input.speedMultiplier <= 0
    ) {
      return {
        ok: false,
        code: 'INVALID_CLOCK',
        message: 'Fixed time must be finite and the speed multiplier greater than 0.',
      };
    }
    clock = {
      mode: 'fixed',
      fixedAtMs: input.fixedAtMs,
      epochMs: real,
      speedMultiplier: input.speedMultiplier,
    };
  }
  // The Demo_Clock is shared: every substation gets the same clock, while its
  // rotation, faults, compensation and log stay its own.
  let result: MutationResult = { ok: true, transitions: [] };
  for (const sub of SEED_SUBSTATIONS) {
    const prev = getSnapshot(sub.id);
    const oldNow = options?.nowMs ?? computeNow(prev.state.demoClock, real);
    const newNow = options?.nowMs ?? computeNow(clock, real);
    let core: Core = { state: { ...prev.state, demoClock: clock }, overrides: prev.overrides };
    core = log(core, newNow, 'ALL', 'SET_CLOCK');
    const r = commit(sub.id, prev, oldNow, core, newNow);
    if (sub.id === substationId) result = r;
  }
  return result;
}

/** Switch the shared Demo_Clock between device time and a fixed time with a speed multiplier. */

export function resetToSeed(substationId: string, options?: MutationOptions): MutationResult {
  if (getSubstation(substationId) === undefined) return unknownSubstation(substationId);
  const prev = getSnapshot(substationId);
  const real = realNow();
  const oldNow = nowFor(prev, options);
  const seed = seedCore(substationId);
  const clock: DemoClock = { ...seed.state.demoClock };
  const core: Core = { state: { ...seed.state, demoClock: clock }, overrides: {} };
  const newNow = options?.nowMs ?? computeNow(clock, real);
  const result = commit(substationId, prev, oldNow, core, newNow);

  // Only this substation's seed is restored; the Demo_Clock is shared, so the
  // restored clock is copied to the other substations without touching their state.
  const clockJson = JSON.stringify(clock);
  for (const sub of SEED_SUBSTATIONS) {
    if (sub.id === substationId) continue;
    const other = getSnapshot(sub.id);
    if (JSON.stringify(other.state.demoClock) === clockJson) continue;
    const otherOld = options?.nowMs ?? computeNow(other.state.demoClock, real);
    const otherNew = options?.nowMs ?? computeNow(clock, real);
    commit(
      sub.id,
      other,
      otherOld,
      { state: { ...other.state, demoClock: clock }, overrides: other.overrides },
      otherNew,
    );
  }
  return result;
}

/** Restore one substation's Seed_Data (and the shared initial Demo_Clock); callers confirm first. */

/** Test helper: drops in-memory state and listeners so the next access re-reads storage. */
export function __resetSubstationStoreForTests(): void {
  detachStorage();
  snapshots.clear();
  serverSnapshots.clear();
  listeners.clear();
  transitionListeners.clear();
}








// ---------------------------------------------------------------------------
// Server sync helpers
// ---------------------------------------------------------------------------

/** The stored form of a substation's state (the same JSON the browser keeps). */
export function serializeSnapshot(snapshot: SubstationSnapshot): string {
  return serialize(snapshot);
}

/** Seed state of a substation in stored form. */
export function seedStateJson(substationId: string): string {
  return serialize(seedCore(substationId));
}

/** Parses and validates a stored state. Returns null when it is malformed. Never throws. */
export function parseStateJson(raw: string): SubstationSnapshot | null {
  const parsed = parseStored(raw);
  return parsed.kind === 'ok' ? toSnapshot(parsed.core, false) : null;
}

/**
 * Applies the server's copy of a substation. Farmers' alerts fire for the changes, the copy is kept
 * in the browser for offline use, and it is not reported as a local change.
 */
export function applyServerState(substationId: string, raw: string): void {
  if (getSubstation(substationId) === undefined) return;
  if (typeof window === 'undefined') return;
  const parsed = parseStored(raw);
  if (parsed.kind !== 'ok') return;
  applyExternal(substationId, raw);
  writeStorage(substationId, parsed.core);
}
