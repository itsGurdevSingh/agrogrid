/**
 * Seed_Data for the demo village substation, plus a validating loader.
 * Pure: no React, browser, clock, or random dependencies.
 */

import type {
  BlockId,
  DemoClock,
  Feeder,
  FeederId,
  RotationSequence,
  SubstationState,
} from './types';
import { validateFeeder, validateSubstationState } from './validation';

// ---------------------------------------------------------------------------
// Blocks (Requirement 1.7)
// ---------------------------------------------------------------------------

export type SupplyBlockId = Exclude<BlockId, 'IDLE'>;

export interface BlockDefinition {
  id: SupplyBlockId;
  /** Start hour, 0-23, local time. */
  startHour: number;
  /** End hour, 0-23, local time. For Block C this is less than startHour (crosses midnight). */
  endHour: number;
  crossesMidnight: boolean;
}

export const BLOCK_A: BlockDefinition = { id: 'A', startHour: 6, endHour: 14, crossesMidnight: false };
export const BLOCK_B: BlockDefinition = { id: 'B', startHour: 14, endHour: 22, crossesMidnight: false };
export const BLOCK_C: BlockDefinition = { id: 'C', startHour: 22, endHour: 6, crossesMidnight: true };

export const BLOCKS: readonly [BlockDefinition, BlockDefinition, BlockDefinition] = [BLOCK_A, BLOCK_B, BLOCK_C];

/** Rotation slot order is fixed: Block A, Block B, Block C, Idle. */
export const SLOT_ORDER: readonly BlockId[] = ['A', 'B', 'C', 'IDLE'];

// ---------------------------------------------------------------------------
// Initial rotation and clock (Requirement 1.8)
// ---------------------------------------------------------------------------

/** Rotation_Day number (06:00-anchored epoch day) used as the seed's effective day: 2025-01-01. */
export const SEED_EFFECTIVE_FROM_DAY = 20089;

/** Slots [A, B, C, IDLE] held by feeders F1..F4 respectively. */
export const SEED_ROTATION: RotationSequence = {
  slots: ['F1', 'F2', 'F3', 'F4'],
  effectiveFromDay: SEED_EFFECTIVE_FROM_DAY,
};

/** Demo_Clock defaults to device time. */
export const SEED_DEMO_CLOCK: DemoClock = {
  mode: 'device',
  fixedAtMs: 0,
  epochMs: 0,
  speedMultiplier: 1,
};

// ---------------------------------------------------------------------------
// Feeders (Requirements 1.1-1.6)
// Coordinates are GeoJSON [longitude, latitude]. Four adjacent rectangular
// zones in a 2x2 grid around a village near Ludhiana, Punjab.
// ---------------------------------------------------------------------------

type Pos = [number, number];

function rect(west: number, south: number, east: number, north: number): GeoJSON.Polygon {
  const ring: Pos[] = [
    [west, south],
    [east, south],
    [east, north],
    [west, north],
    [west, south],
  ];
  return { type: 'Polygon', coordinates: [ring] };
}

const LON0 = 75.8;
const LON1 = 75.82;
const LON2 = 75.84;
const LAT0 = 30.9;
const LAT1 = 30.92;
const LAT2 = 30.94;

export const SEED_FEEDERS: readonly Feeder[] = [
  {
    id: 'F1',
    name: { en: 'Rampur Feeder', pa: 'ਰਾਮਪੁਰ ਫੀਡਰ' },
    boundary: rect(LON0, LAT1, LON1, LAT2),
    line: { type: 'LineString', coordinates: [[75.8, 30.93], [75.81, 30.931], [75.82, 30.93]] },
    landmarks: [
      { name: { en: 'Gurdwara Sahib', pa: 'ਗੁਰਦੁਆਰਾ ਸਾਹਿਬ' }, coord: [75.805, 30.926] },
      { name: { en: 'Government School', pa: 'ਸਰਕਾਰੀ ਸਕੂਲ' }, coord: [75.814, 30.934] },
    ],
    transformers: [
      { id: 'TR-F1-01', coord: [75.803, 30.929] },
      { id: 'TR-F1-02', coord: [75.816, 30.932] },
    ],
    lineman: { name: 'Gurpreet Singh', phone: '+91 98760 11111' },
    status: 'ACTIVE',
    queuePosition: 1,
    initialSlot: 'A',
  },
  {
    id: 'F2',
    name: { en: 'Kalyan Feeder', pa: 'ਕਲਿਆਣ ਫੀਡਰ' },
    boundary: rect(LON1, LAT1, LON2, LAT2),
    line: { type: 'LineString', coordinates: [[75.82, 30.93], [75.83, 30.929], [75.84, 30.93]] },
    landmarks: [
      { name: { en: 'Canal Outlet', pa: 'ਨਹਿਰ ਦਾ ਮੋਘਾ' }, coord: [75.825, 30.927] },
      { name: { en: 'Village Temple', pa: 'ਪਿੰਡ ਦਾ ਮੰਦਰ' }, coord: [75.835, 30.935] },
    ],
    transformers: [
      { id: 'TR-F2-01', coord: [75.823, 30.931] },
      { id: 'TR-F2-02', coord: [75.836, 30.928] },
    ],
    lineman: { name: 'Harjinder Kaur', phone: '+91 98760 22222' },
    status: 'QUEUED',
    queuePosition: 2,
    initialSlot: 'B',
  },
  {
    id: 'F3',
    name: { en: 'Bhagta Feeder', pa: 'ਭਗਤਾ ਫੀਡਰ' },
    boundary: rect(LON0, LAT0, LON1, LAT1),
    line: { type: 'LineString', coordinates: [[75.8, 30.91], [75.81, 30.909], [75.82, 30.91]] },
    landmarks: [
      { name: { en: 'Grain Market', pa: 'ਅਨਾਜ ਮੰਡੀ' }, coord: [75.806, 30.906] },
      { name: { en: 'Dispensary', pa: 'ਡਿਸਪੈਂਸਰੀ' }, coord: [75.815, 30.914] },
    ],
    transformers: [
      { id: 'TR-F3-01', coord: [75.804, 30.911] },
      { id: 'TR-F3-02', coord: [75.817, 30.908] },
    ],
    lineman: { name: 'Baldev Singh', phone: '+91 98760 33333' },
    status: 'QUEUED',
    queuePosition: 3,
    initialSlot: 'C',
  },
  {
    id: 'F4',
    name: { en: 'Sidhwan Feeder', pa: 'ਸਿੱਧਵਾਂ ਫੀਡਰ' },
    boundary: rect(LON1, LAT0, LON2, LAT1),
    line: { type: 'LineString', coordinates: [[75.82, 30.91], [75.83, 30.911], [75.84, 30.91]] },
    landmarks: [
      { name: { en: 'Water Tank', pa: 'ਪਾਣੀ ਦੀ ਟੈਂਕੀ' }, coord: [75.826, 30.914] },
      { name: { en: 'Bus Stop', pa: 'ਬੱਸ ਅੱਡਾ' }, coord: [75.835, 30.906] },
    ],
    transformers: [
      { id: 'TR-F4-01', coord: [75.824, 30.909] },
      { id: 'TR-F4-02', coord: [75.838, 30.912] },
    ],
    lineman: { name: 'Manjit Singh', phone: '+91 98760 44444' },
    status: 'QUEUED',
    queuePosition: 4,
    initialSlot: 'IDLE',
  },
];

// ---------------------------------------------------------------------------
// Loader (Requirements 1.1-1.8, 1.10)
// ---------------------------------------------------------------------------

export type SeedLoadResult =
  | { ok: true; value: SubstationState }
  | { ok: false; error: string; field: string; feederId?: string };

function seedFail(field: string, detail: string, feederId?: string): SeedLoadResult {
  const who = feederId !== undefined ? `feeder "${feederId}"` : 'seed data';
  const r: SeedLoadResult = {
    ok: false,
    error: `Invalid seed data: ${who}, field "${field}": ${detail}`,
    field,
  };
  if (feederId !== undefined) r.feederId = feederId;
  return r;
}

/** Builds a fresh, deep-copied SubstationState from the given seed pieces. */
function buildState(
  feeders: readonly Feeder[],
  rotation: RotationSequence,
  demoClock: DemoClock,
): SubstationState {
  const copy = JSON.parse(JSON.stringify({ feeders, rotation, demoClock })) as {
    feeders: Feeder[];
    rotation: RotationSequence;
    demoClock: DemoClock;
  };
  const byId: Record<FeederId, Feeder> = {};
  for (const f of copy.feeders) byId[f.id] = f;
  return {
    feeders: byId,
    faults: [],
    compensation: {},
    rotation: copy.rotation,
    operatorLog: [],
    demoClock: copy.demoClock,
  };
}

/**
 * Validates seed feeders/rotation and returns a SubstationState, or an error
 * naming the invalid field and affected feeder. Never throws.
 */
export function loadSeed(
  feeders: unknown = SEED_FEEDERS,
  rotation: RotationSequence = SEED_ROTATION,
  demoClock: DemoClock = SEED_DEMO_CLOCK,
): SeedLoadResult {
  try {
    if (!Array.isArray(feeders)) return seedFail('feeders', 'must be an array');
    if (feeders.length !== 4) return seedFail('feeders', `must contain exactly 4 feeders, found ${feeders.length}`);

    const valid: Feeder[] = [];
    const ids = new Set<string>();
    for (const raw of feeders) {
      const r = validateFeeder(raw);
      if (!r.ok) return seedFail(r.field ?? 'feeder', r.error, r.feederId);
      if (ids.has(r.value.id)) return seedFail('id', 'duplicate feeder id', r.value.id);
      ids.add(r.value.id);
      valid.push(r.value);
    }

    const slotsSeen = new Set<string>();
    const positionsSeen = new Set<number>();
    for (const f of valid) {
      if (slotsSeen.has(f.initialSlot)) return seedFail('initialSlot', 'slot is held by more than one feeder', f.id);
      slotsSeen.add(f.initialSlot);
      if (positionsSeen.has(f.queuePosition)) return seedFail('queuePosition', 'duplicate queue position', f.id);
      positionsSeen.add(f.queuePosition);
      const slotIndex = SLOT_ORDER.indexOf(f.initialSlot);
      if (rotation.slots[slotIndex] !== f.id) {
        return seedFail('initialSlot', 'does not match the initial rotation sequence', f.id);
      }
    }

    const state = buildState(valid, rotation, demoClock);
    const checked = validateSubstationState(state);
    if (!checked.ok) return seedFail(checked.field ?? 'state', checked.error, checked.feederId);
    return { ok: true, value: checked.value };
  } catch {
    return seedFail('seed', 'unreadable seed data');
  }
}
