/**
 * Planned power cuts: interruptions with a defined start and end time.
 * - SCHEDULED: announced by the central or top-level stations (load shedding or
 *   another announced cut).
 * - PERMIT: work near the lines; a lineman or the public takes a permit first.
 * Unplanned outages stay in `Fault`. Pure module: no React, browser or clock
 * dependencies; the current time is always an argument.
 */

import type { FeederId } from './types';

export type PlannedCutKind = 'SCHEDULED' | 'PERMIT';

export const PLANNED_CUT_KINDS: readonly PlannedCutKind[] = ['SCHEDULED', 'PERMIT'];

export const MAX_CUT_NOTE_LENGTH = 120;

export interface PlannedCut {
  id: string;
  feederId: FeederId;
  kind: PlannedCutKind;
  /** Epoch ms, inclusive. */
  startMs: number;
  /** Epoch ms, exclusive. Always after `startMs`. */
  endMs: number;
  /** Optional short reason, for example "Line work near the canal road". */
  note?: string;
}

export type PlannedCutInput = Omit<PlannedCut, 'id'>;

export type CutValidation =
  | { ok: true; value: PlannedCutInput }
  | { ok: false; field: 'feederId' | 'kind' | 'startMs' | 'endMs' | 'note'; error: string };

function isKind(value: unknown): value is PlannedCutKind {
  return typeof value === 'string' && (PLANNED_CUT_KINDS as readonly string[]).includes(value);
}

function isTime(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** Validates the input of a new cut against the known feeder ids. Never throws. */
export function validatePlannedCutInput(
  input: unknown,
  knownFeederIds: ReadonlySet<FeederId>,
): CutValidation {
  if (typeof input !== 'object' || input === null) {
    return { ok: false, field: 'feederId', error: 'Cut must be an object' };
  }
  const o = input as Record<string, unknown>;
  if (typeof o.feederId !== 'string' || !knownFeederIds.has(o.feederId)) {
    return { ok: false, field: 'feederId', error: 'Unknown feeder' };
  }
  if (!isKind(o.kind)) return { ok: false, field: 'kind', error: 'Kind must be SCHEDULED or PERMIT' };
  if (!isTime(o.startMs)) return { ok: false, field: 'startMs', error: 'Start must be a time' };
  if (!isTime(o.endMs)) return { ok: false, field: 'endMs', error: 'End must be a time' };
  if (o.endMs <= o.startMs) return { ok: false, field: 'endMs', error: 'End must be after start' };
  const value: PlannedCutInput = { feederId: o.feederId, kind: o.kind, startMs: o.startMs, endMs: o.endMs };
  if (o.note !== undefined) {
    if (typeof o.note !== 'string' || o.note.length > MAX_CUT_NOTE_LENGTH) {
      return { ok: false, field: 'note', error: `Note must be at most ${MAX_CUT_NOTE_LENGTH} characters` };
    }
    if (o.note.trim() !== '') value.note = o.note.trim();
  }
  return { ok: true, value };
}

/** Keeps only well-formed cuts for known feeders (used when reading stored state). */
export function sanitizePlannedCuts(raw: unknown, knownFeederIds: ReadonlySet<FeederId>): PlannedCut[] {
  if (!Array.isArray(raw)) return [];
  const out: PlannedCut[] = [];
  const seen = new Set<string>();
  for (const entry of raw as unknown[]) {
    if (typeof entry !== 'object' || entry === null) continue;
    const id = (entry as { id?: unknown }).id;
    if (typeof id !== 'string' || id === '' || seen.has(id)) continue;
    const checked = validatePlannedCutInput(entry, knownFeederIds);
    if (!checked.ok) continue;
    seen.add(id);
    out.push({ id, ...checked.value });
  }
  return out;
}

/** The cut that covers `nowMs` for a feeder, if any. The earliest-ending one wins. */
export function activeCut(
  cuts: readonly PlannedCut[],
  feederId: FeederId,
  nowMs: number,
): PlannedCut | undefined {
  let best: PlannedCut | undefined;
  for (const c of cuts) {
    if (c.feederId !== feederId || nowMs < c.startMs || nowMs >= c.endMs) continue;
    if (best === undefined || c.endMs < best.endMs) best = c;
  }
  return best;
}

/** The next cut that starts after `nowMs` and before `beforeMs`, if any. */
export function upcomingCut(
  cuts: readonly PlannedCut[],
  feederId: FeederId,
  nowMs: number,
  beforeMs: number,
): PlannedCut | undefined {
  let best: PlannedCut | undefined;
  for (const c of cuts) {
    if (c.feederId !== feederId || c.startMs <= nowMs || c.startMs >= beforeMs) continue;
    if (best === undefined || c.startMs < best.startMs) best = c;
  }
  return best;
}
