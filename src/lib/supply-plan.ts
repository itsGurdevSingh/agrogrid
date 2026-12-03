/**
 * Supply plan: the rotation blocks are the default, and the operator can add
 * extra supply windows or remove windows for any feeder. Pure module.
 */

import {
  clipSpans,
  normalizeSpans,
  subtractSpans,
  totalMinutes,
  unionSpans,
  type TimeSpan,
} from './intervals';
import {
  MS_PER_DAY,
  assignmentsForDay,
  blockWindowForDay,
  rotationDayFor,
  type SupplyBlock,
} from './schedule-engine';
import type { CompensationWindow, FeederId, FeederStatus, RotationSequence } from './types';

export type SupplyEditKind = 'ADD' | 'REMOVE';

/** One operator edit of a feeder's supply. */
export interface SupplyEdit {
  id: string;
  feederId: FeederId;
  kind: SupplyEditKind;
  startMs: number;
  endMs: number;
  /** Name of the operator who made the edit. */
  byName: string;
  note?: string;
}

export type SupplyEditInput = Omit<SupplyEdit, 'id'>;

export type SupplyEditCheck = { ok: true } | { ok: false; error: string };

export const MIN_EDIT_MINUTES = 5;

export function validateSupplyEdit(input: SupplyEditInput, knownFeederIds: ReadonlySet<FeederId>): SupplyEditCheck {
  if (!knownFeederIds.has(input.feederId)) return { ok: false, error: 'Unknown feeder' };
  if (input.kind !== 'ADD' && input.kind !== 'REMOVE') return { ok: false, error: 'Unknown edit kind' };
  if (!Number.isFinite(input.startMs) || !Number.isFinite(input.endMs)) return { ok: false, error: 'Enter a start and an end time' };
  if (input.endMs <= input.startMs) return { ok: false, error: 'End must be after start' };
  if (input.endMs - input.startMs < MIN_EDIT_MINUTES * 60_000) {
    return { ok: false, error: `A window must be at least ${MIN_EDIT_MINUTES} minutes` };
  }
  if (input.endMs - input.startMs > MS_PER_DAY) return { ok: false, error: 'A window can be at most 24 hours' };
  return { ok: true };
}

const BLOCKS: readonly SupplyBlock[] = ['A', 'B', 'C'];

/** Rotation supply of one feeder inside [fromMs, toMs): the blocks it holds. */
export function baseSupplySpans(
  feederId: FeederId,
  rotation: RotationSequence,
  fromMs: number,
  toMs: number,
): TimeSpan[] {
  const spans: TimeSpan[] = [];
  const first = rotationDayFor(fromMs) - 1;
  const last = rotationDayFor(toMs);
  for (let day = first; day <= last; day += 1) {
    const held = assignmentsForDay(rotation, day)[feederId];
    for (const block of BLOCKS) {
      if (held !== block) continue;
      const w = blockWindowForDay(day, block);
      spans.push({ startMs: w.startMs, endMs: w.endMs });
    }
  }
  return clipSpans(spans, fromMs, toMs);
}

/** Supply of one feeder after the operator edits (rotation + ADD - REMOVE), inside [fromMs, toMs). */
export function effectiveSupplySpans(
  feederId: FeederId,
  rotation: RotationSequence,
  edits: readonly SupplyEdit[],
  fromMs: number,
  toMs: number,
): TimeSpan[] {
  const mine = edits.filter((e) => e.feederId === feederId);
  let spans = baseSupplySpans(feederId, rotation, fromMs, toMs);
  // Apply in the order the operator made them, so a later edit wins.
  for (const e of mine) {
    const edit = clipSpans([e], fromMs, toMs);
    spans = e.kind === 'ADD' ? unionSpans(spans, edit) : subtractSpans(spans, edit);
  }
  return normalizeSpans(spans);
}

/**
 * Minutes an edit really changes, given the supply just before it: an ADD counts
 * only minutes not already supplied, a REMOVE only minutes that were supplied.
 */
export function editDeltaMinutes(before: readonly TimeSpan[], edit: Pick<SupplyEdit, 'kind' | 'startMs' | 'endMs'>): number {
  const span: TimeSpan[] = [{ startMs: edit.startMs, endMs: edit.endMs }];
  if (edit.kind === 'ADD') return totalMinutes(subtractSpans(span, before));
  return totalMinutes(subtractSpans(span, subtractSpans(span, before)));
}

export interface EditedStatuses {
  statuses: Record<FeederId, FeederStatus>;
  compensation: Record<FeederId, CompensationWindow | undefined>;
  /** For feeders cut off by a REMOVE edit right now: when that edit ends. */
  removedUntilMs: Record<FeederId, number | undefined>;
}

/**
 * Overlays operator edits on statuses derived from the rotation. For each feeder
 * the last edit (in the order made) that covers `nowMs` decides:
 * - ADD turns a waiting feeder into COMPENSATION (extra supply) for the edit's window.
 * - REMOVE turns an ACTIVE or COMPENSATION feeder into QUEUED.
 * FAULT is never overridden. Inputs are not mutated.
 */
export function applySupplyEdits(
  statuses: Record<FeederId, FeederStatus>,
  compensation: Record<FeederId, CompensationWindow | undefined>,
  edits: readonly SupplyEdit[],
  nowMs: number,
): EditedStatuses {
  const nextStatuses: Record<FeederId, FeederStatus> = { ...statuses };
  const nextComp: Record<FeederId, CompensationWindow | undefined> = { ...compensation };
  const removedUntilMs: Record<FeederId, number | undefined> = {};
  const deciding = new Map<FeederId, SupplyEdit>();
  for (const e of edits) {
    if (nowMs >= e.startMs && nowMs < e.endMs) deciding.set(e.feederId, e);
  }
  for (const [feederId, e] of deciding) {
    const current = statuses[feederId];
    if (current === undefined || current === 'FAULT') continue;
    if (e.kind === 'ADD' && current === 'QUEUED') {
      nextStatuses[feederId] = 'COMPENSATION';
      nextComp[feederId] = {
        startMs: e.startMs,
        endMs: e.endMs,
        durationMin: Math.round((e.endMs - e.startMs) / 60_000),
      };
    } else if (e.kind === 'REMOVE' && (current === 'ACTIVE' || current === 'COMPENSATION')) {
      nextStatuses[feederId] = 'QUEUED';
      removedUntilMs[feederId] = e.endMs;
    }
  }
  return { statuses: nextStatuses, compensation: nextComp, removedUntilMs };
}