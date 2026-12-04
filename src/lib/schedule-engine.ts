/**
 * Schedule engine: pure, deterministic shift-rotation math.
 *
 * No clock reads, randomness, I/O, React or browser dependencies, and inputs
 * are never mutated. The current time is always passed in as `nowMs`.
 *
 * Time model: every `*Ms` value is epoch milliseconds interpreted on a single
 * village wall-clock timeline (assumption A4). `WALL_CLOCK_OFFSET_MS` is added
 * to an epoch value to obtain village-local wall-clock ms; it is 0 so the
 * engine's "06:00" is 06:00 on the same timeline the caller formats with.
 * There is no DST handling, so every block is exactly 8 hours.
 *
 * TIME-ZONE CONVENTION (shared by schedule-engine.ts, clock.ts, compensation.ts):
 * all epoch values live on one timeline whose wall clock is
 *   wallClockMs = epochMs + WALL_CLOCK_OFFSET_MS   (currently 0, i.e. UTC).
 * The other two modules take that offset as an optional argument defaulting to 0:
 *   - clock.formatTimeHHMM  tzOffsetMinutes = WALL_CLOCK_OFFSET_MS / 60_000
 *   - compensation.*        midnightOffsetMs = -WALL_CLOCK_OFFSET_MS
 *     (local midnight instants are k * DAY - WALL_CLOCK_OFFSET_MS)
 * Change the offset only by passing these three values together.
 *
 * Rotation_Day d spans [d*24h + 06:00, (d+1)*24h + 06:00). Within it:
 *   Block A  +00:00 .. +08:00  (06:00-14:00)
 *   Block B  +08:00 .. +16:00  (14:00-22:00)
 *   Block C  +16:00 .. +24:00  (22:00-06:00, crosses midnight)
 * Because days are anchored at 06:00, Block C is one contiguous interval and
 * times 00:00-05:59 fall in Block C of the previous Rotation_Day.
 */

import type {
  BlockId,
  CompensationWindow,
  FeederId,
  FeederStatus,
  RotationSequence,
} from './types';

export type { BlockId, FeederId, RotationSequence } from './types';

export type SupplyBlock = Exclude<BlockId, 'IDLE'>;

export interface BlockWindow {
  block: SupplyBlock;
  /** Inclusive start, epoch ms. */
  startMs: number;
  /** Exclusive end, epoch ms. */
  endMs: number;
  /** Rotation_Day the block belongs to (06:00-anchored). */
  rotationDay: number;
}

export const MS_PER_MINUTE = 60_000;
export const MS_PER_HOUR = 60 * MS_PER_MINUTE;
export const MS_PER_DAY = 24 * MS_PER_HOUR;
export const BLOCK_LENGTH_MS = 8 * MS_PER_HOUR;
/** Rotation_Day boundary: 06:00 local. */
export const ROTATION_ANCHOR_MS = 6 * MS_PER_HOUR;
/** Village wall clock: India Standard Time (UTC+05:30). Blocks, days and every shown time follow it. */
export const WALL_CLOCK_OFFSET_MS = 330 * 60_000;

/** Wall-clock offset in minutes, for the formatters. */
export const WALL_CLOCK_OFFSET_MIN = WALL_CLOCK_OFFSET_MS / 60_000;

/** The instant of local midnight (village wall clock) on the day that holds `ms`. */
export function localDayStart(ms: number): number {
  return Math.floor((ms + WALL_CLOCK_OFFSET_MS) / (24 * 3_600_000)) * (24 * 3_600_000) - WALL_CLOCK_OFFSET_MS;
}

/** How far through its local day an instant is, from 0 (midnight) up to 1. */
export function localDayFraction(ms: number): number {
  const day = 24 * 3_600_000;
  return ((((ms + WALL_CLOCK_OFFSET_MS) % day) + day) % day) / day;
}

/** "YYYY-MM-DDTHH:MM" on the village wall clock, for date-time inputs. */
export function toWallInput(ms: number): string {
  return Number.isFinite(ms) ? new Date(ms + WALL_CLOCK_OFFSET_MS).toISOString().slice(0, 16) : "";
}

/** The instant for a "YYYY-MM-DDTHH:MM" wall-clock value; NaN when empty or invalid. */
export function fromWallInput(value: string): number {
  if (value === "") return Number.NaN;
  return new Date(`${value}:00Z`).getTime() - WALL_CLOCK_OFFSET_MS;
}

/** Slot order of a RotationSequence. */
export const SLOT_ORDER: readonly BlockId[] = ['A', 'B', 'C', 'IDLE'];

const SUPPLY_BLOCKS: readonly SupplyBlock[] = ['A', 'B', 'C'];
const SLOT_COUNT = 4;
/** How many Rotation_Days ahead to search; one full cycle plus the current day. */
const SEARCH_DAYS = SLOT_COUNT + 1;

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

/** Start (06:00) of a Rotation_Day, epoch ms. */
export function rotationDayStartMs(day: number): number {
  return day * MS_PER_DAY + ROTATION_ANCHOR_MS - WALL_CLOCK_OFFSET_MS;
}

/** Rotation_Day containing `nowMs`. 00:00-05:59 belongs to the previous day. */
export function rotationDayFor(nowMs: number): number {
  return Math.floor((nowMs + WALL_CLOCK_OFFSET_MS - ROTATION_ANCHOR_MS) / MS_PER_DAY);
}

/** Window of a given block on a given Rotation_Day. */
export function blockWindowForDay(day: number, block: SupplyBlock): BlockWindow {
  const index = SUPPLY_BLOCKS.indexOf(block);
  const startMs = rotationDayStartMs(day) + index * BLOCK_LENGTH_MS;
  return { block, startMs, endMs: startMs + BLOCK_LENGTH_MS, rotationDay: day };
}

/**
 * Block containing `nowMs`. Block C (22:00-06:00) is a single interval that
 * crosses midnight; times 00:00-05:59 resolve to Block C of the previous day.
 */
export function resolveBlockForTime(nowMs: number): BlockWindow {
  const day = rotationDayFor(nowMs);
  const offset = nowMs - rotationDayStartMs(day); // 0 <= offset < 24h
  const index = Math.min(SUPPLY_BLOCKS.length - 1, Math.floor(offset / BLOCK_LENGTH_MS));
  return blockWindowForDay(day, SUPPLY_BLOCKS[index]);
}

/** Slots rotated forward by `steps`: the feeder in slot i moves to slot i+steps. */
function rotateSlots(
  slots: RotationSequence['slots'],
  steps: number,
): RotationSequence['slots'] {
  const shift = mod(steps, SLOT_COUNT);
  const out: FeederId[] = new Array<FeederId>(SLOT_COUNT);
  for (let i = 0; i < SLOT_COUNT; i += 1) {
    out[(i + shift) % SLOT_COUNT] = slots[i];
  }
  return [out[0], out[1], out[2], out[3]];
}

/**
 * Block (or IDLE) held by every feeder on a Rotation_Day. Each of A, B, C and
 * IDLE is held by exactly one feeder. The sequence advances one slot per day
 * relative to `seq.effectiveFromDay`.
 */
export function assignmentsForDay(seq: RotationSequence, day: number): Record<FeederId, BlockId> {
  const slots = rotateSlots(seq.slots, day - seq.effectiveFromDay);
  const result: Record<FeederId, BlockId> = {};
  for (let i = 0; i < SLOT_COUNT; i += 1) {
    result[slots[i]] = SLOT_ORDER[i];
  }
  return result;
}

/**
 * Operator rotation: advance every feeder by `days` slots. Returns a new
 * sequence; `effectiveFromDay` is unchanged so four advances return an
 * identical sequence.
 */
export function advanceRotation(seq: RotationSequence, days: number): RotationSequence {
  return { slots: rotateSlots(seq.slots, days), effectiveFromDay: seq.effectiveFromDay };
}

/**
 * Earliest block start of `feederId` that is >= `fromMs` (when `inclusive`)
 * or > `fromMs`. Searches the current Rotation_Day and the following cycle.
 * Returns Infinity if the feeder is not in the sequence.
 */
function nextBlockStart(
  feederId: FeederId,
  seq: RotationSequence,
  fromMs: number,
  inclusive: boolean,
): number {
  const firstDay = rotationDayFor(fromMs);
  for (let d = firstDay; d < firstDay + SEARCH_DAYS; d += 1) {
    const block = assignmentsForDay(seq, d)[feederId];
    if (block === undefined || block === 'IDLE') continue;
    const start = blockWindowForDay(d, block).startMs;
    if (inclusive ? start >= fromMs : start > fromMs) return start;
  }
  return Number.POSITIVE_INFINITY;
}

/** Feeder that holds the block containing `nowMs` under the schedule. */
function scheduledHolder(seq: RotationSequence, nowMs: number): FeederId {
  const window = resolveBlockForTime(nowMs);
  const assignments = assignmentsForDay(seq, window.rotationDay);
  return seq.slots.find((id) => assignments[id] === window.block) ?? '';
}

/**
 * Time the feeder starts (or started, if it holds the current block) its
 * supply if the schedule runs uninterrupted. The feeder holding the current
 * block returns that block's start (<= nowMs). Otherwise returns the start of
 * its next block; an idle feeder gets its block on a following day.
 */
export function projectedStartTime(
  feederId: FeederId,
  seq: RotationSequence,
  nowMs: number,
): number {
  const current = resolveBlockForTime(nowMs);
  if (assignmentsForDay(seq, current.rotationDay)[feederId] === current.block) {
    return current.startMs;
  }
  return nextBlockStart(feederId, seq, nowMs, false);
}

/**
 * All feeder ids exactly once, ordered by projected start time, earliest
 * first. A feeder that is ACTIVE (override, or schedule holder with no
 * overriding status) is placed first. A scheduled holder overridden to a
 * non-ACTIVE status is ordered by its next block instead. Ties are broken by
 * slot order for determinism.
 */
export function computeQueueOrder(
  seq: RotationSequence,
  nowMs: number,
  activeOverrides: Partial<Record<FeederId, FeederStatus>>,
): FeederId[] {
  const holder = scheduledHolder(seq, nowMs);
  const currentSlotIndex = (id: FeederId): number => seq.slots.indexOf(id);

  const keyed = seq.slots.map((id) => {
    const override = activeOverrides[id];
    const isActive = override === 'ACTIVE' || (override === undefined && id === holder);
    let key: number;
    if (isActive) {
      key = Math.min(projectedStartTime(id, seq, nowMs), nowMs);
    } else if (id === holder) {
      key = nextBlockStart(id, seq, nowMs, false);
    } else {
      key = projectedStartTime(id, seq, nowMs);
    }
    return { id, isActive, key };
  });

  keyed.sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    if (a.key !== b.key) return a.key < b.key ? -1 : 1;
    return currentSlotIndex(a.id) - currentSlotIndex(b.id);
  });
  return keyed.map((k) => k.id);
}

/**
 * Status derived from the schedule. Precedence:
 *  1. `fault` true -> FAULT (an unresolved fault overrides everything).
 *  2. `nowMs` in [compensation.startMs, compensation.endMs) -> COMPENSATION.
 *  3. Feeder holds the block containing `nowMs` -> ACTIVE.
 *  4. Otherwise -> QUEUED (includes the idle feeder).
 */
export function statusFromSchedule(
  feederId: FeederId,
  seq: RotationSequence,
  nowMs: number,
  compensation?: CompensationWindow,
  fault = false,
): FeederStatus {
  if (fault) return 'FAULT';
  if (compensation !== undefined && nowMs >= compensation.startMs && nowMs < compensation.endMs) {
    return 'COMPENSATION';
  }
  return scheduledHolder(seq, nowMs) === feederId ? 'ACTIVE' : 'QUEUED';
}

/** Assignments for `days` consecutive Rotation_Days starting at `startDay`. */
export function fairnessSchedule(
  seq: RotationSequence,
  startDay: number,
  days: number,
): Array<{ day: number; assignments: Record<FeederId, BlockId> }> {
  const out: Array<{ day: number; assignments: Record<FeederId, BlockId> }> = [];
  for (let i = 0; i < days; i += 1) {
    out.push({ day: startDay + i, assignments: assignmentsForDay(seq, startDay + i) });
  }
  return out;
}
