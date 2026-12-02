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

// ===========================================================================
// Area selection and multi-substation arbitraries (Requirements 52.2-52.5)
// ===========================================================================

import type {
  AreaSelection,
  CompensationWindow,
  DemoSubstation,
  Fault,
  FaultCategory,
  Feeder,
  FeederStatus,
  LocalizedName,
  SeedVillage,
} from '../types';
import type { PinLookupResult } from '../pincode';

// ---------------------------------------------------------------------------
// Coordinates
// ---------------------------------------------------------------------------

/** Valid [lon, lat] pair anywhere on Earth. */
export const coordArb: fc.Arbitrary<Coord> = fc
  .tuple(
    fc.double({ min: -180, max: 180, noNaN: true, noDefaultInfinity: true }),
    fc.double({ min: -90, max: 90, noNaN: true, noDefaultInfinity: true }),
  )
  .map(([lon, lat]) => [lon, lat] as Coord);

/** Valid [lon, lat] pair in the Punjab demo region. */
export const punjabCoordArb: fc.Arbitrary<Coord> = fc
  .tuple(fc.double({ min: 74, max: 77, noNaN: true }), fc.double({ min: 29, max: 32, noNaN: true }))
  .map(([lon, lat]) => [lon, lat] as Coord);

/** Coordinate-like values including malformed ones (NaN, Infinity, wrong length, wrong type). */
export const malformedCoordArb: fc.Arbitrary<unknown> = fc.oneof(
  fc.constant([Number.NaN, 30]),
  fc.constant([75, Number.POSITIVE_INFINITY]),
  fc.constant([75]),
  fc.constant([]),
  fc.constant(null),
  fc.constant(['75', '30']),
  fc.constant({ lon: 75, lat: 30 }),
);

// ---------------------------------------------------------------------------
// PIN_Code strings
// ---------------------------------------------------------------------------

const GURMUKHI_DIGITS = '੦੧੨੩੪੫੬੭੮੯';

/** A single digit char, ASCII or Gurmukhi, representing digit value `d`. */
function digitChar(d: number, gurmukhi: boolean): string {
  return gurmukhi ? GURMUKHI_DIGITS[d] : String(d);
}

const pinSeparatorArb: fc.Arbitrary<string> = fc.constantFrom('', '', '', ' ', '  ', '\t', '\n', '-', ' - ');

/** Six-digit value with a non-zero first digit, as a numeric digit array. */
const pinDigitsArb: fc.Arbitrary<number[]> = fc
  .tuple(fc.integer({ min: 1, max: 9 }), fc.array(fc.integer({ min: 0, max: 9 }), { minLength: 5, maxLength: 5 }))
  .map(([first, rest]) => [first, ...rest]);

export interface PinCodeSample {
  /** Raw text as a farmer might type it: mixed numerals plus whitespace/punctuation. */
  raw: string;
  /** Western-digit form of the same six digits. */
  ascii: string;
}

/**
 * Valid PIN_Code in a random mix of ASCII and Gurmukhi digits, with optional
 * leading/trailing/embedded whitespace. `ascii` is the expected normalised value.
 */
export const mixedPinCodeArb: fc.Arbitrary<PinCodeSample> = pinDigitsArb.chain((digits) =>
  fc
    .tuple(
      fc.array(fc.boolean(), { minLength: 6, maxLength: 6 }),
      fc.array(pinSeparatorArb, { minLength: 7, maxLength: 7 }),
    )
    .map(([guru, seps]) => {
      let raw = seps[0];
      digits.forEach((d, i) => {
        raw += digitChar(d, guru[i]) + seps[i + 1];
      });
      return { raw, ascii: digits.join('') };
    }),
);

/** Canonical valid PIN_Code string: six ASCII digits, first non-zero. */
export const validPinCodeArb: fc.Arbitrary<string> = pinDigitsArb.map((d) => d.join(''));

/** Strings that are never valid PIN_Codes after normalisation (wrong length or leading 0). */
export const invalidPinCodeArb: fc.Arbitrary<string> = fc.oneof(
  fc.array(fc.integer({ min: 0, max: 9 }), { minLength: 0, maxLength: 5 }).map((d) => d.join('')),
  fc.array(fc.integer({ min: 0, max: 9 }), { minLength: 7, maxLength: 10 }).map((d) => d.join('')),
  fc.array(fc.integer({ min: 0, max: 9 }), { minLength: 5, maxLength: 5 }).map((d) => '0' + d.join('')),
  fc.constantFrom('', ' ', 'abcdef', '14100a', '١٤١٠٠١'),
);

/** Any PIN-ish text: mixed valid, invalid, and arbitrary strings. */
export const anyPinTextArb: fc.Arbitrary<string> = fc.oneof(
  mixedPinCodeArb.map((s) => s.raw),
  invalidPinCodeArb,
  fc.string({ maxLength: 12 }),
);

// ---------------------------------------------------------------------------
// India Post response bodies and PinLookupResult
// ---------------------------------------------------------------------------

const postNameArb: fc.Arbitrary<string> = fc.stringMatching(/^[A-Z][a-z]{2,11}( [A-Z][a-z]{2,8})?$/);

export interface PostOfficeEntry {
  Name: string;
  District: string;
  State: string;
}

/** Well-formed post office entry (Name, District, State all non-blank). */
export const postOfficeArb: fc.Arbitrary<PostOfficeEntry> = fc.record({
  Name: postNameArb,
  District: postNameArb,
  State: postNameArb,
});

/** Well-formed India Post success body, with duplicate Names possible. */
export const successPinBodyArb: fc.Arbitrary<unknown> = fc
  .array(postOfficeArb, { minLength: 1, maxLength: 8 })
  .map((offices) => [{ Message: `Number of pincode(s) found:${offices.length}`, Status: 'Success', PostOffice: offices }]);

/** Error / "no records" bodies: well-shaped but not a usable result. */
export const noResultPinBodyArb: fc.Arbitrary<unknown> = fc.constantFrom<unknown>(
  [{ Message: 'No records found', Status: 'Error', PostOffice: null }],
  [{ Message: 'No records found', Status: 'Success', PostOffice: [] }],
  [{ Message: 'The requested resource was not found', Status: '404', PostOffice: null }],
  [],
);

/** Malformed bodies of arbitrary shape. */
export const malformedPinBodyArb: fc.Arbitrary<unknown> = fc.oneof(
  fc.constantFrom<unknown>(
    null,
    undefined,
    42,
    'Success',
    {},
    { Status: 'Success' },
    [null],
    [42],
    [{}],
    [{ Status: 'Success' }],
    [{ Status: 'Success', PostOffice: 'x' }],
    [{ Status: 'Success', PostOffice: [null, 1, 'a', {}] }],
    [{ Status: 'Success', PostOffice: [{ Name: '', District: 'D', State: 'S' }] }],
    [{ Status: 'Success', PostOffice: [{ Name: 'N', District: 3, State: 'S' }] }],
    [{ Status: 'Success', PostOffice: [{ Name: '  ', District: 'D', State: 'S' }] }],
  ),
  fc.jsonValue(),
);

/** Any India Post body: success, no-result, or malformed. */
export const anyPinBodyArb: fc.Arbitrary<unknown> = fc.oneof(
  { weight: 3, arbitrary: successPinBodyArb },
  { weight: 1, arbitrary: noResultPinBodyArb },
  { weight: 2, arbitrary: malformedPinBodyArb },
);

/** Valid PinLookupResult: non-blank district/state and unique, non-blank village names. */
export const pinLookupResultArb: fc.Arbitrary<PinLookupResult> = fc.record({
  district: postNameArb,
  state: postNameArb,
  villages: fc.uniqueArray(postNameArb, { minLength: 1, maxLength: 8 }),
});

// ---------------------------------------------------------------------------
// Demo_Substation generator with controllable id-collision injection
// ---------------------------------------------------------------------------

const localizedNameArb: fc.Arbitrary<LocalizedName> = fc.record({
  en: postNameArb,
  pa: fc.constantFrom('ਲੁਧਿਆਣਾ', 'ਜਗਰਾਉਂ', 'ਸਮਰਾਲਾ', 'ਸਾਹਨੇਵਾਲ', 'ਰਾਮਪੁਰ'),
});

const SLOTS_ORDER = ['A', 'B', 'C', 'IDLE'] as const;

function buildFeeder(subId: string, index: number, name: LocalizedName, coord: Coord): Feeder {
  const [x, y] = coord;
  const d = 0.01;
  return {
    id: `${subId}-F${index + 1}`,
    name,
    boundary: {
      type: 'Polygon',
      coordinates: [[[x, y], [x + d, y], [x + d, y + d], [x, y + d], [x, y]]],
    },
    line: { type: 'LineString', coordinates: [[x, y], [x + d, y + d]] },
    landmarks: [
      { name, coord: [x + d / 4, y + d / 4] },
      { name, coord: [x + d / 2, y + d / 2] },
    ],
    transformers: [
      { id: `${subId}-TR-F${index + 1}-01`, coord: [x + d / 4, y] },
      { id: `${subId}-TR-F${index + 1}-02`, coord: [x + d / 2, y] },
    ],
    lineman: { name: 'Test Lineman', phone: '+91 98760 00000' },
    status: index === 0 ? 'ACTIVE' : 'QUEUED',
    queuePosition: index + 1,
    initialSlot: SLOTS_ORDER[index],
  };
}

/** One internally consistent Demo_Substation with the given id (prefixed child ids). */
export function demoSubstationArb(id: string): fc.Arbitrary<DemoSubstation> {
  return fc
    .tuple(
      localizedNameArb,
      localizedNameArb,
      punjabCoordArb,
      fc.uniqueArray(validPinCodeArb, { minLength: 1, maxLength: 3 }),
      fc.array(fc.tuple(localizedNameArb, punjabCoordArb), { minLength: 2, maxLength: 5 }),
      slotPermutationArb,
    )
    .map(([name, district, coord, pinCodes, villageSeeds, perm]) => {
      const villages: SeedVillage[] = villageSeeds.map(([vName, vCoord], i) => ({
        id: `${id}-V${i + 1}`,
        name: vName,
        coord: vCoord,
        pinCode: pinCodes[i % pinCodes.length],
      }));
      const feeders = [0, 1, 2, 3].map((i) => buildFeeder(id, i, name, coord));
      // Rotation slots must hold this substation's own feeder ids.
      const slots = perm.map((fid) => `${id}-F${FEEDER_IDS.indexOf(fid) + 1}`) as RotationSequence['slots'];
      return {
        id,
        name,
        district,
        coord,
        pinCodes,
        villages,
        feeders,
        rotation: { slots, effectiveFromDay: 0 },
        demoClock: { mode: 'device', fixedAtMs: 0, speedMultiplier: 1, epochMs: 0 },
      } satisfies DemoSubstation;
    });
}

export type CollisionKind = 'none' | 'feeder' | 'transformer' | 'village' | 'substation';

export interface SubstationSet {
  substations: DemoSubstation[];
  /** The id deliberately duplicated across substations, or null when none was injected. */
  duplicatedId: string | null;
  /** Ids (in order) of the substations that declare `duplicatedId`. */
  collidingSubstationIds: string[];
}

/**
 * 2-4 Demo_Substations with distinct ids. `collision` controls injection:
 * 'none' yields globally unique ids; 'feeder' | 'transformer' | 'village' copies
 * one such id from the first substation into a later one; 'substation' gives
 * two substations the same id. Pass an array to let fast-check pick among kinds.
 */
export function substationSetArb(
  collision: CollisionKind | readonly CollisionKind[] = 'none',
): fc.Arbitrary<SubstationSet> {
  const kindArb: fc.Arbitrary<CollisionKind> = Array.isArray(collision)
    ? fc.constantFrom(...(collision as readonly CollisionKind[]))
    : fc.constant(collision as CollisionKind);
  return fc
    .tuple(fc.integer({ min: 2, max: 4 }), kindArb, fc.integer({ min: 0, max: 3 }))
    .chain(([count, kind, pick]) => {
      const ids = Array.from({ length: count }, (_, i) => `SUB-T${String(i + 1).padStart(2, '0')}`);
      return fc.tuple(...ids.map((id) => demoSubstationArb(id))).map((subs): SubstationSet => {
        const list = subs as DemoSubstation[];
        if (kind === 'none') return { substations: list, duplicatedId: null, collidingSubstationIds: [] };
        const first = list[0];
        const target = list[list.length - 1];
        if (kind === 'substation') {
          const dup = { ...target, id: first.id };
          return {
            substations: [...list.slice(0, -1), dup],
            duplicatedId: first.id,
            collidingSubstationIds: [first.id, dup.id],
          };
        }
        if (kind === 'feeder') {
          const dupId = first.feeders[pick].id;
          const feeders = target.feeders.map((f, i) => (i === pick ? { ...f, id: dupId } : f));
          return {
            substations: [...list.slice(0, -1), { ...target, feeders }],
            duplicatedId: dupId,
            collidingSubstationIds: [first.id, target.id],
          };
        }
        if (kind === 'transformer') {
          const dupId = first.feeders[pick].transformers[0].id;
          const feeders = target.feeders.map((f, i) =>
            i === pick ? { ...f, transformers: [{ ...f.transformers[0], id: dupId }, ...f.transformers.slice(1)] } : f,
          );
          return {
            substations: [...list.slice(0, -1), { ...target, feeders }],
            duplicatedId: dupId,
            collidingSubstationIds: [first.id, target.id],
          };
        }
        const dupId = first.villages[0].id;
        const villages = target.villages.map((v, i) => (i === 0 ? { ...v, id: dupId } : v));
        return {
          substations: [...list.slice(0, -1), { ...target, villages }],
          duplicatedId: dupId,
          collidingSubstationIds: [first.id, target.id],
        };
      });
    });
}

// ---------------------------------------------------------------------------
// AreaSelection (well-formed and partial / malformed)
// ---------------------------------------------------------------------------

/** Well-formed AreaSelection for a given substation id. */
export function areaSelectionArb(substationId: string): fc.Arbitrary<AreaSelection> {
  return fc.record({
    substationId: fc.constant(substationId),
    pinCode: fc.option(validPinCodeArb, { nil: null }),
    villageRef: fc.option(postNameArb, { nil: null }),
  });
}

/**
 * Raw values to feed sanitizeAreaSelection: valid objects, objects with missing
 * or wrongly-typed fields, unknown substation ids, and non-objects.
 */
export function rawAreaSelectionArb(knownIds: readonly string[]): fc.Arbitrary<unknown> {
  const knownIdArb = knownIds.length > 0 ? fc.constantFrom(...knownIds) : fc.constant('SUB-NONE');
  const looseValueArb = fc.oneof(
    validPinCodeArb,
    invalidPinCodeArb,
    postNameArb,
    fc.constant(''),
    fc.constant('   '),
    fc.constant(null),
    fc.constant(undefined),
    fc.integer(),
    fc.boolean(),
    fc.constant([]),
    fc.constant({}),
  );
  return fc.oneof(
    { weight: 3, arbitrary: knownIdArb.chain((id) => areaSelectionArb(id)) },
    {
      weight: 4,
      arbitrary: fc
        .record(
          {
            substationId: fc.oneof(knownIdArb, fc.string({ maxLength: 10 }), fc.constant(null), fc.integer()),
            pinCode: looseValueArb,
            villageRef: looseValueArb,
          },
          { requiredKeys: [] },
        )
        .map((o) => o as unknown),
    },
    { weight: 1, arbitrary: fc.constantFrom<unknown>(null, undefined, 0, 'x', [], [1, 2], true) },
  );
}

/** Stored-string form: JSON of a raw selection, a truncated JSON string, or garbage. */
export function storedAreaSelectionArb(knownIds: readonly string[]): fc.Arbitrary<string | null> {
  return fc.oneof(
    { weight: 3, arbitrary: rawAreaSelectionArb(knownIds).map((v) => JSON.stringify(v) ?? 'undefined') },
    { weight: 1, arbitrary: fc.constantFrom<string | null>(null, '', '{', '[]', 'null', 'not json') },
    {
      weight: 1,
      arbitrary: knownIds.length
        ? fc
            .constantFrom(...knownIds)
            .chain((id) => areaSelectionArb(id))
            .map((a) => JSON.stringify(a).slice(0, -3))
        : fc.constant('{"substationId":'),
    },
  );
}

// ---------------------------------------------------------------------------
// Status / compensation / fault combinations (Now_Summary and Feeder_Row inputs)
// ---------------------------------------------------------------------------

export const feederStatusArb: fc.Arbitrary<FeederStatus> = fc.constantFrom<FeederStatus>(
  'ACTIVE',
  'QUEUED',
  'FAULT',
  'COMPENSATION',
);

export const faultCategoryArb: fc.Arbitrary<FaultCategory> = fc.constantFrom<FaultCategory>('KNOWN', 'UNKNOWN');

/** Compensation window with minute-aligned bounds and consistent durationMin. */
export const compensationWindowArb: fc.Arbitrary<CompensationWindow> = fc
  .tuple(minuteTimestampArb, fc.integer({ min: 1, max: 480 }))
  .map(([startMs, durationMin]) => ({ startMs, endMs: startMs + durationMin * MINUTE_MS, durationMin }));

/** Fault for a feeder; KNOWN faults carry reason and etaMs, UNKNOWN faults do not. */
export function faultArb(feederId: FeederId): fc.Arbitrary<Fault> {
  return fc
    .tuple(
      faultCategoryArb,
      fc.integer({ min: 1, max: 480 }),
      minuteTimestampArb,
      fc.integer({ min: 0, max: 240 }),
      fc.boolean(),
      postNameArb,
      fc.integer({ min: 1, max: 600 }),
    )
    .map(([category, lostMinutes, outageStartMs, loggedDelayMin, resolved, reason, etaDelayMin]) => {
      const loggedAtMs = outageStartMs + loggedDelayMin * MINUTE_MS;
      const base: Fault = { feederId, category, lostMinutes, outageStartMs, loggedAtMs, resolved };
      return category === 'KNOWN'
        ? { ...base, reason, etaMs: loggedAtMs + etaDelayMin * MINUTE_MS }
        : base;
    });
}

export interface FeederStateCombo {
  feederId: FeederId;
  status: FeederStatus;
  compensation: CompensationWindow | undefined;
  fault: Fault | undefined;
}

/**
 * Per-feeder state combination. Status is consistent with the optional pieces:
 * FAULT carries an unresolved fault, COMPENSATION carries a compensation window,
 * ACTIVE/QUEUED may carry a resolved fault or a stray window (history).
 */
export function feederStateComboArb(feederId: FeederId): fc.Arbitrary<FeederStateCombo> {
  return fc
    .tuple(feederStatusArb, compensationWindowArb, faultArb(feederId), fc.boolean(), fc.boolean())
    .map(([status, window, fault, withWindow, withFault]) => {
      if (status === 'FAULT') {
        return { feederId, status, compensation: withWindow ? window : undefined, fault: { ...fault, resolved: false } };
      }
      if (status === 'COMPENSATION') {
        return { feederId, status, compensation: window, fault: withFault ? { ...fault, resolved: true } : undefined };
      }
      return {
        feederId,
        status,
        compensation: withWindow ? window : undefined,
        fault: withFault ? { ...fault, resolved: true } : undefined,
      };
    });
}

/** Combinations for all four feeders of a substation (ids as given). */
export function feederStateCombosArb(feederIds: readonly FeederId[]): fc.Arbitrary<FeederStateCombo[]> {
  return fc.tuple(...feederIds.map((id) => feederStateComboArb(id))).map((a) => a as FeederStateCombo[]);
}
