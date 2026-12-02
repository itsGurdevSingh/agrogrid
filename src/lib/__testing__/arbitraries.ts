/**
 * Shared fast-check arbitraries for AgroGrid property tests.
 *
 * Test-only module. Imports only types from ../types. Time-of-day arithmetic
 * here uses UTC (06:00 UTC anchor) and is self-contained so these generators
 * do not depend on the schedule engine.
 */
import fc from 'fast-check';
import type {
  AlertSubscriptions,
  Coord,
  FeederId,
  RotationSequence,
} from '../types';
import type { AlertEvent, AlertType } from '../alerts';

// ---------------------------------------------------------------------------
// Local constants and types (kept inline to avoid depending on unwritten modules)
// ---------------------------------------------------------------------------

export const MINUTE_MS = 60_000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;

/** Block start hour (UTC) and length for A/B/C. C crosses midnight. */
export const BLOCK_HOURS = {
  A: { startHour: 6, endHour: 14 },
  B: { startHour: 14, endHour: 22 },
  C: { startHour: 22, endHour: 30 }, // 22:00 -> 06:00 next day
} as const;

export type SuppliedBlock = keyof typeof BLOCK_HOURS;

export type { AlertEvent, AlertType };

export interface BlockInterval {
  block: SuppliedBlock;
  startMs: number;
  endMs: number;
}

export interface OutageInterval {
  startMs: number;
  endMs: number;
}

export interface BlockOutagePair {
  block: BlockInterval;
  outage: OutageInterval;
  /** True when the outage interval is [start, end) with end > start. */
  valid: boolean;
  /** True when the block crosses midnight (Block C) or the outage spans 00:00 UTC. */
  crossesMidnight: boolean;
}

export const FEEDER_IDS: readonly FeederId[] = ['f1', 'f2', 'f3', 'f4'];

// ---------------------------------------------------------------------------
// Timestamps
// ---------------------------------------------------------------------------

/** 2020-01-01 .. 2035-01-01 UTC. */
const MIN_MS = Date.UTC(2020, 0, 1);
const MAX_MS = Date.UTC(2035, 0, 1);

/** Arbitrary epoch-ms timestamp (any millisecond). */
export const timestampArb: fc.Arbitrary<number> = fc.integer({
  min: MIN_MS,
  max: MAX_MS,
});

/** Arbitrary epoch-ms timestamp aligned to a whole minute. */
export const minuteTimestampArb: fc.Arbitrary<number> = fc
  .integer({ min: Math.ceil(MIN_MS / MINUTE_MS), max: Math.floor(MAX_MS / MINUTE_MS) })
  .map((m) => m * MINUTE_MS);

/** Timestamps biased toward block boundaries (06:00, 14:00, 22:00, 00:00 +/- 1 min). */
export const boundaryTimestampArb: fc.Arbitrary<number> = fc
  .tuple(
    fc.integer({ min: Math.floor(MIN_MS / DAY_MS), max: Math.floor(MAX_MS / DAY_MS) }),
    fc.constantFrom(0, 6, 14, 22),
    fc.constantFrom(-1, 0, 1),
  )
  .map(([day, hour, deltaMin]) => day * DAY_MS + hour * HOUR_MS + deltaMin * MINUTE_MS);

/** Mix of general and boundary-biased timestamps. */
export const anyTimestampArb: fc.Arbitrary<number> = fc.oneof(
  { weight: 3, arbitrary: timestampArb },
  { weight: 1, arbitrary: boundaryTimestampArb },
);

// ---------------------------------------------------------------------------
// RotationSequence permutations
// ---------------------------------------------------------------------------

/** Permutation of the four feeder ids as [A, B, C, IDLE] slot holders. */
export const slotPermutationArb: fc.Arbitrary<RotationSequence['slots']> = fc
  .shuffledSubarray([...FEEDER_IDS], { minLength: 4, maxLength: 4 })
  .map((a) => [a[0], a[1], a[2], a[3]] as RotationSequence['slots']);

/** RotationSequence with a random permutation and effective Rotation_Day. */
export const rotationSequenceArb: fc.Arbitrary<RotationSequence> = fc
  .record({
    slots: slotPermutationArb,
    effectiveFromDay: fc.integer({
      min: Math.floor(MIN_MS / DAY_MS),
      max: Math.floor(MAX_MS / DAY_MS),
    }),
  });

// ---------------------------------------------------------------------------
// Block / outage pairs
// ---------------------------------------------------------------------------

/** Block interval on a given UTC day, 06:00-anchored (C ends 06:00 next day). */
export const blockIntervalArb: fc.Arbitrary<BlockInterval> = fc
  .tuple(
    fc.integer({ min: Math.floor(MIN_MS / DAY_MS), max: Math.floor(MAX_MS / DAY_MS) }),
    fc.constantFrom<SuppliedBlock>('A', 'B', 'C'),
  )
  .map(([day, block]) => ({
    block,
    startMs: day * DAY_MS + BLOCK_HOURS[block].startHour * HOUR_MS,
    endMs: day * DAY_MS + BLOCK_HOURS[block].endHour * HOUR_MS,
  }));

function spansMidnight(startMs: number, endMs: number): boolean {
  return Math.floor(startMs / DAY_MS) !== Math.floor((endMs - 1) / DAY_MS);
}

/**
 * Valid pair: outage with end > start, minute-aligned, positioned anywhere from
 * before the block to after it (so it may start before / end after the block).
 */
export const validBlockOutagePairArb: fc.Arbitrary<BlockOutagePair> = blockIntervalArb
  .chain((block) => {
    const lengthMin = (block.endMs - block.startMs) / MINUTE_MS;
    return fc
      .tuple(
        fc.integer({ min: -180, max: lengthMin + 180 }), // start offset (min)
        fc.integer({ min: 1, max: lengthMin + 180 }), // duration (min)
      )
      .map(([off, dur]) => {
        const startMs = block.startMs + off * MINUTE_MS;
        const endMs = startMs + dur * MINUTE_MS;
        return {
          block,
          outage: { startMs, endMs },
          valid: true,
          crossesMidnight: block.block === 'C' || spansMidnight(startMs, endMs),
        };
      });
  });

/** Valid outage inside Block C that truly spans 00:00 UTC. */
export const midnightCrossingPairArb: fc.Arbitrary<BlockOutagePair> = fc
  .tuple(
    fc.integer({ min: Math.floor(MIN_MS / DAY_MS), max: Math.floor(MAX_MS / DAY_MS) }),
    fc.integer({ min: 1, max: 119 }), // minutes before midnight
    fc.integer({ min: 1, max: 359 }), // minutes after midnight (< 06:00)
  )
  .map(([day, before, after]) => {
    const block: BlockInterval = {
      block: 'C',
      startMs: day * DAY_MS + 22 * HOUR_MS,
      endMs: day * DAY_MS + 30 * HOUR_MS,
    };
    const midnight = (day + 1) * DAY_MS;
    return {
      block,
      outage: { startMs: midnight - before * MINUTE_MS, endMs: midnight + after * MINUTE_MS },
      valid: true,
      crossesMidnight: true,
    };
  });

/** Reversed-invalid: outage end strictly before start (not a midnight crossing). */
export const reversedInvalidPairArb: fc.Arbitrary<BlockOutagePair> = blockIntervalArb.chain(
  (block) => {
    const lengthMin = (block.endMs - block.startMs) / MINUTE_MS;
    return fc
      .tuple(
        fc.integer({ min: 0, max: lengthMin }),
        fc.integer({ min: 1, max: lengthMin }),
      )
      .map(([off, back]) => {
        const startMs = block.startMs + off * MINUTE_MS;
        const endMs = startMs - back * MINUTE_MS;
        return {
          block,
          outage: { startMs, endMs },
          valid: false,
          crossesMidnight: false,
        };
      });
  },
);

/** Any block/outage pair: mostly valid, with midnight-crossing and reversed cases mixed in. */
export const blockOutagePairArb: fc.Arbitrary<BlockOutagePair> = fc.oneof(
  { weight: 4, arbitrary: validBlockOutagePairArb },
  { weight: 2, arbitrary: midnightCrossingPairArb },
  { weight: 2, arbitrary: reversedInvalidPairArb },
);

// ---------------------------------------------------------------------------
// Polygons with a guaranteed interior point
// ---------------------------------------------------------------------------

export interface PolygonWithInterior {
  polygon: { type: 'Polygon'; coordinates: Coord[][] };
  /** Strictly inside the polygon. */
  interior: Coord;
}

/**
 * Star-shaped (hence simple) polygon around a center. Vertices are placed at
 * strictly increasing angles with radii in [minR, maxR]; the center is inside
 * because the polygon is star-shaped about it with all radii > 0. A point at
 * a small fraction of the minimum radius from the center is guaranteed interior.
 */
export const polygonWithInteriorArb: fc.Arbitrary<PolygonWithInterior> = fc
  .tuple(
    fc.double({ min: 74, max: 77, noNaN: true }), // lon (Punjab-ish)
    fc.double({ min: 29, max: 32, noNaN: true }), // lat
    fc.integer({ min: 3, max: 10 }), // vertex count
    fc.double({ min: 0.001, max: 0.05, noNaN: true }), // minR
  )
  .chain(([cx, cy, n, minR]) =>
    fc
      .tuple(
        fc.array(fc.double({ min: 1, max: 3, noNaN: true }), { minLength: n, maxLength: n }),
        fc.double({ min: 0, max: 0.9, noNaN: true }), // interior radius fraction
        fc.double({ min: 0, max: Math.PI * 2, noNaN: true, maxExcluded: true }), // interior angle
        fc.double({ min: 0, max: Math.PI * 2 / n * 0.5, noNaN: true }), // phase
      )
      .map(([scales, frac, theta, phase]) => {
        const ring: Coord[] = scales.map((s, i) => {
          const ang = phase + (i * 2 * Math.PI) / n;
          return [cx + Math.cos(ang) * minR * s, cy + Math.sin(ang) * minR * s] as Coord;
        });
        ring.push([ring[0][0], ring[0][1]]);
        // Inscribed circle of radius minR*cos(pi/n) lies inside the minR-radius star; use 0.5 of it.
        const safeR = minR * Math.cos(Math.PI / n) * 0.5;
        const r = safeR * frac;
        const interior: Coord = [cx + Math.cos(theta) * r, cy + Math.sin(theta) * r];
        return { polygon: { type: 'Polygon' as const, coordinates: [ring] }, interior };
      }),
  );

// ---------------------------------------------------------------------------
// Case-mutated name substrings
// ---------------------------------------------------------------------------

export interface MutatedSubstring {
  source: string;
  /** A contiguous substring of `source` with random per-character case flips. */
  query: string;
}

/** Randomly flip the case of each character (non-cased characters unchanged). */
export function caseMutationArb(text: string): fc.Arbitrary<string> {
  return fc
    .array(fc.boolean(), { minLength: text.length, maxLength: text.length })
    .map((flags) =>
      Array.from(text)
        .map((ch, i) => {
          if (!flags[i % flags.length]) return ch;
          const up = ch.toUpperCase();
          return up !== ch ? up : ch.toLowerCase();
        })
        .join(''),
    );
}

/**
 * Given a name (any script, e.g. English or Punjabi), produce a non-empty
 * substring with random case mutation.
 */
export function mutatedSubstringArb(name: string): fc.Arbitrary<MutatedSubstring> {
  const chars = Array.from(name);
  if (chars.length === 0) return fc.constant({ source: name, query: '' });
  return fc
    .tuple(
      fc.integer({ min: 0, max: chars.length - 1 }),
      fc.integer({ min: 1, max: chars.length }),
    )
    .chain(([start, len]) => {
      const sub = chars.slice(start, start + len).join('');
      return caseMutationArb(sub).map((query) => ({ source: name, query }));
    });
}

/** Random ASCII-ish name suitable as a feeder/landmark name for search tests. */
export const nameArb: fc.Arbitrary<string> = fc
  .stringMatching(/^[A-Za-z][A-Za-z0-9 ]{2,19}$/)
  .filter((s) => s.trim().length > 0);

/** Name plus a case-mutated substring of it. */
export const nameWithMutatedSubstringArb: fc.Arbitrary<MutatedSubstring> = nameArb.chain(
  mutatedSubstringArb,
);

// ---------------------------------------------------------------------------
// AlertEvent and subscription sets
// ---------------------------------------------------------------------------

export const feederIdArb: fc.Arbitrary<FeederId> = fc.constantFrom(...FEEDER_IDS);

export const alertTypeArb: fc.Arbitrary<AlertType> = fc.constantFrom<AlertType>(
  'ACTIVE',
  'COMPENSATION',
  'FAULT',
  'SCHEDULE_CHANGE',
);

/** AlertEvent with a unique-ish id derived from its fields plus a random suffix. */
export const alertEventArb: fc.Arbitrary<AlertEvent> = fc
  .record({
    feederId: feederIdArb,
    type: alertTypeArb,
    atMs: timestampArb,
    read: fc.boolean(),
    suffix: fc.integer({ min: 0, max: 1_000_000 }),
  })
  .map(({ feederId, type, atMs, read, suffix }) => ({
    id: `${feederId}-${type}-${atMs}-${suffix}`,
    feederId,
    type,
    atMs,
    read,
  }));

/** List of alert events with distinct ids. */
export function alertEventListArb(maxLength = 150): fc.Arbitrary<AlertEvent[]> {
  return fc.array(alertEventArb, { maxLength }).map((list) => {
    const seen = new Set<string>();
    return list.filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true)));
  });
}

/** Subscription set: any subset of the four feeder ids. */
export const subscriptionSetArb: fc.Arbitrary<Set<FeederId>> = fc
  .subarray([...FEEDER_IDS])
  .map((ids) => new Set(ids));

/** Serialized AlertSubscriptions shape. */
export const alertSubscriptionsArb: fc.Arbitrary<AlertSubscriptions> = fc
  .subarray([...FEEDER_IDS])
  .map((feederIds) => ({ feederIds }));
