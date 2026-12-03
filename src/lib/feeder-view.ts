/**
 * Pure view model for one feeder at one instant. Everything the Today, My
 * feeders, Find feeders and Feeder detail screens show comes from here.
 * No Date.now(), I/O, React or browser dependencies; `nowMs` is an argument.
 */

import { powerReadyAfterMs } from './fault-grace';
import { isInSupplyTurn } from './feeder-status';
import { activeCut, upcomingCut, type PlannedCut } from './planned-cuts';
import {
  assignmentsForDay,
  blockWindowForDay,
  projectedStartTime,
  resolveBlockForTime,
  rotationDayFor,
  statusFromSchedule,
  type BlockId,
  type SupplyBlock,
} from './schedule-engine';
import type {
  CompensationWindow,
  Fault,
  Feeder,
  FeederId,
  FeederStatus,
  RotationSequence,
} from './types';

const MS_PER_MINUTE = 60_000;
/** The progress bar on the live-power card has this many segments. */
export const PROGRESS_SEGMENTS = 9;

/** What the live-power card should show. */
export type PowerPhase =
  | 'ON'
  | 'MAKE_UP'
  | 'OFF'
  | 'CUT_SCHEDULED'
  | 'CUT_PERMIT'
  /** Staff know of a fault before the feeder's turn: power may be late. */
  | 'FAULT_AHEAD'
  | 'FAULT_KNOWN'
  | 'FAULT_UNKNOWN';

export interface FeederView {
  feeder: Feeder;
  status: FeederStatus;
  phase: PowerPhase;
  /** 1-based position in Queue_Order. */
  queuePosition: number;
  /** Today's block for this feeder; undefined on a rest day. */
  block?: SupplyBlock;
  /** Today's block window for this feeder; undefined on a rest day. */
  blockWindow?: { startMs: number; endMs: number };
  /** Window that the progress bar spans (block, make-up window or cut). */
  span?: { startMs: number; endMs: number };
  /** Whole minutes until the span ends (ON, MAKE_UP) or power returns (FAULT_KNOWN). */
  minutesLeft?: number;
  /** Segments of the progress bar already elapsed, 0..PROGRESS_SEGMENTS. */
  elapsedSegments: number;
  /** When the next supply start happens (QUEUED), always after `nowMs`. */
  nextStartMs?: number;
  /** When the last supply ended before `nowMs` (QUEUED). */
  offSinceMs?: number;
  /** Unresolved fault, if any. */
  fault?: Fault;
  compensation?: CompensationWindow;
  /** Planned cut in progress (CUT_SCHEDULED, CUT_PERMIT). */
  cut?: PlannedCut;
  /** Next planned cut that starts before the current supply span ends (ON, MAKE_UP). */
  upcomingCut?: PlannedCut;
}

export interface BuildViewsInput {
  feeders: Record<FeederId, Feeder>;
  rotation: RotationSequence;
  statuses: Record<FeederId, FeederStatus>;
  faults: readonly Fault[];
  compensation: Record<FeederId, CompensationWindow | undefined>;
  /** Announced cuts and permit work. */
  plannedCuts?: readonly PlannedCut[];
  /** Feeder ids in Queue_Order. */
  order: readonly FeederId[];
  nowMs: number;
}

function minutesUntil(toMs: number, fromMs: number): number {
  return Math.max(0, Math.ceil((toMs - fromMs) / MS_PER_MINUTE));
}

function elapsedSegments(startMs: number, endMs: number, nowMs: number): number {
  if (endMs <= startMs) return 0;
  const fraction = (nowMs - startMs) / (endMs - startMs);
  const clamped = Math.min(1, Math.max(0, fraction));
  return Math.floor(clamped * PROGRESS_SEGMENTS);
}

const SUPPLY_BLOCKS: readonly SupplyBlock[] = ['C', 'B', 'A'];

/**
 * End of the most recent supply block (before `nowMs`) that `feederId` held.
 * Looks back up to five rotation days; undefined when none is found.
 */
export function lastSupplyEnd(
  feederId: FeederId,
  rotation: RotationSequence,
  nowMs: number,
): number | undefined {
  const today = rotationDayFor(nowMs);
  for (let day = today; day >= today - 5; day -= 1) {
    const assignments = assignmentsForDay(rotation, day);
    for (const block of SUPPLY_BLOCKS) {
      if (assignments[feederId] !== block) continue;
      const window = blockWindowForDay(day, block);
      if (window.endMs <= nowMs) return window.endMs;
    }
  }
  return undefined;
}

/** The feeder's own view for one instant. */
export function buildFeederView(
  input: BuildViewsInput,
  feederId: FeederId,
  queueIndex: number,
): FeederView | undefined {
  const { feeders, rotation, statuses, faults, compensation, nowMs } = input;
  const feeder = feeders[feederId];
  if (feeder === undefined) return undefined;
  const status = statuses[feederId] ?? 'QUEUED';
  const current = resolveBlockForTime(nowMs);
  const day = rotationDayFor(nowMs);
  const todays: Record<FeederId, BlockId> = assignmentsForDay(rotation, day);
  const todayBlock = todays[feederId];
  const block: SupplyBlock | undefined =
    todayBlock === undefined || todayBlock === 'IDLE' ? undefined : todayBlock;
  const fault = faults.find((f) => f.feederId === feederId && !f.resolved);
  const comp = compensation[feederId];

  const view: FeederView = {
    feeder,
    status,
    phase: 'OFF',
    queuePosition: queueIndex + 1,
    elapsedSegments: 0,
  };
  if (block !== undefined) {
    view.block = block;
    const w = blockWindowForDay(day, block);
    view.blockWindow = { startMs: w.startMs, endMs: w.endMs };
  }
  if (fault !== undefined) view.fault = fault;
  if (comp !== undefined) view.compensation = comp;

  const setNextStart = (): void => {
    const projected = projectedStartTime(feederId, rotation, nowMs);
    view.nextStartMs =
      projected <= nowMs ? projectedStartTime(feederId, rotation, current.endMs) : projected;
    const off = lastSupplyEnd(feederId, rotation, nowMs);
    if (off !== undefined) view.offSinceMs = off;
  };

  if (status === 'FAULT') {
    // Staff can know about a fault before the feeder's turn (a fallen pole, repair under way).
    // Farmers are told power may be late; the live countdown only runs during the turn.
    if (!isInSupplyTurn(statusFromSchedule(feederId, rotation, nowMs, comp, false))) {
      view.phase = 'FAULT_AHEAD';
      setNextStart();
      return view;
    }
    if (fault?.category === 'KNOWN' && fault.etaMs !== undefined && fault.etaMs > nowMs) {
      view.phase = 'FAULT_KNOWN';
      view.span = { startMs: fault.outageStartMs, endMs: fault.etaMs };
      view.minutesLeft = minutesUntil(fault.etaMs, nowMs);
    } else {
      view.phase = 'FAULT_UNKNOWN';
    }
    return view;
  }

  const cuts = input.plannedCuts ?? [];
  if (status === 'ACTIVE' || status === 'COMPENSATION') {
    const cut = activeCut(cuts, feederId, nowMs);
    if (cut !== undefined) {
      view.phase = cut.kind === 'PERMIT' ? 'CUT_PERMIT' : 'CUT_SCHEDULED';
      view.cut = cut;
      view.span = { startMs: cut.startMs, endMs: cut.endMs };
      view.minutesLeft = minutesUntil(cut.endMs, nowMs);
      return view;
    }
  }

  if (status === 'COMPENSATION' && comp !== undefined) {
    view.phase = 'MAKE_UP';
    view.span = { startMs: comp.startMs, endMs: comp.endMs };
    view.minutesLeft = minutesUntil(comp.endMs, nowMs);
    view.elapsedSegments = elapsedSegments(comp.startMs, comp.endMs, nowMs);
    const laterCut = upcomingCut(cuts, feederId, nowMs, comp.endMs);
    if (laterCut !== undefined) view.upcomingCut = laterCut;
    return view;
  }

  if (status === 'ACTIVE') {
    view.phase = 'ON';
    view.span = { startMs: current.startMs, endMs: current.endMs };
    view.minutesLeft = minutesUntil(current.endMs, nowMs);
    view.elapsedSegments = elapsedSegments(current.startMs, current.endMs, nowMs);
    const laterCut = upcomingCut(cuts, feederId, nowMs, current.endMs);
    if (laterCut !== undefined) view.upcomingCut = laterCut;
    return view;
  }

  // QUEUED: off now. Find the next start strictly after now.
  setNextStart();
  return view;
}

/** Views for every feeder, in Queue_Order. */
export function buildFeederViews(input: BuildViewsInput): FeederView[] {
  const out: FeederView[] = [];
  input.order.forEach((id, index) => {
    const view = buildFeederView(input, id, index);
    if (view !== undefined) out.push(view);
  });
  return out;
}

/** Filter ids used by the Today filter. */
export type PowerFilter = 'ALL' | 'ON' | 'CUT' | 'FAULT' | 'UPCOMING' | 'OFF';

/** Upcoming: off now with the next start within this many minutes. */
export const UPCOMING_WITHIN_MIN = 60;

/** Does a view match the Today power-status filter? */
export function matchesPowerFilter(view: FeederView, filter: PowerFilter, nowMs: number): boolean {
  switch (filter) {
    case 'ALL':
      return true;
    case 'ON':
      return view.phase === 'ON' || view.phase === 'MAKE_UP';
    case 'CUT':
      return view.phase === 'CUT_SCHEDULED' || view.phase === 'CUT_PERMIT';
    case 'FAULT':
      return (
        view.phase === 'FAULT_KNOWN' ||
        view.phase === 'FAULT_UNKNOWN' ||
        view.phase === 'FAULT_AHEAD'
      );
    case 'UPCOMING':
      return (
        view.phase === 'OFF' &&
        view.nextStartMs !== undefined &&
        minutesUntil(view.nextStartMs, nowMs) <= UPCOMING_WITHIN_MIN
      );
    case 'OFF':
      return view.phase === 'OFF';
  }
}
/**
 * The main feeder among the followed ones: the stored choice when it is still
 * followed, otherwise the first followed feeder in Queue_Order.
 */
export function pickMainFeeder(
  views: readonly FeederView[],
  followedIds: ReadonlySet<FeederId>,
  storedMainId: FeederId | null,
): FeederView | undefined {
  const followed = views.filter((v) => followedIds.has(v.feeder.id));
  if (storedMainId !== null) {
    const stored = followed.find((v) => v.feeder.id === storedMainId);
    if (stored !== undefined) return stored;
  }
  return followed[0];
}

/** Minutes between two instants, rounded up, never negative. */
export function minutesBetween(toMs: number, fromMs: number): number {
  return minutesUntil(toMs, fromMs);
}






/** What a farmer should expect from a fault that staff know of before the turn. */
export type FaultAheadOutlook =
  | { kind: 'unknown' }
  | { kind: 'before' }
  | { kind: 'after'; atMs: number };

/**
 * With a repair estimate, power is expected after the estimate plus the grace
 * period (`FAULT_GRACE_MIN`). If that is not later than the feeder's next
 * start, the repair is expected before its turn; otherwise power may start
 * after that time. Without an estimate the turn may simply be late.
 */
export function faultAheadOutlook(view: FeederView): FaultAheadOutlook {
  const eta = view.fault?.category === 'KNOWN' ? view.fault.etaMs : undefined;
  if (eta === undefined) return { kind: 'unknown' };
  const readyMs = powerReadyAfterMs(eta);
  if (view.nextStartMs !== undefined && readyMs <= view.nextStartMs) return { kind: 'before' };
  return { kind: 'after', atMs: readyMs };
}
