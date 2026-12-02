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
import { computeNow, remainingTime } from '../lib/clock';
import {
  MINUTE_MS,
  computeCompensationWindow,
  mergeCompensation,
  type Interval,
} from '../lib/compensation';
import {
  advanceRotation,
  assignmentsForDay,
  blockWindowForDay,
  computeQueueOrder,
  projectedStartTime,
  rotationDayFor,
  statusFromSchedule,
} from '../lib/schedule-engine';
import { canUpgrade, upgradeFault } from '../lib/fault-upgrade';
import { SEED_DEMO_CLOCK, loadSeed } from '../lib/seed';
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
  validateLostMinutesWithinBlock,
  validateSubstationState,
} from '../lib/validation';

export type { StateTransition };

export const SUBSTATION_STORAGE_KEY = 'agrogrid.substation.v1';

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
        | 'UNKNOWN_FEEDER'
        | 'FEEDER_FAULT'
        | 'OVERLOAD_WARNING'
        | 'INVALID_FAULT'
        | 'NOT_UPGRADABLE'
        | 'NO_UNRESOLVED_FAULT'
        | 'UNRESOLVED_FAULT'
        | 'INVALID_CLOCK';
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

let current: SubstationSnapshot | null = null;
let serverSnapshot: SubstationSnapshot | null = null;
const listeners = new Set<Listener>();
const transitionListeners = new Set<TransitionListener>();
let storageAttached = false;

function seedCore(): Core {
  const seed = loadSeed();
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
    if (unresolvedFaults(core.state, id).length > 0) {
      out[id] = 'FAULT';
      continue;
    }
    const override = core.overrides[id];
    out[id] =
      override ??
      statusFromSchedule(id, core.state.rotation, nowMs, core.state.compensation[id], false);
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
        },
        overrides,
      },
    };
  } catch {
    return { kind: 'malformed' };
  }
}

function readStorage(): string | null {
  try {
    return window.localStorage.getItem(SUBSTATION_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStorage(core: Core): void {
  try {
    window.localStorage.setItem(SUBSTATION_STORAGE_KEY, serialize(core));
  } catch {
    // Storage full or unavailable: keep running with in-memory state.
  }
}

// ---------------------------------------------------------------------------
// Lifecycle
// ---------------------------------------------------------------------------

function ensureInitialized(): SubstationSnapshot {
  if (current !== null) return current;
  const parsed = parseStored(readStorage());
  if (parsed.kind === 'ok') {
    current = toSnapshot(parsed.core, false);
  } else {
    const seed = seedCore();
    current = toSnapshot(seed, parsed.kind === 'malformed');
    if (parsed.kind === 'malformed') writeStorage(seed);
  }
  return current;
}

function realNow(): number {
  return Date.now();
}

function notify(): void {
  for (const l of Array.from(listeners)) l();
}

function emit(transitions: StateTransition[]): void {
  if (transitions.length === 0) return;
  for (const l of Array.from(transitionListeners)) l(transitions);
}

function onStorage(event: StorageEvent): void {
  if (event.key !== null && event.key !== SUBSTATION_STORAGE_KEY) return;
  const prev = ensureInitialized();
  const parsed = parseStored(event.key === null ? null : event.newValue);
  let next: Core;
  let notice = false;
  if (parsed.kind === 'ok') {
    next = parsed.core;
  } else {
    next = seedCore();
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
  current = toSnapshot(next, notice);
  notify();
  emit(transitions);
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

export function subscribe(listener: Listener): () => void {
  if (typeof window !== 'undefined') {
    ensureInitialized();
    attachStorage();
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) detachStorage();
  };
}

export function getSnapshot(): SubstationSnapshot {
  if (typeof window === 'undefined') return getServerSnapshot();
  return ensureInitialized();
}

/** Stable Seed_Data snapshot used on the server and during hydration. */
export function getServerSnapshot(): SubstationSnapshot {
  if (serverSnapshot === null) serverSnapshot = toSnapshot(seedCore(), false);
  return serverSnapshot;
}

/** Receives StateTransition objects after every state change (local or from another tab). */
export function subscribeTransitions(listener: TransitionListener): () => void {
  transitionListeners.add(listener);
  return () => {
    transitionListeners.delete(listener);
  };
}

/** Hides the "stored state was reset" notice. In-memory only. */
export function dismissResetNotice(): void {
  const snap = getSnapshot();
  if (!snap.resetNotice) return;
  current = { ...snap, resetNotice: false };
  notify();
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
  current = toSnapshot(finalCore, false);
  writeStorage(finalCore);
  notify();
  emit(transitions);
  return { ok: true, transitions };
}

function unknownFeeder(feederId: string): MutationResult {
  return { ok: false, code: 'UNKNOWN_FEEDER', message: `Unknown feeder: ${feederId}` };
}

/**
 * Switch a feeder on. If another feeder is ACTIVE, nothing changes unless
 * `confirmOverload` is true; otherwise an OVERLOAD_WARNING result lists the
 * ACTIVE feeders. A confirmed override is logged with `overload: true`.
 */
export function powerOn(
  feederId: FeederId,
  confirmOverload = false,
  options?: MutationOptions,
): MutationResult {
  const prev = getSnapshot();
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
  return commit(prev, now, core, now);
}

/** Switch a feeder off (status QUEUED). */
export function powerOff(feederId: FeederId, options?: MutationOptions): MutationResult {
  const prev = getSnapshot();
  if (!(feederId in prev.state.feeders)) return unknownFeeder(feederId);
  const now = nowFor(prev, options);
  if (effectiveStatuses(prev, now)[feederId] === 'FAULT') {
    return { ok: false, code: 'FEEDER_FAULT', message: `${feederId} has an unresolved fault.` };
  }
  let core: Core = { ...prev, overrides: { ...prev.overrides, [feederId]: 'QUEUED' } };
  core = log(core, now, feederId, 'POWER_OFF');
  return commit(prev, now, core, now);
}

/**
 * Log a fault: validates the form, sets FAULT, computes (or merges into) the
 * compensation window, and records the fault.
 */
export function logFault(input: LogFaultInput, options?: MutationOptions): MutationResult {
  const prev = getSnapshot();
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

  // The block the feeder holds on the outage's Rotation_Day; none if idle.
  const day = rotationDayFor(input.outageStartMs);
  const assigned = assignmentsForDay(prev.state.rotation, day)[input.feederId];
  const block: Interval | null =
    assigned === 'IDLE' || assigned === undefined ? null : blockWindowForDay(day, assigned);

  let remainingMinutes = 0;
  if (block !== null) {
    const left = remainingTime(Math.max(input.outageStartMs, block.startMs), block.endMs);
    remainingMinutes = left.hours * 60 + left.minutes;
  }
  const lost = validateLostMinutesWithinBlock(input.lostMinutes, remainingMinutes);
  if (!lost.ok) {
    return {
      ok: false,
      code: 'INVALID_FAULT',
      message:
        lost.code === 'EXCEEDS_REMAINING'
          ? `Lost minutes exceed the ${lost.maxMinutes ?? 0} minutes remaining in the block.`
          : 'Lost minutes must be a whole number of at least 1.',
      field: 'lostMinutes',
      maxMinutes: lost.maxMinutes,
    };
  }
  if (block === null) {
    return { ok: false, code: 'INVALID_FAULT', message: 'Feeder has no supply block.', field: 'lostMinutes', maxMinutes: 0 };
  }

  const busy: Interval[] = [];
  for (const [id, w] of Object.entries(prev.state.compensation)) {
    if (id !== input.feederId && w !== undefined && w.endMs > now) busy.push(w);
  }
  const fresh = computeCompensationWindow(
    block,
    { startMs: input.outageStartMs, endMs: input.outageStartMs + lost.value * MINUTE_MS },
    busy,
  );
  const existing = prev.state.compensation[input.feederId];
  const compensation = { ...prev.state.compensation };
  if (existing !== undefined && existing.endMs > now) {
    compensation[input.feederId] = mergeCompensation(existing, fresh.durationMin, fresh.startMs);
  } else if (fresh.durationMin > 0) {
    compensation[input.feederId] = fresh;
  } else {
    delete compensation[input.feederId];
  }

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
  return commit(prev, now, core, now);
}

/** Mark every unresolved fault on the feeder resolved; status then follows the schedule. */
export function resolveFault(feederId: FeederId, options?: MutationOptions): MutationResult {
  const prev = getSnapshot();
  if (!(feederId in prev.state.feeders)) return unknownFeeder(feederId);
  if (unresolvedFaults(prev.state, feederId).length === 0) {
    return { ok: false, code: 'NO_UNRESOLVED_FAULT', message: `${feederId} has no unresolved fault.` };
  }
  const now = nowFor(prev, options);
  let core: Core = {
    state: {
      ...prev.state,
      faults: prev.state.faults.map((f) =>
        f.feederId === feederId && !f.resolved ? { ...f, resolved: true } : f,
      ),
    },
    overrides: withoutOverride(prev.overrides, feederId),
  };
  core = log(core, now, feederId, 'FAULT_RESOLVED');
  return commit(prev, now, core, now);
}

/**
 * Upgrade the feeder's unresolved Unknown fault to Known with a reason and ETA.
 * Status, lost minutes and compensation are unchanged. The status stays FAULT, so
 * the normal diff emits nothing; an explicit (deduplicated) FAULT transition lets
 * subscribed farmers receive the alert.
 */
export function upgradeFaultToKnown(
  feederId: FeederId,
  reason: string,
  etaMs: number | undefined,
  options?: MutationOptions,
): MutationResult {
  const prev = getSnapshot();
  if (!(feederId in prev.state.feeders)) return unknownFeeder(feederId);
  const index = prev.state.faults.findIndex((f) => f.feederId === feederId && canUpgrade(f));
  if (index < 0) {
    return {
      ok: false,
      code: 'NOT_UPGRADABLE',
      message: ` has no unresolved Unknown fault to upgrade.`,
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
  return commit(prev, now, core, now, [{ feederId, kind: 'FAULT', atMs: now }]);
}
/**
 * Advance the rotation by one slot. If any feeder has an unresolved fault the
 * rotation is refused until `confirmUnresolvedFault` is true.
 */
export function rotateShift(confirmUnresolvedFault = false, options?: MutationOptions): MutationResult {
  const prev = getSnapshot();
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
  return commit(prev, now, core, now);
}

/** Switch the Demo_Clock between device time and a fixed time with a speed multiplier. */
export function setClock(input: SetClockInput, options?: MutationOptions): MutationResult {
  const prev = getSnapshot();
  const real = realNow();
  const oldNow = options?.nowMs ?? computeNow(prev.state.demoClock, real);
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
  const newNow = options?.nowMs ?? computeNow(clock, real);
  let core: Core = { state: { ...prev.state, demoClock: clock }, overrides: prev.overrides };
  core = log(core, newNow, 'ALL', 'SET_CLOCK');
  return commit(prev, oldNow, core, newNow);
}

/** Restore Seed_Data and the initial Demo_Clock (callers confirm first). */
export function resetToSeed(options?: MutationOptions): MutationResult {
  const prev = getSnapshot();
  const oldNow = nowFor(prev, options);
  const seed = seedCore();
  const clock: DemoClock = { ...SEED_DEMO_CLOCK };
  const core: Core = { state: { ...seed.state, demoClock: clock }, overrides: {} };
  const newNow = options?.nowMs ?? computeNow(clock, realNow());
  return commit(prev, oldNow, core, newNow);
}

/** Test helper: drops in-memory state and listeners so the next access re-reads storage. */
export function __resetSubstationStoreForTests(): void {
  detachStorage();
  current = null;
  serverSnapshot = null;
  listeners.clear();
  transitionListeners.clear();
}
